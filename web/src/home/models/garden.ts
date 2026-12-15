// Garden & exterior models: trees, flowerbeds, fountains, benches, fences, paths, lamps, pergola, doors, plants.
import * as THREE from 'three';
import { M } from '../materials';
import * as T from '../textures';
import { rbox, box, cyl, mesh, group, lathe, tube, sphere, torus, blob, leafGeo, at, plane } from './common';
import { mulberry32 } from '../../core/util';

// ------------------------------------------------------------ trees

export function treeDead() {
  const g = group();
  const bark = M.oldWood('#5d4a38');
  g.add(mesh(cyl(0.18, 0.28, 0.5, 10), bark, 0, 0.25, 0));
  g.add(mesh(cyl(0.05, 0.1, 1.0, 8), bark, 0.15, 0.8, 0, 0, 0, -0.6));
  g.add(mesh(cyl(0.03, 0.06, 0.7, 6), bark, -0.1, 0.7, 0.05, 0.3, 0, 0.7));
  for (let i = 0; i < 6; i++) g.add(mesh(sphere(0.08, 5, 4), M.foliage('#8f7d4a'), Math.cos(i) * 0.5, 0.05, Math.sin(i) * 0.5));
  return g;
}

function trunk(g: THREE.Group, h: number, r: number, color = '#6b4a30', seed = 1) {
  const bark = M.wood(color, 0.95, 0.5);
  const rnd = mulberry32(seed);
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 5; i++) pts.push([(rnd() - 0.5) * 0.15 * (i / 5), (h * i) / 5, (rnd() - 0.5) * 0.15 * (i / 5)]);
  g.add(mesh(tube(pts, r, 20, 10), bark));
  g.add(mesh(cyl(r * 0.9, r * 1.6, 0.25, 12), bark, 0, 0.12, 0));
  return pts[pts.length - 1];
}

export function treeOak() {
  const g = group();
  const top = trunk(g, 2.3, 0.16, '#5f4128', 3);
  const rnd = mulberry32(8);
  const cols = ['#3f7a35', '#4b8a3c', '#5a9a44', '#356b2e'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rr = i === 0 ? 0 : 0.7 + rnd() * 0.3;
    const b = mesh(blob(0.75 + rnd() * 0.35, i + 1, 2, 0.12), M.foliage(cols[i % cols.length]), top[0] + Math.cos(a) * rr, top[1] + 0.5 + rnd() * 0.6, top[2] + Math.sin(a) * rr);
    g.add(b);
  }
  // branches
  const bark = M.wood('#5f4128', 0.95, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.add(mesh(tube([[0, 1.6, 0], [Math.cos(a) * 0.4, 2.1, Math.sin(a) * 0.4], [Math.cos(a) * 0.8, 2.5, Math.sin(a) * 0.8]], 0.05, 10, 6), bark));
  }
  return g;
}

export function treeOlive() {
  const g = group();
  const bark = M.wood('#7d6d5a', 0.95, 0.5);
  // twisted multi-trunk
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    g.add(mesh(tube([[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a + 1) * 0.25, 0.6, Math.sin(a + 1) * 0.25], [Math.cos(a + 0.5) * 0.15, 1.2, Math.sin(a + 0.5) * 0.15], [Math.cos(a) * 0.5, 1.7, Math.sin(a) * 0.5]], 0.09 - k * 0.01, 24, 8), bark));
  }
  g.add(mesh(cyl(0.2, 0.35, 0.3, 10), bark, 0, 0.15, 0));
  const rnd = mulberry32(14);
  for (let i = 0; i < 10; i++) {
    const a = rnd() * Math.PI * 2, rr = 0.3 + rnd() * 0.7;
    const b = mesh(blob(0.45 + rnd() * 0.25, i + 20, 2, 0.2), M.foliage(i % 2 ? '#7d9a6a' : '#6b8a5c'), Math.cos(a) * rr, 1.7 + rnd() * 0.7, Math.sin(a) * rr);
    b.scale.y = 0.7;
    g.add(b);
  }
  return g;
}

