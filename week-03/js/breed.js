// 물고기 생김새: 종마다 몸매·머리·지느러미·무늬를 정한다. 도감 그림(fishart.js)과 입체 모습(props.js)이 같은 값을 쓴다.
// 길이는 머리끝에서 꼬리끝까지를 1 로 본다. t 는 코(0)에서 꼬리자루(1)까지, k 는 등(-1)에서 배(1)까지
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, SPAN = .86; // SPAN: 꼬리지느러미를 뺀 몸의 길이
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 몸의 윤곽을 일곱 자리에서 정하고 그 사이를 부드럽게 잇는다
  const AT = [0, .07, .2, .4, .62, .85, 1];
  // 몸의 틀. 지느러미와 꼬리는 아래의 이름으로 고른다. eye: [자리, 높이, 크기], wave: 헤엄칠 때 굽이치는 정도, slick: 비늘이 없는 정도
  const BODY = {
    slim: { top: [.004, .04, .072, .094, .08, .042, .03], bot: [.004, .036, .07, .094, .076, .04, .028], wid: [.004, .03, .048, .054, .042, .02, .009], dor: 'tri', an: 'tri', tail: 'fork', eye: [.105, .22, .019] },
    oval: { top: [.004, .062, .13, .168, .14, .068, .05], bot: [.004, .05, .105, .148, .118, .06, .046], wid: [.004, .046, .076, .088, .066, .028, .013], dor: 'carp', an: 'tri', tail: 'fork', eye: [.12, .3, .021] },
    trout: { top: [.004, .046, .088, .118, .1, .058, .046], bot: [.004, .044, .085, .114, .094, .054, .043], wid: [.004, .036, .058, .066, .05, .024, .013], dor: 'tri', an: 'tri', tail: 'square', eye: [.105, .26, .02], adi: true },
    deep: { top: [.004, .075, .18, .215, .165, .066, .048], bot: [.004, .062, .14, .185, .14, .06, .044], wid: [.004, .044, .072, .08, .056, .024, .012], dor: 'spiny', an: 'spiny', tail: 'fork', eye: [.125, .34, .027] },
    disc: { top: [.004, .085, .2, .27, .235, .085, .045], bot: [.004, .075, .19, .26, .225, .08, .043], wid: [.004, .032, .05, .054, .042, .02, .01], dor: 'long', an: 'long', tail: 'square', eye: [.12, .24, .026] },
    grouper: { top: [.016, .075, .14, .172, .15, .086, .068], bot: [.014, .07, .125, .15, .128, .076, .06], wid: [.012, .058, .088, .094, .07, .034, .018], dor: 'spiny', an: 'tri', tail: 'round', eye: [.13, .5, .021] },
    goby: { top: [.022, .062, .084, .084, .07, .05, .042], bot: [.016, .046, .06, .064, .056, .042, .036], wid: [.022, .062, .076, .06, .045, .025, .014], dor: 'two', an: 'low', tail: 'round', eye: [.1, .74, .019] },
    pike: { top: [.012, .03, .054, .068, .066, .046, .034], bot: [.012, .032, .056, .07, .066, .044, .032], wid: [.014, .032, .046, .052, .046, .026, .013], dor: 'rear', an: 'rear', tail: 'fork', eye: [.15, .5, .014] },
    long: { top: [.004, .024, .036, .038, .035, .026, .014], bot: [.004, .022, .034, .036, .033, .024, .013], wid: [.004, .022, .031, .032, .028, .016, .006], dor: 'eel', an: 'eel', tail: 'point', eye: [.055, .34, .009], wave: 13, swim: 1.5, slick: 1 },
    ribbon: { top: [.006, .03, .05, .052, .044, .024, .003], bot: [.006, .028, .046, .048, .04, .02, .003], wid: [.005, .013, .018, .018, .014, .007, .002], dor: 'crest', an: 'none', tail: 'none', eye: [.06, .2, .015], wave: 9, swim: 1.1, slick: 1 },
    flat: { top: [.004, .07, .17, .215, .19, .088, .05], bot: [.004, .062, .16, .21, .185, .086, .048], wid: [.004, .026, .036, .038, .03, .016, .009], dor: 'fringe', an: 'fringe', tail: 'round', eye: [.1, .34, .02] },
    tuna: { top: [.004, .05, .108, .142, .108, .034, .016], bot: [.004, .046, .102, .136, .1, .032, .015], wid: [.004, .042, .076, .09, .064, .024, .013], dor: 'tuna', an: 'sickle', tail: 'moon', eye: [.1, .16, .018], finlets: true, pec: ['std', 1.45], slick: .55 },
    sword: { top: [.014, .036, .09, .108, .084, .034, .018], bot: [.012, .032, .08, .096, .072, .03, .016], wid: [.012, .032, .056, .064, .046, .021, .012], dor: 'fore', an: 'sickle', tail: 'moon', eye: [.11, .1, .019], snout: ['sword', .26], pec: ['std', 1.45], pel: 'none', slick: .85 },
    shark: { top: [.008, .046, .078, .096, .076, .034, .02], bot: [.005, .024, .056, .074, .058, .028, .018], wid: [.012, .05, .072, .078, .054, .026, .014], dor: 'shark', an: 'nub', tail: 'shark', eye: [.13, .34, .011], pec: ['std', 1.9], mouth: 'under', gills: 5, slick: 1 },
    catfish: { top: [.02, .052, .074, .078, .064, .044, .034], bot: [.018, .05, .076, .08, .058, .036, .03], wid: [.036, .078, .088, .07, .044, .02, .01], dor: 'peg', an: 'catfish', tail: 'round', eye: [.085, .62, .009], barb: [4, 1], swim: 1.25, slick: 1 },
    sturgeon: { top: [.004, .024, .06, .076, .06, .03, .02], bot: [.004, .014, .046, .06, .048, .026, .018], wid: [.006, .03, .056, .066, .048, .02, .011], dor: 'rear', an: 'rear', tail: 'shark', eye: [.13, .34, .009], barb: [4, .35, .08], plates: true, slick: 1 },
    puffer: { top: [.022, .092, .165, .195, .15, .066, .044], bot: [.022, .084, .16, .205, .155, .064, .042], wid: [.024, .086, .14, .158, .1, .036, .018], dor: 'nub', an: 'nub', tail: 'round', eye: [.12, .5, .028], pel: 'none', slick: 1 },
    box: { top: [.03, .1, .15, .16, .15, .075, .04], bot: [.03, .1, .155, .165, .155, .075, .04], wid: [.03, .08, .12, .13, .11, .045, .018], dor: 'nub', an: 'nub', tail: 'round', eye: [.14, .56, .027], pel: 'none', slick: 1 },
    moon: { top: [.02, .12, .24, .3, .29, .27, .23], bot: [.02, .11, .23, .29, .28, .26, .22], wid: [.01, .05, .08, .09, .07, .03, .014], dor: 'mast', an: 'mast', tail: 'clavus', eye: [.12, .16, .018], pel: 'none', slick: 1 }
  };

  // 등·뒷지느러미: [시작, 끝, 높이들, 뒤로 눕는 정도, 결(spine 가시, gap 띄엄띄엄 선 가시)]
  const DORSAL = {
    none: [], tri: [[.41, .56, [.02, .09, .075, .05, .02], .5]], carp: [[.33, .74, [.03, .115, .1, .085, .078, .04], .35]],
    long: [[.24, .86, [.02, .06, .09, .11, .115, .06], .45]], spiny: [[.24, .56, [.03, .1, .125, .115, .1, .085], .2, 'spine'], [.56, .82, [.075, .115, .1, .05], .5]],
    two: [[.27, .44, [.02, .085, .075, .045, .012], .35, 'spine'], [.5, .82, [.04, .078, .07, .04], .45]], sail: [[.2, .78, [.06, .17, .21, .2, .16, .1, .04], .3]],
    fore: [[.13, .62, [.09, .2, .17, .12, .09, .07, .05, .03], .5], [.8, .85, [.01, .03, .01], .9]], rear: [[.7, .87, [.02, .085, .065, .02], .55]], shark: [[.34, .5, [.02, .085, .135, .13, .03], .62], [.79, .84, [.008, .03, .02], .9]],
    tuna: [[.28, .47, [.08, .1, .07, .045, .015], .35, 'spine'], [.54, .63, [.03, .13, .05, .015], .95]], eel: [[.32, 1, [.004, .024, .03, .032, .03, .024], .25]], crest: [[.05, .99, [.03, .034, .036, .034, .03, .024, .01], .1]],
    fringe: [[.05, .94, [.01, .05, .07, .078, .07, .05, .02], .15]], low: [[.3, .84, [.01, .04, .045, .04, .02], .35]], peg: [[.26, .33, [.02, .08, .05, .01], .35]], nub: [[.72, .84, [.02, .07, .06, .02], .5]],
    fan: [[.18, .52, [.14, .19, .205, .19, .14], .2, 'gap'], [.6, .8, [.05, .09, .07, .03], .4]], spikes: [[.22, .6, [.05, .075, .075, .065, .05], .3, 'gap']], mast: [[.72, .95, [.08, .2, .235, .15, .04], .22]],
    thread: [[.3, .82, [.04, .13, .1, .085, .075, .04], .35]], round: [[.45, .74, [.03, .09, .105, .1, .06], .3]], hump: [[.3, .5, [.02, .13, .15, .1, .03], .45]], mane: [[.04, .7, [.05, .1, .12, .1, .07, .03], .4, 'spine']]
  };
  const ANAL = {
    none: [], tri: [[.7, .83, [.02, .082, .06, .025], .5]], spiny: [[.62, .82, [.04, .11, .085, .04], .45, 'spine']], long: [[.42, .86, [.02, .06, .09, .11, .115, .06], .45]], rear: [[.74, .88, [.02, .078, .055, .015], .55]],
    sickle: [[.6, .69, [.03, .125, .05, .015], .95]], eel: [[.46, 1, [.004, .022, .026, .026, .022], .25]], fringe: [[.2, .94, [.02, .06, .076, .072, .05, .02], .15]], low: [[.52, .84, [.01, .045, .05, .045, .02], .4]],
    catfish: [[.44, .98, [.02, .055, .06, .055, .045, .02], .3]], nub: [[.76, .86, [.015, .06, .05, .015], .5]], mast: [[.74, .95, [.1, .3, .34, .2, .05], .22]], knife: [[.2, 1, [.02, .06, .075, .08, .075, .05], .25]], big: [[.55, .85, [.04, .13, .14, .1, .04], .45]]
  };
  // 꼬리: [길이, 갈라짐(음수면 둥글게), 높이, 아래쪽을 줄이는 정도, 끝만 뾰족하게]
  const TAIL = {
    none: null, fork: [.17, .46, 1], deep: [.19, .72, 1.25], moon: [.16, .76, 1.5], square: [.15, .1, 1.05], round: [.14, -.34, .8], fan: [.22, -.16, 1.65], veil: [.36, .34, 1.9], lyre: [.27, .84, 1.15, 0, 3], point: [.13, -.82, .5],
    shark: [.2, .7, 1.25, .5], clavus: [.045, -.3, 2.6], spade: [.2, -.55, 1.1], streamer: [.42, .93, 1.05, 0, 7], paddle: [.12, -.2, 1.25], whip: [.4, -.96, .16]
  };
  // 주둥이: [위아래 굵기, 옆 굵기, 끝의 굵기 배수, 아래로 휘는 정도]
  const SNOUT = { hammer: [.022, .135, 1, 0], needle: [.016, .013, .12, 0], sword: [.015, .012, .06, -.006], tube: [.026, .02, .75, 0], duck: [.032, .036, .62, 0], trunk: [.026, .02, .45, .075], saw: [.014, .034, .7, 0], paddle: [.016, .046, .9, -.01], cone: [.036, .03, .2, .004] };

  const last = l => l.length - 1;
  function along(list, at, t) {
    let i = 0;
    while (i < last(list) - 1 && at(i + 1) < t) i++;
    const k = clamp((t - at(i)) / (at(i + 1) - at(i)), 0, 1), a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(last(list), i + 2)];
    return Math.max(0, b + .5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))));
  }
  // 주둥이는 뾰족하지 않고 뭉툭하게 부풀어야 살아 있는 고기로 보인다
  const body = (list, t) => (t < AT[1] ? list[0] + (list[1] - list[0]) * Math.pow(Math.max(0, t) / AT[1], .52) : along(list, i => AT[i], t));
  const even = (list, u) => along(list, i => i / last(list), u);

  const pair = (v, name) => (Array.isArray(v) ? v : [v || name, 1]);
  const plain = art => (BODY[art.shape] ? art.shape : 'oval');
  // 한 종의 뼈대. art.form 에 적은 것만 바꾸고 나머지는 몸의 틀을 따른다
  function frame(art) {
    if (art.frame_) return art.frame_;
    const f = art.form || {}, name = BODY[f.body] ? f.body : plain(art), B = BODY[name], hill = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2)), h = f.h || 1, shift = clamp(f.peak || 0, -.14, .14);
    const line = (list, extra) => AT.map((t, i) => Math.max(.003, (body(list, clamp(t - shift * Math.sin(PI * t), 0, 1)) * h + extra(t)) * (i > 4 ? 1 + ((f.ped || 1) - 1) * (i - 4) / 2 : 1)));
    const top = line(B.top, t => (f.hump || 0) * .16 * hill(t, .21, .12) + (f.brow || 0) * .05 * hill(t, .07, .07)), bot = line(B.bot, t => (f.gut || 0) * .16 * hill(t, .42, .2) + (f.chin || 0) * .05 * hill(t, .08, .08));
    const wid = B.wid.map(w => w * (f.fat || 1) * Math.pow(h, .35)), grow = (table, spec, usual) => { const [kind, k = 1, from, to] = pair(spec, usual); return (table[kind] || table[usual]).map(([a, b, hs, lean, edge]) => [from === undefined ? a : from, to === undefined ? b : to, hs.map(v => v * k), lean, edge]); };
    const [tk, ts = 1] = pair(f.tail, B.tail), T = TAIL[tk] === undefined ? TAIL[B.tail] : TAIL[tk], [bn, bl = 1, bt = .025] = f.barb === 0 ? [0] : f.barb || B.barb || [0];
    const F = {
      name, top, bot, wid, dorsal: grow(DORSAL, f.dor, B.dor), anal: grow(ANAL, f.an, B.an), tail: T && [T[0] * ts, T[1], T[2] * ts, T[3] || 0, T[4] || 0], thread: f.thread || 0,
      eye: [B.eye[0], f.eyeAt === undefined ? B.eye[1] : f.eyeAt, B.eye[2] * (f.eye || 1)], pec: pair(f.pec || B.pec, 'std'), pel: f.pel || B.pel || 'std', adi: f.adi === undefined ? !!B.adi : !!f.adi, finlets: f.finlets === undefined ? !!B.finlets : !!f.finlets,
      snout: f.snout === 0 ? null : f.snout || B.snout || null, mouth: f.mouth || B.mouth || 'end', barbs: Array.from({ length: Math.min(4, bn) }, (_, i) => [bt + i * .014, .19 * bl * (1 - i * .2), i]), plates: f.plates === undefined ? !!B.plates : !!f.plates,
      spikes: f.spikes || 0, lure: f.lure || null, horn: f.horn || 0, gills: B.gills || 1, wave: B.wave || 5.5, swim: B.swim || 1, slick: f.slick === undefined ? B.slick || 0 : f.slick, curve: name === 'long' ? .034 : name === 'ribbon' ? .02 : 0, oneSide: name === 'flat'
    };
    Object.defineProperty(art, 'frame_', { value: F, configurable: true }); // 베낀 art 에는 따라가지 않는다
    return F;
  }

  // 등·뒷지느러미의 바깥선 높이. 가시가 선 지느러미는 끝이 들쭉날쭉하다
  function finTall([t0, t1, heights, , edge], u) {
    const h = even(heights, u), n = Math.max(5, Math.round((t1 - t0) * 30)), saw = Math.abs(((u * n) % 1) * 2 - 1);
    return edge === 'spine' && u < .96 ? h * (.76 + .24 * saw) : edge === 'gap' ? h * (.3 + .7 * Math.pow(saw, 3)) : h;
  }
  // 주둥이의 굵기: 머리 굵기(from)에서 시작해 thick 으로 매끄럽게 가늘어진다. u 는 뿌리(0)에서 끝(1)
  const taper = (from, thick, end, u) => { const k = Math.min(1, u * 1.7), s = k * k * (3 - 2 * k); return from * (1 - s) + thick * (1 - (1 - end) * u) * s; };
  // 꼬리 바깥선: v 는 위(1)에서 아래(-1). [뒤로 뻗은 길이, 높이]
  function tailEdge([len, fork, tall, lift, sharp], v) {
    const e = Math.abs(v), low = v < 0, reach = fork >= 0 ? 1 - fork * (1 - Math.pow(e, sharp || 1.15)) : 1 + fork * Math.pow(e, 2.2);
    return [len * reach * (low ? 1 - lift : 1), v * tall * .16 * (.55 + .45 * e) * (low ? 1 - lift * .6 : 1 + lift * .3)];
  }

  // ---- 색과 무늬 ----
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const fade = (hex, a) => `rgba(${rgb(hex).join()},${a})`;
  const light = hex => { const [r, g, b] = rgb(hex); return (r * .3 + g * .59 + b * .11) / 255; };
  const seeded = text => { let s = 7; for (const c of text) s = (s * 31 + c.codePointAt(0)) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  // 돌연변이는 색이 통째로 바뀐다. 무늬는 남기되 새 색에 맞춘다
  const ink = (art, c) => { if (!c) return mix(art.back, '#080d0c', .62); if (!art.mut) return c; return light(c) > .6 ? mix(art.belly, '#ffffff', .2) : light(c) > .3 ? art.fin : mix(art.back, '#080d0c', .6); };
  const dye = (art, key) => { const f = art.form || {}; return art.mut ? art.fin : f[key] || art.fin; };

  function blob(g, x, y, r, rand, sx = 1.3) { // sx: 가로로 늘이는 정도
    const n = 11, ks = Array.from({ length: n }, () => r * (.68 + rand() * .55)), p = i => { const a = i / n * TAU, k = ks[i % n]; return [x + Math.cos(a) * k * sx, y + Math.sin(a) * k]; };
    g.beginPath();
    for (let i = 0; i < n; i++) { const a = p(i), b = p((i + 1) % n), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) { const z = p(n - 1); g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } g.quadraticCurveTo(...a, ...m); }
    g.closePath(); g.fill();
  }
  // b = { at(t, k) → [x, y], L 몸길이, H 몸높이, rand }. 종이가 도감이든 입체에 입힐 그림이든 같은 붓을 쓴다
  const area = (g, b, side, n = 14) => { g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(...b.at(...side(i / n, 0))); for (let i = n; i >= 0; i--) g.lineTo(...b.at(...side(i / n, 1))); g.closePath(); g.fill(); };
  const PAT = {
    // 세로줄 n 개. s: 줄 사이에서 차지하는 너비, bend: 가운데가 뒤로 휘는 정도
    bars(g, b, c, { n = 6, s = .45, t = [.2, .95], k = [-1.05, .75], bend = 0, wob = .1 }) {
      for (let i = 0; i < n; i++) { const p = (t[1] - t[0]) / n, m = t[0] + (i + .5) * p + (b.rand() - .5) * p * wob, w = p * s / 2 * (.88 + b.rand() * .24); area(g, b, (u, e) => { const q = k[0] + (k[1] - k[0]) * u; return [m + bend * Math.sin(u * PI) + (e ? 1 : -1) * w * (1 - .75 * Math.pow(u, 3)), q]; }); }
    },
    // 가로로 가는 줄 여럿
    lines(g, b, c, { n = 5, s = .4, t = [.22, 1], k = [-.8, .6] }) { for (let i = 0; i < n; i++) { const p = (k[1] - k[0]) / n, m = k[0] + (i + .5) * p; area(g, b, (u, e) => [t[0] + (t[1] - t[0]) * u, m + (e ? 1 : -1) * p * s / 2 * Math.min(1, u * 8 + .2, (1 - u) * 8 + .2)], 20); } },
    // 굵은 가로줄 하나. k 는 자리, s 는 두께
    stripe(g, b, c, { k = 0, s = .22, t = [.02, 1], bow = 0 }) { area(g, b, (u, e) => [t[0] + (t[1] - t[0]) * u, k + bow * Math.sin(u * PI) + (e ? 1 : -1) * s / 2 * Math.min(1, u * 6 + .3)], 24); },
    spots(g, b, c, { n = 45, s = .05, t = [.12, .98], k = [-1, .4], ring }) {
      for (let i = 0; i < n; i++) { const [x, y] = b.at(t[0] + b.rand() * (t[1] - t[0]), k[0] + b.rand() * (k[1] - k[0])), r = b.H * s * (.6 + b.rand() * .7); if (ring) { g.save(); g.fillStyle = fade(ink(b.art, ring), .9); g.beginPath(); g.ellipse(x, y, r * 1.75, r * 1.6, 0, 0, TAU); g.fill(); g.restore(); } g.beginPath(); g.ellipse(x, y, r * 1.12, r, 0, 0, TAU); g.fill(); }
    },
    // 줄 맞춘 점: n 줄, 줄마다 m 개
    dots(g, b, c, { n = 3, m = 14, s = .05, t = [.24, .96], k = [-.6, .4] }) { for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const [x, y] = b.at(t[0] + (i + (j & 1) * .5) / m * (t[1] - t[0]), n > 1 ? k[0] + j / (n - 1) * (k[1] - k[0]) : k[0]); g.beginPath(); g.arc(x, y, b.H * s, 0, TAU); g.fill(); } },
    blotch(g, b, c, { n = 16, s = .1, t = [.08, .96], k = [-.95, .45] }) { for (let i = 0; i < n; i++) blob(g, ...b.at(t[0] + b.rand() * (t[1] - t[0]), k[0] + b.rand() * (k[1] - k[0])), b.H * s * (.6 + b.rand() * .7), b.rand, 1.3 * (b.sx || 1)); },
    // 등에 걸친 안장 무늬. d 까지 내려온다
    saddle(g, b, c, { n = 4, s = .55, d = -.1, t = [.2, .95] }) { for (let i = 0; i < n; i++) { const p = (t[1] - t[0]) / n, m = t[0] + (i + .5) * p; area(g, b, (u, e) => [m + (e ? 1 : -1) * p * s / 2 * Math.sqrt(Math.max(0, 1 - u * u)), -1.05 + (d + 1.05) * u]); } },
    // 눈알 무늬
    ocel(g, b, c, { at = [.85, -.3], s = .14, ring = '#fff4d8' }) { const [x, y] = b.at(...at), r = b.H * s; g.save(); g.fillStyle = fade(ink(b.art, ring), .95); g.beginPath(); g.arc(x, y, r * 1.45, 0, TAU); g.fill(); g.restore(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); },
    // 눈을 지나는 띠. lean: 아래로 갈수록 뒤로
    mask(g, b, c, { t = .12, s = .05, lean = 0, k = [-1.05, 1.05] }) { area(g, b, (u, e) => [t + lean * (u - .4) + (e ? 1 : -1) * s / 2, k[0] + (k[1] - k[0]) * u]); },
    head(g, b, c, { t = .23, bow = .03 }) { area(g, b, (u, e) => [e ? t + bow * Math.sin(u * PI) : -.05, -1.1 + 2.2 * u]); },
    rear(g, b, c, { t = .72, bow = -.03 }) { area(g, b, (u, e) => [e ? 1.05 : t + bow * Math.sin(u * PI), -1.1 + 2.2 * u]); },
    band(g, b, c, { t = [.4, .6], bow = 0 }) { area(g, b, (u, e) => [t[e] + bow * Math.sin(u * PI), -1.1 + 2.2 * u]); },
    belly(g, b, c, { k = .25, t = [0, 1] }) { const a = g.globalAlpha; for (let i = 0; i < 5; i++) { g.globalAlpha = a * .42; area(g, b, (u, e) => [t[0] + (t[1] - t[0]) * u, e ? 1.1 : k - .16 + i * .07], 20); } g.globalAlpha = a; },
    back(g, b, c, { k = -.35, t = [0, 1] }) { const a = g.globalAlpha; for (let i = 0; i < 5; i++) { g.globalAlpha = a * .42; area(g, b, (u, e) => [t[0] + (t[1] - t[0]) * u, e ? k + .16 - i * .07 : -1.1], 20); } g.globalAlpha = a; },
    // 그물 무늬
    net(g, b, c, { n = 9, s = .02, t = [.2, 1], k = [-1, .7] }) { g.lineWidth = Math.max(.6, b.H * s); for (const e of [-1, 1]) for (let i = -4; i < n + 5; i++) { g.beginPath(); for (let j = 0; j <= 12; j++) { const u = j / 12, q = t[0] + ((i + e * u * 4 + (e < 0 ? 4 : 0)) / n) * (t[1] - t[0]); g.lineTo(...b.at(clamp(q, t[0], t[1]), k[0] + (k[1] - k[0]) * u)); } g.stroke(); } },
    // 구불구불한 미로 무늬
    maze(g, b, c, { n = 26, s = .035, t = [.04, .98], k = [-.95, .7] }) { g.lineCap = g.lineJoin = 'round'; g.lineWidth = b.H * s; for (let i = 0; i < n; i++) { let a = b.rand() * TAU, p = [t[0] + b.rand() * (t[1] - t[0]), k[0] + b.rand() * (k[1] - k[0])]; g.beginPath(); g.moveTo(...b.at(...p)); for (let j = 0; j < 7; j++) { a += (b.rand() - .5) * 2.4; p = [clamp(p[0] + Math.cos(a) * .035, t[0], t[1]), clamp(p[1] + Math.sin(a) * .16, k[0], k[1])]; g.lineTo(...b.at(...p)); } g.stroke(); } },
    // 비단잉어처럼 크고 또렷한 얼룩
    patch(g, b, c, { n = 4, s = .24, t = [.1, .95], k = [-1, 0] }) { for (let i = 0; i < n; i++) { const [x, y] = b.at(t[0] + (i + .25 + b.rand() * .5) / n * (t[1] - t[0]), k[0] + b.rand() * (k[1] - k[0])); for (let j = 0; j < 3; j++) blob(g, x + (b.rand() - .5) * b.H * s * 1.6, y + (b.rand() - .5) * b.H * s * .8, b.H * s * (.6 + b.rand() * .5), b.rand, 1.5 * (b.sx || 1)); } },
    // 꺾쇠 무늬. 뾰족한 쪽이 머리
    chevron(g, b, c, { n = 7, s = .35, t = [.24, .95], k = [-.8, .7], deep = .06 }) { for (let i = 0; i < n; i++) { const p = (t[1] - t[0]) / n, m = t[0] + (i + .3) * p; area(g, b, (u, e) => [m + deep * Math.abs(u * 2 - 1) + (e ? p * s : 0), k[0] + (k[1] - k[0]) * u]); } },
    speck(g, b, c, { n = 160, s = .012, t = [.02, 1], k = [-1, .3] }) { for (let i = 0; i < n; i++) { const [x, y] = b.at(t[0] + b.rand() * (t[1] - t[0]), k[0] + b.rand() * (k[1] - k[0])); g.beginPath(); g.arc(x, y, Math.max(.5, b.H * s * (.6 + b.rand())), 0, TAU); g.fill(); } },
    // 테두리가 뚜렷한 큰 비늘. n 은 몸 높이에 들어가는 줄 수
    scale(g, b, c, { n = 8, s = .02, t = [.22, .97], k = [-1, .85], full = false }) { const step = b.H / n, m = Math.round(b.L * (t[1] - t[0]) / step); g.lineWidth = Math.max(.6, b.H * s); for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const q = t[0] + (i + (j & 1) * .5) / m * (t[1] - t[0]), e = k[0] + j / n * (k[1] - k[0]), [x, y] = b.at(q, e); g.beginPath(); g.arc(x, y, step * .55, -1.2, 1.2); if (full && (i + j) % 2) g.fill(); else g.stroke(); } },
    // 뼈판이 줄지어 박힌 몸
    plates(g, b, c, { n = 13, k = [-.92, -.05, .8], s = .1 }) { for (const e of k) for (let i = 0; i < n; i++) { const t = .22 + i / n * .74, [x, y] = b.at(t, e), r = b.H * s * (1.25 - t * .55); g.beginPath(); g.moveTo(x + r * 1.4, y); g.lineTo(x, y - r); g.lineTo(x - r * 1.6, y); g.lineTo(x, y + r * .7); g.closePath(); g.fill(); } },
    // 스스로 빛나는 점
    glow(g, b, c, { n = 10, s = .07, t = [.2, .95], k = [.1, .4], row = false }) { const a = g.globalAlpha; for (let i = 0; i < n; i++) { const [x, y] = b.at(t[0] + (row ? (i + .5) / n : b.rand()) * (t[1] - t[0]), k[0] + (row ? .5 : b.rand()) * (k[1] - k[0])), r = b.H * s; g.globalAlpha = a * .35; g.beginPath(); g.arc(x, y, r * 2.1, 0, TAU); g.fill(); g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }
  };
  // 무늬를 따로 정하지 않은 종은 예전 무늬 이름을 옮겨 쓴다
  function usual(art) {
    const m = art.mark, tint = Math.max(...rgb(art.fin)) - Math.min(...rgb(art.fin)) > 70 ? mix(art.fin, '#ff9a78', .2) : '#e0707a';
    return m === 'stripes' ? [['bars', 0, { n: 8, a: .55 }]] : m === 'spots' ? [['spots', 0, { a: .6, n: 60, s: .03 }]] : m === 'blotch' ? [['blotch', 0, { a: .4 }]] : m === 'patch' ? [['patch', mix(art.back, art.fin, .3), { n: 5 }]] : m === 'band' ? [['stripe', tint, { a: .55, t: [.16, 1], s: .3, k: -.04 }]] : m === 'plates' ? [['plates', mix(art.belly, '#ffffff', .25), { a: .85 }]] : [];
  }
  function coat(g, b, art) {
    b.art = art;
    g.save();
    const list = (art.form && art.form.pat) || usual(art), bony = art.form && art.form.pat && frame(art).plates && !list.some(p => p[0] === 'plates');
    for (const [kind, color, o = {}] of bony ? [...list, ['plates', mix(art.belly, '#ffffff', .25), { a: .85 }]] : list) {
      if (!PAT[kind]) continue;
      g.save(); g.fillStyle = g.strokeStyle = ink(art, color); g.globalAlpha *= o.a === undefined ? .82 : o.a; g.beginPath(); PAT[kind](g, b, color, o); g.restore();
    }
    g.restore();
  }

  // 입과 콧구멍. 도감과 입체에 같은 입을 그린다
  function face(g, b, F) {
    const go = (list, w, c = 'rgba(4,10,10,.72)') => { g.strokeStyle = c; g.lineWidth = b.H * w; g.beginPath(); g.moveTo(...b.at(...list[0])); if (list.length === 3) g.quadraticCurveTo(...b.at(...list[1]), ...b.at(...list[2])); else g.lineTo(...b.at(...list[1])); g.stroke(); };
    g.save(); g.lineCap = 'round';
    ({
      end: () => go([[.004, .3], [.03, .5], [.055, .42]], .022), big: () => go([[.002, .2], [.05, .62], [.13, .5]], .03), up: () => go([[.0, -.35], [.03, .25], [.05, .42]], .026), down: () => go([[.014, .75], [.034, .85], [.06, .68]], .024),
      under: () => go([[.05, .92], [.085, .62], [.125, .66]], .028), small: () => go([[.0, .2], [.012, .35], [.026, .3]], .024), fang: () => go([[.002, .1], [.06, .55], [.14, .35]], .032), grin: () => go([[.004, .5], [.06, .78], [.13, .1]], .028),
      beak: () => { go([[.0, .15], [.05, .2]], .02); g.fillStyle = 'rgba(240,232,205,.85)'; area(g, b, (u, e) => [e ? .035 : -.02, -.5 + u * 1.3]); go([[.0, .15], [.04, .18]], .02); }, sucker: () => { const [x, y] = b.at(.03, .8); g.fillStyle = 'rgba(40,16,16,.8)'; g.beginPath(); g.ellipse(x, y, b.H * .1, b.H * .07, 0, 0, TAU); g.fill(); }
    }[F.mouth] || (() => {}))();
    if (F.name !== 'ribbon') { const [x, y] = b.at(.05, -.3); g.fillStyle = 'rgba(4,10,10,.5)'; g.beginPath(); g.arc(x, y, b.H * .012, 0, TAU); g.fill(); }
    g.restore();
  }

  // 입체에 입힐 그림: 가로는 꼬리에서 코, 세로는 등에서 배. 가까이에 있는 몇 장만 들고 있는다
  const kept = new Map();
  function skin(art) {
    const key = JSON.stringify([art.back, art.belly, art.fin, art.mut, art.mark, art.shape, art.form]);
    if (kept.has(key)) { const c = kept.get(key); kept.delete(key); kept.set(key, c); return c; }
    const c = document.createElement('canvas'), F = frame(art), W = c.width = 768, H = c.height = 256, g = c.getContext('2d'), b = { at: (t, k) => [W * (1 - t), H * (.5 + k / 2)], L: W, H, rand: seeded(key) };
    const tall = art.shape === 'serpent' ? .075 : art.shape === 'ray' ? .54 : (body(F.top, .4) + body(F.bot, .4)) / SPAN, wide = H / W / tall; // 몸에 감으면 늘어나는 만큼 미리 눌러 그려야 점이 둥글다
    const flat = new Proxy(g, { get: (o, k) => { const v = o[k]; if (k === 'arc') return (x, y, r, a, z) => o.ellipse(x, y, r / wide, r, 0, a, z); if (k === 'ellipse') return (x, y, rx, ry, q, a, z) => o.ellipse(x, y, rx / wide, ry, q, a, z); return typeof v === 'function' ? v.bind(o) : v; }, set: (o, k, v) => { o[k] = v; return true; } });
    b.L = W * wide; b.sx = 1 / wide; coat(flat, b, art); if (BODY[art.shape]) face(flat, b, F);
    kept.set(key, c); if (kept.size > 24) kept.delete(kept.keys().next().value);
    return c;
  }

  const Breed = { BODY, DORSAL, ANAL, TAIL, SNOUT, PAT, AT, SPAN, frame, finTall, taper, tailEdge, body, even, coat, face, skin, dye, ink, mix, fade, rgb, light, seeded, blob, clamp };
  if (typeof module !== 'undefined') module.exports = Breed;
  else root.Breed = Breed;
})(this);
