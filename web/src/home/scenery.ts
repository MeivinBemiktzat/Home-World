// Landscape around the house, per biome: trees (round, cypress, pine, palm, olive), rocks,
// distant hills or dunes, fields and the sea. Everything is merged into a few meshes for speed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M } from './materials';
import { mulberry32 } from '../core/util';
import { blob } from './models/common';
import type { BiomeId } from '../data/houses';

type Tree = 'round' | 'cypress' | 'pine' | 'palm' | 'olive' | 'shrub' | 'rock' | 'basalt';

interface BiomeLook {
  trees: [Tree, number][]; // weighted
  count: number;
  foliage: [string, string];
  hills: string;
  hillHeight: number;
  sea?: boolean;
  fields?: boolean;
}

const LOOKS: Record<BiomeId, BiomeLook> = {
  hills: { trees: [['round', 5], ['cypress', 4], ['shrub', 1]], count: 70, foliage: ['#4f7f45', '#6b9a4c'], hills: '#6f9a5e', hillHeight: 1 },
  galilee: { trees: [['cypress', 5], ['round', 3], ['olive', 2], ['rock', 1]], count: 80, foliage: ['#3f7340', '#5d8f48'], hills: '#5d8a50', hillHeight: 1.6 },
  jerusalem: { trees: [['olive', 6], ['cypress', 3], ['rock', 3]], count: 70, foliage: ['#7f9470', '#93a57e'], hills: '#a69a76', hillHeight: 1.3 },
  desert: { trees: [['palm', 5], ['shrub', 2], ['rock', 3]], count: 40, foliage: ['#5f8a3a', '#7d9c48'], hills: '#d8b67a', hillHeight: 1.2 },
  coast: { trees: [['palm', 6], ['shrub', 2], ['round', 1]], count: 45, foliage: ['#4f8a46', '#6aa052'], hills: '#9cb47a', hillHeight: 0.6, sea: true },
  forest: { trees: [['pine', 8], ['round', 2]], count: 120, foliage: ['#2f5e38', '#3f7044'], hills: '#45704a', hillHeight: 1.4 },
  golan: { trees: [['round', 3], ['basalt', 4], ['shrub', 2]], count: 55, foliage: ['#5b7f3c', '#7d9a46'], hills: '#b4a464', hillHeight: 1.1 },
  valley: { trees: [['round', 6], ['cypress', 2], ['shrub', 1]], count: 60, foliage: ['#4e8a3e', '#73a24c'], hills: '#7fa35f', hillHeight: 0.7, fields: true },
};

function pick(r: () => number, list: [Tree, number][]): Tree {
  const tot = list.reduce((a, b) => a + b[1], 0);
  let x = r() * tot;
  for (const [t, w] of list) {
    x -= w;
    if (x <= 0) return t;
  }
  return list[0][0];
}

