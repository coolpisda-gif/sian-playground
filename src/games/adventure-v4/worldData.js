// GAME 02 v4.1 — 공룡 자동차 대모험 2.5D 전면 리뉴얼: 월드 데이터 (2400 × 1600 px)
// 그래픽(engine.js)과 좌표/충돌/상호작용(worldData.js)을 완전히 분리했습니다.
// 좌표계: x = 오른쪽(동), z = 아래(남). 화면 y 는 세계 z 와 1:1(카메라 이동 시 평행이동).
// 이 파일의 좌표 하나로 렌더링 · Y-정렬 · 충돌 · 미니맵 · 자동 검증이 모두 같은 값을 씁니다.
//
// v4.1 (민호님 피드백 7가지 + 아이디어 5가지):
//  1) 전 구역 동일 월드 스케일(SCALE) · 발밑 앵커 Y-정렬 · 캐노피 반투명 · 화면/경계 여유 배치
//  2) 충돌 정밀화: 나무=줄기 작은 원 / 꽃·덤불=충돌 없음 / 바위=원 / 건물·동굴=둥근 사각형 / 울타리=캡슐
//     공룡↔자동차 상호작용 반경(INTERACTION)은 장애물과 완전 별도
//  3) 회색 아스팔트(자동차 도로) ↔ 갈색 흙길(탐험 산책로) 역할 구분 + 나무다리 정확 연결
//  4) 부드러운 조향(각속도 보간) · 점프 중 이동 유지 · 경적에 공룡 반응
//  5) 공룡 8종 고유 인사 동작(greetStyle)·말풍선·인사 문구
//  6) 별 10개 축하 · 건물 4곳 상호작용(interact) · 숨은 공룡 알 3개(EGGS) · 탐험 구역(ZONES)
//  7) 디버그 모드(debug) · 겹치는 충돌 영역 0 · HUD 여백

export const APP_BUILD = '5.1.0';

export const WORLD = {
  w: 2400,
  h: 1600,
  horizonZ: 230,      // 이 선 위쪽(z<230)은 L1 원경(하늘·화산) 패럴랙스 밴드
  bounds: { x0: 56, x1: 2344, z0: 300, z1: 1560 }, // 자동차가 달릴 수 있는 잔디·모래 영역
  seaMargin: 74,      // 해안선 shoreX(z) 에서 이만큼 안쪽까지만 바다로 들어갈 수 있음
  cameraPad: 0,       // 카메라 경계 여유(px) — 월드 밖 허공은 보이지 않음
  dinoEdgeMargin: { x: 170, zTop: 140, zBottom: 120, sea: 26 },
};

// ---------- 전 구역 공통 월드 스케일 ----------
// 자동차 높이를 기준 단위로 공룡 높이를 모두 같은 월드 px 로 환산합니다.
// 카메라 zoom(화면 크기별)은 모든 오브젝트에 똑같이 적용되므로 비율은 전 구역에서 일관됩니다.
export const SCALE = {
  unitPx: 1,          // 1 월드 단위 = 1 px
  carHeight: 158,     // 자동차 스프라이트 높이(세계 px)
  carWidth: 190,      // 자동차 대략 폭(세계 px)
  dinoScale: 0.96,    // 공룡 공통 배율 (전 구역 동일) — 1280×800 화면에서도 머리·말풍선까지 여유 있게
  dinoBase: {         // 기준 높이(px) — SCALE.dinoScale 을 곱해 최종 높이
    brachio: 310, trike: 238, trex: 172, stego: 150, ptera: 150, para: 176, ankylo: 132, raptor: 146,
  },
  dinoAspect: {       // 스프라이트 가로/세로 비율 (에셋 실측 — 경계·화면 여유 계산용)
    brachio: 1.105, trike: 0.971, trex: 0.792, stego: 1.147, ptera: 1.651, para: 0.873, ankylo: 1.641, raptor: 0.953,
  },
};

export const PLAZA = { x: 1200, z: 820, r: 175 };
export const RING = { cx: 1200, cz: 820 };

export function ringRadius(a) {
  return 380 + 26 * Math.sin(2 * a + 0.4) + 14 * Math.cos(3 * a);
}
export function ringPoint(a) {
  const r = ringRadius(a);
  return { x: RING.cx + r * Math.cos(a), z: RING.cz + r * Math.sin(a) };
}

// ---------- 해안선(동쪽 에메랄드 바다) ----------
export function shoreX(z) {
  return 2160 + 50 * Math.sin(z * 0.007 + 0.5) + 35 * Math.cos(z * 0.013);
}

// ---------- 강 (북쪽 폭포 → 나무다리 → 서쪽 숲) ----------
export const RIVER = {
  half: 44,
  pts: [[930, 150], [924, 240], [911, 325], [900, 400], [886, 468], [836, 520], [722, 550], [545, 568], [345, 598], [165, 636], [16, 668]],
};

