import { createMixer } from "media-film/mixer";
import { hat, kick, metal, noiseHit, pluck, stream, sweep } from "media-film/instruments";
import { episode } from "./episode.js";

const effects = {
  step: (mixer, at) => noiseHit(mixer, at, { filter: "lowpass", frequency: 380, seconds: 0.09, level: 0.25 }),
  latch: (mixer, at) => { noiseHit(mixer, at, { frequency: 2400, seconds: 0.03, level: 0.25 }); stream(mixer, at, 1.2, { frequency: 180, level: 0.18 }); },
  rustle: (mixer, at) => { for (let i = 0; i < 26; i += 1) noiseHit(mixer, at + i * 0.045 + (i % 3) * 0.008, { filter: "highpass", frequency: 1500 + (i % 5) * 900, seconds: 0.07, level: 0.6, seed: 20 + i }); kick(mixer, at, { level: 0.9 }); kick(mixer, at + 0.35, { level: 0.8 }); },
  alarm: (mixer, at) => { for (let i = 0; i < 9; i += 1) pluck(mixer, at + i * 0.17, i % 2 ? 79 : 84, { seconds: 0.16, level: 0.32 }); },
  crunch: (mixer, at) => { kick(mixer, at, { level: 1, seconds: 0.7 }); for (let i = 0; i < 7; i += 1) noiseHit(mixer, at + i * 0.022, { frequency: 900 + i * 420, seconds: 0.09, level: 0.95, seed: 60 + i }); sweep(mixer, at, 0.9, { from: 900, to: 90, rising: false, level: 0.5 }); },
  plates: (mixer, at) => { for (let i = 0; i < 6; i += 1) metal(mixer, at + 0.75 + i * 0.13, { pitch: 700 + (i % 3) * 260, seconds: 0.35, level: 0.35 }); },
  click: (mixer, at) => { hat(mixer, at, { level: 0.5 }); noiseHit(mixer, at, { frequency: 3000, seconds: 0.03, level: 0.5 }); },
  cutlery: (mixer, at) => metal(mixer, at, { pitch: 1900, seconds: 0.25, level: 0.12 }),
};

export async function score(context, film) {
  const mixer = createMixer(context);
  const recording = await fetch(new URL("./narration.wav", import.meta.url));
  const voice = context.createBufferSource();
  voice.buffer = await context.decodeAudioData(await recording.arrayBuffer());
  const press = context.createDynamicsCompressor();
  press.threshold.value = -30; press.ratio.value = 4;
  const lift = context.createGain();
  lift.gain.value = 2;
  voice.connect(press).connect(lift).connect(context.destination);
  voice.start(0);
  stream(mixer, 0, film.duration, { frequency: 240, level: 0.04 });
  for (const { kind, at } of episode.sounds) effects[kind](mixer, at);
}
