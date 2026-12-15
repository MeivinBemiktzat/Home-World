// Kitchen, dining, bedroom, bathroom and study furniture.
import * as THREE from 'three';
import { M } from '../materials';
import { rbox, box, cyl, mesh, group, legs, cushion, lathe, tube, slab, roundedRectShape, circleShape, ellipseShape, sphere, torus, plane, at } from './common';
import { tableLamp } from './living';

// ============================================================ KITCHEN (back of run at z=0, run along x)

type KitchenStyle = { body: THREE.Material; top: THREE.Material; handle: THREE.Material; upper: boolean; old?: boolean };

function kitchenRun(st: KitchenStyle, len = 3.6) {
  const g = group();
  const D = 0.62, H = 0.88;
  const n = Math.round(len / 0.6);
  const unit = len / n;
  g.add(mesh(box(len, 0.1, D - 0.06), M.paint('#1d1b19', 1), 0, 0.05, D / 2 - 0.02));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + unit * (i + 0.5);
    g.add(mesh(rbox(unit - 0.01, H - 0.12, D - 0.04, 0.005), st.body, x, 0.1 + (H - 0.12) / 2, D / 2));
    // door with inset panel
    const door = mesh(rbox(unit - 0.04, H - 0.18, 0.02, 0.008), st.body, x, 0.11 + (H - 0.16) / 2, D);
    if (st.old) door.rotation.y = i === 2 ? 0.5 : 0;
    g.add(door);
    g.add(mesh(rbox(unit - 0.16, H - 0.32, 0.01, 0.004), st.body, x, 0.11 + (H - 0.16) / 2, D + 0.012));
    g.add(mesh(rbox(0.012, 0.16, 0.025, 0.005), st.handle, x + unit / 2 - 0.08, 0.7, D + 0.035));
  }
  // countertop
  g.add(mesh(rbox(len + 0.04, 0.04, D + 0.04, 0.01), st.top, 0, H + 0.02, D / 2 + 0.01));
  // sink
  const sinkX = -len / 2 + unit * 1.5;
  g.add(mesh(box(0.5, 0.012, 0.36), M.chrome(), sinkX, H + 0.043, D / 2));
  g.add(mesh(box(0.44, 0.01, 0.3), M.metal('#9aa3ab', 0.25), sinkX, H + 0.046, D / 2));
  g.add(mesh(tube([[0, 0, 0], [0, 0.3, 0], [0, 0.36, 0.08], [0, 0.32, 0.18]], 0.014, 20, 8), M.chrome(), sinkX, H + 0.04, 0.12));
  // stove
  const stoveX = len / 2 - unit * 1.5;
  g.add(mesh(box(0.58, 0.01, 0.5), M.glass('#111', 0.95), stoveX, H + 0.045, D / 2));
  for (const [dx, dz] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.12], [0.14, 0.12]]) g.add(mesh(torus(0.07, 0.006, 6, 24), M.metal('#555', 0.4), stoveX + dx, H + 0.052, D / 2 + dz, Math.PI / 2));
  g.add(mesh(rbox(0.58, 0.48, 0.02, 0.008), M.glass('#222', 0.9), stoveX, 0.42, D + 0.012));
  g.add(mesh(cyl(0.01, 0.01, 0.45, 8), M.chrome(), stoveX, 0.7, D + 0.05, 0, 0, Math.PI / 2));
  // pot on stove
  g.add(mesh(lathe([[0, 0], [0.11, 0], [0.12, 0.02], [0.12, 0.14], [0.125, 0.15], [0, 0.15]], 24), st.old ? M.rust() : M.metal('#c43d2f', 0.3), stoveX - 0.14, H + 0.05, D / 2 - 0.1));
  // backsplash
  if (!st.old) g.add(mesh(box(len, 0.6, 0.02), st.top, 0, H + 0.34, 0.01));
  if (st.upper) {
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + unit * (i + 0.5);
      if (Math.abs(x - stoveX) < unit * 0.6) continue;
      g.add(mesh(rbox(unit - 0.01, 0.7, 0.34, 0.005), st.body, x, 1.95, 0.17));
      g.add(mesh(rbox(unit - 0.05, 0.66, 0.02, 0.006), st.body, x, 1.95, 0.35));
      g.add(mesh(rbox(0.012, 0.12, 0.025, 0.005), st.handle, x + unit / 2 - 0.08, 1.7, 0.37));
    }
    // hood
    g.add(mesh(lathe([[0.4, 0], [0.12, 0.35], [0.12, 0.8], [0, 0.8]], 4), M.metal('#cfd4d8', 0.25), stoveX, 1.55, 0.3, 0, Math.PI / 4));
  }
  // decor: cutting board & utensils jar
  if (!st.old) {
    g.add(mesh(rbox(0.36, 0.025, 0.24, 0.01), M.wood('#b98a55', 0.6), sinkX + 0.6, H + 0.055, D / 2, 0, 0.2));
    g.add(mesh(cyl(0.06, 0.055, 0.16, 16), M.ceramic('#e8e2d6'), sinkX + 0.95, H + 0.12, 0.15));
    for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.008, 0.008, 0.26, 6), M.wood('#8a5a34'), sinkX + 0.95 + (i - 1) * 0.02, H + 0.25, 0.15, 0.1 * (i - 1), 0, 0.1 * (i - 1)));
  } else {
    for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.05, 6, 4), M.dust(), -1 + i * 0.6, H + 0.06, 0.3));
  }
  return g;
}

