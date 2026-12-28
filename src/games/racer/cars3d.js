// GAME 03 꼬마 자동차 레이서 — 3D 자동차 6종을 둥근 곡면으로 직접 조립
// 앞면: 동그란 눈(헤드라이트) · 웃는 입(그릴) · 발그레 볼, 통통한 둥근 바퀴, 반짝이는 유리
import { THREE, rbox, add, starGeometry } from './util3d.js';

function M(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.42, metalness: 0.05 }, opts));
}

function baseMats(colorHex) {
  const c = new THREE.Color(colorHex);
  const dark = c.clone().multiplyScalar(0.72);
  const light = c.clone().lerp(new THREE.Color(0xffffff), 0.35);
  return {
    body: M(colorHex, { roughness: 0.32, metalness: 0.12 }),
    bodyDark: M(dark, { roughness: 0.5 }),
    bodyLight: M(light, { roughness: 0.4 }),
    bodyAccent: M(0xffd23f, { roughness: 0.35, metalness: 0.1 }),
    white: M(0xffffff, { roughness: 0.35 }),
    chrome: M(0xe4ebf2, { roughness: 0.2, metalness: 0.7 }),
    dark: M(0x3a3444, { roughness: 0.55 }),
    track: M(0x35333e, { roughness: 0.85 }),
    tire: M(0x26252e, { roughness: 0.92 }),
    hub: M(0xf7f4ee, { roughness: 0.3, metalness: 0.35 }),
    glass: M(0x9fe6ff, { roughness: 0.06, metalness: 0.35, emissive: 0x5cc8ff, emissiveIntensity: 0.3, transparent: true, opacity: 0.84 }),
    eyeWhite: M(0xffffff, { roughness: 0.22, emissive: 0xffffff, emissiveIntensity: 0.22 }),
    pupil: M(0x1b1922, { roughness: 0.25 }),
    blush: M(0xff9bb0, { roughness: 0.7 }),
    tail: M(0xff2f2f, { emissive: 0xff1a1a, emissiveIntensity: 0.9, roughness: 0.3 }),
    yellow: M(0xffd23f, { roughness: 0.35 }),
    orange: M(0xff9a3d, { roughness: 0.4 }),
    gold: M(0xffcf3a, { roughness: 0.28, metalness: 0.35, emissive: 0xb87800, emissiveIntensity: 0.35 }),
  };
}

function makeWheel(r, w, mats, accentMat) {
  const g = new THREE.Group();
  // 통통한 도넛 타이어 (축: X)
  const tire = new THREE.Mesh(new THREE.TorusGeometry(r * 0.76, r * 0.27, 12, 24), mats.tire);
  tire.rotation.y = Math.PI / 2;
  g.add(tire);
  // 밝은 휠 캡
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.53, r * 0.53, w * 0.7, 20), mats.hub);
  rim.rotation.z = Math.PI / 2;
  g.add(rim);
  // 가운데 볼록한 캡 (양쪽)
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.26, 12, 10), accentMat || mats.bodyAccent);
    cap.position.x = sx * w * 0.37;
    cap.scale.set(0.55, 1, 1);
    g.add(cap);
  }
  return g;
}

