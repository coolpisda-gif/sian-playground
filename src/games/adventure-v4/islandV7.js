// GAME 02 v7.0 — 공룡섬 탐험 최종안(ebescx) 엔진 (#/adventure-v6-island)
//   · 첫 화면 = 동화풍 전체 섬 지도(assets/v6_bg/island_map.webp) + 길 위 8방향 탐험차(v6.4 assets/v6_car)
//   · 6개 구역 핀 탭 → Catmull-Rom 곡선 길을 따라 주행(이동 중 다른 핀 탭 = 목적지 변경) → 핀 줌인 + 페이드로 구역 진입
//   · 구역 안: 지형별 서식 공룡(기존 + 플레시오·아기 티라노) · 공룡 몸통 드래그 / 빈 지면 = 차 이동 분리
//       pointerdown Y-정렬 역순 히트 테스트 · 짧은 탭(<8px) = 인사·하트 · 드래그 리프트 + 그림자 보정 · 놓으면 땅 경계로 착지
//   · 6개 구역 대표 미션(대결 3 + 협응 3)은 zoneMissionsV7.js 연출 오버레이 + 기존 🎮 19미션 허브 계속 접근
export const DW = 1280;
export const DH = 720;
export const HORIZON = 296;
export const GY0 = 336;
export const GY1 = 690;
export const ZONE_ORDER = ['meadow', 'jungle', 'waterfall', 'beach', 'fossil', 'cave'];

export function persp(y) { return 0.80 + 0.26 * Math.max(0, Math.min(1, y)); }
export function screenYOf(y) { return GY0 + (GY1 - GY0) * Math.pow(Math.max(0, Math.min(1, y)), 0.9); }
export function yOfScreen(sy) { return Math.pow(Math.max(0, Math.min(1, (sy - GY0) / (GY1 - GY0))), 1 / 0.9); }

// 스프라이트 규격 (기존 renewal-25d 실측값 유지 + v7 무료 images CLI 새 스프라이트 2종)
export const SPR = {
  trike: { key: 'glb_trike_0', opq: 212, boxO: 0.69, boxB: 0.117, flip0: false, shout: '쿵쿵! 뿔 인사!', name: '트리케라', tint: '#ffb08a' },
  brachio: { key: 'glb_brachio_0', opq: 232, boxO: 0.62, boxB: 0.046, flip0: true, shout: '길쭉 목 인사~', name: '브라키오', tint: '#a8e8b8' },
  stego: { key: 'dino_stego', opq: 214, boxO: 0.97, boxB: 0.017, flip0: true, shout: '살랑살랑~', name: '스테고', tint: '#9fe0e8' },
  para: { key: 'dino_para', opq: 214, boxO: 0.97, boxB: 0.016, flip0: true, shout: '뿌뿌! 나팔 소리!', name: '파라', tint: '#ffe08a' },
  trex: { key: 'dino_trex', opq: 214, boxO: 0.97, boxB: 0.015, flip0: true, shout: '으르렁! 안녕!', name: '티라노', tint: '#ffb08a' },
  ptera: { key: 'dino_ptera', opq: 214, boxO: 0.96, boxB: 0.023, flip0: false, shout: '끼룩! 빙글빙글~', name: '프테라', tint: '#a8d0ff', fly: 30 },
  ankylo: { key: 'dino_ankylo', opq: 212, boxO: 0.96, boxB: 0.022, flip0: true, shout: '빙글빙글!', name: '안킬로', tint: '#e8c898' },
  raptor: { key: 'dino_raptor', opq: 212, boxO: 0.97, boxB: 0.015, flip0: true, shout: '깡총깡총!', name: '벨로키', tint: '#c8f090' },
  // v7 새 스프라이트 (assets/v7 · 무료 images CLI) — boxO/boxB 는 loadAll 에서 실측
  plesio: { key: 'v7_plesio', file: './assets/v7/plesio.webp', opq: 212, boxO: 0.88, boxB: 0.02, flip0: true, shout: '꼬물꼬물 안녕!', name: '플레시오', tint: '#8fd8f0', water: true },
  babyTrex: { key: 'v7_babyTrex', file: './assets/v7/baby_trex.webp', opq: 128, boxO: 0.88, boxB: 0.02, flip0: true, shout: '까꿍! 안녕!', name: '아기 티라노', tint: '#ffc08a' },
};
export const CAR_SPR = { boxO: 0.98, boxB: 0.01, opq: 96 };
export const CAR_DIRS = ['car_e', 'car_se', 'car_s', 'car_sw', 'car_w', 'car_nw', 'car_n', 'car_ne'];
export function carDirKey(angle) {
  const step = Math.PI / 4;
  const idx = ((Math.round(angle / step) % 8) + 8) % 8;
  return CAR_DIRS[idx];
}

