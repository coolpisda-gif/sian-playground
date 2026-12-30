// GAME 02 v6 — 새 공룡섬 자연지형 맵 테스트 화면 (#/adventure-v6-island)
// v4.1 화면(adventure-v4.js)을 복사해 v6 엔진·월드(v6)와 독립 저장 키(meta.adventureV6)만 사용합니다. 본 경로(v4·v5.2.0) 저장 데이터는 건드리지 않습니다.
// 기존 GAME 01/02(v3)/03 은 건드리지 않고, 이 화면 + src/games/adventure-v4/ 만 추가됩니다.
// v4.1: 민호님 피드백 7가지 + 아이디어 5가지
//   - 자동차 점프 SVG 아이콘 · 건물 상호작용 배지 · 별 10개 축하 오버레이 · 연구소 만난 공룡 스티커판
//   - 디버그 모드(?debug=1) · 태블릿 가로모드 HUD 여백 미세 조정
import { playTick } from '../core/audio.js';
import { AdventureV6Engine, parseDebugFlag } from '../games/adventure-v4/engineV6.js';
import { STAR_TOTAL, zoneFor, DINO_DEFS, ZONE_TOTAL, EGGS, EXHIBIT_MAX, V6_ZONE_GAME, ZONES } from '../games/adventure-v4/worldDataV6.js';
// v5.0: 4대 미니게임 19미션 허브 (meta.minigames 독립 저장 · 공룡 집/다리/꾸미기 영구 반영)
import { MinigameHub } from '../games/minigames/hub.js';
import { gameDef, starTotal, MISSION_TOTAL, MISSION_DEFS, GAME_DEFS, missionsOfGame } from '../games/minigames/data.js';
// v5.1: GAME 01 색칠한 공룡 전시대(IndexedDB dinos) · 짧은 한국어 안내 음성(무료 TTS)
import { DINOS } from '../data.js';
import { sayVoice as sayMgVoice, unlockMinigameAudio } from '../games/minigames/audio.js';

const MUTE_KEY = 'sian:adventure-v4-muted';
const STYLE_ID = 'adv6-style';

// 점프 버튼 아이콘: 캥거루 → 귀여운 자동차 점프 SVG (통통 튀는 미니카 + 위쪽 화살표)
const JUMP_CAR_SVG = `
<svg class="adv4-jump-svg" viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">
  <path d="M32 3 L45 19 H38 V29 H26 V19 H19 Z" fill="#ffffff" stroke="rgba(120,40,140,.45)" stroke-width="2" stroke-linejoin="round"/>
  <path d="M10 41 Q11 31 20 30 L24 30 Q27 21 35 23 Q43 24 45 30 L50 31 Q55 33 55 41 Z" fill="#ffe066" stroke="rgba(120,40,140,.5)" stroke-width="2.2" stroke-linejoin="round"/>
  <rect x="7" y="39" width="50" height="12" rx="6" fill="#ffd23c" stroke="rgba(120,40,140,.5)" stroke-width="2.2"/>
  <path d="M27 25 Q32 22 40 27 L43 31 H25 Z" fill="#8fe0ff" stroke="rgba(60,90,130,.5)" stroke-width="1.6" stroke-linejoin="round"/>
  <circle cx="19" cy="52" r="7" fill="#4a2f6a" stroke="#ffffff" stroke-width="2"/>
  <circle cx="19" cy="52" r="2.6" fill="#ffffff"/>
  <circle cx="45" cy="52" r="7" fill="#4a2f6a" stroke="#ffffff" stroke-width="2"/>
  <circle cx="45" cy="52" r="2.6" fill="#ffffff"/>
  <path d="M3 44 L1 40 M61 44 L63 40" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>
</svg>`;

