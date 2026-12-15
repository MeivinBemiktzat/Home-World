// Level definitions. The first levels are hand-made; the rest are produced by a deterministic generator.
// To add a hand-made level, append to HANDMADE (layout chars documented below).
//
// Layout characters:
//   '.' normal cell        ' ' hole (no cell)
//   'b' box, 1 layer       'B' box, 2 layers      'C' box, 3 layers
//   'i' ice, 1 layer       'I' ice, 2 layers
//   'd' stain, 1 layer     'D' stain, 2 layers
import { mulberry32, randInt } from '../core/util';

export type GoalType = 'color' | 'box' | 'ice' | 'dust' | 'score';
export interface Goal {
  type: GoalType;
  color?: number;
  count: number;
}

export interface LevelDef {
  id: number;
  layout: string[];
  colors: number;
  moves: number;
  goals: Goal[];
  stars: [number, number, number];
  hint?: string;
}

const H: Omit<LevelDef, 'stars' | 'id'>[] = [
  { layout: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'], colors: 4, moves: 20, goals: [{ type: 'color', color: 0, count: 15 }], hint: 'החלק פריט לצד כדי ליצור שורה של 3 פריטים זהים!' },
  { layout: ['........', '........', '........', '........', '........', '........', '........', '........'], colors: 4, moves: 22, goals: [{ type: 'color', color: 1, count: 20 }, { type: 'color', color: 3, count: 20 }], hint: 'התאם 4 בשורה כדי ליצור טיל!' },
  { layout: ['........', '........', '..dddd..', '..dddd..', '..dddd..', '..dddd..', '........', '........'], colors: 4, moves: 22, goals: [{ type: 'dust', count: 16 }], hint: 'נקה את הכתמים ע״י התאמות מעליהם.' },
  { layout: ['........', '........', '........', 'bb....bb', 'bb....bb', '........', '........', '........'], colors: 4, moves: 24, goals: [{ type: 'box', count: 8 }], hint: 'שבור ארגזים ע״י התאמות לידם.' },
  { layout: [' ...... ', '........', '........', '........', '........', '........', '........', ' ...... '], colors: 5, moves: 24, goals: [{ type: 'color', color: 2, count: 25 }, { type: 'color', color: 4, count: 25 }], hint: 'התאמה בצורת L או T יוצרת פצצה!' },
  { layout: ['........', '........', '.iiiiii.', '........', '........', '.iiiiii.', '........', '........'], colors: 5, moves: 25, goals: [{ type: 'ice', count: 12 }], hint: 'פריטים בקרח לא זזים – התאם אותם או פוצץ לידם.' },
  { layout: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'], colors: 5, moves: 24, goals: [{ type: 'color', color: 0, count: 30 }, { type: 'color', color: 5, count: 30 }], hint: 'התאם 5 בשורה ליצירת כדור קסם!' },
  { layout: ['..d..d..', '.dd..dd.', '........', 'bb....bb', 'bb....bb', '........', '.dd..dd.', '..d..d..'], colors: 5, moves: 26, goals: [{ type: 'dust', count: 12 }, { type: 'box', count: 8 }], hint: 'ריבוע של 4 פריטים יוצר מטוס נייר שעף אל המטרות!' },
  { layout: ['   ...   ', '  .....  ', ' ....... ', '.........', '.........', '.........', ' ....... ', '  .....  ', '   ...   '], colors: 5, moves: 25, goals: [{ type: 'color', color: 1, count: 35 }, { type: 'color', color: 3, count: 35 }] },
  { layout: ['bbbbbbbb', '........', '........', '..BBBB..', '..BBBB..', '........', '........', 'bbbbbbbb'], colors: 5, moves: 28, goals: [{ type: 'box', count: 24 }] },
  { layout: ['DDDDDDDD', 'D......D', 'D......D', 'D..dd..D', 'D..dd..D', 'D......D', 'D......D', 'DDDDDDDD'], colors: 5, moves: 30, goals: [{ type: 'dust', count: 32 }] },
  { layout: ['.........', '.iiiiiii.', '.i.....i.', '.i.bbb.i.', '.i.bbb.i.', '.i.bbb.i.', '.i.....i.', '.iiiiiii.', '.........'], colors: 5, moves: 30, goals: [{ type: 'ice', count: 24 }, { type: 'box', count: 9 }] },
];

/** Board silhouettes used by the generator (8-9 wide). */
const SHAPES: string[][] = [
  ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'],
  [' ....... ', '.........', '.........', '.........', '.........', '.........', '.........', '.........', ' ....... '],
  ['...   ...', '.........', '.........', '.........', ' ....... ', '.........', '.........', '.........', '...   ...'],
  ['  .....  ', ' ....... ', '.........', '.........', '.........', '.........', '.........', ' ....... ', '  .....  '],
  ['....  ...', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '...  ....'].map((r, i) => (i === 8 ? '....  ...' : r)),
  ['.........', '.........', '..  .  ..', '.........', '.........', '.........', '..  .  ..', '.........', '.........'],
  ['.. ... ..', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.. ... ..'],
  ['........', '........', '........', '........', '........', '........', '........', '........'],
  [' ...... ', '........', '........', '...  ...', '...  ...', '........', '........', ' ...... '],
  ['.........', ' ....... ', '  .....  ', ' ....... ', '.........', '.........', '.........', '.........', '.........'],
];

function cellsOf(layout: string[], chars: string): number {
  let n = 0;
  for (const row of layout) for (const ch of row) if (chars.includes(ch)) n++;
  return n;
}

function scoreStars(moves: number): [number, number, number] {
  return [1, moves * 260, moves * 420];
}

function generate(n: number): LevelDef {
  const r = mulberry32(n * 7919 + 13);
  const shape = SHAPES[(n * 7 + Math.floor(n / 3)) % SHAPES.length].map((s) => s.split(''));
  const rows = shape.length, cols = shape[0].length;
  const tier = Math.min(1, n / 160);
  const colors = n < 25 ? 5 : r() < 0.25 + tier * 0.4 ? 6 : 5;
  const kind = n % 6;
  const setSym = (rr: number, cc: number, ch: string) => {
    if (shape[rr][cc] === ' ') return;
    shape[rr][cc] = ch;
    const mc = cols - 1 - cc;
    if (shape[rr][mc] !== ' ') shape[rr][mc] = ch;
  };
  const goals: Goal[] = [];
  // obstacles
  const boxLayers = n < 40 ? 'b' : n < 90 ? (r() < 0.5 ? 'B' : 'b') : r() < 0.4 ? 'C' : 'B';
  if (kind === 1 || kind === 4) {
    // stain patches
    const pattern = randInt(r, 0, 3);
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < Math.ceil(cols / 2); cc++) {
        const inner = rr > 1 && rr < rows - 2 && cc > 0;
        const p = pattern === 0 ? inner && (rr + cc) % 2 === 0 : pattern === 1 ? rr >= rows - 4 : pattern === 2 ? cc < 2 || rr < 2 : inner;
        if (p && r() < 0.85) setSym(rr, cc, n > 60 && r() < 0.4 ? 'D' : 'd');
      }
  }
  if (kind === 2 || kind === 4 || kind === 5) {
    const style = randInt(r, 0, 3);
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < Math.ceil(cols / 2); cc++) {
        if (rr < 2) continue;
        const p = style === 0 ? rr === rows - 1 || rr === rows - 2 : style === 1 ? cc === Math.floor(cols / 2) - 1 && rr > 2 : style === 2 ? (rr === 4 || rr === 5) && cc > 0 : (rr + cc) % 3 === 0 && rr > 3;
        if (p && shape[rr][cc] === '.') setSym(rr, cc, boxLayers);
      }
  }
  if (kind === 3 || (kind === 5 && n > 30)) {
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < Math.ceil(cols / 2); cc++) {
        const p = (rr === 2 || rr === rows - 3) && cc > 0;
        if (p && shape[rr][cc] === '.' && r() < 0.9) setSym(rr, cc, n > 70 && r() < 0.5 ? 'I' : 'i');
      }
  }
  const layout = shape.map((s) => s.join(''));
  const nDust = cellsOf(layout, 'dD');
  const nBox = cellsOf(layout, 'bBC');
  const nIce = cellsOf(layout, 'iI');
  if (nDust) goals.push({ type: 'dust', count: nDust });
  if (nBox) goals.push({ type: 'box', count: nBox });
  if (nIce) goals.push({ type: 'ice', count: nIce });
  if (goals.length < 2) {
    const c1 = randInt(r, 0, colors - 1);
    const count = 18 + Math.floor(n * 0.25) + randInt(r, 0, 10);
    goals.push({ type: 'color', color: c1, count: Math.min(count, 60) });
    if (goals.length < 2 && r() < 0.6) {
      let c2 = randInt(r, 0, colors - 1);
      if (c2 === c1) c2 = (c1 + 1) % colors;
      goals.push({ type: 'color', color: c2, count: Math.min(count - 4, 55) });
    }
  }
  const obstacleLoad = nDust * 0.35 + nBox * 0.6 + nIce * 0.5;
  let moves = Math.round(18 + obstacleLoad * 0.35 + goals.filter((g) => g.type === 'color').reduce((a, g) => a + g.count, 0) * 0.17 - tier * 4);
  moves = Math.max(16, Math.min(38, moves));
  return { id: n, layout, colors, moves, goals, stars: scoreStars(moves) };
}

