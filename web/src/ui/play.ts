// Level map, level intro (goals + pre-boosters), Match-3 game HUD, pause, out-of-moves, results.
import { store } from '../core/state';
import { sfx } from '../core/audio';
import { levelReward, bumpMission } from '../core/economy';
import { getLevel, MAX_LEVEL, CHAPTERS, chapterOf, LevelDef, levelTier } from '../data/levels';
import { HOUSE_COUNT, houseInfo } from '../data/houses';
import { streakBoosters, bonusAfterLevel } from '../core/extras';
import { offerBonus } from './extras';
import { Match3Game, GoalState } from '../match3/game';
import { goalIcon } from '../match3/sprites';
import { h, icon, modal, toast, confetti, builderSvg, hasModal, closeTopModal, fluent } from './dom';
import { sprite } from '../assets/art';
import { topbar, disposeTopbar } from './topbar';
import { openSettings, openShop, rewardRow, flyReward, BOOSTER_NAMES, boosterIcon } from './panels';

export interface PlayNav {
  home(): void;
  map(): void;
  playLevel(n: number): void;
}

// ------------------------------------------------------------------ map

export class MapScreen {
  el: HTMLElement;
  private minShown: number | null = null;
  constructor(private nav: PlayNav) {
    this.el = h('div', { class: 'map' });
  }

  show(host: HTMLElement) {
    host.appendChild(this.el);
    this.render();
    sfx.setMusicMode('home');
  }

  hide() {
    disposeTopbar(document.querySelector('.map-top .topbar'));
    this.el.remove();
    document.querySelector('.map-top')?.remove();
    document.querySelector('.map-back')?.remove();
  }

  back() {
    this.nav.home();
    return true;
  }

