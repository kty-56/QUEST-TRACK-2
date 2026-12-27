// 코드로 만드는 효과음·자연 소리·음악 (파일 없음)
// 소리 하나하나는 synth() 가 파형으로 미리 구워 두고(뒤에서 도는 작업자), 놀 때는 구운 것을 틀기만 한다.
(function (root) {
  'use strict';

  // ==== 1. 굽는 곳. 작업자에게 글로 넘기므로 바깥 변수를 쓰지 않는다 ====
  function synth() {
    const R = 32000, TAU = Math.PI * 2;
    let seed = 1;
    const rnd = () => { // 같은 이름은 늘 같은 소리가 나게 씨앗이 있는 난수
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    const between = (a, b) => a + (b - a) * rnd();
    const clip = v => Math.min(1, Math.max(0, v));
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);

    // ---- 재료 ----
    // 줄어드는 사인. to 를 주면 음이 미끄러진다
    function ping(b, at, f, amp, decay, o) {
      o = o || {};
      const from = Math.round(at * R), rise = Math.max(1, (o.attack || .001) * R), n = Math.min(b.length - from, Math.round(decay * 6.5 * R + rise));
      const drop = Math.exp(-1 / (decay * R));
      if (f > R * .47) return;
      let e = amp;
      if (o.to) {
        const pull = 1 - Math.exp(-1 / ((o.slide || decay) * R));
        let ph = 0, now = f;
        for (let i = 0; i < n; i++) {
          now += (o.to - now) * pull;
          ph += TAU * now / R;
          if (i > rise) e *= drop;
          b[from + i] += Math.sin(ph) * e * (i < rise ? i / rise : 1);
        }
        return;
      }
      const w = TAU * f / R, k = 2 * Math.cos(w), ph = (o.phase === undefined ? rnd() : o.phase) * TAU;
      let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w);
      for (let i = 0; i < n; i++) {
        const y = k * y1 - y2;
        y2 = y1; y1 = y;
        if (i > rise) e *= drop;
        b[from + i] += y * e * (i < rise ? i / rise : 1);
      }
    }

    // 여러 점을 지나는 값(지수로 이음)
    function path(points, p) {
      if (!Array.isArray(points)) return points;
      const x = Math.min(.9999, p) * (points.length - 1), i = Math.floor(x);
      return points[i] * Math.pow(points[i + 1] / points[i], x - i);
    }

    // 거른 잡음 한 덩어리. type lp|bp|hp, f 는 숫자나 지나갈 점들
    function noise(b, at, len, amp, o) {
      const from = Math.round(at * R), n = Math.min(b.length - from, Math.round(len * R));
      const rise = Math.max(1, (o.attack || .002) * R), drop = Math.exp(-1 / ((o.decay || len / 4) * R)), q = 1 / (o.q || .8), tail = n * .12;
      let e = amp, s1 = 0, s2 = 0, g = 0, a = 0;
      for (let i = 0; i < n; i++) {
        if (!(i & 15)) { g = Math.tan(Math.PI * Math.min(.46, path(o.f, i / n) / R)); a = 1 / (1 + g * (g + q)); }
        const x = rnd() * 2 - 1, hp = (x - (g + q) * s1 - s2) * a, bp = g * hp + s1, lp = g * bp + s2;
        s1 = g * hp + bp; s2 = g * bp + lp;
        if (i > rise) e *= drop;
        const up = i < rise ? i / rise : 1;
        b[from + i] += (o.type === 'lp' ? lp : o.type === 'hp' ? hp : bp * q) * e * up * up * (n - i < tail ? (n - i) / tail : 1);
      }
    }

    // 처음부터 끝까지 이어지는 잡음. 세기와 밝기가 느릿느릿 바뀐다
    function wash(b, amp, o) {
      const step = R / (o.rate || .5), q = 1 / (o.q || .7);
      let s1 = 0, s2 = 0, g = 0, a = 0, v0 = rnd(), v1 = rnd(), c0 = rnd(), c1 = rnd(), left = step, loud = 1;
      for (let i = 0; i < b.length; i++) {
        if (--left <= 0) { left = step; v0 = v1; v1 = rnd(); c0 = c1; c1 = rnd(); }
        if (!(i & 31)) {
          const p = 1 - left / step, m = p * p * (3 - 2 * p);
          loud = 1 - (o.depth || 0) * (1 - (v0 + (v1 - v0) * m));
          g = Math.tan(Math.PI * Math.min(.46, o.f * Math.pow(2, (o.wander || 0) * (c0 + (c1 - c0) * m - .5) * 2) / R));
          a = 1 / (1 + g * (g + q));
        }
        const x = rnd() * 2 - 1, hp = (x - (g + q) * s1 - s2) * a, bp = g * hp + s1, lp = g * bp + s2;
        s1 = g * hp + bp; s2 = g * bp + lp;
        b[i] += (o.type === 'lp' ? lp : o.type === 'hp' ? hp : bp * q) * amp * loud;
      }
    }

    // 물방울: 물속 공기 방울이 떨리는 소리. 작을수록 높고 빨리 죽는다
    function bubble(b, at, f, amp, rise) {
      const r = 3.26 / f, d = .13 / r + .0072 * Math.pow(r, -1.5);
      ping(b, at, f, amp, 1 / d, { to: f * (1 + (rise === undefined ? .25 : rise)), slide: 1.6 / d, attack: .0015 });
    }
    function bubbles(b, at, len, count, lo, hi, amp, bend) {
      for (let i = 0; i < count; i++) {
        const p = Math.pow(rnd(), bend || 1);
        bubble(b, at + p * len, lo * Math.pow(hi / lo, rnd()), amp * (.25 + .75 * rnd() * rnd()) * (1 - p * .6), between(.05, .5));
      }
    }
    // 튀었다 떨어지는 물방울들
    function rainDrops(b, at, len, count, amp) {
      for (let i = 0; i < count; i++) {
        const t = at + Math.pow(rnd(), 1.5) * len, a = amp * rnd() * rnd();
        noise(b, t, .012, a, { type: 'bp', f: between(2600, 6500), q: 1.5, decay: .002 });
        bubble(b, t + .004, between(1300, 3600), a * .7, .3);
      }
    }
    // 물이 갈라짐: 철썩(타격) + 꿀렁(몸통) + 물보라와 방울(꼬리)
    function water(b, at, size, amp) {
      noise(b, at, .1 + .22 * size, amp, { type: 'lp', f: [5200, 700], q: .7, attack: .0015, decay: .03 + .05 * size });
      ping(b, at, 210 - 120 * size, amp * (.2 + .32 * size), .035 + .06 * size, { to: 90 - 42 * size, slide: .05, attack: .003 });
      ping(b, at + .035 + .06 * size, 420 - 210 * size, amp * (.5 - .22 * size), .05 + .05 * size, { to: 900 - 420 * size, slide: .09, attack: .012 });
      noise(b, at + .01, .25 + .9 * size, amp * (.3 + .5 * size), { type: 'bp', f: [4200, 2000], q: .55, attack: .03 + .05 * size, decay: .07 + .2 * size });
      bubbles(b, at + .04, .2 + .5 * size, Math.round(6 + 26 * size), 380, 1900, amp * .3, 1.4);
      rainDrops(b, at + .09, .25 + .95 * size, Math.round(7 + 60 * size), amp * .55);
    }

    const tick = (b, at, f, amp, q) => noise(b, at, .016, amp, { type: 'bp', f, q: q || 2, attack: .0004, decay: .0025 });
    function modes(b, at, f, amp, decay, list) {
      for (const [ratio, a, d] of list) ping(b, at, f * ratio * between(.998, 1.002), amp * a, decay * d, { attack: .0006 });
    }
    const wood = (b, at, f, amp, d) => { modes(b, at, f, amp, d || .05, [[1, 1, 1], [2.57, .45, .5], [4.31, .22, .3]]); tick(b, at, f * 3.2, amp * .5, 1); };
    const metal = (b, at, f, amp, d) => { modes(b, at, f, amp, d, [[1, .8, 1], [1.004, .5, .9], [1.83, .55, .7], [2.71, .6, .55], [3.92, .35, .4], [5.2, .2, .25]]); tick(b, at, 6500, amp * .6, .8); };
    const bell = (b, at, f, amp, d) => { modes(b, at, f, amp, d, [[1, 1, 1], [1.002, .35, 1.1], [2.01, .3, .7], [2.98, .22, .5], [5.42, .16, .22], [8.1, .05, .1]]); tick(b, at, 5200, amp * .12, 1); };
    const creak = (b, at, f, amp) => { modes(b, at, f, amp, .014, [[1, 1, 1], [1.63, .6, .8], [2.41, .5, .6], [3.9, .3, .4]]); tick(b, at, f * 4, amp * .5, 1); };
    function drum(b, at, f, amp, d) {
      ping(b, at, f * 1.9, amp, d, { to: f, slide: .035, attack: .002 });
      ping(b, at, f * 1.6, amp * .3, d * .4, { attack: .002 });
      noise(b, at, .06, amp * .35, { type: 'lp', f: [1400, 260], attack: .001, decay: .014 });
    }
    // 뜯은 줄(카플러스-스트롱). soft 가 클수록 부드럽게 뜯는다
    function pluck(b, at, f, amp, len, soft) {
      const from = Math.round(at * R), n = Math.min(b.length - from, Math.round(len * R)), size = R / f - .5, N = Math.ceil(size) - 1, frac = N + 1 - size; // 한 바퀴가 꼭 한 주기가 되게(음정)
      const line = new Float32Array(N + 1), hold = Math.pow(.001, 1 / (f * len));
      let low = 0, mean = 0;
      for (let i = 0; i <= N; i++) { low += (rnd() * 2 - 1 - low) * (1 - soft); line[i] = low; mean += low; }
      for (let i = 0; i <= N; i++) line[i] -= mean / (N + 1);
      let at0 = 0, last = 0;
      const lift = amp / Math.max(.2, Math.sqrt(line.reduce((s, v) => s + v * v, 0) / N) * 3);
      for (let i = 0; i < n; i++) {
        const nx = at0 + 1 > N ? 0 : at0 + 1, y = line[at0] * (1 - frac) + line[nx] * frac;
        b[from + i] += y * lift * (i < 40 ? i / 40 : 1) * (n - i < 1500 ? (n - i) / 1500 : 1);
        line[at0] = (y * .5 + last * .5) * hold;
        last = y;
        at0 = nx;
      }
    }
    // 음높이 step(라디안/샘플)와 크기를 32샘플마다만 물어 돌리는 사인. 긴 음을 싸게 굽는다
    function spin(b, from, n, ask) {
      const ph = rnd() * TAU;
      let c = Math.cos(ph), s = Math.sin(ph), a = 0;
      for (let i = 0; i < n; i += 32) {
        const [w, to] = ask(i), cw = Math.cos(w), sw = Math.sin(w), m = Math.min(32, n - i), da = (to - a) / 32;
        for (let j = 0; j < m; j++) {
          const c1 = c * cw - s * sw;
          s = s * cw + c * sw; c = c1; a += da;
          b[from + i + j] += s * a;
        }
      }
    }
    // 길게 부는·켜는 음. bright 가 클수록 밝다
    function sing(b, at, len, f, amp, o) {
      const from = Math.round(at * R), n = Math.min(b.length - from, Math.round(len * R)), up = (o.attack || .08) * R, down = (o.release || .3) * R, bright = o.bright || .5;
      for (let h = 1; h <= (o.parts || 7); h++) {
        for (const off of o.detune ? [-o.detune, o.detune] : [0]) {
          const fh = f * h * (1 + off * between(.6, 1));
          if (fh > R * .45) continue;
          const vib = TAU * (o.vib === undefined ? 5 : o.vib) / R, a0 = amp / (o.detune ? 1.5 : 1) * Math.pow(h, -1.1);
          spin(b, from, n, i => {
            const e = Math.min(1, i / up) * Math.min(1, (n - i) / down);
            return [TAU * fh * (1 + (o.sway || .003) * Math.min(1, i / (R * .5)) * Math.sin(vib * i)) / R, a0 * e * Math.pow(e * bright + (1 - bright) * .25, (h - 1) * .35)];
          });
        }
      }
    }
    const strings = (b, at, len, m, amp) => sing(b, at, len, hz(m), amp, { attack: len * .3, release: len * .4, parts: 5, detune: .0035, bright: .35, vib: 4.6 });
    const kalimba = (b, at, m, amp) => { modes(b, at, hz(m), amp, .34 * Math.pow(2, (72 - m) / 24), [[1, 1, 1], [1.001, .3, 1.2], [2.02, .16, .5], [5.4, .22, .13], [8.9, .08, .06]]); tick(b, at, 1900, amp * .5, 1); };
    const chime = (b, at, m, amp, d) => bell(b, at, hz(m), amp, d || .6);

    // ---- 효과음. [길이, 가짓수, 만들기] ----
    const FX = {
      // 낚싯대가 휘며 삐걱, 옷깃 스치는 소리
      charge: [.75, 2, b => {
        noise(b, 0, .7, .55, { type: 'bp', f: [240, 380, 820], q: 1.1, attack: .42, decay: .1 });
        for (let i = 0; i < 9; i++) creak(b, .06 + i * .058 + rnd() * .02, 300 + i * 26 + rnd() * 40, .16 + i * .02);
      }],
      // 휙(대) + 웅(몸통) + 줄이 풀려 나가는 꼬리
      cast: [1.35, 2, b => {
        noise(b, 0, .42, 1.5, { type: 'bp', f: [420, 3000, 1100, 600], q: 1.4, attack: .1, decay: .07 });
        noise(b, .02, .34, .7, { type: 'lp', f: [260, 500, 180], q: 1, attack: .09, decay: .08 });
        tick(b, .13, 2600, .5);
        for (let t = .16, gap = .009; t < 1.15; t += gap, gap *= 1.035) tick(b, t, between(3200, 4300), .24 * Math.exp(-(t - .16) * 2.3), 3);
        noise(b, .15, 1.1, .2, { type: 'bp', f: [5200, 3400, 2400], q: .9, attack: .05, decay: .34 });
      }],
      splashS: [.7, 3, b => { water(b, .004, .16, .8); bubble(b, .05, between(620, 760), .7, .6); }],
      splashM: [1.2, 2, b => water(b, .004, .5, .9)],
      splashL: [2, 2, b => { water(b, .004, 1, 1); water(b, .16, .55, .4); drum(b, .01, 62, .4, .1); }],
      // 찌가 톡: 속 빈 찌 두드리는 소리와 작은 방울
      nibble: [.32, 3, b => {
        const f = between(760, 880);
        wood(b, .002, f, .45, .03);
        bubble(b, .012, between(900, 1200), .5, .5);
        bubble(b, .085, between(1300, 1700), .28, .5);
        noise(b, .004, .09, .12, { type: 'bp', f: [2600, 1400], decay: .02 });
      }],
      // 찌가 쑥: 깊은 꼴깍 + 대 끝 방울이 딸랑딸랑
      bite: [1.15, 2, b => {
        ping(b, .002, 190, .9, .1, { to: 520, slide: .1, attack: .008 });
        ping(b, .12, 260, .6, .07, { to: 640, slide: .08, attack: .008 });
        noise(b, 0, .2, .5, { type: 'lp', f: [2600, 500], decay: .04 });
        bubbles(b, .05, .4, 14, 420, 1500, .28);
        for (const [t, a] of [[.02, 1], [.105, .7], [.19, .95], [.27, .6], [.36, .8], [.45, .4]]) {
          modes(b, t, 1660 * between(.99, 1.01), a * .3, .13, [[1, 1, 1], [1.51, .7, .9], [2.32, .45, .6], [3.4, .3, .35]]);
          tick(b, t, 5600, a * .25, 1);
        }
      }],
      // 챔질: 채는 바람 + 줄이 팽팽해지는 퉁 + 물 갈라짐
      hook: [.95, 2, b => {
        noise(b, 0, .2, 1, { type: 'bp', f: [700, 3600, 1800], q: 1.2, attack: .045, decay: .035 });
        pluck(b, .05, 98, .75, .6, .35);
        pluck(b, .052, 196.8, .4, .45, .2);
        drum(b, .05, 74, .4, .05);
        water(b, .075, .34, .7);
      }],
      hookPerfect: [1.7, 1, b => {
        FX.hook[2](b);
        [74, 81, 86, 90].forEach((m, i) => chime(b, .1 + i * .045, m, .2 - i * .02, .55));
        noise(b, .1, 1.1, .05, { type: 'hp', f: 6500, attack: .1, decay: .25 });
      }],
      // 달아남: 물을 가르며 멀어지는 쏴아 + 드랙이 풀리기 시작
      run: [1.1, 2, b => {
        noise(b, 0, 1, 1, { type: 'bp', f: [500, 2100, 1300, 700], q: .8, attack: .12, decay: .24 });
        noise(b, 0, .7, .7, { type: 'lp', f: [240, 420, 160], attack: .06, decay: .18 });
        bubbles(b, .05, .8, 30, 420, 1700, .2);
        for (let t = .05, gap = .021; t < .8; t += gap, gap = Math.max(.0105, gap * .95)) metal(b, t, 2500, .06 * Math.exp(-t * 1.6), .006);
      }],
      reel: [.06, 4, b => { metal(b, .001, between(1700, 2000), .4, .006); wood(b, .003, 620, .3, .009); }],
      strain: [.3, 3, b => {
        for (let i = 0; i < 6; i++) creak(b, .005 + i * .03 + rnd() * .012, between(210, 290), .4 - i * .05);
        pluck(b, .01, 150, .15, .28, .5);
      }],
      // 줄 끊김: 딱! + 되튀며 처지는 줄 + 휘리릭
      snap: [1.2, 1, b => {
        noise(b, 0, .05, 2.6, { type: 'hp', f: 2200, attack: .0003, decay: .007 });
        creak(b, .001, 1350, 1);
        for (const [f, a] of [[660, .3], [994, .24], [1684, .2], [2510, .12]]) ping(b, .003, f, a, .16, { to: f * .36, slide: .13 });
        noise(b, .02, .45, .9, { type: 'bp', f: [6200, 2400, 700], q: 1.6, attack: .02, decay: .1 });
        drum(b, .003, 88, .26, .05);
        water(b, .3, .2, .16);
      }],
      // 놓침: 힘 빠진 퐁당 + 나직이 내려오는 두 음
      lost: [1.6, 1, b => {
        water(b, .004, .22, .38);
        kalimba(b, .13, 71, .5);
        kalimba(b, .36, 66, .46);
        kalimba(b, .365, 54, .26);
        bubbles(b, .2, .6, 9, 400, 900, .12);
      }],
      // 유혹: 대 끝을 살짝 까딱
      tease: [.42, 3, b => {
        noise(b, 0, .13, .4, { type: 'bp', f: [900, 1900, 1100], q: 1, attack: .035, decay: .025 });
        bubble(b, .05, between(820, 980), .55, .6);
        bubble(b, .13, between(1150, 1400), .32, .5);
        creak(b, .02, 520, .12);
      }],
      // 놀람: 물고기가 홱 돌아서는 소리
      spook: [.75, 2, b => {
        noise(b, 0, .34, .9, { type: 'bp', f: [1700, 700, 320], q: .9, attack: .012, decay: .06 });
        ping(b, .006, 240, .7, .07, { to: 90, slide: .06, attack: .004 });
        bubbles(b, .06, .4, 12, 360, 900, .3);
        noise(b, .1, .22, .3, { type: 'bp', f: [1300, 420], q: 1, attack: .02, decay: .05 });
      }],
      // 점프: 솟구치는 물기둥 + 꼬리 털기 + 후두둑
      jump: [1.7, 2, b => {
        noise(b, 0, .3, .8, { type: 'bp', f: [500, 2600], q: .8, attack: .11, decay: .06 });
        water(b, .1, .72, .9);
        for (let i = 0; i < 4; i++) noise(b, .3 + i * .062, .05, .36 - i * .05, { type: 'bp', f: [2300, 1000], q: 1, attack: .004, decay: .012 });
        rainDrops(b, .55, .8, 34, .3);
      }],
      // 버티기 성공: 줄이 스르륵 + 든든한 한 방 + 밝은 두 음
      dodge: [1.1, 1, b => {
        noise(b, 0, .3, .6, { type: 'bp', f: [2600, 1200, 600], q: 1.1, attack: .05, decay: .06 });
        drum(b, .06, 82, .55, .08);
        water(b, .07, .3, .22);
        kalimba(b, .09, 74, .38);
        kalimba(b, .17, 81, .42);
      }],
      // 마지막 저항: 물밑에서 치받는 두 번의 북 + 부풀어 오르는 저음
      surge: [1.8, 1, b => {
        noise(b, 0, 1.3, 1, { type: 'lp', f: [110, 420, 130], q: 1.2, attack: .32, decay: .3 });
        drum(b, .03, 56, .95, .16);
        drum(b, .25, 50, 1, .24);
        sing(b, 0, 1.2, hz(38), .26, { attack: .28, release: .55, parts: 8, bright: .7, detune: .006 });
        water(b, .24, .85, .75);
      }],
      // 지침: 긴 숨처럼 풀리는 물 + 편안한 세 음
      tired: [1.7, 1, b => {
        noise(b, 0, .9, .5, { type: 'bp', f: [1100, 600, 340], q: .7, attack: .2, decay: .2 });
        bubbles(b, .1, .8, 16, 340, 900, .26);
        [69, 74, 78].forEach((m, i) => kalimba(b, .12 + i * .13, m, .34));
        strings(b, .1, 1.4, 62, .05);
      }],
      // 줄 걷기: 점점 빨라지는 톱니 + 물 떨구기
      pickup: [.95, 2, b => {
        for (let t = .01, gap = .055; t < .55; t += gap, gap *= .93) { metal(b, t, 1850, .15 + t * .1, .006); wood(b, t + .002, 540, .14, .01); }
        water(b, .5, .14, .42);
        rainDrops(b, .58, .3, 8, .35);
      }],
      // 등급별 악구: 흔함은 두 음, 올라갈수록 악기가 는다
      junk: [.9, 1, b => {
        water(b, .003, .2, .35);
        modes(b, .05, 410, .5, .07, [[1, 1, 1], [1.47, .8, .8], [2.09, .6, .7], [2.9, .5, .5], [4.6, .3, .3]]);
        modes(b, .21, 372, .3, .06, [[1, 1, 1], [1.47, .8, .8], [2.09, .6, .7], [2.9, .4, .5]]);
        noise(b, .05, .2, .25, { type: 'bp', f: [900, 400], decay: .04 });
      }],
      catch1: [1.1, 2, b => { kalimba(b, .01, 74, .5); kalimba(b, .1, 81, .55); bubble(b, .13, 1200, .16, .5); }],
      catch2: [1.4, 1, b => { [74, 78, 81].forEach((m, i) => { kalimba(b, .01 + i * .085, m, .5); }); kalimba(b, .29, 86, .5); chime(b, .29, 86, .08, .5); }],
      catch3: [2, 1, b => {
        [69, 74, 76, 81, 83].forEach((m, i) => { pluck(b, .01 + i * .07, hz(m), .5, 1.3, .3); kalimba(b, .01 + i * .07, m, .26); });
        [86, 90].forEach((m, i) => chime(b, .38 + i * .02, m, .22, .6));
        strings(b, .3, 1.5, 62, .05); strings(b, .3, 1.5, 69, .05);
      }],
      catch4: [2.9, 1, b => {
        drum(b, .005, 66, .6, .16);
        [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => pluck(b, .01 + i * .052, hz(m), .48, 1.9, .28));
        for (const m of [50, 62, 66, 69, 76]) strings(b, .08, 2.6, m, .055);
        [81, 86, 88, 93].forEach((m, i) => { chime(b, .48 + i * .13, m, .24, .8); kalimba(b, .48 + i * .13, m, .2); });
        noise(b, .3, 1.8, .06, { type: 'hp', f: 6000, attack: .3, decay: .4 });
      }],
      // 전설: 북 → 부풀어 오르는 화음 → 네 음 부름 → 쏟아지는 방울
      legend: [5, 1, b => {
        drum(b, .005, 52, 1, .3); drum(b, .3, 58, .5, .2); drum(b, .92, 49, .95, .34);
        noise(b, .15, .8, .14, { type: 'bp', f: [900, 5200], q: .7, attack: .72, decay: .05 });
        for (let i = 0; i < 12; i++) pluck(b, .34 + i * .046, hz([62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88][i]), .16 + i * .016, 1.6, .3);
        for (const m of [43, 55, 59, 62, 66]) strings(b, .05, 1.25, m, .055);
        for (const m of [38, 50, 57, 62, 66, 69, 76]) strings(b, .72, 4.1, m, .06);
        for (const [t, m, l] of [[.92, 69, .26], [1.18, 74, .26], [1.44, 76, .26], [1.7, 81, 1.7]]) {
          sing(b, t, l + .14, hz(m), .17, { attack: .04, release: .16 + l * .3, parts: 8, bright: .75, sway: .004 });
          chime(b, t, m + 12, .13, .9);
        }
        [98, 93, 90, 88, 86, 81, 86, 90, 93, 98].forEach((m, i) => chime(b, 2 + i * .11, m, .1 * (1 - i * .04), .8));
        noise(b, .92, 3, .05, { type: 'hp', f: 6500, attack: .2, decay: .8 });
      }],
      // 신화: 바다 밑이 울리고, 뿔피리와 합창이 두 번 올라선 뒤 종이 쏟아진다
      myth: [7.6, 1, b => {
        ping(b, .005, 74, 1, .7, { to: 31, slide: .5, attack: .01 });
        noise(b, 0, 1.5, .5, { type: 'lp', f: [90, 260, 700], q: .9, attack: 1.1, decay: .14 });
        for (const [t, f, a] of [[.005, 44, 1], [.5, 52, .5], [.78, 52, .6], [1.02, 56, .7], [1.24, 41, 1], [2.72, 41, 1], [2.98, 50, .45], [4.2, 38, 1]]) drum(b, t, f, a, .36);
        for (const m of [38, 45, 50, 57, 62]) strings(b, .05, 1.7, m, .06);
        // 두 단계로 밝아지는 화음, 마지막은 활짝
        for (const [t, l, chord] of [[1.24, 1.9, [34, 46, 53, 58, 62, 65, 70]], [2.72, 1.9, [36, 48, 55, 60, 64, 67, 72]], [4.2, 3.3, [38, 50, 57, 62, 66, 69, 74, 78, 81]]]) {
          for (const m of chord) strings(b, t, l, m, .055);
          for (const m of chord.slice(0, 3)) sing(b, t, l * .8, hz(m), .1, { attack: .05, release: l * .4, parts: 9, bright: .85, sway: .003, detune: .002 });
          metal(b, t, 1240, .1, .9); noise(b, t, 1.8, .11, { type: 'hp', f: 5200, attack: .006, decay: .45 });
        }
        for (const [t, m, l] of [[1.24, 65, .7], [1.98, 70, .68], [2.72, 72, .7], [3.46, 76, .68], [4.2, 81, 2.6]]) {
          sing(b, t, l + .16, hz(m), .19, { attack: .035, release: .18 + l * .3, parts: 10, bright: .9, sway: .004, detune: .0016 });
          sing(b, t, l + .16, hz(m - 12), .1, { attack: .05, release: .2 + l * .3, parts: 7, bright: .7 });
          chime(b, t, m + 12, .14, 1);
        }
        for (let i = 0; i < 20; i++) pluck(b, 3.3 + i * .045, hz([62, 64, 67, 69, 72, 74, 76, 79, 81, 84][i % 10] + (i > 9 ? 12 : 0)), .1 + i * .012, 1.5, .3);
        [105, 102, 98, 93, 90, 93, 98, 102, 105, 110].forEach((m, i) => chime(b, 4.7 + i * .13, m, .1 * (1 - i * .05), 1));
      }],
      // 바다 괴물이 올라올 때: 물속에서 우르르 → 낮게 으르렁
      roar: [4.6, 1, b => {
        noise(b, 0, 1.3, .9, { type: 'lp', f: [60, 140, 300], q: 1, attack: 1, decay: .2 });
        bubbles(b, .1, 1.3, 44, 110, 420, .5, .6);
        for (const [t, f, l, a] of [[.95, 58, 2.6, .5], [1, 87, 2.4, .3], [1.05, 61.5, 2.4, .4]]) sing(b, t, l, f, a, { attack: .35, release: 1.3, parts: 16, bright: .95, vib: 17, sway: .05, detune: .012 });
        noise(b, .95, 2.6, .85, { type: 'bp', f: [240, 520, 380, 170], q: 1.6, attack: .3, decay: .8 });
        water(b, 1, 1, .9); water(b, 1.35, .8, .5); drum(b, .98, 40, 1, .4);
      }],
      // 고래: 솟구치는 물소리와 길게 미끄러지는 노래
      whalesong: [5, 1, b => {
        for (const [t, f, to, d, a] of [[.05, 180, 420, .8, .4], [1.15, 400, 210, .9, .42], [2.5, 230, 560, .55, .3], [3.2, 520, 260, .7, .28]]) for (const [h, k] of [[1, 1], [2.01, .3], [3.02, .12]]) ping(b, t, f * h, a * k, d, { to: to * h, slide: d * .9, attack: .16 });
        water(b, .7, 1, .9); water(b, 2.5, 1, 1); drum(b, 2.5, 44, .9, .3);
      }],
      gale: [8, 1, b => {
        noise(b, 0, 7.9, .9, { type: 'bp', f: [160, 420, 620, 460, 640, 300, 140], q: 1.5, attack: 1.6, decay: 5 });
        noise(b, .4, 7.2, .3, { type: 'bp', f: [700, 1500, 1100, 1900, 900], q: 3.5, attack: 2, decay: 4 });
        noise(b, 0, 7.9, .7, { type: 'lp', f: [70, 120, 90], q: .8, attack: 1, decay: 5 });
        rainDrops(b, 1, 6, 130, .35);
      }],
      // 접시: 떨리는 두 음이 다가왔다가 빛기둥이 켜지고, 휙 사라진다
      saucer: [9.8, 1, b => {
        for (const [f, a] of [[196, .16], [294, .11], [392.5, .07]]) sing(b, .1, 9, f, a, { attack: 1.4, release: 1.2, parts: 4, bright: .5, vib: 6.5, sway: .03, detune: .004 });
        ping(b, 1.9, 220, .4, .6, { to: 880, slide: .5, attack: .2 });
        for (let i = 0; i < 26; i++) chime(b, 2.2 + i * .23, [81, 85, 88, 92][i * 3 % 4], .07, .3);
        ping(b, 8.5, 300, .45, .35, { to: 2400, slide: .4, attack: .12 }); noise(b, 8.5, 1.1, .4, { type: 'bp', f: [600, 5200], q: 1, attack: .3, decay: .25 });
      }],
      // 반짝이: 유리 가루가 위로 흩어짐
      shiny: [2.4, 1, b => {
        const up = [86, 88, 90, 93, 95, 98, 100, 102, 105];
        for (let i = 0; i < 18; i++) chime(b, .01 + i * .055 + rnd() * .02, up[Math.min(8, Math.floor(i / 2.2 + rnd() * 2))], .3 * (1 - i * .035), .35 + rnd() * .5);
        [74, 81, 86].forEach(m => chime(b, .02, m, .2, 1.1));
        noise(b, .02, 2, .07, { type: 'bp', f: [5200, 9500], q: .9, attack: .25, decay: .4 });
      }],
      boom: [1, 1, b => { drum(b, .003, 48, 1, .2); noise(b, 0, .5, .4, { type: 'lp', f: [500, 90], decay: .1 }); }],
      coin: [.6, 3, b => { metal(b, .002, between(2500, 2800), .5, .1); metal(b, .055, between(3000, 3300), .45, .13); metal(b, .1, 2300, .12, .05); }],
      // 팔기: 동전이 주르륵 쏟아지고 주머니에 툭
      sell: [1.2, 2, b => {
        for (let i = 0; i < 11; i++) metal(b, .01 + i * .042 + rnd() * .018, between(2100, 3700), .4 - i * .022, between(.05, .13));
        noise(b, .34, .2, .7, { type: 'lp', f: [900, 260], attack: .004, decay: .04 });
        wood(b, .345, 190, .4, .04);
        metal(b, .5, 2790, .22, .22);
      }],
      // 사기: 동전 하나 놓고, 물건이 나무 탁자에 놓이고, 맑은 확인음
      buy: [1.1, 1, b => {
        metal(b, .002, 2700, .35, .07);
        wood(b, .1, 240, .75, .055);
        noise(b, .1, .16, .4, { type: 'bp', f: [1500, 600], decay: .03 });
        kalimba(b, .19, 76, .36); kalimba(b, .27, 81, .4);
      }],
      // 강화: 망치질 세 번 → 달궈진 쇠가 울리며 빛남
      upgrade: [2.2, 1, b => {
        for (const [t, a] of [[.003, .55], [.17, .65], [.36, 1]]) {
          metal(b, t, 1180, a * .4, .16); wood(b, t, 260, a * .55, .05); noise(b, t, .03, a * .6, { type: 'hp', f: 3000, attack: .0004, decay: .004 });
        }
        [74, 78, 81, 86, 90].forEach((m, i) => chime(b, .42 + i * .05, m, .24, .7));
        for (const m of [50, 62, 69]) strings(b, .36, 1.7, m, .06);
        noise(b, .4, 1.4, .08, { type: 'bp', f: [3200, 8500], q: .8, attack: .3, decay: .3 });
      }],
      open: [.34, 1, b => { noise(b, 0, .24, .6, { type: 'bp', f: [700, 2100, 1500], q: .8, attack: .07, decay: .04 }); wood(b, .085, 520, .3, .022); wood(b, .125, 700, .22, .018); }],
      close: [.3, 1, b => { noise(b, 0, .2, .5, { type: 'bp', f: [1700, 600], q: .8, attack: .035, decay: .04 }); wood(b, .075, 420, .4, .024); }],
      click: [.09, 3, b => { wood(b, .001, between(980, 1080), .5, .011); tick(b, .001, 3800, .35); }],
      chat: [.24, 3, b => { bubble(b, .002, 1050, .6, .5); wood(b, .003, 1240, .3, .02); bubble(b, .07, 1500, .4, .4); }],
      emote: [.4, 2, b => { bubble(b, .002, 560, .7, .9); bubble(b, .07, 840, .6, .8); kalimba(b, .1, 83, .3); }],
      level: [1.7, 1, b => { [74, 78, 81, 86].forEach((m, i) => { chime(b, .01 + i * .09, m, .3, .55); kalimba(b, .01 + i * .09, m, .3); }); strings(b, .1, 1.4, 62, .05); }],
      levelup: [3.4, 1, b => {
        drum(b, .003, 64, .75, .2); drum(b, .52, 60, .75, .24);
        for (const m of [55, 59, 62, 67]) strings(b, 0, .85, m, .07);
        for (const m of [50, 57, 62, 66, 69, 74]) strings(b, .46, 2.8, m, .06);
        [67, 71, 74, 79, 81].forEach((m, i) => pluck(b, .02 + i * .07, hz(m), .35, 1.2, .3));
        [74, 78, 81, 86, 90, 93].forEach((m, i) => { pluck(b, .52 + i * .065, hz(m), .36, 1.7, .25); chime(b, .54 + i * .065, m, .14, .9); });
        noise(b, .4, 2.2, .06, { type: 'hp', f: 6000, attack: .2, decay: .5 });
      }],
      notice: [1.7, 1, b => { chime(b, .005, 81, .4, .7); chime(b, .17, 74, .42, .9); wood(b, .003, 700, .12); }],
      // 도착: 바람 한 자락과 먼 종
      place: [3, 1, b => {
        noise(b, 0, 1.9, .5, { type: 'bp', f: [280, 900, 420], q: .8, attack: .6, decay: .4 });
        bell(b, .3, hz(57), .3, 1.1); chime(b, .3, 69, .16, .9); chime(b, .62, 76, .13, .8);
        strings(b, .1, 2.6, 50, .07); strings(b, .1, 2.6, 57, .06);
      }],
      // 뿔피리: 숨 섞인 두 음
      horn: [2.6, 1, b => {
        for (const [t, l, m] of [[.01, .6, 55], [.62, 1.7, 62]]) {
          sing(b, t, l, hz(m), .4, { attack: .09, release: .22, parts: 12, bright: .95, sway: .004, detune: .0018 });
          sing(b, t + .02, l, hz(m - 12), .16, { attack: .12, release: .25, parts: 8, bright: .7 });
          noise(b, t, l * .8, .1, { type: 'bp', f: hz(m) * 3, q: 1.4, attack: .05, decay: .25 });
        }
      }]
    };

    // ---- 가끔 들리는 자연 소리 ----
    // 새 울음 한 마디: 음높이가 점들을 지나간다
    function call(b, at, len, f, amp, harm) {
      const from = Math.round(at * R), n = Math.min(b.length - from, Math.round(len * R));
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const p = i / n;
        ph += TAU * path(f, p) / R;
        let y = Math.sin(ph);
        for (let h = 1; h < (harm || []).length + 1; h++) y += Math.sin(ph * (h + 1)) * harm[h - 1];
        b[from + i] += y * amp * Math.pow(Math.sin(Math.PI * p), .6);
      }
    }
    const croak = (b, at, f, len, amp, rate) => {
      for (let t = 0; t < len; t += 1 / rate) {
        const a = amp * Math.sin(Math.PI * Math.min(1, .15 + t / len));
        modes(b, at + t, f, a, .009, [[1, 1, 1], [2.3, .5, .8], [3.6, .2, .6]]);
      }
    };
    const NATURE = {
      tit: [1.7, 3, b => { const f = between(.92, 1.08); for (let i = 0; i < 4; i++) { call(b, .02 + i * .36, .1, [4700 * f, 4500 * f], .5); call(b, .16 + i * .36, .14, [3500 * f, 3350 * f], .6); } }],
      warbler: [1.9, 3, b => { let t = .02; for (let i = 0; i < 9; i++) { const f = between(2300, 3700), l = between(.05, .2); call(b, t, l, [f, f * between(.7, 1.5), f * between(.8, 1.2)], between(.3, .6), [.08]); t += l + between(.02, .08); } }],
      cuckoo: [2.6, 1, b => { for (let i = 0; i < 2; i++) { call(b, .02 + i * 1.25, .2, [690, 705, 680], .7, [.12, .05]); call(b, .34 + i * 1.25, .32, [565, 560, 545], .7, [.12, .04]); } }],
      gull: [2.4, 3, b => { const f = between(.9, 1.12), n = 3 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) call(b, .02 + i * .4, .3, [820 * f, 1480 * f, 1250 * f, 900 * f], .4 - i * .04, [.7, .5, .35, .2]); }],
      owl: [2, 2, b => { const f = between(.96, 1.04); [[0, .16, 1120], [.34, .16, 1230], [.62, .4, 1010]].forEach(([t, l, p]) => call(b, .02 + t, l, [p * f, p * f * 1.02, p * f * .97], .6, [.06])); }],
      frog: [2.2, 4, b => { const f = between(680, 1050), n = 4 + Math.floor(rnd() * 5); for (let i = 0; i < n; i++) croak(b, .01 + i * .24, f, .13, .4, between(58, 66)); }],
      toad: [1.8, 2, b => { const f = between(300, 380); for (let i = 0; i < 3; i++) croak(b, .01 + i * .52, f, .3, .5, 34); }],
      plop: [1, 3, b => water(b, .004, between(.12, .4), .6)],
      rustle: [2.4, 2, b => { for (let i = 0; i < 4; i++) noise(b, i * .33 + rnd() * .2, 1, .4, { type: 'bp', f: [2600, 5200, 3300], q: .6, attack: .3, decay: .22 }); for (let i = 0; i < 26; i++) tick(b, .2 + rnd() * 1.6, between(2500, 6500), .3 * rnd()); }],
      buoy: [4, 1, b => { bell(b, .005, 523, .5, 1.1); bell(b, 1.15, 520, .34, 1); }],
      // 난파선: 물결에 밀려 삐걱대는 선체
      hull: [2.8, 3, b => {
        const f = between(.8, 1.2);
        for (let t = .02, gap = .1; t < 1.7; t += gap, gap *= t < .8 ? .9 : 1.12) creak(b, t, (150 + t * 90) * f, .5 * Math.sin(Math.min(1, t / 1.75) * Math.PI) + .08);
        if (rnd() < .7) { wood(b, 1.8, 96 * f, .5, .09); wood(b, 2.05, 118 * f, .25, .07); }
      }],
      // 먼 천둥
      rumble: [5.5, 3, b => { for (let i = 0; i < 5; i++) noise(b, i * between(.2, .75), 3, between(.4, 1), { type: 'lp', f: [150, 80, 48], q: .8, attack: between(.05, .5), decay: .6 }); noise(b, .02, 1, .1, { type: 'bp', f: [700, 200], q: .7, attack: .1, decay: .2 }); }],
      windbell: [4.2, 3, b => { const up = [81, 86, 88, 93, 95]; for (let i = 0; i < 5; i++) chime(b, .02 + i * .3 * rnd() + i * .16, up[Math.floor(rnd() * 5)], between(.14, .34), between(.8, 1.3)); }],
      // 얼음이 갈라지며 멀리까지 퍼지는 소리: 높은 음이 먼저 닿는다
      ice: [2.2, 3, b => {
        const f = between(.8, 1.25);
        for (const [t, a] of [[.004, 1], [.18, .4], [.31, .25]]) ping(b, t, 5200 * f, a * .6, .13, { to: 260 * f, slide: .05, attack: .001 });
        drum(b, .02, 58, .8, .22);
        for (let i = 0; i < 9; i++) creak(b, .25 + rnd() * .9, between(420, 1100), .1 * rnd());
      }]
    };

    // ---- 끊김 없이 도는 소리 ----
    const BEDS = {
      lap: [9, b => { // 잔물결
        wash(b, .5, { type: 'lp', f: 420, rate: .9, depth: .85, wander: .5 });
        wash(b, .1, { type: 'bp', f: 1500, rate: 1.3, depth: .95, wander: .4 });
        for (let t = .2; t < b.length / R - .4; t += between(.35, 1.1)) { bubble(b, t, between(420, 900), between(.05, .2), .4); if (rnd() < .5) bubble(b, t + .09, between(700, 1400), .08, .4); }
      }],
      babble: [8, b => { // 여울
        wash(b, .3, { type: 'bp', f: 620, q: .6, rate: 2.5, depth: .4, wander: .35 });
        wash(b, .12, { type: 'bp', f: 2300, q: .5, rate: 3, depth: .5, wander: .3 });
        wash(b, .3, { type: 'lp', f: 170, rate: 1, depth: .4 });
        for (let i = 0; i < b.length / R * 60; i++) bubble(b, rnd() * (b.length / R - .1), 340 * Math.pow(6, rnd()), .16 * rnd(), between(.05, .4));
      }],
      waves: [14, b => { // 밀려와 부서지고 쓸려 나감
        wash(b, .09, { type: 'lp', f: 240, rate: .5, depth: .4 });
        for (const [t, a] of [[-.6, .8], [4.1, 1], [8.6, .7], [13.4, .8]]) {
          const at = Math.max(0, t);
          noise(b, at, 4.6, a * .8, { type: 'lp', f: [260, 1300, 700, 300], q: .7, attack: 1.7, decay: .9 });
          noise(b, at + 1.3, 3.6, a * .26, { type: 'bp', f: [2400, 4600, 5400], q: .5, attack: .5, decay: 1 });
          bubbles(b, at + 1.7, 2.6, 90, 1200, 4200, a * .05, 1.2);
        }
      }],
      breeze: [9, b => { wash(b, .5, { type: 'bp', f: 420, q: .7, rate: .5, depth: .8, wander: .7 }); wash(b, .08, { type: 'bp', f: 3200, q: .5, rate: .5, depth: .95, wander: .4 }); }],
      reeds: [9, b => { wash(b, .4, { type: 'bp', f: 3600, q: .6, rate: .6, depth: .95, wander: .5 }); wash(b, .25, { type: 'bp', f: 700, q: .7, rate: .5, depth: .8, wander: .5 }); for (let i = 0; i < 70; i++) tick(b, rnd() * 9, between(2200, 6000), .16 * rnd() * rnd()); }],
      howl: [12, b => { // 눈보라 고개의 바람
        wash(b, .5, { type: 'bp', f: 330, q: 1, rate: .45, depth: .7, wander: .7 });
        wash(b, .4, { type: 'bp', f: 640, q: 9, rate: .6, depth: .9, wander: .55 });
        wash(b, .22, { type: 'bp', f: 1050, q: 12, rate: .5, depth: .98, wander: .4 });
        wash(b, .025, { type: 'hp', f: 4600, rate: .8, depth: .9 });
      }],
      rain: [7, b => { wash(b, .16, { type: 'hp', f: 3200, q: .6, rate: 1.2, depth: .3 }); wash(b, .22, { type: 'bp', f: 900, q: .5, rate: 1, depth: .3 }); rainDrops(b, 0, 9.5, 900, .5); }],
      insects: [9, b => { // 귀뚜라미 네 마리와 먼 여치
        for (const [f, gap, pulses, a] of [[4350, .62, 3, .5], [4720, .81, 4, .3], [3980, .97, 3, .34], [5150, .71, 5, .14]]) {
          for (let t = rnd() * gap; t < b.length / R - .3; t += gap * between(.94, 1.06)) {
            if (rnd() < .12) continue;
            for (let k = 0; k < pulses; k++) call(b, t + k * .034, .023, f, a * (.6 + k * .12), [.05]);
          }
        }
        for (let t = 0; t < b.length / R - .02; t += .021) call(b, t, .013, 6100, .028 * (1 + Math.sin(t * .7)));
      }],
      fire: [8, b => { // 모닥불
        wash(b, .3, { type: 'lp', f: 210, rate: 5, depth: .6, wander: .4 });
        wash(b, .05, { type: 'bp', f: 1700, q: .5, rate: 7, depth: .9 });
        for (let i = 0; i < 95; i++) { const t = rnd() * 8.8, a = Math.pow(rnd(), 4) * .9 + .04; noise(b, t, .02, a, { type: 'bp', f: between(900, 4800), q: 1.2, attack: .0004, decay: .003 }); if (a > .5) wood(b, t, between(500, 900), a * .3, .012); }
      }],
      // 릴 톱니와 도는 몸통. 재생 속도로 빠르기를 바꾼다
      reel: [2, b => {
        wash(b, .1, { type: 'bp', f: 1250, q: 1.4, rate: 8, depth: .5 });
        wash(b, .16, { type: 'lp', f: 300, rate: 4, depth: .5 });
        for (let i = 0; i < 46; i++) { const t = i / 20 + between(0, .003), a = .75 + .25 * Math.cos(i / 10 * TAU); metal(b, t, 1780, .2 * a, .006); wood(b, t + .002, 560, .2 * a, .011); if (i % 10 === 0) tick(b, t + .02, 2600, .16); }
      }],
      // 배 뒤에 단 작은 모터와 갈라지는 물
      motor: [2, b => {
        sing(b, 0, 2, 62, .3, { attack: .001, release: .001, parts: 9, bright: .62, sway: .003 });
        sing(b, 0, 2, 93.500, .1, { attack: .001, release: .001, parts: 6, bright: .6, sway: .004 });
        wash(b, .3, { type: 'lp', f: 520, rate: 7, depth: .5 });
        wash(b, .1, { type: 'bp', f: 1700, q: .8, rate: 3, depth: .6 });
      }],
      // 드랙이 풀리는 찌이익
      drag: [2, b => {
        for (let i = 0; i < 180; i++) { const t = i / 76 + between(0, .0016); metal(b, t, 2380, .26 * between(.7, 1), .007); if (i % 2) creak(b, t, 760, .16); }
        wash(b, .12, { type: 'bp', f: 3300, q: 1, rate: 9, depth: .4 });
      }],
      // 팽팽한 줄이 우는 소리와 대의 삐걱임
      strain: [4, b => {
        wash(b, .5, { type: 'bp', f: 430, q: 22, rate: 2.4, depth: .6, wander: .07 });
        wash(b, .3, { type: 'bp', f: 647, q: 26, rate: 2.9, depth: .7, wander: .07 });
        wash(b, .2, { type: 'bp', f: 1290, q: 22, rate: 3.4, depth: .8, wander: .06 });
        for (let t = .05; t < 4.6; t += between(.05, .28)) creak(b, t, between(190, 270), between(.05, .3));
      }]
    };

    // ---- 음악 악기. 한 음씩 구워 재생 속도로 옆 음을 낸다 ----
    const partials = (b, f, decay, list, attack, amp) => list.forEach((a, i) => { const n = i + 1; ping(b, .002, f * n * Math.sqrt(1 + .00035 * n * n), a * amp, decay * Math.pow(n, -.75), { attack }); });
    const INST = {
      piano: [3.2, (b, m) => { partials(b, hz(m), .85 * Math.pow(2, (62 - m) / 26), [1, .42, .2, .1, .06, .03], .007, .6); noise(b, 0, .07, .16, { type: 'lp', f: [900, 300], attack: .003, decay: .014 }); }],
      harp: [3, (b, m) => { pluck(b, .002, hz(m), .7, 2.9, .45); ping(b, .002, hz(m), .25, .5, { attack: .004 }); }],
      zither: [2.6, (b, m) => { // 뜯은 뒤 살짝 떠는 음
        const f = hz(m);
        for (let h = 1; h <= 9 && f * h < 9000; h++) {
          const a = .6 * Math.pow(h, -.95) * (h % 5 ? 1 : .3), d = .62 * Math.pow(h, -.7);
          spin(b, 0, b.length, i => { const t = i / R; return [TAU * f * h * (1 + .0055 * clip((t - .22) * 3) * Math.sin(TAU * 5.2 * t) + .008 * Math.exp(-t * 60)) / R, a * Math.exp(-t / d)]; });
        }
        tick(b, 0, 2100, .25, 1);
      }],
      vibes: [3.2, (b, m) => { modes(b, .002, hz(m), .6, .95, [[1, 1, 1], [3.98, .12, .3], [9.6, .03, .1]]); for (let i = 0; i < b.length; i++) b[i] *= 1 - .22 * (1 + Math.sin(i / R * TAU * 4.3)) / 2; }],
      glass: [3, (b, m) => { modes(b, .002, hz(m), .6, .8, [[1, 1, 1], [1.003, .5, 1], [2.005, .22, .6], [4.02, .1, .3], [6.7, .04, .12]]); }],
      bass: [2.6, (b, m) => partials(b, hz(m), .75, [1, .35, .12, .04], .014, .7)],
      pad: [5, (b, m) => sing(b, 0, b.length / R, hz(m), .3, { attack: .001, release: .001, parts: 6, detune: .004, bright: .22, sway: .0015, vib: .7 })]
    };

    // ---- 마무리 ----
    // 낮은 찌꺼기를 빼고, 가장 큰 순간의 체감 크기를 모두 같게 맞춘다(크기 차이는 트는 쪽에서 정한다)
    function level(b, target) {
      let x1 = 0, y1 = 0, h1 = 0, hx = 0, sum = 0, most = 1e-9, peak = 1e-9;
      const win = Math.round(.05 * R), ring = new Float32Array(win), dc = Math.exp(-TAU * 28 / R), sh = Math.exp(-TAU * 160 / R);
      for (let i = 0; i < b.length; i++) {
        const x = b[i], y = x - x1 + dc * y1;
        x1 = x; y1 = y; b[i] = y;
        h1 = sh * (h1 + y - hx); hx = y;
        const v = h1 * h1, k = i % win;
        sum += v - ring[k]; ring[k] = v;
        if (sum > most) most = sum;
        if (Math.abs(y) > peak) peak = Math.abs(y);
      }
      // 아주 짧은 타격은 꼭대기를 둥글게 눌러 '딱' 하는 힘은 남기고 크기를 맞춘다
      const g = Math.min(target / Math.sqrt(most / win), 3 / peak);
      for (let i = 0; i < b.length; i++) { const v = b[i] * g, a = Math.abs(v); b[i] = a < .55 ? v : Math.sign(v) * (.55 + .4 * Math.tanh((a - .55) / .4)); }
    }
    function seam(b, n) { // 꼬리를 머리에 겹쳐 이음매를 없앤다
      const fade = b.length - n, out = b.slice(0, n);
      for (let i = 0; i < fade; i++) { const p = i / fade * Math.PI / 2; out[i] = b[i] * Math.sin(p) + b[n + i] * Math.cos(p); }
      return out;
    }

    function bake(key) {
      const [kind, name, arg] = key.split(':');
      seed = 7;
      for (let i = 0; i < key.length; i++) seed = Math.imul(seed ^ key.charCodeAt(i), 16777619);
      let b;
      if (kind === 'bed') {
        const [sec, make] = BEDS[name], n = Math.round(sec * R);
        b = new Float32Array(n + Math.round(Math.min(1, sec * .15) * R));
        make(b);
        b = seam(b, n);
      } else if (kind === 'pad') { // 이어 붙일 수 있게 두 번 굽지 않고 겹친다
        const n = Math.round(INST.pad[0] * R);
        b = new Float32Array(n + R);
        INST.pad[1](b, +arg);
        b = seam(b, n);
      } else {
        const [sec, make] = kind === 'fx' ? [FX[name][0], FX[name][2]] : kind === 'far' ? [NATURE[name][0], NATURE[name][2]] : INST[name];
        b = new Float32Array(Math.round(sec * R));
        make(b, +arg);
        const out = Math.round(Math.min(.25 * R, b.length * .15)); // 여운이 뚝 끊기지 않게
        for (let i = 0; i < out; i++) b[b.length - 1 - i] *= i / out;
      }
      level(b, .2);
      return b;
    }
    const counts = {};
    for (const n in FX) counts['fx:' + n] = FX[n][1];
    for (const n in NATURE) counts['far:' + n] = NATURE[n][1];
    return { R, bake, counts };
  }

  // ==== 2. 구운 소리 보관 ====
  const kitchen = synth(), bank = new Map(), asked = new Set();
  let worker = null, queue = [], cooking = 0, ctx, mix, fxBus, bedBus, musicBus, echo, master;
  let volume = .7, ambient = true, music = null, wakeAt = -1e9; // music 을 따로 정하기 전에는 배경음을 따른다
  const now = () => performance.now(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rand = (a, b) => a + (b - a) * Math.random(), pick = list => list[Math.floor(Math.random() * list.length)];

  function startWorker() {
    if (worker !== null) return;
    worker = false;
    try {
      const url = URL.createObjectURL(new Blob([`const k=(${synth})();onmessage=e=>{const b=k.bake(e.data);postMessage({key:e.data,b},[b.buffer]);}`], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = e => { cooking--; if (!bank.has(e.data.key)) bank.set(e.data.key, e.data.b); cook(); };
      worker.onerror = () => { worker = false; queue = []; asked.clear(); };
    } catch (e) { worker = false; }
  }
  function cook() { while (worker && cooking < 2 && queue.length) { cooking++; worker.postMessage(queue.shift()); } }
  // 지금 필요한 것은 앞에, 미리 구워 두는 것은 뒤에 세운다
  function order(key, later) {
    if (asked.has(key) && (later || !queue.includes(key))) return;
    if (asked.has(key)) queue.splice(queue.indexOf(key), 1);
    asked.add(key);
    if (later) queue.push(key); else queue.unshift(key);
    cook();
  }

  // 구운 것을 준다. 없으면 부탁해 두고, 급하면(효과음) 그 자리에서 굽는다
  function sound(key, urgent) {
    let b = bank.get(key);
    if (!b) {
      if (!urgent && worker) {
        order(key);
        return null;
      }
      b = kitchen.bake(key);
    }
    if (b instanceof Float32Array) {
      if (!ctx) { bank.set(key, b); return null; }
      const buffer = ctx.createBuffer(1, b.length, kitchen.R);
      buffer.copyToChannel(b, 0);
      b = buffer;
    }
    bank.set(key, b);
    return b;
  }

  // 자주 쓰는 것부터 미리 구워 처음 누를 때 멈칫하지 않게
  let warmed = false;
  function warm() {
    if (warmed) return;
    warmed = true;
    startWorker();
    if (!worker) return;
    const first = ['click', 'open', 'close', 'charge', 'cast', 'splashS', 'nibble', 'bite', 'hook', 'catch1', 'place'];
    const names = Object.keys(kitchen.counts).filter(k => k.startsWith('fx:')).map(k => k.slice(3));
    for (const n of [...first, ...names.filter(x => !first.includes(x))]) for (let i = 0; i < kitchen.counts['fx:' + n]; i++) order(`fx:${n}:${i}`, true);
    for (const n in LOOPS) order('bed:' + n, true);
  }

  // ==== 3. 소리 길 ====
  // 효과음·자연·음악 → 압축기 → 부드러운 천장 → 소리 크기 → 스피커. 울림은 따로 보내 합친다
  function ready() {
    if (ctx) return ctx;
    ctx = new (root.AudioContext || root.webkitAudioContext)();
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    mix = gain(1);
    fxBus = gain(1);
    bedBus = gain(1);
    musicBus = gain(MUSIC);
    echo = gain(1);
    master = gain(volume);
    const comp = ctx.createDynamicsCompressor(), trim = gain(TRIM / 2), roof = ctx.createWaveShaper(), room = ctx.createConvolver(), low = ctx.createBiquadFilter();
    comp.threshold.value = -15;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = .004;
    comp.release.value = .22;
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) { // 들어온 것을 반으로 줄여 두었으니 ±2 까지 받는다. 절대 1 을 못 넘는다
      const v = (i / 2048 - 1) * 2, a = Math.abs(v);
      curve[i] = Math.sign(v) * (a < .6 ? a : .6 + .35 * Math.tanh((a - .6) / .35));
    }
    roof.curve = curve;
    // 산과 물에 부딪혀 돌아오는 짧은 울림
    const n = Math.round(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c), skip = Math.round(ctx.sampleRate * (.014 + c * .003));
      let s = 0;
      for (let i = skip; i < n; i++) { const p = i / n; s += (Math.random() * 2 - 1 - s) * (.55 - .42 * p); d[i] = s * Math.exp(-5.5 * p) * (1 - p); }
    }
    room.buffer = ir;
    low.type = 'highpass';
    low.frequency.value = 180; // 낮은 소리가 울리면 웅웅거린다
    for (const b of [fxBus, bedBus, musicBus]) b.connect(mix);
    echo.connect(low).connect(room).connect(mix);
    mix.connect(comp).connect(trim).connect(roof).connect(master).connect(ctx.destination);
    return ctx;
  }
  const MUSIC = 1.6;
  const TRIM = .62; // 압축기가 스스로 키우는 만큼 되돌린다

  function wake() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    const p = ctx.resume();
    if (p && p.catch) p.catch(() => {});
  }

  // 구운 소리 하나를 튼다. 끝나면 이은 것을 모두 끊어 쌓이지 않게 한다
  let voices = 0;
  function voice(buffer, o) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), nodes = [s, g], at = Math.max(ctx.currentTime, o.at || 0);
    s.buffer = buffer;
    s.playbackRate.value = o.rate || 1;
    g.gain.value = o.gain;
    let end = g;
    s.connect(g);
    if (o.dull) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.dull; end.connect(f); end = f; nodes.push(f); }
    if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; end.connect(p); end = p; nodes.push(p); }
    end.connect(o.bus);
    if (o.send) { const e = ctx.createGain(); e.gain.value = o.send; end.connect(e); e.connect(echo); nodes.push(e); }
    voices++;
    s.onended = () => { voices--; s.onended = null; for (const n of nodes) n.disconnect(); };
    s.loop = !!o.loop;
    s.start(at, o.offset || 0);
    if (o.stop) s.stop(o.stop);
    return { s, g };
  }

  // ==== 4. 효과음 ====
  // [크기, 음높이 흔들기, 울림, 음악 누르기(초), 급한 소리]
  const MIX = {
    charge: [.32, .05, .05], cast: [.75, .05, .12], nibble: [.95, .05, .1, .6], bite: [1.5, .02, .16, 1.6, 1], hook: [1.35, .04, .14, .8, 1], hookPerfect: [1.4, 0, .24, 1.4, 1],
    run: [.95, .05, .14, .8], reel: [.5, .08, 0], strain: [.4, .08, .04], snap: [2.3, 0, .2, 1.4, 1], lost: [.68, 0, .25, 1.4, 1],
    tease: [.5, .06, .06], spook: [1, .05, .1], jump: [1.3, .05, .2, 1, 1], dodge: [1.1, 0, .2, .8, 1], surge: [1.55, 0, .2, 1.6, 1], tired: [.9, 0, .22, 1, 1], pickup: [.55, .04, .06],
    splashS: [.7, .07, .1], splashM: [1, .06, .14], splashL: [1.3, .04, .2, 0, 1],
    junk: [.8, 0, .1, .6, 1], catch1: [.95, 0, .18, .9, 1], catch2: [1.05, 0, .22, 1.2, 1], catch3: [1.15, 0, .26, 1.9, 1], catch4: [1.4, 0, .3, 2.8, 1], legend: [1.7, 0, .32, 4.8, 1], myth: [1.9, 0, .36, 7, 1], roar: [1.7, .03, .34, 3.6, 1], whalesong: [1.3, .02, .42, 3.6, 1], gale: [1.1, .02, .16, 5, 1], saucer: [.95, 0, .34, 6, 1], shiny: [.85, 0, .35, 2.2, 1], boom: [1.2, 0, .2, 0, 1],
    coin: [.6, .03, .06], sell: [.8, .03, .1], buy: [.85, 0, .12], upgrade: [1.15, 0, .22, 1.6, 1], open: [.36, .03, .03], close: [.34, .03, .03], click: [.4, .03, 0],
    chat: [.52, .04, .06], emote: [.55, .04, .1], level: [.95, 0, .24, 1.4, 1], levelup: [1.45, 0, .28, 3, 1], notice: [.72, 0, .28, 1.4, 1], place: [.9, 0, .3, 1.6], horn: [1.05, 0, .4, 2.2, 1]
  };
  const lastPlay = {}, lastPick = {};
  let duckUntil = 0;

  function fx(name, o) {
    o = o || {};
    const m = MIX[name], count = kitchen.counts['fx:' + name];
    if (voices > (m[4] ? 90 : 60)) return; // 한꺼번에 몰려도 급한 소리 자리는 남긴다
    let v = Math.floor(Math.random() * count);
    if (count > 1 && v === lastPick[name]) v = (v + 1) % count; // 같은 소리가 연달아 나오면 기계 같다
    lastPick[name] = v;
    const buffer = sound(`fx:${name}:${v}`, true);
    voice(buffer, { at: ctx.currentTime + (o.at || 0), gain: m[0] * (o.gain || 1) * rand(.92, 1.06), rate: (o.rate || 1) * (1 + rand(-m[1], m[1])), send: m[2], bus: fxBus });
    if (m[3]) duckUntil = Math.max(duckUntil, ctx.currentTime + (o.at || 0) + m[3]);
  }

  // 여러 소리를 겹치는 것들
  const SPECIAL = {
    splash(size) {
      size = clamp(Number.isFinite(size) ? size : .35, 0, 1);
      fx(size < .45 ? 'splashS' : size < .75 ? 'splashM' : 'splashL', { gain: .65 + .55 * size, rate: size < .45 ? 1.18 - size * .5 : 1.15 - .2 * size });
    },
    caught(rarity, fish) {
      const r = clamp(Math.round(rarity) || 0, 0, 6), grade = fish && fish.grade || 0;
      if (!r || fish && fish.junk) return fx('junk');
      const big = clamp(.1 + r * .13 + grade * .12, 0, 1);
      SPECIAL.splash(big);
      if (grade >= 3) fx('boom', { at: .02, gain: grade > 3 ? 1.1 : .8 });
      if (fish && fish.cm > 800) { SPECIAL.splash(1); fx('splashL', { at: .75, rate: .62, gain: 1.4 }); fx('boom', { at: .75, rate: .7 }); } // 집채만 한 것이 솟는 소리
      fx(r === 6 ? 'myth' : r === 5 ? 'legend' : 'catch' + r, { at: .1 });
      if (fish && fish.shiny) fx('shiny', { at: r === 6 ? 4.8 : r === 5 ? 2.6 : .25 + r * .12 });
    },
    monster(kind) { fx({ whale: 'whalesong', tornado: 'gale', ufo: 'saucer' }[kind] || 'roar', { rate: kind === 'leviathan' ? 1.18 : 1 }); },
    slip: () => fx('lost'), missed: () => fx('lost'), land: () => SPECIAL.splash(.35), early: () => fx('spook')
  };
  const GAP = { chat: 250, coin: 60, click: 40, splash: 60, reel: 45, emote: 120, level: 400, notice: 300, horn: 500, monster: 900 };

  function play(name, arg, more) {
    try {
      if (!SPECIAL[name] && !MIX[name] || volume <= 0) return;
      if (!ctx) { // 사람이 한 번도 안 눌렀으면 브라우저가 소리를 막는다. 헛되이 만들지 않는다
        const act = root.navigator && root.navigator.userActivation;
        if (act && !act.hasBeenActive) return;
        ready();
        wakeAt = now();
      }
      if (ctx.state !== 'running') {
        wake();
        if (now() - wakeAt > 600) return; // 막힌 동안 쌓였다가 한꺼번에 터지지 않게
      }
      if (now() - (lastPlay[name] || -1e9) < (GAP[name] || 30)) return; // 소리만 안 겹치게, 화면의 글은 전부 보인다
      lastPlay[name] = now();
      if (SPECIAL[name]) SPECIAL[name](arg, more);
      else fx(name);
      duck();
    } catch (e) { /* 소리가 안 나는 환경에서도 게임은 진행 */ }
  }

  // ---- 상태를 따라 이어지는 소리 ----
  const LOOPS = {
    motor: { gain: l => .1 + .2 * l, rate: l => .6 + .75 * l, off: .25 },
    reel: { gain: l => .2 + .16 * l, rate: l => .55 + .5 * l, off: .05 },
    drag: { gain: l => .28 + .3 * l, rate: l => .72 + .42 * l, off: .07 },
    strain: { gain: l => .1 + .42 * l * l, rate: l => .82 + .42 * l, off: .12 }
  };
  const loops = {};
  let fightAt = -1e9;

  function loop(name, level) {
    const spec = LOOPS[name];
    if (!spec) return;
    const st = loops[name] || (loops[name] = { level: 0, at: 0, seen: 0, v: null }), t = now();
    level = clamp(+level || 0, 0, 1.8);
    st.seen = t;
    if (level === st.level || !ctx) return;
    if (level && st.level && (t - st.at < 45 || Math.abs(level - st.level) < .02)) return; // 매 프레임 불러도 싸게
    try {
      if (level && !st.v) {
        const buffer = ctx.state === 'running' && volume > 0 && sound('bed:' + name, true);
        if (!buffer) return;
        st.v = voice(buffer, { gain: 0, rate: spec.rate(level), loop: true, offset: Math.random() * buffer.duration, bus: fxBus, send: .05 });
      }
      st.level = level;
      st.at = t;
      if (!st.v) return;
      const c = ctx.currentTime;
      st.v.g.gain.setTargetAtTime(level ? spec.gain(level) : 0, c, level ? .03 : spec.off);
      if (level) { st.v.s.playbackRate.setTargetAtTime(spec.rate(level), c, .06); fightAt = c; }
    } catch (e) { /* 이어지는 소리는 없어도 된다 */ }
  }

  function tidyLoops(quiet) {
    for (const name in loops) {
      const st = loops[name];
      if (st.level && (quiet || now() - st.seen > 700)) loop(name, 0); // 화면이 멈춰 아무도 안 부르면 스스로 멈춘다
      if (st.level) fightAt = ctx.currentTime;
      else if (st.v && now() - st.at > 4000) { st.v.s.stop(); st.v = null; }
    }
  }

  // ==== 5. 자연 소리 ====
  // beds 는 늘 깔리는 것 [낮, 밤], cues 는 가끔 [이름, 언제, 사이(초) 최소, 최대, 크기]
  const PLACES = {
    lake: { beds: { lap: [.34, .3], breeze: [.12, .07], insects: [0, .1], fire: [.05, .12] }, cues: [['tit', 'day', 9, 24, .16], ['warbler', 'day', 8, 26, .17], ['cuckoo', 'day', 45, 110, .13], ['owl', 'night', 16, 45, .16], ['plop', 'any', 14, 40, .2], ['toad', 'night', 30, 80, .1]] },
    river: { beds: { babble: [.35, .32], breeze: [.12, .06], insects: [0, .07], fire: [.05, .11] }, cues: [['warbler', 'day', 7, 22, .18], ['tit', 'day', 10, 30, .15], ['rustle', 'any', 14, 40, .13], ['owl', 'night', 22, 60, .15], ['plop', 'any', 18, 50, .2]] },
    reservoir: { beds: { lap: [.17, .15], reeds: [.17, .11], insects: [0, .12], fire: [.05, .12] }, cues: [['frog', 'night', 2.5, 9, .15], ['frog', 'day', 25, 70, .1], ['toad', 'night', 9, 28, .13], ['warbler', 'day', 9, 26, .15], ['cuckoo', 'day', 40, 100, .12], ['rustle', 'any', 10, 28, .15], ['plop', 'any', 14, 40, .2]] },
    sea: { beds: { waves: [.5, .46], breeze: [.14, .12], fire: [.03, .08] }, cues: [['gull', 'day', 6, 22, .17], ['gull', 'night', 60, 140, .08], ['buoy', 'any', 24, 70, .1]] },
    glacier: { beds: { howl: [.3, .34], lap: [.08, .08], fire: [.05, .11] }, cues: [['ice', 'any', 13, 42, .24], ['plop', 'any', 26, 70, .15]] },
    reef: { beds: { waves: [.36, .33], breeze: [.16, .12], insects: [0, .05], fire: [.03, .08] }, cues: [['gull', 'day', 12, 40, .12], ['warbler', 'day', 10, 34, .14], ['plop', 'any', 12, 36, .2]] },
    volcano: { beds: { howl: [.2, .24], fire: [.42, .46], lap: [.14, .14] }, cues: [['plop', 'any', 5, 16, .26], ['toad', 'night', 30, 80, .07]] },
    blossom: { beds: { lap: [.18, .16], breeze: [.13, .08], insects: [0, .09], fire: [.03, .08] }, cues: [['warbler', 'day', 5, 16, .2], ['tit', 'day', 8, 22, .16], ['cuckoo', 'day', 35, 90, .12], ['frog', 'night', 12, 34, .09], ['plop', 'any', 10, 30, .2]] },
    swamp: { beds: { lap: [.13, .12], reeds: [.14, .1], insects: [.07, .17], fire: [.04, .1] }, cues: [['frog', 'any', 2.2, 7, .15], ['toad', 'any', 6, 20, .15], ['owl', 'night', 14, 40, .16], ['rustle', 'any', 9, 26, .15], ['plop', 'any', 8, 26, .22]] },
    cave: { beds: { howl: [.12, .14], lap: [.17, .17] }, cues: [['plop', 'any', 2, 7, .26], ['ice', 'any', 18, 50, .12]] },
    oasis: { beds: { breeze: [.2, .15], babble: [.1, .1], insects: [.03, .13], fire: [.03, .1] }, cues: [['tit', 'day', 14, 40, .12], ['rustle', 'any', 7, 22, .15], ['owl', 'night', 26, 70, .11], ['plop', 'any', 20, 55, .16]] },
    temple: { beds: { lap: [.24, .22], babble: [.13, .12], insects: [.04, .11], fire: [.03, .08] }, cues: [['plop', 'any', 5, 16, .24], ['cuckoo', 'day', 26, 70, .13], ['warbler', 'day', 14, 40, .13], ['frog', 'night', 14, 40, .1], ['owl', 'night', 20, 55, .14]] },
    wreck: { beds: { waves: [.62, .58], howl: [.16, .22], breeze: [.12, .1], fire: [.03, .07] }, cues: [['hull', 'any', 6, 19, .24], ['rumble', 'any', 14, 44, .3], ['gull', 'day', 16, 50, .13], ['buoy', 'any', 22, 60, .13]] },
    cloud: { beds: { breeze: [.24, .2], howl: [.07, .09], babble: [.12, .11], fire: [.03, .07] }, cues: [['windbell', 'any', 6, 20, .14], ['warbler', 'day', 18, 50, .11], ['plop', 'any', 24, 60, .14]] }
  };
  const beds = {}, cueAt = {};
  let here = null;

  function setBed(name, value) {
    const t = ctx.currentTime;
    let b = beds[name];
    if (!b) {
      if (value <= 0) return;
      const buffer = sound('bed:' + name);
      if (!buffer) return;
      const g = ctx.createGain(), d = buffer.duration, first = Math.random() * d;
      g.gain.value = 0;
      g.connect(bedBus);
      // 같은 소리를 다른 자리에서 좌우로 틀어 넓게(파도는 밀려오는 박자가 살아 있게 조금만 어긋나게)
      b = beds[name] = { g, value: 0, still: 0, v: [voice(buffer, { gain: .8, pan: -.75, loop: true, offset: first, bus: g }), voice(buffer, { gain: .8, pan: .75, loop: true, offset: (first + d * (name === 'waves' ? .03 : .47)) % d, rate: .985, bus: g })] };
    }
    if (Math.abs(b.value - value) > .001) {
      b.value = value;
      b.still = t;
      b.g.gain.setTargetAtTime(value, t, value ? 1.1 : .7);
    } else if (!value && t - b.still > 6) { // 다 잦아든 것은 치운다
      b.v.forEach(v => v.s.stop());
      b.g.disconnect();
      delete beds[name];
    }
  }

  // 1초쯤마다 부른다. env = { place, hour, night, rain, quiet } (place 가 없으면 sea 로 짐작한다)
  function ambience(env) {
    if (!ctx) return;
    try {
      if (ctx.state !== 'running') { if (!env.quiet) wake(); return; }
      const id = PLACES[env.place] ? env.place : env.sea ? 'sea' : 'lake', spec = PLACES[id], t = ctx.currentTime;
      const on = ambient && !env.quiet && volume > 0, wet = env.rain && id !== 'glacier', storm = env.rain && id === 'glacier', want = {};
      tidyLoops(env.quiet);
      duck();
      if (on) {
        for (const n in spec.beds) want[n] = spec.beds[n][env.night ? 1 : 0];
        if (wet) { want.rain = .29; want.insects = 0; want.fire *= .5; }
        if (storm) want.howl *= 1.45; // 이곳의 비는 눈이다. 빗소리 대신 바람이 세진다
      }
      for (const n in beds) if (!want[n]) setBed(n, 0);
      for (const n in want) setBed(n, want[n] || 0);
      if (here !== id) { here = id; for (const [n] of spec.cues) cueAt[id + n] = 0; }
      if (on) {
        const dawn = env.hour >= 5 && env.hour < 9;
        for (const [n, when, lo, hi, loud] of spec.cues) {
          if (when !== 'any' && (when === 'night') !== !!env.night) continue;
          const key = id + n + when, wild = !['frog', 'toad', 'ice', 'buoy', 'plop', 'hull', 'rumble', 'windbell'].includes(n);
          if (!(cueAt[key] > 0)) { cueAt[key] = t + rand(.3, 1) * lo; sound(`far:${n}:0`); continue; }
          if (t < cueAt[key]) continue;
          cueAt[key] = t + rand(lo, hi) * (dawn && wild ? .55 : 1) * (wet && n === 'frog' ? .6 : 1);
          if (wet && wild) continue; // 비 오면 새는 숨는다
          const buffer = sound(`far:${n}:${Math.floor(Math.random() * kitchen.counts['far:' + n])}`);
          if (!buffer || t - cueAt[key] > 0) { cueAt[key] = t + 1.5; continue; }
          const far = Math.random();
          voice(buffer, { at: t + Math.random() * .6, gain: loud * (1.15 - .6 * far), rate: rand(.95, 1.06), pan: rand(-.85, .85), dull: ['plop', 'ice', 'rumble', 'windbell'].includes(n) ? 0 : 7500 - far * 4500, send: loud * (.4 + far * .7), bus: bedBus });
        }
      }
      compose(id, !!env.night, (music === null ? ambient : music) && !env.quiet && volume > 0);
    } catch (e) { /* 배경음은 없어도 된다 */ }
  }

  // ==== 6. 음악. 정해진 곡이 없고 두 마디씩 지어 낸다 ====
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], LYDIAN = [0, 2, 4, 6, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
  const WARM = [[0, 5, 3, 4], [0, 2, 3, 0], [3, 4, 2, 5], [0, 3, 5, 4], [3, 0, 4, 5]], DARK = [[0, 3, 0, 6], [0, 2, 3, 6], [0, 6, 3, 0], [3, 0, 6, 0]], OPEN = [[0, 1, 5, 4], [0, 1, 0, 4], [5, 1, 4, 0], [0, 4, 5, 1]]; // 선법마다 탁하게 부딪히는 화음은 빼 두었다
  const SONGS = {
    lake: { day: [62, MAJOR, 68, ['piano', 'harp']], night: [59, DORIAN, 58, ['vibes', 'piano']] },
    river: { day: [67, MAJOR, 78, ['harp', 'piano']], night: [64, DORIAN, 62, ['piano', 'harp']] },
    reservoir: { day: [65, MAJOR, 64, ['zither', 'harp']], night: [62, MINOR, 56, ['zither', 'vibes']] },
    sea: { day: [64, LYDIAN, 72, ['vibes', 'harp']], night: [61, DORIAN, 58, ['piano', 'vibes']] },
    glacier: { day: [66, LYDIAN, 60, ['glass', 'piano']], night: [63, DORIAN, 52, ['glass', 'vibes']] },
    reef: { day: [67, LYDIAN, 80, ['vibes', 'harp']], night: [62, MAJOR, 62, ['vibes', 'glass']] },
    volcano: { day: [57, MINOR, 66, ['zither', 'piano']], night: [55, MINOR, 56, ['zither', 'glass']] },
    blossom: { day: [69, MAJOR, 66, ['zither', 'harp']], night: [64, DORIAN, 56, ['zither', 'vibes']] },
    swamp: { day: [58, DORIAN, 58, ['zither', 'vibes']], night: [56, MINOR, 52, ['vibes', 'glass']] },
    cave: { day: [61, LYDIAN, 54, ['glass', 'vibes']], night: [58, DORIAN, 50, ['glass', 'piano']] },
    oasis: { day: [62, DORIAN, 74, ['zither', 'harp']], night: [57, MINOR, 60, ['zither', 'vibes']] },
    temple: { day: [64, DORIAN, 60, ['harp', 'glass']], night: [59, MINOR, 54, ['harp', 'glass']] },
    wreck: { day: [57, DORIAN, 60, ['piano', 'zither']], night: [54, MINOR, 52, ['piano', 'glass']] },
    cloud: { day: [69, LYDIAN, 64, ['harp', 'glass']], night: [66, LYDIAN, 54, ['glass', 'harp']] }
  };
  const TUNE = { piano: 1, harp: .85, zither: .8, vibes: .95, glass: .75 };
  const RHYTHMS = [[0, 3, 4, 8, 11], [0, 2, 4, 6, 8], [2, 4, 7, 8], [0, 6, 8, 14], [0, 4, 6, 8, 12], [0, 3, 6, 8], [4, 6, 8, 10, 12]];
  const STEPS = [-2, -1, -1, 1, 1, 2, 0, 1, -1, 3];
  const ARPS = [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 2, 3, 1, 2], [0, null, 2, null, 3, null, 1, null], [0, 1, 3, null, 2, null, 3, null]];
  let song = null;

  // 급하고 큰 소리가 날 때는 음악이 물러난다. 싸우는 동안은 내내 작게
  function duck() {
    const t = ctx.currentTime, to = MUSIC * (t < duckUntil ? .4 : t - fightAt < 1.6 ? .6 : 1);
    if (duck.to === to) return;
    duck.to = to;
    musicBus.gain.setTargetAtTime(to, t, to < MUSIC ? .09 : .9);
  }

  function endSong() {
    if (!song) return;
    const old = song;
    song = null;
    old.out.gain.cancelScheduledValues(ctx.currentTime);
    old.out.gain.setTargetAtTime(0, ctx.currentTime, .5);
    for (const v of old.live) if (v.s.onended) { try { v.s.stop(ctx.currentTime + 3); } catch (e) { /* 이미 끝남 */ } }
    old.over = ctx.currentTime + 3.5;
    endSong.old.push(old);
  }
  endSong.old = [];

  function note(inst, midi, at, gain, pan) {
    const near = 50 + Math.round(clamp(midi - 50, 0, 36) / 12) * 12, buffer = sound(`inst:${inst}:${near}`);
    if (!buffer) return;
    song.live.add(voice(buffer, { at, gain: gain * (TUNE[inst] || 1), rate: Math.pow(2, (midi - near) / 12), pan, send: gain * .55, bus: song.out }));
  }
  function padNote(midi, at, len, gain, pan) {
    const near = 50 + Math.round(clamp(midi - 50, 0, 24) / 12) * 12, buffer = sound(`pad:pad:${near}`);
    if (!buffer) return;
    const v = voice(buffer, { at, gain: 0, rate: Math.pow(2, (midi - near) / 12), pan, loop: true, offset: Math.random() * 4, stop: at + len + 3.2, bus: song.out });
    v.g.gain.setValueAtTime(0, at);
    v.g.gain.linearRampToValueAtTime(gain, at + len * .45);
    v.g.gain.setValueAtTime(gain, at + len * .8);
    v.g.gain.setTargetAtTime(0, at + len * .8, .75);
    song.live.add(v);
  }

  function newTune(s) { // 한 바퀴 돌 때마다 화음 진행·가락·반주를 새로
    const [root0, scale, bpm, band] = SONGS[s.place][s.night ? 'night' : 'day'];
    const dark = scale === DORIAN || scale === MINOR;
    Object.assign(s, { root: root0 + pick([0, 0, 0, -5, 2]), scale, beat: 30 / (bpm * rand(.94, 1.05)), penta: dark ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5] });
    [s.lead, s.under] = Math.random() < .75 ? band : [band[1], band[0]];
    const book = dark ? DARK : scale === LYDIAN ? OPEN : WARM;
    s.chords = pick(book.filter(c => c !== s.chords));
    s.other = pick(book.filter(c => c !== s.chords));
    s.arp = pick(ARPS);
    const motif = () => pick(RHYTHMS).map((at, i) => ({ at, move: i ? pick(STEPS) : 0, loud: rand(.7, 1) }));
    s.a = motif();
    s.b = motif();
    // 도입(가락 없음) → A A' B A → 숨 고르기 → 다시 → 쉼. 세 번에 한 번은 가락을 짧게
    s.plan = ['pad', 'arp', 'A', 'A2', 'B', 'A3', 'pad', ...(Math.random() < .6 ? ['B', 'A2', 'A3'] : []), 'end'];
  }

  const degree = (s, d) => s.root + s.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

  function twoBars(s, part, t) {
    const e = s.beat, set = part === 'B' ? s.other : s.chords, k = s.unit % 2 * 2, pair = [set[k], set[k + 1]];
    pair.forEach((d, bar) => {
      const at = t + bar * 8 * e, len = 8 * e;
      const low = degree(s, d) - 12 - (degree(s, d) - 12 > 56 ? 12 : 0);
      [[low + 0, -.3], [degree(s, d + 4) - 12, .35], [degree(s, d + 9) - 12, 0], ...(degree(s, d + 8) - degree(s, d) === 14 && degree(s, d + 9) - degree(s, d) === 16 && Math.random() < .5 ? [[degree(s, d + 8) - 12, .5]] : [])].forEach(([m, p]) => padNote(m, at, len, .036, p));
      if (part !== 'pad') note('bass', low < 45 ? low + 12 : low, at, .13, 0);
      if (part === 'pad' || part === 'end') return;
      const tones = [d, d + 4, d + 7, d + 9].map(x => degree(s, x) - (s.root > 63 ? 12 : 0));
      s.arp.forEach((n, i) => {
        if (n === null || Math.random() < (part === 'arp' ? .08 : .3)) return;
        note(s.under, tones[n], at + i * e + rand(-.008, .014), (i ? .065 : .085) * rand(.75, 1.1), rand(.15, .5));
      });
    });
    if (!'AB'.includes(part[0])) return;
    // 가락: 같은 움직임을 그때그때 화음의 음에서 다시 시작하고, 끝은 으뜸 쪽으로
    const line = part === 'B' ? s.b : s.a, wide = i => s.penta[((i % 5) + 5) % 5] + 7 * Math.floor(i / 5), top = part === 'B' ? 6 : 4;
    let p = 0, best = 99;
    for (let i = 0; i < 9; i++) { const gap = Math.min(...[0, 2, 4].map(c => Math.abs(((wide(i) - pair[0] - c) % 7 + 7) % 7))) * 3 + Math.abs(i - top); if (gap < best) { best = gap; p = i; } }
    line.forEach((n, i) => {
      if (i && Math.random() < .1) return;
      p = clamp(p + (part === 'A2' && i === line.length - 1 ? -n.move : n.move), 0, 10);
      if (part === 'A3' && i === line.length - 1) p = p > 7 ? 10 : p > 2 ? 5 : 0;
      note(s.lead, degree(s, wide(p)) + (s.root < 62 ? 12 : 0), t + n.at * e + rand(-.01, .02), .2 * n.loud, -.18);
    });
  }

  function compose(place, night, on) {
    const t = ctx.currentTime;
    endSong.old = endSong.old.filter(o => { if (t < o.over) return true; o.out.disconnect(); return false; });
    if (song && (!on || song.place !== place || song.night !== night)) endSong();
    if (!on) return;
    if (!song) {
      song = { place, night, out: ctx.createGain(), live: new Set(), next: t + 1.5, unit: 0 };
      song.out.connect(musicBus);
      newTune(song);
    }
    // 쓸 악기를 먼저 부탁해 두고 다 구워지면 시작한다
    const band = [...new Set([song.lead, song.under])], need = ['pad:pad:50', 'pad:pad:62', 'pad:pad:74', 'inst:bass:50', ...band.flatMap(i => [50, 62, 74, 86].map(m => `inst:${i}:${m}`))];
    if (need.filter(k => !sound(k)).length) { song.next = Math.max(song.next, t + 1); return; }
    for (const v of song.live) if (!v.s.onended) song.live.delete(v);
    if (song.next < t) song.next = t + .15; // 창이 숨어 시계가 밀렸으면 지금부터
    while (song.next < t + 2.5) {
      const part = song.plan.shift();
      if (!part || part === 'end') { // 한참 비워 두어 자연 소리만 듣게
        song.next += rand(9, 22);
        song.unit = 0;
        newTune(song);
        break;
      }
      twoBars(song, part, song.next);
      song.unit++;
      song.next += 16 * song.beat;
    }
  }

  // ==== 7. 밖에서 쓰는 것 ====
  root.Sound = {
    play, loop, ambience,
    unlock() {
      try {
        ready();
        if (ctx.state !== 'running') { wakeAt = now(); wake(); }
        warm();
      } catch (e) { /* 소리 없는 환경 */ }
    },
    setVolume(v) {
      volume = clamp(+v || 0, 0, 1);
      if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, .02);
    },
    setAmbient(on) { ambient = !!on; },
    setMusic(on) { music = !!on; }
  };

  // 전화나 다른 앱이 소리를 가져갔다 돌아온 휴대폰은 다시 누를 때 깨워야 한다
  if (root.addEventListener) {
    for (const type of ['touchend', 'pointerup', 'keydown']) root.addEventListener(type, () => { if (ctx && ctx.state !== 'running') { wakeAt = now(); wake(); } }, { passive: true, capture: true });
    root.addEventListener('load', () => setTimeout(() => { try { warm(); } catch (e) { /* 미리 굽기는 없어도 된다 */ } }, 2500));
  }
})(this);
