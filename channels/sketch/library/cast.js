export const ink = "#241c1a";

const looks = {
  lead: {
    top: "#1f8a86", trousers: "#e9dcc0", skin: "#f0b98d", hairColor: "#3b2a24",
    hair: "M160 200 Q140 60 290 52 Q440 50 424 190 Q400 130 350 150 Q330 110 280 145 Q230 115 215 165 Q180 160 160 200 Z",
  },
  sister: {
    top: "#e5533d", trousers: "#33415c", skin: "#9a5f3f", hairColor: "#1f1720",
    hair: "M150 330 Q110 60 290 48 Q470 60 432 330 Q400 300 408 190 Q300 170 260 130 Q230 190 174 200 Q180 300 150 330 Z",
  },
};

const poses = {
  sneakA: { feet: [185, 400], arms: ["M225 425 Q150 470 185 520", "M360 425 Q450 470 470 400"], hands: [[190, 515], [472, 390]] },
  sneakB: { feet: [255, 330], arms: ["M225 425 Q130 440 165 380", "M360 425 Q440 520 480 480"], hands: [[165, 372], [486, 474]] },
  reach: { feet: [215, 380], arms: ["M225 425 Q140 500 175 590", "M360 425 Q470 440 535 400"], hands: [[178, 600], [545, 392]] },
  holdBag: { feet: [225, 370], arms: ["M222 430 Q190 560 275 598", "M364 430 Q470 540 440 598"], hands: [[282, 600], [438, 600]], bag: [360, 560] },
  crunch: { feet: [225, 370], arms: ["M225 430 Q190 590 290 600", "M360 425 Q470 430 385 315"], hands: [[285, 605], [378, 305]], bag: [330, 620] },
  dine: { feet: [240, 340], arms: ["M215 430 Q130 520 190 590", "M368 430 Q470 520 420 420"], hands: [[195, 595], [415, 412]], fork: [415, 412] },
};

function eye(pen, x, y, radius, gaze, lid, skin) {
  pen.fillStyle = "#fff"; pen.strokeStyle = ink; pen.lineWidth = 7;
  pen.beginPath(); pen.arc(x, y, radius, 0, 7); pen.fill(); pen.stroke();
  pen.fillStyle = ink; pen.beginPath(); pen.arc(x + gaze[0] * radius * 0.45, y + gaze[1] * radius * 0.45, radius * 0.38, 0, 7); pen.fill();
  if (lid) {
    pen.save(); pen.beginPath(); pen.arc(x, y, radius + 1, 0, 7); pen.clip();
    pen.fillStyle = skin; pen.fillRect(x - radius - 4, y - radius - 4, radius * 2 + 8, radius * lid * 2); pen.restore();
    stroke(pen, `M${x - radius} ${y - radius - 4 + radius * lid * 2} h${radius * 2}`, 9);
  }
}

function stroke(pen, path, width = 10, color = ink) { pen.strokeStyle = color; pen.lineWidth = width; pen.stroke(new Path2D(path)); }

const mouths = {
  grit: (pen) => { pen.fillStyle = "#fff"; pen.fill(new Path2D("M268 282 h92 v28 h-92 Z")); stroke(pen, "M268 282 h92 v28 h-92 Z M299 282 v28 M330 282 v28", 7); },
  smirk: (pen) => stroke(pen, "M262 292 Q315 318 365 272"),
  flat: (pen) => stroke(pen, "M262 296 h72"),
  tiny: (pen) => { pen.fillStyle = ink; pen.beginPath(); pen.ellipse(315, 298, 11, 14, 0, 0, 7); pen.fill(); },
  gasp: (pen) => { pen.fillStyle = "#7c2320"; pen.beginPath(); pen.ellipse(315, 300, 30, 34, 0, 0, 7); pen.fill(); pen.strokeStyle = ink; pen.lineWidth = 9; pen.stroke(); },
};

const faces = {
  sly: { size: 30, gaze: [0.9, 0.1], lid: 0.35, brows: "M232 172 L292 184 M334 182 L388 168", mouth: "smirk" },
  nervous: { size: 36, gaze: [0.8, 0], lid: 0, brows: "M228 168 Q255 142 288 156 M336 156 Q366 142 392 168", mouth: "grit", sweat: true },
  horror: { size: 46, gaze: [0, 0], lid: 0, brows: "M222 158 Q250 128 284 142 M340 142 Q372 128 400 158", mouth: "tiny", sweat: true },
  shock: { size: 48, gaze: [-0.8, 0.1], lid: 0, brows: "M222 156 Q250 124 284 138 M340 138 Q372 124 400 156", mouth: "gasp", sweat: true },
  bored: { size: 29, gaze: [0.9, 0.2], lid: 0.55, brows: "", mouth: "flat" },
};

