// v6.3 — 19개 미션 원터치 단순화 (#/adventure-v6-island 전용 · hub 옵션 oneTouch=true 일 때만 사용)
// 기존 v5.0 미션 파일(rescue.js/build.js/versus.js/explore.js)은 본 경로(v5.2) 보호를 위해 그대로 두고,
// 이 파일은 "큰 그림 + 2~4글자 핵심 버튼 1개 → 1회 탭 자동 연출 → 짧은 완료 음성 → 실패/대기 없음" 구조만 담당합니다.
// (명세: build/v6_island/chatgpt_19_onetouch_spec.md · A-1~D-5)
import { MissionBase, DW, DH } from '../base.js';
import { sfx } from '../audio.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 2;
const easeInOut = (t) => { const x = clamp(t, 0, 1); return x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2; };
const easeBack = (t) => { const x = clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * ((x - 1) ** 3) + c * ((x - 1) ** 2); };
// p 를 [a,b] 구간의 0..1 로
const seg = (p, a, b) => clamp((p - a) / Math.max(1e-6, b - a), 0, 1);

export const OT_VOICE_DIR = './assets/v53/voice/';

// ------------------------------------------------------------
// 완료 음성 문구 (명세 표 A-1~D-5 · assets/v53/voice/ot_<ID>.mp3 와 1:1)
// ------------------------------------------------------------
export const OT_SPECS = {
  'A-1': { label: '구해줘', emoji: '🪝', voice: '아기 공룡을 구했어요!', dur: 2.9, sfx: 'vroom', draw: drawA1 },
  'A-2': { label: '찾아줘', emoji: '🔍', voice: '아기 공룡을 찾았어요!', dur: 2.7, sfx: 'pop', draw: drawA2 },
  'A-3': { label: '불꺼줘', emoji: '💦', voice: '불이 꺼졌어요!', dur: 2.7, sfx: 'splash', draw: drawA3 },
  'A-4': { label: '치료해', emoji: '🩺', voice: '이제 건강해졌어요!', dur: 2.9, sfx: 'pop', draw: drawA4 },
  'A-5': { label: '고쳐줘', emoji: '🔧', voice: '자동차가 고쳐졌어요!', dur: 2.9, sfx: 'vroom', draw: drawA5 },
  'B-1': { label: '놓아줘', emoji: '⛏️', voice: '기초 공사가 끝났어요!', dur: 2.9, sfx: 'thud', draw: drawB1 },
  'B-2': { label: '옮겨줘', emoji: '🪨', voice: '흙을 모두 옮겼어요!', dur: 3.5, sfx: 'vroom', draw: drawB2 },
  'B-3': { label: '지어줘', emoji: '🏠', voice: '공룡 집이 완성됐어요!', dur: 3.1, sfx: 'ding', draw: drawB3, built: 'house' },
  'B-4': { label: '만들어', emoji: '🌉', voice: '다리가 생겼어요!', dur: 3.3, sfx: 'ding', draw: drawB4, built: 'bridge' },
  'B-5': { label: '꾸며줘', emoji: '🎠', voice: '광장이 예뻐졌어요!', dur: 2.9, sfx: 'sparkle', draw: drawB5,
    decor: [{ pad: 0, kind: 'tree' }, { pad: 1, kind: 'flowers' }, { pad: 2, kind: 'lamp' }, { pad: 3, kind: 'playground' }] },
  'C-1': { label: '달려봐', emoji: '🏁', voice: '와, 결승선에 도착했어요!', dur: 3.1, sfx: 'vroom', draw: drawC1 },
  'C-2': { label: '밀어봐', emoji: '💪', voice: '큰 바위를 옮겼어요!', dur: 2.7, sfx: 'thud', draw: drawC2 },
  'C-3': { label: '키재자', emoji: '📏', voice: '우와, 키가 쑥 컸어요!', dur: 2.9, sfx: 'ding', draw: drawC3 },
  'C-4': { label: '날아봐', emoji: '🪽', voice: '별을 모두 모았어요!', dur: 3.3, sfx: 'whoosh', draw: drawC4 },
  'D-1': { label: '따라가', emoji: '👣', voice: '발자국을 찾았어요!', dur: 2.9, sfx: 'pop', draw: drawD1, encyclopedia: ['stego'] },
  'D-2': { label: '발굴해', emoji: '⛏️', voice: '티라노 화석을 찾았어요!', dur: 2.9, sfx: 'ding', draw: drawD2, encyclopedia: ['trex'] },
  'D-3': { label: '맞춰줘', emoji: '🧩', voice: '공룡 뼈를 맞췄어요!', dur: 2.9, sfx: 'ding', draw: drawD3, encyclopedia: ['trike'] },
  'D-4': { label: '밥줘', emoji: '🌿', voice: '공룡들이 배불러요!', dur: 3.3, sfx: 'pop', draw: drawD4 },
  'D-5': { label: '살펴봐', emoji: '🔭', voice: '공룡을 자세히 봤어요!', dur: 3.1, sfx: 'pop', draw: drawD5, encyclopedia: ['para'] },
};

// ------------------------------------------------------------
// 공통 그림 도우미
// ------------------------------------------------------------
function skyScene(ctx, horizon, top = '#8fd0ff', mid = '#c8e9ff', bottom = '#ffeecd', g0 = '#9be07a', g1 = '#6fc35a') {
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 20);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, DW, horizon + 10);
  const gg = ctx.createLinearGradient(0, horizon, 0, DH);
  gg.addColorStop(0, g0); gg.addColorStop(1, g1);
  ctx.fillStyle = gg; ctx.fillRect(0, horizon, DW, DH - horizon);
  // 잔디 점묘
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const x = (i * 149.3) % DW, y = horizon + 16 + ((i * 71.7) % (DH - horizon - 20));
    ctx.fillStyle = i % 2 ? 'rgba(255,255,190,0.22)' : 'rgba(40,110,45,0.16)';
    ctx.beginPath(); ctx.ellipse(x, y, 5 + (i % 4) * 2, 2.4 + (i % 3), 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function sun(ctx, x, y, r = 58) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.7);
  g.addColorStop(0, 'rgba(255,246,190,0.95)'); g.addColorStop(0.45, 'rgba(255,232,140,0.55)'); g.addColorStop(1, 'rgba(255,232,140,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.restore();
}

function hill(ctx, cx, baseY, w, h, c0, c1) {
  ctx.save();
  const g = ctx.createLinearGradient(0, baseY - h, 0, baseY + 20);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, baseY + 10, w, h, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function sparkle(ctx, x, y, r, color = '#ffe066', rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rr = i % 2 ? r * 0.32 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

function ringFx(ctx, x, y, r, color = 'rgba(255,255,255,0.85)', lw = 6) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.restore();
}

function heartShape(ctx, x, y, s, color = '#ff7fa8') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 30, s / 30);
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-22, -6, -12, -22, 0, -9); ctx.bezierCurveTo(12, -22, 22, -6, 0, 10); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

function bow(ctx, x, y, s, col = '#ff7fa8') {   // 리본/하트 파티클 대체 — 작은 반짝 하트
  heartShape(ctx, x, y, s, col);
}

function cloudSmoke(ctx, x, y, s, alpha = 0.6) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#e9edf0';
  for (const [dx, dy, r] of [[0, 0, 0.5], [0.5, -0.15, 0.4], [-0.45, -0.1, 0.36], [0.15, -0.45, 0.34]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function flame(ctx, x, y, s, k = 1) {  // k: 0..1 크기 (꺼질수록 작아짐)
  if (k <= 0.02) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 60 * k, s / 60 * k);
  const g = ctx.createRadialGradient(0, -10, 4, 0, -20, 60);
  g.addColorStop(0, 'rgba(255,240,150,0.95)'); g.addColorStop(0.6, 'rgba(255,170,50,0.9)'); g.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -20, 60, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-30, 0, -24, -34, 0, -62); ctx.bezierCurveTo(24, -34, 30, 0, 0, 10); ctx.fill();
  ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-17, 0, -13, -22, 0, -42); ctx.bezierCurveTo(13, -22, 17, 0, 0, 8); ctx.fill();
  ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-8, 0, -6, -14, 0, -24); ctx.bezierCurveTo(6, -14, 8, 0, 0, 6); ctx.fill();
  ctx.restore();
}

