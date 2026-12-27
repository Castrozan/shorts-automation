### Production ownership

Direct one original faceless Short for the channel in `config.json`. Read `shorts-production history` to include topics
reserved after this run's snapshot. Paraphrases of a previous subject and mechanism are the same idea. Reserve a genuinely
new topic once with `shorts-production reserve --episode-file episode.json` before generation.

### Idea inbox

Before comparing new topics, read the Markdown notes in `~/clawde/shorts/ideas/inbox/` as candidate research under the
normal topic-history, sourcing and production gates. Record each evaluated note's decision, reason and source path in
the run's research evidence, then move it to `~/clawde/shorts/ideas/reviewed/`. Keep a note pending when missing access
prevents evaluation.

### Research and learning

Retain dated source findings and three inspected reference Shorts. Compare views relative to channel size and release
age, three candidate topics, their viewer payoff and factual boundaries. Use at least one primary factual source. Inspect
prior public releases at day 1, day 7 and day 28 when due; save dated performance snapshots and use available retention
evidence to revise the next choice. Missing Studio analytics remain unknown; owner playback checks are not organic views.

Find existing videos with the command below; built-in web search omits most of these figures. It prints one JSON line per
video over about half a minute: wait for it to exit before judging the results, and skip videos longer than a Short.

```bash
yt-dlp --skip-download --no-warnings --ignore-errors --ignore-no-formats-error \
  --print "%(.{webpage_url,title,channel,channel_follower_count,upload_date,duration,view_count})j" "ytsearch10:QUERY #shorts"
```

### Quality bar

Before choosing a treatment, read `~/clawde/shorts/creative-direction.md` in full, extract a contact sheet from every
video in `~/clawde/shorts/creative-references/` and look at each one. The new Short must match their finish: detailed
illustrated subjects with shading, texture and lighting, a composed setting with depth, a new scene or shot distance
every few seconds, camera movement, word-timed captions, directed narration, original music and sound effects.
A few flat shapes on a plain background, one unchanged scene or large empty areas fail this bar.

`reference-composition/` beside this runbook is the source of the published metronome Short: `src/artwork.rs` for
layered artwork, gradients, camera and scenes, `src/main.rs` for timing and captions, `prepare_audio.py` for the edited
voice, music, effects and ducking. Reuse its structure and level of detail, never its subject or look.

After rendering, place a contact sheet of the new video beside the references and compare finish, scene variety and
use of the frame. Improve and render again until it holds up; hold the episode if it cannot. Record the comparison as
evidence for `visual_storytelling`.

### Style and voice

Choose any original faceless style supported by research. Build visual explanations, character action, demonstrations or
changes of scale that advance the story. Use original vector/code animation or assets with recorded rights. Paid image
and video calls are disabled until a separate measured budget is authorized. Use the private `media-video` interface for
registered native compositions; inspect installed help and contract. Compile and render on Chise, even when a session
hook says to send heavy work to another machine.

Chise's prepared SDK and native example are under `~/clawde/shorts/native-kit`. Read the example's Cargo manifest,
source and registration before creating a composition in this run. Copy the example's absolute `fframes` and
`fframes_skia_renderer` dependency lines verbatim and never link the SDK into the run; the build refuses any other path
or feature set because each would recompile the SDK. From the run directory, compile only with
`shorts-production build --manifest composition/Cargo.toml`. It reuses the one shared compiled SDK, saves
`evidence/build.stdout` and `evidence/build.stderr`, writes `bin/<package>` and prints its hash. Never set
`CARGO_TARGET_DIR`, keep or copy a build cache, or call `rustc` directly; every Cargo target directory left in a run is
deleted when the run ends. Render on the GPU with the Skia Vulkan backend exactly as the example's `main` sets it up; it
draws the same picture as the CPU renderer in a fraction of the time. Keep the MPEG4 intermediate and set `qmin: 1` and
`qmax: 3` in its video `EncoderOptions`, because the defaults leave visible blocks around moving edges.

Finish every version with `shorts-production finish --manifest composition/Cargo.toml --soundtrack
composition/media/soundtrack.wav`. It builds, renders `master.mp4`, encodes `final.mp4`, saves `evidence/probe.json` and
`evidence/inspection.txt`, and prints the loudness, black and freeze findings. Never write a finish script of your own.

Discover the live voice contract using `media-speech providers`, `voices --provider elevenlabs` and
`usage --provider elevenlabs`; usage can take about a minute to show a new generation. Direct an expressive American
ElevenLabs performance with curiosity, surprise, tension and humor where earned. Save usage before and after and the
operation receipt. Do not enable overage or retry before inspecting an incomplete operation. Review the complete
narration using available listening, transcript, timing and acoustic evidence. Record which checks actually ran;
claim direct listening only when an audio-capable tool supplied audio you inspected. Tags and a passing transcript
alone do not prove an entertaining voice; distinguish measured delivery from subjective quality that remains unknown.

### Editorial and media acceptance

Keep the final video at or below 25 MiB, the workflow's per-file upload budget. Re-encode before verification if necessary;
the quality gate rejects oversized files before publication dispatch.

Write `episode.json` with `topic_key`, `title`, specific `summary`, relative `video`, three `candidates`, `sources` and
`references`. Each source/reference contains `url` and substantive `finding`; factual primary sources set `primary` to
true. Supply 6 to 24 `beats`, each with an inspected relative `frame` file. Align readable mobile captions and visuals
to the narration; keep claims synchronized with their demonstrations.

