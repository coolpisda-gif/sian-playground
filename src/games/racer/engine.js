// GAME 03 꼬마 자동차 레이서 — Three.js 3D 주행 엔진
// 자동 가속 + 좌/우 조향(터치/기울이기) · 부드러운 안전 가드레일 · 별 모으기 · 부스트 · 점프 · 경적
import { THREE, disposeTree } from './util3d.js';
import { buildCar } from './cars3d.js';
import { buildWorld } from './world3d.js';
import { RacerSound } from './sound.js';
import { LENGTH, MAX_LAT, STAR_COUNT, roadCenter, roadSlope } from './track.js';

const BASE_SPEED = 21.5;
const BOOST_MULT = 1.85;
const BOOST_TIME = 2.1;
const JUMP_TIME = 0.92;
const JUMP_HEIGHT = 2.35;
const READY_TIME = 1.0;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const TILT_DEAD_DEG = 2.0;   // 데드존 2°
const TILT_FULL_DEG = 15.0;  // ±15°에서 최대 조향
const TILT_MAX_STEP_DEG = 6.0;  // v3.0.1: 한 이벤트(프레임)에서 허용하는 최대 각도 변화(°) — 스파이크 클램핑
const TILT_EMA_ALPHA = 0.35;    // v3.0.1: EMA 로우패스 계수 — 센서값 부드럽게
const TILT_INVERT_KEY = 'sian:racer-tilt-invert';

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

export class RacerEngine {
  constructor(canvas, { carId, courseId, onEvent }) {
    this.canvas = canvas;
    this.carId = carId;
    this.courseId = courseId;
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.disposed = false;

    // 상태
    this.state = 'ready';
    this.readyT = 0;
    this.s = 0;
    this.lateral = 0;
    this.lateralVel = 0;
    this.speed = 0;
    this.steerSmooth = 0;
    this.boostTime = 0;
    this.jumpTime = 0;
    this.jumpBaseY = 0;
    this.starsCollected = 0;
    this.boostHits = 0;
    this.jumpHits = 0;
    this.hornCount = 0;
    this.hornT = 0;
    this.bumpCount = 0;
    this.bumpCooldown = 0;
    this.finishT = 0;
    this.elapsed = 0;
    this.time = 0;
    this.frame = 0;
    this.timeScale = 1;
    this.controlMode = 'touch';
    this.tiltAssist = false;        // v4.1: 터치 버튼 + 기울이기 동시 모드 (출발 시 바로 둘 다!)
    this._tiltListening = false;    // v4.1: 센서 리스너 중복 등록 방지
    this._pendingTiltAssist = false; // v4.1: iOS 권한 대기(첫 터치 게스처에서 요청)
    this.gyroAutoOn = false;        // v6: 출발과 동시에 자이로가 켜졌는지(Android 자동 시작)
    this.gyroGestureRequest = false; // v6: 출발! 탭 제스처 안에서 권한을 바로 요청했는지(iOS)
    this.gyroGroup = null;          // v6: 'android-auto' | 'ios-gesture' | 'pending'
    this.muted = false;
    this.keys = { left: false, right: false };
    this.touch = { left: false, right: false };
    this.tiltRaw = 0;
    this.tiltSteer = 0;
    this.tiltDeg = 0;
    this.tiltSource = 'none';       // 'orient' | 'abs' | 'motion' | 'none'
    this.tiltInvert = false;
    this.tiltZeroCount = 0;
    this._tiltBase = null;
    this._tiltBaseBy = { orient: null, abs: null, motion: null };
    this._tiltDelta = 0;
    this._tiltEvents = 0;
    this._orientEvents = 0;
    this._absEvents = 0;
    this._motionEvents = 0;
    this._orientAt = 0;
    this._absAt = 0;
    this._motionAt = 0;
    this._tiltAt = 0;
    this._orientHist = [];
    this._absHist = [];
    this._motionHist = [];
    this._lastOrientDown = null;
    this._motionSign = 1;
    this._onOrient = null;
    this._onOrientAbs = null;
    this._onMotion = null;
    this._lastTiltPermission = null;   // v3.0.1: iOS 권한 요청 방식(동시 호출) 기록
    this._tiltDbg = null;              // v3.0.1: 화면에 표시할 실시간 센서 값
    this._tiltSmooth = null;           // v3.0.1: 스파이크 클램핑된 각도 추적
    this._tiltEma = null;              // v3.0.1: EMA 로우패스된 각도
    this._tiltSmoothKind = null;
    try { this.tiltInvert = localStorage.getItem(TILT_INVERT_KEY) === '1'; } catch (_) { this.tiltInvert = false; }

    // 렌더러
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 장면
    this.scene = new THREE.Scene();
    this.world = buildWorld(courseId);
    this.scene.add(this.world.group);
    const theme = this.world.theme;
    this.scene.fog = new THREE.Fog(theme.fog, theme.fogNear, theme.fogFar);
    this.scene.background = new THREE.Color(theme.skyBottom);
    this.renderer.toneMappingExposure = theme.exposure || 1.08;

    // 빛: 부드러운 하늘빛 + 따뜻한 햇살(그림자)
    this.hemi = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity || 1.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(theme.sunColor || 0xfff1d0, theme.sunIntensity || 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -22; this.sun.shadow.camera.right = 22;
    this.sun.shadow.camera.top = 22; this.sun.shadow.camera.bottom = -22;
    this.sun.shadow.camera.near = 5; this.sun.shadow.camera.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // 자동차
    this.car = buildCar(carId);
    this.scene.add(this.car.group);
    this.carY = 0;

    // 발밑 부드러운 그림자 (점프해도 남아 있어 높이감을 줌)
    this.blobShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.95, 24),
      new THREE.MeshBasicMaterial({ color: 0x1a1420, transparent: true, opacity: 0.22, depthWrite: false })
    );
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.scale.set(1.25, 0.85, 1);
    this.scene.add(this.blobShadow);

    // 별 획득 반짝이 파티클
    this._burstCount = 32;
    this._burstPos = new Float32Array(this._burstCount * 3);
    this._burstVel = new Float32Array(this._burstCount * 3);
    this._burstLife = new Float32Array(this._burstCount);
    for (let i = 0; i < this._burstCount; i++) { this._burstPos[i * 3 + 1] = -999; this._burstLife[i] = 0; }
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', new THREE.BufferAttribute(this._burstPos, 3));
    const btex = makeDotTexture();
    const bmat = new THREE.PointsMaterial({
      color: 0xffc93a, size: 0.6, map: btex, transparent: true, depthWrite: false, sizeAttenuation: true,
    });
    this._burstPoints = new THREE.Points(bgeo, bmat);
    this._burstPoints.frustumCulled = false;
    this.scene.add(this._burstPoints);
    this._burstNext = 0;

