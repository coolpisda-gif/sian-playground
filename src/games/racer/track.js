// 코스 길 · 도로 중심선(부드러운 S 곡선) 계산
// 진행 방향은 -Z. s(주행 거리, 0..LENGTH)가 커질수록 z = -s.

export const LENGTH = 760;       // 시작(0) → 결승선(760)
export const HALF_WIDTH = 6.5;   // 도로 반폭
export const MAX_LAT = 5.05;     // 차가 움직일 수 있는 좌우 한계 (안전 가드레일)
export const STAR_COUNT = 12;    // 코스마다 황금 별 12개

// 도로 중심선의 좌우 위치(부드러운 S 곡선)
export function roadCenter(s) {
  return 9.0 * Math.sin(s * 0.0078) + 4.2 * Math.sin(s * 0.019 + 1.25) - 4.0;
}

// 중심선 기울기 dX/ds
export function roadSlope(s) {
  return 9.0 * 0.0078 * Math.cos(s * 0.0078) + 4.2 * 0.019 * Math.cos(s * 0.019 + 1.25);
}

// 도로 위 세계 좌표 (lateral: 중심선 기준 좌우 오프셋)
export function roadPoint(s, lateral = 0, y = 0) {
  return { x: roadCenter(s) + lateral, y, z: -s };
}

// 별 12개 위치: 코스마다 같은 리듬이지만 살짝 다른 패턴 (모두 도로 안)
export function starLayout(courseId) {
  const patternByCourse = {
    park: [0, -3.0, 0, 3.0, 0, -3.0, 0, 3.0, 0, -3.0, 0, 3.0],
    beach: [-2.6, 0, 2.6, 0, -3.1, 0, 3.1, 0, -2.6, 0, 2.6, 0],
    dino: [2.8, 0, -2.8, 0, 2.8, 0, -2.8, 0, 2.8, 0, -2.8, 0],
    city: [0, 2.9, 0, -2.9, 0, 2.9, 0, -2.9, 0, 2.9, 0, -2.9],
    snow: [-3.0, -1.0, 1.4, 3.0, 1.4, -1.0, -3.0, -1.0, 1.4, 3.0, 0, 0],
    rainbow: [0, -2.4, -3.2, 0, 3.2, 2.4, 0, -2.4, -3.2, 0, 3.2, 0],
  };
  const pat = patternByCourse[courseId] || patternByCourse.park;
  const out = [];
  const first = 46;
  const last = LENGTH - 64;
  for (let i = 0; i < STAR_COUNT; i++) {
    const s = first + (last - first) * (i / (STAR_COUNT - 1));
    out.push({ s, lateral: pat[i % pat.length] });
  }
  return out;
}

// 부스트 패드 · 점프대 위치 (3개씩)
export const BOOST_PADS = [180, 402, 612];
export const JUMP_RAMPS = [268, 512];