function bag(pen, [x, y]) {
  const shape = new Path2D(`M${x - 78} ${y - 95} l156 0 l-10 18 l14 150 l10 18 l-176 0 l10 -18 l-14 -150 Z`);
  pen.fillStyle = "#f2c14e"; pen.fill(shape); pen.strokeStyle = ink; pen.lineWidth = 10; pen.stroke(shape);
  pen.fillStyle = "#c2371f"; pen.beginPath(); pen.ellipse(x, y - 42, 62, 34, -0.12, 0, 7); pen.fill();
  pen.fillStyle = "#fff8e6"; pen.font = "34px Title"; pen.textAlign = "center"; pen.fillText("CRISPS", x, y - 29);
}

function paint(pen, name, poseName, faceName) {
  const look = looks[name], pose = poses[poseName], face = faces[faceName];
  pen.lineCap = pen.lineJoin = "round";
  const legs = pose.feet.map((x, i) => new Path2D(`M${i ? 330 : 250} 640 L${x} 925`));
  const arms = pose.arms.map((path) => new Path2D(path));
  const body = new Path2D("M205 385 Q290 345 375 385 L392 660 Q290 690 190 660 Z");
  const head = new Path2D("M170 210 Q165 90 290 85 Q418 90 412 215 Q405 340 290 345 Q176 340 170 210 Z");
  const hair = new Path2D(look.hair);
  const shoes = pose.feet.map((x) => new Path2D(`M${x - 40} 962 q0 -58 44 -58 q70 6 72 58 Z`));
  const hands = pose.hands.map(([x, y]) => { const path = new Path2D(); path.arc(x, y, 31, 0, 7); return path; });
  for (const [extra, color] of [[46, "#fffaf0"], [18, ink]]) {
    pen.strokeStyle = pen.fillStyle = color;
    legs.forEach((leg) => { pen.lineWidth = 62 + extra; pen.stroke(leg); });
    arms.forEach((arm) => { pen.lineWidth = 52 + extra; pen.stroke(arm); });
    [body, head, hair, ...shoes, ...hands].forEach((shape) => { pen.lineWidth = extra; pen.stroke(shape); pen.fill(shape); });
  }
  const fill = (shape, color) => { pen.fillStyle = color; pen.fill(shape); pen.strokeStyle = ink; pen.lineWidth = 9; pen.stroke(shape); };
  legs.forEach((leg) => { pen.strokeStyle = look.trousers; pen.lineWidth = 62; pen.stroke(leg); });
  shoes.forEach((shoe) => fill(shoe, "#f7f1e3"));
  fill(body, look.top);
  fill(head, look.skin);
  fill(hair, look.hairColor);
  eye(pen, 270, 222, face.size, face.gaze, face.lid, look.skin);
  eye(pen, 358, 222, face.size, face.gaze, face.lid, look.skin);
  if (face.brows) stroke(pen, face.brows, 11);
  mouths[face.mouth](pen);
  if (face.sweat) { const drop = new Path2D("M196 150 q-26 42 0 50 q26 -8 0 -50 Z"); pen.fillStyle = "#8fd3ea"; pen.fill(drop); pen.strokeStyle = ink; pen.lineWidth = 6; pen.stroke(drop); }
  if (pose.bag) bag(pen, pose.bag);
  if (pose.fork) stroke(pen, `M${pose.fork[0]} ${pose.fork[1] + 40} L${pose.fork[0] - 22} ${pose.fork[1] - 85} m-16 -34 l8 36 l22 -4 l-4 -36`, 11, "#cfd3d4");
  arms.forEach((arm) => { pen.strokeStyle = ink; pen.lineWidth = 70; pen.stroke(arm); pen.strokeStyle = look.top; pen.lineWidth = 52; pen.stroke(arm); });
  hands.forEach((hand) => fill(hand, look.skin));
}

export function castMember(THREE, { name, pose, face, height = 2.9, flip = false }) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 680, height: 1000 });
  const pen = canvas.getContext("2d");
  pen.translate(30, 10);
  paint(pen, name, pose, face);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const geometry = new THREE.PlaneGeometry(height * 0.68, height);
  geometry.translate(0, height * 0.482, 0);
  const material = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.2 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  if (flip) mesh.scale.x = -1;
  return mesh;
}
