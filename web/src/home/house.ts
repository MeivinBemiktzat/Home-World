// Builds the house shell (floors, walls with real openings, windows, doors, roof, foundation, garden ground)
// and manages furniture slot objects, finishes and extension states.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { finishMaterial } from './materials';
import { M } from './materials';
import * as T from './textures';
import { FRAMES, RoomId, SLOTS, SlotDef, FINISH_SLOTS } from '../data/house';
import { CATALOG } from '../data/catalog';
import { mulberry32 } from '../core/util';
import { blob } from './models/common';
import type { HouseTheme } from '../data/houses';
import { buildScenery } from './scenery';

export const WALL_H = 2.9;
export const WALL_T = 0.18;
export const GROUND_Y = -0.25;

type Opening = { at: number; w: number; bottom: number; top: number; kind: 'window' | 'door' | 'arch' };

interface WallDef {
  id: string;
  axis: 'x' | 'z'; // wall runs along this axis
  fixed: number; // z for axis x, x for axis z
  from: number;
  to: number;
  openings: Opening[];
  ext?: boolean;
  needsStudy?: boolean;
}

const win = (at: number, w = 1.4): Opening => ({ at, w, bottom: 0.85, top: 2.25, kind: 'window' });
const door = (at: number, w = 1.0): Opening => ({ at, w, bottom: 0, top: 2.2, kind: 'door' });

export function roomAt(x: number, z: number, studyBuilt: boolean): RoomId | 'outside' {
  if (x < -8 || x > 8 || z < -6 || z > 6) return 'outside';
  if (z >= 0) return x < 0 ? 'living' : 'kitchen';
  if (x < -2) return 'bedroom';
  if (x < 3) return 'bathroom';
  return studyBuilt ? 'study' : 'outside';
}

function wallDefs(studyBuilt: boolean): WallDef[] {
  return [
    { id: 'f_l', axis: 'x', fixed: 6, from: -8, to: 0, openings: [win(-5.5, 1.8), door(-2.5)], ext: true },
    { id: 'f_k', axis: 'x', fixed: 6, from: 0, to: 8, openings: [win(2.4), win(5.8)], ext: true },
    { id: 'l_f', axis: 'z', fixed: -8, from: 0, to: 6, openings: [win(4.6, 1.2)], ext: true },
    { id: 'l_b', axis: 'z', fixed: -8, from: -6, to: 0, openings: [win(-4.5)], ext: true },
    { id: 'r_f', axis: 'z', fixed: 8, from: 0, to: 6, openings: [win(3.6)], ext: true },
    { id: 'r_b', axis: 'z', fixed: 8, from: -6, to: 0, openings: [win(-3.5)], ext: true, needsStudy: true },
    { id: 'b_bed', axis: 'x', fixed: -6, from: -8, to: -2, openings: [], ext: true },
    { id: 'b_bath', axis: 'x', fixed: -6, from: -2, to: 3, openings: [{ at: 0.2, w: 0.9, bottom: 1.4, top: 2.2, kind: 'window' }], ext: true },
    { id: 'b_st', axis: 'x', fixed: -6, from: 3, to: 8, openings: [win(7.2, 0.9)], ext: true, needsStudy: true },
    { id: 'm1', axis: 'x', fixed: 0, from: -8, to: -2, openings: [door(-7.1)] },
    { id: 'm2', axis: 'x', fixed: 0, from: -2, to: 3, openings: [] },
    { id: 'm3', axis: 'x', fixed: 0, from: 3, to: 8, openings: studyBuilt ? [door(6.9)] : [] },
    { id: 'x0', axis: 'z', fixed: 0, from: 0, to: 6, openings: [{ at: 3.0, w: 2.2, bottom: 0, top: 2.4, kind: 'arch' }] },
    { id: 'xb1', axis: 'z', fixed: -2, from: -6, to: 0, openings: [door(-1.0)] },
    { id: 'xb2', axis: 'z', fixed: 3, from: -6, to: 0, openings: [] },
  ].filter((w) => studyBuilt || !w.needsStudy) as WallDef[];
}

/** Assigns world-space UVs (1 unit = 1 metre) based on face normals. */
function worldUV(g: THREE.BufferGeometry) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, x, z);
    else if (nx > 0.5) uv.setXY(i, z, y);
    else uv.setXY(i, x, y);
  }
  uv.needsUpdate = true;
}

export interface WallGroup {
  id: string;
  group: THREE.Group;
  axis: 'x' | 'z';
  center: THREE.Vector3;
  h: number; // current height factor
  target: number;
  attached: THREE.Object3D[];
}

