// v5.0 미니게임 — A. 공룡 구조대 (5미션): rescue.js
// A-1 진흙에 빠진 아기 공룡 구조 · A-2 길 잃은 아기 공룡 찾기 · A-3 소방차 출동 · A-4 공룡 병원 데려가기 · A-5 고장 난 자동차 견인
import { MissionBase, DW, DH } from '../base.js';

const TAU = Math.PI * 2;
const GROUND_Y = 640;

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
function drawRope(ctx, x1, y1, x2, y2, sag = 26, color = '#a86a2e') {
  ctx.save();
  ctx.strokeStyle = '#6b4218'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2); ctx.stroke();
  ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x1, y1, 10, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x2, y2, 11, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawReeds(ctx, x, y, t) {
  ctx.save();
  ctx.strokeStyle = '#4f8a3a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const sw = Math.sin(t * 1.8 + i) * 8;
    ctx.beginPath(); ctx.moveTo(x + i * 12, y); ctx.quadraticCurveTo(x + i * 12 + sw * 0.5, y - 34, x + i * 12 + sw, y - 64 - (i % 2) * 14); ctx.stroke();
    ctx.fillStyle = '#8a5c2a';
    ctx.beginPath(); ctx.ellipse(x + i * 12 + sw, y - 68 - (i % 2) * 14, 5, 12, 0.1, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ============================================================
// A-1 진흙에 빠진 아기 공룡 구조
// ============================================================
export class RescueMud extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.phase = 'seek';
    this.carX = 210; this.disp = 210;
    this.dinoX = 455; this.dinoDisp = 455;
    this.hooked = false;
    this.pulls = 0;
    this.hop = 0;
    this.message = '';
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    if (this.phase === 'hooked' || this.phase === 'done') {
      return this.coreButtons([
        { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
        { act: 'pull', label: this.v81 ? '끌어' : '끌고 나오기', emoji: '💪', tone: 'green', big: true },
        { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
      ]);
    }
    return this.coreButtons([
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'special_hook', label: this.v81 ? '고리' : '견인 고리', emoji: '🪝', tone: 'orange', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ]);
  }
  carPos() { return { x: this.disp, y: GROUND_Y - 60 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 10);
    this.dinoDisp += (this.dinoX - this.dinoDisp) * Math.min(1, dt * 8);
    if (this.phase === 'done') this.hop = Math.abs(Math.sin((this.t - this.doneAt) * 7)) * 34;
  }
  onSpecial(act) {
    if (act === 'special_hook') { this.tryHook(); return true; }
    if (act === 'special_boost') { this.moveCar(60); this.popup('💨 부우웅!', this.disp, GROUND_Y - 190, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  moveCar(dx) {
    if (this.phase === 'done') return;
    const lo = this.hooked ? 210 : 150, hi = 1050;
    this.carX = clamp(this.carX + dx, lo, hi);
    if (this.hooked) { this.dinoX = this.carX + 205; this.checkPull(); }
    this.dustPuff(this.disp, GROUND_Y - 6, 4, '#8a7a5a');
  }
  checkPull() {
    if (this.dinoX >= 905 && this.phase !== 'done') {
      this.phase = 'done';
      this.hooked = false;
      this.hop = 0;
      this.heartBurst(this.dinoDisp, GROUND_Y - 120, 16);
      this.sparkBurst(this.dinoDisp, GROUND_Y - 100, 14, '#ffe066');
      this.setButtons(this.mkButtons());
      this.complete('구조 성공! 고마워!', { dedupe: true });
    }
  }
  // v6 3~4세 원터치: 버튼 한 번이면 충분 — 멀면 스스로 아기 공룡 앞까지 달려가서 고리를 겁니다 (자동 보정·관대 판정)
  getHintAct() { return this.phase === 'hooked' ? 'pull' : 'special_hook'; }
  tryHook() {
    if (this.phase === 'done') return;
    if (this.hooked) { this.say('이미 걸었어!'); return; }
    let dist = Math.abs((this.carX + 62) - this.dinoX);
    if (dist > 185) {
      // 자동 보정: 고리를 걸 수 있는 자리까지 알아서 이동
      this.carX = clamp(this.dinoX - 102, 150, 1050);
      this.dustPuff(this.disp, GROUND_Y - 6, 6, '#8a7a5a');
      this.popup('💨 가까이!', this.disp + 20, GROUND_Y - 160, '#3a8fd0');
      dist = Math.abs((this.carX + 62) - this.dinoX);
    }
    if (dist <= 320) {
      this.hooked = true;
      this.phase = 'hooked';
      this.dinoX = this.carX + 205;
      this.hop = 0.01;
      this.popup('🪝 철컥!', this.disp + 40, GROUND_Y - 170, '#b06a00');
      this.hub.say('철컥!', { sfx: 'pop' });
      this.setButtons(this.mkButtons());
    }
  }
  onAction(act) {
    if (this.phase === 'done') return;
    if (act === 'left') { this.moveCar(-90); this.say('뒤로!'); }
    else if (act === 'right') { this.moveCar(90); this.say(this.hooked ? '끌고!' : '앞으로!'); }
    else if (act === 'pull') {
      if (!this.hooked) { this.say('고리 먼저!'); return; }
      this.moveCar(150);
      this.pulls++;
      this.dustPuff(this.dinoDisp, GROUND_Y - 20, 10, '#7a5a3a');
      this.sparkBurst(this.disp + 30, GROUND_Y - 70, 4, '#8fe0ff', 80);
      if (this.v81) this.popup(this.pulls % 2 ? '힘!' : '쏘옥!', this.dinoDisp, GROUND_Y - 170, '#2f7a3a');
      this.hub.say(this.pulls % 2 ? '힘!' : '쏘옥!', { sfx: 'whoosh' });
    }
  }
  getProgress() {
    if (this.phase === 'done') return 1;
    const base = this.hooked ? 0.15 : 0;
    const pull = clamp((this.dinoX - 455) / (905 - 455), 0, 1);
    return Math.min(1, base + 0.85 * pull);
  }
  getProgressLabel() { return this.phase === 'done' ? '성공!' : this.hooked ? `${Math.round(clamp((this.dinoX - 455) / 450, 0, 1) * 100)}%` : (this.v81 ? '고리' : '고리 걸기'); }
  getState() {
    return { id: this.id, phase: this.phase, done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), dinoX: Math.round(this.dinoX), hooked: this.hooked, pulls: this.pulls };
  }
  draw(ctx) {
    // 배경
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeecd', 330);
    this.cloud(ctx, 180, 140, 1.0, 0.85); this.cloud(ctx, 760, 110, 1.2, 0.8); this.cloud(ctx, 1100, 160, 0.8, 0.8);
    drawHills(ctx, 300, '#8fd96f', '#6cc063');
    this.grassGrad(ctx, 360, '#93da76', '#69bd58');
    // 진흙 늪 (왼쪽~가운데)
    ctx.save();
    ctx.fillStyle = '#6f8a52';
    ctx.beginPath(); ctx.ellipse(430, 600, 330, 98, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath(); ctx.ellipse(430, 604, 290, 82, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a6238';
    ctx.beginPath(); ctx.ellipse(430, 592, 240, 60, 0, 0, TAU); ctx.fill();
    // 진흙 방울
    for (let i = 0; i < 9; i++) {
      const px = 250 + i * 46 + Math.sin(this.t * 1.5 + i) * 6;
      const py = 596 + Math.sin(this.t * 2.2 + i * 1.3) * 8;
      ctx.fillStyle = 'rgba(160,116,66,.8)';
      ctx.beginPath(); ctx.arc(px, py, 6 + (i % 3) * 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
    drawReeds(ctx, 140, 600, this.t); drawReeds(ctx, 690, 590, this.t);
    // 안전 구역 (오른쪽 잔디 언덕 + 깃발)
    ctx.save();
    ctx.fillStyle = '#7fd46a';
    ctx.beginPath(); ctx.ellipse(1020, 630, 250, 86, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a7e88e';
    ctx.beginPath(); ctx.ellipse(1020, 622, 210, 62, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.ellipse(1020, 628, 178, 52, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    // 깃발
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(1150, 610); ctx.lineTo(1150, 470); ctx.stroke();
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath(); ctx.moveTo(1150, 474); ctx.lineTo(1210, 492); ctx.lineTo(1150, 512); ctx.closePath(); ctx.fill();
    ctx.restore();
    this.text(ctx, this.v81 ? '🏠 안전' : '🏠 안전 구역', 1010, 690, 26, '#2f7a3a', { stroke: '#fff', strokeW: 6 });
    // 아기 공룡 (진흙에 반쯤 빠짐)
    const inMud = !this.hooked && this.phase !== 'done';
    const hopY = this.phase === 'done' ? this.hop : (this.hooked ? Math.abs(Math.sin(this.t * 8)) * 6 : 0);
    const dx = this.dinoDisp;
    if (this.phase !== 'done' || true) {
      const digY = inMud ? 34 : 0;
      this.groundShadow(ctx, dx, GROUND_Y + 2, 66, 16, 0.24);
      this.drawImgBottom(ctx, 'mg_baby_dino', dx, GROUND_Y + 6 - hopY + digY, 132, { rot: inMud ? Math.sin(this.t * 3) * 0.05 : Math.sin(this.t * 4) * 0.05 });
      if (inMud) {
        // 진흙이 몸 아래를 덮음
        ctx.save();
        ctx.fillStyle = '#7a5630';
        ctx.beginPath(); ctx.ellipse(dx, GROUND_Y + 4, 62, 18, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8f6538';
        ctx.beginPath(); ctx.ellipse(dx - 16, GROUND_Y + 2, 18, 8, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dx + 20, GROUND_Y + 5, 14, 6, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    // 아기 공룡 말풍선
    if (this.v81) {
      if (this.phase === 'seek') { this.goalRing(ctx, dx, GROUND_Y - 34, 88, 70); this.goalTag(ctx, '구해줘', dx, GROUND_Y - 150); }
      else if (this.phase === 'hooked') this.goalRing(ctx, 1020, 628, 160, 50);
    }
    if (this.phase === 'seek' && !this.v81) this.bubble(ctx, dx, GROUND_Y - 130, this.v81 ? '도와줘!' : '도와줘요~ 🥺', { size: 24, border: '#ffc0a0' });
    else if (this.phase === 'hooked') this.bubble(ctx, dx, GROUND_Y - 130, this.v81 ? '끌어줘! 😆' : '끌어줘서 고마워! 😆', { size: 22 });
    else if (this.phase === 'done') this.bubble(ctx, dx, GROUND_Y - 170 - hopY, this.v81 ? '고마워! 💖' : '구조 성공! 고마워! 💖', { size: 26, border: '#ff9ec4' });
    // 견인차
    const cy = GROUND_Y;
    // 연결선 (견인차 뒤쪽 → 아기 공룡)
    if (this.hooked) {
      const x1 = this.disp - 74, y1 = cy - 100;
      const x2 = dx - 48, y2 = cy - 80;
      drawRope(ctx, x1, y1, x2, y2, -14 + Math.sin(this.t * 9) * 3);
    }
    this.drawVehicleAt(ctx, this.disp, cy, this.vehicle.h, { flip: false });
    // 견인 고리 아이콘
    if (!this.hooked && this.phase === 'seek') {
      const d = Math.abs((this.carX + 62) - this.dinoX);
      if (d <= 185) { if (this.v81) this.goalTag(ctx, '🪝', this.disp + 30, cy - 196, { hand: false, size: 26 }); else this.text(ctx, '🪝 여기서 고리를 걸어요!', this.disp + 30, cy - 190, 24, '#b0560a', { stroke: '#fff', strokeW: 6 }); }
    }
    // 진흙 밖으로 화살표 안내
    if (this.hooked) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(this.t * 5) * 0.35;
      this.text(ctx, this.v81 ? '🏠 →' : '안전 구역 →', 900, 540, 30, '#2f7a3a', { stroke: '#fff', strokeW: 7 });
      ctx.restore();
    }
  }
}

// ============================================================
// A-2 길 잃은 아기 공룡 찾기
// ============================================================
const A2_SPOTS = [{ x: 520, y: 560 }, { x: 760, y: 560 }, { x: 1000, y: 560 }];
const A2_CORRECT = 1;

export class RescueLostBaby extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.carX = 180; this.disp = 180;
    this.searched = [false, false, false];
    this.found = false;
    this.following = false;
    this.reunited = false;
    this.babyX = A2_SPOTS[A2_CORRECT].x;
    this.babyDisp = this.babyX;
    this.hintGlow = 0;
    this.hintTimer = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    const list = [
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'search', label: this.found ? (this.v81 ? '데려가' : '데려가요') : (this.v81 ? '찾기' : '찾아보기'), emoji: '🔍', tone: 'orange', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ];
    return this.coreButtons(list);
  }
  carPos() { return { x: this.disp, y: GROUND_Y - 60 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 10);
    if (this.following) this.babyX = this.carX + 160;
    this.babyDisp += (this.babyX - this.babyDisp) * Math.min(1, dt * 10);
    if (!this.found) {
      this.hintTimer += dt;
      if (this.hintTimer > 2.2) this.hintGlow = Math.min(1, this.hintGlow + dt * 2);
    }
  }
  onSpecial(act) {
    if (act === 'special_boost') { this.moveCar(70); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  nearSpot() {
    for (let i = 0; i < A2_SPOTS.length; i++) if (Math.abs(this.carX - A2_SPOTS[i].x) <= 115) return i;
    return -1;
  }
  moveCar(dx) {
    if (this.reunited) return;
    this.carX = clamp(this.carX + dx, 150, 1100);
    this.dustPuff(this.disp, GROUND_Y - 6, 4, '#8a7a5a');
    if (this.following && this.carX <= 250) this.reunite();
  }
  reunite() {
    this.reunited = true;
    this.following = false;
    this.babyX = 230; this.babyDisp = 230;
    this.heartBurst(240, GROUND_Y - 180, 22);
    this.sparkBurst(240, GROUND_Y - 130, 16, '#ffe066');
    this.phase = 'done';
    this.setButtons(this.coreButtons([
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ]));
    this.complete('다시 만났다! 고마워!', { dedupe: true });
  }
  doSearch() {
    if (this.reunited) return;
    if (this.found) {
      if (this.v81) {
        // 찾은 뒤에는 큰 버튼(데려가)이 부모님 쪽으로 차를 데려가요 — 벌점·대기 없음
        if (this.carX > 250) { this.moveCar(-190); this.dustPuff(this.disp, GROUND_Y - 6, 4, '#8a7a5a'); this.hub.say('데려가!', { sfx: 'vroom' }); }
        return;
      }
      this.hub.say(this.carX > 250 ? '아기 공룡을 부모님에게 데려다줘요! [뒤로]를 눌러요!' : '부모님에게 데려다줘요!', { sfx: 'tap' });
      return;
    }
    let idx = this.nearSpot();
    if (this.v81 && (idx < 0 || (idx === A2_CORRECT ? this.found : this.searched[idx]))) {
      // 자동 보정: 아직 안 찾은 가까운 자리로 차가 먼저 달려가서 같은 탭에 찾아봐요
      const cands = [0, 1, 2].filter((i) => (i === A2_CORRECT ? !this.found : !this.searched[i]));
      if (cands.length) {
        let best = cands[0];
        for (const i of cands) if (Math.abs(A2_SPOTS[i].x - this.carX) < Math.abs(A2_SPOTS[best].x - this.carX)) best = i;
        this.carX = A2_SPOTS[best].x;
        this.dustPuff(this.disp, GROUND_Y - 6, 6, '#8a7a5a');
        idx = best;
      }
    }
    if (idx < 0) { this.hub.say(this.v81 ? '앞으로!' : '반짝이는 숲 속 자리로 가까이 가요! [앞으로]를 눌러요!', { sfx: 'oops' }); return; }
    if (this.searched[idx]) { this.hub.say(this.v81 ? '다른 곳!' : '여기는 이미 찾아봤어요! 다음 자리를 찾아요!', { sfx: 'oops' }); return; }
    if (idx === A2_CORRECT) {
      this.found = true;
      this.following = true;
      this.babyX = this.carX + 160;
      this.heartBurst(A2_SPOTS[idx].x, GROUND_Y - 120, 10);
      this.sparkBurst(A2_SPOTS[idx].x, GROUND_Y - 100, 14, '#ffe066');
      this.popup('앗! 엄마!', A2_SPOTS[idx].x, GROUND_Y - 170, '#c23a7a');
      this.hub.say(this.v81 ? '찾았다!' : '아기 공룡을 찾았어요! 이제 [뒤로]를 눌러 부모님에게 데려다줘요!', { sfx: 'happy' });
      this.setButtons(this.mkButtons());
    } else {
      this.searched[idx] = true;
      this.dustPuff(A2_SPOTS[idx].x, GROUND_Y - 60, 10, '#cfae7a');
      this.popup(this.v81 ? '빈 곳! 💨' : '쉿~ 여기도 아니야!', A2_SPOTS[idx].x, GROUND_Y - 160, '#8a6a3a');
      this.hub.say(this.v81 ? '빈 곳!' : '여기는 비어 있어요! 다른 곳을 찾아봐요!', { sfx: 'oops' });
    }
  }
  onAction(act) {
    if (this.reunited) return;
    const step = this.v81 ? 190 : 95;
    if (act === 'left') { this.moveCar(-step); this.say(this.following ? '데려가!' : '뒤로!'); }
    else if (act === 'right') { this.moveCar(step); this.say(this.following ? '같이 가!' : '앞으로!'); }
    else if (act === 'search') this.doSearch();
  }
  getHintAct() { return this.done ? null : 'search'; }
  getProgress() {
    if (this.reunited) return 1;
    if (this.found) return 0.55 + 0.45 * clamp((760 - this.carX) / (760 - 250), 0, 1);
    return 0.12 * this.searched.filter(Boolean).length;
  }
  getProgressLabel() {
    if (this.reunited) return '성공!';
    if (this.found) return '데려가';
    return `${this.searched.filter(Boolean).length}/3`;
  }
  getState() {
    return { id: this.id, phase: this.reunited ? 'done' : this.found ? 'return' : 'search', done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), searched: this.searched.slice(), found: this.found, following: this.following, reunited: this.reunited };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#9ad8ff', '#d6efff', '#fff0d2', 310);
    this.cloud(ctx, 240, 130, 0.9, 0.8); this.cloud(ctx, 980, 120, 1.1, 0.8);
    drawHills(ctx, 290, '#7fd07a', '#5bb563');
    this.grassGrad(ctx, 340, '#86d472', '#5fae57');
    // 숲 배경 나무들
    const trees = [[90, 520, 150], [360, 500, 130], [640, 510, 140], [880, 505, 135], [1140, 510, 150]];
    for (const [tx, ty, th] of trees) this.drawImgBottom(ctx, 'isl_tree_green', tx, ty + 46, th, { rot: this.sway(this.t, tx) });
    // 잠자는 아기 자리 풀숲 (3곳)
    // v8.1: 다음에 찾아볼 가까운 자리 표시
    let v81Next = -1;
    if (this.v81 && !this.found) {
      let bd = Infinity;
      for (let i = 0; i < 3; i++) {
        const ok = i === A2_CORRECT || !this.searched[i];
        if (!ok) continue;
        const dd = Math.abs(A2_SPOTS[i].x - this.carX);
        if (dd < bd) { bd = dd; v81Next = i; }
      }
    }
    for (let i = 0; i < 3; i++) {
      const sp = A2_SPOTS[i];
      const isCorrect = i === A2_CORRECT;
      const hidden = isCorrect && !this.found;
      const glow = isCorrect && this.hintGlow > 0 && !this.found ? 0.5 + Math.sin(this.t * 4) * 0.3 : 0;
      if (glow > 0) {
        ctx.save(); ctx.globalAlpha = glow;
        ctx.fillStyle = 'rgba(255,236,150,.6)';
        ctx.beginPath(); ctx.arc(sp.x, sp.y + 10, 92, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (this.v81 && (isCorrect ? !this.found : !this.searched[i])) {
        this.goalRing(ctx, sp.x, sp.y + 46, 96, 62, i === v81Next ? '255,224,90' : '255,255,255');
      }
      // 풀숲
      ctx.save();
      ctx.fillStyle = hidden ? '#3f9a4c' : '#58b25c';
      ctx.beginPath();
      for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI; ctx.lineTo(sp.x + Math.cos(a) * 78, sp.y + 46 + Math.sin(a) * 78); }
      ctx.ellipse(sp.x, sp.y + 46, 78, 46, 0, Math.PI, 0, true);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7ccf6e';
      ctx.beginPath(); ctx.ellipse(sp.x - 20, sp.y + 14, 26, 16, 0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sp.x + 24, sp.y + 18, 24, 15, -0.4, 0, TAU); ctx.fill();
      ctx.restore();
      if (hidden) {
        // 숨은 아기 공룡의 살짝 보이는 꼬리/머리
        this.drawImg(ctx, 'mg_baby_dino', sp.x + 4, sp.y + 10, 84, { alpha: 0.92 });
        if (!this.searched[i]) this.bubble(ctx, sp.x, sp.y - 68, i === A2_CORRECT ? '…🦕?' : '❓', { size: 26, border: '#ffd280' });
      } else if (!isCorrect) {
        this.bubble(ctx, sp.x, sp.y - 56, this.searched[i] ? '💨' : '❓', { size: 26, border: '#c8d6e0' });
      } else if (this.found) {
        this.bubble(ctx, sp.x, sp.y - 66, '찾았다! 🎉', { size: 24, border: '#ff9ec4' });
      }
    }
    // 부모 트리케라톱스 (왼쪽)
    const pBounce = this.reunited ? Math.abs(Math.sin((this.t - this.doneAt) * 7)) * 26 : Math.abs(Math.sin(this.t * 2)) * 3;
    this.groundShadow(ctx, 175, GROUND_Y + 4, 110, 24, 0.24);
    this.drawImgBottom(ctx, 'isl_glb_trike_0', 175, GROUND_Y + 8 - pBounce, 218);
    if (!this.found && !this.reunited) this.bubble(ctx, 190, GROUND_Y - 226, this.v81 ? '아기 어디?' : '우리 아기 어디 있지? 🥺', { size: 24, border: '#ffc0a0' });
    else if (this.reunited) this.bubble(ctx, 210, GROUND_Y - 250 - pBounce, this.v81 ? '고마워! 💖' : '내 아기야! 고마워! 💖', { size: 26, border: '#ff9ec4' });
    if (this.v81 && this.found && !this.reunited) this.goalRing(ctx, 175, GROUND_Y - 30, 104, 78);
    // 아기 (찾은 뒤: 차를 따라감 / 재회: 부모 옆에서 깡총)
    if (this.found) {
      const hop = Math.abs(Math.sin(this.t * 8)) * (this.reunited ? 26 : 10);
      const bx = this.reunited ? 250 : this.babyDisp;
      this.groundShadow(ctx, bx, GROUND_Y + 2, 40, 12, 0.22);
      this.drawImgBottom(ctx, 'mg_baby_dino', bx, GROUND_Y + 6 - hop, 108, { rot: Math.sin(this.t * 8) * 0.06 });
      if (!this.reunited) this.bubble(ctx, bx, GROUND_Y - 118 - hop, '엄마! 🥰', { size: 20, border: '#ffc0a0' });
    }
    // 자동차
    this.drawVehicleAt(ctx, this.disp, GROUND_Y, this.vehicle.h, { flip: false });
    // 미니맵 힌트 (오른쪽 위: 부모·나·3곳의 ❓ 자리)
    ctx.save();
    const mx = 992, my = 96, mw = 262, mh = 92;
    this.rr(ctx, mx, my, mw, mh, 18, 'rgba(255,255,255,.92)', '#b9d8ef', 3);
    this.text(ctx, '🗺️ 숲 지도', mx + 60, my + 16, 16, '#4a6a88');
    ctx.strokeStyle = '#c9d8e4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx + 20, my + 58); ctx.lineTo(mx + mw - 20, my + 58); ctx.stroke();
    const toMap = (wx) => mx + 22 + ((wx - 120) / 1020) * (mw - 44);
    // 부모
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(toMap(175), my + 58, 9, 0, TAU); ctx.fill();
    this.text(ctx, '부모', toMap(175), my + 78, 13, '#a2672a');
    // 3곳 자리
    for (let i = 0; i < 3; i++) {
      const px = toMap(A2_SPOTS[i].x);
      const isC = i === A2_CORRECT;
      const showHint = isC && this.hintGlow > 0 && !this.found;
      ctx.fillStyle = this.searched[i] && !isC ? '#c3cfd8' : (showHint ? '#ffd23c' : '#8fd08a');
      ctx.beginPath(); ctx.arc(px, my + 58, 10, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      this.text(ctx, showHint ? '✨' : (this.searched[i] && !isC ? '✓' : '?'), px, my + 58, 15, showHint ? '#b06a00' : '#2f6a3a');
    }
    // 나(차)
    ctx.fillStyle = '#3b8fd8'; ctx.beginPath(); ctx.arc(toMap(this.carX), my + 42, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }
}

// ============================================================
// A-3 소방차 출동! 불꽃을 꺼요
// ============================================================
const A3_FLAMES = [
  { id: 0, x: 650, y: 560, hp: 2, out: false },
  { id: 1, x: 830, y: 470, hp: 2, out: false },
  { id: 2, x: 1000, y: 560, hp: 2, out: false },
  { id: 3, x: 760, y: 618, hp: 2, out: false },
];

export class RescueFire extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.carX = 210; this.disp = 210;
    this.aim = 1; // 1 = 오른쪽, -1 = 왼쪽
    this.water = 100;
    this.flames = A3_FLAMES.map((f) => ({ ...f, shake: 0, pop: 0 }));
    this.extinguished = 0;
    this.sprays = 0;
    this.jets = [];
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    const list = this.v81 ? [
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'special_water', label: '물대포', emoji: '💦', tone: 'cyan', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ] : [
      { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
      { act: 'aim', label: this.aim > 0 ? '방향 ▶' : '◀ 방향', emoji: '🎯', tone: 'purple' },
      { act: 'special_water', label: '물대포', emoji: '💦', tone: 'cyan', big: true },
      { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
    ];
    return this.coreButtons(list);
  }
  carPos() { return { x: this.disp, y: GROUND_Y - 60 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 10);
    if (this.water < 100) this.water = Math.min(100, this.water + (this.v81 ? 150 : 62) * dt);
    for (const f of this.flames) { if (f.shake > 0) f.shake = Math.max(0, f.shake - dt * 4); if (f.pop > 0) f.pop += dt; }
    for (const j of this.jets) { j.life += dt; }
    this.jets = this.jets.filter((j) => j.life < 0.55);
  }
  onSpecial(act) {
    if (act === 'special_water') { this.spray(); return true; }
    if (act === 'special_boost') { this.moveCar(80); this.popup('💨 부우웅!', this.disp, GROUND_Y - 190, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  moveCar(dx) {
    if (this.done) return;
    this.carX = clamp(this.carX + dx, 150, 1150);
    this.dustPuff(this.disp, GROUND_Y - 6, 4, '#8a7a5a');
  }
  getHintAct() { return this.done ? null : 'special_water'; }
  spray() {
    if (this.done) return;
    if (!this.v81 && this.water < 20) { this.hub.say('물탱크를 채우는 중이에요! 잠깐 기다려요! 💧', { sfx: 'oops' }); return; }
    if (this.v81) {
      // 빗나가도 자동 보정: 남은 불꽃 중 가장 가까운 곳으로 차가 다가가 그 쪽으로 물을 뿌려요
      let near = null, nd = Infinity;
      for (const f of this.flames) { if (f.out) continue; const dd = Math.abs(f.x - this.carX); if (dd < nd) { nd = dd; near = f; } }
      if (!near) return;
      if (nd > 420 || (near.x - (this.carX + this.aim * 78)) * this.aim < 0) {
        this.aim = 1;
        this.carX = clamp(near.x - 320, 150, 1150);
        this.dustPuff(this.disp, GROUND_Y - 6, 5, '#8a7a5a');
        this.popup('💨 가까이!', this.disp, GROUND_Y - 170, '#3a8fd0');
      }
    }
    this.water = this.v81 ? Math.max(0, this.water - 20) : this.water - 20;
    this.sprays++;
    const nx = this.carX + this.aim * 78, ny = GROUND_Y - 92;
    // 목표 불꽃: 조준 방향 쪽 + 사거리 480 안에서 가장 가까운 불꽃
    let target = null, best = Infinity;
    for (const f of this.flames) {
      if (f.out) continue;
      const dx = f.x - nx;
      if (this.aim > 0 ? dx < -30 : dx > 30) continue;
      if (Math.abs(dx) > 490) continue;
      if (Math.abs(dx) < best) { best = Math.abs(dx); target = f; }
    }
    if (target) {
      this.jets.push({ x1: nx, y1: ny, x2: target.x, y2: target.y - 26, life: 0, hit: target, aim: this.aim });
      target.shake = 1;
      target.hp -= 1;
      this.sparkBurst(target.x, target.y - 26, 10, '#9fe4ff', 150);
      for (let i = 0; i < 8; i++) this.spawn({ type: 'smoke', x: target.x + (Math.random() - 0.5) * 40, y: target.y - 30 + (Math.random() - 0.5) * 26, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 50, life: 0.7, size: 16 + Math.random() * 10, color: '#ffffff' });
      this.hub.say(target.hp <= 0 ? '꺼졌다!' : '슉슉!', { sfx: 'splash' });
      if (target.hp <= 0) {
        target.out = true;
        target.pop = 0.01;
        this.extinguished++;
        this.popup('💨 꺼졌다!', target.x, target.y - 70, '#2e8fd6');
        this.sparkBurst(target.x, target.y - 30, 10, '#ffe066', 120);
        if (this.extinguished >= this.flames.length) {
          this.heartBurst(880, 470, 16);
          this.confettiBurst(640, 260, 70);
          this.complete('불을 모두 껐어! 고마워!', { dedupe: true });
        }
      }
    } else {
      this.jets.push({ x1: nx, y1: ny, x2: nx + this.aim * 320, y2: ny + 18, life: 0, hit: null, aim: this.aim });
      this.hub.say(this.v81 ? '슉!' : (this.aim > 0 ? '불꽃이 저쪽에 없어요! [앞으로] 가거나 [방향]을 바꿔요!' : '불꽃이 저쪽에 없어요! 방향을 바꿔 봐요!'), { sfx: 'splash' });
    }
    this.setButtons(this.mkButtons());
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'left') { this.moveCar(-100); this.say('뒤로!'); }
    else if (act === 'right') { this.moveCar(100); this.say('앞으로!'); }
    else if (act === 'aim') { this.aim = -this.aim; this.setButtons(this.mkButtons()); this.hub.say(this.aim > 0 ? '오른쪽 ▶' : '◀ 왼쪽', { sfx: 'pop' }); }
    else if (act === 'special_water') this.spray();
  }
  getProgress() {
    if (this.done) return 1;
    let left = 0; for (const f of this.flames) left += Math.max(0, f.hp);
    return clamp(1 - left / (this.flames.length * 2), 0, 1);
  }
  getProgressLabel() { return `🔥 ${this.extinguished}/4`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'spray', done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), aim: this.aim, water: Math.round(this.water), sprays: this.sprays, extinguished: this.extinguished, flames: this.flames.map((f) => ({ id: f.id, hp: f.hp, out: f.out })) };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 320);
    this.cloud(ctx, 200, 130, 1.0, 0.85); this.cloud(ctx, 820, 110, 1.15, 0.8);
    drawHills(ctx, 300, '#8fd96f', '#6cc063');
    this.grassGrad(ctx, 350, '#93da76', '#6abd59');
    // 작은 마을 풍경 (집·울타리·꽃) — v5.1: 2.5D 투명 WebP 집 2채로 교체 (없으면 기존 도형 폴백)
    const houses = [[420, 470, 150, '#ffd9a0', '#e0705a', 'v51_house_orange'], [1120, 460, 150, '#ffe6b8', '#5a9ad8', 'v51_house_blue']];
    for (const [hx, hy, hh, wall, roof, imgKey] of houses) {
      const himg = this.images && this.images[imgKey];
      if (himg) {
        this.groundShadow(ctx, hx, hy + 44, 64, 12, 0.2);
        this.drawImgBottom(ctx, himg, hx, hy + 46, 168);
        continue;
      }
      this.rr(ctx, hx - 58, hy - 60, 116, 100, 12, wall, '#b58a5a', 4);
      ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(hx - 76, hy - 56); ctx.lineTo(hx, hy - 120); ctx.lineTo(hx + 76, hy - 56); ctx.closePath(); ctx.fill();
      this.rr(ctx, hx - 20, hy - 30, 40, 40, 8, '#8fd0ff', '#7a5a2a', 3);
      this.rr(ctx, hx - 10, hy + 8, 20, 32, 6, '#b06a3a');
    }
    // 불꽃들
    let v81Near = null, v81Nd = Infinity;
    if (this.v81) for (const f of this.flames) { if (f.out) continue; const dd = Math.abs(f.x - this.carX); if (dd < v81Nd) { v81Nd = dd; v81Near = f; } }
    for (const f of this.flames) {
      const fy = f.y;
      if (this.v81 && !f.out) {
        this.goalRing(ctx, f.x, fy - 40, 64, 88, f === v81Near ? '255,224,90' : '255,255,255');
        if (f === v81Near) this.goalTag(ctx, '💦', f.x, fy - 160);
      }
      if (f.out) {
        // 꺼진 자리: 작은 연기·꽃
        if (f.pop > 0 && f.pop < 1.6) {
          ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.pop / 1.6);
          for (let i = 0; i < 3; i++) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(f.x + Math.sin(f.pop * 6 + i) * 16, fy - 20 - f.pop * 40 - i * 14, 14 + f.pop * 10, 0, TAU); ctx.fill(); }
          ctx.restore();
        }
        this.drawStar(ctx, f.x, fy - 18, 14, '#8fe0a0', '#3a9a58');
        continue;
      }
      const fl = Math.sin(this.t * 10 + f.id * 1.7) * 6;
      const sh = f.shake > 0 ? Math.sin(this.t * 50) * 6 * f.shake : 0;
      const sx = f.x + sh;
      const scale = f.hp >= 2 ? 1 : 0.72;
      ctx.save();
      ctx.translate(sx, fy);
      ctx.scale(scale, scale);
      // 불꽃 바깥 (주황)
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.moveTo(0, -118 - fl);
      ctx.bezierCurveTo(40, -78, 56, -48, 46, -14);
      ctx.bezierCurveTo(38, 14, -38, 14, -46, -14);
      ctx.bezierCurveTo(-56, -48, -40, -78, 0, -118 - fl);
      ctx.closePath(); ctx.fill();
      // 안쪽 (노랑)
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(0, -82 - fl * 0.5);
      ctx.bezierCurveTo(24, -54, 32, -32, 24, -8);
      ctx.bezierCurveTo(16, 12, -16, 12, -24, -8);
      ctx.bezierCurveTo(-32, -32, -24, -54, 0, -82 - fl * 0.5);
      ctx.closePath(); ctx.fill();
      // 귀여운 얼굴
      ctx.fillStyle = '#4a2a10';
      ctx.beginPath(); ctx.arc(-14, -34, 6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(14, -34, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-12, -36, 2.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(16, -36, 2.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -20, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.restore();
      // 남은 물방울 표시
      this.text(ctx, f.hp >= 2 ? '💧💧' : '💧', f.x, fy - 136 - fl, 20, '#2e8fd6', { stroke: '#fff', strokeW: 4 });
    }
    // 소방차
    const cY = GROUND_Y;
    this.drawVehicleAt(ctx, this.disp, cY, this.vehicle.h, { flip: this.aim < 0 && this.vehicle.id === 'explorer' ? false : false });
    // 물대포 노즐 + 조준 화살표
    const nx = this.disp + this.aim * 78, ny = cY - 92;
    ctx.save();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + this.aim * 46, ny - 18); ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(nx, ny, 11, 0, TAU); ctx.fill();
    ctx.restore();
    // 물줄기 (발사 직후 0.55초)
    for (const j of this.jets) {
      const k = j.life / 0.55;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k * 0.7);
      const steps = 18;
      for (let i = 0; i < steps; i++) {
        const u = (i / steps + k * 0.9) % 1;
        const px = j.x1 + (j.x2 - j.x1) * u;
        const py = j.y1 + (j.y2 - j.y1) * u - Math.sin(u * Math.PI) * 46;
        ctx.fillStyle = i % 2 ? '#7fd8ff' : '#d8f4ff';
        ctx.beginPath(); ctx.arc(px, py, 9 - u * 4.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // 차 위 물탱크 게이지
    const gx = this.disp - 70, gy = cY - this.vehicle.h - 46;
    this.rr(ctx, gx, gy, 140, 26, 13, 'rgba(255,255,255,.9)', '#7fc4ef', 3);
    this.rr(ctx, gx + 4, gy + 4, 132 * (this.water / 100), 18, 9, '#4fb7ef');
    this.text(ctx, `💧 ${Math.round(this.water)}%`, gx + 70, gy - 16, 18, '#2e7ab8', { stroke: '#fff', strokeW: 5 });
    if (this.done) this.bubble(ctx, 640, 250, this.v81 ? '다 꼈어! 🎉' : '불을 모두 껐어! 마을을 지켰어요! 🎉', { size: 30, border: '#9ee3ac' });
  }
}

// ============================================================
// A-4 공룡 병원 데려가기
// ============================================================
export class RescueHospital extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.phase = 'seek'; // seek → carry → arrive → treat → done
    this.carX = 200; this.disp = 200;
    this.dinoX = 430; this.dinoDisp = 430;
    this.carrying = false;
    this.tools = { tool_stetho: false, tool_band: false, tool_temp: false };
    this.toolFx = 0;
    this.lastTool = null;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  toolsCount() { return Object.keys(this.tools).filter((k) => this.tools[k]).length; }
  mkButtons() {
    if (this.phase === 'seek') {
      return this.coreButtons([
        { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
        { act: 'pickup', label: '태우기', emoji: '🦕', tone: 'orange', big: true },
        { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
      ]);
    }
    if (this.phase === 'carry') {
      return this.coreButtons([
        { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
        { act: 'right', label: this.v81 ? '병원' : '병원으로', emoji: '🏥', tone: 'green', big: true },
      ]);
    }
    if (this.phase === 'arrive') {
      return this.coreButtons([{ act: 'treat', label: this.v81 ? '치료' : '치료 시작', emoji: '🩺', tone: 'pink', big: true }]);
    }
    if (this.phase === 'treat') {
      return this.coreButtons([
        { act: 'tool_stetho', label: this.tools.tool_stetho ? '청진기 ✓' : '청진기', emoji: '🩺', tone: 'cyan', disabled: this.tools.tool_stetho },
        { act: 'tool_band', label: this.tools.tool_band ? '붕대 ✓' : '붕대', emoji: '🩹', tone: 'orange', disabled: this.tools.tool_band },
        { act: 'tool_temp', label: this.tools.tool_temp ? '체온계 ✓' : '체온계', emoji: '🌡️', tone: 'red', disabled: this.tools.tool_temp },
      ]);
    }
    return [];
  }
  carPos() { return { x: this.disp, y: GROUND_Y - 60 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 10);
    if (this.carrying) this.dinoX = this.carX;
    this.dinoDisp += (this.dinoX - this.dinoDisp) * Math.min(1, dt * 10);
    if (this.toolFx > 0) this.toolFx = Math.max(0, this.toolFx - dt * 1.4);
  }
  onSpecial(act) {
    if (act === 'special_boost') { this.moveCar(70); this.popup('💨 부우웅!', this.disp, GROUND_Y - 190, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() {
    if (this.done) return null;
    if (this.phase === 'seek') return 'pickup';
    if (this.phase === 'carry') return 'right';
    if (this.phase === 'arrive') return 'treat';
    if (this.phase === 'treat') return !this.tools.tool_stetho ? 'tool_stetho' : !this.tools.tool_band ? 'tool_band' : 'tool_temp';
    return null;
  }
  moveCar(dx) {
    if (this.phase === 'done') return;
    if (this.phase === 'seek') this.carX = clamp(this.carX + dx, 150, 800);
    else if (this.phase === 'carry') {
      this.carX = clamp(this.carX + dx, 150, 950);
      if (this.carX >= 900) { this.arriveHospital(); return; }
    }
    this.dustPuff(this.disp, GROUND_Y - 6, 4, '#8a7a5a');
  }
  arriveHospital() {
    this.phase = 'arrive';
    this.carX = 900; this.dinoX = 900;
    this.setButtons(this.mkButtons());
    this.hub.say('병원 도착!', { sfx: 'ding' });
  }
  pickup() {
    if (this.phase !== 'seek') return;
    if (this.v81 && Math.abs(this.carX - this.dinoX) > 150) {
      // 자동 보정: 아픈 공룡 옆까지 차가 먼저 다가가서 같은 탭에 태워요
      this.carX = clamp(this.dinoX - 120, 150, 800);
      this.dustPuff(this.disp, GROUND_Y - 6, 5, '#8a7a5a');
      this.popup('💨 가까이!', this.disp, GROUND_Y - 170, '#3a8fd0');
    }
    if (Math.abs(this.carX - this.dinoX) <= 150) {
      this.carrying = true;
      this.phase = 'carry';
      this.popup('🦕 쏘옥!', this.dinoX, GROUND_Y - 170, '#c23a7a');
      this.hub.say('쏘옥!', { sfx: 'pop' });
      this.setButtons(this.mkButtons());
    } else {
      this.hub.say(this.v81 ? '가까이!' : '아픈 공룡에게 조금 더 가까이 가요!', { sfx: 'oops' });
    }
  }
  startTreat() {
    if (this.phase !== 'arrive') return;
    this.phase = 'treat';
    this.setButtons(this.mkButtons());
    this.hub.say('치료 시작!', { sfx: 'sparkle' });
  }
  useTool(act) {
    if (this.phase !== 'treat' || this.tools[act]) return;
    this.tools[act] = true;
    this.lastTool = act;
    this.toolFx = 1;
    this.sparkBurst(900, GROUND_Y - 130, 10, '#ffe066', 120);
    const lines = {
      tool_stetho: '🌡️ 쿵쿵!',
      tool_band: '🩹 싹!',
      tool_temp: '🌡️ 36.5도!',
    };
    this.hub.say(lines[act], { sfx: 'ding' });
    this.setButtons(this.mkButtons());
    if (this.toolsCount() >= 3) {
      this.phase = 'done';
      this.heartBurst(900, GROUND_Y - 170, 18);
      this.setButtons(this.mkButtons());
      this.complete('다 나았어! 고마워!', { dedupe: true });
    }
  }
  onAction(act) {
    if (this.phase === 'done') return;
    if (act === 'left') { this.moveCar(this.v81 ? -160 : -105); this.say('뒤로!'); }
    else if (act === 'right') { this.moveCar(this.v81 ? 160 : 105); this.say(this.carrying ? (this.v81 ? '병원!' : '병원으로 출발! 🏥') : '앞으로!'); }
    else if (act === 'pickup') this.pickup();
    else if (act === 'treat') this.startTreat();
    else if (act.startsWith('tool_')) this.useTool(act);
  }
  getProgress() {
    if (this.done || this.phase === 'done') return 1;
    if (this.phase === 'seek') return 0.1;
    if (this.phase === 'carry') return 0.15 + 0.35 * clamp((this.carX - 430) / (900 - 430), 0, 1);
    if (this.phase === 'arrive') return 0.5;
    return 0.5 + 0.5 * (this.toolsCount() / 3);
  }
  getProgressLabel() {
    if (this.done) return '성공!';
    if (this.phase === 'seek') return '공룡';
    if (this.phase === 'carry') return '병원';
    if (this.phase === 'arrive') return '도착!';
    if (this.phase === 'treat') return `치료 ${this.toolsCount()}/3`;
    return '성공!';
  }
  getState() {
    return { id: this.id, phase: this.phase, done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), carrying: this.carrying, tools: { ...this.tools }, toolsCount: this.toolsCount() };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#9ad8ff', '#d6efff', '#fff0d2', 310);
    this.cloud(ctx, 260, 130, 1.0, 0.85); this.cloud(ctx, 720, 110, 1.0, 0.8);
    drawHills(ctx, 290, '#8fd96f', '#6cc063');
    this.grassGrad(ctx, 340, '#93da76', '#6abd59');
    // 길
    ctx.save();
    ctx.strokeStyle = '#d9cfb8'; ctx.lineWidth = 120; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(60, GROUND_Y + 12); ctx.lineTo(1240, GROUND_Y + 12); ctx.stroke();
    ctx.strokeStyle = '#c4b89c'; ctx.lineWidth = 104;
    ctx.beginPath(); ctx.moveTo(60, GROUND_Y + 12); ctx.lineTo(1240, GROUND_Y + 12); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 6; ctx.setLineDash([26, 26]);
    ctx.beginPath(); ctx.moveTo(60, GROUND_Y + 12); ctx.lineTo(1240, GROUND_Y + 12); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // 병원 건물
    this.drawImgBottom(ctx, 'isl_bldg_hospital', 1060, 500, 300);
    this.text(ctx, '🏥 공룡 병원', 1060, 520, 26, '#2f5c86', { stroke: '#fff', strokeW: 6 });
    // 정차 구역
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(90,170,240,.25)';
    ctx.beginPath(); ctx.ellipse(900, GROUND_Y + 20, 128, 44, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4a9ae8'; ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.ellipse(900, GROUND_Y + 20, 116, 38, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    this.text(ctx, '🅿 정차 구역', 1094, 714, 22, '#2f6aa8', { stroke: '#fff', strokeW: 5 });

    const happy = this.phase === 'done';
    const sick = !happy;
    if (this.phase === 'treat' || this.phase === 'arrive' || happy) {
      // 치료 장면: 공룡이 병원 앞(정차 구역)에 서 있음
      const bx = 900;
      if (this.v81 && !happy) { this.goalRing(ctx, bx, GROUND_Y - 20, 100, 120); this.goalTag(ctx, this.phase === 'treat' ? '🩺' : '치료', bx, GROUND_Y - 270); }
      const bounce = happy ? Math.abs(Math.sin((this.t - this.doneAt) * 7)) * 26 : 0;
      this.groundShadow(ctx, bx, GROUND_Y + 16, 100, 22, 0.22);
      this.drawImgBottom(ctx, 'isl_glb_trike_0', bx, GROUND_Y + 22 - bounce, 224);
      if (sick) {
        if (!this.v81) this.bubble(ctx, bx, GROUND_Y - 220, this.v81 ? '아파요… 🤒' : '몸이 따끈따끈해요… 🤒', { size: 24, border: '#ffc0a0' });
        // 체온계 입에 물기
        ctx.save(); ctx.translate(bx + 54, GROUND_Y - 108); ctx.rotate(-0.3);
        this.rr(ctx, 0, 0, 46, 12, 6, '#ffffff', '#7a8a9a', 3);
        this.rr(ctx, 34, -2, 14, 16, 5, '#e04545');
        ctx.restore();
      } else {
        this.bubble(ctx, bx, GROUND_Y - 250 - bounce, this.v81 ? '다 나았어! 💖' : '다 나았어! 고마워! 😊💖', { size: 26, border: '#9ee3ac' });
      }
    } else {
      // 아직 길 위의 아픈 공룡 (v8.1: 제자리에 서 있는 공룡 dinoDisp — 차 위치 disp 와 분리)
      const bounce = this.carrying ? Math.abs(Math.sin(this.t * 9)) * 6 : Math.abs(Math.sin(this.t * 2)) * 2;
      const dx = this.carrying ? this.disp : this.dinoDisp;
      if (this.carrying) {
        // 차 위에 태워짐 (차 지붕 위에 공룡 머리)
        this.drawImg(ctx, 'isl_glb_trike_0', dx - 42, GROUND_Y - this.vehicle.h - 10 - bounce, 110);
        if (this.v81) { this.goalRing(ctx, 900, GROUND_Y + 10, 130, 44); this.goalTag(ctx, '🏥', 900, GROUND_Y - 250); }
      } else {
        if (this.v81) { this.goalRing(ctx, dx, GROUND_Y - 30, 102, 116); this.goalTag(ctx, '태우기', dx, GROUND_Y - 250); }
        this.groundShadow(ctx, dx, GROUND_Y + 2, 100, 22, 0.22);
        this.drawImgBottom(ctx, 'isl_glb_trike_0', dx, GROUND_Y + 6, 218);
        if (!this.v81) this.bubble(ctx, dx, GROUND_Y - 214, this.v81 ? '아파요… 🤒' : '몸이 아파요… 🤒', { size: 24, border: '#ffc0a0' });
        ctx.save(); ctx.translate(dx + 54, GROUND_Y - 108); ctx.rotate(-0.3);
        this.rr(ctx, 0, 0, 46, 12, 6, '#ffffff', '#7a8a9a', 3);
        this.rr(ctx, 34, -2, 14, 16, 5, '#e04545');
        ctx.restore();
      }
    }
    if (this.phase !== 'treat' && this.phase !== 'arrive' && !happy) this.drawVehicleAt(ctx, this.disp, GROUND_Y, this.vehicle.h);
    if (this.phase === 'treat') {
      // 치료 도구 이펙트
      if (this.toolFx > 0) {
        ctx.save(); ctx.globalAlpha = this.toolFx;
        if (this.lastTool === 'tool_stetho') {
          ctx.strokeStyle = '#4a9ae8'; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.arc(900, GROUND_Y - 120, 40 + (1 - this.toolFx) * 70, 0, TAU); ctx.stroke();
          this.text(ctx, '💓 쿵쿵!', 900, GROUND_Y - 240, 36, '#e04545', { stroke: '#fff', strokeW: 7 });
        } else if (this.lastTool === 'tool_band') {
          ctx.save(); ctx.translate(900, GROUND_Y - 130); ctx.rotate(-0.3);
          this.rr(ctx, -52, -18, 104, 36, 14, '#ffe0b0', '#d89a5a', 4);
          this.rr(ctx, -16, -12, 32, 24, 6, '#ffffff');
          ctx.restore();
          this.text(ctx, '🩹 싸앗!', 900, GROUND_Y - 240, 36, '#c26a1a', { stroke: '#fff', strokeW: 7 });
        } else if (this.lastTool === 'tool_temp') {
          const temp = 36.5 + (39 - 36.5) * this.toolFx;
          this.rr(ctx, 830, 150, 180, 64, 20, '#ffffff', '#e04545', 4);
          this.text(ctx, `🌡️ ${temp.toFixed(1)}°C`, 920, 183, 30, '#d04545');
        }
        ctx.restore();
      }
    }
  }
}

// ============================================================
// A-5 고장 난 자동차 견인
// ============================================================
export class RescueTow extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.phase = 'seek'; // seek → hooked → towing? (hooked includes towing) → inspect → done
    this.carX = 170; this.disp = 170;
    this.brokenX = 450; this.brokenDisp = 450;
    this.hooked = false;
    this.checks = { chk_tire: false, chk_engine: false, chk_body: false };
    this.checkFx = 0;
    this.lastCheck = null;
    this.repaired = false;
    this.driveOffX = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  checksCount() { return Object.keys(this.checks).filter((k) => this.checks[k]).length; }
  mkButtons() {
    if (this.phase === 'seek') {
      return this.coreButtons([
        { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
        { act: 'special_hook', label: this.v81 ? '고리' : '견인 고리', emoji: '🪝', tone: 'orange', big: true },
        { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
      ]);
    }
    if (this.phase === 'hooked') {
      return this.coreButtons([
        { act: 'left', label: '뒤로', emoji: '⬅', tone: 'blue' },
        { act: 'pull', label: this.v81 ? '끌기' : '끌고 가기', emoji: '🚛', tone: 'green', big: true },
        { act: 'right', label: '앞으로', emoji: '➡', tone: 'blue' },
      ]);
    }
    if (this.phase === 'inspect') {
      return this.coreButtons([
        { act: 'chk_tire', label: this.checks.chk_tire ? '타이어 ✓' : '타이어', emoji: '🛞', tone: 'purple', disabled: this.checks.chk_tire },
        { act: 'chk_engine', label: this.checks.chk_engine ? '엔진 ✓' : '엔진', emoji: '🔧', tone: 'orange', disabled: this.checks.chk_engine },
        { act: 'chk_body', label: this.checks.chk_body ? '차체 ✓' : '차체', emoji: '🚗', tone: 'cyan', disabled: this.checks.chk_body },
      ]);
    }
    return [];
  }
  carPos() { return { x: this.disp, y: GROUND_Y - 60 }; }
  update(dt) {
    this.disp += (this.carX - this.disp) * Math.min(1, dt * 10);
    if (this.hooked && this.phase !== 'inspect' && this.phase !== 'done') this.brokenX = this.carX + 205;
    this.brokenDisp += (this.brokenX - this.brokenDisp) * Math.min(1, dt * 9);
    if (this.checkFx > 0) this.checkFx = Math.max(0, this.checkFx - dt * 1.3);
    if (this.repaired) this.driveOffX = Math.min(320, this.driveOffX + dt * 230);
    // 고장 차 연기
    if (!this.repaired && Math.random() < dt * 5) this.spawn({ type: 'smoke', x: this.brokenDisp - 24, y: GROUND_Y - 100, vx: (Math.random() - 0.5) * 20, vy: -34 - Math.random() * 26, life: 0.9, size: 10 + Math.random() * 8, color: '#9aa6b0' });
  }
  onSpecial(act) {
    if (act === 'special_hook') { this.tryHook(); return true; }
    if (act === 'special_boost') { this.moveCar(70); this.popup('💨 부우웅!', this.disp, GROUND_Y - 190, '#3a8fd0'); this.say('부우웅!'); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  moveCar(dx) {
    if (this.phase === 'done' || this.phase === 'inspect') return;
    if (this.phase === 'seek') {
      this.carX = clamp(this.carX + dx, 150, 460);
    } else if (this.phase === 'hooked') {
      this.carX = clamp(this.carX + dx, 150, 820);
      if (this.carX >= 800) this.arriveGarage();
    }
    this.dustPuff(this.disp, GROUND_Y - 6, 4, '#8a7a5a');
  }
  getHintAct() {
    if (this.phase === 'seek') return 'special_hook';
    if (this.phase === 'hooked') return 'pull';
    if (this.phase === 'inspect') return !this.checks.chk_tire ? 'chk_tire' : !this.checks.chk_engine ? 'chk_engine' : 'chk_body';
    return null;
  }
  tryHook() {
    if (this.phase !== 'seek') return;
    if (this.v81 && Math.abs((this.carX + 70) - this.brokenX) > 150) {
      // 자동 보정: 고장 난 차 옆까지 차가 먼저 다가가서 같은 탭에 고리를 걸어요
      this.carX = clamp(this.brokenX - 180, 150, 460);
      this.dustPuff(this.disp, GROUND_Y - 6, 5, '#8a7a5a');
      this.popup('💨 가까이!', this.disp, GROUND_Y - 170, '#3a8fd0');
    }
    const dist = Math.abs((this.carX + 70) - this.brokenX);
    if (dist <= 150) {
      this.hooked = true;
      this.phase = 'hooked';
      this.brokenX = this.carX + 205;
      this.popup('🪝 철컥!', this.disp + 50, GROUND_Y - 170, '#b06a00');
      this.hub.say('철컥!', { sfx: 'pop' });
      this.setButtons(this.mkButtons());
    } else {
      this.hub.say(this.v81 ? '가까이!' : '고장 난 자동차에게 조금 더 가까이 가요! [앞으로]를 눌러요!', { sfx: 'oops' });
    }
  }
  arriveGarage() {
    this.phase = 'inspect';
    this.carX = 800; this.brokenX = 800;
    this.setButtons(this.mkButtons());
    this.hub.say('정비소 도착!', { sfx: 'ding' });
  }
  doCheck(act) {
    if (this.phase !== 'inspect' || this.checks[act]) return;
    this.checks[act] = true;
    this.lastCheck = act;
    this.checkFx = 1;
    const lines = {
      chk_tire: '🛞 빙글!',
      chk_engine: '🔧 부우웅!',
      chk_body: '🚗 반짝!',
    };
    this.hub.say(lines[act], { sfx: 'sparkle' });
    this.sparkBurst(900, GROUND_Y - 90, 10, '#ffe066', 120);
    this.setButtons(this.mkButtons());
    if (this.checksCount() >= 3) {
      this.repaired = true;
      this.phase = 'done';
      this.driveOffX = 0;
      this.setButtons(this.mkButtons());
      this.popup('부우웅! 🚗', 900, GROUND_Y - 190, '#2f7a3a');
      this.complete('수리 완료! 이제 달려요!', { dedupe: true });
    }
  }
  onAction(act) {
    if (this.phase === 'done') return;
    if (act === 'left') { this.moveCar(-95); this.say(this.hooked ? '뒤로!' : '뒤로!'); }
    else if (act === 'right') { this.moveCar(95); this.say(this.hooked ? '끌고!' : '앞으로!'); }
    else if (act === 'pull') {
      if (this.phase !== 'hooked') { this.say('고리 먼저!'); return; }
      this.moveCar(this.v81 ? 180 : 150);
      this.hub.say('끼릭!', { sfx: 'whoosh' });
    } else if (act === 'special_hook') this.tryHook();
    else if (act.startsWith('chk_')) this.doCheck(act);
  }
  getProgress() {
    if (this.phase === 'done') return 1;
    if (this.phase === 'seek') return 0.08;
    if (this.phase === 'hooked') return 0.12 + 0.38 * clamp((this.carX - 265) / (800 - 265), 0, 1);
    return 0.5 + 0.5 * (this.checksCount() / 3);
  }
  getProgressLabel() {
    if (this.phase === 'done') return '성공!';
    if (this.phase === 'seek') return '고리';
    if (this.phase === 'hooked') return '정비소';
    if (this.phase === 'inspect') return `점검 ${this.checksCount()}/3`;
    return '성공!';
  }
  getState() {
    return { id: this.id, phase: this.phase, done: this.done, progress: +this.getProgress().toFixed(3), carX: Math.round(this.carX), brokenX: Math.round(this.brokenX), hooked: this.hooked, checks: { ...this.checks }, checksCount: this.checksCount(), repaired: this.repaired };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#9ad8ff', '#d6efff', '#fff0d2', 310);
    this.cloud(ctx, 240, 130, 1.0, 0.85); this.cloud(ctx, 760, 110, 1.1, 0.8);
    drawHills(ctx, 290, '#8fd96f', '#6cc063');
    this.grassGrad(ctx, 340, '#93da76', '#6abd59');
    // 아스팔트 도로
    ctx.save();
    ctx.fillStyle = '#7d8894';
    ctx.fillRect(0, GROUND_Y - 44, DW, 150);
    ctx.fillStyle = '#6d7884';
    ctx.fillRect(0, GROUND_Y - 44, DW, 14);
    ctx.fillStyle = '#646f7b';
    ctx.fillRect(0, GROUND_Y + 96, DW, 10);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 7; ctx.setLineDash([44, 40]);
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y + 34); ctx.lineTo(DW, GROUND_Y + 34); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // 정비소 건물
    this.drawImgBottom(ctx, 'isl_bldg_garage', 1070, 520, 310);
    this.text(ctx, '🛠️ 자동차 정비소', 1070, 540, 26, '#7a4a1a', { stroke: '#fff', strokeW: 6 });
    // 정차 구역
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(90,170,240,.25)';
    ctx.beginPath(); ctx.ellipse(880, GROUND_Y + 28, 140, 40, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4a9ae8'; ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.ellipse(880, GROUND_Y + 28, 126, 34, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    this.text(ctx, '🅿 정차 구역', 1098, 714, 22, '#2f6aa8', { stroke: '#fff', strokeW: 5 });

    const bx = this.brokenDisp + (this.repaired ? this.driveOffX : 0);
    const carY = GROUND_Y + 26;
    if (this.v81) {
      if (this.phase === 'seek') { this.goalRing(ctx, bx, carY - 66, 86, 78); this.goalTag(ctx, '🪝', bx, carY - 210); }
      else if (this.phase === 'hooked') { this.goalRing(ctx, 880, GROUND_Y + 28, 140, 42); this.goalTag(ctx, '🛠️', 880, GROUND_Y - 260); }
    }
    // 연결선
    if (this.hooked && this.phase !== 'inspect') {
      drawRope(ctx, this.disp + 90, carY - 100, bx - 84, carY - 86, -14 + Math.sin(this.t * 9) * 3, '#ffb347');
    }
    // 견인차
    if (this.phase !== 'inspect' && this.phase !== 'done') this.drawVehicleAt(ctx, this.disp, carY, this.vehicle.h);
    if (this.phase === 'inspect') {
      // 점검 장면: 정비소 앞 정차 구역에 두 차
      this.drawVehicleAt(ctx, 742, carY, this.vehicle.h);
      this.drawBroken(ctx, 924, carY, true);
      if (this.v81) this.goalRing(ctx, 924, carY - 66, 86, 78, '255,224,90');
      if (this.checkFx > 0 && this.lastCheck) {
        ctx.save(); ctx.globalAlpha = this.checkFx;
        const icon = this.lastCheck === 'chk_tire' ? '🛞' : this.lastCheck === 'chk_engine' ? '🔧' : '🚗';
        const label = this.lastCheck === 'chk_tire' ? '빙글빙글!' : this.lastCheck === 'chk_engine' ? '부우웅!' : '반짝반짝!';
        this.text(ctx, `${icon} ${label}`, 910, GROUND_Y - 210, 38, '#c26a1a', { stroke: '#fff', strokeW: 7 });
        ctx.restore();
      }
    } else {
      this.drawBroken(ctx, bx, carY, !this.repaired);
    }
    if (this.phase === 'seek') {
      const d = Math.abs((this.carX + 70) - this.brokenX);
      if (d <= 150) { if (this.v81) this.goalTag(ctx, '🪝', this.disp + 40, carY - 196, { hand: false, size: 26 }); else this.text(ctx, '🪝 여기서 고리를 걸어요!', this.disp + 40, carY - 190, 24, '#b0560a', { stroke: '#fff', strokeW: 6 }); }
    }
    if (this.repaired) this.bubble(ctx, 900 + this.driveOffX * 0.4, GROUND_Y - 200, this.v81 ? '달려요! 🚗' : '고마워! 이제 달려요! 🚗💨', { size: 26, border: '#9ee3ac' });
  }
  drawBroken(ctx, x, y, broken) {
    const h = 138;
    ctx.save();
    if (broken) ctx.filter = 'grayscale(0.7) brightness(0.95)';
    this.groundShadow(ctx, x, y + 2, h * 0.46, h * 0.1, 0.24);
    this.drawImg(ctx, 'isl_car_side', x, y - h / 2 + (broken ? 0 : Math.abs(Math.sin(this.t * 10)) * 4), h, { flip: false });
    ctx.restore();
    if (broken) {
      this.bubble(ctx, x, y - h - 20, this.phase === 'inspect' ? (this.v81 ? '점검!' : '🔧 점검해 주세요!') : (this.v81 ? '부릉… 😵' : '부릉… 안 나와요 😵'), { size: 22, border: '#c8d6e0' });
      // 고장 표시 (X/땀)
      this.text(ctx, '💦', x - 40, y - h * 0.55 + Math.sin(this.t * 6) * 4, 28, '#4a90d0');
    } else {
      for (const p of [0, 1, 2]) this.spawn && null;
    }
  }
}
