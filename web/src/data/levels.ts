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

export const MAX_LEVEL = 1000;

/** 0 = normal, 1 = hard (every 10th level), 2 = super hard (every 50th level). */
export function levelTier(n: number): 0 | 1 | 2 {
  if (n < 20) return 0;
  if (n % 50 === 0) return 2;
  if (n % 10 === 0) return 1;
  return 0;
}

/** Overall difficulty 0..1 across the 1000 levels (eases in, keeps rising). */
export function difficulty(n: number) {
  const x = Math.min(1, Math.max(0, (n - 12) / 988));
  return Math.pow(x, 0.8);
}

/** Extra silhouettes for later levels. */
const SHAPES2: string[][] = [
  ['..... .....'.slice(1, 10), '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.... ....'],
  [' .. . .. ', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'],
  ['.........', '.........', '.........', '...   ...', '...   ...', '.........', '.........', '.........', '.........'],
  ['.........', '.........', '. ..... .', '.........', '.........', '.........', '. ..... .', '.........', '.........'],
  ['  .....  ', ' ....... ', '.........', '.........', '... . ...', '.........', '.........', ' ....... ', '  .....  '],
  ['.........', '.........', '.........', '.........', '.... ....', '.........', '.........', '.........', '.........'],
  ['....  ....'.slice(0, 9), '.........', '.........', ' ....... ', ' ....... ', '.........', '.........', '.........', '.........'],
  ['........', '........', '..    ..', '........', '........', '..    ..', '........', '........'].map((r) => r.replace('    ', '.  .')),
  [' ....... ', ' ....... ', '.........', '.........', '.........', '.........', '.........', ' ....... ', ' ....... '],
  ['.........', '.... ....', '.........', '.........', '.. ... ..', '.........', '.........', '.... ....', '.........'],
];

function generate(n: number): LevelDef {
  const r = mulberry32(n * 7919 + 13);
  const d = difficulty(n);
  const tier = levelTier(n);
  const pool = n > 120 ? SHAPES.concat(SHAPES2) : SHAPES;
  const shape = pool[(n * 7 + Math.floor(n / 3)) % pool.length].map((s) => s.split(''));
  const rows = shape.length, cols = shape[0].length;
  const colors = n < 25 ? 5 : r() < 0.2 + d * 0.65 + tier * 0.1 ? 6 : 5;
  const setSym = (rr: number, cc: number, ch: string) => {
    if (shape[rr][cc] === ' ') return;
    shape[rr][cc] = ch;
    const mc = cols - 1 - cc;
    if (shape[rr][mc] !== ' ') shape[rr][mc] = ch;
  };
  const goals: Goal[] = [];
  // which obstacle families appear: one early, up to all three later
  const kind = n % 6;
  let useDust = kind === 1 || kind === 4;
  let useBox = kind === 2 || kind === 4 || kind === 5;
  let useIce = kind === 3 || (kind === 5 && n > 30);
  if (n > 150 && r() < d * 0.8) useDust = true;
  if (n > 200 && r() < d * 0.7) useBox = true;
  if (n > 260 && r() < d * 0.6) useIce = true;
  if (tier && n > 40) {
    if (!useBox) useBox = true;
    else if (!useIce) useIce = true;
  }
  // layer strength
  const boxLayers = () => {
    const x = r();
    if (n < 40) return 'b';
    if (x < 0.15 + d * 0.45 + tier * 0.1 && n > 90) return 'C';
    if (x < 0.5 + d * 0.3) return 'B';
    return 'b';
  };
  const doubleDust = () => n > 60 && r() < 0.3 + d * 0.5;
  const doubleIce = () => n > 70 && r() < 0.4 + d * 0.5;
  if (useDust) {
    const pattern = randInt(r, 0, 4);
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < Math.ceil(cols / 2); cc++) {
        const inner = rr > 1 && rr < rows - 2 && cc > 0;
        const p = pattern === 0 ? inner && (rr + cc) % 2 === 0 : pattern === 1 ? rr >= rows - 4 : pattern === 2 ? cc < 2 || rr < 2 : pattern === 3 ? (rr + cc) % 3 !== 0 : inner;
        if (p && r() < 0.75 + d * 0.2) setSym(rr, cc, doubleDust() ? 'D' : 'd');
      }
  }
  if (useBox) {
    const style = randInt(r, 0, 4);
    const L = boxLayers();
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < Math.ceil(cols / 2); cc++) {
        if (rr < 2) continue;
        const p = style === 0 ? rr === rows - 1 || rr === rows - 2 : style === 1 ? cc === Math.floor(cols / 2) - 1 && rr > 2 : style === 2 ? (rr === 4 || rr === 5) && cc > 0 : style === 3 ? (cc === 0 || cc === 1) && rr > 3 : (rr + cc) % 3 === 0 && rr > 3;
        if (p && shape[rr][cc] === '.') setSym(rr, cc, L);
      }
  }
  if (useIce) {
    const style = randInt(r, 0, 2);
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < Math.ceil(cols / 2); cc++) {
        const p = style === 0 ? (rr === 2 || rr === rows - 3) && cc > 0 : style === 1 ? rr > 1 && rr < rows - 2 && (cc === 1 || cc === 3) : rr % 2 === 1 && cc > 0 && rr > 1;
        if (p && shape[rr][cc] === '.' && r() < 0.85) setSym(rr, cc, doubleIce() ? 'I' : 'i');
      }
  }
  const layout = shape.map((s) => s.join(''));
  const nDust = cellsOf(layout, 'dD');
  const nBox = cellsOf(layout, 'bBC');
  const nIce = cellsOf(layout, 'iI');
  if (nDust) goals.push({ type: 'dust', count: nDust });
  if (nBox) goals.push({ type: 'box', count: nBox });
  if (nIce) goals.push({ type: 'ice', count: nIce });
  const maxGoals = n > 300 && r() < d ? 3 : 2;
  if (goals.length < maxGoals) {
    const c1 = randInt(r, 0, colors - 1);
    const count = Math.min(70, 18 + Math.floor(n * 0.03) + Math.round(d * 26) + randInt(r, 0, 10));
    goals.push({ type: 'color', color: c1, count });
    if (goals.length < maxGoals && r() < 0.55 + d * 0.3) {
      let c2 = randInt(r, 0, colors - 1);
      if (c2 === c1) c2 = (c1 + 1) % colors;
      goals.push({ type: 'color', color: c2, count: Math.max(12, count - 6) });
    }
  }
  // effort: multi-layer obstacles count more
  const layers = (chars: Record<string, number>) => layout.join('').split('').reduce((a, ch) => a + (chars[ch] || 0), 0);
  const load = layers({ d: 0.35, D: 0.6, b: 0.6, B: 1.0, C: 1.4, i: 0.5, I: 0.85 });
  const colorSum = goals.filter((g) => g.type === 'color').reduce((a, g) => a + g.count, 0);
  const sixFactor = colors === 6 ? 1.12 : 1;
  let moves = (18 + load * 0.34 + colorSum * 0.17 * sixFactor) * (1 - d * 0.24);
  if (tier === 1) moves *= 0.88;
  if (tier === 2) moves *= 0.8;
  // never below what is reasonably possible
  const floor = 12 + load * 0.2 + colorSum * 0.1;
  moves = Math.round(Math.max(floor, Math.min(40, moves)));
  return { id: n, layout, colors, moves, goals, stars: scoreStars(moves) };
}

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