export class House {
  root = new THREE.Group();
  shell = new THREE.Group();
  roofGroup = new THREE.Group();
  slotsGroup = new THREE.Group();
  extrasGroup = new THREE.Group();
  walls: WallGroup[] = [];
  slotObjects = new Map<string, THREE.Object3D>();
  extraObjects = new Map<string, THREE.Object3D>();
  floorMeshes = new Map<RoomId, THREE.Mesh>();
  wallFaceRefs: { mesh: THREE.Mesh; index: number; room: RoomId | 'outside' }[] = [];
  frameMat = new THREE.MeshStandardMaterial({ color: '#8d8571', roughness: 0.9 });
  capMat = new THREE.MeshStandardMaterial({ color: '#3b3230', roughness: 0.9 });
  ground!: THREE.Mesh;
  studyBuilt = false;
  lampMarkers: { obj: THREE.Object3D; local: THREE.Vector3; color: THREE.Color; intensity: number; night: boolean }[] = [];
  animated: THREE.Object3D[] = [];
  private finishState: Record<string, string> = {};
  theme: HouseTheme = { biome: 'hills', roof: 'hip', sky: 'day', groundInitial: 'lawn_dry', groundOptions: ['lawn_green'], facadeInitial: 'facade_old', facadeOptions: [], roofInitial: 'roof_old', roofOptions: [], seed: 42 };

  constructor() {
    this.root.add(this.shell, this.roofGroup, this.slotsGroup, this.extrasGroup);
  }

  // ------------------------------------------------------------------ shell

  buildShell(finishes: Record<string, string>, studyBuilt: boolean) {
    this.studyBuilt = studyBuilt;
    this.finishState = { ...finishes };
    disposeChildren(this.shell);
    this.walls = [];
    this.wallFaceRefs = [];
    this.floorMeshes.clear();
    this.frameMat.color.set(FRAMES[finishes.frames]?.color || '#8d8571');
    this.buildGround(finishes.lawn);
    this.buildFoundation(studyBuilt);
    this.buildFloors(finishes, studyBuilt);
    for (const w of wallDefs(studyBuilt)) this.buildWall(w, finishes);
    this.buildRoof(finishes.roof, studyBuilt);
    this.buildPorch();
    if (!studyBuilt) this.buildScaffold();
    this.applyFrames(finishes.frames);
  }

  private roomWallMat(room: RoomId | 'outside', finishes: Record<string, string>) {
    if (room === 'outside') return finishMaterial(finishes.facade);
    return finishMaterial(finishes[room + '_wall']);
  }

  private buildGround(lawn: string) {
    const geo = new THREE.CircleGeometry(70, 64);
    geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv, pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
    this.ground = new THREE.Mesh(geo, finishMaterial(lawn));
    this.ground.position.y = GROUND_Y;
    this.ground.receiveShadow = true;
    this.shell.add(this.ground);
    this.shell.add(buildScenery(this.theme.biome, this.theme.seed, GROUND_Y));
  }

  private buildFoundation(studyBuilt: boolean) {
    const mat = M.stone('#a9a194');
    const parts: [number, number, number, number][] = studyBuilt ? [[-8.15, 8.15, -6.15, 6.15]] : [[-8.15, 8.15, -0.1, 6.15], [-8.15, 3.1, -6.15, 0]];
    for (const [x1, x2, z1, z2] of parts) {
      const g = new THREE.BoxGeometry(x2 - x1, -GROUND_Y + 0.02, z2 - z1);
      g.translate((x1 + x2) / 2, GROUND_Y / 2 - 0.01, (z1 + z2) / 2);
      worldUV(g);
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      this.shell.add(m);
    }
    if (!studyBuilt) {
      // foundation outline for the future extension
      const g = new THREE.BoxGeometry(5.1, 0.12, 6.1);
      g.translate(5.55, GROUND_Y + 0.06, -3.05);
      worldUV(g);
      const m = new THREE.Mesh(g, M.concrete('#a8a49c'));
      m.receiveShadow = true;
      this.shell.add(m);
    }
  }

  private buildFloors(finishes: Record<string, string>, studyBuilt: boolean) {
    const rooms: [RoomId, number, number, number, number][] = [
      ['living', -8, 0, 0, 6],
      ['kitchen', 0, 8, 0, 6],
      ['bedroom', -8, -2, -6, 0],
      ['bathroom', -2, 3, -6, 0],
    ];
    if (studyBuilt) rooms.push(['study', 3, 8, -6, 0]);
    for (const [room, x1, x2, z1, z2] of rooms) {
      const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
      g.rotateX(-Math.PI / 2);
      g.translate((x1 + x2) / 2, 0.005, (z1 + z2) / 2);
      worldUV(g);
      const m = new THREE.Mesh(g, finishMaterial(finishes[room + '_floor']));
      m.receiveShadow = true;
      m.userData.floor = room;
      this.floorMeshes.set(room, m);
      this.shell.add(m);
    }
  }

