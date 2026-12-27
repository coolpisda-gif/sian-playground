// 오디오: 사전 녹음된 한국어 MP3 재생(오프라인 내장) + 짧은 효과음(WebAudio 합성)

const audioEl = new Audio();
audioEl.preload = 'auto';
audioEl.setAttribute('playsinline', '');
let currentKey = null;
let ctx = null;

export function audioSrc(key) {
  return './assets/audio/' + key + '.mp3';
}

export function play(key) {
  try {
    const src = audioSrc(key);
    currentKey = key;
    if (!audioEl.src.endsWith(src.slice(1)) && audioEl.src !== src) {
      audioEl.src = src;
    }
    audioEl.pause();
    try { audioEl.currentTime = 0; } catch (_) { /* noop */ }
    const p = audioEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => console.warn('[audio] 재생이 막혔어요:', key, err && err.message));
    }
    return true;
  } catch (err) {
    console.warn('[audio] 재생 실패:', key, err && err.message);
    return false;
  }
}

export function stop() {
  try {
    audioEl.pause();
    audioEl.currentTime = 0;
  } catch (_) { /* noop */ }
  currentKey = null;
}

export function onEnded(cb) {
  const handler = () => cb();
  audioEl.addEventListener('ended', handler);
  return () => audioEl.removeEventListener('ended', handler);
}

export const element = audioEl;
export function current() {
  return currentKey;
}

// ---- WebAudio 짧은 효과음 ----
function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (_) {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, start, dur, type, gainPeak) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime + start);
    g.gain.setValueAtTime(0.0001, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(gainPeak || 0.12, c.currentTime + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(c.currentTime + start);
    o.stop(c.currentTime + start + dur + 0.03);
  } catch (_) { /* noop */ }
}

// 물감 통 톡톡: 짧게 올라가는 방울 소리
export function playPop() {
  const c = ensureCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    const t = c.currentTime;
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(760, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + 0.2);
  } catch (_) { /* noop */ }
}

// 별을 받았을 때 짧은 반짝 차임
export function playChime() {
  tone(784, 0, 0.18, 'sine', 0.1);
  tone(988, 0.09, 0.2, 'sine', 0.1);
  tone(1319, 0.18, 0.32, 'sine', 0.1);
}

// 도구 선택 등 아주 작은 클릭음
export function playTick() {
  tone(660, 0, 0.06, 'triangle', 0.05);
}
