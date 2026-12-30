// GAME 02 v5.0 — 4대 미니게임(19미션) 데이터: 게임·미션·작업 차량 6종·공룡섬 영구 반영 위치
// 신규 저장 데이터는 meta.minigames 에만 저장합니다(meta.adventure / meta.adventureV4 / GAME 01 / GAME 03 와 완전 독립).

export const MINIGAME_ASSET_DIR = './assets/minigames/';
export const ISLAND_ASSET_DIR = './assets/renewal-25d/';
// v5.1.0: 2D 도형 소품 대체 2.5D 투명 WebP + 만 3세 친화 한국어 음성 안내 (새 폴더 — 기존 에셋 폴더는 그대로)
export const V51_ASSET_DIR = './assets/v51/';
export const VOICE_DIR = './assets/v51/voice/';
// v5.2: 19개 미션 안내 음성 MP3 (무료 speech CLI · 모노 24kHz 32kbps — 파일당 6~14KB)
export const MISSION_VOICE_DIR = './assets/v52/voice/';
export function missionVoiceKey(id) { return 'mission_' + id; }
// 짧고 밝은 한국어 안내 음성 (무료 TTS, 모노 32kbps — 파일당 7~21KB)
export const VOICE_KEYS = [
  'mg_hub_enter', 'mg_cat_rescue', 'mg_cat_build', 'mg_cat_versus', 'mg_cat_explore',
  'mg_complete_1', 'mg_complete_2', 'mg_crown', 'mg_retry', 'mg_exhibit',
];
export const CATEGORY_VOICE = {
  rescue: 'mg_cat_rescue', build: 'mg_cat_build', versus: 'mg_cat_versus', explore: 'mg_cat_explore',
};

// ---------- 4대 미니게임 ----------
export const GAME_DEFS = [
  { id: 'rescue', title: '공룡 구조대', emoji: '🚨', color: '#ff7d7d', soft: '#ffe3e3', desc: '아기 공룡과 친구들을 도와줘요!' },
  { id: 'build', title: '공룡 마을 건설', emoji: '🏗️', color: '#ffb347', soft: '#fff0d4', desc: '멋진 집과 다리를 지어요!' },
  { id: 'versus', title: '공룡 자동차 대결', emoji: '🏁', color: '#5aa9ef', soft: '#dcefff', desc: '공룡과 신나게 겨뤄요!' },
  { id: 'explore', title: '공룡 탐험대', emoji: '🧭', color: '#58c27a', soft: '#dcf6e3', desc: '발자국과 화석을 찾아 떠나요!' },
];

