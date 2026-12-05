// Writes the city as a MapSmith map: node docs/map/build-city.mjs
// It makes the shapes (assets/), the streets (parts/) and the scene from scratch, so changes made
// by hand in the MapSmith editor are lost. Then bake the map (MapSmith scene_bake, map:growroll_1);
// the game reads mapsmith/GrowRoll_City/bake.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MAPSMITH = process.env.MAPSMITH_DIR ?? "D:/Claude/MapSmith";
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../mapsmith/GrowRoll_City");
const MAP = "growroll_1";
const NAME = "askgrowroll1";
const { KIT } = await import(pathToFileURL(`${MAPSMITH}/src/scene/assets/kit.js`));

// ---------------------------------------------------------------- colors
// Our color name -> [MapSmith material, color]. The game lights up "glass" and the glowing materials at night.
const COLORS = {
  cream: ["woodEnd", "#fff4dc"], dark: ["lamp", "#2b2d35"], glass: ["buildingDark", "#7fb6d6"], steel: ["rock", "#929aa4"],
  brick: ["cliff", "#b5563f"], roofGreen: ["ledge", "#4f9a68"], red: ["char", "#e5483d"], blue: ["beam", "#3f7fd0"],
  green: ["bushLeaf", "#58b45a"], yellow: ["flowerYellow", "#f2b632"], white: ["building", "#f6f8fa"], concrete: ["stone", "#d5cfc4"],
  wood: ["plank", "#d9a565"], woodDark: ["trunk", "#8a5f3c"], navy: ["crater", "#35689a"], jar: ["bark", "#7a3f26"],
  lampGreen: ["needle", "#3f6b66"], orange: ["rope", "#f28c28"],
  lit: ["lampGlow", "#ffe08a"], redLight: ["lava", "#f0503f"], greenLight: ["lavaGlow", "#43b65a"], whiteLight: ["crystal", "#eaf6ff"], purple: ["ember", "#6a4bc0"],
  paintWhite: ["path", "#f5f5f0"], paintCream: ["pathDark", "#f0e0bd"], paintPeach: ["rimAsh", "#f0c9b0"], paintBrick: ["flowerPink", "#cf7d5c"],
  paintTeal: ["ash", "#37a3a0"], paintSky: ["grassBlade", "#cfdfe9"], leaf: ["leaf", "#5aa64e"], leafLight: ["grass", "#7ab648"],
};

