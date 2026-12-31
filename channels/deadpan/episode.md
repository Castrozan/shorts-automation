# Writing script.json

| Field | Meaning |
|---|---|
| author, handle | invented narrator of this joke, such as "Fridge Husband" and "@fridgehusband"; never a real person or account |
| lines | the joke, 45 to 70 words, one sentence per line, at most 11 lines when wrapped on the card |
| seed | any new number; it draws a new marble course |
| colors | background and shirt for the drawn avatar, and marble, a list of four swirl colors, all hex |

Direct and record the narration as $SHORTS_CHANNEL/../voice/narration.md says, with narration.json beside script.json. Its parts must contain the lines word for word.
The card uncovers each line of the post as the voice reaches it. The film starts the voice at 0.3 seconds: use that as narration start_seconds in episode.json.
