// House layout, rooms, furniture slots and the renovation story (tasks).
// Coordinates: metres. Front of the house faces +z (towards the garden & default camera).

export type RoomId = 'living' | 'kitchen' | 'bedroom' | 'bathroom' | 'study' | 'garden';

export interface RoomDef {
  id: RoomId;
  name: string;
  icon: string;
  /** inner bounds for placement */
  min: [number, number];
  max: [number, number];
  /** camera focus point and preferred view */
  focus: [number, number, number];
  dist: number;
  azimuth: number;
  polar: number;
  floorFinishes?: string[];
  wallFinishes?: string[];
  indoor: boolean;
}

export const ROOMS: RoomDef[] = [
  { id: 'living', name: 'הסלון', icon: 'couch-and-lamp', min: [-7.9, 0.1], max: [-0.1, 5.9], focus: [-4, 0.6, 3], dist: 11, azimuth: 0.35, polar: 0.95, indoor: true },
  { id: 'kitchen', name: 'המטבח', icon: 'cooking', min: [0.1, 0.1], max: [7.9, 5.9], focus: [4, 0.6, 3], dist: 11, azimuth: -0.35, polar: 0.95, indoor: true },
  { id: 'bedroom', name: 'חדר השינה', icon: 'bed', min: [-7.9, -5.9], max: [-2.1, -0.1], focus: [-5, 0.6, -3], dist: 10, azimuth: 0.3, polar: 0.85, indoor: true },
  { id: 'bathroom', name: 'חדר הרחצה', icon: 'bathtub', min: [-1.9, -5.9], max: [2.9, -0.1], focus: [0.5, 0.6, -3], dist: 9, azimuth: 0, polar: 0.85, indoor: true },
  { id: 'study', name: 'חדר העבודה', icon: 'books', min: [3.1, -5.9], max: [7.9, -0.1], focus: [5.5, 0.6, -3], dist: 9.5, azimuth: -0.3, polar: 0.85, indoor: true },
  { id: 'garden', name: 'החצר והגינה', icon: 'deciduous-tree', min: [-11.5, 6.4], max: [11.5, 14], focus: [0, 0.5, 6], dist: 24, azimuth: 0.0, polar: 1.0, indoor: false },
];

export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r])) as Record<RoomId, RoomDef>;

export interface SlotDef {
  id: string;
  room: RoomId;
  name: string;
  /** variant item ids; the first entry is the initial (old) state */
  initial: string;
  options: string[]; // free choices when the task completes
  more: string[]; // extra purchasable styles in design mode
  pos: [number, number];
  rot: number;
  y?: number;
  movable?: boolean;
}

