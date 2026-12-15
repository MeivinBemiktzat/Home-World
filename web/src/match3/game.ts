// Match-3 engine: board model, matching, specials, combos, blockers, gravity, animations, particles & input.
import { LevelDef, Goal } from '../data/levels';
import { SpriteSet, SpecialKind, COLOR_HEX, roundRect } from './sprites';
import { sfx } from '../core/audio';
import { ease, mulberry32 } from '../core/util';

interface Piece {
  id: number;
  color: number; // -1 for specials
  sp: SpecialKind;
  x: number;
  y: number;
  scale: number;
  alpha: number;
  rot: number;
  flash: number;
}

interface Cell {
  open: boolean;
  piece: Piece | null;
  box: number;
  ice: number;
  dust: number;
}

interface Tween {
  obj: any;
  from: Record<string, number>;
  to: Record<string, number>;
  dur: number;
  t: number;
  ease: (t: number) => number;
  done: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'shard' | 'spark' | 'ring' | 'flash' | 'text' | 'chip' | 'star';
  rot: number;
  vr: number;
  text?: string;
  g?: number;
}

interface Flyer {
  x: number;
  y: number;
  rot: number;
  sprite: HTMLCanvasElement;
  scale: number;
  trail?: string;
}

interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
}

export interface GoalState extends Goal {
  left: number;
}

export interface GameCallbacks {
  onGoals(goals: GoalState[]): void;
  onMoves(moves: number): void;
  onScore(score: number): void;
  onCombo(text: string): void;
  onEnd(win: boolean): void;
  onNoMoves(): void;
  onBoosterUsed(kind: string): void;
  goalTarget(goalIndex: number): { x: number; y: number } | null;
}

type Pos = { r: number; c: number };

const COMBO_TEXT = ['', '', 'יפה!', 'מצוין!', 'מדהים!', 'פנטסטי!', 'בלתי ייאמן!'];

