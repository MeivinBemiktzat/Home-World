import { spriteCanvas } from '../assets/art';
// Pre-rendered high-resolution sprites for pieces, specials and blockers (drawn once per cell size).
import { shade } from '../core/util';

export const COLOR_HEX = ['#ff3b4f', '#2f8cff', '#34c759', '#ffcc22', '#a95cff', '#ff8a1e'];
export const COLOR_NAMES = ['תפוחים', 'טיפות', 'עלים', 'כוכבים', 'יהלומים', 'כדורים'];
/** illustrated sprite for each piece colour */
export const PIECE_ART = ['p_apple', 'p_drop', 'p_leaf', 'p_star', 'p_gem', 'p_orange'];

export type SpecialKind = 'none' | 'rowRocket' | 'colRocket' | 'bomb' | 'rainbow' | 'plane';

function mk(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function gloss(ctx: CanvasRenderingContext2D, s: number, path: () => void, base: string) {
  // body gradient
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, shade(base, 0.35));
  g.addColorStop(0.5, base);
  g.addColorStop(1, shade(base, -0.45));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = s * 0.06;
  ctx.shadowOffsetY = s * 0.04;
  path();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  // rim
  path();
  ctx.lineWidth = s * 0.035;
  ctx.strokeStyle = shade(base, -0.55);
  ctx.stroke();
  // inner glow
  ctx.save();
  path();
  ctx.clip();
  const rg = ctx.createRadialGradient(s * 0.5, s * 0.62, s * 0.05, s * 0.5, s * 0.6, s * 0.5);
  rg.addColorStop(0, shade(base, 0.25) + 'aa');
  rg.addColorStop(1, shade(base, 0.25) + '00');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, s, s);
  // top highlight
  const hg = ctx.createLinearGradient(0, s * 0.1, 0, s * 0.5);
  hg.addColorStop(0, 'rgba(255,255,255,0.75)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.ellipse(s * 0.45, s * 0.3, s * 0.26, s * 0.14, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // sparkle
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(s * 0.33, s * 0.27, s * 0.035, 0, Math.PI * 2);
  ctx.fill();
}

function piece(color: number, s: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  const base = COLOR_HEX[color];
  const p = s * 0.12;
  const cx = s / 2, cy = s / 2;
  const R = s / 2 - p;
  let path: () => void;
  switch (color) {
    case 0: // heart
      path = () => {
        ctx.beginPath();
        ctx.moveTo(cx, s - p * 1.1);
        ctx.bezierCurveTo(p * 0.2, s * 0.58, p * 0.4, p * 1.2, cx - R * 0.48, p * 1.15);
        ctx.bezierCurveTo(cx - R * 0.15, p * 1.1, cx, p * 1.9, cx, s * 0.3);
        ctx.bezierCurveTo(cx, p * 1.9, cx + R * 0.15, p * 1.1, cx + R * 0.48, p * 1.15);
        ctx.bezierCurveTo(s - p * 0.4, p * 1.2, s - p * 0.2, s * 0.58, cx, s - p * 1.1);
        ctx.closePath();
      };
      break;
    case 1: // drop
      path = () => {
        ctx.beginPath();
        ctx.moveTo(cx, p * 0.6);
        ctx.bezierCurveTo(cx + R * 0.3, s * 0.3, s - p, s * 0.48, s - p, s * 0.62);
        ctx.arc(cx, s * 0.62, R * 0.98, 0, Math.PI, false);
        ctx.bezierCurveTo(p, s * 0.48, cx - R * 0.3, s * 0.3, cx, p * 0.6);
        ctx.closePath();
      };
      break;
    case 2: // leaf
      path = () => {
        ctx.beginPath();
        ctx.moveTo(p, s - p);
        ctx.bezierCurveTo(p, s * 0.35, s * 0.35, p, s - p, p);
        ctx.bezierCurveTo(s - p, s * 0.65, s * 0.65, s - p, p, s - p);
        ctx.closePath();
      };
      break;
    case 3: // star
      path = () => {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const rr = i % 2 ? R * 0.5 : R * 1.05;
          ctx.lineTo(cx + Math.cos(a) * rr, cy + 0.04 * s + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.lineJoin = 'round';
      };
      break;
    case 4: // diamond gem
      path = () => {
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.55, p * 1.2);
        ctx.lineTo(cx + R * 0.55, p * 1.2);
        ctx.lineTo(s - p * 0.8, s * 0.38);
        ctx.lineTo(cx, s - p * 0.8);
        ctx.lineTo(p * 0.8, s * 0.38);
        ctx.closePath();
      };
      break;
    default: // round gem
      path = () => {
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.98, 0, Math.PI * 2);
      };
  }
  gloss(ctx, s, path, base);
  if (color === 4) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = s * 0.02;
    ctx.beginPath();
    ctx.moveTo(p * 0.8, s * 0.38);
    ctx.lineTo(s - p * 0.8, s * 0.38);
    ctx.moveTo(cx - R * 0.25, s * 0.38);
    ctx.lineTo(cx, s - p);
    ctx.lineTo(cx + R * 0.25, s * 0.38);
    ctx.stroke();
  }
  if (color === 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = s * 0.025;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  return c;
}

