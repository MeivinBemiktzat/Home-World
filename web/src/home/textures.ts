// Procedural texture factory. Every surface in the house is painted here on canvases
// (wood grain, parquet, marble, tiles, fabric, wallpaper, grass, roof tiles, paintings...)
// so the APK needs no image downloads and the look stays crisp.
import * as THREE from 'three';
import { Noise2D, mulberry32, hexToRgb, shade, clamp } from '../core/util';

const cache = new Map<string, THREE.Texture>();
let TEX_SIZE = 512;
let maxAniso = 4;

export function setTextureQuality(size: number, aniso: number) {
  TEX_SIZE = size;
  maxAniso = aniso;
}

const noiseA = new Noise2D(7, 256);
const noiseB = new Noise2D(19, 256);

function canvas(w = TEX_SIZE, h = TEX_SIZE) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(c: HTMLCanvasElement, srgb = true, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

function cached(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

/** Per-pixel painter with tileable fbm noise helpers. */
function paint(c: HTMLCanvasElement, fn: (x: number, y: number, u: number, v: number) => [number, number, number]) {
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(c.width, c.height);
  const d = img.data;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const [r, g, b] = fn(x, y, x / c.width, y / c.height);
      const i = (y * c.width + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  t = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const tile = (n: Noise2D, u: number, v: number, f: number, oct = 4) => n.fbm(u * f, v * f, oct);

// ---------------------------------------------------------------- wood

export function woodGrain(color: string, key = ''): THREE.Texture {
  return cached('wood:' + color + key, () => {
    const c = canvas();
    const base = hexToRgb(color), dark = hexToRgb(shade(color, -0.35)), light = hexToRgb(shade(color, 0.15));
    const S = c.width;
    paint(c, (x, y) => {
      const u = x / S, v = y / S;
      const warp = noiseA.fbm(u * 4, v * 32, 3) * 2.2;
      const ring = Math.sin((u * 26 + warp) * Math.PI * 2) * 0.5 + 0.5;
      const fine = noiseB.get(u * 180, v * 6);
      let col = mix(light, base, ring);
      col = mix(col, dark, Math.pow(1 - ring, 6) * 0.7 + fine * 0.18);
      return col;
    });
    return toTex(c);
  });
}

/** Floor boards. worn=true adds scratches, stains and gaps for the old house. */
export function planks(color: string, worn = false, boards = 6): THREE.Texture {
  return cached(`planks:${color}:${worn}:${boards}`, () => {
    const c = canvas();
    const S = c.width;
    const r = mulberry32(5);
    const bw = S / boards;
    const offsets: number[][] = [];
    const tints: number[][] = [];
    for (let i = 0; i < boards; i++) {
      offsets.push([r(), r() * 0.5 + 0.5]);
      tints.push([r() * 0.18 - 0.09, r() * 0.18 - 0.09]);
    }
    const base = hexToRgb(color);
    paint(c, (x, y) => {
      const bi = Math.floor(x / bw);
      const lx = (x % bw) / bw;
      const off = offsets[bi];
      const seam = ((y / S + off[0]) % 1) < 0.5 ? 0 : 1;
      const ly = ((y / S + off[0]) % 0.5) / 0.5;
      const tint = tints[bi][seam];
      const grain = noiseA.fbm(x / S * 30 + bi * 3, y / S * 2.5 + seam * 7, 3);
      const fine = noiseB.get(x / S * 220, y / S * 9 + bi * 11);
      let k = 1 + tint + (grain - 0.5) * 0.35 - fine * 0.12;
      if (worn) k *= 0.85 + noiseB.fbm(x / S * 6, y / S * 6, 3) * 0.3;
      let col: [number, number, number] = [base[0] * k, base[1] * k, base[2] * k];
      const edge = Math.min(lx, 1 - lx) * bw;
      const endEdge = Math.min(ly, 1 - ly) * (S / 2);
      if (edge < 1.6 || endEdge < 1.2) col = mix(col, [25, 15, 8], worn ? 0.85 : 0.6);
      if (worn) {
        const scratch = noiseA.get(x / S * 400, y / S * 3);
        if (scratch > 0.86) col = mix(col, [210, 190, 160], 0.35);
        const stain = noiseB.fbm(x / S * 3 + 9, y / S * 3, 4);
        if (stain > 0.62) col = mix(col, [40, 30, 20], (stain - 0.62) * 2.2);
      }
      return col;
    });
    return toTex(c);
  });
}

export function herringbone(color: string): THREE.Texture {
  return cached('herring:' + color, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    const r = mulberry32(3);
    ctx.fillStyle = shade(color, -0.4);
    ctx.fillRect(0, 0, S, S);
    const L = S / 4, W = L / 4;
    const grain = woodGrain(color, 'h').image as HTMLCanvasElement;
    for (let row = -8; row < 16; row++) {
      for (let col = -4; col < 8; col++) {
        for (let k = 0; k < 2; k++) {
          ctx.save();
          const bx = col * L + (k ? W : 0) + row * W;
          const by = row * W * 2 - col * L + (k ? 0 : 0);
          ctx.translate(bx + (k ? 0 : 0), by);
          ctx.rotate(k ? Math.PI / 4 : -Math.PI / 4);
          ctx.globalAlpha = 1;
          ctx.drawImage(grain, r() * (S - L), r() * (S - W), L, W, 1, 1, L - 2, W - 2);
          ctx.fillStyle = `rgba(${r() > 0.5 ? '255,240,220' : '40,20,10'},${r() * 0.12})`;
          ctx.fillRect(1, 1, L - 2, W - 2);
          ctx.restore();
        }
      }
    }
    return toTex(c);
  });
}

// ---------------------------------------------------------------- stone & tiles

export function marble(base: string, vein: string): THREE.Texture {
  return cached(`marble:${base}:${vein}`, () => {
    const c = canvas();
    const b = hexToRgb(base), v = hexToRgb(vein);
    const S = c.width;
    paint(c, (x, y) => {
      const u = x / S, w = y / S;
      const n = noiseA.fbm(u * 3, w * 3, 5);
      const t = Math.abs(Math.sin((u * 2 + w * 3 + n * 4) * Math.PI));
      const vein1 = Math.pow(1 - t, 18);
      const t2 = Math.abs(Math.sin((u * 5 - w * 2 + noiseB.fbm(u * 5, w * 5, 4) * 5) * Math.PI));
      const vein2 = Math.pow(1 - t2, 30) * 0.6;
      const cloud = noiseB.fbm(u * 6, w * 6, 4);
      let col = mix(b, mix(b, [255, 255, 255], 0.3), cloud);
      col = mix(col, v, clamp(vein1 + vein2, 0, 0.85));
      return col;
    });
    return toTex(c);
  });
}

export function tiles(color: string, grout: string, n = 4, opts: { checker?: string; worn?: boolean; marbleBase?: boolean } = {}): THREE.Texture {
  return cached(`tiles:${color}:${grout}:${n}:${opts.checker}:${opts.worn}:${opts.marbleBase}`, () => {
    const c = canvas();
    const S = c.width;
    const a = hexToRgb(color), g = hexToRgb(grout), ch = opts.checker ? hexToRgb(opts.checker) : a;
    const ts = S / n;
    const r = mulberry32(11);
    const tint: number[] = [];
    for (let i = 0; i < n * n; i++) tint.push(r() * 0.08 - 0.04);
    paint(c, (x, y) => {
      const ix = Math.floor(x / ts), iy = Math.floor(y / ts);
      const lx = x - ix * ts, ly = y - iy * ts;
      const gw = Math.max(2, ts * 0.035);
      if (lx < gw || ly < gw) return g;
      let base = (ix + iy) % 2 === 0 ? a : ch;
      const tt = 1 + tint[(iy % n) * n + (ix % n)];
      const cl = noiseA.fbm(x / S * 8, y / S * 8, 3);
      let col: [number, number, number] = [base[0] * tt, base[1] * tt, base[2] * tt];
      if (opts.marbleBase) {
        const vein = Math.pow(1 - Math.abs(Math.sin((x / S * 3 + noiseB.fbm(x / S * 4, y / S * 4, 4) * 3) * Math.PI)), 20);
        col = mix(col, [120, 120, 125], vein * 0.6);
      }
      col = mix(col, [255, 255, 255], (cl - 0.5) * 0.15);
      // bevel highlight
      if (lx < gw + 2 || ly < gw + 2) col = mix(col, [255, 255, 255], 0.25);
      if (opts.worn) {
        const dirt = noiseB.fbm(x / S * 5, y / S * 5, 4);
        if (dirt > 0.55) col = mix(col, [90, 80, 60], (dirt - 0.55) * 1.6);
        if (noiseA.get(x / S * 90, y / S * 90) > 0.93) col = mix(col, [60, 55, 50], 0.6);
      }
      return col;
    });
    return toTex(c);
  });
}

export function terrazzo(base: string): THREE.Texture {
  return cached('terrazzo:' + base, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    const r = mulberry32(21);
    const chips = ['#c9b8a6', '#8e8e8e', '#d9d2c5', '#b47a5a', '#6f7f86', '#ffffff', '#3d3d3d'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = chips[Math.floor(r() * chips.length)];
      const x = r() * S, y = r() * S, s = 2 + r() * 9;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + r();
        const rr = s * (0.6 + r() * 0.6);
        ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      ctx.fill();
    }
    return toTex(c);
  });
}

export function stoneSlabs(color: string): THREE.Texture {
  return cached('slabs:' + color, () => {
    const c = canvas();
    const S = c.width;
    const base = hexToRgb(color);
    const r = mulberry32(31);
    // Irregular flagstones via jittered voronoi
    const pts: [number, number, number][] = [];
    for (let i = 0; i < 18; i++) pts.push([r() * S, r() * S, r() * 0.25 - 0.12]);
    paint(c, (x, y) => {
      let d1 = 1e9, d2 = 1e9, tint = 0;
      for (const p of pts) {
        for (let ox = -1; ox <= 1; ox++)
          for (let oy = -1; oy <= 1; oy++) {
            const dx = x - (p[0] + ox * S), dy = y - (p[1] + oy * S);
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              tint = p[2];
            } else if (d < d2) d2 = d;
          }
      }
      const n = noiseA.fbm(x / S * 10, y / S * 10, 4);
      if (d2 - d1 < 4) return [70, 75, 60];
      const k = 1 + tint + (n - 0.5) * 0.3;
      return [base[0] * k, base[1] * k, base[2] * k];
    });
    return toTex(c);
  });
}

export function brick(color: string, mortar = '#cfc6b8'): THREE.Texture {
  return cached(`brick:${color}:${mortar}`, () => {
    const c = canvas();
    const S = c.width;
    const rows = 8, cols = 4;
    const bh = S / rows, bw = S / cols;
    const base = hexToRgb(color), m = hexToRgb(mortar);
    const r = mulberry32(9);
    const tint: number[] = [];
    for (let i = 0; i < rows * cols * 2; i++) tint.push(r() * 0.3 - 0.15);
    paint(c, (x, y) => {
      const row = Math.floor(y / bh);
      const off = row % 2 ? bw / 2 : 0;
      const col = Math.floor(((x + off) % S) / bw);
      const lx = (x + off) % bw, ly = y % bh;
      if (lx < 3 || ly < 3) return mix(m, [100, 100, 100], noiseB.get(x / 4, y / 4) * 0.3);
      const k = 1 + tint[row * cols + col] + (noiseA.fbm(x / S * 20, y / S * 20, 3) - 0.5) * 0.25;
      return [base[0] * k, base[1] * k, base[2] * k];
    });
    return toTex(c);
  });
}

export function plaster(color: string, worn = false): THREE.Texture {
  return cached(`plaster:${color}:${worn}`, () => {
    const c = canvas();
    const S = c.width;
    const base = hexToRgb(color);
    paint(c, (x, y) => {
      const n = noiseA.fbm(x / S * 12, y / S * 12, 4);
      let col: [number, number, number] = mix(base, [255, 255, 255], (n - 0.5) * 0.12);
      if (worn) {
        const stain = noiseB.fbm(x / S * 2.5, y / S * 2.5 + 3, 5);
        col = mix(col, [120, 100, 70], clamp((stain - 0.5) * 1.6, 0, 0.55));
        const crack = Math.abs(noiseA.fbm(x / S * 4 + 20, y / S * 4, 5) - 0.5);
        if (crack < 0.006) col = mix(col, [60, 50, 40], 0.8);
        const peel = noiseB.fbm(x / S * 7 + 50, y / S * 7, 3);
        if (peel > 0.7) col = mix(col, [170, 160, 145], 0.7);
        // rising damp near the bottom of the texture
        const damp = clamp((y / S - 0.75) * 3, 0, 1) * noiseA.fbm(x / S * 6, y / S * 3, 3);
        col = mix(col, [95, 85, 65], damp * 0.6);
      }
      return col;
    });
    return toTex(c);
  });
}

// ---------------------------------------------------------------- wall coverings

export function stripes(c1: string, c2: string, n = 8): THREE.Texture {
  return cached(`stripes:${c1}:${c2}:${n}`, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = c2;
    const w = S / n;
    for (let i = 0; i < n; i += 2) ctx.fillRect(i * w + w * 0.2, 0, w * 0.6, S);
    ctx.fillStyle = shade(c2, -0.1);
    for (let i = 0; i < n; i += 2) {
      ctx.fillRect(i * w + w * 0.2, 0, 2, S);
      ctx.fillRect(i * w + w * 0.8 - 2, 0, 2, S);
    }
    addPaperGrain(ctx, S);
    return toTex(c);
  });
}

