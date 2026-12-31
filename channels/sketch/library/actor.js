import { smooth } from "media-film/kit";
import { file } from "./build.js";
import { faces, poses } from "./poses.js";

const headHeight = 0.98;
const stride = 0.34;
const settle = 0.28;
const grips = { down: [0, -0.6, 0.8], in: [0, 0, 0.3], up: [0, 1, 0.2], out: [0, 0.2, 1] };
const expressions = ["happy", "angry", "sad", "relaxed", "surprised", "aa", "ih", "oh", "blink"];
const clamp = (value) => Math.min(1, Math.max(0, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const mixAll = (from, to, amount) => from.map((value, index) => mix(value, to[index], amount));
const shortest = (from, to) => from + ((((to - from) % 360) + 540) % 360) - 180;

function shapeOf(name) {
  const pose = poses[name];
  if (!pose) throw new Error(`Unknown pose ${name}; library/poses.js lists them`);
  return { left: pose.left, right: pose.right, spine: pose.spine ?? 0, head: pose.head ?? [0, 0, 0], out: pose.out ?? 0.4, crouch: pose.crouch ?? 0, lie: pose.lie ?? 0, grip: grips[pose.grip ?? "down"] };
}

function blend(from, to, amount) {
  const result = {};
  for (const key of Object.keys(from)) result[key] = Array.isArray(from[key]) ? mixAll(from[key], to[key], amount) : mix(from[key], to[key], amount);
  return result;
}

export function readBeats(beats) {
  const full = [];
  for (const beat of beats) {
    const last = full.at(-1) ?? { spot: [0, 0], turn: 0, pose: "stand", face: "neutral", seat: 0, nod: 0 };
    full.push({ ...last, cut: false, walk: false, shake: 0, ...beat });
    if (beat.face && !faces[beat.face]) throw new Error(`Unknown face ${beat.face}; library/poses.js lists them`);
    shapeOf(full.at(-1).pose);
  }
  return full;
}

function stateAt(beats, time) {
  const index = Math.max(0, beats.findLastIndex((beat) => beat.at <= time + 1e-6));
  const now = beats[index], next = beats[index + 1], before = beats[index - 1];
  const since = time - now.at;
  const arrived = now.cut || !before ? 1 : smooth(clamp(since / settle));
  const shape = arrived < 1 ? blend(shapeOf(before.pose), shapeOf(now.pose), arrived) : shapeOf(now.pose);
  const face = {};
  for (const name of expressions) face[name] = mix((before && !now.cut ? faces[before.face][name] : faces[now.face][name]) ?? 0, faces[now.face][name] ?? 0, now.cut ? 1 : clamp(since / 0.12));
  let spot = now.spot, turn = before && !now.cut ? mix(before.walkTurn ?? before.turn, shortest(before.walkTurn ?? before.turn, now.turn), arrived) : now.turn, walked = 0, pace = 0;
  if (next && !next.cut && (next.spot[0] !== now.spot[0] || next.spot[1] !== now.spot[1])) {
    const along = clamp(since / (next.at - now.at));
    const distance = Math.hypot(next.spot[0] - now.spot[0], next.spot[1] - now.spot[1]);
    spot = mixAll(now.spot, next.spot, along);
    walked = along * distance;
    pace = Math.min(clamp(since / 0.15), clamp((next.at - time) / 0.15));
    const heading = now.backwards ? now.turn : (Math.atan2(next.spot[0] - now.spot[0], next.spot[1] - now.spot[1]) * 180) / Math.PI;
    turn = mix(turn, shortest(turn, heading), smooth(clamp(since / 0.25)));
    now.walkTurn = heading;
  }
  const pop = before && !now.cut && now.pose !== before.pose ? Math.sin(Math.PI * clamp(since / settle)) : 0;
  return { now, shape, face, spot, turn, walked, pace, pop, since, seat: before && !now.cut ? mix(before.seat, now.seat, arrived) : now.seat };
}

export async function createActor(THREE, builder, name, beatList) {
  const vrm = (await builder.loader.loadAsync(file(`cast/${name}.vrm`))).userData.vrm;
  const beats = readBeats(beatList);
  const holder = new THREE.Group();
  holder.add(vrm.scene);
  const bone = (part) => vrm.humanoid.getNormalizedBoneNode(part);
  const at = (part) => bone(part).getWorldPosition(new THREE.Vector3());
  holder.updateMatrixWorld(true);
  holder.scale.setScalar(headHeight / at("head").y);
  vrm.scene.traverse((part) => { if (part.isMesh) { part.castShadow = true; part.frustumCulled = false; } });
  holder.updateMatrixWorld(true);
  const rest = { hips: bone("hips").position.clone(), ankle: at("leftFoot").y };
  const used = ["hips", "spine", "chest", "neck", "head", ...["left", "right"].flatMap((side) => ["UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"].map((part) => side + part))];
  const local = ([x, y, z]) => holder.localToWorld(new THREE.Vector3(x, y, z).divideScalar(holder.scale.x));
  const facing = ([x, y, z]) => new THREE.Vector3(x, y, z).applyQuaternion(holder.quaternion);
  const phase = name.length * 1.7;

  const aim = (node, from, to, goal) => {
    const turn = new THREE.Quaternion().setFromUnitVectors(to.clone().sub(from).normalize(), goal.clone().sub(from).normalize());
    const parent = node.parent.getWorldQuaternion(new THREE.Quaternion());
    node.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
    node.updateWorldMatrix(true, true);
  };
  const solve = (parts, target, pole) => {
    const [upper, lower, end] = parts;
    const root = at(upper), middle = at(lower), tip = at(end);
    const first = root.distanceTo(middle), second = middle.distanceTo(tip);
    const way = target.clone().sub(root);
    const length = Math.min(way.length(), (first + second) * 0.998);
    way.normalize();
    const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
    const cosine = Math.min(1, Math.max(-1, (first * first + length * length - second * second) / (2 * first * length)));
    aim(bone(upper), root, middle, root.clone().addScaledVector(way, first * cosine).addScaledVector(side, first * Math.sqrt(1 - cosine * cosine)));
    aim(bone(lower), at(lower), at(end), root.clone().addScaledVector(way, length));
  };

  let lastTime;
  return {
    holder,
    hold: () => at("leftHand").add(at("rightHand")).multiplyScalar(0.5).add(facing([0, 0.03, 0.05])),
    hand: () => at("rightMiddleProximal").add(facing([0, 0.03, 0.03])),
    update(time, mouth) {
      const state = stateAt(beats, time);
      holder.visible = !state.now.away;
      if (state.now.away) return;
      const { shape } = state;
      const beat = (state.walked / stride) * Math.PI;
      const breath = Math.sin(time * 2.4 + phase);
      const shake = state.now.shake * Math.sin(time * 70 + phase);
      const bob = state.pace * 0.022 * Math.abs(Math.sin(beat));
      const talk = mouth * 0.05;
      for (const part of used) bone(part).quaternion.identity();
      holder.rotation.set(-shape.lie * Math.PI / 2, (state.turn * Math.PI) / 180, 0, "YXZ");
      holder.position.set(state.spot[0] + shake * 0.012, state.seat + shape.lie * 0.12, state.spot[1]);
      const drop = shape.crouch + state.pop * 0.025;
      bone("hips").position.copy(rest.hips);
      bone("hips").position.y += (bob - drop + breath * 0.002) / holder.scale.x;
      bone("spine").rotation.set(shape.spine * 0.6 + breath * 0.01, 0, state.pace * 0.05 * Math.sin(beat));
      bone("chest").rotation.set(shape.spine * 0.4, 0, 0);
      const look = state.now.look ?? [0, 0];
      const nod = state.now.nod * Math.sin(state.since * 9) * Math.exp(-state.since * 1.5);
      const no = (state.now.no ?? 0) * Math.sin(state.since * 11) * Math.exp(-state.since * 1.2);
      const neckTilt = shape.head[2] + 0.03 * Math.sin(time * 1.1 + phase);
      bone("neck").rotation.set((shape.head[0] - shape.spine * 0.5 - (look[1] * Math.PI) / 180) * 0.4 + nod * 0.1, (shape.head[1] + (look[0] * Math.PI) / 180) * 0.4, neckTilt * 0.4);
      bone("head").rotation.set((shape.head[0] - shape.spine * 0.5 - (look[1] * Math.PI) / 180) * 0.6 + nod * 0.2 - talk, (shape.head[1] + (look[0] * Math.PI) / 180) * 0.6 + no * 0.35, neckTilt * 0.6 + shake * 0.02);
      holder.updateWorldMatrix(true, true);

      for (const [side, sign, offset] of [["left", 1, 0], ["right", -1, 1]]) {
        let foot = [sign * 0.075, rest.ankle, 0.01];
        if (state.seat) foot = [sign * 0.08, rest.ankle - state.seat + 0.02, 0.3];
        if (state.pace) {
          const cycle = beat + offset * Math.PI;
          foot = [foot[0], rest.ankle + state.pace * 0.07 * Math.max(0, Math.sin(cycle)), 0.01 - state.pace * 0.13 * Math.cos(cycle)];
        }
        solve([`${side}UpperLeg`, `${side}LowerLeg`, `${side}Foot`], local(foot), facing([sign * 0.12, 0, 1]));
        const level = holder.getWorldQuaternion(new THREE.Quaternion());
        bone(`${side}Foot`).quaternion.copy(bone(`${side}Foot`).parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(level));
        const swing = state.pace * (state.now.pose === "stand" ? 0.13 : 0.02) * Math.cos(beat + offset * Math.PI);
        const [x, y, z] = shape[side];
        const lift = mouth * (state.now.pose === "stand" ? 0 : 0.012);
        solve([`${side}UpperArm`, `${side}LowerArm`, `${side}Hand`], local([x + shake * 0.012, y - drop + bob + breath * 0.003 + lift, z + swing]), facing([sign * shape.out, -1, -0.35]));
        const grip = shape.grip;
        const wrist = at(`${side}Hand`);
        aim(bone(`${side}Hand`), wrist, at(`${side}MiddleProximal`), wrist.clone().add(facing([grip[0] - sign * (grip[2] === 0.3 ? 1 : 0.1), grip[1], grip[2]])));
        for (const finger of ["Index", "Middle", "Ring", "Little"]) for (const joint of ["Proximal", "Intermediate", "Distal"]) {
          const node = bone(`${side}${finger}${joint}`);
          const straight = state.now.pose === "point" && side === "right" && finger === "Index";
          if (node) node.rotation.set(0, 0, straight ? 0 : -sign * (state.now.pose === "point" && side === "right" ? 1.3 : 0.35));
        }
      }
      const cycle = (time + phase) % 3.1;
      const blink = cycle < 0.14 ? Math.sin((Math.PI * cycle) / 0.14) : 0;
      const manager = vrm.expressionManager;
      for (const expression of expressions) manager.setValue(expression, state.face[expression]);
      manager.setValue("blink", Math.max(state.face.blink, blink * (1 - state.face.surprised)));
      if (mouth > 0.02) { manager.setValue("aa", Math.min(1, mouth)); manager.setValue("oh", 0); }
      manager.update();
      vrm.humanoid.update();
      const step = lastTime === undefined ? 0 : time - lastTime;
      if (step < 0 || step > 0.2 || state.now.cut && state.since < step) vrm.springBoneManager?.reset();
      else if (step > 0) vrm.springBoneManager?.update(step);
      lastTime = time;
      holder.updateMatrixWorld(true);
    },
  };
}