// 6개 구역 — 지형별 서식 공룡 + 대표 미션(대결 3 + 협응 3 · 차 6종 중복 없음)
export const V7_ZONES = [
  {
    id: 'meadow', name: '초원', emoji: '🌾', bg: './assets/v6_bg/meadow.webp', map: { x: 638, z: 678 }, start: { x: 0.5, y: 0.74 },
    dinos: [
      { id: 'raptor', x: 0.70, y: 0.62, flip: true },
      { id: 'trike', x: 0.27, y: 0.58, flip: false },
      { id: 'para', x: 0.86, y: 0.84, flip: true },
    ],
    mission: { id: 'Z-meadow', kind: '대결', title: '달리기', btn: '달려!', voice: 'z_meadow', voiceLine: '출발! 벨로키랑 달리기 대결!', car: 'racecar', carName: '경주용차', vs: '벨로키랍토르', reward: '트리케라 발견!' },
  },
  {
    id: 'jungle', name: '정글', emoji: '🌴', bg: './assets/v6_bg/jungle.webp', map: { x: 1884, z: 467 }, start: { x: 0.5, y: 0.76 },
    dinos: [
      { id: 'trex', x: 0.24, y: 0.60, flip: true },
      { id: 'babyTrex', x: 0.74, y: 0.68, flip: true },
      { id: 'raptor', x: 0.60, y: 0.52, flip: true },
      { id: 'para', x: 0.86, y: 0.86, flip: true },
    ],
    mission: { id: 'Z-jungle', kind: '협응', title: '아기 찾기', btn: '찾아!', voice: 'z_jungle', voiceLine: '헤드라이트를 켜고 아기 티라노를 찾아요!', car: 'explorer', carName: '탐험차', vs: '아기 티라노', reward: '아기 티라노 찾았다!' },
  },
  {
    id: 'waterfall', name: '폭포', emoji: '🌊', bg: './assets/v6_bg/waterfall.webp', map: { x: 1178, z: 262 }, start: { x: 0.48, y: 0.76 },
    dinos: [
      { id: 'brachio', x: 0.72, y: 0.56, flip: true },
      { id: 'trike', x: 0.27, y: 0.64, flip: false },
      { id: 'ptera', x: 0.50, y: 0.50, flip: false },
    ],
    mission: { id: 'Z-waterfall', kind: '협응', title: '물대포 목욕', btn: '목욕!', voice: 'z_waterfall', voiceLine: '물대포로 브라키오를 시원하게 목욕시켜요!', car: 'watertruck', carName: '급수차', vs: '브라키오사우루스', reward: '무지개가 떴어요!' },
  },
  {
    id: 'beach', name: '해변', emoji: '🏖️', bg: './assets/v6_bg/beach.webp', map: { x: 540, z: 1140 }, start: { x: 0.42, y: 0.78 },
    dinos: [
      { id: 'plesio', x: 0.74, y: 0.56, flip: true },
      { id: 'ptera', x: 0.52, y: 0.50, flip: false },
      { id: 'trike', x: 0.26, y: 0.66, flip: false },
    ],
    mission: { id: 'Z-beach', kind: '대결', title: '물뿜기', btn: '뿜어!', voice: 'z_beach', voiceLine: '소방차랑 플레시오랑 물뿜기 대결!', car: 'firetruck', carName: '소방차', vs: '플레시오사우루스', reward: '시원한 물뿜기!' },
  },
  {
    id: 'fossil', name: '화석', emoji: '🦴', bg: './assets/v6_bg/fossil.webp', map: { x: 1744, z: 711 }, start: { x: 0.5, y: 0.78 },
    dinos: [
      { id: 'trex', x: 0.29, y: 0.60, flip: true },
      { id: 'trike', x: 0.72, y: 0.66, flip: false },
      { id: 'ankylo', x: 0.87, y: 0.86, flip: true },
    ],
    mission: { id: 'Z-fossil', kind: '협응', title: '화석 발굴', btn: '발굴!', voice: 'z_fossil', voiceLine: '굴착차로 화석을 조심조심 발굴해요!', car: 'excavator', carName: '굴착차', vs: '화석', reward: '멋진 화석을 찾았어요!' },
  },
  {
    id: 'cave', name: '동굴', emoji: '💎', bg: './assets/v6_bg/cave.webp', map: { x: 1847, z: 1067 }, start: { x: 0.5, y: 0.80 },
    dinos: [
      { id: 'ankylo', x: 0.31, y: 0.64, flip: true },
      { id: 'trike', x: 0.70, y: 0.66, flip: false },
      { id: 'ptera', x: 0.52, y: 0.50, flip: false },
    ],
    mission: { id: 'Z-cave', kind: '대결', title: '바위 톡톡', btn: '톡톡!', voice: 'z_cave', voiceLine: '레킹볼 크레인차랑 안킬로 꼬리랑 바위 톡톡 대결!', car: 'crane', carName: '레킹볼 크레인차', vs: '안킬로사우루스', reward: '반짝반짝 바위 팝!' },
  },
];

// ---------- 지도(1280×720 설계 좌표) 핀 · 길 네트워크 ----------
export function mapPin(z) { return { x: (z.map.x / 2400) * DW, y: (z.map.z / 1600) * DH }; }

