// Economy rules: level rewards, daily gifts, daily missions, task availability, room chests.
import { store, Mission } from './state';
import { TASKS, TaskDef, RoomId, ROOMS } from '../data/house';
import { todayKey, daysBetween, mulberry32, hashStr } from './util';

export function levelReward(level: number, stars: number, movesLeft: number, firstTime: boolean, prevStars: number) {
  const base = 40 + Math.min(60, Math.floor(level / 4) * 2);
  const coins = Math.round((base + movesLeft * 12 + stars * 10) * (firstTime ? 1 : 0.5));
  // first win gives all earned stars; replays give only improvement (min 1 star as a thank you for playing)
  const starGain = firstTime ? stars : Math.max(1, stars - prevStars);
  return { coins, stars: starGain };
}

export const DAILY_GIFTS: { coins?: number; diamonds?: number; boosters?: Record<string, number> }[] = [
  { coins: 150 },
  { coins: 250 },
  { diamonds: 5 },
  { boosters: { hammer: 1, shuffle: 1 } },
  { coins: 400 },
  { diamonds: 10 },
  { coins: 600, diamonds: 15, boosters: { rocket: 1, bomb: 1, rainbow: 1 } },
];

export function dailyStatus() {
  const d = store.s.daily;
  const today = todayKey();
  if (d.last === today) return { canClaim: false, index: (d.streak - 1 + 7) % 7 };
  const gap = d.last ? daysBetween(d.last, today) : 99;
  const streak = gap === 1 ? d.streak : 0;
  return { canClaim: true, index: streak % 7 };
}

export function claimDaily() {
  const st = dailyStatus();
  if (!st.canClaim) return null;
  const gift = DAILY_GIFTS[st.index];
  const d = store.s.daily;
  const today = todayKey();
  const gap = d.last ? daysBetween(d.last, today) : 99;
  d.streak = (gap === 1 ? d.streak : 0) + 1;
  d.last = today;
  if (gift.boosters) for (const [k, v] of Object.entries(gift.boosters)) store.s.boosters[k] = (store.s.boosters[k] || 0) + v;
  store.give({ coins: gift.coins, diamonds: gift.diamonds });
  return gift;
}

// ------------------------------------------------------------------ missions

export interface MissionDef {
  id: string;
  text: (n: number) => string;
  min: number;
  max: number;
  reward: { coins?: number; diamonds?: number };
}

export const MISSION_DEFS: MissionDef[] = [
  { id: 'win', text: (n) => `נצח ב-${n} שלבים`, min: 2, max: 4, reward: { coins: 200 } },
  { id: 'collect', text: (n) => `אסוף ${n} פריטים בשלבים`, min: 120, max: 260, reward: { coins: 180 } },
  { id: 'special', text: (n) => `צור ${n} פריטים מיוחדים`, min: 6, max: 14, reward: { diamonds: 4 } },
  { id: 'stars3', text: (n) => `סיים ${n} שלבים עם 3 כוכבים`, min: 1, max: 2, reward: { diamonds: 5 } },
  { id: 'task', text: (n) => `השלם ${n} משימות שיפוץ`, min: 1, max: 3, reward: { coins: 250 } },
  { id: 'booster', text: (n) => `השתמש ב-${n} מגברים`, min: 1, max: 3, reward: { coins: 150 } },
  { id: 'decor', text: (n) => `קנה ${n} פריטי עיצוב`, min: 1, max: 2, reward: { coins: 200 } },
];

export function ensureMissions() {
  const today = todayKey();
  const m = store.s.missions;
  if (m.day === today && m.list.length) return m.list;
  const r = mulberry32(hashStr(today));
  const pool = [...MISSION_DEFS];
  const list: Mission[] = [];
  for (let i = 0; i < 3; i++) {
    const def = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const target = def.min + Math.floor(r() * (def.max - def.min + 1));
    list.push({ id: def.id, target, progress: 0, claimed: false });
  }
  store.s.missions = { day: today, list };
  store.commit();
  return list;
}

export function bumpMission(id: string, n = 1) {
  const list = ensureMissions();
  let changed = false;
  for (const m of list) {
    if (m.id === id && !m.claimed && m.progress < m.target) {
      m.progress = Math.min(m.target, m.progress + n);
      changed = true;
    }
  }
  if (changed) store.commit();
}

export function missionsReady() {
  return ensureMissions().filter((m) => !m.claimed && m.progress >= m.target).length;
}

export function claimMission(i: number) {
  const m = ensureMissions()[i];
  if (!m || m.claimed || m.progress < m.target) return null;
  const def = MISSION_DEFS.find((d) => d.id === m.id)!;
  m.claimed = true;
  store.give(def.reward);
  return def.reward;
}

// ------------------------------------------------------------------ tasks

/** Up to 3 tasks that can be done now (stops at an unlock gate). */
export function availableTasks(): TaskDef[] {
  const out: TaskDef[] = [];
  for (const t of TASKS) {
    if (store.isTaskDone(t.id)) continue;
    if (t.unlock && out.length > 0) break;
    out.push(t);
    if (t.unlock || out.length >= 3) break;
  }
  return out;
}

export function roomProgress(room: RoomId) {
  const all = TASKS.filter((t) => t.room === room && !t.unlock);
  const done = all.filter((t) => store.isTaskDone(t.id)).length;
  return { done, total: all.length };
}

export function totalProgress() {
  const done = store.s.tasksDone.length;
  return { done, total: TASKS.length };
}

export function chestForRoom(room: RoomId): { coins: number; diamonds: number } | null {
  const p = roomProgress(room);
  if (p.done < p.total || store.s.chests.includes(room)) return null;
  return { coins: 500, diamonds: 15 };
}

export function roomName(room: RoomId) {
  return ROOMS.find((r) => r.id === room)!.name;
}