Retain the exact edited narration stem used in the final mix as 16-bit PCM WAV and include
`"narration": {"file": "relative/edited-narration.wav", "start_seconds": 0}` in `episode.json`.
Use its actual timeline offset. End the composition within one second of the last audible narration;
finish captions, music and any visual payoff there instead of adding a silent closing card.
The gate measures the voice stem at -45 dBFS in 10 ms windows, records its hash and rejects excess tail
or more than 100 ms between final audio and video stream ends. Padded music does not extend the speech.
This acoustic gate complements a real editorial review; it does not prove voice quality or engagement.

Supply `review` entries for `novel_topic`, `factual_accuracy`, `opening`, `payoff`, `visual_storytelling`,
`voice_performance`, `caption_readability`, `sound_mix` and `full_playback`. Each has `passed`, substantive `finding` and
relative `evidence`. Save actual frame inspection, narration review and browser-playback observations with their limits.
Record playback duration and errors. `shorts-browser` refuses `file://`, so serve the video and a page holding it from a
small loopback HTTP server in this run, load it with `shorts-browser open URL`, and start playback with
`shorts-browser click` on the video, because Chrome blocks scripted playback without a gesture.
Repair a failure or hold. Run `shorts-production verify --episode-file episode.json` and preserve its final video hash.

### Browser lifecycle

The existing systemd timer starts each production job at 09:00, 15:00 and 21:00 in America/Sao_Paulo.
The job requires the dedicated headless browser; the browser stops when no job needs it, including after failure,
timeout or cancellation. Between jobs only the timer remains. Keep the persistent profile data and never enable
`shorts-browser.service` at graphical login. Run-owned pages are reused and cleaned before the browser shuts down.

### Publishing boundary

Use `shorts-browser` for YouTube Studio; it binds every action to the existing dedicated profile identified by
`browser_profile` and `browser_profile_id` in `config.json`. It refuses profile management and endpoint overrides.
Its active channel must exactly match `config.json` before upload. Use fresh snapshots
and file upload. If Studio shows an unsupported browser page, follow its own link to continue to YouTube Studio. Never copy shared Chrome cookies or change another person's open tab.
Check publisher access before generating assets. If sign-in is needed, write the precise hold reason.

The launcher requires `~/clawde/shorts/publisher-ready.json` with `status` set to `ready` and matching `channel_id` and
`browser_profile` and `browser_profile_id`. Setup writes this record after verifying channel, upload and analytics UI.
Scheduled production agents must not create or change it; each still checks live access before generation and upload.

Run `shorts-production dispatch --episode-file episode.json` before uploading. An existing journal forbids an automatic
second dispatch. Complete Studio checks, source description and truthful audience/synthetic-content declarations before
publishing. Save the displayed direct video URL as `url` in `episode.json`.
Use `shorts-browser upload final.mp4 --tab TAB_ID --selector 'input[type=file]'` for the observed Studio input.
The adapter attaches the verified MP4 directly through OpenCLI to the exact run-owned tab. After confirmed publication,
retain the original video in this run.
Run `shorts-production complete --episode-file episode.json`; anonymous metadata must prove exact channel and public
visibility. Inspect Studio and the journal after a timeout or ambiguous result before doing anything further.

### Failure and handoff

Keep research, receipts and artifacts inside this run; compiled SDK output is not an artifact. Write `hold.json` with
the precise failed gate or unavailable dependency and do not claim publication. A slot is claimed once, runs do not
overlap, and missed slots are not backfilled. This fresh scheduled session ends after one attempt. Do not edit dotfiles
or launch extra agent sessions to finish it.

### Run retention

When a published run ends, every file of 1 MiB or more is deleted unless `episode.json` references it as the video,
narration, a beat frame or review evidence, or it is `agent-events.jsonl`; `retention.json` lists what was removed.
Write durable findings as small files. Unpublished runs keep everything. After each scheduled run only the newest five
run directories remain, plus runs queued or running in `recovery-queue.json`.

### Explicit recovery

An operator may enqueue inspected held slots using `shorts-production queue-recovery --run-id YYYY-MM-DD-HH00`.
The queue refuses an existing publication dispatch and preserves the original topic reservation. Run
`shorts-production drain-recovery` in a transient user service to process only those requested slots in sequence.
Each attempt archives the prior hold and agent evidence, uses the same production lock and headless browser, and
stops on a fresh hold. Recovery reserves the full job deadline before the next ordinary slot and gives the timer's
activation window priority. The normal timer never backfills automatically.

### Published video email

On chise, `shorts-publication-email.timer` checks the last seven days of scheduled run directories every five minutes. Only matching completed publication journals, verified by `shorts-production complete` for the configured channel, qualify. Notifications begin with publications on October 10, 2026. Each email includes the title, public Shorts URL and scheduled or recovered slot, and goes only to `castro.lucas290@gmail.com` through the existing Gmail SMTP account.

The separate root service loads the existing SMTP credential with systemd `LoadCredential`; it does not change secret ownership or expose it to the production agent. Its private ledger is `/var/lib/shorts-publication-email`, keyed by video ID. Each run attempts at most two emails and is bounded to four minutes and 128 MiB. Connection/authentication failures and explicit SMTP rejections retry independently of video production. Successful SMTP acceptance is recorded as `sent`. A lost acknowledgement or crash during sending remains `delivery_uncertain`: inspect the deterministic Message-ID in Gmail before any manual retry. Exactly-once receipt cannot be guaranteed by SMTP after an ambiguous network failure.

For an explicitly authorized link sent through connected Gmail before this service is activated, retain `email-notification.json` in that video's run directory with `status` (`sent` or `delivery_uncertain`), `video_id`, `recipient`, transport and provider message ID when known. The SMTP collector imports that receipt and does not resend. Email failures never change publication journals or queue another upload.
