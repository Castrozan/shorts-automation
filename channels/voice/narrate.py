import json
import os
import select
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from speech import alignment, plain_words, transcribe, word_times

TONES = ("normal", "thinking", "happy", "excited", "serious", "shout")
ENERGIES = {"flat": 0.0, "natural": 0.5, "lively": 1.0}
PACES = {"quick": 0.0, "natural": 0.5, "slow": 1.0}
CACHE_BYTES = 256 * 1024 * 1024
PIECE_LENGTH = 16
VOICE_MODEL_MEBIBYTES = 3150
GRAPHICS_WAIT_SECONDS = 1800
GRAPHICS_CHECK_SECONDS = 5
RECORDING_TRIES = 3
STALL_LIMIT_SECONDS = 120
PROGRESS_PIPE = "SHORTS_NARRATE_PROGRESS"
PLAN_REJECTED = 2
VOICES = ("caramel-2-male", "caramel-2-female")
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


def chosen(takes, part):
    if "like" not in part:
        return ranked(takes, part["energy"], part["pace"])[0]
    from bank import closest, reference

    return closest(takes, reference(part["like"]))


def decode_in_pieces(vocoder, patches):
    import mlx.core as mx
    import numpy as np

    history, pieces = {}, []
    for start in range(0, patches.shape[1], PIECE_LENGTH):
        pieces.append(
            vocoder.decode(patches[:, start : start + PIECE_LENGTH], history)
        )
        mx.clear_cache()
    return np.concatenate(pieces, axis=-1)


def record(engine, part, folder, batches):
    import caramel
    import mlx.core as mx
    from voice import pitch_range, softened, starts_clean, write_clip

    takes, misheard, rate = [], [], caramel.SAMPLE_RATE
    for batch in range(batches):
        report_progress()
        made = engine._patches_batch(
            part["text"],
            part.get("voice", VOICES[0]),
            1000 + 37 * batch,
            16,
            part["tone"],
            "cosine125_180",
            4,
        )
        mx.clear_cache()
        for patches, stopped in made:
            if not stopped:
                continue
            audio = caramel._master_audio(decode_in_pieces(engine.vocoder, patches), rate)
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


def free_graphics_mebibytes():
    answer = subprocess.run(
        ["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"],
        capture_output=True,
        text=True,
        check=True,
        timeout=30,
    )
    return int(answer.stdout.splitlines()[0])


def wait_for_graphics_memory():
    if not shutil.which("nvidia-smi"):
        return
    deadline = time.monotonic() + GRAPHICS_WAIT_SECONDS
    while (free := free_graphics_mebibytes()) < VOICE_MODEL_MEBIBYTES:
        if time.monotonic() > deadline:
            raise RuntimeError(
                f"The graphics card still has only {free} MiB free after "
                f"{GRAPHICS_WAIT_SECONDS} seconds; the voice needs {VOICE_MODEL_MEBIBYTES}"
            )
        time.sleep(GRAPHICS_CHECK_SECONDS)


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

    import mlx.core as mx

    mx.set_cache_limit(CACHE_BYTES)
    engine = caramel.CaramelEngine()
    run = plan_path.parent
    pieces, words, report, position = [], [], [], 0.0
    with tempfile.TemporaryDirectory() as temporary:
        for number, part in enumerate(plan["parts"]):
            takes = record(engine, part, Path(temporary), batches)
            take = chosen(takes, part)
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


def record_once(arguments):
    try:
        narrate(Path(arguments[0]).resolve(), *map(int, arguments[1:2]))
    except (KeyError, ValueError) as error:
        print(f"{type(error).__name__}: {error}", file=sys.stderr)
        raise SystemExit(PLAN_REJECTED) from error


def record_while_progressing(arguments):
    progress, report = os.pipe()
    with open(progress, "rb", buffering=0) as beats:
        try:
            recorder = subprocess.Popen(
                [sys.executable, __file__, "--once", *arguments],
                env={**os.environ, PROGRESS_PIPE: str(report)},
                pass_fds=(report,),
            )
        finally:
            os.close(report)
        try:
            while select.select([beats], [], [], STALL_LIMIT_SECONDS)[0]:
                if not beats.read(1):
                    return recorder.wait()
            return f"no progress for {STALL_LIMIT_SECONDS} seconds"
        finally:
            recorder.kill()
            recorder.wait()


def report_progress():
    if PROGRESS_PIPE in os.environ:
        os.write(int(os.environ[PROGRESS_PIPE]), b".")


def record_with_retries(arguments):
    for attempt in range(1, RECORDING_TRIES + 1):
        wait_for_graphics_memory()
        code = record_while_progressing(arguments)
        if code in (0, PLAN_REJECTED):
            raise SystemExit(code)
        print(
            f"Recording try {attempt} of {RECORDING_TRIES} failed: {code}",
            file=sys.stderr,
            flush=True,
        )
    raise SystemExit("The voice could not be recorded")


if __name__ == "__main__":
    if sys.argv[1] == "--once":
        record_once(sys.argv[2:])
    else:
        record_with_retries(sys.argv[1:])
