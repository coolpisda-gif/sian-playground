// GAME 02 v4 — 공룡 자동차 대모험 2.5D 엔진 (Canvas 2D · L0~L6 패럴랙스 + Y-정렬 깊이감)
// - L0 하늘/구름(0.15x) → L1 원경 화산·능선(0.35x) → L2 지형(바다·모래·잔디·강·도로·광장 1.0x)
//   → L3 Y-정렬 오브젝트(건물·나무·꽃·바위·동굴·다리·울타리·2.5D 공룡 6종·탐험차)
//   → L4 민호님 GLB 2종(멀티앵글 투명 스프라이트 캐시; 같은 Y-정렬 큐에 넣어 깊이감 유지)
//   → L5 전경 파티클(벚꽃 꽃잎·폭포 안개·흙먼지·별가루·하트) → L6 HUD(DOM · 미니맵 Canvas)
// 렌더링은 이 파일, 좌표·충돌·상호작용 수치는 worldData.js 에서만 가져옵니다.
import { RacerSound } from '../racer/sound.js';
import {
  WORLD, PLAZA, RING, ringPoint, shoreX, RIVER, ROADS, nearestRoad, START, BUILDINGS, PROP_KINDS, PROPS,
  DINO_DEFS, GREET_TIME, GREET_COOLDOWN, GREET_BOUNCE_HZ, WANDER_RADIUS, STARS, STAR_TOTAL, STAR_RADIUS, STAR_HOVER,
  CAR, MAP, worldToMap, obstacleList, zoneFor,
} from './worldData.js';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const ASSET_DIR = './assets/renewal-25d/';

const SPRITE_NAMES = [
  'car_f34', 'car_r34', 'car_front', 'car_rear', 'car_side',
  'dino_trex', 'dino_stego', 'dino_ptera', 'dino_para', 'dino_ankylo', 'dino_raptor',
  'bldg_hospital', 'bldg_garage', 'bldg_fire', 'bldg_lab',
  'tree_sakura', 'tree_green', 'tree_palm', 'flowers', 'bush', 'rock', 'cave', 'waterfall', 'fence', 'bridge',
  'sky_far_volcano',
];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function normAngle(a) { a = a % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; }
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => { console.warn('[adventure-v4] 이미지 로드 실패', src); resolve(null); };
    img.src = src;
  });
}

// ---------- 자동차 방향별 스프라이트 (8방향 = 5장 + 좌우 반전) ----------
// 각도 기준: heading(라디안), 0 = 아래(+z, 남쪽/화면 아래), +90° = 오른쪽(+x, 동쪽)
// car_f34 = 왼쪽 아래(315°), car_front = 0°, car_side = 90°, car_rear = 180°, car_r34 = 왼쪽 위(225°)
export function carSpriteFor(headingDeg) {
  let a = ((headingDeg % 360) + 360) % 360;
  if (a >= 337.5 || a < 22.5) return { name: 'car_front', flip: false };
  if (a < 67.5) return { name: 'car_f34', flip: true };      // 45° 오른쪽 아래
  if (a < 112.5) return { name: 'car_side', flip: false };   // 90° 오른쪽
  if (a < 157.5) return { name: 'car_r34', flip: true };     // 135° 오른쪽 위
  if (a < 202.5) return { name: 'car_rear', flip: false };   // 180° 위
  if (a < 247.5) return { name: 'car_r34', flip: false };    // 225° 왼쪽 위
  if (a < 292.5) return { name: 'car_side', flip: true };    // 270° 왼쪽
  return { name: 'car_f34', flip: false };                   // 315° 왼쪽 아래
}

