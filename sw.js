// 시안이의 꼬마 놀이터 — Service Worker (자동 생성: scripts/build_sw.py)
// 완전 오프라인: 모든 HTML/CSS/JS/이미지/음성을 미리 캐시하고 캐시 우선으로 응답합니다.
const VERSION = 'v0ce6b599ce';
const CACHE_NAME = 'sian-playground-' + VERSION;
const PRECACHE = [
  "./",
  "./index.html",
  "./assets/audio/bedtime.mp3",
  "./assets/audio/celebrate.mp3",
  "./assets/audio/name_brachio.mp3",
  "./assets/audio/name_ptero.mp3",
  "./assets/audio/name_stego.mp3",
  "./assets/audio/name_trex.mp3",
  "./assets/audio/name_trike.mp3",
  "./assets/audio/trait_brachio.mp3",
  "./assets/audio/trait_ptero.mp3",
  "./assets/audio/trait_stego.mp3",
  "./assets/audio/trait_trex.mp3",
  "./assets/audio/trait_trike.mp3",
  "./assets/cards/card_car.webp",
  "./assets/cards/card_coloring.webp",
  "./assets/cards/card_racer.webp",
  "./assets/dinosaurs/brachio_bedtime.webp",
  "./assets/dinosaurs/brachio_color.webp",
  "./assets/dinosaurs/brachio_lineart.png",
  "./assets/dinosaurs/brachio_mask.png",
  "./assets/dinosaurs/ptero_bedtime.webp",
  "./assets/dinosaurs/ptero_color.webp",
  "./assets/dinosaurs/ptero_lineart.png",
  "./assets/dinosaurs/ptero_mask.png",
  "./assets/dinosaurs/stego_bedtime.webp",
  "./assets/dinosaurs/stego_color.webp",
  "./assets/dinosaurs/stego_lineart.png",
  "./assets/dinosaurs/stego_mask.png",
  "./assets/dinosaurs/trex_bedtime.webp",
  "./assets/dinosaurs/trex_color.webp",
  "./assets/dinosaurs/trex_lineart.png",
  "./assets/dinosaurs/trex_mask.png",
  "./assets/dinosaurs/trike_bedtime.webp",
  "./assets/dinosaurs/trike_color.webp",
  "./assets/dinosaurs/trike_lineart.png",
  "./assets/dinosaurs/trike_mask.png",
  "./assets/icons/icon-180.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./css/app.css",
  "./manifest.json",
  "./src/core/audio.js",
  "./src/core/bedtime.js",
  "./src/core/parent.js",
  "./src/core/storage.js",
  "./src/core/ui.js",
  "./src/core/update.js",
  "./src/data.js",
  "./src/games/coloring/engine.js",
  "./src/main.js",
  "./src/screens/gallery.js",
  "./src/screens/home.js",
  "./src/screens/paint.js",
  "./src/screens/select.js"
];

const SCOPE = self.registration ? self.registration.scope : self.location.href.replace(/sw\.js.*$/, '');
const abs = (p) => new URL(p, SCOPE).href;
const PRECACHE_URLS = PRECACHE.map(abs);
const INDEX_URL = abs('index.html');

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('sian-playground-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// 업데이트 버튼에서 대기 중인 새 워커에게 즉시 활성화를 요청할 때
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // 화면 이동(주소 요청)은 항상 index.html로 (해시 라우팅이라 파일 경로가 없음)
    if (req.mode === 'navigate') {
      const idx = await cache.match(INDEX_URL);
      if (idx) return idx;
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const idx = await cache.match(INDEX_URL);
        if (idx) return idx;
      }
      return new Response('오프라인 상태예요', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  })());
});
