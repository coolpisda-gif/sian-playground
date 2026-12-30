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
  'A-1': { label: '구해줘', emoji: '🪝', voice: '아기 공룡을 구했어요!', dur: 4.8, sfx: 'vroom', draw: drawA1 },
  'A-2': { label: '찾아줘', emoji: '🔍', voice: '아기 공룡을 찾았어요!', dur: 4.6, sfx: 'pop', draw: drawA2 },
  'A-3': { label: '불꺼줘', emoji: '💦', voice: '불이 꺼졌어요!', dur: 2.7, sfx: 'splash', draw: drawA3 },
  'A-4': { label: '치료해', emoji: '🩺', voice: '이제 건강해졌어요!', dur: 4.8, sfx: 'pop', draw: drawA4 },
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
  'D-2': { label: '발굴해', emoji: '⛏️', voice: '티라노 화석을 찾았어요!', dur: 5.0, sfx: 'ding', draw: drawD2, encyclopedia: ['trex'] },
  'D-3': { label: '맞춰줘', emoji: '🧩', voice: '공룡 뼈를 맞췄어요!', dur: 2.9, sfx: 'ding', draw: drawD3, encyclopedia: ['trike'] },
  'D-4': { label: '밥줘', emoji: '🌿', voice: '공룡들이 배불러요!', dur: 3.3, sfx: 'pop', draw: drawD4 },
  'D-5': { label: '살펴봐', emoji: '🔭', voice: '공룡을 자세히 봤어요!', dur: 5.0, sfx: 'pop', draw: drawD5, encyclopedia: ['para'] },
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
    // v6.4: 대표 미션 5개(A-1·A-2·A-4·D-2·D-5)는 다단계 자동 연출 타임라인에 맞춘 효과음
    if (id === 'A-1') { once(1, 0.12, () => sfx('vroom')); once(2, 0.48, () => sfx('ding')); once(3, 0.60, () => sfx('splash')); once(4, 0.833, () => sfx('pop')); once(5, 0.875, () => { this.heartBurst(920, 450, 10); sfx('happy'); }); }
    if (id === 'A-2') { for (let i = 0; i < 5; i++) once(i, 0.06 + i * 0.055, () => sfx('pop')); once(5, 0.56, () => sfx('whoosh')); once(6, 0.72, () => { sfx('ding'); this.sparkBurst(640, 480, 14, '#ffe066', 150); }); once(7, 0.90, () => { this.heartBurst(560, 470, 10); sfx('happy'); }); }
    if (id === 'A-3') { for (let i = 0; i < 4; i++) once(i, 0.12 + i * 0.2 + 0.12, () => { sfx('splash'); this.dustPuff(560 + i * 190, 470, 26, 0.5, 'rgba(210,225,235,'); }); }
    if (id === 'A-4') { once(1, 0.14, () => sfx('vroom')); once(2, 0.48, () => sfx('ding')); once(3, 0.62, () => sfx('sparkle')); once(4, 0.71, () => sfx('sparkle')); once(5, 0.84, () => { this.heartBurst(360, 430, 10); sfx('happy'); }); }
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
    if (id === 'D-2') { for (let i = 0; i < 6; i++) once(i, 0.12 + i * 0.115, () => { sfx('whoosh'); this.dustPuff(618 + Math.sin(i * 2.1) * 110, 540, 6, '#d9b07c'); }); once(6, 0.82, () => { sfx('ding'); this.sparkBurst(618, 490, 18, '#ffe066', 180); }); once(7, 0.92, () => sfx('sparkle')); }
    if (id === 'D-3') { once(1, 0.55, () => sfx('thud')); once(2, 0.86, () => { sfx('happy'); this.heartBurst(640, 380, 12); }); }
    if (id === 'D-4') { for (let i = 0; i < 7; i++) once(i, 0.1 + i * 0.115, () => sfx('pop')); }
    if (id === 'D-5') { once(1, 0.22, () => sfx('pop')); once(2, 0.46, () => sfx('pop')); once(3, 0.70, () => sfx('pop')); once(4, 0.86, () => { sfx('happy'); this.heartBurst(760, 320, 10); }); once(5, 0.95, () => { sfx('sparkle'); this.sparkBurst(640, 360, 14, '#ffe066', 150); }); }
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
// ============================================================
// v6.4 — 대표 미션 5개(A-1·A-2·A-4·D-2·D-5) 고퀄리티 자동 연출 도우미
//   · 무료 images CLI 동화풍 배경(assets/v64/mg_bg_*.webp) + 기존 2.5D 스프라이트
//   · 큰 그림 + 2~4글자 버튼 1개(허브 담당) · 화면 글자 없음 · 1탭 → 이동→행동→변화→완료 자동 진행
// ============================================================
function missionBg(m, ctx, key) {
  const img = m.image(key);
  if (img && img.naturalWidth) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(DW / iw, DH / ih);
    const dw = iw * s, dh = ih * s;
    ctx.drawImage(img, (DW - dw) / 2, (DH - dh) / 2, dw, dh);
    // 캐릭터·효과가 또렷하도록 아주 옅은 가장자리 비네트
    const vg = ctx.createRadialGradient(DW / 2, DH * 0.5, DH * 0.34, DW / 2, DH * 0.5, DH * 1.0);
    vg.addColorStop(0, 'rgba(255,249,230,0)');
    vg.addColorStop(0.75, 'rgba(60,44,24,0.05)');
    vg.addColorStop(1, 'rgba(40,30,16,0.20)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, DW, DH);
    return true;
  }
  return false;
}

