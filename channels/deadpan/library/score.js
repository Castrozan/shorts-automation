import { episode } from "./episode.js";

export async function score(context) {
  const recording = await fetch(new URL("./narration.wav", import.meta.url));
  const voice = context.createBufferSource();
  voice.buffer = await context.decodeAudioData(await recording.arrayBuffer());
  voice.connect(context.destination);
  voice.start(episode.narrationStart);
}
