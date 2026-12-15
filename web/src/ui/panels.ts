// Modal panels: settings, daily gift, daily missions, shop/exchange, room chest, confirm dialogs.
import { store } from '../core/state';
import { sfx } from '../core/audio';
import { DAILY_GIFTS, dailyStatus, claimDaily, ensureMissions, MISSION_DEFS, claimMission, roomName } from '../core/economy';
import { h, icon, modal, toast, flyIcons, confetti, ICON, fluent, IconName } from './dom';
import { ART } from '../assets/art';
import { RoomId } from '../data/house';

const center = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
const resEl = (k: 'coin' | 'star' | 'diamond') => document.getElementById(k === 'coin' ? 'res-coins' : k === 'star' ? 'res-stars' : 'res-diamonds');

export function flyReward(r: { coins?: number; diamonds?: number; stars?: number }, from = center()) {
  if (r.coins) flyIcons('coin', from, resEl('coin'), Math.min(10, 3 + Math.floor(r.coins / 100)));
  if (r.stars) flyIcons('star', from, resEl('star'), Math.min(8, 2 + r.stars));
  if (r.diamonds) flyIcons('diamond', from, resEl('diamond'), Math.min(8, 2 + Math.floor(r.diamonds / 3)));
}

export function rewardRow(r: { coins?: number; diamonds?: number; stars?: number; boosters?: Record<string, number> }) {
  const items: HTMLElement[] = [];
  if (r.stars) items.push(h('div', { class: 'reward' }, icon('star'), '+' + r.stars));
  if (r.coins) items.push(h('div', { class: 'reward' }, icon('coin'), '+' + r.coins.toLocaleString('he-IL')));
  if (r.diamonds) items.push(h('div', { class: 'reward' }, icon('diamond'), '+' + r.diamonds));
  if (r.boosters) for (const [k, v] of Object.entries(r.boosters)) items.push(h('div', { class: 'reward' }, icon(boosterIcon(k)), '+' + v));
  return h('div', { class: 'reward-row' }, ...items);
}

export function boosterIcon(k: string): keyof typeof ICON {
  return (({ hammer: 'hammer', shuffle: 'shuffle', broom: 'broom', rocket: 'rocket', bomb: 'bomb', rainbow: 'rainbow', moves: 'plus5' } as Record<string, keyof typeof ICON>)[k] || 'star');
}

export const BOOSTER_NAMES: Record<string, string> = {
  hammer: 'פטיש',
  shuffle: 'ערבוב',
  broom: 'מטאטא',
  rocket: 'טיל',
  bomb: 'פצצה',
  rainbow: 'כדור קסם',
  moves: '‎+5 מהלכים',
};

export function confirmDialog(title: string, text: string, okText: string, onOk: () => void, color: 'red' | 'orange' | 'green' | 'blue' = 'orange') {
  const m = modal({
    title,
    color,
    body: [h('p', { class: 'center', style: { fontSize: '17px', fontWeight: '700' } }, text)],
    foot: [
      h('button', { class: 'btn gray', onclick: () => m.close() }, 'ביטול'),
      h('button', { class: 'btn ' + (color === 'red' ? 'red' : ''), onclick: () => { m.close(); onOk(); } }, okText),
    ],
  });
  return m;
}

// ------------------------------------------------------------------ settings