  render() {
    const cur = store.s.maxLevel;
    const shownMax = Math.min(MAX_LEVEL, Math.max(cur + 25, 40));
    const shownMin = Math.max(1, Math.min(this.minShown ?? cur - 60, cur - 60));
    const step = 110;
    const W = Math.min(window.innerWidth, 640);
    const top = 120, bottom = 160;
    const totalH = top + bottom + (shownMax - shownMin) * step;
    const inner = h('div', { class: 'map-inner', style: { height: totalH + 'px', maxWidth: '640px', margin: '0 auto' } });
    const pos = (n: number) => {
      const y = totalH - bottom - (n - shownMin) * step;
      const x = W / 2 + Math.sin(n * 0.9) * (W * 0.3);
      return { x, y };
    };
    // path
    let d = '';
    for (let n = shownMin; n <= shownMax; n++) {
      const p = pos(n);
      d += (n === shownMin ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ' ';
    }
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgEl.setAttribute('class', 'path');
    svgEl.setAttribute('width', String(W));
    svgEl.setAttribute('height', String(totalH));
    svgEl.innerHTML = `<path d="${d}" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#e8d3a6" stroke-width="16" stroke-dasharray="2 18" stroke-linecap="round"/>`;
    inner.appendChild(svgEl);
    // chapter banners & decorations
    const decos = ['d_oak', 'd_flowerbed', 'd_cypress', 'd_birdhouse', 'd_palm', 'd_fountain', 'd_bush', 'd_lemon', 'd_plant', 'd_bench', 'd_butterfly', 'd_lamp', 'd_rock', 'd_mailbox', 'd_fence', 'r_sprout'];
    for (const ch of CHAPTERS) {
      if (ch.from > shownMax) break;
      if (ch.from < shownMin) continue;
      const p = pos(ch.from);
      inner.appendChild(h('div', { class: 'chapter-banner', style: { top: p.y + 46 + 'px', background: ch.color } }, ch.name));
    }
    for (let n = shownMin + 1; n <= shownMax; n += 3) {
      const p = pos(n);
      const side = p.x > W / 2 ? -1 : 1;
      inner.appendChild(h('div', { class: 'map-deco', style: { left: Math.max(4, Math.min(W - 50, p.x + side * (W * 0.32))) + 'px', top: p.y - 30 + 'px' } }, sprite(decos[n % decos.length], 54)));
    }
    // house milestones
    for (let i = 1; i < HOUSE_COUNT; i++) {
      const hi = houseInfo(i);
      if (hi.startLevel < shownMin || hi.startLevel > shownMax) continue;
      const p = pos(hi.startLevel);
      const side = p.x > W / 2 ? -1 : 1;
      inner.appendChild(h('div', { class: 'map-house', style: { left: Math.max(60, Math.min(W - 60, p.x + side * 92)) + 'px', top: p.y + 'px' } }, sprite('ui_home', 46), h('span', {}, `בית ${i + 1}`)));
    }
    if (shownMin > 1) {
      const p = pos(shownMin);
      inner.appendChild(h('button', { class: 'btn small gray map-more', style: { top: p.y + 60 + 'px' }, onclick: () => {
        this.minShown = Math.max(1, shownMin - 100);
        const keep = this.el.scrollHeight - this.el.scrollTop;
        this.render();
        requestAnimationFrame(() => (this.el.scrollTop = this.el.scrollHeight - keep));
      } }, 'שלבים קודמים'));
    }
    for (let n = shownMin; n <= shownMax; n++) {
      const p = pos(n);
      const best = store.s.levels[n] || 0;
      const tier = levelTier(n);
      const cls = (n < cur || best ? 'done' : n === cur ? 'current' : 'locked') + (tier ? ' tier' + tier : '');
      const node = h('div', { class: 'lvl ' + cls, style: { left: p.x + 'px', top: p.y + 'px' }, onclick: () => {
        if (n > cur) {
          sfx.bad();
          toast('השלב עדיין נעול');
          return;
        }
        levelIntro(n, this.nav);
      } }, n > cur ? icon('lock') : String(n));
      if (bonusAfterLevel(n) && n >= cur) node.appendChild(h('span', { class: 'gift-mark' }, sprite('r_giftbox', 26)));
      if (best) node.appendChild(h('div', { class: 'stars' }, ...[1, 2, 3].map((i) => {
        const s = icon('star');
        if (i > best) (s.firstElementChild as HTMLElement).style.filter = 'grayscale(1) brightness(.8)';
        return s;
      })));
      inner.appendChild(node);
    }
    this.el.replaceChildren(inner);
    disposeTopbar(document.querySelector('.map-top .topbar'));
    document.querySelector('.map-top')?.remove();
    document.querySelector('.map-back')?.remove();
    const mapTop = h('div', { class: 'map-top' }, topbar({ onBack: () => this.nav.home(), onShop: () => openShop() }));
    const back = h('button', { class: 'round-btn map-back', onclick: () => this.nav.home() }, icon('home'), h('span', { class: 'lbl' }, 'הבית'));
    this.el.parentElement!.append(mapTop, back);
    requestAnimationFrame(() => {
      this.el.scrollTop = pos(cur).y - this.el.clientHeight * 0.6;
    });
  }
}

// ------------------------------------------------------------------ level intro

const PRE: ('rocket' | 'bomb' | 'rainbow')[] = ['rocket', 'bomb', 'rainbow'];
const PRE_PRICE = { rocket: 6, bomb: 8, rainbow: 12 };

function goalImg(g: { type: string; color?: number }) {
  return g.type === 'score' ? '' : goalIcon(g.type, g.color || 0);
}

export function levelIntro(n: number, nav: PlayNav) {
  const lv = getLevel(n);
  const chosen = new Set<string>();
  const goals = h('div', { class: 'goal-row' }, ...lv.goals.map((g) => h('div', { class: 'goal' }, g.type === 'score' ? h('span', { style: { width: '54px', height: '54px', display: 'flex' } }, icon('star')) : h('img', { src: goalImg(g), alt: '' }), h('span', {}, g.count.toLocaleString('he-IL')))));
  const pre = h('div', { class: 'pre-boosters' }, ...PRE.map((k) => {
    const cnt = () => store.s.boosters[k] || 0;
    const badge = h('span', { class: 'cnt' + (cnt() ? '' : ' buy') }, cnt() ? String(cnt()) : '+');
    const b = h('button', { class: 'booster', 'aria-label': BOOSTER_NAMES[k], onclick: () => {
      if (chosen.has(k)) {
        chosen.delete(k);
        b.classList.remove('on');
        return;
      }
      if (!cnt()) {
        const price = PRE_PRICE[k];
        if (!store.spend({ diamonds: price })) {
          sfx.bad();
          toast(`${BOOSTER_NAMES[k]} עולה ${price} יהלומים – אין מספיק`);
          return;
        }
        store.s.boosters[k] = 1;
        store.commit();
        badge.textContent = '1';
        badge.classList.remove('buy');
      }
      chosen.add(k);
      b.classList.add('on');
      toast(BOOSTER_NAMES[k] + ' יופיע על הלוח');
    } }, icon(boosterIcon(k)), badge);
    return b;
  }));
  const best = store.s.levels[n] || 0;
  const tier = levelTier(n);
  const free = streakBoosters();
  const streakRow = store.s.streak > 0
    ? h('div', { class: 'streak-row' }, sprite('r_sparkle', 26), `רצף ניצחונות: ${store.s.streak} · מתנה בלוח: `, ...free.map((k) => h('span', { style: { width: '26px', height: '26px', display: 'inline-flex' } }, sprite(k === 'plane' ? 'sp_plane' : k === 'rocket' ? 'sp_rocket_h' : 'sp_bomb', 26))))
    : h('div', { class: 'streak-row' }, sprite('r_sparkle', 26), 'נצח ברצף כדי לקבל מגברים בחינם!');
  const m = modal({
    title: `שלב ${n}`,
    color: tier === 2 ? 'red' : '',
    body: [
      tier ? h('div', { class: 'center', style: { marginBottom: '6px' } }, h('span', { class: 'tier-badge t' + tier }, tier === 2 ? 'שלב קשה מאוד!' : 'שלב קשה')) : null,
      h('div', { class: 'center muted', style: { marginTop: '-4px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' } }, chapterOf(n).name, best ? ' · שיא:' : null, ...(best ? Array.from({ length: best }, () => h('span', { style: { width: '18px', height: '18px', display: 'inline-flex' } }, icon('star'))) : [])),
      h('div', { class: 'intro-grid' },
        h('div', {}, h('div', { class: 'center', style: { fontWeight: '900', fontSize: '18px', marginTop: '8px' } }, 'המטרות'), goals),
        h('div', {}, h('div', { class: 'center muted' }, `${lv.moves} מהלכים · בחר מגברים לפתיחה:`), pre, streakRow)),
    ].filter(Boolean) as HTMLElement[],
    foot: [h('button', { class: 'btn big', style: { width: '100%' }, onclick: () => {
      for (const k of chosen) store.s.boosters[k] = Math.max(0, (store.s.boosters[k] || 0) - 1);
      if (chosen.size) {
        store.s.stats.boostersUsed += chosen.size;
        bumpMission('booster', chosen.size);
      }
      store.commit();
      m.close();
      pendingPre = [...chosen, ...streakBoosters()];
      nav.playLevel(n);
    } }, 'שחק!')],
  });
}

let pendingPre: string[] = [];

// ------------------------------------------------------------------ game screen

const IN_GAME: ('hammer' | 'broom' | 'shuffle')[] = ['hammer', 'broom', 'shuffle'];
const IN_PRICE = { hammer: 8, broom: 10, shuffle: 6 };
const IN_TIP = { hammer: 'בחר פריט לניפוץ', broom: 'בחר שורה לטאטוא', shuffle: '' };

export class GameScreen {
  el: HTMLElement;
  game: Match3Game | null = null;
  private lv: LevelDef;
  private goalEls: HTMLElement[] = [];
  private movesEl!: HTMLElement;
  private scoreFill!: HTMLElement;
  private scoreVal!: HTMLElement;
  private marks: HTMLElement[] = [];
  private boosterEls: Record<string, { btn: HTMLElement; cnt: HTMLElement }> = {};
  private tipEl: HTMLElement | null = null;
  private extraMovesBought = 0;
  private finished = false;
  private boostersUsed = 0;

