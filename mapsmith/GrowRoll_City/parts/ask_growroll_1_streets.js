// Streets: written by docs/map/build-city.mjs
export default {
  name: 'askgrowroll1Streets', label: '도로와 블록', desc: '64 m마다 도로가 지나가는 바닥. 차도, 인도, 횡단보도, 중앙선.',
  params: {
    nx: { label: '가로 블록', min: 1, max: 6, step: 1, default: 3, unit: '개' },
    nz: { label: '세로 블록', min: 1, max: 6, step: 1, default: 3, unit: '개' },
    alley: { type: 'bool', label: '골목 바닥', default: false },
  },
  build(p, ctx, kit) {
    const pos = [], col = [];
    const quad = (hex, y, x0, z0, x1, z1) => {
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
      const c = kit.hex(hex);
      for (let i = 0; i < 6; i++) col.push(...c);
    };
    for (let ix = 0; ix < p.nx; ix++) for (let iz = 0; iz < p.nz; iz++) {
      const cx = (ix - (p.nx - 1) / 2) * 64, cz = (iz - (p.nz - 1) / 2) * 64;
      const q = (hex, y, x0, z0, x1, z1) => quad(hex, y, cx + x0, cz + z0, cx + x1, cz + z1);
      q('#6f727a', 0, -32, -32, 32, 32);
      q('#d4d4cf', 0.02, -25, -25, 25, 25);
      q(p.alley ? '#cbb89d' : '#c9beab', 0.04, -22, -22, 22, 22);
      for (const s of [-1, 1]) {
        for (let a = -19; a < 19; a += 5) {
          q('#f8dd7c', 0.02, s > 0 ? 31.88 : -32, a, s > 0 ? 32 : -31.88, a + 2.6);
          q('#f8dd7c', 0.02, a, s > 0 ? 31.88 : -32, a + 2.6, s > 0 ? 32 : -31.88);
        }
        for (const e of [-1, 1]) for (let a = 0; a < 5; a++) {
          const x0 = s > 0 ? 25.35 + a * 1.4 : -26.05 - a * 1.4, z0 = e > 0 ? 21 : -24;
          q('#efefec', 0.02, x0, z0, x0 + 0.7, z0 + 3);
          q('#efefec', 0.02, z0, x0, z0 + 3, x0 + 0.7);
        }
      }
    }
    return { pieces: [{ mat: 'path', role: 'dress', outline: false, pos, col }] };
  },
};