// 카메라(줌·팬) — 배경(cover 1280×800)이 비지 않도록 초점을 범위 안으로 제한
function camClamp(zoom, fx, fy) {
  const hw = DW / (2 * zoom), hh = DH / (2 * zoom);
  return { zoom, fx: clamp(fx, hw - 71, DW + 71 - hw), fy: clamp(fy, hh, DH - hh) };
}
function applyCam(ctx, cam) {
  ctx.translate(DW / 2, DH / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.fx, -cam.fy);
}
function camPath(wps, p) {
  if (p <= wps[0].at) return { zoom: wps[0].z, fx: wps[0].fx, fy: wps[0].fy };
  for (let i = 1; i < wps.length; i++) {
    if (p <= wps[i].at) {
      const a = wps[i - 1], b = wps[i];
      const k = easeInOut((p - a.at) / Math.max(1e-6, b.at - a.at));
      return { zoom: lerp(a.z, b.z, k), fx: lerp(a.fx, b.fx, k), fy: lerp(a.fy, b.fy, k) };
    }
  }
  const l = wps[wps.length - 1];
  return { zoom: l.z, fx: l.fx, fy: l.fy };
}

function softGlow(ctx, x, y, r, rgb = '255,240,170', a = 0.45) {
  const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  g.addColorStop(0.55, 'rgba(' + rgb + ',' + (a * 0.35) + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function shadowBlob(ctx, x, y, rx, ry, a = 0.24) {
  ctx.save(); ctx.fillStyle = 'rgba(30,26,16,' + a + ')';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function bubbleMark(ctx, x, y, ch = '!', s = 1, col = '#ff8a3c') {
  if (s <= 0.02) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(60,40,10,0.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = col; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.moveTo(-9, 22); ctx.lineTo(0, 38); ctx.lineTo(10, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.font = '900 34px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 2);
  ctx.restore();
}
function star4(ctx, x, y, r, col = '#ffe066', rot = 0) {
  if (r <= 0.3) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rr = i % 2 ? r * 0.36 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
}
function bandAid(ctx, x, y, w, rot = 0, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  const h = w * 0.42;
  ctx.fillStyle = '#f6d7a8'; ctx.strokeStyle = '#c99a5c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, h / 2) : ctx.rect(-w / 2, -h / 2, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3dc'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w * 0.17, -h * 0.34, w * 0.34, h * 0.68, 4) : ctx.rect(-w * 0.17, -h * 0.34, w * 0.34, h * 0.68); ctx.fill();
  ctx.fillStyle = '#c99a5c';
  for (const d of [[-0.30, -0.12], [-0.30, 0.12], [0.30, -0.12], [0.30, 0.12]]) { ctx.beginPath(); ctx.arc(d[0] * w, d[1] * h, Math.max(1.5, w * 0.026), 0, TAU); ctx.fill(); }
  ctx.restore();
}
function doctorCap(ctx, x, y, s, rot = 0) {
  if (s <= 0.02) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(40,30,10,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#c7d7e6'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-44, 6); ctx.quadraticCurveTo(-50, -34, 0, -36); ctx.quadraticCurveTo(50, -34, 44, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#eaf3fb'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-46, 2, 92, 16, 8) : ctx.rect(-46, 2, 92, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(-7, -26, 14, 30); ctx.fillRect(-15, -18, 30, 14);
  ctx.restore();
}
function paintBrush(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 100, s / 100);
  ctx.shadowColor = 'rgba(40,30,10,0.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#c98a48'; ctx.strokeStyle = '#8a5a26'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-56, -10, 66, 20, 10) : ctx.rect(-56, -10, 66, 20); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#cfd8e2'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(8, -12, 18, 24, 4) : ctx.rect(8, -12, 18, 24); ctx.fill(); ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#f0d49a'; ctx.beginPath(); ctx.moveTo(26, -14); ctx.quadraticCurveTo(58, -22, 72, 0); ctx.quadraticCurveTo(58, 22, 26, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,110,50,0.5)'; ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(30, i * 7); ctx.lineTo(64, i * 10); ctx.stroke(); }
  ctx.restore();
}
function sparkTrail(ctx, cx, cy, r, t, n, col = '#fff2a8', size = 12, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = t * speed + (i / n) * TAU;
    const rr = r * (0.82 + 0.18 * Math.sin(t * 3 + i * 1.7));
    star4(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.72, size * (0.7 + 0.3 * Math.sin(t * 5 + i)), col, a);
  }
}
function heartsFloat(ctx, cx, cy, t, n = 5, spread = 60, rise = 100, s = 28) {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.55 + i * 0.2) % 1;
    const x = cx + Math.sin(i * 1.9 + t * 1.6) * spread;
    const y = cy - u * rise - i * 8;
    ctx.save(); ctx.globalAlpha = Math.sin(u * Math.PI) * 0.95;
    heartShape(ctx, x, y, s * (0.55 + 0.55 * u), i % 2 ? '#ff8fb4' : '#ffb3d1');
    ctx.restore();
  }
}
function butterfly(ctx, x, y, t, col = '#ffd05a') {
  const flap = Math.abs(Math.sin(t * 10));
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = col; ctx.globalAlpha = 0.95;
  ctx.beginPath(); ctx.ellipse(-7 * flap - 2, -4, 8 * flap + 2, 10, -0.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7 * flap + 2, -4, 8 * flap + 2, 10, 0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6a4a1c'; ctx.beginPath(); ctx.ellipse(0, 0, 2.4, 7, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawSpriteSkew(m, ctx, key, cx, bottomY, h, o = {}) {
  const img = m.image(key);
  if (!img || !img.naturalWidth) return;
  const w = h * (img.naturalWidth / img.naturalHeight);
  ctx.save();
  ctx.translate(cx, bottomY - (o.extraY || 0));
  if (o.rot) ctx.rotate(o.rot);
  if (o.skewX) ctx.transform(1, 0, o.skewX, 1, 0, 0);
  ctx.scale((o.flip ? -1 : 1) * (o.scaleX || 1), o.scaleY || 1);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
}
// 풀숲(덤불) — split 0..1 이면 가운데가 갈라져 좌우로 비켜남
function drawBushSplit(m, ctx, x, y, h, split, t, wig) {
  const img = m.image('isl_bush');
  if (!img || !img.naturalWidth) return;
  if (split <= 0.001) {
    shadowBlob(ctx, x, y + 2, h * 0.42, h * 0.12, 0.22);
    m.drawImgBottom(ctx, 'isl_bush', x + Math.sin(t * 11) * 3 * wig, y, h,
      { scaleX: 1 + Math.sin(t * 9) * 0.02 * wig, rot: Math.sin(t * 7) * 0.016 * wig });
    return;
  }
  const off = split * 84;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x - 2, DH); ctx.clip();
  shadowBlob(ctx, x - off + 2, y + 2, h * 0.40, h * 0.12, 0.20);
  m.drawImgBottom(ctx, 'isl_bush', x - off, y + split * 6, h, { rot: -split * 0.16 });
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(x + 2, 0, DW - x, DH); ctx.clip();
  shadowBlob(ctx, x + off + 2, y + 2, h * 0.40, h * 0.12, 0.20);
  m.drawImgBottom(ctx, 'isl_bush', x + off, y + split * 6, h, { rot: split * 0.16 });
  ctx.restore();
}

