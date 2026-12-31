import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { file } from "./build.js";

export const rooms = {
  kitchen: {
    floor: ["diagonal_parquet", 3], wall: ["beige_wall_001", 0xf3c98b], tiles: true, cupboards: 0x2c7d78,
    items: [["electric_stove", [-0.04, 0.02, -0.42]], ["vintage_microwave", [0.85, 0.875, -0.45], -6, 0.62], ["vintage_electric_kettle", [-0.52, 0.875, -0.45], 35], ["pot_enamel_01", [0, 0.875, -0.45], 17, 1.1], ["potted_plant_04", [-1.05, 0.875, -0.5]], ["wall_clock", [0.06, 1.95, -0.74], 0, 1.5]],
  },
  dining: {
    floor: ["laminate_floor_02", 2.5], wall: ["painted_plaster_wall", 0x86a9a0],
    items: [["dining_table", [0, 0, -0.05], 0, 0.8], ["dining_chair_02", [-0.75, 0, -0.45], 20], ["dining_chair_02", [0.75, 0, -0.45], -20], ["fancy_picture_frame_01", [0, 1.6, -0.72], 0, 1.4], ["potted_plant_01", [-1.35, 0, -0.45]]],
  },
  living: {
    floor: ["plank_flooring", 2.5], wall: ["painted_plaster_wall", 0xd98f6c],
    items: [["Sofa_01", [0, 0, -0.3], 0, 0.85], ["potted_plant_01", [1.3, 0, -0.4]], ["fancy_picture_frame_01", [-0.5, 1.6, -0.72], 0, 1.2], ["wall_clock", [0.55, 1.75, -0.74], 0, 1.2]],
  },
  office: {
    floor: ["grey_plaster", 2], wall: ["painted_plaster_wall", 0x9db8cf],
    items: [["metal_office_desk", [0, 0, -0.1], 0, 0.8], ["classic_laptop", [0.05, 0.62, -0.05], 0, 0.9], ["steel_frame_shelves_01", [-1.35, 0, -0.5], 0, 0.8], ["wall_clock", [0.5, 1.8, -0.74], 0, 1.3], ["potted_plant_04", [1.25, 0, -0.4], 0, 1.8]],
  },
  bedroom: {
    floor: ["diagonal_parquet", 3], wall: ["beige_wall_001", 0x8fa3d6],
    items: [["vintage_day_bed", [-0.3, 0, -0.3], 0, 0.85], ["ClassicNightstand_01", [1.05, 0, -0.5], 0, 0.8], ["alarm_clock_01", [1.05, 0.5, -0.45], 0, 1.3], ["fancy_picture_frame_01", [0.3, 1.65, -0.72], 0, 1.2]],
  },
  yard: {
    outdoors: true, floor: ["patio_tiles", 3], wall: ["red_brick_03", 0xffffff], wallHeight: 1.5,
    items: [["planter_box_01", [-1, 0, -0.45]], ["garden_gnome", [1.15, 0, -0.35], -20, 1.2], ["street_lamp_01", [1.5, 0, -0.9], 0, 0.8]],
  },
};

const lights = {
  day: { key: [0xffe2bd, 2.1], sky: [0xdfe9ff, 0x8a6a4a, 0.7], room: 0.55 },
  evening: { key: [0xffb46e, 1.8], sky: [0xb8a5c9, 0x6a4a3a, 0.55], room: 0.35 },
  night: { key: [0x8fb0ff, 0.85], sky: [0x5470b0, 0x20243a, 0.42], room: 0.1 },
};

function cupboards(THREE, builder, scene, color, wood) {
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.3 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a045, metalness: 1, roughness: 0.3 });
  const unit = (x, y, height, depth) => {
    builder.add(scene, new RoundedBoxGeometry(0.6, height, depth, 3, 0.01), paint, [x, y + height / 2, -0.75 + depth / 2]);
    builder.add(scene, new RoundedBoxGeometry(0.53, height - 0.08, 0.025, 3, 0.012), paint, [x, y + height / 2, -0.75 + depth + 0.008]);
    builder.add(scene, new THREE.CapsuleGeometry(0.009, 0.1, 4, 12), brass, [x + (x < 0 ? 0.2 : -0.2), y + height * (y > 1 ? 0.25 : 0.7), -0.75 + depth + 0.04]);
  };
  for (const x of [-1.87, -1.25, -0.63, 0.77, 1.39, 2.01]) { unit(x, 0.02, 0.8, 0.58); unit(x, 1.62, 0.7, 0.34); }
  for (const x of [-1.25, 1.39]) builder.add(scene, new RoundedBoxGeometry(1.88, 0.05, 0.64, 3, 0.012), wood, [x, 0.85, -0.43]);
}

export async function createSet(THREE, builder, name) {
  const room = rooms[name];
  if (!room) throw new Error(`Unknown set ${name}; library/sets.js lists them`);
  const scene = new THREE.Scene();
  scene.environment = await builder.environment();
  const plane = (width, height, material, position) => builder.add(scene, new THREE.PlaneGeometry(width, height), material, position);
  const floor = plane(9, 6, await builder.surface(room.floor[0], room.floor[1] * 1.5, room.floor[1]), [0, 0, 2.25]);
  floor.rotation.x = -Math.PI / 2;
  const wallHeight = room.wallHeight ?? 4;
  plane(9, wallHeight, await builder.surface(room.wall[0], 4.5, wallHeight / 2, { color: room.wall[1] }), [0, wallHeight / 2, -0.75]);
  if (room.outdoors) {
    const sky = await new HDRLoader().loadAsync(file("assets/sky.hdr"));
    sky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = scene.environment = sky;
    const cap = new THREE.MeshStandardMaterial({ color: 0xcabfae, roughness: 0.9 });
    builder.add(scene, new RoundedBoxGeometry(9, 0.08, 0.3, 3, 0.015), cap, [0, wallHeight + 0.03, -0.84]);
  } else {
    const trim = new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.6 });
    builder.add(scene, new RoundedBoxGeometry(9, 0.12, 0.03, 3, 0.008), trim, [0, 0.06, -0.735]);
  }
  if (room.tiles) plane(9, 0.55, await builder.surface("floor_tiles_06", 12, 0.75, { color: 0xf4f7f2 }), [0, 1.13, -0.74]);
  if (room.cupboards) cupboards(THREE, builder, scene, room.cupboards, await builder.surface("plank_flooring", 1.5, 0.3));
  await Promise.all(room.items.map(async ([model, position, turn = 0, size = 1]) => {
    const item = await builder.model(model);
    item.position.set(...position);
    item.rotation.y = (turn * Math.PI) / 180;
    item.scale.setScalar(size);
    scene.add(item);
  }));
  const key = new THREE.DirectionalLight();
  key.position.set(1.8, 3.4, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -2.8, right: 2.8, top: 3, bottom: -1.5 });
  const sky = new THREE.HemisphereLight();
  scene.add(key, sky);
  return {
    scene,
    light(kind = "day") {
      const chosen = lights[kind];
      if (!chosen) throw new Error(`Unknown light ${kind}: use day, evening or night`);
      key.color.set(chosen.key[0]); key.intensity = chosen.key[1];
      sky.color.set(chosen.sky[0]); sky.groundColor.set(chosen.sky[1]); sky.intensity = chosen.sky[2];
      scene.environmentIntensity = chosen.room;
      scene.backgroundIntensity = kind === "night" ? 0.06 : kind === "evening" ? 0.5 : 1;
    },
  };
}
