// Home screen: 3D house overlay, renovation tasks, 1-of-3 choices with live 3D preview,
// design mode (replace / move / rotate furniture, finishes, free decor), daily gift & missions.
import * as THREE from 'three';
import { store } from '../core/state';
import { sfx } from '../core/audio';
import { availableTasks, roomProgress, totalProgress, chestForRoom, bumpMission, dailyStatus, missionsReady, roomName } from '../core/economy';
import { HomeView } from '../home/engine';
import { ROOMS, ROOM_BY_ID, RoomId, SLOT_BY_ID, SLOTS, FINISH_BY_ID, FINISH_SLOTS, FRAMES, TASKS, TaskDef, SlotDef, FinishSlot } from '../data/house';
import { CATALOG, EXTRAS, Price } from '../data/catalog';
import { ALL_FINISHES, finishMaterial } from '../home/materials';
import { h, icon, toast, speech, confetti, hasModal, modal, priceTag, builderSvg, fluent } from './dom';
import { topbar, disposeTopbar } from './topbar';
import { ART, sprite } from '../assets/art';
import { applyHouse, freshHouseState, houseInfo, housePlan, HOUSE_COUNT } from '../data/houses';
import { MAX_LEVEL } from '../data/levels';
import { openWheel, openAchievements, openHouses } from './extras';
import { achievementsReady, specialAvailable } from '../core/extras';
import { openSettings, openDaily, openMissions, openShop, openChest, flyReward, rewardRow, confirmDialog } from './panels';

export interface HomeNav {
  play(): void;
  map(): void;
}

interface ChoiceOpt {
  id: string;
  name: string;
  img?: string;
  bg?: string;
  price?: Price;
}

const swatchCache = new Map<string, string>();
function finishSwatch(id: string): string {
  let s = swatchCache.get(id);
  if (s) return s;
  if (FRAMES[id]) s = FRAMES[id].color;
  else {
    const def = ALL_FINISHES[id];
    s = def?.swatch || '#ccc';
    try {
      const img = finishMaterial(id).map?.image as HTMLCanvasElement | undefined;
      if (img && (img as any).toDataURL) {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        c.getContext('2d')!.drawImage(img, 0, 0, 96, 96);
        s = `url(${c.toDataURL('image/jpeg', 0.85)}) center/cover, ${s}`;
      }
    } catch {}
  }
  swatchCache.set(id, s);
  return s;
}

function finishName(id: string) {
  return FRAMES[id]?.name || ALL_FINISHES[id]?.name || '';
}

const BUILDER_TIPS = ['שלום! לחץ על הסימונים בבית כדי להתחיל משימת שיפוץ.', 'כוכבים מרוויחים בשלבים – וכל כוכב מקדם את השיפוץ!', 'אפשר ללחוץ על רהיט כדי להזיז או לסובב אותו.', 'התאמה של 5 בשורה יוצרת כדור קסם!', 'אל תשכח לאסוף את המתנה היומית!']
const BUILDER_LINES = ['עבודה יפה! ממשיכים הלאה.', 'נראה נהדר! הבית מתחדש.', 'בחירה מצוינת, יש לך טעם טוב!', 'עוד צעד לבית החלומות!', 'מושלם! מה עושים עכשיו?'];

export class HomeScreen {
  el: HTMLElement;
  private chrome!: HTMLElement;
  private pinLayer!: HTMLElement;
  private pins: { el: HTMLElement; world: THREE.Vector3 }[] = [];
  private raf = 0;
  private visible = false;
  room: RoomId | 'house' = 'house';
  private mode: 'normal' | 'choose' | 'edit' | 'sheet' = 'normal';
  private cancelCurrent: (() => void) | null = null;
  private sheetEl: HTMLElement | null = null;
  private busy = false;
  private badges: Record<string, HTMLElement> = {};
  /** index of a finished house being visited (read-only tour) */
  private visiting: number | null = null;

  constructor(private view: HomeView, private nav: HomeNav) {
    this.el = h('div', { class: 'home-ui' });
    view.onPick = (p) => this.onPick(p);
    const b = view.builder;
    b.unlocked = (r) => store.isRoomUnlocked(r);
    b.onHammerHit = (pos) => {
      sfx.hammer();
      view.dustPoof(pos.clone(), 4, 0.5);
      view.sparkle(pos.clone(), 6, '#ffe9a8', 0.5);
    };
    store.on('change', () => this.visible && this.mode === 'normal' && this.refreshBadges());
  }

  // ------------------------------------------------------------------ lifecycle

