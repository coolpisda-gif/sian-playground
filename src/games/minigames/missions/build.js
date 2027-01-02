// v5.0 미니게임 — B. 공룡 마을 건설 (5미션): build.js
// B-1 굴착기로 땅 파기 · B-2 덤프트럭으로 흙 운반 · B-3 크레인으로 공룡 집 건설 · B-4 강 위에 다리 건설 · B-5 공룡 마을 꾸미기
// B-3(집)·B-4(다리)·B-5(꾸미기) 완성 결과는 meta.minigames 에 저장되어 실제 공룡섬에 영구 표시됩니다.
import { MissionBase, DW, DH } from '../base.js';
import { DECOR_PADS, DECOR_KINDS, decorDef } from '../data.js';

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
function drawSiteProps(ctx, Mission, t) {
  // v5.1: 공사장 안전 펜스 — 가벼운 2D 도형 대신 2.5D 투명 WebP(safety_fence)로 교체 (이미지가 없으면 기존 도형 폴백)
  const fenceImg = Mission.images && Mission.images['v51_safety_fence'];
  const y = 660;
  for (let i = 0; i < 12; i++) {
    const x = 100 + i * 104;
    if (x > 630 && x < 700) continue;
    if (fenceImg) {
      Mission.groundShadow(ctx, x, y + 16, 50, 9, 0.2);
      Mission.drawImgBottom(ctx, fenceImg, x, y + 20, 64);
      continue;
    }
    ctx.save();
    ctx.fillStyle = '#ffffff'; Mission.rr(ctx, x - 46, y - 46, 92, 34, 8, '#ffffff', '#d0d6dc', 3);
    ctx.fillStyle = '#ff8a3c';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 40 + k * 24, y - 14); ctx.lineTo(x - 28 + k * 24, y - 14); ctx.lineTo(x - 12 + k * 24, y - 46); ctx.lineTo(x - 24 + k * 24, y - 46); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#8a96a2'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x - 36, y - 10); ctx.lineTo(x - 36, y + 16); ctx.moveTo(x + 36, y - 10); ctx.lineTo(x + 36, y + 16); ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(0);
  Mission.text(ctx, Mission.v81 ? '🚧 공사장' : '🚧 공룡 마을 공사장 🚧', 640, 128, 30, '#7a4a1a', { stroke: '#fff', strokeW: 8 });
  ctx.restore();
}
function drawLoadGauge(ctx, Mission, x, y, w, frac, color, label) {
  Mission.rr(ctx, x - w / 2, y, w, 28, 14, 'rgba(255,255,255,.92)', '#c9a26a', 3);
  Mission.rr(ctx, x - w / 2 + 4, y + 4, Math.max(0, (w - 8) * clamp(frac, 0, 1)), 20, 10, color);
  Mission.text(ctx, label, x, y - 18, 20, '#6a4a1a', { stroke: '#fff', strokeW: 5 });
}

// ============================================================
// B-1 굴착기로 땅 파기
// ============================================================
const B1_BLOCKS = [{ x: 740 }, { x: 880 }, { x: 1020 }, { x: 1160 }];

