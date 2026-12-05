import * as THREE from "three";

/**
 * One texture for sign lettering and for what is printed on small things
 * (labels, ball patterns). Everything else samples its white corner.
 */
const ATLAS = 2048;
/** Pictures sit in a grid below the wide signs. */
const PICTURE_TOP = 620;
export const PICTURE_W = 384;
export const PICTURE_H = 192;
const FONT = `"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;

/** Just off white, so the printed part is not tinted. */
export const PRINTED = 0xfdfdfd;
export const BLANK_UV: [number, number] = [8 / ATLAS, 1 - 8 / ATLAS];

let atlas: CanvasRenderingContext2D | null = null;
/** Next free spot for wide boards (rows from the top) and tall ones (one row at the bottom). */
const shelf = { wide: [40, 0], tall: [0, 1400] };
const signs = new Map<string, [number, number]>();
const pictures = new Map<string, [number, number]>();

export function getAtlas(): CanvasRenderingContext2D {
  if (atlas) return atlas;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ATLAS;
  atlas = canvas.getContext("2d")!;
  atlas.fillStyle = "#fff";
  atlas.fillRect(0, 0, ATLAS, ATLAS);
  return atlas;
}

function drawSign(text: string, bg: string, fg: string, cw: number, ch: number): [number, number] {
  const ctx = getAtlas();
  const tall = ch > cw;
  const at = tall ? shelf.tall : shelf.wide;
  if (at[0]! + cw > ATLAS) {
    at[0] = 0;
    at[1]! += 68;
  }
  const [px, py] = at as [number, number];
  at[0]! += cw + 4;
  if (!tall && py + ch > PICTURE_TOP) console.warn("[city] sign texture is full");

  ctx.fillStyle = bg;
  ctx.fillRect(px, py, cw, ch);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const letters = [...text];
  const step = ch / letters.length;
  const size = tall ? Math.min(54, step * 0.92) : Math.min(50, (cw * 0.92) / letters.length);
  ctx.font = `900 ${size}px ${FONT}`;
  if (tall) letters.forEach((l, i) => ctx.fillText(l, px + cw / 2, py + step * (i + 0.53)));
  else ctx.fillText(text, px + cw / 2, py + ch * 0.54, cw * 0.94);
  return [px, py];
}

/** Moves uv from 0..1 into a rectangle of the atlas. */
function placeUv(g: THREE.BufferGeometry, px: number, py: number, w: number, h: number): void {
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (px + 2 + uv.getX(i) * (w - 4)) / ATLAS, 1 - (py + 2 + (1 - uv.getY(i)) * (h - 4)) / ATLAS);
  }
}

/** A lettered board facing +Z. Narrow boards stack their letters. */
export function signBoard(text: string, bg: string, fg: string, w: number, h: number): THREE.BufferGeometry {
  const tall = h > w;
  const cw = tall ? 64 : Math.round((64 * w) / h);
  const ch = tall ? Math.round((64 * h) / w) : 64;
  const key = [text, bg, fg, cw, ch].join();
  const at = signs.get(key) ?? drawSign(text, bg, fg, cw, ch);
  signs.set(key, at);
  const g = new THREE.PlaneGeometry(w, h);
  placeUv(g, at[0], at[1], cw, ch);
  return g;
}

/** Prints one of the pictures below on a shape whose uv runs from 0 to 1. */
export function printPicture(g: THREE.BufferGeometry, name: PictureName): THREE.BufferGeometry {
  let at = pictures.get(name);
  if (!at) {
    const perRow = Math.floor(ATLAS / PICTURE_W);
    const n = pictures.size;
    at = [(n % perRow) * PICTURE_W, PICTURE_TOP + Math.floor(n / perRow) * PICTURE_H];
    pictures.set(name, at);
    const ctx = getAtlas();
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.beginPath();
    ctx.rect(0, 0, PICTURE_W, PICTURE_H);
    ctx.clip();
    PICTURES[name](ctx);
    ctx.restore();
  }
  placeUv(g, at[0], at[1], PICTURE_W, PICTURE_H);
  return g;
}

// ---- Pictures, PICTURE_W x PICTURE_H
type Draw = (c: CanvasRenderingContext2D) => void;

const fill = (c: CanvasRenderingContext2D, color: string, x = 0, y = 0, w = PICTURE_W, h = PICTURE_H) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const text = (c: CanvasRenderingContext2D, s: string, color: string, size: number, x: number, y: number, width = 180) => {
  c.font = `900 ${size}px ${FONT}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(s, x, y, width);
};
const disc = (c: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry = rx) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};
/** A label goes around twice, so it can be read from both sides. */
const twice = (draw: (x: number) => void) => {
  draw(PICTURE_W * 0.25);
  draw(PICTURE_W * 0.75);
};

