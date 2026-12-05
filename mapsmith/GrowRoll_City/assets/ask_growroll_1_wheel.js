// 대관람차: written by docs/map/build-city.mjs
const MAT = {"red":"char","yellow":"flowerYellow","white":"building","concrete":"stone","navy":"crater","orange":"rope","lit":"lampGlow","paintTeal":"ash"};
const PAINTS = [];
export default {
  name: 'askgrowroll1Wheel', label: '대관람차', category: 'prop', desc: '대관람차 (실제 크기의 1/6.1)', params: {},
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
    ...both((s) => ring("white", 15, 0.5, s * 1.4, 18.5, 0)), ...[0, 1, 2, 3].map((i) => put("white", kit.box(0.5, 30, 0.5), 0, 18.5, 0, [(i * Math.PI) / 4, 0, 0])), roll("red", 1.6, 4.6, 0, 18.5, 0),
    ...both((s) => put("navy", kit.box(0.9, 20.5, 0.9), s * 2.6, 9.4, 4, [-0.42, 0, 0])), ...both((s) => put("navy", kit.box(0.9, 20.5, 0.9), s * 2.6, 9.4, -4, [0.42, 0, 0])), box("concrete", 7, 0.6, 19),
    ...Array.from({ length: 12 }, (_, i) => ball(["red", "yellow", "paintTeal", "orange"][i % 4], 1.5, 1.6, 1.5, 0, 18.5 + Math.cos(i * 0.5236) * 15, Math.sin(i * 0.5236) * 15)), dot("lit", 0.9, 0.9, 0.9, 2.8, 18.5, 0),
  ];
    // The paint comes first, so the game can tell it apart.
    const byMat = new Map(paint ? [[paint, []]] : []);
    for (const q of list) {
      const m = q.c === 'PAINT' ? paint : MAT[q.c];
      if (!byMat.has(m)) byMat.set(m, []);
      for (const v of q.pos) byMat.get(m).push(v / 6.1);
    }
    return { parts: [...byMat].map(([mat, pos]) => ({ mat, pos })) };
  },
};
