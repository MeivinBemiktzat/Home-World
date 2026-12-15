// Panels for the extra systems: wheel of fortune (+ daily special challenge), achievements,
// "my houses" album, and the bonus-game flow (offer → play → reward).
import { store } from '../core/state';
import { sfx } from '../core/audio';
import { h, icon, modal, toast, confetti } from './dom';
import { flyReward, rewardRow } from './panels';
import { sprite } from '../assets/art';
import { WHEEL, rollWheel, givePrize, specialAvailable, specialKindOfDay, ACHIEVEMENTS, claimAchievement, bonusReward } from '../core/extras';
import { HOUSE_COUNT, houseInfo, biomeName } from '../data/houses';
import { todayKey } from '../core/util';
import { playBonus, BONUS_GAMES, BonusKind } from '../bonus';

const ALL_KINDS: BonusKind[] = ['memory', 'catch', 'whack', 'stack', 'shell', 'slide'];
const gameDifficulty = () => Math.min(1, store.s.maxLevel / 800);

// ------------------------------------------------------------------ bonus game flow

/** Plays a bonus game and shows the reward. Resolves with the stars won. */
export async function runBonus(kind: BonusKind, opts: { special?: boolean } = {}): Promise<number> {
  const res = await playBonus(kind, { special: opts.special, difficulty: gameDifficulty() });
  store.s.bonus.played++;
  if (res.win) store.s.bonus.wins++;
  const rw = bonusReward(res.win ? Math.max(1, res.stars) : 0, store.s.maxLevel, opts.special);
  givePrize(rw);
  store.saveNow();
  await new Promise<void>((done) => {
    const m = modal({
      title: res.win ? 'ניצחת במשחק הבונוס!' : 'משחק הבונוס הסתיים',
      color: res.win ? 'green' : 'blue',
      closable: false,
      body: [
        h('div', { style: { width: '96px', height: '110px', margin: '0 auto' } }, sprite(res.win ? 'f_cheer' : 'f_thumbs', 104, { width: '100%', height: '100%', objectFit: 'contain' })),
        h('p', { class: 'center', style: { fontWeight: '700', margin: '6px 0' } }, res.win ? 'איזה כישרון! הנה הפרס שלך:' : 'לא נורא, הנה פרס ניחומים:'),
        rewardRow(rw),
      ],
      foot: [h('button', { class: 'btn big', onclick: (e: MouseEvent) => {
        m.close();
        flyReward(rw, { x: e.clientX, y: e.clientY });
        done();
      } }, 'אסוף')],
    });
  });
  return res.win ? Math.max(1, res.stars) : 0;
}

/** Offer card shown after some levels: a random bonus game. */
export function offerBonus(onDone: () => void) {
  const kind = ALL_KINDS[Math.floor(Math.random() * ALL_KINDS.length)];
  const info = BONUS_GAMES.find((g) => g.id === kind);
  const m = modal({
    title: 'משחק בונוס!',
    color: 'orange',
    closable: false,
    body: [
      h('div', { class: 'bonus-offer' },
        h('div', { class: 'bo-icon' }, sprite(info?.icon || 'r_giftbox', 84)),
        h('div', {}, h('b', { style: { fontSize: '20px' } }, info?.name || 'משחק בונוס'), h('p', { class: 'muted', style: { margin: '4px 0 0' } }, info?.desc || 'שחק וזכה בפרסים!')),
      ),
      h('p', { class: 'center', style: { fontWeight: '700', marginBottom: 0 } }, 'הזדמנות מיוחדת לזכות במטבעות, יהלומים ומגברים!'),
    ],
    foot: [
      h('button', { class: 'btn gray', onclick: () => {
        m.close();
        onDone();
      } }, 'אולי אחר כך'),
      h('button', { class: 'btn orange big', onclick: async () => {
        m.close();
        await runBonus(kind);
        onDone();
      } }, 'שחק!'),
    ],
  });
}

// ------------------------------------------------------------------ wheel of fortune

