import { seededRandom, studioEnvironment } from "media-film/kit";

function builder(THREE, scene) {
  const matte = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const add = (geometry, material, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, x, y, z, material, parent) => add(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  const drum = (top, bottom, h, x, y, z, material, parent) => add(new THREE.CylinderGeometry(top, bottom, h, 40), material, x, y, z, parent);
  return { matte, add, box, drum };
}

function shadowLight(light, reach) {
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0004;
  if (light.isDirectionalLight) Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
  return light;
}

export function kitchen(THREE, renderer) {
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const { matte, add, box, drum } = builder(THREE, scene);
  const teal = matte(0x2a7f7c, 0.4), wood = matte(0xa8693a, 0.5), white = matte(0xf3efe6, 0.3), enamel = matte(0xf0e6cf, 0.25);
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd3d4, metalness: 1, roughness: 0.3 });
  for (let i = -8; i < 6; i += 1) for (let j = -2; j < 8; j += 1) box(0.98, 0.1, 0.98, i, -0.05, j, matte((i + j) % 2 ? 0xe6d9bd : 0x3f8f8a, 0.35));
  box(16, 9, 0.2, -1, 4.5, -2.1, matte(0xeadfc6));
  box(16, 0.35, 0.3, -1, 0.17, -1.95, white);
  for (let i = 0; i < 4; i += 1) {
    const x = -4.8 + i * 1.28;
    box(1.24, 1.5, 1.3, x, 0.85, -1.3, teal); box(1.1, 1.3, 0.06, x, 0.85, -0.63, matte(0x33928e, 0.4)); box(0.4, 0.06, 0.08, x, 1.32, -0.57, steel);
  }
  box(5.2, 0.14, 1.5, -2.88, 1.67, -1.25, wood);
  box(1.9, 2.1, 0.12, -3.1, 3.4, -1.98, white);
  box(1.65, 1.85, 0.1, -3.1, 3.4, -1.93, new THREE.MeshStandardMaterial({ color: 0x1b2f55, emissive: 0x1b2f55, emissiveIntensity: 1.2 }));
  box(0.07, 1.85, 0.13, -3.1, 3.4, -1.9, white); box(1.65, 0.07, 0.13, -3.1, 3.4, -1.9, white);
  box(1.6, 0.08, 0.5, -0.75, 3.1, -1.75, wood);
  const plates = [0, 1, 2].map((i) => { const plate = drum(0.3, 0.3, 0.05, -1.25 + i * 0.5, 3.45, -1.7, matte([0xe5533d, 0xf7f1e3, 0xf2c14e][i], 0.3)); plate.rotation.x = Math.PI / 2; return plate; });
  box(0.12, 4, 1.4, 0.55, 2, -1.2, enamel); box(0.12, 4, 1.4, 2.35, 2, -1.2, enamel); box(1.9, 0.12, 1.4, 1.45, 4, -1.2, enamel); box(1.9, 0.2, 1.4, 1.45, 0.1, -1.2, enamel);
  const back = new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffd78a });
  box(1.8, 3.8, 0.05, 1.45, 2, -1.85, back);
  for (const [y, colors] of [[1.0, [0xe5533d, 0x7fb069, 0xf2c14e]], [1.95, [0xf2c14e, 0xf7f1e3, 0xe5533d]], [2.9, [0x7fb069, 0x2a7f7c, 0xf7f1e3]]]) {
    box(1.7, 0.05, 1.1, 1.45, y, -1.25, white);
    colors.forEach((color, i) => (i % 2 ? box(0.4, 0.5, 0.4, 0.95 + i * 0.5, y + 0.28, -1.1, matte(color, 0.35)) : drum(0.19, 0.19, 0.58, 0.95 + i * 0.5, y + 0.32, -1.1, matte(color, 0.35))));
  }
  const door = new THREE.Group(); door.position.set(2.4, 2, -0.45); scene.add(door);
  box(1.9, 3.95, 0.14, -0.95, 0, 0, enamel, door); box(0.07, 0.9, 0.12, -1.72, 0.2, 0.12, steel, door);

  const table = -3.1;
  box(2.6, 0.12, 1.3, table, 1.35, 1.7, wood);
  for (const [x, z] of [[-1.15, -0.5], [1.15, -0.5], [-1.15, 0.5], [1.15, 0.5]]) box(0.12, 1.35, 0.12, table + x, 0.67, 1.7 + z, wood);
  drum(0.62, 0.5, 0.06, table + 0.15, 1.45, 1.8, white);
  const roast = matte(0xa8561f, 0.25);
  const bird = add(new THREE.SphereGeometry(0.36, 40, 30), roast, table + 0.15, 1.7, 1.8); bird.scale.set(1.25, 0.8, 0.95);
  for (const side of [-1, 1]) { const leg = drum(0.13, 0.05, 0.45, table + 0.6, 1.75, 1.8 + side * 0.18, roast); leg.rotation.z = -1.1; }
  for (let i = 0; i < 9; i += 1) { const a = (i / 9) * Math.PI * 2; add(new THREE.SphereGeometry(0.09, 20, 16), matte([0xf2c14e, 0x7fb069, 0xe5533d][i % 3], 0.4), table + 0.15 + Math.cos(a) * 0.52, 1.54, 1.8 + Math.sin(a) * 0.42); }
  drum(0.05, 0.06, 0.5, table - 0.85, 1.66, 1.75, white);
  const flame = add(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc35a }), table - 0.85, 1.98, 1.75); flame.scale.y = 1.9;
  drum(0.16, 0.1, 0.3, table + 1.0, 1.57, 2.0, matte(0x6b1f2e, 0.15));

  const moon = shadowLight(new THREE.DirectionalLight(0x9db8ff, 1), 7); moon.position.set(-4, 8, 7);
  const glow = shadowLight(new THREE.SpotLight(0xffd68a, 38, 14, 1.1, 0.6, 1.8)); glow.position.set(1.5, 3.2, -0.9); glow.target.position.set(-0.2, 0.6, 3);
  const lamp = shadowLight(new THREE.SpotLight(0xffe0b0, 90, 20, 1.2, 0.7, 1.6)); lamp.position.set(-1.5, 7, 5); lamp.target.position.set(-1.6, 1, 0);
  scene.add(moon, glow, glow.target, lamp, lamp.target);
  const roomLight = new THREE.HemisphereLight(0xfff0d8, 0x5a4030, 1); scene.add(roomLight);

  return {
    scene,
    update({ open, lampOn, since }) {
      door.rotation.y = open * 1.9;
      glow.intensity = (lampOn ? 12 : 38) * open; back.emissiveIntensity = 0.35 * open;
      lamp.intensity = lampOn ? 26 : 0; roomLight.intensity = lampOn ? 0.35 : 0.12; flame.visible = lampOn;
      scene.environmentIntensity = lampOn ? 0.14 : 0.08;
      moon.intensity = lampOn ? 0.15 : 0.9;
      plates.forEach((plate, i) => {
        const fall = Math.max(0, since - 0.12 - i * 0.16);
        plate.position.set(-1.25 + i * 0.5 + fall * 0.25, Math.max(0.12, 3.45 - 6 * fall * fall), -1.7 + Math.min(1.9, fall * 2.4));
        plate.rotation.set(Math.PI / 2 - Math.min(Math.PI / 2, fall * 3), 0, 0);
      });
    },
  };
}

