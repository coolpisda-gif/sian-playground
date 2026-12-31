// 시안이의 꼬마 놀이터 — 앱 시작 · 라우터 · 서비스워커 등록
import { Storage } from './core/storage.js';
import * as audio from './core/audio.js';
import { toast, hideToast } from './core/ui.js';
import { BedtimeController } from './core/bedtime.js';
import {
  APP_VERSION,
  APP_VERSION_LABEL,
  setServiceWorkerRegistration,
  consumeUpdatedFlag,
  runUpdateCheck,
  checkForUpdate,
  getSwVersion,
  autoUpdateIfStale,
} from './core/update.js';
import { mountHome } from './screens/home.js';
import { mountSelect } from './screens/select.js';
import { mountPaint } from './screens/paint.js';
import { mountGallery } from './screens/gallery.js';
import { mountRacer } from './screens/racer.js';
import { mountAdventure } from './screens/adventure.js';
import { mountAdventureV4 } from './screens/adventure-v4.js'; // v4 2.5D 리뉴얼 테스트 경로(#/adventure-v4-25d) 전용
import { mountAdventureV6 } from './screens/adventure-v6.js'; // v6.4 낮은 시점 공룡섬 — 롤백 보존 라우트(#/adventure-v6-legacy)
import { mountAdventureV7 } from './screens/adventure-v7.js'; // v7.0 탐험 최종안(지도 첫화면·공룡 드래그·대표 미션 6) — #/adventure-v6-island

function parseRoute() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (!parts.length) return { name: 'home' };
  return { name: parts[0], arg: parts[1] ? decodeURIComponent(parts[1]) : null };
}

// ---------- v5.1.1: 세로 모드 회전 안내 (큰 회전 태블릿 그림 + '가로로!' 짧은 단어) ----------
// 시안이는 글자를 읽지 못해요 → 그림+음성이 주, 글자는 2~4글자 보조. 가로로 돌리면 즉시 자동 해제.
// v6.2: 단순 도형 → 부드러운 공룡섬 톤 그림(하늘·바다·섬·야자수·공룡) + 반복 회전 태블릿 일러스트 + 🔊 듣기 버튼
// (음성·그림은 모두 로컬 SVG/CSS + 브라우저 음성으로 무료 — 새 파일 없음)
const ROTATE_ISLAND_SVG = `
<svg class="rotate-island-svg" viewBox="0 0 480 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="rotSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#cdeeff"/><stop offset="0.55" stop-color="#e9f8ff"/><stop offset="1" stop-color="#fff4cf"/>
    </linearGradient>
    <linearGradient id="rotSea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#93daf2"/><stop offset="1" stop-color="#55b7df"/>
    </linearGradient>
    <linearGradient id="rotIsle" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#a4e284"/><stop offset="1" stop-color="#59b65c"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="480" height="300" rx="40" fill="url(#rotSky)"/>
  <circle cx="398" cy="56" r="36" fill="#ffe27a" opacity="0.92"/>
  <circle cx="398" cy="56" r="52" fill="#ffe27a" opacity="0.25"/>
  <g class="rot-cloud rot-cloud-a" fill="#ffffff" opacity="0.92">
    <ellipse cx="92" cy="58" rx="40" ry="15"/><ellipse cx="124" cy="48" rx="28" ry="13"/><ellipse cx="62" cy="50" rx="22" ry="11"/>
  </g>
  <g class="rot-cloud rot-cloud-b" fill="#ffffff" opacity="0.78">
    <ellipse cx="300" cy="84" rx="34" ry="12"/><ellipse cx="326" cy="76" rx="22" ry="10"/>
  </g>
  <path d="M0 208 Q120 196 240 206 T480 202 L480 264 Q480 300 444 300 L36 300 Q0 300 0 264 Z" fill="url(#rotSea)"/>
  <path class="rot-wave rot-wave-a" d="M-20 232 Q40 224 100 232 T220 232 T340 232 T460 232 T580 232" fill="none" stroke="#dff6ff" stroke-width="5" stroke-linecap="round" opacity="0.82"/>
  <path class="rot-wave rot-wave-b" d="M-20 254 Q50 246 120 254 T260 254 T400 254 T540 254 T680 254" fill="none" stroke="#f0fbff" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
  <path d="M86 238 Q104 168 188 154 Q252 112 330 138 Q404 160 414 238 Z" fill="url(#rotIsle)"/>
  <path d="M134 238 Q160 198 218 190 Q280 178 320 208 Q340 222 346 238 Z" fill="#7ccb68" opacity="0.75"/>
  <path d="M150 202 Q146 172 158 148" fill="none" stroke="#9a6a3a" stroke-width="7" stroke-linecap="round"/>
  <path d="M158 148 Q128 130 110 152 M158 148 Q134 116 108 122 M158 148 Q184 118 212 132 M158 148 Q190 140 206 160" fill="none" stroke="#3f9d5c" stroke-width="7" stroke-linecap="round"/>
  <circle cx="150" cy="150" r="8" fill="#8a5a2a"/>
  <g class="rot-dino" fill="#3d9d7a">
    <ellipse cx="302" cy="196" rx="34" ry="20"/>
    <path d="M326 190 Q344 168 350 140 Q352 126 360 128 Q368 130 362 144 Q354 176 336 204 Z"/>
    <circle cx="358" cy="132" r="7"/>
    <rect x="286" y="206" width="10" height="18" rx="4"/><rect x="308" y="206" width="10" height="18" rx="4"/>
    <path d="M270 194 Q258 186 252 172" fill="none" stroke="#3d9d7a" stroke-width="8" stroke-linecap="round"/>
  </g>
  <g class="rot-foot" fill="#fff8d8" opacity="0.92">
    <ellipse cx="206" cy="220" rx="7" ry="5"/><ellipse cx="222" cy="212" rx="6" ry="4.5"/><ellipse cx="238" cy="222" rx="6" ry="4.5"/>
  </g>
</svg>`;

