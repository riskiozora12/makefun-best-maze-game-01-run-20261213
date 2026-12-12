// audio.js — every sound in EMBERWICK is synthesised with WebAudio: soft stone
// footsteps, ember chimes, a bronze gate's rumble, water drips in the dark, and a
// small fanfare for the dawn door. No audio files, nothing loaded.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientTimer = 0;
  }

  /** Create the context on the first user gesture (browser autoplay rules). */
  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.15, filterFreq = 800, delay = 0, type = 'lowpass') {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  step(sprinting) {
    this.noise(0.07, sprinting ? 0.1 : 0.06, 420 + Math.random() * 160);
  }

  bump() {
    this.tone(72, 0.14, 'sine', 0.22, 48);
    this.noise(0.08, 0.08, 300);
  }

  shard(combo = 0) {
    const base = 880 * Math.pow(2, Math.min(combo, 8) / 12);
    this.tone(base, 0.32, 'sine', 0.16);
    this.tone(base * 1.5, 0.4, 'sine', 0.1, null, 0.05);
    this.tone(base * 2, 0.5, 'triangle', 0.06, null, 0.1);
  }

  oil() {
    this.tone(392, 0.2, 'triangle', 0.14, 587);
    this.noise(0.18, 0.05, 1400, 0, 'bandpass');
  }

  key() {
    this.tone(1318, 0.16, 'square', 0.05);
    this.tone(1760, 0.22, 'square', 0.05, null, 0.09);
    this.tone(2637, 0.3, 'sine', 0.08, null, 0.18);
  }

  gateOpen() {
    this.noise(0.9, 0.16, 180);
    this.tone(58, 0.9, 'sawtooth', 0.07, 44);
    this.tone(1174, 0.4, 'sine', 0.07, null, 0.55);
  }

  gateLocked() {
    this.tone(196, 0.14, 'square', 0.07);
    this.tone(147, 0.2, 'square', 0.07, null, 0.12);
    this.noise(0.1, 0.06, 900, 0, 'bandpass');
  }

  brazier() {
    this.noise(0.7, 0.12, 600, 0, 'bandpass');
    this.tone(523, 0.5, 'triangle', 0.1, 784, 0.08);
    this.tone(1046, 0.6, 'sine', 0.07, null, 0.2);
  }

  waymark() {
    this.tone(987, 0.18, 'sine', 0.1, 1318);
  }

  drip() {
    const f = 900 + Math.random() * 700;
    this.tone(f, 0.16, 'sine', 0.045, f * 0.55);
  }

  lowOil() {
    this.tone(659, 0.16, 'triangle', 0.09);
    this.tone(659, 0.16, 'triangle', 0.09, null, 0.22);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this.tone(f, 0.7, 'triangle', 0.16, null, i * 0.13);
      this.tone(f * 2, 0.5, 'sine', 0.05, null, i * 0.13);
    });
    this.noise(1.2, 0.05, 3200, 0.2, 'highpass');
  }

  uiClick() {
    this.tone(740, 0.07, 'triangle', 0.08, 920);
  }

  /** A low cave drone plus occasional drips, scheduled while the game runs. */
  startAmbience() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.value = 55;
    osc2.type = 'sine';
    osc2.frequency.value = 82.5;
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    g.gain.value = 0.035;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g).connect(this.master);
    osc.start();
    osc2.start();
    const scheduleDrip = () => {
      this.ambientTimer = setTimeout(() => {
        if (!this.muted) this.drip();
        scheduleDrip();
      }, 2600 + Math.random() * 5200);
    };
    scheduleDrip();
  }
}
