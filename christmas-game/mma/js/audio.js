/* 소리 — 음원 파일 없이 Web Audio 로 직접 만든다. 심판 목소리는 브라우저 음성 합성 사용 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};

  const A = {
    ctx: null, master: null, sfx: null, crowd: null, noiseBuf: null, crowdSrc: null, crowdFilter: null, crowdGain: null,
    excite: 0, ready: false,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.connect(this.master);
      this.crowd = c.createGain(); this.crowd.connect(this.master);
      // 백색 소음 2초 버퍼 (타격·관중·철망 소리 재료)
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      // 관중 웅성거림: 걸러낸 소음을 계속 튼다
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6;
      const g = c.createGain(); g.gain.value = 0;
      src.connect(bp); bp.connect(g); g.connect(this.crowd); src.start();
      this.crowdSrc = src; this.crowdFilter = bp; this.crowdGain = g;
      this.ready = true;
      this.applyVolumes();
    },
    applyVolumes() {
      if (!this.ctx) return;
      const v = MMA.Save.settings.vol;
      this.master.gain.value = v.master; this.sfx.gain.value = v.sfx; this.crowd.gain.value = v.crowd;
    },
    // 관중 소리 크기 (0~1) — 매 프레임 호출
    setCrowd(level, dt) {
      if (!this.ready) return;
      this.excite = Math.max(0, this.excite - dt * 0.35);
      const target = Math.min(1, level * 0.25 + this.excite * 0.75);
      const g = this.crowdGain.gain; g.value += (target * 0.5 - g.value) * Math.min(1, dt * 4);
      this.crowdFilter.frequency.value = 450 + target * 500;
    },
    cheer(amount) { this.excite = Math.min(1.2, this.excite + amount); },
    noise(dur, freq, q, gain, type, attack) {
      const c = this.ctx, t = c.currentTime;
      const s = c.createBufferSource(); s.buffer = this.noiseBuf;
      const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q || 1;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + (attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.sfx);
      s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    },
    tone(freq, dur, type, gain, slideTo, when) {
      const c = this.ctx, t = c.currentTime + (when || 0);
      const o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
    },
    play(name, power) {
      if (!this.ready) return;
      const p = power == null ? 1 : power;
      switch (name) {
        case 'whoosh': this.noise(0.16, 1800, 0.8, 0.08 * p, 'bandpass', 0.05); break;
        case 'punch': this.noise(0.12, 900, 1, 0.5 * p); this.tone(110, 0.12, 'sine', 0.5 * p, 55); break;
        case 'kick': this.noise(0.18, 600, 1, 0.6 * p); this.tone(80, 0.18, 'sine', 0.7 * p, 40); break;
        case 'block': this.noise(0.08, 2500, 2, 0.25 * p, 'bandpass'); this.tone(300, 0.05, 'triangle', 0.1); break;
        case 'heavy': this.noise(0.3, 500, 1, 0.8); this.tone(60, 0.35, 'sine', 0.9, 30); break;
        case 'step': this.noise(0.05, 300, 1, 0.05 * p); break;
        case 'cage': this.noise(0.45, 3200, 6, 0.25 * p, 'bandpass'); this.noise(0.3, 5200, 8, 0.12 * p, 'bandpass'); break;
        case 'thud': this.noise(0.35, 250, 1, 0.7 * p); this.tone(50, 0.4, 'sine', 0.8 * p, 30); break;
        case 'bell': [880, 1320, 2200].forEach((f, i) => this.tone(f, 1.6 - i * 0.3, 'sine', 0.22 / (i + 1))); break;
        case 'bell3': for (let k = 0; k < 3; k++) [880, 1320].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.2 / (i + 1), null, k * 0.35)); break;
        case 'ui': this.tone(660, 0.07, 'triangle', 0.12); break;
        case 'uiok': this.tone(660, 0.07, 'triangle', 0.12); this.tone(990, 0.1, 'triangle', 0.12, null, 0.06); break;
        case 'deny': this.tone(200, 0.15, 'square', 0.06, 150); break;
        case 'jingle': [1568, 1976, 2349, 2637].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.12, null, i * 0.06)); break;
        case 'hoho': [220, 196, 175].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.06, f * 0.9, i * 0.25)); break;
        case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.16, null, i * 0.16)); break;
        case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12, null, i * 0.25)); break;
        case 'train': this.tone(523, 0.1, 'triangle', 0.12); this.tone(784, 0.18, 'triangle', 0.12, null, 0.08); break;
      }
    },
    // 심판 안내 음성 (브라우저 음성 합성, 없으면 조용히 넘어감)
    say(text) {
      const vol = MMA.Save.settings.vol;
      if (!window.speechSynthesis || vol.voice <= 0.01 || vol.master <= 0.01) return;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = MMA.I18N.lang === 'ko' ? 'ko-KR' : 'en-US';
        u.volume = Math.min(1, vol.voice * vol.master); u.rate = 1.05; u.pitch = 0.8;
        speechSynthesis.speak(u);
      } catch (e) { /* 무시 */ }
    }
  };
  MMA.Audio = A;
})();