const ROTATE_ICON_SVG = `
<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
  <path d="M156 104 A56 56 0 1 1 148 66" fill="none" stroke="#ffb84d" stroke-width="11" stroke-linecap="round"/>
  <path d="M152 34 L148 70 L114 60 Z" fill="#ffb84d"/>
  <g class="rot-tablet">
    <rect x="22" y="56" width="156" height="96" rx="18" fill="#fffdf6" stroke="#a86a2a" stroke-width="8"/>
    <rect x="36" y="68" width="128" height="70" rx="11" fill="#d9f2ff"/>
    <path d="M36 122 Q70 112 102 120 T164 118 L164 138 L36 138 Z" fill="#8fd8a8" opacity="0.8"/>
    <circle cx="128" cy="86" r="10" fill="#ffe27a"/>
    <path d="M70 114 Q78 96 94 98 Q108 100 110 114 Z" fill="#58b87a"/>
    <circle cx="146" cy="132" r="3.5" fill="#3a2a1a"/><circle cx="122" cy="132" r="3.5" fill="#3a2a1a"/>
  </g>
</svg>`;

function setupRotateGuard() {
  let el = document.getElementById('rotate-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rotate-overlay';
    el.className = 'rotate-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '태블릿을 가로로 돌려 주세요');
    // 주의: 오버레이의 글자(textContent)는 '가로로!' 하나만 유지(테스트·낭독 호환). 듣기 버튼 글자는 CSS content 로 그림.
    el.innerHTML = `<div class="rotate-inner"><div class="rotate-scene">${ROTATE_ISLAND_SVG}<div class="rotate-icon">${ROTATE_ICON_SVG}</div></div><div class="rotate-word">가로로!</div><button class="rotate-listen" id="rotate-listen" type="button" aria-label="가로로 돌려 주세요 듣기"></button></div>`;
    document.body.appendChild(el);
  }
  const listenBtn = el.querySelector('#rotate-listen');
  if (listenBtn) {
    listenBtn.addEventListener('click', () => {
      try {
        const synth = window.speechSynthesis;
        if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
          const u = new SpeechSynthesisUtterance('태블릿을 가로로 돌려 주세요!');
          u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.08;
          synth.cancel();
          synth.speak(u);
        }
      } catch (_) { /* 음성 미지원 기기: 버튼 반짝임만 */ }
      listenBtn.classList.add('speaking');
      setTimeout(() => listenBtn.classList.remove('speaking'), 900);
    });
  }
  const isPortrait = () => window.innerHeight > window.innerWidth;
  const apply = () => {
    const portrait = isPortrait();
    document.body.classList.toggle('is-portrait', portrait);
    document.body.classList.toggle('is-landscape', !portrait);
    el.classList.toggle('is-hidden', !portrait);
    el.setAttribute('aria-hidden', portrait ? 'false' : 'true');
    el.dataset.portrait = portrait ? '1' : '0';
  };
  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', apply);
  try {
    const mq = window.matchMedia('(orientation: portrait)');
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else if (mq.addListener) mq.addListener(apply);
  } catch (_) { /* noop */ }
  window.__rotateGuard = { apply, isPortrait, el };
  return el;
}

if (typeof document !== 'undefined') setupRotateGuard();

