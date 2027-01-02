// v5.0 미니게임 공통 프레임워크 — MissionBase
// - 1280×800 디자인 좌표(contain 스케일) · rAF 루프 · 포인터(터치/마우스) 입력 · 파티클/말풍선/차량 그리기 공통 헬퍼
// - 각 미션(rescue/build/versus/explore)은 이 클래스를 상속해 update/draw/onAction/onDown/onMove/onUp/getProgress 만 구현합니다.
// - 완료 판정은 미션 로직(실제 조작)에서만 발생하며, 별·저장·축하 화면은 hub 가 담당합니다.

export const DW = 1280;
export const DH = 800;
const TAU = Math.PI * 2;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeOut(t) { return 1 - (1 - clamp(t, 0, 1)) ** 2; }

export class MissionBase {
  constructor(cfg) {
    this.id = cfg.id;
    this.canvas = cfg.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.images = cfg.images;
    this.hub = cfg.hub;

    this.t = 0;
    this.frameN = 0;
    this.disposed = false;
    this.done = false;
    this.doneAt = 0;
    this.paused = false;

    this.particles = [];
    this.popups = [];
    this.confetti = [];
    this.shake = 0;

    this.px = -999; this.py = -999;
    this.pointer = { x: -999, y: -999, down: false, id: null };
    this.drag = null;

    this.caption = '';
    this.captionSkill = null;
    this.scale = 1; this.ox = 0; this.oy = 0; this.cssW = 1280; this.cssH = 800; this.dpr = 1;

    this._bind();
    this.resize();
    this._onWinResize = () => this.resize();
    window.addEventListener('resize', this._onWinResize);
    this._last = 0;
    const tick = (ts) => {
      if (this.disposed) return;
      this._raf = requestAnimationFrame(tick);
      if (!this._last) this._last = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - this._last) / 1000));
      this._last = ts;
      if (!this.paused) {
        this.t += dt;
        this.update(dt);
        this.updateFx(dt);
      }
      this.render();
      this.frameN++;
    };
    this._raf = requestAnimationFrame(tick);
  }

  // ---------- 공통 getter ----------
  get vehicle() { return this.hub ? this.hub.getVehicle() : null; }
  get v81() { return !!(this.hub && this.hub.interactive); } // v8.1: 직접 조작 모드(19미션 허브)에서만 참
  get W() { return DW; }
  get H() { return DH; }

  image(key) { return this.images ? this.images[key] : null; }
  vehicleImgKey(v) { return (v.src === 'island' ? 'isl_' : 'mg_') + v.img; }

  // ---------- 수명 ----------
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onWinResize);
    this._unbind();
  }
  restart() {
    this.t = 0;
    this.done = false;
    this.doneAt = 0;
    this.particles.length = 0;
    this.popups.length = 0;
    this.confetti.length = 0;
    this.drag = null;
    this.pointer.down = false;
    this.reset();
  }
  reset() { /* subclass */ }

  // ---------- 완료 ----------
  complete(message, opts = {}) {
    if (this.done) return;
    this.done = true;
    this.doneAt = this.t;
    this.confettiBurst(160, 240, 80);
    this.confettiBurst(1120, 220, 80);
    this.hub.missionComplete(this, message, opts);
  }

  // ---------- 버튼 ----------
  setButtons(buttons) { if (this.hub) this.hub.setButtons(buttons); }
  // 차고에서 차량을 바꾸면 버튼 목록(특수 버튼 포함)을 다시 그림
  onVehicleChange() { if (typeof this.mkButtons === 'function') this.setButtons(this.mkButtons()); }
  // 미션 핵심 버튼 목록 + 현재 차량 특수 버튼(핵심 버튼과 같은 작동이면 중복으로 넣지 않음)
  coreButtons(list) {
    const v = this.vehicle;
    const out = list.map((b) => Object.assign({}, b));
    if (this.v81) return out; // v8.1: 미션 핵심 조작 버튼만 (차고 특수 버튼 숨김 — 아이가 지금 할 일 하나에 집중)
    if (v && v.special && !list.some((b) => b.act === v.special.act)) {
      out.push({ act: 'special', label: v.special.label, emoji: v.special.emoji, tone: 'purple' });
    }
    return out;
  }
  // 차량 특수 버튼(모든 미션 공통): 미션에서 onSpecial 로 추가 효과를 붙일 수 있음
  doSpecial() {
    const v = this.vehicle;
    if (!v) return;
    const handled = this.onSpecial ? this.onSpecial(v.special.act) : false;
    if (!handled) {
      const c = this.carPos ? this.carPos() : { x: DW / 2, y: DH / 2 };
      this.genericSpecialFx(v.special.act, c.x, c.y);
      this.hub.say(v.special.say || '특수 기능!', { sfx: 'pop' });
    }
  }
  genericSpecialFx(act, x, y) {
    if (act === 'special_boost') {
      for (let i = 0; i < 14; i++) this.spawn({ type: 'spark', x: x - 30, y: y + 10 + (Math.random() - 0.5) * 30, vx: -120 - Math.random() * 140, vy: (Math.random() - 0.5) * 40, life: 0.5, size: 8 + Math.random() * 8, color: '#8fe0ff' });
      this.popup('💨 부우웅!', x, y - 90, '#3a8fd0');
    } else if (act === 'special_water') {
      for (let i = 0; i < 18; i++) this.spawn({ type: 'drop', x: x + 30, y: y - 10, vx: 260 + Math.random() * 160, vy: -80 + Math.random() * 90, life: 0.55, size: 6 + Math.random() * 6, color: i % 2 ? '#7fd8ff' : '#d8f4ff' });
      this.popup('💦 물대포!', x + 40, y - 110, '#2e8fd6');
    } else if (act === 'special_hook') {
      this.spawn({ type: 'ring', x: x + 30, y: y, life: 0.5, maxLife: 0.5, size: 18, color: '#ffd23c' });
      this.popup('🪝 고리!', x + 20, y - 100, '#b06a00');
    } else if (act === 'special_dig') {
      for (let i = 0; i < 12; i++) this.spawn({ type: 'dust', x: x + 40 + (Math.random() - 0.5) * 40, y: y + 26, vx: (Math.random() - 0.5) * 130, vy: -60 - Math.random() * 90, life: 0.6, size: 9 + Math.random() * 8, color: '#b5834a' });
      this.popup('⛏️ 파앗!', x + 20, y - 100, '#8a5a24');
    } else if (act === 'special_dump') {
      for (let i = 0; i < 16; i++) this.spawn({ type: 'dust', x: x - 30 + (Math.random() - 0.5) * 50, y: y - 30, vx: (Math.random() - 0.5) * 100, vy: 30 + Math.random() * 80, life: 0.7, size: 10 + Math.random() * 8, color: '#b5834a' });
      this.popup('🪨 쏟아!', x - 20, y - 110, '#8a5a24');
    } else if (act === 'special_wire') {
      this.spawn({ type: 'ring', x: x - 20, y: y - 100, life: 0.5, maxLife: 0.5, size: 22, color: '#ffe066' });
      this.popup('🪝 올라가!', x - 20, y - 130, '#3a7ab8');
    }
  }

  // ---------- 포인터 ----------
  _bind() {
    const cv = this.canvas;
    this._writes = {};
    this._down = (e) => {
      if (this.disposed) return;
      if (e.cancelable) e.preventDefault();
      const p = this.toDesign(e.clientX, e.clientY);
      const id = e.pointerId != null ? e.pointerId : 0;
      this.pointer.down = true; this.pointer.id = id; this.pointer.x = p.x; this.pointer.y = p.y;
      this.px = p.x; this.py = p.y;
      try { if (cv.setPointerCapture && e.pointerId != null) cv.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      this.onDown(p.x, p.y, id);
    };
    this._move = (e) => {
      if (this.disposed) return;
      if (e.cancelable) e.preventDefault();
      const p = this.toDesign(e.clientX, e.clientY);
      this.pointer.x = p.x; this.pointer.y = p.y; this.px = p.x; this.py = p.y;
      if (this.pointer.down) this.onMove(p.x, p.y, this.pointer.id);
      else this.onHover(p.x, p.y);
    };
    this._up = (e) => {
      if (this.disposed) return;
      const p = this.toDesign(e.clientX, e.clientY);
      const id = e.pointerId != null ? e.pointerId : this.pointer.id;
      if (this.pointer.down && (this.pointer.id === id || id == null)) {
        this.pointer.down = false; this.pointer.id = null;
        this.onUp(p.x, p.y, id);
      }
    };
    cv.addEventListener('pointerdown', this._down);
    cv.addEventListener('pointermove', this._move);
    cv.addEventListener('pointerup', this._up);
    cv.addEventListener('pointercancel', this._up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _unbind() {
    const cv = this.canvas;
    cv.removeEventListener('pointerdown', this._down);
    cv.removeEventListener('pointermove', this._move);
    cv.removeEventListener('pointerup', this._up);
    cv.removeEventListener('pointercancel', this._up);
  }
  toDesign(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const s = Math.min(rect.width / DW, rect.height / DH) || 1;
    const ox = (rect.width - DW * s) / 2;
    const oy = (rect.height - DH * s) / 2;
    return { x: (clientX - rect.left - ox) / s, y: (clientY - rect.top - oy) / s };
  }
  // 테스트용: 디자인 좌표 → 브라우저 클라이언트 좌표
  designToClient(dx, dy) {
    const rect = this.canvas.getBoundingClientRect();
    const s = Math.min(rect.width / DW, rect.height / DH) || 1;
    const ox = (rect.width - DW * s) / 2;
    const oy = (rect.height - DH * s) / 2;
    return { x: rect.left + ox + dx * s, y: rect.top + oy + dy * s, scale: s };
  }
  onDown() {}
  onMove() {}
  onUp() {}
  onHover() {}

  // ---------- 크기 ----------
  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth || DW));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight || DH));
    this.cssW = w; this.cssH = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.scale = Math.min(w / DW, h / DH);
    this.ox = (w - DW * this.scale) / 2;
    this.oy = (h - DH * this.scale) / 2;
  }

  // ---------- 파티클/이펙트 ----------
  spawn(p) {
    const s = Object.assign({ life: 0.6, maxLife: p.life || 0.6, vx: 0, vy: 0, gravity: 0, size: 8, color: '#ffe066', rot: 0, vr: 0, type: 'spark' }, p);
    s.maxLife = s.life;
    if (this.particles.length > 420) this.particles.shift();
    this.particles.push(s);
  }
  sparkBurst(x, y, n = 12, color = '#ffe066', speed = 150) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.4;
      this.spawn({ type: 'spark', x, y, vx: Math.cos(a) * (speed * 0.5 + Math.random() * speed * 0.5), vy: Math.sin(a) * (speed * 0.5 + Math.random() * speed * 0.5) - 40, gravity: 240, life: 0.7 + Math.random() * 0.4, size: 7 + Math.random() * 8, color });
    }
  }
  heartBurst(x, y, n = 12) {
    for (let i = 0; i < n; i++) {
      this.spawn({ type: 'heart', x: x + (Math.random() - 0.5) * 70, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 80, vy: -70 - Math.random() * 90, life: 1.1 + Math.random() * 0.4, size: 22 + Math.random() * 14, color: i % 2 ? '#ff7fa8' : '#ff9ec4' });
    }
  }
  dustPuff(x, y, n = 8, color = '#cfae7a') {
    for (let i = 0; i < n; i++) this.spawn({ type: 'dust', x: x + (Math.random() - 0.5) * 36, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 110, vy: -30 - Math.random() * 70, life: 0.5 + Math.random() * 0.3, size: 10 + Math.random() * 12, color });
  }
  confettiBurst(x, y, n = 50) {
    const cols = ['#ff6b6b', '#ffb23e', '#ffe066', '#7ee08a', '#6fd0ff', '#8a8cff', '#ff8fd0'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 180 + Math.random() * 360;
      this.confetti.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 420, life: 0, maxLife: 1.4 + Math.random() * 0.9, w: 8 + Math.random() * 8, h: 12 + Math.random() * 8, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 9, color: cols[i % cols.length] });
    }
  }
  popup(text, x, y, color = '#ffffff', size = 34) {
    this.popups.push({ text, x, y, color, size, life: 0, maxLife: 1.15 });
  }
  updateFx(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.gravity) p.vy = (p.vy || 0) + p.gravity * dt;
      p.rot = (p.rot || 0) + (p.vr || 0) * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.popups) { p.life += dt; p.y -= 44 * dt; }
    this.popups = this.popups.filter((p) => p.life < p.maxLife);
    for (const c of this.confetti) { c.life += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += c.g * dt; c.rot += c.vr * dt; }
    this.confetti = this.confetti.filter((c) => c.life < c.maxLife && c.y < DH + 60);
    if (this.done && this.confetti.length < 60 && Math.random() < dt * 6) {
      this.confettiBurst(120 + Math.random() * 1040, 80 + Math.random() * 120, 10);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
  }

  // ---------- 렌더 ----------
  render() {
    const ctx = this.ctx, dpr = this.dpr;
    const w = this.cssW, h = this.cssH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#22303a';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    const sh = this.shake > 0 ? this.shake : 0;
    ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * (this.ox + (sh ? (Math.random() - 0.5) * sh : 0)), dpr * (this.oy + (sh ? (Math.random() - 0.5) * sh : 0)));
    ctx.beginPath(); ctx.rect(0, 0, DW, DH); ctx.clip();
    this.draw(ctx);
    this.drawFx(ctx);
    ctx.restore();
  }

  drawFx(ctx) {
    for (const p of this.particles) {
      const k = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      if (p.type === 'spark' || p.type === 'star') {
        this.drawStar(ctx, p.x, p.y, p.size * (0.6 + 0.4 * k), p.color);
      } else if (p.type === 'heart') {
        this.drawHeart(ctx, p.x, p.y, p.size, p.color);
      } else if (p.type === 'drop') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.7, p.size, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.arc(p.x - p.size * 0.22, p.y - p.size * 0.3, p.size * 0.22, 0, TAU); ctx.fill();
      } else if (p.type === 'dust') {
        ctx.fillStyle = p.color || '#cfae7a';
        ctx.globalAlpha = Math.min(0.7, k);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.3 - k * 0.5), 0, TAU); ctx.fill();
      } else if (p.type === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size + (1 - k) * 70, 0, TAU); ctx.stroke();
      } else if (p.type === 'smoke') {
        ctx.fillStyle = p.color || '#ffffff';
        ctx.globalAlpha = k * 0.55;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + (1 - k) * 1.4), 0, TAU); ctx.fill();
      } else if (p.type === 'note') {
        ctx.fillStyle = p.color || '#ff7aa8';
        ctx.font = `${Math.round(p.size)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.text || '♪', p.x, p.y);
      }
      ctx.restore();
    }
    for (const p of this.popups) {
      const k = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
      ctx.font = `900 ${p.size}px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,.95)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color || '#fff';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
    for (const c of this.confetti) {
      const k = c.life / c.maxLife;
      ctx.save();
      ctx.globalAlpha = k > 0.8 ? Math.max(0, (1 - k) / 0.2) : 1;
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
  }

  // ---------- 그리기 헬퍼 ----------
  rr(ctx, x, y, w, h, r, fill, stroke = null, lw = 3) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  text(ctx, str, x, y, size = 28, color = '#3a2a1a', opts = {}) {
    ctx.save();
    ctx.font = `${opts.weight || 900} ${size}px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`;
    ctx.textAlign = opts.align || 'center';
    ctx.textBaseline = opts.baseline || 'middle';
    if (opts.stroke) {
      ctx.lineJoin = 'round'; ctx.lineWidth = opts.strokeW || Math.max(4, size * 0.22); ctx.strokeStyle = opts.stroke;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  // 이미지를 (cx, cy) 중심에 높이 h 로 그림 (비율 유지)
  drawImg(ctx, key, cx, cy, h, opts = {}) {
    const img = typeof key === 'string' ? this.image(key) : key;
    if (!img || !img.naturalWidth) {
      ctx.save(); ctx.fillStyle = opts.fallback || 'rgba(255,255,255,.5)';
      this.rr(ctx, cx - h * 0.4, cy - h * 0.4, h * 0.8, h * 0.8, h * 0.16, opts.fallback || 'rgba(255,255,255,.5)');
      ctx.restore();
      return null;
    }
    const w = h * (img.naturalWidth / img.naturalHeight);
    ctx.save();
    ctx.translate(cx, cy);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale((opts.flip ? -1 : 1) * (opts.scaleX || 1), opts.scaleY || 1);
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    if (opts.shadow) { ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    return { w, h };
  }
  // 발밑(bottom center) 기준 스프라이트
  drawImgBottom(ctx, key, cx, bottomY, h, opts = {}) {
    return this.drawImg(ctx, key, cx, bottomY - h / 2, h, opts);
  }
  groundShadow(ctx, x, y, rx, ry, alpha = 0.26) {
    ctx.save();
    ctx.fillStyle = `rgba(20,30,25,${alpha})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 차량 그리기 (발밑 기준, 살짝 통통 튀는 애니메이션)
  drawVehicleAt(ctx, x, bottomY, h, opts = {}) {
    const v = opts.vehicle || this.vehicle;
    if (!v) return;
    const key = this.vehicleImgKey(v);
    const bob = opts.bob === false ? 0 : Math.sin(this.t * 9 + (opts.phase || 0)) * (opts.bobAmp != null ? opts.bobAmp : 2.2);
    this.groundShadow(ctx, x, bottomY + 2, h * 0.44, h * 0.1, 0.25);
    this.drawImg(ctx, key, x, bottomY - h / 2 + bob, h, { flip: opts.flip, rot: opts.rot || 0, alpha: opts.alpha, scaleY: opts.scaleY, scaleX: opts.scaleX });
    return { key, w: h * 1.2, h };
  }
  bubble(ctx, x, y, str, opts = {}) {
    const size = opts.size || 26;
    ctx.save();
    ctx.font = `900 ${size}px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`;
    const lines = String(str).split('\n');
    let maxW = 0;
    for (const ln of lines) maxW = Math.max(maxW, ctx.measureText(ln).width);
    const padX = 22, padY = 12, lh = size * 1.25;
    const w = Math.max(80, maxW + padX * 2), h = lines.length * lh + padY * 2;
    const bx = clamp(x - w / 2, 12, DW - w - 12), by = Math.max(10, y - h - 18);
    ctx.fillStyle = opts.bg || 'rgba(255,255,255,.96)';
    ctx.strokeStyle = opts.border || '#ffd0a0';
    ctx.lineWidth = 4;
    this.rr(ctx, bx, by, w, h, 22, opts.bg || 'rgba(255,255,255,.96)', opts.border || '#ffd0a0', 4);
    ctx.beginPath();
    ctx.moveTo(clamp(x - 12, bx + 18, bx + w - 34), by + h - 2);
    ctx.lineTo(clamp(x, bx + 18, bx + w - 18), by + h + 18);
    ctx.lineTo(clamp(x + 12, bx + 34, bx + w - 18), by + h - 2);
    ctx.closePath();
    ctx.fillStyle = opts.bg || 'rgba(255,255,255,.96)';
    ctx.fill();
    ctx.fillStyle = opts.color || '#5a3a1e';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((ln, i) => ctx.fillText(ln, bx + w / 2, by + padY + lh * (i + 0.5)));
    ctx.restore();
    return { x: bx, y: by, w, h };
  }
  drawStar(ctx, x, y, r, color = '#ffd23c', stroke = '#e09a00') {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.46 : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    if (stroke) { ctx.lineWidth = Math.max(2, r * 0.12); ctx.strokeStyle = stroke; ctx.stroke(); }
    ctx.restore();
  }
  drawHeart(ctx, x, y, s, color = '#ff7fa8') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 30, s / 30);
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-22, -6, -12, -22, 0, -9);
    ctx.bezierCurveTo(12, -22, 22, -6, 0, 10);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }
  // 하트/별 파티클 그리기용 유틸
  drawProgressBar(ctx, x, y, w, h, frac, color = '#58c27a', bg = 'rgba(255,255,255,.7)') {
    this.rr(ctx, x, y, w, h, h / 2, bg, 'rgba(80,60,30,.2)', 2);
    const f = clamp(frac, 0, 1);
    if (f > 0.001) this.rr(ctx, x + 3, y + 3, Math.max(h - 6, (w - 6) * f), h - 6, (h - 6) / 2, color);
  }
  // 잔디/하늘 배경 그라데이션
  skyGrad(ctx, top = '#8fd0ff', mid = '#c8e9ff', bottom = '#ffeecd', horizon = 360) {
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, top); g.addColorStop(0.6, mid); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, DW, horizon + 2);
  }
  grassGrad(ctx, y0 = 360, c0 = '#9be07a', c1 = '#6fc35a') {
    const g = ctx.createLinearGradient(0, y0, 0, DH);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fillRect(0, y0, DW, DH - y0);
  }
  cloud(ctx, x, y, s = 1, alpha = 0.9) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (const [dx, dy, r] of [[0, 0, 30], [28, -8, 26], [56, 2, 26], [-26, 6, 22], [20, 10, 28], [44, 10, 22]]) {
      ctx.moveTo(x + dx * s + r * s, y + dy * s);
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    }
    ctx.fill(); ctx.restore();
  }
  // 구름·꽃잎 등 흔들림
  sway(t, x) { return Math.sin(t * 1.4 + x * 0.01) * 0.03; }
  easeOut(t) { return easeOut(t); }
  clamp(v, a, b) { return clamp(v, a, b); }
  lerp(a, b, t) { return lerp(a, b, t); }

  // ---------- v8.1 직접 조작 UX 도우미 ----------
  // 목표 표시: 부드럽게 퍼지는 노란 링 + 속 채우기 (아이가 어디를 누르/당길지 바로 보이게)
  goalRing(ctx, x, y, rx, ry, color = '255,236,150') {
    for (let i = 0; i < 2; i++) {
      const k = ((this.t * 0.85 + i * 0.5) % 1);
      const sc = 0.82 + k * 0.34;
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.85; ctx.strokeStyle = `rgba(${color},0.95)`; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(x, y, rx * sc, ry * sc, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = 0.25 + 0.1 * Math.sin(this.t * 5); ctx.fillStyle = `rgba(${color},0.45)`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  // 2~4글자 도우미 말풍선(알약) + 콕 하는 손가락 (문장 없음)
  goalTag(ctx, text, x, y, opts = {}) {
    const size = opts.size || 28;
    ctx.save();
    ctx.font = `900 ${size}px "Jua", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`;
    const tw = ctx.measureText(text).width + size * 1.1, th = size * 1.6;
    const bx = Math.max(8, Math.min(DW - tw - 8, x - tw / 2)), by = Math.max(8, y - th);
    ctx.fillStyle = opts.bg || 'rgba(255,253,240,0.97)'; ctx.strokeStyle = opts.border || '#ffb400'; ctx.lineWidth = 5;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, tw, th, th / 2); else ctx.rect(bx, by, tw, th); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts.color || '#7a4400'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + tw / 2, by + th / 2 + 1);
    ctx.restore();
    if (opts.hand !== false) {
      // 알약 아래에서 콕콕 — 아래쪽 목표물을 가리킵니다
      const hy = by + th + 12 + Math.abs(Math.sin(this.t * 6)) * 8;
      this.text(ctx, '👇', x, hy, size * 0.95, '#fff', { stroke: '#e09a00', strokeW: 4 });
    }
  }
  // 오른쪽으로 가는 방향 큐 화살표 3개 (>>>)
  chevrons(ctx, x, y, s = 30, alpha = 1) {
    const draw = (cx, a) => {
      ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = '#b46500'; ctx.lineWidth = s * 0.42;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.3, y - s * 0.5); ctx.lineTo(cx + s * 0.25, y); ctx.lineTo(cx - s * 0.3, y + s * 0.5); ctx.stroke();
      ctx.strokeStyle = '#fff7c8'; ctx.lineWidth = s * 0.24;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.3, y - s * 0.5); ctx.lineTo(cx + s * 0.25, y); ctx.lineTo(cx - s * 0.3, y + s * 0.5); ctx.stroke();
      ctx.restore();
    };
    for (let i = 0; i < 3; i++) draw(x + i * s * 0.62, alpha * (0.45 + 0.55 * (((this.t * 2.2 + i * 0.3) % 1))));
  }
}
