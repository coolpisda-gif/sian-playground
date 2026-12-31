// GAME 03 v7.0 — 동화풍 일러스트 렌더링 계층 (2D 캔버스 오버레이)
//   · 기존 RacerEngine(입력·충돌·자이로·터치·코스 진행·별·부스트·점프)은 그대로 두고,
//     화면에 그려지는 부분만 동화풍 파노라마 + 2.5D 도로 + 9방향 차량 스프라이트로 바꿉니다.
//   · 파노라마: 코스별 1600×900 일러스트를 좌우 미러 타일(이음매 0%)로 스크롤.
//   · 도로: track.js 의 roadCenter(s) 곡선을 원근 투영해 이음매 없이 이어지는 2.5D 띠 + 연석/점선/길가 나무·표지판.
//   · 차량: assets/v7_racer/car_<car>_<pose>.webp 5포즈(후면 1 + 조향 4단계) → 반대쪽 4단계는 좌우 반전 = 9방향.
//           조향값에 따라 9단계 선택(히스테리시스 + 짧은 기울기 보간)으로 깜빡임 없음.
import { LENGTH, HALF_WIDTH, MAX_LAT, STAR_COUNT, roadCenter } from './track.js';
import { THEMES } from './data.js';

export const ILL_DW = 1280;
export const ILL_DH = 720;
export const ILL_HORIZON = 268;
const F = 620;
const CAM_H = 4.6;
const CAR_D = 6.0;
const CAR_OPQ_H = 222;          // 차 불투명 높이(설계 px) — 화면 높이의 약 31%
const CAR_BOX_O = 0.90;         // 스프라이트 규격 (prep_v7_assets.py 와 일치)
const CAR_BOX_B = 0.05;

export const DIR_POSES = ['l4', 'l3', 'l2', 'l1', 'rear', 'l1', 'l2', 'l3', 'l4'];
// v7.0.4: 원본 car_<차>_l1~l4 스프라이트는 차 앞머리가 왼쪽을 향한다(6차종 공통 확인).
//         → 왼쪽 4단계(0..3)는 원본 그대로, 오른쪽 4단계(5..8)만 좌우 반전.
export const DIR_MIRROR = [false, false, false, false, false, true, true, true, true];
export const DIR_LABELS = ['완전좌', '크게좌', '중간좌', '살짝좌', '후면(직진)', '살짝우', '중간우', '크게우', '완전우'];
export const RACER_CARS = ['sport', 'police', 'fire', 'bulldozer', 'bus', 'dino'];
export const RACER_POSES = ['rear', 'l1', 'l2', 'l3', 'l4'];
export const RACER_PANOS = ['park', 'beach', 'dino', 'city', 'snow', 'rainbow'];

// 조향 |steer| → 좌/우 4단계 경계(올라갈 때 기준). 내려갈 때는 0.05 낮은 값에서 내려감(히스테리시스).
const LEVEL_UP = [0.14, 0.42, 0.68, 0.90];
const HYST = 0.05;

// 조향값(-1..1)과 이전 방향 인덱스(0..8) → 새 방향 인덱스(0..8). 순수 함수(테스트용).
export function steerDirIndex(steer, prevIdx = 4) {
  const s = Math.max(-1, Math.min(1, Number(steer) || 0));
  const a = Math.abs(s);
  const prevSign = prevIdx === 4 ? 0 : (prevIdx < 4 ? -1 : 1);
  const prevLevel = prevIdx === 4 ? 0 : Math.abs(prevIdx - 4);
  if (a < 0.06) return 4;
  let sign = prevSign === 0 ? Math.sign(s) : prevSign;
  if (prevSign !== 0 && s * prevSign < -0.06) sign = -prevSign;
  const same = sign === prevSign;
  let lv = same ? prevLevel : 0;
  // 올라꼈 때: 경계 + 히스테리시스 / 내려꼈 때: 경계 - 히스테리시스
  while (lv < 4 && a > LEVEL_UP[lv] + (same && lv >= prevLevel ? HYST : 0)) lv++;
  while (lv > 0 && a < LEVEL_UP[lv - 1] - (same && lv <= prevLevel ? HYST : 0)) lv--;
  if (lv === 0) return 4;
  return sign < 0 ? 4 - lv : 4 + lv;
}