export const MAX_LEVEL = 300;

const cache = new Map<number, LevelDef>();
export function getLevel(n: number): LevelDef {
  let l = cache.get(n);
  if (!l) {
    if (n <= H.length) {
      const h = H[n - 1];
      l = { ...h, id: n, stars: scoreStars(h.moves) };
    } else l = generate(n);
    cache.set(n, l);
  }
  return l;
}

export const CHAPTERS = [
  { from: 1, name: 'ראשית הדרך', color: '#7cc576' },
  { from: 21, name: 'עמק הפרחים', color: '#f2a65a' },
  { from: 41, name: 'גבעת הזיתים', color: '#8fb55a' },
  { from: 61, name: 'נחל הצלולים', color: '#5ab0d6' },
  { from: 81, name: 'כרם הענבים', color: '#a275c9' },
  { from: 101, name: 'שדות החיטה', color: '#e0b84a' },
  { from: 121, name: 'יער האלונים', color: '#5f9a54' },
  { from: 141, name: 'מפרץ הצדפים', color: '#4fb3c4' },
  { from: 161, name: 'הר האורנים', color: '#6c8f6a' },
  { from: 181, name: 'עמק השקמים', color: '#d08a5a' },
  { from: 201, name: 'מעיין הזהב', color: '#e6c15a' },
  { from: 221, name: 'גן התמרים', color: '#b6a15a' },
  { from: 241, name: 'חוף הזריחה', color: '#f28a6a' },
  { from: 261, name: 'ארמון השיש', color: '#9aa6c4' },
  { from: 281, name: 'פסגת הכוכבים', color: '#7a6fd6' },
];

export function chapterOf(n: number) {
  let c = CHAPTERS[0];
  for (const ch of CHAPTERS) if (n >= ch.from) c = ch;
  return c;
}
