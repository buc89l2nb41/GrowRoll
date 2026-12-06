import {
  MAX_PLAYERS_PER_ROOM,
  ROUND_DURATION,
  ROUND_RESULT_DURATION,
  START_RADIUS,
  WORLD_SEED,
  type EntityId,
  type PlayerState,
  type Quat,
  type RoundResult,
  type Vec3,
} from "@growroll/shared";

/** What a player did this round, for the awards. Not sent in snapshots. */
interface PlayerRecord {
  orders: number;
  gain: number;
  ufo: boolean;
}

/**
 * Phase 2 relay room: holds the latest self-reported state of each player and
 * relays it to everyone else. Each client is authoritative for its own
 * katamari simulation; server-authoritative physics is a later migration.
 */
export class Room {
  readonly id: string;
  readonly mapSeed: number = WORLD_SEED;
  private players = new Map<EntityId, PlayerState>();
  /** Map objects already picked (by stable object index) and who picked them. */
  private pickedBy = new Map<number, EntityId>();
  private records = new Map<EntityId, PlayerRecord>();
  /** Shared things on the map, as told by the clients. 0 = unknown. */
  sharedTotal = 0;

  constructor(id: string) {
    this.id = id;
  }

  get playerCount(): number {
    return this.players.size;
  }

  get isFull(): boolean {
    return this.players.size >= MAX_PLAYERS_PER_ROOM;
  }

  /** Spread players in a circle so they do not spawn on top of each other. */
  spawnFor(index: number): Vec3 {
    const angle = (index / MAX_PLAYERS_PER_ROOM) * Math.PI * 2;
    const dist = 4 + index * 2;
    return [
      Math.cos(angle) * dist,
      START_RADIUS,
      Math.sin(angle) * dist,
    ];
  }

  addPlayer(id: EntityId, name: string): Vec3 {
    const spawn = this.spawnFor(this.players.size);
    this.players.set(id, {
      id,
      name,
      pos: spawn,
      rot: [0, 0, 0, 1],
      radius: START_RADIUS,
      score: 0,
    });
    this.records.set(id, { orders: 0, gain: 0, ufo: false });
    return spawn;
  }

  removePlayer(id: EntityId): void {
    this.players.delete(id);
    this.records.delete(id);
  }

  /** Every shared thing is taken: the round can end now. */
  get allCleared(): boolean {
    return this.sharedTotal > 0 && this.pickedBy.size >= this.sharedTotal;
  }

  /** Put every picked object back on the map. */
  resetWorld(): void {
    this.pickedBy.clear();
  }

  /** False while the result screen is showing. */
  roundPlaying = false;
  private phaseEndsAt = 0;

  /** Time left in the current phase (playing or result screen). */
  get phaseMsLeft(): number {
    return Math.max(0, this.phaseEndsAt - Date.now());
  }

  startRound(): void {
    this.resetWorld();
    for (const p of this.players.values()) p.score = 0;
    for (const r of this.records.values()) Object.assign(r, { orders: 0, gain: 0, ufo: false });
    this.roundPlaying = true;
    this.phaseEndsAt = Date.now() + ROUND_DURATION * 1000;
  }

  endRound(): void {
    this.roundPlaying = false;
    this.phaseEndsAt = Date.now() + ROUND_RESULT_DURATION * 1000;
  }

  /** Largest ball first, with what each did. */
  ranking(): RoundResult[] {
    return [...this.players.values()]
      .sort((a, b) => b.radius - a.radius)
      .map((p) => {
        const r = this.records.get(p.id) ?? { orders: 0, gain: 0, ufo: false };
        return { playerId: p.id, name: p.name, radius: p.radius, count: p.score, orders: r.orders, gain: r.gain, ufo: r.ufo };
      });
  }

  /** Shared things taken this round. */
  get cleared(): number {
    return this.pickedBy.size;
  }

  hasPlayer(id: EntityId): boolean {
    return this.players.has(id);
  }

  /** [objectId, player]. The player is "" when no longer in the room. */
  picked(): [number, EntityId][] {
    return [...this.pickedBy].map(([objectId, id]) => [objectId, this.players.has(id) ? id : ""]);
  }

  setState(id: EntityId, pos: Vec3, rot: Quat, radius: number, score: number, record?: Partial<PlayerRecord>): void {
    const p = this.players.get(id);
    if (!p) return;
    p.pos = pos;
    p.rot = rot;
    p.radius = radius;
    p.score = score;
    const r = this.records.get(id);
    if (r && record) {
      if (record.orders !== undefined) r.orders = record.orders;
      if (record.gain !== undefined) r.gain = record.gain;
      if (record.ufo !== undefined) r.ufo = record.ufo;
    }
  }

  reportPickup(objectId: number, playerId: EntityId): boolean {
    if (this.pickedBy.has(objectId)) return false;
    this.pickedBy.set(objectId, playerId);
    return true;
  }

  /** All players except the given id (what that client needs to render). */
  othersOf(id: EntityId): PlayerState[] {
    const out: PlayerState[] = [];
    for (const p of this.players.values()) {
      if (p.id !== id) out.push({ ...p });
    }
    return out;
  }
}
