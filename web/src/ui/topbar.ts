// Currency bar shared by the home, map and design screens.
import { store } from '../core/state';
import { h, icon } from './dom';

export interface TopbarOpts {
  onSettings?: () => void;
  onBack?: () => void;
  onShop?: () => void;
  /** extra small buttons next to the settings gear */
  extra?: HTMLElement[];
}

const live = new Set<() => void>();

export function topbar(o: TopbarOpts = {}) {
  const num = (v: number) => v.toLocaleString('he-IL');
  const stars = h('span', { class: 'num' }, num(store.s.stars));
  const coins = h('span', { class: 'num' }, num(store.s.coins));
  const dia = h('span', { class: 'num' }, num(store.s.diamonds));
  const starRes = h('div', { class: 'res', id: 'res-stars' }, icon('star'), stars);
  const coinRes = h('div', { class: 'res', id: 'res-coins', onclick: () => o.onShop?.() }, icon('coin'), coins, o.onShop ? h('span', { class: 'plus' }, '+') : null);
  const diaRes = h('div', { class: 'res', id: 'res-diamonds', onclick: () => o.onShop?.() }, icon('diamond'), dia, o.onShop ? h('span', { class: 'plus' }, '+') : null);
  const bar = h('div', { class: 'topbar' },
    o.onBack ? h('button', { class: 'icon-btn', onclick: o.onBack, 'aria-label': 'חזרה' }, icon('back')) : null,
    starRes, coinRes, diaRes,
    h('div', { class: 'spacer' }),
    ...(o.extra || []),
    o.onSettings ? h('button', { class: 'icon-btn', onclick: o.onSettings, 'aria-label': 'הגדרות' }, icon('gear')) : null,
  );
  // animated counters
  const shown = { stars: store.s.stars, coins: store.s.coins, diamonds: store.s.diamonds };
  const anim = (key: 'stars' | 'coins' | 'diamonds', el: HTMLElement, target: number, delay: number) => {
    const from = shown[key];
    if (from === target) return;
    shown[key] = target;
    const t0 = performance.now() + delay;
    const step = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - t0) / 600));
      el.textContent = num(Math.round(from + (target - from) * k));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const off = store.on('currency', (c) => {
    if (!bar.isConnected) return;
    // gains are delayed slightly so they land together with flying icons
    anim('stars', stars, c.stars, c.stars > shown.stars ? 700 : 0);
    anim('coins', coins, c.coins, c.coins > shown.coins ? 700 : 0);
    anim('diamonds', dia, c.diamonds, c.diamonds > shown.diamonds ? 700 : 0);
  });
  const dispose = () => {
    off();
    live.delete(dispose);
  };
  live.add(dispose);
  (bar as any).dispose = dispose;
  return bar;
}

export function disposeTopbar(el: Element | null) {
  (el as any)?.dispose?.();
}
