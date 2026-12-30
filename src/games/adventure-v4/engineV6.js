// GAME 02 v6 — 공룡 자동차 대모험 2.5D 「새 공룡섬 자연지형 맵」 테스트 경로(#/adventure-v6-island) 엔진
// v4 엔진(engine.js)을 복사해 v6 월드 데이터·자연지형 페인트·도로 전환 페이드·표면 판정만 바꿨습니다. 본 경로(v4)는 그대로입니다.
// - L0 하늘/구름(0.15x) → L1 원경 화산·능선(0.35x) → L2 지형(바다·모래·잔디·강·도로·광장 1.0x)
//   → L3 Y-정렬 오브젝트(건물·나무·꽃·바위·동굴·다리·울타리·2.5D 공룡 6종·탐험차)
//   → L4 민호님 GLB 2종(멀티앵글 투명 스프라이트 캐시; 같은 Y-정렬 큐에 넣어 깊이감 유지)
//   → L5 전경 파티클(벚꽃 꽃잎·폭포 안개·흙먼지·별가루·하트) → L6 HUD(DOM · 미니맵 Canvas)
// 렌더링은 이 파일, 좌표·충돌·상호작용 수치는 worldData.js 에서만 가져옵니다.
import { RacerSound } from '../racer/sound.js';
import {
  WORLD, SCALE, PLAZA, RING, ringPoint, shoreX, RIVER, ROADS, nearestRoad, START, BUILDINGS, PROP_KINDS, PROPS,
  DINO_DEFS, GREET_TIME, GREET_COOLDOWN, GREET_BOUNCE_HZ, WANDER_RADIUS, STARS, STAR_TOTAL, STAR_RADIUS, STAR_HOVER,
  CAR, MAP, worldToMap, obstacleList, zoneFor, ZONES, ZONE_TOTAL, zoneInfo,
  EGGS, EGG_RADIUS, EGG_WOBBLE_TIME, eggFootprints, bridgeDeckCenter,
  INTERACTION, resolveCarPosition, clearanceAt, shapeList,
  EXHIBIT_SLOTS, EXHIBIT_MAX, EXHIBIT_REACT, EXHIBIT_NEAR_RADIUS, EXHIBIT_TAP_PAD,
  SURF_MAP, V6_HOUSE, V6_BRIDGE, V6_DECOR_PADS, CAMP, CAMP_ITEMS,
} from './worldDataV6.js';
// v5.0: 미니게임 완성 결과(공룡 집·새 다리·꾸미기)를 공룡섬에 영구 표시 (읽기 전용, meta.minigames)
// v5.1: 미션 19/19 황금 왕관 보상 판정에도 사용
import { normalizeMinigames, MISSION_TOTAL, starTotal } from '../minigames/data.js';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const ASSET_DIR = './assets/renewal-25d/';
const V51_DIR = './assets/v51/';
const V6_DIR = './assets/v6/'; // v6 자동 생성 지형 장식(이끼 바위·화석 바위) + v6.1 캠프 2.5D 소품(모닥불·통나무 의자)
const CELEBRATE_TIME = 5.6;        // 별 10개 축하 연출 지속(초)
const PARADE_TIME = 6.8;           // v5.1: 미션 19/19 황금 왕관 퍼레이드 지속(초)
const EXHIBIT_EASEL_H = 168;       // v5.1: 색칠한 공룡 전시대(이젤) 높이(월드 px)
const EMPTY_EASEL_SLOT = 2;        // 색칠 데이터가 없을 때 귀여운 안내판을 세울 자리 (광장 남쪽)
export const DINO_GREET_STYLES = ['neckSway', 'stomp', 'roarBounce', 'airLoop', 'tailSway', 'happyHop', 'spin', 'rapidHop'];
// v5.1.0: 2D 도형을 대체하는 2.5D 투명 WebP (v4.1 스프라이트 장수(spritesLoaded=42)에는 포함하지 않음)
export const V51_SPRITE_NAMES = ['lamp', 'playground', 'bridge_west', 'easel'];
// v6.0: 무료 자동화 파이프라인으로 만든 새 지형 장식 2종 (spritesLoaded=42 검증에는 포함하지 않음)
export const V6_SPRITE_NAMES = ['mossrock', 'fossilrock', 'campfire', 'logseat'];

// ---------- 공룡 8종 고유 인사 동작 (순수 함수 — 테스트에서도 직접 검증) ----------
// 반환: { extraY, rot, scaleX, scaleY, shiftX, shiftZ, spinFlip }
export function greetPoseFor(style, ge) {
  const p = { extraY: 0, rot: 0, scaleX: 1, scaleY: 1, shiftX: 0, shiftZ: 0, spinFlip: false };
  if (style === 'neckSway') {
    // 브라키오: 길쭉 목을 위로 쭉 펴며 기지개 + 좌우로 흔들기
    p.scaleY = 1 + 0.10 * Math.max(0, Math.sin(ge * 2.6));
    p.scaleX = 1 - 0.04 * Math.max(0, Math.sin(ge * 2.6));
    p.rot = Math.sin(ge * 4.2) * 0.07;
    p.extraY = Math.abs(Math.sin(ge * Math.PI * 1.8)) * 10;
  } else if (style === 'stomp') {
    // 트리케라: 발 구르기 + 뿔 흔들기
    const s = Math.abs(Math.sin(ge * Math.PI * 4.0));
    p.extraY = s * 14;
    p.rot = Math.sin(ge * Math.PI * 4.0 + 0.4) * 0.09;
    p.scaleX = 1 + 0.06 * Math.sin(ge * Math.PI * 4.0);
    p.scaleY = 1 - 0.04 * s;
  } else if (style === 'roarBounce') {
    // 티라노: 크게 포효하며 크게 바운스
    const s = Math.abs(Math.sin(ge * Math.PI * 2.2));
    p.extraY = s * 30;
    p.scaleY = 1 + 0.10 * Math.abs(Math.sin(ge * 3.8));
    p.scaleX = 1 - 0.06 * Math.abs(Math.sin(ge * 3.8));
    p.rot = Math.sin(ge * 8.0) * 0.04;
  } else if (style === 'airLoop') {
    // 프테라: 공중 선회(원 궤도) + 날갯짓
    p.shiftX = Math.sin(ge * 2.4) * 40;
    p.shiftZ = Math.cos(ge * 2.4) * 18;
    p.extraY = 26 + Math.abs(Math.sin(ge * Math.PI * 5.0)) * 18;
    p.rot = Math.sin(ge * 2.4) * 0.16;
    p.scaleY = 1 + 0.05 * Math.sin(ge * Math.PI * 5.0);
  } else if (style === 'tailSway') {
    // 스테고: 꼬리(몸 전체) 살랑살랑 좌우로
    p.rot = Math.sin(ge * 6.5) * 0.13;
    p.extraY = Math.abs(Math.sin(ge * Math.PI * 2.0)) * 8;
    p.shiftX = Math.sin(ge * 6.5) * 6;
  } else if (style === 'happyHop') {
    // 파라사우롤로푸스: 경쾌한 폴짝폴짝
    const s = Math.abs(Math.sin(ge * Math.PI * 3.2));
    p.extraY = s * 26;
    p.rot = Math.sin(ge * Math.PI * 3.2) * 0.07;
    p.scaleY = 1 + 0.06 * s;
  } else if (style === 'spin') {
    // 안킬로: 빙글빙글 회전
    p.scaleX = 0.28 + 0.72 * Math.abs(Math.cos(ge * 6.4));
    p.spinFlip = Math.cos(ge * 6.4) < 0;
    p.extraY = Math.abs(Math.sin(ge * Math.PI * 3.0)) * 10;
    p.rot = Math.sin(ge * 6.4) * 0.05;
  } else if (style === 'rapidHop') {
    // 벨로키랍토르: 빠른 깡총깡총
    const s = Math.abs(Math.sin(ge * Math.PI * 7.0));
    p.extraY = s * 16;
    p.rot = Math.sin(ge * Math.PI * 7.0) * 0.08;
    p.scaleX = 1 + 0.04 * Math.sin(ge * Math.PI * 7.0);
  }
  return p;
}

const SPRITE_NAMES = [
  'car_f34', 'car_r34', 'car_front', 'car_rear', 'car_side',
  'dino_trex', 'dino_stego', 'dino_ptera', 'dino_para', 'dino_ankylo', 'dino_raptor',
  'bldg_hospital', 'bldg_garage', 'bldg_fire', 'bldg_lab',
  'tree_sakura', 'tree_green', 'tree_palm', 'flowers', 'bush', 'rock', 'cave', 'waterfall', 'fence', 'bridge',
  'sky_far_volcano',
];

export function parseDebugFlag(search, hash) {
  const q = String(search || '');
  const hq = String(hash || '').split('?')[1] || '';
  const hit = (s) => /(?:^|[?&])debug=1(?:&|$)/.test(s) || /(?:^|[?&])debug=true(?:&|$)/.test(s);
  return hit(q) || hit(hq);
}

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

export class AdventureV6Engine {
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
    // v4.1: 디버그 모드(?debug=1 또는 opts.debug 또는 F2) — 실제 플레이에서는 충돌 영역 완전 숨김
    this.debug = opts.debug != null ? !!opts.debug
      : (typeof window !== 'undefined' && (parseDebugFlag(location.search, location.hash) || window.__ADV4_DEBUG === true));
    this.debugDrawCount = 0;
    this.builtDrawCount = 0;
    // v5.0: 미니게임 영구 구조물 (meta.minigames.built / decor)
    this.mg = normalizeMinigames(opts.meta && opts.meta.minigames);
    this.missionsDone = starTotal(this.mg);
    this.builtItems = [];
    this.builtGround = [];
    this.setMinigames(this.mg);
    this._ready = false;

    // --- 위치·상태 ---
    const adv = (opts.meta && opts.meta.adventureV6) || {};
    this.collected = new Set((Array.isArray(adv.collectedStars) ? adv.collectedStars : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= STAR_TOTAL));
    this.greetedIds = Array.isArray(adv.greeted) ? adv.greeted.slice() : [];
    this.visitedZones = new Set(Array.isArray(adv.visitedZones) ? adv.visitedZones.filter((id) => zoneInfo(id)) : []);
    this.visitedBuildings = new Set(Array.isArray(adv.visitedBuildings) ? adv.visitedBuildings.filter((id) => BUILDINGS.some((b) => b.id === id)) : []);
    this.hatchedEggs = new Set(Array.isArray(adv.hatchedEggs) ? adv.hatchedEggs.filter((id) => EGGS.some((e) => e.id === id)) : []);
    this.celebrated = !!adv.celebrated;
    // v5.1: 미션 19/19 황금 왕관 퍼레이드(1회) · 색칠한 공룡 전시대 상태
    this.crownCelebrated = !!adv.crownCelebrated;
    this.crown = false;
    this.paradeT = 0;
    this.paradeCount = 0;
    this.lastParade = null;
    this.exhibits = [];
    this.exhibitsLoaded = 0;
    this.exhibitsSet = false;
    this.exhibitEmpty = true;
    this.exhibitReacts = 0;
    this.exhibitNearCount = 0;
    this.lastExhibit = null;
    this.exhibitDrawCount = 0;
    this.hornTone = adv.hornTone === 'fanfare' ? 'fanfare' : 'normal';
    let startPos = START;
    if (adv.pos && Number.isFinite(adv.pos.x) && Number.isFinite(adv.pos.z) && Number.isFinite(adv.pos.heading)
      && adv.pos.x > 40 && adv.pos.x < WORLD.w - 40 && adv.pos.z > 260 && adv.pos.z < WORLD.h - 30) {
      // 저장 위치가 장애물 안이면 시작 위치로 안전 복귀 (v4.1: 정밀 충돌 형태로 검사)
      const rs = resolveCarPosition(adv.pos.x, adv.pos.z, CAR.radius, shapeList());
      const bad = Math.hypot(rs.x - adv.pos.x, rs.z - adv.pos.z) > 1.5;
      if (!bad && adv.pos.x < shoreX(adv.pos.z) - WORLD.seaMargin) startPos = { x: adv.pos.x, z: adv.pos.z, heading: adv.pos.heading };
    }
    this.car = {
      x: startPos.x, z: startPos.z, heading: startPos.heading,
      speed: 0, yawRate: 0, yawTarget: 0, jumpY: 0, vy: 0, onGround: true,
    };
    this.safePos = { x: startPos.x, z: startPos.z, heading: startPos.heading };
    this.safeTimer = 0;
    this.input = { left: false, right: false, forward: false, backward: false };
    // v6.2: 3~4세 탭-투-무브 — 기본 운전 버튼 6개 없이, 가고 싶은 곳을 탭하면 점선 경로로 자동 이동
    this.autoMode = true;       // true = 탭 이동(기본) / false = 수동 조작(6버튼·키보드)
    this.autoPath = null;       // 남은 웨이포인트 [{x,z}, ...]
    this.autoIdx = 0;
    this.autoDest = null;       // 최종 목적지 {x,z}
    this.autoStop = false;      // 차량 탭 → 부드러운 정지 중
    this.ring = null;           // 터치 링 {x,z,t,tapX,tapZ,snapped}
    this.autoJumpCool = 0;      // 자동 깡총 재사용 대기(초)
    this.autoJumpCount = 0;
    this.arriveCount = 0;
    this.tapCount = 0;
    this._nav = null;           // 격자 내비게이션 캐시
    this.time = 0;
    this.frame = 0;
    this.hornCount = 0;
    this.jumpCount = 0;
    this.fanfareCount = 0;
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
    this.steerX = 0;            // v4.1 부드러운 조향 보간용

    // --- v4.1 탐험·상호작용·이펙트 상태 ---
    this.tireTracks = [];
    this.tireTrackTotal = 0;
    this.trackTimer = 0;
    this.splashCount = 0;
    this.ripples = [];
    this.surface = 'asphalt';
    this.onBridge = false;
    this.fadedProps = [];       // 캐노피 반투명 중인 나무 id (Y-정렬 시야 확보)
    this.buildingZone = null;
    this.interactCounts = {};
    this._lastInteract = null;
    this.eggWobbles = 0;
    this.eggHatchCount = 0;
    this.celebrating = 0;
    this.celebrateT = 0;
    this.celebrateCount = 0;
    this.celebrateParticles = [];
    this.celebrateBurstT = 0;
    this.lastCelebrate = null;
    this.zoneEvents = 0;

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
    this.celebrateAudio = (typeof Audio !== 'undefined') ? new Audio() : null;
    if (this.celebrateAudio) { this.celebrateAudio.preload = 'auto'; this.celebrateAudio.setAttribute('playsinline', ''); this.celebrateAudio.src = './assets/audio/celebrate.mp3'; }
    this.celebrateVoicePlayed = false;

    // --- 장애물 (v4.1 정밀 형태: 원·둥근 사각형·캡슐 — 나무 줄기만 작은 원 / 꽃·덤불 없음) ---
    this.obstacles = obstacleList();

    // --- 별 ---
    this.stars = STARS.map((s) => ({ ...s, collected: this.collected.has(s.id) }));

    // --- 숨은 공룡 알 3개 ---
    this.eggs = EGGS.map((e) => ({ ...e, hatched: this.hatchedEggs.has(e.id), wobbleT: 0, footprints: eggFootprints(e) }));

