import { ROUND_DURATION, WORLD_SEED, mulberry32 } from "@growroll/shared";
import mapFile from "./cityMap.json?raw";

/** Points in millimeters and the order that makes triangles of them. */
export interface Shape {
  points: number[];
  order: number[];
}

/** The city, made in MapSmith (mapsmith/GrowRoll_City) and packed by docs/map/pack-city.mjs. */
export const CITY_MAP = JSON.parse(mapFile) as {
  half: number;
  ground: (Shape & { colors: string[]; cells: [number, number][] })[];
  props: Record<
    string,
    {
      paints: string[];
      /** A part without a color takes the object's paint. */
      meshes: (Shape & { color: string | null; glow: number })[];
      /** x, z, yaw in degrees, paint */
      items: [number, number, number, number][];
    }
  >;
};

/**
 * Rules and layout of the city: a 4 cm ball that ends up rolling buildings.
 * Pure simulation in real meters, no rendering (see city.ts).
 */
export interface CityProp {
  id: string;
  name: string;
  /** Korean counter word, for the receipt ("버스 2대"). */
  unit: string;
  /** Ball diameter (m) needed to pick it up. */
  size: number;
  /** Box the ball bumps into: width (x), depth (z), height. */
  w: number;
  d: number;
  h: number;
  /** How many to scatter around the start. The others stand where the map puts them. */
  scatter?: number;
  /** Scattered things lie in groups of this many. */
  group?: number;
  /** Groups form a row with this spacing (in widths) instead of a heap. */
  row?: number;
  /** Animals hop, balloons dance, trees sway. */
  moves?: "hop" | "dance" | "sway";
}