// ---------------------------------------------------------------- shapes
// Real meters, standing on y = 0, facing +Z. PAINT is the color that differs from one object to the next.
// id: [label, paints, source]
const shop = (wall, trim) => `[
  box("${wall}", 10, 7.4, 10), box("glass", 8.6, 2.3, 0.1, 0, 0.3, 5), box("glass", 7, 1.5, 10.1, 0, 4.9),
  ...[-4, -2, 0, 2, 4].map((x, i) => box(i % 2 ? "cream" : "${trim}", 2, 0.14, 1.5, x, 2.75, 5.7)),
  box("${trim}", 10.3, 1.5, 0.5, 0, 3, 5), box("${trim}", 10.3, 0.35, 10.3, 0, 7.4),
  box("steel", 1.6, 1, 1.2, -2.5, 7.7, -2), box("steel", 1.1, 0.8, 0.5, 3.6, 5, 5.2),
]`;
const car = (body, extra = "") => `[
  box("${body}", 1.8, 0.62, 4.2, 0, 0.35), box("glass", 1.56, 0.5, 2.2, 0, 0.95, -0.2), box("${body}", 1.55, 0.1, 1.9, 0, 1.42, -0.2),
  ...both((s) => box("lit", 0.35, 0.18, 0.05, s * 0.6, 0.62, 2.1)), box("red", 1.5, 0.16, 0.05, 0, 0.62, -2.1),
  ...wheels(0.33, 0.25, 0.82, 1.3), ${extra}
]`;
const SHAPES = {
  pot: ["화분", ["yellow", "white", "red"], `[
    tube("paintBrick", 0.16, 0.11, 0.22), tube("paintBrick", 0.175, 0.175, 0.05, 0, 0.19), ball("leaf", 0.15, 0.16, 0.15, 0, 0.38),
    ...[0, 1, 2, 3].map((i) => dot("PAINT", 0.055, 0.055, 0.055, Math.sin(i * 1.6) * 0.12, 0.42 + (i % 2) * 0.07, Math.cos(i * 1.6) * 0.12)),
  ]`],
  jar: ["장독", [], `[
    tube("jar", 0.25, 0.17, 0.28, 0, 0, 0, 10), tube("jar", 0.17, 0.25, 0.2, 0, 0.28, 0, 10),
    tube("woodDark", 0.22, 0.22, 0.04, 0, 0.48, 0, 10), tube("woodDark", 0.05, 0.18, 0.07, 0, 0.52),
  ]`],
  cat: ["고양이", ["orange", "steel"], `[
    ball("PAINT", 0.09, 0.09, 0.19, 0, 0.2), ball("PAINT", 0.085, 0.08, 0.075, 0, 0.31, 0.19),
    ...both((s) => spike("PAINT", 0.03, 0.06, s * 0.05, 0.395, 0.18)), ...both((s) => dot("dark", 0.015, 0.02, 0.012, s * 0.035, 0.32, 0.262)),
    ...both((s) => box("PAINT", 0.04, 0.16, 0.04, s * 0.05, 0, 0.11)), ...both((s) => box("PAINT", 0.04, 0.16, 0.04, s * 0.05, 0, -0.11)),
    spike("PAINT", 0.025, 0.2, 0, 0.3, -0.2, -0.3),
  ]`],
  dog: ["강아지", ["wood", "woodDark"], `[
    ball("PAINT", 0.11, 0.11, 0.22, 0, 0.3), ball("PAINT", 0.1, 0.1, 0.1, 0, 0.47, 0.2), ball("PAINT", 0.05, 0.045, 0.08, 0, 0.44, 0.3), dot("dark", 0.026, 0.022, 0.02, 0, 0.455, 0.378),
    ...both((s) => spike("PAINT", 0.04, 0.1, s * 0.06, 0.585, 0.18)), ...both((s) => dot("dark", 0.015, 0.02, 0.012, s * 0.042, 0.49, 0.29)), tube("red", 0.085, 0.095, 0.03, 0, 0.375, 0.17),
    ...both((s) => box("PAINT", 0.055, 0.24, 0.055, s * 0.065, 0, 0.14)), ...both((s) => box("PAINT", 0.055, 0.24, 0.055, s * 0.065, 0, -0.14)), ball("PAINT", 0.035, 0.09, 0.05, 0, 0.45, -0.2),
  ]`],
  trash: ["쓰레기봉투", ["paintWhite", "cream", "blue"], `[ball("PAINT", 0.3, 0.27, 0.3, 0, 0.27), spike("PAINT", 0.16, 0.22, 0, 0.56, 0), spike("PAINT", 0.1, 0.12, 0, 0.66, 0, Math.PI)]`],
  chair: ["플라스틱 의자", ["red", "blue", "green"], `[
    box("PAINT", 0.46, 0.05, 0.44, 0, 0.42), box("PAINT", 0.46, 0.42, 0.05, 0, 0.46, -0.21),
    ...both((s) => box("PAINT", 0.05, 0.42, 0.05, s * 0.2, 0, 0.18)), ...both((s) => box("PAINT", 0.05, 0.42, 0.05, s * 0.2, 0, -0.18)),
  ]`],
  basin: ["김장 대야", [], `[
    tube("red", 0.45, 0.36, 0.28, 0, 0, 0, 12), tube("brick", 0.47, 0.47, 0.03, 0, 0.27, 0, 12), tube("orange", 0.4, 0.4, 0.02, 0, 0.3, 0, 12),
    ...[0, 1, 2, 3, 4].map((i) => ball(i % 2 ? "leafLight" : "cream", 0.13, 0.11, 0.2, Math.sin(i * 1.257) * 0.22, 0.36, Math.cos(i * 1.257) * 0.2)),
  ]`],
  cone: ["삼각콘", [], `[box("orange", 0.42, 0.05, 0.42), tube("orange", 0.035, 0.15, 0.75, 0, 0.05), tube("white", 0.083, 0.11, 0.17, 0, 0.34)]`],
  washer: ["세탁기", [], `[
    box("white", 0.64, 0.84, 0.6, 0, 0.03), box("steel", 0.6, 0.04, 0.56), dial("steel", 0.23, 0.05, 0, 0.4, 0.31), dial("glass", 0.17, 0.07, 0, 0.4, 0.31),
    box("navy", 0.6, 0.12, 0.02, 0, 0.71, 0.3), dial("yellow", 0.04, 0.05, 0.2, 0.77, 0.31), box("paintTeal", 0.3, 0.1, 0.3, 0, 0.87, 0),
  ]`],
  mailbox: ["우체통", [], `[box("brick", 0.4, 0.2, 0.35), box("red", 0.5, 0.85, 0.45, 0, 0.2), roll("red", 0.225, 0.5, 0, 1.05, 0), box("dark", 0.32, 0.05, 0.02, 0, 0.9, 0.225)]`],
  freezer: ["아이스크림 냉장고", [], `[box("white", 1.5, 0.75, 0.7, 0, 0.05), box("blue", 1.52, 0.25, 0.72, 0, 0.1), box("glass", 1.4, 0.06, 0.62, 0, 0.8), box("dark", 1.4, 0.05, 0.6)]`],
  bike: ["자전거", ["red", "paintTeal", "yellow"], `[
    ...both((s) => ring("dark", 0.3, 0.035, 0, 0.335, s * 0.52)), box("PAINT", 0.05, 0.06, 0.7, 0, 0.72), box("PAINT", 0.05, 0.45, 0.06, 0, 0.35, -0.12),
    box("PAINT", 0.05, 0.05, 0.6, 0, 0.36, -0.25), box("PAINT", 0.05, 0.6, 0.05, 0, 0.36, 0.46), box("dark", 0.4, 0.04, 0.04, 0, 0.96, 0.42),
    dot("dark", 0.08, 0.05, 0.14, 0, 0.84, -0.16), box("wood", 0.28, 0.2, 0.22, 0, 0.72, 0.64),
  ]`],
  vending: ["자판기", ["paintWhite", "paintTeal", "brick"], `[
    box("PAINT", 1.1, 1.9, 0.8), box("whiteLight", 0.8, 1, 0.04, -0.08, 0.75, 0.4),
    ...[0, 1, 2].flatMap((r) => ["red", "blue", "green", "yellow"].map((c, i) => box(c, 0.12, 0.2, 0.06, -0.38 + i * 0.2, 0.82 + r * 0.31, 0.43))),
    box("dark", 0.7, 0.18, 0.04, -0.08, 0.25, 0.4), box("dark", 0.1, 0.3, 0.04, 0.43, 1, 0.4),
  ]`],
  claw: ["인형뽑기", ["red", "purple", "paintTeal"], `[
    box("PAINT", 1, 0.8, 0.95), box("glass", 0.9, 0.85, 0.85, 0, 0.8), box("PAINT", 1, 0.4, 0.95, 0, 1.65), ...both((s) => box("white", 0.07, 0.85, 0.95, s * 0.47, 0.8)),
    ...["yellow", "orange", "green", "cream"].map((c, i) => dot(c, 0.13, 0.13, 0.1, -0.3 + i * 0.2, 0.92 + (i % 2) * 0.1, 0.41)), box("steel", 0.04, 0.3, 0.04, 0.1, 1.35, 0.43), box("steel", 0.2, 0.06, 0.04, 0.1, 1.3, 0.43),
    box("dark", 0.6, 0.06, 0.2, 0, 0.72, 0.5), dot("lit", 0.06, 0.06, 0.06, -0.18, 0.82, 0.54), box("dark", 0.36, 0.26, 0.03, 0.2, 0.25, 0.475),
  ]`],
  scooter: ["오토바이", ["paintTeal", "paintWhite", "steel"], `[
    roll("dark", 0.26, 0.12, 0, 0.26, 0.65), roll("dark", 0.26, 0.12, 0, 0.26, -0.6), box("PAINT", 0.4, 0.14, 1, 0, 0.28),
    box("PAINT", 0.42, 0.4, 0.75, 0, 0.35, -0.45), box("dark", 0.36, 0.1, 0.7, 0, 0.75, -0.4), box("PAINT", 0.45, 0.65, 0.12, 0, 0.4, 0.5),
    box("dark", 0.7, 0.06, 0.06, 0, 1.1, 0.48), dot("lit", 0.1, 0.1, 0.06, 0, 0.95, 0.57), box("red", 0.5, 0.45, 0.45, 0, 0.85, -0.75),
  ]`],
  deck: ["평상", [], `[
    ...[-2, -1, 0, 1, 2].map((i) => box("wood", 0.45, 0.08, 1.8, i * 0.48, 0.38)), ...both((s) => box("woodDark", 0.12, 0.38, 1.6, s * 1.05)),
    ball("green", 0.17, 0.17, 0.17, 0.4, 0.62, 0.2), box("cream", 0.5, 0.04, 0.36, -0.3, 0.46, 0.1),
  ]`],
  slide: ["미끄럼틀", [], `[
    put("yellow", kit.box(0.8, 0.08, 2.9), 0, 1, 0.85, [0.62, 0, 0]), ...both((s) => put("orange", kit.box(0.08, 0.3, 2.9), s * 0.42, 1.1, 0.85, [0.62, 0, 0])),
    box("red", 0.95, 0.08, 0.8, 0, 1.75, -0.7), ...both((s) => box("blue", 0.1, 2.5, 0.1, s * 0.45, 0, -1.05)), ...both((s) => box("blue", 0.1, 2.5, 0.1, s * 0.45, 0, -0.35)),
    ...[0, 1, 2, 3].map((i) => box("cream", 0.85, 0.07, 0.16, 0, 0.35 + i * 0.4, -1.75 + i * 0.2)), ...both((s) => put("blue", kit.box(0.07, 0.14, 1.95), s * 0.42, 0.95, -1.45, [-1.1, 0, 0])), roof("red", 1.3, 0.55, 1.1, 0, 2.5, -0.7),
  ]`],
  balloon: ["춤추는 풍선 인형", ["red", "blue", "yellow"], `[
    box("dark", 0.8, 0.35, 0.8), tube("PAINT", 0.3, 0.36, 3.1, 0, 0.35, 0, 10), ball("PAINT", 0.42, 0.45, 0.4, 0, 3.6), ...both((s) => put("PAINT", kit.cylinder(0.1, 0.16, 1.5, 7), s * 0.85, 3, 0, [0, 0, s * -0.95])),
    ...both((s) => ball("white", 0.13, 0.16, 0.08, s * 0.16, 3.68, 0.34)), ...both((s) => dot("dark", 0.06, 0.08, 0.05, s * 0.16, 3.68, 0.42)), box("white", 0.36, 0.08, 0.06, 0, 3.38, 0.36),
    ...[-2, -1, 0, 1, 2].map((i) => spike("orange", 0.07, 0.5, i * 0.13, 4.15 - Math.abs(i) * 0.06, 0)), ...both((s) => put("orange", kit.box(0.1, 0.4, 0.1), s * 1.52, 3.5, 0, [0, 0, s * -0.95])),
  ]`],
  cart: ["포장마차", ["orange", "red", "blue"], `[
    box("woodDark", 2.6, 0.9, 1.5, 0, 0.3), box("wood", 2.9, 0.08, 1.9, 0, 1.2),
    ...both((s) => tube("steel", 0.04, 0.04, 2, s * 1.35, 0, 0.8, 5)), ...both((s) => tube("steel", 0.04, 0.04, 2, s * 1.35, 0, -0.8, 5)),
    ...[-2, -1, 0, 1, 2].map((i) => box(i % 2 ? "cream" : "PAINT", 0.6, 0.25, 2, i * 0.6, 1.95)),
    ...both((s) => roll("dark", 0.3, 0.12, s * 1.2, 0.3, 0)), ...[0, 1, 2].map((i) => tube("steel", 0.2, 0.2, 0.2, -0.8 + i * 0.8, 1.28, 0.2)), dot("lit", 0.12, 0.12, 0.12, 0, 1.85, 0.5),
  ]`],
  wall: ["담장", [], `[box("brick", 4, 1.5, 0.24), box("jar", 4.02, 0.06, 0.26, 0, 0.5), box("jar", 4.02, 0.06, 0.26, 0, 1), box("concrete", 4.1, 0.14, 0.36, 0, 1.5)]`],
  busstop: ["버스 정류장", [], `[
    box("glass", 3.6, 1.9, 0.06, 0, 0.3, -0.6), box("navy", 3.9, 0.14, 1.6, 0, 2.4), ...both((s) => box("navy", 0.1, 2.4, 0.1, s * 1.8, 0, -0.6)),
    box("wood", 2.4, 0.1, 0.45, -0.3, 0.45, -0.3), box("steel", 2.2, 0.45, 0.08, -0.3, 0, -0.3), box("lit", 1, 1.5, 0.12, 1.2, 0.5, -0.5),
  ]`],
  car: ["자동차", ["paintWhite", "steel", "paintSky", "brick", "navy"], car("PAINT")],
  taxi: ["택시", [], car("orange", `box("lit", 0.55, 0.2, 0.25, 0, 1.52, -0.2), box("dark", 1.82, 0.08, 4.22, 0, 0.45)`)],
  signal: ["신호등", [], `[
    tube("steel", 0.09, 0.13, 5, 0, 0, 0, 6), roll("steel", 0.06, 2.6, 1.2, 4.8, 0), box("dark", 1.5, 0.55, 0.35, 1.9, 4.5),
    ...["redLight", "lit", "greenLight"].map((c, i) => box(c, 0.32, 0.32, 0.08, 1.45 + i * 0.45, 4.62, 0.17)),
  ]`],
  truck: ["과일 트럭", [], `[
    box("blue", 1.8, 1.3, 1.4, 0, 0.5, 1.75), box("glass", 1.6, 0.55, 1.2, 0, 1.15, 1.88), box("blue", 1.9, 0.15, 3.4, 0, 0.7, -0.75),
    ...both((s) => box("blue", 0.08, 0.4, 3.4, s * 0.92, 0.85, -0.75)),
    ...[0, 1, 2, 3, 4, 5].map((i) => dot(["yellow", "green", "red"][i % 3], 0.36, 0.34, 0.36, (i % 2) * 0.8 - 0.4, 1.12, -2 + Math.floor(i / 2) * 0.95)),
    ...both((s) => box("lit", 0.3, 0.18, 0.05, s * 0.6, 0.75, 2.45)), ...wheels(0.34, 0.25, 0.8, 1.55),
  ]`],
  tree: ["가로수", ["leaf", "leafLight", "green", "leaf", "leafLight", "green", "leaf", "yellow"], `[
    tube("woodDark", 0.16, 0.24, 2.8, 0, 0, 0, 6), ball("PAINT", 1.5, 1.35, 1.5, 0, 3.8), ball("PAINT", 1.1, 1, 1.1, 0.4, 5, 0.2), dot("PAINT", 0.8, 0.7, 0.8, -0.9, 4.5, -0.5),
  ]`],
  lamp: ["가로등", [], `[
    tube("lampGreen", 0.08, 0.15, 6.6, 0, 0, 0, 6), tube("lampGreen", 0.28, 0.32, 0.4, 0, 0, 0, 6),
    box("lampGreen", 0.12, 0.12, 1.6, 0, 6.55, 0.7), box("lampGreen", 0.4, 0.12, 0.9, 0, 6.55, 1.4), box("lit", 0.32, 0.1, 0.75, 0, 6.46, 1.4),
  ]`],
  subway: ["지하철역 입구", [], `[
    box("steel", 3, 1, 5), box("dark", 2.4, 0.9, 4.2, 0, 0.12, 0.5), ...both((s) => box("glass", 0.08, 1.6, 5, s * 1.45, 1)),
    box("navy", 3.4, 0.2, 5.4, 0, 2.7), ...both((s) => box("navy", 0.14, 1.8, 0.14, s * 1.4, 1, 2.4)),
  ]`],
  pole: ["전봇대", [], `[
    tube("concrete", 0.13, 0.2, 9, 0, 0, 0, 7), ...[0, 1, 2].map((i) => tube(i % 2 ? "dark" : "yellow", 0.206 - i * 0.004, 0.21 - i * 0.004, 0.4, 0, 0.4 + i * 0.4, 0, 7)),
    ...[7.2, 8.1].map((y) => box("steel", 2.2, 0.12, 0.12, 0, y)), ...[7.2, 8.1].flatMap((y) => both((s) => box("cream", 0.12, 0.2, 0.12, s * 0.95, y + 0.12))),
    ...both((s) => tube("steel", 0.28, 0.28, 0.8, s * 0.5, 5.9)), box("steel", 0.08, 0.08, 1.2, 0, 5, 0.6), box("lit", 0.3, 0.12, 0.5, 0, 4.9, 1.2),
  ]`],
  house: ["주택", ["paintCream", "paintPeach", "paintWhite"], `[
    box("PAINT", 8, 3, 7), roof("navy", 8.9, 1.9, 8.2, 0, 3), box("concrete", 8.4, 0.25, 7.4), box("lampGreen", 1.3, 2.2, 0.16, 1.5, 0, 3.5), box("concrete", 2, 0.16, 1, 1.5, 2.35, 3.8),
    ...both((s) => frame(1.7, 1.2, -2 * s, 1.1, 3.5 * s)), box("glass", 8.1, 1.1, 1.8, 0, 1.1), box("brick", 0.7, 1.5, 0.7, -2.6, 3.7, -1.6),
  ]`],
  bus: ["버스", ["blue", "green", "red"], `[
    box("PAINT", 2.5, 2.6, 11, 0, 0.5), box("glass", 2.56, 0.9, 10, 0, 1.75), box("glass", 2.2, 1.3, 0.06, 0, 1.4, 5.5), box("white", 2.2, 0.15, 8, 0, 3.1),
    box("white", 2.54, 0.2, 10.9, 0, 1), ...both((s) => box("lit", 0.4, 0.25, 0.06, s * 0.85, 0.8, 5.5)), ...wheels(0.5, 0.3, 1.15, 3.5),
  ]`],
  dino: ["공룡 조형물", ["leafLight", "paintTeal", "orange"], `[
    ball("PAINT", 1.9, 1.7, 2.8, 0, 3.1, -0.4), ...both((s) => tube("PAINT", 0.6, 0.7, 2.4, s * 1.1, 0, 1)), ...both((s) => tube("PAINT", 0.6, 0.7, 2.4, s * 1.1, 0, -1.8)),
    ...[0, 1, 2, 3, 4].map((i) => ball("PAINT", 1 - i * 0.1, 1, 1 - i * 0.1, 0, 3.9 + i * 0.95, 1.9 + i * 0.28)), ball("PAINT", 0.85, 0.75, 1.15, 0, 8.4, 3.6),
    ...both((s) => ball("white", 0.2, 0.26, 0.22, s * 0.62, 8.75, 3.95)), ...both((s) => dot("dark", 0.1, 0.16, 0.14, s * 0.76, 8.75, 4.05)), box("cream", 1, 0.1, 0.1, 0, 8.1, 4.6),
    put("PAINT", kit.cone(0.95, 4, 8), 0, 3, -4.1, [-1.75, 0, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => spike("red", 0.35, 0.8, 0, [8.9, 7.4, 5.8, 5, 4.9, 4.2][i], [2.8, 2, 1, -0.2, -1.4, -2.6][i])),
  ]`],
  super: ["슈퍼", [], `[
    box("paintCream", 9, 3.6, 8), box("glass", 5.4, 2.2, 0.1, -1, 0.25, 4), box("woodDark", 1.4, 2.4, 0.14, 3, 0, 4),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => box(i % 2 ? "cream" : "roofGreen", 1.28, 0.12, 1.5, i * 1.28, 2.6, 4.7)), box("roofGreen", 9.2, 1.3, 0.4, 0, 2.9, 4),
    box("concrete", 9.3, 0.3, 8.3, 0, 3.6), tube("yellow", 0.8, 0.8, 1.1, -2.5, 3.9, -2), ...[0, 1, 2].map((i) => box(["orange", "wood", "red"][i], 0.7, 0.5, 0.6, -3.2 + i * 0.85, 0, 4.5)),
  ]`],
  mart: ["편의점", [], shop("paintWhite", "purple")],
  snack: ["떡볶이집", [], shop("paintPeach", "red")],
  chicken: ["치킨집", [], shop("paintCream", "yellow")],
  pharmacy: ["약국", [], shop("paintSky", "green")],
  villa: ["빌라", ["brick", "paintBrick"], `[
    box("PAINT", 11, 10, 11), ...floors(11, 11, 3.4, 10, 2.7),
    ...[-3.6, 0.4].flatMap((x) => [box("steel", 3.4, 2.3, 0.2, x, 0, 5.5), ...[0, 1, 2, 3].map((i) => box("dark", 3.4, 0.06, 0.26, x, 0.4 + i * 0.5, 5.5))]),
    box("woodDark", 1.6, 2.4, 0.3, 4, 0, 5.5), ...[4.4, 7.1].flatMap((y) => both((s) => [box("concrete", 3, 0.2, 1, s * 2.9, y - 1.1, 5.9), box("steel", 3, 0.8, 0.08, s * 2.9, y - 0.9, 6.36)])).flat(),
    box("concrete", 11.4, 0.7, 11.4, 0, 10), box("roofGreen", 10.6, 0.1, 10.6, 0, 10.7), box("concrete", 3, 2, 3, 2.8, 10.7, -2.8), tube("yellow", 0.95, 0.95, 1.3, -3, 10.8, -3),
  ]`],
  bath: ["목욕탕", ["paintPeach", "paintSky"], `[
    box("PAINT", 12, 8.4, 12), ...floors(12, 12, 4.2, 8, 2.6), box("glass", 3, 2.4, 0.1, 0, 0.1, 6), tube("brick", 0.8, 1.2, 17, -4, 0, -4), tube("white", 0.95, 1, 1.2, -4, 13, -4),
    box("concrete", 12.4, 0.5, 12.4, 0, 8.4), box("steel", 2, 1.2, 2, 3, 8.9, -2),
  ]`],
  mall: ["상가", ["paintCream", "paintSky", "paintPeach"], `[
    box("PAINT", 14.5, 16, 14.5), ...floors(14.5, 14.5, 5.2, 16, 2.8), box("glass", 13, 2.6, 14.8, 0, 0.4), box("concrete", 15, 0.3, 15.4, 0, 3.3),
    box("concrete", 15, 0.6, 15, 0, 16), box("roofGreen", 13.8, 0.1, 13.8, 0, 16.6), tube("yellow", 1.3, 1.3, 1.7, -4, 16.6, -4), box("concrete", 3.5, 2.4, 3.5, 3.5, 16.6, -3.5),
    ...[0, 1, 2, 3].map((i) => box("steel", 0.5, 0.8, 1.1, -7.5, 5.6 + i * 2.8, 4)),
  ]`],
  bigduck: ["거대 고무 오리", [], `[
    tube("blue", 9, 9, 0.5, 0, 0, 0, 18), tube("paintSky", 7.6, 7.6, 0.1, 0, 0.5, 0, 18), ball("yellow", 6, 4.6, 7, 0, 4.4, -0.6), spike("yellow", 2.6, 5.5, 0, 8, -6, -0.7), ball("yellow", 4.2, 4.1, 4.1, 0, 11.6, 2.8),
    ball("orange", 2, 0.8, 2.3, 0, 10.8, 7), ...both((s) => ball("yellow", 1.1, 2.6, 4, s * 5.6, 5.3, -1)), ...both((s) => ball("dark", 0.6, 0.9, 0.5, s * 1.9, 12.8, 6)), ...both((s) => dot("white", 0.22, 0.3, 0.2, s * 1.75, 13.1, 6.45)),
  ]`],
  apartment: ["아파트", ["paintCream", "paintSky", "paintWhite"], `[
    box("PAINT", 17, 33, 11), ...floors(17, 11, 2, 32, 2.7), box("white", 3, 35, 11.6), ...both((s) => box("white", 0.5, 33, 11.5, s * 5.2)), box("navy", 17.4, 0.8, 11.5, 0, 33), box("navy", 3.4, 0.6, 12, 0, 35),
  ]`],
  office: ["빌딩", [], `[
    box("navy", 15, 44, 15), ...floors(15, 15, 5, 43, 3.4, "steel"), box("white", 16, 4, 16), ...both((s) => box("white", 1, 44, 15.5, s * 7.2)), box("white", 6, 3, 6, 0, 44),
  ]`],
  crane: ["타워크레인", [], `[
    box("steel", 2.4, 1, 2.4), box("yellow", 1.4, 42, 1.4), ...Array.from({ length: 10 }, (_, i) => box("orange", 1.7, 0.4, 1.7, 0, 3 + i * 4)),
    box("yellow", 1.1, 1.1, 30, 0, 40, 8), box("steel", 2.2, 2.6, 3, 0, 38.6, -6), box("glass", 1.8, 2, 1.8, 1.4, 37.5, 1), tube("dark", 0.1, 0.1, 14, 0, 26, 18, 5), box("redLight", 1, 1, 1, 0, 25, 18),
  ]`],
  wheel: ["대관람차", [], `[
    ...both((s) => ring("white", 15, 0.5, s * 1.4, 18.5, 0)), ...[0, 1, 2, 3].map((i) => put("white", kit.box(0.5, 30, 0.5), 0, 18.5, 0, [(i * Math.PI) / 4, 0, 0])), roll("red", 1.6, 4.6, 0, 18.5, 0),
    ...both((s) => put("navy", kit.box(0.9, 20.5, 0.9), s * 2.6, 9.4, 4, [-0.42, 0, 0])), ...both((s) => put("navy", kit.box(0.9, 20.5, 0.9), s * 2.6, 9.4, -4, [0.42, 0, 0])), box("concrete", 7, 0.6, 19),
    ...Array.from({ length: 12 }, (_, i) => ball(["red", "yellow", "paintTeal", "orange"][i % 4], 1.5, 1.6, 1.5, 0, 18.5 + Math.cos(i * 0.5236) * 15, Math.sin(i * 0.5236) * 15)), dot("lit", 0.9, 0.9, 0.9, 2.8, 18.5, 0),
  ]`],
  ufo: ["UFO", [], `[
    tube("lit", 2.5, 8, 30, 0, 0, 0, 14), tube("steel", 17, 8, 3.2, 0, 29, 0, 20), tube("navy", 17.2, 17.2, 0.8, 0, 32.2, 0, 20), tube("steel", 8, 17, 3.4, 0, 33, 0, 20), ball("greenLight", 7.4, 6.5, 7.4, 0, 36.4),
    ...Array.from({ length: 10 }, (_, i) => dot(i % 2 ? "redLight" : "yellow", 1, 1, 1, Math.sin(i * 0.628) * 13, 30.4, Math.cos(i * 0.628) * 13)),
    ball("white", 1.2, 1.1, 2, 8.6, 13, 0), ball("white", 0.8, 0.8, 0.9, 8.6, 14, 2.2), ...both((s) => dot("dark", 0.6, 0.6, 0.6, 8.6 + s * 0.8, 13.5, -0.6)), ...both((s) => box("white", 0.4, 1.4, 0.4, 8.6 + s * 0.6, 11.2, 1)), ...both((s) => box("white", 0.4, 1.4, 0.4, 8.6 + s * 0.6, 11.2, -1)),
  ]`],
  tower: ["전망대", [], `[
    tube("steel", 6, 6, 4, 0, 0, 0, 16), tube("white", 1.8, 3.4, 48, 0, 4, 0, 14), tube("white", 7, 4, 4, 0, 50, 0, 18), tube("glass", 7, 7, 3, 0, 54, 0, 18),
    tube("red", 4, 7, 2.5, 0, 57, 0, 18), tube("redLight", 0.2, 0.9, 15, 0, 59.5),
  ]`],
};

