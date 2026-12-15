// Living-room furniture: sofas, armchairs, tables, bookcases, lamps, fireplace, art, curtains.
import * as THREE from 'three';
import { M } from '../materials';
import { rbox, box, cyl, mesh, group, legs, cushion, lathe, tube, slab, roundedRectShape, circleShape, sphere, torus, plane, curtainGeo, at } from './common';

// ------------------------------------------------------------ sofas

export function sofaOld() {
  const fab = M.fabric('#7d6a52', 'weave');
  const torn = M.fabric('#cbb894', 'linen');
  const wood = M.oldWood('#5a4028');
  const g = group();
  g.add(mesh(rbox(2.0, 0.38, 0.85, 0.06), fab, 0, 0.32, 0));
  g.add(mesh(rbox(2.0, 0.55, 0.2, 0.06), fab, 0, 0.7, -0.34, -0.12));
  g.add(mesh(rbox(0.2, 0.42, 0.85, 0.06), fab, -0.95, 0.55, 0));
  g.add(mesh(rbox(0.2, 0.42, 0.85, 0.06), fab, 0.95, 0.55, 0));
  // sagging cushions
  const c1 = cushion(0.85, 0.14, 0.62, fab);
  c1.position.set(-0.43, 0.54, 0.06);
  c1.rotation.z = 0.06;
  g.add(c1);
  const c2 = cushion(0.85, 0.12, 0.62, fab);
  c2.position.set(0.45, 0.5, 0.06);
  c2.rotation.z = -0.1;
  g.add(c2);
  // torn patch & stuffing
  g.add(mesh(rbox(0.25, 0.02, 0.18, 0.01), torn, 0.4, 0.57, 0.1, 0, 0.4, -0.1));
  g.add(mesh(sphere(0.07, 8, 6), M.paint('#efe7d6', 1), 0.42, 0.58, 0.12));
  g.add(legs(1.9, 0.75, 0.14, wood, 0.03, 0.03));
  g.children[g.children.length - 1].rotation.z = 0.03;
  return g;
}

export function sofaModern(color = '#8d96a0', woodColor = '#9b6b43') {
  const fab = M.fabric(color, 'linen');
  const wood = M.wood(woodColor, 0.45);
  const g = group();
  g.add(mesh(rbox(2.2, 0.22, 0.92, 0.05), fab, 0, 0.27, 0));
  g.add(mesh(rbox(2.2, 0.48, 0.18, 0.07), fab, 0, 0.6, -0.37));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.16, 0.34, 0.92, 0.07), fab, sx * 1.02, 0.47, 0));
  for (let i = 0; i < 3; i++) {
    g.add(at(cushion(0.62, 0.15, 0.68, fab), -0.63 + i * 0.63, 0.45, 0.07));
    g.add(at(cushion(0.6, 0.4, 0.16, fab), -0.63 + i * 0.63, 0.7, -0.24, 0));
    (g.children[g.children.length - 1] as THREE.Mesh).rotation.x = -0.15;
  }
  // throw pillows
  g.add(at(cushion(0.36, 0.36, 0.12, M.velvet('#d9a441')), -0.75, 0.72, -0.1));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.set(-0.2, 0.3, 0.1);
  g.add(at(cushion(0.36, 0.36, 0.12, M.fabric('#f1ede4', 'knit')), 0.78, 0.72, -0.1));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.set(-0.2, -0.3, -0.1);
  // tapered wooden legs
  const lg = legs(2.0, 0.78, 0.16, wood, 0.025, 0.015, 0.05, 0.12);
  g.add(lg);
  return g;
}

export function sofaChesterfield(color = '#2f5a48') {
  const vel = M.velvet(color);
  const wood = M.wood('#4a2c18', 0.35);
  const brass = M.brass();
  const g = group();
  g.add(mesh(rbox(2.1, 0.3, 0.9, 0.08), vel, 0, 0.33, 0));
  // tufted back: rows of small pillowy bumps
  const back = mesh(rbox(2.1, 0.52, 0.22, 0.1), vel, 0, 0.72, -0.34);
  g.add(back);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 9; i++) {
      g.add(mesh(sphere(0.022, 8, 6), vel, -0.88 + i * 0.22 + (r % 2) * 0.11, 0.62 + r * 0.16, -0.22));
    }
  // rolled arms
  for (const sx of [-1, 1]) {
    g.add(mesh(rbox(0.22, 0.4, 0.9, 0.09), vel, sx * 1.0, 0.56, 0));
    const roll = mesh(cyl(0.14, 0.14, 0.9, 20), vel, sx * 1.02, 0.78, 0, Math.PI / 2, 0, 0);
    g.add(roll);
    for (let i = 0; i < 6; i++) g.add(mesh(sphere(0.012, 6, 5), brass, sx * 1.13, 0.4 + i * 0.05, 0.42));
  }
  for (let i = 0; i < 2; i++) g.add(at(cushion(0.86, 0.16, 0.66, vel), -0.44 + i * 0.88, 0.55, 0.08));
  // turned bun feet
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) g.add(mesh(lathe([[0, 0], [0.05, 0.01], [0.06, 0.06], [0.04, 0.12], [0.05, 0.18], [0, 0.18]], 14), wood, sx * 0.95, 0, sz * 0.36));
  return g;
}

