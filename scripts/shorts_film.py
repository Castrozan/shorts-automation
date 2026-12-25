import json
import shutil
import subprocess
from pathlib import Path

NARRATION_START_SECONDS = 0.3
STAMP_DELAY_SECONDS = 0.25
TAIL_SECONDS = 0.9
UPLOAD_BUDGET_KILOBITS = 24 * 1024 * 8
AUDIO_KILOBITS = 192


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
    voice_end = NARRATION_START_SECONDS + spoken_until
    return {
        **script,
        "narrationStart": NARRATION_START_SECONDS,
        "lines": [
            {"text": text, "start": round(NARRATION_START_SECONDS + start, 3)}
            for text, start in zip(script["lines"], starts, strict=True)
        ],
        "stampAt": round(voice_end + STAMP_DELAY_SECONDS, 3),
        "duration": round((voice_end + TAIL_SECONDS) * 30) / 30,
    }


def prepare_project(library, script_path, speech_path, narration, project):
    script = json.loads(Path(script_path).read_text())
    speech = json.loads(Path(speech_path).read_text())
    shutil.copytree(library, project, copy_function=shutil.copyfile)
    shutil.copyfile(narration, project / "narration.wav")
    episode = timed_episode(script, speech["alignment"])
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
            "-r",
            "30",
            "-c:a",
            "aac",
            "-b:a",
            f"{AUDIO_KILOBITS}k",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            str(final),
        ],
        check=True,
    )


def make_film(library, script, speech, narration, project):
    project = Path(project)
    episode = prepare_project(library, script, speech, narration, project)
    rendered = project / "rendered.mp4"
    subprocess.run(
        ["media-film", "render", str(project), "--out", str(rendered)], check=True
    )
    checked = json.loads(
        subprocess.run(
            ["media-film", "check", str(rendered)],
            check=True,
            capture_output=True,
            text=True,
        ).stdout
    )
    final = project / "final.mp4"
    encode_for_upload(rendered, final, episode["duration"])
    return {
        "video": str(final),
        "duration_seconds": episode["duration"],
        "findings": checked["findings"],
    }
