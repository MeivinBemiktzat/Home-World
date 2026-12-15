// The 3D home view: renderer, sky, lighting, camera controls, cutaway walls, picking, placement,
// construction effects and thumbnail rendering.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Builder } from './builder';
import type { SkyId, HouseTheme } from '../data/houses';
import { CATALOG } from '../data/catalog';
import { House, GROUND_Y, buildItem } from './house';
import { ROOM_BY_ID, RoomId, SLOT_BY_ID, SlotDef } from '../data/house';
import { radialGlow, setTextureQuality } from './textures';
import { ease, clamp } from '../core/util';
import { store } from '../core/state';

const SKY_PRESETS: Record<SkyId, { top: string; mid: string; bottom: string; fog: string; sun: string; sunI: number; sunPos: [number, number, number]; hemiSky: string; hemiGround: string }> = {
  day: { top: '#5a9fe0', mid: '#a9d4f5', bottom: '#f3ead8', fog: '#cfe3f2', sun: '#fff1dc', sunI: 2.6, sunPos: [14, 22, 12], hemiSky: '#d6ecff', hemiGround: '#8c7a5c' },
  morning: { top: '#6fa8e8', mid: '#cfe2f2', bottom: '#fbe7d0', fog: '#e3e6ea', sun: '#ffe6c8', sunI: 2.4, sunPos: [20, 14, 16], hemiSky: '#e6eefc', hemiGround: '#8c7a5c' },
  golden: { top: '#5b8fd0', mid: '#f3cf9a', bottom: '#f7d9a8', fog: '#f0d6ae', sun: '#ffd29a', sunI: 2.7, sunPos: [-16, 12, 14], hemiSky: '#ffe9c8', hemiGround: '#8a6e52' },
  sunset: { top: '#3d5a9c', mid: '#f19a6a', bottom: '#f6c08a', fog: '#e8b58e', sun: '#ffb27a', sunI: 2.5, sunPos: [-20, 9, 10], hemiSky: '#ffd9c0', hemiGround: '#7a5a4a' },
  clear: { top: '#2f86e0', mid: '#8cc8f2', bottom: '#eaf2f6', fog: '#cfe6f6', sun: '#ffffff', sunI: 2.8, sunPos: [10, 26, 8], hemiSky: '#dcefff', hemiGround: '#8c7a5c' },
};

export type Pick = { kind: 'slot'; id: string } | { kind: 'extra'; id: string } | { kind: 'builder'; id: string } | null;

interface Spark {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  max: number;
  grow: number;
}

export class HomeView {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  house = new House();
  builder = new Builder();
  sun!: THREE.DirectionalLight;
  hemi!: THREE.HemisphereLight;
  private skyMat!: THREE.ShaderMaterial;
  lampPool: THREE.PointLight[] = [];
  active = false;
  private raf = 0;
  private clock = new THREE.Clock();
  private time = 0;
  private sparks: Spark[] = [];
  private camAnim: { from: any; to: any; t: number; dur: number; done: () => void } | null = null;
  focusRoom: RoomId | 'house' = 'house';
  exterior = false;
  onPick: (p: Pick) => void = () => {};
  onFrame: () => void = () => {};
  private pointer = { x: 0, y: 0, t: 0, down: false, moved: false };
  private raycaster = new THREE.Raycaster();
  selected: THREE.Object3D | null = null;
  private selRing: THREE.Mesh;
  editMode = false;
  private dragging = false;
  private dragOffset = new THREE.Vector3();
  dragBounds: { min: [number, number]; max: [number, number] } | null = null;
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private thumbCache = new Map<string, string>();
  private thumbScene = new THREE.Scene();
  private thumbCam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  quality: 'low' | 'medium' | 'high' = 'high';

