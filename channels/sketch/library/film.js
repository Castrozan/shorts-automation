import { studioEnvironment } from "media-film/kit";
import { cuts, duration, hits } from "./timeline.js";

export const film = { width: 1080, height: 1920, fps: 30, duration, cuts, hits, loop: false, samples: 16, shutter: 0.5 };

const ink = "#241c1a";

function paintPerson(pen, look) {
  const limbs = () => {
    pen.lineCap = pen.lineJoin = "round";
    return [
      { path: new Path2D(`M250 640 L${look.feet[0]} 930`), width: 62, color: look.trousers },
      { path: new Path2D(`M330 640 L${look.feet[1]} 930`), width: 62, color: look.trousers },
      { path: new Path2D(look.arms[0]), width: 52, color: look.sleeve },
      { path: new Path2D(look.arms[1]), width: 52, color: look.sleeve },
    ];
  };
  const body = new Path2D("M205 385 Q290 345 375 385 L392 660 Q290 690 190 660 Z");
  const head = new Path2D("M170 210 Q165 90 290 85 Q418 90 412 215 Q405 340 290 345 Q176 340 170 210 Z");
  const hair = new Path2D(look.hair);
  const shoes = look.feet.map((x) => new Path2D(`M${x - 40} 962 q0 -58 44 -58 q70 6 72 58 Z`));
  const hands = look.hands.map(([x, y]) => { const p = new Path2D(); p.arc(x, y, 31, 0, 7); return p; });
  for (const [extra, color] of [[46, "#fffaf0"], [18, ink]]) {
    pen.strokeStyle = pen.fillStyle = color;
    for (const limb of limbs()) { pen.lineWidth = limb.width + extra; pen.stroke(limb.path); }
    for (const shape of [body, head, hair, ...shoes, ...hands]) { pen.lineWidth = extra; pen.stroke(shape); pen.fill(shape); }
  }
  for (const limb of limbs().slice(0, 2)) { pen.strokeStyle = limb.color; pen.lineWidth = limb.width; pen.stroke(limb.path); }
  pen.fillStyle = "#f7f1e3";
  shoes.forEach((shoe) => pen.fill(shoe));
  const fill = (shape, color) => { pen.fillStyle = color; pen.fill(shape); pen.strokeStyle = ink; pen.lineWidth = 9; pen.stroke(shape); };
  fill(body, look.top);
  for (const limb of limbs().slice(2)) { pen.strokeStyle = ink; pen.lineWidth = limb.width + 18; pen.stroke(limb.path); pen.strokeStyle = limb.color; pen.lineWidth = limb.width; pen.stroke(limb.path); }
  hands.forEach((hand) => fill(hand, look.skin));
  fill(head, look.skin);
  fill(hair, look.hairColor);
  look.face(pen);
}

const eye = (pen, x, y, r, dx, dy) => {
  pen.fillStyle = "#fff"; pen.strokeStyle = ink; pen.lineWidth = 7;
  pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); pen.stroke();
  pen.fillStyle = ink; pen.beginPath(); pen.arc(x + dx, y + dy, r * 0.42, 0, 7); pen.fill();
};
const line = (pen, d, width = 10) => { pen.strokeStyle = ink; pen.lineWidth = width; pen.stroke(new Path2D(d)); };