export function sofaCorner(color = '#d8cbb4') {
  const fab = M.fabric(color, 'weave');
  const g = group();
  g.add(mesh(rbox(2.6, 0.4, 0.95, 0.06), fab, 0, 0.2, 0));
  g.add(mesh(rbox(0.95, 0.4, 1.0, 0.06), fab, 0.83, 0.2, 0.95));
  g.add(mesh(rbox(2.6, 0.42, 0.2, 0.08), fab, 0, 0.61, -0.38));
  g.add(mesh(rbox(0.2, 0.42, 1.95, 0.08), fab, 1.2, 0.61, 0.47));
  g.add(mesh(rbox(0.2, 0.25, 0.95, 0.08), fab, -1.2, 0.52, 0));
  for (let i = 0; i < 3; i++) g.add(at(cushion(0.7, 0.14, 0.7, fab), -0.85 + i * 0.75, 0.47, 0.08));
  g.add(at(cushion(0.72, 0.14, 0.9, fab), 0.78, 0.47, 0.95));
  const accents = ['#c46a4a', '#3f6b78', '#e4c36a'];
  for (let i = 0; i < 3; i++) {
    const p = at(cushion(0.38, 0.38, 0.12, M.fabric(accents[i], 'knit')), -0.9 + i * 0.75, 0.72, -0.18);
    p.rotation.x = -0.2;
    g.add(p);
  }
  return g;
}

export function sofaLeather() {
  const lea = M.leather('#7a4526');
  const chrome = M.chrome();
  const g = group();
  g.add(mesh(rbox(2.2, 0.22, 0.95, 0.06), lea, 0, 0.3, 0));
  g.add(mesh(rbox(2.2, 0.5, 0.2, 0.08), lea, 0, 0.62, -0.38));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.18, 0.28, 0.95, 0.08), lea, sx * 1.01, 0.52, 0));
  for (let i = 0; i < 3; i++) {
    g.add(at(cushion(0.64, 0.16, 0.72, lea), -0.66 + i * 0.66, 0.48, 0.06));
    const b = at(cushion(0.62, 0.42, 0.18, lea), -0.66 + i * 0.66, 0.74, -0.22);
    b.rotation.x = -0.12;
    g.add(b);
  }
  for (const sx of [-1, 1]) {
    g.add(mesh(box(0.04, 0.2, 0.85), chrome, sx * 0.95, 0.1, 0));
    g.add(mesh(box(0.04, 0.02, 0.85), chrome, sx * 0.95, 0.01, 0));
  }
  return g;
}

// ------------------------------------------------------------ armchairs

export function armchairWing(color = '#7d2f3a') {
  const vel = M.velvet(color);
  const wood = M.wood('#4a2c18', 0.35);
  const g = group();
  g.add(mesh(rbox(0.82, 0.22, 0.8, 0.06), vel, 0, 0.36, 0));
  g.add(at(cushion(0.62, 0.14, 0.6, vel), 0, 0.53, 0.06));
  const back = mesh(rbox(0.82, 0.8, 0.16, 0.07), vel, 0, 0.85, -0.33);
  back.rotation.x = -0.1;
  g.add(back);
  for (const sx of [-1, 1]) {
    g.add(mesh(rbox(0.12, 0.3, 0.75, 0.05), vel, sx * 0.38, 0.6, 0));
    const wing = mesh(rbox(0.1, 0.42, 0.3, 0.05), vel, sx * 0.38, 1.0, -0.2);
    wing.rotation.y = sx * 0.3;
    g.add(wing);
  }
  g.add(legs(0.72, 0.68, 0.25, wood, 0.03, 0.02, 0.05, 0.05));
  return g;
}

