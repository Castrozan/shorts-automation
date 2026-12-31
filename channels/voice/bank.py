import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import soundfile as sf
from speech import transcribe
from voice import longest_gap, pitch_curve

SENTENCE_END = re.compile(r"[.?!][\"']?$")


def sentences(words):
    group = []
    for word in words:
        group.append(word)
        if SENTENCE_END.search(word["word"]):
            yield group
            group = []
    if group:
        yield group


def entry(audio, rate, words):
    start, end = words[0]["start"], words[-1]["end"]
    clip = audio[int(start * rate) : int(end * rate)]
    curve = pitch_curve(clip, rate)
    return {
        "text": " ".join(word["word"] for word in words),
        "start": round(start, 2),
        "seconds": round(end - start, 2),
        "words_per_second": round(len(words) / max(0.1, end - start), 2),
        "longest_gap": round(longest_gap(clip, rate), 2),
        "pitch_curve": curve,
    }


def reference(number):
    path = Path(os.environ["SHORTS_REFERENCE_BANK"]) / "bank.json"
    return next(item for item in json.loads(path.read_text()) if item["id"] == number)


def distance(take, model):
    said = entry(take["audio"], take["rate"], take["heard"])
    pairs = zip(said["pitch_curve"], model["pitch_curve"], strict=True)
    curve = sum(abs(mine - theirs) for mine, theirs in pairs) / len(model["pitch_curve"])
    pace = abs(said["words_per_second"] - model["words_per_second"])
    gap = abs(said["longest_gap"] - model["longest_gap"])
    return curve / 3 + pace / 1.5 + gap / 0.5


def closest(takes, model):
    return min(takes, key=lambda take: distance(take, model))


def build(bank):
    entries = []
    with tempfile.TemporaryDirectory() as temporary:
        for source in sorted((bank / "sources").glob("*.wav")):
            audio, rate = sf.read(source)
            audio = audio.mean(axis=1) if audio.ndim > 1 else audio
            mono = Path(temporary) / "mono.wav"
            sf.write(mono, audio, rate)
            for words in sentences(transcribe(mono, Path(temporary))):
                if len(words) < 3 or words[-1]["end"] - words[0]["start"] < 0.8:
                    continue
                item = entry(audio, rate, words)
                entries.append(
                    {"id": len(entries), "source": source.stem, "purpose": "", **item}
                )
    (bank / "bank.json").write_text(json.dumps(entries, indent=1))
    for item in entries:
        print(item["id"], item["source"], item["words_per_second"], item["text"])


if __name__ == "__main__":
    build(Path(sys.argv[1]))
