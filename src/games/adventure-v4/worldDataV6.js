// GAME 02 v6 — 공룡 자동차 대모험 2.5D 「새 공룡섬 자연지형 맵」 테스트 경로(#/adventure-v6-island) 월드 데이터 (2400 × 1600 px)
// v6: v4.1 본 경로(worldData.js / engine.js)는 그대로 두고, 이 파일은 별도 테스트 경로 전용 월드입니다.
// 중앙 시작 캠프에서 사방으로 뻗는 방사형 탐험 동선(폭포·바위산·화석 발굴지·정글·해변·구조 거점·초원·알 둥지).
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

export const APP_BUILD = '6.3.0-island';

export const WORLD = {
  w: 2400,
  h: 1600,
  horizonZ: 230,      // 이 선 위쪽(z<230)은 L1 원경(하늘·화산) 패럴랙스 밴드
  bounds: { x0: 56, x1: 2344, z0: 300, z1: 1560 },
  seaMargin: 74,
  cameraPad: 0,
  dinoEdgeMargin: { x: 170, zTop: 140, zBottom: 120, sea: 26 },
};

export const SCALE = {
  unitPx: 1,          // 1 월드 단위 = 1 px
  // v6.3: 시야 100%(1280×720 zoom 0.80 · 월드 뷰 1600×900) 유지 + 자동차 축소(화면 높이 약 14%) + 대표 공룡 확대(자동차 대비 2.0~2.1배)
  carHeight: 130,     // 자동차 스프라이트 높이(세계 px) — 100% 시야에서 화면 높이 약 101px(14.0%)
  carWidth: 156,      // 자동차 대략 폭(세계 px)
  targetCarScreenPct: { min: 12, max: 15, aim: 14 },   // 화면 높이 720px 기준 목표 %
  targetDinoCarRatio: { min: 2.0, max: 2.25 },         // 대표 공룡(트리케라·스테고·파라·브라키오·티라노 등) / 자동차 높이 비율
  dinoScale: 0.96,    // 공룡 공통 배율 (전 구역 동일)
  dinoBase: {         // 기준 높이(px) — SCALE.dinoScale 을 곱해 최종 높이. v6.3: 자동차 대비 약 2.0~2.1배로 확대
    brachio: 430, trike: 330, trex: 280, stego: 272, ptera: 285, para: 268, ankylo: 278, raptor: 265,
  },
  dinoAspect: {       // 스프라이트 가로/세로 비율 (에셋 실측 — 경계·화면 여유 계산용)
    brachio: 1.105, trike: 0.971, trex: 0.792, stego: 1.147, ptera: 1.651, para: 0.873, ankylo: 1.641, raptor: 0.953,
  },
};

// ---------- v6: 중앙 시작 캠프 / 방사형 동선 ----------
export const CAMP = { x: 1200, z: 860, r: 145 };   // 작은 탐험기지·전시대가 있는 중앙 시작 캠프
export const PLAZA = CAMP;                          // 엔진 지면 페인트 호환 이름
export const RING = { cx: CAMP.x, cz: CAMP.z };
export const ROAD_TRANSITION = 150;                 // 도로 전환(페이드) 구간 길이(px, 120~180)

export function ringRadius(a) { return 190 + 18 * Math.sin(2 * a + 0.4); }
export function ringPoint(a) {
  const r = ringRadius(a);
  return { x: RING.cx + r * Math.cos(a), z: RING.cz + r * Math.sin(a) };
}

// ---------- 해안선(동쪽 에메랄드 바다) ----------
export function shoreX(z) {
  return 2160 + 50 * Math.sin(z * 0.007 + 0.5) + 35 * Math.cos(z * 0.013);
}

// ---------- 강 (북서 폭포 → 계곡 나무다리 → 서쪽 숲) ----------
export const RIVER = {
  half: 42,
  waterfall: { x: 540, z: 252 },
  pts: [[540, 150], [540, 235], [538, 320], [536, 410], [534, 490], [520, 545], [478, 590], [400, 625], [290, 650], [160, 668], [16, 685]],
};

// ---------- 도로 (v6.1: 구불구불한 주 탐험 루프 + 지름길 3개 + 보상형 샛길 2개) ----------
// v6.3: 아스팔트 0% — 캠프 앞 camp_st 도 흙길(dirt)로 전환. kind: gravel(자갈길) · dirt(흙길) · sandroad(모래길) (asphalt 는 더 이상 쓰지 않음)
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