async function boot() {
  const root = document.getElementById('app');
  const overlayRoot = document.getElementById('overlay-root');
  const storage = await Storage.create();

  let current = null;
  let routing = false;
  let rerenderQueued = false;

  const ctx = {
    storage,
    audio,
    toast,
    navigate(hash) {
      if (location.hash === hash) {
        router();
      } else {
        location.hash = hash;
      }
    },
    rerender() {
      router();
    },
    // 부모님 메뉴에서 데이터 불러오기 후: 열려 있는 오버레이(축하 등)는 닫고 현재 화면을 새로 그림
    rerenderAfterImport() {
      overlayRoot.querySelectorAll('.celebrate-overlay, .viewer-overlay').forEach((el) => el.remove());
      router();
    },
    bedtime: null,
    version: APP_VERSION,
    runUpdateCheck,
    checkForUpdate,
    getSwVersion,
    get currentRoute() {
      return parseRoute();
    },
  };
  const bedtime = new BedtimeController(ctx);
  ctx.bedtime = bedtime;

  async function router() {
    if (routing) {
      rerenderQueued = true;
      return;
    }
    routing = true;
    try {
      const route = parseRoute();
      if (current && typeof current.destroy === 'function') {
        try { current.destroy(); } catch (err) { console.warn('[router] 화면 정리 중 오류', err); }
      }
      current = null;
      hideToast(); // v5.1.1: 이전 화면의 말풍선/토스트가 다음 화면에 남지 않게 정리
      root.innerHTML = '';
      root.className = '';
      let mounted = null;
      if (route.name === 'home') mounted = await mountHome(root, ctx);
      else if (route.name === 'select') mounted = await mountSelect(root, ctx);
      else if (route.name === 'paint' && route.arg) mounted = await mountPaint(root, ctx, route.arg);
      else if (route.name === 'gallery') mounted = await mountGallery(root, ctx);
      else if (route.name === 'racer') mounted = await mountRacer(root, ctx);
      else if (route.name === 'adventure') mounted = await mountAdventure(root, ctx);
      else if (route.name === 'adventure-v4-25d') mounted = await mountAdventureV4(root, ctx); // v4 별도 테스트 경로
      else if (route.name === 'adventure-v6-island') mounted = await mountAdventureV7(root, ctx); // v7.0 공룡섬 탐험(지도 첫화면 → 구역 · 홈 GAME 02 카드)
      else if (route.name === 'adventure-v6-legacy') mounted = await mountAdventureV6(root, ctx); // v6.4 롤백 보존(같은 화면 그대로)
      else {
        location.hash = '#/home';
        return;
      }
      current = mounted || { destroy() {} };
      window.__sianCurrent = current; // 테스트/디버그용
      window.scrollTo(0, 0);
    } catch (err) {
      console.error('[router] 화면을 그리는 중 오류', err);
      root.innerHTML = `
        <div class="screen fatal-screen">
          <div class="fatal-box">
            <h2>앗, 화면을 여는 중 문제가 생겼어요</h2>
            <p>${String(err && err.message ? err.message : err)}</p>
            <button class="btn-primary" id="fatal-home" type="button">처음으로 돌아가기</button>
          </div>
        </div>`;
      const btn = document.getElementById('fatal-home');
      if (btn) btn.addEventListener('click', () => { location.hash = '#/home'; });
    } finally {
      routing = false;
      if (rerenderQueued) {
        rerenderQueued = false;
        router();
      }
    }
  }

  window.addEventListener('hashchange', router);
  await router();
  bedtime.start();

  // 앱으로 돌아올 때 자정/타이머 확인 + v7.0.0: 옛 화면이면 새 캐시 코드로 자동 전환
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { bedtime.checkNow(); autoUpdateIfStale(); }
  });

  // 테스트/디버그용 아주 작은 공개 핸들 (앱 동작에는 영향 없음)
  window.SianApp = {
    version: APP_VERSION,
    versionLabel: APP_VERSION_LABEL,
    ctx,
    storage,
    bedtime,
    route: () => parseRoute(),
    navigate: (h) => ctx.navigate(h),
    runUpdateCheck,
    checkForUpdate,
    getSwVersion,
    autoUpdateIfStale,
  };

  // 서비스워커(오프라인 캐시) 등록
  if ('serviceWorker' in navigator) {
    try {
      // updateViaCache: 'none' → 업데이트 확인 때 항상 새 sw.js를 받아 오도록
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      setServiceWorkerRegistration(reg);
      reg.addEventListener('updatefound', () => { /* 새 버전은 설치 시 skipWaiting으로 자동 활성화 */ });
      // v7.0.0: 새 워커가 활성화돼도 옛 화면이 캐시에 남아 있을 수 있으니, 새 코드가 캐시에 들어와 있으면 저절로 새로고침
      navigator.serviceWorker.addEventListener('controllerchange', () => { autoUpdateIfStale(); });
      setTimeout(() => { autoUpdateIfStale(); }, 1500);
    } catch (err) {
      console.warn('[sw] 서비스워커 등록 실패 (온라인 상태에서만 동작할 수 있어요)', err && err.message);
    }
  }

  // 업데이트 버튼으로 새로고침된 직후라면 한 번만 안내
  const justUpdated = consumeUpdatedFlag();
  if (justUpdated) {
    // 옛 페이지(v5.0.0 등)에서 새로고침된 경우에도 지금 실행 중인 새 버전 라벨로 안내
    const label = justUpdated === APP_VERSION ? `v${justUpdated}` : APP_VERSION_LABEL;
    toast(`새 버전으로 업데이트했어요! (${label})`, 2600);
  }
}

boot().catch((err) => {
  console.error('[boot] 시작 실패', err);
  const root = document.getElementById('app');
  if (root) {
    root.innerHTML = `
      <div class="screen fatal-screen">
        <div class="fatal-box">
          <h2>앗, 시작하는 중 문제가 생겼어요</h2>
          <p>${String(err && err.message ? err.message : err)}</p>
          <button class="btn-primary" type="button" onclick="location.reload()">다시 시작하기</button>
        </div>
      </div>`;
  }
});