// ---------- 도로 (S자/순환 흙길·아스팔트) ----------
// role: 'drive' = 회색 자동차 도로(아스팔트) / 'trail' = 갈색 탐험 산책로(흙길) / 'beach' = 해변 판자 산책로
// width 는 모두 2*CAR.radius + 16 이상으로 확보(2026-12-29 v4.1).
function catmullRom(pts, seg, closed) {
  const out = [];
  const n = pts.length;
  const get = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    for (let s = 0; s < seg; s++) {
      const t = s / seg, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([+x.toFixed(1), +z.toFixed(1)]);
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

const ringCtrl = [];
for (let i = 0; i < 48; i++) {
  const a = (i / 48) * Math.PI * 2;
  const p = ringPoint(a);
  ringCtrl.push([+p.x.toFixed(1), +p.z.toFixed(1)]);
}

const _roadsDef = [
  { id: 'ring', kind: 'asphalt', role: 'drive', label: '🚗 자동차 도로', width: 116, closed: true, ctrl: ringCtrl },
  { id: 'west', kind: 'dirt', role: 'trail', label: '🥾 탐험 산책로', width: 96, closed: false, ctrl: [[824, 822], [700, 838], [530, 862], [385, 895], [306, 975], [300, 1110], [305, 1245], [366, 1360], [470, 1450], [600, 1500]] },
  { id: 'labspur', kind: 'dirt', role: 'trail', label: '🥾 연구소 숲길', width: 92, closed: false, ctrl: [[304, 990], [300, 830], [300, 660]] },
  { id: 'north', kind: 'dirt', role: 'trail', label: '🥾 폭포 산책로', width: 96, closed: false, ctrl: [[1200, 452], [1090, 420], [985, 405], [900, 400], [810, 393], [700, 378], [600, 362]] },
  { id: 'east', kind: 'boardwalk', role: 'beach', label: '🏖️ 해변 산책로', width: 96, closed: false, ctrl: [[1604, 820], [1735, 836], [1865, 882], [1975, 965], [2025, 1090], [2010, 1235], [1945, 1375], [1850, 1470]] },
];

export const ROADS = _roadsDef.map((r) => ({
  id: r.id, kind: r.kind, role: r.role, label: r.label, width: r.width, closed: r.closed,
  pts: catmullRom(r.ctrl, r.id === 'ring' ? 5 : 9, r.closed),
}));

// 점 (x,z) 에서 가장 가까운 도로 중심선까지의 거리와 도로 정보
export function nearestRoad(x, z) {
  let best = { dist: Infinity, road: null, px: 0, pz: 0, kind: null, role: null, half: 0 };
  for (const road of ROADS) {
    const pts = road.pts;
    const n = pts.length;
    const limit = road.closed ? n : n - 1;
    for (let i = 0; i < limit; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2;
      t = Math.max(0, Math.min(1, t));
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best.dist) best = { dist: d, road: road.id, px, pz, kind: road.kind, role: road.role, half: road.width / 2 };
    }
  }
  return best;
}

// ---------- 시작 위치 ----------
// 마을 광장 남쪽, 민트·노랑 탐험차가 왼쪽 아래(정면 3/4)를 바라보고 출발
export const START = { x: 1230, z: 880, heading: (315 * Math.PI) / 180 };

// ---------- 건물 4채 ----------
// x,z = 화면에 그리는 바닥 기준점(스프라이트 하단 중앙)
// hit = 둥근 사각형(AABB + corner 반지름) 충돌 영역, interact = 건물 앞 상호작용 구역
export const BUILDINGS = [
  {
    id: 'hospital', name: '공룡 병원', emoji: '🏥', sprite: 'bldg_hospital', x: 575, z: 665, h: 300,
    hit: { type: 'rect', dx: 0, dz: -48, hw: 112, hh: 44, corner: 26 },
    interact: { x: 575, z: 750, r: 108, emoji: '💖', kind: 'heal', badge: '💖 공룡 병원 — 탭·빵빵으로 하트 치유!', message: '하트 반창고로 회복! 💖' },
  },
  {
    id: 'garage', name: '자동차 공작소', emoji: '🛠️', sprite: 'bldg_garage', x: 1830, z: 660, h: 310,
    hit: { type: 'rect', dx: 0, dz: -50, hw: 150, hh: 46, corner: 28 },
    interact: { x: 1830, z: 770, r: 110, emoji: '🌈', kind: 'tuning', badge: '🌈 자동차 공작소 — 탭·빵빵으로 무지개 튜닝!', message: '무지개 페인트 반짝! 경적 톤 전환 🎺' },
  },
  {
    id: 'fire', name: '소방서', emoji: '🚒', sprite: 'bldg_fire', x: 1750, z: 1180, h: 285,
    hit: { type: 'rect', dx: 0, dz: -46, hw: 84, hh: 44, corner: 24 },
    interact: { x: 1750, z: 1285, r: 108, emoji: '💦', kind: 'water', badge: '💦 소방서 — 탭·빵빵으로 물대포!', message: '파란 물대포 발사! 💦' },
  },
  {
    id: 'lab', name: '공룡 연구소', emoji: '🔬', sprite: 'bldg_lab', x: 300, z: 470, h: 265,
    hit: { type: 'rect', dx: 0, dz: -48, hw: 100, hh: 46, corner: 26 },
    interact: { x: 300, z: 575, r: 105, emoji: '🔬', kind: 'lab', badge: '🔬 공룡 연구소 — 탭·빵빵으로 만난 공룡 스티커판!', message: '만난 공룡 스티커판을 열었어요! 🔬' },
  },
];

// ---------- 자연/지형 소품 ----------
// h = 화면에 그리는 높이(세계 px)
// hit = 정밀 충돌 형태(없으면 통과 가능!):
//   circle  : { r, dz }  — 나무는 '줄기'만 작은 원 / 바위는 실제 덩어리 원
//   rect    : { dz, hw, hh, corner } — 동굴·건물 같은 둥근 사각형
//   capsule : { halfLen, r } — 울타리(회전된 직선 캡슐)
// canopy  : 차가 뒤(북쪽)에 있을 때 살짝 반투명(0.42)으로 비춰 주는 비율(스프라이트 높이 대비)
export const PROP_KINDS = {
  tree_sakura: { h: 235, hit: { type: 'circle', r: 14, dz: -4 }, canopy: 0.34 },
  tree_green: { h: 215, hit: { type: 'circle', r: 13, dz: -4 }, canopy: 0.32 },
  tree_palm: { h: 245, hit: { type: 'circle', r: 9, dz: -3 }, canopy: 0.26 },
  flowers: { h: 72, hit: null },          // 꽃은 충돌 없음 + 지면 장식(항상 오브젝트 아래)
  bush: { h: 100, hit: null, canopy: 0.30 }, // 작은 덤불도 충돌 없음(차가 스쳐 지나감)
  rock: { h: 108, hit: { type: 'circle', r: 34, dz: -10 } },
  cave: { h: 240, hit: { type: 'rect', dz: -62, hw: 150, hh: 52, corner: 30 } },
  waterfall: { h: 310, hit: { type: 'circle', r: 90, dz: -70 } },
  fence: { h: 78, hit: { type: 'capsule', halfLen: 56, r: 11 } },
  bridge: { h: 118, hit: null },          // 다리는 지면 바로 위에 깔리는 도로 구조물(통행 가능)
};

const _propsExplicit = [
  // --- 마을 광장 안/주변 벚꽃 (광장 잔디 띠, 도로에서 안쪽으로 넉넉히) ---
  { id: 'sak1', kind: 'tree_sakura', x: 720, z: 530 },
  { id: 'sak2', kind: 'tree_sakura', x: 1630, z: 480 },
  { id: 'sak3', kind: 'tree_sakura', x: 760, z: 1110 },
  { id: 'sak4', kind: 'tree_sakura', x: 1610, z: 1210 },
  // --- 광장 꽃밭·덤불 (충돌 없는 부드러운 장식) ---
  { id: 'fl1', kind: 'flowers', x: 1110, z: 650 },
  { id: 'fl2', kind: 'flowers', x: 1450, z: 900 },
  { id: 'fl3', kind: 'flowers', x: 940, z: 760 },
  { id: 'fl4', kind: 'flowers', x: 1470, z: 790 },
  { id: 'fl5', kind: 'flowers', x: 1200, z: 628 },
  { id: 'fl6', kind: 'flowers', x: 1110, z: 990 },
  { id: 'bs1', kind: 'bush', x: 966, z: 820 },
  { id: 'bs2', kind: 'bush', x: 1436, z: 846 },
  { id: 'bs3', kind: 'bush', x: 1120, z: 700 },
  { id: 'bs4', kind: 'bush', x: 1075, z: 1010 },
  // --- 마을 바깥 둥근 초록 나무 ---
  { id: 'tg2', kind: 'tree_green', x: 1520, z: 350 },
  { id: 'tg4', kind: 'tree_green', x: 1650, z: 1340 },
  { id: 'tg5', kind: 'tree_green', x: 1024, z: 1352 },
  { id: 'tg6', kind: 'tree_green', x: 1408, z: 1366 },
  // --- 서쪽 초록 숲 ---
  { id: 'fg1', kind: 'tree_green', x: 150, z: 482 },
  { id: 'fg2', kind: 'tree_green', x: 442, z: 562 },
  { id: 'fg3', kind: 'tree_green', x: 140, z: 690 },
  { id: 'fg4', kind: 'tree_green', x: 505, z: 745 },
  { id: 'fg5', kind: 'tree_green', x: 146, z: 952 },
  { id: 'fg6', kind: 'tree_green', x: 456, z: 1036 },
  { id: 'fg7', kind: 'tree_green', x: 150, z: 1182 },
  { id: 'fg8', kind: 'tree_green', x: 180, z: 1342 },
  { id: 'fg9', kind: 'tree_green', x: 240, z: 1480 },
  { id: 'fg10', kind: 'tree_green', x: 762, z: 1382 },
  { id: 'fg11', kind: 'tree_green', x: 690, z: 1152 },
  { id: 'fg12', kind: 'tree_green', x: 722, z: 1002 },
  { id: 'fg13', kind: 'tree_green', x: 800, z: 1440 },
  { id: 'fs1', kind: 'tree_sakura', x: 620, z: 1310 },
  { id: 'fs2', kind: 'tree_sakura', x: 150, z: 1060 },
  { id: 'fs3', kind: 'tree_sakura', x: 598, z: 1246 },
  // --- 숲 바닥 꽃/덤불/바위 ---
  { id: 'ff1', kind: 'flowers', x: 520, z: 1288 },
  { id: 'ff2', kind: 'flowers', x: 232, z: 880 },
  { id: 'ff3', kind: 'flowers', x: 610, z: 1532 },
  { id: 'ff4', kind: 'flowers', x: 430, z: 1232 },
  { id: 'fb1', kind: 'bush', x: 620, z: 1040 },
  { id: 'fb2', kind: 'bush', x: 210, z: 1220 },
  { id: 'fb3', kind: 'bush', x: 300, z: 1500 },
  { id: 'fb4', kind: 'bush', x: 700, z: 1245 },
  { id: 'fr1', kind: 'rock', x: 250, z: 1545 },
  // --- 북쪽 화산 계곡 ---
  { id: 'cave1', kind: 'cave', x: 400, z: 285 },
  { id: 'wf1', kind: 'waterfall', x: 935, z: 238 },
  // 나무다리: 북쪽 산책로가 강과 만나는 교차점 (900, 401) 에 정확히 정렬.
  //   bridgeDeckCenter(p) = { x: p.x, z: p.z - PROP_KINDS.bridge.h * 0.40 }  →  (900, 401)
  { id: 'br1', kind: 'bridge', x: 900, z: 448, rot: 0.06 },
  { id: 'nr1', kind: 'rock', x: 690, z: 228 },
  { id: 'nr2', kind: 'rock', x: 1178, z: 286 },
  // (v4.1) nr3 바위는 cave1 동굴 충돌 영역과 겹쳐 있던 중복 장애물 → 제거
  { id: 'ng1', kind: 'tree_green', x: 812, z: 236 },
  { id: 'ng2', kind: 'tree_green', x: 642, z: 252 },
  { id: 'ns1', kind: 'tree_sakura', x: 1062, z: 302 },
  { id: 'ns2', kind: 'tree_sakura', x: 1262, z: 262 },
  { id: 'nf1', kind: 'flowers', x: 760, z: 300 },
  { id: 'nf2', kind: 'flowers', x: 1030, z: 350 },
  // --- 동쪽 에메랄드 해변 산책로 ---
  { id: 'bp1', kind: 'tree_palm', x: 2122, z: 220 },
  { id: 'bp2', kind: 'tree_palm', x: Math.round(shoreX(400) - 48), z: 400 },
  { id: 'bp3', kind: 'tree_palm', x: Math.round(shoreX(580) - 48), z: 580 },
  { id: 'bp4', kind: 'tree_palm', x: 2046, z: 640 },
  { id: 'bp5', kind: 'tree_palm', x: Math.round(shoreX(760) - 48), z: 760 },
  { id: 'bp6', kind: 'tree_palm', x: Math.round(shoreX(940) - 48), z: 940 },
  { id: 'bp7', kind: 'tree_palm', x: Math.round(shoreX(1120) - 48), z: 1120 },
  { id: 'bp8', kind: 'tree_palm', x: Math.round(shoreX(1300) - 24), z: 1300 },
  { id: 'bp9', kind: 'tree_palm', x: Math.round(shoreX(1460) - 48), z: 1460 },
  { id: 'bp10', kind: 'tree_palm', x: 1700, z: 1500 },
  { id: 'bf1', kind: 'flowers', x: 1900, z: 1000 },
  { id: 'bf2', kind: 'flowers', x: 2080, z: 500 },
  { id: 'bf3', kind: 'flowers', x: 1740, z: 1424 },
  { id: 'bb1', kind: 'bush', x: 1930, z: 1160 },
  { id: 'bb2', kind: 'bush', x: 1880, z: 1320 },
  { id: 'brk1', kind: 'rock', x: 2118, z: 846 },
  { id: 'brk2', kind: 'rock', x: 2110, z: 1400 },
];

// 순환 도로 바깥쪽 나무 울타리 — v4.1: 도로 통행 폭(차 반지름 + 캡슐 반지름 + 여유)만큼 더 바깥으로(ring+118).
// 북쪽 산책로(228°, 248° 부근)와 겹치던 두 울타리는 제거했습니다.
const _fenceAngles = [42, 62, 112, 132, 152, 208, 302, 322];
export const FENCE_RING_OFFSET = 118;
const _fences = _fenceAngles.map((deg, i) => {
  const a = (deg * Math.PI) / 180;
  const r = ringRadius(a) + FENCE_RING_OFFSET;
  return {
    id: 'fn' + (i + 1), kind: 'fence',
    x: +(RING.cx + r * Math.cos(a)).toFixed(1), z: +(RING.cz + r * Math.sin(a)).toFixed(1),
    rot: +(a + Math.PI / 2).toFixed(3),
  };
});

export const PROPS = _propsExplicit.concat(_fences);

export function bridgeDeckCenter(p = PROPS.find((q) => q.kind === 'bridge')) {
  const k = PROP_KINDS.bridge;
  return { x: p.x, z: +(p.z - k.h * 0.40).toFixed(1) };
}

// ---------- 공룡 8종 (민호님 GLB 2종 + 2.5D 스프라이트 6종) ----------
// mode: 'glb' = assets/renewal-25d/glb_<key>_<0..7>.webp 멀티앵글 캐시 / 'sprite' = assets/renewal-25d/dino_<key>.webp 좌우플립
// v4.1: home 을 월드/바다 경계 안쪽으로 옮겨 화면 가장자리에서 잘리지 않게 함.
//       greetStyle = 8종 각각 다른 인사 동작(engine.js greetPoseFor)
export const DINO_DEFS = [
  {
    id: 'brachio', name: '브라키오사우루스', emoji: '🦕', mode: 'glb', glb: 'brachio', voiceKey: 'greet_brachio',
    home: { x: 1862, z: 806 }, h: Math.round(SCALE.dinoBase.brachio * SCALE.dinoScale), greetRadius: 195, lookRadius: 360, hornRadius: 430,
    hover: 0, idleFlip: false, tint: '#37b26b',
    greetStyle: 'neckSway', greetShout: '길쭉 목 인사~', greetLine: '안녕! 나는 브라키오사우루스야!',
  },
  {
    id: 'trike', name: '트리케라톱스', emoji: '🦖', mode: 'glb', glb: 'trike', voiceKey: 'greet_trike',
    home: { x: 1390, z: 720 }, h: Math.round(SCALE.dinoBase.trike * SCALE.dinoScale), greetRadius: 150, lookRadius: 340, hornRadius: 400,
    hover: 0, idleFlip: false, tint: '#e0622e',
    greetStyle: 'stomp', greetShout: '쿵쿵! 뿔 인사!', greetLine: '안녕! 나는 트리케라톱스야!',
  },
  {
    id: 'trex', name: '티라노사우루스', emoji: '🦖', mode: 'sprite', sprite: 'dino_trex', voiceKey: 'name_trex',
    home: { x: 420, z: 1120 }, h: Math.round(SCALE.dinoBase.trex * SCALE.dinoScale), greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 0, idleFlip: true, tint: '#e0764a',
    greetStyle: 'roarBounce', greetShout: '으르렁! 안녕!', greetLine: '안녕! 나는 티라노사우루스야!',
  },
  {
    id: 'stego', name: '스테고사우루스', emoji: '🦕', mode: 'sprite', sprite: 'dino_stego', voiceKey: 'name_stego',
    home: { x: 420, z: 1270 }, h: Math.round(SCALE.dinoBase.stego * SCALE.dinoScale), greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#3fa0a6',
    greetStyle: 'tailSway', greetShout: '살랑살랑~', greetLine: '안녕! 나는 스테고사우루스야!',
  },
  {
    id: 'ptera', name: '프테라노돈', emoji: '🪽', mode: 'sprite', sprite: 'dino_ptera', voiceKey: 'name_ptero',
    home: { x: 610, z: 470 }, h: Math.round(SCALE.dinoBase.ptera * SCALE.dinoScale), greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 34, idleFlip: true, tint: '#5c9ef0',
    greetStyle: 'airLoop', greetShout: '끼룩! 빙글빙글~', greetLine: '안녕! 나는 프테라노돈이야!',
  },
  {
    id: 'para', name: '파라사우롤로푸스', emoji: '🦕', mode: 'sprite', sprite: 'dino_para', voiceKey: 'name_parasaur',
    home: { x: 650, z: 1370 }, h: Math.round(SCALE.dinoBase.para * SCALE.dinoScale), greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 0, idleFlip: true, tint: '#e8b23a',
    greetStyle: 'happyHop', greetShout: '신나게 폴짝!', greetLine: '안녕! 나는 파라사우롤로푸스야!',
  },
  {
    id: 'ankylo', name: '안킬로사우루스', emoji: '🦕', mode: 'sprite', sprite: 'dino_ankylo', voiceKey: 'name_ankylo',
    home: { x: 440, z: 975 }, h: Math.round(SCALE.dinoBase.ankylo * SCALE.dinoScale), greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#b07a45',
    greetStyle: 'spin', greetShout: '빙글빙글!', greetLine: '안녕! 나는 안킬로사우루스야!',
  },
  {
    id: 'raptor', name: '벨로키랍토르', emoji: '🦖', mode: 'sprite', sprite: 'dino_raptor', voiceKey: 'name_veloci',
    home: { x: 420, z: 740 }, h: Math.round(SCALE.dinoBase.raptor * SCALE.dinoScale), greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#7abf48',
    greetStyle: 'rapidHop', greetShout: '깡총깡총!', greetLine: '안녕! 나는 벨로키랍토르야!',
  },
];

export const GREET_TIME = 2.7;
export const GREET_COOLDOWN = 4.2;
export const GREET_BOUNCE_HZ = 3.6;     // (참고) 기본 깡총 리듬
export const WANDER_RADIUS = 34;        // 대기 중 천천히 배회하는 반경

// 공룡↔자동차 상호작용은 장애물과 완전 별도! (부딪혀 튕기거나 끼지 않음)
export const INTERACTION = {
  dinoBlocksCar: false,
  nearGreet: true,
  hornBypassCooldown: true,
  hornRingRadius: 260,
};

// ---------- v5.1: 내가 색칠한 공룡 전시대 자리 (광장 둘레 잔디 띠 6곳) ----------
// GAME 01 공룡 색칠나라에서 완성한 공룡(IndexedDB dinos 저장본)을 이젤 전시대에 세워 보여 줍니다.
// 광장(r 175) 바깥 · 순환 도로 안쪽 잔디 띠에 서쪽 → 남쪽 → 남동 → 북동 순으로 배치합니다.
// (꽃·덤불·꾸미기 자리·도로와 겹치지 않는 자리 — auditExhibits() 로 자동 점검)
export const EXHIBIT_SLOTS = [
  { id: 'ex1', x: 975, z: 662, flip: false },    // 광장 서북서
  { id: 'ex2', x: 985, z: 940, flip: false },    // 광장 서남
  { id: 'ex3', x: 1152, z: 1091, flip: false },  // 광장 남
  { id: 'ex4', x: 1248, z: 1091, flip: true },   // 광장 남
  { id: 'ex5', x: 1358, z: 1045, flip: true },   // 광장 남동
  { id: 'ex6', x: 1400, z: 672, flip: true },    // 광장 북동
];
export const EXHIBIT_MAX = EXHIBIT_SLOTS.length;
export const EXHIBIT_REACT = 1.6;        // 기쁨 반응 지속(초)
export const EXHIBIT_NEAR_RADIUS = 118;  // 다가가면 기쁨 반응 하는 반경
export const EXHIBIT_TAP_PAD = 62;       // 탭 판정 가로 절반

// ---------- 황금 별 10개 (서쪽 숲 탐험 코스) ----------
export const STARS = [
  { id: 1, x: 1060, z: 596, hint: '광장 북서쪽 꽃길' },
  { id: 2, x: 762, z: 832, hint: '서쪽 숲 입구' },
  { id: 3, x: 520, z: 864, hint: '서쪽 흙길' },
  { id: 4, x: 300, z: 800, hint: '연구소 가는 길' },
  { id: 5, x: 300, z: 630, hint: '공룡 연구소 앞' },
  { id: 6, x: 302, z: 1120, hint: '숲길 남쪽' },
  { id: 7, x: 452, z: 1150, hint: '티라노사우루스 옆' },
  { id: 8, x: 440, z: 1290, hint: '스테고사우루스 옆' },
  { id: 9, x: 610, z: 1400, hint: '파라사우롤로푸스 옆' },
  { id: 10, x: 520, z: 1470, hint: '숲 남쪽 끝' },
];
export const STAR_TOTAL = STARS.length;
export const STAR_RADIUS = 64;
export const STAR_HOVER = 26;           // 별이 떠 있는 높이(px)

// ---------- 숨은 공룡 알 3개 (갈색 산책로·숲길의 큰 발자국을 따라가면 발견!) ----------
export const EGGS = [
  { id: 'egg1', x: 620, z: 1000, hint: '초록 숲 산책로 곁', baby: '아기 트리케라톱스', emoji: '🐣', shell: '#8fe3a1', voiceKey: 'greet_trike', line: '톡! 아기 트리케라톱스가 인사해요!' },
  { id: 'egg2', x: 160, z: 800, hint: '서쪽 숲 깊은 곳', baby: '아기 스테고사우루스', emoji: '🐣', shell: '#7cc8ea', voiceKey: 'name_stego', line: '톡! 아기 스테고사우루스가 인사해요!' },
  { id: 'egg3', x: 480, z: 420, hint: '북쪽 숲길', baby: '아기 파라사우롤로푸스', emoji: '🐣', shell: '#f4cf6a', voiceKey: 'name_parasaur', line: '톡! 아기 파라사우롤로푸스가 인사해요!' },
];
export const EGG_RADIUS = 66;
export const EGG_WOBBLE_TIME = 1.05;

// 알마다 산책로 가장자리 → 알까지 이어지는 '큰 공룡 발자국' 힌트(발끝 방향·크기)
export function eggFootprints(egg) {
  const nr = nearestRoad(egg.x, egg.z);
  const dx = egg.x - nr.px, dz = egg.z - nr.pz;
  const L = Math.hypot(dx, dz) || 1;
  const ux = dx / L, uz = dz / L;
  const pxv = -uz, pzv = ux;
  const out = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = 0.30 + (i / (n - 1)) * 0.58;
    const side = (i % 2 ? 1 : -1) * 12;
    out.push({
      x: +(nr.px + dx * t + pxv * side).toFixed(1),
      z: +(nr.pz + dz * t + pzv * side).toFixed(1),
      rot: +(Math.atan2(ux, uz) + (i % 2 ? 0.22 : -0.22)).toFixed(3),
      size: 18 + i * 2.5,
    });
  }
  return out;
}