// v6.1: 직선 방사형 10개 도로 → 「구불구불한 주 탐험 루프(재질별 6구간) + 지름길 3개 + 보상형 샛길 2개」
//  - 주 탐험 루프: camp_st(아스팔트 아치) → loop_nw(숲·폭포 계곡) → loop_rock(바위산 동굴·화석 발굴지)
//                  → loop_beach(야자수 해변·알 둥지) → loop_south(초원·구조 거점) → loop_jungle(정글 숲길) → camp_st
//  - 지름길: shortcut_meadow(캠프↔초원) · shortcut_east(캠프↔해변) · nw(정글↔폭포 계곡, 나무다리 2개)
//  - 보상형 샛길(막다른 길): spur_fossil(화석 발굴 구덩이) · spur_nest(알 둥지 모래 언덕)
const _roadsDef = [
  { id: 'camp_st', kind: 'dirt', role: 'drive', label: '🚙 캠프 광장 흙길', width: 104, closed: false,
    ctrl: [[988, 774], [1050, 712], [1120, 676], [1200, 663], [1280, 676], [1352, 712], [1414, 774]] },
  // ----- 주 탐험 루프 (6구간) -----
  { id: 'loop_nw', kind: 'dirt', role: 'trail', label: '🥾 폭포 계곡 숲길', width: 96, closed: false,
    ctrl: [[988, 774], [920, 706], [845, 648], [770, 596], [700, 548], [638, 505], [596, 452], [576, 392], [578, 340], [622, 318], [694, 322], [768, 342], [828, 372], [890, 408], [950, 432], [1010, 446], [1070, 450]] },
  { id: 'loop_rock', kind: 'gravel', role: 'trail', label: '🪨 바위산·화석 자갈길', width: 96, closed: false,
    ctrl: [[1070, 450], [1136, 446], [1204, 440], [1272, 444], [1340, 455], [1410, 452], [1478, 438], [1548, 426], [1592, 455], [1618, 492], [1662, 515], [1712, 520], [1764, 524], [1812, 534], [1848, 542], [1872, 548]] },
  { id: 'loop_beach', kind: 'sandroad', role: 'beach', label: '🏖️ 해변·알 둥지 모래길', width: 96, closed: false,
    ctrl: [[1872, 548], [1920, 588], [1958, 648], [1988, 718], [2000, 790], [1986, 850], [1950, 896], [1900, 930], [1880, 942], [1940, 976], [1998, 1012], [2028, 1072], [2034, 1132], [2010, 1192], [1960, 1252], [1902, 1300], [1852, 1348], [1810, 1380]] },
  { id: 'loop_south', kind: 'dirt', role: 'trail', label: '🌾 초원·구조 거점 흙길', width: 100, closed: false,
    ctrl: [[1810, 1380], [1742, 1420], [1662, 1450], [1580, 1470], [1500, 1480], [1432, 1450], [1380, 1412], [1335, 1390], [1280, 1372], [1212, 1396], [1140, 1400], [1062, 1380], [1000, 1345], [950, 1322], [890, 1312], [825, 1318], [760, 1336], [700, 1352], [620, 1362], [540, 1358], [460, 1348], [380, 1338], [305, 1322]] },
  { id: 'loop_jungle', kind: 'dirt', role: 'trail', label: '🌳 정글 숲길', width: 96, closed: false,
    ctrl: [[305, 1322], [246, 1312], [190, 1284], [166, 1225], [168, 1160], [205, 1100], [265, 1076], [332, 1078], [386, 1070], [440, 1040], [490, 1000], [530, 960], [560, 900], [600, 862], [656, 850], [712, 864], [772, 872], [834, 858], [892, 824], [944, 792], [988, 774]] },
  // ----- 지름길 3개 -----
  { id: 'shortcut_meadow', kind: 'dirt', role: 'trail', label: '🌾 초원 지름길', width: 96, closed: false,
    ctrl: [[1200, 1015], [1205, 1072], [1205, 1130], [1188, 1198], [1164, 1268], [1152, 1330], [1170, 1388], [1210, 1398]] },
  { id: 'shortcut_east', kind: 'dirt', role: 'trail', label: '🦴 해변 지름길', width: 96, closed: false,
    ctrl: [[1414, 774], [1452, 826], [1512, 858], [1580, 878], [1660, 896], [1740, 914], [1820, 932], [1882, 941]] },
  { id: 'nw', kind: 'dirt', role: 'trail', label: '🥾 폭포 계곡 지름길(나무다리)', width: 96, closed: false,
    ctrl: [[530, 960], [458, 896], [392, 836], [332, 764], [300, 716], [290, 676], [289, 640], [289, 604], [302, 574], [346, 540], [398, 506], [455, 491], [515, 488], [534, 489], [585, 497], [636, 513], [690, 548]] },
  // ----- 보상형 샛길 2개 (막다른 길) -----
  { id: 'spur_fossil', kind: 'gravel', role: 'trail', label: '🦴 화석 구덩이 샛길', width: 92, closed: false,
    ctrl: [[1828, 536], [1876, 517], [1917, 493], [1946, 465], [1962, 440]] },
  { id: 'spur_nest', kind: 'sandroad', role: 'beach', label: '🥚 알 둥지 샛길', width: 92, closed: false,
    ctrl: [[1844, 1356], [1888, 1392], [1920, 1432], [1954, 1466], [1988, 1492]] },
];

// 도로 종류 → 주행 표면(타이어 자국·먼지 색) 매핑. gravel 은 흙길, sandroad 는 모래 표면.
export const SURF_MAP = { asphalt: 'asphalt', dirt: 'dirt', gravel: 'dirt', sandroad: 'sand', boardwalk: 'boardwalk' };

const ROAD_TINT = { asphalt: '#8a8f9a', dirt: '#d1a066', gravel: '#c2b69f', sandroad: '#efd9a2', boardwalk: '#d8a66a' };
// 두 재질색을 섞어 이음매 양쪽이 같은 중간색으로 만나게 (dirt → 중간색 → gravel 처럼 연속 그라데이션)
function _mixHex(a, b, t = 0.5) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

