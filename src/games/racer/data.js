// GAME 03 꼬마 자동차 레이서 — 자동차 6종 · 코스 6종 · 테마 색감 데이터

export const CARS = [
  {
    id: 'sport', ko: '빨간 스포츠카', name: '꼬마 번개', emoji: '⚡',
    img: './assets/racer/cars/car_sport.webp',
    desc: '번개처럼 쌩쌩!',
    pick: '빨간 스포츠카 꼬마 번개',
  },
  {
    id: 'police', ko: '파란 경찰차', name: '반짝 경찰차', emoji: '🚓',
    img: './assets/racer/cars/car_police.webp',
    desc: '경광등이 반짝반짝!',
    pick: '파란 경찰차 반짝 경찰차',
  },
  {
    id: 'fire', ko: '빨간 소방차', name: '용감한 소방차', emoji: '🚒',
    img: './assets/racer/cars/car_fire.webp',
    desc: '사다리도 호스도 척척!',
    pick: '빨간 소방차 용감한 소방차',
  },
  {
    id: 'bulldozer', ko: '노란 불도저', name: '든든한 불도저', emoji: '🚜',
    img: './assets/racer/cars/car_bulldozer.webp',
    desc: '셔블로 힘차게 앞으로!',
    pick: '노란 불도저 든든한 불도저',
  },
  {
    id: 'bus', ko: '노란 유치원 버스', name: '행복한 버스', emoji: '🚌',
    img: './assets/racer/cars/car_bus.webp',
    desc: '깃발이 팡팡! 창문이 반짝!',
    pick: '노란 유치원 버스 행복한 버스',
  },
  {
    id: 'dino', ko: '초록 공룡 버기', name: '시안이 공룡차', emoji: '🦖',
    img: './assets/racer/cars/car_dino.webp',
    desc: '공룡 뿔과 꼬리가 씰룩씰룩!',
    pick: '초록 공룡 버기 시안이 공룡차',
  },
];

export const COURSES = [
  {
    id: 'park', ko: '초록 공원', emoji: '🌳',
    img: './assets/racer/courses/course_park.webp',
    desc: '둥근 나무와 꽃밭 사이길',
  },
  {
    id: 'beach', ko: '파란 해변', emoji: '🏖️',
    img: './assets/racer/courses/course_beach.webp',
    desc: '모래와 야자수, 반짝 바다',
  },
  {
    id: 'dino', ko: '공룡 섬', emoji: '🦖',
    img: './assets/racer/courses/course_dino.webp',
    desc: '둥근 화산과 공룡 친구들',
  },
  {
    id: 'city', ko: '알록달록 도시', emoji: '🏙️',
    img: './assets/racer/courses/course_city.webp',
    desc: '알록달록 빌딩과 신호등',
  },
  {
    id: 'snow', ko: '겨울 눈나라', emoji: '❄️',
    img: './assets/racer/courses/course_snow.webp',
    desc: '눈사람과 소나무, 내리는 눈',
  },
  {
    id: 'rainbow', ko: '무지개 언덕', emoji: '🍭',
    img: './assets/racer/courses/course_rainbow.webp',
    desc: '무지개 아치와 사탕 나무',
  },
];

