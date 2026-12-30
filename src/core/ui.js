// 공통 UI 도우미: 토스트 · 길게 누르기 · 다운로드 · 데이터 변환

export function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let toastTimer = null;
export function toast(message, ms = 2000) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastTimer = null;
    el.classList.remove('show');
  }, ms);
}
// v5.1.1: 화면을 옮길 때(라우트 변경·언마운트) 남아 있는 말풍선/토스트를 즉시 정리
export function hideToast() {
  const el = document.getElementById('toast');
  if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  if (!el) return;
  el.classList.remove('show');
  el.textContent = '';
}

// 길게 누르기: 누르고 있는 동안(elapsed/duration) 콜백으로 진행률(0~1)을 알리고,
// durationMs 동안 계속 누르면 onComplete 호출. 손을 떼면 취소.
export function longPress(el, durationMs, onComplete, onProgress) {
  let timer = null;
  let raf = null;
  let startAt = 0;
  let active = false;

  const stop = (completed) => {
    if (!active) return;
    active = false;
    if (timer) { clearTimeout(timer); timer = null; }
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    el.classList.remove('pressing');
    if (onProgress) onProgress(0, completed);
  };

  const tick = () => {
    if (!active) return;
    const p = Math.min(1, (performance.now() - startAt) / durationMs);
    if (onProgress) onProgress(p, false);
    if (p < 1) raf = requestAnimationFrame(tick);
  };

  const start = (e) => {
    if (active) return;
    if (e && e.button != null && e.button !== 0) return;
    if (e && e.type === 'pointerdown' && e.isPrimary === false) return;
    active = true;
    startAt = performance.now();
    el.classList.add('pressing');
    if (onProgress) onProgress(0, false);
    raf = requestAnimationFrame(tick);
    timer = setTimeout(() => {
      timer = null;
      stop(true);
      try { if (navigator.vibrate) navigator.vibrate(30); } catch (_) { /* noop */ }
      onComplete();
    }, durationMs);
  };

  const cancel = () => stop(false);

  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', cancel);
  // contextmenu(길게 눌러 메뉴 뜨는 것) 방지
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // 키보드 접근성: Space/Enter를 누르고 있으면 진행
  el.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      start(e);
    }
  });
  el.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') cancel();
  });
  return () => stop(false);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { document.body.removeChild(a); } catch (_) { /* noop */ }
    URL.revokeObjectURL(url);
  }, 1500);
}

export function downloadText(text, filename, mime = 'application/json') {
  downloadBlob(new Blob([text], { type: mime + ';charset=utf-8' }), filename);
}

export function dataURLToBlob(dataURL) {
  const parts = String(dataURL).split(',');
  const mime = (parts[0].match(/:(.*?);/) || [null, 'application/octet-stream'])[1];
  const bin = atob(parts[1] || '');
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

export function formatDateTime(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}분 ${String(s).padStart(2, '0')}초`;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러올 수 없어요: ' + src));
    img.src = src;
  });
}

// 커스텀 확인 대화상자 (Promise<boolean>)
export function confirmDialog({ title, message, okLabel = '확인', cancelLabel = '취소' }) {
  return new Promise((resolve) => {
    const root = document.getElementById('overlay-root');
    const wrap = document.createElement('div');
    wrap.className = 'overlay confirm-overlay';
    wrap.innerHTML = `
      <div class="modal confirm-modal" role="alertdialog" aria-modal="true">
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(message)}</p>
        <div class="confirm-actions">
          <button class="btn-secondary" data-act="cancel">${escapeHtml(cancelLabel)}</button>
          <button class="btn-primary" data-act="ok">${escapeHtml(okLabel)}</button>
        </div>
      </div>`;
    const done = (val) => {
      wrap.remove();
      resolve(val);
    };
    wrap.querySelector('[data-act="ok"]').addEventListener('click', () => done(true));
    wrap.querySelector('[data-act="cancel"]').addEventListener('click', () => done(false));
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) done(false);
    });
    root.appendChild(wrap);
    const ok = wrap.querySelector('[data-act="ok"]');
    if (ok) ok.focus();
  });
}
