// 통합 저장소: IndexedDB(우선) + localStorage(대체)
// - kv(meta): 별, 설정(취침 타이머)
// - dinos: 공룡별 색칠 진행 상태(paintPng), 완성 투명 PNG(completedPng), 대표 색상(colors), 별, 시각

const DB_NAME = 'sian-playground';
const DB_VERSION = 1;
const LS_PREFIX = 'sian-playground:';
const APP_ID = 'sian-playground';
const SCHEMA = 1;

function defaultRacer() {
  return { plays: 0, best: {}, lastCar: null, lastCourse: null };
}

function normalizeRacer(r) {
  const out = defaultRacer();
  if (r && typeof r === 'object') {
    out.plays = Number.isFinite(Number(r.plays)) ? Math.max(0, Math.floor(Number(r.plays))) : 0;
    if (r.best && typeof r.best === 'object' && !Array.isArray(r.best)) {
      for (const k of Object.keys(r.best)) {
        const v = Number(r.best[k]);
        if (/^[a-z]{1,16}$/.test(k) && Number.isFinite(v) && v >= 0) out.best[k] = Math.min(99, Math.floor(v));
      }
    }
    if (typeof r.lastCar === 'string' && /^[a-z]{1,16}$/.test(r.lastCar)) out.lastCar = r.lastCar;
    if (typeof r.lastCourse === 'string' && /^[a-z]{1,16}$/.test(r.lastCourse)) out.lastCourse = r.lastCourse;
  }
  return out;
}

// GAME 02 공룡 자동차 대모험 — 독립 네임스페이스(meta.adventure)
function defaultAdventure() {
  return { collectedStars: [], pos: null, greeted: [] };
}

function normalizeAdventure(a) {
  const out = defaultAdventure();
  if (a && typeof a === 'object') {
    if (Array.isArray(a.collectedStars)) {
      const seen = new Set();
      for (const v of a.collectedStars) {
        const n = Number(v);
        if (Number.isInteger(n) && n >= 1 && n <= 10 && !seen.has(n)) { seen.add(n); out.collectedStars.push(n); }
      }
      out.collectedStars.sort((x, y) => x - y);
    }
    if (a.pos && typeof a.pos === 'object') {
      const x = Number(a.pos.x), z = Number(a.pos.z), heading = Number(a.pos.heading);
      if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(heading) && Math.abs(x) < 130 && Math.abs(z) < 130) {
        out.pos = { x: +x.toFixed(2), z: +z.toFixed(2), heading: +heading.toFixed(3) };
      }
    }
    if (Array.isArray(a.greeted)) {
      out.greeted = a.greeted.filter((g) => g === 'brachio' || g === 'trike');
    }
  }
  return out;
}

export function defaultMeta() {
  return {
    stars: 0,
    settings: {
      bedtime: { minutes: 0, endsAt: null },
    },
    racer: defaultRacer(),
    adventure: defaultAdventure(),
    updatedAt: Date.now(),
  };
}

function normalizeMeta(m) {
  const base = defaultMeta();
  const out = Object.assign({}, base, m || {});
  out.stars = Number.isFinite(Number(out.stars)) ? Math.max(0, Math.floor(Number(out.stars))) : 0;
  out.settings = Object.assign({}, base.settings, (m && m.settings) || {});
  const b = out.settings.bedtime || base.settings.bedtime;
  out.settings.bedtime = {
    minutes: Number(b.minutes) || 0,
    endsAt: Number.isFinite(Number(b.endsAt)) && Number(b.endsAt) > 0 ? Number(b.endsAt) : null,
  };
  out.racer = normalizeRacer(m && m.racer);
  out.adventure = normalizeAdventure(m && m.adventure);
  return out;
}

function reqP(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB 요청 실패'));
  });
}

class IdbBackend {
  constructor() {
    this.db = null;
    this.name = 'indexeddb';
  }
  open() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB 없음'));
        return;
      }
      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (e) {
        reject(e);
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('dinos')) db.createObjectStore('dinos', { keyPath: 'id' });
      };
      req.onsuccess = () => {
        this.db = req.result;
        this.db.onversionchange = () => {
          try { this.db.close(); } catch (_) { /* noop */ }
        };
        resolve();
      };
      req.onerror = () => reject(req.error || new Error('IndexedDB 열기 실패'));
      req.onblocked = () => reject(new Error('IndexedDB 차단됨'));
    });
  }
  async getMeta() {
    const v = await reqP(this.db.transaction('kv', 'readonly').objectStore('kv').get('meta'));
    return v || null;
  }
  async putMeta(meta) {
    const tx = this.db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(meta, 'meta');
    await new Promise((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('저장 중단'));
    });
  }
  async getAllDinos() {
    const all = await reqP(this.db.transaction('dinos', 'readonly').objectStore('dinos').getAll());
    const map = {};
    for (const rec of all || []) if (rec && rec.id) map[rec.id] = rec;
    return map;
  }
  async putDino(rec) {
    const tx = this.db.transaction('dinos', 'readwrite');
    tx.objectStore('dinos').put(rec);
    await new Promise((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('저장 중단'));
    });
  }
  async deleteDino(id) {
    const tx = this.db.transaction('dinos', 'readwrite');
    tx.objectStore('dinos').delete(id);
    await new Promise((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  async clearDinos() {
    const tx = this.db.transaction('dinos', 'readwrite');
    tx.objectStore('dinos').clear();
    await new Promise((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
}

class LsBackend {
  constructor() {
    this.name = 'localstorage';
  }
  async getMeta() {
    try {
      const raw = localStorage.getItem(LS_PREFIX + 'meta');
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }
  async putMeta(meta) {
    localStorage.setItem(LS_PREFIX + 'meta', JSON.stringify(meta));
  }
  async getAllDinos() {
    const map = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX + 'dino:')) {
        try {
          const rec = JSON.parse(localStorage.getItem(k));
          if (rec && rec.id) map[rec.id] = rec;
        } catch (_) { /* skip broken */ }
      }
    }
    return map;
  }
  async putDino(rec) {
    localStorage.setItem(LS_PREFIX + 'dino:' + rec.id, JSON.stringify(rec));
  }
  async deleteDino(id) {
    localStorage.removeItem(LS_PREFIX + 'dino:' + id);
  }
  async clearDinos() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX + 'dino:')) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  }
}

