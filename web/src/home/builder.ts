// Yosef the contractor: a 3D character who walks around the house (through the real doors),
// hammers when a renovation is bought, waves when tapped and cheers when a room is finished.
// The body is a simple joint hierarchy animated procedurally (no external model files needed).
import * as THREE from 'three';
import { RoomId, ROOM_BY_ID } from '../data/house';
import { roomAt, GROUND_Y } from './house';

type Place = RoomId | 'outside';
type Mode = 'idle' | 'walk' | 'build' | 'wave' | 'cheer' | 'think';

// door crossings: [roomA, pointOnA side, roomB, pointOnB side]
const DOORS: [Place, [number, number], Place, [number, number], boolean?][] = [
  ['living', [-2.5, 5.3], 'garden' as Place, [-2.5, 6.9]],
  ['living', [-7.1, 0.6], 'bedroom', [-7.1, -0.6]],
  ['living', [-0.7, 3.0], 'kitchen', [0.7, 3.0]],
  ['bedroom', [-2.6, -1.0], 'bathroom', [-1.4, -1.0]],
  ['kitchen', [6.9, 0.6], 'study', [6.9, -0.6], true],
];

const mat = (color: string, rough = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

function capsule(r: number, len: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.castShadow = true;
  return m;
}
function ball(r: number, mat: THREE.Material, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}

export class Builder {
  root = new THREE.Group();
  private body = new THREE.Group();
  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private foreL = new THREE.Group();
  private foreR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private hammer = new THREE.Group();
  private mode: Mode = 'idle';
  private modeT = 0;
  private path: THREE.Vector3[] = [];
  private walkResolve: (() => void) | null = null;
  private actResolve: (() => void) | null = null;
  private actDur = 0;
  private phase = 0;
  private hitCycle = 0;
  private idleFor = 0;
  private faceY = 0;
  private lookAt: THREE.Vector3 | null = null;
  room: Place = 'living';
  studyBuilt = false;
  /** sound/effect hooks set by the view */
  onHammerHit: (p: THREE.Vector3) => void = () => {};
  /** free-floor test for wander targets */
  isFree: (x: number, z: number) => boolean = () => true;
  /** which room to idle in (follows the camera) */
  homeRoom: () => RoomId | 'house' = () => 'living';
  unlocked: (r: RoomId) => boolean = () => true;
  enabled = true;
  onTeleport: (from: THREE.Vector3, to: THREE.Vector3) => void = () => {};

  constructor() {
    this.buildModel();
    this.root.add(this.body);
    this.root.userData.builder = true;
    this.root.position.set(-3.6, 0, 4.2);
  }

  // ------------------------------------------------------------------ model

  private buildModel() {
    const skin = mat('#f2c29b', 0.6, { emissive: '#3a1a08', emissiveIntensity: 0.05 });
    const shirt = mat('#3f7fd6', 0.85);
    const vest = mat('#ff8a1c', 0.6);
    const stripe = mat('#f4f4ea', 0.3, { emissive: '#ffffff', emissiveIntensity: 0.15 });
    const pants = mat('#2b3442', 0.9);
    const shoe = mat('#4a2e1a', 0.5);
    const beard = mat('#4a2f1e', 0.95);
    const helmet = new THREE.MeshPhysicalMaterial({ color: '#ffc61a', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const belt = mat('#6b4423', 0.7);
    const white = mat('#ffffff', 0.7);
    const black = mat('#1a1410', 0.4);
    const metal = new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.3, metalness: 1 });
    const wood = mat('#a0682f', 0.6);

    // proportions: ~1.72 m, slightly chunky & friendly
    this.body.add(this.hips);
    this.hips.position.y = 0.86;
    // legs (pivot at hip)
    for (const [leg, x] of [[this.legL, 0.11], [this.legR, -0.11]] as [THREE.Group, number][]) {
      leg.position.set(x, 0, 0);
      const thigh = capsule(0.085, 0.62, pants);
      thigh.position.y = -0.4;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.28), shoe);
      foot.geometry.translate(0, 0, 0.05);
      foot.position.set(0, -0.8, 0.02);
      foot.castShadow = true;
      leg.add(thigh, foot);
      this.hips.add(leg);
    }
    // torso
    this.hips.add(this.torso);
    const belly = ball(0.25, shirt, 1, 1.25, 0.9);
    belly.position.y = 0.25;
    const vestM = ball(0.258, vest, 1.0, 1.15, 0.93);
    vestM.position.y = 0.3;
    vestM.scale.multiplyScalar(1.0);
    // open vest front: cut by putting the shirt slightly in front
    const shirtFront = ball(0.2, shirt, 0.55, 1.05, 0.9);
    shirtFront.position.set(0, 0.3, 0.07);
    const s1 = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.018, 6, 30), stripe);
    s1.rotation.x = Math.PI / 2;
    s1.scale.set(1, 0.93, 1);
    s1.position.y = 0.2;
    const s2 = s1.clone();
    s2.position.y = 0.36;
    const beltM = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 30), belt);
    beltM.rotation.x = Math.PI / 2;
    beltM.position.y = 0.03;
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.08), belt);
    pouch.position.set(-0.22, -0.03, 0.08);
    // tzitzit strings at the hips
    const tz = new THREE.Group();
    for (const sx of [0.2, -0.2]) for (let i = 0; i < 4; i++) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 4), white);
      str.position.set(sx + (i - 1.5) * 0.008, -0.12, 0.1 - i * 0.004);
      tz.add(str);
    }
    this.torso.add(belly, vestM, shirtFront, s1, s2, beltM, pouch, tz);
    // arms (pivot at shoulder)
    for (const [arm, fore, x] of [[this.armL, this.foreL, 0.31], [this.armR, this.foreR, -0.31]] as [THREE.Group, THREE.Group, number][]) {
      arm.position.set(x, 0.5, 0);
      const upper = capsule(0.07, 0.24, shirt);
      upper.position.y = -0.16;
      const vestCap = ball(0.085, vest);
      vestCap.position.y = -0.02;
      fore.position.y = -0.33;
      const lower = capsule(0.06, 0.2, shirt);
      lower.position.y = -0.13;
      const hand = ball(0.065, skin, 1, 1.1, 0.9);
      hand.position.y = -0.3;
      fore.add(lower, hand);
      arm.add(upper, vestCap, fore);
      this.torso.add(arm);
    }
    // hammer in the right hand
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.36, 8), wood);
    handle.position.y = 0;
    const headH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.06), metal);
    headH.position.y = 0.17;
    this.hammer.add(handle, headH);
    this.hammer.position.set(0, -0.31, 0.06);
    this.hammer.rotation.x = Math.PI / 2;
    this.hammer.traverse((o) => (o.castShadow = true));
    this.hammer.visible = false;
    this.foreR.add(this.hammer);
    // head
    this.head.position.y = 0.66;
    this.torso.add(this.head);
    const neck = capsule(0.07, 0.05, skin);
    neck.position.y = -0.06;
    const face = ball(0.17, skin, 1, 1.08, 1);
    face.position.y = 0.12;
    const beardM = ball(0.165, beard, 1.02, 0.95, 0.95);
    beardM.position.set(0, 0.03, 0.035);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16, Math.PI), mat('#7a3020', 0.6));
    mouth.rotation.z = Math.PI;
    mouth.position.set(0, 0.06, 0.18);
    const nose = ball(0.032, skin, 1, 0.9, 1);
    nose.position.set(0, 0.11, 0.17);
    const eyes = new THREE.Group();
    for (const ex of [0.06, -0.06]) {
      const e = ball(0.022, black, 1, 1.2, 0.6);
      e.position.set(ex, 0.165, 0.152);
      const hl = ball(0.007, white);
      hl.position.set(ex + 0.008, 0.172, 0.165);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.02), beard);
      brow.position.set(ex, 0.21, 0.15);
      brow.rotation.z = ex > 0 ? -0.12 : 0.12;
      eyes.add(e, hl, brow);
    }
    const earL = ball(0.035, skin, 0.6, 1, 1);
    earL.position.set(0.17, 0.12, 0);
    const earR = earL.clone();
    earR.position.x = -0.17;
    // hard hat
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), helmet);
    dome.position.y = 0.2;
    dome.scale.set(1.05, 0.95, 1.1);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 28), helmet);
    brim.position.set(0, 0.2, 0.03);
    brim.scale.set(1, 1, 1.15);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.38), helmet);
    ridge.position.set(0, 0.36, 0.01);
    this.head.add(neck, face, beardM, mouth, nose, eyes, earL, earR, dome, brim, ridge);
    for (const o of [dome, brim, ridge]) o.castShadow = true;
    // soft contact shadow blob (works even when real shadows are off)
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.012;
    this.root.add(sh);
  }

  // ------------------------------------------------------------------ navigation

  private placeOf(x: number, z: number): Place {
    const r = roomAt(x, z, this.studyBuilt);
    if (r !== 'outside') return r;
    return z > 6 ? ('garden' as Place) : 'outside';
  }

  private route(from: Place, to: Place): Place[] | null {
    if (from === to) return [from];
    const prev = new Map<Place, Place>();
    const q: Place[] = [from];
    const seen = new Set<Place>([from]);
    while (q.length) {
      const c = q.shift()!;
      for (const [a, , b, , needsStudy] of DOORS) {
        if (needsStudy && !this.studyBuilt) continue;
        const n = a === c ? b : b === c ? a : null;
        if (!n || seen.has(n)) continue;
        seen.add(n);
        prev.set(n, c);
        if (n === to) {
          const out: Place[] = [to];
          let k: Place = to;
          while (prev.has(k)) {
            k = prev.get(k)!;
            out.unshift(k);
          }
          return out;
        }
        q.push(n);
      }
    }
    return null;
  }

  /** Builds a door-to-door path. Returns null when unreachable. */
  private planPath(tx: number, tz: number): THREE.Vector3[] | null {
    const p = this.root.position;
    const from = this.placeOf(p.x, p.z);
    const to = this.placeOf(tx, tz);
    const rooms = this.route(from, to);
    if (!rooms) return null;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < rooms.length - 1; i++) {
      const a = rooms[i], b = rooms[i + 1];
      const d = DOORS.find((x) => (x[0] === a && x[2] === b) || (x[0] === b && x[2] === a))!;
      const [pa, pb] = d[0] === a ? [d[1], d[3]] : [d[3], d[1]];
      pts.push(new THREE.Vector3(pa[0], 0, pa[1]), new THREE.Vector3(pb[0], 0, pb[1]));
    }
    pts.push(new THREE.Vector3(tx, 0, tz));
    return pts;
  }

  private pathLength(pts: THREE.Vector3[]) {
    let len = 0;
    let c = this.root.position.clone().setY(0);
    for (const p of pts) {
      len += c.distanceTo(p);
      c = p;
    }
    return len;
  }

  /** Walks to a point; if it is far (or unreachable) he hops there in a puff of dust. */
  walkTo(x: number, z: number, maxWalk = 7, onTeleport?: (from: THREE.Vector3, to: THREE.Vector3) => void): Promise<void> {
    this.cancelWalk();
    const pts = this.planPath(x, z);
    if (!pts || this.pathLength(pts) > maxWalk) {
      const from = this.root.position.clone();
      this.root.position.set(x, this.groundY(x, z), z);
      this.room = this.placeOf(x, z);
      (onTeleport || this.onTeleport)(from, this.root.position.clone());
      this.setMode('idle');
      return Promise.resolve();
    }
    this.path = pts;
    this.setMode('walk');
    return new Promise((res) => (this.walkResolve = res));
  }

  private cancelWalk() {
    this.path = [];
    const r = this.walkResolve;
    this.walkResolve = null;
    r?.();
  }

  private groundY(x: number, z: number) {
    return this.placeOf(x, z) === 'garden' || this.placeOf(x, z) === 'outside' ? GROUND_Y : 0;
  }

  // ------------------------------------------------------------------ actions

  private act(mode: Mode, dur: number): Promise<void> {
    this.actResolve?.();
    this.setMode(mode);
    this.actDur = dur;
    return new Promise((res) => (this.actResolve = res));
  }

  /** Walks next to a target, faces it and hammers for a while. */
  async build(target: THREE.Vector3, dur = 1.6, onTeleport?: (from: THREE.Vector3, to: THREE.Vector3) => void) {
    // stand ~0.9 m from the target on the side closest to where he is
    const p = this.root.position;
    const dir = new THREE.Vector3(p.x - target.x, 0, p.z - target.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    let sx = target.x + dir.x * 0.95, sz = target.z + dir.z * 0.95;
    if (this.placeOf(sx, sz) !== this.placeOf(target.x, target.z)) {
      sx = target.x + 0.9;
      sz = target.z + 0.5;
    }
    await this.walkTo(sx, sz, 9, onTeleport);
    this.lookAt = target.clone();
    await this.act('build', dur);
    this.lookAt = null;
  }

  wave(dur = 1.6) {
    return this.act('wave', dur);
  }

  cheer(dur = 1.4) {
    return this.act('cheer', dur);
  }

  think(dur = 1.5) {
    return this.act('think', dur);
  }

  get busy() {
    return this.mode !== 'idle';
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.hammer.visible = m === 'build';
    this.hitCycle = 0;
    if (m === 'idle') this.idleFor = 2 + Math.random() * 4;
  }

  /** Moves him to a room immediately (e.g. after unlocking it). */
  placeIn(room: RoomId) {
    const r = ROOM_BY_ID[room];
    const x = (r.min[0] + r.max[0]) / 2 + 0.8, z = room === 'garden' ? 8.4 : (r.min[1] + r.max[1]) / 2 + 0.6;
    this.root.position.set(x, this.groundY(x, z), z);
    this.room = this.placeOf(x, z);
  }

  /** Heads to a free spot in a room (hops there if it is far). */
  goToRoom(room: RoomId) {
    const t = this.wanderTarget(room);
    if (!t) return Promise.resolve();
    return this.walkTo(t[0], t[1], 11);
  }

  private wanderTarget(force?: RoomId): [number, number] | null {
    let want = force || this.homeRoom();
    if (want === 'house') want = (this.room === 'outside' ? 'living' : this.room) as RoomId;
    if (!this.unlocked(want)) want = 'living';
    const r = ROOM_BY_ID[want];
    const pad = 0.6;
    const minX = r.min[0] + pad, maxX = r.max[0] - pad;
    const minZ = want === 'garden' ? 7 : r.min[1] + pad, maxZ = want === 'garden' ? 11 : r.max[1] - pad;
    for (let i = 0; i < 14; i++) {
      const x = minX + Math.random() * (maxX - minX), z = minZ + Math.random() * (maxZ - minZ);
      if (want === 'garden' && Math.abs(x) > 8) continue;
      if (this.isFree(x, z)) return [x, z];
    }
    return null;
  }

  // ------------------------------------------------------------------ per-frame

  update(dt: number, time: number) {
    if (!this.enabled) return;
    this.modeT += dt;
    const P = this.root.position;
    let speed = 0;
    if (this.mode === 'walk' && this.path.length) {
      const tgt = this.path[0];
      const d = new THREE.Vector3(tgt.x - P.x, 0, tgt.z - P.z);
      const dist = d.length();
      const v = 1.7;
      if (dist < 0.06) {
        this.path.shift();
        if (!this.path.length) {
          this.room = this.placeOf(P.x, P.z);
          this.setMode('idle');
          const r = this.walkResolve;
          this.walkResolve = null;
          r?.();
        }
      } else {
        d.normalize();
        const step = Math.min(dist, v * dt);
        P.x += d.x * step;
        P.z += d.z * step;
        this.faceY = Math.atan2(d.x, d.z);
        speed = v;
      }
      const gy = this.groundY(P.x, P.z);
      P.y += (gy - P.y) * Math.min(1, dt * 10);
    } else if (this.mode === 'idle') {
      this.idleFor -= dt;
      if (this.idleFor <= 0) {
        this.idleFor = 3 + Math.random() * 5;
        const t = this.wanderTarget();
        if (t) {
          const pts = this.planPath(t[0], t[1]);
          if (pts && this.pathLength(pts) < 16) {
            this.path = pts;
            this.setMode('walk');
          }
        }
      }
    } else if (this.mode !== 'walk' && this.actDur && this.modeT >= this.actDur) {
      this.actDur = 0;
      this.setMode('idle');
      const r = this.actResolve;
      this.actResolve = null;
      r?.();
    }
    if (this.lookAt) this.faceY = Math.atan2(this.lookAt.x - P.x, this.lookAt.z - P.z);
    // smooth turn
    let dy = this.faceY - this.root.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.root.rotation.y += dy * Math.min(1, dt * 9);
    this.animate(dt, time, speed);
  }

  private animate(dt: number, time: number, speed: number) {
    const k = Math.min(1, dt * 12);
    const L = (o: THREE.Object3D, x: number, y: number, z: number) => {
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.y += (y - o.rotation.y) * k;
      o.rotation.z += (z - o.rotation.z) * k;
    };
    let bodyY = 0, lean = 0;
    let lx = 0, rx = 0, alx = 0, arx = 0, alz = 0.08, arz = -0.08, flx = -0.15, frx = -0.15, headX = 0, headY = 0;
    const m = this.mode;
    if (m === 'walk' && speed > 0) {
      this.phase += dt * 9;
      const s = Math.sin(this.phase);
      lx = s * 0.55;
      rx = -s * 0.55;
      alx = -s * 0.5;
      arx = s * 0.5;
      flx = frx = -0.35;
      bodyY = Math.abs(Math.cos(this.phase)) * 0.045;
      lean = 0.08;
    } else if (m === 'build') {
      const t = this.modeT * 7;
      const hit = Math.sin(t);
      arx = 1.85 + hit * 0.8;
      frx = 0.25 + Math.max(0, hit) * 0.4;
      alx = 0.6;
      flx = 0.9;
      lean = 0.22;
      headX = 0.25;
      const cyc = Math.floor((t + Math.PI / 2) / (Math.PI * 2));
      if (cyc > this.hitCycle) {
        this.hitCycle = cyc;
        const p = this.lookAt ? this.lookAt.clone().setY(this.root.position.y + 0.35) : this.root.position.clone();
        this.onHammerHit(p);
      }
    } else if (m === 'wave') {
      arz = -2.6 + Math.sin(this.modeT * 12) * 0.35;
      frx = -0.2;
      headY = Math.sin(this.modeT * 3) * 0.15;
      bodyY = 0;
    } else if (m === 'cheer') {
      const j = Math.abs(Math.sin(this.modeT * 7));
      bodyY = j * 0.18;
      alz = 2.7;
      arz = -2.7;
      flx = frx = 0;
      lx = rx = -j * 0.3;
    } else if (m === 'think') {
      arx = 1.0;
      frx = 1.7;
      headX = -0.15;
      headY = 0.3;
    } else {
      // idle: breathe, glance around
      bodyY = Math.sin(time * 2) * 0.006;
      headY = Math.sin(time * 0.7) * 0.35;
      headX = Math.sin(time * 0.43) * 0.06;
    }
    this.body.position.y += (bodyY - this.body.position.y) * k;
    L(this.torso, lean, 0, 0);
    L(this.legL, lx, 0, 0);
    L(this.legR, rx, 0, 0);
    L(this.armL, alx, 0, alz);
    L(this.armR, arx, 0, arz);
    L(this.foreL, flx, 0, 0);
    L(this.foreR, frx, 0, 0);
    L(this.head, headX, headY, 0);
    this.torso.scale.y = 1 + Math.sin(time * 2) * 0.008;
  }
}
