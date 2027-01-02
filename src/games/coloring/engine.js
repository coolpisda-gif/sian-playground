// 공룡 색칠놀이 캔버스 엔진 (1024x1024)
// 레이어 구조:
//   - 마스크(mask.png): 외부 배경=투명(0), 공룡 내부=불투명(1) → 붓·지우개 클리핑, 채우기 경계
//   - 색칠 레이어(paintCanvas): 아이가 칠한 물감(투명 배경). 항상 마스크 안쪽에만 존재
//   - 고정 윤곽선(lineart.png): 최상단 레이어, 붓·지우개·채우기가 절대 지우거나 덮지 못함
//   - 표시 캔버스(display): 흰 배경 + 색칠 + 진행 중인 획 + 윤곽선

import { PALETTE, BRUSH_SIZES } from '../../data.js';

export const SIZE = 1024;
const LINE_BARRIER = 80; // 윤곽선 알파가 이 값 이상이면 물감통 채우기가 넘지 못함
const MAX_UNDO = 8;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h || w;
  return c;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lighten(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  const m = (v) => Math.round(v + (255 - v) * amount);
  return `rgb(${m(r)}, ${m(g)}, ${m(b)})`;
}

export class ColoringEngine {
  constructor({ displayCanvas, lineartImg, maskImg, onChange }) {
    this.display = displayCanvas;
    this.dctx = displayCanvas.getContext('2d');
    this.onChange = onChange || (() => {});

    this.paint = makeCanvas(SIZE);
    this.pctx = this.paint.getContext('2d', { willReadFrequently: true });
    this.stroke = makeCanvas(SIZE);
    this.sctx = this.stroke.getContext('2d');
    this.tmp = makeCanvas(SIZE);
    this.tctx = this.tmp.getContext('2d');
    this.lineCanvas = makeCanvas(SIZE);
    this.lineCtx = this.lineCanvas.getContext('2d');
    this.lineCtx.drawImage(lineartImg, 0, 0, SIZE, SIZE);
    this.maskCanvas = makeCanvas(SIZE);
    this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });
    this.maskCtx.drawImage(maskImg, 0, 0, SIZE, SIZE);

    // 픽셀 단위 마스크/윤곽선 장벽 배열
    const maskData = this.maskCtx.getImageData(0, 0, SIZE, SIZE).data;
    const lineData = this.lineCtx.getImageData(0, 0, SIZE, SIZE).data;
    const N = SIZE * SIZE;
    this.maskBin = new Uint8Array(N);
    this.lineBarrier = new Uint8Array(N);
    this.lineAlpha = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      this.maskBin[i] = maskData[i * 4 + 3] >= 128 ? 1 : 0;
      const la = lineData[i * 4 + 3];
      this.lineAlpha[i] = la;
      this.lineBarrier[i] = la >= LINE_BARRIER ? 1 : 0;
    }
    this._visit = new Uint32Array(N);
    this._gen = 0;

    this.undoStack = [];
    this.redoStack = [];
    this.strokeVisible = false;
    this.drawing = null; // { kind:'brush'|'eraser', pointerId, lastX, lastY, hueBase, dist }
    this.tool = {
      mode: 'solid', // solid | sparkle | rainbow | bucket | eraser
      color: PALETTE[4].hex, // 기본: 연두
      size: BRUSH_SIZES[1].width,
    };
  }

  async init(initialPaintDataUrl) {
    if (initialPaintDataUrl) {
      try {
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('저장된 그림을 불러오지 못했어요'));
          im.src = initialPaintDataUrl;
        });
        this.pctx.drawImage(img, 0, 0, SIZE, SIZE);
        this.clipPaintToMask();
      } catch (err) {
        console.warn('[engine] 저장된 색칠 복원 실패', err && err.message);
      }
    }
    this.undoStack = [];
    this.redoStack = [];
    this.compose();
  }

  // 색칠 레이어가 마스크 밖으로 나가지 않게 한 번 더 정리
  clipPaintToMask() {
    const c = this.pctx;
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.maskCanvas, 0, 0);
    c.restore();
  }

  setTool(patch) {
    Object.assign(this.tool, patch || {});
  }

  setSize(width) {
    this.tool.size = width;
  }

  // ---------- 표시 합성 ----------
  compose() {
    const c = this.dctx;
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, SIZE, SIZE);
    c.drawImage(this.paint, 0, 0);
    if (this.strokeVisible) {
      const t = this.tctx;
      t.save();
      t.globalCompositeOperation = 'source-over';
      t.clearRect(0, 0, SIZE, SIZE);
      t.drawImage(this.stroke, 0, 0);
      t.globalCompositeOperation = 'destination-in';
      t.drawImage(this.maskCanvas, 0, 0);
      t.restore();
      c.drawImage(this.tmp, 0, 0);
    }
    c.drawImage(this.lineCanvas, 0, 0);
    c.restore();
  }

  // ---------- 실행 취소 / 다시 하기 (v8.0 redo 추가) ----------
  pushUndo() {
    try {
      this.undoStack.push(this.pctx.getImageData(0, 0, SIZE, SIZE));
      if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
      this.redoStack = [];                 // 새로 그리면 다시 하기 기록은 비운다
    } catch (err) {
      console.warn('[engine] undo 저장 실패', err && err.message);
    }
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo() {
    if (!this.undoStack.length) return false;
    try {
      this.redoStack.push(this.pctx.getImageData(0, 0, SIZE, SIZE));
      if (this.redoStack.length > MAX_UNDO) this.redoStack.shift();
    } catch (_) { /* noop */ }
    const snap = this.undoStack.pop();
    this.pctx.putImageData(snap, 0, 0);
    this.compose();
    this.onChange({ type: 'undo' });
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    try {
      this.undoStack.push(this.pctx.getImageData(0, 0, SIZE, SIZE));
      if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    } catch (_) { /* noop */ }
    const snap = this.redoStack.pop();
    this.pctx.putImageData(snap, 0, 0);
    this.compose();
    this.onChange({ type: 'redo' });
    return true;
  }

  // ---------- 포인터 좌표 -> 캔버스 픽셀 ----------
  static toCanvasPoint(canvas, clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x = Math.round(((clientX - r.left) / r.width) * SIZE);
    const y = Math.round(((clientY - r.top) / r.height) * SIZE);
    return [Math.max(0, Math.min(SIZE - 1, x)), Math.max(0, Math.min(SIZE - 1, y))];
  }

  // ---------- 그리기 시작/이동/끝 ----------
  pointerDown(x, y, pointerId) {
    if (this.drawing) return false;
    const mode = this.tool.mode;
    if (mode === 'bucket') {
      const res = this.bucketFill(x, y);
      if (!res.ok) this.onChange({ type: 'fill-empty' });
      return false;
    }
    const kind = mode === 'eraser' ? 'eraser' : 'brush';
    this.pushUndo();
    this.drawing = {
      kind,
      pointerId,
      lastX: x,
      lastY: y,
      hueBase: Math.random() * 360,
      dist: 0,
    };
    if (kind === 'brush') {
      this.strokeVisible = true;
      this.sctx.clearRect(0, 0, SIZE, SIZE);
      this.drawBrushDot(x, y);
      this.compose();
    } else {
      this.eraseDot(x, y);
      this.compose();
    }
    return true;
  }

  pointerMove(x, y, pointerId) {
    const d = this.drawing;
    if (!d || d.pointerId !== pointerId) return;
    if (x === d.lastX && y === d.lastY) return;
    if (d.kind === 'brush') {
      this.drawBrushSegment(d.lastX, d.lastY, x, y, d);
      d.dist += Math.hypot(x - d.lastX, y - d.lastY);
    } else {
      this.eraseSegment(d.lastX, d.lastY, x, y, d);
    }
    d.lastX = x;
    d.lastY = y;
    this.compose();
  }

  pointerUp(pointerId) {
    const d = this.drawing;
    if (!d || d.pointerId !== pointerId) return;
    this.drawing = null;
    if (d.kind === 'brush') {
      // 진행 중인 획을 마스크로 잘라 색칠 레이어에 합칩니다.
      const t = this.tctx;
      t.save();
      t.globalCompositeOperation = 'source-over';
      t.clearRect(0, 0, SIZE, SIZE);
      t.drawImage(this.stroke, 0, 0);
      t.globalCompositeOperation = 'destination-in';
      t.drawImage(this.maskCanvas, 0, 0);
      t.restore();
      this.pctx.save();
      this.pctx.globalCompositeOperation = 'source-over';
      this.pctx.drawImage(this.tmp, 0, 0);
      this.pctx.restore();
      this.strokeVisible = false;
      this.sctx.clearRect(0, 0, SIZE, SIZE);
    }
    this.compose();
    this.onChange({ type: 'stroke' });
  }

  pointerCancel(pointerId) {
    const d = this.drawing;
    if (!d || d.pointerId !== pointerId) return;
    this.drawing = null;
    if (d.kind === 'brush') {
      this.strokeVisible = false;
      this.sctx.clearRect(0, 0, SIZE, SIZE);
    }
    this.compose();
    this.onChange({ type: 'stroke' });
  }

  // ---------- 붓 ----------
  drawBrushDot(x, y) {
    const c = this.sctx;
    const mode = this.tool.mode;
    const w = this.tool.size;
    if (mode === 'rainbow') {
      c.fillStyle = `hsl(${(this.drawing ? this.drawing.hueBase : 0) | 0}, 95%, 60%)`;
      c.beginPath();
      c.arc(x, y, w / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    if (mode === 'sparkle') {
      c.save();
      c.fillStyle = this.tool.color;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.arc(x, y, (w * 0.8) / 2, 0, Math.PI * 2);
      c.fill();
      c.restore();
      this.drawSparkles(x, y, x, y, w);
      return;
    }
    c.fillStyle = this.tool.color;
    c.beginPath();
    c.arc(x, y, w / 2, 0, Math.PI * 2);
    c.fill();
  }

  drawBrushSegment(x0, y0, x1, y1, d) {
    const c = this.sctx;
    const mode = this.tool.mode;
    const w = this.tool.size;
    if (mode === 'rainbow') {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const stepLen = Math.max(2, w * 0.22);
      const steps = Math.max(1, Math.ceil(len / stepLen));
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = w;
      let px = x0;
      let py = y0;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const nx = x0 + (x1 - x0) * t;
        const ny = y0 + (y1 - y0) * t;
        const hue = (d.hueBase + (d.dist + len * t) * 1.0) % 360;
        c.strokeStyle = `hsl(${hue.toFixed(1)}, 95%, 60%)`;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(nx, ny);
        c.stroke();
        px = nx;
        py = ny;
      }
      return;
    }
    if (mode === 'sparkle') {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = this.tool.color;
      c.globalAlpha = 0.82;
      c.lineWidth = w * 0.78;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      c.restore();
      this.drawSparkles(x0, y0, x1, y1, w);
      return;
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = this.tool.color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }

  drawSparkles(x0, y0, x1, y1, w) {
    const c = this.sctx;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const spacing = Math.max(7, w * 0.34);
    const count = Math.max(1, Math.floor(len / spacing)) + 1;
    const base = this.tool.color;
    for (let i = 0; i < count; i++) {
      if (Math.random() > 0.86) continue;
      const t = count === 1 ? 0.5 : i / (count - 1);
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const ang = Math.random() * Math.PI * 2;
      const rad = (Math.random() * 0.5) * w;
      const sx = cx + Math.cos(ang) * rad;
      const sy = cy + Math.sin(ang) * rad;
      const r = Math.max(3.5, w * (0.1 + Math.random() * 0.12));
      const roll = Math.random();
      c.save();
      c.fillStyle = roll < 0.55 ? '#FFFFFF' : roll < 0.8 ? lighten(base, 0.7) : '#FFF2A8';
      c.globalAlpha = 0.95;
      this.fillStar4(sx, sy, r, Math.random() * Math.PI);
      c.restore();
    }
  }

  fillStar4(x, y, r, rot) {
    const c = this.sctx;
    const inner = r * 0.34;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : inner;
      const a = rot + (i * Math.PI) / 4;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  }

  // ---------- 지우개 (색칠 레이어에서만, 마스크 밖은 원래 투명) ----------
  eraseDot(x, y) {
    const c = this.pctx;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    c.arc(x, y, this.tool.size / 2, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  eraseSegment(x0, y0, x1, y1) {
    const c = this.pctx;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#000';
    c.lineWidth = this.tool.size;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    c.restore();
  }

  // ---------- 톡톡 채우기 (윤곽선·마스크 경계 안에서만 flood-fill) ----------
  bucketFill(startX, startY) {
    const N = SIZE;
    const { maskBin, lineBarrier } = this;
    let sx = startX;
    let sy = startY;
    const fillable = (i) => this._visit[i] !== this._gen && maskBin[i] === 1 && lineBarrier[i] === 0;

    // 누른 곳이 선 위라면 근처의 칠할 수 있는 칸을 찾아요
    let startIdx = sy * N + sx;
    if (!(maskBin[startIdx] === 1 && lineBarrier[startIdx] === 0)) {
      let found = -1;
      outer:
      for (let r = 1; r <= 28; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const x = sx + dx;
            const y = sy + dy;
            if (x < 0 || y < 0 || x >= N || y >= N) continue;
            const i = y * N + x;
            if (maskBin[i] === 1 && lineBarrier[i] === 0) {
              found = i;
              break outer;
            }
          }
        }
      }
      if (found < 0) {
        return { ok: false, filled: 0, reason: 'no-region' };
      }
      startIdx = found;
      sx = found % N;
      sy = Math.floor(found / N);
    }

    this._gen = (this._gen + 1) >>> 0;
    if (this._gen === 0) {
      this._visit.fill(0);
      this._gen = 1;
    }
    const gen = this._gen;
    const visit = this._visit;
    const stackX = [];
    const stackY = [];
    const filled = [];

    stackX.push(sx);
    stackY.push(sy);
    while (stackX.length) {
      let x = stackX.pop();
      let y = stackY.pop();
      let i = y * N + x;
      if (!fillable(i)) continue;
      // 왼쪽 끝까지 이동
      while (x > 0) {
        const li = i - 1;
        if (!fillable(li)) break;
        x--;
        i--;
      }
      let spanUp = false;
      let spanDown = false;
      while (x < N) {
        if (!fillable(i)) break;
        visit[i] = gen;
        filled.push(i);
        if (y > 0) {
          const up = i - N;
          const ok = fillable(up);
          if (ok && !spanUp) {
            stackX.push(x);
            stackY.push(y - 1);
            spanUp = true;
          } else if (!ok) {
            spanUp = false;
          }
        }
        if (y < N - 1) {
          const dn = i + N;
          const ok = fillable(dn);
          if (ok && !spanDown) {
            stackX.push(x);
            stackY.push(y + 1);
            spanDown = true;
          } else if (!ok) {
            spanDown = false;
          }
        }
        x++;
        i++;
      }
    }

    if (!filled.length) return { ok: false, filled: 0, reason: 'empty' };

    this.pushUndo();
    const [r, g, b] = hexToRgb(this.tool.color);
    const img = this.pctx.getImageData(0, 0, N, N);
    const data = img.data;
    for (let k = 0; k < filled.length; k++) {
      const o = filled[k] * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
    this.pctx.putImageData(img, 0, 0);
    this.compose();
    this.onChange({ type: 'fill', filled: filled.length });
    return { ok: true, filled: filled.length };
  }

  // ---------- 전체 초기화 ----------
  clearAll() {
    const stats = this.paintStats();
    if (stats.painted === 0) return false;
    this.pushUndo();
    this.pctx.clearRect(0, 0, SIZE, SIZE);
    this.strokeVisible = false;
    this.compose();
    this.onChange({ type: 'clear' });
    return true;
  }

  // ---------- 통계/대표 색상 ----------
  // step 간격으로 샘플링해 칠해진 픽셀 비율/개수와 마스크 밖 누수 여부를 확인
  paintStats(step = 4) {
    const img = this.pctx.getImageData(0, 0, SIZE, SIZE).data;
    let painted = 0;
    let total = 0;
    let outside = 0;
    for (let y = 0; y < SIZE; y += step) {
      for (let x = 0; x < SIZE; x += step) {
        const i = y * SIZE + x;
        total++;
        if (img[i * 4 + 3] > 8) {
          painted++;
          if (!this.maskBin[i]) outside++;
        }
      }
    }
    return { painted, total, paintedRatio: painted / total, outside, step };
  }

  getRepresentativeColors(maxCount = 5) {
    const img = this.pctx.getImageData(0, 0, SIZE, SIZE).data;
    const counts = new Map();
    let total = 0;
    for (let y = 0; y < SIZE; y += 6) {
      for (let x = 0; x < SIZE; x += 6) {
        const o = (y * SIZE + x) * 4;
        if (img[o + 3] < 200) continue;
        const r = img[o];
        const g = img[o + 1];
        const b = img[o + 2];
        let best = null;
        let bestD = Infinity;
        for (const p of PALETTE) {
          const [pr, pg, pb] = hexToRgb(p.hex);
          const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        if (!best) continue;
        total++;
        counts.set(best.id, (counts.get(best.id) || 0) + 1);
      }
    }
    const out = [];
    for (const p of PALETTE) {
      const c = counts.get(p.id) || 0;
      if (c > 0 && total > 0 && c / total >= 0.01) {
        out.push({ id: p.id, name: p.name, hex: p.hex, ratio: Math.round((c / total) * 1000) / 1000 });
      }
    }
    out.sort((a, b) => b.ratio - a.ratio);
    return out.slice(0, maxCount);
  }

  // ---------- 내보내기 ----------
  exportPaintDataURL() {
    return this.paint.toDataURL('image/png');
  }

  exportCompletedDataURL() {
    const c = makeCanvas(SIZE);
    const ctx = c.getContext('2d');
    ctx.drawImage(this.paint, 0, 0);
    ctx.drawImage(this.lineCanvas, 0, 0);
    return c.toDataURL('image/png');
  }

  // 테스트/검증용: 픽셀 단위로 마스크 안/밖 색칠 여부 집계
  debugPixelAudit(step = 2) {
    const img = this.pctx.getImageData(0, 0, SIZE, SIZE).data;
    let paintedIn = 0;
    let paintedOut = 0;
    let lineOverpaintIn = 0;
    for (let y = 0; y < SIZE; y += step) {
      for (let x = 0; x < SIZE; x += step) {
        const i = y * SIZE + x;
        if (img[i * 4 + 3] > 8) {
          if (this.maskBin[i]) paintedIn++;
          else paintedOut++;
        }
      }
    }
    return { paintedIn, paintedOut, step };
  }
}
