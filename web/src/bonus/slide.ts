// "פאזל החדר" – 3×3 sliding-tile puzzle of a room picture (composed from the room sprites).
// The shuffle is always a sequence of random legal moves from the solved state, so it is solvable.
// Difficulty: deeper shuffle and less time.
import { artImage } from '../assets/art';
import { h } from '../ui/dom';
import { sfx } from '../core/audio';
import { GameCtx, Game, Loop, pick, roundRect, stars3 } from './frame';

const ROOMS: { sprite: string; wall: [string, string]; floor: [string, string]; extra: string[] }[] = [
  { sprite: 'room_living', wall: ['#ffe3b8', '#f6c98e'], floor: ['#c98a52', '#9c6233'], extra: ['d_plant', 'r_sparkle'] },
  { sprite: 'room_kitchen', wall: ['#d9f3e6', '#a9dcc4'], floor: ['#e8e0d0', '#b9ad98'], extra: ['p_apple', 'p_orange'] },
  { sprite: 'room_bedroom', wall: ['#e3e6ff', '#bcc3f5'], floor: ['#b98a6a', '#8a5f42'], extra: ['d_lamp', 'p_star'] },
  { sprite: 'room_bathroom', wall: ['#d6f1ff', '#a4d8f2'], floor: ['#f0f0f0', '#c4ccd2'], extra: ['p_drop', 'd_plant'] },
  { sprite: 'room_study', wall: ['#fff0c9', '#f0d18f'], floor: ['#a5764f', '#7a5233'], extra: ['r_ruler', 'd_lamp'] },
];

