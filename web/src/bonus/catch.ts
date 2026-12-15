// "תפוס את המטבעות" – drag the toolbox left/right to catch coins, diamonds and stars; dodge falling bricks.
// Difficulty: longer round, higher target, faster and denser drops, more bricks.
import { sfx } from '../core/audio';
import { GameCtx, Game, Loop, Stage2D, Particles, drawSprite, clamp, rand, stars3 } from './frame';

type Kind = 'coin' | 'diamond' | 'star' | 'brick';
const SPRITE: Record<Kind, string> = { coin: 'ui_coin', diamond: 'ui_diamond', star: 'ui_star', brick: 'r_bricks' };
const VALUE: Record<Kind, number> = { coin: 10, diamond: 25, star: 50, brick: 0 };

interface Drop {
  kind: Kind;
  x: number; // 0..1 of width
  y: number; // px
  vy: number; // in "units" (min side) per second
  rot: number;
  spin: number;
}

export const catchTarget = (d: number, special: boolean) => Math.round((300 + 280 * d + (special ? 60 : 0)) / 10) * 10;

export function startCatch(ctx: GameCtx): Game {
  const { d, special } = ctx;
  const total = Math.round(30 + 15 * d);
  const target = catchTarget(d, special);
  const brickFrac = 0.15 + 0.15 * d + (special ? 0.05 : 0);
  const baseInterval = 0.62 - 0.22 * d;
  const baseSpeed = 0.42 + 0.38 * d + (special ? 0.06 : 0);

  let left = total;
  let score = 0;
  let lives = 3;
  let over = false;
  let spawnT = 0.4;
  let px = 0.5; // player centre 0..1
  let targetX = 0.5;
  let hurt = 0; // flash timer
  let shake = 0;
  let squash = 0;
  const drops: Drop[] = [];
  const fx = new Particles();
  const keys = { l: false, r: false };

  const st = new Stage2D(ctx.stage);
  const unit = () => Math.min(st.w, st.h);
  const playerSize = () => unit() * 0.24;
  const dropSize = () => unit() * 0.12;
  const playerY = () => st.h - playerSize() * 0.55;

  ctx.hud.score(0);
  ctx.hud.target(`יעד ${target}`);
  ctx.hud.time(1, total);

  // ---- input
  let dragging = false;
  const onDown = (e: PointerEvent) => {
    dragging = true;
    st.canvas.setPointerCapture?.(e.pointerId);
    targetX = clamp(st.pos(e).x / st.w, 0, 1);
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging && e.pointerType !== 'mouse') return;
    targetX = clamp(st.pos(e).x / st.w, 0, 1);
  };
  const onUp = () => (dragging = false);
  const onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown';
    if (e.key === 'ArrowLeft') keys.l = down;
    if (e.key === 'ArrowRight') keys.r = down;
  };
  st.canvas.addEventListener('pointerdown', onDown);
  st.canvas.addEventListener('pointermove', onMove);
  st.canvas.addEventListener('pointerup', onUp);
  st.canvas.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  const spawn = () => {
    const r = Math.random();
    let kind: Kind;
    if (r < brickFrac) kind = 'brick';
    else if (r < brickFrac + 0.08) kind = 'star';
    else if (r < brickFrac + 0.28) kind = 'diamond';
    else kind = 'coin';
    const progress = 1 - left / total;
    drops.push({ kind, x: rand(0.07, 0.93), y: -dropSize(), vy: baseSpeed * (1 + 0.35 * progress) * rand(0.85, 1.2) * (kind === 'brick' ? 1.1 : 1), rot: rand(-0.4, 0.4), spin: rand(-2, 2) });
  };

  const end = (win: boolean) => {
    over = true;
    const ratio = score / target;
    ctx.finish({ win, score, stars: win ? stars3(ratio >= 1.6 ? 3 : ratio >= 1.3 ? 2 : 1) : 0 }, 700, lives <= 0 ? 'אוי, הלבנים ניצחו…' : undefined);
  };

  const update = (dt: number) => {
    const W = st.w, H = st.h, u = unit();
    if (!over) {
      left -= dt;
      ctx.hud.time(left / total, left);
      if (left <= 0) {
        left = 0;
        end(score >= target);
      }
      spawnT -= dt;
      if (spawnT <= 0) {
        spawn();
        if (Math.random() < 0.18 + 0.2 * d) spawn();
        spawnT = baseInterval * rand(0.7, 1.3) * (1 - 0.25 * (1 - left / total));
      }
    }
    // player
    if (keys.l) targetX = clamp(targetX - dt * 1.4, 0, 1);
    if (keys.r) targetX = clamp(targetX + dt * 1.4, 0, 1);
    const minX = playerSize() * 0.45 / W;
    const goal = clamp(targetX, minX, 1 - minX);
    px += (goal - px) * Math.min(1, dt * 18);
    hurt = Math.max(0, hurt - dt);
    shake = Math.max(0, shake - dt);
    squash = Math.max(0, squash - dt * 4);

    const ps = playerSize(), ds = dropSize();
    const catchY = playerY() - ps * 0.22;
    for (let i = drops.length - 1; i >= 0; i--) {
      const dr = drops[i];
      dr.y += dr.vy * u * dt;
      dr.rot += dr.spin * dt;
      const dx = Math.abs(dr.x * W - px * W);
      if (!over && dr.y > catchY - ds * 0.3 && dr.y < catchY + ds * 0.5 && dx < ps * 0.48) {
        drops.splice(i, 1);
        const x = dr.x * W;
        if (dr.kind === 'brick') {
          lives--;
          hurt = 0.5;
          shake = 0.35;
          sfx.bad();
          sfx.vibrate(60);
          fx.burst(x, catchY, ['#c2512f', '#e07a4f', '#8a3a22'], 14, 260, 5);
          ctx.hud.float('אאוץ׳!', x, catchY - ps * 0.6, '#ff6b6b');
          if (lives <= 0) end(false);
        } else {
          const v = VALUE[dr.kind];
          score += v;
          squash = 1;
          if (dr.kind === 'coin') sfx.coin();
          else if (dr.kind === 'diamond') sfx.magic();
          else sfx.star();
          fx.burst(x, catchY, dr.kind === 'coin' ? ['#ffd54a', '#ffef9a', '#e8a41c'] : dr.kind === 'diamond' ? ['#a6f0ff', '#4fb8ff', '#fff'] : ['#fff07a', '#ffb000', '#fff'], 10, 200, 4);
          ctx.hud.float('+' + v, x, catchY - ps * 0.6, '#fff3a0');
          ctx.hud.score(score);
        }
        continue;
      }
      if (dr.y > H + ds) drops.splice(i, 1);
    }
    fx.update(dt);
    draw();
  };

  // ---- drawing
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: 0.08 + i * 0.12, s: rand(0.7, 1.3), v: rand(0.01, 0.025) }));
  const draw = () => {
    const c = st.ctx, W = st.w, H = st.h;
    c.save();
    if (shake > 0) c.translate(rand(-6, 6) * shake, rand(-4, 4) * shake);
    // ground strip
    const g = c.createLinearGradient(0, H - unit() * 0.1, 0, H);
    g.addColorStop(0, '#8fd16a');
    g.addColorStop(1, '#4c9a3a');
    c.clearRect(-10, -10, W + 20, H + 20);
    for (const cl of clouds) {
      cl.x = (cl.x + cl.v * 0.016) % 1.3;
      const x = cl.x * W * 1.1 - W * 0.15, y = cl.y * H, s = unit() * 0.08 * cl.s;
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.beginPath();
      c.arc(x, y, s, 0, Math.PI * 2);
      c.arc(x + s * 1.1, y + s * 0.2, s * 0.8, 0, Math.PI * 2);
      c.arc(x - s * 1.1, y + s * 0.25, s * 0.7, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = g;
    c.fillRect(0, H - unit() * 0.1, W, unit() * 0.1);

    const ds = dropSize();
    for (const dr of drops) {
      // shadow hint
      c.fillStyle = 'rgba(0,0,0,.12)';
      c.beginPath();
      c.ellipse(dr.x * W, H - unit() * 0.05, ds * 0.3, ds * 0.08, 0, 0, Math.PI * 2);
      c.fill();
      drawSprite(c, SPRITE[dr.kind], dr.x * W, dr.y, dr.kind === 'brick' ? ds * 1.15 : ds, dr.rot);
    }

    const ps = playerSize();
    const x = px * W, y = playerY();
    c.save();
    c.translate(x, y + ps * 0.35);
    c.scale(1 + squash * 0.08, 1 - squash * 0.1);
    if (hurt > 0 && Math.floor(hurt * 16) % 2 === 0) c.globalAlpha = 0.45;
    drawSprite(c, 'r_toolbox', 0, -ps * 0.35, ps);
    c.restore();
    fx.draw(c);
    // lives (helmets) in the top corner
    const ls = unit() * 0.085;
    for (let i = 0; i < 3; i++) drawSprite(c, 'r_helmet', ls * 0.7 + i * ls * 1.05, ls * 0.65, ls, 0, i < lives ? 1 : 0.22);
    if (hurt > 0) {
      c.fillStyle = `rgba(255,40,40,${hurt * 0.35})`;
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  };

  const loop = new Loop(update);
  loop.start();

  return {
    pause: (p) => loop.setPaused(p),
    debug: () => ({ px: px * st.w, py: playerY(), lives, score, target, left, drops: drops.map((dr) => ({ kind: dr.kind, x: dr.x * st.w, y: dr.y })) }),
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      st.destroy();
    },
  };
}
