// 앱 버전 · 새 버전 업데이트 확인 (서비스워커 갱신)
// - 온라인이면 sw.js를 다시 받아 새 워커가 있으면 즉시 활성화(skipWaiting) 후 새로고침
// - 새 워커가 이미 뒤에서 활성화되어 버렸거나(installing/waiting 없음) 캐시·원격 sw.js·캐시 속 코드 버전이
//   지금 페이지와 다르면에도 한 번에 확실히 새로고침 (v5.0.1)
// - 이미 최신이면 "이미 최신 버전이에요!" 안내
// - 오프라인이면 "인터넷에 연결되면 업데이트할 수 있어요" 안내
// 색칠 그림·별·도감은 IndexedDB에 있으므로 업데이트(새로고침)로 지워지지 않습니다.

// v8.0.0: 게임성 개선 통합 개발(공룡섬 대표 미션 6종 직접 조작 + 레이서 눈 없는 후면 5방향 부드러운 조향 + 색칠 완성 연출)
// v8.1.0: 19미션(A-1~D-5) 모두 원터치 자동연출 → 직접 조작(rescue/build/versus/explore) 전환 (v8.0 UX 통일)
// v8.1.1: 눈검수 2건 수정 — C-1 달리기 차량 스프라이트 오른쪽 방향 좌우 반전 · 홈 카드 그림 eager/sync 로딩
// 배포에 맞춰 APP_VERSION 을 8.1.0 → 8.1.1 로 올림 (홈 배지·업데이트 판정 통일)
export const APP_VERSION = '8.1.1';
export const APP_VERSION_LABEL = 'v' + APP_VERSION;

const UPDATED_FLAG = 'sian:just-updated';
const AUTO_RELOAD_FLAG = 'sian:auto-updated';
const SW_CACHE_PREFIX = 'sian-playground-';

let swRegistration = null;
let updating = false;

// 페이지가 로드된 시점의 활성 캐시(서비스워커) 버전.
// 페이지를 띄운 뒤 다른 탭/브라우저의 백그라운드 갱신으로 새 워커가 먼저 활성화되면
// 이 값과 현재 활성 캐시 버전이 달라지는 것으로 "화면이 옛 코드"임을 알아챌 수 있습니다.
let pageLoadedSwVersion = null;
let pageLoadedSwVersionCaptured = false;

export function setServiceWorkerRegistration(reg) {
  if (reg) swRegistration = reg;
}

export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function swSupported() {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

async function getRegistration() {
  if (swRegistration) return swRegistration;
  if (!swSupported()) return null;
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.getRegistration('./'),
      new Promise((r) => setTimeout(() => r(null), 2500)),
    ]);
    if (reg) swRegistration = reg;
    return swRegistration;
  } catch (_) {
    return null;
  }
}

// 현재 활성 캐시(서비스워커) 버전 문자열 (예: 'v1a2b3c4d5e')
export async function getSwVersion() {
  try {
    if (typeof caches === 'undefined') return null;
    const keys = await caches.keys();
    const name = keys.find((k) => k.startsWith(SW_CACHE_PREFIX));
    return name ? name.slice(SW_CACHE_PREFIX.length) : null;
  } catch (_) {
    return null;
  }
}

// 모듈이 로드(=페이지가 맨 처음 실행)되는 즉시 한 번 기록해 둡니다.
function capturePageLoadedSwVersion() {
  if (pageLoadedSwVersionCaptured) return;
  pageLoadedSwVersionCaptured = true;
  getSwVersion().then((v) => { pageLoadedSwVersion = v; }).catch(() => { /* noop */ });
}
if (typeof window !== 'undefined') capturePageLoadedSwVersion();

function parseSwVersion(text) {
  const m = /const\s+VERSION\s*=\s*['"]([^'"]+)['"]/.exec(text || '');
  return m ? m[1] : null;
}