  constructor(private n: number, private nav: PlayNav) {
    this.lv = getLevel(n);
    this.el = h('div', { class: 'game' });
  }

  show(host: HTMLElement) {
    host.appendChild(this.el);
    sfx.setMusicMode('game');
    store.s.stats.plays++;
    store.commit();
    const lv = this.lv;
    this.movesEl = h('div', { class: 'n' }, String(lv.moves));
    const movesBox = h('div', { class: 'g-moves' }, this.movesEl, h('div', { class: 'l' }, 'מהלכים'));
    const goalsBox = h('div', { class: 'g-goals' }, ...lv.goals.map((g) => {
      const el = h('div', { class: 'goal' }, g.type === 'score' ? h('span', { style: { width: '42px', height: '42px', display: 'flex' } }, icon('star')) : h('img', { src: goalImg(g), alt: '' }), h('span', {}, String(g.count)));
      this.goalEls.push(el);
      return el;
    }));
    const lvlBox = h('div', { class: 'g-moves', style: { width: '62px' } }, h('div', { class: 'n', style: { fontSize: '24px' } }, String(this.n)), h('div', { class: 'l' }, 'שלב'));
    const top = h('div', { class: 'g-top' }, movesBox, goalsBox, lvlBox);
    this.scoreFill = h('i');
    this.scoreVal = h('div', { class: 'val' }, '0');
    const max = lv.stars[2] * 1.15;
    this.marks = [lv.stars[1], lv.stars[2]].map((v) => h('div', { class: 'mark', style: { left: (v / max) * 100 + '%' } }, icon('star')));
    const score = h('div', { class: 'g-score' }, this.scoreFill, ...this.marks, this.scoreVal);
    score.style.direction = 'ltr';
    const board = h('div', { class: 'g-board' });
    const bottom = h('div', { class: 'g-bottom' }, ...IN_GAME.map((k) => {
      const cnt = h('span', { class: 'cnt' });
      const btn = h('button', { class: 'booster', 'aria-label': BOOSTER_NAMES[k], onclick: () => this.useBooster(k) }, icon(boosterIcon(k)), cnt);
      this.boosterEls[k] = { btn, cnt };
      return btn;
    }));
    const pause = h('button', { class: 'round-btn g-pause', style: { width: '48px', height: '48px' }, onclick: () => this.pause() }, icon('pause'));
    this.el.append(top, score, board, bottom, pause);
    this.refreshBoosters();
    this.game = new Match3Game(board, lv, {
      onGoals: (g) => this.updateGoals(g),
      onMoves: (m) => {
        this.movesEl.textContent = String(m);
        movesBox.classList.toggle('low', m <= 5);
      },
      onScore: (s) => this.updateScore(s),
      onCombo: (t) => this.combo(t),
      onEnd: (win) => (win ? this.win() : this.lose()),
      onNoMoves: () => this.outOfMoves(),
      onBoosterUsed: (k) => {
        this.boostersUsed++;
        store.s.boosters[k] = Math.max(0, (store.s.boosters[k] || 0) - 1);
        store.s.stats.boostersUsed++;
        bumpMission('booster');
        store.commit();
        this.clearBoosterSel();
        this.refreshBoosters();
      },
      goalTarget: (i) => {
        const el = this.goalEls[i];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const b = board.getBoundingClientRect();
        return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top - 6 };
      },
    }, pendingPre);
    pendingPre = [];
    if (lv.hint) setTimeout(() => this.showHint(lv.hint!), 900);
  }

