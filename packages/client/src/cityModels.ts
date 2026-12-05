import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { getAtlas } from "./cityArt.js";
import { WHITE, paint, sign, simplified, type Part } from "./cityShapes.js";
import { CITY_MAP, type Shape } from "./cityWorld.js";
import { POCKET_MODELS, POCKET_TINTS } from "./pocketModels.js";

/**
 * Shapes of everything in the city. The map brings its own; pocket-sized things
 * (pocketModels.ts) and sign lettering are made in the game.
 */

const shopSigns = (name: string, bg: string, fg: string) => (): Part[] => [
  sign(name, bg, fg, 9.6, 1.4, 0, 3.75, 5.27),
  sign(name, bg, fg, 9.6, 1.4, 0, 3.75, -5.03, Math.PI),
  sign(name, bg, fg, 1.1, 3.2, 5.6, 5.4, 4.6),
  sign(name, bg, fg, 1.1, 3.2, 5.6, 5.4, 4.58, Math.PI),
];

/** Lettering on the map's objects. */
const SIGNS: Record<string, () => Part[]> = {
  trash: () => [sign("종량제", "#ffffff", "#2f9a5a", 0.3, 0.12, 0, 0.3, 0.298)],
  claw: () => [sign("인형뽑기", "#ffd24a", "#c2342c", 0.9, 0.28, 0, 1.85, 0.482)],
  mailbox: () => [sign("우편", "#fff4dc", "#c2342c", 0.36, 0.2, 0, 0.6, 0.232)],
  freezer: () => [sign("아이스크림", "#ff7aa8", "#ffffff", 1.3, 0.3, 0, 0.56, 0.365)],
  scooter: () => [sign("배달", "#e5483d", "#ffffff", 0.44, 0.26, 0, 1.08, -0.98, Math.PI)],
  cart: () => [sign("붕어빵", "#fff4dc", "#c2342c", 2.2, 0.6, 0, 0.78, 0.76)],
  busstop: () => [sign("버스정류장", "#2f6fb5", "#ffffff", 2.8, 0.42, 0, 2.7, 0.82)],
  truck: () => [sign("과일", "#fff4dc", "#d8423a", 1.6, 0.4, 0, 1.05, -2.47, Math.PI)],
  subway: () => [0, 1].map((back) => sign("지하철역", "#2fa36b", "#ffffff", 3.2, 0.7, 0, 3.2, 2.6 - back * 0.02, back * Math.PI)),
  pole: () => [sign("전세", "#fff4dc", "#2b2d35", 0.3, 0.6, 0, 1.9, 0.21)],
  bus: () => [sign("우리동네 한바퀴", "#1d2b3a", "#ffd76a", 2, 0.36, 0, 2.86, 5.53)],
  super: () => [sign("행복슈퍼", "#2f8a50", "#fff3c4", 8.6, 1.2, 0, 3.55, 4.22)],
  mart: shopSigns("편의점", "#5b3fa8", "#ffffff"),
  snack: shopSigns("떡볶이", "#e5483d", "#fff3c4"),
  chicken: shopSigns("치킨", "#ffc23d", "#c2342c"),
  pharmacy: shopSigns("약국", "#ffffff", "#2f9a5a"),
  villa: () => [sign("행복빌라", "#f1e6cf", "#6d4a3a", 4.4, 0.8, 0, 2.8, 5.62)],
  bath: () => [
    sign("목욕탕", "#2f7fc4", "#ffffff", 8, 1.3, 0, 3.4, 6.08),
    sign("목욕탕", "#b5563f", "#ffffff", 1.2, 4.4, -4, 11.2, -2.9),
  ],
  mall: () => {
    const boards = [
      ["PC방", "#1d2b5a", "#6fe0ff"],
      ["노래방", "#8a2f8f", "#ffe066"],
      ["영어학원", "#2f8a50", "#ffffff"],
      ["치과", "#ffffff", "#2f7fc4"],
    ] as const;
    const posts = [
      ["당구장", "#1f7a4a", "#ffffff"],
      ["미용실", "#ff7aa8", "#ffffff"],
      ["부동산", "#ffc23d", "#2b2d35"],
    ] as const;
    return [
      ...boards.map(([t, bg, fg], i) => sign(t, bg, fg, 8.6, 1.15, -1.8, 4.3 + i * 2.8, 7.36)),
      ...boards.map(([t, bg, fg], i) => sign(t, bg, fg, 8.6, 1.15, 1.8, 4.3 + i * 2.8, -7.36, Math.PI)),
      ...posts.map(([t, bg, fg], i) => sign(t, bg, fg, 1.5, 4, 6.2, 6 + i * 4, 7.4)),
      ...posts.map(([t, bg, fg], i) => sign(t, bg, fg, 1.5, 4, 7.4, 6 + i * 4, 5.8, Math.PI / 2)),
    ];
  },
  apartment: () => [
    ...[1, -1].map((s) => sign("101", "#f2eee4", "#2f6f9e", 5, 3.4, s * 8.6, 29, 0, (s * Math.PI) / 2)),
    sign("행복아파트", "#2f6f9e", "#ffffff", 1.9, 11, 8.6, 20, 0, Math.PI / 2),
  ],
  office: () => [1, -1].map((s) => sign("굴림타워", "#1f4f86", "#ffffff", 11, 2.2, 0, 41, s * 7.8, s > 0 ? 0 : Math.PI)),
};