// 서버의 최신 sw.js 파일에서 VERSION 문자열을 직접 읽습니다.(HTTP 캐시 우회)
async function fetchRemoteSwVersion() {
  try {
    if (typeof fetch !== 'function') return null;
    const res = await fetch('./sw.js', { cache: 'no-store' });
    if (!res || !res.ok) return null;
    return parseSwVersion(await res.text());
  } catch (_) {
    return null;
  }
}

// 지금 활성 캐시에 들어 있는 src/core/update.js 의 APP_VERSION (새 코드가 캐시에 이미 들어왔는지)
async function getCachedAppVersion() {
  try {
    if (typeof caches === 'undefined' || typeof location === 'undefined') return null;
    const keys = await caches.keys();
    const name = keys.find((k) => k.startsWith(SW_CACHE_PREFIX));
    if (!name) return null;
    const cache = await caches.open(name);
    const url = new URL('./src/core/update.js', location.href.split('#')[0]).href;
    const res = await cache.match(url, { ignoreSearch: true });
    if (!res) return null;
    const m = /APP_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(await res.text());
    return m ? m[1] : null;
  } catch (_) {
    return null;
  }
}

// 새 워커가 installing/waiting 없이 이미 활성화되어 버린 경우(자동 skipWaiting),
// 또는 지금 페이지가 옛 캐시/옛 코드를 들고 있는지 확인합니다.
// 다르면 { active, remote, cachedApp, reasons } 를, 최신이면 null 을 돌려줍니다.
async function detectStalePage() {
  const active = await getSwVersion();
  const remote = await fetchRemoteSwVersion();
  const cachedApp = await getCachedAppVersion();
  const reasons = [];
  if (pageLoadedSwVersion && active && pageLoadedSwVersion !== active) {
    reasons.push('page-sw:' + pageLoadedSwVersion + '->' + active);
  }
  if (remote && active && remote !== active) {
    reasons.push('remote-sw:' + active + '->' + remote);
  }
  if (cachedApp && cachedApp !== APP_VERSION) {
    reasons.push('page-app:' + APP_VERSION + '->' + cachedApp);
  }
  return reasons.length ? { active, remote, cachedApp, reasons } : null;
}

// 새 버전이 있으면 즉시 활성화하고 새로고침합니다.
// 반환: { status: 'offline' | 'unsupported' | 'latest' | 'updated' | 'error', version, swVersion?, error? }
export async function checkForUpdate({ reload = true } = {}) {
  if (updating) return { status: 'busy', version: APP_VERSION };
  if (!isOnline()) return { status: 'offline', version: APP_VERSION };
  if (!swSupported()) return { status: 'unsupported', version: APP_VERSION };
  updating = true;
  try {
    const reg = await getRegistration();
    if (!reg) return { status: 'unsupported', version: APP_VERSION };

    let controllerChanged = false;
    const onCtrl = () => { controllerChanged = true; };
    navigator.serviceWorker.addEventListener('controllerchange', onCtrl);

    try {
      await reg.update();
    } catch (err) {
      navigator.serviceWorker.removeEventListener('controllerchange', onCtrl);
      if (!isOnline()) return { status: 'offline', version: APP_VERSION };
      return { status: 'error', version: APP_VERSION, error: err && err.message ? err.message : String(err) };
    }

    // 새 워커가 감지되면 installing/waiting 중 하나로 나타납니다.
    let worker = reg.installing || reg.waiting;
    if (!worker) {
      await new Promise((r) => setTimeout(r, 350));
      worker = reg.installing || reg.waiting;
    }

    if (worker && !controllerChanged) {
      const askSkip = (w) => { try { w.postMessage({ type: 'SKIP_WAITING' }); } catch (_) { /* noop */ } };
      if (worker.state === 'installed' || worker.state === 'waiting') askSkip(worker);
      try {
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' || worker.state === 'waiting') askSkip(worker);
        });
      } catch (_) { /* noop */ }

      const started = Date.now();
      while (!controllerChanged && Date.now() - started < 15000) {
        await new Promise((r) => setTimeout(r, 100));
        if (worker.state === 'redundant') break;
      }
      if (worker.state === 'redundant' && !controllerChanged) {
        navigator.serviceWorker.removeEventListener('controllerchange', onCtrl);
        return { status: 'error', version: APP_VERSION, error: '새 버전 설치에 실패했어요' };
      }
    }

    navigator.serviceWorker.removeEventListener('controllerchange', onCtrl);

    // v5.0.1: installing/waiting 워커 없이도(이미 skipWaiting 으로 뒤에서 활성화된 경우 등)
    // 지금 페이지가 옛 코드·옛 캐시를 들고 있으면 한 번 더 확실히 새로고침합니다.
    if (!controllerChanged) {
      const stale = await detectStalePage();
      if (!stale) {
        return { status: 'latest', version: APP_VERSION, swVersion: await getSwVersion() };
      }
    }

    if (reload) {
      try { sessionStorage.setItem(UPDATED_FLAG, APP_VERSION); } catch (_) { /* noop */ }
      location.reload();
    }
    return { status: 'updated', version: APP_VERSION };
  } finally {
    updating = false;
  }
}