export const ROADS = _roadsDef.map((r) => {
  const pts = catmullRom(r.ctrl, 9, r.closed);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const transition = r.closed ? 0 : Math.min(ROAD_TRANSITION, Math.round(len * 0.24)); // 짧은 길은 양 끝 전환이 겹치지 않게 비율 제한
  const blendKind = r.kind === 'sandroad' ? 'sand' : 'dirt';
  return { id: r.id, kind: r.kind, role: r.role, label: r.label, width: r.width, closed: r.closed, pts, cum, len, transition, blendKind };
});

// v6.1: 도로 끝단이 다른 도로와 이어지는지(합류·교차) 판정 — 곡선 루프가 끊겨 보이지 않게.
//  - 같은 재질 이음: 페이드 없음 (이음매가 그대로 이어짐)
//  - 다른 재질 이음: 상대 도로 재질색으로 페이드 (잔디 포기 없음) + 표면 전환 판정은 상대 재질
//  - 막다른 끝(보상형 샛길 끝): 기존처럼 잔디/모래로 페이드
function _roadEndDist(pt, road) {
  const pts = road.pts, n = pts.length, limit = road.closed ? n : n - 1;
  let bd = Infinity;
  for (let i = 0; i < limit; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    let t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dz) / l2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(pt[0] - (a[0] + dx * t), pt[1] - (a[1] + dz * t));
    if (d < bd) bd = d;
  }
  return bd;
}
for (const road of ROADS) {
  road.joins = [true, false].map((atStart) => {
    if (road.closed) return null;
    const end = atStart ? road.pts[0] : road.pts[road.pts.length - 1];
    let best = null;
    for (const o of ROADS) {
      if (o.id === road.id) continue;
      const d = _roadEndDist(end, o);
      if (!best || d < best.d) best = { d, other: o };
    }
    if (best && best.d <= (road.width + best.other.width) * 0.5 * 0.85) {
      const o = best.other;
      return {
        road: o.id, kind: o.kind, dist: +best.d.toFixed(1), sameKind: o.kind === road.kind,
        blendKind: o.kind === 'sandroad' ? 'sand' : o.kind === 'asphalt' ? 'asphalt' : 'dirt',
        tint: _mixHex(ROAD_TINT[road.kind] || ROAD_TINT.dirt, ROAD_TINT[o.kind] || ROAD_TINT.dirt, 0.5),
      };
    }
    return null;
  });
  road.transStart = !!road.transition && (!road.joins[0] || !road.joins[0].sameKind);
  road.transEnd = !!road.transition && (!road.joins[1] || !road.joins[1].sameKind);
}

// 점 (x,z) 에서 가장 가까운 도로 중심선까지의 거리와 도로 정보.
// v6.1: 도로 종류 · 끝 전환 구간(transition px) 여부 · 바깥/이음 재질(blendKind)을 함께 돌려줍니다.
export function nearestRoad(x, z) {
  let best = { dist: Infinity, road: null, px: 0, pz: 0, kind: null, role: null, half: 0, s: 0, len: 0, endDist: Infinity, transition: false, blendKind: 'dirt' };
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
      if (d < best.dist) {
        const segLen = Math.sqrt(l2);
        const s = (road.cum ? road.cum[i] : 0) + segLen * t;
        const endDist = road.closed ? Infinity : Math.min(s, road.len - s);
        const nearStart = !road.closed && road.transStart && s < road.transition;
        const nearEnd = !road.closed && road.transEnd && (road.len - s) < road.transition;
        const inTrans = !!(nearStart || nearEnd);
        let bk = road.blendKind || 'dirt';
        if (inTrans) {
          const j = nearStart ? road.joins[0] : road.joins[1];
          if (j && !j.sameKind) bk = j.blendKind;
        }
        best = {
          dist: d, road: road.id, px, pz, kind: road.kind, role: road.role, half: road.width / 2,
          s, len: road.len || 0, endDist, transition: inTrans, blendKind: bk,
        };
      }
    }
  }
  return best;
}

// ---------- v6.1: 캠프 2.5D 소품 (무료 자동화 파이프라인 — 모닥불·통나무 의자). 기존 평면 도형 대체 ----------
//  캠프 한가운데 모닥불을 두고 양옆·뒤에 통나무 의자 3개. 시작 차는 캠프 남쪽 입구에서 모닥불을 바라봅니다.
export const CAMP_ITEMS = [
  { id: 'fire', kind: 'campfire', x: 1202, z: 836, h: 116 },
  { id: 'seat1', kind: 'logseat', x: 1108, z: 872, h: 64, flip: false },
  { id: 'seat2', kind: 'logseat', x: 1296, z: 872, h: 64, flip: true },
  { id: 'seat3', kind: 'logseat', x: 1272, z: 798, h: 58, flip: true },
];

// ---------- 시작 위치: 중앙 시작 캠프 남쪽 입구, 민트·노랑 탐험차가 캠프 안쪽(왼쪽 위 3/4)을 바라보고 출발 ----------
export const START = { x: 1200, z: 1022, heading: (315 * Math.PI) / 180 };