  private buildWall(w: WallDef, finishes: Record<string, string>) {
    const group = new THREE.Group();
    const H = WALL_H, Tk = WALL_T;
    const pieces: { a: number; b: number; y0: number; y1: number }[] = [];
    const ops = [...w.openings].sort((p, q) => p.at - q.at);
    let cur = w.from;
    for (const o of ops) {
      const a = o.at - o.w / 2, b = o.at + o.w / 2;
      if (a > cur) pieces.push({ a: cur, b: a, y0: 0, y1: H });
      if (o.bottom > 0) pieces.push({ a, b, y0: 0, y1: o.bottom });
      if (o.top < H) pieces.push({ a, b, y0: o.top, y1: H });
      cur = b;
    }
    if (cur < w.to) pieces.push({ a: cur, b: w.to, y0: 0, y1: H });
    // materials by side
    const mid = (w.from + w.to) / 2;
    const sideP = w.axis === 'x' ? roomAt(mid, w.fixed + 0.3, this.studyBuilt) : roomAt(w.fixed + 0.3, mid, this.studyBuilt);
    const sideN = w.axis === 'x' ? roomAt(mid, w.fixed - 0.3, this.studyBuilt) : roomAt(w.fixed - 0.3, mid, this.studyBuilt);
    const matP = this.roomWallMat(sideP, finishes), matN = this.roomWallMat(sideN, finishes);
    // extend exterior walls at corners to close the gaps
    const ext = Tk / 2;
    for (const p of pieces) {
      let a = p.a, b = p.b;
      if (a === w.from) a -= ext;
      if (b === w.to) b += ext;
      const len = b - a;
      const geo = w.axis === 'x' ? new THREE.BoxGeometry(len, p.y1 - p.y0, Tk) : new THREE.BoxGeometry(Tk, p.y1 - p.y0, len);
      if (w.axis === 'x') geo.translate((a + b) / 2, (p.y0 + p.y1) / 2, w.fixed);
      else geo.translate(w.fixed, (p.y0 + p.y1) / 2, (a + b) / 2);
      worldUV(geo);
      // material order: +x,-x,+y,-y,+z,-z
      const mats: THREE.Material[] = w.axis === 'x' ? [this.capMat, this.capMat, this.capMat, this.capMat, matP, matN] : [matP, matN, this.capMat, this.capMat, this.capMat, this.capMat];
      const mesh = new THREE.Mesh(geo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      if (w.axis === 'x') {
        this.wallFaceRefs.push({ mesh, index: 4, room: sideP }, { mesh, index: 5, room: sideN });
      } else {
        this.wallFaceRefs.push({ mesh, index: 0, room: sideP }, { mesh, index: 1, room: sideN });
      }
    }
    // baseboards on room sides
    for (const [side, room] of [[1, sideP], [-1, sideN]] as [number, RoomId | 'outside'][]) {
      if (room === 'outside') continue;
      let cur2 = w.from;
      const segs: [number, number][] = [];
      for (const o of ops) {
        if (o.bottom === 0) {
          segs.push([cur2, o.at - o.w / 2]);
          cur2 = o.at + o.w / 2;
        }
      }
      segs.push([cur2, w.to]);
      for (const [a, b] of segs) {
        if (b - a < 0.05) continue;
        const geo = w.axis === 'x' ? new THREE.BoxGeometry(b - a, 0.1, 0.02) : new THREE.BoxGeometry(0.02, 0.1, b - a);
        if (w.axis === 'x') geo.translate((a + b) / 2, 0.05, w.fixed + side * (Tk / 2 + 0.01));
        else geo.translate(w.fixed + side * (Tk / 2 + 0.01), 0.05, (a + b) / 2);
        const m = new THREE.Mesh(geo, M.lacquer('#f3efe6', 0.5));
        m.receiveShadow = true;
        group.add(m);
      }
    }
    // windows, door frames
    for (const o of ops) this.buildOpening(group, w, o);
    group.userData.wallId = w.id;
    const center = w.axis === 'x' ? new THREE.Vector3(mid, 1, w.fixed) : new THREE.Vector3(w.fixed, 1, mid);
    this.walls.push({ id: w.id, group, axis: w.axis, center, h: 1, target: 1, attached: [] });
    this.shell.add(group);
  }

  private buildOpening(group: THREE.Group, w: WallDef, o: Opening) {
    const fm = this.frameMat;
    const Tk = WALL_T;
    const add = (sx: number, sy: number, sz: number, along: number, y: number, depth = 0, mat: THREE.Material = fm) => {
      const g = w.axis === 'x' ? new THREE.BoxGeometry(sx, sy, sz) : new THREE.BoxGeometry(sz, sy, sx);
      if (w.axis === 'x') g.translate(along, y, w.fixed + depth);
      else g.translate(w.fixed + depth, y, along);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = mat !== M.glass();
      m.receiveShadow = true;
      group.add(m);
      return m;
    };
    const a = o.at, hw = o.w / 2;
    if (o.kind === 'window') {
      const h = o.top - o.bottom, yc = (o.top + o.bottom) / 2;
      const fT = 0.06;
      add(o.w, fT, Tk + 0.04, a, o.top - fT / 2);
      add(o.w, fT, Tk + 0.04, a, o.bottom + fT / 2);
      add(fT, h, Tk + 0.04, a - hw + fT / 2, yc);
      add(fT, h, Tk + 0.04, a + hw - fT / 2, yc);
      add(0.04, h, 0.05, a, yc);
      add(o.w, 0.04, 0.05, a, o.bottom + h * 0.62);
      const glass = add(o.w - 0.04, h - 0.04, 0.012, a, yc, 0, M.glass('#bfe1ff', 0.22));
      glass.castShadow = false;
      // sills
      if (w.ext) {
        const out = this.outwardSign(w);
        add(o.w + 0.16, 0.05, 0.16, a, o.bottom - 0.02, out * (Tk / 2 + 0.05), M.concrete('#d9d2c4'));
        // shutters
        for (const s of [-1, 1]) {
          const sh = add(0.42, h + 0.04, 0.03, a + s * (hw + 0.24), yc, out * (Tk / 2 + 0.02), fm);
          sh.userData.shutter = true;
        }
      }
      add(o.w + 0.08, 0.04, 0.12, a, o.bottom - 0.01, -this.outwardSign(w) * (Tk / 2 + 0.03), M.lacquer('#f3efe6', 0.5));
    } else {
      // door / arch casing on both sides
      const cas = M.lacquer('#f3efe6', 0.45);
      for (const s of [-1, 1]) {
        add(0.08, o.top, 0.03, a - hw - 0.04, o.top / 2, s * (Tk / 2 + 0.015), cas);
        add(0.08, o.top, 0.03, a + hw + 0.04, o.top / 2, s * (Tk / 2 + 0.015), cas);
        add(o.w + 0.16, 0.08, 0.03, a, o.top + 0.04, s * (Tk / 2 + 0.015), cas);
      }
      if (o.kind === 'door' && !w.ext) {
        // open interior door leaf
        const leaf = new THREE.BoxGeometry(o.w - 0.05, o.top - 0.02, 0.04);
        leaf.translate((o.w - 0.05) / 2, (o.top - 0.02) / 2, 0);
        const lm = new THREE.Mesh(leaf, M.lacquer('#f1ece2', 0.45));
        lm.castShadow = true;
        if (w.axis === 'x') {
          lm.position.set(a - hw + 0.02, 0, w.fixed + 0.1);
          lm.rotation.y = -1.3;
        } else {
          lm.position.set(w.fixed + 0.1, 0, a + hw - 0.02);
          lm.rotation.y = Math.PI / 2 - 1.3 + Math.PI;
        }
        group.add(lm);
      }
      if (o.kind === 'door' && w.ext) {
        // mezuzah on the right doorpost (as you enter)
        const mz = add(0.025, 0.12, 0.02, a + hw + 0.04, 1.65, this.outwardSign(w) * (Tk / 2 + 0.04), M.metal('#c9a25a', 0.3));
        mz.castShadow = false;
      } else if (o.kind === 'door') {
        add(0.022, 0.1, 0.018, a + hw + 0.04, 1.65, Tk / 2 + 0.035, M.metal('#c9a25a', 0.3));
      }
    }
  }

  private outwardSign(w: WallDef) {
    if (w.axis === 'x') return w.fixed > 0 ? 1 : -1;
    return w.fixed > 0 ? 1 : -1;
  }

  private buildPorch() {
    // front steps at the door (x=-2.5, z=6)
    const st = M.stone('#b9b1a3');
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BoxGeometry(1.8, 0.125, 0.5 + (1 - i) * 0.4);
      g.translate(-2.5, GROUND_Y + 0.0625 + i * 0.125, 6.2 + (1 - i) * 0.2 + 0.15);
      worldUV(g);
      const m = new THREE.Mesh(g, st);
      m.castShadow = true;
      m.receiveShadow = true;
      this.shell.add(m);
    }
    // wall lamp by the door
    const lamp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.22, 6), M.emissive('#ffe3a0', 1.8));
    body.position.set(-1.65, 2.05, 6.2);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 6), M.blackMetal());
    cap.position.set(-1.65, 2.2, 6.2);
    lamp.add(body, cap);
    this.shell.add(lamp);
    // attach to front wall so it hides in cutaway
    const fw = this.walls.find((w) => w.id === 'f_l');
    if (fw) fw.group.add(lamp);
  }

  private buildScaffold() {
    const wood = M.wood('#c9a26b', 0.8);
    const metal = M.metal('#8a8f96', 0.4);
    const g = new THREE.Group();
    for (const [x, z] of [[3.2, -6.1], [8.1, -6.1], [8.1, -0.2], [5.6, -6.1], [8.1, -3]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8), metal);
      p.position.set(x, GROUND_Y + 1.6, z);
      g.add(p);
    }
    for (const y of [1.0, 2.2]) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.05, 0.4), wood);
      b1.position.set(5.65, GROUND_Y + y, -6.1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 6.0), wood);
      b2.position.set(8.1, GROUND_Y + y, -3.1);
      g.add(b1, b2);
    }
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.shell.add(g);
  }

  private hipRoof(x1: number, x2: number, z1: number, z2: number, rise: number, mat: THREE.Material) {
    const o = 0.45;
    x1 -= o;
    x2 += o;
    z1 -= o;
    z2 += o;
    const y = WALL_H - 0.05;
    const along = x2 - x1 >= z2 - z1;
    const half = (along ? z2 - z1 : x2 - x1) / 2;
    const zc = (z1 + z2) / 2, xc = (x1 + x2) / 2;
    const top = y + rise;
    const verts: number[] = [];
    const uvs: number[] = [];
    const tri = (a: number[], b: number[], c: number[], mode: 'x' | 'z') => {
      verts.push(...a, ...b, ...c);
      for (const p of [a, b, c]) uvs.push(mode === 'x' ? p[0] : p[2], (mode === 'x' ? p[2] : p[0]) * 1.0 + p[1] * 1.2);
    };
    if (along) {
      const r1 = [x1 + half, top, zc], r2 = [x2 - half, top, zc];
      const A = [x1, y, z2], B = [x2, y, z2], C = [x2, y, z1], D = [x1, y, z1];
      tri(A, B, r2, 'x');
      tri(A, r2, r1, 'x');
      tri(C, D, r1, 'x');
      tri(C, r1, r2, 'x');
      tri(B, C, r2, 'z');
      tri(D, A, r1, 'z');
    } else {
      const r1 = [xc, top, z1 + half], r2 = [xc, top, z2 - half];
      const A = [x1, y, z2], B = [x2, y, z2], C = [x2, y, z1], D = [x1, y, z1];
      tri(B, C, r1, 'z');
      tri(B, r1, r2, 'z');
      tri(D, A, r2, 'z');
      tri(D, r2, r1, 'z');
      tri(A, B, r2, 'x');
      tri(C, D, r1, 'x');
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.userData.roofSurface = true;
    m.castShadow = true;
    m.receiveShadow = true;
    (mat as THREE.Material).side = THREE.DoubleSide;
    this.roofGroup.add(m);
    // fascia
    const fas = M.lacquer('#efe9df', 0.6);
    for (const [w, d, x, z] of [[x2 - x1, 0.08, xc, z1], [x2 - x1, 0.08, xc, z2], [0.08, z2 - z1, x1, zc], [0.08, z2 - z1, x2, zc]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), fas);
      f.position.set(x, y - 0.05, z);
      this.roofGroup.add(f);
    }
  }

  private buildRoof(roofFinish: string, studyBuilt: boolean) {
    disposeChildren(this.roofGroup);
    const mat = finishMaterial(roofFinish);
    const type = this.theme.roof;
    const backX2 = studyBuilt ? 8 : 3;
    if (type === 'flat') {
      this.flatRoof(-8, 8, 0, 6, mat);
      this.flatRoof(-8, backX2, -6, 0, mat);
      this.solarHeater(-4.8, -3.2);
      if (studyBuilt) this.solarHeater(5.6, -3.4);
      return;
    }
    if (type === 'gable') {
      this.gableRoof(-8, 8, 0, 6, 2.3, mat);
      this.gableRoof(-8, backX2, -6, 0, 2.0, mat);
    } else {
      this.hipRoof(-8, 8, 0, 6, 2.3, mat);
      this.hipRoof(-8, backX2, -6, 0, 2.0, mat);
    }
    // chimney
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 0.7), M.stone('#a69a8a'));
    ch.position.set(-6.4, WALL_H + 1.4, 2.4);
    ch.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.85), M.concrete('#8f8a84'));
    cap.position.set(-6.4, WALL_H + 2.55, 2.4);
    this.roofGroup.add(ch, cap);
  }

  /** Flat concrete roof with a parapet (the facade material) – typical Israeli house. */
  private flatRoof(x1: number, x2: number, z1: number, z2: number, mat: THREE.Material) {
    const o = 0.12;
    const y = WALL_H - 0.02;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1 + o * 2, 0.22, z2 - z1 + o * 2), M.concrete('#cfc9be'));
    slab.position.set((x1 + x2) / 2, y + 0.11, (z1 + z2) / 2);
    slab.castShadow = true;
    slab.receiveShadow = true;
    const top = new THREE.PlaneGeometry(x2 - x1 + o * 2 - 0.3, z2 - z1 + o * 2 - 0.3);
    top.rotateX(-Math.PI / 2);
    top.translate((x1 + x2) / 2, y + 0.225, (z1 + z2) / 2);
    worldUV(top);
    const topM = new THREE.Mesh(top, mat);
    topM.userData.roofSurface = true;
    topM.receiveShadow = true;
    this.roofGroup.add(slab, topM);
    const fac = finishMaterial(this.finishState.facade || 'facade_old');
    const ph = 0.55, pt = 0.16;
    for (const [w, d, x, z] of [[x2 - x1 + o * 2, pt, (x1 + x2) / 2, z1 - o + pt / 2], [x2 - x1 + o * 2, pt, (x1 + x2) / 2, z2 + o - pt / 2], [pt, z2 - z1 + o * 2, x1 - o + pt / 2, (z1 + z2) / 2], [pt, z2 - z1 + o * 2, x2 + o - pt / 2, (z1 + z2) / 2]]) {
      const g = new THREE.BoxGeometry(w, ph, d);
      g.translate(x, y + 0.22 + ph / 2, z);
      worldUV(g);
      const m = new THREE.Mesh(g, fac);
      m.userData.facadeSurface = true;
      m.castShadow = true;
      this.roofGroup.add(m);
      const capG = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04), M.stone('#d8d2c6'));
      capG.position.set(x, y + 0.22 + ph + 0.03, z);
      this.roofGroup.add(capG);
    }
  }

  /** Solar water heater ("dud shemesh"): tilted panels + white tank on a frame. */
  private solarHeater(x: number, z: number) {
    const g = new THREE.Group();
    const y = WALL_H + 0.24;
    const panelMat = new THREE.MeshStandardMaterial({ color: '#1d2f4a', roughness: 0.25, metalness: 0.4 });
    for (const dx of [-0.55, 0.55]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 1.8), panelMat);
      p.rotation.x = -0.6;
      p.position.set(dx, y + 0.55, 0.3);
      g.add(p);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.0, 16), M.lacquer('#f2f2ee', 0.4));
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0, y + 1.25, -0.55);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.05), M.metal('#9aa0a6'));
    frame.position.set(0, y + 0.95, -0.55);
    g.add(tank, frame);
    for (const dx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), M.metal('#9aa0a6'));
      leg.position.set(dx, y + 0.5, -0.55);
      g.add(leg);
    }
    g.traverse((o) => ((o as THREE.Mesh).isMesh && (o.castShadow = true)));
    g.position.set(x, 0, z);
    this.roofGroup.add(g);
  }

  /** Pitched roof with two slopes and triangular gable walls at the short ends. */
  private gableRoof(x1: number, x2: number, z1: number, z2: number, rise: number, mat: THREE.Material) {
    const o = 0.45;
    const y = WALL_H - 0.05;
    const along = x2 - x1 >= z2 - z1;
    const verts: number[] = [];
    const uvs: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[], mode: 'x' | 'z') => {
      for (const tri of [[a, b, c], [a, c, d]]) {
        verts.push(...tri[0], ...tri[1], ...tri[2]);
        for (const p of tri) uvs.push(mode === 'x' ? p[0] : p[2], (mode === 'x' ? p[2] : p[0]) + p[1] * 1.2);
      }
    };
    const top = y + rise;
    const gable: number[] = [];
    if (along) {
      const zc = (z1 + z2) / 2;
      const X1 = x1 - o, X2 = x2 + o;
      quad([X1, y - 0.2, z2 + o], [X2, y - 0.2, z2 + o], [X2, top, zc], [X1, top, zc], 'x');
      quad([X2, y - 0.2, z1 - o], [X1, y - 0.2, z1 - o], [X1, top, zc], [X2, top, zc], 'x');
      for (const x of [x1, x2]) gable.push(x, y, z1, x, y, z2, x, top, zc);
    } else {
      const xc = (x1 + x2) / 2;
      const Z1 = z1 - o, Z2 = z2 + o;
      quad([x1 - o, y - 0.2, Z1], [x1 - o, y - 0.2, Z2], [xc, top, Z2], [xc, top, Z1], 'z');
      quad([x2 + o, y - 0.2, Z2], [x2 + o, y - 0.2, Z1], [xc, top, Z1], [xc, top, Z2], 'z');
      for (const z of [z1, z2]) gable.push(x1, y, z, x2, y, z, xc, top, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    (mat as THREE.Material).side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, mat);
    m.userData.roofSurface = true;
    m.castShadow = true;
    m.receiveShadow = true;
    this.roofGroup.add(m);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gable, 3));
    const guv: number[] = [];
    for (let i = 0; i < gable.length; i += 3) guv.push(along ? gable[i + 2] : gable[i], gable[i + 1]);
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(guv, 2));
    gg.computeVertexNormals();
    const fac = finishMaterial(this.finishState.facade || 'facade_old');
    fac.side = THREE.DoubleSide;
    const gm = new THREE.Mesh(gg, fac);
    gm.userData.facadeSurface = true;
    gm.castShadow = true;
    this.roofGroup.add(gm);
    // ridge
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(along ? x2 - x1 + o * 2 : 0.16, 0.12, along ? 0.16 : z2 - z1 + o * 2), M.concrete('#6e625a'));
    ridge.position.set((x1 + x2) / 2, top + 0.02, (z1 + z2) / 2);
    this.roofGroup.add(ridge);
  }

  setRoofVisible(v: boolean) {
    this.roofGroup.visible = v;
  }

  // ------------------------------------------------------------------ finishes

  applyFinish(slotId: string, finishId: string) {
    this.finishState[slotId] = finishId;
    if (slotId.endsWith('_floor')) {
      const room = slotId.replace('_floor', '') as RoomId;
      const m = this.floorMeshes.get(room);
      if (m) m.material = finishMaterial(finishId);
    } else if (slotId.endsWith('_wall')) {
      const room = slotId.replace('_wall', '') as RoomId;
      const mat = finishMaterial(finishId);
      for (const ref of this.wallFaceRefs) if (ref.room === room) (ref.mesh.material as THREE.Material[])[ref.index] = mat;
    } else if (slotId === 'facade') {
      const mat = finishMaterial(finishId);
      for (const ref of this.wallFaceRefs) if (ref.room === 'outside') (ref.mesh.material as THREE.Material[])[ref.index] = mat;
      this.roofGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.userData.facadeSurface) m.material = mat;
      });
    } else if (slotId === 'roof') {
      const mat = finishMaterial(finishId);
      mat.side = THREE.DoubleSide;
      this.roofGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.userData.roofSurface) m.material = mat;
      });
    } else if (slotId === 'lawn') {
      this.ground.material = finishMaterial(finishId);
    } else if (slotId === 'frames') {
      this.applyFrames(finishId);
    }
  }

  private applyFrames(id: string) {
    const f = FRAMES[id] || FRAMES.frames_old;
    this.frameMat.color.set(f.color);
    this.frameMat.roughness = f.rough;
    this.frameMat.metalness = f.metal;
  }

  // ------------------------------------------------------------------ slots

  /** Builds (or rebuilds) the model for a slot. Returns the new object. */
  setSlot(slot: SlotDef, itemId: string, place?: { x?: number; z?: number; r?: number }): THREE.Object3D {
    const old = this.slotObjects.get(slot.id);
    if (old) {
      this.slotsGroup.remove(old);
      this.unregisterLamps(old);
      this.animated = this.animated.filter((a) => !isDescendant(a, old));
    }
    const obj = buildItem(itemId);
    const y = slot.y ?? (slot.room === 'garden' ? GROUND_Y : 0);
    obj.position.set(place?.x ?? slot.pos[0], y, place?.z ?? slot.pos[1]);
    obj.rotation.y = place?.r ?? slot.rot;
    obj.userData.slotId = slot.id;
    obj.userData.itemId = itemId;
    this.slotsGroup.add(obj);
    this.slotObjects.set(slot.id, obj);
    this.registerAnimated(obj);
    this.attachToWall(slot, obj);
    return obj;
  }

  setExtra(uid: string, itemId: string, room: RoomId, x: number, z: number, r: number) {
    const old = this.extraObjects.get(uid);
    if (old) {
      this.extrasGroup.remove(old);
      this.unregisterLamps(old);
    }
    const obj = buildItem(itemId);
    obj.position.set(x, room === 'garden' ? GROUND_Y : 0, z);
    obj.rotation.y = r;
    obj.userData.extraUid = uid;
    obj.userData.itemId = itemId;
    obj.userData.room = room;
    this.extrasGroup.add(obj);
    this.extraObjects.set(uid, obj);
    this.registerAnimated(obj);
    return obj;
  }

  /** Removes every slot model (before showing another house). */
  clearSlots() {
    for (const [, o] of this.slotObjects) {
      this.slotsGroup.remove(o);
      this.unregisterLamps(o);
      this.animated = this.animated.filter((a) => !isDescendant(a, o));
    }
    this.slotObjects.clear();
  }

  removeExtra(uid: string) {
    const o = this.extraObjects.get(uid);
    if (o) {
      this.extrasGroup.remove(o);
      this.unregisterLamps(o);
      this.extraObjects.delete(uid);
    }
  }

  private attachToWall(slot: SlotDef, obj: THREE.Object3D) {
    for (const w of this.walls) w.attached = w.attached.filter((a) => a.userData.slotId !== slot.id);
    const item = CATALOG[obj.userData.itemId];
    if (!item?.wall || slot.room === 'garden' && slot.id !== 'g_door') return;
    // find wall nearest to slot position
    let best: WallGroup | null = null, bd = 0.6;
    for (const w of this.walls) {
      const d = w.axis === 'x' ? Math.abs(slot.pos[1] - w.center.z) : Math.abs(slot.pos[0] - w.center.x);
      const span = this.wallSpan(w);
      const along = w.axis === 'x' ? slot.pos[0] : slot.pos[1];
      if (d < bd && along >= span[0] - 0.2 && along <= span[1] + 0.2) {
        bd = d;
        best = w;
      }
    }
    if (best) best.attached.push(obj);
  }

  private wallSpan(w: WallGroup): [number, number] {
    const box = new THREE.Box3().setFromObject(w.group);
    return w.axis === 'x' ? [box.min.x, box.max.x] : [box.min.z, box.max.z];
  }

  private registerAnimated(obj: THREE.Object3D) {
    obj.traverse((o) => {
      if (o.userData.flicker !== undefined || o.userData.flickerLight || o.userData.spin || o.userData.swing || o.userData.water) this.animated.push(o);
      const l = o as THREE.PointLight;
      if (l.isPointLight) {
        this.lampMarkers.push({ obj: l.parent!, local: l.position.clone(), color: l.color.clone(), intensity: l.intensity, night: !!l.userData.night });
        l.visible = false;
      }
    });
  }

  private unregisterLamps(obj: THREE.Object3D) {
    this.lampMarkers = this.lampMarkers.filter((m) => !isDescendant(m.obj, obj));
  }

  /** Rebuild every slot & extra from saved state. */
  syncAll(state: { slots: Record<string, { v: string; x?: number; z?: number; r?: number }>; extras: { uid: string; item: string; room: RoomId; x: number; z: number; r: number }[] }) {
    for (const s of SLOTS) {
      if (s.room === 'study' && !this.studyBuilt && s.id !== 'study_site') {
        const o = this.slotObjects.get(s.id);
        if (o) this.slotsGroup.remove(o);
        continue;
      }
      const st = state.slots[s.id];
      this.setSlot(s, st?.v || s.initial, st);
    }
    for (const e of state.extras) this.setExtra(e.uid, e.item, e.room, e.x, e.z, e.r);
  }

  update(dt: number, time: number) {
    for (const w of this.walls) {
      if (Math.abs(w.h - w.target) > 0.001) {
        w.h += (w.target - w.h) * Math.min(1, dt * 8);
        w.group.scale.y = w.h;
        const show = w.h > 0.55;
        for (const a of w.attached) a.visible = show;
        w.group.traverse((o) => {
          if (o.userData.shutter) o.visible = show;
        });
      }
    }
    for (const o of this.animated) {
      if (o.userData.flicker !== undefined) {
        const k = o.userData.flicker;
        o.scale.y = 0.8 + Math.sin(time * 13 + k * 2.1) * 0.15 + Math.sin(time * 23 + k) * 0.08;
        o.scale.x = o.scale.z = 0.9 + Math.sin(time * 17 + k) * 0.08;
      } else if (o.userData.spin) o.rotation.y = time * 0.3;
      else if (o.userData.swing) o.rotation.x = Math.sin(time * 1.3) * 0.12;
      else if (o.userData.water) (o as THREE.Mesh).scale.y = 1 + Math.sin(time * 8 + o.id) * 0.05;
    }
  }

  allFinishSlots() {
    return FINISH_SLOTS;
  }
}