export function treeCitrus() {
  const g = group();
  const top = trunk(g, 1.3, 0.09, '#6b4a30', 5);
  const leaves = M.foliage('#3d7a3a');
  const crown = mesh(blob(0.9, 30, 3, 0.1), leaves, top[0], top[1] + 0.7, top[2]);
  g.add(crown);
  const rnd = mulberry32(22);
  const fruit = M.paint('#f2c629', 0.35);
  for (let i = 0; i < 22; i++) {
    const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).normalize().multiplyScalar(0.92);
    g.add(mesh(sphere(0.07, 10, 8), fruit, top[0] + v.x, top[1] + 0.7 + v.y, top[2] + v.z));
  }
  // ornamental pot
  g.add(mesh(lathe([[0, 0], [0.35, 0], [0.45, 0.5], [0.5, 0.55], [0.47, 0.58], [0, 0.55]], 28), M.paint('#c46a3e', 0.7), 0, -0.02, 0));
  return g;
}

export function treePalm() {
  const g = group();
  const bark = M.wood('#9b7b52', 0.9, 0.5);
  const pts: [number, number, number][] = [[0, 0, 0], [0.1, 1, 0], [0.3, 2, 0], [0.55, 3, 0]];
  g.add(mesh(tube(pts, 0.13, 30, 10), bark));
  for (let i = 0; i < 12; i++) g.add(mesh(torus(0.14, 0.03, 6, 14), bark, 0.02 + i * 0.045, i * 0.25, 0, Math.PI / 2));
  const frond = M.leafCard('#4a8a3a');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = mesh(leafGeo(1.7, 0.5, 0.35), frond, 0.55, 3, 0);
    l.rotation.set(-1.0, a, 0, 'YXZ');
    g.add(l);
  }
  for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.08, 8, 6), M.paint('#6b4420', 0.6), 0.5 + Math.cos(i * 1.6) * 0.12, 2.9, Math.sin(i * 1.6) * 0.12));
  return g;
}

export function cypress() {
  const g = group();
  g.add(mesh(cyl(0.06, 0.08, 0.4, 8), M.wood('#5f4128', 0.9), 0, 0.2, 0));
  const b = mesh(blob(0.45, 40, 3, 0.08), M.foliage('#2f5e33'), 0, 1.5, 0);
  b.scale.set(1, 3, 1);
  g.add(b);
  return g;
}

// ------------------------------------------------------------ flowers

function flower(color: string, h: number) {
  const g = group();
  g.add(mesh(cyl(0.006, 0.008, h, 5), M.leaf('#3f7a33'), 0, h / 2, 0));
  const petal = M.leaf(color);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = mesh(sphere(0.03, 6, 4), petal, Math.cos(a) * 0.03, h, Math.sin(a) * 0.03);
    p.scale.set(1, 0.4, 1);
    p.castShadow = false;
    g.add(p);
  }
  g.add(mesh(sphere(0.018, 6, 4), M.paint('#f4c430', 0.5), 0, h + 0.01, 0));
  return g;
}

export function flowerbed(colors: string[], w = 2.4, d = 0.8, border: 'stone' | 'wood' | 'brick' = 'stone') {
  const g = group();
  const bm = border === 'stone' ? M.stone('#b8b0a2') : border === 'wood' ? M.wood('#7a5230', 0.8) : M.paint('#a85d40', 0.9);
  g.add(mesh(rbox(w, 0.2, d, 0.04), bm, 0, 0.1, 0));
  g.add(mesh(box(w - 0.12, 0.04, d - 0.12), M.soil(), 0, 0.19, 0));
  const rnd = mulberry32(w * 100 + colors.length);
  const nx = Math.floor(w / 0.16), nz = Math.floor(d / 0.18);
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const f = flower(colors[(i + k) % colors.length], 0.18 + rnd() * 0.15);
      f.position.set(-w / 2 + 0.12 + i * 0.16 + (rnd() - 0.5) * 0.05, 0.2, -d / 2 + 0.12 + k * 0.18 + (rnd() - 0.5) * 0.05);
      g.add(f);
    }
  for (let i = 0; i < 6; i++) g.add(mesh(blob(0.12, i, 1, 0.2), M.foliage('#4b8a3c'), -w / 2 + 0.2 + (i * (w - 0.4)) / 5, 0.25, 0));
  return g;
}