/** Smallest first. */
export const CITY_PROPS: CityProp[] = [
  { id: "coin", name: "동전", unit: "개", size: 0.024, w: 0.024, d: 0.024, h: 0.004, scatter: 520, group: 8, row: 3 },
  { id: "cap", name: "병뚜껑", unit: "개", size: 0.032, w: 0.032, d: 0.032, h: 0.01, scatter: 480, group: 5 },
  { id: "candy", name: "사탕", unit: "개", size: 0.042, w: 0.05, d: 0.024, h: 0.024, scatter: 420, group: 5 },
  { id: "battery", name: "건전지", unit: "개", size: 0.05, w: 0.026, d: 0.026, h: 0.054, scatter: 300, group: 4, row: 2 },
  { id: "yogurt", name: "요구르트", unit: "개", size: 0.058, w: 0.043, d: 0.043, h: 0.072, scatter: 360, group: 5, row: 1.4 },
  { id: "tangerine", name: "귤", unit: "개", size: 0.064, w: 0.066, d: 0.066, h: 0.056, scatter: 320, group: 6 },
  { id: "baseball", name: "야구공", unit: "개", size: 0.072, w: 0.074, d: 0.074, h: 0.074, scatter: 260, group: 2 },
  { id: "can", name: "콜라 캔", unit: "개", size: 0.085, w: 0.067, d: 0.067, h: 0.115, scatter: 320, group: 4 },
  { id: "ramen", name: "컵라면", unit: "개", size: 0.1, w: 0.11, d: 0.11, h: 0.103, scatter: 260, group: 3, row: 1.2 },
  { id: "bungeo", name: "붕어빵", unit: "개", size: 0.12, w: 0.155, d: 0.05, h: 0.09, scatter: 300, group: 4, row: 1.2 },
  { id: "duck", name: "고무 오리", unit: "개", size: 0.14, w: 0.1, d: 0.14, h: 0.135, scatter: 240, group: 3, row: 1.8, moves: "hop" },
  { id: "cider", name: "사이다병", unit: "개", size: 0.165, w: 0.07, d: 0.07, h: 0.22, scatter: 240, group: 4 },
  { id: "soccer", name: "축구공", unit: "개", size: 0.19, w: 0.22, d: 0.22, h: 0.22, scatter: 160, group: 1 },
  { id: "slipper", name: "삼선 슬리퍼", unit: "짝", size: 0.22, w: 0.12, d: 0.28, h: 0.06, scatter: 260, group: 2, row: 1.25 },
  { id: "noodlepot", name: "라면 냄비", unit: "개", size: 0.25, w: 0.25, d: 0.25, h: 0.1, scatter: 180, group: 1 },
  { id: "watermelon", name: "수박", unit: "통", size: 0.28, w: 0.28, d: 0.28, h: 0.28, scatter: 220, group: 3 },
  { id: "pigeon", name: "비둘기", unit: "마리", size: 0.32, w: 0.17, d: 0.36, h: 0.3, scatter: 360, group: 5, moves: "hop" },
  { id: "pot", name: "화분", unit: "개", size: 0.4, w: 0.34, d: 0.34, h: 0.55 },
  { id: "jar", name: "장독", unit: "개", size: 0.48, w: 0.5, d: 0.5, h: 0.6 },
  { id: "cat", name: "고양이", unit: "마리", size: 0.55, w: 0.2, d: 0.55, h: 0.4, moves: "hop" },
  { id: "dog", name: "강아지", unit: "마리", size: 0.62, w: 0.24, d: 0.66, h: 0.6, moves: "hop" },
  { id: "trash", name: "쓰레기봉투", unit: "개", size: 0.7, w: 0.6, d: 0.6, h: 0.7 },
  { id: "chair", name: "플라스틱 의자", unit: "개", size: 0.8, w: 0.46, d: 0.46, h: 0.88 },
  { id: "basin", name: "김장 대야", unit: "개", size: 0.85, w: 0.94, d: 0.94, h: 0.42 },
  { id: "cone", name: "삼각콘", unit: "개", size: 0.9, w: 0.42, d: 0.42, h: 0.8 },
  { id: "washer", name: "세탁기", unit: "대", size: 1.05, w: 0.64, d: 0.64, h: 0.95 },
  { id: "mailbox", name: "우체통", unit: "개", size: 1.2, w: 0.5, d: 0.45, h: 1.25 },
  { id: "freezer", name: "아이스크림 냉장고", unit: "대", size: 1.45, w: 1.5, d: 0.7, h: 0.86 },
  { id: "bike", name: "자전거", unit: "대", size: 1.6, w: 0.4, d: 1.7, h: 1.05 },
  { id: "vending", name: "자판기", unit: "대", size: 1.9, w: 1.1, d: 0.8, h: 1.9 },
  { id: "claw", name: "인형뽑기", unit: "대", size: 2.05, w: 1, d: 1, h: 2.05 },
  { id: "scooter", name: "오토바이", unit: "대", size: 2.2, w: 0.7, d: 1.9, h: 1.3 },
  { id: "deck", name: "평상", unit: "개", size: 2.5, w: 2.4, d: 1.8, h: 0.46 },
  { id: "slide", name: "미끄럼틀", unit: "개", size: 2.8, w: 1, d: 4, h: 3 },
  { id: "cart", name: "포장마차", unit: "대", size: 3, w: 3, d: 2, h: 2.4 },
  { id: "wall", name: "담장", unit: "개", size: 3, w: 4, d: 0.3, h: 1.6 },
  { id: "busstop", name: "버스 정류장", unit: "개", size: 3.2, w: 3.8, d: 1.6, h: 2.9 },
  { id: "balloon", name: "춤추는 풍선 인형", unit: "개", size: 3.4, w: 0.8, d: 0.8, h: 4.3, moves: "dance" },
  { id: "car", name: "자동차", unit: "대", size: 3.5, w: 1.9, d: 4.3, h: 1.5 },
  { id: "taxi", name: "택시", unit: "대", size: 3.6, w: 1.9, d: 4.3, h: 1.7 },
  { id: "signal", name: "신호등", unit: "개", size: 3.9, w: 0.3, d: 0.3, h: 5 },
  { id: "truck", name: "과일 트럭", unit: "대", size: 4, w: 1.9, d: 5, h: 1.8 },
  { id: "tree", name: "가로수", unit: "그루", size: 4.4, w: 0.5, d: 0.5, h: 6, moves: "sway" },
  { id: "lamp", name: "가로등", unit: "개", size: 5, w: 0.3, d: 0.3, h: 7 },
  { id: "subway", name: "지하철역 입구", unit: "개", size: 5.2, w: 3, d: 5, h: 3.5 },
  { id: "pole", name: "전봇대", unit: "개", size: 5.6, w: 0.4, d: 0.4, h: 9 },
  { id: "house", name: "주택", unit: "채", size: 6.5, w: 8, d: 7, h: 4.9 },
  { id: "bus", name: "버스", unit: "대", size: 7, w: 2.6, d: 11, h: 3.3 },
  { id: "super", name: "슈퍼", unit: "채", size: 7.5, w: 9, d: 8, h: 4 },
  { id: "mart", name: "편의점", unit: "채", size: 8, w: 10, d: 10, h: 7.7 },
  { id: "snack", name: "떡볶이집", unit: "채", size: 8.1, w: 10, d: 10, h: 7.7 },
  { id: "chicken", name: "치킨집", unit: "채", size: 8.2, w: 10, d: 10, h: 7.7 },
  { id: "pharmacy", name: "약국", unit: "채", size: 8.3, w: 10, d: 10, h: 7.7 },
  { id: "dino", name: "공룡 조형물", unit: "마리", size: 9.2, w: 3.8, d: 9.5, h: 9.2 },
  { id: "villa", name: "빌라", unit: "채", size: 10.5, w: 11, d: 11, h: 11.5 },
  { id: "bath", name: "목욕탕", unit: "채", size: 11.5, w: 12, d: 12, h: 9 },
  { id: "mall", name: "상가", unit: "채", size: 15, w: 15, d: 15, h: 17 },
  { id: "bigduck", name: "거대 고무 오리", unit: "마리", size: 17, w: 17, d: 17, h: 15.7 },
  { id: "apartment", name: "아파트", unit: "동", size: 23, w: 17, d: 11, h: 34 },
  { id: "office", name: "빌딩", unit: "채", size: 29, w: 16, d: 16, h: 46 },
  { id: "crane", name: "타워크레인", unit: "대", size: 31, w: 2.4, d: 2.4, h: 44 },
  { id: "wheel", name: "대관람차", unit: "대", size: 35, w: 7, d: 19, h: 35 },
  { id: "tower", name: "전망대", unit: "개", size: 42, w: 12, d: 12, h: 75 },
  { id: "ufo", name: "UFO", unit: "대", size: 48, w: 16, d: 16, h: 43 },
];