// ---------- 자동차 물리 (세계 px / 초) ----------
export const CAR = {
  radius: 38,
  maxForward: 340,
  maxReverse: 170,
  accel: 360,
  brake: 560,
  drag: 190,
  coastDrag: 150,         // v4.1: 버튼을 놓았을 때 자연 관성 감속(부드럽게)
  maxYawRate: 2.15,
  yawResponse: 9.5,       // v4.1: 조향 각속도 보간(스프링감) — 클수록 빠르게 반응
  steerSpeedRef: 150,     // 이 속도에서 최대 회전 (정지 상태 과회전 방지)
  jumpVel: 560,           // 점프 초기 상승 속도(px/s)
  gravity: 1560,
  stuckLimit: 1.3,
  height: SCALE.carHeight,
  sortAnchor: 16,         // 스프라이트 바닥(발밑) z 오프셋 — Y-정렬 기준점
};

// ---------- 미니맵 (원형 160×160, 세계 좌표 그대로 축소) ----------
export const MAP = {
  size: 160, cx: 80, cy: 80, w: 2400, h: 1600,
  scale: 148 / 2400,   // 1 세계 px = 0.0617 미니맵 px (x,z 같은 배율 → 좌표 일치)
};
export function worldToMap(x, z) {
  return { px: MAP.cx + (x - MAP.w / 2) * MAP.scale, py: MAP.cy + (z - MAP.h / 2) * MAP.scale };
}
export function mapToWorld(px, py) {
  return { x: (px - MAP.cx) / MAP.scale + MAP.w / 2, z: (py - MAP.cy) / MAP.scale + MAP.h / 2 };
}

