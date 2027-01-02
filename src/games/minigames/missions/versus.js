// v5.0 미니게임 — C. 공룡 자동차 대결 (4미션): versus.js — 실패·벌칙 0! 누가 먼저 와도 모두 축하 + 별 1개
// C-1 티라노 속도 대결 · C-2 트리케라 힘 대결 · C-3 브라키오 높이 대결 · C-4 프테라노돈 비행 대결
import { MissionBase, DW, DH } from '../base.js';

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
function drawFlag(ctx, x, y, color, t) {
  ctx.save();
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 86); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x, y - 84); ctx.quadraticCurveTo(x + 34, y - 96 + Math.sin(t * 4 + x) * 6, x + 62, y - 76); ctx.lineTo(x + 58, y - 48); ctx.quadraticCurveTo(x + 30, y - 62 + Math.sin(t * 4 + x) * 6, x, y - 52); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ============================================================
// C-1 티라노 속도 대결
// ============================================================
export class VersusSpeed extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.phase = 'countdown';
    this.countT = this.v81 ? 1.2 : 3.0; // v8.1: 1.2초 짧은 방향 큐(>>>) 뒤 바로 출발
    this.carX = 180; this.dispCar = 180;
    this.dinoX = 180; this.dispDino = 180;
    this.taps = 0;
    this.finishX = 1080;
    this.startX = 180;
    this.winner = null;
    this.dinoWobble = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    const racing = this.phase === 'race';
    return this.coreButtons([
      { act: 'drive', label: this.v81 ? '달려!' : '달려!', emoji: '🏎️', tone: racing ? 'green' : 'gray', big: true, disabled: !racing },
    ]);
  }
  getHintAct() { return (this.phase === 'race' && !this.done) ? 'drive' : null; }
  carPos() { return { x: this.dispCar, y: 560 }; }
  update(dt) {
    if (this.phase === 'countdown') {
      const before = Math.ceil(this.countT);
      this.countT -= dt;
      const after = Math.ceil(this.countT);
      if (this.countT <= 0) {
        this.phase = 'race';
        this.popup('출발! 🏁', 640, 260, '#2f7a3a', 54);
        this.hub.say(this.v81 ? '출발!' : '출발! [달려!]를 눌러요!', { sfx: 'ding' });
        this.setButtons(this.mkButtons());
      } else if (after !== before && !this.v81) {
        this.hub.say(`${after}!`, { sfx: 'tap', ms: 900 });
      }
    } else if (this.phase === 'race') {
      // 티라노도 천천히 달려요 (많이 기다려도 끝까지 함께!)
      this.dinoX = Math.min(this.finishX, this.dinoX + 16 * dt);
      if (this.dinoX >= this.finishX && !this.winner) this.winner = 'dino';
      if (this.done && this.dispDino < this.finishX) this.dinoX = Math.min(this.finishX, this.dinoX + 260 * dt);
    } else if (this.phase === 'done') {
      this.dispDino += (this.finishX - this.dispDino) * Math.min(1, dt * 5);
    }
    this.dispCar += (this.carX - this.dispCar) * Math.min(1, dt * 12);
    this.dispDino += (this.dinoX - this.dispDino) * Math.min(1, dt * 8);
    this.dinoWobble = Math.sin(this.t * 14) * 0.05;
    if (this.phase === 'race' && Math.random() < dt * 6) this.dustPuff(this.dispDino - 40, 470, 2, '#d9c08a');
  }
  onSpecial(act) {
    if (act === 'special_boost') {
      if (this.phase !== 'race') { this.hub.say('잠깐!', { sfx: 'oops' }); return true; }
      this.boost();
      return true;
    }
    return false;
  }
  boost() {
    if (this.phase !== 'race') return;
    this.moveCar(this.v81 ? 150 : 86);
    for (let i = 0; i < 10; i++) this.spawn({ type: 'spark', x: this.dispCar - 60, y: 560 + (Math.random() - 0.5) * 40, vx: -160 - Math.random() * 100, vy: (Math.random() - 0.5) * 40, life: 0.4, size: 8 + Math.random() * 6, color: '#8fe0ff' });
    this.popup('💨 부우웅!', this.dispCar, 430, '#2e8fd6');
    this.hub.say('부우웅!', { sfx: 'vroom' });
  }
  moveCar(dx) {
    if (this.phase !== 'race') return;
    this.carX = Math.min(this.finishX, this.carX + dx);
    this.taps++;
    // 티라노도 신나게 함께 달려요 (약간씩 앞서거나 뒤처짐)
    this.dinoX = Math.min(this.finishX, this.dinoX + dx * 0.82 + Math.sin(this.taps * 1.7) * 10);
    this.dustPuff(this.dispCar - 40, 646, 4, '#d9c08a');
    if (this.v81) this.sparkBurst(this.dispCar + 50, 640, 3, '#ffffff', 90);
    if (this.dinoX >= this.finishX && !this.winner) this.winner = 'dino';
    if (this.carX >= this.finishX) {
      if (!this.winner) this.winner = 'player';
      this.finishRace();
    }
  }
  finishRace() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.taps = this.taps;
    this.heartBurst(640, 380, 16);
    this.confettiBurst(640, 220, 90);
    this.setButtons(this.coreButtons([{ act: 'drive', label: '달려!', emoji: '🏎️', tone: 'gray', big: true, disabled: true }]));
    const msg = this.winner === 'player'
      ? (this.v81 ? '1등! 최고야! 🏆' : '1등! 티라노보다 빨라! 정말 멋져!')
      : (this.v81 ? '같이 결승! 신나! 🎉' : '함께 결승선 통과! 신나게 달렸어! 모두 축하해!');
    this.complete(msg, { dedupe: true });
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'drive') {
      if (this.phase === 'countdown') { this.hub.say(this.v81 ? '잠깐!' : '출발 신호를 기다려요! 3… 2… 1!', { sfx: 'oops' }); return; }
      if (this.phase !== 'race') return;
      this.moveCar(this.v81 ? 150 : 64); // v8.1: 6번 탭이면 함께 결승 (한 번에 씩씩하게)
      if (!this.done) this.hub.say(this.v81 ? (this.taps % 2 ? '달려!' : '고!') : (this.taps % 4 === 0 ? '가즈아! 부우웅! 🏎️' : '달려 달려! 🏁'), { sfx: 'vroom' });
    }
  }
  getProgress() { return clamp((this.carX - this.startX) / (this.finishX - this.startX), 0, 1); }
  getProgressLabel() { return this.phase === 'countdown' ? '준비…' : this.done ? '결승!' : `${Math.round(this.getProgress() * 100)}%`; }
  getState() {
    return { id: this.id, phase: this.phase, done: this.done, progress: +this.getProgress().toFixed(3), countT: +this.countT.toFixed(2), carX: Math.round(this.carX), dinoX: Math.round(this.dinoX), taps: this.taps, winner: this.winner };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 300);
    this.cloud(ctx, 200, 120, 1.0, 0.85); this.cloud(ctx, 840, 100, 1.15, 0.8);
    drawHills(ctx, 280, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 330, '#9be07a', '#76c860');
    // 트랙 (두 레인)
    ctx.save();
    ctx.fillStyle = '#8a96a2'; ctx.fillRect(60, 430, 1160, 300);
    ctx.fillStyle = '#98a4b0'; ctx.fillRect(60, 430, 1160, 12);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 6; ctx.setLineDash([34, 26]);
    ctx.beginPath(); ctx.moveTo(70, 580); ctx.lineTo(1210, 580); ctx.stroke(); ctx.setLineDash([]);
    // 출발선
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(180, 436); ctx.lineTo(180, 726); ctx.stroke();
    // 결승선 (체커)
    for (let r = 0; r < 10; r++) for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#222' : '#fff';
      ctx.fillRect(this.finishX - 14 + c * 14, 436 + r * 29, 14, 29);
    }
    ctx.restore();
    drawFlag(ctx, 70, 476, '#ff6b6b', this.t); drawFlag(ctx, 1210, 476, '#ffd23c', this.t);
    this.text(ctx, this.v81 ? '출발' : '🏁 출발', 180, 744, 22, '#5a3a14');
    this.text(ctx, this.v81 ? '결승' : '🏁 결승', this.finishX, 744, 22, '#5a3a14');
    if (this.v81) {
      this.goalRing(ctx, this.finishX, 580, 46, 164, '255,224,90');
      this.goalTag(ctx, '🏁', this.finishX, 420);
    }
    // 티라노 (윗 레인)
    const dX = this.dispDino;
    const dBounce = Math.abs(Math.sin(this.t * 12)) * 8;
    this.groundShadow(ctx, dX, 548, 70, 16, 0.24);
    this.drawImgBottom(ctx, 'isl_dino_trex', dX, 544 - dBounce, 156, { rot: this.dinoWobble, flip: false });
    if (this.dinoX >= this.finishX) this.bubble(ctx, dX - 10, 360, this.v81 ? '같이 축하! 🎉' : (this.winner === 'dino' ? '내가 먼저 왔어! 같이 축하해! 🎉' : '와, 너도 왔구나! 최고! 🎉'), { size: 22, border: '#ffd280' });
    // 자동차 (아래 레인 — 오른쪽을 향해 달려요)
    // v8.1.1: 기본 차량 car_f34 원본은 앞머리가 왼쪽을 향하므로 v8.1 직접 조작 경로에서만 좌우 반전해 오른쪽으로 달리게 함
    // (v5.2 롤백 라우트 #/adventure-v4-25d 는 this.v81=false 라 기존 화면 그대로)
    this.drawVehicleAt(ctx, this.dispCar, 712, this.vehicle.h, { flip: !!this.v81 });
    if (this.v81 && !this.done) {
      // 달리는 방향 큐 >>> (차 앞머리 오른쪽)
      const alpha = this.phase === 'countdown' ? 1 : 0.75;
      this.chevrons(ctx, this.dispCar + 118, 626, 34, alpha);
    }
    if (this.phase !== 'countdown' && !this.done) {
      if (Math.random() < 0.4) this.spawn({ type: 'spark', x: this.dispCar - 56, y: 690, vx: -140, vy: -20, life: 0.3, size: 6, color: '#ffffff' });
    }
    if (this.phase === 'countdown') {
      const n = Math.ceil(this.countT);
      const frac = this.countT - Math.floor(this.countT);
      if (this.v81) {
        const k = Math.max(0, Math.min(1, 1 - this.countT / 1.2));
        ctx.save(); ctx.globalAlpha = 0.9;
        ctx.fillStyle = 'rgba(20,30,40,.28)'; ctx.beginPath(); ctx.roundRect(420, 290, 440, 150, 60); ctx.fill();
        ctx.restore();
        this.text(ctx, '출발!', 640, 364, 96 + k * 16, '#ffffff', { stroke: '#ff8a2e', strokeW: 16 });
      } else {
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = 'rgba(20,30,40,.35)'; ctx.beginPath(); ctx.arc(640, 360, 140, 0, TAU); ctx.fill();
        ctx.restore();
        this.text(ctx, n > 0 ? String(n) : 'GO!', 640, 360, 170 + (1 - frac) * 20, '#ffffff', { stroke: '#ff8a2e', strokeW: 18 });
        this.text(ctx, '3… 2… 1… 출발 준비!', 640, 590, 34, '#fff', { stroke: '#5a3a1e', strokeW: 8 });
      }
    }
    if (this.done) this.bubble(ctx, 640, 210, this.v81 ? (this.winner === 'player' ? '1등! 최고! 🏆' : '같이 결승! 🎉') : (this.winner === 'player' ? '1등! 정말 빨라! 🏆' : '함께 결승! 와~ 🎉'), { size: 30, border: '#9ee3ac' });
  }
}

