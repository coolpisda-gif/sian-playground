// GAME 01. 공룡 색칠나라 — 색칠 화면 (가로 태블릿 최적화)
import { getDino, PALETTE, BRUSH_SIZES } from '../data.js';
import { ColoringEngine, SIZE } from '../games/coloring/engine.js';
import { play, stop, playPop, playChime, playTick } from '../core/audio.js';
import { escapeHtml, toast, hideToast, loadImage, downloadBlob, dataURLToBlob } from '../core/ui.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';

const FIRST_STARS = 3;
const AGAIN_STARS = 1;
// v5.2: 아이 화면 표시용 짧은 붓 크기 이름 (data.js 원본 name 은 그대로 · aria-label 에 유지)
const SIZE_LABEL = { thin: '가늘게', normal: '보통', thick: '굵게', xl: '왕굵게' };

function template(dino) {
  const swatches = PALETTE.map(
    (p) =>
      `<button class="swatch" type="button" data-color="${p.hex}" data-pid="${p.id}" style="background:${p.hex}" title="${p.name}" aria-label="${p.name} 색" aria-pressed="false"></button>`
  ).join('');

  const sizes = BRUSH_SIZES.map(
    (s) =>
      `<button class="size-btn" type="button" data-size="${s.width}" data-sid="${s.id}" title="${s.name}" aria-label="붓 크기 ${s.name}" aria-pressed="false" style="--d:${s.dot}">
         <span class="size-dot"></span><span class="size-label">${SIZE_LABEL[s.id] || s.name}</span>
       </button>`
  ).join('');

  return `
    <div class="screen paint-screen" data-dino="${dino.id}">
      <header class="topbar paint-top">
        <div class="pt-left">
          <button class="icon-btn pt-back" id="pt-back" type="button" aria-label="공룡 고르기로 돌아가기">← <span class="pt-label">고르기</span></button>
          <button class="pt-btn" id="btn-undo" type="button" disabled title="실행 취소"><span class="pt-ico" aria-hidden="true">↶</span><span class="pt-label">취소</span></button>
          <button class="pt-btn" id="btn-redo" type="button" disabled title="다시 하기"><span class="pt-ico" aria-hidden="true">↷</span><span class="pt-label">다시</span></button>
          <button class="pt-btn" id="btn-clear" type="button" title="전체 지우기"><span class="pt-ico" aria-hidden="true">🗑️</span><span class="pt-label">지우기</span></button>
        </div>
        <div class="pt-center">
          <span class="ko-name">${escapeHtml(dino.ko)}</span>
          <span class="en-name">${escapeHtml(dino.en)}</span>
          <span class="badge badge-${dino.badge.type}">${dino.badge.emoji} ${dino.badge.label}</span>
          <div class="voice-group">
            <button class="voice-btn" type="button" data-voice="name" title="이름 듣기">🔊 이름</button>
            <button class="voice-btn" type="button" data-voice="trait" title="어떤 공룡인지 듣기">🔊 특징</button>
          </div>
        </div>
        <div class="pt-right">
          <span class="save-chip" id="save-chip">💾 저장</span>
          <button class="pt-btn" id="btn-hint" type="button" aria-pressed="false" title="진짜 색깔 힌트"><span class="pt-ico" aria-hidden="true">🖼️</span><span class="pt-label">힌트</span></button>
          <button class="complete-btn" id="btn-complete" type="button"><span class="complete-star" aria-hidden="true">⭐</span> 완성!</button>
          ${parentButtonHTML()}
        </div>
      </header>

      <main class="paint-main">
        <aside class="rail rail-left" aria-label="색칠 도구">
          <div class="rail-tools" role="group" aria-label="그리기 도구">
            <button class="tool-btn" type="button" data-tool="solid" aria-pressed="true" title="일반 붓"><span class="tool-ico" aria-hidden="true">🖌️</span><span class="tool-name">붓</span></button>
            <button class="tool-btn" type="button" data-tool="sparkle" aria-pressed="false" title="반짝이 붓"><span class="tool-ico" aria-hidden="true">✨</span><span class="tool-name">반짝이</span></button>
            <button class="tool-btn" type="button" data-tool="rainbow" aria-pressed="false" title="무지개 붓"><span class="tool-ico" aria-hidden="true">🌈</span><span class="tool-name">무지개</span></button>
            <button class="tool-btn" type="button" data-tool="bucket" aria-pressed="false" title="톡톡 채우기"><span class="tool-ico" aria-hidden="true">🪣</span><span class="tool-name">채우기</span></button>
            <button class="tool-btn" type="button" data-tool="eraser" aria-pressed="false" title="지우개"><span class="tool-ico" aria-hidden="true">🧽</span><span class="tool-name">지우개</span></button>
          </div>
          <div class="rail-divider"></div>
          <div class="sizes" role="group" aria-label="붓 크기">${sizes}</div>
        </aside>

        <section class="canvas-wrap">
          <div class="canvas-card">
            <canvas id="paint-canvas" width="${SIZE}" height="${SIZE}" aria-label="${escapeHtml(dino.ko)} 색칠 그림판"></canvas>
          </div>
          <aside class="hint-card hidden" id="hint-card" aria-label="실제 공룡 색깔 힌트">
            <div class="hint-label">진짜 색깔!</div>
            <img src="${dino.colorImg}" alt="${escapeHtml(dino.ko)} 실제 색깔" draggable="false">
            <button class="hint-close" id="hint-close" type="button" aria-label="힌트 닫기">✕</button>
          </aside>
        </section>

        <aside class="rail rail-right" aria-label="12색 물감">
          <div class="palette" role="group" aria-label="12색 물감">${swatches}</div>
        </aside>
      </main>
    </div>`;
}

