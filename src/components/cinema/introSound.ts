/**
 * The opening film's score, synthesised live with the Web Audio API (no
 * audio files) and kept deliberately simple: a soft chord, a bell as the
 * mark fills, and a light whoosh as the camera passes through.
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
    // Kept deliberately simple: one soft chord, one bell at the reveal, a light whoosh out.
    this.pad(now, Math.max(1, beats.out - filmTime + 0.8));
    if (beats.fill >= filmTime - 0.05) this.bell(at(beats.fill), [659.3, 987.8], 0.035, 2.2);
    this.whoosh(at(Math.max(beats.out, filmTime)), 1.1, 300, 2200, 0.08);
  }

  /** Skipping: let the current sounds fall away and play the push-through now. */
  skipToOut() {
    const t = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0, t, 0.08);
    this.bus = this.newBus();
    this.whoosh(t + 0.02, 1.0, 300, 2200, 0.08);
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
    this.env(g, start, 1.4, 0.02, Math.max(0.1, dur - 2.2), 0.8);
  }

}
