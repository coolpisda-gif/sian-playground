// 공룡 고르기 화면: 30종 카드 (완성 표시 / 색칠 중 표시) + 카테고리 필터 + 스크롤 그리드
import { DINOS, CATEGORIES, inCategory } from '../data.js';
import { escapeHtml } from '../core/ui.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';
import { playTick } from '../core/audio.js';

// v5.2: 필터 상태는 화면을 새로 열 때마다 '전체'로 시작합니다.
// (v5.1.1까지는 모듈 변수에 마지막 필터가 남아, 예: '하늘·바다'로 보고 색칠 화면에 다녀오면
//  재진입 때 30종 중 4종만 남고 나머지 26종이 사라진 것처럼 보였습니다 — 저장 상태와 1:1 일치하도록 초기화)

// v5.1.1: 썸네일 로딩/실패 플레이스홀더 (큰 그림 실루엣 + 2~4글자 짧은 단어 — 시안이는 한글 문장을 읽지 않아요)
const THUMB_PLACEHOLDER = `
  <span class="thumb-ph" aria-hidden="true">
    <svg class="thumb-sil" viewBox="0 0 64 64" focusable="false">
      <path d="M32 6C20.5 6 12.5 22 12.5 36c0 12 8 20 19.5 20S51.5 48 51.5 36C51.5 22 43.5 6 32 6Z" fill="currentColor"/>
      <circle cx="24.5" cy="33" r="4" fill="#fff" opacity=".5"/>
      <circle cx="38" cy="26.5" r="3" fill="#fff" opacity=".5"/>
      <circle cx="38" cy="43" r="4.4" fill="#fff" opacity=".5"/>
      <path d="M19 22c2.6-6 7-10.5 12.5-11.2" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".45"/>
    </svg>
    <span class="thumb-word">불러옴</span>
  </span>`;

export async function mountSelect(root, ctx) {
  let activeCategory = 'all'; // 매 진입마다 전체(30종)부터 — 저장된 기록과 1:1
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
    const visible = inCategory(d, activeCategory);
    /* v5.1.1: 썸네일은 <img> 한 장만 사용합니다.
       (기존에는 blur 필터 복제 배경 + img 위 CSS mask 두 겹이었는데, 모바일 GPU 합성에서 검은 타일로 그려지는 문제가 있어 제거) */
    const thumbInner = `${THUMB_PLACEHOLDER}
          <img class="dino-pic" src="${img}" alt="${escapeHtml(d.ko)}" draggable="false" decoding="async">
          <span class="thumb-retry" role="button" tabindex="0" aria-label="그림 다시 불러오기">🔄 다시!</span>`;
    return `
      <button class="dino-card ${done ? 'is-done' : ''}" type="button" data-id="${d.id}" data-group="${d.badge.type}" aria-label="${escapeHtml(d.ko)} 색칠하기${done ? ' (완성)' : ''}" ${visible ? '' : 'hidden'}>
        <div class="dino-thumb${done ? ' painted' : ''}">
          ${thumbInner}
          ${ribbon}
        </div>
        <div class="dino-meta">
          <h3 class="dino-ko">${escapeHtml(d.ko)}</h3>
          <div class="dino-sub">
            <span class="badge badge-${d.badge.type}">${d.badge.emoji} ${d.badge.label}</span>
          </div>
        </div>
      </button>`;
  }).join('');

  root.innerHTML = `
    <div class="screen select-screen">
      <header class="topbar">
        <button class="icon-btn" id="sel-back" type="button">← 홈</button>
        <h1 class="screen-title">🦖 고르기</h1>
        <div class="topbar-right">
          <button class="pill gallery-pill" id="sel-gallery" type="button" aria-label="내 공룡 도감 열기">
            <span class="pill-star" aria-hidden="true">⭐</span><b>${meta.stars}</b>
            <span class="pill-sep">·</span><span>도감</span>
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

  // ---------- v5.1.1: 썸네일 로딩/오류 처리 (디코딩이 끝난 뒤에만 보여 주고, 실패하면 '다시!' 로 재시도) ----------
  const wireThumb = (card) => {
    const thumb = card.querySelector('.dino-thumb');
    const img = card.querySelector('.dino-pic');
    const retry = card.querySelector('.thumb-retry');
    if (!thumb || !img) return;
    let tries = 0;
    const finish = (ok) => {
      thumb.classList.remove('is-loading');
      thumb.classList.toggle('is-loaded', ok);
      thumb.classList.toggle('is-error', !ok);
    };
    const onLoaded = () => {
      // naturalWidth === 0 이면 아직 디코딩 전 — decode() 후 표시
      if (!img.naturalWidth) { finish(false); return; }
      if (typeof img.decode === 'function') {
        img.decode().then(() => finish(true)).catch(() => finish(!!img.naturalWidth));
      } else {
        finish(true);
      }
    };
    const reload = () => {
      thumb.classList.remove('is-loaded', 'is-error');
      thumb.classList.add('is-loading');
      const raw = img.dataset.src || img.getAttribute('src') || '';
      img.dataset.src = raw;
      if (raw.startsWith('data:')) {
        img.src = raw; // 데이터 URL 은 쿼리를 붙이면 깨져요
        return;
      }
      const sep = raw.includes('?') ? '&' : '?';
      img.src = tries > 0 ? `${raw}${sep}r=${tries}` : raw;
    };
    img.addEventListener('load', onLoaded);
    img.addEventListener('error', () => finish(false));
    img.dataset.src = img.getAttribute('src') || '';
    // innerHTML 직후 이미 로드가 끝난 경우(캐시)도 처리
    if (img.complete) {
      if (img.naturalWidth > 0) onLoaded(); else finish(false);
    } else {
      thumb.classList.add('is-loading');
    }
    retry.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      playTick();
      tries += 1;
      reload();
    });
    retry.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); retry.click(); }
    });
  };
  root.querySelectorAll('.dino-card').forEach(wireThumb);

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
    btn.addEventListener('click', (e) => {
      // '다시!' 재시도 버튼은 색칠 화면으로 이동하지 않음
      if (e.target && e.target.closest && e.target.closest('.thumb-retry')) return;
      playTick();
      ctx.navigate('#/paint/' + btn.dataset.id);
    });
  });

  return { destroy() {} };
}
