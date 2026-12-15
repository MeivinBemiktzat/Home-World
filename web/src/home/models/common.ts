import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Geometry helpers shared by all model builders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const geoCache = new Map<string, THREE.BufferGeometry>();
function gcache<G extends THREE.BufferGeometry>(key: string, make: () => G): G {
  let g = geoCache.get(key) as G | undefined;
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

export function rbox(w: number, h: number, d: number, r = 0.03, seg = 3) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return gcache(`rb:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${r.toFixed(3)}:${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.max(r, 0.001)));
}

export function box(w: number, h: number, d: number) {
  return gcache(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
}

export function cyl(rt: number, rb: number, h: number, seg = 20) {
  return gcache(`c:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
}

export function sphere(r: number, ws = 20, hs = 14) {
  return gcache(`s:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
}

export function torus(r: number, t: number, rs = 10, ts = 28, arc = Math.PI * 2) {
  return gcache(`t:${r}:${t}:${rs}:${ts}:${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
}

/** Lathe from [radius, height] profile points. */
export function lathe(points: [number, number][], seg = 28) {
  return gcache(`l:${JSON.stringify(points)}:${seg}`, () => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg));
}

/** Smooth tube following points. */
export function tube(points: [number, number, number][], r: number, seg = 24, rad = 8) {
  return gcache(`tu:${JSON.stringify(points)}:${r}:${seg}`, () => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, seg, r, rad, false);
  });
}

/** Extruded 2D shape (x,y) with bevel, thickness along +y after rotation (lies flat). */
export function slab(shape: THREE.Shape, depth: number, bevel = 0.01, key = '') {
  return gcache(`sl:${key}:${depth}:${bevel}`, () => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

export function roundedRectShape(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function circleShape(r: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  return s;
}

export function ellipseShape(rx: number, ry: number) {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
  return s;
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  children.forEach((c) => g.add(c));
  return g;
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0, s = 1): T {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  if (s !== 1) o.scale.setScalar(s);
  return o;
}

/** Four tapered legs at the corners of a w x d footprint. */
export function legs(w: number, d: number, h: number, mat: THREE.Material, rTop = 0.025, rBot = 0.018, inset = 0.06, splay = 0) {
  const g = new THREE.Group();
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = mesh(cyl(rTop, rBot, h, 10), mat, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset));
      leg.rotation.z = -sx * splay;
      leg.rotation.x = sz * splay;
      g.add(leg);
    }
  return g;
}

/** Puffy cushion: rounded box with generous radius. */
export function cushion(w: number, h: number, d: number, mat: THREE.Material) {
  return mesh(rbox(w, h, d, Math.min(h * 0.45, 0.08), 4), mat);
}

/** Simple quad (plane) facing +z. */
export function plane(w: number, h: number) {
  return gcache(`p:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
}

/** Displaced icosphere blob for foliage. */
export function blob(r: number, seed = 1, detail = 2, amp = 0.18) {
  return gcache(`blob:${r}:${seed}:${detail}:${amp}`, () => {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(r, detail);
    // weld vertices so the deformed blob gets smooth (not faceted) normals
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g = mergeVertices(g);
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = Math.sin(v.x * 7.1 + seed) * Math.cos(v.y * 6.3 + seed * 2) * Math.sin(v.z * 5.7 + seed * 3);
      v.multiplyScalar(1 + n * amp);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    const uv: number[] = [];
    for (let i = 0; i < pos.count; i++) uv.push(pos.getX(i) / r * 0.5 + 0.5, pos.getY(i) / r * 0.5 + 0.5 + pos.getZ(i) / r * 0.25);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  });
}

/** Wavy curtain panel hanging down from y=0 to y=-h. */
export function curtainGeo(w: number, h: number, folds = 6, depth = 0.05) {
  return gcache(`curt:${w}:${h}:${folds}:${depth}`, () => {
    const g = new THREE.PlaneGeometry(w, h, folds * 8, 6);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const t = (y + h / 2) / h;
      pos.setZ(i, Math.sin((x / w) * folds * Math.PI * 2) * depth * (0.7 + (1 - t) * 0.5));
      pos.setY(i, y - h / 2);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** Leaf: a bent, pointed plane. */
export function leafGeo(len: number, wid: number, bend = 0.2) {
  return gcache(`leaf:${len}:${wid}:${bend}`, () => {
    const g = new THREE.PlaneGeometry(wid, len, 4, 8);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const t = (y + len / 2) / len;
      const taper = Math.sin(t * Math.PI) * 0.9 + 0.1;
      pos.setX(i, x * taper);
      pos.setZ(i, -Math.pow(t, 2) * bend * len + Math.abs(x) * 0.25);
      pos.setY(i, y + len / 2);
    }
    g.computeVertexNormals();
    return g;
  });
}

export function finalize(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const mat = m.material as THREE.Material;
      const transparent = (mat as any).transparent && (mat as any).opacity < 0.9;
      m.castShadow = !transparent && !(mat as any).userData?.noShadow;
      m.receiveShadow = true;
    }
  });
  return g;
}
