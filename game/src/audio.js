// Synthesized sound: engine hum that follows your speed, countdown beeps,
// pickup arpeggios, boost whoosh, bee buzz, spin wobble and a finish fanfare.
// No audio files, everything is WebAudio oscillators and filtered noise.
export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Two detuned saws through a lowpass = a cheerful kart engine.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); this.engineOsc2.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
  }

  engine(speedPct, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPct * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing && !this.muted ? 0.055 : 0, t, 0.1);
  }

  tone(freq, dur = 0.15, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  beep() { this.tone(440, 0.18, 'square', 0.16); }
  go() { this.tone(880, 0.5, 'square', 0.2); this.tone(1320, 0.5, 'sine', 0.14, null, 0.05); }
  pickup() { [660, 880, 1180].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.2, null, i * 0.07)); }
  coin() { this.tone(1320, 0.09, 'square', 0.12); this.tone(1760, 0.16, 'square', 0.12, null, 0.07); }
  boost() { this.tone(220, 0.55, 'sawtooth', 0.16, 980); }
  star() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, null, i * 0.08)); }
  shield() { this.tone(520, 0.3, 'sine', 0.2, 1040); }
  pop() { this.tone(700, 0.14, 'sine', 0.24, 180); }
  bee() { for (let i = 0; i < 6; i++) this.tone(180 + (i % 2) * 60, 0.09, 'sawtooth', 0.1, null, i * 0.09); }
  spin() { this.tone(900, 0.7, 'triangle', 0.22, 140); }
  bell() { this.tone(1568, 0.6, 'sine', 0.22); this.tone(1568, 0.6, 'sine', 0.18, null, 0.35); }
  fanfare() {
    [523, 523, 523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, i === 5 ? 0.8 : 0.18, 'triangle', 0.24, null, i * 0.16));
  }
}
