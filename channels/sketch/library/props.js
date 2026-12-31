import { smooth } from "media-film/kit";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const clamp = (value) => Math.min(1, Math.max(0, value));

function painted(THREE, width, height, draw) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  draw(canvas.getContext("2d"));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function lettering(pen, text, width, height, size, color) {
  pen.fillStyle = color; pen.textAlign = "center"; pen.textBaseline = "middle";
  const lines = text.split("\n");
  let points = size;
  do { pen.font = `${points}px Title`; points -= 4; } while (points > 20 && Math.max(...lines.map((line) => pen.measureText(line).width)) > width * 0.86);
  lines.forEach((line, index) => pen.fillText(line, width / 2, height / 2 + (index - (lines.length - 1) / 2) * points * 1.25));
}

const made = {
  bag: (THREE, { text = "CRISPS", color = "#e0a21c" }) => {
    const material = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.3, metalness: 0.3, clearcoat: 0.6, map: painted(THREE, 512, 700, (pen) => { pen.fillStyle = color; pen.fillRect(0, 0, 512, 700); pen.fillStyle = "#b3201c"; pen.beginPath(); pen.ellipse(256, 330, 215, 120, -0.1, 0, 7); pen.fill(); lettering(pen, text, 420, 660, 120, "#fff"); }) });
    const group = new THREE.Group();
    for (const side of [1, -1]) {
      const geometry = new THREE.PlaneGeometry(0.24, 0.33, 24, 32);
      const place = geometry.attributes.position;
      for (let index = 0; index < place.count; index += 1) {
        const x = place.getX(index) / 0.12, y = place.getY(index) / 0.165;
        const puff = Math.max(0, 1 - x * x) ** 0.6 * Math.max(0, 1 - y ** 4) ** 0.8;
        place.setZ(index, side * puff * 0.05);
      }
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = 0.165;
      group.add(mesh);
    }
    return group;
  },
  sign: (THREE, { text = "NO", color = "#fff8e6", ink = "#1d1a17" }) => {
    const map = painted(THREE, 1024, 680, (pen) => { pen.fillStyle = color; pen.fillRect(0, 0, 1024, 680); pen.strokeStyle = ink; pen.lineWidth = 18; pen.strokeRect(26, 26, 972, 628); lettering(pen, text, 1024, 680, 260, ink); });
    const plain = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.012), [plain, plain, plain, plain, new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), plain]);
    mesh.position.y = 0.14;
    return new THREE.Group().add(mesh);
  },
  box: (THREE, { text = "", color = "#b98a55" }) => {
    const map = painted(THREE, 512, 400, (pen) => { pen.fillStyle = color; pen.fillRect(0, 0, 512, 400); pen.fillStyle = "rgba(235,215,170,0.75)"; pen.fillRect(216, 0, 80, 90); lettering(pen, text, 512, 440, 110, "#3a2a18"); });
    const plain = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.28), [plain, plain, plain, plain, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), plain]);
    mesh.position.y = 0.14;
    return new THREE.Group().add(mesh);
  },
  phone: (THREE, { color = "#1b1d24", text = "" }) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.15, 0.01, 4, 0.008), new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1 }));
    body.position.y = 0.075;
    const map = painted(THREE, 256, 512, (pen) => { pen.fillStyle = "#e9f1ff"; pen.fillRect(0, 0, 256, 512); lettering(pen, text, 256, 512, 90, "#17325c"); });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.138), new THREE.MeshBasicMaterial({ map }));
    screen.position.set(0, 0.075, 0.0056);
    return group.add(body, screen);
  },
};

export async function createProp(THREE, builder, plan) {
  const model = made[plan.name] ? made[plan.name](THREE, plan) : await builder.model(plan.name).catch(() => { throw new Error(`Unknown prop ${plan.name}: use ${Object.keys(made).join(", ")} or a folder in assets`); });
  const holder = new THREE.Group().add(model);
  model.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  model.scale.multiplyScalar(plan.size ?? 1);
  const bounds = new THREE.Box3().setFromObject(model);
  const middle = bounds.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(middle.x, bounds.min.y, middle.z));
  const beats = plan.beats;

  const placeOf = (beat, actors) => {
    if (beat.held) {
      const actor = actors.get(beat.held);
      if (!actor) throw new Error(`${plan.name} is held by ${beat.held}, who is not in the cast`);
      const spot = beat.hand ? actor.hand() : actor.hold();
      return { spot: spot.add(new THREE.Vector3(...(beat.offset ?? [0, -0.02, 0]))), turn: actor.holder.rotation.y + ((beat.turn ?? 0) * Math.PI) / 180 };
    }
    return { spot: new THREE.Vector3(...beat.place), turn: ((beat.turn ?? 0) * Math.PI) / 180 };
  };

  return {
    holder,
    update(time, actors) {
      const index = beats.findLastIndex((beat) => beat.at <= time + 1e-6);
      const now = beats[index];
      holder.visible = Boolean(now) && !now.hidden;
      if (!holder.visible) return;
      const place = placeOf(now, actors);
      const before = beats[index - 1];
      const length = now.move ?? 0;
      const amount = length ? clamp((time - now.at) / length) : 1;
      let tilt = ((now.tilt ?? 0) * Math.PI) / 180;
      if (before && !before.hidden && amount < 1) {
        const from = placeOf(before, actors);
        const eased = smooth(amount);
        const target = place.spot.clone();
        place.spot.lerpVectors(from.spot, target, eased);
        if (now.fall) place.spot.y = from.spot.y + (target.y - from.spot.y) * amount * amount;
        if (now.arc) place.spot.y += now.arc * 4 * amount * (1 - amount);
        place.turn = from.turn + (place.turn - from.turn) * eased + (now.spin ?? 0) * Math.PI * 2 * amount;
        tilt = ((before.tilt ?? 0) * Math.PI / 180) * (1 - eased) + tilt * eased;
      }
      holder.position.copy(place.spot);
      holder.rotation.set(0, place.turn, tilt, "YXZ");
    },
  };
}
