import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { START_RADIUS } from "@growroll/shared";

/** Built by docs/models/build-beetle.mjs. Faces +Z, stands on y = 0, pushes a ball behind it (-Z). */
const MODEL_URL = "/models/dung_beetle.glb";
/** Highest points near the ball in the Push pose, in model units: [height, distance behind the origin]. */
const CONTACTS = [
  [0.2, 0.206], // hind feet
  [0.25, 0.165], // back of the shell
] as const;
const HIND_FOOT = new THREE.Vector3(0, 0.048, 0);
const MAX_STEP_RATE = 4;

let model: Promise<GLTF> | null = null;

const start = new THREE.Vector3();
const toTip = new THREE.Vector3();
const toTarget = new THREE.Vector3();
const parentQuat = new THREE.Quaternion();
const turn = new THREE.Quaternion();

/** The dung beetle that runs behind a ball and pushes it. */
export class Beetle {
  private root = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private push!: THREE.AnimationAction;
  private idle!: THREE.AnimationAction;
  private hindLegs: THREE.Object3D[][] = [];
  private lastBall: THREE.Vector3 | null = null;
  private velocity = new THREE.Vector3();
  private pushing = 0;
  private radius = START_RADIUS;

  /** `heading` is the direction the ball will roll first (radians around Y). */
  constructor(
    private scene: THREE.Scene,
    private heading = 0,
  ) {
    scene.add(this.root);
    // The game stays playable without the beetle.
    this.load().catch((err) => console.warn("[beetle] not loaded", err));
  }

  private async load(): Promise<void> {
    const gltf = await (model ??= new GLTFLoader().loadAsync(MODEL_URL));
    const body = clone(gltf.scene);
    body.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true;
      o.frustumCulled = false;
    });
    this.root.add(body);
    this.hindLegs = ["L", "R"].map((side) =>
      [3, 2, 1].map((k) => body.getObjectByName(`Leg${side}3_${k}`)!),
    );
    this.mixer = new THREE.AnimationMixer(body);
    const action = (name: string) =>
      this.mixer!.clipAction(THREE.AnimationClip.findByName(gltf.animations, name)!).play();
    this.push = action("Push");
    this.idle = action("Idle");
  }

  /** `clumpRadius` covers the ball and what is stuck to it. */
  update(dt: number, ball: THREE.Vector3, clumpRadius: number, scale: number): void {
    if (!this.mixer || dt <= 0) return;

    const radius = (this.radius += (clumpRadius - this.radius) * (1 - Math.exp(-dt * 6)));
    this.root.scale.setScalar(scale);

    this.lastBall ??= ball.clone();
    toTarget.subVectors(ball, this.lastBall).setY(0);
    // A long jump is a respawn, not a roll.
    if (toTarget.length() < 3) this.velocity.lerp(toTarget.divideScalar(dt), 1 - Math.exp(-dt * 15));
    this.lastBall.copy(ball);

    const speed = this.velocity.length();
    const moving = speed > 0.8;
    if (moving) {
      const diff = Math.atan2(this.velocity.x, this.velocity.z) - this.heading;
      this.heading += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 9));
    }
    this.pushing += ((moving ? 1 : 0) - this.pushing) * (1 - Math.exp(-dt * 10));

    // Stand as close as the ball's curve allows.
    const centerY = Math.min(ball.y, radius);
    let distance = 0;
    for (const [height, behind] of CONTACTS) {
      const dy = centerY - height * scale;
      distance = Math.max(distance, Math.sqrt(Math.max(0, radius * radius - dy * dy)) + behind * scale);
    }
    this.root.position.set(
      ball.x - Math.sin(this.heading) * distance,
      0,
      ball.z - Math.cos(this.heading) * distance,
    );
    this.root.rotation.y = this.heading + Math.PI;

    this.push.setEffectiveWeight(this.pushing);
    this.idle.setEffectiveWeight(1 - this.pushing);
    this.push.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 2, 1, MAX_STEP_RATE));
    this.mixer.update(dt);

    if (this.pushing > 0.01) {
      this.root.updateMatrixWorld(true);
      for (const leg of this.hindLegs) this.reachBall(leg, ball, radius);
    }
  }

  /** Bends a hind leg (foot first) until its tip rests on the ball. */
  private reachBall(leg: THREE.Object3D[], ball: THREE.Vector3, radius: number): void {
    const foot = leg[0]!;
    const tip = foot.localToWorld(HIND_FOOT.clone());
    const target = tip.clone().sub(ball).setLength(radius).add(ball);
    target.lerpVectors(tip, target, this.pushing);
    for (let i = 0; i < 4; i++) {
      for (const joint of leg) {
        joint.getWorldPosition(start);
        foot.localToWorld(tip.copy(HIND_FOOT));
        toTip.subVectors(tip, start).normalize();
        toTarget.subVectors(target, start).normalize();
        joint.parent!.getWorldQuaternion(parentQuat);
        turn.setFromUnitVectors(toTip, toTarget);
        // World-space turn, expressed in the parent's space.
        turn.premultiply(parentQuat.clone().invert()).multiply(parentQuat);
        joint.quaternion.premultiply(turn);
        joint.updateMatrixWorld(true);
      }
    }
  }

  get visible(): boolean {
    return this.root.visible;
  }

  set visible(value: boolean) {
    this.root.visible = value;
  }

  dispose(): void {
    this.scene.remove(this.root);
  }
}