// ============================================================
// 충돌 형태 (SDF)
// ============================================================
function _clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function _rectParts(s) {
  return { hx: s.hw - s.corner, hz: s.hh - s.corner };
}

// 점 → 형태 경계의 부호 있는 거리(밖이 +, 안이 -)
export function sdfShape(s, x, z) {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
  if (s.type === 'capsule') {
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const l2 = dx * dx + dz * dz || 1;
    const t = _clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1);
    return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) - s.r;
  }
  if (s.type === 'rect') {
    const { hx, hz } = _rectParts(s);
    const dx = Math.abs(x - s.x), dz = Math.abs(z - s.z);
    const qx = dx - hx, qz = dz - hz;
    if (qx > 0 || qz > 0) return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - s.corner;
    return Math.max(qx, qz) - s.corner; // 안쪽: 가장 가까운 변까지 거리(음수)
  }
  return Infinity;
}

// 원(자동차)을 형태 밖으로 밀어내는 보정 위치 (겹치지 않으면 null)
export function pushOutShape(s, x, z, R) {
  if (s.type === 'circle') {
    const dx = x - s.x, dz = z - s.z;
    const minD = s.r + R;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minD * minD) return null;
    const d = Math.sqrt(d2) || 0.001;
    return { x: s.x + (dx / d) * minD, z: s.z + (dz / d) * minD };
  }
  if (s.type === 'capsule') {
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const l2 = dx * dx + dz * dz || 1;
    const t = _clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1);
    const qx = s.ax + dx * t, qz = s.az + dz * t;
    const vx = x - qx, vz = z - qz;
    const minD = s.r + R;
    const d2 = vx * vx + vz * vz;
    if (d2 >= minD * minD) return null;
    const d = Math.sqrt(d2) || 0.001;
    return { x: qx + (vx / d) * minD, z: qz + (vz / d) * minD };
  }
  if (s.type === 'rect') {
    const { hx, hz } = _rectParts(s);
    const dx = x - s.x, dz = z - s.z;
    const cx = _clamp(dx, -hx, hx), cz = _clamp(dz, -hz, hz);
    const vx = dx - cx, vz = dz - cz;
    const d = Math.hypot(vx, vz);
    if (d > 1e-6) {
      const sd = d - s.corner;
      if (sd >= R) return null;
      const target = s.corner + R;
      return { x: s.x + cx + (vx / d) * target, z: s.z + cz + (vz / d) * target };
    }
    // 안쪽 사각형 안 → 가장 가까운 변으로 밀어냄
    const dR = hx - dx, dL = dx + hx, dB = hz - dz, dT = dz + hz;
    const m = Math.min(dR, dL, dB, dT);
    if (m === dR) return { x: s.x + s.hw + R, z };
    if (m === dL) return { x: s.x - s.hw - R, z };
    if (m === dB) return { x, z: s.z + s.hh + R };
    return { x, z: s.z - s.hh - R };
  }
  return null;
}