export const START_DIAMETER = 0.04;
export const CITY_HALF = CITY_MAP.half;
/** Ball speed in diameters per second. */
const SPEED = 5.5;
/** Online, things from this size up are there once for everybody. Smaller ones each player has for themselves. */
const SHARED_SIZE = 3;
/** Share of an object's volume that the ball gains. */
const GROWTH = 0.13;
/** Things small enough are picked up this far out (times the radius): the stuck things stick out. */
const GRAB = 1.15;
/** Low things are picked up when the ball rolls over them this close to their center (times the radius). */
const OVER = 0.9;
/** Speed of a bumped ball, in radii per second (rolling is 11). */
const KNOCK = 16;
/** Wedged or inside something this long (seconds) means stuck. */
const STUCK_TIME = 0.8;
const BLINK_TIME = 1.5;
/** Seconds of getting nowhere in a walled pocket before hopping out. */
const TRAP_TIME = 3;

interface Wall {
  prop: number;
  index: number;
  /** Points from the wall to the ball. */
  nx: number;
  nz: number;
  /** The ball's center was inside the box. */
  inside: boolean;
}
/** Diameter an average player should end the round with. */
const GOAL_DIAMETER = 50;

export interface CityItem {
  x: number;
  z: number;
  yaw: number;
  /** Which of the kind's paints it has. */
  paint: number;
  alive: boolean;
  /** Same on every client. Only on things that all players share. */
  id?: number;
}

export interface Pickup {
  prop: number;
  index: number;
  /** From the ball's center to where it touched. */
  dir: [number, number, number];
}

/** Id of the n-th shared thing of a kind, the same on every client. */
export const sharedId = (prop: number, n: number): number => prop * 10000 + n;

