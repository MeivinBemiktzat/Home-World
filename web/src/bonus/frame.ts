// Shared shell for every bonus mini-game: full-screen overlay, intro card, 3-2-1 countdown,
// HUD (timer bar / score / target / quit), quit confirmation and the end card.
// Also small helpers the games share: a pausable RAF loop, a DPR-aware canvas and sprite drawing.
import { ART, sprite, artImage, yosef, Mood } from '../assets/art';
import { h } from '../ui/dom';
import { sfx } from '../core/audio';
import type { BonusResult } from './index';

// ------------------------------------------------------------------ game contract

export interface Hud {
  /** frac 0..1 of time left (null hides the bar); secs shown as text when given. */
  time(frac: number | null, secs?: number): void;
  score(v: number | string): void;
  /** Target / secondary pill (null hides it). */
  target(v: string | null, icon?: string): void;
  /** Floating text in stage coordinates (CSS px). */
  float(text: string, x: number, y: number, color?: string): void;
}

export interface GameCtx {
  stage: HTMLElement;
  hud: Hud;
  /** 0..1, already raised a bit for special challenges */
  d: number;
  special: boolean;
  /** Ends the game; the end card appears after delayMs (game keeps rendering meanwhile). */
  finish(r: BonusResult, delayMs?: number, lostTitle?: string): void;
}

export interface Game {
  pause(paused: boolean): void;
  destroy(): void;
  /** Snapshot of the game state for automated tests (window.__bonusDebug). */
  debug?(): unknown;
}

export type GameStart = (ctx: GameCtx) => Game;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export const stars3 = (n: number) => clamp(Math.round(n), 0, 3) as 0 | 1 | 2 | 3;
export const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