// 충돌 장애물 목록(정밀 형태). 나무는 줄기 원, 꽃·덤불·다리는 없음, 건물·동굴은 둥근 사각형, 울타리는 캡슐.
let _shapeCache = null;
export function shapeList() {
  if (_shapeCache) return _shapeCache;
  const list = [];
  for (const b of BUILDINGS) {
    const h = b.hit;
    list.push({
      id: 'building:' + b.id, kind: 'building', buildingId: b.id, type: h.type,
      x: b.x + h.dx, z: b.z + h.dz, hw: h.hw, hh: h.hh, corner: h.corner,
    });
  }
  for (const p of PROPS) {
    const k = PROP_KINDS[p.kind];
    if (!k || !k.hit) continue;
    const h = k.hit;
    if (h.type === 'circle') {
      list.push({ id: p.kind + ':' + p.id, kind: p.kind, propId: p.id, type: 'circle', x: p.x, z: p.z + h.dz, r: h.r });
    } else if (h.type === 'rect') {
      list.push({ id: p.kind + ':' + p.id, kind: p.kind, propId: p.id, type: 'rect', x: p.x, z: p.z + h.dz, hw: h.hw, hh: h.hh, corner: h.corner });
    } else if (h.type === 'capsule') {
      const rot = p.rot || 0;
      const c = Math.cos(rot), s = Math.sin(rot);
      const hl = h.halfLen;
      list.push({
        id: p.kind + ':' + p.id, kind: p.kind, propId: p.id, type: 'capsule',
        ax: p.x - c * hl, az: p.z - s * hl, bx: p.x + c * hl, bz: p.z + s * hl, r: h.r,
      });
    }
  }
  _shapeCache = list;
  return list;
}