// ---------- 19개 미션 ----------
// game: rescue=공룡 구조대(5) · build=공룡 마을 건설(5) · versus=공룡 자동차 대결(4) · explore=공룡 탐험대(5)
// v5.2: 미션 카드 = 큰 그림(pic) + 2~4글자 단어(word) · 음성 안내(voice) 1:1 매핑(lsk8st)
//   - title/short/goal 은 기존 호환(도감·테스트)용으로 남겨 두고, 아이 화면에는 word + pic 만 보여 줍니다.
//   - voice 는 lsk8st 매핑에서 실제 조작과 다르던 B-5·C-2·C-3·C-4 4개만 조정했습니다.
const R25 = './assets/renewal-25d/';
const MGA = './assets/minigames/';
const V51 = './assets/v51/';
export const MISSION_DEFS = [
  { id: 'A-1', game: 'rescue', num: 1, word: '구출', emoji: '🪝', pic: MGA + 'veh_tow.webp', voice: '아기 공룡을 진흙에서 구해줘!', title: '진흙에 빠진 아기 공룡 구조', short: '진흙 속 아기 공룡 구출', scenes: '🟤🦕', vehicle: 'tow', goal: '견인차로 다가가 고리를 걸고 진흙 밖으로 끌어내요!' },
  { id: 'A-2', game: 'rescue', num: 2, word: '찾기', emoji: '🔍', pic: R25 + 'car_f34.webp', voice: '길 잃은 아기 공룡을 찾아봐!', title: '길 잃은 아기 공룡 찾기', short: '길 잃은 아기 공룡 찾기', scenes: '🌳🔍', vehicle: 'explorer', goal: '숲을 찾아 아기 공룡을 부모에게 데려다줘요!' },
  { id: 'A-3', game: 'rescue', num: 3, word: '물대포', emoji: '💦', pic: MGA + 'veh_fire.webp', voice: '소방차로 불을 꺼줘!', title: '소방차 출동! 불꽃을 꺼요', short: '소방차 물대포 출동', scenes: '🚒💦', vehicle: 'fire', goal: '소방차로 다가가 물대포로 불꽃을 모두 꺼요!' },
  { id: 'A-4', game: 'rescue', num: 4, word: '병원', emoji: '🩺', pic: R25 + 'bldg_hospital.webp', voice: '아픈 공룡을 병원에 데려가자!', title: '공룡 병원 데려가기', short: '아픈 공룡 병원 데려가기', scenes: '🏥🩺', vehicle: 'explorer', goal: '아픈 공룡을 태우고 병원에서 치료해 줘요!' },
  { id: 'A-5', game: 'rescue', num: 5, word: '수리', emoji: '🔧', pic: MGA + 'veh_tow.webp', voice: '고장 난 차를 고쳐줘!', title: '고장 난 자동차 견인', short: '고장난 자동차 수리', scenes: '🔧🚗', vehicle: 'tow', goal: '멈춘 자동차를 정비소까지 끌고 가 점검해요!' },

  { id: 'B-1', game: 'build', num: 1, word: '공사', emoji: '⛏️', pic: MGA + 'veh_excavator.webp', voice: '굴착기로 땅을 파보자!', title: '굴착기로 땅 파기', short: '굴착기 기초 공사', scenes: '🚜⛏️', vehicle: 'excavator', goal: '삽으로 흙을 퍼서 기초 공사 구역 4곳을 채워요!' },
  { id: 'B-2', game: 'build', num: 2, word: '운반', emoji: '🪨', pic: MGA + 'veh_dump.webp', voice: '흙을 싣고 옮겨줘!', title: '덤프트럭으로 흙 운반', short: '덤프트럭 흙 운반', scenes: '🚛🪨', vehicle: 'dump', goal: '흙을 싣고 공사 현장까지 두 번 나르면 돼요!' },
  { id: 'B-3', game: 'build', num: 3, word: '집짓기', emoji: '🏠', pic: MGA + 'veh_crane.webp', voice: '크레인으로 공룡 집을 지어보자!', title: '크레인으로 공룡 집 건설', short: '크레인 공룡 집 짓기', scenes: '🏗️🏠', vehicle: 'crane', goal: '기초·벽·지붕 3개를 차례로 올려 공룡 집을 완성해요!' },
  { id: 'B-4', game: 'build', num: 4, word: '다리', emoji: '🌉', pic: V51 + 'bridge_west.webp', voice: '강 위에 다리를 놓아줘!', title: '강 위에 다리 건설', short: '강 위 다리 건설', scenes: '🌉🏗️', vehicle: 'crane', goal: '기둥 2개와 상판 2개를 놓아 강 위에 다리를 만들어요!' },
  { id: 'B-5', game: 'build', num: 5, word: '꾸미기', emoji: '🎠', pic: V51 + 'playground.webp', voice: '마을에 나무와 꽃을 놓아 예쁘게 꾸며보자!', title: '공룡 마을 꾸미기', short: '공룡 마을 꾸미기', scenes: '🌳🎠', vehicle: 'explorer', goal: '나무·꽃·가로등·놀이터를 놀이터 자리에 놓아 마을을 꾸며요!' },

  { id: 'C-1', game: 'versus', num: 1, word: '달리기', emoji: '🏁', pic: R25 + 'car_f34.webp', voice: '티라노보다 빠르게 달려볼까?', title: '티라노 속도 대결', short: '티라노와 속도 대결', scenes: '🏁🦖', vehicle: 'explorer', goal: '신호가 울리면 [달려!]를 눌러 결승선까지 달려요!' },
  { id: 'C-2', game: 'versus', num: 2, word: '힘대결', emoji: '💪', pic: R25 + 'glb_trike_0.webp', voice: '트리케라와 함께 큰 바위를 밀어보자!', title: '트리케라 힘 대결', short: '트리케라와 힘 대결', scenes: '🪨💪', vehicle: 'excavator', goal: '[밀기]를 눌러 트리케라와 함께 큰 바위를 밀어요!' },
  { id: 'C-3', game: 'versus', num: 3, word: '높이', emoji: '🏗️', pic: R25 + 'glb_brachio_0.webp', voice: '크레인 올리기를 눌러 브라키오보다 높이 올려보자!', title: '브라키오 높이 대결', short: '브라키오와 높이 대결', scenes: '🏗️🦕', vehicle: 'crane', goal: '[크레인 올리기]를 눌러 브라키오보다 높이 올려요!' },
  { id: 'C-4', game: 'versus', num: 4, word: '날기', emoji: '🪽', pic: R25 + 'dino_ptera.webp', voice: '위 아래로 날아서 별을 모아보자!', title: '프테라노돈 비행 대결', short: '프테라노돈과 비행 대결', scenes: '☁️🪽', vehicle: 'explorer', goal: '위·아래 버튼으로 높이를 맞춰 별 5개를 모으고 결승선을 통과해요!' },

  { id: 'D-1', game: 'explore', num: 1, word: '발자국', emoji: '👣', pic: R25 + 'dino_stego.webp', voice: '발자국을 따라가 보자!', title: '공룡 발자국 따라가기', short: '공룡 발자국 따라가기', scenes: '👣🦕', vehicle: 'explorer', goal: '발자국을 순서대로 터치해 숨은 공룡을 찾아요!' },
  { id: 'D-2', game: 'explore', num: 2, word: '발굴', emoji: '⛏️', pic: MGA + 'fossil_skeleton.webp', voice: '손가락으로 흙을 살살 치워봐!', title: '화석 발굴', short: '손가락으로 화석 발굴', scenes: '🦴⛏️', vehicle: 'explorer', goal: '손가락으로 흙을 쓸어내 화석을 꺼내요!' },
  { id: 'D-3', game: 'explore', num: 3, word: '맞추기', emoji: '🧩', pic: MGA + 'fossil_skeleton.webp', voice: '뼈 조각을 알맞게 맞춰줘!', title: '공룡 뼈 조각 맞추기', short: '공룡 뼈 조각 맞추기', scenes: '🦴🧩', vehicle: 'explorer', goal: '뼈 조각 4개를 알맞은 자리에 끌어다 놓아요!' },
  { id: 'D-4', game: 'explore', num: 4, word: '먹이', emoji: '🌿', pic: R25 + 'dino_trex.webp', voice: '풀을 먹는 공룡과 고기를 먹는 공룡을 나눠보자!', title: '초식공룡·육식공룡 구분', short: '초식·육식 공룡 구분', scenes: '🌿🍖', vehicle: 'explorer', goal: '공룡을 초식(풀)과 육식(고기) 바구니에 담아요!' },
  { id: 'D-5', game: 'explore', num: 5, word: '관찰', emoji: '🔭', pic: R25 + 'dino_para.webp', voice: '새 공룡 친구를 자세히 살펴봐!', title: '새로운 공룡 관찰', short: '새 공룡 관찰하기', scenes: '🔭🦕', vehicle: 'explorer', goal: '공룡에게 다가가 [관찰하기]로 도감에 담아요!' },
];

