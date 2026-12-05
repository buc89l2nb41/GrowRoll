import * as THREE from "three";

/** FXSmith flipbooks in public/fx (editable sources: docs/fx/*.fxs.json). */
const FLIPBOOKS = {
  pickup: { url: "/fx/pickup_pop_flipbook.png", cols: 4, rows: 4, frames: 12, duration: 0.4, pool: 8 },
} as const;

export type EffectKind = keyof typeof FLIPBOOKS;

interface Slot {
  sprite: THREE.Sprite;
  map: THREE.Texture;
  time: number;
  follow: THREE.Vector3;
}

/** Plays flipbooks on camera-facing sprites. A full pool reuses its oldest slot. */
export class Effects {
  private pools: Record<EffectKind, Slot[]> = { pickup: [] };
  private next: Record<EffectKind, number> = { pickup: 0 };

  constructor(scene: THREE.Scene) {
    for (const kind of Object.keys(FLIPBOOKS) as EffectKind[]) {
      // The game stays playable without effects.
      this.load(kind, scene).catch((err) => console.warn(`[fx] ${kind} not loaded`, err));
    }
  }

  private async load(kind: EffectKind, scene: THREE.Scene): Promise<void> {
    const book = FLIPBOOKS[kind];
    const base = await new THREE.TextureLoader().loadAsync(book.url);
    base.colorSpace = THREE.SRGBColorSpace;
    // Mipmaps would bleed neighbouring frames into each other.
    base.generateMipmaps = false;
    base.minFilter = THREE.LinearFilter;
    base.repeat.set(1 / book.cols, 1 / book.rows);

    for (let i = 0; i < book.pool; i++) {
      // Clones share the image but keep their own frame offset.
      const map = base.clone();
      map.needsUpdate = true;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      sprite.visible = false;
      sprite.renderOrder = 10;
      scene.add(sprite);
      this.pools[kind].push({ sprite, map, time: 0, follow: sprite.position });
    }
  }

  /** `follow` is read every frame, so pass a live position to stick to a moving object. */
  play(kind: EffectKind, follow: THREE.Vector3, size: number): void {
    const pool = this.pools[kind];
    const slot = pool[this.next[kind]];
    if (!slot) return;
    this.next[kind] = (this.next[kind] + 1) % pool.length;
    slot.time = 0;
    slot.follow = follow;
    slot.sprite.scale.setScalar(size);
    slot.sprite.visible = true;
  }

  update(dt: number): void {
    for (const kind of Object.keys(FLIPBOOKS) as EffectKind[]) {
      const book = FLIPBOOKS[kind];
      for (const slot of this.pools[kind]) {
        if (!slot.sprite.visible) continue;
        const frame = Math.floor((slot.time / book.duration) * book.frames);
        slot.time += dt;
        if (frame >= book.frames) {
          slot.sprite.visible = false;
          continue;
        }
        slot.sprite.position.copy(slot.follow);
        slot.map.offset.set(
          (frame % book.cols) / book.cols,
          1 - (Math.floor(frame / book.cols) + 1) / book.rows,
        );
      }
    }
  }
}