// v7.0.0: 구버전 화면이 옛 Service Worker 캐시를 들고 있어도 새 코드로 저절로 넘어가게 합니다.
// - 지금 실행 중인 페이지의 APP_VERSION 과 캐시에 들어 있는 update.js 의 APP_VERSION 이 다르면
//   (= 새 코드가 이미 캐시에 들어와 있는데 화면만 옛 코드) 한 번만 새로고침합니다.
// - 새 코드로 새로고침되면 두 값이 같아져 더 이상 새로고침하지 않습니다(무한 새로고침 없음).
// - sessionStorage 표시로 같은 옛 버전에서 반복 새로고침하지 않습니다.
let autoReloading = false;
export async function autoUpdateIfStale() {
  if (autoReloading || updating) return false;
  if (!isOnline() || !swSupported()) return false;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
  try {
    if (sessionStorage.getItem(AUTO_RELOAD_FLAG) === APP_VERSION) return false;
  } catch (_) { /* noop */ }
  let cachedApp = null;
  try { cachedApp = await getCachedAppVersion(); } catch (_) { cachedApp = null; }
  if (!cachedApp || cachedApp === APP_VERSION) return false;
  if (autoReloading || updating) return false;
  autoReloading = true;
  try {
    sessionStorage.setItem(AUTO_RELOAD_FLAG, APP_VERSION);
    sessionStorage.setItem(UPDATED_FLAG, cachedApp);
  } catch (_) { /* noop */ }
  try { location.reload(); } catch (_) { /* noop */ }
  return true;
}

// 업데이트 후 새로고침된 페이지에서 한 번만 호출: 방금 업데이트됐으면 true
export function consumeUpdatedFlag() {
  try {
    const v = sessionStorage.getItem(UPDATED_FLAG);
    if (v) {
      sessionStorage.removeItem(UPDATED_FLAG);
      return v;
    }
  } catch (_) { /* noop */ }
  return null;
}

// 버튼용: 결과를 사람이 읽는 문구로 돌려주고(필요 시 토스트), 상황별 반환
export async function runUpdateCheck() {
  const res = await checkForUpdate();
  let message = '';
  if (res.status === 'offline') message = '인터넷에 연결되면 업데이트할 수 있어요';
  else if (res.status === 'latest') message = `이미 최신 버전이에요! (${APP_VERSION_LABEL})`;
  else if (res.status === 'unsupported') message = '이 환경에서는 업데이트를 확인할 수 없어요.';
  else if (res.status === 'error') message = '업데이트를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
  else if (res.status === 'busy') message = '업데이트를 확인하는 중이에요…';
  else if (res.status === 'updated') message = `새 버전으로 업데이트했어요! (${APP_VERSION_LABEL})`;
  return { ...res, message };
}
