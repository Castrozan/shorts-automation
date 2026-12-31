import json
from unittest.mock import Mock

import pytest

import shorts_quality


FACTUAL = {"factual": True, "minimum_seconds": 20, "fps": 30}


def test_missing_research_blocks_media_verification(tmp_path):
    with pytest.raises(ValueError, match="Missing research"):
        shorts_quality.verify_episode(tmp_path, {}, FACTUAL)


def test_evidence_cannot_escape_run_directory(tmp_path):
    run = tmp_path / "run"
    run.mkdir()
    (tmp_path / "other.txt").write_text("Other episode")
    with pytest.raises(ValueError, match="inside the current run"):
        shorts_quality.inside_run(run, "../other.txt")


def test_oversized_video_is_rejected_before_probe_or_dispatch(tmp_path, monkeypatch):
    video = tmp_path / "video.mp4"
    with video.open("wb") as output:
        output.truncate(25 * 1024 * 1024 + 1)
    monkeypatch.setattr(shorts_quality, "validate_review", Mock(return_value=video))
    probe = Mock()
    monkeypatch.setattr(shorts_quality, "command", probe)
    with pytest.raises(ValueError, match="25 MiB"):
        shorts_quality.verify_episode(tmp_path, {}, FACTUAL)
    probe.assert_not_called()


@pytest.mark.parametrize(
    "channel,visibility", [("wrong-channel", "public"), ("expected", "private")]
)
def test_wrong_channel_or_private_video_cannot_complete(
    monkeypatch, channel, visibility
):
    monkeypatch.setattr(
        shorts_quality,
        "command",
        Mock(
            return_value=json.dumps(
                {"channel_id": channel, "availability": visibility, "id": "example"}
            )
        ),
    )
    with pytest.raises(ValueError, match="authorized channel"):
        shorts_quality.verify_publication(
            "https://www.youtube.com/shorts/example", "expected"
        )


def test_publication_url_must_be_youtube(monkeypatch):
    run = Mock()
    monkeypatch.setattr(shorts_quality, "command", run)
    with pytest.raises(ValueError, match="direct YouTube"):
        shorts_quality.verify_publication("https://example.com/video", "expected")
    run.assert_not_called()


def test_a_joke_needs_no_primary_source_but_a_fact_does():
    evidence = [
        {"url": f"https://example.com/{index}", "finding": "A substantive finding here"}
        for index in range(3)
    ]
    joke = {"references": evidence, "candidates": ["a", "b", "c"]}
    shorts_quality.validate_research(joke, factual=False)
    with pytest.raises(ValueError, match="Missing research: sources"):
        shorts_quality.validate_research(joke, factual=True)
