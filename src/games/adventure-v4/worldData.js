// GAME 02 v4 — 공룡 자동차 대모험 2.5D 전면 리뉴얼: 월드 데이터 (2400 × 1600 px)
// 그래픽(engine.js)과 좌표/충돌/상호작용(worldData.js)을 완전히 분리했습니다.
// 좌표계: x = 오른쪽(동), z = 아래(남). 화면 y 는 세계 z 와 1:1(카메라 이동 시 평행이동).
// 이 파일의 좌표 하나로 렌더링 · Y-정렬 · 충돌 · 미니맵 · 자동 검증이 모두 같은 값을 씁니다.

export const WORLD = {
  w: 2400,
  h: 1600,
  horizonZ: 230,      // 이 선 위쪽(z<230)은 L1 원경(하늘·화산) 패럴랙스 밴드
  bounds: { x0: 56, x1: 2344, z0: 300, z1: 1560 }, // 자동차가 달릴 수 있는 잔디·모래 영역
  seaMargin: 74,      // 해안선 shoreX(z) 에서 이만큼 안쪽까지만 바다로 들어갈 수 있음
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
// 부드러운 곡선(Catmull-Rom)으로 샘플링해서 렌더링·거리계산·미니맵이 모두 이 점들을 씁니다.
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
  { id: 'ring', kind: 'asphalt', width: 112, closed: true, ctrl: ringCtrl },
  { id: 'west', kind: 'dirt', width: 92, closed: false, ctrl: [[824, 822], [700, 838], [530, 862], [385, 895], [306, 975], [300, 1110], [305, 1245], [366, 1360], [470, 1450], [600, 1500]] },
  { id: 'labspur', kind: 'dirt', width: 78, closed: false, ctrl: [[304, 990], [300, 830], [300, 660]] },
  { id: 'north', kind: 'dirt', width: 88, closed: false, ctrl: [[1200, 452], [1090, 420], [985, 405], [900, 400], [810, 393], [700, 378], [600, 362]] },
  { id: 'east', kind: 'boardwalk', width: 92, closed: false, ctrl: [[1604, 820], [1735, 836], [1865, 882], [1975, 965], [2025, 1090], [2010, 1235], [1945, 1375], [1850, 1470]] },
];

export const ROADS = _roadsDef.map((r) => ({
  id: r.id, kind: r.kind, width: r.width, closed: r.closed,
  pts: catmullRom(r.ctrl, r.id === 'ring' ? 5 : 9, r.closed),
}));

// 점 (x,z) 에서 가장 가까운 도로 중심선까지의 거리와 도로 정보
export function nearestRoad(x, z) {
  let best = { dist: Infinity, road: null, px: 0, pz: 0, kind: null, half: 0 };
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
      if (d < best.dist) best = { dist: d, road: road.id, px, pz, kind: road.kind, half: road.width / 2 };
    }
  }
  return best;
}

// ---------- 시작 위치 ----------
// 마을 광장 남쪽, 민트·노랑 탐험차가 왼쪽 아래(정면 3/4)를 바라보고 출발
export const START = { x: 1230, z: 880, heading: (315 * Math.PI) / 180 };

// ---------- 건물 4채 ----------
// x,z = 화면에 그리는 바닥 기준점(스프라이트 하단 중앙), hit = 자동차 충돌 원(중심·반지름)
export const BUILDINGS = [
  { id: 'hospital', name: '공룡 병원', emoji: '🏥', sprite: 'bldg_hospital', x: 575, z: 665, h: 300, hit: { dx: 0, dz: -52, r: 112 } },
  { id: 'garage', name: '자동차 공작소', emoji: '🛠️', sprite: 'bldg_garage', x: 1830, z: 660, h: 310, hit: { dx: 0, dz: -52, r: 118 } },
  { id: 'fire', name: '소방서', emoji: '🚒', sprite: 'bldg_fire', x: 1750, z: 1180, h: 285, hit: { dx: 0, dz: -48, r: 100 } },
  { id: 'lab', name: '공룡 연구소', emoji: '🔬', sprite: 'bldg_lab', x: 300, z: 470, h: 265, hit: { dx: 0, dz: -52, r: 104 } },
];

