// The 50 renovation projects ("houses"). House #1 is the hand-written story in data/house.ts;
// houses 2-50 are generated deterministically from their index: location, landscape (biome),
// sky, roof shape, exterior palette, which furniture & finishes get renovated, the style choices
// offered for each one, the order of the rooms and the star prices (balanced against the levels).
//
// The rest of the game keeps using SLOTS / FINISH_SLOTS / TASKS from data/house.ts: applyHouse()
// rewrites those tables in place for the active house.
import { mulberry32 } from '../core/util';
import { SLOTS, FINISH_SLOTS, TASKS, SLOT_BY_ID, FINISH_BY_ID, TASK_BY_ID, RoomId, SlotDef, FinishSlot, TaskDef } from './house';

export type BiomeId = 'hills' | 'desert' | 'coast' | 'galilee' | 'jerusalem' | 'forest' | 'golan' | 'valley';
export type RoofType = 'hip' | 'gable' | 'flat';
export type SkyId = 'day' | 'morning' | 'golden' | 'sunset' | 'clear';

export interface HouseTheme {
  biome: BiomeId;
  roof: RoofType;
  sky: SkyId;
  /** ground finish ids: initial (neglected) and the lawn choices */
  groundInitial: string;
  groundOptions: string[];
  facadeInitial: string;
  facadeOptions: string[];
  roofInitial: string;
  roofOptions: string[];
  seed: number;
}

export interface HouseInfo {
  idx: number; // 0-based
  name: string;
  place: string;
  family: string;
  story: string;
  /** the house becomes available once the player reached this level */
  startLevel: number;
  theme: HouseTheme;
}

export const HOUSE_COUNT = 50;

const BIOME_NAMES: Record<BiomeId, string> = {
  hills: 'גבעות ירוקות', desert: 'מדבר', coast: 'חוף הים', galilee: 'הגליל', jerusalem: 'הרי ירושלים', forest: 'יער', golan: 'רמת הגולן', valley: 'עמק',
};
export function biomeName(b: BiomeId) {
  return BIOME_NAMES[b];
}

// place, biome, kind of house
const PLACES: [string, BiomeId, string][] = [
  ['צפת', 'galilee', 'בית אבן עתיק'],
  ['אילת', 'desert', 'בית קיץ'],
  ['נתניה', 'coast', 'בית על הים'],
  ['ירושלים', 'jerusalem', 'בית אבן ירושלמי'],
  ['ראש פינה', 'galilee', 'בית מושבה'],
  ['ערד', 'desert', 'בית מדבר'],
  ['זכרון יעקב', 'hills', 'בית עם גינה'],
  ['קצרין', 'golan', 'בית בזלת'],
  ['בית שמש', 'jerusalem', 'קוטג׳ משפחתי'],
  ['נהריה', 'coast', 'וילה ליד הים'],
  ['מירון', 'galilee', 'בית בהרים'],
  ['כפר חב״ד', 'valley', 'בית כפרי'],
  ['מצפה רמון', 'desert', 'בית על המכתש'],
  ['יבנאל', 'valley', 'בית חווה'],
  ['ביתר עילית', 'jerusalem', 'בית משפחה גדול'],
  ['עכו', 'coast', 'בית עתיק בעיר העתיקה'],
  ['קוממיות', 'valley', 'בית במושב'],
  ['רכסים', 'forest', 'בית ביער'],
  ['טבריה', 'galilee', 'בית מול הכנרת'],
  ['אלעד', 'hills', 'דירת גן'],
  ['קרית ספר', 'hills', 'קוטג׳ מודרני'],
  ['אשדוד', 'coast', 'בית ליד החוף'],
  ['עמנואל', 'forest', 'בית בין העצים'],
  ['נחלים', 'valley', 'בית עם פרדס'],
  ['חיפה', 'forest', 'בית על הכרמל'],
  ['מודיעין עילית', 'hills', 'בית משפחה'],
  ['ירוחם', 'desert', 'בית בנגב'],
  ['חספין', 'golan', 'בית בגולן'],
  ['חפץ חיים', 'valley', 'בית בקיבוץ'],
  ['בני ברק', 'hills', 'בית ישן במרכז העיר'],
  ['מעלות', 'galilee', 'בית על ההר'],
  ['קרית גת', 'valley', 'בית עם חצר'],
  ['כרמיאל', 'galilee', 'וילה בגליל'],
  ['אופקים', 'desert', 'בית עם דקלים'],
  ['עתלית', 'coast', 'בית דייגים'],
  ['כפר גדעון', 'valley', 'בית אבן ישן'],
  ['צור הדסה', 'forest', 'בית בהרי יהודה'],
  ['נוף הגליל', 'galilee', 'בית עם נוף'],
  ['בני עי״ש', 'hills', 'בית לבן'],
  ['אבני איתן', 'golan', 'בית אבן בגולן'],
  ['קרית יערים', 'jerusalem', 'בית על הגבעה'],
  ['שדה יעקב', 'valley', 'בית חקלאי'],
  ['דימונה', 'desert', 'בית בדרום'],
  ['קיסריה', 'coast', 'וילה מפוארת'],
  ['מושב יסודות', 'valley', 'בית בין השדות'],
  ['גבעת זאב', 'jerusalem', 'בית משפחה עם נוף'],
  ['ראש העין', 'hills', 'בית חדש לגמרי'],
  ['הר יונה', 'forest', 'בית בין האורנים'],
  ['ירושלים העתיקה', 'jerusalem', 'בית אבן עתיק מפואר'],
];
const FAMILIES = ['כהן', 'לוי', 'פרידמן', 'רוזנברג', 'שפירא', 'גולדברג', 'וייס', 'קליין', 'ברגר', 'הורוביץ', 'פישר', 'שטרן', 'אדלר', 'מזרחי', 'פרץ', 'ביטון', 'אוחיון', 'דהן', 'אברהמי', 'יוסף', 'גרינברג', 'זילברמן', 'ליכטנשטיין', 'בלום', 'ספרא', 'חדד', 'אלמליח', 'טייב', 'קעניג', 'וולף'];
const STORIES = [
  'משפחת {f} קנתה {k} ב{p}, והבית זקוק לשיפוץ יסודי. בוא נעזור להם!',
  'הבית של משפחת {f} ב{p} עמד ריק שנים רבות. הגיע הזמן להחזיר אליו את החיים!',
  'משפחת {f} עוברת ל{p}! הם ביקשו שנהפוך את ה{k} לבית חלומות.',
  'סבא וסבתא {f} מ{p} ביקשו שנשפץ את הבית לקראת ביקור כל הנכדים.',
  'קיבלנו פרויקט חדש: {k} ב{p}. משפחת {f} סומכת עלינו!',
];