export const MISSION_TOTAL = MISSION_DEFS.length;
export function missionDef(id) { return MISSION_DEFS.find((m) => m.id === id) || null; }
export function missionsOfGame(game) { return MISSION_DEFS.filter((m) => m.game === game); }
export function gameDef(id) { return GAME_DEFS.find((g) => g.id === id) || null; }

// ---------- 작업 차량 6종 (차고) ----------
// img: renewal-25d(기존 탐험차) 또는 minigames(신규 5종) 에셋 이름
export const VEHICLES = [
  { id: 'explorer', name: '탐험차', role: '스포츠 탐험차', emoji: '🚙', src: 'island', img: 'car_f34', h: 150, special: { act: 'special_boost', label: '부스트!', emoji: '💨', say: '부우웅! 부스트!' } },
  { id: 'fire', name: '소방차', role: '물대포 소방차', emoji: '🚒', src: 'mg', img: 'veh_fire', h: 146, special: { act: 'special_water', label: '물대포', emoji: '💦', say: '물대포 발사!' } },
  { id: 'tow', name: '견인차', role: '고리 견인차', emoji: '🪝', src: 'mg', img: 'veh_tow', h: 132, special: { act: 'special_hook', label: '견인 고리', emoji: '🪝', say: '견인 고리를 걸어요!' } },
  { id: 'excavator', name: '굴착기', role: '삽 파기 굴착기', emoji: '🚜', src: 'mg', img: 'veh_excavator', h: 160, special: { act: 'special_dig', label: '삽 파기', emoji: '⛏️', say: '삽으로 흙을 파요!' } },
  { id: 'dump', name: '덤프트럭', role: '흙 운반 덤프트럭', emoji: '🚛', src: 'mg', img: 'veh_dump', h: 150, special: { act: 'special_dump', label: '흙 쏟기', emoji: '🪨', say: '흙을 쏟아요!' } },
  { id: 'crane', name: '크레인차', role: '와이어 크레인차', emoji: '🏗️', src: 'mg', img: 'veh_crane', h: 176, special: { act: 'special_wire', label: '와이어', emoji: '🪝', say: '와이어를 올려요!' } },
];
export const VEHICLE_IDS = VEHICLES.map((v) => v.id);
export function vehicleDef(id) { return VEHICLES.find((v) => v.id === id) || VEHICLES[0]; }