// 귀여운 앞면: 동그란 눈 + 반짝 하이라이트 + 발그레 볼 + 웃는 그릴
function addFace(g, mats, { y = 1.1, z = -2.02, eyeX = 0.7, eyeR = 0.28, smileW = 0.3, smileY, teeth = false, cheeks = true }) {
  for (const sx of [-1, 1]) {
    const white = add(g, new THREE.SphereGeometry(eyeR, 20, 16), mats.eyeWhite, sx * eyeX, y, z);
    white.scale.set(1, 1, 0.62);
    const pupil = add(g, new THREE.SphereGeometry(eyeR * 0.46, 14, 12), mats.pupil, sx * eyeX, y, z - eyeR * 0.5);
    pupil.scale.set(1, 1.08, 0.6);
    add(g, new THREE.SphereGeometry(eyeR * 0.17, 8, 8), mats.eyeWhite, sx * eyeX + eyeR * 0.2, y + eyeR * 0.24, z - eyeR * 0.78);
    if (cheeks) {
      const c = add(g, new THREE.SphereGeometry(eyeR * 0.42, 12, 10), mats.blush, sx * (eyeX + eyeR * 0.95), y - eyeR * 0.62, z + 0.04);
      c.scale.set(1, 0.72, 0.35);
    }
  }
  const sy = smileY == null ? y - eyeR * 0.72 : smileY;
  add(g, new THREE.TorusGeometry(smileW, 0.062, 10, 26, Math.PI), mats.dark, 0, sy, z - 0.06, 0, 0, Math.PI);
  if (teeth) {
    for (const tx of [-smileW * 0.5, 0, smileW * 0.5]) {
      add(g, rbox(0.13, 0.13, 0.08, 0.035, 2), mats.eyeWhite, tx, sy - 0.02, z - 0.12);
    }
  }
}

function placeWheels(group, specs, mats, accentMat) {
  const wheels = [];
  for (const sp of specs) {
    const w = makeWheel(sp.r, sp.w, mats, accentMat);
    w.position.set(sp.x, sp.r, sp.z);
    group.add(w);
    wheels.push(w);
  }
  return wheels;
}

// ---------- 1. 빨간 스포츠카 (꼬마 번개) ----------
function buildSport() {
  const g = new THREE.Group();
  const mats = baseMats(0xff3a30);
  add(g, rbox(2.5, 0.95, 4.05, 0.44, 6), mats.body, 0, 1.0, 0);
  add(g, rbox(2.42, 0.5, 3.95, 0.22, 5), mats.bodyDark, 0, 0.62, 0);
  add(g, rbox(1.95, 0.8, 1.9, 0.38, 6), mats.body, 0, 1.76, 0.15);
  add(g, rbox(1.62, 0.5, 0.5, 0.2, 4), mats.glass, 0, 1.84, -0.62, -0.42, 0, 0);
  add(g, rbox(1.55, 0.42, 0.28, 0.13, 4), mats.glass, 0, 1.84, 1.0, 0.35, 0, 0);
  for (const sx of [-1, 1]) {
    add(g, rbox(0.1, 0.44, 1.2, 0.05, 3), mats.glass, sx * 0.965, 1.84, 0.15);
    add(g, rbox(0.28, 0.055, 1.3, 0.025, 3), mats.white, sx * 0.24, 1.49, -1.3);
    add(g, rbox(0.26, 0.05, 1.35, 0.025, 3), mats.white, sx * 0.26, 2.17, 0.15);
    add(g, rbox(0.44, 0.2, 0.12, 0.08, 3), mats.tail, sx * 0.72, 1.05, 2.02);
    add(g, rbox(0.14, 0.42, 0.22, 0.07, 3), mats.body, sx * 0.72, 1.68, 1.9);
    add(g, new THREE.SphereGeometry(0.15, 10, 8), mats.bodyAccent, sx * 1.255, 0.76, -0.72).scale.set(0.45, 1, 1);
  }
  add(g, rbox(2.2, 0.13, 0.58, 0.06, 4), mats.body, 0, 1.95, 1.92);
  add(g, rbox(2.3, 0.18, 0.26, 0.08, 4), mats.chrome, 0, 0.62, -2.04);
  add(g, rbox(2.3, 0.18, 0.26, 0.08, 4), mats.chrome, 0, 0.62, 2.04);
  addFace(g, mats, { y: 1.12, z: -2.04, eyeX: 0.7, eyeR: 0.27, smileW: 0.3, smileY: 0.84 });
  const wheels = placeWheels(g, [
    { x: -1.25, z: -1.3, r: 0.64, w: 0.56 }, { x: 1.25, z: -1.3, r: 0.64, w: 0.56 },
    { x: -1.25, z: 1.3, r: 0.64, w: 0.56 }, { x: 1.25, z: 1.3, r: 0.64, w: 0.56 },
  ], mats);
  return { group: g, wheels, siren: [], height: 2.25 };
}

