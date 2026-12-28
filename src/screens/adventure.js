// GAME 02 공룡 자동차 대모험 — 1단계 기본 공룡섬 화면 (3D 자유 운전 + HUD + 원형 미니맵)
import { escapeHtml, toast } from '../core/ui.js';
import { playTick } from '../core/audio.js';
import { AdventureEngine } from '../games/adventure/engine.js';
import { STAR_TOTAL, DINO_DEFS, roadPoint, nearestRoad } from '../games/adventure/data.js';

const MUTE_KEY = 'sian:adventure-muted';

// 현재 자동차 위치로 구역 이름을 정합니다 (운전 중 짧은 한 줄 표시용)
function zoneFor(x, z) {
  const r = Math.hypot(x, z);
  // 브라키오 초원
  if (Math.hypot(x - 97, z - 12) < 23) return { emoji: '🦕', name: '브라키오 초원' };
  // 순환 도로
  const nr = nearestRoad(x, z);
  if (nr.dist < 9.5) {
    const a = Math.atan2(z, x);
    const deg = ((a * 180) / Math.PI + 360) % 360;
    if (deg >= 45 && deg < 135) return { emoji: '🛣️', name: '남쪽 도로' };
    if (deg >= 135 && deg < 225) return { emoji: '🛣️', name: '서쪽 도로' };
    if (deg >= 225 && deg < 315) return { emoji: '🛣️', name: '북쪽 도로' };
    return { emoji: '🛣️', name: '동쪽 도로' };
  }
  // 바닷가
  if (r > 93) return { emoji: '🏖️', name: '바닷가' };
  // 마을 안쪽(광장·건물 주변)
  if (r < 58) return { emoji: '🏘️', name: '공룡 마을' };
  return { emoji: '🌿', name: '초원 길' };
}

