import * as THREE from "three";
import { CITY_ROOM, START_RADIUS, type PlayerState, type RoundEndMessage } from "@growroll/shared";
import { Beetle } from "./beetle.js";
import type { CityView } from "./cityView.js";
import { CITY_PROPS, type CityWorld } from "./cityWorld.js";
import { Net } from "./net.js";

/** Things shown on another player's ball: kinds and pieces of each. */
const SHELL_KINDS = 5;
const SHELL_PIECES = 9;
/** Balls this many times bigger or smaller do not touch each other. */
const TOUCH_RATIO = 4;
/** How much bigger a ball must be to ram another. */
const RAM_RATIO = 1.15;
const SAFE_MS = 3000;
const UP = new THREE.Vector3(0, 1, 0);

/** Another player's ball. What is stuck to it is made up from its size. */
class Rival {
  private group = new THREE.Group();
  private core: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private shell = new THREE.Group();
  private shellRadius = 0;
  private beetle: Beetle;
  private tag = document.createElement("div");
  x: number;
  z: number;
  radius: number;

  constructor(
    private view: CityView,
    public state: PlayerState,
  ) {
    [this.x, , this.z] = state.pos;
    this.radius = state.radius;
    let hash = 0;
    for (const c of state.id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 24, 16),
      new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((hash % 360) / 360, 0.6, 0.5), roughness: 0.8 }),
    );
    this.core.castShadow = true;
    this.group.add(this.core, this.shell);
    view.city.add(this.group);
    this.beetle = new Beetle(view.scene);
    this.tag.className = "rival";
    document.getElementById("rivals")!.appendChild(this.tag);
  }

  /** Dresses the ball in things of the right size. */
  private dress(): void {
    this.shellRadius = this.radius;
    this.clearShell();
    const fitting = CITY_PROPS.filter((p) => p.size < this.radius * 1.7 && p.size > this.radius * 0.3).slice(-SHELL_KINDS);
    const quat = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const matrix = new THREE.Matrix4();
    for (const p of fitting) {
      const model = this.view.models.get(p.id)!;
      const mesh = new THREE.InstancedMesh(model.far, this.view.material, SHELL_PIECES);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      for (let i = 0; i < SHELL_PIECES; i++) {
        const out = new THREE.Vector3().randomDirection();
        quat.setFromUnitVectors(UP, out);
        mesh.setMatrixAt(i, matrix.compose(out.multiplyScalar(this.radius * 0.85), quat, one));
        mesh.setColorAt(i, model.tint(i));
      }
      this.shell.add(mesh);
    }
  }

  private clearShell(): void {
    for (const m of this.shell.children) (m as THREE.InstancedMesh).dispose();
    this.shell.clear();
  }

  update(dt: number, world: CityWorld): void {
    const { view, group, state } = this;
    const ease = 1 - Math.exp(-dt * 12);
    let dx = state.pos[0] - this.x;
    let dz = state.pos[2] - this.z;
    // A long jump is a new round, not a roll.
    if (Math.hypot(dx, dz) < state.radius * 30) {
      dx *= ease;
      dz *= ease;
    }
    this.x += dx;
    this.z += dz;
    this.radius += (state.radius - this.radius) * ease;
    const moved = Math.hypot(dx, dz);
    if (moved > 0) {
      const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz / moved, 0, -dx / moved), moved / this.radius);
      group.quaternion.premultiply(roll).normalize();
    }
    if (this.radius > this.shellRadius * 1.25 || this.radius < this.shellRadius * 0.7) this.dress();
    group.position.set(this.x, this.radius, this.z);
    this.core.scale.setScalar(this.radius);
    this.shell.scale.setScalar(this.radius / this.shellRadius);

    const shown = this.radius * view.zoom;
    const at = new THREE.Vector3(view.at.x + (this.x - world.x) * view.zoom, shown, view.at.z + (this.z - world.z) * view.zoom);
    this.beetle.visible = shown > 0.04 && shown < 20;
    if (this.beetle.visible) this.beetle.update(dt, at, shown, (2 * shown) / START_RADIUS);

    const distance = at.distanceTo(view.at);
    at.y += shown + 0.35;
    at.project(view.camera);
    const seen = at.z < 1 && distance < 90 && Math.abs(at.x) < 1.1 && Math.abs(at.y) < 1.1;
    this.tag.hidden = !seen;
    if (!seen) return;
    this.tag.textContent = state.name;
    this.tag.style.transform = `translate(-50%, -100%) translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px)`;
  }

  dispose(): void {
    this.clearShell();
    this.view.city.remove(this.group);
    this.core.geometry.dispose();
    this.core.material.dispose();
    this.beetle.dispose();
    this.tag.remove();
  }
}

export interface OnlineEvents {
  /** A round runs; `left` seconds remain. `spawn` is where to start in a fresh one. */
  round(left: number, spawn: [number, number]): void;
  end(ranking: RoundEndMessage["ranking"], nextIn: number): void;
  /** Not connected any more (or never was). */
  lost(reason: "full" | "offline" | "old"): void;
  rammed(by: string): void;
  ramming(whom: string): void;
}

