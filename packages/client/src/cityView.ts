import * as THREE from "three";
import { CAMERA_BALL_SCREEN_FRACTION, CAMERA_FOV, CAMERA_HEIGHT_RATIO, START_RADIUS, cameraFollowOffset } from "@growroll/shared";
import { Backdrop } from "./cityBackdrop.js";
import { CityIcons } from "./cityIcons.js";
import { buildCityModel, buildStreets, createCityMaterial, type CityModel } from "./cityModels.js";
import { CITY_PROPS, type CityWorld, type Pickup } from "./cityWorld.js";

/**
 * Draws the city. The ball always has about the same size on screen (START_RADIUS).
 * Growing shrinks the world around it instead, so 4 cm and 60 m play the same.
 */

/** Newest attachments kept per kind; older ones are buried in the ball by then. */
const MAX_ATTACHED = 48;
/** Morning to night over one round: [share of the round, sky, sunlight, sun strength, ambient strength, night]. */
const DAY: [number, number, number, number, number, number][] = [
  [0, 0xbfe0f2, 0xffe2b8, 2.1, 1.5, 0],
  [0.25, 0xa9d8f5, 0xfff3dc, 2.3, 1.7, 0],
  [0.55, 0xa9d8f5, 0xfff3dc, 2.3, 1.7, 0],
  [0.72, 0xf5b184, 0xffb070, 2.1, 1.35, 0.4],
  [0.86, 0x33406e, 0x9fb4ff, 0.8, 0.65, 1],
  [1, 0x33406e, 0x9fb4ff, 0.8, 0.65, 1],
];
/** Fog end, in render units. Nothing is drawn past it. */
const VIEW_DISTANCE = 700;
/** Things look simpler from this many times their size. */
const FAR_AWAY = 14;
/** Camera height over its distance along the ground: normal, then ever steeper to look over walls. */
const TILTS = [CAMERA_HEIGHT_RATIO, 1.1, 2.2];
const FOLLOW = cameraFollowOffset(START_RADIUS, CAMERA_FOV, CAMERA_BALL_SCREEN_FRACTION, CAMERA_HEIGHT_RATIO);
const CAMERA_DISTANCE = Math.hypot(FOLLOW.dist, FOLLOW.height);
/** Angle of the camera above the ball: the usual one, the lowest (just over the ground) and the highest. */
const USUAL_ANGLE = Math.atan(CAMERA_HEIGHT_RATIO);
const LOWEST_ANGLE = -0.06;
const HIGHEST_ANGLE = 1.45;
/** Once the camera is down at the ground it can still turn up this far, toward the rooftops. */
const LOOK_OVER = 0.6;
/** How far the player can look down and up from the usual view, in radians. */
export const PITCH_RANGE: [number, number] = [USUAL_ANGLE - HIGHEST_ANGLE, USUAL_ANGLE - LOWEST_ANGLE + LOOK_OVER];
const PHONE =window.matchMedia("(pointer: coarse)").matches;
const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

