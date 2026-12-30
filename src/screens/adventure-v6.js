// GAME 02 v6.3 — 낮은 시점 2.5D 공룡섬 (#/adventure-v6-island) 완성본 화면
//  · 구역별 동화풍 배경 일러스트(assets/v6_bg 6장 · 무료 images CLI 생성 · 아스팔트 0%) + 움직이는 공룡/자동차 레이어
//  · 큰 공룡(화면 높이 25~35% · 자동차 대비 2.0× 이상) · 작은 탐험차(12~15%) · 터치 자동 이동(원형 표식 + 굽은 점선)
//  · 🗺️ 지도 버튼 = 전체 공룡섬 지도(6개 구역을 한눈에 보고 구역 탭 → 즉시 이동) · 좌/우 화살표 구역 이동
//  · 19개 미션 원터치 단순화 (MinigameHub oneTouch:true — 큰 그림 + 2~4글자 버튼 1개 → 자동 연출 → 완료 음성)
//  · 독립 저장 meta.adventureV6만 사용 — 본 경로(v5.2.0 / #/adventure-v4-25d)와 원본 GLB 2종은 건드리지 않습니다.
import { playTick } from '../core/audio.js';
import { LowAngleV6Engine, V6_ZONES, DW, DH } from '../games/adventure-v4/lowangleV6.js';
import { ROADS, RIVER, shoreX, CAMP, BUILDINGS } from '../games/adventure-v4/worldDataV6.js';
import { MinigameHub } from '../games/minigames/hub.js';
import { gameDef, starTotal, MISSION_TOTAL } from '../games/minigames/data.js';
import { setMinigameMuted } from '../games/minigames/audio.js';

const STYLE_ID = 'adv6low-style';
const MUTE_KEY = 'sian:adv6-muted';
const NEAR_DINO_SHOW = 250;
const ZONE_GAME_LABEL = { versus: '🏁 대결', explore: '🧭 탐험대', build: '🏗️ 건설', rescue: '🚨 구조대' };