const ROOF_INITIAL: Record<RoofType, string> = { hip: 'roof_old', gable: 'roof_old', flat: 'flat_old' };
const ROOF_POOL: Record<RoofType, string[]> = {
  hip: ['roof_red', 'roof_slate', 'roof_green', 'roof_brown', 'roof_blue', 'roof_terracotta', 'roof_charcoal'],
  gable: ['roof_red', 'roof_slate', 'roof_brown', 'roof_terracotta', 'roof_charcoal', 'roof_green', 'roof_blue'],
  flat: ['flat_white', 'flat_gray', 'flat_terra', 'flat_garden'],
};
const FACADE_POOL: Record<BiomeId, string[]> = {
  hills: ['facade_white', 'facade_cream', 'facade_peach', 'facade_brick', 'facade_blue', 'facade_mint', 'facade_yellow'],
  desert: ['facade_sand', 'facade_cream', 'facade_white', 'facade_peach', 'facade_stone_gold', 'facade_yellow'],
  coast: ['facade_white', 'facade_blue', 'facade_mint', 'facade_cream', 'facade_gray', 'facade_wood'],
  galilee: ['facade_stone', 'facade_stone_gold', 'facade_white', 'facade_cream', 'facade_brick'],
  jerusalem: ['facade_stone', 'facade_stone_gold', 'facade_cream', 'facade_white'],
  forest: ['facade_wood', 'facade_white', 'facade_brick', 'facade_gray', 'facade_mint', 'facade_cream'],
  golan: ['facade_stone_gray', 'facade_stone', 'facade_wood', 'facade_white', 'facade_gray'],
  valley: ['facade_white', 'facade_cream', 'facade_yellow', 'facade_peach', 'facade_brick', 'facade_mint'],
};
const GROUND: Record<BiomeId, [string, string[]]> = {
  hills: ['lawn_dry', ['lawn_green', 'lawn_gravel']],
  desert: ['lawn_sand', ['lawn_green', 'lawn_gravel']],
  coast: ['lawn_dune', ['lawn_green', 'lawn_gravel']],
  galilee: ['lawn_dry', ['lawn_green', 'lawn_gravel']],
  jerusalem: ['lawn_dirt', ['lawn_green', 'lawn_gravel']],
  forest: ['lawn_dirt', ['lawn_green', 'lawn_gravel']],
  golan: ['lawn_dry', ['lawn_green', 'lawn_gravel']],
  valley: ['lawn_dirt', ['lawn_green', 'lawn_gravel']],
};
const SKIES: SkyId[] = ['day', 'morning', 'golden', 'clear', 'sunset', 'day', 'clear', 'morning'];

