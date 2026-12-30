// 숨겨진 부모님 메뉴: 상단 구석 '부모님' 버튼을 3초 길게 누르면 열림
// - 전체 데이터 내보내기(.json) / 불러오기(.json)
// - 취침 타이머 (끔 / 15분 / 20분 / 30분)
import {
  escapeHtml,
  longPress,
  toast,
  downloadText,
  confirmDialog,
  formatDateTime,
} from './ui.js';
import { BedtimeController } from './bedtime.js';
import { playTick } from './audio.js';

export const PARENT_HOLD_MS = 3000;

export function parentButtonHTML() {
  return `
    <button class="parent-btn" data-parent-btn type="button" aria-label="부모님 메뉴 (3초 길게 누르기)">
      <span class="parent-ico" aria-hidden="true">👪</span>
      <span class="parent-txt">부모님</span>
      <span class="lp-ring" aria-hidden="true"></span>
    </button>`;
}

// 화면마다 있는 부모님 버튼을 3초 길게 누르기로 연결
export function bindParentButton(root, ctx) {
  const btn = root.querySelector('[data-parent-btn]');
  if (!btn) return;
  const ring = btn.querySelector('.lp-ring');
  longPress(
    btn,
    PARENT_HOLD_MS,
    () => {
      playTick();
      openParentMenu(ctx);
    },
    (p) => {
      if (ring) ring.style.setProperty('--p', Math.round(p * 100) + '%');
      btn.classList.toggle('pressing', p > 0);
    }
  );
}

