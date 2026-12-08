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
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.knee.value = 12;
    this.master = ctx.createGain();
    this.master.gain.value = 0.7;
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

  // A soft, airy bed: two sines a fifth apart, gently filtered.
  private drone(start: number, dur: number) {
    const c = this.ctx;
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    for (const f of [110, 164.8, 220.4]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(lp);
      o.start(start);
      o.stop(start + dur + 0.2);
    }
    lp.connect(g).connect(this.bus);
    this.env(g, start, 1.6, 0.022, Math.max(0.1, dur - 2.8), 1.2);
  }

  // Air movement: filtered noise that breathes past, never harsh.
  private whoosh(start: number, dur: number, from: number, to: number, peak: number) {
    const c = this.ctx;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(from, start);
    bp.frequency.exponentialRampToValueAtTime(Math.min(to, 3000), start + dur * 0.6);
    bp.frequency.exponentialRampToValueAtTime(from, start + dur);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4000;
    const g = c.createGain();
    this.noiseSource(start, dur).connect(bp).connect(lp).connect(g).connect(this.bus);
    this.env(g, start, dur * 0.5, peak * 0.4, 0.01, dur * 0.5);
  }

  // A gentle swell while the mark is drawn: a sine glide with soft air.
  private riser(start: number, dur: number) {
    const c = this.ctx;
    const g = c.createGain();
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(330, start);
    o.frequency.exponentialRampToValueAtTime(660, start + dur);
    o.connect(g).connect(this.bus);
    o.start(start);
    o.stop(start + dur + 0.1);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.018, start + dur * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.08);
    this.whoosh(start, dur + 0.05, 500, 2500, 0.1);
  }

  // The reveal: a soft low thump with a clean bell on top.
  private impact(start: number, scale: number) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(72, start);
    o.frequency.exponentialRampToValueAtTime(48, start + 0.6);
    const g = c.createGain();
    o.connect(g).connect(this.bus);
    o.start(start);
    o.stop(start + 1.2);
    this.env(g, start, 0.015, 0.2 * scale, 0.02, 0.9);
    this.bell(start + 0.02, [659.3, 987.8], 0.05 * scale, 2.4);
  }

  private bell(start: number, freqs: number[], peak: number, ring: number) {
    const c = this.ctx;
    freqs.forEach((f, i) => {
      for (const [mult, amp] of [
        [1, 1],
        [2.76, 0.25],
      ] as const) {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * mult;
        const g = c.createGain();
        o.connect(g).connect(this.bus);
        const t = start + i * 0.05;
        o.start(t);
        o.stop(t + ring + 0.2);
        this.env(g, t, 0.005, (peak * amp) / freqs.length, 0.01, ring * (mult > 1 ? 0.4 : 1));
      }
    });
  }

  private shimmer(start: number, peak: number, freqs: number[]) {
    this.bell(start, freqs, peak * 0.3, 1.8);
  }

  // A calm, open chord under the title.
  private pad(start: number, dur: number) {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, start);
    lp.frequency.linearRampToValueAtTime(1800, start + dur);
    const g = c.createGain();
    for (const f of [220, 329.6, 440, 493.9, 659.3]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(lp);
      o.start(start);
      o.stop(start + dur + 0.5);
    }
    lp.connect(g).connect(this.bus);
    this.env(g, start, 1.0, 0.028, Math.max(0.1, dur - 1.8), 0.8);
  }

  private outro(start: number) {
    this.whoosh(start, 1.2, 300, 2600, 0.14);
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(64, start + 0.5);
    o.frequency.exponentialRampToValueAtTime(42, start + 1.6);
    const g = c.createGain();
    o.connect(g).connect(this.bus);
    o.start(start + 0.5);
    o.stop(start + 2.2);
    this.env(g, start + 0.5, 0.05, 0.12, 0.05, 1.2);
  }
}
