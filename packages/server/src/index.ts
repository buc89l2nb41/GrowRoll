import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  CITY_ROOM,
  SNAPSHOT_RATE,
  TICK_RATE,
  parseClientMessage,
  type ServerMessage,
} from "@growroll/shared";
import { Room } from "./room.js";

const PORT = Number(process.env.PORT ?? 8080);
const MAX_ROOMS = 200;
const HEARTBEAT_MS = 30_000;

const wss = new WebSocketServer({ port: PORT, maxPayload: 4096 });

wss.on("listening", () => {
  console.log(`GrowRoll relay server listening on ws://0.0.0.0:${PORT} @ ${SNAPSHOT_RATE}Hz`);
});
wss.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`${PORT} 포트가 이미 쓰이고 있습니다. 다른 GrowRoll 서버가 켜져 있는지 확인하거나 PORT를 바꿔 실행하세요.`);
  } else {
    console.error(`서버를 열지 못했습니다: ${err.message}`);
  }
  process.exit(1);
});

/** Rooms exist while someone is in them. */
const rooms = new Map<string, Room>();

interface Client {
  id: string;
  socket: WebSocket;
  room: Room | null;
  /** Answered the last heartbeat. */
  alive: boolean;
}
const clients = new Map<string, Client>();

function send(socket: WebSocket, msg: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

function broadcast(room: Room, msg: ServerMessage): void {
  for (const c of clients.values()) if (c.room === room) send(c.socket, msg);
}

/** The room with this name, or for the public city the first one with a free place. Null when full. */
function findRoom(wanted: string): Room | null {
  for (let n = 1; ; n++) {
    const id = n === 1 ? wanted : `${wanted}-${n}`;
    const room = rooms.get(id);
    if (!room) {
      if (rooms.size >= MAX_ROOMS) return null;
      const made = new Room(id);
      rooms.set(id, made);
      return made;
    }
    if (!room.isFull) return room;
    if (wanted !== CITY_ROOM) return null;
  }
}

function roundEndMessage(room: Room): ServerMessage {
  return { t: "roundEnd", ranking: room.ranking(), nextInMs: room.phaseMsLeft, cleared: room.cleared, total: room.sharedTotal };
}

/** Switch between playing and the result screen when the current phase runs out (or the city is all rolled up). */
function advanceRound(room: Room): void {
  if (room.phaseMsLeft > 0 && !(room.roundPlaying && room.allCleared)) return;
  if (room.roundPlaying) {
    room.endRound();
    broadcast(room, roundEndMessage(room));
  } else {
    room.startRound();
    broadcast(room, { t: "roundStart", roundMs: room.phaseMsLeft });
  }
}

function join(client: Client, name: string, roomId: string, shared?: number): void {
  const { id, socket } = client;
  const room = findRoom(roomId);
  if (!room) {
    socket.close(1013, "room full");
    return;
  }
  if (shared) room.sharedTotal = Math.max(room.sharedTotal, shared);
  // Empty room = new session.
  if (room.playerCount === 0) room.startRound();
  client.room = room;
  const spawn = room.addPlayer(id, name);
  send(socket, {
    t: "welcome",
    playerId: id,
    roomId: room.id,
    mapSeed: room.mapSeed,
    tickRate: TICK_RATE,
    spawn,
    roundMs: room.roundPlaying ? room.phaseMsLeft : 0,
  });
  if (!room.roundPlaying) send(socket, roundEndMessage(room));
  // Map objects already gone. Include the owner so their ball shows those props.
  for (const [objectId, playerId] of room.picked()) {
    send(socket, { t: "pickup", playerId, objectId, newRadius: 0 });
  }
  console.log(`[join] ${room.id} (${room.playerCount} players)`);
}

wss.on("connection", (socket) => {
  const client: Client = { id: randomUUID(), socket, room: null, alive: true };
  const { id } = client;
  clients.set(id, client);

  socket.on("pong", () => (client.alive = true));
  socket.on("message", (data) => {
    const msg = parseClientMessage(data.toString());
    if (!msg) return;
    const { room } = client;

    switch (msg.t) {
      case "join":
        if (!room) join(client, msg.name || "Player", msg.roomId, msg.shared);
        break;
      case "state":
        room?.setState(id, msg.pos, msg.rot, msg.radius, msg.score ?? 0, { orders: msg.orders, gain: msg.gain, ufo: msg.ufo });
        break;
      case "pickupReport":
        if (room?.roundPlaying && room.reportPickup(msg.objectId, id)) {
          broadcast(room, { t: "pickup", playerId: id, objectId: msg.objectId, newRadius: 0 });
        }
        break;
      case "bump":
        if (room?.roundPlaying && room.hasPlayer(msg.with) && msg.with !== id) broadcast(room, { t: "bump", from: msg.with, to: id, amount: msg.amount });
        break;
      case "ping":
        send(socket, { t: "pong", time: msg.time });
        break;
    }
  });

  socket.on("close", () => {
    clients.delete(id);
    const { room } = client;
    if (!room) return;
    room.removePlayer(id);
    broadcast(room, { t: "playerLeft", playerId: id });
    if (room.playerCount === 0) rooms.delete(room.id);
    console.log(`[leave] ${room.id} (${room.playerCount} players)`);
  });

  socket.on("error", (err) => console.error("[ws error]", err));
});

// --- relay loop: broadcast each player's latest state to everyone else ------
setInterval(() => {
  for (const room of rooms.values()) advanceRound(room);
  for (const { id, socket, room } of clients.values()) {
    if (room) send(socket, { t: "snapshot", players: room.othersOf(id) });
  }
}, 1000 / SNAPSHOT_RATE);

// Phones that lose the network never say goodbye.
setInterval(() => {
  for (const c of clients.values()) {
    if (!c.alive) c.socket.terminate();
    else {
      c.alive = false;
      c.socket.ping();
    }
  }
}, HEARTBEAT_MS);