export function weeds() {
  const g = group();
  const rnd = mulberry32(3);
  for (let i = 0; i < 14; i++) {
    const b = mesh(blob(0.12 + rnd() * 0.1, i, 1, 0.3), M.foliage(i % 2 ? '#8a8a4a' : '#7a7040'), (rnd() - 0.5) * 2.2, 0.06, (rnd() - 0.5) * 0.7);
    b.scale.y = 0.6;
    g.add(b);
  }
  g.add(mesh(box(0.35, 0.25, 0.3), M.cardboard(), 0.6, 0.12, 0.1, 0, 0.5));
  g.add(mesh(cyl(0.12, 0.12, 0.3, 12), M.rust(), -0.7, 0.05, 0, Math.PI / 2, 0, 0.4));
  return g;
}

export function hedgeRow(len = 3) {
  const g = group();
  const h = mesh(rbox(len, 0.9, 0.55, 0.2, 4), M.foliage('#3f7436'), 0, 0.45, 0);
  g.add(h);
  for (let i = 0; i < len * 4; i++) g.add(mesh(blob(0.18, i, 1, 0.3), M.foliage(i % 2 ? '#467d3c' : '#3a6b33'), -len / 2 + 0.15 + i * 0.25, 0.85, (i % 3 - 1) * 0.15));
  return g;
}

// ------------------------------------------------------------ water features

export function fountainClassic() {
  const g = group();
  const st = M.concrete('#d9d2c4');
  g.add(mesh(lathe([[0, 0], [1.0, 0], [1.05, 0.05], [1.05, 0.4], [0.95, 0.45], [0.92, 0.12], [0, 0.12]], 40), st));
  g.add(mesh(cyl(0.93, 0.93, 0.02, 40), M.water(), 0, 0.36, 0));
  g.add(mesh(lathe([[0, 0], [0.18, 0], [0.12, 0.2], [0.09, 0.8], [0.14, 0.9], [0, 0.9]], 24), st, 0, 0.12, 0));
  g.add(mesh(lathe([[0, 0], [0.5, 0.05], [0.52, 0.12], [0.45, 0.14], [0, 0.08]], 32), st, 0, 1.0, 0));
  g.add(mesh(cyl(0.44, 0.44, 0.01, 32), M.water(), 0, 1.13, 0));
  g.add(mesh(lathe([[0, 0], [0.06, 0], [0.04, 0.2], [0.07, 0.3], [0, 0.4]], 16), st, 0, 1.12, 0));
  // water jets as translucent arcs
  const wm = new THREE.MeshStandardMaterial({ color: '#cfefff', transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const j = mesh(tube([[0, 1.5, 0], [Math.cos(a) * 0.2, 1.6, Math.sin(a) * 0.2], [Math.cos(a) * 0.4, 1.2, Math.sin(a) * 0.4]], 0.012, 12, 5), wm);
    j.castShadow = false;
    j.userData.water = true;
    g.add(j);
  }
  return g;
}

export function birdbath() {
  const g = group();
  const st = M.concrete('#cfc6b6');
  g.add(mesh(lathe([[0, 0], [0.3, 0], [0.25, 0.1], [0.1, 0.2], [0.08, 0.8], [0.45, 0.9], [0.5, 1.0], [0.42, 1.0], [0, 0.95]], 32), st));
  g.add(mesh(cyl(0.42, 0.42, 0.01, 32), M.water(), 0, 0.98, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(blob(0.15, i, 1, 0.3), M.foliage('#4f8a3c'), Math.cos(i * 2) * 0.35, 0.1, Math.sin(i * 2) * 0.35));
  return g;
}

export function pond() {
  const g = group();
  const shape = new THREE.Shape();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 1.1 + Math.sin(a * 3) * 0.15;
    i === 0 ? shape.moveTo(Math.cos(a) * r * 1.3, Math.sin(a) * r) : shape.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r);
  }
  const wgeo = new THREE.ShapeGeometry(shape, 24);
  wgeo.rotateX(-Math.PI / 2);
  const w = mesh(wgeo, M.water(), 0, 0.04, 0);
  w.castShadow = false;
  g.add(w);
  const rnd = mulberry32(5);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const r = 1.15 + Math.sin(a * 3) * 0.15;
    const s = mesh(blob(0.14 + rnd() * 0.08, i, 1, 0.25), M.concrete('#a8a096'), Math.cos(a) * r * 1.3, 0.06, Math.sin(a) * r);
    s.scale.y = 0.6;
    g.add(s);
  }
  // lily pads
  for (let i = 0; i < 5; i++) {
    const p = mesh(cyl(0.12, 0.12, 0.01, 16, ), M.leaf('#4f8a3c'), (rnd() - 0.5) * 1.6, 0.055, (rnd() - 0.5) * 1.0);
    g.add(p);
    if (i % 2 === 0) g.add(mesh(sphere(0.04, 8, 6), M.paint('#f6c6d6', 0.5), p.position.x, 0.08, p.position.z));
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    const reed = mesh(cyl(0.01, 0.015, 0.7, 5), M.leaf('#6b8a3c'), Math.cos(a) * 1.4, 0.35, Math.sin(a) * 1.05);
    reed.rotation.z = (rnd() - 0.5) * 0.3;
    g.add(reed);
  }
  return g;
}

