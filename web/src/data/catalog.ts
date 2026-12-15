// Furniture & decor catalog. To add an item: add an entry here and reference its id in a slot's variants
// (data/house.ts) or in EXTRAS (free-placement decor). The builder returns a THREE.Group with origin on the floor.
import * as THREE from 'three';
import * as L from '../home/models/living';
import * as R from '../home/models/rooms';
import * as G from '../home/models/garden';

export interface Price {
  coins?: number;
  diamonds?: number;
}

export interface CatalogItem {
  id: string;
  name: string;
  price: Price;
  build: () => THREE.Group;
  /** footprint radius for placement / selection helpers */
  radius?: number;
  /** wall mounted items cannot be dragged away from their wall */
  wall?: boolean;
}

const items: CatalogItem[] = [];
function add(id: string, name: string, price: Price, build: () => THREE.Group, extra: Partial<CatalogItem> = {}) {
  items.push({ id, name, price, build, ...extra });
}

const none = () => new THREE.Group();

// ---------------------------------------------------------------- living room
add('debris', 'ערימת גרוטאות', {}, G.debrisPile, { radius: 0.8 });
add('nothing', 'פינוי', {}, none);
add('sofa_old', 'ספה ישנה וקרועה', {}, L.sofaOld, { radius: 1.1 });
add('sofa_modern', 'ספה סקנדינבית', { coins: 900 }, () => L.sofaModern(), { radius: 1.1 });
add('sofa_chester', 'ספת צ׳סטרפילד קטיפה', { coins: 1200 }, () => L.sofaChesterfield(), { radius: 1.1 });
add('sofa_corner', 'ספה פינתית רחבה', { coins: 1100 }, () => L.sofaCorner(), { radius: 1.4 });
add('sofa_leather', 'ספת עור יוקרתית', { diamonds: 40 }, L.sofaLeather, { radius: 1.1 });
add('sofa_blue', 'ספה כחולה מודרנית', { coins: 1500 }, () => L.sofaModern('#3d5a80', '#3e2a1c'), { radius: 1.1 });
add('sofa_rose', 'ספת קטיפה ורודה', { diamonds: 30 }, () => L.sofaChesterfield('#b56576'), { radius: 1.1 });

add('arm_wing', 'כורסת כנפיים', { coins: 600 }, () => L.armchairWing(), { radius: 0.5 });
add('arm_round', 'כורסה עגולה מוזהבת', { coins: 700 }, () => L.armchairRound(), { radius: 0.5 });
add('arm_rattan', 'כורסת ראטן', { coins: 650 }, L.armchairRattan, { radius: 0.5 });
add('arm_green', 'כורסת כנפיים ירוקה', { coins: 900 }, () => L.armchairWing('#2f5a48'), { radius: 0.5 });

add('table_broken', 'שולחן שבור', {}, L.tableBroken, { radius: 0.6 });
add('coffee_wood', 'שולחן קפה מעץ', { coins: 500 }, () => L.coffeeWood(), { radius: 0.65 });
add('coffee_marble', 'שולחן שיש עגול', { coins: 700 }, L.coffeeMarble, { radius: 0.5 });
add('coffee_glass', 'שולחן זכוכית וכרום', { coins: 650 }, L.coffeeGlass, { radius: 0.65 });
add('coffee_walnut', 'שולחן אגוז כהה', { coins: 800 }, () => L.coffeeWood('#4a2c18'), { radius: 0.65 });

add('rug_persian', 'שטיח פרסי', { coins: 400 }, () => L.rug(0, '#7b1e2b', '#e3c58a', '#1f3b5c', 2.8, 1.9), { radius: 1 });
add('rug_stripes', 'שטיח פסים מודרני', { coins: 400 }, () => L.rug(1, '#e9e1d2', '#7c8c9a', '#c8a26a', 2.6, 1.8), { radius: 1 });
add('rug_round', 'שטיח עגול', { coins: 450 }, () => L.rug(3, '#d9c7a7', '#9a7b5a', '#efe6d4', 2.3, 2.3, true), { radius: 1 });
add('rug_geo', 'שטיח גאומטרי', { coins: 500 }, () => L.rug(2, '#26323f', '#c9a56b', '#e9e1d2', 2.6, 1.8), { radius: 1 });
add('rug_blue', 'שטיח פרסי כחול', { diamonds: 15 }, () => L.rug(0, '#1f3b5c', '#e3c58a', '#9b2d30', 2.8, 1.9), { radius: 1 });

