import { file } from "./build.js";

export async function createMouths(episode) {
  const data = await (await fetch(file("narration.wav"))).arrayBuffer();
  const view = new DataView(data);
  let offset = 12, rate = 0;
  const tag = (at) => String.fromCharCode(...[0, 1, 2, 3].map((index) => view.getUint8(at + index)));
  while (tag(offset) !== "data") {
    if (tag(offset) === "fmt ") rate = view.getUint32(offset + 12, true);
    offset += 8 + view.getUint32(offset + 4, true);
  }
  const step = Math.round(rate / 100), count = Math.floor(view.getUint32(offset + 4, true) / 2 / step);
  const levels = Array.from({ length: count }, (_, block) => {
    let power = 0;
    for (let index = 0; index < step; index += 1) power += (view.getInt16(offset + 8 + (block * step + index) * 2, true) / 32768) ** 2;
    return Math.sqrt(power / step);
  });
  const top = Math.max(1e-6, ...levels);
  return (who, time) => {
    const speaking = episode.voices.filter((voice) => voice.at <= time + 0.03).at(-1);
    if (!speaking || speaking.who !== who) return 0;
    const center = Math.round(time * 100);
    let sum = 0;
    for (let index = center - 3; index <= center + 3; index += 1) sum += levels[index] ?? 0;
    const open = Math.min(1, (sum / 7 / top) * 2.4);
    return open < 0.05 ? 0 : open;
  };
}