const D = Math.PI;
export const SLOTS: SlotDef[] = [
  // ----- living
  { id: 'living_debris', room: 'living', name: 'גרוטאות', initial: 'debris', options: ['nothing'], more: [], pos: [-3.0, 3.6], rot: 0.4 },
  { id: 'living_sofa', room: 'living', name: 'ספה', initial: 'sofa_old', options: ['sofa_modern', 'sofa_chester', 'sofa_corner'], more: ['sofa_leather', 'sofa_blue', 'sofa_rose'], pos: [-5.2, 0.6], rot: 0, movable: true },
  { id: 'living_coffee', room: 'living', name: 'שולחן קפה', initial: 'table_broken', options: ['coffee_wood', 'coffee_marble', 'coffee_glass'], more: ['coffee_walnut'], pos: [-5.2, 2.2], rot: 0, movable: true },
  { id: 'living_rug', room: 'living', name: 'שטיח', initial: 'nothing', options: ['rug_persian', 'rug_stripes', 'rug_round'], more: ['rug_geo', 'rug_blue'], pos: [-5.2, 2.2], rot: 0, movable: true },
  { id: 'living_fire', room: 'living', name: 'אח', initial: 'fire_old', options: ['fire_stone', 'fire_modern'], more: [], pos: [-7.91, 2.6], rot: D / 2 },
  { id: 'living_books', room: 'living', name: 'ארון ספרים', initial: 'bookcase_old', options: ['bookcase_classic', 'bookcase_modern', 'vitrine'], more: [], pos: [-2.4, 0.31], rot: 0, movable: true },
  { id: 'living_arm', room: 'living', name: 'כורסה', initial: 'nothing', options: ['arm_wing', 'arm_round', 'arm_rattan'], more: ['arm_green'], pos: [-3.2, 2.6], rot: -1.1, movable: true },
  { id: 'living_lamp', room: 'living', name: 'מנורה עומדת', initial: 'nothing', options: ['lamp_arc', 'lamp_tripod', 'lamp_classic'], more: [], pos: [-7.1, 0.7], rot: 0, movable: true },
  { id: 'living_curt', room: 'living', name: 'וילונות', initial: 'curt_none', options: ['curt_velvet', 'curt_linen', 'curt_sheer'], more: ['curt_navy', 'curt_sage', 'curt_blinds'], pos: [-5.5, 5.91], rot: D },
  { id: 'living_art', room: 'living', name: 'תמונות קיר', initial: 'nothing', options: ['art_gold', 'art_trio', 'art_gallery'], more: [], pos: [-5.2, 0.09], rot: 0 },
  { id: 'living_plant', room: 'living', name: 'עציץ', initial: 'nothing', options: ['plant_fig', 'plant_palm', 'plant_monstera'], more: ['plant_cactus'], pos: [-0.6, 0.6], rot: 0, movable: true },

  // ----- kitchen
  { id: 'kitchen_debris', room: 'kitchen', name: 'גרוטאות', initial: 'debris', options: ['nothing'], more: [], pos: [2.0, 3.8], rot: 1 },
  { id: 'kitchen_run', room: 'kitchen', name: 'ארונות מטבח', initial: 'kitchen_old', options: ['kitchen_white', 'kitchen_wood', 'kitchen_navy'], more: ['kitchen_sage'], pos: [2.9, 0.09], rot: 0 },
  { id: 'kitchen_fridge', room: 'kitchen', name: 'מקרר', initial: 'fridge_old', options: ['fridge_retro', 'fridge_steel', 'fridge_pink'], more: [], pos: [5.3, 0.09], rot: 0 },
  { id: 'kitchen_dining', room: 'kitchen', name: 'פינת אוכל', initial: 'dining_old', options: ['dining_farm', 'dining_round', 'dining_bistro'], more: [], pos: [4.4, 3.6], rot: 0, movable: true },
  { id: 'kitchen_curt', room: 'kitchen', name: 'וילון', initial: 'curt_none', options: ['curt_linen', 'curt_blinds', 'curt_sheer'], more: ['curt_sage'], pos: [7.91, 3.6], rot: -D / 2 },
  { id: 'kitchen_plant', room: 'kitchen', name: 'צמחייה', initial: 'nothing', options: ['plant_palm', 'plant_monstera', 'plant_fig'], more: [], pos: [7.4, 5.4], rot: 0, movable: true },

  // ----- bedroom
  { id: 'bed_debris', room: 'bedroom', name: 'גרוטאות', initial: 'debris', options: ['nothing'], more: [], pos: [-3.6, -1.4], rot: 0.5 },
  { id: 'bed_bed', room: 'bedroom', name: 'מיטה', initial: 'bed_old', options: ['bed_classic', 'bed_modern', 'bed_canopy'], more: [], pos: [-5.0, -5.91], rot: 0 },
  { id: 'bed_night', room: 'bedroom', name: 'שידות לילה', initial: 'nothing', options: ['night_classic', 'night_round', 'night_white'], more: [], pos: [-5.0, -5.65], rot: 0 },
  { id: 'bed_ward', room: 'bedroom', name: 'ארון בגדים', initial: 'ward_old', options: ['ward_classic', 'ward_modern'], more: [], pos: [-7.91, -1.6], rot: D / 2 },
  { id: 'bed_dresser', room: 'bedroom', name: 'שידת מראה', initial: 'nothing', options: ['dresser_wood', 'dresser_white', 'dresser_oak'], more: [], pos: [-2.09, -3.6], rot: -D / 2 },
  { id: 'bed_rug', room: 'bedroom', name: 'שטיח', initial: 'nothing', options: ['rug_round', 'rug_stripes', 'rug_persian'], more: ['rug_geo', 'rug_blue'], pos: [-5.0, -3.0], rot: 0, movable: true },
  { id: 'bed_curt', room: 'bedroom', name: 'וילונות', initial: 'curt_none', options: ['curt_sheer', 'curt_linen', 'curt_velvet'], more: ['curt_navy'], pos: [-7.91, -4.5], rot: D / 2 },

  // ----- bathroom
  { id: 'bath_debris', room: 'bathroom', name: 'גרוטאות', initial: 'debris', options: ['nothing'], more: [], pos: [0.3, -1.6], rot: 0 },
  { id: 'bath_tub', room: 'bathroom', name: 'אמבטיה', initial: 'bath_old', options: ['bath_claw', 'bath_modern', 'bath_tiled'], more: ['bath_black'], pos: [1.9, -5.91], rot: 0 },
  { id: 'bath_vanity', room: 'bathroom', name: 'כיור ומראה', initial: 'vanity_old', options: ['vanity_wood', 'vanity_teal', 'vanity_white'], more: [], pos: [-1.91, -3.4], rot: D / 2 },
  { id: 'bath_towel', room: 'bathroom', name: 'מתלה מגבות', initial: 'nothing', options: ['towel_chrome', 'towel_gold', 'towel_green'], more: [], pos: [2.91, -2.0], rot: -D / 2 },

  // ----- study
  { id: 'study_site', room: 'study', name: 'אתר בנייה', initial: 'site', options: ['nothing'], more: [], pos: [5.5, -3.0], rot: 0 },
  { id: 'study_lib', room: 'study', name: 'ספרייה', initial: 'nothing', options: ['library_dark', 'library_ladder'], more: [], pos: [5.5, -5.91], rot: 0 },
  { id: 'study_desk', room: 'study', name: 'שולחן כתיבה', initial: 'nothing', options: ['desk_classic', 'desk_modern'], more: [], pos: [5.5, -2.6], rot: D, movable: true },
  { id: 'study_chair', room: 'study', name: 'כיסא', initial: 'nothing', options: ['chair_leather', 'chair_fabric'], more: [], pos: [5.5, -1.85], rot: D, movable: true },
  { id: 'study_read', room: 'study', name: 'פינת קריאה', initial: 'nothing', options: ['read_chair', 'arm_wing', 'arm_green'], more: [], pos: [3.9, -4.4], rot: 0.7, movable: true },
  { id: 'study_globe', room: 'study', name: 'גלובוס', initial: 'nothing', options: ['globe', 'clock', 'plant_fig'], more: [], pos: [7.3, -0.8], rot: -0.6, movable: true },
  { id: 'study_rug', room: 'study', name: 'שטיח', initial: 'nothing', options: ['rug_persian', 'rug_geo', 'rug_round'], more: ['rug_blue'], pos: [5.5, -3.0], rot: 0, movable: true },

  // ----- garden
  { id: 'g_weeds', room: 'garden', name: 'עשבים שוטים', initial: 'weeds', options: ['nothing'], more: [], pos: [3.5, 10], rot: 0 },
  { id: 'g_door', room: 'garden', name: 'דלת כניסה', initial: 'door_old', options: ['door_wood', 'door_blue', 'door_green'], more: [], pos: [-2.5, 6.08], rot: 0 },
  { id: 'g_path', room: 'garden', name: 'שביל כניסה', initial: 'path_dirt', options: ['path_stone', 'path_gravel', 'path_brick'], more: [], pos: [-2.5, 6.6], rot: 0 },
  { id: 'g_fence', room: 'garden', name: 'גדר', initial: 'fence_old', options: ['fence_picket', 'fence_wood', 'fence_hedge'], more: [], pos: [0, 0], rot: 0 },
  { id: 'g_tree1', room: 'garden', name: 'עץ שמאלי', initial: 'tree_dead', options: ['tree_oak', 'tree_olive', 'tree_palm'], more: ['tree_citrus'], pos: [-9.5, 10.5], rot: 0, movable: true },
  { id: 'g_tree2', room: 'garden', name: 'עץ ימני', initial: 'tree_dead', options: ['tree_olive', 'tree_citrus', 'tree_oak'], more: ['tree_palm'], pos: [10, 8.2], rot: 0, movable: true },
  { id: 'g_beds_l', room: 'garden', name: 'ערוגה שמאלית', initial: 'nothing', options: ['beds_rose', 'beds_sun', 'beds_lavender'], more: [], pos: [-6.2, 7.0], rot: 0 },
  { id: 'g_beds_r', room: 'garden', name: 'ערוגה ימנית', initial: 'nothing', options: ['beds_lavender', 'beds_rose', 'beds_sun'], more: [], pos: [3.6, 7.0], rot: 0 },
  { id: 'g_fountain', room: 'garden', name: 'פינת מים', initial: 'nothing', options: ['fountain', 'pond', 'birdbath'], more: [], pos: [3.6, 11], rot: 0, movable: true },
  { id: 'g_bench', room: 'garden', name: 'פינת ישיבה', initial: 'nothing', options: ['bench_park', 'swing'], more: [], pos: [-6.5, 12.2], rot: 0.3, movable: true },
  { id: 'g_lamps', room: 'garden', name: 'תאורת שביל', initial: 'nothing', options: ['lamps_classic', 'lamps_modern', 'lanterns'], more: [], pos: [-2.5, 6.6], rot: 0 },
  { id: 'g_pergola', room: 'garden', name: 'פרגולה', initial: 'nothing', options: ['pergola', 'pergola_plain', 'outdoor_dining'], more: [], pos: [8.8, 11.5], rot: 0, movable: true },
  { id: 'g_mail', room: 'garden', name: 'תיבת דואר', initial: 'nothing', options: ['mailbox', 'birdhouse', 'lavender_box'], more: [], pos: [-0.9, 13.9], rot: 0, movable: true },
];

