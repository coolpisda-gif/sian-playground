// GAME 02 v7.0 — 6개 구역 대표 미션(대결 3 + 협응 3) 연출 오버레이
//   · 초원(대결) 경주용차 vs 벨로키 달리기 · 해변(대결) 소방차 vs 플레시오 물뿜기 · 폭포(협응) 급수차→브라키오 목욕
//   · 정글(협응) 탐험차 헤드라이트로 아기 티라노 찾기 · 화석(협응) 굴착차 화석 발굴 · 동굴(대결) 레킹볼 크레인 vs 안킬로 꼬리 바위 톡톡
//   · 실패·시간제한 없음: 큰 버튼 1개(2~4글자) → 자동 연출(약 5초) → 짧은 무료 음성 + 별 · 완료 보상은 구역당 1회(중복 없음)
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
export const ZM_DUR = { 'Z-meadow': 5.0, 'Z-beach': 5.2, 'Z-waterfall': 5.2, 'Z-jungle': 5.4, 'Z-fossil': 5.4, 'Z-cave': 5.0 };
const ZM_ASSETS = {
  'Z-meadow': ['racecar', 'raptor'],
  'Z-beach': ['firetruck', 'plesio'],
  'Z-waterfall': ['watertruck', 'brachio'],
  'Z-jungle': ['explorer', 'babyTrex'],
  'Z-fossil': ['excavator', 'fossil'],
  'Z-cave': ['crane', 'ankylo'],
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
  if (!img) return;
  const asp = img.naturalWidth / img.naturalHeight;
  const w = h * asp;
  ctx.save();
  ctx.translate(cx, bottomY);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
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
function confetti(ctx, t, seed = 1, n = 26) {
  for (let i = 0; i < n; i++) {
    const a = ((i * 73.13 + seed * 11.7) % 360) * Math.PI / 180;
    const sp = 160 + ((i * 37) % 180);
    const tt = clamp(t, 0, 1.5);
    const x = 640 + Math.cos(a) * sp * tt * 1.6;
    const y = 330 + Math.sin(a) * sp * tt * 0.9 + 220 * tt * tt;
    ctx.save(); ctx.globalAlpha = clamp(1.4 - tt, 0, 1); ctx.translate(x, y); ctx.rotate(tt * 5 + i);
    ctx.fillStyle = ['#ff6b6b', '#ffd23f', '#6bd4ff', '#8ee06b', '#d39bff', '#ff9bc8'][i % 6];
    ctx.fillRect(-7, -4, 14, 8); ctx.restore();
  }
}

// ---------- 구역별 장면 (p = 0..1 진행) ----------
const SCENES = {
  'Z-meadow'(ctx, t, p, g, imgs) {
    g.bg(ctx, 'meadow');
    // 달리기 길
    ctx.save(); ctx.fillStyle = 'rgba(120,210,110,0.55)';
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(60, 520, 1160, 180, 60); else ctx.rect(60, 520, 1160, 180); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.setLineDash([34, 28]); ctx.lineDashOffset = -t * 220;
    ctx.beginPath(); ctx.moveTo(110, 612); ctx.lineTo(1180, 612); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    const run = ease((p - 0.08) / 0.68);
    const hop = (k) => Math.abs(Math.sin(t * 11 + k)) * 18;
    const carX = lerp(210, 1010, run), rapX = lerp(180, 960, run);
    // 먼지
    for (let i = 0; i < 6; i++) {
      const k = ((t * 1.6 + i * 0.17) % 1);
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.5 * (run > 0.02 && run < 0.99 ? 1 : 0.2);
      ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.arc(carX - 90 - k * 120, 630 - k * 30, 12 + k * 20, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(rapX - 80 - k * 110, 600 - k * 26, 10 + k * 16, 0, TAU); ctx.fill(); ctx.restore();
    }
    drawSprite(ctx, imgs.racecar, carX, 650 - hop(0), 205, { rot: -0.03 });
    drawSprite(ctx, imgs.raptor, rapX, 610 - hop(1.4), 215, { flip: true });
    // 결승 깃발
    ctx.save(); ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(1108, 640); ctx.lineTo(1108, 380); ctx.stroke();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { ctx.fillStyle = (r + c) % 2 ? '#333340' : '#fff'; ctx.fillRect(980 + c * 32, 392 + r * 24, 32, 24); }
    ctx.restore();
    if (p > 0.76) {
      const k = (p - 0.76) / 0.24;
      bubbleText(ctx, 640, 250 - Math.sin(t * 6) * 6, '🏁 함께 결승!', '#fffdf6', '#6a4200', 46);
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 2; ctx.save(); ctx.globalAlpha = 0.9 * Math.min(1, k * 2); heart(ctx, 420 + i * 70, 420 - ((t * 90 + i * 40) % 180), 30 + (i % 3) * 8, i % 2 ? '#ff8fb4' : '#ffb3d1'); ctx.restore(); }
      for (let i = 0; i < 9; i++) { ctx.save(); ctx.globalAlpha = 0.85 * Math.min(1, k * 2); star(ctx, 260 + i * 95, 340 + Math.sin(t * 4 + i) * 26, 16 + (i % 3) * 5); ctx.restore(); }
    }
  },
  'Z-beach'(ctx, t, p, g, imgs) {
    g.bg(ctx, 'beach');
    // 물 위 반짝임
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + i); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(120 + i * 150, 420 + (i % 2) * 22, 34, 6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    const hop = (k) => Math.abs(Math.sin(t * 8 + k)) * 10;
    drawSprite(ctx, imgs.firetruck, 260, 660 - hop(0), 210);
    drawSprite(ctx, imgs.plesio, 900, 625 - hop(1.2), 205, { flip: true });
    // 물줄기 두 갈래 (소방차 → 오른쪽, 플레시오 → 왼쪽)
    const jet = (x0, y0, x1, y1, col, seed) => {
      for (let i = 0; i < 16; i++) {
        const k = ((t * 1.9 + i / 16 + seed) % 1);
        const x = lerp(x0, x1, k), y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * 170;
        ctx.save(); ctx.globalAlpha = 0.85 * (1 - k * 0.3); ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, 8 + (i % 3) * 3, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 3, 0, TAU); ctx.fill(); ctx.restore();
      }
    };
    jet(350, 540, 820, 560, '#7fd8ff', 0);
    jet(840, 560, 420, 580, '#9be6ff', 0.5);
    // 가운데 물보라
    const mid = 590;
    for (let i = 0; i < 4; i++) {
      const k = ((t * 1.3 + i * 0.25) % 1);
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.85; ctx.strokeStyle = '#d8f6ff'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(mid, 600, 30 + k * 100, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.restore();
    }
    if (p > 0.72) {
      const k = (p - 0.72) / 0.28;
      ctx.save(); ctx.globalAlpha = Math.min(1, k * 2); rainbow(ctx, 640, 560, 150, 13); ctx.restore();
      bubbleText(ctx, 640, 240, '💦 시원한 물뿜기!', '#fffdf6', '#1f6d9a', 46);
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = Math.min(1, k * 2) * (0.6 + 0.4 * Math.sin(t * 6 + i)); star(ctx, 300 + i * 95, 330 + Math.sin(t * 3 + i) * 20, 15 + (i % 2) * 5); ctx.restore(); }
    }
  },
  'Z-waterfall'(ctx, t, p, g, imgs) {
    g.bg(ctx, 'waterfall');
    drawSprite(ctx, imgs.brachio, 820, 700 + Math.sin(t * 3) * 6, 540, { flip: false });
    drawSprite(ctx, imgs.watertruck, 240, 665, 190);
    // 물대포: 급수차 노즐 → 브라키오 위
    for (let i = 0; i < 26; i++) {
      const k = ((t * 1.5 + i / 26) % 1);
      const x = lerp(330, 800, k) + Math.sin(k * 5 + t * 3) * 14;
      const y = lerp(520, 300, k) - Math.sin(k * Math.PI) * 210;
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - k * 0.25); ctx.fillStyle = i % 3 ? '#9fe4ff' : '#d6f5ff';
      ctx.beginPath(); ctx.arc(x, y, 8 + (i % 3) * 3, 0, TAU); ctx.fill(); ctx.restore();
    }
    // 비눗방울 + 튀는 물방울
    for (let i = 0; i < 12; i++) {
      const k = ((t * 0.5 + i * 0.13) % 1);
      const x = 720 + Math.sin(i * 2.1) * 170 + Math.sin(t * 2 + i) * 16, y = 620 - k * 300;
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.9;
      ctx.fillStyle = 'rgba(220,245,255,0.55)'; ctx.beginPath(); ctx.arc(x, y, 14 + (i % 3) * 8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 6, y - 6, 4, 0, TAU); ctx.fill(); ctx.restore();
    }
    for (let i = 0; i < 10; i++) {
      const k = ((t * 1.7 + i * 0.1) % 1);
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.8; ctx.fillStyle = '#c8f0ff';
      ctx.beginPath(); ctx.arc(700 + (i - 5) * 44, 620 - Math.abs(Math.sin(k * Math.PI)) * 110, 7, 0, TAU); ctx.fill(); ctx.restore();
    }
    // 무지개 보상 (p > 0.5)
    if (p > 0.5) {
      const k = clamp((p - 0.5) / 0.25, 0, 1);
      ctx.save(); ctx.globalAlpha = outCubic(k); rainbow(ctx, 760, 640, 210, 15); ctx.restore();
      if (p > 0.66) bubbleText(ctx, 500, 220, '🌈 무지개!', '#fffdf6', '#6a3a8a', 46);
      for (let i = 0; i < 10; i++) { ctx.save(); ctx.globalAlpha = outCubic(k) * (0.6 + 0.4 * Math.sin(t * 5 + i)); star(ctx, 520 + i * 60, 240 + Math.cos(t * 3 + i) * 26, 14 + (i % 3) * 4); ctx.restore(); }
    }
  },
  'Z-jungle'(ctx, t, p, g, imgs) {
    g.bg(ctx, 'jungle');
    // 어두운 정글 톤
    ctx.save(); ctx.fillStyle = 'rgba(8,20,26,0.72)'; ctx.fillRect(0, 0, 1280, 720); ctx.restore();
    // 반딧불
    for (let i = 0; i < 18; i++) {
      const x = 140 + ((i * 173) % 1000), y = 160 + ((i * 97) % 320) + Math.sin(t * 1.6 + i) * 18;
      ctx.save(); ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t * 3 + i * 1.3); ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(x, y, 4 + (i % 3), 0, TAU); ctx.fill(); ctx.restore();
    }
    drawSprite(ctx, imgs.explorer, 300, 665, 150);
    // 헤드라이트 빛줄기: 왼 → 오른쪽으로 천천히 훑음
    const sweep = ease((p - 0.08) / 0.6);
    const targetX = lerp(420, 960, sweep), targetY = lerp(430, 560, sweep) + Math.sin(t * 2.5) * 20;
    const hx = 360, hy = 590;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(hx, hy, targetX, targetY);
    grad.addColorStop(0, 'rgba(255,244,170,0.55)'); grad.addColorStop(1, 'rgba(255,244,170,0.05)');
    ctx.fillStyle = grad;
    const ang = Math.atan2(targetY - hy, targetX - hx), spread = 0.28, len = 760;
    ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(ang - spread) * len, hy + Math.sin(ang - spread) * len);
    ctx.lineTo(hx + Math.cos(ang + spread) * len, hy + Math.sin(ang + spread) * len); ctx.closePath(); ctx.fill();
    // 스포트라이트 둥근 빛무리
    const sg = ctx.createRadialGradient(targetX, targetY, 10, targetX, targetY, 190);
    sg.addColorStop(0, 'rgba(255,246,190,0.55)'); sg.addColorStop(1, 'rgba(255,246,190,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(targetX, targetY, 190, 0, TAU); ctx.fill();
    ctx.restore();
    // 아기 티라노: 빛이 닿으면 환하게 (빛 원과 거리로 reveal)
    const reveal = clamp(1 - Math.hypot(targetX - 960, targetY - 560) / 230, 0, 1);
    drawSprite(ctx, imgs.babyTrex, 960, 665, 190 + 6 * Math.sin(t * 5) * reveal, { alpha: 0.16 + 0.84 * reveal, flip: true });
    if (reveal > 0.55) {
      bubbleText(ctx, 960, 400, '까꿍!', '#fffdf6', '#b05a1a', 44);
      for (let i = 0; i < 5; i++) { ctx.save(); ctx.globalAlpha = reveal * 0.9; heart(ctx, 900 + i * 34, 470 - ((t * 70 + i * 40) % 150), 26, i % 2 ? '#ff8fb4' : '#ffd0e0'); ctx.restore(); }
    }
    // 아기 티라노 발견 표시
    if (p > 0.74) {
      ctx.save(); ctx.globalAlpha = Math.min(1, (p - 0.74) * 8);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t; star(ctx, 960 + Math.cos(a) * 150, 520 + Math.sin(a) * 110, 14 + (i % 2) * 5, '#fff3b0', '#ffd23c'); }
      ctx.restore();
    }
  },
  'Z-fossil'(ctx, t, p, g, imgs) {
    g.bg(ctx, 'fossil');
    // 모래 발굴터
    ctx.save(); ctx.fillStyle = '#e8cf9a'; ctx.strokeStyle = '#c9a866'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(700, 610, 330, 96, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    drawSprite(ctx, imgs.excavator, 250, 650 + Math.sin(t * 6) * 4, 215);
    // 화석: 진행도에 따라 왼쪽부터 드러남
    const rev = clamp((p - 0.08) / 0.72, 0, 1);
    const fx = 700, fy = 620, fh = 190;
    const img = imgs.fossil;
    ctx.save();
    ctx.beginPath(); ctx.rect(fx - 260, fy - fh - 30, (520) * rev + 20, fh + 90); ctx.clip();
    drawSprite(ctx, img, fx, fy, fh);
    ctx.restore();
    // 삽질 흙먼지
    for (let i = 0; i < 10; i++) {
      const k = ((t * 1.7 + i * 0.1) % 1);
      const ph = i % 3;
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.75 * (rev < 1 ? 1 : 0.3); ctx.fillStyle = ph === 0 ? '#c9a866' : ph === 1 ? '#e8cf9a' : '#a8874c';
      ctx.beginPath(); ctx.arc(400 + k * 200 + ph * 40, 570 - Math.sin(k * Math.PI) * 150, 9 + (i % 3) * 5, 0, TAU); ctx.fill(); ctx.restore();
    }
    // 반짝이는 발견 지점
    if (rev > 0.15) {
      const sx = fx - 220 + rev * 440;
      for (let i = 0; i < 4; i++) { ctx.save(); ctx.globalAlpha = 0.55 + 0.4 * Math.sin(t * 7 + i); star(ctx, sx + Math.cos(i * 1.6) * 44, fy - 90 + Math.sin(i * 2.1) * 44, 15); ctx.restore(); }
    }
    if (p > 0.8) {
      bubbleText(ctx, 640, 240, '🦴 화석 발견!', '#fffdf6', '#7a4a1a', 46);
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = Math.min(1, (p - 0.8) * 7); star(ctx, 460 + i * 70, 320 + Math.sin(t * 4 + i) * 24, 16 + (i % 2) * 6); ctx.restore(); }
    }
  },
  'Z-cave'(ctx, t, p, g, imgs) {
    g.bg(ctx, 'cave');
    // 반짝이는 수정빛 (귀엽고 밝게)
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 3 + i * 1.4); ctx.fillStyle = i % 2 ? '#b8f0ff' : '#ffd6f4'; ctx.beginPath(); ctx.arc(180 + i * 190, 200 + (i % 3) * 60, 16, 0, TAU); ctx.fill(); ctx.restore(); }
    const popT = 0.72;   // 세 번째 톡! 하고 바위가 반짝 팝
    const popping = p >= popT;
    // 크레인 + 흔들리는 레킹볼
    drawSprite(ctx, imgs.crane, 220, 672, 258);
    const pivotX = 300, pivotY = 420, len = 235;
    const swing = Math.sin(t * 5.4) * 0.55;
    const bx = pivotX + Math.sin(swing) * len, by = pivotY + Math.cos(swing) * len;
    ctx.save(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = '#9aa4b8'; ctx.beginPath(); ctx.arc(bx, by, 36, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8d0e0'; ctx.beginPath(); ctx.arc(bx - 12, by - 12, 11, 0, TAU); ctx.fill();
    // 귀여운 볼 얼굴
    ctx.fillStyle = '#3a3a4a'; ctx.beginPath(); ctx.arc(bx - 10, by, 4, 0, TAU); ctx.arc(bx + 10, by, 4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by + 4, 10, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
    // 안킬로 (꼬리로 톡톡)
    const tailSwing = Math.sin(t * 5.4 + 0.6) * 0.28;
    drawSprite(ctx, imgs.ankylo, 1050, 665, 185 + Math.abs(tailSwing) * 30, { flip: true, rot: -tailSwing * 0.35 });
    // 둥근 바위 3개 — 맞으면 톡톡 튀고 마지막에 반짝 팝
    const rocks = [[590, 600, 52, 0.16], [680, 640, 44, 0.42], [770, 600, 40, 0.68]];
    for (let i = 0; i < rocks.length; i++) {
      const [rx, ry, rr, hitAt] = rocks[i];
      const hit = clamp((p - hitAt) / 0.08, 0, 1);
      if (popping) {
        const k = clamp((p - popT) / 0.28, 0, 1);
        const e = outCubic(k);
        ctx.save(); ctx.globalAlpha = 1 - k * 0.35;
        for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + i; star(ctx, rx + Math.cos(a) * (rr + 70 * e), ry - 30 + Math.sin(a) * (rr + 50 * e), 18 * (1 - k * 0.3) + 6, j % 2 ? '#ffe066' : '#fff2a8', '#f0b030'); }
        ctx.restore();
        continue;
      }
      // 둥근 웃는 바위 (맞으면 톡! 하고 살짝 튀었다 내려앉음)
      const b = p > hitAt ? Math.sin(Math.min(1, hit) * Math.PI) : 0;
      const yy = ry - b * 34, rr2 = rr * (1 + b * 0.08);
      ctx.save();
      ctx.fillStyle = '#4a3520'; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.ellipse(rx, ry + rr * 0.82, rr * 0.9, rr * 0.2, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#c8bda8'; ctx.beginPath(); ctx.arc(rx, yy, rr2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8f8674'; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#e6dcc8'; ctx.beginPath(); ctx.arc(rx - rr2 * 0.3, yy - rr2 * 0.34, rr2 * 0.28, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a3a4a'; ctx.beginPath(); ctx.arc(rx - rr2 * 0.28, yy - rr2 * 0.1, 5, 0, TAU); ctx.arc(rx + rr2 * 0.28, yy - rr2 * 0.1, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(rx, yy + rr2 * 0.06, rr2 * 0.28, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,150,170,0.55)'; ctx.beginPath(); ctx.arc(rx - rr2 * 0.5, yy + rr2 * 0.1, rr2 * 0.16, 0, TAU); ctx.arc(rx + rr2 * 0.5, yy + rr2 * 0.1, rr2 * 0.16, 0, TAU); ctx.fill();
      ctx.restore();
      if (p > hitAt && hit < 0.9) bubbleText(ctx, rx, ry - rr - 24 - b * 30, '톡톡!', '#fffdf6', '#4a6a8a', 34);
    }
    if (p > popT) {
      bubbleText(ctx, 640, 250, '✨ 반짝 팝!', '#fffdf6', '#6a4a9a', 46);
      confetti(ctx, (p - popT) / 0.28 * 1.2, 3, 30);
      for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.85; heart(ctx, 480 + i * 70, 380 - ((t * 80 + i * 40) % 140), 28); ctx.restore(); }
    }
  },
};

