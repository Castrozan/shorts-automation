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