// ------------------------------------------------------------ benches & seating

export function benchPark() {
  const g = group();
  const wd = M.wood('#9b6b43', 0.6);
  const iron = M.blackMetal();
  for (let i = 0; i < 4; i++) g.add(mesh(rbox(1.6, 0.03, 0.09, 0.01), wd, 0, 0.45, -0.15 + i * 0.1));
  for (let i = 0; i < 3; i++) g.add(mesh(rbox(1.6, 0.09, 0.03, 0.01), wd, 0, 0.62 + i * 0.12, -0.24, -0.15));
  for (const sx of [-1, 1]) {
    g.add(mesh(tube([[0, 0, 0.2], [0, 0.45, 0.15], [0, 0.45, -0.2], [0, 0, -0.2]], 0.02, 20, 6), iron, sx * 0.7, 0, 0));
    g.add(mesh(tube([[0, 0.45, -0.2], [0, 0.9, -0.3]], 0.02, 6, 6), iron, sx * 0.7, 0, 0));
    g.add(mesh(tube([[0, 0.45, 0.15], [0, 0.65, 0.18], [0, 0.66, -0.15]], 0.018, 10, 6), iron, sx * 0.76, 0, 0));
  }
  return g;
}

export function swing() {
  const g = group();
  const wd = M.wood('#8a5a34', 0.6);
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(0.05, 0.05, 2.3, 8), wd, sx * 1.0, 1.1, 0.4, 0.35));
    g.add(mesh(cyl(0.05, 0.05, 2.3, 8), wd, sx * 1.0, 1.1, -0.4, -0.35));
  }
  g.add(mesh(cyl(0.06, 0.06, 2.2, 10), wd, 0, 2.15, 0, 0, 0, Math.PI / 2));
  const seat = group();
  seat.add(mesh(rbox(1.3, 0.05, 0.45, 0.01), wd, 0, 0.5, 0));
  seat.add(mesh(rbox(1.3, 0.4, 0.04, 0.01), wd, 0, 0.75, -0.21, -0.2));
  seat.add(mesh(rbox(0.5, 0.12, 0.3, 0.05), M.fabric('#d9a441', 'weave'), -0.3, 0.58, 0));
  seat.add(mesh(rbox(0.5, 0.12, 0.3, 0.05), M.fabric('#3f6b78', 'weave'), 0.3, 0.58, 0));
  for (const sx of [-1, 1]) seat.add(mesh(cyl(0.008, 0.008, 1.6, 4), M.metal('#888', 0.4), sx * 0.6, 1.3, 0));
  seat.userData.swing = true;
  g.add(seat);
  return g;
}