    // --- 공룡 8종 상태 ---
    this.dinos = DINO_DEFS.map((def, i) => {
      const nr = nearestRoad(def.home.x, def.home.z);
      const faceTo = Math.atan2(nr.px - def.home.x, nr.pz - def.home.z);  // 평소엔 가까운 길 쪽을 바라봄
      return {
        def, idx: i, x: def.home.x, z: def.home.z, hx: def.home.x, hz: def.home.z,
        phase: i * 1.37, greetT: 0, greetCooldown: 0, greetCount: 0, greetReason: null, greetElapsed: 0,
        heartsSpawned: 0, state: 'idle', flip: Math.cos(faceTo) < 0, angleIdx: Math.round(faceTo / (TAU / 8)) & 7,
        flash: 0, pose: { extraY: 0, rot: 0, scaleX: 1, scaleY: 1, shiftX: 0, shiftZ: 0, spinFlip: false },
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

    // --- v4.1 부드러운 접지 그림자 스프라이트(한 번만 생성) ---
    this.shadowSprite = document.createElement('canvas');
    this.shadowSprite.width = 128; this.shadowSprite.height = 64;
    {
      const sc = this.shadowSprite.getContext('2d');
      const g = sc.createRadialGradient(64, 32, 4, 64, 32, 64);
      g.addColorStop(0, 'rgba(22, 44, 24, 0.62)');
      g.addColorStop(0.55, 'rgba(22, 44, 24, 0.34)');
      g.addColorStop(1, 'rgba(22, 44, 24, 0)');
      sc.save(); sc.translate(64, 32); sc.scale(1, 0.5); sc.translate(-64, -32);
      sc.fillStyle = g; sc.fillRect(0, 0, 128, 64); sc.restore();
    }

    // 시작 구역은 방문 기록
    {
      const z0 = zoneFor(startPos.x, startPos.z);
      if (z0 && !this.visitedZones.has(z0.id)) { this.visitedZones.add(z0.id); }
    }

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
      else if (k === 'F2') { this.setDebug(!this.debug); e.preventDefault(); }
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
    // v5.1: 전시대(이젤) 탭 → 기쁨 반응 (캔버스 좌표 → 월드 좌표)
    this._onCanvasDown = (e) => {
      if (this.disposed || this.overview || this.paused) return;
      try {
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
        const wx = (sx - this.cssW / 2) / this.zoom + this.cam.x;
        const wz = (sy - this.cssH / 2) / this.zoom + this.cam.z;
        // v5.1: 전시대(이젤) 탭 → 기쁨 반응
        for (let i = 0; i < this.exhibits.length; i++) {
          const ex = this.exhibits[i];
          if (Math.abs(wx - ex.x) <= EXHIBIT_TAP_PAD && wz >= ex.z - EXHIBIT_EASEL_H - 22 && wz <= ex.z + 20) {
            this.exhibitReact(i, 'tap');
            return;
          }
        }
        // v6.2: 탭-투-무브 — 탭한 곳으로 이동(차량 탭 → 부드러운 정지)
        if (this.autoMode) { this.unlockAudio(); this.tapAt(wx, wz); }
      } catch (_) { /* noop */ }
    };
    this.canvas.addEventListener('pointerdown', this._onCanvasDown);
    window.addEventListener('keydown', this._keyDown);
    window.addEventListener('keyup', this._keyUp);
    window.addEventListener('resize', this._onResize);

    this.resize();
    this._loadAssets().then(() => {
      if (this.disposed) return;
      this.assetsReady = true;
      this.onEvent('ready', { sprites: this.spritesLoaded });
    });
    this._ready = true;
    this._evaluateCrown();
    this._startLoop();
  }

  // ---------- v5.0: 미니게임 완성 구조물 새로고침 ----------
  setMinigames(raw) {
    this.mg = normalizeMinigames(raw);
    this.missionsDone = starTotal(this.mg);
    this.builtItems = [];
    this.builtGround = [];
    if (this.mg.built.house) {
      this.builtItems.push({ kind: 'house', x: V6_HOUSE.x, z: V6_HOUSE.z, h: V6_HOUSE.h });
    }
    for (const d of this.mg.decor) {
      const p = V6_DECOR_PADS[d.pad];
      if (!p) continue;
      if (d.kind === 'flowers') this.builtGround.push({ kind: 'flowers', x: p.x, z: p.z });
      else this.builtItems.push({ kind: 'decor', decorKind: d.kind, x: p.x, z: p.z });
    }
    if (this._ready) this._evaluateCrown();
    return this.mg;
  }

  // ---------- v5.1: 미션 19/19 황금 왕관 보상 판정 ----------
  _evaluateCrown() {
    const all = this.missionsDone >= MISSION_TOTAL;
    this.crown = all;
    if (all && !this.crownCelebrated) {
      this.crownCelebrated = true;
      this._startParade();
      this._saveProgress();
    }
    return this.crown;
  }
  _startParade() {
    this.paradeT = PARADE_TIME;
    this.paradeCount++;
    this.lastParade = { at: Date.now(), missions: this.missionsDone, total: MISSION_TOTAL, crown: true };
    for (let i = 0; i < 3; i++) this._spawnFireworkBurst('#ffd23c');
    for (let i = 0; i < 18; i++) this._spawnCrownParticle();
    try { this.sound.fanfare(); } catch (_) { /* noop */ }
    this.onEvent('crown', { missions: this.missionsDone, total: MISSION_TOTAL, crown: true });
  }
  _spawnCrownParticle() {
    this.celebrateParticles.push({
      type: 'crown', x: Math.random() * this.cssW, y: -30 - Math.random() * 120, vx: (Math.random() - 0.5) * 60, vy: 110 + Math.random() * 110,
      life: 0, maxLife: 2.6 + Math.random() * 1.4, size: 20 + Math.random() * 16, rot: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 2.4,
    });
  }

  // ---------- v5.1: 내가 색칠한 공룡 전시대 ----------
  // list: [{ id, name, png(dataURL), colors, completedAt }] — GAME 01 IndexedDB dinos 저장본에서 화면이 전달
  setColoredDinos(list) {
    const raw = Array.isArray(list) ? list : [];
    const arr = raw.filter((d) => d && typeof d.png === 'string' && d.png.indexOf('data:image') === 0).slice(0, EXHIBIT_MAX);
    this.exhibits = arr.map((d, i) => ({
      ...EXHIBIT_SLOTS[i], dinoId: d.id, name: d.name, png: d.png, img: null, reactT: 0, reactCount: 0, cool: 0, nearSaid: false,
    }));
    this.exhibitsLoaded = 0;
    this.exhibitsSet = true;
    this.exhibitEmpty = this.exhibits.length === 0;
    for (const ex of this.exhibits) {
      try {
        const img = new Image();
        img.onload = () => { ex.img = img; this.exhibitsLoaded++; };
        img.onerror = () => { /* 깨진 그림은 빈 이젤로 표시 */ };
        img.src = ex.png;
      } catch (_) { /* noop */ }
    }
    return this.exhibits.length;
  }
  exhibitReact(idx, reason = 'tap') {
    if (this.disposed) return null;
    const ex = this.exhibits[idx];
    if (!ex) return null;
    const now = this.time;
    if (ex.reactT > 0 && now - (ex._lastReactAt || -9) < 0.5) return null;
    ex._lastReactAt = now;
    ex.reactT = EXHIBIT_REACT;
    ex.reactCount++;
    this.exhibitReacts++;
    if (reason === 'near') this.exhibitNearCount++;
    for (let i = 0; i < 6; i++) this._spawnHeart(ex.x + (Math.random() - 0.5) * 46, ex.z - 14, 96 + Math.random() * 46);
    for (let i = 0; i < 8; i++) this._spawnSpark(ex.x + (Math.random() - 0.5) * 54, ex.z - 60, 50 + Math.random() * 60, ['#ffe066', '#ffb3d1', '#8fe0ff'][i % 3], 9);
    this.rings.push({ x: ex.x, z: ex.z - 20, y: 20, life: 0, maxLife: 0.6, r0: 20, r1: 120, color: '#ffe066' });
    try { this.sound.ding(); } catch (_) { /* noop */ }
    this.lastExhibit = { index: idx, id: ex.dinoId, name: ex.name, reason, count: ex.reactCount, at: Date.now() };
    this.onEvent('exhibit', { index: idx, id: ex.dinoId, name: ex.name, reason, count: ex.reactCount });
    return this.lastExhibit;
  }

  // ---------- 에셋 로드 ----------
  async _loadAssets() {
    const jobs = SPRITE_NAMES.map(async (name) => {
      const img = await loadImage(ASSET_DIR + name + '.webp');
      if (img) { this.images[name] = img; this.spritesLoaded++; }
    });
    // v5.0: 공룡 집 이미지 (spritesLoaded 에는 포함하지 않아 v4.1 스프라이트 42장 검증 유지)
    jobs.push(loadImage('./assets/minigames/dino_house.webp').then((img) => { if (img) this.images.mg_dino_house = img; }));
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
    // v5.1.0: 2D 도형 대체 2.5D 투명 WebP (가로등·놀이터·서쪽 다리·전시대 이젤) — spritesLoaded(42) 에는 포함하지 않음
    await Promise.all(V51_SPRITE_NAMES.map(async (name) => {
      const img = await loadImage(V51_DIR + name + '.webp');
      if (img) this.images['v51_' + name] = img;
    }));
    // v6.0: 새 지형 장식 2종 (이끼 바위 · 화석 바위) — PROP_KINDS 의 kind 이름 그대로 images 에 등록
    await Promise.all(V6_SPRITE_NAMES.map(async (name) => {
      const img = await loadImage(V6_DIR + name + '.webp');
      if (img) { this.images[name] = img; this.v6SpritesLoaded = (this.v6SpritesLoaded || 0) + 1; }
    }));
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
    // v6.2: 키보드·수동 버튼 입력이 들어오면 탭 이동 경로는 즉시 취소
    if (down && this.autoPath) this.cancelPath();
  }
  clearInput() {
    this.input.left = this.input.right = this.input.forward = this.input.backward = false;
  }
  // v6.2: 탭 이동 모드(기본) ↔ 수동 조작 토글
  setAutoMode(on) {
    this.autoMode = !!on;
    if (!this.autoMode) { this.cancelPath(); this.autoStop = false; this.ring = null; }
    return this.autoMode;
  }
  setTimeScale(s) { this.timeScale = clamp(Number(s) || 1, 0.1, 8); }
  setPaused(p) {
    this.paused = !!p;
    if (this.paused) { this.cancelPath(); this.autoStop = false; }
  }
  setOverview(on) {
    this.overview = !!on;
    this.clearInput();
    this.cancelPath(); this.autoStop = false; this.ring = null;
    this.resize();
  }
  setDebug(on) {
    this.debug = !!on;
    if (typeof window !== 'undefined') window.__ADV4_DEBUG = this.debug;
    return this.debug;
  }
  // ============================================================
  // v6.2 탭-투-무브 — 탭한 곳까지 장애물·물·건물을 피하는 점선 경로 (격자 A* + 시야 간소화)
  // ============================================================
  cancelPath() {
    this.autoPath = null; this.autoDest = null; this.autoIdx = 0;
  }
  // 탭한 월드 좌표로 데려가기 · 차량을 탭하면 부드러운 정지
  tapAt(wx, wz) {
    if (this.disposed) return null;
    const c = this.car;
    // 1) 차량 탭 → 부드러운 정지 + 경로·링 제거
    if (Math.hypot(wx - c.x, wz - c.z) < 66) {
      this.cancelPath(); this.autoStop = true; this.ring = null;
      this.stopCount = (this.stopCount || 0) + 1;
      this.onEvent('tapStop', { count: this.stopCount });
      return { kind: 'stop' };
    }
    if (!this.autoMode) return null;
    // 2) 목적지 — 탭한 곳이 갈 수 있는 곳이면 그 자리 그대로, 물·건물·갈 수 없는 곳이면 가장 가까운 갈 수 있는 곳으로 보정 (실패·X 표시 없음)
    const exact = this._walkablePoint(wx, wz, 3);
    const dest = exact ? { x: wx, z: wz } : this.snapToWalkable(wx, wz);
    if (!dest) return null;
    const path = this.findPath(c.x, c.z, dest.x, dest.z);
    if (!path || !path.length) return null;
    if (exact) {
      // 경로 마지막 점은 격자 중심 대신 탭한 정확한 자리 (직선으로 닿을 때만)
      const prev = path.length > 1 ? path[path.length - 2] : { x: c.x, z: c.z };
      if (this._lineClear(prev.x, prev.z, dest.x, dest.z)) path[path.length - 1] = { x: dest.x, z: dest.z };
    }
    this.autoPath = path; this.autoIdx = 0; this.autoDest = { x: path[path.length - 1].x, z: path[path.length - 1].z }; this.autoStop = false;
    this.ring = { x: this.autoDest.x, z: this.autoDest.z, after: 0, tapX: wx, tapZ: wz, snapped: !exact && Math.hypot(dest.x - wx, dest.z - wz) > 14 };
    this.tapCount = (this.tapCount || 0) + 1;
    this.onEvent('tapMove', { x: dest.x, z: dest.z, waypoints: path.length, snapped: this.ring.snapped });
    return { kind: 'move', dest: { x: this.autoDest.x, z: this.autoDest.z }, path, snapped: this.ring.snapped };
  }
  // 한 지점이 차로 갈 수 있는 곳인가 (경계·바다·강물·장애물 여유)
  _walkablePoint(x, z, margin = 2) {
    const B = WORLD.bounds;
    if (x < B.x0 + 28 || x > B.x1 - 28 || z < B.z0 + 24 || z > B.z1 - 24) return false;
    if (x > shoreX(z) - WORLD.seaMargin - 10) return false;
    // 강물: 나무다리(nw 도로) 위가 아니면 못 지나감
    if (this._riverDist(x, z) < RIVER.half + 8) {
      const nr = nearestRoad(x, z);
      if (!(nr.road === 'nw' && nr.dist <= nr.half - 10)) return false;
    }
    return clearanceAt(x, z, this.obstacles).d >= CAR.radius + margin;
  }
  _riverDist(x, z) {
    const pts = RIVER.pts; let md = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
      if (d < md) md = d;
    }
    return md;
  }
  // 도보 가능 격자 (24px 셀 · 한 번만 계산해 캐시)
  _navGrid() {
    if (this._nav) return this._nav;
    const cell = 24;
    const cols = Math.ceil(WORLD.w / cell), rows = Math.ceil(WORLD.h / cell);
    const ok = new Uint8Array(cols * rows), cost = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const x = q * cell + cell / 2, z = r * cell + cell / 2;
        const i = r * cols + q;
        if (!this._walkablePoint(x, z, 2)) { ok[i] = 0; cost[i] = 9; continue; }
        ok[i] = 1;
        // 도로 위가 짧고 편해요 — A*가 잔디 대신 도로를 따라 가도록 비용 차등
        const nr = nearestRoad(x, z);
        let cst = 1.3;
        if (nr.road && nr.dist <= nr.half) cst = 0.72;
        const cl = clearanceAt(x, z, this.obstacles).d - CAR.radius;
        if (cl < 16) cst += 0.5;
        cost[i] = cst;
      }
    }
    this._nav = { cell, cols, rows, ok, cost };
    return this._nav;
  }
  _nearestWalkableCell(wx, wz, maxRing = 36) {
    const g = this._navGrid();
    const q0 = Math.max(0, Math.min(g.cols - 1, Math.floor(wx / g.cell)));
    const r0 = Math.max(0, Math.min(g.rows - 1, Math.floor(wz / g.cell)));
    if (g.ok[r0 * g.cols + q0]) return { q: q0, r: r0 };
    let best = null, bestD = Infinity, foundRing = -1;
    for (let ring = 1; ring <= maxRing; ring++) {
      if (foundRing > 0 && ring > foundRing + 1) break;
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dq = -ring; dq <= ring; dq++) {
          if (Math.max(Math.abs(dr), Math.abs(dq)) !== ring) continue;
          const q = q0 + dq, r = r0 + dr;
          if (q < 0 || r < 0 || q >= g.cols || r >= g.rows) continue;
          if (!g.ok[r * g.cols + q]) continue;
          const x = q * g.cell + g.cell / 2, z = r * g.cell + g.cell / 2;
          const d = Math.hypot(x - wx, z - wz);
          if (d < bestD) { bestD = d; best = { q, r }; foundRing = ring; }
        }
      }
    }
    return best;
  }
  // 물·건물·갈 수 없는 곳 → 가장 가까운 갈 수 있는 지점으로 보정
  snapToWalkable(wx, wz) {
    const g = this._navGrid();
    const cell = this._nearestWalkableCell(wx, wz, 36);
    if (!cell) return null;
    return { x: cell.q * g.cell + g.cell / 2, z: cell.r * g.cell + g.cell / 2, q: cell.q, r: cell.r };
  }
  // 격자 A* (8방향 · 대각선 모서리 금지 · 도로 우선 비용)
  findPath(sx, sz, gx, gz) {
    const g = this._navGrid();
    const cols = g.cols, rows = g.rows, n = cols * rows;
    // 시작·목표가 막힌 칸(장애물 여유에 딱 붙은 경우 등)이면 주변의 갈 수 있는 칸으로
    const sc = this._nearestWalkableCell(sx, sz, 8);
    const gc = this._nearestWalkableCell(gx, gz, 3);
    if (!sc || !gc) return null;
    const start = sc.r * cols + sc.q, goal = gc.r * cols + gc.q;
    if (start === goal) return [{ x: gx, z: gz }];
    const gScore = new Float32Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const heap = [];   // [f, idx]
    const push = (f, idx) => { heap.push([f, idx]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const hcost = (q, r) => { const dq = Math.abs(q - gc.q), dr = Math.abs(r - gc.r); return (Math.max(dq, dr) + 0.4142 * Math.min(dq, dr)) * 0.72; };
    gScore[start] = 0; push(hcost(sc.q, sc.r), start);
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    let found = false;
    while (heap.length) {
      const [, cur] = pop();
      if (closed[cur]) continue;
      if (cur === goal) { found = true; break; }
      closed[cur] = 1;
      const cq = cur % cols, cr = (cur - cq) / cols;
      for (const [dq, dr, step] of DIRS) {
        const q = cq + dq, r = cr + dr;
        if (q < 0 || r < 0 || q >= cols || r >= rows) continue;
        const ni = r * cols + q;
        if (!g.ok[ni] || closed[ni]) continue;
        if (dq && dr) { if (!g.ok[cr * cols + q] || !g.ok[r * cols + cq]) continue; }   // 모서리 흘러가기 금지
        const ng = gScore[cur] + step * g.cost[ni];
        if (ng < gScore[ni]) { gScore[ni] = ng; came[ni] = cur; push(ng + hcost(q, r), ni); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let at = goal; at !== -1; at = came[at]) { const q = at % cols, r = (at - q) / cols; cells.push({ x: q * g.cell + g.cell / 2, z: r * g.cell + g.cell / 2 }); }
    cells.reverse();
    // 시야 간소화 — 직선으로 갈 수 있는 먼 점까지 한 번에 이어 부드러운 점선으로
    const out = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let j = cells.length - 1;
      for (; j > i + 1; j--) { if (this._lineClear(cells[i].x, cells[i].z, cells[j].x, cells[j].z)) break; }
      out.push(cells[j]); i = j;
    }
    out.shift();
    return out.length ? out : [{ x: gx, z: gz }];
  }
  _lineClear(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(len / 10));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      if (!this._walkablePoint(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 1)) return false;
    }
    return true;
  }
  setPosition(x, z, heading = this.car.heading) {
    const c = this.car;
    c.x = x; c.z = z; c.heading = normAngle(heading); c.speed = 0; c.yawRate = 0; c.yawTarget = 0; c.jumpY = 0; c.vy = 0; c.onGround = true;
    this.stuckT = 0;
    this.steerX = 0;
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
    if (this.hornTone === 'fanfare') {
      // 자동차 공작소 튜닝: 경쾌한 팡파르 톤! (기본 듀얼톤 ↔ 팡파르)
      try { this.sound.fanfare(); } catch (_) { /* noop */ }
      this.fanfareCount++;
      info = { carId: 'dino', kind: 'fanfare', toots: 1, peak: 0.18, ctxState: this.sound && this.sound.ctx ? this.sound.ctx.state : 'none', at: Date.now() };
      this.sound.lastHorn = info;
    } else {
      try { info = this.sound.horn('dino'); } catch (_) { info = null; }
    }
    this.lastHorn = info;
    this.onEvent('horn', { count: this.hornCount, kind: info ? info.kind : 'dual', peak: info ? info.peak : 0, tone: this.hornTone });
    // 경적 소리 파동 링
    this.rings.push({ x: this.car.x, z: this.car.z, y: 12, life: 0, maxLife: 0.62, r0: 30, r1: INTERACTION.hornRingRadius, color: '#fff3a0' });
    // 경적 소리가 닿는 거리의 공룡이 반응해요 (근처 공룡이 마지막에 울리도록 먼 순서로)
    const near = this.dinos
      .map((d) => ({ d, dist: Math.hypot(this.car.x - d.x, this.car.z - d.z) }))
      .filter((o) => o.dist < o.d.def.hornRadius)
      .sort((a, b) => b.dist - a.dist);
    for (const o of near) {
      const d = o.d;
      if (INTERACTION.hornBypassCooldown) d.greetCooldown = 0;
      if (d.greetT <= 0) this._triggerGreet(d, 'horn');
      else {
        d.greetReason = 'horn';
        d.greetT = Math.max(d.greetT, GREET_TIME * 0.55);
        this.onEvent('greet', { id: d.def.id, name: d.def.nick || d.def.name, emoji: d.def.emoji, reason: 'horn', line: d.def.greetLine, shout: d.def.greetShout, muted: this.muted });
      }
    }
    // 건물 반응 구역 안이면 경적에 건물도 반응!
    const bz = this._zoneBuilding();
    if (bz) this.interactBuilding(bz.id, 'horn');
    return info;
  }

  // ---------- 건물 상호작용 (4곳: 병원·공작소·소방서·연구소) ----------
  _zoneBuilding(x = this.car.x, z = this.car.z) {
    for (const b of BUILDINGS) {
      const it = b.interact;
      if (Math.hypot(x - it.x, z - it.z) < it.r) return b;
    }
    return null;
  }
  interactBuilding(id, source = 'tap') {
    if (this.disposed) return null;
    const b = BUILDINGS.find((q) => q.id === id);
    if (!b) return null;
    const now = this.time;
    if (this._lastInteract && this._lastInteract.id === id && now - this._lastInteract.t < 0.45) return null;
    this._lastInteract = { id, t: now };
    this.interactCounts[id] = (this.interactCounts[id] || 0) + 1;
    const firstVisit = !this.visitedBuildings.has(id);
    if (firstVisit) this.visitedBuildings.add(id);
    const it = b.interact;
    const c = this.car;
    const fx = it.x, fz = it.z;
    if (id === 'hospital') {
      // 반짝 하트 + 치유 반창고 이펙트 + 밝은 효과음
      for (let i = 0; i < 12; i++) this._spawnHeart(fx + (Math.random() - 0.5) * 60, fz - 40, 90 + Math.random() * 60);
      for (let i = 0; i < 8; i++) this._spawnBandaid(c.x + (Math.random() - 0.5) * 60, c.z + (Math.random() - 0.5) * 26, 40 + Math.random() * 42);
      for (let i = 0; i < 14; i++) this._spawnSpark(fx + (Math.random() - 0.5) * 80, fz, 50 + Math.random() * 80, '#ff9ec4', 10);
      this.rings.push({ x: fx, z: fz, y: 20, life: 0, maxLife: 0.8, r0: 30, r1: 190, color: '#ffb3d1' });
      try { this.sound.ding(); this.sound._tone(1319, 0.1, 0.4, 'sine', 0.16); } catch (_) { /* noop */ }
      this.onEvent('buildingInteract', { id, name: b.name, emoji: b.emoji, kind: 'heal', source, message: it.message, firstVisit });
    } else if (id === 'garage') {
      // 무지개 페인트 반짝임 + 경적 소리 톤 전환(기본 듀얼톤 ↔ 경쾌한 팡파르)
      const rainbow = ['#ff6b6b', '#ffb23e', '#ffe066', '#7ee08a', '#6fd0ff', '#8a8cff', '#c58cff'];
      for (let i = 0; i < 28; i++) this._spawnSpark(c.x + (Math.random() - 0.5) * 110, c.z + (Math.random() - 0.5) * 50, 26 + Math.random() * 80, rainbow[i % rainbow.length], 12);
      this.rings.push({ x: c.x, z: c.z, y: 10, life: 0, maxLife: 0.85, r0: 26, r1: 200, color: '#c58cff' });
      this.hornTone = this.hornTone === 'fanfare' ? 'normal' : 'fanfare';
      try { this.sound.fanfare(); } catch (_) { /* noop */ }
      this.fanfareCount++;
      this.onEvent('buildingInteract', { id, name: b.name, emoji: b.emoji, kind: 'tuning', source, message: it.message, firstVisit, hornTone: this.hornTone });
    } else if (id === 'fire') {
      // 파란 물대포 물줄기 파티클 + 짧은 사이렌 음
      const dx = c.x - fx, dz = c.z - fz;
      const dl = Math.hypot(dx, dz) || 1;
      const ux = dx / dl, uz = dz / dl;
      for (let i = 0; i < 26; i++) {
        const along = 20 + Math.random() * 70;
        this.particles.push({
          type: 'water', x: fx + ux * along + (Math.random() - 0.5) * 34, z: fz + uz * along * 0.6 + (Math.random() - 0.5) * 24, y: 60 + Math.random() * 70,
          vx: ux * (40 + Math.random() * 60), vz: uz * (20 + Math.random() * 40), vy: 30 + Math.random() * 60,
          life: 0, maxLife: 0.6 + Math.random() * 0.4, size: 6 + Math.random() * 7, color: i % 2 ? '#7fd8ff' : '#d8f4ff',
        });
      }
      this.rings.push({ x: fx, z: fz, y: 18, life: 0, maxLife: 0.8, r0: 26, r1: 180, color: '#7fd8ff' });
      try { this.sound.horn('fire'); } catch (_) { /* noop */ }
      this.onEvent('buildingInteract', { id, name: b.name, emoji: b.emoji, kind: 'water', source, message: it.message, firstVisit });
    } else if (id === 'lab') {
      // 만난 공룡 스티커판 오버레이 (화면 쪽에서 표시) + 반짝
      for (let i = 0; i < 14; i++) this._spawnSpark(c.x + (Math.random() - 0.5) * 90, c.z + (Math.random() - 0.5) * 40, 40 + Math.random() * 70, '#8fe0ff', 10);
      try { this.sound.ding(); } catch (_) { /* noop */ }
      this.onEvent('buildingInteract', { id, name: b.name, emoji: b.emoji, kind: 'lab', source, message: it.message, firstVisit });
    }
    this._saveProgress();
    return { id, kind: it.kind, hornTone: this.hornTone, count: this.interactCounts[id] };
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
    this.onEvent('return', { count: this.returns, message: '안전한 곳으로! 🏠' });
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
    this.onEvent('greet', { id: def.id, name: def.nick || def.name, emoji: def.emoji, reason, muted: this.muted, line: def.greetLine, shout: def.greetShout, style: def.greetStyle });
  }

  _spawnHeart(x, z, y) {
    this.particles.push({
      type: 'heart', x: x + (Math.random() - 0.5) * 46, z: z + (Math.random() - 0.5) * 16, y: y + Math.random() * 20,
      vx: (Math.random() - 0.5) * 34, vy: 52 + Math.random() * 34, life: 0, maxLife: 1.5 + Math.random() * 0.5,
      size: 26 + Math.random() * 16, rot: (Math.random() - 0.5) * 0.4, sway: Math.random() * TAU,
    });
  }
  _spawnDust(x, z, n, power = 1, tone = 'rgba(226,205,165,') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = (30 + Math.random() * 70) * power;
      this.particles.push({
        type: 'dust', x, z, y: 4 + Math.random() * 8, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.6, vy: 18 + Math.random() * 36,
        life: 0, maxLife: 0.45 + Math.random() * 0.35, size: 9 + Math.random() * 12, color: tone,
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
  _spawnSpark(x, z, y, color = '#ffe066', size = 9) {
    const a = Math.random() * TAU;
    const sp = 40 + Math.random() * 90;
    this.particles.push({
      type: 'spark', x, z, y, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.5, vy: 40 + Math.random() * 90,
      life: 0, maxLife: 0.6 + Math.random() * 0.5, size: size * (0.7 + Math.random() * 0.6), color,
    });
  }
  _spawnBandaid(x, z, y) {
    this.particles.push({
      type: 'bandaid', x, z, y, vx: (Math.random() - 0.5) * 36, vz: (Math.random() - 0.5) * 16, vy: 46 + Math.random() * 36,
      life: 0, maxLife: 1.0 + Math.random() * 0.5, size: 18 + Math.random() * 8, rot: (Math.random() - 0.5) * 1.4,
    });
  }
  _spawnSplash(x, z) {
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.5;
      const sp = 50 + Math.random() * 80;
      this.particles.push({
        type: 'water', x: x + (Math.random() - 0.5) * 22, z: z + (Math.random() - 0.5) * 18, y: 4 + Math.random() * 10,
        vx: Math.cos(a) * sp * 0.7 + 20, vz: Math.sin(a) * sp * 0.5, vy: 70 + Math.random() * 70,
        life: 0, maxLife: 0.45 + Math.random() * 0.35, size: 4 + Math.random() * 5, color: i % 2 ? '#a8e6ff' : '#ffffff',
      });
    }
  }

  // ---------- 저장 ----------
  _advSnapshot() {
    const c = this.car;
    return {
      collectedStars: Array.from(this.collected).sort((a, b) => a - b),
      greeted: this.greetedIds.slice(),
      visitedZones: Array.from(this.visitedZones),
      visitedBuildings: Array.from(this.visitedBuildings),
      hatchedEggs: Array.from(this.hatchedEggs),
      celebrated: this.celebrated,
      crownCelebrated: this.crownCelebrated,
      hornTone: this.hornTone,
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

    // 1) 속도 (전진/후진/자연 감속 — 버튼을 놓으면 부드러운 관성 감속)
    // v6.2 탭-투-무브: 키보드/수동 버튼 입력이 들어오면 자동 경로를 즉시 취소하고 그대로 수동 조종.
    const manualIn = inp.left || inp.right || inp.forward || inp.backward;
    if (manualIn && this.autoPath) this.cancelPath();
    const fwd = inp.forward && !inp.backward;
    const back = inp.backward && !inp.forward;
    let autoSteer = 0, autoFollow = false;
    if (this.autoPath && !manualIn && !this.paused && !this.overview) {
      // 웨이포인트 통과 판정 → 다음 점으로
      while (this.autoIdx < this.autoPath.length - 1
        && Math.hypot(this.autoPath[this.autoIdx].x - c.x, this.autoPath[this.autoIdx].z - c.z) < 28) this.autoIdx++;
      const wp = this.autoPath[this.autoIdx] || this.autoDest;
      const want = Math.atan2(wp.x - c.x, wp.z - c.z);
      const diff = normAngle(want - c.heading);
      const distDest = Math.hypot(this.autoDest.x - c.x, this.autoDest.z - c.z);
      if (distDest < 15) {
        // 도착 — 경로 제거 후 감속 정지 (링은 잠깐 남아 있다 사라짐)
        this.autoPath = null; this.autoDest = null; this.autoIdx = 0; this.autoStop = true;
        this.arriveCount = (this.arriveCount || 0) + 1;
        this.onEvent('arrive', { count: this.arriveCount });
      } else {
        autoFollow = true;
        const ad = Math.abs(diff);
        autoSteer = clamp(diff * 2.6, -1, 1);
        let tv = 290;                                  // 직선 최고 속도
        if (ad > 1.5) tv = 75; else if (ad > 0.7) tv = 170;   // 크게 꺾어야 하면 천천히
        if (distDest < 230) tv = Math.min(tv, 70 + distDest * 1.0);   // 도착 직전 감속
        if (c.speed < tv) c.speed = Math.min(tv, c.speed + CAR.accel * dt * (ad > 1.5 ? 0.55 : 1));
        else c.speed = Math.max(tv, c.speed - CAR.brake * dt);
      }
    }
    if (this.autoStop) {
      // 차량 탭(또는 도착) — 브레이크로 부드럽게 정지
      const br = CAR.brake * dt;
      c.speed = Math.abs(c.speed) <= br ? 0 : c.speed - Math.sign(c.speed) * br;
      if (c.speed === 0) this.autoStop = false;
    } else if (!autoFollow) {
      if (fwd) {
        if (c.speed < -5) c.speed = Math.min(0, c.speed + CAR.brake * dt);
        else c.speed += CAR.accel * dt;
      } else if (back) {
        if (c.speed > 5) c.speed = Math.max(0, c.speed - CAR.brake * dt);
        else c.speed -= CAR.accel * dt;
      } else {
        const drag = CAR.coastDrag * dt;
        if (Math.abs(c.speed) <= drag) c.speed = 0;
        else c.speed -= Math.sign(c.speed) * drag;
      }
    }
    c.speed = clamp(c.speed, -CAR.maxReverse, CAR.maxForward);

    // 1-b) v6.2: 탭 이동 중 앞에 장애물·경계가 바짝 다가오면 자동으로 살짝 깡총 (낮은 턱·돌멩이 자동 통과 느낌)
    if (autoFollow && c.onGround) {
      if (this.autoJumpCool > 0) this.autoJumpCool = Math.max(0, this.autoJumpCool - dt);
      else if (Math.abs(c.speed) > 70) {
        const dirS = c.speed >= 0 ? 1 : -1;
        const hx = Math.sin(c.heading) * dirS, hz = Math.cos(c.heading) * dirS;
        const look = 34 + Math.abs(c.speed) * 0.22;
        const JB = WORLD.bounds;
        let ahead = false;
        for (const dist of [look * 0.6, look]) {
          for (const off of [0, -16, 16]) {
            const px = c.x + hx * dist + hz * off, pz = c.z + hz * dist - hx * off;
            if (px < JB.x0 + 36 || px > JB.x1 - 36 || pz < JB.z0 + 36 || pz > JB.z1 - 36 || px > shoreX(pz) - WORLD.seaMargin - 8) { ahead = true; break; }
            if (clearanceAt(px, pz, this.obstacles).d < CAR.radius + 8) { ahead = true; break; }
          }
          if (ahead) break;
        }
        if (ahead && this.jump()) { this.autoJumpCool = 1.0; this.autoJumpCount++; }
      }
    }

    // 2) 회전 (속도 연동 · 정지 시 과회전 없음 · 후진 시 반대 조향 · v4.1 부드러운 각속도 보간)
    const steer = autoFollow ? autoSteer : (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
    const spdFactor = Math.min(1, Math.abs(c.speed) / CAR.steerSpeedRef);
    const dirSign = c.speed >= -6 ? 1 : -1;
    c.yawTarget = steer * CAR.maxYawRate * spdFactor * dirSign;
    const yawK = 1 - Math.exp(-dt * CAR.yawResponse);
    c.yawRate += (c.yawTarget - c.yawRate) * yawK;
    c.heading = normAngle(c.heading + c.yawRate * dt);
    this.steerX += (steer - this.steerX) * (1 - Math.exp(-dt * 8));

    // 3) 이동 + 정밀 슬라이딩 충돌 (원·둥근 사각형·캡슐 SDF)
    const step = c.speed * dt;
    let nx = c.x + Math.sin(c.heading) * step;
    let nz = c.z + Math.cos(c.heading) * step;
    const rs = resolveCarPosition(nx, nz, CAR.radius, this.obstacles);
    nx = rs.x; nz = rs.z;
    let bumped = rs.bumped;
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
      this.bumpCount = (this.bumpCount || 0) + 1;
    }

    // 4) 끼임 감지 & 자동 탈출
    const moved = Math.hypot(nx - c.x, nz - c.z);
    const wantMove = Math.abs(c.speed) * dt;
    if ((fwd || back) && wantMove > 0.05 && moved < wantMove * 0.3) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT > CAR.stuckLimit) {
      const nr = nearestRoad(nx, nz);
      if (nr.road) {
        nx = lerp(nx, nr.px, 0.55);
        nz = lerp(nz, nr.pz, 0.55);
        if (Math.hypot(nr.px - nx, nr.pz - nz) > 1) c.heading = Math.atan2(nr.px - nx, nr.pz - nz);
      }
      c.speed = 0;
      this.stuckT = 0;
      this.unstickCount++;
      this.onEvent('unstick', { count: this.unstickCount, message: '끼었어! 도와줄게 🚙' });
    }
    c.x = nx; c.z = nz;

    // 5) 점프 — 점프 중에도 속도·방향(조향)은 그대로 자연스럽게 유지
    if (!c.onGround) {
      c.jumpY += c.vy * dt;
      c.vy -= CAR.gravity * dt;
      if (c.jumpY <= 0) {
        c.jumpY = 0; c.vy = 0; c.onGround = true;
        this._spawnDust(c.x, c.z, 10, 1.15);
        this.onEvent('land', {});
      }
    }

    // 6) 표면 판정 · 타이어 자국 · 흙먼지 · 해변 물보라
    const nrSurf = nearestRoad(c.x, c.z);
    const onRoad = !!(nrSurf.road && nrSurf.dist <= nrSurf.half);
    let surface;
    if (onRoad) {
      surface = SURF_MAP[nrSurf.kind] || 'dirt';
      // v6: 도로 전환 구간에서는 폭의 50~100% 가장자리를 바깥 재질(흙/모래)로 판정해 타이어 자국·먼지 색이 자연스럽게 바뀝니다.
      if (nrSurf.transition && nrSurf.dist > nrSurf.half * 0.5) surface = nrSurf.blendKind;
    } else if (c.x > shoreX(c.z) - 165) surface = 'sand';
    else surface = 'grass';
    this.surface = surface;
    this.surfaceKind = onRoad ? nrSurf.kind : (surface === 'sand' ? 'sand' : 'grass');
    this.surfaceTransition = !!(onRoad && nrSurf.transition);
    this.surfaceRoad = nrSurf.road;
    const _bdeck = bridgeDeckCenter();
    this.onBridge = !!(nrSurf.road === 'nw' && nrSurf.dist <= nrSurf.half && Math.abs(c.x - _bdeck.x) < 70 && Math.abs(c.z - _bdeck.z) < 62);
    this._updateSurfaceFx(dt, surface, nrSurf, fwd || back || autoFollow);

    // 7) 안전 위치 기록 (도로 위 + 충돌 없음)
    this.safeTimer += dt;
    if (this.safeTimer > 0.6 && c.onGround) {
      this.safeTimer = 0;
      const nr = nearestRoad(c.x, c.z);
      if (nr.road && nr.dist < nr.half * 0.85) {
        this.safePos = { x: +c.x.toFixed(1), z: +c.z.toFixed(1), heading: +c.heading.toFixed(3) };
      }
    }

    // 8) 별 획득 + 별 10개 축하 보상 연출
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
        if (count >= STAR_TOTAL && !this.celebrated) this._startCelebration();
      }
    }
    if (this.burstActive > 0) this.burstActive = Math.max(0, this.burstActive - dt * 1.4);

    // 8-b) 숨은 공룡 알 (톡톡 흔들 → 깨짐 → 아기 공룡 인사)
    this._updateEggs(dt);

    // 8-c) 탐험 구역 기록 (미니맵 방문 표시)
    const zNow = zoneFor(c.x, c.z);
    if (zNow && zNow.id !== this._lastZoneId) {
      this._lastZoneId = zNow.id;
      if (!this.visitedZones.has(zNow.id)) {
        this.visitedZones.add(zNow.id);
        this.zoneEvents++;
        this.onEvent('zone', { id: zNow.id, name: zNow.name, emoji: zNow.emoji, visited: this.visitedZones.size, total: ZONE_TOTAL });
        this._saveProgress();
      }
    }

    // 8-d) 건물 앞 반응 구역 (진입 → 안내 배지 + 자동 상호작용, 탭/경적도 반응)
    const bz = this._zoneBuilding();
    const bzId = bz ? bz.id : null;
    if (bzId !== this.buildingZone) {
      this.buildingZone = bzId;
      if (bz) {
        this.onEvent('buildingZone', { id: bz.id, enter: true, name: bz.name, emoji: bz.emoji, badge: bz.interact.badge, kind: bz.interact.kind });
        this.interactBuilding(bz.id, 'near');
      } else {
        this.onEvent('buildingZone', { id: null, enter: false });
      }
    }

    // 9) 공룡들 (가까운 공룡이 마지막에 인사하도록 먼 순서로 처리)
    const dOrder = this.dinos.map((d) => ({ d, dist: Math.hypot(c.x - d.x, c.z - d.z) })).sort((a, b) => b.dist - a.dist);
    for (const { d, dist: distCar } of dOrder) {
      const def = d.def;
      if (d.greetCooldown > 0) d.greetCooldown = Math.max(0, d.greetCooldown - dt);

      if (d.greetT > 0) {
        // 인사 중: 차 쪽 바라보기 + 8종 고유 인사 동작(greetStyle) + 하트
        d.greetElapsed += dt;
        d.greetT = Math.max(0, d.greetT - dt);
        d.state = 'greet';
        d.bubbleDrawn = false;
        this._faceCar(d);
        d.pose = greetPoseFor(def.greetStyle, d.greetElapsed);
        const beats = [0.06, 0.78, 1.5, 2.15];
        while (d.heartsSpawned < beats.length && d.greetElapsed >= beats[d.heartsSpawned]) {
          this._spawnHeart(d.x, d.z, def.h * (def.mode === 'glb' ? 0.86 : 0.82));
          d.heartsSpawned++;
        }
        if (d.greetT <= 0) {
          d.state = 'idle';
          d.greetCooldown = GREET_COOLDOWN;
          d.pose = { extraY: 0, rot: 0, scaleX: 1, scaleY: 1, shiftX: 0, shiftZ: 0, spinFlip: false };
          this.onEvent('greetEnd', { id: def.id });
        }
      } else {
        if (d.pose && d.pose.extraY) d.pose = { extraY: 0, rot: 0, scaleX: 1, scaleY: 1, shiftX: 0, shiftZ: 0, spinFlip: false };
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
          if (def.mode === 'sprite') {
            const lookFlip = Math.sin(this.time * 0.21 + d.phase * 2.7) > -0.2;
            d.flip = lookFlip;
          } else {
            const base = Math.atan2(nearestRoad(d.x, d.z).px - d.x, nearestRoad(d.x, d.z).pz - d.z);
            const osc = Math.sin(this.time * 0.33 + d.phase) * 0.7;
            d.angleIdx = Math.round(normAngle(base + osc) / (TAU / 8)) & 7;
          }
        }
        // 가까이 가면 인사!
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
      else if (p.type === 'bandaid') { p.vy -= 60 * dt; p.vx *= (1 - dt * 0.8); p.rot += dt * 1.5; }
      else if (p.type === 'water') { p.vy -= 520 * dt; p.vx *= (1 - dt * 0.6); p.vz *= (1 - dt * 0.6); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.life += dt;
      if (r.life >= r.maxLife) this.rings.splice(i, 1);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i]; r.life += dt;
      if (r.life >= r.maxLife) this.ripples.splice(i, 1);
    }
    for (let i = this.tireTracks.length - 1; i >= 0; i--) {
      const t = this.tireTracks[i]; t.life += dt;
      if (t.life >= t.maxLife) this.tireTracks.splice(i, 1);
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
    }
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220);

    // 10-b) 별 10개 축하 연출 (폭죽 + 별비)
    this._updateCelebration(dt);
    // 10-c) v5.1: 미션 19/19 황금 왕관 퍼레이드
    if (this.paradeT > 0) {
      this.paradeT = Math.max(0, this.paradeT - dt);
      this.paradeBurstT = (this.paradeBurstT || 0) - dt;
      if (this.paradeBurstT <= 0) {
        this.paradeBurstT = 0.34;
        this._spawnFireworkBurst('#ffd23c');
        this._spawnCrownParticle();
      }
    }
    // 10-d) v5.1: 색칠한 공룡 전시대 — 다가가면 기쁨 반응 (탭은 캔버스 pointerdown)
    for (let i = 0; i < this.exhibits.length; i++) {
      const ex = this.exhibits[i];
      if (ex.reactT > 0) ex.reactT = Math.max(0, ex.reactT - dt);
      if (ex.cool > 0) ex.cool = Math.max(0, ex.cool - dt);
      if (c.onGround && ex.cool <= 0 && Math.hypot(c.x - ex.x, c.z - ex.z) < EXHIBIT_NEAR_RADIUS) {
        ex.cool = 5.5;
        this.exhibitReact(i, 'near');
      }
    }

    // 11) 카메라 (부드러운 추적 + 이동 방향 살짝 앞서)
    // v6.2: 탭 링은 도착·정지 후 잠시 뒤 사라짐
    if (this.ring) {
      if (!this.autoPath && !this.autoStop) this.ring.after += dt;
      if (!this.autoPath && !this.autoStop && this.ring.after > 1.2) this.ring = null;
    }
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

  // ---------- 표면 효과: 타이어 자국(페이드 아웃) · 흙먼지 · 해변 물보라 ----------
  _updateSurfaceFx(dt, surface, nrSurf, pressing) {
    const c = this.car;
    const spd = Math.abs(c.speed);
    // v6: 타이어 자국 — 흙길·자갈길(dirt)·모래길(sand)·잔디. 아스팔트·판자에는 안 남김. 표면별 색·굵기 전환.
    const tracking = c.onGround && spd > 55 && (surface === 'dirt' || surface === 'grass' || surface === 'sand');
    if (tracking) {
      this.trackTimer -= dt;
      if (this.trackTimer <= 0) {
        this.trackTimer = 0.065;
        const bx = c.x - Math.sin(c.heading) * 16;
        const bz = c.z - Math.cos(c.heading) * 16;
        const px = Math.cos(c.heading), pz = -Math.sin(c.heading);
        for (const side of [-1, 1]) {
          this.tireTracks.push({
            x: bx + px * side * 14, z: bz + pz * side * 14, rot: c.heading, life: 0, maxLife: 5.2, w: surface === 'dirt' ? 7 : surface === 'sand' ? 8 : 6, tone: surface,
          });
          this.tireTrackTotal++;
        }
        if (this.tireTracks.length > 220) this.tireTracks.splice(0, this.tireTracks.length - 220);
      }
      if (Math.random() < dt * (surface === 'dirt' ? 22 : surface === 'sand' ? 18 : 12)) {
        this._spawnDust(c.x - Math.sin(c.heading) * 24, c.z - Math.cos(c.heading) * 24, 1, 0.55, surface === 'sand' ? 'rgba(246,234,196,' : 'rgba(226,205,165,');
      }
    } else {
      this.trackTimer = 0;
    }
    // 해변 물보라: 모래사장 물가 부근을 달리면 물보라 + 물결 파동
    const seaX = shoreX(c.z);
    if (c.onGround && spd > 80 && c.x > seaX - 150 && c.x < seaX - WORLD.seaMargin + 3) {
      this.splashTimer = (this.splashTimer || 0) - dt;
      if (this.splashTimer <= 0) {
        this.splashTimer = 0.05;
        this._spawnSplash(c.x + 10, c.z + (Math.random() - 0.5) * 12);
        this.splashCount++;
        this.ripples.push({
          x: seaX + 14 + Math.random() * 26, z: c.z + (Math.random() - 0.5) * 34,
          life: 0, maxLife: 0.9 + Math.random() * 0.5, r0: 8, r1: 42 + Math.random() * 14,
        });
        if (this.ripples.length > 40) this.ripples.splice(0, this.ripples.length - 40);
      }
    } else {
      this.splashTimer = 0;
    }
    void nrSurf; void pressing;
  }

  // ---------- 숨은 공룡 알 ----------
  _updateEggs(dt) {
    const c = this.car;
    for (const e of this.eggs) {
      if (e.hatched) continue;
      const dist = Math.hypot(c.x - e.x, c.z - e.z);
      if (dist < EGG_RADIUS) {
        if (e.wobbleT <= 0) { e.wobbleT = 0.0001; this.eggWobbles++; this.onEvent('eggWobble', { id: e.id }); }
        e.wobbleT += dt;
        if (e.wobbleT >= EGG_WOBBLE_TIME) this._hatchEgg(e);
      }
    }
  }
  _hatchEgg(e) {
    if (e.hatched) return;
    e.hatched = true;
    e.wobbleT = EGG_WOBBLE_TIME + 1;
    this.hatchedEggs.add(e.id);
    this.eggHatchCount++;
    this._spawnStarBurst(e.x, e.z, 30);
    for (let i = 0; i < 8; i++) this._spawnHeart(e.x, e.z, 40 + Math.random() * 40);
    for (let i = 0; i < 18; i++) this._spawnSpark(e.x + (Math.random() - 0.5) * 50, e.z + (Math.random() - 0.5) * 26, 20 + Math.random() * 60, i % 3 === 0 ? e.shell : '#ffe58a', 10);
    this.rings.push({ x: e.x, z: e.z, y: 10, life: 0, maxLife: 0.8, r0: 24, r1: 170, color: '#ffe58a' });
    try { this.sound.ding(); } catch (_) { /* noop */ }
    try {
      if (!this.muted && this.voiceAudio) {
        const src = './assets/audio/' + e.voiceKey + '.mp3';
        if (!this.voiceAudio.src.endsWith(src.slice(1))) this.voiceAudio.src = src;
        try { this.voiceAudio.currentTime = 0; } catch (_) { /* noop */ }
        const p = this.voiceAudio.play();
        if (p && p.then) p.then(() => {}).catch(() => {});
      }
    } catch (_) { /* noop */ }
    this.onEvent('egg', { id: e.id, baby: e.baby, emoji: e.emoji, line: e.line, count: this.hatchedEggs.size, total: EGGS.length, x: e.x, z: e.z });
    this._saveProgress();
  }

  // ---------- 별 10개 축하 보상 연출 ----------
  _startCelebration() {
    this.celebrated = true;
    this.celebrateCount++;
    this.celebrating = CELEBRATE_TIME;
    this.celebrateT = 0;
    this.celebrateBurstT = 0;
    this.celebrateVoicePlayed = false;
    this.celebrateParticles = [];
    this.lastCelebrate = {
      at: Date.now(), count: this.collected.size, total: STAR_TOTAL,
      praise: '시안아, 정말 멋지게 해냈어! 🎉', fanfare: true,
    };
    try { this.sound.fanfare(); } catch (_) { /* noop */ }
    this.fanfareCount++;
    try {
      if (!this.muted && this.celebrateAudio) {
        try { this.celebrateAudio.currentTime = 0; } catch (_) { /* noop */ }
        const p = this.celebrateAudio.play();
        if (p && p.then) p.then(() => {}).catch(() => {});
        this.celebrateVoicePlayed = true;
      }
    } catch (_) { this.celebrateVoicePlayed = false; }
    this._spawnFireworkBurst();
    this._spawnFireworkBurst();
    this._saveProgress();
    this.onEvent('celebrate', { count: this.collected.size, total: STAR_TOTAL, praise: this.lastCelebrate.praise, voice: './assets/audio/celebrate.mp3', voicePlayed: this.celebrateVoicePlayed });
  }
  _spawnFireworkBurst(forceColor) {
    const w = this.cssW, h = this.cssH;
    const colors = ['#ff6b6b', '#ffd23f', '#6bd4ff', '#8ee06b', '#d39bff', '#ff9bc8', '#fff3a0', '#7fffd4'];
    const cx = w * (0.14 + Math.random() * 0.72), cy = h * (0.12 + Math.random() * 0.55);
    const n = 26 + Math.floor(Math.random() * 10);
    const col = forceColor || colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.2;
      const sp = 120 + Math.random() * 180;
      this.celebrateParticles.push({
        type: 'fw', x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, maxLife: 0.8 + Math.random() * 0.6,
        size: 3 + Math.random() * 4, color: i % 3 === 0 ? '#ffffff' : col,
      });
    }
  }
  _updateCelebration(dt) {
    // 별비(반짝이는 별이 화면 가득 떨어짐)
    if (this.celebrating > 0) {
      this.celebrating = Math.max(0, this.celebrating - dt);
      this.celebrateT += dt;
      this.celebrateBurstT -= dt;
      if (this.celebrateBurstT <= 0) {
        this.celebrateBurstT = 0.26;
        this._spawnFireworkBurst();
      }
      for (let i = 0; i < 2; i++) {
        this.celebrateParticles.push({
          type: 'rainstar', x: Math.random() * this.cssW, y: -20, vx: (Math.random() - 0.5) * 40, vy: 120 + Math.random() * 120,
          life: 0, maxLife: 2.4 + Math.random() * 1.2, size: 12 + Math.random() * 12,
          color: ['#ffe066', '#fff6c2', '#ffb3d1', '#9fe6ff'][Math.floor(Math.random() * 4)], rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 4,
        });
      }
      if (this.celebrateParticles.length > 420) this.celebrateParticles.splice(0, this.celebrateParticles.length - 420);
    }
    for (let i = this.celebrateParticles.length - 1; i >= 0; i--) {
      const p = this.celebrateParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.celebrateParticles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'fw') { p.vy += 190 * dt; p.vx *= (1 - dt * 0.9); p.vy *= (1 - dt * 0.4); }
      else if (p.type === 'rainstar') { p.rot += (p.vr || 2) * dt; }
      else if (p.type === 'crown') { p.vy += 26 * dt; p.rot += (p.vr || 1.2) * dt; p.x += Math.sin(p.life * 3 + p.rot) * 24 * dt; }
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
        // 지평선 안개 그라데이션으로 지형과 부드럽게 연결 (v4.1: 잔디빛으로 자연스럽게 이어지게)
        const haze = ctx.createLinearGradient(0, horizonY - 44, 0, horizonY + 34);
        haze.addColorStop(0, 'rgba(255,246,224,0)');
        haze.addColorStop(0.55, 'rgba(196,226,170,0.5)');
        haze.addColorStop(0.82, 'rgba(142,212,112,0.82)');
        haze.addColorStop(1, 'rgba(134,209,104,0.94)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, horizonY - 44, w, 80);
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
    // v4.1: 지면 레이어 — 나무다리 · 꽃(지면 장식) · 공룡 발자국 힌트 · 타이어 자국 · 해변 물결 파문
    this._drawGroundLayer(ctx, vx0, vx1, vz0, vz1);
    // v6.2: 탭-투-무브 점선 경로 + 목적지 터치 링 (지면 위 · 오브젝트 아래)
    if (!this.overview) this._drawTapGuide(ctx);

    if (this.overview) {
      this._drawOverviewWorld(ctx);
    } else {
      this.fadedProps = [];
      // ---------- 접지 그림자 + Y-정렬 오브젝트 (L3 + L4) ----------
      const items = [];
      // 건물
      for (const b of BUILDINGS) {
        if (b.x > vx0 && b.x < vx1 && b.z > vz0 && b.z < vz1) items.push({ kind: 'building', ref: b, sortY: b.z });
      }
      // 소품 (나무다리·꽃은 지면 레이어에서 먼저 그렸으므로 제외 · 발밑 앵커 p.z 기준 Y-정렬)
      for (const p of PROPS) {
        if (p.kind === 'bridge' || p.kind === 'flowers') continue;
        if (p.x > vx0 - 160 && p.x < vx1 + 160 && p.z > vz0 - 60 && p.z < vz1 + 300) items.push({ kind: 'prop', ref: p, sortY: p.z });
      }
      // v5.0: 미니게임 완성 구조물 (공룡 집·꾸미기 나무/가로등/놀이터)
      for (const b of (this.builtItems || [])) {
        if (b.x > vx0 - 300 && b.x < vx1 + 300 && b.z > vz0 - 80 && b.z < vz1 + 340) items.push({ kind: 'built', ref: b, sortY: b.z });
      }
      // 숨은 공룡 알
      for (const e of this.eggs) {
        if (e.x > vx0 && e.x < vx1 && e.z > vz0 && e.z < vz1) items.push({ kind: 'egg', ref: e, sortY: e.z });
      }
      // 별
      for (const s of this.stars) {
        if (!s.collected && s.x > vx0 && s.x < vx1 && s.z > vz0 && s.z < vz1) items.push({ kind: 'star', ref: s, sortY: s.z });
      }
      // 공룡 (GLB 2종은 같은 Y-정렬 큐 — 발밑 d.z 기준)
      for (const d of this.dinos) {
        if (d.x > vx0 - 300 && d.x < vx1 + 300 && d.z > vz0 - 100 && d.z < vz1 + 460) items.push({ kind: 'dino', ref: d, sortY: d.z });
      }
      // v5.1: 내가 색칠한 공룡 전시대 (이젤 + 색칠 그림 + 이름 리본) — 색칠 데이터가 없으면 귀여운 안내 이젤 1개
      for (const ex of this.exhibits) {
        if (ex.x > vx0 - 160 && ex.x < vx1 + 160 && ex.z > vz0 - 40 && ex.z < vz1 + 300) items.push({ kind: 'exhibit', ref: ex, sortY: ex.z });
      }
      if (this.exhibitEmpty) {
        const ex = EXHIBIT_SLOTS[EMPTY_EASEL_SLOT];
        if (ex.x > vx0 - 160 && ex.x < vx1 + 160 && ex.z > vz0 - 40 && ex.z < vz1 + 300) items.push({ kind: 'exhibitEmpty', ref: ex, sortY: ex.z });
      }
      // v6.1: 캠프 2.5D 소품 (모닥불·통나무 의자) — 평면 도형 대체
      for (const cp of CAMP_ITEMS) {
        if (cp.x > vx0 - 120 && cp.x < vx1 + 120 && cp.z > vz0 - 30 && cp.z < vz1 + 200) items.push({ kind: 'campProp', ref: cp, sortY: cp.z });
      }
      // 탐험차 — 스프라이트 발밑(바닥) 앵커 c.z + CAR.sortAnchor 기준
      const c = this.car;
      if (c.x > vx0 - 120 && c.x < vx1 + 120 && c.z > vz0 - 160 && c.z < vz1 + 120) items.push({ kind: 'car', ref: c, sortY: c.z + CAR.sortAnchor });

      // 그림자 먼저 (부드러운 타원 그림자 · 차는 점프 높이에 따라 축소)
      this._drawShadows(ctx, items);

      items.sort((a, b) => a.sortY - b.sortY);
      this._pendingBubbles = [];
      for (const it of items) {
        if (it.kind === 'building') this._drawBuilding(ctx, it.ref);
        else if (it.kind === 'prop') this._drawProp(ctx, it.ref);
        else if (it.kind === 'egg') this._drawEgg(ctx, it.ref);
        else if (it.kind === 'star') this._drawStar(ctx, it.ref);
        else if (it.kind === 'dino') this._drawDino(ctx, it.ref);
        else if (it.kind === 'built') this._drawBuilt(ctx, it.ref);
        else if (it.kind === 'exhibit') this._drawExhibit(ctx, it.ref);
        else if (it.kind === 'exhibitEmpty') this._drawExhibitEmpty(ctx, it.ref);
        else if (it.kind === 'campProp') this._drawCampProp(ctx, it.ref);
        else if (it.kind === 'car') this._drawCar(ctx, it.ref);
      }
      // 건물 이름표 (가장 위 레이어, 반투명) — 전체 보기(overview)에서는 이름표를 그리지 않음
      if (!this.overview) {
        for (const b of BUILDINGS) {
          if (b.x > vx0 && b.x < vx1 && b.z > vz0 && b.z < vz1) {
            // 차가 건물 앞에 바짝 붙어 있으면 이름표가 차를 가리지 않게 잠시 숨김
            const reach = Math.hypot(b.hit.hw, b.hit.hh);
            if (Math.hypot(this.car.x - (b.x + b.hit.dx), this.car.z - (b.z + b.hit.dz)) > reach + 150) {
              this._drawLabel(ctx, b.x, b.z - b.h - 20, `${b.emoji} ${b.name}`);
            }
          }
        }
      }
      // 파티클 (L5, 월드 좌표)
      this._drawWorldParticles(ctx);
      // v5.1.1: 전시대 이름 배너는 파티클(하트) 위에 그려서 겹치지 않게 함
      for (const b of (this._pendingBubbles || [])) this._drawExhibitBubble(ctx, b.x, b.y, b.text, b.tint);
      // v4.1: 디버그 모드에서만 충돌 영역 표시 (실제 플레이에서는 완전 숨김)
      if (this.debug) this._drawDebugOverlay(ctx, vx0, vx1, vz0, vz1);
    }
    ctx.restore();

    // ---------- L5 전경: 화면 좌표 벚꽃 꽃잎 + 별 10개 축하 폭죽/별비 ----------
    this._drawPetals(ctx, w, h);
    this._drawCelebration(ctx, w, h);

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

  // v4.1: 지면 레이어 — 나무다리 · 꽃 · 공룡 발자국 힌트 · 타이어 자국 · 해변 물결 파문 · 깨진 껍데기
  // v6.2: 탭-투-무브 안내 — 밝은 점선 경로(차 → 남은 경로 → 목적지) + 반투명 원형 터치 링
  // v6.3: 탭 이동 경로를 부드러운 곡선으로 — Chaikin 코너 자르기(제어 다각형 안쪽으로만 휘어 장애물 관통 없음)
  _guideSpline(px, pz, path) {
    let pts = [{ x: px, z: pz }];
    for (let i = this.autoIdx; i < path.length; i++) pts.push({ x: path[i].x, z: path[i].z });
    if (pts.length < 3) return pts;
    for (let pass = 0; pass < 3; pass++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
        out.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }
  _drawTapGuide(ctx) {
    const c = this.car;
    const ring = this.ring;
    const path = this.autoPath;
    if (!ring && !(path && path.length)) return;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (path && path.length) {
      const curve = this._guideSpline(c.x, c.z, path);
      this.autoCurveLen = curve.length;
      ctx.beginPath();
      ctx.moveTo(curve[0].x, curve[0].z);
      for (let i = 1; i < curve.length; i++) ctx.lineTo(curve[i].x, curve[i].z);
      // 부드러운 흰 테두리 + 노란 점선 (굽은 길을 따라 흐르는 점선 — 100% 시야에서도 또렷하게 16/8px)
      ctx.strokeStyle = 'rgba(255,255,255,0.86)'; ctx.lineWidth = 16; ctx.setLineDash([]); ctx.stroke();
      ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = 8; ctx.setLineDash([20, 15]); ctx.lineDashOffset = -this.time * 60; ctx.stroke();
      ctx.setLineDash([]);
    }
    if (ring) {
      const pulse = 1 + 0.08 * Math.sin(this.time * 6);
      const fade = (!path && !this.autoStop) ? Math.max(0, 1 - Math.max(0, ring.after - 0.5) / 0.7) : 1;
      if (fade > 0) {
        ctx.globalAlpha = fade;
        // 바깥 반투명 원 + 흰 테두리
        ctx.beginPath(); ctx.arc(ring.x, ring.z, 48 * pulse, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.fill();
        ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.stroke();
        // 안쪽 노란 점선 링 (천천히 도는 느낌)
        ctx.beginPath(); ctx.arc(ring.x, ring.z, 31 * pulse, 0, TAU);
        ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23c'; ctx.setLineDash([11, 9]); ctx.lineDashOffset = this.time * 42; ctx.stroke();
        ctx.setLineDash([]);
        // 가운데 점
        ctx.beginPath(); ctx.arc(ring.x, ring.z, 7, 0, TAU); ctx.fillStyle = '#ffd23c'; ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawGroundLayer(ctx, vx0, vx1, vz0, vz1) {
    const t = this.time;
    // 1) 나무다리: 도로가 강을 건너는 교차점에 도로 방향으로 딱 맞춰 먼저 그림 (차·공룡이 달 위에 그려짐)
    const bridge = PROPS.find((p) => p.kind === 'bridge');
    if (bridge) {
      const k = PROP_KINDS.bridge;
      this._drawSprite(ctx, this.images.bridge, bridge.x, bridge.z, k.h, { rot: bridge.rot || 0 });
    }
    // v5.0: 미니게임 B-4 완성 새 다리 (서쪽 강 · 통행 가능)
    // v5.1: 강을 남북으로 가로지르는 전용 정면 2.5D 다리(bridge_west.webp)를 상판 중심(deckZ)에 맞춰 그림.
    //       (기존에는 가로 3/4 아치 스프라이트를 82° 돌려 사다리처럼 보였음 — 스프라이트가 없으면 기존 방식 폴백)
    if (this.mg && this.mg.built.bridge) {
      const westBridge = this.images.v51_bridge_west;
      if (westBridge) {
        this._drawSpriteCentered(ctx, westBridge, V6_BRIDGE.x, V6_BRIDGE.deckZ != null ? V6_BRIDGE.deckZ : V6_BRIDGE.z, V6_BRIDGE.h);
      } else {
        this._drawSprite(ctx, this.images.bridge, V6_BRIDGE.x, V6_BRIDGE.z, V6_BRIDGE.h, { rot: V6_BRIDGE.rot });
      }
    }
    // v5.0: 미니게임 B-5 꾸미기 꽃 (지면 장식 레이어)
    for (const dg of (this.builtGround || [])) {
      if (dg.x < vx0 - 120 || dg.x > vx1 + 120 || dg.z < vz0 - 40 || dg.z > vz1 + 120) continue;
      const sway = Math.sin(t * 1.3 + dg.x * 0.012 + dg.z * 0.01) * 0.012;
      this._drawSprite(ctx, this.images.flowers, dg.x, dg.z, 72, { rot: sway });
    }
    // 2) 꽃: 낮은 지면 장식이라 항상 오브젝트 아래 레이어 (차를 가리지 않음)
    for (const p of PROPS) {
      if (p.kind !== 'flowers') continue;
      if (p.x < vx0 - 120 || p.x > vx1 + 120 || p.z < vz0 - 40 || p.z > vz1 + 120) continue;
      const k = PROP_KINDS.flowers;
      const sway = Math.sin(t * 1.3 + p.x * 0.012 + p.z * 0.01) * 0.012;
      this._drawSprite(ctx, this.images.flowers, p.x, p.z, k.h, { rot: sway });
    }
    // 3) 숨은 공룡 알 발자국 힌트 (큰 발자국 3발가락)
    for (const e of this.eggs) {
      if (e.x < vx0 - 300 || e.x > vx1 + 300 || e.z < vz0 - 300 || e.z > vz1 + 300) continue;
      for (const f of e.footprints) {
        ctx.save();
        ctx.translate(f.x, f.z);
        ctx.rotate(f.rot);
        ctx.globalAlpha = e.hatched ? 0.16 : 0.4;
        ctx.fillStyle = e.hatched ? '#7a5a34' : '#5e4222';
        const s = f.size;
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.6, 0, 0, TAU); ctx.fill();
        for (const [dx, dy, rr] of [[-0.42, -0.72, 0.22], [0, -0.86, 0.24], [0.42, -0.72, 0.22]]) {
          ctx.beginPath(); ctx.ellipse(dx * s, dy * s, rr * s, rr * s * 1.15, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
    // 4) 타이어 자국 (페이드 아웃 · 갈색 산책로/잔디 주행)
    ctx.save();
    ctx.lineCap = 'round';
    for (const tr of this.tireTracks) {
      if (tr.x < vx0 - 40 || tr.x > vx1 + 40 || tr.z < vz0 - 40 || tr.z > vz1 + 40) continue;
      const k = tr.life / tr.maxLife;
      const a = (1 - k) * (1 - k) * 0.34;
      const dx = Math.sin(tr.rot) * 7, dz = Math.cos(tr.rot) * 7;
      ctx.globalAlpha = a;
      ctx.strokeStyle = (tr.tone || this.surface) === 'grass' ? '#3d5a2b' : (tr.tone || this.surface) === 'sand' ? '#a9844a' : '#6d4a24';
      ctx.lineWidth = tr.w * (1 - k * 0.35);
      ctx.beginPath();
      ctx.moveTo(tr.x - dx, tr.z - dz); ctx.lineTo(tr.x + dx, tr.z + dz); ctx.stroke();
    }
    ctx.restore();
    // 5) 해변 물결 파문 (물보라가 떨어지는 물가)
    ctx.save();
    for (const rp of this.ripples) {
      if (rp.x < vx0 - 60 || rp.x > vx1 + 60 || rp.z < vz0 - 60 || rp.z > vz1 + 60) continue;
      const k = rp.life / rp.maxLife;
      const rad = lerp(rp.r0, rp.r1, 1 - Math.pow(1 - k, 2));
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.z, rad, rad * 0.46, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.5;
      ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.z, rad * 0.62, rad * 0.28, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // 6) 깨진 껍데기 조각
    for (const e of this.eggs) {
      if (!e.hatched) continue;
      if (e.x < vx0 - 60 || e.x > vx1 + 60 || e.z < vz0 - 60 || e.z > vz1 + 60) continue;
      ctx.save();
      ctx.translate(e.x, e.z);
      ctx.globalAlpha = 0.9;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 20, 0); ctx.rotate(side * 0.32);
        ctx.fillStyle = '#fff4dc'; ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-3, -3); ctx.lineTo(5, -11); ctx.lineTo(13, -2); ctx.lineTo(16, 6);
        ctx.quadraticCurveTo(0, 16, -16, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  _drawShadows(ctx, items) {
    if (!this.shadowSprite) return;
    this.shadowDrawCount = (this.shadowDrawCount || 0) + items.length;
    ctx.save();
    for (const it of items) {
      let x, z, rx, rz, a = 0.6;
      if (it.kind === 'building') {
        const b = it.ref; x = b.x + b.hit.dx; z = b.z + b.hit.dz + 14;
        rx = b.hit.hw + 46; rz = Math.max(34, b.hit.hh * 1.15 + 20); a = 0.62;
      } else if (it.kind === 'prop') {
        const p = it.ref; const k = PROP_KINDS[p.kind]; if (!k) continue;
        if (p.kind === 'fence' || p.kind === 'bridge') continue;
        x = p.x; z = p.z - 2;
        const img = this.images[p.kind];
        const asp = img ? img.naturalWidth / img.naturalHeight : 1.0;
        if (p.kind === 'rock') { rx = k.hit.r * 1.75; rz = k.hit.r * 0.8; }
        else if (p.kind === 'cave' || p.kind === 'waterfall') { rx = k.h * asp * 0.42; rz = k.h * 0.11; a = 0.42; }
        else if (p.kind === 'bush') { rx = k.h * asp * 0.48; rz = k.h * 0.2; }
        else { rx = k.h * asp * 0.42; rz = k.h * 0.14; }
      } else if (it.kind === 'campProp') {
        const cp = it.ref; x = cp.x; z = cp.z + 2;
        if (cp.kind === 'campfire') { rx = cp.h * 0.52; rz = cp.h * 0.17; a = 0.42; }
        else { rx = cp.h * 0.78; rz = cp.h * 0.2; a = 0.38; }
      } else if (it.kind === 'dino') {
        const d = it.ref; x = d.x; z = d.z + 4;
        const asp = SCALE.dinoAspect[d.def.id] || 1;
        rx = d.def.h * asp * 0.42; rz = Math.max(14, d.def.h * 0.115);
        if (d.def.hover) a = 0.36;
      } else if (it.kind === 'car') {
        const c = it.ref; x = c.x; z = c.z + 10;
        const shrink = clamp(1 - c.jumpY / 420, 0.42, 1);
        rx = 84 * shrink; rz = 32 * shrink; a = 0.78 * shrink;
      } else if (it.kind === 'egg') {
        const e = it.ref; if (e.hatched) continue;
        x = e.x; z = e.z + 2; rx = 28; rz = 12; a = 0.5;
      } else if (it.kind === 'built') {
        const b = it.ref; x = b.x; z = b.z + 4;
        if (b.kind === 'house') { rx = 100; rz = 32; a = 0.5; }
        else if (b.decorKind === 'tree') { rx = 60; rz = 20; a = 0.42; }
        else if (b.decorKind === 'lamp') { rx = 26; rz = 10; a = 0.36; }
        else if (b.decorKind === 'playground') { rx = 96; rz = 24; a = 0.36; }
        else continue;
      } else if (it.kind === 'exhibit' || it.kind === 'exhibitEmpty') {
        const ex = it.ref; x = ex.x; z = ex.z - 2; rx = 44; rz = 12; a = 0.42;
      } else continue;
      ctx.globalAlpha = a;
      ctx.drawImage(this.shadowSprite, x - rx, z - rz, rx * 2, rz * 2);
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
    if (o.skewX) ctx.transform(1, 0, o.skewX, 1, 0, 0);   // v6.3: 꼬리·머리 미세 흔들림(위쪽이 살짝 기우는 전단)
    ctx.scale((o.flip ? -1 : 1) * (o.scaleX || 1), o.scaleY || 1);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }

  // v5.1: (x, zCenter) 중심으로 그리는 스프라이트 (다리처럼 발밑이 아닌 중앙 기준)
  _drawSpriteCentered(ctx, img, x, zCenter, h, o = {}) {
    if (!img) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const w = h * ratio;
    ctx.save();
    ctx.translate(x, zCenter + (o.shiftY || 0));
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale((o.flip ? -1 : 1) * (o.scaleX || 1), o.scaleY || 1);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  _drawBuilding(ctx, b) {
    const img = this.images[b.sprite];
    this._drawSprite(ctx, img, b.x, b.z, b.h);
  }

  // v4.1: 차가 나무 캐노피 뒤(북쪽)에 가려질 때 나무를 살짝 반투명으로 (시야 확보)
  _canopyAlpha(p, k) {
    if (this.overview || !k.canopy) return 1;
    const c = this.car;
    if (c.z >= p.z) return 1; // 차가 나무 앞(남쪽)이면 그대로
    const img = this.images[p.kind]; if (!img) return 1;
    const w = k.h * (img.naturalWidth / img.naturalHeight);
    const top = p.z - k.h;
    const overlapX = Math.abs(c.x - p.x) < w * 0.5 + 72;
    const overlapZ = c.z > top + 6 && c.z - 158 < p.z;
    if (overlapX && overlapZ) {
      if (this.fadedProps && !this.fadedProps.includes(p.id)) this.fadedProps.push(p.id);
      return 0.42;
    }
    return 1;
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
    if (p.kind === 'bridge') return; // 지면 레이어에서 먼저 그림
    let sway = 0;
    if (p.kind === 'tree_sakura' || p.kind === 'tree_green' || p.kind === 'tree_palm' || p.kind === 'bush') {
      sway = Math.sin(this.time * 1.3 + p.x * 0.012 + p.z * 0.01) * 0.012; // 아주 살짝 바람에 흔들림
    }
    const alpha = this._canopyAlpha(p, k);
    this._drawSprite(ctx, img, p.x, p.z, k.h, { rot: sway, alpha });
  }

  // v5.0: 미니게임 완성 구조물 — 공룡 집(dino_house.webp) · 꾸미기 나무/가로등/놀이터
  _drawBuilt(ctx, b) {
    this.builtDrawCount = (this.builtDrawCount || 0) + 1;
    if (b.kind === 'house') {
      const img = this.images.mg_dino_house;
      if (img) this._drawSprite(ctx, img, b.x, b.z, b.h);
      if (!this.overview) {
        const reach = 130;
        if (Math.hypot(this.car.x - b.x, this.car.z - b.z) > reach + 90) this._drawLabel(ctx, b.x, b.z - b.h - 18, '🏠 집');
      }
      return;
    }
    const k = b.decorKind;
    if (k === 'tree') {
      const sway = Math.sin(this.time * 1.3 + b.x * 0.012 + b.z * 0.01) * 0.014;
      this._drawSprite(ctx, this.images.tree_green, b.x, b.z, 158, { rot: sway });
    } else if (k === 'lamp') {
      // v5.1: 2.5D 투명 WebP 가로등 (없으면 기존 도형 폴백)
      const limg = this.images.v51_lamp;
      if (limg) {
        const h = 186;
        this._drawSprite(ctx, limg, b.x, b.z, h);
        const glow = ctx.createRadialGradient(b.x, b.z - h * 0.86, 3, b.x, b.z - h * 0.86, 62);
        glow.addColorStop(0, `rgba(255,240,150,${0.42 + Math.sin(this.time * 2.2) * 0.1})`);
        glow.addColorStop(1, 'rgba(255,240,150,0)');
        ctx.save(); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(b.x, b.z - h * 0.86, 62, 0, TAU); ctx.fill(); ctx.restore();
      } else this._drawIslandLamp(ctx, b.x, b.z);
    } else if (k === 'playground') {
      // v5.1: 2.5D 투명 WebP 미끄럼틀+그네 놀이터 (없으면 기존 도형 폴백)
      const pimg = this.images.v51_playground;
      if (pimg) this._drawSprite(ctx, pimg, b.x, b.z, 192);
      else this._drawIslandPlayground(ctx, b.x, b.z);
    }
  }

  // ---------- v5.1: 내가 색칠한 공룡 전시대 (이젤 + 색칠 그림 + 이름 리본) ----------
  _drawExhibit(ctx, ex) {
    this.exhibitDrawCount = (this.exhibitDrawCount || 0) + 1;
    const t = this.time;
    const elapsed = EXHIBIT_REACT - ex.reactT;
    const reacting = ex.reactT > 0 ? Math.min(1, ex.reactT / EXHIBIT_REACT) : 0;
    const hop = reacting > 0 ? Math.abs(Math.sin(elapsed * 9.5)) * 13 * Math.min(1, reacting * 1.6) : 0;
    const sway = Math.sin(t * 1.5 + ex.x * 0.012) * 0.018;
    const H = EXHIBIT_EASEL_H;
    const img = this.images.v51_easel;
    const x = ex.x, z = ex.z;
    const near = Math.hypot(this.car.x - x, this.car.z - z) < 190;
    if (img) {
      this._drawSprite(ctx, img, x, z, H, { rot: sway, extraY: hop });
      if (ex.img) {
        const w = H * (img.naturalWidth / img.naturalHeight);
        const top = z - hop - H;
        const bx = x, by = top + H * 0.455;
        const bw = w * 0.68, bh = H * 0.575;
        const sc = Math.min(bw / ex.img.naturalWidth, bh / ex.img.naturalHeight);
        const dw = ex.img.naturalWidth * sc, dh = ex.img.naturalHeight * sc;
        ctx.save();
        ctx.translate(bx, by); ctx.rotate(sway);
        ctx.drawImage(ex.img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
    } else {
      // 이젤 이미지가 없을 때의 최소 대체(둥근 나무 액자 + 그림)
      ctx.save();
      ctx.translate(x, z - hop); ctx.rotate(sway);
      roundRectPath(ctx, -58, -H + 4, 116, 150, 14); ctx.fillStyle = '#c98a4a'; ctx.fill();
      roundRectPath(ctx, -46, -H + 16, 92, 126, 10); ctx.fillStyle = '#fff6e2'; ctx.fill();
      if (ex.img) { const s = Math.min(84 / ex.img.naturalWidth, 118 / ex.img.naturalHeight); ctx.drawImage(ex.img, -ex.img.naturalWidth * s / 2, -H + 79 - ex.img.naturalHeight * s / 2, ex.img.naturalWidth * s, ex.img.naturalHeight * s); }
      ctx.fillStyle = '#a8692e'; roundRectPath(ctx, -40, -22, 14, 28, 5); ctx.fill(); roundRectPath(ctx, 26, -22, 14, 28, 5); ctx.fill();
      ctx.restore();
    }
    // 이름 배너 — 기쁨 반응 중이거나 차가 가까이 오면 보여 줌 (v4.1 공룡 말풍선 카운터와 분리된 전시대 전용 배너)
    // v5.1.1: 이젤 위로 살짝 더 띄우고, 파티클 뒤(위) 레이어에서 그려 하트와 겹치지 않음
    if (reacting > 0 || near) {
      const label = `🎨 ${ex.name || '내 공룡'}`;
      (this._pendingBubbles || (this._pendingBubbles = [])).push({ x, y: z - H - 2 - hop, text: label, tint: '#ffb86b' });
    }
    // 반짝이(기쁨 반응)
    if (reacting > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, reacting * 1.4);
      ctx.fillStyle = '#fff3a0';
      for (const [dx, dy, rr] of [[-42, -H * 0.55, 5], [44, -H * 0.72, 4], [18, -H * 0.98, 4.5], [-22, -H * 0.9, 3.4]]) {
        ctx.beginPath(); ctx.arc(x + dx, z - hop + dy + Math.sin(t * 6 + dx) * 4, rr, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  // 색칠 데이터가 없을 때: "색칠 놀이" + "🎨 내 공룡!" 2~4글자 보조 단어 안내 이젤 (v6.1 문장 축약)
  _drawExhibitEmpty(ctx, slot) {
    this.exhibitDrawCount = (this.exhibitDrawCount || 0) + 1;
    const t = this.time;
    const H = EXHIBIT_EASEL_H;
    const img = this.images.v51_easel;
    const x = slot.x, z = slot.z;
    const sway = Math.sin(t * 1.5 + x * 0.012) * 0.018;
    if (img) this._drawSprite(ctx, img, x, z, H, { rot: sway });
    else {
      ctx.save(); ctx.translate(x, z); roundRectPath(ctx, -58, -H + 4, 116, 150, 14); ctx.fillStyle = '#c98a4a'; ctx.fill();
      roundRectPath(ctx, -46, -H + 16, 92, 126, 10); ctx.fillStyle = '#fff6e2'; ctx.fill();
      ctx.fillStyle = '#a8692e'; roundRectPath(ctx, -40, -22, 14, 28, 5); ctx.fill(); roundRectPath(ctx, 26, -22, 14, 28, 5); ctx.fill(); ctx.restore();
    }
    // 빈 캔버스 위 귀여운 안내 글씨
    ctx.save();
    ctx.font = '900 19px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // v6.1: 문장형 안내 → 2~4글자 보조 단어 (그림·음성 우선 원칙) — 이젤 판 안에 또렷하게 두 줄
    ctx.font = '900 23px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.fillStyle = '#c96a2e';
    ['색칠', '놀이'].forEach((ln, i) => ctx.fillText(ln, x, z - H * 0.61 + i * 27));
    ctx.font = '900 28px sans-serif'; ctx.fillText('🎨', x, z - H * 0.80);
    ctx.restore();
    (this._pendingBubbles || (this._pendingBubbles = [])).push({ x, y: z - H - 2, text: '🎨 내 공룡!', tint: '#ffd28a' });
  }

  // v5.1: 전시대 전용 이름 배너(둥근 말풍선 모양) — 공룡 인사 말풍선 통계(lastBubbleText 등)를 건드리지 않음
  _drawExhibitBubble(ctx, x, y, text, tint = '#ffb86b') {
    ctx.save();
    ctx.font = '900 18px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 26;
    const h = 34;
    const by = y - h + Math.sin(this.time * 4) * 1.6;
    ctx.globalAlpha = 0.95;
    roundRectPath(ctx, x - w / 2, by - h / 2, w, h, 17);
    ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = tint; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 7, by + h / 2 - 1); ctx.lineTo(x + 7, by + h / 2 - 1); ctx.lineTo(x, by + h / 2 + 10); ctx.closePath();
    ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.strokeStyle = tint; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(x - 7, by + h / 2 - 1); ctx.lineTo(x, by + h / 2 + 10); ctx.lineTo(x + 7, by + h / 2 - 1); ctx.stroke();
    ctx.fillStyle = '#4a2f18'; ctx.fillText(text, x, by + 1);
    ctx.restore();
  }
  // ---------- v6.1: 캠프 2.5D 소품 (모닥불·통나무 의자) ----------
  _drawCampProp(ctx, cp) {
    const img = this.images[cp.kind];
    if (!img) return;
    if (cp.kind === 'campfire') {
      // 모닥불 불꽃이 살짝 일렁이도록 세로로 미세하게 숨쉬기
      const flick = 1 + Math.sin(this.time * 8.5 + cp.x * 0.01) * 0.02;
      this._drawSprite(ctx, img, cp.x, cp.z, cp.h, { scaleY: flick });
    } else {
      this._drawSprite(ctx, img, cp.x, cp.z, cp.h, { flip: !!cp.flip });
    }
  }

  _drawIslandLamp(ctx, x, z) {
    const h = 178, t = this.time;
    ctx.save();
    ctx.fillStyle = '#7a5a3a'; ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 4;
    roundRectPath(ctx, x - 8, z - h, 16, h, 8); ctx.fill(); ctx.stroke();
    roundRectPath(ctx, x - 24, z - 15, 48, 15, 6); ctx.fill(); ctx.stroke();
    const glow = ctx.createRadialGradient(x, z - h - 8, 2, x, z - h - 8, 76);
    glow.addColorStop(0, `rgba(255,240,150,${0.55 + Math.sin(t * 2.2) * 0.12})`); glow.addColorStop(1, 'rgba(255,240,150,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, z - h - 8, 76, 0, TAU); ctx.fill();
    roundRectPath(ctx, x - 20, z - h - 38, 40, 40, 10); ctx.fillStyle = '#fff2a0'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#c99a30'; ctx.stroke();
    ctx.fillStyle = '#c98a30'; ctx.beginPath(); ctx.moveTo(x - 27, z - h - 34); ctx.lineTo(x, z - h - 56); ctx.lineTo(x + 27, z - h - 34); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  _drawIslandPlayground(ctx, x, z) {
    const t = this.time, h = 178;
    ctx.save();
    // 미끄럼틀
    ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#b07a10'; ctx.lineWidth = 4;
    roundRectPath(ctx, x - 68, z - h, 12, h, 6); ctx.fill(); ctx.stroke();
    roundRectPath(ctx, x - 14, z - h, 12, h, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8fb8'; roundRectPath(ctx, x - 78, z - h - 9, 88, 19, 9); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4aaee8'; ctx.lineWidth = 20; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 2, z - h + 8); ctx.quadraticCurveTo(x + 50, z - h * 0.55, x + 62, z - 8); ctx.stroke();
    ctx.strokeStyle = '#8fd8ff'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x - 2, z - h + 8); ctx.quadraticCurveTo(x + 50, z - h * 0.55, x + 62, z - 8); ctx.stroke();
    // 그네
    ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x + 78, z); ctx.lineTo(x + 88, z - 112); ctx.lineTo(x + 130, z - 112); ctx.lineTo(x + 140, z); ctx.stroke();
    const sw = Math.sin(t * 2.2) * 10;
    ctx.strokeStyle = '#6a7a8a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 100, z - 112); ctx.lineTo(x + 100 + sw, z - 44); ctx.moveTo(x + 120, z - 112); ctx.lineTo(x + 120 + sw, z - 44); ctx.stroke();
    ctx.fillStyle = '#ff6b6b'; roundRectPath(ctx, x + 88 + sw, z - 48, 44, 12, 6); ctx.fill();
    ctx.restore();
  }

  // v4.1: 숨은 공룡 알 — 톡톡 흔들리다 깨지는 연출
  _drawEgg(ctx, e) {
    if (e.hatched) return; // 깨진 껍데기는 지면 레이어에 그림
    const t = this.time;
    const w = e.wobbleT > 0 ? Math.min(1, e.wobbleT / EGG_WOBBLE_TIME) : 0;
    const bob = Math.sin(t * 2.1 + e.x) * 3;
    const wobRot = w > 0 ? Math.sin(e.wobbleT * 26) * 0.24 * w : 0;
    const hop = w > 0 ? Math.abs(Math.sin(e.wobbleT * 13)) * 7 * w : 0;
    const cx = e.x, cy = e.z - 28 - bob - hop;
    ctx.save();
    // 달콤한 빛무리
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
    glow.addColorStop(0, 'rgba(255,246,190,0.75)');
    glow.addColorStop(1, 'rgba(255,246,190,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 56, 0, TAU); ctx.fill();
    ctx.translate(cx, cy + 28);
    ctx.rotate(wobRot);
    ctx.scale(1 + w * 0.05, 1 - w * 0.03);
    // 알몸통 (달걀 모양)
    const bodyGrad = ctx.createLinearGradient(0, -62, 0, 0);
    bodyGrad.addColorStop(0, '#fffdf4'); bodyGrad.addColorStop(0.6, '#fff1d2'); bodyGrad.addColorStop(1, '#ecd3a2');
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.bezierCurveTo(26, -58, 34, -26, 28, -4);
    ctx.bezierCurveTo(24, 8, 12, 10, 0, 10);
    ctx.bezierCurveTo(-12, 10, -24, 8, -28, -4);
    ctx.bezierCurveTo(-34, -26, -26, -58, 0, -60);
    ctx.closePath();
    ctx.fillStyle = bodyGrad; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9a86a'; ctx.stroke();
    // 알록달록 반점
    for (const [dx, dy, rr, col] of [[-10, -40, 7, e.shell], [12, -26, 8, e.shell], [-14, -16, 6, '#ffd27a'], [6, -46, 5, '#ffd27a'], [16, -10, 5, e.shell]]) {
      ctx.fillStyle = col; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(dx, dy, rr, rr * 0.8, 0.3, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 금이 가기 시작하면 지그재그 균열
    if (w > 0.45) {
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
      const crack = (w - 0.45) / 0.55;
      ctx.beginPath();
      ctx.moveTo(-18, -30); ctx.lineTo(-8, -24); ctx.lineTo(-12, -14); ctx.lineTo(0, -8); ctx.lineTo(2, -20); ctx.lineTo(12, -26);
      if (crack > 0.5) { ctx.lineTo(20, -18); ctx.lineTo(14, -6); }
      ctx.stroke();
    }
    ctx.restore();
    // 반짝이
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + e.x);
    ctx.fillStyle = '#fffbe0';
    for (const [dx, dy, rr] of [[-30, -44, 4], [30, -34, 3], [16, -68, 3.4]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, rr, 0, TAU); ctx.fill();
    }
    ctx.restore();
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
    // v6.3 생동감: 숨쉬기 스쿼시&스트레치(살짝 깊게) + 꼬리/머리 미세 흔들림(전단) + 배회 중 통통 튀기·고개 끄덕임
    const breath = Math.sin(t * 1.9) * 0.03;
    let scaleY = 1 + breath, scaleX = 1 - breath * 0.72;
    let extraY = def.hover + Math.sin(t * 1.8) * (def.hover ? 7 : 0);
    let rot = 0, shiftX = 0, shiftZ = 0, spinFlip = false;
    let skewX = Math.sin(t * 1.35) * 0.026 + Math.sin(t * 3.1 + 0.7) * 0.008;
    // 걷기 바운스 (대기 중 배회할 때) — 한 걸음씩 통통 + 가끔 신나게 폴짝
    const wandering = (d.state === 'idle');
    const step = Math.abs(Math.sin(t * 2.6));
    const hopCycle = Math.pow(Math.max(0, Math.sin(t * 0.9 + d.phase)), 6);
    const bounce = wandering ? step * 7 + hopCycle * 12 : 0;
    extraY += bounce;
    if (wandering) {
      rot = Math.sin(t * 2.6) * 0.04;
      skewX += Math.sin(t * 2.6 + 0.5) * 0.022;
    }
    const peck = wandering ? Math.max(0, Math.sin(t * 0.55)) : 0;
    rot += peck * 0.035;
    skewX += peck * 0.02;
    // v4.1: 인사 중 — 공룡 8종 각각 다른 인사 동작 (greetPoseFor)
    if (greet) {
      const pose = greetPoseFor(def.greetStyle, ge);
      extraY += pose.extraY;
      rot += pose.rot;
      scaleX *= pose.scaleX;
      scaleY *= pose.scaleY;
      shiftX = pose.shiftX;
      shiftZ = pose.shiftZ;
      spinFlip = pose.spinFlip;
    }
    const px = d.x + shiftX, pz = d.z + shiftZ;
    // 부드러운 하이라이트 (인사 중 살짝 밝아짐)
    if (greet) {
      ctx.save();
      const glow = ctx.createRadialGradient(px, pz - def.h * 0.45, 10, px, pz - def.h * 0.45, def.h * 0.95);
      glow.addColorStop(0, 'rgba(255,240,200,0.22)');
      glow.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px, pz - def.h * 0.45, def.h * 0.95, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (def.mode === 'glb') {
      // ---------- L4: 민호님 GLB 멀티앵글 투명 스프라이트 ----------
      const meta = this.glbMeta && this.glbMeta.models && this.glbMeta.models[def.glb];
      const img = meta && meta.imgs && meta.imgs[d.angleIdx];
      if (meta && img) {
        const sc = def.h / meta.h;
        const drawW = meta.w * sc, drawH = meta.h * sc;
        // 앵커(발밑 중심)를 (px, pz) 에 맞춤 + 스쿼시/바운스는 발밑 기준
        ctx.save();
        ctx.translate(px, pz - extraY);
        ctx.rotate(rot);
        if (skewX) ctx.transform(1, 0, skewX, 1, 0, 0);
        ctx.scale(scaleX * (spinFlip ? -1 : 1), scaleY);
        ctx.drawImage(img, -meta.anchorX * sc, -meta.anchorY * sc, drawW, drawH);
        ctx.restore();
      } else {
        // 매니페스트 미로드 시 대체 타원
        ctx.fillStyle = def.tint; ctx.beginPath(); ctx.ellipse(px, pz - def.h * 0.4, def.h * 0.3, def.h * 0.4, 0, 0, TAU); ctx.fill();
      }
    } else {
      // ---------- L3: 2.5D 공룡 스프라이트 (좌우 플립) ----------
      this._drawSprite(ctx, this.images[def.sprite], px, pz, def.h, {
        flip: spinFlip ? !d.flip : d.flip, rot, extraY, scaleX, scaleY, skewX,
      });
    }
    // 인사 중 말풍선 (공룡 고유 감탄사)
    if (greet) {
      this._drawSpeechBubble(ctx, px, pz - def.h - extraY - 12, def.greetShout || '안녕!', def.tint);
      d.bubbleDrawn = true;
    }
  }

  _drawSpeechBubble(ctx, x, y, text, tint = '#ffb3d1') {
    this.bubbleDrawCount = (this.bubbleDrawCount || 0) + 1;
    this.lastBubbleText = text;
    ctx.save();
    ctx.font = '900 20px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 28;
    const h = 38;
    const bob = Math.sin(this.time * 6) * 2;
    const by = y - h + bob;
    ctx.globalAlpha = 0.96;
    roundRectPath(ctx, x - w / 2, by - h / 2, w, h, 19);
    ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.lineWidth = 3.2; ctx.strokeStyle = tint; ctx.stroke();
    // 말풍선 꼬리
    ctx.beginPath();
    ctx.moveTo(x - 8, by + h / 2 - 1); ctx.lineTo(x + 8, by + h / 2 - 1); ctx.lineTo(x, by + h / 2 + 11); ctx.closePath();
    ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.strokeStyle = tint; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 8, by + h / 2 - 1); ctx.lineTo(x, by + h / 2 + 11); ctx.lineTo(x + 8, by + h / 2 - 1); ctx.stroke();
    ctx.fillStyle = '#4a2f18'; ctx.fillText(text, x, by + 1);
    ctx.restore();
  }

  _drawCar(ctx, c) {
    const deg = (c.heading * 180) / Math.PI;
    const pick = carSpriteFor(deg);
    const img = this.images[pick.name];
    const H = CAR.height; // 차 높이(세계 px) — 폭 약 190 · 전 구역 공통 월드 스케일
    const air = c.jumpY;
    // 살짝 기우는 주행 자세 (부드러운 조향 보간값 반영)
    const tilt = clamp((c.yawRate + this.steerX * 0.25) * 0.05 * Math.min(1, Math.abs(c.speed) / 150), -0.1, 0.1) * (c.speed >= 0 ? 1 : -1);
    this._drawSprite(ctx, img, c.x, c.z + CAR.sortAnchor, H, { flip: pick.flip, rot: tilt, extraY: air, scaleY: 1 + Math.min(0.08, Math.max(0, c.speed) / 4200) });
    // v5.1: 달성 축하 효과 — 미션 19/19 황금 왕관 · 별 10개 황금 별 깃발 · 반짝이
    const roofY = c.z + CAR.sortAnchor - air - H * 0.92;
    const crowned = this.crown || this.celebrated;
    if (this.crown) {
      const bob = Math.sin(this.time * 3.0) * 2.4;
      this._drawCrown(ctx, c.x + Math.sin(this.time * 2.3) * 2, roofY - 4 + bob, 54);
    }
    if (this.collected.size >= STAR_TOTAL) {
      this._drawStarFlag(ctx, c.x + 42, roofY + 30, 62 * (pick.flip ? -1 : 1));
    }
    if (crowned || this.paradeT > 0) {
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(this.time * 6);
      ctx.fillStyle = '#fff3a0';
      for (const [dx, dy, rr] of [[-52, 10, 4], [54, -8, 3.2], [-24, -46, 3.4], [30, -52, 4.2]]) {
        ctx.beginPath(); ctx.arc(c.x + dx, roofY + dy + Math.sin(this.time * 5 + dx) * 4, rr, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  // v5.1: 황금 왕관 (미션 19/19 보상 — 자동차 지붕 위 + 퍼레이드 파티클)
  _drawCrown(ctx, x, y, size, rot = 0, alpha = 1) {
    const s = size / 44;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.globalAlpha = alpha;
    ctx.lineJoin = 'round';
    // 광채
    const glow = ctx.createRadialGradient(0, -4, 2, 0, -4, 34);
    glow.addColorStop(0, 'rgba(255,232,120,0.55)'); glow.addColorStop(1, 'rgba(255,232,120,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -4, 34, 0, TAU); ctx.fill();
    // 왕관 몸통(둥근 3봉우리)
    ctx.beginPath();
    ctx.moveTo(-19, 10); ctx.lineTo(-22, -8); ctx.lineTo(-11, 2); ctx.lineTo(-1, -15); ctx.lineTo(11, 2); ctx.lineTo(22, -8); ctx.lineTo(19, 10);
    ctx.quadraticCurveTo(0, 15, -19, 10); ctx.closePath();
    const g = ctx.createLinearGradient(0, -16, 0, 14);
    g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#ffd23c'); g.addColorStop(1, '#f09b12');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#fffbe0'; ctx.stroke();
    // 보석
    for (const [jx, jy, col] of [[-12, 6, '#ff6b8b'], [0, 8, '#5ac8ff'], [12, 6, '#7ee08a']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(jx, jy, 2.7, 0, TAU); ctx.fill();
    }
    // 봉우리 꼭지
    ctx.fillStyle = '#fff6b0';
    for (const [tx, ty] of [[-22, -9], [-1, -16], [22, -9]]) { ctx.beginPath(); ctx.arc(tx, ty, 2.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  // v5.1: 별 10개 달성 — 자동차 위 작은 황금 별 깃발
  _drawStarFlag(ctx, x, y, h) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#a8692e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, h * 0.45); ctx.lineTo(0, -h * 0.25); ctx.stroke();
    const fx = h * 0.16, fy = -h * 0.18;
    ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? 12 : 5.4, a = -Math.PI / 2 + i * Math.PI / 5;
      const px = fx + Math.cos(a) * rr, py = fy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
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
      ctx.strokeStyle = r.color || '#fff3a0';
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
      } else if (p.type === 'bandaid') {
        // 치유 반창고 (십자 모양)
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.translate(p.x, p.z - p.y);
        ctx.rotate(p.rot || 0);
        const s = p.size;
        ctx.fillStyle = '#ffd9e6'; ctx.strokeStyle = '#ff8fb6'; ctx.lineWidth = 2;
        roundRectPath(ctx, -s, -s * 0.36, s * 2, s * 0.72, s * 0.34); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff8fb6';
        ctx.fillRect(-s * 0.18, -s * 0.52, s * 0.36, s * 1.04); ctx.fillRect(-s * 0.52, -s * 0.18, s * 1.04, s * 0.36);
        ctx.restore();
      } else if (p.type === 'water') {
        // 물방울 / 물보라
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k) * 0.95;
        ctx.fillStyle = p.color || '#8fdcff';
        ctx.beginPath(); ctx.ellipse(p.x, p.z - p.y, p.size * 0.8, p.size, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = Math.max(0, 1 - k) * 0.7;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x - p.size * 0.22, p.z - p.y - p.size * 0.25, p.size * 0.26, 0, TAU); ctx.fill();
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
    // 모든 소품/건물/알 (Y-정렬 · 나무다리·꽃은 지면 레이어에서 이미 그림)
    const items = [];
    this._pendingBubbles = [];
    for (const b of BUILDINGS) items.push({ kind: 'building', ref: b, sortY: b.z });
    for (const p of PROPS) { if (p.kind === 'bridge' || p.kind === 'flowers') continue; items.push({ kind: 'prop', ref: p, sortY: p.z }); }
    for (const b of (this.builtItems || [])) items.push({ kind: 'built', ref: b, sortY: b.z });
    for (const e of this.eggs) items.push({ kind: 'egg', ref: e, sortY: e.z });
    for (const s of this.stars) if (!s.collected) items.push({ kind: 'star', ref: s, sortY: s.z });
    for (const d of this.dinos) items.push({ kind: 'dino', ref: d, sortY: d.z });
    for (const ex of this.exhibits) items.push({ kind: 'exhibit', ref: ex, sortY: ex.z });
    if (this.exhibitEmpty) items.push({ kind: 'exhibitEmpty', ref: EXHIBIT_SLOTS[EMPTY_EASEL_SLOT], sortY: EXHIBIT_SLOTS[EMPTY_EASEL_SLOT].z });
    for (const cp of CAMP_ITEMS) items.push({ kind: 'campProp', ref: cp, sortY: cp.z });
    items.sort((a, b) => a.sortY - b.sortY);
    for (const it of items) {
      if (it.kind === 'building') this._drawBuilding(ctx, it.ref);
      else if (it.kind === 'prop') this._drawProp(ctx, it.ref);
      else if (it.kind === 'egg') this._drawEgg(ctx, it.ref);
      else if (it.kind === 'star') this._drawStar(ctx, it.ref);
      else if (it.kind === 'dino') this._drawDino(ctx, it.ref);
      else if (it.kind === 'built') this._drawBuilt(ctx, it.ref);
      else if (it.kind === 'exhibit') this._drawExhibit(ctx, it.ref);
      else if (it.kind === 'exhibitEmpty') this._drawExhibitEmpty(ctx, it.ref);
      else if (it.kind === 'campProp') this._drawCampProp(ctx, it.ref);
    }
    // 차
    this._drawCar(ctx, this.car);
    // v5.1.1: 전체 보기에서도 전시대 이름 배너는 맨 위에
    for (const b of (this._pendingBubbles || [])) this._drawExhibitBubble(ctx, b.x, b.y, b.text, b.tint);
    // v4.1: 디버그 모드일 때만 충돌 형태·상호작용 반경 표시 (일반 플레이 완전 숨김)
    if (this.debug) this._drawDebugOverlay(ctx, null, null, null, null, true);
    ctx.restore();
  }

  // ---------- v4.1 디버그 오버레이 (충돌 정밀 형태 · 상호작용 반경 · 도로 통행 공간) ----------
  _drawDebugOverlay(ctx, vx0, vx1, vz0, vz1, isOverview = false) {
    this.debugDrawCount++;
    const vis = (x, z, m = 0) => isOverview || (x > vx0 - m && x < vx1 + m && z > vz0 - m && z < vz1 + m);
    ctx.save();
    // 1) 도로 통행 공간(차 지름 76px) — 초록 반투명 띠 + 중심선
    for (const road of ROADS) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      tracePolyline(ctx, road.pts, road.closed);
      ctx.strokeStyle = 'rgba(40, 220, 120, 0.20)';
      ctx.lineWidth = CAR.radius * 2;
      ctx.stroke();
      ctx.strokeStyle = road.kind === 'asphalt' ? 'rgba(60, 80, 255, 0.9)' : 'rgba(160, 90, 20, 0.9)';
      ctx.lineWidth = 3.5; ctx.setLineDash([18, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (isOverview) {
        const mid = road.pts[Math.floor(road.pts.length / 2)];
        ctx.font = '900 22px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = road.kind === 'asphalt' ? '#eef1ff' : '#fff3d6';
        ctx.strokeStyle = 'rgba(30,30,30,0.85)'; ctx.lineWidth = 5;
        const label = `${road.label} ${road.width}px`;
        ctx.strokeText(label, mid[0], mid[1] - 10);
        ctx.fillText(label, mid[0], mid[1] - 10);
      }
    }
    // 2) 충돌 형태(빨간 반투명 — 정밀 형태 그대로)
    for (const s of this.obstacles) {
      if (s.type === 'circle') {
        if (!vis(s.x, s.z, 80)) continue;
        ctx.strokeStyle = 'rgba(255,50,50,0.95)'; ctx.lineWidth = isOverview ? 4 : 3;
        ctx.fillStyle = 'rgba(255,50,50,0.20)';
        ctx.beginPath(); ctx.arc(s.x, s.z, s.r, 0, TAU); ctx.fill(); ctx.stroke();
        // 차 반지름까지 업은 접촉 반경은 얇은 점선으로
        if (isOverview) {
          ctx.strokeStyle = 'rgba(255,120,120,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.arc(s.x, s.z, s.r + CAR.radius, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
      } else if (s.type === 'rect') {
        if (!vis(s.x, s.z, 300)) continue;
        ctx.strokeStyle = 'rgba(255,90,20,0.97)'; ctx.lineWidth = isOverview ? 5 : 3.2;
        ctx.fillStyle = 'rgba(255,120,30,0.22)';
        roundRectPath(ctx, s.x - s.hw, s.z - s.hh, s.hw * 2, s.hh * 2, s.corner);
        ctx.fill(); ctx.stroke();
      } else if (s.type === 'capsule') {
        if (!vis((s.ax + s.bx) / 2, (s.az + s.bz) / 2, 120)) continue;
        ctx.strokeStyle = 'rgba(255,200,0,0.98)'; ctx.lineWidth = 3;
        ctx.fillStyle = 'rgba(255,220,40,0.25)';
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.ax, s.az); ctx.lineTo(s.bx, s.bz);
        ctx.lineWidth = s.r * 2; ctx.strokeStyle = 'rgba(255,200,0,0.35)'; ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(200,140,0,0.98)'; ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }
    // 3) 공룡 상호작용 반경 (장애물과 별도 — 초록 점선)
    for (const d of this.dinos) {
      if (!vis(d.x, d.z, 260)) continue;
      ctx.strokeStyle = 'rgba(30,170,70,0.95)'; ctx.lineWidth = 3.2; ctx.setLineDash([12, 9]);
      ctx.beginPath(); ctx.arc(d.x, d.z, d.def.greetRadius, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,150,220,0.7)'; ctx.setLineDash([4, 7]); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(d.x, d.z, d.def.hornRadius, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      if (isOverview) {
        ctx.font = '900 20px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#0e4f2a'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.strokeText(d.def.name, d.x, d.z - d.def.h - 8);
        ctx.fillText(d.def.name, d.x, d.z - d.def.h - 8);
      }
    }
    // 4) 건물 상호작용 구역 (보라 점선)
    for (const b of BUILDINGS) {
      const it = b.interact;
      if (!vis(it.x, it.z, 200)) continue;
      ctx.strokeStyle = 'rgba(180, 80, 255, 0.95)'; ctx.lineWidth = 3.2; ctx.setLineDash([10, 8]);
      ctx.fillStyle = 'rgba(180, 80, 255, 0.10)';
      ctx.beginPath(); ctx.arc(it.x, it.z, it.r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      if (isOverview) {
        ctx.font = '900 20px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#4b1a80'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.strokeText('상호작용', it.x, it.z + it.r + 22); ctx.fillText('상호작용', it.x, it.z + it.r + 22);
      }
    }
    // 5) 별 · 알 반경
    for (const s of STARS) {
      if (!vis(s.x, s.z, 80)) continue;
      ctx.strokeStyle = s.collected ? 'rgba(140,140,140,0.7)' : 'rgba(40,120,255,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.z, STAR_RADIUS, 0, TAU); ctx.stroke();
      if (isOverview) {
        ctx.fillStyle = '#123'; ctx.font = '900 22px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(String(s.id), s.x, s.z - 56);
      }
    }
    for (const e of this.eggs) {
      if (e.hatched || !vis(e.x, e.z, 80)) continue;
      ctx.strokeStyle = 'rgba(255, 110, 190, 0.95)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(e.x, e.z, EGG_RADIUS, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    // 6) 범례 (전체 보기일 때만)
    if (isOverview) {
      ctx.font = '900 26px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
      const legend = '빨강 원 = 나무 줄기·바위  ·  주황 둥근사각 = 건물·동굴  ·  노랑 캡슐 = 울타리  ·  초록 점선 = 공룡 인사  ·  보라 = 건물 상호작용  ·  초록 띠 = 차 통행 공간(76px)';
      const lw = ctx.measureText(legend).width + 60;
      roundRectPath(ctx, WORLD.w / 2 - lw / 2, 236, lw, 54, 27);
      ctx.fillStyle = 'rgba(40,30,20,0.82)'; ctx.fill();
      ctx.fillStyle = '#fff6e0'; ctx.fillText(legend, WORLD.w / 2, 268);
      if (this.buildingZone) {
        const b = BUILDINGS.find((q) => q.id === this.buildingZone);
        if (b) ctx.fillText(`${b.name} 반응 구역 안!`, WORLD.w / 2, 322);
      }
    }
    ctx.restore();
  }

  // ---------- 별 10개 축하 보상 연출 (화면 좌표 폭죽 + 별비) ----------
  _drawCelebration(ctx, w, h) {
    if (!this.celebrateParticles.length) return;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const p of this.celebrateParticles) {
      const k = p.life / p.maxLife;
      const a = k < 0.1 ? k / 0.1 : (1 - k);
      ctx.globalAlpha = Math.max(0, a);
      if (p.type === 'fw') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * 0.4), 0, TAU); ctx.fill();
        ctx.globalAlpha = Math.max(0, a * 0.35);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 2.4, 0, TAU); ctx.fill();
      } else if (p.type === 'crown') {
        // v5.1: 황금 왕관 퍼레이드 — 화면에 내려오는 작은 왕관
        ctx.globalAlpha = Math.max(0, a);
        this._drawCrown(ctx, p.x, p.y, p.size, p.rot || 0, 1);
      } else {
        // 별비 (5각 별)
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        const s = p.size * 0.5;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 === 0 ? s : s * 0.46;
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // ---------- 원형 미니맵 (좌표 일치: worldToMap) — v4.1 탐험 기록 표시 ----------
  drawMinimap() {
    const mc = this.minimapCanvas;
    if (!mc) return;
    const mctx = mc.getContext('2d');
    const S = MAP.size, cx = MAP.cx, cy = MAP.cy, R = 74;
    mctx.clearRect(0, 0, S, S);
    mctx.save();
    mctx.beginPath(); mctx.arc(cx, cy, R, 0, TAU); mctx.clip();
    mctx.drawImage(this.minimapBase, 0, 0);
    // v4.1: 탐험한 구역 표시 — 방문한 구역은 밝은 초록 체크 점, 안 가본 구역은 흐린 점
    for (const zn of ZONES) {
      const p = worldToMap(zn.mx, zn.mz);
      const seen = this.visitedZones.has(zn.id);
      if (seen) {
        mctx.fillStyle = 'rgba(60, 230, 130, 0.88)';
        mctx.strokeStyle = 'rgba(255,255,255,0.95)'; mctx.lineWidth = 1.3;
        mctx.beginPath(); mctx.arc(p.px, p.py, 3.2, 0, TAU); mctx.fill(); mctx.stroke();
      } else {
        mctx.strokeStyle = 'rgba(255,255,255,0.42)'; mctx.lineWidth = 1.1;
        mctx.beginPath(); mctx.arc(p.px, p.py, 2.1, 0, TAU); mctx.stroke();
      }
    }
    // v4.1: 방문한 건물 아이콘 하이라이트 (금색 링 + 체크)
    for (const b of BUILDINGS) {
      const p = worldToMap(b.x, b.z + b.hit.dz);
      const seen = this.visitedBuildings.has(b.id);
      if (seen) {
        mctx.strokeStyle = '#ffe066'; mctx.lineWidth = 2.2;
        mctx.beginPath(); mctx.arc(p.px, p.py, 6.2, 0, TAU); mctx.stroke();
        mctx.fillStyle = '#ffe066'; mctx.strokeStyle = '#7a4a00'; mctx.lineWidth = 1;
        mctx.beginPath(); mctx.arc(p.px, p.py, 2.4, 0, TAU); mctx.fill(); mctx.stroke();
      } else {
        mctx.strokeStyle = 'rgba(255,255,255,0.35)'; mctx.lineWidth = 1.1; mctx.setLineDash([2, 2]);
        mctx.beginPath(); mctx.arc(p.px, p.py, 5.6, 0, TAU); mctx.stroke(); mctx.setLineDash([]);
      }
    }
    // 별
    for (const s of STARS) {
      if (s.collected) continue;
      const p = worldToMap(s.x, s.z);
      const tw = 2.6 + Math.sin(this.time * 5 + s.id) * 0.7;
      mctx.fillStyle = '#ffe14a'; mctx.strokeStyle = '#b26900'; mctx.lineWidth = 1.4;
      mctx.beginPath(); mctx.arc(p.px, p.py, tw + 1.6, 0, TAU); mctx.fill(); mctx.stroke();
    }
    // 숨은 공룡 알 (안 깬 알만 반짝)
    for (const e of this.eggs) {
      if (e.hatched) continue;
      const p = worldToMap(e.x, e.z);
      mctx.fillStyle = '#fff2d2'; mctx.strokeStyle = '#d18a3a'; mctx.lineWidth = 1.3;
      mctx.beginPath(); mctx.ellipse(p.px, p.py, 2.4, 3.1, 0, 0, TAU); mctx.fill(); mctx.stroke();
    }
    // 공룡 (만난 공룡은 흰 링으로 표시)
    for (const d of this.dinos) {
      const p = worldToMap(d.x, d.z);
      const met = this.greetedIds.includes(d.def.id);
      mctx.fillStyle = d.def.tint; mctx.strokeStyle = met ? '#ffffff' : 'rgba(255,255,255,0.55)'; mctx.lineWidth = met ? 2 : 1.2;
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
  getEggs() {
    return this.eggs.map((e) => ({ id: e.id, x: e.x, z: e.z, hatched: e.hatched, wobbleT: +e.wobbleT.toFixed(2), baby: e.baby, line: e.line, footprints: e.footprints.slice() }));
  }
  getZones() { return ZONES.map((z) => ({ ...z, visited: this.visitedZones.has(z.id) })); }
  getBuildingStates() { return BUILDINGS.map((b) => ({ id: b.id, name: b.name, interact: { ...b.interact }, visited: this.visitedBuildings.has(b.id), interactCount: this.interactCounts[b.id] || 0 })); }
  getObstacles() { return this.obstacles.map((o) => ({ ...o })); }
  getDinoStates() {
    return this.dinos.map((d) => ({
      id: d.def.id, name: d.def.name, mode: d.def.mode, x: +d.x.toFixed(1), z: +d.z.toFixed(1),
      state: d.state, greetT: +d.greetT.toFixed(2), greetCount: d.greetCount, greetReason: d.greetReason,
      greetCooldown: +d.greetCooldown.toFixed(2), angleIdx: d.angleIdx, flip: d.flip,
      greetRadius: d.def.greetRadius, lookRadius: d.def.lookRadius, hornRadius: d.def.hornRadius,
      greetStyle: d.def.greetStyle, shout: d.def.greetShout, bubbleDrawn: !!d.bubbleDrawn,
      pose: d.greetT > 0 ? greetPoseFor(d.def.greetStyle, d.greetElapsed) : null,
    }));
  }
  getState() {
    const c = this.car;
    const ratio = clamp(Math.abs(c.speed) / CAR.maxForward, 0, 1);
    const info = this.sound && this.sound.getInfo ? this.sound.getInfo() : {};
    return {
      frame: this.frame, time: +this.time.toFixed(2),
      x: +c.x.toFixed(2), z: +c.z.toFixed(2), heading: +c.heading.toFixed(3),
      speed: +c.speed.toFixed(2), yawRate: +c.yawRate.toFixed(3), yawTarget: +(c.yawTarget || 0).toFixed(3),
      jumpY: +c.jumpY.toFixed(1), onGround: c.onGround,
      carSprite: carSpriteFor((c.heading * 180) / Math.PI),
      input: { ...this.input },
      starsCollected: this.collected.size, collectedStars: Array.from(this.collected).sort((a, b) => a - b), totalStars: STAR_TOTAL,
      dinos: this.getDinoStates(),
      hornCount: this.hornCount, jumpCount: this.jumpCount, fanfareCount: this.fanfareCount, returns: this.returns, unstickCount: this.unstickCount, bumpCount: this.bumpCount || 0,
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
      // ---- v4.1 추가 상태 ----
      debug: this.debug, debugDrawCount: this.debugDrawCount,
      shadowDrawCount: this.shadowDrawCount || 0, bubbleDrawCount: this.bubbleDrawCount || 0, lastBubbleText: this.lastBubbleText || null,
      scale: { carHeight: SCALE.carHeight, dinoScale: SCALE.dinoScale, heights: Object.fromEntries(DINO_DEFS.map((d) => [d.id, d.h])) },
      surface: this.surface, onBridge: this.onBridge,
      tireTracks: this.tireTracks.length, tireTrackTotal: this.tireTrackTotal,
      splashCount: this.splashCount, rippleCount: this.ripples.length,
      fadedCanopies: this.fadedProps.slice(),
      buildingZone: this.buildingZone, interactCounts: { ...this.interactCounts },
      visitedZones: Array.from(this.visitedZones), visitedBuildings: Array.from(this.visitedBuildings),
      zoneTotal: ZONE_TOTAL,
      hatchedEggs: Array.from(this.hatchedEggs), eggsHatched: this.hatchedEggs.size, eggsTotal: EGGS.length, eggWobbles: this.eggWobbles,
      celebrating: +this.celebrating.toFixed(2), celebrateT: +this.celebrateT.toFixed(2), celebrateCount: this.celebrateCount,
      celebrated: this.celebrated, celebrateParticles: this.celebrateParticles.length, lastCelebrate: this.lastCelebrate,
      celebrateVoicePlayed: this.celebrateVoicePlayed,
      hornTone: this.hornTone,
      dinoStyles: this.dinos.map((d) => ({ id: d.def.id, style: d.def.greetStyle })),
      // ---- v5.0 미니게임 영구 반영 상태 ----
      minigames: {
        house: !!(this.mg && this.mg.built.house), bridge: !!(this.mg && this.mg.built.bridge),
        decor: this.mg ? this.mg.decor.map((d) => ({ ...d })) : [],
        items: (this.builtItems || []).map((b) => ({ kind: b.kind, decorKind: b.decorKind || null, x: b.x, z: b.z })),
        ground: (this.builtGround || []).length, drewBuilt: this.builtDrawCount || 0,
      },
      // ---- v5.1.0: 애니메이션 19/19 황금 왕관 · 색칠한 공룡 전시대 ----
      missionsDone: this.missionsDone, missionsTotal: MISSION_TOTAL,
      crown: this.crown, crownCelebrated: this.crownCelebrated, paradeActive: +this.paradeT.toFixed(2), paradeCount: this.paradeCount, lastParade: this.lastParade,
      exhibit: {
        count: this.exhibits.length, max: EXHIBIT_MAX, empty: this.exhibitEmpty, set: this.exhibitsSet, loaded: this.exhibitsLoaded,
        named: this.exhibits.map((e) => ({ id: e.dinoId, name: e.name, x: e.x, z: e.z, reactCount: e.reactCount })),
        reacts: this.exhibitReacts, nearReacts: this.exhibitNearCount, last: this.lastExhibit, drew: this.exhibitDrawCount || 0,
      },
      v51Sprites: V51_SPRITE_NAMES.filter((n) => !!this.images['v51_' + n]),
      // ---- v6.0 새 공룡섬 테스트 경로 ----
      v6: {
        route: '#/adventure-v6-island', map: 'natural-v6', camp: { x: CAMP.x, z: CAMP.z, r: CAMP.r },
        surfaceKind: this.surfaceKind || null, surfaceTransition: !!this.surfaceTransition, surfaceRoad: this.surfaceRoad || null,
        sprites: V6_SPRITE_NAMES.filter((n) => !!this.images[n]), spritesLoaded: this.v6SpritesLoaded || 0,
        zones: ZONES.map((z) => z.id), zoneTotal: ZONE_TOTAL, roadKinds: Array.from(new Set(ROADS.map((r) => r.kind))),
        // v6.2: 탭 이동 상태 (탭-투-무브)
        auto: {
          mode: this.autoMode, moving: !!this.autoPath,
          dest: this.autoDest ? { x: +this.autoDest.x.toFixed(1), z: +this.autoDest.z.toFixed(1) } : null,
          waypoints: this.autoPath ? this.autoPath.length - this.autoIdx : 0,
          ring: this.ring ? { x: +this.ring.x.toFixed(1), z: +this.ring.z.toFixed(1), snapped: !!this.ring.snapped } : null,
          taps: this.tapCount, arrives: this.arriveCount, stops: this.stopCount || 0, jumps: this.autoJumpCount,
        },
      },
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    try { this.canvas.removeEventListener('pointerdown', this._onCanvasDown); } catch (_) { /* noop */ }
    window.removeEventListener('keydown', this._keyDown);
    window.removeEventListener('keyup', this._keyUp);
    window.removeEventListener('resize', this._onResize);
    try { this._saveProgress(); } catch (_) { /* noop */ }
    try { this.sound.dispose(); } catch (_) { /* noop */ }
    try { if (this.voiceAudio) { this.voiceAudio.pause(); } } catch (_) { /* noop */ }
    try { if (this.celebrateAudio) { this.celebrateAudio.pause(); } } catch (_) { /* noop */ }
  }
}

// ============================================================
// 지형 페인트 v6 — 자연지형 중심 (시작 캠프 · 정글 · 초원 · 폭포 계곡 · 바위산 동굴 · 화석 발굴지 · 야자수 해변 · 알 둥지 · 구조 거점)
// ============================================================
function tracePolyline(ctx, pts, closed) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  if (closed) ctx.closePath();
}

function paintTerrain(ctx) {
  const W = WORLD.w, H = WORLD.h;
  const rnd = mulberry32(20261230);
  const TOP = WORLD.horizonZ - 8;
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, TOP, W, H - TOP); ctx.clip();

  // 1) 잔디 바탕
  let g = ctx.createLinearGradient(0, TOP, 0, H);
  g.addColorStop(0, '#8fd96f');
  g.addColorStop(0.45, '#86d168');
  g.addColorStop(1, '#79c65e');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP, W, H - TOP);
  for (let i = 0; i < 170; i++) {
    const x = rnd() * W, y = 250 + rnd() * (H - 250);
    const rx = 70 + rnd() * 190, ry = rx * (0.4 + rnd() * 0.3);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,200,0.07)' : 'rgba(50,130,50,0.07)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rnd() * 3, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40,110,40,0.16)';
  ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const x = rnd() * W, y = 260 + rnd() * (H - 270);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 8, y - 8 - rnd() * 8); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * W, y = 250 + rnd() * (H - 250);
    const light = rnd() < 0.52;
    ctx.fillStyle = light ? 'rgba(225,255,170,0.18)' : 'rgba(40,110,45,0.16)';
    const rr = 0.8 + rnd() * 1.9;
    ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.7, rnd() * 3, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,220,0.045)'; ctx.lineWidth = 10;
  for (let i = 0; i < 60; i++) {
    const y = 280 + rnd() * (H - 300), x = rnd() * W, len = 120 + rnd() * 320;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len / 2, y + (rnd() - 0.5) * 16, x + len, y + (rnd() - 0.5) * 8); ctx.stroke();
  }

  // 2) 바이옴 — 부드러운 방사 그라데이션으로 경계를 자연스럽게 블렌딩
  // 2-a) 서쪽 울창한 정글 (짙은 초록)
  {
    const jg = ctx.createRadialGradient(360, 900, 80, 360, 900, 560);
    jg.addColorStop(0, 'rgba(24,96,42,0.55)');
    jg.addColorStop(0.62, 'rgba(30,110,50,0.34)');
    jg.addColorStop(1, 'rgba(30,110,50,0)');
    ctx.fillStyle = jg;
    ctx.save(); ctx.translate(360, 900); ctx.scale(1, 0.72); ctx.translate(-360, -900);
    ctx.beginPath(); ctx.arc(360, 900, 560, 0, TAU); ctx.fill(); ctx.restore();
    // 큰 잎사귀 무늬
    for (let i = 0; i < 130; i++) {
      const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 470;
      const x = 360 + Math.cos(a) * rr * 1.15, z = 900 + Math.sin(a) * rr * 0.72;
      if (x > 860 || z < 560 || z > 1260) continue;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(20,80,36,0.30)' : 'rgba(120,200,90,0.18)';
      ctx.save(); ctx.translate(x, z); ctx.rotate(rnd() * TAU);
      ctx.beginPath(); ctx.ellipse(0, 0, 20 + rnd() * 16, 7 + rnd() * 5, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
  // 2-b) 남쪽 넓은 초원 (밝은 연초록 + 들꽃)
  {
    const mg = ctx.createRadialGradient(1230, 1320, 60, 1230, 1320, 520);
    mg.addColorStop(0, 'rgba(226,240,132,0.46)');
    mg.addColorStop(0.65, 'rgba(204,232,120,0.26)');
    mg.addColorStop(1, 'rgba(204,232,120,0)');
    ctx.fillStyle = mg;
    ctx.save(); ctx.translate(1230, 1320); ctx.scale(1.12, 0.72); ctx.translate(-1230, -1320);
    ctx.beginPath(); ctx.arc(1230, 1320, 520, 0, TAU); ctx.fill(); ctx.restore();
    for (let i = 0; i < 240; i++) {
      const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 480;
      const x = 1230 + Math.cos(a) * rr * 1.12, z = 1320 + Math.sin(a) * rr * 0.72;
      if (x < 900 || x > 1640 || z < 1060 || z > 1560) continue;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(90,160,70,0.30)' : 'rgba(160,210,100,0.36)';
      ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.moveTo(x + k * 3, z); ctx.lineTo(x + k * 3 + (rnd() - 0.5) * 6, z - 10 - rnd() * 8); ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    const flCols = ['#fff6f8', '#ffe066', '#ffb3d1', '#fff', '#c9f0ff'];
    for (let i = 0; i < 150; i++) {
      const x = 930 + rnd() * 700, z = 1070 + rnd() * 480;
      if (Math.hypot(x - CAMP.x, z - CAMP.z) < 170) continue;
      ctx.fillStyle = flCols[i % flCols.length];
      ctx.globalAlpha = 0.85;
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6, 1.9, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.arc(x, z, 1.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // 2-c) 북쪽 바위산 (회갈색 암반 + 갈라진 결)
  {
    const rg = ctx.createRadialGradient(1215, 410, 60, 1215, 410, 380);
    rg.addColorStop(0, 'rgba(146,140,126,0.78)');
    rg.addColorStop(0.68, 'rgba(150,146,132,0.48)');
    rg.addColorStop(1, 'rgba(150,146,132,0)');
    ctx.fillStyle = rg;
    ctx.save(); ctx.translate(1215, 410); ctx.scale(1.25, 0.52); ctx.translate(-1215, -410);
    ctx.beginPath(); ctx.arc(1215, 410, 380, 0, TAU); ctx.fill(); ctx.restore();
    // 둥근 암반 덩어리
    for (let i = 0; i < 46; i++) {
      const x = 950 + rnd() * 560, z = 320 + rnd() * 230;
      const rx = 26 + rnd() * 48, rz = rx * (0.42 + rnd() * 0.2);
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,116,106,0.32)' : 'rgba(182,176,160,0.34)';
      ctx.beginPath(); ctx.ellipse(x, z, rx, rz, (rnd() - 0.5) * 0.6, 0, TAU); ctx.fill();
      if (rnd() < 0.5) { ctx.strokeStyle = 'rgba(84,80,72,0.28)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - rx * 0.7, z + rz * 0.3); ctx.lineTo(x, z - rz * 0.35); ctx.lineTo(x + rx * 0.7, z + rz * 0.25); ctx.stroke(); }
    }
  }
  // 2-d) 북동 화석 발굴지 (모래흙 구덩이 + 뼈 조각 점)
  {
    const fg = ctx.createRadialGradient(1850, 480, 40, 1850, 480, 300);
    fg.addColorStop(0, 'rgba(230,208,162,0.9)');
    fg.addColorStop(0.7, 'rgba(222,198,150,0.55)');
    fg.addColorStop(1, 'rgba(222,198,150,0)');
    ctx.fillStyle = fg;
    ctx.save(); ctx.translate(1850, 480); ctx.scale(1.05, 0.66); ctx.translate(-1850, -480);
    ctx.beginPath(); ctx.arc(1850, 480, 300, 0, TAU); ctx.fill(); ctx.restore();
    // 발굴 구덩이 3곳
    for (const [px, pz, rr] of [[1880, 400, 46], [1970, 500, 38], [1770, 420, 32], [1640, 400, 28]]) {
      ctx.fillStyle = 'rgba(190,158,108,0.55)';
      ctx.beginPath(); ctx.ellipse(px, pz, rr, rr * 0.55, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,220,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
      ctx.beginPath(); ctx.ellipse(px, pz, rr + 4, rr * 0.55 + 3, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    // 화석 뼈 조각 점
    for (let i = 0; i < 40; i++) {
      const x = 1650 + rnd() * 340, z = 340 + rnd() * 280;
      ctx.fillStyle = 'rgba(255,248,225,0.8)';
      ctx.save(); ctx.translate(x, z); ctx.rotate(rnd() * 3);
      ctx.fillRect(-5, -1.6, 10 + rnd() * 6, 3.2);
      ctx.restore();
    }
  }
  // 2-e) 북서 폭포 계곡 (이끼 계곡 + 물안개)
  {
    const wg = ctx.createRadialGradient(540, 430, 40, 540, 430, 280);
    wg.addColorStop(0, 'rgba(120,200,170,0.34)');
    wg.addColorStop(0.6, 'rgba(90,170,120,0.18)');
    wg.addColorStop(1, 'rgba(90,170,120,0)');
    ctx.fillStyle = wg;
    ctx.save(); ctx.translate(540, 430); ctx.scale(1.05, 0.85); ctx.translate(-540, -430);
    ctx.beginPath(); ctx.arc(540, 430, 280, 0, TAU); ctx.fill(); ctx.restore();
    // 계곡 바위
    for (let i = 0; i < 14; i++) {
      const x = 340 + rnd() * 420, z = 300 + rnd() * 300;
      if (Math.abs(x - 538) < 54) continue;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(126,124,116,0.34)' : 'rgba(170,168,156,0.32)';
      ctx.beginPath(); ctx.ellipse(x, z, 16 + rnd() * 20, 9 + rnd() * 9, 0, 0, TAU); ctx.fill();
    }
  }

  // 3) 북쪽 원경 능선 띠 (z 222..300)
  g = ctx.createLinearGradient(0, TOP, 0, 320);
  g.addColorStop(0, '#3f7f52');
  g.addColorStop(0.45, '#55995a');
  g.addColorStop(1, '#79c361');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP, W, 300 - TOP);
  for (let x = -40; x < W + 80; x += 96) {
    const r = 48 + 26 * Math.sin(x * 0.011) + 12 * Math.cos(x * 0.027);
    ctx.fillStyle = '#7cc75f';
    ctx.beginPath(); ctx.arc(x, 292, r, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = 240 + rnd() * 44;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,240,0.09)' : 'rgba(30,70,50,0.14)';
    ctx.beginPath(); ctx.ellipse(x, y, 24 + rnd() * 46, 10 + rnd() * 16, 0, 0, TAU); ctx.fill();
  }

  // 4) 에메랄드 바다 (동쪽)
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
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
  for (let i = 0; i < 42; i++) {
    const z = rnd() * H; const x = shoreX(z) + 30 + rnd() * 160; const len = 26 + rnd() * 40;
    ctx.beginPath(); ctx.moveTo(x, z); ctx.quadraticCurveTo(x + len / 2, z - 6, x + len, z); ctx.stroke();
  }

  // 5) 모래사장 (해안선 안쪽 165px)
  g = ctx.createLinearGradient(2020, 0, 2320, 0);
  g.addColorStop(0, '#f4e0a6');
  g.addColorStop(0.8, '#f9e9b8');
  g.addColorStop(1, '#e9d296');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let z = 0; z <= H; z += 20) { const x = shoreX(z) - 165; if (z === 0) ctx.moveTo(x, z); else ctx.lineTo(x, z); }
  for (let z = H; z >= 0; z -= 20) ctx.lineTo(shoreX(z) + 8, z);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(210,180,120,0.55)'; ctx.lineWidth = 22;
  ctx.beginPath(); for (let z = 0; z <= H; z += 20) { const x = shoreX(z) - 6; if (z === 0) ctx.moveTo(x, z); else ctx.lineTo(x, z); } ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 9;
  ctx.beginPath(); for (let z = 0; z <= H; z += 20) { const x = shoreX(z) + 2; if (z === 0) ctx.moveTo(x, z); else ctx.lineTo(x, z); } ctx.stroke();
  for (let i = 0; i < 240; i++) {
    const z = rnd() * H; const x = shoreX(z) - 160 + rnd() * 150;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(170,130,70,0.25)';
    ctx.beginPath(); ctx.arc(x, z, 1.6 + rnd() * 1.6, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 1800; i++) {
    const z = 230 + rnd() * (H - 230); const x = shoreX(z) - 165 + rnd() * 175;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(160,120,60,0.20)';
    const rr = 0.7 + rnd() * 1.5;
    ctx.beginPath(); ctx.ellipse(x, z, rr * 1.4, rr, rnd() * 3, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,150,90,0.20)'; ctx.lineWidth = 3;
  for (let i = 0; i < 46; i++) {
    const z = 240 + rnd() * (H - 260), x = shoreX(z) - 150 + rnd() * 80, len = 30 + rnd() * 60;
    ctx.beginPath(); ctx.moveTo(x, z); ctx.quadraticCurveTo(x + len / 2, z - 8, x + len, z); ctx.stroke();
  }
  // 5-b) 남동 해변 알 둥지 — 모래 위 둥지 링 + 작은 알들 (장식, 충돌 없음)
  {
    const nx = 2040, nz = 1508;
    ctx.fillStyle = 'rgba(196,158,96,0.55)';
    ctx.beginPath(); ctx.ellipse(nx, nz, 62, 34, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b8894a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      ctx.beginPath(); ctx.moveTo(nx + Math.cos(a) * 44, nz + Math.sin(a) * 22);
      ctx.lineTo(nx + Math.cos(a + 0.25) * 66, nz + Math.sin(a + 0.25) * 34); ctx.stroke();
    }
    for (const [dx, dz, rr] of [[-20, 0, 15], [8, -6, 16], [26, 6, 13], [-2, 10, 14]]) {
      ctx.fillStyle = '#fff7e6'; ctx.beginPath(); ctx.ellipse(nx + dx, nz + dz, rr, rr * 1.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(190,220,200,0.55)'; ctx.beginPath(); ctx.arc(nx + dx + 4, nz + dz - 4, rr * 0.35, 0, TAU); ctx.fill();
    }
    ctx.lineCap = 'butt';
  }

  // 6) 강 (북서 폭포 → 계곡 나무다리 → 서쪽 숲)
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePolyline(ctx, RIVER.pts, false);
  ctx.strokeStyle = '#3b9aa6'; ctx.lineWidth = RIVER.half * 2 + 12; ctx.stroke();
  const rg2 = ctx.createLinearGradient(0, 140, 0, 700);
  rg2.addColorStop(0, '#7be6e2'); rg2.addColorStop(0.5, '#55cfd3'); rg2.addColorStop(1, '#48bfc9');
  ctx.strokeStyle = rg2; ctx.lineWidth = RIVER.half * 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 8; ctx.setLineDash([30, 44]); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  // 폭포 물안개 (하얀 반투명 구름)
  {
    const fx = RIVER.waterfall.x, fz = RIVER.waterfall.z;
    const mg = ctx.createRadialGradient(fx, fz + 40, 10, fx, fz + 40, 120);
    mg.addColorStop(0, 'rgba(255,255,255,0.5)'); mg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(fx, fz + 40, 120, 70, 0, 0, TAU); ctx.fill();
  }

  // 7) 도로 — v6.2 2패스 렌더링: 먼저 모든 도로의 바깥 테두리(Pass 1) → 다음에 모든 도로의 안쪽 면·재질·전환 페이드(Pass 2)
  //    교차부에서 한 도로의 어두운 테두리가 다른 도로의 면을 가로지으며 겹쳐 보이던 문제를 없앰
  for (const road of ROADS) paintRoadBorder(ctx, road);
  for (const road of ROADS) paintRoad(ctx, road);

  // 8) 시작 캠프 지면 (다져진 흙 + 모닥불 자리)
  paintCamp(ctx);

  ctx.restore();

  // 9) 북쪽 능선 실루엣 (v4.1과 같은 방식, 폭포 계곡 입구는 비움)
  for (let x = -70; x < W + 90; x += 104) {
    if (Math.abs(x - 540) < 115) continue;
    const r = 44 + 20 * Math.sin(x * 0.012 + 0.6) + 9 * Math.cos(x * 0.031);
    ctx.fillStyle = '#4d8f58';
    ctx.beginPath(); ctx.arc(x, 258, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6cb662';
    ctx.beginPath(); ctx.arc(x + 18, 268, r * 0.72, 0, TAU); ctx.fill();
  }
}

// v6.3: '#rrggbb' + 알파 → rgba()
function hexToRgba(hex, a) {
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${a})`;
}

// 도로 한 곳의 끝(또는 시작) 전환 구간을 재질 색 페이드 + 자갈/모래 알갱이 + 풀 포기로 블렌딩
// v6.1: 다른 도로와 이어지는 끝(join)은 상대 재질색으로만 부드럽게 페이드(잔디 포기 없음),
//       같은 재질 이음은 페이드 없음, 막다른 끝(보상형 샛길)만 잔디로 돌아가는 페이드를 그립니다.
function paintRoadTransition(ctx, road, fromStart) {
  const T = road.transition || 0;
  if (!T) return;
  const join = road.joins ? road.joins[fromStart ? 0 : 1] : null;
  if (join && join.sameKind) return;           // 같은 재질끼리 이어지는 이음매 — 그대로 연결
  const pts = road.pts, n = pts.length, half = road.width / 2;
  const rnd = mulberry32((road.id + (fromStart ? ':s' : ':e')).split('').reduce((a, c) => (a * 33 + c.charCodeAt(0)) | 0, 11) >>> 0);
  const seq = [];
  for (let i = 0; i < n; i++) seq.push(fromStart ? i : n - 1 - i);
  const blend = join ? (join.tint || '#d1a066') : (road.kind === 'sandroad' ? '#f3e0a8' : road.kind === 'dirt' ? '#cf9f63' : road.kind === 'gravel' ? '#d0b98e' : '#cfa469');
  // v6.3: 동그란 점(원) 겹침 대신 도로 폭 전체를 덮는 '재질 그라데이션 리본' —
  //   이음매(join) 끝은 상대 재질색이 진하고 안쪽(T px)으로 갈수록 투명해져 교차부 경계가 자연스럽다.
  {
    const ribbon = [{ x: pts[seq[0]][0], z: pts[seq[0]][1] }];
    let accR = 0;
    for (let j = 1; j < seq.length; j++) {
      const p = pts[seq[j]], q = pts[seq[j - 1]];
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (accR + d >= T) {
        const t = d > 0 ? Math.max(0, T - accR) / d : 0;
        ribbon.push({ x: q[0] + (p[0] - q[0]) * t, z: q[1] + (p[1] - q[1]) * t });
        break;
      }
      accR += d;
      ribbon.push({ x: p[0], z: p[1] });
    }
    if (ribbon.length >= 2) {
      const A = ribbon[0], B2 = ribbon[ribbon.length - 1];
      const g = ctx.createLinearGradient(A.x, A.z, B2.x, B2.z);
      const a0 = join ? 0.95 : 0.9;
      g.addColorStop(0, hexToRgba(blend, a0));
      g.addColorStop(0.4, hexToRgba(blend, a0 * 0.56));
      g.addColorStop(0.75, hexToRgba(blend, a0 * 0.2));
      g.addColorStop(1, hexToRgba(blend, 0));
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
      ctx.strokeStyle = g; ctx.lineWidth = road.width;
      ctx.beginPath();
      ctx.moveTo(ribbon[0].x, ribbon[0].z);
      for (let i = 1; i < ribbon.length; i++) ctx.lineTo(ribbon[i].x, ribbon[i].z);
      ctx.stroke();
      ctx.restore();
    }
  }
  let acc = 0;
  ctx.save();
  for (let j = 0; j < seq.length; j++) {
    const p = pts[seq[j]];
    if (j > 0) { const q = pts[seq[j - 1]]; acc += Math.hypot(p[0] - q[0], p[1] - q[1]); }
    if (acc >= T) break;
    const k = 1 - acc / T;             // 1 = 도로 끝, 0 = 안쪽(전환 구간 끝)
    const a = Math.pow(k, 1.3);
    const pa = pts[Math.max(0, seq[j] - 1)], pb = pts[Math.min(n - 1, seq[j] + 1)];
    const tx = pb[0] - pa[0], tz = pb[1] - pa[1], tl = Math.hypot(tx, tz) || 1;
    const nx = -tz / tl, nz = tx / tl;
    // 2) 알갱이 (자갈·모래 점)
    const dots = road.kind === 'sandroad' ? 4 : 6;
    for (let q = 0; q < dots; q++) {
      const off = (rnd() - 0.5) * 2 * (half - 6);
      const along = (rnd() - 0.5) * 16;
      const x = p[0] + nx * off + (tx / tl) * along, z = p[1] + nz * off + (tz / tl) * along;
      ctx.globalAlpha = 0.6 * a;
      if (road.kind === 'sandroad') ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.75)' : 'rgba(170,130,70,0.55)';
      else if (road.kind === 'dirt') ctx.fillStyle = rnd() < 0.5 ? 'rgba(245,240,225,0.8)' : 'rgba(110,95,70,0.6)';
      else ctx.fillStyle = rnd() < 0.5 ? 'rgba(245,240,225,0.85)' : 'rgba(105,92,72,0.65)';
      ctx.beginPath(); ctx.arc(x, z, 1.4 + rnd() * 2.6, 0, TAU); ctx.fill();
    }
    // 3) 풀 포기 (가장자리에서 안쪽으로 자라 들어옴 — 끝으로 갈수록 촘촘) · 다른 도로와 이어지는 끝은 생략
    if (join) continue;
    for (const side of [-1, 1]) {
      if (rnd() < 0.22 + 0.62 * k) {
        const cnt = 1 + Math.floor(rnd() * 2.2);
        for (let b = 0; b < cnt; b++) {
          const off = side * (half - 8 + rnd() * 18);
          const along = (rnd() - 0.5) * 14;
          const x = p[0] + nx * off + (tx / tl) * along, z = p[1] + nz * off + (tz / tl) * along;
          ctx.globalAlpha = 0.82 * a;
          ctx.strokeStyle = rnd() < 0.5 ? '#4f9f3f' : '#77c95f';
          ctx.lineWidth = 2.8; ctx.lineCap = 'round';
          for (let bl = 0; bl < 3; bl++) {
            const ang = -Math.PI / 2 + (rnd() - 0.5) * 1.0;
            const len = 7 + rnd() * 6;
            ctx.beginPath(); ctx.moveTo(x, z); ctx.lineTo(x + Math.cos(ang) * len + side * 2, z + Math.sin(ang) * len); ctx.stroke();
          }
        }
      }
    }
  }
  ctx.restore();
}

// v6.2: 도로 바깥 테두리(Pass 1) — 종류별 제일 바깥 어두운 선만 먼저 그립니다
const ROAD_BORDER = { asphalt: ['#4f545e', 18], gravel: ['#8a7d66', 14], sandroad: ['#cbab6c', 14], dirt: ['#8f6234', 14], boardwalk: ['#7c5226', 14] };
function paintRoadBorder(ctx, road) {
  const spec = ROAD_BORDER[road.kind] || ROAD_BORDER.dirt;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePolyline(ctx, road.pts, road.closed);
  ctx.strokeStyle = spec[0]; ctx.lineWidth = road.width + spec[1]; ctx.stroke();
  ctx.restore();
}

function paintRoad(ctx, road) {
  const half = road.width / 2;
  const rnd = mulberry32((road.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) | 0) >>> 0);
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePolyline(ctx, road.pts, road.closed);
  if (road.kind === 'asphalt') {
    ctx.strokeStyle = '#8a8f9a'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 4;
    for (const off of [-(half - 9), half - 9]) {
      ctx.beginPath();
      road.pts.forEach((p, i) => {
        const a = road.pts[Math.max(0, i - 1)], b = road.pts[Math.min(road.pts.length - 1, i + 1)];
        const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl, nz = tx / tl;
        const px = p[0] + nx * off, pz = p[1] + nz * off;
        if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
      });
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    tracePolyline(ctx, road.pts, road.closed);
    ctx.strokeStyle = 'rgba(255,248,220,0.92)'; ctx.lineWidth = 5.5; ctx.setLineDash([34, 34]); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < road.pts.length; i += 1) {
      const p = road.pts[i];
      const a = road.pts[(i - 1 + road.pts.length) % road.pts.length], b = road.pts[(i + 1) % road.pts.length];
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      for (let k = 0; k < 2; k++) {
        const off = (rnd() - 0.5) * 2 * (half - 12);
        const along = (rnd() - 0.5) * 12;
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(30,34,42,0.16)';
        const rr = 1.0 + rnd() * 1.8;
        ctx.beginPath(); ctx.arc(p[0] + nx * off + tx / tl * along, p[1] + nz * off + tz / tl * along, rr, 0, TAU); ctx.fill();
      }
    }
  } else if (road.kind === 'gravel') {
    // v6: 자갈길 — 따뜻한 회갈색 자갈 본체 + 굵은 자갈돌 + 바퀴 자국
    ctx.strokeStyle = '#c2b69f'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(236,228,208,0.5)'; ctx.lineWidth = road.width - 30; ctx.stroke();
    ctx.strokeStyle = 'rgba(105,92,70,0.24)'; ctx.lineWidth = 6;
    for (const off of [-half * 0.42, half * 0.42]) {
      ctx.beginPath();
      road.pts.forEach((p, i) => {
        const a = road.pts[Math.max(0, i - 1)], b = road.pts[Math.min(road.pts.length - 1, i + 1)];
        const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl, nz = tx / tl;
        const px = p[0] + nx * off, pz = p[1] + nz * off;
        if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
      });
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    for (let i = 0; i < road.pts.length; i += 1) {
      const p = road.pts[i];
      const a = road.pts[(i - 1 + road.pts.length) % road.pts.length], b = road.pts[(i + 1) % road.pts.length];
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      for (let k = 0; k < 5; k++) {
        const off = (rnd() - 0.5) * 2 * (half - 6);
        const along = (rnd() - 0.5) * 13;
        const x = p[0] + nx * off + (tx / tl) * along, z = p[1] + nz * off + (tz / tl) * along;
        const pick = rnd();
        ctx.fillStyle = pick < 0.34 ? 'rgba(110,100,84,0.62)' : pick < 0.68 ? 'rgba(236,228,210,0.75)' : 'rgba(176,150,110,0.6)';
        const rr = 1.8 + rnd() * 3.4;
        ctx.beginPath(); ctx.ellipse(x, z, rr * 1.25, rr, rnd() * 3, 0, TAU); ctx.fill();
      }
    }
  } else if (road.kind === 'sandroad') {
    // v6: 모래길 — 해변 모래빛 본체 + 잔물결 + 모래 알갱이
    ctx.strokeStyle = '#efd9a2'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,214,0.55)'; ctx.lineWidth = road.width - 28; ctx.stroke();
    ctx.strokeStyle = 'rgba(186,148,88,0.24)'; ctx.lineWidth = 6;
    for (const off of [-half * 0.42, half * 0.42]) {
      ctx.beginPath();
      road.pts.forEach((p, i) => {
        const a = road.pts[Math.max(0, i - 1)], b = road.pts[Math.min(road.pts.length - 1, i + 1)];
        const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl, nz = tx / tl;
        const px = p[0] + nx * off, pz = p[1] + nz * off;
        if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
      });
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    tracePolyline(ctx, road.pts, road.closed);
    ctx.strokeStyle = 'rgba(190,150,90,0.28)'; ctx.lineWidth = 3.5; ctx.setLineDash([20, 26]); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < road.pts.length; i += 1) {
      const p = road.pts[i];
      const a = road.pts[(i - 1 + road.pts.length) % road.pts.length], b = road.pts[(i + 1) % road.pts.length];
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      for (let k = 0; k < 3; k++) {
        const off = (rnd() - 0.5) * 2 * (half - 8);
        const along = (rnd() - 0.5) * 12;
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.42)' : 'rgba(170,130,70,0.3)';
        ctx.beginPath(); ctx.arc(p[0] + nx * off + (tx / tl) * along, p[1] + nz * off + (tz / tl) * along, 1.3 + rnd() * 1.6, 0, TAU); ctx.fill();
      }
    }
  } else if (road.kind === 'dirt') {
    ctx.strokeStyle = '#d1a066'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,196,0.42)'; ctx.lineWidth = road.width - 30; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,78,36,0.30)'; ctx.lineWidth = 7;
    for (const off of [-half * 0.42, half * 0.42]) {
      ctx.beginPath();
      road.pts.forEach((p, i) => {
        const a = road.pts[Math.max(0, i - 1)], b = road.pts[Math.min(road.pts.length - 1, i + 1)];
        const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl, nz = tx / tl;
        const px = p[0] + nx * off, pz = p[1] + nz * off;
        if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
      });
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    tracePolyline(ctx, road.pts, road.closed);
    ctx.strokeStyle = 'rgba(120,80,40,0.26)'; ctx.lineWidth = 4; ctx.setLineDash([16, 30]); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < road.pts.length; i += 1) {
      const p = road.pts[i];
      const a = road.pts[(i - 1 + road.pts.length) % road.pts.length], b = road.pts[(i + 1) % road.pts.length];
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      for (let k = 0; k < 4; k++) {
        const edge = rnd() < 0.4 ? (rnd() < 0.5 ? -1 : 1) * (half - 5 - rnd() * 8) : (rnd() - 0.5) * 2 * (half - 8);
        const along = (rnd() - 0.5) * 12;
        const x = p[0] + nx * edge + (tx / tl) * along, z = p[1] + nz * edge + (tz / tl) * along;
        if (rnd() < 0.62) {
          ctx.fillStyle = rnd() < 0.5 ? 'rgba(150,105,58,0.55)' : 'rgba(240,220,180,0.5)';
          const rr = 1.4 + rnd() * 2.6;
          ctx.beginPath(); ctx.ellipse(x, z, rr * 1.25, rr, rnd() * 3, 0, TAU); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,245,210,0.45)';
          ctx.beginPath(); ctx.arc(x, z, 1.0 + rnd() * 1.4, 0, TAU); ctx.fill();
        }
      }
    }
  } else {
    // boardwalk (v4 호환)
    ctx.strokeStyle = '#d8a66a'; ctx.lineWidth = road.width; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,200,0.3)'; ctx.lineWidth = road.width - 22; ctx.stroke();
  }
  ctx.restore();
  // 전환 구간 (양 끝): 겹쳐 그리기 + 자갈/모래 알갱이 + 풀 포기 블렌딩 (v6.1: 이음매·같은 재질 끝은 생략)
  if (!road.closed && road.transition) {
    if (road.transStart !== false) paintRoadTransition(ctx, road, true);
    if (road.transEnd !== false) paintRoadTransition(ctx, road, false);
  }
}

// 시작 캠프 지면 — 다져진 흙 둥근 마당 + 모닥불 자리 + 통나무 의자
function paintCamp(ctx) {
  const cx = CAMP.x, cz = CAMP.z, r = CAMP.r;
  ctx.save();
  ctx.fillStyle = '#b8925c';
  ctx.beginPath(); ctx.arc(cx, cz, r + 12, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(cx - 40, cz - 46, 16, cx, cz, r);
  g.addColorStop(0, '#f0dcb0'); g.addColorStop(1, '#dcc08d');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cz, r, 0, TAU); ctx.fill();
  // 흙 결 + 자갈 점
  const rnd = mulberry32(606060);
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU, rr = Math.sqrt(rnd()) * (r - 8);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,246,220,0.30)' : 'rgba(150,114,66,0.26)';
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, 1.2 + rnd() * 2.2, 0, TAU); ctx.fill();
  }
  // v6.1: 모닥불·통나무 의자는 2.5D 투명 WebP 소품(CAMP_ITEMS)으로 그림 — 지면에는 살짝 그을린 흙 자리만 남김
  for (const cp of CAMP_ITEMS) {
    const rr = cp.kind === 'campfire' ? cp.h * 0.55 : cp.h * 0.7;
    const gg = ctx.createRadialGradient(cp.x, cp.z - 2, 4, cp.x, cp.z - 2, rr);
    gg.addColorStop(0, cp.kind === 'campfire' ? 'rgba(120,88,52,0.34)' : 'rgba(120,88,52,0.22)');
    gg.addColorStop(1, 'rgba(120,88,52,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.ellipse(cp.x, cp.z - 2, rr, rr * 0.36, 0, 0, TAU); ctx.fill();
  }
  // 캠프 테두리 점선 길 안내
  ctx.strokeStyle = 'rgba(255,250,235,0.7)'; ctx.lineWidth = 5; ctx.setLineDash([18, 14]);
  ctx.beginPath(); ctx.arc(cx, cz, r - 12, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}

function paintMinimapBase(ctx) {
  const S = MAP.size, cx = MAP.cx, cy = MAP.cy, R = 74, sc = MAP.scale;
  const wx = (x) => cx + (x - MAP.w / 2) * sc;
  const wz = (z) => cy + (z - MAP.h / 2) * sc;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  ctx.fillStyle = '#2fb4d4'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#7fce62';
  ctx.fillRect(wx(0), wz(0), MAP.w * sc, MAP.h * sc);
  // 바이옴 색
  ctx.fillStyle = 'rgba(32,118,52,0.75)';
  ctx.beginPath(); ctx.ellipse(wx(360), wz(900), 470 * sc, 330 * sc, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(206,232,120,0.75)';
  ctx.beginPath(); ctx.ellipse(wx(1230), wz(1320), 420 * sc, 240 * sc, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(152,148,134,0.9)';
  ctx.beginPath(); ctx.ellipse(wx(1215), wz(410), 340 * sc, 120 * sc, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(230,208,162,0.95)';
  ctx.beginPath(); ctx.ellipse(wx(1850), wz(480), 290 * sc, 140 * sc, 0, 0, TAU); ctx.fill();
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
  // 도로 (종류별 색) — v6.1: 굽은 주 탐험 루프·지름길·샛길이 또렷하게 보이도록 어두운 테두리 + 밝은 본체 2겹
  const roadColor = { asphalt: '#6f7480', gravel: '#b3ab9c', sandroad: '#f7e3ab', dirt: '#d9a86a', boardwalk: '#c9995f' };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const road of ROADS) {
    const pp = road.pts.map((p) => [wx(p[0]), wz(p[1])]);
    const lw = Math.max(3.0, road.width * sc);
    tracePolyline(ctx, pp, road.closed);
    ctx.strokeStyle = 'rgba(84, 56, 26, 0.5)';
    ctx.lineWidth = lw + 2.2; ctx.stroke();
    tracePolyline(ctx, pp, road.closed);
    ctx.strokeStyle = roadColor[road.kind] || '#d9a86a';
    ctx.lineWidth = lw + 0.4; ctx.stroke();
  }
  // 시작 캠프
  ctx.fillStyle = '#ecd9ae'; ctx.beginPath(); ctx.arc(wx(CAMP.x), wz(CAMP.z), CAMP.r * sc, 0, TAU); ctx.fill();
  // 건물 표시
  for (const b of BUILDINGS) {
    ctx.fillStyle = b.id === 'hospital' ? '#ff6b6b' : b.id === 'garage' ? '#c98a3a' : b.id === 'fire' ? '#e0352b' : '#3d8ee0';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    const bw = Math.max(5, b.hit.hw * 2 * sc), bh = Math.max(5, b.hit.hh * 2 * sc);
    const mx = wx(b.x + b.hit.dx), mz = wz(b.z + b.hit.dz);
    ctx.beginPath(); roundRectPath(ctx, mx - bw / 2, mz - bh / 2, bw, bh, 2.5); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
