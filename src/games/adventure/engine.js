// GAME 02 공룡 자동차 대모험 — 1단계 기본 공룡섬 3D 엔진
// 빨간 스포츠카(레이서 cars3d 재사용) · 부드러운 가속/자연 감속 · 속도 연동 좌우 회전 · 후진 조향
// 부드러운 슬라이딩 충돌 · 자동 끼임 탈출 · 마지막 안전 위치 · 황금 별 10개 · 공룡 2종 상호작용 · 원형 미니맵
import { THREE, disposeTree } from '../racer/util3d.js';
import { buildCar } from '../racer/cars3d.js';
import { RacerSound } from '../racer/sound.js';
import { buildAdventureWorld, makeHeartTexture } from './world3d.js';
import { buildBrachio, buildTrike, setEyelids } from './dinos3d.js';
import {
  WORLD, CAR_START, CAR, STARS, STAR_TOTAL, STAR_RADIUS, DINO_DEFS, GREET_TIME, GREET_COOLDOWN, BLINK_TIME,
  BUILDINGS, FOUNTAIN, PLAZA, DRIVEWAY, DISPLAY, GATES, HILLS, BIG_ROCKS,
  obstacleList, nearestRoad, headingForDir, worldToMap, mapToWorld, roadPoint, MAP,
} from './data.js';

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.arc(16, 16, 15, 0, Math.PI * 2); x.fill();
  return new THREE.CanvasTexture(c);
}

function normAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

const STUCK_LIMIT = 1.4;

