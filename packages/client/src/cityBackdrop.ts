import * as THREE from "three";

const W = 2048;
const H = 256;
const RADIUS = 560;

/** Hills and clouds on the horizon, always equally far away. */
export class Backdrop {
  readonly mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#ffffff";
    for (const [x, y, size] of [[210, 70, 1], [640, 112, 0.7], [1010, 54, 1.2], [1430, 100, 0.8], [1800, 66, 1]] as const) {
      for (const [dx, dy, r] of [[-46, 6, 20], [-16, -8, 30], [20, -4, 25], [50, 7, 17]] as const) {
        c.beginPath();
        c.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2);
        c.fill();
      }
      c.fillRect(x - 50 * size, y + 4 * size, 100 * size, 20 * size);
    }
    // Whole waves only, so the ends meet.
    const hills = (color: string, height: number, swing: number, waves: [number, number]) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const a = (x / W) * Math.PI * 2;
        c.lineTo(x, H - height - Math.sin(a * waves[0]) * swing - Math.sin(a * waves[1] + 2) * swing * 0.6);
      }
      c.lineTo(W, H);
      c.fill();
    };
    hills("#a9cbd0", 74, 22, [3, 7]);
    hills("#8dbb9f", 46, 13, [5, 11]);

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = 2;
    const height = (Math.PI * RADIUS * H) / W;
    this.mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(RADIUS, RADIUS, height, 48, 1, true).translate(0, height / 2 - 10, 0),
      new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, toneMapped: false }),
    );
    // Right after the sky, behind everything else.
    this.mesh.renderOrder = -3;
    this.mesh.frustumCulled = false;
  }

  update(center: THREE.Vector3, sky: THREE.Color, night: number): void {
    this.mesh.position.set(center.x, 0, center.z);
    this.mesh.material.color.set(0xffffff).lerp(sky, 0.2 + night * 0.62);
  }
}
