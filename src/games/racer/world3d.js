// GAME 03 꼬마 자동차 레이서 — 코스 6종의 3D 세계 (둥글둥글·말랑말랑 픽사풍 장난감 세상)
// 하늘 그라데이션 돔 · 따뜻한 햇살 · 둥근 도로/연석 · 테마별 둥근 소품 · 황금 별 · 부스트 패드 · 점프대
import { THREE, rbox, add, starGeometry, disposeTree } from './util3d.js';
import {
  LENGTH, HALF_WIDTH, roadCenter, roadSlope, starLayout, BOOST_PADS, JUMP_RAMPS,
} from './track.js';
import { THEMES } from './data.js';

function roundRectPath(x, px, py, w, h, r) {
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
}

function makeFacadeTexture(wall, win) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = wall; x.fillRect(0, 0, 128, 160);
  x.fillStyle = 'rgba(255,255,255,0.28)'; x.fillRect(0, 0, 128, 12);
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      const px = 12 + col * 38, py = 18 + r * 34;
      x.fillStyle = '#ffffff';
      roundRectPath(x, px - 3, py - 3, 30, 27, 8); x.fill();
      x.fillStyle = win;
      roundRectPath(x, px, py, 24, 21, 6); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.5)';
      roundRectPath(x, px + 3, py + 2, 8, 17, 4); x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

function makeCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#ff8a3d'; x.fillRect(0, 0, 256, 64);
  const sq = 14, ox = 6, oy = 6;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 17; col++) {
      x.fillStyle = (r + col) % 2 === 0 ? '#2b2b33' : '#ffffff';
      x.fillRect(ox + col * sq, oy + r * sq, sq, sq);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFlakeTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.arc(16, 16, 15, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function buildWorld(courseId) {
  const theme = THEMES[courseId] || THEMES.park;
  const group = new THREE.Group();
  let seed = 20261228;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---------- 공유 재질 / 기본 도형 ----------
  const matCache = new Map();
  const M = (color, opts = {}) => {
    const key = String(color) + '|' + JSON.stringify(opts);
    if (!matCache.has(key)) {
      matCache.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0.02 }, opts)));
    }
    return matCache.get(key);
  };
  const uSphere = new THREE.SphereGeometry(1, 16, 12);
  const uCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const uCone = new THREE.ConeGeometry(1, 1, 16);
  const blob = (parent, mat, x, y, z, sx, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(uSphere, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
  };
  const cyl = (parent, mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(uCyl, mat);
    m.position.set(x, y, z); m.scale.set(r, h, r); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  };
  const cone = (parent, mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(uCone, mat);
    m.position.set(x, y, z); m.scale.set(r, h, r); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  };
  const torus = (parent, mat, x, y, z, R, t, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, 10, 24, arc), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  };

  // ---------- 하늘 그라데이션 돔 + 해 ----------
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(theme.skyTop) },
      bottomColor: { value: new THREE.Color(theme.skyBottom) },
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
        // 지평선 바로 위부터 파랗고 선명한 하늘이 보이도록 완만하게 섞음
        float t = smoothstep(0.0, 0.30, dir.y);
        vec3 col = mix(bottomColor, topColor, t);
        col = mix(col, bottomColor, smoothstep(0.07, 0.0, dir.y) * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), skyMat);
  sky.renderOrder = -10;
  group.add(sky);

  // 따뜻한 해 또는 달
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0, fog: false, transparent: true, opacity: 1 });
  const sunHaloMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, fog: false, transparent: true, opacity: 0.16, depthWrite: false });
  const sun = new THREE.Group();
  add(sun, new THREE.SphereGeometry(11, 20, 14), sunMat);
  add(sun, new THREE.SphereGeometry(20, 20, 14), sunHaloMat);
  group.add(sun);

  // ---------- 땅 ----------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1500),
    new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 0.96, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -(LENGTH / 2) + 40);
  ground.receiveShadow = true;
  group.add(ground);

  // 부드러운 색 반점(잔디·모래·눈밭 결)
  for (let i = 0; i < 26; i++) {
    const s = -10 + (i / 26) * (LENGTH + 80) + rnd() * 20;
    const side = i % 2 === 0 ? -1 : 1;
    const off = 14 + rnd() * 32;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 22),
      M(theme.patches[i % theme.patches.length], { roughness: 1 })
    );
    disc.rotation.x = -Math.PI / 2;
    const rr = 5 + rnd() * 9;
    disc.scale.set(rr * 1.4, rr, 1);
    disc.position.set(roadCenter(s) + side * off, 0.025, -s);
    group.add(disc);
  }

  // 해변: 반짝이는 바다(오른쪽 가까이) + 흰 파도띠 (멀리까지 선명한 바다빛)
  if (courseId === 'beach') {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(430, 1400),
      new THREE.MeshStandardMaterial({ color: 0x27c1e8, roughness: 0.16, metalness: 0.2, emissive: 0x159fd4, emissiveIntensity: 0.22, fog: false })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(22 + 215, -0.2, -(LENGTH / 2) + 40);
    group.add(sea);
    const shallow = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 1400),
      new THREE.MeshStandardMaterial({ color: 0x7be8f4, roughness: 0.25, emissive: 0x55d6ea, emissiveIntensity: 0.25, fog: false })
    );
    shallow.rotation.x = -Math.PI / 2;
    shallow.position.set(24.5, -0.17, -(LENGTH / 2) + 40);
    group.add(shallow);
    const foam = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1400),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.45, fog: false })
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(19.4, -0.12, -(LENGTH / 2) + 40);
    group.add(foam);
  }

  // ---------- 도로 리본 + 빨강·흰 연석 ----------
  const S_MIN = -30, S_MAX = LENGTH + 34, STEP = 4;
  const segCount = Math.ceil((S_MAX - S_MIN) / STEP);
  const roadPositions = [];
  const roadIndices = [];
  const CURB_W = 0.8;
  const curbPositions = { '-1': [], '1': [] };
  const curbColors = { '-1': [], '1': [] };
  const curbIndices = { '-1': [], '1': [] };
  const colA = new THREE.Color(theme.curbA);
  const colB = new THREE.Color(theme.curbB);
  for (let i = 0; i <= segCount; i++) {
    const s = S_MIN + (i / segCount) * (S_MAX - S_MIN);
    const c = roadCenter(s);
    const sl = roadSlope(s);
    const n = Math.hypot(1, sl);
    const px = 1 / n, pz = sl / n;
    roadPositions.push(
      c - HALF_WIDTH * px, 0.05, -s - HALF_WIDTH * pz,
      c + HALF_WIDTH * px, 0.05, -s + HALF_WIDTH * pz
    );
    if (i < segCount) {
      const a = i * 2, b = i * 2 + 1, c2 = i * 2 + 2, d = i * 2 + 3;
      roadIndices.push(a, b, c2, b, d, c2);
    }
    const col = Math.floor(i / 1) % 2 === 0 ? colA : colB;
    for (const side of [-1, 1]) {
      const inW = HALF_WIDTH, outW = HALF_WIDTH + CURB_W;
      curbPositions[side].push(
        c + side * inW * px, 0.095, -s + side * inW * pz,
        c + side * outW * px, 0.095, -s + side * outW * pz
      );
      curbColors[side].push(col.r, col.g, col.b, col.r, col.g, col.b);
      if (i < segCount) {
        const a = i * 2, b = i * 2 + 1, c2 = i * 2 + 2, d = i * 2 + 3;
        curbIndices[side].push(a, b, c2, b, d, c2);
      }
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();
  const road = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({ color: theme.road, roughness: 0.88, side: THREE.DoubleSide }));
  road.receiveShadow = true;
  group.add(road);

  for (const side of [-1, 1]) {
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions[side], 3));
    cg.setAttribute('color', new THREE.Float32BufferAttribute(curbColors[side], 3));
    cg.setIndex(curbIndices[side]);
    cg.computeVertexNormals();
    const mesh = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }));
    group.add(mesh);
  }

  // 가운데 점선(둥근 막대) — InstancedMesh
  {
    const dashGeo = rbox(0.28, 0.06, 2.1, 0.03, 2);
    const dashMat = new THREE.MeshStandardMaterial({ color: theme.line, roughness: 0.6 });
    const count = Math.floor((LENGTH + 50) / 8);
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const s = -18 + i * 8;
      dummy.position.set(roadCenter(s), 0.085, -s);
      dummy.rotation.set(0, -Math.atan(roadSlope(s)), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashes.setMatrixAt(i, dummy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    group.add(dashes);
  }

  // 도로 옆 안전 포스트 (알록달록 둥근 기둥) — InstancedMesh 2개
  {
    const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.95, 10);
    const ballGeo = new THREE.SphereGeometry(0.26, 12, 10);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const step = 14;
    const perSide = Math.floor((LENGTH + 40) / step);
    const total = perSide * 2;
    const posts = new THREE.InstancedMesh(postGeo, postMat, total);
    const balls = new THREE.InstancedMesh(ballGeo, ballMat, total);
    const dummy = new THREE.Object3D();
    const cA = new THREE.Color(theme.postA), cB = new THREE.Color(theme.postB);
    let idx = 0;
    for (let side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const s = -10 + i * step;
        const c = roadCenter(s), sl = roadSlope(s), n = Math.hypot(1, sl);
        const px = 1 / n, pz = sl / n;
        const off = HALF_WIDTH + 1.7;
        const x = c + side * off * px, z = -s + side * off * pz;
        dummy.position.set(x, 0.48, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        posts.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(x, 1.1, z); dummy.updateMatrix();
        balls.setMatrixAt(idx, dummy.matrix);
        const col = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? cA : cB;
        posts.setColorAt(idx, col);
        balls.setColorAt(idx, col);
        idx++;
      }
    }
    posts.instanceMatrix.needsUpdate = true; balls.instanceMatrix.needsUpdate = true;
    if (posts.instanceColor) posts.instanceColor.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    group.add(posts); group.add(balls);
  }

  // ---------- 시작선 · 결승선 체크무늬 ----------
  const checkerTex = makeCheckerTexture();
  function addCheckerLine(sLine) {
    const g = new THREE.Group();
    const c = roadCenter(sLine), sl = roadSlope(sLine);
    const cols = 13, rows = 2, tile = (HALF_WIDTH * 2) / cols;
    const white = M(0xffffff, { roughness: 0.5 });
    const black = M(0x2b2b33, { roughness: 0.5 });
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const lat = -HALF_WIDTH + tile * (k + 0.5);
        add(g, rbox(tile * 0.96, 0.06, 1.0, 0.03, 2), (r + k) % 2 === 0 ? white : black,
          c + lat, 0.105, -sLine + (r - 0.5) * 1.0, 0, -Math.atan(sl), 0);
      }
    }
    return g;
  }
  group.add(addCheckerLine(0));
  group.add(addCheckerLine(LENGTH));

  // ---------- 결승 아치 (체크무늬 배너 + 풍선 + 별) ----------
  const balloons = [];
  {
    const s = LENGTH;
    const c = roadCenter(s);
    const arch = new THREE.Group();
    const pillarMat = M(0xffffff, { roughness: 0.4 });
    for (const sx of [-1, 1]) {
      cyl(arch, pillarMat, sx * (HALF_WIDTH + 1.3), 3.5, 0, 0.5, 7.0);
      blob(arch, M(theme.curbA, { roughness: 0.4 }), sx * (HALF_WIDTH + 1.3), 7.1, 0, 0.72, 0.72, 0.72);
      const star = add(arch, starGeometry(0.62, 0.3, 0.24), M(0xffd23f, { emissive: 0xffa800, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.3 }),
        sx * (HALF_WIDTH + 1.3), 8.35, 0);
      star.userData.isArchStar = true;
    }
    const sideMat = M(0xff8a3d, { roughness: 0.5 });
    const bannerMats = [sideMat, sideMat, sideMat, sideMat,
      new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.5 })];
    const banner = new THREE.Mesh(rbox(2 * (HALF_WIDTH + 2.4), 1.8, 0.7, 0.3, 4), bannerMats);
    banner.position.set(0, 7.5, 0);
    arch.add(banner);
    // 풍선 다발
    const bCols = [0xff6b6b, 0xffd23f, 0x6bd4ff, 0x8ee06b, 0xd39bff, 0xff9bc8];
    for (let i = 0; i < 6; i++) {
      const b = blob(arch, M(bCols[i], { roughness: 0.25, metalness: 0.05 }), -5.5 + i * 2.2, 9.4 + (i % 2) * 0.55, 0.2, 0.62, 0.72, 0.62);
      b.userData.phase = i * 1.1;
      balloons.push(b);
    }
    arch.position.set(c, 0, -s);
    group.add(arch);
  }

  // ---------- 황금 별 12개 ----------
  const starGeo = starGeometry(0.95, 0.46, 0.32);
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd84a, emissive: 0xffa200, emissiveIntensity: 0.65, metalness: 0.35, roughness: 0.22,
  });
  const stars = [];
  const layout = starLayout(courseId);
  layout.forEach((st, i) => {
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.position.set(roadCenter(st.s) + st.lateral, 1.8, -st.s);
    mesh.castShadow = false;
    group.add(mesh);
    stars.push({ mesh, s: st.s, lateral: st.lateral, baseY: 1.8, phase: i * 0.7, collected: false, pop: 0 });
  });

  // ---------- 부스트 패드 (슝~!) ----------
  const pads = [];
  BOOST_PADS.forEach((s, i) => {
    const pg = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x7ff0ff, emissive: 0x00c8ff, emissiveIntensity: 1.0, roughness: 0.35 });
    const chevMat = new THREE.MeshStandardMaterial({ color: 0xfff37a, emissive: 0xffcc00, emissiveIntensity: 1.5, roughness: 0.35 });
    add(pg, rbox(4.6, 0.09, 5.6, 0.045, 3), baseMat, 0, 0.115, 0);
    for (let k = 0; k < 3; k++) {
      const z = -1.7 + k * 1.55;
      add(pg, rbox(1.55, 0.11, 0.34, 0.09, 2), chevMat, -0.42, 0.18, z + 0.26, 0, 0.62, 0);
      add(pg, rbox(1.55, 0.11, 0.34, 0.09, 2), chevMat, 0.42, 0.18, z + 0.26, 0, -0.62, 0);
    }
    pg.position.set(roadCenter(s), 0, -s);
    pg.rotation.y = -Math.atan(roadSlope(s));
    group.add(pg);
    pads.push({ s, lateral: 0, group: pg, baseMat, chevMat, used: false, phase: i * 2.1 });
  });

  // ---------- 점프대 (귀여운 둥근 언덕) ----------
  const ramps = [];
  JUMP_RAMPS.forEach((s) => {
    const rg = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xfff1a8, roughness: 0.45, emissive: 0xffc800, emissiveIntensity: 0.12 })
    );
    dome.scale.set(2.7, 0.68, 2.35);
    rg.add(dome);
    for (const zz of [-0.7, 0.7]) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.11, 8, 22, Math.PI), M(0xffffff, { roughness: 0.45 }));
      stripe.scale.set(1.0, 0.36, 2.1);
      stripe.position.set(0, 0.06, zz * 0.4);
      stripe.rotation.x = Math.PI;
      rg.add(stripe);
    }
    // 양옆 알록달록 깃발
    for (const sx of [-1, 1]) {
      cyl(rg, M(0xffffff, { roughness: 0.4 }), sx * 2.55, 1.05, 0, 0.07, 2.1);
      cone(rg, M(sx < 0 ? 0xff7aa8 : 0x6bd4ff, { roughness: 0.45 }), sx * 2.55 + 0.28, 1.82, 0, 0.3, 0.56, 0, 0, Math.PI / 2).scale.set(0.28, 0.56, 1);
    }
    rg.position.set(roadCenter(s), 0, -s);
    rg.rotation.y = -Math.atan(roadSlope(s));
    group.add(rg);
    ramps.push({ s, lateral: 0, group: rg, used: false });
  });

  // ---------- 구름 (차를 따라다니며 둥실둥실) ----------
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: theme.cloud, roughness: 1, metalness: 0, emissive: theme.cloud, emissiveIntensity: 0.46,
  });
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const cg = new THREE.Group();
    const sc = 1.5 + rnd() * 1.7;
    blob(cg, cloudMat, 0, 0, 0, 3.2 * sc, 2.0 * sc, 2.4 * sc);
    blob(cg, cloudMat, 2.5 * sc, -0.35 * sc, 0.2 * sc, 2.2 * sc, 1.5 * sc, 1.8 * sc);
    blob(cg, cloudMat, -2.4 * sc, -0.25 * sc, 0.3 * sc, 2.0 * sc, 1.4 * sc, 1.7 * sc);
    blob(cg, cloudMat, 0.9 * sc, 0.95 * sc, 0.1 * sc, 1.8 * sc, 1.4 * sc, 1.5 * sc);
    blob(cg, cloudMat, -0.9 * sc, 0.7 * sc, -0.2 * sc, 1.6 * sc, 1.2 * sc, 1.4 * sc);
    cg.position.set(-75 + rnd() * 150, 23 + rnd() * 15, -40 - rnd() * 170);
    cloudGroup.add(cg);
    clouds.push({ g: cg, v: 0.5 + rnd() * 0.7 });
  }
  group.add(cloudGroup);

  // ---------- 겨울 눈송이 (Points) ----------
  let snow = null;
  if (courseId === 'snow') {
    const N = 420;
    const pos = new Float32Array(N * 3);
    const vy = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rnd() - 0.5) * 80;
      pos[i * 3 + 1] = rnd() * 30;
      pos[i * 3 + 2] = (rnd() - 0.5) * 80;
      vy[i] = 2.2 + rnd() * 2.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: makeFlakeTexture(), size: 0.55, transparent: true, depthWrite: false, opacity: 0.95, color: 0xffffff,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    const snowGroup = new THREE.Group();
    snowGroup.add(pts);
    group.add(snowGroup);
    snow = { pts, pos, vy, N, geo, snowGroup };
  }

  // ---------- 코스별 둥근 소품 ----------
  const propsGroup = new THREE.Group();
  group.add(propsGroup);

  const kit = {
    tree() {
      const g = new THREE.Group();
      cyl(g, M(0x9b6b4a, { roughness: 0.8 }), 0, 1.6, 0, 0.45, 3.2);
      const greens = [0x4fbf4a, 0x62d05a, 0x3fae45];
      blob(g, M(greens[0], { roughness: 0.75 }), 0, 4.6, 0, 2.3, 2.0, 2.3);
      blob(g, M(greens[1], { roughness: 0.75 }), 1.5, 3.8, 0.3, 1.6, 1.5, 1.6);
      blob(g, M(greens[2], { roughness: 0.75 }), -1.4, 3.9, -0.3, 1.5, 1.4, 1.5);
      blob(g, M(greens[1], { roughness: 0.75 }), 0.2, 3.5, 1.3, 1.4, 1.2, 1.4);
      for (let i = 0; i < 3; i++) blob(g, M(0xff5b5b, { roughness: 0.4 }), -0.9 + i * 0.9, 3.5 + (i % 2) * 1.0, -1.6 - (i % 2) * 0.2, 0.3, 0.3, 0.3);
      return g;
    },
    bush() {
      const g = new THREE.Group();
      blob(g, M(0x58c653, { roughness: 0.8 }), 0, 0.85, 0, 1.25, 1.0, 1.25);
      blob(g, M(0x6fd867, { roughness: 0.8 }), 1.0, 0.65, 0.2, 0.95, 0.75, 0.95);
      blob(g, M(0x49b44b, { roughness: 0.8 }), -1.0, 0.6, -0.2, 0.9, 0.7, 0.9);
      blob(g, M(0xff90b8, { roughness: 0.5 }), 0.3, 1.7, 0, 0.26, 0.26, 0.26);
      blob(g, M(0xffe066, { roughness: 0.5 }), -0.75, 1.18, 0.25, 0.22, 0.22, 0.22);
      return g;
    },
    flowers() {
      const g = new THREE.Group();
      blob(g, M(0x5cc25a, { roughness: 0.8 }), 0, 0.35, 0, 1.9, 0.55, 1.9);
      const cols = [0xff6b8b, 0xffd23f, 0xb78bff, 0xff9a4d, 0xff8ad4, 0x7ad8ff];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        const rr = 0.5 + (i % 3) * 0.5;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        cyl(g, M(0x4cae4c, { roughness: 0.8 }), x, 0.85, z, 0.06, 0.9);
        blob(g, M(cols[i % cols.length], { roughness: 0.45 }), x, 1.4, z, 0.3, 0.26, 0.3);
        blob(g, M(0xfff3a0, { roughness: 0.5 }), x, 1.5, z, 0.13, 0.12, 0.13);
      }
      return g;
    },
    palm() {
      const g = new THREE.Group();
      const trunk = M(0xb58452, { roughness: 0.85 });
      cyl(g, trunk, 0, 0.9, 0, 0.32, 1.9);
      cyl(g, trunk, 0.22, 2.55, 0, 0.28, 1.7, 0, 0, -0.16);
      cyl(g, trunk, 0.58, 4.05, 0, 0.24, 1.6, 0, 0, -0.28);
      cyl(g, trunk, 1.08, 5.4, 0, 0.2, 1.5, 0, 0, -0.36);
      const leafMats = [M(0x46b85a, { roughness: 0.6 }), M(0x5ed06e, { roughness: 0.6 })];
      const top = new THREE.Group();
      top.position.set(1.3, 6.05, 0);
      for (let i = 0; i < 7; i++) {
        const leaf = blob(top, leafMats[i % 2], 0, 0, 0, 2.3, 0.16, 0.62);
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / 7) * Math.PI * 2;
        pivot.rotation.z = -0.42;
        leaf.position.set(1.9, -0.15, 0);
        pivot.add(leaf);
        top.add(pivot);
      }
      g.add(top);
      blob(g, M(0x8a5a34, { roughness: 0.7 }), 1.2, 5.75, 0.35, 0.32, 0.32, 0.32);
      blob(g, M(0x8a5a34, { roughness: 0.7 }), 0.9, 5.7, -0.4, 0.3, 0.3, 0.3);
      return g;
    },
    swimRing() {
      const g = new THREE.Group();
      const cols = [0xff6f9c, 0xffffff, 0xff6f9c, 0xffffff];
      for (let i = 0; i < 4; i++) {
        const seg = torus(g, M(cols[i], { roughness: 0.32 }), 0, 0.55, 0, 1.15, 0.44, Math.PI / 2, 0, 0, Math.PI / 2);
        seg.rotation.z = (i * Math.PI) / 2;
      }
      return g;
    },
    umbrella() {
      const g = new THREE.Group();
      cyl(g, M(0xffffff, { roughness: 0.5 }), 0, 1.7, 0, 0.09, 3.4);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.3, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
        M(0xff7b7b, { roughness: 0.55 })
      );
      dome.position.y = 3.3; dome.scale.set(1, 0.58, 1); g.add(dome);
      const stripe = new THREE.Mesh(
        new THREE.SphereGeometry(2.32, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
        M(0xffffff, { roughness: 0.55, transparent: true, opacity: 0.92 })
      );
      stripe.position.y = 3.29; stripe.scale.set(0.55, 0.585, 1.05); g.add(stripe);
      return g;
    },
    beachBall() {
      const g = new THREE.Group();
      blob(g, M(0xfff6e8, { roughness: 0.35 }), 0, 0.72, 0, 0.72, 0.72, 0.72);
      torus(g, M(0xff5b6b, { roughness: 0.35 }), 0, 0.72, 0, 0.7, 0.11, 0, 0, 0);
      torus(g, M(0x4fb8ff, { roughness: 0.35 }), 0, 0.72, 0, 0.7, 0.11, Math.PI / 2, 0, 0);
      return g;
    },
    building() {
      const g = new THREE.Group();
      const walls = ['#ffb3c7', '#ffe08a', '#a8dcff', '#c3b3ff', '#a8f0c6', '#ffc2a1'];
      const wins = ['#fff2b0', '#d6f3ff', '#ffffff', '#ffe9a8', '#e6f7ff', '#fff7d6'];
      const idx = Math.floor(rnd() * walls.length);
      const w = 4.2 + rnd() * 2.0, h = 8 + rnd() * 5.5, d = 4.2 + rnd() * 1.5;
      const tex = makeFacadeTexture(walls[idx], wins[idx]);
      const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
      const body = new THREE.Mesh(rbox(w, h, d, 0.45, 4), bm);
      body.position.y = h / 2;
      g.add(body);
      add(g, rbox(w + 0.5, 0.55, d + 0.5, 0.25, 4), M(new THREE.Color(walls[idx]).multiplyScalar(0.92), { roughness: 0.7 }), 0, h + 0.2, 0);
      blob(g, M(0xffd23f, { roughness: 0.4 }), 0, h + 0.95, 0, 0.55, 0.55, 0.55);
      // 둥근 차양
      add(g, rbox(w * 0.7, 0.28, 0.9, 0.13, 3), M(new THREE.Color(walls[idx]).lerp(new THREE.Color(0xffffff), 0.4), { roughness: 0.6 }), 0, 3.0, d / 2 + 0.35);
      return g;
    },
    lamp() {
      const g = new THREE.Group();
      const met = M(0x5b6b8a, { roughness: 0.45, metalness: 0.35 });
      cyl(g, met, 0, 2.6, 0, 0.16, 5.2);
      blob(g, met, 0, 0.25, 0, 0.4, 0.28, 0.4);
      add(g, rbox(1.5, 0.16, 0.16, 0.08, 2), met, 0.65, 5.2, 0);
      blob(g, M(0xfff3b0, { emissive: 0xffd23f, emissiveIntensity: 0.95, roughness: 0.3 }), 1.35, 5.05, 0, 0.5, 0.42, 0.5);
      return g;
    },
    trafficLight() {
      const g = new THREE.Group();
      const met = M(0x4c5670, { roughness: 0.5, metalness: 0.3 });
      cyl(g, met, 0, 2.0, 0, 0.17, 4.0);
      add(g, rbox(0.85, 2.0, 0.62, 0.22, 4), met, 0, 4.7, 0);
      blob(g, M(0xff4b4b, { emissive: 0xff2020, emissiveIntensity: 0.55, roughness: 0.3 }), 0, 5.3, 0.3, 0.24, 0.24, 0.24);
      blob(g, M(0xffd23f, { emissive: 0xffb000, emissiveIntensity: 0.45, roughness: 0.3 }), 0, 4.7, 0.3, 0.24, 0.24, 0.24);
      blob(g, M(0x5be36b, { emissive: 0x22c84a, emissiveIntensity: 1.15, roughness: 0.3 }), 0, 4.1, 0.3, 0.24, 0.24, 0.24);
      return g;
    },
    volcano() {
      const g = new THREE.Group();
      const pts = [
        new THREE.Vector2(0.1, 0), new THREE.Vector2(11.5, 0), new THREE.Vector2(8.6, 2.2),
        new THREE.Vector2(5.5, 5.6), new THREE.Vector2(3.7, 8.6), new THREE.Vector2(2.9, 9.8),
        new THREE.Vector2(3.5, 10.5), new THREE.Vector2(2.7, 10.7),
      ];
      const geo = new THREE.LatheGeometry(pts, 28);
      const volcano = new THREE.Mesh(geo, M(0x9a6a52, { roughness: 0.9 }));
      g.add(volcano);
      // 분화구 속 반짝 용암
      blob(g, M(0xff8a2a, { emissive: 0xff5a00, emissiveIntensity: 0.95, roughness: 0.5 }), 0, 10.25, 0, 2.5, 0.5, 2.5);
      // 귀여운 화산 얼굴 (카메라 쪽 +Z)
      for (const sx of [-1, 1]) {
        blob(g, M(0xffffff, { roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.2 }), sx * 1.5, 6.2, 6.6, 0.62, 0.68, 0.42);
        blob(g, M(0x231f2a, { roughness: 0.3 }), sx * 1.5, 6.2, 6.95, 0.3, 0.34, 0.2);
      }
      torus(g, M(0x4a2c28, { roughness: 0.6 }), 0, 4.7, 7.25, 0.85, 0.14, -0.5, 0, Math.PI, Math.PI);
      // 아래 화산엔 풀 덮개
      blob(g, M(0x6fc052, { roughness: 0.85 }), -6.5, 0.6, 1.5, 4.2, 1.0, 4.0);
      blob(g, M(0x5cb34a, { roughness: 0.85 }), 6.2, 0.5, -1.0, 3.8, 0.9, 3.6);
      return g;
    },
    fern() {
      const g = new THREE.Group();
      const cols = [0x3fae4a, 0x55c85c, 0x2f9a44];
      for (let i = 0; i < 6; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / 6) * Math.PI * 2 + 0.3;
        pivot.rotation.z = -0.55;
        const leaf = blob(pivot, M(cols[i % 3], { roughness: 0.7 }), 1.6, 0.1, 0, 1.8, 0.12, 0.55);
        leaf.rotation.y = 0;
        g.add(pivot);
      }
      blob(g, M(0x2f8f40, { roughness: 0.8 }), 0, 0.3, 0, 0.7, 0.45, 0.7);
      return g;
    },
    sauropod() {
      const g = new THREE.Group();
      const body = M(0x5ccf6a, { roughness: 0.6 });
      const belly = M(0xb8f0a8, { roughness: 0.65 });
      blob(g, body, 0, 2.5, 0, 1.5, 1.35, 2.0);
      blob(g, belly, 0, 2.15, 0.2, 1.2, 0.95, 1.55);
      // 긴 목
      blob(g, body, 0, 3.4, -1.25, 0.72, 0.95, 0.8);
      blob(g, body, 0, 4.5, -1.55, 0.55, 0.85, 0.62);
      blob(g, body, 0, 5.5, -1.75, 0.5, 0.62, 0.55);
      // 머리
      blob(g, body, 0, 6.2, -2.05, 0.72, 0.62, 0.85);
      blob(g, belly, 0, 6.02, -2.55, 0.5, 0.3, 0.5);
      for (const sx of [-1, 1]) {
        blob(g, M(0xffffff, { roughness: 0.25 }), sx * 0.5, 6.4, -2.6, 0.2, 0.22, 0.16);
        blob(g, M(0x1f1a26, { roughness: 0.25 }), sx * 0.5, 6.4, -2.72, 0.1, 0.11, 0.08);
        blob(g, M(0xff9db0, { roughness: 0.6 }), sx * 0.42, 6.02, -2.75, 0.16, 0.12, 0.1);
        cyl(g, body, sx * 0.72, 1.2, 0.8, 0.42, 2.4);
        cyl(g, body, sx * 0.72, 1.2, -0.8, 0.42, 2.4);
        blob(g, M(0xffd23f, { roughness: 0.5 }), sx * 1.42, 2.8, 0.2, 0.16, 0.16, 0.16);
        blob(g, M(0xffd23f, { roughness: 0.5 }), sx * 1.44, 2.3, -0.4, 0.13, 0.13, 0.13);
      }
      // 꼬리
      blob(g, body, 0, 2.3, 2.2, 0.85, 0.8, 1.1);
      blob(g, body, 0, 2.1, 3.3, 0.58, 0.55, 1.0);
      blob(g, body, 0, 1.85, 4.3, 0.35, 0.34, 0.9);
      return g;
    },
    stego() {
      const g = new THREE.Group();
      const body = M(0x7ad06a, { roughness: 0.6 });
      const plate = M(0xffa63d, { roughness: 0.5 });
      blob(g, body, 0, 2.2, 0, 1.6, 1.3, 2.4);
      blob(g, M(0xd8f5b8, { roughness: 0.65 }), 0, 1.85, 0.2, 1.25, 0.85, 1.9);
      // 등 판 (둥근 삼각)
      for (let i = 0; i < 5; i++) {
        const z = -1.5 + i * 0.75;
        const h = i === 2 ? 1.25 : (i === 1 || i === 3 ? 1.05 : 0.82);
        cone(g, plate, 0, 3.35 + h * 0.25, z, 0.62, h, 0, 0, 0).scale.set(0.55, h, 0.85);
      }
      // 머리 (앞 낮게)
      blob(g, body, 0, 1.5, -2.65, 0.62, 0.55, 0.72);
      for (const sx of [-1, 1]) {
        blob(g, M(0xffffff, { roughness: 0.25 }), sx * 0.42, 1.62, -3.12, 0.17, 0.19, 0.14);
        blob(g, M(0x1f1a26, { roughness: 0.25 }), sx * 0.42, 1.62, -3.22, 0.09, 0.1, 0.07);
        cyl(g, body, sx * 0.75, 1.0, 0.9, 0.42, 2.0);
        cyl(g, body, sx * 0.75, 1.0, -0.7, 0.42, 2.0);
      }
      blob(g, body, 0, 2.0, 2.6, 0.75, 0.7, 1.0);
      blob(g, body, 0, 1.75, 3.5, 0.4, 0.4, 0.95);
      cone(g, plate, 0, 1.85, 4.35, 0.32, 0.85, -Math.PI / 2, 0, 0);
      return g;
    },
    pine() {
      const g = new THREE.Group();
      const green = M(0x2f9468, { roughness: 0.75 });
      const snowMat = M(0xf6fbff, { roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.08 });
      cyl(g, M(0x8a6148, { roughness: 0.85 }), 0, 0.7, 0, 0.36, 1.4);
      cone(g, green, 0, 2.5, 0, 2.1, 2.8);
      cone(g, snowMat, 0, 3.02, 0, 1.56, 0.95);
      cone(g, green, 0, 4.02, 0, 1.68, 2.5);
      cone(g, snowMat, 0, 4.55, 0, 1.2, 0.85);
      cone(g, green, 0, 5.42, 0, 1.22, 2.2);
      blob(g, snowMat, 0, 6.52, 0, 0.52, 0.45, 0.52);
      return g;
    },
    snowman() {
      const g = new THREE.Group();
      const w = M(0xffffff, { roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.1 });
      blob(g, w, 0, 1.2, 0, 1.35, 1.3, 1.35);
      blob(g, w, 0, 3.0, 0, 1.02, 1.0, 1.02);
      blob(g, w, 0, 4.3, 0, 0.78, 0.76, 0.78);
      // 당근 코
      cone(g, M(0xff8a2a, { roughness: 0.5 }), 0, 4.3, -0.95, 0.16, 0.72, -Math.PI / 2, 0, 0);
      // 눈알 · 단추
      for (const sx of [-1, 1]) blob(g, M(0x25222c, { roughness: 0.3 }), sx * 0.27, 4.5, -0.68, 0.1, 0.11, 0.08);
      for (let i = 0; i < 3; i++) blob(g, M(0x25222c, { roughness: 0.3 }), 0, 3.4 - i * 0.42, -0.96 + i * 0.01, 0.1, 0.1, 0.08);
      // 빨간 목도리
      torus(g, M(0xff5252, { roughness: 0.6 }), 0, 3.78, 0, 0.72, 0.2, Math.PI / 2, 0, 0);
      add(g, rbox(0.32, 0.9, 0.2, 0.09, 3), M(0xff5252, { roughness: 0.6 }), 0.62, 3.3, -0.45, 0, 0, 0.12);
      // 모자
      cyl(g, M(0x3b3a48, { roughness: 0.6 }), 0, 5.18, 0, 0.78, 0.12);
      cyl(g, M(0x3b3a48, { roughness: 0.6 }), 0, 5.52, 0, 0.5, 0.62);
      // 나뭇가지 팔
      for (const sx of [-1, 1]) cyl(g, M(0x8a6148, { roughness: 0.8 }), sx * 1.35, 3.2, 0, 0.07, 1.4, 0, 0, sx * -0.9);
      return g;
    },
    snowHill() {
      const g = new THREE.Group();
      blob(g, M(0xf4faff, { roughness: 0.9 }), 0, 0, 0, 7.5, 2.4, 6.0);
      blob(g, M(0xe6f2ff, { roughness: 0.9 }), 4.2, -0.2, 1.2, 4.6, 1.5, 4.0);
      return g;
    },
    rainbowArch() {
      const g = new THREE.Group();
      const cols = [0xff6b6b, 0xffa63d, 0xffe066, 0x7ad86b, 0x5bc8ff, 0x8a8bff, 0xc78bff];
      cols.forEach((c, i) => {
        torus(g, M(c, { roughness: 0.5, emissive: c, emissiveIntensity: 0.16 }), 0, 0, 0, 6.6 + i * 0.62, 0.34, 0, 0, 0, Math.PI);
      });
      // 양 끝 구름
      for (const sx of [-1, 1]) {
        blob(g, M(0xfff4fb, { roughness: 0.9 }), sx * 9.6, 0.4, 0.2, 2.2, 1.5, 1.9);
        blob(g, M(0xfff4fb, { roughness: 0.9 }), sx * 8.1, 0.2, 0.1, 1.6, 1.1, 1.5);
      }
      return g;
    },
    lollipop() {
      const g = new THREE.Group();
      const cols = [0xff8ad4, 0x7ad8ff, 0xb79bff, 0xffb26b, 0x8ee68e, 0xffe066];
      const c = cols[Math.floor(rnd() * cols.length)];
      cyl(g, M(0xffffff, { roughness: 0.45 }), 0, 1.9, 0, 0.11, 3.8);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.34, 26), M(c, { roughness: 0.35, emissive: c, emissiveIntensity: 0.12 }));
      head.rotation.x = Math.PI / 2; head.position.set(0, 4.4, 0); g.add(head);
      torus(g, M(0xffffff, { roughness: 0.4 }), 0, 4.4, -0.2, 0.58, 0.14, 0, 0, 0);
      torus(g, M(c, { roughness: 0.35 }), 0, 4.4, -0.21, 0.28, 0.12, 0, 0, 0);
      return g;
    },
    rainbowHill() {
      const g = new THREE.Group();
      const cols = [0xffc9e6, 0xc9e8ff, 0xd9ffd2, 0xfff0b8, 0xe2d2ff];
      const c = cols[Math.floor(rnd() * cols.length)];
      blob(g, M(c, { roughness: 0.85 }), 0, 0, 0, 8.2, 2.8, 6.6);
      blob(g, M(new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.35), { roughness: 0.85 }), 4.4, -0.3, 1.4, 4.4, 1.6, 4.0);
      return g;
    },
    starCloud() {
      const g = new THREE.Group();
      const sm = M(0xffe066, { emissive: 0xffc800, emissiveIntensity: 0.75, roughness: 0.3 });
      const s1 = new THREE.Mesh(starGeometry(0.95, 0.46, 0.3), sm); s1.position.set(0, 8.2, 0); g.add(s1);
      const s2 = new THREE.Mesh(starGeometry(0.62, 0.3, 0.24), sm); s2.position.set(1.9, 6.9, 0.4); g.add(s2);
      const s3 = new THREE.Mesh(starGeometry(0.5, 0.24, 0.2), sm); s3.position.set(-1.8, 7.0, -0.3); g.add(s3);
      return g;
    },
  };

  // 코스별 소품 순서 (k: 줄 번호)
  const kindPlans = {
    park: ['tree', 'flowers', 'tree', 'bush', 'tree', 'flowers', 'bush', 'tree', 'flowers', 'bush'],
    beach: ['palm', 'umbrella', 'palm', 'swimRing', 'palm', 'beachBall', 'umbrella', 'palm', 'swimRing', 'palm'],
    dino: ['volcano', 'fern', 'sauropod', 'fern', 'stego', 'fern', 'sauropod', 'fern', 'stego', 'fern'],
    city: ['building', 'lamp', 'building', 'trafficLight', 'building', 'lamp', 'building', 'trafficLight', 'building', 'bush'],
    snow: ['pine', 'snowHill', 'pine', 'snowman', 'pine', 'snowHill', 'pine', 'snowman', 'pine', 'pine'],
    rainbow: ['rainbowArch', 'lollipop', 'rainbowHill', 'lollipop', 'starCloud', 'lollipop', 'rainbowHill', 'lollipop', 'rainbowArch', 'lollipop'],
  };
  // 종류별 배치 옵션: 도로에서 얼마나 떨어뜨릴지 · 기본 크기 · 도로 쪽을 바라보게 할지 · 회전 속도
  const propOpts = {
    volcano: { minOff: 16, maxOff: 24, scale: 1.35, face: 'camera' },
    rainbowArch: { minOff: 9, maxOff: 14, scale: 1.15, face: 'camera' },
    starCloud: { minOff: 10, maxOff: 18, scale: 1.2, face: 'camera', spin: 0.5 },
    building: { minOff: 8, maxOff: 15, scale: 1.0, face: 'camera' },
    snowHill: { minOff: 10, maxOff: 18, scale: 1.1, face: 'camera' },
    rainbowHill: { minOff: 12, maxOff: 20, scale: 1.1, face: 'camera' },
    sauropod: { minOff: 9, maxOff: 15, scale: 1.3, face: 'road' },
    stego: { minOff: 8, maxOff: 14, scale: 1.25, face: 'road' },
    palm: { minOff: 4.5, maxOff: 9, scale: 1.1, face: 'free' },
    tree: { minOff: 4.5, maxOff: 10, scale: 1.0, face: 'free' },
    pine: { minOff: 4.5, maxOff: 10, scale: 1.0, face: 'free' },
    lollipop: { minOff: 4.5, maxOff: 9, scale: 1.0, face: 'camera' },
    snowman: { minOff: 5, maxOff: 8.5, scale: 0.95, face: 'road' },
    umbrella: { minOff: 5, maxOff: 9, scale: 1.0, face: 'free' },
    lamp: { minOff: 3.6, maxOff: 4.6, scale: 1.0, face: 'road' },
    trafficLight: { minOff: 3.6, maxOff: 4.6, scale: 1.0, face: 'road' },
    default: { minOff: 4.5, maxOff: 9, scale: 1.0, face: 'free' },
  };
  const SPACING = 17, PER_SIDE = 10, SPAN = SPACING * PER_SIDE;
  const props = [];
  const createPropGroup = (kind) => kit[kind]();

  function placeProp(p, initial) {
    const opts = propOpts[p.kind] || propOpts.default;
    let off = opts.minOff + rnd() * (opts.maxOff - opts.minOff);
    // 해변의 바다 쪽(오른쪽)은 바다에 빠지지 않게 도로 가까이에만
    if (courseId === 'beach' && p.side > 0) off = Math.min(off, 1.9 + rnd() * 2.3);
    const x = roadCenter(p.s) + p.side * (HALF_WIDTH + off);
    p.group.position.set(x, 0, -p.s);
    const sc = opts.scale * (0.88 + rnd() * 0.26);
    p.group.scale.set(sc, sc, sc);
    if (opts.face === 'camera') p.group.rotation.y = (rnd() - 0.5) * 0.4;
    else if (opts.face === 'road') p.group.rotation.y = (p.side < 0 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 0.25;
    else p.group.rotation.y = rnd() * Math.PI * 2;
    p.spin = opts.spin || 0;
    p.phase = rnd() * 6.28;
  }

  const plan = kindPlans[courseId] || kindPlans.park;
  for (const side of [-1, 1]) {
    for (let k = 0; k < PER_SIDE; k++) {
      const kind = plan[k % plan.length];
      const pg = createPropGroup(kind);
      if (kind === 'volcano' && side > 0) pg.rotation.y = 0;
      propsGroup.add(pg);
      const p = { group: pg, side, s: 12 + k * SPACING, kind, distinct: kind === 'volcano' || kind === 'rainbowArch' };
      // 큰 소품(화산·무지개 아치)은 한쪽에만, 반대쪽은 다른 소품으로
      if (p.distinct && side > 0) {
        const alt = kind === 'volcano' ? 'sauropod' : 'lollipop';
        p.kind = alt;
        propsGroup.remove(pg);
        disposeTree(pg);
        const altGroup = createPropGroup(alt);
        propsGroup.add(altGroup);
        p.group = altGroup;
      }
      placeProp(p, true);
      props.push(p);
    }
  }
  // 출발선 뒤쪽 풍경도 채워 두어 "출발!" 앞모습 화면이 허전하지 않게
  {
    const backKinds = plan.filter((k) => k !== 'volcano' && k !== 'rainbowArch');
    let bi = 0;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const kind = backKinds[(bi++ * 2 + k) % backKinds.length];
        const pg = createPropGroup(kind);
        propsGroup.add(pg);
        const p = { group: pg, side, s: -11 - k * 15, kind, distinct: false };
        placeProp(p, false);
        props.push(p);
      }
    }
  }

  // ---------- 공개 API ----------
  function update(dt, s, time, camera) {
    // 하늘·해는 카메라를 따라다님
    sky.position.set(camera.position.x, 0, camera.position.z);
    sun.position.set(camera.position.x - 70, 78, camera.position.z - 290);

    // 구름
    cloudGroup.position.set(camera.position.x * 0.55, 0, -s);
    for (const c of clouds) {
      c.g.position.x += c.v * dt;
      if (c.g.position.x > 90) c.g.position.x = -90;
    }

    // 풍선 둥실
    for (const b of balloons) {
      b.position.y = 9.4 + Math.sin(time * 1.6 + b.userData.phase) * 0.28 + Math.sin(b.userData.phase) * 0.3;
    }

    // 황금 별: 빙글빙글 + 둥실둥실 / 먹으면 반짝 커지며 사라짐
    for (const st of stars) {
      if (st.collected) {
        if (st.pop > 0) {
          st.pop -= dt;
          const k = Math.max(0, st.pop / 0.28);
          st.mesh.visible = k > 0;
          st.mesh.scale.setScalar(1 + (1 - k) * 0.9);
          st.mesh.rotation.y += dt * 16;
          st.mesh.position.y += dt * 2.2;
          if (k <= 0) st.mesh.visible = false;
        }
      } else {
        st.mesh.rotation.y = time * 2.2 + st.phase;
        st.mesh.position.y = st.baseY + Math.sin(time * 2.6 + st.phase) * 0.2;
        const sc = 1 + Math.sin(time * 4 + st.phase) * 0.05;
        st.mesh.scale.setScalar(sc);
      }
    }

    // 부스트 패드 반짝임
    for (const p of pads) {
      p.baseMat.emissiveIntensity = p.used ? 0.1 : 0.8 + 0.4 * Math.sin(time * 6 + p.phase);
      p.chevMat.emissiveIntensity = p.used ? 0.12 : 1.2 + 0.6 * Math.sin(time * 7 + p.phase);
      p.group.position.y = p.used ? 0 : Math.sin(time * 5 + p.phase) * 0.025;
    }

    // 소품 재활용 (뒤로 지나간 소품을 앞쪽으로 옮겨 끊임없이 이어짐)
    for (const p of props) {
      if (p.s < s - 22) {
        p.s += SPAN;
        placeProp(p, false);
      }
      if (p.spin) p.group.rotation.y = time * p.spin + p.phase;
    }

    // 겨울 눈송이
    if (snow) {
      const { pos, vy, N, geo, snowGroup } = snow;
      snowGroup.position.set(camera.position.x, 0, -s);
      for (let i = 0; i < N; i++) {
        pos[i * 3 + 1] -= vy[i] * dt;
        pos[i * 3] += Math.sin(time * 1.3 + i) * dt * 0.6;
        if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] += 30;
      }
      geo.attributes.position.needsUpdate = true;
    }
  }

  function dispose() {
    disposeTree(group);
    skyMat.dispose();
    sunMat.dispose();
    sunHaloMat.dispose();
    checkerTex.dispose();
    group.clear();
  }

  return { group, theme, stars, pads, ramps, update, dispose };
}
