# Writing script.json

| Field | Meaning |
|---|---|
| record, entry, stamp | heading, running number and closing stamp of the paper record |
| lines | the joke, 45 to 70 words, one spoken phrase per line, at most 11 lines and 34 characters each |
| seed | any new number; it draws a new marble course |
| colors | background, track and marble as decimal colors, and four block colors |

Direct and record the narration as $SHORTS_CHANNEL/../voice/narration.md says, with narration.json beside script.json. Its parts must contain the lines word for word. The film starts the voice at 0.3 seconds: use that as narration start_seconds in episode.json.
