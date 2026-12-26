import json
import os
import re
import subprocess
from difflib import SequenceMatcher
from pathlib import Path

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