const thief = {
  top: "#1f8a86", sleeve: "#1f8a86", trousers: "#e9dcc0", skin: "#f0b98d", hairColor: "#3b2a24", feet: [205, 395],
  arms: ["M225 425 Q140 500 175 590", "M360 425 Q470 440 505 350"], hands: [[178, 600], [510, 335]],
  hair: "M160 200 Q140 60 290 52 Q440 50 424 190 Q400 130 350 150 Q330 110 280 145 Q230 115 215 165 Q180 160 160 200 Z",
  face: (pen) => { eye(pen, 270, 220, 32, 13, 4); eye(pen, 355, 220, 32, 13, 4); line(pen, "M232 168 L292 178"); line(pen, "M335 176 L388 160"); pen.fillStyle = "#fff"; const teeth = new Path2D("M270 282 h92 v26 h-92 Z"); pen.fill(teeth); line(pen, "M270 282 h92 v26 h-92 Z M301 282 v26 M331 282 v26", 7); },
};
const judge = {
  top: "#e5533d", sleeve: "#e5533d", trousers: "#33415c", skin: "#9a5f3f", hairColor: "#1f1720", feet: [250, 335],
  arms: ["M215 430 Q180 540 340 545", "M368 430 Q400 540 250 565"], hands: [[345, 540], [245, 570]],
  hair: "M150 330 Q110 60 290 48 Q470 60 432 330 Q400 300 408 190 Q300 170 260 130 Q230 190 174 200 Q180 300 150 330 Z",
  face: (pen) => { eye(pen, 245, 225, 27, -10, 0); eye(pen, 330, 225, 27, -10, 0); pen.fillStyle = "#9a5f3f"; pen.fillRect(212, 192, 150, 24); line(pen, "M214 216 h60 M302 216 h58"); line(pen, "M255 295 h66"); },
};

