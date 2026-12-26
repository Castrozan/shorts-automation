import json
import os
import re
import subprocess
import sys
import tempfile
from difflib import SequenceMatcher
from pathlib import Path

TONES = ("normal", "thinking", "happy", "excited", "serious", "shout")
ENERGIES = {"flat": 0.0, "natural": 0.5, "lively": 1.0}
PACES = {"quick": 0.0, "natural": 0.5, "slow": 1.0}
VOICES = ("caramel-2-male", "caramel-2-female")
PAUSE_TAG = re.compile(r"<p:\d+>")
ONES = (
    "zero one two three four five six seven eight nine ten eleven twelve thirteen "
    "fourteen fifteen sixteen seventeen eighteen nineteen"
).split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def spoken_number(match):
    number = int(match.group())
    if number < 20:
        return ONES[number]
    if number < 100:
        tens, ones = divmod(number, 10)
        return TENS[tens - 2] + (f" {ONES[ones]}" if ones else "")
    return match.group()


def plain_words(text):
    text = re.sub(r"\d+", spoken_number, PAUSE_TAG.sub(" ", text).lower())
    return re.sub(r"[^a-z0-9 ]", "", text.replace("-", " ")).split()


def validated(plan):
    if not plan.get("context", "").strip():
        raise ValueError("Say what the video is and how the speaker feels in context")
    if not plan.get("parts"):
        raise ValueError("The plan needs at least one part")
    for part in plan["parts"]:
        choices = (("tone", TONES), ("energy", ENERGIES), ("pace", PACES))
        for field, allowed in choices:
            if part.get(field) not in allowed:
                raise ValueError(f"{field} must be one of {', '.join(allowed)}")
        if part.get("voice", VOICES[0]) not in VOICES:
            raise ValueError(f"voice must be one of {', '.join(VOICES)}")
        if not plain_words(part.get("text", "")):
            raise ValueError("Every part needs words")
    return plan


def positions(values):
    order = sorted(range(len(values)), key=values.__getitem__)
    result = [0.0] * len(values)
    for rank, index in enumerate(order):
        result[index] = rank / max(1, len(values) - 1)
    return result


def ranked(takes, energy, pace):
    ranges = positions([take["pitch_range"] for take in takes])
    lengths = positions([take["seconds"] for take in takes])
    distances = [
        abs(lively - ENERGIES[energy]) + abs(length - PACES[pace])
        for lively, length in zip(ranges, lengths, strict=True)
    ]
    return [takes[i] for i in sorted(range(len(takes)), key=distances.__getitem__)]


def word_times(text, heard, seconds):
    written = PAUSE_TAG.sub(" ", text).split()
    wanted = [" ".join(plain_words(word)) for word in written]
    spoken = [" ".join(plain_words(word["word"])) for word in heard]
    known = {}
    for block in SequenceMatcher(None, wanted, spoken, False).get_matching_blocks():
        for offset in range(block.size):
            known[block.a + offset] = heard[block.b + offset]
    times, previous = [], 0.0
    for index, word in enumerate(written):
        if index in known:
            start, end = known[index]["start"], known[index]["end"]
        else:
            later = [known[i]["start"] for i in known if i > index]
            limit = min(later, default=seconds)
            start = previous
            end = previous + max(0.0, limit - previous) / 2
        start = max(previous, start)
        previous = max(start, end)
        times.append((word, start, previous))
    return times


def alignment(words):
    characters, starts, ends = [], [], []
    for number, (word, start, end) in enumerate(words):
        for character in word if number == 0 else f" {word}":
            characters.append(character)
            starts.append(round(start, 3))
            ends.append(round(end, 3))
    return {"characters": characters, "starts_seconds": starts, "ends_seconds": ends}