export const SLOT_BY_ID = Object.fromEntries(SLOTS.map((s) => [s.id, s])) as Record<string, SlotDef>;

/** Surface finish groups (floors, walls, facade, roof, lawn, window frames). */
export interface FinishSlot {
  id: string;
  room: RoomId;
  name: string;
  initial: string;
  options: string[];
  more: string[];
  price: number; // coins for each extra style
}

export const FINISH_SLOTS: FinishSlot[] = [
  { id: 'living_floor', room: 'living', name: 'רצפת הסלון', initial: 'floor_old', options: ['floor_oak', 'floor_herring', 'floor_walnut'], more: ['floor_marble', 'floor_terrazzo', 'floor_carpet'], price: 900 },
  { id: 'living_wall', room: 'living', name: 'קירות הסלון', initial: 'wall_old', options: ['wall_cream', 'wall_sage', 'wall_stripes'], more: ['wall_floral', 'wall_geo', 'wall_panel', 'wall_navy', 'wall_terracotta', 'wall_brick'], price: 800 },
  { id: 'kitchen_floor', room: 'kitchen', name: 'רצפת המטבח', initial: 'floor_tile_old', options: ['floor_checker', 'floor_terrazzo', 'floor_tile_sand'], more: ['floor_oak', 'floor_marble'], price: 900 },
  { id: 'kitchen_wall', room: 'kitchen', name: 'קירות המטבח', initial: 'wall_old', options: ['wall_tile_white', 'wall_sky', 'wall_brick'], more: ['wall_tile_green', 'wall_cream', 'wall_sage'], price: 800 },
  { id: 'bedroom_floor', room: 'bedroom', name: 'רצפת חדר השינה', initial: 'floor_old', options: ['floor_oak', 'floor_carpet', 'floor_walnut'], more: ['floor_herring'], price: 900 },
  { id: 'bedroom_wall', room: 'bedroom', name: 'קירות חדר השינה', initial: 'wall_old', options: ['wall_floral', 'wall_sky', 'wall_navy'], more: ['wall_cream', 'wall_stripes', 'wall_panel', 'wall_geo'], price: 800 },
  { id: 'bathroom_floor', room: 'bathroom', name: 'רצפת חדר הרחצה', initial: 'floor_tile_old', options: ['floor_tile_blue', 'floor_marble', 'floor_checker'], more: ['floor_terrazzo'], price: 900 },
  { id: 'bathroom_wall', room: 'bathroom', name: 'קירות חדר הרחצה', initial: 'wall_old', options: ['wall_tile_white', 'wall_tile_green', 'wall_marble'], more: ['wall_sky'], price: 800 },
  { id: 'study_floor', room: 'study', name: 'רצפת חדר העבודה', initial: 'floor_old', options: ['floor_herring', 'floor_walnut', 'floor_oak'], more: ['floor_carpet'], price: 900 },
  { id: 'study_wall', room: 'study', name: 'קירות חדר העבודה', initial: 'wall_cream', options: ['wall_panel', 'wall_geo', 'wall_sage'], more: ['wall_navy', 'wall_brick'], price: 800 },
  { id: 'facade', room: 'garden', name: 'חזית הבית', initial: 'facade_old', options: ['facade_white', 'facade_stone', 'facade_blue'], more: ['facade_brick'], price: 1500 },
  { id: 'roof', room: 'garden', name: 'גג', initial: 'roof_old', options: ['roof_red', 'roof_slate', 'roof_green'], more: [], price: 1500 },
  { id: 'lawn', room: 'garden', name: 'מדשאה', initial: 'lawn_dry', options: ['lawn_green'], more: [], price: 0 },
  { id: 'frames', room: 'garden', name: 'מסגרות חלונות', initial: 'frames_old', options: ['frames_white', 'frames_wood', 'frames_black'], more: [], price: 700 },
];