export function armchairRound(color = '#e2b04a') {
  const fab = M.fabric(color, 'velvet');
  const metal = M.gold();
  const g = group();
  const shell = mesh(lathe([[0, 0], [0.42, 0.0], [0.46, 0.08], [0.46, 0.3], [0.4, 0.34], [0, 0.34]], 32), fab, 0, 0.18, 0);
  g.add(shell);
  // curved back as partial cylinder
  const backGeo = new THREE.CylinderGeometry(0.46, 0.44, 0.42, 32, 1, true, Math.PI * 0.75, Math.PI * 1.5);
  const back = mesh(backGeo, fab, 0, 0.72, 0);
  (back.material as THREE.Material).side = THREE.DoubleSide;
  g.add(back);
  g.add(mesh(torus(0.45, 0.06, 10, 32, Math.PI * 1.5), fab, 0, 0.93, 0, Math.PI / 2, 0, Math.PI * 0.75));
  g.add(at(cushion(0.7, 0.1, 0.6, fab), 0, 0.55, 0.04));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(mesh(cyl(0.015, 0.01, 0.2, 8), metal, Math.cos(a) * 0.3, 0.09, Math.sin(a) * 0.3));
  }
  return g;
}

export function armchairRattan() {
  const rattan = M.wood('#c49a5e', 0.7, 3);
  const fab = M.fabric('#f1ebe0', 'linen');
  const g = group();
  g.add(mesh(lathe([[0, 0.25], [0.4, 0.25], [0.44, 0.35], [0.5, 0.8], [0.48, 0.82], [0.4, 0.36], [0, 0.32]], 32), rattan, 0, 0, 0));
  g.add(at(cushion(0.7, 0.12, 0.7, fab), 0, 0.4, 0.02));
  g.add(mesh(cyl(0.3, 0.38, 0.25, 24), rattan, 0, 0.125, 0));
  g.add(at(cushion(0.4, 0.4, 0.12, M.fabric('#d77a4f', 'knit')), 0, 0.6, -0.2));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.x = -0.25;
  // woven rings
  for (let i = 0; i < 5; i++) g.add(mesh(torus(0.42 + i * 0.018, 0.008, 6, 40), rattan, 0, 0.38 + i * 0.09, 0, Math.PI / 2));
  return g;
}

// ------------------------------------------------------------ tables

export function tableBroken() {
  const w = M.oldWood('#6d5034');
  const g = group();
  const top = mesh(box(1.0, 0.05, 0.6), w, 0, 0.32, 0, 0, 0.1, 0.12);
  g.add(top);
  g.add(mesh(box(0.05, 0.38, 0.05), w, -0.42, 0.19, -0.22));
  g.add(mesh(box(0.05, 0.38, 0.05), w, 0.42, 0.19, 0.22));
  g.add(mesh(box(0.05, 0.38, 0.05), w, 0.35, 0.025, -0.3, 0, 0.4, Math.PI / 2));
  g.add(mesh(box(0.05, 0.24, 0.05), w, -0.42, 0.12, 0.22));
  return g;
}

export function coffeeWood(color = '#8a5a34') {
  const wd = M.wood(color, 0.35);
  const g = group();
  g.add(mesh(slab(roundedRectShape(1.2, 0.65, 0.12), 0.05, 0.01, 'ct1'), wd, 0, 0.4, 0));
  g.add(mesh(rbox(1.08, 0.03, 0.55, 0.01), wd, 0, 0.15, 0));
  g.add(legs(1.12, 0.58, 0.41, wd, 0.025, 0.018, 0.06, 0.06));
  // decor: stack of books + bowl
  g.add(mesh(rbox(0.25, 0.04, 0.18, 0.005), M.paint('#204060', 0.7), -0.3, 0.475, 0.05));
  g.add(mesh(rbox(0.22, 0.035, 0.16, 0.005), M.paint('#a0453a', 0.7), -0.3, 0.513, 0.05, 0, 0.2));
  g.add(mesh(lathe([[0, 0], [0.08, 0.005], [0.12, 0.05], [0.125, 0.06], [0, 0.03]], 24), M.ceramic('#e9e1d2'), 0.3, 0.455, -0.05));
  for (let i = 0; i < 3; i++) g.add(mesh(sphere(0.035, 10, 8), M.paint(['#d9a33a', '#c0392b', '#e67e22'][i], 0.4), 0.28 + (i - 1) * 0.04, 0.5, -0.05 + (i % 2) * 0.03));
  return g;
}