// ---------- 자연/지형 소품 ----------
// h = 화면에 그리는 높이(세계 px), r = 충돌 반지름(0이면 충돌 없음), collideAt = 충돌 중심 z 오프셋
export const PROP_KINDS = {
  tree_sakura: { h: 235, r: 26, cz: -6 },
  tree_green: { h: 215, r: 24, cz: -6 },
  tree_palm: { h: 245, r: 20, cz: -6 },
  flowers: { h: 72, r: 0, cz: 0 },
  bush: { h: 100, r: 0, cz: -8 },   // 덤불은 부드러운 잎이라 충돌 없음(차가 스쳐 지나감)
  rock: { h: 108, r: 40, cz: -12 },
  cave: { h: 240, r: 104, cz: -62 },
  waterfall: { h: 310, r: 118, cz: -80 },
  fence: { h: 78, r: 0, cz: 0 },
  bridge: { h: 150, r: 0, cz: 0 },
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
  { id: 'br1', kind: 'bridge', x: 900, z: 436 },
  { id: 'nr1', kind: 'rock', x: 690, z: 228 },
  { id: 'nr2', kind: 'rock', x: 1178, z: 286 },
  { id: 'nr3', kind: 'rock', x: 410, z: 288 },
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

// 순환 도로 바깥쪽 나무 울타리 (도로가 나뉘는 0°/90°/180°/270° 와 건물 앞은 비움)
const _fenceAngles = [42, 62, 112, 132, 152, 208, 228, 248, 302, 322];
const _fences = _fenceAngles.map((deg, i) => {
  const a = (deg * Math.PI) / 180;
  const r = ringRadius(a) + 82;
  return {
    id: 'fn' + (i + 1), kind: 'fence',
    x: +(RING.cx + r * Math.cos(a)).toFixed(1), z: +(RING.cz + r * Math.sin(a)).toFixed(1),
    rot: +(a + Math.PI / 2).toFixed(3),
  };
});

export const PROPS = _propsExplicit.concat(_fences);

// ---------- 공룡 8종 (민호님 GLB 2종 + 2.5D 스프라이트 6종) ----------
// mode: 'glb' = assets/renewal-25d/glb_<key>_<0..7>.webp 멀티앵글 캐시 / 'sprite' = assets/renewal-25d/dino_<key>.webp 좌우플립
export const DINO_DEFS = [
  {
    id: 'brachio', name: '브라키오사우루스', emoji: '🦕', mode: 'glb', glb: 'brachio', voiceKey: 'greet_brachio',
    home: { x: 1960, z: 880 }, h: 310, greetRadius: 195, lookRadius: 360, hornRadius: 430,
    hover: 0, idleFlip: false, tint: '#37b26b',
  },
  {
    id: 'trike', name: '트리케라톱스', emoji: '🦖', mode: 'glb', glb: 'trike', voiceKey: 'greet_trike',
    home: { x: 1370, z: 800 }, h: 238, greetRadius: 150, lookRadius: 340, hornRadius: 400,
    hover: 0, idleFlip: false, tint: '#e0622e',
  },
  {
    id: 'trex', name: '티라노사우루스', emoji: '🦖', mode: 'sprite', sprite: 'dino_trex', voiceKey: 'name_trex',
    home: { x: 470, z: 1120 }, h: 172, greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 0, idleFlip: true, tint: '#e0764a',
  },
  {
    id: 'stego', name: '스테고사우루스', emoji: '🦕', mode: 'sprite', sprite: 'dino_stego', voiceKey: 'name_stego',
    home: { x: 455, z: 1278 }, h: 150, greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#3fa0a6',
  },
  {
    id: 'ptera', name: '프테라노돈', emoji: '🪽', mode: 'sprite', sprite: 'dino_ptera', voiceKey: 'name_ptero',
    home: { x: 610, z: 448 }, h: 150, greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 34, idleFlip: true, tint: '#5c9ef0',
  },
  {
    id: 'para', name: '파라사우롤로푸스', emoji: '🦕', mode: 'sprite', sprite: 'dino_para', voiceKey: 'name_parasaur',
    home: { x: 640, z: 1420 }, h: 176, greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 0, idleFlip: true, tint: '#e8b23a',
  },
  {
    id: 'ankylo', name: '안킬로사우루스', emoji: '🦕', mode: 'sprite', sprite: 'dino_ankylo', voiceKey: 'name_ankylo',
    home: { x: 490, z: 932 }, h: 132, greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#b07a45',
  },
  {
    id: 'raptor', name: '벨로키랍토르', emoji: '🦖', mode: 'sprite', sprite: 'dino_raptor', voiceKey: 'name_veloci',
    home: { x: 262, z: 1418 }, h: 146, greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#7abf48',
  },
];

export const GREET_TIME = 2.7;
export const GREET_COOLDOWN = 4.2;
export const GREET_BOUNCE_HZ = 3.6;     // 인사 깡총 초당 횟수
export const WANDER_RADIUS = 34;        // 대기 중 천천히 배회하는 반경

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

// ---------- 자동차 물리 (세계 px / 초) ----------
export const CAR = {
  radius: 38,
  maxForward: 340,
  maxReverse: 170,
  accel: 360,
  brake: 560,
  drag: 190,
  maxYawRate: 2.15,
  steerSpeedRef: 150,     // 이 속도에서 최대 회전 (정지 상태 과회전 방지)
  jumpVel: 560,           // 점프 초기 상승 속도(px/s)
  gravity: 1560,
  stuckLimit: 1.3,
};

// ---------- 미니맵 (원형 160×160, 세계 좌표 그대로 축소) ----------
export const MAP = {
  size: 160, cx: 80, cy: 80, w: 2400, h: 1600,
  scale: 148 / 2400,   // 1 세계 px = 0.0617 미니맵 px (x,z 같은 배율 → 좌표 일치)
};
export function worldToMap(x, z) {
  return {
    px: MAP.cx + (x - MAP.w / 2) * MAP.scale,
    py: MAP.cy + (z - MAP.h / 2) * MAP.scale,
  };
}
export function mapToWorld(px, py) {
  return {
    x: (px - MAP.cx) / MAP.scale + MAP.w / 2,
    z: (py - MAP.cy) / MAP.scale + MAP.h / 2,
  };
}

// ---------- 충돌 장애물(원) 목록 ----------
export function obstacleList() {
  const list = [];
  for (const b of BUILDINGS) {
    list.push({ x: b.x + b.hit.dx, z: b.z + b.hit.dz, r: b.hit.r, kind: 'building:' + b.id });
  }
  for (const p of PROPS) {
    const k = PROP_KINDS[p.kind];
    if (k && k.r > 0) list.push({ x: p.x, z: p.z + k.cz, r: k.r, kind: p.kind + ':' + p.id });
  }
  return list;
}

// ---------- 구역 이름 ----------
export function zoneFor(x, z) {
  if (z < 330) return { emoji: '🌋', name: '화산 계곡' };
  if (Math.hypot(x - 900, z - 420) < 190) return { emoji: '🌉', name: '폭포 나무다리' };
  if (x > 1840) return { emoji: '🏖️', name: '에메랄드 해변 산책로' };
  if (x < 760) {
    if (Math.hypot(x - 300, z - 560) < 230) return { emoji: '🔬', name: '공룡 연구소' };
    return { emoji: '🌳', name: '초록 숲 탐험길' };
  }
  if (Math.hypot(x - 570, z - 700) < 250) return { emoji: '🏥', name: '공룡 병원' };
  if (Math.hypot(x - 1840, z - 640) < 250) return { emoji: '🛠️', name: '자동차 공작소' };
  if (Math.hypot(x - 1770, z - 1000) < 240) return { emoji: '🚒', name: '소방서' };
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 470) return { emoji: '🏘️', name: '공룡 마을 광장' };
  return { emoji: '🛣️', name: '공룡섬 길' };
}