const used = (src) => Object.fromEntries(Object.entries(COLORS).filter(([c]) => src.includes(`"${c}"`)).map(([c, [m]]) => [c, m]));
/** A MapSmith asset generator. It may be at most 6 m tall and 8 m wide, so big things are built 1/k and placed k times larger. */
const generator = (id, k) => {
  const [label, paints, body] = SHAPES[id];
  const glass = body.includes("floors(") || body.includes("frame(") ? ' "glass" "navy" "white"' : "";
  const wheel = body.includes("wheels(") ? ' "dark"' : "";
  return `// ${label}: written by docs/map/build-city.mjs
const MAT = ${JSON.stringify(used(body + glass + wheel))};
const PAINTS = ${JSON.stringify(paints.map((c) => COLORS[c][0]))};
export default {
  name: '${NAME}${id[0].toUpperCase()}${id.slice(1)}', label: '${label}', category: 'prop', desc: '${label} (실제 크기의 1/${k})', params: {},
  build(p, rng, kit) {
    const put = (c, g, x = 0, y = 0, z = 0, r = [0, 0, 0], s = [1, 1, 1]) => ({ c, pos: kit.at(g, [x, y, z], r, s).pos });
    // y is the bottom of boxes and tubes, the middle of everything else
    const box = (c, w, h, d, x = 0, y = 0, z = 0) => put(c, kit.box(w, h, d), x, y + h / 2, z);
    const tube = (c, top, bottom, h, x = 0, y = 0, z = 0, n = 8) => put(c, kit.cylinder(top, bottom, h, n), x, y + h / 2, z);
    const round = [[0, 1], [0.6, 0.8], [0.95, 0.31], [0.95, -0.31], [0.6, -0.8], [0, -1]];
    const ball = (c, rx, ry, rz, x = 0, y = 0, z = 0) => put(c, kit.lathe(round, 9), x, y, z, [0, 0, 0], [rx, ry, rz]);
    const dot = (c, rx, ry, rz, x = 0, y = 0, z = 0) => put(c, kit.blob(rx, ry, rz), x, y, z);
    const roll = (c, r, w, x, y, z) => put(c, kit.cylinder(r, r, w, 8), x, y, z, [0, 0, Math.PI / 2]);
    const dial = (c, r, d, x, y, z) => put(c, kit.cylinder(r, r, d, 10), x, y, z, [Math.PI / 2, 0, 0]);
    const ring = (c, r, t, x, y, z) => put(c, kit.torus(r, t, 12, 4), x, y, z, [0, 0, Math.PI / 2]);
    const spike = (c, r, h, x, y, z, rx = 0) => put(c, kit.cone(r, h, 6), x, y, z, [rx, 0, 0]);
    const both = (f) => [f(1), f(-1)];
    const wheels = (r, w, x, z) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => roll('dark', r, w, a * x, r, b * z));
    const frame = (w, h, x, y, z) => box('glass', w, h, 0.12, x, y, z);
    const floors = (w, d, from, to, step, dim = 'navy') => {
      const rows = [];
      for (let y = from, i = 0; y + step * 0.5 < to; y += step, i++) rows.push(box(i % 3 === 1 ? dim : 'glass', w * 0.8, step * 0.45, d + 0.12, 0, y), box(i % 3 ? 'glass' : dim, w + 0.12, step * 0.45, d * 0.8, 0, y));
      return rows;
    };
    const roof = (c, w, h, d, x = 0, y = 0, z = 0) => {
      const a = [-w / 2, 0, d / 2], b = [w / 2, 0, d / 2], e = [w / 2, 0, -d / 2], f = [-w / 2, 0, -d / 2], l = [-w / 2, h, 0], r = [w / 2, h, 0];
      return put(c, { pos: [a, b, r, a, r, l, e, f, l, e, l, r, b, e, r, f, a, l, a, f, e, a, e, b].flat() }, x, y, z);
    };
    const paint = PAINTS.length ? PAINTS[Math.floor(rng.next() * PAINTS.length)] : null;
    const list = ${body};
    // The paint comes first, so the game can tell it apart.
    const byMat = new Map(paint ? [[paint, []]] : []);
    for (const q of list) {
      const m = q.c === 'PAINT' ? paint : MAT[q.c];
      if (!byMat.has(m)) byMat.set(m, []);
      for (const v of q.pos) byMat.get(m).push(v / ${k});
    }
    return { parts: [...byMat].map(([mat, pos]) => ({ mat, pos })) };
  },
};
`;
};