export function coffeeMarble() {
  const mar = M.marble('#f3f0ea', '#8b8378');
  const gold = M.gold();
  const g = group();
  g.add(mesh(slab(circleShape(0.48), 0.04, 0.008, 'ctm'), mar, 0, 0.42, 0));
  g.add(mesh(torus(0.4, 0.012, 8, 40), gold, 0, 0.12, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = mesh(cyl(0.012, 0.012, 0.44, 8), gold, Math.cos(a) * 0.34, 0.21, Math.sin(a) * 0.34);
    leg.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15);
    g.add(leg);
  }
  g.add(mesh(lathe([[0, 0], [0.05, 0], [0.06, 0.05], [0.03, 0.18], [0.04, 0.22], [0, 0.22]], 20), M.ceramic('#3c6a73', 0.2), 0.1, 0.46, -0.1));
  g.add(mesh(sphere(0.05, 8, 6), M.foliage('#5f8f4a'), 0.1, 0.72, -0.1));
  return g;
}

export function coffeeGlass() {
  const glass = M.glass('#dfefff', 0.35);
  const chrome = M.chrome();
  const g = group();
  g.add(mesh(rbox(1.2, 0.025, 0.65, 0.01), glass, 0, 0.42, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(tube([[sx * 0.55, 0, -0.28], [sx * 0.55, 0.4, -0.28], [sx * 0.55, 0.4, 0.28], [sx * 0.55, 0, 0.28]], 0.015, 30, 8), chrome, 0, 0, 0));
  }
  g.add(mesh(rbox(1.0, 0.02, 0.5, 0.008), M.wood('#3d2a1c', 0.4), 0, 0.12, 0));
  return g;
}

// ------------------------------------------------------------ rugs

export function rug(style: number, c1: string, c2: string, c3: string, w = 2.4, d = 1.6, round = false) {
  const mat = M.rug(style, c1, c2, c3);
  const g = group();
  const geo = round ? new THREE.CylinderGeometry(w / 2, w / 2, 0.015, 48) : rbox(w, 0.015, d, 0.006, 1);
  const r = mesh(geo, mat, 0, 0.008, 0);
  r.castShadow = false;
  if (round) {
    // remap cylinder top UVs to planar
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getZ(i) / w + 0.5);
  } else {
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getZ(i) / d + 0.5);
  }
  g.add(r);
  if (!round) {
    const fr = M.paint('#efe6d4', 1);
    for (const sz of [-1, 1])
      for (let i = 0; i < 24; i++) {
        const f = mesh(box(0.012, 0.004, 0.07), fr, -w / 2 + 0.05 + (i * (w - 0.1)) / 23, 0.004, sz * (d / 2 + 0.035));
        f.castShadow = false;
        g.add(f);
      }
  }
  return g;
}

// ------------------------------------------------------------ bookcases

function booksRow(width: number, seed: number, y: number, z: number, depth = 0.22) {
  const g = group();
  const mat = M.books(seed);
  const b = mesh(box(width, 0.26, depth), [M.paint('#efe6d0', 1), M.paint('#efe6d0', 1), M.paint('#efe6d0', 1), M.paint('#efe6d0', 1), mat, M.paint('#3a2a1a', 1)], 0, y + 0.13, z);
  g.add(b);
  return g;
}

export function bookcaseOld() {
  const w = M.oldWood('#5f4630');
  const g = group();
  g.add(mesh(box(1.1, 1.6, 0.05), w, 0, 0.8, -0.15));
  for (const sx of [-1, 1]) g.add(mesh(box(0.05, 1.6, 0.34), w, sx * 0.53, 0.8, 0));
  for (let i = 0; i < 4; i++) {
    const s = mesh(box(1.05, 0.04, 0.32), w, 0, 0.05 + i * 0.5, 0, 0, 0, i === 2 ? 0.08 : 0);
    g.add(s);
  }
  const bk = booksRow(0.4, 3, 0.07, 0);
  bk.position.x = -0.25;
  bk.rotation.z = 0.15;
  g.add(bk);
  g.add(mesh(box(0.3, 0.24, 0.25), M.cardboard(), 0.25, 0.64, 0));
  // cobweb
  const web = mesh(plane(0.4, 0.4), M.web(), -0.38, 1.38, 0.02, 0, 0, 0.6);
  g.add(web);
  return g;
}