/** Plays the city with others. Each client rolls its own ball; big things are there once for everybody. */
export class CityOnline {
  private net: Net;
  private rivals = new Map<string, Rival>();
  private sendIn = 0;
  private seq = 0;
  private safeUntil = 0;
  private spawn: [number, number] = [0, 0];
  roomId = "";

  constructor(
    url: string,
    private view: CityView,
    private world: CityWorld,
    private name: string,
    /** Code of a friends' room; empty for the public city. */
    code: string,
    private events: OnlineEvents,
  ) {
    const wanted = code ? `${CITY_ROOM}.${code}` : CITY_ROOM;
    this.net = new Net(url);
    this.net.onStatus = (s) => {
      if (s === "online") this.net.send({ t: "join", name, roomId: wanted });
      if (s === "offline") this.drop(this.net.closeCode === 1013 ? "full" : "offline");
    };
    this.net.onMessage = (msg) => {
      switch (msg.t) {
        case "welcome":
          // Servers from before the city put everybody in the garden.
          if (!msg.roomId.startsWith(CITY_ROOM)) {
            this.drop("old");
            return;
          }
          this.net.playerId = msg.playerId;
          this.roomId = msg.roomId;
          this.spawn = [msg.spawn[0] * 0.05, msg.spawn[2] * 0.05];
          if (msg.roundMs) events.round(msg.roundMs / 1000, this.spawn);
          break;
        case "roundStart":
          events.round(msg.roundMs / 1000, this.spawn);
          break;
        case "roundEnd":
          events.end(msg.ranking, msg.nextInMs / 1000);
          break;
        case "snapshot":
          this.sync(msg.players);
          break;
        case "pickup":
          if (msg.playerId !== this.net.playerId) world.remove(msg.objectId);
          break;
        case "playerLeft":
          this.removeRival(msg.playerId);
          break;
        case "bump":
          if (msg.by === this.net.playerId) events.ramming(this.rivals.get(msg.playerId)?.state.name ?? "");
          break;
      }
    };
    this.net.connect();
  }

  get playerId(): string | null {
    return this.net.playerId;
  }

  private drop(reason: "full" | "offline" | "old"): void {
    this.leave();
    this.events.lost(reason);
  }

  leave(): void {
    this.net.close();
    for (const id of [...this.rivals.keys()]) this.removeRival(id);
  }

  private removeRival(id: string): void {
    this.rivals.get(id)?.dispose();
    this.rivals.delete(id);
  }

  private sync(players: PlayerState[]): void {
    const here = new Set(players.map((p) => p.id));
    for (const id of [...this.rivals.keys()]) if (!here.has(id)) this.removeRival(id);
    for (const p of players) {
      const rival = this.rivals.get(p.id);
      if (rival) rival.state = p;
      else this.rivals.set(p.id, new Rival(this.view, p));
    }
  }

  took(objectId: number): void {
    this.net.send({ t: "pickupReport", objectId });
  }

  /** Everyone in the room, biggest first. */
  ranking(): { name: string; radius: number; me: boolean }[] {
    return [...this.rivals.values()]
      .map((r) => ({ name: r.state.name, radius: r.state.radius, me: false }))
      .concat({ name: this.name, radius: this.world.radius, me: true })
      .sort((a, b) => b.radius - a.radius);
  }

  /** Balls of similar size bump; a clearly bigger one knocks the other away. */
  private collide(): void {
    const { world } = this;
    for (const [id, rival] of this.rivals) {
      const ratio = rival.radius / world.radius;
      if (ratio > TOUCH_RATIO || ratio < 1 / TOUCH_RATIO) continue;
      const dx = world.x - rival.x;
      const dz = world.z - rival.z;
      const distance = Math.hypot(dx, dz) || 1e-6;
      const depth = 2 * Math.sqrt(world.radius * rival.radius) - distance;
      if (depth <= 0) continue;
      const push = (depth / distance) * (ratio / (1 + ratio));
      world.x += dx * push;
      world.z += dz * push;
      if (ratio < RAM_RATIO || performance.now() < this.safeUntil) continue;
      this.safeUntil = performance.now() + SAFE_MS;
      world.rammed(dx / distance, dz / distance);
      this.net.send({ t: "bump", by: id });
      this.events.rammed(rival.state.name);
    }
  }

  update(dt: number, playing: boolean, score: number): void {
    const { world } = this;
    // Everyone starts close together and needs a moment to get apart.
    if (playing && world.radius > 0.04) this.collide();
    for (const r of this.rivals.values()) r.update(dt, world);
    this.sendIn -= dt;
    if (this.sendIn > 0 || !this.roomId) return;
    this.sendIn = 0.05;
    this.net.send({ t: "state", seq: this.seq++, pos: [world.x, world.radius, world.z], rot: [0, 0, 0, 1], radius: world.radius, score });
  }
}