export async function mountPaint(root, ctx, dinoId) {
  const dino = getDino(dinoId);
  if (!dino) {
    ctx.navigate('#/select');
    return { destroy() {} };
  }
  let disposed = false;

  root.innerHTML = template(dino);
  bindParentButton(root, ctx);

  const $ = (sel) => root.querySelector(sel);
  const canvas = $('#paint-canvas');
  const saveChip = $('#save-chip');
  const hintCard = $('#hint-card');
  const undoBtn = $('#btn-undo');
  const redoBtn = $('#btn-redo');

  let engine = null;
  let record = null;

  // ---------- 자동 저장 ----------
  let saveTimer = null;
  let dirty = false;
  let saving = false;
  let lastSavedAt = 0;

  const doSave = async () => {
    if (!engine || saving) return;
    if (!dirty) return;
    saving = true;
    dirty = false;
    try {
      const stats = engine.paintStats(8);
      const has = stats.painted > 0;
      const patch = {
        paintPng: has ? engine.exportPaintDataURL() : null,
        hasProgress: has,
        colors: has ? engine.getRepresentativeColors() : [],
      };
      record = await ctx.storage.saveDino(dino.id, patch);
      lastSavedAt = Date.now();
      if (saveChip) saveChip.textContent = '💾 저장됨 ✓';
    } catch (err) {
      console.error('[paint] 자동 저장 실패', err);
      dirty = true;
      if (saveChip) saveChip.textContent = '💾 저장 다시 시도';
    } finally {
      saving = false;
    }
  };

  const scheduleSave = (delay = 700) => {
    dirty = true;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      doSave();
    }, delay);
  };

  const flushSave = () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (dirty) return doSave();
    return Promise.resolve();
  };

  // ---------- 도구 UI 상태 ----------
  const updateToolUI = () => {
    const t = engine.tool;
    root.querySelectorAll('.swatch').forEach((el) => {
      const on = el.dataset.color.toLowerCase() === String(t.color).toLowerCase();
      el.classList.toggle('active', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    root.querySelectorAll('[data-tool]').forEach((el) => {
      const on = el.dataset.tool === t.mode;
      el.classList.toggle('active', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    root.querySelectorAll('.size-btn').forEach((el) => {
      const on = Number(el.dataset.size) === Number(t.size);
      el.classList.toggle('active', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    undoBtn.disabled = !engine.canUndo();
    redoBtn.disabled = !engine.canRedo();
  };

  const handleChange = (evt) => {
    if (evt && evt.type === 'fill') playPop();
    if (evt && evt.type === 'fill-empty') toast('공룡 안쪽을 톡톡 눌러 볼까?');
    updateToolUI();
    if (evt && evt.type !== 'fill-empty') scheduleSave();
  };

  // ---------- 이미지/저장 데이터 불러오기 ----------
  let lineartImg;
  let maskImg;
  try {
    [lineartImg, maskImg, record] = await Promise.all([
      loadImage(dino.lineart),
      loadImage(dino.mask),
      ctx.storage.getDino(dino.id).catch(() => null),
    ]);
  } catch (err) {
    console.error('[paint] 그림을 불러오지 못했어요', err);
    if (!disposed) toast('불러오기 실패! 다시 열어 주세요.');
    return { destroy() {} };
  }
  if (disposed) return { destroy() {} };

  engine = new ColoringEngine({
    displayCanvas: canvas,
    lineartImg,
    maskImg,
    onChange: handleChange,
  });
  await engine.init(record && record.paintPng ? record.paintPng : null);
  if (disposed) return { destroy() {} };
  updateToolUI();

  // ---------- 포인터 그리기 ----------
  const onPointerDown = (e) => {
    if (ctx.bedtime && ctx.bedtime.active) return;
    if (engine.drawing) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const [x, y] = ColoringEngine.toCanvasPoint(canvas, e.clientX, e.clientY);
    const started = engine.pointerDown(x, y, e.pointerId);
    if (started) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    }
  };
  const onPointerMove = (e) => {
    if (!engine.drawing || engine.drawing.pointerId !== e.pointerId) return;
    e.preventDefault();
    const [x, y] = ColoringEngine.toCanvasPoint(canvas, e.clientX, e.clientY);
    engine.pointerMove(x, y, e.pointerId);
  };
  const onPointerUp = (e) => {
    if (!engine.drawing || engine.drawing.pointerId !== e.pointerId) return;
    const [x, y] = ColoringEngine.toCanvasPoint(canvas, e.clientX, e.clientY);
    engine.pointerMove(x, y, e.pointerId);
    engine.pointerUp(e.pointerId);
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* noop */ }
  };
  const onPointerCancel = (e) => {
    if (engine.drawing && engine.drawing.pointerId === e.pointerId) engine.pointerCancel(e.pointerId);
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 팔레트 / 도구 / 크기 ----------
  root.querySelectorAll('.swatch').forEach((el) => {
    el.addEventListener('click', () => {
      playTick();
      // 색을 고르면: 지우개 상태였다면 일반 붓으로 바뀌고, 톡톡 채우기 상태라면 그 색으로 채우도록 유지해요
      const mode = engine.tool.mode;
      const nextMode = mode === 'eraser' ? 'solid' : mode;
      engine.setTool({ color: el.dataset.color, mode: nextMode });
      updateToolUI();
    });
  });
  root.querySelectorAll('[data-tool]').forEach((el) => {
    el.addEventListener('click', () => {
      playTick();
      const tool = el.dataset.tool;
      if (tool === 'bucket' || tool === 'eraser') engine.setTool({ mode: tool });
      else engine.setTool({ mode: tool });
      updateToolUI();
    });
  });
  root.querySelectorAll('.size-btn').forEach((el) => {
    el.addEventListener('click', () => {
      playTick();
      engine.setSize(Number(el.dataset.size));
      updateToolUI();
    });
  });

  // ---------- 실행 취소 / 전체 지우기 ----------
  undoBtn.addEventListener('click', () => {
    if (!engine.undo()) {
      toast('되돌릴 것이 없어요');
      return;
    }
    playTick();
    updateToolUI();
  });

  redoBtn.addEventListener('click', () => {
    if (!engine.redo()) {
      toast('다시 할 것이 없어요');
      return;
    }
    playTick();
    updateToolUI();
  });

  $('#btn-clear').addEventListener('click', () => {
    if (!engine.clearAll()) {
      toast('지울 그림이 없어요');
      return;
    }
    playPop();
    updateToolUI();
  });

  // ---------- 힌트 썸네일 ----------
  const hintBtn = $('#btn-hint');
  const setHint = (show) => {
    hintCard.classList.toggle('hidden', !show);
    hintBtn.classList.toggle('active', show);
    hintBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
  };
  hintBtn.addEventListener('click', () => {
    playTick();
    setHint(hintCard.classList.contains('hidden'));
  });
  $('#hint-close').addEventListener('click', () => setHint(false));

  // ---------- 음성 버튼 ----------
  root.querySelectorAll('.voice-btn').forEach((el) => {
    el.addEventListener('click', () => {
      const which = el.dataset.voice;
      if (which === 'name') {
        play(dino.voiceName);
        toast(dino.ko + '!', 1600);
      } else {
        play(dino.voiceTrait);
        toast(dino.line, 5200);
      }
    });
  });

  // ---------- 뒤로 가기 ----------
  $('#pt-back').addEventListener('click', () => {
    flushSave();
    stop();
    playTick();
    ctx.navigate('#/select');
  });

  // ---------- 완성! ----------
  const showCelebrate = ({ completedPng, award, totalStars, first }) => {
    const overlayRoot = document.getElementById('overlay-root');
    const wrap = document.createElement('div');
    wrap.className = 'overlay celebrate-overlay';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    const colors = ['#FF3B30', '#FF9500', '#FFD60A', '#34C759', '#38C6FF', '#AF52DE', '#FF6BC1'];
    let confetti = '';
    for (let i = 0; i < 40; i++) {
      const left = Math.random() * 100;
      const delay = Math.random() * 1.6;
      const dur = 2.4 + Math.random() * 1.8;
      const col = colors[i % colors.length];
      const size = 8 + Math.round(Math.random() * 9);
      confetti += `<i style="left:${left.toFixed(1)}%;background:${col};width:${size}px;height:${size * (0.5 + Math.random())}px;animation-delay:${delay.toFixed(2)}s;animation-duration:${dur.toFixed(2)}s"></i>`;
    }
    wrap.innerHTML = `
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <div class="celebrate-art-wrap">
          <span class="celebrate-spark cs1" aria-hidden="true">✨</span>
          <span class="celebrate-spark cs2" aria-hidden="true">🌟</span>
          <span class="celebrate-spark cs3" aria-hidden="true">✨</span>
          <span class="celebrate-spark cs4" aria-hidden="true">💫</span>
          <img class="celebrate-art" src="${completedPng}" alt="완성한 ${escapeHtml(dino.ko)} 그림" draggable="false">
        </div>
        <h2 class="celebrate-title">정말 멋지게 해냈어! 🎉</h2>
        <p class="celebrate-sub">${escapeHtml(dino.ko)} 완성!</p>
        <p class="celebrate-stars">
          <span class="star-pop">⭐</span> ${first ? `첫 완성 보상 별 ${award}개` : `또 완성해서 별 ${award}개`} · 모은 별 <b>${totalStars}개</b>
        </p>
        <div class="celebrate-actions">
          <button class="btn-primary" id="cel-download" type="button">⬇️ 저장</button>
          <button class="btn-secondary" id="cel-gallery" type="button">📖 도감</button>
          <button class="btn-secondary" id="cel-close" type="button">🎨 계속</button>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    play('celebrate');
    // v8.0: 완성하면 공룡이 짧게 춤추고(celebrate-art 바운스) 이름을 들려준다
    const nameTimer = setTimeout(() => { try { play(dino.voiceName); } catch (_) { /* noop */ } }, 1100);

    const close = () => {
      clearTimeout(nameTimer);
      stop();
      wrap.remove();
      updateToolUI();
    };
    wrap.querySelector('#cel-download').addEventListener('click', () => {
      try {
        downloadBlob(dataURLToBlob(completedPng), `시안이의_${dino.ko}.png`);
        toast('저장! ⬇️', 1800);
      } catch (err) {
        console.error(err);
        toast('저장 실패!');
      }
    });
    wrap.querySelector('#cel-gallery').addEventListener('click', () => {
      close();
      ctx.navigate('#/gallery');
    });
    wrap.querySelector('#cel-close').addEventListener('click', close);
  };

  let completing = false;
  $('#btn-complete').addEventListener('click', async () => {
    if (completing) return;
    if (engine.drawing) return;
    const stats = engine.paintStats(4);
    if (stats.painted === 0) {
      toast('먼저 색칠! 🎨', 2000);
      return;
    }
    completing = true;
    try {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const prev = (await ctx.storage.getDino(dino.id).catch(() => null)) || record || {};
      const first = !(prev.completed && prev.completedPng);
      const award = first ? FIRST_STARS : AGAIN_STARS;
      const completedPng = engine.exportCompletedDataURL();
      const paintPng = engine.exportPaintDataURL();
      const colors = engine.getRepresentativeColors();
      const now = Date.now();
      record = await ctx.storage.saveDino(dino.id, {
        paintPng,
        completedPng,
        colors,
        hasProgress: true,
        completed: true,
        completedAt: now,
        firstCompletedAt: prev.firstCompletedAt || now,
        starsEarned: (Number(prev.starsEarned) || 0) + award,
      });
      dirty = false;
      const meta = await ctx.storage.updateMeta({ stars: (Number(ctx.storage.getMeta().stars) || 0) + award });
      if (saveChip) saveChip.textContent = '💾 저장됨 ✓';
      playChime();
      showCelebrate({ completedPng, award, totalStars: meta.stars, first });
    } catch (err) {
      console.error('[paint] 완성 저장 실패', err);
      toast('저장 실패! 다시!');
    } finally {
      completing = false;
    }
  });

  // ---------- 화면을 떠날 때 저장 ----------
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flushSave();
  };
  const onPageHide = () => flushSave();
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);

  return {
    destroy() {
      disposed = true;
      flushSave();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      stop();
      hideToast(); // v5.1.1: 색칠 화면의 말풍선이 다른 화면으로 이동한 뒤에도 남지 않게 정리
    },
    engine,
  };
}
