import array
import json
import os
import shutil
import subprocess
import wave
from pathlib import Path

NARRATION_START_SECONDS = 0.3
TAIL_SECONDS = 0.9
UPLOAD_BUDGET_KILOBITS = 24 * 1024 * 8
AUDIO_KILOBITS = 192
CONTACT_FRAMES = 18


def line_starts(lines, alignment):
    spoken = "".join(alignment["characters"])
    starts, position = [], spoken.index("]") + 1 if spoken.startswith("[") else 0
    for line in lines:
        position = spoken.index(line, position)
        starts.append(alignment["starts_seconds"][position])
        position += len(line)
    return starts, alignment["ends_seconds"][position - 1]


def timed_episode(script, alignment):
    starts, spoken_until = line_starts(script["lines"], alignment)
    return {
        **script,
        "narrationStart": NARRATION_START_SECONDS,
        "words": [
            {"text": word, "start": round(NARRATION_START_SECONDS + start, 3)}
            for word, start in spoken_words(script["lines"], alignment)
        ],
        "lines": [
            {"text": text, "start": round(NARRATION_START_SECONDS + start, 3)}
            for text, start in zip(script["lines"], starts, strict=True)
        ],
        "duration": round(
            (NARRATION_START_SECONDS + spoken_until + TAIL_SECONDS) * 30
        )
        / 30,
    }


def spoken_words(lines, alignment):
    words = [word for line in lines for word in line.split()]
    starts, _ = line_starts(words, alignment)
    return list(zip(words, starts, strict=True))


def read_voice(path):
    with wave.open(str(path)) as clip:
        if (clip.getnchannels(), clip.getsampwidth()) != (1, 2):
            raise ValueError("Voice clips must be mono 16-bit PCM WAV")
        samples = array.array("h", clip.readframes(clip.getnframes()))
        return clip.getframerate(), samples


def write_voice(path, rate, samples):
    with wave.open(str(path), "wb") as stem:
        stem.setnchannels(1)
        stem.setsampwidth(2)
        stem.setframerate(rate)
        stem.writeframes(samples.tobytes())


def write_dialogue(script, source, path):
    clips = [
        (voice["at"], *read_voice(source / voice["clip"])) for voice in script["voices"]
    ]
    [rate] = {rate for _, rate, _ in clips}
    stem = array.array("h", bytes(2 * int(script["duration"] * rate)))
    for start, _, samples in clips:
        first = int(start * rate)
        if first + len(samples) > len(stem):
            raise ValueError("A voice line runs past the end of the film")
        stem[first : first + len(samples)] = samples
    write_voice(path, rate, stem)


def prepare_project(library, source, project, assets=None):
    source = Path(source)
    script = json.loads((source / "script.json").read_text())
    shutil.copytree(library, project, copy_function=shutil.copyfile)
    if assets:
        shutil.copytree(assets, project / "assets", copy_function=shutil.copyfile)
        for folder, _, _ in os.walk(project / "assets"):
            os.chmod(folder, 0o755)
    if "voices" in script:
        episode = {**script, "duration": round(script["duration"] * 30) / 30}
        write_dialogue(script, source, project / "narration.wav")
    else:
        speech = json.loads((source / "speech.json").read_text())
        episode = timed_episode(script, speech["alignment"])
        shutil.copyfile(source / "narration.wav", project / "narration.wav")
    (project / "episode.js").write_text(
        f"export const episode = {json.dumps(episode, indent=2)};\n"
    )
    return episode


def encode_for_upload(rendered, final, duration):
    video_kilobits = int(UPLOAD_BUDGET_KILOBITS / duration) - AUDIO_KILOBITS
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-i",
            str(rendered),
            "-af",
            "loudnorm=I=-14:TP=-3:LRA=11,aresample=48000,alimiter=limit=0.7:level=false",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "17",
            "-maxrate",
            f"{video_kilobits}k",
            "-bufsize",
            f"{video_kilobits}k",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            f"{AUDIO_KILOBITS}k",
            "-ar",
            "48000",
            "-t",
            f"{duration:.3f}",
            "-movflags",
            "+faststart",
            str(final),
        ],
        check=True,
    )


def write_contact_sheet(film, duration, sheet):
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-i",
            str(film),
            "-vf",
            f"fps={CONTACT_FRAMES / duration:.5f},scale=216:-2,tile=6x3",
            "-frames:v",
            "1",
            str(sheet),
        ],
        check=True,
    )


def check_film(film):
    checked = subprocess.run(
        ["media-film", "check", str(film)], capture_output=True, text=True
    )
    if not checked.stdout:
        raise ValueError(f"Film check failed: {checked.stderr[-400:]}")
    return json.loads(checked.stdout)["findings"]


def make_film(library, source, project, assets=None):
    project = Path(project)
    episode = prepare_project(library, source, project, assets)
    rendered = project / "rendered.mp4"
    subprocess.run(
        ["media-film", "render", str(project), "--out", str(rendered)], check=True
    )
    final = project / "final.mp4"
    encode_for_upload(rendered, final, episode["duration"])
    shutil.copyfile(rendered.with_suffix(".json"), final.with_suffix(".json"))
    sheet = project / "sheet.jpg"
    write_contact_sheet(final, episode["duration"], sheet)
    return {
        "video": str(final),
        "contact_sheet": str(sheet),
        "duration_seconds": episode["duration"],
        "findings": check_film(final),
    }