// ---------- 2. 파란 경찰차 (반짝 경광등) ----------
function buildPolice() {
  const g = new THREE.Group();
  const mats = baseMats(0x3d8bff);
  add(g, rbox(2.5, 1.0, 4.05, 0.45, 6), mats.body, 0, 1.05, 0);
  add(g, rbox(2.54, 0.34, 2.35, 0.1, 4), mats.white, 0, 1.1, 0.1);
  add(g, rbox(1.95, 0.82, 1.9, 0.38, 6), mats.body, 0, 1.8, 0.15);
  add(g, rbox(1.62, 0.5, 0.5, 0.2, 4), mats.glass, 0, 1.88, -0.62, -0.42, 0, 0);
  add(g, rbox(1.55, 0.42, 0.28, 0.13, 4), mats.glass, 0, 1.88, 1.0, 0.35, 0, 0);
  for (const sx of [-1, 1]) {
    add(g, rbox(0.1, 0.44, 1.2, 0.05, 3), mats.glass, sx * 0.965, 1.88, 0.15);
    add(g, rbox(0.44, 0.2, 0.12, 0.08, 3), mats.tail, sx * 0.72, 1.08, 2.02);
    const badge = add(g, starGeometry(0.25, 0.115, 0.08), mats.gold, sx * 1.285, 1.12, 0.1, 0, Math.PI / 2, 0);
    badge.scale.set(1, 1, 1);
  }
  add(g, rbox(2.3, 0.18, 0.26, 0.08, 4), mats.chrome, 0, 0.64, -2.04);
  add(g, rbox(2.3, 0.18, 0.26, 0.08, 4), mats.chrome, 0, 0.64, 2.04);
  // 경광등: 빨강 · 파랑 둥근 돔 (엔진이 번갈아 반짝이게 함)
  add(g, rbox(1.15, 0.16, 0.46, 0.08, 4), mats.dark, 0, 2.29, 0.1);
  const redMat = M(0xff3b3b, { emissive: 0xff1a1a, emissiveIntensity: 1.5, roughness: 0.25 });
  const blueMat = M(0x3b7bff, { emissive: 0x1a5cff, emissiveIntensity: 1.5, roughness: 0.25 });
  const red = add(g, new THREE.SphereGeometry(0.25, 16, 12), redMat, -0.32, 2.42, 0.1);
  red.scale.set(1, 0.74, 1);
  const blue = add(g, new THREE.SphereGeometry(0.25, 16, 12), blueMat, 0.32, 2.42, 0.1);
  blue.scale.set(1, 0.74, 1);
  addFace(g, mats, { y: 1.12, z: -2.04, eyeX: 0.7, eyeR: 0.27, smileW: 0.3, smileY: 0.84 });
  const wheels = placeWheels(g, [
    { x: -1.25, z: -1.3, r: 0.65, w: 0.56 }, { x: 1.25, z: -1.3, r: 0.65, w: 0.56 },
    { x: -1.25, z: 1.3, r: 0.65, w: 0.56 }, { x: 1.25, z: 1.3, r: 0.65, w: 0.56 },
  ], mats);
  return { group: g, wheels, siren: [{ mat: redMat, phase: 0 }, { mat: blueMat, phase: Math.PI }], height: 2.6 };
}