export const kitchenOld = () => kitchenRun({ body: M.paint('#9c9583', 0.9), top: M.oldWood('#6e5a44'), handle: M.rust(), upper: false, old: true });
export const kitchenWhite = () => kitchenRun({ body: M.lacquer('#f2efe8', 0.35), top: M.marble('#f4f1ec', '#9b948a', 0.5), handle: M.brass(), upper: true });
export const kitchenWood = () => kitchenRun({ body: M.wood('#9c6b3f', 0.45), top: M.marble('#2e2e30', '#77736d', 0.5), handle: M.blackMetal(), upper: true });
export const kitchenNavy = () => kitchenRun({ body: M.lacquer('#25365a', 0.3), top: M.marble('#f1eee8', '#b0a690', 0.5), handle: M.gold(), upper: true });
export const kitchenSage = () => kitchenRun({ body: M.lacquer('#8fa88f', 0.35), top: M.wood('#c49a64', 0.35), handle: M.brass(), upper: true });

export function fridgeOld() {
  const g = group();
  g.add(mesh(rbox(0.7, 1.6, 0.65, 0.12), M.paint('#d8d0bc', 0.7), 0, 0.8, 0.33));
  g.add(mesh(box(0.04, 0.3, 0.04), M.chrome(), 0.28, 1.1, 0.68));
  for (let i = 0; i < 6; i++) g.add(mesh(sphere(0.04, 6, 4), M.rust(), -0.2 + (i % 3) * 0.15, 0.2 + Math.floor(i / 3) * 0.6, 0.655));
  return g;
}

export function fridgeRetro(color = '#9fd3c7') {
  const g = group();
  const body = M.lacquer(color, 0.25);
  g.add(mesh(rbox(0.72, 1.75, 0.7, 0.14), body, 0, 0.9, 0.35));
  g.add(mesh(box(0.66, 0.01, 0.02), M.paint('#6a8a84'), 0, 1.22, 0.705));
  for (const y of [1.45, 0.9]) g.add(mesh(rbox(0.05, 0.22, 0.05, 0.02), M.chrome(), 0.26, y, 0.72));
  g.add(mesh(box(0.2, 0.05, 0.01), M.chrome(), 0, 1.65, 0.705));
  for (const sx of [-1, 1]) g.add(mesh(cyl(0.025, 0.02, 0.06, 10), M.chrome(), sx * 0.28, 0.03, 0.4));
  return g;
}

export function fridgeSteel() {
  const g = group();
  const steel = M.metal('#c7ccd1', 0.28);
  g.add(mesh(rbox(0.92, 1.9, 0.72, 0.02), steel, 0, 0.95, 0.36));
  g.add(mesh(box(0.005, 1.86, 0.01), M.paint('#333'), 0, 0.95, 0.725));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.025, 0.9, 0.04, 0.01), M.chrome(), sx * 0.05, 1.05, 0.76));
  g.add(mesh(rbox(0.18, 0.28, 0.01, 0.01), M.glass('#111', 0.9), -0.24, 1.3, 0.725));
  return g;
}

function chair(style: 'farm' | 'bistro' | 'modern' | 'cross', woodColor = '#8a5a34', seatColor = '#c8a47a') {
  const wd = M.wood(woodColor, 0.45);
  const g = group();
  if (style === 'farm') {
    g.add(mesh(rbox(0.44, 0.04, 0.42, 0.01), wd, 0, 0.46, 0));
    g.add(legs(0.42, 0.4, 0.46, wd, 0.02, 0.018, 0.03));
    for (const sx of [-1, 1]) g.add(mesh(cyl(0.018, 0.02, 0.5, 8), wd, sx * 0.19, 0.72, -0.18));
    for (let i = 0; i < 3; i++) g.add(mesh(rbox(0.38, 0.06, 0.02, 0.01), wd, 0, 0.62 + i * 0.12, -0.18));
  } else if (style === 'bistro') {
    g.add(mesh(cyl(0.21, 0.21, 0.04, 28), M.fabric(seatColor, 'weave'), 0, 0.46, 0));
    g.add(legs(0.36, 0.36, 0.45, M.blackMetal(), 0.012, 0.012, 0.04, 0.05));
    g.add(mesh(tube([[-0.18, 0.47, -0.12], [-0.2, 0.75, -0.18], [0, 0.85, -0.22], [0.2, 0.75, -0.18], [0.18, 0.47, -0.12]], 0.012, 30, 6), M.blackMetal()));
    g.add(mesh(torus(0.17, 0.008, 6, 24, Math.PI), M.blackMetal(), 0, 0.72, -0.17, 0, 0, 0));
  } else if (style === 'modern') {
    const shell = mesh(lathe([[0, 0], [0.22, 0], [0.24, 0.05], [0.24, 0.07], [0, 0.04]], 28), M.lacquer(seatColor, 0.4), 0, 0.42, 0);
    g.add(shell);
    const backGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.32, 28, 1, true, Math.PI * 0.7, Math.PI * 0.6);
    const back = mesh(backGeo, M.lacquer(seatColor, 0.4), 0, 0.66, 0);
    (back.material as THREE.Material).side = THREE.DoubleSide;
    g.add(back);
    g.add(legs(0.36, 0.36, 0.44, wd, 0.016, 0.012, 0.05, 0.12));
  } else {
    g.add(mesh(rbox(0.46, 0.05, 0.44, 0.015), M.fabric(seatColor, 'linen'), 0, 0.47, 0));
    g.add(legs(0.44, 0.42, 0.45, wd, 0.02, 0.016, 0.03));
    g.add(mesh(rbox(0.44, 0.3, 0.04, 0.02), M.fabric(seatColor, 'linen'), 0, 0.8, -0.2));
    for (const sx of [-1, 1]) g.add(mesh(cyl(0.016, 0.016, 0.45, 8), wd, sx * 0.2, 0.7, -0.2));
  }
  return g;
}