export function outdoorDining() {
  const g = group();
  const teak = M.wood('#9b6b43', 0.55);
  g.add(mesh(rbox(1.6, 0.05, 0.9, 0.02), teak, 0, 0.74, 0));
  g.add(mesh(cyl(0.025, 0.025, 2.2, 8), M.paint('#eee'), 0, 1.1, 0));
  g.add(mesh(new THREE.ConeGeometry(1.3, 0.45, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#f2ead8', side: THREE.DoubleSide, roughness: 0.9 }), 0, 2.1, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(box(0.05, 0.72, 0.05), teak, sx * 0.7, 0.36, sz * 0.38));
  for (const [x, z, r] of [[-0.45, 0.7, Math.PI], [0.45, 0.7, Math.PI], [-0.45, -0.7, 0], [0.45, -0.7, 0]] as [number, number, number][]) {
    const c = group();
    c.add(mesh(rbox(0.45, 0.04, 0.45, 0.01), teak, 0, 0.45, 0));
    for (let i = 0; i < 3; i++) c.add(mesh(rbox(0.45, 0.05, 0.02, 0.01), teak, 0, 0.6 + i * 0.12, -0.21));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.add(mesh(box(0.035, 0.45, 0.035), teak, sx * 0.19, 0.22, sz * 0.19));
    for (const sx of [-1, 1]) c.add(mesh(box(0.035, 0.5, 0.035), teak, sx * 0.19, 0.7, -0.21));
    g.add(at(c, x, 0, z, r));
  }
  return g;
}

// ------------------------------------------------------------ lamps

export function lampPost(style: number) {
  const g = group();
  const iron = style === 1 ? M.metal('#3a3f46', 0.35) : M.blackMetal();
  if (style === 0) {
    g.add(mesh(lathe([[0, 0], [0.15, 0], [0.12, 0.15], [0.05, 0.3], [0.04, 2.2], [0.06, 2.25], [0, 2.25]], 16), iron));
    g.add(mesh(lathe([[0, 0], [0.16, 0.05], [0.12, 0.35], [0.18, 0.4], [0, 0.55]], 6), iron, 0, 2.2, 0));
    g.add(mesh(cyl(0.11, 0.08, 0.3, 6), M.emissive('#ffe3a0', 2.5), 0, 2.42, 0));
  } else {
    g.add(mesh(box(0.08, 1.0, 0.08), iron, 0, 0.5, 0));
    g.add(mesh(box(0.06, 0.25, 0.06), M.emissive('#fff0d0', 2.5), 0, 0.85, 0.02));
  }
  const l = new THREE.PointLight('#ffd9a0', 1.6, 6, 2);
  l.position.set(0, style === 0 ? 2.4 : 0.9, 0);
  l.userData.lampLight = true;
  l.userData.night = true;
  g.add(l);
  return g;
}

export function lanterns() {
  const g = group();
  for (let i = 0; i < 3; i++) {
    const s = 0.7 + i * 0.25;
    const l = group();
    l.add(mesh(box(0.22, 0.03, 0.22), M.blackMetal(), 0, 0.015, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) l.add(mesh(box(0.02, 0.35, 0.02), M.blackMetal(), sx * 0.1, 0.19, sz * 0.1));
    l.add(mesh(box(0.18, 0.32, 0.18), M.glass('#fff1d6', 0.3), 0, 0.19, 0));
    l.add(mesh(new THREE.ConeGeometry(0.16, 0.12, 4), M.blackMetal(), 0, 0.42, 0, 0, Math.PI / 4));
    l.add(mesh(cyl(0.035, 0.035, 0.1, 10), M.emissive('#ffd27a', 2), 0, 0.1, 0));
    g.add(at(l, -0.3 + i * 0.3, 0, (i % 2) * 0.15, 0, s));
  }
  return g;
}

// ------------------------------------------------------------ pergola

export function pergola(withVines = true) {
  const g = group();
  const wd = M.wood('#8a5a34', 0.6);
  const W = 3.2, D = 2.6, H = 2.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(rbox(0.14, H, 0.14, 0.02), wd, sx * (W / 2), H / 2, sz * (D / 2)));
  for (const sz of [-1, 1]) g.add(mesh(rbox(W + 0.5, 0.18, 0.08, 0.02), wd, 0, H, sz * (D / 2)));
  for (let i = 0; i < 9; i++) g.add(mesh(rbox(0.06, 0.12, D + 0.5, 0.01), wd, -W / 2 - 0.1 + (i * (W + 0.2)) / 8, H + 0.14, 0));
  if (withVines) {
    const rnd = mulberry32(9);
    for (let i = 0; i < 26; i++) {
      const b = mesh(blob(0.22 + rnd() * 0.15, i, 1, 0.3), M.foliage(i % 2 ? '#4f8a3c' : '#5d9a44'), (rnd() - 0.5) * W, H + 0.25, (rnd() - 0.5) * D);
      b.scale.y = 0.5;
      g.add(b);
      if (i % 3 === 0) g.add(mesh(sphere(0.05, 6, 4), M.paint('#8a3c8f', 0.5), b.position.x, H + 0.1, b.position.z));
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) g.add(mesh(blob(0.13, k, 1, 0.3), M.foliage('#4f8a3c'), sx * (W / 2) + 0.05, 0.3 + k * 0.38, D / 2 + 0.06));
  }
  // bench swing under? keep simple: lanterns hanging
  for (let i = 0; i < 3; i++) {
    g.add(mesh(cyl(0.004, 0.004, 0.4, 4), M.blackMetal(), -1 + i, H - 0.2, 0));
    g.add(mesh(sphere(0.07, 10, 8), M.emissive('#ffe0a0', 2), -1 + i, H - 0.45, 0));
  }
  return g;
}

// ------------------------------------------------------------ fences (segment along x, length L, centered)

export function fence(style: number, L: number) {
  const g = group();
  if (style === 0) {
    // broken old fence
    const w = M.oldWood('#6d5a42');
    const n = Math.floor(L / 0.3);
    for (let i = 0; i < n; i++) {
      if (i % 5 === 3) continue;
      const p = mesh(box(0.1, 0.9, 0.03), w, -L / 2 + i * 0.3, 0.45, 0, 0, 0, (i % 7 === 2 ? 0.3 : 0));
      g.add(p);
    }
    g.add(mesh(box(L, 0.07, 0.03), w, 0, 0.6, -0.03, 0, 0, 0.02));
  } else if (style === 1) {
    const w = M.lacquer('#f7f5ef', 0.5);
    const n = Math.floor(L / 0.16);
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + i * 0.16;
      g.add(mesh(box(0.08, 0.85, 0.025), w, x, 0.425, 0));
      g.add(mesh(new THREE.ConeGeometry(0.057, 0.07, 4), w, x, 0.885, 0, 0, Math.PI / 4));
    }
    for (const y of [0.25, 0.65]) g.add(mesh(box(L, 0.07, 0.03), w, 0, y, -0.025));
  } else if (style === 2) {
    const w = M.wood('#7a5230', 0.6);
    for (let i = 0; i < 5; i++) g.add(mesh(box(L, 0.14, 0.03), w, 0, 0.12 + i * 0.18, 0));
    for (let i = 0; i <= Math.floor(L / 1.5); i++) g.add(mesh(box(0.1, 1.0, 0.1), M.blackMetal(), -L / 2 + i * 1.5, 0.5, -0.05));
  } else {
    g.add(at(hedgeRow(L), 0, 0, 0));
  }
  return g;
}

// ------------------------------------------------------------ paths (strip along z, from 0 to L)

export function path(style: number, L: number, W = 1.2) {
  const g = group();
  if (style === 0) {
    const m = new THREE.MeshStandardMaterial({ map: T.dirtGround(), roughness: 1 });
    const p = mesh(box(W, 0.02, L), m, 0, 0.01, L / 2);
    p.castShadow = false;
    g.add(p);
    const rnd = mulberry32(1);
    for (let i = 0; i < 10; i++) g.add(mesh(blob(0.08, i, 0, 0.3), M.concrete('#8a8378'), (rnd() - 0.5) * W, 0.03, rnd() * L));
  } else if (style === 1) {
    const rnd = mulberry32(2);
    const st = M.stone('#c2b8a5');
    for (let z = 0.3; z < L; z += 0.55) {
      for (const sx of [-1, 1]) {
        const s = mesh(rbox(W / 2 - 0.08, 0.06, 0.45, 0.03), st, sx * (W / 4) + (rnd() - 0.5) * 0.04, 0.03, z + (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.08);
        s.castShadow = false;
        g.add(s);
      }
    }
  } else if (style === 2) {
    const m = new THREE.MeshStandardMaterial({ map: T.gravel(), roughness: 1 });
    (m.map as THREE.Texture).repeat.set(1, 1);
    const p = mesh(box(W, 0.03, L), m, 0, 0.015, L / 2);
    p.castShadow = false;
    g.add(p);
    for (const sx of [-1, 1]) g.add(mesh(box(0.06, 0.08, L), M.concrete('#c9c2b6'), sx * (W / 2 + 0.03), 0.04, L / 2));
  } else {
    const m = new THREE.MeshStandardMaterial({ map: T.brick('#b0603f', '#9a8f80'), roughness: 0.9 });
    const p = mesh(box(W, 0.04, L), m, 0, 0.02, L / 2);
    p.castShadow = false;
    const uv = p.geometry.attributes.uv;
    p.geometry = p.geometry.clone();
    const uv2 = p.geometry.attributes.uv;
    for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv.getX(i) * W, uv.getY(i) * L);
    (m.map as THREE.Texture).wrapS = (m.map as THREE.Texture).wrapT = THREE.RepeatWrapping;
    g.add(p);
    for (let i = 0; i < Math.floor(L / 1.6); i++) for (const sx of [-1, 1]) g.add(at(lampPost(1), sx * (W / 2 + 0.2), 0, 0.8 + i * 1.6, 0, 0.5));
  }
  return g;
}

// ------------------------------------------------------------ front doors (in wall plane, hinge-centered at origin, faces +z)

export function door(style: number) {
  const g = group();
  const W = 1.0, H = 2.15;
  let mat: THREE.Material;
  if (style === 0) mat = M.oldWood('#6b5038');
  else if (style === 1) mat = M.wood('#6b3e22', 0.35);
  else if (style === 2) mat = M.lacquer('#2f5f8a', 0.3);
  else mat = M.lacquer('#3a6b4f', 0.3);
  g.add(mesh(rbox(W, H, 0.06, 0.01), mat, 0, H / 2, 0));
  if (style === 0) {
    g.add(mesh(box(0.8, 0.12, 0.02), M.oldWood('#5a4030'), 0, 1.3, 0.04, 0, 0, 0.3));
    g.add(mesh(box(0.8, 0.12, 0.02), M.oldWood('#5a4030'), 0, 0.8, 0.04, 0, 0, -0.25));
  } else {
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 2; c++) g.add(mesh(rbox(0.34, r ? 0.75 : 0.65, 0.03, 0.01), mat, -0.2 + c * 0.4, r ? 1.5 : 0.5, 0.035));
    if (style >= 2) {
      g.add(mesh(rbox(0.6, 0.35, 0.02, 0.01), M.glass('#fff4dc', 0.5), 0, 1.85, 0.045));
    }
  }
  const knob = style === 0 ? M.rust() : M.brass();
  g.add(mesh(sphere(0.035, 10, 8), knob, 0.38, 1.0, 0.07));
  g.add(mesh(box(0.06, 0.18, 0.015), knob, 0.38, 1.0, 0.04));
  return g;
}

// ------------------------------------------------------------ potted plants

export function pottedPlant(kind: number) {
  const g = group();
  if (kind === 0) {
    // fiddle leaf fig
    g.add(mesh(lathe([[0, 0], [0.18, 0], [0.22, 0.4], [0.24, 0.42], [0, 0.4]], 24), M.ceramic('#e9e1d3', 0.3)));
    g.add(mesh(cyl(0.21, 0.21, 0.02, 20), M.soil(), 0, 0.39, 0));
    g.add(mesh(cyl(0.02, 0.025, 1.1, 6), M.wood('#6b4a30', 0.8), 0, 0.9, 0));
    const lm = M.leafCard('#3f7a35');
    const rnd = mulberry32(4);
    for (let i = 0; i < 16; i++) {
      const l = mesh(leafGeo(0.32, 0.22, 0.25), lm, 0, 0.75 + i * 0.05, 0);
      l.rotation.set(-0.5 - rnd() * 0.5, (i * 2.4) % (Math.PI * 2), 0, 'YXZ');
      g.add(l);
    }
  } else if (kind === 1) {
    // areca palm
    g.add(mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.3], [0.22, 0.32], [0, 0.3]], 24), M.wood('#c49a5e', 0.8, 3)));
    const lm = M.leafCard('#5a9a44');
    for (let i = 0; i < 12; i++) {
      const l = mesh(leafGeo(0.9, 0.3, 0.5), lm, 0, 0.3, 0);
      l.rotation.set(-0.3 - (i % 3) * 0.2, (i / 12) * Math.PI * 2, 0, 'YXZ');
      g.add(l);
    }
  } else if (kind === 2) {
    // cactus
    g.add(mesh(lathe([[0, 0], [0.13, 0], [0.15, 0.2], [0, 0.2]], 20), M.paint('#c46a3e', 0.8)));
    const cm = M.foliage('#5a8a4a');
    g.add(mesh(lathe([[0, 0], [0.08, 0.02], [0.09, 0.4], [0.06, 0.5], [0, 0.52]], 12), cm, 0, 0.2, 0));
    g.add(mesh(lathe([[0, 0], [0.04, 0.01], [0.045, 0.18], [0, 0.22]], 10), cm, 0.1, 0.4, 0, 0, 0, -0.5));
    g.add(mesh(sphere(0.03, 6, 4), M.paint('#e84a7a', 0.5), 0, 0.73, 0));
  } else if (kind === 3) {
    // monstera in basket
    g.add(mesh(cyl(0.22, 0.18, 0.35, 20), M.fabric('#cbb08a', 'linen', 4), 0, 0.175, 0));
    const lm = M.leaf('#2f6b35');
    const rnd = mulberry32(12);
    for (let i = 0; i < 9; i++) {
      const stem = 0.3 + rnd() * 0.4;
      const a = (i / 9) * Math.PI * 2;
      g.add(mesh(cyl(0.008, 0.01, stem, 5), lm, Math.cos(a) * 0.05, 0.35 + stem / 2, Math.sin(a) * 0.05, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3));
      const l = mesh(leafGeo(0.35, 0.32, 0.15), lm, Math.cos(a) * (0.08 + stem * 0.3), 0.35 + stem, Math.sin(a) * (0.08 + stem * 0.3));
      l.rotation.set(-0.9, -a + Math.PI / 2, 0, 'YXZ');
      g.add(l);
    }
  } else {
    // lavender planter
    g.add(mesh(rbox(0.7, 0.3, 0.3, 0.03), M.paint('#d9d2c4', 0.8), 0, 0.15, 0));
    const rnd = mulberry32(31);
    for (let i = 0; i < 30; i++) {
      const x = (rnd() - 0.5) * 0.6, z = (rnd() - 0.5) * 0.2;
      g.add(mesh(cyl(0.004, 0.004, 0.3, 4), M.leaf('#6b8a5c'), x, 0.42, z));
      g.add(mesh(cyl(0.015, 0.012, 0.08, 6), M.paint('#8a6fc0', 0.8), x, 0.6, z));
    }
  }
  return g;
}

