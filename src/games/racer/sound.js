// 레이서 효과음 — Web Audio API 합성만 사용 (파일 용량 0, 완전 오프라인)
// v2.0.1: 경적 대폭 강화(자동차별 듀얼톤 빵~빵 / 삐뽀삐뽀 / 사이렌) · 리미터 · iOS/Android 오디오 잠금 해제(unlock)

const MASTER_GAIN = 1.0;      // 기본 마스터 게인 (리미터와 함께 균형)
const ENGINE_BASE = 0.03;     // 엔진 험은 살짝 낮춰 경적·별·부스트가 시원하게 들리도록
const ENGINE_BOOST = 0.018;

// 자동차별 경적 악보
//  - dual  : 일반 자동차 — 리얼하고 통통 튀는 듀얼톤 "빵~빵~!" (440Hz + 554Hz + 2배음 살짝)
//  - siren : 경찰차 — 신나는 "삐뽀삐뽀!" (720Hz ↔ 960Hz)
//  - wail  : 소방차 — 귀여운 "삐~이~뽀~!" 짧은 2박자 사이렌
const HORN_LIB = {
  dual: [
    { at: 0.00, dur: 0.22, voices: [
      { freq: 440, type: 'sawtooth', peak: 0.30 },
      { freq: 554.37, type: 'square', peak: 0.22 },
      { freq: 880, type: 'triangle', peak: 0.10 },
      { freq: 1108.73, type: 'sine', peak: 0.07 },
    ] },
    { at: 0.25, dur: 0.27, voices: [
      { freq: 440, type: 'sawtooth', peak: 0.32 },
      { freq: 554.37, type: 'square', peak: 0.24 },
      { freq: 880, type: 'triangle', peak: 0.11 },
      { freq: 1108.73, type: 'sine', peak: 0.07 },
    ] },
  ],
  siren: [
    { at: 0.00, dur: 0.14, voices: [{ freq: 720, type: 'square', peak: 0.26 }, { freq: 1440, type: 'sine', peak: 0.06 }] },
    { at: 0.17, dur: 0.14, voices: [{ freq: 960, type: 'square', peak: 0.26 }, { freq: 1920, type: 'sine', peak: 0.06 }] },
    { at: 0.34, dur: 0.14, voices: [{ freq: 720, type: 'square', peak: 0.26 }, { freq: 1440, type: 'sine', peak: 0.06 }] },
    { at: 0.51, dur: 0.18, voices: [{ freq: 960, type: 'square', peak: 0.28 }, { freq: 1920, type: 'sine', peak: 0.06 }] },
  ],
  wail: [
    { at: 0.00, dur: 0.34, voices: [
      { freq: 640, slideTo: 920, type: 'sawtooth', peak: 0.28 },
      { freq: 640, slideTo: 920, type: 'triangle', peak: 0.12 },
    ] },
    { at: 0.30, dur: 0.36, voices: [
      { freq: 920, slideTo: 620, type: 'sawtooth', peak: 0.28 },
      { freq: 920, slideTo: 620, type: 'triangle', peak: 0.12 },
    ] },
  ],
};

export function hornKindFor(carId) {
  if (carId === 'police') return 'siren';
  if (carId === 'fire') return 'wail';
  return 'dual';
}

