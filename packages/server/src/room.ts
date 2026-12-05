import {
  MAX_PLAYERS_PER_ROOM,
  ROUND_DURATION,
  ROUND_RESULT_DURATION,
  START_RADIUS,
  WORLD_SEED,
  type EntityId,
  type PlayerState,
  type Quat,
  type RoundEndMessage,
  type Vec3,
} from "@growroll/shared";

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
    return spawn;
  }

  removePlayer(id: EntityId): void {
    this.players.delete(id);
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
    this.roundPlaying = true;
    this.phaseEndsAt = Date.now() + ROUND_DURATION * 1000;
  }

  endRound(): void {
    this.roundPlaying = false;
    this.phaseEndsAt = Date.now() + ROUND_RESULT_DURATION * 1000;
  }

  /** Largest ball first. */
  ranking(): RoundEndMessage["ranking"] {
    return [...this.players.values()]
      .sort((a, b) => b.radius - a.radius)
      .map((p) => ({ playerId: p.id, name: p.name, radius: p.radius }));
  }

  hasPlayer(id: EntityId): boolean {
    return this.players.has(id);
  }

  /** [objectId, player]. The player is "" when no longer in the room. */
  picked(): [number, EntityId][] {
    return [...this.pickedBy].map(([objectId, id]) => [objectId, this.players.has(id) ? id : ""]);
  }

  setState(id: EntityId, pos: Vec3, rot: Quat, radius: number, score: number): void {
    const p = this.players.get(id);
    if (!p) return;
    p.pos = pos;
    p.rot = rot;
    p.radius = radius;
    p.score = score;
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