function addPaperGrain(ctx: CanvasRenderingContext2D, S: number) {
  const img = ctx.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 8;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

export function floralPaper(bg: string, fg: string): THREE.Texture {
  return cached(`floral:${bg}:${fg}`, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);
    const cell = S / 4;
    for (let iy = 0; iy < 4; iy++)
      for (let ix = 0; ix < 4; ix++) {
        const cx = ix * cell + (iy % 2 ? cell / 2 : 0) + cell / 2;
        const cy = iy * cell + cell / 2;
        for (const dx of [0, -S, S]) drawFlower(ctx, cx + dx, cy, cell * 0.32, fg);
      }
    addPaperGrain(ctx, S);
    return toTex(c);
  });
}

function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, s * 0.5, s * 0.22, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = shade(col, -0.25);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shade(col, 0.2);
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.moveTo(-s * 1.1, s * 1.1);
  ctx.quadraticCurveTo(-s * 0.5, s * 0.6, -s * 0.15, s * 0.15);
  ctx.stroke();
  ctx.restore();
}

export function geoPaper(bg: string, fg: string): THREE.Texture {
  return cached(`geo:${bg}:${fg}`, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = fg;
    ctx.lineWidth = S / 160;
    const n = 6, cs = S / n;
    for (let iy = -1; iy <= n; iy++)
      for (let ix = -1; ix <= n; ix++) {
        const cx = ix * cs + cs / 2, cy = iy * cs + cs / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - cs / 2);
        ctx.lineTo(cx + cs / 2, cy);
        ctx.lineTo(cx, cy + cs / 2);
        ctx.lineTo(cx - cs / 2, cy);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, cs * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = fg;
        ctx.fill();
      }
    addPaperGrain(ctx, S);
    return toTex(c);
  });
}

