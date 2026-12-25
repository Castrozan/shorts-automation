import signal
import subprocess
from unittest.mock import Mock

import pytest

import shorts_runner
from shorts_store import read_document, write_document


ONE_STAGE = {"stages": [{"needs": []}]}


@pytest.fixture
def production_run(tmp_path, monkeypatch):
    directory = tmp_path / "runs" / "morning"
    directory.mkdir(parents=True)
    write_document(directory / "status.json", {"status": "started"})
    monkeypatch.setattr(shorts_runner, "publisher_readiness", lambda *arguments: None)
    monkeypatch.setattr(
        shorts_runner,
        "claim_slot",
        lambda *arguments: shorts_runner.SlotClaim(directory, None),
    )
    pages = Mock()
    monkeypatch.setattr(shorts_runner, "browser_pages", lambda *arguments: pages)
    monkeypatch.setattr(shorts_runner, "agent_arguments", lambda *arguments: [])
    process = Mock(pid=12345)
    process.wait.return_value = 0
    monkeypatch.setattr(shorts_runner.subprocess, "Popen", Mock(return_value=process))
    monkeypatch.setattr(shorts_runner.os, "killpg", Mock())
    return directory, pages, process


@pytest.mark.parametrize("outcome", ["success", "hold", "timeout", "interrupt"])
def test_browser_pages_are_cleaned_after_every_agent_outcome(
    tmp_path, monkeypatch, production_run, outcome
):
    directory, pages, process = production_run
    if outcome == "hold":
        write_document(directory / "hold.json", {"reason": "quality gate failed"})
    if outcome == "timeout":
        process.wait.side_effect = [subprocess.TimeoutExpired("claude", 7200), 0]
    if outcome == "interrupt":
        process.wait.side_effect = [SystemExit(128 + signal.SIGTERM), 0]
        with pytest.raises(SystemExit):
            shorts_runner.start_run(tmp_path, 9, ONE_STAGE)
    else:
        result = shorts_runner.start_run(tmp_path, 9, ONE_STAGE)
        assert (
            result["status"]
            == {
                "success": "agent_finished",
                "hold": "held",
                "timeout": "needs_inspection",
            }[outcome]
        )
    pages.begin.assert_called_once()
    pages.cleanup.assert_called_once()
    assert signal.getsignal(signal.SIGTERM) != shorts_runner.terminate_run


def test_build_cache_left_by_the_agent_does_not_outlive_the_run(
    tmp_path, production_run
):
    directory, pages, process = production_run
    cache = directory / "build-cache"
    cache.mkdir()
    (cache / "CACHEDIR.TAG").write_text("Signature")
    shorts_runner.start_run(tmp_path, 9, ONE_STAGE)
    assert not cache.exists()


def test_cleanup_error_is_recorded_for_inspection(tmp_path, production_run):
    directory, pages, process = production_run
    pages.cleanup.side_effect = ValueError("browser unavailable")
    result = shorts_runner.start_run(tmp_path, 9, ONE_STAGE)
    assert result["browser_cleanup"] == "needs_inspection"
    assert read_document(directory / "browser-cleanup.json") == {
        "status": "needs_inspection",
        "reason": "browser unavailable",
    }


def test_failed_page_initialization_cleans_up_without_spending_a_session(
    tmp_path, production_run
):
    directory, pages, process = production_run
    pages.begin.side_effect = ValueError("leftovers could not be closed")
    with pytest.raises(ValueError, match="leftovers"):
        shorts_runner.start_run(tmp_path, 9, ONE_STAGE)
    pages.cleanup.assert_called_once()
    shorts_runner.subprocess.Popen.assert_not_called()
    assert read_document(directory / "status.json")["status"] == "needs_inspection"


def configuration(goal="goal.txt"):
    return {
        "stages": [
            {
                "model": "claude-opus-5-6",
                "effort": "high",
                "goal": str(goal),
                "needs": [],
            }
        ],
        "timezone": "America/Sao_Paulo",
        "hours": [9, 15, 21],
        "channel_id": "authorized-channel",
        "browser_profile": "shorts",
        "browser_profile_id": "authorized-profile",
    }


def agent_launcher(tmp_path, monkeypatch, returncode):
    write_document(
        tmp_path / "publisher-ready.json",
        {
            "status": "ready",
            "channel_id": "authorized-channel",
            "browser_profile": "shorts",
            "browser_profile_id": "authorized-profile",
        },
    )
    prompt = tmp_path / "goal.txt"
    prompt.write_text("Produce exactly one video")
    monkeypatch.setenv("SHORTS_CLAUDE", "/bin/claude")
    monkeypatch.chdir(tmp_path)
    process = Mock()
    process.wait.return_value = returncode
    start = Mock(return_value=process)
    monkeypatch.setattr(shorts_runner.subprocess, "Popen", start)
    monkeypatch.setattr(shorts_runner, "browser_instance", lambda configuration: {})
    monkeypatch.setattr(shorts_runner, "browser_pages", Mock(return_value=Mock()))
    return start