// ---------- 건물 4채 (남서 구조 거점에 병원·소방·공작소, 북동 화석 발굴지 입구에 연구소) ----------
export const BUILDINGS = [
  {
    id: 'hospital', name: '병원', emoji: '🏥', sprite: 'bldg_hospital', x: 340, z: 1258, h: 300,
    hit: { type: 'rect', dx: 0, dz: -48, hw: 112, hh: 44, corner: 26 },
    interact: { x: 340, z: 1346, r: 108, emoji: '💖', kind: 'heal', badge: '💖 병원', message: '💖 회복!' },
  },
  {
    id: 'garage', name: '공작소', emoji: '🛠️', sprite: 'bldg_garage', x: 800, z: 1250, h: 310,
    hit: { type: 'rect', dx: 0, dz: -50, hw: 150, hh: 46, corner: 28 },
    interact: { x: 800, z: 1338, r: 110, emoji: '🌈', kind: 'tuning', badge: '🌈 공작소', message: '🌈 튜닝!' },
  },
  {
    id: 'fire', name: '소방서', emoji: '🚒', sprite: 'bldg_fire', x: 560, z: 1258, h: 285,
    hit: { type: 'rect', dx: 0, dz: -46, hw: 84, hh: 44, corner: 24 },
    interact: { x: 560, z: 1346, r: 108, emoji: '💦', kind: 'water', badge: '💦 소방서', message: '💦 물대포!' },
  },
  {
    id: 'lab', name: '연구소', emoji: '🔬', sprite: 'bldg_lab', x: 1740, z: 450, h: 265,
    hit: { type: 'rect', dx: 0, dz: -48, hw: 100, hh: 46, corner: 26 },
    interact: { x: 1740, z: 538, r: 105, emoji: '🔬', kind: 'lab', badge: '🔬 연구소', message: '🔬 스티커!' },
  },
];

// ---------- 자연/지형 소품 (v4.1 2.5D 스프라이트 재사용 + v6 자동 생성 장식 2종) ----------
export const PROP_KINDS = {
  tree_sakura: { h: 235, hit: { type: 'circle', r: 14, dz: -4 }, canopy: 0.34 },
  tree_green: { h: 215, hit: { type: 'circle', r: 13, dz: -4 }, canopy: 0.32 },
  tree_palm: { h: 245, hit: { type: 'circle', r: 9, dz: -3 }, canopy: 0.26 },
  flowers: { h: 72, hit: null },
  bush: { h: 100, hit: null, canopy: 0.30 },
  rock: { h: 108, hit: { type: 'circle', r: 34, dz: -10 } },
  mossrock: { h: 132, hit: { type: 'circle', r: 40, dz: -12 } },      // v6 새 장식: 이끼 바위 (무료 자동 생성)
  fossilrock: { h: 126, hit: { type: 'circle', r: 38, dz: -10 } },    // v6 새 장식: 화석 바위 (무료 자동 생성)
  cave: { h: 240, hit: { type: 'rect', dz: -62, hw: 150, hh: 52, corner: 30 } },
  waterfall: { h: 310, hit: { type: 'circle', r: 90, dz: -70 } },
  fence: { h: 78, hit: { type: 'capsule', halfLen: 56, r: 11 } },
  bridge: { h: 118, hit: null },
};