export class BuildDig extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.carX = 280; this.disp = 280;
    this.cycles = 0;
    this.bucket = false;
    this.digAnim = 0;
    this.dumpAnim = 0;
    this.blockPop = [0, 0, 0, 0];
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    if (this.v81) {
      return this.coreButtons([
        { act: 'special_dig', label: '파기', emoji: '⛏️', tone: 'orange', big: true },
        { act: 'dump', label: '옮기기', emoji: '🪨', tone: 'brown', big: true },
      ]);
    }
    return this.coreButtons([
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'special_dig', label: '삽 파기', emoji: '⛏️', tone: 'orange', big: true },
      { act: 'dump', label: '흙 옮기기', emoji: '🪨', tone: 'brown', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ]);
  }
  carPos() { return { x: this.disp, y: 600 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 9);
    if (this.digAnim > 0) this.digAnim = Math.max(0, this.digAnim - dt * 2.2);
    if (this.dumpAnim > 0) this.dumpAnim = Math.max(0, this.dumpAnim - dt * 1.8);
    for (let i = 0; i < 4; i++) if (this.blockPop[i] > 0) this.blockPop[i] = Math.max(0, this.blockPop[i] - dt * 2);
  }
  onSpecial(act) {
    if (act === 'special_dig') { this.dig(); return true; }
    if (act === 'special_boost') { this.moveCar(90); this.popup('💨 부우웅!', this.disp, 480, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() { return this.bucket ? 'dump' : 'special_dig'; }
  moveCar(dx) {
    if (this.done) return;
    this.carX = clamp(this.carX + dx, 280, 620);
    this.dustPuff(this.disp, 664, 5, '#b8a888');
  }
  atSite() { return this.carX >= 400; }
  dig() {
    if (this.done) return;
    if (!this.atSite()) {
      if (this.v81) { this.carX = 400; this.dustPuff(this.disp, 664, 5, '#b8a888'); } // 자동 보정: 공사 구역으로 다가가서 파요
      else { this.hub.say('공사 구역으로 조금 더 가요! [앞으로]를 눌러요!', { sfx: 'oops' }); return; }
    }
    if (this.bucket) { this.hub.say(this.v81 ? '옮기기!' : '삽에 흙이 가득해요! [흙 옮기기]로 기초 구역에 부어요!', { sfx: 'oops' }); return; }
    this.bucket = true;
    this.digAnim = 1;
    this.dustPuff(this.disp + 110, 640, 12, '#b5834a');
    this.popup('⛏️ 흙!', this.disp + 60, 470, '#8a5a24');
    this.hub.say(this.v81 ? '퍼올려!' : '흙을 퍼 올렸어요! 이제 [흙 옮기기]로 기초 구역에 채워요!', { sfx: 'thud' });
  }
  dump() {
    if (this.done) return;
    if (!this.atSite()) {
      if (this.v81) { this.carX = 400; this.dustPuff(this.disp, 664, 5, '#b8a888'); }
      else { this.hub.say('공사 구역으로 조금 더 가요! [앞으로]를 눌러요!', { sfx: 'oops' }); return; }
    }
    if (!this.bucket) { this.hub.say(this.v81 ? '파기 먼저!' : '먼저 [삽 파기]로 흙을 퍼요!', { sfx: 'oops' }); return; }
    if (this.cycles >= B1_BLOCKS.length) return;
    const target = B1_BLOCKS[this.cycles];
    this.bucket = false;
    this.dumpAnim = 1;
    this.blockPop[this.cycles] = 1;
    this.cycles++;
    for (let i = 0; i < 14; i++) this.spawn({ type: 'dust', x: target.x + (Math.random() - 0.5) * 60, y: 604 + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 120, vy: -50 - Math.random() * 80, life: 0.6, size: 10 + Math.random() * 8, color: '#b5834a' });
    this.sparkBurst(target.x, 592, 12, '#ffe066', 130);
    this.popup(`기초 ${this.cycles}/4!`, target.x, 520, '#2f7a3a');
    this.hub.say(this.cycles >= 4 ? '다 됐다!' : `기초 ${this.cycles}/4!`, { sfx: 'pop' });
    if (this.cycles >= B1_BLOCKS.length) {
      this.confettiBurst(900, 220, 80);
      this.heartBurst(900, 520, 12);
      this.complete('기초 공사 완성!', { dedupe: true });
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'left') { this.moveCar(-120); this.say('뒤로!'); }
    else if (act === 'right') { this.moveCar(120); this.say(this.atSite() ? '도착!' : '앞으로!'); }
    else if (act === 'special_dig') this.dig();
    else if (act === 'dump') this.dump();
  }
  getProgress() { return clamp((this.cycles + (this.bucket ? 0.5 : 0)) / B1_BLOCKS.length, 0, 1); }
  getProgressLabel() { return this.done ? '완성!' : `${this.cycles}/4`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'work', done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), cycles: this.cycles, bucket: this.bucket };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 300);
    this.cloud(ctx, 200, 120, 1.0, 0.85); this.cloud(ctx, 860, 100, 1.1, 0.8);
    drawHills(ctx, 280, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 330, '#b5d988', '#d9c08a');
    // 흙 바닥
    ctx.save(); ctx.fillStyle = '#c9a270'; ctx.beginPath(); ctx.ellipse(860, 640, 520, 96, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9b784'; ctx.beginPath(); ctx.ellipse(860, 634, 470, 76, 0, 0, TAU); ctx.fill(); ctx.restore();
    drawSiteProps(ctx, this, this.t);
    // 흙 더미 (왼쪽)
    ctx.save();
    ctx.fillStyle = '#9a6a36';
    ctx.beginPath(); ctx.ellipse(530, 652, 86, 40, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b5834a';
    ctx.beginPath(); ctx.ellipse(520, 646, 54, 26, 0, Math.PI, 0); ctx.fill();
    ctx.restore();
    // 기초 블록 4곳
    for (let i = 0; i < 4; i++) {
      const b = B1_BLOCKS[i];
      const done = i < this.cycles;
      const pop = this.blockPop[i];
      if (!done) {
        // 파여야 할 구멍 (점선 테두리)
        this.rr(ctx, b.x - 54, 594, 108, 42, 10, 'rgba(110,80,44,.45)', '#fff', 4);
        ctx.save(); ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
        ctx.strokeRect(b.x - 48, 599, 96, 32); ctx.restore();
        this.text(ctx, `${i + 1}`, b.x, 615, 24, 'rgba(255,255,255,.9)');
      } else {
        const s = 1 + pop * 0.16;
        ctx.save(); ctx.translate(b.x, 616); ctx.scale(s, s);
        this.rr(ctx, -58, -22, 116, 44, 10, '#d5dde4', '#8fa0b0', 4);
        this.rr(ctx, -58, -22, 116, 12, 8, '#eef3f7');
        ctx.restore();
        this.drawStar(ctx, b.x + 40, 590, 15, '#7ee08a', '#2f8a4a');
      }
    }
    // 굴착기 팔 애니메이션 오버레이
    const px = this.disp + 40, py = 505;
    let ex = px + 96, ey = 455, bx = px + 140, by = 430;
    if (this.digAnim > 0) { const k = Math.sin(this.digAnim * Math.PI); bx = px + 96; by = 455 + k * 170; }
    else if (this.dumpAnim > 0) {
      const tgt = B1_BLOCKS[Math.max(0, this.cycles - 1)].x;
      const k = Math.sin(this.dumpAnim * Math.PI);
      bx = px + (tgt - px) * (0.55 + 0.35 * k); by = 430 + k * 120;
    } else if (this.bucket) { bx = px + 135; by = 430; }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e09a00'; ctx.lineWidth = 26;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo((px + bx) / 2, Math.min(ey, by) - 40); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo((px + bx) / 2, Math.min(ey, by) - 40); ctx.lineTo(bx, by); ctx.stroke();
    // 삽 (버킷)
    ctx.fillStyle = '#ff8a2e'; ctx.strokeStyle = '#b0560a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(bx, by, 24, 0, TAU); ctx.fill(); ctx.stroke();
    if (this.bucket) { ctx.fillStyle = '#a86a30'; ctx.beginPath(); ctx.arc(bx, by - 10, 15, Math.PI, 0); ctx.fill(); }
    ctx.restore();
    // 굴착기 차량
    this.drawVehicleAt(ctx, this.disp, 672, this.vehicle.h, { flip: false });
    if (this.v81) {
      if (!this.bucket) {
        this.goalRing(ctx, 520, 636, 96, 46);
        this.goalTag(ctx, '⛏️', 520, 560);
      } else if (this.cycles < B1_BLOCKS.length) {
        const b = B1_BLOCKS[this.cycles];
        this.goalRing(ctx, b.x, 615, 78, 48, '255,224,90');
        this.goalTag(ctx, '🪨', b.x, 550);
      }
    }
    if (this.bucket && this.digAnim <= 0) this.bubble(ctx, this.disp, 420, this.v81 ? '흙!' : '흙 가득! 🪨', { size: 22 });
    if (!this.atSite() && !this.v81) this.text(ctx, '공사 구역은 오른쪽 →', 560, 560, 26, '#7a4a1a', { stroke: '#fff', strokeW: 6 });
    if (this.done) this.bubble(ctx, 900, 330, this.v81 ? '완성! 🎉' : '기초 공사 완성! 🎉', { size: 30, border: '#9ee3ac' });
  }
}

// ============================================================
// B-2 덤프트럭으로 흙 운반
// ============================================================
export class BuildDump extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.carX = 260; this.disp = 260;
    this.load = 0;       // 0..100
    this.fills = 0;      // 0..2
    this.dumpAnim = 0;
    this.loadAnim = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    if (this.v81) {
      return this.coreButtons([
        { act: 'load', label: '싣기', emoji: '🪣', tone: 'orange', big: true },
        { act: 'special_dump', label: '쏟기', emoji: '🪨', tone: 'brown', big: true },
      ]);
    }
    return this.coreButtons([
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'load', label: '적재', emoji: '🪣', tone: 'orange', big: true },
      { act: 'special_dump', label: '흙 쏟기', emoji: '🪨', tone: 'brown', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ]);
  }
  carPos() { return { x: this.disp, y: 600 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 9);
    if (this.dumpAnim > 0) this.dumpAnim = Math.max(0, this.dumpAnim - dt * 1.6);
    if (this.loadAnim > 0) this.loadAnim = Math.max(0, this.loadAnim - dt * 2);
  }
  onSpecial(act) {
    if (act === 'special_dump') { this.doDump(); return true; }
    if (act === 'special_boost') { this.moveCar(100); this.popup('💨 부우웅!', this.disp, 470, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() { return this.load >= 100 ? 'special_dump' : 'load'; }
  moveCar(dx) {
    if (this.done) return;
    this.carX = clamp(this.carX + dx, 160, 1050);
    this.dustPuff(this.disp, 664, 5, '#b8a888');
  }
  atPile() { return this.carX <= 420; }
  atSite() { return this.carX >= 820; }
  doLoad() {
    if (this.done) return;
    if (!this.atPile()) {
      if (this.v81) { this.carX = 260; this.dustPuff(this.disp, 664, 5, '#b8a888'); } // 자동 보정: 흙 더미 옆으로 달려가 싣기
      else { this.hub.say('흙 더미 옆으로 가요! [뒤로]를 눌러요!', { sfx: 'oops' }); return; }
    }
    if (this.load >= 100) { this.hub.say(this.v81 ? '가득!' : '이미 흙을 가득 실었어요! [앞으로]로 공사 현장에 가요!', { sfx: 'oops' }); return; }
    if (this.v81) {
      // v8.1: 한 번에 1/3씩 — 세 번 톡톡 누르면 흙이 가득 (연속 톡톡 + 게이지 상승)
      this.load = Math.min(100, this.load + 34);
      this.loadAnim = 1;
      this.dustPuff(this.disp - 20, 480, 8, '#b5834a');
      this.popup(this.load >= 100 ? '🪣 가득!' : `🪣 ${this.load}%`, this.disp, 380, '#8a5a24');
      this.hub.say(this.load >= 100 ? '가득!' : '싣기!', { sfx: this.load >= 100 ? 'ding' : 'thud' });
      return;
    }
    this.load = 100;
    this.loadAnim = 1;
    this.dustPuff(this.disp - 20, 480, 12, '#b5834a');
    this.popup('🪣 흙 가득!', this.disp, 380, '#8a5a24');
    this.hub.say('흙을 가득 실었어요! [앞으로]를 눌러 공사 현장에 가요!', { sfx: 'thud' });
  }
  doDump() {
    if (this.done) return;
    if (this.load < 100) { this.hub.say(this.v81 ? '싣기 먼저!' : '먼저 [적재]로 흙을 실어요!', { sfx: 'oops' }); return; }
    if (!this.atSite()) {
      if (this.v81) { this.carX = 820; this.dustPuff(this.disp, 664, 5, '#b8a888'); } // 자동 보정: 공사 현장으로 달려가 쏟기
      else { this.hub.say('공사 현장에 도착해서 [흙 쏟기]를 눌러요! [앞으로]!', { sfx: 'oops' }); return; }
    }
    this.load = 0;
    this.dumpAnim = 1;
    this.fills++;
    for (let i = 0; i < 18; i++) this.spawn({ type: 'dust', x: 960 + (Math.random() - 0.5) * 80, y: 560 + (Math.random() - 0.5) * 24, vx: (Math.random() - 0.5) * 120, vy: 20 + Math.random() * 80, life: 0.7, size: 10 + Math.random() * 9, color: '#b5834a' });
    this.sparkBurst(960, 560, 12, '#ffe066', 130);
    this.popup('와르르! 🪨', 960, 480, '#8a5a24');
    this.hub.say(this.fills >= 2 ? '다 옮겼다!' : '절반!', { sfx: 'pop' });
    if (this.fills >= 2) {
      this.confettiBurst(960, 260, 80);
      this.heartBurst(960, 520, 12);
      this.complete('흙을 다 옮겼어요!', { dedupe: true });
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'left') { this.moveCar(-130); this.say('뒤로!'); }
    else if (act === 'right') { this.moveCar(130); this.say(this.atSite() ? '도착!' : '앞으로!'); }
    else if (act === 'load') this.doLoad();
    else if (act === 'special_dump') this.doDump();
  }
  getProgress() { return clamp((this.fills + (this.load / 100) * 0.5) / 2, 0, 1); }
  getProgressLabel() { return this.done ? '완성!' : `운반 ${this.fills}/2`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'work', done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), load: this.load, fills: this.fills };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 300);
    this.cloud(ctx, 220, 120, 1.0, 0.85); this.cloud(ctx, 820, 100, 1.1, 0.8);
    drawHills(ctx, 280, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 330, '#b5d988', '#d9c08a');
    ctx.save(); ctx.fillStyle = '#c9a270'; ctx.beginPath(); ctx.ellipse(820, 650, 560, 92, 0, 0, TAU); ctx.fill(); ctx.restore();
    drawSiteProps(ctx, this, this.t);
    // 흙 더미 (왼쪽)
    ctx.save();
    ctx.fillStyle = '#9a6a36'; ctx.beginPath(); ctx.ellipse(190, 634, 130, 84, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b5834a'; ctx.beginPath(); ctx.ellipse(186, 630, 92, 56, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#cf9e62'; ctx.beginPath(); ctx.ellipse(170, 606, 40, 22, 0, Math.PI, 0); ctx.fill();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.arc(120 + i * 34, 630 + (i % 2) * 16, 8 + (i % 3) * 3, 0, TAU); ctx.fill(); }
    ctx.restore();
    this.text(ctx, this.v81 ? '🪨 흙' : '🪨 흙 더미', 190, 690, 22, '#6a4418', { stroke: '#fff', strokeW: 5 });
    // 공사 현장 구덩이 (오른쪽)
    const siteFill = this.fills / 2;
    ctx.save();
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath(); ctx.ellipse(960, 620, 172, 54, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9a7444';
    ctx.beginPath(); ctx.ellipse(960, 612 + (1 - siteFill) * 22, 152, 40 * (0.4 + 0.6 * siteFill), 0, 0, TAU); ctx.fill();
    if (this.fills >= 2) {
      ctx.fillStyle = '#9be07a';
      ctx.beginPath(); ctx.ellipse(960, 608, 150, 38, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.ellipse(960, 608, 130, 30, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    this.text(ctx, this.v81 ? (this.fills >= 2 ? '✅ 현장 완료' : `🏗️ 현장 ${this.fills}/2`) : (this.fills >= 2 ? '✅ 평평한 공사 현장' : `🏗️ 공사 현장 (${this.fills}/2)`), 960, 686, 24, '#5a3a14', { stroke: '#fff', strokeW: 5 });
    if (this.v81) {
      if (this.load < 100) { this.goalRing(ctx, 190, 600, 122, 72); this.goalTag(ctx, '🪣', 190, 530); }
      else { this.goalRing(ctx, 960, 612, 166, 54, '255,224,90'); this.goalTag(ctx, '🪨', 960, 530); }
    }
    // 덤프트럭 + 적재 흙
    const cy = 676;
    this.drawVehicleAt(ctx, this.disp, cy, this.vehicle.h, { flip: false });
    if (this.load >= 100) {
      const tip = this.dumpAnim > 0 ? Math.sin(this.dumpAnim * Math.PI) : 0;
      ctx.save();
      ctx.fillStyle = '#8a5a2a';
      ctx.beginPath(); ctx.ellipse(this.disp - 34 - tip * 40, cy - this.vehicle.h + 26, 46, 26, -tip * 0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b5834a';
      ctx.beginPath(); ctx.ellipse(this.disp - 38 - tip * 46, cy - this.vehicle.h + 18, 32, 16, -tip * 0.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (this.dumpAnim > 0) {
      for (let i = 0; i < 6; i++) {
        ctx.save(); ctx.globalAlpha = this.dumpAnim;
        ctx.fillStyle = '#b5834a';
        ctx.beginPath(); ctx.arc(this.disp + 30 + i * 26 + (1 - this.dumpAnim) * 60, 470 + i * 22, 12 + i * 2, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    drawLoadGauge(ctx, this, this.disp, 392, 150, this.load / 100, '#b5834a', this.load >= 100 ? '🪣 가득!' : `🪣 ${this.load}%`);
    if (this.done) this.bubble(ctx, 960, 320, this.v81 ? '완성! 🎉' : '현장 완성! 고마워! 🎉', { size: 30, border: '#9ee3ac' });
  }
}

// ============================================================
// B-3 크레인으로 공룡 집 건설
// ============================================================
const B3_MATS = [
  { kind: 'foundation', label: '기초', color: '#c9b28a', edge: '#8a744a' },
  { kind: 'wall', label: '벽', color: '#ffe2a8', edge: '#c28a3a' },
  { kind: 'roof', label: '지붕', color: '#e0705a', edge: '#a3423a' },
];

export class BuildCraneHouse extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.boomTarget = 0; // 0 = 자재 쪽(오른쪽) · 1 = 집 자리(왼쪽)
    this.boomDisp = 0;
    this.placed = 0;
    this.carrying = false;
    this.wireAnim = 0;
    this.snapAnim = 0;
    this.built = false;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    if (this.v81) {
      return this.coreButtons([
        { act: 'rotate', label: '돌리기', emoji: '🔄', tone: 'purple', big: true },
        { act: 'special_wire', label: this.carrying ? '놓기' : '집기', emoji: '🪝', tone: 'cyan', big: true },
      ]);
    }
    return this.coreButtons([
      { act: 'rotate', label: '회전', emoji: '🔄', tone: 'purple', big: true },
      { act: 'special_wire', label: '와이어', emoji: '🪝', tone: 'cyan', big: true },
    ]);
  }
  carPos() { return { x: 380, y: 540 }; }
  // v8.1: 캔버스 위 목표물(자재 더미·집 자리)을 콕 누르면 크레인이 알아서 그 쪽으로 가 집거나 놓아요
  onDown(x, y) {
    if (!this.v81 || this.done) return;
    const matHit = Math.hypot(x - 1040, y - 590) < 200;
    const siteHit = Math.hypot(x - 760, y - 560) < 230;
    if (!this.carrying && matHit) { if (this.boomTarget !== 0) this.doRotate(); this.useWire(); }
    else if (this.carrying && siteHit) { if (this.boomTarget !== 1) this.doRotate(); this.useWire(); }
  }
  update(dt) {
    this.boomDisp += (this.boomTarget - this.boomDisp) * Math.min(1, dt * 4.5);
    if (this.wireAnim > 0) this.wireAnim = Math.max(0, this.wireAnim - dt * 2.6);
    if (this.snapAnim > 0) this.snapAnim = Math.max(0, this.snapAnim - dt * 2);
  }
  onSpecial(act) {
    if (act === 'special_wire') { this.useWire(); return true; }
    if (act === 'special_boost') { this.popup('💨 부우웅!', 380, 420, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() {
    // B-3: 다음에 누를 한 버튼 — 안 들었으면 (자재 쪽이면 집기, 아니면 돌리기), 들었으면 (집 자리면 놓기, 아니면 돌리기)
    if (!this.carrying) return this.boomTarget === 0 ? 'special_wire' : 'rotate';
    return this.boomTarget === 1 ? 'special_wire' : 'rotate';
  }
  doRotate() {
    if (this.done) return;
    this.boomTarget = 1 - this.boomTarget;
    this.hub.say(this.v81 ? (this.boomTarget === 0 ? '자재!' : '집!') : (this.boomTarget === 0 ? '회전! 자재 쪽 🪵으로 갔어요!' : '회전! 집 자리 🏠로 갔어요!'), { sfx: 'whoosh' });
  }
  useWire() {
    if (this.done) return;
    if (!this.carrying) {
      if (this.boomTarget !== 0) {
        if (this.v81) this.boomTarget = 0; // 자동 보정: 자재 쪽(오른쪽)으로 가 집기
        else { this.hub.say('자재는 오른쪽에 있어요! [회전]으로 자재 쪽으로 가요!', { sfx: 'oops' }); return; }
      }
      if (this.placed >= 3) return;
      this.carrying = true;
      this.wireAnim = 1;
      const mat = B3_MATS[this.placed];
      this.popup(`🪝 ${mat.label}!`, 1040, 420, '#2f6aa8');
      this.hub.say(this.v81 ? `${mat.label}!` : `${mat.label} 자재를 집었어요! [회전]으로 집 자리로 가요!`, { sfx: 'pop' });
      this.setButtons(this.mkButtons());
    } else {
      if (this.boomTarget !== 1) {
        if (this.v81) this.boomTarget = 1; // 자동 보정: 집 자리(왼쪽)로 가 놓기
        else { this.hub.say('집 자리로 [회전]해서 가요! 왼쪽이에요!', { sfx: 'oops' }); return; }
      }
      const mat = B3_MATS[this.placed];
      this.placed++;
      this.carrying = false;
      this.wireAnim = 1;
      this.snapAnim = 1;
      this.dustPuff(760, 620, 12, '#cfae7a');
      this.sparkBurst(760, 560, 14, '#ffe066', 140);
      this.popup(`철컥! ${mat.label}!`, 760, 440, '#2f7a3a');
      this.setButtons(this.mkButtons());
      if (this.placed >= 3) {
        this.built = true;
        this.hub.setBuilt('house', true);
        this.confettiBurst(760, 220, 90);
        this.heartBurst(760, 420, 16);
        this.complete(this.v81 ? '집 완성! 신난다!' : '공룡 집 완성! 와~ 신난다!', { dedupe: true });
      } else {
        const next = B3_MATS[this.placed];
        this.hub.say(this.v81 ? `다음 ${next.label}!` : `${mat.label}이 놓였어요! 다음은 ${next.label}! [회전]으로 자재를 집어요!`, { sfx: 'thud' });
      }
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'rotate') this.doRotate();
    else if (act === 'special_wire') this.useWire();
  }
  getProgress() { return clamp((this.placed + (this.carrying ? 0.5 : 0)) / 3, 0, 1); }
  getProgressLabel() { return this.done ? '완성!' : `${this.placed}/3`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'work', done: this.done, progress: +this.getProgress().toFixed(3), placed: this.placed, carrying: this.carrying, boom: this.boomTarget, next: this.placed < 3 ? B3_MATS[this.placed].kind : null };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 300);
    this.cloud(ctx, 200, 120, 1.0, 0.85); this.cloud(ctx, 880, 100, 1.15, 0.8);
    drawHills(ctx, 280, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 330, '#9be07a', '#76c860');
    drawSiteProps(ctx, this, this.t);
    // ---- 공룡 집 짓는 자리 (왼쪽) ----
    const siteX = 760;
    ctx.save(); ctx.fillStyle = '#c9a270'; ctx.beginPath(); ctx.ellipse(siteX, 640, 180, 48, 0, 0, TAU); ctx.fill(); ctx.restore();
    this.text(ctx, '🏠 공룡 집 자리', siteX, 700, 24, '#6a4418', { stroke: '#fff', strokeW: 5 });
    const houseBuilt = this.placed >= 3;
    // 배치된 조각 + 다음 조각 유령 위치 (v5.1: 2.5D 투명 WebP 조각 — 없으면 도형 폴백)
    const pieceImgNames = ['v51_house_base', 'v51_house_wall', 'v51_house_roof'];
    const pieceGeo = [{ bottom: 654, h: 94 }, { bottom: 622, h: 152 }, { bottom: 560, h: 160 }];
    const drawPiece = (i, alpha = 1, yOff = 0) => {
      const m = B3_MATS[i];
      const img = this.images && this.images[pieceImgNames[i]];
      const geo = pieceGeo[i];
      ctx.save();
      ctx.globalAlpha = alpha;
      if (img) {
        if (i === 0) this.groundShadow(ctx, siteX, geo.bottom + 2 + yOff, 84, 16, 0.22);
        this.drawImgBottom(ctx, img, siteX, geo.bottom + yOff, geo.h);
      } else if (i === 0) { this.rr(ctx, siteX - 96, 604 + yOff, 192, 42, 10, m.color, m.edge, 4); }
      else if (i === 1) { this.rr(ctx, siteX - 78, 506 + yOff, 156, 100, 12, m.color, m.edge, 4); this.rr(ctx, siteX - 24, 548 + yOff, 48, 58, 10, '#b06a3a', '#8a4a24', 3); this.rr(ctx, siteX + 26, 530 + yOff, 34, 30, 8, '#8fd0ff', '#5a8ab8', 3); }
      else { ctx.fillStyle = m.color; ctx.strokeStyle = m.edge; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(siteX - 104, 512 + yOff); ctx.lineTo(siteX, 420 + yOff); ctx.lineTo(siteX + 104, 512 + yOff); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    };
    for (let i = 0; i < Math.min(this.placed, 3); i++) drawPiece(i, 1, 0);
    if (!houseBuilt) {
      // 다음에 놓을 조각 유령 (반짝이는 점선)
      ctx.save(); ctx.globalAlpha = 0.45 + Math.sin(this.t * 4) * 0.2;
      drawPiece(this.placed, 0.7, 0);
      ctx.restore();
      if (this.carrying && !this.v81) this.text(ctx, '⬇ 여기에 놓아요!', siteX, 388, 26, '#2f6aa8', { stroke: '#fff', strokeW: 6 });
    } else if (this.built) {
      // 완성된 공룡 집 (dino_house.webp) — 뿅!
      const k = clamp((this.t - this.doneAt) / 0.55, 0, 1);
      const sc = 0.6 + 0.4 * (1 - (1 - k) ** 2) + Math.sin(this.t * 5) * 0.015;
      const hop = Math.abs(Math.sin((this.t - this.doneAt) * 6)) * 8;
      this.groundShadow(ctx, siteX, 648, 104, 22, 0.24);
      this.drawImgBottom(ctx, 'mg_dino_house', siteX, 648 - hop, 268 * sc);
      this.bubble(ctx, siteX, 360 - hop, this.v81 ? '우리 집! 🏠💖' : '우리 집이다! 와~ 🏠💖', { size: 26, border: '#9ee3ac' });
    }
    // ---- 자재 쪽 (오른쪽) ----
    const matX = 1040;
    ctx.save(); ctx.fillStyle = '#d9b784'; ctx.beginPath(); ctx.ellipse(matX, 636, 124, 34, 0, 0, TAU); ctx.fill(); ctx.restore();
    for (let i = 2; i >= this.placed; i--) {
      const m = B3_MATS[i];
      const yy = 610 - (2 - i) * 58;
      const wig = i === this.placed && !this.carrying && this.boomTarget === 0 ? Math.sin(this.t * 5) * 4 : 0;
      const pimg = this.images && this.images[pieceImgNames[i]];
      if (pimg) {
        ctx.save(); ctx.translate(matX, yy + wig);
        this.drawImg(ctx, pimg, 0, 0, [76, 88, 80][i]);
        ctx.restore();
      } else if (i === 0) this.rr(ctx, matX - 86, yy - 12 + wig, 172, 38, 10, m.color, m.edge, 4);
      else if (i === 1) this.rr(ctx, matX - 70, yy - 12 + wig, 140, 46, 10, m.color, m.edge, 4);
      else { ctx.save(); ctx.translate(matX, yy + 14 + wig); ctx.fillStyle = m.color; ctx.strokeStyle = m.edge; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-76, 12); ctx.lineTo(0, -46); ctx.lineTo(76, 12); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      this.text(ctx, m.label, matX + 104, yy + 8, 20, '#6a4418', { stroke: '#fff', strokeW: 4 });
    }
    this.text(ctx, '🪵 자재', matX, 690, 24, '#6a4418', { stroke: '#fff', strokeW: 5 });
    // ---- 크레인차 + 붐/와이어/고리 ----
    const hookX = 1040 + (760 - 1040) * this.boomDisp;
    const hookY = 300 + this.wireAnim * 70;
    const craneX = 380, cy = 682;
    // 붐 (노란 격자 팔)
    const pivotX = craneX + 26, pivotY = 492;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c78a00'; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(hookX, 236); ctx.stroke();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(hookX, 236); ctx.stroke();
    // 와이어
    ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hookX, 236); ctx.lineTo(hookX, hookY); ctx.stroke();
    // 고리
    ctx.strokeStyle = '#e04545'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(hookX, hookY + 12, 13, -Math.PI * 0.4, Math.PI * 1.1); ctx.stroke();
    ctx.restore();
    // 달려 있는 자재
    if (this.carrying) {
      const m = B3_MATS[this.placed];
      const cimg = this.images && this.images[pieceImgNames[this.placed]];
      ctx.save();
      ctx.translate(hookX, hookY + 24);
      if (cimg) {
        this.drawImg(ctx, cimg, 0, 0, [58, 72, 64][this.placed]);
      } else if (m.kind === 'foundation') this.rr(ctx, -56, -6, 112, 26, 8, m.color, m.edge, 4);
      else if (m.kind === 'wall') this.rr(ctx, -42, -4, 84, 36, 8, m.color, m.edge, 4);
      else { ctx.fillStyle = m.color; ctx.strokeStyle = m.edge; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-52, 22); ctx.lineTo(0, -22); ctx.lineTo(52, 22); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    this.drawVehicleAt(ctx, craneX, cy, this.vehicle.h, { flip: false, bob: false });
    // 목표 반짝이
    const glowAtMat = !this.carrying && this.boomTarget === 0;
    const glowAtSite = this.carrying && this.boomTarget === 1;
    if (this.v81) {
      if (!this.carrying && !houseBuilt) { this.goalRing(ctx, matX, 560, 116, 116); this.goalTag(ctx, '🪵', matX, 356); }
      else if (this.carrying) { this.goalRing(ctx, siteX, 540, 120, 190, '255,224,90'); this.goalTag(ctx, '🏠', siteX, 320); }
    } else {
      if (glowAtMat) this.text(ctx, '✨ 여기!', matX, 480 + Math.sin(this.t * 5) * 6, 26, '#2f6aa8', { stroke: '#fff', strokeW: 6 });
      if (glowAtSite) this.text(ctx, '✨ 여기!', siteX, 350 + Math.sin(this.t * 5) * 6, 26, '#2f6aa8', { stroke: '#fff', strokeW: 6 });
    }
    if (this.done) this.text(ctx, this.v81 ? '🏠 완성!' : '🏠 공룡섬에 집이 영구히 생겼어요!', 760, 742, 24, '#2f7a3a', { stroke: '#fff', strokeW: 6 });
  }
}

// ============================================================
// B-4 강 위에 다리 건설
// ============================================================
const B4_XS = [1060, 560, 720, 600, 680];
const B4_LABELS = ['자재 쪽', '기둥 1 자리', '기둥 2 자리', '상판 1 자리', '상판 2 자리'];
const B4_MATS = [
  { kind: 'pillar', label: '기둥 1' }, { kind: 'pillar', label: '기둥 2' },
  { kind: 'deck', label: '상판 1' }, { kind: 'deck', label: '상판 2' },
];
const B4_SLOTS = [
  { x: 560, y: 610, label: '기둥 1' }, { x: 720, y: 610, label: '기둥 2' },
  { x: 640, y: 508, label: '상판 1' }, { x: 640, y: 448, label: '상판 2' },
];

export class BuildCraneBridge extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.boomIndex = 0;
    this.boomDisp = 0;
    this.placed = 0;
    this.carrying = false;
    this.wireAnim = 0;
    this.built = false;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    if (this.v81) {
      return this.coreButtons([
        { act: 'rotate', label: '돌리기', emoji: '🔄', tone: 'purple', big: true },
        { act: 'special_wire', label: this.carrying ? '놓기' : '집기', emoji: '🪝', tone: 'cyan', big: true },
      ]);
    }
    return this.coreButtons([
      { act: 'rotate', label: '회전', emoji: '🔄', tone: 'purple', big: true },
      { act: 'special_wire', label: '와이어', emoji: '🪝', tone: 'cyan', big: true },
    ]);
  }
  carPos() { return { x: 320, y: 540 }; }
  // v8.1: 캔버스의 자재 더미·반짝이는 자리를 콕 누르면 크레인이 그 쪽으로 가 집거나 놓아요
  onDown(x, y) {
    if (!this.v81 || this.done) return;
    if (!this.carrying) {
      if (Math.hypot(x - 1060, y - 600) < 200) this.useWire();
    } else {
      const s = B4_SLOTS[this.placed];
      if (s && Math.hypot(x - s.x, y - (s.y - 40)) < 170) this.useWire();
    }
  }
  update(dt) {
    this.boomDisp += (this.boomIndex - this.boomDisp) * Math.min(1, dt * 5);
    if (this.wireAnim > 0) this.wireAnim = Math.max(0, this.wireAnim - dt * 2.6);
  }
  onSpecial(act) {
    if (act === 'special_wire') { this.useWire(); return true; }
    if (act === 'special_boost') { this.popup('💨 부우웅!', 320, 420, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() {
    // B-4: 다음에 누를 한 버튼 — 들고 있으면 놓을 자리(placed+1)로, 아니면 자재(0) 쪽으로
    const want = this.carrying ? this.placed + 1 : 0;
    return this.boomIndex === want ? 'special_wire' : 'rotate';
  }
  doRotate() {
    if (this.done) return;
    this.boomIndex = (this.boomIndex + 1) % B4_XS.length;
    this.hub.say(this.v81 ? '돌기!' : `회전! ${B4_LABELS[this.boomIndex]} 🎯`, { sfx: 'whoosh' });
  }
  useWire() {
    if (this.done) return;
    if (!this.carrying) {
      if (this.boomIndex !== 0) {
        if (this.v81) this.boomIndex = 0; // 자동 보정: 자재 쪽으로 크레인을 돌린 뒤 집기
        else { this.hub.say('자재는 오른쪽에 있어요! [회전]으로 자재 쪽으로 가요!', { sfx: 'oops' }); return; }
      }
      if (this.placed >= B4_MATS.length) return;
      this.carrying = true;
      this.wireAnim = 1;
      const mat = B4_MATS[this.placed];
      this.popup(`🪝 ${mat.label}!`, 1040, 410, '#2f6aa8');
      this.hub.say(this.v81 ? `${mat.label}!` : `${mat.label} 자재를 집었어요! [회전]으로 반짝이는 자리로 가요!`, { sfx: 'pop' });
      this.setButtons(this.mkButtons());
    } else {
      const want = this.placed + 1;
      if (this.boomIndex !== want) {
        if (this.v81) this.boomIndex = want; // 자동 보정: 놓을 자리로 크레인을 돌린 뒤 놓기
        else { this.hub.say(`${B4_LABELS[want]}로 [회전]해서 가요! 반짝이는 곳이에요!`, { sfx: 'oops' }); return; }
      }
      const mat = B4_MATS[this.placed];
      const slot = B4_SLOTS[this.placed];
      this.placed++;
      this.carrying = false;
      this.wireAnim = 1;
      this.dustPuff(slot.x, slot.y + 20, 12, '#cfae7a');
      this.sparkBurst(slot.x, slot.y, 14, '#ffe066', 140);
      this.popup(`철컥! ${mat.label}!`, slot.x, slot.y - 70, '#2f7a3a');
      this.setButtons(this.mkButtons());
      if (this.placed >= B4_MATS.length) {
        this.built = true;
        this.hub.setBuilt('bridge', true);
        this.confettiBurst(640, 220, 90);
        this.heartBurst(640, 440, 16);
        this.complete(this.v81 ? '다리 완성! 건너간다!' : '다리 완성! 이제 강을 건너갈 수 있어요!', { dedupe: true });
      } else {
        const next = B4_MATS[this.placed];
        this.hub.say(this.v81 ? `다음 ${next.label}!` : `${mat.label}이 놓였어요! 다음은 ${next.label}! [회전]으로 자재를 집어요!`, { sfx: 'thud' });
      }
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'rotate') this.doRotate();
    else if (act === 'special_wire') this.useWire();
  }
  getProgress() { return clamp((this.placed + (this.carrying ? 0.5 : 0)) / 4, 0, 1); }
  getProgressLabel() { return this.done ? '완성!' : `${this.placed}/4`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'work', done: this.done, progress: +this.getProgress().toFixed(3), placed: this.placed, carrying: this.carrying, boomIndex: this.boomIndex, next: this.placed < 4 ? B4_MATS[this.placed].kind : null, targetIndex: this.carrying ? this.placed + 1 : 0 };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 300);
    this.cloud(ctx, 240, 120, 1.0, 0.85); this.cloud(ctx, 900, 100, 1.1, 0.8);
    drawHills(ctx, 280, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 330, '#9be07a', '#76c860');
    // 강 (남북으로 흐르는 파란 띠)
    ctx.save();
    const rg = ctx.createLinearGradient(490, 0, 790, 0);
    rg.addColorStop(0, '#7fd0f4'); rg.addColorStop(0.5, '#4aaee8'); rg.addColorStop(1, '#7fd0f4');
    ctx.fillStyle = rg; ctx.fillRect(490, 320, 300, 480);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const wy = 360 + k * 74;
      const off = (this.t * 36 + k * 60) % 120;
      ctx.beginPath(); ctx.moveTo(510, wy); ctx.quadraticCurveTo(590 + Math.sin(this.t * 2 + k) * 16, wy - 14, 660, wy); ctx.quadraticCurveTo(720, wy + 10, 770, wy); ctx.stroke();
    }
    ctx.restore();
    this.text(ctx, '🌊 강', 640, 340, 26, '#2f6aa8', { stroke: '#fff', strokeW: 6 });
    // 양쪽 풀밭 다듬기
    ctx.save(); ctx.fillStyle = 'rgba(140,220,120,.55)';
    ctx.fillRect(0, 680, 490, 120); ctx.fillRect(790, 680, 490, 120); ctx.restore();
    // 슬롯 그리기 (놓인 조각 + 유령 자리 + 반짝이 가이드)
    const targetSlot = this.carrying ? this.placed : (this.placed < 4 ? this.placed : -1);
    for (let i = 0; i < 4; i++) {
      const s = B4_SLOTS[i];
      const isPlaced = i < this.placed;
      const isNext = i === targetSlot;
      if (!isPlaced) {
        ctx.save();
        ctx.globalAlpha = isNext ? 0.75 + Math.sin(this.t * 5) * 0.25 : 0.35;
        if (i < 2) { this.rr(ctx, s.x - 20, s.y - 120, 40, 120, 8, 'rgba(255,255,255,.35)', '#fff', 4); }
        else { this.rr(ctx, 520, s.y - 18, 240, 36, 8, 'rgba(255,255,255,.35)', '#fff', 4); }
        ctx.restore();
        if (isNext && this.carrying && !this.v81) this.text(ctx, '✨ 여기!', s.x, s.y - 150 - Math.abs(Math.sin(this.t * 5)) * 10, 28, '#2f6aa8', { stroke: '#fff', strokeW: 6 });
      } else if (i < 2) {
        // 기둥 (나무 기둥)
        this.rr(ctx, s.x - 22, s.y - 130, 44, 130, 10, '#b07a3c', '#7a4e1c', 4);
        this.rr(ctx, s.x - 22, s.y - 130, 12, 130, 6, '#d09a5a');
        this.drawStar(ctx, s.x + 20, s.y - 140, 12, '#7ee08a', '#2f8a4a');
      } else {
        // 상판 (나무 판자)
        this.rr(ctx, 520, s.y - 18, 240, 36, 10, '#c98a48', '#8a5a24', 4);
        for (let k = 1; k < 6; k++) { ctx.strokeStyle = 'rgba(120,70,24,.4)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(520 + k * 40, s.y - 16); ctx.lineTo(520 + k * 40, s.y + 16); ctx.stroke(); }
        this.drawStar(ctx, 760, s.y, 12, '#7ee08a', '#2f8a4a');
      }
    }
    // 자재 더미 (오른쪽 강둑)
    const matX = 1060;
    ctx.save(); ctx.fillStyle = '#d9b784'; ctx.beginPath(); ctx.ellipse(matX, 636, 124, 34, 0, 0, TAU); ctx.fill(); ctx.restore();
    for (let i = this.placed; i < 4; i++) {
      const m = B4_MATS[i];
      const yy = 604 - (i - this.placed) * 52;
      const wig = i === this.placed && !this.carrying && this.boomIndex === 0 ? Math.sin(this.t * 5) * 4 : 0;
      if (m.kind === 'pillar') this.rr(ctx, matX - 72 + (i % 2) * 28, yy - 12 + wig, 36, 54, 8, '#b07a3c', '#7a4e1c', 4);
      else this.rr(ctx, matX - 70, yy - 10 + wig, 150, 28, 8, '#c98a48', '#8a5a24', 4);
    }
    this.text(ctx, '🪵 자재', matX, 690, 24, '#6a4418', { stroke: '#fff', strokeW: 5 });
    // 크레인차 + 붐/와이어
    const idx = this.boomDisp;
    const i0 = Math.floor(clamp(idx, 0, 4)), i1 = Math.min(4, i0 + 1), f = idx - i0;
    const hookX = B4_XS[i0] + (B4_XS[i1] - B4_XS[i0]) * f;
    const hookY = 300 + this.wireAnim * 62;
    const craneX = 320, cy = 682;
    const pivotX = craneX + 26, pivotY = 492;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c78a00'; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(hookX, 236); ctx.stroke();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(hookX, 236); ctx.stroke();
    ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hookX, 236); ctx.lineTo(hookX, hookY); ctx.stroke();
    ctx.strokeStyle = '#e04545'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(hookX, hookY + 12, 13, -Math.PI * 0.4, Math.PI * 1.1); ctx.stroke();
    ctx.restore();
    if (this.carrying) {
      const m = B4_MATS[this.placed];
      ctx.save(); ctx.translate(hookX, hookY + 28);
      if (m.kind === 'pillar') this.rr(ctx, -18, -22, 36, 58, 8, '#b07a3c', '#7a4e1c', 4);
      else this.rr(ctx, -70, -14, 140, 28, 8, '#c98a48', '#8a5a24', 4);
      ctx.restore();
    }
    this.drawVehicleAt(ctx, craneX, cy, this.vehicle.h, { flip: false, bob: false });
    if (!this.carrying && this.boomIndex === 0 && !this.v81) this.text(ctx, '✨ 여기!', matX, 500 + Math.sin(this.t * 5) * 6, 26, '#2f6aa8', { stroke: '#fff', strokeW: 6 });
    if (this.v81 && !this.done) {
      if (!this.carrying) { this.goalRing(ctx, matX, 590, 116, 100); this.goalTag(ctx, '🪵', matX, 420); }
      else {
        const s = B4_SLOTS[this.placed];
        if (s) { this.goalRing(ctx, s.x, s.y - 40, 96, 96, '255,224,90'); this.goalTag(ctx, '여기', s.x, s.y - 150); }
      }
    }
    if (this.done) {
      // 다리 위를 건너가는 아기 공룡
      const k = clamp((this.t - this.doneAt) / 2.4, 0, 1);
      const bx = 500 + k * 300;
      this.drawImgBottom(ctx, 'mg_baby_dino', bx, 444, 74, { rot: Math.sin(this.t * 8) * 0.05 });
      this.bubble(ctx, 640, 250, this.v81 ? '다리 완성! 🌉💖' : '다리 완성! 건너갈 수 있어요! 🌉💖', { size: 28, border: '#9ee3ac' });
      this.text(ctx, this.v81 ? '🌉 완성!' : '🌉 공룡섬 강 위에 다리가 영구히 생겼어요!', 640, 742, 24, '#2f7a3a', { stroke: '#fff', strokeW: 6 });
    }
  }
}

// ============================================================
// B-5 공룡 마을 꾸미기
// ============================================================
const B5_PADS = [{ x: 380, y: 520 }, { x: 600, y: 570 }, { x: 840, y: 520 }, { x: 1060, y: 570 }];

export function drawDecorItem(ctx, images, kind, x, groundY, sc, t) {
  ctx.save();
  const c = Math.cos(t * 1.3 + x * 0.01) * 0.025;
  if (kind === 'tree') {
    const img = images['isl_tree_green'];
    if (img) {
      const h = 168 * sc, w = h * (img.naturalWidth / img.naturalHeight);
      ctx.translate(x, groundY); ctx.rotate(c);
      ctx.drawImage(img, -w / 2, -h, w, h);
    }
  } else if (kind === 'flowers') {
    const img = images['isl_flowers'];
    if (img) {
      const h = 84 * sc, w = h * (img.naturalWidth / img.naturalHeight);
      ctx.translate(x, groundY); ctx.rotate(c * 0.6);
      ctx.drawImage(img, -w / 2, -h, w, h);
    }
  } else if (kind === 'lamp') {
    // v5.1: 2.5D 투명 WebP 가로등 (없으면 기존 도형 폴백)
    const limg = images && images['v51_lamp'];
    if (limg) {
      const h = 186 * sc, w = h * (limg.naturalWidth / limg.naturalHeight);
      ctx.translate(x, groundY); ctx.rotate(c * 0.4);
      ctx.drawImage(limg, -w / 2, -h, w, h);
      // 따뜻한 등불 빛무리
      const glow = ctx.createRadialGradient(0, -h * 0.86, 2, 0, -h * 0.86, 56 * sc);
      glow.addColorStop(0, 'rgba(255,240,150,.38)'); glow.addColorStop(1, 'rgba(255,240,150,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -h * 0.86, 56 * sc, 0, TAU); ctx.fill();
    } else {
      const h = 168 * sc;
      // 기둥
      ctx.fillStyle = '#7a5a3a'; ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x - 7 * sc, groundY - h, 14 * sc, h, 7 * sc); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a6a48'; ctx.beginPath(); ctx.roundRect(x - 22 * sc, groundY - 14 * sc, 44 * sc, 14 * sc, 6 * sc); ctx.fill(); ctx.stroke();
      // 등 (빛무리 + 노란 유리)
      const glow = ctx.createRadialGradient(x, groundY - h - 6 * sc, 2, x, groundY - h - 6 * sc, 70 * sc);
      glow.addColorStop(0, 'rgba(255,240,150,.85)'); glow.addColorStop(1, 'rgba(255,240,150,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, groundY - h - 6 * sc, 70 * sc, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff2a0'; ctx.strokeStyle = '#c99a30'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x - 20 * sc, groundY - h - 34 * sc, 40 * sc, 40 * sc, 10 * sc); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c98a30'; ctx.beginPath(); ctx.moveTo(x - 26 * sc, groundY - h - 32 * sc); ctx.lineTo(x, groundY - h - 52 * sc); ctx.lineTo(x + 26 * sc, groundY - h - 32 * sc); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'playground') {
    // v5.1: 2.5D 투명 WebP 미끄럼틀+그네 놀이터 (없으면 기존 도형 폴백)
    const pimg = images && images['v51_playground'];
    if (pimg) {
      const h = 190 * sc, w = h * (pimg.naturalWidth / pimg.naturalHeight);
      ctx.translate(x, groundY);
      ctx.drawImage(pimg, -w / 2, -h, w, h);
    } else {
      const h = 170 * sc;
      // 미끄럼틀 (분홍 계단 + 하늘색 미끄럼판) + 그네
      ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#b07a10'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x - 66 * sc, groundY - h, 12 * sc, h, 6 * sc); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(x - 14 * sc, groundY - h, 12 * sc, h, 6 * sc); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8fb8'; ctx.beginPath(); ctx.roundRect(x - 76 * sc, groundY - h - 8 * sc, 86 * sc, 18 * sc, 8 * sc); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#4aaee8'; ctx.lineWidth = 20 * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 2 * sc, groundY - h + 8 * sc); ctx.quadraticCurveTo(x + 48 * sc, groundY - h * 0.55, x + 60 * sc, groundY - 8 * sc); ctx.stroke();
      ctx.strokeStyle = '#8fd8ff'; ctx.lineWidth = 10 * sc;
      ctx.beginPath(); ctx.moveTo(x - 2 * sc, groundY - h + 8 * sc); ctx.quadraticCurveTo(x + 48 * sc, groundY - h * 0.55, x + 60 * sc, groundY - 8 * sc); ctx.stroke();
      // 그네
      ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 6 * sc;
      ctx.beginPath(); ctx.moveTo(x + 76 * sc, groundY); ctx.lineTo(x + 86 * sc, groundY - 108 * sc); ctx.lineTo(x + 128 * sc, groundY - 108 * sc); ctx.lineTo(x + 138 * sc, groundY); ctx.stroke();
      const sw = Math.sin(t * 2.2) * 10 * sc;
      ctx.strokeStyle = '#6a7a8a'; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.moveTo(x + 98 * sc, groundY - 108 * sc); ctx.lineTo(x + 98 * sc + sw, groundY - 42 * sc); ctx.moveTo(x + 118 * sc, groundY - 108 * sc); ctx.lineTo(x + 118 * sc + sw, groundY - 42 * sc); ctx.stroke();
      ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.roundRect(x + 86 * sc + sw, groundY - 46 * sc, 44 * sc, 12 * sc, 6 * sc); ctx.fill();
    }
  }
  ctx.restore();
}

export class BuildDecor extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.selectedKind = 'tree';
    this.decor = []; // [{pad, kind}]
    this.drag = null;
    this.pop = [0, 0, 0, 0];
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    const list = DECOR_KINDS.map((k) => ({
      act: 'kind_' + k.kind, label: (this.selectedKind === k.kind ? k.label + ' ✓' : k.label), emoji: k.emoji,
      tone: k.kind === 'tree' ? 'green' : k.kind === 'flowers' ? 'pink' : k.kind === 'lamp' ? 'yellow' : 'cyan', big: this.selectedKind === k.kind,
    }));
    return this.coreButtons(list);
  }
  carPos() { return { x: 640, y: 380 }; }
  update(dt) {
    for (let i = 0; i < 4; i++) if (this.pop[i] > 0) this.pop[i] = Math.max(0, this.pop[i] - dt * 2.4);
  }
  onSpecial(act) {
    if (act === 'special_boost') { this.popup('💨 부우웅!', 640, 300, '#3a8fd0'); this.say('부우웅! 마을이 신나요!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  selectKind(kind) {
    this.selectedKind = kind;
    this.setButtons(this.mkButtons());
    const d = decorDef(kind);
    this.hub.say(this.v81 ? `${d.emoji} ${d.label}` : `${d.emoji} ${d.label}를 골랐어요! 빈 자리를 누르면 놓여요! (놓인 것을 누르면 치워요)`, { sfx: 'pop' });
  }
  padAt(x, y) {
    for (let i = 0; i < B5_PADS.length; i++) {
      const p = B5_PADS[i];
      const dx = (x - p.x) / 104, dy = (y - (p.y - 24)) / 76;
      if (dx * dx + dy * dy <= 1) return i;
    }
    return -1;
  }
  decorAt(pad) { return this.decor.find((d) => d.pad === pad) || null; }
  syncDecor() {
    const list = this.decor.map((d) => ({ pad: d.pad, kind: d.kind }));
    this.hub.setDecor(list);
  }
  place(pad, kind) {
    if (this.done) return;
    this.decor = this.decor.filter((d) => d.pad !== pad);
    this.decor.push({ pad, kind });
    this.decor.sort((a, b) => a.pad - b.pad);
    this.pop[pad] = 1;
    const p = B5_PADS[pad];
    this.sparkBurst(p.x, p.y - 40, 12, '#ffe066', 130);
    this.dustPuff(p.x, p.y + 20, 8, '#9ed07a');
    const d = decorDef(kind);
    this.popup(`${d.emoji} 쏘옥!`, p.x, p.y - 170, '#2f7a3a');
    this.syncDecor();
    if (this.decor.length >= B5_PADS.length) {
      this.confettiBurst(640, 220, 90);
      this.heartBurst(640, 460, 14);
      this.complete(this.v81 ? '광장 완성!' : '마을이 반짝반짝 예뻐졌어요! 공룡섬에 그대로 남아요!', { dedupe: true });
    } else {
      if (this.v81) {
        // 다음 빈 자리에는 다음 꾸미기 도구가 자동 선택돼 나무·꽃·가로등·놀이터가 골고루 놓여요 (아이 손으로 언제든 변경 가능)
        const ci = DECOR_KINDS.findIndex((k) => k.kind === kind);
        this.selectedKind = DECOR_KINDS[(ci + 1) % DECOR_KINDS.length].kind;
        this.setButtons(this.mkButtons());
      }
      this.hub.say(this.v81 ? `${d.label}!` : `${d.label}을 놓았어요! ${B5_PADS.length - this.decor.length}곳 남았어요!`, { sfx: 'ding' });
    }
  }
  remove(pad) {
    if (this.done) return;
    if (!this.decorAt(pad)) return;
    this.decor = this.decor.filter((d) => d.pad !== pad);
    this.pop[pad] = 1;
    const p = B5_PADS[pad];
    this.dustPuff(p.x, p.y - 30, 10, '#cfae7a');
    this.popup('🧹 슥삭!', p.x, p.y - 150, '#8a6a3a');
    this.syncDecor();
    this.hub.say(this.v81 ? '치움!' : '치웠어요! 다른 것을 놓아 봐요!', { sfx: 'whoosh' });
  }
  onDown(x, y) {
    if (this.done) return;
    const pad = this.padAt(x, y);
    if (pad < 0) return;
    if (this.decorAt(pad)) this.drag = { pad, x, y, moved: false };
    else this.place(pad, this.selectedKind);
  }
  onMove(x, y) {
    if (!this.drag) return;
    if (Math.hypot(x - this.drag.x, y - this.drag.y) > 16) this.drag.moved = true;
    this.drag.x = x; this.drag.y = y;
  }
  onUp(x, y) {
    if (!this.drag) return;
    const d = this.drag; this.drag = null;
    const to = this.padAt(x, y);
    if (d.moved && to >= 0 && to !== d.pad) {
      const item = this.decorAt(d.pad);
      if (!item) return;
      this.decor = this.decor.filter((q) => q.pad !== d.pad && q.pad !== to);
      this.decor.push({ pad: to, kind: item.kind });
      this.decor.sort((a, b) => a.pad - b.pad);
      this.pop[to] = 1;
      this.syncDecor();
      this.hub.say(this.v81 ? '옮김!' : '옮겨 놓았어요! 🎠', { sfx: 'pop' });
    } else if (!d.moved) {
      this.remove(d.pad);
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act.startsWith('kind_')) this.selectKind(act.replace('kind_', ''));
  }
  getProgress() { return clamp(this.decor.length / B5_PADS.length, 0, 1); }
  getProgressLabel() { return this.done ? '완성!' : `${this.decor.length}/4`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'decor', done: this.done, progress: +this.getProgress().toFixed(3), selectedKind: this.selectedKind, decor: this.decor.map((d) => ({ pad: d.pad, kind: d.kind })) };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 280);
    this.cloud(ctx, 200, 110, 1.0, 0.85); this.cloud(ctx, 860, 100, 1.1, 0.8);
    drawHills(ctx, 260, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 320, '#a6e283', '#7ccb63');
    // 마을 광장 잔디 + 꽃길
    ctx.save(); ctx.fillStyle = 'rgba(255,246,210,.55)';
    ctx.beginPath(); ctx.ellipse(720, 590, 560, 130, 0, 0, TAU); ctx.fill(); ctx.restore();
    this.text(ctx, this.v81 ? '🌼 광장' : '🌼 공룡 마을 놀이터 광장 🌼', 640, 120, 30, '#2f6a3a', { stroke: '#fff', strokeW: 8 });
    // 꾸밀 자리 4곳
    const nextEmpty = this.decor.length >= 4 ? -1 : B5_PADS.findIndex((_, i) => !this.decorAt(i));
    for (let i = 0; i < 4; i++) {
      const p = B5_PADS[i];
      const item = this.decorAt(i);
      const hover = this.drag && Math.hypot(this.px - p.x, (this.py - (p.y - 24)) * 1.4) < 90;
      ctx.save();
      ctx.fillStyle = item ? 'rgba(255,255,255,.32)' : 'rgba(255,255,255,.36)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 96, 40, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = item ? '#7ee08a' : (hover ? '#ffd23c' : '#ffffff'); ctx.lineWidth = 6;
      ctx.setLineDash(item ? [] : [16, 12]);
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 88, 34, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      if (!item) {
        if (this.v81) { this.goalRing(ctx, p.x, p.y + 6, 98, 42, i === nextEmpty ? '255,224,90' : '255,255,255'); if (i === nextEmpty) this.goalTag(ctx, '여기', p.x, p.y - 46); }
        else this.text(ctx, '✨ 여기!', p.x, p.y + 46, 22, '#4a7a56', { stroke: '#fff', strokeW: 5 });
      }
      if (item) {
        const pop = this.pop[i];
        ctx.save();
        ctx.translate(p.x, p.y + 10);
        const s = 1 + pop * 0.16;
        ctx.scale(s, s);
        drawDecorItem(ctx, this.images, item.kind, 0, 0, 1, this.t);
        ctx.restore();
        if (pop > 0.05) this.sparkBurst(p.x, p.y - 50, 1, '#ffe066', 40);
      }
    }
    // 드래그 중 표시 (놓인 아이템이 손가락을 따라감)
    if (this.drag) {
      const item = this.decorAt(this.drag.pad);
      if (item && this.drag.moved) {
        ctx.save(); ctx.globalAlpha = 0.8;
        drawDecorItem(ctx, this.images, item.kind, this.drag.x, this.drag.y + 40, 0.9, this.t);
        ctx.restore();
      }
    }
    // 선택된 꾸미기 종류는 하단 버튼(✓ 강조)으로 표시
    if (this.done) this.bubble(ctx, 640, 300, this.v81 ? '광장 완성! 🎉' : '마을이 반짝반짝 예뻐졌어요! 🎉', { size: 30, border: '#9ee3ac' });
  }
}

export { DECOR_PADS };