export const FINISH_BY_ID = Object.fromEntries(FINISH_SLOTS.map((f) => [f.id, f])) as Record<string, FinishSlot>;

export const FRAMES: Record<string, { name: string; color: string; rough: number; metal: number }> = {
  frames_old: { name: 'מסגרות מתקלפות', color: '#8d8571', rough: 0.95, metal: 0 },
  frames_white: { name: 'מסגרות לבנות', color: '#f6f4ee', rough: 0.4, metal: 0 },
  frames_wood: { name: 'מסגרות עץ', color: '#6b4226', rough: 0.45, metal: 0 },
  frames_black: { name: 'מסגרות אלומיניום שחור', color: '#25262a', rough: 0.35, metal: 0.6 },
};

// ------------------------------------------------------------ tasks

export interface TaskDef {
  id: string;
  room: RoomId;
  title: string;
  stars: number;
  slot?: string;
  finish?: string;
  unlock?: RoomId;
  coinsCost?: number;
  reward: { coins: number; diamonds?: number };
  after?: string[]; // prerequisites (by default the previous task)
  say?: string; // builder's line when the task is done
}

const t = (id: string, room: RoomId, title: string, stars: number, target: { slot?: string; finish?: string; unlock?: RoomId; coinsCost?: number }, coins = 80, say?: string, diamonds?: number): TaskDef => ({
  id, room, title, stars, ...target, reward: { coins, diamonds }, say,
});

