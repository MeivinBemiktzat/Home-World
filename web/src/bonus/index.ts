// Bonus mini-games (not Match-3). Stub – the real games are implemented in this folder.
export type BonusKind = 'memory' | 'catch' | 'whack' | 'stack' | 'shell' | 'slide';

export interface BonusInfo {
  id: BonusKind;
  name: string;
  desc: string;
  /** sprite name from src/assets/sprites (without .webp) */
  icon: string;
}

export interface BonusResult {
  win: boolean;
  score: number;
  stars: 0 | 1 | 2 | 3;
}

export const BONUS_GAMES: BonusInfo[] = [];

/** Opens a bonus game full-screen; resolves when it ends (or the player quits → win:false). */
export function playBonus(kind: BonusKind, opts: { special?: boolean; difficulty?: number } = {}): Promise<BonusResult> {
  void kind;
  void opts;
  return Promise.resolve({ win: true, score: 0, stars: 3 });
}

export function isBonusOpen() {
  return false;
}

/** Android back button while a bonus game is open: quits it. Returns true when handled. */
export function bonusBack(): boolean {
  return false;
}

/** App paused/resumed (Android). */
export function bonusPause(paused: boolean) {
  void paused;
}