function buildLayout(): CityItem[][] {
  /** Things on the map, so that loose things are not placed inside them. */
  const taken: [number, number, number, number][] = [];
  const items: CityItem[][] = CITY_PROPS.map(({ id, w, d, size }, i) =>
    (CITY_MAP.props[id]?.items ?? []).map(([x, z, degrees, paint], n) => {
      const yaw = (degrees * Math.PI) / 180;
      const c = Math.abs(Math.cos(yaw));
      const s = Math.abs(Math.sin(yaw));
      taken.push([x, z, (w * c + d * s) / 2, (w * s + d * c) / 2]);
      return { x, z, yaw, paint, alive: true, id: size >= SHARED_SIZE ? sharedId(i, n) : undefined };
    }),
  );

  // Pocket-sized things in rows and heaps, thick near the start and thinner outward.
  // Big ones first; the smaller ones find room between them.
  const rng = mulberry32(WORLD_SEED);
  const CELL = 0.4;
  const spots = new Map<number, [number, number, number][]>();
  const isFree = (x: number, z: number, r: number): boolean => {
    for (let cx = Math.floor((x - 0.2 - r) / CELL); cx <= Math.floor((x + 0.2 + r) / CELL); cx++) {
      for (let cz = Math.floor((z - 0.2 - r) / CELL); cz <= Math.floor((z + 0.2 + r) / CELL); cz++) {
        if (spots.get(cellKey(cx, cz))?.some(([sx, sz, sr]) => Math.hypot(x - sx, z - sz) < r + sr)) return false;
      }
    }
    const pad = r * 1.1;
    return !taken.some(([bx, bz, w, d]) => Math.abs(x - bx) < w + pad && Math.abs(z - bz) < d + pad);
  };
  for (let i = CITY_PROPS.length - 1; i >= 0; i--) {
    const p = CITY_PROPS[i]!;
    const group = p.group ?? 1;
    // Neighbors in a row may stand shoulder to shoulder.
    const half = Math.min(Math.hypot(p.w, p.d) * 0.4, p.row ? (p.w * p.row) / 2 - 1e-6 : Infinity);
    for (let left = p.scatter ?? 0, tries = left * 4; left > 0 && tries > 0; tries--) {
      const r = p.size * (7 + 113 * rng());
      const a = rng() * Math.PI * 2;
      const turn = rng() * Math.PI * 2;
      for (let k = 0; k < group; k++) {
        const out = p.row ? (k - (group - 1) / 2) * p.w * p.row : Math.max(p.w, p.d) * 1.15 * Math.sqrt(k);
        const dir = p.row ? turn : k * 2.4;
        const x = Math.sin(a) * r + Math.cos(dir) * out;
        const z = Math.cos(a) * r - Math.sin(dir) * out;
        if (!isFree(x, z, half)) continue;
        const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL));
        spots.set(key, [...(spots.get(key) ?? []), [x, z, half]]);
        items[i]!.push({ x, z, yaw: p.row ? turn : rng() * Math.PI * 2, paint: items[i]!.length, alive: true });
        left--;
      }
    }
  }
  return items;
}

const cellKey = (cx: number, cz: number) => (cx + 50000) * 100003 + cz + 50000;

export class CityWorld {
  readonly items = buildLayout();
  radius = START_DIAMETER / 2;
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  /** How hard the last step ran into something, 0 to 1. */
  impact = 0;
  /** Seconds the ball still blinks after being moved out of a tight spot. */
  blink = 0;
  /** Set when the ball was just moved out of a tight spot; the game clears it. */
  unstuck = false;
  private stuck = 0;
  private time = 0;
  private shared = new Map(this.items.flat().flatMap((it) => (it.id === undefined ? [] : [[it.id, it] as const])));
  /** Ground area of each shared thing, by id. */
  private sharedAreaOf = new Map(
    this.items.flatMap((list, prop) => list.flatMap((it) => (it.id === undefined ? [] : [[it.id, CITY_PROPS[prop]!.w * CITY_PROPS[prop]!.d] as const]))),
  );
  private sharedArea = [...this.sharedAreaOf.values()].reduce((a, b) => a + b, 0);
  private clearedArea = 0;
  private grids = this.items.map((list, prop) => {
    const grid = new Map<number, number[]>();
    const cell = this.cellSize(prop);
    list.forEach((it, i) => {
      const key = cellKey(Math.floor(it.x / cell), Math.floor(it.z / cell));
      const bucket = grid.get(key);
      if (bucket) bucket.push(i);
      else grid.set(key, [i]);
    });
    return grid;
  });

  private cellSize(prop: number): number {
    return CITY_PROPS[prop]!.size * 5;
  }