// 하위 호환: 예전 getObstacles()/obstacleList() 이름
export function obstacleList() {
  return shapeList().map((s) => ({ ...s }));
}

export function boundaryPoints(s, n = 16) {
  const pts = [];
  if (s.type === 'circle') {
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([s.x + Math.cos(a) * s.r, s.z + Math.sin(a) * s.r]); }
  } else if (s.type === 'capsule') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([s.ax + Math.cos(a) * s.r, s.az + Math.sin(a) * s.r]);
      pts.push([s.bx + Math.cos(a) * s.r, s.bz + Math.sin(a) * s.r]);
    }
  } else if (s.type === 'rect') {
    for (let k = 0; k < n; k++) {
      const u = (k / n) * 4;
      let x, z;
      if (u < 1) { x = -s.hw + 2 * s.hw * u; z = -s.hh; }
      else if (u < 2) { x = s.hw; z = -s.hh + 2 * s.hh * (u - 1); }
      else if (u < 3) { x = s.hw - 2 * s.hw * (u - 2); z = s.hh; }
      else { x = -s.hw; z = s.hh - 2 * s.hh * (u - 3); }
      pts.push([s.x + x, s.z + z]);
    }
  }
  return pts;
}

export function shapesOverlap(a, b, eps = -4) {
  for (const [x, z] of boundaryPoints(a, 16)) if (sdfShape(b, x, z) < eps) return true;
  for (const [x, z] of boundaryPoints(b, 16)) if (sdfShape(a, x, z) < eps) return true;
  return false;
}

// 원(자동차)이 모든 장애물과 겹치지 않게 밀어내기 (최대 3회 반복 — 모서리에서도 안정적)
export function resolveCarPosition(x, z, radius = CAR.radius, shapes = shapeList()) {
  let nx = x, nz = z, bumped = false;
  const hits = [];
  for (let iter = 0; iter < 3; iter++) {
    let any = false;
    for (const s of shapes) {
      const r = pushOutShape(s, nx, nz, radius);
      if (r) {
        nx = r.x; nz = r.z; any = true; bumped = true;
        if (!hits.includes(s.id)) hits.push(s.id);
      }
    }
    if (!any) break;
  }
  return { x: nx, z: nz, bumped, hits };
}

// 장애물 경계까지 최단 부호 거리 (SDF, 밖이 +)
export function clearanceAt(x, z, shapes = shapeList()) {
  let m = Infinity, nearest = null;
  for (const s of shapes) {
    const d = sdfShape(s, x, z);
    if (d < m) { m = d; nearest = s; }
  }
  return { d: m, shape: nearest };
}

// ---------- 구역(탐험 기록용) ----------
// v4.1: 구역마다 id + 미니맵 표시 중심(zoneMarkers)을 두어 '탐험한 장소'를 미니맵에 표시합니다.
export const ZONES = [
  { id: 'volcano', emoji: '🌋', name: '화산 계곡', mx: 700, mz: 312 },
  { id: 'bridge', emoji: '🌉', name: '폭포 나무다리', mx: 900, mz: 420 },
  { id: 'lab', emoji: '🔬', name: '공룡 연구소', mx: 300, mz: 560 },
  { id: 'hospital', emoji: '🏥', name: '공룡 병원', mx: 575, mz: 715 },
  { id: 'garage', emoji: '🛠️', name: '자동차 공작소', mx: 1830, mz: 715 },
  { id: 'fire', emoji: '🚒', name: '소방서', mx: 1750, mz: 1235 },
  { id: 'beach', emoji: '🏖️', name: '에메랄드 해변 산책로', mx: 1930, mz: 1010 },
  { id: 'forest', emoji: '🌳', name: '초록 숲 탐험길', mx: 400, mz: 1060 },
  { id: 'plaza', emoji: '🏘️', name: '공룡 마을 광장', mx: 1200, mz: 820 },
  { id: 'road', emoji: '🛣️', name: '공룡섬 길', mx: 1200, mz: 1150 },
];
export const ZONE_TOTAL = ZONES.length;
export function zoneInfo(id) { return ZONES.find((z) => z.id === id); }

export function zoneFor(x, z) {
  if (z < 330) return zoneInfo('volcano');
  if (Math.hypot(x - 900, z - 420) < 190) return zoneInfo('bridge');
  if (Math.hypot(x - 300, z - 560) < 200) return zoneInfo('lab');
  if (Math.hypot(x - 575, z - 715) < 200) return zoneInfo('hospital');
  if (Math.hypot(x - 1830, z - 715) < 215) return zoneInfo('garage');
  if (Math.hypot(x - 1750, z - 1235) < 240) return zoneInfo('fire');
  if (x > 1860) return zoneInfo('beach');
  if (x < 760) return zoneInfo('forest');
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 470) return zoneInfo('plaza');
  return zoneInfo('road');
}

