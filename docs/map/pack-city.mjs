// Packs the baked MapSmith city into one small file for the game: node docs/map/pack-city.mjs
// Run it after every bake (MapSmith scene_bake, map:growroll_1).
import fs from "node:fs";

const BAKE = new URL("../../mapsmith/GrowRoll_City/bake/", import.meta.url);
const OUT = new URL("../../packages/client/src/cityMap.json", import.meta.url);
const CELL = 64;
/** Glass lights up at night. */
const WINDOW = "buildingDark";

const readJson = (name) => JSON.parse(fs.readFileSync(new URL(name, BAKE), "utf8"));
function readGlb(name) {
  const file = fs.readFileSync(new URL(name, BAKE));
  const jsonSize = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString("utf8", 20, 20 + jsonSize));
  const data = (i) => {
    const a = gltf.accessors[i], start = 28 + jsonSize + gltf.bufferViews[a.bufferView].byteOffset;
    return Array.from({ length: a.count * 3 }, (_, k) => file.readFloatLE(start + k * 4));
  };
  return gltf.meshes.map((m) => {
    const at = m.primitives[0].attributes;
    return { name: m.name, pos: data(at.POSITION), col: at.COLOR_0 === undefined ? null : data(at.COLOR_0) };
  });
}
/** Triangle corners -> shared points in millimeters and their order. */
function weld(pos) {
  const seen = new Map(), points = [], order = [];
  for (let i = 0; i < pos.length; i += 3) {
    const p = pos.slice(i, i + 3).map((v) => Math.round(v * 1000)), key = p.join();
    if (!seen.has(key)) seen.set(key, seen.size), points.push(...p);
    order.push(seen.get(key));
  }
  return { points, order };
}
const hex = (rgb) => "#" + rgb.map((c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");

// Objects: one shape per kind, and where each stands.
const { materials } = readJson("bundle.json");
const meshes = new Map(readGlb("props.glb").map((m) => [m.name, m.pos]));
const kinds = new Map();
for (const group of readJson("instances.json").instances) kinds.set(group.asset, [...(kinds.get(group.asset) ?? []), group]);
const props = {};
let resized = 0;
for (const [id, groups] of kinds) {
  const matOf = (name) => name.split(":")[1];
  const scale = groups[0].transforms[0].scale;
  const firsts = groups.map((g) => matOf(g.meshes.lod0[0]));
  const painted = new Set(firsts).size > 1;
  const paints = painted ? [...new Set(firsts)] : [];
  props[id] = {
    paints: paints.map((m) => materials[m].color),
    meshes: groups[0].meshes.lod0.map((name, i) => {
      const mat = matOf(name);
      return { color: painted && i === 0 ? null : materials[mat].color, glow: mat === WINDOW ? 2 : materials[mat].glow ? 1 : 0, ...weld(meshes.get(name).map((v) => v * scale)) };
    }),
    items: groups.flatMap((g, i) => g.transforms.map((t) => {
      if (Math.abs(t.scale - scale) > 0.01) resized++;
      return [t.pos_m[0], t.pos_m[2], t.yaw_deg, Math.max(0, paints.indexOf(firsts[i]))];
    })),
  };
}

// Ground: most blocks are the same, so each pattern is kept once.
const cells = new Map();
for (const { pos, col } of readGlb("map_lod0.glb")) {
  for (let i = 0; i < pos.length; i += 9) {
    const [x, z] = [0, 2].map((a) => Math.round((pos[i + a] + pos[i + 3 + a] + pos[i + 6 + a]) / 3 / CELL) * CELL);
    const key = `${x},${z}`;
    if (!cells.has(key)) cells.set(key, { x, z, pos: [], colors: [] });
    const cell = cells.get(key);
    // Flat: the game draws the triangles in order, later ones on top.
    for (let k = 0; k < 9; k += 3) cell.pos.push(pos[i + k] - x, 0, pos[i + k + 2] - z);
    cell.colors.push(hex(col.slice(i, i + 3)));
  }
}
const patterns = new Map();
for (const { x, z, pos, colors } of cells.values()) {
  const shape = { ...weld(pos), colors }, key = JSON.stringify(shape);
  if (!patterns.has(key)) patterns.set(key, { ...shape, cells: [] });
  patterns.get(key).cells.push([x, z]);
}
const half = Math.max(...[...cells.values()].map((c) => Math.abs(c.x))) + CELL / 2;

const text = JSON.stringify({ half, ground: [...patterns.values()], props });
fs.writeFileSync(OUT, text);
console.log(`${Math.round(text.length / 1024)} KB, ${kinds.size} kinds, ${[...kinds.values()].flat().reduce((n, g) => n + g.transforms.length, 0)} objects, ${patterns.size} ground patterns`);
if (resized) console.log(`${resized} resized objects keep their normal size in the game.`);