export function bookcaseClassic(color = '#5a3520') {
  const wd = M.wood(color, 0.35);
  const brass = M.brass();
  const g = group();
  const W = 1.4, H = 2.2, D = 0.4;
  g.add(mesh(box(W, H, 0.03), wd, 0, H / 2, -D / 2 + 0.015));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.06, H, D, 0.01), wd, sx * (W / 2 - 0.03), H / 2, 0));
  g.add(mesh(rbox(W + 0.1, 0.08, D + 0.06, 0.02), wd, 0, H + 0.04, 0.02));
  g.add(mesh(rbox(W + 0.04, 0.12, D + 0.02, 0.01), wd, 0, 0.06, 0.01));
  // cabinet doors bottom
  for (const sx of [-1, 1]) {
    g.add(mesh(rbox(W / 2 - 0.06, 0.6, 0.03, 0.01), wd, sx * (W / 4 - 0.01), 0.45, D / 2 - 0.01));
    g.add(mesh(rbox(W / 2 - 0.2, 0.45, 0.02, 0.01), wd, sx * (W / 4 - 0.01), 0.45, D / 2 + 0.01));
    g.add(mesh(sphere(0.018, 8, 6), brass, sx * 0.06, 0.5, D / 2 + 0.03));
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.78 + i * 0.36;
    g.add(mesh(box(W - 0.1, 0.03, D - 0.04), wd, 0, y, 0));
    const br = booksRow(W - 0.16 - (i % 2) * 0.3, 10 + i, y + 0.015, 0.0, 0.26);
    br.position.x = (i % 2) * 0.15;
    g.add(br);
    if (i % 2) g.add(mesh(lathe([[0, 0], [0.05, 0], [0.07, 0.08], [0.03, 0.2], [0.04, 0.24], [0, 0.24]], 16), M.ceramic('#2c5d8f', 0.15), -W / 2 + 0.18, y + 0.015, 0));
  }
  return g;
}

export function bookcaseModern() {
  const wd = M.wood('#c9a06b', 0.45);
  const blk = M.blackMetal();
  const g = group();
  const W = 1.6, H = 2.0, D = 0.35;
  for (const sx of [-1, 1]) g.add(mesh(box(0.03, H, 0.03), blk, sx * (W / 2), H / 2, D / 2 - 0.02));
  for (const sx of [-1, 1]) g.add(mesh(box(0.03, H, 0.03), blk, sx * (W / 2), H / 2, -D / 2 + 0.02));
  for (let i = 0; i < 5; i++) {
    const y = 0.1 + i * 0.45;
    g.add(mesh(rbox(W + 0.04, 0.04, D, 0.01), wd, 0, y, 0));
    if (i < 4) {
      const br = booksRow(0.5 + (i % 3) * 0.15, 20 + i, y + 0.02, 0, 0.24);
      br.position.x = i % 2 ? 0.4 : -0.4;
      g.add(br);
      const decoX = i % 2 ? -0.4 : 0.45;
      if (i % 3 === 0) g.add(mesh(sphere(0.09, 16, 12), M.ceramic('#e8ddcb'), decoX, y + 0.11, 0));
      else if (i % 3 === 1) {
        g.add(mesh(lathe([[0, 0], [0.07, 0], [0.08, 0.12], [0, 0.12]], 16), M.ceramic('#b85c38'), decoX, y + 0.02, 0));
        g.add(mesh(sphere(0.09, 8, 6), M.foliage('#4d8a3d'), decoX, y + 0.2, 0));
      } else g.add(mesh(rbox(0.22, 0.28, 0.03, 0.01), M.painting(i + 3), decoX, y + 0.16, -0.1));
    }
  }
  return g;
}

export function vitrine() {
  const wd = M.wood('#3e2414', 0.3);
  const glass = M.glass('#e8f4ff', 0.2);
  const silver = M.chrome();
  const g = group();
  const W = 1.3, H = 2.0, D = 0.45;
  g.add(mesh(rbox(W, 0.7, D, 0.02), wd, 0, 0.35, 0));
  g.add(mesh(box(W - 0.04, 1.2, 0.03), wd, 0, 1.3, -D / 2 + 0.02));
  for (const sx of [-1, 1]) g.add(mesh(box(0.05, 1.2, D), wd, sx * (W / 2 - 0.025), 1.3, 0));
  g.add(mesh(rbox(W + 0.06, 0.08, D + 0.04, 0.02), wd, 0, 1.94, 0));
  g.add(mesh(box(W - 0.1, 1.15, 0.01), glass, 0, 1.3, D / 2 - 0.01));
  for (let i = 0; i < 3; i++) g.add(mesh(box(W - 0.1, 0.02, D - 0.06), glass, 0, 0.95 + i * 0.36, 0));
  // silver items: cups, candlesticks, plates
  for (let i = 0; i < 3; i++) {
    const y = 0.96 + i * 0.36;
    for (let k = 0; k < 3; k++) {
      const x = -0.4 + k * 0.4;
      if ((i + k) % 3 === 0) g.add(mesh(lathe([[0, 0], [0.04, 0], [0.012, 0.02], [0.01, 0.08], [0.035, 0.1], [0.04, 0.17], [0, 0.15]], 16), silver, x, y, 0));
      else if ((i + k) % 3 === 1) {
        g.add(mesh(lathe([[0, 0], [0.035, 0], [0.01, 0.03], [0.008, 0.2], [0.025, 0.22], [0.015, 0.24], [0, 0.24]], 14), silver, x - 0.05, y, 0));
        g.add(mesh(lathe([[0, 0], [0.035, 0], [0.01, 0.03], [0.008, 0.2], [0.025, 0.22], [0.015, 0.24], [0, 0.24]], 14), silver, x + 0.05, y, 0));
      } else g.add(mesh(cyl(0.12, 0.08, 0.02, 24), silver, x, y + 0.13, -0.12, Math.PI / 2 - 0.25));
    }
  }
  for (const sx of [-1, 1]) g.add(mesh(sphere(0.018, 8, 6), M.brass(), sx * 0.08, 0.5, D / 2 + 0.01));
  g.add(mesh(box(0.01, 0.55, 0.005), M.paint('#2a160a'), 0, 0.35, D / 2 + 0.001));
  return g;
}

