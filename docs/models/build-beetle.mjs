// 쇠똥구리 GLB 만들기: node docs/models/build-beetle.mjs
// 사진 비율에 맞춘 모양·뼈대·동작은 여기서 정하고, 자세 계산과 GLB 쓰기는 Rigsmith를 불러 씁니다.
// 좌표: +Y 위, +Z 앞, 바닥 y = 0.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const RIGSMITH = process.env.RIGSMITH ?? "D:/Claude/Rigsmith";
const load = (path) => import(pathToFileURL(`${RIGSMITH}/${path}`).href);
(await load("node_modules/tsx/dist/esm/api/index.mjs")).register();
const { hexToRgb } = await load("src/core/design.ts");
const { writeGlb } = await load("src/core/glb.ts");
const { aimChain, parentIndices } = await load("src/core/creature.ts");
const { solveTwoBoneKnee } = await load("src/core/motion.ts");
const { emptyPose, solvePose } = await load("src/core/pose.ts");
const { makeBone } = await load("src/core/skeleton.ts");
const { v3, quatAxisAngle, quatFromYTo, quatMul, quatRotate } = await load("src/core/math.ts");

const COLOR = Object.fromEntries(Object.entries({
  shell: "#45423e", groove: "#24221f", plate: "#3d3a37", head: "#383532", leg: "#2f2c29", eye: "#ffffff", pupil: "#17130f",
}).map(([k, hex]) => [k, hexToRgb(hex)]));

// ---- 뼈대: 다리 한 쌍마다 길이와 자리가 다릅니다(왼쪽 기준, 오른쪽은 x를 뒤집음).
const LEGS = [
  { hip: [0.066, 0.062, 0.078], foot: [0.12, 0, 0.19], lengths: [0.058, 0.085, 0.03], ankle: [-0.1, 0.6, -0.8], radius: [0.016, 0.009, 0.016], teeth: 4, tooth: 0.023 },
  { hip: [0.07, 0.056, 0], foot: [0.172, 0, -0.02], lengths: [0.052, 0.066, 0.032], ankle: [-0.7, 0.6, 0.1], radius: [0.013, 0.008, 0.011], teeth: 2, tooth: 0.01 },
  { hip: [0.066, 0.056, -0.07], foot: [0.14, 0, -0.215], lengths: [0.07, 0.098, 0.048], ankle: [0.1, 0.45, 0.9], radius: [0.017, 0.008, 0.013], teeth: 3, tooth: 0.011 },
];
const mirror = (p, sx) => [p[0] * sx, p[1], p[2]];
const legPoints = (leg, sx, hip, foot, ankleDir, pole) => {
  const ankle = v3.add(foot, v3.scale(v3.norm(mirror(ankleDir, sx)), leg.lengths[2]));
  return [hip, solveTwoBoneKnee(hip, ankle, leg.lengths[0], leg.lengths[1], v3.norm(mirror(pole, sx))), ankle, foot];
};
const STAND_POLE = [0.8, 1, 0];
const bones = [
  makeBone("Body", null, [0, 0.085, -0.07], [0, 0.085, 0.09]),
  makeBone("Head", "Body", [0, 0.083, 0.1], [0, 0.072, 0.165]),
];
const rigLegs = [];
LEGS.forEach((leg, i) => {
  for (const [side, sx] of [["L", 1], ["R", -1]]) {
    const pts = legPoints(leg, sx, mirror(leg.hip, sx), mirror(leg.foot, sx), leg.ankle, STAND_POLE);
    const names = [1, 2, 3].map((k) => `Leg${side}${i + 1}_${k}`);
    names.forEach((name, k) => bones.push(makeBone(name, k ? names[k - 1] : "Body", pts[k], pts[k + 1])));
    rigLegs.push({ ...leg, i, sx, pts, names, bones: names.map((n) => bones.findIndex((b) => b.name === n)) });
  }
});
const skeleton = { bones };

