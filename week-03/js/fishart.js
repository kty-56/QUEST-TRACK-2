// 그림: 물고기·고물(2D 캔버스)과 장비·장소·단추 아이콘(SVG). 전부 코드로 그린다.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, { mix, fade, seeded, frame, coat, face, body, finTall, tailEdge, dye, SPAN, clamp } = Breed, U = 270; // U: 머리끝에서 꼬리끝까지의 폭

  // 물고기가 아닌 것의 틀. 그림은 BEAST 에서 그린다. top·bot 은 [코(0)에서 꼬리(1)까지, 등·배 높이(H 배수)]
  const SHAPES = {
    squid: { L: 340, H: 66, lift: 15, top: [[0, .02], [.2, .4], [.4, .44], [.6, .34], [1, .3]], bot: [[0, .02], [.2, .4], [.4, .44], [.6, .34], [1, .3]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    octopus: { L: 316, H: 122, lift: 10, top: [[0, .1], [.12, .46], [.3, .5], [.46, .28], [1, .4]], bot: [[0, .1], [.12, .28], [.3, .34], [.46, .3], [1, .4]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    jelly: { L: 312, H: 124, lift: 6, top: [[0, .1], [.14, .46], [.36, .5], [.6, .4], [1, .4]], bot: [[0, .1], [.14, .46], [.36, .5], [.6, .4], [1, .4]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    turtle: { L: 262, H: 122, lift: -15, top: [[0, .1], [.2, .14], [.36, .46], [.52, .5], [.8, .3], [1, .02]], bot: [[0, .02], [.2, .14], [.5, .28], [.8, .22], [1, .04]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    ray: { L: 210, H: 132, lift: -44, top: [[0, .06], [.2, .24], [.5, .5], [.8, .22], [1, .04]], bot: [[0, .06], [.2, .24], [.5, .5], [.8, .22], [1, .04]], back: [], anal: [], tail: ['whip', 92, 0, 0] },
    whale: { L: 292, H: 104, top: [[0, .1], [.03, .3], [.1, .43], [.25, .5], [.45, .46], [.7, .26], [.9, .09], [1, .05]], bot: [[0, .28], [.05, .38], [.16, .48], [.34, .52], [.55, .4], [.78, .18], [.93, .07], [1, .05]], back: [], anal: [], tail: ['fluke', 58, 40, 0] },
    serpent: { L: 330, H: 42, wave: 25, snout: 44, top: [[0, .4], [.1, .46], [.3, .5], [.6, .42], [.85, .22], [1, .04]], bot: [[0, .4], [.1, .46], [.3, .5], [.6, .42], [.85, .22], [1, .04]], back: [], anal: [], tail: ['none', 18, 0, 0] }
  };

  // 같은 종류라도 몸매가 다른 것
  const PROFILES = {
    sperm: { top: [[0, .36], [.02, .46], [.1, .5], [.32, .5], [.5, .42], [.72, .24], [.9, .09], [1, .05]], bot: [[0, .12], [.03, .2], [.16, .26], [.32, .44], [.5, .44], [.74, .2], [.93, .07], [1, .05]] },
    basilo: { top: [[0, .06], [.04, .24], [.12, .42], [.3, .5], [.6, .5], [.85, .3], [1, .08]], bot: [[0, .14], [.05, .3], [.14, .42], [.34, .52], [.6, .5], [.85, .28], [1, .06]] },
    plesio: { top: [[0, .34], [.1, .27], [.3, .32], [.44, .9], [.58, 1.2], [.72, .9], [.86, .34], [1, .03]], bot: [[0, .34], [.1, .27], [.3, .32], [.44, .7], [.58, .84], [.72, .66], [.86, .28], [1, .03]] },
    mosa: { top: [[0, .32], [.08, .36], [.26, .5], [.5, .46], [.72, .28], [.9, .16], [1, .06]], bot: [[0, .3], [.08, .36], [.28, .54], [.5, .46], [.72, .26], [.9, .14], [1, .06]] }
  };

  // 점들을 지나는 부드러운 값 (단조 에르미트)
  function curve(points, t) {
    let i = 0;
    while (i < points.length - 2 && t > points[i + 1][0]) i++;
    const slope = k => {
      const a = points[Math.max(0, k - 1)], b = points[Math.min(points.length - 1, k + 1)];
      return (b[1] - a[1]) / (b[0] - a[0]);
    };
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], w = x1 - x0, u = Math.max(0, Math.min(1, (t - x0) / w)), v = 1 - u;
    return y0 * v * v * (1 + 2 * u) + y1 * u * u * (3 - 2 * u) + w * u * v * (slope(i) * v - slope(i + 1) * u);
  }

  // 한 마리의 몸. at(t, k): 코에서 꼬리까지 t, 등(-1)~배(1) k 자리의 좌표
  function bodyOf(name, art) {
    const o = art.form || {}, usual = SHAPES[art.shape], sh = usual && { ...usual, ...PROFILES[o.prof || o.kin], ...(o.wave !== undefined && { wave: o.wave }) }, rand = seeded(name);
    if (!sh) {
      const F = frame(art), wavy = t => (F.curve ? Math.sin(t * 5.2 + .4) * F.curve * U * (.25 + t) : 0);
      return { F, rand, H: (body(F.top, .4) + body(F.bot, .4)) * U, L: SPAN * U, at: (t, k) => [(.5 - t * SPAN) * U, wavy(t) + (k < 0 ? k * body(F.top, t) : k * body(F.bot, t)) * U] };
    }
    const H = sh.H * (.94 + rand() * .13) * (o.h || 1), L = sh.L, spine = t => (sh.wave ? Math.sin(t * 5.2 + .4) * sh.wave * (.25 + t) : 0);
    const blunt = art.shape === 'whale' ? .055 : 0, round = t => (t < blunt ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - t / blunt, 2))) : 1); // 고래의 코는 둥글게 끝난다
    return { sh, rand, H, L, at: (t, k) => [L / 2 - t * L - (sh.lift || 0), spine(t) + (k < 0 ? k * curve(sh.top, t) : k * curve(sh.bot, t)) * H * round(t)] };
  }

  // 그림이 차지하는 자리 [왼쪽, 오른쪽, 위, 아래]
  function reach(name, art) {
    const { sh, F, L } = bodyOf(name, art);
    if (sh && art.form && art.form.box) return art.form.box;
    if (sh) { const tusk = art.extra === 'tusk' ? 82 : 0, off = -(sh.lift || 0); return [-L / 2 - sh.tail[1] + (sh.tail[1] ? 4 : 0) + off, L / 2 + (sh.bill || sh.snout || 0) + tusk + off, -79, 79]; }
    const span_ = (list, side) => Math.max(...side.slice(1, 6).map(v => v), ...list.flatMap(([a, b, hs]) => hs.map((h, i) => h + body(side, a + (b - a) * i / (hs.length - 1)))));
    const half = F.tail ? F.tail[2] * .16 : 0, up = Math.max(span_(F.dorsal, F.top), half, F.lure ? body(F.top, .1) + .16 : 0, F.pec[0] === 'wing' ? .2 : 0), low = Math.max(span_(F.anal, F.bot), half * (1 - (F.tail ? F.tail[3] * .6 : 0)), F.pel === 'thread' ? body(F.bot, .3) + .2 : 0, F.pec[0] === 'fan' || F.pec[0] === 'low' ? body(F.bot, .27) * (F.pec[0] === 'low' ? .72 : .42) + (.075 + (body(F.top, .4) + body(F.bot, .4)) * .13) * (F.pec[1] || 1) : 0, F.barbs.length ? body(F.bot, .07) + .06 : 0) + F.curve;
    const spike = F.spikes ? .05 : 0;
    return [(-.33 - (F.tail ? F.tail[0] : .03) - Math.max(0, F.thread - .2)) * U, (.5 + (F.snout ? F.snout[1] : 0) + (F.lure ? .07 : 0) + F.horn * .5) * U, -(up + F.curve + spike) * U - 3, (low + spike) * U + 3];
  }

  function outline(g, b) {
    const N = 60, t = i => Math.pow(i / N, 1.6);
    g.beginPath();
    for (let i = 0; i <= N; i++) g.lineTo(...b.at(t(i), -1));
    for (let i = N; i >= 0; i--) g.lineTo(...b.at(t(i), 1));
    g.closePath();
  }

  // 얇은 막: 밑선 base(u) 에서 바깥선 tip(u) 까지. 뿌리는 짙고 끝은 비친다
  function film(g, base, tip, color, { rays = 12, edge, n = 36, spots, rand, thick = 1 } = {}) {
    const path = () => { g.beginPath(); g.moveTo(...base(0)); for (let i = 0; i <= n; i++) g.lineTo(...tip(i / n)); for (let i = n; i >= 0; i--) g.lineTo(...base(i / n)); g.closePath(); };
    const a = base(.45), z = tip(.4), fill = g.createLinearGradient(...a, ...(Math.hypot(a[0] - z[0], a[1] - z[1]) < 1 ? [a[0], a[1] - 1] : z));
    fill.addColorStop(0, mix(color, '#0c1514', .34)); fill.addColorStop(.45, mix(color, '#0c1514', .06)); fill.addColorStop(1, fade(mix(color, '#ffffff', .16), .84));
    g.save(); path(); g.fillStyle = fill; g.fill(); g.clip();
    if (edge) { g.strokeStyle = edge; g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(...tip(i / n)); g.stroke(); }
    if (spots) { g.fillStyle = spots; for (let i = 0; i < 16; i++) { const u = .08 + rand() * .84, v = .25 + rand() * .6, p = base(u), q = tip(u); g.beginPath(); g.arc(p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v, 2 + rand() * 1.4, 0, TAU); g.fill(); } }
    g.strokeStyle = fade(mix(color, '#081010', .6), .5); g.lineWidth = thick;
    g.beginPath(); for (let i = 1; i < rays; i++) { g.moveTo(...base(i / rays)); g.lineTo(...tip(i / rays)); } g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = .7;
    g.beginPath(); for (let i = 1; i < rays; i++) { const p = base(i / rays), q = tip(i / rays); g.moveTo(p[0] + 1, p[1]); g.lineTo(q[0] + 1, q[1]); } g.stroke();
    g.restore();
    path(); g.strokeStyle = fade(mix(color, '#081010', .62), .45); g.lineWidth = .9; g.stroke();
  }
  // 등·뒷지느러미
  function fin(g, b, side, list, color, opts) {
    const [t0, t1, , lean, edge] = list, base = u => b.at(t0 + (t1 - t0) * u, side * .88), tip = u => { const [x, y] = b.at(t0 + (t1 - t0) * u, side), h = finTall(list, u) * U; return [x - lean * h, y + side * h]; };
    film(g, base, tip, color, { rays: Math.max(6, Math.round((t1 - t0) * (edge ? 30 : 38))), n: edge ? 90 : 36, thick: edge ? 1.5 : 1, ...opts });
  }
  function tailFin(g, b, color, opts) {
    const T = b.F.tail, [x, y] = b.at(1, 0), [, up] = b.at(1, -1), [, low] = b.at(1, 1), root = x + .03 * U;
    if (T) film(g, u => [root, up + (low - up) * u], u => { const [dx, dy] = tailEdge(T, 1 - u * 2); return [root - (dx + .03) * U, y - dy * U]; }, color, { rays: 19, n: 48, ...opts });
  }
  // 실처럼 길게 늘어진 지느러미 끝
  function trail(g, x, y, dx, dy, color) { g.strokeStyle = fade(mix(color, '#0c1514', .12), .9); g.lineCap = 'round'; for (const w of [2.4, 1.2]) { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - dx * .2, y + dy, x - dx * .6, y + dy * 1.1, x - dx, y + dy * .5); g.stroke(); } }

  function paired(g, x, y, len, angle, wide, color) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, -wide * .22);
    g.bezierCurveTo(-len * .3, -wide * .7, -len * .9, -wide * .5, -len, wide * .1);
    g.bezierCurveTo(-len * .7, wide * .75, -len * .25, wide * .5, 0, wide * .22);
    g.closePath();
    const fill = g.createLinearGradient(0, 0, -len, 0);
    fill.addColorStop(0, mix(color, '#0c1514', .25));
    fill.addColorStop(1, fade(mix(color, '#ffffff', .15), .82));
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = fade(mix(color, '#081010', .55), .5);
    g.lineWidth = .9;
    g.beginPath();
    for (let i = -3; i <= 3; i++) { g.moveTo(-2, i * wide * .05); g.lineTo(-len * .93, i * wide * .15); }
    g.stroke();
    g.restore();
  }

  // 비늘의 결. 뚜렷한 어종은 크게, 나머지는 잔잔하게
  function scales(g, b, art, big) {
    const { at, H, L } = b, dark = mix(art.back, '#080d0c', .62), step = big ? clamp(H * .092, 6, 11) : clamp(H * .062, 4, 7), top = L * .5 - L * .2, wide = Math.ceil(H * .62 / (step * .82));
    g.lineWidth = big ? 1 : .7;
    for (let row = -wide; row <= wide; row++) {
      g.beginPath(); for (let x = top - (row & 1) * step * .5; x > -L * .5; x -= step) { const y = row * step * .82; g.moveTo(x + step * .23, y - step * .51); g.arc(x, y, step * .56, -1.15, 1.15); }
      g.strokeStyle = fade(dark, big ? .4 : .17); g.stroke();
      g.beginPath(); for (let x = top - (row & 1) * step * .5; x > -L * .5; x -= step) { const y = row * step * .82; g.moveTo(x - 1 + step * .27, y - step * .42); g.arc(x - 1, y - .6, step * .5, -1, .4); }
      g.strokeStyle = `rgba(255,255,240,${big ? .16 : .09})`; g.stroke();
    }
    g.strokeStyle = fade(dark, .4); g.lineWidth = 1.1; g.setLineDash([3, 2.4]); // 옆줄
    g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(...at(.23 + i / 24 * .75, -.16 + .12 * Math.sin(i / 24 * 3))); g.stroke(); g.setLineDash([]);
  }
  // 물고기가 아닌 것의 무늬
  const pattern = (g, b, art) => { coat(g, b, art); if (art.shape === 'serpent' && (art.mark === 'scales' || art.form && art.form.mark === 'scales')) scales(g, b, art, true); };

  function eye(g, x, y, r, red, tone) {
    const ring = (c, k, dx = 0, dy = 0) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * r, y + dy * r, r * k, 0, TAU); g.fill(); };
    ring('rgba(6,12,12,.55)', 1.14);
    ring(red ? '#ffb0a4' : tone ? mix(tone, '#ffffff', .35) : '#d9c388', 1);
    ring(red ? '#e0322c' : tone || '#8f7434', .84);
    ring(red ? '#7a0d12' : '#0b0f10', .6);
    ring('rgba(255,255,255,.95)', .2, .26, -.3);
    ring('rgba(255,255,255,.4)', .11, -.24, .26);
  }

  // ---- 물고기가 아닌 것: 오징어, 문어, 바다뱀, 거북, 고래, 해파리 ----
  // at(t, k) 는 물고기와 같은 자리 약속이라 돌연변이와 반짝이 그림이 그대로 얹힌다
  const skinOf = (g, art, y0, y1) => {
    const s = g.createLinearGradient(0, y0, 0, y1);
    s.addColorStop(0, mix(art.back, '#0a1112', .25)); s.addColorStop(.28, art.back); s.addColorStop(.62, mix(art.back, art.belly, .4)); s.addColorStop(1, art.belly);
    return s;
  };
  const edgeOf = (g, art, w = 1.4) => { g.strokeStyle = fade(mix(art.back, '#050a0a', .7), .65); g.lineWidth = w; g.stroke(); };
  function gloss(g, H, L) {
    const s = g.createLinearGradient(0, -H * .55, 0, H * .55);
    for (const [k, c] of [[0, 'rgba(255,255,255,.08)'], [.24, 'rgba(255,255,255,.28)'], [.42, 'rgba(255,255,255,.03)'], [.8, 'rgba(0,10,12,0)'], [1, 'rgba(0,10,12,.36)']]) s.addColorStop(k, c);
    g.fillStyle = s; g.fillRect(-L, -H, L * 2, H * 2);
  }
  // 뿌리에서 끝으로 가늘어지는 다리. pts 는 굽은 길, suck 이면 안쪽에 빨판
  function arm(g, art, [p0, p1, p2, p3], wide, suck, shade = 0) {
    const N = 26, q = t => [0, 1].map(i => p0[i] * (1 - t) ** 3 + 3 * p1[i] * t * (1 - t) ** 2 + 3 * p2[i] * t * t * (1 - t) + p3[i] * t ** 3), left = [], right = [], mid = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, [x, y] = q(t), [a, b] = q(Math.min(1, t + .02)), [c, d] = q(Math.max(0, t - .02)), n = Math.hypot(a - c, b - d) || 1, w = wide * (1 - t * .93) / 2;
      left.push([x - (b - d) / n * w, y + (a - c) / n * w]); right.push([x + (b - d) / n * w, y - (a - c) / n * w]); mid.push([x, y, w, -(b - d) / n, (a - c) / n]);
    }
    g.beginPath(); for (const p of left) g.lineTo(...p); for (const p of right.reverse()) g.lineTo(...p); g.closePath();
    const skin = g.createLinearGradient(p0[0], 0, p3[0], 0);
    skin.addColorStop(0, mix(art.back, '#0a1112', .12 + shade)); skin.addColorStop(1, mix(mix(art.back, art.belly, .45), '#0a1112', shade));
    g.fillStyle = skin; g.fill(); edgeOf(g, art, 1.2);
    if (suck) for (let i = 2; i < N - 2; i++) { const [x, y, w, nx, ny] = mid[i]; g.fillStyle = fade(mix(art.belly, '#ffffff', .2), .9); g.beginPath(); g.ellipse(x + nx * w * .5 * suck, y + ny * w * .5 * suck, Math.max(.7, w * .34), Math.max(.6, w * .28), 0, 0, TAU); g.fill(); }
  }
  const clipped = (g, b, art, run) => { g.save(); g.clip(); pattern(g, b, art); gloss(g, b.H, b.L); if (run) run(); g.restore(); };

  // 바다뱀 머리. head: dragon(기본) snake mosa plesio, horns: two(기본) antler spikes bump none
  function serpentHead(g, art, hx, hy, turn, big) {
    const o = art.form || {}, kind = o.head || 'dragon', horns = kind === 'dragon' ? o.horns || 'two' : o.horns || 'none', red = art.mut === 'albino' || art.mark === 'plates', tone = !art.mut && o.eyeC;
    g.save(); g.translate(hx, hy); g.rotate(turn); g.scale(big, big);
    const bone = mix(art.belly, '#ffffff', .35), tooth = (x, y, l) => { g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.lineTo(x, y + l); g.fill(); };
    if (kind === 'snake' || kind === 'plesio') {
      const p = kind === 'plesio';
      if (o.hood) { const hood = () => { g.beginPath(); g.moveTo(6, -14); g.bezierCurveTo(-20, -48, -64, -40, -84, -14); g.lineTo(-84, 14); g.bezierCurveTo(-64, 40, -20, 48, 6, 14); g.closePath(); }; hood(); g.fillStyle = skinOf(g, art, -44, 44); g.fill(); g.save(); g.clip(); g.strokeStyle = fade(art.fin, .8); g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-10 - i * 13, -46); g.quadraticCurveTo(-22 - i * 13, 0, -10 - i * 13, 46); g.stroke(); } g.restore(); hood(); edgeOf(g, art); }
      g.beginPath(); g.moveTo(-22, -13); g.bezierCurveTo(-4, p ? -21 : -25, 22, -21, 42, p ? -10 : -12); g.quadraticCurveTo(p ? 58 : 52, -2, p ? 54 : 48, 5); g.quadraticCurveTo(24, 16, -22, 15); g.closePath(); g.fillStyle = skinOf(g, art, -22, 22); g.fill(); edgeOf(g, art);
      g.strokeStyle = 'rgba(4,10,10,.65)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(p ? 54 : 49, 3); g.quadraticCurveTo(26, 9, 4, 5); g.stroke();
      if (!p) { g.strokeStyle = '#b3262e'; g.lineWidth = 2; g.beginPath(); g.moveTo(49, 3); g.lineTo(64, 5); g.lineTo(72, 1); g.moveTo(64, 5); g.lineTo(72, 10); g.stroke(); }
      g.fillStyle = 'rgba(4,10,10,.6)'; g.beginPath(); g.arc(p ? 47 : 42, -5, 1.6, 0, TAU); g.fill();
      eye(g, 18, -8, 5, red, tone); g.restore(); return;
    }
    if (kind === 'mosa') { // 악어 같은 긴 턱
      g.beginPath(); g.moveTo(-26, 6); g.quadraticCurveTo(16, 26, 68, 21); g.lineTo(70, 14); g.lineTo(0, 4); g.closePath(); g.fillStyle = mix(art.belly, art.back, .25); g.fill(); edgeOf(g, art, 1.2);
      g.beginPath(); g.moveTo(0, 5); g.lineTo(70, 16); g.lineTo(72, 5); g.closePath(); g.fillStyle = '#6a1c24'; g.fill();
      g.beginPath(); g.moveTo(-28, -17); g.bezierCurveTo(-6, -24, 12, -20, 26, -12); g.quadraticCurveTo(58, -9, 76, 0); g.quadraticCurveTo(76, 7, 68, 8); g.quadraticCurveTo(24, 6, -26, 10); g.closePath(); g.fillStyle = skinOf(g, art, -22, 22); g.fill(); edgeOf(g, art);
      g.fillStyle = '#fbf6e6'; for (let i = 0; i < 9; i++) { tooth(68 - i * 7.4, 6.5, 6.5); tooth(64 - i * 7.4, 15 - i * 1.1, -5.5); }
      eye(g, 14, -10, 5, red, tone); g.restore(); return;
    }
    if (o.frill !== false) { g.fillStyle = art.fin; g.beginPath(); g.moveTo(-10, -12); g.lineTo(-46, -30); g.lineTo(-32, -14); g.lineTo(-52, -6); g.lineTo(-30, 0); g.lineTo(-44, 14); g.lineTo(-8, 14); g.closePath(); g.fill(); edgeOf(g, art, 1.2); }
    g.beginPath(); g.moveTo(-6, 6); g.quadraticCurveTo(20, 30, 54, 25); g.quadraticCurveTo(38, 14, 22, 8); g.closePath(); g.fillStyle = mix(art.belly, art.back, .3); g.fill(); edgeOf(g, art, 1.2);
    g.beginPath(); g.moveTo(8, 8); g.lineTo(52, 18); g.lineTo(56, 6); g.closePath(); g.fillStyle = '#5c1620'; g.fill();
    g.beginPath(); g.moveTo(-20, -4); g.bezierCurveTo(-14, -28, 16, -28, 32, -18); g.quadraticCurveTo(58, -16, 66, -6); g.quadraticCurveTo(68, 4, 58, 8); g.quadraticCurveTo(28, 6, 12, 10); g.quadraticCurveTo(-14, 16, -20, -4); g.closePath(); g.fillStyle = skinOf(g, art, -26, 26); g.fill(); edgeOf(g, art);
    g.fillStyle = '#fbf6e6'; for (const [x, y, s] of [[56, 7, 1], [45, 6, 1], [34, 6, 1], [48, 19, -1], [37, 16, -1]]) tooth(x, y, 9 * s);
    const spike = (x, y, l, up) => { g.beginPath(); g.moveTo(x - 5, y + 3); g.quadraticCurveTo(x - 20 * l, y - 16 * l * up, x - 40 * l, y - 15 * l * up); g.quadraticCurveTo(x - 14 * l, y - 24 * l * up, x + 6, y); g.closePath(); g.fillStyle = bone; g.fill(); edgeOf(g, art, 1.1); };
    if (horns === 'two') { spike(-2, -20, 1, 1); spike(10, -22, .72, 1); }
    if (horns === 'bump') { spike(4, -21, .34, 1.2); spike(14, -21, .26, 1.2); }
    if (horns === 'spikes') for (const [x, y, l, u] of [[-12, -16, 1.15, .7], [-4, -21, 1.25, 1.25], [8, -23, .95, 1.9], [20, -20, .5, 1.8]]) spike(x, y, l, u);
    if (horns === 'antler') { g.strokeStyle = bone; g.lineCap = 'round'; const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(...p[0]); g.quadraticCurveTo(...p[1], ...p[2]); g.stroke(); }; for (const d of [0, 11]) { line(5, [d - 2, -20], [d - 16, -36], [d - 40, -40]); line(3.4, [d - 15, -33], [d - 14, -46], [d - 22, -53]); line(3, [d - 28, -39], [d - 38, -50], [d - 48, -50]); } }
    if (o.beard) { g.strokeStyle = mix(art.fin, '#ffffff', .15); g.lineCap = 'round'; for (const [x, l] of [[62, 1], [54, .72]]) for (const w of [2.6, 1.3]) { g.lineWidth = w; g.beginPath(); g.moveTo(x, -1); g.bezierCurveTo(x + 16, 12, x - 26, 40 * l, x - 96 * l, 34 * l); g.stroke(); } }
    g.fillStyle = 'rgba(4,10,10,.6)'; g.beginPath(); g.ellipse(58, -7, 2.6, 1.6, .4, 0, TAU); g.fill();
    g.strokeStyle = mix(art.back, '#0a1112', .4); g.lineWidth = 4; g.beginPath(); g.moveTo(10, -18); g.quadraticCurveTo(22, -20, 33, -11); g.stroke();
    eye(g, 21, -11, 5.4, red, tone); g.restore();
  }
  const blobs = (g, list, color) => { g.fillStyle = color; g.beginPath(); for (const [x, y, r] of list) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); };

  // 종마다 다른 곳은 form 이 정한다: 다리 길이(arms)·막(web)·딱지(shell)·갓(bell)·머리(head) 따위
  const BEAST = {
    octopus(g, b, art) {
      const { rand, H } = b, o = art.form || {}, A = o.arms || 1, W = o.thick || 1, [hx, hy] = o.size || [1, 1], ends = [], put = (i, back) => {
        const a = (i / 7 - .5) * 2, y = a * H * .32, far = (-120 - rand() * 46) * A, up = (a * 62 + (rand() - .5) * 26) * (.6 + .4 * A), curl = (i % 2 ? 1 : -1) * (16 + rand() * 14);
        arm(g, art, [[8, y * .6], [-34, y * 1.7 - curl * .4], [far * .62, up + curl], [far, up - curl * .7]], (back ? 17 : 21) * W, back ? 0 : i % 2 ? 1 : -1, back ? .28 : 0); ends.push([far, up]);
      };
      for (const i of [0, 2, 5, 7]) put(i, true);
      if (o.web) { const r = 34 + o.web * 62; g.beginPath(); g.moveTo(18, -32); g.quadraticCurveTo(-20, -44, -r, -52 * (.7 + o.web * .3)); for (let i = 1; i <= 6; i++) { const y = -52 + i * 17.3; g.quadraticCurveTo(-r + 26, y - 9, -r - (i % 2 ? 6 : 0), y); } g.quadraticCurveTo(-20, 46, 18, 32); g.closePath(); g.fillStyle = fade(mix(art.back, art.belly, .34), .88); g.fill(); edgeOf(g, art, 1.1); }
      for (const i of [1, 6, 3, 4]) put(i, false);
      const dome = () => { g.moveTo(16, -34 * hy); g.bezierCurveTo(16 + 28 * hx, -66 * hy, 16 + 116 * hx, -62 * hy, 16 + 130 * hx, -14 * hy); g.bezierCurveTo(16 + 136 * hx, 28 * hy, 16 + 80 * hx, 46 * hy, 40, 34 * hy); };
      if (o.ears) for (const s of [1, -1]) { const x = 16 + 74 * hx, y = s < 0 ? -44 * hy : 26 * hy; g.beginPath(); g.moveTo(x - 14, y); g.bezierCurveTo(x - 20, y + s * 34 * o.ears, x + 26, y + s * 46 * o.ears, x + 36, y + s * 12); g.quadraticCurveTo(x + 24, y - s * 4, x + 14, y); g.closePath(); g.fillStyle = mix(art.fin, '#ffffff', s < 0 ? .16 : 0); g.fill(); edgeOf(g, art, 1.1); }
      if (o.spikes) { g.fillStyle = mix(art.back, art.belly, .3); for (let i = 0; i < 9; i++) { const u = i / 8, x = 34 + u * 96 * hx, y = -(38 + 17 * Math.sin(u * 2.6)) * hy * (u > .85 ? .78 : 1); g.beginPath(); g.moveTo(x - 8, y + 8); g.lineTo(x + 5 + u * 8, y - 15); g.lineTo(x + 9, y + 9); g.closePath(); g.fill(); edgeOf(g, art, 1); } }
      // 물갈퀴와 머리
      g.beginPath(); g.moveTo(-22, -26); g.quadraticCurveTo(-2, -34, 16, -34 * hy); dome(); g.quadraticCurveTo(6, 40, -24, 30); g.quadraticCurveTo(-8, 2, -22, -26); g.closePath();
      g.fillStyle = skinOf(g, art, -60 * hy, 46 * hy); g.fill(); clipped(g, b, art); g.beginPath(); dome(); edgeOf(g, art);
      if (o.horns) for (const [x, l] of [[44, 1], [64, .82]]) { g.beginPath(); g.moveTo(x - 9, -42 * hy); g.quadraticCurveTo(x - 6, -70 * hy * l, x + 26 * l, -86 * hy * l); g.quadraticCurveTo(x + 12, -62 * hy, x + 11, -47 * hy); g.closePath(); g.fillStyle = '#e6dcc0'; g.fill(); edgeOf(g, art, 1.2); }
      if (o.jar && !art.mut || o.jar) { // 항아리 속에 들어앉았다
        const clay = art.mut ? art.fin : o.jar, d = g.createLinearGradient(0, -58, 0, 58); d.addColorStop(0, mix(clay, '#ffffff', .22)); d.addColorStop(.35, clay); d.addColorStop(1, mix(clay, '#1c0f08', .55));
        g.beginPath(); g.moveTo(12, -40); g.quadraticCurveTo(26, -28, 40, -34); g.bezierCurveTo(70, -72, 140, -58, 148, -20); g.lineTo(152, 0); g.lineTo(148, 20); g.bezierCurveTo(140, 58, 70, 72, 40, 34); g.quadraticCurveTo(26, 28, 12, 40); g.quadraticCurveTo(24, 0, 12, -40); g.closePath(); g.fillStyle = d; g.fill();
        g.save(); g.clip(); g.strokeStyle = fade(mix(clay, '#1c0f08', .6), .6); g.lineWidth = 3; for (const x of [58, 66, 122]) { g.beginPath(); g.moveTo(x, -70); g.quadraticCurveTo(x + 12, 0, x, 70); g.stroke(); } g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(88 + (i % 2) * 14, -60 + i * 10); g.stroke(); g.restore(); edgeOf(g, art, 1.6);
        g.fillStyle = 'rgba(20,8,4,.5)'; g.beginPath(); g.ellipse(14, 0, 8, 37, 0, 0, TAU); g.fill();
      }
      const ex = o.jar ? 0 : 27, ey = o.jar ? -16 : -23 * hy, er = 9 * (o.eye || 1);
      g.fillStyle = mix(art.back, '#0a1112', .15); g.beginPath(); g.ellipse(ex - 1, ey + 1, er * 1.9, er * 1.45, -.2, 0, TAU); g.fill(); edgeOf(g, art, 1);
      slit(g, ex, ey, er, art);
      if (!o.jar) { g.strokeStyle = 'rgba(4,10,10,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(56, 22 * hy); g.quadraticCurveTo(68, 30 * hy, 82, 24 * hy); g.stroke(); }
    },
    squid(g, b, art) {
      const { rand } = b, o = art.form || {}, A = o.arms || 1, f = o.fat || 1, [kind, k = 1] = o.fins || ['tri', 1], top = x => (x > 100 ? 26 * (156 - x) / 56 : 28) * f;
      if (o.alpha) g.globalAlpha *= o.alpha;
      for (const s of [-1, 1]) { const x = -178 * A; arm(g, art, [[-26, s * 6], [-80 * A, s * 30], [-120 * A, s * -6], [x + 2, s * 22]], 7, 0, .1); g.fillStyle = mix(art.back, art.belly, .3); g.beginPath(); g.ellipse(x, s * 22, 14, 6, s * -.3, 0, TAU); g.fill(); edgeOf(g, art, 1); }
      for (let i = 0; i < 8; i++) { const a = (i / 7 - .5) * 2; arm(g, art, [[-20, a * 14], [-54, a * 24], [-84 * (.5 + A * .5), a * 30 + (rand() - .5) * 16], [(-112 - rand() * 20) * (.5 + A * .5), a * 20 + (rand() - .5) * 26]], 12, i % 2 ? 1 : -1, i % 3 ? 0 : .16); }
      const wing = s => {
        g.beginPath();
        if (kind === 'skirt') { g.moveTo(152, s * 2); for (let i = 0; i <= 40; i++) { const x = 152 - i * 3.4; g.lineTo(x, s * (top(x) + (13 + 6 * Math.sin(i * 1.15)) * k * Math.sin(Math.min(1, i / 5) * 1.57))); } g.lineTo(16, s * 20 * f); }
        else if (kind === 'sail') { g.moveTo(154, s * 2); g.bezierCurveTo(140, s * 30, 122, s * 66 * k, 92, s * 74 * k); g.bezierCurveTo(70, s * 60 * k, 44, s * 40, 22, s * 25 * f); }
        else if (kind === 'round') { g.moveTo(154, s * 2); g.bezierCurveTo(150, s * 34 * k, 118, s * 46 * k, 104, s * 34 * k); g.quadraticCurveTo(98, s * 26, 104, s * 18 * f); }
        else if (kind === 'flag') { g.moveTo(152, s * 4); g.lineTo(136, s * 70 * k); g.bezierCurveTo(118, s * 58 * k, 104, s * 84 * k, 84, s * 72 * k); g.bezierCurveTo(68, s * 62 * k, 56, s * 80 * k, 40, s * 72 * k); g.lineTo(62, s * 24 * f); }
        else { g.moveTo(152, s * 3); g.bezierCurveTo(128, s * 34 * k, 104, s * 58 * k, 78, s * 50 * k); g.quadraticCurveTo(74, s * 34, 66, s * 24 * f); }
        g.closePath();
      };
      for (const s of [-1, 1]) {
        wing(s); g.fillStyle = mix(art.fin, s < 0 ? '#ffffff' : '#0a1112', .12); g.fill();
        if (o.stripe || kind !== 'tri') { g.save(); g.clip(); g.strokeStyle = o.stripe && !art.mut ? o.stripe : fade(mix(art.back, '#050a0a', .5), .35); g.lineWidth = o.stripe ? 9 : 1.4; for (let i = 0; i < (o.stripe ? 5 : 16); i++) { const x = 146 - i * (o.stripe ? 24 : 8.4); g.beginPath(); g.moveTo(x, s * 4); g.lineTo(x - 14, s * 92); g.stroke(); } g.restore(); }
        wing(s); edgeOf(g, art, 1.1);
      }
      g.beginPath(); g.moveTo(156, 0); g.bezierCurveTo(120, -20 * f, 70, -32 * f, 14, -27 * f); g.quadraticCurveTo(6, 0, 14, 27 * f); g.bezierCurveTo(70, 32 * f, 120, 20 * f, 156, 0); g.closePath();
      g.fillStyle = skinOf(g, art, -32 * f, 32 * f); g.fill(); clipped(g, b, art, o.alpha && (() => { g.fillStyle = 'rgba(255,190,120,.75)'; g.beginPath(); g.ellipse(58, 4, 24, 7, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(90,60,120,.5)'; g.beginPath(); g.ellipse(28, -4, 10, 8, 0, 0, TAU); g.fill(); })); edgeOf(g, art);
      if (o.spikes) { g.fillStyle = mix(art.fin, '#ffffff', .2); for (let i = 0; i < 7; i++) { const x = 24 + i * 17; g.beginPath(); g.moveTo(x - 6, -top(x) * .92); g.lineTo(x + 2, -top(x) - 13); g.lineTo(x + 7, -top(x) * .9); g.closePath(); g.fill(); edgeOf(g, art, .9); } }
      g.beginPath(); g.ellipse(-6, 0, 26, 20 * Math.sqrt(f), 0, 0, TAU); g.fillStyle = skinOf(g, art, -22, 22); g.fill(); edgeOf(g, art);
      slit(g, -6, -5, 9 * (o.eye || 1), art);
    },
    jelly(g, b, art) {
      const { rand } = b, o = art.form || {}, soft = (c, a) => fade(c, a), kind = o.bell || 'dome', [n, long, thick, curl = 0] = o.tent || [17, 1, 1.5], [m, reach_, puff = 1] = o.frill || [5, 1, 1];
      const x0 = kind === 'flat' ? 62 : 24, high = o.high || 1, R = 56 * high;
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) { // 촉수
        const y = kind === 'box' ? (i % 4 - 1.5) * 32 + (Math.floor(i / 4) - 1) * 5 : (-46 + i * 92 / Math.max(1, n - 1)) * high, far = x0 - (122 + rand() * 80) * long, w = 40 + curl * 46;
        g.strokeStyle = soft(mix(art.fin, art.back, .35), thick > 3 ? .9 : .75); let px = x0 + 2, py = y;
        const c = [y + (rand() - .5) * w, y + (rand() - .5) * w * 1.2, y * 1.1 + (rand() - .5) * 30], N = 22, wig = rand() * 6;
        for (let k = 1; k <= N; k++) { const t = k / N, u = 1 - t, x = x0 + (far - x0) * t, q = u * u * u * y + 3 * u * u * t * c[0] + 3 * u * t * t * c[1] + t * t * t * c[2] + curl * Math.sin(t * 13 + wig) * 9 * t; g.lineWidth = thick * (thick > 3 ? 1.15 - t * .85 : 1); g.beginPath(); g.moveTo(px, py); g.lineTo(x, q); g.stroke(); if (o.beads && k % 5 === 0) blobs(g, [[x, q, 3.4]], soft(mix(art.belly, '#ffffff', .5), .95)); px = x; py = q; }
        if (o.snakes) { g.fillStyle = mix(art.fin, '#ffffff', .1); g.beginPath(); g.ellipse(px - 4, py, 8, 4.6, 0, 0, TAU); g.fill(); edgeOf(g, art, 1); blobs(g, [[px - 6, py - 1.4, 1.2]], '#1c0a10'); }
      }
      for (let i = 0; i < m; i++) { // 너풀거리는 입다리
        const y = (i - (m - 1) / 2) * 11 * Math.min(1.2, puff), far = x0 + 26 - (130 + rand() * 42) * reach_; g.beginPath(); g.moveTo(x0 + 26, y - 5);
        for (let k = 0; k <= 40; k++) g.lineTo(x0 + 26 + (far - x0 - 26) * k / 40, y + (Math.sin(k * .3 + i) * (4 + k * .14) - 6 + k * .12) * puff);
        for (let k = 40; k >= 0; k--) g.lineTo(x0 + 26 + (far - x0 - 26) * k / 40, y + (Math.sin(k * .3 + i + .5) * (4 + k * .14) + 7 - k * .15) * puff);
        g.closePath(); g.fillStyle = soft(mix(art.back, art.belly, .55), .62); g.fill();
      }
      const shell = () => {
        g.beginPath();
        if (kind === 'box') { g.moveTo(24, -52); g.bezierCurveTo(70, -56, 116, -54, 134, -44); g.quadraticCurveTo(150, -30, 150, 0); g.quadraticCurveTo(150, 30, 134, 44); g.bezierCurveTo(116, 54, 70, 56, 24, 52); g.quadraticCurveTo(34, 0, 24, -52); }
        else if (kind === 'float') { g.moveTo(24, -34); g.bezierCurveTo(56, -62, 126, -56, 160, -8); g.quadraticCurveTo(140, 26, 92, 34); g.quadraticCurveTo(50, 40, 24, 30); g.quadraticCurveTo(14, 0, 24, -34); }
        else { const tip = 148; g.moveTo(x0, -R); g.bezierCurveTo(x0 + (tip - x0) * .55, -R * 1.32, tip - 2, -R * .82, tip, 0); g.bezierCurveTo(tip - 2, R * .82, x0 + (tip - x0) * .55, R * 1.32, x0, R); for (let k = 0; k < 8; k++) { const y = R - k * R / 4, h = R / 8; g.quadraticCurveTo(x0 - 12, y - h * .4, x0, y - h); g.quadraticCurveTo(x0 + 10, y - h * 1.4, x0, y - h * 2); } }
        g.closePath();
      };
      if (kind === 'float') { g.beginPath(); g.moveTo(40, -46); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(46 + i * 12, -78 + Math.abs(i - 4) * 4, 52 + i * 12, -52 + Math.max(0, i - 4) * 9); g.lineTo(140, -20); g.lineTo(40, -30); g.closePath(); g.fillStyle = soft(art.fin, .9); g.fill(); edgeOf(g, art, 1.1); }
      shell();
      const bell = g.createRadialGradient(100, -16, 8, 78, 0, 92); bell.addColorStop(0, soft(mix(art.belly, '#ffffff', .5), .95)); bell.addColorStop(.5, soft(mix(art.back, art.belly, .35), .86)); bell.addColorStop(1, soft(art.back, .9));
      g.fillStyle = bell; g.fill(); edgeOf(g, art, 1.3);
      g.save(); g.clip(); const ribs = o.ribs === undefined ? 4 : o.ribs; g.strokeStyle = soft(mix(art.back, '#0a1112', .3), .32); g.lineWidth = 2; for (let i = -ribs; i <= ribs; i++) { g.beginPath(); g.moveTo(x0 - 2, i * R * .93 / Math.max(1, ribs)); g.quadraticCurveTo(96, i * R / Math.max(1, ribs), 146, i * 1.5); g.stroke(); }
      if (o.core) { const c = art.mut ? art.belly : o.core, l = g.createRadialGradient(84, 0, 2, 84, 0, 46); l.addColorStop(0, '#ffffff'); l.addColorStop(.3, soft(c, .95)); l.addColorStop(1, soft(c, 0)); g.fillStyle = l; g.fillRect(20, -70, 140, 140); }
      if (o.rings !== false) { g.strokeStyle = soft(mix(art.belly, '#ffffff', .4), .8); g.lineWidth = 4; const q = kind === 'flat' ? 1.35 : 1; for (const [x, y] of [[84, -17], [84, 17], [106, 0], [66, 0]]) { g.beginPath(); g.ellipse(kind === 'flat' ? 104 + (x - 84) * .8 : x, y * q, 11 * (kind === 'flat' ? .8 : 1), 9 * q, 0, 0, TAU); g.stroke(); } }
      if (art.form && art.form.pat || art.mut) pattern(g, { ...b, at: (t, k) => [148 - t * (148 - x0), k * R * 1.1] }, art);
      g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.ellipse(116, -28 * high, 17, 6, .75, 0, TAU); g.fill(); g.restore();
      if (o.teeth) { // 소용돌이 아가리: 갓 가장자리를 빙 두른 이빨
        const l = g.createRadialGradient(x0 + 8, 0, 4, x0 + 8, 0, R); l.addColorStop(0, '#05080c'); l.addColorStop(.7, '#2a0d16'); l.addColorStop(1, mix(art.back, '#0a1112', .4)); g.fillStyle = l; g.beginPath(); g.ellipse(x0 + 6, 0, 20, R * .96, 0, 0, TAU); g.fill(); edgeOf(g, art, 1.6);
        g.fillStyle = '#f4ecd6'; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(x0 + 6 + c * 20, s * R * .96 - 3.4); g.lineTo(x0 + 6 + c * 20, s * R * .96 + 3.4); g.lineTo(x0 + 6 + c * 8, s * R * .6); g.closePath(); g.fill(); }
      }
    },
    turtle(g, b, art) {
      const o = art.form || {}, kind = o.shell || 'plates', d = o.dome || 1, F = o.flip || 1, N = o.neck || 0, limb = (x, y, len, wide, angle, dim) => { const c = dim ? mix(art.fin, '#0a1112', .3) : art.fin;
        if (!o.stump) { paired(g, x, y, len, angle, wide, c); return; }
        const s = x > 0 ? 1 : -1, w = 17; g.beginPath(); g.moveTo(x - w, y - 8); g.quadraticCurveTo(x - w + s * 4, y + 34, x - w + s * 8, y + 44); g.lineTo(x + w + s * 8, y + 44); g.quadraticCurveTo(x + w + 2, y + 18, x + w, y - 8); g.closePath(); g.fillStyle = c; g.fill(); edgeOf(g, art, 1.3); g.fillStyle = mix(art.belly, '#ffffff', .3); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + s * 8 - 10 + i * 10, y + 42, 4, 3.4, 0, 0, TAU); g.fill(); } };
      const dome = () => { g.beginPath(); g.moveTo(-100, 20); g.bezierCurveTo(-84, 20 - 60 * d, -30, 20 - 84 * d, 14, 20 - 82 * d); g.bezierCurveTo(56, 20 - 78 * d, 86, 20 - 50 * d, 94, 16); g.quadraticCurveTo(-4, 40, -100, 20); g.closePath(); }, up = x => { const u = clamp((x + 100) / 194, 0, 1); return 20 - 82 * d * Math.pow(Math.sin(Math.pow(u, .92) * Math.PI), .62); }; // 딱지의 윗선
      limb(58, 12, 74 * F, 34, -.95, true); limb(-58, 14, 42, 26, -.5, true);
      const tl = o.tail || 1; g.fillStyle = art.fin; g.beginPath(); g.moveTo(-84, 12); g.quadraticCurveTo(-84 - 16 * tl, 14, -84 - 32 * tl, 22 - (tl - 1) * 8); g.quadraticCurveTo(-84 - 14 * tl, 25, -86, 28); g.fill();
      const wrap = (front) => { // 현무를 휘감은 뱀
        const c = art.mut ? art.fin : o.snake, stroke = (w, col, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...pts[0]); g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); g.stroke(); }, body_ = pts => { stroke(17, mix(c, '#050a0a', .6), pts); stroke(14, c, pts); g.setLineDash([3, 6]); stroke(8, fade(mix(c, '#050a0a', .55), .6), pts); g.setLineDash([]); };
        if (!front) { body_([[-96, 6], [-140, -30], [-104, -76], [-62, -70]]); return; }
        body_([[-20, 34], [16, 10], [4, -44], [-26, up(-26) - 2]]); body_([[40, 30], [70, 0], [58, -58], [30, up(30) - 6]]); body_([[30, up(30) - 6], [20, up(20) - 44], [64, up(20) - 60], [82, up(20) - 30]]);
        g.save(); g.translate(86, up(20) - 24); g.rotate(.5); g.beginPath(); g.moveTo(-12, -9); g.quadraticCurveTo(10, -13, 25, -2); g.quadraticCurveTo(12, 10, -12, 9); g.closePath(); g.fillStyle = c; g.fill(); edgeOf(g, art, 1.3); eye(g, 8, -4, 2.8, true); g.strokeStyle = '#d8323c'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(25, 0); g.lineTo(37, 2); g.stroke(); g.restore();
      };
      if (o.snake) wrap(false);
      // 머리
      g.save(); g.translate(N * 26, -N * 10); if (N) { g.beginPath(); g.moveTo(52 - N * 26, -8 + N * 12); g.quadraticCurveTo(74, -20, 98, -26); g.lineTo(98, 12); g.quadraticCurveTo(76, 14, 52 - N * 26, 24 + N * 8); g.closePath(); g.fillStyle = skinOf(g, { ...art, back: art.fin }, -26, 26); g.fill(); edgeOf(g, art, 1.2); }
      g.beginPath(); g.moveTo(74, -8); g.bezierCurveTo(98, -34, 138, -32, 146, -8);
      if (o.snout) { g.lineTo(170, -7); g.quadraticCurveTo(174, -1, 168, 1); g.lineTo(140, 4); } else if (o.beak) { g.quadraticCurveTo(154, 6, 144, 17); g.quadraticCurveTo(142, 7, 132, 6); } else g.quadraticCurveTo(147, 2, 134, 6);
      g.bezierCurveTo(116, 18, 92, 18, 76, 22); g.closePath(); g.fillStyle = skinOf(g, { ...art, back: art.fin }, -32, 22); g.fill(); edgeOf(g, art);
      if (!o.snout) { g.strokeStyle = fade(mix(art.back, '#050a0a', .6), .35); g.lineWidth = 1; for (const [x, y, r] of [[98, -14, 6], [110, -20, 6], [96, -2, 5], [108, -7, 5]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } }
      if (o.horns) { g.fillStyle = mix(art.belly, '#ffffff', .3); for (const [x, l] of [[104, 1], [116, .8]]) { g.beginPath(); g.moveTo(x - 6, -25); g.quadraticCurveTo(x - 16, -44 * l, x - 34 * l, -46 * l); g.quadraticCurveTo(x - 8, -52 * l, x + 6, -27); g.closePath(); g.fill(); edgeOf(g, art, 1); } }
      g.strokeStyle = 'rgba(4,10,10,.6)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(145, -1); g.quadraticCurveTo(132, 5, 121, 2); g.stroke();
      eye(g, 125, -14, 5.6, art.mut === 'albino', !art.mut && o.eyeC); g.restore();
      // 배딱지와 등딱지
      g.beginPath(); g.moveTo(-92, 14); g.quadraticCurveTo(-4, 58, 86, 14); g.closePath(); g.fillStyle = mix(art.belly, '#26383a', .12); g.fill(); edgeOf(g, art);
      if (kind === 'isle') { const leaf = art.mut ? art.fin : '#3f8a3c'; for (const [x, h, lean] of [[-34, 40, -8], [6, 54, 10], [44, 32, 6]]) { const y = up(x); g.strokeStyle = '#6e5232'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + 8); g.quadraticCurveTo(x, y - h * .5, x + lean, y - h); g.stroke(); for (let i = 0; i < 6; i++) { const a = -2.9 + i * .52; g.strokeStyle = mix(leaf, i % 2 ? '#ffffff' : '#0a2010', .14); g.lineWidth = 4.4; g.beginPath(); g.moveTo(x + lean, y - h); g.quadraticCurveTo(x + lean + Math.cos(a) * 14, y - h + Math.sin(a) * 15 - 4, x + lean + Math.cos(a) * 25, y - h + Math.sin(a) * 9 + 7); g.stroke(); } } }
      if (kind === 'shard') for (const [x, h, w, lean] of [[-76, 24, 15, -16], [-50, 42, 19, -14], [-20, 34, 17, -6], [8, 50, 21, 2], [38, 36, 17, 10], [64, 24, 14, 14]]) { const y = up(x); g.beginPath(); g.moveTo(x - w, y + 14); g.lineTo(x + lean - 3, y - h); g.lineTo(x + lean + 5, y - h + 7); g.lineTo(x + w, y + 14); g.closePath(); const s = g.createLinearGradient(x - w, 0, x + w, 0); s.addColorStop(0, mix(art.back, '#ffffff', .42)); s.addColorStop(.45, mix(art.back, '#ffffff', .08)); s.addColorStop(1, mix(art.back, '#000000', .3)); g.fillStyle = s; g.fill(); edgeOf(g, art, 1.2); }
      if (kind === 'saw') { g.fillStyle = mix(art.back, art.belly, .25); for (let i = 0; i < 8; i++) { const x = -102 + i * 15; g.beginPath(); g.moveTo(x + 2, up(x + 4) + 16 - i); g.lineTo(x - 13, 24 + i * 1.6); g.lineTo(x + 16, 27); g.closePath(); g.fill(); edgeOf(g, art, 1); } }
      if (kind === 'cloud') { const puff = []; for (let i = 0; i < 11; i++) { const x = -88 + i * 17; puff.push([x, up(x) + 13 - (i % 2) * 7, 17 + (i * 7 % 5) * 1.7]); } blobs(g, puff.map(([x, y, r]) => [x, y, r + 1.6]), fade(mix(art.back, '#38506e', .45), .8)); blobs(g, puff, mix(art.belly, '#ffffff', .6)); }
      dome(); g.fillStyle = skinOf(g, art, 20 - 82 * d, 58); g.fill();
      g.save(); g.clip(); gloss(g, 112, 200);
      const dark = a => fade(mix(art.back, '#050a0a', .65), a), plate = (x, y, rx, ry) => { y = 20 + (y - 20) * d; ry *= d; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .5; g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } g.closePath(); const f = g.createRadialGradient(x, y - ry * .2, 1, x, y, rx); f.addColorStop(0, fade(mix(art.belly, art.back, .25), .75)); f.addColorStop(1, fade(art.back, .35)); g.fillStyle = f; g.fill(); if (kind === 'saw') { g.strokeStyle = fade(mix(art.belly, '#ffffff', .1), .5); g.lineWidth = 1.6; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.beginPath(); g.moveTo(x + rx * .2, y); g.lineTo(x + Math.cos(a) * rx * .85, y + Math.sin(a) * ry * .85); g.stroke(); } } g.strokeStyle = dark(.75); g.lineWidth = 2.4; g.stroke(); };
      if (kind === 'plates' || kind === 'saw') for (const [x, y, rx, ry] of [[-56, -28, 26, 18], [-12, -44, 28, 18], [36, -40, 27, 18], [70, -14, 22, 18], [-80, 2, 21, 17], [-36, -2, 27, 19], [12, -8, 27, 19], [54, 10, 24, 17]]) plate(x, y, rx, ry);
      if (kind === 'ridge') for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? dark(.6) : fade(mix(art.back, '#ffffff', .3), .6); g.lineWidth = 3; const q = .12 + i * .15; g.beginPath(); for (let k = 0; k <= 24; k++) { const x = -98 + k * 8; g.lineTo(x, up(x) + (26 - up(x)) * q); } g.stroke(); }
      if (kind === 'smooth') { g.strokeStyle = fade(mix(art.belly, '#ffffff', .15), .55); g.lineWidth = 7; g.beginPath(); for (let k = 0; k <= 24; k++) { const x = -98 + k * 8; g.lineTo(x, up(x) + 5); } g.stroke(); }
      if (kind === 'rock' || kind === 'isle') { const r = seeded(art.back); g.strokeStyle = dark(.6); g.lineWidth = 2; for (let i = 0; i < 9; i++) { let x = -80 + i * 19, y = up(x) + 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (r() - .45) * 18, y += 8 + r() * 8); g.stroke(); } g.fillStyle = fade(art.mut ? art.fin : kind === 'isle' ? '#5c9a45' : '#6f8a4a', kind === 'isle' ? .95 : .75); g.beginPath(); g.moveTo(-104, -80); for (let k = 0; k <= 26; k++) { const x = -100 + k * 7.6; g.lineTo(x, up(x) + (kind === 'isle' ? 16 : 5) + Math.sin(k * 1.9) * 6 + r() * 5); } g.lineTo(100, -90); g.closePath(); g.fill(); }
      if (kind === 'cloud') { g.strokeStyle = fade(mix(art.back, '#4a6a90', .3), .7); g.lineWidth = 3; g.lineCap = 'round'; for (const [x, y, r] of [[-50, -16, 16], [-8, -30, 20], [36, -14, 17], [-22, 6, 13], [62, 6, 12]]) { g.beginPath(); g.arc(x, y, r, 2.6, 6.6); g.arc(x + r * .3, y + 2, r * .45, 6.4, 9.6); g.stroke(); } }
      if (kind === 'shard') { g.strokeStyle = fade(mix(art.belly, '#ff7a3c', .5), .85); g.lineWidth = 2.2; const r = seeded('shard'); for (let i = 0; i < 7; i++) { let x = -82 + i * 26, y = 26; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += (r() - .5) * 26, y -= 10 + r() * 9); g.stroke(); } }
      g.fillStyle = fade(mix(art.back, '#050a0a', .35), .55); g.beginPath(); g.moveTo(-104, 16); g.quadraticCurveTo(-4, 34, 98, 12); g.lineTo(98, 24); g.quadraticCurveTo(-4, 46, -104, 26); g.fill();
      if (o.pat || art.mut) pattern(g, b, o.pat ? art : { ...art, mark: 'none' });
      g.restore();
      dome(); edgeOf(g, art, 1.8);
      if (o.rim) { g.strokeStyle = art.mut ? art.fin : o.rim; g.lineWidth = 5; g.beginPath(); g.moveTo(-100, 20); g.quadraticCurveTo(-4, 41, 94, 16); g.stroke(); }
      if (o.snake) wrap(true);
      limb(66, 24, 92 * F, 40, -.62); limb(-52, 26, 48, 28, -.36);
    },
    ray(g, b, art) {
      const o = art.form || {}, S = o.wing || 1, long = o.tail || 1, wing = (s, dim) => {
        const w = (dim ? 62 : 74) * S; g.beginPath(); g.moveTo(128, s * 7);
        if (o.round) { g.bezierCurveTo(118, s * w * .8, 60, s * w * 1.08, 8, s * w * .92); g.bezierCurveTo(-34, s * w * .7, -52, s * w * .3, -50, s * 4); }
        else { g.bezierCurveTo(96, s * 26, 74, s * 44, 26, s * w); g.quadraticCurveTo(38, s * 34, 4, s * 24); g.quadraticCurveTo(-28, s * 16, -50, s * 4); }
        g.lineTo(-50, 0); g.lineTo(128, 0); g.closePath();
      };
      g.strokeStyle = mix(art.back, '#0a1112', .3); g.lineCap = 'round'; for (const [w, k] of [[7, .35], [4, .7], [2, 1]]) { g.lineWidth = w * (o.round ? 1.7 : 1); g.beginPath(); g.moveTo(-46, 0); g.bezierCurveTo(-46 - 40 * k * long, 4, -46 - 66 * k * long, -10 * k, -46 - 104 * k * long, 8 * k); g.stroke(); }
      if (o.sting) { g.fillStyle = '#efe6cc'; g.beginPath(); g.moveTo(-78, -4); g.lineTo(-116, -15); g.lineTo(-86, 3); g.fill(); edgeOf(g, art, .9); }
      if (o.horns !== false) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(120, s * 6); g.quadraticCurveTo(146, s * 8, 150, s * 20); g.quadraticCurveTo(134, s * 22, 116, s * 15); g.closePath(); g.fillStyle = mix(art.fin, '#ffffff', .1); g.fill(); edgeOf(g, art, 1.2); }
      for (const s of [-1, 1]) {
        wing(s, s < 0); const f = g.createLinearGradient(0, 0, 0, s * 74 * S); f.addColorStop(0, mix(art.back, art.belly, .12)); f.addColorStop(.6, art.back); f.addColorStop(1, mix(art.fin, '#0a1112', .15)); g.fillStyle = f; g.fill();
        g.save(); g.clip(); pattern(g, b, art); g.strokeStyle = fade(mix(art.back, '#050a0a', .5), .3); g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(94 - i * 19, 0); g.quadraticCurveTo(76 - i * 13, s * 30, 40 - i * 7, s * 66 * S); g.stroke(); } g.restore(); wing(s, s < 0); edgeOf(g, art, 1.4);
      }
      const nose = o.beak ? 156 : 130;
      g.beginPath(); g.moveTo(nose, 0); g.bezierCurveTo(118, o.beak ? -15 : -20, 66, -21, -46, -5); g.lineTo(-46, 5); g.bezierCurveTo(66, 21, 118, o.beak ? 15 : 20, nose, 0); g.closePath(); g.fillStyle = skinOf(g, { ...art, belly: mix(art.back, art.belly, .3) }, -20, 20); g.fill(); g.save(); g.clip(); gloss(g, 40, 200); g.restore(); if (o.beak) edgeOf(g, art, 1.2);
      const ex = o.round ? 88 : 108; for (const s of [-1, 1]) { eye(g, ex, s * 14, 4.6, art.mut === 'albino'); g.strokeStyle = 'rgba(4,10,10,.4)'; g.lineWidth = 1.6; if (!o.round) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84 - i * 9, s * 9); g.lineTo(80 - i * 9, s * 17); g.stroke(); } }
    },
    whale(g, b, art) {
      const { at, H, L } = b, o = art.form || {}, [tx, ty] = at(1, 0), kin = o.kin, P = o.wing || 1, fl = o.fluke || 1;
      if (o.veil) for (const [s, k] of [[-1, 1], [1, .8], [-1, .6]]) film(g, u => [tx + 16, ty - 8 + u * 16], u => [tx - (70 + 74 * Math.sin(u * 3.14) * k) * fl, ty + s * (8 + 52 * u * k) + Math.sin(u * 7) * 6], art.fin, { rays: 14, rand: b.rand }); // 비단처럼 늘어진 꼬리
      // 가로로 눕는 꼬리: 비스듬히 본 두 갈래
      if (kin === 'basilo') { const [x, y] = at(.97, 0); for (const s of [1, -1]) { g.beginPath(); g.moveTo(x + 14, y); g.quadraticCurveTo(x - 10, y - 20 * s, x - 34, y - 24 * s); g.quadraticCurveTo(x - 26, y - 4 * s, x - 8, y + 4); g.closePath(); g.fillStyle = mix(art.fin, '#0a1112', s > 0 ? .3 : .05); g.fill(); edgeOf(g, art, 1.2); } }
      else for (const s of [1, -1]) { g.beginPath(); g.moveTo(tx + 14, ty - 3); g.bezierCurveTo(tx - 8, ty - 6 * s, tx - 30 * fl, ty - 38 * s * fl, tx - 56 * fl, ty - (s > 0 ? 42 : 26) * s * fl); g.bezierCurveTo(tx - 48 * fl, ty - 16 * s, tx - 34, ty - 4 * s, tx - 24, ty); g.lineTo(tx + 12, ty + 5); g.closePath(); g.fillStyle = mix(art.fin, '#0a1112', s > 0 ? .3 : .05); g.fill(); edgeOf(g, art, 1.2); }
      const [ft, fh] = kin === 'orca' ? [.42, .56] : kin === 'sperm' ? [.7, .1] : kin === 'narwhal' ? [.6, .05] : o.back || [.66, .17];
      fin(g, b, -1, [ft, ft + .1 + fh * .12, [fh * .25, fh, fh * .72, .012].map(h => h * .42), kin === 'orca' ? .55 : .9], art.fin);
      if (kin === 'sperm') for (let i = 0; i < 4; i++) { const [x, y] = at(.8 + i * .04, -.9); blobs(g, [[x, y, 4 - i * .6]], art.back); }
      if (art.extra === 'tusk') { const [x, y] = at(.01, .1); g.beginPath(); g.moveTo(x - 6, y - 5); g.lineTo(x + 84, y - 14); g.lineTo(x - 6, y + 4); g.closePath(); g.fillStyle = '#f2ead2'; g.fill(); edgeOf(g, art, 1.1); g.strokeStyle = 'rgba(120,100,60,.55)'; g.lineWidth = 1.2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(x + 2 + i * 6, y - 5 - i * .7); g.lineTo(x + 6 + i * 6, y + 2 - i * .9); g.stroke(); } }
      if (kin === 'sperm') { g.beginPath(); g.moveTo(...at(.02, .74)); g.quadraticCurveTo(...at(.16, 1.28), ...at(.3, .86)); g.lineTo(...at(.28, .5)); g.closePath(); g.fillStyle = mix(art.belly, art.back, .35); g.fill(); edgeOf(g, art, 1.3); g.fillStyle = '#f6f0dc'; for (let i = 0; i < 8; i++) { const [x, y] = at(.05 + i * .024, .84); g.beginPath(); g.moveTo(x - 3, y + 3); g.lineTo(x + 3, y + 3); g.lineTo(x, y - 6); g.fill(); } }
      outline(g, b); g.fillStyle = skinOf(g, art, -H * .52, H * .5); g.fill();
      g.save(); g.clip();
      if (kin !== 'sperm' && kin !== 'orca') { const white = g.createLinearGradient(0, -H * .1, 0, H * .5); white.addColorStop(0, fade(art.belly, 0)); white.addColorStop(.55, fade(art.belly, .92)); g.fillStyle = white; g.fillRect(-L, -H * .1, L * 2, H); }
      if (kin === 'orca') { g.fillStyle = art.belly; g.beginPath(); g.moveTo(...at(0, .42)); g.quadraticCurveTo(...at(.2, .34), ...at(.36, .66)); g.quadraticCurveTo(...at(.5, .72), ...at(.58, .3)); g.quadraticCurveTo(...at(.68, .1), ...at(.74, .34)); g.quadraticCurveTo(...at(.66, .7), ...at(.86, 1.1)); g.lineTo(...at(0, 1.3)); g.closePath(); g.fill(); g.fillStyle = fade(mix(art.back, '#ffffff', .5), .6); g.beginPath(); g.ellipse(...at(.6, -.72), 20, 7, .3, 0, TAU); g.fill(); }
      pattern(g, b, o.pat || kin !== 'orca' ? art : { ...art, mark: 'none' });
      if (o.grooves) { g.strokeStyle = fade(mix(art.back, '#0a1112', .4), .5); g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); for (let k = 0; k <= 12; k++) g.lineTo(...at(.02 + k / 12 * (.56 - i * .02), .28 + i * .085)); g.stroke(); } }
      if (o.scars) { g.lineCap = 'round'; const r = seeded('scar'); for (let i = 0; i < 11; i++) { const [x, y] = at(.1 + r() * .7, -.7 + r() * 1.1), a = r() * 3, l = 10 + r() * 24; g.strokeStyle = fade(mix(art.back, '#5a6468', .55), .75); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
      if (o.scales) { g.strokeStyle = fade(mix(art.back, '#0a1626', .5), .5); g.lineWidth = 1.3; for (let j = 0; j < 12; j++) for (let i = 0; i < 34; i++) { const [x, y] = at(.26 + (i + (j % 2) * .5) / 34 * .72, -1 + j / 11 * 1.7); g.beginPath(); g.arc(x, y, 7, -1.2, 1.2); g.stroke(); } }
      gloss(g, H, L); g.restore(); outline(g, b); edgeOf(g, art, 1.5);
      if (o.knobs) blobs(g, Array.from({ length: 9 }, (_, i) => [...at(.02 + i % 5 * .034, i < 5 ? -.62 : -.05), 2.6]), mix(art.back, '#ffffff', .25));
      g.strokeStyle = 'rgba(4,10,10,.62)'; g.lineWidth = 2.2; g.lineCap = 'round';
      if (kin !== 'sperm') { g.beginPath(); g.moveTo(...at(.004, .34)); g.quadraticCurveTo(...at(.12, .42), ...at(.215, kin === 'orca' ? .22 : .1)); g.stroke(); }
      if (kin === 'basilo') { g.fillStyle = '#f6f0dc'; for (let i = 0; i < 8; i++) { const [x, y] = at(.012 + i * .018, .4); g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.lineTo(x, y + (i % 2 ? -7 : 7)); g.fill(); } }
      eye(g, ...at(kin === 'sperm' ? .27 : kin === 'basilo' ? .13 : kin === 'orca' ? .15 : .235, kin === 'sperm' ? .3 : -.02), 4.6 * (o.eye || 1), art.mut === 'albino', !art.mut && o.eyeC);
      if (kin === 'orca') { g.fillStyle = '#f8fafa'; const [x, y] = at(.2, -.34); g.beginPath(); g.ellipse(x, y, 17, 7, .2, 0, TAU); g.fill(); }
      if (P > 1.3) film(g, u => { const [x, y] = at(.32 + u * .1, .5); return [x, y]; }, u => { const [x, y] = at(.32, .5); return [x - (92 + 40 * u) * P * .72, y + (64 - 66 * u) * P * .72]; }, art.fin, { rays: 9, edge: o.edge && !art.mut && o.edge, rand: b.rand });
      else paired(g, ...at(kin === 'basilo' ? .2 : .36, .56), (kin === 'basilo' ? 34 : kin === 'orca' ? 60 : 74) * P, -.62, kin === 'orca' ? 44 : 32, art.fin);
    },
    serpent(g, b, art) {
      const { at, H } = b, o = art.form || {}, N = 60, crest = o.crest || 'spine', from = o.neck ? .02 : .1, flip = (t, s, dim) => { const [x, y] = at(t, .7); film(g, u => [x + 14 - u * 26, y], u => [x - (34 + u * 26) * s, y + (52 - u * 26) * s], dim ? mix(art.fin, '#0a1112', .35) : art.fin, { rays: 8, rand: b.rand }); };
      for (const [t, s] of o.flips || []) { const [x, y] = at(t, .6); flip(t - .03, s * .8, true); void x; void y; }
      if (o.wings) for (const dim of [true, false]) { const [x, y] = at(dim ? .27 : .31, -.6); for (let r = 2; r >= 0; r--) for (let i = 0; i < 9; i++) { const a = 2.72 - i * .15, l = (56 + r * 24) * (1 - i * .05) * o.wings, c = [art.fin, art.back, art.belly][r]; g.save(); g.translate(x - i * 2, y); g.rotate(-a); g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(l * .6, -9, l, 0); g.quadraticCurveTo(l * .6, 8, 0, 3); g.closePath(); g.fillStyle = dim ? mix(c, '#0a1112', .32) : c; g.fill(); edgeOf(g, art, .9); g.restore(); } }
      // 등을 따라 선 지느러미
      if (crest === 'spine' || crest === 'sail') { const n = crest === 'sail' ? 40 : 26, high = crest === 'sail' ? 34 : 20; g.beginPath(); g.moveTo(...at(from, -.9)); for (let i = 0; i <= n; i++) { const t = from + i / n * .84, tall = crest === 'sail' ? Math.sin(Math.min(1, i / n * 1.04) * 3.0) : 1 - i / 34; g.lineTo(...at(t, -1)); const [x, y] = at(Math.min(1, t + .68 / n), -1); g.lineTo(x - 5, y - high * Math.max(.1, tall)); } g.lineTo(...at(.96, -.8)); g.closePath(); g.fillStyle = mix(art.fin, '#ffffff', .06); g.fill(); edgeOf(g, art, 1); }
      if (crest === 'saw') for (let i = 0; i < 15; i++) { const t = from + i / 15 * .84, [x, y] = at(t, -.92), h = 27 * Math.sin((i + 2) / 17 * 3.1), w = 11; g.beginPath(); g.moveTo(x + w, y + 3); g.lineTo(x - 5, y - h); g.lineTo(x - w, y + 3); g.closePath(); g.fillStyle = i % 2 ? art.fin : mix(art.belly, art.back, .3); g.fill(); edgeOf(g, art, 1.1); }
      if (crest === 'plume') for (let i = 32; i >= 0; i--) { const t = from - .02 + i / 32 * .88, [x, y] = at(t, -.8), l = 27 * (1 - i / 48), c = [art.fin, art.belly, art.back][i % 3]; g.save(); g.translate(x, y); g.rotate(.62 + .1 * (i % 2)); g.beginPath(); g.moveTo(5, 3); g.quadraticCurveTo(-l * .5, -11, -l * 1.3, -3); g.quadraticCurveTo(-l * .5, 5, 5, 3); g.closePath(); g.fillStyle = c; g.fill(); edgeOf(g, art, .8); g.restore(); }
      // 꼬리 지느러미
      const [zx, zy] = at(.97, 0), tail = o.tail || 'fan';
      if (tail === 'fan') { g.beginPath(); g.moveTo(zx + 14, zy); g.quadraticCurveTo(zx - 8, zy - 26, zx - 30, zy - 24); g.quadraticCurveTo(zx - 16, zy - 4, zx - 32, zy + 16); g.quadraticCurveTo(zx - 6, zy + 16, zx + 14, zy); g.closePath(); g.fillStyle = art.fin; g.fill(); edgeOf(g, art, 1.1); }
      if (tail === 'fluke') { g.beginPath(); g.moveTo(zx + 22, zy - 4); g.quadraticCurveTo(zx - 6, zy - 14, zx - 24, zy - 30); g.quadraticCurveTo(zx - 18, zy, zx - 36, zy + 38); g.quadraticCurveTo(zx + 2, zy + 24, zx + 22, zy + 4); g.closePath(); g.fillStyle = art.fin; g.fill(); edgeOf(g, art, 1.2); }
      if (tail === 'club') for (const [a, l] of [[2.3, 26], [3.14, 34], [-2.3, 26], [1.6, 17], [-1.6, 17]]) { g.beginPath(); g.moveTo(zx + 6, zy - 7); g.lineTo(zx + Math.cos(a) * l, zy + Math.sin(a) * l); g.lineTo(zx + 6, zy + 7); g.closePath(); g.fillStyle = mix(art.belly, art.back, .3); g.fill(); edgeOf(g, art, 1.1); }
      if (tail === 'plume') for (let i = 0; i < 7; i++) { g.save(); g.translate(zx + 8, zy); g.rotate(-.62 + i * .2); g.beginPath(); g.moveTo(6, 0); g.quadraticCurveTo(-20, -8, -46 - (i % 2) * 9, 0); g.quadraticCurveTo(-20, 7, 6, 0); g.fillStyle = [art.fin, art.back, art.belly][i % 3]; g.fill(); edgeOf(g, art, .9); g.restore(); }
      outline(g, b); g.fillStyle = art.back; g.fill();
      g.save(); g.clip(); pattern(g, b, art);
      // 배: 마디진 비늘판. 뱀이 아닌 것은 매끈하게
      g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(...at(i / N, .28)); for (let i = N; i >= 0; i--) g.lineTo(...at(i / N, 1.05)); g.closePath(); g.fillStyle = mix(art.belly, art.back, .08); g.fill();
      if (!o.smooth) { g.strokeStyle = fade(mix(art.back, '#050a0a', .4), .5); g.lineWidth = 1.5; for (let i = 2; i < 46; i++) { g.beginPath(); g.moveTo(...at(i / 46, .28)); g.lineTo(...at(i / 46 + .008, 1)); g.stroke(); } }
      for (const [k, w, c] of [[-.45, 7, 'rgba(255,255,255,.2)'], [.94, 8, 'rgba(0,10,12,.34)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(...at(i / N, k)); g.stroke(); }
      g.restore(); outline(g, b); edgeOf(g, art, 1.5);
      for (const [t, s] of o.flips || []) flip(t, s);
      const [hx, hy] = at(.035, 0);
      if (art.extra === 'heads') for (const [dy, turn, bend] of [[-38, -.34, -40], [40, .5, 40]]) { // 목이 갈라진 머리 둘
        const [x, y] = at(.3, 0), ex = hx - 34, ey = hy + dy, side = [];
        for (let i = 0; i <= 16; i++) { const t = i / 16, u = 1 - t; side.push([x * u * u + 2 * (x + 40) * t * u + ex * t * t, y * u * u + 2 * (y + bend) * t * u + ey * t * t, 15 - t * 5]); }
        g.beginPath(); for (const [px, py, w] of side) g.lineTo(px, py - w); for (const [px, py, w] of side.slice().reverse()) g.lineTo(px, py + w); g.closePath(); g.fillStyle = mix(art.back, '#0a1112', .15); g.fill(); edgeOf(g, art, 1.3);
        serpentHead(g, art, ex, ey, turn, .72);
      }
      serpentHead(g, art, hx, hy, o.turn === undefined ? .1 : o.turn, o.skull || 1);
    }
  };
  // 가로로 긴 눈동자
  function slit(g, x, y, r, art) {
    const red = art.mut === 'albino', dot = (c, a, b, dx = 0, dy = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, y + dy, a, b, 0, 0, TAU); g.fill(); };
    dot('rgba(6,12,12,.6)', r * 1.12, r * 1.02); dot(red ? '#ffb0a4' : '#f0dfa0', r, r * .9); dot(red ? '#7a0d12' : '#0b0f10', r * .74, r * .34); dot('rgba(255,255,255,.95)', r * .18, r * .18, r * .34, -r * .42);
  }

  function drawFish(g, name, art) {
    const b = bodyOf(name, art);
    if (BEAST[art.shape]) return BEAST[art.shape](g, b, art);
    const { F, L, H, at, rand } = b, form = art.form || {}, flat = F.oneSide, red = art.mut === 'albino', look = key => ({ edge: form.edge && fade(Breed.ink(art, form.edge), .9), spots: form.finDots && fade(Breed.ink(art, form.finDots), .8), rand });
    const back = dye(art, 'dorC'), tail = dye(art, 'tailC'), low = dye(art, 'anC'), arm_ = dye(art, 'pecC'), nose = at(0, 0), dark = mix(art.back, '#0a1112', .3);
    tailFin(g, b, tail, look());
    for (const f of F.anal) fin(g, b, 1, f, low, look());
    for (const f of F.dorsal) fin(g, b, -1, f, back, look());
    if (F.thread && F.dorsal[0]) { const [t0, t1, , lean] = F.dorsal[0], u = .16, [x, y] = at(t0 + (t1 - t0) * u, -1), h = finTall(F.dorsal[0], u) * U; trail(g, x - lean * h, y - h, F.thread * U, -10, back); }
    if (F.adi) { const [x, y] = at(.84, -.95); g.fillStyle = mix(back, '#0c1514', .12); g.beginPath(); g.moveTo(x + 5, y + 2); g.quadraticCurveTo(x - 1, y - 10, x - 11, y - 9); g.quadraticCurveTo(x - 7, y - 3, x - 6, y + 2); g.closePath(); g.fill(); }
    if (F.finlets) for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const [x, y] = at(.7 + i * .045, side); g.fillStyle = side < 0 ? back : low; g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x - 6, y + side * 7); g.lineTo(x - 4, y); g.fill(); }
    // 배지느러미
    const [hx, hy] = at(['trout', 'slim', 'tuna', 'pike', 'sturgeon', 'shark'].includes(F.name) ? .5 : .32, .88);
    if (F.pel === 'thread') for (const k of [0, 1]) trail(g, hx - k * 5, hy, 62 + k * 16, 40 + k * 8, low);
    else if (F.pel !== 'none' && !['long', 'ribbon'].includes(F.name)) paired(g, hx, hy, (F.name === 'shark' ? 30 : 17 + H * .16) * (F.pel > 0 ? F.pel : 1), .8, 10 + H * .1, low);

    // 주둥이
    if (F.snout) {
      const [ry, , end, drop] = Breed.SNOUT[F.snout[0]] || Breed.SNOUT.cone, len = F.snout[1], from = .5 - .05 * SPAN, N = 14, pts = [], line = (u, side, list) => [(from + (.5 + len - from) * u) * U, (drop * u * u + side * Breed.taper(body(list, .05), ry, end, u)) * U];
      const at_ = u => { const [x, y] = line(u, -1, F.top), [, z] = line(u, 1, F.bot); return [x, (y + z) / 2, (z - y) / 2]; };
      for (let i = 0; i <= N; i++) pts.push(line(i / N, -1, F.top)); for (let i = N; i >= 0; i--) pts.push(line(i / N, 1, F.bot));
      const s = g.createLinearGradient(0, -ry * U * 1.6, 0, ry * U * 1.6); s.addColorStop(0, mix(art.back, '#0a1112', .2)); s.addColorStop(.55, mix(art.back, art.belly, .35)); s.addColorStop(1, art.belly);
      g.fillStyle = s; g.beginPath(); for (const p of pts) g.lineTo(...p); g.closePath(); g.fill(); g.strokeStyle = fade(dark, .6); g.lineWidth = 1.1; g.stroke();
      if (F.snout[0] !== 'sword' && F.snout[0] !== 'paddle') { g.strokeStyle = 'rgba(4,10,10,.55)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 1; i <= N; i++) { const [x, y, r] = at_(i / N); g.lineTo(x, y + r * .25); } g.stroke(); }
      if (F.snout[0] === 'saw' || F.snout[0] === 'needle' && F.mouth === 'fang') { g.fillStyle = '#f4ecd6'; for (let i = 2; i < 11; i++) { const [x, y, r] = at_(i / 11); for (const e of F.snout[0] === 'saw' ? [-1, 1] : [1]) { g.beginPath(); g.moveTo(x - 2.4, y + e * r * .9); g.lineTo(x + 2.4, y + e * r * .9); g.lineTo(x, y + e * (r * .9 + 5)); g.fill(); } } }
    }
    if (F.horn) { const [x, y] = at(.07, -.92); g.fillStyle = mix(art.back, '#ffffff', .14); g.beginPath(); g.moveTo(x - 12, y + 4); g.quadraticCurveTo(x + 8, y - 6, x + F.horn * U, y - 3); g.quadraticCurveTo(x + 10, y + 5, x + 4, y + 12); g.closePath(); g.fill(); g.strokeStyle = fade(dark, .6); g.lineWidth = 1.2; g.stroke(); }

    // 몸통: 등에서 배로 갈수록 밝게. 옆면은 살짝 둥글게 빛난다
    outline(g, b);
    const T = body(F.top, .4) * U, B = body(F.bot, .4) * U, skin = g.createLinearGradient(0, -T, 0, B), side = mix(art.back, art.belly, .42);
    skin.addColorStop(0, mix(art.back, '#0a1112', .26)); skin.addColorStop(.2, art.back); skin.addColorStop(flat ? .8 : .5, flat ? art.back : side); skin.addColorStop(flat ? 1 : .74, art.belly); skin.addColorStop(1, mix(art.belly, '#26383a', .24));
    g.fillStyle = skin; g.fill();
    g.save(); g.clip();
    // 머리: 살짝 어둡고 비늘이 없다
    const gill = F.name === 'long' || F.name === 'ribbon' ? .13 : .235, [gx] = at(gill, 0), [, gt] = at(gill, -.78), [, gb] = at(gill, .8), bow = Math.min(18, H * .15);
    if (F.slick < .7) scales(g, b, art, art.mark === 'scales');
    g.beginPath(); g.moveTo(L, -U); g.lineTo(gx + bow * .2, -U); g.lineTo(gx, gt); g.quadraticCurveTo(gx - bow, (gt + gb) / 2, gx + 3, gb); g.lineTo(gx + 14, U); g.lineTo(L, U); g.closePath();
    const head = g.createLinearGradient(0, -H * .5, 0, H * .5); head.addColorStop(0, mix(art.back, '#0a1112', .3)); head.addColorStop(.52, side); head.addColorStop(.86, art.belly);
    g.globalAlpha = .72; g.fillStyle = head; g.fill(); g.globalAlpha = 1;
    coat(g, b, art);
    // 윤기와 그늘
    const shine = g.createLinearGradient(0, -T, 0, B);
    for (const [k, c] of [[0, 'rgba(255,255,255,.12)'], [.08, 'rgba(255,255,255,.02)'], [.2, 'rgba(255,255,255,.1)'], [.27, `rgba(255,255,255,${F.slick > .7 ? .36 : .27})`], [.36, 'rgba(255,255,255,.05)'], [.62, 'rgba(255,255,255,0)'], [.8, 'rgba(0,10,12,.05)'], [1, 'rgba(0,10,12,.4)']]) shine.addColorStop(k, c);
    g.fillStyle = shine; g.fillRect(-U, -U, U * 2, U * 2);
    const ends = g.createLinearGradient(at(1, 0)[0], 0, at(0, 0)[0], 0); for (const [k, c] of [[0, 'rgba(0,10,12,.3)'], [.22, 'rgba(0,10,12,0)'], [.9, 'rgba(0,10,12,0)'], [1, 'rgba(0,10,12,.22)']]) ends.addColorStop(k, c);
    g.fillStyle = ends; g.fillRect(-U, -U, U * 2, U * 2);
    g.lineCap = 'round';
    for (let i = 0; i < F.gills; i++) { // 아가미. 상어는 다섯 줄
      const x = gx - i * 7, y0 = F.gills > 1 ? gt * .5 : gt, y1 = F.gills > 1 ? gb * .75 : gb, w = F.gills > 1 ? 4 : bow;
      g.strokeStyle = 'rgba(5,12,12,.52)'; g.lineWidth = F.gills > 1 ? 1.6 : 2.2; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x - w, (y0 + y1) / 2, x + 3, y1); g.stroke();
      if (F.gills < 2) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + 3, y0); g.quadraticCurveTo(x - w + 3, (y0 + y1) / 2, x + 6, y1); g.stroke(); }
    }
    face(g, b, F);
    g.restore();
    outline(g, b); g.strokeStyle = fade(mix(art.back, '#050a0a', .7), .62); g.lineWidth = 1.3; g.stroke();

    // 온몸의 가시
    if (F.spikes) { g.fillStyle = mix(art.belly, art.back, .35); g.strokeStyle = fade(dark, .6); g.lineWidth = .8; for (let i = 0; i < 46; i++) { const t = .1 + (i % 12) / 12 * .74 + (i % 3) * .02, k = -1 + Math.floor(i / 12) * .62 + (i % 2) * .14, [x, y] = at(t, clamp(k, -1, 1)), l = F.spikes * U * (.8 + rand() * .4), a = Math.abs(k) > .85 ? Math.sign(k) * 1.35 : k * .8; g.beginPath(); g.moveTo(x, y - 2.4); g.lineTo(x - l * Math.cos(a), y + l * Math.sin(a)); g.lineTo(x + 1, y + 2.4); g.closePath(); g.fill(); g.stroke(); } }
    // 앞지느러미
    const [pk, ps = 1] = F.pec, [px, py] = at(gill + .035, flat ? .1 : pk === 'low' ? .72 : .42), pl = (F.name === 'shark' ? 30 : 20 + H * .13) * ps;
    if (pk === 'wing') film(g, u => [px - u * 12, py - 2 + u * 7], u => [px - U * (.42 - u * .27) * ps, py - U * (.14 - u * .2) * ps], arm_, { rays: 13, ...look() });
    else if (pk === 'fan' || pk === 'low') film(g, u => [px - u * 4, py - 6 + u * 12], u => { const a = -1.05 + u * 2.3; return [px - Math.cos(a) * pl * 1.16, py + Math.sin(a) * pl * 1.02]; }, arm_, { rays: 13, ...look() });
    else if (pk !== 'none' && F.name !== 'ribbon') paired(g, px, py, pl, flat ? .1 : F.name === 'shark' || F.name === 'tuna' || F.name === 'sword' ? .85 : .42, pl * .56, arm_);

    if (F.mouth === 'fang') { g.fillStyle = '#fbf6e6'; for (const [t, k, s] of [[.012, .22, 1], [.04, .4, 1], [.072, .46, 1], [.1, .44, 1], [.028, .5, -1], [.06, .6, -1]]) { const [x, y] = at(t, k), l = clamp(H * .09, 4, 10); g.beginPath(); g.moveTo(x - 2, y - s); g.lineTo(x + 2, y - s); g.lineTo(x, y + s * l); g.fill(); } }
    const [et, ev] = F.eye, [ex, ey] = at(et, -ev), er = Math.max(3.2, F.eye[2] * U * 1.42);
    eye(g, ex, ey, er, red, !art.mut && form.eyeC);
    if (flat) eye(g, ...at(et + .055, -.66), er * .88, red, !art.mut && form.eyeC);
    for (const [t, len, i] of F.barbs) {
      const [bx, by] = at(t, i ? .8 : .55), l = len * U;
      g.strokeStyle = mix(art.back, '#0a0f0f', .1); g.lineWidth = 2.3 - i * .35; g.beginPath(); g.moveTo(bx, by);
      if (!i && F.name === 'catfish') g.bezierCurveTo(bx + 16, by - 6, bx + 14, by - l * .5, bx + 2, by - l * .7); else g.quadraticCurveTo(bx + 5, by + l * .32, bx - l * (.3 + i * .16), by + l * (.5 - i * .06)); g.stroke();
    }
    if (F.lure) { const [x, y] = at(.1, -1), tx = nose[0] + 12, ty = y - .1 * U, c = Breed.ink(art, F.lure === true ? '#c8fff0' : F.lure); g.strokeStyle = mix(art.back, '#0a1112', .1); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y + 3); g.quadraticCurveTo(x + 4, ty - 14, tx, ty); g.stroke(); const l = g.createRadialGradient(tx, ty, 1, tx, ty, 17); l.addColorStop(0, '#ffffff'); l.addColorStop(.25, c); l.addColorStop(1, fade(c, 0)); g.fillStyle = l; g.beginPath(); g.arc(tx, ty, 17, 0, TAU); g.fill(); }
  }

  const star = (g, x, y, r) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 - TAU / 4, k = i % 2 ? r * .16 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    g.closePath();
    g.fill();
  };

  function drawJunk(g, shape) {
    const round = (x, y, w, h, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
    };
    const side = (x, w, a, b, c) => { const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, a); s.addColorStop(.35, b); s.addColorStop(1, c); return s; };
    if (shape === 'boot') {
      round(-50, -70, 62, 124, 10, side(-50, 62, '#4e3522', '#87603f', '#553a25'));
      round(-50, 10, 124, 50, 24, side(-50, 124, '#553a25', '#8d6643', '#5e412b'));
      round(-54, 54, 132, 14, 6, '#2b1e14'); round(-52, -78, 66, 18, 7, '#a07a52');
      g.strokeStyle = '#d8c39a'; g.lineWidth = 3; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-14, -44 + i * 17); g.lineTo(10, -38 + i * 17); g.stroke(); }
    } else if (shape === 'can') {
      round(-40, -62, 80, 124, 14, side(-40, 80, '#6b7a81', '#dfe8ea', '#7d8c93'));
      round(-40, -32, 80, 64, 0, side(-40, 80, '#8a3029', '#dc6a58', '#96372f'));
      round(-36, -70, 72, 14, 7, '#c9d5da');
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-2, 0, 24, 12, 0, 0, TAU); g.fill();
      g.fillStyle = '#a8443a'; g.beginPath(); g.ellipse(-4, 0, 11, 5, 0, 0, TAU); g.moveTo(8, 0); g.lineTo(16, -6); g.lineTo(16, 6); g.fill();
    } else if (shape === 'weed') {
      g.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        g.strokeStyle = i % 2 ? '#2f6440' : '#4b8f58'; g.lineWidth = 15 - Math.abs(i) * 1.6;
        g.beginPath(); g.moveTo(i * 8, 62); g.bezierCurveTo(i * 30, 20, i * 4, -20, i * 24, -66 + Math.abs(i) * 10); g.stroke();
        g.strokeStyle = 'rgba(210,240,190,.22)'; g.lineWidth = 2; g.stroke();
      }
    } else {
      round(-80, -18, 160, 82, 10, side(-80, 160, '#5f3a18', '#a06c36', '#6b431d'));
      round(-80, -64, 160, 54, 26, side(-80, 160, '#744a20', '#bb8344', '#7f5224'));
      g.fillStyle = 'rgba(0,0,0,.22)'; for (const y of [8, 34]) g.fillRect(-80, y, 160, 2);
      for (const x of [-54, 40]) round(x, -64, 14, 128, 3, '#e8bd52');
      round(-80, -20, 160, 8, 2, '#c9962f'); round(-15, -28, 30, 38, 7, '#ffdc78'); round(-4, -14, 8, 14, 4, '#5f3a18');
    }
  }

  // 돌연변이마다 몸에 얹는 것: 무지갯빛, 유리 결, 금가루, 비치는 몸, 형광 줄
  function mutate(g, mut, thing, place, width, height) {
    const b = bodyOf(thing.name, thing.art), rand = seeded(thing.name + mut);
    if (mut === 'rainbow') {
      const bow = g.createLinearGradient(width * .12, 0, width * .88, height * .3);
      ['#ff5a7a', '#ffb03c', '#ffe95c', '#5ce08a', '#4cb8ff', '#a87cff', '#ff6cc0'].forEach((c, i) => bow.addColorStop(i / 6, c));
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .62; g.fillStyle = bow; g.fillRect(0, 0, width, height); g.globalAlpha = 1;
    }
    if (mut === 'ghost') {
      g.globalCompositeOperation = 'destination-out';
      const fade = g.createLinearGradient(width * .1, 0, width * .8, 0);
      fade.addColorStop(0, 'rgba(0,0,0,.8)'); fade.addColorStop(1, 'rgba(0,0,0,.18)');
      g.fillStyle = fade; g.fillRect(0, 0, width, height);
    }
    place();
    if (mut === 'galaxy') {
      g.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 6; i++) {
        const [x, y] = b.at(.1 + i * .16, (rand() - .5) * 1.4), r = 50 + rand() * 60, haze = g.createRadialGradient(x, y, 0, x, y, r);
        haze.addColorStop(0, ['rgba(255,90,200,.6)', 'rgba(70,120,255,.65)', 'rgba(150,80,255,.6)'][i % 3]); haze.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = haze; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) { const [x, y] = b.at(rand(), (rand() - .5) * 2); g.globalAlpha = .4 + rand() * .6; g.beginPath(); g.arc(x, y, .8 + rand() * 1.8, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
    if (mut === 'aurora' || mut === 'candy') {
      g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
      const hues = mut === 'aurora' ? ['rgba(92,255,180,.55)', 'rgba(150,100,255,.5)', 'rgba(60,220,240,.5)'] : ['rgba(255,150,205,.6)', 'rgba(150,220,255,.65)', 'rgba(255,240,250,.6)'];
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = hues[k % 3]; g.lineWidth = mut === 'aurora' ? 13 : 20; g.beginPath();
        for (let i = 0; i <= 8; i++) { const v = i / 4 - 1, [x, y] = b.at(Math.min(1, .06 + k * .14 + Math.sin(v * 2.6 + k) * .05), v); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      }
    }
    if (mut === 'lava') {
      g.globalCompositeOperation = 'source-atop'; g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#ff5a1c'; g.shadowBlur = 10;
      for (let i = 0; i < 13; i++) {
        let u = rand() * .95, v = (rand() - .5) * 1.6;
        g.beginPath(); g.moveTo(...b.at(u, v));
        for (let j = 0; j < 4; j++) { u = Math.min(1, Math.max(0, u + (rand() - .4) * .09)); v += (rand() - .5) * .7; g.lineTo(...b.at(u, Math.max(-1, Math.min(1, v)))); }
        g.strokeStyle = '#ff5a1c'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#ffd86a'; g.lineWidth = 1.8; g.stroke();
      }
      g.shadowBlur = 0;
    }
    if (mut === 'zombie') {
      g.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 7; i++) { const [x, y] = b.at(.12 + rand() * .75, (rand() - .5) * 1.5); g.fillStyle = i % 2 ? 'rgba(92,40,60,.6)' : 'rgba(40,60,28,.6)'; g.beginPath(); g.ellipse(x, y, 10 + rand() * 18, 7 + rand() * 11, rand() * 3, 0, TAU); g.fill(); }
      g.strokeStyle = '#1c1818'; g.lineWidth = 2.6; g.lineCap = 'round';
      for (const at of [.36, .62]) for (let i = 0; i <= 6; i++) { const [x, y] = b.at(at + i * .012, i / 4.3 - .7); if (i < 6) { g.beginPath(); g.moveTo(x, y); g.lineTo(...b.at(at + (i + 1) * .012, (i + 1) / 4.3 - .7)); g.stroke(); } g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.stroke(); }
    }
    if (mut === 'crystal') {
      g.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 16; i++) {
        const [x, y] = b.at(.06 + i * .058, (rand() - .5) * 1.7), r = 12 + rand() * 20;
        g.fillStyle = `rgba(${rand() < .4 ? '40,120,180' : '255,255,255'},${.16 + rand() * .3})`;
        g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .7, y + r * .3); g.lineTo(x - r * .5, y + r * .8); g.fill();
      }
    }
    if (mut === 'neon') {
      g.globalCompositeOperation = 'source-atop'; g.lineWidth = 5; g.strokeStyle = 'rgba(255,79,195,.85)'; g.shadowColor = '#ff4fc3'; g.shadowBlur = 12;
      for (const v of [-.35, .3]) { g.beginPath(); for (let i = 0; i <= 12; i++) { const [x, y] = b.at(.2 + i * .065, v); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.shadowBlur = 0;
    }
    g.globalCompositeOperation = 'source-over';
    if (mut === 'gold' || mut === 'crystal' || mut === 'rainbow' || mut === 'galaxy') {
      g.fillStyle = '#fffdf0'; g.shadowColor = DATA.mutOf(mut).color; g.shadowBlur = 9;
      for (let i = 0; i < 6; i++) star(g, ...b.at(.1 + i * .15 + rand() * .04, (rand() - .5) * 2.3), 5 + rand() * 9);
      g.shadowBlur = 0;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // canvas 가운데에 그린다. silhouette 이면 아직 못 잡은 그림자.
  // look = { shiny, mut, fill(0~1: 물고기 길이가 캔버스 폭에서 차지할 만큼) }
  // 돌려주는 값: 꼬리 끝과 주둥이 끝의 가로 자리(0~1). 밑에 자를 댈 때 쓴다
  function draw(canvas, thing, silhouette, look = {}) {
    const g = canvas.getContext('2d'), { width, height } = canvas;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, width, height);
    let k = width / 400, dx = 0, dy = 0, span = [0, 1];
    if (thing.art) {
      const [x0, x1, y0, y1] = reach(thing.name, thing.art);
      dx = -(x0 + x1) / 2; dy = -(y0 + y1) / 2;
      k = Math.min(width * (look.fill || .92) / (x1 - x0), height * .97 / (y1 - y0), height / 118);
      span = [x0, x1].map(x => .5 + (x + dx) * k / width);
    }
    const place = () => g.setTransform(k, 0, 0, k, width / 2 + dx * k, height / 2 + dy * k);
    place();
    const art = thing.art && DATA.paint(thing.art, look.mut);
    if (art) {
      if (art.mut) { g.shadowColor = DATA.mutOf(art.mut).color; g.shadowBlur = { dark: 10, albino: 8 }[art.mut] || 20; drawFish(g, thing.name, art); g.shadowBlur = 0; }
      drawFish(g, thing.name, art);
    }
    else drawJunk(g, thing.shape);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (silhouette) {
      const dim = g.createLinearGradient(0, 0, 0, height);
      dim.addColorStop(.2, 'rgba(132,176,182,.34)'); dim.addColorStop(.8, 'rgba(92,134,142,.2)');
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = dim;
      g.fillRect(0, 0, width, height);
    } else if (look.mut && thing.art) mutate(g, look.mut, thing, place, width, height);
    if (!silhouette && look.shiny && thing.art) {
      // 반짝이: 몸에만 무지갯빛을 입히고 별빛을 얹는다
      const glow = g.createLinearGradient(width * .1, 0, width * .9, height);
      for (const [at, c] of [[0, '#ffd36a'], [.3, '#fff3c4'], [.5, '#ffb7d5'], [.7, '#9be8ff'], [1, '#ffe08a']]) glow.addColorStop(at, c);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = .46;
      g.fillStyle = glow;
      g.fillRect(0, 0, width, height);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      place();
      const b = bodyOf(thing.name, thing.art), rand = seeded(thing.name + '별');
      g.fillStyle = '#fffbe6';
      g.shadowColor = '#ffd873';
      g.shadowBlur = 8;
      for (let i = 0; i < 7; i++) star(g, ...b.at(.08 + i * .13 + rand() * .05, (rand() - .5) * 2.5), 5 + rand() * 10);
      g.shadowBlur = 0;
    }
    g.globalCompositeOperation = 'source-over';
    return span;
  }

  // ---- 단추 아이콘 (24×24 선 그림, 글자색을 따른다) ----
  const ICONS = {
    dex: '<path d="M4 5.6c2.6-1.2 5.5-1 8 .7 2.5-1.7 5.4-1.9 8-.7v12.9c-2.6-1.2-5.5-1-8 .7-2.5-1.7-5.4-1.9-8-.7z"/><path d="M12 6.3v12.9"/><path d="M14.5 10.8c1-.9 2.3-.9 3.3 0-1 .9-2.3.9-3.3 0z"/>',
    bag: '<ellipse cx="12" cy="5.8" rx="7" ry="2.3"/><path d="M5 6l1.8 11.8c.3 1.8 10.1 1.8 10.4 0L19 6"/><path d="M8 8l6.8 11M16 8L9.2 19M6 12.3c3 1.3 9 1.3 12 0"/>',
    gear: '<circle cx="10" cy="13.5" r="6"/><circle cx="10" cy="13.5" r="2.2"/><path d="M4.5 4h11M10 4v3.5M16 13.5h3.3v-3.2"/><circle cx="19.3" cy="8.6" r="1.7"/>',
    look: '<path d="M12 9c0-1.500 2-1.700 2-3.500a2 2 0 0 0-4 0M12 9l8.200 6.200c1.100.900.600 2.300-.800 2.300H4.600c-1.400 0-1.900-1.400-.800-2.300z"/>',
    shop: '<path d="M4.5 11.5v8h15v-8"/><path d="M5 4.5h14l2 5.2c0 2.7-4.5 2.7-4.5 0 0 2.7-4.5 2.7-4.5 0 0 2.7-4.5 2.7-4.5 0 0 2.7-4.5 2.7-4.5 0z"/><path d="M10 19.5v-4.8h4v4.8"/>',
    quests: '<path d="M10.5 6.5H20M10.5 12H20M10.5 17.5H20"/><path d="M4 6.5l1.5 1.5 2.7-3M4 12l1.5 1.5 2.7-3M4 17.5L5.5 19l2.7-3"/>',
    rank: '<path d="M7.5 4h9v5.5a4.5 4.5 0 01-9 0z"/><path d="M7.5 5.8H4.3c.1 3 1.3 4.5 3.6 4.7M16.5 5.8h3.2c-.1 3-1.3 4.5-3.6 4.7M12 14v3M8 20h8M9.3 20c.2-2 1.1-3 2.7-3s2.5 1 2.7 3"/>',
    settings: '<path d="M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20"/><circle cx="15" cy="7.5" r="2.4"/><circle cx="9" cy="16.5" r="2.4"/>',
    admin: '<path d="M12 3.5l7 2.5v5.5c0 4.3-2.8 7.2-7 9-4.2-1.8-7-4.7-7-9V6z"/><path d="M8.8 11.8l2.3 2.3 4.2-4.4"/>',
    map: '<path d="M9 5L3.8 7v12.3L9 17.3l6 2 5.2-2V5L15 7z"/><path d="M9 5v12.3M15 7v12.3"/>',
    menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    home: '<path d="M13.5 4.500H19v15h-5.500"/><path d="M4 12h10.500M8 7.800L3.800 12 8 16.200"/>',
    boat: '<path d="M3 13h18l-3 5.500H6.500z"/><path d="M8 13V9.500h5.500L16 13M10.500 9.500V5.500"/>',
    mouse: '<rect x="7" y="3.500" width="10" height="17" rx="5"/><path d="M12 3.500v6M7 9.500h10"/>',
    chat: '<path d="M4 6.5C4 5.7 4.7 5 5.5 5h13c.8 0 1.5.7 1.5 1.5v8c0 .8-.7 1.5-1.5 1.5H11l-4.5 3.5V16h-1c-.8 0-1.5-.7-1.5-1.5z"/><path d="M8 9h8M8 12h5"/>',
    emote: '<circle cx="12" cy="12" r="8"/><path d="M8.3 13.5c1.6 3.2 5.8 3.2 7.4 0M9 9.5v.4M15 9.5v.4"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5M12 14v2"/>',
    unlock: '<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 016.7-1.4M12 14v2"/>',
    market: '<path d="M4 17l5.5-5.5 3.5 3.5L20 8M15 8h5v5"/>',
    fish: '<path d="M20.5 12c-2.5-4-8.5-5.5-13-1.5L3.5 7.5v9l4-3c4.5 4 10.5 2.5 13-1.5z"/><path d="M16.5 11v.4"/>',
    up: '<path d="M6 14l6-6 6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    gift: '<rect x="4.5" y="9" width="15" height="4"/><path d="M6 13v6.5h12V13M12 9v10.5M12 9C9 9 7.5 7.5 8.3 6S12 6 12 9c0-3 2.9-4.5 3.7-3S15 9 12 9z"/>',
    star: '<path d="M12 3.5c.8 5 3.5 7.7 8.5 8.5-5 .8-7.7 3.5-8.5 8.5-.8-5-3.5-7.7-8.5-8.5 5-.8 7.7-3.5 8.5-8.5z"/>'
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.fish}</svg>`;

  // ---- 장비 그림 (64×64) ----
  const hexOf = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8a9399');
  const RODS = {
    bamboo: c => [.2, .36, .52, .68, .82].map(t => `<path d="M${15 + t * 40 - 2} ${49 - t * 40 - 2}l4 4" stroke="${mix(c, '#3a2408', .5)}" stroke-width="1.6"/>`).join(''),
    hunter: c => [.3, .55].map(t => `<path d="M${15 + t * 40} ${49 - t * 40}l5-5" stroke="#2b3318" stroke-width="4"/>`).join(''),
    crystal: () => RODS.gem('#e8fbff'), frost: () => RODS.gem('#ffffff'), solar: () => RODS.gem('#ffe07a'), moon: () => RODS.gem('#ffffff'), galaxy: () => RODS.gem('#ffb8f4'), phoenix: () => RODS.gem('#ffd24a'), abysslord: () => RODS.gem('#b48aff'), thunder: () => RODS.gem('#ffffff'), admin: () => RODS.gem('#ffd0de'),
    gem: c => star4(27, 21, 6, c) + star4(46, 32, 4.5, c) + star4(38, 8, 3.5, c),
    legend: c => [.18, .3, .42, .54, .66, .78].map(t => `<path d="M${15 + t * 40} ${49 - t * 40 - 3}l3 3-3 3-3-3z" fill="${mix(c, '#fff3c0', .6)}"/>`).join('')
  };
  const rodArt = (c, id) => `<path d="M57 7c4 10 3 24-2 34" stroke="#dfeeee" stroke-opacity=".5" stroke-width=".9"/><path d="M52 41c0 5 6 5 6 0" stroke="#dfeeee" stroke-opacity=".7" stroke-width="1.3"/>
    <path d="M18 46L57 7" stroke="${mix(c, '#05090a', .45)}" stroke-width="4.2"/><path d="M17.5 45.5L56.5 6.5" stroke="${c}" stroke-width="2.6"/><path d="M20 42L55 7" stroke="#fff" stroke-opacity=".35" stroke-width=".9"/>
    ${(RODS[id] || (() => ''))(c)}
    ${[[30, 34], [40, 24], [49, 15]].map(([x, y]) => `<circle cx="${x + 2.5}" cy="${y + 2.5}" r="2.2" stroke="#cfdcdc" stroke-width="1.2"/>`).join('')}
    <path d="M7 57l13-13" stroke="#3b2717" stroke-width="8"/><path d="M7 57l13-13" stroke="#c89a63" stroke-width="5.6"/><path d="M8 54l10-10" stroke="#e9c795" stroke-width="1.4"/>
    <path d="M19 45l4-4" stroke="${mix(c, '#ffffff', .35)}" stroke-width="6"/>`;
  const reelArt = (c, id) => {
    const dark = mix(c, '#05090a', .5), light = mix(c, '#ffffff', .45);
    if (['marine', 'golden', 'anchor', 'titan', 'dragon', 'eternal'].includes(id)) return `<path d="M14 12h36v5H14z" fill="${dark}"/><path d="M29 16h6v8h-6z" fill="${dark}"/>
      <rect x="9" y="22" width="46" height="27" rx="13" fill="${dark}"/><rect x="11" y="23" width="42" height="24" rx="12" fill="${c}"/>
      <rect x="21" y="25.5" width="22" height="19" rx="3" fill="${mix(c, '#05090a', .65)}"/>${[29, 32.5, 36, 39.5].map(y => `<path d="M21 ${y}h22" stroke="#e8f1ee" stroke-opacity=".55" stroke-width="1.3"/>`).join('')}
      <path d="M15 28c2-2.5 5-3 7-3" stroke="${light}" stroke-width="1.8"/>${id === 'golden' ? '<rect x="25" y="17.5" width="14" height="6.5" rx="1.5" fill="#10282c"/><path d="M27.5 21h5M34.5 21h2.5" stroke="#7ff0d4" stroke-width="1.4"/>' : ''}
      <circle cx="50" cy="35" r="5" fill="${light}"/><path d="M50 35l7 11" stroke="${dark}" stroke-width="3.6"/><circle cx="57" cy="47" r="4" fill="#26343a"/><circle cx="56" cy="46" r="1.4" fill="#9fb4b8"/>`;
    return `<path d="M12 10h30v4.5H12z" fill="${dark}"/><path d="M25 13l4 15h6l-3-15z" fill="${mix(c, '#05090a', .3)}"/>
      <ellipse cx="29" cy="37" rx="13" ry="13.5" fill="${dark}"/><ellipse cx="28" cy="36" rx="11.5" ry="12" fill="${c}"/><path d="M20 30c2.5-4 7-5.5 11-4.5" stroke="${light}" stroke-width="2"/>
      <path d="M38 25h7c2 0 3 1.5 3 3v16c0 1.5-1 3-3 3h-7z" fill="${mix(c, '#05090a', .62)}"/><path d="M40 27.5h7M40 31h8M40 34.5h8M40 38h8M40 41.5h7" stroke="#e8f1ee" stroke-opacity=".6" stroke-width="1.3"/>
      <rect x="47.5" y="23" width="5" height="26" rx="2.5" fill="${light}"/><path d="M37 23c8-6 17-3 18 5" stroke="#dbe6e6" stroke-width="1.8"/>
      <circle cx="28" cy="37" r="4" fill="${light}"/><path d="M28 37L15 50" stroke="${dark}" stroke-width="3.6"/><circle cx="13.5" cy="52" r="4.3" fill="#26343a"/><circle cx="12.5" cy="51" r="1.4" fill="#9fb4b8"/>`;
  };
  const HOOK = '<path d="M41 9v27c0 13-18 13-18 1" stroke="#dbe6e6" stroke-width="2.6"/><path d="M23 37l-3.5 5.5M23 37l5 4" stroke="#dbe6e6" stroke-width="2.2"/><circle cx="41" cy="7.5" r="2.8" stroke="#dbe6e6" stroke-width="2"/>';
  const BAITS = {
    worm: HOOK + '<path d="M41 20c-8 2-7 8-1 10s6 9-3 10-9 8-3 12" stroke="#7d3f35" stroke-width="7"/><path d="M41 20c-8 2-7 8-1 10s6 9-3 10-9 8-3 12" stroke="#d98a78" stroke-width="4.6"/>',
    paste: '<ellipse cx="32" cy="53" rx="19" ry="3.5" fill="#000" fill-opacity=".25"/><circle cx="32" cy="35" r="17" fill="#8a6536"/><circle cx="31" cy="34" r="15.5" fill="#c79c5e"/><path d="M22 27c3-5 9-7 14-5" stroke="#f0d3a0" stroke-width="3"/>' + [[25, 38], [36, 30], [39, 41], [30, 45], [29, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#8a6536"/>`).join(''),
    lure: '<path d="M12 33c8-13 26-14 38-3l7-5-1 14-7-4c-12 10-29 9-37-2z" fill="#1d5a78"/><path d="M12 33c8-13 26-14 38-3-10 1-25 3-38 3z" fill="#5cc3e0"/><path d="M16 36c8 6 21 8 32 0-10 1-21 1-32 0z" fill="#f2f6ee"/><circle cx="21" cy="30" r="3" fill="#fff"/><circle cx="21" cy="30" r="1.5" fill="#101617"/><path d="M12 33l-4-2M30 43v4M30 47c0 8-9 7-9 1M30 47c0 8 9 7 9 1" stroke="#dbe6e6" stroke-width="2"/>',
    shrimp: '<path d="M46 14C30 10 15 20 15 34c0 11 9 18 20 17" stroke="#a34a32" stroke-width="13"/><path d="M46 14C30 10 15 20 15 34c0 11 9 18 20 17" stroke="#f0977a" stroke-width="10"/><path d="M34 10l2 9M24 14l5 8M16.5 23l8 5M13 34l9 1M17 45l7-5M27 52l3-8" stroke="#b9573c" stroke-width="1.6"/><path d="M34 51l12-5M34 51l12 4" stroke="#f7c0a8" stroke-width="4"/><circle cx="46" cy="13" r="1.8" fill="#1b1210"/><path d="M49 13c5 1 8 5 8 10M49 11c5-1 9 0 11 3" stroke="#f0977a" stroke-width="1.4"/>',
    gold: '<path d="M32 5v9" stroke="#dbe6e6" stroke-width="2"/><path d="M32 13c13 9 14 25 0 40-14-15-13-31 0-40z" fill="#a8751f"/><path d="M32 13c10 9 11 25 0 40-11-15-10-31 0-40z" fill="#f3c14e"/><path d="M29 20c-5 8-5 15-1 22" stroke="#fff0b8" stroke-width="3"/><path d="M32 53v3c0 6-7 6-7 1" stroke="#dbe6e6" stroke-width="2"/><path d="M50 12c.4 3 2 4.6 5 5-3 .4-4.6 2-5 5-.4-3-2-4.6-5-5 3-.4 4.6-2 5-5z" fill="#fff3c4"/>'
  };
  const star4 = (x, y, r, c = '#fff8dc') => `<path d="M${x} ${y - r}q${r * .18} ${r * .82} ${r} ${r}q-${r * .82} ${r * .18}-${r} ${r}q-${r * .18}-${r * .82}-${r}-${r}q${r * .82}-${r * .18} ${r}-${r}z" fill="${c}"/>`;
  Object.assign(BAITS, {
    corn: '<path d="M20 50c-6-14 4-36 13-40 9 4 17 26 11 40z" fill="#c98f1e"/>' + [0, 1, 2, 3, 4, 5].flatMap(r => [-1, 0, 1].map(c => `<circle cx="${32 + c * (5 + r * .5)}" cy="${18 + r * 6}" r="3.3" fill="${(r + c) % 2 ? '#ffd64a' : '#f5bf34'}"/>`)).join('') + '<path d="M18 56c-4-12-2-20 0-26 6 6 10 16 13 27zM46 56c4-12 2-20 0-26-6 6-10 16-13 27z" fill="#5f8f3a"/><path d="M20 36c3 6 6 12 8 19M44 36c-3 6-6 12-8 19" stroke="#8fbf5a" stroke-width="1.4"/>',
    squid: '<path d="M32 5c9 8 12 18 10 28H22C20 23 23 13 32 5z" fill="#e8b4c0"/><path d="M32 5c-7 8-9 17-8 27" stroke="#fff" stroke-opacity=".7" stroke-width="2"/><path d="M22 14l-9 9 10-1M42 14l9 9-10-1" fill="#d894a6"/><path d="M24 33c-1 9-5 12-8 17M29 34c0 10-2 15-4 21M35 34c0 10 2 15 4 21M40 33c1 9 5 12 8 17" stroke="#d894a6" stroke-width="3.6"/><circle cx="27" cy="29" r="2.2" fill="#1b1210"/><circle cx="37" cy="29" r="2.2" fill="#1b1210"/>',
    glow: '<circle cx="32" cy="34" r="24" fill="#7dffb0" fill-opacity=".1"/><circle cx="32" cy="34" r="17" fill="#7dffb0" fill-opacity=".18"/>' + HOOK + '<path d="M41 18c-9 3-6 10-3 13s2 10-6 11-10 5-9 9" stroke="#1f8f5a" stroke-width="8"/><path d="M41 18c-9 3-6 10-3 13s2 10-6 11-10 5-9 9" stroke="#8dffbe" stroke-width="4.6"/>',
    crab: '<path d="M14 40l-7 5M15 46l-6 7M50 40l7 5M49 46l6 7M20 50l-3 7M44 50l3 7" stroke="#7d5a34" stroke-width="3"/><path d="M18 32C10 30 7 22 10 14c4 1 5 4 5 7 2-2 5-3 7-2 0 6-1 9-4 13zM46 32c8-2 11-10 8-18-4 1-5 4-5 7-2-2-5-3-7-2 0 6 1 9 4 13z" fill="#a8764a"/><ellipse cx="32" cy="41" rx="18" ry="12.500" fill="#6b4c2c"/><ellipse cx="32" cy="39.500" rx="17" ry="11" fill="#a07444"/><path d="M22 36c5-4 14-5 20 0M27 44c3 2 7 2 10 0" stroke="#5d4125" stroke-width="1.6"/><path d="M27 30v-5M37 30v-5" stroke="#6b4c2c" stroke-width="2"/><circle cx="27" cy="24" r="2.300" fill="#1b1210"/><circle cx="37" cy="24" r="2.300" fill="#1b1210"/>',
    fairy: '<path d="M25 10h14v7l3 5v28c0 4-3 6-6 6h-8c-3 0-6-2-6-6V22l3-5z" fill="#dfeeff" fill-opacity=".22" stroke="#dbe6f6" stroke-width="2"/><path d="M24 7h16v6H24z" fill="#a8743c"/><path d="M23.500 34c5-3 12 3 17 0v16c0 3-2 4.500-4.500 4.500h-8c-3 0-4.500-2-4.500-4.500z" fill="#c78af0"/><path d="M23.500 34c5-3 12 3 17 0" stroke="#f0d0ff" stroke-width="2"/>' + star4(31, 44, 5) + star4(37, 28, 3.4, '#ffd0f4') + star4(50, 18, 5, '#ffd0f4') + star4(12, 30, 4),
    cosmic: '<path d="M44 8L18 44c-3 5 1 9 5 6l27-34c3-5-2-11-6-8z" fill="#5d7486"/><path d="M44 8L18 44c-2 3-1 6 1 7 2-9 14-24 28-42-1-1-2-2-3-1z" fill="#e6eef2"/><path d="M40 16L24 39M45 17L28 41" stroke="#ff6a8a" stroke-width="2.6"/><circle cx="43.5" cy="14" r="2.6" fill="#fff"/><circle cx="43.5" cy="14" r="1.3" fill="#101617"/><path d="M47 9l4-4M19 49l-4 4" stroke="#c9d6dd" stroke-width="2"/><path d="M15 53c-5 3-4 8 0 8 3 0 5-3 3-6M51 5c5 3 7 10 4 14l-3-2" stroke="#c9d6dd" stroke-width="2"/>'
  });
  const floatArt = (c, id) => `<path d="M32 4v14M32 50v9" stroke="#e8f1ee" stroke-width="2.4"/><path d="M32 16c10 0 15 8 15 15 0 9-8 16-15 21-7-5-15-12-15-21 0-7 5-15 15-15z" fill="#e9efe9"/>
    <path d="M17 32c-.5-8 5-16 15-16s15.5 8 15 16z" fill="${c}"/><path d="M17 32h30" stroke="${mix(c, '#05090a', .5)}" stroke-width="2"/><path d="M23 26c1-4 4-6.5 7-7" stroke="#fff" stroke-opacity=".7" stroke-width="2.4"/>
    ${['aurora', 'pearl', 'comet', 'galaxy', 'ruby', 'emerald', 'moon', 'sun', 'abyss'].includes(id) ? '<path d="M50 9c.5 4 2.5 6 6.5 6.5-4 .5-6 2.5-6.5 6.5-.5-4-2.5-6-6.5-6.5 4-.5 6-2.5 6.5-6.5zM13 41c.3 2.5 1.5 3.7 4 4-2.5.3-3.7 1.5-4 4-.3-2.5-1.5-3.7-4-4 2.5-.3 3.7-1.5 4-4z" fill="#fffbe6"/>' : ''}`;
  const ITEMS = {
    rod: x => rodArt(hexOf(x.color), x.id), reel: x => reelArt(hexOf(x.color), x.id), bait: x => BAITS[x.id] || HOOK,
    float: x => floatArt(hexOf(x.color), x.id)
  };
  const item = (kind, x) => `<svg class="item-art" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ITEMS[kind](x)}</svg>`;

  // ---- 장소 그림 (72×48) ----
  const SCENES = {
    lake: ['#8fc7dc', '<path d="M0 27l14-13 9 7 13-14 15 13 8-6 13 12v22H0z" fill="#6f9298"/><path d="M36 7l6 6-4 2-3-2-4 3z" fill="#eef5f2"/><path d="M0 28h72v20H0z" fill="#2f7c8c"/><path d="M4 30l4-13 4 13zM12 30l3-10 3 10zM58 30l4-14 5 14z" fill="#1f4c40"/><path d="M8 36h22M38 41h26M24 45h14" stroke="#bfe6e4" stroke-width="1.4"/>'],
    river: ['#f0c98a', '<path d="M0 22l20-12 22 10 30-9v37H0z" fill="#b3743c"/><circle cx="12" cy="20" r="9" fill="#d8622c"/><circle cx="60" cy="18" r="11" fill="#e88a34"/><circle cx="48" cy="22" r="6" fill="#c9502a"/><path d="M34 24c-14 6 14 9-4 15-9 3-14 6-16 9h38c0-6-8-9 0-14 7-5-3-9-18-10z" fill="#3f8f9c"/><path d="M34 29c5 2 8 4 4 7M28 42c5-3 10-3 14-1" stroke="#d8f0ee" stroke-width="1.4"/>'],
    reservoir: ['#e9a48a', '<circle cx="46" cy="20" r="8" fill="#ffe3b0"/><path d="M0 24c20-6 50-6 72 0v24H0z" fill="#8a5f73"/><path d="M0 28h72v20H0z" fill="#5a5f86"/><path d="M36 33h20M40 38h12M43 43h6" stroke="#ffd9a8" stroke-width="1.6"/><path d="M8 48c1-14 0-22-2-30M14 48c0-12 2-20 5-27M22 48c0-10-1-14-3-19" stroke="#4a3a2a" stroke-width="1.6"/><path d="M6 18v-7M19 21l2-7M19 29l-2-6" stroke="#7a4d2a" stroke-width="3.4"/>'],
    sea: ['#7fbfe8', '<path d="M0 27h72v21H0z" fill="#1f5f96"/><path d="M46 30l3-22h7l3 22z" fill="#f3f0e6"/><path d="M47.6 18h10l.8 6H46.8z" fill="#d9545a"/><path d="M47.5 4h10v5h-10z" fill="#33434c"/><path d="M57 6l15-4v9z" fill="#fff0b0" fill-opacity=".75"/><path d="M36 34c4-6 28-6 36-1v5H34z" fill="#4c5a5f"/><path d="M0 35c5-4 9 3 15 0s9 3 15 0M0 43c6-4 10 3 17 0s11 3 18 0 12 3 18 0 12 2 19 0" stroke="#d8eefb" stroke-width="1.6"/>'],
    glacier: ['#24406e', '<path d="M0 10c18-12 34 8 72-6v9C40 26 22 4 0 20z" fill="#6ff0c8" fill-opacity=".5"/><path d="M8 18c18-10 30 6 60-6v5C40 28 24 10 8 24z" fill="#a78bf0" fill-opacity=".45"/><path d="M0 32l16-18 10 11 14-19 14 18 7-7 11 13v18H0z" fill="#9fc0dc"/><path d="M40 6l8 10-5 2-3-3-6 4-1-3zM16 14l6 7-5 1-3 3-4-4z" fill="#f7fbff"/><path d="M0 33h72v15H0z" fill="#4f8fb8"/><path d="M6 38l10-2 8 4-9 3zM40 41l14-3 9 4-12 4z" fill="#eaf6fc"/>'],
    reef: ['#7fd4ea', '<circle cx="58" cy="10" r="5" fill="#fff6c8"/><path d="M0 24h72v24H0z" fill="#1fb0b4"/><path d="M0 36c14-6 30-4 44 0s20 4 28 1v11H0z" fill="#62dcc8"/><path d="M4 26c4-9 26-10 32 0z" fill="#f4e6b8"/><path d="M18 21c1-7 0-10-3-15" stroke="#8a5f34" stroke-width="2.2"/><path d="M15 6c-5-3-9-1-11 3 4-1 7-1 11-3zM15 6c-1-4-5-6-9-5 3 2 6 3 9 5zM15 6c5-4 10-2 12 2-5-1-8 0-12-2zM15 6c2-4 6-5 10-4-4 1-7 3-10 4z" fill="#2f8f4c"/><path d="M46 44c-1-6 2-8 1-12M50 44c1-5-1-6 3-10M56 45c-2-4 0-6-1-9M60 45c1-4 3-4 3-8" stroke="#ff7a6a" stroke-width="2.4"/><path d="M30 42l6-3 1 6z" fill="#ffc62e"/>'],
    volcano: ['#5a2a34', '<path d="M0 18c16-8 30-2 40-10s22-6 32-4v20H0z" fill="#3c2028"/><path d="M8 34l20-24h12l22 24z" fill="#241a1e"/><path d="M28 10h12l-3 3-3-1-3 2z" fill="#ff9a3c"/><path d="M34 11c-2 6 3 8 0 13s2 6 0 10" stroke="#ff5a1c" stroke-width="2.6"/><path d="M34 11c-2 6 3 8 0 13" stroke="#ffd25c" stroke-width="1"/><path d="M30 8c-4-4 2-7 7-6 8 1 12-2 18 1-6 1-8 5-14 4-4 0-7 0-11 1z" fill="#6a5058"/><path d="M0 33h72v15H0z" fill="#1c3a40"/><path d="M24 36h20M20 40h28M28 44h14" stroke="#ff7a2c" stroke-width="1.6"/><path d="M0 48l6-9 7 4 5 5zM54 48l6-7 5 2 7-4v9z" fill="#0f0d10"/>'],
    blossom: ['#bfe0ee', '<path d="M0 26l18-8 16 6 18-9 20 9v24H0z" fill="#8fb4a8"/><path d="M0 28h72v20H0z" fill="#5fb0b4"/><path d="M26 32c6-9 20-9 26 0" stroke="#c8382c" stroke-width="3"/><path d="M29 31v4M39 26v8M49 31v4" stroke="#c8382c" stroke-width="1.6"/><path d="M8 32c1-9 3-13 9-18M62 34c0-8-2-11-6-16" stroke="#5a3a34" stroke-width="3"/><circle cx="8" cy="10" r="9" fill="#f08cb0"/><circle cx="19" cy="8" r="8" fill="#ffb4cc"/><circle cx="14" cy="16" r="7" fill="#f8a0be"/><circle cx="64" cy="13" r="10" fill="#ffb4cc"/><circle cx="54" cy="17" r="7" fill="#f08cb0"/><path d="M22 40h3M34 43h3M46 39h3M12 44h3M57 43h3" stroke="#ffd8e4" stroke-width="2"/>'],
    swamp: ['#25382c', '<circle cx="52" cy="10" r="5" fill="#dfe8b0"/><path d="M0 30h72v18H0z" fill="#3a4c26"/><path d="M12 34V4M12 34l-7 7M12 34l7 7M12 26l-8 13M12 26l9 13" stroke="#151d14" stroke-width="4"/><path d="M58 32V8M58 32l-6 6M58 32l6 6" stroke="#1a2418" stroke-width="3"/><path d="M0 0h72v7c-6 6-10 1-14 5-5 4-9-3-15 0-6 4-10-3-16 1-7 5-10 0-15 3-5 2-8-2-12-1z" fill="#18241a"/><path d="M22 10v9M30 9v6M44 10v8M50 9v5" stroke="#3f5a34" stroke-width="1.6"/><path d="M28 40h12M44 44h14M18 45h7" stroke="#6f8a3c" stroke-width="2.6"/><g fill="#e6ff7a"><circle cx="28" cy="24" r="1.6"/><circle cx="37" cy="18" r="1.3"/><circle cx="46" cy="27" r="1.6"/><circle cx="33" cy="31" r="1.2"/><circle cx="66" cy="22" r="1.4"/></g>'],
    oasis: ['#8fd0f0', '<circle cx="58" cy="9" r="6" fill="#fff3c0"/><path d="M0 26c14-10 26-8 38-2s22-8 34-6v30H0z" fill="#e8b96c"/><path d="M0 26c14-10 26-8 38-2-14 0-24 4-38 12z" fill="#f6d492"/><path d="M10 40c8-9 44-10 54 0-6 9-46 10-54 0z" fill="#22a8a4"/><path d="M22 40h16M34 44h14" stroke="#a8f0e0" stroke-width="1.6"/><path d="M14 38c1-8-1-14-4-19M58 37c-1-6 0-10 3-14" stroke="#8a5a30" stroke-width="2.4"/><path d="M10 19c-5-4-8-2-10 1M10 19c4-5 8-4 11-1M10 19c-2-5-6-7-9-6M10 19c1-5 5-7 9-7M61 23c-4-3-7-2-9 1M61 23c4-4 7-3 9 0M61 23c0-4 3-6 7-6" stroke="#2f8a4c" stroke-width="2.6"/>'],
    temple: ['#a8d8dc', '<path d="M0 22l16-8 18 7 20-9 18 8v28H0z" fill="#7fa8a4"/><path d="M0 32h72v16H0z" fill="#1f8a90"/><path d="M18 10l18-7 18 7v4H18z" fill="#f2ecdc"/><path d="M21 14h5v20h-5zM31 14h5v20h-5zM41 14h5v20h-5zM49 14h4v20h-4z" fill="#e4dcc8"/><path d="M4 22h6v13H4z" fill="#d8d0ba"/><path d="M3 20h8v3H3z" fill="#f2ecdc"/><path d="M62 26h6v9h-6z" fill="#cfc6ae"/><path d="M16 38h40M26 43h26" stroke="#9ae8dc" stroke-width="1.6"/><path d="M8 23c3 4-1 7 2 11M46 14c-3 4 1 6-1 10" stroke="#4c9a54" stroke-width="1.8"/>'],
    wreck: ['#3a4a5c', '<path d="M0 8c16-8 30 4 44-2s20-4 28-1v14c-20-6-40 6-72 0z" fill="#26323f"/><path d="M52 6l-4 8h5l-5 9" stroke="#fff0a8" stroke-width="1.8"/><path d="M0 32c10-5 18 3 28 0s18-4 26 0 12 2 18-1v17H0z" fill="#14384c"/><path d="M10 36l6-13 30 5 6 8c-12 5-30 5-42 0z" fill="#5a3a24"/><path d="M12 32l36 3" stroke="#8a5c38" stroke-width="1.8"/><path d="M26 25L33 3M38 27l6-17" stroke="#6b4a30" stroke-width="2.4"/><path d="M32 6c7 2 10 7 9 13l-6-2-2 3-5-2z" fill="#d8ccb0"/><path d="M4 40c6-3 12 2 18 0M44 43c6-3 12 2 18 0" stroke="#6fa0b0" stroke-width="1.6"/>'],
    cloud: ['#7cb8f0', '<path d="M8 20C18 2 48-2 64 14" stroke="#ff9ab0" stroke-width="2.4"/><path d="M11 22C20 6 46 3 61 17" stroke="#ffe08a" stroke-width="2.4"/><path d="M14 24C22 10 44 8 58 20" stroke="#8af0c0" stroke-width="2.4"/><path d="M50 22h16l-4 6-3 1-2 5-4-6z" fill="#8a7a64"/><path d="M48 22c2-6 18-6 20 0z" fill="#5fae5c"/><path d="M12 34c4-5 38-5 44 0-6 5-38 5-44 0z" fill="#4cc0e0"/><path d="M22 34h14M34 37h10" stroke="#e0faff" stroke-width="1.6"/><path d="M0 40c2-7 11-7 13-2 3-6 12-5 13 0 4-5 12-4 13 1 4-6 13-5 14 1 4-5 14-5 19 0v8H0z" fill="#fff"/><path d="M0 45c6-3 12 0 18-1s14 2 22 0 18 2 32 0v4H0z" fill="#d4e4f8"/>'],
    cave: ['#141a34', '<path d="M30 0h14l12 34H18z" fill="#6fb8e8" fill-opacity=".35"/><path d="M0 0h30l-4 8-4-3-4 11-5-9-4 5-3-6-6 9zM44 0h28v16l-5-7-4 10-5-11-5 6-4-9z" fill="#0a0d1e"/><path d="M0 32h72v16H0z" fill="#1c6a80"/><path d="M24 38h24M30 43h16" stroke="#7fe8f0" stroke-width="1.8"/><path d="M4 36l4-16 5 16zM11 36l5-10 3 10z" fill="#8a6cf0"/><path d="M8 20l1 16h4z" fill="#c8b4ff"/><path d="M56 36l4-20 6 20zM51 36l3-9 4 9z" fill="#3cb4f0"/><path d="M60 16l1 20h5z" fill="#b4ecff"/>']
  };
  const scene = id => { const [sky, art] = SCENES[id] || SCENES.lake; return `<svg class="scene" viewBox="0 0 72 48" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M0 0h72v48H0z" fill="${sky}"/>${art}</svg>`; };

  // ---- 감정 그림 ----
  const FACE = '<circle cx="32" cy="32" r="25" fill="#f2b632"/><path d="M32 7a25 25 0 0 1 25 25c0 4-1 8-3 12C54 24 42 14 24 14c-4 0-8 1-11 3A25 25 0 0 1 32 7z" fill="#ffd972"/><path d="M8 38a25 25 0 0 0 48 0c-6 10-14 14-24 14S14 48 8 38z" fill="#d68f1c"/>';
  const HAND = '<path d="M17 36V20a3.600 3.600 0 0 1 7.200 0v-6a3.600 3.600 0 0 1 7.200 0v-1a3.600 3.600 0 0 1 7.200 0v5a3.600 3.600 0 0 1 7.200 0v14l3-4a4 4 0 0 1 6.600 4.500L46 48c-3 5-7 8-13 8-9 0-16-7-16-16z" fill="#f0c08c"/><path d="M24.200 20v12M31.400 14v17M38.600 18v13" stroke="#c98d58" stroke-width="2"/><path d="M17 40c0 9 7 16 16 16 6 0 10-3 13-8l3-5c-5 5-9 7-15 7-8 0-14-3-17-10z" fill="#d99a63"/>';
  const EMOTES = {
    hi: '<g transform="rotate(-14 32 40)">' + HAND + '</g><path d="M6 24c0-5 2-9 5-12M2 30M58 12c2 3 3 6 3 10" stroke="#8fd0dc" stroke-width="3"/>',
    laugh: FACE + '<path d="M16 29c2-5 8-5 10 0M38 29c2-5 8-5 10 0" stroke="#4a2c10" stroke-width="3.4"/><path d="M16 36h32c0 11-7 16-16 16s-16-5-16-16z" fill="#5a1f1a"/><path d="M18 36h28v4H18z" fill="#fff8ec"/><path d="M23 48c4-5 14-5 18 0-5 4-13 4-18 0z" fill="#e2645c"/><path d="M12 32c-5 5-6 9-3 11s6-3 3-11zM52 32c5 5 6 9 3 11s-6-3-3-11z" fill="#6cc4ea"/>',
    party: '<path d="M8 57L22 23l19 19z" fill="#d9545a"/><path d="M13 45l10 7M18 33l16 13" stroke="#ffd76a" stroke-width="4"/><ellipse cx="31.500" cy="32.500" rx="13.500" ry="5.500" transform="rotate(45 31.500 32.500)" fill="#8d2c38"/><path d="M34 29c-2-8 4-10 2-19M38 32c6-6 10 0 18-6M35 30c5-5 8-8 14-15" stroke="#4aa8c8" stroke-width="3"/><path d="M50 36l5 2-2 5-5-2zM22 8l5 1-1 5-5-1zM54 8l4 4-4 4-4-4z" fill="#ffd76a"/><circle cx="44" cy="8" r="2.800" fill="#e88ab0"/><circle cx="58" cy="50" r="2.800" fill="#7fc77a"/><circle cx="14" cy="17" r="2.600" fill="#4aa8c8"/>',
    cry: FACE + '<path d="M14 24l11 3M50 24l-11 3" stroke="#4a2c10" stroke-width="3.200"/><path d="M15 31c3 3 7 3 10 0M39 31c3 3 7 3 10 0" stroke="#4a2c10" stroke-width="3.200"/><path d="M17 34h7v20c-3-1-5-2-7-4zM40 34h7v16c-2 2-4 3-7 4z" fill="#6cc4ea"/><path d="M19 36v14M42 36v15" stroke="#c8ecfa" stroke-width="1.800"/><ellipse cx="32" cy="45" rx="7" ry="8" fill="#5a1f1a"/><path d="M27 49c3-3 7-3 10 0-2 5-8 5-10 0z" fill="#e2645c"/>',
    good: '<path d="M8 30h12v26H8z" fill="#3c7f94"/><path d="M8 30h4v26H8z" fill="#6bb0c2"/><path d="M20 32c6-3 9-10 10-19 0-6 9-6 10 1 1 5 0 9-2 13h14c6 0 7 6 3 8 4 2 4 7 0 8 3 2 2 7-2 8 2 3 0 6-4 6H32c-5 0-8-1-12-3z" fill="#f0c08c"/><path d="M20 50c4 2 7 3 12 3h17c4 0 6-1 5-4 2 5 0 8-5 8H32c-5 0-8-1-12-3z" fill="#d99a63"/><path d="M42 35h12M43 43h11M43 50h9" stroke="#c98d58" stroke-width="2"/>'
  };
  const wrap = (art, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"${extra}>${art}</svg>`;
  const emoteArt = id => wrap(EMOTES[id] || EMOTES.hi, ' class="emote-art" aria-hidden="true"');
  const emoteUrl = id => 'data:image/svg+xml,' + encodeURIComponent(wrap(EMOTES[id] || EMOTES.hi, ' width="160" height="160"'));

  root.FishArt = { draw, icon, item, scene, emoteArt, emoteUrl };
})(this);