export function woodPanel(color: string): THREE.Texture {
  return cached('panel:' + color, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    const g = woodGrain(color, 'p').image as HTMLCanvasElement;
    ctx.save();
    ctx.translate(S, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(g, 0, 0, S, S);
    ctx.restore();
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = (i * S) / n;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x, 0, 3, S);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 3, 0, 2, S);
    }
    return toTex(c);
  });
}

// ---------------------------------------------------------------- textiles

export function fabric(color: string, kind: 'weave' | 'velvet' | 'linen' | 'knit' = 'weave'): THREE.Texture {
  return cached(`fabric:${color}:${kind}`, () => {
    const c = canvas(256, 256);
    const S = c.width;
    const base = hexToRgb(color);
    paint(c, (x, y) => {
      let k = 1;
      if (kind === 'weave') {
        const a = Math.sin(x * 1.6) * Math.sin(y * 1.6);
        k = 1 + a * 0.08 + (noiseA.get(x / 3, y / 3) - 0.5) * 0.08;
      } else if (kind === 'velvet') {
        k = 1 + (noiseA.fbm(x / S * 6, y / S * 6, 4) - 0.5) * 0.3;
      } else if (kind === 'linen') {
        k = 1 + (noiseB.get(x / 1.5, y / 40) - 0.5) * 0.14 + (noiseB.get(x / 40, y / 1.5) - 0.5) * 0.14;
      } else {
        const vx = Math.abs(((x % 8) - 4) / 4), vy = ((y + vx * 4) % 6) / 6;
        k = 0.92 + vy * 0.16;
      }
      return [base[0] * k, base[1] * k, base[2] * k];
    });
    return toTex(c);
  });
}