const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(DIR, file)), { recursive: true });
  fs.writeFileSync(path.join(DIR, file), text);
};
const shapes = {};
for (const id of Object.keys(SHAPES)) {
  const gen = (await import(`data:text/javascript,${encodeURIComponent(generator(id, 1))}`)).default;
  const lo = [Infinity, 0, Infinity], hi = [0, 0, 0];
  let w = 0, d = 0;
  for (const { mat, pos } of gen.build({}, { next: () => 0 }, KIT).parts) {
    if (!mat) throw new Error(`${id}: unknown color`);
    for (let i = 0; i < pos.length; i += 3) {
      for (const a of [0, 1, 2]) (lo[a] = Math.min(lo[a], pos[i + a])), (hi[a] = Math.max(hi[a], pos[i + a]));
      // Footprint at walking height: crane arms and lamp arms do not count.
      if (pos[i + 1] < 2.2) (w = Math.max(w, Math.abs(pos[i]))), (d = Math.max(d, Math.abs(pos[i + 2])));
    }
  }
  const k = Math.ceil(Math.max(1, hi[1] / 5.8, (hi[0] - lo[0]) / 7.8, (hi[2] - lo[2]) / 7.8) * 10) / 10;
  shapes[id] = { k, w, d, at: [] };
  const own = SHAPES[id][1].map((c) => COLORS[c][0]);
  const fixed = Object.values(used(SHAPES[id][2]));
  if (own.some((m) => fixed.includes(m))) throw new Error(`${id}: paint color is also a fixed color`);
  write(`assets/ask_${MAP}_${id}.js`, generator(id, k));
}