const STYLE_TEXT = `
.adv4-jump {
  width: clamp(92px, 8.4vw, 122px); height: clamp(92px, 8.4vw, 122px);
  border-radius: 50%; border: 5px solid rgba(255, 255, 255, .9);
  background: radial-gradient(circle at 36% 30%, rgba(255, 176, 228, .95), rgba(198, 92, 222, .86));
  color: #fff; cursor: pointer; font-family: inherit; font-weight: 900;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0;
  font-size: clamp(14px, 1.25vw, 18px);
  text-shadow: 0 3px 6px rgba(0, 0, 0, .3);
  box-shadow: 0 6px 0 rgba(120, 40, 140, .35), 0 8px 22px rgba(0, 0, 0, .2);
  transition: transform .06s, filter .06s; touch-action: none; backdrop-filter: blur(3px);
  padding: 0;
}
.adv4-jump .adv4-jump-icon { width: clamp(36px, 3.3vw, 46px); height: clamp(36px, 3.3vw, 46px); display: block; line-height: 0; }
.adv4-jump .adv4-jump-svg { width: 100%; height: 100%; display: block; }
.adv4-jump b { margin-top: -2px; letter-spacing: -.01em; }
.adv4-jump.pressed, .adv4-jump:active {
  transform: translateY(4px) scale(.95); filter: brightness(1.12);
  box-shadow: 0 2px 0 rgba(120, 40, 140, .35);
}
.adv-buttons-left .adv-turn { width: clamp(92px, 8.4vw, 122px); height: clamp(92px, 8.4vw, 122px); font-size: clamp(34px, 3.4vw, 50px); }
.adv-buttons-left { gap: 10px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); left: calc(16px + env(safe-area-inset-left, 0px)); }
.adv-buttons-right { gap: 10px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); right: calc(16px + env(safe-area-inset-right, 0px)); }
.adv-pad-col .adv-round { width: clamp(90px, 8.2vw, 118px); height: clamp(90px, 8.2vw, 118px); font-size: clamp(34px, 3.4vw, 48px); }
.adv-horn { width: clamp(98px, 9vw, 128px); height: clamp(98px, 9vw, 128px); }

/* v4.1: 건물 앞 반응 구역 안내 배지 (탭해서 상호작용) */
.adv4-building-badge {
  position: absolute; left: 50%; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%) translateY(8px);
  z-index: 7; pointer-events: auto; cursor: pointer;
  border: 3px solid rgba(255,255,255,.95); border-radius: 999px;
  background: linear-gradient(180deg, rgba(255,250,235,.97), rgba(255,232,190,.95));
  color: #5a3a1e; font-family: inherit; font-weight: 900; font-size: clamp(13px, 1.15vw, 17px);
  padding: 9px 20px; box-shadow: 0 5px 0 rgba(150,90,30,.35), 0 8px 18px rgba(0,0,0,.18);
  opacity: 0; pointer-events: none; transition: opacity .18s, transform .18s; white-space: nowrap;
}
.adv4-building-badge.show { opacity: 1; transform: translateX(-50%) translateY(0); pointer-events: auto; }
.adv4-building-badge:active { transform: translateX(-50%) translateY(3px) scale(.97); }
.adv4-building-badge small { display: inline-block; margin-left: 6px; font-size: .82em; color: #a2672a; font-weight: 800; }

/* v4.1: 숨은 알 톡! 팝 */
.adv4-egg-pop {
  position: absolute; left: 50%; top: 34%; transform: translate(-50%, -50%) scale(.6);
  z-index: 8; font-weight: 900; font-size: clamp(26px, 3vw, 40px); color: #fff7c2;
  text-shadow: 0 3px 0 rgba(150,90,0,.6), 0 0 18px rgba(255,220,90,.85);
  opacity: 0; pointer-events: none;
}
.adv4-egg-pop.show { animation: advEggPop 1.05s cubic-bezier(.2, 1.6, .4, 1) both; }
@keyframes advEggPop {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.5) rotate(-8deg); }
  25% { opacity: 1; transform: translate(-50%, -58%) scale(1.15) rotate(4deg); }
  70% { opacity: 1; transform: translate(-50%, -66%) scale(1) rotate(0); }
  100% { opacity: 0; transform: translate(-50%, -80%) scale(.95); }
}

/* v4.1: 별 10개 축하 보상 오버레이 (폭죽 캔버스는 엔진이 그림) */
.adv4-celebrate {
  position: absolute; inset: 0; z-index: 9; display: flex; align-items: center; justify-content: center;
  pointer-events: none; opacity: 0; transition: opacity .25s;
}
.adv4-celebrate.show { opacity: 1; pointer-events: auto; }
.adv4-celebrate-card {
  pointer-events: auto; text-align: center; padding: clamp(18px, 2.2vw, 30px) clamp(26px, 3.6vw, 52px);
  border-radius: 32px; border: 5px solid rgba(255,255,255,.96);
  background: linear-gradient(180deg, rgba(255,248,225,.97), rgba(255,224,160,.96));
  box-shadow: 0 12px 0 rgba(190,110,20,.35), 0 20px 46px rgba(0,0,0,.32);
  animation: advCelebrateIn .55s cubic-bezier(.2, 1.5, .4, 1) both;
  max-width: min(720px, 86vw);
}
@keyframes advCelebrateIn { 0% { transform: scale(.6) translateY(20px); opacity: 0; } 100% { transform: scale(1) translateY(0); opacity: 1; } }
.adv4-celebrate-emoji { font-size: clamp(30px, 3.4vw, 46px); letter-spacing: .1em; margin-bottom: 4px; }
.adv4-celebrate-card h2 { margin: 0 0 6px; font-size: clamp(24px, 2.8vw, 38px); font-weight: 900; color: #d2600a; }
.adv4-celebrate-card p { margin: 0 0 14px; font-size: clamp(15px, 1.5vw, 21px); font-weight: 800; color: #7a5a1a; }
.adv4-celebrate-card button {
  border: 3px solid #fff; border-radius: 999px; cursor: pointer; font-family: inherit; font-weight: 900;
  font-size: clamp(15px, 1.4vw, 19px); padding: 10px 26px; color: #fff;
  background: linear-gradient(180deg, #6fd08a, #2fa65a); box-shadow: 0 5px 0 rgba(20, 100, 50, .45);
}
.adv4-celebrate-card button:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(20, 100, 50, .45); }

/* v4.1: 공룡 연구소 — 만난 공룡 스티커판 오버레이 */
.adv4-lab-overlay {
  position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center;
  background: rgba(30, 45, 30, .35); opacity: 0; pointer-events: none; transition: opacity .2s;
}
.adv4-lab-overlay.show { opacity: 1; pointer-events: auto; }
.adv4-lab-card {
  width: min(640px, 88vw); max-height: 88vh; overflow: auto; border-radius: 26px; border: 5px solid #fff;
  background: linear-gradient(180deg, #fffbf0, #e9f6ff); padding: 18px 22px 16px;
  box-shadow: 0 12px 0 rgba(40,80,120,.3), 0 20px 44px rgba(0,0,0,.3);
  font-family: inherit; color: #27435a;
}
.adv4-lab-card h3 { margin: 0 0 8px; font-size: clamp(18px, 1.8vw, 24px); font-weight: 900; text-align: center; }
.adv4-stickers { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 8px 0 10px; }
.adv4-sticker {
  border-radius: 16px; border: 2.5px dashed #b8c9d6; background: rgba(255,255,255,.6);
  padding: 7px 4px 5px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 2px;
  filter: grayscale(1); opacity: .55;
}
.adv4-sticker.met { filter: none; opacity: 1; border: 2.5px solid #66c97d; background: #f2fff3; box-shadow: 0 3px 0 rgba(60,150,90,.25); }
.adv4-sticker .st-emoji { font-size: clamp(24px, 2.4vw, 34px); line-height: 1.1; }
.adv4-sticker .st-name { font-size: clamp(10px, .95vw, 13px); font-weight: 800; }
.adv4-sticker .st-mark { font-size: clamp(10px, .95vw, 12px); font-weight: 900; color: #3a9a58; }
.adv4-lab-stats { text-align: center; margin: 4px 0 12px; font-size: clamp(12px, 1.1vw, 15px); font-weight: 800; color: #4a6377; }
.adv4-lab-card button {
  display: block; margin: 0 auto; border: 3px solid #fff; border-radius: 999px; cursor: pointer; font-family: inherit;
  font-weight: 900; font-size: clamp(14px, 1.25vw, 17px); padding: 9px 26px; color: #fff;
  background: linear-gradient(180deg, #6fb7f0, #2f7fc6); box-shadow: 0 5px 0 rgba(20, 70, 130, .45);
}
.adv4-lab-card button:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(20, 70, 130, .45); }

/* v5.0: 🎮 미션 허브 버튼 · 구역별 미니게임 바로 열기 배지 */
.adv4-mission-chip {
  background: linear-gradient(180deg, #ffefb0, #ffc24a); color: #6a4200; border-color: #fff;
  box-shadow: 0 3px 0 rgba(150, 90, 0, .4), 0 4px 14px rgba(0, 0, 0, .16);
}
.adv4-mission-chip small { font-size: .82em; font-weight: 900; color: #a85a00; margin-left: 2px; }
.adv4-mission-chip:active { transform: translateY(2px); }
.adv4-zone-mission {
  position: absolute; right: calc(14px + env(safe-area-inset-right, 0px)); top: calc(170px + env(safe-area-inset-top, 0px)); z-index: 7;
  border: 3px solid #fff; border-radius: 999px; padding: 9px 18px;
  background: linear-gradient(180deg, #d4f7dc, #7fd48f); color: #1f5a32;
  font-family: inherit; font-weight: 900; font-size: clamp(13px, 1.15vw, 17px);
  box-shadow: 0 5px 0 rgba(30, 90, 50, .35), 0 8px 18px rgba(0, 0, 0, .18);
  cursor: pointer; white-space: nowrap; visibility: hidden; opacity: 0; transform: translateY(6px);
  transition: opacity .18s, transform .18s, visibility .18s;
}
.adv4-zone-mission.show { visibility: visible; opacity: 1; transform: translateY(0); }
.adv4-zone-mission:active { transform: translateY(3px); }
@media (max-width: 900px) { .adv4-zone-mission { top: calc(138px + env(safe-area-inset-top, 0px)); padding: 7px 12px; } }

/* v5.1: 숨겨진 축하 카드가 캔버스 가운데 탭을 막지 않도록 — 보일 때만 포인트 이벤트 받음 */
.adv4-celebrate-card { pointer-events: none; }
.adv4-celebrate.show .adv4-celebrate-card { pointer-events: auto; }

/* v5.1: 📖 스티커 도감 버튼 · 팝업 (미션 19 · 별 10 · 알 3 · 색칠 공룡) */
.adv4-book-chip {
  background: linear-gradient(180deg, #e7f2ff, #a9d4ff); color: #1f4a7a; border-color: #fff;
  box-shadow: 0 3px 0 rgba(30, 80, 140, .35), 0 4px 14px rgba(0, 0, 0, .16);
}
.adv4-book-chip small { font-size: .82em; font-weight: 900; color: #2f6aa8; margin-left: 2px; }
.adv4-book-chip:active { transform: translateY(2px); }
.adv4-book-overlay {
  position: absolute; inset: 0; z-index: 11; display: flex; align-items: center; justify-content: center;
  background: rgba(24, 36, 54, .42); opacity: 0; pointer-events: none; transition: opacity .2s;
}
.adv4-book-overlay.show { opacity: 1; pointer-events: auto; }
.adv4-book-card {
  width: min(1080px, 94vw); max-height: 92vh; overflow: auto; border-radius: 28px; border: 5px solid #fff;
  background: linear-gradient(180deg, #fffdf4, #e9f6ff); padding: 16px 20px 14px;
  box-shadow: 0 12px 0 rgba(40, 80, 120, .3), 0 20px 44px rgba(0, 0, 0, .34);
  font-family: inherit; color: #27435a; box-sizing: border-box;
}
.adv4-book-card h3 { margin: 0 0 4px; font-size: clamp(20px, 2vw, 27px); font-weight: 900; text-align: center; color: #2f5c86; }
.adv4-book-sub { text-align: center; font-size: clamp(12px, 1.1vw, 15px); font-weight: 800; color: #5f7a90; margin-bottom: 8px; }
.adv4-book-crown {
  margin: 0 auto 10px; text-align: center; padding: 8px 18px; border-radius: 999px; width: fit-content;
  background: linear-gradient(180deg, #fff3b8, #ffd23c); border: 3px solid #fff; color: #7a4a00;
  font-weight: 900; font-size: clamp(14px, 1.3vw, 18px); box-shadow: 0 4px 0 rgba(170, 110, 0, .35);
}
.adv4-book-crown.locked { background: linear-gradient(180deg, #eef2f6, #d5dde6); color: #5a7188; box-shadow: none; }
.adv4-bk-sec { margin-bottom: 10px; }
.adv4-bk-sec h4 { margin: 6px 0 5px; font-size: clamp(13px, 1.25vw, 17px); font-weight: 900; color: #35587a; display: flex; align-items: center; gap: 8px; }
.adv4-bk-sec h4 small { font-weight: 800; color: #6d879c; font-size: .85em; }
.adv4-bk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(114px, 1fr)); gap: 7px; }
.adv4-bk-grid.stars { grid-template-columns: repeat(10, 1fr); }
.adv4-bk-grid.eggs { grid-template-columns: repeat(3, 1fr); max-width: 560px; }
.adv4-bk-grid.colored { grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); }
.adv4-bk-cell {
  border-radius: 14px; border: 2.5px dashed #d7dfe6; background: #fffdf8;
  padding: 6px 4px 5px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 1px;
  min-height: 56px; justify-content: center;
}
.adv4-bk-cell:not(.got) .c-emoji { filter: grayscale(1) brightness(1.25); opacity: .34; }
.adv4-bk-cell.got { border: 2.5px solid #66c97d; background: #f2fff3; box-shadow: 0 3px 0 rgba(60, 150, 90, .22); }
.adv4-bk-cell.star.got { border-color: #ffc83c; background: #fffbe2; box-shadow: 0 3px 0 rgba(190, 130, 10, .25); }
.adv4-bk-cell .c-emoji { font-size: clamp(20px, 1.9vw, 27px); line-height: 1.15; }
.adv4-bk-cell .c-name { font-size: clamp(10px, .92vw, 12.5px); font-weight: 800; line-height: 1.15; color: #6f8496; }
.adv4-bk-cell.got .c-name { color: #27435a; }
.adv4-bk-cell .c-mark { font-size: clamp(10px, .9vw, 12px); font-weight: 900; color: #3a9a58; }
.adv4-bk-cell:not(.got) .c-mark { color: #a9bccb; }
.adv4-bk-cell .c-id { font-size: clamp(9px, .8vw, 11px); font-weight: 900; color: #9fb2c2; }
.adv4-bk-cell img { max-width: 100%; height: 74px; object-fit: contain; display: block; }
.adv4-bk-empty { text-align: center; font-weight: 800; color: #7a6a4a; background: #fff8e2; border: 2px dashed #e9c97a; border-radius: 16px; padding: 10px; font-size: clamp(13px, 1.15vw, 16px); }
.adv4-book-btns { display: flex; justify-content: center; gap: 10px; margin-top: 6px; }
.adv4-book-card button.adv4-bk-close {
  display: block; border: 3px solid #fff; border-radius: 999px; cursor: pointer; font-family: inherit;
  font-weight: 900; font-size: clamp(14px, 1.25vw, 17px); padding: 9px 28px; color: #fff;
  background: linear-gradient(180deg, #6fb7f0, #2f7fc6); box-shadow: 0 5px 0 rgba(20, 70, 130, .45);
}
.adv4-book-card button.adv4-bk-close:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(20, 70, 130, .45); }
.adv4-book-card button.adv4-bk-coloring { background: linear-gradient(180deg, #8de8a0, #2ea85a); box-shadow: 0 5px 0 rgba(20, 100, 50, .45); }

/* 태블릿 가로모드 미세 조정 — 화면 중앙 시야를 가리지 않도록 */
@media (max-width: 900px) {
  .adv-buttons-left { gap: 8px; left: calc(10px + env(safe-area-inset-left, 0px)); bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
  .adv-buttons-right { gap: 8px; right: calc(10px + env(safe-area-inset-right, 0px)); bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
  .adv4-building-badge { bottom: calc(10px + env(safe-area-inset-bottom, 0px)); padding: 7px 14px; }
}
@media (min-width: 1600px) and (min-height: 1000px) {
  .adv-buttons-left { left: calc(22px + env(safe-area-inset-left, 0px)); bottom: calc(20px + env(safe-area-inset-bottom, 0px)); gap: 12px; }
  .adv-buttons-right { right: calc(22px + env(safe-area-inset-right, 0px)); bottom: calc(20px + env(safe-area-inset-bottom, 0px)); gap: 12px; }
  .adv-minimap-wrap { width: 136px; height: 136px; }
  .adv-minimap { width: 136px; height: 136px; }
  .adv-hud { padding: 12px 18px; }
}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = STYLE_TEXT;
  document.head.appendChild(st);
}

function stickerHTML(engine) {
  const met = new Set(engine ? engine.greetedIds : []);
  const cells = DINO_DEFS.map((d) => {
    const ok = met.has(d.id);
    return `<div class="adv4-sticker${ok ? ' met' : ''}" data-dino="${d.id}">
      <span class="st-emoji" aria-hidden="true">${d.emoji}</span>
      <span class="st-name">${d.name}</span>
      <span class="st-mark">${ok ? '✓ 만났어요!' : '아직 ···'}</span>
    </div>`;
  }).join('');
  return cells;
}

export async function mountAdventureV6(root, ctx) {
  ensureStyle();
  await ctx.storage.reloadMeta().catch(() => {});
  const meta0 = ctx.storage.getMeta();
  const adv0 = (meta0 && meta0.adventureV6) || {};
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
          <button class="adv-chip adv4-mission-chip" id="adv4-missions" type="button" aria-label="미니게임 미션 허브 열기">🎮 미션 <small id="adv4-missions-stars">⭐ 0/${MISSION_TOTAL}</small></button>
          <button class="adv-chip adv4-book-chip" id="adv4-book" type="button" aria-label="공룡 탐험 스티커 도감 열기">📖 도감 <small id="adv4-book-count">0/${MISSION_TOTAL + STAR_TOTAL + EGGS.length}</small></button>
          <div class="adv-zone" id="adv4-zone" aria-live="polite"><span id="adv4-zone-emoji">🏕️</span> <b id="adv4-zone-name">시작 캠프</b></div>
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
        <div class="adv4-egg-pop" id="adv4-egg-pop" aria-hidden="true">톡! 🐣</div>

        <button class="adv4-building-badge" id="adv4-building-badge" type="button" aria-live="polite"></button>
        <button class="adv4-zone-mission" id="adv4-zone-mission" type="button" aria-label="이 구역의 미니게임 바로 열기"></button>

        <div class="adv-buttons-left" aria-label="좌우 회전·점프 버튼">
          <button class="adv-round adv-turn" id="adv4-left" type="button" aria-label="왼쪽으로 회전"><span aria-hidden="true">◀</span></button>
          <button class="adv-round adv-turn" id="adv4-right" type="button" aria-label="오른쪽으로 회전"><span aria-hidden="true">▶</span></button>
          <button class="adv4-jump" id="adv4-jump" type="button" aria-label="점프"><span class="adv4-jump-icon" aria-hidden="true">${JUMP_CAR_SVG}</span><b>점프!</b></button>
        </div>
        <div class="adv-buttons-right" aria-label="전진 후진 경적 버튼">
          <div class="adv-pad-col">
            <button class="adv-round adv-fwd" id="adv4-forward" type="button" aria-label="앞으로 가기"><span aria-hidden="true">▲</span></button>
            <button class="adv-round adv-back" id="adv4-backward" type="button" aria-label="뒤로 가기"><span aria-hidden="true">▼</span></button>
          </div>
          <button class="adv-horn" id="adv4-horn" type="button" aria-label="빵빵 경적"><span aria-hidden="true">📯</span><b>빵빵!</b></button>
        </div>

        <div class="adv4-celebrate" id="adv4-celebrate" aria-hidden="true">
          <div class="adv4-celebrate-card" role="dialog" aria-label="별 10개 모두 모음 축하">
            <div class="adv4-celebrate-emoji" aria-hidden="true">🎉✨🌟⭐✨</div>
            <h2>별 10개를 모두 모았어!</h2>
            <p>시안아, 정말 멋지게 해냈어! 🎉</p>
            <button id="adv4-celebrate-ok" type="button">신나게 계속 놀기 🚗</button>
          </div>
        </div>

        <div class="adv4-lab-overlay" id="adv4-lab-overlay" aria-hidden="true">
          <div class="adv4-lab-card" role="dialog" aria-label="공룡 연구소 만난 공룡 스티커판">
            <h3>🔬 공룡 연구소 — 만난 공룡 스티커판</h3>
            <div class="adv4-stickers" id="adv4-stickers"></div>
            <p class="adv4-lab-stats" id="adv4-lab-stats"></p>
            <button id="adv4-lab-close" type="button">닫기 ✕</button>
          </div>
        </div>

        <div class="adv4-book-overlay" id="adv4-book-overlay" aria-hidden="true">
          <div class="adv4-book-card" role="dialog" aria-label="공룡 탐험 스티커 도감">
            <h3>📖 도감</h3>
            <div class="adv4-book-sub" id="adv4-book-sub"></div>
            <div class="adv4-book-crown locked" id="adv4-book-crown"></div>
            <div id="adv4-book-body"></div>
            <div class="adv4-book-btns">
              <button id="adv4-book-coloring" class="adv4-bk-close adv4-bk-coloring" type="button">🎨 색칠</button>
              <button id="adv4-book-close" class="adv4-bk-close" type="button">닫기 ✕</button>
            </div>
          </div>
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
  const eggPopEl = $('#adv4-egg-pop');
  const greetEl = $('#adv4-greet');
  const muteBtn = $('#adv4-mute');
  const stageEl = $('#adv4-stage');
  const canvas = $('#adv4-canvas');
  const minimapCanvas = $('#adv4-minimap');
  const badgeEl = $('#adv4-building-badge');
  const celebrateEl = $('#adv4-celebrate');
  const labOverlayEl = $('#adv4-lab-overlay');
  const stickersEl = $('#adv4-stickers');
  const labStatsEl = $('#adv4-lab-stats');
  // v5.1: 스티커 도감 버튼 · 팝업
  const bookBtn = $('#adv4-book');
  const bookCountEl = $('#adv4-book-count');
  const bookOverlayEl = $('#adv4-book-overlay');
  const bookSubEl = $('#adv4-book-sub');
  const bookCrownEl = $('#adv4-book-crown');
  const bookBodyEl = $('#adv4-book-body');

  // v5.1: GAME 01 공룡 색칠나라에서 완성한 색칠 공룡(IndexedDB dinos 저장본) → 공룡섬 전시대
  const dinoKo = {};
  for (const d of DINOS) dinoKo[d.id] = d.ko;
  let coloredDinos = [];
  try {
    const recs = (await ctx.storage.getAllDinos()) || {};
    coloredDinos = Object.values(recs)
      .filter((r) => r && r.completed && typeof r.completedPng === 'string' && r.completedPng.indexOf('data:image') === 0)
      .sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0))
      .slice(0, EXHIBIT_MAX)
      .map((r) => ({ id: r.id, name: dinoKo[r.id] || r.id, png: r.completedPng, colors: Array.isArray(r.colors) ? r.colors : [], completedAt: Number(r.completedAt) || 0 }));
  } catch (err) { coloredDinos = []; }

  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); try { fn(); } catch (err) { console.warn('[adventure-v4] 타이머 오류', err); } }, ms);
    timers.add(id);
    return id;
  };
  const clearTimers = () => { for (const id of timers) clearTimeout(id); timers.clear(); };

  let engine = null;
  let hub = null;
  let releaseHoldInputs = () => {};
  let hudTimer = null;
  let winUpHandler = null;
  let winBlurHandler = null;
  let visHandler = null;
  let badgeBuildingId = null;
  let badgeHideTimer = null;
  let celebrateHideTimer = null;
  let labAutoTimer = null;

  const showToast = (text, ms = 2000) => {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    later(() => toastEl.classList.remove('show'), ms);
  };
  const showGreet = (text) => { greetEl.textContent = text; greetEl.classList.add('show'); };
  const hideGreet = () => greetEl.classList.remove('show');

  const openLabBoard = (autoCloseMs = 0) => {
    if (!engine) return;
    stickersEl.innerHTML = stickerHTML(engine);
    const st = engine.getState();
    const met = engine.greetedIds.length;
    labStatsEl.textContent = `만난 공룡 ${met} / ${DINO_DEFS.length}  ·  모은 별 ${st.starsCollected} / ${STAR_TOTAL}  ·  탐험한 구역 ${st.visitedZones.length} / ${ZONE_TOTAL}  ·  깬 알 ${st.eggsHatched} / ${EGGS.length}`;
    labOverlayEl.classList.add('show');
    labOverlayEl.setAttribute('aria-hidden', 'false');
    if (labAutoTimer) { clearTimeout(labAutoTimer); timers.delete(labAutoTimer); labAutoTimer = null; }
    if (autoCloseMs > 0) {
      labAutoTimer = later(() => { labAutoTimer = null; closeLabBoard(); }, autoCloseMs);
    }
  };
  const closeLabBoard = () => {
    if (labAutoTimer) { clearTimeout(labAutoTimer); timers.delete(labAutoTimer); labAutoTimer = null; }
    labOverlayEl.classList.remove('show');
    labOverlayEl.setAttribute('aria-hidden', 'true');
  };
  // v5.1: 축하 오버레이 문구 — 별 10개 / 미션 19개 황금 왕관 두 가지
  const CELEB_TEXT = {
    stars: { emoji: '🎉✨🌟⭐✨', h2: '별 10개를 모두 모았어!', p: '시안아, 정말 멋지게 해냈어! 🎉' },
    crown: { emoji: '👑✨🎉👑✨', h2: '황금 왕관을 받았어요!', p: '시안아, 미션 19개를 모두 해냈어! 정말 대단해! 👑' },
  };
  const setCelebrateText = (kind) => {
    const t = CELEB_TEXT[kind] || CELEB_TEXT.stars;
    const em = celebrateEl.querySelector('.adv4-celebrate-emoji');
    const h2 = celebrateEl.querySelector('.adv4-celebrate-card h2');
    const p = celebrateEl.querySelector('.adv4-celebrate-card p');
    if (em) em.textContent = t.emoji;
    if (h2) h2.textContent = t.h2;
    if (p) p.textContent = t.p;
  };
  const showCelebrateOverlay = () => {
    closeLabBoard();
    hideGreet();
    toastEl.classList.remove('show');
    setCelebrateText('stars');
    celebrateEl.classList.add('show');
    celebrateEl.setAttribute('aria-hidden', 'false');
    if (celebrateHideTimer) { clearTimeout(celebrateHideTimer); timers.delete(celebrateHideTimer); }
    celebrateHideTimer = later(() => {
      celebrateEl.classList.remove('show');
      celebrateEl.setAttribute('aria-hidden', 'true');
    }, 6000);
  };
  // v5.1: 미션 19/19 황금 왕관 퍼레이드 축하 오버레이 + 음성
  function showCrownReward() {
    closeLabBoard();
    hideGreet();
    toastEl.classList.remove('show');
    setCelebrateText('crown');
    celebrateEl.classList.add('show');
    celebrateEl.setAttribute('aria-hidden', 'false');
    if (celebrateHideTimer) { clearTimeout(celebrateHideTimer); timers.delete(celebrateHideTimer); }
    celebrateHideTimer = later(() => {
      celebrateEl.classList.remove('show');
      celebrateEl.setAttribute('aria-hidden', 'true');
      setCelebrateText('stars');
    }, 6800);
    if (engine && !engine.muted) {
      try { sayMgVoice('와! 열아홉 개 미션을 모두 해냈어요! 황금 왕관을 받았어요!', { voiceKey: 'mg_crown', force: true }); } catch (_) { /* noop */ }
    }
  }

  // ========== v5.1: 공룡 탐험 스티커 도감 (미션 19 · 별 10 · 알 3 · 색칠 공룡) ==========
  let bookShown = false;
  const escHtml = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function renderBook() {
    if (!engine) return;
    const st = engine.getState();
    const mg = hub ? hub.state : { stars: {} };
    const starsDone = Object.keys((mg && mg.stars) || {}).length;
    const starSet = new Set(st.collectedStars || []);
    const hatched = new Set(st.hatchedEggs || []);
    const missionSecs = GAME_DEFS.map((g) => {
      const list = missionsOfGame(g.id);
      const done = list.filter((m) => mg.stars && mg.stars[m.id]).length;
      const cells = list.map((m) => {
        const got = !!(mg.stars && mg.stars[m.id]);
        return `<div class="adv4-bk-cell${got ? ' got' : ''}" data-mission="${m.id}">
          <span class="c-emoji" aria-hidden="true">${m.emoji}</span>
          <span class="c-name">${escHtml(m.word || m.short)}</span>
          <span class="c-mark">${got ? '⭐ 완성!' : '···'}</span>
        </div>`;
      }).join('');
      return `<div class="adv4-bk-sec" data-game="${g.id}">
        <h4>${g.emoji} ${escHtml(g.title)} <small>⭐ ${done}/${list.length}</small></h4>
        <div class="adv4-bk-grid">${cells}</div>
      </div>`;
    }).join('');
    const starCells = Array.from({ length: STAR_TOTAL }, (_, i) => i + 1).map((n) => {
      const got = starSet.has(n);
      return `<div class="adv4-bk-cell star${got ? ' got' : ''}" data-star="${n}"><span class="c-emoji" aria-hidden="true">⭐</span><span class="c-mark">${got ? '모음!' : '···'}</span></div>`;
    }).join('');
    const eggCells = EGGS.map((e) => {
      const got = hatched.has(e.id);
      return `<div class="adv4-bk-cell${got ? ' got' : ''}" data-egg="${e.id}"><span class="c-emoji" aria-hidden="true">🥚</span><span class="c-name">${escHtml(got ? e.baby : '알')}</span><span class="c-mark">${got ? '톡!' : '···'}</span></div>`;
    }).join('');
    const coloredCells = coloredDinos.length
      ? `<div class="adv4-bk-grid colored">${coloredDinos.map((d) => `<div class="adv4-bk-cell got" data-colored="${escHtml(d.id)}"><img src="${escHtml(d.png)}" alt="${escHtml(d.name)}" draggable="false"><span class="c-name">🎨 ${escHtml(d.name)}</span></div>`).join('')}</div>`
      : `<div class="adv4-bk-empty">🎨 색칠한 공룡 없어요!</div>`;
    bookSubEl.textContent = `미션 ${starsDone}/${MISSION_TOTAL} · 별 ${st.starsCollected}/${STAR_TOTAL} · 숨은 알 ${st.eggsHatched}/${EGGS.length} · 색칠한 공룡 ${coloredDinos.length}마리`;
    if (starsDone >= MISSION_TOTAL) {
      bookCrownEl.className = 'adv4-book-crown';
      bookCrownEl.textContent = '👑 황금 왕관 획득! 미션 19개를 모두 해냈어요!';
    } else {
      bookCrownEl.className = 'adv4-book-crown locked';
      bookCrownEl.textContent = `👑 미션 19개를 모두 해내면 황금 왕관을 받아요! (${starsDone}/${MISSION_TOTAL})`;
    }
    bookBodyEl.innerHTML = `${missionSecs}
      <div class="adv4-bk-sec"><h4>⭐ 황금 별 <small>${st.starsCollected}/${STAR_TOTAL}</small></h4><div class="adv4-bk-grid stars">${starCells}</div></div>
      <div class="adv4-bk-sec"><h4>🥚 숨은 공룡 알 <small>${st.eggsHatched}/${EGGS.length}</small></h4><div class="adv4-bk-grid eggs">${eggCells}</div></div>
      <div class="adv4-bk-sec"><h4>🎨 내가 색칠한 공룡 <small>${coloredDinos.length}마리</small></h4>${coloredCells}</div>`;
    if (bookCountEl) bookCountEl.textContent = `${starsDone + st.starsCollected + st.eggsHatched}/${MISSION_TOTAL + STAR_TOTAL + EGGS.length}`;
  }
  function openBook() { if (!engine) return; bookShown = true; renderBook(); bookOverlayEl.classList.add('show'); bookOverlayEl.setAttribute('aria-hidden', 'false'); }
  function closeBook() { bookShown = false; bookOverlayEl.classList.remove('show'); bookOverlayEl.setAttribute('aria-hidden', 'true'); }
  function updateBookCount() {
    if (!engine || !hub || !bookCountEl) return;
    const st = engine.getState();
    const t = `${starTotal(hub.state) + st.starsCollected + st.eggsHatched}/${MISSION_TOTAL + STAR_TOTAL + EGGS.length}`;
    if (bookCountEl.textContent !== t) bookCountEl.textContent = t;
  }
  const hideCelebrateOverlay = () => {
    if (celebrateHideTimer) { clearTimeout(celebrateHideTimer); timers.delete(celebrateHideTimer); celebrateHideTimer = null; }
    celebrateEl.classList.remove('show');
    celebrateEl.setAttribute('aria-hidden', 'true');
  };

  // 저장: meta.adventureV6 (v4 meta.adventureV4·v3 와 완전 별도) + 새 별만큼 meta.stars 합산
  const persist = async (adv, addStars) => {
    const meta = ctx.storage.getMeta();
    const patch = { adventureV6: adv };
    if (addStars) patch.stars = (Number(meta.stars) || 0) + addStars;
    await ctx.storage.updateMeta(patch).catch((err) => console.warn('[adventure-v4] 저장 실패', err && err.message));
  };

  const debugFlag = parseDebugFlag(location.search, location.hash) || window.__ADV4_DEBUG === true;

  // v5.0: 미니게임 허브 (같은 화면 위 오버레이 · 열려 있는 동안 공룡섬 엔진은 잠시 멈춤)
  const missionsBtn = $('#adv4-missions');
  const missionsStarsEl = $('#adv4-missions-stars');
  const zoneMissionBtn = $('#adv4-zone-mission');
  let zoneMissionGame = null;
  const updateMissionStarBadge = () => {
    if (!hub) return;
    const n = starTotal(hub.state);
    if (missionsStarsEl) missionsStarsEl.textContent = `⭐ ${n}/${MISSION_TOTAL}`;
  };
  try {
    hub = new MinigameHub({
      storage: ctx.storage,
      container: root,
      onOpenChange: (open) => {
        if (open) {
          releaseHoldInputs();
          closeBook();
          if (engine) { engine.clearInput(); engine.setPaused(true); }
        } else {
          if (engine) {
            engine.setMinigames(ctx.storage.getMeta().minigames);
            engine.setPaused(false);
          }
          updateMissionStarBadge();
          updateBookCount();
        }
      },
    });
    hub.onBuiltChange((mg) => { if (engine) engine.setMinigames(mg); });
    updateMissionStarBadge();
    missionsBtn.addEventListener('click', () => { playTick(); if (hub) hub.open(null); });
    zoneMissionBtn.addEventListener('click', () => {
      playTick();
      if (hub && zoneMissionGame) hub.open(zoneMissionGame);
    });
  } catch (err) {
    console.error('[minigames] 미니게임 허브를 만들지 못했어요', err);
  }

  try {
    engine = new AdventureV6Engine(canvas, {
      minimapCanvas,
      meta: meta0,
      muted,
      debug: debugFlag,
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
          if (data && data.tone === 'fanfare') hornPopEl.textContent = '빵빵! 🎺';
          else hornPopEl.textContent = '빵빵! 📣';
          later(() => hornPopEl.classList.remove('show'), 700);
        } else if (type === 'greet') {
          if (celebrateEl.classList.contains('show')) return; // 축하 배너가 떠 있는 동안은 인사 배너를 가리지 않음
          const emoji = data.emoji || (DINO_DEFS.find((d) => d.id === data.id) || {}).emoji || '🦕';
          showGreet(`👋 ${data.id ? emoji + ' ' : ''}${data.name || ''}: ${data.line || '안녕!'}`);
          later(() => { if (greetEl.textContent.includes(data.name || '안녕')) hideGreet(); }, 2600);
        } else if (type === 'greetEnd') {
          hideGreet();
        } else if (type === 'unstick') {
          showToast(data.message || '차가 끼어서 살짝 도와줬어요!', 2200);
        } else if (type === 'return') {
          showToast(data.message || '마지막 안전한 곳으로 돌아왔어요!', 1900);
        } else if (type === 'buildingZone') {
          if (data.enter) {
            badgeBuildingId = data.id;
            badgeEl.innerHTML = `${data.badge}<small>· 탭하기</small>`;
            badgeEl.classList.add('show');
            if (badgeHideTimer) { clearTimeout(badgeHideTimer); timers.delete(badgeHideTimer); badgeHideTimer = null; }
          } else {
            badgeBuildingId = null;
            badgeEl.classList.remove('show');
          }
        } else if (type === 'buildingInteract') {
          showToast(data.message || `${data.emoji || ''} ${data.name || ''} 반응!`, 1900);
          // 연구소: 들어가면 스티커판이 잠깐 열리고(4.2초 뒤 자동 닫힘), 배지 탭/경적이면 계속 열어 둠
          if (data.kind === 'lab') openLabBoard(data.source === 'near' ? 4200 : 0);
        } else if (type === 'eggWobble') {
          eggPopEl.textContent = '톡톡… 🥚';
          eggPopEl.classList.remove('show'); void eggPopEl.offsetWidth; eggPopEl.classList.add('show');
          later(() => eggPopEl.classList.remove('show'), 900);
        } else if (type === 'egg') {
          eggPopEl.textContent = '톡! 🐣';
          eggPopEl.classList.remove('show'); void eggPopEl.offsetWidth; eggPopEl.classList.add('show');
          later(() => eggPopEl.classList.remove('show'), 1050);
          showGreet(`🥚→${data.emoji} ${data.line || (data.baby + '가 인사해요!')}`);
          later(() => { if (greetEl.textContent.includes('🥚→')) hideGreet(); }, 3000);
        } else if (type === 'celebrate') {
          starCountEl.textContent = String(data.count);
          showCelebrateOverlay();
        } else if (type === 'crown') {
          // v5.1: 미션 19/19 황금 왕관 퍼레이드
          showCrownReward();
        } else if (type === 'exhibit') {
          // v5.1: 색칠한 공룡 전시대 — 탭/근접 시 기쁨 반응 + 이름 배너 + 짧은 음성
          if (!data) return;
          if (celebrateEl.classList.contains('show')) return;
          showGreet(`🎨 내가 칠한 ${data.name}! 정말 멋져요! 💖`);
          later(() => { if (greetEl.textContent.includes('내가 칠한')) hideGreet(); }, 2700);
          if (!engine.muted) {
            try { sayMgVoice(`우와! 시안이가 색칠한 ${data.name}이에요! 정말 멋져요!`, { voiceKey: 'mg_exhibit', force: true }); } catch (_) { /* noop */ }
          }
        } else if (type === 'zone') {
          showToast(`🗺️ 새 구역 발견: ${data.emoji} ${data.name} (${data.visited}/${data.total})`, 1700);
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
    // v5.1: GAME 01에서 완성한 색칠 공룡을 공룡섬 광장 전시대에 세워 줍니다 (없으면 귀여운 안내 이젤)
    engine.setColoredDinos(coloredDinos);
    // 저장된 19/19가 아직 미축하 상태였다면(예: 허브 완주 직후 화면 열림) 황금 왕관 축하를 띄움
    if (engine.paradeT > 0 && engine.lastParade) later(showCrownReward, 450);
    updateBookCount();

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
    releaseHoldInputs = releaseAllInputs;
    window.addEventListener('pointerup', winUpHandler);
    window.addEventListener('pointercancel', winUpHandler);
    window.addEventListener('blur', winBlurHandler);
    document.addEventListener('visibilitychange', visHandler);

    // ---- 경적 ----
    const hornBtn = $('#adv4-horn');
    hornBtn.addEventListener('pointerdown', () => { if (engine) engine.unlockAudio(); });
    hornBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (engine) { engine.unlockAudio(); engine.horn(); }
    });

    // ---- 건물 상호작용 배지 탭 ----
    badgeEl.addEventListener('click', (e) => {
      e.preventDefault();
      if (!engine) return;
      if (badgeBuildingId) { engine.unlockAudio(); engine.interactBuilding(badgeBuildingId, 'tap'); }
    });

    // ---- 축하 오버레이 닫기 ----
    $('#adv4-celebrate-ok').addEventListener('click', () => { playTick(); hideCelebrateOverlay(); });
    // ---- 연구소 스티커판 닫기 ----
    $('#adv4-lab-close').addEventListener('click', () => { playTick(); closeLabBoard(); });
    labOverlayEl.addEventListener('click', (e) => { if (e.target === labOverlayEl) closeLabBoard(); });

    // ---- v5.1: 📖 스티커 도감 ----
    if (bookBtn) bookBtn.addEventListener('click', (e) => { e.preventDefault(); playTick(); if (bookShown) closeBook(); else openBook(); });
    $('#adv4-book-close').addEventListener('click', (e) => { e.preventDefault(); playTick(); closeBook(); });
    bookOverlayEl.addEventListener('click', (e) => { if (e.target === bookOverlayEl) closeBook(); });
    $('#adv4-book-coloring').addEventListener('click', (e) => {
      e.preventDefault(); playTick();
      disposeEngine();
      ctx.navigate('#/select');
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
      // v6: 구역에 들어가면 그 구역의 미니게임 바로 열기 배지 (v6 전용 구역→게임 매핑)
      const gid = V6_ZONE_GAME[z.id] || null;
      if (gid !== zoneMissionGame) {
        zoneMissionGame = gid;
        if (gid) {
          const g = gameDef(gid);
          zoneMissionBtn.innerHTML = `${g.emoji} ${g.title} 열기 🎮`;
          zoneMissionBtn.classList.add('show');
        } else {
          zoneMissionBtn.classList.remove('show');
        }
      }
      updateBookCount();
      if (bookShown) { /* 도감을 열어 둔 동안에는 수치만 살짝 갱신 */ }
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
    closeBook();
    if (hub) { try { hub.destroy(); } catch (_) { /* noop */ } hub = null; }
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
    get hub() { return hub; },
    get minigames() { return hub; },
    destroy() {
      disposeEngine();
      try { ctx.audio.stop(); } catch (_) { /* noop */ }
    },
  };
}
