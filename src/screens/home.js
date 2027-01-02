// 메인 화면: 큰 그림 카드 3장 (GAME 01·02·03 모두 진입 가능)
import { toast, escapeHtml } from '../core/ui.js';
import { DINOS } from '../data.js';
import { parentButtonHTML, bindParentButton } from '../core/parent.js';
import { playTick } from '../core/audio.js';

export async function mountHome(root, ctx) {
  await ctx.storage.reloadMeta().catch(() => {});
  const meta = ctx.storage.getMeta();

  root.innerHTML = `
    <div class="screen home-screen">
      <header class="topbar home-top">
        <div class="brand">
          <span class="brand-logo" aria-hidden="true">🦕</span>
          <h1 class="brand-title">시안이의 꼬마 놀이터</h1>
        </div>
        <div class="topbar-right">
          <button class="pill gallery-pill" id="btn-gallery" type="button" aria-label="내 공룡 도감 열기">
            <span class="pill-star" aria-hidden="true">⭐</span>
            <b id="home-stars">${meta.stars}</b>
            <span class="pill-sep">·</span>
            <span>도감</span>
          </button>
          ${parentButtonHTML()}
        </div>
      </header>

      <main class="home-cards" aria-label="놀이 고르기">
        <button class="game-card card-active" id="card-coloring" type="button">
          <div class="card-art">
            <img src="./assets/cards/card_coloring.webp" alt="공룡이 물감으로 그림을 그리는 모습" loading="eager" decoding="sync" fetchpriority="high">
            <span class="card-no">GAME 01</span>
          </div>
          <div class="card-body">
            <h2 class="card-title">공룡 색칠나라</h2>
            <p class="card-desc">색칠</p>
            <span class="card-cta">▶ 놀러 가기</span>
          </div>
        </button>

        <button class="game-card card-active" id="card-car" type="button" aria-label="GAME 02 공룡 자동차 대모험, 놀러 가기">
          <div class="card-art">
            <img src="./assets/cards/card_car.webp" alt="공룡이 자동차를 타고 길을 달리는 모습" loading="eager" decoding="sync" fetchpriority="high">
            <span class="card-no">GAME 02</span>
          </div>
          <div class="card-body">
            <h2 class="card-title">공룡 자동차 대모험</h2>
            <p class="card-desc">모험</p>
            <span class="card-cta">▶ 놀러 가기</span>
          </div>
        </button>

        <button class="game-card card-active" id="card-racer" type="button" aria-label="GAME 03 꼬마 자동차 레이서, 놀러 가기">
          <div class="card-art">
            <img src="./assets/cards/card_racer.webp" alt="공룡이 빨간 경주 자동차를 타고 달리는 모습" loading="eager" decoding="sync" fetchpriority="high">
            <span class="card-no">GAME 03</span>
          </div>
          <div class="card-body">
            <h2 class="card-title">꼬마 자동차 레이서</h2>
            <p class="card-desc">레이싱</p>
            <span class="card-cta">▶ 놀러 가기</span>
          </div>
        </button>
      </main>

      <footer class="home-foot">
        <span>광고 없음</span><span class="dot">·</span><span>결제 없음</span>
        <button class="update-chip" id="home-update-btn" type="button" title="새 버전 업데이트 확인" aria-label="새 버전 업데이트 확인 (현재 v${escapeHtml(ctx.version || '')})">↻ v${escapeHtml(ctx.version || '')} 업데이트 확인</button>
      </footer>
    </div>`;

  bindParentButton(root, ctx);

  // 작은 버전/업데이트 확인 버튼 (과하지 않게 홈 하단에)
  const updateBtn = root.querySelector('#home-update-btn');
  if (updateBtn) {
    updateBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      if (updateBtn.disabled) return;
      updateBtn.disabled = true;
      updateBtn.classList.add('checking');
      let res;
      try {
        res = await ctx.runUpdateCheck();
      } catch (err) {
        res = { status: 'error', message: '업데이트를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.' };
      }
      toast(res.message, 2400);
      if (res.status !== 'updated') {
        updateBtn.disabled = false;
        updateBtn.classList.remove('checking');
      }
    });
  }

  root.querySelector('#card-coloring').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/select');
  });
  root.querySelector('#btn-gallery').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/gallery');
  });
  root.querySelector('#card-racer').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/racer');
  });
  // v6.4: GAME 02 홈 카드는 낮은 시점 2.5D 공룡섬(#/adventure-v6-island · 8방향 차량 · 동화풍 지도 · 19미션)으로 바로 연결
  // (이전 2.5D #/adventure-v4-25d 경로와 구버전 v3 3D 공룡섬 #/adventure 는 롤백용으로 그대로 보존)
  root.querySelector('#card-car').addEventListener('click', () => {
    playTick();
    ctx.navigate('#/adventure-v6-island');
  });

  // 도감 완성 현황을 별 옆에 작게 보여 주기 (선택 정보)
  ctx.storage.getAllDinos().then((dinos) => {
    const done = Object.values(dinos).filter((d) => d && d.completed && d.completedPng).length;
    const pill = root.querySelector('.gallery-pill');
    if (pill && !pill.querySelector('.pill-done')) {
      const s = document.createElement('span');
      s.className = 'pill-done';
      s.textContent = `(${done}/${DINOS.length})`;
      pill.appendChild(s);
    }
  }).catch(() => {});

  return { destroy() {} };
}
