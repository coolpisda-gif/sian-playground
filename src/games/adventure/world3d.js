// GAME 02 공룡 자동차 대모험 — 1단계 기본 공룡섬 3D 월드 (240 × 240 유닛)
// IMG_2822 감성: 하늘색 바다 + 모래 해안선 + 따뜻한 연두 잔디 + 분홍 벚꽃나무·둥근 초록 나무 + 곡선 순환 아스팔트 도로
// 나무·바위·꽃밭은 InstancedMesh 로 묶어 drawCalls 를 낮춥니다 (레노버 샤오신 12.7 대비).
import { THREE, rbox, add, starGeometry, disposeTree } from '../racer/util3d.js';
import {
  WORLD, PLAZA, FOUNTAIN, DRIVEWAY, BUILDINGS, DISPLAY, HILLS, BIG_ROCKS, GATES, STARS, STAR_TOTAL,
  roadPoint, roadTangent, faceYaw, roadRadius,
} from './data.js';

function M(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.78, metalness: 0.02 }, opts));
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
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

// ---------- 텍스처(캔버스) ----------
function makeSignTexture(emoji, title, sub, accent) {
  const c = makeCanvas(640, 240);
  const x = c.getContext('2d');
  x.clearRect(0, 0, 640, 240);
  // 나무 판
  roundRectPath(x, 8, 8, 624, 224, 46);
  x.fillStyle = '#fff7e3';
  x.fill();
  x.lineWidth = 12;
  x.strokeStyle = accent || '#ffb84d';
  x.stroke();
  roundRectPath(x, 24, 24, 592, 192, 34);
  x.lineWidth = 4;
  x.strokeStyle = 'rgba(255,255,255,0.9)';
  x.stroke();
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#5a3a1e';
  x.font = '900 82px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  x.fillText(`${emoji} ${title}`, 320, sub ? 100 : 122);
  if (sub) {
    x.fillStyle = '#8a6a3a';
    x.font = '800 40px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    x.fillText(sub, 320, 182);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTileTexture() {
  const c = makeCanvas(256, 256);
  const x = c.getContext('2d');
  const cols = ['#ffe9c4', '#ffdbac'];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      x.fillStyle = cols[(i + j) % 2];
      x.fillRect(i * 64, j * 64, 64, 64);
    }
  }
  x.strokeStyle = 'rgba(214, 160, 96, 0.55)';
  x.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke();
    x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 4;
  return tex;
}

