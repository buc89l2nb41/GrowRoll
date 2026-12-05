/** Every sound is made by the browser; there are no audio files. */

type Voice = (s: CitySound, at: number) => void;

const note = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** What some things say when they stick to the ball. */
const VOICES: Record<string, Voice> = {
  duck: (s, t) => s.tone("square", 900, 620, 0.12, 0.06, t),
  pigeon: (s, t) => [0, 0.13].forEach((d) => s.tone("sine", 420, 520, 0.11, 0.12, t + d)),
  cat: (s, t) => {
    s.tone("sawtooth", 560, 900, 0.14, 0.05, t, 1500);
    s.tone("sawtooth", 900, 480, 0.24, 0.05, t + 0.13, 1300);
  },
  dog: (s, t) => [0, 0.17].forEach((d) => s.tone("sawtooth", 420, 190, 0.1, 0.12, t + d, 900)),
  bike: (s, t) => [0, 0.11].forEach((d) => s.tone("sine", 2300, 2280, 0.3, 0.06, t + d)),
  scooter: (s, t) => s.tone("sawtooth", 90, 210, 0.4, 0.1, t, 700),
  car: (s, t) => s.horn(t, 392, 494, 0.28),
  taxi: (s, t) => [0, 0.22].forEach((d) => s.horn(t + d, 440, 554, 0.15)),
  truck: (s, t) => s.horn(t, 262, 330, 0.4),
  bus: (s, t) => s.horn(t, 196, 247, 0.55),
  balloon: (s, t) => s.tone("sawtooth", 1200, 160, 0.5, 0.05, t, 2500),
  subway: (s, t) => [76, 72, 74, 67].forEach((n, i) => s.tone("triangle", note(n), note(n), 0.28, 0.1, t + i * 0.16)),
  dino: (s, t) => s.tone("sawtooth", 190, 60, 0.8, 0.18, t, 600),
  bigduck: (s, t) => [0, 0.3].forEach((d) => s.tone("square", 330, 190, 0.26, 0.09, t + d, 1400)),
  wheel: (s, t) => [72, 76, 79, 84].forEach((n, i) => s.tone("triangle", note(n), note(n), 0.2, 0.1, t + i * 0.1)),
  ufo: (s, t) => [0, 0.3, 0.6].forEach((d) => s.tone("sine", 500, 1300, 0.3, 0.09, t + d)),
};
/** Keep honking on the ball. */
const HONKS = ["taxi", "car", "bus", "truck", "scooter", "pigeon", "cat", "dog"];

const BEAT = 60 / 116 / 2;
/** Chords of the tune (two bars each): root and the notes the melody may use. */
const CHORDS = [
  [48, 60, 64, 67, 72, 76],
  [45, 60, 64, 69, 72, 76],
  [41, 60, 65, 69, 72, 77],
  [43, 59, 62, 67, 71, 74],
];
/** Eighths of a two-bar phrase on which the melody plays, as indexes into the chord. 0 rests. */
const PHRASES = [
  [3, 0, 4, 3, 0, 2, 3, 0, 4, 0, 5, 4, 0, 3, 2, 0],
  [2, 2, 0, 3, 0, 4, 0, 3, 5, 0, 4, 0, 3, 0, 0, 0],
];

