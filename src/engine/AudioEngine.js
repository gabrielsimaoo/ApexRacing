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

    // Tire squeal / gravel noise
    if (physics.offTrack && physics.speedMs > 4) {
      this.tireFilter.type = 'lowpass';
      this.tireFilter.frequency.setTargetAtTime(420, now, 0.04);
      const g = Math.min(0.32, (physics.speedMs / 35) * 0.28);
      this.tireGain.gain.setTargetAtTime(g, now, 0.04);
    } else {
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.setTargetAtTime(1080 + physics.slipIntensity * 320, now, 0.04);
      this.tireGain.gain.setTargetAtTime(physics.slipIntensity * 0.26, now, 0.04);
    }

    // Kerb rumble
    const kerbVol = physics.onKerb && physics.speedMs > 6 ? Math.min(0.14, physics.speedMs / 160) : 0;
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

  playCrash(intensity = 0.5) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    g.gain.setValueAtTime(Math.min(0.4, intensity * 0.45), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}