// 코스별 하늘·빛·바닥·바람 색감 (따뜻하고 포근한 장난감 톤)
export const THEMES = {
  park: {
    skyTop: 0x4aa8ff, skyBottom: 0xfff1c8, fog: 0xd7f0ff, fogNear: 70, fogFar: 270,
    hemiSky: 0xdff2ff, hemiGround: 0x8bc46a, hemiIntensity: 1.15,
    sunColor: 0xfff1d0, sunIntensity: 2.3, exposure: 1.08,
    ground: 0x7fd35a, patches: [0x8fe06a, 0x6cc74d, 0xa8e878],
    road: 0x6f6a7c, curbA: 0xff4d4d, curbB: 0xffffff, line: 0xfff3c4,
    postA: 0xff8a5c, postB: 0xfff0d0, cloud: 0xffffff,
    accent: 0xff8fb1,
  },
  beach: {
    skyTop: 0x3fb5ff, skyBottom: 0xfff6d6, fog: 0xd6f3ff, fogNear: 80, fogFar: 300,
    hemiSky: 0xe6f8ff, hemiGround: 0xf0d28a, hemiIntensity: 1.2,
    sunColor: 0xfff3d6, sunIntensity: 2.5, exposure: 1.1,
    ground: 0xffe3a3, patches: [0xffeec2, 0xffd98a, 0xf7dca0],
    road: 0x8d7f72, curbA: 0xff6b6b, curbB: 0xffffff, line: 0xfff6d6,
    postA: 0x3fc8c8, postB: 0xfff6e0, cloud: 0xffffff,
    accent: 0x35d0c0,
  },
  dino: {
    skyTop: 0xff9b6a, skyBottom: 0xffe6a8, fog: 0xffd7a8, fogNear: 60, fogFar: 250,
    hemiSky: 0xffe4c4, hemiGround: 0x6a9a4a, hemiIntensity: 1.05,
    sunColor: 0xffd9a0, sunIntensity: 2.3, exposure: 1.06,
    ground: 0x6fc052, patches: [0x7fcf5c, 0x59aa44, 0x93d96a],
    road: 0x6c5b55, curbA: 0xffa63d, curbB: 0xfff0c8, line: 0xffe2a0,
    postA: 0x9b6b4a, postB: 0xffd58a, cloud: 0xffe9d6,
    accent: 0xff7b3d,
  },
  city: {
    skyTop: 0x5fa8ff, skyBottom: 0xffe9f0, fog: 0xe6ecff, fogNear: 70, fogFar: 270,
    hemiSky: 0xeef2ff, hemiGround: 0xb9b0cc, hemiIntensity: 1.15,
    sunColor: 0xfff0dc, sunIntensity: 2.3, exposure: 1.08,
    ground: 0xc9c3dd, patches: [0xd6d0ea, 0xbfe3d0, 0xffd9e6],
    road: 0x5f5a70, curbA: 0xff7a9a, curbB: 0xffffff, line: 0xfff2a8,
    postA: 0x7d8cff, postB: 0xfff0b0, cloud: 0xffffff,
    accent: 0xff9bc0,
  },
  snow: {
    skyTop: 0x6fb6ff, skyBottom: 0xe8f5ff, fog: 0xeaf6ff, fogNear: 55, fogFar: 240,
    hemiSky: 0xf2f9ff, hemiGround: 0xbcd4ff, hemiIntensity: 1.25,
    sunColor: 0xfff4e0, sunIntensity: 2.0, exposure: 1.05,
    ground: 0xf3f9ff, patches: [0xe4f1ff, 0xffffff, 0xd6e8ff],
    road: 0xbfcde6, curbA: 0x6fb0ff, curbB: 0xffffff, line: 0x9cc4ff,
    postA: 0x4f8fe0, postB: 0xffffff, cloud: 0xf4fbff,
    accent: 0x7fc4ff,
  },
  rainbow: {
    skyTop: 0x8fc8ff, skyBottom: 0xffd9f0, fog: 0xffe2f4, fogNear: 65, fogFar: 260,
    hemiSky: 0xffe9ff, hemiGround: 0xffc1de, hemiIntensity: 1.2,
    sunColor: 0xfff0f6, sunIntensity: 2.2, exposure: 1.08,
    ground: 0xffd0e8, patches: [0xd8f0ff, 0xfff0c2, 0xd6ffe4, 0xffd9f2],
    road: 0xe8d2fb, curbA: 0xff8fd0, curbB: 0xffffff, line: 0xfff6a8,
    postA: 0xffb3e0, postB: 0xb8ecff, cloud: 0xfff4fb,
    accent: 0xb79bff,
  },
};

export function getCar(id) {
  return CARS.find((c) => c.id === id) || CARS[0];
}

export function getCourse(id) {
  return COURSES.find((c) => c.id === id) || COURSES[0];
}
