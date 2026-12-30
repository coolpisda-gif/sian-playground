// v5.0 미니게임 공통 소리·음성 — 기존 MP3(assets/audio) 재사용 + speechSynthesis ko-KR 폴백 + 간단한 효과음(WebAudio)
// v5.1.0: 만 3세 친화 짧은 한국어 안내 MP3(assets/v51/voice/, 모노 32kbps) 추가.
//   - 자동재생 제한(play() 거부) · 파일 없음/오프라인(onerror) · speechSynthesis 없음 모두 조용히 안전 폴백(오류·콘솔 경고 없음).
const AUDIO_DIR = './assets/audio/';
const VOICE_DIR = './assets/v51/voice/';
// v5.2: 19개 미션 안내 음성 (미션 카드 탭 순간 1회 재생 · 🔊 다시 듣기 공용)
const MISSION_VOICE_DIR = './assets/v52/voice/';

let audioCtx = null;
let muted = false;
let currentVoice = null;
let currentAudio = null;
let lastSpeakAt = 0;
let lastVoiceInfo = null;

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

export function getLastVoiceInfo() { return lastVoiceInfo; }

// v5.1: 짧은 안내 MP3 재생 — 실패(자동재생 제한·오프라인·파일 없음)하면 조용히 TTS 폴백
// v5.2: dir 인자로 미션 음성 폴더(assets/v52/voice)도 같은 Audio 객체를 재사용해 재생합니다.
export function playVoiceKey(key, fallbackText = '', dir = VOICE_DIR) {
  if (muted || !key) return { spoken: false, source: muted ? 'muted' : 'none' };
  try {
    if (!currentAudio) {
      currentAudio = new Audio();
      currentAudio.preload = 'auto';
      currentAudio.setAttribute('playsinline', '');
    }
    const el = currentAudio;
    el.__vKey = key;
    el.onerror = () => {
      if (el.__vKey !== key) return;
      lastVoiceInfo = { key, source: 'fallback-error', spoken: false };
      if (fallbackText) { const r = speakSynth(fallbackText); lastVoiceInfo = Object.assign({ key, fallback: r }, lastVoiceInfo); }
    };
    el.src = dir + key + '.mp3';
    try { el.currentTime = 0; } catch (_) { /* noop */ }
    const res = { spoken: true, source: 'mp3', key };
    lastVoiceInfo = res;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { /* 재생 시작 */ }).catch(() => {
        if (el.__vKey !== key) return;
        // 자동재생 제한 등 → 부드러운 TTS 폴백 (텍스트 없으면 조용히 넘어감)
        lastVoiceInfo = { key, source: 'fallback-blocked', spoken: false };
        if (fallbackText) { const r = speakSynth(fallbackText); lastVoiceInfo = Object.assign({ key, fallback: r }, lastVoiceInfo); }
      });
    }
    return res;
  } catch (err) {
    lastVoiceInfo = { key, source: 'fallback-throw', spoken: false };
    if (fallbackText) { const r = speakSynth(fallbackText); return Object.assign({ key, fallback: r }, lastVoiceInfo); }
    return lastVoiceInfo;
  }
}

// v5.2: 미션 안내 음성(assets/v52/voice/mission_<ID>.mp3) 재생.
//   - 미션 카드를 탭하는 순간(사용자 제스처 안) 호출 → Android 자동재생 차단을 우회합니다.
//   - 같은 Audio 객체를 재사용하고, 재생 거부/파일 없음/TTS 없음 모두 예외 없이 안전하게 무시합니다.
export function playMissionVoice(id, fallbackText = '') {
  if (muted || !id) return { spoken: false, source: muted ? 'muted' : 'none' };
  stopVoice();
  lastSpeakAt = Date.now();
  return playVoiceKey('mission_' + id, fallbackText, MISSION_VOICE_DIR);
}

// 음성 안내: voiceKey(새 짧은 안내 MP3) → mp3Key(기존 MP3) → ko-KR TTS 순서로 시도.
// 화면 자막은 호출한 쪽(hub)이 함께 표시합니다.
export function sayVoice(text, opts = {}) {
  if (muted) return { spoken: false, source: 'muted' };
  const now = Date.now();
  if (!opts.force && now - lastSpeakAt < 180) return { spoken: false, source: 'throttle' };
  lastSpeakAt = now;
  stopVoice();
  if (opts.voiceKey) return playVoiceKey(opts.voiceKey, text || '', opts.dir || VOICE_DIR);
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