const COURSE_PAL = {
  park: { leaf: ['#4fae45', '#6fc95c', '#8ee072'], leafHi: '#b8f0a0', trunk: '#9b6a3a', hill: '#8fd08a', hill2: '#6fbf6f' },
  beach: { leaf: ['#2fa57a', '#52c491', '#7bdcaa'], leafHi: '#b2f2d0', trunk: '#b98a55', hill: '#ffe7ae', hill2: '#f4d28c', palm: true },
  dino: { leaf: ['#4a9f45', '#66bd55', '#85d46c'], leafHi: '#b6ec9a', trunk: '#8a5a3a', hill: '#7cc06a', hill2: '#5da35a' },
  city: { leaf: ['#ff9bc0', '#ffc0d8', '#ffd9e8'], leafHi: '#fff0f6', trunk: '#8f8aa8', hill: '#c9c3dd', hill2: '#b3a9d1' },
  snow: { leaf: ['#e8f4ff', '#ffffff', '#cfe6ff'], leafHi: '#ffffff', trunk: '#a9b4c8', hill: '#eef7ff', hill2: '#cfe3ff' },
  rainbow: { leaf: ['#ff9bd0', '#ffc2e4', '#ffe0f2'], leafHi: '#fff4fb', trunk: '#c98fbf', hill: '#ffd0e8', hill2: '#ffb8dc' },
};

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
function hex(c) { return '#' + (Number(c) >>> 0).toString(16).padStart(6, '0'); }
function shade(c, k) {
  const n = Number(c) >>> 0;
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

export class RacerIllust {
  constructor(canvas, engine, { carId, courseId }) {
    this.canvas = canvas;
    this.engine = engine;
    this.carId = RACER_CARS.includes(carId) ? carId : 'sport';
    this.courseId = RACER_PANOS.includes(courseId) ? courseId : 'park';
    this.ctx = canvas.getContext('2d');
    this.images = {};
    this.pano = null;
    this.sprites = {};
    this.ready = false;
    this.disposed = false;
    this.frame = 0;
    this.time = 0;
    this.lastTs = 0;
    this.dpr = 1; this.cssW = ILL_DW; this.cssH = ILL_DH; this.scale = 1; this.ox = 0; this.oy = 0;
    this.dirIndex = 4;      // 0..8 (기본 후면)
    this.targetIndex = 4;
    this.dispLevel = 0;     // 0..4 연속 레벨(짧은 기울기 보간)
    this.dispSign = 0;
    this.steerShown = 0;
    this.theme = THEMES[this.courseId] || THEMES.park;
    this.pal = COURSE_PAL[this.courseId] || COURSE_PAL.park;
    this.roadside = this._makeRoadside();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    this.resize();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _makeRoadside() {
    const r = rng(7919 + RACER_PANOS.indexOf(this.courseId) * 131);
    const out = [];
    for (let s = 8; s < LENGTH - 4; s += 11 + Math.floor(r() * 6)) {
      const side = r() < 0.5 ? -1 : 1;
      const kind = r() < 0.6 ? 'tree' : (r() < 0.45 ? 'bush' : 'sign');
      out.push({ s, side, off: 9.2 + r() * 4.6, kind, h: 0.85 + r() * 0.45, seed: Math.floor(r() * 1e6), colorI: Math.floor(r() * 3) });
      if (r() < 0.45) out.push({ s: s + 5.5, side: -side, off: 8.6 + r() * 3.4, kind: r() < 0.5 ? 'bush' : 'tree', h: 0.7 + r() * 0.4, seed: Math.floor(r() * 1e6), colorI: Math.floor(r() * 3) });
    }
    return out;
  }

  async load() {
    const jobs = [loadImg(`./assets/v7_racer/pano_${this.courseId}.webp`).then((im) => { this.pano = im; })];
    for (const p of RACER_POSES) jobs.push(loadImg(`./assets/v7_racer/car_${this.carId}_${p}.webp`).then((im) => { if (im) this.sprites[p] = im; }));
    await Promise.all(jobs);
    this.ready = !!this.pano && RACER_POSES.every((p) => !!this.sprites[p]);
    return this.ready;
  }

  resize() {
    if (this.disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    let w = parent ? parent.clientWidth : window.innerWidth;
    let h = parent ? parent.clientHeight : window.innerHeight;
    if (!w || !h) { w = window.innerWidth || ILL_DW; h = window.innerHeight || ILL_DH; }
    this.cssW = w; this.cssH = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    // 뷰포트를 꽉 채우는 cover 스케일(16:10 태블릿에서 위아래 여백 없음 · 좌우는 살짝 잘림)
    this.scale = Math.max(w / ILL_DW, h / ILL_DH);
    this.ox = (w - ILL_DW * this.scale) / 2;
    this.oy = (h - ILL_DH * this.scale) / 2;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
  }

  _loop(ts) {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._loop);
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;
    this.frame++;
    try { this.draw(dt); } catch (err) { if (!this._errLogged) { this._errLogged = true; console.warn('[racer.illust] draw error', err); } }
  }

  // ----- 방향(9단계) 선택: 히스테리시스 + 짧은 기울기 보간 -----
  updateDir(dt) {
    const e = this.engine;
    const steer = e && e.state === 'running' ? Math.max(-1, Math.min(1, e.steerSmooth || 0)) : 0;
    const idx = steerDirIndex(steer, this.dirIndex);
    this.targetIndex = idx;
    this.dirIndex = idx;
    const sign = idx === 4 ? 0 : (idx < 4 ? -1 : 1);
    const level = Math.abs(idx - 4);
    // 표시 레벨은 목표를 향해 짧게(약 70ms) 부드럽게 이동 → 스프라이트 교차 페이드
    const k = 1 - Math.exp(-dt * 14);
    if (sign !== 0 && this.dispSign === 0) this.dispSign = sign;
    else if (sign !== 0) this.dispSign = sign;
    else if (Math.abs(this.dispLevel) < 0.02) this.dispSign = 0;
    const curSigned = this.dispLevel * (this.dispSign || sign || 1);
    const targetSigned = level * sign;
    let next = curSigned + (targetSigned - curSigned) * k;
    // v7.0.3: 목표 레벨에 거의 닿으면 정확히 스냅 — 지수 감쇠로 3.96~3.99 에 머물며 두 포즈가 겹쳐 보이던
    //         ‘배 밑 잔상 바퀴’ 제거(교차 페이드는 짧게 유지)
    if (Math.abs(targetSigned - next) < 0.06) next = targetSigned;
    if (Math.abs(next) < 0.02 && level === 0) next = 0;
    this.dispLevel = Math.abs(next);
    if (Math.abs(next) >= 0.02) this.dispSign = Math.sign(next); else this.dispSign = 0;
    this.steerShown += (steer - this.steerShown) * Math.min(1, dt * 12);
  }

  _proj(wx, d, camX) {
    const k = F / Math.max(0.8, d);
    return { x: ILL_DW / 2 + (wx - camX) * k, y: ILL_HORIZON + CAM_H * k, k };
  }

  draw(dt = 0.016) {
    const ctx = this.ctx, e = this.engine;
    const dpr = this.dpr, w = this.cssW, h = this.cssH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#bfe3c8';
    ctx.fillRect(0, 0, w, h);
    if (!e || e.disposed) return;
    this.updateDir(dt);
    const s = Math.max(0, e.s || 0);
    const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, e.lateral || 0));
    const speed = e.speed || 0;
    const boost = (e.boostTime || 0) > 0;
    const state = e.state || 'ready';
    const camX = roadCenter(s) + lat * 0.55 + (state === 'ready' ? 0 : Math.sin(this.time * 0.7) * 0.15);
    const th = this.theme, pal = this.pal;

    ctx.save();
    ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * this.ox, dpr * this.oy);
    ctx.beginPath(); ctx.rect(0, 0, ILL_DW, ILL_DH); ctx.clip();

    // ---------- 1) 하늘 + 동화풍 파노라마 (좌우 미러 타일 · 이음매 0%) ----------
    const skyG = ctx.createLinearGradient(0, 0, 0, ILL_HORIZON + 60);
    skyG.addColorStop(0, hex(th.skyTop)); skyG.addColorStop(1, hex(th.skyBottom));
    ctx.fillStyle = skyG; ctx.fillRect(0, 0, ILL_DW, ILL_HORIZON + 90);
    if (this.pano) {
      const PH = 356, PW = PH * (this.pano.naturalWidth / this.pano.naturalHeight);
      const off = (((s * 2.6 + roadCenter(s) * 18 + (e.readyT || 0) * 0.6) % (2 * PW)) + 2 * PW) % (2 * PW);
      const py = ILL_HORIZON + 36 - PH;
      for (let n = -1; n < Math.ceil(ILL_DW / PW) + 2; n++) {
        const x0 = n * PW - off;
        if (n % 2 === 0) ctx.drawImage(this.pano, x0, py, PW, PH);
        else { ctx.save(); ctx.translate(x0 + PW, py); ctx.scale(-1, 1); ctx.drawImage(this.pano, 0, 0, PW, PH); ctx.restore(); }
      }
      // 파노라마 아래를 지면 색으로 부드럽게 덮어 원근 지평선 연결
      const fade = ctx.createLinearGradient(0, ILL_HORIZON - 46, 0, ILL_HORIZON + 46);
      fade.addColorStop(0, 'rgba(255,255,255,0)');
      fade.addColorStop(1, 'rgba(' + this._rgb(th.ground, 1) + ')');
      ctx.fillStyle = fade; ctx.fillRect(0, ILL_HORIZON - 46, ILL_DW, 96);
    }

    // ---------- 2) 지면 ----------
    const gg = ctx.createLinearGradient(0, ILL_HORIZON, 0, ILL_DH);
    gg.addColorStop(0, shade(th.ground, 0.18)); gg.addColorStop(0.35, hex(th.ground)); gg.addColorStop(1, shade(th.ground, -0.18));
    ctx.fillStyle = gg; ctx.fillRect(0, ILL_HORIZON, ILL_DW, ILL_DH - ILL_HORIZON);
    // 먼 언덕 두 겹 (파노라마가 없어도 동화풍 원경)
    this._hills(ctx, pal.hill, ILL_HORIZON - 6, 46, 0.6, camX * 0.4);
    this._hills(ctx, pal.hill2, ILL_HORIZON + 14, 34, 1.7, camX * 0.8);

    // ---------- 3) 2.5D 도로 (원근 띠 · 이음매 없음) ----------
    this._road(ctx, s, camX, th, boost);

    // ---------- 4) 길가 나무·표지판 (멀리 → 가까이) ----------
    this._roadsideDraw(ctx, s, camX, pal, th, state);

    // ---------- 5) 별 · 부스트 패드 · 점프대 · 결승선 ----------
    this._items(ctx, e, s, camX, th, state);

    // ---------- 6) 차량 9방향 스프라이트 (교차 페이드 + 점프 + 그림자) ----------
    this._car(ctx, e, s, lat, camX, state, boost, speed);

    // ---------- 7) 부스트 속도선 / 비네트 ----------
    if (boost) this._speedLines(ctx, speed);
    const vg = ctx.createRadialGradient(ILL_DW / 2, ILL_DH * 0.52, ILL_DH * 0.42, ILL_DW / 2, ILL_DH * 0.52, ILL_DH * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(30,20,50,0.16)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, ILL_DW, ILL_DH);

    ctx.restore();
  }

  _rgb(c, a = 1) { const n = Number(c) >>> 0; return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}${a < 1 ? ',' + a : ''}`; }

  _hills(ctx, color, baseY, amp, phase, scroll) {
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(0, baseY + amp);
    for (let x = 0; x <= ILL_DW; x += 40) {
      const u = (x + scroll * 12) * 0.004 * phase + phase;
      const y = baseY - Math.abs(Math.sin(u)) * amp - Math.sin(u * 2.3) * amp * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(ILL_DW, baseY + amp + 30); ctx.lineTo(0, baseY + amp + 30); ctx.closePath(); ctx.fill(); ctx.restore();
  }

  _road(ctx, s, camX, th, boost) {
    const dists = [5.6, 6.8, 8.4, 10.6, 13.6, 17.6, 23, 30, 40, 54, 74, 102];
    const rings = dists.map((d) => {
      const sd = s + d;
      const c = roadCenter(sd);
      const k = F / d;
      const y = ILL_HORIZON + CAM_H * k;
      return { d, sd, c, k, y, lx: ILL_DW / 2 + (c - HALF_WIDTH - camX) * k, rx: ILL_DW / 2 + (c + HALF_WIDTH - camX) * k, cx: ILL_DW / 2 + (c - camX) * k };
    });
    const roadBase = Number(th.road) >>> 0;
    // 도로 면 (먼 → 가까운 순으로 겹쳐 그림)
    for (let i = rings.length - 1; i >= 1; i--) {
      const a = rings[i], b = rings[i - 1];
      const band = Math.floor((a.sd) / 7) % 2;
      ctx.beginPath();
      ctx.moveTo(a.lx, a.y); ctx.lineTo(a.rx, a.y); ctx.lineTo(b.rx, b.y); ctx.lineTo(b.lx, b.y); ctx.closePath();
      ctx.fillStyle = shade(roadBase, band ? 0.018 : -0.012 + (boost ? 0.03 : 0));
      ctx.fill();
    }
    // 연석 (빨강/흰 또는 테마 색) — 구간마다 번갈아
    const curbW = 0.75;
    for (let i = rings.length - 1; i >= 1; i--) {
      const a = rings[i], b = rings[i - 1];
      const idx = Math.floor(a.sd / 4.5) % 2;
      const col = idx ? hex(th.curbB) : hex(th.curbA);
      for (const side of [-1, 1]) {
        const aIn = side < 0 ? a.lx : a.rx, bIn = side < 0 ? b.lx : b.rx;
        const aOut = ILL_DW / 2 + (a.c + side * (HALF_WIDTH + curbW) - camX) * a.k;
        const bOut = ILL_DW / 2 + (b.c + side * (HALF_WIDTH + curbW) - camX) * b.k;
        ctx.beginPath(); ctx.moveTo(aIn, a.y); ctx.lineTo(aOut, a.y); ctx.lineTo(bOut, b.y); ctx.lineTo(bIn, b.y); ctx.closePath();
        ctx.fillStyle = col; ctx.fill();
      }
    }
    // 가운데 점선
    const dashGap = 6, dashLen = 2.6;
    const first = Math.floor(s / dashGap) * dashGap;
    for (let sd = first + dashGap; sd < s + 90; sd += dashGap) {
      const d0 = sd - s, d1 = sd + dashLen - s;
      if (d0 < 5.8) continue;
      const k0 = F / d0, k1 = F / Math.max(0.8, d1);
      const y0 = ILL_HORIZON + CAM_H * k0, y1 = ILL_HORIZON + CAM_H * k1;
      const x0 = ILL_DW / 2 + (roadCenter(sd) - camX) * k0, x1 = ILL_DW / 2 + (roadCenter(sd + dashLen) - camX) * k1;
      const w0 = 0.22 * k0, w1 = 0.22 * k1;
      ctx.beginPath(); ctx.moveTo(x0 - w0, y0); ctx.lineTo(x0 + w0, y0); ctx.lineTo(x1 + w1, y1); ctx.lineTo(x1 - w1, y1); ctx.closePath();
      ctx.fillStyle = hex(th.line); ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    }
    // 먼 쪽 안개 (도로가 지평선으로 사라지는 느낌)
    const fg = ctx.createLinearGradient(0, ILL_HORIZON - 4, 0, ILL_HORIZON + 90);
    fg.addColorStop(0, 'rgba(' + this._rgb(th.fog) + ',0.95)'); fg.addColorStop(1, 'rgba(' + this._rgb(th.fog) + ',0)');
    ctx.fillStyle = fg; ctx.fillRect(0, ILL_HORIZON - 4, ILL_DW, 96);
  }

  _roadsideDraw(ctx, s, camX, pal, th, state) {
    const list = [];
    for (const o of this.roadside) {
      const d = o.s - s;
      if (d < 5.4 || d > 88) continue;
      list.push({ o, d });
    }
    list.sort((a, b) => b.d - a.d);
    for (const { o, d } of list) {
      const wx = roadCenter(o.s) + o.side * o.off;
      const k = F / d;
      const x = ILL_DW / 2 + (wx - camX) * k;
      if (x < -160 || x > ILL_DW + 160) continue;
      const y = ILL_HORIZON + CAM_H * k;
      const hpx = k * (o.kind === 'sign' ? 1.25 : 2.5) * o.h;
      const a = Math.min(1, Math.max(0, (d - 5.4) / 6)) * Math.min(1, (88 - d) / 18);
      ctx.save(); ctx.globalAlpha = a;
      if (o.kind === 'sign') this._sign(ctx, x, y, hpx, o, th, pal);
      else if (o.kind === 'bush') this._bush(ctx, x, y, hpx, o, pal, th);
      else this._tree(ctx, x, y, hpx, o, pal, th);
      ctx.restore();
    }
  }

  _tree(ctx, x, y, h, o, pal, th) {
    const tr = h * 0.22, tw = Math.max(3, h * 0.075);
    // 그림자
    ctx.fillStyle = 'rgba(30,50,30,0.18)';
    ctx.beginPath(); ctx.ellipse(x, y, h * 0.26, h * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    if (pal.palm) {
      // 야자수: 기울어진 줄기 + 긴 잎 5장
      ctx.strokeStyle = pal.trunk; ctx.lineWidth = tw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + h * 0.08, y - h * 0.4, x + h * 0.02, y - h * 0.72); ctx.stroke();
      const ty = y - h * 0.72, tx = x + h * 0.02;
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI * 0.95 + i * (Math.PI * 0.95 / 4);
        ctx.strokeStyle = pal.leaf[i % 3]; ctx.lineWidth = Math.max(2.5, h * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(ang) * h * 0.3, ty + Math.sin(ang) * h * 0.22, tx + Math.cos(ang) * h * 0.5, ty + Math.sin(ang) * h * 0.4 + h * 0.1); ctx.stroke();
      }
      return;
    }
    // 줄기
    ctx.fillStyle = pal.trunk;
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - tr - h * 0.24, tw, tr + h * 0.2, tw * 0.4); ctx.fill();
    // 둥근 잎 3덩이
    const cy = y - h * 0.62, r = h * 0.3;
    const puffs = [[0, 0, 1.0], [-0.62, 0.2, 0.7], [0.62, 0.22, 0.72]];
    for (const [dx, dy, sc] of puffs) {
      ctx.fillStyle = pal.leaf[(o.colorI + (dx < 0 ? 1 : dx > 0 ? 2 : 0)) % 3];
      ctx.beginPath(); ctx.arc(x + dx * r, cy + dy * r, r * sc, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = pal.leafHi; ctx.globalAlpha *= 0.75;
    ctx.beginPath(); ctx.arc(x - r * 0.3, cy - r * 0.32, r * 0.42, 0, Math.PI * 2); ctx.fill();
  }

  _bush(ctx, x, y, h, o, pal, th) {
    const r = h * 0.2;
    ctx.fillStyle = 'rgba(30,50,30,0.16)';
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.leaf[o.colorI % 3];
    ctx.beginPath(); ctx.arc(x - r * 0.55, y - r * 0.42, r * 0.62, 0, Math.PI * 2); ctx.arc(x + r * 0.5, y - r * 0.4, r * 0.66, 0, Math.PI * 2); ctx.arc(x, y - r * 0.72, r * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.accent;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - r * 0.5 + i * r * 0.5, y - r * 0.75 + (i % 2) * r * 0.3, r * 0.13, 0, Math.PI * 2); ctx.fill(); }
  }

  _sign(ctx, x, y, h, o, th, pal) {
    const pw = Math.max(2.5, h * 0.09);
    ctx.fillStyle = pal.trunk;
    ctx.beginPath(); ctx.roundRect(x - pw / 2, y - h * 0.78, pw, h * 0.78, pw * 0.3); ctx.fill();
    const bw = h * 0.62, bh = h * 0.34, by = y - h * 0.98;
    ctx.fillStyle = hex(th.curbB);
    ctx.beginPath(); ctx.roundRect(x - bw / 2, by, bw, bh, bh * 0.3); ctx.fill();
    ctx.strokeStyle = hex(th.curbA); ctx.lineWidth = Math.max(1.5, h * 0.045); ctx.stroke();
    // 화살표 그림
    ctx.fillStyle = hex(th.curbA);
    const d = o.seed % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x - d * bw * 0.26, by + bh * 0.5); ctx.lineTo(x + d * bw * 0.05, by + bh * 0.24); ctx.lineTo(x + d * bw * 0.05, by + bh * 0.4);
    ctx.lineTo(x + d * bw * 0.28, by + bh * 0.4); ctx.lineTo(x + d * bw * 0.28, by + bh * 0.6); ctx.lineTo(x + d * bw * 0.05, by + bh * 0.6); ctx.lineTo(x + d * bw * 0.05, by + bh * 0.76); ctx.closePath(); ctx.fill();
  }

  _items(ctx, e, s, camX, th, state) {
    const world = e.world;
    if (!world) return;
    // 별
    for (const st of (world.stars || [])) {
      if (st.collected) continue;
      const d = st.s - s;
      if (d < 4.5 || d > 92) continue;
      const k = F / d;
      const x = ILL_DW / 2 + (roadCenter(st.s) + st.lateral - camX) * k;
      const y = ILL_HORIZON + (CAM_H - (st.baseY || 1.8)) * k + Math.sin(this.time * 3 + st.phase) * k * 0.12;
      const r = Math.max(8, k * 0.42);
      ctx.save();
      const gl = ctx.createRadialGradient(x, y, 1, x, y, r * 2.3);
      gl.addColorStop(0, 'rgba(255,236,120,0.55)'); gl.addColorStop(1, 'rgba(255,236,120,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.translate(x, y); ctx.rotate(Math.sin(this.time * 2 + st.phase) * 0.35);
      this._star(ctx, 0, 0, r, '#ffd23c', '#fff3b0');
      ctx.restore();
    }
    // 부스트 패드
    for (const pad of (world.pads || [])) {
      const d = pad.s - s;
      if (d < 5 || d > 80) continue;
      const k = F / d, y = ILL_HORIZON + CAM_H * k;
      const hw = 2.4 * k, hh = Math.max(3, 0.9 * k);
      const x = ILL_DW / 2 + (roadCenter(pad.s) - camX) * k;
      ctx.save(); ctx.globalAlpha = pad.used ? 0.35 : 0.95;
      ctx.fillStyle = '#35d0ff'; ctx.beginPath(); ctx.ellipse(x, y, hw, hh, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let i = -1; i <= 1; i++) {
        const yy = y - i * hh * 0.42 + ((this.time * 2.2) % 1) * hh * 0.2;
        ctx.beginPath(); ctx.moveTo(x - hw * 0.5, yy + hh * 0.26); ctx.lineTo(x, yy - hh * 0.22); ctx.lineTo(x + hw * 0.5, yy + hh * 0.26);
        ctx.lineWidth = Math.max(1.5, hh * 0.26); ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      ctx.restore();
    }
    // 점프대
    for (const ramp of (world.ramps || [])) {
      const d = ramp.s - s;
      if (d < 5 || d > 80) continue;
      const k = F / d, y = ILL_HORIZON + CAM_H * k;
      const hw = 2.5 * k, hh = Math.max(4, 1.18 * k);
      const x = ILL_DW / 2 + (roadCenter(ramp.s) - camX) * k;
      ctx.save(); ctx.globalAlpha = ramp.used ? 0.4 : 1;
      ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.moveTo(x - hw, y); ctx.lineTo(x + hw, y); ctx.lineTo(x + hw, y - hh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff0b8'; ctx.beginPath(); ctx.moveTo(x - hw * 0.55, y); ctx.lineTo(x + hw, y); ctx.lineTo(x + hw, y - hh * 0.55); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 결승선
    const df = LENGTH - s;
    if (df > 2 && df < 86) {
      const k = F / df, y = ILL_HORIZON + CAM_H * k;
      const cx = ILL_DW / 2 + (roadCenter(LENGTH) - camX) * k;
      const hw = (HALF_WIDTH + 1.4) * k, bh = 1.3 * k;
      const cell = hw * 2 / 10;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 10; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#2c2c38' : '#ffffff';
        ctx.fillRect(cx - hw + c * cell, y - bh - r * cell * 0.55, cell + 0.5, cell * 0.55 + 0.5);
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, k * 0.14);
      ctx.beginPath(); ctx.moveTo(cx - hw, y); ctx.lineTo(cx - hw, y - bh - k * 1.4); ctx.moveTo(cx + hw, y); ctx.lineTo(cx + hw, y - bh - k * 1.4); ctx.stroke();
      ctx.font = `900 ${Math.max(14, Math.min(40, k * 0.7))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🏁', cx, y - bh - k * 0.95);
    }
  }

  _car(ctx, e, s, lat, camX, state, boost, speed) {
    const k = F / CAR_D;
    const groundY = 634;
    const carX = ILL_DW / 2 + (roadCenter(s) + lat - camX) * k * 0.86;
    let lift = 0;
    if (e.jumpTime > 0) {
      const t = 1 - e.jumpTime / 0.92;
      lift = Math.sin(Math.PI * Math.max(0, Math.min(1, t))) * 2.35 * k;
    }
    const bob = state === 'running' ? Math.sin(this.time * 18) * (1.5 + speed * 0.05) + (boost ? Math.sin(this.time * 30) * 2.5 : 0) : Math.sin(this.time * 2.4) * 2.2;
    const gy = groundY - lift;
    // 그림자
    const shK = 1 - Math.min(0.55, lift / (k * 2.35) * 0.55);
    ctx.save();
    ctx.fillStyle = `rgba(25,35,55,${(0.26 * shK).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(carX, groundY + 4, 104 * shK, 22 * shK, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 9방향 스프라이트: dispLevel(0..4) 실수 레벨 교차 페이드 + 기울기 보간
    const disp = this.dispLevel;
    const sign = this.dispSign;
    const lo = Math.max(0, Math.min(4, Math.floor(disp)));
    const hi = Math.max(0, Math.min(4, Math.ceil(disp)));
    const frac = Math.max(0, Math.min(1, disp - lo));
    const idxLo = sign < 0 ? 4 - lo : (sign > 0 ? 4 + lo : 4);
    const idxHi = sign < 0 ? 4 - hi : (sign > 0 ? 4 + hi : 4);
    const lean = this.steerShown * 0.055;
    const opqH = CAR_OPQ_H * (1 + (boost ? 0.04 : 0) + Math.min(0.04, speed / 900));
    const drawH = opqH / CAR_BOX_O;
    const baseY = gy + bob;
    const drawOne = (idx, alpha) => {
      const pose = DIR_POSES[idx], mir = DIR_MIRROR[idx];
      const spr = this.sprites[pose];
      if (!spr || alpha <= 0.001) return;
      const drawW = drawH * (spr.naturalWidth / spr.naturalHeight);
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(carX, baseY);
      ctx.rotate(lean);
      ctx.scale(mir ? -1 : 1, 1);
      ctx.drawImage(spr, -drawW / 2, -(1 - CAR_BOX_B) * drawH, drawW, drawH);
      ctx.restore();
    };
    drawOne(idxLo, 1);
    if (hi !== lo && frac > 0.01) drawOne(idxHi, frac);

    // 부스트 불꽃/먼지
    if (boost && state === 'running') {
      for (let i = 0; i < 3; i++) {
        const ph = (this.time * 9 + i * 0.33) % 1;
        ctx.save(); ctx.globalAlpha = (1 - ph) * 0.55;
        ctx.fillStyle = i % 2 ? '#ffd23c' : '#ff8a3c';
        ctx.beginPath(); ctx.arc(carX - 46 + i * 46, baseY - 18 - ph * 46, 14 * (1 - ph) + 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }

  _speedLines(ctx, speed) {
    ctx.save();
    const n = 16;
    for (let i = 0; i < n; i++) {
      const seed = i * 97.3;
      const x = ((seed * 13.7 + this.time * 420 * (1 + (i % 3) * 0.2)) % (ILL_DW + 200)) - 100;
      const y = 80 + ((seed * 31.1) % (ILL_DH - 120));
      const len = 60 + (i % 4) * 26;
      const g = ctx.createLinearGradient(x, y, x + len, y);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 3 + (i % 3); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
    ctx.restore();
  }

  _star(ctx, x, y, r, fill, hi) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.14); ctx.strokeStyle = '#e89a1c'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.22, r * 0.16, 0, Math.PI * 2); ctx.fillStyle = hi; ctx.fill();
  }

  getState() {
    const iLo = this.dirIndex;
    return {
      ready: this.ready, frame: this.frame, carId: this.carId, courseId: this.courseId,
      panoLoaded: !!this.pano, spritesLoaded: Object.keys(this.sprites).length,
      dirIndex: iLo, dirPose: DIR_POSES[iLo], dirMirror: DIR_MIRROR[iLo], dirLabel: DIR_LABELS[iLo],
      dispLevel: +this.dispLevel.toFixed(3), dispSign: this.dispSign, targetIndex: this.targetIndex,
      steerShown: +this.steerShown.toFixed(3),
      roadsideCount: this.roadside.length,
      panoFile: `assets/v7_racer/pano_${this.courseId}.webp`,
      colorBg: (() => { try { const c = document.querySelector('#racer-canvas'); return !!c; } catch (_) { return false; } })(),
    };
  }
}