export function buildScenery(biome: BiomeId, seed: number, groundY: number): THREE.Group {
  const look = LOOKS[biome] || LOOKS.hills;
  const out = new THREE.Group();
  const rnd = mulberry32(seed);
  const leaves1: THREE.BufferGeometry[] = [];
  const leaves2: THREE.BufferGeometry[] = [];
  const trunks: THREE.BufferGeometry[] = [];
  const palmTrunks: THREE.BufferGeometry[] = [];
  const rocks: THREE.BufferGeometry[] = [];
  const darkRocks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < look.count; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 20 + rnd() * 26;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (Math.abs(x) < 13 && z > -10 && z < 16) continue;
    if (look.sea && z < -24) continue;
    const s = 0.8 + rnd() * 1.4;
    const kind = pick(rnd, look.trees);
    const leaves = rnd() < 0.5 ? leaves1 : leaves2;
    const trunk = (h: number, w = 1) => {
      const tg = new THREE.CylinderGeometry(0.1 * s * w, 0.16 * s * w, h, 6);
      tg.translate(x, groundY + h / 2, z);
      trunks.push(tg);
    };
    if (kind === 'cypress') {
      const g = blob(1, i % 7, 2, 0.12).clone();
      g.scale(s * 0.55, s * 2.4, s * 0.55);
      g.translate(x, groundY + s * 2.2, z);
      leaves.push(g);
      trunk(s * 1.2);
    } else if (kind === 'round' || kind === 'olive') {
      const ol = kind === 'olive';
      for (let k = 0; k < 3; k++) {
        const g = blob(1, (i + k) % 7, 2, ol ? 0.28 : 0.2).clone();
        const ks = s * (k === 0 ? 1 : 0.72) * (ol ? 0.85 : 1);
        g.scale(ks, ks * (ol ? 0.7 : 0.9), ks);
        const ang = k * 2.1 + i;
        g.translate(x + (k ? Math.cos(ang) * s * 0.6 : 0), groundY + s * (ol ? 1.0 : k ? 1.15 : 1.5), z + (k ? Math.sin(ang) * s * 0.6 : 0));
        leaves.push(g);
      }
      trunk(s * (ol ? 0.9 : 1.2), ol ? 1.4 : 1);
    } else if (kind === 'pine') {
      const hgt = s * 3.2;
      for (let k = 0; k < 3; k++) {
        const c = new THREE.ConeGeometry(s * (1.15 - k * 0.3), hgt * 0.45, 8);
        c.translate(x, groundY + s * 0.8 + k * hgt * 0.24 + hgt * 0.22, z);
        leaves.push(c);
      }
      trunk(s * 1.0);
    } else if (kind === 'palm') {
      const hgt = s * 3.4;
      const lean = (rnd() - 0.5) * 0.5;
      const tg = new THREE.CylinderGeometry(0.1 * s, 0.17 * s, hgt, 7, 4);
      tg.translate(0, hgt / 2, 0);
      tg.rotateZ(lean * 0.5);
      tg.translate(x, groundY, z);
      palmTrunks.push(tg);
      const topX = x - Math.sin(lean * 0.5) * hgt, topY = groundY + Math.cos(lean * 0.5) * hgt;
      for (let k = 0; k < 7; k++) {
        const fr = blob(1, (i + k) % 7, 1, 0.1).clone();
        fr.scale(s * 1.15, s * 0.12, s * 0.32);
        fr.translate(s * 0.95, -s * 0.25, 0);
        fr.rotateZ(-0.35);
        fr.rotateY((k / 7) * Math.PI * 2 + i);
        fr.translate(topX, topY, z);
        leaves.push(fr);
      }
    } else if (kind === 'shrub') {
      const g = blob(1, i % 7, 1, 0.25).clone();
      g.scale(s * 0.8, s * 0.5, s * 0.8);
      g.translate(x, groundY + s * 0.3, z);
      leaves.push(g);
    } else {
      const g = blob(1, i % 7, 1, 0.3).clone();
      g.scale(s * 0.9, s * 0.55, s * 0.75);
      g.translate(x, groundY + s * 0.15, z);
      (kind === 'basalt' ? darkRocks : rocks).push(g);
    }
  }
  const add = (geos: THREE.BufferGeometry[], mat: THREE.Material, shadow = false) => {
    if (!geos.length) return;
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = shadow;
    out.add(m);
  };
  add(leaves1, M.foliage(look.foliage[0]));
  add(leaves2, M.foliage(look.foliage[1]));
  add(trunks, M.wood('#5f4128', 0.9));
  add(palmTrunks, M.wood('#8a6a48', 0.95));
  add(rocks, M.stone(biome === 'desert' ? '#c49b6a' : '#b3ab9b'));
  add(darkRocks, M.stone('#4a4846'));

  // distant hills / dunes
  const hillGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.2;
    const hx = Math.cos(a) * 62, hz = Math.sin(a) * 62;
    if (look.sea && hz < -30) continue;
    const g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(14 + rnd() * 10, (4 + rnd() * 5) * look.hillHeight, 10 + rnd() * 6);
    g.rotateY(-a);
    g.translate(hx, groundY - 0.5, hz);
    hillGeos.push(g);
  }
  out.add(new THREE.Mesh(mergeGeometries(hillGeos), new THREE.MeshStandardMaterial({ color: look.hills, roughness: 1 })));

  if (look.sea) {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 120), new THREE.MeshStandardMaterial({ color: '#2f86b8', roughness: 0.15, metalness: 0.1 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, groundY - 0.35, -86);
    out.add(sea);
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(260, 10), new THREE.MeshStandardMaterial({ color: '#ead6a6', roughness: 1 }));
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(0, groundY - 0.2, -27);
    out.add(beach);
  }
  if (look.fields) {
    const cols = ['#c9b35a', '#8fae4f', '#b5c66a', '#a7924b', '#6f9a4a'];
    const geos: THREE.BufferGeometry[][] = cols.map(() => []);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = 30 + rnd() * 20;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (Math.abs(x) < 16 && z > -14 && z < 18) continue;
      const g = new THREE.PlaneGeometry(6 + rnd() * 6, 4 + rnd() * 5);
      g.rotateX(-Math.PI / 2);
      g.rotateY(rnd() * Math.PI);
      g.translate(x, groundY + 0.03 + i * 0.002, z);
      geos[i % cols.length].push(g);
    }
    geos.forEach((list, i) => list.length && out.add(new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 1 }))));
  }
  return out;
}