/** Colors every pixel by its direction, for pictures wrapped around a ball. */
function wrapBall(c: CanvasRenderingContext2D, color: (d: THREE.Vector3, u: number, v: number) => string): void {
  const d = new THREE.Vector3();
  for (let y = 0; y < PICTURE_H; y++) {
    for (let x = 0; x < PICTURE_W; x++) {
      const u = (x + 0.5) / PICTURE_W;
      const v = (y + 0.5) / PICTURE_H;
      d.setFromSphericalCoords(1, v * Math.PI, u * Math.PI * 2);
      fill(c, color(d, u, v), x, y, 1, 1);
    }
  }
}

/** The 12 black and 20 white patches of a soccer ball: [direction, distance of the patch from the center]. */
function soccerPatches(): [THREE.Vector3, number][] {
  const p = new THREE.IcosahedronGeometry(1, 0).attributes.position!;
  const patches: [THREE.Vector3, number][] = [];
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i);
  for (let i = 0; i < p.count; i++) {
    if (!patches.some(([q]) => q.distanceTo(corner(i)) < 0.01)) patches.push([corner(i), 0.939]);
  }
  for (let i = 0; i < p.count; i += 3) {
    patches.push([corner(i).add(corner(i + 1)).add(corner(i + 2)).normalize(), 0.915]);
  }
  return patches;
}

