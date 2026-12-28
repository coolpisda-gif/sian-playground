// GAME 03 꼬마 자동차 레이서 — 화면 (고르기 → 3D 주행 → 완주 축하)
import { escapeHtml, toast } from '../core/ui.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';
import { playTick } from '../core/audio.js';
import { CARS, COURSES, getCar, getCourse } from '../games/racer/data.js';
import { RacerEngine } from '../games/racer/engine.js';
import { STAR_COUNT } from '../games/racer/track.js';

const MUTE_KEY = 'sian:racer-muted';

export async function mountRacer(root, ctx) {
  await ctx.storage.reloadMeta().catch(() => {});
  const meta0 = ctx.storage.getMeta();
  const savedRacer = (meta0 && meta0.racer) || {};

  let selectedCar = CARS.some((c) => c.id === savedRacer.lastCar) ? savedRacer.lastCar : 'sport';
  let selectedCourse = COURSES.some((c) => c.id === savedRacer.lastCourse) ? savedRacer.lastCourse : 'park';
  let phase = 'select';
  let engine = null;
  let hudTimer = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { /* noop */ }
  const timers = new Set();
  let winUpHandler = null;
  let finishShown = false;
  let busyStarting = false;

  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); try { fn(); } catch (err) { console.warn('[racer] 타이머 오류', err); } }, ms);
    timers.add(id);
    return id;
  };
  const clearTimers = () => { for (const id of timers) clearTimeout(id); timers.clear(); };

  // ===================== 고르기 화면 =====================
  function carCardsHTML() {
    return CARS.map((c) => `
      <button class="racer-card car-card${c.id === selectedCar ? ' selected' : ''}" data-car="${c.id}" type="button" aria-pressed="${c.id === selectedCar}">
        <span class="rc-art">
          <img src="${c.img}" alt="${escapeHtml(c.ko)}" draggable="false" decoding="async">
          <span class="rc-badge" aria-hidden="true">${c.emoji}</span>
        </span>
        <span class="rc-name">${escapeHtml(c.ko)}</span>
        <span class="rc-desc">${escapeHtml(c.desc)}</span>
      </button>`).join('');
  }

  function courseCardsHTML() {
    return COURSES.map((c) => `
      <button class="racer-card course-card${c.id === selectedCourse ? ' selected' : ''}" data-course="${c.id}" type="button" aria-pressed="${c.id === selectedCourse}">
        <span class="rc-art">
          <img src="${c.img}" alt="${escapeHtml(c.ko)}" draggable="false" decoding="async">
          <span class="rc-badge" aria-hidden="true">${c.emoji}</span>
        </span>
        <span class="rc-name">${escapeHtml(c.ko)}</span>
        <span class="rc-desc">${escapeHtml(c.desc)}</span>
      </button>`).join('');
  }

  function updatePicked() {
    const picked = root.querySelector('#racer-picked');
    if (picked) picked.innerHTML = `<b>${getCar(selectedCar).emoji} ${escapeHtml(getCar(selectedCar).ko)}</b><span>·</span><b>${getCourse(selectedCourse).emoji} ${escapeHtml(getCourse(selectedCourse).ko)}</b>`;
  }

  function renderSelect() {
    disposeEngine();
    phase = 'select';
    finishShown = false;
    busyStarting = false;
    const meta = ctx.storage.getMeta();
    root.innerHTML = `
      <div class="screen racer-screen racer-select-screen">
        <header class="topbar racer-top">
          <button class="icon-btn" id="racer-back" type="button">← 홈으로</button>
          <h1 class="screen-title racer-title"><span aria-hidden="true">🏎️</span> 꼬마 자동차 레이서</h1>
          <div class="topbar-right">
            <div class="pill static-pill" aria-label="모은 별"><span class="pill-star" aria-hidden="true">⭐</span><b id="racer-total-stars">${meta.stars}</b></div>
            ${parentButtonHTML()}
          </div>
        </header>
        <main class="racer-select" aria-label="자동차와 코스 고르기">
          <section class="racer-sec">
            <h2 class="racer-sec-title"><span class="step-no">1</span> 자동차를 골라요</h2>
            <div class="racer-grid" id="racer-car-grid">${carCardsHTML()}</div>
          </section>
          <section class="racer-sec">
            <h2 class="racer-sec-title"><span class="step-no">2</span> 코스를 골라요</h2>
            <div class="racer-grid" id="racer-course-grid">${courseCardsHTML()}</div>
          </section>
        </main>
        <footer class="racer-foot">
          <div class="racer-picked" id="racer-picked"></div>
          <button class="racer-go" id="racer-go" type="button"><span aria-hidden="true">🏁</span> 출발!</button>
        </footer>
      </div>`;
    bindParentButton(root, ctx);
    updatePicked();

    root.querySelector('#racer-back').addEventListener('click', () => {
      playTick();
      ctx.navigate('#/home');
    });

    root.querySelectorAll('.racer-card[data-car]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedCar = el.dataset.car;
        playTick();
        root.querySelectorAll('.racer-card[data-car]').forEach((b) => {
          const on = b.dataset.car === selectedCar;
          b.classList.toggle('selected', on);
          b.setAttribute('aria-pressed', String(on));
        });
        updatePicked();
      });
    });
    root.querySelectorAll('.racer-card[data-course]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedCourse = el.dataset.course;
        playTick();
        root.querySelectorAll('.racer-card[data-course]').forEach((b) => {
          const on = b.dataset.course === selectedCourse;
          b.classList.toggle('selected', on);
          b.setAttribute('aria-pressed', String(on));
        });
        updatePicked();
      });
    });

    const go = root.querySelector('#racer-go');
    go.addEventListener('click', () => {
      if (busyStarting) return;
      busyStarting = true;
      playTick();
      startPlay();
    });
  }

  // ===================== 주행 화면 =====================
  function disposeEngine() {
    if (hudTimer) { clearInterval(hudTimer); hudTimer = null; }
    clearTimers();
    if (winUpHandler) {
      window.removeEventListener('pointerup', winUpHandler);
      window.removeEventListener('pointercancel', winUpHandler);
      winUpHandler = null;
    }
    if (engine) {
      const old = engine;
      engine = null;
      try { old.dispose(); } catch (err) { console.warn('[racer] 엔진 정리 오류', err); }
    }
  }

  function startPlay() {
    disposeEngine();
    phase = 'play';
    finishShown = false;
    busyStarting = false;
    const car = getCar(selectedCar);
    const course = getCourse(selectedCourse);

    root.innerHTML = `
      <div class="racer-play" id="racer-play">
        <div class="racer-stage" id="racer-stage">
          <canvas id="racer-canvas" class="racer-canvas" aria-label="3D 자동차 놀이"></canvas>
          <div class="rh-top">
            <button class="rh-chip rh-quit" id="racer-quit" type="button">← 그만하기</button>
            <div class="rh-progress" id="rh-progress" role="progressbar" aria-label="주행 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
              <div class="rh-progress-fill" id="rh-progress-fill"></div>
              <div class="rh-progress-car" id="rh-progress-car" aria-hidden="true">${car.emoji}</div>
            </div>
            <div class="rh-right">
              <div class="rh-chip rh-stars" id="rh-stars" aria-label="모은 별">⭐ <b id="rh-star-count">0</b>/${STAR_COUNT}</div>
              <button class="rh-chip rh-btn" id="rh-mute" type="button" aria-label="소리 켜기 또는 끄기">${muted ? '🔇' : '🔊'}</button>
              <button class="rh-chip rh-btn" id="rh-control" type="button" aria-label="조작 방식 바꾸기">👆 터치</button>
            </div>
          </div>
          <div class="rh-course-tag" id="rh-course-tag">${course.emoji} ${escapeHtml(course.ko)} · ${car.emoji} ${escapeHtml(car.ko)}</div>
          <div class="rh-ready" id="rh-ready" aria-live="polite"><span>출발! 🏁</span></div>
          <div class="rh-toast" id="rh-toast" role="status"></div>
          <div class="rh-boost" id="rh-boost" aria-hidden="true">슝~! 💨</div>
          <div class="rh-jump" id="rh-jump" aria-hidden="true">점프! 🦘</div>
          <div class="rh-buttons" id="rh-buttons">
            <button class="rh-dir rh-left" id="racer-left" type="button" aria-label="왼쪽으로 가기"><span aria-hidden="true">◀</span></button>
            <button class="rh-horn" id="racer-horn" type="button" aria-label="빵빵 경적"><span aria-hidden="true">📯</span><b>빵빵!</b></button>
            <button class="rh-dir rh-right" id="racer-right" type="button" aria-label="오른쪽으로 가기"><span aria-hidden="true">▶</span></button>
          </div>
          <div class="rh-tilt-hint" id="rh-tilt-hint">📱 태블릿을 기울여서 운전해요!</div>
          <div class="rh-finish" id="rh-finish" aria-live="polite">
            <div class="rh-confetti" id="rh-confetti" aria-hidden="true"></div>
            <div class="rh-finish-card">
              <div class="rh-finish-medal" aria-hidden="true">🏆</div>
              <h2 class="rh-finish-title">🏁 완주! 최고야!</h2>
              <p class="rh-finish-stars" id="rh-finish-stars"></p>
              <p class="rh-finish-total" id="rh-finish-total"></p>
              <div class="rh-finish-actions">
                <button class="rf-btn rf-again" id="finish-again" type="button">🔁 한 번 더</button>
                <button class="rf-btn rf-change" id="finish-change" type="button">🚗 차·코스 바꾸기</button>
                <button class="rf-btn rf-home" id="finish-home" type="button">🏠 홈으로</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = root.querySelector('#racer-canvas');
    const stage = root.querySelector('#racer-stage');
    const readyEl = root.querySelector('#rh-ready');
    const starCountEl = root.querySelector('#rh-star-count');
    const starsEl = root.querySelector('#rh-stars');
    const fillEl = root.querySelector('#rh-progress-fill');
    const carMarker = root.querySelector('#rh-progress-car');
    const progressEl = root.querySelector('#rh-progress');
    const boostEl = root.querySelector('#rh-boost');
    const jumpEl = root.querySelector('#rh-jump');
    const rhToastEl = root.querySelector('#rh-toast');
    const muteBtn = root.querySelector('#rh-mute');
    const controlBtn = root.querySelector('#rh-control');
    const buttonsEl = root.querySelector('#rh-buttons');
    const tiltHintEl = root.querySelector('#rh-tilt-hint');

    const showRhToast = (text, ms = 2000) => {
      if (!rhToastEl) return;
      rhToastEl.textContent = text;
      rhToastEl.classList.add('show');
      later(() => rhToastEl && rhToastEl.classList.remove('show'), ms);
    };

    // 엔진 생성 (Three.js WebGL)
    try {
      engine = new RacerEngine(canvas, {
        carId: selectedCar,
        courseId: selectedCourse,
        onEvent: (type, data) => {
          if (!engine) return;
          if (type === 'start') {
            readyEl.classList.add('hide');
            stage.classList.add('running');
          } else if (type === 'star') {
            starCountEl.textContent = String(data.count);
            starsEl.classList.remove('pop');
            void starsEl.offsetWidth;
            starsEl.classList.add('pop');
          } else if (type === 'boost') {
            stage.classList.remove('boost');
            void stage.offsetWidth;
            stage.classList.add('boost');
            boostEl.classList.remove('show');
            void boostEl.offsetWidth;
            boostEl.classList.add('show');
            later(() => stage.classList.remove('boost'), 1500);
            later(() => boostEl.classList.remove('show'), 1100);
          } else if (type === 'jump') {
            jumpEl.classList.remove('show');
            void jumpEl.offsetWidth;
            jumpEl.classList.add('show');
            later(() => jumpEl.classList.remove('show'), 900);
          } else if (type === 'bump') {
            stage.classList.remove('bump');
            void stage.offsetWidth;
            stage.classList.add('bump');
            later(() => stage.classList.remove('bump'), 420);
          } else if (type === 'finish') {
            later(() => showFinish(data.stars), 700);
          }
        },
      });
      if (muted) engine.setMuted(true);
    } catch (err) {
      console.error('[racer] 3D 화면을 열지 못했어요', err);
      toast('3D 자동차 화면을 열지 못했어요. 홈으로 돌아가 다시 해 볼게요.', 2600);
      later(() => { if (phase === 'play') { disposeEngine(); renderSelect(); } }, 300);
      return;
    }

    // ---- HUD 갱신 (진행률 바 · 별) ----
    hudTimer = setInterval(() => {
      if (!engine || engine.disposed) return;
      const st = engine.getState();
      const pct = Math.max(0, Math.min(100, st.progress * 100));
      fillEl.style.width = pct.toFixed(1) + '%';
      carMarker.style.left = pct.toFixed(1) + '%';
      progressEl.setAttribute('aria-valuenow', String(Math.round(pct)));
      if (starCountEl.textContent !== String(st.stars)) starCountEl.textContent = String(st.stars);
    }, 80);

    // ---- 좌/우 버튼 ----
    const bindHold = (el, side) => {
      const down = (e) => {
        if (e && e.cancelable) e.preventDefault();
        el.classList.add('pressed');
        if (engine) engine.setTouch(side, true);
      };
      const up = () => {
        el.classList.remove('pressed');
        if (engine) engine.setTouch(side, false);
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      return up;
    };
    const upL = bindHold(root.querySelector('#racer-left'), 'left');
    const upR = bindHold(root.querySelector('#racer-right'), 'right');
    winUpHandler = () => { upL(); upR(); if (engine) engine.clearTouch(); };
    window.addEventListener('pointerup', winUpHandler);
    window.addEventListener('pointercancel', winUpHandler);

    // ---- 경적 ----
    root.querySelector('#racer-horn').addEventListener('click', (e) => {
      e.preventDefault();
      if (engine) engine.horn();
    });

    // ---- 음소거 ----
    const applyMuteUI = () => {
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.classList.toggle('off', muted);
      muteBtn.setAttribute('aria-pressed', String(muted));
    };
    applyMuteUI();
    muteBtn.addEventListener('click', () => {
      if (!engine) return;
      muted = engine.setMuted(!muted);
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) { /* noop */ }
      applyMuteUI();
      showRhToast(muted ? '소리를 껐어요 🔇' : '소리를 켰어요 🔊', 1200);
    });

    // ---- 조작 방식 전환 (터치 ↔ 기울이기) ----
    let tiltCheckTimer = null;
    const applyControlUI = () => {
      const mode = engine ? engine.controlMode : 'touch';
      if (mode === 'tilt') {
        controlBtn.textContent = '📱 기울이기';
        controlBtn.classList.add('tilt');
        buttonsEl.classList.add('hide-dir');
        tiltHintEl.classList.add('show');
      } else {
        controlBtn.textContent = '👆 터치';
        controlBtn.classList.remove('tilt');
        buttonsEl.classList.remove('hide-dir');
        tiltHintEl.classList.remove('show');
      }
    };
    controlBtn.addEventListener('click', async () => {
      if (!engine || controlBtn.disabled) return;
      const next = engine.controlMode === 'touch' ? 'tilt' : 'touch';
      if (next === 'touch') {
        await engine.setControlMode('touch');
        applyControlUI();
        showRhToast('터치 버튼으로 운전해요 👆', 1400);
        return;
      }
      controlBtn.disabled = true;
      let res;
      try { res = await engine.setControlMode('tilt'); } catch (_) { res = { ok: false, reason: 'error' }; }
      controlBtn.disabled = false;
      if (!engine) return;
      if (!res.ok) {
        const msg = res.reason === 'denied'
          ? '기울이기를 쓰려면 동작 센서를 허락해 주세요. 터치 버튼으로 놀아요!'
          : '이 기기에서는 기울이기를 쓸 수 없어요. 터치 버튼으로 놀아요!';
        showRhToast(msg, 2400);
        applyControlUI();
        return;
      }
      applyControlUI();
      showRhToast('태블릿을 양손으로 들고 기울여서 운전해요! 📱', 2000);
      // 이 기기에서 센서 이벤트가 전혀 오지 않으면 친절히 터치로 되돌림
      if (tiltCheckTimer) { clearTimeout(tiltCheckTimer); timers.delete(tiltCheckTimer); }
      tiltCheckTimer = later(async () => {
        tiltCheckTimer = null;
        if (!engine || engine.controlMode !== 'tilt') return;
        if (engine._tiltEvents === 0) {
          try { await engine.setControlMode('touch'); } catch (_) { /* noop */ }
          if (!engine) return;
          applyControlUI();
          showRhToast('이 기기에서는 기울이기를 쓸 수 없어요. 터치 버튼으로 놀아요!', 2600);
        }
      }, 1800);
    });

    // ---- 그만하기 ----
    root.querySelector('#racer-quit').addEventListener('click', () => {
      playTick();
      disposeEngine();
      ctx.navigate('#/home');
    });

    // ---- 완주 화면 버튼 ----
    root.querySelector('#finish-again').addEventListener('click', () => {
      playTick();
      startPlay();
    });
    root.querySelector('#finish-change').addEventListener('click', () => {
      playTick();
      renderSelect();
    });
    root.querySelector('#finish-home').addEventListener('click', () => {
      playTick();
      disposeEngine();
      ctx.navigate('#/home');
    });
  }

  // ===================== 완주 축하 =====================
  async function showFinish(earned) {
    if (finishShown || phase !== 'play' || !engine) return;
    finishShown = true;
    const stage = root.querySelector('#racer-stage');
    const finishEl = root.querySelector('#rh-finish');
    if (!stage || !finishEl) return;
    stage.classList.add('finished');

    // 별 저장: 통합 저장소(별 총합 + 레이서 기록)
    const meta = ctx.storage.getMeta();
    const racer = Object.assign({ plays: 0, best: {}, lastCar: null, lastCourse: null }, meta.racer || {});
    racer.best = Object.assign({}, racer.best || {});
    const prevBest = Number(racer.best[selectedCourse]) || 0;
    racer.plays = (Number(racer.plays) || 0) + 1;
    racer.best[selectedCourse] = Math.max(prevBest, earned);
    racer.lastCar = selectedCar;
    racer.lastCourse = selectedCourse;
    const beforeStars = Number(meta.stars) || 0;
    let total = beforeStars + earned;
    try {
      const next = await ctx.storage.updateMeta({ stars: total, racer });
      total = next.stars;
    } catch (err) {
      console.warn('[racer] 별을 저장하지 못했어요', err);
    }

    const starsText = root.querySelector('#rh-finish-stars');
    const totalText = root.querySelector('#rh-finish-total');
    if (starsText) {
      if (earned > 0) starsText.textContent = `황금 별 ${earned}개를 모았어요!${earned > prevBest && prevBest > 0 ? ' 신기록! 🌟' : ' 🎉'}`;
      else starsText.textContent = '끝까지 달렸어요! 최고예요! 🎉';
    }
    if (totalText) totalText.textContent = `지금까지 모은 별: ⭐ ${total}개`;

    // 색종이 조각
    const conf = root.querySelector('#rh-confetti');
    if (conf) {
      const colors = ['#ff6b6b', '#ffd23f', '#6bd4ff', '#8ee06b', '#d39bff', '#ff9bc8', '#ffa63d', '#ffffff'];
      const pieces = [];
      for (let i = 0; i < 44; i++) {
        const x = Math.round(Math.random() * 100);
        const delay = (Math.random() * 0.9).toFixed(2);
        const dur = (1.6 + Math.random() * 1.4).toFixed(2);
        const c = colors[i % colors.length];
        const rot = Math.round(Math.random() * 360);
        const size = 10 + Math.round(Math.random() * 12);
        const round = i % 3 === 0 ? '50%' : '4px';
        pieces.push(`<span class="confetti-piece" style="left:${x}%;background:${c};width:${size}px;height:${size * (round === '50%' ? 1 : 0.55)}px;border-radius:${round};animation-delay:${delay}s;animation-duration:${dur}s;--rot:${rot}deg"></span>`);
      }
      conf.innerHTML = pieces.join('');
    }

    finishEl.classList.add('show');
    // 축하 음성 (기존 내장 celebrate.mp3 — "시안아, 정말 멋지게 해냈어!")
    try { ctx.audio.play('celebrate'); } catch (_) { /* noop */ }
  }

  // ===================== 시작 =====================
  renderSelect();

  return {
    get racer() { return engine; },
    get phase() { return phase; },
    destroy() {
      disposeEngine();
      try { ctx.audio.stop(); } catch (_) { /* noop */ }
    },
  };
}
