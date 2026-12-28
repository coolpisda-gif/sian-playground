// 내 공룡 도감: 완성한 공룡 그림 갤러리 + 크게 보기 / PNG 저장 / 다시 색칠하기
import { DINOS, getDino } from '../data.js';
import { escapeHtml, toast, downloadBlob, dataURLToBlob, formatDate } from '../core/ui.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';
import { playTick, play } from '../core/audio.js';

export async function mountGallery(root, ctx) {
  await ctx.storage.reloadMeta().catch(() => {});
  const meta = ctx.storage.getMeta();
  const records = await ctx.storage.getAllDinos();

  const cards = DINOS.map((d) => {
    const rec = records[d.id] || {};
    const done = !!(rec.completed && rec.completedPng);
    const doing = !done && !!rec.paintPng;
    const stars = rec.starsEarned || 0;
    if (done) {
      return `
        <button class="gallery-card is-done" type="button" data-id="${d.id}">
          <div class="gallery-art-wrap"><img class="gallery-art" src="${rec.completedPng}" alt="${escapeHtml(d.ko)} 완성 그림" draggable="false"></div>
          <h3 class="gallery-name">${escapeHtml(d.ko)}</h3>
          <div class="gallery-sub">⭐ ${stars} · ${formatDate(rec.completedAt)} 완성</div>
        </button>`;
    }
    return `
      <button class="gallery-card ${doing ? 'is-doing' : ''}" type="button" data-id="${d.id}">
        <div class="gallery-art-wrap ghost-wrap">
          <img class="gallery-bg" src="${d.colorImg}" alt="" aria-hidden="true">
          <img class="gallery-art ghost" src="${d.colorImg}" alt="${escapeHtml(d.ko)} (아직 색칠 전)" draggable="false">
          <span class="empty-tag">${doing ? '🎨 색칠하는 중' : '아직 색칠 전'}</span>
        </div>
        <h3 class="gallery-name">${escapeHtml(d.ko)}</h3>
        <div class="gallery-sub">눌러서 색칠하러 가기 ▶</div>
      </button>`;
  }).join('');

  const completed = Object.values(records).filter((r) => r && r.completed && r.completedPng).length;

  root.innerHTML = `
    <div class="screen gallery-screen">
      <header class="topbar">
        <button class="icon-btn" id="gal-back" type="button">← 처음으로</button>
        <h1 class="screen-title">📖 내 공룡 도감 <span class="title-count">${completed}/${DINOS.length}</span></h1>
        <div class="topbar-right">
          <span class="pill static-pill"><span class="pill-star" aria-hidden="true">⭐</span><b>${meta.stars}</b></span>
          ${parentButtonHTML()}
        </div>
      </header>
      <div class="gallery-scroll" id="gallery-scroll">
        <main class="gallery-grid">${cards}</main>
      </div>
    </div>`;

  bindParentButton(root, ctx);
  root.querySelector('#gal-back').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/home');
  });

  const openViewer = (d, rec) => {
    const overlayRoot = document.getElementById('overlay-root');
    const wrap = document.createElement('div');
    wrap.className = 'overlay viewer-overlay';
    const colors = (rec.colors || [])
      .map((c) => `<span class="color-chip" title="${escapeHtml(c.name)} ${Math.round((c.ratio || 0) * 100)}%"><i style="background:${c.hex}"></i>${escapeHtml(c.name)}</span>`)
      .join('');
    wrap.innerHTML = `
      <div class="modal viewer-modal" role="dialog" aria-modal="true">
        <header class="viewer-head">
          <div>
            <h2>${escapeHtml(d.ko)} <span class="viewer-en">${escapeHtml(d.en)}</span></h2>
            <p class="viewer-date">${formatDate(rec.completedAt)} 완성 · ⭐ ${rec.starsEarned || 0}개</p>
          </div>
          <button class="modal-close" id="viewer-close" type="button" aria-label="닫기">✕</button>
        </header>
        <div class="viewer-art"><img src="${rec.completedPng}" alt="${escapeHtml(d.ko)} 완성 그림"></div>
        <div class="viewer-colors">${colors ? `<span class="viewer-colors-label">대표 색상</span>${colors}` : ''}</div>
        <div class="viewer-actions">
          <button class="btn-primary" id="viewer-download" type="button">⬇️ PNG 저장</button>
          <button class="btn-secondary" id="viewer-again" type="button">🎨 다시 색칠하기</button>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector('#viewer-close').addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    wrap.querySelector('#viewer-download').addEventListener('click', () => {
      try {
        downloadBlob(dataURLToBlob(rec.completedPng), `시안이의_${d.ko}.png`);
        toast('그림을 저장했어요! ⬇️', 1600);
      } catch (err) {
        console.error(err);
        toast('그림 저장에 문제가 생겼어요.');
      }
    });
    wrap.querySelector('#viewer-again').addEventListener('click', () => {
      close();
      ctx.navigate('#/paint/' + d.id);
    });
  };

  root.querySelectorAll('.gallery-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTick();
      const d = getDino(btn.dataset.id);
      const rec = records[d.id] || {};
      if (rec.completed && rec.completedPng) {
        play('name_' + d.id);
        openViewer(d, rec);
      } else {
        ctx.navigate('#/paint/' + d.id);
      }
    });
  });

  return { destroy() {} };
}