// 2026-12-31 민호님 빨간 선 표기(IMG_2905) 기준 — 배경 일러스트(island_map.webp)의 실제 흙길·나무다리·모래길 중심선을
// 촘촘한 웨이포인트로 다시 찍은 경로 체인(설계 px = 1280×720 정규화 좌표 × (1280, 720)).
//   north  : 초원 핀 → 위쪽 곡선 → 위쪽 아치 나무다리 → 다리 동쪽 끝(폭포 갈림)
//   wf     : 폭포 갈림 → 폭포 핀(폭포 이름표 뒤로 들어감)
//   east1  : 위쪽 나무다리 동쪽 끝 → 동쪽 숲길 → 표지판 갈림길
//   east2  : 표지판 갈림길 → 정글 숲길 → 나무 위 집
//   jpin   : 정글 갈림길 → 정글 핀(연못가 이름표 뒤로 들어감)
//   fossil : 표지판 갈림길 → 화석 발굴지
//   diag   : 위쪽 길 갈림길 → 계곡 대각선 내리막 → 아래쪽 작은 나무다리
//   meadowS: 초원 핀 → 초원 이름표 뒤 → 남동쪽 흙길 갈림길
//   se     : 남동쪽 흙길 갈림길 → 아래쪽 작은 나무다리
//   beach  : 남동쪽 갈림길 → 야자수 옆 흙길 곡선 → 해변 핀(모래 위)
//   sand   : 아래쪽 나무다리 → 거북이·해변 모래길 → 동굴 입구
const MAP_CHAINS = {
  north: [[340, 305], [336, 286], [334, 266], [336, 251], [343, 238], [353, 230], [366, 226], [380, 222], [394, 219], [409, 218], [425, 220], [442, 221], [459, 222], [476, 224], [490, 226], [503, 219], [514, 215], [523, 213], [537, 208], [552, 204], [568, 201], [585, 199], [602, 198], [617, 200], [632, 205]],
  wf: [[632, 205], [628, 170], [628, 118]],
  east1: [[632, 205], [643, 211], [654, 217], [666, 222], [680, 224], [694, 222], [707, 217], [720, 210], [733, 202], [747, 195], [762, 190], [778, 187], [793, 189], [806, 193]],
  east2: [[806, 193], [822, 197], [840, 200], [856, 202], [872, 201], [886, 194], [897, 184], [906, 174], [918, 166], [931, 161], [944, 156], [957, 151], [969, 146], [981, 141], [993, 135], [1003, 129], [1010, 123]],
  jpin: [[906, 174], [912, 190], [914, 205], [920, 218], [929, 227], [941, 232], [954, 239], [965, 248], [971, 254], [1005, 210]],
  fossil: [[806, 193], [806, 208], [807, 222], [809, 236], [812, 250], [816, 262], [821, 272], [828, 281], [837, 289], [845, 296], [850, 302], [862, 308], [878, 313], [896, 316], [913, 318], [930, 320]],
  diag: [[490, 226], [495, 236], [502, 246], [508, 254], [515, 260], [523, 266], [532, 273], [541, 281], [550, 290], [558, 298], [566, 306], [575, 313], [586, 317], [600, 318], [614, 318], [626, 319], [635, 323], [637, 334], [634, 346], [635, 357], [631, 368], [627, 378], [622, 388], [622, 394], [610, 398], [598, 403], [585, 410], [573, 418]],
  meadowS: [[340, 305], [346, 340], [348, 357], [352, 370], [356, 381], [360, 390], [365, 397], [371, 403]],
  se: [[371, 403], [384, 408], [398, 413], [412, 418], [428, 421], [445, 423], [462, 424], [479, 425], [496, 426], [512, 425], [527, 423], [540, 420], [552, 417], [562, 416], [573, 418]],
  beach: [[371, 403], [358, 405], [345, 409], [332, 412], [318, 415], [304, 419], [291, 423], [279, 428], [269, 435], [262, 443], [258, 452], [255, 462], [254, 473], [256, 484], [260, 493], [265, 500], [272, 506], [280, 510], [288, 513]],
  sand: [[573, 418], [575, 428], [582, 436], [591, 443], [601, 448], [612, 453], [625, 458], [638, 463], [650, 470], [660, 480], [671, 486], [683, 490], [694, 497], [703, 506], [712, 515], [721, 525], [730, 534], [740, 544], [751, 552], [763, 559], [776, 564], [790, 569], [805, 571], [820, 573], [836, 575], [852, 577], [868, 580], [884, 580], [899, 577], [912, 571], [921, 562], [928, 552], [936, 543], [945, 535], [954, 528], [964, 521], [973, 515], [980, 509], [984, 500], [985, 491], [985, 480]],
};
// 체인들의 꼭짓점을 노드로 펼치고(같은 좌표 = 같은 노드 = 갈림길), 이웃한 꼭짓점을 에지로 잇는다.
export const MAP_NODES = {};
export const MAP_EDGES = [];
const _nodeByXY = {};
for (const chain of Object.values(MAP_CHAINS)) {
  let prev = null;
  for (const [x, y] of chain) {
    const key = x + ',' + y;
    let id = _nodeByXY[key];
    if (!id) { id = 'n' + Object.keys(MAP_NODES).length; _nodeByXY[key] = id; MAP_NODES[id] = [x, y]; }
    if (prev && prev !== id) MAP_EDGES.push([prev, id]);
    prev = id;
  }
}
export const ZONE_NODE = {
  meadow: _nodeByXY['340,305'], jungle: _nodeByXY['1005,210'], waterfall: _nodeByXY['628,118'],
  beach: _nodeByXY['288,513'], fossil: _nodeByXY['930,320'], cave: _nodeByXY['985,480'],
};
// 구역 핀 노드는 핀 실제 좌표(소수)와 정확히 일치시킨다 → 경로 끝점 === 핀
for (const z of V7_ZONES) { const p = mapPin(z); MAP_NODES[ZONE_NODE[z.id]] = [p.x, p.y]; }
const PINS = {};
for (const z of V7_ZONES) PINS[z.id] = mapPin(z);

function nodeDist(a, b) { return Math.hypot(MAP_NODES[a][0] - MAP_NODES[b][0], MAP_NODES[a][1] - MAP_NODES[b][1]); }

// 그래프 최단 경로(다익스트라) → 노드 이름 배열
export function mapPathNodes(fromNode, toNode) {
  if (fromNode === toNode) return [fromNode];
  const adj = {};
  for (const [a, b] of MAP_EDGES) {
    (adj[a] = adj[a] || []).push([b, nodeDist(a, b)]);
    (adj[b] = adj[b] || []).push([a, nodeDist(a, b)]);
  }
  const dist = { [fromNode]: 0 }, prev = {}, seen = new Set();
  while (true) {
    let u = null, best = Infinity;
    for (const k of Object.keys(dist)) if (!seen.has(k) && dist[k] < best) { best = dist[k]; u = k; }
    if (u == null) break;
    if (u === toNode) break;
    seen.add(u);
    for (const [v, w] of (adj[u] || [])) {
      const nd = dist[u] + w;
      if (dist[v] == null || nd < dist[v]) { dist[v] = nd; prev[v] = u; }
    }
  }
  if (dist[toNode] == null) return [fromNode, toNode];
  const out = [toNode];
  let cur = toNode;
  while (prev[cur] != null) { cur = prev[cur]; out.unshift(cur); }
  return out;
}

// Catmull-Rom 곡선 샘플링 (points: [[x,y],...]) → 부드러운 곡선 점 배열
export function catmullRom(points, perSeg = 14) {
  if (points.length < 2) return points.map((p) => ({ x: p[0], y: p[1] }));
  const pts = [points[0], ...points, points[points.length - 1]].map((p) => ({ x: p[0], y: p[1] }));
  const out = [];
  for (let i = 0; i < pts.length - 3; i++) {
    const p0 = pts[i], p1 = pts[i + 1], p2 = pts[i + 2], p3 = pts[i + 3];
    for (let j = 0; j < perSeg; j++) {
      const t = j / perSeg, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y });
    }
  }
  const last = points[points.length - 1];
  out.push({ x: last[0], y: last[1] });
  return out;
}