export class Match3Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  rows: number;
  cols: number;
  grid: Cell[][] = [];
  sprites!: SpriteSet;
  cs = 60;
  ox = 0;
  oy = 0;
  dpr = 1;
  W = 0;
  H = 0;
  moves: number;
  score = 0;
  goals: GoalState[];
  busy = true;
  ended = false;
  private nextId = 1;
  private rng = mulberry32(Date.now() & 0xffffff);
  private tweens: Tween[] = [];
  private particles: Particle[] = [];
  private flyers: Flyer[] = [];
  private beams: Beam[] = [];
  private shake = 0;
  private raf = 0;
  private last = 0;
  private time = 0;
  private hint: Pos[] | null = null;
  private idleTime = 0;
  private sel: Pos | null = null;
  private down: { x: number; y: number; cell: Pos | null } | null = null;
  booster: string | null = null;
  private combo = 0;
  private bgCache: HTMLCanvasElement | null = null;
  private speed = 1;
  private destroyed = false;
  private pendingSpecials: { p: Piece; r: number; c: number }[] = [];
  private goalFlyLimit = 0;
  collected = 0;
  specialsMade = 0;

  constructor(private host: HTMLElement, public level: LevelDef, private cb: GameCallbacks, startBoosters: string[] = []) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'm3-canvas';
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.rows = level.layout.length;
    this.cols = Math.max(...level.layout.map((r) => r.length));
    this.moves = level.moves;
    this.goals = level.goals.map((g) => ({ ...g, left: g.count }));
    this.buildGrid();
    this.fillInitial();
    this.placeStartBoosters(startBoosters);
    this.resize();
    this.bindInput();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
    window.addEventListener('resize', this.onResize);
    // intro: drop pieces in
    this.introDrop();
  }

  private onResize = () => this.resize();

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.canvas.remove();
  }

  // ------------------------------------------------------------------ setup

  private buildGrid() {
    const L = this.level.layout;
    for (let r = 0; r < this.rows; r++) {
      const row: Cell[] = [];
      for (let c = 0; c < this.cols; c++) {
        const ch = L[r][c] ?? ' ';
        const cell: Cell = { open: ch !== ' ', piece: null, box: 0, ice: 0, dust: 0 };
        if (ch === 'b') cell.box = 1;
        if (ch === 'B') cell.box = 2;
        if (ch === 'C') cell.box = 3;
        if (ch === 'i') cell.ice = 1;
        if (ch === 'I') cell.ice = 2;
        if (ch === 'd') cell.dust = 1;
        if (ch === 'D') cell.dust = 2;
        row.push(cell);
      }
      this.grid.push(row);
    }
  }

  private newPiece(color: number, r: number, c: number, sp: SpecialKind = 'none'): Piece {
    return { id: this.nextId++, color: sp === 'none' ? color : -1, sp, x: c, y: r, scale: 1, alpha: 1, rot: 0, flash: 0 };
  }

  private randColor() {
    return Math.floor(this.rng() * this.level.colors);
  }

  private fillInitial() {
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (!cell.open || cell.box) continue;
        let color: number;
        let guard = 0;
        do {
          color = this.randColor();
          guard++;
        } while (guard < 20 && this.wouldMatch(r, c, color));
        cell.piece = this.newPiece(color, r, c);
      }
    if (!this.findAnyMove()) this.reshuffleLogic();
  }

  private wouldMatch(r: number, c: number, color: number) {
    const col = (rr: number, cc: number) => this.grid[rr]?.[cc]?.piece?.color;
    if (c >= 2 && col(r, c - 1) === color && col(r, c - 2) === color) return true;
    if (r >= 2 && col(r - 1, c) === color && col(r - 2, c) === color) return true;
    if (r >= 1 && c >= 1 && col(r - 1, c) === color && col(r, c - 1) === color && col(r - 1, c - 1) === color) return true;
    return false;
  }

  private placeStartBoosters(list: string[]) {
    const kinds: Record<string, SpecialKind[]> = { rocket: ['rowRocket', 'colRocket'], bomb: ['bomb'], rainbow: ['rainbow'], plane: ['plane'] };
    for (const b of list) {
      const options = kinds[b];
      if (!options) continue;
      const cells = this.allPieceCells().filter((p) => this.grid[p.r][p.c].piece!.sp === 'none' && !this.grid[p.r][p.c].ice);
      if (!cells.length) break;
      const p = cells[Math.floor(this.rng() * cells.length)];
      this.grid[p.r][p.c].piece = this.newPiece(-1, p.r, p.c, options[Math.floor(this.rng() * options.length)]);
    }
  }

  private async introDrop() {
    const all: Promise<void>[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const p = this.grid[r][c].piece;
        if (!p) continue;
        p.y = r - this.rows - 1;
        all.push(this.tween(p, { y: r }, 0.45 + r * 0.03 + c * 0.015, ease.outBounce));
      }
    await Promise.all(all);
    this.busy = false;
  }

  resize() {
    const rect = this.host.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.W = rect.width;
    this.H = rect.height;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    const cs = Math.floor(Math.min((this.W - 16) / this.cols, (this.H - 16) / this.rows));
    this.cs = Math.max(24, cs);
    this.ox = (this.W - this.cs * this.cols) / 2;
    this.oy = (this.H - this.cs * this.rows) / 2;
    this.sprites = new SpriteSet(Math.round(this.cs * this.dpr));
    this.bgCache = null;
  }

  // ------------------------------------------------------------------ tween & timing

  tween(obj: any, to: Record<string, number>, dur: number, e = ease.outCubic): Promise<void> {
    return new Promise((done) => {
      const from: Record<string, number> = {};
      for (const k in to) from[k] = obj[k];
      this.tweens.push({ obj, from, to, dur: Math.max(0.001, dur), t: 0, ease: e, done });
    });
  }

  wait(sec: number): Promise<void> {
    const o = { v: 0 };
    return this.tween(o, { v: 1 }, sec, (t) => t);
  }

  // ------------------------------------------------------------------ input

  private bindInput() {
    const pos = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      const p = pos(e);
      const cell = this.cellAt(p.x, p.y);
      this.down = { x: p.x, y: p.y, cell };
      this.idleTime = 0;
      this.hint = null;
      if (cell && !this.busy && !this.booster) this.sel = cell;
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.down || !this.down.cell || this.busy || this.booster) return;
      const p = pos(e);
      const dx = p.x - this.down.x, dy = p.y - this.down.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > this.cs * 0.35) {
        const from = this.down.cell;
        const to = Math.abs(dx) > Math.abs(dy) ? { r: from.r, c: from.c + Math.sign(dx) } : { r: from.r + Math.sign(dy), c: from.c };
        this.down = null;
        this.sel = null;
        this.trySwap(from, to);
      }
    });
    const up = (e: PointerEvent) => {
      if (!this.down) return;
      const p = pos(e);
      const cell = this.cellAt(p.x, p.y);
      const startCell = this.down.cell;
      this.down = null;
      if (!cell || !startCell || cell.r !== startCell.r || cell.c !== startCell.c) return;
      if (this.busy) return;
      if (this.booster) {
        this.useBoosterAt(cell);
        return;
      }
      const piece = this.grid[cell.r][cell.c].piece;
      // tap a special to activate it
      if (piece && piece.sp !== 'none' && piece.sp !== 'rainbow' && !this.grid[cell.r][cell.c].ice) {
        this.sel = null;
        this.tapSpecial(cell);
        return;
      }
      // tap-tap swap support
      if (this.sel && (this.sel.r !== cell.r || this.sel.c !== cell.c)) {
        const d = Math.abs(this.sel.r - cell.r) + Math.abs(this.sel.c - cell.c);
        if (d === 1) {
          const s = this.sel;
          this.sel = null;
          this.trySwap(s, cell);
          return;
        }
      }
      this.sel = cell;
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', () => (this.down = null));
  }

  private cellAt(x: number, y: number): Pos | null {
    const c = Math.floor((x - this.ox) / this.cs);
    const r = Math.floor((y - this.oy) / this.cs);
    if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) return null;
    if (!this.grid[r][c].open) return null;
    return { r, c };
  }

  private cellCenter(r: number, c: number) {
    return { x: this.ox + (c + 0.5) * this.cs, y: this.oy + (r + 0.5) * this.cs };
  }

  private canMove(p: Pos) {
    const cell = this.grid[p.r]?.[p.c];
    return !!cell && cell.open && !!cell.piece && !cell.box && !cell.ice;
  }

  // ------------------------------------------------------------------ swapping

  async trySwap(a: Pos, b: Pos) {
    if (this.busy || this.ended) return;
    if (!this.canMove(a) || !this.canMove(b)) {
      if (this.canMove(a)) this.nudge(a, b);
      return;
    }
    this.busy = true;
    const ca = this.grid[a.r][a.c], cb = this.grid[b.r][b.c];
    const pa = ca.piece!, pb = cb.piece!;
    ca.piece = pb;
    cb.piece = pa;
    sfx.swap();
    await Promise.all([this.tween(pa, { x: b.c, y: b.r }, 0.16), this.tween(pb, { x: a.c, y: a.r }, 0.16)]);
    this.combo = 0;
    if (pa.sp !== 'none' || pb.sp !== 'none') {
      this.useMove();
      await this.specialSwap(pa, pb, b, a);
      await this.cascade();
      await this.endTurn();
      return;
    }
    const groups = this.findMatches();
    if (!groups.length) {
      ca.piece = pa;
      cb.piece = pb;
      sfx.bad();
      await Promise.all([this.tween(pa, { x: a.c, y: a.r }, 0.16), this.tween(pb, { x: b.c, y: b.r }, 0.16)]);
      this.busy = false;
      return;
    }
    this.useMove();
    await this.resolveGroups(groups, [b, a]);
    await this.cascade();
    await this.endTurn();
  }

  private async nudge(a: Pos, b: Pos) {
    const p = this.grid[a.r][a.c].piece!;
    const dx = (b.c - a.c) * 0.15, dy = (b.r - a.r) * 0.15;
    await this.tween(p, { x: a.c + dx, y: a.r + dy }, 0.08);
    await this.tween(p, { x: a.c, y: a.r }, 0.12);
  }

  private useMove() {
    this.moves--;
    this.cb.onMoves(this.moves);
  }

  private async tapSpecial(p: Pos) {
    if (this.busy || this.ended) return;
    this.busy = true;
    this.combo = 0;
    this.useMove();
    const piece = this.grid[p.r][p.c].piece!;
    this.grid[p.r][p.c].piece = null;
    await this.activate(piece, p.r, p.c);
    await this.cascade();
    await this.endTurn();
  }

  // ------------------------------------------------------------------ matching

  private findMatches(): { cells: Pos[]; special: SpecialKind }[] {
    const R = this.rows, C = this.cols;
    const colorAt = (r: number, c: number) => {
      const cell = this.grid[r]?.[c];
      if (!cell || !cell.open || cell.box || !cell.piece) return -1;
      if (cell.piece.sp !== 'none') return -1;
      return cell.piece.color;
    };
    const mark: number[][] = Array.from({ length: R }, () => Array(C).fill(-1));
    const runs: { cells: Pos[]; dir: 'h' | 'v' | 's' }[] = [];
    for (let r = 0; r < R; r++) {
      let c = 0;
      while (c < C) {
        const col = colorAt(r, c);
        let e = c + 1;
        while (col >= 0 && e < C && colorAt(r, e) === col) e++;
        if (col >= 0 && e - c >= 3) runs.push({ cells: Array.from({ length: e - c }, (_, i) => ({ r, c: c + i })), dir: 'h' });
        c = e;
      }
    }
    for (let c = 0; c < C; c++) {
      let r = 0;
      while (r < R) {
        const col = colorAt(r, c);
        let e = r + 1;
        while (col >= 0 && e < R && colorAt(e, c) === col) e++;
        if (col >= 0 && e - r >= 3) runs.push({ cells: Array.from({ length: e - r }, (_, i) => ({ r: r + i, c })), dir: 'v' });
        r = e;
      }
    }
    for (let r = 0; r < R - 1; r++)
      for (let c = 0; c < C - 1; c++) {
        const col = colorAt(r, c);
        if (col >= 0 && colorAt(r, c + 1) === col && colorAt(r + 1, c) === col && colorAt(r + 1, c + 1) === col)
          runs.push({ cells: [{ r, c }, { r, c: c + 1 }, { r: r + 1, c }, { r: r + 1, c: c + 1 }], dir: 's' });
      }
    if (!runs.length) return [];
    // union runs sharing cells
    const parent = runs.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    runs.forEach((run, i) => {
      for (const p of run.cells) {
        if (mark[p.r][p.c] >= 0) parent[find(i)] = find(mark[p.r][p.c]);
        else mark[p.r][p.c] = i;
      }
    });
    const groups = new Map<number, { runs: typeof runs; cells: Map<string, Pos> }>();
    runs.forEach((run, i) => {
      const root = find(i);
      let g = groups.get(root);
      if (!g) groups.set(root, (g = { runs: [], cells: new Map() }));
      g.runs.push(run);
      for (const p of run.cells) g.cells.set(p.r + ',' + p.c, p);
    });
    const out: { cells: Pos[]; special: SpecialKind }[] = [];
    for (const g of groups.values()) {
      const lines = g.runs.filter((r) => r.dir !== 's');
      const maxLen = Math.max(0, ...lines.map((r) => r.cells.length));
      const hasH = lines.some((r) => r.dir === 'h'), hasV = lines.some((r) => r.dir === 'v');
      const hasSq = g.runs.some((r) => r.dir === 's');
      let special: SpecialKind = 'none';
      if (maxLen >= 5) special = 'rainbow';
      else if (hasH && hasV) special = 'bomb';
      else if (maxLen === 4) special = lines.find((r) => r.cells.length === 4)!.dir === 'h' ? 'rowRocket' : 'colRocket';
      else if (hasSq) special = 'plane';
      // a lone square with no 3-run still counts (4 pieces)
      out.push({ cells: [...g.cells.values()], special });
    }
    return out;
  }

  private async resolveGroups(groups: { cells: Pos[]; special: SpecialKind }[], prefer: Pos[] = []) {
    this.combo++;
    sfx.match(this.combo - 1);
    if (this.combo >= 2) {
      const t = COMBO_TEXT[Math.min(this.combo, COMBO_TEXT.length - 1)];
      if (t) this.cb.onCombo(t);
    }
    const anims: Promise<void>[] = [];
    const boxHits = new Map<string, Pos>();
    for (const g of groups) {
      let target: Pos | null = null;
      if (g.special !== 'none') {
        target = prefer.find((p) => g.cells.some((q) => q.r === p.r && q.c === p.c)) || g.cells[Math.floor(g.cells.length / 2)];
      }
      const color = this.grid[g.cells[0].r][g.cells[0].c].piece?.color ?? 0;
      const pts = Math.round(g.cells.length * 60 * (1 + (this.combo - 1) * 0.5) + (g.special !== 'none' ? 200 : 0));
      this.addScore(pts);
      const center = g.cells.reduce((a, p) => ({ x: a.x + p.c / g.cells.length, y: a.y + p.r / g.cells.length }), { x: 0, y: 0 });
      const cc = this.cellCenter(center.y, center.x);
      this.textParticle(cc.x, cc.y, '+' + pts, COLOR_HEX[color]);
      for (const p of g.cells) {
        const cell = this.grid[p.r][p.c];
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = this.grid[p.r + dr]?.[p.c + dc];
          if (n && n.open && n.box) boxHits.set(p.r + dr + ',' + (p.c + dc), { r: p.r + dr, c: p.c + dc });
        }
        const piece = cell.piece;
        if (!piece) continue;
        if (cell.ice > 0) {
          this.damageIce(p.r, p.c);
          if (cell.ice > 0) continue;
        }
        this.cleanDust(p.r, p.c);
        cell.piece = null;
        this.collect(piece, p.r, p.c);
        if (target) {
          anims.push(this.tween(piece, { x: target.c, y: target.r, scale: 0.6 }, 0.15, ease.inCubic).then(() => {
            piece.alpha = 0;
          }));
        } else {
          anims.push(this.popPiece(piece, p.r, p.c));
        }
      }
      if (target) {
        const tgt = target;
        anims.push(
          this.wait(0.15).then(() => {
            const cell = this.grid[tgt.r][tgt.c];
            if (!cell.piece) {
              const sp = this.newPiece(-1, tgt.r, tgt.c, g.special);
              this.specialsMade++;
              sp.scale = 0.2;
              cell.piece = sp;
              this.sparkBurst(tgt.r, tgt.c, '#ffffff', 10);
              this.tween(sp, { scale: 1 }, 0.3, ease.outBack);
              this.flashCell(tgt.r, tgt.c);
            }
          }),
        );
      }
    }
    for (const p of boxHits.values()) this.damageBox(p.r, p.c);
    await Promise.all(anims);
    await this.runPendingSpecials();
  }

  private popPiece(piece: Piece, r: number, c: number) {
    this.shatter(r, c, piece.color >= 0 ? COLOR_HEX[piece.color] : '#ffffff');
    return this.tween(piece, { scale: 1.25, alpha: 0 }, 0.18, ease.outCubic);
  }

  // ------------------------------------------------------------------ damage & goals

  private goal(type: string, color?: number) {
    return this.goals.findIndex((g) => g.type === type && (type !== 'color' || g.color === color) && g.left > 0);
  }

  private progressGoal(type: string, r: number, c: number, color?: number, sprite?: HTMLCanvasElement | null) {
    const gi = this.goal(type, color);
    if (gi < 0) return;
    this.goals[gi].left--;
    this.cb.onGoals(this.goals);
    if (sprite && this.goalFlyLimit < 40) {
      const tgt = this.cb.goalTarget(gi);
      if (tgt) {
        this.goalFlyLimit++;
        const s = this.cellCenter(r, c);
        const f: Flyer = { x: s.x, y: s.y, rot: 0, sprite, scale: 0.9 };
        this.flyers.push(f);
        const midX = (s.x + tgt.x) / 2 + (this.rng() - 0.5) * 80;
        const o = { t: 0 };
        const sx = s.x, sy = s.y;
        const tw: Tween = {
          obj: o,
          from: { t: 0 },
          to: { t: 1 },
          dur: 0.6,
          t: 0,
          ease: ease.inOutCubic,
          done: () => {
            this.flyers = this.flyers.filter((q) => q !== f);
            this.goalFlyLimit--;
          },
        };
        const orig = tw.ease;
        tw.ease = (t) => {
          const k = orig(t);
          const u = 1 - k;
          f.x = u * u * sx + 2 * u * k * midX + k * k * tgt.x;
          f.y = u * u * sy + 2 * u * k * (Math.min(sy, tgt.y) - 60) + k * k * tgt.y;
          f.scale = 0.9 - k * 0.4;
          return k;
        };
        this.tweens.push(tw);
      }
    }
  }

  private collect(piece: Piece, r: number, c: number) {
    if (piece.sp === 'none') this.collected++;
    if (piece.sp === 'none' && piece.color >= 0) this.progressGoal('color', r, c, piece.color, this.sprites.pieces[piece.color]);
  }

  private cleanDust(r: number, c: number) {
    const cell = this.grid[r][c];
    if (cell.dust > 0) {
      cell.dust--;
      this.dustPuff(r, c);
      if (cell.dust === 0) this.progressGoal('dust', r, c, undefined, this.sprites.dust[0]);
    }
  }

  private damageIce(r: number, c: number) {
    const cell = this.grid[r][c];
    if (cell.ice <= 0) return;
    cell.ice--;
    sfx.ice();
    this.iceShards(r, c);
    this.addScore(80);
    if (cell.ice === 0) this.progressGoal('ice', r, c, undefined, this.sprites.ice[1]);
  }

  private damageBox(r: number, c: number) {
    const cell = this.grid[r][c];
    if (cell.box <= 0) return;
    cell.box--;
    sfx.breakBox();
    this.woodChips(r, c);
    this.addScore(100);
    if (cell.box === 0) this.progressGoal('box', r, c, undefined, this.sprites.box[0]);
  }

  /** Explosion damage to a single cell. */
  private hit(r: number, c: number) {
    const cell = this.grid[r]?.[c];
    if (!cell || !cell.open) return;
    if (cell.box > 0) {
      this.damageBox(r, c);
      return;
    }
    if (cell.piece && cell.ice > 0) {
      this.damageIce(r, c);
      this.cleanDust(r, c);
      return;
    }
    this.cleanDust(r, c);
    const p = cell.piece;
    if (!p) return;
    cell.piece = null;
    if (p.sp !== 'none') {
      this.pendingSpecials.push({ p, r, c });
      return;
    }
    this.collect(p, r, c);
    this.addScore(40);
    this.popPiece(p, r, c);
  }

  private async runPendingSpecials() {
    while (this.pendingSpecials.length) {
      const list = this.pendingSpecials.splice(0);
      await Promise.all(list.map((s, i) => this.wait(i * 0.06).then(() => this.activate(s.p, s.r, s.c))));
    }
  }

  // ------------------------------------------------------------------ specials

  async activate(p: Piece, r: number, c: number, colorHint?: number) {
    this.addScore(150);
    switch (p.sp) {
      case 'rowRocket':
        await this.fireRocket(p, r, c, 'h');
        break;
      case 'colRocket':
        await this.fireRocket(p, r, c, 'v');
        break;
      case 'bomb':
        await this.explode(p, r, c, 2);
        break;
      case 'rainbow':
        await this.rainbowBlast(p, r, c, colorHint ?? this.mostCommonColor());
        break;
      case 'plane':
        await this.launchPlane(p, r, c);
        break;
    }
    await this.runPendingSpecials();
  }

  private async fireRocket(p: Piece, r: number, c: number, dir: 'h' | 'v', thick = 0) {
    sfx.rocket();
    sfx.vibrate(15);
    p.alpha = 0;
    this.hit(r, c);
    const lines = thick ? [-1, 0, 1] : [0];
    const ctr = this.cellCenter(r, c);
    const spr = this.sprites.rowRocket;
    const flyers: Flyer[] = [];
    for (const off of lines) {
      for (const s of [-1, 1]) {
        const f: Flyer = { x: ctr.x + (dir === 'v' ? off * this.cs : 0), y: ctr.y + (dir === 'h' ? off * this.cs : 0), rot: dir === 'h' ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2, sprite: spr, scale: 0.75, trail: '#ffd27a' };
        flyers.push(f);
        this.flyers.push(f);
      }
    }
    const maxD = dir === 'h' ? this.cols : this.rows;
    const step = 0.035;
    for (let k = 0; k <= maxD; k++) {
      for (const off of lines) {
        if (dir === 'h') {
          this.hit(r + off, c + k);
          this.hit(r + off, c - k);
        } else {
          this.hit(r + k, c + off);
          this.hit(r - k, c + off);
        }
      }
      let i = 0;
      for (const off of lines)
        for (const s of [-1, 1]) {
          const f = flyers[i++];
          void off;
          if (dir === 'h') f.x += s * this.cs;
          else f.y += s * this.cs;
          this.trail(f.x, f.y);
        }
      await this.wait(step);
    }
    this.flyers = this.flyers.filter((f) => !flyers.includes(f));
  }

  private async explode(p: Piece, r: number, c: number, radius: number) {
    sfx.boom();
    sfx.vibrate(40);
    p.alpha = 0;
    this.shake = Math.min(1, 0.4 + radius * 0.15);
    const ctr = this.cellCenter(r, c);
    this.particles.push({ x: ctr.x, y: ctr.y, vx: 0, vy: 0, life: 0.45, max: 0.45, size: this.cs * (radius + 1.2), color: '#fff3c4', kind: 'flash', rot: 0, vr: 0 });
    this.particles.push({ x: ctr.x, y: ctr.y, vx: 0, vy: 0, life: 0.5, max: 0.5, size: this.cs * (radius + 0.8), color: '#ffb347', kind: 'ring', rot: 0, vr: 0 });
    for (let i = 0; i < 26; i++) {
      const a = this.rng() * Math.PI * 2, sp = 200 + this.rng() * 400;
      this.particles.push({ x: ctr.x, y: ctr.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, max: 0.6, size: 4 + this.rng() * 6, color: i % 2 ? '#ffcf5a' : '#ff7a3c', kind: 'spark', rot: 0, vr: 0, g: 400 });
    }
    for (let dr = -radius; dr <= radius; dr++)
      for (let dc = -radius; dc <= radius; dc++) {
        if (Math.abs(dr) + Math.abs(dc) > radius + 1) continue;
        this.hit(r + dr, c + dc);
      }
    await this.wait(0.25);
  }

  private mostCommonColor() {
    const cnt = new Array(6).fill(0);
    for (const row of this.grid) for (const cell of row) if (cell.piece && cell.piece.sp === 'none') cnt[cell.piece.color]++;
    // prefer goal colors
    for (const g of this.goals) if (g.type === 'color' && g.left > 0) cnt[g.color!] += 6;
    let best = 0;
    for (let i = 1; i < 6; i++) if (cnt[i] > cnt[best]) best = i;
    return best;
  }

  private async rainbowBlast(p: Piece, r: number, c: number, color: number, convert?: SpecialKind) {
    sfx.magic();
    sfx.vibrate(30);
    const ctr = this.cellCenter(r, c);
    const targets: Pos[] = [];
    for (let rr = 0; rr < this.rows; rr++)
      for (let cc = 0; cc < this.cols; cc++) {
        const pc = this.grid[rr][cc].piece;
        if (pc && pc.sp === 'none' && pc.color === color) targets.push({ r: rr, c: cc });
      }
    const spin = this.tween(p, { rot: Math.PI * 4, scale: 1.4 }, 0.6);
    for (const t of targets) {
      const tc = this.cellCenter(t.r, t.c);
      this.beams.push({ x1: ctr.x, y1: ctr.y, x2: tc.x, y2: tc.y, life: 0.55, color: COLOR_HEX[color] });
      const pc = this.grid[t.r][t.c].piece!;
      pc.flash = 1;
      await this.wait(0.02);
    }
    await spin;
    p.alpha = 0;
    this.hit(r, c);
    if (convert) {
      const converted: { p: Piece; r: number; c: number }[] = [];
      for (const t of targets) {
        const cell = this.grid[t.r][t.c];
        if (!cell.piece || cell.piece.sp !== 'none') continue;
        const kind = convert === 'rowRocket' ? (this.rng() < 0.5 ? 'rowRocket' : 'colRocket') : convert;
        const np = this.newPiece(-1, t.r, t.c, kind);
        cell.piece = np;
        this.sparkBurst(t.r, t.c, '#ffffff', 6);
        converted.push({ p: np, r: t.r, c: t.c });
      }
      await this.wait(0.35);
      for (const cv of converted) {
        const cell = this.grid[cv.r][cv.c];
        if (cell.piece === cv.p) {
          cell.piece = null;
          this.pendingSpecials.push(cv);
        }
      }
    } else {
      for (const t of targets) this.hit(t.r, t.c);
      await this.wait(0.2);
    }
  }

  private pickPlaneTarget(exclude?: Pos): Pos | null {
    const cand: { p: Pos; w: number }[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (!cell.open) continue;
        if (exclude && exclude.r === r && exclude.c === c) continue;
        let w = 0;
        if (cell.box && this.goal('box') >= 0) w = 10;
        else if (cell.ice && this.goal('ice') >= 0) w = 8;
        else if (cell.dust && this.goal('dust') >= 0) w = 7;
        else if (cell.piece && cell.piece.sp === 'none' && this.goal('color', cell.piece.color) >= 0) w = 4;
        else if (cell.piece) w = 1;
        if (w) cand.push({ p: { r, c }, w });
      }
    if (!cand.length) return null;
    const maxW = Math.max(...cand.map((x) => x.w));
    const best = cand.filter((x) => x.w === maxW);
    return best[Math.floor(this.rng() * best.length)].p;
  }

  private async launchPlane(p: Piece, r: number, c: number, payload?: SpecialKind) {
    sfx.plane();
    p.alpha = 0;
    for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.hit(r + dr, c + dc);
    const tgt = this.pickPlaneTarget({ r, c });
    if (!tgt) return;
    const s = this.cellCenter(r, c), e = this.cellCenter(tgt.r, tgt.c);
    const f: Flyer = { x: s.x, y: s.y, rot: 0, sprite: payload ? this.sprites.special(payload)! : this.sprites.plane, scale: 1, trail: '#bfe0ff' };
    this.flyers.push(f);
    const o = { t: 0 };
    const midX = (s.x + e.x) / 2 + (this.rng() - 0.5) * this.cs * 3;
    const midY = Math.min(s.y, e.y) - this.cs * 2;
    let lx = s.x, ly = s.y;
    await this.tween(o, { t: 1 }, 0.55, (t) => {
      const k = ease.inOutCubic(t);
      const u = 1 - k;
      f.x = u * u * s.x + 2 * u * k * midX + k * k * e.x;
      f.y = u * u * s.y + 2 * u * k * midY + k * k * e.y;
      f.rot = Math.atan2(f.y - ly, f.x - lx) + (payload ? 0 : 0.35);
      lx = f.x;
      ly = f.y;
      this.trail(f.x, f.y);
      return k;
    });
    this.flyers = this.flyers.filter((q) => q !== f);
    if (payload) {
      const sp = this.newPiece(-1, tgt.r, tgt.c, payload);
      await this.activate(sp, tgt.r, tgt.c);
    } else {
      this.sparkBurst(tgt.r, tgt.c, '#bfe0ff', 12);
      this.hit(tgt.r, tgt.c);
    }
  }

  private async specialSwap(a: Piece, b: Piece, posA: Pos, posB: Pos) {
    // a now sits at posA (where it was dragged to), b at posB
    const ca = this.grid[posA.r][posA.c], cbb = this.grid[posB.r][posB.c];
    const isRocket = (p: Piece) => p.sp === 'rowRocket' || p.sp === 'colRocket';
    const both = a.sp !== 'none' && b.sp !== 'none';
    sfx.vibrate(25);
    if (!both) {
      const s = a.sp !== 'none' ? a : b;
      const n = s === a ? b : a;
      const sp = s === a ? posA : posB;
      this.grid[sp.r][sp.c].piece = null;
      if (s.sp === 'rainbow') await this.rainbowBlast(s, sp.r, sp.c, n.color);
      else await this.activate(s, sp.r, sp.c);
      await this.runPendingSpecials();
      // the plain piece may now be part of a match
      const groups = this.findMatches();
      if (groups.length) await this.resolveGroups(groups, [posB, posA]);
      return;
    }
    ca.piece = null;
    cbb.piece = null;
    // merge animation
    await Promise.all([this.tween(a, { scale: 1.3 }, 0.12), this.tween(b, { x: posA.c, y: posA.r, scale: 1.3 }, 0.12)]);
    b.alpha = 0;
    const r = posA.r, c = posA.c;
    const kinds = [a.sp, b.sp].sort().join('+');
    this.addScore(500);
    if (a.sp === 'rainbow' && b.sp === 'rainbow') {
      sfx.magic();
      this.shake = 1;
      a.alpha = 0;
      const all: Pos[] = [];
      for (let rr = 0; rr < this.rows; rr++) for (let cc = 0; cc < this.cols; cc++) all.push({ r: rr, c: cc });
      all.sort((p, q) => Math.hypot(p.r - r, p.c - c) - Math.hypot(q.r - r, q.c - c));
      const ctr = this.cellCenter(r, c);
      this.particles.push({ x: ctr.x, y: ctr.y, vx: 0, vy: 0, life: 0.8, max: 0.8, size: this.cs * 10, color: '#ffffff', kind: 'ring', rot: 0, vr: 0 });
      let lastD = 0;
      for (const p of all) {
        const d = Math.hypot(p.r - r, p.c - c);
        if (d - lastD > 0.9) {
          await this.wait(0.03);
          lastD = d;
        }
        this.hit(p.r, p.c);
      }
      // second pass for multi-layer blockers
      await this.wait(0.15);
      for (const p of all) {
        const cell = this.grid[p.r][p.c];
        if (cell.box || cell.ice) this.hit(p.r, p.c);
      }
      return;
    }
    if (a.sp === 'rainbow' || b.sp === 'rainbow') {
      const other = a.sp === 'rainbow' ? b : a;
      const rb = a.sp === 'rainbow' ? a : b;
      rb.alpha = 1;
      const conv: SpecialKind = isRocket(other) ? 'rowRocket' : other.sp;
      await this.rainbowBlast(rb, r, c, this.mostCommonColor(), conv);
      return;
    }
    if (isRocket(a) && isRocket(b)) {
      a.alpha = 0;
      await Promise.all([this.fireRocket(a, r, c, 'h'), this.fireRocket(b, r, c, 'v')]);
      return;
    }
    if (kinds === 'bomb+colRocket' || kinds === 'bomb+rowRocket') {
      a.alpha = 0;
      this.shake = 0.8;
      await Promise.all([this.fireRocket(a, r, c, 'h', 1), this.fireRocket(b, r, c, 'v', 1)]);
      return;
    }
    if (a.sp === 'bomb' && b.sp === 'bomb') {
      await this.explode(a, r, c, 4);
      return;
    }
    if (a.sp === 'plane' && b.sp === 'plane') {
      a.alpha = 0;
      await Promise.all([0, 1, 2].map((i) => this.wait(i * 0.08).then(() => this.launchPlane(this.newPiece(-1, r, c, 'plane'), r, c))));
      return;
    }
    // plane + rocket / bomb: plane carries the other special
    const planeP = a.sp === 'plane' ? a : b;
    const other = planeP === a ? b : a;
    a.alpha = 0;
    await this.launchPlane(planeP, r, c, other.sp);
  }

  // ------------------------------------------------------------------ gravity

  private blockedForFall(cell: Cell) {
    return !cell.open ? false : cell.box > 0 || (cell.piece !== null && cell.ice > 0);
  }

  /** Can (r,c) be filled from straight above (or from the spawner)? */
  private canFillFromAbove(r: number, c: number): boolean {
    for (let rr = r - 1; rr >= 0; rr--) {
      const cell = this.grid[rr][c];
      if (!cell.open) continue;
      if (this.blockedForFall(cell)) return false;
      return true;
    }
    return true; // top → spawner
  }

  private applyGravity(): Piece[] {
    const moved = new Set<Piece>();
    const spawnCount = new Array(this.cols).fill(0);
    const spawned: Piece[] = [];
    let changed = true;
    let guard = 0;
    while (changed && guard++ < 400) {
      changed = false;
      for (let c = 0; c < this.cols; c++) {
        for (let r = this.rows - 1; r >= 0; r--) {
          const cell = this.grid[r][c];
          if (!cell.open || cell.box || cell.piece) continue;
          // look straight up, skipping holes
          let rr = r - 1;
          while (rr >= 0 && !this.grid[rr][c].open) rr--;
          if (rr < 0) {
            // spawn
            spawnCount[c]++;
            const p = this.newPiece(this.randColor(), r, c);
            p.y = this.topOpenRow(c) - spawnCount[c];
            p.x = c;
            cell.piece = p;
            spawned.push(p);
            moved.add(p);
            changed = true;
            continue;
          }
          const src = this.grid[rr][c];
          if (src.box || src.ice) continue;
          if (src.piece) {
            cell.piece = src.piece;
            src.piece = null;
            moved.add(cell.piece);
            changed = true;
          }
        }
      }
      if (changed) continue;
      // diagonal slide into cells that can't be filled from above
      for (let r = this.rows - 1; r >= 1 && !changed; r--) {
        for (let c = 0; c < this.cols && !changed; c++) {
          const cell = this.grid[r][c];
          if (!cell.open || cell.box || cell.piece) continue;
          if (this.canFillFromAbove(r, c)) continue;
          for (const dc of [-1, 1]) {
            const src = this.grid[r - 1]?.[c + dc];
            if (!src || !src.open || src.box || src.ice || !src.piece) continue;
            cell.piece = src.piece;
            src.piece = null;
            moved.add(cell.piece);
            changed = true;
            break;
          }
        }
      }
    }
    void spawned;
    return [...moved];
  }

  private topOpenRow(c: number) {
    for (let r = 0; r < this.rows; r++) if (this.grid[r][c].open) return r;
    return 0;
  }

  private async settle() {
    const moved = this.applyGravity();
    if (!moved.length) return false;
    const anims: Promise<void>[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const p = this.grid[r][c].piece;
        if (!p || !moved.includes(p)) continue;
        const dist = Math.hypot(p.x - c, p.y - r);
        p.alpha = 1;
        p.scale = 1;
        anims.push(this.tween(p, { x: c, y: r }, 0.1 + Math.sqrt(dist) * 0.09, (t) => ease.outBack(t) * 0.15 + ease.inCubic(t) * 0.0 + ease.outCubic(t) * 0.85));
      }
    await Promise.all(anims);
    sfx.land();
    return true;
  }

  private async cascade() {
    for (let guard = 0; guard < 60; guard++) {
      await this.settle();
      const groups = this.findMatches();
      if (!groups.length) break;
      await this.wait(0.05);
      await this.resolveGroups(groups);
    }
  }

  // ------------------------------------------------------------------ turn end

  private goalsDone() {
    return this.goals.every((g) => g.left <= 0);
  }

  private async endTurn() {
    await this.runPendingSpecials();
    await this.cascade();
    if (this.goalsDone()) {
      this.ended = true;
      await this.wait(0.4);
      this.cb.onEnd(true);
      return;
    }
    if (this.moves <= 0) {
      this.busy = true;
      this.cb.onNoMoves();
      return;
    }
    if (!this.findAnyMove()) await this.shuffleAnimated();
    this.busy = false;
    this.idleTime = 0;
  }

  /** After a "+5 moves" purchase. */
  continueWithMoves(n: number) {
    this.moves += n;
    this.cb.onMoves(this.moves);
    this.busy = false;
    this.ended = false;
  }

  /** Remaining moves become rockets that fire; returns bonus score. */
  async bonusRound(onTick: (movesLeft: number) => void) {
    this.speed = 1.4;
    const startMoves = this.moves;
    while (this.moves > 0) {
      const cells = this.allPieceCells().filter((p) => {
        const cell = this.grid[p.r][p.c];
        return cell.piece!.sp === 'none' && !cell.ice;
      });
      if (!cells.length) break;
      const p = cells[Math.floor(this.rng() * cells.length)];
      const np = this.newPiece(-1, p.r, p.c, this.rng() < 0.5 ? 'rowRocket' : 'colRocket');
      np.scale = 0.2;
      this.grid[p.r][p.c].piece = np;
      this.tween(np, { scale: 1 }, 0.25, ease.outBack);
      this.sparkBurst(p.r, p.c, '#fff7c2', 8);
      sfx.star();
      this.moves--;
      this.addScore(300);
      onTick(this.moves);
      this.cb.onMoves(this.moves);
      await this.wait(0.12);
    }
    // fire every special on the board
    for (let guard = 0; guard < 6; guard++) {
      const specials = this.allPieceCells().filter((p) => this.grid[p.r][p.c].piece!.sp !== 'none');
      if (!specials.length) break;
      for (const s of specials) {
        const cell = this.grid[s.r][s.c];
        const piece = cell.piece;
        if (!piece || piece.sp === 'none') continue;
        cell.piece = null;
        await this.activate(piece, s.r, s.c);
        await this.wait(0.05);
      }
      await this.cascade();
    }
    this.speed = 1;
    return startMoves;
  }

  private allPieceCells(): Pos[] {
    const out: Pos[] = [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) if (this.grid[r][c].open && this.grid[r][c].piece) out.push({ r, c });
    return out;
  }

  /** Returns a pair of cells forming a valid move, or null. */
  findAnyMove(): Pos[] | null {
    const R = this.rows, C = this.cols;
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        const a = { r, c };
        if (!this.canMove(a)) continue;
        if (this.grid[r][c].piece!.sp !== 'none') {
          for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (this.canMove({ r: r + dr, c: c + dc })) return [a, { r: r + dr, c: c + dc }];
          return [a, a];
        }
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const b = { r: r + dr, c: c + dc };
          if (!this.canMove(b)) continue;
          const ca = this.grid[a.r][a.c], cb = this.grid[b.r][b.c];
          const t = ca.piece;
          ca.piece = cb.piece;
          cb.piece = t;
          const ok = this.findMatches().length > 0;
          cb.piece = ca.piece;
          ca.piece = t;
          if (ok) return [a, b];
        }
      }
    return null;
  }

  private reshuffleLogic() {
    for (let attempt = 0; attempt < 50; attempt++) {
      const cells = this.allPieceCells().filter((p) => this.canMove(p) && this.grid[p.r][p.c].piece!.sp === 'none');
      const pieces = cells.map((p) => this.grid[p.r][p.c].piece!);
      for (let i = pieces.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
      }
      cells.forEach((p, i) => (this.grid[p.r][p.c].piece = pieces[i]));
      if (!this.findMatches().length && this.findAnyMove()) return;
      if (attempt > 40) {
        // recolor to guarantee validity
        for (const p of cells) this.grid[p.r][p.c].piece!.color = this.randColor();
      }
    }
  }

  async shuffleAnimated() {
    this.busy = true;
    this.cb.onCombo('ערבוב!');
    sfx.whoosh();
    const cx = (this.cols - 1) / 2, cy = (this.rows - 1) / 2;
    const ps = this.allPieceCells().filter((p) => this.canMove(p)).map((p) => this.grid[p.r][p.c].piece!);
    await Promise.all(ps.map((p) => this.tween(p, { x: cx, y: cy, scale: 0.6 }, 0.3, ease.inCubic)));
    this.reshuffleLogic();
    const anims: Promise<void>[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const p = this.grid[r][c].piece;
        if (p && ps.includes(p)) anims.push(this.tween(p, { x: c, y: r, scale: 1 }, 0.35, ease.outBack));
      }
    await Promise.all(anims);
  }

  // ------------------------------------------------------------------ boosters

  setBooster(kind: string | null) {
    this.booster = kind;
    this.sel = null;
  }

  private async useBoosterAt(cell: Pos) {
    const kind = this.booster;
    this.booster = null;
    if (!kind || this.busy) return;
    this.busy = true;
    this.combo = 0;
    this.cb.onBoosterUsed(kind);
    if (kind === 'hammer') {
      sfx.hammer();
      this.shake = 0.5;
      const ctr = this.cellCenter(cell.r, cell.c);
      this.particles.push({ x: ctr.x, y: ctr.y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: this.cs * 1.4, color: '#ffffff', kind: 'ring', rot: 0, vr: 0 });
      const c = this.grid[cell.r][cell.c];
      if (c.ice) c.ice = 1;
      if (c.box) c.box = 1;
      this.hit(cell.r, cell.c);
      await this.runPendingSpecials();
    } else if (kind === 'broom') {
      sfx.whoosh();
      for (let cc = 0; cc < this.cols; cc++) {
        this.hit(cell.r, cc);
        this.sparkBurst(cell.r, cc, '#fff1b8', 3);
        await this.wait(0.03);
      }
      await this.runPendingSpecials();
    }
    await this.cascade();
    await this.endTurn();
  }

  async useShuffle() {
    if (this.busy) return;
    this.cb.onBoosterUsed('shuffle');
    await this.shuffleAnimated();
    await this.cascade();
    await this.endTurn();
  }

  // ------------------------------------------------------------------ fx helpers

  private addScore(n: number) {
    this.score += n;
    this.cb.onScore(this.score);
  }

  private textParticle(x: number, y: number, text: string, color: string) {
    this.particles.push({ x, y, vx: 0, vy: -60, life: 0.9, max: 0.9, size: this.cs * 0.42, color, kind: 'text', rot: 0, vr: 0, text });
  }

  private shatter(r: number, c: number, color: string) {
    const ctr = this.cellCenter(r, c);
    for (let i = 0; i < 9; i++) {
      const a = this.rng() * Math.PI * 2, sp = 80 + this.rng() * 220;
      this.particles.push({ x: ctr.x, y: ctr.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 0.6, max: 0.6, size: this.cs * (0.08 + this.rng() * 0.08), color, kind: 'shard', rot: this.rng() * 6, vr: (this.rng() - 0.5) * 18, g: 900 });
    }
    this.particles.push({ x: ctr.x, y: ctr.y, vx: 0, vy: 0, life: 0.25, max: 0.25, size: this.cs * 0.9, color: '#ffffff', kind: 'flash', rot: 0, vr: 0 });
    for (let i = 0; i < 3; i++) this.particles.push({ x: ctr.x + (this.rng() - 0.5) * this.cs * 0.6, y: ctr.y + (this.rng() - 0.5) * this.cs * 0.6, vx: 0, vy: -30, life: 0.5, max: 0.5, size: this.cs * 0.12, color: '#ffffff', kind: 'star', rot: 0, vr: 3 });
  }

  private sparkBurst(r: number, c: number, color: string, n: number) {
    const ctr = this.cellCenter(r, c);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, sp = 120 + this.rng() * 120;
      this.particles.push({ x: ctr.x, y: ctr.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, max: 0.45, size: this.cs * 0.1, color, kind: 'star', rot: 0, vr: 6 });
    }
  }

  private woodChips(r: number, c: number) {
    const ctr = this.cellCenter(r, c);
    for (let i = 0; i < 10; i++) {
      const a = this.rng() * Math.PI * 2, sp = 100 + this.rng() * 250;
      this.particles.push({ x: ctr.x, y: ctr.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150, life: 0.8, max: 0.8, size: this.cs * (0.1 + this.rng() * 0.12), color: i % 2 ? '#c8925a' : '#8a5428', kind: 'chip', rot: this.rng() * 6, vr: (this.rng() - 0.5) * 20, g: 1000 });
    }
  }

  private iceShards(r: number, c: number) {
    const ctr = this.cellCenter(r, c);
    for (let i = 0; i < 10; i++) {
      const a = this.rng() * Math.PI * 2, sp = 100 + this.rng() * 250;
      this.particles.push({ x: ctr.x, y: ctr.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 100, life: 0.7, max: 0.7, size: this.cs * (0.08 + this.rng() * 0.1), color: i % 2 ? '#e6f7ff' : '#9fd8ff', kind: 'shard', rot: this.rng() * 6, vr: (this.rng() - 0.5) * 20, g: 900 });
    }
  }

  private dustPuff(r: number, c: number) {
    const ctr = this.cellCenter(r, c);
    for (let i = 0; i < 6; i++) {
      const a = this.rng() * Math.PI * 2, sp = 30 + this.rng() * 60;
      this.particles.push({ x: ctr.x, y: ctr.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.7, max: 0.7, size: this.cs * (0.2 + this.rng() * 0.2), color: '#c9b08a', kind: 'flash', rot: 0, vr: 0 });
    }
    for (let i = 0; i < 4; i++) this.particles.push({ x: ctr.x + (this.rng() - 0.5) * this.cs * 0.7, y: ctr.y + (this.rng() - 0.5) * this.cs * 0.7, vx: 0, vy: -40, life: 0.7, max: 0.7, size: this.cs * 0.14, color: '#fffbe0', kind: 'star', rot: 0, vr: 4 });
  }

  private trail(x: number, y: number) {
    if (this.particles.length > 700) return;
    this.particles.push({ x, y, vx: (this.rng() - 0.5) * 40, vy: (this.rng() - 0.5) * 40, life: 0.35, max: 0.35, size: this.cs * 0.18, color: '#ffd27a', kind: 'flash', rot: 0, vr: 0 });
  }

  private flashCell(r: number, c: number) {
    const p = this.grid[r][c].piece;
    if (p) p.flash = 1;
  }

  // ------------------------------------------------------------------ render loop

  private loop(now: number) {
    if (this.destroyed) return;
    const dt = Math.min(0.05, (now - this.last) / 1000) * this.speed;
    this.last = now;
    this.time += dt;
    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  }

  private update(dt: number) {
    // tweens
    const done: Tween[] = [];
    for (const tw of this.tweens) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const e = tw.ease(k);
      for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e;
      if (k >= 1) done.push(tw);
    }
    if (done.length) {
      this.tweens = this.tweens.filter((t) => !done.includes(t));
      for (const d of done) d.done();
    }
    // particles
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.g) p.vy += p.g * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'spark') {
        p.vx *= 0.96;
        p.vy *= 0.96;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    for (const row of this.grid) for (const cell of row) if (cell.piece && cell.piece.flash > 0) cell.piece.flash = Math.max(0, cell.piece.flash - dt * 3);
    // hint
    if (!this.busy && !this.ended && !this.booster) {
      this.idleTime += dt;
      if (this.idleTime > 5 && !this.hint) this.hint = this.findAnyMove();
    }
  }

  private drawBackground() {
    if (this.bgCache) return this.bgCache;
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d')!;
    ctx.scale(this.dpr, this.dpr);
    const cs = this.cs;
    // outer glow frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(30,20,70,0.55)';
    for (let r = 0; r < this.rows; r++)
      for (let cc = 0; cc < this.cols; cc++) {
        if (!this.grid[r][cc].open) continue;
        ctx.fillRect(this.ox + cc * cs - 4, this.oy + r * cs - 4, cs + 8, cs + 8);
      }
    ctx.restore();
    for (let r = 0; r < this.rows; r++)
      for (let cc = 0; cc < this.cols; cc++) {
        if (!this.grid[r][cc].open) continue;
        const x = this.ox + cc * cs, y = this.oy + r * cs;
        const tile = (r + cc) % 2 ? this.sprites.tileDark : this.sprites.tileLight;
        if (tile) {
          ctx.globalAlpha = 0.5;
          ctx.drawImage(tile, x + 1, y + 1, cs - 2, cs - 2);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = (r + cc) % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.24)';
          roundRect(ctx, x + 1, y + 1, cs - 2, cs - 2, cs * 0.14);
          ctx.fill();
        }
      }
    this.bgCache = c;
    return c;
  }

  private draw() {
    const ctx = this.ctx;
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0;
    const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0;
    ctx.setTransform(1, 0, 0, 1, sx * d, sy * d);
    ctx.drawImage(this.drawBackground(), 0, 0);
    ctx.setTransform(d, 0, 0, d, sx * d, sy * d);
    const cs = this.cs;
    const S = this.sprites;
    // dust layer
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (cell.open && cell.dust > 0) ctx.drawImage(S.dust[cell.dust - 1], this.ox + c * cs + cs * 0.02, this.oy + r * cs + cs * 0.02, cs * 0.96, cs * 0.96);
      }
    // selection
    if (this.sel) {
      ctx.save();
      ctx.strokeStyle = '#fff6b0';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#fff6b0';
      ctx.shadowBlur = 12;
      roundRect(ctx, this.ox + this.sel.c * cs + 2, this.oy + this.sel.r * cs + 2, cs - 4, cs - 4, cs * 0.16);
      ctx.stroke();
      ctx.restore();
    }
    // pieces (clipped to board top)
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.ox - cs, this.oy, cs * (this.cols + 2), cs * this.rows + cs);
    ctx.clip();
    const hintSet = this.hint;
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const p = this.grid[r][c].piece;
        if (p) this.drawPiece(p, hintSet && hintSet.some((h) => h.r === r && h.c === c));
      }
    // pieces in transit that are no longer in the grid (dying)
    for (const tw of this.tweens) {
      const o = tw.obj as Piece;
      if (o && typeof o.sp === 'string' && o.alpha > 0 && !this.inGrid(o)) this.drawPiece(o, false);
    }
    ctx.restore();
    // ice & boxes
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        if (!cell.open) continue;
        if (cell.ice > 0) {
          ctx.globalAlpha = cell.ice > 1 ? 0.72 : 0.6;
          ctx.drawImage(S.ice[cell.ice - 1], this.ox + c * cs, this.oy + r * cs, cs, cs);
          ctx.globalAlpha = 1;
        }
        if (cell.box > 0) ctx.drawImage(S.box[Math.min(3, cell.box) - 1], this.ox + c * cs, this.oy + r * cs, cs, cs);
      }
    // beams
    for (const b of this.beams) {
      const a = Math.min(1, b.life / 0.3);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 6;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      const mx = (b.x1 + b.x2) / 2 + Math.sin(this.time * 40 + b.x2) * 10, my = (b.y1 + b.y2) / 2 + Math.cos(this.time * 40 + b.y2) * 10;
      ctx.moveTo(b.x1, b.y1);
      ctx.quadraticCurveTo(mx, my, b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    // flyers
    for (const f of this.flyers) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      const s = cs * f.scale;
      ctx.drawImage(f.sprite, -s / 2, -s / 2, s, s);
      ctx.restore();
    }
    // particles
    for (const p of this.particles) this.drawParticle(p);
    // booster target hint
    if (this.booster) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.06 + Math.sin(this.time * 6) * 0.04) + ')';
      ctx.fillRect(this.ox, this.oy, cs * this.cols, cs * this.rows);
      ctx.restore();
    }
  }

  private inGrid(p: Piece) {
    const r = Math.round(p.y), c = Math.round(p.x);
    return this.grid[r]?.[c]?.piece === p;
  }

  private drawPiece(p: Piece, hint: boolean | null) {
    const ctx = this.ctx;
    const cs = this.cs;
    const S = this.sprites;
    const img = p.sp === 'none' ? S.pieces[p.color] : S.special(p.sp);
    if (!img) return;
    let scale = p.scale;
    let rot = p.rot;
    if (p.sp !== 'none') scale *= 1 + Math.sin(this.time * 4 + p.id) * 0.04;
    if (p.sp === 'rainbow') rot += this.time * 1.5;
    if (hint) scale *= 1 + Math.abs(Math.sin(this.time * 6)) * 0.14;
    const x = this.ox + (p.x + 0.5) * cs, y = this.oy + (p.y + 0.5) * cs;
    const s = cs * 0.94 * scale;
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
    if (p.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = p.flash * 0.7;
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
    }
    ctx.restore();
  }

  private drawParticle(p: Particle) {
    const ctx = this.ctx;
    const a = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.globalAlpha = a;
    switch (p.kind) {
      case 'shard':
      case 'chip':
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.8, p.size * 0.6);
        ctx.lineTo(-p.size * 0.8, p.size * 0.6);
        ctx.closePath();
        ctx.fill();
        break;
      case 'spark':
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'star': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const s = p.size * (0.5 + a * 0.5);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const rr = i % 2 ? s * 0.3 : s;
          ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.fill();
        break;
      }
      case 'flash': {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size / 2);
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = a * 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'ring':
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 8 * a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (p.size / 2) * (1 - a * 0.8), 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'text':
        ctx.font = `900 ${p.size}px Rubik, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(40,20,60,0.8)';
        ctx.strokeText(p.text!, p.x, p.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(p.text!, p.x, p.y);
        break;
    }
    ctx.restore();
  }
}