function shuffle<T>(arr: T[], r: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Level at which house #idx (0-based) can start. House 1 is available from the start. */
export function houseStartLevel(idx: number) {
  if (idx === 0) return 1;
  return 55 + Math.round((idx - 1) * 19.2);
}

const infoCache = new Map<number, HouseInfo>();
export function houseInfo(idx: number): HouseInfo {
  let h = infoCache.get(idx);
  if (h) return h;
  if (idx === 0) {
    h = {
      idx: 0, name: 'הבית הראשון', place: 'ירושת המשפחה', family: '', story: 'ירשת בית ישן – ויחד נהפוך אותו לבית חלומות!', startLevel: 1,
      theme: { biome: 'hills', roof: 'hip', sky: 'day', groundInitial: 'lawn_dry', groundOptions: ['lawn_green'], facadeInitial: 'facade_old', facadeOptions: ['facade_white', 'facade_stone', 'facade_blue'], roofInitial: 'roof_old', roofOptions: ['roof_red', 'roof_slate', 'roof_green'], seed: 42 },
    };
  } else {
    const r = mulberry32(idx * 977 + 31);
    const [place, biome, kind] = PLACES[(idx - 1) % PLACES.length];
    const family = FAMILIES[Math.floor(r() * FAMILIES.length)];
    const roof: RoofType = biome === 'desert' || biome === 'jerusalem' ? (r() < 0.75 ? 'flat' : 'hip') : biome === 'forest' || biome === 'golan' ? (r() < 0.6 ? 'gable' : 'hip') : (['hip', 'gable', 'flat'] as RoofType[])[Math.floor(r() * 3)];
    const sky = biome === 'desert' ? (r() < 0.5 ? 'golden' : 'sunset') : SKIES[Math.floor(r() * SKIES.length)];
    const [gInit, gOpts] = GROUND[biome];
    const facades = shuffle(FACADE_POOL[biome], r);
    const roofs = shuffle(ROOF_POOL[roof], r);
    const story = STORIES[Math.floor(r() * STORIES.length)].replace('{f}', family).replace('{p}', place).replace('{k}', kind);
    h = {
      idx, name: `${kind} ב${place}`, place, family, story, startLevel: houseStartLevel(idx),
      theme: {
        biome, roof, sky, groundInitial: gInit, groundOptions: gOpts,
        facadeInitial: biome === 'jerusalem' || biome === 'galilee' || biome === 'golan' ? 'facade_old_stone' : 'facade_old',
        facadeOptions: facades.slice(0, 3),
        roofInitial: ROOF_INITIAL[roof], roofOptions: roofs.slice(0, 3),
        seed: idx * 131 + 7,
      },
    };
  }
  infoCache.set(idx, h);
  return h;
}

// ------------------------------------------------------------------ plans (what to renovate)

interface BaseCopy {
  slots: SlotDef[];
  finishes: FinishSlot[];
  tasks: TaskDef[];
}
const BASE: BaseCopy = {
  slots: SLOTS.map((s) => ({ ...s, options: s.options.slice(), more: s.more.slice() })),
  finishes: FINISH_SLOTS.map((f) => ({ ...f, options: f.options.slice(), more: f.more.slice() })),
  tasks: TASKS.map((t) => ({ ...t, reward: { ...t.reward } })),
};
const BASE_SLOT = Object.fromEntries(BASE.slots.map((s) => [s.id, s]));
const BASE_TASK_FOR = (key: string) => BASE.tasks.find((t) => t.slot === key || t.finish === key);

const FLOOR_POOL = ['floor_oak', 'floor_herring', 'floor_walnut', 'floor_marble', 'floor_terrazzo', 'floor_carpet', 'floor_checker', 'floor_tile_sand', 'floor_tile_blue'];
const WALL_POOL = ['wall_cream', 'wall_sage', 'wall_sky', 'wall_terracotta', 'wall_navy', 'wall_stripes', 'wall_floral', 'wall_geo', 'wall_panel', 'wall_brick'];
const WET_FLOOR = ['floor_tile_blue', 'floor_marble', 'floor_checker', 'floor_terrazzo', 'floor_tile_sand'];
const WET_WALL = ['wall_tile_white', 'wall_tile_green', 'wall_marble', 'wall_sky', 'wall_brick', 'wall_cream'];

/** "Big" items cost more stars. */
const BIG = new Set(['living_sofa', 'living_fire', 'kitchen_run', 'bed_bed', 'bath_tub', 'study_lib', 'g_fountain', 'g_pergola', 'g_fence']);

const UNLOCK_TITLES: Record<RoomId, string> = {
  living: '', garden: 'לפתוח את החצר', kitchen: 'לפתוח את המטבח', bedroom: 'לפתוח את חדר השינה', bathroom: 'לפתוח את חדר הרחצה', study: 'לפתוח את חדר העבודה',
};
const FINISH_TITLES: Record<string, string[]> = {
  floor: ['להניח רצפה חדשה ב{r}', 'ריצוף חדש ל{r}', 'להחליף את הרצפה ב{r}'],
  wall: ['לצבוע את הקירות ב{r}', 'חיפוי חדש לקירות ב{r}', 'לחדש את הקירות ב{r}'],
};
const ROOM_IN: Record<RoomId, string> = { living: 'סלון', kitchen: 'מטבח', bedroom: 'חדר השינה', bathroom: 'חדר הרחצה', study: 'חדר העבודה', garden: 'חצר' };

export interface HousePlan {
  idx: number;
  slots: SlotDef[];
  finishes: FinishSlot[];
  tasks: TaskDef[];
  /** state of every slot / finish when the house starts */
  startSlots: Record<string, string>;
  startFinishes: Record<string, string>;
  /** the study wing exists from the start (otherwise it is built by its unlock task) */
  studyPrebuilt: boolean;
}

const planCache = new Map<number, HousePlan>();

export function housePlan(idx: number): HousePlan {
  let p = planCache.get(idx);
  if (p) return p;
  p = idx === 0 ? basePlan() : generatePlan(idx);
  planCache.set(idx, p);
  return p;
}

function basePlan(): HousePlan {
  const startSlots: Record<string, string> = {};
  for (const s of BASE.slots) startSlots[s.id] = s.initial;
  const startFinishes: Record<string, string> = {};
  for (const f of BASE.finishes) startFinishes[f.id] = f.initial;
  return { idx: 0, slots: BASE.slots, finishes: BASE.finishes, tasks: BASE.tasks, startSlots, startFinishes, studyPrebuilt: false };
}

function generatePlan(idx: number): HousePlan {
  const info = houseInfo(idx);
  const th = info.theme;
  const r = mulberry32(idx * 7717 + 3);
  const P = 'h' + idx + '_';
  const slots: SlotDef[] = BASE.slots.map((s) => ({ ...s, options: s.options.slice(), more: s.more.slice() }));
  const finishes: FinishSlot[] = BASE.finishes.map((f) => ({ ...f, options: f.options.slice(), more: f.more.slice() }));
  const startSlots: Record<string, string> = {};
  const startFinishes: Record<string, string> = {};
  const studyPrebuilt = idx % 4 !== 3;

  // style choices for every slot: 3 offered on completion, the rest buyable in design mode
  for (const s of slots) {
    if (s.options.length === 1 && s.options[0] === 'nothing') continue; // clean-up slots
    const pool = shuffle([...new Set([...s.options, ...s.more])], r);
    s.options = pool.slice(0, Math.min(3, pool.length));
    s.more = pool.slice(s.options.length);
  }
  for (const f of finishes) {
    if (f.id.endsWith('_floor')) {
      const pool = shuffle(f.room === 'bathroom' || f.room === 'kitchen' ? WET_FLOOR : FLOOR_POOL, r);
      f.options = pool.slice(0, 3);
      f.more = pool.slice(3, 6);
      f.initial = f.room === 'bathroom' || f.room === 'kitchen' ? 'floor_tile_old' : 'floor_old';
    } else if (f.id.endsWith('_wall')) {
      const pool = shuffle(f.room === 'bathroom' || f.room === 'kitchen' ? WET_WALL : WALL_POOL, r);
      f.options = pool.slice(0, 3);
      f.more = pool.slice(3, 7);
      f.initial = 'wall_old';
    } else if (f.id === 'facade') {
      f.initial = th.facadeInitial;
      f.options = th.facadeOptions;
      f.more = FACADE_POOL[th.biome].filter((x) => !th.facadeOptions.includes(x));
    } else if (f.id === 'roof') {
      f.initial = th.roofInitial;
      f.options = th.roofOptions;
      f.more = ROOF_POOL[th.roof].filter((x) => !th.roofOptions.includes(x));
      f.name = th.roof === 'flat' ? 'גג שטוח' : 'גג';
    } else if (f.id === 'lawn') {
      f.initial = th.groundInitial;
      f.options = th.groundOptions.slice(0, 2);
      f.more = [];
    } else if (f.id === 'frames') {
      f.options = shuffle(['frames_white', 'frames_wood', 'frames_black'], r);
    }
  }

  // how many tasks: grows slowly with the house number
  const target = 16 + Math.floor(idx / 6);
  const rooms: RoomId[] = ['kitchen', 'bedroom', 'bathroom', 'study'];
  const order: RoomId[] = ['living', ...shuffle(rooms, r)];
  // garden is split in two visits, like in the first house
  order.splice(1 + Math.floor(r() * 2), 0, 'garden');
  order.splice(4 + Math.floor(r() * 2), 0, 'garden');

  // candidate work per room
  const work: Record<RoomId, { kind: 'slot' | 'finish'; id: string }[]> = { living: [], kitchen: [], bedroom: [], bathroom: [], study: [], garden: [] };
  for (const room of Object.keys(work) as RoomId[]) {
    const roomSlots = slots.filter((s) => s.room === room);
    const clean = roomSlots.filter((s) => s.options.length === 1 && s.options[0] === 'nothing');
    const furn = shuffle(roomSlots.filter((s) => !clean.includes(s)), r);
    const fins = finishes.filter((f) => f.room === room);
    // clean-up first, then finishes & furniture mixed
    const list: { kind: 'slot' | 'finish'; id: string }[] = clean.map((s) => ({ kind: 'slot' as const, id: s.id }));
    const rest = shuffle([...fins.map((f) => ({ kind: 'finish' as const, id: f.id })), ...furn.map((s) => ({ kind: 'slot' as const, id: s.id }))], r);
    // floors/walls/lawn early: they matter most visually
    rest.sort((a, b) => prio(a) - prio(b));
    work[room] = [...list, ...rest];
  }
  function prio(w: { kind: string; id: string }) {
    if (w.id === 'lawn') return 0;
    if (w.kind === 'finish' && (w.id.endsWith('_floor') || w.id.endsWith('_wall'))) return 1;
    return 2 + r();
  }

  // choose how many items each room gets (at least clean-up + 2), distributed to reach the target
  const quota: Record<RoomId, number> = { living: 4, kitchen: 3, bedroom: 3, bathroom: 3, study: 3, garden: 5 };
  let total = Object.values(quota).reduce((a, b) => a + b, 0);
  const growable = Object.keys(quota) as RoomId[];
  let guard = 0;
  while (total < target && guard++ < 200) {
    const room = growable[Math.floor(r() * growable.length)];
    if (quota[room] < work[room].length) {
      quota[room]++;
      total++;
    }
  }
  const chosen = new Set<string>();
  for (const room of Object.keys(quota) as RoomId[]) for (const w of work[room].slice(0, quota[room])) chosen.add(w.id);

  // start state: chosen items start neglected; the rest of the house is already in a decent state
  for (const s of slots) {
    if (chosen.has(s.id)) startSlots[s.id] = s.initial;
    else startSlots[s.id] = s.options.length === 1 && s.options[0] === 'nothing' ? 'nothing' : s.initial === 'nothing' && r() < 0.5 ? 'nothing' : s.options[Math.floor(r() * s.options.length)];
  }
  for (const f of finishes) startFinishes[f.id] = chosen.has(f.id) ? f.initial : f.options[Math.floor(r() * f.options.length)];
  if (!chosen.has('lawn')) startFinishes.lawn = th.groundInitial;

  // build the task list in visiting order
  const tasks: TaskDef[] = [];
  const gardenWork = work.garden.filter((w) => chosen.has(w.id));
  const gardenHalf = Math.ceil(gardenWork.length / 2);
  let gardenVisit = 0;
  const seen = new Set<RoomId>();
  let n = 0;
  for (const room of order) {
    let items: { kind: 'slot' | 'finish'; id: string }[];
    if (room === 'garden') {
      items = gardenVisit === 0 ? gardenWork.slice(0, gardenHalf) : gardenWork.slice(gardenHalf);
      gardenVisit++;
    } else items = work[room].filter((w) => chosen.has(w.id));
    if (!items.length) continue;
    if (room !== 'living' && !seen.has(room)) {
      const ext = room === 'study' && !studyPrebuilt;
      tasks.push({
        id: P + 'u_' + room, room, title: ext ? 'להרחיב את הבית – חדר עבודה' : UNLOCK_TITLES[room], stars: ext ? 3 : 1, unlock: room,
        coinsCost: ext ? 1500 + idx * 50 : undefined, reward: { coins: 100 + idx * 4 },
        say: ext ? 'הקבלנים בדרך! נבנה אגף חדש לבית.' : undefined,
      });
    }
    seen.add(room);
    for (const w of items) {
      const base = BASE_TASK_FOR(w.id);
      let title = base?.title || '';
      if (w.kind === 'finish' && (w.id.endsWith('_floor') || w.id.endsWith('_wall'))) {
        const pool = FINISH_TITLES[w.id.endsWith('_floor') ? 'floor' : 'wall'];
        title = pool[Math.floor(r() * pool.length)].replace('{r}', ROOM_IN[room]);
      }
      if (w.id === 'roof' && th.roof === 'flat') title = 'לאטום ולחדש את הגג';
      if (w.id === 'facade' && th.facadeInitial === 'facade_old_stone') title = 'לחדש את חזית האבן';
      const big = BIG.has(w.id) || w.id === 'facade' || w.id === 'roof';
      const isClean = w.kind === 'slot' && BASE_SLOT[w.id]?.options.length === 1;
      const stars = w.kind === 'finish' ? 2 : big ? 3 : isClean ? 1 : base ? Math.max(1, base.stars) : 2;
      tasks.push({
        id: P + (n++), room, title, stars, slot: w.kind === 'slot' ? w.id : undefined, finish: w.kind === 'finish' ? w.id : undefined,
        reward: { coins: Math.round((stars * 45 + 30) * (1 + idx * 0.02)) }, say: base?.say,
      });
    }
  }
  // the clean-up slot for a room that is not "chosen" still needs no task (it starts as 'nothing')
  // balance stars to the level budget of this house
  const budget = 34 + Math.round(idx * 0.1);
  const sum = tasks.reduce((a, t) => a + t.stars, 0);
  const k = budget / sum;
  let acc = 0;
  for (const t of tasks) {
    const exact = t.stars * k + acc;
    const s = Math.max(1, Math.round(exact));
    acc = exact - s;
    t.stars = s;
  }
  // finale: the last task of every room gives diamonds, the very last one more
  const lastOfRoom = new Map<RoomId, TaskDef>();
  for (const t of tasks) if (!t.unlock) lastOfRoom.set(t.room, t);
  for (const t of lastOfRoom.values()) t.reward.diamonds = 5 + Math.floor(idx / 5);
  const fin = tasks[tasks.length - 1];
  fin.reward = { coins: 400 + idx * 20, diamonds: 20 + Math.floor(idx / 2) };
  fin.say = 'הבית מוכן! משפחת ' + info.family + ' תהיה מאושרת!';
  return { idx, slots, finishes, tasks, startSlots, startFinishes, studyPrebuilt };
}

// ------------------------------------------------------------------ activation

let activeIdx = -1;
export function activeHouse() {
  return activeIdx;
}

function fill<T>(target: T[], src: T[]) {
  target.length = 0;
  for (const x of src) target.push(x);
}
function refill(map: Record<string, any>, list: { id: string }[]) {
  for (const k of Object.keys(map)) delete map[k];
  for (const x of list) map[x.id] = x;
}

/** Makes house #idx the active one for all game tables (SLOTS, FINISH_SLOTS, TASKS…). */
export function applyHouse(idx: number) {
  const p = housePlan(idx);
  fill(SLOTS, p.slots);
  fill(FINISH_SLOTS, p.finishes);
  fill(TASKS, p.tasks);
  refill(SLOT_BY_ID, SLOTS);
  refill(FINISH_BY_ID, FINISH_SLOTS);
  refill(TASK_BY_ID, TASKS);
  activeIdx = idx;
  return p;
}

/** Fresh renovation state for a house. */
export function freshHouseState(idx: number) {
  const p = housePlan(idx);
  const slots: Record<string, { v: string }> = {};
  for (const [k, v] of Object.entries(p.startSlots)) slots[k] = { v };
  return { slots, finishes: { ...p.startFinishes } };
}

export function totalStarsOf(idx: number) {
  return housePlan(idx).tasks.reduce((a, t) => a + t.stars, 0);
}

export { BASE_SLOT };
