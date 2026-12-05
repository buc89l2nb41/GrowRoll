// 목욕탕: written by docs/map/build-city.mjs
const MAT = {"glass":"buildingDark","steel":"rock","brick":"cliff","white":"building","concrete":"stone","navy":"crater"};
const PAINTS = ["rimAsh","grassBlade"];
export default {
  name: 'askgrowroll1Bath', label: '목욕탕', category: 'prop', desc: '목욕탕 (실제 크기의 1/3)', params: {},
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
    box("PAINT", 12, 8.4, 12), ...floors(12, 12, 4.2, 8, 2.6), box("glass", 3, 2.4, 0.1, 0, 0.1, 6), tube("brick", 0.8, 1.2, 17, -4, 0, -4), tube("white", 0.95, 1, 1.2, -4, 13, -4),
    box("concrete", 12.4, 0.5, 12.4, 0, 8.4), box("steel", 2, 1.2, 2, 3, 8.9, -2),
  ];
    // The paint comes first, so the game can tell it apart.
    const byMat = new Map(paint ? [[paint, []]] : []);
    for (const q of list) {
      const m = q.c === 'PAINT' ? paint : MAT[q.c];
      if (!byMat.has(m)) byMat.set(m, []);
      for (const v of q.pos) byMat.get(m).push(v / 3);
    }
    return { parts: [...byMat].map(([mat, pos]) => ({ mat, pos })) };
  },
};
