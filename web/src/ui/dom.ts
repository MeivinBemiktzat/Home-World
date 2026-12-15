// DOM helpers, SVG icon set, modals, sheets, toasts, flying reward icons, confetti and the builder character.
import { sfx } from '../core/audio';
import { FLUENT } from './fluent';

type Child = Node | string | number | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, any> = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') {
      const ev = k.slice(2).toLowerCase();
      if (ev === 'click') {
        el.addEventListener('click', (e) => {
          sfx.unlock();
          sfx.click();
          v(e);
        });
      } else el.addEventListener(ev, v);
    } else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function svg(markup: string): HTMLElement {
  const span = document.createElement('span');
  span.style.display = 'contents';
  span.innerHTML = markup;
  return span;
}

// ------------------------------------------------------------------ icons (inline SVG)

const grad = (id: string, a: string, b: string) => `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
let gid = 0;
const uid = () => 'g' + gid++;

export const ICON = {
  coin: () => {
    const g = uid();
    return `<svg viewBox="0 0 40 40">${grad(g, '#ffe680', '#e8a41c')}<circle cx="20" cy="20" r="17" fill="url(#${g})" stroke="#a8670c" stroke-width="2.5"/><circle cx="20" cy="20" r="11.5" fill="none" stroke="#fff3b0" stroke-width="2" opacity=".8"/><text x="20" y="26" font-size="16" font-weight="900" text-anchor="middle" fill="#a8670c" font-family="Rubik,Arial">₪</text><ellipse cx="14" cy="12" rx="5" ry="2.5" fill="#fff" opacity=".7" transform="rotate(-30 14 12)"/></svg>`;
  },
  star: () => {
    const g = uid();
    return `<svg viewBox="0 0 40 40">${grad(g, '#fff07a', '#ffb000')}<path d="M20 3l5.2 10.6 11.7 1.7-8.5 8.2 2 11.6L20 29.6 9.6 35.1l2-11.6-8.5-8.2 11.7-1.7z" fill="url(#${g})" stroke="#c07a00" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 14l4-1" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;
  },
  diamond: () => {
    const g = uid();
    return `<svg viewBox="0 0 40 40">${grad(g, '#a6f0ff', '#2a8ff0')}<path d="M10 6h20l8 10-18 20L2 16z" fill="url(#${g})" stroke="#1a5fb0" stroke-width="2.4" stroke-linejoin="round"/><path d="M2 16h36M14 6l-4 10 10 20 10-20-4-10" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/></svg>`;
  },
  gear: () => `<svg viewBox="0 0 24 24"><path fill="#fff" d="M19.4 13a7.7 7.7 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.7 7.7 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.7h4l.4-2.7a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>`,
  tasks: () => {
    const g = uid();
    return `<svg viewBox="0 0 40 40">${grad(g, '#fff', '#ffe2a0')}<rect x="7" y="5" width="26" height="31" rx="4" fill="url(#${g})" stroke="#b57a1c" stroke-width="2.4"/><rect x="14" y="2.5" width="12" height="6" rx="2" fill="#7446e0"/><path d="M12 16l3 3 5-6M12 26l3 3 5-6" stroke="#2b9a3a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M23 17h6M23 27h6" stroke="#b57a1c" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  },
  gift: () => `<svg viewBox="0 0 40 40"><rect x="5" y="16" width="30" height="20" rx="3" fill="#ff5f8f" stroke="#b02a55" stroke-width="2.4"/><rect x="3" y="11" width="34" height="8" rx="2.5" fill="#ff86aa" stroke="#b02a55" stroke-width="2.4"/><rect x="17" y="11" width="6" height="25" fill="#ffd34d"/><path d="M20 11c-4-7-11-6-9-1 1 2 5 1 9 1zm0 0c4-7 11-6 9-1-1 2-5 1-9 1z" fill="#ffd34d" stroke="#c08a10" stroke-width="2"/></svg>`,
  target: () => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#ff4d5e" stroke="#a81a2a" stroke-width="2.4"/><circle cx="20" cy="20" r="11" fill="#fff"/><circle cx="20" cy="20" r="6.5" fill="#ff4d5e"/><circle cx="20" cy="20" r="2.5" fill="#fff"/><path d="M20 20L34 6M30 4l4 2 2 4" stroke="#4a2a1a" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`,
  brush: () => `<svg viewBox="0 0 40 40"><path d="M28 4l8 8-14 14-8-8z" fill="#3fa0ff" stroke="#1a5fb0" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 18l8 8c-2 6-8 9-16 9 2-3 1-6 2-10 1-3 3-6 6-7z" fill="#ffcf3f" stroke="#b57a1c" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
  sofa: () => `<svg viewBox="0 0 40 40"><rect x="7" y="10" width="26" height="14" rx="5" fill="#8f5cff" stroke="#4a2299" stroke-width="2.4"/><rect x="3" y="18" width="34" height="12" rx="5" fill="#a77bff" stroke="#4a2299" stroke-width="2.4"/><rect x="7" y="29" width="4" height="6" rx="1.5" fill="#6b4226"/><rect x="29" y="29" width="4" height="6" rx="1.5" fill="#6b4226"/></svg>`,
  map: () => `<svg viewBox="0 0 40 40"><path d="M4 9l10-4 12 4 10-4v26l-10 4-12-4-10 4z" fill="#7be07f" stroke="#1d7a2a" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 5v26M26 9v26" stroke="#1d7a2a" stroke-width="2"/><path d="M8 24c4-6 8 2 12-4s8 0 12-6" stroke="#ff5f8f" stroke-width="2.4" fill="none" stroke-dasharray="3 3"/></svg>`,
  home: () => `<svg viewBox="0 0 40 40"><path d="M5 19L20 6l15 13" fill="none" stroke="#c43d2a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 17v17h22V17L20 8z" fill="#fff3d6" stroke="#b57a1c" stroke-width="2.4" stroke-linejoin="round"/><rect x="17" y="24" width="7" height="10" rx="1.5" fill="#6b4226"/></svg>`,
  hammer: () => `<svg viewBox="0 0 40 40"><rect x="17" y="14" width="6" height="24" rx="2.5" fill="#b57a3c" stroke="#6b4226" stroke-width="2" transform="rotate(35 20 26)"/><rect x="6" y="4" width="24" height="11" rx="3" fill="#9aa4b5" stroke="#4a5468" stroke-width="2.4" transform="rotate(35 18 10)"/></svg>`,
  broom: () => `<svg viewBox="0 0 40 40"><rect x="24" y="2" width="4" height="22" rx="2" fill="#b57a3c" stroke="#6b4226" stroke-width="1.6" transform="rotate(25 26 13)"/><path d="M12 22l12 5-4 11c-5 1-10-1-14-5z" fill="#ffcf3f" stroke="#b57a1c" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 28l8 4M10 32l7 3" stroke="#b57a1c" stroke-width="1.8"/></svg>`,
  shuffle: () => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#3fa0ff" stroke="#1a5fb0" stroke-width="2.4"/><path d="M10 15h6c5 0 6 10 11 10h4M10 25h6c2 0 3-2 4-4M24 15h7M28 11l4 4-4 4M28 21l4 4-4 4" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  plus5: () => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#4cc75a" stroke="#1d7a2a" stroke-width="2.4"/><text x="20" y="27" text-anchor="middle" font-size="18" font-weight="900" fill="#fff" font-family="Rubik,Arial">+5</text></svg>`,
  close: () => `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>`,
  check: () => `<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  rotate: () => `<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M18 2v6h-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  move: () => `<svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`,
  swap: () => `<svg viewBox="0 0 24 24"><path d="M4 8h14l-4-4M20 16H6l4 4" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  trash: () => `<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  back: () => `<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: () => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffffff" opacity=".0"/><rect x="12" y="10" width="6" height="20" rx="2" fill="#7446e0"/><rect x="22" y="10" width="6" height="20" rx="2" fill="#7446e0"/></svg>`,
  lock: () => `<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="#ffcf3f" stroke="#a8670c" stroke-width="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#a8670c" stroke-width="2.4" fill="none"/></svg>`,
  eye: () => `<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="12" r="3.2" fill="#fff"/></svg>`,
  roof: () => `<svg viewBox="0 0 24 24"><path d="M2 12L12 4l10 8" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 10v10h14V10" stroke="#fff" stroke-width="2.4" fill="none"/></svg>`,
  rocket: () => `<svg viewBox="0 0 40 40"><path d="M20 3c7 5 9 13 7 22H13C11 16 13 8 20 3z" fill="#eef2f8" stroke="#4a5468" stroke-width="2.2"/><circle cx="20" cy="15" r="4" fill="#3fa0ff" stroke="#1a5fb0" stroke-width="1.6"/><path d="M13 21l-5 7 5 1M27 21l5 7-5 1" fill="#ff4d5e" stroke="#a81a2a" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 26l4 10 4-10z" fill="#ffb347"/></svg>`,
  bomb: () => `<svg viewBox="0 0 40 40"><circle cx="18" cy="23" r="13" fill="#2a2d3d" stroke="#0d0e15" stroke-width="2"/><rect x="21" y="7" width="8" height="6" rx="1.5" fill="#c9a25a" transform="rotate(35 25 10)"/><path d="M28 7c3-3 6-2 7 1" stroke="#8a6a3a" stroke-width="2.2" fill="none"/><circle cx="35" cy="8" r="3" fill="#ffcf3f"/><ellipse cx="13" cy="18" rx="4" ry="2.4" fill="#fff" opacity=".5" transform="rotate(-35 13 18)"/></svg>`,
  rainbow: () => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#fff"/><path d="M20 4a16 16 0 0 1 16 16H20z" fill="#ff3b4f"/><path d="M36 20a16 16 0 0 1-16 16V20z" fill="#2f8cff"/><path d="M20 36A16 16 0 0 1 4 20h16z" fill="#34c759"/><path d="M4 20A16 16 0 0 1 20 4v16z" fill="#ffcc22"/><circle cx="20" cy="20" r="16" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="14" cy="13" r="4" fill="#fff" opacity=".6"/></svg>`,
  sound: () => `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#7446e0"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" stroke="#7446e0" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
  play: () => `<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="#fff"/></svg>`,
};

export function icon(name: keyof typeof ICON): HTMLElement {
  return svg(ICON[name]());
}

// ------------------------------------------------------------------ builder character (friendly contractor)

export function builderSvg(): string {
  return `<svg viewBox="0 0 120 140">
  <defs><radialGradient id="bsk" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffe0c4"/><stop offset="1" stop-color="#f0b98f"/></radialGradient>
  <linearGradient id="bhe" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f2a51a"/></linearGradient>
  <linearGradient id="bsh" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4f86d8"/><stop offset="1" stop-color="#2f5ea8"/></linearGradient></defs>
  <path d="M18 140c2-28 18-42 42-42s40 14 42 42z" fill="url(#bsh)" stroke="#1f3f78" stroke-width="3"/>
  <path d="M44 100l16 18 16-18" fill="#fff" stroke="#1f3f78" stroke-width="2.5"/>
  <rect x="38" y="112" width="44" height="28" rx="4" fill="#ff9a2e" stroke="#a4520e" stroke-width="2.5"/>
  <path d="M46 120h28" stroke="#ffe066" stroke-width="4"/>
  <ellipse cx="60" cy="66" rx="30" ry="33" fill="url(#bsk)" stroke="#b07850" stroke-width="2.5"/>
  <path d="M33 72c2 20 14 30 27 30s25-10 27-30c-6 8-14 10-27 10s-21-2-27-10z" fill="#6b4a32" stroke="#3e2a1c" stroke-width="2.5"/>
  <path d="M48 80c6 4 18 4 24 0" stroke="#3e2a1c" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="48" cy="62" rx="4.5" ry="5.5" fill="#2a1a10"/><ellipse cx="72" cy="62" rx="4.5" ry="5.5" fill="#2a1a10"/>
  <circle cx="49.5" cy="60" r="1.6" fill="#fff"/><circle cx="73.5" cy="60" r="1.6" fill="#fff"/>
  <path d="M41 52q7-5 14 0M65 52q7-5 14 0" stroke="#3e2a1c" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="60" cy="72" rx="5" ry="4" fill="#e89c78"/>
  <circle cx="40" cy="72" r="5" fill="#ff9a8a" opacity=".45"/><circle cx="80" cy="72" r="5" fill="#ff9a8a" opacity=".45"/>
  <path d="M26 46c0-22 14-34 34-34s34 12 34 34z" fill="url(#bhe)" stroke="#b57a1c" stroke-width="3"/>
  <rect x="20" y="42" width="80" height="9" rx="4.5" fill="#ffcf3f" stroke="#b57a1c" stroke-width="3"/>
  <path d="M54 14h12v28H54z" fill="#ffe680" stroke="#b57a1c" stroke-width="2.5"/>
  </svg>`;
}

// ------------------------------------------------------------------ overlays

const overlay = () => document.getElementById('overlay')!;

export interface ModalOpts {
  title: string;
  color?: '' | 'green' | 'orange' | 'blue' | 'red';
  body: (Node | string)[] | Node;
  foot?: (Node | string)[];
  closable?: boolean;
  onClose?: () => void;
  width?: string;
}

const modalStack: { el: HTMLElement; close: () => void; closable: boolean }[] = [];

export function modal(o: ModalOpts) {
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    bd.remove();
    const i = modalStack.findIndex((m) => m.el === bd);
    if (i >= 0) modalStack.splice(i, 1);
    o.onClose?.();
  };
  const box = h('div', { class: 'modal', style: o.width ? { width: o.width } : {} },
    h('div', { class: 'modal-head ' + (o.color || '') }, o.title),
    o.closable !== false ? h('button', { class: 'close-x', onclick: close }, icon('close')) : null,
    h('div', { class: 'modal-body' }, ...(Array.isArray(o.body) ? o.body : [o.body])),
    o.foot ? h('div', { class: 'modal-foot' }, ...o.foot) : null,
  );
  const bd = h('div', { class: 'backdrop' }, box);
  bd.addEventListener('click', (e) => {
    if (e.target === bd && o.closable !== false) close();
  });
  overlay().appendChild(bd);
  modalStack.push({ el: bd, close, closable: o.closable !== false });
  return { close, el: bd, box };
}

/** Closes the top-most closable modal (Android back button). Returns true if something was closed. */
export function closeTopModal(): boolean {
  for (let i = modalStack.length - 1; i >= 0; i--) {
    if (modalStack[i].closable) {
      modalStack[i].close();
      return true;
    }
    return true; // a non-closable modal swallows back
  }
  return false;
}

export function closeAllModals() {
  while (modalStack.length) modalStack[modalStack.length - 1].close();
}

export function hasModal() {
  return modalStack.length > 0;
}

export function toast(text: string, ms = 2000) {
  const t = h('div', { class: 'toast' }, text);
  document.getElementById('toasts')!.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity .3s';
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 300);
  }, ms);
}

/** Animates icons flying from a point to a target element. */
export function flyIcons(kind: 'coin' | 'star' | 'diamond', from: { x: number; y: number }, to: HTMLElement | null, count = 8) {
  if (!to) return;
  const r = to.getBoundingClientRect();
  const tx = r.left + 18, ty = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const el = h('div', { class: 'fly-icon' }, icon(kind));
    el.style.left = from.x - 17 + 'px';
    el.style.top = from.y - 17 + 'px';
    document.body.appendChild(el);
    const dx = (Math.random() - 0.5) * 140, dy = (Math.random() - 0.5) * 140;
    const delay = i * 55;
    el.animate(
      [
        { transform: 'translate(0,0) scale(0.4)', opacity: 0 },
        { transform: `translate(${dx}px,${dy}px) scale(1.1)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${tx - from.x}px,${ty - from.y}px) scale(0.7)`, opacity: 1 },
      ],
      { duration: 850, delay, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards' },
    ).onfinish = () => {
      el.remove();
      to.classList.remove('bump');
      void to.offsetWidth;
      to.classList.add('bump');
      if (kind === 'coin') sfx.coin();
      else sfx.star();
    };
  }
}

export function confetti(n = 80) {
  const cols = ['#ff3b4f', '#2f8cff', '#34c759', '#ffcc22', '#a95cff', '#ff8a1e'];
  for (let i = 0; i < n; i++) {
    const el = h('div', { class: 'confetti' });
    el.style.background = cols[i % cols.length];
    el.style.left = Math.random() * 100 + 'vw';
    el.style.top = '-20px';
    el.style.borderRadius = Math.random() < 0.5 ? '50%' : '2px';
    document.body.appendChild(el);
    const dur = 1800 + Math.random() * 1600;
    el.animate(
      [
        { transform: `translate(0,0) rotate(0)` },
        { transform: `translate(${(Math.random() - 0.5) * 200}px, ${window.innerHeight + 40}px) rotate(${Math.random() * 1080}deg)` },
      ],
      { duration: dur, delay: Math.random() * 400, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' },
    ).onfinish = () => el.remove();
  }
}

const speeches = new Set<() => void>();
/** Removes builder speech bubbles without running their follow-ups (on screen change). */
export function dismissSpeeches() {
  speeches.forEach((k) => k());
  speeches.clear();
}

export function speech(text: string, opts: { title?: string; onDone?: () => void; bottom?: number } = {}) {
  const el = h('div', { class: 'speech' }, h('div', { class: 'avatar', html: builderSvg() }), h('div', { class: 'text' }, h('b', {}, opts.title || 'יוסף הקבלן'), text));
  if (opts.bottom !== undefined) el.style.bottom = opts.bottom + 'px';
  overlay().appendChild(el);
  let done = false;
  const close = () => {
    if (done) return;
    done = true;
    el.remove();
    speeches.delete(kill);
    opts.onDone?.();
  };
  const kill = () => {
    done = true;
    el.remove();
  };
  speeches.add(kill);
  el.addEventListener('click', close);
  setTimeout(close, 4200);
  return close;
}

export function priceTag(p: { coins?: number; diamonds?: number; stars?: number }) {
  const parts: HTMLElement[] = [];
  if (p.stars) parts.push(h('span', { class: 'price' }, icon('star'), String(p.stars)));
  if (p.coins) parts.push(h('span', { class: 'price' }, icon('coin'), p.coins.toLocaleString('he-IL')));
  if (p.diamonds) parts.push(h('span', { class: 'price' }, icon('diamond'), String(p.diamonds)));
  if (!parts.length) parts.push(h('span', { class: 'price' }, 'חינם'));
  return h('span', { style: { display: 'inline-flex', gap: '8px' } }, ...parts);
}

/** A professional colour icon (Fluent Emoji Flat set) as an <img>. */
export function fluent(name: string, size = 28, extra: Record<string, string> = {}): HTMLImageElement {
  const svgText = FLUENT[name] || FLUENT['sparkles'];
  const img = document.createElement('img');
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
  img.alt = '';
  img.draggable = false;
  img.className = 'fluent';
  Object.assign(img.style, { width: size + 'px', height: size + 'px' }, extra);
  return img;
}