add('bookcase_old', 'מדף רעוע', {}, L.bookcaseOld, { radius: 0.6, wall: true });
add('bookcase_classic', 'ארון ספרים קלאסי', { coins: 1000 }, () => L.bookcaseClassic(), { radius: 0.7, wall: true });
add('bookcase_modern', 'כוננית מודרנית', { coins: 900 }, L.bookcaseModern, { radius: 0.8, wall: true });
add('vitrine', 'ויטרינת כסף', { coins: 1300 }, L.vitrine, { radius: 0.7, wall: true });

add('lamp_arc', 'מנורת קשת', { coins: 450 }, L.lampArc, { radius: 0.4 });
add('lamp_tripod', 'מנורת חצובה', { coins: 400 }, L.lampTripod, { radius: 0.3 });
add('lamp_classic', 'מנורת פליז קלאסית', { coins: 420 }, L.lampClassic, { radius: 0.3 });

add('plant_fig', 'פיקוס כינורי', { coins: 300 }, () => G.pottedPlant(0), { radius: 0.3 });
add('plant_palm', 'דקל ארקה', { coins: 320 }, () => G.pottedPlant(1), { radius: 0.4 });
add('plant_monstera', 'מונסטרה בסל', { coins: 350 }, () => G.pottedPlant(3), { radius: 0.35 });
add('plant_cactus', 'קקטוס פורח', { coins: 200 }, () => G.pottedPlant(2), { radius: 0.2 });

add('art_gold', 'ציור נוף במסגרת זהב', { coins: 500 }, () => L.artGallery(0), { wall: true });
add('art_trio', 'שלישיית ציורים', { coins: 550 }, () => L.artGallery(1), { wall: true });
add('art_gallery', 'קיר גלריה', { coins: 600 }, () => L.artGallery(2), { wall: true });

add('curt_none', 'חלון חשוף', {}, none, { wall: true });
add('curt_velvet', 'וילון קטיפה', { coins: 400 }, () => L.curtains('#7d2f3a', 'velvet'), { wall: true });
add('curt_linen', 'וילון פשתן', { coins: 350 }, () => L.curtains('#e9e1d2', 'linen'), { wall: true });
add('curt_sheer', 'וילון שקוף', { coins: 300 }, () => L.curtains('#ffffff', 'sheer'), { wall: true });
add('curt_blinds', 'תריס עץ', { coins: 380 }, L.blinds, { wall: true });
add('curt_navy', 'וילון קטיפה כחול', { coins: 450 }, () => L.curtains('#25365a', 'velvet'), { wall: true });
add('curt_sage', 'וילון פשתן ירוק', { coins: 400 }, () => L.curtains('#9fb59a', 'linen'), { wall: true });

add('fire_old', 'אח מפויחת', {}, L.fireplaceOld, { wall: true });
add('fire_stone', 'אח שיש קלאסית', { coins: 1500 }, L.fireplaceStone, { wall: true });
add('fire_modern', 'אח בטון מודרנית', { coins: 1400 }, L.fireplaceModern, { wall: true });

// ---------------------------------------------------------------- kitchen
add('kitchen_old', 'מטבח מתקלף', {}, R.kitchenOld, { wall: true });
add('kitchen_white', 'מטבח לבן כפרי', { coins: 2000 }, R.kitchenWhite, { wall: true });
add('kitchen_wood', 'מטבח עץ חם', { coins: 2000 }, R.kitchenWood, { wall: true });
add('kitchen_navy', 'מטבח כחול ופליז', { coins: 2200 }, R.kitchenNavy, { wall: true });
add('kitchen_sage', 'מטבח ירוק מרווה', { diamonds: 50 }, R.kitchenSage, { wall: true });