function chairsAround(g: THREE.Group, positions: [number, number, number][], make: () => THREE.Group) {
  for (const [x, z, ry] of positions) g.add(at(make(), x, 0, z, ry));
}

function candlesticks(g: THREE.Group, x: number, y: number, z: number) {
  const silver = M.chrome();
  for (const dx of [-0.08, 0.08]) {
    g.add(mesh(lathe([[0, 0], [0.05, 0], [0.012, 0.03], [0.01, 0.24], [0.03, 0.26], [0.012, 0.27], [0, 0.27]], 16), silver, x + dx, y, z));
    g.add(mesh(cyl(0.011, 0.011, 0.12, 10), M.paint('#f7f3e9', 0.6), x + dx, y + 0.33, z));
    const flame = mesh(new THREE.ConeGeometry(0.008, 0.03, 8), M.emissive('#ffcf6a', 5), x + dx, y + 0.405, z);
    flame.castShadow = false;
    g.add(flame);
  }
}

export function diningFarm() {
  const wd = M.wood('#9a6a3e', 0.45, 2);
  const g = group();
  g.add(mesh(rbox(1.9, 0.07, 0.95, 0.015), wd, 0, 0.76, 0));
  g.add(mesh(box(1.6, 0.09, 0.75), wd, 0, 0.68, 0));
  g.add(legs(1.7, 0.8, 0.72, wd, 0.045, 0.04, 0.05));
  chairsAround(g, [[-0.5, 0.65, Math.PI], [0.5, 0.65, Math.PI], [-0.5, -0.65, 0], [0.5, -0.65, 0], [1.15, 0, -Math.PI / 2], [-1.15, 0, Math.PI / 2]], () => chair('farm', '#8a5a34'));
  g.add(mesh(rbox(1.5, 0.005, 0.35, 0.002), M.fabric('#f1ebde', 'linen'), 0, 0.8, 0));
  candlesticks(g, 0, 0.8, 0);
  return g;
}

export function diningRound() {
  const mar = M.marble('#f3f0ea', '#8b8378');
  const g = group();
  g.add(mesh(slab(circleShape(0.6), 0.04, 0.01, 'dr'), mar, 0, 0.74, 0));
  g.add(mesh(lathe([[0, 0], [0.32, 0], [0.32, 0.03], [0.1, 0.1], [0.07, 0.6], [0.15, 0.73], [0, 0.73]], 32), M.lacquer('#efe9df', 0.3)));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.add(at(chair('modern', '#c9a06b', '#d9c7ad'), Math.sin(a) * 0.85, 0, Math.cos(a) * 0.85, a + Math.PI));
  }
  candlesticks(g, 0, 0.79, 0);
  return g;
}

export function diningBistro() {
  const g = group();
  g.add(mesh(rbox(1.6, 0.05, 0.9, 0.02), M.wood('#3e2a1c', 0.35), 0, 0.76, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.05, 0.72, 0.05), M.blackMetal(), sx * 0.7, 0.37, 0));
    g.add(mesh(box(0.05, 0.05, 0.75), M.blackMetal(), sx * 0.7, 0.03, 0));
    g.add(mesh(box(0.05, 0.05, 0.6), M.blackMetal(), sx * 0.7, 0.72, 0));
  }
  chairsAround(g, [[-0.45, 0.65, Math.PI], [0.45, 0.65, Math.PI], [-0.45, -0.65, 0], [0.45, -0.65, 0]], () => chair('bistro', '#222', '#c46a4a'));
  candlesticks(g, 0, 0.785, 0);
  g.add(mesh(lathe([[0, 0], [0.12, 0.01], [0.18, 0.06], [0.19, 0.08], [0, 0.04]], 24), M.ceramic('#2c4f6f'), 0.45, 0.785, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.04, 10, 8), M.paint(['#e6a23c', '#c0392b', '#8ab83a', '#e6a23c'][i], 0.35), 0.45 + Math.cos(i) * 0.06, 0.84, Math.sin(i) * 0.06));
  return g;
}

export function diningOld() {
  const g = group();
  const w = M.oldWood('#5c4630');
  g.add(mesh(box(1.4, 0.05, 0.8), w, 0, 0.72, 0, 0, 0, 0.05));
  g.add(legs(1.3, 0.7, 0.72, w, 0.035, 0.035, 0.05));
  const c = chair('farm', '#5c4630');
  c.position.set(0.9, 0.2, 0.5);
  c.rotation.set(1.4, 0.3, 0);
  g.add(c);
  g.add(mesh(box(0.4, 0.3, 0.3), M.cardboard(), -0.5, 0.15, 0.7, 0, 0.3));
  return g;
}

// ============================================================ BEDROOM (headboard at z=0)

export function bedOld() {
  const g = group();
  const w = M.oldWood('#5a4532');
  g.add(mesh(box(1.5, 0.28, 2.0), w, 0, 0.2, 1.0, 0, 0, 0.04));
  g.add(mesh(rbox(1.4, 0.18, 1.9, 0.06), M.fabric('#cfc3a6', 'linen'), 0, 0.42, 1.0, 0.03, 0, 0.04));
  g.add(mesh(box(1.5, 0.8, 0.06), w, 0, 0.5, 0.03, 0, 0, 0.04));
  g.add(mesh(sphere(0.25, 10, 8), M.dust(), 0.3, 0.45, 1.3));
  (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1, 0.2, 1.4);
  return g;
}