const _propsExplicit = [
  // --- 중앙 시작 캠프 주변 (도로·전시대 자리 비움, 꽃·덤불은 충돌 없는 장식) ---
  { id: 'csk1', kind: 'tree_sakura', x: 995, z: 620 },
  { id: 'csk2', kind: 'tree_sakura', x: 1620, z: 760 },

  // --- 서쪽 울창한 정글 (나무 줄기만 작은 원) ---
  { id: 'jg01', kind: 'tree_green', x: 140, z: 640 },
  { id: 'jg02', kind: 'tree_green', x: 180, z: 590 },
  { id: 'jg03', kind: 'tree_green', x: 120, z: 800 },
  { id: 'jg04', kind: 'tree_green', x: 150, z: 920 },
  { id: 'jg05', kind: 'tree_green', x: 120, z: 1060 },
  { id: 'jg06', kind: 'tree_green', x: 110, z: 1120 },
  { id: 'jg07', kind: 'tree_green', x: 430, z: 740 },
  { id: 'jg08', kind: 'tree_green', x: 420, z: 640 },
  { id: 'jg09', kind: 'tree_green', x: 480, z: 760 },
  { id: 'jg10', kind: 'tree_green', x: 450, z: 800 },
  { id: 'jg11', kind: 'tree_green', x: 290, z: 930 },
  { id: 'jg12', kind: 'tree_green', x: 620, z: 700 },
  { id: 'jg13', kind: 'tree_green', x: 680, z: 780 },
  { id: 'jg14', kind: 'tree_green', x: 560, z: 800 },
  { id: 'jg15', kind: 'tree_green', x: 500, z: 1120 },
  { id: 'jg16', kind: 'tree_green', x: 660, z: 1080 },
  { id: 'jg17', kind: 'tree_green', x: 620, z: 1130 },
  { id: 'jg18', kind: 'tree_green', x: 270, z: 985 },
  { id: 'jfl1', kind: 'flowers', x: 360, z: 900 },
  { id: 'jfl2', kind: 'flowers', x: 600, z: 1060 },
  { id: 'jbs1', kind: 'bush', x: 450, z: 880 },
  { id: 'jbs2', kind: 'bush', x: 760, z: 1060 },
  { id: 'jbs3', kind: 'bush', x: 300, z: 720 },
  { id: 'jms1', kind: 'mossrock', x: 210, z: 860 },

  // --- 북서 폭포 계곡 ---
  { id: 'wf1', kind: 'waterfall', x: 540, z: 252 },
  { id: 'br1', kind: 'bridge', x: 534, z: 537, rot: 0.0 },
  { id: 'vw1', kind: 'rock', x: 470, z: 310 },
  { id: 'vw2', kind: 'rock', x: 385, z: 360 },
  { id: 'vw3', kind: 'mossrock', x: 300, z: 430 },
  { id: 'vg1', kind: 'tree_green', x: 875, z: 325 },
  { id: 'vg2', kind: 'tree_green', x: 820, z: 470 },
  { id: 'vg3', kind: 'tree_green', x: 720, z: 255 },
  { id: 'vfl1', kind: 'flowers', x: 700, z: 440 },
  { id: 'vfl2', kind: 'flowers', x: 800, z: 540 },

  // --- 북쪽 바위산·동굴 ---
  { id: 'cave1', kind: 'cave', x: 1210, z: 380 },
  { id: 'rk01', kind: 'rock', x: 980, z: 350 },
  { id: 'rk02', kind: 'rock', x: 1470, z: 545 },
  { id: 'rk03', kind: 'rock', x: 960, z: 545 },
  { id: 'rk04', kind: 'rock', x: 880, z: 530 },
  { id: 'rk05', kind: 'rock', x: 1495, z: 300 },
    { id: 'rms1', kind: 'mossrock', x: 1400, z: 295 },
  
  // --- 북동 화석 발굴지 ---
  { id: 'fr1', kind: 'fossilrock', x: 2060, z: 360 },
  { id: 'fr2', kind: 'fossilrock', x: 1590, z: 330 },
  { id: 'fr3', kind: 'fossilrock', x: 1680, z: 790 },
  { id: 'fr4', kind: 'rock', x: 1600, z: 600 },
  { id: 'fms1', kind: 'mossrock', x: 1790, z: 650 },

  // --- 남쪽 넓은 초원 서식지 ---
  { id: 'mtg1', kind: 'tree_green', x: 860, z: 1470 },
  { id: 'mtg2', kind: 'tree_green', x: 1410, z: 1540 },
  { id: 'mtg3', kind: 'tree_sakura', x: 760, z: 1530 },
  { id: 'mtg4', kind: 'tree_green', x: 1000, z: 1550 },
  { id: 'mms1', kind: 'mossrock', x: 985, z: 1505 },
  { id: 'mms2', kind: 'mossrock', x: 1450, z: 1310 },
  { id: 'mrk1', kind: 'rock', x: 1530, z: 1350 },
  { id: 'mfl1', kind: 'flowers', x: 1080, z: 1250 },
  { id: 'mfl2', kind: 'flowers', x: 1290, z: 1290 },
  { id: 'mfl3', kind: 'flowers', x: 1100, z: 1440 },
  { id: 'mfl4', kind: 'flowers', x: 1280, z: 1480 },
  { id: 'mfl5', kind: 'flowers', x: 1400, z: 1220 },
  { id: 'mfl6', kind: 'flowers', x: 1240, z: 1540 },
  { id: 'mbs1', kind: 'bush', x: 1040, z: 1160 },
  { id: 'mbs2', kind: 'bush', x: 1360, z: 1330 },
  { id: 'mbs3', kind: 'bush', x: 1130, z: 1530 },

  // --- 남서 구조 거점 주변 ---
  { id: 'rtg1', kind: 'tree_green', x: 105, z: 1310 },
  { id: 'rtg2', kind: 'tree_green', x: 220, z: 1450 },
  { id: 'rtg3', kind: 'tree_green', x: 460, z: 1470 },
  { id: 'rtg4', kind: 'tree_sakura', x: 680, z: 1490 },
  { id: 'rfl1', kind: 'flowers', x: 250, z: 1340 },
  { id: 'rfl2', kind: 'flowers', x: 700, z: 1400 },
  { id: 'rbs1', kind: 'bush', x: 330, z: 1440 },
  { id: 'rms2', kind: 'mossrock', x: 520, z: 700 },

  // --- 동쪽 야자수 해변 ---
  { id: 'bp1', kind: 'tree_palm', x: 2122, z: 220 },
  { id: 'bp2', kind: 'tree_palm', x: Math.round(shoreX(400) - 48), z: 400 },
  { id: 'bp3', kind: 'tree_palm', x: Math.round(shoreX(580) - 48), z: 580 },
  { id: 'bp4', kind: 'tree_palm', x: 2046, z: 640 },
  { id: 'bp5', kind: 'tree_palm', x: Math.round(shoreX(780) - 48), z: 780 },
  { id: 'bp6', kind: 'tree_palm', x: Math.round(shoreX(880) - 44), z: 880 },
  { id: 'bp7', kind: 'tree_palm', x: Math.round(shoreX(1080) - 48), z: 1080 },
  { id: 'bp8', kind: 'tree_palm', x: Math.round(shoreX(1200) - 30), z: 1200 },
  { id: 'bp9', kind: 'tree_palm', x: Math.round(shoreX(1340) - 48), z: 1340 },
  { id: 'bp10', kind: 'tree_palm', x: Math.round(shoreX(1460) - 48), z: 1460 },
  { id: 'bfl1', kind: 'flowers', x: 1920, z: 772 },
  { id: 'bfl2', kind: 'flowers', x: 1700, z: 1010 },
  { id: 'bbs1', kind: 'bush', x: 1900, z: 1100 },
  { id: 'bms1', kind: 'mossrock', x: 1780, z: 780 },
  { id: 'brk1', kind: 'rock', x: 2120, z: 760 },

  // --- 남동 해변 알 둥지 ---
  { id: 'ntg1', kind: 'tree_palm', x: 1730, z: 1520 },
  { id: 'nfl1', kind: 'flowers', x: 1880, z: 1510 },
  { id: 'nms1', kind: 'mossrock', x: 1650, z: 1330 },
];

