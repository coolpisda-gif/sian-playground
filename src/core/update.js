// 앱 버전 · 새 버전 업데이트 확인 (서비스워커 갱신)
// - 온라인이면 sw.js를 다시 받아 새 워커가 있으면 즉시 활성화(skipWaiting) 후 새로고침
// - 이미 최신이면 "이미 최신 버전이에요!" 안내
// - 오프라인이면 "인터넷에 연결되면 업데이트할 수 있어요" 안내
// 색칠 그림·별·도감은 IndexedDB에 있으므로 업데이트(새로고침)로 지워지지 않습니다.

export const APP_VERSION = '2.0.1';
export const APP_VERSION_LABEL = 'v' + APP_VERSION;

const UPDATED_FLAG = 'sian:just-updated';

let swRegistration = null;
let updating = false;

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
    const name = keys.find((k) => k.startsWith('sian-playground-'));
    return name ? name.slice('sian-playground-'.length) : null;
  } catch (_) {
    return null;
  }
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
    if (!worker && !controllerChanged) {
      navigator.serviceWorker.removeEventListener('controllerchange', onCtrl);
      return { status: 'latest', version: APP_VERSION, swVersion: await getSwVersion() };
    }

    if (worker) {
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
    if (reload) {
      try { sessionStorage.setItem(UPDATED_FLAG, APP_VERSION); } catch (_) { /* noop */ }
      location.reload();
    }
    return { status: 'updated', version: APP_VERSION };
  } finally {
    updating = false;
  }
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
