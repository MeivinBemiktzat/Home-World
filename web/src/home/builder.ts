// Yosef the contractor: a 3D character who walks around the house (through the real doors),
// hammers when a renovation is bought, waves when tapped and cheers when a room is finished.
// He is drawn from the four hand-made character images (front / three-quarter / side / back):
// a card that always faces the camera and picks the image that matches the way he is facing.
import * as THREE from 'three';
import { RoomId, ROOM_BY_ID } from '../data/house';
import { roomAt, GROUND_Y } from './house';
import { ART } from '../assets/art';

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

const VIEWS = ['y_front', 'y_threequarter', 'y_side', 'y_back'] as const;
type View = (typeof VIEWS)[number];
const HEIGHT = 1.78;

export class Builder {
  root = new THREE.Group();
  /** turns towards the camera every frame (cylindrical billboard) */
  private bill = new THREE.Group();
  /** bob / tilt pivot at the feet */
  private pivot = new THREE.Group();
  private card: THREE.Mesh;
  private cardMat: THREE.MeshBasicMaterial;
  private hammer: THREE.Mesh;
  private tex = new Map<View, THREE.Texture>();
  private aspect = new Map<View, number>();
  private view: View = 'y_front';
  private mirror = 1;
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
  private curY = 0;
  private lookAt: THREE.Vector3 | null = null;
  camera: THREE.Camera | null = null;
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
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    this.cardMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, toneMapped: false });
    this.card = new THREE.Mesh(geo, this.cardMat);
    this.card.userData.builder = true;
    const loader = new THREE.TextureLoader();
    for (const v of VIEWS) {
      const t = loader.load(ART[v], (tx) => {
        const img = tx.image as HTMLImageElement;
        this.aspect.set(v, img.width / img.height);
        if (v === this.view) this.applyView();
      });
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.tex.set(v, t);
    }
    // a small hammer card, swung while building
    const hgeo = new THREE.PlaneGeometry(0.42, 0.42);
    hgeo.translate(0, 0.14, 0);
    const htex = loader.load(ART.ui_hammer);
    htex.colorSpace = THREE.SRGBColorSpace;
    this.hammer = new THREE.Mesh(hgeo, new THREE.MeshBasicMaterial({ map: htex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, toneMapped: false }));
    this.hammer.visible = false;
    this.pivot.add(this.card, this.hammer);
    this.bill.add(this.pivot);
    this.root.add(this.bill);
    // soft contact shadow blob
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.012;
    this.root.add(sh);
    this.root.userData.builder = true;
    this.root.position.set(-3.6, 0, 4.2);
    this.applyView();
  }

  private applyView() {
    this.cardMat.map = this.tex.get(this.view) || null;
    this.cardMat.needsUpdate = true;
    const a = this.aspect.get(this.view) || 0.58;
    this.card.scale.set(HEIGHT * a * this.mirror, HEIGHT, 1);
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
    let dy = this.faceY - this.curY;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.curY += dy * Math.min(1, dt * 9);
    this.orient();
    this.animate(dt, time, speed);
  }

  /** Turns the card to the camera and picks the image for his facing relative to it. */
  private orient() {
    const P = this.root.position;
    const cam = this.camera;
    const camAz = cam ? Math.atan2(cam.position.x - P.x, cam.position.z - P.z) : 0;
    this.bill.rotation.y = camAz;
    let rel = this.curY - camAz;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const ar = Math.abs(rel);
    const v: View = ar < Math.PI / 8 ? 'y_front' : ar < (3 * Math.PI) / 8 ? 'y_threequarter' : ar < (3 * Math.PI) / 4 ? 'y_side' : 'y_back';
    // the side & three-quarter images look to the right of the screen; mirror when he faces left
    const mirror = v === 'y_front' ? 1 : rel >= 0 ? 1 : -1;
    if (v !== this.view || mirror !== this.mirror) {
      this.view = v;
      this.mirror = mirror;
      this.applyView();
    }
  }

  private animate(dt: number, time: number, speed: number) {
    const k = Math.min(1, dt * 14);
    let y = 0, tilt = 0, sx = 1, sy = 1;
    const m = this.mode;
    const dir = this.mirror; // which screen side he faces
    if (m === 'walk' && speed > 0) {
      this.phase += dt * 10;
      y = Math.abs(Math.sin(this.phase)) * 0.07;
      tilt = Math.sin(this.phase) * 0.06;
    } else if (m === 'build') {
      const t = this.modeT * 7;
      const hit = Math.sin(t);
      tilt = -dir * (0.05 + Math.max(0, hit) * 0.06);
      sy = 1 - Math.max(0, -hit) * 0.03;
      sx = 1 + Math.max(0, -hit) * 0.02;
      // hammer swings in front of him
      const front = this.view === 'y_front' || this.view === 'y_back' ? 0.36 : 0.42 * dir;
      this.hammer.position.set(front, 0.95, 0.06);
      this.hammer.rotation.z = -dir * (0.3 + hit * 0.9);
      this.hammer.scale.x = dir;
      const cyc = Math.floor((t + Math.PI / 2) / (Math.PI * 2));
      if (cyc > this.hitCycle) {
        this.hitCycle = cyc;
        const p = this.lookAt ? this.lookAt.clone().setY(this.root.position.y + 0.35) : this.root.position.clone();
        this.onHammerHit(p);
      }
    } else if (m === 'wave') {
      tilt = Math.sin(this.modeT * 10) * 0.08;
      y = Math.abs(Math.sin(this.modeT * 5)) * 0.04;
    } else if (m === 'cheer') {
      const j = Math.abs(Math.sin(this.modeT * 7));
      y = j * 0.28;
      sy = 1 + j * 0.04;
      sx = 1 - j * 0.03;
    } else if (m === 'think') {
      tilt = Math.sin(this.modeT * 2) * 0.05;
    } else {
      // idle: breathe
      sy = 1 + Math.sin(time * 2.2) * 0.012;
      sx = 1 - Math.sin(time * 2.2) * 0.006;
    }
    const p = this.pivot;
    p.position.y += (y - p.position.y) * k;
    p.rotation.z += (tilt - p.rotation.z) * k;
    p.scale.x += (sx - p.scale.x) * k;
    p.scale.y += (sy - p.scale.y) * k;
  }
}