function dustPuff(ctx, x, y, s = 30, alpha = 0.5, col = 'rgba(214,184,130,') {
  ctx.save();
  ctx.fillStyle = col + alpha + ')';
  for (const [dx, dy, r] of [[0, 0, 0.5], [0.45, -0.1, 0.34], [-0.42, -0.05, 0.3]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function droplets(ctx, x, y, n, spread, t, color = '#8fd8ff') {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.1 - (i / Math.max(1, n - 1)) * Math.PI * 0.8;
    const rr = spread * (0.55 + 0.45 * ((i * 37) % 10) / 10);
    ctx.fillStyle = i % 2 ? color : '#dff4ff';
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr + Math.sin(t * 5 + i) * 4, 7, 10, a, 0, TAU); ctx.fill();
  }
}

function rainbow(ctx, cx, cy, r, alpha = 0.9) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineWidth = 16; ctx.lineCap = 'round';
  const cols = ['#ff6b6b', '#ffb23e', '#ffe066', '#7ee08a', '#6fd0ff', '#8a8cff'];
  cols.forEach((c, i) => {
    ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(cx, cy, r - i * 16, Math.PI, TAU); ctx.stroke();
  });
  ctx.restore();
}

function footprint(ctx, x, y, rot, s, glow = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (glow > 0) {
    ctx.globalAlpha = 0.35 * glow; ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.5, s * 1.1, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = `rgba(92,62,30,${0.55 + 0.35 * glow})`;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.56, 0, 0, TAU); ctx.fill();
  for (const [dx, dy, rr] of [[-0.44, -0.66, 0.24], [0, -0.82, 0.26], [0.44, -0.66, 0.24]]) {
    ctx.beginPath(); ctx.ellipse(dx * s, dy * s, rr * s, rr * s * 1.15, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function bone(ctx, x, y, rot, s, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 3;
  const w = s, h = s * 0.24;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, h / 2) : ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fill(); ctx.stroke();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * w / 2, sy * h * 0.62, h * 0.52, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------
// 원터치 미션 공통 실행기
// ------------------------------------------------------------
export class OneTouchMission extends MissionBase {
  constructor(cfg) {
    super(cfg);
    this.spec = OT_SPECS[cfg.id];
    this.phase = 'ready';        // 'ready' → 'run' → 'done'
    this.seqT = 0;
    this.taps = 0;
    this.ended = false;
    this.setButtons(this.mkButtons());
  }

  mkButtons() {
    const s = this.spec;
    return [{ act: 'go', label: s.label, emoji: s.emoji, tone: 'orange', big: true, disabled: this.phase === 'run' }];
  }

  getHintAct() { return (this.phase === 'ready' && !this.done) ? 'go' : null; }

  reset() {
    this.phase = 'ready';
    this.seqT = 0;
    this.taps = 0;
    this.ended = false;
    this.done = false;
    this.setButtons(this.mkButtons());
  }

  onAction(act) {
    if (act !== 'go') return;
    this.taps++;
    if (this.phase !== 'ready' || this.done) return;   // 연타·중복 입력 무시 (한 번의 실행만)
    this.phase = 'run';
    this.seqT = 0;
    this.setButtons(this.mkButtons());
    try { sfx(this.spec.sfx || 'pop'); } catch (_) { /* noop */ }
    this.hub.onEvent && this.hub.onEvent('onetouchStart', { id: this.id });
  }

  update(dt) {
    if (this.phase !== 'run') return;
    const prev = this.seqT;
    this.seqT += dt;
    const p0 = prev / this.spec.dur, p1 = Math.min(1, this.seqT / this.spec.dur);
    this._beats(p0, p1);
    if (this.seqT >= this.spec.dur) this._finish();
  }

  // 연출 중간중간 짧은 효과 (첫 프레임에 한 번만)
  _beats(p0, p1) {
    const id = this.id;
    const once = (k, at, fn) => { if (p0 < at && p1 >= at) { try { fn(); } catch (_) { /* noop */ } } void k; };
    if (id === 'A-1') { once(1, 0.30, () => sfx('ding')); once(2, 0.86, () => { this.heartBurst(960, 430, 10); sfx('happy'); }); }
    if (id === 'A-2') { once(1, 0.52, () => sfx('ding')); once(2, 0.88, () => { this.heartBurst(320, 460, 10); sfx('happy'); }); }
    if (id === 'A-3') { for (let i = 0; i < 4; i++) once(i, 0.12 + i * 0.2 + 0.12, () => { sfx('splash'); this.dustPuff(560 + i * 190, 470, 26, 0.5, 'rgba(210,225,235,'); }); }
    if (id === 'A-4') { once(1, 0.62, () => sfx('ding')); once(2, 0.9, () => { this.heartBurst(880, 420, 10); sfx('happy'); }); }
    if (id === 'A-5') { once(1, 0.4, () => sfx('thud')); once(2, 0.82, () => { sfx('sparkle'); this.sparkBurst(790, 420, 14, '#ffe066', 150); }); }
    if (id === 'B-1') { for (let i = 0; i < 4; i++) once(i, 0.2 + i * 0.19, () => { sfx('thud'); this.sparkBurst(390 + i * 170, 520, 8, '#ffe066', 110); }); }
    if (id === 'B-2') { once(1, 0.30, () => sfx('whoosh')); once(2, 0.78, () => sfx('whoosh')); once(3, 0.9, () => sfx('ding')); }
    if (id === 'B-3') { once(1, 0.26, () => sfx('thud')); once(2, 0.5, () => sfx('thud')); once(3, 0.72, () => { sfx('sparkle'); this.heartBurst(700, 430, 12); }); }
    if (id === 'B-4') { once(1, 0.3, () => sfx('thud')); once(2, 0.56, () => sfx('thud')); once(3, 0.86, () => sfx('ding')); }
    if (id === 'B-5') { [0.16, 0.36, 0.56, 0.76].forEach((at, i) => once(i, at, () => { sfx('pop'); this.sparkBurst(350 + i * 190, 480, 10, '#ffe066', 120); })); }
    if (id === 'C-1') { once(1, 0.3, () => sfx('vroom')); once(2, 0.86, () => { sfx('tada'); this.confettiBurst(640, 220, 80); }); }
    if (id === 'C-2') { once(1, 0.5, () => sfx('thud')); once(2, 0.86, () => { sfx('tada'); this.sparkBurst(1020, 420, 16, '#ffe066', 160); }); }
    if (id === 'C-3') { once(1, 0.82, () => { sfx('sparkle'); this.sparkBurst(640, 250, 16, '#ffe066', 160); }); }
    if (id === 'C-4') { for (let i = 0; i < 5; i++) once(i, 0.14 + i * 0.13, () => { sfx('sparkle'); this.sparkBurst(300 + i * 150, 300 - Math.sin((i / 4) * Math.PI) * 120, 10, '#ffe066', 120); }); }
    if (id === 'D-1') { [0.14, 0.26, 0.38, 0.5].forEach((at, i) => once(i, at, () => sfx('pop'))); once(5, 0.86, () => sfx('happy')); }
    if (id === 'D-2') { once(1, 0.5, () => sfx('whoosh')); once(2, 0.84, () => { sfx('sparkle'); this.sparkBurst(640, 330, 16, '#ffe066', 160); }); }
    if (id === 'D-3') { once(1, 0.55, () => sfx('thud')); once(2, 0.86, () => { sfx('happy'); this.heartBurst(640, 380, 12); }); }
    if (id === 'D-4') { for (let i = 0; i < 7; i++) once(i, 0.1 + i * 0.115, () => sfx('pop')); }
    if (id === 'D-5') { once(1, 0.86, () => { sfx('happy'); this.heartBurst(650, 420, 10); }); }
  }

  _finish() {
    if (this.ended) return;
    this.ended = true;
    this.phase = 'done';
    const s = this.spec;
    try {
      if (s.built && this.hub && this.hub.setBuilt) this.hub.setBuilt(s.built, true);
      if (s.decor && this.hub && this.hub.setDecor) this.hub.setDecor(s.decor);
    } catch (err) { console.warn('[onetouch] 보상 반영 실패', err && err.message); }
    this.confettiBurst(360, 220, 70);
    this.confettiBurst(920, 220, 70);
    this.sparkBurst(640, 250, 22, '#ffe066', 190);
    const opts = { voiceKey: 'ot_' + this.id, voiceDir: OT_VOICE_DIR, dedupe: true };
    if (s.encyclopedia) opts.encyclopedia = s.encyclopedia;
    this.complete(s.voice, opts);
  }

  getProgress() {
    if (this.phase === 'ready') return 0;
    if (this.phase === 'done') return 1;
    return clamp(this.seqT / this.spec.dur, 0, 1);
  }
  getProgressLabel() { return Math.round(this.getProgress() * 100) + '%'; }

  getState() {
    return {
      id: this.id, oneTouch: true, phase: this.phase, seqT: +this.seqT.toFixed(2), dur: this.spec.dur,
      progress: +this.getProgress().toFixed(2), done: this.done, taps: this.taps, locked: this.phase === 'run',
      label: this.spec.label, emoji: this.spec.emoji, voice: this.spec.voice,
    };
  }

  // 완료 순간 큰 완료 그림 (별 + 빛무리) — 허브 완료 카드가 뜨기 전 0.7초 동안 캔버스에 큼직하게
  _doneOverlay(ctx) {
    const k = clamp((this.t - this.doneAt) / 0.35, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.9 * k;
    const g = ctx.createRadialGradient(640, 300, 20, 640, 300, 380);
    g.addColorStop(0, 'rgba(255,246,180,0.5)'); g.addColorStop(1, 'rgba(255,246,180,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(640, 300, 380, 0, TAU); ctx.fill();
    this.drawStar(ctx, 640, 190, 74 * easeBack(k), '#ffd23c', '#e09a00');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + this.t * 0.6;
      sparkle(ctx, 640 + Math.cos(a) * 240, 300 + Math.sin(a) * 160, 16 + 6 * Math.sin(this.t * 5 + i), '#fff2a8', a);
    }
    ctx.restore();
  }

  draw(ctx) {
    const p = this.phase === 'ready' ? 0 : this.phase === 'done' ? 1 : clamp(this.seqT / this.spec.dur, 0, 1);
    this.spec.draw(this, ctx, p, this.t);
    if (this.done) this._doneOverlay(ctx);
  }
}

// ============================================================
// A. 공룡 구조대 (5)
// ============================================================
function drawA1(m, ctx, p, t) {
  skyScene(ctx, 430, '#8fd0ff', '#c8e9ff', '#ffeecd', '#a4e483', '#76c95f');
  sun(ctx, 1100, 110, 52);
  hill(ctx, 1080, 560, 300, 150, '#a8e88a', '#7fd06a');
  // 안전 구역 깃발
  ctx.save(); ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(1130, 470); ctx.lineTo(1130, 350); ctx.stroke();
  ctx.fillStyle = '#ff7b6b'; ctx.beginPath(); ctx.moveTo(1130, 352); ctx.lineTo(1200, 372); ctx.lineTo(1130, 396); ctx.closePath(); ctx.fill(); ctx.restore();
  // 진흙 늪
  ctx.save(); ctx.fillStyle = '#6f4c2a'; ctx.beginPath(); ctx.ellipse(430, 600, 210, 74, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a6238'; ctx.beginPath(); ctx.ellipse(430, 590, 170, 52, 0, 0, TAU); ctx.fill(); ctx.restore();

  const arrive = easeOut(seg(p, 0, 0.3));
  const hookOn = seg(p, 0.3, 0.45);
  const pull = easeInOut(seg(p, 0.45, 0.85));
  const meet = seg(p, 0.85, 1);
  // 부모 트리케라톱스 (오른쪽)
  const trikeY = 560 + Math.sin(t * 2 + 1) * 3;
  m.drawImgBottom(ctx, 'isl_glb_trike_0', 1020, trikeY, 260, { flip: true, scaleY: 1 + (meet > 0.2 ? Math.abs(Math.sin(t * 8)) * 0.05 : 0) });
  // 아기 공룡 (진흙 속 → 끌려 나와 → 만남)
  const babyX = lerp(430, 940, pull);
  const babyY = lerp(560, 548, pull) - Math.sin(pull * Math.PI) * 26;
  if (arrive < 1) dustPuff(ctx, 250 - arrive * 60, 600, 34, 0.4);
  m.drawImgBottom(ctx, 'mg_baby_dino', babyX, babyY, 150, { scaleY: 1 + Math.sin(t * 4) * 0.03 });
  // 견인차 + 고리 로프
  const truckX = lerp(200, 340, arrive) + pull * 560;
  const truckBob = Math.sin(t * 10) * (arrive < 1 || (p > 0.45 && p < 0.85) ? 2 : 0);
  if (hookOn > 0 && pull < 1) {
    ctx.save(); ctx.strokeStyle = '#8a8f99'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(truckX + 90, 520 + truckBob); ctx.quadraticCurveTo((truckX + 90 + babyX) / 2, 545 + Math.sin(t * 6) * 6, babyX - 10, babyY - 78); ctx.stroke();
    ctx.restore();
    ringFx(ctx, babyX - 10, babyY - 78, 16, '#ffd23c', 5);
  }
  m.drawVehicleAt(ctx, truckX, 600 + truckBob, 150);
  // 만남 하트
  if (meet > 0) {
    for (let i = 0; i < 5; i++) bow(ctx, 980 + Math.sin(i * 1.7 + t * 2) * 60, 420 - meet * 80 - i * 20, 26 + (i % 3) * 6, i % 2 ? '#ff8fb4' : '#ffb3d1');
  }
  if (p >= 1) { sparkle(ctx, 430, 560, 22, '#ffe066', t); }
}

function drawA2(m, ctx, p, t) {
  skyScene(ctx, 380, '#8fd0ff', '#d4f0ff', '#fff2d8', '#7fc36a', '#4f9f4a');
  // 숲 배경 나무
  m.drawImgBottom(ctx, 'isl_tree_green', 110, 470, 300, {}); m.drawImgBottom(ctx, 'isl_tree_sakura', 1170, 470, 300, {});
  m.drawImgBottom(ctx, 'isl_tree_green', 250, 400, 230, {});
  const bushes = [[360, 560], [720, 560], [1040, 560]];
  const lookAt = [0.06, 0.24, 0.42]; // 풀숲 3곳 차례로 반짝
  // 부모 트리케라 (왼쪽)
  m.drawImgBottom(ctx, 'isl_glb_trike_0', 230, 600, 250, {});
  // 풀숲 3곳
  const found = 0.5;  // 가운데 풀숲에서 발견
  const walk = easeInOut(seg(p, found + 0.08, 0.92));
  const babyX = lerp(720, 350, walk);
  const babyY = 580 - Math.sin(walk * Math.PI) * 24;
  for (let i = 0; i < 3; i++) {
    const glow = seg(p, lookAt[i], lookAt[i] + 0.14) * (1 - seg(p, lookAt[i] + 0.28, lookAt[i] + 0.4) * 0.5);
    if (i === 1 && p > found) {
      // 두 번째 풀숲은 아기가 나오며 비켜섬
      const out = easeOut(seg(p, found, found + 0.2));
      m.drawImgBottom(ctx, 'isl_bush', bushes[i][0] + out * 70, bushes[i][1] + out * 14, 190 - out * 40, { alpha: 1 - out * 0.25 });
    } else {
      m.drawImgBottom(ctx, 'isl_bush', bushes[i][0], bushes[i][1], 190 + Math.sin(t * 2 + i) * 3, {});
    }
    if (glow > 0.02) {
      for (let k = 0; k < 3; k++) sparkle(ctx, bushes[i][0] + Math.sin(t * 4 + k * 2) * 70, bushes[i][1] - 130 - k * 26, (12 + 8 * glow) * (0.8 + 0.2 * Math.sin(t * 7 + k)), '#ffe066', t + k);
    }
  }
  if (p > found) m.drawImgBottom(ctx, 'mg_baby_dino', babyX, babyY + 20, 150, { flip: walk > 0.5, scaleY: 1 + Math.sin(t * 5) * 0.03 });
  // 탐험차 (구경)
  m.drawVehicleAt(ctx, 540, 640, 130, { bob: false });
  if (walk >= 0.6) for (let i = 0; i < 4; i++) bow(ctx, 290 + Math.sin(t * 2 + i) * 40, 470 - (walk - 0.6) * 160 - i * 22, 24 + (i % 2) * 8);
}

function drawA3(m, ctx, p, t) {
  skyScene(ctx, 420, '#9fd6ff', '#d8efff', '#fff0d0', '#95d878', '#66b657');
  // 숲속 마을 집 2채
  m.drawImgBottom(ctx, 'isl_bldg_garage', 130, 560, 260, {});
  m.drawImgBottom(ctx, 'v51_house_orange', 1180, 560, 250, { flip: true });
  const spots = [[560, 520], [760, 470], [960, 510], [1130, 560]];
  const truckX = 250;
  // 불꽃 4곳: 각자 자기 차례(i*0.2~+0.2)에 꺼짐
  let active = 0;
  for (let i = 0; i < 4; i++) {
    const k = 1 - easeOut(seg(p, 0.14 + i * 0.2, 0.14 + i * 0.2 + 0.16));
    const [fx, fy] = spots[i];
    flame(ctx, fx, fy, 120 + Math.sin(t * 12 + i) * 6, k);
    if (p > 0.14 + i * 0.2 && p < 0.14 + i * 0.2 + 0.3) {
      cloudSmoke(ctx, fx + Math.sin(t * 3 + i) * 10, fy - 60, 46, 0.55 * (1 - seg(p, 0.14 + i * 0.2 + 0.14, 0.14 + i * 0.2 + 0.3)));
      if (p > 0.14 + i * 0.2 + 0.1) droplets(ctx, fx, fy - 40, 7, 62, t);
    }
    if (p <= 0.14 + i * 0.2 + 0.1) active = i;
  }
  // 소방차 + 물대포
  const [tx, ty] = spots[active];
  const nozzleX = truckX + 104, nozzleY = 505;
  const ang = Math.atan2(ty - 70 - nozzleY, tx - nozzleX);
  ctx.save(); ctx.translate(nozzleX, nozzleY); ctx.rotate(ang * 0.7);
  ctx.fillStyle = '#b8c4d0'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, -13, 86, 26, 13) : ctx.rect(0, -13, 86, 26); ctx.fill();
  ctx.fillStyle = '#6f8094'; ctx.beginPath(); ctx.arc(82, 0, 16, 0, TAU); ctx.fill(); ctx.restore();
  if (p < 0.95) {
    // 물줄기 (활 모양)
    ctx.save();
    ctx.strokeStyle = 'rgba(150,220,255,0.85)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    const midX = (nozzleX + 60 + tx) / 2, midY = Math.min(nozzleY, ty - 60) - 110;
    ctx.beginPath(); ctx.moveTo(nozzleX + 60, nozzleY - 20); ctx.quadraticCurveTo(midX, midY, tx, ty - 66); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.setLineDash([16, 22]); ctx.lineDashOffset = -t * 240; ctx.stroke(); ctx.setLineDash([]);
    for (let k = 0; k < 5; k++) {
      const u = ((t * 1.8 + k * 0.2) % 1);
      const bx = (1 - u) * (1 - u) * (nozzleX + 60) + 2 * (1 - u) * u * midX + u * u * tx;
      const by = (1 - u) * (1 - u) * (nozzleY - 20) + 2 * (1 - u) * u * midY + u * u * (ty - 66);
      ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.ellipse(bx, by, 7, 10, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  m.drawVehicleAt(ctx, truckX, 610, 150);
  // 무지개 물방울
  if (p > 0.8) rainbow(ctx, 820, 380, 230, (p - 0.8) / 0.2 * 0.95);
}

function drawA4(m, ctx, p, t) {
  skyScene(ctx, 430, '#a8dcff', '#dff2ff', '#fff2da', '#a7e189', '#7ccb68');
  // 길
  ctx.save(); ctx.fillStyle = '#d9b07c'; ctx.beginPath(); ctx.ellipse(640, 610, 640, 110, 0, 0, TAU); ctx.fill(); ctx.restore();
  // 병원
  m.drawImgBottom(ctx, 'isl_bldg_hospital', 960, 540, 360, {});
  // 아픈 트리케라 픽업
  const approach = easeOut(seg(p, 0, 0.24));
  const board = seg(p, 0.24, 0.36);
  const drive = easeInOut(seg(p, 0.36, 0.58));
  const treat = seg(p, 0.58, 0.8);
  const home = easeOut(seg(p, 0.8, 1));
  const vx = lerp(170, 340, approach) + drive * 430;
  if (board < 1 && p < 0.36) {
    m.drawImgBottom(ctx, 'isl_glb_trike_0', 300, 590, 230, { alpha: 1 - board * 0.9, scaleY: 1 + Math.sin(t * 3) * 0.02 });
    ctx.save(); ctx.font = '48px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🤒', 300, 330); ctx.restore();
  }
  m.drawVehicleAt(ctx, vx, 620, 160);
  if (treat > 0 && treat < 1) {
    // 청진기·하트 박동
    const cx = 860, cy = 380;
    ringFx(ctx, cx, cy, 40 + 30 * Math.sin(t * 8) + treat * 80, 'rgba(255,120,160,0.8)', 6);
    ctx.save(); ctx.font = '56px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🩺', cx, cy + 16); ctx.restore();
    for (let k = 0; k < 3; k++) { ctx.save(); ctx.strokeStyle = '#ff7fa8'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx - 10, 380); ctx.lineTo(cx - 10, 380 - 14 - k * 4); ctx.lineTo(cx + 10, 380 - 14 - k * 4); ctx.lineTo(cx + 10, 380); ctx.stroke(); ctx.restore(); break; }
  }
  if (home > 0) {
    m.drawImgBottom(ctx, 'isl_glb_trike_0', lerp(790, 860, home), 610 - Math.abs(Math.sin(t * 8)) * 14 * (1 - home), 240, { flip: true, scaleY: 1 + Math.sin(t * 6) * 0.04 });
    for (let i = 0; i < 5; i++) bow(ctx, 860 + Math.sin(t * 2 + i) * 50, 420 - home * 90 - i * 22, 24 + (i % 3) * 6);
  }
}

function drawA5(m, ctx, p, t) {
  skyScene(ctx, 430, '#a8dcff', '#dff2ff', '#fff2da', '#9cdc82', '#72c45e');
  ctx.save(); ctx.fillStyle = '#cfa46f'; ctx.beginPath(); ctx.ellipse(640, 615, 660, 110, 0, 0, TAU); ctx.fill(); ctx.restore();
  // 자동차 정비소
  m.drawImgBottom(ctx, 'isl_bldg_garage', 990, 550, 330, {});
  const arrive = easeOut(seg(p, 0, 0.22));
  const hookOn = seg(p, 0.22, 0.36);
  const drag = easeInOut(seg(p, 0.36, 0.62));
  const fix = seg(p, 0.62, 0.9);
  const truckX = lerp(80, 240, arrive);
  const carX = lerp(430, 810, drag) + Math.sin(t * 10) * 0;   // drag 중 차가 함께 이동
  const carBroken = fix < 0.5;
  // 고장 난 차
  m.drawImgBottom(ctx, 'isl_car_side', carX, 600 + (carBroken ? 6 : 0), 130, { rot: carBroken ? 0.03 : 0, alpha: 1 });
  if (carBroken) {
    for (let k = 0; k < 3; k++) cloudSmoke(ctx, carX - 40 + k * 16, 500 - ((t * 60 + k * 30) % 70), 26 + k * 6, 0.5);
  }
  // 견인차 + 로프
  if (hookOn > 0 && drag < 1) {
    ctx.save(); ctx.strokeStyle = '#8a8f99'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(truckX + 86, 530); ctx.quadraticCurveTo((truckX + 86 + carX - 70) / 2, 545, carX - 70, 560); ctx.stroke(); ctx.restore();
  }
  m.drawVehicleAt(ctx, truckX + drag * 360, 620, 150);
  if (fix > 0.3) {
    for (let k = 0; k < 4; k++) {
      const a = t * 2 + k * 1.6;
      ctx.save(); ctx.font = '44px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.globalAlpha = clamp(fix * 1.4 - 0.3, 0, 1);
      ctx.fillText('🔧', carX + Math.cos(a) * 70, 470 + Math.sin(a) * 40);
      ctx.restore();
    }
    for (let k = 0; k < 5; k++) sparkle(ctx, carX + Math.sin(t * 4 + k * 1.3) * 80, 500 + Math.cos(t * 3 + k) * 40, 12 + 6 * Math.sin(t * 8 + k), '#ffe066', t + k);
  }
}

// ============================================================
// B. 공룡 마을 건설 (5)
// ============================================================
function drawB1(m, ctx, p, t) {
  skyScene(ctx, 400, '#a8dcff', '#e2f3ff', '#fff3dc', '#e3cf9a', '#cfb57c');
  // 공사 현장 흙바닥
  ctx.save(); ctx.fillStyle = '#d9bd88'; ctx.beginPath(); ctx.ellipse(640, 600, 620, 160, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,220,0.8)'; ctx.lineWidth = 6; ctx.setLineDash([22, 16]); ctx.beginPath(); ctx.ellipse(640, 600, 600, 150, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  // 울타리
  m.drawImgBottom(ctx, 'v51_safety_fence', 1050, 560, 120, {});
  const holes = [[420, 560], [580, 560], [740, 560], [900, 560]];
  for (let i = 0; i < 4; i++) {
    const [hx, hy] = holes[i];
    const fill = easeBack(seg(p, 0.2 + i * 0.19, 0.3 + i * 0.19));
    ctx.save(); ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.ellipse(hx, hy + 6, 62, 26, 0, 0, TAU); ctx.fill();
    if (fill > 0) {
      ctx.fillStyle = '#c98f5a'; ctx.beginPath(); ctx.ellipse(hx, hy + 6 - fill * 18, 58 * fill, 24 * fill, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,236,196,0.6)'; ctx.beginPath(); ctx.ellipse(hx - 14, hy - 2 - fill * 18, 20 * fill, 8 * fill, 0, 0, TAU); ctx.fill();
      sparkle(ctx, hx + 40, hy - 60, 14 * fill, '#ffe066', t * 2 + i);
    }
    ctx.restore();
  }
  // 굴착기: 4곳을 차례로
  const phase = p < 0.2 ? 0 : Math.min(3, Math.floor((p - 0.2) / 0.19));
  const vx = lerp(150, holes[phase][0] - 150, easeOut(clamp(phase === 0 ? p / 0.2 : ((p - 0.2) % 0.19) / 0.06, 0, 1)));
  dustPuff(ctx, vx - 70, 640, 34, 0.35 + 0.2 * Math.sin(t * 8));
  m.drawVehicleAt(ctx, vx, 650, 190, {});
  if (p >= 0.96) { for (let i = 0; i < 4; i++) sparkle(ctx, 420 + i * 160, 440, 18, '#ffe066', t + i); }
}

function drawB2(m, ctx, p, t) {
  skyScene(ctx, 400, '#a8dcff', '#e2f3ff', '#fff3dc', '#d8c28e', '#c3a770');
  // 흙 더미 (왼쪽)
  ctx.save(); ctx.fillStyle = '#a9743f'; ctx.beginPath(); ctx.ellipse(190, 610, 120, 60, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c48a52'; ctx.beginPath(); ctx.ellipse(170, 590, 70, 34, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.restore();
  // 공사장 구덩이 (오른쪽)
  ctx.save(); ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.ellipse(1030, 610, 140, 46, 0, 0, TAU); ctx.fill(); ctx.restore();
  // 트럭 이동 타임라인
  const t1 = [[0, 0.08, 230, 230], [0.08, 0.28, 230, 950], [0.28, 0.34, 950, 950], [0.34, 0.5, 950, 230], [0.5, 0.56, 230, 230], [0.56, 0.78, 230, 950], [0.78, 0.86, 950, 950], [0.86, 1, 950, 950]];
  let x = 230, carrying = 0, dumpK = 0;
  for (const [a, b, x0, x1] of t1) { if (p >= a && p <= b) { x = lerp(x0, x1, easeInOut((p - a) / (b - a))); } }
  if (p >= 0.08 && p < 0.34) carrying = 1;
  if (p >= 0.56 && p < 0.86) carrying = 0.5; // 2회차 (뒤에 부은 만큼 남음)
  if (p >= 0.3 && p < 0.34) dumpK = (p - 0.3) / 0.04;
  if (p >= 0.8 && p < 0.86) dumpK = (p - 0.8) / 0.06;
  // 구덩이 채워짐 (2회)
  const fill = (p > 0.32 ? 0.5 : 0) + (p > 0.84 ? 0.5 : 0);
  if (fill > 0) { ctx.save(); ctx.fillStyle = '#c48a52'; ctx.beginPath(); ctx.ellipse(1030, 615 - fill * 14, 120 * fill, 36 * fill, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  if (dumpK > 0 && dumpK < 1) dustPuff(ctx, x - 60, 560, 46, 0.6 * (1 - dumpK));
  // 덤프트럭
  const bob = Math.sin(t * 12) * (x === 230 || x === 950 ? 0 : 2);
  m.drawVehicleAt(ctx, x, 640 + bob, 170, {});
  if (carrying === 1 || carrying === 0.5) {
    ctx.save(); ctx.fillStyle = '#b47a45'; ctx.beginPath(); ctx.ellipse(x - 6, 520, 58, 30, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // 먼지 파티클 + 별
  for (let k = 0; k < 3; k++) if (p < 0.86) dustPuff(ctx, x - 90 - k * 24, 640, 24 - k * 4, 0.28);
  if (p >= 0.96) for (let i = 0; i < 3; i++) sparkle(ctx, 980 + i * 30, 480 - i * 30, 16, '#ffe066', t + i);
}

function drawB3(m, ctx, p, t) {
  skyScene(ctx, 430, '#a8dcff', '#e2f3ff', '#fff3dc', '#a2e084', '#7acb66');
  // 집 터
  ctx.save(); ctx.fillStyle = '#e6cf9f'; ctx.beginPath(); ctx.ellipse(760, 610, 240, 60, 0, 0, TAU); ctx.fill(); ctx.restore();
  const partK = [easeBack(seg(p, 0.1, 0.25)), easeBack(seg(p, 0.3, 0.45)), easeBack(seg(p, 0.5, 0.66))];
  const bx = 760, by = 610;
  // 크레인차 (왼쪽)
  const craneX = 300;
  const wireY = lerp(300, 470, partK[0]);
  ctx.save(); ctx.strokeStyle = '#6f7f92'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(craneX + 110, 360); ctx.lineTo(bx - 60 + (1 - partK[0]) * 0, wireY); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  // 기초 → 벽 → 지붕 (각각 나타나며 통통)
  if (partK[0] > 0) m.drawImgBottom(ctx, 'v51_house_base', bx, by, 110 * Math.min(1.02, partK[0]), {});
  if (partK[1] > 0) m.drawImgBottom(ctx, 'v51_house_wall', bx, by - 84, 190 * Math.min(1.02, partK[1]), {});
  if (partK[2] > 0) m.drawImgBottom(ctx, 'v51_house_roof', bx, by - 250, 170 * Math.min(1.02, partK[2]), {});
  m.drawVehicleAt(ctx, craneX, 640, 180, {});
  // 공룡이 집 안으로
  const goIn = easeInOut(seg(p, 0.68, 0.9));
  if (p > 0.62) {
    const dx = lerp(1050, 800, goIn);
    m.drawImgBottom(ctx, 'mg_baby_dino', dx, 620 - Math.abs(Math.sin(t * 8)) * 10 * (1 - goIn), 140, { flip: true, alpha: 1 - seg(goIn, 0.75, 1) * 0.55 });
    if (goIn > 0.5) for (let i = 0; i < 4; i++) bow(ctx, 800 + Math.sin(t * 2 + i) * 46, 420 - i * 22, 24 + (i % 3) * 6);
  }
  for (let i = 0; i < 4; i++) sparkle(ctx, bx - 120 + i * 80, 300 - (i % 2) * 40, 14 + 6 * Math.sin(t * 7 + i), '#fff2a8', t + i);
}

function drawB4(m, ctx, p, t) {
  skyScene(ctx, 400, '#a8dcff', '#e2f3ff', '#fff3dc', '#9fe084', '#78c966');
  // 강 (가로로 흐름)
  ctx.save();
  const g = ctx.createLinearGradient(0, 470, 0, 610);
  g.addColorStop(0, '#7be6e2'); g.addColorStop(1, '#3ea9c9');
  ctx.fillStyle = g; ctx.fillRect(0, 470, DW, 140);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 6; ctx.setLineDash([34, 34]); ctx.lineDashOffset = -t * 60;
  ctx.beginPath(); ctx.moveTo(0, 505); ctx.lineTo(DW, 505); ctx.moveTo(0, 570); ctx.lineTo(DW, 570); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  // 양쪽 강둑
  ctx.save(); ctx.fillStyle = '#8ed672'; ctx.fillRect(0, 430, 300, 60); ctx.fillRect(980, 430, 300, 60); ctx.restore();
  // 크레인차
  m.drawVehicleAt(ctx, 170, 470, 170, {});
  // 기둥 2 + 상판 2 (차례로)
  const k1 = easeBack(seg(p, 0.14, 0.28)), k2 = easeBack(seg(p, 0.3, 0.44));
  const d1 = easeBack(seg(p, 0.46, 0.58)), d2 = easeBack(seg(p, 0.58, 0.7));
  ctx.save();
  for (const [px, k] of [[500, k1], [790, k2]]) {
    if (k > 0) { ctx.fillStyle = '#c99a5c'; ctx.fillRect(px - 26, 470 - 160 * k, 52, 160 * k); ctx.fillStyle = 'rgba(255,236,200,0.5)'; ctx.fillRect(px - 26, 470 - 160 * k, 14, 160 * k); }
  }
  for (const [dx, k] of [[520, d1], [760, d2]]) {
    if (k > 0) {
      ctx.fillStyle = '#d8a66a'; ctx.fillRect(dx - 120 * k, 448, 240 * k, 22);
      ctx.strokeStyle = '#8f6234'; ctx.lineWidth = 4; ctx.strokeRect(dx - 120 * k, 448, 240 * k, 22);
    }
  }
  ctx.restore();
  // 완성된 다리 위로 차가 건너감 (v51_bridge_west 이미지도 뒤에 살짝)
  if (p > 0.7) {
    m.drawImg(ctx, 'v51_bridge_west', 640, 470, 210, { alpha: clamp((p - 0.7) / 0.12, 0, 1) * 0.9 });
    const cross = easeInOut(seg(p, 0.72, 0.94));
    m.drawVehicleAt(ctx, lerp(380, 920, cross), 470, 130, { bob: false });
  }
  if (p > 0.9) { confettiMini(ctx, t); }
}
function confettiMini(ctx, t) {
  for (let i = 0; i < 14; i++) {
    const x = (i * 197 + t * 40) % DW, y = 180 + ((i * 53) % 200) + Math.sin(t * 4 + i) * 14;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + i);
    ctx.fillStyle = ['#ff6b6b', '#ffb23e', '#ffe066', '#7ee08a', '#6fd0ff', '#8a8cff'][i % 6];
    ctx.fillRect(-8, -5, 16, 10); ctx.restore();
  }
}

function drawB5(m, ctx, p, t) {
  skyScene(ctx, 420, '#a8dcff', '#e2f3ff', '#fff3dc', '#a6e48a', '#7ccd68');
  // 광장
  ctx.save(); ctx.fillStyle = '#ecd9ae'; ctx.beginPath(); ctx.ellipse(640, 580, 560, 150, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,250,235,0.9)'; ctx.lineWidth = 6; ctx.setLineDash([20, 14]); ctx.beginPath(); ctx.ellipse(640, 580, 520, 130, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  // 꾸미기 4자리: 나무·꽃·가로등·놀이터
  const pads = [[300, 560], [560, 580], [820, 560], [1060, 580]];
  const kinds = [['isl_tree_green', 230], ['isl_flowers', 120], ['v51_lamp', 200], ['v51_playground', 220]];
  for (let i = 0; i < 4; i++) {
    const at = 0.14 + i * 0.2;
    const k = easeBack(seg(p, at, at + 0.14));
    const [px, py] = pads[i];
    // 빈 자리 표시
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.ellipse(px, py, 74, 26, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    if (p >= at) {
      const [key, h] = kinds[i];
      m.drawImgBottom(ctx, key, px, py + 10, h * Math.min(1.05, k), {});
      if (k < 1.1) sparkle(ctx, px + 40, py - h * 0.7, 18 * k, '#ffe066', t * 3 + i);
    }
  }
  // 광장 둘러보는 카메라 강조 (완성 후 반짝)
  if (p > 0.88) rainbow(ctx, 640, 420, 360, (p - 0.88) / 0.12 * 0.7);
}

// ============================================================
// C. 공룡 자동차 대결 (4)
// ============================================================
function checkerFlag(ctx, x, y, h = 90) {
  ctx.save(); ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  const s = 16;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#fff' : '#333';
    ctx.fillRect(x + 4 + c * s, y - h + r * s + 4, s, s);
  }
  ctx.restore();
}

function drawC1(m, ctx, p, t) {
  skyScene(ctx, 380, '#8fd0ff', '#d4f0ff', '#fff2d8', '#9ddc80', '#6fc35a');
  // 트랙
  ctx.save(); ctx.fillStyle = '#d9b382'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(90, 430, 1100, 240, 40) : ctx.rect(90, 430, 1100, 240); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 6; ctx.setLineDash([30, 26]); ctx.beginPath(); ctx.moveTo(110, 550); ctx.lineTo(1170, 550); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  // 출발선 / 결승선
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(170, 436, 12, 228); ctx.restore();
  for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) { ctx.fillStyle = (r + c) % 2 ? '#333' : '#fff'; ctx.fillRect(1090 + c * 14, 436 + r * 38, 14, 38); }
  checkerFlag(ctx, 1130, 430, 110);
  // 달리기: 0.1 ~ 0.88
  const run = easeInOut(seg(p, 0.1, 0.88));
  const carX = lerp(230, 1090, run);
  const trexX = lerp(190, 1000, run);       // 티라노가 살짝 앞서 함께 달림
  const hop = Math.abs(Math.sin(t * 14)) * (run > 0 && run < 1 ? 10 : 0);
  // 티라노
  m.drawImgBottom(ctx, 'isl_dino_trex', trexX, 540 - hop, 190, { flip: false });
  // 탐험차
  m.drawVehicleAt(ctx, carX, 640 - hop * 0.6, 130, { bob: false });
  // 속도선
  if (run > 0 && run < 1) for (let k = 0; k < 4; k++) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 5; ctx.beginPath();
    const yy = 560 + k * 26; ctx.moveTo(carX - 110 - k * 16, yy); ctx.lineTo(carX - 40 - k * 10, yy); ctx.stroke(); ctx.restore();
  }
  if (p > 0.88) { rainbow(ctx, 640, 430, 300, (p - 0.88) / 0.12 * 0.8); confettiMini(ctx, t); }
  // 트로피
  if (p > 0.9) { ctx.save(); ctx.font = '70px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🏆', 640, 190); ctx.restore(); }
}

function drawC2(m, ctx, p, t) {
  skyScene(ctx, 420, '#a8dcff', '#e2f3ff', '#fff3dc', '#a2e084', '#7acb66');
  // 도착 지점 깃발
  ctx.save(); ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(1090, 600); ctx.lineTo(1090, 450); ctx.stroke();
  ctx.fillStyle = '#58c27a'; ctx.beginPath(); ctx.moveTo(1090, 452); ctx.lineTo(1160, 474); ctx.lineTo(1090, 498); ctx.closePath(); ctx.fill();
  ringFx(ctx, 1090, 600, 60, 'rgba(88,194,122,0.85)', 7); ctx.restore();
  const push = easeInOut(seg(p, 0.12, 0.86));
  const baseX = lerp(360, 900, push);
  const rockX = baseX + 150, rockY = 590;
  // 트리케라 (뒤에서 밀기)
  m.drawImgBottom(ctx, 'isl_glb_trike_0', baseX - 20, 600 + Math.sin(t * 12) * 2, 250, { scaleY: 1 + Math.sin(t * 14) * 0.02 });
  // 큰 바위 (웃는 얼굴)
  ctx.save(); ctx.translate(rockX, rockY); ctx.rotate(Math.sin(t * 5) * 0.04 * (push > 0 && push < 1 ? 1 : 0));
  const rg = ctx.createRadialGradient(-24, -36, 12, 0, -30, 110);
  rg.addColorStop(0, '#c3c8cf'); rg.addColorStop(1, '#7f8794');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(0, -60, 96, 92, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(-30, -72, 9, 0, TAU); ctx.arc(30, -72, 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -52, 26, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  ctx.restore();
  if (push > 0 && push < 1) dustPuff(ctx, baseX - 90, 630, 40, 0.45);
  if (p > 0.86) { for (let i = 0; i < 4; i++) sparkle(ctx, 1060 + i * 24, 420 - i * 26, 16, '#ffe066', t + i); }
}

function drawC3(m, ctx, p, t) {
  skyScene(ctx, 470, '#8fd0ff', '#d4f0ff', '#fff2d8', '#9ddc80', '#6fc35a');
  // 키재기 판 (눈금 0~10m)
  ctx.save(); ctx.fillStyle = '#fff6de'; ctx.strokeStyle = '#c99a5c'; ctx.lineWidth = 8;
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(600, 170, 90, 470, 18); ctx.fill(); ctx.stroke(); } else ctx.fillRect(600, 170, 90, 470);
  ctx.restore();
  for (let i = 0; i <= 10; i++) {
    const y = 630 - i * 44;
    ctx.save(); ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = i % 2 === 0 ? 6 : 3; ctx.beginPath(); ctx.moveTo(600, y); ctx.lineTo(i % 2 === 0 ? 560 : 578, y); ctx.stroke(); ctx.restore();
  }
  // 브라키오 (오른쪽, 10m 도전)
  const braK = easeOut(seg(p, 0.05, 0.4));
  m.drawImgBottom(ctx, 'isl_glb_brachio_0', 930, 640, 300 + braK * 130, { flip: true, scaleY: 1 + Math.sin(t * 3) * 0.02 });
  // 크레인차 (왼쪽) — 0→10m 올리기
  const lift = easeInOut(seg(p, 0.1, 0.82));
  const boomH = 160 + lift * 400;
  m.drawVehicleAt(ctx, 280, 640, 170, {});
  ctx.save();
  ctx.strokeStyle = '#6f7f92'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(380, 480); ctx.lineTo(380, 480 - boomH); ctx.stroke();
  ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#e09a00'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(380, 480 - boomH, 46, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a2a1a'; ctx.font = '900 28px "Jua", system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(Math.round(lift * 10) + 'm', 380, 480 - boomH + 10);
  ctx.restore();
  // 높이 표시 화살표
  ctx.save(); ctx.strokeStyle = '#58c27a'; ctx.lineWidth = 7; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(380, 480 - boomH); ctx.lineTo(590, 480 - boomH); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  if (p > 0.82) { for (let i = 0; i < 5; i++) sparkle(ctx, 640 + Math.cos(t * 2 + i * 1.3) * 120, 250 + Math.sin(t * 2 + i) * 60, 16, '#ffe066', t + i); }
}

function drawC4(m, ctx, p, t) {
  skyScene(ctx, 560, '#6fc0ff', '#b8e4ff', '#fff0d0', '#9be07a', '#6fc35a');
  // 구름
  for (const [cx, cy, s] of [[220, 180, 1.1], [640, 130, 0.9], [1040, 200, 1.2]]) m.cloud(ctx, cx, cy, s, 0.9);
  // 비행 경로 (아치형)
  const alt = (u) => ({ x: lerp(160, 1120, u), y: 560 - Math.sin(u * Math.PI) * 330 });
  // 별 5개
  const starU = [0.16, 0.32, 0.5, 0.68, 0.84];
  for (let i = 0; i < 5; i++) {
    const sp = alt(starU[i]);
    const got = p >= 0.12 + i * 0.14;
    const k = got ? 1 - seg(p, 0.12 + i * 0.14, 0.12 + i * 0.14 + 0.1) : 1;
    if (k > 0.05) { ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(k * (1 + 0.1 * Math.sin(t * 6 + i)), k * (1 + 0.1 * Math.sin(t * 6 + i))); m.drawStar(ctx, 0, 0, 34, '#ffd23c', '#e09a00'); ctx.restore(); }
  }
  // 결승 아치
  rainbow(ctx, 1110, 560, 180, 0.9);
  // 익룡
  const u = easeInOut(seg(p, 0.1, 0.9));
  const pos = alt(u);
  const flap = Math.sin(t * 12) * 18;
  m.drawImg(ctx, 'isl_dino_ptera', pos.x, pos.y + flap * 0.3, 170, { rot: Math.sin(t * 3) * 0.08 + (u < 0.5 ? -0.12 : 0.12) });
  if (p > 0.9) confettiMini(ctx, t);
}

// ============================================================
// D. 공룡 탐험대 (5)
// ============================================================
function drawD1(m, ctx, p, t) {
  skyScene(ctx, 400, '#8fd0ff', '#d4f0ff', '#fff2d8', '#6fbf62', '#4a9a4a');
  // 숲 배경
  m.drawImgBottom(ctx, 'isl_tree_green', 150, 520, 320, {}); m.drawImgBottom(ctx, 'isl_tree_green', 1140, 520, 320, {}); m.drawImgBottom(ctx, 'isl_tree_sakura', 300, 440, 260, {});
  // 발자국 4개 (차례로 빛남)
  const fps = [[330, 640, -0.3], [480, 590, -0.4], [640, 560, -0.2], [800, 520, 0.1]];
  for (let i = 0; i < 4; i++) {
    const at = 0.12 + i * 0.12;
    const show = seg(p, at, at + 0.08);
    const glow = show > 0 ? (1 - seg(p, at + 0.18, at + 0.4) * 0.8) * (0.8 + 0.2 * Math.sin(t * 8 + i)) : 0;
    if (show > 0) footprint(ctx, fps[i][0], fps[i][1], fps[i][2], 46 * easeBack(show), glow);
  }
  // 덤불 + 스테고
  const emerge = easeInOut(seg(p, 0.56, 0.88));
  if (p > 0.5) {
    m.drawImgBottom(ctx, 'isl_dino_stego', lerp(1010, 880, emerge), 560, 270, { alpha: clamp(emerge * 2.2, 0, 1), scaleY: 1 + Math.sin(t * 4) * 0.025 });
  }
  m.drawImgBottom(ctx, 'isl_bush', 1020, 580, 200, { alpha: 1 - emerge * 0.35 });
  if (p > 0.86) { for (let i = 0; i < 4; i++) bow(ctx, 860 + Math.sin(t * 2 + i) * 44, 400 - i * 22, 24 + (i % 3) * 6); }
}

function drawD2(m, ctx, p, t) {
  skyScene(ctx, 380, '#ffe6b0', '#ffefd0', '#fff6e2', '#e0c48c', '#cfa66a');
  // 발굴지 구덩이 상자
  const bx = 300, by = 250, bw = 680, bh = 330;
  ctx.save();
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 26); ctx.fillStyle = '#c79a5c'; ctx.fill(); } else { ctx.fillStyle = '#c79a5c'; ctx.fillRect(bx, by, bw, bh); }
  ctx.strokeStyle = '#8f6234'; ctx.lineWidth = 10; if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 26); ctx.stroke(); }
  ctx.restore();
  // 화석 (흙 아래) — 드러난 원형 영역만
  const dig = easeInOut(seg(p, 0.08, 0.86));
  const fx = 640, fy = 415, fr = 60 + dig * 230;
  ctx.save();
  ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.clip();
  ctx.fillStyle = '#d9b074'; ctx.fillRect(bx, by, bw, bh);
  m.drawImg(ctx, 'mg_fossil_skeleton', fx, fy, 250, { alpha: 1 });
  ctx.restore();
  // 남은 흙 알갱이 테두리
  ctx.save(); ctx.strokeStyle = 'rgba(140,100,50,0.5)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.stroke(); ctx.restore();
  // 붓이 흙을 쓸어냄
  const ang = t * 5;
  const brushX = fx + Math.cos(ang) * fr * 0.55, brushY = fy + Math.sin(ang * 1.3) * fr * 0.4;
  if (p < 0.9) {
    ctx.save(); ctx.font = '58px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.translate(brushX, brushY); ctx.rotate(0.5 + Math.sin(t * 10) * 0.25); ctx.fillText('🖌️', 0, 0); ctx.restore();
    dustPuff(ctx, brushX + 10, brushY + 30, 30, 0.45);
  }
  if (p > 0.8) for (let i = 0; i < 5; i++) sparkle(ctx, fx + Math.cos(i * 1.26 + t) * 140, fy + Math.sin(i * 1.26 + t) * 90, 14 + 6 * Math.sin(t * 8 + i), '#ffe066', t + i);
}

function drawD3(m, ctx, p, t) {
  skyScene(ctx, 420, '#ffe6b0', '#ffefd0', '#fff6e2', '#dcc08a', '#c8a468');
  // 빈 자리 (점선 뼈대 윤곽)
  const cx = 640, cy = 430;
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; ctx.setLineDash([18, 14]);
  ctx.beginPath(); ctx.ellipse(cx, cy, 250, 150, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  // 뼈 4조각: 흩어진 곳 → 제자리(부드러운 곡선 이동)
  const pieces = [
    { fx: 180, fy: 620, tx: cx - 150, ty: cy - 20, rot0: -0.9, rot1: -0.15, s: 130 },   // 머리
    { fx: 1100, fy: 620, tx: cx - 20, ty: cy - 60, rot0: 0.8, rot1: 0.02, s: 190 },    // 등뼈
    { fx: 220, fy: 240, tx: cx + 30, ty: cy + 40, rot0: 1.2, rot1: 0.2, s: 160 },      // 갈비
    { fx: 1080, fy: 240, tx: cx + 170, ty: cy + 10, rot0: -1.1, rot1: -0.1, s: 150 },  // 꼬리
  ];
  for (let i = 0; i < 4; i++) {
    const at = 0.08 + i * 0.18;
    const k = easeInOut(seg(p, at, at + 0.24));
    const pc = pieces[i];
    const x = lerp(pc.fx, pc.tx, k), y = lerp(pc.fy, pc.ty, k) - Math.sin(k * Math.PI) * 60;
    bone(ctx, x, y, lerp(pc.rot0, pc.rot1, k), pc.s, 0.35 + 0.65 * k);
    if (k > 0 && k < 1) sparkle(ctx, x, y - 30, 12, '#ffe066', t * 4 + i);
  }
  // 완성 → 트리케라가 살아 움직임
  const alive = easeBack(seg(p, 0.8, 0.98));
  if (alive > 0) {
    ctx.save(); ctx.globalAlpha = clamp((p - 0.8) / 0.1, 0, 1);
    m.drawImgBottom(ctx, 'isl_glb_trike_0', cx + 10, 640 - Math.abs(Math.sin(t * 7)) * 16 * (1 - clamp((p - 0.85) / 0.15, 0, 1)) * 0.8, 300 * Math.min(1.02, alive), {});
    ctx.restore();
  }
  if (p > 0.9) for (let i = 0; i < 4; i++) bow(ctx, cx + Math.sin(t * 2 + i) * 60, cy - 150 - i * 22, 24 + (i % 3) * 6);
}

function drawD4(m, ctx, p, t) {
  skyScene(ctx, 400, '#8fd0ff', '#d4f0ff', '#fff2d8', '#a2e084', '#7acb66');
  // 두 바구니: 풀 / 고기
  ctx.save(); ctx.textAlign = 'center'; ctx.font = '54px system-ui, sans-serif';
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#58c27a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(120, 650, 84, 46, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2f7a3a'; ctx.font = '900 30px "Jua", system-ui, sans-serif'; ctx.fillText('🌿', 120, 662);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e07a7a'; ctx.beginPath(); ctx.ellipse(1160, 650, 84, 46, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#a83232'; ctx.fillText('🍖', 1160, 662);
  ctx.restore();
  // 공룡 7마리 (초식 5: 브라키오·트리케라·스테고·파라·안킬로 / 육식 2: 티라노·랩터)
  const list = [
    ['isl_glb_brachio_0', 150, 120, true], ['isl_glb_trike_0', 133, 118, true], ['isl_dino_stego', 114, 108, true],
    ['isl_dino_para', 101, 110, true], ['isl_dino_ankylo', 155, 104, true], ['isl_dino_trex', 105, 116, false], ['isl_dino_raptor', 115, 108, false],
  ];
  for (let i = 0; i < 7; i++) {
    const x = 150 + i * 163;
    const at = 0.08 + i * 0.115;
    const show = easeBack(seg(p, at - 0.06, at + 0.04));
    const feed = seg(p, at, at + 0.08);
    const happy = seg(p, at + 0.06, at + 0.16);
    if (show <= 0) continue;
    const hop = Math.abs(Math.sin(feed * Math.PI * 2)) * 14 + happy * Math.abs(Math.sin(t * 8 + i)) * 6;
    m.drawImgBottom(ctx, list[i][0], x, 560 - hop, list[i][1] * Math.min(1.02, show), {});
    // 먹이 날아오기
    if (feed > 0 && feed < 1) {
      const bx = list[i][3] ? 120 : 1160, by = 640;
      const u = easeInOut(feed);
      ctx.save(); ctx.font = '40px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(list[i][3] ? '🌿' : '🍖', lerp(bx, x, u), lerp(by, 440, u) - Math.sin(u * Math.PI) * 90);
      ctx.restore();
    }
    if (happy > 0.3) bow(ctx, x + Math.sin(t * 2 + i) * 20, 380 - (happy - 0.3) * 70, 22 + (i % 2) * 6, i % 2 ? '#ff8fb4' : '#ffb3d1');
  }
}

function drawD5(m, ctx, p, t) {
  skyScene(ctx, 430, '#8fd0ff', '#d4f0ff', '#fff2d8', '#7fc36a', '#4f9f4a');
  // 정글 나무 배경
  m.drawImgBottom(ctx, 'isl_tree_green', 90, 560, 360, {}); m.drawImgBottom(ctx, 'isl_tree_green', 1200, 560, 360, {});
  // 파라사우롤로푸스 (화면 중앙 크게)
  const appear = easeOut(seg(p, 0, 0.18));
  const pan = easeInOut(seg(p, 0.15, 0.85));        // 얼굴 → 등 → 꼬리로 시선 이동
  const zoomK = 1 + 0.14 * Math.sin(pan * Math.PI);
  const px = 640 + Math.sin(pan * Math.PI) * -1 * 0;
  const happy = seg(p, 0.85, 1);
  const hop = happy * Math.abs(Math.sin(t * 8)) * 18;
  // 시선 강조용 부드러운 배경 빛
  ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff7c9';
  ctx.beginPath(); ctx.ellipse(px, 470, 300, 240, 0, 0, TAU); ctx.fill(); ctx.restore();
  m.drawImgBottom(ctx, 'isl_dino_para', px, 660 - hop, 400 * Math.min(1.02, appear) * zoomK, { scaleY: 1 + Math.sin(t * 3) * 0.025 });
  // 돋보기 원 (관찰 시선)
  const lensX = lerp(470, 810, pan), lensY = lerp(360, 470, pan);
  ctx.save();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 16; ringFx(ctx, lensX, lensY, 175 + Math.sin(t * 4) * 3, 'rgba(255,255,255,0.92)', 14);
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 7; ringFx(ctx, lensX, lensY, 162, 'rgba(255,210,60,0.95)', 6);
  ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lensX + 120, lensY + 130, 26, 110, 13) : ctx.rect(lensX + 120, lensY + 130, 26, 110); ctx.fill();
  ctx.restore();
  // 나팔 소리 ♪
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.7 + k * 0.33) % 1;
    ctx.save(); ctx.globalAlpha = (1 - u) * 0.9; ctx.font = '54px system-ui, sans-serif'; ctx.fillStyle = '#4a8ad8'; ctx.textAlign = 'center';
    ctx.fillText('♪', px + 130 + u * 90, 250 - u * 70 + Math.sin(u * 8 + k) * 14); ctx.restore();
  }
  if (happy > 0) for (let i = 0; i < 4; i++) bow(ctx, px + Math.sin(t * 2 + i) * 70, 300 - happy * 60 - i * 24, 24 + (i % 3) * 6);
}

// ------------------------------------------------------------
// 클래스 레지스트리 (hub 옵션 oneTouch=true 일 때만 사용)
// ------------------------------------------------------------
function otClass(id) {
  return class OneTouchX extends OneTouchMission {
    constructor(cfg) { super({ ...cfg, id }); }
  };
}
export const ONETOUCH_CLASSES = Object.fromEntries(Object.keys(OT_SPECS).map((id) => [id, otClass(id)]));