function bedBase(width: number, frame: THREE.Material, sheet: THREE.Material, duvet: THREE.Material, pillow: THREE.Material, h = 0.3) {
  const g = group();
  const L = 2.05;
  g.add(mesh(rbox(width + 0.08, h, L, 0.03), frame, 0, 0.12 + h / 2, L / 2));
  g.add(mesh(rbox(width, 0.22, L - 0.1, 0.07), sheet, 0, 0.12 + h + 0.11, L / 2 + 0.02));
  // duvet with fold
  const duv = mesh(rbox(width + 0.06, 0.1, L - 0.6, 0.05), duvet, 0, 0.12 + h + 0.25, L / 2 + 0.3);
  g.add(duv);
  g.add(mesh(rbox(width + 0.07, 0.12, 0.25, 0.05), sheet, 0, 0.12 + h + 0.26, 0.75));
  for (const sx of [-1, 1]) {
    const p = cushion(width / 2 - 0.12, 0.16, 0.42, pillow);
    p.position.set(sx * (width / 4 + 0.02), 0.12 + h + 0.3, 0.32);
    p.rotation.x = -0.35;
    g.add(p);
  }
  return g;
}

export function bedClassic() {
  const wd = M.wood('#5c3a22', 0.35);
  const g = bedBase(1.6, wd, M.fabric('#f6f2ea', 'linen'), M.fabric('#8c3b46', 'velvet'), M.fabric('#efe4d2', 'linen'));
  const head = mesh(slab((() => {
    const s = new THREE.Shape();
    s.moveTo(-0.9, 0);
    s.lineTo(-0.9, 0.9);
    s.quadraticCurveTo(-0.9, 1.2, -0.5, 1.2);
    s.quadraticCurveTo(0, 1.45, 0.5, 1.2);
    s.quadraticCurveTo(0.9, 1.2, 0.9, 0.9);
    s.lineTo(0.9, 0);
    return s;
  })(), 0.08, 0.02, 'hb1'), wd, 0, 0, 0.0);
  head.rotation.set(0, 0, 0);
  head.geometry = head.geometry.clone();
  head.geometry.rotateX(Math.PI / 2);
  g.add(head);
  g.add(mesh(rbox(1.5, 0.75, 0.06, 0.04), M.velvet('#c9b089'), 0, 0.85, 0.1));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) g.add(mesh(sphere(0.015, 6, 5), M.velvet('#a68f68'), -0.6 + i * 0.24 + (r % 2) * 0.12, 0.6 + r * 0.2, 0.135));
  // bench at foot
  g.add(mesh(rbox(1.3, 0.12, 0.4, 0.04), M.velvet('#8c3b46'), 0, 0.46, 2.35));
  g.add(legs(1.2, 0.32, 0.4, M.brass(), 0.012, 0.012, 0.04));
  (g.children[g.children.length - 1] as THREE.Group).position.z = 2.35;
  return g;
}

export function bedModern() {
  const wd = M.wood('#c9a06b', 0.45);
  const g = bedBase(1.7, wd, M.fabric('#ffffff', 'linen'), M.fabric('#d5dde3', 'knit'), M.fabric('#f4f4f0', 'linen'), 0.18);
  g.add(mesh(rbox(1.9, 1.0, 0.1, 0.03), wd, 0, 0.62, 0.0));
  for (let i = 0; i < 6; i++) g.add(mesh(rbox(0.28, 0.6, 0.06, 0.03), M.fabric('#3d4f63', 'velvet'), -0.75 + i * 0.3, 0.7, 0.08));
  g.add(mesh(rbox(1.8, 0.04, 0.5, 0.02), M.fabric('#3d4f63', 'knit'), 0, 0.56, 1.7));
  return g;
}

export function bedCanopy() {
  const g = bedBase(1.6, M.lacquer('#f0ebe2', 0.4), M.fabric('#ffffff', 'linen'), M.fabric('#b9cfe0', 'weave'), M.fabric('#ffffff', 'linen'));
  const post = M.lacquer('#f0ebe2', 0.4);
  for (const sx of [-1, 1])
    for (const z of [0.05, 2.0]) g.add(mesh(lathe([[0, 0], [0.05, 0], [0.05, 0.1], [0.03, 0.15], [0.03, 2.1], [0.045, 2.15], [0, 2.2]], 14), post, sx * 0.84, 0, z));
  for (const sx of [-1, 1]) g.add(mesh(box(0.04, 0.04, 2.0), post, sx * 0.84, 2.15, 1.03));
  for (const z of [0.05, 2.0]) g.add(mesh(box(1.7, 0.04, 0.04), post, 0, 2.15, z));
  const sheer = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
  for (const sx of [-1, 1]) {
    const c = mesh(new THREE.PlaneGeometry(0.4, 1.9, 8, 1), sheer, sx * 0.86, 1.2, 1.9, 0, Math.PI / 2);
    c.castShadow = false;
    g.add(c);
  }
  g.add(mesh(rbox(1.5, 0.9, 0.06, 0.04), M.fabric('#b9cfe0', 'velvet'), 0, 0.95, 0.06));
  return g;
}

export function wardrobeOld() {
  const g = group();
  const w = M.oldWood('#5d4631');
  g.add(mesh(box(1.2, 1.9, 0.55), w, 0, 0.95, 0.28));
  const d = mesh(box(0.58, 1.8, 0.03), w, 0.3, 0.95, 0.57, 0, 0.6);
  d.position.x = 0.5;
  d.position.z = 0.7;
  g.add(d);
  g.add(mesh(box(0.58, 1.8, 0.03), w, -0.3, 0.95, 0.57));
  return g;
}