export const TASKS: TaskDef[] = [
  t('l1', 'living', 'לפנות את הגרוטאות מהסלון', 1, { slot: 'living_debris' }, 60, 'הרבה יותר טוב! עכשיו יש מקום לעבוד.'),
  t('l2', 'living', 'להניח רצפה חדשה בסלון', 2, { finish: 'living_floor' }, 100, 'איזו רצפה! הבית כבר נראה אחרת.'),
  t('l3', 'living', 'לצבוע את קירות הסלון', 2, { finish: 'living_wall' }, 100),
  t('l4', 'living', 'להחליף את הספה הישנה', 2, { slot: 'living_sofa' }, 100, 'ספה חדשה ונוחה – בדיוק מה שהסלון צריך.'),
  t('l5', 'living', 'שולחן קפה במקום השולחן השבור', 1, { slot: 'living_coffee' }, 80),
  t('l6', 'living', 'לפרוש שטיח חמים', 1, { slot: 'living_rug' }, 80),
  t('l7', 'living', 'לשפץ את האח', 2, { slot: 'living_fire' }, 120, 'האש דולקת! עכשיו הסלון באמת חמים.'),
  t('l8', 'living', 'ארון ספרים מכובד', 2, { slot: 'living_books' }, 100),
  t('l9', 'living', 'כורסה לפינת קריאה', 1, { slot: 'living_arm' }, 80),
  t('l10', 'living', 'מנורה עומדת', 1, { slot: 'living_lamp' }, 80),
  t('l11', 'living', 'לתלות וילונות', 1, { slot: 'living_curt' }, 80),
  t('l12', 'living', 'לתלות תמונות על הקיר', 1, { slot: 'living_art' }, 80),
  t('l13', 'living', 'עציץ ירוק לפינה', 1, { slot: 'living_plant' }, 150, 'הסלון מוכן! עבודה נהדרת.', 10),

  t('g0', 'garden', 'לפתוח את החצר', 1, { unlock: 'garden' }, 100, 'בוא נצא החוצה – החצר מחכה לנו.'),
  t('g1', 'garden', 'לעקור את העשבים השוטים', 1, { slot: 'g_weeds' }, 80),
  t('g2', 'garden', 'לשתול מדשאה ירוקה', 2, { finish: 'lawn' }, 120, 'איזה ירוק! עכשיו זו גינה אמיתית.'),
  t('g3', 'garden', 'להחליף את דלת הכניסה', 2, { slot: 'g_door' }, 100),
  t('g4', 'garden', 'לסלול שביל כניסה', 2, { slot: 'g_path' }, 100),
  t('g5', 'garden', 'לטייח את חזית הבית', 3, { finish: 'facade' }, 150, 'החזית נוצצת! השכנים כבר מסתכלים.'),
  t('g6', 'garden', 'לתקן את מסגרות החלונות', 2, { finish: 'frames' }, 100),

  t('k0', 'kitchen', 'לפתוח את המטבח', 2, { unlock: 'kitchen' }, 100, 'המטבח הוא לב הבית. בוא נתחיל!'),
  t('k1', 'kitchen', 'לפנות את המטבח', 1, { slot: 'kitchen_debris' }, 80),
  t('k2', 'kitchen', 'ריצוף חדש למטבח', 2, { finish: 'kitchen_floor' }, 100),
  t('k3', 'kitchen', 'חיפוי קירות למטבח', 2, { finish: 'kitchen_wall' }, 100),
  t('k4', 'kitchen', 'להתקין ארונות מטבח', 3, { slot: 'kitchen_run' }, 150, 'מטבח חלומי! אפשר להתחיל לבשל.'),
  t('k5', 'kitchen', 'מקרר חדש', 2, { slot: 'kitchen_fridge' }, 100),
  t('k6', 'kitchen', 'פינת אוכל משפחתית', 2, { slot: 'kitchen_dining' }, 120, 'שולחן גדול לסעודות שבת ולאורחים.'),
  t('k7', 'kitchen', 'וילון לחלון המטבח', 1, { slot: 'kitchen_curt' }, 80),
  t('k8', 'kitchen', 'צמחייה לפינה', 1, { slot: 'kitchen_plant' }, 150, 'המטבח מושלם!', 10),

  t('g7', 'garden', 'לתקן את הגג', 3, { finish: 'roof' }, 150),
  t('g8', 'garden', 'גדר חדשה לחצר', 2, { slot: 'g_fence' }, 120),
  t('g9', 'garden', 'לשתול עץ גדול', 2, { slot: 'g_tree1' }, 100),
  t('g10', 'garden', 'ערוגת פרחים ליד הבית', 1, { slot: 'g_beds_l' }, 80),
  t('g11', 'garden', 'ערוגה נוספת', 1, { slot: 'g_beds_r' }, 80),

  t('b0', 'bedroom', 'לפתוח את חדר השינה', 2, { unlock: 'bedroom' }, 100),
  t('b1', 'bedroom', 'לפנות את חדר השינה', 1, { slot: 'bed_debris' }, 80),
  t('b2', 'bedroom', 'רצפה לחדר השינה', 2, { finish: 'bedroom_floor' }, 100),
  t('b3', 'bedroom', 'טפט לחדר השינה', 2, { finish: 'bedroom_wall' }, 100),
  t('b4', 'bedroom', 'מיטה חדשה ונוחה', 3, { slot: 'bed_bed' }, 150, 'עכשיו אפשר לישון כמו מלך.'),
  t('b5', 'bedroom', 'שידות לילה ומנורות', 1, { slot: 'bed_night' }, 80),
  t('b6', 'bedroom', 'ארון בגדים', 2, { slot: 'bed_ward' }, 100),
  t('b7', 'bedroom', 'שידת מראה', 2, { slot: 'bed_dresser' }, 100),
  t('b8', 'bedroom', 'שטיח רך', 1, { slot: 'bed_rug' }, 80),
  t('b9', 'bedroom', 'וילונות להחשכה', 1, { slot: 'bed_curt' }, 150, 'חדר השינה מוכן!', 10),

  t('g12', 'garden', 'פינת מים בגינה', 3, { slot: 'g_fountain' }, 150, 'קול המים כל כך מרגיע…'),
  t('g13', 'garden', 'עץ נוסף לצל', 2, { slot: 'g_tree2' }, 100),
  t('g14', 'garden', 'ספסל בגינה', 1, { slot: 'g_bench' }, 80),

  t('r0', 'bathroom', 'לפתוח את חדר הרחצה', 2, { unlock: 'bathroom' }, 100),
  t('r1', 'bathroom', 'לפנות את חדר הרחצה', 1, { slot: 'bath_debris' }, 80),
  t('r2', 'bathroom', 'ריצוף לחדר הרחצה', 2, { finish: 'bathroom_floor' }, 100),
  t('r3', 'bathroom', 'חיפוי קרמיקה', 2, { finish: 'bathroom_wall' }, 100),
  t('r4', 'bathroom', 'אמבטיה חדשה', 3, { slot: 'bath_tub' }, 150),
  t('r5', 'bathroom', 'כיור ומראה', 2, { slot: 'bath_vanity' }, 100),
  t('r6', 'bathroom', 'מתלה מגבות', 1, { slot: 'bath_towel' }, 150, 'חדר רחצה של מלון!', 10),

  t('g15', 'garden', 'תאורה לשביל', 2, { slot: 'g_lamps' }, 100),
  t('g16', 'garden', 'פרגולה לחצר', 3, { slot: 'g_pergola' }, 150),
  t('g17', 'garden', 'תיבת דואר בכניסה', 1, { slot: 'g_mail' }, 200, 'הגינה הכי יפה ברחוב!', 15),

  t('s0', 'study', 'להרחיב את הבית – חדר עבודה', 4, { unlock: 'study', coinsCost: 1500 }, 200, 'הקבלנים בדרך! נבנה אגף חדש לבית.'),
  t('s1', 'study', 'לפנות את אתר הבנייה', 1, { slot: 'study_site' }, 80),
  t('s2', 'study', 'רצפה לחדר העבודה', 2, { finish: 'study_floor' }, 100),
  t('s3', 'study', 'קירות לחדר העבודה', 2, { finish: 'study_wall' }, 100),
  t('s4', 'study', 'ספרייה מלאה בספרים', 3, { slot: 'study_lib' }, 150, 'ספרייה מפוארת – מקום ללמוד ולהתעמק.'),
  t('s5', 'study', 'שולחן כתיבה', 2, { slot: 'study_desk' }, 100),
  t('s6', 'study', 'כיסא לשולחן', 1, { slot: 'study_chair' }, 80),
  t('s7', 'study', 'פינת קריאה', 2, { slot: 'study_read' }, 100),
  t('s8', 'study', 'שטיח לחדר העבודה', 1, { slot: 'study_rug' }, 80),
  t('s9', 'study', 'נגיעה אחרונה', 1, { slot: 'study_globe' }, 400, 'הבית הושלם! אתה מעצב אמיתי!', 30),
];

export const TASK_BY_ID = Object.fromEntries(TASKS.map((x) => [x.id, x])) as Record<string, TaskDef>;

export const ROOM_ORDER_NAMES: Record<RoomId, string> = {
  living: 'הסלון', kitchen: 'המטבח', bedroom: 'חדר השינה', bathroom: 'חדר הרחצה', study: 'חדר העבודה', garden: 'החצר',
};