/** Draws the target picture once: wall, window, frame, floor, rug, the room sprite and decorations. */
function composePicture(size: number): string {
  const room = pick(ROOMS);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!;
  const fl = size * 0.64;
  let g = c.createLinearGradient(0, 0, 0, fl);
  g.addColorStop(0, room.wall[0]);
  g.addColorStop(1, room.wall[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, size, fl);
  // wallpaper stripes
  c.fillStyle = 'rgba(255,255,255,.22)';
  for (let x = 0; x < size; x += size / 12) c.fillRect(x, 0, size / 40, fl);
  // window with sky
  const wx = size * 0.07, wy = size * 0.08, ww = size * 0.3, wh = size * 0.3;
  c.fillStyle = '#fff';
  roundRect(c, wx - 8, wy - 8, ww + 16, wh + 16, 10);
  c.fill();
  g = c.createLinearGradient(0, wy, 0, wy + wh);
  g.addColorStop(0, '#6ec3ff');
  g.addColorStop(1, '#c9ecff');
  c.fillStyle = g;
  c.fillRect(wx, wy, ww, wh);
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(wx + ww * 0.3, wy + wh * 0.35, ww * 0.1, 0, Math.PI * 2);
  c.arc(wx + ww * 0.42, wy + wh * 0.32, ww * 0.12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffd23f';
  c.beginPath();
  c.arc(wx + ww * 0.75, wy + wh * 0.28, ww * 0.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff';
  c.fillRect(wx + ww / 2 - 3, wy, 6, wh);
  c.fillRect(wx, wy + wh / 2 - 3, ww, 6);
  // picture frame
  const px = size * 0.64, py = size * 0.1, pw = size * 0.26, ph = size * 0.2;
  c.fillStyle = '#8a5a2b';
  c.fillRect(px - 7, py - 7, pw + 14, ph + 14);
  g = c.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, '#ffb36b');
  g.addColorStop(1, '#ff6f61');
  c.fillStyle = g;
  c.fillRect(px, py, pw, ph);
  c.fillStyle = '#3e8e41';
  c.beginPath();
  c.moveTo(px, py + ph);
  c.lineTo(px + pw * 0.35, py + ph * 0.45);
  c.lineTo(px + pw * 0.6, py + ph * 0.75);
  c.lineTo(px + pw * 0.8, py + ph * 0.5);
  c.lineTo(px + pw, py + ph);
  c.fill();
  // floor boards
  g = c.createLinearGradient(0, fl, 0, size);
  g.addColorStop(0, room.floor[0]);
  g.addColorStop(1, room.floor[1]);
  c.fillStyle = g;
  c.fillRect(0, fl, size, size - fl);
  c.strokeStyle = 'rgba(0,0,0,.12)';
  c.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    const y = fl + ((size - fl) * i) / 6;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(size, y);
    c.stroke();
  }
  c.fillStyle = 'rgba(0,0,0,.18)';
  c.fillRect(0, fl - 3, size, 8);
  // rug
  c.fillStyle = 'rgba(200,60,80,.55)';
  c.beginPath();
  c.ellipse(size * 0.5, size * 0.86, size * 0.34, size * 0.07, 0, 0, Math.PI * 2);
  c.fill();
  const draw = (name: string, cx: number, cy: number, s: number) => {
    const im = artImage(name);
    if (im) c.drawImage(im, cx - s / 2, cy - s / 2, s, s);
  };
  draw(room.extra[0], size * 0.14, size * 0.7, size * 0.26);
  draw(room.extra[1], size * 0.86, size * 0.5, size * 0.17);
  draw(room.sprite, size * 0.54, size * 0.6, size * 0.58);
  return cv.toDataURL();
}

export const slideTime = (d: number, special: boolean) => Math.round(110 - 40 * d - (special ? 10 : 0));

export function startSlide(ctx: GameCtx): Game {
  const { d, special } = ctx;
  const N = 3;
  const total = slideTime(d, special);
  let left = total;
  let over = false;
  let moves = 0;
  const pic = composePicture(480);

  // board[pos] = tile id (N*N-1 = empty)
  const E = N * N - 1;
  const board = Array.from({ length: N * N }, (_, i) => i);
  const neighbours = (p: number) => {
    const r = Math.floor(p / N), c = p % N, out: number[] = [];
    if (r > 0) out.push(p - N);
    if (r < N - 1) out.push(p + N);
    if (c > 0) out.push(p - 1);
    if (c < N - 1) out.push(p + 1);
    return out;
  };
  const solved = () => board.every((t, i) => t === i);
  const shuffleMoves = 22 + Math.round(30 * d) + (special ? 6 : 0);
  do {
    let empty = board.indexOf(E), prev = -1;
    for (let i = 0; i < shuffleMoves; i++) {
      const opts = neighbours(empty).filter((p) => p !== prev);
      const p = pick(opts);
      [board[empty], board[p]] = [board[p], board[empty]];
      prev = empty;
      empty = p;
    }
  } while (solved());

  // ---- DOM
  const tiles: HTMLElement[] = [];
  const boardEl = h('div', { class: 'bn-sboard' });
  for (let id = 0; id < N * N - 1; id++) {
    const r = Math.floor(id / N), c = id % N;
    const t = h(
      'div',
      { class: 'bn-stile', style: { backgroundImage: `url(${pic})`, backgroundSize: `${N * 100}% ${N * 100}%`, backgroundPosition: `${(c / (N - 1)) * 100}% ${(r / (N - 1)) * 100}%` } },
      h('span', { class: 'bn-snum' }, String(id + 1)),
    );
    t.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      tap(id);
    });
    tiles.push(t);
    boardEl.appendChild(t);
  }
  const last = h('div', { class: 'bn-stile bn-slast', style: { backgroundImage: `url(${pic})`, backgroundSize: `${N * 100}% ${N * 100}%`, backgroundPosition: '100% 100%' } });
  boardEl.appendChild(last);
  const preview = h('div', { class: 'bn-spreview' }, h('div', { class: 'bn-spreview-img', style: { backgroundImage: `url(${pic})` } }), h('div', { class: 'bn-spreview-cap' }, 'התמונה'));
  const wrap = h('div', { class: 'bn-swrap' }, preview, boardEl);
  ctx.stage.appendChild(wrap);

  let cell = 60;
  const layout = () => {
    const r = ctx.stage.getBoundingClientRect();
    const landscape = r.width >= r.height;
    const size = Math.floor(landscape ? Math.min(r.height * 0.88, r.width * 0.6) : Math.min(r.width * 0.92, r.height * 0.62));
    boardEl.style.width = boardEl.style.height = size + 'px';
    const pv = Math.round(landscape ? Math.min(size * 0.45, r.width - size - 40) : Math.min(size * 0.38, r.height - size - 40));
    preview.style.setProperty('--pv', Math.max(50, pv) + 'px');
    wrap.classList.toggle('bn-portrait', !landscape);
    cell = (size - 8) / N;
    place();
  };
  const place = () => {
    for (let p = 0; p < board.length; p++) {
      const id = board[p];
      if (id === E) continue;
      const t = tiles[id];
      t.style.width = t.style.height = cell - 4 + 'px';
      t.style.transform = `translate(${(p % N) * cell + 6}px, ${Math.floor(p / N) * cell + 6}px)`;
      t.classList.toggle('bn-sok', p === id);
    }
    last.style.width = last.style.height = cell - 4 + 'px';
    last.style.transform = `translate(${(N - 1) * cell + 6}px, ${(N - 1) * cell + 6}px)`;
  };

  function tap(id: number) {
    if (over) return;
    const p = board.indexOf(id), e = board.indexOf(E);
    const pr = Math.floor(p / N), pc = p % N, er = Math.floor(e / N), ec = e % N;
    if (pr !== er && pc !== ec) {
      sfx.bad();
      tiles[id].classList.remove('bn-shake');
      void tiles[id].offsetWidth;
      tiles[id].classList.add('bn-shake');
      return;
    }
    // slide every tile between the tapped one and the gap
    const step = pr === er ? (pc < ec ? 1 : -1) : pr < er ? N : -N;
    let gap = e;
    while (gap !== p) {
      const from = gap - step;
      [board[gap], board[from]] = [board[from], board[gap]];
      gap = from;
    }
    moves++;
    sfx.swap();
    place();
    ctx.hud.target(`מהלכים ${moves}`);
    if (solved()) {
      over = true;
      boardEl.classList.add('bn-solved');
      setTimeout(() => sfx.build(), 150);
      const frac = left / total;
      const score = potential();
      ctx.hud.score(score);
      ctx.finish({ win: true, score, stars: stars3(frac >= 0.5 ? 3 : frac >= 0.25 ? 2 : 1) }, 1400);
    }
  }

  const potential = () => 200 + Math.round(Math.max(0, left)) * 10;
  ctx.hud.score(potential());
  ctx.hud.target('מהלכים 0', 'ui_tasks');
  ctx.hud.time(1, total);
  layout();
  window.addEventListener('resize', layout);

  const loop = new Loop((dt) => {
    if (over) return;
    left -= dt;
    ctx.hud.time(left / total, left);
    ctx.hud.score(potential());
    if (left <= 0) {
      over = true;
      loop.stop();
      ctx.hud.score(0);
      ctx.finish({ win: false, score: 0, stars: 0 }, 600);
    }
  });
  loop.start();

  return {
    pause: (p) => loop.setPaused(p),
    debug: () => ({ board: board.slice(), moves, left, over }),
    destroy() {
      loop.stop();
      window.removeEventListener('resize', layout);
      wrap.remove();
    },
  };
}
