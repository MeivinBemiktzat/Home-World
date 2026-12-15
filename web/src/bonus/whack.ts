// "דפיקת מסמרים" – nails pop out of holes in a wooden board; tap them before they hide.
// Golden nails are worth more; hitting the paint bucket costs points.
// Difficulty: more holes, nails stay up for less time, more of them at once, higher target.
import { sfx } from '../core/audio';
import { GameCtx, Game, Loop, Stage2D, Particles, drawSprite, clamp, rand, stars3, easeOut } from './frame';

type Kind = 'nail' | 'gold' | 'bucket';
interface Hole {
  x: number;
  y: number;
  peg: Peg | null;
}
interface Peg {
  kind: Kind;
  t: number; // time alive
  stay: number; // time fully up
  state: 'rise' | 'up' | 'fall' | 'hit';
  up: number; // 0..1 how far out
}
const RISE = 0.14;
const POINTS: Record<Kind, number> = { nail: 10, gold: 30, bucket: -20 };

export const whackTarget = (d: number, special: boolean) => Math.round((160 + 150 * d + (special ? 30 : 0)) / 10) * 10;

export function startWhack(ctx: GameCtx): Game {
  const { d, special } = ctx;
  const total = 30;
  const target = whackTarget(d, special);
  const stayBase = 1.15 - 0.5 * d - (special ? 0.08 : 0);
  const interval = 0.85 - 0.4 * d;
  const maxUp = 1 + Math.round(d * 2.4);
  const bigGrid = d >= 0.45;

  let left = total;
  let score = 0;
  let over = false;
  let spawnT = 0.3;
  let shake = 0;
  let rx = 30; // hole radius
  const holes: Hole[] = [];
  const fx = new Particles();
  const hammers: { x: number; y: number; t: number }[] = [];

  const st = new Stage2D(ctx.stage, () => layout());
  function layout() {
    const W = st.w, H = st.h;
    const landscape = W >= H;
    const cols = bigGrid ? (landscape ? 4 : 3) : 3;
    const rows = bigGrid ? (landscape ? 3 : 4) : 3;
    const cw = W / cols, chh = H / rows;
    rx = Math.min(cw * 0.3, chh * 0.32);
    const old = holes.splice(0);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        holes.push({ x: cw * (c + 0.5), y: chh * (r + 0.5) + rx * 0.55, peg: old[i]?.peg ?? null });
      }
  }
  layout();

  ctx.hud.score(0);
  ctx.hud.target(`יעד ${target}`);
  ctx.hud.time(1, total);

  const spawn = () => {
    const free = holes.filter((hl) => !hl.peg);
    const busy = holes.length - free.length;
    if (!free.length || busy >= maxUp) return;
    const hl = free[Math.floor(Math.random() * free.length)];
    const r = Math.random();
    const kind: Kind = r < 0.12 + 0.1 * d ? 'bucket' : r < 0.12 + 0.1 * d + 0.11 ? 'gold' : 'nail';
    const progress = 1 - left / total;
    hl.peg = { kind, t: 0, stay: stayBase * rand(0.85, 1.15) * (1 - 0.2 * progress) * (kind === 'gold' ? 0.8 : 1), state: 'rise', up: 0 };
  };

  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    if (over) return;
    const p = st.pos(e);
    hammers.push({ x: p.x, y: p.y, t: 0 });
    let best: Hole | null = null, bestD = Infinity;
    for (const hl of holes) {
      const pg = hl.peg;
      if (!pg || pg.state === 'hit' || pg.up < 0.35) continue;
      const top = hl.y - rx * 1.7 * pg.up;
      if (Math.abs(p.x - hl.x) > rx * 1.15 || p.y < top - rx * 0.6 || p.y > hl.y + rx * 0.6) continue;
      const dd = Math.abs(p.x - hl.x) + Math.abs(p.y - (top + hl.y) / 2) * 0.5;
      if (dd < bestD) {
        bestD = dd;
        best = hl;
      }
    }
    if (!best) {
      sfx.pop();
      return;
    }
    const pg = best.peg!;
    pg.state = 'hit';
    pg.t = 0;
    const v = POINTS[pg.kind];
    score = Math.max(0, score + v);
    ctx.hud.score(score);
    const ty = best.y - rx * 1.7 * pg.up;
    if (pg.kind === 'bucket') {
      sfx.bad();
      sfx.vibrate(60);
      shake = 0.3;
      fx.burst(best.x, ty, ['#3f8cff', '#7cc4ff', '#1f5fd0'], 18, 280, 5);
      ctx.hud.float(String(v), best.x, ty - rx * 0.4, '#ff6b6b');
    } else {
      sfx.hammer();
      if (pg.kind === 'gold') sfx.coin();
      sfx.vibrate(15);
      fx.burst(best.x, best.y - rx * 0.2, pg.kind === 'gold' ? ['#ffe066', '#fff3b0', '#ffb000'] : ['#d9d9d9', '#fff', '#a8a8a8', '#c9a26b'], 12, 230, 3.5);
      ctx.hud.float('+' + v, best.x, ty - rx * 0.4, pg.kind === 'gold' ? '#ffe066' : '#fff');
    }
  };
  st.canvas.addEventListener('pointerdown', onDown);

  const update = (dt: number) => {
    if (!over) {
      left -= dt;
      ctx.hud.time(left / total, left);
      spawnT -= dt;
      if (spawnT <= 0) {
        spawn();
        if (Math.random() < 0.15 + 0.3 * d) spawn();
        spawnT = interval * rand(0.7, 1.2) * (1 - 0.2 * (1 - left / total));
      }
      if (left <= 0) {
        left = 0;
        over = true;
        const ratio = score / target;
        ctx.finish({ win: score >= target, score, stars: score >= target ? stars3(ratio >= 1.5 ? 3 : ratio >= 1.25 ? 2 : 1) : 0 }, 700);
      }
    }
    for (const hl of holes) {
      const pg = hl.peg;
      if (!pg) continue;
      pg.t += dt;
      if (pg.state === 'rise') {
        pg.up = clamp(pg.t / RISE, 0, 1);
        if (pg.t >= RISE) (pg.state = 'up'), (pg.t = 0);
      } else if (pg.state === 'up') {
        pg.up = 1;
        if (pg.t >= pg.stay || over) (pg.state = 'fall'), (pg.t = 0);
      } else if (pg.state === 'fall') {
        pg.up = clamp(1 - pg.t / RISE, 0, 1);
        if (pg.up <= 0) hl.peg = null;
      } else {
        // hammered in: quick sink, then gone
        pg.up = Math.max(0, pg.up - dt * 9);
        if (pg.t > 0.35) hl.peg = null;
      }
    }
    for (const hm of hammers) hm.t += dt;
    while (hammers.length && hammers[0].t > 0.3) hammers.shift();
    shake = Math.max(0, shake - dt);
    fx.update(dt);
    draw();
  };

  // ---- drawing
  let boardCache: HTMLCanvasElement | null = null;
  let cacheKey = '';
  const boardImage = () => {
    const key = st.w + 'x' + st.h + ':' + holes.length;
    if (boardCache && key === cacheKey) return boardCache;
    cacheKey = key;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.width = Math.round(st.w * dpr);
    cv.height = Math.round(st.h * dpr);
    const c = cv.getContext('2d')!;
    c.scale(dpr, dpr);
    const W = st.w, H = st.h;
    const plankH = Math.max(40, Math.min(W, H) / 5);
    for (let y = 0, i = 0; y < H; y += plankH, i++) {
      const g = c.createLinearGradient(0, y, 0, y + plankH);
      const base = i % 2 ? ['#d9a066', '#c4864b'] : ['#e2ad73', '#cc9257'];
      g.addColorStop(0, base[0]);
      g.addColorStop(1, base[1]);
      c.fillStyle = g;
      c.fillRect(0, y, W, plankH);
      c.strokeStyle = 'rgba(120,70,30,.22)';
      c.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        const yy = y + plankH * (0.2 + k * 0.2) + Math.sin(i * 3 + k) * 3;
        c.beginPath();
        c.moveTo(0, yy);
        for (let x = 0; x <= W; x += 40) c.lineTo(x, yy + Math.sin(x * 0.02 + k + i) * 2.5);
        c.stroke();
      }
      c.fillStyle = 'rgba(90,50,20,.45)';
      c.fillRect(0, y + plankH - 2, W, 2);
      c.fillStyle = 'rgba(255,255,255,.18)';
      c.fillRect(0, y, W, 1.5);
    }
    for (const hl of holes) {
      // hole shadow + dark hole
      c.fillStyle = 'rgba(80,40,10,.35)';
      c.beginPath();
      c.ellipse(hl.x, hl.y + 3, rx * 1.12, rx * 0.42, 0, 0, Math.PI * 2);
      c.fill();
      const g = c.createRadialGradient(hl.x, hl.y - rx * 0.1, rx * 0.1, hl.x, hl.y, rx);
      g.addColorStop(0, '#1b0e05');
      g.addColorStop(1, '#4a2a12');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(hl.x, hl.y, rx, rx * 0.36, 0, 0, Math.PI * 2);
      c.fill();
    }
    boardCache = cv;
    return cv;
  };

  const drawNail = (c: CanvasRenderingContext2D, x: number, top: number, kind: Kind) => {
    const shaftW = rx * 0.24, len = rx * 1.7, headW = rx * 0.8, headH = rx * 0.26;
    const gold = kind === 'gold';
    const g = c.createLinearGradient(x - shaftW / 2, 0, x + shaftW / 2, 0);
    g.addColorStop(0, gold ? '#b87a00' : '#7d8288');
    g.addColorStop(0.45, gold ? '#fff2a8' : '#f2f4f6');
    g.addColorStop(1, gold ? '#c98d00' : '#8b9096');
    c.fillStyle = g;
    c.fillRect(x - shaftW / 2, top + headH * 0.5, shaftW, len);
    const hg = c.createLinearGradient(0, top - headH / 2, 0, top + headH / 2);
    hg.addColorStop(0, gold ? '#fff6c2' : '#ffffff');
    hg.addColorStop(1, gold ? '#e0a200' : '#9aa0a6');
    c.fillStyle = hg;
    c.strokeStyle = gold ? '#8a5a00' : '#5d6268';
    c.lineWidth = Math.max(1, rx * 0.05);
    c.beginPath();
    c.ellipse(x, top, headW / 2, headH / 2 + 1, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    if (gold) {
      const tw = (performance.now() / 300) % (Math.PI * 2);
      c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(tw)})`;
      c.beginPath();
      c.arc(x + headW * 0.3, top - headH * 0.2, rx * 0.09, 0, Math.PI * 2);
      c.fill();
    }
  };

  const draw = () => {
    const c = st.ctx, W = st.w, H = st.h;
    c.save();
    c.clearRect(0, 0, W, H);
    if (shake > 0) c.translate(rand(-5, 5) * shake * 3, rand(-3, 3) * shake * 3);
    c.drawImage(boardImage(), 0, 0, W, H);
    for (const hl of holes) {
      const pg = hl.peg;
      if (!pg || pg.up <= 0) continue;
      c.save();
      c.beginPath();
      c.rect(hl.x - rx * 2, hl.y - rx * 4, rx * 4, rx * 4);
      c.ellipse(hl.x, hl.y, rx, rx * 0.36, 0, 0, Math.PI);
      c.clip();
      const top = hl.y - rx * 1.7 * easeOut(pg.up);
      if (pg.kind === 'bucket') drawSprite(c, 'r_paint', hl.x, top + rx * 0.55, rx * 1.7);
      else drawNail(c, hl.x, top, pg.kind);
      c.restore();
      // front lip of the hole
      c.strokeStyle = 'rgba(110,60,25,.9)';
      c.lineWidth = Math.max(1.5, rx * 0.08);
      c.beginPath();
      c.ellipse(hl.x, hl.y, rx, rx * 0.36, 0, 0.05, Math.PI - 0.05);
      c.stroke();
    }
    fx.draw(c);
    const hs = Math.min(W, H) * 0.2;
    for (const hm of hammers) {
      const k = hm.t / 0.3;
      const ang = k < 0.4 ? -0.9 + (k / 0.4) * 1.3 : 0.4;
      drawSprite(c, 'ui_hammer', hm.x + hs * 0.25, hm.y - hs * 0.2, hs, ang, k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    }
    c.restore();
  };

  const loop = new Loop(update);
  loop.start();

  return {
    pause: (p) => loop.setPaused(p),
    debug: () => ({ score, target, left, rx, holes: holes.map((hl) => ({ x: hl.x, y: hl.y, kind: hl.peg?.kind ?? null, state: hl.peg?.state ?? null, up: hl.peg?.up ?? 0 })) }),
    destroy() {
      loop.stop();
      st.destroy();
    },
  };
}