export class CitySound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private music!: GainNode;
  private lastPop = 0;
  private combo = 0;
  private step = 0;
  private nextStep = 0;
  private nextHonk = 0;
  playing = false;

  constructor(private enabled: boolean) {
    // Browsers allow sound only after the first touch or key.
    const wake = () => {
      if (!this.ctx) this.start();
      else if (this.ctx.state === "suspended") void this.ctx.resume();
    };
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void this.ctx?.suspend();
      else void this.ctx?.resume();
    });
  }

  private start(): void {
    if (!window.AudioContext) return;
    this.ctx = new AudioContext();
    const squeeze = this.ctx.createDynamicsCompressor();
    squeeze.connect(this.ctx.destination);
    this.out = this.ctx.createGain();
    this.out.gain.value = this.enabled ? 0.8 : 0;
    this.out.connect(squeeze);
    this.music = this.ctx.createGain();
    this.music.gain.value = 0.5;
    this.music.connect(this.out);
  }

  get on(): boolean {
    return this.enabled;
  }

  set on(value: boolean) {
    this.enabled = value;
    if (this.ctx) this.out.gain.setTargetAtTime(value ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  /** One sliding note. `cut` softens it. */
  tone(type: OscillatorType, from: number, to: number, length: number, volume: number, at: number, cut = 0, into = this.out): void {
    const { ctx } = this;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    if (cut) {
      const filter = ctx.createBiquadFilter();
      filter.frequency.value = cut;
      osc.connect(filter).connect(gain);
    } else osc.connect(gain);
    gain.connect(into);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  horn(at: number, a: number, b: number, length: number): void {
    this.tone("square", a, a, length, 0.045, at, 1600);
    this.tone("square", b, b, length, 0.045, at, 1600);
  }

  private get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** Something stuck. `share` is its size against the ball's. */
  pickup(id: string, share: number, first: boolean): void {
    const t = this.now;
    if (t - this.lastPop > 0.045) {
      this.combo = t - this.lastPop < 0.7 ? Math.min(14, this.combo + 1) : 0;
      this.lastPop = t;
      const pitch = note(62 + [0, 2, 4, 7, 9][this.combo % 5]! + Math.floor(this.combo / 5) * 12);
      this.tone("sine", pitch * 0.7, pitch, 0.1, 0.1 + share * 0.1, t);
    }
    if (share > 0.75) this.tone("sine", 150, 48, 0.2, 0.3, t);
    if (first || share > 0.6) VOICES[id]?.(this, t + 0.05);
  }

  /** The ball ran into something too big. */
  thud(strength: number): void {
    this.tone("triangle", 120, 50, 0.14, strength * 0.35, this.now);
  }

  tick(): void {
    this.tone("square", 1150, 1150, 0.05, 0.05, this.now);
  }

  click(): void {
    this.tone("triangle", 520, 780, 0.07, 0.12, this.now);
  }

  /** Rising notes for good news. */
  cheer(big = false): void {
    (big ? [67, 72, 76, 79, 84, 88] : [72, 76, 79]).forEach((n, i) => this.tone("triangle", note(n), note(n), big ? 0.35 : 0.2, 0.16, this.now + i * 0.09));
  }

  ouch(): void {
    this.tone("sawtooth", 420, 70, 0.4, 0.18, this.now, 1200);
  }

  /** Plays the tune and lets stuck things honk. `stuck` tells what is on the ball. */
  update(stuck: (id: string) => boolean): void {
    const { ctx } = this;
    if (!ctx || ctx.state !== "running") return;
    if (this.playing && ctx.currentTime > this.nextHonk) {
      const loud = HONKS.filter(stuck);
      if (loud.length && this.nextHonk) VOICES[loud[Math.floor(Math.random() * loud.length)]!]!(this, ctx.currentTime);
      this.nextHonk = ctx.currentTime + 4 + Math.random() * 5;
    }
    // After a pause, go on from now instead of catching up.
    if (this.nextStep < ctx.currentTime - 0.3) this.nextStep = ctx.currentTime + 0.05;
    while (this.nextStep < ctx.currentTime + 0.15) {
      this.playStep(this.step++, this.nextStep);
      this.nextStep += BEAT;
    }
  }

  private playStep(step: number, at: number): void {
    const chord = CHORDS[Math.floor(step / 16) % CHORDS.length]!;
    const i = step % 16;
    const part = Math.floor(step / 64) % 4;
    const play = (n: number, length: number, volume: number, type: OscillatorType = "triangle") =>
      this.tone(type, note(n), note(n), length, volume, at, 0, this.music);
    // Oom-pah: bass on the beat, chord off the beat.
    if (i % 4 === 0) play(chord[0]! + (i % 8 ? 7 : 0) - 12, 0.28, 0.3);
    if (i % 4 === 2) for (const n of chord.slice(1, 4)) play(n, 0.08, 0.06);
    if (i % 2 === 1) this.tone("square", 6000, 5000, 0.02, 0.012, at, 0, this.music);
    const k = PHRASES[(Math.floor(step / 16) + part) % 2]![i]!;
    if (k && part !== 3) play(chord[k]! + 12, 0.22, 0.11, part === 1 ? "sine" : "triangle");
  }
}