const CSS = `
.adv6low-root { position: fixed; inset: 0; overflow: hidden; background: #bfe3c0; font-family: "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif; color: #3a2a1a; user-select: none; -webkit-user-select: none; }
.adv6low-root canvas#adv6-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.adv6low-root button { font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }

.adv6-hud-top { position: absolute; left: 0; right: 0; top: 0; z-index: 30; display: flex; align-items: center; gap: 8px; padding: calc(8px + env(safe-area-inset-top, 0px)) 12px 0 12px; pointer-events: none; }
.adv6-hud-top > * { pointer-events: auto; }
.adv6-hud-left, .adv6-hud-right { display: flex; align-items: center; gap: 8px; }
.adv6-hud-right { margin-left: auto; }
.adv6-chip { height: clamp(44px, 4.6vw, 58px); padding: 0 clamp(10px, 1.2vw, 18px); border-radius: 999px; border: 4px solid rgba(255,255,255,.96);
  background: linear-gradient(180deg, #ffffff, #eaf6ff); color: #2f5c86; font-weight: 900; font-size: clamp(15px, 1.5vw, 22px);
  box-shadow: 0 4px 0 rgba(60, 100, 140, .28), 0 6px 14px rgba(0,0,0,.14); display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.adv6-chip:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(60, 100, 140, .28); }
.adv6-chip.icon { width: clamp(44px, 4.6vw, 58px); padding: 0; justify-content: center; font-size: clamp(22px, 2.3vw, 30px); }
.adv6-chip small { font-size: .72em; color: #b56a00; font-weight: 900; }
.adv6-zone-pill { position: absolute; left: 50%; transform: translateX(-50%); top: calc(8px + env(safe-area-inset-top, 0px)); height: clamp(46px, 4.8vw, 60px); padding: 0 clamp(18px, 2vw, 30px);
  border-radius: 999px; background: rgba(255, 252, 240, .94); border: 4px solid #fff; box-shadow: 0 5px 0 rgba(120, 90, 40, .26), 0 8px 18px rgba(0,0,0,.16);
  display: inline-flex; align-items: center; gap: 8px; font-weight: 900; font-size: clamp(19px, 2vw, 28px); color: #6a4200; }
.adv6-zone-pill .zp-emoji { font-size: 1.25em; line-height: 1; }

.adv6-zone-badges { position: absolute; right: 12px; top: calc(82px + env(safe-area-inset-top, 0px)); z-index: 25; display: flex; flex-direction: column; gap: 8px; align-items: flex-end; }
.adv6-zone-mission { height: clamp(44px, 4.4vw, 56px); padding: 0 18px; border-radius: 999px; border: 4px solid #fff; font-weight: 900; font-size: clamp(15px, 1.5vw, 21px); color: #fff;
  background: linear-gradient(180deg, #ffc36b, #f08a1c); box-shadow: 0 4px 0 rgba(160, 90, 0, .4), 0 6px 14px rgba(0,0,0,.18); }
.adv6-zone-mission:active { transform: translateY(3px); }

.adv6-arrow { position: absolute; top: 50%; transform: translateY(-50%); z-index: 25; width: clamp(52px, 5vw, 70px); height: clamp(52px, 5vw, 70px); border-radius: 50%;
  border: 4px solid rgba(255,255,255,.95); background: rgba(255, 252, 240, .82); color: #7a4a00; font-size: clamp(24px, 2.4vw, 34px); font-weight: 900;
  box-shadow: 0 4px 0 rgba(110, 80, 30, .3), 0 6px 14px rgba(0,0,0,.16); display: flex; align-items: center; justify-content: center; }
.adv6-arrow.left { left: 12px; } .adv6-arrow.right { right: 12px; }
.adv6-arrow:active { transform: translateY(-50%) scale(.94); }

.adv6-near-act { position: absolute; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%) translateY(10px) scale(.9); z-index: 26;
  width: clamp(92px, 8.6vw, 122px); height: clamp(92px, 8.6vw, 122px); border-radius: 50%; border: 5px solid rgba(255,255,255,.96);
  background: radial-gradient(circle at 35% 30%, #ffe08a, #ff9a2e); color: #6a3a00; font-weight: 900; font-size: clamp(14px, 1.3vw, 18px);
  display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.05;
  box-shadow: 0 6px 0 rgba(180, 100, 0, .5), 0 8px 20px rgba(0,0,0,.2); opacity: 0; pointer-events: none; transition: opacity .18s, transform .18s; }
.adv6-near-act.show { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); pointer-events: auto; animation: adv6NearPulse 1.5s ease-in-out infinite; }
.adv6-near-act:active { transform: translateX(-50%) translateY(0) scale(.94); }
.adv6-near-act .na-emoji { font-size: clamp(30px, 3vw, 42px); line-height: 1.05; }
@keyframes adv6NearPulse { 0%, 100% { box-shadow: 0 6px 0 rgba(180, 100, 0, .5), 0 0 0 0 rgba(255, 190, 70, .55); } 50% { box-shadow: 0 6px 0 rgba(180, 100, 0, .5), 0 0 0 14px rgba(255, 190, 70, 0); } }

.adv6-toast { position: absolute; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%) translateY(8px); z-index: 24; padding: 10px 24px; border-radius: 999px;
  background: rgba(255, 252, 240, .95); border: 3px solid #ffe0a8; font-weight: 900; font-size: clamp(15px, 1.4vw, 20px); color: #6a4200; box-shadow: 0 4px 14px rgba(0,0,0,.18);
  opacity: 0; transition: opacity .2s, transform .2s; pointer-events: none; white-space: nowrap; }
.adv6-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

.adv6-overlay { position: absolute; inset: 0; z-index: 40; display: none; align-items: center; justify-content: center; background: rgba(20, 40, 50, .42); backdrop-filter: blur(2px); }
.adv6-overlay.show { display: flex; }
.adv6-map-card { width: min(94vw, 1180px); max-height: 92vh; border-radius: 26px; background: #fff9e8; border: 5px solid #fff; box-shadow: 0 12px 34px rgba(0,0,0,.3); padding: 10px 12px 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; }
.adv6-map-head { display: flex; align-items: center; justify-content: space-between; padding: 0 6px; }
.adv6-map-head b { font-size: clamp(20px, 2.2vw, 30px); color: #2f5c86; font-weight: 900; }
.adv6-map-close { width: 46px; height: 46px; border-radius: 50%; border: 4px solid #fff; background: linear-gradient(180deg, #ff9b8f, #e04545); color: #fff; font-size: 22px; font-weight: 900; box-shadow: 0 4px 0 rgba(120, 30, 30, .35); }
#adv6-map-canvas { width: 100%; aspect-ratio: 16 / 9; max-height: calc(92vh - 90px); display: block; border-radius: 18px; border: 4px solid #fff; box-shadow: 0 4px 14px rgba(0,0,0,.16); touch-action: manipulation; background: #59c9e6; }

.adv6-book-card { width: min(92vw, 900px); border-radius: 26px; background: #fff9e8; border: 5px solid #fff; box-shadow: 0 12px 34px rgba(0,0,0,.3); padding: 16px 18px 18px; box-sizing: border-box; }
.adv6-book-card h3 { margin: 0 0 10px; font-size: clamp(22px, 2.3vw, 32px); color: #2f5c86; font-weight: 900; text-align: center; }
.adv6-book-sum { text-align: center; font-weight: 900; color: #6a4200; font-size: clamp(16px, 1.6vw, 22px); margin-bottom: 10px; }
.adv6-book-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.adv6-book-zone { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 16px; background: #fff; border: 3px solid #ffe0a8; font-weight: 900; font-size: clamp(15px, 1.5vw, 20px); color: #6a4200; }
.adv6-book-zone.off { opacity: .45; filter: grayscale(.7); }
.adv6-book-zone .bz-emoji { font-size: 1.4em; }
.adv6-book-zone .bz-check { margin-left: auto; color: #2ea85a; }
.adv6-book-close { margin: 12px auto 0; display: block; height: 46px; padding: 0 26px; border-radius: 999px; border: 4px solid #fff; background: linear-gradient(180deg, #7cc4f4, #3b8fd8); color: #fff; font-weight: 900; font-size: 18px; box-shadow: 0 4px 0 rgba(20,70,120,.35); }
`;