export const PROPS = _propsExplicit;

export function bridgeDeckCenter(p = PROPS.find((q) => q.kind === 'bridge')) {
  const k = PROP_KINDS.bridge;
  return { x: p.x, z: +(p.z - k.h * 0.40).toFixed(1) };
}
export const DINO_DEFS = [
  {
    id: 'brachio', name: '브라키오사우루스', nick: '브라키오', emoji: '🦕', mode: 'glb', glb: 'brachio', voiceKey: 'greet_brachio',
    home: { x: 740, z: 444 }, h: Math.round(SCALE.dinoBase.brachio * SCALE.dinoScale), greetRadius: 195, lookRadius: 360, hornRadius: 430,
    hover: 0, idleFlip: false, tint: '#37b26b',
    greetStyle: 'neckSway', greetShout: '길쭉 목 인사~', greetLine: '안녕!',
  },
  {
    id: 'trike', name: '트리케라톱스', nick: '트리케라', emoji: '🦖', mode: 'glb', glb: 'trike', voiceKey: 'greet_trike',
    home: { x: 1345, z: 1120 }, h: Math.round(SCALE.dinoBase.trike * SCALE.dinoScale), greetRadius: 150, lookRadius: 340, hornRadius: 400,
    hover: 0, idleFlip: false, tint: '#e0622e',
    greetStyle: 'stomp', greetShout: '쿵쿵! 뿔 인사!', greetLine: '안녕!',
  },
  {
    id: 'trex', name: '티라노사우루스', nick: '티라노', emoji: '🦖', mode: 'sprite', sprite: 'dino_trex', voiceKey: 'name_trex',
    home: { x: 560, z: 1020 }, h: Math.round(SCALE.dinoBase.trex * SCALE.dinoScale), greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 0, idleFlip: true, tint: '#e0764a',
    greetStyle: 'roarBounce', greetShout: '으르렁! 안녕!', greetLine: '안녕!',
  },
  {
    id: 'stego', name: '스테고사우루스', nick: '스테고', emoji: '🦕', mode: 'sprite', sprite: 'dino_stego', voiceKey: 'name_stego',
    home: { x: 1310, z: 1300 }, h: Math.round(SCALE.dinoBase.stego * SCALE.dinoScale), greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#3fa0a6',
    greetStyle: 'tailSway', greetShout: '살랑살랑~', greetLine: '안녕!',
  },
  {
    id: 'ptera', name: '프테라노돈', nick: '프테라', emoji: '🪽', mode: 'sprite', sprite: 'dino_ptera', voiceKey: 'name_ptero',
    home: { x: 1355, z: 545 }, h: Math.round(SCALE.dinoBase.ptera * SCALE.dinoScale), greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 34, idleFlip: true, tint: '#5c9ef0',
    greetStyle: 'airLoop', greetShout: '끼룩! 빙글빙글~', greetLine: '안녕!',
  },
  {
    id: 'para', name: '파라사우롤로푸스', nick: '파라', emoji: '🦕', mode: 'sprite', sprite: 'dino_para', voiceKey: 'name_parasaur',
    home: { x: 955, z: 1420 }, h: Math.round(SCALE.dinoBase.para * SCALE.dinoScale), greetRadius: 160, lookRadius: 300, hornRadius: 360,
    hover: 0, idleFlip: true, tint: '#e8b23a',
    greetStyle: 'happyHop', greetShout: '신나게 폴짝!', greetLine: '안녕!',
  },
  {
    id: 'ankylo', name: '안킬로사우루스', nick: '안킬로', emoji: '🦕', mode: 'sprite', sprite: 'dino_ankylo', voiceKey: 'name_ankylo',
    home: { x: 1560, z: 522 }, h: Math.round(SCALE.dinoBase.ankylo * SCALE.dinoScale), greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#b07a45',
    greetStyle: 'spin', greetShout: '빙글빙글!', greetLine: '안녕!',
  },
  {
    id: 'raptor', name: '벨로키랍토르', nick: '벨로키', emoji: '🦖', mode: 'sprite', sprite: 'dino_raptor', voiceKey: 'name_veloci',
    home: { x: 800, z: 800 }, h: Math.round(SCALE.dinoBase.raptor * SCALE.dinoScale), greetRadius: 155, lookRadius: 290, hornRadius: 350,
    hover: 0, idleFlip: true, tint: '#7abf48',
    greetStyle: 'rapidHop', greetShout: '깡총깡총!', greetLine: '안녕!',
  },
];