export async function mountAdventure(root, ctx) {
  await ctx.storage.reloadMeta().catch(() => {});
  const meta0 = ctx.storage.getMeta();

  // GAME 01 공룡 색칠나라 데이터 — 읽기 전용! (절대 수정하지 않음)
  let completedDinos = [];
  try {
    const all = await ctx.storage.getAllDinos();
    completedDinos = Object.values(all || {})
      .filter((d) => d && d.completed && typeof d.completedPng === 'string' && d.completedPng.startsWith('data:image/png'))
      .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
      .slice(0, 3)
      .map((d) => ({ id: String(d.id), png: d.completedPng }));
  } catch (err) {
    console.warn('[adventure] 색칠 데이터를 읽지 못했어요', err && err.message);
    completedDinos = [];
  }

  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { /* noop */ }

  root.innerHTML = `
    <div class="adv-play" id="adv-play">
      <div class="adv-stage" id="adv-stage">
        <canvas id="adv-canvas" class="adv-canvas" aria-label="3D 공룡 자동차 모험"></canvas>

        <div class="adv-hud adv-top">
          <button class="adv-chip adv-home" id="adv-home" type="button" aria-label="홈으로 돌아가기">🏠 홈으로</button>
          <button class="adv-chip adv-return" id="adv-return" type="button" aria-label="마지막 안전한 곳으로 복귀">↺ 복귀</button>
          <div class="adv-zone" id="adv-zone" aria-live="polite"><span id="adv-zone-emoji">🏘️</span> <b id="adv-zone-name">공룡 마을</b></div>
          <div class="adv-top-right">
            <div class="adv-chip adv-stars" id="adv-stars" aria-label="모은 별">⭐ <b id="adv-star-count">0</b> / ${STAR_TOTAL}</div>
            <button class="adv-chip adv-btn" id="adv-mute" type="button" aria-label="소리 켜기 또는 끄기">${muted ? '🔇' : '🔊'}</button>
            <div class="adv-minimap-wrap" aria-label="공룡섬 미니맵">
              <canvas id="adv-minimap" class="adv-minimap" width="160" height="160"></canvas>
            </div>
          </div>
        </div>

        <div class="adv-greet" id="adv-greet" aria-live="polite"></div>
        <div class="adv-pop" id="adv-pop" aria-hidden="true">⭐ +1</div>
        <div class="adv-toast" id="adv-toast" role="status"></div>
        <div class="adv-horn-pop" id="adv-horn-pop" aria-hidden="true">빵빵! 📣</div>

        <div class="adv-buttons-left" aria-label="좌우 회전 버튼">
          <button class="adv-round adv-turn" id="adv-left" type="button" aria-label="왼쪽으로 회전"><span aria-hidden="true">◀</span></button>
          <button class="adv-round adv-turn" id="adv-right" type="button" aria-label="오른쪽으로 회전"><span aria-hidden="true">▶</span></button>
        </div>
        <div class="adv-buttons-right" aria-label="전진 후진 경적 버튼">
          <div class="adv-pad-col">
            <button class="adv-round adv-fwd" id="adv-forward" type="button" aria-label="앞으로 가기"><span aria-hidden="true">▲</span></button>
            <button class="adv-round adv-back" id="adv-backward" type="button" aria-label="뒤로 가기"><span aria-hidden="true">▼</span></button>
          </div>
          <button class="adv-horn" id="adv-horn" type="button" aria-label="빵빵 경적"><span aria-hidden="true">📯</span><b>빵빵!</b></button>
        </div>
      </div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const starCountEl = $('#adv-star-count');
  const starsEl = $('#adv-stars');
  const zoneEmojiEl = $('#adv-zone-emoji');
  const zoneNameEl = $('#adv-zone-name');
  const toastEl = $('#adv-toast');
  const popEl = $('#adv-pop');
  const hornPopEl = $('#adv-horn-pop');
  const greetEl = $('#adv-greet');
  const muteBtn = $('#adv-mute');
  const stageEl = $('#adv-stage');

  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); try { fn(); } catch (err) { console.warn('[adventure] 타이머 오류', err); } }, ms);
    timers.add(id);
    return id;
  };
  const clearTimers = () => { for (const id of timers) clearTimeout(id); timers.clear(); };

  let engine = null;
  let hudTimer = null;
  let winUpHandler = null;
  let winBlurHandler = null;
  let visHandler = null;

  const showToast = (text, ms = 2000) => {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    later(() => toastEl.classList.remove('show'), ms);
  };

  const showGreet = (text) => {
    greetEl.textContent = text;
    greetEl.classList.add('show');
  };
  const hideGreet = () => greetEl.classList.remove('show');

  // 저장: meta.adventure + 획득한 별만큼 meta.stars 합산
  const persist = async (adv, addStars) => {
    const meta = ctx.storage.getMeta();
    const patch = { adventure: adv };
    if (addStars) patch.stars = (Number(meta.stars) || 0) + addStars;
    await ctx.storage.updateMeta(patch);
  };

  const canvas = $('#adv-canvas');
  const minimapCanvas = $('#adv-minimap');

  try {
    engine = new AdventureEngine(canvas, {
      minimapCanvas,
      meta: meta0,
      muted,
      completedDinos,
      persist,
      onEvent: (type, data) => {
        if (!engine) return;
        if (type === 'star') {
          starCountEl.textContent = String(data.count);
          starsEl.classList.remove('pop');
          void starsEl.offsetWidth;
          starsEl.classList.add('pop');
          popEl.classList.remove('show');
          void popEl.offsetWidth;
          popEl.classList.add('show');
          later(() => popEl.classList.remove('show'), 950);
        } else if (type === 'horn') {
          hornPopEl.classList.remove('show');
          void hornPopEl.offsetWidth;
          hornPopEl.classList.add('show');
          later(() => hornPopEl.classList.remove('show'), 700);
        } else if (type === 'greet') {
          const emoji = (DINO_DEFS.find((d) => d.id === data.id) || {}).emoji || '🦕';
          showGreet(`👋 ${emoji} ${data.name}: 안녕!`);
          later(() => { if (greetEl.textContent.includes(data.name)) hideGreet(); }, 2300);
        } else if (type === 'greetEnd') {
          hideGreet();
        } else if (type === 'unstick') {
          showToast(data.message || '차가 끼어서 살짝 도와줬어요!', 2200);
        } else if (type === 'return') {
          showToast(data.message || '마지막 안전한 곳으로 돌아왔어요!', 1900);
        }
      },
    });
  } catch (err) {
    console.error('[adventure] 3D 화면을 열지 못했어요', err);
    toast('3D 모험 화면을 열지 못했어요. 홈으로 돌아가 다시 해 볼게요.', 2800);
    later(() => { if (!engine) ctx.navigate('#/home'); }, 400);
  }

  if (engine) {
    starCountEl.textContent = String(engine.getState().starsCollected);
    applyMuteUI();

    // ---- 누르고 있는 동안 움직이는 큰 버튼 4개 (v3.0.1: 완전한 멀티터치 — pointerId별로 따로 관리) ----
    // 예) 오른손 ▲(pointerId 1)을 누른 채 왼손 ◀(pointerId 2)을 눌렀다 떼도 ▲는 계속 눌린 상태 유지!
    const holdInputs = [];
    const bindHold = (el, which) => {
      const activeIds = new Set();
      const setOff = () => {
        el.classList.remove('pressed');
        if (engine) engine.setDrive(which, false);
      };
      const down = (e) => {
        if (e && e.cancelable) e.preventDefault();
        const id = (e && e.pointerId != null) ? e.pointerId : 0;
        activeIds.add(id);
        // 손가락이 버튼 위를 살짝 벗어나도 계속 운전되도록 포인터를 이 버튼에 붙잡아 둠(실패해도 무시)
        try { if (el.setPointerCapture && e && e.pointerId != null) el.setPointerCapture(e.pointerId); } catch (_) { /* 합성 이벤트·미지원 브라우저 */ }
        el.classList.add('pressed');
        if (engine) { engine.unlockAudio(); engine.setDrive(which, true); }
      };
      // 이 버튼이 잡고 있는 그 pointerId만 해제 · 마지막 손가락까지 떼어졌을 때만 정지
      const releaseId = (id) => {
        if (!activeIds.has(id)) return false;
        activeIds.delete(id);
        if (activeIds.size === 0) setOff();
        return true;
      };
      const releaseAll = () => { activeIds.clear(); setOff(); };
      const up = (e) => { releaseId((e && e.pointerId != null) ? e.pointerId : 0); };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      // pointerleave는 해제하지 않음 (setPointerCapture로 손가락이 버튼 가장자리를 살짝 벗어나도 계속 주행)
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      holdInputs.push({ el, which, releaseId, releaseAll });
    };
    bindHold($('#adv-left'), 'left');
    bindHold($('#adv-right'), 'right');
    bindHold($('#adv-forward'), 'forward');
    bindHold($('#adv-backward'), 'backward');

    // 창 전체 pointerup은 "그 pointerId만" 해당 버튼 하나를 떼어 준다. 절대 전체 clearInput() 금지!
    winUpHandler = (e) => {
      const id = (e && e.pointerId != null) ? e.pointerId : 0;
      for (const h of holdInputs) h.releaseId(id);
    };
    const releaseAllInputs = () => {
      for (const h of holdInputs) h.releaseAll();
      if (engine) engine.clearInput();
    };
    winBlurHandler = () => releaseAllInputs();
    visHandler = () => { if (document.hidden) releaseAllInputs(); };
    window.addEventListener('pointerup', winUpHandler);
    window.addEventListener('pointercancel', winUpHandler);
    window.addEventListener('blur', winBlurHandler);
    document.addEventListener('visibilitychange', visHandler);

    // ---- 경적 ----
    const hornBtn = $('#adv-horn');
    hornBtn.addEventListener('pointerdown', () => { if (engine) engine.unlockAudio(); });
    hornBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (engine) { engine.unlockAudio(); engine.horn(); }
    });

    // ---- 복귀 ----
    $('#adv-return').addEventListener('click', () => {
      playTick();
      if (engine) { engine.unlockAudio(); engine.returnToSafe(); }
    });

    // ---- 홈으로 ----
    $('#adv-home').addEventListener('click', () => {
      playTick();
      disposeEngine();
      ctx.navigate('#/home');
    });

    // ---- 음소거 ----
    function applyMuteUI() {
      if (!muteBtn) return;
      muteBtn.textContent = engine && engine.muted ? '🔇' : '🔊';
      muteBtn.classList.toggle('off', !!(engine && engine.muted));
      muteBtn.setAttribute('aria-pressed', String(!!(engine && engine.muted)));
    }
    muteBtn.addEventListener('click', () => {
      if (!engine) return;
      const m = engine.setMuted(!engine.muted);
      applyMuteUI();
      showToast(m ? '소리를 껐어요 🔇' : '소리를 켰어요 🔊', 1200);
    });

    // ---- HUD 갱신 (구역명 · 별) ----
    hudTimer = setInterval(() => {
      if (!engine || engine.disposed) return;
      const st = engine.getState();
      if (starCountEl.textContent !== String(st.starsCollected)) starCountEl.textContent = String(st.starsCollected);
      const z = zoneFor(st.x, st.z);
      if (zoneNameEl.textContent !== z.name) {
        zoneEmojiEl.textContent = z.emoji;
        zoneNameEl.textContent = z.name;
      }
    }, 140);
    stageEl.classList.add('running');
    // 첫 구역 표시
    {
      const s0 = engine.getState();
      const z0 = zoneFor(s0.x, s0.z);
      zoneEmojiEl.textContent = z0.emoji;
      zoneNameEl.textContent = z0.name;
    }
  }

  function disposeEngine() {
    if (hudTimer) { clearInterval(hudTimer); hudTimer = null; }
    clearTimers();
    if (winUpHandler) {
      window.removeEventListener('pointerup', winUpHandler);
      window.removeEventListener('pointercancel', winUpHandler);
      winUpHandler = null;
    }
    if (winBlurHandler) { window.removeEventListener('blur', winBlurHandler); winBlurHandler = null; }
    if (visHandler) { document.removeEventListener('visibilitychange', visHandler); visHandler = null; }
    if (engine) {
      const old = engine;
      engine = null;
      try { old.dispose(); } catch (err) { console.warn('[adventure] 엔진 정리 오류', err); }
    }
  }

  return {
    get adventure() { return engine; },
    get engine() { return engine; },
    destroy() {
      disposeEngine();
      try { ctx.audio.stop(); } catch (_) { /* noop */ }
    },
  };
}