// ---------- 3. 빨간 소방차 (사다리 · 호스) ----------
function buildFire() {
  const g = new THREE.Group();
  const mats = baseMats(0xff3b2e);
  add(g, rbox(2.45, 1.5, 1.85, 0.42, 6), mats.body, 0, 1.55, -1.0);
  add(g, rbox(2.5, 1.4, 2.35, 0.36, 6), mats.body, 0, 1.38, 1.05);
  add(g, rbox(2.5, 0.3, 4.3, 0.12, 4), mats.chrome, 0, 0.7, 0.05);
  add(g, rbox(1.95, 0.52, 0.25, 0.13, 4), mats.glass, 0, 2.02, -1.9);
  for (const sx of [-1, 1]) {
    add(g, rbox(0.1, 0.5, 0.85, 0.05, 3), mats.glass, sx * 1.21, 1.95, -1.0);
    add(g, rbox(0.1, 0.78, 0.88, 0.06, 3), mats.chrome, sx * 1.26, 1.48, 0.55);
    add(g, rbox(0.1, 0.78, 0.88, 0.06, 3), mats.chrome, sx * 1.26, 1.48, 1.55);
    // 노란 호스 릴
    add(g, new THREE.TorusGeometry(0.4, 0.15, 10, 22), mats.yellow, sx * 1.34, 1.42, 1.05, 0, Math.PI / 2, 0);
    add(g, new THREE.SphereGeometry(0.16, 12, 10), mats.chrome, sx * 1.42, 1.42, 1.05);
  }
  // 은색 사다리 (지붕 위)
  for (const sx of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.055, 0.055, 3.1, 10), mats.chrome, sx * 0.33, 2.58, 0.5, Math.PI / 2, 0, 0);
    add(g, rbox(0.12, 0.28, 0.5, 0.05, 3), mats.bodyDark, sx * 0.62, 2.28, -0.3);
    add(g, rbox(0.12, 0.28, 0.5, 0.05, 3), mats.bodyDark, sx * 0.62, 2.3, 1.5);
  }
  for (let i = 0; i < 7; i++) {
    add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.74, 8), mats.chrome, 0, 2.58, -0.9 + i * 0.47, 0, 0, Math.PI / 2);
  }
  add(g, rbox(2.5, 0.28, 0.3, 0.12, 4), mats.chrome, 0, 0.68, -2.0);
  add(g, rbox(2.5, 0.28, 0.3, 0.12, 4), mats.chrome, 0, 0.68, 2.24);
  // 작은 사이렌
  add(g, rbox(1.0, 0.14, 0.4, 0.08, 4), mats.dark, 0, 2.42, -1.2);
  const redMat = M(0xff3b3b, { emissive: 0xff1a1a, emissiveIntensity: 1.4, roughness: 0.25 });
  const blueMat = M(0x3b7bff, { emissive: 0x1a5cff, emissiveIntensity: 1.4, roughness: 0.25 });
  add(g, new THREE.SphereGeometry(0.2, 14, 10), redMat, -0.26, 2.54, -1.2).scale.set(1, 0.72, 1);
  add(g, new THREE.SphereGeometry(0.2, 14, 10), blueMat, 0.26, 2.54, -1.2).scale.set(1, 0.72, 1);
  addFace(g, mats, { y: 1.48, z: -1.95, eyeX: 0.66, eyeR: 0.26, smileW: 0.28, smileY: 1.2 });
  const wheels = placeWheels(g, [
    { x: -1.24, z: -1.2, r: 0.67, w: 0.56 }, { x: 1.24, z: -1.2, r: 0.67, w: 0.56 },
    { x: -1.24, z: 1.4, r: 0.67, w: 0.56 }, { x: 1.24, z: 1.4, r: 0.67, w: 0.56 },
  ], mats);
  return { group: g, wheels, siren: [{ mat: redMat, phase: 0 }, { mat: blueMat, phase: Math.PI }], height: 2.9 };
}

