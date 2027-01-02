// GAME 02 v7.0 — 공룡섬 탐험 최종안(ebescx) 화면 (#/adventure-v6-island · 홈 GAME 02 카드)
//   · 첫 화면: 동화풍 전체 섬 지도(island_map.webp) + 길 위 8방향 탐험차 + 6개 구역 핀(탭 → 곡선 길 주행 → 줌인 + 페이드 진입)
//   · 구역: 지형별 서식 공룡 드래그(짧은 탭 = 인사) / 빈 지면 = 차 이동 · 구역 대표 미션(대결 3 + 협응 3) 바로 진입 + 기존 🎮 19미션 허브 유지
//   · 저장은 독립 meta.adventureV7 만 사용(본 경로 v5.2.0·v4 라우트·GLB 2종·v6.4 저장 건드리지 않음)
import { playTick } from '../core/audio.js';
import { IslandV7Engine, V7_ZONES, DW, DH, carDirKey } from '../games/adventure-v4/islandV7.js';
import { ZoneMissionOverlay } from '../games/adventure-v4/zoneMissionsV7.js';
import { MinigameHub } from '../games/minigames/hub.js';
import { starTotal, MISSION_TOTAL } from '../games/minigames/data.js';
import { setMinigameMuted } from '../games/minigames/audio.js';

const STYLE_ID = 'adv7-style';
const MUTE_KEY = 'sian:adv7-muted';
const KIND_LABEL = { 대결: '🏁 대결', 협응: '🤝 협응' };