export class ZoneMissionOverlay {
  constructor({ container, onComplete, onClose, isMuted }) {
    this.container = container;
    this.onComplete = onComplete || (() => {});
    this.onClose = onClose || (() => {});
    this.isMuted = isMuted || (() => false);
    this.state = { open: false, missionId: null, zoneId: null, phase: 'closed', t: 0, progress: 0, taps: 0, done: false, voice: null, reward: null };
    this.raf = 0; this.lastTs = 0; this.mission = null; this.zoneDef = null;
    this.el = null; this.canvas = null; this.ctx = null;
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
        <div class="adv7-m-act">
          <button class="adv7-m-go" id="adv7-m-go" type="button">달려!</button>
        </div>
        <div class="adv7-m-done" id="adv7-m-done" aria-hidden="true"><span class="adv7-m-star">⭐</span><b id="adv7-m-reward">성공!</b></div>
      </div>`;
    this.container.appendChild(d);
    this.el = d;
    this.canvas = d.querySelector('#adv7-mission-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.kindEl = d.querySelector('#adv7-m-kind');
    this.titleEl = d.querySelector('#adv7-m-title');
    this.goBtn = d.querySelector('#adv7-m-go');
    this.doneEl = d.querySelector('#adv7-m-done');
    this.rewardEl = d.querySelector('#adv7-m-reward');
    d.querySelector('#adv7-m-close').addEventListener('click', () => this.close());
    d.addEventListener('pointerdown', (e) => { if (e.target === d) this.close(); });
    this.goBtn.addEventListener('click', () => this.triggerGo());
  }

  async open(zoneDef) {
    this.zoneDef = zoneDef; this.mission = zoneDef.mission;
    const mid = this.mission.id;
    this.state = { open: true, missionId: mid, zoneId: zoneDef.id, phase: 'ready', t: 0, progress: 0, taps: 0, done: false, voice: null, reward: this.mission.reward };
    this.el.classList.add('show'); this.el.setAttribute('aria-hidden', 'false');
    this.kindEl.textContent = (this.mission.kind === '대결' ? '🏁 대결' : '🤝 협응');
    this.kindEl.dataset.kind = this.mission.kind;
    this.titleEl.textContent = this.mission.title;
    this.goBtn.textContent = this.mission.btn;
    this.goBtn.disabled = false;
    this.doneEl.classList.remove('show'); this.doneEl.setAttribute('aria-hidden', 'true');
    this._readyT = 0; this._doneT = 0;
    this.lastTs = 0;
    const jobs = [ensureImg('bg_' + zoneDef.id, ZM_BG[zoneDef.id])];
    for (const k of ZM_ASSETS[mid]) jobs.push(ensureImg(k, ZM_SPRITES[k]));
    await Promise.all(jobs);
    if (!this.state.open) return;
    if (!this.raf) this.raf = requestAnimationFrame((ts) => this._tick(ts));
  }

  triggerGo() {
    if (!this.state.open || !this.mission) return false;
    if (this.state.phase !== 'ready' && this.state.phase !== 'done') return false;
    // done 에서 '또!' → 같은 미션을 다시 놀기(보상은 구역당 1회뿐 — 중복 지급 없음)
    this.state.phase = 'run'; this.state.t = 0; this.state.progress = 0; this.state.taps++; this._doneT = 0;
    this.goBtn.disabled = true;
    this.doneEl.classList.remove('show'); this.doneEl.setAttribute('aria-hidden', 'true');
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

  _tick(ts) {
    if (!this.state.open) { this.raf = 0; return; }
    this.raf = requestAnimationFrame((t2) => this._tick(t2));
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    if (this.state.phase === 'run') {
      this.state.t += dt;
      const dur = ZM_DUR[this.mission.id] || 5.0;
      this.state.progress = clamp(this.state.t / dur, 0, 1);
      if (this.state.t >= dur) {
        this.state.phase = 'done';
        this.state.progress = 1;
        this.state.done = true;
        this.state.voice = 'z_' + this.zoneDef.id + '_done';
        this.goBtn.disabled = false;
        this.goBtn.textContent = '또!';
        this.doneEl.classList.add('show'); this.doneEl.setAttribute('aria-hidden', 'false');
        this.rewardEl.textContent = this.mission.reward;
        this._voice('z_' + this.zoneDef.id + '_done');
        try { this.onComplete(this.mission, this.zoneDef); } catch (_) { /* noop */ }
      }
    }
    this._draw();
  }

  _draw() {
    const ctx = this.ctx; if (!ctx) return;
    const p = this.state.phase === 'done' ? 1 : (this.state.phase === 'run' ? this.state.progress : 0);
    const dur = ZM_DUR[this.mission.id] || 5.0;
    if (this.state.phase === 'ready') this._readyT = (this._readyT || 0) + 0.016;
    if (this.state.phase === 'done') this._doneT = (this._doneT || 0) + 0.016;
    const tDraw = this.state.phase === 'run' ? this.state.t : (this.state.phase === 'done' ? dur + this._doneT : this._readyT);
    const g = { bg: (c, zid) => {
      const im = IMG['bg_' + zid];
      if (im) {
        const br = im.naturalWidth / im.naturalHeight, vr = ZM_DW / ZM_DH;
        let dw, dh; if (vr > br) { dw = ZM_DW; dh = ZM_DW / br; } else { dh = ZM_DH; dw = ZM_DH * br; }
        c.drawImage(im, (ZM_DW - dw) / 2, (ZM_DH - dh) / 2, dw, dh);
      } else { c.fillStyle = '#9fd8b0'; c.fillRect(0, 0, ZM_DW, ZM_DH); }
    } };
    const imgs = {};
    for (const k of (ZM_ASSETS[this.mission.id] || [])) imgs[k] = IMG[k];
    ctx.save();
    ctx.clearRect(0, 0, ZM_DW, ZM_DH);
    (SCENES[this.mission.id] || SCENES['Z-meadow'])(ctx, tDraw, p, g, imgs);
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
    if (this.el && this.el.parentElement) this.el.parentElement.removeChild(this.el);
    this.el = null;
  }

  getState() {
    return {
      open: this.state.open, missionId: this.state.missionId, zoneId: this.state.zoneId, phase: this.state.phase,
      progress: +this.state.progress.toFixed(3), taps: this.state.taps, done: this.state.done, voice: this.state.voice, reward: this.state.reward,
      kind: this.mission ? this.mission.kind : null, btn: this.goBtn ? this.goBtn.textContent : null,
    };
  }
}
