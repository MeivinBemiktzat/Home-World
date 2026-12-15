// Shared PBR material library (cached so identical materials are reused across models).
import * as THREE from 'three';
import * as T from './textures';

const cache = new Map<string, THREE.Material>();

function get<M extends THREE.Material>(key: string, make: () => M): M {
  let m = cache.get(key) as M | undefined;
  if (!m) {
    m = make();
    cache.set(key, m);
  }
  return m;
}

function rep(t: THREE.Texture, x: number, y = x): THREE.Texture {
  if (t.repeat.x === x && t.repeat.y === y) return t;
  const c = t.clone();
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
}

export const M = {
  wood(color: string, rough = 0.5, scale = 1) {
    return get(`wood:${color}:${rough}:${scale}`, () => {
      const map = rep(T.woodGrain(color), scale);
      return new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0, bumpMap: map, bumpScale: 0.6 });
    });
  },
  oldWood(color: string) {
    return get(`oldwood:${color}`, () => {
      const map = T.planks(color, true, 3);
      return new THREE.MeshStandardMaterial({ map, roughness: 0.95, bumpMap: map, bumpScale: 1.5 });
    });
  },
  lacquer(color: string, rough = 0.25) {
    return get(`lacq:${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
  },
  paint(color: string, rough = 0.6) {
    return get(`paint:${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
  },
  fabric(color: string, kind: 'weave' | 'velvet' | 'linen' | 'knit' = 'weave', scale = 2) {
    return get(`fab:${color}:${kind}:${scale}`, () => {
      const map = rep(T.fabric(color, kind), scale);
      const m = new THREE.MeshStandardMaterial({ map, roughness: kind === 'velvet' ? 0.75 : 0.92, bumpMap: map, bumpScale: 0.8 });
      if (kind === 'velvet') {
        (m as any).sheen = 1;
      }
      return m;
    });
  },
  velvet(color: string) {
    return get(`velvet:${color}`, () => {
      const map = rep(T.fabric(color, 'velvet'), 2);
      return new THREE.MeshPhysicalMaterial({ map, roughness: 0.7, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4) });
    });
  },
  leather(color: string) {
    return get(`leather:${color}`, () => {
      const map = rep(T.fabric(color, 'velvet'), 3);
      return new THREE.MeshPhysicalMaterial({ map, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.5 });
    });
  },
  metal(color: string, rough = 0.3) {
    return get(`metal:${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1 }));
  },
  gold() {
    return M.metal('#d8b36a', 0.25);
  },
  brass() {
    return M.metal('#c9a25a', 0.35);
  },
  chrome() {
    return M.metal('#e8ecf0', 0.08);
  },
  blackMetal() {
    return M.metal('#2a2a2e', 0.45);
  },
  rust() {
    return get('rust', () => new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.95, metalness: 0.3 }));
  },
  ceramic(color = '#f7f7f5', rough = 0.12) {
    return get(`cer:${color}:${rough}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.1 }));
  },
  marble(base = '#f2efe9', vein = '#8f8a84', scale = 1) {
    return get(`marble:${base}:${vein}:${scale}`, () => {
      const map = rep(T.marble(base, vein), scale);
      return new THREE.MeshPhysicalMaterial({ map, roughness: 0.15, clearcoat: 0.5, clearcoatRoughness: 0.15 });
    });
  },
  glass(tint = '#cfe8ff', opacity = 0.28) {
    return get(`glass:${tint}:${opacity}`, () =>
      new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.04, metalness: 0, transparent: true, opacity, envMapIntensity: 1.6, depthWrite: false }),
    );
  },
  mirror() {
    return get('mirror', () => new THREE.MeshStandardMaterial({ color: '#dfe8ee', roughness: 0.02, metalness: 1 }));
  },
  emissive(color: string, intensity = 2) {
    return get(`emi:${color}:${intensity}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 }));
  },
  lampShade(color: string) {
    return get(`shade:${color}`, () => {
      const map = rep(T.fabric(color, 'linen'), 2);
      return new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.35, transparent: true, opacity: 0.96 });
    });
  },
  leaf(color = '#4f8a3c') {
    return get(`leafm:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide, flatShading: false }));
  },
  leafCard(color = '#4f8a3c') {
    return get(`leafcard:${color}`, () => new THREE.MeshStandardMaterial({ map: T.leafTexture(color), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.65 }));
  },
  foliage(color = '#4c8a3a') {
    return get(`foliage:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  },
  soil() {
    return get('soilm', () => new THREE.MeshStandardMaterial({ map: T.soil(), roughness: 1 }));
  },
  stone(color = '#b8b0a2') {
    return get(`stone:${color}`, () => {
      const map = T.stoneSlabs(color);
      return new THREE.MeshStandardMaterial({ map, roughness: 0.9, bumpMap: map, bumpScale: 1 });
    });
  },
  concrete(color = '#bdb7ad') {
    return get(`concrete:${color}`, () => {
      const map = T.plaster(color);
      return new THREE.MeshStandardMaterial({ map, roughness: 0.95, bumpMap: map, bumpScale: 0.5 });
    });
  },
  water() {
    return get('waterm', () => {
      const map = T.water();
      return new THREE.MeshPhysicalMaterial({ map, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.85, clearcoat: 1, envMapIntensity: 1.5 });
    });
  },
  painting(seed: number) {
    return get(`painting:${seed}`, () => new THREE.MeshStandardMaterial({ map: T.painting(seed), roughness: 0.6 }));
  },
  books(seed: number) {
    return get(`books:${seed}`, () => new THREE.MeshStandardMaterial({ map: T.bookSpines(seed), roughness: 0.8 }));
  },
  rug(style: number, c1: string, c2: string, c3: string) {
    return get(`rug:${style}:${c1}:${c2}:${c3}`, () => {
      const map = T.rugPattern(style, c1, c2, c3);
      return new THREE.MeshStandardMaterial({ map, roughness: 1, bumpMap: map, bumpScale: 1.5 });
    });
  },
  cardboard() {
    return get('cardboard', () => {
      const map = T.fabric('#b98c57', 'linen');
      return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
    });
  },
  dust() {
    return get('dust', () => new THREE.MeshStandardMaterial({ color: '#8a7f70', roughness: 1 }));
  },
  web() {
    return get('cobweb', () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  },
};

export type FinishDef = { id: string; name: string; make: () => THREE.MeshStandardMaterial; swatch: string; tile: number };

/** Builds a standard material from a texture for large surfaces (floors/walls). */
function surf(map: THREE.Texture, rough: number, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}, bump = 0.6) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: rough, bumpMap: map, bumpScale: bump, ...extra });
  return m;
}

/** Floor & wall finishes. tile = metres covered by one texture repeat. */
export const FLOORS: Record<string, FinishDef> = {
  floor_old: { id: 'floor_old', name: 'רצפת עץ ישנה', swatch: '#6b5038', tile: 2.4, make: () => surf(T.planks('#7a5a3c', true, 5), 0.95, {}, 1.2) },
  floor_oak: { id: 'floor_oak', name: 'פרקט אלון בהיר', swatch: '#c79a62', tile: 2.4, make: () => surf(T.planks('#c79a62', false, 6), 0.42, { clearcoat: 0.25, clearcoatRoughness: 0.4 }) },
  floor_walnut: { id: 'floor_walnut', name: 'פרקט אגוז כהה', swatch: '#6b4428', tile: 2.4, make: () => surf(T.planks('#7a4e2e', false, 6), 0.35, { clearcoat: 0.35, clearcoatRoughness: 0.3 }) },
  floor_herring: { id: 'floor_herring', name: 'פרקט אדרה', swatch: '#b98552', tile: 1.0, make: () => surf(T.herringbone('#b98552'), 0.4, { clearcoat: 0.3, clearcoatRoughness: 0.35 }) },
  floor_marble: { id: 'floor_marble', name: 'שיש לבן מלוטש', swatch: '#efece6', tile: 2.0, make: () => surf(T.tiles('#f1eee8', '#cfcac2', 2, { marbleBase: true }), 0.12, { clearcoat: 0.8, clearcoatRoughness: 0.08 }, 0.2) },
  floor_checker: { id: 'floor_checker', name: 'משבצות קלאסיות', swatch: '#2d2d33', tile: 1.6, make: () => surf(T.tiles('#f4f1ea', '#9a958c', 4, { checker: '#2d2d33' }), 0.2, { clearcoat: 0.6, clearcoatRoughness: 0.15 }, 0.2) },
  floor_terrazzo: { id: 'floor_terrazzo', name: 'טראצו מודרני', swatch: '#e6ddd0', tile: 1.6, make: () => surf(T.terrazzo('#e6ddd0'), 0.25, { clearcoat: 0.5, clearcoatRoughness: 0.2 }, 0.1) },
  floor_tile_old: { id: 'floor_tile_old', name: 'אריחים סדוקים', swatch: '#a59c8c', tile: 1.6, make: () => surf(T.tiles('#b3ab9c', '#6d675d', 4, { worn: true }), 0.85, {}, 0.8) },
  floor_tile_blue: { id: 'floor_tile_blue', name: 'אריחי ים תכולים', swatch: '#8cc4d8', tile: 1.2, make: () => surf(T.tiles('#9fd0e0', '#f4f4f0', 4), 0.15, { clearcoat: 0.7, clearcoatRoughness: 0.1 }, 0.2) },
  floor_tile_sand: { id: 'floor_tile_sand', name: 'אריחי חול חמים', swatch: '#d8c3a0', tile: 1.6, make: () => surf(T.tiles('#d9c4a1', '#bba98a', 3), 0.35, { clearcoat: 0.3 }, 0.3) },
  floor_carpet: { id: 'floor_carpet', name: 'שטיח מקיר לקיר', swatch: '#8a9bb0', tile: 1, make: () => surf(T.fabric('#8a9bb0', 'velvet'), 1, {}, 1.2) },
};

export const WALLS: Record<string, FinishDef> = {
  wall_old: { id: 'wall_old', name: 'טיח סדוק ומתקלף', swatch: '#c8bba2', tile: 3, make: () => surf(T.plaster('#d6cbb5', true), 0.95, {}, 1) },
  wall_cream: { id: 'wall_cream', name: 'צבע שמנת', swatch: '#f3e9d6', tile: 3, make: () => surf(T.plaster('#f3e9d6'), 0.85, {}, 0.3) },
  wall_sage: { id: 'wall_sage', name: 'ירוק מרווה', swatch: '#a9bfa2', tile: 3, make: () => surf(T.plaster('#b3c7aa'), 0.85, {}, 0.3) },
  wall_sky: { id: 'wall_sky', name: 'תכלת שמיים', swatch: '#b8d6ea', tile: 3, make: () => surf(T.plaster('#bcd8ea'), 0.85, {}, 0.3) },
  wall_terracotta: { id: 'wall_terracotta', name: 'טרקוטה חמה', swatch: '#d08a66', tile: 3, make: () => surf(T.plaster('#d6957a'), 0.85, {}, 0.3) },
  wall_navy: { id: 'wall_navy', name: 'כחול לילה', swatch: '#36476e', tile: 3, make: () => surf(T.plaster('#3d5079'), 0.8, {}, 0.3) },
  wall_stripes: { id: 'wall_stripes', name: 'טפט פסים', swatch: '#e9d9c0', tile: 1.5, make: () => surf(T.stripes('#f3e7d2', '#d9c29c'), 0.8, {}, 0.2) },
  wall_floral: { id: 'wall_floral', name: 'טפט פרחוני', swatch: '#e7efe9', tile: 1.5, make: () => surf(T.floralPaper('#eef3ee', '#9bbfa8'), 0.8, {}, 0.2) },
  wall_geo: { id: 'wall_geo', name: 'טפט גאומטרי', swatch: '#26323f', tile: 1.2, make: () => surf(T.geoPaper('#26323f', '#c9a56b'), 0.7, {}, 0.2) },
  wall_panel: { id: 'wall_panel', name: 'חיפוי עץ', swatch: '#9a6b43', tile: 2, make: () => surf(T.woodPanel('#a6764b'), 0.55, {}, 0.6) },
  wall_brick: { id: 'wall_brick', name: 'לבנים חשופות', swatch: '#a65a3e', tile: 1.6, make: () => surf(T.brick('#a85d40'), 0.9, {}, 1.4) },
  wall_tile_white: { id: 'wall_tile_white', name: 'קרמיקה לבנה', swatch: '#f4f4f2', tile: 1, make: () => surf(T.tiles('#f6f6f4', '#c9c9c4', 4), 0.1, { clearcoat: 0.8, clearcoatRoughness: 0.05 }, 0.2) },
  wall_tile_green: { id: 'wall_tile_green', name: 'קרמיקה ירוקה', swatch: '#5f8f7b', tile: 1, make: () => surf(T.tiles('#6b9b86', '#e8e8e2', 5), 0.1, { clearcoat: 0.8, clearcoatRoughness: 0.05 }, 0.2) },
  wall_marble: { id: 'wall_marble', name: 'שיש קלקטה', swatch: '#f0ede8', tile: 2.5, make: () => surf(T.marble('#f3f0ea', '#9a8f80'), 0.15, { clearcoat: 0.7 }, 0.1) },
};

export const FACADES: Record<string, FinishDef> = {
  facade_old: { id: 'facade_old', name: 'חזית מוזנחת', swatch: '#b9ab92', tile: 3, make: () => surf(T.plaster('#c9bb9f', true), 0.95, {}, 1.2) },
  facade_white: { id: 'facade_white', name: 'טיח לבן', swatch: '#f4f1ea', tile: 3, make: () => surf(T.plaster('#f4f1ea'), 0.9, {}, 0.5) },
  facade_stone: { id: 'facade_stone', name: 'אבן ירושלמית', swatch: '#e2cfa8', tile: 2.2, make: () => surf(T.brick('#e3d0a8', '#cdbb98'), 0.85, {}, 1.2) },
  facade_brick: { id: 'facade_brick', name: 'לבנים אדומות', swatch: '#a6563a', tile: 1.6, make: () => surf(T.brick('#a8573b'), 0.9, {}, 1.4) },
  facade_blue: { id: 'facade_blue', name: 'טיח תכלת', swatch: '#c2d9e6', tile: 3, make: () => surf(T.plaster('#c5dbe8'), 0.9, {}, 0.5) },
  facade_cream: { id: 'facade_cream', name: 'טיח שמנת', swatch: '#efe2c4', tile: 3, make: () => surf(T.plaster('#f0e3c6'), 0.9, {}, 0.5) },
  facade_sand: { id: 'facade_sand', name: 'טיח חול', swatch: '#dcc49a', tile: 3, make: () => surf(T.plaster('#dfc79e'), 0.9, {}, 0.6) },
  facade_peach: { id: 'facade_peach', name: 'טיח אפרסק', swatch: '#efc2a2', tile: 3, make: () => surf(T.plaster('#f1c6a6'), 0.9, {}, 0.5) },
  facade_mint: { id: 'facade_mint', name: 'טיח מנטה', swatch: '#bfe0cf', tile: 3, make: () => surf(T.plaster('#c2e2d1'), 0.9, {}, 0.5) },
  facade_gray: { id: 'facade_gray', name: 'בטון אפור מודרני', swatch: '#a9adb1', tile: 3, make: () => surf(T.plaster('#b0b4b8'), 0.8, {}, 0.4) },
  facade_yellow: { id: 'facade_yellow', name: 'טיח צהוב שמש', swatch: '#f2d57a', tile: 3, make: () => surf(T.plaster('#f3d77e'), 0.9, {}, 0.5) },
  facade_stone_gold: { id: 'facade_stone_gold', name: 'אבן זהובה', swatch: '#d9b878', tile: 2.2, make: () => surf(T.brick('#dcbb7c', '#c4a66c'), 0.85, {}, 1.2) },
  facade_stone_gray: { id: 'facade_stone_gray', name: 'אבן בזלת', swatch: '#5d5e60', tile: 2.2, make: () => surf(T.brick('#636466', '#8b8b88'), 0.9, {}, 1.4) },
  facade_wood: { id: 'facade_wood', name: 'חיפוי עץ', swatch: '#9b6a40', tile: 2, make: () => surf(T.woodPanel('#a4734a'), 0.6, {}, 0.6) },
  facade_old_stone: { id: 'facade_old_stone', name: 'אבן ישנה ושחוקה', swatch: '#a99a7f', tile: 2.2, make: () => surf(T.brick('#ab9c80', '#8f8470'), 0.95, {}, 1.4) },
};

export const ROOFS: Record<string, FinishDef> = {
  roof_old: { id: 'roof_old', name: 'גג רעפים שבור', swatch: '#7c4f3a', tile: 2, make: () => surf(T.roofTiles('#8a5a40', true), 0.9, {}, 1.5) },
  roof_red: { id: 'roof_red', name: 'רעפים אדומים', swatch: '#b4492f', tile: 2, make: () => surf(T.roofTiles('#b84d31'), 0.6, {}, 1.5) },
  roof_slate: { id: 'roof_slate', name: 'רעפי צפחה', swatch: '#4a5260', tile: 2, make: () => surf(T.roofTiles('#4e5767'), 0.5, {}, 1.5) },
  roof_green: { id: 'roof_green', name: 'רעפים ירוקים', swatch: '#4f7a5a', tile: 2, make: () => surf(T.roofTiles('#4f7d5c'), 0.55, {}, 1.5) },
  roof_brown: { id: 'roof_brown', name: 'רעפים חומים', swatch: '#6e4a33', tile: 2, make: () => surf(T.roofTiles('#74503a'), 0.6, {}, 1.5) },
  roof_blue: { id: 'roof_blue', name: 'רעפים כחולים', swatch: '#3e5f86', tile: 2, make: () => surf(T.roofTiles('#43668f'), 0.5, {}, 1.5) },
  roof_terracotta: { id: 'roof_terracotta', name: 'רעפי טרקוטה', swatch: '#c8693f', tile: 2, make: () => surf(T.roofTiles('#cd6e43'), 0.6, {}, 1.5) },
  roof_charcoal: { id: 'roof_charcoal', name: 'רעפים פחם', swatch: '#33363b', tile: 2, make: () => surf(T.roofTiles('#383b40'), 0.5, {}, 1.5) },
  flat_old: { id: 'flat_old', name: 'גג שטוח סדוק', swatch: '#8f8a80', tile: 4, make: () => surf(T.plaster('#99938a', true), 0.95, {}, 1) },
  flat_white: { id: 'flat_white', name: 'איטום לבן', swatch: '#eeeeea', tile: 4, make: () => surf(T.flatRoof('#eeeeea'), 0.7, {}, 0.3) },
  flat_gray: { id: 'flat_gray', name: 'איטום אפור', swatch: '#9fa3a7', tile: 4, make: () => surf(T.flatRoof('#a3a7ab'), 0.7, {}, 0.3) },
  flat_terra: { id: 'flat_terra', name: 'ריצוף גג אדמדם', swatch: '#c98a64', tile: 2, make: () => surf(T.tiles('#cc8d67', '#a8724f', 3), 0.6, {}, 0.4) },
  flat_garden: { id: 'flat_garden', name: 'גג ירוק', swatch: '#6f9a4c', tile: 5, make: () => surf(T.grass(true), 0.95, {}, 1) },
};

export const LAWNS: Record<string, FinishDef> = {
  lawn_dry: { id: 'lawn_dry', name: 'עשב יבש', swatch: '#a99c63', tile: 6, make: () => surf(T.grass(false), 1, {}, 1) },
  lawn_green: { id: 'lawn_green', name: 'מדשאה ירוקה', swatch: '#5f9a43', tile: 5, make: () => surf(T.grass(true), 0.95, {}, 1) },
  lawn_sand: { id: 'lawn_sand', name: 'חול מדבר', swatch: '#e3c992', tile: 8, make: () => surf(T.sand('#e3c992'), 1, {}, 0.8) },
  lawn_gravel: { id: 'lawn_gravel', name: 'חצץ דקורטיבי', swatch: '#a99d8a', tile: 3, make: () => surf(T.gravel(), 0.95, {}, 1.2) },
  lawn_dune: { id: 'lawn_dune', name: 'חול ים', swatch: '#efdcb0', tile: 8, make: () => surf(T.sand('#efdcb0'), 1, {}, 0.6) },
  lawn_dirt: { id: 'lawn_dirt', name: 'אדמה חשופה', swatch: '#7d6045', tile: 5, make: () => surf(T.dirtGround(), 1, {}, 1) },
};

export const ALL_FINISHES: Record<string, FinishDef> = { ...FLOORS, ...WALLS, ...FACADES, ...ROOFS, ...LAWNS };

const finishCache = new Map<string, THREE.MeshStandardMaterial>();
export function finishMaterial(id: string): THREE.MeshStandardMaterial {
  let m = finishCache.get(id);
  if (!m) {
    const def = ALL_FINISHES[id];
    m = def.make();
    if (m.map) {
      const t = m.map.clone();
      t.repeat.set(1 / def.tile, 1 / def.tile);
      t.needsUpdate = true;
      m.map = t;
      if (m.bumpMap) m.bumpMap = t;
    }
    finishCache.set(id, m);
  }
  return m;
}