// ============================================================
// C-2 트리케라 힘 대결
// ============================================================
export class VersusPush extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.steps = 0;
    this.maxSteps = 10;
    this.rockX = 520; this.dispRock = 520;
    this.pushAnim = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    return this.coreButtons([{ act: 'push', label: '밀기', emoji: '💪', tone: 'orange', big: true }]);
  }
  carPos() { return { x: this.dispRock - 280, y: 560 }; }
  update(dt) {
    const target = 520 + this.steps * 50;
    this.rockX = target;
    this.dispRock += (this.rockX - this.dispRock) * Math.min(1, dt * 7);
    if (this.pushAnim > 0) this.pushAnim = Math.max(0, this.pushAnim - dt * 3);
  }
  onSpecial(act) {
    if (act === 'special_boost') { this.push(); this.popup(this.v81 ? '💪 힘!' : '💨 부우웅! 힘찬 밀기!', this.dispRock - 200, 360, '#2e8fd6'); return true; }
    if (act === 'special_dig') { this.push(); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() { return this.done ? null : 'push'; }
  push() {
    if (this.done) return;
    if (this.steps >= this.maxSteps) return;
    this.steps = Math.min(this.maxSteps, this.steps + 2); // v6 3~4세: 한 번 누르면 두 칸씩 (5번이면 완료)
    this.pushAnim = 1;
    this.shake = 6;
    const rx = 520 + this.steps * 50;
    this.dustPuff(rx - 60, 648, 10, '#cfae7a');
    const pv81 = ['힘! 💪', '꿀꺽!', '밀려!', '조금 더!', '와~!'];
    const pOld = ['힘차게! 💪', '꿀꺽!', '밀려간다!', '조금 더!', '와~ 굴러간다!'];
    this.popup((this.v81 ? pv81 : pOld)[this.steps % 5], rx - 100, 420, '#b0560a');
    this.hub.say(this.steps >= this.maxSteps ? (this.v81 ? '도착!' : '와! 바위가 도착했어요!') : `${this.steps}/10`, { sfx: 'thud' });
    if (this.steps >= this.maxSteps) {
      this.sparkBurst(1060, 600, 18, '#ffe066', 160);
      this.heartBurst(900, 420, 18);
      this.confettiBurst(640, 220, 90);
      this.complete(this.v81 ? '바위 옮겼다! 대단해!' : '같이 힘을 모아 바위를 옮겼어요! 정말 대단해!', { dedupe: true });
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'push') this.push();
  }
  getProgress() { return this.steps / this.maxSteps; }
  getProgressLabel() { return this.done ? '성공!' : `${this.steps}/10`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'push', done: this.done, progress: +this.getProgress().toFixed(3), steps: this.steps, maxSteps: this.maxSteps, rockX: Math.round(this.rockX) };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 300);
    this.cloud(ctx, 220, 120, 1.0, 0.85); this.cloud(ctx, 880, 100, 1.15, 0.8);
    drawHills(ctx, 280, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 330, '#9be07a', '#76c860');
    // 길 + 도착 지점
    ctx.save();
    ctx.fillStyle = '#d9cfb8'; ctx.beginPath(); ctx.ellipse(640, 664, 600, 74, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#cfc2a6'; ctx.beginPath(); ctx.ellipse(640, 656, 560, 56, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // 도착 지점 (오른쪽)
    ctx.save();
    ctx.fillStyle = 'rgba(255,210,60,.35)';
    ctx.beginPath(); ctx.ellipse(1060, 630, 120, 50, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 7; ctx.setLineDash([18, 12]);
    ctx.beginPath(); ctx.ellipse(1060, 630, 108, 42, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    this.text(ctx, this.v81 ? '🎯 도착' : '🎯 도착 지점', 1060, 706, 24, '#8a5a12', { stroke: '#fff', strokeW: 5 });
    if (this.v81 && !this.done) { this.goalRing(ctx, 1060, 630, 112, 44, '255,224,90'); this.goalTag(ctx, '도착', 1060, 560); }
    drawFlag(ctx, 1160, 610, '#ff6b6b', this.t);

    const rx = this.dispRock;
    const lean = this.pushAnim * 8;
    // 자동차 (맨 뒤, 오른쪽으로 밀기)
    this.drawVehicleAt(ctx, rx - 286, 680, this.vehicle.h, { rot: 0 });
    // 트리케라톱스 (가운데, 밀기)
    const trikeBob = Math.abs(Math.sin(this.t * 5)) * 4;
    this.groundShadow(ctx, rx - 156, 676, 76, 18, 0.24);
    this.drawImgBottom(ctx, 'isl_glb_trike_0', rx - 156 + lean * 0.5, 678 - trikeBob, 170, { rot: this.pushAnim * 0.08 });
    this.text(ctx, '💪', rx - 156, 470 - trikeBob + Math.sin(this.t * 7) * 4, 34, '#ff8a2e');
    // 큰 바위 (귀여운 얼굴)
    const rockY = 662;
    this.groundShadow(ctx, rx, rockY + 4, 104, 26, 0.26);
    const rockImg = this.image('isl_rock');
    if (rockImg) this.drawImgBottom(ctx, 'isl_rock', rx + lean * 0.6, rockY, 212, { rot: Math.sin(this.t * 3) * 0.02 });
    else { ctx.fillStyle = '#8a8f96'; ctx.beginPath(); ctx.arc(rx, rockY - 90, 96, 0, TAU); ctx.fill(); }
    // 바위 귀여운 얼굴
    ctx.save();
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath(); ctx.arc(rx - 26 + lean * 0.6, rockY - 112, 7, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(rx + 26 + lean * 0.6, rockY - 112, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(rx + lean * 0.6, rockY - 94, 14, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
    if (this.pushAnim > 0.3) {
      this.text(ctx, '💦', rx - 70, rockY - 160, 30, '#4a90d0');
      this.text(ctx, '💦', rx + 80, rockY - 140, 24, '#4a90d0');
    }
    // 힘 게이지
    this.drawProgressBar(ctx, 340, 384, 600, 34, this.steps / this.maxSteps, '#ff9a2e');
    this.text(ctx, `💪 ${this.steps} / ${this.maxSteps}`, 640, 360, 26, '#7a4a1a', { stroke: '#fff', strokeW: 6 });
    if (this.done) this.bubble(ctx, 640, 300, this.v81 ? '옮겼다! 최고! 🎉' : '같이 힘을 모아 옮겼어요! 최고! 🎉', { size: 30, border: '#9ee3ac' });
  }
}

// ============================================================
// C-3 브라키오 높이 대결
// ============================================================
export class VersusHeight extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.height = 0;
    this.maxHeight = 10;
    this.liftAnim = 0;
    this.dispHeight = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    return this.coreButtons([{ act: 'special_wire', label: this.v81 ? '올리기' : '크레인 올리기', emoji: '🏗️', tone: 'yellow', big: true }]);
  }
  carPos() { return { x: 330, y: 600 }; }
  update(dt) {
    this.dispHeight += (this.height - this.dispHeight) * Math.min(1, dt * 6);
    if (this.liftAnim > 0) this.liftAnim = Math.max(0, this.liftAnim - dt * 2.6);
  }
  onSpecial(act) {
    if (act === 'special_wire') { this.lift(); return true; }
    if (act === 'special_boost') { this.lift(); return true; }
    return false;
  }
  say(text) { this.hub.say(text, { sfx: 'tap' }); }
  getHintAct() { return this.done ? null : 'special_wire'; }
  lift() {
    if (this.done) return;
    if (this.height >= this.maxHeight) return;
    this.height = Math.min(this.maxHeight, this.height + 2); // v6 3~4세: 크레인 올리기 한 번에 두 칸씩 (5번이면 완료)
    this.liftAnim = 1;
    this.popup((this.v81 ? ['쭤~욱!', '쑤~욱!', '더 높이!', '와~ 높다!'] : ['쭤~욱!', '쑤~욱!', '더 높이!', '와~ 높다!'])[this.height % 4], 360, 640 - this.height * 48, '#b07a10');
    this.sparkBurst(360, 620 - this.height * 48, 6, '#ffe066', 90);
    const brachioH = this.brachioH();
    this.hub.say(this.height >= this.maxHeight ? (this.v81 ? '둘 다 높다!' : '높이 대결! 둘 다 정말 높아! 와~') : `${this.height}m!`, { sfx: 'whoosh' });
    if (this.height >= this.maxHeight) {
      this.heartBurst(700, 320, 18);
      this.confettiBurst(640, 200, 90);
      this.complete(this.v81 ? `높이 성공! ${this.height}m!` : `높이 대결! 크레인 ${this.height}m · 브라키오 ${brachioH.toFixed(1)}m — 둘 다 최고!`, { dedupe: true });
    }
  }
  brachioH() { return clamp(this.dispHeight * 0.94 + Math.sin(this.t * 2.4) * 0.12 + (this.dispHeight > 0 ? 0.3 : 0), 0, 10); }
  onAction(act) {
    if (this.done) return;
    if (act === 'special_wire') this.lift();
  }
  getProgress() { return this.height / this.maxHeight; }
  getProgressLabel() { return this.done ? '성공!' : `${this.height}/10`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'lift', done: this.done, progress: +this.getProgress().toFixed(3), height: this.height, maxHeight: this.maxHeight, brachioHeight: +this.brachioH().toFixed(2) };
  }
  draw(ctx) {
    this.skyGrad(ctx, '#8fd0ff', '#c8e9ff', '#ffeed0', 330);
    this.cloud(ctx, 180, 130, 1.0, 0.85); this.cloud(ctx, 860, 100, 1.15, 0.8); this.cloud(ctx, 620, 200, 0.7, 0.7);
    drawHills(ctx, 310, '#9ade7a', '#74c366');
    this.grassGrad(ctx, 360, '#9be07a', '#76c860');
    // 높이 자(ruler) — 오른쪽 x=1130
    const baseY = 672, topY = 172;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(1130, baseY); ctx.lineTo(1130, topY); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const y = baseY - (i / 10) * (baseY - topY);
      ctx.lineWidth = i % 5 === 0 ? 7 : 4;
      ctx.beginPath(); ctx.moveTo(1130, y); ctx.lineTo(1130 - (i % 5 === 0 ? 30 : 18), y); ctx.stroke();
      if (i % 2 === 0) this.text(ctx, `${i}m`, 1082, y, 19, '#5a3a14', { stroke: '#fff', strokeW: 4 });
    }
    ctx.restore();
    // 크레인 (왼쪽)
    const craneX = 330, cy = 686, h = this.dispHeight;
    this.drawVehicleAt(ctx, craneX, cy, this.vehicle.h, { flip: false, bob: false });
    // 텔레스코픽 붐: 높이에 따라 위로 쑤~욱
    const pivotX = craneX + 10, pivotY = 520;
    const boomTopX = craneX + 10, boomTopY = 600 - h * 44;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#b07a00'; ctx.lineWidth = 30;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(boomTopX, boomTopY); ctx.stroke();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(boomTopX, boomTopY); ctx.stroke();
    // 가로 바 + 고리 + 별
    ctx.fillStyle = '#ff8a2e'; ctx.strokeStyle = '#b0560a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(boomTopX - 62, boomTopY - 10, 124, 20, 10); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(boomTopX - 44, boomTopY + 10); ctx.lineTo(boomTopX - 44, boomTopY + 34); ctx.moveTo(boomTopX + 44, boomTopY + 10); ctx.lineTo(boomTopX + 44, boomTopY + 34); ctx.stroke();
    this.drawStar(ctx, boomTopX - 44, boomTopY + 46, 15, '#ffe066', '#e09a00');
    this.drawStar(ctx, boomTopX + 44, boomTopY + 46, 15, '#ffe066', '#e09a00');
    ctx.restore();
    if (this.v81 && !this.done) { this.goalRing(ctx, boomTopX, boomTopY - 10, 76, 34, '255,224,90'); this.goalTag(ctx, '⬆', boomTopX + 110, boomTopY - 20); }
    // 브라키오 (오른쪽) — 목을 쭤~욱
    const bX = 820;
    const bH = 236 + this.brachioH() * 16.5;
    const bounce = Math.abs(Math.sin(this.t * 2.6)) * (2 + this.dispHeight * 0.7);
    this.groundShadow(ctx, bX, 664, 150, 30, 0.24);
    const img = this.image('isl_glb_brachio_0');
    if (img) {
      this.drawImgBottom(ctx, 'isl_glb_brachio_0', bX, 664 - bounce, bH, { scaleY: 1 + this.brachioH() * 0.012 });
    } else this.drawImgBottom(ctx, 'isl_glb_trike_0', bX, 664, bH);
    if (this.dispHeight > 0 && !this.done) {
      this.bubble(ctx, bX + 20, 664 - bH - 12, this.brachioH() >= 8 ? '나도 쭤~욱! 🦕' : '더 높이! 🦕', { size: 22, border: '#bfe0c0' });
      this.text(ctx, '💪', bX - 100, 664 - bH * 0.55, 30, '#7abf48');
    }
    // 높이 비교 표시
    this.rr(ctx, 440, this.v81 ? 150 : 96, 400, 54, 27, 'rgba(255,255,255,.94)', '#ffd76a', 4);
    this.text(ctx, `🏗️ ${this.dispHeight.toFixed(1)}m  vs  🦕 ${this.brachioH().toFixed(1)}m`, 640, this.v81 ? 178 : 124, 26, '#5a3a14');
    if (this.done) this.bubble(ctx, 640, 300, this.v81 ? '둘 다 최고! 🎉' : '둘 다 정말 높아! 정말 멋져! 🎉', { size: 30, border: '#9ee3ac' });
  }
}

// ============================================================
// C-4 프테라노돈 비행 대결
// ============================================================
const C4_STARS = [{ x: 350, y: 300 }, { x: 540, y: 480 }, { x: 730, y: 260 }, { x: 920, y: 500 }, { x: 1080, y: 360 }];

export class VersusFlight extends MissionBase {
  constructor(cfg) { super(cfg); this.initState(); }
  initState() {
    this.flyX = 140; this.dispX = 140;
    this.flyY = 420; this.dispY = 420;
    this.collected = [false, false, false, false, false];
    this.lap = 0;
    this.finishX = 1160;
    this.moveAnim = 0;
    this.gateFlash = 0;
    this.setButtons(this.mkButtons());
  }
  reset() { this.initState(); }
  mkButtons() {
    return this.coreButtons([
      { act: 'up', label: '위', emoji: '🔼', tone: 'blue', big: true },
      { act: 'down', label: '아래', emoji: '🔽', tone: 'blue', big: true },
      { act: 'drive', label: this.v81 ? '날기' : '달려!', emoji: '🪽', tone: 'green', big: true },
    ]);
  }
  getHintAct() { return this.done ? null : 'drive'; }
  carPos() { return { x: this.dispX, y: this.dispY }; }
  collectedCount() { return this.collected.filter(Boolean).length; }
  update(dt) {
    this.dispX += (this.flyX - this.dispX) * Math.min(1, dt * 10);
    this.dispY += (this.flyY - this.dispY) * Math.min(1, dt * 10);
    if (this.moveAnim > 0) this.moveAnim = Math.max(0, this.moveAnim - dt * 3);
    if (this.gateFlash > 0) this.gateFlash = Math.max(0, this.gateFlash - dt * 1.5);
  }
  onSpecial(act) {
    if (act === 'special_boost') { this.advance(this.v81 ? 130 : 112); this.popup(this.v81 ? '💨 쌩!' : '💨 부우웅! 쌩쌩!', this.dispX, this.dispY - 80, '#2e8fd6'); return true; }
    return false;
  }
  advance(dx) {
    if (this.done) return;
    this.flyX += dx;
    this.moveAnim = 1;
    if (this.v81) this.magnetStars();
    this.collectStars();
    if (this.flyX >= this.finishX) this.reachGate();
  }
  // v8.1 자동 보정: 앞쪽 가까운 별 높이로 살짝 끌어당김 — 아이가 위/아래를 안 눌러도 별을 지나가면 모여요
  magnetStars() {
    let tgt = null, td = Infinity;
    for (let i = 0; i < C4_STARS.length; i++) {
      if (this.collected[i]) continue;
      const s = C4_STARS[i];
      const dx = s.x - this.flyX;
      if (dx < -120 || dx > 160) continue;
      if (Math.abs(dx) < td) { td = Math.abs(dx); tgt = s; }
    }
    if (tgt) this.flyY += clamp(tgt.y - this.flyY, -72, 72);
  }
  collectStars() {
    const tx = this.v81 ? 96 : 64, ty = this.v81 ? 150 : 88;
    for (let i = 0; i < C4_STARS.length; i++) {
      if (this.collected[i]) continue;
      const s = C4_STARS[i];
      if (Math.abs(this.flyX - s.x) <= tx && Math.abs(this.flyY - s.y) <= ty) {
        this.collected[i] = true;
        this.sparkBurst(s.x, s.y, 16, '#ffe066', 150);
        this.popup(`⭐ ${this.collectedCount()}/5`, s.x, s.y - 50, '#b06a00');
        this.hub.say(this.v81 ? `⭐ ${this.collectedCount()}!` : `별 ${this.collectedCount()}개 통과! ${this.collectedCount() >= 5 ? '별을 모두 모았어요! 결승선으로!' : '다음 별도 통과해요!'}`, { sfx: 'sparkle' });
      }
    }
  }
  reachGate() {
    if (this.collectedCount() >= 5 || this.v81) {
      if (this.v81) {
        // v8.1: 혹시 남은 별이 있으면 결승선에서 반짝이며 모두 모여요 (다시 출발·벌점 없음)
        for (let i = 0; i < C4_STARS.length; i++) {
          if (!this.collected[i]) { this.collected[i] = true; this.sparkBurst(C4_STARS[i].x, C4_STARS[i].y, 12, '#ffe066', 150); }
        }
      }
      this.flyX = this.finishX;
      this.confettiBurst(640, 220, 90);
      this.heartBurst(640, 360, 16);
      this.complete(this.v81 ? '별 다 모았다! 결승!' : '별 5개를 모두 모았어! 결승선 통과! 정말 멋져!', { dedupe: true });
    } else {
      // 아직 별이 남았으면 한 바퀴 더! (이미 모은 별은 그대로)
      this.lap++;
      this.gateFlash = 1;
      this.flyX = 140;
      this.popup(`🔄 한 바퀴 더! 남은 별 ${5 - this.collectedCount()}개`, 640, 300, '#2f6aa8', 40);
      this.hub.say(`별이 ${5 - this.collectedCount()}개 남았어요! 한 바퀴 더 돌아요!`, { sfx: 'whoosh' });
    }
  }
  onAction(act) {
    if (this.done) return;
    if (act === 'up') { this.flyY = clamp(this.flyY - (this.v81 ? 70 : 48), 170, 620); this.hub.say(this.v81 ? '위!' : '위로 쌩!', { sfx: 'whoosh', ms: 1000 }); }
    else if (act === 'down') { this.flyY = clamp(this.flyY + (this.v81 ? 70 : 48), 170, 620); this.hub.say(this.v81 ? '아래!' : '아래로 쌩!', { sfx: 'whoosh', ms: 1000 }); }
    else if (act === 'drive') {
      this.advance(this.v81 ? 130 : 70);
      if (!this.done) this.hub.say(this.v81 ? '쌩!' : '쌩쌩! 날아간다!', { sfx: 'whoosh', ms: 1000 });
    }
  }
  getProgress() {
    const c = this.collectedCount();
    if (c >= 5) return 0.9 + 0.1 * clamp((this.flyX - 1080) / (this.finishX - 1080), 0, 1);
    return (c / 5) * 0.9;
  }
  getProgressLabel() { return this.done ? '결승!' : `⭐ ${this.collectedCount()}/5`; }
  getState() {
    return { id: this.id, phase: this.done ? 'done' : 'fly', done: this.done, progress: +this.getProgress().toFixed(3), flyX: Math.round(this.flyX), flyY: Math.round(this.flyY), collected: this.collected.slice(), stars: this.collectedCount(), lap: this.lap };
  }
  draw(ctx) {
    // 하늘 (더 높고 파랗게)
    this.skyGrad(ctx, '#6fc4ff', '#b8e4ff', '#ffe9c8', 720);
    // 구름 (멀리·가까이)
    this.cloud(ctx, 180 + (this.lap % 2) * 40, 210, 1.3, 0.9); this.cloud(ctx, 620, 150, 1.0, 0.85); this.cloud(ctx, 1020, 240, 1.4, 0.9);
    this.cloud(ctx, 420, 560, 1.2, 0.85); this.cloud(ctx, 860, 610, 1.0, 0.8);
    // 땅(아래 배경)
    ctx.save(); ctx.fillStyle = 'rgba(150,220,130,.55)'; ctx.fillRect(0, 660, DW, 140);
    ctx.fillStyle = 'rgba(110,190,100,.55)';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.ellipse(100 + i * 170, 680 + (i % 2) * 22, 90, 34, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    // 비행 경로 점선
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 5; ctx.setLineDash([14, 18]);
    ctx.beginPath(); ctx.moveTo(140, 420); ctx.lineTo(this.finishX, 420); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    // 반짝이는 별 5개
    for (let i = 0; i < C4_STARS.length; i++) {
      const s = C4_STARS[i];
      if (this.collected[i]) continue;
      const pulse = 1 + Math.sin(this.t * 5 + i) * 0.08;
      if (this.v81) this.goalRing(ctx, s.x, s.y, 64, 64, '255,224,90');
      const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 58);
      g.addColorStop(0, 'rgba(255,236,120,.85)'); g.addColorStop(1, 'rgba(255,236,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 58, 0, TAU); ctx.fill();
      this.drawStar(ctx, s.x, s.y, 34 * pulse, '#ffe066', '#e09a00');
      this.text(ctx, `⭐ ${i + 1}`, s.x, s.y + 56, 18, '#8a5a12', { stroke: '#fff', strokeW: 4 });
    }
    // 결승선 아치
    const fx = this.finishX;
    ctx.save();
    ctx.lineCap = 'round';
    const cols = ['#ff6b6b', '#ffb23e', '#ffe066', '#7ee08a', '#6fd0ff', '#8a8cff'];
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = cols[i]; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(fx, 430, 170 - i * 12, Math.PI, 0); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(fx - 10, 430, 20, 250);
    for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#222' : '#fff'; ctx.fillRect(fx - 10, 440 + k * 40, 20, 20); }
    ctx.restore();
    drawFlag(ctx, fx - 70, 440, '#ff6b6b', this.t); drawFlag(ctx, fx + 70, 440, '#ffd23c', this.t);
    this.text(ctx, '🏁 결승선', fx, 640, 24, '#2f5c86', { stroke: '#fff', strokeW: 5 });
    if (this.gateFlash > 0) { ctx.save(); ctx.globalAlpha = this.gateFlash * 0.5; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, DW, DH); ctx.restore(); }
    // 프테라노돈 (같이 날아요)
    const px = Math.min(this.flyX + 118, this.finishX - 30);
    const py = this.flyY - 54 + Math.sin(this.t * 6) * 16;
    this.groundShadow(ctx, px, Math.min(760, this.flyY + 150), 58, 12, 0.14);
    this.drawImg(ctx, 'isl_dino_ptera', px, py, 118, { rot: Math.sin(this.t * 6) * 0.08 });
    // 날개 달린 자동차
    const cx = this.dispX, cy = this.dispY;
    const bob = Math.sin(this.t * 7) * 5;
    // 날개 (흰색+분홍)
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#8fb8e0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 4); ctx.quadraticCurveTo(-96, -54, -108, 6); ctx.quadraticCurveTo(-64, 20, -16, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe0ef';
    ctx.beginPath(); ctx.moveTo(16, 4); ctx.quadraticCurveTo(96, -54, 108, 6); ctx.quadraticCurveTo(64, 20, 16, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    this.drawVehicleAt(ctx, cx, cy + 60 + bob, this.vehicle.h * 0.86, { bob: false });
    // 속도선
    if (this.moveAnim > 0) {
      ctx.save(); ctx.globalAlpha = this.moveAnim * 0.8; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - 120 - i * 26, cy - 20 + i * 20); ctx.lineTo(cx - 60 - i * 26, cy - 20 + i * 20); ctx.stroke(); }
      ctx.restore();
    }
    // 진행 HUD (별 개수) — v8.1: 상단 진행 막대와 겹치지 않게 아래로
    const hy = this.v81 ? 150 : 92;
    this.rr(ctx, 520, hy, 240, 56, 28, 'rgba(255,255,255,.94)', '#ffd76a', 4);
    this.text(ctx, `⭐ ${this.collectedCount()} / 5`, 640, hy + 29, 28, '#b56a00');
    if (this.v81 && !this.done) {
      let ns = -1, nd = Infinity;
      for (let i = 0; i < C4_STARS.length; i++) { if (!this.collected[i]) { const dd = Math.abs(C4_STARS[i].x - this.flyX); if (dd < nd) { nd = dd; ns = i; } } }
      if (ns >= 0) this.goalTag(ctx, '⭐', C4_STARS[ns].x, C4_STARS[ns].y - 54);
    }
    if (this.lap > 0 && !this.done) this.bubble(ctx, 640, 250, `한 바퀴 더! 남은 별 ${5 - this.collectedCount()}개`, { size: 26, border: '#9fd0f0' });
    if (this.done) this.bubble(ctx, 640, 260, this.v81 ? '별 다 모았다! 🎉' : '별 5개 모두 통과! 결승선 완주! 🎉', { size: 30, border: '#9ee3ac' });
  }
}