function drawA1(m, ctx, p, t) {
  if (!missionBg(m, ctx, 'mg_bg_a1')) skyScene(ctx, 430, '#8fd0ff', '#c8e9ff', '#ffeecd', '#a4e483', '#76c95f');
  // 타임라인: ① 구조차 접근 → ② 고리 걸기 → ③ 끌어내기 → ④ 보호자 공룡과 반가운 재회
  const drive = easeInOut(seg(p, 0.12, 0.46));
  const hookT = easeOut(seg(p, 0.46, 0.60));
  const pull = easeInOut(seg(p, 0.60, 0.83));
  const meet = easeOut(seg(p, 0.86, 1.0));
  const calm = 1 - seg(p, 0.58, 0.66);
  const pond = { x: 356, y: 560 };
  const bank = { x: 655, y: 604 };
  const parent = { x: 1015, y: 602, h: 320 };

  // 아침 햇살 + 나비 두 마리
  softGlow(ctx, 1010, 60, 340, '255,244,190', 0.38);
  butterfly(ctx, 250 + Math.sin(t * 0.8) * 40, 250 + Math.cos(t * 1.1) * 22, t, '#ffd05a');
  butterfly(ctx, 1080 + Math.sin(t * 0.7 + 1) * 34, 300 + Math.sin(t * 1.3 + 2) * 18, t + 1.2, '#ff9ec4');

  // 아기 공룡 위치/자세 계산
  let babyX, babyY, babyH = 150, babyRot = 0;
  const inWater = pull <= 0;
  if (inWater) {
    babyX = pond.x - 6; babyY = pond.y + 48; babyH = 136 + Math.sin(t * 3) * 3;
    babyRot = Math.sin(t * 16) * 0.018 * calm;
  } else if (meet <= 0) {
    babyX = lerp(pond.x - 6, bank.x, pull);
    babyY = lerp(pond.y + 48, bank.y, pull) - Math.sin(pull * Math.PI) * 36;
    babyRot = Math.sin(pull * Math.PI) * 0.16;
  } else {
    const run = easeInOut(meet);
    babyX = lerp(bank.x, parent.x - 150, run);
    babyY = bank.y - Math.abs(Math.sin(run * Math.PI * 3)) * 24 * (1 - run * 0.4);
    babyH = 150 + Math.sin(t * 9) * 2;
    babyRot = Math.sin(run * Math.PI * 3) * 0.06;
  }

  // 구조차 (현재 선택 차량 · 견인차) — 오른쪽 가장자리에서 웅덩이 앞으로
  const truckX = lerp(1430, 790, drive);
  const truckY = 606;
  const truckMoving = drive > 0 && drive < 1;
  const truckBob = truckMoving ? Math.sin(t * 16) * 2.5 : Math.sin(t * 2.4) * 1.2;

  // 그림자 (캐릭터보다 먼저)
  shadowBlob(ctx, parent.x, parent.y + 4, 124, 24, 0.22);
  if (!inWater) shadowBlob(ctx, babyX, babyY + 2, 62, 13, 0.20);

  // 보호자 트리케라 — 아기를 애타게 기다리다 재회하면 신나게 폴짝
  drawSpriteSkew(m, ctx, 'isl_glb_trike_0', parent.x, parent.y, parent.h, {
    skewX: Math.sin(t * 1.1) * 0.03 * (1 - meet) + Math.sin(t * 8) * 0.02 * meet,
    extraY: meet * Math.abs(Math.sin(t * 8)) * 10,
    scaleY: 1 + Math.sin(t * 2.1) * 0.02 + meet * Math.abs(Math.sin(t * 8)) * 0.03,
  });

  // 웅덩이 잔물결
  for (let i = 0; i < 2; i++) {
    const k = ((t * 0.55 + i * 0.5) % 1);
    ctx.save(); ctx.globalAlpha = (1 - k) * 0.5; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(pond.x, pond.y + 30, 70 + k * 130, 15 + k * 28, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }

  // 아기 공룡
  m.drawImgBottom(ctx, 'mg_baby_dino', babyX, babyY, babyH, { rot: babyRot, scaleY: 1 + Math.sin(t * 4.2) * 0.02 });

  // 물에 빠져 있을 때: 물 표면으로 아랫부분을 덮어 '빠져 있는' 모습 + '!' 말풍선 + 물보라
  if (inWater) {
    ctx.save();
    const wg = ctx.createLinearGradient(0, babyY - 28, 0, babyY + 12);
    wg.addColorStop(0, 'rgba(150,214,236,0.55)'); wg.addColorStop(1, 'rgba(80,160,208,0.82)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(pond.x, babyY - 8, 132, 24, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(pond.x, babyY - 8, 132, 24, 0, 0.12, Math.PI - 0.12); ctx.stroke();
    ctx.restore();
    const bscale = m.phase === 'ready' ? 1 : easeBack(seg(p, 0.01, 0.10));
    bubbleMark(ctx, babyX + 56, babyY - babyH - 18 + Math.sin(t * 5) * 5, '!', 0.95 * bscale, '#ff8a3c');
    if (calm > 0.2) { ctx.save(); ctx.globalAlpha = 0.85 * Math.max(0, Math.sin(t * 6)); droplets(ctx, pond.x - 44, babyY - 8, 5, 46, t, '#bfe8ff'); ctx.restore(); }
  }

  // 고리 로프 (구조차 앞 → 아기)
  if (hookT > 0 && pull < 1) {
    const hx = babyX - 8, hy = babyY - babyH * 0.58;
    const vx = truckX - 78, vy = truckY - 74 + truckBob;
    const ex = lerp(vx, hx, hookT), ey = lerp(vy, hy, hookT) - Math.sin(hookT * Math.PI) * 48;
    ctx.save();
    ctx.strokeStyle = '#6c7682'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.quadraticCurveTo((vx + ex) / 2, (vy + ey) / 2 + 24 + Math.sin(t * 10) * 3, ex, ey); ctx.stroke();
    ctx.strokeStyle = '#e6edf5'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 9]); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    ringFx(ctx, ex, ey, 15, '#ffd23c', 5);
    ringFx(ctx, ex, ey, 9 + Math.sin(t * 12) * 2, '#fff3b0', 3);
  }
  // 물 밖으로 나오는 순간 물보라
  if (p > 0.58 && p < 0.86) {
    const sp = seg(p, 0.60, 0.76);
    if (sp > 0 && sp < 1) {
      ctx.save(); ctx.globalAlpha = 1 - sp;
      droplets(ctx, pond.x - 10, pond.y + 18, 10, 100 + sp * 60, t);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(pond.x, pond.y + 26, 70 + sp * 110, 16 + sp * 26, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  // 구조차 + 흙먼지 + 속도선
  if (truckMoving) for (let i = 0; i < 3; i++) dustPuff(ctx, truckX + 66 + i * 26, truckY + 4, 24 - i * 5, 0.35 * (1 - drive * 0.4));
  m.drawVehicleAt(ctx, truckX, truckY + truckBob, 150, { flip: true, bob: false, rot: truckMoving ? Math.sin(t * 18) * 0.012 : 0 });
  if (truckMoving) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) { const yy = truckY - 108 + k * 26; ctx.beginPath(); ctx.moveTo(truckX + 100 + k * 14, yy); ctx.lineTo(truckX + 48 + k * 8, yy); ctx.stroke(); }
    ctx.restore();
  }

  // 재회: 빛무리 · 하트 · 반짝임
  if (meet > 0) {
    softGlow(ctx, (parent.x + babyX) / 2, 470, 215, '255,236,170', 0.5 * meet);
    heartsFloat(ctx, parent.x - 80, parent.y - 210, t, 6, 58, 110 * meet + 40, 30);
    for (let i = 0; i < 4; i++) sparkle(ctx, parent.x - 170 + i * 56 + Math.sin(t * 3 + i) * 12, 430 - (i % 2) * 44 - meet * 20, 16 + 6 * Math.sin(t * 7 + i), '#fff2a8', t + i);
    if (meet > 0.5) ringFx(ctx, (parent.x + babyX) / 2, 500, 40 + (meet - 0.5) * 240, 'rgba(255,246,190,0.55)', 5);
  }
  // 상시 반짝임 (풀꽃 위)
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2.2 + i);
    star4(ctx, 110 + i * 265 + Math.sin(t * 0.9 + i) * 14, 420 + (i % 2) * 70, 7 + 2 * Math.sin(t * 4 + i), '#fff7c2', t * 0.5 + i);
    ctx.restore();
  }
}