export function street(THREE, renderer) {
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.1;
  const { matte, add, box, drum } = builder(THREE, scene);
  const random = seededRandom(5), windows = [];
  box(30, 0.2, 14, 0, -0.1, 0, matte(0x2d3a45)); box(30, 0.3, 3, 0, 0, -2.2, matte(0x8a8374)); box(30, 0.02, 0.12, 0, 0.02, 2.2, matte(0xe9dcc0));
  [0xc2583f, 0x2a7f7c, 0xe6cf9c, 0x7a5a78, 0xe5533d].forEach((color, i) => {
    const x = (i - 2) * 1.75, height = 3.6 + random() * 1.6;
    box(1.7, height, 1.8, x, height / 2, -4, matte(color));
    const roof = add(new THREE.ConeGeometry(1.32, 1.1, 4), matte(0x3b2f35), x, height + 0.55, -4); roof.rotation.y = Math.PI / 4;
    box(0.45, 0.95, 0.08, x, 0.6, -3.08, matte(0x3b2a24));
    for (let row = 0; row < 2; row += 1) for (const side of [-0.42, 0.42]) {
      const material = new THREE.MeshStandardMaterial({ color: 0x26344d, emissive: 0xffcf6b, emissiveIntensity: 0 });
      box(0.46, 0.62, 0.08, x + side, 1.75 + row * 1.15, -3.08, material);
      windows.push({ material, delay: Math.abs(x) * 0.09 + random() * 0.35 });
    }
  });
  const paintwork = matte(0xf2c14e, 0.25), rubber = matte(0x1a1a1c);
  box(2.5, 0.55, 1.15, 0.2, 0.62, 0.3, paintwork); box(1.35, 0.5, 1.0, 0.1, 1.12, 0.3, matte(0x33485c, 0.15));
  for (const [x, z] of [[-0.65, 0.88], [1.05, 0.88]]) { const wheel = drum(0.3, 0.3, 0.16, x, 0.32, z, rubber); wheel.rotation.x = Math.PI / 2; }
  const lights = [-0.95, 1.4].map((x) => { const material = new THREE.MeshStandardMaterial({ color: 0xffa94d, emissive: 0xff8a1c }); box(0.12, 0.18, 0.95, x + 0.02, 0.68, 0.3, material); const flash = new THREE.PointLight(0xff9a3c, 0, 6); flash.position.set(x * 1.3, 0.9, 1.3); scene.add(flash); return { material, flash }; });
  const moon = shadowLight(new THREE.DirectionalLight(0x9db8ff, 2.2), 8); moon.position.set(-5, 9, 7); scene.add(moon, new THREE.HemisphereLight(0x5570a0, 0x1a1512, 0.7));
  return {
    scene,
    update(since) {
      for (const { material, delay } of windows) material.emissiveIntensity = since > delay ? 1.1 : 0;
      const blink = Math.floor(since * 5) % 2 === 0;
      for (const { material, flash } of lights) { material.emissiveIntensity = blink ? 3 : 0; flash.intensity = blink ? 14 : 0; }
    },
  };
}
