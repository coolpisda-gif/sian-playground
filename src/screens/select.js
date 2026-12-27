// 공룡 고르기 화면: 5종 카드 (완성 표시 / 색칠 중 표시)
import { DINOS } from '../data.js';
import { escapeHtml } from '../core/ui.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';
import { playTick } from '../core/audio.js';

export async function mountSelect(root, ctx) {
  await ctx.storage.reloadMeta().catch(() => {});
  const meta = ctx.storage.getMeta();
  const records = await ctx.storage.getAllDinos();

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
    return `
      <button class="dino-card ${done ? 'is-done' : ''}" type="button" data-id="${d.id}" aria-label="${escapeHtml(d.ko)} 색칠하기${done ? ' (완성)' : ''}">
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
      <main class="dino-grid">${cards}</main>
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
  root.querySelectorAll('.dino-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTick();
      ctx.navigate('#/paint/' + btn.dataset.id);
    });
  });

  return { destroy() {} };
}