/** requestAnimationFrame loop with capped, time-based dt. Stopped while paused. */
export class Loop {
  private raf = 0;
  private last = 0;
  private running = false;
  private paused = false;
  constructor(private tick: (dt: number) => void) {}
  start() {
    this.running = true;
    this.kick();
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else this.kick();
  }
  private kick() {
    if (!this.running || this.paused || this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }
  private frame = (now: number) => {
    this.raf = 0;
    if (!this.running || this.paused) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.tick(dt);
    if (this.running && !this.paused && !this.raf) this.raf = requestAnimationFrame(this.frame);
  };
}

/** A canvas filling `host`, kept at devicePixelRatio (capped at 2). Drawing happens in CSS px. */
export class Stage2D {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w = 1;
  h = 1;
  private ro: ResizeObserver | null = null;
  private onWin = () => this.resize();
  constructor(host: HTMLElement, private onResize?: (w: number, h: number) => void) {
    this.canvas = h('canvas', { class: 'bn-canvas' });
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    if ('ResizeObserver' in window) {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(host);
    }
    window.addEventListener('resize', this.onWin);
    // first measure is silent: the game calls its own layout once `st` is assigned
    this.resize(true);
  }
  resize(silent = false) {
    const r = this.canvas.parentElement!.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), hh = Math.max(1, Math.round(r.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && hh === this.h && this.canvas.width === Math.round(w * dpr)) return;
    this.w = w;
    this.h = hh;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(hh * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingQuality = 'high';
    if (!silent) this.onResize?.(w, hh);
  }
  /** Pointer position in canvas CSS px. */
  pos(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  destroy() {
    this.ro?.disconnect();
    window.removeEventListener('resize', this.onWin);
    this.canvas.remove();
  }
}

/** Draws a preloaded sprite centred at (x,y), fitted in a size×size box. */
export function drawSprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, rot = 0, alpha = 1) {
  const im = artImage(name);
  if (!im) return;
  const ar = im.naturalWidth / im.naturalHeight;
  const w = ar >= 1 ? size : size * ar, hh = ar >= 1 ? size / ar : size;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(im, -w / 2, -hh / 2, w, hh);
  ctx.restore();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number) {
  r = Math.min(r, w / 2, hh / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hh, r);
  ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Simple particle burst for canvas games. */
export class Particles {
  list: { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string }[] = [];
  burst(x: number, y: number, colors: string[], n = 12, speed = 220, size = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      const life = 0.45 + Math.random() * 0.4;
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life, max: life, r: size * (0.6 + Math.random() * 0.8), c: pick(colors) });
    }
    if (this.list.length > 220) this.list.splice(0, this.list.length - 220);
  }
  update(dt: number, gravity = 600) {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/** setTimeout-style wait that does not advance while `isPaused()` is true. */
export function pausableWait(ms: number, isPaused: () => boolean, isDead: () => boolean): Promise<void> {
  return new Promise((res) => {
    let left = ms;
    let last = performance.now();
    const step = () => {
      const now = performance.now();
      if (!isPaused()) left -= now - last;
      last = now;
      if (left <= 0 || isDead()) res();
      else setTimeout(step, Math.min(50, Math.max(5, left)));
    };
    setTimeout(step, Math.min(50, ms));
  });
}

// ------------------------------------------------------------------ the overlay frame

export interface IntroInfo {
  name: string;
  icon: string;
  rules: string;
  goal: string;
  theme: string; // css class suffix for background
  special: boolean;
}

type Phase = 'intro' | 'countdown' | 'play' | 'end' | 'closed';

export class Frame {
  root: HTMLElement;
  stage: HTMLElement;
  phase: Phase = 'intro';
  private hudEl: HTMLElement;
  private bar: HTMLElement;
  private barFill: HTMLElement;
  private barText: HTMLElement;
  private scoreEl: HTMLElement;
  private targetWrap: HTMLElement;
  private targetEl: HTMLElement;
  private targetIcon: HTMLImageElement;
  private layer: HTMLElement; // cards / countdown / confirm
  private confirmEl: HTMLElement | null = null;
  private pauseReasons = new Set<string>();
  private quitResolve: (() => void) | null = null;
  /** Resolves when the player quits (✕ / back). */
  readonly quitted: Promise<void>;
  onPauseChange: (paused: boolean) => void = () => {};
  private endResolve: (() => void) | null = null;
  private introResolve: ((go: boolean) => void) | null = null;

  readonly hud: Hud;

  constructor(private info: IntroInfo) {
    this.quitted = new Promise((r) => (this.quitResolve = r));
    const quitBtn = h('button', { class: 'bn-quit', 'aria-label': 'יציאה', onclick: () => this.askQuit() }, '✕');
    this.barFill = h('div', { class: 'bn-bar-fill' });
    this.barText = h('div', { class: 'bn-bar-text' });
    this.bar = h('div', { class: 'bn-bar' }, sprite('r_hourglass', 26, { position: 'absolute', insetInlineStart: '-6px', top: '50%', transform: 'translateY(-50%)', zIndex: '2' }), h('div', { class: 'bn-bar-track' }, this.barFill), this.barText);
    this.scoreEl = h('span', {}, '0');
    this.targetEl = h('span', {}, '');
    this.targetIcon = sprite('ui_target', 22);
    this.targetWrap = h('div', { class: 'bn-pill bn-target' }, this.targetIcon, this.targetEl);
    this.hudEl = h(
      'div',
      { class: 'bn-hud' },
      h('div', { class: 'bn-hud-title' }, sprite(info.icon, 30), h('span', {}, info.name)),
      h('div', { class: 'bn-pill bn-score' }, sprite('ui_star', 22), this.scoreEl),
      this.targetWrap,
      this.bar,
      quitBtn,
    );
    this.stage = h('div', { class: 'bn-stage' });
    this.layer = h('div', { class: 'bn-layer' });
    this.root = h('div', { class: `bn-root bn-theme-${info.theme}` }, h('div', { class: 'bn-bg' }), this.hudEl, this.stage, this.layer);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.appendChild(this.root);
    this.hudEl.classList.add('bn-hud-pre');
    this.targetWrap.style.display = 'none';
    this.bar.style.display = 'none';

    const floatLayer = this.stage;
    this.hud = {
      time: (frac, secs) => {
        if (frac === null) {
          this.bar.style.display = 'none';
          return;
        }
        this.bar.style.display = '';
        const f = clamp(frac, 0, 1);
        this.barFill.style.transform = `scaleX(${f})`;
        this.barFill.classList.toggle('bn-low', f < 0.25);
        this.barText.textContent = secs === undefined ? '' : String(Math.ceil(Math.max(0, secs)));
      },
      score: (v) => {
        const s = String(v);
        if (this.scoreEl.textContent !== s) {
          this.scoreEl.textContent = s;
          this.scoreEl.parentElement!.classList.remove('bn-bump');
          void this.scoreEl.parentElement!.offsetWidth;
          this.scoreEl.parentElement!.classList.add('bn-bump');
        }
      },
      target: (v, icon) => {
        this.targetWrap.style.display = v === null ? 'none' : '';
        if (v !== null) this.targetEl.textContent = v;
        if (icon && ART[icon]) this.targetIcon.src = ART[icon];
      },
      float: (text, x, y, color = '#fff') => {
        const el = h('div', { class: 'bn-float', style: { left: x + 'px', top: y + 'px', color } }, text);
        floatLayer.appendChild(el);
        setTimeout(() => el.remove(), 900);
      },
    };
  }

  get paused() {
    return this.pauseReasons.size > 0;
  }
  get closed() {
    return this.phase === 'closed';
  }

  setPause(reason: string, on: boolean) {
    const was = this.paused;
    if (on) this.pauseReasons.add(reason);
    else this.pauseReasons.delete(reason);
    if (was !== this.paused) this.onPauseChange(this.paused);
  }

  wait(ms: number) {
    return pausableWait(ms, () => this.paused, () => this.closed);
  }

  // ---------------------------------------------------------------- intro

  intro(): Promise<boolean> {
    const i = this.info;
    return new Promise((res) => {
      this.introResolve = res;
      const card = h(
        'div',
        { class: 'bn-card bn-intro' + (i.special ? ' bn-special' : '') },
        i.special ? h('div', { class: 'bn-ribbon' }, sprite('r_wheel', 26), h('span', {}, 'אתגר מיוחד'), sprite('r_wheel', 26)) : null,
        h('img', { class: 'bn-yosef', src: yosef(i.special ? 'cheer' : 'point'), alt: '', draggable: 'false' }),
        h(
          'div',
          { class: 'bn-card-body' },
          h('div', { class: 'bn-card-icon' }, sprite(i.icon, 64)),
          h('div', { class: 'bn-card-title' }, i.name),
          h('div', { class: 'bn-rules' }, i.rules),
          h('div', { class: 'bn-goal' }, sprite('ui_target', 22), h('span', {}, i.goal)),
          i.special ? h('div', { class: 'bn-special-note' }, 'נצחון באתגר = סיבוב בגלגל המזל!') : null,
          h('button', { class: 'btn big green bn-go', onclick: () => this.closeIntro(true) }, 'התחל'),
        ),
      );
      this.showCard(card);
    });
  }

  private closeIntro(go: boolean) {
    const r = this.introResolve;
    if (!r) return;
    this.introResolve = null;
    this.clearLayer();
    r(go);
  }

  // ---------------------------------------------------------------- countdown

  async countdown() {
    this.phase = 'countdown';
    this.hudEl.classList.remove('bn-hud-pre');
    for (const t of ['3', '2', '1', 'צא!']) {
      if (this.closed) return;
      this.layer.replaceChildren(h('div', { class: 'bn-count' + (t.length > 1 ? ' bn-count-go' : '') }, t));
      this.layer.classList.add('bn-show', 'bn-clear');
      if (t.length > 1) sfx.whoosh();
      else sfx.pop();
      await this.wait(t.length > 1 ? 450 : 650);
    }
    this.clearLayer();
    if (!this.closed) this.phase = 'play';
  }

  // ---------------------------------------------------------------- quit confirmation

  /** ✕ button / Android back. */
  askQuit() {
    if (this.phase === 'closed') return;
    if (this.phase === 'intro') {
      this.closeIntro(false);
      this.quit();
      return;
    }
    if (this.phase === 'end') {
      this.closeEnd();
      return;
    }
    if (this.confirmEl) {
      this.closeConfirm();
      return;
    }
    this.setPause('confirm', true);
    this.confirmEl = h(
      'div',
      { class: 'bn-confirm-wrap' },
      h(
        'div',
        { class: 'bn-card bn-confirm' },
        h('img', { class: 'bn-yosef-s', src: yosef('confused'), alt: '', draggable: 'false' }),
        h('div', { class: 'bn-card-title' }, 'לצאת מהמשחק?'),
        h('div', { class: 'bn-rules' }, 'אם תצא עכשיו, לא תקבל את הפרס.'),
        h('div', { class: 'bn-row' }, h('button', { class: 'btn green', onclick: () => this.closeConfirm() }, 'המשך לשחק'), h('button', { class: 'btn red', onclick: () => this.quit() }, 'יציאה')),
      ),
    );
    this.root.appendChild(this.confirmEl);
  }

  private closeConfirm() {
    this.confirmEl?.remove();
    this.confirmEl = null;
    this.setPause('confirm', false);
  }

  quit() {
    if (this.phase === 'closed') return;
    this.confirmEl?.remove();
    this.confirmEl = null;
    this.phase = 'closed';
    this.quitResolve?.();
  }

  // ---------------------------------------------------------------- end card

  end(r: BonusResult, scoreLabel: string, lostTitle = 'נגמר הזמן…'): Promise<void> {
    this.phase = 'end';
    this.confirmEl?.remove();
    this.confirmEl = null;
    if (r.win) sfx.win();
    else sfx.lose();
    const mood: Mood = !r.win ? 'sad' : r.stars >= 3 ? 'cheer' : r.stars === 2 ? 'thumbs' : 'smile';
    const starsRow = h('div', { class: 'bn-stars' });
    for (let k = 0; k < 3; k++) {
      const s = sprite('ui_star', 56);
      s.classList.add('bn-star');
      if (k >= r.stars) s.classList.add('bn-star-off');
      else s.style.animationDelay = 0.25 + k * 0.28 + 's';
      starsRow.appendChild(s);
    }
    for (let k = 0; k < r.stars; k++) setTimeout(() => !this.closed && sfx.star(), 300 + k * 280);
    const card = h(
      'div',
      { class: 'bn-card bn-end' + (r.win ? ' bn-won' : ' bn-lost') + (this.info.special ? ' bn-special' : '') },
      this.info.special ? h('div', { class: 'bn-ribbon' }, h('span', {}, 'אתגר מיוחד')) : null,
      h('img', { class: 'bn-yosef', src: yosef(mood), alt: '', draggable: 'false' }),
      h(
        'div',
        { class: 'bn-card-body' },
        h('div', { class: 'bn-card-title' }, r.win ? 'כל הכבוד!' : lostTitle),
        starsRow,
        h('div', { class: 'bn-final' }, scoreLabel),
        h('button', { class: 'btn big ' + (r.win ? 'green' : 'orange') + ' bn-go', onclick: () => this.closeEnd() }, 'המשך'),
      ),
    );
    this.showCard(card);
    return new Promise((res) => (this.endResolve = res));
  }

  private closeEnd() {
    const r = this.endResolve;
    this.endResolve = null;
    r?.();
  }

  // ---------------------------------------------------------------- misc

  private showCard(card: HTMLElement) {
    this.layer.classList.remove('bn-clear');
    this.layer.replaceChildren(card);
    this.layer.classList.add('bn-show');
  }
  private clearLayer() {
    this.layer.replaceChildren();
    this.layer.classList.remove('bn-show', 'bn-clear');
  }

  destroy() {
    this.phase = 'closed';
    this.root.classList.add('bn-out');
    const el = this.root;
    setTimeout(() => el.remove(), 220);
  }
}