// ---- 메시: 고리를 이어 부품을 만들고 본 하나에 100% 붙입니다.
const positions = [], colors = [], joints = [], weights = [], indices = [];
function addRings(bone, rings, colorAt) {
  const start = positions.length / 3, sides = rings[0].length, faces = [];
  rings.forEach((ring, r) => ring.forEach((p, s) => {
    positions.push(...p);
    colors.push(...colorAt(s, r));
    joints.push(bones.findIndex((b) => b.name === bone), 0, 0, 0);
    weights.push(1, 0, 0, 0);
  }));
  const at = (i) => positions.slice(i * 3, i * 3 + 3);
  let volume = 0;
  const face = (a, b, c) => {
    const [p, q, o] = [at(a), at(b), at(c)];
    const n = v3.cross(v3.sub(q, p), v3.sub(o, p));
    if (v3.len(n) < 1e-10) return;
    volume += v3.dot(n, v3.sub(p, rings[rings.length >> 1].reduce((m, x) => v3.add(m, v3.scale(x, 1 / sides)), [0, 0, 0])));
    faces.push([a, b, c]);
  };
  for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < sides; s++) {
    const a = start + r * sides + s, b = start + r * sides + ((s + 1) % sides);
    face(a, a + sides, b);
    face(b, a + sides, b + sides);
  }
  for (const [a, b, c] of faces) indices.push(...(volume > 0 ? [a, b, c] : [a, c, b]));
}

/** 앞뒤로 이은 껍질. 조절점 = [z, 반폭, 윗높이, 아랫높이] */
function addShell(bone, points, sides, rows, color, grooves = {}) {
  const sample = (t) => {
    const x = t * (points.length - 1), i = Math.min(points.length - 2, Math.floor(x)), f = x - i;
    const [a, b, c, d] = [-1, 0, 1, 2].map((o) => points[Math.max(0, Math.min(points.length - 1, i + o))]);
    return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
  };
  const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.78; // 1보다 작으면 네모져집니다.
  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const [z, w, top, bottom] = sample(r / rows);
    const mid = bottom + (top - bottom) * 0.4;
    rings.push(Array.from({ length: sides }, (_, s) => {
      const a = (s / sides) * Math.PI * 2, y = soft(Math.sin(a)), dip = 1 - (grooves[s] ?? 0);
      return [soft(Math.cos(a)) * Math.max(0, w) * dip, mid + y * (y > 0 ? top - mid : mid - bottom) * dip, z];
    }));
  }
  addRings(bone, rings, (s) => (grooves[s] > 0.02 ? COLOR.groove : grooves[s] ? v3.scale(color, 0.72) : color));
}

function addEllipsoid(bone, center, size, color, sides = 10) {
  const rows = sides / 2 + 1;
  addRings(bone, Array.from({ length: rows + 1 }, (_, r) => {
    const a = -Math.PI / 2 + (Math.PI * r) / rows;
    return Array.from({ length: sides }, (_, s) => {
      const b = (s / sides) * Math.PI * 2;
      return [center[0] + Math.cos(a) * Math.cos(b) * size[0], center[1] + Math.sin(a) * size[1], center[2] + Math.cos(a) * Math.sin(b) * size[2]];
    });
  }), () => color);
}

/** from에서 to까지 굵기가 r0에서 r1로 바뀌는 둥근 막대 */
function addRod(bone, from, to, r0, r1, color, sides = 8) {
  const q = quatFromYTo(v3.sub(to, from)), length = v3.len(v3.sub(to, from));
  const profile = [[0, -r0], [0.75 * r0, -0.66 * r0], [r0, 0], [r1, length], [0.75 * r1, length + 0.66 * r1], [0, length + r1]];
  addRings(bone, profile.map(([r, y]) => Array.from({ length: sides }, (_, s) => {
    const a = (s / sides) * Math.PI * 2;
    return v3.add(from, quatRotate(q, [Math.cos(a) * r, y, Math.sin(a) * r]));
  })), () => color);
}

