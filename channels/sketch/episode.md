# Writing script.json

Use $SHORTS_CHANNEL/example.json as the shape. Times are seconds; `[x, z]` spots and `[x, y, z]` places are metres, with x to the right of the picture, y up and z towards the camera.

| Field | Meaning |
|---|---|
| title | two short lines, on screen for the whole film |
| duration | 15 to 25 seconds, ending within one second of the last spoken word |
| voices | recorded `clip`, the second it starts, and `who` speaks: their mouth moves with it |
| captions | `text`, `at`, `until`; at most five words each |
| shots | `start`, `set`, `light` and `camera`; the camera glides `from`-`to` while looking `look`-`lookTo`, with optional `fov` |
| cast | `lead` and `sister`, each a list of beats in time order |
| props | `name`, `size`, optional `text` and `color`, and beats |
| quakes | camera shakes: `at`, `force` near 0.02, `decay`; give each a sound at the same `at` |
| sounds | `kind` and `at`, optional `volume` and `rate` |

## Cast beats

Each beat keeps what it does not change from the one before: `spot`, `turn` in degrees (0 faces the camera, 90 the right of the picture, -90 the left), `pose`, `face`, `look` as [sideways, up] degrees, `seat` as seat height.

- A changed `spot` makes the character walk there, arriving at the later beat. About 1.2 metres a second looks natural.
- `cut: true` jumps without walking; use it on the first beat after a change of set.
- `away: true` keeps the character out of the picture. `shake` near 1 trembles, `nod` and `no` near 1 move the head, `backwards: true` walks backwards.
- Poses and faces are in library/poses.js. Change a pose or a face at least every two seconds; a beat with a new face right after the line lands is the reaction the joke needs.

Characters are 1.3 metres tall. Keep them at z 0.6 to 1.2, in front of the furniture, and x within 0.55 when both are seen whole.

## Props

- Drawn here: `bag`, `sign`, `box` and `phone`, each with your `text`. Everything else is a folder in $SHORTS_ASSETS.
- A beat has a `place`, or `held` by a cast member: between both hands, or in the right hand with `hand: true`. `offset` moves it, `hidden: true` removes it.
- `move` is the seconds taken to get there; add `fall: true` for a drop, `arc` metres for a throw, `spin` turns, `tilt` degrees.
- Kitchen worktop height is 0.88 at z -0.3; table tops are in library/sets.js.

## Camera

| Shot | from | look |
|---|---|---|
| Both, whole | [0, 1.15, 4.6] | [0, 0.92, 0] |
| One, waist up | [x, 1.15, 3.0] | [x, 0.98, 0.6] |
| Face | [x, 1.12, 2.2] | [x, 1.05, 0.7] |

The title covers the top fifth and captions sit under the middle: keep faces between them. Sets are kitchen, dining, living, office, bedroom and yard; lights are day, evening and night.

Direct and record the voices as $SHORTS_CHANNEL/../voice/narration.md says: male voice for the lead, female for the sister, one part per spoken line. Its voice-N.wav files are the clips.

In episode.json the narration file is film/narration.wav with start_seconds 0, since the film places each voice line itself.