export function rugPattern(style: number, c1: string, c2: string, c3: string): THREE.Texture {
  return cached(`rug:${style}:${c1}:${c2}:${c3}`, () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, S, S);
    if (style === 0) {
      // persian-like medallion
      ctx.strokeStyle = c2;
      ctx.lineWidth = S * 0.04;
      ctx.strokeRect(S * 0.05, S * 0.05, S * 0.9, S * 0.9);
      ctx.lineWidth = S * 0.012;
      ctx.strokeStyle = c3;
      ctx.strokeRect(S * 0.1, S * 0.1, S * 0.8, S * 0.8);
      ctx.save();
      ctx.translate(S / 2, S / 2);
      for (let r = 5; r > 0; r--) {
        ctx.fillStyle = r % 2 ? c2 : c3;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2;
          const rr = (r / 5) * S * 0.28 * (i % 2 ? 0.75 : 1);
          ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.fill();
      }
      ctx.restore();
      for (const [x, y] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
        ctx.fillStyle = c3;
        ctx.beginPath();
        ctx.arc(x * S, y * S, S * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(x * S, y * S, S * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 1) {
      // modern stripes
      const n = 7;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = [c1, c2, c3][i % 3];
        ctx.fillRect(0, (i * S) / n, S, S / n - S * 0.01);
      }
    } else if (style === 2) {
      // geometric diamonds
      ctx.fillStyle = c2;
      const n = 6;
      for (let iy = 0; iy < n; iy++)
        for (let ix = 0; ix < n; ix++) {
          const cx = (ix + 0.5) * (S / n), cy = (iy + 0.5) * (S / n), s = S / n / 2.2;
          ctx.fillStyle = (ix + iy) % 2 ? c2 : c3;
          ctx.beginPath();
          ctx.moveTo(cx, cy - s);
          ctx.lineTo(cx + s, cy);
          ctx.lineTo(cx, cy + s);
          ctx.lineTo(cx - s, cy);
          ctx.fill();
        }
    } else {
      // round concentric
      for (let r = 8; r > 0; r--) {
        ctx.fillStyle = [c1, c2, c3][r % 3];
        ctx.beginPath();
        ctx.arc(S / 2, S / 2, (r / 8) * S * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // pile texture
    const img = ctx.getImageData(0, 0, S, S);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const p = i / 4, x = p % S, y = Math.floor(p / S);
      const n = (noiseA.get(x / 1.3, y / 1.3) - 0.5) * 30;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c, true, false);
  });
}

// ---------------------------------------------------------------- outdoor

export function grass(lush = true): THREE.Texture {
  return cached('grass:' + lush, () => {
    const c = canvas();
    const S = c.width;
    const g1: [number, number, number] = lush ? [70, 128, 45] : [150, 140, 80];
    const g2: [number, number, number] = lush ? [110, 165, 60] : [175, 160, 95];
    const dirt: [number, number, number] = lush ? [85, 70, 40] : [120, 100, 70];
    paint(c, (x, y) => {
      const n = noiseA.fbm(x / S * 8, y / S * 8, 5);
      const blades = noiseB.get(x / 1.2, y / 4);
      let col = mix(g1, g2, n * 1.2 - 0.1 + blades * 0.25);
      const patch = noiseB.fbm(x / S * 3 + 7, y / S * 3, 4);
      if (patch > (lush ? 0.7 : 0.55)) col = mix(col, dirt, (patch - (lush ? 0.7 : 0.55)) * 3);
      return col;
    });
    return toTex(c);
  });
}

export function gravel(): THREE.Texture {
  return cached('gravel', () => {
    const c = canvas();
    const ctx = c.getContext('2d')!;
    const S = c.width;
    ctx.fillStyle = '#9b8f7d';
    ctx.fillRect(0, 0, S, S);
    const r = mulberry32(2);
    for (let i = 0; i < 6000; i++) {
      const v = 120 + r() * 110;
      ctx.fillStyle = `rgb(${v},${v * 0.95},${v * 0.86})`;
      ctx.beginPath();
      ctx.ellipse(r() * S, r() * S, 1 + r() * 3, 1 + r() * 2.5, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c);
  });
}

export function roofTiles(color: string, worn = false): THREE.Texture {
  return cached(`roof:${color}:${worn}`, () => {
    const c = canvas();
    const S = c.width;
    const base = hexToRgb(color);
    const rows = 8, cols = 6;
    const r = mulberry32(4);
    const tint: number[] = [];
    const missing: boolean[] = [];
    for (let i = 0; i < rows * cols; i++) {
      tint.push(r() * 0.25 - 0.12);
      missing.push(worn && r() > 0.9);
    }
    paint(c, (x, y) => {
      const rh = S / rows, cw = S / cols;
      const row = Math.floor(y / rh);
      const off = row % 2 ? cw / 2 : 0;
      const col = Math.floor(((x + off) % S) / cw);
      const lx = ((x + off) % cw) / cw, ly = (y % rh) / rh;
      const idx = row * cols + col;
      if (missing[idx]) return [60, 45, 35];
      const curve = Math.sin(lx * Math.PI);
      let k = 0.7 + curve * 0.4 + tint[idx];
      k *= 1 - Math.pow(ly, 4) * 0.5;
      if (lx < 0.03) k *= 0.5;
      let col3: [number, number, number] = [base[0] * k, base[1] * k, base[2] * k];
      if (worn) {
        const moss = noiseA.fbm(x / S * 6, y / S * 6, 4);
        if (moss > 0.6) col3 = mix(col3, [70, 85, 40], (moss - 0.6) * 2.2);
      }
      return col3;
    });
    return toTex(c);
  });
}

/** Landscape painting (hills, sky, sun) - no figures. */
export function painting(seed: number): THREE.Texture {
  return cached('painting:' + seed, () => {
    const c = canvas(256, 192);
    const ctx = c.getContext('2d')!;
    const r = mulberry32(seed * 97 + 1);
    const skies = [['#7ec8f0', '#fce9c0'], ['#f6a35a', '#fde3a7'], ['#5b7bd5', '#c8d9ff'], ['#9ad3c9', '#f7f1d9']];
    const sky = skies[seed % skies.length];
    const g = ctx.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, sky[0]);
    g.addColorStop(1, sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = 'rgba(255,250,220,0.9)';
    ctx.beginPath();
    ctx.arc(60 + r() * 140, 40 + r() * 30, 14 + r() * 8, 0, Math.PI * 2);
    ctx.fill();
    const hills = ['#6a9a5b', '#4f7f47', '#3c6338', '#2c4a2b'];
    for (let h = 0; h < 4; h++) {
      ctx.fillStyle = hills[h];
      ctx.beginPath();
      ctx.moveTo(0, 192);
      const baseY = 100 + h * 22;
      for (let x = 0; x <= 256; x += 8) ctx.lineTo(x, baseY - Math.sin(x / (30 + h * 10) + r() * 0.3 + h) * (12 + r() * 6));
      ctx.lineTo(256, 192);
      ctx.fill();
    }
    // a few trees
    for (let i = 0; i < 6; i++) {
      const x = r() * 256, y = 130 + r() * 40;
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(x - 1.5, y, 3, 10);
      ctx.fillStyle = '#2f5a2a';
      ctx.beginPath();
      ctx.arc(x, y, 7 + r() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // brush strokes
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 300; i++) {
      ctx.strokeStyle = r() > 0.5 ? '#fff' : '#000';
      ctx.beginPath();
      const x = r() * 256, y = r() * 192;
      ctx.moveTo(x, y);
      ctx.lineTo(x + r() * 10 - 5, y + r() * 4 - 2);
      ctx.stroke();
    }
    return toTex(c, true, false);
  });
}

/** Spines of a row of books, for shelves. */
export function bookSpines(seed: number): THREE.Texture {
  return cached('books:' + seed, () => {
    const c = canvas(256, 64);
    const ctx = c.getContext('2d')!;
    const r = mulberry32(seed);
    const cols = ['#7b1e1e', '#1e3a7b', '#2f5d33', '#5a3a1a', '#222', '#6b4f1d', '#3c2a5a', '#8a6a2a', '#0f3f4f'];
    let x = 0;
    while (x < 256) {
      const w = 8 + r() * 12;
      const h = 44 + r() * 20;
      const col = cols[Math.floor(r() * cols.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x, 64 - h, w - 1, h);
      ctx.fillStyle = 'rgba(230,190,90,0.85)';
      ctx.fillRect(x + 1, 64 - h + 6, w - 3, 2);
      ctx.fillRect(x + 1, 64 - 10, w - 3, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 1, 64 - h, 2, h);
      x += w;
    }
    return toTex(c, true, false);
  });
}

export function radialGlow(color = '#ffffff'): THREE.Texture {
  return cached('glow:' + color, () => {
    const c = canvas(128, 128);
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(0.3, color + 'aa');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return toTex(c, true, false);
  });
}

export function leafTexture(color: string): THREE.Texture {
  return cached('leaf:' + color, () => {
    const c = canvas(128, 128);
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, shade(color, 0.25));
    g.addColorStop(1, shade(color, -0.25));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(64, 4);
    ctx.bezierCurveTo(120, 30, 110, 100, 64, 124);
    ctx.bezierCurveTo(18, 100, 8, 30, 64, 4);
    ctx.fill();
    ctx.strokeStyle = shade(color, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 10);
    ctx.lineTo(64, 120);
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(64, 25 + i * 15);
      ctx.lineTo(40 - i, 15 + i * 15);
      ctx.moveTo(64, 25 + i * 15);
      ctx.lineTo(88 + i, 15 + i * 15);
    }
    ctx.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

export function water(): THREE.Texture {
  return cached('water', () => {
    const c = canvas(256, 256);
    const S = 256;
    paint(c, (x, y) => {
      const n = noiseA.fbm(x / S * 6, y / S * 6, 4);
      const caust = Math.pow(1 - Math.abs(Math.sin(noiseB.fbm(x / S * 8, y / S * 8, 3) * 12)), 6);
      return mix([40, 120, 170], [190, 235, 255], n * 0.4 + caust * 0.5);
    });
    return toTex(c);
  });
}

export function dirtGround(): THREE.Texture {
  return cached('dirt', () => {
    const c = canvas();
    const S = c.width;
    paint(c, (x, y) => {
      const n = noiseA.fbm(x / S * 10, y / S * 10, 5);
      const pebble = noiseB.get(x / 3, y / 3) > 0.82 ? 0.25 : 0;
      return mix([95, 72, 48], [140, 110, 75], n + pebble);
    });
    return toTex(c);
  });
}

export function soil(): THREE.Texture {
  return cached('soil', () => {
    const c = canvas(256, 256);
    const S = 256;
    paint(c, (x, y) => {
      const n = noiseA.fbm(x / S * 14, y / S * 14, 4);
      return mix([45, 30, 20], [90, 62, 40], n);
    });
    return toTex(c);
  });
}

/** Desert sand with soft ripples. */
export function sand(base = '#e3c992'): THREE.Texture {
  return cached('sand:' + base, () => {
    const c = canvas();
    const S = c.width;
    const b = hexToRgb(base);
    const lo: [number, number, number] = [b[0] * 0.82, b[1] * 0.8, b[2] * 0.76];
    const hi: [number, number, number] = [Math.min(255, b[0] * 1.08), Math.min(255, b[1] * 1.08), Math.min(255, b[2] * 1.06)];
    paint(c, (x, y) => {
      const n = noiseA.fbm(x / S * 6, y / S * 6, 5);
      const ripple = Math.sin((y / S) * Math.PI * 2 * 14 + noiseB.fbm(x / S * 3, y / S * 3, 3) * 9) * 0.5 + 0.5;
      const grain = noiseB.get(x / 1.3, y / 1.3) * 0.18;
      return mix(lo, hi, n * 0.7 + ripple * 0.25 + grain);
    });
    return toTex(c);
  });
}

/** Flat roof membrane / screed with joints (Israeli flat roofs). */
export function flatRoof(color: string): THREE.Texture {
  return cached('flatroof:' + color, () => {
    const c = canvas();
    const S = c.width;
    const b = hexToRgb(color);
    paint(c, (x, y, u, v) => {
      const n = noiseA.fbm(u * 9, v * 9, 4);
      const joint = (x % (S / 2) < 3 || y % (S / 2) < 3) ? 0.82 : 1;
      const k = (0.9 + n * 0.18) * joint;
      return [b[0] * k, b[1] * k, b[2] * k];
    });
    return toTex(c);
  });
}