export class AdventureV4Engine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.minimapCanvas = opts.minimapCanvas || null;
    this.ctx = canvas.getContext('2d');
    this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
    this.persistCb = typeof opts.persist === 'function' ? opts.persist : null;
    this.muted = !!opts.muted;
    this.disposed = false;
    this.timeScale = 1;
    this.paused = false;
    this.overview = false;

    // --- 위치·상태 ---
    const adv = (opts.meta && opts.meta.adventureV4) || {};
    this.collected = new Set((Array.isArray(adv.collectedStars) ? adv.collectedStars : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= STAR_TOTAL));
    this.greetedIds = Array.isArray(adv.greeted) ? adv.greeted.slice() : [];
    let startPos = START;
    if (adv.pos && Number.isFinite(adv.pos.x) && Number.isFinite(adv.pos.z) && Number.isFinite(adv.pos.heading)
      && adv.pos.x > 40 && adv.pos.x < WORLD.w - 40 && adv.pos.z > 260 && adv.pos.z < WORLD.h - 30) {
      // 저장 위치가 장애물 안이면 시작 위치로 안전 복귀
      let bad = false;
      for (const o of obstacleList()) if (Math.hypot(adv.pos.x - o.x, adv.pos.z - o.z) < o.r + CAR.radius) { bad = true; break; }
      if (!bad && adv.pos.x < shoreX(adv.pos.z) - WORLD.seaMargin) startPos = { x: adv.pos.x, z: adv.pos.z, heading: adv.pos.heading };
    }
    this.car = {
      x: startPos.x, z: startPos.z, heading: startPos.heading,
      speed: 0, yawRate: 0, jumpY: 0, vy: 0, onGround: true,
    };
    this.safePos = { x: startPos.x, z: startPos.z, heading: startPos.heading };
    this.safeTimer = 0;
    this.input = { left: false, right: false, forward: false, backward: false };
    this.time = 0;
    this.frame = 0;
    this.hornCount = 0;
    this.jumpCount = 0;
    this.returns = 0;
    this.unstickCount = 0;
    this.stuckT = 0;
    this.lastVoice = null;
    this.burstActive = 0;
    this.lastHorn = null;
    this.saveTimer = 0;
    this.audioUnlocked = false;
    this.lastTs = 0;
    this._raf = 0;

    // --- 카메라 · 화면 ---
    this.cssW = 1280; this.cssH = 800; this.dpr = 1; this.zoom = 1;
    this.cam = { x: startPos.x, z: startPos.z };
    this.halfW = 640; this.halfH = 400;

    // --- 에셋 ---
    this.images = {};
    this.glbMeta = null;
    this.spritesLoaded = 0;
    this.assetsReady = false;

    // --- 사운드 (기존 레이서 sound.js 재사용: 부웅~ 주행음 · 빵빵 경적 · 점프 · 딩동) ---
    this.sound = new RacerSound();
    this.sound.setMuted(this.muted);
    this.voiceAudio = (typeof Audio !== 'undefined') ? new Audio() : null;
    if (this.voiceAudio) { this.voiceAudio.preload = 'auto'; this.voiceAudio.setAttribute('playsinline', ''); }

    // --- 장애물 ---
    this.obstacles = obstacleList();

    // --- 별 ---
    this.stars = STARS.map((s) => ({ ...s, collected: this.collected.has(s.id) }));

    // --- 공룡 8종 상태 ---
    this.dinos = DINO_DEFS.map((def, i) => {
      const nr = nearestRoad(def.home.x, def.home.z);
      const faceTo = Math.atan2(nr.px - def.home.x, nr.pz - def.home.z);  // 평소엔 가까운 길 쪽을 바라봄
      return {
        def, idx: i, x: def.home.x, z: def.home.z, hx: def.home.x, hz: def.home.z,
        phase: i * 1.37, greetT: 0, greetCooldown: 0, greetCount: 0, greetReason: null, greetElapsed: 0,
        heartsSpawned: 0, state: 'idle', flip: Math.cos(faceTo) < 0, angleIdx: Math.round(faceTo / (TAU / 8)) & 7,
        flash: 0,
      };
    });

    // --- 파티클 (월드 좌표) ---
    this.particles = [];
    this.rings = [];
    this.mistT = 0;

    // --- 전경 벚꽃 꽃잎 (화면 좌표) ---
    this.petals = [];
    const rnd = mulberry32(20261228);
    for (let i = 0; i < 26; i++) {
      this.petals.push({
        x: rnd() * 1280, y: rnd() * 800, vx: -18 - rnd() * 26, vy: 22 + rnd() * 30,
        rot: rnd() * TAU, vr: (rnd() - 0.5) * 3.2, s: 5 + rnd() * 6, a: 0.55 + rnd() * 0.4,
        c: rnd() < 0.5 ? '#ffc6de' : rnd() < 0.5 ? '#ffdbe9' : '#fff3f7', seed: rnd() * 10,
      });
    }

    // --- 지형 오프스크린 캔버스 (한 번만 그림) ---
    this.terrain = document.createElement('canvas');
    this.terrain.width = WORLD.w; this.terrain.height = WORLD.h;
    paintTerrain(this.terrain.getContext('2d'));
    this.minimapBase = document.createElement('canvas');
    this.minimapBase.width = MAP.size; this.minimapBase.height = MAP.size;
    paintMinimapBase(this.minimapBase.getContext('2d'));

    // --- 입력(키보드) ---
    this._keyDown = (e) => {
      if (this.disposed) return;
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { this.unlockAudio(); this.setDrive('left', true); e.preventDefault(); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { this.unlockAudio(); this.setDrive('right', true); e.preventDefault(); }
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') { this.unlockAudio(); this.setDrive('forward', true); e.preventDefault(); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { this.unlockAudio(); this.setDrive('backward', true); e.preventDefault(); }
      else if (k === ' ' || k === 'j' || k === 'J') { this.unlockAudio(); this.jump(); e.preventDefault(); }
      else if (k === 'h' || k === 'H') { this.unlockAudio(); this.horn(); e.preventDefault(); }
      else if (k === 'r' || k === 'R') { this.returnToSafe(); e.preventDefault(); }
    };
    this._keyUp = (e) => {
      if (this.disposed) return;
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.setDrive('left', false);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.setDrive('right', false);
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') this.setDrive('forward', false);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') this.setDrive('backward', false);
    };
    this._onResize = () => this.resize();
    window.addEventListener('keydown', this._keyDown);
    window.addEventListener('keyup', this._keyUp);
    window.addEventListener('resize', this._onResize);

    this.resize();
    this._loadAssets().then(() => {
      if (this.disposed) return;
      this.assetsReady = true;
      this.onEvent('ready', { sprites: this.spritesLoaded });
    });
    this._startLoop();
  }

  // ---------- 에셋 로드 ----------
  async _loadAssets() {
    const jobs = SPRITE_NAMES.map(async (name) => {
      const img = await loadImage(ASSET_DIR + name + '.webp');
      if (img) { this.images[name] = img; this.spritesLoaded++; }
    });
    jobs.push((async () => {
      try {
        const res = await fetch(ASSET_DIR + 'glb_sprites.json');
        const meta = await res.json();
        this.glbMeta = meta;
        const glbJobs = [];
        for (const key of Object.keys(meta.models || {})) {
          const m = meta.models[key];
          m.imgs = [];
          for (let i = 0; i < m.files.length; i++) {
            const img = await loadImage(ASSET_DIR + m.files[i]);
            if (img) { this.images[m.files[i].replace('.webp', '')] = img; m.imgs[i] = img; this.spritesLoaded++; }
          }
          glbJobs.push(key);
        }
      } catch (err) {
        console.warn('[adventure-v4] GLB 스프라이트 매니페스트 로드 실패', err && err.message);
      }
    })());
    await Promise.all(jobs);
  }

  // ---------- 크기/해상도 ----------
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth || 1280));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight || 800));
    this.cssW = w; this.cssH = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5); // 태블릿 대비 픽셀비 1.5 상한
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    // 살짝 넓게 보이는 2.5D 시야 (1280×800 에서 zoom≈0.876)
    this.zoom = this.overview ? Math.min(w / WORLD.w, h / WORLD.h) * 0.96 : clamp(Math.min(w / 1460, h / 900), 0.58, 1.0);
    this.halfW = w / (2 * this.zoom);
    this.halfH = h / (2 * this.zoom);
    this._clampCam(true);
  }

  // ---------- 입력 ----------
  setDrive(which, down) {
    if (this.disposed) return;
    if (which in this.input) this.input[which] = !!down;
  }
  clearInput() {
    this.input.left = this.input.right = this.input.forward = this.input.backward = false;
  }
  setTimeScale(s) { this.timeScale = clamp(Number(s) || 1, 0.1, 8); }
  setPaused(p) { this.paused = !!p; }
  setOverview(on) {
    this.overview = !!on;
    this.clearInput();
    this.resize();
  }
  setPosition(x, z, heading = this.car.heading) {
    const c = this.car;
    c.x = x; c.z = z; c.heading = normAngle(heading); c.speed = 0; c.yawRate = 0; c.jumpY = 0; c.vy = 0; c.onGround = true;
    this.stuckT = 0;
    this.cam.x = x; this.cam.z = z;
    this._clampCam(true);
  }
  unlockAudio() {
    if (this.disposed) return;
    try {
      this.sound.unlock();
      if (!this.muted) this.sound.startEngine();
      this.audioUnlocked = true;
    } catch (_) { /* noop */ }
  }
  setMuted(m) {
    this.muted = !!m;
    this.sound.setMuted(this.muted);
    if (!this.muted && this.audioUnlocked && !this.disposed) {
      try { this.sound.startEngine(); } catch (_) { /* noop */ }
    }
    return this.muted;
  }

  // ---------- 경적 · 점프 · 복귀 ----------
  horn() {
    if (this.disposed) return null;
    this.hornCount++;
    let info = null;
    try { info = this.sound.horn('dino'); } catch (_) { info = null; }
    this.lastHorn = info;
    this.onEvent('horn', { count: this.hornCount, kind: info ? info.kind : 'dual', peak: info ? info.peak : 0 });
    // 경적 소리가 닿는 거리의 공룡이 인사해요
    for (const d of this.dinos) {
      const dist = Math.hypot(this.car.x - d.x, this.car.z - d.z);
      if (dist < d.def.hornRadius && d.greetT <= 0 && d.greetCooldown <= 0) this._triggerGreet(d, 'horn');
    }
    return info;
  }
  jump() {
    if (this.disposed) return false;
    const c = this.car;
    if (!c.onGround) return false;
    c.onGround = false;
    c.vy = CAR.jumpVel;
    this.jumpCount++;
    try { this.sound.jump(); } catch (_) { /* noop */ }
    this._spawnDust(c.x, c.z, 8, 0.9);
    this.onEvent('jump', { count: this.jumpCount });
    return true;
  }
  returnToSafe() {
    if (this.disposed) return;
    const sp = this.safePos;
    this.setPosition(sp.x, sp.z, sp.heading);
    this.returns++;
    this.onEvent('return', { count: this.returns, message: '마지막 안전한 곳으로 돌아왔어요!' });
  }

  // ---------- 공룡 인사 ----------
  _triggerGreet(d, reason) {
    if (d.greetT > 0) return;
    d.greetT = GREET_TIME;
    d.greetElapsed = 0;
    d.heartsSpawned = 0;
    d.greetCount++;
    d.greetReason = reason;
    d.state = 'greet';
    const def = d.def;
    if (!this.greetedIds.includes(def.id)) {
      this.greetedIds.push(def.id);
      this._saveProgress();
    }
    // 인사 음성 (기존 assets/audio 재사용: greet_brachio / greet_trike / name_*)
    let played = false;
    try {
      if (!this.muted && this.voiceAudio) {
        const src = './assets/audio/' + def.voiceKey + '.mp3';
        if (!this.voiceAudio.src.endsWith(src.slice(1))) this.voiceAudio.src = src;
        try { this.voiceAudio.currentTime = 0; } catch (_) { /* noop */ }
        const p = this.voiceAudio.play();
        if (p && p.then) p.then(() => {}).catch(() => {});
        played = true;
      }
    } catch (_) { played = false; }
    this.lastVoice = { dino: def.id, key: def.voiceKey, src: './assets/audio/' + def.voiceKey + '.mp3', muted: this.muted, played, at: Date.now() };
    this.onEvent('greet', { id: def.id, name: def.name, emoji: def.emoji, reason, muted: this.muted });
  }

  _spawnHeart(x, z, y) {
    this.particles.push({
      type: 'heart', x: x + (Math.random() - 0.5) * 46, z: z + (Math.random() - 0.5) * 16, y: y + Math.random() * 20,
      vx: (Math.random() - 0.5) * 34, vy: 52 + Math.random() * 34, life: 0, maxLife: 1.5 + Math.random() * 0.5,
      size: 26 + Math.random() * 16, rot: (Math.random() - 0.5) * 0.4, sway: Math.random() * TAU,
    });
  }
  _spawnDust(x, z, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = (30 + Math.random() * 70) * power;
      this.particles.push({
        type: 'dust', x, z, y: 4 + Math.random() * 8, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.6, vy: 18 + Math.random() * 36,
        life: 0, maxLife: 0.45 + Math.random() * 0.35, size: 9 + Math.random() * 12, color: 'rgba(226,205,165,',
      });
    }
  }
  _spawnStarBurst(x, z, y) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + Math.random() * 0.3;
      const sp = 90 + Math.random() * 130;
      this.particles.push({
        type: 'spark', x, z, y, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.45, vy: 60 + Math.random() * 120,
        life: 0, maxLife: 0.7 + Math.random() * 0.4, size: 8 + Math.random() * 10, color: i % 2 ? '#ffe066' : '#fff6c2',
      });
    }
    this.rings.push({ x, z, y: 0, life: 0, maxLife: 0.55, r0: 24, r1: 120 });
    this.burstActive = 1;
  }

  // ---------- 저장 ----------
  _advSnapshot() {
    const c = this.car;
    return {
      collectedStars: Array.from(this.collected).sort((a, b) => a - b),
      greeted: this.greetedIds.slice(),
      pos: { x: +c.x.toFixed(1), z: +c.z.toFixed(1), heading: +c.heading.toFixed(3) },
    };
  }
  _saveProgress(addStars = 0) {
    if (this.persistCb) {
      try { this.persistCb(this._advSnapshot(), addStars); } catch (err) { console.warn('[adventure-v4] 저장 실패', err && err.message); }
    }
  }

  // ---------- 메인 루프 ----------
  _startLoop() {
    this.lastTs = 0;
    const tick = (ts) => {
      if (this.disposed) return;
      this._raf = requestAnimationFrame(tick);
      if (!this.lastTs) this.lastTs = ts;
      const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      const dt = rawDt * this.timeScale;
      if (!this.paused) {
        this.time += dt;
        this.update(dt);
      }
      this.render();
      this.drawMinimap();
      this.frame++;
    };
    this._raf = requestAnimationFrame(tick);
  }

  // ---------- 업데이트 ----------
  update(dt) {
    const c = this.car;
    const inp = this.input;

    // 1) 속도 (전진/후진/자연 감속)
    const fwd = inp.forward && !inp.backward;
    const back = inp.backward && !inp.forward;
    if (fwd) {
      if (c.speed < -5) c.speed = Math.min(0, c.speed + CAR.brake * dt);
      else c.speed += CAR.accel * dt;
    } else if (back) {
      if (c.speed > 5) c.speed = Math.max(0, c.speed - CAR.brake * dt);
      else c.speed -= CAR.accel * dt;
    } else {
      const drag = CAR.drag * dt;
      if (Math.abs(c.speed) <= drag) c.speed = 0;
      else c.speed -= Math.sign(c.speed) * drag;
    }
    c.speed = clamp(c.speed, -CAR.maxReverse, CAR.maxForward);

    // 2) 회전 (속도 연동 · 정지 시 과회전 없음 · 후진 시 반대 조향)
    const steer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
    const spdFactor = Math.min(1, Math.abs(c.speed) / CAR.steerSpeedRef);
    const dirSign = c.speed >= -6 ? 1 : -1;
    c.yawRate = steer * CAR.maxYawRate * spdFactor * dirSign;
    c.heading = normAngle(c.heading + c.yawRate * dt);

    // 3) 이동 + 슬라이딩 충돌
    const step = c.speed * dt;
    let nx = c.x + Math.sin(c.heading) * step;
    let nz = c.z + Math.cos(c.heading) * step;
    let bumped = false;
    for (const o of this.obstacles) {
      const dx = nx - o.x, dz = nz - o.z;
      const minD = o.r + CAR.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.001;
        nx = o.x + (dx / d) * minD;
        nz = o.z + (dz / d) * minD;
        bumped = true;
      }
    }
    // 세계 경계
    const B = WORLD.bounds;
    if (nx < B.x0) { nx = B.x0; bumped = true; }
    if (nx > B.x1) { nx = B.x1; bumped = true; }
    if (nz < B.z0) { nz = B.z0; bumped = true; }
    if (nz > B.z1) { nz = B.z1; bumped = true; }
    // 동쪽 바다 경계 (모래사장 끝)
    const seaLimit = shoreX(nz) - WORLD.seaMargin;
    if (nx > seaLimit) { nx = seaLimit; bumped = true; }
    if (bumped && Math.abs(c.speed) > 40) {
      if (Math.abs(c.speed) > 200) { try { this.sound.bump(); } catch (_) { /* noop */ } }
      c.speed *= 0.55;
      this._spawnDust(nx, nz, 4, 0.6);
    }

    // 4) 끼임 감지 & 자동 탈출
    const moved = Math.hypot(nx - c.x, nz - c.z);
    const wantMove = Math.abs(c.speed) * dt;
    // 밀고 있는데 실제 이동이 거의 없으면(장애물/경계에 정면으로 막힘) 끼임 시간 누적
    if ((fwd || back) && wantMove > 0.05 && moved < wantMove * 0.3) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT > CAR.stuckLimit) {
      const nr = nearestRoad(nx, nz);
      if (nr.road) {
        const ang = Math.atan2(nr.pz - nz, nr.px - nx);
        nx = lerp(nx, nr.px, 0.55);
        nz = lerp(nz, nr.pz, 0.55);
        if (Math.hypot(nr.px - nx, nr.pz - nz) > 1) c.heading = Math.atan2(nr.px - nx, nr.pz - nz);
        void ang;
      }
      c.speed = 0;
      this.stuckT = 0;
      this.unstickCount++;
      this.onEvent('unstick', { count: this.unstickCount, message: '차가 끼어서 살짝 도와줬어요!' });
    }
    c.x = nx; c.z = nz;

    // 5) 점프
    if (!c.onGround) {
      c.jumpY += c.vy * dt;
      c.vy -= CAR.gravity * dt;
      if (c.jumpY <= 0) {
        c.jumpY = 0; c.vy = 0; c.onGround = true;
        this._spawnDust(c.x, c.z, 10, 1.15);
        this.onEvent('land', {});
      }
    }

    // 6) 주행 중 흙먼지
    if (c.onGround && Math.abs(c.speed) > 250 && Math.random() < dt * 14) {
      this._spawnDust(c.x - Math.sin(c.heading) * 26, c.z - Math.cos(c.heading) * 26, 1, 0.5);
    }

    // 7) 안전 위치 기록 (도로 위 + 충돌 없음)
    this.safeTimer += dt;
    if (this.safeTimer > 0.6 && c.onGround) {
      this.safeTimer = 0;
      const nr = nearestRoad(c.x, c.z);
      if (nr.road && nr.dist < nr.half * 0.85) {
        this.safePos = { x: +c.x.toFixed(1), z: +c.z.toFixed(1), heading: +c.heading.toFixed(3) };
      }
    }

    // 8) 별 획득
    for (const s of this.stars) {
      if (s.collected) continue;
      if (Math.hypot(c.x - s.x, c.z - s.z) < STAR_RADIUS) {
        s.collected = true;
        this.collected.add(s.id);
        this._spawnStarBurst(s.x, s.z, STAR_HOVER);
        try { this.sound.ding(); } catch (_) { /* noop */ }
        const count = this.collected.size;
        this.onEvent('star', { id: s.id, count, total: STAR_TOTAL });
        this._saveProgress(1);
      }
    }
    if (this.burstActive > 0) this.burstActive = Math.max(0, this.burstActive - dt * 1.4);

    // 9) 공룡들
    for (const d of this.dinos) {
      const def = d.def;
      const distCar = Math.hypot(c.x - d.x, c.z - d.z);
      if (d.greetCooldown > 0) d.greetCooldown = Math.max(0, d.greetCooldown - dt);

      if (d.greetT > 0) {
        // 인사 중: 차 쪽 바라보기 + 깡총 + 하트
        d.greetElapsed += dt;
        d.greetT = Math.max(0, d.greetT - dt);
        d.state = 'greet';
        this._faceCar(d);
        const beats = [0.06, 0.78, 1.5, 2.15];
        while (d.heartsSpawned < beats.length && d.greetElapsed >= beats[d.heartsSpawned]) {
          this._spawnHeart(d.x, d.z, def.h + (def.mode === 'glb' ? 0.55 : 0.7) * (def.mode === 'glb' ? 1 : 1));
          d.heartsSpawned++;
        }
        if (d.greetT <= 0) {
          d.state = 'idle';
          d.greetCooldown = GREET_COOLDOWN;
          this.onEvent('greetEnd', { id: def.id });
        }
      } else {
        // 접근하면 쳐다보기
        if (distCar < def.lookRadius) {
          this._faceCar(d);
          d.state = distCar < def.greetRadius * 1.35 ? 'look' : 'watch';
        } else {
          // 한가롭게 주변을 둘러보며 그 자리 근처를 천천히 배회
          d.state = 'idle';
          const tIdle = this.time * 0.42 + d.phase;
          d.x = d.hx + Math.sin(tIdle) * WANDER_RADIUS * 0.7;
          d.z = d.hz + Math.sin(tIdle * 0.77 + 1.1) * WANDER_RADIUS * 0.45;
          // 가끔 좌우로 천천히 둘러봄 (2D 스프라이트는 플립, GLB 는 각도)
          if (def.mode === 'sprite') {
            const lookFlip = Math.sin(this.time * 0.21 + d.phase * 2.7) > -0.2;
            d.flip = lookFlip;
          } else {
            const base = Math.atan2(nearestRoad(d.x, d.z).px - d.x, nearestRoad(d.x, d.z).pz - d.z);
            const osc = Math.sin(this.time * 0.33 + d.phase) * 0.7;
            d.angleIdx = Math.round(normAngle(base + osc) / (TAU / 8)) & 7;
          }
        }
        // 가까이 가거나 경적을 울리면 인사!
        if (distCar < def.greetRadius && d.greetCooldown <= 0) this._triggerGreet(d, 'near');
      }
      if (d.flash > 0) d.flash = Math.max(0, d.flash - dt);
    }

    // 10) 파티클
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
      p.x += (p.vx || 0) * dt;
      p.z += (p.vz || 0) * dt;
      p.y += (p.vy || 0) * dt;
      if (p.type === 'heart') { p.vy *= (1 - dt * 0.9); p.sway += dt * 5; p.vx *= (1 - dt * 0.8); }
      else if (p.type === 'dust') { p.vy -= 40 * dt; p.size += dt * 22; }
      else if (p.type === 'spark') { p.vy -= 240 * dt; p.vx *= (1 - dt * 1.2); p.vz *= (1 - dt * 1.2); }
      else if (p.type === 'mist') { p.y += dt * 14; p.x += dt * 16; }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.life += dt;
      if (r.life >= r.maxLife) this.rings.splice(i, 1);
    }
    // 폭포 안개 (L5 전경 파티클)
    this.mistT += dt;
    if (this.mistT > 0.16) {
      this.mistT = 0;
      this.particles.push({
        type: 'mist', x: 880 + Math.random() * 110, z: 226 + Math.random() * 26, y: 20 + Math.random() * 50,
        vx: 10 + Math.random() * 20, vz: -10 + Math.random() * 20, vy: 16 + Math.random() * 24,
        life: 0, maxLife: 1.1 + Math.random() * 0.7, size: 16 + Math.random() * 18,
      });
      if (this.particles.length > 180) this.particles.shift();
    }

    // 11) 카메라 (부드러운 추적 + 이동 방향 살짝 앞서)
    this._updateCamera(dt, true);
    this._clampCam(false);

    // 12) 사운드 · 저장
    const ratio = clamp(Math.abs(c.speed) / CAR.maxForward, 0, 1);
    if (this.audioUnlocked && !this.muted) {
      try { this.sound.updateEngine(ratio, false); } catch (_) { /* noop */ }
    }
    this.saveTimer += dt;
    if (this.saveTimer > 2.2) {
      this.saveTimer = 0;
      this._saveProgress();
    }
  }

  _faceCar(d) {
    const dx = this.car.x - d.x, dz = this.car.z - d.z;
    if (d.def.mode === 'sprite') {
      d.flip = dx < 0;
    } else {
      const dir = Math.atan2(dx, dz);
      d.angleIdx = Math.round(dir / (TAU / 8)) & 7;
    }
  }

  _updateCamera(dt, smooth) {
    const c = this.car;
    const lead = c.speed * 0.32;
    const tx = c.x + Math.sin(c.heading) * lead;
    const tz = c.z + Math.cos(c.heading) * lead;
    if (smooth) {
      const k = 1 - Math.exp(-dt * 4.2);
      this.cam.x += (tx - this.cam.x) * k;
      this.cam.z += (tz - this.cam.z) * k;
    } else {
      this.cam.x = tx; this.cam.z = tz;
    }
  }

  _clampCam(snap) {
    const c = this.car;
    let cx, cz;
    if (this.overview) { cx = WORLD.w / 2; cz = WORLD.h / 2; }
    else {
      const tx = c.x + Math.sin(c.heading) * c.speed * 0.32;
      const tz = c.z + Math.cos(c.heading) * c.speed * 0.32;
      cx = snap ? tx : this.cam.x;
      cz = snap ? tz : this.cam.z;
    }
    // 세계 밖으로 보이지 않게 (북쪽은 하늘 밴드가 보이도록 조금 여유)
    const minX = Math.min(WORLD.w / 2, this.halfW);
    const maxX = Math.max(WORLD.w / 2, WORLD.w - this.halfW);
    const minZ = Math.min(WORLD.h / 2, this.halfH - 125);
    const maxZ = Math.max(WORLD.h / 2, WORLD.h - this.halfH);
    this.cam.x = clamp(cx, minX, maxX);
    this.cam.z = clamp(cz, minZ, maxZ);
  }

  // ============================================================
  // 렌더링
  // ============================================================
  render() {
    const ctx = this.ctx;
    const dpr = this.dpr, w = this.cssW, h = this.cssH, zoom = this.zoom;
    const cam = this.cam;

    // ---------- L0: 하늘 그라데이션 + 천천히 흐르는 구름 (0.15x) ----------
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const horizonY = (WORLD.horizonZ - cam.z) * zoom + h / 2;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(120, horizonY));
    skyGrad.addColorStop(0, '#8fd0ff');
    skyGrad.addColorStop(0.55, '#c8e9ff');
    skyGrad.addColorStop(1, '#ffeecd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    if (horizonY > -30) {
      // 구름 (L0, 0.15x)
      ctx.save();
      ctx.globalAlpha = 0.75;
      const cloudShift = (cam.x * 0.15 * zoom + this.time * 12) % (w + 420);
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 310 - cloudShift + w + 420) % (w + 420)) - 210;
        const cy = 36 + (i % 3) * 44 - (cam.z - 336) * 0.04 * zoom;
        if (cy > horizonY + 10) continue;
        this._drawCloud(ctx, cx, cy, 1.0 + (i % 2) * 0.35);
      }
      ctx.restore();

      // ---------- L1: 원경 화산·능선 (0.35x) ----------
      const far = this.images.sky_far_volcano;
      if (far) {
        const bgW = w + 960 * zoom;
        const bgH = bgW * (far.naturalHeight / far.naturalWidth);
        const bx = -(cam.x * 0.35 * zoom);
        const by = horizonY - bgH + 8 * zoom;
        ctx.drawImage(far, bx, by, bgW, bgH);
        // 지평선 안개 그라데이션으로 지형과 부드럽게 연결
        const haze = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 30);
        haze.addColorStop(0, 'rgba(255,246,224,0)');
        haze.addColorStop(0.75, 'rgba(255,246,224,0.55)');
        haze.addColorStop(1, 'rgba(255,246,224,0.9)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, horizonY - 60, w, 90);
      }
    }

    // ---------- 월드 좌표계로 전환 ----------
    ctx.save();
    if (this.overview) {
      const ox = (w - WORLD.w * zoom) / 2, oy = (h - WORLD.h * zoom) / 2;
      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * ox, dpr * oy);
    } else {
      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - cam.x * zoom), dpr * (h / 2 - cam.z * zoom));
    }
    // 가시 영역 (컬링)
    let vx0, vx1, vz0, vz1;
    if (this.overview) { vx0 = -200; vx1 = WORLD.w + 200; vz0 = -300; vz1 = WORLD.h + 300; }
    else { vx0 = cam.x - this.halfW - 240; vx1 = cam.x + this.halfW + 240; vz0 = cam.z - this.halfH - 120; vz1 = cam.z + this.halfH + 420; }

    // ---------- L2: 지형 (오프스크린 캔버스) ----------
    const sx0 = Math.max(0, Math.floor(vx0)), sy0 = Math.max(0, Math.floor(vz0));
    const sx1 = Math.min(WORLD.w, Math.ceil(vx1)), sy1 = Math.min(WORLD.h, Math.ceil(vz1));
    if (sx1 > sx0 && sy1 > sy0) {
      ctx.drawImage(this.terrain, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0, sy0, sx1 - sx0, sy1 - sy0);
    } else {
      ctx.fillStyle = '#7fcf63';
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    }
    // 지형 위 동적 물결/반짝임 (L2, 1.0x)
    this._drawWaterFx(ctx, vz0, vz1);

    if (this.overview) {
      this._drawOverviewWorld(ctx);
    } else {
      // ---------- 접지 그림자 + Y-정렬 오브젝트 (L3 + L4) ----------
      const items = [];
      // 건물
      for (const b of BUILDINGS) {
        if (b.x > vx0 && b.x < vx1 && b.z > vz0 && b.z < vz1) items.push({ kind: 'building', ref: b, sortY: b.z });
      }
      // 소품
      for (const p of PROPS) {
        if (p.x > vx0 - 120 && p.x < vx1 + 120 && p.z > vz0 - 60 && p.z < vz1 + 260) items.push({ kind: 'prop', ref: p, sortY: p.z });
      }
      // 별
      for (const s of this.stars) {
        if (!s.collected && s.x > vx0 && s.x < vx1 && s.z > vz0 && s.z < vz1) items.push({ kind: 'star', ref: s, sortY: s.z });
      }
      // 공룡 (GLB 2종은 L4 레이어를 같은 Y-정렬 큐에 넣어 깊이감 유지)
      for (const d of this.dinos) {
        if (d.x > vx0 - 260 && d.x < vx1 + 260 && d.z > vz0 - 100 && d.z < vz1 + 420) items.push({ kind: 'dino', ref: d, sortY: d.z + (d.def.mode === 'glb' ? 0 : 2) });
      }
      // 탐험차
      const c = this.car;
      if (c.x > vx0 && c.x < vx1 && c.z > vz0 && c.z < vz1) items.push({ kind: 'car', ref: c, sortY: c.z + 26 });

      // 그림자 먼저 (차는 점프 높이에 따라 축소)
      this._drawShadows(ctx, items);

      items.sort((a, b) => a.sortY - b.sortY);
      for (const it of items) {
        if (it.kind === 'building') this._drawBuilding(ctx, it.ref);
        else if (it.kind === 'prop') this._drawProp(ctx, it.ref);
        else if (it.kind === 'star') this._drawStar(ctx, it.ref);
        else if (it.kind === 'dino') this._drawDino(ctx, it.ref);
        else if (it.kind === 'car') this._drawCar(ctx, it.ref);
      }
      // 건물 이름표 (가장 위 레이어, 반투명)
      for (const b of BUILDINGS) {
        if (b.x > vx0 && b.x < vx1 && b.z > vz0 && b.z < vz1) {
          // 차가 건물 앞에 바짝 붙어 있으면 이름표가 차를 가리지 않게 잠시 숨김
          if (Math.hypot(this.car.x - b.x, this.car.z - (b.z + b.hit.dz)) > b.hit.r + 150) {
            this._drawLabel(ctx, b.x, b.z - b.h - 20, `${b.emoji} ${b.name}`);
          }
        }
      }
      // 파티클 (L5, 월드 좌표)
      this._drawWorldParticles(ctx);
    }
    ctx.restore();

    // ---------- L5 전경: 화면 좌표 벚꽃 꽃잎 ----------
    this._drawPetals(ctx, w, h);

    // ---------- 안개/비네트 (선택) : 없음 ----------
  }

  _drawCloud(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    const puffs = [[0, 0, 34], [30, -8, 30], [62, 2, 30], [-30, 6, 26], [22, 10, 32], [48, 10, 26]];
    for (const [dx, dy, r] of puffs) {
      ctx.moveTo(x + dx * s + r * s, y + dy * s);
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    }
    ctx.fill();
  }

  _drawWaterFx(ctx, vz0, vz1) {
    const t = this.time;
    // 에메랄드 바다 반짝임
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const z0 = Math.max(240, Math.floor(vz0 / 60) * 60), z1 = Math.min(WORLD.h, vz1);
    for (let z = z0; z <= z1; z += 60) {
      const s0 = shoreX(z);
      for (let k = 0; k < 3; k++) {
        const ph = t * 1.3 + z * 0.05 + k * 2.1;
        const a = Math.sin(ph);
        if (a < 0.35) continue;
        const x = s0 + 26 + k * 42 + 10 * Math.sin(ph * 0.7);
        const len = 16 + 12 * a;
        ctx.globalAlpha = 0.5 * a;
        ctx.beginPath();
        ctx.ellipse(x, z + 16 * Math.sin(ph * 1.4), len, 3.4, 0, 0, TAU);
        ctx.fill();
      }
    }
    // 해안선 물결 띠 (흰 포말)
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 5;
    ctx.setLineDash([26, 34]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    const zs = Math.max(240, Math.floor(vz0 / 40) * 40), ze = Math.min(WORLD.h, vz1);
    for (let z = zs; z <= ze; z += 40) {
      const x = shoreX(z) - 4 + 4 * Math.sin(t * 1.6 + z * 0.05);
      if (z === zs) ctx.moveTo(x, z); else ctx.lineTo(x, z);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // 강 반짝임 (흐르는 물결)
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.setLineDash([22, 46]);
    ctx.lineDashOffset = -t * 46;
    ctx.beginPath();
    RIVER.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
    ctx.restore();
  }

  _drawShadows(ctx, items) {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 60, 30, 0.2)';
    for (const it of items) {
      let x, z, rx, rz, a = 0.22;
      if (it.kind === 'building') {
        const b = it.ref; x = b.x + b.hit.dx; z = b.z + b.hit.dz + 22; rx = b.hit.r * 0.95; rz = b.hit.r * 0.36;
      } else if (it.kind === 'prop') {
        const p = it.ref; const k = PROP_KINDS[p.kind]; if (!k) continue;
        x = p.x; z = p.z - 2;
        if (p.kind === 'fence' || p.kind === 'bridge') continue;
        rx = Math.max(18, k.h * 0.24); rz = Math.max(7, k.h * 0.085);
        if (k.r > 0) { rx = Math.min(rx, k.r * 1.35); }
      } else if (it.kind === 'dino') {
        const d = it.ref; x = d.x; z = d.z + 4; rx = d.def.h * (d.def.id === 'brachio' ? 0.34 : 0.3); rz = d.def.h * 0.095;
        if (d.def.hover) a = 0.16;
      } else if (it.kind === 'car') {
        const c = it.ref; x = c.x; z = c.z + 8;
        const shrink = clamp(1 - c.jumpY / 420, 0.42, 1);
        rx = 74 * shrink; rz = 26 * shrink; a = 0.3 * shrink;
      } else continue;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.ellipse(x, z, rx, rz, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSprite(ctx, img, x, zBottom, h, o = {}) {
    if (!img) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const w = h * ratio;
    ctx.save();
    ctx.translate(x, zBottom - (o.extraY || 0));
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale((o.flip ? -1 : 1) * (o.scaleX || 1), o.scaleY || 1);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }

  _drawBuilding(ctx, b) {
    const img = this.images[b.sprite];
    this._drawSprite(ctx, img, b.x, b.z, b.h);
  }

  _drawProp(ctx, p) {
    const k = PROP_KINDS[p.kind];
    if (!k) return;
    const img = this.images[p.kind];
    if (p.kind === 'fence') {
      // 울타리: 가로 길이 고정 (h=78 → 약 152px 폭)
      this._drawSprite(ctx, img, p.x, p.z, k.h, { rot: p.rot || 0 });
      return;
    }
    if (p.kind === 'bridge') {
      // 나무다리: 살짝 떠 보이는 아치라 접지 그림자 없이 그림
      this._drawSprite(ctx, img, p.x, p.z, k.h);
      return;
    }
    let sway = 0;
    if (p.kind === 'tree_sakura' || p.kind === 'tree_green' || p.kind === 'tree_palm' || p.kind === 'flowers' || p.kind === 'bush') {
      sway = Math.sin(this.time * 1.3 + p.x * 0.012 + p.z * 0.01) * 0.012; // 아주 살짝 바람에 흔들림
    }
    this._drawSprite(ctx, img, p.x, p.z, k.h, { rot: sway });
  }

  _drawStar(ctx, s) {
    const t = this.time;
    const bob = Math.sin(t * 2.2 + s.id) * 5;
    const cy = s.z - STAR_HOVER - bob;
    const R = 26 + Math.sin(t * 3.1 + s.id * 1.7) * 2;
    ctx.save();
    // 바닥에 비치는 별빛
    const glow = ctx.createRadialGradient(s.x, cy, 2, s.x, cy, R * 2.6);
    glow.addColorStop(0, 'rgba(255,246,170,0.95)');
    glow.addColorStop(0.4, 'rgba(255,214,70,0.45)');
    glow.addColorStop(1, 'rgba(255,200,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s.x, cy, R * 2.6, 0, TAU); ctx.fill();
    // 5각 별
    ctx.translate(s.x, cy);
    ctx.rotate(Math.sin(t * 1.2 + s.id) * 0.18);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? R : R * 0.46;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g2 = ctx.createLinearGradient(0, -R, 0, R);
    g2.addColorStop(0, '#fff7b0'); g2.addColorStop(0.55, '#ffd23c'); g2.addColorStop(1, '#f09b12');
    ctx.fillStyle = g2; ctx.fill();
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#fffdf0'; ctx.stroke();
    // 반짝임 십자
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 5 + s.id);
    ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-R * 1.35, 0); ctx.lineTo(R * 1.35, 0); ctx.moveTo(0, -R * 1.35); ctx.lineTo(0, R * 1.35); ctx.stroke();
    ctx.restore();
  }

  _drawDino(ctx, d) {
    const def = d.def;
    const t = this.time + d.phase;
    const greet = d.greetT > 0;
    const ge = d.greetElapsed; // 인사 경과 시간
    // 숨쉬기 스쿼시&스트레치
    const breath = Math.sin(t * 2.0) * 0.022;
    let scaleY = 1 + breath, scaleX = 1 - breath * 0.7;
    let extraY = def.hover + Math.sin(t * 1.8) * (def.hover ? 7 : 0);
    let rot = 0;
    // 걷기 바운스 (대기 중 배회할 때)
    const wandering = (d.state === 'idle');
    const bounce = wandering ? Math.abs(Math.sin(t * 2.6)) * 6 : 0;
    extraY += bounce;
    if (wandering) rot = Math.sin(t * 2.6) * 0.035;
    // 먹기/고개 까딱 (가끔 스스로)
    const peck = wandering ? Math.max(0, Math.sin(t * 0.55)) : 0;
    rot += peck * 0.03;
    // 인사 깡총 (점점 높게 3~4번)
    if (greet) {
      const hop = Math.abs(Math.sin(ge * Math.PI * GREET_BOUNCE_HZ)) * (20 + 10 * Math.sin(ge * 1.2));
      extraY += hop;
      const st = Math.sin(ge * Math.PI * GREET_BOUNCE_HZ * 2) * 0.05;
      scaleY = 1 + st; scaleX = 1 - st;
      rot += Math.sin(ge * 9.4) * 0.05;
    }
    // 부드러운 하이라이트 (인사 중 살짝 밝아짐)
    if (greet) {
      ctx.save();
      const glow = ctx.createRadialGradient(d.x, d.z - def.h * 0.45, 10, d.x, d.z - def.h * 0.45, def.h * 0.95);
      glow.addColorStop(0, 'rgba(255,240,200,0.22)');
      glow.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(d.x, d.z - def.h * 0.45, def.h * 0.95, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (def.mode === 'glb') {
      // ---------- L4: 민호님 GLB 멀티앵글 투명 스프라이트 ----------
      const meta = this.glbMeta && this.glbMeta.models && this.glbMeta.models[def.glb];
      const img = meta && meta.imgs && meta.imgs[d.angleIdx];
      if (meta && img) {
        const sc = def.h / meta.h;
        const drawW = meta.w * sc, drawH = meta.h * sc;
        // 앵커(발밑 중심)를 (d.x, d.z) 에 맞춤 + 스쿼시/바운스는 발밑 기준
        ctx.save();
        ctx.translate(d.x, d.z - extraY);
        ctx.rotate(rot);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(img, -meta.anchorX * sc, -meta.anchorY * sc, drawW, drawH);
        ctx.restore();
      } else {
        // 매니페스트 미로드 시 대체 타원
        ctx.fillStyle = def.tint; ctx.beginPath(); ctx.ellipse(d.x, d.z - def.h * 0.4, def.h * 0.3, def.h * 0.4, 0, 0, TAU); ctx.fill();
      }
    } else {
      // ---------- L3: 2.5D 공룡 스프라이트 (좌우 플립) ----------
      this._drawSprite(ctx, this.images[def.sprite], d.x, d.z, def.h, {
        flip: d.flip, rot, extraY, scaleX, scaleY,
      });
    }
  }

  _drawCar(ctx, c) {
    const deg = (c.heading * 180) / Math.PI;
    const pick = carSpriteFor(deg);
    const img = this.images[pick.name];
    const H = 158; // 차 높이(세계 px) — 폭 약 190
    const air = c.jumpY;
    // 살짝 기우는 주행 자세
    const tilt = clamp(c.yawRate * 0.05 * Math.min(1, Math.abs(c.speed) / 150), -0.09, 0.09) * (c.speed >= 0 ? 1 : -1);
    this._drawSprite(ctx, img, c.x, c.z + 16, H, { flip: pick.flip, rot: tilt, extraY: air, scaleY: 1 + Math.min(0.08, Math.max(0, c.speed) / 4200) });
    // 경적 소리 파동
    if (this.hornCount > 0 && this._hornFxT > 0) {
      // (시각 효과는 particles/rings 로 대체)
    }
  }

  _drawLabel(ctx, x, y, text) {
    ctx.save();
    ctx.font = '900 22px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 30;
    ctx.globalAlpha = 0.92;
    roundRectPath(ctx, x - w / 2, y - 20, w, 40, 20);
    ctx.fillStyle = 'rgba(255,251,240,0.92)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
    ctx.fillStyle = '#5a3a1e';
    ctx.fillText(text, x, y + 1);
    ctx.restore();
  }

  _drawWorldParticles(ctx) {
    const t = this.time;
    for (const r of this.rings) {
      const k = r.life / r.maxLife;
      const rad = lerp(r.r0, r.r1, 1 - Math.pow(1 - k, 2));
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = '#fff3a0';
      ctx.lineWidth = 5 * (1 - k) + 1.5;
      ctx.beginPath(); ctx.ellipse(r.x, r.z - r.y + 6, rad, rad * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      const k = p.life / p.maxLife;
      if (p.type === 'dust') {
        ctx.save();
        ctx.globalAlpha = (1 - k) * 0.55;
        ctx.fillStyle = p.color + '0.85)';
        ctx.beginPath(); ctx.arc(p.x, p.z - p.y, p.size, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (p.type === 'mist') {
        ctx.save();
        ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI) * 0.42;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.z - p.y, p.size, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (p.type === 'spark') {
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.z - p.y);
        ctx.rotate(p.life * 6 + p.size);
        const s = p.size * (1 - k * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.32, -s * 0.32); ctx.lineTo(s, 0); ctx.lineTo(s * 0.32, s * 0.32);
        ctx.lineTo(0, s); ctx.lineTo(-s * 0.32, s * 0.32); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.32, -s * 0.32);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.type === 'heart') {
        const fade = k < 0.15 ? k / 0.15 : (k > 0.7 ? (1 - k) / 0.3 : 1);
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        ctx.translate(p.x + Math.sin(p.sway) * 10, p.z - p.y);
        ctx.rotate(p.rot + Math.sin(p.sway) * 0.18);
        const s = p.size * (0.7 + 0.45 * Math.min(1, k * 4));
        ctx.beginPath();
        ctx.moveTo(0, s * 0.42);
        ctx.bezierCurveTo(-s * 0.95, -s * 0.28, -s * 0.42, -s * 0.95, 0, -s * 0.38);
        ctx.bezierCurveTo(s * 0.42, -s * 0.95, s * 0.95, -s * 0.28, 0, s * 0.42);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, -s, 0, s);
        g.addColorStop(0, '#ffb3d1'); g.addColorStop(1, '#ff5c9a');
        ctx.fillStyle = g; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
        ctx.restore();
      }
    }
    void t;
  }

  _drawPetals(ctx, w, h) {
    if (this.overview) return;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const dt = 1 / 60;
    for (const p of this.petals) {
      p.x += (p.vx - 10) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
      if (p.x < -20) p.x = w + 20;
      if (p.x > w + 20) p.x = -20;
      ctx.save();
      ctx.translate(p.x + Math.sin(this.time * 1.5 + p.seed) * 16, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.a;
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- 전체 배치(점검) 렌더 ----------
  _drawOverviewWorld(ctx) {
    ctx.save();
    // 주행 경계
    ctx.strokeStyle = 'rgba(255,210,40,0.95)';
    ctx.lineWidth = 6; ctx.setLineDash([24, 16]);
    const B = WORLD.bounds;
    ctx.strokeRect(B.x0, B.z0, B.x1 - B.x0, B.z1 - B.z0);
    ctx.setLineDash([]);
    // 해안 주행 경계선
    ctx.strokeStyle = 'rgba(255,210,40,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let z = B.z0; z <= B.z1; z += 40) { const x = shoreX(z) - WORLD.seaMargin; if (z === B.z0) ctx.moveTo(x, z); else ctx.lineTo(x, z); }
    ctx.stroke();
    // 모든 소품/건물 (Y-정렬)
    const items = [];
    for (const b of BUILDINGS) items.push({ kind: 'building', ref: b, sortY: b.z });
    for (const p of PROPS) items.push({ kind: 'prop', ref: p, sortY: p.z });
    for (const s of this.stars) if (!s.collected) items.push({ kind: 'star', ref: s, sortY: s.z });
    for (const d of this.dinos) items.push({ kind: 'dino', ref: d, sortY: d.z });
    items.sort((a, b) => a.sortY - b.sortY);
    for (const it of items) {
      if (it.kind === 'building') this._drawBuilding(ctx, it.ref);
      else if (it.kind === 'prop') this._drawProp(ctx, it.ref);
      else if (it.kind === 'star') this._drawStar(ctx, it.ref);
      else if (it.kind === 'dino') this._drawDino(ctx, it.ref);
    }
    // 차
    this._drawCar(ctx, this.car);
    // 충돌 경계(빨간 원) · 공룡 인사 반경(초록 원) · 별 반경(파란 원)
    for (const o of this.obstacles) {
      ctx.strokeStyle = 'rgba(255,60,60,0.95)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(o.x, o.z, o.r + CAR.radius, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,60,60,0.16)'; ctx.fill();
    }
    for (const d of this.dinos) {
      ctx.strokeStyle = 'rgba(30,170,70,0.95)'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(d.x, d.z, d.def.greetRadius, 0, TAU); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const s of STARS) {
      ctx.strokeStyle = s.collected ? 'rgba(140,140,140,0.8)' : 'rgba(40,120,255,0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(s.x, s.z, STAR_RADIUS, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#124'; ctx.font = '900 26px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(s.id), s.x, s.z - 70);
    }
    // 범례 (월드 좌표 상단, HUD 바로 아래)
    ctx.font = '900 32px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
    const legend = '빨간 원 = 충돌 경계(장애물+차 반지름)  ·  초록 점선 = 공룡 인사 반경  ·  파란 원 = 별 획득 반경(64)  ·  노란 점선 = 주행 경계';
    const lw = ctx.measureText(legend).width + 60;
    roundRectPath(ctx, WORLD.w / 2 - lw / 2, 146, lw, 56, 28);
    ctx.fillStyle = 'rgba(40,30,20,0.78)'; ctx.fill();
    ctx.fillStyle = '#fff6e0'; ctx.fillText(legend, WORLD.w / 2, 184);
    ctx.restore();
  }

  // ---------- 원형 미니맵 (좌표 일치: worldToMap) ----------
  drawMinimap() {
    const mc = this.minimapCanvas;
    if (!mc) return;
    const mctx = mc.getContext('2d');
    const S = MAP.size, cx = MAP.cx, cy = MAP.cy, R = 74;
    mctx.clearRect(0, 0, S, S);
    mctx.save();
    mctx.beginPath(); mctx.arc(cx, cy, R, 0, TAU); mctx.clip();
    mctx.drawImage(this.minimapBase, 0, 0);
    // 별
    for (const s of STARS) {
      if (s.collected) continue;
      const p = worldToMap(s.x, s.z);
      const tw = 2.6 + Math.sin(this.time * 5 + s.id) * 0.7;
      mctx.fillStyle = '#ffe14a'; mctx.strokeStyle = '#b26900'; mctx.lineWidth = 1.4;
      mctx.beginPath(); mctx.arc(p.px, p.py, tw + 1.6, 0, TAU); mctx.fill(); mctx.stroke();
    }
    // 공룡
    for (const d of this.dinos) {
      const p = worldToMap(d.x, d.z);
      mctx.fillStyle = d.def.tint; mctx.strokeStyle = 'rgba(255,255,255,0.9)'; mctx.lineWidth = 1.5;
      mctx.beginPath(); mctx.arc(p.px, p.py, d.def.mode === 'glb' ? 4.4 : 3.4, 0, TAU); mctx.fill(); mctx.stroke();
      if (d.greetT > 0) {
        mctx.strokeStyle = '#ff6fa8'; mctx.lineWidth = 2;
        mctx.beginPath(); mctx.arc(p.px, p.py, 7 + 2 * Math.sin(this.time * 8), 0, TAU); mctx.stroke();
      }
    }
    // 탐험차 (진행 방향 삼각형)
    const cp = worldToMap(this.car.x, this.car.z);
    mctx.save();
    mctx.translate(cp.px, cp.py);
    mctx.rotate(Math.PI - this.car.heading); // 화면 위쪽(-y)이 heading 0(아래) 기준 반대 → 회전 보정
    mctx.fillStyle = '#2fd07a'; mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 1.8;
    mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(5.4, 6); mctx.lineTo(0, 3); mctx.lineTo(-5.4, 6); mctx.closePath();
    mctx.fill(); mctx.stroke();
    mctx.restore();
    mctx.restore();
    // 테두리 링
    mctx.strokeStyle = 'rgba(255,255,255,0.95)'; mctx.lineWidth = 4;
    mctx.beginPath(); mctx.arc(cx, cy, R - 1, 0, TAU); mctx.stroke();
  }

  // ---------- 상태 ----------
  getStarPositions() {
    return this.stars.map((s) => ({ id: s.id, x: s.x, z: s.z, collected: s.collected, hint: s.hint }));
  }
  getObstacles() { return this.obstacles.map((o) => ({ ...o })); }
  getDinoStates() {
    return this.dinos.map((d) => ({
      id: d.def.id, name: d.def.name, mode: d.def.mode, x: +d.x.toFixed(1), z: +d.z.toFixed(1),
      state: d.state, greetT: +d.greetT.toFixed(2), greetCount: d.greetCount, greetReason: d.greetReason,
      greetCooldown: +d.greetCooldown.toFixed(2), angleIdx: d.angleIdx, flip: d.flip,
      greetRadius: d.def.greetRadius, lookRadius: d.def.lookRadius, hornRadius: d.def.hornRadius,
    }));
  }
  getState() {
    const c = this.car;
    const ratio = clamp(Math.abs(c.speed) / CAR.maxForward, 0, 1);
    const info = this.sound && this.sound.getInfo ? this.sound.getInfo() : {};
    return {
      frame: this.frame, time: +this.time.toFixed(2),
      x: +c.x.toFixed(2), z: +c.z.toFixed(2), heading: +c.heading.toFixed(3),
      speed: +c.speed.toFixed(2), yawRate: +c.yawRate.toFixed(3),
      jumpY: +c.jumpY.toFixed(1), onGround: c.onGround,
      carSprite: carSpriteFor((c.heading * 180) / Math.PI),
      input: { ...this.input },
      starsCollected: this.collected.size, collectedStars: Array.from(this.collected).sort((a, b) => a - b), totalStars: STAR_TOTAL,
      dinos: this.getDinoStates(),
      hornCount: this.hornCount, jumpCount: this.jumpCount, returns: this.returns, unstickCount: this.unstickCount,
      safePos: { ...this.safePos },
      cam: { x: +this.cam.x.toFixed(1), z: +this.cam.z.toFixed(1), zoom: +this.zoom.toFixed(3) },
      zone: zoneFor(c.x, c.z),
      burstActive: this.burstActive,
      particleCount: this.particles.length,
      lastVoice: this.lastVoice, lastHorn: this.lastHorn,
      muted: this.muted, disposed: this.disposed,
      assetsReady: this.assetsReady, spritesLoaded: this.spritesLoaded,
      glbMode: 'multi-angle GLB transparent sprite cache (8 angles, Three.js GLTFLoader)',
      engineAudio: { ...(info.engineState || {}), hasEngine: !!info.hasEngine, hasCtx: !!info.hasCtx, ctxState: info.state, unlocked: this.audioUnlocked, hornPeak: info.hornPeak || 0, hasLimiter: !!info.hasLimiter },
      drawCalls: this._drawCount || 0,
      isOverview: this.overview,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('keydown', this._keyDown);
    window.removeEventListener('keyup', this._keyUp);
    window.removeEventListener('resize', this._onResize);
    try { this._saveProgress(); } catch (_) { /* noop */ }
    try { this.sound.dispose(); } catch (_) { /* noop */ }
    try { if (this.voiceAudio) { this.voiceAudio.pause(); } } catch (_) { /* noop */ }
  }
}

// ============================================================
// 지형 페인트 (한 번만: 2400 × 1600 오프스크린)
// ============================================================
function tracePolyline(ctx, pts, closed) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  if (closed) ctx.closePath();
}

function paintTerrain(ctx) {
  const W = WORLD.w, H = WORLD.h;
  const rnd = mulberry32(20261228);
  const TOP = WORLD.horizonZ - 8; // 지형은 z >= 222 부터 (그 위 z<222 는 투명 → L1 원경 화산이 보임)
  ctx.clearRect(0, 0, W, H);

  // 0) 지형 본체는 TOP 아래만 그려서 위쪽을 비워 둡니다 (L1 패럴랙스가 비쳐 보이도록)
  ctx.save();
  ctx.beginPath(); ctx.rect(0, TOP, W, H - TOP); ctx.clip();

  // 1) 잔디 바탕
  let g = ctx.createLinearGradient(0, TOP, 0, H);
  g.addColorStop(0, '#8fd96f');
  g.addColorStop(0.45, '#86d168');
  g.addColorStop(1, '#79c65e');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP, W, H - TOP);
  // 부드러운 잔디 결 (밝/어두운 큰 덩어리)
  for (let i = 0; i < 170; i++) {
    const x = rnd() * W, y = 250 + rnd() * (H - 250);
    const rx = 70 + rnd() * 190, ry = rx * (0.4 + rnd() * 0.3);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,200,0.07)' : 'rgba(50,130,50,0.07)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rnd() * 3, 0, TAU); ctx.fill();
  }
  // 잔디 풀결 (짧은 선)
  ctx.strokeStyle = 'rgba(40,110,40,0.16)';
  ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const x = rnd() * W, y = 260 + rnd() * (H - 270);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 8, y - 8 - rnd() * 8); ctx.stroke();
  }
  ctx.lineCap = 'butt';

  // 2) 북쪽 화산 능선 띠 (z 222..300) — 지평선 밴드와 맞닿는 능선 가장자리
  g = ctx.createLinearGradient(0, TOP, 0, 320);
  g.addColorStop(0, '#3f7f52');
  g.addColorStop(0.45, '#55995a');
  g.addColorStop(1, '#79c361');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP, W, 300 - TOP);
  // 능선 아래 완만한 둥근 숲 능선들 (물결 경계)
  for (let x = -40; x < W + 80; x += 96) {
    const r = 48 + 26 * Math.sin(x * 0.011) + 12 * Math.cos(x * 0.027);
    ctx.fillStyle = '#7cc75f';
    ctx.beginPath(); ctx.arc(x, 292, r, 0, TAU); ctx.fill();
  }
  // 능선 위 바위 결
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = 240 + rnd() * 44;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,240,0.09)' : 'rgba(30,70,50,0.14)';
    ctx.beginPath(); ctx.ellipse(x, y, 24 + rnd() * 46, 10 + rnd() * 16, 0, 0, TAU); ctx.fill();
  }

  // 3) 에메랄드 바다 (동쪽)
  g = ctx.createLinearGradient(1980, 0, 2400, 0);
  g.addColorStop(0, '#7eead6');
  g.addColorStop(0.35, '#3cc6d6');
  g.addColorStop(1, '#1a93c8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(shoreX(0), 0);
  for (let z = 0; z <= H; z += 20) ctx.lineTo(shoreX(z), z);
  ctx.lineTo(W, H); ctx.lineTo(W, 0); ctx.closePath();
  ctx.fill();
  // 잔잔한 물결 줄무늬
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
  for (let i = 0; i < 42; i++) {
    const z = rnd() * H; const x = shoreX(z) + 30 + rnd() * 160; const len = 26 + rnd() * 40;
    ctx.beginPath(); ctx.moveTo(x, z); ctx.quadraticCurveTo(x + len / 2, z - 6, x + len, z); ctx.stroke();
  }

  // 4) 모래사장 (해안선 안쪽 165px)
  g = ctx.createLinearGradient(2020, 0, 2320, 0);
  g.addColorStop(0, '#f4e0a6');
  g.addColorStop(0.8, '#f9e9b8');
  g.addColorStop(1, '#e9d296');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let z = 0; z <= H; z += 20) { const x = shoreX(z) - 165; if (z === 0) ctx.moveTo(x, z); else ctx.lineTo(x, z); }
  for (let z = H; z >= 0; z -= 20) ctx.lineTo(shoreX(z) + 8, z);
  ctx.closePath(); ctx.fill();
  // 젖은 모래 + 흰 포말
  ctx.strokeStyle = 'rgba(210,180,120,0.55)'; ctx.lineWidth = 22;
  ctx.beginPath(); for (let z = 0; z <= H; z += 20) { const x = shoreX(z) - 6; if (z === 0) ctx.moveTo(x, z); else ctx.lineTo(x, z); } ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 9;
  ctx.beginPath(); for (let z = 0; z <= H; z += 20) { const x = shoreX(z) + 2; if (z === 0) ctx.moveTo(x, z); else ctx.lineTo(x, z); } ctx.stroke();
  // 모래 알갱이 점
  for (let i = 0; i < 240; i++) {
    const z = rnd() * H; const x = shoreX(z) - 160 + rnd() * 150;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(170,130,70,0.25)';
    ctx.beginPath(); ctx.arc(x, z, 1.6 + rnd() * 1.6, 0, TAU); ctx.fill();
  }

  // 5) 강 (폭포 → 나무다리 → 서쪽 숲)
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePolyline(ctx, RIVER.pts, false);
  ctx.strokeStyle = '#3b9aa6'; ctx.lineWidth = RIVER.half * 2 + 12; ctx.stroke();
  const rg = ctx.createLinearGradient(0, 140, 0, 700);
  rg.addColorStop(0, '#7be6e2'); rg.addColorStop(0.5, '#55cfd3'); rg.addColorStop(1, '#48bfc9');
  ctx.strokeStyle = rg; ctx.lineWidth = RIVER.half * 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 8; ctx.setLineDash([30, 44]); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';

  // 6) 도로
  for (const road of ROADS) paintRoad(ctx, road);

  // 7) 마을 광장 (둥근 돌 광장 + 별 모양 모자이크)
  paintPlaza(ctx);

  ctx.restore(); // TOP 아래 클립 끝

  // 8) 북쪽 능선 실루엣 (둥근 봉우리 물결) — z≈205~255 사이로 살랑살랑, 그 위는 투명(원경 보임)
  for (let x = -70; x < W + 90; x += 104) {
    if (Math.abs(x - 930) < 115) continue; // 폭포·강이 흘러나오는 계곡 입구는 비움
    const r = 44 + 20 * Math.sin(x * 0.012 + 0.6) + 9 * Math.cos(x * 0.031);
    ctx.fillStyle = '#4d8f58';
    ctx.beginPath(); ctx.arc(x, 258, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6cb662';
    ctx.beginPath(); ctx.arc(x + 18, 268, r * 0.72, 0, TAU); ctx.fill();
  }
}

