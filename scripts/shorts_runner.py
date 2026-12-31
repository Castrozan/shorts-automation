import fcntl
import json
import os
import signal
import subprocess
import time
from datetime import datetime
from pathlib import Path
from typing import NamedTuple
from zoneinfo import ZoneInfo

from shorts_browser import browser_instance, browser_pages
from shorts_channel import select_channel
from shorts_composition import discard_build_caches
from shorts_retention import discard_intermediates, prune_runs
from shorts_store import (
    RUN_STATUS_FILENAME,
    TopicStore,
    production_lock,
    read_document,
    timestamp,
    write_document,
)

RUN_TIMEOUT_SECONDS = 7200


class SlotClaim(NamedTuple):
    directory: Path | None
    skipped: dict | None


def publisher_matches(publisher, configuration):
    return publisher.get("status") == "ready" and all(
        publisher.get(field) == configuration[field]
        for field in ("channel_id", "browser_profile", "browser_profile_id")
    )


def publisher_readiness(root, configuration):
    readiness = root / "publisher-ready.json"
    publisher = read_document(readiness) if readiness.is_file() else {}
    if not publisher_matches(publisher, configuration):
        return "Publisher setup is not verified"
    try:
        browser_instance(configuration)
    except (ValueError, subprocess.TimeoutExpired) as error:
        return str(error)
    return None


def open_run(root, directory, configuration):
    directory.mkdir(parents=True, mode=0o700)
    write_document(directory / "history.json", TopicStore(root).history())
    write_document(directory / "config.json", configuration)
    write_document(
        directory / RUN_STATUS_FILENAME,
        {"status": "started", "started_at": timestamp()},
    )


def claim_slot(root, slot, configuration):
    now = datetime.now(ZoneInfo(configuration["timezone"]))
    selected = slot or now.hour
    if selected not in configuration["hours"]:
        return SlotClaim(
            None, {"status": "skipped", "reason": "Outside scheduled production slots"}
        )
    identifier = f"{now.date()}-{selected:02d}00"
    directory = root / "runs" / identifier
    if directory.exists():
        return SlotClaim(
            None,
            {
                "status": "skipped",
                "reason": "Slot already claimed",
                "run_id": identifier,
            },
        )
    open_run(root, directory, configuration)
    return SlotClaim(directory, None)


def agent_arguments(stage):
    return [
        os.environ["SHORTS_CLAUDE"],
        "--print",
        "--verbose",
        "--output-format",
        "stream-json",
        "--model",
        stage["model"],
        "--effort",
        stage["effort"],
        "--permission-mode",
        "bypassPermissions",
        "--strict-mcp-config",
        "--disallowedTools",
        "Agent,Workflow",
        "--",
        Path(stage["goal"]).read_text().strip(),
    ]


def final_agent_message(events):
    message = ""
    for line in events.read_text().splitlines():
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(event, dict) and event.get("type") == "result":
            message = event.get("result", "")
    return message


def execute_stage(directory, stage, output, deadline):
    process = subprocess.Popen(
        agent_arguments(stage),
        cwd=directory,
        stdout=output,
        stderr=subprocess.STDOUT,
        start_new_session=True,
        env=dict(
            os.environ,
            CLAWDE_AGENT_NAME="shorts-production",
            SHORTS_BROWSER_RUN=str(directory),
        ),
    )
    try:
        return process.wait(timeout=max(0, deadline - time.monotonic()))
    except subprocess.TimeoutExpired:
        terminate_agent(process)
        return None
    except BaseException:
        terminate_agent(process)
        raise


def execute_stages(directory, stages):
    deadline = time.monotonic() + RUN_TIMEOUT_SECONDS
    with (directory / "agent-events.jsonl").open("w") as output:
        for stage in stages:
            if (directory / "hold.json").is_file():
                break
            if not all((directory / name).is_file() for name in stage["needs"]):
                return "needs_inspection"
            if execute_stage(directory, stage, output, deadline) != 0:
                return "needs_inspection"
    return "agent_finished"


def execute_agent(directory, stages):
    try:
        return execute_stages(directory, stages)
    finally:
        (directory / "agent-result.txt").write_text(
            final_agent_message(directory / "agent-events.jsonl")
        )


def terminate_agent(process):
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except ProcessLookupError:
        process.wait()
        return
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        process.wait()


def terminate_run(signal_number, signal_frame):
    raise SystemExit(128 + signal_number)


def finish_run(directory, status):
    previous = read_document(directory / RUN_STATUS_FILENAME)
    if previous["status"] == "published":
        return previous
    if (directory / "hold.json").is_file():
        status = "held"
    previous.update(status=status, finished_at=timestamp())
    write_document(directory / RUN_STATUS_FILENAME, previous)
    return previous


def execute_run(directory, configuration, stages):
    pages = browser_pages(directory, configuration)
    previous_handler = signal.signal(signal.SIGTERM, terminate_run)
    result = None
    try:
        pages.begin()
        select_channel(directory, configuration)
        result = finish_run(directory, execute_agent(directory, stages))
        return result
    finally:
        try:
            pages.cleanup()
        except (ValueError, OSError, subprocess.SubprocessError) as error:
            write_document(
                directory / "browser-cleanup.json",
                {"status": "needs_inspection", "reason": str(error)},
            )
            if result is not None:
                result["browser_cleanup"] = "needs_inspection"
        finally:
            signal.signal(signal.SIGTERM, previous_handler)
            discard_build_caches(directory)
            if read_document(directory / RUN_STATUS_FILENAME)["status"] == "started":
                finish_run(directory, "needs_inspection")
            discard_intermediates(directory)


def start_run(root, slot, configuration):
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    reason = publisher_readiness(root, configuration)
    if reason:
        return {"status": "skipped", "reason": reason}
    with production_lock(root).open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return {"status": "skipped", "reason": "Another production run is active"}
        claim = claim_slot(root, slot, configuration)
        if claim.directory is None:
            return claim.skipped
        result = execute_run(claim.directory, configuration, configuration["stages"])
        result["pruned_runs"] = prune_runs(root)
        return result


def rehearse(root, configuration):
    started = datetime.now(ZoneInfo(configuration["timezone"]))
    directory = root / "runs" / f"rehearsal-{started:%Y-%m-%d-%H%M%S}"
    open_run(root, directory, configuration)
    result = finish_run(
        directory, execute_agent(directory, configuration["stages"][:-1])
    )
    return {**result, "directory": str(directory)}
