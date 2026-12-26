# Writing script.json

Use $SHORTS_CHANNEL/example.json as the shape.

| Field | Meaning |
|---|---|
| title | two short lines, on screen for the whole film |
| duration | 15 to 25 seconds, ending within one second of the last spoken word |
| voices | recorded clip and the second it starts |
| captions | at most four words each, with start and end |
| shots | start, set, cast, camera and lamp or fridge state |
| cast | lead or sister, pose, face, start and end place, optional tremble |
| quakes | camera shakes: second, force, decay |
| sounds | kind and second |

Poses, faces, sets and sounds are the names in library/cast.js, library/sets.js and library/score.js. Portrait framing shows about 3.4 units of width at 8 units of distance.

Direct and record the voices as $SHORTS_CHANNEL/../voice/narration.md says: male voice for the lead, female for the sister, one part per spoken line. Its voice-N.wav files are the clips.
