import { seededRandom, studioEnvironment } from "media-film/kit";
import { episode } from "./episode.js";
import { cuts, duration, hits } from "./timeline.js";

const lines = episode.lines.map((line) => line.text);

export const film = { width: 1080, height: 1920, fps: 30, duration, cuts, hits, loop: false, samples: 16, shutter: 0.5 };

async function loadRecordFonts() {
  const faces = [
    new FontFace("RecordSerif", `url(${new URL("./record-serif.ttf", import.meta.url)})`, { weight: "400 700" }),
    new FontFace("RecordTypewriter", `url(${new URL("./record-typewriter.ttf", import.meta.url)})`),
  ];
  for (const face of await Promise.all(faces.map((face) => face.load()))) document.fonts.add(face);
}

function recordFontSize(pen) {
  pen.font = "700 100px RecordSerif";
  const widest = Math.max(...lines.map((line) => pen.measureText(line).width));
  return Math.min(56, Math.floor((880 / widest) * 100));
}

function paintCard(canvas, visibleLines, stamped) {
  const pen = canvas.getContext("2d");
  pen.clearRect(0, 0, 1000, 1100);
  const height = 235 + visibleLines * 78;
  pen.fillStyle = "#efe4c8";
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(1000, 0);
  for (let x = 1000; x >= 0; x -= 20) pen.lineTo(x, height + ((x / 20) % 2) * 9);
  pen.fill();
  const random = seededRandom(8);
  for (let i = 0; i < 900; i += 1) {
    pen.fillStyle = `rgba(110,80,40,${random() * 0.09})`;
    pen.fillRect(random() * 1000, random() * (height - 8), 2 + random() * 5, 2);
  }
  pen.fillStyle = "#1d1a17";
  pen.font = "34px RecordTypewriter";
  pen.fillText(episode.record, 60, 78);
  pen.textAlign = "right";
  pen.fillText(episode.entry, 940, 78);
  pen.textAlign = "left";
  pen.fillRect(60, 102, 880, 4);
  pen.font = `700 ${recordFontSize(pen)}px RecordSerif`;
  lines.slice(0, visibleLines).forEach((line, i) => pen.fillText(line, 60, 190 + i * 78));
  if (stamped) {
    pen.save();
    pen.font = "44px RecordTypewriter";
    pen.translate(Math.min(800, 916 - pen.measureText(episode.stamp).width / 2), height - 90);
    pen.rotate(-0.16);
    pen.strokeStyle = pen.fillStyle = "rgba(168,38,28,.82)";
    pen.lineWidth = 7;
    const boxWidth = pen.measureText(episode.stamp).width + 48;
    pen.strokeRect(-boxWidth / 2, -42, boxWidth, 84);
    pen.textAlign = "center";
    pen.fillText(episode.stamp, 0, 15);
    pen.restore();
  }
}