const CSS = `
.adv7-root { position: fixed; inset: 0; overflow: hidden; background: #57bfe0; font-family: "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif; color: #3a2a1a; user-select: none; -webkit-user-select: none; }
.adv7-root canvas#adv6-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.adv7-root button { font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.adv7-hud-top { position: absolute; left: 0; right: 0; top: 0; z-index: 30; display: flex; align-items: center; gap: 8px; padding: calc(8px + env(safe-area-inset-top, 0px)) 12px 0 12px; pointer-events: none; }
.adv7-hud-top > * { pointer-events: auto; }
.adv7-hud-left, .adv7-hud-right { display: flex; align-items: center; gap: 8px; }
.adv7-hud-right { margin-left: auto; }
.adv7-chip { height: clamp(44px, 4.6vw, 58px); padding: 0 clamp(10px, 1.2vw, 18px); border-radius: 999px; border: 4px solid rgba(255,255,255,.96);
  background: linear-gradient(180deg, #ffffff, #eaf6ff); color: #2f5c86; font-weight: 900; font-size: clamp(15px, 1.5vw, 22px);
  box-shadow: 0 4px 0 rgba(60, 100, 140, .28), 0 6px 14px rgba(0,0,0,.14); display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.adv7-chip:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(60, 100, 140, .28); }
.adv7-chip.icon { width: clamp(44px, 4.6vw, 58px); padding: 0; justify-content: center; font-size: clamp(22px, 2.3vw, 30px); }
.adv7-chip small { font-size: .72em; color: #b56a00; font-weight: 900; }
.adv7-chip.star { background: linear-gradient(180deg, #ffffff, #dceeff); color: #8a5a00; border-color: #fff; }
.adv7-chip.map-back { display: none; background: linear-gradient(180deg, #fff6d8, #ffd98a); color: #7a4400; border-color: #fff; animation: adv7MapPulse 2.2s ease-in-out infinite; }
#adv6-book { display: none; }
@keyframes adv7MapPulse { 0%,100% { box-shadow: 0 4px 0 rgba(150,100,20,.4), 0 0 0 0 rgba(255,200,80,.55); } 50% { box-shadow: 0 4px 0 rgba(150,100,20,.4), 0 0 0 10px rgba(255,200,80,0); } }
.adv7-zone-pill { display: none; position: absolute; left: 50%; transform: translateX(-50%); top: calc(8px + env(safe-area-inset-top, 0px)); height: clamp(46px, 4.8vw, 60px); padding: 0 clamp(18px, 2vw, 30px);
  border-radius: 999px; background: rgba(255, 252, 240, .94); border: 4px solid #fff; box-shadow: 0 5px 0 rgba(120, 90, 40, .26), 0 8px 18px rgba(0,0,0,.16);
  align-items: center; gap: 8px; font-weight: 900; font-size: clamp(19px, 2vw, 28px); color: #6a4200; z-index: 30; pointer-events: none; }
.adv7-zone-pill .zp-emoji { font-size: 1.25em; line-height: 1; }
.adv7-mission-badge { display: none; position: absolute; right: 14px; bottom: calc(20px + env(safe-area-inset-bottom, 0px)); z-index: 28; height: clamp(58px, 5.6vw, 76px); padding: 0 clamp(18px, 2vw, 30px);
  border-radius: 999px; border: 5px solid #fff; font-weight: 900; font-size: clamp(18px, 1.9vw, 27px); color: #fff;
  background: linear-gradient(180deg, #ffc36b, #f08a1c); box-shadow: 0 5px 0 rgba(160, 90, 0, .42), 0 8px 18px rgba(0,0,0,.2);
  align-items: center; gap: 10px; animation: adv7BadgePulse 1.8s ease-in-out infinite; }
.adv7-mission-badge .mb-go { font-size: .82em; background: rgba(255,255,255,.96); color: #b05a00; border-radius: 999px; padding: 4px 12px; }
.adv7-mission-badge .mb-done { font-size: 1em; }
.adv7-mission-badge:active { transform: translateY(3px); }
@keyframes adv7BadgePulse { 0%,100% { box-shadow: 0 5px 0 rgba(160,90,0,.42), 0 0 0 0 rgba(255,190,70,.55); } 50% { box-shadow: 0 5px 0 rgba(160,90,0,.42), 0 0 0 14px rgba(255,190,70,0); } }
.adv7-toast { position: absolute; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%) translateY(8px); z-index: 26; padding: 10px 24px; border-radius: 999px;
  background: rgba(255, 252, 240, .95); border: 3px solid #ffe0a8; font-weight: 900; font-size: clamp(15px, 1.4vw, 20px); color: #6a4200; box-shadow: 0 4px 14px rgba(0,0,0,.18);
  opacity: 0; transition: opacity .2s, transform .2s; pointer-events: none; white-space: nowrap; }
.adv7-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
.adv7-book-overlay { position: absolute; inset: 0; z-index: 40; display: none; align-items: center; justify-content: center; background: rgba(20, 40, 50, .42); backdrop-filter: blur(2px); }
.adv7-book-overlay.show { display: flex; }
.adv7-book-card { width: min(92vw, 900px); border-radius: 26px; background: #fff9e8; border: 5px solid #fff; box-shadow: 0 12px 34px rgba(0,0,0,.3); padding: 16px 18px 18px; box-sizing: border-box; }
.adv7-book-card h3 { margin: 0 0 10px; font-size: clamp(22px, 2.3vw, 32px); color: #2f5c86; font-weight: 900; text-align: center; }
.adv7-book-sum { text-align: center; font-weight: 900; color: #6a4200; font-size: clamp(16px, 1.6vw, 22px); margin-bottom: 10px; }
.adv7-book-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.adv7-book-zone { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 16px; background: #fff; border: 3px solid #ffe0a8; font-weight: 900; font-size: clamp(15px, 1.5vw, 20px); color: #6a4200; }
.adv7-book-zone.off { opacity: .45; filter: grayscale(.7); }
.adv7-book-zone .bz-emoji { font-size: 1.4em; }
.adv7-book-zone .bz-check { margin-left: auto; color: #2ea85a; }
.adv7-book-close { margin: 12px auto 0; display: block; height: 46px; padding: 0 26px; border-radius: 999px; border: 4px solid #fff; background: linear-gradient(180deg, #7cc4f4, #3b8fd8); color: #fff; font-weight: 900; font-size: 18px; box-shadow: 0 4px 0 rgba(20,70,120,.35); }
.adv7-mission-overlay { position: absolute; inset: 0; z-index: 60; display: none; align-items: center; justify-content: center; background: rgba(18, 34, 48, .55); backdrop-filter: blur(2px); }
.adv7-mission-overlay.show { display: flex; }
.adv7-mission-card { width: min(96vw, 1180px); max-height: 96vh; border-radius: 26px; background: #fff9e8; border: 5px solid #fff; box-shadow: 0 12px 34px rgba(0,0,0,.34); padding: 10px 12px 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; position: relative; }
.adv7-mission-head { display: flex; align-items: center; gap: 12px; padding: 0 4px; }
.adv7-m-kind { padding: 5px 14px; border-radius: 999px; background: #ffe4c4; color: #9a4a00; font-weight: 900; font-size: clamp(14px, 1.4vw, 19px); }
.adv7-m-kind[data-kind="협응"] { background: #d6f2ff; color: #1f6d9a; }
.adv7-m-title { font-size: clamp(20px, 2.1vw, 28px); color: #2f5c86; font-weight: 900; }
.adv7-m-close { margin-left: auto; width: 46px; height: 46px; border-radius: 50%; border: 4px solid #fff; background: linear-gradient(180deg, #ff9b8f, #e04545); color: #fff; font-size: 22px; font-weight: 900; box-shadow: 0 4px 0 rgba(120, 30, 30, .35); }
#adv7-mission-canvas { width: 100%; aspect-ratio: 16 / 9; max-height: calc(96vh - 190px); display: block; border-radius: 18px; border: 4px solid #fff; box-shadow: 0 4px 14px rgba(0,0,0,.16); background: #9fd8b0; touch-action: none; cursor: pointer; }
.adv7-m-act { display: flex; justify-content: center; padding-top: 2px; }
.adv7-m-go { min-width: clamp(190px, 22vw, 300px); height: clamp(56px, 5.6vw, 76px); border-radius: 999px; border: 5px solid #fff; font-weight: 900; font-size: clamp(22px, 2.2vw, 32px); color: #fff;
  background: linear-gradient(180deg, #ffb654, #ef7d18); box-shadow: 0 5px 0 rgba(160, 90, 0, .42), 0 8px 18px rgba(0,0,0,.2); }
.adv7-m-go:active { transform: translateY(3px); }
.adv7-m-go:disabled { opacity: .55; }
.adv7-m-done { position: absolute; left: 50%; top: 18%; transform: translateX(-50%) scale(.7); opacity: 0; pointer-events: none; display: flex; align-items: center; gap: 10px;
  padding: 12px 26px; border-radius: 999px; background: rgba(255,253,240,.97); border: 5px solid #ffd45a; font-weight: 900; font-size: clamp(20px, 2vw, 30px); color: #7a4400; box-shadow: 0 8px 22px rgba(0,0,0,.25); transition: opacity .2s, transform .2s; white-space: nowrap; }
.adv7-m-done.show { opacity: 1; transform: translateX(-50%) scale(1); }
.adv7-m-done .adv7-m-star { font-size: 1.3em; }
`;

