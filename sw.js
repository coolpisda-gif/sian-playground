// 시안이의 꼬마 놀이터 — Service Worker (자동 생성: scripts/build_sw.py)
// 완전 오프라인: 모든 HTML/CSS/JS/이미지/음성을 미리 캐시하고 캐시 우선으로 응답합니다.
const VERSION = 'v2ea92f4d47';
const CACHE_NAME = 'sian-playground-' + VERSION;
const PRECACHE = [
  "./",
  "./index.html",
  "./assets/audio/bedtime.mp3",
  "./assets/audio/celebrate.mp3",
  "./assets/audio/greet_brachio.mp3",
  "./assets/audio/greet_trike.mp3",
  "./assets/audio/name_allo.mp3",
  "./assets/audio/name_ankylo.mp3",
  "./assets/audio/name_argentino.mp3",
  "./assets/audio/name_brachio.mp3",
  "./assets/audio/name_carno.mp3",
  "./assets/audio/name_compso.mp3",
  "./assets/audio/name_corytho.mp3",
  "./assets/audio/name_dilo.mp3",
  "./assets/audio/name_dimetro.mp3",
  "./assets/audio/name_diplo.mp3",
  "./assets/audio/name_galli.mp3",
  "./assets/audio/name_giga.mp3",
  "./assets/audio/name_iguanodon.mp3",
  "./assets/audio/name_maiasaura.mp3",
  "./assets/audio/name_mosa.mp3",
  "./assets/audio/name_oviraptor.mp3",
  "./assets/audio/name_pachycephalo.mp3",
  "./assets/audio/name_pachyrhino.mp3",
  "./assets/audio/name_parasaur.mp3",
  "./assets/audio/name_plesio.mp3",
  "./assets/audio/name_protocera.mp3",
  "./assets/audio/name_psittaco.mp3",
  "./assets/audio/name_ptero.mp3",
  "./assets/audio/name_quetzal.mp3",
  "./assets/audio/name_spino.mp3",
  "./assets/audio/name_stego.mp3",
  "./assets/audio/name_styraco.mp3",
  "./assets/audio/name_trex.mp3",
  "./assets/audio/name_trike.mp3",
  "./assets/audio/name_veloci.mp3",
  "./assets/audio/trait_allo.mp3",
  "./assets/audio/trait_ankylo.mp3",
  "./assets/audio/trait_argentino.mp3",
  "./assets/audio/trait_brachio.mp3",
  "./assets/audio/trait_carno.mp3",
  "./assets/audio/trait_compso.mp3",
  "./assets/audio/trait_corytho.mp3",
  "./assets/audio/trait_dilo.mp3",
  "./assets/audio/trait_dimetro.mp3",
  "./assets/audio/trait_diplo.mp3",
  "./assets/audio/trait_galli.mp3",
  "./assets/audio/trait_giga.mp3",
  "./assets/audio/trait_iguanodon.mp3",
  "./assets/audio/trait_maiasaura.mp3",
  "./assets/audio/trait_mosa.mp3",
  "./assets/audio/trait_oviraptor.mp3",
  "./assets/audio/trait_pachycephalo.mp3",
  "./assets/audio/trait_pachyrhino.mp3",
  "./assets/audio/trait_parasaur.mp3",
  "./assets/audio/trait_plesio.mp3",
  "./assets/audio/trait_protocera.mp3",
  "./assets/audio/trait_psittaco.mp3",
  "./assets/audio/trait_ptero.mp3",
  "./assets/audio/trait_quetzal.mp3",
  "./assets/audio/trait_spino.mp3",
  "./assets/audio/trait_stego.mp3",
  "./assets/audio/trait_styraco.mp3",
  "./assets/audio/trait_trex.mp3",
  "./assets/audio/trait_trike.mp3",
  "./assets/audio/trait_veloci.mp3",
  "./assets/cards/card_car.webp",
  "./assets/cards/card_coloring.webp",
  "./assets/cards/card_racer.webp",
  "./assets/dinosaurs/allo_bedtime.webp",
  "./assets/dinosaurs/allo_color.webp",
  "./assets/dinosaurs/allo_lineart.png",
  "./assets/dinosaurs/allo_mask.png",
  "./assets/dinosaurs/ankylo_bedtime.webp",
  "./assets/dinosaurs/ankylo_color.webp",
  "./assets/dinosaurs/ankylo_lineart.png",
  "./assets/dinosaurs/ankylo_mask.png",
  "./assets/dinosaurs/argentino_bedtime.webp",
  "./assets/dinosaurs/argentino_color.webp",
  "./assets/dinosaurs/argentino_lineart.png",
  "./assets/dinosaurs/argentino_mask.png",
  "./assets/dinosaurs/brachio_bedtime.webp",
  "./assets/dinosaurs/brachio_color.webp",
  "./assets/dinosaurs/brachio_lineart.png",
  "./assets/dinosaurs/brachio_mask.png",
  "./assets/dinosaurs/carno_bedtime.webp",
  "./assets/dinosaurs/carno_color.webp",
  "./assets/dinosaurs/carno_lineart.png",
  "./assets/dinosaurs/carno_mask.png",
  "./assets/dinosaurs/compso_bedtime.webp",
  "./assets/dinosaurs/compso_color.webp",
  "./assets/dinosaurs/compso_lineart.png",
  "./assets/dinosaurs/compso_mask.png",
  "./assets/dinosaurs/corytho_bedtime.webp",
  "./assets/dinosaurs/corytho_color.webp",
  "./assets/dinosaurs/corytho_lineart.png",
  "./assets/dinosaurs/corytho_mask.png",
  "./assets/dinosaurs/dilo_bedtime.webp",
  "./assets/dinosaurs/dilo_color.webp",
  "./assets/dinosaurs/dilo_lineart.png",
  "./assets/dinosaurs/dilo_mask.png",
  "./assets/dinosaurs/dimetro_bedtime.webp",
  "./assets/dinosaurs/dimetro_color.webp",
  "./assets/dinosaurs/dimetro_lineart.png",
  "./assets/dinosaurs/dimetro_mask.png",
  "./assets/dinosaurs/diplo_bedtime.webp",
  "./assets/dinosaurs/diplo_color.webp",
  "./assets/dinosaurs/diplo_lineart.png",
  "./assets/dinosaurs/diplo_mask.png",
  "./assets/dinosaurs/galli_bedtime.webp",
  "./assets/dinosaurs/galli_color.webp",
  "./assets/dinosaurs/galli_lineart.png",
  "./assets/dinosaurs/galli_mask.png",
  "./assets/dinosaurs/giga_bedtime.webp",
  "./assets/dinosaurs/giga_color.webp",
  "./assets/dinosaurs/giga_lineart.png",
  "./assets/dinosaurs/giga_mask.png",
  "./assets/dinosaurs/iguanodon_bedtime.webp",
  "./assets/dinosaurs/iguanodon_color.webp",
  "./assets/dinosaurs/iguanodon_lineart.png",
  "./assets/dinosaurs/iguanodon_mask.png",
  "./assets/dinosaurs/maiasaura_bedtime.webp",
  "./assets/dinosaurs/maiasaura_color.webp",
  "./assets/dinosaurs/maiasaura_lineart.png",
  "./assets/dinosaurs/maiasaura_mask.png",
  "./assets/dinosaurs/mosa_bedtime.webp",
  "./assets/dinosaurs/mosa_color.webp",
  "./assets/dinosaurs/mosa_lineart.png",
  "./assets/dinosaurs/mosa_mask.png",
  "./assets/dinosaurs/oviraptor_bedtime.webp",
  "./assets/dinosaurs/oviraptor_color.webp",
  "./assets/dinosaurs/oviraptor_lineart.png",
  "./assets/dinosaurs/oviraptor_mask.png",
  "./assets/dinosaurs/pachycephalo_bedtime.webp",
  "./assets/dinosaurs/pachycephalo_color.webp",
  "./assets/dinosaurs/pachycephalo_lineart.png",
  "./assets/dinosaurs/pachycephalo_mask.png",
  "./assets/dinosaurs/pachyrhino_bedtime.webp",
  "./assets/dinosaurs/pachyrhino_color.webp",
  "./assets/dinosaurs/pachyrhino_lineart.png",
  "./assets/dinosaurs/pachyrhino_mask.png",
  "./assets/dinosaurs/parasaur_bedtime.webp",
  "./assets/dinosaurs/parasaur_color.webp",
  "./assets/dinosaurs/parasaur_lineart.png",
  "./assets/dinosaurs/parasaur_mask.png",
  "./assets/dinosaurs/plesio_bedtime.webp",
  "./assets/dinosaurs/plesio_color.webp",
  "./assets/dinosaurs/plesio_lineart.png",
  "./assets/dinosaurs/plesio_mask.png",
  "./assets/dinosaurs/protocera_bedtime.webp",
  "./assets/dinosaurs/protocera_color.webp",
  "./assets/dinosaurs/protocera_lineart.png",
  "./assets/dinosaurs/protocera_mask.png",
  "./assets/dinosaurs/psittaco_bedtime.webp",
  "./assets/dinosaurs/psittaco_color.webp",
  "./assets/dinosaurs/psittaco_lineart.png",
  "./assets/dinosaurs/psittaco_mask.png",
  "./assets/dinosaurs/ptero_bedtime.webp",
  "./assets/dinosaurs/ptero_color.webp",
  "./assets/dinosaurs/ptero_lineart.png",
  "./assets/dinosaurs/ptero_mask.png",
  "./assets/dinosaurs/quetzal_bedtime.webp",
  "./assets/dinosaurs/quetzal_color.webp",
  "./assets/dinosaurs/quetzal_lineart.png",
  "./assets/dinosaurs/quetzal_mask.png",
  "./assets/dinosaurs/spino_bedtime.webp",
  "./assets/dinosaurs/spino_color.webp",
  "./assets/dinosaurs/spino_lineart.png",
  "./assets/dinosaurs/spino_mask.png",
  "./assets/dinosaurs/stego_bedtime.webp",
  "./assets/dinosaurs/stego_color.webp",
  "./assets/dinosaurs/stego_lineart.png",
  "./assets/dinosaurs/stego_mask.png",
  "./assets/dinosaurs/styraco_bedtime.webp",
  "./assets/dinosaurs/styraco_color.webp",
  "./assets/dinosaurs/styraco_lineart.png",
  "./assets/dinosaurs/styraco_mask.png",
  "./assets/dinosaurs/trex_bedtime.webp",
  "./assets/dinosaurs/trex_color.webp",
  "./assets/dinosaurs/trex_lineart.png",
  "./assets/dinosaurs/trex_mask.png",
  "./assets/dinosaurs/trike_bedtime.webp",
  "./assets/dinosaurs/trike_color.webp",
  "./assets/dinosaurs/trike_lineart.png",
  "./assets/dinosaurs/trike_mask.png",
  "./assets/dinosaurs/veloci_bedtime.webp",
  "./assets/dinosaurs/veloci_color.webp",
  "./assets/dinosaurs/veloci_lineart.png",
  "./assets/dinosaurs/veloci_mask.png",
  "./assets/icons/icon-180.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/racer/cars/car_bulldozer.webp",
  "./assets/racer/cars/car_bus.webp",
  "./assets/racer/cars/car_dino.webp",
  "./assets/racer/cars/car_fire.webp",
  "./assets/racer/cars/car_police.webp",
  "./assets/racer/cars/car_sport.webp",
  "./assets/racer/courses/course_beach.webp",
  "./assets/racer/courses/course_city.webp",
  "./assets/racer/courses/course_dino.webp",
  "./assets/racer/courses/course_park.webp",
  "./assets/racer/courses/course_rainbow.webp",
  "./assets/racer/courses/course_snow.webp",
  "./assets/renewal-25d/bldg_fire.webp",
  "./assets/renewal-25d/bldg_garage.webp",
  "./assets/renewal-25d/bldg_hospital.webp",
  "./assets/renewal-25d/bldg_lab.webp",
  "./assets/renewal-25d/bridge.webp",
  "./assets/renewal-25d/bush.webp",
  "./assets/renewal-25d/car_f34.webp",
  "./assets/renewal-25d/car_front.webp",
  "./assets/renewal-25d/car_r34.webp",
  "./assets/renewal-25d/car_rear.webp",
  "./assets/renewal-25d/car_side.webp",
  "./assets/renewal-25d/cave.webp",
  "./assets/renewal-25d/dino_ankylo.webp",
  "./assets/renewal-25d/dino_para.webp",
  "./assets/renewal-25d/dino_ptera.webp",
  "./assets/renewal-25d/dino_raptor.webp",
  "./assets/renewal-25d/dino_stego.webp",
  "./assets/renewal-25d/dino_trex.webp",
  "./assets/renewal-25d/fence.webp",
  "./assets/renewal-25d/flowers.webp",
  "./assets/renewal-25d/glb_brachio_0.webp",
  "./assets/renewal-25d/glb_brachio_1.webp",
  "./assets/renewal-25d/glb_brachio_2.webp",
  "./assets/renewal-25d/glb_brachio_3.webp",
  "./assets/renewal-25d/glb_brachio_4.webp",
  "./assets/renewal-25d/glb_brachio_5.webp",
  "./assets/renewal-25d/glb_brachio_6.webp",
  "./assets/renewal-25d/glb_brachio_7.webp",
  "./assets/renewal-25d/glb_sprites.json",
  "./assets/renewal-25d/glb_trike_0.webp",
  "./assets/renewal-25d/glb_trike_1.webp",
  "./assets/renewal-25d/glb_trike_2.webp",
  "./assets/renewal-25d/glb_trike_3.webp",
  "./assets/renewal-25d/glb_trike_4.webp",
  "./assets/renewal-25d/glb_trike_5.webp",
  "./assets/renewal-25d/glb_trike_6.webp",
  "./assets/renewal-25d/glb_trike_7.webp",
  "./assets/renewal-25d/rock.webp",
  "./assets/renewal-25d/sky_far_volcano.webp",
  "./assets/renewal-25d/tree_green.webp",
  "./assets/renewal-25d/tree_palm.webp",
  "./assets/renewal-25d/tree_sakura.webp",
  "./assets/renewal-25d/waterfall.webp",
  "./css/app.css",
  "./manifest.json",
  "./src/core/audio.js",
  "./src/core/bedtime.js",
  "./src/core/parent.js",
  "./src/core/storage.js",
  "./src/core/ui.js",
  "./src/core/update.js",
  "./src/data.js",
  "./src/games/adventure-v4/engine.js",
  "./src/games/adventure-v4/worldData.js",
  "./src/games/adventure/data.js",
  "./src/games/adventure/dinos3d.js",
  "./src/games/adventure/engine.js",
  "./src/games/adventure/world3d.js",
  "./src/games/coloring/engine.js",
  "./src/games/racer/cars3d.js",
  "./src/games/racer/data.js",
  "./src/games/racer/engine.js",
  "./src/games/racer/sound.js",
  "./src/games/racer/track.js",
  "./src/games/racer/util3d.js",
  "./src/games/racer/world3d.js",
  "./src/main.js",
  "./src/screens/adventure-v4.js",
  "./src/screens/adventure.js",
  "./src/screens/gallery.js",
  "./src/screens/home.js",
  "./src/screens/paint.js",
  "./src/screens/racer.js",
  "./src/screens/select.js",
  "./vendor/RoundedBoxGeometry.js",
  "./vendor/three.module.min.js"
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