// 등껍질: 가운데 이음매와 세로줄
addShell("Body", [
  [0.02, 0, 0.09, 0.08], [0.016, 0.076, 0.13, 0.05], [-0.01, 0.092, 0.141, 0.04], [-0.06, 0.097, 0.146, 0.034], [-0.11, 0.09, 0.142, 0.036], [-0.145, 0.072, 0.125, 0.044], [-0.162, 0.042, 0.103, 0.06], [-0.167, 0, 0.085, 0.08],
], 48, 18, COLOR.shell, { 12: 0.03, 9: 0.008, 15: 0.008, 6: 0.008, 18: 0.008, 3: 0.008, 21: 0.008 });
// 가슴판
addShell("Body", [
  [0.113, 0, 0.088, 0.08], [0.11, 0.05, 0.108, 0.058], [0.094, 0.077, 0.128, 0.046], [0.062, 0.098, 0.146, 0.038], [0.028, 0.104, 0.152, 0.036], [0.004, 0.098, 0.149, 0.039], [-0.006, 0.08, 0.135, 0.05], [-0.007, 0, 0.09, 0.085],
], 28, 16, COLOR.plate);
// 머리: 앞이 낮은 납작한 삽
addShell("Head", [
  [0.094, 0, 0.085, 0.08], [0.097, 0.034, 0.106, 0.062], [0.115, 0.051, 0.107, 0.061], [0.137, 0.056, 0.098, 0.063], [0.155, 0.046, 0.085, 0.064], [0.167, 0.028, 0.076, 0.065], [0.17, 0, 0.071, 0.07],
], 24, 12, COLOR.head);
for (const sx of [1, -1]) {
  addEllipsoid("Head", [sx * 0.012, 0.07, 0.167], [0.009, 0.005, 0.011], COLOR.head, 8);
  addEllipsoid("Head", [sx * 0.033, 0.072, 0.157], [0.009, 0.006, 0.011], COLOR.head, 8);
  // 눈: 흰자 위에 큰 눈동자와 반짝이는 점
  const eye = [sx * 0.03, 0.11, 0.126], look = v3.norm([sx * 0.2, 0.2, 1]);
  const pupil = v3.add(eye, v3.scale(look, 0.01));
  const glint = v3.add(pupil, v3.scale(v3.norm(v3.add(look, [0.3, 0.5, 0])), 0.0135));
  addEllipsoid("Head", eye, [0.021, 0.021, 0.021], COLOR.eye, 18);
  addEllipsoid("Head", pupil, [0.0145, 0.0145, 0.0145], COLOR.pupil, 16);
  addEllipsoid("Head", glint, [0.0045, 0.0045, 0.0045], COLOR.eye, 8);
}
for (const leg of rigLegs) {
  const [hip, knee, ankle, foot] = leg.pts, [thigh, shin, shinEnd] = leg.radius;
  addRod(leg.names[0], hip, knee, thigh, shin, COLOR.leg);
  addRod(leg.names[1], knee, ankle, shin, shinEnd, COLOR.leg);
  addRod(leg.names[2], ankle, foot, 0.0065, 0.004, COLOR.leg, 6);
  // 종아리 바깥쪽 톱니
  const along = v3.norm(v3.sub(ankle, knee));
  const out = v3.norm(v3.sub([leg.sx, 0.25, 0], v3.scale(along, v3.dot([leg.sx, 0.25, 0], along))));
  for (let k = 0; k < leg.teeth; k++) {
    const t = 1 - (k * 0.85) / leg.teeth, r = shin + (shinEnd - shin) * t;
    const base = v3.add(v3.add(knee, v3.scale(v3.sub(ankle, knee), t)), v3.scale(out, r * 0.6));
    addRod(leg.names[1], base, v3.add(base, v3.scale(v3.norm(v3.add(out, v3.scale(along, 0.5))), leg.tooth)), leg.tooth * 0.38, leg.tooth * 0.1, COLOR.leg, 5);
  }
}
const normals = new Float32Array(positions.length);
for (let i = 0; i < indices.length; i += 3) {
  const [a, b, c] = indices.slice(i, i + 3), p = (k) => positions.slice(k * 3, k * 3 + 3);
  const n = v3.cross(v3.sub(p(b), p(a)), v3.sub(p(c), p(a)));
  for (const k of [a, b, c]) for (let d = 0; d < 3; d++) normals[k * 3 + d] += n[d];
}
for (let i = 0; i < normals.length; i += 3) {
  const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
  if (l) for (let d = 0; d < 3; d++) normals[i + d] /= l;
  else normals[i + 1] = 1;
}

