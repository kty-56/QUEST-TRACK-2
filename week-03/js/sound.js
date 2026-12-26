// 코드로 만드는 효과음과 배경음 (파일 없음)
(function (root) {
  'use strict';
  let ctx, out, noiseBuffer, beds, volume = .7, ambient = true, chirpAt = 0, lastChat = 0;

  function ready() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain();
      out.gain.value = volume;
      out.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }

  function envelope(peak, start, attack, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(.0001, start + length);
    g.connect(out);
    return g;
  }

  function tone(freq, when, length, peak, type, slide) {
    const o = ctx.createOscillator(), t = ctx.currentTime + when;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + length);
    o.connect(envelope(peak, t, .008, length));
    o.start(t);
    o.stop(t + length + .02);
  }

  function hiss(when, length, peak, from, to, kind) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + when;
    s.buffer = noiseBuffer;
    f.type = kind || 'lowpass';
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + length);
    s.connect(f).connect(envelope(peak, t, .02, length));
    s.start(t, Math.random());
    s.stop(t + length + .02);
  }

  const notes = (list, gap, length, peak, type) => list.forEach((f, i) => tone(f, i * gap, length, peak, type));
  const SOUNDS = {
    charge: () => tone(220, 0, .25, .05, 'sine', 440),
    cast: () => hiss(0, .5, .2, 700, 3600, 'bandpass'),
    splash: () => { hiss(0, .35, .22, 2600, 350); tone(150, 0, .2, .08, 'sine', 70); },
    nibble: () => tone(520, 0, .09, .07, 'sine', 380),
    bite: () => notes([880, 1174, 880, 1174], .07, .12, .14, 'triangle'),
    hook: () => { hiss(0, .3, .18, 3000, 500); notes([392, 587], .06, .16, .12, 'triangle'); },
    run: () => hiss(0, .7, .16, 500, 2200, 'bandpass'),
    reel: () => tone(1500 + Math.random() * 200, 0, .025, .025, 'square'),
    strain: () => tone(160, 0, .18, .05, 'sawtooth', 190),
    snap: () => { hiss(0, .12, .35, 6000, 1500, 'highpass'); tone(300, 0, .3, .12, 'sawtooth', 70); },
    lost: () => notes([330, 262, 196], .13, .28, .1, 'sine'),
    caught: rarity => {
      const scale = [523, 659, 784, 1046, 1318, 1568];
      notes(scale.slice(0, 3 + Math.min(3, rarity || 0)), .085, .4, .13, 'triangle');
      if (rarity >= 4) notes([1046, 1318, 1568, 2093], .11, .7, .09, 'sine');
    },
    coin: () => notes([1318, 1760], .06, .18, .08, 'square'),
    level: () => notes([523, 784, 1046, 1568], .1, .5, .12, 'triangle'),
    chat: () => tone(740, 0, .09, .06, 'sine', 990),
    emote: () => tone(600, 0, .12, .07, 'triangle', 900),
    horn: () => { tone(392, 0, .7, .12, 'sawtooth'); tone(523, .18, .9, .1, 'sawtooth'); }
  };

  function play(name, arg) {
    try {
      ready();
      ctx.resume();
      if (name === 'chat') {
        if (performance.now() - lastChat < 250) return; // 소리만 겹치지 않게, 글은 전부 보인다
        lastChat = performance.now();
      }
      SOUNDS[name](arg);
    } catch (e) { /* 소리가 안 나는 환경에서도 게임은 진행 */ }
  }

  function bed(freq, kind, rate, depth) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), sway = ctx.createGain();
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    s.buffer = noiseBuffer;
    s.loop = true;
    f.type = kind;
    f.frequency.value = freq;
    g.gain.value = 0;
    lfo.frequency.value = rate;
    lfoGain.gain.value = depth;
    lfo.connect(lfoGain).connect(sway.gain);
    s.connect(f).connect(sway).connect(g).connect(out);
    s.start();
    lfo.start();
    return g;
  }

  // 1초쯤마다 부른다. env = { night, rain, sea }
  function ambience(env) {
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!beds) beds = { water: bed(420, 'lowpass', .23, .6), rain: bed(3200, 'highpass', 4, .15), wind: bed(260, 'bandpass', .09, .7) };
      const on = ambient && !env.quiet ? 1 : 0, t = ctx.currentTime;
      beds.water.gain.setTargetAtTime(on * (env.sea ? .12 : .05), t, .6);
      beds.rain.gain.setTargetAtTime(on * (env.rain ? .07 : 0), t, .8);
      beds.wind.gain.setTargetAtTime(on * .03, t, 1);
      if (!on || env.rain || t < chirpAt) return;
      chirpAt = t + 1.5 + Math.random() * 4;
      if (env.night) for (let i = 0; i < 6; i++) tone(4300, i * .07, .045, .012, 'sine');
      else {
        const f = 2200 + Math.random() * 1500;
        for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) tone(f, i * .13, .1, .022, 'sine', f * 1.35);
      }
    } catch (e) { /* 배경음은 없어도 된다 */ }
  }

  root.Sound = {
    play, ambience,
    unlock() { try { ready().resume(); } catch (e) { /* 소리 없는 환경 */ } },
    setVolume(v) { volume = v; if (out) out.gain.value = v; },
    setAmbient(on) { ambient = on; }
  };
})(this);
