// 공룡 조형물: written by docs/map/build-city.mjs
const MAT = {"cream":"woodEnd","dark":"lamp","red":"char","white":"building"};
const PAINTS = ["grass","ash","rope"];
export default {
  name: 'askgrowroll1Dino', label: '공룡 조형물', category: 'prop', desc: '공룡 조형물 (실제 크기의 1/1.7)', params: {},
  build(p, rng, kit) {
    const put = (c, g, x = 0, y = 0, z = 0, r = [0, 0, 0], s = [1, 1, 1]) => ({ c, pos: kit.at(g, [x, y, z], r, s).pos });
    // y is the bottom of boxes and tubes, the middle of everything else
    const box = (c, w, h, d, x = 0, y = 0, z = 0) => put(c, kit.box(w, h, d), x, y + h / 2, z);
    const tube = (c, top, bottom, h, x = 0, y = 0, z = 0, n = 8) => put(c, kit.cylinder(top, bottom, h, n), x, y + h / 2, z);
    const round = [[0, 1], [0.6, 0.8], [0.95, 0.31], [0.95, -0.31], [0.6, -0.8], [0, -1]];
    const ball = (c, rx, ry, rz, x = 0, y = 0, z = 0) => put(c, kit.lathe(round, 9), x, y, z, [0, 0, 0], [rx, ry, rz]);
    const dot = (c, rx, ry, rz, x = 0, y = 0, z = 0) => put(c, kit.blob(rx, ry, rz), x, y, z);
    const roll = (c, r, w, x, y, z) => put(c, kit.cylinder(r, r, w, 8), x, y, z, [0, 0, Math.PI / 2]);
    const dial = (c, r, d, x, y, z) => put(c, kit.cylinder(r, r, d, 10), x, y, z, [Math.PI / 2, 0, 0]);
    const ring = (c, r, t, x, y, z) => put(c, kit.torus(r, t, 12, 4), x, y, z, [0, 0, Math.PI / 2]);
    const spike = (c, r, h, x, y, z, rx = 0) => put(c, kit.cone(r, h, 6), x, y, z, [rx, 0, 0]);
    const both = (f) => [f(1), f(-1)];
    const wheels = (r, w, x, z) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => roll('dark', r, w, a * x, r, b * z));
    const frame = (w, h, x, y, z) => box('glass', w, h, 0.12, x, y, z);
    const floors = (w, d, from, to, step, dim = 'navy') => {
      const rows = [];
      for (let y = from, i = 0; y + step * 0.5 < to; y += step, i++) rows.push(box(i % 3 === 1 ? dim : 'glass', w * 0.8, step * 0.45, d + 0.12, 0, y), box(i % 3 ? 'glass' : dim, w + 0.12, step * 0.45, d * 0.8, 0, y));
      return rows;
    };
    const roof = (c, w, h, d, x = 0, y = 0, z = 0) => {
      const a = [-w / 2, 0, d / 2], b = [w / 2, 0, d / 2], e = [w / 2, 0, -d / 2], f = [-w / 2, 0, -d / 2], l = [-w / 2, h, 0], r = [w / 2, h, 0];
      return put(c, { pos: [a, b, r, a, r, l, e, f, l, e, l, r, b, e, r, f, a, l, a, f, e, a, e, b].flat() }, x, y, z);
    };
    const paint = PAINTS.length ? PAINTS[Math.floor(rng.next() * PAINTS.length)] : null;
    const list = [
    ball("PAINT", 1.9, 1.7, 2.8, 0, 3.1, -0.4), ...both((s) => tube("PAINT", 0.6, 0.7, 2.4, s * 1.1, 0, 1)), ...both((s) => tube("PAINT", 0.6, 0.7, 2.4, s * 1.1, 0, -1.8)),
    ...[0, 1, 2, 3, 4].map((i) => ball("PAINT", 1 - i * 0.1, 1, 1 - i * 0.1, 0, 3.9 + i * 0.95, 1.9 + i * 0.28)), ball("PAINT", 0.85, 0.75, 1.15, 0, 8.4, 3.6),
    ...both((s) => ball("white", 0.2, 0.26, 0.22, s * 0.62, 8.75, 3.95)), ...both((s) => dot("dark", 0.1, 0.16, 0.14, s * 0.76, 8.75, 4.05)), box("cream", 1, 0.1, 0.1, 0, 8.1, 4.6),
    put("PAINT", kit.cone(0.95, 4, 8), 0, 3, -4.1, [-1.75, 0, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => spike("red", 0.35, 0.8, 0, [8.9, 7.4, 5.8, 5, 4.9, 4.2][i], [2.8, 2, 1, -0.2, -1.4, -2.6][i])),
  ];
    // The paint comes first, so the game can tell it apart.
    const byMat = new Map(paint ? [[paint, []]] : []);
    for (const q of list) {
      const m = q.c === 'PAINT' ? paint : MAT[q.c];
      if (!byMat.has(m)) byMat.set(m, []);
      for (const v of q.pos) byMat.get(m).push(v / 1.7);
    }
    return { parts: [...byMat].map(([mat, pos]) => ({ mat, pos })) };
  },
};