export function wardrobeClassic() {
  const wd = M.wood('#6b4226', 0.35);
  const g = group();
  g.add(mesh(rbox(1.6, 2.1, 0.6, 0.02), wd, 0, 1.15, 0.3));
  g.add(mesh(rbox(1.7, 0.1, 0.66, 0.02), wd, 0, 2.23, 0.3));
  g.add(mesh(rbox(1.66, 0.12, 0.64, 0.02), wd, 0, 0.06, 0.3));
  for (let i = 0; i < 3; i++) {
    const x = -0.53 + i * 0.53;
    g.add(mesh(rbox(0.5, 1.8, 0.03, 0.01), wd, x, 1.2, 0.61));
    g.add(mesh(rbox(0.36, 0.7, 0.02, 0.01), wd, x, 1.6, 0.63));
    g.add(mesh(rbox(0.36, 0.7, 0.02, 0.01), wd, x, 0.75, 0.63));
    g.add(mesh(sphere(0.02, 8, 6), M.brass(), x + (i === 1 ? 0 : i === 0 ? 0.2 : -0.2), 1.2, 0.65));
  }
  return g;
}

export function wardrobeModern() {
  const g = group();
  g.add(mesh(rbox(1.9, 2.2, 0.62, 0.01), M.lacquer('#f4f2ee', 0.35), 0, 1.1, 0.31));
  g.add(mesh(box(0.92, 2.1, 0.01), M.mirror(), -0.46, 1.1, 0.625));
  g.add(mesh(rbox(0.92, 2.1, 0.02, 0.005), M.wood('#b38657', 0.4), 0.47, 1.1, 0.63));
  g.add(mesh(box(0.02, 0.6, 0.02), M.blackMetal(), 0.05, 1.1, 0.65));
  return g;
}

export function nightstands(style: number) {
  const g = group();
  for (const sx of [-1, 1]) {
    const n = group();
    if (style === 0) {
      const wd = M.wood('#5c3a22', 0.35);
      n.add(mesh(rbox(0.5, 0.5, 0.4, 0.02), wd, 0, 0.35, 0));
      n.add(legs(0.46, 0.36, 0.12, wd, 0.02, 0.015));
      n.add(mesh(rbox(0.44, 0.18, 0.01, 0.005), wd, 0, 0.45, 0.205));
      n.add(mesh(sphere(0.015, 8, 6), M.brass(), 0, 0.45, 0.215));
      n.add(at(tableLamp('#f1e6d2', '#c9b089'), 0, 0.6, -0.05));
    } else if (style === 1) {
      n.add(mesh(cyl(0.24, 0.24, 0.5, 28), M.wood('#c9a06b', 0.45), 0, 0.25, 0));
      n.add(at(tableLamp('#ffffff', '#3d4f63'), 0, 0.5, 0));
    } else {
      n.add(mesh(rbox(0.5, 0.5, 0.42, 0.04), M.lacquer('#f0ebe2', 0.4), 0, 0.25, 0));
      n.add(at(tableLamp('#f6eadb', '#b9cfe0'), 0, 0.5, 0));
      n.add(mesh(lathe([[0, 0], [0.04, 0], [0.05, 0.12], [0.02, 0.18], [0, 0.18]], 14), M.glass('#d7ecff', 0.5), 0.15, 0.5, 0.1));
    }
    n.position.x = sx * 1.25;
    g.add(n);
  }
  return g;
}

export function dresser(style: number) {
  const g = group();
  const wd = style === 0 ? M.wood('#6b4226', 0.35) : style === 1 ? M.lacquer('#e9e2d6', 0.35) : M.wood('#c9a06b', 0.45);
  g.add(mesh(rbox(1.3, 0.85, 0.48, 0.02), wd, 0, 0.5, 0.24));
  g.add(legs(1.2, 0.4, 0.08, wd, 0.025, 0.02));
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 2; c++) {
      g.add(mesh(rbox(0.6, 0.24, 0.02, 0.008), wd, -0.31 + c * 0.62, 0.22 + r * 0.27, 0.49));
      g.add(mesh(rbox(0.12, 0.02, 0.02, 0.008), M.brass(), -0.31 + c * 0.62, 0.22 + r * 0.27, 0.51));
    }
  // mirror
  g.add(mesh(slab(ellipseShape(0.4, 0.5), 0.02, 0.01, 'dmir'), M.mirror(), 0, 1.45, 0.05, Math.PI / 2 - 0.01));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.x = Math.PI / 2;
  g.add(mesh(torus(0.45, 0.025, 8, 48), style === 1 ? M.gold() : wd, 0, 1.45, 0.03));
  (g.children[g.children.length - 1] as THREE.Mesh).scale.set(0.9, 1.1, 1);
  g.add(mesh(lathe([[0, 0], [0.05, 0], [0.06, 0.1], [0.025, 0.2], [0.035, 0.24], [0, 0.24]], 16), M.ceramic('#d9e6ef'), 0.45, 0.93, 0.25));
  g.add(mesh(sphere(0.07, 10, 8), M.foliage('#e7a1b0'), 0.45, 1.2, 0.25));
  return g;
}

// ============================================================ BATHROOM

export function bathOld() {
  const g = group();
  g.add(mesh(lathe([[0, 0], [0.32, 0], [0.38, 0.1], [0.38, 0.55], [0.36, 0.56], [0.3, 0.12], [0, 0.1]], 28), M.ceramic('#d8cdb2', 0.6), 0, 0.12, 0.85));
  (g.children[0] as THREE.Mesh).scale.set(1, 1, 2.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(sphere(0.06, 8, 6), M.rust(), sx * 0.25, 0.06, 0.85 + sz * 0.55));
  g.add(mesh(cyl(0.29, 0.29, 0.01, 24), M.paint('#6d6248', 1), 0, 0.4, 0.85));
  (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1, 1, 2);
  return g;
}

