// GAME 02 v6.4 — 낮은 시점 2.5D 인플레이 엔진 (#/adventure-v6-island)
// 구역별 동화풍 배경 일러스트(assets/v6_bg/*.webp · 아스팔트 0%) 위에
//   · 대표 공룡(화면 높이 25~35% · 자동차 대비 2.0× 이상 · 숨쉬기/흔들림/배회)
//   · 작은 탐험차(화면 높이 12~15% · v6.4: 이동 각도에 맞는 8방향 스프라이트 + 부드러운 방향 전환)
// 를 낮은 시점 원근 스케일(멀리 갈수록 살짝 작게 · 앞으로 올수록 살짝 크게)로 그립니다.
// 조작: 터치 자동 이동(원형 표식 + 부드러운 점선 경로 + 감속 정지) · 차량 탭 정지 · 공룡 탭/근접 반응(하트·말풍선·소리).
// 기존 v4·v6.2 탑뷰 엔진(engineV6.js/worldDataV6.js)과 본 경로(v5.2.0)는 건드리지 않습니다.

export const DW = 1280;
export const DH = 720;
export const HORIZON = 296;
export const GY0 = 336;            // 지면 먼 쪽(화면 y) — 지평선 아래
export const GY1 = 690;            // 지면 가까운 쪽(화면 y)
export const ZONE_ORDER = ['meadow', 'jungle', 'waterfall', 'beach', 'fossil', 'cave'];

// 낮은 시점 원근: y(0=먼 쪽, 1=가까운 쪽)
export function persp(y) { return 0.80 + 0.26 * Math.max(0, Math.min(1, y)); }
export function screenYOf(y) { return GY0 + (GY1 - GY0) * Math.pow(Math.max(0, Math.min(1, y)), 0.9); }

// 스프라이트 불투명 박스 실측값 (assets/renewal-25d/*.webp alpha≥200 bbox · scripts 로 측정)
//   opq: 기준 불투명 높이(design px, persp=1) — v6.3: 자동차(96) 대비 2.2~2.4배 · boxO: 불투명 높이 / 이미지 높이 · boxB: 아래 투명 여백 / 이미지 높이
export const SPR = {
  trike: { key: 'glb_trike_0', opq: 212, boxO: 0.69, boxB: 0.117, flip0: false, shout: '쿵쿵! 뿔 인사!', name: '트리케라', tint: '#ffb08a' },
  brachio: { key: 'glb_brachio_0', opq: 232, boxO: 0.62, boxB: 0.046, flip0: true, shout: '길쭉 목 인사~', name: '브라키오', tint: '#a8e8b8' },
  stego: { key: 'dino_stego', opq: 214, boxO: 0.97, boxB: 0.017, flip0: true, shout: '살랑살랑~', name: '스테고', tint: '#9fe0e8' },
  para: { key: 'dino_para', opq: 214, boxO: 0.97, boxB: 0.016, flip0: true, shout: '뿌뿌! 나팔 소리!', name: '파라', tint: '#ffe08a' },
  trex: { key: 'dino_trex', opq: 214, boxO: 0.97, boxB: 0.015, flip0: true, shout: '으르렁! 안녕!', name: '티라노', tint: '#ffb08a' },
  ptera: { key: 'dino_ptera', opq: 214, boxO: 0.96, boxB: 0.023, flip0: false, shout: '끼룩! 빙글빙글~', name: '프테라', tint: '#a8d0ff', fly: 30 },
  ankylo: { key: 'dino_ankylo', opq: 212, boxO: 0.96, boxB: 0.022, flip0: true, shout: '빙글빙글!', name: '안킬로', tint: '#e8c898' },
  raptor: { key: 'dino_raptor', opq: 212, boxO: 0.97, boxB: 0.015, flip0: true, shout: '깡총깡총!', name: '벨로키', tint: '#c8f090' },
};
export const CAR_SPR = { key: 'car_e', boxO: 0.98, boxB: 0.01, opq: 96 };
// v6.4: 8방향 차 렌더링 — 이동 각도(화면 기준 · 0=오른쪽=동, π/2=아래=남)에 맞는 스프라이트 선택
export const CAR_DIRS = ['car_e', 'car_se', 'car_s', 'car_sw', 'car_w', 'car_nw', 'car_n', 'car_ne'];
export function carDirKey(angle) {
  const step = Math.PI / 4;
  const idx = ((Math.round(angle / step) % 8) + 8) % 8;
  return CAR_DIRS[idx];
}