// ---- 동작. Idle은 두리번거린 뒤 앞다리를 비빕니다. Push는 머리를 숙이고 뒷걸음치며, 뒷다리로 등 뒤(-Z)의 공을 굴립니다.
const PERIOD = { Walk: 0.8, Idle: 4, Push: 0.8 };
const rest = bones[0].head;
const parents = parentIndices(skeleton);
/** from~to 사이에서만 0 → 1 → 0 */
const during = (x, from, to) => {
  const edge = Math.min(1, Math.max(0, Math.min(x - from, to - x) / 0.06));
  return edge * edge * (3 - 2 * edge);
};
function poseAt(t, mode) {
  const pose = emptyPose(), phase = t / PERIOD[mode], push = mode === "Push", idle = mode === "Idle";
  const wave = Math.sin(phase * Math.PI * 4);
  const rub = idle ? during(phase, 0.5, 0.95) : 0;
  const look = idle ? during(phase, 0.04, 0.24) - during(phase, 0.22, 0.44) : 0;
  const bodyQ = quatAxisAngle([1, 0, 0], push ? 0.55 + 0.025 * wave : 0.015 * wave - 0.1 * rub);
  pose.local.set(0, bodyQ);
  pose.local.set(1, quatMul(
    quatAxisAngle([0, 1, 0], 0.4 * look),
    quatAxisAngle([1, 0, 0], push ? -0.25 + 0.05 * wave : 0.06 * wave + 0.12 * rub * Math.sin(phase * Math.PI * 24)),
  ));
  pose.rootOffset = push ? [0, 0.082 + 0.003 * wave, 0.01] : [0, 0.004 * wave, 0];
  for (const leg of rigLegs) {
    const { sx, i } = leg;
    const hip = v3.add(v3.add(quatRotate(bodyQ, v3.sub(leg.pts[0], rest)), rest), pose.rootOffset);
    const step = (phase + (i % 2) * 0.5 + (sx > 0 ? 0 : 0.5)) % 1;
    const stance = step < 0.6, s = stance ? step / 0.6 : (step - 0.6) / 0.4;
    const slide = idle ? 0 : stance ? s - 0.5 : 0.5 - s; // 디딘 발이 밀리는 쪽: 걷기는 뒤, Push는 앞
    const lift = idle || stance ? 0 : Math.sin(Math.PI * s);
    let foot = [leg.pts[3][0], 0.025 * lift, leg.pts[3][2] - 0.05 * slide], ankle = leg.ankle, pole = STAND_POLE;
    if (rub && i === 0) {
      const stroke = 0.014 * sx * Math.sin(phase * Math.PI * 24);
      foot = v3.add(v3.scale(foot, 1 - rub), v3.scale([sx * 0.012, 0.055 + stroke, 0.205], rub));
      ankle = v3.add(v3.scale(ankle, 1 - rub), v3.scale([0.9, 0, -0.45], rub));
    }
    if (push && i < 2) foot = [sx * (i ? 0.135 : 0.115), 0.022 * lift, hip[2] + (i ? -0.01 : 0.06) + 0.07 * slide];
    if (push && i === 2) {
      foot = [sx * 0.07, 0.2 + 0.05 * slide, -0.206 + 0.02 * lift];
      ankle = [0.6, 0.1, 0.75];
      pole = [1, 0.4, 0];
    }
    aimChain(skeleton, pose, leg.bones, legPoints(leg, sx, hip, foot, ankle, pole), bodyQ);
  }
  return pose;
}
function bake(name, period) {
  const times = Array.from({ length: Math.round(period * 30) + 1 }, (_, k, n = Math.round(period * 30)) => (period * k) / n);
  const frames = times.map((t) => {
    const p = solvePose(skeleton, poseAt(t % period, name), parents);
    return { worldRot: p.worldRot, rootHead: p.head[0], heads: p.head };
  });
  return { name, times, frames, movingBones: [] };
}

const glb = writeGlb({
  name: "DungBeetle",
  skeleton,
  mesh: { positions: Float32Array.from(positions), normals, indices: Uint32Array.from(indices) },
  skin: { joints: Uint16Array.from(joints), weights: Float32Array.from(weights) },
  colors: Float32Array.from(colors),
  clips: Object.entries(PERIOD).map(([name, period]) => bake(name, period)),
  nodeExtras: bones.map(() => undefined),
  extras: {},
});
writeFileSync(new URL("../../packages/client/public/models/dung_beetle.glb", import.meta.url), glb);
console.log(`${indices.length / 3} triangles, ${Math.round(glb.length / 1024)}KB`);
