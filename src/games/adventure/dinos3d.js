// GAME 02 공룡 자동차 대모험 — 독립 3D 공룡 2종 (둥근 곡면 조립 · 각진 박스/임시 도형 금지)
// 1) 브라키오사우루스: 긴 목 · 긴 꼬리 · 큰 몸집 (초원 구역)
// 2) 트리케라톱스: 3개의 뿔 · 둥근 프릴 · 통통한 몸집 (병원 앞 광장 근처)
// 각 모델은 리그(목/머리/눈꺼풀/다리/꼬리)를 돌려주어 엔진이 걷기·풀 먹기·인사·눈 깜빡임을 애니메이션합니다.
import { THREE, add } from '../racer/util3d.js';

function M(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0.02 }, opts));
}

function makeLeg(parent, mats, x, y, z, h, r, footR, sideMats) {
  const leg = new THREE.Group();
  leg.position.set(x, y, z);
  parent.add(leg);
  const shin = add(leg, new THREE.CylinderGeometry(r * 0.86, r, h, 14), mats.body, 0, -h / 2, 0);
  shin.castShadow = true;
  const foot = add(leg, new THREE.SphereGeometry(footR, 14, 10), sideMats || mats.bodyDark, 0, -h - 0.05, -0.18);
  foot.scale.set(1, 0.55, 1.2);
  foot.castShadow = false;
  leg.userData.h = h;
  return leg;
}

function makeEye(parent, mats, { x, y, z, r, lidZ = null, lidScaleXY = 1.03 }) {
  const white = add(parent, new THREE.SphereGeometry(r, 16, 12), mats.white, x, y, z);
  white.scale.set(1, 1, 0.62);
  const pupil = add(parent, new THREE.SphereGeometry(r * 0.47, 12, 10), mats.pupil, x, y, z - r * 0.46);
  pupil.scale.set(1, 1.05, 0.6);
  add(parent, new THREE.SphereGeometry(r * 0.17, 8, 8), mats.white, x + r * 0.2, y + r * 0.24, z - r * 0.8);
  // 눈꺼풀: 평소 얇게 접혀 있다가 깜빡일 때 scale.y 를 키워 눈을 덮습니다.
  const dz = lidZ == null ? r * 0.1 : lidZ;
  const lid = add(parent, new THREE.SphereGeometry(r * lidScaleXY, 14, 10), mats.lid, x, y, z - dz);
  lid.scale.set(1.02, 0.03, 0.72);
  lid.userData.closed = false;
  return lid;
}

