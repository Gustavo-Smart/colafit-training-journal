/** node scripts/motions/prepare.mjs [directory with official Standard exports]
 * Offline authoring only. The app plays the resulting clips with AnimationMixer.
 */
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
import {
  AnimationClip,
  AnimationMixer,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
  MathUtils,
  Euler,
} from "three";
import { loadGlb, packGlb, unpackGlb } from "./gltf.mjs";

const source = path.resolve(process.argv[2] ?? ".motion-work.local/source");
const output = path.resolve("public/motions");
await mkdir(output, { recursive: true });
const original = JSON.parse(
  await readFile(path.join(source, "Superhero_Male_FullBody.gltf"), "utf8"),
);
const binary = await readFile(path.join(source, "Superhero_Male_FullBody.bin"));
const body = original.meshes[2];
body.name = "Corpo";
for (const primitive of body.primitives) {
  primitive.attributes = Object.fromEntries(
    Object.entries(primitive.attributes).filter(([key]) =>
      ["POSITION", "NORMAL", "JOINTS_0", "WEIGHTS_0"].includes(key),
    ),
  );
  primitive.material = 0;
}
const keep = new Set([
  original.skins[0].inverseBindMatrices,
  ...body.primitives.flatMap((p) => [...Object.values(p.attributes), p.indices]),
]);
const remap = new Map();
const accessors = [],
  views = [],
  chunks = [];
let offset = 0;
for (const index of keep) {
  const accessor = structuredClone(original.accessors[index]);
  const view = original.bufferViews[accessor.bufferView];
  const bytes = binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  remap.set(index, accessors.length);
  accessor.bufferView = views.length;
  accessors.push(accessor);
  views.push({ ...view, buffer: 0, byteOffset: offset });
  chunks.push(bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4));
  offset += Math.ceil(bytes.length / 4) * 4;
}
for (const p of body.primitives) {
  p.indices = remap.get(p.indices);
  for (const key in p.attributes) p.attributes[key] = remap.get(p.attributes[key]);
}
original.skins[0].inverseBindMatrices = remap.get(original.skins[0].inverseBindMatrices);
for (const node of original.nodes) {
  if (node.mesh === 2) node.mesh = 0;
  else delete node.mesh;
}
original.meshes = [body];
original.materials = [
  {
    name: "ManequimFosco",
    pbrMetallicRoughness: {
      baseColorFactor: [0.32, 0.36, 0.42, 1],
      metallicFactor: 0.05,
      roughnessFactor: 0.72,
    },
  },
];
delete original.images;
delete original.textures;
delete original.samplers;
original.accessors = accessors;
original.bufferViews = views;
original.buffers = [{ byteLength: offset }];
original.asset.copyright =
  "Character by Quaternius; adapted for Colafit. See SOURCES.md and bundled licenses.";
await writeFile(path.join(output, "atleta.glb"), packGlb(original, Buffer.concat(chunks)));
await copyFile(
  path.join(source, "License_Standard.txt"),
  path.join(output, "LICENSE-character.txt"),
);
await copyFile(path.join(source, "License.txt"), path.join(output, "LICENSE-animation.txt"));
await copyFile(path.join(source, "LICENSE-current.txt"), path.join(output, "LICENSE-current.txt"));
await copyFile(path.join(source, "provenance.json"), path.join(output, "provenance.json"));

const { scene } = await loadGlb(path.join(output, "atleta.glb"));
scene.updateMatrixWorld(true);
const bones = [];
scene.traverse((n) => {
  if (n.isBone) bones.push(n);
});
const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
const rest = new Map(
  bones.map((b) => [
    b.name,
    {
      p: b.position.clone(),
      q: b.quaternion.clone(),
      wq: b.getWorldQuaternion(new Quaternion()),
      wp: b.getWorldPosition(new Vector3()),
    },
  ]),
);
const reset = () => {
  for (const b of bones) {
    b.position.copy(rest.get(b.name).p);
    b.quaternion.copy(rest.get(b.name).q);
  }
  scene.updateMatrixWorld(true);
};
const v = (x, y, z) => new Vector3(x, y, z);
const rotation = (x, y = 0, z = 0) =>
  new Quaternion().setFromEuler(
    new Euler(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z)),
  );
