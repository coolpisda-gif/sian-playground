// v5.0 미니게임 허브 — 4대 미니게임 · 19미션 목록/별/체크 · 차량 6종 차고 · 미션 화면 · 완료 축하 · meta.minigames 저장
import {
  GAME_DEFS, MISSION_DEFS, MISSION_TOTAL, VEHICLES, missionDef, missionsOfGame, gameDef, vehicleDef,
  defaultMinigames, normalizeMinigames, starTotal, DINO_INFO, CATEGORY_VOICE,
} from './data.js';
import { loadMinigameAssets } from './assets.js';
import { sayVoice, playVoiceKey, playMissionVoice, playCelebrateMp3, sfx, unlockMinigameAudio, setMinigameMuted, isMinigameMuted, stopVoice } from './audio.js';
import { MISSION_CLASSES } from './missions/index.js';
// v6.3: 19개 미션 원터치 단순화(#/adventure-v6-island 전용 — hub 옵션 oneTouch=true 일 때만 사용, 본 경로 v5.2 는 기존 그대로)
// v8.1: 옵션 interactive=true — 19미션 직접 조작(rescue/build/versus/explore) 모드 (v5.2 경로 기본값 false 는 기존 그대로)
import { ONETOUCH_CLASSES, OT_VOICE_DIR } from './missions/onetouch.js';

const STYLE_ID = 'mg-style';