  /** Everything back in place. Who joins late starts bigger, somewhere with room. */
  reset(elapsed = 0, x = 0, z = 0): void {
    this.time = elapsed;
    this.x = x;
    this.z = z;
    this.vx = this.vz = 0;
    this.blink = this.stuck = 0;
    this.unstuck = false;
    this.trap.last = -99;
    this.radius = Math.max(START_DIAMETER, this.expected() * 0.6) / 2;
    for (const list of this.items) for (const it of list) it.alive = true;
    this.clearedArea = 0;
    if (this.radius > START_DIAMETER) this.moveToFreeSpot();
  }

  /** Diameter an average player has by now. */
  private expected(): number {
    return START_DIAMETER * (GOAL_DIAMETER / START_DIAMETER) ** (this.time / ROUND_DURATION);
  }

  private moveToFreeSpot(): void {
    for (let i = 0; i < 200; i++) {
      const r = Math.min(CITY_HALF * 0.7, this.radius * 30) * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      this.x = Math.sin(a) * r;
      this.z = Math.cos(a) * r;
      if (!this.covers(this.x, this.radius, this.z, this.radius * 1.5)) return;
    }
  }

  /** Is there something too big to pick up at this point (or `reach` around it)? */
  covers(x: number, y: number, z: number, reach = 0): boolean {
    let hit = false;
    for (let prop = CITY_PROPS.length - 1; prop >= 0 && !hit; prop--) {
      const p = CITY_PROPS[prop]!;
      if (p.size <= this.radius * 2) break;
      if (p.h < y) continue;
      this.near(prop, x, z, reach, (it) => {
        const c = Math.cos(it.yaw);
        const s = Math.sin(it.yaw);
        const lx = Math.abs((x - it.x) * c - (z - it.z) * s);
        const lz = Math.abs((x - it.x) * s + (z - it.z) * c);
        if (lx < p.w / 2 + reach && lz < p.d / 2 + reach) hit = true;
      });
    }
    return hit;
  }

  /** Another player took a shared thing. */
  remove(id: number): void {
    const it = this.shared.get(id);
    if (!it?.alive) return;
    it.alive = false;
    this.clearedArea += this.sharedAreaOf.get(id) ?? 0;
  }

  /** How many things all players share. */
  get sharedCount(): number {
    return this.shared.size;
  }

  /** Share of the city rolled up so far: the ground area of the shared things that are gone, 0 to 1. */
  get cleared(): number {
    return this.sharedArea ? Math.min(1, this.clearedArea / this.sharedArea) : 0;
  }

  /** Adds (or takes away) volume, as radius³. */
  resize(volume: number): void {
    this.radius = Math.max(START_DIAMETER / 2, Math.cbrt(Math.max(0, this.radius ** 3 + volume)));
  }

  /** Bounced off another ball toward (nx, nz), at `strength` of a full knock. */
  knock(nx: number, nz: number, strength = 1): void {
    this.vx = nx * this.radius * KNOCK * strength;
    this.vz = nz * this.radius * KNOCK * strength;
  }

  /** Things this much smaller than the ball are gone from view and from play. */
  isTiny(prop: number): boolean {
    return CITY_PROPS[prop]!.size < this.radius * 0.18;
  }

  /** Visits living items of one kind whose box may lie within `reach` of a point. */
  private near(prop: number, x: number, z: number, reach: number, visit: (it: CityItem, i: number) => void): void {
    const p = CITY_PROPS[prop]!;
    const cell = this.cellSize(prop);
    const r = reach + Math.hypot(p.w, p.d) / 2;
    for (let cx = Math.floor((x - r) / cell); cx <= Math.floor((x + r) / cell); cx++) {
      for (let cz = Math.floor((z - r) / cell); cz <= Math.floor((z + r) / cell); cz++) {
        for (const i of this.grids[prop]!.get(cellKey(cx, cz)) ?? []) {
          const it = this.items[prop]![i]!;
          if (it.alive) visit(it, i);
        }
      }
    }
  }

  /** Rolls the ball toward (dirX, dirZ), length 0 to 1. Returns what stuck to it. */
  step(dt: number, dirX: number, dirZ: number): Pickup[] {
    this.time += dt;
    this.impact = 0;
    this.blink = Math.max(0, this.blink - dt);
    const speed = this.radius * 2 * SPEED;
    const ease = 1 - Math.exp(-dt * 9);
    this.vx += (dirX * speed - this.vx) * ease;
    this.vz += (dirZ * speed - this.vz) * ease;

    // A fast ball (thrown by a bump, or a slow frame) moves in short pieces, so it cannot jump into or through things.
    const parts = Math.min(6, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / (this.radius * 0.3)) || 1);
    const picked: Pickup[] = [];
    let walls: Wall[] = [];
    for (let i = 0; i < parts; i++) {
      this.x += (this.vx * dt) / parts;
      this.z += (this.vz * dt) / parts;
      walls = this.collide(speed, picked);
    }

