# Directing narration

### Understand the video first

Read the whole script and every shot before choosing a voice. Decide who is speaking, to whom, what just happened to
them and what they know at each line. The same words are read differently by someone confiding, complaining, mocking or
reading a document aloud. Never give every video, or every line, the same delivery.

### Choose a delivery for each beat

A beat is one to three sentences with one feeling; a change of feeling starts a new beat. Recording single sentences
and gluing them sounds assembled, and long passages cause wrong words.

Excited or outraged: `excited` or `happy`, `lively`, `quick`. Telling a friend: `thinking` or `normal`, `natural`.
Reading a notice or a list aloud, or deadpan: `serious` or `normal`, `flat`. Dread or a reveal: `serious`, `slow`.

### Copy a human reading

Numbers that differ between videos are fine; an unexplained difference from how a person would say it is not. For each
beat, find a sentence in the reference bank's `bank.json` said for the same purpose and mood, and set `like` to its
`id`, with `SHORTS_REFERENCE_BANK` naming the bank folder. The kept take is then the one closest to that reading's pitch
movement, pace and pauses. Use `normal` or `thinking` tones: forced moods were rejected as unnatural. Keep
`pause_after` short, since long silences sounded wrong.

### Write what the mouth would say

The voice has no mocking or sarcastic tone, so the words must carry it: `oh, sure`, `apparently`, a repeated word, a
trailing `...`, read with `happy` or `normal`, `lively`, `slow`. Write hesitations and restarts when the speaker is thinking, none when they are reading. Write numbers
as words. A punchline gets its own pause before it, never an exclamation.

Pauses inside a beat are `<p:200>`, `<p:500>` or `<p:900>`, and only hint at a length. Between beats use `pause_after`
in seconds: short while the thought runs on, longer before a turn. Text shown on screen must match the words spoken.

### Write narration.json

Fields: `context`, then `parts`, each with `text`, `tone`, `energy`, `pace`, `pause_after`, and `voice` only to change
speaker. `tone` is `normal`, `thinking`, `happy`, `excited`, `serious` or `shout`. `energy` is `flat`, `natural` or
`lively`. `pace` is `quick`, `natural` or `slow`. `voice` is `caramel-2-male` or `caramel-2-female`.

`context` is two sentences: what the video is, and how the speaker feels in it. Judge every other field against it.

### Record it

Run `shorts-narrate <run>/narration.json [batches]`. The engine
is at `~/.local/share/caramel-2` unless `SHORTS_CARAMEL_HOME` says otherwise; `ffmpeg`, `whisper-cli` and its model
(`SHORTS_TRANSCRIBE_MODEL`) must be present. It keeps only takes that
start clean and say the exact words, then picks by energy and pace. It writes `narration.wav`, one `voice-N.wav` per
beat, `speech.json` for film timing and `narration.report.json`. It uses the GPU: run one such job on a machine at once.
It restarts a stuck recording itself: give the command no time limit.

### Check before handing over

In the report, aim for `flat` beats under 5 semitones and `lively` beats over 7; otherwise change the tone or wording
and record again. A beat with fewer than three correct takes had little to choose from: reword it, or when the screen
fixes the words, change only punctuation and pauses or record more batches.

The checks prove the words and the joins, never that it sounds human; only a listener knows that. Judge
the report yourself and go on: never hold a film to wait for a listener.
