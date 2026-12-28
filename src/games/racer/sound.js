// 레이서 효과음 — Web Audio API 합성만 사용 (파일 용량 0, 완전 오프라인)
// 부드러운 엔진 험 · 별 딩동 · 부스트 슝 · 점프 보잉 · 경적 빵빵 · 결승 팡파르

export class RacerSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.engine = null;
    this._noise = null;
  }

  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch (_) {
        return null;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx && this.master) {
      try { this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.04); } catch (_) { /* noop */ }
    }
    if (this.muted) this.stopEngine();
  }

  // ---- 부드러운 엔진 험 ----
  startEngine() {
    if (this.muted) return;
    const c = this._ensure();
    if (!c || this.engine) return;
    try {
      const o1 = c.createOscillator();
      const o2 = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.value = 68;
      o2.frequency.value = 102;
      f.type = 'lowpass';
      f.frequency.value = 380;
      f.Q.value = 1.5;
      g.gain.value = 0.0001;
      o1.connect(f);
      o2.connect(f);
      f.connect(g);
      g.connect(this.master);
      o1.start();
      o2.start();
      g.gain.setTargetAtTime(0.05, c.currentTime, 0.35);
      this.engine = { o1, o2, f, g };
    } catch (_) { /* noop */ }
  }

  updateEngine(ratio = 0.5, boost = false) {
    if (!this.ctx || !this.engine) return;
    try {
      const t = this.ctx.currentTime;
      this.engine.o1.frequency.setTargetAtTime(62 + ratio * 52 + (boost ? 38 : 0), t, 0.09);
      this.engine.o2.frequency.setTargetAtTime(94 + ratio * 78 + (boost ? 55 : 0), t, 0.09);
      this.engine.f.frequency.setTargetAtTime(340 + ratio * 280 + (boost ? 520 : 0), t, 0.1);
      this.engine.g.gain.setTargetAtTime(this.muted ? 0 : (0.045 + (boost ? 0.022 : 0)), t, 0.12);
    } catch (_) { /* noop */ }
  }

  stopEngine() {
    if (!this.engine || !this.ctx) { this.engine = null; return; }
    try {
      const { o1, o2, g } = this.engine;
      g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.07);
      setTimeout(() => { try { o1.stop(); o2.stop(); } catch (_) { /* noop */ } }, 380);
    } catch (_) { /* noop */ }
    this.engine = null;
  }

  // ---- 짧은 톤 도우미 ----
  _tone(freq, delay, dur, type = 'sine', peak = 0.14, slideTo = null) {
    if (this.muted) return;
    const c = this._ensure();
    if (!c) return;
    try {
      const t = c.currentTime + delay;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.04);
    } catch (_) { /* noop */ }
  }

  _noiseBurst(delay, dur, fromFreq, toFreq, peak = 0.1) {
    if (this.muted) return;
    const c = this._ensure();
    if (!c) return;
    try {
      if (!this._noise) {
        const len = Math.floor(c.sampleRate * 1.0);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this._noise = buf;
      }
      const t = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = this._noise;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.1;
      f.frequency.setValueAtTime(fromFreq, t);
      f.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.05);
    } catch (_) { /* noop */ }
  }

  // 별 딩동
  ding() {
    this._tone(880, 0, 0.16, 'sine', 0.18);
    this._tone(1175, 0.07, 0.18, 'sine', 0.16);
    this._tone(1568, 0.14, 0.3, 'sine', 0.15);
  }

  // 부스트 슝~
  boost() {
    this._noiseBurst(0, 0.55, 380, 2400, 0.11);
    this._tone(280, 0, 0.4, 'triangle', 0.12, 920);
  }

  // 점프 보잉
  jump() {
    this._tone(360, 0, 0.3, 'triangle', 0.13, 840);
    this._tone(620, 0.05, 0.22, 'sine', 0.08, 1180);
  }

  // 가드레일 쿵 (부드러운 둔탁)
  bump() {
    this._tone(120, 0, 0.16, 'sine', 0.11, 70);
  }

  // 경적 빵빵!
  horn() {
    for (const d of [0, 0.22]) {
      this._tone(392, d, 0.16, 'square', 0.075);
      this._tone(494, d, 0.16, 'square', 0.065);
      this._tone(392, d, 0.16, 'sawtooth', 0.03);
    }
  }

  // 결승선 팡파르
  fanfare() {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((n, i) => {
      this._tone(n, i * 0.11, 0.24, 'triangle', 0.13);
      this._tone(n / 2, i * 0.11, 0.24, 'sine', 0.07);
    });
    this._tone(1047, 0.74, 0.7, 'triangle', 0.14);
    this._tone(1319, 0.74, 0.7, 'sine', 0.1);
    this._tone(1568, 0.74, 0.7, 'sine', 0.09);
    this._noiseBurst(0.7, 0.5, 1200, 3000, 0.05);
  }

  dispose() {
    this.stopEngine();
    try { if (this.ctx) this.ctx.close(); } catch (_) { /* noop */ }
    this.ctx = null;
    this.master = null;
    this._noise = null;
  }
}
