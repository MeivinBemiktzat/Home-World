// Extra game systems: wheel of fortune, achievements, win streak, bonus-game rewards.
import { store } from './state';
import { todayKey, hashStr } from './util';
import { HOUSE_COUNT } from '../data/houses';

// ------------------------------------------------------------------ wheel of fortune

export interface WheelPrize {
  label: string;
  icon: string; // sprite name
  coins?: number;
  diamonds?: number;
  boosters?: Record<string, number>;
  weight: number;
  color: string;
}

export const WHEEL: WheelPrize[] = [
  { label: '300', icon: 'r_coinstack', coins: 300, weight: 22, color: '#ffcf3f' },
  { label: '5', icon: 'ui_diamond', diamonds: 5, weight: 18, color: '#5ab8ff' },
  { label: 'טיל+פצצה', icon: 'sp_bomb', boosters: { rocket: 1, bomb: 1 }, weight: 14, color: '#ff8a4c' },
  { label: '800', icon: 'r_coinbag', coins: 800, weight: 14, color: '#ffd966' },
  { label: '2 פטישים', icon: 'ui_hammer', boosters: { hammer: 2 }, weight: 12, color: '#8fd36a' },
  { label: '15', icon: 'r_diamonds', diamonds: 15, weight: 9, color: '#7fd0ff' },
  { label: '2 קשתות', icon: 'sp_rainbow', boosters: { rainbow: 2 }, weight: 8, color: '#c79cff' },
  { label: 'ג׳קפוט!', icon: 'r_chest_open', coins: 2500, diamonds: 30, weight: 3, color: '#ff5f8f' },
];

export function rollWheel(): number {
  const tot = WHEEL.reduce((a, p) => a + p.weight, 0);
  let x = Math.random() * tot;
  for (let i = 0; i < WHEEL.length; i++) {
    x -= WHEEL[i].weight;
    if (x <= 0) return i;
  }
  return 0;
}

export function givePrize(p: { coins?: number; diamonds?: number; boosters?: Record<string, number> }) {
  if (p.boosters) for (const [k, v] of Object.entries(p.boosters)) store.s.boosters[k] = (store.s.boosters[k] || 0) + v;
  store.give({ coins: p.coins, diamonds: p.diamonds });
}

/** The daily special challenge (a bonus game) can be played once a day for a wheel spin. */
export function specialAvailable() {
  return store.s.wheel.specialDay !== todayKey();
}

export function specialKindOfDay<T extends string>(kinds: T[]): T {
  return kinds[hashStr(todayKey()) % kinds.length];
}

// ------------------------------------------------------------------ win streak

/** Free start boosters for consecutive wins. */
export function streakBoosters(): string[] {
  const s = store.s.streak;
  const out: string[] = [];
  if (s >= 1) out.push('plane');
  if (s >= 2) out.push('rocket');
  if (s >= 3) out.push('bomb');
  return out;
}

// ------------------------------------------------------------------ bonus game rewards

export function bonusReward(stars: number, level: number, special = false) {
  const k = 1 + Math.min(2, level / 400);
  if (stars <= 0) return { coins: Math.round(40 * k) };
  const r: { coins: number; diamonds?: number; boosters?: Record<string, number> } = { coins: Math.round([0, 120, 250, 450][stars] * k) };
  if (stars === 3) r.diamonds = special ? 10 : 5;
  if (stars >= 2) r.boosters = { [['hammer', 'shuffle', 'rocket', 'bomb', 'broom'][Math.floor(Math.random() * 5)]]: 1 };
  return r;
}

/** Levels after which a bonus game is offered (first win only). */
export function bonusAfterLevel(n: number) {
  return n >= 8 && n % 7 === 0;
}

// ------------------------------------------------------------------ achievements

export interface Achievement {
  id: string;
  title: string;
  icon: string;
  target: number;
  value: () => number;
  reward: { coins?: number; diamonds?: number };
}

const threeStars = () => Object.values(store.s.levels).filter((v) => v >= 3).length;
const levelsWon = () => Object.keys(store.s.levels).length;
const housesDone = () => store.s.archive.length;

function chain(id: string, title: (n: number) => string, icon: string, targets: number[], value: () => number, reward: (i: number) => { coins?: number; diamonds?: number }): Achievement[] {
  return targets.map((t, i) => ({ id: `${id}${t}`, title: title(t), icon, target: t, value, reward: reward(i) }));
}

export const ACHIEVEMENTS: Achievement[] = [
  ...chain('lv', (n) => `לנצח ב-${n} שלבים`, 'ui_map', [10, 25, 50, 100, 200, 300, 500, 750, 1000], levelsWon, (i) => ({ coins: 300 + i * 200, diamonds: 5 + i * 5 })),
  ...chain('st', (n) => `${n} שלבים עם 3 כוכבים`, 'ui_star', [10, 50, 100, 250, 500], threeStars, (i) => ({ diamonds: 10 + i * 10 })),
  ...chain('hs', (n) => (n === 1 ? 'לסיים לשפץ בית שלם' : `לסיים לשפץ ${n} בתים`), 'ui_home', [1, 3, 5, 10, 20, 30, 40, HOUSE_COUNT], housesDone, (i) => ({ coins: 1000 + i * 500, diamonds: 20 + i * 10 })),
  ...chain('sp', (n) => `ליצור ${n} פריטים מיוחדים`, 'sp_rainbow', [50, 250, 1000, 3000], () => store.s.stats.specials, (i) => ({ coins: 400 + i * 400 })),
  ...chain('cl', (n) => `לאסוף ${n.toLocaleString('he-IL')} פריטים`, 'p_apple', [1000, 5000, 20000, 60000], () => store.s.stats.collected, (i) => ({ coins: 400 + i * 400 })),
  ...chain('bn', (n) => `לנצח ב-${n} משחקי בונוס`, 'r_giftbox', [3, 10, 30, 75], () => store.s.bonus.wins, (i) => ({ diamonds: 8 + i * 6 })),
  ...chain('wh', (n) => `לסובב את גלגל המזל ${n} פעמים`, 'r_wheel', [5, 20, 60], () => store.s.wheel.spun, (i) => ({ coins: 500 + i * 500 })),
  ...chain('bs', (n) => `להשתמש ב-${n} מגברים`, 'ui_hammer', [10, 50, 200], () => store.s.stats.boostersUsed, (i) => ({ coins: 300 + i * 300 })),
];

export function achievementsReady() {
  return ACHIEVEMENTS.filter((a) => !store.s.ach.includes(a.id) && a.value() >= a.target).length;
}

export function claimAchievement(a: Achievement) {
  if (store.s.ach.includes(a.id) || a.value() < a.target) return false;
  store.s.ach.push(a.id);
  store.give(a.reward);
  return true;
}