const wp = (name) => byName[name].getWorldPosition(new Vector3());
function worldRotation(name, q) {
  const b = byName[name];
  b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q));
  scene.updateMatrixWorld(true);
}
function worldPosition(name, p) {
  byName[name].position.copy(byName[name].parent.worldToLocal(p.clone()));
  scene.updateMatrixWorld(true);
}
function aim(name, child, target) {
  const origin = wp(name);
  const delta = new Quaternion().setFromUnitVectors(
    wp(child).sub(origin).normalize(),
    target.clone().sub(origin).normalize(),
  );
  worldRotation(name, delta.multiply(byName[name].getWorldQuaternion(new Quaternion())));
}
// Analytic two-bone IK with an explicit pole keeps knees/elbows on a stable plane.
function solve(upper, lower, end, target, pole) {
  const origin = wp(upper);
  const a = wp(lower).distanceTo(origin),
    b = wp(end).distanceTo(wp(lower));
  const direction = target.clone().sub(origin).normalize();
  const distance = MathUtils.clamp(target.distanceTo(origin), Math.abs(a - b) + 1e-5, a + b - 1e-5);
  const along = (a * a - b * b + distance * distance) / (2 * distance);
  const perpendicular = pole
    .clone()
    .sub(origin)
    .addScaledVector(direction, -pole.clone().sub(origin).dot(direction))
    .normalize();
  const joint = origin
    .clone()
    .addScaledVector(direction, along)
    .addScaledVector(perpendicular, Math.sqrt(Math.max(0, a * a - along * along)));
  aim(upper, lower, joint);
  aim(lower, end, target);
}
const ankleY = rest.get("foot_l").wp.y + 0.00951;
function legs(z = 0, width = 0.18) {
  for (const [side, sign] of [
    ["l", 1],
    ["r", -1],
  ]) {
    solve(
      `thigh_${side}`,
      `calf_${side}`,
      `foot_${side}`,
      v(sign * width, ankleY, z),
      v(sign * (width + 0.04), 0.5, z + 1),
    );
    worldRotation(`foot_${side}`, rest.get(`foot_${side}`).wq);
  }
}
function fingers(grip) {
  for (const side of ["l", "r"])
    for (const digit of ["index", "middle", "ring", "pinky"])
      for (const joint of ["01", "02", "03"]) {
        const name = `${digit}_${joint}_${side}`;
        byName[name].quaternion
          .copy(rest.get(name).q)
          .multiply(rotation(0, 0, (side === "l" ? 1 : -1) * grip));
      }
  scene.updateMatrixWorld(true);
}
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function curve(keys, phase) {
  const i = Math.max(0, keys.findIndex(([t]) => t > phase) - 1);
  const a = keys[i],
    b = keys[i + 1] ?? a;
  if (phase >= keys.at(-1)[0]) return keys.at(-1)[1];
  return MathUtils.lerp(a[1], b[1], smooth((phase - a[0]) / (b[0] - a[0])));
}
const squatKeys = [
  [0, 0],
  [0.09, 0],
  [0.48, 1],
  [0.55, 1],
  [0.86, 0],
  [1, 0],
];
function squat(phase, bar) {
  reset();
  const depth = curve(squatKeys, phase);
  const torso = curve(
    [
      [0, 0],
      [0.06, 0],
      [0.45, 1],
      [0.55, 1],
      [0.9, 0],
      [1, 0],
    ],
    phase,
  );
  worldPosition("pelvis", v(0, 0.94 - 0.43 * depth, -0.04 - 0.22 * depth));
  worldRotation("pelvis", rotation(5 + 12 * depth).multiply(rest.get("pelvis").wq));
  for (const [name, angle] of [
    ["spine_01", 7],
    ["spine_02", 7],
    ["spine_03", 5],
  ]) {
    byName[name].quaternion.copy(rest.get(name).q).multiply(rotation(angle * torso));
  }
  scene.updateMatrixWorld(true);
  worldRotation("Head", rest.get("Head").wq);
  legs();
  for (const [side, sign] of [
    ["l", 1],
    ["r", -1],
  ]) {
    const shoulder = wp(`upperarm_${side}`);
    const hand = bar
      ? shoulder.clone().add(v(sign * 0.13, -0.05, -0.118))
      : v(sign * 0.22, 0.92 + 0.42 * torso - 0.3 * depth, 0.18 + 0.26 * torso);
    solve(
      `upperarm_${side}`,
      `lowerarm_${side}`,
      `hand_${side}`,
      hand,
      shoulder.clone().add(v(sign * 0.4, -0.4, bar ? -0.15 : 0.15)),
    );
    if (bar)
      worldRotation(
        `hand_${side}`,
        rotation(0, 0, sign * 90).multiply(rest.get(`hand_${side}`).wq),
      );
  }
  fingers(bar ? 70 : 15);
}
function bench(phase) {
  reset();
  const depth = curve(
    [
      [0, 0],
      [0.08, 0],
      [0.46, 1],
      [0.53, 1],
      [0.87, 0],
      [1, 0],
    ],
    phase,
  );
  worldPosition("pelvis", v(0, 0.61, 0.14));
  worldRotation("pelvis", rotation(-90).multiply(rest.get("pelvis").wq));
  scene.updateMatrixWorld(true);
  for (const [side, sign] of [
    ["l", 1],
    ["r", -1],
  ]) {
    solve(
      `thigh_${side}`,
      `calf_${side}`,
      `foot_${side}`,
      v(sign * 0.24, ankleY, 0.73),
      v(sign * 0.26, 0.55, 0.9),
    );
    worldRotation(`foot_${side}`, rest.get(`foot_${side}`).wq);
    // Wrist target compensates the palm's local grip offset (0, .07, .018).
    const hand = v(sign * 0.34, 1.032 - 0.27 * depth, -0.29 + 0.15 * depth);
    solve(
      `upperarm_${side}`,
      `lowerarm_${side}`,
      `hand_${side}`,
      hand,
      v(sign * 0.65, 0.56, -0.06),
    );
    worldRotation(
      `hand_${side}`,
      rotation(-90, 0, sign * 90).multiply(rest.get(`hand_${side}`).wq),
    );
  }
  fingers(72);
}
function bake(name, duration, pose) {
  const times = [],
    rotations = new Map(bones.map((b) => [b.name, []])),
    positions = [];
  const frames = Math.round(duration * 60);
  for (let frame = 0; frame <= frames; frame++) {
    const phase = frame / frames;
    pose(phase === 1 ? 0 : phase);
    times.push((frame * duration) / frames);
    positions.push(...byName.pelvis.position.toArray().map((n) => Number(n.toFixed(7))));
    for (const b of bones)
      rotations.get(b.name).push(...b.quaternion.toArray().map((n) => Number(n.toFixed(7))));
  }
  return new AnimationClip(name, duration, [
    new VectorKeyframeTrack("pelvis.position", times, positions),
    ...bones.map(
      (b) => new QuaternionKeyframeTrack(`${b.name}.quaternion`, times, rotations.get(b.name)),
    ),
  ]).optimize();
}
const clips = [
  bake("agachamento", 4, (p) => squat(p, false)),
  bake("agachamento-barra", 4, (p) => squat(p, true)),
  bake("supino-reto", 3.6, bench),
];

