// v5.0 미니게임 — D. 공룡 탐험대 (5미션): explore.js
// D-1 공룡 발자국 따라가기 · D-2 화석 발굴(손가락 스크래치) · D-3 공룡 뼈 조각 맞추기 · D-4 초식·육식 공룡 구분 · D-5 새로운 공룡 관찰
import { MissionBase, DW, DH } from '../base.js';
import { DINO_INFO, DIET_DINOS } from '../data.js';
import { sfx } from '../audio.js';

const TAU = Math.PI * 2;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function drawHills(ctx, y, c1, c2) {
  ctx.save();
  ctx.fillStyle = c2;
  ctx.beginPath(); ctx.moveTo(0, y + 80);
  for (let x = 0; x <= DW; x += 80) ctx.lineTo(x, y + Math.sin(x * 0.006) * 26 + Math.cos(x * 0.013) * 12);
  ctx.lineTo(DW, DH); ctx.lineTo(0, DH); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c1;
  ctx.beginPath(); ctx.moveTo(0, y + 100);
  for (let x = 0; x <= DW; x += 70) ctx.lineTo(x, y + 46 + Math.sin(x * 0.008 + 1.7) * 30 + Math.cos(x * 0.017) * 10);
  ctx.lineTo(DW, DH); ctx.lineTo(0, DH); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawJungleBg(M, ctx) {
  M.skyGrad(ctx, '#9ad8ff', '#d6efff', '#fff0d2', 290);
  M.cloud(ctx, 240, 110, 1.0, 0.8); M.cloud(ctx, 900, 100, 1.1, 0.8);
  drawHills(ctx, 270, '#79cf7c', '#57b064');
  M.grassGrad(ctx, 330, '#86d472', '#5cae55');
  // 크고 작은 정글 나무들 (배경)
  const trees = [[70, 560, 200], [260, 520, 150], [520, 500, 140], [780, 495, 150], [1020, 500, 150], [1210, 560, 190]];
  for (const [tx, ty, th] of trees) M.drawImgBottom(ctx, 'isl_tree_green', tx, ty, th, { rot: M.sway(M.t, tx), alpha: 0.95 });
}
function drawFootprint(ctx, x, y, s, rot, color, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.44, s * 0.62, 0, 0, TAU); ctx.fill();
  for (const [dx, dy, rr] of [[-0.44, -0.74, 0.24], [0, -0.9, 0.27], [0.44, -0.74, 0.24]]) {
    ctx.beginPath(); ctx.ellipse(dx * s, dy * s, rr * s, rr * s * 1.15, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
// 뼈 조각 그리기 (D-3)
function drawBone(ctx, type, x, y, s = 1, rot = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.globalAlpha = alpha;
  const bone = '#fff4dc', edge = '#b8a078', shade = '#e8d8b4';
  const line = (lw = 5) => { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; };
  if (type === 'skull') {
    ctx.fillStyle = bone;
    ctx.beginPath(); ctx.ellipse(-8, -4, 44, 38, 0, 0, TAU); ctx.fill(); line(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(10, -4, 58, 36, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a4a3a';
    ctx.beginPath(); ctx.ellipse(-12, -8, 12, 14, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(24, 22); ctx.lineTo(24, 30); ctx.moveTo(38, 22); ctx.lineTo(38, 30); ctx.moveTo(52, 22); ctx.lineTo(52, 30); ctx.stroke();
    ctx.strokeStyle = edge; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(26, 8, 10, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else if (type === 'spine') {
    for (let i = 0; i < 4; i++) {
      const vx = -54 + i * 36;
      ctx.fillStyle = i % 2 ? shade : bone;
      ctx.beginPath(); ctx.roundRect(vx - 14, -16, 30, 32, 10); ctx.fill(); line(4.5); ctx.stroke();
      ctx.fillStyle = bone;
      ctx.beginPath(); ctx.moveTo(vx - 6, -16); ctx.lineTo(vx + 2, -32); ctx.lineTo(vx + 10, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (type === 'ribs') {
    ctx.fillStyle = bone;
    ctx.beginPath(); ctx.roundRect(-10, -44, 20, 92, 10); ctx.fill(); line(4.5); ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = bone;
    for (let i = 0; i < 3; i++) {
      const ry = -30 + i * 24;
      ctx.beginPath(); ctx.moveTo(-6, ry); ctx.quadraticCurveTo(-52, ry - 8, -44, ry + 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, ry); ctx.quadraticCurveTo(52, ry - 8, 44, ry + 26); ctx.stroke();
    }
    ctx.strokeStyle = edge; ctx.lineWidth = 3.5;
    for (let i = 0; i < 3; i++) {
      const ry = -30 + i * 24;
      ctx.beginPath(); ctx.moveTo(-6, ry); ctx.quadraticCurveTo(-52, ry - 8, -44, ry + 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, ry); ctx.quadraticCurveTo(52, ry - 8, 44, ry + 26); ctx.stroke();
    }
  } else if (type === 'tail') {
    ctx.fillStyle = bone;
    ctx.beginPath(); ctx.moveTo(-58, -16); ctx.quadraticCurveTo(0, -30, 56, -2); ctx.quadraticCurveTo(20, 24, -58, 16); ctx.closePath(); ctx.fill(); line(4.5); ctx.stroke();
    ctx.strokeStyle = '#d8c69c'; ctx.lineWidth = 4;
    for (let i = -36; i <= 28; i += 22) { ctx.beginPath(); ctx.moveTo(i, -14); ctx.lineTo(i + 4, 14); ctx.stroke(); }
  }
  ctx.restore();
}

// ============================================================
// D-1 공룡 발자국 따라가기
// ============================================================
const D1_FPS = [{ x: 360, y: 560, rot: -0.3 }, { x: 560, y: 630, rot: 0.15 }, { x: 790, y: 550, rot: -0.2 }, { x: 990, y: 620, rot: 0.25 }];

export class ExploreFootprints extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.nextIdx = 0;
    this.revealed = false;
    this.carX = 200; this.disp = 200;
    this.fpPop = [0, 0, 0, 0];
    this.revealAnim = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() { return this.coreButtons([]); }
  carPos() { return { x: this.disp, y: 600 }; }
  update(dt) {
    const tx = this.nextIdx > 0 ? D1_FPS[this.nextIdx - 1].x - 110 : 200;
    this.carX = tx;
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 5);
    for (let i = 0; i < 4; i++) if (this.fpPop[i] > 0) this.fpPop[i] = Math.max(0, this.fpPop[i] - dt * 2);
    if (this.revealed) this.revealAnim = Math.min(1, this.revealAnim + dt * 2.5);
  }
  onSpecial(act) {
    if (act === 'special_boost') {
      if (this.nextIdx < 4) {
        const f = D1_FPS[this.nextIdx];
        this.sparkBurst(f.x, f.y - 30, 12, '#ffe066', 150);
        this.popup(this.v81 ? '✨ 반짝!' : '✨ 반짝반짝! 이 발자국이야!', f.x, f.y - 130, '#b06a00');
        this.hub.say(this.v81 ? '반짝!' : '반짝이는 다음 발자국을 터치해요!', { sfx: 'sparkle' });
      } else this.hub.say(this.v81 ? '다 찾았어!' : '벌써 다 찾았어요!', { sfx: 'tap' });
      return true;
    }
    return false;
  }
  onDown(x, y) {
    if (this.done) return;
    for (let i = 0; i < 4; i++) {
      const f = D1_FPS[i];
      if (Math.hypot(x - f.x, y - f.y) <= 78) {
        if (i === this.nextIdx) {
          this.nextIdx++;
          this.fpPop[i] = 1;
          this.sparkBurst(f.x, f.y - 20, 10, '#ffe066', 130);
          this.popup(`쿵! ${this.nextIdx}/4`, f.x, f.y - 110, '#7a4a1a');
          this.hub.say(`쿵! ${this.nextIdx}/4!`, { sfx: 'thud' });
          this.carX = f.x - 110;
          if (this.nextIdx >= 4) this.reveal();
        } else if (i > this.nextIdx) {
          this.popup('차례대로!', f.x, f.y - 100, '#8a5a2a');
          this.hub.say(this.v81 ? '반짝부터!' : '발자국은 반짝이는 순서대로 따라가요! 다음 발자국을 터치해요!', { sfx: 'oops' });
        } else {
          this.hub.say(this.v81 ? '찾은 거!' : '이미 찾은 발자국이에요! 다음 발자국을 찾아요!', { sfx: 'tap' });
        }
        return;
      }
    }
    this.hub.say(this.v81 ? '발자국!' : '발자국을 터치해요! 👣', { sfx: 'tap' });
  }
  reveal() {
    if (this.revealed) return;
    this.revealed = true;
    this.revealAnim = 0;
    const info = DINO_INFO.stego;
    this.sparkBurst(1040, 420, 22, '#ffe066', 180);
    this.heartBurst(1040, 420, 10);
    if (this.v81) {
      this.hub.say('찾았다!', { sfx: 'happy' });
      this.complete('스테고 발견!', { encyclopedia: ['stego'] });
      return;
    }
    this.hub.say(`${info.name}! ${info.trait}`, { mp3Key: info.voiceName, sfx: 'happy', ms: 4200 });
    setTimeout(() => { if (this.hub && !this.disposed && this.done) this.hub.say(info.trait, { mp3Key: info.voiceTrait, ms: 3600 }); }, 1600);
    this.complete(`${info.name}을 발견했어요! 도감에 등록!`, { encyclopedia: ['stego'] });
  }
  onAction() {}
  getProgress() { return this.nextIdx / 4; }
  getProgressLabel() { return this.done ? '발견!' : `${this.nextIdx}/4`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'follow', done: this.done, progress: +this.getProgress().toFixed(3), nextIdx: this.nextIdx, found: this.nextIdx, revealed: this.revealed };
  }
  draw(ctx) {
    drawJungleBg(this, ctx);
    // 숲길 (구불구불한 흙길)
    ctx.save();
    ctx.strokeStyle = '#c9a670'; ctx.lineWidth = 150; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(60, 650); ctx.quadraticCurveTo(400, 700, 620, 610); ctx.quadraticCurveTo(860, 520, 1180, 640); ctx.stroke();
    ctx.strokeStyle = '#d9ba86'; ctx.lineWidth = 124;
    ctx.beginPath(); ctx.moveTo(60, 650); ctx.quadraticCurveTo(400, 700, 620, 610); ctx.quadraticCurveTo(860, 520, 1180, 640); ctx.stroke();
    ctx.restore();
    // 발자국 4개
    for (let i = 0; i < 4; i++) {
      const f = D1_FPS[i];
      const found = i < this.nextIdx;
      const isNext = i === this.nextIdx && !this.done;
      const pop = this.fpPop[i];
      if (isNext) {
        const pulse = 1 + Math.sin(this.t * 5) * 0.1;
        ctx.save(); ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.ellipse(f.x, f.y, 76 * pulse, 66 * pulse, 0, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 6; ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.ellipse(f.x, f.y, 74, 64, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        if (this.v81) {
          this.goalRing(ctx, f.x, f.y, 84, 72, '255,224,90');
          this.goalTag(ctx, '여기', f.x, f.y - 78);
        } else {
          this.text(ctx, '👇 여기!', f.x, f.y - 90 - Math.abs(Math.sin(this.t * 5)) * 8, 26, '#b06a00', { stroke: '#fff', strokeW: 6 });
        }
      }
      drawFootprint(ctx, f.x, f.y, 74 * (1 + pop * 0.3), f.rot, found ? '#7a4e22' : '#6a4420', found ? 1 : 0.85);
      if (found) {
        this.drawStar(ctx, f.x + 46, f.y - 44, 14, '#7ee08a', '#2f8a4a');
        this.text(ctx, `${i + 1}`, f.x, f.y + 58, 24, '#2f7a3a', { stroke: '#fff', strokeW: 5 });
      }
    }
    // 숨은 공룡 자리 (오른쪽 큰 덤불 뒤)
    const bx = 1060, by = 640;
    if (!this.revealed) {
      this.drawImgBottom(ctx, 'isl_bush', bx, by, 150);
      this.bubble(ctx, bx, by - 160, this.v81 ? '❓' : '❓ 누가 숨어 있을까?', { size: 22, border: '#ffd280' });
    } else {
      const k = this.revealAnim;
      const hop = Math.abs(Math.sin((this.t - this.doneAt) * 7)) * 26;
      this.groundShadow(ctx, bx, by + 2, 96, 22, 0.24);
      this.drawImgBottom(ctx, 'isl_dino_stego', bx, by + 6 - hop, 196 * (0.7 + 0.3 * k), { rot: Math.sin(this.t * 4) * 0.05 });
      this.bubble(ctx, bx, by - 226 - hop, this.v81 ? '스테고! 🦕✨' : `${DINO_INFO.stego.name}! 🦕✨`, { size: 24, border: '#9ee3ac' });
    }
    // 탐험차
    this.drawVehicleAt(ctx, this.disp, 700, this.vehicle.h * 0.86);
    // 안내 배너
    if (this.v81) {
      this.rr(ctx, 490, 92, 300, 52, 26, 'rgba(255,255,255,.94)', '#ffd76a', 4);
      this.text(ctx, '👣 발자국', 640, 119, 23, '#5a3a14');
    } else {
      this.rr(ctx, 400, 92, 480, 52, 26, 'rgba(255,255,255,.94)', '#ffd76a', 4);
      this.text(ctx, '👣 반짝이는 발자국을 순서대로 터치해요!', 640, 119, 23, '#5a3a14');
    }
  }
}

// ============================================================
// D-2 화석 발굴 (Canvas 스크래치 — 손가락으로 흙을 실제로 쓸어내기)
// ============================================================
const D2_BOX = { x: 300, y: 270, w: 680, h: 330 };

export class ExploreFossil extends MissionBase {
  constructor(cfg) { super(cfg); this.initMask(); this.initState(); }
  initMask() {
    this.mask = document.createElement('canvas');
    this.mask.width = D2_BOX.w; this.mask.height = D2_BOX.h;
    this.mctx = this.mask.getContext('2d', { willReadFrequently: true });
  }
  initState() {
    this.cleared = 0;
    this.revealed = false;
    this.revealAnim = 0;
    this.digMoves = 0;
    this.paintMask();
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  paintMask() {
    const c = this.mctx, w = D2_BOX.w, h = D2_BOX.h;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#b07a40'); g.addColorStop(0.5, '#9a6a36'); g.addColorStop(1, '#82582a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // 흙결·자갈 (결정적 랜덤)
    let seed = 20261229;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 260; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 7;
      c.fillStyle = rnd() < 0.5 ? 'rgba(60,38,14,.25)' : 'rgba(220,180,120,.22)';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    for (let i = 0; i < 16; i++) {
      const x = rnd() * w, y = rnd() * h, rx = 18 + rnd() * 26;
      c.fillStyle = 'rgba(120,92,58,.55)'; c.strokeStyle = 'rgba(60,38,14,.35)'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, y, rx, rx * 0.66, rnd() * 3, 0, TAU); c.fill(); c.stroke();
    }
    // 윗면 밝은 흙
    const g2 = c.createLinearGradient(0, 0, 0, 90);
    g2.addColorStop(0, 'rgba(230,196,140,.4)'); g2.addColorStop(1, 'rgba(230,196,140,0)');
    c.fillStyle = g2; c.fillRect(0, 0, w, 90);
    // 쓸어내는 방법 안내 (v8.1: 2~4글자)
    c.fillStyle = 'rgba(255,255,255,.62)'; c.font = '900 40px "Jua", system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText(this.v81 ? '👆 쓸어!' : '✋ 손가락으로 흙을 쓸어내요!', w / 2, h / 2 + 12);
  }
  mkButtons() { return this.coreButtons([]); }
  carPos() { return { x: 640, y: 240 }; }
  update(dt) {
    if (this.revealed) this.revealAnim = Math.min(1, this.revealAnim + dt * 2.2);
  }
  eraseAt(x, y, r = this.v81 ? 84 : 66) {
    const lx = x - D2_BOX.x, ly = y - D2_BOX.y;
    if (lx < -20 || lx > D2_BOX.w + 20 || ly < -20 || ly > D2_BOX.h + 20) return;
    const c = this.mctx;
    c.globalCompositeOperation = 'destination-out';
    const g = c.createRadialGradient(lx, ly, r * 0.35, lx, ly, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.68, 'rgba(0,0,0,0.92)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(lx, ly, r, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  measure() {
    const w = D2_BOX.w, h = D2_BOX.h;
    let data;
    try { data = this.mctx.getImageData(0, 0, w, h).data; } catch (_) { return; }
    let clear = 0, total = 0;
    for (let y = 5; y < h; y += 10) for (let x = 5; x < w; x += 10) { total++; if (data[(y * w + x) * 4 + 3] < 70) clear++; }
    this.cleared = total ? clear / total : 0;
    if (!this.revealed && this.cleared >= (this.v81 ? 0.66 : 0.8)) this.revealFossil();
  }
  onDown(x, y) {
    if (this.done) return;
    this.digMoves++;
    this.eraseAt(x, y);
    this.dustPuff(x, y + 10, 5, '#b5834a');
    if (this.v81) sfx('thud');
    this.measure();
  }
  onMove(x, y) {
    if (this.done || !this.pointer.down) return;
    this.digMoves++;
    this.eraseAt(x, y);
    if (this.v81 && this.digMoves % 7 === 0) sfx('whoosh');
    if (this.digMoves % 3 === 0) { this.dustPuff(x, y + 10, 3, '#b5834a'); this.measure(); }
  }
  onUp() { if (!this.done) this.measure(); }
  onSpecial(act) {
    if (act === 'special_boost') {
      if (this.done) return true;
      // 부스트: 가운데를 크게 한 번 쓸어내요!
      const cx = D2_BOX.x + D2_BOX.w * (0.3 + Math.random() * 0.4), cy = D2_BOX.y + D2_BOX.h * (0.3 + Math.random() * 0.4);
      this.eraseAt(cx, cy, 110);
      this.dustPuff(cx, cy, 14, '#b5834a');
      this.popup('💨 부우웅! 흙이 확!', cx, cy - 60, '#8a5a24');
      this.hub.say('부우웅! 흙을 크게 쓸어냈어요!', { sfx: 'whoosh' });
      this.measure();
      return true;
    }
    return false;
  }
  revealFossil() {
    if (this.revealed) return;
    this.revealed = true;
    this.revealAnim = 0;
    const info = DINO_INFO.trex;
    this.sparkBurst(640, 430, 26, '#ffe066', 200);
    this.confettiBurst(640, 260, 60);
    if (this.v81) {
      this.hub.say('찾았다!', { sfx: 'happy' });
      this.complete('티라노 화석!', { encyclopedia: ['trex'] });
      return;
    }
    this.hub.say(`화석을 찾았어요! ${info.name}!`, { mp3Key: info.voiceName, sfx: 'happy', ms: 4000 });
    setTimeout(() => { if (this.hub && !this.disposed && this.done) this.hub.say(info.trait, { mp3Key: info.voiceTrait, ms: 3600 }); }, 1600);
    setTimeout(() => { if (this.hub && !this.disposed && this.done) this.measureFinal(); }, 500);
    this.complete(`화석을 찾았어요! ${info.name} 화석! 도감에 등록!`, { encyclopedia: ['trex'] });
  }
  measureFinal() { this.cleared = 1; }
  onAction() {}
  getProgress() { return this.revealed ? 1 : clamp(this.cleared / 0.8, 0, 1); }
  getProgressLabel() { return this.done ? '발굴!' : `${Math.round(this.getProgress() * 100)}%`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'dig', done: this.done, progress: +this.getProgress().toFixed(3), cleared: +this.cleared.toFixed(3), digMoves: this.digMoves, revealed: this.revealed };
  }
  draw(ctx) {
    // 발굴 현장 배경
    this.skyGrad(ctx, '#9ad8ff', '#d6efff', '#fff0d2', 230);
    drawHills(ctx, 200, '#8fd97a', '#69bc62');
    this.grassGrad(ctx, 250, '#c9ae7a', '#a9854f');
    // 나무 그늘
    this.drawImgBottom(ctx, 'isl_tree_green', 120, 330, 190, { rot: this.sway(this.t, 120) });
    this.drawImgBottom(ctx, 'isl_tree_green', 1180, 340, 200, { rot: this.sway(this.t, 1180) });
    this.text(ctx, this.v81 ? '⛏️ 화석 발굴' : '⛏️ 공룡 화석 발굴 현장', 640, 118, 32, '#5a3a14', { stroke: '#fff', strokeW: 8 });
    if (this.v81) this.goalTag(ctx, '쓸어내!', 640, 236);
    else this.text(ctx, '👆 손가락으로 흙을 꾹꾹 쓸어내 봐요!', 640, 166, 24, '#6a4a1a', { stroke: '#fff', strokeW: 6 });

    // 발굴 상자 테두리 (나무)
    const bx = D2_BOX.x, by = D2_BOX.y, bw = D2_BOX.w, bh = D2_BOX.h;
    this.rr(ctx, bx - 18, by - 18, bw + 36, bh + 36, 26, '#8a5c2a', '#5e3c16', 6);
    this.rr(ctx, bx - 6, by - 6, bw + 12, bh + 12, 18, '#c9a26a');
    // 바닥(모래+화석) — 상자 안
    ctx.save();
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.clip();
    const sg = ctx.createLinearGradient(0, by, 0, by + bh);
    sg.addColorStop(0, '#f3e2bc'); sg.addColorStop(1, '#dcc290');
    ctx.fillStyle = sg; ctx.fillRect(bx, by, bw, bh);
    // 돌판
    ctx.fillStyle = '#e2cfa4'; ctx.strokeStyle = '#b99c68'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(640, 446, 300, 138, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // 화석 (under dirt)
    this.drawImg(ctx, 'mg_fossil_skeleton', 640, 436, 286);
    // ---- 흙 마스크 ----
    const a = this.revealed ? Math.max(0, 1 - this.revealAnim) : 1;
    if (a > 0.01) {
      ctx.save(); ctx.globalAlpha = a;
      ctx.drawImage(this.mask, bx, by, bw, bh);
      ctx.restore();
    }
    // v8.1: 흙 위 반짝이는 자리 표시 (여기를 쓸면 화석이 드러나요)
    if (this.v81 && !this.revealed) {
      const spots = [[440, 366], [640, 462], [840, 370]];
      for (let i = 0; i < spots.length; i++) {
        const k = 0.5 + 0.5 * Math.sin(this.t * 4.2 + i * 1.4);
        ctx.save(); ctx.globalAlpha = 0.35 + 0.6 * k;
        this.drawStar(ctx, spots[i][0], spots[i][1], 15 + 7 * k, '#fff3a8', '#e0b040');
        ctx.restore();
      }
    }
    // 반짝이 (발견 직후)
    if (this.revealed && this.revealAnim > 0) {
      const k = this.revealAnim;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k) * 0.8;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    }
    ctx.restore();

    // 발견 후: 공룡 등장 + 이름
    if (this.revealed) {
      const hop = Math.abs(Math.sin((this.t - this.doneAt) * 7)) * 18;
      this.drawImgBottom(ctx, 'isl_dino_trex', 1080, 630 - hop, 170 * (0.6 + 0.4 * this.revealAnim));
      this.bubble(ctx, 1000, 470 - hop, this.v81 ? '티라노! 🦖' : `${DINO_INFO.trex.name}! 🦖`, { size: 24, border: '#9ee3ac' });
      this.text(ctx, this.v81 ? '🦴 발견!' : '🦴 화석 완성! 도감에 등록했어요!', 640, 700, 28, '#2f7a3a', { stroke: '#fff', strokeW: 7 });
    }
    // 브러시 커서
    if (!this.done && this.pointer.x >= bx && this.pointer.x <= bx + bw && this.pointer.y >= by && this.pointer.y <= by + bh) {
      ctx.save(); ctx.globalAlpha = 0.6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(this.pointer.x, this.pointer.y, 62, 0, TAU); ctx.stroke(); ctx.restore();
    }
    // 진행률은 상단 DOM 게이지에 표시 (하단 버튼과 겹치지 않게 캔버스에는 그림 없음)
  }
}

// ============================================================
// D-3 공룡 뼈 조각 맞추기
// ============================================================
const D3_PIECES = [
  { id: 'skull', label: '머리뼈', home: { x: 230, y: 300 }, slot: { x: 520, y: 372 } },
  { id: 'spine', label: '등뼈', home: { x: 1040, y: 270 }, slot: { x: 640, y: 392 } },
  { id: 'ribs', label: '갈비뼈', home: { x: 260, y: 590 }, slot: { x: 640, y: 472 } },
  { id: 'tail', label: '꼬리뼈', home: { x: 1040, y: 590 }, slot: { x: 790, y: 452 } },
];

export class ExploreBones extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.pieces = D3_PIECES.map((p) => ({ ...p, x: p.home.x, y: p.home.y, placed: false, pop: 0 }));
    this.drag = null;      // { id, ox, oy, moved }
    this.selected = null;  // 탭으로 고른 조각
    this.snapAnim = 0;
    this.revealAnim = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() { return this.coreButtons([]); }
  carPos() { return { x: 640, y: 240 }; }
  placedCount() { return this.pieces.filter((p) => p.placed).length; }
  update(dt) {
    for (const p of this.pieces) if (p.pop > 0) p.pop = Math.max(0, p.pop - dt * 2.2);
    if (this.snapAnim > 0) this.snapAnim = Math.max(0, this.snapAnim - dt * 2.5);
    if (this.done) this.revealAnim = Math.min(1, this.revealAnim + dt * 2.4);
  }
  pieceAt(x, y) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      if (p.placed) continue;
      if (Math.hypot(x - p.x, y - p.y) <= 72) return p;
    }
    return null;
  }
  slotNear(p, x, y) { return Math.hypot(x - p.slot.x, y - p.slot.y) <= (this.v81 ? 132 : 104); }
  snap(p) {
    p.placed = true;
    p.x = p.slot.x; p.y = p.slot.y;
    p.pop = 1;
    this.selected = null;
    this.snapAnim = 1;
    this.sparkBurst(p.slot.x, p.slot.y, 14, '#ffe066', 150);
    this.popup(this.v81 ? '딱!' : `딱! ${p.label} 맞았어요!`, p.slot.x, p.slot.y - 90, '#2f7a3a');
    this.hub.say(this.v81 ? `딱! ${this.placedCount()}/4!` : `딱 맞았어요! ${this.placedCount()}/4`, { sfx: 'ding' });
    if (this.placedCount() >= 4) {
      this.confettiBurst(640, 240, 80);
      this.heartBurst(640, 420, 14);
      const info = DINO_INFO.trike;
      if (this.v81) { this.hub.say('맞췄다!', { sfx: 'happy' }); this.complete('트리케라 뼈 완성!', { encyclopedia: ['trike'] }); return; }
      this.hub.say(`${info.name}! ${info.trait}`, { mp3Key: info.voiceName, sfx: 'happy', ms: 4000 });
      setTimeout(() => { if (this.hub && !this.disposed && this.done) this.hub.say(info.trait, { mp3Key: info.voiceTrait, ms: 3600 }); }, 1600);
      this.complete(`뼈가 모두 딱 맞았어요! ${info.name}이에요! 도감에 등록!`, { encyclopedia: ['trike'] });
    }
  }
  onDown(x, y) {
    if (this.done) return;
    const p = this.pieceAt(x, y);
    if (p) {
      this.drag = { id: p.id, ox: x - p.x, oy: y - p.y, moved: false };
      this.selected = p.id;
      return;
    }
    if (this.selected) {
      const sp = this.pieces.find((q) => q.id === this.selected && !q.placed);
      if (sp && this.slotNear(sp, x, y)) { this.snap(sp); return; }
      this.selected = null;
    }
  }
  onMove(x, y) {
    if (!this.drag) return;
    const p = this.pieces.find((q) => q.id === this.drag.id && !q.placed);
    if (!p) { this.drag = null; return; }
    if (Math.hypot(x - (p.x + this.drag.ox), y - (p.y + this.drag.oy)) > 14) this.drag.moved = true;
    if (this.drag.moved) { p.x = clamp(x - this.drag.ox, 70, DW - 70); p.y = clamp(y - this.drag.oy, 120, DH - 130); }
  }
  onUp(x, y) {
    if (!this.drag) return;
    const d = this.drag; this.drag = null;
    const p = this.pieces.find((q) => q.id === d.id && !q.placed);
    if (!p) return;
    if (this.slotNear(p, p.x, p.y)) { this.snap(p); return; }
    if (d.moved) {
      // 실패 벌칙 없음: 살짝 돌아가며 친절 안내
      p.x = p.home.x; p.y = p.home.y;
      this.selected = null;
      this.popup(this.v81 ? '다시!' : '여기가 아니에요~', p.home.x, p.home.y - 80, '#8a5a2a');
      this.hub.say(this.v81 ? '반짝 자리!' : '반짝이는 빈 자리에 뼈를 끌어다 놓아요! 다시 해 볼까요?', { sfx: 'oops' });
    }
  }
  onSpecial(act) {
    if (act === 'special_boost') {
      const p = this.pieces.find((q) => !q.placed);
      if (p) {
        p.pop = 1;
        this.sparkBurst(p.slot.x, p.slot.y, 16, '#ffe066', 160);
        this.popup(this.v81 ? '✨ 여기!' : '✨ 여기에 놓아요!', p.slot.x, p.slot.y - 96, '#b06a00');
        this.hub.say(this.v81 ? '반짝!' : `${p.label}를 반짝이는 자리에 끌어다 놓아요!`, { sfx: 'sparkle' });
      }
      return true;
    }
    return false;
  }
  onAction() {}
  getProgress() { return this.placedCount() / 4; }
  getProgressLabel() { return this.done ? '발견!' : `${this.placedCount()}/4`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'puzzle', done: this.done, progress: +this.getProgress().toFixed(3), placed: this.placedCount(), pieces: this.pieces.map((p) => ({ id: p.id, placed: p.placed, x: Math.round(p.x), y: Math.round(p.y), slot: p.slot })) };
  }
  draw(ctx) {
    drawJungleBg(this, ctx);
    // 모래 바닥 작업대
    ctx.save(); ctx.fillStyle = '#e6cf9e'; ctx.beginPath(); ctx.ellipse(640, 470, 560, 260, 0, 0, TAU); ctx.fill(); ctx.restore();
    this.text(ctx, this.v81 ? '🦴 뼈 맞추기' : '🦴 공룡 뼈 조각을 끌어다 빈 자리에 놓아요!', 640, 116, 28, '#5a3a14', { stroke: '#fff', strokeW: 8 });
    // v8.1: 첫 번째 안 놓인 조각의 자리를 반짝이며 알려줘요
    if (this.v81 && !this.done) {
      const np = this.pieces.find((q) => !q.placed);
      if (np) { this.goalRing(ctx, np.slot.x, np.slot.y, 90, 68, '255,224,90'); this.goalTag(ctx, '여기', np.slot.x, np.slot.y - 82); }
    }
    // 골격 실루엣 (희미하게)
    const silA = this.done ? 0 : 0.16;
    if (silA > 0) this.drawImg(ctx, 'mg_fossil_skeleton', 640, 426, 300, { alpha: silA });
    // 빈 자리 (유령) — 다음 조각 자리는 반짝임
    for (const p of this.pieces) {
      if (p.placed) continue;
      const isSel = this.selected === p.id || (this.drag && this.drag.id === p.id);
      const pulse = 0.5 + Math.sin(this.t * 5) * 0.25;
      ctx.save();
      ctx.globalAlpha = isSel ? 0.55 + pulse * 0.3 : 0.4;
      ctx.strokeStyle = isSel ? '#ffb400' : '#b99c68'; ctx.lineWidth = 6; ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.ellipse(p.slot.x, p.slot.y, 82, 60, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      this.text(ctx, p.label, p.slot.x, p.slot.y + 78, 18, '#8a6a3a', { stroke: '#fff', strokeW: 4 });
    }
    // 놓인 조각
    for (const p of this.pieces) if (p.placed) {
      const s = 1 + p.pop * 0.2;
      drawBone(ctx, p.id, p.slot.x, p.slot.y, s);
    }
    // 아직 안 놓인 조각들 (작업대 위)
    for (const p of this.pieces) {
      if (p.placed) continue;
      const dragging = this.drag && this.drag.id === p.id && this.drag.moved;
      if (dragging) continue;
      const sel = this.selected === p.id;
      const bob = Math.sin(this.t * 3 + p.home.x) * 3;
      this.rr(ctx, p.x - 82, p.y - 66, 164, 132, 22, sel ? 'rgba(255,246,200,.95)' : 'rgba(255,255,255,.72)', sel ? '#ffb400' : '#d9c08a', 4);
      drawBone(ctx, p.id, p.x, p.y + bob, 1, sel ? Math.sin(this.t * 6) * 0.08 : 0);
      this.text(ctx, p.label, p.x, p.y + 78, 20, '#7a5a2a', { stroke: '#fff', strokeW: 4 });
    }
    // 끌고 있는 조각 (맨 위)
    if (this.drag && this.drag.moved) {
      const p = this.pieces.find((q) => q.id === this.drag.id);
      if (p && !p.placed) {
        this.rr(ctx, p.x - 82, p.y - 66, 164, 132, 22, 'rgba(255,246,200,.9)', '#ffb400', 4);
        drawBone(ctx, p.id, p.x, p.y, 1.04, 0.05);
      }
    }
    // 완성: 진짜 공룡 등장
    if (this.done) {
      const k = this.revealAnim;
      this.drawImg(ctx, 'mg_fossil_skeleton', 640, 420, 300, { alpha: 0.95 });
      const hop = Math.abs(Math.sin((this.t - this.doneAt) * 7)) * 22;
      this.drawImgBottom(ctx, 'isl_glb_trike_0', 1010, 640 - hop, 214 * (0.6 + 0.4 * k));
      this.bubble(ctx, 950, 410 - hop, this.v81 ? '트리케라! 🦖✨' : `${DINO_INFO.trike.name}! 🦖✨`, { size: 24, border: '#9ee3ac' });
    }
  }
}

// ============================================================
// D-4 초식공룡·육식공룡 구분
// ============================================================
export class ExploreDiet extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.queue = DIET_DINOS.slice();
    this.idx = 0;
    this.sortedCount = 0;
    this.wrongCount = 0;
    this.card = { x: 640, y: 400, tx: 640, ty: 400 };
    this.drag = null;      // { ox, oy, moved }
    this.selected = false;
    this.flyAnim = 0;
    this.flyTarget = null;
    this.hintSide = null; // v8.1: 오답 시 정답 바구니를 반짝 비춰 줌 (벌점 없음)
    this.hintT = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() { return this.coreButtons([]); }
  carPos() { return { x: 640, y: 240 }; }
  currentId() { return this.queue[this.idx] || null; }
  update(dt) {
    this.card.x += (this.card.tx - this.card.x) * Math.min(1, dt * 22);
    this.card.y += (this.card.ty - this.card.y) * Math.min(1, dt * 22);
    if (this.flyAnim > 0) this.flyAnim = Math.max(0, this.flyAnim - dt * 2.2);
    if (this.hintT > 0) this.hintT = Math.max(0, this.hintT - dt);
  }
  inLeft(x, y) { return x < 520 && y > 240; }
  inRight(x, y) { return x > 760 && y > 240; }
  dropAt(x, y) {
    const id = this.currentId();
    if (!id || this.done) return;
    const info = DINO_INFO[id];
    let choice = null;
    if (this.inLeft(x, y)) choice = 'herb';
    else if (this.inRight(x, y)) choice = 'carn';
    if (!choice) {
      this.card.tx = 640; this.card.ty = 400;
      this.selected = false;
      this.hub.say(this.v81 ? '바구니!' : '초식은 왼쪽 🌿 바구니, 육식은 오른쪽 🍖 바구니예요!', { sfx: 'tap' });
      return;
    }
    if (choice === info.diet) {
      this.sortedCount++;
      this.flyTarget = choice;
      this.flyAnim = 1;
      this.drag = null; this.selected = false;
      this.hintSide = null; this.hintT = 0;
      this.sparkBurst(x, y - 40, 14, '#ffe066', 150);
      this.popup(this.v81 ? '딱!' : '딱! 맞았어요!', x, y - 120, '#2f7a3a');
      this.hub.say(this.v81 ? (info.diet === 'herb' ? '🌿 풀!' : '🍖 고기!') : `${info.name}, 맞아요! ${info.diet === 'herb' ? '풀을 먹는 초식 공룡이에요!' : '고기를 먹는 육식 공룡이에요!'}`, { sfx: 'ding' });
      this.idx++;
      if (this.idx >= this.queue.length) {
        this.confettiBurst(640, 220, 90);
        this.heartBurst(640, 420, 14);
        this.complete(this.v81 ? '모두 나눴다! 똑똑해!' : '초식 공룡과 육식 공룡을 모두 나눴어요! 정말 똑똑해!', { dedupe: true });
      } else {
        this.card.x = 640; this.card.y = 340; this.card.tx = 640; this.card.ty = 400;
      }
    } else {
      this.wrongCount++;
      this.shake = 7;
      this.card.tx = 640; this.card.ty = 400;
      this.drag = null; this.selected = false;
      this.hintSide = info.diet; this.hintT = 2.4;
      const correct = info.diet === 'herb' ? '풀(🌿)을 먹는 초식' : '고기(🍖)를 먹는 육식';
      this.popup(this.v81 ? '앗!' : '앗! 다시 해 봐요!', 640, 290, '#b05a1a');
      this.hub.say(this.v81 ? (info.diet === 'herb' ? '🌿 풀!' : '🍖 고기!') : `${info.name}은(는) ${correct} 공룡이에요! 다시 해 볼까요?`, this.v81 ? { sfx: 'oops' } : { mp3Key: info.voiceName, sfx: 'oops' });
    }
  }
  onDown(x, y) {
    if (this.done) return;
    if (this.selected) {
      if (this.inLeft(x, y) || this.inRight(x, y)) { this.dropAt(x, y); return; }
    }
    if (Math.hypot(x - this.card.x, y - this.card.y) <= 130) {
      this.drag = { ox: x - this.card.x, oy: y - this.card.y, moved: false };
    }
  }
  onMove(x, y) {
    if (!this.drag) return;
    if (Math.hypot(x - (this.card.x + this.drag.ox), y - (this.card.y + this.drag.oy)) > 14) this.drag.moved = true;
    if (this.drag.moved) { this.card.x = x - this.drag.ox; this.card.y = y - this.drag.oy; this.card.tx = this.card.x; this.card.ty = this.card.y; }
  }
  onUp(x, y) {
    if (!this.drag) return;
    const d = this.drag;
    if (d.moved) {
      this.drag = null;
      this.dropAt(x, y);
    } else {
      this.drag = null;
      this.selected = !this.selected;
      if (this.selected) this.hub.say(this.v81 ? '바구니!' : '이제 바구니를 눌러요! 왼쪽 🌿 초식, 오른쪽 🍖 육식!', { sfx: 'tap' });
    }
  }
  onSpecial(act) {
    if (act === 'special_boost') {
      const id = this.currentId();
      if (id) {
        const info = DINO_INFO[id];
        this.popup(this.v81 ? (info.diet === 'herb' ? '💡 🌿!' : '💡 🍖!') : `💡 ${info.name}: ${info.diet === 'herb' ? '🌿 풀' : '🍖 고기'}!`, 640, 240, '#2f6aa8', 28);
        this.hub.say(this.v81 ? (info.diet === 'herb' ? '🌿 풀!' : '🍖 고기!') : `${info.name}은(는) ${info.diet === 'herb' ? '풀을 먹어요! 왼쪽 바구니!' : '고기를 먹어요! 오른쪽 바구니!'}`, { sfx: 'pop' });
      }
      return true;
    }
    return false;
  }
  onAction() {}
  getProgress() { return this.sortedCount / this.queue.length; }
  getProgressLabel() { return this.done ? '완성!' : `${this.sortedCount}/7`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'sort', done: this.done, progress: +this.getProgress().toFixed(3), sortedCount: this.sortedCount, wrongCount: this.wrongCount, idx: this.idx, current: this.currentId(), card: { x: Math.round(this.card.x), y: Math.round(this.card.y) }, selected: this.selected };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#9ad8ff', '#d6efff', '#fff0d2', 280);
    this.cloud(ctx, 240, 110, 1.0, 0.8); this.cloud(ctx, 900, 100, 1.1, 0.8);
    drawHills(ctx, 260, '#8fd97a', '#69bc62');
    this.grassGrad(ctx, 320, '#a6e283', '#7ccb63');
    this.text(ctx, this.v81 ? '🌿 풀 · 🍖 고기' : '🌿 초식 공룡 · 🍖 육식 공룡을 바구니에 담아요!', 640, 116, 28, '#5a3a14', { stroke: '#fff', strokeW: 8 });
    // 왼쪽 바구니 (초식 · 풀)
    this.drawBasket(ctx, 270, 470, 'herb', this.v81 && this.hintT > 0 && this.hintSide === 'herb');
    // 오른쪽 바구니 (육식 · 고기)
    this.drawBasket(ctx, 1010, 470, 'carn', this.v81 && this.hintT > 0 && this.hintSide === 'carn');
    // 남은 공룡 수
    this.rr(ctx, 500, 166, 280, 48, 24, 'rgba(255,255,255,.92)', '#ffd76a', 4);
    this.text(ctx, this.v81 ? `🦕 ${this.queue.length - this.idx}마리` : `🦕 남은 공룡 ${this.queue.length - this.idx}마리`, 640, 191, 24, '#6a4a1a');
    // 현재 공룡 카드
    const id = this.currentId();
    if (id && !this.done) {
      const info = DINO_INFO[id];
      const cx = this.card.x, cy = this.card.y;
      const hover = (this.drag && this.drag.moved) || this.selected;
      const sh = this.shake > 2 ? Math.sin(this.t * 60) * (this.shake / 4) : 0;
      if (this.v81) this.goalRing(ctx, cx, cy, 142, 166);
      ctx.save();
      ctx.translate(cx + sh, cy);
      this.rr(ctx, -128, -150, 256, 300, 28, hover ? '#fffbe6' : '#ffffff', hover ? '#ffb400' : '#d9c08a', 6);
      // 공룡 그림
      const img = this.image('isl_' + info.sprite);
      if (img) {
        const h = 170, w = h * (img.naturalWidth / img.naturalHeight);
        ctx.drawImage(img, -w / 2, -128, w, h);
      } else {
        this.text(ctx, info.emoji, 0, -50, 110, '#5a3a14');
      }
      this.text(ctx, info.name, 0, 82, 25, '#3a2a1a');
      this.text(ctx, this.v81 ? '👆 바구니' : '어떤 바구니에 담을까?', 0, 118, 18, '#8a7a5a');
      ctx.restore();
      if (this.v81 && this.hintT > 0 && this.hintSide) {
        const hx = this.hintSide === 'herb' ? 270 : 1010;
        this.goalRing(ctx, hx, 470, 190, 140, '255,224,90');
      }
      if (this.selected && !this.drag && !this.v81) this.text(ctx, '👆 바구니를 눌러 주세요!', 640, 250, 22, '#2f6aa8', { stroke: '#fff', strokeW: 5 });
    }
    if (this.flyAnim > 0 && this.flyTarget) {
      const tx = this.flyTarget === 'herb' ? 270 : 1010;
      ctx.save(); ctx.globalAlpha = this.flyAnim;
      this.drawStar(ctx, tx, 400, 30 + (1 - this.flyAnim) * 16, '#ffe066', '#e09a00');
      ctx.restore();
    }
    if (this.done) {
      this.bubble(ctx, 640, 260, this.v81 ? '모두 나눴다! 🎉' : '초식·육식 모두 나눴어요! 똑똑해요! 🎉', { size: 30, border: '#9ee3ac' });
    }
  }
  drawBasket(ctx, x, y, diet, glow) {
    const herb = diet === 'herb';
    const base = herb ? '#8fd48a' : '#ffb07a';
    const edge = herb ? '#3f8a4a' : '#c0562a';
    ctx.save();
    if (glow) { ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.ellipse(x, y, 220, 170, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    // 바구니 몸통
    ctx.fillStyle = base; ctx.strokeStyle = edge; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x - 170, y - 40); ctx.lineTo(x + 170, y - 40); ctx.lineTo(x + 136, y + 110); ctx.quadraticCurveTo(x, y + 150, x - 136, y + 110); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 바구니 짜임 줄
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - 156 + k * 8, y - 8 + k * 42); ctx.lineTo(x + 156 - k * 8, y - 8 + k * 42); ctx.stroke(); }
    // 바구니 위 림
    ctx.fillStyle = herb ? '#6cc474' : '#ff8a4a'; ctx.strokeStyle = edge;
    ctx.beginPath(); ctx.ellipse(x, y - 40, 176, 40, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // 라벨 원형 배지
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = edge; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y - 126, 64, 0, TAU); ctx.fill(); ctx.stroke();
    this.text(ctx, herb ? '🌿' : '🍖', x, y - 134, 60, '#fff');
    this.text(ctx, this.v81 ? (herb ? '풀' : '고기') : (herb ? '풀 (초식)' : '고기 (육식)'), x, y - 44, this.v81 ? 36 : 30, '#fff', { stroke: edge, strokeW: 7 });
    if (!this.v81) this.text(ctx, herb ? '브라키오 · 트리케라 · 스테고\n파라 · 안킬로' : '티라노 · 랩터', x, y + 188, 18, herb ? '#2f6a3a' : '#9a3a12', { stroke: '#fff', strokeW: 4 });
    ctx.restore();
  }
}

// ============================================================
// D-5 새로운 공룡 관찰 (파라사우롤로푸스)
// ============================================================
const D5_DINO = 'para';

export class ExploreObserve extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.phase = 'approach';
    this.carX = 180; this.disp = 180;
    this.observeAnim = 0;
    this.noteT = 0;
    this.registered = false;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    if (this.phase === 'observing') return this.coreButtons([{ act: 'finish', label: this.v81 ? '완료' : '관찰 완료!', emoji: '✅', tone: 'green', big: true }]);
    if (this.phase === 'done') return [];
    return this.coreButtons([
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'observe', label: this.v81 ? '관찰' : '관찰하기', emoji: '🔭', tone: 'orange', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ]);
  }
  getHintAct() {
    if (this.done) return null;
    if (this.phase === 'observing') return 'finish';
    return this.nearDino() ? 'observe' : 'right';
  }
  nearDino() { return this.carX >= 500; }
  carPos() { return { x: this.disp, y: 600 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 8);
    if (this.phase === 'observing') {
      this.observeAnim = Math.min(1, this.observeAnim + dt * 2);
      this.noteT += dt;
      if (this.noteT > 0.45) { this.noteT = 0; this.spawn({ type: 'note', x: 640 + (Math.random() - 0.5) * 120, y: 420 + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 40, life: 1.2, size: 30 + Math.random() * 12, color: '#ff7aa8', text: ['🎵', '♪', '🎶'][Math.floor(Math.random() * 3)] }); }
    }
  }
  onSpecial(act) {
    if (act === 'special_boost') {
      if (this.phase === 'approach') { this.carX = Math.min(560, this.carX + 110); this.popup('💨 부우웅!', this.disp, 470, '#2e8fd6'); this.hub.say('부우웅!'); }
      else this.hub.say(this.phase === 'observing' ? '관찰 중!' : '봤다!', { sfx: 'tap' });
      return true;
    }
    return false;
  }
  onAction(act) {
    if (this.phase === 'done') return;
    if (this.phase === 'approach') {
      const st = this.v81 ? 150 : 110;
      if (act === 'left') { this.carX = clamp(this.carX - st, 150, 620); this.hub.say('뒤로!', { sfx: 'tap' }); }
      else if (act === 'right') { this.carX = clamp(this.carX + st, 150, 620); this.hub.say(this.nearDino() ? (this.v81 ? '관찰!' : '가까이 왔어요! [관찰하기]를 눌러요! 🔭') : '앞으로!', { sfx: 'tap' }); }
      else if (act === 'observe') {
        if (!this.nearDino()) {
          if (this.v81) { this.carX = 520; this.dustPuff(this.disp, 634, 5, '#8a7a5a'); } // 자동 보정: 공룡 옆까지 다가가서 관찰
          else { this.hub.say('공룡에게 조금 더 가까이 가요! [앞으로]를 눌러요!', { sfx: 'oops' }); return; }
        }
        this.startObserve();
      }
    } else if (this.phase === 'observing' && act === 'finish') {
      this.finishObserve();
    }
  }
  startObserve() {
    this.phase = 'observing';
    this.observeAnim = 0;
    this.registered = true;
    if (!this.hub.state.encyclopedia.includes(D5_DINO)) this.hub.state.encyclopedia.push(D5_DINO);
    this.hub.saveState();
    const info = DINO_INFO[D5_DINO];
    this.setButtons(this.mkButtons());
    this.hub.say(this.v81 ? '관찰!' : `가까이서 관찰해요! ${info.name}는 ${info.trait}`, { mp3Key: info.voiceName, sfx: 'sparkle', ms: 4200 });
    setTimeout(() => { if (this.hub && !this.disposed && this.phase === 'observing') this.hub.say(info.trait, { mp3Key: info.voiceTrait, ms: 3600 }); }, 1600);
  }
  finishObserve() {
    const info = DINO_INFO[D5_DINO];
    this.phase = 'done';
    this.confettiBurst(640, 220, 80);
    this.heartBurst(640, 400, 16);
    this.setButtons([]);
    this.complete(this.v81 ? '관찰 완료!' : `${info.name}를 관찰했어요! 도감에 등록!`, { encyclopedia: [D5_DINO] });
  }
  getProgress() {
    if (this.done || this.phase === 'done') return 1;
    if (this.phase === 'observing') return 0.85;
    return 0.05 + 0.45 * clamp((this.carX - 180) / (500 - 180), 0, 1);
  }
  getProgressLabel() {
    if (this.done) return '등록!';
    if (this.phase === 'observing') return '관찰 중';
    return this.nearDino() ? '관찰 준비!' : '다가가기';
  }
  getState() {
    return { id: this.id, phase: this.phase, done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), near: this.nearDino(), registered: this.registered };
  }
  draw(ctx) {
    drawJungleBg(this, ctx);
    const info = DINO_INFO[D5_DINO];
    // 관찰 중이면 배경 어둡게 + 확대 관찰 화면
    if (this.phase === 'observing' || this.phase === 'done') {
      ctx.save(); ctx.fillStyle = 'rgba(20,40,50,.45)'; ctx.fillRect(0, 0, DW, DH); ctx.restore();
      const k = this.observeAnim;
      const cx = 640, cy = 408;
      // 원형 돋보기
      ctx.save();
      ctx.fillStyle = '#eaf8ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(cx, cy, 228 * (0.7 + 0.3 * k), 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#4aaee8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, cy, 228 * (0.7 + 0.3 * k), 0, TAU); ctx.stroke();
      ctx.restore();
      // 확대된 파라사우롤로푸스 — 고유 움직임(머리·볏 흔들 + 나팔 소리 🎵)
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, 220 * (0.7 + 0.3 * k), 0, TAU); ctx.clip();
      const sway = Math.sin(this.t * 2.6) * 0.09;
      const bob = Math.abs(Math.sin(this.t * 2.6)) * 12;
      this.groundShadow(ctx, cx, cy + 140, 150, 30, 0.2);
      this.drawImgBottom(ctx, 'isl_dino_para', cx + Math.sin(this.t * 2.6) * 14, cy + 140 - bob, 350 * (0.8 + 0.2 * k), { rot: sway });
      ctx.restore();
      // 반짝 반짝
      if (Math.random() < 0.15) this.sparkBurst(cx + (Math.random() - 0.5) * 340, cy + (Math.random() - 0.5) * 280, 2, '#ffe066', 60);
      // 정보 카드 (상단 — 하단 자막·버튼과 겹치지 않게)
      const cy0 = this.v81 ? 150 : 98;
      this.rr(ctx, 340, cy0, 600, 76, 24, 'rgba(255,255,255,.96)', '#ffd76a', 4);
      if (this.v81) {
        this.text(ctx, `🔭 ${info.name}`, 640, cy0 + 27, 28, '#2f5c86');
        this.text(ctx, '🌿 초식', 640, cy0 + 60, 22, '#6a4a1a');
      } else {
        this.text(ctx, `🔭 확대 관찰 중!  ${info.emoji} ${info.name}`, 640, cy0 + 23, 25, '#2f5c86');
        this.text(ctx, `🌿 ${info.diet === 'herb' ? '초식' : '육식'} · ${info.trait}`, 640, cy0 + 53, 18, '#6a4a1a');
      }
      if (this.done) this.bubble(ctx, 640, 700, this.v81 ? '관찰 완료! 📖' : `${info.name} 관찰 완료! 도감에 쏘옥! 📖`, { size: 26, border: '#9ee3ac' });
      return;
    }
    // 탐험 현장
    ctx.save(); ctx.strokeStyle = '#c9a670'; ctx.lineWidth = 140; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(60, 660); ctx.quadraticCurveTo(460, 700, 900, 640); ctx.stroke();
    ctx.strokeStyle = '#d9ba86'; ctx.lineWidth = 114;
    ctx.beginPath(); ctx.moveTo(60, 660); ctx.quadraticCurveTo(460, 700, 900, 640); ctx.stroke();
    ctx.restore();
    // 파라사우롤로푸스 (오른쪽)
    const dX = 850, dBob = Math.abs(Math.sin(this.t * 2.4)) * 8;
    this.groundShadow(ctx, dX, 646, 110, 24, 0.24);
    this.drawImgBottom(ctx, 'isl_dino_para', dX, 650 - dBob, 214, { rot: Math.sin(this.t * 2) * 0.05 });
    if (this.v81) {
      if (this.nearDino()) {
        this.goalRing(ctx, dX, 628, 132, 50, '255,224,90');
        this.goalTag(ctx, '관찰', dX, 400);
      } else {
        this.goalRing(ctx, dX, 628, 132, 50);
      }
    }
    if (!this.v81 || !this.nearDino()) this.bubble(ctx, dX, 420, this.nearDino() ? (this.v81 ? '봐! 👀' : '안녕! 나를 관찰해 봐! 👀') : (this.v81 ? '🦕' : '저기 누가 있어? 🦕'), { size: 24, border: '#ffd280' });
    // 관찰 반짝이 (가까이 오면)
    if (this.nearDino()) {
      const pulse = 1 + Math.sin(this.t * 5) * 0.08;
      ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.ellipse(dX, 630, 130 * pulse, 46, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      if (!this.v81) this.text(ctx, '✨ 가까이 왔어요! [관찰하기] 🔭', 640, 220, 28, '#2f6aa8', { stroke: '#fff', strokeW: 7 });
    } else {
      // 거리 안내 (차 → 공룡)
      const frac = clamp((this.carX - 180) / (500 - 180), 0, 1);
      this.drawProgressBar(ctx, 420, 560, 380, 22, frac, '#ffb400');
      if (!this.v81) this.text(ctx, '공룡에게 다가가요! [앞으로] ➡', 610, 528, 24, '#6a4a1a', { stroke: '#fff', strokeW: 6 });
    }
    // 탐험차
    this.drawVehicleAt(ctx, this.disp, 704, this.vehicle.h * 0.86);
  }
}
