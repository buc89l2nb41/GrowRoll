import * as THREE from "three";
import { BLANK_UV, PRINTED, printPicture, signBoard, type PictureName } from "./cityArt.js";

/** Building blocks for things in the city. Parts painted WHITE take the color of the object. */
export const WHITE = 0xffffff;
export const CREAM = 0xfff4dc;
export const DARK = 0x2b2d35;
export const RED = 0xe5483d;
export const BLUE = 0x3f8fd6;
export const GREEN = 0x58b45a;
export const YELLOW = 0xf2b632;

/** What a part does at night: nothing, glow in its own color, or light up like a window (2 in the map file). */
export const GLOW_OFF = 0;
export const GLOW_SELF = 1;

export type Part = THREE.BufferGeometry;

/** False while building the simple shape that is shown far away. */
let fine = true;
export function simplified<T>(build: () => T): T {
  fine = false;
  try {
    return build();
  } finally {
    fine = true;
  }
}
/** Multiples of four line up with each other, so labels never sink into what they are stuck on. */
const sides = (n: number) => (fine ? n : n > 8 ? 8 : 4);

export function paint(g: Part, color: THREE.ColorRepresentation, glow = GLOW_OFF, keepUv = false): Part {
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  if (!keepUv) {
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) uv.set(BLANK_UV, i * 2);
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  return g;
}

const print = (g: Part, picture: PictureName, color = PRINTED): Part => paint(printPicture(g, picture), color, GLOW_OFF, true);

/** Lettered board facing +Z (turned by `ry`), centered at (x, y, z). */
export const sign = (text: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, ry = 0): Part =>
  paint(signBoard(text, bg, fg, w, h).rotateY(ry).translate(x, y, z), PRINTED, GLOW_SELF, true);

/** `y` is the bottom. */
export const box = (color: number, w: number, h: number, d: number, x = 0, y = 0, z = 0): Part =>
  paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);
/** `y` is the bottom. */
export const tube = (color: number, top: number, bottom: number, h: number, x = 0, y = 0, z = 0, n = 12): Part =>
  paint(new THREE.CylinderGeometry(top, bottom, h, sides(n)).translate(x, y + h / 2, z), color);
/** A printed band around the Y axis. `y` is the bottom. */
export const label = (picture: PictureName, top: number, bottom: number, h: number, y = 0, n = 16): Part =>
  print(new THREE.CylinderGeometry(top, bottom, h, sides(n), 1, true).rotateY(-Math.PI / 2).translate(0, y + h / 2, 0), picture);
/** Round shape from its outline, [radius, height] from the bottom up. */
export const turned = (color: number, outline: [number, number][], n = 12): Part =>
  paint(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), sides(n)), color);
/** `y` is the center. */
export const blob = (color: number, rx: number, ry: number, rz: number, x = 0, y = 0, z = 0): Part =>
  paint(new THREE.SphereGeometry(1, sides(12), fine ? 8 : 4).scale(rx, ry, rz).translate(x, y, z), color);
export const printedBall = (picture: PictureName, r: number): Part =>
  print(new THREE.SphereGeometry(r, sides(16), fine ? 10 : 5).translate(0, r, 0), picture);
/** Small detail (eyes, flowers): a few faces are enough. */
export const dot = (color: number, rx: number, ry: number, rz: number, x = 0, y = 0, z = 0): Part =>
  paint(new THREE.IcosahedronGeometry(1, 0).scale(rx, ry, rz).translate(x, y, z), color);
export const cone = (color: number, r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0): Part =>
  paint(new THREE.ConeGeometry(r, h, sides(8)).rotateX(rx).rotateZ(rz).translate(x, y, z), color);
/** Printed round top facing up. */
export const lid = (picture: PictureName, r: number, y: number, n = 14, color = PRINTED): Part =>
  print(new THREE.CircleGeometry(r, sides(n)).rotateX(-Math.PI / 2).translate(0, y, 0), picture, color);
/** Flat shape with thickness, standing up and facing +Z. The picture covers it from edge to edge. */
export function plate(shape: THREE.Shape, depth: number, look: PictureName | number): Part {
  const bevel = depth * 0.22;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    curveSegments: fine ? 7 : 3,
    bevelEnabled: fine,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  }).translate(0, 0, bevel - depth / 2);
  if (typeof look === "number") return paint(g, look);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const p = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y));
  }
  return print(g, look);
}
export const both = (make: (side: number) => Part): Part[] => [make(1), make(-1)];
/** Small parts that nobody sees from far away. */
export const details = (make: () => Part[]): Part[] => (fine ? make() : []);