// ---------- 배치 자동 점검 (테스트·디버그에서 호출) ----------
export function auditLayout() {
  const problems = [];
  const warnings = [];
  const shapes = shapeList();
  const R = CAR.radius;

  // 1) 도로 통행 폭: 모든 도로가 차 지름 + 여유 이상이고, 중심선 ±12px 오프셋까지 차가 막히지 않아야 함
  const roadAudit = {};
  for (const road of ROADS) {
    const half = road.width / 2;
    const pts = road.pts;
    let minCenter = Infinity, minLane = Infinity, worstAt = null;
    let prevOk = true;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b[0] - a[0], tz = b[1] - a[1];
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      for (const off of [0, -12, 12]) {
        const px = pts[i][0] + nx * off, pz = pts[i][1] + nz * off;
        const cl = clearanceAt(px, pz, shapes).d - R;
        if (off === 0) { if (cl < minCenter) { minCenter = cl; worstAt = pts[i]; } }
        if (cl < minLane) minLane = cl;
        if (cl < 0) prevOk = false;
      }
    }
    const widthOk = road.width >= 2 * R + 14;
    roadAudit[road.id] = {
      width: road.width, kind: road.kind, role: road.role, samples: pts.length,
      minCenter: +minCenter.toFixed(1), minLane: +minLane.toFixed(1), widthOk, ok: widthOk && minLane >= 0 && minCenter >= 4,
      worstAt,
    };
    if (!widthOk) problems.push(`도로 ${road.id} 폭 ${road.width} < 최소 ${2 * R + 14}`);
    if (minLane < 0) problems.push(`도로 ${road.id} 통행 공간 막힘: minLane=${minLane.toFixed(1)} at ${worstAt}`);
    else if (minCenter < 4) problems.push(`도로 ${road.id} 중심선 여유 부족: ${minCenter.toFixed(1)}`);
  }

  // 2) 겹치는 충돌 영역 정리: 형태끼리 겹치면 문제
  const overlaps = [];
  for (let i = 0; i < shapes.length; i++) {
    for (let j = i + 1; j < shapes.length; j++) {
      if (shapesOverlap(shapes[i], shapes[j])) overlaps.push([shapes[i].id, shapes[j].id]);
    }
  }
  if (overlaps.length) problems.push('겹치는 충돌 영역: ' + overlaps.map((o) => o.join('×')).join(', '));

  // 3) 나무 줄기 작은 원 / 꽃·덤불 제외 확인
  const trunkMax = Math.max(...shapes.filter((s) => s.kind.startsWith('tree_')).map((s) => s.r));
  if (trunkMax > 18) problems.push(`나무 줄기 충돌 반지름 ${trunkMax} > 18 (줄기만 작은 원이어야 함)`);
  const excluded = PROPS.filter((p) => !PROP_KINDS[p.kind].hit).map((p) => p.kind + ':' + p.id);
  const hasDecorCollision = PROPS.some((p) => (p.kind === 'flowers' || p.kind === 'bush') && PROP_KINDS[p.kind].hit);
  if (hasDecorCollision) problems.push('꽃/덤불에 충돌이 남아 있음');

  // 4) 별: 경계 안 · 장애물에 묻히지 않음 · 도로에서 접근 가능
  for (const s of STARS) {
    if (s.x < WORLD.bounds.x0 + 20 || s.x > WORLD.bounds.x1 - 20 || s.z < WORLD.bounds.z0 + 20 || s.z > WORLD.bounds.z1 - 20) problems.push(`별 ${s.id} 이 주행 불가 영역 밖`);
    const cl = clearanceAt(s.x, s.z, shapes).d;
    if (cl < 0) problems.push(`별 ${s.id} 이 장애물 안에 있음 (clearance=${cl.toFixed(1)})`);
    const nr = nearestRoad(s.x, s.z);
    if (nr.dist > 185) problems.push(`별 ${s.id} 이 도로에서 ${nr.dist.toFixed(0)}px 떨어져 접근 어려움`);
  }

  // 5) 공룡: 경계·바다 여유 + 장애물과 겹치지 않음 + 도로에서 인사 가능
  const camAudit = cameraAuditForDinos();
  for (const d of DINO_DEFS) {
    const h = d.home;
    const aspect = SCALE.dinoAspect[d.id];
    const halfW = (d.h * aspect) / 2;
    const seaLimit = shoreX(h.z) - WORLD.seaMargin;
    if (h.x < WORLD.bounds.x0 + WORLD.dinoEdgeMargin.x) problems.push(`공룡 ${d.id} 이 왼쪽 경계에 너무 가까움 (x=${h.x})`);
    if (h.z < WORLD.bounds.z0 + WORLD.dinoEdgeMargin.zTop) problems.push(`공룡 ${d.id} 이 북쪽 경계에 너무 가까움 (z=${h.z})`);
    if (h.z > WORLD.bounds.z1 - WORLD.dinoEdgeMargin.zBottom) problems.push(`공룡 ${d.id} 이 남쪽 경계에 너무 가까움 (z=${h.z})`);
    if (h.x + halfW > seaLimit - WORLD.dinoEdgeMargin.sea) problems.push(`공룡 ${d.id} 이 바다 경계에 잘림 위험 (right=${(h.x + halfW).toFixed(0)} limit=${seaLimit.toFixed(0)})`);
    const cl = clearanceAt(h.x, h.z, shapes).d;
    if (cl < 20) problems.push(`공룡 ${d.id} 이 장애물과 너무 가까움/겹침 (clearance=${cl.toFixed(1)})`);
    const nr = nearestRoad(h.x, h.z);
    const gap = nr.dist - nr.half;
    if (gap > d.greetRadius - 30) warnings.push(`공룡 ${d.id} 도로 여유 ${gap.toFixed(0)}px · 인사 반경 ${d.greetRadius}`);
    if (gap < 8) problems.push(`공룡 ${d.id} 이 도로 한가운데에 있음 (gap=${gap.toFixed(1)})`);
    if (camAudit[d.id] && !camAudit[d.id].visible) problems.push(`공룡 ${d.id} 이 화면 가장자리에서 잘림: ${JSON.stringify(camAudit[d.id])}`);
  }
  if (INTERACTION.dinoBlocksCar) problems.push('공룡 상호작용이 장애물과 분리되지 않음');
  if (shapes.some((s) => s.kind === 'dino')) problems.push('공룡이 장애물 목록에 들어 있음');

  // 6) 알: 접근 가능 · 장애물 밖 · 발자국 힌트
  const eggAudit = [];
  for (const e of EGGS) {
    const cl = clearanceAt(e.x, e.z, shapes).d;
    const nr = nearestRoad(e.x, e.z);
    const fp = eggFootprints(e);
    const ok = cl >= 18 && nr.dist - nr.half <= 135 && fp.length >= 4 && fp.every((p) => p.z > WORLD.bounds.z0 - 10 && p.z < WORLD.bounds.z1 + 10);
    eggAudit.push({ id: e.id, clearance: +cl.toFixed(1), roadGap: +(nr.dist - nr.half).toFixed(1), footprints: fp.length, ok });
    if (!ok) problems.push(`알 ${e.id} 배치 점검 실패: clearance=${cl.toFixed(1)} gap=${(nr.dist - nr.half).toFixed(1)} fp=${fp.length}`);
  }

  // 7) 건물 상호작용 구역
  const buildingAudit = [];
  for (const b of BUILDINGS) {
    const it = b.interact;
    const self = shapes.find((s) => s.id === 'building:' + b.id);
    const ownSdf = sdfShape(self, it.x, it.z);
    const anyCl = clearanceAt(it.x, it.z, shapes).d;
    const nr = nearestRoad(it.x, it.z);
    const ok = ownSdf >= 30 && nr.dist - nr.half <= it.r + 80;
    buildingAudit.push({ id: b.id, zoneR: it.r, ownSdf: +ownSdf.toFixed(1), roadGap: +(nr.dist - nr.half).toFixed(1), ok });
    if (!ok) problems.push(`건물 ${b.id} 상호작용 구역 점검 실패: ownSdf=${ownSdf.toFixed(1)} roadGap=${(nr.dist - nr.half).toFixed(1)}`);
    void anyCl;
  }

  // 8) 나무다리 정렬: 다리 중앙이 북쪽 산책로 위 + 도로 방향과 나란함
  const bridge = PROPS.find((p) => p.kind === 'bridge');
  const deck = bridgeDeckCenter(bridge);
  const bnr = nearestRoad(deck.x, deck.z);
  let bridgeOk = false;
  if (bnr.road === 'north' && bnr.dist <= 14) {
    // 교차점 근처 도로 방향
    const pts = ROADS.find((r) => r.id === 'north').pts;
    let bi = 0, bd = Infinity;
    pts.forEach((p, i) => { const dd = Math.hypot(p[0] - deck.x, p[1] - deck.z); if (dd < bd) { bd = dd; bi = i; } });
    const a = pts[Math.max(0, bi - 2)], b = pts[Math.min(pts.length - 1, bi + 2)];
    const roadAng = Math.atan2(b[1] - a[1], b[0] - a[0]); // 화면 각(라디안)
    const bridgeAng = (bridge.rot || 0);
    let diff = Math.abs(((roadAng - bridgeAng) % Math.PI + Math.PI) % Math.PI);
    if (diff > Math.PI / 2) diff = Math.PI - diff;
    bridgeOk = diff <= 0.35;
    if (!bridgeOk) problems.push(`나무다리 각도가 도로와 어긋남 (diff=${diff.toFixed(2)} rad)`);
  } else {
    problems.push(`나무다리 중앙(${deck.x},${deck.z})이 북쪽 산책로 위가 아님 (road=${bnr.road}, dist=${bnr.dist.toFixed(1)})`);
  }

  // 9) 시작 위치 안전
  const rs = resolveCarPosition(START.x, START.z, R, shapes);
  if (Math.hypot(rs.x - START.x, rs.z - START.z) > 0.5) problems.push('시작 위치가 장애물과 겹침');
  if (START.x > shoreX(START.z) - WORLD.seaMargin) problems.push('시작 위치가 바다 안');

  return {
    ok: problems.length === 0, problems, warnings,
    obstacles: shapes.length, props: PROPS.length, stars: STARS.length, dinos: DINO_DEFS.length, eggs: EGGS.length,
    roadAudit, overlaps, trunkMax, excludedDecor: excluded.length,
    eggAudit, buildingAudit, bridge: { deck, road: bnr.road, dist: +bnr.dist.toFixed(1), ok: bridgeOk },
    cameraAudit: camAudit,
    counts: {
      trunkCircles: shapes.filter((s) => s.kind.startsWith('tree_')).length,
      buildingRects: shapes.filter((s) => s.type === 'rect' && s.kind === 'building').length,
      capsuleFences: shapes.filter((s) => s.type === 'capsule').length,
      circles: shapes.filter((s) => s.type === 'circle').length,
    },
  };
}