// ------------------------------------------------------------ lamps

function bulbLight(g: THREE.Group, x: number, y: number, z: number, color = '#ffd9a0', intensity = 1.2, dist = 4) {
  const l = new THREE.PointLight(color, intensity, dist, 2);
  l.position.set(x, y, z);
  l.userData.lampLight = true;
  g.add(l);
}

export function lampArc() {
  const metal = M.gold();
  const g = group();
  g.add(mesh(cyl(0.16, 0.18, 0.05, 32), M.marble('#2a2a2a', '#777'), 0, 0.025, 0));
  g.add(mesh(tube([[0, 0.05, 0], [0, 1.2, 0], [0.2, 1.8, 0], [0.7, 2.0, 0], [1.1, 1.85, 0]], 0.015, 48, 8), metal));
  const shade = mesh(lathe([[0.03, 0], [0.22, -0.18], [0.23, -0.2], [0.03, 0.01]], 32), M.lampShade('#f4ecd8'), 1.1, 1.86, 0);
  g.add(shade);
  g.add(mesh(sphere(0.05, 12, 8), M.emissive('#fff2d0', 3), 1.1, 1.72, 0));
  bulbLight(g, 1.1, 1.65, 0);
  return g;
}

export function lampTripod() {
  const wd = M.wood('#6b4428', 0.4);
  const g = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = mesh(cyl(0.015, 0.012, 1.45, 8), wd, Math.cos(a) * 0.17, 0.7, Math.sin(a) * 0.17);
    leg.rotation.set(Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2);
    g.add(leg);
  }
  g.add(mesh(lathe([[0.16, 0], [0.24, -0.34], [0.25, -0.35], [0.17, 0.01]], 32), M.lampShade('#f0e4cc'), 0, 1.72, 0));
  g.add(mesh(sphere(0.05, 12, 8), M.emissive('#fff2d0', 3), 0, 1.5, 0));
  bulbLight(g, 0, 1.45, 0);
  return g;
}

export function lampClassic() {
  const brass = M.brass();
  const g = group();
  g.add(mesh(lathe([[0, 0], [0.18, 0], [0.18, 0.03], [0.06, 0.08], [0.03, 0.1], [0.02, 1.4], [0.04, 1.42], [0, 1.42]], 24), brass));
  g.add(mesh(lathe([[0.12, 0], [0.26, -0.32], [0.27, -0.33], [0.13, 0.01]], 6), M.lampShade('#e9cf9a'), 0, 1.72, 0));
  g.add(mesh(sphere(0.05, 12, 8), M.emissive('#fff2d0', 3), 0, 1.5, 0));
  bulbLight(g, 0, 1.45, 0);
  return g;
}

export function tableLamp(shadeColor = '#f1e6d2', baseColor = '#2f6f7a') {
  const g = group();
  g.add(mesh(lathe([[0, 0], [0.08, 0], [0.11, 0.08], [0.1, 0.18], [0.04, 0.26], [0.015, 0.3], [0, 0.3]], 24), M.ceramic(baseColor, 0.2)));
  g.add(mesh(lathe([[0.08, 0], [0.14, -0.2], [0.145, -0.21], [0.085, 0.01]], 28), M.lampShade(shadeColor), 0, 0.5, 0));
  g.add(mesh(sphere(0.03, 10, 8), M.emissive('#fff2d0', 3), 0, 0.36, 0));
  bulbLight(g, 0, 0.38, 0, '#ffd9a0', 0.6, 3);
  return g;
}

// ------------------------------------------------------------ fireplace (wall mounted, back at z=0)