export function openSettings(opts: { onReset?: () => void; inGame?: boolean } = {}) {
  const s = store.s.settings;
  const toggle = (key: 'sound' | 'music' | 'vibration') => {
    const t = h('div', { class: 'toggle' + (s[key] ? ' on' : ''), role: 'switch' });
    t.addEventListener('click', () => {
      s[key] = !s[key];
      t.classList.toggle('on', s[key]);
      store.commit();
      sfx.unlock();
      if (key === 'music') sfx.setMusicMode(opts.inGame ? 'game' : 'home');
      if (key === 'sound' && s.sound) sfx.click();
      if (key === 'vibration' && s.vibration) sfx.vibrate(40);
    });
    return t;
  };
  const qualities: [typeof s.quality, string][] = [['low', 'חסכוני'], ['medium', 'רגיל'], ['high', 'גבוה']];
  const seg = h('div', { class: 'seg' }, ...qualities.map(([q, name]) => {
    const b = h('button', { class: s.quality === q ? 'on' : '', onclick: () => {
      if (s.quality === q) return;
      s.quality = q;
      store.saveNow();
      seg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      toast('איכות הגרפיקה תתעדכן מיד…');
      setTimeout(() => location.reload(), 700);
    } }, name);
    return b;
  }));
  const body: Node[] = [
    h('div', { class: 'setting' }, h('span', {}, 'צלילים'), toggle('sound')),
    h('div', { class: 'setting' }, h('span', {}, 'מוזיקה'), toggle('music')),
    h('div', { class: 'setting' }, h('span', {}, 'רטט'), toggle('vibration')),
    h('div', { class: 'setting' }, h('span', {}, 'איכות גרפיקה'), seg),
  ];
  if (!opts.inGame) {
    const st = store.s.stats;
    body.push(
      h('div', { class: 'setting', style: { flexDirection: 'column', alignItems: 'stretch', fontSize: '15px' } },
        h('div', {}, 'הסטטיסטיקה שלי'),
        h('div', { class: 'muted' }, `שלבים שנוצחו: ${st.wins} · משחקים: ${st.plays} · משימות שהושלמו: ${store.s.tasksDone.length}`),
        h('div', { class: 'muted' }, `פריטים שנאספו: ${st.collected.toLocaleString('he-IL')} · מיוחדים שנוצרו: ${st.specials}`),
      ),
      h('button', { class: 'btn red small', style: { width: '100%', marginTop: '4px' }, onclick: () => {
        confirmDialog('איפוס התקדמות', 'כל ההתקדמות, המטבעות והשיפוצים יימחקו. להמשיך?', 'מחק הכל', () => {
          store.reset();
          location.reload();
        }, 'red');
      } }, 'איפוס התקדמות'),
      h('p', { class: 'muted center', style: { margin: '12px 0 0', fontSize: '13px' } }, 'עולם הבית · גרסה 1.1 · ההתקדמות נשמרת אוטומטית במכשיר'),
      h('p', { class: 'muted center', style: { margin: '4px 0 0', fontSize: '12px', direction: 'ltr' } }, 'Music: "12 Mornings" by Audionautix.com (CC BY 4.0)'),
    );
  }
  return modal({ title: 'הגדרות', color: 'blue', body });
}

// ------------------------------------------------------------------ daily gift

export function openDaily(onChange: () => void) {
  const st = dailyStatus();
  const cards = DAILY_GIFTS.map((g, i) => {
    const claimed = !st.canClaim ? i <= st.index : i < st.index;
    const today = st.canClaim && i === st.index;
    const parts: HTMLElement[] = [];
    if (g.coins) parts.push(h('div', {}, icon('coin'), h('div', { class: 'amt' }, g.coins.toLocaleString('he-IL'))));
    if (g.diamonds) parts.push(h('div', {}, icon('diamond'), h('div', { class: 'amt' }, String(g.diamonds))));
    if (g.boosters) parts.push(h('div', { style: { display: 'flex', justifyContent: 'center' } }, ...Object.keys(g.boosters).map((k) => icon(boosterIcon(k)))));
    return h('div', { class: 'day' + (i === 6 ? ' big' : '') + (claimed ? ' claimed' : '') + (today ? ' today' : '') }, `יום ${i + 1}`, h('div', { style: { display: 'flex', justifyContent: 'center', gap: '6px' } }, ...parts));
  });
  const btn = h('button', { class: 'btn big', disabled: !st.canClaim ? true : undefined }, st.canClaim ? 'אסוף מתנה' : 'חזור מחר למתנה הבאה');
  const m = modal({
    title: 'מתנה יומית',
    color: 'orange',
    body: [h('p', { class: 'muted center', style: { marginTop: '0' } }, 'היכנס בכל יום ברציפות לקבלת מתנות גדולות יותר!'), h('div', { class: 'days' }, ...cards)],
    foot: [btn],
  });
  btn.addEventListener('click', () => {
    const gift = claimDaily();
    if (!gift) return;
    sfx.win();
    const r = btn.getBoundingClientRect();
    flyReward(gift, { x: r.left + r.width / 2, y: r.top });
    if (gift.boosters) toast('מגברים נוספו לתיק שלך!');
    m.close();
    onChange();
  });
  return m;
}

