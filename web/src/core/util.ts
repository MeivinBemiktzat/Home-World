// Small shared helpers: seeded random, noise, easing, formatting.

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type RNG = () => number;

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function randInt(r: RNG, min: number, max: number) {
  return Math.floor(r() * (max - min + 1)) + min;
}

export function pick<T>(r: RNG, arr: T[]): T {
  return arr[Math.floor(r() * arr.length)];
}

export function shuffleArr<T>(r: RNG, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Value noise on a tiling lattice. */
export class Noise2D {
  private perm: Float32Array;
  constructor(seed = 1, private size = 256) {
    const r = mulberry32(seed);
    this.perm = new Float32Array(size * size);
    for (let i = 0; i < this.perm.length; i++) this.perm[i] = r();
  }
  private v(x: number, y: number) {
    const s = this.size;
    x = ((x % s) + s) % s;
    y = ((y % s) + s) % s;
    return this.perm[y * s + x];
  }
  get(x: number, y: number) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    const a = this.v(xi, yi), b = this.v(xi + 1, yi), c = this.v(xi, yi + 1), d = this.v(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  fbm(x: number, y: number, oct = 4) {
    let f = 0, amp = 0.5, fr = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      f += this.get(x * fr, y * fr) * amp;
      norm += amp;
      amp *= 0.5;
      fr *= 2;
    }
    return f / norm;
  }
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const ease = {
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inCubic: (t: number) => t * t * t,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t: number) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  outBounce: (t: number) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

export function fmt(n: number): string {
  return Math.floor(n).toLocaleString('he-IL');
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function daysBetween(a: string, b: string): number {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  const da = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((db - da) / 86400000);
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shade(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => clamp(Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)), 0, 255);
  return '#' + [f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function nextFrame() {
  return new Promise<void>((r) => requestAnimationFrame(() => r()));
}

export class Emitter<T extends Record<string, any>> {
  private map: { [K in keyof T]?: Array<(p: T[K]) => void> } = {};
  on<K extends keyof T>(k: K, fn: (p: T[K]) => void) {
    (this.map[k] ||= []).push(fn);
    return () => this.off(k, fn);
  }
  off<K extends keyof T>(k: K, fn: (p: T[K]) => void) {
    const a = this.map[k];
    if (a) this.map[k] = a.filter((f) => f !== fn);
  }
  emit<K extends keyof T>(k: K, p: T[K]) {
    (this.map[k] || []).slice().forEach((f) => f(p));
  }
}