  show(host: HTMLElement) {
    host.appendChild(this.el);
    this.visible = true;
    this.view.start();
    this.render();
    sfx.setMusicMode('home');
    const tick = () => {
      if (!this.visible) return;
      this.updatePins();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  hide() {
    if (this.visiting !== null) this.endVisit(false);
    this.visible = false;
    cancelAnimationFrame(this.raf);
    this.cancelCurrent?.();
    this.closeSheet();
    disposeTopbar(this.el.querySelector('.topbar'));
    this.el.remove();
    this.view.stop();
  }

  /** Android back button. Returns true when handled. */
  back(): boolean {
    if (this.visiting !== null) {
      this.endVisit();
      return true;
    }
    if (this.cancelCurrent) {
      this.cancelCurrent();
      return true;
    }
    if (this.sheetEl) {
      this.closeSheet();
      return true;
    }
    if (this.room !== 'house') {
      this.goRoom('house');
      return true;
    }
    return false;
  }

  render() {
    disposeTopbar(this.el.querySelector('.topbar'));
    this.el.replaceChildren();
    if (this.visiting !== null) return this.renderVisit();
    const smallBtn = (ic: Parameters<typeof icon>[0], label: string, onclick: () => void, badgeKey?: string) => {
      const b = h('button', { class: 'icon-btn', onclick, 'aria-label': label, style: { position: 'relative' } }, icon(ic));
      if (badgeKey) {
        const badge = h('span', { class: 'badge' });
        badge.style.display = 'none';
        b.appendChild(badge);
        this.badges[badgeKey] = badge;
      }
      return b;
    };
    const tb = topbar({
      onSettings: () => openSettings(),
      onShop: () => openShop(),
      extra: [
        smallBtn('trophy', 'הישגים', () => openAchievements(() => this.refreshBadges()), 'ach'),
        smallBtn('home', 'הבתים שלי', () => openHouses({ onVisit: (i) => this.visit(i) })),
      ],
    });
    const roundBtn = (ic: Parameters<typeof icon>[0], label: string, onclick: () => void, badgeKey?: string) => {
      const b = h('button', { class: 'round-btn', onclick, 'aria-label': label }, icon(ic), h('span', { class: 'lbl' }, label));
      if (badgeKey) {
        const badge = h('span', { class: 'badge' });
        badge.style.display = 'none';
        b.appendChild(badge);
        this.badges[badgeKey] = badge;
      }
      return b;
    };
    const right = h('div', { class: 'side right' },
      roundBtn('tasks', 'משימות', () => this.openTasks(), 'tasks'),
      roundBtn('gift', 'מתנה', () => openDaily(() => this.refreshBadges()), 'gift'),
      roundBtn('target', 'אתגרים', () => openMissions(() => this.refreshBadges()), 'missions'),
      roundBtn('wheel', 'גלגל המזל', () => openWheel(() => this.refreshBadges()), 'wheel'),
    );
    const left = h('div', { class: 'side left' },
      roundBtn('brush', 'עיצוב', () => this.openDesign()),
      roundBtn('roof', 'מבט חוץ', () => this.toggleExterior()),
      roundBtn('map', 'מפה', () => this.nav.map()),
    );
    this.pinLayer = h('div', { style: { position: 'absolute', inset: '0', pointerEvents: 'none' } });
    const strip = h('div', { class: 'room-strip' });
    strip.appendChild(this.roomChip('house', 'כל הבית', ''));
    for (const r of ROOMS) {
      const p = roomProgress(r.id);
      strip.appendChild(this.roomChip(r.id, r.name, `${p.done}/${p.total}`, r.icon));
    }
    const lvl = Math.min(store.s.maxLevel, MAX_LEVEL);
    const play = h('button', { class: 'btn big play-btn', onclick: () => this.nav.play() }, 'שחק', h('small', {}, `שלב ${lvl}`));
    const bottom = h('div', { class: 'bottom-bar' }, play);
    const info = houseInfo(store.s.house);
    const title = h('div', { class: 'house-title' }, `בית ${store.s.house + 1}/${HOUSE_COUNT} · ${info.name}`);
    const banner = this.nextHouseBanner();
    this.chrome = h('div', { style: { position: 'absolute', inset: '0', pointerEvents: 'none' } }, tb, title, right, left, strip, bottom, banner);
    for (const c of Array.from(this.chrome.children) as HTMLElement[]) c.style.pointerEvents = c === strip || c === bottom || c === title ? '' : 'auto';
    tb.style.pointerEvents = 'none';
    this.el.append(this.pinLayer, this.chrome);
    this.refreshBadges();
    this.buildPins();
  }

  private roomChip(id: RoomId | 'house', name: string, prog: string, ico = 'house') {
    const locked = id !== 'house' && !store.isRoomUnlocked(id);
    const chip = h('div', { class: 'room-chip' + (this.room === id ? ' active' : '') + (locked ? ' locked' : ''), onclick: () => {
      if (locked) {
        const t = TASKS.find((x) => x.unlock === id);
        toast(t ? `החדר ייפתח במשימה: "${t.title}"` : 'החדר עדיין נעול');
        return;
      }
      this.goRoom(id);
    } }, locked ? icon('lock') : roomArt(id, ico), name, prog ? h('span', { class: 'prog' }, prog) : null);
    chip.style.pointerEvents = 'auto';
    return chip;
  }

  goRoom(id: RoomId | 'house') {
    this.room = id;
    this.view.setExterior(id === 'garden');
    this.view.focus(id);
    this.el.querySelectorAll('.room-chip').forEach((c, i) => c.classList.toggle('active', (i === 0 ? 'house' : ROOMS[i - 1].id) === id));
    sfx.whoosh();
  }

  private toggleExterior() {
    const v = !this.view.exterior;
    this.view.setExterior(v);
    if (v && this.room !== 'garden' && this.room !== 'house') this.goRoom('house');
    toast(v ? 'מבט מבחוץ' : 'מבט פנימי');
  }

  refreshBadges() {
    const tasks = availableTasks();
    const affordable = tasks.filter((t) => store.canAfford({ stars: t.stars, coins: t.coinsCost })).length;
    this.setBadge('tasks', affordable ? String(affordable) : '');
    this.setBadge('gift', dailyStatus().canClaim ? '!' : '');
    const mr = missionsReady();
    this.setBadge('missions', mr ? String(mr) : '');
    const sp = store.s.wheel.spins;
    this.setBadge('wheel', sp ? String(sp) : specialAvailable() ? '!' : '');
    const ar = achievementsReady();
    this.setBadge('ach', ar ? String(ar) : '');
  }

  private setBadge(k: string, text: string) {
    const b = this.badges[k];
    if (!b) return;
    b.textContent = text;
    b.style.display = text ? '' : 'none';
  }

  // ------------------------------------------------------------------ task pins in 3D

  private buildPins() {
    this.pinLayer.replaceChildren();
    this.pins = [];
    for (const t of availableTasks()) {
      let world: THREE.Vector3;
      if (t.slot) world = this.view.slotWorldPos(t.slot).add(new THREE.Vector3(0, 0.7, 0));
      else {
        const r = ROOM_BY_ID[t.unlock || t.room];
        world = new THREE.Vector3(r.focus[0], 1.6, r.focus[2]);
        if (t.finish === 'roof') world.set(0, 6, 0);
        if (t.finish === 'facade' || t.finish === 'frames') world.set(2, 3, 6.3);
      }
      const can = store.canAfford({ stars: t.stars, coins: t.coinsCost });
      const el = h('div', { class: 'task-pin', onclick: () => this.startTask(t) }, h('div', { class: 'bubble', style: can ? {} : { filter: 'saturate(.4)' } }, icon(t.unlock ? 'lock' : 'hammer'), icon('star'), String(t.stars)));
      el.style.pointerEvents = 'auto';
      this.pinLayer.appendChild(el);
      this.pins.push({ el, world });
    }
  }

  private updatePins() {
    const show = this.mode === 'normal' && !this.busy;
    this.pinLayer.style.display = show ? '' : 'none';
    if (!show) return;
    for (const p of this.pins) {
      const s = this.view.toScreen(p.world);
      const off = !s.visible || s.x < 10 || s.x > window.innerWidth - 10 || s.y < 60 || s.y > window.innerHeight - 140;
      p.el.style.display = off ? 'none' : '';
      p.el.style.left = s.x + 'px';
      p.el.style.top = s.y + 'px';
    }
  }

  // ------------------------------------------------------------------ tasks

  openTasks() {
    const tasks = availableTasks();
    const tp = totalProgress();
    const body = h('div', {});
    body.appendChild(h('div', { class: 'mission', style: { marginBottom: '12px' } },
      h('div', { class: 'row' }, h('div', { class: 'txt' }, 'התקדמות השיפוץ'), h('b', {}, Math.round((tp.done / tp.total) * 100) + '%')),
      h('div', { class: 'bar' }, h('i', { style: { width: (tp.done / tp.total) * 100 + '%' } })),
    ));
    if (!tasks.length) body.appendChild(h('p', { class: 'center', style: { fontWeight: '700' } }, 'כל המשימות הושלמו! הבית מושלם. אפשר להמשיך לעצב ולשחק בשלבים.'));
    for (const t of tasks) {
      const can = store.canAfford({ stars: t.stars, coins: t.coinsCost });
      const ic = h('div', { class: 't-icon' });
      if (t.slot) {
        const s = SLOT_BY_ID[t.slot];
        const preview = s.options[0] === 'nothing' ? s.initial : s.options[0];
        ic.appendChild(h('img', { src: this.view.thumbnail(preview), alt: '' }));
      } else if (t.finish) {
        ic.appendChild(h('div', { style: { width: '40px', height: '40px', borderRadius: '50%', background: finishSwatch(FINISH_BY_ID[t.finish].options[0]), border: '3px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,.3)' } }));
      } else ic.appendChild(h('span', { style: { width: '34px', height: '34px', display: 'flex' } }, icon('lock')));
      const cost: Price & { stars: number } = { stars: t.stars, coins: t.coinsCost };
      body.appendChild(h('div', { class: 'task' }, ic,
        h('div', { class: 't-text' }, t.title, h('small', {}, roomName(t.room) + (t.reward.coins ? ` · פרס: ${t.reward.coins} מטבעות` : ''))),
        h('button', { class: 'btn small ' + (can ? '' : 'gray'), onclick: () => {
          m.close();
          this.startTask(t);
        } }, priceTag(cost)),
      ));
    }
    const m = modal({ title: 'משימות שיפוץ', color: 'green', body });
  }

  private needStars(t: TaskDef) {
    const missingStars = t.stars - store.s.stars;
    const missingCoins = (t.coinsCost || 0) - store.s.coins;
    const text = missingStars > 0 ? `חסרים לך ${missingStars} כוכבים. שחק בשלבים כדי להרוויח כוכבים!` : `חסרים לך ${missingCoins.toLocaleString('he-IL')} מטבעות. שחק בשלבים כדי להרוויח עוד!`;
    const m = modal({
      title: 'כמעט!',
      color: 'orange',
      body: [h('div', { style: { width: '110px', height: '128px', margin: '0 auto' }, html: builderSvg(missingStars > 0 ? 'sweat' : 'coin') }), h('p', { class: 'center', style: { fontWeight: '700', fontSize: '17px' } }, text)],
      foot: [h('button', { class: 'btn big', onclick: () => { m.close(); this.nav.play(); } }, 'לשחק עכשיו')],
    });
  }

  async startTask(t: TaskDef) {
    if (this.busy || this.mode !== 'normal') return;
    if (!store.canAfford({ stars: t.stars, coins: t.coinsCost })) {
      sfx.bad();
      this.needStars(t);
      return;
    }
    if (t.unlock) return this.doUnlock(t);
    if (t.slot) return this.doSlotTask(t, SLOT_BY_ID[t.slot]);
    if (t.finish) return this.doFinishTask(t, FINISH_BY_ID[t.finish]);
  }

  private async doUnlock(t: TaskDef) {
    this.busy = true;
    store.spend({ stars: t.stars, coins: t.coinsCost });
    const room = t.unlock!;
    if (room === 'study' && !housePlan(store.s.house).studyPrebuilt) {
      await this.view.focus('study');
      const center = new THREE.Vector3(5.5, 1, -3);
      this.view.dustPoof(center, 30, 4);
      sfx.hammer();
      await sleepMs(350);
      this.view.house.buildShell(store.s.finishes, true);
      this.view.house.syncAll(store.s);
      this.view.sparkle(center, 60, '#fff3b0', 4);
      sfx.build();
    } else {
      this.goRoom(room);
      await sleepMs(1100);
      const r = ROOM_BY_ID[room];
      this.view.sparkle(new THREE.Vector3(r.focus[0], 1, r.focus[2]), 60, '#fff3b0', 4);
      sfx.magic();
    }
    this.room = room;
    this.view.setExterior(room === 'garden');
    this.view.builder.placeIn(room);
    this.completeTask(t);
  }

  private async doSlotTask(t: TaskDef, slot: SlotDef) {
    this.busy = true;
    if (this.room !== slot.room) {
      this.room = slot.room;
      this.view.setExterior(slot.room === 'garden');
    }
    const p = this.view.slotWorldPos(slot.id);
    await this.view.focusPoint(p.x, p.z, 0.5, slot.room === 'garden' ? 9 : 6.5);
    this.busy = false;
    const prev = store.s.slots[slot.id] || { v: slot.initial };
    const keepPlace = { x: prev.x, z: prev.z, r: prev.r };
    if (slot.options.length === 1) {
      // clean-up tasks: no choice needed
      this.busy = true;
      store.spend({ stars: t.stars });
      await this.yosefBuild(p);
      await this.view.constructSlot(slot, slot.options[0]);
      store.s.slots[slot.id] = { v: slot.options[0] };
      this.completeTask(t);
      return;
    }
    const opts: ChoiceOpt[] = slot.options.map((id) => ({ id, name: CATALOG[id]?.name || '', img: this.view.thumbnail(id) }));
    const chosen = await this.chooser(t.title, opts, null, (id) => this.view.house.setSlot(slot, id, keepPlace), 'בחר');
    if (!chosen) {
      this.view.house.setSlot(slot, prev.v, keepPlace);
      return;
    }
    this.busy = true;
    if (!store.spend({ stars: t.stars })) {
      this.busy = false;
      this.view.house.setSlot(slot, prev.v, keepPlace);
      return;
    }
    await this.yosefBuild(p);
    sfx.build();
    await this.view.constructSlot(slot, chosen, keepPlace);
    store.s.slots[slot.id] = { v: chosen, ...stripUndef(keepPlace) };
    if (!store.s.owned.includes(chosen)) store.s.owned.push(chosen);
    this.completeTask(t);
  }

  private async doFinishTask(t: TaskDef, fs: FinishSlot) {
    this.busy = true;
    const room = fs.room;
    if (this.room !== room) {
      this.room = room;
      this.view.setExterior(room === 'garden');
    }
    if (fs.id === 'facade' || fs.id === 'frames' || fs.id === 'roof') {
      this.view.setExterior(true);
      await this.view.flyTo(new THREE.Vector3(0, 2, 2), this.view.camera.aspect < 1 ? 24 : 18, 0.45, fs.id === 'roof' ? 0.75 : 1.2);
    } else if (fs.id === 'lawn') await this.view.focus('garden');
    else await this.view.focus(room);
    this.busy = false;
    const prev = store.s.finishes[fs.id];
    const opts: ChoiceOpt[] = fs.options.map((id) => ({ id, name: finishName(id), bg: finishSwatch(id) }));
    const chosen = await this.chooser(t.title, opts, null, (id) => this.view.house.applyFinish(fs.id, id), 'בחר');
    if (!chosen || !store.spend({ stars: t.stars })) {
      this.view.house.applyFinish(fs.id, prev);
      return;
    }
    this.busy = true;
    store.s.finishes[fs.id] = chosen;
    if (!store.s.owned.includes(chosen)) store.s.owned.push(chosen);
    const r = ROOM_BY_ID[room];
    if (!['facade', 'frames', 'roof'].includes(fs.id)) await this.yosefBuild(new THREE.Vector3(r.focus[0], 0.6, r.focus[2]), 1.2);
    sfx.build();
    this.view.sparkle(new THREE.Vector3(r.focus[0], 1.2, r.focus[2]), 70, '#fff3b0', 5);
    this.completeTask(t);
  }

  /** Yosef walks over to the spot and hammers (never longer than a few seconds). */
  private yosefBuild(target: THREE.Vector3, dur = 1.5) {
    const b = this.view.builder;
    return Promise.race([b.build(target, dur), sleepMs(dur * 1000 + 2600)]);
  }

  private completeTask(t: TaskDef) {
    if (!store.s.tasksDone.includes(t.id)) store.s.tasksDone.push(t.id);
    store.give({ coins: t.reward.coins, diamonds: t.reward.diamonds });
    store.saveNow();
    bumpMission('task');
    sfx.win();
    sfx.vibrate(40);
    flyReward({ coins: t.reward.coins, diamonds: t.reward.diamonds }, { x: window.innerWidth / 2, y: window.innerHeight * 0.45 });
    this.busy = false;
    this.render();
    this.view.builder.cheer();
    const after = () => {
      const chest = chestForRoom(t.room);
      if (chest) {
        confetti(60);
        openChest(t.room, chest, () => {
          this.refreshBadges();
          if (store.s.tasksDone.length === TASKS.length) this.houseComplete();
        });
      }
    };
    speech(t.say || BUILDER_LINES[Math.floor(Math.random() * BUILDER_LINES.length)], { onDone: after, mood: (['proud', 'cheer', 'clap', 'thumbs'] as const)[Math.floor(Math.random() * 4)] });
  }

  private houseComplete() {
    confetti(140);
    store.s.wheel.spins += 2;
    store.saveNow();
    const info = houseInfo(store.s.house);
    const last = store.s.house >= HOUSE_COUNT - 1;
    const m = modal({
      title: 'הבית הושלם!',
      color: 'green',
      body: [
        h('div', { style: { width: '110px', height: '128px', margin: '0 auto' }, html: builderSvg('proud') }),
        h('p', { class: 'center', style: { fontWeight: '700', fontSize: '17px' } }, last ? 'מדהים! שיפצת את כל 50 הבתים! אתה הקבלן הגדול ביותר!' : `מזל טוב! סיימת לשפץ את ${info.name}. קיבלת 2 סיבובים בגלגל המזל!`),
      ],
      foot: last ? [h('button', { class: 'btn big', onclick: () => m.close() }, 'תודה!')] : [h('button', { class: 'btn big', onclick: () => {
        m.close();
        this.tryNextHouse();
      } }, 'לבית הבא')],
    });
  }

  private houseDone() {
    return TASKS.length > 0 && TASKS.every((t) => store.isTaskDone(t.id));
  }

  /** Banner shown when the house is finished: go to the next one (or wait for its level). */
  private nextHouseBanner(): HTMLElement | null {
    if (!this.houseDone() || store.s.house >= HOUSE_COUNT - 1) return null;
    const next = houseInfo(store.s.house + 1);
    const ready = store.s.maxLevel >= next.startLevel;
    return h('div', { class: 'house-banner' },
      sprite(ready ? 'ui_home' : 'ui_lock', 40),
      h('div', {}, h('b', {}, `הבית הבא: ${next.name}`), h('div', { class: 'muted' }, ready ? 'הכל מוכן – יוצאים לדרך!' : `ייפתח כשתגיע לשלב ${next.startLevel}`)),
      ready ? h('button', { class: 'btn small', onclick: () => this.tryNextHouse() }, 'יאללה!') : h('button', { class: 'btn small blue', onclick: () => this.nav.play() }, 'לשחק'),
    );
  }

  private tryNextHouse() {
    const next = houseInfo(store.s.house + 1);
    if (store.s.maxLevel < next.startLevel) {
      speech(`הבית הבא – ${next.name} – יחכה לנו בשלב ${next.startLevel}. בוא נמשיך לשחק!`, { mood: 'plans' });
      this.render();
      return;
    }
    this.startNextHouse();
  }

  private startNextHouse() {
    const st = store.s;
    st.archive = st.archive.filter((a) => a.idx !== st.house);
    st.archive.push({ idx: st.house, slots: st.slots, finishes: st.finishes, extras: st.extras });
    st.house = Math.min(HOUSE_COUNT - 1, st.house + 1);
    applyHouse(st.house);
    const fresh = freshHouseState(st.house);
    st.slots = fresh.slots;
    st.finishes = fresh.finishes;
    st.extras = [];
    st.tasksDone = [];
    st.chests = [];
    store.saveNow();
    store.commit();
    const info = houseInfo(st.house);
    this.view.loadHouse(info.theme, st, store.isStudyBuilt());
    this.room = 'house';
    this.view.setExterior(true);
    this.view.focus('house');
    this.render();
    sfx.magic();
    confetti(60);
    const lines = [`ברוכים הבאים ל${info.name}!`, info.story, 'בוא נתחיל לעבוד – לחץ על המשימה הראשונה!'];
    const moods = ['wave', 'plans', 'hammer'] as const;
    let i = 0;
    const next = () => {
      if (i < lines.length) speech(lines[i], { onDone: next, mood: moods[i++] });
      else this.view.setExterior(false);
    };
    setTimeout(next, 700);
  }

  // ------------------------------------------------------------------ visiting a finished house

  private visit(idx: number) {
    const a = store.s.archive.find((x) => x.idx === idx);
    if (!a) return;
    applyHouse(idx);
    this.visiting = idx;
    this.view.loadHouse(houseInfo(idx).theme, a, true);
    this.room = 'house';
    this.view.setExterior(true);
    this.view.focus('house');
    this.render();
  }

  private endVisit(rerender = true) {
    if (this.visiting === null) return;
    this.visiting = null;
    applyHouse(store.s.house);
    this.view.loadHouse(houseInfo(store.s.house).theme, store.s, store.isStudyBuilt());
    this.view.setExterior(false);
    this.view.focus('house');
    if (rerender) this.render();
  }

  private renderVisit() {
    this.pins = [];
    const info = houseInfo(this.visiting!);
    const bar = h('div', { class: 'house-banner' },
      sprite('ui_home', 40),
      h('div', {}, h('b', {}, `ביקור: ${info.name}`), h('div', { class: 'muted' }, 'סובב והגדל כדי להסתכל מכל הכיוונים')),
      h('button', { class: 'btn small', onclick: () => this.endVisit() }, 'חזרה לבית שלי'),
    );
    const ext = h('button', { class: 'round-btn', style: { position: 'absolute', bottom: '14px', left: '14px', pointerEvents: 'auto' }, onclick: () => this.view.setExterior(!this.view.exterior) }, icon('roof'), h('span', { class: 'lbl' }, 'פנים/חוץ'));
    this.chrome = h('div', { style: { position: 'absolute', inset: '0', pointerEvents: 'none' } }, bar, ext);
    this.el.append(this.chrome);
  }

  // ------------------------------------------------------------------ chooser (1 of N with live preview)

  private chooser(title: string, opts: ChoiceOpt[], current: string | null, preview: (id: string) => void, okLabel: string, priced = false): Promise<string | null> {
    return new Promise((resolve) => {
      this.mode = 'choose';
      this.chrome.style.display = 'none';
      let sel = current && opts.some((o) => o.id === current) ? current : opts[0].id;
      const cards = new Map<string, HTMLElement>();
      const ok = h('button', { class: 'btn' });
      const updateOk = () => {
        const o = opts.find((x) => x.id === sel)!;
        ok.replaceChildren(icon('check'));
        if (priced && o.price && (o.price.coins || o.price.diamonds) && !store.s.owned.includes(o.id)) ok.append(' קנה ', priceTag(o.price));
        else ok.append(' ' + (sel === current ? 'השאר' : okLabel));
      };
      const pickCard = (id: string) => {
        sel = id;
        cards.forEach((c, k) => c.classList.toggle('sel', k === id));
        preview(id);
        updateOk();
      };
      const row = h('div', { class: 'choose-row' }, ...opts.map((o) => {
        const owned = store.s.owned.includes(o.id) || !o.price || (!o.price.coins && !o.price.diamonds);
        const c = h('div', { class: 'card', onclick: () => pickCard(o.id) },
          o.img ? h('div', { class: 'thumb' }, h('img', { src: o.img, alt: '' })) : h('div', { class: 'thumb' }, h('div', { class: 'swatch', style: { background: o.bg || '#ccc' } })),
          h('div', { class: 'name' }, o.name),
          priced ? (o.id === current ? h('div', { class: 'owned' }, 'בשימוש') : owned ? h('div', { class: 'owned' }, 'בבעלותך') : h('div', { class: 'price' }, ...(o.price!.diamonds ? [icon('diamond'), String(o.price!.diamonds)] : [icon('coin'), (o.price!.coins || 0).toLocaleString('he-IL')]))) : null,
        );
        cards.set(o.id, c);
        return c;
      }));
      if (opts.length > 3) Object.assign(row.style, { flexWrap: 'nowrap', overflowX: 'auto', justifyContent: 'flex-start', maxWidth: '100vw', paddingBottom: '4px' });
      const finish = (v: string | null) => {
        wrap.remove();
        this.mode = 'normal';
        this.cancelCurrent = null;
        this.chrome.style.display = '';
        resolve(v);
      };
      const cancel = h('button', { class: 'btn gray', onclick: () => finish(null) }, icon('close'), ' ביטול');
      ok.addEventListener('click', () => {
        const o = opts.find((x) => x.id === sel)!;
        if (priced && o.price && !store.s.owned.includes(o.id) && sel !== current) {
          if (!store.canAfford(o.price)) {
            sfx.bad();
            toast(o.price.diamonds ? 'אין מספיק יהלומים' : 'אין מספיק מטבעות – שחק בשלבים כדי להרוויח!');
            return;
          }
        }
        finish(sel);
      });
      const wrap = h('div', { class: 'choose' }, h('div', { class: 'choose-title' }, title), row, h('div', { style: { display: 'flex', gap: '10px' } }, cancel, ok));
      this.el.appendChild(wrap);
      this.cancelCurrent = () => finish(null);
      pickCard(sel);
      if (opts.length > 3) requestAnimationFrame(() => cards.get(sel)?.scrollIntoView({ inline: 'center', block: 'nearest' }));
    });
  }

  // ------------------------------------------------------------------ design mode

  private designRoom(): RoomId {
    return this.room === 'house' ? 'living' : this.room;
  }

  private slotEditable(slot: SlotDef) {
    if (!store.isRoomUnlocked(slot.room)) return false;
    const t = TASKS.find((x) => x.slot === slot.id);
    return !t || store.isTaskDone(t.id);
  }

  private finishEditable(fs: FinishSlot) {
    if (!store.isRoomUnlocked(fs.room)) return false;
    const t = TASKS.find((x) => x.finish === fs.id);
    return !t || store.isTaskDone(t.id);
  }

  openDesign(tab: 'furniture' | 'finish' | 'decor' = 'furniture') {
    if (this.room === 'house') this.goRoom('living');
    const room = this.designRoom();
    if (!store.isRoomUnlocked(room)) {
      toast('החדר עדיין נעול');
      return;
    }
    this.closeSheet();
    this.mode = 'sheet';
    const body = h('div', { class: 'sheet-body' });
    const tabs = h('div', { class: 'tabs' });
    const tabDefs: [typeof tab, string][] = [['furniture', 'רהיטים'], ['finish', 'קירות ורצפה'], ['decor', 'קישוטים']];
    const roomSel = h('div', { class: 'tabs' }, ...ROOMS.filter((r) => store.isRoomUnlocked(r.id)).map((r) => h('div', { class: 'tab' + (r.id === room ? ' active' : ''), onclick: () => {
      this.room = r.id;
      this.view.setExterior(r.id === 'garden');
      this.view.focus(r.id);
      this.openDesign(tab);
    } }, r.name)));
    const fill = (k: typeof tab) => {
      tab = k;
      tabs.replaceChildren(...tabDefs.map(([id, name]) => h('div', { class: 'tab' + (id === k ? ' active' : ''), onclick: () => fill(id) }, name)));
      body.replaceChildren();
      if (k === 'furniture') this.fillFurniture(body, room);
      else if (k === 'finish') this.fillFinishes(body, room);
      else this.fillDecor(body, room);
    };
    const sheet = h('div', { class: 'sheet' },
      h('div', { class: 'sheet-head' }, h('h3', {}, 'עיצוב – ' + ROOM_BY_ID[room].name), h('button', { class: 'icon-btn', onclick: () => this.closeSheet() }, icon('close'))),
      roomSel, tabs, body);
    this.sheetEl = sheet;
    this.el.appendChild(sheet);
    this.chrome.style.display = 'none';
    fill(tab);
  }

  private closeSheet() {
    if (!this.sheetEl) return;
    this.sheetEl.remove();
    this.sheetEl = null;
    if (this.mode === 'sheet') this.mode = 'normal';
    if (this.chrome) this.chrome.style.display = '';
  }

  private emptyNote(body: HTMLElement, text: string) {
    body.appendChild(h('p', { class: 'center muted', style: { padding: '20px 10px' } }, text));
  }

  private fillFurniture(body: HTMLElement, room: RoomId) {
    const slots = SLOTS.filter((s) => s.room === room && this.slotEditable(s) && (s.options.length > 1 || s.more.length));
    if (!slots.length) return this.emptyNote(body, 'השלם משימות בחדר הזה כדי לפתוח רהיטים לעיצוב.');
    body.appendChild(h('p', { class: 'muted center', style: { margin: '0 0 8px' } }, 'בחר פריט להחלפה. טיפ: לחיצה על רהיט בבית מאפשרת להזיז ולסובב אותו.'));
    body.appendChild(h('div', { class: 'grid' }, ...slots.map((s) => {
      const cur = store.s.slots[s.id]?.v || s.initial;
      return h('div', { class: 'card', onclick: () => {
        this.closeSheet();
        this.swapSlot(s);
      } }, h('div', { class: 'thumb' }, h('img', { src: this.view.thumbnail(cur), alt: '' })), h('div', { class: 'name' }, s.name));
    })));
  }

  private fillFinishes(body: HTMLElement, room: RoomId) {
    const list = FINISH_SLOTS.filter((f) => f.room === room && this.finishEditable(f) && f.options.length + f.more.length > 1);
    if (!list.length) return this.emptyNote(body, 'השלם משימות בחדר הזה כדי לפתוח גימורים לעיצוב.');
    body.appendChild(h('div', { class: 'grid' }, ...list.map((f) => h('div', { class: 'card', onclick: () => {
      this.closeSheet();
      this.swapFinish(f);
    } }, h('div', { class: 'thumb' }, h('div', { class: 'swatch', style: { background: finishSwatch(store.s.finishes[f.id]) } })), h('div', { class: 'name' }, f.name)))));
  }

  private fillDecor(body: HTMLElement, room: RoomId) {
    const zone = room === 'garden' ? 'garden' : 'indoor';
    const list = EXTRAS.filter((e) => e.zones.includes(zone));
    const mine = store.s.extras.filter((e) => e.room === room).length;
    body.appendChild(h('p', { class: 'muted center', style: { margin: '0 0 8px' } }, `קנה קישוט והצב אותו בכל מקום בחדר. בחדר יש ${mine} קישוטים.`));
    body.appendChild(h('div', { class: 'grid' }, ...list.map((e) => {
      const it = CATALOG[e.id];
      const price = decorPrice(it.price);
      return h('div', { class: 'card', onclick: () => this.buyDecor(e.id, room, price) },
        h('div', { class: 'thumb' }, h('img', { src: this.view.thumbnail(e.id), alt: '' })),
        h('div', { class: 'name' }, it.name),
        h('div', { class: 'price' }, ...(price.diamonds ? [icon('diamond'), String(price.diamonds)] : [icon('coin'), (price.coins || 0).toLocaleString('he-IL')])),
      );
    })));
  }

  private buyDecor(id: string, room: RoomId, price: Price) {
    if (!store.canAfford(price)) {
      sfx.bad();
      toast(price.diamonds ? 'אין מספיק יהלומים' : 'אין מספיק מטבעות – שחק בשלבים כדי להרוויח!');
      return;
    }
    if (store.s.extras.filter((e) => e.room === room).length >= 12) {
      toast('החדר כבר מלא בקישוטים');
      return;
    }
    store.spend(price);
    this.closeSheet();
    const r = ROOM_BY_ID[room];
    const x = (r.min[0] + r.max[0]) / 2 + (Math.random() - 0.5) * 1.5;
    const z = (r.min[1] + r.max[1]) / 2 + (Math.random() - 0.5) * 1.5;
    const uid = 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    store.s.extras.push({ uid, item: id, room, x, z, r: 0 });
    store.commit();
    bumpMission('decor');
    const obj = this.view.house.setExtra(uid, id, room, x, z, 0);
    this.view.sparkle(obj.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 30);
    sfx.build();
    this.editObject({ kind: 'extra', id: uid });
  }

  private async swapSlot(slot: SlotDef) {
    const state = store.s.slots[slot.id] || { v: slot.initial };
    const place = { x: state.x, z: state.z, r: state.r };
    const ids = [...slot.options, ...slot.more].filter((id) => id !== 'nothing' || slot.options.length === 1);
    const opts: ChoiceOpt[] = ids.map((id) => ({ id, name: CATALOG[id]?.name || '', img: this.view.thumbnail(id), price: slot.options.includes(id) ? undefined : CATALOG[id]?.price }));
    const p = this.view.slotWorldPos(slot.id);
    this.view.focusPoint(p.x, p.z, 0.5, slot.room === 'garden' ? 9 : 6.5);
    const chosen = await this.chooser(slot.name, opts, state.v, (id) => this.view.house.setSlot(slot, id, place), 'החלף', true);
    if (!chosen || chosen === state.v) {
      this.view.house.setSlot(slot, state.v, place);
      return;
    }
    const price = opts.find((o) => o.id === chosen)!.price;
    if (price && !store.s.owned.includes(chosen)) {
      if (!store.spend(price)) {
        this.view.house.setSlot(slot, state.v, place);
        return;
      }
      bumpMission('decor');
    }
    if (!store.s.owned.includes(chosen)) store.s.owned.push(chosen);
    store.s.slots[slot.id] = { v: chosen, ...stripUndef(place) };
    store.commit();
    sfx.build();
    await this.view.constructSlot(slot, chosen, place);
  }

  private async swapFinish(fs: FinishSlot) {
    const cur = store.s.finishes[fs.id];
    const ids = [...fs.options, ...fs.more];
    const opts: ChoiceOpt[] = ids.map((id) => ({ id, name: finishName(id), bg: finishSwatch(id), price: fs.options.includes(id) ? undefined : { coins: fs.price } }));
    if (['facade', 'frames', 'roof'].includes(fs.id)) {
      this.view.setExterior(true);
      this.view.flyTo(new THREE.Vector3(0, 2, 2), this.view.camera.aspect < 1 ? 24 : 18, 0.45, fs.id === 'roof' ? 0.75 : 1.2);
    }
    const chosen = await this.chooser(fs.name, opts, cur, (id) => this.view.house.applyFinish(fs.id, id), 'החלף', true);
    if (!chosen || chosen === cur) {
      this.view.house.applyFinish(fs.id, cur);
      return;
    }
    const price = opts.find((o) => o.id === chosen)!.price;
    if (price && !store.s.owned.includes(chosen)) {
      if (!store.spend(price)) {
        this.view.house.applyFinish(fs.id, cur);
        return;
      }
      bumpMission('decor');
    }
    if (!store.s.owned.includes(chosen)) store.s.owned.push(chosen);
    store.s.finishes[fs.id] = chosen;
    store.commit();
    sfx.build();
  }

  // ------------------------------------------------------------------ tap furniture in 3D → move / rotate

  private onPick(p: { kind: 'slot' | 'extra' | 'builder'; id: string } | null) {
    if (!p || this.mode !== 'normal' || this.busy || hasModal() || this.visiting !== null) return;
    if (p.kind === 'builder') {
      this.view.builder.wave();
      speech(BUILDER_TIPS[Math.floor(Math.random() * BUILDER_TIPS.length)], { mood: (['wave', 'wink', 'plans', 'laugh'] as const)[Math.floor(Math.random() * 4)] });
      return;
    }
    if (p.kind === 'slot') {
      const slot = SLOT_BY_ID[p.id];
      const t = TASKS.find((x) => x.slot === slot.id);
      if (t && !store.isTaskDone(t.id)) {
        const avail = availableTasks().some((a) => a.id === t.id);
        if (avail) this.startTask(t);
        else toast(`בקרוב: ${t.title}`);
        return;
      }
      if (!this.slotEditable(slot)) return;
    }
    this.editObject(p as { kind: 'slot' | 'extra'; id: string });
  }

  private editObject(p: { kind: 'slot' | 'extra'; id: string }) {
    const isSlot = p.kind === 'slot';
    const obj = isSlot ? this.view.house.slotObjects.get(p.id) : this.view.house.extraObjects.get(p.id);
    if (!obj) return;
    const slot = isSlot ? SLOT_BY_ID[p.id] : null;
    const extra = !isSlot ? store.s.extras.find((e) => e.uid === p.id) : null;
    const itemId = obj.userData.itemId as string;
    const cat = CATALOG[itemId];
    const movable = isSlot ? !!slot!.movable && !cat?.wall : true;
    const room: RoomId = isSlot ? slot!.room : extra!.room;
    const r = ROOM_BY_ID[room];
    const orig = { x: obj.position.x, z: obj.position.z, r: obj.rotation.y };
    this.mode = 'edit';
    this.chrome.style.display = 'none';
    this.view.editMode = movable;
    this.view.dragBounds = { min: r.min, max: r.max };
    this.view.select(obj, cat?.radius || 0.8);
    this.view.focusPoint(obj.position.x, obj.position.z, 0.5, room === 'garden' ? 9 : 6);
    sfx.pop();
    const end = () => {
      bar.remove();
      this.view.editMode = false;
      this.view.select(null);
      this.mode = 'normal';
      this.cancelCurrent = null;
      this.chrome.style.display = '';
    };
    const save = () => {
      const pos = { x: round2(obj.position.x), z: round2(obj.position.z), r: round2(obj.rotation.y) };
      if (isSlot) store.s.slots[p.id] = { v: itemId, ...pos };
      else Object.assign(extra!, pos);
      store.commit();
      sfx.land();
      this.view.sparkle(obj.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 16);
      end();
      this.buildPins();
    };
    const cancel = () => {
      obj.position.x = orig.x;
      obj.position.z = orig.z;
      obj.rotation.y = orig.r;
      end();
    };
    const btn = (ic: Parameters<typeof icon>[0], label: string, fn: () => void, cls = '') => h('button', { class: 'btn small ' + cls, onclick: fn, style: { flexDirection: 'column', gap: '0', padding: '6px 10px', fontSize: '12px' } }, icon(ic), label);
    const bar = h('div', { class: 'edit-bar' },
      h('div', { class: 'hint' }, movable ? 'גרור את הפריט כדי להזיז' : (cat?.name || '')),
      btn('rotate', 'סובב', () => {
        obj.rotation.y += Math.PI / 4;
        sfx.swap();
      }, 'blue'),
      isSlot && (slot!.options.length > 1 || slot!.more.length) ? btn('swap', 'החלף', () => {
        save();
        this.swapSlot(slot!);
      }, 'purple') : null,
      !isSlot ? btn('trash', 'מכור', () => {
        const refund = Math.floor((decorPrice(cat.price).coins || 0) / 2);
        confirmDialog('מכירת קישוט', refund ? `למכור את "${cat.name}" תמורת ${refund} מטבעות?` : `להסיר את "${cat.name}"?`, 'מכור', () => {
          store.s.extras = store.s.extras.filter((e) => e.uid !== p.id);
          this.view.dustPoof(obj.position.clone(), 12, 1);
          this.view.house.removeExtra(p.id);
          if (refund) store.give({ coins: refund });
          store.commit();
          end();
        }, 'red');
      }, 'red') : null,
      btn('close', 'ביטול', cancel, 'gray'),
      btn('check', 'שמור', save),
    );
    this.el.appendChild(bar);
    this.cancelCurrent = cancel;
  }

  /** First-run welcome. */
  welcome() {
    if (store.s.flags.welcomed) return;
    store.s.flags.welcomed = true;
    store.commit();
    const lines = ['שלום! אני יוסף הקבלן. ירשת בית ישן – ויחד נהפוך אותו לבית חלומות!', 'שחק בשלבים כדי להרוויח כוכבים ומטבעות, ואז השתמש בהם למשימות השיפוץ.', 'בוא נתחיל: לחץ על הסימון מעל הגרוטאות כדי לפנות אותן!'];
    let i = 0;
    this.view.builder.placeIn('living');
    setTimeout(() => this.view.builder.wave(2.2), 500);
    const moods = ['wave', 'coin', 'point'] as const;
    const next = () => {
      if (i < lines.length) speech(lines[i], { onDone: next, mood: moods[i++] });
    };
    setTimeout(next, 600);
  }
}

const ROOM_ART: Record<string, string> = { house: 'ui_home', living: 'room_living', kitchen: 'room_kitchen', bedroom: 'room_bedroom', bathroom: 'room_bathroom', study: 'room_study', garden: 'd_oak' };
function roomArt(id: RoomId | 'house', fallback: string) {
  const n = ROOM_ART[id];
  return n && ART[n] ? sprite(n, 26) : fluent(fallback, 22);
}

function decorPrice(p: Price): Price {
  if (p.diamonds) return p;
  return { coins: Math.max(150, p.coins || 300) };
}

function stripUndef<T extends Record<string, any>>(o: T): Partial<T> {
  const out: any = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const sleepMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export { rewardRow };