function rocket(s: number, vertical: boolean): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  ctx.translate(s / 2, s / 2);
  if (vertical) ctx.rotate(Math.PI / 2);
  // two rockets back to back
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    const L = s * 0.42, W = s * 0.2;
    const g = ctx.createLinearGradient(0, -W, 0, W);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#e8ecf3');
    g.addColorStop(1, '#9aa4b5');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s * 0.03, -W * 0.8);
    ctx.lineTo(L - W, -W * 0.8);
    ctx.quadraticCurveTo(L, -W * 0.5, L + s * 0.03, 0);
    ctx.quadraticCurveTo(L, W * 0.5, L - W, W * 0.8);
    ctx.lineTo(s * 0.03, W * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = s * 0.02;
    ctx.strokeStyle = '#4a5468';
    ctx.stroke();
    ctx.fillStyle = '#ff3b4f';
    ctx.beginPath();
    ctx.moveTo(L - W * 0.9, -W * 0.78);
    ctx.quadraticCurveTo(L, -W * 0.5, L + s * 0.03, 0);
    ctx.quadraticCurveTo(L, W * 0.5, L - W * 0.9, W * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2f8cff';
    ctx.beginPath();
    ctx.arc(L * 0.55, 0, W * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff3b4f';
    ctx.beginPath();
    ctx.moveTo(s * 0.06, -W * 0.8);
    ctx.lineTo(s * 0.12, -W * 1.5);
    ctx.lineTo(s * 0.2, -W * 0.8);
    ctx.moveTo(s * 0.06, W * 0.8);
    ctx.lineTo(s * 0.12, W * 1.5);
    ctx.lineTo(s * 0.2, W * 0.8);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

function bomb(s: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  const cx = s / 2, cy = s * 0.56, R = s * 0.32;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = s * 0.06;
  ctx.shadowOffsetY = s * 0.04;
  const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.4, R * 0.1, cx, cy, R);
  g.addColorStop(0, '#6a6f86');
  g.addColorStop(0.5, '#2a2d3d');
  g.addColorStop(1, '#0d0e15');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#c9a25a';
  ctx.fillRect(cx - s * 0.09, cy - R - s * 0.06, s * 0.18, s * 0.09);
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(cx, cy - R - s * 0.06);
  ctx.quadraticCurveTo(cx + s * 0.08, cy - R - s * 0.18, cx + s * 0.18, cy - R - s * 0.14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.35, cy - R * 0.38, R * 0.25, R * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function rainbow(s: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  const cx = s / 2, cy = s / 2, R = s * 0.38;
  ctx.save();
  ctx.shadowColor = 'rgba(120,60,255,0.6)';
  ctx.shadowBlur = s * 0.12;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = COLOR_HEX[i % 6];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * 1.2, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
    ctx.fill();
  }
  const rg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)');
  rg.addColorStop(0.4, 'rgba(255,255,255,0.25)');
  rg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, s, s);
  ctx.restore();
  ctx.lineWidth = s * 0.03;
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

function plane(s: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  ctx.translate(s / 2, s / 2);
  ctx.rotate(-0.35);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = s * 0.06;
  ctx.shadowOffsetY = s * 0.04;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(s * 0.38, 0);
  ctx.lineTo(-s * 0.34, -s * 0.3);
  ctx.lineTo(-s * 0.18, 0);
  ctx.lineTo(-s * 0.34, s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d9e4f5';
  ctx.beginPath();
  ctx.moveTo(s * 0.38, 0);
  ctx.lineTo(-s * 0.18, 0);
  ctx.lineTo(-s * 0.34, s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2f8cff';
  ctx.lineWidth = s * 0.025;
  ctx.beginPath();
  ctx.moveTo(s * 0.38, 0);
  ctx.lineTo(-s * 0.34, -s * 0.3);
  ctx.lineTo(-s * 0.18, 0);
  ctx.lineTo(-s * 0.34, s * 0.3);
  ctx.closePath();
  ctx.moveTo(s * 0.38, 0);
  ctx.lineTo(-s * 0.18, 0);
  ctx.stroke();
  return c;
}

function boxSprite(s: number, layers: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  const p = s * 0.04;
  const cols = ['#c8925a', '#a86f3c', '#8a5428'];
  const base = cols[layers - 1] || cols[0];
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, shade(base, 0.2));
  g.addColorStop(1, shade(base, -0.25));
  ctx.fillStyle = g;
  roundRect(ctx, p, p, s - 2 * p, s - 2 * p, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = shade(base, -0.5);
  ctx.lineWidth = s * 0.04;
  ctx.stroke();
  // planks
  ctx.strokeStyle = shade(base, -0.35);
  ctx.lineWidth = s * 0.02;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(p * 2, (s * i) / 3);
    ctx.lineTo(s - p * 2, (s * i) / 3);
    ctx.stroke();
  }
  // cross brace
  ctx.strokeStyle = shade(base, -0.3);
  ctx.lineWidth = s * 0.08;
  ctx.beginPath();
  ctx.moveTo(s * 0.18, s * 0.18);
  ctx.lineTo(s * 0.82, s * 0.82);
  ctx.stroke();
  if (layers >= 2) {
    ctx.beginPath();
    ctx.moveTo(s * 0.82, s * 0.18);
    ctx.lineTo(s * 0.18, s * 0.82);
    ctx.stroke();
  }
  // nails
  ctx.fillStyle = '#d9d9d9';
  for (const [x, y] of [[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]]) {
    ctx.beginPath();
    ctx.arc(s * x, s * y, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  if (layers >= 3) {
    ctx.strokeStyle = '#6f7a86';
    ctx.lineWidth = s * 0.06;
    ctx.strokeRect(p * 2, s * 0.44, s - p * 4, s * 0.12);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, p * 2, p * 2, s - p * 4, s * 0.18, s * 0.06);
  ctx.fill();
  return c;
}

function iceSprite(s: number, layers: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  const p = s * 0.03;
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, `rgba(220,245,255,${layers > 1 ? 0.75 : 0.55})`);
  g.addColorStop(1, `rgba(120,200,255,${layers > 1 ? 0.7 : 0.5})`);
  ctx.fillStyle = g;
  roundRect(ctx, p, p, s - 2 * p, s - 2 * p, s * 0.14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = s * 0.035;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = s * 0.02;
  ctx.beginPath();
  ctx.moveTo(s * 0.15, s * 0.35);
  ctx.lineTo(s * 0.35, s * 0.15);
  ctx.moveTo(s * 0.2, s * 0.5);
  ctx.lineTo(s * 0.5, s * 0.2);
  ctx.stroke();
  if (layers > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = s * 0.05;
    roundRect(ctx, p * 4, p * 4, s - p * 8, s - p * 8, s * 0.1);
    ctx.stroke();
  }
  return c;
}

function dustSprite(s: number, layers: number): HTMLCanvasElement {
  const c = mk(s);
  const ctx = c.getContext('2d')!;
  const base = layers > 1 ? '#7a5a3a' : '#a88a62';
  ctx.fillStyle = base;
  roundRect(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, s * 0.12);
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = ((i * 37) % 100) / 100, y = ((i * 61) % 100) / 100;
    ctx.fillStyle = i % 2 ? 'rgba(60,40,20,0.35)' : 'rgba(255,240,210,0.18)';
    ctx.beginPath();
    ctx.arc(s * (0.1 + x * 0.8), s * (0.1 + y * 0.8), s * (0.03 + (i % 4) * 0.015), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(50,30,15,0.5)';
  ctx.lineWidth = s * 0.03;
  roundRect(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, s * 0.12);
  ctx.stroke();
  return c;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class SpriteSet {
  pieces: HTMLCanvasElement[] = [];
  rowRocket!: HTMLCanvasElement;
  colRocket!: HTMLCanvasElement;
  bomb!: HTMLCanvasElement;
  rainbow!: HTMLCanvasElement;
  plane!: HTMLCanvasElement;
  box: HTMLCanvasElement[] = [];
  ice: HTMLCanvasElement[] = [];
  dust: HTMLCanvasElement[] = [];
  tileLight: HTMLCanvasElement | null;
  tileDark: HTMLCanvasElement | null;
  constructor(public size: number) {
    // illustrated art when available, procedural drawing as a fallback
    const A = (n: string, k: number, fb: () => HTMLCanvasElement) => spriteCanvas(n, size, k) || fb();
    for (let i = 0; i < 6; i++) this.pieces.push(A(PIECE_ART[i], 0.86, () => piece(i, size)));
    this.rowRocket = A('sp_rocket_h', 0.9, () => rocket(size, false));
    this.colRocket = A('sp_rocket_v', 0.9, () => rocket(size, true));
    this.bomb = A('sp_bomb', 0.9, () => bomb(size));
    this.rainbow = A('sp_rainbow', 0.88, () => rainbow(size));
    this.plane = A('sp_plane', 0.86, () => plane(size));
    for (let l = 1; l <= 3; l++) this.box.push(A('b_box' + l, 0.98, () => boxSprite(size, l)));
    for (let l = 1; l <= 2; l++) this.ice.push(A('b_ice' + l, 1.0, () => iceSprite(size, l)));
    for (let l = 1; l <= 2; l++) this.dust.push(A('b_dust' + l, 0.96, () => dustSprite(size, l)));
    this.tileLight = spriteCanvas('tile_light', size, 1);
    this.tileDark = spriteCanvas('tile_dark', size, 1);
  }
  special(k: SpecialKind) {
    switch (k) {
      case 'rowRocket':
        return this.rowRocket;
      case 'colRocket':
        return this.colRocket;
      case 'bomb':
        return this.bomb;
      case 'rainbow':
        return this.rainbow;
      case 'plane':
        return this.plane;
    }
    return null;
  }
}

/** Small icon (data URL) for goals / UI. */
const iconCache = new Map<string, string>();
export function goalIcon(kind: string, color = 0): string {
  const key = kind + color;
  let u = iconCache.get(key);
  if (u) return u;
  const s = 96;
  let c: HTMLCanvasElement;
  const art = kind === 'color' ? PIECE_ART[color] : ({ box: 'b_box1', ice: 'b_ice2', dust: 'b_dust1', rocket: 'sp_rocket_h', bomb: 'sp_bomb', rainbow: 'sp_rainbow', plane: 'sp_plane' } as Record<string, string>)[kind];
  const pre = art ? spriteCanvas(art, s, 0.95) : null;
  if (pre) c = pre;
  else if (kind === 'color') c = piece(color, s);
  else if (kind === 'box') c = boxSprite(s, 1);
  else if (kind === 'ice') c = iceSprite(s, 2);
  else if (kind === 'dust') c = dustSprite(s, 1);
  else if (kind === 'rocket') c = rocket(s, false);
  else if (kind === 'bomb') c = bomb(s);
  else if (kind === 'rainbow') c = rainbow(s);
  else c = plane(s);
  u = c.toDataURL();
  iconCache.set(key, u);
  return u;
}