// 두 구역 사이(또는 현재 위치 → 구역) 곡선 경로
export function mapRouteFor(fromZone, toZone, fromPos = null) {
  const pts = [];
  if (fromPos) {
    // 현재 차 위치에서 가장 가까운 길 노드 찾기 (촘촘한 웨이포인트 덕에 같은 길 위의 바로 옆 노드가 잡힌다)
    let near = ZONE_NODE[toZone], nd = Infinity;
    for (const k of Object.keys(MAP_NODES)) { const d = Math.hypot(MAP_NODES[k][0] - fromPos.x, MAP_NODES[k][1] - fromPos.y); if (d < nd) { nd = d; near = k; } }
    pts.push([fromPos.x, fromPos.y]);
    const nodes = mapPathNodes(near, ZONE_NODE[toZone]);
    for (const n of nodes) pts.push(MAP_NODES[n]);
    // 시작점-첫 노드가 너무 가깝으면 중복 제거
    if (Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) < 6) pts.shift();
  } else {
    const nodes = mapPathNodes(ZONE_NODE[fromZone] || ZONE_NODE[toZone], ZONE_NODE[toZone]);
    for (const n of nodes) pts.push(MAP_NODES[n]);
  }
  return catmullRom(pts, 8);
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;
const SPRITE_DIR = './assets/renewal-25d/';

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function measureBox(img) {
  try {
    const c = document.createElement('canvas');
    const w = 160, h = Math.max(1, Math.round(160 * img.naturalHeight / img.naturalWidth));
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let top = -1, bot = -1;
    for (let y = 0; y < h; y++) {
      let op = false;
      for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { op = true; break; }
      if (op) { if (top < 0) top = y; bot = y; }
    }
    if (top < 0) return null;
    return { boxO: (bot + 1 - top) / h, boxB: (h - (bot + 1)) / h };
  } catch (_) { return null; }
}