  hide() {
    this.game?.destroy();
    this.game = null;
    this.el.remove();
  }

  back(): boolean {
    if (hasModal()) {
      closeTopModal();
      return true;
    }
    if (this.game?.booster) {
      this.clearBoosterSel();
      return true;
    }
    this.pause();
    return true;
  }

  private showHint(text: string) {
    if (!this.el.isConnected) return;
    const el = h('div', { class: 'level-hint', onclick: () => el.remove() }, h('div', { class: 'avatar', html: builderSvg('point') }), h('div', { class: 'text' }, text));
    this.el.appendChild(el);
    setTimeout(() => el.remove(), 6500);
  }

  private updateGoals(goals: GoalState[]) {
    goals.forEach((g, i) => {
      const el = this.goalEls[i];
      if (!el) return;
      const span = el.querySelector('span:last-child') as HTMLElement;
      const left = Math.max(0, g.left);
      if (span.textContent !== String(left)) {
        span.textContent = String(left);
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      }
      el.classList.toggle('done', left <= 0);
    });
  }

  private updateScore(s: number) {
    const lv = this.lv;
    const max = lv.stars[2] * 1.15;
    this.scoreFill.style.width = Math.min(100, (s / max) * 100) + '%';
    this.scoreVal.textContent = s.toLocaleString('he-IL');
    [lv.stars[1], lv.stars[2]].forEach((v, i) => {
      const on = s >= v;
      if (on && !this.marks[i].classList.contains('on')) sfx.star();
      this.marks[i].classList.toggle('on', on);
    });
  }