// 기본 공룡 스탠디 (색칠 데이터가 없을 때) — 귀여운 2D 공룡 캐릭터
export function makeDefaultStandeeCanvas(kind = 0) {
  const c = makeCanvas(256, 256);
  const x = c.getContext('2d');
  const palettes = [
    { body: '#ff9ecb', dark: '#f06aa8', belly: '#fff0f6', horn: '#ffe27a' },
    { body: '#7fd8a8', dark: '#4cbf8a', belly: '#f2fff5', horn: '#ffd27a' },
    { body: '#ffd166', dark: '#f2a93b', belly: '#fff9e6', horn: '#ff9ecb' },
  ];
  const p = palettes[kind % palettes.length];
  // 그림자
  x.fillStyle = 'rgba(80, 60, 40, 0.16)';
  x.beginPath(); x.ellipse(128, 232, 78, 14, 0, 0, Math.PI * 2); x.fill();
  // 꼬리
  x.fillStyle = p.dark;
  x.beginPath(); x.ellipse(200, 176, 42, 22, -0.5, 0, Math.PI * 2); x.fill();
  // 발 4개
  for (const [fx, fy] of [[86, 214], [112, 220], [154, 220], [180, 214]]) {
    x.fillStyle = p.dark;
    x.beginPath(); x.ellipse(fx, fy, 18, 12, 0, 0, Math.PI * 2); x.fill();
  }
  // 몸통
  x.fillStyle = p.body;
  x.beginPath(); x.ellipse(128, 164, 66, 52, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = p.belly;
  x.beginPath(); x.ellipse(122, 176, 40, 32, 0, 0, Math.PI * 2); x.fill();
  // 등 뿔
  x.fillStyle = p.horn;
  for (let i = 0; i < 4; i++) {
    const bx = 168 + i * 2, by = 130 + i * 12;
    x.beginPath(); x.moveTo(bx - 12, by); x.lineTo(bx, by - 22); x.lineTo(bx + 12, by); x.closePath(); x.fill();
  }
  // 목 + 머리
  x.fillStyle = p.body;
  x.beginPath(); x.ellipse(96, 104, 30, 42, 0.18, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(84, 70, 46, 36, 0, 0, Math.PI * 2); x.fill();
  // 주둥이
  x.fillStyle = p.belly;
  x.beginPath(); x.ellipse(58, 78, 26, 18, 0, 0, Math.PI * 2); x.fill();
  // 눈
  x.fillStyle = '#ffffff';
  x.beginPath(); x.arc(86, 60, 13, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#2a2433';
  x.beginPath(); x.arc(83, 61, 7, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffffff';
  x.beginPath(); x.arc(85, 58, 2.6, 0, Math.PI * 2); x.fill();
  // 볼 + 미소
  x.fillStyle = 'rgba(255, 140, 170, 0.85)';
  x.beginPath(); x.ellipse(104, 84, 10, 6, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#5a3a2a';
  x.lineWidth = 4;
  x.lineCap = 'round';
  x.beginPath(); x.arc(62, 84, 14, 0.15 * Math.PI, 0.8 * Math.PI); x.stroke();
  // 작은 뿔
  x.fillStyle = p.horn;
  x.beginPath(); x.moveTo(96, 36); x.lineTo(106, 12); x.lineTo(116, 38); x.closePath(); x.fill();
  return c;
}

export function makeHeartTexture() {
  const c = makeCanvas(64, 64);
  const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  x.fillStyle = '#ff5f8f';
  x.beginPath();
  x.moveTo(32, 56);
  x.bezierCurveTo(4, 36, 6, 14, 20, 12);
  x.bezierCurveTo(27, 11, 31, 17, 32, 22);
  x.bezierCurveTo(33, 17, 37, 11, 44, 12);
  x.bezierCurveTo(58, 14, 60, 36, 32, 56);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,0.8)';
  x.beginPath(); x.ellipse(22, 24, 5, 3.5, -0.5, 0, Math.PI * 2); x.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- 인스턴스 도우미 ----------
function makeInstanced(geo, mat, transforms, { castShadow = false, receiveShadow = false } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();
  transforms.forEach((t, i) => {
    p.set(t.x, t.y || 0, t.z);
    const s0 = t.s == null ? 1 : t.s;
    s.set(t.sx == null ? s0 : t.sx, t.sy == null ? s0 : t.sy, t.sz == null ? s0 : t.sz);
    e.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ');
    q.setFromEuler(e);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    if (t.color != null) mesh.setColorAt(i, col.set(t.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- 도로 리본 ----------
const ROAD_N = 192;
function buildRoadSamples() {
  const list = [];
  for (let i = 0; i < ROAD_N; i++) {
    const a = (i / ROAD_N) * Math.PI * 2;
    const p = roadPoint(a);
    const t = roadTangent(a);
    list.push({ a, x: p.x, z: p.z, tx: t.x, tz: t.z, nx: -t.z, nz: t.x });
  }
  return list;
}

function ribbonGeo(samples, offset, halfW, y) {
  const pos = [], idx = [];
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const cx = s.x + s.nx * offset, cz = s.z + s.nz * offset;
    pos.push(cx + s.nx * halfW, y, cz + s.nz * halfW);
    pos.push(cx - s.nx * halfW, y, cz - s.nz * halfW);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = a + 1, c = ((i + 1) % n) * 2, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function mergeGeos(geos) {
  const pos = [], idx = [];
  let base = 0;
  for (const g of geos) {
    const p = g.getAttribute('position').array;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    const ix = g.getIndex().array;
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base);
    base += p.length / 3;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
}

// 박스 인스턴스(건물 셔터 줄 등)
function instancedBoxes(specs, mat, seg = 2) {
  const geo = rbox(1, 1, 1, 0.18, seg);
  return makeInstanced(geo, mat, specs);
}

// ---------- 건물 3채 (둥근 카툰 외관) ----------
function instancedWindows(parent, mat, angles, radius, y, r = 0.95) {
  const geo = new THREE.CircleGeometry(r, 18);
  const trans = angles.map((deg) => {
    const th = (deg * Math.PI) / 180;
    return {
      x: Math.sin(th) * radius, y, z: -Math.cos(th) * radius,
      ry: Math.PI - th, s: 1,
    };
  });
  const mesh = makeInstanced(geo, mat, trans);
  parent.add(mesh);
  return mesh;
}

function buildHospital(def) {
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  g.rotation.y = def.yaw;
  const white = M(0xffffff, { roughness: 0.62 });
  const pale = M(0xe4eef9, { roughness: 0.7 });
  const roofM = M(0x86d2ff, { roughness: 0.5 });
  const redM = M(0xff4b4b, { roughness: 0.45, emissive: 0xff2a2a, emissiveIntensity: 0.28 });
  const glassM = M(0xbfefff, { roughness: 0.16, metalness: 0.2, emissive: 0x8fe2ff, emissiveIntensity: 0.4 });

  const base = add(g, new THREE.CylinderGeometry(9.2, 9.5, 0.9, 28), pale, 0, 0.45, 0); base.castShadow = true; base.receiveShadow = true;
  const body = add(g, new THREE.CylinderGeometry(8.0, 8.35, 8.0, 28), white, 0, 4.9, 0); body.castShadow = true; body.receiveShadow = true;
  const band = add(g, new THREE.CylinderGeometry(8.45, 8.45, 0.5, 28), roofM, 0, 8.75, 0);
  const roof = add(g, new THREE.SphereGeometry(8.45, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), roofM, 0, 8.95, 0);
  roof.scale.set(1, 0.55, 1); roof.castShadow = true;
  // 빨간 십자가 마크
  add(g, rbox(0.62, 2.5, 0.35, 0.15, 3), redM, 0, 6.3, -8.18);
  add(g, rbox(2.5, 0.62, 0.35, 0.15, 3), redM, 0, 6.3, -8.18);
  // 문
  add(g, rbox(3.25, 4.15, 0.4, 1.0, 5), white, 0, 2.75, -7.95);
  add(g, rbox(2.7, 3.6, 0.5, 0.9, 5), glassM, 0, 2.55, -8.1);
  // 계단
  add(g, rbox(4.2, 0.5, 1.9, 0.24, 4), pale, 0, 0.85, -8.9);
  // 앞마당
  const yard = add(g, new THREE.CylinderGeometry(5.6, 5.6, 0.12, 28), M(0xfff1d6, { roughness: 0.9 }), 0, 0.06, -13.4);
  yard.receiveShadow = true;
  // 둥근 창문 4개
  instancedWindows(g, glassM, [-42, 42, -112, 112], 8.1, 5.6);
  // 둥근 깃발
  add(g, new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8), pale, 2.6, 13.2, 0.5);
  add(g, new THREE.ConeGeometry(0.55, 1.0, 3), redM, 3.15, 14.1, 0.5, 0, 0, -Math.PI / 2);
  return g;
}

function buildFire(def) {
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  g.rotation.y = def.yaw;
  const redM = M(0xf05545, { roughness: 0.55 });
  const cream = M(0xfff3e0, { roughness: 0.66 });
  const roofM = M(0xffcf3a, { roughness: 0.5 });
  const glassM = M(0xbfefff, { roughness: 0.16, metalness: 0.2, emissive: 0x8fe2ff, emissiveIntensity: 0.4 });
  const slatM = M(0xe4543f, { roughness: 0.6 });
  const beaconR = M(0xff3b3b, { emissive: 0xff1a1a, emissiveIntensity: 1.4, roughness: 0.25 });
  const beaconB = M(0x3b7bff, { emissive: 0x1a5cff, emissiveIntensity: 1.4, roughness: 0.25 });
  const baseM = M(0xd8dde6, { roughness: 0.8 });

  const base = add(g, new THREE.CylinderGeometry(9.2, 9.5, 0.9, 28), baseM, 0, 0.45, 0); base.castShadow = true; base.receiveShadow = true;
  const body = add(g, new THREE.CylinderGeometry(8.1, 8.4, 7.4, 28), redM, 0, 4.6, 0); body.castShadow = true; body.receiveShadow = true;
  add(g, new THREE.CylinderGeometry(8.5, 8.5, 0.45, 28), cream, 0, 8.35, 0);
  const roof = add(g, new THREE.SphereGeometry(8.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), roofM, 0, 8.55, 0);
  roof.scale.set(1, 0.5, 1); roof.castShadow = true;
  // 차고 문 + 셔터 줄
  add(g, rbox(6.3, 5.4, 0.35, 0.45, 4), cream, 0, 3.05, -7.85);
  add(g, rbox(5.6, 4.8, 0.45, 0.35, 4), M(0xfff8e8, { roughness: 0.6 }), 0, 2.95, -7.98);
  const slats = [];
  for (const sy of [1.7, 2.85, 4.0]) slats.push({ x: 0, y: sy, z: -8.24, sx: 5.1, sy: 0.18, sz: 0.12 });
  g.add(instancedBoxes(slats, slatM));
  // 작은 경광등 (빨강 · 파랑)
  add(g, new THREE.CylinderGeometry(0.95, 1.1, 0.5, 16), cream, 0, 12.65, 0);
  const br = add(g, new THREE.SphereGeometry(0.55, 16, 12), beaconR, -0.46, 13.35, 0); br.scale.set(1, 0.8, 1);
  const bb = add(g, new THREE.SphereGeometry(0.55, 16, 12), beaconB, 0.46, 13.35, 0); bb.scale.set(1, 0.8, 1);
  // 앞마당
  const yard = add(g, new THREE.CylinderGeometry(5.4, 5.4, 0.12, 28), M(0xffe3c2, { roughness: 0.9 }), 0, 0.06, -13.2);
  yard.receiveShadow = true;
  instancedWindows(g, glassM, [-52, 52, -106, 106], 8.12, 5.4);
  return { group: g, beacons: [{ mat: beaconR, phase: 0 }, { mat: beaconB, phase: Math.PI }] };
}

function buildGarage(def) {
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  g.rotation.y = def.yaw;
  const blueM = M(0x7fc8ff, { roughness: 0.55 });
  const yellowM = M(0xffcf3a, { roughness: 0.5 });
  const cream = M(0xfff2c8, { roughness: 0.66 });
  const glassM = M(0xbfefff, { roughness: 0.16, metalness: 0.2, emissive: 0x8fe2ff, emissiveIntensity: 0.4 });
  const slatM = M(0xb9c6d6, { roughness: 0.6 });
  const baseM = M(0xd9e2ee, { roughness: 0.8 });

  const base = add(g, new THREE.CylinderGeometry(9.7, 10, 0.9, 28), baseM, 0, 0.45, 0); base.castShadow = true; base.receiveShadow = true;
  const body = add(g, new THREE.CylinderGeometry(8.3, 8.6, 6.8, 28), blueM, 0, 4.3, 0); body.castShadow = true; body.receiveShadow = true;
  add(g, new THREE.CylinderGeometry(8.68, 8.68, 0.45, 28), cream, 0, 7.75, 0);
  const roof = add(g, new THREE.SphereGeometry(8.7, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), yellowM, 0, 7.95, 0);
  roof.scale.set(1, 0.5, 1); roof.castShadow = true;
  // 차고 셔터
  add(g, rbox(6.6, 5.2, 0.35, 0.45, 4), cream, 0, 3.05, -8.0);
  add(g, rbox(6.2, 4.7, 0.45, 0.35, 4), M(0xf7f9fc, { roughness: 0.55 }), 0, 2.95, -8.12);
  const slats = [];
  for (const sy of [1.65, 2.55, 3.45, 4.35]) slats.push({ x: 0, y: sy, z: -8.38, sx: 5.6, sy: 0.2, sz: 0.12 });
  g.add(instancedBoxes(slats, slatM));
  // 노란 별 엠블럼
  const emblem = add(g, new THREE.CircleGeometry(1.05, 24), M(0xffffff, { roughness: 0.5 }), 0, 6.35, -8.46);
  emblem.rotation.y = Math.PI;
  const star = add(g, starGeometry(0.78, 0.36, 0.16), M(0xffcf3a, { roughness: 0.35, metalness: 0.25, emissive: 0xb87800, emissiveIntensity: 0.25 }), 0, 6.35, -8.5);
  star.rotation.y = Math.PI;
  // 앞마당
  const yard = add(g, new THREE.CylinderGeometry(5.8, 5.8, 0.12, 28), M(0xe6eef7, { roughness: 0.9 }), 0, 0.06, -13.6);
  yard.receiveShadow = true;
  instancedWindows(g, glassM, [-58, 58], 8.36, 5.3, 0.9);
  return g;
}

// ---------- 월드 조립 ----------
export function buildAdventureWorld({ completedDinos = [] } = {}) {
  const group = new THREE.Group();
  const rnd = (() => {
    let s = 20261228;
    return () => {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  // ---------- 하늘 그라데이션 돔 + 해 ----------
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(0x63b9ff) },
      bottomColor: { value: new THREE.Color(0xdcf5ff) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos - cameraPosition);
        float t = smoothstep(0.0, 0.34, dir.y);
        vec3 col = mix(bottomColor, topColor, t);
        col = mix(col, bottomColor, smoothstep(0.06, 0.0, dir.y) * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(460, 32, 20), skyMat);
  sky.renderOrder = -10;
  group.add(sky);

  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff2b8, fog: false, transparent: true, opacity: 1 });
  const sunHaloMat = new THREE.MeshBasicMaterial({ color: 0xffedb0, fog: false, transparent: true, opacity: 0.16, depthWrite: false });
  const sunDisc = new THREE.Group();
  add(sunDisc, new THREE.SphereGeometry(13, 20, 14), sunMat);
  add(sunDisc, new THREE.SphereGeometry(24, 20, 14), sunHaloMat);
  group.add(sunDisc);

  // ---------- 바다 · 모래 · 잔디 ----------
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(460, 56),
    M(0x34c0e6, { roughness: 0.16, metalness: 0.15, emissive: 0x159fd4, emissiveIntensity: 0.24 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WORLD.seaY;
  group.add(sea);

  const shallow = new THREE.Mesh(
    new THREE.RingGeometry(WORLD.sandOuter - 1, 150, 72),
    M(0x7be6f2, { roughness: 0.22, emissive: 0x55d6ea, emissiveIntensity: 0.3 })
  );
  shallow.rotation.x = -Math.PI / 2;
  shallow.position.y = -0.42;
  group.add(shallow);

  const foam = new THREE.Mesh(
    new THREE.RingGeometry(WORLD.sandOuter - 2.6, WORLD.sandOuter + 1.2, 72),
    M(0xffffff, { roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.45 })
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -0.36;
  group.add(foam);

  const sand = new THREE.Mesh(
    new THREE.RingGeometry(WORLD.islandR - 2.5, WORLD.sandOuter + 0.4, 72),
    M(0xffe8b8, { roughness: 0.95 })
  );
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = -0.04;
  sand.receiveShadow = true;
  group.add(sand);

  const grass = new THREE.Mesh(new THREE.CircleGeometry(WORLD.islandR, 72), M(0xa8d95a, { roughness: 0.96 }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = 0.005;
  grass.receiveShadow = true;
  group.add(grass);

  // 잔디 색 반점 (InstancedMesh 1개)
  {
    const trans = [];
    const cols = [0xc3e36a, 0x98cf52, 0xb6df68, 0x9ad358];
    for (let i = 0; i < 20; i++) {
      const a = rnd() * Math.PI * 2, rr = 12 + rnd() * 80;
      trans.push({
        x: Math.cos(a) * rr, y: 0.016, z: Math.sin(a) * rr,
        rx: -Math.PI / 2, sx: 7 + rnd() * 9, sy: 5 + rnd() * 7, sz: 1, color: cols[i % cols.length],
      });
    }
    const m = makeInstanced(new THREE.CircleGeometry(1, 22), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), trans, { receiveShadow: true });
    group.add(m);
  }

  // 완만한 언덕 4곳 (InstancedMesh 1개)
  {
    const trans = HILLS.map((h) => ({ x: h.x, y: 0.15, z: h.z, sx: 11.5, sy: 3.4, sz: 11.5 }));
    const hills = makeInstanced(new THREE.SphereGeometry(1, 22, 14), M(0x8ec94e, { roughness: 0.96 }), trans, { receiveShadow: true });
    group.add(hills);
  }

  // ---------- 순환 도로 + 가장자리선 + 중앙 점선 ----------
  const samples = buildRoadSamples();
  const roadMat = M(0x878d99, { roughness: 0.95, side: THREE.DoubleSide });
  const roadRibbon = new THREE.Mesh(ribbonGeo(samples, 0, WORLD.roadWidth / 2, 0.05), roadMat);
  roadRibbon.receiveShadow = true;
  group.add(roadRibbon);
  // 양쪽 흰 가장자리선
  const edgeGeo = mergeGeos([
    ribbonGeo(samples, WORLD.roadWidth / 2 - 0.5, 0.26, 0.068),
    ribbonGeo(samples, -(WORLD.roadWidth / 2 - 0.5), 0.26, 0.068),
  ]);
  group.add(new THREE.Mesh(edgeGeo, M(0xfffaf0, { roughness: 0.7, side: THREE.DoubleSide })));

  // 마을 진입로 (광장 남쪽 ↔ 순환 도로)
  const dwLen = DRIVEWAY.z1 - DRIVEWAY.z0;
  const dwCz = (DRIVEWAY.z1 + DRIVEWAY.z0) / 2;
  const driveway = new THREE.Mesh(new THREE.PlaneGeometry(DRIVEWAY.halfW * 2, dwLen), M(0x878d99, { roughness: 0.95 }));
  driveway.rotation.x = -Math.PI / 2;
  driveway.position.set(DRIVEWAY.x, 0.052, dwCz);
  driveway.receiveShadow = true;
  group.add(driveway);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.52, dwLen), M(0xfffaf0, { roughness: 0.7 }));
    e.rotation.x = -Math.PI / 2;
    e.position.set(DRIVEWAY.x + sx * (DRIVEWAY.halfW - 0.5), 0.066, dwCz);
    group.add(e);
  }

  // 중앙 점선 (도로 + 진입로) — InstancedMesh 1개
  {
    const trans = [];
    let dist = 0, nextDash = 0;
    for (let i = 0; i < samples.length; i++) {
      const prev = samples[(i - 1 + samples.length) % samples.length];
      const cur = samples[i];
      dist += Math.hypot(cur.x - prev.x, cur.z - prev.z);
      if (dist >= nextDash) {
        nextDash += 3.6;
        trans.push({ x: cur.x, y: 0.082, z: cur.z, ry: Math.atan2(cur.tx, cur.tz), sx: 0.5, sy: 0.07, sz: 1.75 });
      }
    }
    for (let z = DRIVEWAY.z0 + 5; z < DRIVEWAY.z1 - 2; z += 5.6) {
      trans.push({ x: DRIVEWAY.x, y: 0.082, z, sx: 0.5, sy: 0.07, sz: 1.75 });
    }
    const dashGeo = rbox(1, 1, 1, 0.16, 2);
    const dashes = makeInstanced(dashGeo, M(0xffffff, { roughness: 0.6 }), trans);
    group.add(dashes);
  }

  // ---------- 마을 광장 (타일 바닥 · 분수 · 벤치 · 깃발) ----------
  const tileTex = makeTileTexture();
  const plazaFloor = new THREE.Mesh(new THREE.CircleGeometry(PLAZA.r, 56), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85, metalness: 0.02 }));
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(PLAZA.x, 0.072, PLAZA.z);
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);
  const plazaBorder = add(group, new THREE.TorusGeometry(PLAZA.r, 0.32, 8, 64), M(0xffc978, { roughness: 0.6 }), PLAZA.x, 0.1, PLAZA.z, Math.PI / 2, 0, 0);

  // 분수
  const fMats = {
    stone: M(0xe9f5ff, { roughness: 0.55 }),
    water: M(0x5fd4f5, { roughness: 0.14, metalness: 0.15, emissive: 0x2bb8e8, emissiveIntensity: 0.45 }),
  };
  const fx = FOUNTAIN.x, fz = FOUNTAIN.z;
  add(group, new THREE.CylinderGeometry(4.45, 4.75, 1.3, 28), fMats.stone, fx, 0.65, fz);
  add(group, new THREE.TorusGeometry(4.45, 0.32, 10, 28), fMats.stone, fx, 1.32, fz, Math.PI / 2, 0, 0);
  add(group, new THREE.CylinderGeometry(4.05, 4.05, 0.15, 28), fMats.water, fx, 1.26, fz);
  add(group, new THREE.CylinderGeometry(0.72, 1.05, 2.35, 16), fMats.stone, fx, 2.35, fz);
  add(group, new THREE.CylinderGeometry(1.85, 1.25, 0.5, 20), fMats.stone, fx, 3.6, fz);
  add(group, new THREE.CylinderGeometry(1.5, 1.5, 0.1, 20), fMats.water, fx, 3.86, fz);
  const fTop = add(group, new THREE.SphereGeometry(0.72, 16, 12), fMats.water, fx, 4.5, fz);

  // 벤치 3개 (InstancedMesh 3개: 앉는 판 · 등받이 · 다리)
  {
    const seats = [], backs = [], legs = [];
    const wood = 0xc98a54, woodDark = 0xa66b3d;
    [25, 148, 262].forEach((deg) => {
      const a = (deg * Math.PI) / 180;
      const bx = PLAZA.x + Math.cos(a) * 12.6, bz = PLAZA.z + Math.sin(a) * 12.6;
      const yaw = faceYaw(bx, bz, PLAZA.x, PLAZA.z);
      seats.push({ x: bx, y: 0.78, z: bz, ry: yaw, sx: 3.7, sy: 0.3, sz: 1.1, color: wood });
      const ox = Math.sin(yaw) * 0.42, oz = Math.cos(yaw) * 0.42;
      backs.push({ x: bx + ox, y: 1.42, z: bz + oz, ry: yaw, sx: 3.7, sy: 0.9, sz: 0.26, color: woodDark });
      for (const sx of [-1.4, 1.4]) {
        const lx = bx + Math.cos(yaw) * sx + ox * 0.4, lz = bz - Math.sin(yaw) * sx + oz * 0.4;
        legs.push({ x: lx, y: 0.42, z: lz, ry: yaw, sx: 0.3, sy: 0.7, sz: 1.0, color: woodDark });
      }
    });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    group.add(makeInstanced(rbox(1, 1, 1, 0.2, 2), benchMat, seats, { castShadow: true }));
    group.add(makeInstanced(rbox(1, 1, 1, 0.2, 2), benchMat, backs));
    group.add(makeInstanced(rbox(1, 1, 1, 0.15, 2), benchMat, legs));
  }

  // 깃발 3개
  const flags = [];
  {
    const poles = [], fcols = [0xff6b6b, 0xffd23f, 0x5aa9ff];
    [15, 138, 252].forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      const px = PLAZA.x + Math.cos(a) * 16.2, pz = PLAZA.z + Math.sin(a) * 16.2;
      poles.push({ x: px, y: 4.0, z: pz, sx: 0.36, sy: 8.0, sz: 0.36, color: 0xf2f4f8 });
      const flag = add(group, new THREE.PlaneGeometry(1.7, 1.05), M(fcols[i], { roughness: 0.6, side: THREE.DoubleSide }), px + 0.9, 7.3, pz);
      flag.userData.baseY = 0;
      flag.userData.phase = i * 1.7;
      flags.push(flag);
    });
    group.add(makeInstanced(new THREE.CylinderGeometry(0.28, 0.42, 1, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), poles));
  }

  // 마을 환영 아치 (광장 남쪽 입구) — 운전 시야를 가리지 않도록 높은 아치 + 옆쪽 표지판
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
  const signFrameMat = M(0xa66b3d, { roughness: 0.75 });
  {
    const archTex = makeSignTexture('🏘️', '공룡 마을', '놀러 와서 반가워요!', '#ffb84d');
    // 아치 오른쪽 옆의 나무 표지판
    add(group, rbox(4.7, 1.55, 0.28, 0.24, 3), signFrameMat, 7.6, 3.25, 20.25);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.35), new THREE.MeshBasicMaterial({ map: archTex }));
    panel.position.set(7.6, 3.25, 20.42);
    group.add(panel);
  }

  // ---------- 건물 3채 ----------
  const bHosp = buildHospital(BUILDINGS[0]);
  group.add(bHosp);
  const bFire = buildFire(BUILDINGS[1]);
  group.add(bFire.group);
  const beacons = bFire.beacons;
  const bGarage = buildGarage(BUILDINGS[2]);
  group.add(bGarage);

  // ---------- 나만의 공룡 전시대 ----------
  const standees = buildDisplayStand(completedDinos);
  group.add(standees.group);

  // ---------- 4방향 입구 아치 + 표지판 + 바리케이드 소품 ----------
  const woodInstances = [];   // 기둥·통나무 (나무색 인스턴스로 합침)
  const foliageInstances = []; // 나무·덤불·바리케이드 둥근 잎 (인스턴스로 합침)
  const trunkInstances = [];

  // 마을 아치 기둥·윗 통나무 + 옆 표지판 기둥
  for (const sx of [-5.7, 5.7]) woodInstances.push({ x: sx, y: 3.2, z: 20.0, sx: 1.5, sy: 6.4, sz: 1.5, color: 0xb07b4a });
  woodInstances.push({ x: 0, y: 6.55, z: 20.0, rz: Math.PI / 2, sx: 1.4, sy: 12.0, sz: 1.4, color: 0x9c6a3e });
  woodInstances.push({ x: 7.6, y: 1.3, z: 20.25, sx: 1.15, sy: 2.6, sz: 1.15, color: 0xa06c3f });

  for (const gate of GATES) {
    const gGroup = new THREE.Group();
    gGroup.position.set(gate.x, 0, gate.z);
    gGroup.rotation.y = gate.yaw;
    const cosY = Math.cos(gate.yaw), sinY = Math.sin(gate.yaw);
    const toWorld = (lx, lz) => ({ x: gate.x + lx * cosY + lz * sinY, z: gate.z - lx * sinY + lz * cosY });
    // 기둥 2개 + 윗 통나무
    for (const sx of [-4.1, 4.1]) {
      const w = toWorld(sx, 0);
      woodInstances.push({ x: w.x, y: 2.55, z: w.z, sx: 1.5, sy: 5.1, sz: 1.5, color: 0xb98550 });
    }
    const top = toWorld(0, 0);
    woodInstances.push({ x: top.x, y: 5.15, z: top.z, ry: gate.yaw, rz: Math.PI / 2, sx: 1.4, sy: 8.9, sz: 1.4, color: 0xa06c3f });
    // 둥근 나무 바리케이드 3그루
    for (const [bx, bs] of [[-2.3, 1.6], [0, 1.8], [2.3, 1.6]]) {
      const w = toWorld(bx, 0);
      foliageInstances.push({ x: w.x, y: 1.35, z: w.z, sx: bs, sy: bs * 0.9, sz: bs, color: 0x58b156 });
    }
    // 표지판 (나무 판 + 글씨)
    add(gGroup, rbox(6.0, 2.45, 0.28, 0.26, 3), signFrameMat, 0, 3.45, 0.05);
    const tex = makeSignTexture(gate.emoji, gate.name, gate.sub, gate.color);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.1), new THREE.MeshBasicMaterial({ map: tex }));
    panel.position.set(0, 3.45, -0.12);
    panel.rotation.y = Math.PI;
    gGroup.add(panel);
    group.add(gGroup);
  }

  // ---------- 나무 · 바위 · 꽃밭 (인스턴스 배치) ----------
  const taken = []; // 배치 금지 구역(점 + 반지름)
  for (const b of BUILDINGS) taken.push({ x: b.x, z: b.z, r: b.r + 5.5 });
  for (const h of HILLS) taken.push({ x: h.x, z: h.z, r: 14 });
  for (const k of BIG_ROCKS) taken.push({ x: k.x, z: k.z, r: 4.5 });
  for (const g of GATES) taken.push({ x: g.x, z: g.z, r: 9.5 });
  for (const s of STARS) taken.push({ x: s.x, z: s.z, r: 3.6 });
  taken.push({ x: DISPLAY.x, z: DISPLAY.z, r: 7.5 });
  taken.push({ x: PLAZA.x, z: PLAZA.z, r: PLAZA.r + 4.5 });
  // 공룡 산책 구역은 나무가 가리지 않게 비워 둡니다
  taken.push({ x: 97, z: 12, r: 11.5 });
  taken.push({ x: -12, z: -6, r: 11.5 });

  const roadSamples = samples;
  function nearRoadDist(x, z) {
    let best = Infinity;
    for (let i = 0; i < roadSamples.length; i += 2) {
      const s = roadSamples[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < best) best = d;
    }
    return best;
  }
  function canPlace(x, z, clear, minR = 8, maxR = 98.5) {
    const rr = Math.hypot(x, z);
    if (rr < minR || rr > maxR) return false;
    if (nearRoadDist(x, z) < 6 + clear) return false;
    if (Math.abs(x) < DRIVEWAY.halfW + 2.5 + clear && z > DRIVEWAY.z0 - 4 && z < DRIVEWAY.z1 + 4) return false;
    for (const t of taken) if (Math.hypot(t.x - x, t.z - z) < t.r + clear) return false;
    return true;
  }
  function scatter(count, clear, minR, maxR, fn) {
    let placed = 0, tries = 0;
    while (placed < count && tries < 6000) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (maxR - minR) + minR;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (!canPlace(x, z, clear, minR, maxR)) continue;
      if (fn(x, z) === false) continue;
      taken.push({ x, z, r: clear });
      placed++;
    }
  }

  const cherryCols = [0xff9ecb, 0xffb3d6, 0xff8fc2, 0xffa6cf];
  const greenCols = [0x5fb84f, 0x4fa845, 0x74c65c, 0x58ad4a];
  const trunkCols = [0x8b5a3c, 0x7d4f33, 0x94633f];

  function addTree(x, z, kind) {
    const h = kind === 'cherry' ? 2.7 + rnd() * 0.7 : 2.2 + rnd() * 0.7;
    trunkInstances.push({ x, y: h / 2, z, sx: 1.15, sy: h, sz: 1.15, color: trunkCols[Math.floor(rnd() * trunkCols.length)] });
    const cols = kind === 'cherry' ? cherryCols : greenCols;
    const c0 = cols[Math.floor(rnd() * cols.length)];
    const c1 = cols[Math.floor(rnd() * cols.length)];
    const c2 = cols[Math.floor(rnd() * cols.length)];
    if (kind === 'cherry') {
      foliageInstances.push({ x, y: h + 1.5, z, sx: 2.55, sy: 2.15, sz: 2.55, color: c0 });
      const a = rnd() * Math.PI * 2;
      foliageInstances.push({ x: x + Math.cos(a) * 1.55, y: h + 1.0, z: z + Math.sin(a) * 1.55, sx: 1.75, sy: 1.45, sz: 1.75, color: c1 });
      foliageInstances.push({ x: x - Math.cos(a) * 0.9, y: h + 2.55, z: z - Math.sin(a) * 0.9, sx: 1.45, sy: 1.3, sz: 1.45, color: c2 });
    } else {
      foliageInstances.push({ x, y: h + 1.35, z, sx: 2.4, sy: 2.55, sz: 2.4, color: c0 });
      const a = rnd() * Math.PI * 2;
      foliageInstances.push({ x: x + Math.cos(a) * 1.4, y: h + 0.65, z: z + Math.sin(a) * 1.4, sx: 1.65, sy: 1.5, sz: 1.65, color: c1 });
      foliageInstances.push({ x: x, y: h + 2.95, z, sx: 1.4, sy: 1.35, sz: 1.4, color: c2 });
    }
  }

  // 언덕 위에도 나무 2그루씩 (언덕이 입체적으로 보이게)
  for (const h of HILLS) {
    for (let k = 0; k < 2; k++) {
      const a = 0.7 + k * 2.6 + h.x * 0.13;
      const off = 3.0 + k * 1.2;
      const hx = h.x + Math.cos(a) * off, hz = h.z + Math.sin(a) * off;
      const baseY = 3.4 * Math.sqrt(Math.max(0, 1 - (off / 11.5) * (off / 11.5))) - 0.15;
      const th = 2.0 + k * 0.4;
      trunkInstances.push({ x: hx, y: baseY + th / 2, z: hz, sx: 0.95, sy: th, sz: 0.95, color: trunkCols[k % trunkCols.length] });
      const cols = k === 0 ? greenCols : cherryCols;
      const c0 = cols[(k + Math.floor(h.x)) & 3];
      foliageInstances.push({ x: hx, y: baseY + th + 1.1, z: hz, sx: 1.9, sy: 1.9, sz: 1.9, color: c0 });
      foliageInstances.push({ x: hx + 0.7, y: baseY + th + 0.5, z: hz - 0.5, sx: 1.25, sy: 1.15, sz: 1.25, color: cols[(k + 1) & 3] });
    }
  }

  scatter(24, 3.0, 8, 96, (x, z) => { addTree(x, z, 'cherry'); return true; });
  scatter(36, 2.8, 8, 97, (x, z) => { addTree(x, z, 'green'); return true; });
  scatter(22, 2.2, 8, 97, (x, z) => {
    const s = 1.2 + rnd() * 0.9;
    foliageInstances.push({ x, y: s * 0.62, z, sx: s * 1.25, sy: s * 0.85, sz: s * 1.25, color: greenCols[Math.floor(rnd() * greenCols.length)] });
    return true;
  });

  // 꽃밭 (InstancedMesh 1개 · 색은 instanceColor)
  const flowerTrans = [];
  {
    const fcols = [0xff7aa8, 0xffd23f, 0xff8a4a, 0xc98bff, 0xffffff, 0xff5f6d];
    let clusters = 0, tries = 0;
    while (clusters < 20 && tries < 3000) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = 10 + rnd() * 86;
      const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
      if (!canPlace(cx, cz, 0.5, 8, 98)) continue;
      const col = fcols[clusters % fcols.length];
      const n = 5 + Math.floor(rnd() * 5);
      for (let i = 0; i < n; i++) {
        const fa = rnd() * Math.PI * 2, fr = 0.4 + rnd() * 1.9;
        flowerTrans.push({
          x: cx + Math.cos(fa) * fr, y: 0.32, z: cz + Math.sin(fa) * fr,
          sx: 0.34 + rnd() * 0.14, sy: 0.3, sz: 0.34 + rnd() * 0.14,
          color: i % 3 === 2 ? 0xfff3b0 : col,
        });
      }
      taken.push({ x: cx, z: cz, r: 2.2 });
      clusters++;
    }
  }
  group.add(makeInstanced(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), flowerTrans));

  // 바위 (큰 바위 + 작은 장식 바위)
  const rockTrans = [];
  for (const k of BIG_ROCKS) {
    rockTrans.push({ x: k.x, y: k.r * 0.38, z: k.z, ry: rnd() * 6, sx: k.r * 1.12, sy: k.r * 0.82, sz: k.r * 1.02, color: 0x9a9a92 });
  }
  scatter(26, 2.0, 9, 98, (x, z) => {
    const s = 0.7 + rnd() * 1.1;
    rockTrans.push({ x, y: s * 0.4, z, ry: rnd() * 6, sx: s * 1.15, sy: s * 0.8, sz: s, color: rnd() > 0.5 ? 0xa8a69c : 0x8f9096 });
    return true;
  });
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  group.add(makeInstanced(rockGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true }), rockTrans));

  // 나무 기둥 + 아치 기둥 (한 인스턴스로)
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 1, 8);
  group.add(makeInstanced(trunkGeo, woodMat, trunkInstances.concat(woodInstances), { castShadow: false }));

  // 잎(나무·덤불·바리케이드) — 한 인스턴스로
  const foliageGeo = new THREE.SphereGeometry(1, 12, 9);
  group.add(makeInstanced(foliageGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }), foliageInstances));

  // ---------- 황금 별 10개 (InstancedMesh 1개) ----------
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffcf3a, roughness: 0.28, metalness: 0.35, emissive: 0xd08a00, emissiveIntensity: 0.55,
  });
  const starMesh = new THREE.InstancedMesh(starGeometry(1, 0.46, 0.3), starMat, STAR_TOTAL);
  starMesh.frustumCulled = false;
  group.add(starMesh);
  const starTmp = new THREE.Matrix4();
  const starQ = new THREE.Quaternion();
  const starE = new THREE.Euler();
  const starP = new THREE.Vector3();
  const starS = new THREE.Vector3();
  function updateStars(time, collectedSet) {
    for (const st of STARS) {
      const idx = st.id - 1;
      if (collectedSet && collectedSet.has(st.id)) {
        starP.set(0, -100, 0); starS.set(0, 0, 0); starE.set(0, 0, 0);
      } else {
        starP.set(st.x, 2.35 + Math.sin(time * 2.2 + st.id * 1.3) * 0.32, st.z);
        starS.set(1.5, 1.5, 1.5);
        starE.set(0, time * 1.7 + st.id, 0.12);
      }
      starQ.setFromEuler(starE);
      starTmp.compose(starP, starQ, starS);
      starMesh.setMatrixAt(idx, starTmp);
    }
    starMesh.instanceMatrix.needsUpdate = true;
  }
  updateStars(0, new Set());

  // ---------- 구름 ----------
  const cloudGroup = new THREE.Group();
  {
    const trans = [];
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, rr = 120 + rnd() * 170;
      const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr, cy = 72 + rnd() * 34;
      const s = 7 + rnd() * 6;
      trans.push({ x: cx, y: cy, z: cz, sx: s * 1.7, sy: s * 0.65, sz: s, color: 0xffffff });
      trans.push({ x: cx + s * 1.1, y: cy + s * 0.22, z: cz + 1, sx: s * 1.1, sy: s * 0.6, sz: s * 0.8, color: 0xffffff });
      trans.push({ x: cx - s * 1.2, y: cy + s * 0.12, z: cz - 1, sx: s * 1.0, sy: s * 0.5, sz: s * 0.75, color: 0xf7fbff });
    }
    cloudGroup.add(makeInstanced(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), trans));
  }
  group.add(cloudGroup);

  // ---------- 업데이트 ----------
  function update(dt, time, camera) {
    sky.position.set(camera.position.x, 0, camera.position.z);
    sunDisc.position.set(camera.position.x - 120, 130, camera.position.z - 290);
    cloudGroup.position.x = Math.sin(time * 0.02) * 14;
    // 경광등 반짝
    for (const b of beacons) {
      b.mat.emissiveIntensity = 0.5 + 2.2 * Math.max(0, Math.sin(time * 6 + b.phase));
    }
    // 분수 물결
    fTop.position.y = 4.5 + Math.sin(time * 2.6) * 0.12;
    fTop.scale.setScalar(1 + Math.sin(time * 2.6) * 0.06);
    fMats.water.emissiveIntensity = 0.4 + 0.14 * Math.sin(time * 3.1);
    // 깃발 흔들
    for (const f of flags) f.rotation.y = Math.sin(time * 2.8 + f.userData.phase) * 0.28;
    // 전시대 흔들
    standees.update(dt, time);
  }

  function dispose() {
    standees.dispose();
    disposeTree(group);
    skyMat.dispose();
    sunMat.dispose();
    sunHaloMat.dispose();
    tileTex.dispose();
  }

  return { group, update, dispose, updateStars, standees, beacons, starMat };
}