function el(html) {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
}

export async function mountAdventureV7(root, ctx) {
  for (const sid of ['adv6low-style', 'adv6-style', STYLE_ID]) { const old = document.getElementById(sid); if (old) old.remove(); }
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID; styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const meta0 = (ctx.storage.getMeta && ctx.storage.getMeta()) || {};
  const saved = meta0.adventureV7 || {};
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { /* noop */ }
  if (muted) { try { setMinigameMuted(true); } catch (_) { /* noop */ } }

  const wrap = el(`<div class="adv7-root" id="adv7-root">
    <canvas id="adv6-canvas" aria-label="공룡섬 탐험 지도와 구역 놀이 화면"></canvas>
    <div class="adv7-hud-top">
      <div class="adv7-hud-left">
        <button class="adv7-chip icon" id="adv6-home" type="button" aria-label="집으로">🏠</button>
        <button class="adv7-chip" id="adv6-missions" type="button" aria-label="미션 놀이터 열기">🎮 <span>미션</span> <small id="adv6-missions-n">⭐0/${MISSION_TOTAL}</small></button>
      </div>
      <div class="adv7-hud-right">
        <div class="adv7-chip star" id="adv7-stars" aria-label="탐험 별">⭐ <b id="adv7-star-n">0</b></div>
        <button class="adv7-chip" id="adv6-book" type="button" aria-label="탐험 모음">🏆 <span id="adv6-book-n">0/6</span></button>
        <button class="adv7-chip map-back" id="adv7-map" type="button" aria-label="공룡섬 지도로 돌아가기">🗺️ <span>지도</span></button>
        <button class="adv7-chip icon" id="adv6-sound" type="button" aria-label="소리 켜기 끄기">🔊</button>
      </div>
    </div>
    <div class="adv7-zone-pill" id="adv7-zone-pill"><span class="zp-emoji" id="adv7-zone-emoji">🌾</span><b id="adv7-zone-name">초원</b></div>
    <button class="adv7-mission-badge" id="adv7-zone-mission" type="button" aria-label="구역 대표 미션 시작"><span id="adv7-mb-kind">🏁 대결</span><span id="adv7-mb-title">달리기</span><span class="mb-go">놀기!</span></button>
    <div class="adv7-toast" id="adv7-toast"></div>
    <div class="adv7-book-overlay" id="adv7-book-overlay" aria-hidden="true">
      <div class="adv7-book-card" role="dialog" aria-label="탐험 모음">
        <h3>🏆 탐험</h3>
        <div class="adv7-book-sum" id="adv7-book-sum"></div>
        <div class="adv7-book-grid" id="adv7-book-grid"></div>
        <button class="adv7-book-close" id="adv7-book-close" type="button">닫기</button>
      </div>
    </div>
  </div>`);
  root.appendChild(wrap);

  const $ = (s) => wrap.querySelector(s);
  const canvas = $('#adv6-canvas');
  const zonePill = $('#adv7-zone-pill'), zoneEmojiEl = $('#adv7-zone-emoji'), zoneNameEl = $('#adv7-zone-name');
  const missionBadgeEl = $('#adv7-zone-mission');
  const mapBtn = $('#adv7-map'), bookBtn = $('#adv6-book');
  const toastEl = $('#adv7-toast');
  const bookOverlay = $('#adv7-book-overlay');

  let hub = null, toastTimer = null, saveTimer = null, bookOpen = false;
  const showToast = (text, ms = 1400) => {
    toastEl.textContent = text; toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  };

  const engine = new IslandV7Engine(canvas, {
    muted,
    onEvent: (type, data) => {
      if (type === 'zone' || type === 'zoneVisit') { applyZoneUI(); saveMetaSoon(); }
      else if (type === 'enterZone') { applyModeUI(); applyZoneUI(); saveMetaSoon(); showToast(`${engine.zone.emoji} ${engine.zone.name}!`, 1200); }
      else if (type === 'mapOpen') { applyModeUI(); saveMetaSoon(); }
      else if (type === 'mapDepart') { applyModeUI(); updateCounters(); }
      else if (type === 'mapArrive') { showToast('도착!', 700); }
      else if (type === 'dinoDrop') { updateCounters(); }
      else if (type === 'zoneMission') { updateCounters(); saveMetaSoon(); }
    },
  });
  // 저장된 방문/대표미션 복원
  (saved.visited || []).forEach((zid) => { if (V7_ZONES.some((z) => z.id === zid)) engine.visited.add(zid); });
  (saved.zoneMissions || []).forEach((mid) => engine.zoneMissionsDone.add(mid));
  // v7.0.0: 첫 화면은 무조건 전체 섬 지도 — 에셋을 기다리는 동안에도 구역 전용 HUD(초원 이름표·🗺️ 지도·🏁 대표 미션 배지)가
  // 잠깐 보이지 않도록 CSS 기본 숨김 + 로딩 전에 지도 모드 HUD 를 먼저 적용합니다.
  applyModeUI();

  // ---------- 구역 대표 미션 오버레이 ----------
  const zoneMissions = new ZoneMissionOverlay({
    container: wrap,
    isMuted: () => muted,
    onComplete: (mission, zoneDef) => {
      engine.completeZoneMission(mission.id);
      updateCounters(); saveMetaSoon();
    },
    onClose: () => { if (!hub || !hub.isOpen) engine.setPaused(false); applyModeUI(); },
  });

  // ---------- 19미션 허브 (v8.1 직접 조작 모드 — oneTouch=false · rescue/build/versus/explore) ----------
  try {
    hub = new MinigameHub({
      storage: ctx.storage, container: root, interactive: true,
      onOpenChange: (open) => {
        if (open) { engine.cancelPath(); engine.setPaused(true); closeBook(); if (zoneMissions.getState().open) zoneMissions.close(); }
        else { if (!zoneMissions.getState().open) engine.setPaused(false); updateCounters(); }
        applyModeUI();
      },
    });
  } catch (err) { console.error('[minigames] 미니게임 허브를 만들지 못했어요', err); }

  const zoneStars = () => engine.zoneMissionsDone.size;
  const totalStars = () => (hub ? starTotal(hub.state) : 0) + zoneStars();
  const totalStarMax = MISSION_TOTAL + V7_ZONES.length;
  function updateCounters() {
    const n = hub ? starTotal(hub.state) : 0;
    const mn = $('#adv6-missions-n'); if (mn) mn.textContent = `⭐${n}/${MISSION_TOTAL}`;
    const sn = $('#adv7-star-n'); if (sn) sn.textContent = String(totalStars());
    const st = $('#adv7-stars'); if (st) st.setAttribute('aria-label', `탐험 별 ${totalStars()}/${totalStarMax}`);
    const bn = $('#adv6-book-n'); if (bn) bn.textContent = `${engine.visited.size}/${V7_ZONES.length}`;
  }
  function applyZoneUI() {
    const z = engine.zone;
    zoneEmojiEl.textContent = z.emoji; zoneNameEl.textContent = z.name;
    const done = engine.zoneMissionsDone.has(z.mission.id);
    $('#adv7-mb-kind').textContent = KIND_LABEL[z.mission.kind] || '🎮 미션';
    $('#adv7-mb-title').textContent = z.mission.title;
    missionBadgeEl.dataset.mission = z.mission.id;
    missionBadgeEl.dataset.kind = z.mission.kind;
    const go = missionBadgeEl.querySelector('.mb-go');
    if (go) go.textContent = done ? '또!' : (z.mission.btn);
    missionBadgeEl.classList.toggle('done', done);
    updateCounters();
  }
  function applyModeUI() {
    const mapMode = engine.mode === 'map';
    zonePill.style.display = mapMode ? 'none' : 'inline-flex';
    missionBadgeEl.style.display = mapMode ? 'none' : 'inline-flex';
    mapBtn.style.display = mapMode ? 'none' : 'inline-flex';
    bookBtn.style.display = mapMode ? 'none' : 'inline-flex';
  }

  let saveMetaTimer = null;
  function saveMetaSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const p = ctx.storage.updateMeta({ adventureV7: {
          zone: engine.zone.id, visited: [...engine.visited], zoneMissions: [...engine.zoneMissionsDone],
          mapZone: engine.mapCar.to || null, updatedAt: Date.now(),
        } });
        if (p && p.catch) p.catch(() => {});
      } catch (_) { /* noop */ }
    }, 250);
  }

  // ---------- 지도 복귀 / 북(탐험 모음) ----------
  function openMap() { playTick(); engine.goMap(); applyModeUI(); showToast('🗺️ 어디로 갈까?', 1100); }
  mapBtn.addEventListener('click', openMap);

  function openBook() { bookOpen = true; renderBook(); bookOverlay.classList.add('show'); bookOverlay.setAttribute('aria-hidden', 'false'); engine.setPaused(true); }
  function closeBook() { if (!bookOpen) return; bookOpen = false; bookOverlay.classList.remove('show'); bookOverlay.setAttribute('aria-hidden', 'true'); if (!zoneMissions.getState().open && !(hub && hub.isOpen)) engine.setPaused(false); }
  function renderBook() {
    const grid = $('#adv7-book-grid');
    grid.innerHTML = V7_ZONES.map((z) => {
      const on = engine.visited.has(z.id), mdone = engine.zoneMissionsDone.has(z.mission.id);
      return `<div class="adv7-book-zone${on ? '' : ' off'}" data-zone="${z.id}"><span class="bz-emoji">${z.emoji}</span><b>${z.name}</b><span class="bz-check">${mdone ? '⭐' : (on ? '✅' : '☆')}</span></div>`;
    }).join('');
    $('#adv7-book-sum').textContent = `🗺️ 구역 ${engine.visited.size}/${V7_ZONES.length} · 🏁 대표 미션 ${zoneStars()}/${V7_ZONES.length} · 🎮 미션 ⭐ ${hub ? starTotal(hub.state) : 0}/${MISSION_TOTAL}`;
  }
  bookBtn.addEventListener('click', () => { playTick(); if (bookOpen) closeBook(); else openBook(); });
  $('#adv7-book-close').addEventListener('click', closeBook);
  bookOverlay.addEventListener('pointerdown', (e) => { if (e.target === bookOverlay) closeBook(); });

  // ---------- 상단 버튼 ----------
  $('#adv6-home').addEventListener('click', () => { playTick(); ctx.navigate('#/home'); });
  $('#adv6-missions').addEventListener('click', () => { playTick(); if (hub) hub.open(null); });
  missionBadgeEl.addEventListener('click', () => {
    playTick();
    if (engine.mode !== 'zone' || engine.zoom || engine.mapFade > 0.05) return;
    engine.cancelPath(); engine.setPaused(true);
    zoneMissions.open(engine.zone);
  });
  const soundBtn = $('#adv6-sound');
  const applySound = () => {
    soundBtn.textContent = muted ? '🔇' : '🔊';
    engine.setMuted(muted);
    try { setMinigameMuted(muted); } catch (_) { /* noop */ }
  };
  soundBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) { /* noop */ }
    applySound(); playTick();
  });
  applySound();

  // ---------- 캔버스 입력: pointerdown/move/up (드래그 ↔ 차 이동 분리) ----------
  let activePointer = null;
  const isBlocked = () => engine.paused || bookOpen || zoneMissions.getState().open || (hub && hub.isOpen);
  canvas.addEventListener('pointerdown', (e) => {
    if (isBlocked()) return;
    if (e.cancelable) e.preventDefault();
    engine.unlockAudio && engine.unlockAudio();
    const p = engine.toDesign(e.clientX, e.clientY);
    const r = engine.pointerDown(p.x, p.y, e.pointerId);
    if (r && r.kind === 'dinoDown') {
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (activePointer == null || e.pointerId !== activePointer) return;
    if (e.cancelable) e.preventDefault();
    const p = engine.toDesign(e.clientX, e.clientY);
    engine.pointerMove(p.x, p.y);
  });
  const endDrag = (e) => {
    if (activePointer == null || e.pointerId !== activePointer) return;
    activePointer = null;
    const p = engine.toDesign(e.clientX, e.clientY);
    if (e.type === 'pointercancel') engine.pointerCancel();
    else { const r = engine.pointerUp(p.x, p.y); if (r && r.kind === 'tap') updateCounters(); }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 시작 ----------
  const ready = await engine.loadAll();
  engine.start();
  applyModeUI(); applyZoneUI();
  engine.resize();
  updateCounters();
  if (ready) saveMetaSoon();

  function destroy() {
    if (toastTimer) clearTimeout(toastTimer);
    if (saveTimer) clearTimeout(saveTimer);
    if (saveMetaTimer) clearTimeout(saveMetaTimer);
    try { zoneMissions.destroy(); } catch (_) { /* noop */ }
    if (hub) { try { hub.destroy(); } catch (_) { /* noop */ } hub = null; }
    try { engine.dispose(); } catch (_) { /* noop */ }
    const st = document.getElementById(STYLE_ID); if (st) st.remove();
  }

  return {
    destroy, engine, zoneMissions,
    get hub() { return hub; },
    get minigames() { return hub; },
    openMap,
    switchZone: (id) => { engine.mode = 'zone'; engine.zoom = null; engine.mapFade = 0; engine.setZone(id); applyModeUI(); applyZoneUI(); },
    openZoneMission: (zid) => {
      const z = V7_ZONES.find((v) => v.id === (zid || engine.zone.id)) || engine.zone;
      if (z.id !== engine.zone.id) engine.setZone(z.id);
      engine.mode = 'zone'; applyModeUI(); applyZoneUI();
      engine.setPaused(true);
      return zoneMissions.open(z);
    },
    getState: () => ({ ...engine.getState(), bookOpen, zoneMission: zoneMissions.getState(), totalStars: totalStars(), starsMax: totalStarMax }),
  };
}