// ---------------------------------------------------------------- streets
write(`parts/ask_${MAP}_streets.js`, `// Streets: written by docs/map/build-city.mjs
export default {
  name: '${NAME}Streets', label: '도로와 블록', desc: '64 m마다 도로가 지나가는 바닥. 차도, 인도, 횡단보도, 중앙선.',
  params: {
    nx: { label: '가로 블록', min: 1, max: 6, step: 1, default: 3, unit: '개' },
    nz: { label: '세로 블록', min: 1, max: 6, step: 1, default: 3, unit: '개' },
    alley: { type: 'bool', label: '골목 바닥', default: false },
  },
  build(p, ctx, kit) {
    const pos = [], col = [];
    const quad = (hex, y, x0, z0, x1, z1) => {
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
      const c = kit.hex(hex);
      for (let i = 0; i < 6; i++) col.push(...c);
    };
    for (let ix = 0; ix < p.nx; ix++) for (let iz = 0; iz < p.nz; iz++) {
      const cx = (ix - (p.nx - 1) / 2) * 64, cz = (iz - (p.nz - 1) / 2) * 64;
      const q = (hex, y, x0, z0, x1, z1) => quad(hex, y, cx + x0, cz + z0, cx + x1, cz + z1);
      q('#6f727a', 0, -32, -32, 32, 32);
      q('#d4d4cf', 0.02, -25, -25, 25, 25);
      q(p.alley ? '#cbb89d' : '#c9beab', 0.04, -22, -22, 22, 22);
      for (const s of [-1, 1]) {
        for (let a = -19; a < 19; a += 5) {
          q('#f8dd7c', 0.02, s > 0 ? 31.88 : -32, a, s > 0 ? 32 : -31.88, a + 2.6);
          q('#f8dd7c', 0.02, a, s > 0 ? 31.88 : -32, a + 2.6, s > 0 ? 32 : -31.88);
        }
        for (const e of [-1, 1]) for (let a = 0; a < 5; a++) {
          const x0 = s > 0 ? 25.35 + a * 1.4 : -26.05 - a * 1.4, z0 = e > 0 ? 21 : -24;
          q('#efefec', 0.02, x0, z0, x0 + 0.7, z0 + 3);
          q('#efefec', 0.02, z0, x0, z0 + 3, x0 + 0.7);
        }
      }
    }
    return { pieces: [{ mat: 'path', role: 'dress', outline: false, pos, col }] };
  },
};
`);