// ---------- 나만의 공룡 전시대 (색칠나라 완성 그림 2D 스탠디) ----------
function buildDisplayStand(completedDinos) {
  const g = new THREE.Group();
  g.position.set(DISPLAY.x, 0, DISPLAY.z);
  g.rotation.y = DISPLAY.yaw;

  const base = add(g, new THREE.CylinderGeometry(3.5, 3.7, 0.5, 26), M(0xffd9ef, { roughness: 0.7 }), 0, 0.25, 0);
  base.castShadow = true; base.receiveShadow = true;
  add(g, new THREE.TorusGeometry(3.5, 0.22, 8, 30), M(0xffffff, { roughness: 0.5 }), 0, 0.52, 0, Math.PI / 2, 0, 0);

  const pedGeo = new THREE.CylinderGeometry(0.9, 1.05, 0.5, 16);
  const peds = [-2.1, 0, 2.1].map((sx) => ({ x: sx, y: 0.62, z: 0.3 }));
  g.add(makeInstanced(pedGeo, M(0xfff3fb, { roughness: 0.6 }), peds));

  const slots = [];
  const texLoader = new THREE.TextureLoader();
  const list = (completedDinos || []).slice(0, DISPLAY.slots);
  let disposed = false;
  for (let i = 0; i < DISPLAY.slots; i++) {
    const rec = list[i];
    let mat;
    let kind = 'default';
    let id = null;
    if (rec && rec.png) {
      kind = 'paint';
      id = rec.id;
      mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.06, side: THREE.DoubleSide, toneMapped: true });
      // 로딩 전에는 기본 캐릭터로 잠깐 보여 준다 (깜빡임 방지)
      mat.map = new THREE.CanvasTexture(makeDefaultStandeeCanvas(i));
      mat.map.colorSpace = THREE.SRGBColorSpace;
      texLoader.load(rec.png, (tex) => {
        if (disposed) { tex.dispose(); return; }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        if (mat.map) mat.map.dispose();
        mat.map = tex;
        mat.needsUpdate = true;
        slot.loaded = true;
      }, undefined, () => { slot.error = true; });
    } else {
      const tex = new THREE.CanvasTexture(makeDefaultStandeeCanvas(i));
      tex.colorSpace = THREE.SRGBColorSpace;
      mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide });
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), mat);
    mesh.position.set(-2.1 + i * 2.1, 3.05, 0.25);
    mesh.rotation.y = Math.PI; // 광장(마을) 쪽을 바라봄
    g.add(mesh);
    const slot = { index: i, kind, id, mesh, mat, loaded: kind === 'default', error: false, wiggleT: 0, baseY: 3.05 };
    slots.push(slot);
  }

  let wiggleCount = 0;
  function wiggle() {
    wiggleCount++;
    for (const s of slots) s.wiggleT = 1.5;
  }
  function update(dt, time) {
    for (const s of slots) {
      if (s.wiggleT > 0) {
        s.wiggleT = Math.max(0, s.wiggleT - dt);
        const k = s.wiggleT / 1.5;
        s.mesh.rotation.z = Math.sin((1.5 - s.wiggleT) * 16 + s.index) * 0.16 * k;
        s.mesh.position.y = s.baseY + Math.abs(Math.sin((1.5 - s.wiggleT) * 9)) * 0.35 * k;
      } else {
        // 평소에도 살랑살랑
        s.mesh.rotation.z = Math.sin(time * 1.7 + s.index * 1.3) * 0.035;
        s.mesh.position.y = s.baseY + Math.sin(time * 2.1 + s.index) * 0.06;
      }
    }
  }
  function dispose() {
    disposed = true;
    for (const s of slots) { if (s.mat.map) s.mat.map.dispose(); }
  }
  const mode = slots.some((s) => s.kind === 'paint') ? 'paint' : 'default';
  return {
    group: g, slots, mode, wiggle, update, dispose,
    ids: slots.filter((s) => s.id).map((s) => s.id),
    get wiggleCount() { return wiggleCount; },
  };
}
