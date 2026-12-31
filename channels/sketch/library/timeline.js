import { episode } from "./episode.js";

export const duration = episode.duration;
export const cuts = episode.shots.slice(1).map((shot) => shot.start);
export const hits = (episode.quakes ?? []).map((quake) => quake.at);
