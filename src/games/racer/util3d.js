// Three.js 공통 도우미 (로컬 번들만 사용 — CDN 없음)
import * as THREE from '../../../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../../../vendor/RoundedBoxGeometry.js';

export { THREE };

// 둥근 모서리 상자 (모서리 반지름은 치수의 절반을 넘지 않게 자동 보정)
export function rbox(w, h, d, r = 0.25, seg = 5) {
  const rr = Math.max(0.01, Math.min(r, Math.min(w, h, d) / 2 - 0.002));
  return new RoundedBoxGeometry(w, h, d, seg, rr);
}

// 메시 만들어 부모에 붙이기
export function add(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

// 별 모양 입체(둥근 베벨) — 황금 별 · 배지에 사용
export function starGeometry(outer = 1, inner = 0.5, depth = 0.35) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.16, depth * 0.45),
    bevelSize: Math.min(0.12, outer * 0.16),
    bevelSegments: 3,
    curveSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// 나무 전체의 지오메트리·재질·텍스처 정리
export function disposeTree(root) {
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  if (!root) return;
  root.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of ms) {
      mats.add(m);
      for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) {
        if (m && m[k]) texs.add(m[k]);
      }
    }
  });
  geos.forEach((g) => { try { g.dispose(); } catch (_) { /* noop */ } });
  mats.forEach((m) => { try { m.dispose(); } catch (_) { /* noop */ } });
  texs.forEach((t) => { try { t.dispose(); } catch (_) { /* noop */ } });
}
