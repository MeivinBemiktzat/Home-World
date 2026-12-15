// Entry point: boot sequence, screen router, Android lifecycle hooks.
import '@fontsource/rubik/hebrew-400.css';
import '@fontsource/rubik/hebrew-500.css';
import '@fontsource/rubik/hebrew-700.css';
import '@fontsource/rubik/hebrew-900.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/latin-900.css';
import './styles/main.css';
import { store } from './core/state';
import { sfx } from './core/audio';
import { ensureMissions } from './core/economy';
import { nextFrame } from './core/util';
import { closeTopModal, closeAllModals, hasModal, dismissSpeeches } from './ui/dom';
import { HomeScreen } from './ui/home';
import { preloadArt } from './assets/art';
import { applyHouse, houseInfo } from './data/houses';
import { playBonus, bonusBack, bonusPause } from './bonus';
import { MapScreen, GameScreen, levelIntro, PlayNav } from './ui/play';

declare global {
  interface Window {
    hwOnBack?: () => boolean;
    hwOnPause?: () => void;
    hwOnResume?: () => void;
  }
}

type Screen = { hide(): void; back(): boolean };

const screens = document.getElementById('screens')!;
const fill = document.getElementById('boot-fill') as HTMLElement;
const setProgress = async (p: number) => {
  fill.style.width = Math.round(p * 100) + '%';
  await nextFrame();
  await nextFrame();
};

let current: Screen | null = null;
let home: HomeScreen;
let homeViewMod: typeof import('./home/engine');

function setScreen(s: Screen & { show(host: HTMLElement): void }) {
  current?.hide();
  closeAllModals();
  dismissSpeeches();
  current = s;
  s.show(screens);
}

const nav: PlayNav = {
  home: () => {
    setScreen(home);
  },
  map: () => {
    setScreen(new MapScreen(nav));
  },
  playLevel: (n: number) => {
    setScreen(new GameScreen(n, nav));
  },
};

async function boot() {
  await setProgress(0.05);
  store.load();
  applyHouse(store.s.house);
  ensureMissions();
  await setProgress(0.15);
  try {
    await (document as any).fonts?.load?.('700 16px Rubik');
  } catch {}
  await setProgress(0.2);
  await preloadArt();
  await setProgress(0.25);
  homeViewMod = await import('./home/engine');
  await setProgress(0.45);
  const canvas = document.getElementById('home-canvas') as HTMLCanvasElement;
  const view = new homeViewMod.HomeView(canvas);
  await setProgress(0.6);
  await setProgress(0.75);
  view.loadHouse(houseInfo(store.s.house).theme, store.s, store.isStudyBuilt());
  await setProgress(0.88);
  view.setExterior(false);
  view.focus('house', true);
  home = new HomeScreen(view, {
    play: () => levelIntro(store.s.maxLevel, nav),
    map: () => nav.map(),
  });
  setScreen(home);
  await setProgress(1);
  const boot = document.getElementById('boot')!;
  boot.classList.add('hide');
  setTimeout(() => boot.remove(), 600);
  home.welcome();
  (window as any).__hw = { store, nav, playBonus, get screen() { return current; } };
  store.saveNow();

  // first touch unlocks audio (browser autoplay policy)
  const unlock = () => {
    sfx.unlock();
    sfx.setMusicMode(current instanceof GameScreen ? 'game' : 'home');
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
}

// ------------------------------------------------------------------ lifecycle hooks (Android + browser)

window.hwOnBack = () => {
  if (bonusBack()) return true;
  if (current instanceof GameScreen) return current.back();
  if (hasModal()) return closeTopModal();
  if (current) return current.back();
  return false;
};

let pausedView = false;
window.hwOnPause = () => {
  store.saveNow();
  sfx.pause();
  bonusPause(true);
  if (current === home && home) {
    pausedView = true;
    (home as any).view.stop();
  }
};

window.hwOnResume = () => {
  sfx.resume();
  bonusPause(false);
  if (pausedView && current === home) (home as any).view.start();
  pausedView = false;
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) window.hwOnPause!();
  else window.hwOnResume!();
});
window.addEventListener('pagehide', () => store.saveNow());
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.hwOnBack!();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

boot().catch((err) => {
  console.error(err);
  const b = document.querySelector('.boot-logo p');
  if (b) b.textContent = 'אירעה שגיאה בטעינה. נסה להפעיל מחדש.';
});
