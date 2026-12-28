// 그림: 물고기·고물(2D 캔버스)과 장비·장소·단추 아이콘(SVG). 전부 코드로 그린다.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  // 옆모습. top·bot 은 [코(0)에서 꼬리자루(1)까지, 등·배 높이(H 배수)].
  // back/anal 은 등·뒷지느러미 [시작, 끝, 높이(H 배수), 뒤로 눕는 정도, 모양], tail 은 [모양, 길이, 반폭, 파인 정도]
  const SHAPES = {
    slim: {
      L: 232, H: 64, eye: 7,
      top: [[0, .02], [.05, .2], [.16, .39], [.36, .5], [.6, .41], [.84, .2], [1, .14]],
      bot: [[0, .05], [.06, .22], [.18, .38], [.4, .5], [.64, .37], [.85, .18], [1, .14]],
      back: [[.4, .57, .5, .55, 'sail']], anal: [[.64, .77, .34, .6, 'sail']], tail: ['fork', 46, 33, .62]
    },
    oval: {
      L: 214, H: 96, eye: 8,
      top: [[0, 0], [.05, .18], [.15, .37], [.3, .52], [.43, .54], [.66, .38], [.86, .18], [1, .14]],
      bot: [[0, .08], [.07, .25], [.2, .41], [.42, .49], [.66, .36], [.86, .17], [1, .14]],
      back: [[.34, .68, .36, .45, 'long']], anal: [[.7, .82, .3, .5, 'sail']], tail: ['fork', 46, 42, .42]
    },
    deep: {
      L: 200, H: 114, eye: 9,
      top: [[0, -.02], [.05, .16], [.14, .36], [.28, .52], [.42, .55], [.66, .4], [.87, .15], [1, .1]],
      bot: [[0, .1], [.07, .25], [.22, .41], [.42, .47], [.68, .37], [.87, .15], [1, .1]],
      back: [[.26, .8, .24, .5, 'spine']], anal: [[.66, .84, .22, .5, 'spine']], tail: ['fork', 42, 40, .24]
    },
    long: {
      L: 296, H: 42, eye: 5.5, wave: 9,
      top: [[0, .1], [.04, .32], [.13, .46], [.35, .5], [.65, .42], [.88, .26], [1, .04]],
      bot: [[0, .1], [.04, .3], [.13, .45], [.35, .5], [.65, .4], [.88, .24], [1, .04]],
      back: [[.3, 1, .3, .3, 'ribbon']], anal: [[.45, 1, .26, .3, 'ribbon']], tail: ['none', 0, 0, 0]
    },
    flat: {
      L: 210, H: 122, eye: 8,
      top: [[0, .02], [.05, .15], [.18, .37], [.42, .5], [.68, .38], [.9, .12], [1, .1]],
      bot: [[0, .06], [.06, .2], [.2, .4], [.44, .5], [.68, .37], [.9, .12], [1, .1]],
      back: [[.07, .94, .2, .25, 'ribbon']], anal: [[.2, .94, .2, .25, 'ribbon']], tail: ['round', 40, 28, 0]
    },
    tuna: {
      L: 236, H: 94, eye: 8,
      top: [[0, .02], [.06, .2], [.18, .39], [.36, .5], [.58, .42], [.8, .18], [.94, .05], [1, .06]],
      bot: [[0, .06], [.07, .23], [.2, .41], [.38, .5], [.6, .4], [.8, .17], [.94, .05], [1, .06]],
      back: [[.27, .47, .3, .4, 'sail'], [.54, .63, .42, 1.1, 'sickle']], anal: [[.6, .69, .42, 1.1, 'sickle']], tail: ['moon', 44, 52, .86], finlets: true
    },
    sword: {
      L: 218, H: 80, eye: 8, bill: 74,
      top: [[0, .06], [.06, .22], [.16, .42], [.32, .5], [.58, .38], [.82, .16], [.95, .06], [1, .07]],
      bot: [[0, .06], [.07, .24], [.2, .42], [.36, .47], [.6, .36], [.82, .15], [.95, .06], [1, .07]],
      back: [[.16, .5, .82, .55, 'sail']], anal: [[.62, .72, .38, 1, 'sickle']], tail: ['moon', 46, 58, .86]
    },
    catfish: {
      L: 250, H: 74, eye: 5, barbel: 3,
      top: [[0, .04], [.04, .18], [.12, .32], [.26, .46], [.42, .44], [.68, .3], [.9, .17], [1, .13]],
      bot: [[0, .14], [.05, .28], [.16, .43], [.34, .52], [.54, .38], [.76, .22], [.92, .14], [1, .13]],
      back: [[.31, .39, .5, .45, 'sail']], anal: [[.5, .9, .28, .35, 'ribbon']], tail: ['round', 36, 27, .08]
    },
    sturgeon: {
      L: 262, H: 56, eye: 4.5, barbel: 2, snout: 34,
      top: [[0, .02], [.05, .14], [.14, .32], [.28, .47], [.45, .5], [.7, .33], [.9, .16], [1, .12]],
      bot: [[0, .18], [.05, .25], [.16, .36], [.34, .46], [.55, .4], [.78, .23], [.93, .14], [1, .12]],
      back: [[.73, .84, .46, .7, 'sail']], anal: [[.78, .87, .34, .7, 'sail']], tail: ['shark', 58, 40, .6]
    },
    ribbon: {
      L: 326, H: 38, eye: 7, wave: 6,
      top: [[0, .02], [.03, .2], [.09, .42], [.2, .5], [.45, .42], [.75, .22], [1, .01]],
      bot: [[0, .1], [.04, .28], [.1, .42], [.2, .48], [.45, .38], [.75, .18], [1, .01]],
      back: [[.09, .93, .28, .2, 'ribbon']], anal: [], tail: ['none', 0, 0, 0]
    },
    // 아래는 물고기가 아닌 것. 몸의 틀만 여기 두고 그림은 BEAST 에서 그린다
    squid: { L: 340, H: 66, lift: 15, top: [[0, .02], [.2, .4], [.4, .44], [.6, .34], [1, .3]], bot: [[0, .02], [.2, .4], [.4, .44], [.6, .34], [1, .3]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    octopus: { L: 316, H: 122, lift: 10, top: [[0, .1], [.12, .46], [.3, .5], [.46, .28], [1, .4]], bot: [[0, .1], [.12, .28], [.3, .34], [.46, .3], [1, .4]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    jelly: { L: 312, H: 124, lift: 6, top: [[0, .1], [.14, .46], [.36, .5], [.6, .4], [1, .4]], bot: [[0, .1], [.14, .46], [.36, .5], [.6, .4], [1, .4]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    turtle: { L: 262, H: 122, lift: -15, top: [[0, .1], [.2, .14], [.36, .46], [.52, .5], [.8, .3], [1, .02]], bot: [[0, .02], [.2, .14], [.5, .28], [.8, .22], [1, .04]], back: [], anal: [], tail: ['none', 0, 0, 0] },
    ray: { L: 210, H: 132, lift: -44, top: [[0, .06], [.2, .24], [.5, .5], [.8, .22], [1, .04]], bot: [[0, .06], [.2, .24], [.5, .5], [.8, .22], [1, .04]], back: [], anal: [], tail: ['whip', 92, 0, 0] },
    whale: { L: 292, H: 104, top: [[0, .1], [.03, .3], [.1, .43], [.25, .5], [.45, .46], [.7, .26], [.9, .09], [1, .05]], bot: [[0, .28], [.05, .38], [.16, .48], [.34, .52], [.55, .4], [.78, .18], [.93, .07], [1, .05]], back: [], anal: [], tail: ['fluke', 58, 40, 0] },
    serpent: { L: 330, H: 42, wave: 25, snout: 44, top: [[0, .4], [.1, .46], [.3, .5], [.6, .42], [.85, .22], [1, .04]], bot: [[0, .4], [.1, .46], [.3, .5], [.6, .42], [.85, .22], [1, .04]], back: [], anal: [], tail: ['none', 18, 0, 0] }
  };

  const seeded = text => {
    let s = 7;
    for (const c of text) s = (s * 31 + c.codePointAt(0)) % 2147483647;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, k) => {
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };
  const fade = (hex, a) => `rgba(${rgb(hex).join()},${a})`;
  const vivid = hex => { const c = rgb(hex); return Math.max(...c) - Math.min(...c); };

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
    const sh = SHAPES[art.shape] || SHAPES.oval, rand = seeded(name), H = sh.H * (.94 + rand() * .13), L = sh.L;
    const spine = t => (sh.wave ? Math.sin(t * 5.2 + .4) * sh.wave * (.25 + t) : 0);
    const at = (t, k) => [L / 2 - t * L + (sh.lift || 0) * -1, spine(t) + (k < 0 ? k * curve(sh.top, t) : k * curve(sh.bot, t)) * H];
    return { sh, rand, H, L, at };
  }

  // 꼬리 끝에서 주둥이 끝까지의 x 범위
  function reach(name, art) {
    const { sh, L } = bodyOf(name, art), tusk = art.extra === 'tusk' ? 82 : 0;
    const off = -(sh.lift || 0);
    return [-L / 2 - sh.tail[1] + (sh.tail[1] ? 4 : 0) + off, L / 2 + (sh.bill || sh.snout || 0) + tusk + off];
  }

  function outline(g, b) {
    const N = 44;
    g.beginPath();
    for (let i = 0; i <= N; i++) g.lineTo(...b.at(i / N, -1));
    for (let i = N; i >= 0; i--) g.lineTo(...b.at(i / N, 1));
    g.closePath();
  }

  const EDGE = {
    sail: u => (u < .22 ? u / .22 : 1 - Math.pow((u - .22) / .78, 1.2) * .72),
    long: u => Math.min(1, u / .12) * (1 - .45 * u),
    sickle: u => (u < .3 ? u / .3 : Math.pow(1 - (u - .3) / .7, 2.2) + .06),
    ribbon: u => Math.min(1, u / .16, (1 - u) / .1 + .12),
    spine: u => (u < .52 ? (.72 + .28 * Math.abs(Math.sin(u * 24))) * Math.min(1, u / .08) : 1.12 - Math.pow((u - .52) / .48, 2) * .8)
  };

  function fin(g, b, side, [t0, t1, h, lean, edge], color) {
    const N = 30, tall = h * b.H, base = u => b.at(t0 + (t1 - t0) * u, side * .86);
    const tip = u => { const [x, y] = base(u), k = EDGE[edge](u) * tall; return [x - lean * k, y + side * k]; };
    g.beginPath();
    g.moveTo(...base(0));
    for (let i = 0; i <= N; i++) g.lineTo(...tip(i / N));
    g.lineTo(...base(1));
    g.closePath();
    const [, y] = base(.4), fill = g.createLinearGradient(0, y, 0, y + side * tall);
    fill.addColorStop(0, mix(color, '#0c1514', .3));
    fill.addColorStop(1, fade(mix(color, '#ffffff', .12), .82));
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = fade(mix(color, '#081010', .55), .55);
    g.lineWidth = 1;
    const rays = Math.max(6, Math.round((t1 - t0) * b.L / 7));
    g.beginPath();
    for (let i = 1; i < rays; i++) { g.moveTo(...base(i / rays)); g.lineTo(...tip(i / rays)); }
    g.stroke();
  }

  function tailFin(g, b, color) {
    const [kind, len, half, notch] = b.sh.tail;
    if (kind === 'none') return;
    const [x, y] = b.at(1, 0), p = curve(b.sh.top, 1) * b.H, up = kind === 'shark' ? 1.25 : 1, down = kind === 'shark' ? .55 : 1;
    const far = x - len + 4, low = kind === 'shark' ? x - len * .55 : far;
    g.beginPath();
    g.moveTo(x + 9, y - p);
    if (kind === 'round') {
      g.bezierCurveTo(x - len * .3, y - half * .9, far, y - half, far - 2, y);
      g.bezierCurveTo(far, y + half, x - len * .3, y + half * .9, x + 9, y + p);
    } else {
      const thin = kind === 'moon' ? .16 : .42;
      g.quadraticCurveTo(x - len * .3, y - half * up * thin, far, y - half * up);
      g.quadraticCurveTo(x - len * (1 - notch) * .9, y - half * .3, x - len * (1 - notch), y);
      g.quadraticCurveTo(x - len * (1 - notch) * .9, y + half * .3, low, y + half * down);
      g.quadraticCurveTo(x - len * .3, y + half * down * thin, x + 9, y + p);
    }
    g.closePath();
    const fill = g.createLinearGradient(x, 0, far, 0);
    fill.addColorStop(0, mix(color, '#0c1514', .32));
    fill.addColorStop(1, fade(mix(color, '#ffffff', .12), .9));
    g.fillStyle = fill;
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = fade(mix(color, '#081010', .55), .5);
    g.lineWidth = 1;
    g.beginPath();
    for (let i = -7; i <= 7; i++) { g.moveTo(x + 6, y + i * p / 8); g.lineTo(far - 4, y + i * half * up / 6.4); }
    g.stroke();
    g.restore();
  }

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

  function blob(g, x, y, r, rand) {
    g.beginPath();
    for (let i = 0; i <= 9; i++) {
      const a = i % 9 / 9 * TAU, k = r * (.65 + rand() * .6);
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k * 1.3, y + Math.sin(a) * k);
    }
    g.closePath();
    g.fill();
  }

  function pattern(g, b, art) {
    const { rand, L, H, at, sh } = b, dark = mix(art.back, '#080d0c', .62);
    if (art.mark === 'stripes') {
      g.fillStyle = fade(dark, .6);
      const wavy = art.shape === 'tuna' || art.shape === 'sword', n = wavy ? 20 : 8;
      for (let i = 0; i < n; i++) {
        const t = .2 + i / n * .72, w = wavy ? 2.6 : 5 + rand() * 3, [x, top] = at(t, -1), [, low] = at(t, wavy ? -.1 : .62);
        g.beginPath();
        g.moveTo(x - w, top);
        g.bezierCurveTo(x + (wavy ? 7 : 2), top + (low - top) * .4, x - (wavy ? 9 : 4), top + (low - top) * .7, x, low);
        g.bezierCurveTo(x + (wavy ? 1 : 5), top + (low - top) * .7, x + (wavy ? 14 : 9), top + (low - top) * .4, x + w, top);
        g.fill();
      }
    } else if (art.mark === 'spots') {
      for (let i = 0; i < 90; i++) {
        const t = .1 + rand() * .86, k = -1 + rand() * rand() * 1.5, [x, y] = at(t, k), r = H * (.012 + rand() * .018) + .6;
        g.fillStyle = fade(dark, .5 + rand() * .3);
        g.beginPath(); g.ellipse(x, y, r * 1.2, r, 0, 0, TAU); g.fill();
      }
    } else if (art.mark === 'blotch') {
      for (let i = 0; i < 30; i++) {
        const [x, y] = at(.08 + rand() * .88, -.95 + rand() * 1.45);
        g.fillStyle = fade(dark, .3 + rand() * .3);
        blob(g, x, y, H * (.03 + rand() * .07), rand);
      }
    } else if (art.mark === 'patch') {
      for (let i = 0; i < 8; i++) {
        const [x, y] = at(.12 + i / 8 * .8 + rand() * .05, -.9 + rand() * .8);
        g.fillStyle = i % 4 === 3 ? '#1d1b1b' : mix(art.back, art.fin, rand() * .5);
        blob(g, x, y, H * (.12 + rand() * .13), rand);
      }
    } else if (art.mark === 'band') {
      // 지느러미가 선명하면 그 색으로, 아니면 무지개송어 같은 분홍으로
      const tint = vivid(art.fin) > 70 ? mix(art.fin, '#ff9a78', .2) : '#e0707a';
      for (const [w, a] of [[.3, .22], [.18, .3], [.09, .35]]) {
        g.beginPath();
        for (let i = 0; i <= 24; i++) g.lineTo(...at(.16 + i / 24 * .84, -w - .04));
        for (let i = 24; i >= 0; i--) g.lineTo(...at(.16 + i / 24 * .84, w - .04));
        g.closePath();
        g.fillStyle = fade(tint, a);
        g.fill();
      }
    } else if (art.mark === 'plates') {
      for (const k of [-.92, -.05, .8]) for (let i = 0; i < 15; i++) {
        const t = .22 + i / 15 * .74, [x, y] = at(t, k), s = H * .07 * (1.25 - t * .55);
        g.beginPath();
        g.moveTo(x + s * 1.5, y); g.lineTo(x, y - s); g.lineTo(x - s * 1.7, y); g.lineTo(x, y + s * .7);
        g.closePath();
        g.fillStyle = fade(mix(art.belly, '#ffffff', .25), .85);
        g.fill();
        g.strokeStyle = fade(dark, .5); g.lineWidth = .7; g.stroke();
      }
    }
    if (!['flat', 'long', 'catfish', 'sturgeon', 'ribbon', 'squid', 'octopus', 'jelly', 'turtle', 'whale', 'serpent', 'ray'].includes(art.shape) || (art.shape === 'serpent' && art.mark === 'scales')) {
      // 비늘: 뚜렷한 어종은 크게, 나머지는 결만
      const big = art.mark === 'scales', step = big ? H * .092 : H * .062;
      g.lineWidth = big ? 1 : .7;
      for (let row = -6; row <= 6; row++) for (let x = L * .5 - L * .25 - (row & 1) * step * .5; x > -L * .47; x -= step) {
        const y = row * step * .82;
        g.strokeStyle = big ? fade(dark, .42) : fade(dark, .17);
        g.beginPath(); g.arc(x, y, step * .56, -1.15, 1.15); g.stroke();
        if (!big) continue;
        g.strokeStyle = 'rgba(255,255,240,.13)';
        g.beginPath(); g.arc(x - 1, y - .6, step * .5, -1, .4); g.stroke();
      }
    }
    // 옆줄
    if (sh !== SHAPES.flat && !BEAST[art.shape] && art.mark !== 'plates') {
      g.strokeStyle = fade(dark, .38);
      g.lineWidth = 1;
      g.setLineDash([3, 2.4]);
      g.beginPath();
      for (let i = 0; i <= 24; i++) g.lineTo(...at(.23 + i / 24 * .75, -.16 + .12 * Math.sin(i / 24 * 3)));
      g.stroke();
      g.setLineDash([]);
    }
  }

  function eye(g, x, y, r, red) {
    const ring = (c, k, dx = 0, dy = 0) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * r, y + dy * r, r * k, 0, TAU); g.fill(); };
    ring('rgba(6,12,12,.55)', 1.14);
    ring(red ? '#ffb0a4' : '#d9c388', 1);
    ring(red ? '#e0322c' : '#8f7434', .84);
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

  // 바다뱀 머리: 뿔, 볏, 벌린 턱
  function serpentHead(g, art, hx, hy, turn, big) {
    g.save(); g.translate(hx, hy); g.rotate(turn); g.scale(big, big);
    const bone = mix(art.belly, '#ffffff', .35);
    g.fillStyle = art.fin; g.beginPath(); g.moveTo(-10, -12); g.lineTo(-46, -30); g.lineTo(-32, -14); g.lineTo(-52, -6); g.lineTo(-30, 0); g.lineTo(-44, 14); g.lineTo(-8, 14); g.closePath(); g.fill(); edgeOf(g, art, 1.2);
    g.beginPath(); g.moveTo(-6, 6); g.quadraticCurveTo(20, 30, 54, 25); g.quadraticCurveTo(38, 14, 22, 8); g.closePath(); g.fillStyle = mix(art.belly, art.back, .3); g.fill(); edgeOf(g, art, 1.2);
    g.beginPath(); g.moveTo(8, 8); g.lineTo(52, 18); g.lineTo(56, 6); g.closePath(); g.fillStyle = '#5c1620'; g.fill();
    g.beginPath(); g.moveTo(-20, -4); g.bezierCurveTo(-14, -28, 16, -28, 32, -18); g.quadraticCurveTo(58, -16, 66, -6); g.quadraticCurveTo(68, 4, 58, 8); g.quadraticCurveTo(28, 6, 12, 10); g.quadraticCurveTo(-14, 16, -20, -4); g.closePath(); g.fillStyle = skinOf(g, art, -26, 26); g.fill(); edgeOf(g, art);
    g.fillStyle = '#fbf6e6'; for (const [x, y, s] of [[56, 7, 1], [45, 6, 1], [34, 6, 1], [48, 19, -1], [37, 16, -1]]) { g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.lineTo(x, y + 9 * s); g.fill(); }
    for (const [x, y, l] of [[-2, -20, 1], [10, -22, .72]]) { g.beginPath(); g.moveTo(x - 5, y + 3); g.quadraticCurveTo(x - 20 * l, y - 16 * l, x - 40 * l, y - 15 * l); g.quadraticCurveTo(x - 14 * l, y - 24 * l, x + 6, y); g.closePath(); g.fillStyle = bone; g.fill(); edgeOf(g, art, 1.1); }
    g.fillStyle = 'rgba(4,10,10,.6)'; g.beginPath(); g.ellipse(58, -7, 2.6, 1.6, .4, 0, TAU); g.fill();
    g.strokeStyle = mix(art.back, '#0a1112', .4); g.lineWidth = 4; g.beginPath(); g.moveTo(10, -18); g.quadraticCurveTo(22, -20, 33, -11); g.stroke();
    eye(g, 21, -11, 5.4, art.mut === 'albino' || art.mark === 'plates'); g.restore();
  }

  const BEAST = {
    octopus(g, b, art) {
      const { rand, H } = b, root = [8, 8], put = (i, back) => {
        const a = (i / 7 - .5) * 2, y = a * H * .32, far = -120 - rand() * 46, up = a * 62 + (rand() - .5) * 26, curl = (i % 2 ? 1 : -1) * (16 + rand() * 14);
        arm(g, art, [[root[0], y * .6], [-34, y * 1.7 - curl * .4], [far * .62, up + curl], [far, up - curl * .7]], back ? 17 : 21, back ? 0 : i % 2 ? 1 : -1, back ? .28 : 0);
      };
      for (const i of [0, 2, 5, 7]) put(i, true);
      for (const i of [1, 6, 3, 4]) put(i, false);
      // 물갈퀴와 머리
      g.beginPath(); g.moveTo(-22, -26); g.quadraticCurveTo(-2, -34, 16, -34);
      g.bezierCurveTo(44, -66, 132, -62, 146, -14); g.bezierCurveTo(152, 28, 96, 46, 40, 34); g.quadraticCurveTo(6, 40, -24, 30); g.quadraticCurveTo(-8, 2, -22, -26); g.closePath();
      g.fillStyle = skinOf(g, art, -60, 46); g.fill(); clipped(g, b, art); g.beginPath(); g.moveTo(16, -34); g.bezierCurveTo(44, -66, 132, -62, 146, -14); g.bezierCurveTo(152, 28, 96, 46, 40, 34); edgeOf(g, art);
      g.fillStyle = mix(art.back, '#0a1112', .15); g.beginPath(); g.ellipse(26, -22, 17, 13, -.2, 0, TAU); g.fill(); edgeOf(g, art, 1);
      slit(g, 27, -23, 9, art);
      g.strokeStyle = 'rgba(4,10,10,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(56, 22); g.quadraticCurveTo(68, 30, 82, 24); g.stroke();
    },
    squid(g, b, art) {
      const { rand } = b;
      for (const s of [-1, 1]) { arm(g, art, [[-26, s * 6], [-80, s * 30], [-120, s * -6], [-176, s * 22]], 7, 0, .1); g.fillStyle = mix(art.back, art.belly, .3); g.beginPath(); g.ellipse(-178, s * 22, 14, 6, s * -.3, 0, TAU); g.fill(); edgeOf(g, art, 1); }
      for (let i = 0; i < 8; i++) { const a = (i / 7 - .5) * 2; arm(g, art, [[-20, a * 14], [-54, a * 24], [-84, a * 30 + (rand() - .5) * 16], [-112 - rand() * 20, a * 20 + (rand() - .5) * 26]], 12, i % 2 ? 1 : -1, i % 3 ? 0 : .16); }
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(152, s * 3); g.bezierCurveTo(128, s * 34, 104, s * 58, 78, s * 50); g.quadraticCurveTo(74, s * 34, 66, s * 24); g.closePath(); g.fillStyle = mix(art.fin, s < 0 ? '#ffffff' : '#0a1112', .12); g.fill(); edgeOf(g, art, 1.1); }
      g.beginPath(); g.moveTo(156, 0); g.bezierCurveTo(120, -20, 70, -32, 14, -27); g.quadraticCurveTo(6, 0, 14, 27); g.bezierCurveTo(70, 32, 120, 20, 156, 0); g.closePath();
      g.fillStyle = skinOf(g, art, -32, 32); g.fill(); clipped(g, b, art); edgeOf(g, art);
      g.beginPath(); g.ellipse(-6, 0, 26, 20, 0, 0, TAU); g.fillStyle = skinOf(g, art, -22, 22); g.fill(); edgeOf(g, art);
      slit(g, -6, -5, 9, art);
    },
    jelly(g, b, art) {
      const { rand } = b, soft = (c, a) => fade(c, a);
      g.lineCap = 'round';
      for (let i = 0; i < 17; i++) { // 가는 촉수
        const y = -46 + i * 5.8, far = -96 - rand() * 80;
        g.strokeStyle = soft(mix(art.fin, '#ffffff', .2), .55); g.lineWidth = 1.5; g.beginPath(); g.moveTo(26, y); g.bezierCurveTo(-20, y + (rand() - .5) * 40, -62, y + (rand() - .5) * 46, far, y * 1.1 + (rand() - .5) * 30); g.stroke();
      }
      for (let i = 0; i < 5; i++) { // 너풀거리는 입다리
        const y = -22 + i * 11, far = -80 - rand() * 42; g.beginPath(); g.moveTo(50, y - 5);
        for (let k = 0; k <= 40; k++) g.lineTo(50 + (far - 50) * k / 40, y + Math.sin(k * .3 + i) * (4 + k * .14) - 6 + k * .12);
        for (let k = 40; k >= 0; k--) g.lineTo(50 + (far - 50) * k / 40, y + Math.sin(k * .3 + i + .5) * (4 + k * .14) + 7 - k * .15);
        g.closePath(); g.fillStyle = soft(mix(art.back, art.belly, .55), .62); g.fill();
      }
      g.beginPath(); g.moveTo(24, -56); g.bezierCurveTo(92, -74, 146, -46, 148, 0); g.bezierCurveTo(146, 46, 92, 74, 24, 56);
      for (let k = 0; k <= 8; k++) { const y = 56 - k * 14; g.quadraticCurveTo(12, y - 3, 24, y - 7); if (k < 8) g.quadraticCurveTo(34, y - 10, 24, y - 14); }
      g.closePath();
      const bell = g.createRadialGradient(100, -16, 8, 78, 0, 92); bell.addColorStop(0, soft(mix(art.belly, '#ffffff', .5), .95)); bell.addColorStop(.5, soft(mix(art.back, art.belly, .35), .86)); bell.addColorStop(1, soft(art.back, .9));
      g.fillStyle = bell; g.fill(); edgeOf(g, art, 1.3);
      g.save(); g.clip(); g.strokeStyle = soft(mix(art.back, '#0a1112', .3), .32); g.lineWidth = 2; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(22, i * 13); g.quadraticCurveTo(96, i * 14, 146, i * 1.5); g.stroke(); }
      g.strokeStyle = soft(mix(art.belly, '#ffffff', .4), .75); g.lineWidth = 4; for (const [x, y] of [[84, -17], [84, 17], [106, 0], [66, 0]]) { g.beginPath(); g.ellipse(x, y, 11, 9, 0, 0, TAU); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.ellipse(116, -28, 17, 6, .75, 0, TAU); g.fill(); g.restore();
    },
    turtle(g, b, art) {
      const { at } = b, limb = (x, y, len, wide, angle, dim) => { paired(g, x, y, len, angle, wide, dim ? mix(art.fin, '#0a1112', .3) : art.fin); };
      limb(58, 12, 74, 34, -.95, true); limb(-58, 14, 42, 26, -.5, true);
      g.fillStyle = art.fin; g.beginPath(); g.moveTo(-84, 14); g.lineTo(-116, 22); g.lineTo(-86, 27); g.fill();
      // 머리
      g.beginPath(); g.moveTo(74, -8); g.bezierCurveTo(98, -34, 138, -32, 146, -8); g.quadraticCurveTo(147, 2, 134, 6); g.bezierCurveTo(116, 18, 92, 18, 76, 22); g.closePath(); g.fillStyle = skinOf(g, { ...art, back: art.fin }, -32, 22); g.fill(); edgeOf(g, art);
      g.strokeStyle = fade(mix(art.back, '#050a0a', .6), .35); g.lineWidth = 1; for (const [x, y, r] of [[98, -14, 6], [110, -20, 6], [96, -2, 5], [108, -7, 5]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
      g.strokeStyle = 'rgba(4,10,10,.6)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(145, -1); g.quadraticCurveTo(132, 5, 121, 2); g.stroke();
      eye(g, 125, -14, 5.6, art.mut === 'albino');
      // 배딱지와 등딱지
      g.beginPath(); g.moveTo(-92, 14); g.quadraticCurveTo(-4, 58, 86, 14); g.closePath(); g.fillStyle = mix(art.belly, '#26383a', .12); g.fill(); edgeOf(g, art);
      g.beginPath(); g.moveTo(-100, 20); g.bezierCurveTo(-84, -40, -30, -64, 14, -62); g.bezierCurveTo(56, -58, 86, -30, 94, 16); g.quadraticCurveTo(-4, 40, -100, 20); g.closePath(); g.fillStyle = skinOf(g, art, -62, 58); g.fill();
      g.save(); g.clip(); gloss(g, 112, 200);
      const plate = (x, y, rx, ry) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .5; g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } g.closePath(); const f = g.createRadialGradient(x, y - ry * .2, 1, x, y, rx); f.addColorStop(0, fade(mix(art.belly, art.back, .25), .75)); f.addColorStop(1, fade(art.back, .35)); g.fillStyle = f; g.fill(); g.strokeStyle = fade(mix(art.back, '#050a0a', .65), .75); g.lineWidth = 2.4; g.stroke(); };
      for (const [x, y, rx, ry] of [[-56, -28, 26, 18], [-12, -44, 28, 18], [36, -40, 27, 18], [70, -14, 22, 18], [-80, 2, 21, 17], [-36, -2, 27, 19], [12, -8, 27, 19], [54, 10, 24, 17]]) plate(x, y, rx, ry);
      g.fillStyle = fade(mix(art.back, '#050a0a', .35), .55); g.beginPath(); g.moveTo(-104, 16); g.quadraticCurveTo(-4, 34, 98, 12); g.lineTo(98, 24); g.quadraticCurveTo(-4, 46, -104, 26); g.fill();
      if (art.mut) pattern(g, b, { ...art, mark: 'none' });
      g.restore();
      g.beginPath(); g.moveTo(-100, 20); g.bezierCurveTo(-84, -40, -30, -64, 14, -62); g.bezierCurveTo(56, -58, 86, -30, 94, 16); g.quadraticCurveTo(-4, 40, -100, 20); g.closePath(); edgeOf(g, art, 1.8);
      limb(66, 24, 92, 40, -.62); limb(-52, 26, 48, 28, -.36);
    },
    ray(g, b, art) {
      const { H } = b, wing = (s, dim) => {
        g.beginPath(); g.moveTo(128, s * 7); g.bezierCurveTo(96, s * 26, 74, s * 44, 26, s * (dim ? 62 : 74)); g.quadraticCurveTo(38, s * 34, 4, s * 24); g.quadraticCurveTo(-28, s * 16, -50, s * 4); g.lineTo(-50, 0); g.lineTo(128, 0); g.closePath();
      };
      g.strokeStyle = mix(art.back, '#0a1112', .3); g.lineCap = 'round'; for (const [w, k] of [[7, .35], [4, .7], [2, 1]]) { g.lineWidth = w; g.beginPath(); g.moveTo(-46, 0); g.bezierCurveTo(-46 - 40 * k, 4, -46 - 66 * k, -10 * k, -46 - 104 * k, 8 * k); g.stroke(); }
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(120, s * 6); g.quadraticCurveTo(146, s * 8, 150, s * 20); g.quadraticCurveTo(134, s * 22, 116, s * 15); g.closePath(); g.fillStyle = mix(art.fin, '#ffffff', .1); g.fill(); edgeOf(g, art, 1.2); }
      for (const s of [-1, 1]) {
        wing(s, s < 0); const f = g.createLinearGradient(0, 0, 0, s * 74); f.addColorStop(0, mix(art.back, art.belly, .12)); f.addColorStop(.6, art.back); f.addColorStop(1, mix(art.fin, '#0a1112', .15)); g.fillStyle = f; g.fill();
        g.save(); g.clip(); pattern(g, b, art); g.strokeStyle = fade(mix(art.back, '#050a0a', .5), .3); g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(94 - i * 19, 0); g.quadraticCurveTo(76 - i * 13, s * 30, 40 - i * 7, s * 66); g.stroke(); } g.restore(); edgeOf(g, art, 1.4);
      }
      g.beginPath(); g.moveTo(130, 0); g.bezierCurveTo(118, -20, 66, -21, -46, -5); g.lineTo(-46, 5); g.bezierCurveTo(66, 21, 118, 20, 130, 0); g.closePath(); g.fillStyle = skinOf(g, { ...art, belly: mix(art.back, art.belly, .3) }, -20, 20); g.fill(); g.save(); g.clip(); gloss(g, 40, 200); g.restore();
      for (const s of [-1, 1]) { eye(g, 108, s * 14, 4.6, art.mut === 'albino'); g.strokeStyle = 'rgba(4,10,10,.4)'; g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84 - i * 9, s * 9); g.lineTo(80 - i * 9, s * 17); g.stroke(); } }
    },
    whale(g, b, art) {
      const { at, H, L } = b, [tx, ty] = at(1, 0);
      // 가로로 눕는 꼬리: 비스듬히 본 두 갈래
      for (const s of [1, -1]) { g.beginPath(); g.moveTo(tx + 14, ty - 3); g.bezierCurveTo(tx - 8, ty - 6 * s, tx - 30, ty - 38 * s, tx - 56, ty - (s > 0 ? 42 : 26) * s); g.bezierCurveTo(tx - 48, ty - 16 * s, tx - 34, ty - 4 * s, tx - 24, ty); g.lineTo(tx + 12, ty + 5); g.closePath(); g.fillStyle = mix(art.fin, '#0a1112', s > 0 ? .3 : .05); g.fill(); edgeOf(g, art, 1.2); }
      fin(g, b, -1, [.66, .75, .17, .7, 'sickle'], art.fin);
      if (art.extra === 'tusk') { const [x, y] = at(.01, .1); g.beginPath(); g.moveTo(x - 6, y - 5); g.lineTo(x + 84, y - 14); g.lineTo(x - 6, y + 4); g.closePath(); g.fillStyle = '#f2ead2'; g.fill(); edgeOf(g, art, 1.1); g.strokeStyle = 'rgba(120,100,60,.55)'; g.lineWidth = 1.2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(x + 2 + i * 6, y - 5 - i * .7); g.lineTo(x + 6 + i * 6, y + 2 - i * .9); g.stroke(); } }
      outline(g, b); g.fillStyle = skinOf(g, art, -H * .52, H * .5); g.fill();
      g.save(); g.clip(); pattern(g, b, art);
      const white = g.createLinearGradient(0, -H * .1, 0, H * .5); white.addColorStop(0, fade(art.belly, 0)); white.addColorStop(.55, fade(art.belly, .92)); g.fillStyle = white; g.fillRect(-L, -H * .1, L * 2, H);
      g.strokeStyle = fade(mix(art.back, '#0a1112', .4), .42); g.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) { g.beginPath(); for (let k = 0; k <= 12; k++) g.lineTo(...at(.03 + k / 12 * (.5 - i * .02), .3 + i * .09)); g.stroke(); }
      gloss(g, H, L); g.restore(); outline(g, b); edgeOf(g, art, 1.5);
      g.strokeStyle = 'rgba(4,10,10,.62)'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(...at(.004, .34)); g.quadraticCurveTo(...at(.12, .42), ...at(.215, .1)); g.stroke();
      eye(g, ...at(.235, -.02), 4.6, art.mut === 'albino');
      if (art.mark === 'patch') { g.fillStyle = '#f8fafa'; const [x, y] = at(.2, -.34); g.beginPath(); g.ellipse(x, y, 17, 7, .2, 0, TAU); g.fill(); }
      paired(g, ...at(.36, .56), 74, -.62, 32, art.fin);
    },
    serpent(g, b, art) {
      const { at, H } = b, N = 60, spine = [];
      // 등을 따라 선 가시 지느러미
      g.beginPath(); g.moveTo(...at(.1, -.9));
      for (let i = 0; i <= 26; i++) { const t = .1 + i / 26 * .84, tall = 1 - i / 34; g.lineTo(...at(t, -1)); const [x, y] = at(Math.min(1, t + .026), -1); g.lineTo(x - 5, y - 20 * tall); }
      g.lineTo(...at(.96, -.8)); g.closePath(); g.fillStyle = mix(art.fin, '#ffffff', .06); g.fill(); edgeOf(g, art, 1);
      // 꼬리 지느러미
      { const [x, y] = at(.97, 0); g.beginPath(); g.moveTo(x + 14, y); g.quadraticCurveTo(x - 8, y - 26, x - 30, y - 24); g.quadraticCurveTo(x - 16, y - 4, x - 32, y + 16); g.quadraticCurveTo(x - 6, y + 16, x + 14, y); g.closePath(); g.fillStyle = art.fin; g.fill(); edgeOf(g, art, 1.1); }
      outline(g, b); g.fillStyle = art.back; g.fill();
      g.save(); g.clip(); pattern(g, b, art);
      // 배: 마디진 비늘판
      g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(...at(i / N, .28)); for (let i = N; i >= 0; i--) g.lineTo(...at(i / N, 1.05)); g.closePath(); g.fillStyle = mix(art.belly, art.back, .08); g.fill();
      g.strokeStyle = fade(mix(art.back, '#050a0a', .4), .5); g.lineWidth = 1.5; for (let i = 2; i < 46; i++) { g.beginPath(); g.moveTo(...at(i / 46, .28)); g.lineTo(...at(i / 46 + .008, 1)); g.stroke(); }
      for (const [k, w, c] of [[-.45, 7, 'rgba(255,255,255,.2)'], [.94, 8, 'rgba(0,10,12,.34)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(...at(i / N, k)); g.stroke(); }
      g.restore(); outline(g, b); edgeOf(g, art, 1.5);
      const [hx, hy] = at(.035, 0);
      if (art.extra === 'heads') for (const [dy, turn, bend] of [[-38, -.34, -40], [40, .5, 40]]) { // 목이 갈라진 머리 둘
        const [x, y] = at(.3, 0), ex = hx - 34, ey = hy + dy, side = [];
        for (let i = 0; i <= 16; i++) { const t = i / 16, u = 1 - t; side.push([x * u * u + 2 * (x + 40) * t * u + ex * t * t, y * u * u + 2 * (y + bend) * t * u + ey * t * t, 15 - t * 5]); }
        g.beginPath(); for (const [px, py, w] of side) g.lineTo(px, py - w); for (const [px, py, w] of side.slice().reverse()) g.lineTo(px, py + w); g.closePath(); g.fillStyle = mix(art.back, '#0a1112', .15); g.fill(); edgeOf(g, art, 1.3);
        serpentHead(g, art, ex, ey, turn, .72);
      }
      serpentHead(g, art, hx, hy, .1, 1);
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
    const { sh, L, H, at } = b, flat = art.shape === 'flat', finColor = art.fin;
    tailFin(g, b, finColor);
    for (const f of sh.back) fin(g, b, -1, f, finColor);
    for (const f of sh.anal) fin(g, b, 1, f, finColor);
    if (sh.finlets) for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const [x, y] = at(.7 + i * .043, side);
      g.fillStyle = finColor;
      g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x - 5, y + side * 6); g.lineTo(x - 4, y); g.fill();
    }
    if (!flat && art.shape !== 'long' && art.shape !== 'ribbon') paired(g, ...at(sh.bill ? .34 : .47, .86), H * .3 + 5, .75, H * .2, finColor);

    if (sh.bill) {
      g.fillStyle = mix(art.back, '#0b1112', .25);
      g.beginPath(); g.moveTo(L * .5 - 8, -5); g.lineTo(L * .5 + sh.bill, 1); g.lineTo(L * .5 - 8, 7); g.fill();
    }
    if (sh.snout) {
      const [, up] = at(.05, -1), [, low] = at(.06, 1), x = L * .5 - 13;
      const skin = g.createLinearGradient(0, up, 0, low);
      skin.addColorStop(.3, art.back); skin.addColorStop(1, art.belly);
      g.fillStyle = skin;
      g.beginPath(); g.moveTo(x, up); g.quadraticCurveTo(x + 24, up - 1, L * .5 + sh.snout, -5); g.quadraticCurveTo(x + 26, low - 3, x, low); g.fill();
    }

    // 몸통: 등에서 배로 갈수록 밝게
    outline(g, b);
    const skin = g.createLinearGradient(0, -H * .54, 0, H * .5), side = mix(art.back, art.belly, .42);
    skin.addColorStop(0, mix(art.back, '#0a1112', .22));
    skin.addColorStop(.2, art.back);
    skin.addColorStop(flat ? .8 : .5, flat ? art.back : side);
    skin.addColorStop(flat ? 1 : .74, art.belly);
    skin.addColorStop(1, mix(art.belly, '#26383a', .24));
    g.fillStyle = skin;
    g.fill();
    g.save();
    g.clip();
    pattern(g, b, art);
    // 윤기와 그늘
    const shine = g.createLinearGradient(0, -H * .54, 0, H * .52);
    for (const [k, c] of [[0, 'rgba(255,255,255,.10)'], [.1, 'rgba(255,255,255,.02)'], [.25, 'rgba(255,255,255,.26)'], [.4, 'rgba(255,255,255,.03)'], [.8, 'rgba(0,10,12,0)'], [1, 'rgba(0,10,12,.34)']]) shine.addColorStop(k, c);
    g.fillStyle = shine;
    g.fillRect(-L, -H, L * 2, H * 2);
    // 머리: 살짝 어둡고 비늘이 없다
    const gill = .235, [gx] = at(gill, 0), [, gt] = at(gill, -.78), [, gb] = at(gill, .8), bow = H * .15;
    g.beginPath();
    g.moveTo(L, -H); g.lineTo(gx + bow * .2, -H); g.lineTo(gx, gt); g.quadraticCurveTo(gx - bow, (gt + gb) / 2, gx + 3, gb); g.lineTo(gx + 14, H); g.lineTo(L, H);
    g.closePath();
    const head = g.createLinearGradient(0, -H * .5, 0, H * .5);
    head.addColorStop(0, mix(art.back, '#0a1112', .3)); head.addColorStop(.52, side); head.addColorStop(.86, art.belly);
    g.globalAlpha = art.mark === 'patch' ? .25 : .72;
    g.fillStyle = head;
    g.fill();
    g.globalAlpha = 1;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(5,12,12,.5)';
    g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(gx, gt); g.quadraticCurveTo(gx - bow, (gt + gb) / 2, gx + 3, gb); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.2)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(gx + 3, gt); g.quadraticCurveTo(gx - bow + 3, (gt + gb) / 2, gx + 6, gb); g.stroke();
    g.restore();

    outline(g, b);
    g.strokeStyle = fade(mix(art.back, '#050a0a', .7), .6);
    g.lineWidth = 1.3;
    g.stroke();

    // 앞지느러미, 입, 눈, 수염
    if (art.shape !== 'ribbon') paired(g, ...at(.27, flat ? .1 : .42), H * .22 + 14, flat ? .1 : .42, H * .12 + 8, finColor);
    const [mx, my] = at(.012, sh.snout ? .9 : .55);
    g.strokeStyle = 'rgba(4,10,10,.62)';
    g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo(mx - L * .035, my + H * .055, mx - L * (art.shape === 'catfish' ? .1 : .07), my + H * .045); g.stroke();
    const [ex, ey] = at(sh.snout ? .06 : .105, -.38);
    eye(g, ex, ey, sh.eye, art.mut === 'albino');
    if (flat) eye(g, ...at(.17, -.62), sh.eye * .85, art.mut === 'albino');
    for (let i = 0; i < (sh.barbel || 0); i++) {
      const reach = [58, 40, 28][i], [bx, by] = at(sh.snout ? .02 : .025 + i * .03, .8);
      g.strokeStyle = mix(art.back, '#0a0f0f', .1);
      g.lineWidth = 2.2 - i * .4;
      g.beginPath(); g.moveTo(bx, by);
      if (i || sh.snout) g.quadraticCurveTo(bx + 4 - i * 6, by + 14, bx - 6 - i * 8 + (sh.snout ? 14 : 0), by + 20 + (sh.snout ? 0 : i * 2));
      else g.bezierCurveTo(bx + 14, by - 4, bx + 18, by - reach * .5, bx + 6, by - reach * .72);
      g.stroke();
    }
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
    let k = width / 400, dx = 0, span = [0, 1];
    if (thing.art) {
      const [x0, x1] = reach(thing.name, thing.art);
      dx = -(x0 + x1) / 2;
      if (look.fill) k = Math.min(width * look.fill / (x1 - x0), height / 158);
      span = [x0, x1].map(x => .5 + (x + dx) * k / width);
    }
    const place = () => g.setTransform(k, 0, 0, k, width / 2 + dx * k, height / 2);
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
  const HATS = {
    bucket: c => `<path d="M8 46c2-8 8-12 24-12s22 4 24 12c-10 6-38 6-48 0z" fill="${mix(c, '#05090a', .25)}"/><path d="M18 38l3-19c5-4 17-4 22 0l3 19c-8 4-20 4-28 0z" fill="${c}"/><path d="M19 32c8 4 18 4 26 0l1 6c-8 4-20 4-28 0z" fill="${mix(c, '#05090a', .4)}"/><path d="M24 20c5-2 11-2 16 0" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`,
    fedora: c => `<ellipse cx="32" cy="44" rx="27" ry="8" fill="${mix(c, '#05090a', .4)}"/><ellipse cx="32" cy="42" rx="27" ry="7" fill="${c}"/><path d="M17 41c0-16 3-25 8-26 3 0 5 3 7 3s4-3 7-3c5 1 8 10 8 26-8 4-22 4-30 0z" fill="${mix(c, '#ffffff', .14)}"/><path d="M17 41v-6c9 4 21 4 30 0v6c-8 4-22 4-30 0z" fill="#c9a35a"/>`,
    santa: c => `<path d="M14 42C14 20 26 9 42 12c8 2 12 8 12 16l-8-3c2 6 3 11 3 17z" fill="${c}"/><path d="M20 38c0-12 6-20 15-22" stroke="#fff" stroke-opacity=".3" stroke-width="2.500"/><rect x="10" y="38" width="43" height="12" rx="6" fill="#f6f3ec"/><circle cx="53" cy="31" r="6" fill="#f6f3ec"/>`,
    cat: c => `<path d="M12 48C12 22 52 22 52 48" stroke="#2a2a30" stroke-width="4"/><path d="M12 32L14 9l17 14zM52 32L50 9 33 23z" fill="#2a2a30"/><path d="M16 26l1-10 8 7zM48 26l-1-10-8 7z" fill="${c}"/>`,
    wizard: c => `<ellipse cx="32" cy="50" rx="26" ry="7" fill="${mix(c, '#05090a', .3)}"/><path d="M15 49L30 9c4-4 9-3 12 1l-5 4 12 35c-9 5-25 5-34 0z" fill="${c}"/><path d="M17 43c10 4 20 4 30 0l2 6c-9 5-25 5-34 0z" fill="#e0b84a"/>` + star4(31, 31, 6, '#ffe9a0') + star4(38, 21, 3, '#ffe9a0'),
    viking: c => `<path d="M14 40C4 38 2 24 6 13c4 9 8 14 13 17zM50 40c10-2 12-16 8-27-4 9-8 14-13 17z" fill="#efe6cf"/><path d="M13 46c0-34 38-34 38 0z" fill="${c}"/><path d="M29 19h6v35l-3 3-3-3z" fill="#b08a3e"/><rect x="11" y="42" width="42" height="8" rx="3" fill="#b08a3e"/><path d="M20 32c2-5 5-8 8-9" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`,
    halo: c => `<ellipse cx="32" cy="30" rx="25" ry="10" stroke="${c}" stroke-opacity=".25" stroke-width="11"/><ellipse cx="32" cy="30" rx="25" ry="10" stroke="${mix(c, '#7a5a10', .25)}" stroke-width="6"/><ellipse cx="32" cy="29" rx="25" ry="10" stroke="#fffbe6" stroke-width="2.400"/>` + star4(12, 50, 5) + star4(50, 12, 4),
    horns: c => `<path d="M25 52C13 48 8 34 14 10c3 12 8 20 17 24zM39 52c12-4 17-18 11-42-3 12-8 20-17 24z" fill="${mix(c, '#05090a', .3)}"/><path d="M26 47C17 43 12 31 14 10c4 13 9 20 16 25zM38 47c9-4 14-16 12-37-4 13-9 20-16 25z" fill="${c}"/><path d="M14 10c1 8 3 13 5 17l-5 3c-1-7-1-14 0-20zM50 10c-1 8-3 13-5 17l5 3c1-7 1-14 0-20z" fill="#f0c04c"/>`,
    none: () => '<circle cx="32" cy="32" r="17" stroke="#7d999c" stroke-width="2.6" stroke-dasharray="4 5"/><path d="M22 42l20-20" stroke="#7d999c" stroke-width="2.6"/>',
    straw: c => `<ellipse cx="32" cy="43" rx="27" ry="8" fill="${mix(c, '#3a2408', .4)}"/><ellipse cx="32" cy="41" rx="27" ry="7.5" fill="${c}"/><path d="M17 40c0-26 30-26 30 0-8 4-22 4-30 0z" fill="${mix(c, '#ffffff', .18)}"/><path d="M17 38c8 4 22 4 30 0v-5c-8 4-22 4-30 0z" fill="#a8443a"/><path d="M9 42c14 5 32 5 46 0M23 24c5-3 13-3 18 0" stroke="${mix(c, '#3a2408', .3)}" stroke-width="1.2"/>`,
    cap: c => `<path d="M12 40c0-30 38-30 38 0z" fill="${c}"/><path d="M12 40c0-30 38-30 38 0-2-14-10-20-19-21-9 1-17 7-19 21z" fill="${mix(c, '#ffffff', .22)}"/><path d="M30 38c12-2 26 0 30 6-10-2-20-1-30 0z" fill="${mix(c, '#05090a', .45)}"/><path d="M31 18v21M20 24c-3 5-4 10-4 15" stroke="${mix(c, '#05090a', .3)}" stroke-width="1.3"/><circle cx="31" cy="17.5" r="2.4" fill="${mix(c, '#05090a', .3)}"/>`,
    beanie: c => `<path d="M13 42c-1-32 39-32 38 0z" fill="${c}"/>${[20, 26, 32, 38, 44].map(x => `<path d="M${x} 41c${(32 - x) * .1} -10 ${(32 - x) * .5} -17 ${(32 - x) * .7} -21" stroke="${mix(c, '#05090a', .28)}" stroke-width="1.5"/>`).join('')}<rect x="10" y="38" width="44" height="11" rx="5" fill="${mix(c, '#ffffff', .28)}"/><circle cx="32" cy="15" r="6" fill="${mix(c, '#ffffff', .6)}"/>`,
    crown: c => `<path d="M11 47L8 20l13 12 11-17 11 17 13-12-3 27z" fill="${mix(c, '#5a3a05', .35)}"/><path d="M12 45L10 23l11 10 11-16 11 16 11-10-2 22z" fill="${c}"/><rect x="11" y="43" width="42" height="8" rx="2.5" fill="${mix(c, '#fff3c4', .35)}"/><circle cx="32" cy="38" r="3" fill="#d9545a"/><circle cx="20" cy="40" r="2" fill="#5cc3e0"/><circle cx="44" cy="40" r="2" fill="#5cc3e0"/><circle cx="32" cy="14" r="3" fill="#fff3c4"/>`
  };
  const floatArt = (c, id) => `<path d="M32 4v14M32 50v9" stroke="#e8f1ee" stroke-width="2.4"/><path d="M32 16c10 0 15 8 15 15 0 9-8 16-15 21-7-5-15-12-15-21 0-7 5-15 15-15z" fill="#e9efe9"/>
    <path d="M17 32c-.5-8 5-16 15-16s15.5 8 15 16z" fill="${c}"/><path d="M17 32h30" stroke="${mix(c, '#05090a', .5)}" stroke-width="2"/><path d="M23 26c1-4 4-6.5 7-7" stroke="#fff" stroke-opacity=".7" stroke-width="2.4"/>
    ${['aurora', 'pearl', 'comet', 'galaxy', 'ruby', 'emerald', 'moon', 'sun', 'abyss'].includes(id) ? '<path d="M50 9c.5 4 2.5 6 6.5 6.5-4 .5-6 2.5-6.5 6.5-.5-4-2.5-6-6.5-6.5 4-.5 6-2.5 6.5-6.5zM13 41c.3 2.5 1.5 3.7 4 4-2.5.3-3.7 1.5-4 4-.3-2.5-1.5-3.7-4-4 2.5-.3 3.7-1.5 4-4z" fill="#fffbe6"/>' : ''}`;
  const ITEMS = {
    rod: x => rodArt(hexOf(x.color), x.id), reel: x => reelArt(hexOf(x.color), x.id), bait: x => BAITS[x.id] || HOOK,
    hat: x => (HATS[x.id] || HATS.cap)(hexOf(x.color)), float: x => floatArt(hexOf(x.color), x.id)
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
