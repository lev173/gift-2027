export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private verbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private enabled = true;

  private makeImpulse(ctx: AudioContext, seconds = 2.6, decay = 2.5): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  ensure(): void {
    if (!this.enabled) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;

    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);

      const verb = this.ctx.createConvolver();
      verb.buffer = this.makeImpulse(this.ctx);
      this.verbSend = this.ctx.createGain();
      this.verbSend.gain.value = 0.4;
      this.verbSend.connect(verb);
      verb.connect(this.master);

      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.35;
      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = 0.24;
      this.delaySend.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(this.verbSend);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      const padGain = this.ctx.createGain();
      padGain.gain.value = 0.055;

      [130.81, 196.0, 246.94, 329.63, 392.0].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        osc.detune.value = (i - 2) * 6;
        osc.connect(filter);
        osc.start();
      });

      filter.connect(padGain);
      padGain.connect(this.master);
      padGain.connect(this.verbSend);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  hit(freq = 523.25, peak = 0.06, duration = 1.6): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.master);
    if (this.verbSend) gain.connect(this.verbSend);
    if (this.delaySend) gain.connect(this.delaySend);

    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensure();
      this.hit(523.25, 0.05, 0.8);
    } else if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    }
    return this.enabled;
  }
}