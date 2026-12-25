import { castMember, ink } from "./cast.js";
import { episode } from "./episode.js";
import { kitchen, street } from "./sets.js";
import { cuts, duration, hits } from "./timeline.js";

export const film = { width: 1080, height: 1920, fps: 30, duration, cuts, hits, loop: false, samples: 16, shutter: 0.5 };

const ease = (value) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };
const mix = (from, to, amount) => from.map((value, i) => value + (to[i] - value) * amount);

function overlay(THREE, camera, distance, width, height, draw) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  draw(canvas.getContext("2d"));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, height / width), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
  mesh.renderOrder = 10;
  mesh.position.z = -distance;
  camera.add(mesh);
  return mesh;
}

function paintTitle(pen) {
  pen.fillStyle = "#fff8e6"; pen.beginPath(); pen.moveTo(12, 20);
  for (let x = 12; x <= 988; x += 16) pen.lineTo(x, 14 + ((x * 7) % 13));
  for (let x = 988; x >= 12; x -= 16) pen.lineTo(x, 224 + ((x * 11) % 17));
  pen.fill();
  pen.fillStyle = ink; pen.textAlign = "center"; pen.font = "92px Title";
  episode.title.forEach((line, i) => pen.fillText(line, 500, 112 + i * 98));
}

function paintCaption(text) {
  return (pen) => {
    pen.textAlign = "center"; pen.lineJoin = "round"; pen.font = "84px Title";
    pen.strokeStyle = ink; pen.lineWidth = 22; pen.strokeText(text, 500, 105);
    pen.fillStyle = "#fffaf0"; pen.fillText(text, 500, 105);
  };
}

export async function createFilm(shot) {
  const { THREE } = shot;
  document.fonts.add(await new FontFace("Title", "url(/fonts/Anton-Regular.ttf)").load());
  shot.renderer.shadowMap.enabled = true;
  shot.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sets = { kitchen: kitchen(THREE, shot.renderer), street: street(THREE, shot.renderer) };
  const camera = new THREE.PerspectiveCamera(42, shot.aspect, 0.1, 60);
  const distance = 4, viewHeight = 2 * Math.tan((21 * Math.PI) / 180) * distance, viewWidth = viewHeight * shot.aspect;
  const title = overlay(THREE, camera, distance, 1000, 250, paintTitle);
  title.scale.setScalar(viewWidth * 0.8); title.position.y = viewHeight * 0.34; title.rotation.z = 0.02;
  const captions = episode.captions.map((caption) => {
    const mesh = overlay(THREE, camera, distance, 1000, 150, paintCaption(caption.text));
    mesh.scale.setScalar(viewWidth * 0.82); mesh.position.y = -viewHeight * 0.2;
    return { ...caption, mesh };
  });
  const shots = episode.shots.map((plan, i) => {
    const people = (plan.cast ?? []).map((member) => {
      const frames = member.pose.map((pose) => { const mesh = castMember(THREE, { ...member, pose }); sets[plan.set].scene.add(mesh); return mesh; });
      return { ...member, frames };
    });
    return { ...plan, people, end: episode.shots[i + 1]?.start ?? duration };
  });

  return (time) => {
    const current = shots.findLast((plan) => plan.start <= time) ?? shots[0];
    for (const plan of shots) for (const person of plan.people) person.frames.forEach((mesh) => { mesh.visible = false; });
    const elapsed = time - current.start, progress = elapsed / (current.end - current.start);
    for (const person of current.people) {
      const step = Math.floor(elapsed * 4) % person.frames.length, mesh = person.frames[step];
      const [x, z] = mix(person.from, person.to ?? person.from, person.to ? ease(progress * 1.1) : 0);
      mesh.visible = true;
      mesh.position.set(x, person.frames.length > 1 ? 0.06 * Math.abs(Math.sin(elapsed * 4 * Math.PI)) : 0, z);
      mesh.rotation.z = person.tremble ? 0.012 * Math.sin(time * 70) : 0.012 * Math.sin(time * 3);
    }
    const stage = sets[current.set];
    if (current.set === "kitchen") stage.update({ open: current.opens ? ease((elapsed - current.opens) / 0.7) : current.open ?? 0, lampOn: Boolean(current.lamp), since: current.platesFall ? elapsed : current.platesFallen ? 9 : -1 });
    else stage.update(elapsed);
    const position = mix(current.camera.from, current.camera.to ?? current.camera.from, ease(progress));
    const quake = episode.quakes.filter((q) => time >= q.at).reduce((sum, q) => sum + q.force * Math.exp(-(time - q.at) * q.decay), 0);
    camera.position.set(position[0] + quake * Math.sin(time * 83), position[1] + quake * Math.sin(time * 97 + 1), position[2]);
    camera.lookAt(...current.camera.look);
    camera.rotateZ(quake * 0.25 * Math.sin(time * 71));
    if (camera.parent !== stage.scene) stage.scene.add(camera);
    for (const caption of captions) caption.mesh.visible = time >= caption.at && time < caption.until;
    shot.background(0x141a2a);
    shot.render(stage.scene, camera, { focus: distance, aperture: 0 });
  };
}