// ---------- 4. 노란 불도저 (든든한 셔블) ----------
function buildBulldozer() {
  const g = new THREE.Group();
  const mats = baseMats(0xffc61a);
  const gray = M(0x9aa3b2, { roughness: 0.5, metalness: 0.3 });
  for (const sx of [-1, 1]) {
    add(g, rbox(0.8, 1.05, 3.6, 0.48, 6), mats.track, sx * 1.1, 0.58, 0.1);
    for (const z of [-1.05, 0.1, 1.25]) {
      add(g, new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16), gray, sx * 1.5, 0.54, z, 0, 0, Math.PI / 2);
      add(g, new THREE.SphereGeometry(0.13, 10, 8), mats.bodyAccent, sx * 1.56, 0.54, z).scale.set(0.5, 1, 1);
    }
  }
  add(g, rbox(2.05, 0.95, 2.7, 0.4, 6), mats.body, 0, 1.3, 0.35);
  add(g, rbox(1.72, 1.05, 1.5, 0.42, 6), mats.body, 0, 2.15, 0.55);
  add(g, rbox(1.36, 0.54, 0.2, 0.1, 4), mats.glass, 0, 2.28, -0.18);
  for (const sx of [-1, 1]) {
    add(g, rbox(0.09, 0.48, 0.95, 0.05, 3), mats.glass, sx * 0.87, 2.26, 0.55);
  }
  // 굴뚝
  add(g, new THREE.CylinderGeometry(0.11, 0.13, 0.85, 12), mats.dark, 0.62, 2.92, 0.35);
  add(g, new THREE.SphereGeometry(0.15, 12, 10), mats.dark, 0.62, 3.36, 0.35);
  // 앞 셔블 (둥근 은색 삽)
  add(g, rbox(3.05, 1.3, 0.34, 0.16, 6), mats.chrome, 0, 0.66, -1.9, 0.12, 0, 0);
  add(g, rbox(0.22, 0.22, 1.3, 0.1, 4), mats.bodyAccent, -0.82, 1.0, -1.22);
  add(g, rbox(0.22, 0.22, 1.3, 0.1, 4), mats.bodyAccent, 0.82, 1.0, -1.22);
  add(g, rbox(0.6, 0.32, 0.42, 0.12, 4), mats.dark, 0, 0.7, -1.45);
  addFace(g, mats, { y: 1.55, z: -1.02, eyeX: 0.56, eyeR: 0.26, smileW: 0.26, smileY: 1.28 });
  return { group: g, wheels: [], siren: [], height: 3.1 };
}

// ---------- 5. 노란 유치원 버스 ----------
function buildBus() {
  const g = new THREE.Group();
  const mats = baseMats(0xffc21a);
  add(g, rbox(2.55, 1.65, 4.5, 0.5, 7), mats.body, 0, 1.52, 0.1);
  add(g, rbox(2.3, 0.3, 4.1, 0.16, 5), mats.bodyLight, 0, 2.42, 0.1);
  add(g, rbox(1.9, 0.66, 0.22, 0.14, 4), mats.glass, 0, 1.98, -2.13);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      add(g, rbox(0.09, 0.58, 0.72, 0.09, 3), mats.glass, sx * 1.285, 1.9, -1.5 + k * 0.92);
    }
    add(g, rbox(0.14, 0.2, 0.3, 0.06, 3), mats.tail, sx * 0.95, 1.15, 2.32);
  }
  add(g, rbox(2.5, 0.28, 0.26, 0.11, 4), mats.chrome, 0, 0.68, -2.2);
  add(g, rbox(2.5, 0.28, 0.26, 0.11, 4), mats.chrome, 0, 0.68, 2.35);
  // 지붕 위 알록달록 깃발
  const flagCols = [0xff5a5a, 0xffa63d, 0x4cd964, 0x4da6ff, 0xc98bff];
  flagCols.forEach((c, i) => {
    const fm = M(c, { roughness: 0.5 });
    const z = -1.35 + i * 0.68;
    const x = i % 2 === 0 ? -0.62 : 0.62;
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), mats.chrome, x, 2.78, z);
    add(g, new THREE.ConeGeometry(0.2, 0.42, 4), fm, x + 0.05, 2.88, z, 0, Math.PI / 4, -Math.PI / 2).scale.set(1, 1, 0.32);
  });
  addFace(g, mats, { y: 1.15, z: -2.17, eyeX: 0.68, eyeR: 0.27, smileW: 0.28, smileY: 0.96 });
  const wheels = placeWheels(g, [
    { x: -1.24, z: -1.45, r: 0.66, w: 0.56 }, { x: 1.24, z: -1.45, r: 0.66, w: 0.56 },
    { x: -1.24, z: 1.5, r: 0.66, w: 0.56 }, { x: 1.24, z: 1.5, r: 0.66, w: 0.56 },
  ], mats);
  return { group: g, wheels, siren: [], height: 2.95 };
}