export const GREET_TIME = 2.7;
export const GREET_COOLDOWN = 4.2;
export const GREET_BOUNCE_HZ = 3.6;     // (참고) 기본 깡총 리듬
export const WANDER_RADIUS = 48;        // v6.3: 대기 중 배회 반경 확대(생동감 — 천천히 두리번거리며 걷는다)

// 공룡↔자동차 상호작용은 장애물과 완전 별도! (부딪혀 튕기거나 끼지 않음)
export const INTERACTION = {
  dinoBlocksCar: false,
  nearGreet: true,
  hornBypassCooldown: true,
  hornRingRadius: 260,
};

// ---------- v5.1/v6: 내가 색칠한 공룡 전시대 자리 (시작 캠프 바깥 잔디 띠) ----------
// 캠프에서 뻗은 방사형 길 사이의 빈 잔디 자리 6곳 (auditExhibits 로 자동 점검)
export const EXHIBIT_SLOTS = [
  { id: 'ex1', x: 1095, z: 560, flip: false },   // 캠프 북서 (캠프 주차 아치 바깥 잔디)
  { id: 'ex2', x: 1365, z: 574, flip: true },    // 캠프 북동 (주차 아치·해변 지름길 사이 잔디)
  { id: 'ex3', x: 1205, z: 545, flip: false },   // 캠프 북쪽 (주차 아치 바로 위 잔디 — 빈 안내 이젤 자리)
  { id: 'ex4', x: 1510, z: 973, flip: true },    // 캠프 남동 (해변 지름길 남쪽 잔디)
  { id: 'ex5', x: 1339, z: 1159, flip: true },   // 캠프 남쪽 (초원 지름길 옆 잔디)
  { id: 'ex6', x: 901, z: 999, flip: false },    // 캠프 남서 (정글 숲길 옆 잔디)
];
export const EXHIBIT_MAX = EXHIBIT_SLOTS.length;
export const EXHIBIT_REACT = 1.6;
export const EXHIBIT_NEAR_RADIUS = 118;
export const EXHIBIT_TAP_PAD = 62;

// ---------- v6 미니게임 영구 반영 위치 (v4 좌표와 독립) ----------
export const V6_HOUSE = { x: 1610, z: 1050, h: 252 };                                  // B-3 공룡 집 — 캠프 남동 잔디
export const V6_BRIDGE = { x: 290, z: 618, deckZ: 650, h: 236, sprite: 'v51_bridge_west', rot: 1.44 }; // B-4 새 다리 — 서쪽 강 하류
export const V6_DECOR_PADS = [
  { pad: 0, x: 1440, z: 630 },
  { pad: 1, x: 1411, z: 937 },
  { pad: 2, x: 1330, z: 1045 },
  { pad: 3, x: 996, z: 955 },
];

// ---------- 황금 별 10개 (방사형 탐험 코스) ----------
export const STARS = [
  { id: 1, x: 1205, z: 1120, hint: '초원 지름길' },
  { id: 2, x: 840, z: 890, hint: '정글 숲길 입구' },
  { id: 3, x: 510, z: 980, hint: '정글 오솔길' },
  { id: 4, x: 638, z: 512, hint: '폭포 계곡길' },
  { id: 5, x: 425, z: 496, hint: '나무다리 건너' },
  { id: 6, x: 1130, z: 447, hint: '바위산 자갈길' },
  { id: 7, x: 1204, z: 440, hint: '바위산 동굴 앞' },
  { id: 8, x: 1958, z: 443, hint: '화석 구덩이' },
  { id: 9, x: 1880, z: 942, hint: '야자수 해변' },
  { id: 10, x: 1985, z: 1489, hint: '알 둥지 샛길' },
];
export const STAR_TOTAL = STARS.length;
export const STAR_RADIUS = 64;
export const STAR_HOVER = 26;