// ---------- 공룡 도감 데이터 (이름/특징 음성 키는 기존 assets/audio 재사용) ----------
export const DINO_INFO = {
  brachio: { id: 'brachio', name: '브라키오사우루스', emoji: '🦕', diet: 'herb', food: '🌿', voiceName: 'name_brachio', voiceTrait: 'trait_brachio', trait: '목이 아주 길어서 높은 나뭇잎을 먹어요!', sprite: 'glb_brachio_0' },
  trike: { id: 'trike', name: '트리케라톱스', emoji: '🦖', diet: 'herb', food: '🌿', voiceName: 'name_trike', voiceTrait: 'trait_trike', trait: '머리에 뿔이 세 개 있고 풀을 먹어요!', sprite: 'glb_trike_0' },
  stego: { id: 'stego', name: '스테고사우루스', emoji: '🦕', diet: 'herb', food: '🌿', voiceName: 'name_stego', voiceTrait: 'trait_stego', trait: '등에 단단한 판이 줄줄이 있고 꼬리에 가시가 있어요!', sprite: 'dino_stego' },
  para: { id: 'para', name: '파라사우롤로푸스', emoji: '🦕', diet: 'herb', food: '🌿', voiceName: 'name_parasaur', voiceTrait: 'trait_parasaur', trait: '머리에 길쭉한 볏이 있고 나팔 소리를 내요!', sprite: 'dino_para' },
  ankylo: { id: 'ankylo', name: '안킬로사우루스', emoji: '🦕', diet: 'herb', food: '🌿', voiceName: 'name_ankylo', voiceTrait: 'trait_ankylo', trait: '등이 딱딱한 갑옷 같고 꼬리에 공이 달려 있어요!', sprite: 'dino_ankylo' },
  trex: { id: 'trex', name: '티라노사우루스', emoji: '🦖', diet: 'carn', food: '🍖', voiceName: 'name_trex', voiceTrait: 'trait_trex', trait: '이빨이 아주 크고 고기를 먹는 육식 공룡이에요!', sprite: 'dino_trex' },
  raptor: { id: 'raptor', name: '벨로키랍토르', emoji: '🦖', diet: 'carn', food: '🍖', voiceName: 'name_veloci', voiceTrait: 'trait_veloci', trait: '몸집이 작고 아주 빠르게 달려요!', sprite: 'dino_raptor' },
  ptera: { id: 'ptera', name: '프테라노돈', emoji: '🪽', diet: 'carn', food: '🍖', voiceName: 'name_ptero', voiceTrait: 'trait_ptero', trait: '하늘을 날아다니고 길쭉한 볏이 있어요!', sprite: 'dino_ptera' },
};
export const DIET_DINOS = ['brachio', 'trike', 'stego', 'para', 'ankylo', 'trex', 'raptor'];
export const ENCYCLOPEDIA_ORDER = ['stego', 'trex', 'trike', 'para', 'brachio', 'ankylo', 'raptor', 'ptera'];

// ---------- 공룡섬 영구 반영(건설·꾸미기) ----------
// B-3 공룡 집: 광장 북쪽 잔디에 영구 등장
export const ISLAND_HOUSE = { x: 1218, z: 652, h: 252 };
// B-4 새 다리: 서쪽 강(150,605 부근)을 남북으로 건너는 다리 — 통행 가능(충돌 없음)
// v5.1.0: 세로로 돌린 3/4 아치 스프라이트가 사다리처럼 보이던 것을 전용 정면 2.5D 다리(bridge_west.webp)로 교체.
//   좌표 (150,605) 는 그대로 두고, 상판 중심(deckZ)을 강 한가운데(z≈639)에 맞춰 강을 자연스럽게 가로지르게 합니다.
export const ISLAND_BRIDGE = { x: 150, z: 605, deckZ: 639, h: 236, sprite: 'v51_bridge_west', rot: 1.44 };
// B-5 꾸미기: 미션의 놀이터 자리 4곳 ↔ 공룡섬 광장 주변 4곳 (자동 정렬)
export const DECOR_PADS = [
  { pad: 0, x: 1120, z: 952 },
  { pad: 1, x: 1284, z: 952 },
  { pad: 2, x: 1444, z: 902 },
  { pad: 3, x: 1002, z: 870 },
];
export const DECOR_KINDS = [
  { kind: 'tree', label: '나무', emoji: '🌳', hint: '초록 나무를 심어요!' },
  { kind: 'flowers', label: '꽃', emoji: '🌷', hint: '알록달록 꽃을 심어요!' },
  { kind: 'lamp', label: '가로등', emoji: '🏮', hint: '반짝반짝 가로등을 세워요!' },
  { kind: 'playground', label: '놀이터', emoji: '🎠', hint: '신나는 놀이터를 만들어요!' },
];
export function decorDef(kind) { return DECOR_KINDS.find((d) => d.kind === kind) || DECOR_KINDS[0]; }

