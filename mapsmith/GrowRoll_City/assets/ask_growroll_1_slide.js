// 미끄럼틀: written by docs/map/build-city.mjs
const MAT = {"cream":"woodEnd","red":"char","blue":"beam","yellow":"flowerYellow","orange":"rope"};
const PAINTS = [];
export default {
  name: 'askgrowroll1Slide', label: '미끄럼틀', category: 'prop', desc: '미끄럼틀 (실제 크기의 1/1)', params: {},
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
    put("yellow", kit.box(0.8, 0.08, 2.9), 0, 1, 0.85, [0.62, 0, 0]), ...both((s) => put("orange", kit.box(0.08, 0.3, 2.9), s * 0.42, 1.1, 0.85, [0.62, 0, 0])),
    box("red", 0.95, 0.08, 0.8, 0, 1.75, -0.7), ...both((s) => box("blue", 0.1, 2.5, 0.1, s * 0.45, 0, -1.05)), ...both((s) => box("blue", 0.1, 2.5, 0.1, s * 0.45, 0, -0.35)),
    ...[0, 1, 2, 3].map((i) => box("cream", 0.85, 0.07, 0.16, 0, 0.35 + i * 0.4, -1.75 + i * 0.2)), ...both((s) => put("blue", kit.box(0.07, 0.14, 1.95), s * 0.42, 0.95, -1.45, [-1.1, 0, 0])), roof("red", 1.3, 0.55, 1.1, 0, 2.5, -0.7),
  ];
    // The paint comes first, so the game can tell it apart.
    const byMat = new Map(paint ? [[paint, []]] : []);
    for (const q of list) {
      const m = q.c === 'PAINT' ? paint : MAT[q.c];
      if (!byMat.has(m)) byMat.set(m, []);
      for (const v of q.pos) byMat.get(m).push(v / 1);
    }
    return { parts: [...byMat].map(([mat, pos]) => ({ mat, pos })) };
  },
};