// ---------- 배치 자동 점검 (테스트에서 호출) ----------
export function auditLayout() {
  const problems = [];
  const obst = obstacleList();
  // 1) 장애물이 도로를 막지 않는가: 장애물 중심에서 가장 가까운 도로 중심선까지
  //    거리 >= 장애물 r + 도로 반폭 + 차 반지름 + 8
  for (const o of obst) {
    const nr = nearestRoad(o.x, o.z);
    const need = o.r + nr.half + CAR.radius + 8;
    if (nr.road && nr.dist < need) {
      problems.push(`장애물 ${o.kind}@(${o.x.toFixed(0)},${o.z.toFixed(0)}) 이 도로 ${nr.road} 를 막음: dist=${nr.dist.toFixed(1)} < ${need.toFixed(1)}`);
    }
  }
  // 2) 별이 장애물 안에 파묻히지 않았는가 + 차가 별에 닿을 수 있는가
  for (const s of STARS) {
    for (const o of obst) {
      if (Math.hypot(s.x - o.x, s.z - o.z) < o.r + CAR.radius * 0.5) {
        problems.push(`별 ${s.id} 이 ${o.kind} 안에 있음`);
      }
    }
    if (s.x < WORLD.bounds.x0 + 20 || s.x > WORLD.bounds.x1 - 20 || s.z < WORLD.bounds.z0 + 20 || s.z > WORLD.bounds.z1 - 20) {
      problems.push(`별 ${s.id} 이 주행 불가 영역 밖`);
    }
    const nr = nearestRoad(s.x, s.z);
    if (nr.dist > 175 && nr.road) problems.push(`별 ${s.id} 이 도로에서 ${nr.dist.toFixed(0)}px 떨어져 접근이 어려울 수 있음`);
  }
  // 3) 공룡이 장애물과 겹치지 않는가, 별/도로와 너무 붙지 않았는가
  for (const d of DINO_DEFS) {
    const h = d.home;
    for (const o of obst) {
      if (Math.hypot(h.x - o.x, h.z - o.z) < o.r + 30) {
        problems.push(`공룡 ${d.id} 이 ${o.kind}과 겹침 (dist=${Math.hypot(h.x - o.x, h.z - o.z).toFixed(0)}, r=${o.r})`);
      }
    }
    if (h.x < WORLD.bounds.x0 + 20 || h.x > WORLD.bounds.x1 - 20 || h.z < WORLD.bounds.z0 + 20 || h.z > WORLD.bounds.z1 - 20) {
      problems.push(`공룡 ${d.id} 이 주행 불가 영역 밖`);
    }
  }
  // 4) 시작 위치 충돌 없음
  for (const o of obst) {
    if (Math.hypot(START.x - o.x, START.z - o.z) < o.r + CAR.radius + 4) {
      problems.push(`시작 위치가 ${o.kind} 과 충돌`);
    }
  }
  // 5) 시작 위치가 바다/경계 밖이 아님
  if (START.x > shoreX(START.z) - WORLD.seaMargin) problems.push('시작 위치가 바다 안');
  return { ok: problems.length === 0, problems, obstacles: obst.length, props: PROPS.length, stars: STARS.length, dinos: DINO_DEFS.length };
}