// ---------- 숨은 공룡 알 3개 (정글·폭포 계곡·화석 발굴지의 큰 발자국을 따라가면 발견!) ----------
export const EGGS = [
  { id: 'egg1', x: 740, z: 800, hint: '정글 숲길 곁', baby: '아기 트리케라', emoji: '🐣', shell: '#8fe3a1', voiceKey: 'greet_trike', line: '톡! 아기 트리케라' },
  { id: 'egg2', x: 440, z: 425, hint: '폭포 계곡 새 둥지', baby: '아기 스테고', emoji: '🐣', shell: '#7cc8ea', voiceKey: 'name_stego', line: '톡! 아기 스테고' },
  { id: 'egg3', x: 1865, z: 662, hint: '화석 발굴지 모래 구덩이', baby: '아기 파라', emoji: '🐣', shell: '#f4cf6a', voiceKey: 'name_parasaur', line: '톡! 아기 파라' },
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

// ---------- 구역(탐험 기록용) — 9개 자연 구역 (발견 순서: 캠프 → 정글/초원 → 폭포/바위산/화석 → 해변/알 둥지/구조 거점) ----------
export const ZONES = [
  { id: 'camp', emoji: '🏕️', name: '시작 캠프', mx: 1200, mz: 860, order: 1 },
  { id: 'meadow', emoji: '🌾', name: '초원', mx: 1220, mz: 1330, order: 2 },
  { id: 'jungle', emoji: '🌳', name: '정글', mx: 430, mz: 900, order: 2 },
  { id: 'waterfall', emoji: '💦', name: '폭포', mx: 530, mz: 470, order: 3 },
  { id: 'rocky', emoji: '⛰️', name: '바위산', mx: 1210, mz: 450, order: 3 },
  { id: 'fossil', emoji: '🦴', name: '화석', mx: 1850, mz: 470, order: 3 },
  { id: 'beach', emoji: '🏖️', name: '해변', mx: 2040, mz: 980, order: 4 },
  { id: 'nest', emoji: '🥚', name: '알 둥지', mx: 1900, mz: 1440, order: 4 },
  { id: 'rescue', emoji: '🏥', name: '구조대', mx: 600, mz: 1300, order: 4 },
];
export const ZONE_TOTAL = ZONES.length;
export function zoneInfo(id) { return ZONES.find((z) => z.id === id); }

// v6 구역 → 4대 미니게임 바로 열기 배지 (v4 ZONE_GAME 과 별도)
// v6.2: 한 구역에 배지 2개까지 — 캠프·구조대에서 A(구조대)와 함께 B(공룡 마을 건설 · 5개 미션)도 바로 열기
export const V6_ZONE_GAME = {
  camp: ['rescue', 'build'], rescue: ['rescue', 'build'],
  meadow: ['versus'], beach: ['versus'],
  jungle: ['explore'], waterfall: ['explore'], rocky: ['explore'], fossil: ['explore'], nest: ['explore'],
};
// 구역 id → 미니게임 id 배열 (문자열로 적어 둔 예전 형식도 그대로 허용)
export function zoneGames(zoneId) {
  const v = V6_ZONE_GAME[zoneId];
  if (!v) return [];
  return Array.isArray(v) ? v.slice() : [v];
}

export function zoneFor(x, z) {
  if (Math.hypot(x - CAMP.x, z - CAMP.z) < 215) return zoneInfo('camp');
  if (Math.hypot(x - 530, z - 470) < 235) return zoneInfo('waterfall');
  if (x >= 930 && x < 1560 && z < 570) return zoneInfo('rocky');
  if (x >= 1560 && x < 2010 && z < 690) return zoneInfo('fossil');
  if (Math.hypot(x - 600, z - 1300) < 340) return zoneInfo('rescue');
  if (x < 860 && z >= 560 && z < 1330) return zoneInfo('jungle');
  if (x > 1860 && z >= 600 && z < 1180) return zoneInfo('beach');
  if (z >= 1050) {
    if (x > 1700 && z > 1180) return zoneInfo('nest');
    return zoneInfo('meadow');
  }
  return zoneInfo('meadow');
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

  // 8) 나무다리 정렬: 다리 중앙이 폭포 계곡길(nw) 위 + 도로 방향과 나란함
  const bridge = PROPS.find((p) => p.kind === 'bridge');
  const deck = bridgeDeckCenter(bridge);
  const bnr = nearestRoad(deck.x, deck.z);
  let bridgeOk = false;
  if (bnr.road === 'nw' && bnr.dist <= 14) {
    // 교차점 근처 도로 방향
    const pts = ROADS.find((r) => r.id === 'nw').pts;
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
    problems.push(`나무다리 중앙(${deck.x},${deck.z})이 폭포 계곡길(nw) 위가 아님 (road=${bnr.road}, dist=${bnr.dist.toFixed(1)})`);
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
// v6: 전시대 자리 자동 점검 — 도로·장애물·꾸미기 자리·꽃밭과 겹치지 않는 잔디 띠인지
export function auditExhibits() {
  const shapes = shapeList();
  const decorPads = V6_DECOR_PADS.map((p) => [p.x, p.z]);
  const out = [];
  const problems = [];
  for (const s of EXHIBIT_SLOTS) {
    const nr = nearestRoad(s.x, s.z);
    const gap = nr.dist - nr.half;
    const cl = clearanceAt(s.x, s.z, shapes).d;
    const plazaGap = Math.hypot(s.x - CAMP.x, s.z - CAMP.z) - CAMP.r;
    let padGap = Infinity;
    for (const p of decorPads) padGap = Math.min(padGap, Math.hypot(s.x - p[0], s.z - p[1]));
    let flowerGap = Infinity;
    for (const p of PROPS) if (p.kind === 'flowers' || p.kind === 'bush') flowerGap = Math.min(flowerGap, Math.hypot(s.x - p.x, s.z - p.z));
    const ok = gap >= 34 && cl >= 24 && padGap >= 70 && flowerGap >= 55 && s.x > 150 && s.x < 2250;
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