// ---------------------------------------------------------------- street plan
const BLOCK = 64, RINGS = 6, HALF = (RINGS + 0.5) * BLOCK;
let seed = 20261205;
const rng = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(rng() * list.length)];
/** Where things stand: [x, z, half width, half depth]. */
const taken = [];
const put = (id, x, z, yaw = 0) => {
  const { w, d, at } = shapes[id];
  at.push([x, z, yaw]);
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  taken.push([x, z, w * c + d * s, w * s + d * c]);
};

const SHOPS = ["mart", "snack", "chicken", "pharmacy"];
const MAIN_STREET = ["mall", "mall", "villa", "bath", ...SHOPS];
const DISTRICTS = [["apartment"], ["apartment"], ["office", "mall"], ["crane", "villa", "mall"], ["mall", "villa"]];
/** Blocks with a landmark instead of buildings. */
const SIGHTS = {
  "2,0": "dino", "-2,-1": "dino", "0,-2": "dino", "1,3": "dino", "-3,2": "dino", "4,-2": "dino", "-4,-3": "dino",
  "0,2": "bigduck", "-3,-1": "bigduck", "3,2": "bigduck", "-1,-4": "bigduck", "5,0": "bigduck", "-5,2": "bigduck",
  "3,-2": "wheel", "-4,1": "wheel", "-1,5": "wheel", "2,-5": "wheel", "5,-3": "ufo", "-5,-4": "ufo", "3,5": "ufo", "-3,5": "ufo",
};
// The start: a T-shaped alley in front of the corner store. [id, x, z, quarter turns]
const ALLEY = [
  ["super", 0, 9.5, 2], ["house", -11, 9.5, 2], ["house", 11, 9.5, 2], ["villa", -8.5, -8.5, 0], ["villa", 8.5, -8.5, 0],
  ["house", -18.6, -6.5, 0], ["house", 18.6, -6.5, 0], ["house", -7, -18.3, 0], ["house", 7, -18.3, 0], ["house", -17.5, -16.5, 0], ["house", 17.5, -16.5, 0],
  ["house", -17.5, 18.4, 0], ["house", -6, 18.4, 0], ["house", 6, 18.4, 0], ["house", 17.5, 18.4, 0],
  ["wall", -18, 5.6, 0], ["wall", 18, 5.6, 0], ["tree", -18, 9, 0], ["tree", 18, 9, 0],
  ["pole", -5.6, 4.9, 2], ["pole", 2.1, -2.4, 0], ["pole", 13.2, -2.4, 0], ["pole", -13.2, -2.4, 0],
  ["deck", -2.4, 3.3, 0], ["freezer", 2, 3.6, 2], ["vending", 4, 4.9, 2], ["chair", -0.7, 2.9, 1], ["chair", -0.7, 3.7, 1], ["mailbox", 5.6, 4.6, 2], ["scooter", 5.6, 2.6, 1],
];
for (const [id, x, z, turns] of ALLEY) put(id, x, z, (turns * Math.PI) / 2);