const STYLE_TEXT = `
.mg-root { position: fixed; inset: 0; z-index: 60; display: none; font-family: "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif; color: #3a2a1a; background: #eaf7ff; user-select: none; -webkit-user-select: none; }
.mg-root.open { display: block; }
.mg-root button { font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mg-hub { position: absolute; inset: 0; display: flex; flex-direction: column; padding: calc(12px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px)) calc(10px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px)); box-sizing: border-box; overflow: hidden;
  background: radial-gradient(circle at 18% 0%, #d9f1ff 0%, #f3fbff 42%, #fff6df 100%); }
.mg-hub-head { display: flex; align-items: center; gap: 12px; }
.mg-hub-head h1 { margin: 0; font-size: clamp(22px, 2.3vw, 34px); font-weight: 900; color: #2f5c86; letter-spacing: -.01em; flex: 1; text-align: center; }
.mg-hub-stars { display: inline-flex; align-items: center; gap: 6px; height: 46px; padding: 0 18px; border-radius: 999px; background: #fff; border: 3px solid #ffd76a;
  font-weight: 900; font-size: clamp(16px, 1.5vw, 21px); color: #b56a00; box-shadow: 0 4px 0 rgba(190,120,20,.25); white-space: nowrap; }
.mg-hub-stars b { font-size: 1.2em; color: #e07a00; }
.mg-round-btn { border: 3px solid rgba(255,255,255,.95); border-radius: 999px; height: 46px; padding: 0 18px; font-weight: 900; font-size: clamp(14px, 1.3vw, 18px);
  color: #fff; background: linear-gradient(180deg, #7cc4f4, #3b8fd8); box-shadow: 0 4px 0 rgba(20,70,120,.35); white-space: nowrap; }
.mg-round-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(20,70,120,.35); }
.mg-hub-intro { text-align: center; font-weight: 900; font-size: clamp(13px, 1.2vw, 18px); color: #5f7a90; margin: 2px 0 6px; }
.mg-games { flex: 1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; min-height: 0; min-width: 0; }
.mg-gamecol { display: flex; flex-direction: column; min-height: 0; min-width: 0; border-radius: 22px; padding: 8px; background: rgba(255,255,255,.72); border: 3px solid rgba(255,255,255,.95);
  box-shadow: 0 6px 0 rgba(90,120,150,.16), 0 10px 22px rgba(60,90,120,.12); }
.mg-gamecol.col-active { box-shadow: 0 0 0 4px #ffd23c, 0 6px 0 rgba(90,120,150,.16), 0 10px 22px rgba(60,90,120,.12); }
.mg-gamehead { display: flex; align-items: center; gap: 8px; padding: 4px 6px 8px; }
.mg-gamehead .g-emoji { width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 26px; background: var(--soft, #eef); }
.mg-gamehead .g-body { flex: 1; min-width: 0; }
.mg-gamehead h2 { margin: 0; font-size: clamp(15px, 1.45vw, 20px); font-weight: 900; color: var(--c, #333); line-height: 1.15; }
.mg-gamehead small { display: block; font-size: clamp(10px, .95vw, 13px); color: #6a7f90; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mg-gamehead .g-prog { font-size: clamp(11px, 1vw, 14px); font-weight: 900; color: #7a6a4a; background: #fff; border-radius: 999px; padding: 4px 9px; white-space: nowrap; border: 2px solid #ffe0a8; }
.mg-mlist { display: flex; flex-direction: column; gap: 7px; flex: 1; min-height: 0; }
/* v5.2: 미션 카드 = 큰 그림(m-pic) + 2~4글자 단어(m-word)만. 미션 코드·긴 문장 숨김 */
.mg-mcard { display: flex; align-items: center; gap: clamp(5px, .8vw, 10px); width: 100%; text-align: left; border-radius: 18px; padding: 5px 8px 5px 6px; border: 3px solid #fff;
  background: linear-gradient(180deg, #ffffff, #f2f8ff); box-shadow: 0 3px 0 rgba(70,110,150,.2); color: #30485e; flex: 1; min-height: 0; overflow: hidden; }
.mg-mcard:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(70,110,150,.2); }
.mg-mcard .m-pic { position: relative; flex: none; height: 100%; aspect-ratio: 1 / 1; max-width: 44%; border-radius: 14px; background: var(--soft, #def); display: flex; align-items: center; justify-content: center; overflow: hidden; }
.mg-mcard .m-img { width: 92%; height: 92%; object-fit: contain; display: block; pointer-events: none; }
.mg-mcard .m-emoji { position: absolute; right: 1px; bottom: 1px; font-size: clamp(15px, 1.7vw, 26px); line-height: 1; filter: drop-shadow(0 2px 2px rgba(0,0,0,.25)); }
.mg-mcard .m-word { flex: 1; min-width: 0; font-size: clamp(13px, 1.65vw, 27px); font-weight: 900; line-height: 1.05; color: #2f4860; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: -.03em; }
.mg-mcard .m-mark { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; flex: none; width: clamp(20px, 1.8vw, 30px); }
/* v5.1.1: 미완료 미션은 밝은 빈 별만 표시(초록 체크 없음), 완료된 미션에만 ⭐+✅ */
.mg-mcard .m-star { font-size: clamp(16px, 1.5vw, 22px); line-height: 1; }
.mg-mcard .m-star.empty { color: #ffb24d; opacity: .95; font-weight: 900; }
.mg-mcard .m-check { font-size: clamp(11px, 1vw, 15px); line-height: 1; }
.mg-mcard.done { border-color: #9ee3ac; background: linear-gradient(180deg, #f6fff7, #e2f9e6); box-shadow: 0 3px 0 rgba(50,140,80,.25); }

/* ---------- 미션 화면 ---------- */
.mg-mission { position: absolute; inset: 0; display: none; overflow: hidden; background: #22303a; }
.mg-mission.open { display: block; }
#mg-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.mg-top { position: absolute; left: 0; right: 0; top: 0; z-index: 5; display: flex; align-items: flex-start; gap: 10px; padding: calc(10px + env(safe-area-inset-top, 0px)) calc(14px + env(safe-area-inset-right, 0px)) 10px calc(14px + env(safe-area-inset-left, 0px)); pointer-events: none; }
.mg-top > * { pointer-events: auto; }
.mg-titlewrap { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: none; }
.mg-title { padding: 7px 22px; border-radius: 999px; background: rgba(255,255,255,.95); border: 3px solid #fff; box-shadow: 0 4px 0 rgba(80,60,30,.22), 0 6px 16px rgba(0,0,0,.16);
  font-weight: 900; font-size: clamp(16px, 1.7vw, 23px); color: #3a4a5c; white-space: nowrap; max-width: 72vw; overflow: hidden; text-overflow: ellipsis; }
.mg-progress-row { display: flex; align-items: center; gap: 8px; pointer-events: none; }
.mg-progress-track { width: clamp(180px, 22vw, 300px); height: 20px; border-radius: 999px; background: rgba(255,255,255,.82); border: 3px solid #fff; box-shadow: 0 3px 0 rgba(80,60,30,.18); overflow: hidden; }
.mg-progress-fill { height: 100%; width: 0%; border-radius: 999px; background: linear-gradient(90deg, #ffd23c, #ff9a2e); transition: width .25s ease; }
.mg-progress-label { min-width: 46px; text-align: left; font-weight: 900; font-size: clamp(14px, 1.3vw, 18px); color: #fff; text-shadow: 0 2px 4px rgba(0,0,0,.4); }
.mg-title .t-emoji { font-size: 1.5em; line-height: 1; }
.mg-title .t-word { font-weight: 900; letter-spacing: -.02em; }
.mg-top-right { display: flex; align-items: center; gap: 8px; }
.mg-voice-btn { width: clamp(46px, 4.4vw, 58px); height: clamp(46px, 4.4vw, 58px); border-radius: 50%; border: 4px solid #fff; padding: 0;
  background: radial-gradient(circle at 35% 28%, #ffe884, #ff9a2e); box-shadow: 0 4px 0 rgba(170, 110, 0, .4), 0 6px 14px rgba(0,0,0,.2);
  font-size: clamp(22px, 2.2vw, 30px); line-height: 1; display: inline-flex; align-items: center; justify-content: center; }
.mg-voice-btn:active { transform: translateY(3px) scale(.96); box-shadow: 0 1px 0 rgba(170,110,0,.4); }
.mg-voice-btn.ping { animation: mgVoicePing .45s ease; }
@keyframes mgVoicePing { 0% { transform: scale(1); } 40% { transform: scale(1.18); } 100% { transform: scale(1); } }
.mg-star-chip { display: inline-flex; align-items: center; gap: 4px; height: 46px; padding: 0 14px; border-radius: 999px; background: #fff; border: 3px solid #ffd76a; font-weight: 900; font-size: 17px; color: #b56a00; box-shadow: 0 4px 0 rgba(190,120,20,.25); white-space: nowrap; }
.mg-star-chip.on { background: #fff4c2; }
.mg-caption { position: absolute; left: 50%; bottom: 152px; transform: translateX(-50%) translateY(8px); z-index: 6; max-width: 78vw; padding: 10px 24px; border-radius: 999px;
  background: rgba(255,255,255,.96); border: 3px solid #ffe0a8; color: #5a3a1e; font-weight: 900; font-size: clamp(15px, 1.5vw, 21px); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  box-shadow: 0 5px 16px rgba(0,0,0,.2); opacity: 0; transition: opacity .2s, transform .2s; pointer-events: none; }
.mg-caption.show { opacity: 1; transform: translateX(-50%) translateY(0); }
.mg-actions { position: absolute; left: 0; right: 0; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); z-index: 7; display: flex; align-items: flex-end; justify-content: center; gap: 12px; padding: 0 116px; pointer-events: none; flex-wrap: nowrap; }
.mg-act { pointer-events: auto; border: 5px solid rgba(255,255,255,.95); border-radius: 28px; min-width: clamp(112px, 9.5vw, 150px); height: clamp(84px, 7.4vw, 104px); padding: 4px 14px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: #fff; font-weight: 900; font-size: clamp(15px, 1.35vw, 20px);
  text-shadow: 0 2px 4px rgba(0,0,0,.28); box-shadow: 0 6px 0 rgba(0,0,0,.22), 0 8px 18px rgba(0,0,0,.2); touch-action: manipulation; transition: transform .06s, filter .06s; }
.mg-act .a-emoji { font-size: clamp(26px, 2.5vw, 36px); line-height: 1; }
.mg-act.big { min-width: clamp(150px, 13vw, 196px); height: clamp(96px, 8.4vw, 118px); border-radius: 32px; }
.mg-act.big .a-emoji { font-size: clamp(32px, 3vw, 44px); }
.mg-act:active, .mg-act.pressed { transform: translateY(4px) scale(.96); filter: brightness(1.1); box-shadow: 0 2px 0 rgba(0,0,0,.22); }
.mg-act.off { filter: grayscale(.8) opacity(.6); }
/* v6: 3~4세 원터치 — 지금 눌러야 할 버튼 하나에 부드러운 반짝임·펄스 강조 */
.mg-act { position: relative; }
.mg-act.hint { z-index: 2; animation: mgActHint 1.15s ease-in-out infinite;
  box-shadow: 0 0 0 5px rgba(255,255,255,.9), 0 0 26px 9px rgba(255,224,90,.95), 0 6px 0 rgba(0,0,0,.22), 0 8px 18px rgba(0,0,0,.2); }
.mg-act.hint::after { content: '👆'; position: absolute; top: -40px; left: 50%; transform: translateX(-50%);
  font-size: clamp(24px, 2.4vw, 34px); line-height: 1; animation: mgActHand .7s ease-in-out infinite; pointer-events: none;
  filter: drop-shadow(0 2px 3px rgba(0,0,0,.3)); }
/* 버튼 자체는 위치·크기를 흔들지 않고 밝기·빛무리만 부드럽게 반짝입니다 (터치 위치 고정) */
@keyframes mgActHint { 0%, 100% { filter: brightness(1); box-shadow: 0 0 0 4px rgba(255,255,255,.85), 0 0 14px 4px rgba(255,224,90,.65), 0 6px 0 rgba(0,0,0,.22), 0 8px 18px rgba(0,0,0,.2); } 50% { filter: brightness(1.16); box-shadow: 0 0 0 6px rgba(255,255,255,.98), 0 0 30px 12px rgba(255,224,90,.98), 0 6px 0 rgba(0,0,0,.22), 0 8px 18px rgba(0,0,0,.2); } }
@keyframes mgActHand { 0%, 100% { transform: translateX(-50%) translateY(0); } 50% { transform: translateX(-50%) translateY(-8px); } }
.mg-act.t-blue { background: radial-gradient(circle at 35% 25%, #8fd0ff, #3b8fd8); }
.mg-act.t-green { background: radial-gradient(circle at 35% 25%, #8de8a0, #2ea85a); }
.mg-act.t-orange { background: radial-gradient(circle at 35% 25%, #ffc36b, #f08a1c); }
.mg-act.t-red { background: radial-gradient(circle at 35% 25%, #ff8f8f, #e04545); }
.mg-act.t-pink { background: radial-gradient(circle at 35% 25%, #ffa8d4, #e458a4); }
.mg-act.t-purple { background: radial-gradient(circle at 35% 25%, #c7a6ff, #8a5ce0); }
.mg-act.t-yellow { background: radial-gradient(circle at 35% 25%, #ffe884, #f0b400); color: #6a4200; text-shadow: 0 1px 2px rgba(255,255,255,.5); }
.mg-act.t-brown { background: radial-gradient(circle at 35% 25%, #d6a26a, #9a6228); }
.mg-act.t-cyan { background: radial-gradient(circle at 35% 25%, #86e7ef, #2ca9bd); }
.mg-act.t-gray { background: radial-gradient(circle at 35% 25%, #c9cfd6, #8b96a3); }

/* v6.3: 19개 미션 원터치 모드 — 큰 그림 + 2~4글자 핵심 버튼 1개만 (차고·진행바 숨김 · 버튼 크게) */
.mg-root.onetouch .mg-garage { display: none !important; }
.mg-root.onetouch .mg-progress-row { display: none; }
/* v8.1: 19개 미션 직접 조작 모드 — 차고 숨김 · 큰 둥근 버튼 · 진행 막대 유지(숫자 라벨 숨김) · 2~4글자 자막 */
.mg-root.v81 .mg-garage { display: none !important; }
.mg-root.v81 .mg-progress-label { display: none; }
.mg-root.v81 .mg-progress-track { width: clamp(220px, 26vw, 380px); height: 24px; }
.mg-root.v81 .mg-actions { padding: 0 24px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); gap: 14px; }
.mg-root.v81 .mg-act { min-width: clamp(124px, 11vw, 172px); height: clamp(96px, 8.6vw, 118px); border-radius: 32px; font-size: clamp(18px, 1.7vw, 25px); }
.mg-root.v81 .mg-act .a-emoji { font-size: clamp(32px, 3vw, 46px); }
.mg-root.v81 .mg-act.big { min-width: clamp(190px, 16vw, 264px); height: clamp(106px, 9.4vw, 130px); border-radius: 999px; }
.mg-root.v81 .mg-act.big .a-emoji { font-size: clamp(38px, 3.5vw, 54px); }
.mg-root.v81 .mg-caption { bottom: 176px; font-size: clamp(20px, 2vw, 28px); }
.mg-root.onetouch .mg-actions { padding: 0 24px; bottom: calc(18px + env(safe-area-inset-bottom, 0px)); }
.mg-root.onetouch .mg-act.big { min-width: clamp(230px, 25vw, 360px); height: clamp(112px, 11.4vw, 156px); border-radius: 999px; flex-direction: row; gap: 12px;
  font-size: clamp(32px, 3.3vw, 48px); letter-spacing: -.01em; }
.mg-root.onetouch .mg-act.big .a-emoji { font-size: clamp(42px, 4.4vw, 64px); }
.mg-root.onetouch .mg-act.off { filter: saturate(.9) opacity(.92); }
.mg-root.onetouch .mg-caption { bottom: 176px; }
.mg-garage { position: absolute; left: calc(8px + env(safe-area-inset-left, 0px)); top: calc(92px + env(safe-area-inset-top, 0px)); bottom: calc(132px + env(safe-area-inset-bottom, 0px)); z-index: 6; width: 96px; display: flex; flex-direction: column; gap: 6px; justify-content: center; }
.mg-veh { pointer-events: auto; flex: 1; min-height: 0; max-height: 74px; border-radius: 16px; border: 3px solid rgba(255,255,255,.9); background: rgba(255,255,255,.88);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; color: #46607a; font-weight: 900; font-size: clamp(10px, .92vw, 13px);
  box-shadow: 0 3px 0 rgba(50,80,110,.2); padding: 2px; }
.mg-veh .v-emoji { font-size: clamp(22px, 2vw, 28px); line-height: 1.05; }
.mg-veh.sel { background: linear-gradient(180deg, #fff7c9, #ffe27a); border-color: #ffb400; color: #7a4a00; box-shadow: 0 0 0 3px rgba(255,180,0,.35), 0 3px 0 rgba(150,90,0,.3); }
.mg-veh { position: relative; }
.mg-veh .v-rec { position: absolute; top: 2px; right: 2px; font-size: 9px; padding: 0 4px; border-radius: 999px; background: #ff6b6b; color: #fff; line-height: 1.35; }

.mg-complete { position: absolute; inset: 0; z-index: 9; display: flex; align-items: center; justify-content: center; background: rgba(30,40,60,.32); opacity: 0; pointer-events: none; transition: opacity .25s; }
.mg-complete.show { opacity: 1; pointer-events: auto; }
.mg-complete-card { text-align: center; padding: clamp(18px, 2vw, 28px) clamp(28px, 3.6vw, 54px); border-radius: 34px; border: 5px solid #fff; max-width: min(720px, 88vw);
  background: linear-gradient(180deg, #fffbe8, #ffe8b3); box-shadow: 0 12px 0 rgba(190,110,20,.35), 0 22px 48px rgba(0,0,0,.35); animation: mgPopIn .5s cubic-bezier(.2, 1.5, .4, 1) both; }
@keyframes mgPopIn { 0% { transform: scale(.6) translateY(20px); opacity: 0; } 100% { transform: scale(1) translateY(0); opacity: 1; } }
.mg-complete-emoji { font-size: clamp(28px, 3vw, 42px); letter-spacing: .08em; }
.mg-complete-card h2 { margin: 2px 0 4px; font-size: clamp(24px, 2.6vw, 36px); font-weight: 900; color: #d2600a; }
.mg-complete-card p { margin: 0 0 8px; font-size: clamp(15px, 1.4vw, 20px); font-weight: 800; color: #7a5a1a; }
.mg-complete-star { display: inline-flex; align-items: center; gap: 6px; padding: 6px 20px; border-radius: 999px; background: #fff; border: 3px solid #ffd76a; color: #b56a00; font-weight: 900; font-size: clamp(17px, 1.6vw, 23px); margin-bottom: 12px; }
.mg-complete-star.again { border-color: #b9c7d4; color: #5a7188; }
.mg-complete-crown { display: inline-block; margin: 0 0 12px; padding: 7px 20px; border-radius: 999px; background: linear-gradient(180deg, #fff3b8, #ffd23c); border: 3px solid #fff; color: #7a4a00; font-weight: 900; font-size: clamp(15px, 1.4vw, 20px); box-shadow: 0 4px 0 rgba(170, 110, 0, .35); }
.mg-complete-btns { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.mg-complete-btns button { border: 3px solid #fff; border-radius: 999px; padding: 10px 20px; font-weight: 900; font-size: clamp(14px, 1.3vw, 18px); color: #fff; box-shadow: 0 5px 0 rgba(0,0,0,.22); }
.mg-complete-btns button:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(0,0,0,.22); }
#mg-replay { background: linear-gradient(180deg, #7cc4f4, #3b8fd8); }
#mg-next { background: linear-gradient(180deg, #8de8a0, #2ea85a); }
#mg-hub-btn { background: linear-gradient(180deg, #ffc36b, #f08a1c); }
@media (max-width: 900px) {
  .mg-garage { width: 76px; left: calc(6px + env(safe-area-inset-left, 0px)); }
  .mg-actions { padding: 0 86px; gap: 8px; }
  .mg-veh { font-size: 10px; }
}
@media (max-height: 700px) {
  .mg-hub { padding: 8px 12px 6px; }
  .mg-hub-intro { margin: 0 0 4px; }
  .mg-mcard { padding: 4px 7px; }
  .mg-mcard .m-emoji { width: 38px; height: 38px; font-size: 22px; }
  .mg-gamehead .g-emoji { width: 36px; height: 36px; font-size: 22px; }
}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = STYLE_TEXT;
  document.head.appendChild(st);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cloneMeta(m) { return JSON.parse(JSON.stringify(m)); }

export class MinigameHub {
  constructor(opts) {
    this.storage = opts.storage;
    this.container = opts.container; // #app root (sibling of .adv-play)
    this.playRoot = opts.playRoot;   // .adv-play (숨김용)
    this.oneTouch = !!opts.oneTouch; // v6.3: 미션 원터치 단순화 모드 (v6 테스트 경로만 true)
    this.interactive = !!opts.interactive && !this.oneTouch; // v8.1: 19미션 직접 조작 모드
    this.v81 = this.interactive;
    this.onOpenChange = typeof opts.onOpenChange === 'function' ? opts.onOpenChange : () => {};
    ensureStyle();

    const meta0 = this.storage.getMeta() || {};
    this.state = normalizeMinigames(meta0.minigames);
    this.images = {};
    this.assetsReady = false;
    this.isOpen = false;
    this.screen = null;         // 'hub' | 'mission' | null
    this.hubGame = null;        // 허브에서 강조할 게임
    this.mission = null;
    this.missionId = null;
    this.currentVehicle = 'explorer';
    this.buttons = [];
    this._pendingButtons = null;
    this.lastCaption = '';
    this.lastCaptionAt = 0;
    this.lastComplete = null;
    this.completeTimer = null;
    this.captionTimer = null;
    this.progressTimer = null;
    this.muted = false;
    this._builtListeners = new Set();
    this._completeVoiceCount = 0;   // v5.1: 완료 칭찬 음성 번갈아 재생
    this._lastVoice = null;         // v5.1: 마지막 안내 음성 정보(테스트/디버그)
    this._crownVoiceTimer = null;

    this.root = document.createElement('div');
    this.root.id = 'mg-root';
    this.root.className = 'mg-root' + (this.oneTouch ? ' onetouch' : this.interactive ? ' v81' : '');
    this.root.setAttribute('aria-hidden', 'true');
    this.root.innerHTML = this._template();
    this.container.appendChild(this.root);

    this.hubEl = this.root.querySelector('#mg-hub');
    this.missionEl = this.root.querySelector('#mg-mission');
    this.canvas = this.root.querySelector('#mg-canvas');
    this.gamesEl = this.root.querySelector('#mg-games');
    this.totalStarsEl = this.root.querySelector('#mg-total-stars');
    this.titleEl = this.root.querySelector('#mg-title');
    this.progressFill = this.root.querySelector('#mg-progress-fill');
    this.progressLabel = this.root.querySelector('#mg-progress-label');
    this.missionStarEl = this.root.querySelector('#mg-mission-star');
    this.captionEl = this.root.querySelector('#mg-caption');
    this.actionsEl = this.root.querySelector('#mg-actions');
    this.garageEl = this.root.querySelector('#mg-garage');
    this.completeEl = this.root.querySelector('#mg-complete');
    this.completeTitle = this.root.querySelector('#mg-complete-title');
    this.completeMsg = this.root.querySelector('#mg-complete-msg');
    this.completeStar = this.root.querySelector('#mg-complete-star');

    this._bindStatic();
    this._renderHub();
  }

  _template() {
    return `
      <div id="mg-hub" class="mg-hub">
        <div class="mg-hub-head">
          <button id="mg-close" class="mg-round-btn" type="button">⬅ 섬으로</button>
          <h1>🎮 미션 놀이터</h1>
          <div class="mg-hub-stars">⭐ <b id="mg-total-stars">0</b> / ${MISSION_TOTAL}</div>
        </div>
        <div class="mg-hub-intro">누르면 놀이! ⭐</div>
        <div class="mg-games" id="mg-games"></div>
      </div>
      <div id="mg-mission" class="mg-mission">
        <canvas id="mg-canvas" aria-label="공룡 미니게임 화면"></canvas>
        <div class="mg-top">
          <button id="mg-back" class="mg-round-btn" type="button">⬅ 허브</button>
          <div class="mg-titlewrap">
            <div id="mg-title" class="mg-title"></div>
            <div class="mg-progress-row">
              <div class="mg-progress-track"><div id="mg-progress-fill" class="mg-progress-fill"></div></div>
              <span id="mg-progress-label" class="mg-progress-label">0%</span>
            </div>
          </div>
          <div class="mg-top-right">
            <button id="mg-voice" class="mg-voice-btn" type="button" aria-label="다시 듣기" title="다시 듣기">🔊</button>
            <div id="mg-mission-star" class="mg-star-chip">⭐ <b>0</b></div>
            <button id="mg-retry" class="mg-round-btn" type="button">🔄 다시</button>
          </div>
        </div>
        <div id="mg-caption" class="mg-caption" role="status" aria-live="polite"></div>
        <div id="mg-garage" class="mg-garage" aria-label="차량 6종 차고"></div>
        <div id="mg-actions" class="mg-actions" aria-label="미션 조작 버튼"></div>
        <div id="mg-complete" class="mg-complete" aria-hidden="true">
          <div class="mg-complete-card" role="dialog" aria-label="미션 완료 축하">
            <div class="mg-complete-emoji">🎉⭐🎉</div>
            <h2 id="mg-complete-title">성공!</h2>
            <p id="mg-complete-msg"></p>
            <div id="mg-complete-star" class="mg-complete-star">⭐ +1</div>
            <div class="mg-complete-btns">
              <button id="mg-replay" type="button">🔄 다시</button>
              <button id="mg-next" type="button">➡ 다음</button>
              <button id="mg-hub-btn" type="button">🎮 허브</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  _bindStatic() {
    this.root.querySelector('#mg-close').addEventListener('click', () => { sfx('tap'); this.close(); });
    this.root.querySelector('#mg-back').addEventListener('click', () => { sfx('tap'); this.openHub(this.hubGame); });
    this.root.querySelector('#mg-retry').addEventListener('click', () => { sfx('tap'); this.retryMission(); });
    // v5.2: 큰 스피커(🔊) 다시 듣기 — 미션 안내 음성 MP3 를 다시 재생
    this.root.querySelector('#mg-voice').addEventListener('click', (e) => {
      unlockMinigameAudio();
      sfx('tap');
      this.replayMissionVoice();
      const b = e.currentTarget;
      if (b && b.classList) { b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); }
    });
    this.root.querySelector('#mg-replay').addEventListener('click', () => { sfx('tap'); this.hideComplete(); this.retryMission(); });
    this.root.querySelector('#mg-next').addEventListener('click', () => {
      sfx('tap');
      const idx = MISSION_DEFS.findIndex((m) => m.id === this.missionId);
      const next = MISSION_DEFS[(idx + 1) % MISSION_DEFS.length];
      this.hideComplete();
      this.openMission(next.id);
    });
    this.root.querySelector('#mg-hub-btn').addEventListener('click', () => {
      sfx('tap');
      this.hideComplete();
      this.openHub(this.hubGame);
    });
    // 이벤트 위임: 미션 카드·차고·액션 버튼
    this.gamesEl.addEventListener('click', (e) => {
      const card = e.target.closest('[data-mission]');
      if (!card) return;
      unlockMinigameAudio();
      sfx('tap');
      this.openMission(card.getAttribute('data-mission'));
    });
    this.garageEl.addEventListener('click', (e) => {
      const v = e.target.closest('[data-veh]');
      if (!v) return;
      unlockMinigameAudio();
      this.chooseVehicle(v.getAttribute('data-veh'));
    });
    this.actionsEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      unlockMinigameAudio();
      const act = b.getAttribute('data-act');
      this.triggerAction(act);
    });
    this.actionsEl.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-act]');
      if (b) b.classList.add('pressed');
    });
    const unpress = () => { this.actionsEl.querySelectorAll('.mg-act.pressed').forEach((el) => el.classList.remove('pressed')); };
    window.addEventListener('pointerup', unpress);
    window.addEventListener('pointercancel', unpress);
  }

  // ---------- 열기/닫기 ----------
  async open(gameId = null) {
    // 열 때마다 최신 저장소를 다시 읽어 다른 데이터 변경과 어긋나지 않게 함
    try { await this.storage.reloadMeta(); } catch (_) { /* noop */ }
    this.state = normalizeMinigames((this.storage.getMeta() || {}).minigames);
    this.loaded = await loadMinigameAssets();
    this.images = this.loaded.images || {};
    this.assetsReady = true;
    this.isOpen = true;
    this.root.classList.add('open');
    this.root.setAttribute('aria-hidden', 'false');
    this.hubGame = gameId;
    this.onOpenChange(true);
    this.openHub(gameId);
    // v5.1: 허브 진입 / 카테고리(구역 배지로 바로 열기) 짧은 한국어 음성 안내
    const g0 = gameId ? gameDef(gameId) : null;
    if (g0) this._lastVoice = this.say(`${g0.emoji} ${g0.title}! ${g0.desc}`, { voiceKey: CATEGORY_VOICE[g0.id], force: true, ms: 2800 });
    else this._lastVoice = this.say('공룡 미션 놀이터에 왔어요! 하고 싶은 놀이를 골라 봐요!', { voiceKey: 'mg_hub_enter', force: true, ms: 2800 });
  }

  close() {
    this._disposeMission();
    this.hideComplete();
    this.isOpen = false;
    this.screen = null;
    this.root.classList.remove('open');
    this.root.setAttribute('aria-hidden', 'true');
    stopVoice();
    this.onOpenChange(false);
  }

  openHub(gameId = null) {
    this._disposeMission();
    this.hideComplete();
    this.screen = 'hub';
    this.hubGame = gameId;
    this.hubEl.style.display = '';
    this.missionEl.classList.remove('open');
    this.missionEl.style.display = 'none';
    this._renderHub();
    if (gameId) {
      const col = this.gamesEl.querySelector(`[data-game="${gameId}"]`);
      if (col) col.classList.add('col-active');
    }
  }

  _renderHub() {
    const ms = this.state;
    this.totalStarsEl.textContent = String(starTotal(ms));
    this.gamesEl.innerHTML = GAME_DEFS.map((g) => {
      const list = missionsOfGame(g.id);
      const done = list.filter((m) => ms.stars[m.id]).length;
      const cards = list.map((m) => {
        const isDone = !!ms.stars[m.id];
        const word = m.word || m.short || '';
        // v5.2: 아이 화면에는 미션 코드(A-1)·긴 제목·차량 안내 문장을 숨기고, 큰 그림 + 2~4글자 단어만 보여 줍니다.
        return `<button class="mg-mcard${isDone ? ' done' : ''}" type="button" data-mission="${m.id}" data-game="${g.id}" aria-label="${esc(word)}${isDone ? ' 완료' : ''}" style="--c:${g.color};--soft:${g.soft}">
          <span class="m-pic" aria-hidden="true"><img class="m-img" src="${esc(m.pic || '')}" alt="" draggable="false" decoding="async"><span class="m-emoji">${m.emoji}</span></span>
          <span class="m-word">${esc(word)}</span>
          <span class="m-mark">${isDone ? '<span class="m-star">⭐</span><span class="m-check">✅</span>' : '<span class="m-star empty">☆</span>'}</span>
        </button>`;
      }).join('');
      // v5.2: 열 제목도 2~4글자(구조대·건설·대결·탐험대)만 — 긴 설명 문장은 음성 안내(category MP3)로만
      const colTitle = { rescue: '구조대', build: '건설', versus: '대결', explore: '탐험대' }[g.id] || g.title;
      return `<div class="mg-gamecol" data-game="${g.id}" style="--c:${g.color};--soft:${g.soft}">
        <div class="mg-gamehead">
          <span class="g-emoji" aria-hidden="true">${g.emoji}</span>
          <span class="g-body"><h2>${esc(colTitle)}</h2></span>
          <span class="g-prog">⭐ ${done}/${list.length}</span>
        </div>
        <div class="mg-mlist">${cards}</div>
      </div>`;
    }).join('');
  }

  // ---------- 차량 ----------
  getVehicle() { return vehicleDef(this.currentVehicle); }
  chooseVehicle(id) {
    if (!VEHICLES.some((v) => v.id === id)) return;
    this.currentVehicle = id;
    this.state.lastVehicle = id;
    this._save();
    this._renderGarage();
    sfx('pop');
    if (this.mission && this.mission.onVehicleChange) this.mission.onVehicleChange(vehicleDef(id));
    this.setCaption(`${vehicleDef(id).emoji} ${vehicleDef(id).name}로 바꿨어요!`, 1600);
  }
  _renderGarage() {
    const def = this.missionId ? missionDef(this.missionId) : null;
    const rec = def ? def.vehicle : null;
    this.garageEl.innerHTML = VEHICLES.map((v) => {
      const sel = v.id === this.currentVehicle;
      return `<button class="mg-veh${sel ? ' sel' : ''}" type="button" data-veh="${v.id}" aria-pressed="${sel}" title="${esc(v.name)} — ${esc(v.special.label)}">
        ${v.id === rec ? '<span class="v-rec">추천</span>' : ''}
        <span class="v-emoji" aria-hidden="true">${v.emoji}</span><span>${esc(v.name)}</span>
      </button>`;
    }).join('');
  }

  // ---------- 미션 ----------
  openMission(id) {
    const def = missionDef(id);
    if (!def) return;
    this._disposeMission();
    this.hideComplete();
    this.screen = 'mission';
    this.hubEl.style.display = 'none';
    this.missionEl.style.display = 'block';
    this.missionEl.classList.add('open');
    this.missionId = id;
    this.currentVehicle = def.vehicle; // 추천 차량 자동 선택
    this._pendingButtons = null;
    this.buttons = [];
    this.actionsEl.innerHTML = '';
    this.titleEl.innerHTML = `<span class="t-emoji" aria-hidden="true">${def.emoji}</span><span class="t-word">${esc(def.word || def.short || '')}</span>`;
    this.lastComplete = null;
    this.progressFill.style.width = '0%';
    this.progressLabel.textContent = '0%';
    this.missionStarEl.classList.toggle('on', !!this.state.stars[id]);
    this.missionStarEl.innerHTML = this.state.stars[id] ? '⭐ <b>1</b>' : '⭐ <b>0</b>';
    this._renderGarage();
    // v5.2: 긴 목표 문장 대신 2~4글자 단어만 자막으로 보여 주고, 안내는 미션 음성 MP3 로 들려줍니다.
    this.setCaption(def.word || def.short || '', 2400);
    // v5.2: 미션 카드를 탭하는 순간(사용자 제스처 안) 미션 안내 MP3 1회 재생 — Android 자동재생 차단 우회
    this.playMissionVoice(def);

    const Cls = (this.oneTouch && ONETOUCH_CLASSES[id]) || MISSION_CLASSES[id];
    const canvas = this.canvas;
    try {
      this.mission = new Cls({ id, canvas, images: this.images, hub: this });
      this._renderGarage();
      if (this._pendingButtons) { this.setButtons(this._pendingButtons); this._pendingButtons = null; }
    } catch (err) {
      console.error('[minigames] 미션을 시작하지 못했어요', id, err);
      this.setCaption('미션을 준비하지 못했어요. 다시 열어 볼게요!', 2400);
    }
    if (this.progressTimer) clearInterval(this.progressTimer);
    this.progressTimer = setInterval(() => this._pollProgress(), 100);
    this._pollProgress();
  }

  retryMission() {
    if (!this.mission) return;
    this.hideComplete();
    this.mission.restart();
    this.missionStarEl.classList.toggle('on', !!this.state.stars[this.missionId]);
    this.missionStarEl.innerHTML = this.state.stars[this.missionId] ? '⭐ <b>1</b>' : '⭐ <b>0</b>';
    this.setCaption(missionDef(this.missionId).word || missionDef(this.missionId).short || '', 2200);
    // v5.1: “좋아요! 다시 한 번 해 봐요!” 짧은 격려 음성
    this._lastVoice = playVoiceKey('mg_retry', '좋아요! 다시 한 번 해 봐요!');
    if (this.mission.onVehicleChange) this.mission.onVehicleChange(this.getVehicle());
  }

  // v5.2: 미션 안내 음성 — 카드 탭 순간 openMission 안에서 동기 재생 / 🔊 버튼으로 다시 듣기
  playMissionVoice(def) {
    const d = def || (this.missionId ? missionDef(this.missionId) : null);
    if (!d) return { spoken: false, source: 'none' };
    const res = playMissionVoice(d.id, d.voice || d.goal || '');
    this._lastVoice = res;
    return res;
  }
  replayMissionVoice() {
    const d = this.missionId ? missionDef(this.missionId) : null;
    if (!d) return { spoken: false, source: 'none' };
    this.setCaption(d.word || d.short || '', 1800);
    return this.playMissionVoice(d);
  }

  _disposeMission() {
    if (this.progressTimer) { clearInterval(this.progressTimer); this.progressTimer = null; }
    try { stopVoice(); } catch (_) { /* noop */ } // v5.2: 미션 안내 음성이 다음 화면까지 남지 않게 정리
    if (this.mission) {
      try { this.mission.dispose(); } catch (_) { /* noop */ }
      this.mission = null;
    }
    this.missionId = null;
    this._pendingButtons = null;
    this._lastHintAct = undefined;
    this.buttons = [];
    this.actionsEl.innerHTML = '';
  }

  _pollProgress() {
    if (!this.mission) return;
    let p = 0;
    try { p = Number(this.mission.getProgress()) || 0; } catch (_) { p = 0; }
    p = Math.max(0, Math.min(1, p));
    const pct = Math.round(p * 100);
    this.progressFill.style.width = pct + '%';
    const lbl = this.mission.getProgressLabel ? this.mission.getProgressLabel() : `${pct}%`;
    this.progressLabel.textContent = lbl || `${pct}%`;
    this._applyHint();
  }

  // ---------- 버튼 ----------
  setButtons(buttons) {
    this.buttons = buttons || [];
    if (!this.mission) { this._pendingButtons = this.buttons; return; }
    this.actionsEl.innerHTML = this.buttons.map((b) => {
      const cls = `mg-act t-${b.tone || 'blue'}${b.big ? ' big' : ''}${b.disabled ? ' off' : ''}`;
      return `<button class="${cls}" type="button" data-act="${esc(b.act)}">
        <span class="a-emoji" aria-hidden="true">${b.emoji || '▶'}</span><span class="a-label">${esc(b.label)}</span>
      </button>`;
    }).join('');
    this._lastHintAct = undefined;
    this._applyHint();
  }

  // v6: 한 번에 한 행동이 눈에 들어오도록 '지금 누를 버튼' 하나에만 반짝임/펄스 강조
  //  - 미션의 getHintAct() 가 있으면 그 행동, 없으면 big 버튼 중 첫 번째(없으면 강조 없음)
  _applyHint() {
    let hint = null;
    try {
      if (this.mission && !this.mission.done) {
        if (typeof this.mission.getHintAct === 'function') hint = this.mission.getHintAct();
        if (!hint) { const big = this.buttons.find((b) => b.big && !b.disabled); if (big) hint = big.act; }
      }
    } catch (_) { hint = null; }
    if (this._lastHintAct === hint) return;
    this._lastHintAct = hint;
    this.actionsEl.querySelectorAll('.mg-act').forEach((el) => {
      const on = !!hint && el.getAttribute('data-act') === hint;
      el.classList.toggle('hint', on);
      if (on) el.setAttribute('data-hint', '1'); else el.removeAttribute('data-hint');
    });
  }

  triggerAction(act) {
    if (!this.mission) return;
    if (act === 'special') { this.mission.doSpecial(); return; }
    try {
      // 핵심 버튼 중 차량 특수 작동(special_*)은 onSpecial 이 먼저 처리
      if (act.startsWith('special_') && typeof this.mission.onSpecial === 'function' && this.mission.onSpecial(act)) return;
      this.mission.onAction(act);
    } catch (err) { console.error('[minigames] 버튼 처리 오류', act, err); }
  }

  // ---------- 자막/음성 ----------
  setCaption(text, ms = 2600) {
    this.lastCaption = text || '';
    this.lastCaptionAt = Date.now();
    this.captionEl.textContent = this.lastCaption;
    this.captionEl.classList.add('show');
    if (this.captionTimer) clearTimeout(this.captionTimer);
    if (ms > 0) this.captionTimer = setTimeout(() => { this.captionEl.classList.remove('show'); }, ms);
  }
  say(text, opts = {}) {
    if (this.interactive) {
      // v8.1 직접 조작: 아이다운 화면 = 짧은 말(2~4글자)만 자막으로, 긴 설명 문장은 화면에도 소리에도 내보내지 않음.
      // 사전 녹음 음성(voiceKey/mp3Key)은 그대로 재생하고, 일반 효과는 효과음(sfx)만 즉시 냅니다.
      const raw = String(text == null ? '' : text);
      const compact = raw.replace(/[\s\uFE0F\u200D]/g, '');
      const isShort = compact.length > 0 && compact.length <= 9;
      let res;
      if (opts.voiceKey || opts.mp3Key) res = sayVoice(raw, opts);
      else { if (opts.sfx) sfx(opts.sfx); res = { spoken: false, source: 'v81-sfx-only' }; }
      if (raw && isShort) this.setCaption(raw, opts.ms || 1400);
      // 짧은 효과음 전용 say 는 이미 재생된 완료·안내 음성(lastVoice)을 덮어쓰지 않음
      if (res.spoken || !this._lastVoice || this._lastVoice.source === 'v81-sfx-only') this._lastVoice = res;
      return res;
    }
    const res = sayVoice(text, opts);
    // v5.2: 완료 직후 미션 코드가 남긴 짧은 구호가 '성공! ⭐' 자막을 덮지 않게(완료 연출 1.2초 보호)
    const justDone = !!(this.lastComplete && this.mission && this.mission.done && Date.now() - this.lastComplete.at < 1200);
    if (text && !justDone) this.setCaption(text, opts.ms || 2800);
    if (opts.sfx) sfx(opts.sfx);
    return res;
  }

  // ---------- 저장 ----------
  _save(extra = null) {
    this.state.updatedAt = Date.now();
    const snapshot = cloneMeta(this.state);
    const patch = Object.assign({ minigames: snapshot }, extra || {});
    const p = this.storage.updateMeta(patch);
    if (p && p.catch) p.catch((err) => console.warn('[minigames] 저장 실패', err && err.message));
    return p;
  }
  saveState() { return this._save(); }
  // 공룡섬 영구 구조물(집·다리) 완성 표시
  setBuilt(key, value = true) {
    if (!this.state.built || !(key in this.state.built)) return;
    this.state.built[key] = !!value;
    this._save();
    this._notifyBuilt();
  }
  // 공룡섬 꾸미기(decor[]) 저장 + 알림
  setDecor(list) {
    this.state.decor = normalizeMinigames({ decor: list }).decor;
    this._save();
    this._notifyBuilt();
  }
  // 영구 반영(건설·꾸미기) 변경 알림 → 공룡섬 화면이 엔진 새로고침
  _notifyBuilt() {
    for (const fn of this._builtListeners) { try { fn(cloneMeta(this.state)); } catch (_) { /* noop */ } }
  }
  onBuiltChange(fn) { this._builtListeners.add(fn); return () => this._builtListeners.delete(fn); }

  // ---------- 완료 ----------
  missionComplete(mission, message, opts = {}) {
    const id = mission.id;
    const wasStar = !!this.state.stars[id];
    const first = !wasStar;
    if (first) this.state.stars[id] = 1;
    this.state.plays[id] = (this.state.plays[id] || 0) + 1;
    const prev = this.state.completed[id];
    this.state.completed[id] = { at: Date.now(), count: (prev && prev.count ? prev.count : 0) + 1 };
    if (Array.isArray(opts.encyclopedia)) {
      for (const d of opts.encyclopedia) if (DINO_INFO[d] && !this.state.encyclopedia.includes(d)) this.state.encyclopedia.push(d);
    }
    // v5.1.1: 첫 완료 별은 홈·HUD와 같은 단일 별 총계(meta.stars)에도 함께 반영 → 화면 간 별 수 불일치 방지
    const extra = first ? { stars: (Number(this.storage.getMeta().stars) || 0) + 1 } : null;
    this._save(extra);
    if (opts.built || opts.decor) this._notifyBuilt();
    this.lastComplete = {
      id, first, starAwarded: first ? 1 : 0, totalStars: starTotal(this.state), message: message || '', at: Date.now(),
      validated: { stars: Object.keys(this.state.stars), built: cloneMeta(this.state.built), decor: cloneMeta(this.state.decor), encyclopedia: this.state.encyclopedia.slice() },
    };
    sfx('tada');
    playCelebrateMp3();
    // v5.1: 짧고 밝은 한국어 칭찬 음성 MP3 (완료 1 ↔ 완료 2 번갈아)
    // v5.2: 긴 완료 문장 대신 짧은 그림+단어 자막 + 기존 칭찬 음성(새 문장 패널 없음)
    this._completeVoiceCount++;
    // v6.3: 원터치 미션은 미션별 짧은 완료 음성(opts.voiceKey + opts.voiceDir, assets/v53/voice/ot_<ID>.mp3)을 재생.
    //       옵션이 없으면 기존 v5.1 칭찬 음성(mg_complete_1/2) 그대로.
    // v8.1 직접 조작 모드: 미션별 완료 음성 ot_<ID>.mp3 를 기본으로 재생 (있으면 그 음성, 없으면 기존 칭찬 음성 폴백).
    const vopts = (this.interactive && !opts.voiceKey) ? Object.assign({ voiceKey: 'ot_' + id, voiceDir: OT_VOICE_DIR }, opts) : opts;
    const vkey = vopts.voiceKey || (this._completeVoiceCount % 2 === 1 ? 'mg_complete_1' : 'mg_complete_2');
    const vres = sayVoice(message || '우와! 해냈어요!', { force: true, voiceKey: vkey, dir: vopts.voiceDir });
    this._lastVoice = vres;
    this.setCaption('성공! ⭐', 3000);
    // 19/19 마지막 미션을 처음 해냈으면 잠시 뒤 황금 왕관 축하 음성
    if (first && starTotal(this.state) >= MISSION_TOTAL) {
      if (this._crownVoiceTimer) clearTimeout(this._crownVoiceTimer);
      this._crownVoiceTimer = setTimeout(() => {
        this._crownVoiceTimer = null;
        this._lastVoice = playVoiceKey('mg_crown', '와! 열아홉 개 미션을 모두 해냈어요! 황금 왕관을 받았어요!');
      }, 3200);
    }
    this.missionStarEl.classList.add('on');
    this.missionStarEl.innerHTML = '⭐ <b>1</b>';
    if (this.completeTimer) clearTimeout(this.completeTimer);
    this.completeTimer = setTimeout(() => {
      if (this.missionId !== id) return;
      this.showComplete(id, first, message);
    }, 700);
  }

  showComplete(id, first, message) {
    const def = missionDef(id);
    this.completeTitle.textContent = `${def.emoji} 성공!`;
    this.completeMsg.textContent = `${def.word || ''}`;
    if (first) {
      this.completeStar.className = 'mg-complete-star';
      this.completeStar.textContent = '⭐ +1';
    } else {
      this.completeStar.className = 'mg-complete-star again';
      this.completeStar.textContent = '⭐ 이미 받은 별 · 별 증가 0';
    }
    this.completeEl.classList.add('show');
    this.completeEl.setAttribute('aria-hidden', 'false');
    // v5.1: 19/19 완주 순간 완료 카드에 황금 왕관 한 줄
    let crownEl = this.completeEl.querySelector('#mg-complete-crown');
    if (starTotal(this.state) >= MISSION_TOTAL) {
      if (!crownEl) { crownEl = document.createElement('div'); crownEl.id = 'mg-complete-crown'; crownEl.className = 'mg-complete-crown'; this.completeEl.querySelector('.mg-complete-card').insertBefore(crownEl, this.completeEl.querySelector('.mg-complete-btns')); }
      crownEl.textContent = '👑 미션 19개 모두 완료! 황금 왕관 획득!';
      crownEl.style.display = '';
    } else if (crownEl) { crownEl.style.display = 'none'; }
  }
  hideComplete() {
    if (this.completeTimer) { clearTimeout(this.completeTimer); this.completeTimer = null; }
    this.completeEl.classList.remove('show');
    this.completeEl.setAttribute('aria-hidden', 'true');
  }

  // ---------- 상태(테스트/디버그) ----------
  getState() {
    let ms = null;
    if (this.mission) {
      try { ms = this.mission.getState(); } catch (err) { ms = { error: String(err) }; }
    }
    return {
      open: this.isOpen,
      screen: this.screen,
      oneTouch: this.oneTouch,
      interactive: this.interactive,
      assetsReady: this.assetsReady,
      assetCount: this.loaded ? this.loaded.count : 0,
      hubGame: this.hubGame,
      totalStars: starTotal(this.state),
      missionId: this.missionId,
      vehicle: this.currentVehicle,
      buttons: this.buttons.map((b) => ({ act: b.act, label: b.label, hint: b.act === this._lastHintAct })),
      hintAct: this._lastHintAct || null,
      caption: this.lastCaption,
      lastVoice: this._lastVoice,
      completeShown: this.completeEl.classList.contains('show'),
      lastComplete: this.lastComplete,
      meta: cloneMeta(this.state),
      mission: ms,
    };
  }
  // 디자인 좌표 → 클라이언트 좌표 (테스트에서 실제 터치/드래그 좌표 계산용)
  designPoint(dx, dy) {
    if (this.mission && this.mission.designToClient) return this.mission.designToClient(dx, dy);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + dx * (rect.width / 1280), y: rect.top + dy * (rect.height / 800), scale: rect.width / 1280 };
  }

  destroy() {
    this._disposeMission();
    this.hideComplete();
    if (this.captionTimer) clearTimeout(this.captionTimer);
    if (this._crownVoiceTimer) { clearTimeout(this._crownVoiceTimer); this._crownVoiceTimer = null; }
    stopVoice();
    try { this.root.remove(); } catch (_) { /* noop */ }
  }
}

export { setMinigameMuted, isMinigameMuted };