// Retarget the author's actual jog clip in world space, respecting each rig's bind pose.
const animationBytes = await readFile(path.join(source, "UAL1_Standard.glb"));
const animationData = unpackGlb(animationBytes);
animationData.json.animations = animationData.json.animations.filter(
  (a) => a.name === "Jog_Fwd_Loop",
);
for (const node of animationData.json.nodes) {
  delete node.mesh;
  delete node.skin;
}
delete animationData.json.meshes;
delete animationData.json.materials;
delete animationData.json.images;
delete animationData.json.textures;
delete animationData.json.samplers;
const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
const animationGlb = packGlb(animationData.json, animationData.binary);
const sourceGltf = await new GLTFLoader().parseAsync(
  animationGlb.buffer.slice(
    animationGlb.byteOffset,
    animationGlb.byteOffset + animationGlb.byteLength,
  ),
  "",
);
const sourceScene = sourceGltf.scene;
sourceScene.updateMatrixWorld(true);
const sourceRest = new Map();
sourceScene.traverse((b) => {
  if (b.isBone)
    sourceRest.set(b.name, {
      wq: b.getWorldQuaternion(new Quaternion()),
      wp: b.getWorldPosition(new Vector3()),
    });
});
const runClip = sourceGltf.animations[0];
if (!runClip) throw new Error("Missing official Jog_Fwd_Loop clip");
const mixer = new AnimationMixer(sourceScene);
mixer.clipAction(runClip).play();
// First frame is used to remove forward travel without removing vertical bounce.
const lengthRatio = rest.get("pelvis").wp.y / sourceRest.get("pelvis").wp.y;
const retarget = (phase) => {
  reset();
  mixer.setTime(phase * runClip.duration);
  sourceScene.updateMatrixWorld(true);
  const sourcePelvis = sourceScene.getObjectByName("pelvis").getWorldPosition(new Vector3());
  const displacement = sourcePelvis.sub(sourceRest.get("pelvis").wp).multiplyScalar(lengthRatio);
  displacement.z = 0;
  worldPosition("pelvis", rest.get("pelvis").wp.clone().add(displacement));
  for (const bone of bones) {
    const sourceBone = sourceScene.getObjectByName(bone.name);
    if (!sourceBone || !sourceRest.has(bone.name) || bone.name === "root") continue;
    const delta = sourceBone
      .getWorldQuaternion(new Quaternion())
      .multiply(sourceRest.get(bone.name).wq.clone().invert());
    worldRotation(bone.name, delta.multiply(rest.get(bone.name).wq));
  }
};
clips.push(bake("corrida", runClip.duration, retarget));
await writeFile(
  path.join(output, "clips.json"),
  JSON.stringify(
    clips.map((c) => AnimationClip.toJSON(c)),
    (_key, value) => (typeof value === "number" ? Number(value.toFixed(7)) : value),
  ),
);
console.log(
  JSON.stringify(
    {
      modelBytes: (await readFile(path.join(output, "atleta.glb"))).length,
      clips: clips.map((c) => ({ name: c.name, duration: c.duration, tracks: c.tracks.length })),
      bind: Object.fromEntries(
        [
          "pelvis",
          "spine_03",
          "Head",
          "upperarm_l",
          "hand_l",
          "thigh_l",
          "calf_l",
          "foot_l",
          "ball_l",
        ].map((n) => [n, rest.get(n).wp.toArray()]),
      ),
    },
    null,
    2,
  ),
);