const CHAPTER_NAMES = [
  'ראשית הדרך', 'עמק הפרחים', 'גבעת הזיתים', 'נחל הצלולים', 'כרם הענבים', 'שדות החיטה', 'יער האלונים', 'מפרץ הצדפים', 'הר האורנים', 'עמק השקמים',
  'מעיין הזהב', 'גן התמרים', 'חוף הזריחה', 'ארמון השיש', 'פסגת הכוכבים', 'בקעת הרימונים', 'גבעת הכלניות', 'נווה המדבר', 'מצפה הנשרים', 'שדרת הברושים',
  'עמק התאנים', 'חורשת האקליפטוס', 'גבעת החרובים', 'נחל השקדים', 'כפר הדבש', 'מישור החמניות', 'צוקי הים', 'מערת הנטיפים', 'אגם הברבורים', 'גשר האבן',
  'טחנת הרוח', 'מעלה הענן', 'חצר האבנים', 'עמק הירח', 'גבעת הרוח', 'שדה הלבנדר', 'נחל האיילים', 'פרדס התפוזים', 'הר הקשת', 'מגדל השעון',
  'כיכר המזרקות', 'נמל הסירות', 'יער הארזים', 'מדרון הגפנים', 'עין התכלת', 'שביל הפנסים', 'גבעת הזהב', 'עמק השלווה', 'מצודת האבן', 'כתר ההרים',
];
const CHAPTER_COLORS = ['#7cc576', '#f2a65a', '#8fb55a', '#5ab0d6', '#a275c9', '#e0b84a', '#5f9a54', '#4fb3c4', '#6c8f6a', '#d08a5a', '#e6c15a', '#b6a15a', '#f28a6a', '#9aa6c4', '#7a6fd6'];
export const CHAPTERS = CHAPTER_NAMES.map((name, i) => ({ from: 1 + i * 20, name, color: CHAPTER_COLORS[i % CHAPTER_COLORS.length] }));

export function chapterOf(n: number) {
  let c = CHAPTERS[0];
  for (const ch of CHAPTERS) if (n >= ch.from) c = ch;
  return c;
}
