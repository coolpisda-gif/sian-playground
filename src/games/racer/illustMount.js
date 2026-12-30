// GAME 03 v7.0 — 일러스트 레이어 부착 도우미 (racer.js 는 이 함수 한 줄만 호출 · 기존 3D 엔진 로직 그대로)
import { RacerIllust } from './illust.js';

export function openIllust(root, engine, carId, courseId) {
  const el = root.querySelector('#racer-illus');
  if (!el) return null;
  try {
    const ill = new RacerIllust(el, engine, { carId, courseId });
    ill.load().then((ok) => { el.dataset.ready = ok ? '1' : '0'; }).catch(() => { el.dataset.ready = '0'; });
    return ill;
  } catch (err) {
    console.warn('[racer] 일러스트 화면을 만들지 못했어요 (3D 화면 유지)', err);
    return null;
  }
}
