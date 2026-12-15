// Bonus mini-games (not Match-3): short construction-themed arcade games played between levels.
// The caller awards the rewards from the returned result – the games never give currency themselves.
import './bonus.css';
import { Frame, Game, GameStart, clamp } from './frame';
import { startMemory, memoryPairs } from './memory';
import { startCatch, catchTarget } from './catch';
import { startWhack, whackTarget } from './whack';
import { startStack, stackTarget } from './stack';
import { startShell } from './shell';
import { startSlide, slideTime } from './slide';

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

export const BONUS_GAMES: BonusInfo[] = [
  { id: 'memory', name: 'זיכרון כלים', desc: 'הפכו קלפים ומצאו זוגות של כלי עבודה', icon: 'r_toolbox' },
  { id: 'catch', name: 'תפוס את המטבעות', desc: 'תפסו מטבעות ויהלומים – והיזהרו מהלבנים!', icon: 'r_coinbag' },
  { id: 'whack', name: 'דפיקת מסמרים', desc: 'דפקו את המסמרים לפני שהם נעלמים', icon: 'ui_hammer' },
  { id: 'stack', name: 'מגדל לבנים', desc: 'הפילו לבנים בדיוק ובנו את המגדל הכי גבוה', icon: 'r_bricks' },
  { id: 'shell', name: 'איפה האוצר?', desc: 'עקבו אחרי הארגז עם האוצר כשהארגזים מתערבבים', icon: 'b_box1' },
  { id: 'slide', name: 'פאזל החדר', desc: 'הזיזו את החלקים והרכיבו את תמונת החדר', icon: 'room_living' },
];

interface GameDef {
  start: GameStart;
  theme: string;
  rules: string;
  goal: (d: number, special: boolean) => string;
}

const DEFS: Record<BonusKind, GameDef> = {
  memory: { start: startMemory, theme: 'wood', rules: 'הפכו שני קלפים בכל פעם ומצאו את כל הזוגות לפני שהזמן נגמר.', goal: (d) => `למצוא ${memoryPairs(d)} זוגות` },
  catch: { start: startCatch, theme: 'sky', rules: 'גררו את ארגז הכלים ימינה ושמאלה ותפסו מטבעות, יהלומים וכוכבים. לבנה שנופלת עליכם = פסילה!', goal: (d, s) => `לאסוף ${catchTarget(d, s)} נקודות` },
  whack: { start: startWhack, theme: 'board', rules: 'הקישו על המסמרים כשהם קופצים. מסמר זהב שווה יותר – אבל אל תפגעו בדלי הצבע!', goal: (d, s) => `לצבור ${whackTarget(d, s)} נקודות ב-30 שניות` },
  stack: { start: startStack, theme: 'site', rules: 'הקישו כדי להפיל את הלבנה. מה שבולט מעבר למגדל – נחתך!', goal: (d, s) => `לבנות מגדל של ${stackTarget(d, s)} קומות` },
  shell: { start: startShell, theme: 'warehouse', rules: 'זכרו מתחת לאיזה ארגז מסתתר האוצר, עקבו אחריו בזמן הערבוב ובחרו נכון.', goal: () => 'לנצח ב-2 מתוך 3 סיבובים' },
  slide: { start: startSlide, theme: 'room', rules: 'הקישו על חלק ליד המשבצת הריקה כדי להזיז אותו. הרכיבו את התמונה!', goal: (d, s) => `להרכיב את התמונה תוך ${slideTime(d, s)} שניות` },
};

interface Session {
  frame: Frame;
  game: Game | null;
}
let active: Session | null = null;

/** Opens a bonus game full-screen; resolves when it ends (or the player quits → win:false). */
export async function playBonus(kind: BonusKind, opts: { special?: boolean; difficulty?: number } = {}): Promise<BonusResult> {
  if (active) active.frame.quit();
  const info = BONUS_GAMES.find((g) => g.id === kind) || BONUS_GAMES[0];
  const def = DEFS[info.id];
  const special = !!opts.special;
  const d = clamp((opts.difficulty ?? 0.3) + (special ? 0.15 : 0), 0, 1);
  const quitResult: BonusResult = { win: false, score: 0, stars: 0 };

  const frame = new Frame({ name: info.name, icon: info.icon, rules: def.rules, goal: def.goal(d, special), theme: def.theme, special });
  const session: Session = { frame, game: null };
  active = session;
  const done = (r: BonusResult) => {
    session.game?.destroy();
    session.game = null;
    frame.destroy();
    if (active === session) active = null;
    return r;
  };

  try {
    const go = await Promise.race([frame.intro(), frame.quitted.then(() => false)]);
    if (!go || frame.closed) return done(quitResult);
    await Promise.race([frame.countdown(), frame.quitted]);
    if (frame.closed) return done(quitResult);

    type Fin = { r: BonusResult; delay: number; lostTitle?: string };
    let finished = false;
    const fin = await Promise.race([
      new Promise<Fin>((res) => {
        session.game = def.start({
          stage: frame.stage,
          hud: frame.hud,
          d,
          special,
          finish: (r, delay = 0, lostTitle) => {
            if (finished) return;
            finished = true;
            res({ r, delay, lostTitle });
          },
        });
        frame.onPauseChange = (p) => session.game?.pause(p);
        if (frame.paused) session.game.pause(true);
      }),
      frame.quitted.then(() => null),
    ]);
    if (!fin || frame.closed) return done(quitResult);
    if (fin.delay) await Promise.race([frame.wait(fin.delay), frame.quitted]);
    if (frame.closed) return done(quitResult);
    frame.onPauseChange = () => {};
    session.game?.pause(true);
    const r: BonusResult = { win: fin.r.win, score: Math.max(0, Math.round(fin.r.score)), stars: fin.r.win ? (clamp(fin.r.stars, 1, 3) as 1 | 2 | 3) : 0 };
    await Promise.race([frame.end(r, `ניקוד: ${r.score}`, fin.lostTitle), frame.quitted]);
    return done(r);
  } catch (e) {
    console.error('bonus game failed', e);
    return done(quitResult);
  }
}

// test hook: lets automated UI tests read the running game's state
(window as unknown as { __bonusDebug: () => unknown }).__bonusDebug = () => active?.game?.debug?.() ?? null;

export function isBonusOpen() {
  return !!active;
}

/** Android back button while a bonus game is open: asks to quit (or closes the end card). Returns true when handled. */
export function bonusBack(): boolean {
  if (!active) return false;
  active.frame.askQuit();
  return true;
}

/** App paused/resumed (Android). */
export function bonusPause(paused: boolean) {
  active?.frame.setPause('app', paused);
}