add('fridge_old', 'מקרר חלוד', {}, R.fridgeOld, { wall: true, radius: 0.4 });
add('fridge_retro', 'מקרר רטרו', { coins: 800 }, () => R.fridgeRetro(), { wall: true, radius: 0.4 });
add('fridge_steel', 'מקרר נירוסטה', { coins: 900 }, R.fridgeSteel, { wall: true, radius: 0.5 });
add('fridge_pink', 'מקרר רטרו ורוד', { coins: 900 }, () => R.fridgeRetro('#efc3c9'), { wall: true, radius: 0.4 });

add('dining_old', 'שולחן מתנדנד', {}, R.diningOld, { radius: 1.1 });
add('dining_farm', 'שולחן אוכל כפרי', { coins: 1500 }, R.diningFarm, { radius: 1.4 });
add('dining_round', 'שולחן שיש עגול', { coins: 1600 }, R.diningRound, { radius: 1.1 });
add('dining_bistro', 'שולחן ביסטרו', { coins: 1400 }, R.diningBistro, { radius: 1.1 });

// ---------------------------------------------------------------- bedroom
add('bed_old', 'מיטה שבורה', {}, R.bedOld, { wall: true, radius: 1.1 });
add('bed_classic', 'מיטה קלאסית מרופדת', { coins: 1600 }, R.bedClassic, { wall: true, radius: 1.2 });
add('bed_modern', 'מיטת פלטפורמה', { coins: 1500 }, R.bedModern, { wall: true, radius: 1.2 });
add('bed_canopy', 'מיטת אפריון', { coins: 1800 }, R.bedCanopy, { wall: true, radius: 1.2 });

add('ward_old', 'ארון מתפרק', {}, R.wardrobeOld, { wall: true, radius: 0.7 });
add('ward_classic', 'ארון בגדים קלאסי', { coins: 1200 }, R.wardrobeClassic, { wall: true, radius: 0.8 });
add('ward_modern', 'ארון הזזה עם מראה', { coins: 1300 }, R.wardrobeModern, { wall: true, radius: 0.9 });

add('night_classic', 'שידות לילה קלאסיות', { coins: 600 }, () => R.nightstands(0), { wall: true });
add('night_round', 'שידות עגולות', { coins: 550 }, () => R.nightstands(1), { wall: true });
add('night_white', 'שידות לבנות', { coins: 580 }, () => R.nightstands(2), { wall: true });

add('dresser_wood', 'שידת מראה מעץ', { coins: 900 }, () => R.dresser(0), { wall: true, radius: 0.7 });
add('dresser_white', 'שידה לבנה וזהב', { coins: 950 }, () => R.dresser(1), { wall: true, radius: 0.7 });
add('dresser_oak', 'שידת אלון', { coins: 900 }, () => R.dresser(2), { wall: true, radius: 0.7 });

// ---------------------------------------------------------------- bathroom
add('bath_old', 'אמבטיה חלודה', {}, R.bathOld, { wall: true, radius: 0.9 });
add('bath_claw', 'אמבטיה על רגלי זהב', { coins: 1500 }, () => R.bathClaw('gold'), { wall: true, radius: 0.9 });
add('bath_modern', 'אמבטיה עומדת מודרנית', { coins: 1400 }, R.bathModern, { wall: true, radius: 0.9 });
add('bath_tiled', 'אמבטיה בחיפוי שיש', { coins: 1600 }, R.bathTiled, { wall: true, radius: 0.9 });
add('bath_black', 'אמבטיה עם רגליים שחורות', { diamonds: 35 }, () => R.bathClaw('black'), { wall: true, radius: 0.9 });

add('vanity_old', 'כיור סדוק', {}, R.vanityOld, { wall: true });
add('vanity_wood', 'ארון כיור מעץ', { coins: 900 }, () => R.vanity(0), { wall: true });
add('vanity_teal', 'ארון כיור טורקיז וזהב', { coins: 1000 }, () => R.vanity(1), { wall: true });
add('vanity_white', 'ארון כיור לבן מואר', { coins: 950 }, () => R.vanity(2), { wall: true });

add('towel_chrome', 'מתלה מגבות כרום', { coins: 350 }, () => R.towelRack(0), { wall: true });
add('towel_gold', 'מתלה מגבות זהב', { coins: 400 }, () => R.towelRack(1), { wall: true });
add('towel_green', 'מתלה ומגבות ירוקות', { coins: 380 }, () => R.towelRack(2), { wall: true });

