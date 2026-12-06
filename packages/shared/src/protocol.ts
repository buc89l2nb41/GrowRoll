/**
 * Wire protocol shared between client and server.
 *
 * Phase 0/1 uses JSON for readability. Phase 4 will switch snapshots to a
 * binary/delta-compressed format (see docs/DESIGN.md) without changing these
 * logical shapes.
 */

export type EntityId = string;

/** 3D vector as a plain tuple for compact serialization. */
export type Vec3 = [number, number, number];
/** Quaternion (x, y, z, w). */
export type Quat = [number, number, number, number];

/** A pickup-able world object. */
export interface WorldObject {
  id: EntityId;
  /** Visual/prefab kind (e.g. "cone", "mushroom"). */
  kind: string;
  pos: Vec3;
  rot: Quat;
  /** Effective size used by the pickup rule. */
  size: number;
  /** True once attached to a katamari (removed from the free world). */
  attached: boolean;
}

/** Per-player katamari state in a snapshot. */
export interface PlayerState {
  id: EntityId;
  name: string;
  pos: Vec3;
  rot: Quat;
  radius: number;
  /** Number of objects picked up so far. */
  score: number;
}

// ---------------------------------------------------------------------------
// Client -> Server
// ---------------------------------------------------------------------------

export interface JoinMessage {
  t: "join";
  name: string;
  roomId: string;
  /** How many shared things the map has. When all are taken the round ends early. */
  shared?: number;
}

/** Client reports picking up a shared map object (relay sync). */
export interface PickupReportMessage {
  t: "pickupReport";
  /** Stable index into the deterministic map object list. */
  objectId: number;
}

/** Player input for a single client frame. */
export interface InputMessage {
  t: "input";
  /** Client input sequence number, echoed back for reconciliation. */
  seq: number;
  /** Normalized movement axes in [-1, 1] (camera-relative). */
  move: [number, number];
  /** Camera yaw (radians). */
  yaw: number;
}

/**
 * Client-authoritative self state (Phase 2 relay model). The client owns its
 * own katamari simulation and reports the result for others to render.
 */
export interface StateMessage {
  t: "state";
  seq: number;
  pos: Vec3;
  rot: Quat;
  radius: number;
  /** Things picked up this round. */
  score?: number;
  /** Orders finished this round. */
  orders?: number;
  /** Volume (radius³) taken from bigger balls by bumping them this round. */
  gain?: number;
  /** Holds the one UFO. */
  ufo?: boolean;
}

/**
 * "I bumped your bigger ball and took this much." The smaller ball's player
 * decides (that screen sees the touch first) and sends it; both balls move
 * toward the middle size.
 */
export interface BumpReportMessage {
  t: "bump";
  /** The bigger ball. */
  with: EntityId;
  /** Volume (radius³) going from that ball to the sender's. */
  amount: number;
}

export interface PingMessage {
  t: "ping";
  time: number;
}

export type ClientMessage =
  | JoinMessage
  | PickupReportMessage
  | InputMessage
  | StateMessage
  | BumpReportMessage
  | PingMessage;

// ---------------------------------------------------------------------------
// Server -> Client
// ---------------------------------------------------------------------------

export interface WelcomeMessage {
  t: "welcome";
  playerId: EntityId;
  roomId: string;
  /** Seed for deterministic world generation. */
  mapSeed: number;
  tickRate: number;
  /** Assigned spawn position for this player. */
  spawn: Vec3;
  /** Time left in the current round. Missing on older servers without rounds. */
  roundMs?: number;
}

export interface SnapshotMessage {
  t: "snapshot";
  players: PlayerState[];
  /** Server tick this snapshot represents (authoritative mode). */
  tick?: number;
  /** Last processed input seq for the receiving player (reconciliation). */
  ackSeq?: number;
  /** Only objects that changed (attached/spawned). Authoritative mode. */
  objectDelta?: WorldObject[];
}

export interface PlayerLeftMessage {
  t: "playerLeft";
  playerId: EntityId;
}

export interface PickupMessage {
  t: "pickup";
  playerId: EntityId;
  /** Stable map object index (same on every client). */
  objectId: number;
  newRadius: number;
}

/** `from` (the bigger ball) gives `amount` of volume to `to`. */
export interface BumpMessage {
  t: "bump";
  from: EntityId;
  to: EntityId;
  amount: number;
}

/** One player's line on the result screen. */
export interface RoundResult {
  playerId: EntityId;
  name: string;
  radius: number;
  count: number;
  orders: number;
  gain: number;
  ufo: boolean;
}

/** A new round begins: map and every ball start over. */
export interface RoundStartMessage {
  t: "roundStart";
  roundMs: number;
}

export interface RoundEndMessage {
  t: "roundEnd";
  /** Largest ball first. */
  ranking: RoundResult[];
  /** Shared things taken this round, and how many there were. */
  cleared?: number;
  total?: number;
  /** Time until the next round starts. */
  nextInMs: number;
}

export interface PongMessage {
  t: "pong";
  time: number;
}

export type ServerMessage =
  | WelcomeMessage
  | SnapshotMessage
  | PlayerLeftMessage
  | PickupMessage
  | BumpMessage
  | RoundStartMessage
  | RoundEndMessage
  | PongMessage;

const isNumbers = (v: unknown, length: number): boolean =>
  Array.isArray(v) && v.length === length && v.every(Number.isFinite);

function isClientMessage(m: any): m is ClientMessage {
  switch (m?.t) {
    case "join":
      return (
        typeof m.name === "string" &&
        m.name.length <= 24 &&
        typeof m.roomId === "string" &&
        /^[a-z0-9.-]{1,24}$/i.test(m.roomId) &&
        (m.shared === undefined || (Number.isInteger(m.shared) && m.shared > 0 && m.shared < 1e6))
      );
    case "state":
      return (
        isNumbers(m.pos, 3) &&
        isNumbers(m.rot, 4) &&
        m.radius > 0 &&
        m.radius < 1000 &&
        [m.score, m.orders, m.gain].every((v) => v === undefined || (Number.isFinite(v) && v >= 0 && v < 1e12)) &&
        (m.ufo === undefined || typeof m.ufo === "boolean")
      );
    case "pickupReport":
      return Number.isInteger(m.objectId) && m.objectId >= 0 && m.objectId < 1e7;
    case "bump":
      return typeof m.with === "string" && Number.isFinite(m.amount) && m.amount > 0 && m.amount < 1e12;
    case "ping":
      return Number.isFinite(m.time);
    default:
      return false;
  }
}

/** Parses and checks what a client sent (server-side use). */
export function parseClientMessage(raw: string): ClientMessage | null {
  try {
    const obj = JSON.parse(raw);
    return isClientMessage(obj) ? obj : null;
  } catch {
    return null;
  }
}

/** Safe JSON parse into a ServerMessage (client-side use). */
export function parseServerMessage(raw: string): ServerMessage | null {
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj.t === "string") return obj as ServerMessage;
  } catch {
    /* ignore malformed input */
  }
  return null;
}
