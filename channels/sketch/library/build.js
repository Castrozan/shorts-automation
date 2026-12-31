import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { VRMLoaderPlugin } from "./vendor/three-vrm.module.min.js";

export const file = (path) => new URL(`./${path}`, import.meta.url).href;

export function createBuilder(THREE) {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const textures = new THREE.TextureLoader();
  const models = new Map();
  let room;

  const surface = async (name, across, up, options = {}) => {
    const [map, normalMap, roughnessMap] = await Promise.all(["color", "normal", "rough"].map(async (kind) => {
      const texture = await textures.loadAsync(file(`assets/${name}/${kind}.jpg`));
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(across, up);
      texture.anisotropy = 8;
      if (kind === "color") texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }));
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, ...options });
  };

  const model = async (name) => {
    if (!models.has(name)) models.set(name, loader.loadAsync(file(`assets/${name}/${name}.gltf`)));
    const copy = (await models.get(name)).scene.clone(true);
    copy.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
    return copy;
  };

  const add = (parent, geometry, material, [x, y, z]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const environment = async () => {
    room ??= new HDRLoader().loadAsync(file("assets/room.hdr"));
    const texture = await room;
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  };

  return { loader, surface, model, add, environment };
}