// ------------------------------------------------------------------ missions

export function openMissions(onChange: () => void) {
  const render = () => {
    const list = ensureMissions();
    return list.map((ms, i) => {
      const def = MISSION_DEFS.find((d) => d.id === ms.id)!;
      const pct = Math.round((ms.progress / ms.target) * 100);
      const ready = !ms.claimed && ms.progress >= ms.target;
      const btn = ms.claimed
        ? h('span', { style: { color: 'var(--green-d)', fontWeight: '900', display: 'inline-flex', alignItems: 'center', gap: '4px' } }, fluent('check-mark-button', 22), 'הושלם')
        : h('button', { class: 'btn small ' + (ready ? '' : 'gray'), disabled: ready ? undefined : true, onclick: (e: MouseEvent) => {
          const rw = claimMission(i);
          if (!rw) return;
          sfx.win();
          flyReward(rw, { x: e.clientX, y: e.clientY });
          body.replaceChildren(...render());
          onChange();
        } }, h('span', { style: { display: 'inline-flex', gap: '4px', alignItems: 'center' } }, def.reward.coins ? icon('coin') : icon('diamond'), String(def.reward.coins || def.reward.diamonds)));
      return h('div', { class: 'mission' },
        h('div', { class: 'row' }, h('div', { class: 'txt' }, def.text(ms.target)), btn),
        h('div', { class: 'bar' }, h('i', { style: { width: pct + '%' } }), h('span', {}, `${ms.progress}/${ms.target}`)),
      );
    });
  };
  const body = h('div', {}, ...render());
  return modal({ title: 'משימות יומיות', color: 'green', body: [h('p', { class: 'muted center', style: { marginTop: '0' } }, 'משימות חדשות בכל יום!'), body] });
}

// ------------------------------------------------------------------ shop / exchange

const OFFERS: { id: string; give: { coins?: number; boosters?: Record<string, number> }; cost: number; title: string; ico: IconName }[] = [
  { id: 'c1', give: { coins: 600 }, cost: 6, title: 'שק מטבעות', ico: 'coinbag' },
  { id: 'c2', give: { coins: 2200 }, cost: 20, title: 'ערימת מטבעות', ico: 'coinstack' },
  { id: 'c3', give: { coins: 6000 }, cost: 50, title: 'אוצר מטבעות', ico: 'treasure' },
  { id: 'b1', give: { boosters: { hammer: 3 } }, cost: 12, title: '3 פטישים', ico: 'hammer' },
  { id: 'b2', give: { boosters: { shuffle: 3 } }, cost: 9, title: '3 ערבובים', ico: 'shuffle' },
  { id: 'b3', give: { boosters: { broom: 3 } }, cost: 14, title: '3 מטאטאים', ico: 'broom' },
  { id: 'b4', give: { boosters: { rocket: 2, bomb: 2, rainbow: 1 } }, cost: 18, title: 'חבילת פתיחה', ico: 'toolbox' },
];