export function bathClaw(feet = 'gold') {
  const g = group();
  const tub = mesh(lathe([[0, 0], [0.32, 0], [0.38, 0.1], [0.4, 0.55], [0.43, 0.6], [0.4, 0.61], [0.35, 0.56], [0.33, 0.12], [0, 0.1]], 40), M.ceramic('#fbfaf7', 0.1), 0, 0.12, 0.85);
  tub.scale.set(1, 1, 2.05);
  g.add(tub);
  const fm = feet === 'gold' ? M.gold() : M.blackMetal();
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      g.add(mesh(lathe([[0, 0], [0.06, 0.01], [0.045, 0.06], [0.03, 0.14], [0, 0.15]], 12), fm, sx * 0.24, 0, 0.85 + sz * 0.5));
    }
  g.add(mesh(cyl(0.3, 0.3, 0.01, 32), M.water(), 0, 0.55, 0.85));
  (g.children[g.children.length - 1] as THREE.Mesh).scale.set(1, 1, 2);
  g.add(mesh(tube([[0, 0, 0], [0, 0.85, 0], [0, 0.95, 0.12], [0, 0.85, 0.22]], 0.015, 20, 8), fm, 0, 0.1, 0.06));
  return g;
}

export function bathModern() {
  const g = group();
  const tub = mesh(rbox(0.85, 0.58, 1.75, 0.2, 5), M.ceramic('#f7f6f3', 0.1), 0, 0.29, 0.9);
  g.add(tub);
  g.add(mesh(rbox(0.7, 0.02, 1.58, 0.15, 3), M.water(), 0, 0.5, 0.9));
  g.add(mesh(rbox(0.35, 0.03, 0.18, 0.01), M.wood('#b38657', 0.5), 0, 0.6, 1.1));
  g.add(mesh(sphere(0.04, 10, 8), M.paint('#f2d0d8', 0.5), 0.08, 0.64, 1.1));
  g.add(mesh(tube([[0, 0, 0], [0, 0.95, 0], [0, 1.0, 0.1]], 0.014, 16, 8), M.chrome(), 0.5, 0, 0.3));
  return g;
}

export function bathTiled() {
  const g = group();
  g.add(mesh(box(1.8, 0.58, 0.85), M.marble('#efece6', '#a29a8f', 0.5), 0, 0.29, 0.43));
  (g.children[0] as THREE.Mesh).rotation.y = Math.PI / 2;
  (g.children[0] as THREE.Mesh).position.set(0, 0.29, 0.9);
  g.add(mesh(rbox(0.66, 0.5, 1.6, 0.12, 3), M.ceramic('#ffffff', 0.08), 0, 0.37, 0.9));
  g.add(mesh(rbox(0.62, 0.02, 1.55, 0.12, 3), M.water(), 0, 0.53, 0.9));
  for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.035, 0.035, 0.12, 12), M.ceramic(['#f3d9b1', '#d9eaf2', '#e9d4f0'][i], 0.3), 0.3, 0.64, 0.25 + i * 0.1));
  return g;
}

export function vanityOld() {
  const g = group();
  g.add(mesh(lathe([[0, 0], [0.06, 0], [0.05, 0.75], [0.25, 0.82], [0.27, 0.88], [0, 0.85]], 20), M.ceramic('#d3c9b3', 0.6), 0, 0, 0.3));
  g.add(mesh(box(0.5, 0.6, 0.02), M.mirror(), 0, 1.4, 0.01));
  (g.children[1] as THREE.Mesh).material = M.paint('#8a8a80', 0.6);
  return g;
}

export function vanity(style: number) {
  const g = group();
  const body = style === 0 ? M.wood('#8a5a34', 0.4) : style === 1 ? M.lacquer('#2f4f5f', 0.35) : M.lacquer('#f2efe8', 0.35);
  g.add(mesh(rbox(1.1, 0.55, 0.5, 0.02), body, 0, 0.55, 0.25));
  for (const sx of [-1, 1]) {
    g.add(mesh(rbox(0.52, 0.5, 0.02, 0.008), body, sx * 0.27, 0.55, 0.5));
    g.add(mesh(rbox(0.12, 0.015, 0.02, 0.005), M.brass(), sx * 0.27, 0.72, 0.52));
  }
  if (style === 0) g.add(legs(1.0, 0.4, 0.28, body, 0.02, 0.015));
  g.add(mesh(rbox(1.14, 0.04, 0.52, 0.01), M.marble('#f3f0ea', '#8b8378', 0.5), 0, 0.84, 0.26));
  g.add(mesh(lathe([[0, 0], [0.2, 0], [0.22, 0.12], [0.2, 0.13], [0.18, 0.02], [0, 0.02]], 32), M.ceramic('#ffffff'), 0, 0.86, 0.28));
  g.add(mesh(tube([[0, 0, 0], [0, 0.22, 0], [0, 0.25, 0.1]], 0.012, 12, 8), style === 1 ? M.gold() : M.chrome(), 0, 0.86, 0.05));
  // mirror
  if (style === 0) {
    g.add(mesh(rbox(0.8, 0.9, 0.04, 0.02), M.wood('#8a5a34', 0.4), 0, 1.55, 0.02));
    g.add(mesh(box(0.7, 0.8, 0.005), M.mirror(), 0, 1.55, 0.045));
  } else if (style === 1) {
    g.add(mesh(torus(0.38, 0.025, 8, 48), M.gold(), 0, 1.55, 0.03));
    g.add(mesh(cyl(0.37, 0.37, 0.01, 48), M.mirror(), 0, 1.55, 0.03, Math.PI / 2));
  } else {
    g.add(mesh(rbox(0.9, 0.8, 0.03, 0.15), M.mirror(), 0, 1.55, 0.03));
    g.add(mesh(rbox(0.94, 0.84, 0.02, 0.16), M.emissive('#fff6e0', 1.2), 0, 1.55, 0.01));
  }
  g.add(mesh(cyl(0.03, 0.03, 0.14, 12), M.ceramic('#e8d9c4'), 0.4, 0.93, 0.25));
  g.add(mesh(rbox(0.25, 0.08, 0.15, 0.03), M.fabric('#ffffff', 'knit'), -0.38, 0.9, 0.28));
  return g;
}