/** Triangles with their own corners, so every face stays flat. */
function toGeometry({ points, order }: Shape): Part {
  const pos = new Float32Array(order.length * 3);
  order.forEach((p, i) => {
    for (let a = 0; a < 3; a++) pos[i * 3 + a] = points[p * 3 + a]! / 1000;
  });
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Three lamps that light up in turn: this, +1 and +2. */
const GLOW_TURNS = 3;

export interface CityModel {
  geometry: THREE.BufferGeometry;
  /** Simpler shape for far away. */
  far: THREE.BufferGeometry;
  tint(paint: number): THREE.Color;
}

export function buildCityModel(id: string): CityModel {
  const own = CITY_MAP.props[id];
  const build = () => {
    let lights = 0;
    const parts = own
      ? [...own.meshes.map((m) => paint(toGeometry(m), m.color ?? WHITE, id === "signal" && m.glow ? GLOW_TURNS + lights++ : m.glow)), ...(SIGNS[id]?.() ?? [])]
      : POCKET_MODELS[id]!();
    // Some shapes come without an index; merging needs all parts alike.
    return mergeVertices(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))));
  };
  const geometry = build();
  const far = own ? geometry : simplified(build);
  const colors = own?.paints.length ? own.paints : (POCKET_TINTS[id] ?? [WHITE]);
  const tints = colors.map((c) => new THREE.Color(c));
  return { geometry, far, tint: (i) => tints[i % tints.length]! };
}

/** The streets. Their triangles lie in one plane, so they are drawn in order without writing depth. */
export function buildStreets(material: THREE.Material): THREE.InstancedMesh[] {
  return CITY_MAP.ground.map((pattern) => {
    const g = toGeometry(pattern);
    const colors = new Float32Array(pattern.order.length * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pattern.order.length; i++) c.set(pattern.colors[Math.floor(i / 3)]!).toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.InstancedMesh(g, material, pattern.cells.length);
    pattern.cells.forEach(([x, z], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  });
}

/**
 * Shared by every city prop. `night` goes from 0 (day) to 1. Whatever stands between the
 * camera and the ball, `focus` away, dissolves so that alleys never hide the ball.
 */
export function createCityMaterial() {
  const map = new THREE.CanvasTexture(getAtlas().canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const night = { value: 0 };
  const focus = { value: 0 };
  const time = { value: 0 };
  // The same three shades as in MapSmith.
  const shades = new THREE.DataTexture(new Uint8Array([128, 199, 255]), 3, 1, THREE.RedFormat);
  shades.needsUpdate = true;
  /** Dissolves what is at least `gap` closer to the camera than the ball. */
  const make = (gap: number) => {
    const material = new THREE.MeshToonMaterial({ map, vertexColors: true, gradientMap: shades });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGap = { value: gap };
      shader.uniforms.uNight = night;
      shader.uniforms.uTime = time;
      shader.uniforms.uFocus = focus;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float glow;\nvarying float vGlow;")
        .replace(
          "#include <color_vertex>",
          // Tint only the white parts.
          `vColor = color;
          vGlow = glow;
          #ifdef USE_INSTANCING_COLOR
            if (min(color.r, min(color.g, color.b)) > 0.999) vColor = instanceColor;
          #endif`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGlow;\nuniform float uNight, uFocus, uGap, uTime;")
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          float inFront = smoothstep(0.0, 0.4, uFocus - uGap - vViewPosition.z);
          float inCone = 1.0 - smoothstep(0.26, 0.42, length(vViewPosition.xy) / vViewPosition.z);
          float noise = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584))));
          if (inFront * inCone > noise) discard;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          if (vGlow > 2.5) {
            float on = 1.0 - step(0.5, abs(mod(floor(uTime * 0.6), 3.0) - floor(vGlow - 2.5)));
            totalEmissiveRadiance += diffuseColor.rgb * on;
            diffuseColor.rgb *= 0.35 + on * 0.65;
          } else totalEmissiveRadiance += uNight * (vGlow > 1.5 ? vec3(1.0, 0.68, 0.28) * 0.8 : diffuseColor.rgb * vGlow * 0.95);`,
        );
    };
    return material;
  };
  // Walls dissolve right up to the ball; what sticks to the ball, or could, only well in front of it.
  return { material: make(2.4), wall: make(0.4), night, focus, time };
}
