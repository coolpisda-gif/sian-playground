// GAME 02 공룡 자동차 대모험 — 1단계 기본 공룡섬 월드 데이터 (240 × 240 유닛)
// 모든 좌표는 Three.js 월드 XZ 기준(섬 중심 = 0,0). +Z = 남쪽, -Z = 북쪽, +X = 동쪽.
// 이 파일은 월드(3D) · 미니맵(2D) · 자동 검증이 똑같은 좌표를 쓰도록 단일 기준이 됩니다.

export const WORLD = {
  half: 120,          // 월드 한 변의 절반 (240 × 240)
  islandR: 103,       // 잔디 섬 반지름
  driveR: 101.2,      // 자동차가 달릴 수 있는 바다 경계(부드러운 벽)
  sandOuter: 115,     // 모래 해안선 바깥 반지름
  roadWidth: 12,      // 도로 폭
  seaY: -0.55,
  groundY: 0,
};

// ---------- 순환 곡선 도로 (닫힌 곡선) ----------
// 반지름이 완만하게 울렁이는 둥근 순환 도로: R(a) = 74 + 7 sin(3a + 0.5) + 3 cos(2a)
export function roadRadius(a) {
  return 74 + 7 * Math.sin(3 * a + 0.5) + 3 * Math.cos(2 * a);
}

export function roadPoint(a) {
  const r = roadRadius(a);
  return { x: r * Math.cos(a), z: r * Math.sin(a) };
}

// a에서 진행 방향(도로를 따라 a가 커지는 쪽)의 단위 접선
export function roadTangent(a) {
  const e = 1e-3;
  const p0 = roadPoint(a - e);
  const p1 = roadPoint(a + e);
  const dx = p1.x - p0.x, dz = p1.z - p0.z;
  const l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}

// a 지점에서 도로 바깥(바다) 방향 단위 벡터
export function roadOutward(a) {
  const r = roadRadius(a);
  return { x: Math.cos(a), z: Math.sin(a) }; // 방사형에 가까운 바깥 방향
}

// 진행 방향(tx,tz)을 바라보는 자동차의 heading (앞면 = -Z, forward = (-sin h, -cos h))
export function headingForDir(dx, dz) {
  return Math.atan2(-dx, -dz);
}

// from → to 를 바라보는 heading
export function faceYaw(fromX, fromZ, toX, toZ) {
  return headingForDir(toX - fromX, toZ - fromZ);
}

// 도로 중심선에서 가장 가까운 거리/지점 (미니맵·안전 위치 판정용)
export function nearestRoad(x, z) {
  let best = null, bestD = Infinity;
  const N = 240;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const p = roadPoint(a);
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bestD) { bestD = d; best = { a, x: p.x, z: p.z }; }
  }
  return { dist: bestD, a: best.a, x: best.x, z: best.z };
}

// ---------- 시작 위치 ----------
export const START_A = 1.30; // 남쪽 도로, 마을 진입로 동쪽
{
  // START 는 아래에서 계산해 내보냄 (모듈 평가 시점 상수)
}
const _sp = roadPoint(START_A);
const _st = roadTangent(START_A);
export const CAR_START = {
  x: +_sp.x.toFixed(2),
  z: +_sp.z.toFixed(2),
  heading: +headingForDir(_st.x, _st.z).toFixed(3),
};

// ---------- 마을 광장 · 분수 · 전시대 ----------
export const PLAZA = { x: 0, z: 2, r: 18 };
export const FOUNTAIN = { x: 0, z: 2, r: 5.0 };
export const DRIVEWAY = { x: 0, z0: 19.5, z1: 59.5, halfW: 5.0 };

// ---------- 둥근 카툰 랜드마크 3채 ----------
// r = 자동차 충돌 반지름, target = 바라보는 곳(광장 중심)
export const BUILDINGS = [
  { id: 'hospital', name: '공룡 병원', emoji: '🏥', x: -27, z: -22, r: 9.4, yaw: faceYaw(-27, -22, 0, 2), target: { x: 0, z: 2 } },
  { id: 'fire', name: '소방서', emoji: '🚒', x: 27, z: -22, r: 9.2, yaw: faceYaw(27, -22, 0, 2), target: { x: 0, z: 2 } },
  { id: 'garage', name: '자동차 차고', emoji: '🏠', x: 0, z: -30, r: 9.6, yaw: faceYaw(0, -30, 0, 2), target: { x: 0, z: 2 } },
];

// 나만의 공룡 전시대 (광장 옆)
export const DISPLAY = { x: 17, z: 15, r: 3.6, yaw: faceYaw(17, 15, 0, 2), slots: 3 };

// 완만한 언덕 4곳 (충돌 있음 · 별 주변)
export const HILLS = [
  { x: 38, z: 30, r: 11.8 },
  { x: -38, z: 30, r: 11.8 },
  { x: 48, z: -8, r: 11.8 },
  { x: -48, z: -8, r: 11.8 },
];

// 큰 바위 (충돌 있음)
export const BIG_ROCKS = [
  { x: 30, z: 8, r: 2.6 },
  { x: -30, z: 8, r: 2.4 },
  { x: 92, z: 34, r: 2.8 },
  { x: -91, z: 33, r: 2.6 },
  { x: -86, z: -42, r: 2.8 },
  { x: 84, z: -40, r: 2.7 },
  { x: -20, z: 80, r: 2.5 },
  { x: 38, z: 82, r: 2.6 },
  { x: -52, z: -70, r: 2.5 },
  { x: 52, z: -72, r: 2.6 },
];