def transcribe(path, folder):
    model = os.environ.get(
        "SHORTS_TRANSCRIBE_MODEL",
        str(Path.home() / ".cache/whisper-cpp/models/ggml-base.en.bin"),
    )
    small = folder / "heard.wav"
    subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(path)]
        + ["-ar", "16000", "-ac", "1", str(small)],
        check=True,
    )
    subprocess.run(
        ["whisper-cli", "-m", model, "-np", "-ml", "1", "-sow", "-oj"]
        + ["-of", str(folder / "heard"), str(small)],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    segments = json.loads((folder / "heard.json").read_text())["transcription"]
    return [
        {
            "word": segment["text"].strip(),
            "start": segment["offsets"]["from"] / 1000,
            "end": segment["offsets"]["to"] / 1000,
        }
        for segment in segments
        if plain_words(segment["text"])
    ]


def record(engine, part, folder, batches):
    import caramel
    import mlx.core as mx
    from voice import pitch_range, softened, starts_clean, write_clip

    takes, misheard, rate = [], [], caramel.SAMPLE_RATE
    for batch in range(batches):
        made = engine._patches_batch(
            part["text"],
            part.get("voice", VOICES[0]),
            1000 + 37 * batch,
            16,
            part["tone"],
            "cosine125_180",
            4,
        )
        for patches, stopped in made:
            if not stopped:
                continue
            audio = caramel._master_audio(engine.vocoder.decode(patches), rate)
            audio = audio.reshape(-1).astype("float64")
            if not starts_clean(audio, rate):
                continue
            audio = softened(audio, rate)
            write_clip(folder / "take.wav", audio, rate)
            heard = transcribe(folder / "take.wav", folder)
            said = " ".join(word["word"] for word in heard)
            if plain_words(said) != plain_words(part["text"]):
                misheard.append(said)
                continue
            takes.append(
                {
                    "audio": audio,
                    "rate": rate,
                    "heard": heard,
                    "seconds": len(audio) / rate,
                    "pitch_range": pitch_range(audio, rate),
                }
            )
        mx.clear_cache()
    if not takes:
        raise ValueError(
            f"No take says {part['text']!r} correctly. Reword it. Heard: {misheard[:4]}"
        )
    return takes


def narrate(plan_path, batches=3):
    import numpy as np
    from voice import write_clip

    plan = validated(json.loads(plan_path.read_text()))
    sys.path.insert(
        0,
        os.environ.get(
            "SHORTS_CARAMEL_HOME", str(Path.home() / ".local/share/caramel-2")
        ),
    )
    import caramel

    engine = caramel.CaramelEngine()
    run = plan_path.parent
    pieces, words, report, position = [], [], [], 0.0
    with tempfile.TemporaryDirectory() as temporary:
        for number, part in enumerate(plan["parts"]):
            takes = record(engine, part, Path(temporary), batches)
            take = ranked(takes, part["energy"], part["pace"])[0]
            audio, rate = take["audio"], take["rate"]
            name = f"voice-{number + 1}.wav"
            write_clip(run / name, audio, rate)
            for word, start, end in word_times(
                part["text"], take["heard"], take["seconds"]
            ):
                words.append((word, position + start, position + end))
            report.append(
                {
                    "file": name,
                    "start": round(position, 3),
                    "seconds": round(take["seconds"], 3),
                    "pitch_range_semitones": round(take["pitch_range"], 1),
                    "correct_takes": len(takes),
                    "recorded_takes": batches * 4,
                }
            )
            last = number == len(plan["parts"]) - 1
            pause = 0 if last else int(float(part.get("pause_after", 0.4)) * rate)
            pieces += [audio, np.zeros(pause)]
            position += (len(audio) + pause) / rate
        write_clip(run / "narration.wav", np.concatenate(pieces), rate)
    (run / "speech.json").write_text(
        json.dumps({"alignment": alignment(words)}, indent=1)
    )
    (run / "narration.report.json").write_text(json.dumps(report, indent=1))
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    narrate(Path(sys.argv[1]).resolve(), *map(int, sys.argv[2:3]))
