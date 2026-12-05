import * as THREE from "three";
import {
  BLUE, CREAM, DARK, GREEN, RED, WHITE, YELLOW,
  blob, both, box, cone, details, dot, label, lid, plate, printedBall, tube, turned, type Part,
} from "./cityShapes.js";

/** Small things lying around the alley, in meters, standing on y = 0 and facing +Z. */

const fish = (): THREE.Shape => {
  const s = new THREE.Shape();
  s.moveTo(0.03, 0.034);
  s.bezierCurveTo(0.01, -0.002, -0.075, -0.004, -0.08, 0.044);
  s.bezierCurveTo(-0.075, 0.098, 0.01, 0.098, 0.03, 0.062);
  s.lineTo(0.074, 0.09);
  s.quadraticCurveTo(0.056, 0.048, 0.074, 0.006);
  s.closePath();
  return s;
};
const footprint = (): THREE.Shape => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.14);
  s.bezierCurveTo(0.05, -0.14, 0.045, -0.05, 0.04, -0.01);
  s.bezierCurveTo(0.045, 0.05, 0.07, 0.14, 0, 0.14);
  s.bezierCurveTo(-0.07, 0.14, -0.045, 0.05, -0.04, -0.01);
  s.bezierCurveTo(-0.045, -0.05, -0.05, -0.14, 0, -0.14);
  return s;
};
/** Half a tube over the foot. */
const strap = (color: number, r: number, length: number, z: number): Part => {
  const g = tube(color, r, r, length, 0, -length / 2);
  const p = g.attributes.position!;
  // The lower half of the tube is hidden by the sole.
  g.rotateX(Math.PI / 2).scale(1, 0.86, 1);
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(0, p.getY(i)));
  return g.translate(0, 0.014, z);
};

