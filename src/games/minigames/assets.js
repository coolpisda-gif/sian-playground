// v5.0 미니게임 공통 에셋 로더 — assets/minigames(신규 8장) + assets/renewal-25d(기존 43장 재사용, 읽기 전용)
// v5.1.0: assets/v51 의 2.5D 투명 WebP(2D 도형 소품 대체)도 함께 불러 v51_* 키로 제공
import { MINIGAME_ASSET_DIR, ISLAND_ASSET_DIR, V51_ASSET_DIR } from './data.js';

const MG_NAMES = ['veh_fire', 'veh_tow', 'veh_excavator', 'veh_dump', 'veh_crane', 'baby_dino', 'fossil_skeleton', 'dino_house'];
const V51_NAMES = ['lamp', 'playground', 'safety_fence', 'house_orange', 'house_blue', 'house_base', 'house_wall', 'house_roof'];
// v6.4: 대표 미션 5개(A-1·A-2·A-4·D-2·D-5) 고퀄리티 연출용 무료 images CLI 배경 5장 + 구급차 스프라이트 (assets/v64 · 새 폴더)
const V64_ASSET_DIR = './assets/v64/';
const V64_NAMES = ['mg_bg_a1', 'mg_bg_a2', 'mg_bg_a4', 'mg_bg_d2', 'mg_bg_d5', 'v64_ambulance'];
const ISLAND_NAMES = [
  'car_f34', 'car_r34', 'car_front', 'car_rear', 'car_side',
  'bldg_hospital', 'bldg_garage', 'bldg_fire', 'bldg_lab',
  'tree_green', 'tree_sakura', 'flowers', 'bush', 'rock', 'bridge',
  'dino_trex', 'dino_stego', 'dino_ptera', 'dino_para', 'dino_ankylo', 'dino_raptor',
  'glb_brachio_0', 'glb_trike_0', 'glb_brachio_2', 'glb_trike_2', 'glb_brachio_4', 'glb_trike_4', 'glb_brachio_6', 'glb_trike_6',
];

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => { console.warn('[minigames] 이미지 로드 실패', src); resolve(null); };
    img.src = src;
  });
}

let cache = null;
let loading = null;

export function loadMinigameAssets() {
  if (cache) return Promise.resolve(cache);
  if (loading) return loading;
  loading = (async () => {
    const out = {};
    const jobs = [];
    for (const n of MG_NAMES) {
      jobs.push(loadImage(MINIGAME_ASSET_DIR + n + '.webp').then((img) => { if (img) out['mg_' + n] = img; }));
    }
    for (const n of ISLAND_NAMES) {
      jobs.push(loadImage(ISLAND_ASSET_DIR + n + '.webp').then((img) => { if (img) out['isl_' + n] = img; }));
    }
    for (const n of V51_NAMES) {
      jobs.push(loadImage(V51_ASSET_DIR + n + '.webp').then((img) => { if (img) out['v51_' + n] = img; }));
    }
    for (const n of V64_NAMES) {
      jobs.push(loadImage(V64_ASSET_DIR + n + '.webp').then((img) => { if (img) out[n] = img; }));
    }
    await Promise.all(jobs);
    cache = { images: out, count: Object.keys(out).length };
    return cache;
  })();
  return loading;
}

export function getMinigameAssetsSync() { return cache; }
