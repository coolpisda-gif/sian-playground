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
} from './core/update.js';
import { mountHome } from './screens/home.js';
import { mountSelect } from './screens/select.js';
import { mountPaint } from './screens/paint.js';
import { mountGallery } from './screens/gallery.js';
import { mountRacer } from './screens/racer.js';
import { mountAdventure } from './screens/adventure.js';
import { mountAdventureV4 } from './screens/adventure-v4.js'; // v4 2.5D 리뉴얼 테스트 경로(#/adventure-v4-25d) 전용
import { mountAdventureV6 } from './screens/adventure-v6.js'; // v6 새 공룡섬 자연지형 맵 테스트 경로(#/adventure-v6-island) 전용

function parseRoute() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (!parts.length) return { name: 'home' };
  return { name: parts[0], arg: parts[1] ? decodeURIComponent(parts[1]) : null };
}

// ---------- v5.1.1: 세로 모드 회전 안내 (큰 회전 태블릿 그림 + '가로로!' 짧은 단어) ----------
// 시안이는 글자를 읽지 못해요 → 그림+음성이 주, 글자는 2~4글자 보조. 가로로 돌리면 즉시 자동 해제.
const ROTATE_ICON_SVG = `
<svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">
  <path d="M124 96 A54 54 0 1 1 132 64" fill="none" stroke="#ffb84d" stroke-width="11" stroke-linecap="round"/>
  <path d="M136 36 L132 68 L102 60 Z" fill="#ffb84d"/>
  <rect x="22" y="45" width="116" height="76" rx="16" fill="#fffdf6" stroke="#a86a2a" stroke-width="7"/>
  <rect x="33" y="56" width="94" height="54" rx="10" fill="#d9f2ff"/>
  <circle cx="62" cy="78" r="5.5" fill="#3a2a1a"/>
  <circle cx="98" cy="78" r="5.5" fill="#3a2a1a"/>
  <path d="M64 92 Q80 102 96 92" fill="none" stroke="#3a2a1a" stroke-width="5.5" stroke-linecap="round"/>
  <circle cx="80" cy="119" r="0" fill="none"/>
</svg>`;

function setupRotateGuard() {
  let el = document.getElementById('rotate-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rotate-overlay';
    el.className = 'rotate-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '태블릿을 가로로 돌려 주세요');
    el.innerHTML = `<div class="rotate-inner"><div class="rotate-icon">${ROTATE_ICON_SVG}</div><div class="rotate-word">가로로!</div></div>`;
    document.body.appendChild(el);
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
      else if (route.name === 'adventure-v6-island') mounted = await mountAdventureV6(root, ctx); // v6 별도 테스트 경로(새 공룡섬 맵)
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

  // 앱으로 돌아올 때 자정/타이머 확인
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') bedtime.checkNow();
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
  };

  // 서비스워커(오프라인 캐시) 등록
  if ('serviceWorker' in navigator) {
    try {
      // updateViaCache: 'none' → 업데이트 확인 때 항상 새 sw.js를 받아 오도록
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      setServiceWorkerRegistration(reg);
      reg.addEventListener('updatefound', () => { /* 새 버전은 설치 시 skipWaiting으로 자동 활성화 */ });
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