export function fireplaceOld() {
  const g = group();
  const brick = M.oldWood('#6a5a48');
  g.add(mesh(box(1.5, 1.1, 0.4), M.concrete('#8b8070'), 0, 0.55, 0.2));
  g.add(mesh(box(0.8, 0.65, 0.3), M.paint('#1a1512', 1), 0, 0.4, 0.26));
  g.add(mesh(box(1.7, 0.08, 0.5), brick, 0, 1.12, 0.22, 0, 0, 0.03));
  for (let i = 0; i < 5; i++) g.add(mesh(sphere(0.06, 6, 4), M.dust(), -0.2 + i * 0.1, 0.12, 0.35));
  return g;
}

function fire(g: THREE.Group, y: number, z: number) {
  const logs = M.wood('#5b3a22', 0.9);
  g.add(mesh(cyl(0.05, 0.05, 0.5, 10), logs, 0, y + 0.05, z, 0, 0.3, Math.PI / 2));
  g.add(mesh(cyl(0.05, 0.05, 0.5, 10), logs, 0, y + 0.05, z + 0.08, 0, -0.3, Math.PI / 2));
  const flame = M.emissive('#ff9a3c', 4);
  for (let i = 0; i < 3; i++) {
    const f = mesh(new THREE.ConeGeometry(0.07 - i * 0.01, 0.3 - i * 0.05, 10), flame, -0.1 + i * 0.1, y + 0.22, z + 0.04);
    f.castShadow = false;
    f.userData.flicker = 1 + i;
    g.add(f);
  }
  const l = new THREE.PointLight('#ff8a3c', 2.2, 5, 2);
  l.position.set(0, y + 0.4, z + 0.3);
  l.userData.flickerLight = true;
  g.add(l);
}

export function fireplaceStone() {
  const g = group();
  const stone = M.marble('#e9e2d6', '#a89b88', 0.6);
  g.add(mesh(box(1.7, 1.2, 0.42), stone, 0, 0.6, 0.21));
  g.add(mesh(rbox(1.9, 0.08, 0.55, 0.02), stone, 0, 1.24, 0.24));
  g.add(mesh(box(0.85, 0.75, 0.32), M.paint('#141010', 1), 0, 0.45, 0.28));
  g.add(mesh(rbox(1.9, 0.06, 0.6, 0.02), stone, 0, 0.03, 0.3));
  fire(g, 0.08, 0.28);
  // mantle decor: clock & candlesticks
  g.add(mesh(rbox(0.25, 0.3, 0.1, 0.03), M.wood('#4a2c18'), 0, 1.43, 0.2));
  g.add(mesh(cyl(0.08, 0.08, 0.01, 24), M.ceramic('#f7f3ea'), 0, 1.46, 0.255, Math.PI / 2));
  for (const sx of [-1, 1]) g.add(mesh(lathe([[0, 0], [0.04, 0], [0.012, 0.03], [0.01, 0.22], [0.03, 0.24], [0, 0.24]], 14), M.brass(), sx * 0.6, 1.28, 0.2));
  return g;
}

export function fireplaceModern() {
  const g = group();
  const conc = M.concrete('#56565a');
  g.add(mesh(box(2.0, 1.0, 0.35), conc, 0, 0.5, 0.175));
  g.add(mesh(box(1.4, 0.35, 0.2), M.paint('#0b0b0d', 1), 0, 0.45, 0.28));
  g.add(mesh(box(1.4, 0.36, 0.01), M.glass('#ffffff', 0.12), 0, 0.45, 0.36));
  const flame = M.emissive('#ffb347', 4);
  for (let i = 0; i < 9; i++) {
    const f = mesh(new THREE.ConeGeometry(0.04, 0.16 + (i % 3) * 0.05, 8), flame, -0.6 + i * 0.15, 0.38, 0.3);
    f.castShadow = false;
    f.userData.flicker = i;
    g.add(f);
  }
  const l = new THREE.PointLight('#ff9a4c', 2, 5, 2);
  l.position.set(0, 0.6, 0.6);
  l.userData.flickerLight = true;
  g.add(l);
  g.add(mesh(rbox(2.1, 0.05, 0.4, 0.01), M.wood('#7a5432', 0.4), 0, 1.02, 0.2));
  return g;
}

// ------------------------------------------------------------ wall art (back at z=0)

export function frameArt(seed: number, w = 0.9, h = 0.65, frame: 'gold' | 'black' | 'wood' = 'gold') {
  const g = group();
  const fm = frame === 'gold' ? M.gold() : frame === 'black' ? M.blackMetal() : M.wood('#6b4428', 0.4);
  const t = frame === 'gold' ? 0.07 : 0.03;
  g.add(mesh(rbox(w + t * 2, h + t * 2, 0.05, 0.01), fm, 0, 0, 0.025));
  g.add(mesh(box(w + 0.02, h + 0.02, 0.01), M.paint('#f4efe4', 0.9), 0, 0, 0.051));
  const pic = mesh(plane(w - 0.06, h - 0.06), M.painting(seed), 0, 0, 0.058);
  g.add(pic);
  return g;
}

