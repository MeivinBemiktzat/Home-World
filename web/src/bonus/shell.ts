// "איפה האוצר?" – a treasure hides under one of the crates; the crates shuffle; pick the right one.
// Best of 3 rounds. Difficulty: 3 → 4 crates, more swaps, faster swaps (also faster each round).
import { sfx } from '../core/audio';
import { GameCtx, Game, Loop, Stage2D, Particles, drawSprite, clamp, lerp, easeInOut, easeBack } from './frame';

interface Box {
  slot: number;
  x: number;
  yOff: number;
  scale: number;
  lift: number; // 0..1
}
interface Step {
  dur: number;
  t: number;
  started?: boolean;
  on?: (k: number) => void;
  start?: () => void;
  end?: () => void;
}

const TREASURE = ['r_coinbag', 'r_diamonds', 'r_crown'];

export function startShell(ctx: GameCtx): Game {
  const { d, special } = ctx;
  const n = d >= 0.6 || special ? 4 : 3;
  const rounds = 3;
  let round = 0;
  let wins = 0;
  let losses = 0;
  let score = 0;
  let prize = 0; // index into boxes
  let picking = false;
  let over = false;
  let showTreasure = false;
  let msg = '';
  let msgT = 0;
  const results: boolean[] = [];
  const fx = new Particles();
  const boxes: Box[] = Array.from({ length: n }, (_, i) => ({ slot: i, x: 0, yOff: 0, scale: 1, lift: 0 }));
  const queue: Step[] = [];

  const st = new Stage2D(ctx.stage, () => placeAll());
  let spacing = 100, bs = 80, baseY = 200;
  function geom() {
    spacing = Math.min(st.w / (n + 0.4), st.h * 0.4);
    bs = spacing * 0.8;
    baseY = st.h * 0.8;
  }
  const slotX = (s: number) => st.w / 2 + (s - (n - 1) / 2) * spacing;
  function placeAll() {
    geom();
    for (const b of boxes) if (!queue.length || picking) b.x = slotX(b.slot);
  }
  placeAll();

  const showHud = () => {
    ctx.hud.score(score);
    ctx.hud.target(`סיבוב ${Math.min(round + 1, rounds)}/${rounds}`);
  };
  ctx.hud.time(null);
  showHud();

  const step = (dur: number, on?: (k: number) => void, end?: () => void, start?: () => void) => queue.push({ dur, t: 0, on, end, start });

  const say = (text: string, t = 1.2) => {
    msg = text;
    msgT = t;
  };

  function startRound() {
    showHud();
    prize = Math.floor(Math.random() * n);
    showTreasure = true;
    for (const b of boxes) (b.slot = boxes.indexOf(b)), (b.x = slotX(b.slot));
    say('האוצר כאן! עקבו אחריו', 1.5);
    // lift the prize crate, show, lower
    const pb = boxes[prize];
    step(0.35, (k) => (pb.lift = easeInOut(k)), () => sfx.whoosh());
    step(1.0, undefined, undefined, () => sfx.coin());
    step(0.3, (k) => (pb.lift = 1 - easeInOut(k)), () => {
      showTreasure = false;
      sfx.land();
    });
    step(0.25);
    // shuffles
    const swaps = 5 + 2 * round + Math.round(6 * d) + (special ? 2 : 0);
    const dur = Math.max(0.16, (0.52 - 0.24 * d - 0.07 * round) * (special ? 0.9 : 1));
    let prevPair = '';
    for (let i = 0; i < swaps; i++) {
      let a = 0, b = 0, key = '';
      do {
        a = Math.floor(Math.random() * n);
        b = Math.floor(Math.random() * n);
        key = Math.min(a, b) + '-' + Math.max(a, b);
      } while (a === b || (key === prevPair && n > 2));
      prevPair = key;
      swapSlots(a, b, dur * (Math.abs(a - b) > 1 ? 1.2 : 1));
    }
    step(0.05, undefined, () => {
      picking = true;
      say('איפה האוצר? בחרו ארגז!', 99);
    });
  }

  function swapSlots(sa: number, sb: number, dur: number) {
    let A: Box, B: Box, xa = 0, xb = 0;
    step(
      dur,
      (k) => {
        const e = easeInOut(k), arc = Math.sin(Math.PI * e);
        A.x = lerp(xa, xb, e);
        B.x = lerp(xb, xa, e);
        A.yOff = -arc * bs * 0.28;
        B.yOff = arc * bs * 0.12;
        A.scale = 1 - arc * 0.1;
        B.scale = 1 + arc * 0.06;
      },
      () => {
        A.slot = sb;
        B.slot = sa;
        A.x = xb;
        B.x = xa;
        A.yOff = B.yOff = 0;
        A.scale = B.scale = 1;
      },
      () => {
        A = boxes.find((b) => b.slot === sa)!;
        B = boxes.find((b) => b.slot === sb)!;
        xa = slotX(sa);
        xb = slotX(sb);
        sfx.swap();
      },
    );
  }

  function choose(i: number) {
    picking = false;
    const right = i === prize;
    const chosen = boxes[i];
    msg = '';
    step(0.3, (k) => (chosen.lift = easeBack(k)), () => {
      showTreasure = true;
      if (right) {
        wins++;
        score += 100 + round * 50;
        sfx.coin();
        sfx.star();
        fx.burst(chosen.x, baseY - bs * 0.2, ['#ffd54a', '#fff3a0', '#ffb000', '#fff'], 22, 300, 4.5);
        say('מצאתם! כל הכבוד!', 1.3);
        ctx.hud.float('+' + (100 + round * 50), chosen.x, baseY - bs, '#ffe66b');
      } else {
        losses++;
        sfx.bad();
        say('אופס… האוצר היה כאן', 1.4);
      }
      results.push(right);
      showHud();
    });
    if (!right) {
      const pb = boxes[prize];
      step(0.3, (k) => (pb.lift = easeBack(k)));
    }
    step(1.1);
    step(0.3, (k) => {
      for (const b of boxes) b.lift = Math.min(b.lift, 1 - easeInOut(k));
    });
    step(0.05, undefined, () => {
      showTreasure = false;
      round++;
      if (losses >= 2 || round >= rounds) {
        over = true;
        const win = wins >= 2;
        ctx.finish({ win, score, stars: win ? (wins >= 3 ? 3 : 2) : 0 }, 200, 'האוצר ברח…');
      } else startRound();
    });
  }

  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    if (!picking || over) return;
    const p = st.pos(e);
    let best = -1, bd = Infinity;
    for (let i = 0; i < n; i++) {
      const b = boxes[i];
      const dx = Math.abs(p.x - b.x), dy = Math.abs(p.y - (baseY - bs * 0.45));
      if (dx < spacing * 0.5 && dy < bs * 0.8 && dx < bd) (bd = dx), (best = i);
    }
    if (best >= 0) choose(best);
  };
  st.canvas.addEventListener('pointerdown', onDown);

  const update = (dt: number) => {
    let budget = dt;
    while (queue.length && budget > 0) {
      const s = queue[0];
      if (!s.started) {
        s.started = true;
        s.start?.();
      }
      const use = Math.min(budget, s.dur - s.t);
      s.t += use;
      budget -= use;
      s.on?.(clamp(s.t / s.dur, 0, 1));
      if (s.t >= s.dur - 1e-6) {
        queue.shift();
        s.end?.();
      } else break;
    }
    msgT -= dt;
    fx.update(dt);
    draw();
  };

  const draw = () => {
    const c = st.ctx, W = st.w, H = st.h;
    c.clearRect(0, 0, W, H);
    // floor / shelf
    const fy = baseY + bs * 0.05;
    const g = c.createLinearGradient(0, fy, 0, H);
    g.addColorStop(0, 'rgba(120,80,45,.55)');
    g.addColorStop(1, 'rgba(60,35,18,.75)');
    c.fillStyle = g;
    c.fillRect(0, fy, W, H - fy);
    c.fillStyle = 'rgba(255,230,180,.35)';
    c.fillRect(0, fy, W, 3);
    // shadows
    for (const b of boxes) {
      c.fillStyle = 'rgba(0,0,0,.25)';
      c.beginPath();
      c.ellipse(b.x, fy, bs * 0.42 * b.scale * (1 - b.lift * 0.3), bs * 0.08, 0, 0, Math.PI * 2);
      c.fill();
    }
    // treasure (behind its crate)
    if (showTreasure) {
      const pb = boxes[prize];
      const pulse = 1 + Math.sin(performance.now() / 160) * 0.04;
      c.save();
      c.globalAlpha = 0.6;
      const rg = c.createRadialGradient(pb.x, baseY - bs * 0.3, 2, pb.x, baseY - bs * 0.3, bs * 0.6);
      rg.addColorStop(0, 'rgba(255,240,150,.9)');
      rg.addColorStop(1, 'rgba(255,240,150,0)');
      c.fillStyle = rg;
      c.fillRect(pb.x - bs, baseY - bs, bs * 2, bs * 1.2);
      c.restore();
      drawSprite(c, TREASURE[round % TREASURE.length], pb.x, baseY - bs * 0.32, bs * 0.62 * pulse);
    }
    // crates: those moving "back" first
    const order = boxes.slice().sort((a, b) => a.scale - b.scale);
    for (const b of order) {
      const y = baseY - bs * 0.45 + b.yOff - b.lift * bs * 0.85;
      const hover = picking ? Math.sin(performance.now() / 220 + b.slot) * 2 : 0;
      drawSprite(c, 'b_box1', b.x, y + hover, bs * b.scale, b.lift * -0.12);
    }
    fx.draw(c);
    // round markers
    const ms = Math.min(W, H) * 0.06;
    for (let i = 0; i < rounds; i++) {
      const x = W / 2 + (i - 1) * ms * 1.4, y = ms * 0.8;
      c.beginPath();
      c.arc(x, y, ms * 0.48, 0, Math.PI * 2);
      c.fillStyle = i < results.length ? (results[i] ? '#4cc75a' : '#ff4d5e') : 'rgba(255,255,255,.25)';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#fff';
      c.stroke();
      if (i < results.length) {
        c.fillStyle = '#fff';
        c.font = `900 ${Math.round(ms * 0.6)}px Rubik, Arial`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(results[i] ? '✓' : '✗', x, y + 1);
      }
    }
    // message
    if (msg && msgT > 0) {
      const fs = Math.round(Math.min(W, H) * 0.075);
      c.font = `900 ${fs}px Rubik, Arial`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = Math.max(3, fs * 0.16);
      c.strokeStyle = 'rgba(60,30,10,.85)';
      c.fillStyle = '#fff6d8';
      const y = ms * 1.5 + fs * 0.75;
      c.strokeText(msg, W / 2, y);
      c.fillText(msg, W / 2, y);
    }
  };

  startRound();
  const loop = new Loop(update);
  loop.start();

  return {
    pause: (p) => loop.setPaused(p),
    debug: () => ({ picking, over, round, wins, losses, n, prizeX: boxes[prize].x, y: baseY - bs * 0.45, xs: boxes.map((b) => b.x) }),
    destroy() {
      loop.stop();
      queue.length = 0;
      st.destroy();
    },
  };
}