for (let bx = -RINGS; bx <= RINGS; bx++) for (let bz = -RINGS; bz <= RINGS; bz++) {
  const ring = Math.max(Math.abs(bx), Math.abs(bz)), cx = bx * BLOCK, cz = bz * BLOCK;
  if (ring === 0) continue;
  if (ring === 1) { // alleys: nine small buildings, shops on the corners
    for (const ix of [-1, 0, 1]) for (const iz of [-1, 0, 1]) {
      put(ix && iz ? pick(SHOPS) : pick(["villa", "villa", "house", "bath"]), cx + ix * 15, cz + iz * 15, iz ? (iz > 0 ? 0 : Math.PI) : (ix * Math.PI) / 2);
      if (ix && iz) put("pole", cx + ix * 9.2, cz + iz * 9.2);
    }
    continue;
  }
  const sight = SIGHTS[`${bx},${bz}`];
  if (sight) { // a park around something silly
    put(sight, cx, cz, (Math.floor(rng() * 4) * Math.PI) / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      put("tree", cx + sx * 19, cz + sz * 19);
      put(pick(["slide", "tree"]), cx + sx * 19, cz + sz * 12);
    }
    continue;
  }
  const kinds = ring === 2 ? MAIN_STREET : pick(DISTRICTS);
  const landmark = Math.abs(bx) === 4 && Math.abs(bz) === 4;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(landmark && sx + sz === 2 ? "tower" : pick(kinds), cx + sx * 13.3, cz + sz * 13.3, sz > 0 ? 0 : Math.PI);
  for (const s of [-1, 1]) if (rng() < 0.7) put("tree", cx + s * 2, cz + (rng() - 0.5) * 30);
}

