// Game state + reliable persistence (localStorage + native atomic file with backup).
import { Emitter, todayKey } from './util';
import { SLOTS, FINISH_SLOTS, TASKS, RoomId } from '../data/house';

export interface PlacedSlot {
  v: string; // item id
  x?: number;
  z?: number;
  r?: number;
}

export interface ExtraItem {
  uid: string;
  item: string;
  room: RoomId;
  x: number;
  z: number;
  r: number;
}

export interface Mission {
  id: string;
  target: number;
  progress: number;
  claimed: boolean;
}

export interface GameState {
  v: number;
  savedAt: number;
  coins: number;
  diamonds: number;
  stars: number;
  xp: number;
  levels: Record<string, number>; // level -> best stars
  maxLevel: number; // highest unlocked level (1-based)
  boosters: Record<string, number>;
  tasksDone: string[];
  slots: Record<string, PlacedSlot>;
  finishes: Record<string, string>;
  owned: string[];
  extras: ExtraItem[];
  daily: { last: string; streak: number };
  missions: { day: string; list: Mission[] };
  settings: { sound: boolean; music: boolean; vibration: boolean; quality: 'low' | 'medium' | 'high' };
  stats: { wins: number; plays: number; specials: number; boostersUsed: number; collected: number };
  flags: Record<string, boolean>;
  chests: string[];
}

export const SAVE_VERSION = 1;
const KEY = 'homeworld_save_v1';

declare global {
  interface Window {
    HWNative?: {
      saveData(key: string, data: string): boolean;
      loadData(key: string): string;
      loadBackup(key: string): string;
      vibrate(ms: number): void;
      isNative(): boolean;
    };
  }
}

export function defaultState(): GameState {
  const slots: Record<string, PlacedSlot> = {};
  for (const s of SLOTS) slots[s.id] = { v: s.initial };
  const finishes: Record<string, string> = {};
  for (const f of FINISH_SLOTS) finishes[f.id] = f.initial;
  return {
    v: SAVE_VERSION,
    savedAt: 0,
    coins: 500,
    diamonds: 25,
    stars: 1,
    xp: 0,
    levels: {},
    maxLevel: 1,
    boosters: { hammer: 2, shuffle: 2, broom: 1, rocket: 1, bomb: 1, rainbow: 1, moves: 0 },
    tasksDone: [],
    slots,
    finishes,
    owned: [],
    extras: [],
    daily: { last: '', streak: 0 },
    missions: { day: '', list: [] },
    settings: { sound: true, music: true, vibration: true, quality: 'high' },
    stats: { wins: 0, plays: 0, specials: 0, boostersUsed: 0, collected: 0 },
    flags: {},
    chests: [],
  };
}

function checksum(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

function pack(st: GameState): string {
  const body = JSON.stringify(st);
  return JSON.stringify({ c: checksum(body), b: body });
}

function unpack(raw: string | null | undefined): GameState | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o.b !== 'string' || checksum(o.b) !== o.c) return null;
    const st = JSON.parse(o.b) as GameState;
    if (typeof st.coins !== 'number') return null;
    return st;
  } catch {
    return null;
  }
}

/** Fill missing fields after updates so old saves keep working. */
function migrate(st: GameState): GameState {
  const d = defaultState();
  const out: any = { ...d, ...st };
  out.boosters = { ...d.boosters, ...(st.boosters || {}) };
  out.settings = { ...d.settings, ...(st.settings || {}) };
  out.stats = { ...d.stats, ...(st.stats || {}) };
  out.slots = { ...d.slots, ...(st.slots || {}) };
  out.finishes = { ...d.finishes, ...(st.finishes || {}) };
  out.flags = st.flags || {};
  out.v = SAVE_VERSION;
  return out as GameState;
}

type Events = { change: GameState; currency: { coins: number; diamonds: number; stars: number } };

class Store extends Emitter<Events> {
  s: GameState = defaultState();
  private timer: any = 0;

  load() {
    const candidates: GameState[] = [];
    try {
      const a = unpack(localStorage.getItem(KEY));
      if (a) candidates.push(a);
      const b = unpack(localStorage.getItem(KEY + '_bak'));
      if (b) candidates.push(b);
    } catch {}
    if (window.HWNative) {
      try {
        const n = unpack(window.HWNative.loadData('main'));
        if (n) candidates.push(n);
        const nb = unpack(window.HWNative.loadBackup('main'));
        if (nb) candidates.push(nb);
      } catch {}
    }
    candidates.sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0));
    this.s = candidates.length ? migrate(candidates[0]) : defaultState();
  }

  /** Immediate, synchronous save to every storage. */
  saveNow() {
    clearTimeout(this.timer);
    this.timer = 0;
    this.s.savedAt = Date.now();
    const data = pack(this.s);
    try {
      const prev = localStorage.getItem(KEY);
      if (prev) localStorage.setItem(KEY + '_bak', prev);
      localStorage.setItem(KEY, data);
    } catch {}
    if (window.HWNative) {
      try {
        window.HWNative.saveData('main', data);
      } catch {}
    }
  }

  /** Debounced save + change notification. */
  commit() {
    this.emit('change', this.s);
    this.emit('currency', { coins: this.s.coins, diamonds: this.s.diamonds, stars: this.s.stars });
    if (!this.timer) this.timer = setTimeout(() => this.saveNow(), 400);
  }

  canAfford(p: { coins?: number; diamonds?: number; stars?: number }) {
    return (p.coins || 0) <= this.s.coins && (p.diamonds || 0) <= this.s.diamonds && (p.stars || 0) <= this.s.stars;
  }

  spend(p: { coins?: number; diamonds?: number; stars?: number }) {
    if (!this.canAfford(p)) return false;
    this.s.coins -= p.coins || 0;
    this.s.diamonds -= p.diamonds || 0;
    this.s.stars -= p.stars || 0;
    this.commit();
    return true;
  }

  give(p: { coins?: number; diamonds?: number; stars?: number }) {
    this.s.coins += p.coins || 0;
    this.s.diamonds += p.diamonds || 0;
    this.s.stars += p.stars || 0;
    this.commit();
  }

  isTaskDone(id: string) {
    return this.s.tasksDone.includes(id);
  }

  isRoomUnlocked(room: RoomId) {
    if (room === 'living') return true;
    const unlockTask = TASKS.find((t) => t.unlock === room);
    return !unlockTask || this.isTaskDone(unlockTask.id);
  }

  reset() {
    this.s = defaultState();
    this.saveNow();
    this.commit();
  }
}

export const store = new Store();

export function today() {
  return todayKey();
}