function backupFilename() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `sian-playground-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
}

export async function openParentMenu(ctx) {
  const root = document.getElementById('overlay-root');
  // 이미 열려 있으면 무시
  if (root.querySelector('.parent-overlay')) return;

  await ctx.storage.reloadMeta().catch(() => {});
  const dinos = await ctx.storage.getAllDinos();
  const meta = ctx.storage.getMeta();
  const completed = Object.values(dinos).filter((d) => d && d.completed && d.completedPng).length;

  const wrap = document.createElement('div');
  wrap.className = 'overlay parent-overlay';
  wrap.innerHTML = `
    <div class="modal parent-modal" role="dialog" aria-modal="true" aria-labelledby="pm-title">
      <header class="pm-head">
        <h2 id="pm-title">👪 부모님 메뉴</h2>
        <button class="modal-close" id="pm-close" type="button" aria-label="부모님 메뉴 닫기">✕</button>
      </header>
      <section class="pm-stats">
        <div class="pm-stat"><span class="pm-stat-ico">⭐</span><b id="pm-stars">${meta.stars}</b><span>모은 별</span></div>
        <div class="pm-stat"><span class="pm-stat-ico">🎨</span><b id="pm-completed">${completed}</b><span>/ 5 완성한 공룡</span></div>
        <div class="pm-stat pm-stat-wide"><span class="pm-stat-ico">💾</span><span>마지막 저장 ${formatDateTime(meta.updatedAt)}</span></div>
      </section>
      <section class="pm-section">
        <h3>백업 · 복원</h3>
        <div class="pm-row">
          <button class="btn-primary" id="pm-export" type="button">⬇️ 전체 데이터 내보내기 (.json)</button>
          <button class="btn-secondary" id="pm-import" type="button">⬆️ 데이터 불러오기 (.json)</button>
          <input type="file" id="pm-file" accept=".json,application/json" hidden>
        </div>
        <p class="pm-hint">색칠한 그림, 완성한 도감, 별, 설정이 파일 하나에 모두 담겨요.</p>
      </section>
      <section class="pm-section">
        <h3>취침 타이머</h3>
        <div class="seg" id="pm-bedtime" role="group" aria-label="취침 타이머 시간">
          <button class="seg-btn" type="button" data-min="0">끔</button>
          <button class="seg-btn" type="button" data-min="15">15분</button>
          <button class="seg-btn" type="button" data-min="20">20분</button>
          <button class="seg-btn" type="button" data-min="30">30분</button>
        </div>
        <p class="pm-hint" id="pm-bedtime-status">꺼져 있어요.</p>
      </section>
      <section class="pm-section">
        <h3>앱 정보 · 업데이트</h3>
        <div class="pm-row pm-update-row">
          <button class="btn-primary" id="pm-update" type="button">🔄 새 버전 업데이트</button>
          <span class="pm-version" id="pm-version">현재 버전 ${escapeHtml(ctx.version ? 'v' + ctx.version : '')}</span>
        </div>
        <p class="pm-hint">인터넷에 연결돼 있을 때 새 버전이 있으면 바로 받아 새로고침해요. 시안이의 색칠 그림·별·도감은 그대로 남아 있어요.</p>
      </section>
      <section class="pm-section pm-legacy">
        <h3>보관용 화면</h3>
        <button class="pm-legacy-btn" id="pm-legacy-3d" type="button">🦕 이전 3D 공룡섬 열기</button>
        <p class="pm-hint">v3.0.1 시절 3D 공룡섬(구버전)이에요. 평소에는 위의 GAME 02 카드로 최신 2.5D 공룡섬을 열어요.</p>
        <button class="pm-v6-test" id="pm-v6-test" type="button" style="margin-top:8px;font-size:12px;opacity:.82;background:none;border:1px dashed rgba(120,90,40,.45);border-radius:999px;padding:4px 12px;color:#7a5a2a;cursor:pointer;">🏝️ 새 공룡섬 맵 테스트</button>
      </section>
      <div class="pm-msg" id="pm-msg" role="status"></div>
    </div>`;
  root.appendChild(wrap);

  const $ = (sel) => wrap.querySelector(sel);
  const msgEl = $('#pm-msg');
  const setMsg = (text, type) => {
    msgEl.textContent = text || '';
    msgEl.className = 'pm-msg' + (text ? ' show ' + (type || 'info') : '');
  };

  let statusTimer = null;
  const refreshBedtimeUI = () => {
    const b = ctx.storage.getMeta().settings.bedtime;
    const activeMin = b && b.endsAt ? b.minutes : 0;
    wrap.querySelectorAll('#pm-bedtime .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.min) === activeMin);
    });
    $('#pm-bedtime-status').textContent = BedtimeController.describe(ctx.storage.getMeta());
  };
  refreshBedtimeUI();
  statusTimer = setInterval(refreshBedtimeUI, 1000);

  const close = () => {
    if (statusTimer) clearInterval(statusTimer);
    wrap.remove();
  };

  $('#pm-close').addEventListener('click', close);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) close();
  });

  // ---- 보관용 화면: 구버전 v3 3D 공룡섬(#/adventure) 보조 링크 ----
  const legacyBtn = $('#pm-legacy-3d');
  if (legacyBtn) {
    legacyBtn.addEventListener('click', () => {
      playTick();
      close();
      ctx.navigate('#/adventure');
    });
  }

  // ---- v6 테스트 경로(새 공룡섬 맵) 작은 링크 ----
  const v6Btn = $('#pm-v6-test');
  if (v6Btn) {
    v6Btn.addEventListener('click', () => {
      playTick();
      close();
      ctx.navigate('#/adventure-v6-island');
    });
  }

  // ---- 내보내기 ----
  $('#pm-export').addEventListener('click', async () => {
    try {
      const json = await ctx.storage.exportJSON();
      downloadText(json, backupFilename(), 'application/json');
      setMsg('백업 파일을 내려받았어요: ' + backupFilename(), 'ok');
    } catch (err) {
      console.error('[parent] 내보내기 실패', err);
      setMsg('내보내기에 실패했어요: ' + (err && err.message ? err.message : err), 'err');
    }
  });

  // ---- 불러오기 ----
  const fileInput = $('#pm-file');
  $('#pm-import').addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    let text;
    try {
      text = await file.text();
    } catch (err) {
      setMsg('파일을 읽지 못했어요.', 'err');
      return;
    }
    // 먼저 검사(적용 전 확인 대화상자)
    let preview;
    try {
      preview = JSON.parse(text);
      if (!preview || preview.app !== 'sian-playground' || Number(preview.schema) !== 1) {
        throw new Error('이 앱에서 내보낸 백업 파일(.json)이 아니에요.');
      }
    } catch (err) {
      setMsg('불러오기 실패: ' + (err && err.message ? err.message : '올바른 백업 파일이 아니에요.'), 'err');
      return;
    }
    const ok = await confirmDialog({
      title: '데이터 불러오기',
      message: `지금 태블릿에 있는 색칠 그림과 도감을 이 백업 파일의 내용으로 바꿀까요?\n(${Object.keys(preview.dinos || {}).length}마리 공룡 기록, 별 ${Number(preview.meta && preview.meta.stars) || 0}개)`,
      okLabel: '불러오기',
      cancelLabel: '취소',
    });
    if (!ok) {
      setMsg('불러오기를 취소했어요.', 'info');
      return;
    }
    try {
      const res = await ctx.storage.importJSON(text);
      setMsg(`불러오기 완료! 공룡 ${res.dinos}마리 · 완성 ${res.completed}마리 · 별 ${res.stars}개`, 'ok');
      toast('데이터를 불러왔어요!', 2200);
      // 메뉴 통계 갱신
      $('#pm-stars').textContent = String(res.stars);
      $('#pm-completed').textContent = String(res.completed);
      $('#pm-stats-updated')?.remove();
      refreshBedtimeUI();
      // 뒤에 보이는 화면도 새 데이터로 다시 그림
      ctx.rerenderAfterImport();
    } catch (err) {
      console.error('[parent] 불러오기 실패', err);
      setMsg('불러오기 실패: ' + (err && err.message ? err.message : err), 'err');
    }
  });

  // ---- 앱 정보·업데이트 ----
  (async () => {
    try {
      const sw = typeof ctx.getSwVersion === 'function' ? await ctx.getSwVersion() : null;
      const verEl = $('#pm-version');
      if (verEl) verEl.textContent = `현재 버전 v${ctx.version || '-'}` + (sw ? ` · 캐시 ${sw}` : '');
    } catch (_) { /* noop */ }
  })();
  $('#pm-update').addEventListener('click', async () => {
    const btn = $('#pm-update');
    if (btn.disabled) return;
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = '⏳ 업데이트 확인 중…';
    setMsg('새 버전을 확인하고 있어요…', 'info');
    let res;
    try {
      res = await ctx.runUpdateCheck();
    } catch (err) {
      res = { status: 'error', message: '업데이트를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.' };
    }
    if (res.status === 'updated') {
      // 곧 새로고침되며, 새 페이지에서 "새 버전으로 업데이트했어요!" 토스트가 떠요
      setMsg(res.message + ' 잠시만요…', 'ok');
      return;
    }
    setMsg(res.message, res.status === 'latest' ? 'ok' : res.status === 'error' ? 'err' : 'info');
    toast(res.message, 2400);
    btn.disabled = false;
    btn.textContent = label;
  });

  // ---- 취침 타이머 ----
  wrap.querySelectorAll('#pm-bedtime .seg-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const min = Number(btn.dataset.min);
      try {
        if (!min) {
          await ctx.storage.updateMeta({ settings: { bedtime: { minutes: 0, endsAt: null } } });
          setMsg('취침 타이머를 껐어요.', 'info');
        } else {
          const endsAt = Date.now() + min * 60000;
          await ctx.storage.updateMeta({ settings: { bedtime: { minutes: min, endsAt } } });
          setMsg(`취침 타이머를 ${min}분으로 맞췄어요. 시간이 되면 공룡이 잘 자라고 인사해요.`, 'ok');
        }
        playTick();
        refreshBedtimeUI();
      } catch (err) {
        setMsg('타이머 저장에 실패했어요: ' + (err && err.message ? err.message : err), 'err');
      }
    });
  });
}