// ---------- 1. 브라키오사우루스 ----------
export function buildBrachio() {
  const g = new THREE.Group();
  const mats = {
    body: M(0xffce5c, { roughness: 0.6 }),
    bodyDark: M(0xf0ac3a, { roughness: 0.66 }),
    belly: M(0xfff6d6, { roughness: 0.72 }),
    spot: M(0xef9a2b, { roughness: 0.7 }),
    cream: M(0xfff6d6, { roughness: 0.7 }),
    white: M(0xffffff, { roughness: 0.22, emissive: 0xffffff, emissiveIntensity: 0.16 }),
    pupil: M(0x1e2230, { roughness: 0.3 }),
    lid: M(0xf0ac3a, { roughness: 0.62 }),
    blush: M(0xff9bb0, { roughness: 0.8 }),
    dark: M(0x4a3a34, { roughness: 0.6 }),
  };

  // 몸통 (둥근 곡면)
  const body = add(g, new THREE.SphereGeometry(3.2, 24, 18), mats.body, 0, 5.2, 0.2);
  body.scale.set(1.12, 0.95, 1.5);
  body.castShadow = true;
  const belly = add(g, new THREE.SphereGeometry(2.7, 18, 12), mats.belly, 0, 4.5, -0.35);
  belly.scale.set(0.95, 0.7, 1.3);

  // 등 무늬
  for (const [sx, sy, sz] of [[-1.55, 7.55, 0.2], [1.5, 7.55, -0.2], [0, 7.95, 1.7]]) {
    const sp = add(g, new THREE.SphereGeometry(0.52, 12, 8), mats.spot, sx, sy, sz);
    sp.scale.set(1, 0.3, 1.1);
  }

  // 네 다리 (통통)
  const legs = [
    makeLeg(g, mats, -2.0, 4.35, -2.1, 3.5, 1.08, 1.28, mats.bodyDark),
    makeLeg(g, mats, 2.0, 4.35, -2.1, 3.5, 1.08, 1.28, mats.bodyDark),
    makeLeg(g, mats, -2.0, 4.45, 2.45, 3.5, 1.16, 1.38, mats.bodyDark),
    makeLeg(g, mats, 2.0, 4.45, 2.45, 3.5, 1.16, 1.38, mats.bodyDark),
  ];

  // 긴 목 (4마디 캡슐 체인)
  const neckRoot = new THREE.Group();
  neckRoot.position.set(0, 6.4, -2.3);
  g.add(neckRoot);
  const segSpecs = [
    { len: 2.3, r: 1.34, rot: -0.42, s: 1.0 },
    { len: 2.1, r: 1.18, rot: -0.10, s: 0.94 },
    { len: 1.9, r: 1.04, rot: -0.08, s: 0.88 },
    { len: 1.7, r: 0.92, rot: -0.06, s: 0.82 },
  ];
  const neckSegs = [];
  let parent = neckRoot;
  for (let i = 0; i < segSpecs.length; i++) {
    const s = segSpecs[i];
    const pivot = new THREE.Group();
    if (i > 0) pivot.position.y = segSpecs[i - 1].len;
    pivot.rotation.x = s.rot;
    const mesh = add(pivot, new THREE.CapsuleGeometry(s.r, s.len * 0.95, 8, 16), mats.body, 0, s.len / 2, 0);
    mesh.scale.set(s.s, 1, s.s);
    mesh.castShadow = true;
    parent.add(pivot);
    neckSegs.push(pivot);
    parent = pivot;
  }

  // 머리
  const headPivot = new THREE.Group();
  headPivot.position.y = segSpecs[segSpecs.length - 1].len;
  headPivot.rotation.x = 0.42;
  parent.add(headPivot);
  const head = add(headPivot, new THREE.SphereGeometry(1.55, 20, 14), mats.body, 0, 0.25, -0.5);
  head.scale.set(1.05, 0.95, 1.2);
  head.castShadow = true;
  const snout = add(headPivot, new THREE.SphereGeometry(1.02, 16, 12), mats.cream, 0, 0.05, -1.72);
  snout.scale.set(0.95, 0.72, 1.05);
  add(headPivot, new THREE.SphereGeometry(0.11, 8, 6), mats.dark, -0.3, 0.3, -2.72);
  add(headPivot, new THREE.SphereGeometry(0.11, 8, 6), mats.dark, 0.3, 0.3, -2.72);
  const eyelids = [
    makeEye(headPivot, mats, { x: -0.78, y: 0.66, z: -1.95, r: 0.46 }),
    makeEye(headPivot, mats, { x: 0.78, y: 0.66, z: -1.95, r: 0.46 }),
  ];
  for (const sx of [-1, 1]) {
    const c = add(headPivot, new THREE.SphereGeometry(0.34, 12, 8), mats.blush, sx * 1.1, 0.08, -1.78);
    c.scale.set(0.8, 0.55, 0.35);
    // 작은 뿔/귀
    add(headPivot, new THREE.ConeGeometry(0.24, 0.72, 10), mats.cream, sx * 0.58, 1.5, 0.08, -0.35, 0, sx * -0.28);
  }
  const smile = add(headPivot, new THREE.TorusGeometry(0.38, 0.075, 8, 18, Math.PI), mats.dark, 0, -0.24, -2.72);
  smile.rotation.z = Math.PI;

  // 긴 꼬리
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 5.4, 3.1);
  g.add(tailRoot);
  add(tailRoot, new THREE.SphereGeometry(1.45, 16, 12), mats.body, 0, 0.05, 0.9).scale.set(0.95, 0.9, 1.25);
  add(tailRoot, new THREE.SphereGeometry(1.05, 14, 12), mats.body, 0, 0.35, 2.2).scale.set(0.92, 0.88, 1.3);
  add(tailRoot, new THREE.SphereGeometry(0.72, 12, 10), mats.body, 0, 0.78, 3.3).scale.set(0.9, 0.88, 1.3);
  add(tailRoot, new THREE.SphereGeometry(0.45, 10, 8), mats.spot, 0, 1.2, 4.15);

  g.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type !== 'SphereGeometry') o.castShadow = true; });

  return {
    id: 'brachio', group: g, headHeight: 12.8,
    rig: { body, belly, neckRoot, neckSegs, headPivot, eyelids, legs, tailRoot, smile },
  };
}