/** Grass all around, and a material for the streets with paving that stays sharp at every ball size. */
function createGround() {
  const uniforms = { uTile: { value: 1 }, uBlend: { value: 0 } };
  const streets = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, depthWrite: false });
  streets.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vMeters;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMeters = (instanceMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vMeters;
        uniform float uTile, uBlend;
        float tiles(vec2 p, float size) {
          vec2 c = p / size;
          float fade = clamp(1.3 - 2.0 * max(fwidth(c.x), fwidth(c.y)), 0.0, 1.0);
          vec2 id = mod(floor(c), 64.0);
          float tint = fract(sin(dot(id, vec2(12.99, 78.23))) * 437.58) - 0.5;
          vec2 edge = abs(fract(c) - 0.5);
          float line = smoothstep(0.46, 0.49, max(edge.x, edge.y));
          return (tint * 0.16 - line * 0.14) * fade;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb *= 1.0 + mix(tiles(vMeters, uTile), tiles(vMeters, uTile * 2.0), uBlend);`,
      );
  };
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x95bd7b, roughness: 0.95, depthWrite: false }),
  );
  grass.renderOrder = -2;
  grass.receiveShadow = true;
  return { grass, streets, uniforms };
}

interface Kind {
  model: CityModel;
  near: THREE.InstancedMesh;
  /** Simpler copies for the distance. Map objects have none. */
  far: THREE.InstancedMesh | null;
  stuck: THREE.InstancedMesh;
  /** Where every item stands and its color, ready to copy. */
  matrices: Float32Array;
  colors: Float32Array;
  /** How many of this kind are on the ball, buried ones included. */
  taken: number;
}

export class CityView {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, VIEW_DISTANCE * 1.5);
  /** In real meters; its scale is the zoom. */
  readonly city = new THREE.Group();
  /** Ball position in render units. */
  readonly at = new THREE.Vector3(0, START_RADIUS, 0);
  readonly models: Map<string, CityModel>;
  readonly icons: CityIcons;
  readonly material: THREE.Material;
  zoom = 1;
  private beside = false;
  readonly ball = new THREE.Group();
  private attached = new THREE.Group();
  private core: THREE.Mesh;
  private sky = new THREE.Color();
  private ambient = new THREE.HemisphereLight(0xf4f8ff, 0xc9b79c);
  private sun = new THREE.DirectionalLight(0xfff3dc, 2.3);
  private ground = createGround();
  private backdrop = new Backdrop();
  private look = createCityMaterial();
  private kinds: Kind[];
  /** Smoothed ball radius in meters; the zoom follows it, so growth is felt before the world shrinks. */
  private viewRadius: number;
  private tilt = TILTS[0]!;
  private wantedTilt = TILTS[0]!;
  private nextLook = 0;
  private lastX = 0;
  private lastZ = 0;
  private time = 0;
  /** Swells for a moment when something sticks. */
  private squash = 0;
  private squashSpeed = 0;
  private pixelRatio = Math.min(window.devicePixelRatio, PHONE ? 1.5 : 2);
  private slow = 0;

  constructor(
    parent: HTMLElement,
    private world: CityWorld,
  ) {
    const { renderer, scene, city, ball, attached, sun } = this;
    renderer.setPixelRatio(this.pixelRatio);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    parent.appendChild(renderer.domElement);
    scene.background = this.sky;
    scene.fog = new THREE.Fog(this.sky, 60, VIEW_DISTANCE);
    window.addEventListener("resize", () => this.resize());
    this.resize();

    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(PHONE ? 1024 : 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
    scene.add(this.ambient, sun, sun.target, this.backdrop.mesh, this.ground.grass, city, ball);
    for (const mesh of buildStreets(this.ground.streets)) {
      mesh.renderOrder = -1;
      city.add(mesh);
    }
    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 }),
    );
    this.core.castShadow = true;
    ball.add(this.core, attached);

    this.material = this.look.material;
    this.viewRadius = world.radius;
    this.kinds = CITY_PROPS.map((prop, p) => this.createKind(prop.id, p));
    this.models = new Map(this.kinds.map((k, i) => [CITY_PROPS[i]!.id, k.model]));
    this.icons = new CityIcons(renderer, this.material, this.models);
  }

  private createKind(id: string, p: number): Kind {
    const model = buildCityModel(id);
    const items = this.world.items[p]!;
    const make = (geometry: THREE.BufferGeometry, count: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, this.material, Math.max(1, count));
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, model.tint(0));
      mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      return mesh;
    };
    const near = make(model.geometry, items.length);
    const far = model.far === model.geometry ? null : make(model.far, items.length);
    const stuck = make(model.geometry, MAX_ATTACHED);
    near.receiveShadow = stuck.castShadow = true;
    this.city.add(near);
    if (far) this.city.add(far);
    this.attached.add(stuck);

    const matrices = new Float32Array(items.length * 16);
    const colors = new Float32Array(items.length * 3);
    const m = new THREE.Matrix4();
    items.forEach((it, i) => {
      m.makeRotationY(it.yaw).setPosition(it.x, 0, it.z).toArray(matrices, i * 16);
      model.tint(it.paint).toArray(colors, i * 3);
    });
    return { model, near, far, stuck, matrices, colors, taken: 0 };
  }

  /** Shows the ball beside the menu instead of behind it. */
  set aside(value: boolean) {
    this.beside = value;
    this.resize();
  }

  private resize(): void {
    const { innerWidth: w, innerHeight: h } = window;
    if (this.beside) this.camera.setViewOffset(w, h, w > 640 ? -w * 0.17 : 0, w > 640 ? 0 : h * 0.17, w, h);
    else this.camera.clearViewOffset();
    this.camera.aspect = w / h;
    // Upright phones would otherwise see only a narrow strip.
    this.camera.fov = w < h ? 76 : CAMERA_FOV;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /** How many of a kind are on the ball. */
  taken(prop: number): number {
    return this.kinds[prop]!.taken;
  }

  /** New round: clean ball. */
  reset(): void {
    this.viewRadius = this.world.radius;
    this.lastX = this.world.x;
    this.lastZ = this.world.z;
    this.ball.quaternion.identity();
    for (const k of this.kinds) k.taken = k.stuck.count = 0;
  }

  /** Where a direction from the ball is on screen, in render units. */
  pointAt(dir: [number, number, number]): THREE.Vector3 {
    return new THREE.Vector3(this.at.x + dir[0] * this.zoom, START_RADIUS * 0.7, this.at.z + dir[2] * this.zoom);
  }

  attach({ prop, index, dir }: Pickup): void {
    const k = this.kinds[prop]!;
    const { h, w, d, size } = CITY_PROPS[prop]!;
    const { radius } = this.world;
    const quat = this.ball.quaternion.clone().invert();

    // Tall things lie along the surface, the rest stand on it.
    const out = new THREE.Vector3(...dir).normalize().applyQuaternion(quat);
    const axis = out.clone();
    const tall = h > Math.max(w, d) * 1.8;
    if (tall) axis.cross(new THREE.Vector3().randomDirection()).addScaledVector(out, 0.35).normalize();
    quat.setFromUnitVectors(UP, axis);
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * Math.PI * 2));
    const base = out.multiplyScalar(radius * 0.88).addScaledVector(axis, tall ? -h / 2 : 0);
    const slot = k.taken % MAX_ATTACHED;
    k.stuck.setMatrixAt(slot, new THREE.Matrix4().compose(base, quat, ONE));
    k.stuck.setColorAt(slot, k.model.tint(this.world.items[prop]![index]!.paint));
    k.stuck.instanceMatrix.needsUpdate = true;
    k.stuck.instanceColor!.needsUpdate = true;
    k.taken++;
    k.stuck.count = Math.min(MAX_ATTACHED, k.taken);
    this.squashSpeed = Math.max(this.squashSpeed, Math.min(1.6, (size / radius) * 0.9));
  }

  private setDaylight(t: number): void {
    const i = Math.max(1, DAY.findIndex((d) => d[0] >= t));
    const a = DAY[i - 1]!;
    const b = DAY[i]!;
    const k = (t - a[0]) / (b[0] - a[0]);
    const mix = (c: THREE.Color, from: number, to: number) => c.set(from).lerp(new THREE.Color(to), k);
    mix(this.sky, a[1], b[1]);
    this.scene.fog!.color.copy(this.sky);
    mix(this.sun.color, a[2], b[2]);
    this.sun.intensity = a[3] + (b[3] - a[3]) * k;
    this.ambient.intensity = a[4] + (b[4] - a[4]) * k;
    this.look.night.value = a[5] + (b[5] - a[5]) * k;
  }

  /** Copies the items the camera can see into the instanced meshes. */
  private showItems(): void {
    const { world, city, camera, zoom, time } = this;
    const camX = (camera.position.x - city.position.x) / zoom;
    const camZ = (camera.position.z - city.position.z) / zoom;
    const camY = camera.position.y / zoom;
    const f = camera.getWorldDirection(new THREE.Vector3());
    const flat = Math.hypot(f.x, f.z) || 1e-6;
    const fx = f.x / flat;
    const fz = f.z / flat;
    const wide = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * (this.beside ? 1.4 : 1);

    this.kinds.forEach((k, i) => {
      const p = CITY_PROPS[i]!;
      const hidden = world.isTiny(i);
      k.near.visible = k.stuck.visible = !hidden;
      if (k.far) k.far.visible = !hidden;
      if (hidden) return;
      k.near.material = p.size > world.radius * 2 ? this.look.wall : this.material;
      k.near.castShadow = p.size < world.radius * 12;

      const reach = Math.min(VIEW_DISTANCE / zoom, p.size * 120);
      // Room for the object itself and for its shadow.
      const pad = Math.hypot(p.w, p.d) / 2 + p.h;
      const simple = k.far ? p.size * FAR_AWAY : Infinity;
      const items = world.items[i]!;
      let near = 0;
      let far = 0;
      for (let n = 0; n < items.length; n++) {
        const it = items[n]!;
        if (!it.alive) continue;
        const dx = it.x - camX;
        const dz = it.z - camZ;
        const distance = Math.hypot(dx, dz);
        if (distance > reach + pad) continue;
        const depth = (dx * fx + dz * fz) * flat - camY * f.y;
        if (depth < -pad || Math.abs(dx * fz - dz * fx) > Math.max(0, depth) * wide + pad * 1.5) continue;

        const mesh = distance > simple ? k.far! : k.near;
        const slot = mesh === k.near ? near++ : far++;
        const out = mesh.instanceMatrix.array as Float32Array;
        const tint = mesh.instanceColor!.array as Float32Array;
        const o = slot * 16;
        for (let a = 0; a < 16; a++) out[o + a] = k.matrices[n * 16 + a]!;
        for (let a = 0; a < 3; a++) tint[slot * 3 + a] = k.colors[n * 3 + a]!;
        if (!p.moves) continue;
        if (p.moves === "hop") {
          const scared = p.size <= world.radius * 2 && Math.hypot(it.x - world.x, it.z - world.z) < world.radius * 7;
          out[o + 13] = scared ? Math.abs(Math.sin(time * 13 + n)) * p.h * 0.5 : Math.max(0, Math.sin(time * 2.2 + n * 1.7) - 0.9) * p.h * 2.5;
        } else {
          // Leans the upright axis.
          const lean = p.moves === "dance" ? 0.34 : 0.025;
          const speed = p.moves === "dance" ? 3.4 : 1.1;
          out[o + 4] = Math.sin(time * speed + n) * lean;
          out[o + 6] = Math.sin(time * speed * 0.73 + n * 2) * lean * 0.7;
          if (p.moves === "dance") out[o + 5] = 0.92 + Math.sin(time * speed * 2 + n) * 0.1;
        }
      }
      for (const [mesh, count] of [[k.near, near], [k.far, far]] as const) {
        if (!mesh) continue;
        mesh.count = count;
        // An empty range would mean "all of it".
        if (!count) continue;
        for (const a of [mesh.instanceMatrix, mesh.instanceColor!]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, count * a.itemSize);
          a.needsUpdate = true;
        }
      }
    });
  }

  /** Looks over walls that stand between the camera and the ball. */
  private chooseTilt(yaw: number): void {
    const { world, zoom } = this;
    const clear = TILTS.find((tilt) => {
      const along = CAMERA_DISTANCE / Math.hypot(1, tilt) / zoom;
      for (let s = 0.3; s <= 1; s += 0.14) {
        if (world.covers(world.x - Math.sin(yaw) * along * s, world.radius + along * tilt * s, world.z - Math.cos(yaw) * along * s)) return false;
      }
      return true;
    });
    this.wantedTilt = clear ?? TILTS[1]!;
  }

  /** `progress` is how much of the round is over, `pitch` how far the player looks up from the usual view. */
  update(dt: number, yaw: number, progress: number, pitch = 0): void {
    const { world, ball, at, city, ground, camera } = this;
    this.time += dt;
    this.look.time.value = this.time;
    const dx = world.x - this.lastX;
    const dz = world.z - this.lastZ;
    this.lastX = world.x;
    this.lastZ = world.z;
    const moved = Math.hypot(dx, dz);
    if (moved > 0) {
      const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz / moved, 0, -dx / moved), moved / world.radius);
      ball.quaternion.premultiply(roll).normalize();
    }

    this.viewRadius += (world.radius - this.viewRadius) * (1 - Math.exp(-dt * 2));
    const zoom = (this.zoom = START_RADIUS / this.viewRadius);
    const shown = world.radius * zoom;
    at.set(at.x + dx * zoom, shown, at.z + dz * zoom);
    this.squashSpeed -= (this.squash * 400 + this.squashSpeed * 14) * dt;
    this.squash = Math.min(0.1, this.squash + this.squashSpeed * dt);
    ball.position.copy(at);
    ball.scale.setScalar(1 + this.squash);
    // Blinks after being moved out of a tight spot.
    ball.visible = world.blink <= 0 || Math.floor(world.blink * 10) % 2 === 0;
    this.core.scale.setScalar(shown * 0.92);
    this.attached.scale.setScalar(zoom);
    city.scale.setScalar(zoom);
    city.position.set(at.x - world.x * zoom, 0, at.z - world.z * zoom);
    ground.grass.position.set(at.x, 0, at.z);
    const octave = Math.log2(this.viewRadius * 2.5);
    ground.uniforms.uTile.value = 2 ** Math.floor(octave);
    ground.uniforms.uBlend.value = octave - Math.floor(octave);

    this.setDaylight(progress);
    this.backdrop.update(at, this.sky, this.look.night.value);
    this.sun.position.set(at.x + 14, 30, at.z + 10);
    this.sun.target.position.copy(at);

    if (this.time > this.nextLook) {
      this.nextLook = this.time + 0.15;
      // Looking up on purpose: do not lift the camera over walls, they dissolve in front of the ball anyway.
      if (pitch > 0.05) this.wantedTilt = TILTS[0]!;
      else this.chooseTilt(yaw);
    }
    this.tilt += (this.wantedTilt - this.tilt) * (1 - Math.exp(-dt * 3.5));
    const wanted = Math.min(HIGHEST_ANGLE, Math.atan(this.tilt) - pitch);
    const angle = Math.max(LOWEST_ANGLE, wanted);
    const along = CAMERA_DISTANCE * Math.cos(angle);
    camera.position.set(at.x - Math.sin(yaw) * along, at.y + CAMERA_DISTANCE * Math.sin(angle), at.z - Math.cos(yaw) * along);
    camera.lookAt(at);
    // The camera cannot go into the ground, so from there on only the view turns up.
    camera.rotateX(angle - wanted);
    this.look.focus.value = CAMERA_DISTANCE;
  }

  render(frameMs: number): void {
    this.camera.updateMatrixWorld();
    this.showItems();
    this.renderer.render(this.scene, this.camera);

    // Slow device: fewer pixels, then no shadows.
    this.slow = frameMs > 26 && frameMs < 250 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 80) return;
    this.slow = 0;
    if (this.pixelRatio > 0.8) {
      this.pixelRatio = Math.max(0.75, this.pixelRatio * 0.75);
      this.renderer.setPixelRatio(this.pixelRatio);
    } else if (this.sun.castShadow) {
      this.sun.castShadow = false;
    }
  }
}