    // 카메라
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 800);
    this._camPos = new THREE.Vector3(roadCenter(0) + 5.5, 2.9, -7.5);
    this._lookPos = new THREE.Vector3(roadCenter(0), 1.2, 0);
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookPos);

    // 소리
    this.sound = new RacerSound();

    // 리사이즈 · 키보드
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(canvas.parentElement);
    }
    this.resize();

    this._onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { this.keys.left = true; e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { this.keys.right = true; e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'h' || e.key === 'H') { e.preventDefault(); if (!e.repeat) this.horn(); }
    };
    this._onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // 시작 위치 배치
    this._placeCar(0, 0, 0);

    this._last = performance.now();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  resize() {
    if (this.disposed) return;
    const parent = this.canvas.parentElement;
    let w = parent ? parent.clientWidth : window.innerWidth;
    let h = parent ? parent.clientHeight : window.innerHeight;
    if (!w || !h) { w = window.innerWidth || 1280; h = window.innerHeight || 800; }
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._w = w; this._h = h;
  }

  // ---------- 조작 ----------
  setTouch(side, down) {
    if (side === 'left') this.touch.left = !!down;
    else if (side === 'right') this.touch.right = !!down;
  }
  clearTouch() {
    this.touch.left = false;
    this.touch.right = false;
  }
  setMuted(m) {
    this.muted = !!m;
    this.sound.setMuted(this.muted);
    if (!this.muted && this.state === 'running') this.sound.startEngine();
    return this.muted;
  }

  unlockAudio() {
    try { return this.sound.unlock(); } catch (_) { return false; }
  }

  // ---------- 기울이기(자이로) 조작 v2.0.1 ----------
  // 화면이 사용자에게 보이는 프레임 기준으로 "오른쪽이 아래로 기운 각도(도)"를 계산합니다.
  // beta/gamma를 그대로 한 축만 쓰지 않고 중력 아래 방향 벡터를 화면 좌표로 회전하므로,
  // 가로/세로·자연 방향(폰/태블릿)·받침 각도가 달라도 항상 화면 기준 좌우 기울기가 됩니다.
  _screenAngle() {
    let a = null;
    try {
      if (screen.orientation && typeof screen.orientation.angle === 'number') a = screen.orientation.angle;
    } catch (_) { /* noop */ }
    if (a == null) {
      try { if (typeof window.orientation === 'number') a = window.orientation; } catch (_) { /* noop */ }
    }
    if (a == null || !isFinite(Number(a))) {
      const land = (window.innerWidth || 0) > (window.innerHeight || 0);
      try {
        const t = (screen.orientation && screen.orientation.type) || '';
        if (t.indexOf('landscape') === 0) return 0;
        if (t.indexOf('portrait') === 0) return land ? 90 : 0;
      } catch (_) { /* noop */ }
      return land ? 90 : 0;
    }
    return ((Math.round(Number(a) / 90) * 90) % 360 + 360) % 360;
  }

  _screenRollDeg(betaDeg, gammaDeg, angleDeg) {
    const b = Number(betaDeg) * D2R;
    const g = Number(gammaDeg) * D2R;
    const a = Number(angleDeg) * D2R;
    // beta/gamma → 기기 좌표계의 "아래" 방향 단위벡터
    const dx = Math.cos(b) * Math.sin(g);
    const dy = -Math.sin(b);
    const dz = -Math.cos(b) * Math.cos(g);
    // 화면 좌표계로 회전 (x: 화면 오른쪽, y: 화면 위)
    const sx = dx * Math.cos(a) - dy * Math.sin(a);
    return Math.asin(Math.max(-1, Math.min(1, sx))) * R2D;
  }

  async setControlMode(mode) {
    if (mode === this.controlMode) return { ok: true, mode: this.controlMode, source: this.tiltSource };
    if (mode !== 'tilt') {
      this._removeTilt();
      this.controlMode = 'touch';
      this.tiltAssist = false;
      this._pendingTiltAssist = false;
      this.tiltSteer = 0; this.tiltRaw = 0; this.tiltDeg = 0; this.tiltSource = 'none';
      return { ok: true, mode: 'touch' };
    }
    // v3.0.1: https(보안 컨텍스트)가 아니면 센서 권한 요청 자체가 불가
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return { ok: false, mode: this.controlMode, reason: 'insecure' };
    }
    const DOE = window.DeviceOrientationEvent;
    const DME = window.DeviceMotionEvent;
    if (typeof DOE === 'undefined' && typeof DME === 'undefined') {
      return { ok: false, mode: this.controlMode, reason: 'unsupported' };
    }
    // v4.1: 동시모드(assist)로 이미 리스너가 붙어 있어도 수동 '기울이기'로 전환하면
    //       기존 리스너를 내렸다가 권한 절차 후 다시 1세트만 등록합니다.
    if (this._tiltListening) this._removeTilt();
    // iOS 13+ 권한: 방향 센서와 움직임 센서 모두 안전하게 요청 (하나만 허락돼도 동작)
    // v3.0.1: 두 requestPermission을 순차 await 하면 첫 번째 await에서 user gesture가 만료되어
    // 두 번째가 거부될 수 있음 → 클릭 핸들러에서 즉시 둘을 동시에 호출하고 Promise.allSettled로 함께 기다림
    // 'denied'만 거부로 보고, 'prompt' 등은 일단 시도(3초 안에 이벤트가 없으면 터치로 복귀)
    const needOrient = typeof DOE !== 'undefined' && typeof DOE.requestPermission === 'function';
    const needMotion = typeof DME !== 'undefined' && typeof DME.requestPermission === 'function';
    let grantedOrient = typeof DOE !== 'undefined';
    let grantedMotion = typeof DME !== 'undefined';
    if (needOrient || needMotion) {
      const t0 = performance.now();
      const ask = (ctor) => { try { return Promise.resolve(ctor.requestPermission()); } catch (err) { return Promise.reject(err); } };
      const oJob = needOrient ? ask(DOE) : null;   // ← 동기적으로 바로 호출 (제스처 유지)
      const mJob = needMotion ? ask(DME) : null;
      const settled = await Promise.allSettled([oJob, mJob].filter(Boolean));
      let k = 0;
      let oRes = 'n/a', mRes = 'n/a';
      if (oJob) { const s = settled[k++]; grantedOrient = s.status === 'fulfilled' && s.value !== 'denied'; oRes = s.status + ':' + (s.status === 'fulfilled' ? s.value : (s.reason && s.reason.message) || 'error'); }
      if (mJob) { const s = settled[k++]; grantedMotion = s.status === 'fulfilled' && s.value !== 'denied'; mRes = s.status + ':' + (s.status === 'fulfilled' ? s.value : (s.reason && s.reason.message) || 'error'); }
      this._lastTiltPermission = { concurrent: true, needOrient, needMotion, grantedOrient, grantedMotion, orient: oRes, motion: mRes, elapsedMs: +(performance.now() - t0).toFixed(1) };
    }
    if (!grantedOrient && !grantedMotion) {
      return { ok: false, mode: this.controlMode, reason: 'denied' };
    }
    this._resetTiltRuntime();
    // v3.0.1: deviceorientation(상대)과 deviceorientationabsolute(절대)를 분리 등록 — 상대가 살아 있으면 절대는 무시(중복 방지)
    this._attachTiltListeners();
    this.controlMode = 'tilt';
    this.tiltAssist = false;
    this._pendingTiltAssist = false;
    return { ok: true, mode: 'tilt', sources: { orient: grantedOrient, motion: grantedMotion } };
  }

  // v4.1: 기울이기 런타임 초기화 (공통)
  _resetTiltRuntime() {
    this._tiltBase = null;
    this._tiltBaseBy = { orient: null, abs: null, motion: null };
    this._tiltDelta = 0;
    this._tiltEvents = 0;
    this._orientEvents = 0;
    this._absEvents = 0;
    this._motionEvents = 0;
    this._orientAt = 0;
    this._absAt = 0;
    this._motionAt = 0;
    this._tiltAt = 0;
    this._orientHist = [];
    this._absHist = [];
    this._motionHist = [];
    this._lastOrientDown = null;
    this._tiltDbg = null;
    this._tiltSmooth = null;
    this._tiltEma = null;
    this._tiltSmoothKind = null;
    this.tiltRaw = 0;
    this.tiltSteer = 0;
    this.tiltDeg = 0;
    this.tiltSource = 'none';
  }

  _attachTiltListeners() {
    if (!this._onOrient) this._onOrient = (e) => this._handleOrient(e, false);
    if (!this._onOrientAbs) this._onOrientAbs = (e) => this._handleOrient(e, true);
    if (!this._onMotion) this._onMotion = (e) => this._handleMotion(e);
    if (this._tiltListening) return;
    window.addEventListener('deviceorientation', this._onOrient, true);
    window.addEventListener('deviceorientationabsolute', this._onOrientAbs, true);
    window.addEventListener('devicemotion', this._onMotion, true);
    this._tiltListening = true;
  }

  // v4.1/v6: 출발 시 '터치 + 기울이기 함께(both)' 모드
  //  - Android Chrome/PC(요청 함수 없음): 레이싱 시작과 동시에 센서 리스너 연결 → 별도 활성화 버튼/단계 없이 바로 자이로 조향
  //    (controlMode 는 'touch' 유지 → ◀ ▶ 버튼 그대로 + 기울기 동시 작동)
  //  - iOS Safari(권한 필요): opts.gesture=true 로 '출발!' 탭 제스처 안에서 곧바로 requestPermission() 호출
  //    → 별도 '터치하여 활성화' 단계 없음. 거부·미지원이면 터치 버튼만으로 자동 폴백.
  async enableTiltAssist(opts = {}) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    if (this.controlMode === 'tilt' || this.tiltAssist || this._pendingTiltAssist) return { ok: true, mode: this.controlMode, assist: this.tiltAssist, pending: this._pendingTiltAssist };
    if (typeof window !== 'undefined' && window.isSecureContext === false) return { ok: false, reason: 'insecure' };
    const DOE = window.DeviceOrientationEvent;
    const DME = window.DeviceMotionEvent;
    if (typeof DOE === 'undefined' && typeof DME === 'undefined') return { ok: false, reason: 'unsupported' };
    const needOrient = typeof DOE !== 'undefined' && typeof DOE.requestPermission === 'function';
    const needMotion = typeof DME !== 'undefined' && typeof DME.requestPermission === 'function';
    if (needOrient || needMotion) {
      if (opts && opts.gesture) {
        // v6: 지금 이 호출이 사용자 제스처(출발! 탭) 안이므로 기다리지 않고 바로 권한을 묻습니다.
        this.gyroGestureRequest = true;
        return this.requestTiltAssistPermission();
      }
      this._pendingTiltAssist = true;
      return { ok: true, pending: true, mode: this.controlMode, assist: false };
    }
    this._resetTiltRuntime();
    this._attachTiltListeners();
    this.tiltAssist = true;
    this.gyroAutoOn = true;
    this.gyroGroup = 'android-auto';
    return { ok: true, mode: this.controlMode, assist: true, auto: true };
  }

  // v4.1/v6: 출발! 제스처 안에서 바로 권한 요청 (동시 호출 + Promise.allSettled)
  async requestTiltAssistPermission() {
    if (this.disposed) return { ok: false, skipped: true };
    if (!this._pendingTiltAssist && !this.gyroGestureRequest) return { ok: false, skipped: true };
    this._pendingTiltAssist = false;
    this.gyroGestureRequest = false;
    this.gyroGroup = 'ios-gesture';
    if (typeof window !== 'undefined' && window.isSecureContext === false) return { ok: false, reason: 'insecure' };
    const DOE = window.DeviceOrientationEvent;
    const DME = window.DeviceMotionEvent;
    if (typeof DOE === 'undefined' && typeof DME === 'undefined') return { ok: false, reason: 'unsupported' };
    const needOrient = typeof DOE !== 'undefined' && typeof DOE.requestPermission === 'function';
    const needMotion = typeof DME !== 'undefined' && typeof DME.requestPermission === 'function';
    let grantedOrient = typeof DOE !== 'undefined';
    let grantedMotion = typeof DME !== 'undefined';
    if (needOrient || needMotion) {
      const t0 = performance.now();
      const ask = (ctor) => { try { return Promise.resolve(ctor.requestPermission()); } catch (err) { return Promise.reject(err); } };
      const oJob = needOrient ? ask(DOE) : null;
      const mJob = needMotion ? ask(DME) : null;
      const settled = await Promise.allSettled([oJob, mJob].filter(Boolean));
      let k = 0;
      let oRes = 'n/a', mRes = 'n/a';
      if (oJob) { const s = settled[k++]; grantedOrient = s.status === 'fulfilled' && s.value !== 'denied'; oRes = s.status + ':' + (s.status === 'fulfilled' ? s.value : (s.reason && s.reason.message) || 'error'); }
      if (mJob) { const s = settled[k++]; grantedMotion = s.status === 'fulfilled' && s.value !== 'denied'; mRes = s.status + ':' + (s.status === 'fulfilled' ? s.value : (s.reason && s.reason.message) || 'error'); }
      this._lastTiltPermission = { concurrent: true, assist: true, needOrient, needMotion, grantedOrient, grantedMotion, orient: oRes, motion: mRes, elapsedMs: +(performance.now() - t0).toFixed(1) };
    }
    if (!grantedOrient && !grantedMotion) return { ok: false, reason: 'denied', mode: this.controlMode, assist: false };
    this._resetTiltRuntime();
    this._attachTiltListeners();
    this.tiltAssist = true;
    return { ok: true, mode: this.controlMode, assist: true };
  }

  _removeTilt() {
    try {
      if (this._onOrient) window.removeEventListener('deviceorientation', this._onOrient, true);
      if (this._onOrientAbs) window.removeEventListener('deviceorientationabsolute', this._onOrientAbs, true);
      if (this._onMotion) window.removeEventListener('devicemotion', this._onMotion, true);
    } catch (_) { /* noop */ }
    this._tiltListening = false;
    this._tiltBase = null;
    this._tiltBaseBy = { orient: null, abs: null, motion: null };
    this._tiltDelta = 0;
    this._orientHist = [];
    this._absHist = [];
    this._motionHist = [];
    this._lastOrientDown = null;
    this._tiltSmooth = null;
    this._tiltEma = null;
    this._tiltSmoothKind = null;
    this.tiltRaw = 0;
    this.tiltSteer = 0;
    this.tiltDeg = 0;
    this.tiltSource = 'none';
  }

  _pushHist(h, v) {
    h.push(v);
    if (h.length > 20) h.shift();
  }

  _histRange(h) {
    if (!h || h.length < 4) return 0;
    let mn = h[0], mx = h[0];
    for (const v of h) { if (v < mn) mn = v; if (v > mx) mx = v; }
    return mx - mn;
  }

  _handleOrient(e, isAbs = false) {
    if ((this.controlMode !== 'tilt' && !this.tiltAssist) || this.disposed || !e) return;
    const now = performance.now();
    const kind = isAbs ? 'abs' : 'orient';
    if (isAbs) {
      // v3.0.1: 안드로이드 크롬은 deviceorientation과 deviceorientationabsolute를 둘 다 보낸다.
      // 상대 deviceorientation이 살아 있으면(800ms 안) 절대값 이벤트는 중복이므로 무시하고 횟수만 기록
      this._absEvents++;
      this._absAt = now;
      if (this._orientEvents > 0 && now - this._orientAt < 800) return;
    }
    // v3.0.1: beta·gamma 둘 다 숫자여야 한다는 조건을 풀어, 한 축만 숫자인 기기에서도 동작
    const rawBeta = e.beta, rawGamma = e.gamma;
    const hasBeta = rawBeta !== null && rawBeta !== undefined && rawBeta !== '' && isFinite(Number(rawBeta));
    const hasGamma = rawGamma !== null && rawGamma !== undefined && rawGamma !== '' && isFinite(Number(rawGamma));
    if (!hasBeta && !hasGamma) return;
    const beta = hasBeta ? Number(rawBeta) : 0;
    const gamma = hasGamma ? Number(rawGamma) : 0;
    const b = beta * D2R, g = gamma * D2R;
    const ang = this._screenAngle();
    this._lastOrientDown = { x: Math.cos(b) * Math.sin(g), y: -Math.sin(b), z: -Math.cos(b) * Math.cos(g) };
    const raw = this._screenRollDeg(beta, gamma, ang);
    if (isAbs) this._pushHist(this._absHist, raw);
    else { this._orientAt = now; this._orientEvents++; this._pushHist(this._orientHist, raw); }
    this._tiltEvents++;
    this._tiltDbg = Object.assign({}, this._tiltDbg, { kind, beta: hasBeta ? +beta.toFixed(1) : null, gamma: hasGamma ? +gamma.toFixed(1) : null, hasBeta, hasGamma, orientRaw: +raw.toFixed(1), screenAngle: ang });
    this._noteTiltSample(kind, raw);
    if (this._tiltEvents === 1) console.debug('[racer][tilt] orient 첫 이벤트', { kind, beta, gamma, rawDeg: +raw.toFixed(2), angle: ang });
    this._selectTiltSource(now);
  }

  _handleMotion(e) {
    if ((this.controlMode !== 'tilt' && !this.tiltAssist) || this.disposed || !e) return;
    const ag = e.accelerationIncludingGravity;
    if (!ag) return;
    const x = Number(ag.x), y = Number(ag.y), z = Number(ag.z);
    if (!(isFinite(x) && isFinite(y) && isFinite(z))) return;
    const mag = Math.sqrt(x * x + y * y + z * z);
    if (mag < 2 || mag > 40) return;
    let dx = x / mag, dy = y / mag, dz = z / mag;
    const now = performance.now();
    // 플랫폼마다 accelerationIncludingGravity 부호가 달라, "아래" 방향이 되도록 부호를 맞춤
    let sgn = this._motionSign || 1;
    if (this._lastOrientDown && now - this._orientAt < 1500) {
      const dot = dx * this._lastOrientDown.x + dy * this._lastOrientDown.y + dz * this._lastOrientDown.z;
      if (Math.abs(dot) > 0.3) sgn = dot >= 0 ? 1 : -1;
    } else if (Math.abs(dz) > 0.15) {
      sgn = dz > 0 ? -1 : 1;
    }
    this._motionSign = sgn;
    dx *= sgn; dy *= sgn; dz *= sgn;
    const a = this._screenAngle() * D2R;
    const sx = dx * Math.cos(a) - dy * Math.sin(a);
    const raw = Math.asin(Math.max(-1, Math.min(1, sx))) * R2D;
    this._motionAt = now;
    this._motionEvents++;
    this._tiltEvents++;
    this._pushHist(this._motionHist, raw);
    this._tiltDbg = Object.assign({}, this._tiltDbg, { ax: +x.toFixed(1), ay: +y.toFixed(1), az: +z.toFixed(1), motionRaw: +raw.toFixed(1), motionSign: sgn });
    this._noteTiltSample('motion', raw);
    if (this._motionEvents === 1) console.debug('[racer][tilt] motion 첫 이벤트', { x, y, z, rawDeg: +raw.toFixed(2), angle: this._screenAngle() });
    this._selectTiltSource(now);
  }

  _selectTiltSource(now) {
    const orientAlive = this._orientEvents > 0 && now - this._orientAt < 700;
    // 상대 deviceorientation이 살아 있으면 절대값(deviceorientationabsolute)은 후보에서 제외 (중복 방지)
    const absAlive = !orientAlive && this._absEvents > 0 && now - this._absAt < 700;
    const orientKind = orientAlive ? 'orient' : (absAlive ? 'abs' : null);
    const motionAlive = this._motionEvents > 0 && now - this._motionAt < 700;
    if (!orientKind && !motionAlive) return;
    let next = this.tiltSource;
    if (orientKind && !motionAlive) {
      next = orientKind;
    } else if (!orientKind && motionAlive) {
      next = 'motion';
    } else {
      const oHist = orientKind === 'abs' ? this._absHist : this._orientHist;
      const oRange = this._histRange(oHist);
      const mRange = this._histRange(this._motionHist);
      if (next === 'motion') {
        // 움직임 센서로 넘어간 뒤 방향 센서가 다시 살아나면(진짜 기울기를 반영하면) 되돌아감
        if (oRange >= 1.2 && oRange >= mRange * 0.6) next = orientKind;
      } else if (mRange >= 1.5 && (oRange < 0.7 || mRange >= oRange * 1.8 + 0.6)) {
        // v3.0.1: deviceorientation 값이 고정값·잘못된 축(변화 거의 없음)인데 accelerationIncludingGravity가
        // 실제 기울기를 보여 주면(안드로이드 일부 태블릿) → 확실히 devicemotion으로 자동 폴백
        next = 'motion';
      } else if (next === 'none' || (next !== 'motion' && next !== orientKind)) {
        next = orientKind;   // 상대 ↔ 절대가 바뀌면 현재 살아 있는 방향 센서로
      }
    }
    if (!next || next === 'none') return;
    let raw;
    if (next === 'motion') raw = this._motionHist[this._motionHist.length - 1];
    else if (next === 'abs') raw = this._absHist[this._absHist.length - 1];
    else raw = this._orientHist[this._orientHist.length - 1];
    if (raw == null) return;
    if (next !== this.tiltSource) {
      console.debug('[racer][tilt] 센서 선택 →', next, { orientEvents: this._orientEvents, absEvents: this._absEvents, motionEvents: this._motionEvents });
      this.tiltSource = next;
    }
    this._applyRaw(next, raw, now);
  }

  _noteTiltSample(kind, rawDeg) {
    // 센서별 영점은 그 센서의 첫 측정에만 설정 (자동 드리프트 없음 · ⚖️ 버튼으로만 초기화)
    if (!this._tiltBaseBy) this._tiltBaseBy = { orient: null, abs: null, motion: null };
    if (this._tiltBaseBy[kind] == null) this._tiltBaseBy[kind] = rawDeg;
  }

  _applyRaw(kind, rawDeg, now) {
    this._noteTiltSample(kind, rawDeg);
    this._tiltBase = this._tiltBaseBy[kind];
    // v3.0.1: 센서값 급격한 튐 방지 — 한 이벤트에서 최대 TILT_MAX_STEP_DEG°만 따라가고(클램핑)
    //         + EMA 로우패스로 부드럽게. 센서가 바뀌거나 이벤트가 잠깐 끊겼다 돌아오면 영점에서 새로 시작.
    if (now && this._tiltAt && (now - this._tiltAt > 450)) this._tiltSmoothKind = null;
    if (this._tiltSmoothKind !== kind || this._tiltSmooth == null || this._tiltEma == null) {
      this._tiltSmoothKind = kind;
      this._tiltSmooth = this._tiltBase;
      this._tiltEma = this._tiltBase;
    }
    let step = rawDeg - this._tiltSmooth;
    if (step > TILT_MAX_STEP_DEG) step = TILT_MAX_STEP_DEG;
    else if (step < -TILT_MAX_STEP_DEG) step = -TILT_MAX_STEP_DEG;
    this._tiltSmooth += step;
    this._tiltEma += (this._tiltSmooth - this._tiltEma) * TILT_EMA_ALPHA;
    this._tiltDelta = this._tiltEma - this._tiltBase;
    this._setSteerFromDelta();
    this._tiltAt = now || performance.now();
  }

  _setSteerFromDelta() {
    const signed = this.tiltInvert ? -this._tiltDelta : this._tiltDelta;
    this.tiltDeg = signed;
    const a = Math.abs(signed);
    let v = 0;
    if (a > TILT_DEAD_DEG) v = Math.sign(signed) * Math.min(1, (a - TILT_DEAD_DEG) / (TILT_FULL_DEG - TILT_DEAD_DEG));
    this.tiltRaw = Math.max(-1, Math.min(1, v));
  }

  // ⚖️ 영점: 지금 자세를 가운데(0)로
  resetTiltZero() {
    this._tiltBaseBy = { orient: null, abs: null, motion: null };
    this._tiltBase = null;
    this._tiltDelta = 0;
    this._tiltSmooth = null;
    this._tiltEma = null;
    this._tiltSmoothKind = null;
    this.tiltDeg = 0;
    this.tiltRaw = 0;
    this.tiltSteer = 0;
    this.tiltZeroCount = (this.tiltZeroCount || 0) + 1;
    return true;
  }

  // ↔ 반전: 좌우 방향 뒤집기 (localStorage 기억)
  setTiltInvert(v) {
    this.tiltInvert = !!v;
    try { localStorage.setItem(TILT_INVERT_KEY, this.tiltInvert ? '1' : '0'); } catch (_) { /* noop */ }
    this._setSteerFromDelta();
    return this.tiltInvert;
  }

  // v3.0.1: 기울이기 모드 게이지 아래에 아주 작게 보여 주는 실시간 디버그 (스크린샷 한 장으로 원인 진단)
  // 예) source:orient · β:0.0 γ:12.0 · angle:0 · events o:42 a:0 m:38 · steer:+0.85
  //     → 센서소스(orient/abs/motion/none) · 원본 beta/gamma · screenAngle · 이벤트수 · 최종 조향값(tiltRaw→tiltSteer)
  tiltReadoutText() {
    const d = this._tiltDbg || {};
    const f = (v) => (v === null || v === undefined || !isFinite(Number(v))) ? '-' : Number(v).toFixed(1);
    const oN = this._orientEvents || 0, aN = this._absEvents || 0, mN = this._motionEvents || 0;
    const src = this.tiltSource || 'none';
    const hasO = (oN + aN) > 0;
    const steer = Number(this.tiltSteer) || 0;
    let s = `source:${src} · β:${hasO ? f(d.beta) : '-'} γ:${hasO ? f(d.gamma) : '-'} · angle:${this._screenAngle()} · events o:${oN} a:${aN} m:${mN} · steer:${(steer >= 0 ? '+' : '') + steer.toFixed(2)}`;
    if (src === 'motion' && mN) s += ` · acc ${f(d.ax)} ${f(d.ay)} ${f(d.az)}`;
    return s;
  }

  getTiltState() {
    const d = this._tiltDbg || {};
    return {
      mode: this.controlMode,
      source: this.tiltSource,
      rawDeg: +Number(this.tiltDeg || 0).toFixed(2),
      base: this._tiltBase == null ? null : +Number(this._tiltBase).toFixed(2),
      tiltRaw: +Number(this.tiltRaw || 0).toFixed(3),
      steer: +Number(this.tiltSteer || 0).toFixed(3),
      steerInput: (this.controlMode === 'tilt' || this.tiltAssist) ? +Number(this._inputSteer() || 0).toFixed(3) : 0,
      ema: this._tiltEma == null ? null : +Number(this._tiltEma).toFixed(2),
      smooth: this._tiltSmooth == null ? null : +Number(this._tiltSmooth).toFixed(2),
      deadZone: TILT_DEAD_DEG, fullDeg: TILT_FULL_DEG, maxStep: TILT_MAX_STEP_DEG, emaAlpha: TILT_EMA_ALPHA,
      invert: !!this.tiltInvert,
      events: this._tiltEvents,
      orientEvents: this._orientEvents,
      absEvents: this._absEvents,
      motionEvents: this._motionEvents,
      orientRange: +Number(this._histRange(this._orientHist)).toFixed(2),
      absRange: +Number(this._histRange(this._absHist)).toFixed(2),
      motionRange: +Number(this._histRange(this._motionHist)).toFixed(2),
      screenAngle: this._screenAngle(),
      zeroCount: this.tiltZeroCount || 0,
      secureContext: (typeof window !== 'undefined') ? window.isSecureContext !== false : true,
      msSinceEvent: (this._orientAt || this._absAt || this._motionAt) ? Math.round(performance.now() - Math.max(this._orientAt || 0, this._absAt || 0, this._motionAt || 0)) : -1,
      beta: d.beta == null ? null : d.beta, gamma: d.gamma == null ? null : d.gamma,
      ax: d.ax == null ? null : d.ax, ay: d.ay == null ? null : d.ay, az: d.az == null ? null : d.az,
      orientRaw: d.orientRaw == null ? null : d.orientRaw, motionRaw: d.motionRaw == null ? null : d.motionRaw,
      permission: this._lastTiltPermission,
      readout: this.tiltReadoutText(),
    };
  }

  horn() {
    if (this.disposed) return;
    this.hornCount++;
    this.hornT = 0.32;
    let hornInfo = null;
    try { hornInfo = this.sound.horn(this.carId); } catch (_) { hornInfo = null; }
    if (this.state === 'running' || this.state === 'ready') this.carY += 0.16;
    this.onEvent('horn', { count: this.hornCount, carId: this.carId, kind: hornInfo ? hornInfo.kind : 'dual' });
  }

  // ---------- 프레임 루프 ----------
  _loop(now) {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._loop);
    let raw = (now - this._last) / 1000;
    this._last = now;
    if (!isFinite(raw) || raw < 0) raw = 0;
    const rawClamped = Math.min(raw, 0.08);
    const dt = rawClamped * this.timeScale;
    this.frame++;
    this.time += dt;

    // 기울이기: 센서 이벤트가 끊기면 조향을 부드럽게 가운데로
    if ((this.controlMode === 'tilt' || this.tiltAssist) && this._tiltAt && performance.now() - this._tiltAt > 450 && this.tiltRaw !== 0) {
      this.tiltRaw *= Math.exp(-dt * 8);
      if (Math.abs(this.tiltRaw) < 0.01) this.tiltRaw = 0;
    }

    if (this.state === 'ready') this._updateReady(dt);
    else if (this.state === 'running') this._updateRunning(dt);
    else this._updateFinish(dt);

    // 경적 잔짝
    if (this.hornT > 0) this.hornT = Math.max(0, this.hornT - dt);

    // 시렌 반짝임
    const siren = this.car.siren;
    if (siren && siren.length) {
      for (const s of siren) {
        const k = 0.25 + 2.0 * Math.max(0, Math.sin(this.time * 9 + s.phase));
        s.mat.emissiveIntensity = k;
      }
    }

    this._updateCamera(dt);
    this.world.update(dt, this.s, this.time, this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  _inputSteer() {
    // 터치/키보드가 눌리면 기울이기 모드에서도 그쪽을 우선 (작은 보조 버튼)
    const k = ((this.touch.right || this.keys.right) ? 1 : 0) - ((this.touch.left || this.keys.left) ? 1 : 0);
    if (k !== 0) return k;
    if (this.controlMode === 'tilt' || this.tiltAssist) return this.tiltSteer;
    return 0;
  }

  _updateReady(dt) {
    this.readyT += dt;
    // 출발 전: 차 앞모습이 살짝 보이도록 천천히 돌며 기다림
    const cx = roadCenter(0);
    const ang = -0.55 + this.readyT * 0.34;
    const target = new THREE.Vector3(cx + Math.sin(ang) * 9.4, 3.05, -Math.cos(ang) * 9.8);
    const k = 1 - Math.exp(-dt * 5);
    this._camPos.lerp(target, k);
    this._lookPos.lerp(new THREE.Vector3(cx, 1.35, -0.4), k);
    this._placeCar(0, 0, 0.4);
    this._wheelIdle(dt);
    if (this.readyT >= READY_TIME) {
      this.state = 'running';
      this.sound.startEngine();
      this.onEvent('start', {});
    }
  }

  _updateRunning(dt) {
    this.elapsed += dt;
    if (this.bumpCooldown > 0) this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);

    // 조향
    const input = this._inputSteer();
    this.steerSmooth += (input - this.steerSmooth) * Math.min(1, dt * 10);
    this.tiltSteer += (this.tiltRaw - this.tiltSteer) * Math.min(1, dt * 10);

    // 속도 (자동 가속 + 부스트)
    const isBoost = this.boostTime > 0;
    if (isBoost) this.boostTime = Math.max(0, this.boostTime - dt);
    const targetSpeed = BASE_SPEED * (isBoost ? BOOST_MULT : 1);
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * (isBoost ? 5 : 2.6));
    const prevS = this.s;
    this.s += this.speed * dt;

    // 좌우 이동 (부드러운 관성)
    this.lateralVel += this.steerSmooth * 21 * dt;
    this.lateralVel *= Math.exp(-dt * 3.4);
    this.lateral += this.lateralVel * dt;

    // 부드러운 안전 가드레일: 밖으로 나가지 않고 살짝 튕겨 돌아옴
    if (this.lateral > MAX_LAT) {
      this.lateral = MAX_LAT - (this.lateral - MAX_LAT) * 0.2;
      if (this.lateralVel > 0) {
        this.lateralVel = -Math.max(1.4, this.lateralVel * 0.45);
        this._bump();
      }
      this.lateral = Math.min(this.lateral, MAX_LAT);
    } else if (this.lateral < -MAX_LAT) {
      this.lateral = -MAX_LAT + (-MAX_LAT - this.lateral) * 0.2;
      if (this.lateralVel < 0) {
        this.lateralVel = Math.max(1.4, -this.lateralVel * 0.45);
        this._bump();
      }
      this.lateral = Math.max(this.lateral, -MAX_LAT);
    }

    // 점프
    let carY = 0;
    if (this.jumpTime > 0) {
      this.jumpTime = Math.max(0, this.jumpTime - dt);
      const t = 1 - this.jumpTime / JUMP_TIME;
      carY = Math.sin(Math.PI * t) * JUMP_HEIGHT;
    }

    // 차 배치
    const steer = this.steerSmooth;
    this._placeCar(this.s, this.lateral, steer, carY, isBoost);
    this._wheelSpin(dt, this.speed);

    // 별 먹기 (프레임이 느려도 건너뛰지 않도록 지나간 구간 전체를 검사)
    for (let i = 0; i < this.world.stars.length; i++) {
      const st = this.world.stars[i];
      if (st.collected) continue;
      if (st.s >= prevS - 2.7 && st.s <= this.s + 2.7 && Math.abs(st.lateral - this.lateral) < 2.0) {
        st.collected = true;
        st.pop = 0.28;
        this.starsCollected++;
        this.sound.ding();
        this._spawnBurst(roadCenter(st.s) + st.lateral, st.baseY + carY, -st.s);
        this.onEvent('star', { count: this.starsCollected, total: STAR_COUNT });
      }
    }

    // 부스트 패드
    for (const pad of this.world.pads) {
      if (pad.used) continue;
      if (pad.s >= prevS - 3.0 && pad.s <= this.s + 3.0 && Math.abs(this.lateral - pad.lateral) < 2.7) {
        pad.used = true;
        this.boostTime = BOOST_TIME;
        this.boostHits++;
        this.sound.boost();
        this.onEvent('boost', {});
      }
    }

    // 점프대
    for (const ramp of this.world.ramps) {
      if (ramp.used) continue;
      if (ramp.s >= prevS - 2.1 && ramp.s <= this.s + 2.1 && Math.abs(this.lateral - ramp.lateral) < 2.7 && this.jumpTime <= 0) {
        ramp.used = true;
        this.jumpTime = JUMP_TIME;
        this.jumpHits++;
        this.sound.jump();
        this.onEvent('jump', {});
      }
    }

    // 결승선!
    if (this.s >= LENGTH) {
      this.s = LENGTH;
      this.state = 'finish';
      this.finishT = 0;
      this.speed = Math.min(this.speed, BASE_SPEED * 1.1);
      this.sound.stopEngine();
      this.sound.fanfare();
      this.onEvent('finish', { stars: this.starsCollected });
    }

    this._updateBurst(dt);
    // v3.0.1: 속도 비율(0~1)과 부스터 여부로 엔진 "부웅~" 실시간 갱신 (멈추면 작아지고 빨라지면 커짐)
    this.sound.updateEngine(Math.min(1, this.speed / BASE_SPEED), isBoost);
  }

  _updateFinish(dt) {
    this.finishT += dt;
    this.speed *= Math.exp(-dt * 2.0);
    this.s = Math.min(LENGTH + 6.5, this.s + this.speed * 0.35 * dt);
    if (this.jumpTime > 0) this.jumpTime = Math.max(0, this.jumpTime - dt);
    this.steerSmooth *= Math.exp(-dt * 4);
    this._placeCar(this.s, this.lateral, 0, 0, false);
    this._wheelSpin(dt, this.speed * 0.5);
    this._updateBurst(dt);

    // 차 앞모습이 보이도록 빙그르르 돌며 환호
    const cx = roadCenter(this.s) + this.lateral;
    const carZ = -this.s;
    const ang = -0.25 + Math.min(1.0, this.finishT * 0.42);
    const radius = 8.6;
    const target = new THREE.Vector3(cx + Math.sin(ang) * radius, 3.1 + Math.sin(Math.min(this.finishT, 2.2) * 0.8) * 0.3, carZ - Math.cos(ang) * radius);
    const k = 1 - Math.exp(-dt * 2.6);
    this._camPos.lerp(target, k);
    this._lookPos.lerp(new THREE.Vector3(cx - 3.9, 1.35, carZ), k);
    if (this.state === 'finish' && this.finishT > 2.4) {
      this.state = 'done';
      this.onEvent('done', { stars: this.starsCollected });
    }
  }

  _bump() {
    if (this.bumpCooldown > 0) return;
    this.bumpCooldown = 0.45;
    this.bumpCount++;
    this.sound.bump();
    this.onEvent('bump', {});
  }

  _placeCar(s, lateral, steer, carY = 0, isBoost = false) {
    const x = roadCenter(s) + lateral;
    const slope = roadSlope(s);
    const g = this.car.group;
    const bob = this.state === 'running' ? Math.sin(this.time * 15) * 0.018 * Math.min(1, this.speed / BASE_SPEED) : Math.sin(this.time * 3) * 0.02;
    g.position.set(x, carY + bob + this.hornT * 0.35, -s);
    let pitchX = 0;
    if (this.jumpTime > 0) {
      const t = 1 - this.jumpTime / JUMP_TIME;
      pitchX = Math.cos(Math.PI * t) * 0.2;
    } else if (isBoost) {
      pitchX = 0.05;
    }
    g.rotation.set(pitchX, -Math.atan(slope) - steer * 0.09, -steer * 0.14);
    this.carY = carY;

    // 발밑 그림자
    this.blobShadow.position.set(x, 0.115, -s);
    this.blobShadow.rotation.z = -Math.atan(slope);
    const sh = 1 / (1 + carY * 0.28);
    this.blobShadow.scale.set(1.25 * sh, 0.85 * sh, 1);
    this.blobShadow.material.opacity = 0.22 * sh;

    // 햇살 그림자도 차를 따라옴
    this.sun.position.set(x + 26, 52, -s + 20);
    this.sun.target.position.set(x, 0, -s - 8);
  }

  _wheelSpin(dt, speed) {
    const wheels = this.car.wheels;
    if (!wheels || !wheels.length) return;
    const spin = (speed * dt) / 0.64;
    for (const w of wheels) w.rotation.x -= spin;
  }

  _wheelIdle(dt) {
    const wheels = this.car.wheels;
    if (!wheels || !wheels.length) return;
    for (const w of wheels) w.rotation.x -= dt * 0.15;
  }

  _spawnBurst(x, y, z) {
    for (let n = 0; n < 10; n++) {
      const i = this._burstNext;
      this._burstNext = (this._burstNext + 1) % this._burstCount;
      const a = Math.random() * Math.PI * 2;
      const up = 1.5 + Math.random() * 3.5;
      const sp = 2 + Math.random() * 4;
      this._burstPos[i * 3] = x;
      this._burstPos[i * 3 + 1] = y;
      this._burstPos[i * 3 + 2] = z;
      this._burstVel[i * 3] = Math.cos(a) * sp;
      this._burstVel[i * 3 + 1] = up;
      this._burstVel[i * 3 + 2] = Math.sin(a) * sp;
      this._burstLife[i] = 0.5 + Math.random() * 0.25;
    }
    this._burstPoints.geometry.attributes.position.needsUpdate = true;
  }

  _updateBurst(dt) {
    let any = false;
    for (let i = 0; i < this._burstCount; i++) {
      if (this._burstLife[i] <= 0) continue;
      any = true;
      this._burstLife[i] -= dt;
      if (this._burstLife[i] <= 0) {
        this._burstPos[i * 3 + 1] = -999;
        continue;
      }
      this._burstPos[i * 3] += this._burstVel[i * 3] * dt;
      this._burstPos[i * 3 + 1] += this._burstVel[i * 3 + 1] * dt;
      this._burstPos[i * 3 + 2] += this._burstVel[i * 3 + 2] * dt;
      this._burstVel[i * 3 + 1] -= 5 * dt;
    }
    if (any) this._burstPoints.geometry.attributes.position.needsUpdate = true;
  }

  _updateCamera(dt) {
    if (this.state === 'running') {
      const s = this.s;
      const cx = roadCenter(s);
      const ahead = roadCenter(s + 9);
      const carX = cx + this.lateral;
      const carZ = -s;
      const isBoost = this.boostTime > 0;
      const desired = new THREE.Vector3(
        carX * 0.55 + ahead * 0.45,
        5.0 + this.carY * 0.4 + (isBoost ? 0.15 : 0),
        carZ + 11.2 + (isBoost ? 0.9 : 0)
      );
      const k = 1 - Math.exp(-dt * 5.5);
      this._camPos.lerp(desired, k);
      this._lookPos.lerp(new THREE.Vector3(carX * 0.5 + ahead * 0.5, 1.75 + this.carY * 0.35, carZ - 10), k);
      const targetFov = isBoost ? 67 : 58;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
    } else if (this.state === 'ready') {
      const targetFov = 55;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    } else {
      const targetFov = 54;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookPos);
  }

  // ---------- 테스트/디버그용 ----------
  getAudioInfo() {
    try { return this.sound.getInfo(); } catch (_) { return null; }
  }

  setTimeScale(k) {
    this.timeScale = Math.max(0.1, Math.min(8, Number(k) || 1));
  }

  warpTo(progress, { collectBehind = false, lateral = null } = {}) {
    if (this.state !== 'running') return false;
    const target = Math.max(0, Math.min(0.995, Number(progress))) * LENGTH;
    this.s = Math.max(this.s, target);
    if (lateral != null) { this.lateral = lateral; this.lateralVel = 0; }
    this.boostTime = 0;
    this.jumpTime = 0;
    for (const st of this.world.stars) {
      if (!st.collected && st.s < this.s - 3 && collectBehind) {
        st.collected = true;
        st.mesh.visible = false;
        this.starsCollected++;
        this.onEvent('star', { count: this.starsCollected, total: STAR_COUNT });
      }
    }
    for (const p of this.world.pads) if (p.s < this.s - 3) p.used = true;
    for (const r of this.world.ramps) if (r.s < this.s - 3) r.used = true;
    // 카메라를 새 위치로 순간 이동
    const cx = roadCenter(this.s);
    this._camPos.set(cx + this.lateral * 0.55, 5.35, -this.s + 11.9);
    this._lookPos.set(cx + this.lateral * 0.5, 1.75, -this.s - 10);
    return true;
  }

  nextStar() {
    for (const st of this.world.stars) {
      if (!st.collected && st.s > this.s - 1) return { s: st.s, ds: st.s - this.s, lateral: st.lateral };
    }
    return null;
  }

  getState() {
    return {
      state: this.state,
      s: this.s,
      progress: this.s / LENGTH,
      lateral: this.lateral,
      lateralVel: this.lateralVel,
      speed: this.speed,
      stars: this.starsCollected,
      totalStars: STAR_COUNT,
      boostActive: this.boostTime > 0,
      boostTime: this.boostTime,
      jumpActive: this.jumpTime > 0,
      boostHits: this.boostHits,
      jumpHits: this.jumpHits,
      hornCount: this.hornCount,
      bumpCount: this.bumpCount,
      controlMode: this.controlMode,
      tiltAssist: !!this.tiltAssist,
      gyro: {
        autoOn: !!this.gyroAutoOn, group: this.gyroGroup || null, assist: !!this.tiltAssist,
        pending: !!this._pendingTiltAssist, gestureRequest: !!this.gyroGestureRequest,
        events: this._tiltEvents || 0, source: this.tiltSource || 'none',
        permission: this._lastTiltPermission || null, listening: !!this._tiltListening,
      },
      tiltRaw: this.tiltRaw,
      tiltDeg: this.tiltDeg,
      tiltSource: this.tiltSource,
      tiltInvert: this.tiltInvert,
      muted: this.muted,
      timeScale: this.timeScale,
      elapsed: this.elapsed,
      frame: this.frame,
      disposed: this.disposed,
      readyT: this.readyT,
      finishT: this.finishT,
      engineAudio: this.sound ? { hasEngine: !!this.sound.engine, ctxState: this.sound.ctx ? this.sound.ctx.state : 'none', ...(this.sound.engineState || {}) } : null,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    try { cancelAnimationFrame(this._raf); } catch (_) { /* noop */ }
    try { window.removeEventListener('resize', this._onResize); } catch (_) { /* noop */ }
    try { window.removeEventListener('orientationchange', this._onResize); } catch (_) { /* noop */ }
    try { window.removeEventListener('keydown', this._onKeyDown); } catch (_) { /* noop */ }
    try { window.removeEventListener('keyup', this._onKeyUp); } catch (_) { /* noop */ }
    try { this._removeTilt(); } catch (_) { /* noop */ }
    try { if (this._ro) this._ro.disconnect(); } catch (_) { /* noop */ }
    try { this.sound.dispose(); } catch (_) { /* noop */ }
    try { this.world.dispose(); } catch (_) { /* noop */ }
    try { disposeTree(this.car.group); } catch (_) { /* noop */ }
    try { this.blobShadow.geometry.dispose(); this.blobShadow.material.dispose(); } catch (_) { /* noop */ }
    try {
      this._burstPoints.geometry.dispose();
      this._burstPoints.material.map.dispose();
      this._burstPoints.material.dispose();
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
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.sound = null;
  }
}