// ---------- 공룡섬 구역 → 미니게임 바로 열기 배지 ----------
// zoneFor() 의 10개 구역 id → 4대 미니게임
export const ZONE_GAME = {
  hospital: 'rescue', fire: 'rescue', plaza: 'rescue',
  garage: 'build', road: 'build',
  beach: 'versus', bridge: 'versus',
  forest: 'explore', lab: 'explore', volcano: 'explore',
};
export function gameForZone(zoneId) { return ZONE_GAME[zoneId] || null; }

// ---------- 19개 미션 기본 상태 ----------
export function defaultMinigames() {
  return {
    stars: {},            // { 'A-1': 1 } 미션별 보상 별 (최초 완료 1회만)
    completed: {},        // { 'A-1': { at, count } }
    plays: {},            // { 'A-1': 횟수 }
    lastVehicle: 'explorer',
    built: { house: false, bridge: false },
    decor: [],            // [{ pad, kind }] — 공룡섬 광장에 영구 표시
    encyclopedia: [],     // ['stego', ...] — 도감 등록 공룡 id
    updatedAt: 0,
  };
}

// 저장된 meta.minigames 를 안전하게 정규화 (다른 저장 데이터와 완전 독립)
export function normalizeMinigames(raw) {
  const out = defaultMinigames();
  if (!raw || typeof raw !== 'object') return out;
  if (raw.stars && typeof raw.stars === 'object') {
    for (const m of MISSION_DEFS) if (raw.stars[m.id]) out.stars[m.id] = 1;
  }
  if (raw.completed && typeof raw.completed === 'object') {
    for (const m of MISSION_DEFS) {
      const c = raw.completed[m.id];
      if (c) out.completed[m.id] = { at: Number(c.at) || 0, count: Math.max(1, Math.floor(Number(c.count) || 1)) };
    }
  }
  if (raw.plays && typeof raw.plays === 'object') {
    for (const m of MISSION_DEFS) {
      const n = Number(raw.plays[m.id]);
      if (Number.isFinite(n) && n > 0) out.plays[m.id] = Math.min(9999, Math.floor(n));
    }
  }
  if (typeof raw.lastVehicle === 'string' && VEHICLE_IDS.includes(raw.lastVehicle)) out.lastVehicle = raw.lastVehicle;
  if (raw.built && typeof raw.built === 'object') {
    out.built.house = !!raw.built.house;
    out.built.bridge = !!raw.built.bridge;
  }
  if (Array.isArray(raw.decor)) {
    const seen = new Set();
    for (const d of raw.decor) {
      if (!d || typeof d !== 'object') continue;
      const pad = Math.floor(Number(d.pad));
      if (!(pad >= 0 && pad < DECOR_PADS.length) || seen.has(pad)) continue;
      if (!DECOR_KINDS.some((k) => k.kind === d.kind)) continue;
      seen.add(pad);
      out.decor.push({ pad, kind: d.kind });
    }
    out.decor.sort((a, b) => a.pad - b.pad);
  }
  if (Array.isArray(raw.encyclopedia)) {
    for (const id of raw.encyclopedia) {
      if (DINO_INFO[id] && !out.encyclopedia.includes(id)) out.encyclopedia.push(id);
    }
  }
  out.updatedAt = Number(raw.updatedAt) || 0;
  return out;
}

export function starTotal(minigames) {
  if (!minigames || !minigames.stars) return 0;
  return MISSION_DEFS.reduce((n, m) => n + (minigames.stars[m.id] ? 1 : 0), 0);
}
