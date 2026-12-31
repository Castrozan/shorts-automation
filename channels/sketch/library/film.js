import { smooth } from "media-film/kit";
import { createActor } from "./actor.js";
import { createBuilder } from "./build.js";
import { episode } from "./episode.js";
import { createMouths } from "./mouth.js";
import { createOverlay } from "./overlay.js";
import { createProp } from "./props.js";
import { createSet } from "./sets.js";
import { cuts, duration, hits } from "./timeline.js";

export const film = { width: 1080, height: 1920, fps: 30, duration, cuts, hits, loop: false, samples: 6, shutter: 0.4,
  finish: () => ({ bloom: 0.05, bloomThreshold: 2.5, aberration: 0, vignette: 0.15, grain: 0.006 }) };

export async function createFilm(shot) {
  const { THREE } = shot;
  shot.renderer.shadowMap.enabled = true;
  document.fonts.add(await new FontFace("Title", "url(/fonts/Anton-Regular.ttf)").load());
  const builder = createBuilder(THREE);
  const names = [...new Set(episode.shots.map((plan) => plan.set))];
  const sets = new Map(await Promise.all(names.map(async (name) => [name, await createSet(THREE, builder, name)])));
  const actors = new Map(await Promise.all(Object.entries(episode.cast).map(async ([name, beats]) => [name, await createActor(THREE, builder, name, beats)])));
  const props = await Promise.all((episode.props ?? []).map((plan) => createProp(THREE, builder, plan)));
  const mouth = await createMouths(episode);
  const overlay = createOverlay(THREE, episode);
  const camera = new THREE.PerspectiveCamera(32, shot.aspect, 0.05, 40);

  return (time) => {
    const index = Math.max(0, episode.shots.findLastIndex((plan) => plan.start <= time + 1e-6));
    const plan = episode.shots[index];
    const end = episode.shots[index + 1]?.start ?? duration;
    const amount = smooth(Math.min(1, (time - plan.start) / (end - plan.start)));
    const stage = sets.get(plan.set);
    stage.light(plan.light);
    for (const [name, actor] of actors) { stage.scene.add(actor.holder); actor.update(time, mouth(name, time)); }
    for (const prop of props) { stage.scene.add(prop.holder); prop.update(time, actors); }
    const { from, to = from, look, lookTo = look, fov = 32 } = plan.camera;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(...from).lerp(new THREE.Vector3(...to), amount);
    const target = new THREE.Vector3(...look).lerp(new THREE.Vector3(...lookTo), amount);
    const quake = (episode.quakes ?? []).filter((hit) => time >= hit.at).reduce((sum, hit) => sum + hit.force * Math.exp(-(time - hit.at) * (hit.decay ?? 4)), 0);
    camera.position.x += quake * Math.sin(time * 83) + 0.003 * Math.sin(time * 1.9);
    camera.position.y += quake * Math.sin(time * 97 + 1) + 0.002 * Math.sin(time * 2.7);
    camera.lookAt(target);
    camera.rotateZ(quake * 0.3 * Math.sin(time * 71));
    overlay.update(time);
    shot.background(0x05070c);
    shot.render(stage.scene, camera, { focus: camera.position.distanceTo(target), aperture: 0 });
    shot.render(overlay.scene, overlay.camera);
  };
}