  private combo(text: string) {
    const el = h('div', { class: 'combo-text' }, text);
    this.el.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  private refreshBoosters() {
    for (const k of IN_GAME) {
      const n = store.s.boosters[k] || 0;
      const e = this.boosterEls[k];
      e.cnt.textContent = n ? String(n) : '+';
      e.cnt.classList.toggle('buy', !n);
    }
  }

  private clearBoosterSel() {
    for (const k of IN_GAME) this.boosterEls[k].btn.classList.remove('active');
    this.tipEl?.remove();
    this.tipEl = null;
    this.game?.setBooster(null);
  }

  private useBooster(k: 'hammer' | 'broom' | 'shuffle') {
    const g = this.game;
    if (!g || g.ended || this.finished) return;
    if (g.booster === k) {
      this.clearBoosterSel();
      return;
    }
    if (g.busy) {
      toast('רגע, הלוח עדיין זז…', 1200);
      return;
    }
    if (!(store.s.boosters[k] || 0)) {
      const price = IN_PRICE[k];
      const m = modal({
        title: BOOSTER_NAMES[k],
        color: 'blue',
        body: [h('div', { style: { width: '80px', height: '80px', margin: '0 auto' } }, icon(boosterIcon(k))), h('p', { class: 'center', style: { fontWeight: '700' } }, k === 'hammer' ? 'מנפץ כל פריט או מכשול אחד.' : k === 'broom' ? 'מנקה שורה שלמה בלוח.' : 'מערבב את כל הפריטים בלוח.')],
        foot: [h('button', { class: 'btn', onclick: () => {
          if (!store.spend({ diamonds: price })) {
            sfx.bad();
            toast('אין מספיק יהלומים');
            return;
          }
          store.s.boosters[k] = (store.s.boosters[k] || 0) + 1;
          store.commit();
          this.refreshBoosters();
          m.close();
        } }, 'קנה ב-', icon('diamond'), String(price))],
      });
      return;
    }
    if (k === 'shuffle') {
      g.useShuffle();
      return;
    }
    this.clearBoosterSel();
    g.setBooster(k);
    this.boosterEls[k].btn.classList.add('active');
    this.tipEl = h('div', { class: 'booster-tip' }, IN_TIP[k]);
    this.el.appendChild(this.tipEl);
  }

  private pause() {
    if (this.finished) return;
    if (hasModal()) return;
    const m = modal({
      title: 'הפסקה',
      color: 'blue',
      body: [h('div', { class: 'goal-row' }, ...this.lv.goals.map((g, i) => this.goalEls[i].cloneNode(true) as HTMLElement))],
      foot: [
        h('button', { class: 'btn gray', onclick: () => {
          m.close();
          openSettings({ inGame: true });
        } }, icon('gear'), ' הגדרות'),
        h('button', { class: 'btn orange', onclick: () => {
          m.close();
          this.quit();
        } }, 'יציאה'),
        h('button', { class: 'btn', onclick: () => m.close() }, 'המשך'),
      ],
    });
  }

  private quit() {
    const m = modal({
      title: 'לצאת מהשלב?',
      color: 'red',
      body: [h('p', { class: 'center', style: { fontWeight: '700' } }, 'ההתקדמות בשלב הזה תאבד.')],
      foot: [
        h('button', { class: 'btn gray', onclick: () => m.close() }, 'הישאר'),
        h('button', { class: 'btn red', onclick: () => {
          m.close();
          this.finished = true;
          this.nav.map();
        } }, 'צא'),
      ],
    });
  }

  private outOfMoves() {
    const g = this.game!;
    const price = 9 + this.extraMovesBought * 6;
    const haveFree = (store.s.boosters.moves || 0) > 0;
    const m = modal({
      title: 'נגמרו המהלכים!',
      color: 'orange',
      closable: false,
      body: [
        h('p', { class: 'center', style: { fontWeight: '700', marginTop: 0 } }, 'כמעט הצלחת! נשארו לך:'),
        h('div', { class: 'goal-row' }, ...g.goals.map((gg, i) => (gg.left > 0 ? (this.goalEls[i].cloneNode(true) as HTMLElement) : null)).filter(Boolean) as HTMLElement[]),
        h('p', { class: 'center muted' }, 'לקבל עוד 5 מהלכים ולהמשיך?'),
      ],
      foot: [
        h('button', { class: 'btn gray', onclick: () => {
          m.close();
          this.lose();
        } }, 'וויתור'),
        h('button', { class: 'btn', onclick: () => {
          if (haveFree) store.s.boosters.moves--;
          else if (!store.spend({ diamonds: price })) {
            sfx.bad();
            toast('אין מספיק יהלומים');
            return;
          }
          store.commit();
          this.extraMovesBought++;
          m.close();
          sfx.magic();
          g.continueWithMoves(5);
        } }, icon('plus5'), haveFree ? ' חינם' : ' ', ...(haveFree ? [] : [icon('diamond'), String(price)])),
      ],
    });
  }

  private async win() {
    if (this.finished) return;
    this.finished = true;
    const g = this.game!;
    sfx.win();
    this.combo('הצלחה!');
    await new Promise((r) => setTimeout(r, 900));
    const movesLeft = g.moves;
    if (g.moves > 0) {
      this.combo('בונוס!');
      await g.bonusRound(() => {});
    }
    await new Promise((r) => setTimeout(r, 500));
    const lv = this.lv;
    const stars = g.score >= lv.stars[2] ? 3 : g.score >= lv.stars[1] ? 2 : 1;
    const prev = store.s.levels[this.n] || 0;
    const first = !prev;
    const rw = levelReward(this.n, stars, Math.min(movesLeft, 15), first, prev);
    const tier = levelTier(this.n);
    let tierDia = 0;
    if (tier) {
      rw.coins = Math.round(rw.coins * (tier === 2 ? 2 : 1.5));
      if (first) tierDia = tier === 2 ? 15 : 3;
    }
    const st = store.s;
    st.streak++;
    if (first && this.n % 25 === 0) st.wheel.spins++;
    st.levels[this.n] = Math.max(prev, stars);
    if (this.n >= st.maxLevel) st.maxLevel = Math.min(MAX_LEVEL, this.n + 1);
    st.stats.wins++;
    st.stats.collected += g.collected;
    st.stats.specials += g.specialsMade;
    store.give({ coins: rw.coins, stars: rw.stars, diamonds: tierDia });
    store.saveNow();
    bumpMission('win');
    bumpMission('collect', g.collected);
    bumpMission('special', g.specialsMade);
    if (stars === 3) bumpMission('stars3');
    // occasional gift booster
    let gift: string | null = null;
    if (first && this.n % 5 === 0) {
      gift = ['hammer', 'shuffle', 'broom', 'rocket', 'bomb'][(this.n / 5) % 5];
      st.boosters[gift] = (st.boosters[gift] || 0) + 1;
      store.commit();
    }
    const bonusNow = first && bonusAfterLevel(this.n);
    confetti(90);
    const starsEl = h('div', { class: 'big-stars' }, ...[1, 2, 3].map(() => icon('star')));
    const svgs = Array.from(starsEl.querySelectorAll('svg'));
    svgs.forEach((s, i) => {
      if (i < stars) setTimeout(() => {
        s.classList.add('on');
        sfx.star();
      }, 300 + i * 350);
    });
    const m = modal({
      title: 'כל הכבוד!',
      color: 'green',
      closable: false,
      body: [
        starsEl,
        h('div', { class: 'center', style: { fontWeight: '900', fontSize: '20px', marginBottom: '10px', direction: 'ltr' } }, g.score.toLocaleString('he-IL')),
        rewardRow({ stars: rw.stars, coins: rw.coins, diamonds: tierDia || undefined, boosters: gift ? { [gift]: 1 } : undefined }),
        first && this.n % 25 === 0 ? h('p', { class: 'center', style: { fontWeight: '800', margin: '6px 0 0', color: '#7446e0' } }, 'בונוס: סיבוב בגלגל המזל!') : null,
        h('p', { class: 'center muted', style: { marginBottom: 0 } }, 'השתמש בכוכבים כדי לשפץ את הבית!'),
      ],
      foot: [
        h('button', { class: 'btn blue', onclick: (e: MouseEvent) => {
          m.close();
          const go = () => {
            this.nav.home();
            setTimeout(() => flyReward({ stars: rw.stars, coins: rw.coins }, { x: e.clientX, y: e.clientY }), 350);
          };
          if (bonusNow) offerBonus(go);
          else go();
        } }, icon('home'), ' לבית'),
        this.n < MAX_LEVEL ? h('button', { class: 'btn', onclick: () => {
          m.close();
          const go = () => {
            this.nav.map();
            setTimeout(() => levelIntro(this.n + 1, this.nav), 250);
          };
          if (bonusNow) offerBonus(go);
          else go();
        } }, 'השלב הבא') : null,
      ].filter(Boolean) as HTMLElement[],
    });
  }

  private lose() {
    if (this.finished) return;
    this.finished = true;
    sfx.lose();
    store.s.streak = 0;
    store.commit();
    const m = modal({
      title: 'השלב נכשל',
      color: 'red',
      closable: false,
      body: [h('div', { style: { width: '100px', height: '116px', margin: '0 auto' }, html: builderSvg('sad') }), h('p', { class: 'center', style: { fontWeight: '700' } }, 'לא נורא! כל ניסיון מקרב אותך להצלחה.')],
      foot: [
        h('button', { class: 'btn gray', onclick: () => {
          m.close();
          this.nav.map();
        } }, 'למפה'),
        h('button', { class: 'btn', onclick: () => {
          m.close();
          this.nav.map();
          setTimeout(() => levelIntro(this.n, this.nav), 250);
        } }, 'נסה שוב'),
      ],
    });
  }
}