function paintRoad(ctx, road) {
  const half = road.width / 2;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePolyline(ctx, road.pts, road.closed);
  if (road.kind === 'asphalt') {
    ctx.strokeStyle = '#6d727c'; ctx.lineWidth = road.width + 16; ctx.stroke();
    ctx.strokeStyle = '#9396a0'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 6; ctx.setLineDash([38, 36]);
    ctx.stroke();
    ctx.setLineDash([]);
    // 도로 가장자리 밝은 띠
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = road.width - 18; ctx.stroke();
  } else if (road.kind === 'dirt') {
    ctx.strokeStyle = '#b58a52'; ctx.lineWidth = road.width + 12; ctx.stroke();
    ctx.strokeStyle = '#dcb37b'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,205,0.35)'; ctx.lineWidth = road.width - 26; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,80,40,0.28)';
    ctx.lineWidth = 5; ctx.setLineDash([20, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // boardwalk (해변 산책로)
    ctx.strokeStyle = '#9c6e3c'; ctx.lineWidth = road.width + 12; ctx.stroke();
    ctx.strokeStyle = '#d8a66a'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,200,0.3)'; ctx.lineWidth = road.width - 22; ctx.stroke();
    // 널빤지 이음매 (경로를 따라 수직 짧은 선)
    ctx.strokeStyle = 'rgba(110,70,30,0.35)'; ctx.lineWidth = 3.5;
    const pts = road.pts;
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      acc += len;
      if (acc > 28) {
        acc = 0;
        const nx = -dz / len, nz = dx / len;
        const px = a[0], pz = a[1];
        ctx.beginPath();
        ctx.moveTo(px + nx * (half - 4), pz + nz * (half - 4));
        ctx.lineTo(px - nx * (half - 4), pz - nz * (half - 4));
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function paintPlaza(ctx) {
  const cx = PLAZA.x, cz = PLAZA.z, r = PLAZA.r;
  ctx.save();
  // 바깥 테두리 돌
  ctx.fillStyle = '#c9b592';
  ctx.beginPath(); ctx.arc(cx, cz, r + 12, 0, TAU); ctx.fill();
  // 광장 돌바닥
  const g = ctx.createRadialGradient(cx - 40, cz - 50, 20, cx, cz, r);
  g.addColorStop(0, '#f3e9d4'); g.addColorStop(1, '#e3d4b6');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cz, r, 0, TAU); ctx.fill();
  // 방사형 돌눈금
  ctx.strokeStyle = 'rgba(170,140,100,0.4)'; ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 46, cz + Math.sin(a) * 46); ctx.lineTo(cx + Math.cos(a) * (r - 10), cz + Math.sin(a) * (r - 10)); ctx.stroke();
  }
  // 동그란 돌 테두리 링
  ctx.strokeStyle = 'rgba(170,140,100,0.5)'; ctx.lineWidth = 4;
  for (const rr of [70, 118, r - 14]) { ctx.beginPath(); ctx.arc(cx, cz, rr, 0, TAU); ctx.stroke(); }
  // 가운데 황금 별 모자이크
  ctx.save();
  ctx.translate(cx, cz);
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 === 0 ? 50 : 21;
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const sg = ctx.createLinearGradient(0, -50, 0, 50);
  sg.addColorStop(0, '#ffe58a'); sg.addColorStop(1, '#f2a531');
  ctx.fillStyle = sg; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#fffaf0'; ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function paintMinimapBase(ctx) {
  const S = MAP.size, cx = MAP.cx, cy = MAP.cy, R = 74, sc = MAP.scale;
  const wx = (x) => cx + (x - MAP.w / 2) * sc;
  const wz = (z) => cy + (z - MAP.h / 2) * sc;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  // 바탕: 바다
  ctx.fillStyle = '#2fb4d4'; ctx.fillRect(0, 0, S, S);
  // 육지(잔디)
  ctx.fillStyle = '#7fce62';
  ctx.fillRect(wx(0), wz(0), MAP.w * sc, MAP.h * sc);
  // 북쪽 능선
  ctx.fillStyle = '#5a9d5c'; ctx.fillRect(wx(0), wz(0), MAP.w * sc, 300 * sc);
  // 모래사장
  ctx.fillStyle = '#f4e0a4';
  ctx.beginPath();
  for (let z = 0; z <= MAP.h; z += 80) { const x = shoreX(z) - 165; if (z === 0) ctx.moveTo(wx(x), wz(z)); else ctx.lineTo(wx(x), wz(z)); }
  for (let z = MAP.h; z >= 0; z -= 80) ctx.lineTo(wx(shoreX(z)), wz(z));
  ctx.closePath(); ctx.fill();
  // 강
  ctx.strokeStyle = '#55cfd3'; ctx.lineWidth = RIVER.half * 2 * sc; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePolyline(ctx, RIVER.pts.map((p) => [wx(p[0]), wz(p[1])]), false); ctx.stroke();
  // 도로
  for (const road of ROADS) {
    tracePolyline(ctx, road.pts.map((p) => [wx(p[0]), wz(p[1])]), road.closed);
    ctx.strokeStyle = road.kind === 'asphalt' ? '#7f838d' : road.kind === 'boardwalk' ? '#c9995f' : '#d9b27a';
    ctx.lineWidth = Math.max(2.6, road.width * sc);
    ctx.stroke();
  }
  // 광장
  ctx.fillStyle = '#eadfc8'; ctx.beginPath(); ctx.arc(wx(PLAZA.x), wz(PLAZA.z), PLAZA.r * sc, 0, TAU); ctx.fill();
  // 건물 표시
  for (const b of BUILDINGS) {
    ctx.fillStyle = b.id === 'hospital' ? '#ff6b6b' : b.id === 'garage' ? '#c98a3a' : b.id === 'fire' ? '#e0352b' : '#3d8ee0';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    const bw = Math.max(5, 150 * sc), bh = Math.max(5, 120 * sc);
    const mx = wx(b.x + b.hit.dx), mz = wz(b.z + b.hit.dz);
    ctx.beginPath(); roundRectPath(ctx, mx - bw / 2, mz - bh / 2, bw, bh, 2.5); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