    // Squeezed between two walls: the smaller one gives way, so the ball never gets stuck.
    let squeezed = walls.some((w) => w.inside);
    for (const a of walls) {
      const b = walls.find((w) => w.nx * a.nx + w.nz * a.nz < -0.3 && w.prop >= a.prop);
      if (!b) continue;
      const it = this.items[a.prop]![a.index]!;
      if (!it.alive || CITY_PROPS[a.prop]!.size > this.radius * 3.2) {
        squeezed ||= it.alive;
        continue;
      }
      picked.push({ prop: a.prop, index: a.index, dir: this.take(a.prop, it, 0) });
    }

    // Small things wedged against a wall: the wall keeps the ball off them, but what is stuck on it reaches.
    if (walls.length) {
      for (let prop = 0; prop < CITY_PROPS.length && CITY_PROPS[prop]!.size <= this.radius * 2; prop++) {
        if (this.isTiny(prop)) continue;
        this.near(prop, this.x, this.z, this.radius * GRAB, (it, index) => {
          if (this.gapTo(prop, it) >= this.radius * GRAB) return;
          const ix = it.x - this.x;
          const iz = it.z - this.z;
          // Wall normals point at the ball, so a thing toward a wall is against one.
          if (!walls.some((w) => ix * w.nx + iz * w.nz < 0)) return;
          const dy = this.radius - Math.min(CITY_PROPS[prop]!.h, this.radius);
          picked.push({ prop, index, dir: this.take(prop, it, -dy) });
        });
      }
    }

    const limit = CITY_HALF - this.radius;
    const edge = Math.abs(this.x) > limit || Math.abs(this.z) > limit;
    this.x = Math.max(-limit, Math.min(limit, this.x));
    this.z = Math.max(-limit, Math.min(limit, this.z));