  constructor(public canvas: HTMLCanvasElement) {
    this.quality = store.s.settings.quality;
    const q = this.quality;
    setTextureQuality(q === 'low' ? 256 : 512, q === 'low' ? 2 : 8);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', alpha: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    this.camera.position.set(0, 14, 24);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 42;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = 1.38;
    this.controls.screenSpacePanning = false;
    this.controls.rotateSpeed = 0.6;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.8;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.target.set(0, 0.5, 1);
    this.setupEnvironment();
    this.setupLights();
    this.scene.add(this.house.root);
    this.scene.add(this.builder.root);
    this.builder.homeRoom = () => this.focusRoom;
    this.builder.isFree = (x, z) => this.isFloorFree(x, z);
    this.builder.camera = this.camera;
    this.builder.onTeleport = (from, to) => {
      this.dustPoof(from.clone().setY(from.y + 0.3), 10, 1);
      this.dustPoof(to.clone().setY(to.y + 0.3), 14, 1.2);
    };
    const ringGeo = new THREE.RingGeometry(0.9, 1.0, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.selRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.9, depthWrite: false }));
    this.selRing.visible = false;
    this.selRing.renderOrder = 10;
    this.scene.add(this.selRing);
    this.bindPointer();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.loop = this.loop.bind(this);
    // thumbnail studio
    this.thumbScene.add(new THREE.HemisphereLight('#ffffff', '#b0a090', 1.6));
    const tl = new THREE.DirectionalLight('#fff4e0', 2.2);
    tl.position.set(3, 5, 4);
    this.thumbScene.add(tl);
  }

  /** Shows a house: landscape, sky, shell, furniture and decor. */
  loadHouse(theme: HouseTheme, state: { slots: Record<string, { v: string; x?: number; z?: number; r?: number }>; finishes: Record<string, string>; extras: { uid: string; item: string; room: RoomId; x: number; z: number; r: number }[] }, studyBuilt: boolean) {
    this.select(null);
    for (const uid of [...this.house.extraObjects.keys()]) this.house.removeExtra(uid);
    this.house.clearSlots();
    this.house.theme = theme;
    this.applySky(theme.sky);
    this.house.buildShell(state.finishes, studyBuilt);
    this.house.syncAll(state);
    this.builder.studyBuilt = studyBuilt;
    this.builder.placeIn('living');
  }

  /** Sky colours, fog and sunlight for a house's location / time of day. */
  applySky(id: SkyId) {
    const p = SKY_PRESETS[id] || SKY_PRESETS.day;
    const u = this.skyMat.uniforms;
    u.top.value.set(p.top);
    u.mid.value.set(p.mid);
    u.bottom.value.set(p.bottom);
    u.sunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
    (this.scene.fog as THREE.Fog).color.set(p.fog);
    this.sun.color.set(p.sun);
    this.sun.intensity = p.sunI;
    this.sun.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
  }

  private setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = env;
    (this.scene as any).environmentIntensity = 0.55;
    this.thumbScene.environment = env;
    // sky dome with gradient shader + sun glow
    const skyGeo = new THREE.SphereGeometry(180, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#5a9fe0') },
        mid: { value: new THREE.Color('#a9d4f5') },
        bottom: { value: new THREE.Color('#f3ead8') },
        sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; varying vec3 vDir;
        void main(){ float h = vDir.y; vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.6)) : mix(mid, bottom, pow(-h,0.4));
        float s = max(dot(vDir, sunDir), 0.0); c += vec3(1.0,0.9,0.7) * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.25);
        gl_FragColor = vec4(c, 1.0); }`,
    });
    this.skyMat = skyMat;
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.renderOrder = -1;
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog('#cfe3f2', 45, 140);
    // drifting clouds
    const cloudTex = radialGlow('#ffffff');
    const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Sprite(cloudMat);
        s.scale.set(10 + Math.random() * 8, 5 + Math.random() * 3, 1);
        s.position.set((k - 2) * 4 + Math.random() * 2, Math.random() * 2, Math.random() * 2);
        g.add(s);
      }
      const a = (i / 14) * Math.PI * 2;
      g.position.set(Math.cos(a) * 110, 30 + Math.random() * 25, Math.sin(a) * 110);
      g.userData.cloud = a;
      this.scene.add(g);
    }
  }

  private setupLights() {
    this.hemi = new THREE.HemisphereLight('#d6ecff', '#8c7a5c', 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff1dc', 2.6);
    this.sun.position.set(14, 22, 12);
    this.sun.castShadow = true;
    const size = this.quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size);
    const sc = this.sun.shadow.camera;
    sc.left = -20;
    sc.right = 20;
    sc.top = 20;
    sc.bottom = -20;
    sc.near = 1;
    sc.far = 70;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target);
    // fixed pool of lamp lights (keeps shader count constant)
    const n = this.quality === 'low' ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight('#ffd9a0', 0, 5, 2);
      this.lampPool.push(l);
      this.scene.add(l);
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h;
    // portrait screens need a wider vertical fov to fit the house
    this.camera.fov = w < h ? 55 : 42;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.canvas.style.visibility = 'visible';
    this.clock.getDelta();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.canvas.style.visibility = 'hidden';
  }

  private loop() {
    if (!this.active) return;
    const dt = Math.min(0.1, this.clock.getDelta());
    this.time += dt;
    this.updateCamera(dt);
    this.controls.update();
    this.clampTarget();
    this.updateCutaway();
    this.house.update(dt, this.time);
    this.builder.studyBuilt = this.house.studyBuilt;
    this.builder.update(dt, this.time);
    this.updateLamps();
    this.updateSparks(dt);
    this.scene.traverse((o) => {
      if (o.userData.cloud !== undefined) {
        o.userData.cloud += dt * 0.005;
        const a = o.userData.cloud;
        o.position.x = Math.cos(a) * 110;
        o.position.z = Math.sin(a) * 110;
      }
    });
    if (this.selected && this.selRing.visible) {
      this.selRing.position.set(this.selected.position.x, this.selected.position.y + 0.02, this.selected.position.z);
      const s = 1 + Math.sin(this.time * 5) * 0.06;
      const r = (this.selected.userData.radius || 0.8) * s;
      this.selRing.scale.set(r, 1, r);
    }
    this.onFrame();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  }

  private clampTarget() {
    const t = this.controls.target;
    const cx = clamp(t.x, -14, 14), cz = clamp(t.z, -10, 16), cy = clamp(t.y, 0, 3);
    if (cx !== t.x || cz !== t.z || cy !== t.y) {
      const d = new THREE.Vector3(cx - t.x, cy - t.y, cz - t.z);
      t.add(d);
      this.camera.position.add(d);
    }
  }

  // ------------------------------------------------------------------ cutaway walls

  private updateCutaway() {
    const t = this.controls.target;
    const dir = new THREE.Vector3().subVectors(this.camera.position, t);
    dir.y = 0;
    dir.normalize();
    for (const w of this.house.walls) {
      let target = 1;
      if (!this.exterior) {
        const n = w.axis === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
        const align = Math.abs(n.dot(dir));
        const v = new THREE.Vector3(w.center.x - t.x, 0, w.center.z - t.z);
        const ahead = v.dot(dir);
        if (align > 0.42 && ahead > 0.4) target = 0.12;
        // looking steeply down: lower everything a little for a dollhouse look
        const polar = this.controls.getPolarAngle();
        if (polar < 0.5 && target === 1) target = 0.6;
      }
      w.target = target;
    }
  }

  setExterior(v: boolean) {
    this.exterior = v;
    this.house.setRoofVisible(v);
  }

  // ------------------------------------------------------------------ lamps

  private updateLamps() {
    const t = this.controls.target;
    const markers = this.house.lampMarkers
      .filter((m) => m.obj.visible && m.obj.parent)
      .map((m) => {
        const p = m.obj.localToWorld(m.local.clone());
        return { m, p, d: p.distanceToSquared(t) };
      })
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.lampPool.length; i++) {
      const l = this.lampPool[i];
      const mk = markers[i];
      if (mk && mk.d < 120) {
        l.position.copy(mk.p);
        l.color.copy(mk.m.color);
        let inten = mk.m.intensity * (mk.m.night ? 0.6 : 1.4);
        if ((mk.m.obj as any).userData?.flickerLight) inten *= 0.85 + Math.sin(this.time * 17) * 0.1;
        l.intensity = inten;
        l.distance = 5;
      } else l.intensity = 0;
    }
  }

  // ------------------------------------------------------------------ camera

  private sph(target: THREE.Vector3, dist: number, az: number, polar: number) {
    return new THREE.Vector3(target.x + dist * Math.sin(polar) * Math.sin(az), target.y + dist * Math.cos(polar), target.z + dist * Math.sin(polar) * Math.cos(az));
  }

  flyTo(target: THREE.Vector3, dist: number, az: number, polar: number, dur = 1.1): Promise<void> {
    const to = { target: target.clone(), pos: this.sph(target, dist, az, polar) };
    const from = { target: this.controls.target.clone(), pos: this.camera.position.clone() };
    const prev = this.camAnim;
    this.camAnim = null;
    prev?.done();
    if (!this.active) {
      this.controls.target.copy(to.target);
      this.camera.position.copy(to.pos);
      return Promise.resolve();
    }
    return new Promise((done) => {
      this.camAnim = { from, to, t: 0, dur, done };
    });
  }

  private updateCamera(dt: number) {
    const a = this.camAnim;
    if (!a) return;
    a.t += dt;
    const k = ease.inOutCubic(Math.min(1, a.t / a.dur));
    this.controls.target.lerpVectors(a.from.target, a.to.target, k);
    // arc the camera a little for a cinematic move
    const p = new THREE.Vector3().lerpVectors(a.from.pos, a.to.pos, k);
    p.y += Math.sin(k * Math.PI) * 2.5;
    this.camera.position.copy(p);
    if (a.t >= a.dur) {
      this.camAnim = null;
      a.done();
    }
  }

  focus(room: RoomId | 'house', instant = false) {
    this.focusRoom = room;
    if (room === 'house') return this.flyTo(new THREE.Vector3(this.camera.aspect < 1 ? 1.5 : 0, 0.3, 0.5), this.camera.aspect < 1 ? 40 : 23, 0.28, 0.92, instant ? 0.01 : 1.2);
    const r = ROOM_BY_ID[room];
    const mobile = this.camera.aspect < 1;
    return this.flyTo(new THREE.Vector3(...r.focus), r.dist * (mobile ? 1.25 : 1), r.azimuth, r.polar, instant ? 0.01 : 1.1);
  }

  focusPoint(x: number, z: number, y = 0.5, dist = 6.5) {
    const az = Math.atan2(this.camera.position.x - this.controls.target.x, this.camera.position.z - this.controls.target.z);
    return this.flyTo(new THREE.Vector3(x, y, z), dist * (this.camera.aspect < 1 ? 1.3 : 1), az, 0.95, 0.9);
  }

  // ------------------------------------------------------------------ picking & dragging

  private bindPointer() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      this.pointer = { x: e.clientX, y: e.clientY, t: performance.now(), down: true, moved: false };
      if (this.editMode && this.selected && this.hitsObject(e, this.selected)) {
        this.dragging = true;
        this.controls.enabled = false;
        const p = this.floorPoint(e);
        if (p) this.dragOffset.set(this.selected.position.x - p.x, 0, this.selected.position.z - p.z);
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.pointer.down) return;
      if (Math.hypot(e.clientX - this.pointer.x, e.clientY - this.pointer.y) > 8) this.pointer.moved = true;
      if (this.dragging && this.selected) {
        const p = this.floorPoint(e);
        if (p) {
          let x = p.x + this.dragOffset.x, z = p.z + this.dragOffset.z;
          if (this.dragBounds) {
            const r = Math.min(0.5, (this.selected.userData.radius || 0.5) * 0.6);
            x = clamp(x, this.dragBounds.min[0] + r, this.dragBounds.max[0] - r);
            z = clamp(z, this.dragBounds.min[1] + r, this.dragBounds.max[1] - r);
          }
          this.selected.position.x = x;
          this.selected.position.z = z;
        }
      }
    });
    const up = (e: PointerEvent) => {
      const wasDrag = this.dragging;
      this.dragging = false;
      this.controls.enabled = true;
      if (!this.pointer.down) return;
      this.pointer.down = false;
      if (wasDrag) return;
      if (this.pointer.moved || performance.now() - this.pointer.t > 450) return;
      this.onPick(this.pick(e));
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => {
      this.dragging = false;
      this.controls.enabled = true;
      this.pointer.down = false;
    });
  }

  private ndc(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private floorPoint(e: PointerEvent) {
    this.raycaster.setFromCamera(this.ndc(e), this.camera);
    this.floorPlane.constant = -(this.selected?.position.y ?? 0);
    const p = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.floorPlane, p) ? p : null;
  }

  private hitsObject(e: PointerEvent, obj: THREE.Object3D) {
    this.raycaster.setFromCamera(this.ndc(e), this.camera);
    return this.raycaster.intersectObject(obj, true).length > 0;
  }

  /** True when no furniture stands at this floor spot (used for Yosef's walks). */
  isFloorFree(x: number, z: number) {
    const check = (o: THREE.Object3D) => {
      const id = o.userData.itemId as string;
      if (!id || id === 'nothing' || id.startsWith('rug') || id.startsWith('curt') || id.startsWith('art')) return true;
      const r = (CATALOG[id]?.radius || 0.6) + 0.45;
      return Math.hypot(o.position.x - x, o.position.z - z) > r;
    };
    for (const o of this.house.slotObjects.values()) if (!check(o)) return false;
    for (const o of this.house.extraObjects.values()) if (!check(o)) return false;
    return true;
  }

  pick(e: PointerEvent): Pick {
    this.raycaster.setFromCamera(this.ndc(e), this.camera);
    if (this.builder.root.visible && this.raycaster.intersectObject(this.builder.root, true).length) return { kind: 'builder', id: 'yosef' };
    const objs = [...this.house.slotsGroup.children, ...this.house.extrasGroup.children].filter((o) => o.visible);
    const hits = this.raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.slotId && !o.userData.extraUid) o = o.parent;
      if (!o) continue;
      if (o.userData.extraUid) return { kind: 'extra', id: o.userData.extraUid };
      if (o.userData.slotId && o.userData.itemId !== 'nothing') return { kind: 'slot', id: o.userData.slotId };
    }
    return null;
  }

  select(obj: THREE.Object3D | null, radius = 0.8) {
    this.selected = obj;
    if (obj) {
      obj.userData.radius = radius;
      this.selRing.visible = true;
    } else this.selRing.visible = false;
  }

  // ------------------------------------------------------------------ effects

  sparkle(pos: THREE.Vector3, count = 30, color = '#fff3b0', spread = 1.2) {
    const mat = new THREE.SpriteMaterial({ map: radialGlow(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color });
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(mat.clone());
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread, (Math.random() - 0.5) * spread));
      const sz = 0.15 + Math.random() * 0.25;
      s.scale.set(sz, sz, 1);
      this.scene.add(s);
      this.sparks.push({ sprite: s, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 2), life: 1 + Math.random() * 0.6, max: 1.6, grow: 0 });
    }
  }

  dustPoof(pos: THREE.Vector3, count = 16, spread = 1.4) {
    const mat = new THREE.SpriteMaterial({ map: radialGlow('#d8cdbb'), transparent: true, depthWrite: false, opacity: 0.8 });
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(mat.clone());
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * spread, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * spread));
      const sz = 0.6 + Math.random() * 0.6;
      s.scale.set(sz, sz, 1);
      this.scene.add(s);
      this.sparks.push({ sprite: s, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.4 + Math.random() * 0.6, (Math.random() - 0.5) * 1.5), life: 1.2, max: 1.2, grow: 1.2 });
    }
  }

  private updateSparks(dt: number) {
    for (const s of this.sparks) {
      s.life -= dt;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.vel.y -= dt * (s.grow ? 0 : 2.5);
      const k = Math.max(0, s.life / s.max);
      (s.sprite.material as THREE.SpriteMaterial).opacity = k;
      if (s.grow) s.sprite.scale.multiplyScalar(1 + dt * s.grow);
    }
    const dead = this.sparks.filter((s) => s.life <= 0);
    for (const d of dead) {
      this.scene.remove(d.sprite);
      d.sprite.material.dispose();
    }
    if (dead.length) this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  /** Animated swap of a slot's model: old shrinks in a dust cloud, new one drops in with sparkles. */
  async constructSlot(slot: SlotDef, itemId: string, place?: { x?: number; z?: number; r?: number }) {
    const old = this.house.slotObjects.get(slot.id);
    const pos = new THREE.Vector3(place?.x ?? slot.pos[0], slot.room === 'garden' ? GROUND_Y : 0, place?.z ?? slot.pos[1]);
    if (old) {
      this.dustPoof(pos.clone(), 18, 1.6);
      await this.animateScale(old, 1, 0.01, 0.35);
    }
    const obj = this.house.setSlot(slot, itemId, place);
    obj.scale.setScalar(0.01);
    obj.position.y += 1.2;
    const y0 = obj.position.y - 1.2;
    await new Promise<void>((res) => {
      const t0 = performance.now();
      const step = () => {
        const t = (performance.now() - t0) / 1000;
        const k = Math.min(1, t / 0.6);
        obj.scale.setScalar(Math.max(0.01, ease.outBack(k)));
        obj.position.y = y0 + (1 - ease.outBounce(k)) * 1.2;
        if (k < 1) requestAnimationFrame(step);
        else res();
      };
      step();
    });
    this.sparkle(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), 40, '#fff3b0', 2);
    return obj;
  }

  animateScale(obj: THREE.Object3D, from: number, to: number, dur: number) {
    return new Promise<void>((res) => {
      const t0 = performance.now();
      const step = () => {
        const t = (performance.now() - t0) / 1000;
        const k = Math.min(1, t / dur);
        obj.scale.setScalar(from + (to - from) * ease.inOutCubic(k));
        if (k < 1) requestAnimationFrame(step);
        else res();
      };
      step();
    });
  }

  // ------------------------------------------------------------------ thumbnails

  /** Renders a catalog item to a transparent PNG data URL (cached). */
  thumbnail(itemId: string, size = 160): string {
    const hit = this.thumbCache.get(itemId);
    if (hit) return hit;
    const obj = buildItem(itemId);
    obj.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight) o.visible = false;
    });
    this.thumbScene.add(obj);
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const sz = box.getSize(new THREE.Vector3());
    const r = Math.max(sz.x, sz.y, sz.z, 0.3);
    const dist = r * 2.3;
    this.thumbCam.position.set(center.x + dist * 0.55, center.y + dist * 0.45, center.z + dist * 0.8);
    this.thumbCam.lookAt(center);
    const R = this.renderer;
    const pr = R.getPixelRatio();
    const prevTarget = R.getRenderTarget();
    R.setRenderTarget(null);
    const H = R.domElement.height;
    const px = Math.round(size * pr);
    R.setScissorTest(true);
    R.setViewport(0, 0, size, size);
    R.setScissor(0, 0, size, size);
    R.setClearColor(0x000000, 0);
    R.clear(true, true, true);
    const shadows = R.shadowMap.enabled;
    R.shadowMap.enabled = false;
    R.render(this.thumbScene, this.thumbCam);
    R.shadowMap.enabled = shadows;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(R.domElement, 0, H - px, px, px, 0, 0, size, size);
    R.setScissorTest(false);
    const w = R.domElement.width / pr, h = R.domElement.height / pr;
    R.setViewport(0, 0, w, h);
    R.setRenderTarget(prevTarget);
    this.thumbScene.remove(obj);
    const url = c.toDataURL('image/png');
    this.thumbCache.set(itemId, url);
    if (this.active) R.render(this.scene, this.camera);
    return url;
  }

  /** Screen position of a world point (for UI anchors). */
  toScreen(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, visible: v.z < 1 };
  }

  slotWorldPos(slotId: string) {
    const o = this.house.slotObjects.get(slotId);
    const s = SLOT_BY_ID[slotId];
    if (o) {
      const box = new THREE.Box3().setFromObject(o);
      if (!box.isEmpty()) return box.getCenter(new THREE.Vector3());
      return o.position.clone().add(new THREE.Vector3(0, 0.6, 0));
    }
    return new THREE.Vector3(s.pos[0], 0.6, s.pos[1]);
  }
}
