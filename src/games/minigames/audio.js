// v5.0 미니게임 공통 소리·음성 — 기존 MP3(assets/audio) 재사용 + speechSynthesis ko-KR 폴백 + 간단한 효과음(WebAudio)
const AUDIO_DIR = './assets/audio/';

let audioCtx = null;
let muted = false;
let currentVoice = null;
let currentAudio = null;
let lastSpeakAt = 0;

export function setMinigameMuted(m) { muted = !!m; if (muted) { stopVoice(); } }
export function isMinigameMuted() { return muted; }

export function unlockMinigameAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  } catch (_) { /* noop */ }
  try {
    if (window.speechSynthesis && window.speechSynthesis.paused) window.speechSynthesis.resume();
  } catch (_) { /* noop */ }
}

export function stopVoice() {
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) { /* noop */ }
  try { if (currentAudio) { currentAudio.pause(); currentAudio.currentTime = 0; } } catch (_) { /* noop */ }
  currentVoice = null;
}

function speakSynth(text) {
  try {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return { spoken: false, source: 'none' };
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR';
    u.rate = 0.95;
    u.pitch = 1.18;
    u.volume = 1.0;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      const ko = voices.find((v) => (v.lang || '').toLowerCase().startsWith('ko'));
      if (ko) u.voice = ko;
    } catch (_) { /* noop */ }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    currentVoice = u;
    return { spoken: true, source: 'speechSynthesis' };
  } catch (err) {
    return { spoken: false, source: 'error', error: String(err && err.message ? err.message : err) };
  }
}

// 음성 안내: mp3Key 가 있으면 기존 MP3 재생, 없으면 ko-KR TTS. 화면 자막은 호출한 쪽(hub)이 함께 표시합니다.
export function sayVoice(text, opts = {}) {
  if (muted) return { spoken: false, source: 'muted' };
  const now = Date.now();
  if (!opts.force && now - lastSpeakAt < 180) return { spoken: false, source: 'throttle' };
  lastSpeakAt = now;
  stopVoice();
  if (opts.mp3Key) {
    try {
      if (!currentAudio) { currentAudio = new Audio(); currentAudio.preload = 'auto'; currentAudio.setAttribute('playsinline', ''); }
      currentAudio.src = AUDIO_DIR + opts.mp3Key + '.mp3';
      try { currentAudio.currentTime = 0; } catch (_) { /* noop */ }
      const p = currentAudio.play();
      if (p && p.catch) p.catch(() => { /* 자동재생 제한 → TTS 폴백 */ if (text) speakSynth(text); });
      return { spoken: true, source: 'mp3', key: opts.mp3Key };
    } catch (_) { /* TTS 폴백 */ }
  }
  if (!text) return { spoken: false, source: 'none' };
  return speakSynth(text);
}

export function playCelebrateMp3() {
  if (muted) return false;
  try {
    const a = new Audio(AUDIO_DIR + 'celebrate.mp3');
    a.preload = 'auto';
    a.volume = 0.9;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    return true;
  } catch (_) { return false; }
}

// ----- 간단 효과음 (WebAudio) -----
function tone(freq, dur = 0.12, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
  if (muted || !audioCtx) return;
  try {
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  } catch (_) { /* noop */ }
}

export function sfx(name) {
  if (muted) return;
  unlockMinigameAudio();
  if (!audioCtx) return;
  switch (name) {
    case 'tap': tone(620, 0.07, 'triangle', 0.1); break;
    case 'pop': tone(520, 0.1, 'sine', 0.12, 0, 900); break;
    case 'ding': tone(1046, 0.14, 'sine', 0.14); tone(1318, 0.2, 'sine', 0.12, 0.09); break;
    case 'sparkle': tone(1318, 0.1, 'sine', 0.1); tone(1568, 0.1, 'sine', 0.1, 0.07); tone(2093, 0.16, 'sine', 0.1, 0.14); break;
    case 'thud': tone(150, 0.16, 'sine', 0.22, 0, 70); break;
    case 'splash': tone(700, 0.22, 'sawtooth', 0.05, 0, 180); tone(500, 0.18, 'sine', 0.08, 0.03, 120); break;
    case 'whoosh': tone(260, 0.28, 'triangle', 0.08, 0, 780); break;
    case 'vroom': tone(160, 0.3, 'sawtooth', 0.07, 0, 300); break;
    case 'happy': tone(660, 0.1, 'triangle', 0.12); tone(880, 0.1, 'triangle', 0.12, 0.1); tone(1100, 0.18, 'triangle', 0.12, 0.2); break;
    case 'boing': tone(300, 0.16, 'sine', 0.12, 0, 640); tone(640, 0.14, 'sine', 0.1, 0.14, 420); break;
    case 'oops': tone(420, 0.12, 'triangle', 0.09); tone(330, 0.16, 'triangle', 0.09, 0.11); break;
    case 'tada': tone(523, 0.14, 'triangle', 0.13); tone(659, 0.14, 'triangle', 0.13, 0.12); tone(784, 0.14, 'triangle', 0.13, 0.24); tone(1046, 0.34, 'triangle', 0.15, 0.36); break;
    default: tone(540, 0.08, 'triangle', 0.08);
  }
}