export async function createFilm(shot) {
  const { THREE } = shot;
  shot.renderer.shadowMap.enabled = true;
  shot.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(shot.renderer);
  scene.environmentIntensity = 0.07;
  const camera = new THREE.PerspectiveCamera(42, shot.aspect, 0.1, 60);
  scene.add(camera);
  const matte = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const box = (w, h, d, x, y, z, material) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  const cream = matte(0xeadfc6), teal = matte(0x2a7f7c, 0.4), wood = matte(0xa8693a, 0.5), white = matte(0xf3efe6, 0.3), steel = new THREE.MeshStandardMaterial({ color: 0xcfd3d4, metalness: 1, roughness: 0.3 });
  for (let i = -6; i < 7; i += 1) for (let j = -4; j < 8; j += 1) box(0.98, 0.1, 0.98, i, -0.05, j, matte((i + j) % 2 ? 0xe6d9bd : 0x3f8f8a, 0.35));
  box(14, 9, 0.2, 0, 4.5, -2.1, cream);
  box(14, 0.35, 0.3, 0, 0.17, -1.95, white);
  for (let i = 0; i < 3; i += 1) { const x = -3.5 + i * 1.28; box(1.24, 1.5, 1.3, x, 0.85, -1.3, teal); box(1.1, 1.3, 0.06, x, 0.85, -0.63, matte(0x33928e, 0.4)); box(0.4, 0.06, 0.08, x, 1.32, -0.57, steel); box(1.24, 1.2, 0.8, x, 4.3, -1.6, teal); }
  box(3.95, 0.14, 1.5, -2.22, 1.67, -1.25, wood);
  box(1.7, 2, 0.12, -2.3, 3.0, -1.98, white);
  const night = box(1.45, 1.75, 0.1, -2.3, 3.0, -1.93, new THREE.MeshStandardMaterial({ color: 0x1b2f55, emissive: 0x1b2f55, emissiveIntensity: 1.2 }));
  night.castShadow = false;
  box(0.07, 1.75, 0.13, -2.3, 3.0, -1.9, white); box(1.45, 0.07, 0.13, -2.3, 3.0, -1.9, white);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.4, 40), matte(0xe5533d, 0.3)); pot.position.set(-3.2, 1.95, -1.2); pot.castShadow = true; scene.add(pot);
  const fridge = matte(0xf0e6cf, 0.25);
  box(0.12, 4, 1.4, 0.55, 2, -1.2, fridge); box(0.12, 4, 1.4, 2.35, 2, -1.2, fridge); box(1.9, 0.12, 1.4, 1.45, 4, -1.2, fridge); box(1.9, 0.2, 1.4, 1.45, 0.1, -1.2, fridge);
  box(1.8, 3.8, 0.05, 1.45, 2, -1.85, new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffd78a, emissiveIntensity: 0.35 }));
  for (const [y, colors] of [[1.0, [0xe5533d, 0x7fb069, 0xf2c14e]], [1.95, [0xf2c14e, 0xf7f1e3, 0xe5533d]], [2.9, [0x7fb069, 0x2a7f7c, 0xf7f1e3]]]) {
    box(1.7, 0.05, 1.1, 1.45, y, -1.25, white);
    colors.forEach((color, i) => { const jar = new THREE.Mesh(i % 2 ? new THREE.BoxGeometry(0.4, 0.5, 0.4) : new THREE.CylinderGeometry(0.19, 0.19, 0.58, 32), matte(color, 0.35)); jar.position.set(0.95 + i * 0.5, y + 0.3, -1.1); jar.castShadow = true; scene.add(jar); });
  }
  const door = box(0.14, 3.9, 1.75, 2.75, 2, 0.35, fridge); door.rotation.y = 0.45;

  const person = (look, height, x, z) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 620, height: 1000 });
    paintPerson(canvas.getContext("2d"), look);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    const geometry = new THREE.PlaneGeometry(height * 0.62, height); geometry.translate(0, height * 0.48, 0);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.22 }));
    mesh.position.set(x, 0, z); mesh.castShadow = true; scene.add(mesh);
    return mesh;
  };
  const lead = person(thief, 2.9, 0.45, 1.0);
  const watcher = person(judge, 2.75, -1.25, 0.1);

  const moon = new THREE.DirectionalLight(0x9db8ff, 0.8); moon.position.set(-5, 8, 7); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  const glow = new THREE.SpotLight(0xffd68a, 38, 14, 1.1, 0.6, 1.8); glow.position.set(1.5, 3.2, -0.9); glow.target.position.set(-0.2, 0.6, 3); glow.castShadow = true; glow.shadow.mapSize.set(2048, 2048);
  const front = new THREE.PointLight(0xffc98a, 5, 12); front.position.set(1.2, 3.2, 4);
  scene.add(moon, glow, glow.target, front);

  const strip = Object.assign(document.createElement("canvas"), { width: 1000, height: 240 });
  const pen = strip.getContext("2d");
  pen.fillStyle = "#fff8e6"; pen.beginPath(); pen.moveTo(12, 20);
  for (let x = 12; x <= 988; x += 16) pen.lineTo(x, 14 + ((x * 7) % 13));
  for (let x = 988; x >= 12; x -= 16) pen.lineTo(x, 214 + ((x * 11) % 17));
  pen.fill();
  pen.fillStyle = ink; pen.textAlign = "center"; pen.font = "900 80px 'Arial Black', Arial"; pen.fillText("GETTING A SNACK", 500, 106); pen.fillText("QUIETLY", 500, 192);
  const stripTexture = new THREE.CanvasTexture(strip); stripTexture.colorSpace = THREE.SRGBColorSpace;
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.24), new THREE.MeshBasicMaterial({ map: stripTexture, transparent: true, depthTest: false, toneMapped: false }));
  title.renderOrder = 10; camera.add(title);
  const viewHeight = 2 * Math.tan((21 * Math.PI) / 180) * 7.8;
  title.scale.setScalar(viewHeight * shot.aspect * 0.8); title.position.set(0, viewHeight * 0.34, -7.8); title.rotation.z = 0.02;

  return (time) => {
    lead.position.x = 0.45 + 0.04 * Math.sin(time * 5);
    lead.rotation.z = 0.03 * Math.sin(time * 5);
    watcher.rotation.z = 0.008 * Math.sin(time * 2);
    camera.position.set(-0.3 + time * 0.03, 2.5, 8.8 - time * 0.08);
    camera.lookAt(0.05, 2.35, 0);
    shot.background(0x141a2a);
    shot.render(scene, camera, { focus: 7.8, aperture: 0.02 });
  };
}