// ---------- 6. 초록 공룡 버기 (시안이 최애 공룡 뿔 · 꼬리) ----------
function buildDino() {
  const g = new THREE.Group();
  const mats = baseMats(0x4fc56a);
  add(g, rbox(2.4, 0.95, 3.85, 0.46, 6), mats.body, 0, 1.05, 0);
  add(g, rbox(1.8, 0.78, 1.65, 0.36, 6), mats.body, 0, 1.74, 0.2);
  add(g, rbox(1.5, 0.45, 0.42, 0.18, 4), mats.glass, 0, 1.84, -0.55, -0.35, 0, 0);
  for (const sx of [-1, 1]) {
    add(g, rbox(0.09, 0.4, 1.05, 0.05, 3), mats.glass, sx * 0.89, 1.82, 0.2);
    add(g, rbox(0.42, 0.2, 0.12, 0.08, 3), mats.tail, sx * 0.68, 1.06, 1.95);
    // 옆구리 동그란 반점
    const sp1 = add(g, new THREE.SphereGeometry(0.2, 10, 8), mats.bodyAccent, sx * 1.19, 1.2, -0.55);
    sp1.scale.set(0.3, 1, 1);
    const sp2 = add(g, new THREE.SphereGeometry(0.16, 10, 8), mats.bodyAccent, sx * 1.2, 0.95, 0.45);
    sp2.scale.set(0.3, 1, 1);
  }
  // 등줄기 주황 뿔 5개
  const spikes = [
    [0.2, 2.44, 0.28], [0.85, 2.36, 0.34], [1.45, 1.86, 0.4], [1.95, 1.7, 0.46], [2.35, 1.52, 0.5],
  ];
  for (const [z, y, tilt] of spikes) {
    add(g, new THREE.ConeGeometry(0.22, 0.52, 12), mats.orange, 0, y, z, tilt, 0, 0);
  }
  // 공룡 꼬리 (점점 가늘어지는 둥근 마디)
  add(g, new THREE.SphereGeometry(0.46, 16, 12), mats.body, 0, 1.0, 2.25).scale.set(0.9, 0.85, 1.25);
  add(g, new THREE.SphereGeometry(0.36, 16, 12), mats.body, 0, 1.12, 2.78);
  add(g, new THREE.SphereGeometry(0.27, 14, 12), mats.body, 0, 1.28, 3.18);
  add(g, new THREE.SphereGeometry(0.18, 12, 10), mats.orange, 0, 1.44, 3.46);
  addFace(g, mats, { y: 1.2, z: -1.97, eyeX: 0.68, eyeR: 0.32, smileW: 0.33, smileY: 0.92, teeth: true });
  const wheels = placeWheels(g, [
    { x: -1.24, z: -1.3, r: 0.66, w: 0.58 }, { x: 1.24, z: -1.3, r: 0.66, w: 0.58 },
    { x: -1.24, z: 1.3, r: 0.66, w: 0.58 }, { x: 1.24, z: 1.3, r: 0.66, w: 0.58 },
  ], mats);
  return { group: g, wheels, siren: [], height: 2.65 };
}

const BUILDERS = {
  sport: buildSport,
  police: buildPolice,
  fire: buildFire,
  bulldozer: buildBulldozer,
  bus: buildBus,
  dino: buildDino,
};

export function buildCar(carId) {
  const fn = BUILDERS[carId] || BUILDERS.sport;
  const built = fn();
  built.group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = false;
    }
  });
  built.group.userData.carId = carId;
  return built;
}