const PICTURES = {
  soccer: (c) => {
    const patches = soccerPatches();
    wrapBall(c, (d) => {
      let best = 0;
      let second = 0;
      let black = false;
      patches.forEach(([q, far], i) => {
        const s = d.dot(q) / far;
        if (s > best) {
          second = best;
          best = s;
          black = i < 12;
        } else if (s > second) second = s;
      });
      if (black) return "#23262e";
      return best - second < 0.018 ? "#8d939c" : "#fafafa";
    });
  },
  baseball: (c) => {
    fill(c, "#fffaf0");
    const at = (t: number) => {
      const d = new THREE.Vector3(
        0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t),
        0.866 * Math.sin(2 * t),
        0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t),
      );
      const s = new THREE.Spherical().setFromVector3(d);
      return { x: (((s.theta / Math.PI / 2 + 1) % 1) * PICTURE_W), y: (s.phi / Math.PI) * PICTURE_H, wide: 1 / Math.sin(s.phi) };
    };
    for (let i = 0; i < 900; i++) {
      const { x, y, wide } = at((i / 900) * Math.PI * 2);
      disc(c, "#d8342c", x, y, 2.6 * wide, 2.6);
    }
    for (let i = 0; i < 90; i++) {
      const a = at((i / 90) * Math.PI * 2);
      const b = at(((i + 0.2) / 90) * Math.PI * 2);
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      if (len > 40) continue;
      const nx = (-(b.y - a.y) / len) * 9;
      const ny = ((b.x - a.x) / len) * 9;
      c.strokeStyle = "#d8342c";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(a.x - nx * a.wide, a.y - ny);
      c.lineTo(a.x + nx * a.wide, a.y + ny);
      c.stroke();
    }
  },
  watermelon: (c) =>
    wrapBall(c, (_, u, v) => {
      const wave = Math.sin(v * 60) * 0.09 + Math.sin(v * 23) * 0.08;
      const stripe = Math.abs((((u * 9 + wave) % 1) + 1) % 1 - 0.5);
      return stripe < 0.17 ? "#1f5a2c" : "#63b04a";
    }),
  yogurt: (c) => {
    fill(c, "#f7d7a8");
    fill(c, "#e5483d", 0, 0, PICTURE_W, 20);
    fill(c, "#e5483d", 0, PICTURE_H - 20, PICTURE_W, 20);
    twice((x) => text(c, "요구르트", "#d1352b", 62, x, PICTURE_H * 0.52, 176));
  },
  can: (c) => {
    fill(c, "#ffffff");
    twice((x) => {
      disc(c, "#2f7fc4", x, PICTURE_H / 2, 84);
      disc(c, "#ffffff", x, PICTURE_H / 2, 74);
      text(c, "콜라", "#e5483d", 72, x, PICTURE_H * 0.5, 130);
    });
  },
  ramen: (c) => {
    fill(c, "#e5483d");
    fill(c, "#ffd24a", 0, 0, PICTURE_W, 24);
    twice((x) => {
      disc(c, "#fff4dc", x, PICTURE_H * 0.56, 86, 62);
      text(c, "컵라면", "#2b2d35", 56, x, PICTURE_H * 0.58, 150);
    });
  },
  noodles: (c) => {
    fill(c, "#e8862e");
    c.lineWidth = 9;
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = i % 2 ? "#ffd874" : "#f7c04f";
      c.beginPath();
      c.arc((i * 67) % PICTURE_W, (i * 41) % PICTURE_H, 22 + (i % 4) * 9, i, i + 3.6);
      c.stroke();
    }
    disc(c, "#ffffff", PICTURE_W * 0.5, PICTURE_H * 0.5, 88, 46);
    disc(c, "#ffb21f", PICTURE_W * 0.5, PICTURE_H * 0.5, 42, 23);
    for (const [x, y] of [[90, 50], [300, 60], [280, 150], [90, 140]] as const) disc(c, "#3f9a45", x, y, 16, 9);
  },
  cider: (c) => {
    fill(c, "#f6fbf4");
    fill(c, "#2f9a4e", 0, PICTURE_H - 30, PICTURE_W, 30);
    twice((x) => {
      text(c, "사이다", "#1f8a45", 60, x, PICTURE_H * 0.42, 170);
      disc(c, "#ffd24a", x + 70, 30, 13);
    });
  },
  battery: (c) => {
    fill(c, "#2b2d35");
    fill(c, "#e79a3c", 0, 0, PICTURE_W, 62);
    twice((x) => {
      text(c, "+", "#2b2d35", 76, x, 30);
      text(c, "힘센", "#ffffff", 70, x, 124, 150);
    });
  },
  coin: (c) => {
    fill(c, "#e8a92c");
    disc(c, "#ffd768", PICTURE_W / 2, PICTURE_H / 2, PICTURE_W * 0.43, PICTURE_H * 0.43);
    c.save();
    c.translate(PICTURE_W / 2, PICTURE_H / 2);
    c.scale(2, 1);
    text(c, "100", "#b8761a", 88, 0, 5, 140);
    c.restore();
  },
  cap: (c) => {
    fill(c, "#ffffff");
    c.save();
    c.translate(PICTURE_W / 2, PICTURE_H / 2);
    c.scale(2, 1);
    c.fillStyle = "#e5483d";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 32 : 76;
      c.lineTo(Math.sin((i * Math.PI) / 5) * r, -Math.cos((i * Math.PI) / 5) * r);
    }
    c.fill();
    c.restore();
  },
  bungeo: (c) => {
    fill(c, "#d98a3d");
    c.strokeStyle = "#a95f22";
    c.lineWidth = 7;
    for (let x = 0; x < 4; x++) {
      for (let y = 0; y < 5; y++) {
        c.beginPath();
        c.arc(142 + x * 34, 34 + y * 31 + (x % 2) * 15, 17, -Math.PI / 2, Math.PI / 2);
        c.stroke();
      }
    }
    c.beginPath();
    c.arc(60, PICTURE_H / 2, 70, -1.1, 1.1);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(310, PICTURE_H / 2 + (i - 1.5) * 18);
      c.lineTo(378, PICTURE_H / 2 + (i - 1.5) * 46);
      c.stroke();
    }
    disc(c, "#ffffff", 66, 70, 21);
    disc(c, "#2b2d35", 62, 72, 12);
  },
} satisfies Record<string, Draw>;

export type PictureName = keyof typeof PICTURES;
