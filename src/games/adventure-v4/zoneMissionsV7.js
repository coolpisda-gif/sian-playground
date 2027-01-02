// GAME 02 v8.0 — 6개 구역 대표 미션(대결 3 + 협응 3) 직접 조작 미션
//   v7.0.4 까지는 큰 버튼 1개를 누르면 5초 자동 연출이 끝나는 방식이었다.
//   v8.0 부터는 모든 미션이 "목표 그림 1개 → 아이의 직접 조작(콕 누르기·좌우 조향·연속 톡톡) →
//   즉각 반응(흔들림·소리·물줄기·파티클) → 축하 완료(무료 음성 + 별·보상)" 순서로 진행된다.
//   실패·시간제한·점수 압박은 없다. 화면에는 2~4글자 제목만 두고 설명 문장은 쓰지 않는다.
//   · 초원 달리기   : 경주용차가 오른쪽으로 달린다(방향 큐 1초) · 좌/우 큰 버튼 콕 → 차가 기울며 전진 · 6번이면 함께 결승
//   · 해변 물뿜기   : 마른 나무에 불이 붙어 있다 · 불 쪽을 콕(또는 아무 곳이나 콕 → 자동 보정) → 물줄기 → 3번이면 불 꺼짐
//   · 폭포 목욕     : 브라키오 몸의 흙 묻은 곳 3곳 · 묻은 곳을 콕 → 물줄기로 씻겨 반짝 → 모두 씻기면 무지개
//   · 정글 아기 찾기: 흔들리는 덤불 뒤 아기 티라노 · 덤불을 콕 → 헤드라이트가 자석처럼 그 덤불로 → 까꿍!
//   · 화석 발굴     : 반짝이는 흙더미 3곳 · 흙더미를 콕 → 흙이 튀고 화석이 드러남 → 다 캐면 화석 발견!
//   · 동굴 바위 톡톡: 틈 사이로 보석이 살짝 보이는 바위 · 바위를 4번 톡톡 → 금이 커지고 보석이 팝!
export const ZM_DW = 1280;
export const ZM_DH = 720;

export const ZM_SPRITES = {
  racecar: './assets/v7/racecar.webp',
  watertruck: './assets/v7/watertruck.webp',
  plesio: './assets/v7/plesio.webp',
  babyTrex: './assets/v7/baby_trex.webp',
  firetruck: './assets/minigames/veh_fire.webp',
  excavator: './assets/minigames/veh_excavator.webp',
  crane: './assets/minigames/veh_crane.webp',
  raptor: './assets/renewal-25d/dino_raptor.webp',
  ankylo: './assets/renewal-25d/dino_ankylo.webp',
  brachio: './assets/renewal-25d/glb_brachio_0.webp',
  trex: './assets/renewal-25d/dino_trex.webp',
  explorer: './assets/v6_car/car_e.webp',
  fossil: './assets/minigames/fossil_skeleton.webp',
};

const ZM_BG = {
  meadow: './assets/v6_bg/meadow.webp', jungle: './assets/v6_bg/jungle.webp', waterfall: './assets/v6_bg/waterfall.webp',
  beach: './assets/v6_bg/beach.webp', fossil: './assets/v6_bg/fossil.webp', cave: './assets/v6_bg/cave.webp',
};
const ZM_ASSETS = {
  'Z-meadow': ['racecar', 'raptor'],
  'Z-beach': ['firetruck', 'plesio'],
  'Z-waterfall': ['watertruck', 'brachio'],
  'Z-jungle': ['explorer', 'babyTrex'],
  'Z-fossil': ['excavator', 'fossil'],
  'Z-cave': ['crane', 'ankylo'],
};

// v8.0 미션별 조작 정보(테스트·검증용 공개)
export const ZM_INFO = {
  'Z-meadow': { need: 6, cueMs: 1000, input: 'left-right' },
  'Z-beach': { need: 3, input: 'tap', target: { x: 620, y: 540 }, radius: 240 },
  'Z-waterfall': { need: 3, input: 'tap', radius: 200, spots: [{ x: 800, y: 455 }, { x: 845, y: 545 }, { x: 790, y: 610 }] },
  'Z-jungle': { need: 1, input: 'tap', target: { x: 900, y: 600 }, bushes: [{ x: 620, y: 610 }, { x: 900, y: 620 }, { x: 1120, y: 610 }] },
  'Z-fossil': { need: 3, input: 'tap', radius: 170, spots: [{ x: 640, y: 580 }, { x: 800, y: 600 }, { x: 960, y: 580 }] },
  'Z-cave': { need: 4, input: 'tap', target: { x: 700, y: 590 }, radius: 270 },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const outCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const TAU = Math.PI * 2;

const IMG = {};
function ensureImg(key, src) {
  if (IMG[key]) return Promise.resolve(IMG[key]);
  return new Promise((res) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { IMG[key] = im; res(im); };
    im.onerror = () => res(null);
    im.src = src;
  });
}