export async function createFilm(shot) {
  const { THREE } = shot;
  await loadRecordFonts();
  const random = seededRandom(episode.seed);
  shot.renderer.shadowMap.enabled = true;
  shot.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(shot.renderer);
  scene.environmentIntensity = 0.35;
  scene.fog = new THREE.Fog(episode.colors.background, 9, 30);
  const camera = new THREE.PerspectiveCamera(50, shot.aspect, 0.1, 80);
  scene.add(camera);

  const points = [];
  let heading = 0;
  const cursor = new THREE.Vector3();
  for (let i = 0; i < 46; i += 1) {
    points.push(cursor.clone());
    heading += (random() - 0.5) * 1.5 - heading * 0.18;
    cursor.add(new THREE.Vector3(Math.sin(heading) * 2.2, -0.5 - random() * 0.35, -Math.cos(heading) * 2.2));
  }
  const course = new THREE.CatmullRomCurve3(points);
  const up = new THREE.Vector3(0, 1, 0);
  const frameAt = (u) => {
    const tangent = course.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    return { center: course.getPointAt(u), tangent, side, normal: new THREE.Vector3().crossVectors(side, tangent) };
  };

  const profile = [];
  for (let i = 0; i <= 14; i += 1) { const a = Math.PI * (1.02 + (0.96 * i) / 14); profile.push([Math.cos(a) * 0.42, Math.sin(a) * 0.42]); }
  for (let i = 14; i >= 0; i -= 1) { const a = Math.PI * (1.02 + (0.96 * i) / 14); profile.push([Math.cos(a) * 0.52, Math.sin(a) * 0.52]); }
  profile.push(profile[0]);
  const positions = [], indices = [], rings = 900;
  for (let r = 0; r <= rings; r += 1) {
    const { center, side, normal } = frameAt(r / rings);
    for (const [x, y] of profile) { const p = center.clone().addScaledVector(side, x).addScaledVector(normal, y); positions.push(p.x, p.y, p.z); }
  }
  const width = profile.length;
  for (let r = 0; r < rings; r += 1) for (let c = 0; c < width - 1; c += 1) { const a = r * width + c; indices.push(a, a + 1, a + width, a + 1, a + width + 1, a + width); }
  const trackGeometry = new THREE.BufferGeometry();
  trackGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  trackGeometry.setIndex(indices);
  trackGeometry.computeVertexNormals();
  const wood = new THREE.MeshStandardMaterial({ color: episode.colors.track, roughness: 0.5, side: THREE.DoubleSide });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x5b3420, roughness: 0.65 });
  const solid = (geometry, material) => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  solid(trackGeometry, wood);
  for (let i = 1; i < 60; i += 1) {
    const { center } = frameAt(i / 60);
    const post = solid(new THREE.CylinderGeometry(0.07, 0.09, 9, 16), darkWood);
    post.position.copy(center).add(new THREE.Vector3(0, -5.02, 0));
  }
  for (let i = 0; i < 80; i += 1) {
    const { center, side } = frameAt(0.02 + 0.96 * random());
    const height = 1 + random() * 5;
    const block = solid(new THREE.BoxGeometry(0.8 + random() * 1.4, height, 0.8 + random() * 1.4), new THREE.MeshStandardMaterial({ color: episode.colors.blocks[Math.floor(random() * episode.colors.blocks.length)], roughness: 0.7 }));
    block.position.copy(center).addScaledVector(side, (random() < 0.5 ? -1 : 1) * (2.3 + random() * 4)).add(new THREE.Vector3(0, -2.6 - random() * 2, 0));
    block.rotation.y = random() * 3;
  }

  const marble = solid(new THREE.SphereGeometry(0.33, 64, 48), new THREE.MeshPhysicalMaterial({ color: episode.colors.marble, roughness: 0.08, clearcoat: 1 }));
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.326, 0.035, 16, 64), new THREE.MeshStandardMaterial({ color: 0xcfc3aa, roughness: 0.3 }));
  marble.add(stripe);
  const sun = new THREE.DirectionalLight(0xffd9a0, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0x8fc7cf, 0x20140c, 0.8));

  const canvas = Object.assign(document.createElement("canvas"), { width: 1000, height: 1100 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.1), new THREE.MeshBasicMaterial({ map: texture, transparent: true, fog: false, depthTest: false, toneMapped: false }));
  card.renderOrder = 10;
  camera.add(card);
  const viewWidth = 2 * Math.tan((25 * Math.PI) / 180) * 4 * shot.aspect;
  card.scale.setScalar(viewWidth * 0.84);
  card.position.set(0, 0.35, -4);
  let painted = -1;

  return (time) => {
    const u = 0.04 + (time * 0.62) / duration;
    const { center, normal, side } = frameAt(u);
    marble.position.copy(center).addScaledVector(normal, -0.09);
    marble.quaternion.setFromAxisAngle(side, (-u * course.getLength()) / 0.33);
    const behind = course.getPointAt(Math.max(0, u - 0.026));
    camera.position.copy(behind).add(new THREE.Vector3(0.35, 2.1, 0));
    camera.lookAt(course.getPointAt(u + 0.022).add(new THREE.Vector3(0, 0.75, 0)));
    sun.position.copy(center).add(new THREE.Vector3(6, 11, 4));
    sun.target.position.copy(center);
    const visible = Math.max(1, episode.lines.filter((line) => line.start <= time).length);
    const stamped = time >= episode.stampAt;
    const state = visible + (stamped ? 0.5 : 0);
    if (state !== painted) { paintCard(canvas, visible, stamped); texture.needsUpdate = true; painted = state; }
    shot.background(episode.colors.background);
    shot.render(scene, camera, { focus: 4, aperture: 0 });
  };
}
