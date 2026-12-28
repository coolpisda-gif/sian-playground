// 공룡 고르기 화면: 30종 카드 (완성 표시 / 색칠 중 표시) + 카테고리 필터 + 스크롤 그리드
import { DINOS, CATEGORIES, inCategory } from '../data.js';
import { escapeHtml } from '../core/ui.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';
import { playTick } from '../core/audio.js';

// 화면을 오갔다 와도 마지막으로 고른 카테고리를 기억
let activeCategory = 'all';

export async function mountSelect(root, ctx) {
  await ctx.storage.reloadMeta().catch(() => {});
  const meta = ctx.storage.getMeta();
  const records = await ctx.storage.getAllDinos();

  const countOf = (cat) => DINOS.filter((d) => inCategory(d, cat.id)).length;

  const filterBtns = CATEGORIES.map((c) => {
    const on = c.id === activeCategory;
    return `<button class="cat-btn ${on ? 'active' : ''}" type="button" data-cat="${c.id}" aria-pressed="${on ? 'true' : 'false'}">
        <span class="cat-emoji" aria-hidden="true">${c.emoji}</span><span class="cat-label">${c.label}</span><span class="cat-count">${countOf(c)}</span>
      </button>`;
  }).join('');

  const cards = DINOS.map((d) => {
    const rec = records[d.id] || {};
    const done = !!(rec.completed && rec.completedPng);
    const doing = !done && !!rec.paintPng;
    const img = done ? rec.completedPng : d.colorImg;
    const ribbon = done
      ? `<span class="done-ribbon">⭐ 완성!</span>`
      : doing
        ? `<span class="doing-ribbon">🎨 색칠 중</span>`
        : '';
    const thumbInner = done
      ? `<img src="${img}" alt="${escapeHtml(d.ko)}" draggable="false">`
      : `<img class="dino-bg" src="${img}" alt="" aria-hidden="true"><img class="dino-fg" src="${img}" alt="${escapeHtml(d.ko)}" draggable="false">`;
    const visible = inCategory(d, activeCategory);
    return `
      <button class="dino-card ${done ? 'is-done' : ''}" type="button" data-id="${d.id}" data-group="${d.badge.type}" aria-label="${escapeHtml(d.ko)} 색칠하기${done ? ' (완성)' : ''}" ${visible ? '' : 'hidden'}>
        <div class="dino-thumb ${done ? 'painted' : ''}">
          ${thumbInner}
          ${ribbon}
        </div>
        <div class="dino-meta">
          <h3 class="dino-ko">${escapeHtml(d.ko)}</h3>
          <div class="dino-sub">
            <span class="badge badge-${d.badge.type}">${d.badge.emoji} ${d.badge.label}</span>
            <span class="dino-en">${escapeHtml(d.en)}</span>
          </div>
        </div>
      </button>`;
  }).join('');

  root.innerHTML = `
    <div class="screen select-screen">
      <header class="topbar">
        <button class="icon-btn" id="sel-back" type="button">← 처음으로</button>
        <h1 class="screen-title">🦖 어떤 공룡을 색칠할까?</h1>
        <div class="topbar-right">
          <button class="pill gallery-pill" id="sel-gallery" type="button">
            <span class="pill-star" aria-hidden="true">⭐</span><b>${meta.stars}</b>
            <span class="pill-sep">·</span><span>내 공룡 도감</span>
          </button>
          ${parentButtonHTML()}
        </div>
      </header>
      <div class="cat-bar" role="group" aria-label="공룡 종류 고르기">${filterBtns}</div>
      <div class="dino-scroll" id="dino-scroll">
        <main class="dino-grid" id="dino-grid">${cards}</main>
      </div>
    </div>`;

  bindParentButton(root, ctx);
  root.querySelector('#sel-back').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/home');
  });
  root.querySelector('#sel-gallery').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/gallery');
  });

  const scroll = root.querySelector('#dino-scroll');
  const applyFilter = (catId) => {
    activeCategory = catId;
    root.querySelectorAll('.cat-btn').forEach((b) => {
      const on = b.dataset.cat === catId;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    root.querySelectorAll('.dino-card').forEach((card) => {
      const d = DINOS.find((x) => x.id === card.dataset.id);
      card.hidden = !inCategory(d, catId);
    });
    scroll.scrollTop = 0;
  };
  root.querySelectorAll('.cat-btn').forEach((b) => {
    b.addEventListener('click', () => {
      playTick();
      applyFilter(b.dataset.cat);
    });
  });
  // 처음 열 때는 필터 상태를 반영해 두었으므로 스크롤만 맨 위로
  scroll.scrollTop = 0;

  root.querySelectorAll('.dino-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTick();
      ctx.navigate('#/paint/' + btn.dataset.id);
    });
  });

  return { destroy() {} };
}
