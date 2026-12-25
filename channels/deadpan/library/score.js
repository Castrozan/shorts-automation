import { createMixer } from "media-film/mixer";
import { kick, noiseHit, pluck, stream } from "media-film/instruments";
import { episode } from "./episode.js";

export async function score(context, film) {
  const mixer = createMixer(context);
  const recording = await fetch(new URL("./narration.wav", import.meta.url));
  const voice = context.createBufferSource();
  voice.buffer = await context.decodeAudioData(await recording.arrayBuffer());
  voice.connect(context.destination);
  voice.start(episode.narrationStart);
  stream(mixer, 0, film.duration, { frequency: 420, level: 0.12 });
  for (const line of episode.lines) pluck(mixer, line.start, 43, { level: 0.12 });
  kick(mixer, episode.stampAt, { level: 0.5 });
  noiseHit(mixer, episode.stampAt, { level: 0.35 });
}