export function birdhouse() {
  const g = group();
  g.add(mesh(cyl(0.04, 0.05, 1.6, 8), M.wood('#7a5230', 0.7), 0, 0.8, 0));
  g.add(mesh(rbox(0.3, 0.3, 0.3, 0.02), M.lacquer('#4f86b0', 0.5), 0, 1.75, 0));
  g.add(mesh(new THREE.ConeGeometry(0.28, 0.2, 4), M.paint('#c04a3a', 0.6), 0, 2.0, 0, 0, Math.PI / 4));
  g.add(mesh(cyl(0.05, 0.05, 0.02, 16), M.paint('#111'), 0, 1.8, 0.151, Math.PI / 2));
  return g;
}

export function mailbox() {
  const g = group();
  g.add(mesh(box(0.08, 1.0, 0.08), M.wood('#5a3a22', 0.6), 0, 0.5, 0));
  g.add(mesh(rbox(0.25, 0.25, 0.45, 0.1), M.lacquer('#2f5f8a', 0.4), 0, 1.1, 0));
  g.add(mesh(box(0.02, 0.15, 0.06), M.paint('#c0392b'), 0.13, 1.18, 0.1));
  return g;
}

export function debrisPile() {
  const g = group();
  const rnd = mulberry32(77);
  for (let i = 0; i < 5; i++) g.add(mesh(box(0.3 + rnd() * 0.2, 0.25 + rnd() * 0.2, 0.3 + rnd() * 0.15), M.cardboard(), (rnd() - 0.5) * 0.9, 0.15 + (i > 2 ? 0.35 : 0), (rnd() - 0.5) * 0.6, 0, rnd() * 3));
  for (let i = 0; i < 4; i++) g.add(mesh(box(1.0, 0.03, 0.1), M.oldWood('#6d5a42'), (rnd() - 0.5) * 0.5, 0.05 + i * 0.03, (rnd() - 0.5) * 0.8, 0, rnd() * 3, 0.1));
  for (let i = 0; i < 4; i++) {
    const d = mesh(sphere(0.15, 6, 4), M.dust(), (rnd() - 0.5) * 1.0, 0.02, (rnd() - 0.5) * 0.8);
    d.scale.y = 0.25;
    g.add(d);
  }
  return g;
}

export function sprinkleBoxes() {
  return debrisPile();
}

export { plane };