// 6개 대표 구역 — 배경 1장 + 공룡 2~4마리(모두 숨쉬기·흔들림·배회) + 미션 게임 묶음
export const V6_ZONES = [
  {
    id: 'meadow', name: '초원', emoji: '🌾', bg: './assets/v6_bg/meadow.webp', game: 'versus', map: { x: 638, z: 678 },
    start: { x: 0.5, y: 0.74 },
    dinos: [
      { id: 'trike', x: 0.70, y: 0.60, flip: false },
      { id: 'stego', x: 0.27, y: 0.56, flip: true },
      { id: 'para', x: 0.86, y: 0.82, flip: true },
    ],
  },
  {
    id: 'jungle', name: '정글', emoji: '🌴', bg: './assets/v6_bg/jungle.webp', game: 'explore', map: { x: 1884, z: 467 },
    start: { x: 0.5, y: 0.76 },
    dinos: [
      { id: 'raptor', x: 0.68, y: 0.64, flip: true },
      { id: 'stego', x: 0.28, y: 0.58, flip: true },
      { id: 'para', x: 0.55, y: 0.50, flip: true },
      { id: 'trex', x: 0.85, y: 0.84, flip: true },
    ],
  },
  {
    id: 'waterfall', name: '폭포', emoji: '🌊', bg: './assets/v6_bg/waterfall.webp', game: 'explore', map: { x: 1178, z: 262 },
    start: { x: 0.48, y: 0.76 },
    dinos: [
      { id: 'brachio', x: 0.72, y: 0.56, flip: true },
      { id: 'trike', x: 0.28, y: 0.62, flip: false },
      { id: 'ptera', x: 0.50, y: 0.50, flip: false },
    ],
  },
  {
    id: 'beach', name: '해변', emoji: '🏖️', bg: './assets/v6_bg/beach.webp', game: 'versus', map: { x: 675, z: 1156 },
    start: { x: 0.42, y: 0.78 },
    dinos: [
      { id: 'ptera', x: 0.72, y: 0.52, flip: false },
      { id: 'trike', x: 0.28, y: 0.64, flip: false },
      { id: 'ankylo', x: 0.84, y: 0.86, flip: true },
    ],
  },
  {
    id: 'fossil', name: '화석', emoji: '🦴', bg: './assets/v6_bg/fossil.webp', game: 'explore', map: { x: 1744, z: 711 },
    start: { x: 0.5, y: 0.78 },
    dinos: [
      { id: 'trex', x: 0.30, y: 0.60, flip: true },
      { id: 'trike', x: 0.72, y: 0.66, flip: false },
      { id: 'ankylo', x: 0.86, y: 0.50, flip: true },
    ],
  },
  {
    id: 'cave', name: '동굴', emoji: '💎', bg: './assets/v6_bg/cave.webp', game: 'build', map: { x: 1847, z: 1067 },
    start: { x: 0.5, y: 0.80 },
    dinos: [
      { id: 'ankylo', x: 0.32, y: 0.62, flip: true },
      { id: 'trike', x: 0.70, y: 0.64, flip: false },
      { id: 'ptera', x: 0.52, y: 0.50, flip: false },
    ],
  },
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const SPRITE_DIR = './assets/renewal-25d/';

export class LowAngleV6Engine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
    this.images = {};      // sprites
    this.bgs = {};         // zone background images
    this.assetsReady = false;
    this.frame = 0;
    this.time = 0;
    this.paused = false;
    this.muted = !!opts.muted;
    this.cssW = DW; this.cssH = DH; this.dpr = 1; this.scale = 1; this.ox = 0; this.oy = 0;
    this.zoneIdx = 0;
    this.dinos = [];
    this.car = { x: 0.5, y: 0.74, dir: 1, speed: 0, angle: 0, targetAngle: 0 };
    this.path = null; this.pathCum = []; this.pathS = 0; this.pathTotal = 0;
    this.ring = null;
    this.hearts = []; this.sparkles = [];
    this.tapCount = 0; this.arriveCount = 0; this.stopCount = 0; this.hornCount = 0;
    this.visited = new Set();
    this.autoStop = false;
    this.zoneFade = 0;   // 구역 전환 페이드 (0=없음, >0 → 화면 덮음)
    this._fadeTarget = null;
    this._audio = null;
    this._lastTs = 0;
    this._raf = 0;
    this._tick = (ts) => {
      if (this.disposed) return;
      this._raf = requestAnimationFrame(this._tick);
      if (!this._lastTs) this._lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - this._lastTs) / 1000));
      this._lastTs = ts;
      if (!this.paused) { this.time += dt; this.update(dt); }
      this.render();
      this.frame++;
    };
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  async loadAll() {
    const jobs = [];
    for (const k of Object.keys(SPR)) {
      const key = SPR[k].key;
      jobs.push(loadImg(SPRITE_DIR + key + '.webp').then((img) => { if (img) this.images[key] = img; }));
    }
    for (const k of CAR_DIRS) jobs.push(loadImg('./assets/v6_car/' + k + '.webp').then((img) => { if (img) this.images[k] = img; }));
    for (const z of V6_ZONES) {
      jobs.push(loadImg(z.bg).then((img) => { if (img) this.bgs[z.id] = img; }));
    }
    await Promise.all(jobs);
    // v6.4: 8방향 차 스프라이트 8장 모두 있어야 준비 완료 (하나라도 없으면 car_e 로 폴백 렌더)
    const spriteOk = Object.values(SPR).every((s) => !!this.images[s.key]) && CAR_DIRS.every((k) => !!this.images[k]);
    const bgOk = V6_ZONES.every((z) => !!this.bgs[z.id]);
    this.assetsReady = spriteOk && bgOk;
    this._initZone(this.zoneIdx, true);
    return this.assetsReady;
  }

  start() {
    if (this._raf) return;
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(this._tick);
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth || DW));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight || DH));
    this.cssW = w; this.cssH = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.scale = Math.min(w / DW, h / DH);
    this.ox = (w - DW * this.scale) / 2;
    this.oy = (h - DH * this.scale) / 2;
  }

  toDesign(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (clientX - rect.left - this.ox) / this.scale, y: (clientY - rect.top - this.oy) / this.scale };
  }
  designToClient(dx, dy) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + this.ox + dx * this.scale, y: rect.top + this.oy + dy * this.scale, scale: this.scale };
  }

  // ---------- 구역 ----------
  get zone() { return V6_ZONES[this.zoneIdx]; }
  _initZone(idx, silent = false) {
    this.zoneIdx = ((idx % V6_ZONES.length) + V6_ZONES.length) % V6_ZONES.length;
    const z = this.zone;
    this.dinos = z.dinos.map((d, i) => {
      const sp = SPR[d.id];
      return {
        id: d.id + ':' + i, kind: d.id, def: sp, hx: d.x, hy: d.y, x: d.x, y: d.y, flip: !!d.flip, baseFlip: !!d.flip,
        phase: i * 1.7 + this.zoneIdx * 0.9, state: 'idle', greetT: 0, greetElapsed: 0, greetCount: 0, hearts: 0, greetCooldown: 0,
        bubbleDrawn: false,
      };
    });
    this.car.x = z.start.x; this.car.y = z.start.y; this.car.dir = 1; this.car.speed = 0; this.car.angle = 0; this.car.targetAngle = 0;
    this.path = null; this.ring = null; this.autoStop = false;
    this.hearts.length = 0; this.sparkles.length = 0;
    if (!this.visited.has(z.id)) {
      this.visited.add(z.id);
      if (!silent) this.onEvent('zoneVisit', { id: z.id, visited: [...this.visited] });
    }
    if (!silent) this.onEvent('zone', { id: z.id, name: z.name, emoji: z.emoji });
  }
  setZone(id) {
    const idx = V6_ZONES.findIndex((z) => z.id === id);
    if (idx < 0 || idx === this.zoneIdx) return false;
    this._initZone(idx, false);
    return true;
  }
  nextZone(step = 1) { this._initZone(this.zoneIdx + step, false); return this.zone.id; }

  // ---------- 입력 ----------
  cancelPath() { this.path = null; this.pathCum = []; this.pathS = 0; this.pathTotal = 0; }

  _buildCurve(sx, sy, tx, ty) {
    const dx = tx - sx, dy = ty - sy;
    const L = Math.hypot(dx * DW, dy * (GY1 - GY0)) || 1;
    // 살짝 굽는 부드러운 곡선 (직선이면 밋밋하지 않게 4~9% 휘어짐)
    const nx = -dy * (GY1 - GY0), ny = dx * DW;
    const nl = Math.hypot(nx, ny) || 1;
    const bend = (0.045 + 0.025 * ((this.tapCount * 37) % 10) / 10) * L * (dx >= 0 ? 1 : -1);
    const cx = (sx + tx) / 2 + (nx / nl) * (bend / DW);
    const cy = (sy + ty) / 2 + (ny / nl) * (bend / (GY1 - GY0));
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const u = i / 22, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      pts.push({ x: a * sx + b * cx + c * tx, y: a * sy + b * cy + c * ty });
    }
    let cur = pts;
    for (let k = 0; k < 2; k++) {           // Chaikin 코너 자르기 → 매끄러운 곡선
      const out = [cur[0]];
      for (let i = 0; i < cur.length - 1; i++) {
        const a = cur[i], b = cur[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
        out.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      out.push(cur[cur.length - 1]);
      cur = out;
    }
    return cur;
  }

  // design 좌표 탭 처리
  tapAt(dx, dy) {
    if (this.disposed) return null;
    // 1) 공룡 탭 → 인사
    for (const d of this.dinos) {
      const b = this.dinoBox(d);
      if (dx >= b.x0 - 14 && dx <= b.x1 + 14 && dy >= b.y0 - 14 && dy <= b.y1 + 14) {
        this.greetDino(d, 'tap');
        return { kind: 'dino', id: d.kind };
      }
    }
    // 2) 차량 탭 → 부드러운 정지
    const cb = this.carBox();
    if (Math.abs(dx - (cb.x0 + cb.x1) / 2) < Math.max(70, cb.w * 0.55) && dy > cb.y0 - 20 && dy < cb.y1 + 26) {
      this.cancelPath(); this.autoStop = true; this.ring = null; this.car.speed = 0;
      this.stopCount++;
      this.onEvent('tapStop', { count: this.stopCount });
      return { kind: 'stop' };
    }
    // 3) 지면 탭 → 이동
    const tx = clamp(dx / DW, 0.06, 0.94);
    const ty = clamp(Math.pow(clamp((dy - GY0) / (GY1 - GY0), 0, 1), 1 / 0.9), 0.42, 0.95);
    const dest = { x: tx, y: ty };
    if (Math.hypot((tx - this.car.x) * DW, (ty - this.car.y) * (GY1 - GY0)) < 26) {
      // 제자리 탭 → 정지와 같게
      this.cancelPath(); this.autoStop = true;
      return { kind: 'near' };
    }
    const curve = this._buildCurve(this.car.x, this.car.y, tx, ty);
    this.path = curve;
    this._setCum();
    this.ring = { x: tx, y: ty, after: 0, tapX: dx / DW, tapY: dy };
    this.autoStop = false;
    this.tapCount++;
    this.onEvent('tapMove', { x: tx, y: ty, waypoints: curve.length });
    return { kind: 'move', dest, path: curve };
  }

  _setCum() {
    const pts = this.path;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const dx = (pts[i].x - pts[i - 1].x) * DW, dy = (pts[i].y - pts[i - 1].y) * (GY1 - GY0);
      cum.push(cum[i - 1] + Math.hypot(dx, dy));
    }
    this.pathCum = cum; this.pathS = 0; this.pathTotal = cum[cum.length - 1] || 0;
  }
  _pointAt(s) {
    const pts = this.path, cum = this.pathCum;
    if (!pts || !pts.length) return null;
    s = clamp(s, 0, this.pathTotal);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const l = cum[i] - cum[i - 1] || 1;
    const k = (s - cum[i - 1]) / l;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
  }

  greetDino(d, reason = 'near') {
    d.greetT = 2.4; d.greetElapsed = 0; d.hearts = 0; d.greetCount++; d.state = 'greet'; d.reason = reason; d.greetCooldown = 3.2;
    this.hornCount++;
    this._beep(520, 0.12, 0); this._beep(660, 0.16, 0.14);
    this.onEvent('greet', { id: d.kind, reason, count: this.hornCount, shout: d.def.shout });
  }

  // 빵빵 버튼: 가장 가까운 공룡에게 인사
  horn() {
    const d = this.nearestDino();
    if (d) this.greetDino(d, 'horn'); else { this.hornCount++; this._beep(520, 0.12, 0); this._beep(660, 0.16, 0.14); }
    return d ? d.kind : null;
  }
  dinoDist(d) { return Math.hypot((d.x - this.car.x) * DW, (d.y - this.car.y) * (GY1 - GY0)); }
  nearestDino(maxDist = 250) {
    let best = null, bd = maxDist;
    for (const d of this.dinos) { const dd = this.dinoDist(d); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }

  _beep(freq, dur = 0.14, delay = 0) {
    if (this.muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this._audio) this._audio = new AC();
      const ac = this._audio;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.type = 'square'; osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(ac.destination); osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (_) { /* noop */ }
  }
  setMuted(m) { this.muted = !!m; }
  setPaused(p) { this.paused = !!p; }

  // ---------- 박스 계산 (design 좌표) ----------
  dinoDrawMetrics(d) {
    const s = persp(d.y);
    const opqH = d.def.opq * s;
    const drawH = opqH / d.def.boxO;
    const img = this.images[d.def.key];
    const asp = img ? img.naturalWidth / img.naturalHeight : 0.9;
    const drawW = drawH * asp;
    const cx = d.x * DW;
    const sy = screenYOf(d.y);
    const fly = d.def.fly ? d.def.fly * s : 0;
    return { cx, sy, s, opqH, drawH, drawW, asp, fly, bottomImgY: sy + d.def.boxB * drawH, topOpaqueY: sy - fly - opqH };
  }
  dinoBox(d) {
    const m = this.dinoDrawMetrics(d);
    return { x0: m.cx - m.drawW * 0.44, x1: m.cx + m.drawW * 0.44, y0: m.sy - m.fly - m.opqH, y1: m.sy + 4 };
  }
  carDrawMetrics() {
    const c = this.car;
    const s = persp(c.y);
    const opqH = CAR_SPR.opq * s;
    const drawH = opqH / CAR_SPR.boxO;
    const img = this.images[carDirKey(this.car.angle)] || this.images[CAR_SPR.key];
    const asp = img ? img.naturalWidth / img.naturalHeight : 1.42;
    const drawW = drawH * asp;
    const cx = c.x * DW;
    const sy = screenYOf(c.y);
    return { cx, sy, s, opqH, drawH, drawW, asp, bottomImgY: sy + CAR_SPR.boxB * drawH, topOpaqueY: sy - opqH };
  }
  carBox() {
    const m = this.carDrawMetrics();
    return { x0: m.cx - m.drawW * 0.46, x1: m.cx + m.drawW * 0.46, y0: m.sy - m.opqH, y1: m.sy + 4, w: m.drawW * 0.92 };
  }

  // ---------- 업데이트 ----------
  update(dt) {
    const t = this.time;
    // 공룡 배회 + 인사
    for (const d of this.dinos) {
      if (d.greetCooldown > 0) d.greetCooldown = Math.max(0, d.greetCooldown - dt);
      if (d.greetT > 0) {
        d.greetElapsed += dt; d.greetT = Math.max(0, d.greetT - dt); d.state = 'greet';
        const beats = [0.08, 0.7, 1.35, 1.95];
        while (d.hearts < beats.length && d.greetElapsed >= beats[d.hearts]) {
          this._spawnHeart(d, beats[d.hearts]); d.hearts++;
        }
        if (d.greetT <= 0) { d.state = 'idle'; d.greetCooldown = 3.2; }
      } else {
        d.state = 'idle';
        // 천천히 두리번거리며 살짝 배회 (숨쉬기·흔들림은 render 에서)
        const ti = t * 0.34 + d.phase;
        d.x = clamp(d.hx + Math.sin(ti) * 0.03, 0.06, 0.94);
        d.y = clamp(d.hy + Math.sin(ti * 0.77 + 1.1) * 0.018, 0.46, 0.9);
        // 옆모습 스프라이트(스테고·파라·티라노·안킬로·벨로키)는 천천히 이쪽저쪽 두리번
        const sideView = d.kind === 'stego' || d.kind === 'para' || d.kind === 'trex' || d.kind === 'ankylo' || d.kind === 'raptor';
        d.flip = sideView && Math.sin(t * 0.21 + d.phase * 2.1) < -0.55 ? !d.baseFlip : d.baseFlip;
      }
      // 공룡끼리 겹치면 아주 조금 밀어냄 (자연스러운 간격)
    }
    for (let i = 0; i < this.dinos.length; i++) for (let j = i + 1; j < this.dinos.length; j++) {
      const a = this.dinos[i], b = this.dinos[j];
      const dx = (b.x - a.x) * DW;
      const near = Math.abs(dx) < 190 && Math.abs((b.y - a.y) * (GY1 - GY0)) < 70;
      if (near) { const push = (dx >= 0 ? 1 : -1) * 0.0008; a.x = clamp(a.x - push, 0.05, 0.95); b.x = clamp(b.x + push, 0.05, 0.95); }
    }
    // v6.4: 차량 방향 부드럽게 회전 (8방향 스프라이트 전환 · 최단 각도)
    {
      let da = this.car.targetAngle - this.car.angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      this.car.angle += da * Math.min(1, dt * 7);
    }
    // 차량 이동
    if (this.path) {
      const remaining = this.pathTotal - this.pathS;
      const v = 430 * clamp(0.16 + remaining / 170, 0.16, 1.0);
      this.car.speed = v;
      this.pathS += v * dt;
      if (this.pathS >= this.pathTotal) {
        const end = this.path[this.path.length - 1];
        this.car.x = end.x; this.car.y = end.y; this.car.speed = 0;
        this.cancelPath(); this.arriveCount++;
        if (this.ring) this.ring.after = 0;
        this.onEvent('arrive', { x: end.x, y: end.y, arrives: this.arriveCount });
      } else {
        const p = this._pointAt(this.pathS);
        if (p) {
          this.car.x = p.x; this.car.y = p.y;
          if (Math.abs(p.dx) > 0.0004 || Math.abs(p.dy) > 0.0004) {
            // 화면 좌표계(가로=dx·DW, 세로=dy·(GY1-GY0)) 기준 이동 각도 → 8방향 스프라이트
            this.car.targetAngle = Math.atan2(p.dy * (GY1 - GY0), p.dx * DW);
            if (Math.abs(p.dx) > 0.0015) this.car.dir = p.dx >= 0 ? 1 : -1;
          }
        }
      }
    } else { this.car.speed = 0; }
    // 링 페이드
    if (this.ring) {
      if (!this.path) {
        this.ring.after += dt;
        if (this.ring.after > 1.5) this.ring = null;
      }
    }
    // 파티클
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i]; h.life += dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 24 * dt;
      if (h.life >= h.maxLife) this.hearts.splice(i, 1);
    }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i]; s.life += dt; if (s.life >= s.maxLife) this.sparkles.splice(i, 1);
    }
    // 구역 페이드 (화면 덮기)
    if (this._fadeTarget) {
      this.zoneFade = Math.min(1, this.zoneFade + dt * 5.5);
      if (this.zoneFade >= 1) {
        const target = this._fadeTarget; this._fadeTarget = null;
        this.setZone(target);
      }
    } else if (this.zoneFade > 0) {
      this.zoneFade = Math.max(0, this.zoneFade - dt * 4.2);
    }
  }
  fadeToZone(id) {
    if (!V6_ZONES.some((z) => z.id === id) || id === this.zone.id) return;
    this._fadeTarget = id;
  }
  _spawnHeart(d, k) {
    const m = this.dinoDrawMetrics(d);
    const s = m.s;
    this.hearts.push({ x: m.cx + (Math.random() - 0.5) * 60 * s, y: m.sy - m.fly - m.opqH * (0.82 + Math.random() * 0.2), vx: (Math.random() - 0.5) * 26, vy: -58 - Math.random() * 40, life: 0, maxLife: 1.25 + Math.random() * 0.3, size: (22 + Math.random() * 14) * s, color: k % 2 ? '#ff8fb4' : '#ffb3d1' });
  }
  sparkBurst(x, y, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5;
      this.sparkles.push({ x, y, vx: Math.cos(a) * (60 + Math.random() * 90), vy: Math.sin(a) * (40 + Math.random() * 70) - 30, life: 0, maxLife: 0.7 + Math.random() * 0.4, size: 8 + Math.random() * 10, color: i % 2 ? '#ffe066' : '#fff2a8' });
    }
  }

  // ---------- 렌더 ----------
  render() {
    const ctx = this.ctx, dpr = this.dpr, w = this.cssW, h = this.cssH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#bfe3c0';
    ctx.fillRect(0, 0, w, h);
    // 배경: 뷰포트 전체를 덮도록 cover
    const bg = this.bgs[this.zone.id];
    if (bg) {
      const br = bg.naturalWidth / bg.naturalHeight, vr = w / h;
      let dw, dh;
      if (vr > br) { dw = w; dh = w / br; } else { dh = h; dw = h * br; }
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    // 디자인 좌표계(1280×720)로 전환
    ctx.save();
    ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * this.ox, dpr * this.oy);
    ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();
    this._drawGroundFx(ctx);
    // 캐릭터 Y-정렬 (발밑 화면 y)
    const items = [];
    for (const d of this.dinos) items.push({ y: screenYOf(d.y), kind: 'dino', ref: d });
    items.push({ y: screenYOf(this.car.y), kind: 'car', ref: this.car });
    items.sort((a, b) => a.y - b.y);
    // 그림자
    for (const it of items) {
      if (it.kind === 'dino') {
        const m = this.dinoDrawMetrics(it.ref);
        ctx.save(); ctx.fillStyle = 'rgba(20,40,25,0.22)';
        ctx.beginPath(); ctx.ellipse(m.cx, m.sy + 2, m.drawW * 0.36, Math.max(8, m.opqH * 0.075), 0, 0, TAU); ctx.fill(); ctx.restore();
      } else {
        const m = this.carDrawMetrics();
        ctx.save(); ctx.fillStyle = 'rgba(20,40,25,0.24)';
        ctx.beginPath(); ctx.ellipse(m.cx, m.sy + 2, m.drawW * 0.42, Math.max(6, m.opqH * 0.09), 0, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    for (const it of items) { if (it.kind === 'dino') this._drawDino(ctx, it.ref); else this._drawCar(ctx); }
    // 말풍선 (캐릭터 위)
    for (const d of this.dinos) if (d.greetT > 0) this._drawBubble(ctx, d);
    // 파티클 (하트·반짝)
    for (const hp of this.hearts) {
      const k = hp.life / hp.maxLife;
      ctx.save(); ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      this._heart(ctx, hp.x, hp.y, hp.size, hp.color); ctx.restore();
    }
    for (const sp of this.sparkles) {
      const k = sp.life / sp.maxLife;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(sp.x + sp.vx * sp.life, sp.y + sp.vy * sp.life); ctx.rotate(sp.life * 3);
      this._star(ctx, 0, 0, sp.size * (1 - k * 0.4), sp.color); ctx.restore();
    }
    // 구역 전환 페이드 (따뜻한 크림색)
    if (this.zoneFade > 0.001) {
      ctx.save(); ctx.globalAlpha = clamp(this.zoneFade, 0, 1); ctx.fillStyle = '#fff6e2'; ctx.fillRect(0, 0, DW, DH); ctx.restore();
    }
    ctx.restore();
  }

  _drawGroundFx(ctx) {
    const t = this.time;
    // 이동 점선 경로 (부드러운 곡선 · 흰 테두리 + 노란 점선 흐름)
    if (this.path && this.path.length > 1) {
      const pts = this.path.map((p) => ({ x: p.x * DW, y: screenYOf(p.y) }));
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 15; ctx.setLineDash([]); ctx.stroke();
      ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = 8; ctx.setLineDash([20, 15]); ctx.lineDashOffset = -t * 62; ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }
    if (this.ring) {
      const rx = this.ring.x * DW, ry = screenYOf(this.ring.y), s = persp(this.ring.y);
      const fade = !this.path ? Math.max(0, 1 - Math.max(0, this.ring.after - 0.5) / 1.0) : 1;
      if (fade > 0) {
        ctx.save(); ctx.globalAlpha = fade;
        const pulse = 1 + 0.08 * Math.sin(t * 6);
        ctx.beginPath(); ctx.ellipse(rx, ry, 44 * s * pulse, 22 * s * pulse, 0, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(rx, ry, 27 * s * pulse, 13.5 * s * pulse, 0, 0, TAU);
        ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23c'; ctx.setLineDash([10, 8]); ctx.lineDashOffset = t * 42; ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  _drawSpriteTrim(ctx, img, cx, bottomOpaqueY, drawH, drawW, boxB, o) {
    // 불투명 아래 끝(bottomOpaqueY)을 기준으로 그림 (스프라이트 속 투명 아래 여백 boxB 보정)
    const bottomImgY = bottomOpaqueY + boxB * drawH;
    ctx.save();
    ctx.translate(cx, bottomImgY - (o.extraY || 0));
    if (o.rot) ctx.rotate(o.rot);
    if (o.skewX) ctx.transform(1, 0, o.skewX, 1, 0, 0);
    ctx.scale((o.flip ? -1 : 1) * (o.scaleX || 1), o.scaleY || 1);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  _drawDino(ctx, d) {
    const img = this.images[d.def.key];
    if (!img) return;
    const m = this.dinoDrawMetrics(d);
    const t = this.time + d.phase;
    const greet = d.greetT > 0;
    const ge = d.greetElapsed;
    // 숨쉬기 + 꼬리/머리 미세 흔들림 + 배회 통통
    const breath = Math.sin(t * 1.9) * 0.032;
    let scaleY = 1 + breath, scaleX = 1 - breath * 0.7;
    let extraY = d.def.fly ? Math.sin(t * 1.9) * 7 * m.s + d.def.fly * m.s : 0;
    let rot = 0, skewX = Math.sin(t * 1.35) * 0.028 + Math.sin(t * 3.1 + 0.7) * 0.008;
    const wandering = d.state === 'idle';
    if (wandering) {
      const step = Math.abs(Math.sin(t * 2.6));
      const hop = Math.pow(Math.max(0, Math.sin(t * 0.9 + d.phase)), 6);
      extraY += (step * 7 + hop * 13) * m.s;
      rot += Math.sin(t * 2.6) * 0.04;
      skewX += Math.sin(t * 2.6 + 0.5) * 0.022;
    }
    if (greet) {
      const k = Math.max(0, 1 - ge / 2.4);
      const hop = Math.abs(Math.sin(ge * Math.PI * 4.0)) * 16 * k;
      extraY += hop * m.s;
      rot += Math.sin(ge * 8.0) * 0.05 * k;
      scaleY *= 1 + 0.05 * k * Math.abs(Math.sin(ge * 9));
      scaleX *= 1 - 0.03 * k * Math.abs(Math.sin(ge * 9));
      // 인사 중 살짝 밝아지는 빛무리
      ctx.save();
      const gx = m.cx, gy = m.topOpaqueY + m.opqH * 0.45, gr = m.opqH * 0.72;
      const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, gr);
      g.addColorStop(0, 'rgba(255,244,200,0.26)'); g.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill(); ctx.restore();
    }
    this._drawSpriteTrim(ctx, img, m.cx, m.sy - m.fly * m.s, m.drawH, m.drawW, d.def.boxB, {
      flip: d.flip, rot, extraY, scaleX, scaleY, skewX,
    });
    d.boxDrawn = m;
  }

  _drawCar(ctx) {
    const img = this.images[carDirKey(this.car.angle)] || this.images[CAR_SPR.key];
    if (!img) return;
    const m = this.carDrawMetrics();
    const c = this.car;
    const moving = !!this.path;
    const bob = moving ? Math.abs(Math.sin(this.time * 12)) * 3 * m.s : Math.sin(this.time * 2.2) * 0.8;
    const tilt = moving ? Math.sin(this.time * 10) * 0.02 : 0;
    this._drawSpriteTrim(ctx, img, m.cx, m.sy, m.drawH, m.drawW, CAR_SPR.boxB, {
      flip: false, rot: tilt, extraY: bob, scaleX: 1, scaleY: 1 + (moving ? Math.min(0.05, c.speed / 12000) : 0),
    });
  }

  _drawBubble(ctx, d) {
    const m = this.dinoDrawMetrics(d);
    const text = d.def.shout;
    const size = Math.round(22 * (0.85 + 0.15 * m.s));
    ctx.save();
    ctx.font = `900 ${size}px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    const tw = ctx.measureText(text).width + 30;
    const bh = size + 20;
    const bx = clamp(m.cx - tw / 2, 12, DW - tw - 12);
    const by = Math.max(8, m.topOpaqueY - bh - 16 + Math.sin(this.time * 6) * 2);
    this._rr(ctx, bx, by, tw, bh, 18, '#fffdf6', d.def.tint || '#ffd0a0', 3.5);
    ctx.beginPath(); ctx.moveTo(m.cx - 9, by + bh - 1); ctx.lineTo(m.cx + 9, by + bh - 1); ctx.lineTo(m.cx, by + bh + 12); ctx.closePath();
    ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.fillStyle = '#4a2f18'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + tw / 2, by + bh / 2 + 1);
    ctx.restore();
    d.bubbleDrawn = true;
  }

  _rr(ctx, x, y, w, h, r, fill, stroke, lw = 3) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  _heart(ctx, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 30, s / 30);
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-22, -6, -12, -22, 0, -9); ctx.bezierCurveTo(12, -22, 22, -6, 0, 10); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }
  _star(ctx, x, y, r, color = '#ffd23c') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }

  // ---------- 상태(테스트/디버그) ----------
  getState() {
    const cm = this.carDrawMetrics();
    return {
      assetsReady: this.assetsReady,
      frame: this.frame,
      time: +this.time.toFixed(2),
      zoneId: this.zone.id, zoneName: this.zone.name, zoneEmoji: this.zone.emoji, zoneIndex: this.zoneIdx,
      zoneGame: this.zone.game,
      zones: V6_ZONES.map((z) => ({ id: z.id, name: z.name, emoji: z.emoji, bg: z.bg, bgLoaded: !!this.bgs[z.id], game: z.game })),
      visited: [...this.visited],
      fade: +this.zoneFade.toFixed(2),
      car: {
        x: +this.car.x.toFixed(4), y: +this.car.y.toFixed(4), dir: this.car.dir, speed: +this.car.speed.toFixed(1),
        angle: +this.car.angle.toFixed(3), targetAngle: +this.car.targetAngle.toFixed(3), dirKey: carDirKey(this.car.angle),
        screenX: +cm.cx.toFixed(1), screenY: +cm.sy.toFixed(1), opaqueH: +cm.opqH.toFixed(1), drawH: +cm.drawH.toFixed(1),
        opaquePct: +(cm.opqH / DH * 100).toFixed(2), persp: +cm.s.toFixed(3),
        box: { x0: +((cm.cx - cm.drawW * 0.46)).toFixed(1), x1: +((cm.cx + cm.drawW * 0.46)).toFixed(1), y0: +(cm.sy - cm.opqH).toFixed(1), y1: +(cm.sy + 4).toFixed(1) },
      },
      dinos: this.dinos.map((d) => {
        const m = this.dinoDrawMetrics(d);
        return {
          id: d.kind, state: d.state, x: +d.x.toFixed(4), y: +d.y.toFixed(4), flip: d.flip,
          greetT: +d.greetT.toFixed(2), greetCount: d.greetCount, shout: d.def.shout, bubbleDrawn: !!d.bubbleDrawn,
          screenX: +m.cx.toFixed(1), screenY: +m.sy.toFixed(1), opaqueH: +m.opqH.toFixed(1), drawH: +m.drawH.toFixed(1),
          opaquePct: +(m.opqH / DH * 100).toFixed(2), persp: +m.s.toFixed(3),
          box: { x0: +(m.cx - m.drawW * 0.44).toFixed(1), x1: +(m.cx + m.drawW * 0.44).toFixed(1), y0: +(m.sy - m.fly - m.opqH).toFixed(1), y1: +(m.sy + 4).toFixed(1) },
        };
      }),
      auto: {
        mode: true, moving: !!this.path, taps: this.tapCount, arrives: this.arriveCount, stops: this.stopCount,
        dest: this.path ? { x: this.path[this.path.length - 1].x, y: this.path[this.path.length - 1].y } : null,
        ring: this.ring ? { x: +this.ring.x.toFixed(4), y: +this.ring.y.toFixed(4), after: +this.ring.after.toFixed(2) } : null,
        pathLen: this.path ? this.path.length : 0,
      },
      path: this.path ? this.path.map((p) => [+p.x.toFixed(3), +p.y.toFixed(3)]) : null,
      hornCount: this.hornCount, muted: this.muted, paused: this.paused,
    };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    try { if (this._audio && this._audio.close) this._audio.close(); } catch (_) { /* noop */ }
  }
}
