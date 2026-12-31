import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { seededRandom } from "media-film/kit";
import { episode } from "./episode.js";
import { cuts, duration, hits } from "./timeline.js";

export const film = { width: 1080, height: 1920, fps: 60, duration, cuts, hits, loop: false, samples: 8, shutter: 0.5,
  finish: () => ({ bloom: 0.06, bloomThreshold: 3.2, aberration: 0, vignette: 0.12, grain: 0.008 }) };

const asset = (name) => new URL(`./assets/${name}`, import.meta.url).href;

const cardWidth = 770;
const textLeft = 28;
const lineHeight = 53.5;
const firstBaseline = 160;
const topMargin = 22;

function wrapLines(pen, text, width) {
  const lines = [];
  for (const [index, word] of text.split(" ").entries()) {
    const last = lines.at(-1);
    if (last && pen.measureText(`${last.text} ${word}`).width <= width) last.text += ` ${word}`;
    else lines.push({ text: word, firstWord: index });
  }
  return lines;
}

function paintPost(canvas) {
  const pen = canvas.getContext("2d");
  pen.scale(2, 2);
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, cardWidth, 1400);
  pen.translate(0, topMargin);
  pen.save();
  pen.beginPath();
  pen.arc(76, 42, 49, 0, 7);
  pen.clip();
  pen.fillStyle = episode.colors.background;
  pen.fillRect(20, -10, 112, 104);
  pen.fillStyle = episode.colors.shirt;
  pen.beginPath();
  pen.arc(76, 104, 48, 0, 7);
  pen.fill();
  pen.fillStyle = "#fff4e2";
  pen.beginPath();
  pen.arc(76, 38, 25, 0, 7);
  pen.fill();
  pen.fillStyle = "#1b1b1b";
  for (const eye of [67, 85]) pen.fillRect(eye - 3, 34, 6, 6);
  pen.fillRect(66, 50, 20, 3);
  pen.restore();
  pen.fillStyle = "#0f1419";
  pen.font = "700 37px PostSans, Helvetica, Arial";
  pen.fillText(episode.author, 146, 37);
  pen.fillStyle = "#252d33";
  pen.font = "400 31px PostSans, Helvetica, Arial";
  pen.fillText(episode.handle, 146, 80);
  pen.fillStyle = "#0f1419";
  pen.font = "600 43px PostSans, Helvetica, Arial";
  const lines = wrapLines(pen, episode.words.map((word) => word.text).join(" "), cardWidth - textLeft * 2);
  lines.forEach((line, index) => pen.fillText(line.text, textLeft, firstBaseline + index * lineHeight));
  return lines.map((line, index) => ({
    start: episode.words[line.firstWord].start,
    bottom: topMargin + firstBaseline + index * lineHeight + 15,
  }));
}

