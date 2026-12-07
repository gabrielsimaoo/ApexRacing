export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;
    this.masterGain = null;

    this.osc1 = null;
    this.osc2 = null;
    this.osc3 = null;
    this.engineFilter = null;
    this.engineGain = null;

    this.tireFilter = null;
    this.tireGain = null;

    this.windFilter = null;
    this.windGain = null;

    this.kerbGain = null;
    this.basePitch = 58;
    this.toneMode = 'v10';
  }

  init(carConfig) {
    if (carConfig) {
      this.basePitch = carConfig.physics.enginePitchBase || 58;
      this.toneMode = carConfig.physics.engineTone || 'v10';
    }

    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.36;
    this.masterGain.connect(comp);
    comp.connect(this.ctx.destination);

    // Engine synth
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.001;

    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'triangle';
    this.osc3 = this.ctx.createOscillator();
    this.osc3.type = 'sine';

    const g1 = this.ctx.createGain();
    g1.gain.value = 0.42;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.28;
    const g3 = this.ctx.createGain();
    g3.gain.value = 0.48;

    this.osc1.connect(g1);
    this.osc2.connect(g2);
    this.osc3.connect(g3);
    g1.connect(this.engineFilter);
    g2.connect(this.engineFilter);
    g3.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.osc1.start();
    this.osc2.start();
    this.osc3.start();

    // Noise buffer for tires & gravel
    const bufSize = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    this.tireFilter = this.ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 1150;
    this.tireFilter.Q.value = 3.2;

    this.tireGain = this.ctx.createGain();
    this.tireGain.gain.value = 0;

    noiseSrc.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.masterGain);

    // High-speed aerodynamic wind rush layer (amplifies sense of speed above 120 km/h)
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 480;
    this.windFilter.Q.value = 0.85;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    noiseSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    noiseSrc.start();

    // Kerb rumble oscillator
    const kerbOsc = this.ctx.createOscillator();
    kerbOsc.type = 'sawtooth';
    kerbOsc.frequency.value = 46;
    this.kerbGain = this.ctx.createGain();
    this.kerbGain.gain.value = 0;
    kerbOsc.connect(this.kerbGain);
    this.kerbGain.connect(this.masterGain);
    kerbOsc.start();

    this.initialized = true;
  }

  setCarConfig(carConfig) {
    if (!carConfig) return;
    this.basePitch = carConfig.physics.enginePitchBase || 58;
    this.toneMode = carConfig.physics.engineTone || 'v10';
  }

  setMuted(mute) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.36, this.ctx.currentTime, 0.03);
    }
  }

  update(physics, paused = false) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (paused) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.tireGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.05);
      this.kerbGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const rpmNorm = Math.max(0.12, physics.rpm / physics.p.redlineRpm);
    const freq = this.basePitch * (0.65 + rpmNorm * 2.75);

    const harmonicMult = this.toneMode === 'v10' ? 1.5
      : this.toneMode === 'flat6' ? 2.0
      : this.toneMode === 'v8' ? 1.333
      : 1.75;

    this.osc1.frequency.setTargetAtTime(freq, now, 0.025);
    this.osc2.frequency.setTargetAtTime(freq * harmonicMult, now, 0.025);
    this.osc3.frequency.setTargetAtTime(freq * 0.5, now, 0.025);

    const cutoff = 240 + rpmNorm * 1450 + physics.throttle * 950;
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.03);

    const eVol = 0.22 + physics.throttle * 0.22 + rpmNorm * 0.14;
    this.engineGain.gain.setTargetAtTime(eVol, now, 0.03);

    // Tire squeal / grass & gravel rumble (responds smoothly to partial grassFactor)
    if (physics.grassFactor > 0.05 && physics.speedMs > 3) {
      this.tireFilter.type = 'lowpass';
      this.tireFilter.frequency.setTargetAtTime(360 + physics.speedMs * 6, now, 0.04);
      const g = Math.min(0.36, (physics.speedMs / 28) * 0.30 * (0.45 + 0.55 * physics.grassFactor));
      this.tireGain.gain.setTargetAtTime(g, now, 0.04);
    } else {
      this.tireFilter.type = 'bandpass';
      const skid = Math.max(physics.slipIntensity, physics.brakeSkidIntensity * 0.85);
      this.tireFilter.frequency.setTargetAtTime(1060 + skid * 360, now, 0.04);
      this.tireGain.gain.setTargetAtTime(skid * 0.26, now, 0.04);
    }

    // High-speed aerodynamic wind rush
    if (this.windGain && this.windFilter) {
      const windNorm = Math.max(0, (physics.speedKmh - 110) / 200);
      const windVol = Math.min(0.24, windNorm * windNorm * 0.20 + physics.draftFactor * 0.07 * windNorm);
      this.windFilter.frequency.setTargetAtTime(380 + windNorm * 920 + physics.draftFactor * 260, now, 0.05);
      this.windGain.gain.setTargetAtTime(windVol, now, 0.05);
    }

    // Kerb rumble
    const kerbVol = physics.onKerb && physics.speedMs > 6 ? Math.min(0.15, physics.speedMs / 150) : 0;
    this.kerbGain.gain.setTargetAtTime(kerbVol, now, 0.02);
  }

  playBeep(high = false) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.45 : 0.22));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playShiftPop() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.09);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playCrash(intensity = 0.5, type = 'rail') {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (type === 'tire') {
      // Heavy rubber tire-wall thump
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.19);
      g.gain.setValueAtTime(Math.min(0.46, 0.14 + intensity * 0.44), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
      g.gain.setValueAtTime(Math.min(0.42, intensity * 0.45), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }
}