export class IslandV7Engine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
    this.images = {};
    this.bgs = {};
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
    this.zoneMissionsDone = new Set();
    this.autoStop = false;
    this.zoneFade = 0;
    this._fadeTarget = null;
    this.mode = 'map';                 // 'map' | 'zone'
    this.mapCar = { x: PINS.meadow.x, y: PINS.meadow.y, angle: 0, targetAngle: 0, route: null, routeCum: [], routeS: 0, routeTotal: 0, driving: false, from: 'meadow', to: null };
    this.mapPin = null;                // 목적지 핀 id
    this.zoom = null;                  // { t, dur, cx, cy, target }
    this.mapFade = 0;                  // 구역 전환 크림 페이드
    this.mapTaps = 0; this.reroutes = 0; this.mapArrives = 0;
    this.drag = null;                  // { dino, pointerId, offX, offY, startX, startY, moved, lift }
    this._audio = null;
    this._lastTs = 0; this._raf = 0;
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
      const s = SPR[k];
      const src = s.file || (SPRITE_DIR + s.key + '.webp');
      jobs.push(loadImg(src).then((img) => {
        if (!img) return;
        this.images[s.key] = img;
        if (s.file) { const m = measureBox(img); if (m) { s.boxO = Math.max(0.5, m.boxO); s.boxB = Math.max(0, m.boxB); } }
      }));
    }
    for (const k of CAR_DIRS) jobs.push(loadImg('./assets/v6_car/' + k + '.webp').then((img) => { if (img) this.images[k] = img; }));
    for (const z of V7_ZONES) jobs.push(loadImg(z.bg).then((img) => { if (img) this.bgs[z.id] = img; }));
    jobs.push(loadImg('./assets/v6_bg/island_map.webp').then((img) => { if (img) this.bgs.map = img; }));
    await Promise.all(jobs);
    const spriteOk = Object.values(SPR).every((s) => !!this.images[s.key]) && CAR_DIRS.every((k) => !!this.images[k]);
    const bgOk = V7_ZONES.every((z) => !!this.bgs[z.id]) && !!this.bgs.map;
    this.assetsReady = spriteOk && bgOk;
    this._initZone(this.zoneIdx, true);
    return this.assetsReady;
  }

  start() { if (this._raf) return; this._raf = requestAnimationFrame(this._tick); }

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
  get zone() { return V7_ZONES[this.zoneIdx]; }
  _initZone(idx, silent = false) {
    this.zoneIdx = ((idx % V7_ZONES.length) + V7_ZONES.length) % V7_ZONES.length;
    const z = this.zone;
    this.dinos = z.dinos.map((d, i) => {
      const sp = SPR[d.id];
      return {
        id: d.id + ':' + i, kind: d.id, def: sp, hx: d.x, hy: d.y, x: d.x, y: d.y, flip: !!d.flip, baseFlip: !!d.flip,
        phase: i * 1.7 + this.zoneIdx * 0.9, state: 'idle', greetT: 0, greetElapsed: 0, greetCount: 0, hearts: 0, greetCooldown: 0,
        bubbleDrawn: false, drag: 0, settle: null,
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
    const idx = V7_ZONES.findIndex((z) => z.id === id);
    if (idx < 0 || idx === this.zoneIdx) return false;
    this._initZone(idx, false);
    return true;
  }
  nextZone(step = 1) { this._initZone(this.zoneIdx + step, false); return this.zone.id; }

  // ---------- 지도 모드 ----------
  mapTap(dx, dy) {
    // 핀 탭 → 그 구역으로 출발(이동 중이면 목적지 변경)
    let best = null, bd = Infinity;
    for (const z of V7_ZONES) {
      const p = PINS[z.id];
      const d = Math.hypot(dx - p.x, dy - p.y);
      if (d < bd) { bd = d; best = z; }
    }
    this.mapTaps++;
    if (!best || bd > 66) return { kind: 'none' };
    const mc = this.mapCar;
    if (mc.driving && mc.to === best.id) return { kind: 'same', zone: best.id };
    const wasDriving = mc.driving;
    // 이동 중이거나 출발 구역이 비어 있으면(지도 복귀 뒤 등) 현재 차 위치에서 가장 가까운 길 노드로 합류
    const route = mapRouteFor(mc.from, best.id, (wasDriving || !mc.from) ? { x: mc.x, y: mc.y } : null);
    mc.route = route;
    this._setMapCum(route);
    mc.routeS = 0;
    mc.driving = true;
    mc.from = null;
    mc.to = best.id;
    this.mapPin = best.id;
    if (wasDriving) { this.reroutes++; this.onEvent('reroute', { to: best.id, reroutes: this.reroutes }); }
    else this.onEvent('mapDepart', { to: best.id });
    return { kind: wasDriving ? 'reroute' : 'depart', zone: best.id, route };
  }

  _setMapCum(route) {
    const cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y));
    this.mapCar.routeCum = cum; this.mapCar.routeTotal = cum[cum.length - 1] || 0;
  }
  _mapPointAt(s) {
    const mc = this.mapCar, pts = mc.route, cum = mc.routeCum;
    if (!pts || pts.length < 2) return null;
    s = clamp(s, 0, mc.routeTotal);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const l = cum[i] - cum[i - 1] || 1, k = (s - cum[i - 1]) / l;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
  }

  // ---------- 구역 입력: pointerdown / move / up ----------
  // Y-정렬 역순(화면 아래쪽 = 가까운 공룡 먼저) 히트 테스트 → 공룡 몸통이면 드래그, 빈 지면이면 차 이동
  hitDino(dx, dy) {
    const order = this.dinos.map((d, i) => ({ d, i, sy: screenYOf(d.y) })).sort((a, b) => b.sy - a.sy);
    for (const { d } of order) {
      const b = this.dinoBox(d);
      const padX = 10, padTop = 8, padBot = 14;
      if (dx >= b.x0 - padX && dx <= b.x1 + padX && dy >= b.y0 - padTop && dy <= b.y1 + padBot) return d;
    }
    return null;
  }

  pointerDown(dx, dy, pointerId = 0) {
    if (this.disposed) return null;
    if (this.mode === 'map') {
      if (this.zoom || this.mapFade > 0.02) return { kind: 'busy' };
      return this.mapTap(dx, dy);
    }
    // 1) 공룡 몸통 위 → 드래그 시작
    const d = this.hitDino(dx, dy);
    if (d) {
      const m = this.dinoDrawMetrics(d);
      this.drag = { dino: d, pointerId, offX: dx - m.cx, offY: dy - m.sy, startX: dx, startY: dy, moved: 0, downT: this.time };
      d.drag = 0.001; d.settle = null; d.state = 'drag';
      return { kind: 'dinoDown', id: d.kind };
    }
    // 2) 차량 탭 → 부드러운 정지
    const cb = this.carBox();
    if (Math.abs(dx - (cb.x0 + cb.x1) / 2) < Math.max(70, cb.w * 0.55) && dy > cb.y0 - 20 && dy < cb.y1 + 26) {
      this.cancelPath(); this.autoStop = true; this.ring = null; this.car.speed = 0; this.stopCount++;
      this.onEvent('tapStop', { count: this.stopCount });
      return { kind: 'stop' };
    }
    // 3) 빈 지면 → 차 이동
    return this.tapGround(dx, dy);
  }

  pointerMove(dx, dy) {
    const g = this.drag;
    if (!g) return null;
    const d = g.dino;
    g.moved = Math.max(g.moved, Math.hypot(dx - g.startX, dy - g.startY));
    const nx = clamp((dx - g.offX) / DW, 0.04, 0.96);
    const ny = clamp(yOfScreen(dy - g.offY), 0.44, 0.94);
    d.x = nx; d.y = ny; d.hx = nx; d.hy = ny;
    return { x: nx, y: ny };
  }

  pointerUp(dx, dy) {
    const g = this.drag;
    if (!g) return null;
    this.drag = null;
    const d = g.dino;
    d.drag = 0;
    if (g.moved < 8) {
      // 짧은 탭 → 인사·하트
      d.state = 'idle';
      this.greetDino(d, 'tap');
      return { kind: 'tap', id: d.kind };
    }
    // 놓으면 걸을 수 있는 땅 경계 안으로 부드럽게 착지
    const tx = clamp(d.x, 0.08, 0.92), ty = clamp(d.y, 0.50, 0.90);
    d.hx = tx; d.hy = ty;
    d.settle = { fx: d.x, fy: d.y, tx, ty, t: 0, dur: 0.24 };
    d.state = 'idle';
    this.onEvent('dinoDrop', { id: d.kind, x: +tx.toFixed(3), y: +ty.toFixed(3), moved: +g.moved.toFixed(1) });
    return { kind: 'drop', id: d.kind, x: tx, y: ty, moved: g.moved };
  }
  pointerCancel() {
    const g = this.drag;
    if (!g) return;
    this.drag = null; g.dino.drag = 0; g.dino.state = 'idle';
    g.dino.x = clamp(g.dino.x, 0.08, 0.92); g.dino.y = clamp(g.dino.y, 0.50, 0.90);
    g.dino.hx = g.dino.x; g.dino.hy = g.dino.y;
  }

  // 호환용: 한 번의 탭 = down + up
  tapAt(dx, dy) {
    if (this.mode === 'map') return this.pointerDown(dx, dy, 0);
    const r = this.pointerDown(dx, dy, 0);
    if (r && r.kind === 'dinoDown') return this.pointerUp(dx, dy);
    return r;
  }

  cancelPath() { this.path = null; this.pathCum = []; this.pathS = 0; this.pathTotal = 0; }

  _buildCurve(sx, sy, tx, ty) {
    const dx = tx - sx, dy = ty - sy;
    const L = Math.hypot(dx * DW, dy * (GY1 - GY0)) || 1;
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
    for (let k = 0; k < 2; k++) {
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

  tapGround(dx, dy) {
    const tx = clamp(dx / DW, 0.06, 0.94);
    const ty = clamp(yOfScreen(dy), 0.42, 0.95);
    const dest = { x: tx, y: ty };
    if (Math.hypot((tx - this.car.x) * DW, (ty - this.car.y) * (GY1 - GY0)) < 26) {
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
    const l = cum[i] - cum[i - 1] || 1, k = (s - cum[i - 1]) / l;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
  }

  greetDino(d, reason = 'near') {
    d.greetT = 2.4; d.greetElapsed = 0; d.hearts = 0; d.greetCount++; d.state = 'greet'; d.reason = reason; d.greetCooldown = 3.2;
    this.hornCount++;
    this._beep(520, 0.12, 0); this._beep(660, 0.16, 0.14);
    this.onEvent('greet', { id: d.kind, reason, count: this.hornCount, shout: d.def.shout });
  }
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
  completeZoneMission(id) {
    if (this.zoneMissionsDone.has(id)) return false;
    this.zoneMissionsDone.add(id);
    this.onEvent('zoneMission', { id, done: [...this.zoneMissionsDone] });
    return true;
  }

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
    if (this.mode === 'map') {
      // 줌인 전환 중
      if (this.zoom) {
        const z = this.zoom;
        z.t += dt;
        const k = clamp(z.t / z.dur, 0, 1);
        this.mapFade = Math.max(this.mapFade, k);
        if (k >= 1) {
          this.zoom = null;
          const zid = z.target;
          this.mode = 'zone';
          this.mapFade = 0;
          this.zoneFade = 1;   // 구역 화면도 크림색에서 부드럽게 열림
          this.setZone(zid);
          this.onEvent('enterZone', { id: zid });
        }
        return;
      }
      if (this.mapFade > 0) this.mapFade = Math.max(0, this.mapFade - dt * 3.6);
      const mc = this.mapCar;
      if (mc.driving && mc.route) {
        const remain = mc.routeTotal - mc.routeS;
        const v = 300 * clamp(0.25 + remain / 140, 0.25, 1.0);
        mc.routeS += v * dt;
        if (mc.routeS >= mc.routeTotal) {
          const end = mc.route[mc.route.length - 1];
          mc.x = end.x; mc.y = end.y; mc.driving = false;
          const zid = mc.to; mc.to = null;
          this.mapArrives++;
          this.zoom = { t: 0, dur: 0.85, cx: end.x, cy: end.y, target: zid };
          this.onEvent('mapArrive', { zone: zid, arrives: this.mapArrives });
        } else {
          const p = this._mapPointAt(mc.routeS);
          if (p) {
            mc.x = p.x; mc.y = p.y;
            if (Math.hypot(p.dx, p.dy) > 0.01) mc.targetAngle = Math.atan2(p.dy, p.dx);
          }
        }
      }
      let da = mc.targetAngle - mc.angle;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      mc.angle += da * Math.min(1, dt * 10);
      return;
    }
    // ----- 구역 모드 -----
    if (this.zoneFade > 0 && !this._fadeTarget) this.zoneFade = Math.max(0, this.zoneFade - dt * 4.2);
    for (const d of this.dinos) {
      if (d.greetCooldown > 0) d.greetCooldown = Math.max(0, d.greetCooldown - dt);
      if (d.settle) {
        const s = d.settle; s.t += dt;
        const k = clamp(s.t / s.dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
        d.x = s.fx + (s.tx - s.fx) * e; d.y = s.fy + (s.ty - s.fy) * e;
        if (k >= 1) { d.x = s.tx; d.y = s.ty; d.hx = s.tx; d.hy = s.ty; d.settle = null; }
        continue;
      }
      if (d.state === 'drag') { d.drag = Math.min(1, d.drag + dt * 8); continue; }
      if (d.greetT > 0) {
        d.greetElapsed += dt; d.greetT = Math.max(0, d.greetT - dt); d.state = 'greet';
        const beats = [0.08, 0.7, 1.35, 1.95];
        while (d.hearts < beats.length && d.greetElapsed >= beats[d.hearts]) { this._spawnHeart(d, beats[d.hearts]); d.hearts++; }
        if (d.greetT <= 0) { d.state = 'idle'; d.greetCooldown = 3.2; }
      } else {
        d.state = 'idle';
        const ti = t * 0.34 + d.phase;
        d.x = clamp(d.hx + Math.sin(ti) * 0.03, 0.06, 0.94);
        d.y = clamp(d.hy + Math.sin(ti * 0.77 + 1.1) * 0.018, 0.46, 0.9);
        const sideView = ['stego', 'para', 'trex', 'ankylo', 'raptor', 'plesio', 'babyTrex'].includes(d.kind);
        d.flip = sideView && Math.sin(t * 0.21 + d.phase * 2.1) < -0.55 ? !d.baseFlip : d.baseFlip;
      }
    }
    for (let i = 0; i < this.dinos.length; i++) for (let j = i + 1; j < this.dinos.length; j++) {
      const a = this.dinos[i], b = this.dinos[j];
      if (a.state === 'drag' || b.state === 'drag' || a.settle || b.settle) continue;
      const dx = (b.x - a.x) * DW;
      const near = Math.abs(dx) < 190 && Math.abs((b.y - a.y) * (GY1 - GY0)) < 70;
      if (near) { const push = (dx >= 0 ? 1 : -1) * 0.0008; a.x = clamp(a.x - push, 0.05, 0.95); b.x = clamp(b.x + push, 0.05, 0.95); }
    }
    {
      let da = this.car.targetAngle - this.car.angle;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      this.car.angle += da * Math.min(1, dt * 7);
    }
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
            this.car.targetAngle = Math.atan2(p.dy * (GY1 - GY0), p.dx * DW);
            if (Math.abs(p.dx) > 0.0015) this.car.dir = p.dx >= 0 ? 1 : -1;
          }
        }
      }
    } else { this.car.speed = 0; }
    if (this.ring && !this.path) { this.ring.after += dt; if (this.ring.after > 1.5) this.ring = null; }
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i]; h.life += dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 24 * dt;
      if (h.life >= h.maxLife) this.hearts.splice(i, 1);
    }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i]; s.life += dt; if (s.life >= s.maxLife) this.sparkles.splice(i, 1);
    }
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

  // 구역으로 바로가기(테스트·지름길)
  goMap() {
    this.cancelPath(); this.path = null; this.ring = null;
    this.zoom = null; this.mapFade = 0; this.mapCar.driving = false; this.mapCar.to = null; this.mapPin = null;
    this.mode = 'map';
    this.onEvent('mapOpen', {});
  }

  // ---------- 렌더 ----------
  render() {
    const ctx = this.ctx, dpr = this.dpr, w = this.cssW, h = this.cssH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mode === 'map') {
      ctx.fillStyle = '#57bfe0'; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * this.ox, dpr * this.oy);
      ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();
      this._drawMap(ctx);
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#bfe3c0'; ctx.fillRect(0, 0, w, h);
    const bg = this.bgs[this.zone.id];
    if (bg) {
      const br = bg.naturalWidth / bg.naturalHeight, vr = w / h;
      let dw, dh;
      if (vr > br) { dw = w; dh = w / br; } else { dh = h; dw = h * br; }
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    ctx.save();
    ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * this.ox, dpr * this.oy);
    ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();
    this._drawGroundFx(ctx);
    const items = [];
    for (const d of this.dinos) items.push({ y: screenYOf(d.y) + (d.state === 'drag' ? 1000 : 0), kind: 'dino', ref: d });
    items.push({ y: screenYOf(this.car.y), kind: 'car', ref: this.car });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.kind === 'dino') {
        const m = this.dinoDrawMetrics(it.ref);
        const lifted = it.ref.state === 'drag' ? it.ref.drag : 0;
        ctx.save(); ctx.fillStyle = `rgba(20,40,25,${(0.22 * (1 - 0.45 * lifted)).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(m.cx, m.sy + 2, m.drawW * (0.36 - 0.08 * lifted), Math.max(8, m.opqH * 0.075) * (1 - 0.3 * lifted), 0, 0, TAU); ctx.fill(); ctx.restore();
      } else {
        const m = this.carDrawMetrics();
        ctx.save(); ctx.fillStyle = 'rgba(20,40,25,0.24)';
        ctx.beginPath(); ctx.ellipse(m.cx, m.sy + 2, m.drawW * 0.42, Math.max(6, m.opqH * 0.09), 0, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    for (const it of items) { if (it.kind === 'dino') this._drawDino(ctx, it.ref); else this._drawCar(ctx); }
    for (const d of this.dinos) if (d.greetT > 0) this._drawBubble(ctx, d);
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
    if (this.zoneFade > 0.001) {
      ctx.save(); ctx.globalAlpha = clamp(this.zoneFade, 0, 1); ctx.fillStyle = '#fff6e2'; ctx.fillRect(0, 0, DW, DH); ctx.restore();
    }
    ctx.restore();
  }

  // ---------- 지도 렌더 ----------
  _drawMap(ctx) {
    const t = this.time;
    ctx.save();
    if (this.zoom) {
      const z = this.zoom, k = clamp(z.t / z.dur, 0, 1), e = k * k * (3 - 2 * k);
      const sc = 1 + 1.9 * e;
      ctx.translate(z.cx, z.cy); ctx.scale(sc, sc); ctx.translate(-z.cx, -z.cy);
    }
    // 섬 지도 그림
    const img = this.bgs.map;
    if (img) ctx.drawImage(img, 0, 0, DW, DH);
    else { ctx.fillStyle = '#7fd4e8'; ctx.fillRect(0, 0, DW, DH); }
    // 옅은 워밍 비네트
    const vg = ctx.createRadialGradient(640, 360, 340, 640, 360, 780);
    vg.addColorStop(0, 'rgba(255,250,235,0)'); vg.addColorStop(1, 'rgba(255,246,220,0.20)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, DW, DH);

    // 1) 현재 가는 길 — 길 위를 흐르는 점선 트레일
    const mc = this.mapCar;
    if (mc.driving && mc.route && mc.route.length > 1) {
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mc.route[0].x, mc.route[0].y);
      for (let i = 1; i < mc.route.length; i++) ctx.lineTo(mc.route[i].x, mc.route[i].y);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 12; ctx.setLineDash([]); ctx.stroke();
      ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = 6; ctx.setLineDash([14, 12]); ctx.lineDashOffset = -t * 46; ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }

    // 2) 구역 핀 6개 (도착지 핀은 살짝 커지고 별 반짝임)
    for (const z of V7_ZONES) {
      const p = PINS[z.id];
      const isDest = mc.to === z.id && mc.driving;
      const done = this.zoneMissionsDone.has(z.mission.id);
      const pulse = isDest ? 1 + 0.07 * Math.sin(t * 7) : 1;
      ctx.save();
      ctx.shadowColor = 'rgba(40,30,10,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
      ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.beginPath(); ctx.arc(p.x, p.y, (isDest ? 40 : 34) * pulse, 0, TAU); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = isDest ? '#fff3c4' : 'rgba(255,255,255,0.98)';
      ctx.strokeStyle = isDest ? '#f0a200' : (done ? '#59c66a' : '#8fc4e8'); ctx.lineWidth = isDest ? 7 : 5;
      ctx.beginPath(); ctx.arc(p.x, p.y, (isDest ? 33 : 28) * pulse, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.font = `${isDest ? 34 : 29}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(z.emoji, p.x, p.y + 2);
      // 이름표
      ctx.font = '900 22px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      const tw = Math.max(64, ctx.measureText(z.name).width + 24);
      const bx = clamp(p.x - tw / 2, 6, DW - tw - 6), by = clamp(p.y + (isDest ? 40 : 34), 6, DH - 38);
      ctx.shadowColor = 'rgba(40,30,10,0.28)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = 3;
      ctx.fillStyle = isDest ? '#fff7d6' : 'rgba(255,255,255,0.95)'; ctx.strokeStyle = isDest ? '#f0a200' : '#b8d8ee'; ctx.lineWidth = 3.5;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, tw, 32, 16); else ctx.rect(bx, by, tw, 32); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.stroke();
      ctx.fillStyle = '#5a3a1e'; ctx.fillText(z.name, bx + tw / 2, by + 17);
      if (done) { ctx.font = '20px system-ui, sans-serif'; ctx.fillText('⭐', p.x + 26, p.y - 26); }
      ctx.restore();
    }

    // 3) 길 위의 8방향 탐험차 (지도에서 ≤ 56px · 길 폭에 맞춤)
    const img2 = this.images[carDirKey(mc.angle)] || this.images.car_e;
    if (img2) {
      const ch = 54;   // 불투명 높이(설계 px)
      const asp = img2.naturalWidth / img2.naturalHeight;
      const drawH = ch / 0.98, drawW = drawH * asp;
      const bob = mc.driving ? Math.abs(Math.sin(t * 12)) * 2.5 : Math.sin(t * 2.2) * 1.2;
      ctx.save();
      ctx.fillStyle = 'rgba(30,40,20,0.28)';
      ctx.beginPath(); ctx.ellipse(mc.x, mc.y + 2, drawW * 0.36, 7, 0, 0, TAU); ctx.fill();
      ctx.translate(mc.x, mc.y - bob);
      ctx.drawImage(img2, -drawW / 2, -drawH * 0.99, drawW, drawH);
      ctx.restore();
    }
    ctx.restore();

    // 4) 전환 페이드 (줌인 순간 따뜻한 크림 + 반짝)
    if (this.mapFade > 0.001) {
      ctx.save(); ctx.globalAlpha = clamp(this.mapFade, 0, 1) * 0.96; ctx.fillStyle = '#fff6e2'; ctx.fillRect(0, 0, DW, DH); ctx.restore();
    }
  }

  _drawGroundFx(ctx) {
    const t = this.time;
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
    const drag = d.state === 'drag' ? d.drag : 0;
    const breath = Math.sin(t * 1.9) * 0.032;
    let scaleY = 1 + breath, scaleX = 1 - breath * 0.7;
    let extraY = d.def.fly ? Math.sin(t * 1.9) * 7 * m.s + d.def.fly * m.s : 0;
    let rot = 0, skewX = Math.sin(t * 1.35) * 0.028 + Math.sin(t * 3.1 + 0.7) * 0.008;
    if (d.state === 'idle') {
      const step = Math.abs(Math.sin(t * 2.6));
      const hop = Math.pow(Math.max(0, Math.sin(t * 0.9 + d.phase)), 6);
      extraY += (step * 7 + hop * 13) * m.s;
      rot += Math.sin(t * 2.6) * 0.04;
      skewX += Math.sin(t * 2.6 + 0.5) * 0.022;
    }
    if (drag > 0) {
      // 드래그 중: 손가락 위로 살짝 띄움 + 살짝 커진 원근 스케일 + 좌우 기울기
      extraY += 22 * m.s * drag;
      scaleX *= 1 + 0.07 * drag; scaleY *= 1 + 0.07 * drag;
      rot += Math.sin(t * 5) * 0.05 * drag;
    }
    if (greet) {
      const k = Math.max(0, 1 - ge / 2.4);
      const hop = Math.abs(Math.sin(ge * Math.PI * 4.0)) * 16 * k;
      extraY += hop * m.s;
      rot += Math.sin(ge * 8.0) * 0.05 * k;
      scaleY *= 1 + 0.05 * k * Math.abs(Math.sin(ge * 9));
      scaleX *= 1 - 0.03 * k * Math.abs(Math.sin(ge * 9));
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
    const mc = this.mapCar;
    return {
      assetsReady: this.assetsReady, frame: this.frame, time: +this.time.toFixed(2),
      mode: this.mode, paused: this.paused,
      zoneId: this.zone.id, zoneName: this.zone.name, zoneEmoji: this.zone.emoji, zoneIndex: this.zoneIdx, zoneGame: this.zone.mission.kind,
      zoneMission: this.zone.mission,
      zones: V7_ZONES.map((z) => ({ id: z.id, name: z.name, emoji: z.emoji, bg: z.bg, bgLoaded: !!this.bgs[z.id], kind: z.mission.kind, missionId: z.mission.id, pin: mapPin(z) })),
      visited: [...this.visited], zoneMissionsDone: [...this.zoneMissionsDone],
      fade: +this.zoneFade.toFixed(2),
      map: {
        loaded: !!this.bgs.map, driving: mc.driving, from: mc.from, to: mc.to, pin: mc.to,
        x: +mc.x.toFixed(1), y: +mc.y.toFixed(1), angle: +mc.angle.toFixed(3), dirKey: carDirKey(mc.angle),
        routeLen: mc.route ? mc.route.length : 0, routeS: +mc.routeS.toFixed(1), routeTotal: +mc.routeTotal.toFixed(1),
        zoom: this.zoom ? { t: +this.zoom.t.toFixed(2), target: this.zoom.target, cx: +this.zoom.cx.toFixed(1), cy: +this.zoom.cy.toFixed(1) } : null,
        fade: +this.mapFade.toFixed(2), taps: this.mapTaps, reroutes: this.reroutes, arrives: this.mapArrives,
        route: mc.route && mc.driving ? mc.route.map((p) => [+p.x.toFixed(1), +p.y.toFixed(1)]) : null,
      },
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
          id: d.kind, state: d.state, x: +d.x.toFixed(4), y: +d.y.toFixed(4), flip: d.flip, dragging: d.state === 'drag', drag: +((d.state === 'drag' ? d.drag : 0)).toFixed(2),
          settle: d.settle ? { t: +d.settle.t.toFixed(2), tx: +d.settle.tx.toFixed(3), ty: +d.settle.ty.toFixed(3) } : null,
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
      drag: this.drag ? { id: this.drag.dino.kind, moved: +this.drag.moved.toFixed(1) } : null,
      hornCount: this.hornCount, muted: this.muted,
    };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    try { if (this._audio && this._audio.close) this._audio.close(); } catch (_) { /* noop */ }
  }
}