// v5.1: 전시대 자리 자동 점검 — 도로·장애물·꾸미기 자리·꽃밭과 겹치지 않는 잔디 띠인지
// (꾸미기 자리 좌표는 minigames/data.js DECOR_PADS 와 같은 값 — 순환 참조를 피하려 여기서는 좌표만 본다)
export function auditExhibits() {
  const shapes = shapeList();
  const decorPads = [[1120, 952], [1284, 952], [1444, 902], [1002, 870]];
  const out = [];
  const problems = [];
  for (const s of EXHIBIT_SLOTS) {
    const nr = nearestRoad(s.x, s.z);
    const gap = nr.dist - nr.half;
    const cl = clearanceAt(s.x, s.z, shapes).d;
    const plazaGap = Math.hypot(s.x - PLAZA.x, s.z - PLAZA.z) - PLAZA.r;
    let padGap = Infinity;
    for (const p of decorPads) padGap = Math.min(padGap, Math.hypot(s.x - p[0], s.z - p[1]));
    let flowerGap = Infinity;
    for (const p of PROPS) if (p.kind === 'flowers' || p.kind === 'bush') flowerGap = Math.min(flowerGap, Math.hypot(s.x - p.x, s.z - p.z));
    const ok = gap >= 34 && cl >= 24 && padGap >= 70 && flowerGap >= 55 && s.x > 300 && s.x < 1900;
    out.push({ id: s.id, x: s.x, z: s.z, roadGap: +gap.toFixed(1), clearance: +cl.toFixed(1), plazaGap: +plazaGap.toFixed(1), padGap: +padGap.toFixed(1), flowerGap: +flowerGap.toFixed(1), ok });
    if (!ok) problems.push(`전시대 ${s.id} 자리가 좁음/겹침 (roadGap=${gap.toFixed(0)} clearance=${cl.toFixed(0)} padGap=${padGap.toFixed(0)} flowerGap=${flowerGap.toFixed(0)})`);
  }
  return { ok: problems.length === 0, problems, slots: out };
}

const R_APPROACH_PAD = 12; // 차가 도로 안쪽 가장자리에 있을 때의 차 중심 위치 오프셋

// 화면 가장자리 잘림 점검: 공룡과 가장 가까운 도로 지점(인사하러 접근하는 차 위치)에서
// 1280×800 · 2000×1200 화면에 공룡 전체(스프라이트 + 말풍선 여유)가 들어오는지 계산
export function cameraAuditForDinos() {
  const out = {};
  const views = [{ w: 1280, h: 800 }, { w: 2000, h: 1200 }];
  for (const d of DINO_DEFS) {
    const aspect = SCALE.dinoAspect[d.id];
    const halfW = (d.h * aspect) / 2;
    const top = d.h + (d.hover || 0) + 34; // 말풍선 여유
    const nr = nearestRoad(d.home.x, d.home.z);
    // 인사하러 접근하는 차의 위치: 도로 가장자리에서 공룡 쪽
    const dx = d.home.x - nr.px, dz = d.home.z - nr.pz;
    const dl = Math.hypot(dx, dz) || 1;
    const approach = { x: nr.px + (dx / dl) * (nr.half - R_APPROACH_PAD), z: nr.pz + (dz / dl) * (nr.half - R_APPROACH_PAD) };
    let visible = true;
    const detail = [];
    for (const v of views) {
      const zoom = Math.max(0.58, Math.min(1.0, Math.min(v.w / 1460, v.h / 900)));
      const halfWv = v.w / (2 * zoom), halfHv = v.h / (2 * zoom);
      const minX = Math.min(WORLD.w / 2, halfWv), maxX = Math.max(WORLD.w / 2, WORLD.w - halfWv);
      const minZ = Math.min(WORLD.h / 2, halfHv - 125), maxZ = Math.max(WORLD.h / 2, WORLD.h - halfHv);
      // 카메라는 차 주변을 부드럽게 따라가며 경계에서 멈춤(리드 0으로 보수적 계산)
      const camX = Math.max(minX, Math.min(maxX, approach.x));
      const camZ = Math.max(minZ, Math.min(maxZ, approach.z));
      const left = (d.home.x - camX) * zoom + v.w / 2 - halfW * zoom;
      const right = (d.home.x - camX) * zoom + v.w / 2 + halfW * zoom;
      const topY = (d.home.z - camZ) * zoom + v.h / 2 - top * zoom;
      const botY = (d.home.z - camZ) * zoom + v.h / 2 + 20 * zoom;
      const okView = left >= 4 && right <= v.w - 4 && topY >= 4 && botY <= v.h - 4;
      if (!okView) visible = false;
      detail.push({ view: v.w + 'x' + v.h, left: Math.round(left), right: Math.round(right), top: Math.round(topY), bottom: Math.round(botY), ok: okView });
    }
    out[d.id] = { visible, detail };
  }
  return out;
}