    // Stuck inside something or wedged for a moment: hop to the nearest free spot.
    this.stuck = squeezed ? this.stuck + dt : 0;
    if (this.stuck > STUCK_TIME) this.unstick(1.5);
    else this.watchTrap(dt, dirX, dirZ, walls.length > 0 || edge);
    return picked;
  }

  /**
   * Walled in a pocket (between buildings and the map edge) too small to leave: the player keeps
   * trying different ways, touches walls, and gets nowhere. Then hop out, a bit farther each time.
   */
  private watchTrap(dt: number, dirX: number, dirZ: number, touching: boolean): void {
    const t = this.trap;
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.5 || Math.hypot(this.x - t.x, this.z - t.z) > this.radius * 2.5) {
      t.x = this.x;
      t.z = this.z;
      t.held = t.touch = t.sumX = t.sumZ = 0;
      return;
    }
    t.held += dt;
    if (touching) t.touch += dt;
    t.sumX += (dirX / len) * dt;
    t.sumZ += (dirZ / len) * dt;
    // Pushing one way only (like into a building on purpose) never counts.
    const tried = Math.hypot(t.sumX, t.sumZ) < t.held * 0.5;
    if (t.held > TRAP_TIME && t.touch > t.held * 0.3 && tried) {
      t.again = this.time - t.last < 8 ? t.again * 2 : 1;
      t.last = this.time;
      this.unstick(Math.min(40, 4 * t.again));
    }
  }

  private trap = { x: 0, z: 0, held: 0, touch: 0, sumX: 0, sumZ: 0, last: -99, again: 1 };

  /** Moves the ball to the closest spot at least `from` radii away where nothing too big stands, and makes it blink. */
  private unstick(from: number): void {
    const limit = CITY_HALF - this.radius;
    const fits = (x: number, z: number) => Math.abs(x) < limit && Math.abs(z) < limit && !this.covers(x, 0, z, this.radius * 1.1);
    search: for (let ring = 1; ring <= 40; ring++) {
      const out = this.radius * (from + ring * 0.5);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = this.x + Math.sin(a) * out;
        const z = this.z + Math.cos(a) * out;
        if (!fits(x, z)) continue;
        this.x = x;
        this.z = z;
        break search;
      }
      if (ring === 40) this.moveToFreeSpot();
    }
    this.vx = this.vz = 0;
    this.stuck = 0;
    Object.assign(this.trap, { x: this.x, z: this.z, held: 0, touch: 0, sumX: 0, sumZ: 0 });
    this.blink = BLINK_TIME;
    this.unstuck = true;
  }

  /** Picks up what the ball touches and pushes it out of what is too big. Returns those walls. */
  private collide(speed: number, picked: Pickup[]): Wall[] {
    const walls: Wall[] = [];
    for (let prop = 0; prop < CITY_PROPS.length; prop++) {
      if (this.isTiny(prop)) continue;
      const p = CITY_PROPS[prop]!;
      this.near(prop, this.x, this.z, this.radius * GRAB, (it, index) => {
        const c = Math.cos(it.yaw);
        const s = Math.sin(it.yaw);
        // Ball center in the item's own axes.
        const lx = (this.x - it.x) * c - (this.z - it.z) * s;
        const lz = (this.x - it.x) * s + (this.z - it.z) * c;
        const qx = Math.max(-p.w / 2, Math.min(p.w / 2, lx));
        const qz = Math.max(-p.d / 2, Math.min(p.d / 2, lz));
        const dy = this.radius - Math.min(p.h, this.radius);
        const reach = Math.sqrt(Math.max(0, this.radius ** 2 - dy ** 2));
        let ox = lx - qx;
        let oz = lz - qz;
        const gap = Math.hypot(ox, oz);

        if (p.size <= this.radius * 2) {
          // What is already stuck on sticks out past the ball and picks things up too,
          // and a low thing the ball rolls over is under that clutter.
          const grab = Math.max(this.radius * OVER, Math.sqrt(Math.max(0, (this.radius * GRAB) ** 2 - dy ** 2)));
          if (gap < grab) picked.push({ prop, index, dir: this.take(prop, it, -dy) });
          return;
        }
        if (gap >= reach) return;
        // Push the ball back out of the box.
        let depth = reach - gap;
        if (gap > 1e-9) {
          ox /= gap;
          oz /= gap;
        } else {
          const toX = p.w / 2 - Math.abs(lx);
          const toZ = p.d / 2 - Math.abs(lz);
          ox = toX < toZ ? Math.sign(lx) || 1 : 0;
          oz = toX < toZ ? 0 : Math.sign(lz) || 1;
          depth = reach + Math.min(toX, toZ);
        }
        const nx = ox * c + oz * s;
        const nz = -ox * s + oz * c;
        const into = this.vx * nx + this.vz * nz;
        this.impact = Math.max(this.impact, -into / speed);
        this.x += nx * depth;
        this.z += nz * depth;
        // Stop going into it; sliding along stays.
        if (into < 0) {
          this.vx -= into * nx;
          this.vz -= into * nz;
        }
        walls.push({ prop, index, nx, nz, inside: gap <= 1e-9 });
      });
    }
    return walls;
  }

  /** Flat distance from the ball's center to a thing's box. */
  private gapTo(prop: number, it: CityItem): number {
    const p = CITY_PROPS[prop]!;
    const c = Math.cos(it.yaw);
    const s = Math.sin(it.yaw);
    const lx = (this.x - it.x) * c - (this.z - it.z) * s;
    const lz = (this.x - it.x) * s + (this.z - it.z) * c;
    return Math.hypot(lx - Math.max(-p.w / 2, Math.min(p.w / 2, lx)), lz - Math.max(-p.d / 2, Math.min(p.d / 2, lz)));
  }

  private take(prop: number, it: CityItem, dy: number): [number, number, number] {
    it.alive = false;
    if (it.id !== undefined) this.clearedArea += this.sharedAreaOf.get(it.id) ?? 0;
    const dir: [number, number, number] = [it.x - this.x, dy, it.z - this.z];
    // Slow rollers grow faster and fast ones slower, so everyone gets to roll buildings.
    const help = Math.max(0.4, Math.min(8, (this.expected() / (this.radius * 2)) ** 0.65));
    this.radius = Math.cbrt(this.radius ** 3 + GROWTH * help * (CITY_PROPS[prop]!.size / 2) ** 3);
    return dir;
  }
}
