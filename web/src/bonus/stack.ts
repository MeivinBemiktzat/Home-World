// "מגדל לבנים" – a brick block slides back and forth above the tower; tap to drop it.
// Whatever overhangs the block below is cut off. Reach the target height before the bricks run out.
// Difficulty: faster slider, more speed-up per floor, taller target.
import { sfx } from '../core/audio';
import { GameCtx, Game, Loop, Stage2D, Particles, roundRect, rand, stars3 } from './frame';

interface Block {
  x: number; // centre, field px relative to field centre
  w: number;
  hue: number;
}
interface Debris {
  x: number;
  y: number; // world y (px above ground, block bottom)
  w: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  hue: number;
}

export const stackTarget = (d: number, special: boolean) => 8 + Math.round(8 * d) + (special ? 2 : 0);

export function startStack(ctx: GameCtx): Game {
  const { d, special } = ctx;
  const target = stackTarget(d, special);
  const speed0 = 0.5 + 0.55 * d + (special ? 0.08 : 0); // field widths per second
  const accel = 0.025 + 0.02 * d;

  let F = 300; // field width
  let bh = 30; // block height
  let w0 = 150;
  const tower: Block[] = [];
  const debris: Debris[] = [];
  const fx = new Particles();
  let cur: Block;
  let dir = 1;
  let dropY = 0; // >0 while the block falls into place
  let dropping = false;
  let over = false;
  let perfects = 0;
  let streak = 0;
  let camY = 0; // world y at screen bottom offset
  let squash = 0;
  let flash = 0;

  const st = new Stage2D(ctx.stage, () => measure());
  function measure() {
    const oldF = F;
    F = Math.min(st.w * 0.92, st.h * 1.25);
    bh = st.h * 0.085;
    const k = F / oldF;
    w0 *= k;
    for (const b of tower) (b.x *= k), (b.w *= k);
    if (cur) (cur.x *= k), (cur.w *= k);
  }
  measure();
  w0 = F * 0.5;
  tower.push({ x: 0, w: w0, hue: 12 });
  const height = () => tower.length - 1;
  const hueFor = (n: number) => 8 + ((n * 7) % 18);
  const spawnNext = () => {
    const top = tower[tower.length - 1];
    dir = height() % 2 === 0 ? 1 : -1;
    cur = { x: -dir * (F / 2), w: top.w, hue: hueFor(tower.length) };
  };
  spawnNext();

  const score = () => height() * 20 + perfects * 15;
  const showHud = () => {
    ctx.hud.score(score());
    ctx.hud.target(`${height()}/${target}`, 'r_bricks');
  };
  ctx.hud.time(null);
  showHud();

  const place = () => {
    const top = tower[tower.length - 1];
    const tol = Math.max(3, F * 0.014);
    const dx = cur.x - top.x;
    if (Math.abs(dx) <= tol) {
      // perfect
      cur.x = top.x;
      perfects++;
      streak++;
      if (streak >= 3 && cur.w < w0) cur.w = Math.min(w0, cur.w + F * 0.03);
      sfx.match(Math.min(streak, 5));
      flash = 0.35;
      ctx.hud.float(streak >= 3 ? 'מושלם! ×' + streak : 'מושלם!', st.w / 2, st.h * 0.3, '#fff27a');
    } else {
      streak = 0;
      const overlap = cur.w - Math.abs(dx);
      if (overlap <= 0) {
        // complete miss: the whole block tumbles
        debris.push({ x: cur.x, y: tower.length * bh, w: cur.w, vx: dir * F * 0.3, vy: 0, rot: 0, vr: dir * 2.5, hue: cur.hue });
        sfx.boom();
        sfx.vibrate(80);
        end(false);
        return;
      }
      const L = Math.max(cur.x - cur.w / 2, top.x - top.w / 2), R = Math.min(cur.x + cur.w / 2, top.x + top.w / 2);
      const s = Math.sign(dx);
      const cutW = cur.w - overlap;
      const cutC = s > 0 ? R + cutW / 2 : L - cutW / 2;
      debris.push({ x: cutC, y: tower.length * bh, w: cutW, vx: s * F * 0.15, vy: 0, rot: 0, vr: s * rand(1.5, 3), hue: cur.hue });
      cur.x = (L + R) / 2;
      cur.w = overlap;
      sfx.land();
    }
    tower.push(cur);
    squash = 1;
    fx.burst(st.w / 2 + cur.x - cur.w / 2, toScreenY((tower.length - 1) * bh), ['#e8d3ad', '#c9b089', '#fff'], 5, 110, 3);
    fx.burst(st.w / 2 + cur.x + cur.w / 2, toScreenY((tower.length - 1) * bh), ['#e8d3ad', '#c9b089', '#fff'], 5, 110, 3);
    showHud();
    if (height() >= target) {
      sfx.build();
      end(true);
      return;
    }
    spawnNext();
  };

  function end(win: boolean) {
    over = true;
    const ratio = tower[tower.length - 1].w / w0;
    const s = score() + (win ? Math.round(ratio * 60) : 0);
    ctx.finish({ win, score: s, stars: win ? stars3(ratio >= 0.7 || perfects >= target * 0.6 ? 3 : ratio >= 0.4 ? 2 : 1) : 0 }, win ? 1100 : 1300, 'המגדל התמוטט…');
  }

  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    if (over || dropping) return;
    dropping = true;
    dropY = bh * 1.2;
    sfx.whoosh();
  };
  st.canvas.addEventListener('pointerdown', onDown);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') onDown(e as unknown as PointerEvent);
  };
  window.addEventListener('keydown', onKey);

  const update = (dt: number) => {
    if (!over) {
      if (dropping) {
        dropY -= dt * bh * 14;
        if (dropY <= 0) {
          dropY = 0;
          dropping = false;
          place();
        }
      } else {
        const v = speed0 * F * (1 + accel * height());
        cur.x += dir * v * dt;
        const lim = F / 2;
        if (cur.x > lim) (cur.x = lim), (dir = -1);
        if (cur.x < -lim) (cur.x = -lim), (dir = 1);
      }
    }
    for (const db of debris) {
      db.vy -= st.h * 2.6 * dt;
      db.x += db.vx * dt;
      db.y += db.vy * dt;
      db.rot += db.vr * dt;
    }
    for (let i = debris.length - 1; i >= 0; i--) if (debris[i].y < camY - st.h) debris.splice(i, 1);
    // camera: keep the top of the tower around 45% from the top
    const want = Math.max(0, (tower.length + 1.8) * bh - st.h * 0.55);
    camY += (want - camY) * Math.min(1, dt * 5);
    squash = Math.max(0, squash - dt * 5);
    flash = Math.max(0, flash - dt);
    fx.update(dt, 300);
    draw();
  };

  // ---- drawing
  const groundH = () => st.h * 0.12;
  const toScreenY = (wy: number) => st.h - groundH() - (wy - camY); // world y → screen y (bottom of block)

  const drawBlock = (c: CanvasRenderingContext2D, cx: number, bottom: number, w: number, hue: number, alpha = 1) => {
    const x = cx - w / 2, y = bottom - bh;
    c.save();
    c.globalAlpha = alpha;
    const g = c.createLinearGradient(0, y, 0, y + bh);
    g.addColorStop(0, `hsl(${hue},62%,58%)`);
    g.addColorStop(0.55, `hsl(${hue},60%,47%)`);
    g.addColorStop(1, `hsl(${hue},58%,36%)`);
    roundRect(c, x, y, w, bh, Math.min(5, bh * 0.15));
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    // mortar: 2 brick courses, joints staggered in field coordinates so cuts look natural
    c.strokeStyle = 'rgba(245,230,205,.75)';
    c.lineWidth = Math.max(1.2, bh * 0.06);
    c.beginPath();
    c.moveTo(x, y + bh / 2);
    c.lineTo(x + w, y + bh / 2);
    const bl = bh * 1.5;
    const origin = st.w / 2 - F;
    for (let row = 0; row < 2; row++) {
      const off = row ? bl / 2 : 0;
      let jx = origin + off + Math.ceil((x - origin - off) / bl) * bl;
      for (; jx < x + w; jx += bl) {
        c.moveTo(jx, y + row * (bh / 2));
        c.lineTo(jx, y + (row + 1) * (bh / 2));
      }
    }
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.fillRect(x, y, w, bh * 0.12);
    c.restore();
    c.strokeStyle = `hsl(${hue},55%,28%)`;
    c.lineWidth = 1.5;
    roundRect(c, x, y, w, bh, Math.min(5, bh * 0.15));
    c.stroke();
    c.restore();
  };

  const draw = () => {
    const c = st.ctx, W = st.w, H = st.h;
    c.clearRect(0, 0, W, H);
    // sky gets deeper as the tower rises
    const k = Math.min(1, camY / (bh * 25));
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${205 + k * 25},${70 - k * 10}%,${62 - k * 18}%)`);
    sky.addColorStop(1, `hsl(${195 + k * 20},80%,${86 - k * 12}%)`);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    // clouds (parallax)
    c.fillStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < 6; i++) {
      const cy = ((i * 173 + camY * 0.35) % (H * 1.4)) - H * 0.2;
      const cx = ((i * 311) % 100) / 100 * W;
      const s = H * 0.05 * (0.8 + (i % 3) * 0.25);
      c.beginPath();
      c.arc(cx, cy, s, 0, Math.PI * 2);
      c.arc(cx + s, cy + s * 0.2, s * 0.75, 0, Math.PI * 2);
      c.arc(cx - s, cy + s * 0.25, s * 0.65, 0, Math.PI * 2);
      c.fill();
    }
    // ground
    const gy = toScreenY(0);
    if (gy < H + 5) {
      const gg = c.createLinearGradient(0, gy, 0, gy + groundH());
      gg.addColorStop(0, '#7cc45a');
      gg.addColorStop(0.25, '#5a9c3c');
      gg.addColorStop(1, '#8a6a42');
      c.fillStyle = gg;
      c.fillRect(0, gy, W, H - gy + 2);
    }
    // target line
    const ty = toScreenY((target + 1) * bh);
    if (ty > -10 && ty < H) {
      c.save();
      c.setLineDash([10, 8]);
      c.strokeStyle = 'rgba(255,215,64,.95)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, ty);
      c.lineTo(W, ty);
      c.stroke();
      c.restore();
      c.fillStyle = '#ffd740';
      c.font = `900 ${Math.round(bh * 0.55)}px Rubik, Arial`;
      c.textAlign = 'right';
      c.strokeStyle = 'rgba(80,50,0,.7)';
      c.lineWidth = 3;
      c.strokeText('יעד', W - 10, ty - 6);
      c.fillText('יעד', W - 10, ty - 6);
    }
    // tower
    const cxs = W / 2;
    for (let i = 0; i < tower.length; i++) {
      const b = tower[i];
      const by = toScreenY(i * bh);
      if (by < -bh || by - bh > H) continue;
      if (i === tower.length - 1 && squash > 0) {
        c.save();
        c.translate(cxs + b.x, by);
        c.scale(1 + squash * 0.04, 1 - squash * 0.08);
        drawBlock(c, 0, 0, b.w, b.hue);
        c.restore();
      } else drawBlock(c, cxs + b.x, by, b.w, i === 0 ? 30 : b.hue);
    }
    // debris
    for (const db of debris) {
      const sy = toScreenY(db.y);
      c.save();
      c.translate(cxs + db.x, sy - bh / 2);
      c.rotate(db.rot);
      drawBlock(c, 0, bh / 2, db.w, db.hue);
      c.restore();
    }
    // moving block
    if (!over || dropping) {
      const by = toScreenY(tower.length * bh) - dropY - (dropping ? 0 : bh * 1.2);
      c.fillStyle = 'rgba(0,0,0,.12)';
      c.fillRect(cxs + cur.x - cur.w / 2, toScreenY(tower.length * bh) - 2, cur.w, 2);
      drawBlock(c, cxs + cur.x, by, cur.w, cur.hue);
    }
    fx.draw(c);
    if (flash > 0) {
      c.fillStyle = `rgba(255,255,200,${flash * 0.5})`;
      c.fillRect(0, 0, W, H);
    }
  };

  const loop = new Loop(update);
  loop.start();

  return {
    pause: (p) => loop.setPaused(p),
    debug: () => ({ curX: cur.x, topX: tower[tower.length - 1].x, w: cur.w, height: height(), target, dropping, over }),
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKey);
      st.destroy();
    },
  };
}
