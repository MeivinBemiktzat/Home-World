// Fully synthesized sound effects & background music (WebAudio) – no audio files needed.
import { store } from './state';

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  musicBus!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private musicTimer: any = 0;
  private musicStep = 0;
  private musicMode: 'home' | 'game' = 'home';
  private suspended = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.22;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.startMusic();
    }
    if (this.ctx.state === 'suspended' && !this.suspended) this.ctx.resume();
  }

  pause() {
    this.suspended = true;
    this.ctx?.suspend();
  }
  resume() {
    this.suspended = false;
    this.ctx?.resume();
  }

  private get on() {
    return !!this.ctx && store.s.settings.sound;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, when = 0, slideTo?: number, bus?: GainNode) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol = 0.3, filterFreq = 1200, when = 0, type: BiquadFilterType = 'lowpass', sweepTo?: number) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfxBus);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  click() {
    if (!this.on) return;
    this.tone(880, 0.07, 'triangle', 0.15);
    this.tone(1320, 0.05, 'sine', 0.08, 0.02);
  }
  swap() {
    if (!this.on) return;
    this.noise(0.12, 0.12, 2500, 0, 'bandpass', 600);
    this.tone(500, 0.1, 'sine', 0.08, 0, 700);
  }
  bad() {
    if (!this.on) return;
    this.tone(300, 0.12, 'square', 0.06, 0, 200);
    this.tone(220, 0.15, 'square', 0.05, 0.08, 160);
  }
  match(combo: number) {
    if (!this.on) return;
    const base = [523, 587, 659, 784, 880, 988, 1047, 1175][Math.min(combo, 7)];
    this.tone(base, 0.18, 'triangle', 0.18);
    this.tone(base * 1.5, 0.22, 'sine', 0.1, 0.03);
    this.tone(base * 2, 0.12, 'sine', 0.05, 0.06);
  }
  pop() {
    if (!this.on) return;
    this.tone(1200 + Math.random() * 400, 0.06, 'sine', 0.05, 0, 600);
  }
  land() {
    if (!this.on) return;
    this.tone(180, 0.05, 'sine', 0.05);
  }
  rocket() {
    if (!this.on) return;
    this.noise(0.45, 0.25, 400, 0, 'bandpass', 3500);
    this.tone(300, 0.4, 'sawtooth', 0.05, 0, 1200);
  }
  boom() {
    if (!this.on) return;
    this.noise(0.6, 0.5, 900, 0, 'lowpass', 80);
    this.tone(120, 0.5, 'sine', 0.4, 0, 40);
  }
  magic() {
    if (!this.on) return;
    for (let i = 0; i < 8; i++) this.tone(800 + i * 180, 0.25, 'sine', 0.06, i * 0.04);
    this.noise(0.6, 0.08, 6000, 0, 'highpass');
  }
  plane() {
    if (!this.on) return;
    this.noise(0.5, 0.12, 1500, 0, 'bandpass', 3000);
  }
  breakBox() {
    if (!this.on) return;
    this.noise(0.18, 0.3, 1800, 0, 'bandpass', 400);
    this.tone(200, 0.1, 'square', 0.05);
  }
  ice() {
    if (!this.on) return;
    this.tone(2400, 0.1, 'triangle', 0.08, 0, 1800);
    this.noise(0.15, 0.12, 5000, 0, 'highpass');
  }
  coin() {
    if (!this.on) return;
    this.tone(1318, 0.08, 'square', 0.06);
    this.tone(1760, 0.18, 'square', 0.06, 0.06);
  }
  star() {
    if (!this.on) return;
    this.tone(1046, 0.3, 'triangle', 0.15);
    this.tone(1568, 0.4, 'sine', 0.1, 0.05);
  }
  win() {
    if (!this.on) return;
    const n = [523, 659, 784, 1047, 784, 1047, 1319];
    n.forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.16, i * 0.11));
    n.forEach((f, i) => this.tone(f / 2, 0.35, 'sine', 0.1, i * 0.11));
  }
  lose() {
    if (!this.on) return;
    [440, 392, 349, 294].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.14, i * 0.18));
  }
  build() {
    if (!this.on) return;
    for (let i = 0; i < 4; i++) {
      this.noise(0.08, 0.2, 1200, i * 0.12, 'bandpass');
      this.tone(160, 0.06, 'square', 0.05, i * 0.12);
    }
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.13, 0.5 + i * 0.08));
  }
  whoosh() {
    if (!this.on) return;
    this.noise(0.35, 0.12, 300, 0, 'bandpass', 2000);
  }
  hammer() {
    if (!this.on) return;
    this.tone(150, 0.1, 'square', 0.15);
    this.noise(0.2, 0.3, 2000, 0, 'bandpass', 300);
  }

  vibrate(ms = 20) {
    if (!store.s.settings.vibration) return;
    try {
      if (window.HWNative) window.HWNative.vibrate(ms);
      else navigator.vibrate?.(ms);
    } catch {}
  }

  setMusicMode(m: 'home' | 'game') {
    this.musicMode = m;
  }

  /** Gentle generative music: soft pad chords + plucked pentatonic melody. */
  private startMusic() {
    const c = this.ctx!;
    const chordsHome = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    const chordsGame = [[293.7, 370, 440], [246.9, 293.7, 370], [196, 246.9, 293.7], [220, 277.2, 329.6]];
    const pentaHome = [523.3, 587.3, 659.3, 784, 880, 1046.5];
    const pentaGame = [587.3, 659.3, 740, 880, 987.8, 1174.7];
    const beat = 0.42;
    const tick = () => {
      if (!this.ctx) return;
      if (store.s.settings.music && !this.suspended && c.state === 'running') {
        const step = this.musicStep++;
        const chords = this.musicMode === 'home' ? chordsHome : chordsGame;
        const penta = this.musicMode === 'home' ? pentaHome : pentaGame;
        const ch = chords[Math.floor(step / 8) % chords.length];
        if (step % 8 === 0) for (const f of ch) this.tone(f / 2, beat * 8, 'sine', 0.06, 0, undefined, this.musicBus);
        if (step % 2 === 0) this.tone(ch[0] / 4, beat * 1.6, 'triangle', 0.07, 0, undefined, this.musicBus);
        const r = Math.sin(step * 12.9898) * 43758.5453;
        const rr = r - Math.floor(r);
        if (rr > 0.35) this.tone(penta[Math.floor(rr * 997) % penta.length], beat * 1.4, 'triangle', 0.05, 0, undefined, this.musicBus);
      }
      this.musicTimer = setTimeout(tick, beat * 1000);
    };
    tick();
  }
}

export const sfx = new AudioEngine();