export function artGallery(kind: number) {
  const g = group();
  if (kind === 0) g.add(at(frameArt(1, 1.1, 0.75, 'gold'), 0, 1.6, 0));
  else if (kind === 1) {
    for (let i = 0; i < 3; i++) g.add(at(frameArt(2 + i, 0.45, 0.6, 'black'), -0.55 + i * 0.55, 1.6, 0));
  } else {
    g.add(at(frameArt(6, 0.7, 0.5, 'wood'), -0.4, 1.75, 0));
    g.add(at(frameArt(7, 0.4, 0.4, 'wood'), 0.35, 1.8, 0));
    g.add(at(frameArt(8, 0.5, 0.35, 'wood'), 0.0, 1.3, 0));
  }
  return g;
}

// ------------------------------------------------------------ curtains (window centred at origin, back at z=0)

export function curtains(color: string, kind: 'velvet' | 'linen' | 'sheer', width = 1.9) {
  const g = group();
  const mat = kind === 'velvet' ? M.velvet(color) : kind === 'linen' ? M.fabric(color, 'linen', 1) : new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.9 });
  if (kind !== 'velvet') (mat as THREE.Material).side = THREE.DoubleSide;
  else (mat as THREE.Material).side = THREE.DoubleSide;
  const rod = M.brass();
  g.add(mesh(cyl(0.012, 0.012, width + 0.4, 10), rod, 0, 2.45, 0.1, 0, 0, Math.PI / 2));
  for (const sx of [-1, 1]) g.add(mesh(sphere(0.03, 10, 8), rod, sx * (width / 2 + 0.2), 2.45, 0.1));
  const panelW = kind === 'sheer' ? width / 2 + 0.1 : width * 0.32;
  for (const sx of [-1, 1]) {
    const c = mesh(curtainGeo(panelW, 2.3, kind === 'sheer' ? 5 : 4, kind === 'velvet' ? 0.05 : 0.035), mat, sx * (width / 2 - panelW / 2 + 0.18), 2.43, 0.1);
    c.castShadow = kind !== 'sheer';
    g.add(c);
    if (kind !== 'sheer') g.add(mesh(torus(0.06, 0.012, 6, 16), M.brass(), sx * (width / 2 - 0.05), 1.2, 0.15, 0, 0, 0));
  }
  return g;
}

export function blinds() {
  const g = group();
  const mat = M.wood('#d8c09a', 0.6);
  for (let i = 0; i < 22; i++) g.add(mesh(box(1.6, 0.005, 0.05), mat, 0, 2.2 - i * 0.055, 0.12, 0.6));
  g.add(mesh(box(1.65, 0.05, 0.08), mat, 0, 2.25, 0.12));
  return g;
}

// ------------------------------------------------------------ grandfather clock

export function grandfatherClock() {
  const wd = M.wood('#4a2a16', 0.3);
  const brass = M.brass();
  const g = group();
  g.add(mesh(rbox(0.5, 0.35, 0.32, 0.02), wd, 0, 0.175, 0));
  g.add(mesh(rbox(0.4, 1.1, 0.26, 0.02), wd, 0, 0.9, 0));
  g.add(mesh(box(0.22, 0.8, 0.01), M.glass('#fff2d8', 0.25), 0, 0.9, 0.135));
  g.add(mesh(cyl(0.006, 0.006, 0.55, 6), brass, 0, 1.0, 0.1));
  g.add(mesh(cyl(0.06, 0.06, 0.012, 20), brass, 0, 0.7, 0.1, Math.PI / 2));
  g.add(mesh(rbox(0.52, 0.5, 0.32, 0.03), wd, 0, 1.7, 0));
  g.add(mesh(cyl(0.18, 0.18, 0.02, 32), M.ceramic('#f7f1e3'), 0, 1.7, 0.16, Math.PI / 2));
  g.add(mesh(torus(0.18, 0.015, 8, 32), brass, 0, 1.7, 0.17));
  g.add(mesh(box(0.01, 0.12, 0.005), M.paint('#111'), 0, 1.74, 0.175));
  g.add(mesh(box(0.08, 0.01, 0.005), M.paint('#111'), 0.03, 1.7, 0.175));
  g.add(mesh(lathe([[0, 0], [0.28, 0], [0.2, 0.08], [0.05, 0.16], [0, 0.16]], 4), wd, 0, 1.95, 0, 0, Math.PI / 4));
  return g;
}