function el(html) {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
}

export async function mountAdventureV6(root, ctx) {
  // 이전 스타일 정리 후 v6.3 낮은 시점 스타일 적용
  for (const sid of ['adv6-style', STYLE_ID]) { const old = document.getElementById(sid); if (old) old.remove(); }
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID; styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const meta0 = (ctx.storage.getMeta && ctx.storage.getMeta()) || {};
  const saved = meta0.adventureV6 || {};
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) { /* noop */ }
  if (muted) { try { setMinigameMuted(true); } catch (_) { /* noop */ } }

  const wrap = el(`<div class="adv6low-root" id="adv6low-root">
    <canvas id="adv6-canvas" aria-label="공룡섬 놀이 화면"></canvas>
    <div class="adv6-hud-top">
      <div class="adv6-hud-left">
        <button class="adv6-chip icon" id="adv6-home" type="button" aria-label="집으로">🏠</button>
        <button class="adv6-chip" id="adv6-missions" type="button" aria-label="미션 놀이터 열기">🎮 <span>미션</span> <small id="adv6-missions-n">⭐0/${MISSION_TOTAL}</small></button>
      </div>
      <div class="adv6-zone-pill" id="adv6-zone-pill"><span class="zp-emoji" id="adv6-zone-emoji">🌾</span><b id="adv6-zone-name">초원</b></div>
      <div class="adv6-hud-right">
        <button class="adv6-chip" id="adv6-book" type="button" aria-label="탐험 모음">🏆 <span id="adv6-book-n">0/6</span></button>
        <button class="adv6-chip" id="adv6-map" type="button" aria-label="공룡섬 지도 열기">🗺️ <span>지도</span></button>
        <button class="adv6-chip icon" id="adv6-sound" type="button" aria-label="소리 켜기 끄기">🔊</button>
      </div>
    </div>
    <div class="adv6-zone-badges"><button class="adv6-zone-mission" id="adv6-zone-mission" type="button">🏁 대결 🎮</button></div>
    <button class="adv6-arrow left" id="adv6-arrow-l" type="button" aria-label="이전 구역">◀</button>
    <button class="adv6-arrow right" id="adv6-arrow-r" type="button" aria-label="다음 구역">▶</button>
    <button class="adv6-near-act" id="adv6-near-act" type="button" aria-label="공룡에게 빵빵 인사하기" aria-hidden="true"><span class="na-emoji" aria-hidden="true">🦕</span><b>빵빵!</b></button>
    <div class="adv6-toast" id="adv6-toast"></div>
    <div class="adv6-overlay" id="adv6-map-overlay" aria-hidden="true">
      <div class="adv6-map-card" role="dialog" aria-label="공룡섬 지도">
        <div class="adv6-map-head"><b>🗺️ 공룡섬 지도</b><button class="adv6-map-close" id="adv6-map-close" type="button" aria-label="지도 닫기">✖</button></div>
        <canvas id="adv6-map-canvas" width="1280" height="720"></canvas>
      </div>
    </div>
    <div class="adv6-overlay" id="adv6-book-overlay" aria-hidden="true">
      <div class="adv6-book-card" role="dialog" aria-label="탐험 모음">
        <h3>🏆 탐험</h3>
        <div class="adv6-book-sum" id="adv6-book-sum"></div>
        <div class="adv6-book-grid" id="adv6-book-grid"></div>
        <button class="adv6-book-close" id="adv6-book-close" type="button">닫기</button>
      </div>
    </div>
  </div>`);
  root.appendChild(wrap);

  const $ = (s) => wrap.querySelector(s);
  const canvas = $('#adv6-canvas');
  const zoneEmojiEl = $('#adv6-zone-emoji'), zoneNameEl = $('#adv6-zone-name');
  const missionBadgeEl = $('#adv6-zone-mission');
  const nearActBtn = $('#adv6-near-act');
  const toastEl = $('#adv6-toast');
  const mapOverlay = $('#adv6-map-overlay'), bookOverlay = $('#adv6-book-overlay');
  const mapCanvas = $('#adv6-map-canvas');

  let hub = null;
  let toastTimer = null;
  const showToast = (text, ms = 1300) => {
    toastEl.textContent = text; toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  };

  // ---------- 미니게임 허브 (19개 미션 원터치 · v6.3) ----------
  const updateMissionBadge = () => {
    if (!hub) return;
    const n = starTotal(hub.state);
    const eln = $('#adv6-missions-n');
    if (eln) eln.textContent = `⭐${n}/${MISSION_TOTAL}`;
    updateBookCount();
  };

  const engine = new LowAngleV6Engine(canvas, {
    muted,
    onEvent: (type, data) => {
      if (type === 'zone') { applyZoneUI(); saveMetaSoon(); }
      else if (type === 'zoneVisit') { saveMetaSoon(); updateBookCount(); }
      else if (type === 'arrive') { updateBookCount(); }
      else if (type === 'greet') { updateBookCount(); }
    },
  });
  // 저장된 구역(있으면)에서 시작
  const savedIdx = V6_ZONES.findIndex((z) => z.id === saved.zone);
  if (savedIdx >= 0) engine.zoneIdx = savedIdx;
  (saved.visited || []).forEach((zid) => { if (V6_ZONES.some((z) => z.id === zid)) engine.visited.add(zid); });

  try {
    hub = new MinigameHub({
      storage: ctx.storage,
      container: root,
      oneTouch: true,   // v6.3: 19개 미션 원터치 단순화 (본 경로 v4 는 기본 false 그대로)
      onOpenChange: (open) => {
        if (open) { engine.cancelPath(); engine.setPaused(true); closeMap(); closeBook(); }
        else { engine.setPaused(false); updateMissionBadge(); }
      },
    });
  } catch (err) { console.error('[minigames] 미니게임 허브를 만들지 못했어요', err); }

  // ---------- 구역 UI ----------
  let nearShown = false;
  function applyZoneUI() {
    const z = engine.zone;
    zoneEmojiEl.textContent = z.emoji; zoneNameEl.textContent = z.name;
    missionBadgeEl.innerHTML = `${ZONE_GAME_LABEL[z.game] || '🎮 미션'} 🎮`;
    missionBadgeEl.dataset.game = z.game;
    updateBookCount();
  }
  function updateBookCount() {
    const visited = engine.visited.size;
    const eln = $('#adv6-book-n');
    if (eln) eln.textContent = `${visited}/${V6_ZONES.length}`;
  }

  let saveTimer = null;
  function saveMetaSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const p = ctx.storage.updateMeta({ adventureV6: {
          zone: engine.zone.id, visited: [...engine.visited], taps: engine.tapCount, horns: engine.hornCount, updatedAt: Date.now(),
        } });
        if (p && p.catch) p.catch(() => {});
      } catch (_) { /* noop */ }
    }, 250);
  }

  // ---------- 🗺️ 전체 공룡섬 지도 ----------
  let mapMarkers = [];   // [{id, x, y, r}] design 좌표(1280×720)
  let mapOpen = false;
  const MX = (wx) => (wx / 2400) * 1280, MY = (wz) => (wz / 1600) * 720;

  function drawIslandMap() {
    const c = mapCanvas, g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    // 바다
    const sg = g.createLinearGradient(0, 0, 1280, 720);
    sg.addColorStop(0, '#8fe3f2'); sg.addColorStop(0.5, '#4cc0e0'); sg.addColorStop(1, '#1d93c8');
    g.fillStyle = sg; g.fillRect(0, 0, 1280, 720);
    // 잔물결
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
    for (let i = 0; i < 26; i++) { const x = (i * 173) % 1280, y = (i * 97) % 720; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 22, y - 6, x + 44, y); g.stroke(); }
    // 섬 육지 (둥근 유기적 섬)
    g.save();
    g.beginPath();
    g.moveTo(MX(70), MY(760));
    g.quadraticCurveTo(MX(60), MY(360), MX(420), MY(250));
    g.quadraticCurveTo(MX(900), MY(170), MX(1420), MY(250));
    g.quadraticCurveTo(MX(1960), MY(300), MX(2090), MY(700));
    g.quadraticCurveTo(MX(2160), MY(1120), MX(1780), MY(1520));
    g.quadraticCurveTo(MX(1240), MY(1620), MX(760), MY(1540));
    g.quadraticCurveTo(MX(200), MY(1480), MX(70), MY(760));
    g.closePath();
    const lg = g.createLinearGradient(0, 100, 0, 700);
    lg.addColorStop(0, '#8fd872'); lg.addColorStop(1, '#6fc35a');
    g.fillStyle = lg; g.fill();
    g.strokeStyle = '#f0dca8'; g.lineWidth = 16; g.stroke();
    g.clip();
    // 바이옴
    const biome = (wx, wz, rw, rz, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(MX(wx), MY(wz), rw, rz, 0, 0, Math.PI * 2); g.fill(); };
    biome(360, 900, 230, 180, 'rgba(24,96,42,0.55)');       // 정글
    biome(1230, 1320, 290, 150, 'rgba(226,240,132,0.75)');  // 초원
    biome(1215, 410, 230, 90, 'rgba(150,146,132,0.9)');     // 바위산/동굴
    biome(1850, 480, 200, 110, 'rgba(230,208,162,0.96)');   // 화석 발굴지
    biome(540, 420, 180, 110, 'rgba(120,200,170,0.55)');    // 폭포 계곡
    // 모래사장(동쪽 해안)
    g.beginPath();
    for (let z = 200; z <= 1600; z += 80) { const x = shoreX(z) - 165; if (z === 200) g.moveTo(MX(x), MY(z)); else g.lineTo(MX(x), MY(z)); }
    for (let z = 1600; z >= 200; z -= 80) g.lineTo(MX(shoreX(z) + 6), MY(z));
    g.closePath(); g.fillStyle = '#f4e0a4'; g.fill();
    // 강
    g.strokeStyle = '#55cfd3'; g.lineWidth = 16; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); RIVER.pts.forEach((p, i) => { if (i === 0) g.moveTo(MX(p[0]), MY(p[1])); else g.lineTo(MX(p[0]), MY(p[1])); }); g.stroke();
    // 도로 (흙길·자갈길·모래길)
    const RC = { dirt: '#d9a86a', gravel: '#c2b69f', sandroad: '#f7e3ab' };
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const road of ROADS) {
      g.beginPath(); road.pts.forEach((p, i) => { if (i === 0) g.moveTo(MX(p[0]), MY(p[1])); else g.lineTo(MX(p[0]), MY(p[1])); });
      g.strokeStyle = 'rgba(90,60,25,0.5)'; g.lineWidth = Math.max(4, road.width * 0.11) + 3; g.stroke();
      g.strokeStyle = RC[road.kind] || '#d9a86a'; g.lineWidth = Math.max(4, road.width * 0.11); g.stroke();
    }
    // 캠프
    g.fillStyle = '#ecd9ae'; g.beginPath(); g.arc(MX(CAMP.x), MY(CAMP.z), 16, 0, Math.PI * 2); g.fill();
    for (const b of BUILDINGS) { g.fillStyle = b.id === 'hospital' ? '#ff6b6b' : b.id === 'garage' ? '#c98a3a' : b.id === 'fire' ? '#e0352b' : '#3d8ee0'; g.beginPath(); g.arc(MX(b.x), MY(b.z), 6, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // 구역 핀 6개
    mapMarkers = [];
    for (const z of V6_ZONES) {
      const x = MX(z.map.x), y = MY(z.map.z), cur = z.id === engine.zone.id;
      mapMarkers.push({ id: z.id, x, y, r: 62 });
      g.save();
      if (cur) { g.strokeStyle = '#ffd23c'; g.lineWidth = 10; g.beginPath(); g.arc(x, y, 46, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = cur ? '#fff3c4' : 'rgba(255,255,255,0.96)';
      g.strokeStyle = cur ? '#f0a200' : '#8fc4e8'; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, 36, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = '40px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(z.emoji, x, y + 2);
      // 이름표
      g.font = '900 24px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      const tw = Math.max(70, g.measureText(z.name).width + 26);
      const bx = Math.min(1280 - tw - 6, Math.max(6, x - tw / 2)), by = Math.min(720 - 40, y + 44);
      g.fillStyle = cur ? '#fff7d6' : 'rgba(255,255,255,0.95)'; g.strokeStyle = cur ? '#f0a200' : '#b8d8ee'; g.lineWidth = 4;
      g.beginPath(); g.roundRect ? g.roundRect(bx, by, tw, 34, 17) : g.rect(bx, by, tw, 34); g.fill(); g.stroke();
      g.fillStyle = '#5a3a1e'; g.fillText(z.name, bx + tw / 2, by + 18);
      g.restore();
    }
    // 안내 띠
    g.save();
    g.fillStyle = 'rgba(255,252,240,0.92)'; g.strokeStyle = '#fff'; g.lineWidth = 4;
    g.beginPath(); g.roundRect ? g.roundRect(380, 12, 520, 46, 23) : g.rect(380, 12, 520, 46); g.fill(); g.stroke();
    g.fillStyle = '#5a3a1e'; g.font = '900 24px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('가고 싶은 곳을 콕!', 640, 36);
    g.restore();
  }

  function openMap() {
    if (!engine) return;
    mapOpen = true;
    drawIslandMap();
    mapOverlay.classList.add('show'); mapOverlay.setAttribute('aria-hidden', 'false');
    engine.setPaused(true);
    playTick();
  }
  function closeMap() {
    if (!mapOpen) return;
    mapOpen = false;
    mapOverlay.classList.remove('show'); mapOverlay.setAttribute('aria-hidden', 'true');
    engine.setPaused(!!(hub && hub.isOpen));
  }
  function mapPick(ev) {
    const r = mapCanvas.getBoundingClientRect();
    const dx = ((ev.clientX - r.left) / r.width) * 1280;
    const dy = ((ev.clientY - r.top) / r.height) * 720;
    let best = null, bd = Infinity;
    for (const m of mapMarkers) { const d = Math.hypot(dx - m.x, dy - m.y); if (d < bd) { bd = d; best = m; } }
    if (best && bd <= 74) { closeMap(); switchZone(best.id); }
  }
  mapCanvas.addEventListener('pointerdown', mapPick);
  $('#adv6-map').addEventListener('click', () => { if (mapOpen) closeMap(); else openMap(); });
  $('#adv6-map-close').addEventListener('click', closeMap);
  mapOverlay.addEventListener('pointerdown', (e) => { if (e.target === mapOverlay) closeMap(); });

  // ---------- 구역 이동 ----------
  function switchZone(id) {
    if (!V6_ZONES.some((z) => z.id === id) || id === engine.zone.id) return;
    playTick();
    engine.fadeToZone(id);
  }
  $('#adv6-arrow-l').addEventListener('click', () => { playTick(); engine.fadeToZone(V6_ZONES[(engine.zoneIdx - 1 + V6_ZONES.length) % V6_ZONES.length].id); });
  $('#adv6-arrow-r').addEventListener('click', () => { playTick(); engine.fadeToZone(V6_ZONES[(engine.zoneIdx + 1) % V6_ZONES.length].id); });

  // ---------- 🏆 탐험 모음 ----------
  let bookOpen = false;
  function openBook() {
    bookOpen = true;
    renderBook();
    bookOverlay.classList.add('show'); bookOverlay.setAttribute('aria-hidden', 'false');
    engine.setPaused(true);
  }
  function closeBook() {
    if (!bookOpen) return;
    bookOpen = false;
    bookOverlay.classList.remove('show'); bookOverlay.setAttribute('aria-hidden', 'true');
    engine.setPaused(!!(hub && hub.isOpen));
  }
  function renderBook() {
    const grid = $('#adv6-book-grid');
    const visited = engine.visited;
    grid.innerHTML = V6_ZONES.map((z) => {
      const on = visited.has(z.id);
      return `<div class="adv6-book-zone${on ? '' : ' off'}" data-zone="${z.id}"><span class="bz-emoji">${z.emoji}</span><b>${z.name}</b><span class="bz-check">${on ? '✅' : '☆'}</span></div>`;
    }).join('');
    const stars = hub ? starTotal(hub.state) : 0;
    $('#adv6-book-sum').textContent = `🗺️ 구역 ${visited.size}/${V6_ZONES.length} · 🎮 미션 ⭐ ${stars}/${MISSION_TOTAL}`;
  }
  $('#adv6-book').addEventListener('click', () => { playTick(); if (bookOpen) closeBook(); else openBook(); });
  $('#adv6-book-close').addEventListener('click', closeBook);
  bookOverlay.addEventListener('pointerdown', (e) => { if (e.target === bookOverlay) closeBook(); });

  // ---------- 상단 버튼 ----------
  $('#adv6-home').addEventListener('click', () => { playTick(); ctx.navigate('#/home'); });
  $('#adv6-missions').addEventListener('click', () => { playTick(); if (hub) hub.open(null); });
  missionBadgeEl.addEventListener('click', () => { playTick(); if (hub) hub.open(engine.zone.game); });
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

  // ---------- 캔버스 입력 ----------
  canvas.addEventListener('pointerdown', (e) => {
    if (engine.paused || mapOpen || bookOpen) return;
    if (e.cancelable) e.preventDefault();
    engine.unlockAudio && engine.unlockAudio();
    const p = engine.toDesign(e.clientX, e.clientY);
    engine.tapAt(p.x, p.y);
  });
  nearActBtn.addEventListener('pointerdown', (e) => { if (e.cancelable) e.preventDefault(); engine.horn(); });

  // ---------- 빵빵! 근접 버튼 자동 자리 (공룡 몸통을 가리지 않는 하단 자리) ----------
  let nearSlot = '';
  function placeNearAct() {
    const z = engine.dinoDist ? engine.dinoDist : null; void z;
    const st = engine.getState();
    let nearD = null, nd = NEAR_DINO_SHOW;
    for (const d of st.dinos) {
      const dd = Math.hypot((d.x - st.car.x) * DW, (d.y - st.car.y) * (690 - 336));
      if (dd < nd) { nd = dd; nearD = d; }
    }
    const near = !!nearD;
    if (near) {
      const W = window.innerWidth, H = window.innerHeight;
      const bw = nearActBtn.offsetWidth || 110, bh = nearActBtn.offsetHeight || 110;
      // v6.3: 가장 가까운 공룡뿐 아니라 화면의 모든 공룡 몸통(사각형)을 피한다 — btn 자리는 세 후보 중 '가장 여유 있는' 곳
      const rects = st.dinos.map((d) => {
        const tl = engine.designToClient(d.box.x0, d.box.y0), br = engine.designToClient(d.box.x1, d.box.y1);
        return { x0: tl.x, x1: br.x, y0: tl.y, y1: br.y };
      });
      const ct = engine.designToClient(st.car.box.x0, st.car.box.y0), cb2 = engine.designToClient(st.car.box.x1, st.car.box.y1);
      rects.push({ x0: ct.x - 6, x1: cb2.x + 6, y0: ct.y, y1: cb2.y + 10, car: true });
      const y = H - 26 - bh / 2;
      const cands = [{ k: 'c', x: W * 0.5 }, { k: 'l', x: W * 0.14 }, { k: 'r', x: W * 0.86 }];
      let best = cands[0], bsc = -1e9;
      for (const c of cands) {
        let minGap = 1e9;
        for (const rect of rects) {
          const dx = Math.max(rect.x0 - c.x, 0, c.x - rect.x1), dy = Math.max(rect.y0 - y, 0, y - rect.y1);
          const gap = Math.hypot(dx, dy) - bw / 2 - (rect.car ? 10 : 0);
          if (gap < minGap) minGap = gap;
        }
        const inView = c.x - bw / 2 >= 6 && c.x + bw / 2 <= W - 6;
        const sc = Math.min(minGap, 400) + (inView ? 0 : -1e6);
        if (sc > bsc) { bsc = sc; best = c; }
      }
      if (best.k !== nearSlot) {
        nearSlot = best.k;
        nearActBtn.style.left = Math.round(best.x) + 'px';
        nearActBtn.style.bottom = Math.round(H - y - bh / 2) + 'px';
        nearActBtn.dataset.slot = best.k;
      }
      nearActBtn.dataset.gap = String(Math.round(bsc));
    }
    if (near !== nearShown) {
      nearShown = near;
      nearActBtn.classList.toggle('show', near);
      nearActBtn.setAttribute('aria-hidden', String(!near));
    }
  }
  const hudTimer = setInterval(() => {
    if (engine.paused) return;
    placeNearAct();
  }, 120);

  // ---------- 엔진 시작 ----------
  const ready = await engine.loadAll();
  engine.start();
  applyZoneUI();
  engine.resize();
  updateMissionBadge();
  if (ready) {
    const z = engine.zone;
    showToast(`${z.emoji} ${z.name}!`, 1300);
    saveMetaSoon();
  }

  function destroy() {
    clearInterval(hudTimer);
    if (toastTimer) clearTimeout(toastTimer);
    if (saveTimer) clearTimeout(saveTimer);
    if (hub) { try { hub.destroy(); } catch (_) { /* noop */ } hub = null; }
    try { engine.dispose(); } catch (_) { /* noop */ }
    const st = document.getElementById(STYLE_ID); if (st) st.remove();
  }

  return {
    destroy,
    engine,
    get hub() { return hub; },
    get minigames() { return hub; },
    openMap, closeMap, openBook, closeBook, switchZone: (id) => switchZone(id),
    getState: () => ({ ...engine.getState(), mapOpen, bookOpen }),
  };
}
