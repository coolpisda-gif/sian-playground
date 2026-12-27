// 취침 타이머: 시간이 되면 공룡 하품 애니메이션 + 취침 음성 → 부드러운 마무리 화면
import { play, stop, onEnded } from './audio.js';
import { longPress, escapeHtml, formatRemaining } from './ui.js';
import { DINOS } from '../data.js';

const BEDTIME_TEXT = '시안아, 오늘은 공룡들도 코~ 잘 시간이야! 내일 또 놀자!';
const AUDIO_FALLBACK_MS = 9500; // bedtime.mp3(약 6.3초)가 끝나지 않아도(재생 차단 등) 마무리 화면으로 넘어가도록

export class BedtimeController {
  constructor(ctx) {
    this.ctx = ctx;
    this.active = false;
    this.phase = null;
    this._tickTimer = null;
    this._fallbackTimer = null;
    this._endedCleanup = null;
    this._onEnded = null;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this._tickTimer) clearInterval(this._tickTimer);
    this._tickTimer = setInterval(this._tick, 1000);
    this.checkNow();
  }

  // 지금 저장된 타이머가 이미 끝났으면 바로 시작
  checkNow() {
    if (this.active) return;
    const meta = this.ctx.storage.getMeta();
    const b = meta && meta.settings && meta.settings.bedtime;
    if (b && b.endsAt && Date.now() >= b.endsAt) this.trigger();
  }

  _tick() {
    if (this.active) return;
    const meta = this.ctx.storage.getMeta();
    const b = meta && meta.settings && meta.settings.bedtime;
    if (b && b.endsAt && Date.now() >= b.endsAt) this.trigger();
  }

  // 테스트/디버그: 남은 시간 조회
  remainingMs() {
    const b = this.ctx.storage.getMeta().settings.bedtime;
    if (!b || !b.endsAt) return null;
    return Math.max(0, b.endsAt - Date.now());
  }

  trigger() {
    if (this.active) return;
    this.active = true;
    this.phase = 'voice';
    stop();
    play('bedtime');

    const root = document.getElementById('overlay-root');
    // 혹시 열려 있는 다른 오버레이(축하 등)는 잠시 숨김
    root.querySelectorAll('.overlay').forEach((el) => el.classList.add('hidden-by-bedtime'));

    const dino = DINOS[Math.floor(Math.random() * DINOS.length)];
    const el = document.createElement('div');
    el.className = 'overlay bedtime-overlay phase-voice';
    el.id = 'bedtime-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `
      <div class="bedtime-sky">
        <span class="bedtime-star s1">✦</span><span class="bedtime-star s2">✧</span>
        <span class="bedtime-star s3">✦</span><span class="bedtime-star s4">✧</span>
        <span class="bedtime-star s5">✦</span>
      </div>
      <div class="bedtime-scene">
        <div class="sleepy-dino">
          <img src="${escapeHtml(dino.bedtimeImg || dino.colorImg)}" alt="${escapeHtml(dino.ko)}">
          <span class="zzz z1">Z</span><span class="zzz z2">z</span><span class="zzz z3">z</span>
        </div>
        <div class="bedtime-bubble">
          <p class="bedtime-line">시안아, 오늘은 공룡들도 코~ 잘 시간이야!</p>
          <p class="bedtime-line">내일 또 놀자!</p>
          <span class="bedtime-emoji">💤</span>
        </div>
      </div>`;
    root.appendChild(el);

    // 음성이 끝나면 마무리 화면으로
    this._onEnded = () => {
      if (this.active && this.phase === 'voice') this.toPhase2();
    };
    if (this._onEnded) this._endedCleanup = onEnded(this._onEnded);
    this._fallbackTimer = setTimeout(() => {
      if (this.active && this.phase === 'voice') this.toPhase2();
    }, AUDIO_FALLBACK_MS);
  }

  toPhase2() {
    if (!this.active) return;
    this.phase = 'sleep';
    if (this._fallbackTimer) {
      clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
    if (this._endedCleanup) {
      try { this._endedCleanup(); } catch (_) { /* noop */ }
      this._endedCleanup = null;
    }
    const el = document.getElementById('bedtime-overlay');
    if (!el) return;
    el.className = 'overlay bedtime-overlay phase-sleep';
    el.innerHTML = `
      <div class="night-sky">
        <div class="moon">🌙</div>
        <span class="night-star n1">✦</span><span class="night-star n2">✧</span>
        <span class="night-star n3">✦</span><span class="night-star n4">✧</span>
        <span class="night-star n5">✦</span><span class="night-star n6">✧</span>
      </div>
      <div class="sleep-message">
        <h2>잘 자요, 시안아 🌙</h2>
        <p>오늘도 공룡이랑 신나게 놀았어요.<br>내일 또 만나요!</p>
      </div>
      <button class="bedtime-parent-exit" id="bedtime-exit" aria-label="부모님 메뉴: 3초 길게 누르면 다시 시작">
        <span class="lp-label">부모님 · 다시 시작 (3초 길게 누르기)</span>
        <span class="lp-bar"><i></i></span>
      </button>`;

    const btn = el.querySelector('#bedtime-exit');
    const bar = btn.querySelector('.lp-bar i');
    longPress(
      btn,
      3000,
      () => this.dismiss(),
      (p) => {
        bar.style.width = Math.round(p * 100) + '%';
      }
    );
  }

  async dismiss() {
    if (!this.active) return;
    this.active = false;
    this.phase = null;
    if (this._fallbackTimer) {
      clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
    if (this._endedCleanup) {
      try { this._endedCleanup(); } catch (_) { /* noop */ }
      this._endedCleanup = null;
    }
    stop();
    const el = document.getElementById('bedtime-overlay');
    if (el) el.remove();
    const root = document.getElementById('overlay-root');
    if (root) root.querySelectorAll('.hidden-by-bedtime').forEach((n) => n.classList.remove('hidden-by-bedtime'));
    // 타이머 끄기
    try {
      await this.ctx.storage.updateMeta({ settings: { bedtime: { minutes: 0, endsAt: null } } });
    } catch (err) {
      console.warn('[bedtime] 타이머 정리 실패', err && err.message);
    }
    this.ctx.navigate('#/home');
  }

  // 부모님 메뉴에서 보여줄 남은 시간 문구
  static describe(meta) {
    const b = meta && meta.settings && meta.settings.bedtime;
    if (!b || !b.endsAt) return '꺼져 있어요.';
    const left = b.endsAt - Date.now();
    if (left <= 0) return '시간이 다 되어 마무리 화면으로 넘어가는 중이에요.';
    return `남은 시간 ${formatRemaining(left)} · 시간이 되면 공룡이 하품하며 잘 자라고 인사해요.`;
  }
}

export { BEDTIME_TEXT };