export class Storage {
  constructor(backend) {
    this.backend = backend;
    this.meta = defaultMeta();
    this.metaLoaded = false;
  }

  static async create() {
    let backend;
    try {
      backend = new IdbBackend();
      await backend.open();
      // 실제로 읽고 쓰기가 되는지 확인 (사파리/시크릿 모드 등에서 열리기만 하고 실패하는 경우 대비)
      await backend.getMeta();
    } catch (err) {
      console.warn('[storage] IndexedDB 사용 불가 → localStorage로 대체합니다.', err && err.message);
      backend = new LsBackend();
    }
    const s = new Storage(backend);
    await s.reloadMeta();
    return s;
  }

  async reloadMeta() {
    let m = null;
    try {
      m = await this.backend.getMeta();
    } catch (err) {
      console.warn('[storage] meta 읽기 실패, 기본값 사용', err && err.message);
    }
    if (!m) {
      this.meta = defaultMeta();
      await this.backend.putMeta(this.meta).catch(() => {});
    } else {
      this.meta = normalizeMeta(m);
    }
    this.metaLoaded = true;
    return this.meta;
  }

  getMeta() {
    return this.meta;
  }

  async updateMeta(patch) {
    const next = normalizeMeta(Object.assign({}, this.meta, patch || {}, { updatedAt: Date.now() }));
    if (patch && patch.settings) {
      next.settings = normalizeMeta({
        ...this.meta,
        settings: Object.assign({}, this.meta.settings, patch.settings),
      }).settings;
    }
    this.meta = next;
    await this.backend.putMeta(this.meta);
    return this.meta;
  }

  async getAllDinos() {
    return await this.backend.getAllDinos();
  }

  async getDino(id) {
    const all = await this.getAllDinos();
    return all[id] || null;
  }

  async saveDino(id, patch) {
    const all = await this.getAllDinos();
    const cur = all[id] || { id };
    const rec = Object.assign({}, cur, patch || {}, { id, updatedAt: Date.now() });
    await this.backend.putDino(rec);
    return rec;
  }

  async deleteDino(id) {
    await this.backend.deleteDino(id);
  }

  async exportData() {
    const dinos = await this.getAllDinos();
    return {
      app: APP_ID,
      schema: SCHEMA,
      exportedAt: new Date().toISOString(),
      meta: this.meta,
      dinos,
    };
  }

  async exportJSON() {
    return JSON.stringify(await this.exportData(), null, 1);
  }

  // 백업 JSON 문자열을 검증하고 현재 데이터를 교체합니다.
  async importJSON(text) {
    let obj;
    try {
      obj = JSON.parse(text);
    } catch (_) {
      throw new Error('JSON 파일을 읽을 수 없어요. 올바른 백업 파일이 아니에요.');
    }
    if (!obj || typeof obj !== 'object') throw new Error('올바른 백업 파일이 아니에요.');
    if (obj.app !== APP_ID) throw new Error('이 앱에서 내보낸 백업 파일이 아니에요.');
    if (Number(obj.schema) !== SCHEMA) throw new Error('지원하지 않는 백업 형식이에요 (schema ' + obj.schema + ').');
    if (!obj.meta || typeof obj.meta !== 'object') throw new Error('백업 파일에 설정 정보가 없어요.');
    if (!obj.dinos || typeof obj.dinos !== 'object' || Array.isArray(obj.dinos)) {
      throw new Error('백업 파일에 공룡 데이터가 없어요.');
    }
    const recs = [];
    for (const key of Object.keys(obj.dinos)) {
      const r = obj.dinos[key];
      if (!r || typeof r !== 'object') throw new Error('공룡 기록이 손상됐어요: ' + key);
      const id = typeof r.id === 'string' && r.id ? r.id : key;
      if (!/^[a-z0-9_-]{1,32}$/i.test(id)) throw new Error('공룡 이름이 올바르지 않아요: ' + id);
      const rec = Object.assign({}, r, { id });
      for (const f of ['paintPng', 'completedPng']) {
        if (rec[f] != null && (typeof rec[f] !== 'string' || !rec[f].startsWith('data:image/png'))) {
          throw new Error('그림 데이터가 손상됐어요 (' + id + ').');
        }
      }
      if (rec.colors != null && !Array.isArray(rec.colors)) throw new Error('대표 색상 데이터가 손상됐어요 (' + id + ').');
      recs.push(rec);
    }
    // 메타: 별과 설정 복원. 취침 타이머는 안전하게 꺼 둔 상태로 가져옵니다.
    const meta = normalizeMeta({
      stars: obj.meta.stars,
      settings: { bedtime: { minutes: 0, endsAt: null } },
      racer: obj.meta.racer,
      adventure: obj.meta.adventure,
      updatedAt: Date.now(),
      importedAt: Date.now(),
    });

    await this.backend.clearDinos();
    for (const rec of recs) await this.backend.putDino(rec);
    this.meta = meta;
    await this.backend.putMeta(this.meta);

    const completed = recs.filter((r) => r.completed && r.completedPng).length;
    return { dinos: recs.length, completed, stars: this.meta.stars };
  }
}
