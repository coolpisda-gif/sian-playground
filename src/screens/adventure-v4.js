// GAME 02 v4 — 2.5D 전면 리뉴얼 테스트 화면 (#/adventure-v4-25d)
// 기존 GAME 01/02(v3)/03 은 건드리지 않고, 이 화면 + src/games/adventure-v4/ 만 추가됩니다.
// HUD 스타일은 기존 css/app.css 의 adv-* 클래스를 그대로 재사용하고, 점프 버튼 스타일만 여기서 주입합니다.
import { playTick } from '../core/audio.js';
import { AdventureV4Engine } from '../games/adventure-v4/engine.js';
import { STAR_TOTAL, zoneFor, DINO_DEFS } from '../games/adventure-v4/worldData.js';

const MUTE_KEY = 'sian:adventure-v4-muted';
const STYLE_ID = 'adv4-style';

const STYLE_TEXT = `
.adv4-jump {
  width: clamp(96px, 9.6vw, 132px); height: clamp(96px, 9.6vw, 132px);
  border-radius: 50%; border: 5px solid rgba(255, 255, 255, .9);
  background: radial-gradient(circle at 36% 30%, rgba(255, 176, 228, .95), rgba(198, 92, 222, .86));
  color: #fff; cursor: pointer; font-family: inherit; font-weight: 900;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0;
  font-size: clamp(15px, 1.4vw, 19px);
  text-shadow: 0 3px 6px rgba(0, 0, 0, .3);
  box-shadow: 0 6px 0 rgba(120, 40, 140, .35), 0 8px 22px rgba(0, 0, 0, .2);
  transition: transform .06s, filter .06s; touch-action: none; backdrop-filter: blur(3px);
}
.adv4-jump span { font-size: clamp(34px, 3.6vw, 48px); line-height: 1; }
.adv4-jump.pressed, .adv4-jump:active {
  transform: translateY(4px) scale(.95); filter: brightness(1.12);
  box-shadow: 0 2px 0 rgba(120, 40, 140, .35);
}
.adv-buttons-left .adv-turn { width: clamp(96px, 9.6vw, 132px); height: clamp(96px, 9.6vw, 132px); font-size: clamp(36px, 3.8vw, 54px); }
@media (max-width: 900px) {
  .adv-buttons-left { gap: 10px; left: 12px; }
  .adv-buttons-right { gap: 10px; right: 12px; }
}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = STYLE_TEXT;
  document.head.appendChild(st);
}

export async function mountAdventureV4(root, ctx) {
  ensureStyle();
  await ctx.storage.reloadMeta().catch(() => {});
  const meta0 = ctx.storage.getMeta();
  const adv0 = (meta0 && meta0.adventureV4) || {};
  const startStars = Array.isArray(adv0.collectedStars) ? adv0.collectedStars.length : 0;

  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { /* noop */ }

  root.innerHTML = `
    <div class="adv-play" id="adv4-play">
      <div class="adv-stage" id="adv4-stage">
        <canvas id="adv4-canvas" class="adv-canvas" aria-label="2.5D 공룡 자동차 모험"></canvas>

        <div class="adv-hud adv-top">
          <button class="adv-chip adv-home" id="adv4-home" type="button" aria-label="홈으로 돌아가기">🏠 홈으로</button>
          <button class="adv-chip adv-return" id="adv4-return" type="button" aria-label="마지막 안전한 곳으로 복귀">↺ 복귀</button>
          <div class="adv-zone" id="adv4-zone" aria-live="polite"><span id="adv4-zone-emoji">🏘️</span> <b id="adv4-zone-name">공룡 마을 광장</b></div>
          <div class="adv-top-right">
            <div class="adv-chip adv-stars" id="adv4-stars" aria-label="모은 별">⭐ <b id="adv4-star-count">${startStars}</b> / ${STAR_TOTAL}</div>
            <button class="adv-chip adv-btn" id="adv4-mute" type="button" aria-label="소리 켜기 또는 끄기">${muted ? '🔇' : '🔊'}</button>
            <div class="adv-minimap-wrap" aria-label="공룡섬 미니맵">
              <canvas id="adv4-minimap" class="adv-minimap" width="160" height="160"></canvas>
            </div>
          </div>
        </div>

        <div class="adv-greet" id="adv4-greet" aria-live="polite"></div>
        <div class="adv-pop" id="adv4-pop" aria-hidden="true">⭐ +1</div>
        <div class="adv-toast" id="adv4-toast" role="status"></div>
        <div class="adv-horn-pop" id="adv4-horn-pop" aria-hidden="true">빵빵! 📣</div>

        <div class="adv-buttons-left" aria-label="좌우 회전·점프 버튼">
          <button class="adv-round adv-turn" id="adv4-left" type="button" aria-label="왼쪽으로 회전"><span aria-hidden="true">◀</span></button>
          <button class="adv-round adv-turn" id="adv4-right" type="button" aria-label="오른쪽으로 회전"><span aria-hidden="true">▶</span></button>
          <button class="adv4-jump" id="adv4-jump" type="button" aria-label="점프"><span aria-hidden="true">🦘</span><b>점프!</b></button>
        </div>
        <div class="adv-buttons-right" aria-label="전진 후진 경적 버튼">
          <div class="adv-pad-col">
            <button class="adv-round adv-fwd" id="adv4-forward" type="button" aria-label="앞으로 가기"><span aria-hidden="true">▲</span></button>
            <button class="adv-round adv-back" id="adv4-backward" type="button" aria-label="뒤로 가기"><span aria-hidden="true">▼</span></button>
          </div>
          <button class="adv-horn" id="adv4-horn" type="button" aria-label="빵빵 경적"><span aria-hidden="true">📯</span><b>빵빵!</b></button>
        </div>
      </div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const starCountEl = $('#adv4-star-count');
  const starsEl = $('#adv4-stars');
  const zoneEmojiEl = $('#adv4-zone-emoji');
  const zoneNameEl = $('#adv4-zone-name');
  const toastEl = $('#adv4-toast');
  const popEl = $('#adv4-pop');
  const hornPopEl = $('#adv4-horn-pop');
  const greetEl = $('#adv4-greet');
  const muteBtn = $('#adv4-mute');
  const stageEl = $('#adv4-stage');
  const canvas = $('#adv4-canvas');
  const minimapCanvas = $('#adv4-minimap');

  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); try { fn(); } catch (err) { console.warn('[adventure-v4] 타이머 오류', err); } }, ms);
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
  const showGreet = (text) => { greetEl.textContent = text; greetEl.classList.add('show'); };
  const hideGreet = () => greetEl.classList.remove('show');

  // 저장: meta.adventureV4 (v3 meta.adventure 와 완전 별도) + 새 별만큼 meta.stars 합산
  const persist = async (adv, addStars) => {
    const meta = ctx.storage.getMeta();
    const patch = { adventureV4: adv };
    if (addStars) patch.stars = (Number(meta.stars) || 0) + addStars;
    await ctx.storage.updateMeta(patch).catch((err) => console.warn('[adventure-v4] 저장 실패', err && err.message));
  };

  try {
    engine = new AdventureV4Engine(canvas, {
      minimapCanvas,
      meta: meta0,
      muted,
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
          later(() => { if (greetEl.textContent.includes(data.name)) hideGreet(); }, 2400);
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
    console.error('[adventure-v4] 2.5D 화면을 열지 못했어요', err);
    showToast('2.5D 모험 화면을 열지 못했어요. 홈으로 돌아가 다시 열어 볼게요.', 2800);
    later(() => { if (!engine) ctx.navigate('#/home'); }, 500);
  }

  if (engine) {
    starCountEl.textContent = String(engine.getState().starsCollected);
    applyMuteUI();

    // ---- 누르고 있는 동안 움직이는 버튼 (pointerId별 Set + setPointerCapture 멀티터치) ----
    const holdInputs = [];
    const bindHold = (el, which) => {
      if (!el) return;
      const activeIds = new Set();
      const setOff = () => {
        el.classList.remove('pressed');
        if (engine) engine.setDrive(which, false);
      };
      const down = (e) => {
        if (e && e.cancelable) e.preventDefault();
        const id = (e && e.pointerId != null) ? e.pointerId : 0;
        activeIds.add(id);
        try { if (el.setPointerCapture && e && e.pointerId != null) el.setPointerCapture(e.pointerId); } catch (_) { /* 합성 이벤트 */ }
        el.classList.add('pressed');
        if (engine) { engine.unlockAudio(); engine.setDrive(which, true); }
      };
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
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      holdInputs.push({ el, which, releaseId, releaseAll });
    };
    bindHold($('#adv4-left'), 'left');
    bindHold($('#adv4-right'), 'right');
    bindHold($('#adv4-forward'), 'forward');
    bindHold($('#adv4-backward'), 'backward');

    // ---- 점프 버튼 (누르는 순간 바로 깡총! 멀티터치 pointerId 관리) ----
    const jumpBtn = $('#adv4-jump');
    const jumpIds = new Set();
    const jumpRelease = (id) => {
      if (!jumpIds.has(id)) return;
      jumpIds.delete(id);
      if (jumpIds.size === 0) jumpBtn.classList.remove('pressed');
    };
    jumpBtn.addEventListener('pointerdown', (e) => {
      if (e && e.cancelable) e.preventDefault();
      const id = (e && e.pointerId != null) ? e.pointerId : 0;
      jumpIds.add(id);
      try { if (jumpBtn.setPointerCapture && e && e.pointerId != null) jumpBtn.setPointerCapture(e.pointerId); } catch (_) { /* 합성 이벤트 */ }
      jumpBtn.classList.add('pressed');
      if (engine) { engine.unlockAudio(); engine.jump(); }
    });
    jumpBtn.addEventListener('pointerup', (e) => jumpRelease((e && e.pointerId != null) ? e.pointerId : 0));
    jumpBtn.addEventListener('pointercancel', (e) => jumpRelease((e && e.pointerId != null) ? e.pointerId : 0));
    jumpBtn.addEventListener('click', (e) => e.preventDefault());
    jumpBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    holdInputs.push({ el: jumpBtn, which: 'jump', releaseId: jumpRelease, releaseAll: () => { jumpIds.clear(); jumpBtn.classList.remove('pressed'); } });

    // 창 전체 pointerup: "그 pointerId만" 떼어 준다 (절대 전체 clearInput 금지!)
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
    const hornBtn = $('#adv4-horn');
    hornBtn.addEventListener('pointerdown', (e) => { if (engine) engine.unlockAudio(); });
    hornBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (engine) { engine.unlockAudio(); engine.horn(); }
    });

    // ---- 복귀 ----
    $('#adv4-return').addEventListener('click', () => {
      playTick();
      if (engine) { engine.unlockAudio(); engine.returnToSafe(); }
    });

    // ---- 홈으로 ----
    $('#adv4-home').addEventListener('click', () => {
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
      try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch (_) { /* noop */ }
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
      try { old.dispose(); } catch (err) { console.warn('[adventure-v4] 엔진 정리 오류', err); }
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