export function towelRack(style: number) {
  const g = group();
  const m = style === 1 ? M.gold() : M.chrome();
  for (const sx of [-1, 1]) g.add(mesh(cyl(0.012, 0.012, 1.4, 8), m, sx * 0.25, 0.7, 0.05));
  for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.01, 0.01, 0.5, 8), m, 0, 0.6 + i * 0.35, 0.05, 0, 0, Math.PI / 2));
  const cols = style === 0 ? ['#ffffff', '#d9e6ef'] : style === 1 ? ['#f1e2c8', '#ffffff'] : ['#5f8f7b', '#e9efe9'];
  for (let i = 0; i < 2; i++) {
    const t = mesh(rbox(0.42, 0.5, 0.03, 0.01), M.fabric(cols[i], 'knit'), 0, 0.72 + i * 0.35 - 0.2, 0.07);
    g.add(t);
  }
  g.add(mesh(lathe([[0, 0], [0.09, 0], [0.1, 0.18], [0, 0.18]], 16), M.ceramic('#ffffff'), 0.45, 0, 0.15));
  g.add(mesh(sphere(0.14, 10, 8), M.foliage('#5c9a4c'), 0.45, 0.3, 0.15));
  return g;
}

// ============================================================ STUDY

export function deskClassic() {
  const wd = M.wood('#4a2a16', 0.3);
  const g = group();
  g.add(mesh(rbox(1.6, 0.05, 0.8, 0.015), wd, 0, 0.76, 0));
  g.add(mesh(rbox(1.5, 0.02, 0.7, 0.01), M.leather('#2f4a33'), 0, 0.79, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(rbox(0.45, 0.7, 0.72, 0.015), wd, sx * 0.55, 0.38, 0));
    for (let i = 0; i < 3; i++) {
      g.add(mesh(rbox(0.38, 0.18, 0.02, 0.005), wd, sx * 0.55, 0.15 + i * 0.22, 0.37));
      g.add(mesh(sphere(0.013, 8, 6), M.brass(), sx * 0.55, 0.15 + i * 0.22, 0.385));
    }
  }
  g.add(at(tableLamp('#2f6b3a', '#c9a25a'), -0.55, 0.79, -0.2));
  // open book & quill
  g.add(mesh(rbox(0.22, 0.02, 0.3, 0.004), M.paint('#f4ecd8', 0.9), 0.1, 0.8, 0.05, 0, 0, 0.05));
  g.add(mesh(rbox(0.22, 0.02, 0.3, 0.004), M.paint('#f4ecd8', 0.9), 0.32, 0.8, 0.05, 0, 0, -0.05));
  g.add(mesh(rbox(0.46, 0.012, 0.32, 0.004), M.paint('#5a1e1e', 0.6), 0.21, 0.79, 0.05));
  return g;
}

export function deskModern() {
  const g = group();
  g.add(mesh(rbox(1.5, 0.035, 0.7, 0.01), M.wood('#c9a06b', 0.4), 0, 0.74, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.03, 0.72, 0.03), M.blackMetal(), sx * 0.7, 0.36, 0.3));
    g.add(mesh(box(0.03, 0.72, 0.03), M.blackMetal(), sx * 0.7, 0.36, -0.3));
    g.add(mesh(box(0.03, 0.03, 0.6), M.blackMetal(), sx * 0.7, 0.05, 0));
  }
  g.add(mesh(rbox(0.5, 0.33, 0.02, 0.01), M.paint('#1b1d22', 0.3), 0.15, 1.0, -0.2));
  g.add(mesh(box(0.04, 0.2, 0.04), M.blackMetal(), 0.15, 0.85, -0.22));
  g.add(mesh(box(0.47, 0.3, 0.005), M.emissive('#9cc9ff', 0.6), 0.15, 1.0, -0.188));
  g.add(at(tableLamp('#ffffff', '#222222'), -0.55, 0.76, -0.15));
  g.add(mesh(lathe([[0, 0], [0.05, 0], [0.06, 0.1], [0, 0.1]], 16), M.ceramic('#d77a4f'), 0.6, 0.76, 0.1));
  g.add(mesh(sphere(0.07, 8, 6), M.foliage('#4d8a3d'), 0.6, 0.9, 0.1));
  return g;
}

export function deskChair(style: number) {
  const g = group();
  const mat = style === 0 ? M.leather('#5a2e1a') : M.fabric('#3d4f63', 'weave');
  g.add(mesh(rbox(0.52, 0.1, 0.5, 0.04), mat, 0, 0.5, 0));
  const back = mesh(rbox(0.5, 0.6, 0.08, 0.05), mat, 0, 0.88, -0.24);
  back.rotation.x = -0.1;
  g.add(back);
  g.add(mesh(cyl(0.03, 0.03, 0.35, 10), M.chrome(), 0, 0.3, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(box(0.3, 0.03, 0.04), M.blackMetal(), Math.cos(a) * 0.15, 0.08, Math.sin(a) * 0.15, 0, -a));
    g.add(mesh(sphere(0.03, 8, 6), M.blackMetal(), Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29));
  }
  if (style === 0) for (const sx of [-1, 1]) g.add(mesh(rbox(0.06, 0.2, 0.4, 0.03), mat, sx * 0.27, 0.65, -0.02));
  return g;
}