function drawA2(m, ctx, p, t) {
  // 카메라: 발자국을 따라 부드럽게 다가갔다가(0.06~0.56) 발견 순간 살짝 당기고, 끝나면 전체 보기로 복귀
  const zIn = easeInOut(seg(p, 0.06, 0.56));
  const zPop = easeOut(seg(p, 0.56, 0.70));
  const zOut = easeInOut(seg(p, 0.76, 1.0));
  const cam = camClamp(1 + 0.09 * zIn + 0.07 * zPop - 0.16 * zOut, 640, 430 + 46 * zIn + 16 * zPop - 62 * zOut);

  const split = easeInOut(seg(p, 0.56, 0.72));       // 풀숲이 갈라짐
  const emerge = easeBack(seg(p, 0.56, 0.74));       // 아기 등장
  const hopOut = easeOut(seg(p, 0.58, 0.80));        // 폴짝 뛰어나옴
  const meet = easeInOut(seg(p, 0.80, 1.0));         // 보호자에게 달려감
  const findK = seg(p, 0.56, 0.76);
  const wig = 1 - seg(p, 0.56, 0.62);
  const bushY = 598, bushH = 200;

  ctx.save();
  applyCam(ctx, cam);
  if (!missionBg(m, ctx, 'mg_bg_a2')) skyScene(ctx, 380, '#8fd0ff', '#d4f0ff', '#fff2d8', '#7fc36a', '#4f9f4a');
  softGlow(ctx, 700, 120, 320, '255,248,200', 0.34);
  butterfly(ctx, 320 + Math.sin(t * 0.9) * 36, 300 + Math.sin(t * 1.2) * 20, t, '#ffe08a');

  // 발자국 단서 — 준비 단계부터 보이고, 찾은 뒤에는 서서히 옅어짐 (가운데 풀숲 뒤로 이어짐)
  const prints = [[560, 600, -0.35], [590, 566, -0.48], [614, 538, -0.32], [630, 512, -0.46], [642, 492, -0.28]];
  for (let i = 0; i < prints.length; i++) {
    const glow = (0.72 + 0.28 * Math.sin(t * 5 - i * 0.8)) * (1 - findK * 0.6);
    footprint(ctx, prints[i][0], prints[i][1], prints[i][2], 50, glow);
  }

  // 보호자 트리케라 — 왼쪽에서 아기를 찾아 달려옴
  const parK = easeOut(seg(p, 0.78, 0.95));
  if (parK > 0) {
    const parX = lerp(-150, 262, parK);
    shadowBlob(ctx, parX, 592, 112, 22, 0.22);
    drawSpriteSkew(m, ctx, 'isl_glb_trike_0', parX, 588, 300, {
      skewX: Math.sin(t * 9) * 0.025 * (1 - parK) + Math.sin(t * 2.2) * 0.02,
      extraY: Math.abs(Math.sin(t * 7)) * 8 * (1 - parK * 0.5),
    });
  }

  // 양옆 풀숲
  drawBushSplit(m, ctx, 398, 578, 158, 0, t, 0.5);
  drawBushSplit(m, ctx, 1005, 572, 148, 0, t + 0.7, 0.5);

  // 가운데 풀숲 뒤에 숨은 아기 — 발견 전에는 꼭대기 볏만 살짝 보임
  let bx, by, bh, brot;
  if (split <= 0.001) {
    bx = 640 + Math.sin(t * 11) * 2.5 * wig;
    by = 596 - Math.abs(Math.sin(t * 6)) * 5 * wig;
    bh = 210;   // 풀숲 꼭대기 위로 아기 볏이 살짝 보임
    brot = Math.sin(t * 8) * 0.015 * wig;
    // 아기(뒤) → 가운데 풀숲(앞)
    m.drawImgBottom(ctx, 'mg_baby_dino', bx, by, bh, { rot: brot });
    drawBushSplit(m, ctx, 640, bushY, bushH, 0, t, wig);
    // 풀숲이 흔들리며 나는 잎사귀 몇 장
    for (let i = 0; i < 3; i++) {
      const u = ((t * 0.9 + i * 0.33) % 1);
      ctx.save(); ctx.globalAlpha = (1 - u) * 0.8 * wig;
      ctx.translate(600 + i * 36 + Math.sin(t * 5 + i) * 14, 440 - u * 60);
      ctx.rotate(t * 3 + i); ctx.fillStyle = i % 2 ? '#8fd86c' : '#6fc35a';
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 5, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  } else {
    drawBushSplit(m, ctx, 640, bushY, bushH, split, t, 0);
    // 갈라질 때 튀어나가는 잎사귀
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i - 3.5) * 0.36;
      const d = split * (70 + (i % 3) * 34);
      ctx.save(); ctx.globalAlpha = (1 - split) * 0.9 + 0.1;
      ctx.translate(640 + Math.cos(a) * d, 470 + Math.sin(a) * d + split * split * 80);
      ctx.rotate(a + split * 5 + i);
      ctx.fillStyle = i % 2 ? '#8fd86c' : '#6fc35a';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    bx = lerp(640, 492, meet);
    by = 600 - hopOut * 34 - Math.abs(Math.sin(meet * Math.PI * 2.5)) * 22 * (1 - meet * 0.3);
    bh = 210 * clamp(0.72 + 0.34 * emerge, 0, 1.06);
    brot = Math.sin(hopOut * Math.PI) * 0.05 + Math.sin(t * 8) * 0.02 * findK;
    shadowBlob(ctx, bx, by + 2, 56, 12, 0.2 * clamp(findK * 1.4, 0, 1));
    m.drawImgBottom(ctx, 'mg_baby_dino', bx, by, bh, { rot: brot, scaleY: 1 + Math.sin(t * 9) * 0.03 * findK });
    if (findK > 0) {
      softGlow(ctx, bx, by - 90, 170, '255,244,190', 0.45 * findK);
      sparkTrail(ctx, bx, by - 90, 118, t, 6, '#fff2a8', 13, 2.6);
    }
  }
  // 재회 하트
  if (meet > 0.25) {
    const a = (meet - 0.25) / 0.75;
    heartsFloat(ctx, (bx + 262) / 2 + 40, 410, t, 5, 46, 90 * a + 30, 26);
    for (let i = 0; i < 3; i++) sparkle(ctx, 360 + i * 60, 380 - i * 26, 15 + 5 * Math.sin(t * 7 + i), '#fff2a8', t + i);
  }
  ctx.restore();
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
  if (!missionBg(m, ctx, 'mg_bg_a4')) skyScene(ctx, 430, '#a8dcff', '#dff2ff', '#fff2da', '#a7e189', '#7ccb68');
  // 타임라인: ① 구급차 출동 → ② 의사 모자 → ③ 반짝반짝 치료 → ④ 건강! 점프·미소 (병원 공포 표현 없음)
  const arrive = easeInOut(seg(p, 0.10, 0.44));
  const capK = seg(p, 0.44, 0.60);
  const capPop = easeBack(seg(p, 0.44, 0.60));
  const heal = easeInOut(seg(p, 0.58, 0.82));
  const jump = easeOut(seg(p, 0.82, 1.0));
  const sick = 1 - heal;
  const ambMoving = arrive > 0 && arrive < 1;
  const ambX = lerp(1420, 505, arrive);
  const ambY = 606;
  const dY = 596, dH = 192;
  const dX = 300;

  softGlow(ctx, 980, 90, 300, '255,248,210', 0.32);
  butterfly(ctx, 180 + Math.sin(t * 0.8) * 30, 300 + Math.cos(t) * 18, t, '#ffd05a');

  // 아픈 아기 공룡 위치 (회복 후 병원 쪽으로 폴짝)
  const hx = lerp(dX, 470, jump);
  const hopY = Math.abs(Math.sin(jump * Math.PI * 2.5)) * 26 * (1 - jump * 0.25);
  const bx = hx, by = dY - hopY;
  const shiver = Math.sin(t * 20) * 1.6 * sick;
  shadowBlob(ctx, bx, dY + 3, 66, 13, 0.22 - jump * 0.05);

  // 구급차 (왼쪽을 향해 달려오는 아기 구급차) + 빨강/파랑 사이렌
  if (arrive > 0) {
    if (ambMoving) for (let i = 0; i < 3; i++) dustPuff(ctx, ambX + 92 + i * 26, ambY + 4, 24 - i * 5, 0.35 * (1 - arrive * 0.4));
    shadowBlob(ctx, ambX, ambY + 3, 104, 18, 0.22);
    m.drawImgBottom(ctx, 'v64_ambulance', ambX, ambY + (ambMoving ? Math.sin(t * 16) * 2.5 : 0), 178, { rot: ambMoving ? Math.sin(t * 18) * 0.01 : 0 });
    const sirenOn = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(t * 9)), 2);
    const redNow = Math.sin(t * 9) > 0;
    softGlow(ctx, ambX - 26, ambY - 168, 60, redNow ? '255,90,90' : '90,160,255', 0.55 * sirenOn);
    softGlow(ctx, ambX + 18, ambY - 172, 46, redNow ? '90,160,255' : '255,90,90', 0.45 * sirenOn);
  }

  // 아기 공룡 (시무룩: 살짝 기울고 떨림 → 회복되면 반듯)
  ctx.save();
  ctx.translate(bx + shiver, by);
  ctx.rotate(0.045 * sick + Math.sin(t * 2.2) * 0.01 * sick - jump * 0.02 * Math.sin(t * 10));
  const squeeze = 1 - 0.035 * sick + 0.04 * Math.sin(t * 9) * jump;
  m.drawImgBottom(ctx, 'mg_baby_dino', 0, 0, dH, { scaleX: 1 / squeeze, scaleY: squeeze });
  ctx.restore();

  // 반창고 + 별표(무섭지 않은 어지럼 별 3개) — 치료되며 사라짐
  bandAid(ctx, bx + 28, by - dH * 0.50, 42, -0.42, clamp(sick * 1.3, 0, 1));
  if (sick > 0.02) {
    for (let i = 0; i < 3; i++) {
      const a = t * 2.2 + i * (TAU / 3);
      star4(ctx, bx + Math.cos(a) * 44, by - dH - 2 + Math.sin(a) * 10, 11 * sick, i % 2 ? '#ffb347' : '#ffd86b', a);
    }
  }

  // 치료 반짝임: 은은한 초록빛 기둥 + 위로 솟는 별가루 + 동심원 파동
  if (heal > 0 && jump < 1) {
    const g = ctx.createLinearGradient(0, by - 260, 0, by);
    g.addColorStop(0, 'rgba(170,255,205,0)');
    g.addColorStop(1, 'rgba(170,255,205,' + (0.28 * heal * (1 - jump)) + ')');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx - 95, by - 260, 190, 260, 40) : ctx.rect(bx - 95, by - 260, 190, 260); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.8 + i * 0.17) % 1;
      star4(ctx, bx - 80 + i * 32 + Math.sin(t * 4 + i) * 8, by - u * 240, 9 * (0.6 + 0.5 * Math.sin(u * Math.PI)) * heal, i % 2 ? '#fff2a8' : '#c8ffe0', t + i);
    }
    if (heal < 1) ringFx(ctx, bx, by - 90, 70 + heal * 110, 'rgba(190,255,220,' + (0.6 * (1 - heal) + 0.15) + ')', 5);
  }

  // 의사 모자 (머리 위에 톡 나타나 회복까지 함께)
  doctorCap(ctx, bx + 10, by - dH - 6 - (1 - capPop) * 26 + Math.sin(t * 2.4) * 2, capPop, Math.sin(t * 2) * 0.04);
  if (capK > 0.05 && capK < 0.85) sparkTrail(ctx, bx + 10, by - dH - 30, 56, t, 5, '#ffe066', 10, 4);

  // 건강해진 공룡: 점프·미소 반응 + 하트
  if (jump > 0) {
    softGlow(ctx, bx, by - dH * 0.5, 170, '255,246,200', 0.42 * (1 - jump * 0.4));
    heartsFloat(ctx, bx + 10, by - dH - 8, t, 5, 52, 120, 28);
    for (let i = 0; i < 4; i++) sparkle(ctx, bx - 90 + i * 58 + Math.sin(t * 3 + i) * 10, by - dH * 0.7 - (i % 2) * 40, 14 + 5 * Math.sin(t * 7 + i), '#fff2a8', t + i);
  }
  // 상시 풀꽃 반짝임
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.globalAlpha = 0.3 + 0.25 * Math.sin(t * 2.2 + i);
    star4(ctx, 160 + i * 290, 470 + (i % 2) * 60, 7 + 2 * Math.sin(t * 4 + i), '#fff7c2', t * 0.5 + i);
    ctx.restore();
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
  if (!missionBg(m, ctx, 'mg_bg_d2')) skyScene(ctx, 380, '#ffe6b0', '#ffefd0', '#fff6e2', '#e0c48c', '#cfa66a');
  // 타임라인: ① 흙 속 일부 드러난 화석 → ② 붓 왕복 솔질 + 흙먼지 → ③ 서서히 드러남 → ④ 빛무리 + 반짝임
  const dig = easeInOut(seg(p, 0.06, 0.80));
  const fin = easeOut(seg(p, 0.80, 0.92));
  const fx = 618, fy = 498, fw = 372, fh = fw * (275 / 426);   // 240
  const R = lerp(76, 330, dig);
  const running = m.phase !== 'ready';
  const brushOn = running && p < 0.86;

  softGlow(ctx, 980, 120, 320, '255,240,190', 0.3);

  // 완성 빛무리 (회전하는 부드러운 빛살)
  if (fin > 0) {
    softGlow(ctx, fx, fy, 260, '255,244,180', 0.55 * fin);
    ctx.save(); ctx.translate(fx, fy);
    for (let i = 0; i < 12; i++) {
      ctx.save(); ctx.rotate(t * 0.4 + i * (TAU / 12)); ctx.globalAlpha = 0.22 * fin;
      const g = ctx.createLinearGradient(0, 0, 300, 0);
      g.addColorStop(0, 'rgba(255,248,200,0.9)'); g.addColorStop(1, 'rgba(255,248,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(20, -14); ctx.lineTo(320, -50); ctx.lineTo(320, 50); ctx.lineTo(20, 14); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const pop = 1 + 0.055 * Math.sin(fin * Math.PI);
  shadowBlob(ctx, fx, fy + fh * 0.34, fw * 0.40, 26, 0.20);
  m.drawImg(ctx, 'mg_fossil_skeleton', fx, fy, fh, { scaleX: pop, scaleY: pop });

  // 흙 덮개: 유기적인 흙더미(바깥 blob)에서 구멍(안쪽 blob) 밖만 흙으로 덮어 화석이 서서히 드러남
  const coverA = clamp(1 - fin, 0, 1);
  if (coverA > 0.01) {
    const kNoise = (a) => 1 + 0.10 * Math.sin(3 * a + 1.3) + 0.06 * Math.sin(5 * a + 0.4) + 0.035 * Math.sin(7 * a + t * 0.9);
    const Ro = Math.max(R + 64, 268);
    const holePath = (dir) => {
      for (let j = 0; j <= 48; j++) {
        const i = dir > 0 ? j : 48 - j;
        const a = (i / 48) * TAU;
        const k = kNoise(a);
        const x = fx + Math.cos(a) * R * 1.18 * k, y = fy + Math.sin(a) * R * 0.82 * k;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    const outerPath = () => {
      for (let j = 0; j <= 56; j++) {
        const a = (j / 56) * TAU;
        const k = 1 + 0.08 * Math.sin(2 * a + 0.7) + 0.05 * Math.sin(5 * a + 2.1);
        const x = fx + Math.cos(a) * Ro * 1.16 * k, y = fy + Math.sin(a) * Ro * 0.80 * k;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    ctx.save();
    ctx.globalAlpha = coverA;
    ctx.beginPath(); outerPath(); holePath(1);
    const sg = ctx.createLinearGradient(0, fy - Ro * 0.8, 0, fy + Ro * 0.8);
    sg.addColorStop(0, 'rgba(226,190,140,0.97)'); sg.addColorStop(0.55, 'rgba(205,163,108,0.98)'); sg.addColorStop(1, 'rgba(180,138,86,0.98)');
    ctx.fillStyle = sg; ctx.fill('evenodd');
    ctx.clip('evenodd');
    // 흙 알갱이·자갈 (구멍 밖 흙더미에만)
    for (let i = 0; i < 54; i++) {
      const ang = i * 2.399, rad = Ro * (0.55 + 0.45 * ((i * 37) % 100) / 100);
      const sx = fx + Math.cos(ang) * rad * 1.10, sy = fy + Math.sin(ang) * rad * 0.76;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,236,196,0.35)' : i % 3 === 1 ? 'rgba(130,92,48,0.28)' : 'rgba(160,120,72,0.25)';
      ctx.beginPath(); ctx.ellipse(sx, sy, 5 + (i % 4) * 2.4, 3 + (i % 3) * 1.6, i % 5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // 구멍 테두리 부드러운 흙빛 림
    ctx.save(); ctx.globalAlpha = coverA;
    ctx.beginPath(); holePath(1); ctx.strokeStyle = 'rgba(255,235,196,0.9)'; ctx.lineWidth = 8; ctx.stroke();
    ctx.beginPath(); holePath(1); ctx.strokeStyle = 'rgba(110,74,34,0.35)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  }

  // 붓 솔질 (왕복) + 흙먼지 파티클
  if (brushOn) {
    const sw = t * 4.6;
    const bx = fx + Math.sin(sw) * fw * 0.34;
    const by = fy + Math.sin(sw * 0.5 + 0.4) * fh * 0.24 + 6;
    const brot = 0.52 + Math.cos(sw) * 0.26;
    ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#fff6dc'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(fx, fy + 4, fw * 0.34, fh * 0.24, 0, sw - 0.7, sw + 0.2); ctx.stroke(); ctx.restore();
    for (let k = 0; k < 3; k++) {
      const kk = ((t * 3.2 + k * 0.33) % 1);
      dustPuff(ctx, bx - 34 + k * 26, by + 22 + kk * 20, 26 + kk * 22, 0.42 * (1 - kk) * clamp(dig * 4, 0, 1));
    }
    paintBrush(ctx, bx, by, 116, brot);
  }
  // 흙먼지가 서서히 사라지며 날아가는 잔가루
  if (running && p > 0.10 && p < 0.94) {
    const a = (p < 0.80 ? 1 : 1 - (p - 0.80) / 0.14);
    for (let i = 0; i < 14; i++) {
      const ph = (t * 0.5 + i * 0.137) % 1;
      const ang = i * 2.1;
      ctx.save(); ctx.globalAlpha = 0.5 * a * (1 - ph);
      ctx.fillStyle = i % 2 ? '#e8c590' : '#f6dfb6';
      ctx.beginPath(); ctx.arc(fx + Math.cos(ang) * (90 + ph * 120), fy - 20 + Math.sin(ang) * (50 + ph * 70) - ph * 40, 4 + (i % 3) * 2, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  // 완성: 빛무리 링 + 별가루 + 반짝 스파클
  if (fin > 0) {
    ringFx(ctx, fx, fy, 120 + fin * 150, 'rgba(255,246,190,' + (0.55 * (1 - fin * 0.5)) + ')', 6);
    sparkTrail(ctx, fx, fy, 185, t, 8, '#fff2a8', 15, 2.4);
    for (let i = 0; i < 5; i++) sparkle(ctx, fx - 150 + i * 76 + Math.sin(t * 3 + i) * 10, fy - 90 + (i % 2) * 150, 14 + 6 * Math.sin(t * 7 + i), '#fff7c2', t + i);
  }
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
  // 카메라 웨이포인트: 전체 → 얼굴 → 발 → 꼬리 → 전체 (부드러운 줌·팬)
  const wps = [
    { at: 0.00, z: 1.00, fx: 640, fy: 400 },
    { at: 0.06, z: 1.00, fx: 640, fy: 400 },
    { at: 0.24, z: 1.52, fx: 748, fy: 300 },
    { at: 0.32, z: 1.52, fx: 748, fy: 300 },
    { at: 0.48, z: 1.52, fx: 640, fy: 524 },
    { at: 0.56, z: 1.52, fx: 640, fy: 524 },
    { at: 0.72, z: 1.52, fx: 505, fy: 445 },
    { at: 0.80, z: 1.52, fx: 505, fy: 445 },
    { at: 0.93, z: 1.00, fx: 640, fy: 400 },
    { at: 1.00, z: 1.00, fx: 640, fy: 400 },
  ];
  const c0 = camPath(wps, p);
  const cam = camClamp(c0.zoom, c0.fx, c0.fy);

  const wFace = seg(p, 0.10, 0.16) * (1 - seg(p, 0.28, 0.34));
  const wFeet = seg(p, 0.34, 0.40) * (1 - seg(p, 0.50, 0.56));
  const wTail = seg(p, 0.58, 0.64) * (1 - seg(p, 0.74, 0.80));
  const wSum = wFace + wFeet + wTail;
  const tx = wSum > 0.001 ? (wFace * 748 + wFeet * 640 + wTail * 505) / wSum : 640;
  const ty = wSum > 0.001 ? (wFace * 300 + wFeet * 540 + wTail * 445) / wSum : 400;
  const late = easeOut(seg(p, 0.84, 0.90));
  const look = Math.sin(t * 2.6) * late;
  const wag = Math.sin(t * 9) * (0.35 + 0.65 * Math.max(wTail, late));

  ctx.save();
  applyCam(ctx, cam);
  if (!missionBg(m, ctx, 'mg_bg_d5')) skyScene(ctx, 430, '#8fd0ff', '#d4f0ff', '#fff2d8', '#7fc36a', '#4f9f4a');
  softGlow(ctx, 640, 120, 380, '255,246,190', 0.32);

  // 큰 파라사우롤로푸스 (전면 등장 · 숨쉬기 + 두리번 + 꼬리 흔들기)
  shadowBlob(ctx, 640, 604, 150, 28, 0.24);
  const breathe = 1 + Math.sin(t * 2.2) * 0.016;
  drawSpriteSkew(m, ctx, 'isl_dino_para', 640 + look * 8, 600, 470, {
    skewX: look * 0.085 + wag * 0.035,
    scaleX: 1 + Math.sin(t * 1.8) * 0.012,
    scaleY: breathe + late * Math.abs(Math.sin(t * 6)) * 0.02,
    extraY: late * Math.abs(Math.sin(t * 6)) * 6,
  });
  // 풀꽃 위 반짝 (상시)
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.globalAlpha = 0.3 + 0.25 * Math.sin(t * 2 + i);
    star4(ctx, 300 + i * 230 + Math.sin(t * 0.8 + i) * 10, 560 + (i % 2) * 30, 7 + 2 * Math.sin(t * 4 + i), '#fff7c2', t * 0.5 + i);
    ctx.restore();
  }

  // 순차 조명·강조 (얼굴 → 발 → 꼬리)
  if (wSum > 0.001) {
    const w = clamp(wSum, 0, 1);
    const rr = 150 + 8 * Math.sin(t * 5);
    const sg = ctx.createRadialGradient(tx, ty, rr * 0.55, tx, ty, rr * 1.9);
    sg.addColorStop(0, 'rgba(12,20,10,0)');
    sg.addColorStop(0.55, 'rgba(12,20,10,' + (0.18 * w) + ')');
    sg.addColorStop(1, 'rgba(12,20,10,' + (0.46 * w) + ')');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, DW, DH);
    softGlow(ctx, tx, ty, rr * 1.45, '255,248,200', 0.40 * w);
    ringFx(ctx, tx, ty, rr, 'rgba(255,255,255,' + (0.9 * w) + ')', 7);
    ringFx(ctx, tx, ty, rr + 12, 'rgba(255,210,60,' + (0.85 * w) + ')', 4);
    sparkTrail(ctx, tx, ty, rr * 1.12, t, 6, '#fff2a8', 13 * w + 4, 2.8);
  }

  // 마무리: 활짝 두리번 + 꼬리 흔들기 + 하트/반짝임
  if (late > 0) {
    softGlow(ctx, 700, 360, 240, '255,246,200', 0.34 * late);
    heartsFloat(ctx, 790, 300, t, 5, 60, 110, 28);
    for (let i = 0; i < 5; i++) sparkle(ctx, 420 + i * 95 + Math.sin(t * 3 + i) * 10, 260 + (i % 2) * 180, 14 + 6 * Math.sin(t * 7 + i), '#fff7c2', t + i);
    // 꼬리 살랑살랑 표시
    ctx.save(); ctx.globalAlpha = 0.6 * late; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      const off = Math.sin(t * 9 + k * 1.4) * 8;
      ctx.beginPath(); ctx.arc(430, 470 + off, 36 + k * 16, -0.9, 0.2); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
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
