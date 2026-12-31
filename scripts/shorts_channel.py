import json
import os
import subprocess

CHANNEL_ID_SCRIPT = (
    '(document.body.innerText.match(/UC[\\w-]{22}/g) || []).join(",")'
    ' || [...document.querySelectorAll("input")]'
    '.map((input) => input.value).filter((value) => /^UC[\\w-]{22}$/.test(value)).join(",")'
)
PICK_SCRIPT = """(() => {{
  const item = [...document.querySelectorAll("ytd-account-item-renderer")]
    .find((entry) => entry.innerText.split("\\n").includes({handle}));
  if (!item) return "absent";
  item.querySelector("tp-yt-paper-icon-item").click();
  return "clicked";
}})()"""


def browse(directory, *arguments):
    finished = subprocess.run(
        ["shorts-browser", *arguments],
        capture_output=True,
        text=True,
        timeout=90,
        env=dict(os.environ, SHORTS_BROWSER_RUN=str(directory)),
    )
    if finished.returncode:
        raise ValueError(f"Browser {arguments[0]} failed: {finished.stderr[-300:]}")
    return json.loads(finished.stdout.strip().splitlines()[-1])["data"]


def visit(directory, address):
    browse(directory, "open", address)
    browse(directory, "wait", "time", "5")


def active_channel(directory):
    visit(directory, "https://www.youtube.com/account_advanced")
    return browse(directory, "eval", CHANNEL_ID_SCRIPT)


def select_channel(directory, configuration):
    if active_channel(directory) == configuration["channel_id"]:
        return
    handle = configuration["channel_handle"]
    visit(directory, "https://www.youtube.com/channel_switcher")
    picked = browse(
        directory, "eval", PICK_SCRIPT.format(handle=json.dumps(handle))
    )
    if picked != "clicked":
        raise ValueError(f"{handle} is missing from the YouTube channel switcher")
    browse(directory, "wait", "time", "5")
    active = active_channel(directory)
    if active != configuration["channel_id"]:
        raise ValueError(f"YouTube stayed on channel {active!r} instead of {handle}")
