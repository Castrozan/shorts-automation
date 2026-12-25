# Writing script.json

| Field | Meaning |
|---|---|
| record, entry, stamp | heading, running number and closing stamp of the paper record |
| lines | the joke, 45 to 70 words, one spoken phrase per line, at most 11 lines and 34 characters each |
| seed | any new number; it draws a new marble course |
| colors | background, track and marble as decimal colors, and four block colors |
| directions | how the narrator reads it, at most eight words |

Record the lines joined by spaces as one narration with ElevenLabs `eleven_v4`, voice George. Save the receipt as speech.json and the audio as narration.wav beside script.json. Line timing comes from the receipt. The film starts the voice at 0.3 seconds: use that as narration start_seconds in episode.json.