// `along` runs down the road, `across` from its center line
for (let line = -RINGS; line < RINGS; line++) for (const turned of [false, true]) {
  const center = (line + 0.5) * BLOCK;
  const place = (id, along, across, yaw) => (turned ? put(id, along, center + across, yaw + Math.PI / 2) : put(id, center + across, along, yaw));
  for (let along = -HALF + 8; along < HALF; along += 12) {
    if (Math.abs((((along % BLOCK) + BLOCK) % BLOCK) - BLOCK / 2) < 11) continue;
    for (const side of [1, -1]) {
      const toRoad = (side * (turned ? 1 : -1) * Math.PI) / 2, kind = rng();
      if (kind < 0.06) place("busstop", along, side * 8.6, toRoad);
      else if (kind < 0.09) place("subway", along, side * 8.8, 0);
      else if (kind < 0.13) place("balloon", along, side * 8.4, toRoad);
      else place(kind < 0.5 ? "lamp" : "tree", along, side * 8.2, toRoad);
      if (rng() < 0.45) place(pick(["car", "car", "taxi", "taxi", "truck", "bus"]), along + (rng() - 0.5) * 1.5, side * 3.4, side > 0 ? 0 : Math.PI);
    }
  }
  if (!turned) for (let cross = -RINGS; cross < RINGS; cross++) {
    put("signal", center + 8, (cross + 0.5) * BLOCK + 8, Math.PI);
    put("signal", center - 8, (cross + 0.5) * BLOCK - 8, 0);
  }
}

// Alley things in rows and heaps, thick near the start: [id, reach unit in m, count, group, row spacing in widths]
const LOOSE = [
  ["cart", 3, 100, 3, 1.2], ["slide", 2.9, 40, 1], ["deck", 2.5, 70, 1], ["claw", 2.05, 110, 2, 1.1], ["scooter", 2.2, 150, 3, 1.6], ["vending", 1.9, 120, 2, 1.1], ["bike", 1.6, 160, 5, 1.8], ["freezer", 1.45, 140, 1],
  ["mailbox", 1.2, 100, 1], ["washer", 1.05, 120, 2, 1.1], ["cone", 0.9, 180, 4, 2.5], ["basin", 0.85, 140, 2], ["chair", 0.8, 220, 4, 1.4], ["trash", 0.7, 220, 4], ["dog", 0.62, 180, 2], ["cat", 0.55, 260, 2], ["jar", 0.48, 280, 6], ["pot", 0.4, 300, 5, 1.2],
];
const toRoad = (v) => Math.abs((((v % BLOCK) + BLOCK) % BLOCK) - BLOCK / 2);
for (const [id, size, count, group, row] of LOOSE) {
  const { w, d } = shapes[id];
  for (let n = count / group, tries = n * 6; n > 0 && tries > 0; tries--) {
    const r = size * 7 + Math.min(size * 113, 100) * rng(), a = rng() * Math.PI * 2, turn = (Math.floor(rng() * 4) * Math.PI) / 2;
    let placed = false;
    for (let k = 0; k < group; k++) {
      const out = row ? (k - (group - 1) / 2) * 2 * w * row : Math.max(w, d) * 2.2 * Math.sqrt(k), dir = row ? turn : k * 2.4;
      const x = Math.sin(a) * r + Math.cos(dir) * out, z = Math.cos(a) * r - Math.sin(dir) * out, pad = size * 0.5;
      if (Math.min(toRoad(x), toRoad(z)) < 7 + pad) continue;
      if (taken.some(([bx, bz, hw, hd]) => Math.abs(x - bx) < hw + pad && Math.abs(z - bz) < hd + pad)) continue;
      put(id, x, z, row ? turn : rng() * Math.PI * 2);
      placed = true;
    }
    if (placed) n--;
  }
}

// ---------------------------------------------------------------- scene
const parts = [];
const CHUNKS = [[-4, 5], [0, 3], [4, 5]]; // center block and number of blocks
for (const [bx, nx] of CHUNKS) for (const [bz, nz] of CHUNKS) parts.push({ id: `streets_${bx + 4}_${bz + 4}`, part: `${NAME}Streets`, params: { nx, nz, alley: nx === 3 && nz === 3 }, at: [bx * BLOCK, 0, bz * BLOCK] });
const assets = {};
for (const [id, { k, at }] of Object.entries(shapes)) {
  assets[id] = { gen: `${NAME}${id[0].toUpperCase()}${id.slice(1)}`, params: {} };
  for (let from = 0; from < at.length; from += 1000) {
    const some = at.slice(from, from + 1000);
    const edits = Object.fromEntries(some.map(([x, z, yaw], i) => [i, { pos: [x, z].map((v) => +v.toFixed(3)), yaw: +((((yaw * 180) / Math.PI) % 360 + 360) % 360).toFixed(1), s: k }]));
    parts.push({ id: from ? `${id}_${from / 1000 + 1}` : id, part: "scatter", params: { asset: id, count: some.length, rMin: 0, rMax: 100, variants: SHAPES[id][1].length ? 8 : 1, avoidPlay: false, sink: 0 }, at: [0, 0, 0], edits });
  }
}
write(`${MAP}.scene.json`, JSON.stringify({
  format: 1, name: MAP, title: "GrowRoll City", units: "m", style: "toon-soft", profile: "bonkfire", seed: 1, parts, assets,
  palette: Object.fromEntries(Object.values(COLORS)),
  views: {
    hero: { pos: [75, 70, 110], look: [0, 0, 0], fov: 45 },
    alley: { pos: [-11, 4, 0.5], look: [4, 1.2, 3.5], fov: 60 },
    street: { pos: [32, 8, -45], look: [32, 3, 30], fov: 60 },
    city: { pos: [330, 190, 380], look: [0, 0, 0], fov: 45 },
  },
  notes: [{ text: "쇠똥구리, 도시를 굴리다: 슈퍼 앞 골목 → 큰길 → 아파트와 빌딩. 모든 물건이 게임에서 하나씩 공에 붙습니다." }],
}, null, 1) + "\n");
console.log(Object.entries(shapes).map(([id, s]) => `${id} ${s.at.length} (1/${s.k})`).join(", "), "| total", taken.length);