export class AdventureEngine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
    this.disposed = false;
    this.meta = opts.meta || {};
    const adv = (this.meta && this.meta.adventure) || {};

    // 상태
    this.time = 0;
    this.elapsed = 0;
    this.frame = 0;
    this.timeScale = 1;
    this.cameraMode = 'chase';
    this.distance = 0;
    this.bumpCount = 0;
    this.hornCount = 0;
    this.hornT = 0;
    this.unstickCount = 0;
    this.stuckTime = 0;
    this.unstickCooldown = 0;
    this.returns = 0;
    this.voiceCount = 0;
    this.lastVoice = null;
    this._bumpCooldown = 0;
    this._standeeCool = 0;
    this._persistQueue = Promise.resolve();
    this.greetedIds = Array.isArray(adv.greeted) ? adv.greeted.slice() : [];

    // 수집한 별 (저장된 ID는 다시 먹지 않음)
    this.collected = new Set();
    for (const id of (Array.isArray(adv.collectedStars) ? adv.collectedStars : [])) {
      const n = Number(id);
      if (Number.isInteger(n) && n >= 1 && n <= STAR_TOTAL) this.collected.add(n);
    }

    // 음소거
    this.muted = !!opts.muted;
    try { this.muted = localStorage.getItem('sian:adventure-muted') === '1'; } catch (_) { /* noop */ }

    // 입력
    this.input = { forward: false, backward: false, left: false, right: false };
    this.keys = { forward: false, backward: false, left: false, right: false };

    // 자동차 상태 (저장된 안전 위치에서 이어하기)
    const savedPos = this._validSavedPos(adv.pos) ? adv.pos : CAR_START;
    this.carState = {
      x: Number(savedPos.x), z: Number(savedPos.z), heading: Number(savedPos.heading),
      speed: 0, steer: 0, yawRate: 0,
    };
    this.safePos = { x: +this.carState.x.toFixed(2), z: +this.carState.z.toFixed(2), heading: +this.carState.heading.toFixed(3) };
    this._safeTimer = 0;

    // 장애물
    this.colliders = obstacleList();

    // ---------- 렌더러 ----------
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMappingExposure = 1.08;

    // ---------- 장면 ----------
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xd2efff, 150, 340);
    this.scene.background = new THREE.Color(0xbfe6ff);
    this.world = buildAdventureWorld({ completedDinos: opts.completedDinos || [] });
    this.scene.add(this.world.group);

    this.hemi = new THREE.HemisphereLight(0xe8f7ff, 0xa6d47c, 1.25);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d2, 2.35);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -34; this.sun.shadow.camera.right = 34;
    this.sun.shadow.camera.top = 34; this.sun.shadow.camera.bottom = -34;
    this.sun.shadow.camera.near = 2; this.sun.shadow.camera.far = 140;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // ---------- 자동차 (레이서 빨간 스포츠카 재사용) ----------
    this.car = buildCar('sport');
    this.car.group.scale.set(1.0, 1.0, 1.0);
    this.scene.add(this.car.group);

    this.blobShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.9, 24),
      new THREE.MeshBasicMaterial({ color: 0x1a1420, transparent: true, opacity: 0.22, depthWrite: false })
    );
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.scale.set(1.25, 0.85, 1);
    this.scene.add(this.blobShadow);

    // ---------- 별 획득 반짝임 파티클 ----------
    this._burstCount = 36;
    this._burstPos = new Float32Array(this._burstCount * 3);
    this._burstVel = new Float32Array(this._burstCount * 3);
    this._burstLife = new Float32Array(this._burstCount);
    for (let i = 0; i < this._burstCount; i++) { this._burstPos[i * 3 + 1] = -999; this._burstLife[i] = 0; }
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', new THREE.BufferAttribute(this._burstPos, 3));
    this._burstMat = new THREE.PointsMaterial({ color: 0xffd23f, size: 0.75, map: makeDotTexture(), transparent: true, depthWrite: false, sizeAttenuation: true });
    this._burstPoints = new THREE.Points(bgeo, this._burstMat);
    this._burstPoints.frustumCulled = false;
    this.scene.add(this._burstPoints);
    this._burstNext = 0;
    this._burstActive = 0;

    // ---------- 별 ----------
    this.stars = STARS.map((s) => ({ ...s, collected: this.collected.has(s.id) }));
    this.world.updateStars(0, this.collected);

    // ---------- 공룡 2종 ----------
    this.dinos = DINO_DEFS.map((def) => this._makeDino(def));

    // ---------- 하트 스프라이트 풀 ----------
    this.heartTex = makeHeartTexture();
    this.heartSprites = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({ map: this.heartTex, transparent: true, depthWrite: false, opacity: 1 });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.scale.set(1.5, 1.5, 1);
      sp.userData = { active: false, life: 0, phase: i * 1.3, dinoId: null };
      this.scene.add(sp);
      this.heartSprites.push(sp);
    }

    // ---------- 소리 ----------
    this.sound = new RacerSound();
    this.sound.setMuted(this.muted);
    this.voiceAudio = new Audio();
    this.voiceAudio.preload = 'auto';
    this.voiceAudio.setAttribute('playsinline', '');

    // ---------- 카메라 ----------
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 900);
    this._camPos = new THREE.Vector3();
    this._lookPos = new THREE.Vector3();
    this._updateCamera(0, true);

    // ---------- 미니맵 ----------
    this.mapCanvas = opts.minimapCanvas || null;
    this.mapCtx = this.mapCanvas ? this.mapCanvas.getContext('2d') : null;
    this._drawMapBg();

    // ---------- 리사이즈 · 입력 ----------
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(canvas.parentElement);
    }
    this.resize();

    this._onKeyDown = (e) => {
      if (e.repeat) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { this.keys.forward = true; e.preventDefault(); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { this.keys.backward = true; e.preventDefault(); }
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { this.keys.left = true; e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { this.keys.right = true; e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'h' || e.key === 'H') { e.preventDefault(); this.horn(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); this.returnToSafe(); }
    };
    this._onKeyUp = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.keys.forward = false;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.keys.backward = false;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // 시작 위치 배치 + 첫 프레임
    this._updateCarVisual(0);
    this._wheelSpin(0);

    this._last = performance.now();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);

    // 오디오 잠금 해제 (화면 진입은 버튼 클릭 제스처 안)
    try { this.sound.unlock(); this.sound.startEngine(); } catch (_) { /* noop */ }
    this.drawMinimap();
  }

  _validSavedPos(pos) {
    if (!pos || typeof pos !== 'object') return false;
    const x = Number(pos.x), z = Number(pos.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (Math.hypot(x, z) > WORLD.driveR - 1) return false;
    for (const o of obstacleList()) if (Math.hypot(x - o.x, z - o.z) < o.r + CAR.radius + 0.4) return false;
    return true;
  }

  // ---------- 공룡 생성 ----------
  _makeDino(def) {
    const model = def.id === 'brachio' ? buildBrachio() : buildTrike();
    if (def.id === 'brachio') model.group.scale.setScalar(0.78);
    this.scene.add(model.group);
    const d = {
      def, model, group: model.group,
      x: def.home.x, z: def.home.z, heading: 0,
      theta: def.id === 'brachio' ? 0.9 : 2.2,
      state: 'walk', cycleT: 0,
      walkPhase: 0, movingAmt: 0,
      lookYaw: 0, targetLook: 0, sawCar: false,
      greetT: 0, greetCooldown: 0, greetCount: 0, greetReason: null, didSecondBlink: false,
      blinkT: 0, blinkCount: 0, idleBlink: 2.2 + (def.id === 'brachio' ? 0 : 1.4),
      heartTimer: 0, heartsEmitted: 0, heartsActive: 0,
      grazeAmt: 0, grazeCount: 0, restAmt: 0, restCount: 0,
      lastVoice: null, hopY: 0, hopT: 0,
    };
    // 시작 위치
    const p = this._dinoPathPoint(d, d.theta);
    d.x = p.x; d.z = p.z; d.heading = p.heading;
    d.group.position.set(d.x, 0, d.z);
    d.group.rotation.y = d.heading;
    return d;
  }

  _dinoPathPoint(d, theta) {
    const def = d.def;
    if (def.id === 'brachio') {
      const x = def.home.x + Math.cos(theta) * def.rx;
      const z = def.home.z + Math.sin(theta) * def.rz;
      const tx = -Math.sin(theta) * def.rx, tz = Math.cos(theta) * def.rz;
      return { x, z, heading: headingForDir(tx, tz) };
    }
    const x = def.home.x + Math.cos(theta) * def.radius;
    const z = def.home.z + Math.sin(theta) * def.radius;
    const tx = -Math.sin(theta), tz = Math.cos(theta);
    return { x, z, heading: headingForDir(tx, tz) };
  }

  resize() {
    if (this.disposed || !this.renderer) return;
    const parent = this.canvas.parentElement;
    let w = parent ? parent.clientWidth : window.innerWidth;
    let h = parent ? parent.clientHeight : window.innerHeight;
    if (!w || !h) { w = window.innerWidth || 1280; h = window.innerHeight || 800; }
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._w = w; this._h = h;
  }

  // ---------- 조작 API ----------
  setDrive(which, down) {
    if (which === 'forward' || which === 'backward' || which === 'left' || which === 'right') {
      this.input[which] = !!down;
      // v3.0.1: 첫 버튼 터치(사용자 제스처)에서 엔진 "부웅~" 소리를 확실히 시작
      if (down && !this.muted) { try { this.sound.startEngine(); } catch (_) { /* noop */ } }
    }
  }
  clearInput() {
    this.input.forward = this.input.backward = this.input.left = this.input.right = false;
    this.keys.forward = this.keys.backward = this.keys.left = this.keys.right = false;
  }
  _inputForward() { return this.input.forward || this.keys.forward; }
  _inputBackward() { return this.input.backward || this.keys.backward; }
  _inputLeft() { return this.input.left || this.keys.left; }
  _inputRight() { return this.input.right || this.keys.right; }

  setTimeScale(k) { this.timeScale = Math.max(0.1, Math.min(8, Number(k) || 1)); }

  setMuted(m) {
    this.muted = !!m;
    try { localStorage.setItem('sian:adventure-muted', this.muted ? '1' : '0'); } catch (_) { /* noop */ }
    this.sound.setMuted(this.muted);
    if (this.muted) { try { this.voiceAudio.pause(); } catch (_) { /* noop */ } }
    else if (!this.disposed) { try { this.sound.startEngine(); } catch (_) { /* noop */ } }
    return this.muted;
  }

  unlockAudio() {
    try {
      const ok = this.sound.unlock();
      // v3.0.1: 제스처 안에서 오디오 잠금을 풀면서 엔진 사운드도 (꺼져 있으면) 시작
      if (!this.muted) this.sound.startEngine();
      return ok;
    } catch (_) { return false; }
  }

  setCameraMode(mode) {
    this.cameraMode = mode === 'overview' ? 'overview' : 'chase';
    this.photoCamera = null;
    if (this.cameraMode === 'chase') this._updateCamera(0, true);
    return this.cameraMode;
  }

  // 미리보기/검수용 자유 카메라 (게임 조작에는 영향 없음)
  setPhotoCamera(px, py, pz, tx, ty, tz) {
    this.photoCamera = { pos: [px, py, pz], target: [tx, ty, tz] };
    this.cameraMode = 'photo';
    this.camera.position.set(px, py, pz);
    this.camera.lookAt(tx, ty, tz);
    return this.cameraMode;
  }

  // 테스트/미리보기용 순간 이동
  setPosition(x, z, heading = this.carState.heading, { safe = false } = {}) {
    const c = this.carState;
    c.x = Number(x); c.z = Number(z); c.heading = Number(heading);
    c.speed = 0; c.steer = 0; c.yawRate = 0;
    this.stuckTime = 0;
    if (safe) this.safePos = { x: +c.x.toFixed(2), z: +c.z.toFixed(2), heading: +c.heading.toFixed(3) };
    this._updateCamera(0, true);
    this._updateCarVisual(0);
    this.drawMinimap();
    return this.getState();
  }

  // ---------- 주행 ----------
  _updateCar(dt) {
    if (dt <= 0) return;
    const c = this.carState;
    const fwd = this._inputForward();
    const back = this._inputBackward();
    const throttleF = fwd && !back;
    const throttleB = back && !fwd;
    let speed = c.speed;

    if (throttleF) {
      if (speed < 0) speed += CAR.brake * dt;
      else speed = Math.min(CAR.maxForward, speed + CAR.accel * dt * (1 - 0.42 * (speed / CAR.maxForward)));
    } else if (throttleB) {
      if (speed > 0) speed -= CAR.brake * dt;
      else speed = Math.max(-CAR.maxReverse, speed - CAR.accel * 0.78 * dt);
    } else {
      // 버튼을 놓으면 자연스럽게 감속
      speed *= Math.exp(-dt * CAR.drag);
      if (Math.abs(speed) < 0.06) speed = 0;
    }

    // 좌우 회전 (속도 연동 · 정지 시 제자리 회전 없음 · 후진 중에도 방향 전환)
    const steerInput = (this._inputRight() ? 1 : 0) - (this._inputLeft() ? 1 : 0);
    c.steer += (steerInput - c.steer) * Math.min(1, dt * 8.5);
    const spdFactor = Math.min(1, Math.abs(speed) / CAR.steerSpeedRef);
    const dirSign = speed >= 0 ? 1 : -1;
    c.yawRate = -c.steer * CAR.maxYawRate * spdFactor * dirSign;
    c.heading += c.yawRate * dt;
    c.heading = normAngle(c.heading);

    const fx = -Math.sin(c.heading), fz = -Math.cos(c.heading);
    const beforeX = c.x, beforeZ = c.z;
    let nx = c.x + fx * speed * dt;
    let nz = c.z + fz * speed * dt;

    // 장애물과 부드러운 슬라이딩 충돌 (원 밖으로 밀어내고 접선 방향 이동은 유지)
    let hit = null;
    for (const o of this.colliders) {
      const dx = nx - o.x, dz = nz - o.z;
      const rr = o.r + CAR.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.0001;
        const nX = dx / d, nZ = dz / d;
        nx = o.x + nX * rr;
        nz = o.z + nZ * rr;
        const into = fx * nX + fz * nZ; // < 0 이면 장애물 안쪽으로 파고드는 중
        if (into < -0.12) {
          if (this._bumpCooldown <= 0) this._bump('obstacle');
          if (into < -0.72) speed *= 0.18; // 정면으로 박으면 대부분 멈춤 (끼임 → 자동 탈출)
          else speed *= 0.94;              // 스치면 부드럽게 슬라이딩
        }
        hit = { o, nX, nZ };
      }
    }

    // 섬 바깥 바다 경계 (부드러운 원형 벽)
    const br = Math.hypot(nx, nz);
    if (br > WORLD.driveR) {
      const uX = nx / br, uZ = nz / br;
      nx = uX * WORLD.driveR; nz = uZ * WORLD.driveR;
      const out = fx * uX + fz * uZ;
      if (out > 0.12) {
        if (this._bumpCooldown <= 0) this._bump('sea');
        if (out > 0.72) speed *= 0.18;
        else speed *= 0.94;
      }
      hit = { o: { kind: 'sea', x: 0, z: 0 }, nX: -uX, nZ: -uZ };
    }

    const moved = Math.hypot(nx - beforeX, nz - beforeZ);
    c.x = nx; c.z = nz; c.speed = speed;
    this.distance += moved;

    // ---------- 자동 끼임 탈출 ----------
    const wantMove = throttleF || throttleB;
    const expected = Math.max(Math.abs(speed) * dt, 1e-5);
    const blocked = wantMove && moved < expected * 0.3;
    if (blocked) this.stuckTime += dt;
    else this.stuckTime = Math.max(0, this.stuckTime - dt * 2.2);
    if (this.stuckTime > STUCK_LIMIT && this.unstickCooldown <= 0) this._autoUnstick(hit);
  }

  _autoUnstick(hit) {
    const c = this.carState;
    this.unstickCooldown = 2.6;
    this.stuckTime = 0;
    let dx, dz;
    if (hit && hit.o && hit.o.kind !== 'sea') {
      dx = hit.nX; dz = hit.nZ;
    } else if (hit && hit.o && hit.o.kind === 'sea') {
      dx = hit.nX; dz = hit.nZ;
    } else {
      const d = Math.hypot(c.x, c.z) || 1; dx = -c.x / d; dz = -c.z / d;
    }
    // 밀어낼 자리 찾기 (다른 장애물·바다 밖으로 나가지 않게)
    let tx = c.x, tz = c.z, pushed = 0;
    for (let p = 5.2; p >= 1.2; p -= 0.4) {
      const px = c.x + dx * p, pz = c.z + dz * p;
      if (Math.hypot(px, pz) > WORLD.driveR - 0.6) continue;
      let ok = true;
      for (const o of this.colliders) {
        if (Math.hypot(px - o.x, pz - o.z) < o.r + CAR.radius + 0.5) { ok = false; break; }
      }
      if (ok) { tx = px; tz = pz; pushed = p; break; }
    }
    c.x = tx; c.z = tz;
    c.heading = headingForDir(dx, dz);
    c.speed = 2.6; // 살짝 앞으로 굴러가게
    c.steer = 0;
    this.unstickCount++;
    this.onEvent('unstick', { count: this.unstickCount, message: '차가 끼어서 살짝 도와줬어요!' });
    this._updateCamera(0, true);
  }

  _bump(kind) {
    this._bumpCooldown = 0.45;
    this.bumpCount++;
    try { this.sound.bump(); } catch (_) { /* noop */ }
    this.onEvent('bump', { kind });
  }

  // ---------- 마지막 안전 위치 ----------
  _isSafeSpot(x, z) {
    if (Math.hypot(x, z) > WORLD.driveR - 2) return false;
    for (const o of this.colliders) {
      if (Math.hypot(x - o.x, z - o.z) < o.r + CAR.radius + 1.3) return false;
    }
    const onRoad = nearestRoad(x, z).dist < WORLD.roadWidth / 2 + 1.8;
    const onPlaza = Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r - 1;
    const onDrive = Math.abs(x - DRIVEWAY.x) < DRIVEWAY.halfW - 0.5 && z > DRIVEWAY.z0 - 2 && z < DRIVEWAY.z1 + 2;
    return onRoad || onPlaza || onDrive;
  }

  _updateSafe(dt) {
    if (dt <= 0) return;
    this._safeTimer += dt;
    if (this._safeTimer < 0.8) return;
    this._safeTimer = 0;
    const c = this.carState;
    if (!this._isSafeSpot(c.x, c.z)) return;
    const prev = this.safePos;
    const moved = Math.hypot(prev.x - c.x, prev.z - c.z);
    this.safePos = { x: +c.x.toFixed(2), z: +c.z.toFixed(2), heading: +c.heading.toFixed(3) };
    if (moved > 1.2) this._queuePersist(0);
  }

  returnToSafe() {
    if (this.disposed) return;
    const c = this.carState;
    const sp = this.safePos || CAR_START;
    c.x = sp.x; c.z = sp.z; c.heading = sp.heading;
    c.speed = 0; c.steer = 0; c.yawRate = 0;
    this.stuckTime = 0;
    this.returns++;
    this._updateCamera(0, true);
    this._updateCarVisual(0);
    this.drawMinimap();
    this.onEvent('return', { x: sp.x, z: sp.z, count: this.returns, message: '마지막 안전한 곳으로 돌아왔어요!' });
  }

  // ---------- 별 · 전시대 ----------
  _updateStarsAndStandees(dt) {
    const c = this.carState;
    for (const st of this.stars) {
      if (st.collected) continue;
      if (Math.hypot(st.x - c.x, st.z - c.z) <= STAR_RADIUS) this._collectStar(st);
    }
    // 전시대 반겨 주기 (가까이 가면 살짝 흔들)
    if (this._standeeCool <= 0 && Math.hypot(c.x - DISPLAY.x, c.z - DISPLAY.z) < 12.5) {
      this._standeeCool = 3.2;
      this.world.standees.wiggle();
      this.onEvent('standee', { wiggleCount: this.world.standees.wiggleCount });
    }
  }

  _collectStar(st) {
    if (st.collected) return;
    st.collected = true;
    this.collected.add(st.id);
    this.world.updateStars(this.time, this.collected);
    try { this.sound.ding(); } catch (_) { /* noop */ }
    this._spawnBurst(st.x, 2.3, st.z);
    this.onEvent('star', { id: st.id, count: this.collected.size, total: STAR_TOTAL });
    this._queuePersist(1);
  }

  // ---------- 공룡 ----------
  _startBlink(d) {
    d.blinkT = BLINK_TIME;
    d.blinkCount++;
  }

  _emitHeart(d) {
    let sp = this.heartSprites.find((s) => !s.userData.active);
    if (!sp) sp = this.heartSprites.reduce((a, b) => (a.userData.life < b.userData.life ? a : b));
    const idx = d.heartsEmitted % 4;
    sp.position.set(d.x + (idx - 1.5) * 0.9, d.def.headHeight + 0.7, d.z + (idx % 2) * 0.4);
    sp.scale.set(1.4, 1.4, 1);
    sp.material.opacity = 1;
    sp.visible = true;
    sp.userData.active = true;
    sp.userData.life = 1.55;
    sp.userData.dinoId = d.def.id;
    d.heartsActive++;
  }

  _updateHearts(dt) {
    for (const sp of this.heartSprites) {
      if (!sp.userData.active) continue;
      sp.userData.life -= dt;
      if (sp.userData.life <= 0) {
        sp.userData.active = false;
        sp.visible = false;
        sp.userData.dinoId = null;
        continue;
      }
      const life = sp.userData.life;
      sp.position.y += dt * 2.1;
      sp.position.x += Math.sin(life * 5 + sp.userData.phase) * dt * 0.6;
      const grow = 1.4 + (1.55 - life) * 0.55;
      sp.scale.set(grow, grow, 1);
      sp.material.opacity = Math.max(0, Math.min(1, life / 0.55));
    }
    for (const d of this.dinos) {
      d.heartsActive = this.heartSprites.filter((s) => s.userData.active && s.userData.dinoId === d.def.id).length;
    }
  }

  _triggerGreet(d, reason) {
    if (d.greetT > 0) return false;
    d.greetT = GREET_TIME;
    d.greetCount++;
    d.greetReason = reason;
    d.didSecondBlink = false;
    d.heartTimer = 0;
    d.heartsEmitted = 0;
    d.hopT = 0;
    this._startBlink(d);
    this._emitHeart(d);
    d.heartsEmitted = 1;
    if (this.greetedIds.indexOf(d.def.id) < 0) {
      this.greetedIds.push(d.def.id);
      this._queuePersist(0);
    }
    // 한국어 인사 음성 (음소거 존중 · 오프라인 내장 mp3)
    const key = d.def.voiceKey;
    let played = false;
    if (!this.muted) played = this._playVoice(key);
    this.lastVoice = { dino: d.def.id, key, src: './assets/audio/' + key + '.mp3', muted: this.muted, played, at: Date.now() };
    d.lastVoice = this.lastVoice;
    this.onEvent('greet', { id: d.def.id, name: d.def.name, reason, muted: this.muted });
    return true;
  }

  _playVoice(key) {
    try {
      this.voiceAudio.src = './assets/audio/' + key + '.mp3';
      this.voiceAudio.currentTime = 0;
      this.voiceAudio.volume = 1;
      const p = this.voiceAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      this.voiceCount++;
      return true;
    } catch (_) {
      return false;
    }
  }

  _updateDinos(dt) {
    if (dt <= 0) return;
    const c = this.carState;
    for (const d of this.dinos) {
      const def = d.def;
      if (d.greetCooldown > 0) d.greetCooldown = Math.max(0, d.greetCooldown - dt);

      const dxC = c.x - d.x, dzC = c.z - d.z;
      const distCar = Math.hypot(dxC, dzC);

      // 1) 자동차 발견 → 고개 돌리기
      let targetLook = 0;
      if (distCar < def.lookRadius) {
        d.sawCar = true;
        const yawToCar = headingForDir(dxC, dzC);
        targetLook = Math.max(-0.95, Math.min(0.95, normAngle(yawToCar - d.heading)));
      } else {
        d.sawCar = false;
      }
      // 가까이 접근하면 인사
      if (d.greetT <= 0 && d.greetCooldown <= 0 && distCar < def.greetRadius) {
        this._triggerGreet(d, 'approach');
      }
      d.targetLook = targetLook;

      // ---- 눈 깜빡임 ----
      if (d.blinkT > 0) {
        d.blinkT = Math.max(0, d.blinkT - dt);
      } else if (d.greetT <= 0) {
        d.idleBlink -= dt;
        if (d.idleBlink <= 0) { this._startBlink(d); d.idleBlink = 2.4 + ((d.theta * 7.3) % 2.4); }
      }
      const closed = d.blinkT > 0 ? Math.sin(Math.PI * (1 - d.blinkT / BLINK_TIME)) : 0;
      setEyelids(d.model.rig, Math.max(0, closed));

      // ---- 인사 중 팔로우 ----
      if (d.greetT > 0) {
        d.greetT = Math.max(0, d.greetT - dt);
        d.state = 'greet';
        if (!d.didSecondBlink && d.greetT < GREET_TIME - 0.95) { d.didSecondBlink = true; this._startBlink(d); }
        d.heartTimer += dt;
        if (d.heartTimer >= 0.3 && d.heartsEmitted < 4) {
          d.heartTimer = 0;
          this._emitHeart(d);
          d.heartsEmitted++;
        }
        if (d.greetT <= 0) {
          d.greetCooldown = GREET_COOLDOWN;
          d.state = 'walk';
          d.cycleT = 0;
          d.hopT = 0;
          this.onEvent('greetEnd', { id: def.id });
        }
      } else {
        // ---- 평상시 행동 순환 ----
        d.cycleT += dt;
        if (d.state === 'walk') {
          const walkFor = def.id === 'brachio' ? 6.5 : 5.5;
          if (d.cycleT > walkFor) {
            d.cycleT = 0;
            if (def.id === 'brachio') { d.state = 'graze'; d.grazeCount++; }
            else { d.state = 'rest'; d.restCount++; }
          }
        } else if (d.state === 'graze' || d.state === 'rest') {
          const pauseFor = def.id === 'brachio' ? 3.3 : 3.0;
          if (d.cycleT > pauseFor) { d.cycleT = 0; d.state = 'walk'; }
        } else {
          d.state = 'walk';
        }
        if (d.state === 'walk') {
          d.theta += def.omega * dt;
          const p = this._dinoPathPoint(d, d.theta);
          d.x = p.x; d.z = p.z;
          // 부드럽게 이동 방향으로 회전
          const diff = normAngle(p.heading - d.heading);
          d.heading = normAngle(d.heading + diff * Math.min(1, dt * 3.2));
        }
      }

      // ---- 리그 애니메이션 ----
      const walking = d.state === 'walk';
      d.movingAmt += ((walking ? 1 : 0) - d.movingAmt) * Math.min(1, dt * 5);
      if (walking) d.walkPhase += dt * (def.id === 'brachio' ? 4.4 : 6.6);
      d.lookYaw += (d.targetLook - d.lookYaw) * Math.min(1, dt * 5.5);

      const rig = d.model.rig;
      const greet = d.greetT > 0;
      const gt = GREET_TIME - d.greetT; // 인사 경과 시간

      if (def.id === 'brachio') {
        // 풀 먹기: 긴 목을 앞아래로 숙임
        const grazeTarget = d.state === 'graze' ? 1 : 0;
        d.grazeAmt += (grazeTarget - d.grazeAmt) * Math.min(1, dt * 2.4);
        const nibble = d.state === 'graze' ? Math.sin(d.cycleT * 7.5) * 0.07 : 0;
        const greetBob = greet ? Math.sin(gt * 8.5) * 0.11 * Math.max(0, 1 - gt / 2.2) : 0;
        const walkBob = Math.sin(this.time * 1.5 + d.theta) * 0.075 * d.movingAmt;
        rig.neckRoot.rotation.x = -0.72 * d.grazeAmt + nibble + greetBob + walkBob;
        rig.neckRoot.rotation.z = Math.sin(this.time * 0.9) * 0.07 + (greet ? Math.sin(gt * 9.5) * 0.13 : 0);
        rig.neckRoot.rotation.y = d.lookYaw * 0.78;
        rig.headPivot.rotation.y = d.lookYaw * 0.45;
        rig.headPivot.rotation.x = 0.42 + d.grazeAmt * 0.25 + (greet ? Math.sin(gt * 8.5 + 0.8) * 0.09 : 0);
        rig.headPivot.rotation.z = greet ? Math.sin(gt * 9.5 + 0.5) * 0.1 : 0;
        rig.tailRoot.rotation.y = Math.sin(this.time * 1.9) * 0.18 + (greet ? Math.sin(gt * 10) * 0.32 : 0);
        rig.walkPhase = d.walkPhase;
        for (let i = 0; i < rig.legs.length; i++) {
          const ph = d.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI : 0);
          rig.legs[i].rotation.x = Math.sin(ph) * 0.3 * d.movingAmt;
        }
        d.group.position.y = Math.sin(d.walkPhase * 2) * 0.07 * d.movingAmt;
      } else {
        // 트리케라톱스: 쉬는 중엔 엎드려 꼬리 흔들기 · 인사 중엔 통통 점프
        const restTarget = d.state === 'rest' ? 1 : 0;
        d.restAmt += (restTarget - d.restAmt) * Math.min(1, dt * 3.2);
        let hop = 0;
        if (greet) {
          d.hopT = gt;
          hop = Math.abs(Math.sin(gt * 6.4)) * 0.62 * Math.max(0, 1 - gt / 1.9);
        }
        d.hopY = hop;
        d.group.position.y = hop + Math.sin(d.walkPhase * 2) * 0.05 * d.movingAmt - d.restAmt * 0.06;
        rig.body.position.y = 3.65 - d.restAmt * 0.18 + Math.sin(this.time * 2.4) * 0.04;
        rig.belly.position.y = 3.0 - d.restAmt * 0.16;
        rig.headGroup.rotation.y = d.lookYaw * 0.85;
        rig.headGroup.rotation.x = restTarget * 0.12 + (greet ? Math.sin(gt * 8) * 0.12 : 0);
        rig.headGroup.rotation.z = greet ? Math.sin(gt * 6.4) * 0.12 : 0;
        rig.tailRoot.rotation.y = Math.sin(this.time * 3.1) * 0.24 + (greet ? Math.sin(gt * 13) * 0.45 : 0);
        rig.tailRoot.rotation.x = d.restAmt * 0.25;
        for (let i = 0; i < rig.legs.length; i++) {
          const ph = d.walkPhase + (i % 2 === 0 ? 0 : Math.PI) + (i >= 2 ? Math.PI : 0);
          rig.legs[i].rotation.x = Math.sin(ph) * 0.42 * d.movingAmt;
        }
        d.group.rotation.z = Math.sin(d.walkPhase) * 0.06 * d.movingAmt;
      }

      d.group.position.x = d.x;
      d.group.position.z = d.z;
      d.group.rotation.y = d.heading + (d.state === 'graze' || d.state === 'rest' ? 0 : 0);
    }
  }

  // ---------- 별 파티클 ----------
  _spawnBurst(x, y, z) {
    for (let n = 0; n < 14; n++) {
      const i = this._burstNext;
      this._burstNext = (this._burstNext + 1) % this._burstCount;
      const a = Math.random() * Math.PI * 2;
      const up = 2.0 + Math.random() * 4.2;
      const sp = 2.0 + Math.random() * 4.5;
      this._burstPos[i * 3] = x;
      this._burstPos[i * 3 + 1] = y;
      this._burstPos[i * 3 + 2] = z;
      this._burstVel[i * 3] = Math.cos(a) * sp;
      this._burstVel[i * 3 + 1] = up;
      this._burstVel[i * 3 + 2] = Math.sin(a) * sp;
      this._burstLife[i] = 0.55 + Math.random() * 0.35;
    }
    this._burstPoints.geometry.attributes.position.needsUpdate = true;
    this._burstActive = 1;
  }

  _updateBurst(dt) {
    let any = 0;
    for (let i = 0; i < this._burstCount; i++) {
      if (this._burstLife[i] <= 0) continue;
      any++;
      this._burstLife[i] -= dt;
      if (this._burstLife[i] <= 0) {
        this._burstPos[i * 3 + 1] = -999;
        continue;
      }
      this._burstPos[i * 3] += this._burstVel[i * 3] * dt;
      this._burstPos[i * 3 + 1] += this._burstVel[i * 3 + 1] * dt;
      this._burstPos[i * 3 + 2] += this._burstVel[i * 3 + 2] * dt;
      this._burstVel[i * 3 + 1] -= 5.5 * dt;
    }
    this._burstActive = any;
    if (any) this._burstPoints.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- 경적 ----------
  horn() {
    if (this.disposed) return;
    this.hornCount++;
    this.hornT = 0.32;
    let info = null;
    try { info = this.sound.horn('sport'); } catch (_) { info = null; }
    this.onEvent('horn', { count: this.hornCount, kind: info ? info.kind : 'dual' });
    // 주변 공룡이 빵빵 소리에 반응!
    for (const d of this.dinos) {
      const dist = Math.hypot(this.carState.x - d.x, this.carState.z - d.z);
      if (dist < d.def.hornRadius) {
        if (d.greetT <= 0) this._triggerGreet(d, 'horn');
        else d.lookYaw = d.targetLook;
      }
    }
    // 전시대도 반겨 흔들
    if (this._standeeCool <= 0 && Math.hypot(this.carState.x - DISPLAY.x, this.carState.z - DISPLAY.z) < 30) {
      this._standeeCool = 3.2;
      this.world.standees.wiggle();
      this.onEvent('standee', { wiggleCount: this.world.standees.wiggleCount });
    }
  }

  // ---------- 차 외형 · 바퀴 · 카메라 ----------
  _updateCarVisual() {
    const c = this.carState;
    const g = this.car.group;
    const bob = Math.sin(this.time * 14) * 0.018 * Math.min(1, Math.abs(c.speed) / 8);
    g.position.set(c.x, bob + this.hornT * 0.3, c.z);
    const roll = -c.steer * 0.12 * Math.min(1, Math.abs(c.speed) / 6);
    g.rotation.set(0, c.heading, roll, 'YXZ');
    // 발밑 그림자
    this.blobShadow.position.set(c.x, 0.1, c.z);
    this.blobShadow.rotation.z = c.heading;
    // 햇살 그림자가 차를 따라옴
    this.sun.position.set(c.x + 34, 56, c.z + 24);
    this.sun.target.position.set(c.x, 0, c.z - 6);
  }

  _wheelSpin(dt) {
    const wheels = this.car.wheels;
    if (!wheels || !wheels.length) return;
    const spin = (this.carState.speed * dt) / 0.64;
    for (const w of wheels) w.rotation.x -= spin;
  }

  _updateCamera(dt, snap = false) {
    if (this.cameraMode === 'overview') {
      this.camera.position.set(0, 136, 118);
      this.camera.lookAt(0, 2, 2);
      return;
    }
    if (this.cameraMode === 'photo' && this.photoCamera) {
      const p = this.photoCamera;
      this.camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
      this.camera.lookAt(p.target[0], p.target[1], p.target[2]);
      return;
    }
    const c = this.carState;
    const fx = -Math.sin(c.heading), fz = -Math.cos(c.heading);
    const speedK = Math.min(1, Math.abs(c.speed) / CAR.maxForward);
    const dist = 13.4 + speedK * 2.2;
    const dX = c.x - fx * dist, dZ = c.z - fz * dist;
    const dY = 8.4 + speedK * 0.4;
    const lX = c.x + fx * 4.4, lZ = c.z + fz * 4.4;
    if (snap) {
      this._camPos.set(dX, dY, dZ);
      this._lookPos.set(lX, 3.3, lZ);
    } else {
      const k = 1 - Math.exp(-Math.max(dt, 0) * 3.4);
      this._camPos.lerp(new THREE.Vector3(dX, dY, dZ), k);
      this._lookPos.lerp(new THREE.Vector3(lX, 3.3, lZ), k);
    }
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookPos);
  }

  // ---------- 미니맵 (월드 좌표 ↔ 캔버스 좌표 정확 일치) ----------
  _drawMapBg() {
    if (!this.mapCtx) return;
    const S = MAP.size, cx = MAP.cx, cy = MAP.cy, R = MAP.radius;
    const bg = document.createElement('canvas');
    bg.width = S; bg.height = S;
    const x = bg.getContext('2d');
    const wr = (r) => (r / MAP.range) * R;
    x.clearRect(0, 0, S, S);
    x.save();
    x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
    const grad = x.createRadialGradient(cx, cy, 8, cx, cy, R);
    grad.addColorStop(0, '#93e8f8'); grad.addColorStop(1, '#42c4e8');
    x.fillStyle = grad; x.fillRect(0, 0, S, S);
    // 모래 · 잔디
    x.beginPath(); x.arc(cx, cy, wr(WORLD.sandOuter), 0, TAU); x.fillStyle = '#ffe8b5'; x.fill();
    x.beginPath(); x.arc(cx, cy, wr(WORLD.islandR), 0, TAU); x.fillStyle = '#a8d95a'; x.fill();
    // 순환 도로
    const paintRoad = () => {
      x.beginPath();
      for (let i = 0; i <= 160; i++) {
        const a = (i / 160) * TAU;
        const p = roadPoint(a);
        const m = worldToMap(p.x, p.z);
        if (i === 0) x.moveTo(m.px, m.py); else x.lineTo(m.px, m.py);
      }
      x.closePath();
    };
    x.lineJoin = 'round';
    x.lineWidth = wr(WORLD.roadWidth);
    x.strokeStyle = '#8b8f99';
    paintRoad(); x.stroke();
    x.setLineDash([2.4, 2.6]);
    x.lineWidth = 1;
    x.strokeStyle = 'rgba(255,255,255,0.95)';
    paintRoad(); x.stroke();
    x.setLineDash([]);
    // 진입로
    const d0 = worldToMap(DRIVEWAY.x, DRIVEWAY.z0), d1 = worldToMap(DRIVEWAY.x, DRIVEWAY.z1);
    x.beginPath(); x.moveTo(d0.px, d0.py); x.lineTo(d1.px, d1.py);
    x.lineWidth = wr(DRIVEWAY.halfW * 2); x.strokeStyle = '#8b8f99'; x.lineCap = 'round'; x.stroke();
    // 광장 · 분수
    const pm = worldToMap(PLAZA.x, PLAZA.z);
    x.beginPath(); x.arc(pm.px, pm.py, wr(PLAZA.r), 0, TAU); x.fillStyle = '#ffe2b0'; x.fill();
    const fm = worldToMap(FOUNTAIN.x, FOUNTAIN.z);
    x.beginPath(); x.arc(fm.px, fm.py, wr(3.8), 0, TAU); x.fillStyle = '#6fd6f5'; x.fill();
    // 건물 3채
    const bcol = { hospital: '#ffffff', fire: '#ff5a4a', garage: '#5aa9ff' };
    for (const b of BUILDINGS) {
      const m = worldToMap(b.x, b.z);
      x.beginPath(); x.arc(m.px, m.py, wr(8.6), 0, TAU); x.fillStyle = bcol[b.id]; x.fill();
      x.lineWidth = 2; x.strokeStyle = b.id === 'hospital' ? '#ff4b4b' : '#ffffff'; x.stroke();
      if (b.id === 'hospital') {
        x.fillStyle = '#ff4b4b';
        x.fillRect(m.px - 1.2, m.py - 4.2, 2.4, 8.4);
        x.fillRect(m.px - 4.2, m.py - 1.2, 8.4, 2.4);
      }
    }
    // 전시대
    const dm = worldToMap(DISPLAY.x, DISPLAY.z);
    x.beginPath(); x.arc(dm.px, dm.py, wr(3.4), 0, TAU); x.fillStyle = '#ff9ecb'; x.fill();
    x.restore();
    // 테두리
    x.beginPath(); x.arc(cx, cy, R - 1.2, 0, TAU); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.95)'; x.stroke();
    // 북쪽 표시
    x.fillStyle = '#ffffff';
    x.font = '900 11px "Noto Sans KR", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'top';
    x.fillText('N', cx, 2);
    this._mapBg = bg;
  }

  drawMinimap() {
    if (!this.mapCtx || !this._mapBg) return;
    const x = this.mapCtx;
    const S = MAP.size;
    x.clearRect(0, 0, S, S);
    x.drawImage(this._mapBg, 0, 0);
    // 남은 황금 별
    for (const st of this.stars) {
      if (st.collected) continue;
      const m = worldToMap(st.x, st.z);
      x.beginPath(); x.arc(m.px, m.py, 2.5, 0, TAU);
      x.fillStyle = '#ffd23f'; x.fill();
      x.lineWidth = 1; x.strokeStyle = '#a35d00'; x.stroke();
    }
    // 공룡 2종
    const dcol = { brachio: '#35b894', trike: '#5b7ff0' };
    for (const d of this.dinos) {
      const m = worldToMap(d.x, d.z);
      x.beginPath(); x.arc(m.px, m.py, 3.8, 0, TAU);
      x.fillStyle = dcol[d.def.id]; x.fill();
      x.lineWidth = 1.6; x.strokeStyle = '#ffffff'; x.stroke();
    }
    // 내 자동차 (빨간 화살표)
    const c = this.carState;
    const cm = worldToMap(c.x, c.z);
    const fx = -Math.sin(c.heading), fz = -Math.cos(c.heading);
    const rX = -fz, rZ = fx;
    x.beginPath();
    x.moveTo(cm.px + fx * 8.2, cm.py + fz * 8.2);
    x.lineTo(cm.px - fx * 5.0 + rX * 5.2, cm.py - fz * 5.0 + rZ * 5.2);
    x.lineTo(cm.px - fx * 2.2, cm.py - fz * 2.2);
    x.lineTo(cm.px - fx * 5.0 - rX * 5.2, cm.py - fz * 5.0 - rZ * 5.2);
    x.closePath();
    x.fillStyle = '#ff2d2d';
    x.fill();
    x.lineWidth = 1.6;
    x.strokeStyle = '#ffffff';
    x.stroke();
    this._carMap = { px: cm.px, py: cm.py };
  }

  // ---------- 저장 ----------
  _getAdventureSave() {
    return {
      collectedStars: Array.from(this.collected).sort((a, b) => a - b),
      pos: { x: +this.safePos.x.toFixed(2), z: +this.safePos.z.toFixed(2), heading: +this.safePos.heading.toFixed(3) },
      greeted: this.greetedIds.slice(),
    };
  }

  _queuePersist(addStars) {
    const snapshot = this._getAdventureSave();
    if (typeof this.opts.persist !== 'function') return this._persistQueue;
    this._persistQueue = this._persistQueue
      .then(() => this.opts.persist(snapshot, addStars))
      .catch((err) => console.warn('[adventure] 저장하지 못했어요', err && err.message));
    return this._persistQueue;
  }

  // ---------- 프레임 루프 ----------
  _loop(now) {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._loop);
    let raw = (now - this._last) / 1000;
    this._last = now;
    if (!isFinite(raw) || raw < 0) raw = 0;
    const dt = Math.min(raw, 0.08) * this.timeScale;
    this.frame++;
    this.time += dt;
    if (this.hornT > 0) this.hornT = Math.max(0, this.hornT - dt);
    if (this._bumpCooldown > 0) this._bumpCooldown = Math.max(0, this._bumpCooldown - dt);
    if (this._standeeCool > 0) this._standeeCool = Math.max(0, this._standeeCool - dt);
    if (this.unstickCooldown > 0) this.unstickCooldown = Math.max(0, this.unstickCooldown - dt);
    this.elapsed += dt;

    this._updateCar(dt);
    this._updateStarsAndStandees(dt);
    this._updateDinos(dt);
    this._updateHearts(dt);
    this._updateBurst(dt);
    this._updateSafe(dt);
    this._updateCarVisual();
    this._wheelSpin(dt);
    this._updateCamera(dt);

    this.world.update(dt, this.time, this.camera);
    this.world.updateStars(this.time, this.collected);
    this.sound.updateEngine(Math.min(1, Math.abs(this.carState.speed) / CAR.maxForward), false);
    this.drawMinimap();
    this.renderer.render(this.scene, this.camera);
  }

  // ---------- 테스트/디버그용 상태 ----------
  getDinoState(id) {
    return this.getState().dinos.find((d) => d.id === id) || null;
  }

  getState() {
    const c = this.carState;
    const cm = this._carMap || worldToMap(c.x, c.z);
    const slots = this.world.standees.slots;
    return {
      frame: this.frame,
      time: +this.time.toFixed(2),
      elapsed: +this.elapsed.toFixed(2),
      timeScale: this.timeScale,
      disposed: this.disposed,
      x: +c.x.toFixed(2),
      z: +c.z.toFixed(2),
      heading: +c.heading.toFixed(3),
      speed: +c.speed.toFixed(2),
      steer: +c.steer.toFixed(2),
      yawRate: +c.yawRate.toFixed(3),
      input: { forward: this._inputForward(), backward: this._inputBackward(), left: this._inputLeft(), right: this._inputRight() },
      distance: +this.distance.toFixed(1),
      starsCollected: this.collected.size,
      starTotal: STAR_TOTAL,
      collectedStars: Array.from(this.collected).sort((a, b) => a - b),
      burstActive: this._burstActive,
      bumpCount: this.bumpCount,
      hornCount: this.hornCount,
      unstickCount: this.unstickCount,
      stuckTime: +this.stuckTime.toFixed(2),
      returns: this.returns,
      safePos: { ...this.safePos },
      dinos: this.dinos.map((d) => {
        const dxC = c.x - d.x, dzC = c.z - d.z;
        return {
          id: d.def.id, name: d.def.name,
          x: +d.x.toFixed(2), z: +d.z.toFixed(2), heading: +d.heading.toFixed(3),
          dist: +Math.hypot(dxC, dzC).toFixed(2),
          state: d.state,
          greetT: +d.greetT.toFixed(2), greetCount: d.greetCount, greetReason: d.greetReason,
          greetCooldown: +d.greetCooldown.toFixed(2),
          blinkCount: d.blinkCount,
          lookYaw: +d.lookYaw.toFixed(3), lookTarget: +d.targetLook.toFixed(3),
          sawCar: d.sawCar,
          walking: d.state === 'walk', movingAmt: +d.movingAmt.toFixed(2),
          grazeCount: d.grazeCount, restCount: d.restCount,
          grazeAmt: +d.grazeAmt.toFixed(2), restAmt: +d.restAmt.toFixed(2),
          neckAngle: +(d.def.id === 'brachio' ? d.model.rig.neckRoot.rotation.x : d.model.rig.headGroup.rotation.x).toFixed(3),
          tailAngle: +d.model.rig.tailRoot.rotation.y.toFixed(3),
          hopY: +d.hopY.toFixed(2),
          heartsActive: d.heartsActive,
          heartsEmitted: d.heartsEmitted,
          lastVoice: d.lastVoice,
        };
      }),
      standees: {
        mode: this.world.standees.mode,
        ids: this.world.standees.ids.slice(),
        kinds: slots.map((s) => s.kind),
        loaded: slots.every((s) => s.loaded),
        loadedFlags: slots.map((s) => !!s.loaded),
        slotCount: slots.length,
        wiggleCount: this.world.standees.wiggleCount,
      },
      minimap: {
        size: MAP.size, cx: MAP.cx, cy: MAP.cy, range: MAP.range, radius: MAP.radius,
        carPx: +cm.px.toFixed(2), carPy: +cm.py.toFixed(2),
      },
      lastVoice: this.lastVoice,
      voiceCount: this.voiceCount,
      voicePlaying: !!(this.voiceAudio && this.voiceAudio.src && !this.voiceAudio.paused && !this.muted),
      muted: this.muted,
      engineAudio: this.sound ? { hasEngine: !!this.sound.engine, ctxState: this.sound.ctx ? this.sound.ctx.state : 'none', ...(this.sound.engineState || {}) } : null,
      cameraMode: this.cameraMode,
      drawCalls: this.renderer ? this.renderer.info.render.calls : 0,
      triangles: this.renderer ? this.renderer.info.render.triangles : 0,
      geometries: this.renderer ? this.renderer.info.memory.geometries : 0,
      textures: this.renderer ? this.renderer.info.memory.textures : 0,
    };
  }

  // 좌표 변환 (테스트에서 미니맵 정확도 검증용)
  worldToMap(x, z) { return worldToMap(x, z); }
  mapToWorld(px, py) { return mapToWorld(px, py); }
  getStarPositions() { return this.stars.map((s) => ({ id: s.id, x: s.x, z: s.z, collected: s.collected })); }
  getDinoPositions() { return this.dinos.map((d) => ({ id: d.def.id, x: d.x, z: d.z })); }

  dispose() {
    if (this.disposed) return;
    // 마지막 안전 위치 저장 요청 (비동기)
    try { this._queuePersist(0); } catch (_) { /* noop */ }
    this.disposed = true;
    try { cancelAnimationFrame(this._raf); } catch (_) { /* noop */ }
    try { window.removeEventListener('resize', this._onResize); } catch (_) { /* noop */ }
    try { window.removeEventListener('orientationchange', this._onResize); } catch (_) { /* noop */ }
    try { window.removeEventListener('keydown', this._onKeyDown); } catch (_) { /* noop */ }
    try { window.removeEventListener('keyup', this._onKeyUp); } catch (_) { /* noop */ }
    try { if (this._ro) this._ro.disconnect(); } catch (_) { /* noop */ }
    try { this.voiceAudio.pause(); this.voiceAudio.src = ''; } catch (_) { /* noop */ }
    try { this.sound.dispose(); } catch (_) { /* noop */ }
    try { this.world.dispose(); } catch (_) { /* noop */ }
    try { disposeTree(this.car.group); } catch (_) { /* noop */ }
    try { this.blobShadow.geometry.dispose(); this.blobShadow.material.dispose(); } catch (_) { /* noop */ }
    try {
      this._burstPoints.geometry.dispose();
      this._burstMat.map.dispose();
      this._burstMat.dispose();
    } catch (_) { /* noop */ }
    try {
      for (const sp of this.heartSprites) { sp.material.dispose(); this.scene.remove(sp); }
      this.heartTex.dispose();
    } catch (_) { /* noop */ }
    try {
      for (const d of this.dinos) { disposeTree(d.group); this.scene.remove(d.group); }
    } catch (_) { /* noop */ }
    try {
      this.scene.remove(this.world.group);
      this.scene.remove(this.car.group);
      this.scene.clear();
    } catch (_) { /* noop */ }
    try {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    } catch (_) { /* noop */ }
    this.world = null;
    this.car = null;
    this.dinos = [];
    this.stars = [];
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.sound = null;
    this._mapBg = null;
  }
}