// ---------- 4방향 미래 구역 입구 표지판 (1단계: 둥근 나무 아치 + 바리케이드로 마감) ----------
export const GATES = [
  { id: 'south', name: '건설 현장', emoji: '🏗️', angle: Math.PI / 2, color: '#ffb347', sub: '2단계에서 열려요' },
  { id: 'east', name: '레이싱 경기장', emoji: '🏁', angle: 0, color: '#ff6b6b', sub: '2단계에서 열려요' },
  { id: 'north', name: '공룡 정글', emoji: '🌿', angle: (Math.PI * 3) / 2, color: '#5fbf6a', sub: '2단계에서 열려요' },
  { id: 'west', name: '공룡 마을', emoji: '🏘️', angle: Math.PI, color: '#5aa9ff', sub: '마을 중심으로' },
].map((g) => {
  const rr = roadRadius(g.angle) + 8.5;
  return {
    ...g,
    x: +(rr * Math.cos(g.angle)).toFixed(2),
    z: +(rr * Math.sin(g.angle)).toFixed(2),
    r: 5.4,
    yaw: faceYaw(rr * Math.cos(g.angle), rr * Math.sin(g.angle), 0, 0),
  };
});

// ---------- 황금 별 10개 ----------
// 1~4: 순환 도로 위 · 5: 브라키오 초원 입구 · 6: 광장 · 7: 병원 앞마당 · 8: 소방서 앞마당 · 9: 차고 앞 · 10: 언덕 옆
function starOnRoad(id, a, hint) {
  const p = roadPoint(a);
  return { id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), hint };
}
export const STARS = [
  starOnRoad(1, START_A + 0.22, '출발길 도로'),
  starOnRoad(2, 2.55, '남서쪽 도로'),
  starOnRoad(3, 3.85, '북서쪽 도로'),
  starOnRoad(4, 5.10, '북동쪽 도로'),
  { id: 5, x: 90.5, z: -9, hint: '브라키오 초원 입구' },
  { id: 6, x: 0, z: 15, hint: '마을 광장' },
  { id: 7, x: -13, z: -15.5, hint: '병원 앞마당' },
  { id: 8, x: 14.5, z: -14.5, hint: '소방서 앞마당' },
  { id: 9, x: 8, z: -15.5, hint: '차고 앞' },
  { id: 10, x: 25, z: 29, hint: '언덕 옆' },
];
export const STAR_TOTAL = STARS.length;
export const STAR_RADIUS = 2.9;

// ---------- 공룡 2종 ----------
export const DINO_DEFS = [
  {
    id: 'brachio', name: '브라키오사우루스', emoji: '🦕', voiceKey: 'greet_brachio',
    home: { x: 97, z: 12 }, rx: 2.0, rz: 4.2, omega: 0.16, headHeight: 10.1,
    greetRadius: 13.5, lookRadius: 24, hornRadius: 38,
  },
  {
    id: 'trike', name: '트리케라톱스', emoji: '🦖', voiceKey: 'greet_trike',
    home: { x: -12, z: -6 }, radius: 5.0, omega: 0.20, headHeight: 5.9,
    greetRadius: 12.5, lookRadius: 22, hornRadius: 36,
  },
];

export const GREET_TIME = 2.9;
export const GREET_COOLDOWN = 4.0;
export const BLINK_TIME = 0.26;

// ---------- 자동차 물리 ----------
export const CAR = {
  radius: 1.9,
  maxForward: 17.0,
  maxReverse: 8.0,
  accel: 14.0,
  brake: 24.0,
  drag: 1.9,
  maxYawRate: 1.65,
  steerSpeedRef: 7.5,   // 이 속도에서 최대 회전 (정지 시 회전 0)
};

// ---------- 미니맵 (Canvas 2D) ----------
// 월드 [-132, 132] × [-132, 132] → 캔버스 160×160 안의 지름 148px 원 (섬 둘레 바다 띠가 보이도록 여유를 둠)
export const MAP = { size: 160, cx: 80, cy: 80, range: 132, radius: 74 };

export function worldToMap(x, z) {
  return {
    px: MAP.cx + (x / MAP.range) * MAP.radius,
    py: MAP.cy + (z / MAP.range) * MAP.radius,
  };
}

export function mapToWorld(px, py) {
  return {
    x: ((px - MAP.cx) / MAP.radius) * MAP.range,
    z: ((py - MAP.cy) / MAP.radius) * MAP.range,
  };
}

// 충돌 장애물(원) 목록 — 건물 · 분수 · 언덕 · 큰 바위 · 입구 바리케이드 · 전시대
export function obstacleList() {
  const list = [];
  for (const b of BUILDINGS) list.push({ x: b.x, z: b.z, r: b.r, kind: 'building:' + b.id });
  list.push({ x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r, kind: 'fountain' });
  for (const h of HILLS) list.push({ x: h.x, z: h.z, r: h.r, kind: 'hill' });
  for (const k of BIG_ROCKS) list.push({ x: k.x, z: k.z, r: k.r, kind: 'rock' });
  for (const g of GATES) list.push({ x: g.x, z: g.z, r: g.r, kind: 'gate:' + g.id });
  list.push({ x: DISPLAY.x, z: DISPLAY.z, r: DISPLAY.r, kind: 'display' });
  return list;
}