function isDescendant(o: THREE.Object3D, root: THREE.Object3D) {
  let p: THREE.Object3D | null = o;
  while (p) {
    if (p === root) return true;
    p = p.parent;
  }
  return false;
}

export function disposeChildren(g: THREE.Object3D) {
  while (g.children.length) {
    const c = g.children[0];
    g.remove(c);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry && !(m.geometry as any).__shared) m.geometry.dispose();
    });
  }
}

// ------------------------------------------------------------------ item building with draw-call optimisation

/** Builds a catalog item and merges static meshes by material to keep draw calls low. */
export function buildItem(itemId: string): THREE.Group {
  const def = CATALOG[itemId];
  const raw = def ? def.build() : new THREE.Group();
  return optimize(raw);
}

function isDynamicSelf(o: THREE.Object3D): boolean {
  const u = o.userData;
  return u.flicker !== undefined || !!u.flickerLight || !!u.spin || !!u.swing || !!u.water;
}

export function optimize(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keep: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D) => {
    for (const child of [...o.children]) {
      if (isDynamicSelf(child) || (child as THREE.Light).isLight) {
        keep.push(child);
        continue;
      }
      const m = child as THREE.Mesh;
      if (m.isMesh) {
        if (Array.isArray(m.material)) {
          keep.push(m);
          continue;
        }
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        g.morphAttributes = {};
        g.clearGroups();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        const mat = m.material as THREE.Material;
        let b = buckets.get(mat);
        if (!b) buckets.set(mat, (b = []));
        b.push(g);
      }
      walk(child);
    }
  };
  walk(root);
  const out = new THREE.Group();
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    const transparent = (mat as any).transparent && (mat as any).opacity < 0.9;
    mesh.castShadow = !transparent;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  for (const k of keep) {
    const mat4 = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld);
    k.removeFromParent();
    mat4.decompose(k.position, k.quaternion, k.scale);
    out.add(k);
  }
  return out;
}

export { T };