function drawSprite(ctx, img, cx, bottomY, h, o = {}) {
  if (!img) return 0;
  const asp = img.naturalWidth / img.naturalHeight;
  const w = h * asp;
  ctx.save();
  ctx.translate(cx, bottomY);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
  return w;
}
function star(ctx, x, y, r, fill = '#ffd23c', stroke = '#e89a1c') {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = stroke; ctx.stroke(); }
}
function heart(ctx, x, y, s, color = '#ff8fb4') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 30, s / 30);
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-22, -6, -12, -22, 0, -9); ctx.bezierCurveTo(12, -22, 22, -6, 0, 10); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.restore();
}
function bubbleText(ctx, x, y, text, bg = '#fffdf6', fg = '#4a2f18', size = 40) {
  ctx.save();
  ctx.font = `900 ${size}px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  const tw = ctx.measureText(text).width + size * 0.9, th = size * 1.5;
  ctx.fillStyle = bg; ctx.strokeStyle = '#ffd48a'; ctx.lineWidth = 4;
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - tw / 2, y - th, tw, th, th / 2); else ctx.rect(x - tw / 2, y - th, tw, th); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y - th / 2 + 2);
  ctx.restore();
}
function rainbow(ctx, cx, cy, r, w = 16) {
  const cols = ['#ff6b6b', '#ffa63d', '#ffd93d', '#7ad46a', '#5bc8f0', '#8f8ff0', '#c88ff0'];
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < cols.length; i++) {
    ctx.strokeStyle = cols[i]; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(cx, cy, r + (cols.length - 1 - i) * w, Math.PI, TAU); ctx.stroke();
  }
  ctx.restore();
}
function confetti(ctx, t, seed = 1, n = 26, originX = 640, originY = 330) {
  for (let i = 0; i < n; i++) {
    const a = ((i * 73.13 + seed * 11.7) % 360) * Math.PI / 180;
    const sp = 160 + ((i * 37) % 180);
    const tt = clamp(t, 0, 1.5);
    const x = originX + Math.cos(a) * sp * tt * 1.6;
    const y = originY + Math.sin(a) * sp * tt * 0.9 + 220 * tt * tt;
    ctx.save(); ctx.globalAlpha = clamp(1.4 - tt, 0, 1); ctx.translate(x, y); ctx.rotate(tt * 5 + i);
    ctx.fillStyle = ['#ff6b6b', '#ffd23f', '#6bd4ff', '#8ee06b', '#d39bff', '#ff9bc8'][i % 6];
    ctx.fillRect(-7, -4, 14, 8); ctx.restore();
  }
}
function flame(ctx, x, y, s, k = 1) {
  if (k <= 0.02) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 60 * k, s / 60 * k);
  const g = ctx.createRadialGradient(0, -10, 4, 0, -20, 60);
  g.addColorStop(0, 'rgba(255,240,150,0.95)'); g.addColorStop(0.6, 'rgba(255,170,50,0.9)'); g.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -20, 60, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-30, 0, -24, -34, 0, -62); ctx.bezierCurveTo(24, -34, 30, 0, 0, 10); ctx.fill();
  ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-17, 0, -13, -22, 0, -42); ctx.bezierCurveTo(13, -22, 17, 0, 0, 8); ctx.fill();
  ctx.restore();
}
// 목표 표식: 부드럽게 퍼지는 흰/노란 링 (아이가 어디를 눌러야 할지 바로 알게)
function aimRing(ctx, x, y, rx, ry, t, color = '255,255,255') {
  for (let i = 0; i < 2; i++) {
    const k = ((t * 0.9 + i * 0.5) % 1);
    const sc = 0.82 + k * 0.36;
    ctx.save(); ctx.globalAlpha = (1 - k) * 0.85; ctx.strokeStyle = `rgba(${color},0.95)`; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(x, y, rx * sc, ry * sc, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
  ctx.save(); ctx.globalAlpha = 0.28 + 0.12 * Math.sin(t * 5); ctx.fillStyle = `rgba(${color},0.5)`;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function gem(ctx, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const pts = [[0, -s], [s * 0.68, -s * 0.15], [0, s], [-s * 0.68, -s * 0.15]];
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, '#e8fbff'); g.addColorStop(0.45, '#7fe3ff'); g.addColorStop(1, '#b48bff');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, s * 0.09); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.34, -s * 0.12); ctx.lineTo(0, s * 0.1); ctx.lineTo(-s * 0.34, -s * 0.12); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function chevron(ctx, x, y, s, alpha = 1, color = '#fff7c8') {
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = '#b46500'; ctx.lineWidth = s * 0.42;
  ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.5); ctx.lineTo(x + s * 0.25, y); ctx.lineTo(x - s * 0.3, y + s * 0.5); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = s * 0.24;
  ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.5); ctx.lineTo(x + s * 0.25, y); ctx.lineTo(x - s * 0.3, y + s * 0.5); ctx.stroke();
  ctx.restore();
}
function bigRoundBtn(ctx, x, y, r, dir, glow, t) {
  ctx.save();
  if (glow) { ctx.shadowColor = 'rgba(255,220,110,0.95)'; ctx.shadowBlur = 26 + 10 * Math.sin(t * 6); }
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = glow ? '#f0a200' : '#8fc4e8'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  // 화살표 삼각형
  ctx.fillStyle = '#3b8fd8'; ctx.beginPath();
  if (dir < 0) { ctx.moveTo(x - r * 0.34, y); ctx.lineTo(x + r * 0.3, y - r * 0.42); ctx.lineTo(x + r * 0.26, y); ctx.lineTo(x + r * 0.3, y + r * 0.42); ctx.closePath(); }
  else { ctx.moveTo(x + r * 0.34, y); ctx.lineTo(x - r * 0.3, y - r * 0.42); ctx.lineTo(x - r * 0.26, y); ctx.lineTo(x - r * 0.3, y + r * 0.42); ctx.closePath(); }
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------ 장면들 (직접 조작 상태 rt 를 그림) ----------
const SCENES = {
  'Z-meadow'(ctx, o) {
    const { t, imgs, g, rt, state } = o;
    g.bg(ctx, 'meadow');
    // 달리기 길
    ctx.save(); ctx.fillStyle = 'rgba(120,210,110,0.55)';
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(60, 520, 1160, 180, 60); else ctx.rect(60, 520, 1160, 180); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.setLineDash([34, 28]); ctx.lineDashOffset = -t * 220;
    ctx.beginPath(); ctx.moveTo(110, 612); ctx.lineTo(1180, 612); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    const p = ease(rt.displayP);
    const hop = (k) => Math.abs(Math.sin(t * 11 + k)) * 16;
    const carX = lerp(190, 985, p), rapX = lerp(490, 1125, p);
    // 먼지
    for (let i = 0; i < 6; i++) {
      const k = ((t * 1.6 + i * 0.17) % 1);
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.5 * (rt.lively > 0.05 ? 1 : 0.25);
      ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.arc(carX - 90 - k * 120, 650 - k * 30, 12 + k * 20, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(rapX - 80 - k * 110, 590 - k * 26, 10 + k * 16, 0, TAU); ctx.fill(); ctx.restore();
    }
    // 벨로키랍토르(앞머리 오른쪽 = 달리는 방향, 뒤쪽 레인) · 경주용차(앞머리 오른쪽, 앞쪽 레인)
    // 좌우 반전 없이 둘 다 오른쪽을 향해 오른쪽으로 달린다.
    const carTilt = rt.tilt * 0.07;
    const carHop = rt.hop > 0 ? Math.sin(clamp(rt.hop, 0, 1) * Math.PI) * 22 : 0;
    drawSprite(ctx, imgs.raptor, rapX, 598 - hop(1.4), 152, { rot: rt.tilt * 0.03 });
    drawSprite(ctx, imgs.racecar, carX, 676 - hop(0) - carHop, 205, { rot: carTilt });
    // 결승 깃발
    ctx.save(); ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(1108, 640); ctx.lineTo(1108, 380); ctx.stroke();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { ctx.fillStyle = (r + c) % 2 ? '#333340' : '#fff'; ctx.fillRect(980 + c * 32, 392 + r * 24, 32, 24); }
    ctx.restore();
    // 시작 1초 방향 큐 — 오른쪽으로 달린다는 것을 큰 화살표로 보여 준다
    const cue = state.cueT;
    if (cue < 1.35) {
      const a = cue < 1.0 ? 1 : clamp((1.35 - cue) / 0.35, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      for (let i = 0; i < 3; i++) {
        const tw = (Math.sin(t * 8 - i * 0.7) + 1) / 2;
        chevron(ctx, 560 + i * 90 + (1 - Math.min(1, cue)) * 30, 355, 86 + i * 8, 0.45 + 0.55 * tw);
      }
      ctx.restore();
    }
    // 좌·우 큰 버튼 2개 (조작은 이 버튼이거나 화면 왼/오른쪽 아무 곳이나 콕)
    const glowL = state.phase !== 'done' && rt.hits === 0 && rt.lastSide < 0;
    const glowR = state.phase !== 'done' && (rt.hits === 0 || rt.lastSide > 0);
    bigRoundBtn(ctx, 130, 640, 74, -1, glowL, t);
    bigRoundBtn(ctx, 1150, 640, 74, 1, glowR, t);
    // 콕! 안내 (아직 한 번도 안 눌렀을 때)
    if (state.phase !== 'done' && rt.hits === 0 && state.cueT >= 1.0) {
      bubbleText(ctx, 1150, 535 - Math.sin(t * 6) * 6, '콕!', '#fffdf6', '#b05a00', 40);
    }
    if (state.phase === 'done') {
      const k = clamp(rt.celebrT / 0.6, 0, 1);
      bubbleText(ctx, 640, 350 - Math.sin(t * 6) * 6, '🏁 함께 결승!', '#fffdf6', '#6a4200', 46);
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 2; ctx.save(); ctx.globalAlpha = 0.9 * k; heart(ctx, 420 + i * 70, 420 - ((t * 90 + i * 40) % 180), 30 + (i % 3) * 8, i % 2 ? '#ff8fb4' : '#ffb3d1'); ctx.restore(); }
      for (let i = 0; i < 9; i++) { ctx.save(); ctx.globalAlpha = 0.85 * k; star(ctx, 260 + i * 95, 340 + Math.sin(t * 4 + i) * 26, 16 + (i % 3) * 5); ctx.restore(); }
      confetti(ctx, rt.celebrT / 0.7, 1, 24, 640, 300);
    }
  },

  'Z-beach'(ctx, o) {
    const { t, imgs, g, rt, state } = o;
    g.bg(ctx, 'beach');
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + i); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(120 + i * 150, 420 + (i % 2) * 22, 34, 6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    const hop = (k) => Math.abs(Math.sin(t * 8 + k)) * 10;
    drawSprite(ctx, imgs.firetruck, 260, 660 - hop(0), 210);
    drawSprite(ctx, imgs.plesio, 960, 625 - hop(1.2), 190, { flip: true });
    const tx = 620, baseY = 648;
    // 마른 나무(목표): 불이 붙어 있고, 불이 꺼지면 초록 나무 + 꽃으로 변한다
    const out = state.phase === 'done' || rt.flameK <= 0.02;
    ctx.save();
    ctx.fillStyle = 'rgba(40,30,10,0.2)'; ctx.beginPath(); ctx.ellipse(tx, baseY + 4, 78, 16, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tx, baseY); ctx.lineTo(tx, baseY - 100); ctx.stroke();
    ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(tx, baseY - 84); ctx.lineTo(tx - 52, baseY - 128); ctx.moveTo(tx, baseY - 96); ctx.lineTo(tx + 54, baseY - 138); ctx.stroke();
    ctx.restore();
    if (!out) {
      // 마른 잎(누런색)
      const leaves = [[-70, -150, 42], [66, -158, 44], [0, -186, 50], [-34, -112, 36], [38, -112, 38]];
      for (const [dx, dy, r] of leaves) {
        ctx.save(); ctx.fillStyle = '#c8a24a'; ctx.strokeStyle = '#a97f2a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(tx + dx, baseY + dy, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      // 불꽃 (남은 만큼 작아진다) — 나무 위에서 타오른다
      const fk = 0.3 + 0.55 * rt.flameK;
      for (let i = 0; i < 3; i++) {
        const fx = tx - 52 + i * 52;
        flame(ctx, fx, baseY - 100 + (i % 2) * 8, 84 + (i % 2) * 14, fk * (0.92 + 0.08 * Math.sin(t * 9 + i)));
      }
      aimRing(ctx, tx, baseY - 120, 165, 150, t, '255,220,120');
      if (rt.hits === 0) bubbleText(ctx, tx, baseY - 330 - Math.sin(t * 6) * 6, '콕!', '#fffdf6', '#c2401a', 48);
    } else {
      const leaves = [[-66, -136, 46], [60, -146, 48], [0, -164, 54], [-30, -104, 40], [36, -104, 42]];
      for (const [dx, dy, r] of leaves) {
        ctx.save(); ctx.fillStyle = '#5fc060'; ctx.strokeStyle = '#3f9a48'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(tx + dx, baseY + dy, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff8fb4'; ctx.beginPath(); ctx.arc(tx + dx - 8, baseY + dy - 6, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(tx + dx - 8, baseY + dy - 6, 4, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    // 물줄기: 방금 누른 지점(자동 보정된 목표)으로 소방차 노즐에서 아치형으로 뿜는다
    if (rt.jet.t < 0.6) {
      const k0 = rt.jet.t / 0.6;
      for (let i = 0; i < 18; i++) {
        const k = (k0 * 1.6 + i / 18) % 1;
        const x = lerp(350, tx, k), y = lerp(530, baseY - 124, k) - Math.sin(k * Math.PI) * 190 + 30 * k0;
        ctx.save(); ctx.globalAlpha = (1 - k0) * 0.9 * (1 - k * 0.25); ctx.fillStyle = i % 3 ? '#7fd8ff' : '#d6f5ff';
        ctx.beginPath(); ctx.arc(x, y, 10 + (i % 3) * 4, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    // 물보라 (불 근처)
    if (state.phase !== 'done' || rt.celebrT < 0.8) {
      for (let i = 0; i < 5; i++) {
        const k = ((t * 1.4 + i * 0.2) % 1);
        ctx.save(); ctx.globalAlpha = (1 - k) * 0.75 * (rt.hits > 0 ? 1 : 0.35); ctx.strokeStyle = '#e0f7ff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(tx, baseY - 120, 30 + k * 100, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.restore();
      }
    }
    // 자동 보정: 눌린 곳이 목표에서 멀었으면 그 지점에도 작은 물방울 표시
    if (rt.missT > 0) {
      ctx.save(); ctx.globalAlpha = rt.missT; ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(rt.missX, rt.missY, 24 + (1 - rt.missT) * 40, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (state.phase === 'done') {
      const k = clamp(rt.celebrT / 0.5, 0, 1);
      ctx.save(); ctx.globalAlpha = k; rainbow(ctx, 640, 560, 150, 13); ctx.restore();
      bubbleText(ctx, 640, 350, '💦 시원한 물뿜기!', '#fffdf6', '#1f6d9a', 46);
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = k * (0.6 + 0.4 * Math.sin(t * 6 + i)); star(ctx, 300 + i * 95, 330 + Math.sin(t * 3 + i) * 20, 15 + (i % 2) * 5); ctx.restore(); }
      confetti(ctx, rt.celebrT / 0.7, 2, 24, 640, 300);
    }
  },

  'Z-waterfall'(ctx, o) {
    const { t, imgs, g, rt, state } = o;
    g.bg(ctx, 'waterfall');
    drawSprite(ctx, imgs.brachio, 820, 700 + Math.sin(t * 3) * 6, 540, { flip: false });
    drawSprite(ctx, imgs.watertruck, 240, 665, 190);
    // 묻은 곳(흙) 3곳 — 콕 누르면 물줄기로 씻겨 없어진다
    const spots = rt.spots;
    let hint = -1;
    for (let i = 0; i < spots.length; i++) if (!spots[i].clean) { hint = i; break; }
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.clean) continue;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      for (const [dx, dy, r] of [[-10, 4, 15], [10, 1, 16], [0, -9, 13], [3, 12, 12]]) {
        ctx.fillStyle = 'rgba(126,88,48,0.84)'; ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(232,205,150,0.55)'; ctx.beginPath(); ctx.arc(-6, -6, 5, 0, TAU); ctx.fill();
      ctx.restore();
      aimRing(ctx, sp.x, sp.y, 60, 48, t + i * 0.3, '255,255,255');
      if (i === hint && rt.hits === 0) bubbleText(ctx, sp.x, sp.y - 96 - Math.sin(t * 6) * 5, '콕!', '#fffdf6', '#6a4200', 40);
    }
    // 물줄기: 급수차 노즐 → 방금 누른 묻은 곳
    if (rt.jet.t < 0.6) {
      const k0 = rt.jet.t / 0.6;
      for (let i = 0; i < 22; i++) {
        const k = (k0 * 1.7 + i / 22) % 1;
        const x = lerp(330, rt.jet.x, k) + Math.sin(k * 5 + t * 3) * 14;
        const y = lerp(520, rt.jet.y, k) - Math.sin(k * Math.PI) * 190;
        ctx.save(); ctx.globalAlpha = (1 - k0) * 0.9 * (1 - k * 0.25); ctx.fillStyle = i % 3 ? '#9fe4ff' : '#d6f5ff';
        ctx.beginPath(); ctx.arc(x, y, 9 + (i % 3) * 4, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    // 비눗방울 + 튀는 물방울
    for (let i = 0; i < 12; i++) {
      const k = ((t * 0.5 + i * 0.13) % 1);
      const x = 720 + Math.sin(i * 2.1) * 170 + Math.sin(t * 2 + i) * 16, y = 620 - k * 300;
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.85;
      ctx.fillStyle = 'rgba(220,245,255,0.55)'; ctx.beginPath(); ctx.arc(x, y, 14 + (i % 3) * 8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 6, y - 6, 4, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (rt.missT > 0) {
      ctx.save(); ctx.globalAlpha = rt.missT; ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(rt.missX, rt.missY, 24 + (1 - rt.missT) * 40, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (state.phase === 'done') {
      const k = clamp(rt.celebrT / 0.5, 0, 1);
      ctx.save(); ctx.globalAlpha = outCubic(k); rainbow(ctx, 760, 640, 210, 15); ctx.restore();
      bubbleText(ctx, 500, 350, '🌈 무지개!', '#fffdf6', '#6a3a8a', 46);
      for (let i = 0; i < 10; i++) { ctx.save(); ctx.globalAlpha = outCubic(k) * (0.6 + 0.4 * Math.sin(t * 5 + i)); star(ctx, 520 + i * 60, 240 + Math.cos(t * 3 + i) * 26, 14 + (i % 3) * 4); ctx.restore(); }
      confetti(ctx, rt.celebrT / 0.7, 4, 24, 640, 300);
    }
  },

  'Z-jungle'(ctx, o) {
    const { t, imgs, g, rt, state } = o;
    g.bg(ctx, 'jungle');
    ctx.save(); ctx.fillStyle = 'rgba(8,20,26,0.72)'; ctx.fillRect(0, 0, 1280, 720); ctx.restore();
    for (let i = 0; i < 18; i++) {
      const x = 140 + ((i * 173) % 1000), y = 160 + ((i * 97) % 320) + Math.sin(t * 1.6 + i) * 18;
      ctx.save(); ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t * 3 + i * 1.3); ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(x, y, 4 + (i % 3), 0, TAU); ctx.fill(); ctx.restore();
    }
    drawSprite(ctx, imgs.explorer, 300, 665, 150);
    // 헤드라이트 빛줄기 — 누른 덤불 쪽으로 자석처럼 따라간다 (rt.beamX/Y 는 _tick 에서 부드럽게 이동)
    const hx = 360, hy = 590, targetX = rt.beamX, targetY = rt.beamY;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(hx, hy, targetX, targetY);
    grad.addColorStop(0, 'rgba(255,244,170,0.55)'); grad.addColorStop(1, 'rgba(255,244,170,0.05)');
    ctx.fillStyle = grad;
    const ang = Math.atan2(targetY - hy, targetX - hx), spread = 0.28, len = 760;
    ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(ang - spread) * len, hy + Math.sin(ang - spread) * len);
    ctx.lineTo(hx + Math.cos(ang + spread) * len, hy + Math.sin(ang + spread) * len); ctx.closePath(); ctx.fill();
    const sg = ctx.createRadialGradient(targetX, targetY, 10, targetX, targetY, 190);
    sg.addColorStop(0, 'rgba(255,246,190,0.55)'); sg.addColorStop(1, 'rgba(255,246,190,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(targetX, targetY, 190, 0, TAU); ctx.fill();
    ctx.restore();
    // 덤불 3개 — 가운데(목표) 덤불은 살짝 흔들리고, 작은 꼬리 끝과 반딧불이 힌트
    const bushes = rt.bushes;
    const drawBush = (b, i) => {
      const isT = b.target;
      const shake = (b.shakeT > 0) ? Math.sin(t * 42) * 0.09 * b.shakeT : 0;
      const wig = isT ? Math.sin(t * 5.2) * 0.045 : Math.sin(t * 1.8 + i) * 0.012;
      ctx.save(); ctx.translate(b.x, b.y + 56); ctx.rotate(wig + shake);
      const alpha = (isT && rt.reveal > 0) ? 1 - 0.82 * rt.reveal : 1;
      ctx.globalAlpha = alpha;
      const dark = isT ? ['#3f8f4c', '#54a85c', '#68bb68'] : ['#2f7040', '#3d8449', '#4b9852'];
      const puffs = [[0, 0, 104], [-92, 14, 78], [92, 16, 80], [-46, -62, 76], [52, -58, 78], [0, -96, 70]];
      for (let k = 0; k < puffs.length; k++) {
        const [dx, dy, r] = puffs[k];
        ctx.fillStyle = dark[k % 3]; ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(18,52,28,0.55)'; ctx.lineWidth = 6; ctx.stroke();
      }
      // 잎사귀 디테일
      for (let k = 0; k < 8; k++) {
        const a = k * 0.9 + i, lx = Math.cos(a) * 62 + (k % 2 ? 20 : -20), ly = Math.sin(a) * 48 - 34;
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(a + 0.6); ctx.fillStyle = 'rgba(180,240,150,0.32)';
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 8, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = 'rgba(255,255,190,0.12)'; ctx.beginPath(); ctx.arc(-30, -74, 40, 0, TAU); ctx.fill();
      if (isT) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(-64, -40, 10, 0, TAU); ctx.arc(58, -20, 8, 0, TAU); ctx.arc(14, -104, 9, 0, TAU); ctx.fill(); }
      ctx.restore();
      if (isT && rt.reveal <= 0) {
        // 꼬리 끝 살짝 보이기 + 반짝이는 힌트 링
        ctx.save(); ctx.translate(b.x + 74, b.y - 14); ctx.rotate(Math.sin(t * 5.2) * 0.12);
        ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.moveTo(-8, 12); ctx.quadraticCurveTo(24, 8, 42, -26); ctx.quadraticCurveTo(18, -10, -4, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
        aimRing(ctx, b.x, b.y - 10, 150, 120, t, '255,236,140');
        if (rt.hintT > 0) {
          ctx.save(); ctx.globalAlpha = clamp(rt.hintT, 0, 1);
          const yy = b.y - 170 - Math.sin(t * 7) * 8;
          ctx.fillStyle = '#fff2a0'; ctx.strokeStyle = '#e89a1c'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(b.x, yy + 34); ctx.lineTo(b.x - 24, yy); ctx.lineTo(b.x + 24, yy); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
      // 잘못 누른 덤불의 나비(벌점 아님 — 재미있는 반응)
      if (b.butterT > 0) {
        const k = 1 - b.butterT;
        ctx.save(); ctx.globalAlpha = clamp(b.butterT, 0, 1);
        const bx = b.x + Math.sin(k * 5) * 30, by = b.y - 130 - k * 120;
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.ellipse(bx - 12, by, 14, 9, -0.4, 0, TAU); ctx.ellipse(bx + 12, by, 14, 9, 0.4, 0, TAU); ctx.fill();
        ctx.restore();
      }
    };
    for (let i = 0; i < bushes.length; i++) if (!bushes[i].target) drawBush(bushes[i], i);
    for (let i = 0; i < bushes.length; i++) if (bushes[i].target) drawBush(bushes[i], i);
    // 아기 티라노: 목표 덤불을 찾으면 환하게 나타난다
    if (rt.reveal > 0.01) {
      const rev = outCubic(rt.reveal);
      drawSprite(ctx, imgs.babyTrex, 900, 665 + (1 - rev) * 40, 190 + 6 * Math.sin(t * 5), { alpha: rev, flip: true });
      if (rev > 0.5) {
        bubbleText(ctx, 900, 400, '까꿍!', '#fffdf6', '#b05a1a', 44);
        for (let i = 0; i < 5; i++) { ctx.save(); ctx.globalAlpha = rev * 0.9; heart(ctx, 850 + i * 34, 470 - ((t * 70 + i * 40) % 150), 26, i % 2 ? '#ff8fb4' : '#ffd0e0'); ctx.restore(); }
      }
    }
    if (state.phase === 'done') {
      const k = clamp(rt.celebrT / 0.5, 0, 1);
      ctx.save(); ctx.globalAlpha = k;
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t; star(ctx, 900 + Math.cos(a) * 150, 520 + Math.sin(a) * 110, 14 + (i % 2) * 5, '#fff3b0', '#ffd23c'); }
      ctx.restore();
      confetti(ctx, rt.celebrT / 0.7, 5, 24, 900, 360);
    }
  },

  'Z-fossil'(ctx, o) {
    const { t, imgs, g, rt, state } = o;
    g.bg(ctx, 'fossil');
    // 모래 발굴터: 배경에 그려진 화석을 모래로 덮어 두고, 흙더미를 캐면 그 부분의 화석이 드러난다
    ctx.save();
    const sg = ctx.createLinearGradient(0, 380, 0, 660);
    sg.addColorStop(0, '#ecd59c'); sg.addColorStop(0.6, '#dfc286'); sg.addColorStop(1, '#c9a25f');
    ctx.fillStyle = sg; ctx.strokeStyle = '#b08a4c'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(790, 520, 335, 152, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(170,130,70,0.25)';
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.ellipse(520 + ((i * 97) % 540), 420 + ((i * 53) % 190), 10 + (i % 3) * 4, 5, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    // 드러난 화석: 흙더미를 캔 칸(왼→오른쪽 3칸)만 보인다
    const fx = 790, fy = 636, fh = 214;
    const bandW = 480 / 3;
    for (let i = 0; i < rt.spots.length; i++) {
      if (!rt.spots[i].dug) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(fx - 240 + i * bandW, fy - fh - 20, bandW + 1, fh + 60); ctx.clip();
      ctx.globalAlpha = 1;
      drawSprite(ctx, imgs.fossil, fx, fy, fh);
      ctx.restore();
    }
    // 굴착차 (흙더미를 캘 때마다 살짝 들썩)
    const digKick = rt.hitFlash > 0 ? Math.sin(t * 30) * 5 : 0;
    drawSprite(ctx, imgs.excavator, 250, 650 + Math.sin(t * 6) * 4 - digKick, 215, { rot: rt.hitFlash > 0 ? -0.03 * rt.hitFlash : 0 });
    // 반짝이는 흙더미 3곳 (목표) — 콕 누르면 흙이 튀고 그 칸의 화석이 드러난다
    let hint = -1;
    for (let i = 0; i < rt.spots.length; i++) if (!rt.spots[i].dug) { hint = i; break; }
    for (let i = 0; i < rt.spots.length; i++) {
      const sp = rt.spots[i];
      if (sp.dug) continue;
      ctx.save();
      const grd = ctx.createLinearGradient(sp.x, sp.y - 46, sp.x, sp.y + 40);
      grd.addColorStop(0, '#e8c98a'); grd.addColorStop(1, '#b68c49');
      ctx.fillStyle = grd; ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 78, 42, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f0d79c'; ctx.beginPath(); ctx.ellipse(sp.x - 18, sp.y - 16, 26, 13, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a6a34'; ctx.beginPath(); ctx.arc(sp.x + 10, sp.y - 4, 8, 0, TAU); ctx.arc(sp.x - 26, sp.y + 8, 6, 0, TAU); ctx.fill();
      for (let k = 0; k < 3; k++) {
        const a = t * 1.6 + k * 2.1 + i;
        ctx.save(); ctx.globalAlpha = 0.55 + 0.4 * Math.sin(t * 6 + k * 2); star(ctx, sp.x + Math.cos(a) * 62, sp.y - 34 + Math.sin(a) * 26, 13 + k * 2, '#fff3b0', '#f0b030'); ctx.restore();
      }
      ctx.restore();
      aimRing(ctx, sp.x, sp.y - 4, 100, 62, t + i * 0.3, '255,244,190');
      if (i === hint && rt.hits === 0) bubbleText(ctx, sp.x, sp.y - 104 - Math.sin(t * 6) * 5, '콕!', '#fffdf6', '#7a4a1a', 40);
    }
    if (rt.missT > 0) {
      ctx.save(); ctx.globalAlpha = rt.missT; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(rt.missX, rt.missY, 24 + (1 - rt.missT) * 40, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (state.phase === 'done') {
      const k = clamp(rt.celebrT / 0.5, 0, 1);
      bubbleText(ctx, 640, 350, '🦴 화석 발견!', '#fffdf6', '#7a4a1a', 46);
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = k; star(ctx, 460 + i * 70, 320 + Math.sin(t * 4 + i) * 24, 16 + (i % 2) * 6); ctx.restore(); }
      confetti(ctx, rt.celebrT / 0.7, 6, 26, 640, 320);
    }
  },

  'Z-cave'(ctx, o) {
    const { t, imgs, g, rt, state } = o;
    g.bg(ctx, 'cave');
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 3 + i * 1.4); ctx.fillStyle = i % 2 ? '#b8f0ff' : '#ffd6f4'; ctx.beginPath(); ctx.arc(180 + i * 190, 200 + (i % 3) * 60, 16, 0, TAU); ctx.fill(); ctx.restore(); }
    const popped = state.phase === 'done';
    // 레킹볼 크레인차
    drawSprite(ctx, imgs.crane, 220, 672, 258);
    const pivotX = 300, pivotY = 420, len = 235;
    const swing = Math.sin(t * 5.4) * (0.5 + 0.2 * rt.shake + (popped ? 0.15 : 0));
    const bx = pivotX + Math.sin(swing) * len, by = pivotY + Math.cos(swing) * len;
    ctx.save(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = '#9aa4b8'; ctx.beginPath(); ctx.arc(bx, by, 36, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8d0e0'; ctx.beginPath(); ctx.arc(bx - 12, by - 12, 11, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3a4a'; ctx.beginPath(); ctx.arc(bx - 10, by, 4, 0, TAU); ctx.arc(bx + 10, by, 4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by + 4, 10, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
    // 안킬로 (꼬리로 톡톡)
    const tailSwing = Math.sin(t * 5.4 + 0.6) * 0.28;
    drawSprite(ctx, imgs.ankylo, 1050, 665, 185 + Math.abs(tailSwing) * 30, { flip: true, rot: -tailSwing * 0.35 });
    // 바위 (중앙)
    const rx = 700, ry = 592, R = 112;
    if (!popped) {
      const sh = rt.shake;
      const dx = sh > 0 ? Math.sin(t * 70) * 14 * sh : 0;
      const dy = sh > 0 ? Math.cos(t * 55) * 5 * sh : 0;
      aimRing(ctx, rx, ry, R + 40, R + 20, t, '255,236,150');
      ctx.save(); ctx.translate(rx + dx, ry + dy);
      // 바위 몸통
      const rg = ctx.createRadialGradient(-34, -44, 20, 0, 0, R * 1.25);
      rg.addColorStop(0, '#e6dcc8'); rg.addColorStop(0.55, '#c2b6a0'); rg.addColorStop(1, '#8f8572');
      ctx.fillStyle = rg; ctx.strokeStyle = '#75695a'; ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, R, R * 0.9, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // 아래쪽 넓적한 바닥
      ctx.beginPath(); ctx.ellipse(0, R * 0.36, R * 1.02, R * 0.56, 0, 0, TAU); ctx.fillStyle = 'rgba(160,148,126,0.5)'; ctx.fill();
      // 틈(보석이 살짝 보이는 구멍)
      const gs = 16 + rt.hits * 9;
      ctx.fillStyle = '#3a3244'; ctx.beginPath(); ctx.ellipse(0, -10, gs * 1.3, gs * 1.1, 0, 0, TAU); ctx.fill();
      gem(ctx, 0, -10, gs, Math.sin(t * 2.2) * 0.12);
      // 금(톡톡 누를 때마다 하나씩 늘어난다)
      ctx.strokeStyle = '#5a4e40'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      const CRACKS = [
        [[-8, -12], [-46, -58], [-78, -74], [-96, -104]],
        [[12, -4], [44, -48], [72, -62], [98, -88]],
        [[-6, 8], [-54, 26], [-84, 20], [-108, 38]],
        [[8, 12], [46, 34], [76, 36], [102, 58]],
      ];
      for (let i = 0; i < Math.min(rt.hits, CRACKS.length); i++) {
        const pts = CRACKS[i];
        ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      }
      // 웃는 얼굴(아기자기하게)
      ctx.fillStyle = '#3a3a4a'; ctx.beginPath(); ctx.arc(-38, -4, 6, 0, TAU); ctx.arc(38, -4, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 12, 26, 0.15, Math.PI - 0.15); ctx.stroke();
      ctx.fillStyle = 'rgba(255,150,170,0.45)'; ctx.beginPath(); ctx.arc(-56, 14, 12, 0, TAU); ctx.arc(56, 14, 12, 0, TAU); ctx.fill();
      ctx.restore();
      // 톡! 말풍선 (누른 직후)
      if (rt.hitFlash > 0) bubbleText(ctx, rx + dx, ry - 176 - Math.sin(t * 14) * 6, '톡!', '#fffdf6', '#4a6a8a', 42);
      else if (rt.hits === 0) bubbleText(ctx, rx, ry - 186 - Math.sin(t * 6) * 6, '톡톡!', '#fffdf6', '#4a6a8a', 44);
    } else {
      // 팝! 바위가 깨지고 보석이 반짝 나온다
      const k = clamp(rt.celebrT / 0.5, 0, 1);
      const gs = 46 + 26 * outCubic(k);
      for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.8; star(ctx, rx + Math.cos(i * 1.05 + t) * (R + 30), ry - 30 + Math.sin(i * 1.05 + t) * (R * 0.7), 16 + (i % 2) * 6, '#ffe066', '#f0b030'); ctx.restore(); }
      gem(ctx, rx, ry - 22 - Math.sin(t * 4) * 8, gs, Math.sin(t * 2.4) * 0.12);
      bubbleText(ctx, 640, 350, '✨ 반짝 팝!', '#fffdf6', '#6a4a9a', 46);
      confetti(ctx, rt.celebrT / 0.7, 3, 30, rx, ry - 40);
      for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.85; heart(ctx, 500 + i * 70, 380 - ((t * 80 + i * 40) % 140), 28); ctx.restore(); }
    }
    if (rt.missT > 0) {
      ctx.save(); ctx.globalAlpha = rt.missT; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(rt.missX, rt.missY, 24 + (1 - rt.missT) * 40, 0, TAU); ctx.stroke(); ctx.restore();
    }
  },
};

export class ZoneMissionOverlay {
  constructor({ container, onComplete, onClose, isMuted }) {
    this.container = container;
    this.onComplete = onComplete || (() => {});
    this.onClose = onClose || (() => {});
    this.isMuted = isMuted || (() => false);
    this.state = { open: false, missionId: null, zoneId: null, phase: 'closed', t: 0, progress: 0, hits: 0, need: 0, tries: 0, done: false, voice: null, reward: null, cueT: 0, cueDone: false, lastInput: null };
    this.raf = 0; this.lastTs = 0; this.mission = null; this.zoneDef = null;
    this.el = null; this.canvas = null; this.ctx = null;
    this.rt = null; this.parts = []; this.drawT = 0; this._audio = null; this._hitAudio = null;
    this._build();
  }

  _build() {
    const d = document.createElement('div');
    d.className = 'adv7-mission-overlay';
    d.id = 'adv7-mission-overlay';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = `
      <div class="adv7-mission-card" role="dialog" aria-label="구역 대표 미션">
        <div class="adv7-mission-head">
          <span class="adv7-m-kind" id="adv7-m-kind">🏁 대결</span>
          <b class="adv7-m-title" id="adv7-m-title">달리기</b>
          <button class="adv7-m-close" id="adv7-m-close" type="button" aria-label="미션 닫기">✖</button>
        </div>
        <canvas id="adv7-mission-canvas" width="1280" height="720" aria-label="구역 대표 미션 놀이"></canvas>
        <div class="adv7-m-act" id="adv7-m-act" style="display:none">
          <button class="adv7-m-go" id="adv7-m-go" type="button">또!</button>
        </div>
        <div class="adv7-m-done" id="adv7-m-done" aria-hidden="true"><span class="adv7-m-star">⭐</span><b id="adv7-m-reward">성공!</b></div>
      </div>`;
    this.container.appendChild(d);
    this.el = d;
    this.canvas = d.querySelector('#adv7-mission-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.kindEl = d.querySelector('#adv7-m-kind');
    this.titleEl = d.querySelector('#adv7-m-title');
    this.actEl = d.querySelector('#adv7-m-act');
    this.goBtn = d.querySelector('#adv7-m-go');
    this.doneEl = d.querySelector('#adv7-m-done');
    this.rewardEl = d.querySelector('#adv7-m-reward');
    d.querySelector('#adv7-m-close').addEventListener('click', () => this.close());
    d.addEventListener('pointerdown', (e) => { if (e.target === d) this.close(); });
    this.goBtn.addEventListener('click', () => this.restart());
    this._onDown = (e) => {
      if (!this.state.open || this.state.phase === 'done') return;
      if (e.cancelable) e.preventDefault();
      const p = this._canvasXY(e);
      this.press(p.x, p.y);
    };
    this.canvas.addEventListener('pointerdown', this._onDown);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _canvasXY(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / Math.max(1, r.width) * ZM_DW, y: (e.clientY - r.top) / Math.max(1, r.height) * ZM_DH };
  }

  _initRt() {
    const mid = this.mission.id, info = ZM_INFO[mid] || {};
    const spots = (info.spots || []).map((p) => ({ x: p.x, y: p.y, clean: false, dug: false }));
    const bushes = (info.bushes || []).map((p, i) => ({ x: p.x, y: p.y, target: false, shakeT: 0, butterT: 0 }));
    if (mid === 'Z-jungle') { for (const b of bushes) if (Math.abs(b.x - info.target.x) < 5) b.target = true; }
    this.rt = {
      hits: 0, need: info.need || 1, displayP: 0, targetP: 0,
      tilt: 0, hop: 0, lively: 0, lastSide: 1,
      flameK: 1, spots, bushes, mud: spots,
      jet: { t: 9, x: 620, y: 540 },
      beamX: mid === 'Z-jungle' ? 900 : 0, beamY: mid === 'Z-jungle' ? 600 : 0,
      beamTX: mid === 'Z-jungle' ? 900 : 0, beamTY: mid === 'Z-jungle' ? 600 : 0,
      reveal: 0, hintT: 0, shake: 0, hitFlash: 0, celebrT: 0,
      missT: 0, missX: 0, missY: 0,
      lastHit: null,
    };
    this.parts.length = 0;
  }

  async open(zoneDef) {
    this.zoneDef = zoneDef; this.mission = zoneDef.mission;
    const mid = this.mission.id, info = ZM_INFO[mid] || {};
    this.state = {
      open: true, missionId: mid, zoneId: zoneDef.id, phase: 'ready', t: 0, progress: 0, hits: 0, need: info.need || 1, tries: 0,
      done: false, voice: null, reward: this.mission.reward, cueT: 0, cueDone: false, lastInput: null,
    };
    this._initRt();
    this.el.classList.add('show'); this.el.setAttribute('aria-hidden', 'false');
    this.kindEl.textContent = (this.mission.kind === '대결' ? '🏁 대결' : '🤝 협응');
    this.kindEl.dataset.kind = this.mission.kind;
    this.titleEl.textContent = this.mission.title;
    this.actEl.style.display = 'none';
    this.doneEl.classList.remove('show'); this.doneEl.setAttribute('aria-hidden', 'true');
    this._voice('z_' + zoneDef.id + '_go');     // 시작: 목표를 한 문장으로 안내 (무료 음성)
    this.lastTs = 0;
    const jobs = [ensureImg('bg_' + zoneDef.id, ZM_BG[zoneDef.id])];
    for (const k of ZM_ASSETS[mid]) jobs.push(ensureImg(k, ZM_SPRITES[k]));
    Promise.all(jobs).catch(() => {});
    if (!this.raf) this.raf = requestAnimationFrame((ts) => this._tick(ts));
    return true;
  }

  // v7 호환 이름: v8 부터는 자동 진행 버튼이 없다(또! 재도전만). 직접 누르지 않으면 진행되지 않는다.
  triggerGo() { return false; }

  restart() {
    if (!this.state.open || this.state.phase !== 'done') return false;
    this._initRt();
    this.state.phase = 'ready'; this.state.t = 0; this.state.progress = 0; this.state.hits = 0; this.state.tries = 0;
    this.state.done = false; this.state.cueT = 0; this.state.cueDone = false; this.state.lastInput = null;
    this.actEl.style.display = 'none';
    this.doneEl.classList.remove('show'); this.doneEl.setAttribute('aria-hidden', 'true');
    this.goBtn.textContent = '또!';
    this._voice('z_' + this.zoneDef.id + '_go');
    return true;
  }

  _voice(key) {
    this.state.voice = key;
    if (this.isMuted()) return;
    try {
      if (this._audio) { try { this._audio.pause(); } catch (_) { /* noop */ } }
      const a = new Audio('./assets/v7/voice/' + key + '.mp3');
      this._audio = a; a.volume = 0.95;
      a.play().catch(() => {});
    } catch (_) { /* noop */ }
  }

  _beep(freq, dur = 0.1, delay = 0, type = 'sine', vol = 0.14) {
    if (this.isMuted()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this._hitAudio) this._hitAudio = new AC();
      const ac = this._hitAudio;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(ac.destination); osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (_) { /* noop */ }
  }

  _part(p) {
    this.parts.push({ x: 0, y: 0, vx: 0, vy: 0, g: 700, life: 0, maxLife: 0.7, size: 10, color: '#fff', shape: 'dot', rot: 0, vr: 0, ...p });
    if (this.parts.length > 260) this.parts.shift();
  }

  // 미션별 직접 입력 처리. 테스트에서도 press(x,y) 로 바로 호출할 수 있다.
  press(x, y) {
    if (!this.state.open || !this.mission) return { kind: 'closed' };
    if (this.state.phase === 'done') return { kind: 'done' };
    const mid = this.mission.id, info = ZM_INFO[mid] || {};
    // 초원 달리기: 시작 1초 방향 큐가 끝나기 전에는 누름 잠금
    if (mid === 'Z-meadow' && this.state.t < (info.cueMs || 1000) / 1000) {
      this.state.lastInput = { kind: 'cue-wait', x, y };
      return { kind: 'cue-wait' };
    }
    if (this.state.phase === 'ready') this.state.phase = 'play';
    const rt = this.rt;
    let res = { kind: 'tap', hit: false, direct: false, snapped: { x, y } };

    if (mid === 'Z-meadow') {
      const side = x < ZM_DW / 2 ? -1 : 1;
      rt.lastSide = side; rt.tilt = side; rt.hop = 1; rt.lively = 1;
      rt.hits = Math.min(rt.need, rt.hits + 1); rt.targetP = rt.hits / rt.need;
      this._beep(side < 0 ? 330 : 440, 0.09, 0, 'triangle', 0.16);
      this._beep(side < 0 ? 392 : 523, 0.1, 0.07, 'triangle', 0.12);
      for (let i = 0; i < 5; i++) this._part({ x: 230 + (rt.displayP) * 760, y: 630, vx: -60 - Math.random() * 120, vy: -60 - Math.random() * 80, g: 320, maxLife: 0.5, size: 10 + Math.random() * 12, color: '#f2e6c8', shape: 'dot' });
      res = { kind: 'steer', hit: true, direct: true, side, snapped: { x, y } };
    } else if (mid === 'Z-beach') {
      const tgt = info.target, d = Math.hypot(x - tgt.x, y - tgt.y);
      const direct = d <= (info.radius || 240);
      if (!direct) { rt.missT = 1; rt.missX = x; rt.missY = y; }
      rt.hits = Math.min(rt.need, rt.hits + 1);
      rt.flameK = Math.max(0, 1 - rt.hits / rt.need);
      rt.jet = { t: 0, x: tgt.x, y: tgt.y };
      this._beep(660, 0.08, 0, 'sine', 0.14); this._beep(880, 0.1, 0.06, 'sine', 0.1);
      for (let i = 0; i < 10; i++) this._part({ x: tgt.x + (Math.random() - 0.5) * 120, y: tgt.y - 40 + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 240, vy: -120 - Math.random() * 160, g: 520, maxLife: 0.6, size: 8 + Math.random() * 8, color: i % 2 ? '#d6f5ff' : '#7fd8ff', shape: 'dot' });
      res = { kind: 'spray', hit: true, direct, snapped: { x: tgt.x, y: tgt.y } };
    } else if (mid === 'Z-waterfall') {
      let best = -1, bd = Infinity;
      for (let i = 0; i < rt.spots.length; i++) { if (rt.spots[i].clean) continue; const d = Math.hypot(x - rt.spots[i].x, y - rt.spots[i].y); if (d < bd) { bd = d; best = i; } }
      if (best < 0) return { kind: 'done' };
      const sp = rt.spots[best]; const direct = bd <= (info.radius || 200);
      if (!direct) { rt.missT = 1; rt.missX = x; rt.missY = y; }
      sp.clean = true; rt.hits = Math.min(rt.need, rt.hits + 1);
      rt.jet = { t: 0, x: sp.x, y: sp.y };
      this._beep(720, 0.08, 0, 'sine', 0.14); this._beep(960, 0.1, 0.07, 'sine', 0.1);
      for (let i = 0; i < 12; i++) this._part({ x: sp.x + (Math.random() - 0.5) * 70, y: sp.y + (Math.random() - 0.5) * 70, vx: (Math.random() - 0.5) * 220, vy: -80 - Math.random() * 150, g: 460, maxLife: 0.65, size: 8 + Math.random() * 7, color: i % 2 ? '#ffffff' : '#9fe4ff', shape: 'dot' });
      for (let i = 0; i < 4; i++) this._part({ x: sp.x, y: sp.y, vx: (Math.random() - 0.5) * 160, vy: -100 - Math.random() * 100, g: 120, maxLife: 0.7, size: 14 + Math.random() * 8, color: '#fff3b0', shape: 'star' });
      res = { kind: 'wash', hit: true, direct, snapped: { x: sp.x, y: sp.y }, spot: best };
    } else if (mid === 'Z-jungle') {
      const tgt = info.target;
      const onTarget = Math.abs(x - tgt.x) <= 220;
      let picked = null;
      if (onTarget) picked = rt.bushes.find((b) => b.target);
      else { let bd = Infinity; for (const b of rt.bushes) { const d = Math.abs(x - b.x); if (d < bd) { bd = d; picked = b; } } }
      rt.beamTX = picked.x; rt.beamTY = picked.y - 10;
      if (picked.target) {
        rt.hits = 1; rt.reveal = Math.max(rt.reveal, 0.001); rt.targetP = 1;
        picked.shakeT = 1;
        this._beep(880, 0.1, 0, 'sine', 0.15); this._beep(1175, 0.14, 0.09, 'sine', 0.12);
        for (let i = 0; i < 16; i++) this._part({ x: picked.x + (Math.random() - 0.5) * 150, y: picked.y - 40 + (Math.random() - 0.5) * 90, vx: (Math.random() - 0.5) * 380, vy: -120 - Math.random() * 220, g: 480, maxLife: 0.8, size: 12 + Math.random() * 12, color: i % 2 ? '#68bb68' : '#3f8f4c', shape: 'leaf' });
        for (let i = 0; i < 8; i++) this._part({ x: picked.x, y: picked.y - 120, vx: (Math.random() - 0.5) * 200, vy: -150 - Math.random() * 120, g: 220, maxLife: 0.9, size: 18 + Math.random() * 8, color: '#fff3b0', shape: 'star' });
        res = { kind: 'found', hit: true, direct: true, snapped: { x: picked.x, y: picked.y } };
      } else {
        picked.shakeT = 1; picked.butterT = 1;
        rt.hintT = 2.4; this.state.tries++;
        this._beep(300, 0.12, 0, 'triangle', 0.12);
        for (let i = 0; i < 8; i++) this._part({ x: picked.x + (Math.random() - 0.5) * 120, y: picked.y - 40, vx: (Math.random() - 0.5) * 240, vy: -90 - Math.random() * 130, g: 420, maxLife: 0.7, size: 10 + Math.random() * 10, color: '#68bb68', shape: 'leaf' });
        res = { kind: 'miss-bush', hit: false, direct: false, snapped: { x: picked.x, y: picked.y } };
      }
    } else if (mid === 'Z-fossil') {
      let best = -1, bd = Infinity;
      for (let i = 0; i < rt.spots.length; i++) { if (rt.spots[i].dug) continue; const d = Math.hypot(x - rt.spots[i].x, y - rt.spots[i].y); if (d < bd) { bd = d; best = i; } }
      if (best < 0) return { kind: 'done' };
      const sp = rt.spots[best]; const direct = bd <= (info.radius || 170);
      if (!direct) { rt.missT = 1; rt.missX = x; rt.missY = y; }
      sp.dug = true; rt.hits = Math.min(rt.need, rt.hits + 1); rt.targetP = rt.hits / rt.need;
      this._beep(240, 0.1, 0, 'square', 0.12); this._beep(360, 0.08, 0.06, 'square', 0.1);
      for (let i = 0; i < 14; i++) this._part({ x: sp.x + (Math.random() - 0.5) * 90, y: sp.y - 10 + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 300, vy: -140 - Math.random() * 200, g: 760, maxLife: 0.75, size: 8 + Math.random() * 12, color: i % 3 === 0 ? '#c9a866' : (i % 3 === 1 ? '#e8cf9a' : '#a8874c'), shape: 'dot' });
      for (let i = 0; i < 5; i++) this._part({ x: sp.x, y: sp.y - 40, vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 120, g: 240, maxLife: 0.8, size: 16 + Math.random() * 8, color: '#fff3b0', shape: 'star' });
      res = { kind: 'dig', hit: true, direct, snapped: { x: sp.x, y: sp.y }, spot: best };
    } else if (mid === 'Z-cave') {
      const tgt = info.target, d = Math.hypot(x - tgt.x, y - tgt.y);
      const direct = d <= (info.radius || 270);
      if (!direct) { rt.missT = 1; rt.missX = x; rt.missY = y; }
      rt.hits = Math.min(rt.need, rt.hits + 1); rt.shake = 1; rt.hitFlash = 0.55;
      this._beep(180 + rt.hits * 60, 0.11, 0, 'triangle', 0.18);
      for (let i = 0; i < 10; i++) this._part({ x: tgt.x + (Math.random() - 0.5) * 150, y: tgt.y - 40 + (Math.random() - 0.5) * 90, vx: (Math.random() - 0.5) * 320, vy: -140 - Math.random() * 180, g: 720, maxLife: 0.7, size: 8 + Math.random() * 10, color: i % 2 ? '#c2b6a0' : '#8f8572', shape: 'dot' });
      for (let i = 0; i < 4; i++) this._part({ x: tgt.x, y: tgt.y - 60, vx: (Math.random() - 0.5) * 180, vy: -110 - Math.random() * 100, g: 260, maxLife: 0.6, size: 14 + Math.random() * 6, color: '#ffe066', shape: 'star' });
      res = { kind: 'knock', hit: true, direct, snapped: { x: tgt.x, y: tgt.y } };
    }
    this.state.hits = rt.hits;
    this.state.progress = clamp(rt.hits / rt.need, 0, 1);
    this.state.lastInput = res;
    rt.lastHit = res;
    if (res.hit && rt.hits >= rt.need) this._complete();
    return res;
  }

  _complete() {
    if (this.state.phase === 'done') return;
    this.state.phase = 'done'; this.state.progress = 1; this.state.done = true;
    this.rt.celebrT = 0; this.rt.displayP = 1; this.rt.targetP = 1;
    this.state.voice = 'z_' + this.zoneDef.id + '_done';
    this.goBtn.textContent = '또!';
    this.actEl.style.display = 'flex';
    this.doneEl.classList.add('show'); this.doneEl.setAttribute('aria-hidden', 'false');
    this.rewardEl.textContent = this.mission.reward;
    this._voice('z_' + this.zoneDef.id + '_done');
    this._beep(660, 0.12, 0.05, 'sine', 0.14); this._beep(880, 0.12, 0.17, 'sine', 0.14); this._beep(1047, 0.22, 0.29, 'sine', 0.14);
    for (let i = 0; i < 14; i++) this._part({ x: 640 + (Math.random() - 0.5) * 500, y: 240 + Math.random() * 80, vx: (Math.random() - 0.5) * 320, vy: -160 - Math.random() * 220, g: 300, maxLife: 1.2, size: 18 + Math.random() * 12, color: ['#ffd23f', '#ff8fb4', '#6bd4ff', '#8ee06b'][i % 4], shape: i % 2 ? 'star' : 'heart' });
    try { this.onComplete(this.mission, this.zoneDef); } catch (_) { /* noop */ }
  }

  _tick(ts) {
    if (!this.state.open) { this.raf = 0; return; }
    this.raf = requestAnimationFrame((t2) => this._tick(t2));
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.drawT += dt;
    const st = this.state, rt = this.rt;
    st.t += dt;
    // 초원 방향 큐: 1초
    const cueMs = (ZM_INFO[st.missionId] || {}).cueMs || 0;
    if (cueMs) { st.cueT = Math.min(cueMs / 1000 + 0.35, st.cueT + dt); st.cueDone = st.cueT >= cueMs / 1000; } else { st.cueT = 9; st.cueDone = true; }
    if (!rt) { this._draw(); return; }
    // 부드러운 진행/반응 감쇠
    rt.displayP += (rt.targetP - rt.displayP) * Math.min(1, dt * 6);
    rt.tilt += (0 - rt.tilt) * Math.min(1, dt * 9);
    if (rt.hop > 0) rt.hop = Math.max(0, rt.hop - dt * 4.5);
    rt.lively = Math.max(0, rt.lively - dt * 1.6);
    rt.jet.t += dt;
    rt.shake = Math.max(0, rt.shake - dt * 3.4);
    rt.hitFlash = Math.max(0, rt.hitFlash - dt);
    rt.missT = Math.max(0, rt.missT - dt * 1.8);
    rt.hintT = Math.max(0, rt.hintT - dt);
    if (st.phase === 'done') rt.celebrT += dt;
    if (rt.reveal > 0 && rt.reveal < 1) rt.reveal = Math.min(1, rt.reveal + dt * 3.2);
    for (const b of rt.bushes) { b.shakeT = Math.max(0, b.shakeT - dt * 3.5); b.butterT = Math.max(0, b.butterT - dt * 1.2); }
    // 헤드라이트 빛줄기가 목표 덤불로 자석처럼 부드럽게 이동
    if (st.missionId === 'Z-jungle') {
      const tx = rt.beamTX != null ? rt.beamTX : rt.beamX, ty = rt.beamTY != null ? rt.beamTY : rt.beamY;
      rt.beamX += (tx - rt.beamX) * Math.min(1, dt * 8);
      rt.beamY += (ty - rt.beamY) * Math.min(1, dt * 8);
    }
    // 파티클
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life += dt; if (p.life >= p.maxLife) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
    }
    this._draw();
  }

  _drawParts(ctx) {
    for (const p of this.parts) {
      const k = p.life / p.maxLife, a = clamp(1 - k, 0, 1);
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      if (p.shape === 'star') star(ctx, 0, 0, p.size * (1 - k * 0.3), p.color, '#e89a1c');
      else if (p.shape === 'heart') heart(ctx, 0, 0, p.size * (1 - k * 0.2), p.color);
      else if (p.shape === 'leaf') { ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.7, p.size * 0.32, 0.5, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, p.size * (1 - k * 0.5)), 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }

  _draw() {
    const ctx = this.ctx; if (!ctx) return;
    const st = this.state;
    if (!this.mission || !this.rt) { ctx.clearRect(0, 0, ZM_DW, ZM_DH); return; }
    const imgs = {};
    for (const k of (ZM_ASSETS[st.missionId] || [])) imgs[k] = IMG[k];
    const g = { bg: (c, zid) => {
      const im = IMG['bg_' + zid];
      if (im) {
        const br = im.naturalWidth / im.naturalHeight, vr = ZM_DW / ZM_DH;
        let dw, dh; if (vr > br) { dw = ZM_DW; dh = ZM_DW / br; } else { dh = ZM_DH; dw = ZM_DH * br; }
        c.drawImage(im, (ZM_DW - dw) / 2, (ZM_DH - dh) / 2, dw, dh);
      } else { c.fillStyle = '#9fd8b0'; c.fillRect(0, 0, ZM_DW, ZM_DH); }
    } };
    ctx.save();
    ctx.clearRect(0, 0, ZM_DW, ZM_DH);
    (SCENES[st.missionId] || SCENES['Z-meadow'])(ctx, { t: this.drawT, imgs, g, rt: this.rt, state: st });
    this._drawParts(ctx);
    ctx.restore();
  }

  close() {
    if (!this.state.open) return;
    this.state.open = false; this.state.phase = 'closed';
    this.el.classList.remove('show'); this.el.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(this.raf); this.raf = 0;
    try { if (this._audio) this._audio.pause(); } catch (_) { /* noop */ }
    this.onClose();
  }

  destroy() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    try { if (this._audio) this._audio.pause(); } catch (_) { /* noop */ }
    try { if (this._hitAudio && this._hitAudio.close) this._hitAudio.close(); } catch (_) { /* noop */ }
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onDown);
    if (this.el && this.el.parentElement) this.el.parentElement.removeChild(this.el);
    this.el = null;
  }

  getState() {
    const rt = this.rt;
    return {
      open: this.state.open, missionId: this.state.missionId, zoneId: this.state.zoneId, phase: this.state.phase,
      progress: +this.state.progress.toFixed(3), hits: this.state.hits, need: this.state.need, tries: this.state.tries,
      done: this.state.done, voice: this.state.voice, reward: this.state.reward,
      kind: this.mission ? this.mission.kind : null, btn: this.goBtn ? this.goBtn.textContent : null,
      btnShown: !!(this.goBtn && this.actEl && this.actEl.style.display !== 'none'),
      cueT: +(this.state.cueT || 0).toFixed(2), cueDone: !!this.state.cueDone, lastInput: this.state.lastInput,
      targets: rt ? {
        spots: (rt.spots || []).map((s) => ({ x: s.x, y: s.y, clean: !!s.clean, dug: !!s.dug })),
        bushes: (rt.bushes || []).map((b) => ({ x: b.x, y: b.y, target: !!b.target })),
        beam: { x: Math.round(rt.beamX), y: Math.round(rt.beamY) }, reveal: +rt.reveal.toFixed(2),
        flameK: +rt.flameK.toFixed(2), shake: +rt.shake.toFixed(2), hits: rt.hits,
      } : null,
      info: ZM_INFO[this.state.missionId] || null,
      particles: this.parts.length,
    };
  }
}
