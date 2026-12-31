import { episode } from "./episode.js";

const recorded = {
  step: { files: ["step-502504", "step-502505", "step-502511"], from: 0.02, length: 0.42, peak: 0.13 },
  rustle: { files: ["rustle-411221"], from: 0.02, length: 0.6, peak: 0.18 },
  crinkle: { files: ["rustle-811920"], from: 0.03, length: 1.12, peak: 0.6 },
  crunch: { files: ["crunch-411220"], from: 0.44, length: 0.62, peak: 0.8 },
  latch: { files: ["latch-538934"], from: 0.82, length: 0.75, peak: 0.4 },
  smash: { files: ["plates-565642"], from: 0.01, length: 0.8, peak: 0.7 },
  click: { files: ["click-395125"], from: 0.05, length: 0.14, peak: 0.5 },
  cutlery: { files: ["cutlery-450783"], from: 0.98, length: 0.22, peak: 0.22 },
  alarm: { files: ["alarm-462414"], from: 3.36, length: 1.48, peak: 0.3 },
};

async function load(context, path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`Missing sound ${path}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

function loudest(buffer, from, length) {
  const samples = buffer.getChannelData(0);
  let peak = 1e-6;
  for (let index = Math.floor(from * buffer.sampleRate); index < Math.min(samples.length, (from + length) * buffer.sampleRate); index += 1) peak = Math.max(peak, Math.abs(samples[index]));
  return peak;
}

function roomTone(context, seconds) {
  const buffer = context.createBuffer(1, Math.ceil(seconds * context.sampleRate), context.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 1;
  let low = 0;
  for (let index = 0; index < samples.length; index += 1) {
    seed = (seed * 16807) % 2147483647;
    low += 0.03 * ((seed / 1073741823.5 - 1) - low);
    samples[index] = low * 0.07;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  return source;
}

export async function score(context) {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -5; limiter.knee.value = 3; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.12;
  limiter.connect(context.destination);
  const room = roomTone(context, episode.duration);
  room.connect(limiter);
  room.start(0);
  const press = context.createDynamicsCompressor();
  press.threshold.value = -22; press.ratio.value = 3.5; press.attack.value = 0.004;
  press.connect(limiter);
  const narration = await load(context, "narration.wav");
  const speech = context.createBufferSource();
  speech.buffer = narration;
  const level = context.createGain();
  level.gain.value = 0.9 / loudest(narration, 0, narration.duration);
  speech.connect(level).connect(press);
  speech.start(0);
  for (const [index, sound] of (episode.sounds ?? []).entries()) {
    const kind = recorded[sound.kind];
    if (!kind) throw new Error(`Unknown sound ${sound.kind}: use ${Object.keys(recorded).join(", ")}`);
    const buffer = await load(context, `sounds/${kind.files[index % kind.files.length]}.wav`);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = sound.rate ?? 1;
    const gain = context.createGain();
    const length = Math.min(kind.length, buffer.duration - kind.from), end = sound.at + length / source.playbackRate.value;
    const volume = ((sound.volume ?? 1) * kind.peak) / loudest(buffer, kind.from, length);
    gain.gain.setValueAtTime(0, sound.at);
    gain.gain.linearRampToValueAtTime(volume, sound.at + 0.008);
    gain.gain.setValueAtTime(volume, Math.max(sound.at + 0.008, end - 0.06));
    gain.gain.linearRampToValueAtTime(0, end);
    source.connect(gain).connect(limiter);
    source.start(sound.at, kind.from, length);
  }
}
