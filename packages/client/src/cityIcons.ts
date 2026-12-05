import * as THREE from "three";
import type { CityModel } from "./cityModels.js";

const SIZE = 144;

/**
 * Portraits of the things in the city, drawn with the game's own renderer the
 * first time each is asked for. The next game frame paints over the corner used.
 */
export class CityIcons {
  private done = new Map<string, string>();
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);

  constructor(
    private renderer: THREE.WebGLRenderer,
    private material: THREE.Material,
    private models: Map<string, CityModel>,
  ) {
    const sun = new THREE.DirectionalLight(0xfff3dc, 2.4);
    sun.position.set(2, 4, 3);
    this.scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xd9cbb4, 1.9));
  }

  /** Image URL of a thing. */
  get(id: string): string {
    const old = this.done.get(id);
    if (old) return old;
    const model = this.models.get(id)!;
    const mesh = new THREE.InstancedMesh(model.geometry, this.material, 1);
    mesh.setColorAt(0, model.tint(0));
    model.geometry.computeBoundingBox();
    const box = model.geometry.boundingBox!;
    const center = box.getCenter(new THREE.Vector3());
    // Long things (cars, buses) are seen from the side, the rest from the front.
    const span = box.getSize(new THREE.Vector3());
    const turn = span.z > span.x * 1.4 ? -0.95 : -0.5;
    const fit = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z));
    const view = new THREE.Matrix4().makeRotationX(0.42).multiply(fit);
    const seen = new THREE.Box3();
    const p = model.geometry.attributes.position!;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) seen.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(view));
    const size = seen.getSize(v);
    const scale = 1.86 / Math.max(size.x, size.y);
    const middle = seen.getCenter(new THREE.Vector3()).multiplyScalar(-scale);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(middle.x, middle.y, -5).scale(v.setScalar(scale)).multiply(view));
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    const r = this.renderer;
    const out = document.createElement("canvas");
    out.width = out.height = SIZE;
    const px = SIZE / r.getPixelRatio();
    const tone = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setScissorTest(true);
    r.setViewport(0, 0, px, px);
    r.setScissor(0, 0, px, px);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.scene, this.camera);
    out.getContext("2d")!.drawImage(r.domElement, 0, r.domElement.height - SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
    r.setScissorTest(false);
    const full = r.getSize(new THREE.Vector2());
    r.setViewport(0, 0, full.x, full.y);
    r.toneMapping = tone;
    this.scene.remove(mesh);
    mesh.dispose();

    const url = out.toDataURL();
    this.done.set(id, url);
    return url;
  }
}
