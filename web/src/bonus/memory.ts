// "זיכרון כלים" – flip cards and find pairs of tool pictures before the time runs out.
// Difficulty: 6 → 8 → 10 pairs, and less time per pair.
import { sprite } from '../assets/art';
import { h } from '../ui/dom';
import { sfx } from '../core/audio';
import { GameCtx, Game, Loop, shuffle, stars3 } from './frame';

const TOOLS = ['r_drill', 'r_saw', 'r_ruler', 'r_level', 'r_paint', 'r_helmet', 'r_toolbox', 'r_bricks', 'ui_hammer', 'ui_brush', 'ui_broom', 'r_sand', 'r_wheel', 'r_hourglass'];

interface Card {
  tool: string;
  el: HTMLElement;
  open: boolean;
  matched: boolean;
}

export const memoryPairs = (d: number) => (d < 0.34 ? 6 : d < 0.67 ? 8 : 10);

export function startMemory(ctx: GameCtx): Game {
  const { d } = ctx;
  const pairs = memoryPairs(d);
  const total = Math.round(pairs * (5.2 - 1.6 * d) + 8 - (ctx.special ? 4 : 0));
  let left = total;
  let score = 0;
  let found = 0;
  let combo = 0;
  let over = false;
  let openCards: Card[] = [];
  let hideTimer = 0;

  const tools = shuffle(TOOLS.slice()).slice(0, pairs);
  const grid = h('div', { class: 'bn-mgrid' });
  const wrap = h('div', { class: 'bn-mwrap' }, grid);
  ctx.stage.appendChild(wrap);

  const cards: Card[] = shuffle([...tools, ...tools]).map((tool) => {
    const el = h(
      'div',
      { class: 'bn-mcard' },
      h('div', { class: 'bn-mcard-in' }, h('div', { class: 'bn-mface bn-mback' }, sprite('ui_home', 40)), h('div', { class: 'bn-mface bn-mfront' }, sprite(tool, 64))),
    );
    const c: Card = { tool, el, open: false, matched: false };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      flip(c);
    });
    grid.appendChild(el);
    return c;
  });

  // ---- layout: pick columns/rows for the stage aspect, size cards to fit
  const layout = () => {
    const r = ctx.stage.getBoundingClientRect();
    const n = pairs * 2;
    const gap = Math.max(6, Math.min(r.width, r.height) * 0.025);
    const ratio = 0.82; // w / h
    // try every column count that fills whole rows and keep the one giving the biggest cards
    let cols = 4, rows = n / 4, ch = 0;
    for (let c = 2; c <= n; c++) {
      if (n % c) continue;
      const rr = n / c;
      if (Math.max(c, rr) / Math.min(c, rr) > 4) continue;
      const hh = Math.min((r.height - gap * (rr + 1)) / rr, (r.width - gap * (c + 1)) / c / ratio);
      if (hh > ch) (ch = hh), (cols = c), (rows = rr);
    }
    void rows;
    const cw = ch * ratio;
    grid.style.gridTemplateColumns = `repeat(${cols}, ${cw}px)`;
    grid.style.gridAutoRows = ch + 'px';
    grid.style.gap = gap + 'px';
    grid.style.setProperty('--icon', Math.round(cw * 0.72) + 'px');
  };
  layout();
  window.addEventListener('resize', layout);

  const closeOpen = () => {
    for (const c of openCards) {
      c.open = false;
      c.el.classList.remove('bn-open');
    }
    openCards = [];
  };

  function flip(c: Card) {
    if (over || c.open || c.matched) return;
    if (openCards.length >= 2) {
      clearTimeout(hideTimer);
      closeOpen();
    }
    c.open = true;
    c.el.classList.add('bn-open');
    sfx.swap();
    openCards.push(c);
    if (openCards.length < 2) return;
    const [a, b] = openCards;
    if (a.tool === b.tool) {
      a.matched = b.matched = true;
      openCards = [];
      combo++;
      found++;
      const gain = 50 + (combo - 1) * 20;
      score += gain;
      ctx.hud.score(score);
      ctx.hud.target(`${found}/${pairs}`);
      setTimeout(() => {
        a.el.classList.add('bn-matched');
        b.el.classList.add('bn-matched');
      }, 250);
      sfx.match(Math.min(combo, 5));
      const r = b.el.getBoundingClientRect(), s = ctx.stage.getBoundingClientRect();
      ctx.hud.float('+' + gain, r.left - s.left + r.width / 2, r.top - s.top + r.height / 3, '#ffe66b');
      if (found === pairs) {
        over = true;
        const frac = left / total;
        score += Math.round(left) * 5;
        ctx.hud.score(score);
        ctx.finish({ win: true, score, stars: stars3(frac >= 0.45 ? 3 : frac >= 0.2 ? 2 : 1) }, 900);
      }
    } else {
      combo = 0;
      sfx.bad();
      hideTimer = window.setTimeout(closeOpen, 750);
    }
  }

  ctx.hud.score(0);
  ctx.hud.target(`0/${pairs}`, 'ui_tasks');
  ctx.hud.time(1, total);

  const loop = new Loop((dt) => {
    if (over) return;
    left -= dt;
    ctx.hud.time(left / total, left);
    if (left <= 0) {
      over = true;
      clearTimeout(hideTimer);
      for (const c of cards) c.el.classList.add('bn-open', c.matched ? 'bn-matched' : 'bn-missed');
      ctx.finish({ win: false, score, stars: 0 }, 1300);
      loop.stop();
    }
  });
  loop.start();

  return {
    pause: (p) => loop.setPaused(p),
    debug: () => ({ tools: cards.map((c) => c.tool), found, pairs, left }),
    destroy() {
      loop.stop();
      clearTimeout(hideTimer);
      window.removeEventListener('resize', layout);
      wrap.remove();
    },
  };
}