// ---------- 2. 트리케라톱스 ----------
export function buildTrike() {
  const g = new THREE.Group();
  const mats = {
    body: M(0x7fa8ff, { roughness: 0.6 }),
    bodyDark: M(0x6890ea, { roughness: 0.66 }),
    belly: M(0xfff2cf, { roughness: 0.72 }),
    spot: M(0xa9c4ff, { roughness: 0.7 }),
    cream: M(0xfff4cf, { roughness: 0.7 }),
    beak: M(0xffd27a, { roughness: 0.55 }),
    frill: M(0xffb36b, { roughness: 0.6 }),
    frillRim: M(0xff8f5a, { roughness: 0.62 }),
    horn: M(0xfff6dc, { roughness: 0.42 }),
    white: M(0xffffff, { roughness: 0.22, emissive: 0xffffff, emissiveIntensity: 0.16 }),
    pupil: M(0x1e2230, { roughness: 0.3 }),
    lid: M(0x6890ea, { roughness: 0.62 }),
    blush: M(0xff9bb0, { roughness: 0.8 }),
    dark: M(0x4a3a34, { roughness: 0.6 }),
  };

  const body = add(g, new THREE.SphereGeometry(3.3, 24, 18), mats.body, 0, 3.65, 0.2);
  body.scale.set(1.1, 0.95, 1.28);
  body.castShadow = true;
  const belly = add(g, new THREE.SphereGeometry(2.7, 18, 12), mats.belly, 0, 3.0, -0.35);
  belly.scale.set(0.95, 0.68, 1.2);
  for (const [sx, sz] of [[-1.55, 0.7], [1.5, -0.3]]) {
    const sp = add(g, new THREE.SphereGeometry(0.45, 12, 8), mats.spot, sx, 5.85, sz);
    sp.scale.set(0.9, 0.32, 1.0);
  }

  const legs = [
    makeLeg(g, mats, -1.9, 2.6, -2.0, 2.15, 0.96, 1.14, mats.bodyDark),
    makeLeg(g, mats, 1.9, 2.6, -2.0, 2.15, 0.96, 1.14, mats.bodyDark),
    makeLeg(g, mats, -1.9, 2.6, 2.2, 2.15, 1.02, 1.2, mats.bodyDark),
    makeLeg(g, mats, 1.9, 2.6, 2.2, 2.15, 1.02, 1.2, mats.bodyDark),
  ];

  // 머리 그룹 (고개 돌리기 피벗)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 4.15, -2.5);
  g.add(headGroup);
  const head = add(headGroup, new THREE.SphereGeometry(2.15, 22, 16), mats.body, 0, 0.3, -0.9);
  head.scale.set(1.05, 0.95, 1.15);
  head.castShadow = true;

  // 둥근 프릴 (머리 뒤에 활짝 펼쳐진 둥근 방패)
  const frill = add(headGroup, new THREE.SphereGeometry(2.85, 24, 16), mats.frill, 0, 0.55, 1.12);
  frill.scale.set(1.08, 1.0, 0.2);
  const rim = add(headGroup, new THREE.TorusGeometry(2.9, 0.3, 10, 30), mats.frillRim, 0, 0.55, 1.28);
  rim.scale.set(1.05, 0.97, 1);
  // 프릴 둥근 혹 5개
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.12 + i * 0.19);
    add(headGroup, new THREE.SphereGeometry(0.34, 10, 8), mats.frill, Math.cos(a) * 2.9 * 1.02, 0.55 + Math.sin(a) * 2.75, 1.28);
  }

  // 부리 (노란 둥근 부리)
  const beak = add(headGroup, new THREE.SphereGeometry(1.0, 16, 12), mats.beak, 0, 0.0, -2.75);
  beak.scale.set(0.86, 0.72, 1.12);

  // 3개의 뿔
  add(headGroup, new THREE.ConeGeometry(0.42, 1.5, 12), mats.horn, 0, 1.86, -2.95, -0.55, 0, 0);
  add(headGroup, new THREE.ConeGeometry(0.4, 1.75, 12), mats.horn, -1.25, 1.95, -1.55, -0.55, 0, 0.36);
  add(headGroup, new THREE.ConeGeometry(0.4, 1.75, 12), mats.horn, 1.25, 1.95, -1.55, -0.55, 0, -0.36);

  const eyelids = [
    makeEye(headGroup, mats, { x: -0.92, y: 0.7, z: -3.0, r: 0.52 }),
    makeEye(headGroup, mats, { x: 0.92, y: 0.7, z: -3.0, r: 0.52 }),
  ];
  for (const sx of [-1, 1]) {
    const c = add(headGroup, new THREE.SphereGeometry(0.36, 12, 8), mats.blush, sx * 1.42, 0.05, -2.72);
    c.scale.set(0.8, 0.55, 0.35);
  }
  const smile = add(headGroup, new THREE.TorusGeometry(0.36, 0.07, 8, 18, Math.PI), mats.dark, 0, -0.3, -3.84);
  smile.rotation.z = Math.PI;

  // 꼬리
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 3.35, 3.65);
  g.add(tailRoot);
  add(tailRoot, new THREE.SphereGeometry(1.15, 14, 12), mats.body, 0, 0, 0.55).scale.set(0.9, 0.85, 1.2);
  add(tailRoot, new THREE.SphereGeometry(0.75, 12, 10), mats.body, 0, 0.12, 1.5).scale.set(0.9, 0.85, 1.2);
  add(tailRoot, new THREE.SphereGeometry(0.45, 10, 8), mats.spot, 0, 0.28, 2.25);

  g.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type !== 'SphereGeometry') o.castShadow = true; });

  return {
    id: 'trike', group: g, headHeight: 5.9,
    rig: { body, belly, headGroup, eyelids, legs, tailRoot, smile, frill, rim },
  };
}

// ---------- 눈 깜빡임 (0=뜸, 1=감음) ----------
export function setEyelids(rig, closed) {
  const v = Math.max(0.03, Math.min(1.03, 0.03 + closed * 1.0));
  for (const lid of rig.eyelids) lid.scale.y = v;
}