export async function createFilm(shot) {
  const { THREE } = shot;
  const postFont = new FontFace("PostSans", `url(${new URL("./post-sans.ttf", import.meta.url).href})`, { weight: "100 900" });
  document.fonts.add(await postFont.load());
  const random = seededRandom(episode.seed);
  shot.renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const sky = await new HDRLoader().loadAsync(asset("kloppenheim_06.hdr"));
  sky.mapping = THREE.EquirectangularReflectionMapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 64, 48), new THREE.ShaderMaterial({
    uniforms: { sky: { value: sky } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D sky; varying vec3 way;
      void main() {
        vec3 ray = normalize(way);
        vec2 place = vec2(atan(ray.z, ray.x) * 0.15915494 + 0.5, asin(ray.y) * 0.31830989 + 0.5);
        vec3 color = min(textureLod(sky, place, 0.0).rgb, vec3(1.6));
        float cloud = smoothstep(0.55, 1.05, color.r / max(color.b, 0.001));
        float height = clamp(ray.y * 1.5, 0.0, 1.0);
        vec3 blue = mix(vec3(0.05, 0.21, 0.74), vec3(0.004, 0.03, 0.25), pow(height, 0.6));
        vec3 above = mix(blue, vec3(0.86, 0.90, 1.0) * min(dot(color, vec3(0.333)), 1.0), cloud * 0.85);
        vec3 below = mix(vec3(dot(color, vec3(0.3, 0.6, 0.1))), color, 1.5) * 0.75;
        gl_FragColor = vec4(mix(below, above, smoothstep(-0.01, 0.03, ray.y)), 1.0);
      }`,
  }));
  scene.add(dome);
  scene.environment = sky;
  scene.environmentIntensity = 0.55;

  const loader = new THREE.TextureLoader();
  const surface = async (name, size, options = {}) => {
    const load = async (kind) => {
      const texture = await loader.loadAsync(asset(`${name}-${kind}.jpg`));
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(1 / size, 1 / size);
      texture.anisotropy = 16;
      if (kind === "color") texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    };
    const [map, normalMap, roughnessMap] = await Promise.all(["color", "normal", "rough"].map(load));
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, ...options });
  };
  const brick = await surface("red_brick_03", 2.6, { side: THREE.DoubleSide, color: new THREE.Color(1.9, 1.05, 0.95) });
  const stone = await surface("castle_brick_02_red", 3);
  const planks = await surface("wood_planks", 1.8, { side: THREE.DoubleSide });
  const grass = await surface("aerial_grass_rock", 4);
  const swirl = Object.assign(document.createElement("canvas"), { width: 2048, height: 1024 });
  const pen = swirl.getContext("2d");
  pen.fillStyle = "#c4141c";
  pen.fillRect(0, 0, 2048, 1024);
  for (let band = 0; band < 26; band += 1) {
    pen.strokeStyle = episode.colors.marble[band % 4];
    pen.lineWidth = 8 + random() * 44;
    const offset = random() * 2048, phase = random() * 6;
    for (const shift of [-2048, 0, 2048]) {
      pen.beginPath();
      for (let y = 0; y <= 1024; y += 16) pen.lineTo(offset + shift + y * 0.7 + Math.sin(y * 0.009 + phase) * 90, y);
      pen.stroke();
    }
  }
  const swirlTexture = new THREE.CanvasTexture(swirl);
  swirlTexture.colorSpace = THREE.SRGBColorSpace;
  swirlTexture.anisotropy = 16;

  const points = [];
  let heading = 0;
  const cursor = new THREE.Vector3();
  for (let index = 0; index < 90; index += 1) {
    points.push(cursor.clone());
    heading += (random() - 0.5) * 0.7 - heading * 0.14;
    cursor.add(new THREE.Vector3(Math.sin(heading) * 3.4, -0.28 - random() * 0.3, -Math.cos(heading) * 3.4));
  }
  const course = new THREE.CatmullRomCurve3(points);
  const length = course.getLength();
  const up = new THREE.Vector3(0, 1, 0);
  const frameAt = (u) => {
    const center = course.getPointAt(u);
    const tangent = course.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    return { center, tangent, side, normal: new THREE.Vector3().crossVectors(side, tangent) };
  };
  const rings = 1600;
  const ringFrames = Array.from({ length: rings + 1 }, (_, index) => frameAt(index / rings));
  const strip = (corners, material) => {
    for (let edge = 0; edge < corners.length - 1; edge += 1) {
      const [from, to] = [corners[edge], corners[edge + 1]];
      const width = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const positions = [], uvs = [], indices = [];
      ringFrames.forEach(({ center, side, normal }, ring) => {
        for (const [corner, across] of [[from, 0], [to, width]]) {
          const point = center.clone().addScaledVector(side, corner[0]).addScaledVector(normal, corner[1]);
          positions.push(point.x, point.y, point.z);
          uvs.push((ring / rings) * length, across);
        }
        if (ring < rings) indices.push(ring * 2, ring * 2 + 1, ring * 2 + 2, ring * 2 + 1, ring * 2 + 3, ring * 2 + 2);
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
  };
  strip([[-1, 0], [1, 0]], planks);
  strip([[-1, 0], [-1, 0.42], [-1.32, 0.42], [-1.32, -0.7], [1.32, -0.7], [1.32, 0.42], [1, 0.42], [1, 0]], brick);

  const block = (width, height, depth, position, material) => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const uv = geometry.attributes.uv;
    const spans = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]];
    for (let index = 0; index < uv.count; index += 1) {
      const [horizontal, vertical] = spans[Math.floor(index / 4)];
      uv.setXY(index, uv.getX(index) * horizontal, uv.getY(index) * vertical);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  for (let index = 0; index < 150; index += 1) {
    const { center, side } = frameAt(0.01 + 0.98 * random());
    const offset = (random() < 0.5 ? -1 : 1) * (5 + random() * 22);
    const width = 2 + random() * 4, height = 10 + random() * 22, depth = 2 + random() * 4;
    const top = center.clone().addScaledVector(side, offset);
    top.y += -4 + random() * 6;
    if (ringFrames.some((frame, ring) => ring % 16 === 0 && Math.hypot(frame.center.x - top.x, frame.center.z - top.z) < 5.2)) continue;
    block(width, height, depth, top.clone().setY(top.y - height / 2), random() < 0.5 ? stone : brick);
    block(width + 0.4, 0.5, depth + 0.4, top.clone().setY(top.y + 0.25), grass);
  }
  for (let index = 0; index < 70; index += 1) {
    const { center } = frameAt((index + 0.5) / 70);
    if (index % 3 === 0) block(1.1, 40, 1.1, center.clone().setY(center.y - 20.8), stone);
  }

  const marble = new THREE.Mesh(new THREE.SphereGeometry(0.46, 96, 64), new THREE.MeshPhysicalMaterial({
    map: swirlTexture, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03,
  }));
  marble.castShadow = true;
  scene.add(marble);

  const sun = new THREE.DirectionalLight(0xfff0d2, 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 });
  scene.add(sun, sun.target);

  const camera = new THREE.PerspectiveCamera(72, shot.aspect, 0.1, 400);
  scene.add(camera);
  const canvas = Object.assign(document.createElement("canvas"), { width: cardWidth * 2, height: 2800 });
  const lines = paintPost(canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const viewHeight = 2 * Math.tan((36 * Math.PI) / 180) * 4;
  const pixel = viewHeight / film.height;
  const flat = (map, color, order) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, color, transparent: true, depthTest: false, toneMapped: false, fog: false }));
    mesh.renderOrder = order;
    camera.add(mesh);
    return mesh;
  };
  const shade = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
  const shadePen = shade.getContext("2d");
  shadePen.filter = "blur(8px)";
  shadePen.fillStyle = "rgba(0,0,0,0.5)";
  shadePen.fillRect(16, 16, 224, 224);
  const shadow = flat(new THREE.CanvasTexture(shade), 0xffffff, 9);
  const card = flat(texture, new THREE.Color(3, 3, 3), 10);
  const cardTop = film.height / 2 - 578;
  const uncover = (time) => {
    let bottom = lines[0].bottom;
    for (const [index, line] of lines.entries()) {
      if (index === 0) continue;
      const progress = Math.min(1, Math.max(0, (time - line.start + 0.18) / 0.16));
      bottom += (line.bottom - lines[index - 1].bottom) * progress * progress * (3 - 2 * progress);
    }
    texture.repeat.set(1, bottom / 1400);
    texture.offset.set(0, 1 - bottom / 1400);
    card.scale.set(cardWidth * pixel, bottom * pixel, 1);
    card.position.set(-14 * pixel, (cardTop - bottom / 2) * pixel, -4);
    shadow.scale.set((cardWidth + 60) * pixel, (bottom + 60) * pixel, 1);
    shadow.position.set(-14 * pixel, (cardTop - 10 - bottom / 2) * pixel, -4);
  };
  const speed = 11;
  return (time) => {
    const travelled = 6 + time * speed;
    const u = travelled / length;
    const { center, normal, side } = frameAt(u);
    const sway = Math.sin(travelled * 0.32) * 0.34;
    marble.position.copy(center).addScaledVector(normal, 0.46).addScaledVector(side, sway);
    marble.quaternion.setFromAxisAngle(side, -travelled / 0.46);
    const behind = frameAt(u - 2.5 / length);
    camera.position.copy(behind.center).addScaledVector(up, 1.55).addScaledVector(behind.side, sway * 0.5);
    const aim = course.getPointAt(u + 5 / length).add(new THREE.Vector3(0, 1.7, 0));
    const pastMarble = marble.position.clone().sub(camera.position).multiplyScalar(3).add(camera.position);
    aim.x += (pastMarble.x - aim.x) * 0.7;
    aim.z += (pastMarble.z - aim.z) * 0.7;
    camera.lookAt(aim);
    sun.position.copy(center).add(new THREE.Vector3(18, 26, 10));
    sun.target.position.copy(center);
    dome.position.copy(camera.position);
    uncover(time);
    shot.render(scene, camera, { focus: 6, aperture: 0 });
  };
}