export const POCKET_MODELS: Record<string, () => Part[]> = {
  coin: () => [tube(YELLOW, 0.012, 0.012, 0.003, 0, 0, 0, 14), lid("coin", 0.0118, 0.0031)],
  cap: () => [
    tube(WHITE, 0.0125, 0.016, 0.008, 0, 0, 0, 14),
    lid("cap", 0.0122, 0.0082),
    ...details(() => Array.from({ length: 10 }, (_, i) => dot(WHITE, 0.0032, 0.003, 0.0032, Math.sin(i * 0.628) * 0.0155, 0.003, Math.cos(i * 0.628) * 0.0155))),
  ],
  candy: () => [
    blob(WHITE, 0.0125, 0.012, 0.012, 0, 0.012),
    ...both((s) => cone(WHITE, 0.011, 0.016, s * 0.018, 0.012, 0, 0, (s * Math.PI) / 2)),
    ...details(() => [-1, 0, 1].map((k) => tube(CREAM, 0.0128 - Math.abs(k) * 0.003, 0.0128 - Math.abs(k) * 0.003, 0.0024, 0, -0.0012).rotateZ(Math.PI / 2).translate(k * 0.0075, 0.012, 0))),
  ],
  battery: () => [label("battery", 0.0125, 0.0125, 0.05, 0), tube(0xd5dae0, 0.0125, 0.0125, 0.0005, 0, 0.05, 0, 16), tube(0xd5dae0, 0.0045, 0.0045, 0.004, 0, 0.05)],
  yogurt: () => [
    turned(0xf7d7a8, [[0, 0], [0.018, 0], [0.021, 0.004], [0.021, 0.034], [0.0155, 0.04], [0.0155, 0.045], [0.0195, 0.051], [0.0195, 0.06], [0.015, 0.066], [0.015, 0.069]], 16),
    label("yogurt", 0.0214, 0.0214, 0.027, 0.005),
    tube(RED, 0.0172, 0.0172, 0.004, 0, 0.068),
  ],
  tangerine: () => [
    blob(0xff8f1f, 0.033, 0.027, 0.033, 0, 0.027),
    dot(0x3f7d3a, 0.006, 0.004, 0.006, 0, 0.054),
    blob(0x57a64b, 0.015, 0.002, 0.008, 0.015, 0.056),
  ],
  baseball: () => [printedBall("baseball", 0.037)],
  can: () => [
    turned(WHITE, [[0, 0], [0.026, 0], [0.033, 0.008], [0.033, 0.102], [0.027, 0.112]], 16),
    label("can", 0.0335, 0.0335, 0.066, 0.022),
    tube(0xd5dae0, 0.0275, 0.0275, 0.003, 0, 0.111),
    ...details(() => [box(0x9aa2ac, 0.012, 0.002, 0.022, 0, 0.114, 0.004)]),
  ],
  ramen: () => [
    tube(CREAM, 0.052, 0.038, 0.1, 0, 0, 0, 16),
    label("ramen", 0.051, 0.0415, 0.07, 0.016, 16),
    tube(CREAM, 0.055, 0.055, 0.006, 0, 0.096, 0, 16),
    lid("noodles", 0.047, 0.1025, 16),
  ],
  bungeo: () => [plate(fish(), 0.05, "bungeo")],
  duck: () => [
    blob(0xffd02e, 0.05, 0.038, 0.06, 0, 0.037),
    cone(0xffd02e, 0.026, 0.05, 0, 0.062, -0.052, -0.7),
    blob(0xffd02e, 0.036, 0.035, 0.035, 0, 0.1, 0.028),
    blob(0xff7a1f, 0.018, 0.007, 0.02, 0, 0.094, 0.064),
    ...both((s) => blob(0xf5b914, 0.01, 0.022, 0.034, s * 0.048, 0.044, -0.006)),
    ...both((s) => dot(DARK, 0.006, 0.008, 0.005, s * 0.016, 0.11, 0.058)),
  ],
  cider: () => [
    turned(0x2f9a4e, [[0, 0], [0.032, 0], [0.034, 0.006], [0.034, 0.12], [0.014, 0.165], [0.0125, 0.21]], 16),
    label("cider", 0.0345, 0.0345, 0.062, 0.03),
    tube(0xe9edf0, 0.0155, 0.0155, 0.012, 0, 0.207),
  ],
  soccer: () => [printedBall("soccer", 0.11)],
  slipper: () => [
    plate(footprint(), 0.024, DARK).rotateX(-Math.PI / 2).translate(0, 0.012, 0),
    strap(WHITE, 0.056, 0.1, 0.045),
    strap(DARK, 0.05, 0.102, 0.045),
    ...[-1, 0, 1].map((i) => strap(0xfafafa, 0.0575, 0.013, 0.045 + i * 0.027)),
  ],
  noodlepot: () => [
    turned(0xf0b92e, [[0, 0], [0.1, 0], [0.115, 0.015], [0.115, 0.095], [0.124, 0.1]], 18),
    lid("noodles", 0.114, 0.085, 18),
    ...both((s) => box(0xd99b1c, 0.04, 0.012, 0.06, s * 0.13, 0.068)),
    ...both((s) => box(0xb5563f, 0.006, 0.006, 0.24, 0.03 + s * 0.008, 0.102, 0.04)),
  ],
  watermelon: () => [printedBall("watermelon", 0.14), ...details(() => [tube(0x6d8a3a, 0.005, 0.009, 0.03, 0, 0.276, 0, 6)])],
  pigeon: () => [
    blob(0x9aa5b8, 0.075, 0.07, 0.125, 0, 0.135),
    blob(0x3f9a86, 0.046, 0.055, 0.046, 0, 0.2, 0.085),
    blob(0x66718a, 0.045, 0.043, 0.048, 0, 0.255, 0.1),
    cone(0xf2a03a, 0.014, 0.045, 0, 0.25, 0.162, Math.PI / 2),
    box(0x566079, 0.085, 0.014, 0.12, 0, 0.135, -0.15),
    ...both((s) => blob(0x7c879d, 0.018, 0.05, 0.1, s * 0.068, 0.145, -0.02)),
    ...details(() => [-0.03, -0.065].flatMap((z) => both((s) => box(0x2f3545, 0.008, 0.055, 0.016, s * 0.084, 0.115, z)))),
    ...both((s) => dot(0xff8a2a, 0.012, 0.014, 0.012, s * 0.039, 0.265, 0.118)),
    ...details(() => both((s) => dot(DARK, 0.006, 0.008, 0.007, s * 0.047, 0.265, 0.122))),
    ...both((s) => tube(0xe8775a, 0.007, 0.007, 0.08, s * 0.032, 0, 0.01, 5)),
    ...details(() => both((s) => box(0xe8775a, 0.035, 0.008, 0.05, s * 0.032, 0, 0.025))),
  ],
};

export const POCKET_TINTS: Record<string, number[]> = {
  cap: [RED, BLUE, GREEN],
  candy: [0xff7aa8, 0xffc23d, 0x6fd0b0, 0xb58cf0],
  can: [RED, BLUE, GREEN, 0xf2a81d],
  slipper: [0x2f5fa8, 0x2b2d35, 0xb03a32],
};
