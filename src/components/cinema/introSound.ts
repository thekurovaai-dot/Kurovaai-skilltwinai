/**
 * The opening film's score, synthesised live with the Web Audio API (no
 * audio files): a low drone, whooshes, a riser while the mark is drawn, an
 * impact as it fills, a glassy shimmer on the flare, a warm chord under the
 * title and a push-through whoosh with a sub drop at the end.
 */
export type Beats = {
  line: number;
  presents: number | null;
  draw: number;
  drawLength: number;
  fill: number;
  flare: number;
  title: number;
  out: number;
};

const PREF_KEY = 'kurova:sound';

export function soundPreferred(): boolean {
  try {
    return window.localStorage.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundPreferred(on: boolean) {
  try {
    window.localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
  } catch {
    // ignore
  }
}

type Ctor = typeof AudioContext;

export class IntroScore {
  readonly ctx: AudioContext;
  private master: GainNode;
  private bus: GainNode;
  private noise: AudioBuffer;
  private ended = false;

  static create(): IntroScore | null {
    const AC: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
    if (!AC) return null;
    try {
      return new IntroScore(new AC());
    } catch {
      return null;
    }
  }

  private constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(comp).connect(ctx.destination);
    this.bus = this.newBus();
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  get running() {
    return this.ctx.state === 'running';
  }

  resume() {
    return this.ctx.resume().catch(() => {});
  }

  private newBus() {
    const g = this.ctx.createGain();
    g.connect(this.master);
    return g;
  }

  /**
   * Schedules every beat that has not happened yet. `filmTime` is where the
   * film currently is, so the score can join part-way through.
   */
  play(beats: Beats, filmTime: number) {
    const now = this.ctx.currentTime + 0.03;
    const at = (beat: number) => now + (beat - filmTime);
    const future = (beat: number) => beat >= filmTime - 0.05;

    // Drone under everything until the push-through.
    const droneStart = Math.max(filmTime, 0);
    this.drone(now, beats.out - droneStart + 0.6);
    if (future(beats.line)) this.whoosh(at(beats.line), 1.4, 300, 2400, 0.22);
    if (beats.presents !== null && future(beats.presents)) this.shimmer(at(beats.presents), 0.18, [1318.5, 1975.5]);
    if (future(beats.draw)) this.riser(at(beats.draw), beats.drawLength + (beats.fill - beats.draw - beats.drawLength) + 0.05);
    if (future(beats.fill)) this.impact(at(beats.fill), 1);
    if (future(beats.flare)) {
      this.whoosh(at(beats.flare), 1.0, 1200, 6000, 0.16);
      this.shimmer(at(beats.flare) + 0.15, 0.22, [2637, 3136, 3951]);
    }
    if (future(beats.title)) this.pad(at(beats.title), beats.out - beats.title + 1.2);
    this.outro(at(Math.max(beats.out, filmTime)));
  }

  /** Skipping: let the current sounds fall away and play the push-through now. */
  skipToOut() {
    const t = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0, t, 0.08);
    this.bus = this.newBus();
    this.outro(t + 0.02);
  }

  /** Fades everything out and releases the audio device. */
  end(after = 1.6) {
    if (this.ended) return;
    this.ended = true;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(0, t + after * 0.5, after * 0.25);
    window.setTimeout(() => this.ctx.close().catch(() => {}), (after + 0.6) * 1000);
  }

  /** Immediate silence (mute button or unmount). */
  silence() {
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------ voices

  private env(g: GainNode, start: number, attack: number, peak: number, hold: number, release: number) {
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.setValueAtTime(peak, start + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
  }

  private noiseSource(start: number, dur: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.start(start);
    src.stop(start + dur + 0.1);
    return src;
  }

  private drone(start: number, dur: number) {
    const c = this.ctx;
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    for (const [f, type] of [
      [55, 'sine'],
      [55.4, 'sawtooth'],
      [82.4, 'sine'],
    ] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.connect(lp);
      o.start(start);
      o.stop(start + dur + 0.2);
    }
    lp.connect(g).connect(this.bus);
    this.env(g, start, 1.2, 0.12, Math.max(0.1, dur - 2.2), 1.0);
  }

  private whoosh(start: number, dur: number, from: number, to: number, peak: number) {
    const c = this.ctx;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(from, start);
    bp.frequency.exponentialRampToValueAtTime(to, start + dur * 0.7);
    bp.frequency.exponentialRampToValueAtTime(from * 0.8, start + dur);
    const g = c.createGain();
    this.noiseSource(start, dur).connect(bp).connect(g).connect(this.bus);
    this.env(g, start, dur * 0.55, peak, 0.01, dur * 0.45);
  }

  private riser(start: number, dur: number) {
    const c = this.ctx;
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(200, start);
    lp.frequency.exponentialRampToValueAtTime(3200, start + dur);
    for (const detune of [-12, 0, 9]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.detune.value = detune;
      o.frequency.setValueAtTime(110, start);
      o.frequency.exponentialRampToValueAtTime(220, start + dur);
      o.connect(lp);
      o.start(start);
      o.stop(start + dur + 0.1);
    }
    const n = c.createGain();
    n.gain.value = 0.35;
    this.noiseSource(start, dur).connect(n).connect(lp);
    lp.connect(g).connect(this.bus);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.09, start + dur * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.08);
  }

  private impact(start: number, scale: number) {
    const c = this.ctx;
    // Sub boom with a pitch drop
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(95, start);
    o.frequency.exponentialRampToValueAtTime(34, start + 1.2);
    const g = c.createGain();
    o.connect(g).connect(this.bus);
    o.start(start);
    o.stop(start + 2.6);
    this.env(g, start, 0.01, 0.75 * scale, 0.05, 2.3);
    // Body: a low "braam" chord
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, start);
    lp.frequency.exponentialRampToValueAtTime(180, start + 2.4);
    const bg = c.createGain();
    for (const f of [55, 82.4, 110, 164.8]) {
      const s = c.createOscillator();
      s.type = 'sawtooth';
      s.frequency.value = f;
      s.connect(lp);
      s.start(start);
      s.stop(start + 2.8);
    }
    lp.connect(bg).connect(this.bus);
    this.env(bg, start, 0.02, 0.16 * scale, 0.1, 2.5);
    // Transient crack
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const ng = c.createGain();
    this.noiseSource(start, 0.4).connect(hp).connect(ng).connect(this.bus);
    this.env(ng, start, 0.003, 0.3 * scale, 0.01, 0.35);
  }

  private shimmer(start: number, peak: number, freqs: number[]) {
    const c = this.ctx;
    freqs.forEach((f, i) => {
      const t = start + i * 0.07;
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const trem = c.createOscillator();
      trem.frequency.value = 7 + i;
      const tg = c.createGain();
      tg.gain.value = 0.3;
      const g = c.createGain();
      trem.connect(tg).connect(g.gain);
      o.connect(g).connect(this.bus);
      o.start(t);
      trem.start(t);
      o.stop(t + 2.4);
      trem.stop(t + 2.4);
      this.env(g, t, 0.02, peak / freqs.length, 0.05, 2.2);
    });
  }

  private pad(start: number, dur: number) {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600, start);
    lp.frequency.linearRampToValueAtTime(2200, start + dur);
    const g = c.createGain();
    // A-major add9 voicing: open and hopeful
    for (const f of [220, 277.2, 329.6, 493.9, 659.3]) {
      for (const detune of [-7, 7]) {
        const o = c.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        o.detune.value = detune;
        o.connect(lp);
        o.start(start);
        o.stop(start + dur + 0.5);
      }
    }
    lp.connect(g).connect(this.bus);
    this.env(g, start, 0.9, 0.06, Math.max(0.1, dur - 1.6), 0.8);
  }

  private outro(start: number) {
    this.whoosh(start, 1.3, 180, 3800, 0.32);
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(70, start + 0.5);
    o.frequency.exponentialRampToValueAtTime(28, start + 2.0);
    const g = c.createGain();
    o.connect(g).connect(this.bus);
    o.start(start + 0.5);
    o.stop(start + 2.6);
    this.env(g, start + 0.5, 0.05, 0.55, 0.1, 1.8);
  }
}
