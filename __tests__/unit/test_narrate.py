import sys
from pathlib import Path

from shorts_film import line_starts

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "channels" / "voice"))

from narrate import ranked  # noqa: E402
from speech import alignment, plain_words, word_times  # noqa: E402


def test_digits_and_pauses_do_not_change_the_words():
    assert plain_words("every 11 minutes, <p:500> nine-year") == plain_words(
        "Every eleven minutes nine year"
    )


def test_energy_and_pace_choose_different_takes():
    takes = [
        {"pitch_range": 4.0, "seconds": 3.0},
        {"pitch_range": 7.0, "seconds": 4.0},
        {"pitch_range": 11.0, "seconds": 5.0},
    ]
    assert ranked(takes, "flat", "quick")[0] is takes[0]
    assert ranked(takes, "lively", "slow")[0] is takes[2]


def test_film_timing_reads_the_narration_alignment():
    heard = [
        {"word": word, "start": index, "end": index + 0.5}
        for index, word in enumerate(["Every", "11", "minutes,", "still", "us."])
    ]
    words = word_times("Every eleven minutes, <p:500> still us.", heard, 5.0)
    starts, spoken_until = line_starts(
        ["Every eleven minutes,", "still us."], alignment(words)
    )
    assert starts == [0, 3]
    assert spoken_until == 4.5