// ---------------------------------------------------------------- study
add('site', 'אתר בנייה', {}, R.constructionSite, { radius: 1.5 });
add('library_dark', 'ספריית עץ כהה', { coins: 2000 }, () => R.library(0), { wall: true });
add('library_ladder', 'ספרייה עם סולם', { coins: 2200 }, () => R.library(1), { wall: true });
add('desk_classic', 'שולחן כתיבה קלאסי', { coins: 1400 }, R.deskClassic, { radius: 0.9 });
add('desk_modern', 'שולחן עבודה מודרני', { coins: 1200 }, R.deskModern, { radius: 0.8 });
add('chair_leather', 'כיסא מנהלים מעור', { coins: 700 }, () => R.deskChair(0), { radius: 0.35 });
add('chair_fabric', 'כיסא ארגונומי', { coins: 600 }, () => R.deskChair(1), { radius: 0.35 });
add('read_chair', 'כורסת קריאה מעור', { coins: 900 }, R.readingChair, { radius: 0.7 });
add('globe', 'גלובוס עתיק', { coins: 500 }, R.globe, { radius: 0.3 });
add('clock', 'שעון סבא', { coins: 800 }, L.grandfatherClock, { radius: 0.3, wall: true });

// ---------------------------------------------------------------- garden
add('door_old', 'דלת רקובה', {}, () => G.door(0), { wall: true });
add('door_wood', 'דלת עץ מגולפת', { coins: 800 }, () => G.door(1), { wall: true });
add('door_blue', 'דלת כחולה עם צוהר', { coins: 900 }, () => G.door(2), { wall: true });
add('door_green', 'דלת ירוקה עם צוהר', { coins: 900 }, () => G.door(3), { wall: true });

add('path_dirt', 'שביל עפר', {}, () => G.path(0, 8));
add('path_stone', 'שביל אבנים', { coins: 700 }, () => G.path(1, 8));
add('path_gravel', 'שביל חצץ', { coins: 600 }, () => G.path(2, 8));
add('path_brick', 'שביל לבנים מואר', { coins: 900 }, () => G.path(3, 8));

add('fence_old', 'גדר שבורה', {}, () => fenceAll(0));
add('fence_picket', 'גדר כלונסאות לבנה', { coins: 1200 }, () => fenceAll(1));
add('fence_wood', 'גדר עץ מודרנית', { coins: 1300 }, () => fenceAll(2));
add('fence_hedge', 'גדר חיה', { coins: 1400 }, () => fenceAll(3));

add('tree_dead', 'גדם יבש', {}, G.treeDead, { radius: 0.6 });
add('tree_oak', 'עץ אלון', { coins: 800 }, G.treeOak, { radius: 1.2 });
add('tree_olive', 'עץ זית', { coins: 850 }, G.treeOlive, { radius: 1 });
add('tree_citrus', 'עץ לימון', { coins: 750 }, G.treeCitrus, { radius: 0.9 });
add('tree_palm', 'דקל תמר', { coins: 900 }, G.treePalm, { radius: 1 });
add('tree_cypress', 'ברוש', { coins: 500 }, G.cypress, { radius: 0.5 });

add('weeds', 'עשבים שוטים', {}, G.weeds);
add('beds_rose', 'ערוגות ורדים', { coins: 600 }, () => G.flowerbed(['#d64561', '#f28fa5', '#ffffff'], 3.4, 0.8, 'stone'));
add('beds_sun', 'ערוגות חמניות וצבעונים', { coins: 600 }, () => G.flowerbed(['#f4c430', '#f08a24', '#e94f37'], 3.4, 0.8, 'brick'));
add('beds_lavender', 'ערוגות לבנדר', { coins: 650 }, () => G.flowerbed(['#8a6fc0', '#b9a3e3', '#ffffff'], 3.4, 0.8, 'wood'));

add('fountain', 'מזרקה קלאסית', { coins: 1500 }, G.fountainClassic, { radius: 1.1 });
add('birdbath', 'אמבט ציפורים', { coins: 900 }, G.birdbath, { radius: 0.5 });
add('pond', 'בריכת נוי', { coins: 1600 }, G.pond, { radius: 1.6 });