export function library(style: number) {
  const g = group();
  const wd = style === 0 ? M.wood('#4a2a16', 0.3) : M.wood('#b38657', 0.4);
  const W = 2.6, H = 2.4, D = 0.38;
  g.add(mesh(box(W, H, 0.03), wd, 0, H / 2, 0.015));
  for (let i = 0; i <= 3; i++) g.add(mesh(rbox(0.05, H, D, 0.01), wd, -W / 2 + (i * W) / 3, H / 2, D / 2));
  g.add(mesh(rbox(W + 0.1, 0.08, D + 0.05, 0.02), wd, 0, H + 0.04, D / 2));
  for (let s = 0; s < 6; s++) {
    const y = 0.08 + s * 0.38;
    g.add(mesh(box(W, 0.03, D), wd, 0, y, D / 2));
    for (let c = 0; c < 3; c++) {
      const br = group();
      const mat = M.books(40 + s * 3 + c);
      br.add(mesh(box(W / 3 - 0.1, 0.3, D - 0.08), [M.paint('#efe6d0', 1), M.paint('#efe6d0', 1), M.paint('#efe6d0', 1), M.paint('#efe6d0', 1), mat, M.paint('#3a2a1a', 1)], 0, y + 0.165, D / 2));
      br.position.x = -W / 3 + c * (W / 3);
      g.add(br);
    }
  }
  if (style === 1) {
    // rolling ladder
    const lad = M.wood('#7a5230', 0.5);
    for (const sx of [-1, 1]) g.add(mesh(box(0.04, 2.5, 0.04), lad, 0.5 + sx * 0.2, 1.2, 0.65, -0.2));
    for (let i = 0; i < 7; i++) g.add(mesh(box(0.4, 0.03, 0.05), lad, 0.5, 0.25 + i * 0.32, 0.72 - i * 0.065));
  }
  return g;
}

export function globe() {
  const g = group();
  const wd = M.wood('#5a3520', 0.35);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const l = mesh(cyl(0.02, 0.015, 0.6, 8), wd, Math.cos(a) * 0.15, 0.3, Math.sin(a) * 0.15);
    l.rotation.set(Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2);
    g.add(l);
  }
  g.add(mesh(torus(0.26, 0.02, 8, 32), wd, 0, 0.6, 0, Math.PI / 2));
  const s = mesh(sphere(0.22, 32, 20), new THREE.MeshStandardMaterial({ map: globeTex(), roughness: 0.5 }), 0, 0.85, 0);
  s.rotation.z = 0.4;
  s.userData.spin = true;
  g.add(s);
  g.add(mesh(torus(0.24, 0.008, 6, 40, Math.PI), M.brass(), 0, 0.85, 0, 0, Math.PI / 2, 0.4));
  return g;
}

let _globe: THREE.Texture | null = null;
function globeTex() {
  if (_globe) return _globe;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#7c9a62';
  const blobs = [[40, 40, 28, 22], [70, 85, 16, 26], [130, 38, 24, 16], [140, 70, 18, 28], [200, 45, 36, 20], [215, 95, 14, 10]];
  for (const [x, y, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(80,60,30,0.4)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 32, 0);
    ctx.lineTo(i * 32, 128);
    ctx.stroke();
  }
  _globe = new THREE.CanvasTexture(c);
  _globe.colorSpace = THREE.SRGBColorSpace;
  return _globe;
}

export function readingChair() {
  const g = group();
  const lea = M.leather('#6b3a1e');
  g.add(mesh(rbox(0.85, 0.42, 0.85, 0.1), lea, 0, 0.3, 0));
  g.add(at(cushion(0.65, 0.14, 0.62, lea), 0, 0.56, 0.05));
  g.add(mesh(rbox(0.85, 0.55, 0.18, 0.08), lea, 0, 0.75, -0.34));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.16, 0.3, 0.82, 0.07), lea, sx * 0.36, 0.62, 0));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.015, 6, 4), lea, -0.24 + i * 0.16, 0.7 + r * 0.15, -0.245));
  g.add(at(cushion(0.5, 0.3, 0.4, lea), 0, 0.18, 0.75));
  return g;
}

export function constructionSite() {
  const g = group();
  // pallets, bricks, cement bags, a wheelbarrow
  const pal = M.wood('#b18b5b', 0.8);
  for (let i = 0; i < 3; i++) g.add(mesh(box(1.0, 0.04, 0.12), pal, 0, 0.1, -0.35 + i * 0.35));
  for (let i = 0; i < 3; i++) g.add(mesh(box(0.1, 0.08, 0.95), pal, -0.4 + i * 0.4, 0.04, 0));
  const br = M.paint('#a85d40', 0.9);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) g.add(mesh(box(0.2, 0.07, 0.1), br, -0.3 + i * 0.21, 0.155 + l * 0.075, (l % 2) * 0.1));
  for (let i = 0; i < 3; i++) g.add(mesh(rbox(0.45, 0.14, 0.3, 0.05), M.fabric('#d9d4c7', 'linen'), 1.0, 0.07 + i * 0.13, 0.3, 0, i * 0.3));
  g.add(mesh(lathe([[0, 0], [0.3, 0.05], [0.4, 0.3], [0, 0.25]], 4), M.metal('#3f7a4a', 0.5), -1, 0.3, 0.6, 0, Math.PI / 4));
  g.add(mesh(cyl(0.12, 0.12, 0.05, 16), M.paint('#222'), -1.35, 0.12, 0.6, 0, 0, Math.PI / 2));
  // safety cones
  for (const [x, z] of [[1.6, -0.8], [-1.6, -0.9]]) {
    g.add(mesh(cyl(0.02, 0.14, 0.45, 16), M.paint('#ff7a1a', 0.5), x, 0.25, z));
    g.add(mesh(cyl(0.065, 0.085, 0.06, 16), M.paint('#ffffff', 0.5), x, 0.3, z));
    g.add(mesh(box(0.3, 0.03, 0.3), M.paint('#ff7a1a', 0.5), x, 0.015, z));
  }
  return g;
}