export function openShop() {
  const grid = h('div', { class: 'grid' }, ...OFFERS.map((o) => h('div', { class: 'card', onclick: (e: MouseEvent) => {
    if (!store.spend({ diamonds: o.cost })) {
      toast('אין מספיק יהלומים. השלם משימות ואסוף מתנות כדי להרוויח עוד!');
      sfx.bad();
      return;
    }
    if (o.give.coins) store.give({ coins: o.give.coins });
    if (o.give.boosters) {
      for (const [k, v] of Object.entries(o.give.boosters)) store.s.boosters[k] = (store.s.boosters[k] || 0) + v;
      store.commit();
      toast('נוסף לתיק המגברים!');
    }
    sfx.coin();
    flyReward({ coins: o.give.coins }, { x: e.clientX, y: e.clientY });
  } },
    h('div', { class: 'thumb' }, h('span', { style: { width: '56px', height: '56px', display: 'flex' } }, icon(o.ico))),
    h('div', { class: 'name' }, o.title),
    h('div', { class: 'price' }, icon('diamond'), String(o.cost)),
  )));
  return modal({
    title: 'החנות',
    color: 'blue',
    body: [h('p', { class: 'muted center', style: { marginTop: '0' } }, 'יהלומים מרוויחים במשימות שיפוץ, במתנה היומית, במשימות היומיות ובתיבות של חדרים מושלמים.'), grid],
  });
}

// ------------------------------------------------------------------ room chest

export function openChest(room: RoomId, reward: { coins: number; diamonds: number }, onClaim: () => void) {
  const chest = h('div', { class: 'chest', html: chestSvg() });
  const m = modal({
    title: `${roomName(room)} הושלם!`,
    color: 'orange',
    closable: false,
    body: [h('p', { class: 'center', style: { fontWeight: '700', marginTop: 0 } }, 'כל הכבוד! סיימת לשפץ את החדר. הנה תיבת אוצר בשבילך:'), chest, rewardRow(reward)],
    foot: [h('button', { class: 'btn big', onclick: (e: MouseEvent) => {
      store.s.chests.push(room);
      store.give(reward);
      sfx.win();
      confetti(90);
      flyReward(reward, { x: e.clientX, y: e.clientY });
      m.close();
      onClaim();
    } }, 'פתח את התיבה')],
  });
  return m;
}

function chestSvg() {
  if (ART.ui_chest) return `<img src="${ART.ui_chest}" alt="" draggable="false" style="width:100%;height:100%;object-fit:contain;animation:wiggle 1.2s infinite;filter:drop-shadow(0 6px 8px rgba(0,0,0,.35))">`;
  return `<svg viewBox="0 0 140 120" style="width:100%;height:100%;animation:wiggle 1.2s infinite">
  <defs><linearGradient id="chw" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c47a3a"/><stop offset="1" stop-color="#7a4318"/></linearGradient>
  <linearGradient id="chg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#e0a020"/></linearGradient></defs>
  <ellipse cx="70" cy="112" rx="56" ry="7" fill="rgba(0,0,0,.25)"/>
  <rect x="16" y="52" width="108" height="56" rx="8" fill="url(#chw)" stroke="#4a2608" stroke-width="3"/>
  <path d="M16 56c0-30 24-44 54-44s54 14 54 44z" fill="url(#chw)" stroke="#4a2608" stroke-width="3"/>
  <rect x="12" y="50" width="116" height="10" rx="4" fill="url(#chg)" stroke="#8a5a10" stroke-width="2"/>
  <rect x="34" y="14" width="10" height="94" fill="url(#chg)" stroke="#8a5a10" stroke-width="2"/>
  <rect x="96" y="14" width="10" height="94" fill="url(#chg)" stroke="#8a5a10" stroke-width="2"/>
  <rect x="58" y="48" width="24" height="26" rx="5" fill="url(#chg)" stroke="#8a5a10" stroke-width="2.5"/>
  <circle cx="70" cy="60" r="4" fill="#5a3408"/>
  </svg>`;
}