add('bench_park', 'ספסל גינה', { coins: 600 }, G.benchPark, { radius: 0.8 });
add('swing', 'נדנדת ספסל', { coins: 1000 }, G.swing, { radius: 1.1 });
add('outdoor_dining', 'פינת אוכל בחצר', { coins: 1300 }, G.outdoorDining, { radius: 1.3 });

add('lamps_classic', 'פנסי רחוב קלאסיים', { coins: 700 }, () => lampPair(0));
add('lamps_modern', 'עמודי תאורה נמוכים', { coins: 650 }, () => lampPair(1));
add('lanterns', 'פנסי גינה', { coins: 500 }, G.lanterns);

add('pergola', 'פרגולה מעוטרת גפן', { coins: 1800 }, () => G.pergola(true), { radius: 1.8 });
add('pergola_plain', 'פרגולת עץ', { coins: 1400 }, () => G.pergola(false), { radius: 1.8 });
add('birdhouse', 'בית ציפורים', { coins: 300 }, G.birdhouse, { radius: 0.2 });
add('mailbox', 'תיבת דואר', { coins: 250 }, G.mailbox, { radius: 0.2 });
add('lavender_box', 'אדנית לבנדר', { coins: 250 }, () => G.pottedPlant(4), { radius: 0.4 });

function lampPair(style: number) {
  const g = new THREE.Group();
  for (const z of [1.5, 5.5]) for (const sx of [-1, 1]) {
    const l = G.lampPost(style);
    l.position.set(sx * 0.95, 0, z);
    g.add(l);
  }
  return g;
}

/** Fence around the front garden. Gap for the path at x in [-3.4,-1.6]. Coordinates are absolute (slot placed at origin). */
function fenceAll(style: number) {
  const g = new THREE.Group();
  const front = 14.5;
  const segs: [number, number, number, number][] = [
    // x1,z1,x2,z2
    [-12, front, -3.4, front],
    [-1.6, front, 12, front],
    [-12, front, -12, 4],
    [12, front, 12, 4],
  ];
  for (const [x1, z1, x2, z2] of segs) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const f = G.fence(style, len);
    f.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    f.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    g.add(f);
  }
  // gate posts
  if (style > 0) {
    for (const x of [-3.5, -1.5]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 0.2), new THREE.MeshStandardMaterial({ color: style === 1 ? '#f7f5ef' : '#5a4030', roughness: 0.6 }));
      p.position.set(x, 0.6, front);
      g.add(p);
    }
  }
  return g;
}

export const CATALOG: Record<string, CatalogItem> = Object.fromEntries(items.map((i) => [i.id, i]));

/** Decor that can be bought any number of times and placed freely inside a room. */
export const EXTRAS: { id: string; zones: ('indoor' | 'garden')[] }[] = [
  { id: 'plant_fig', zones: ['indoor'] },
  { id: 'plant_palm', zones: ['indoor', 'garden'] },
  { id: 'plant_monstera', zones: ['indoor'] },
  { id: 'plant_cactus', zones: ['indoor', 'garden'] },
  { id: 'lamp_arc', zones: ['indoor'] },
  { id: 'lamp_tripod', zones: ['indoor'] },
  { id: 'lamp_classic', zones: ['indoor'] },
  { id: 'arm_wing', zones: ['indoor'] },
  { id: 'arm_round', zones: ['indoor'] },
  { id: 'arm_rattan', zones: ['indoor', 'garden'] },
  { id: 'arm_green', zones: ['indoor'] },
  { id: 'globe', zones: ['indoor'] },
  { id: 'clock', zones: ['indoor'] },
  { id: 'read_chair', zones: ['indoor'] },
  { id: 'rug_geo', zones: ['indoor'] },
  { id: 'rug_blue', zones: ['indoor'] },
  { id: 'tree_cypress', zones: ['garden'] },
  { id: 'tree_citrus', zones: ['garden'] },
  { id: 'birdhouse', zones: ['garden'] },
  { id: 'lanterns', zones: ['garden', 'indoor'] },
  { id: 'lavender_box', zones: ['garden'] },
  { id: 'bench_park', zones: ['garden'] },
  { id: 'birdbath', zones: ['garden'] },
];