export class RacerSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.limiter = null;
    this.muted = false;
    this.engine = null;
    this._noise = null;
    this._resumes = 0;
    this._wantAudio = false;
    this.lastHorn = null;
    this.hornPeak = 0;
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
      this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
      // 깨지지 않게 눌러 주는 컴프레서/리미터 (마스터 → 리미터 → 스피커)
      try {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 8;
        comp.attack.value = 0.003;
        comp.release.value = 0.22;
        this.limiter = comp;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
      } catch (_) {
        this.limiter = null;
        this.master.connect(this.ctx.destination);
      }
      try {
        this.ctx.onstatechange = () => {
          if (this.ctx && this._wantAudio && !this.muted && this.ctx.state !== 'running') {
            this._resumeSoft();
          }
        };
      } catch (_) { /* noop */ }
    }
    this._kick();
    return this.ctx;
  }

  _resumeSoft() {
    if (!this.ctx) return;
    try {
      if (this.ctx.state !== 'running' && typeof this.ctx.resume === 'function') {
        this._resumes++;
        const p = this.ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (_) { /* noop */ }
  }

  _kick() { this._resumeSoft(); }

  // 버튼 클릭/터치 같은 사용자 제스처에서 호출: iOS/Android 오디오 잠금을 확실히 해제
  unlock() {
    const c = this._ensure();
    if (!c) return false;
    this._wantAudio = true;
    try {
      // 1-sample 무음 버퍼 재생 → iOS Safari/웹뷰 오디오 세션 활성화
      const buf = c.createBuffer(1, 1, Math.max(22050, c.sampleRate || 22050));
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
      try { src.onended = () => { try { src.disconnect(); } catch (_) { /* noop */ } }; } catch (_) { /* noop */ }
    } catch (_) { /* noop */ }
    this._resumeSoft();
    return true;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx && this.master) {
      try { this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.04); } catch (_) { /* noop */ }
    }
    if (this.muted) this.stopEngine();
    else if (this.ctx) { this._wantAudio = true; this._kick(); }
  }

  // ---- 부드러운 엔진 험 (경적보다 살짝 작게) ----
  startEngine() {
    if (this.muted) return;
    const c = this._ensure();
    if (!c || this.engine) return;
    this._wantAudio = true;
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
      g.gain.setTargetAtTime(ENGINE_BASE, c.currentTime, 0.35);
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
      this.engine.g.gain.setTargetAtTime(this.muted ? 0 : (ENGINE_BASE + (boost ? ENGINE_BOOST : 0)), t, 0.12);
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
    this._tone(880, 0, 0.16, 'sine', 0.22);
    this._tone(1175, 0.07, 0.18, 'sine', 0.2);
    this._tone(1568, 0.14, 0.3, 'sine', 0.18);
  }

  // 부스트 슝~
  boost() {
    this._noiseBurst(0, 0.55, 380, 2400, 0.14);
    this._tone(280, 0, 0.4, 'triangle', 0.15, 920);
  }

  // 점프 보잉
  jump() {
    this._tone(360, 0, 0.3, 'triangle', 0.16, 840);
    this._tone(620, 0.05, 0.22, 'sine', 0.1, 1180);
  }

  // 가드레일 쿵 (부드러운 둔탁)
  bump() {
    this._tone(120, 0, 0.16, 'sine', 0.13, 70);
  }

  // 경적 톤 하나: 어택 → 서스테인 → 릴리즈 + 로우패스로 부드럽게
  _hornTone(freq, delay, dur, { type = 'sawtooth', peak = 0.3, slideTo = null, lowpass = 2400 } = {}) {
    const c = this._ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + delay;
      const o = c.createOscillator();
      const g = c.createGain();
      const f = c.createBiquadFilter();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur * 0.88);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(Math.min(6500, lowpass + freq * 0.9), t0);
      f.Q.value = 0.7;
      const attack = Math.min(0.02, dur * 0.2);
      const p = Math.max(0.001, peak);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(p, t0 + attack);                  // 어택
      g.gain.setValueAtTime(p, t0 + Math.max(attack + 0.01, dur * 0.55)); // 서스테인
      g.gain.setValueAtTime(p * 0.82, t0 + Math.max(attack + 0.02, dur * 0.66));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);           // 릴리즈
      o.connect(f);
      f.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + dur + 0.06);
    } catch (_) { /* noop */ }
  }

  // 경적 빵빵! (자동차별 소리: sports/dozer/bus/dino=듀얼톤, police=삐뽀삐뽀, fire=사이렌)
  horn(carId = 'sports') {
    const id = (typeof carId === 'string' && carId) ? carId : 'sports';
    const kind = hornKindFor(id);
    const toots = HORN_LIB[kind] || HORN_LIB.dual;
    let peak = 0;
    for (const t of toots) for (const v of t.voices) peak = Math.max(peak, v.peak || 0);
    if (this.muted) {
      this.lastHorn = { carId: id, kind, toots: toots.length, peak, muted: true, at: Date.now() };
      return this.lastHorn;
    }
    const c = this._ensure();
    if (!c) {
      this.lastHorn = { carId: id, kind, toots: toots.length, peak, error: 'no-audio', at: Date.now() };
      return this.lastHorn;
    }
    this._wantAudio = true;
    this.unlock();
    const lp = kind === 'wail' ? 2600 : 2400;
    for (const t of toots) {
      for (const v of t.voices) {
        this._hornTone(v.freq, t.at, t.dur, { type: v.type, peak: v.peak, slideTo: v.slideTo || null, lowpass: lp });
      }
    }
    this.hornPeak = Math.max(this.hornPeak || 0, peak);
    this.lastHorn = { carId: id, kind, toots: toots.length, peak, ctxState: c.state, at: Date.now() };
    return this.lastHorn;
  }

  // 결승선 팡파르
  fanfare() {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((n, i) => {
      this._tone(n, i * 0.11, 0.24, 'triangle', 0.17);
      this._tone(n / 2, i * 0.11, 0.24, 'sine', 0.09);
    });
    this._tone(1047, 0.74, 0.7, 'triangle', 0.18);
    this._tone(1319, 0.74, 0.7, 'sine', 0.13);
    this._tone(1568, 0.74, 0.7, 'sine', 0.12);
    this._noiseBurst(0.7, 0.5, 1200, 3000, 0.07);
  }

  // 테스트/디버그용 오디오 상태
  getInfo() {
    let state = 'none';
    try { state = this.ctx ? this.ctx.state : 'none'; } catch (_) { /* noop */ }
    return {
      hasCtx: !!this.ctx,
      state,
      masterGain: this.master ? this.master.gain.value : 0,
      hasLimiter: !!this.limiter,
      muted: this.muted,
      unlocked: state === 'running',
      resumes: this._resumes || 0,
      lastHorn: this.lastHorn,
      hornPeak: this.hornPeak || 0,
    };
  }

  dispose() {
    this.stopEngine();
    try { if (this.ctx) this.ctx.close(); } catch (_) { /* noop */ }
    this.ctx = null;
    this.master = null;
    this.limiter = null;
    this._noise = null;
    this._wantAudio = false;
  }
}