export function openWheel(onChange: () => void) {
  const n = WHEEL.length;
  const seg = 360 / n;
  const R = 140;
  const parts: string[] = [];
  WHEEL.forEach((p, i) => {
    const a0 = ((i * seg - 90 - seg / 2) * Math.PI) / 180, a1 = (((i + 1) * seg - 90 - seg / 2) * Math.PI) / 180;
    const x0 = 150 + R * Math.cos(a0), y0 = 150 + R * Math.sin(a0), x1 = 150 + R * Math.cos(a1), y1 = 150 + R * Math.sin(a1);
    parts.push(`<path d="M150 150 L${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="${p.color}" stroke="#fff" stroke-width="3"/>`);
  });
  const wheelSvg = `<svg viewBox="0 0 300 300" class="wheel-svg"><circle cx="150" cy="150" r="148" fill="#7a3fd0"/>${parts.join('')}<circle cx="150" cy="150" r="146" fill="none" stroke="#ffd34d" stroke-width="7"/>${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2;
    return `<circle cx="${(150 + 146 * Math.cos(a)).toFixed(1)}" cy="${(150 + 146 * Math.sin(a)).toFixed(1)}" r="4" fill="#fff8d0"/>`;
  }).join('')}</svg>`;
  const disc = h('div', { class: 'wheel-disc', html: wheelSvg });
  WHEEL.forEach((p, i) => {
    const ang = i * seg;
    const lab = h('div', { class: 'wheel-lab', style: { transform: `rotate(${ang}deg)` } }, h('div', { class: 'wl-in' }, sprite(p.icon, 34), h('span', {}, p.label)));
    disc.appendChild(lab);
  });
  const hub = h('div', { class: 'wheel-hub' }, sprite('r_wheel', 46));
  const pointer = h('div', { class: 'wheel-pointer' });
  const wrap = h('div', { class: 'wheel-wrap' }, disc, pointer, hub);
  const info = h('div', { class: 'center', style: { fontWeight: '800', marginTop: '6px' } });
  const spinBtn = h('button', { class: 'btn big orange' }, 'סובב!');
  const specialBtn = h('button', { class: 'btn big purple' }, 'אתגר מיוחד');
  let angle = 0;
  let spinning = false;
  const refresh = () => {
    const sp = store.s.wheel.spins;
    info.textContent = sp > 0 ? `יש לך ${sp} ${sp === 1 ? 'סיבוב' : 'סיבובים'}` : specialAvailable() ? 'נצח באתגר המיוחד היומי כדי לזכות בסיבוב!' : 'סיבוב חדש מחכה לך מחר באתגר המיוחד';
    spinBtn.style.display = sp > 0 ? '' : 'none';
    specialBtn.style.display = sp > 0 || !specialAvailable() ? 'none' : '';
  };
  spinBtn.addEventListener('click', () => {
    if (spinning || store.s.wheel.spins <= 0) return;
    spinning = true;
    store.s.wheel.spins--;
    store.s.wheel.spun++;
    const idx = rollWheel();
    const prize = WHEEL[idx];
    // segment i is centred at angle i*seg (clockwise from the top); rotate so it ends under the pointer
    const target = 360 * 6 + (360 - idx * seg) + (Math.random() - 0.5) * seg * 0.6;
    angle = angle - (angle % 360) + target;
    disc.style.transition = 'transform 4.6s cubic-bezier(.12,.6,.12,1)';
    disc.style.transform = `rotate(${angle}deg)`;
    sfx.whoosh();
    let ticks = 0;
    const tk = setInterval(() => {
      sfx.click();
      if (++ticks > 22) clearInterval(tk);
    }, 160);
    setTimeout(() => {
      clearInterval(tk);
      givePrize(prize);
      store.saveNow();
      sfx.win();
      if (prize.weight <= 3) confetti(120);
      const r = wrap.getBoundingClientRect();
      flyReward(prize, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      toast(prize.boosters ? 'מגברים נוספו לתיק שלך!' : 'זכית!', 1600);
      spinning = false;
      refresh();
      onChange();
    }, 4800);
  });
  specialBtn.addEventListener('click', async () => {
    const kind = specialKindOfDay(ALL_KINDS);
    m.close();
    const stars = await runSpecial(kind);
    onChange();
    if (stars > 0) openWheel(onChange);
  });
  const m = modal({
    title: 'גלגל המזל',
    color: 'blue',
    body: [wrap, info],
    foot: [specialBtn, spinBtn],
  });
  m.box.classList.add('wheel-modal');
  refresh();
  return m;
}

async function runSpecial(kind: BonusKind) {
  store.s.wheel.specialDay = todayKey();
  store.commit();
  const stars = await runBonus(kind, { special: true });
  if (stars > 0) {
    store.s.wheel.spins++;
    store.saveNow();
    toast('זכית בסיבוב בגלגל המזל!', 2200);
  } else toast('נסה שוב מחר באתגר המיוחד הבא', 2200);
  return stars;
}

// ------------------------------------------------------------------ achievements

export function openAchievements(onChange: () => void) {
  const render = () => {
    const sorted = ACHIEVEMENTS.slice().sort((a, b) => rank(a) - rank(b));
    return sorted.map((a) => {
      const claimed = store.s.ach.includes(a.id);
      const v = Math.min(a.value(), a.target);
      const ready = !claimed && v >= a.target;
      const btn = claimed
        ? h('span', { class: 'ach-done' }, 'הושג')
        : h('button', { class: 'btn small ' + (ready ? '' : 'gray'), disabled: ready ? undefined : true, onclick: (e: MouseEvent) => {
          if (!claimAchievement(a)) return;
          sfx.win();
          flyReward(a.reward, { x: e.clientX, y: e.clientY });
          body.replaceChildren(...render());
          onChange();
        } }, a.reward.diamonds ? icon('diamond') : icon('coin'), String(a.reward.diamonds || a.reward.coins));
      return h('div', { class: 'mission ach' + (claimed ? ' claimed' : '') },
        h('div', { class: 'row' }, h('span', { class: 'ach-ico' }, sprite(a.icon, 34)), h('div', { class: 'txt' }, a.title), btn),
        h('div', { class: 'bar' }, h('i', { style: { width: Math.round((v / a.target) * 100) + '%' } }), h('span', {}, `${v.toLocaleString('he-IL')}/${a.target.toLocaleString('he-IL')}`)),
      );
    });
  };
  const rank = (a: (typeof ACHIEVEMENTS)[number]) => {
    const claimed = store.s.ach.includes(a.id);
    if (!claimed && a.value() >= a.target) return 0;
    if (claimed) return 3;
    return 1 + (1 - Math.min(1, a.value() / a.target));
  };
  const body = h('div', { class: 'ach-list' }, ...render());
  const done = () => store.s.ach.length;
  return modal({ title: 'הישגים', color: 'orange', body: [h('p', { class: 'muted center', style: { marginTop: 0 } }, `הושגו ${done()} מתוך ${ACHIEVEMENTS.length}`), body] });
}

// ------------------------------------------------------------------ my houses

export function openHouses(opts: { onVisit: (idx: number) => void }) {
  const cur = store.s.house;
  const cards: HTMLElement[] = [];
  for (let i = 0; i < HOUSE_COUNT; i++) {
    const info = houseInfo(i);
    const done = store.s.archive.some((a) => a.idx === i);
    const isCur = i === cur;
    const locked = !done && !isCur;
    const card = h('div', { class: 'house-card' + (done ? ' done' : isCur ? ' current' : ' locked') },
      h('div', { class: 'hc-num' }, String(i + 1)),
      h('div', { class: 'hc-ico' }, sprite(locked ? 'ui_lock' : done ? 'ui_home' : 'ui_hammer', 40)),
      h('div', { class: 'hc-txt' }, h('b', {}, info.name), h('span', { class: 'muted' }, locked ? `נפתח בשלב ${info.startLevel}` : biomeName(info.theme.biome))),
      done ? h('button', { class: 'btn small blue', onclick: () => {
        m.close();
        opts.onVisit(i);
      } }, 'ביקור') : isCur ? h('span', { class: 'hc-tag' }, 'בשיפוץ') : null,
    );
    cards.push(card);
  }
  const m = modal({
    title: 'הבתים שלי',
    color: 'green',
    body: [h('p', { class: 'muted center', style: { marginTop: 0 } }, `שיפצת ${store.s.archive.length} מתוך ${HOUSE_COUNT} בתים`), h('div', { class: 'house-list' }, ...cards)],
  });
  requestAnimationFrame(() => m.box.querySelector('.house-card.current')?.scrollIntoView({ block: 'center' }));
  return m;
}