@pytest.mark.parametrize("channel", [None, "another-channel"])
def test_unverified_publisher_cannot_launch_or_claim_slot(
    tmp_path, monkeypatch, channel
):
    start = Mock()
    monkeypatch.setattr(shorts_runner.subprocess, "Popen", start)
    if channel:
        write_document(
            tmp_path / "publisher-ready.json",
            {"status": "ready", "channel_id": channel, "browser_profile": "shorts"},
        )
    result = shorts_runner.start_run(tmp_path, 9, configuration())
    assert result["status"] == "skipped"
    assert "Publisher" in result["reason"]
    assert not (tmp_path / "runs").exists()
    start.assert_not_called()


def test_same_slot_launches_only_one_fresh_agent(tmp_path, monkeypatch):
    start = agent_launcher(tmp_path, monkeypatch, 0)
    assert (
        shorts_runner.start_run(tmp_path, 9, configuration())["status"]
        == "agent_finished"
    )
    assert shorts_runner.start_run(tmp_path, 9, configuration())["status"] == "skipped"
    assert start.call_count == 1
    arguments = start.call_args.args[0]
    assert "resume" not in arguments
    assert arguments[-2:] == ["--", "Produce exactly one video"]
    assert "claude-opus-5-6" in arguments
    assert "mcp_servers.chrome-devtools.enabled=false" not in arguments
    assert start.call_args.kwargs["env"]["CLAWDE_AGENT_NAME"] == "shorts-production"
    assert start.call_args.kwargs["env"]["SHORTS_BROWSER_RUN"].endswith("-0900")


def test_failed_agent_leaves_claimed_slot_for_inspection(tmp_path, monkeypatch):
    agent_launcher(tmp_path, monkeypatch, 1)
    assert (
        shorts_runner.start_run(tmp_path, 15, configuration())["status"]
        == "needs_inspection"
    )
    assert shorts_runner.start_run(tmp_path, 15, configuration())["status"] == "skipped"


def test_unavailable_browser_does_not_spend_a_production_session(tmp_path, monkeypatch):
    start = agent_launcher(tmp_path, monkeypatch, 0)
    monkeypatch.setattr(
        shorts_runner,
        "browser_instance",
        Mock(side_effect=ValueError("Shorts browser unavailable")),
    )
    result = shorts_runner.start_run(tmp_path, 15, configuration())
    assert result == {"status": "skipped", "reason": "Shorts browser unavailable"}
    start.assert_not_called()
    assert not (tmp_path / "runs").exists()


def test_last_message_of_the_agent_is_kept_from_its_run_directory(
    tmp_path, monkeypatch
):
    launch = shorts_runner.subprocess.Popen
    agent_launcher(tmp_path, monkeypatch, 0)
    monkeypatch.setattr(shorts_runner.subprocess, "Popen", launch)
    claude = tmp_path / "claude"
    claude.write_text(
        "#!/bin/sh\n"
        "echo plain warning >&2\n"
        """echo '{"type": "result", "result": "Waiting for the render"}'\n"""
        """printf '{"type": "result", "result": "%s"}\\n' "$(basename "$PWD")"\n"""
    )
    claude.chmod(0o700)
    monkeypatch.setenv("SHORTS_CLAUDE", str(claude))
    result = shorts_runner.start_run(tmp_path, 9, configuration())
    [directory] = (tmp_path / "runs").iterdir()
    assert result["status"] == "agent_finished"
    assert (directory / "agent-result.txt").read_text() == directory.name


@pytest.mark.parametrize(
    ("first_stage_writes", "sessions", "status"),
    [
        ("script.json", 2, "agent_finished"),
        ("hold.json", 1, "held"),
        (None, 1, "needs_inspection"),
    ],
)
def test_a_later_session_starts_only_from_the_earlier_handoff(
    tmp_path, monkeypatch, first_stage_writes, sessions, status
):
    start = agent_launcher(tmp_path, monkeypatch, 0)

    def launch(arguments, cwd, **options):
        if first_stage_writes and start.call_count == 1:
            write_document(cwd / first_stage_writes, {"reason": "written by a session"})
        return start.return_value

    start.side_effect = launch
    settings = configuration()
    [stage] = settings["stages"]
    settings["stages"] = [stage, {**stage, "needs": ["script.json"]}]
    assert shorts_runner.start_run(tmp_path, 9, settings)["status"] == status
    assert start.call_count == sessions


def test_a_rehearsal_never_reaches_the_publishing_session(tmp_path, monkeypatch):
    start = agent_launcher(tmp_path, monkeypatch, 0)
    (tmp_path / "publisher-ready.json").unlink()
    settings = configuration()
    [stage] = settings["stages"]
    settings["stages"] = [stage, {**stage, "model": "publishing-model"}]
    assert shorts_runner.rehearse(tmp_path, settings)["status"] == "agent_finished"
    assert start.call_count == 1
    assert "publishing-model" not in start.call_args.args[0]
