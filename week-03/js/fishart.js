// 물고기 그림(2D 캔버스). 도감과 잡았을 때 카드에 쓴다. 전부 코드로 그린다.
(function (root) {
  'use strict';
  // 모양별 [길이, 높이, 꼬리자루 높이, 꼬리 크기]
  const SHAPES = {
    slim: [230, 60, 11, 34], oval: [210, 92, 15, 40], deep: [190, 116, 14, 42], long: [260, 46, 9, 20],
    flat: [210, 118, 14, 32], tuna: [230, 94, 7, 52], sword: [200, 76, 7, 52], catfish: [240, 66, 10, 30],
    sturgeon: [260, 52, 8, 40], ribbon: [290, 36, 3, 8]
  };
  const seeded = text => {
    let s = 7;
    for (const c of text) s = (s * 31 + c.codePointAt(0)) % 2147483647;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  };

  function bodyPath(g, L, H, p, shape) {
    const nose = L / 2, tail = -L / 2;
    const tip = shape === 'sturgeon' ? 26 : shape === 'catfish' ? -4 : 0;
    g.beginPath();
    g.moveTo(nose + tip, shape === 'sturgeon' ? 8 : 4);
    g.bezierCurveTo(nose - L * .08, -H * .5, nose - L * .34, -H * .66, -L * .06, -H * .5);
    g.bezierCurveTo(tail + L * .28, -H * .36, tail + L * .14, -p, tail, -p);
    g.lineTo(tail, p);
    g.bezierCurveTo(tail + L * .14, p, tail + L * .28, H * .34, -L * .04, H * .48);
    g.bezierCurveTo(nose - L * .34, H * .62, nose - L * .08, H * .42, nose + tip, shape === 'sturgeon' ? 8 : 4);
    g.closePath();
  }

  function fin(g, points, color) {
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 2) g.quadraticCurveTo(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(0,0,0,.22)';
    g.lineWidth = 1.2;
    const [x0, y0] = points[0], far = points[2];
    for (let i = -6; i <= 6; i++) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(far[0] + i * 9, far[1] + i * 7);
      g.stroke();
    }
    g.restore();
  }

  function pattern(g, mark, L, H, art, rand) {
    const dark = 'rgba(15,20,15,.42)';
    if (mark === 'stripes') {
      g.fillStyle = 'rgba(10,20,30,.3)';
      for (let x = -L * .3; x < L * .2; x += L * .085) {
        g.beginPath(); g.ellipse(x, -H * .18, L * .018, H * .42, .12, 0, 7); g.fill();
      }
    } else if (mark === 'spots' || mark === 'blotch') {
      g.fillStyle = dark;
      const big = mark === 'blotch';
      for (let i = 0; i < (big ? 26 : 60); i++) {
        g.beginPath();
        g.ellipse((rand() - .5) * L * .8, (rand() - .62) * H * .8, (big ? 9 : 2.5) * (.4 + rand()), (big ? 7 : 2.5) * (.4 + rand()), rand() * 3, 0, 7);
        g.fill();
      }
    } else if (mark === 'patch') {
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 3 ? art.back : '#1d1b1b';
        g.beginPath();
        g.ellipse((rand() - .5) * L * .75, (rand() - .7) * H * .6, L * (.05 + rand() * .07), H * (.14 + rand() * .2), rand() * 3, 0, 7);
        g.fill();
      }
    } else if (mark === 'band') {
      const grad = g.createLinearGradient(0, -H * .14, 0, H * .14);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(.5, 'rgba(226,110,90,.6)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(-L / 2, -H * .14, L, H * .28);
    } else if (mark === 'scales') {
      g.strokeStyle = 'rgba(40,30,10,.28)';
      g.lineWidth = 1.3;
      for (let row = -4; row <= 4; row++) for (let x = -L * .36; x < L * .16; x += 13) {
        g.beginPath(); g.arc(x + (row % 2) * 6.5, row * H * .1, 7.5, -1.2, 1.2); g.stroke();
      }
    } else if (mark === 'plates') {
      g.fillStyle = 'rgba(225,228,215,.75)';
      for (let x = -L * .38; x < L * .24; x += 20) for (const y of [-H * .3, H * .04]) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7, y - 6); g.lineTo(x + 14, y); g.lineTo(x + 7, y + 4); g.closePath(); g.fill();
      }
    }
  }

  function eye(g, x, y, r) {
    g.fillStyle = '#f4ead0';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#121212';
    g.beginPath(); g.arc(x + r * .12, y, r * .66, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x + r * .35, y - r * .3, r * .22, 0, 7); g.fill();
  }

  function drawFish(g, name, art) {
    const [L, H, p, tailSize] = SHAPES[art.shape] || SHAPES.oval;
    const rand = seeded(name), tail = -L / 2, shape = art.shape;

    // 꼬리
    const forked = shape === 'tuna' || shape === 'sword' ? .82 : shape === 'slim' ? .55 : shape === 'ribbon' ? 0 : .25;
    fin(g, [[tail + 8, 0], [tail - tailSize * .5, -tailSize * .55], [tail - tailSize, -tailSize],
      [tail - tailSize * (1 - forked), 0], [tail - tailSize, tailSize], [tail - tailSize * .5, tailSize * .55], [tail + 8, 0]], art.fin);
    // 등·배 지느러미
    if (shape === 'flat') {
      fin(g, [[L * .28, -H * .42], [-L * .05, -H * .82], [-L * .38, -H * .2], [-L * .1, -H * .3], [L * .28, -H * .42]], art.fin);
      fin(g, [[L * .24, H * .4], [-L * .05, H * .8], [-L * .38, H * .2], [-L * .1, H * .28], [L * .24, H * .4]], art.fin);
    } else if (shape === 'ribbon' || shape === 'long') {
      fin(g, [[L * .24, -H * .5], [-L * .1, -H * .95], [-L * .45, -p - 3], [-L * .1, -H * .3], [L * .24, -H * .5]], art.fin);
      fin(g, [[0, H * .42], [-L * .2, H * .75], [-L * .45, p + 2], [-L * .2, H * .2], [0, H * .42]], art.fin);
    } else {
      const top = shape === 'sword' ? 1.45 : shape === 'deep' ? .95 : .9;
      fin(g, [[L * .1, -H * .5], [L * .02, -H * top], [-L * .14, -H * .82], [-L * .12, -H * .55], [-L * .22, -H * .42], [-L * .05, -H * .4], [L * .1, -H * .5]], art.fin);
      fin(g, [[-L * .12, H * .4], [-L * .18, H * .82], [-L * .28, H * .62], [-L * .26, H * .36], [-L * .12, H * .4]], art.fin);
      fin(g, [[L * .1, H * .42], [L * .06, H * .8], [-L * .04, H * .66], [-L * .02, H * .45], [L * .1, H * .42]], art.fin);
    }
    if (shape === 'sword') {
      g.fillStyle = art.back;
      g.beginPath(); g.moveTo(L * .47, -4); g.lineTo(L * .82, 1); g.lineTo(L * .47, 6); g.closePath(); g.fill();
    }

    // 몸통
    bodyPath(g, L, H, p, shape);
    const grad = g.createLinearGradient(0, -H * .55, 0, H * .5);
    grad.addColorStop(0, art.back);
    grad.addColorStop(shape === 'flat' ? .9 : .42, art.back);
    grad.addColorStop(shape === 'flat' ? 1 : .72, art.belly);
    g.fillStyle = grad;
    g.fill();
    g.save();
    g.clip();
    pattern(g, art.mark, L, H, art, rand);
    const shine = g.createLinearGradient(0, -H * .5, 0, H * .5);
    shine.addColorStop(0, 'rgba(0,0,0,.28)');
    shine.addColorStop(.28, 'rgba(255,255,255,.28)');
    shine.addColorStop(.46, 'rgba(255,255,255,0)');
    shine.addColorStop(1, 'rgba(0,0,0,.14)');
    g.fillStyle = shine;
    g.fillRect(-L, -H, L * 2, H * 2);
    // 아가미
    g.strokeStyle = 'rgba(0,0,0,.3)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(L * .42, 0, L * .17, Math.PI * .68, Math.PI * 1.32); g.stroke();
    g.restore();

    // 가슴지느러미
    fin(g, [[L * .22, H * .1], [L * .12, H * .42], [L * .03, H * .3], [L * .1, H * .16], [L * .22, H * .1]], art.fin);
    // 입과 눈
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(L * .5, 6); g.quadraticCurveTo(L * .45, 12, L * .41, 10); g.stroke();
    const r = Math.max(6, Math.min(11, H * .11));
    eye(g, L * .37, -H * .12, r);
    if (shape === 'flat') eye(g, L * .3, -H * .26, r * .85);
    if (shape === 'catfish' || shape === 'sturgeon') {
      g.strokeStyle = art.back;
      g.lineWidth = 2.6;
      for (const [dx, dy] of [[40, -6], [34, 30], [18, 40]]) {
        g.beginPath(); g.moveTo(L * .46, 8); g.quadraticCurveTo(L * .5 + dx * .4, 10 + dy, L * .44 + dx, dy + 6); g.stroke();
      }
    }
  }

  function drawJunk(g, shape) {
    const round = (x, y, w, h, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
    };
    if (shape === 'boot') {
      round(-50, -70, 60, 120, 10, '#6b4a30'); round(-50, 14, 120, 48, 22, '#7a5636'); round(-54, 54, 128, 14, 6, '#3a281a'); round(-52, -76, 64, 16, 6, '#8d6a45');
    } else if (shape === 'can') {
      round(-40, -60, 80, 120, 14, '#9fb0b8'); round(-40, -30, 80, 62, 0, '#c2554a'); round(-36, -68, 72, 14, 7, '#c9d5da');
    } else if (shape === 'weed') {
      g.strokeStyle = '#3f7a4a'; g.lineCap = 'round'; g.lineWidth = 14;
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 8, 60); g.bezierCurveTo(i * 30, 20, i * 4, -20, i * 24, -64 + Math.abs(i) * 10); g.stroke(); }
    } else {
      round(-78, -18, 156, 80, 10, '#8a5a2c'); round(-78, -62, 156, 52, 24, '#a26c34');
      for (const x of [-52, 40]) round(x, -62, 12, 124, 3, '#e4b84a');
      round(-14, -24, 28, 34, 6, '#f3cd5c');
    }
  }

  // canvas 가운데에 그린다. silhouette 이면 아직 못 잡은 그림자
  function draw(canvas, thing, silhouette) {
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.translate(canvas.width / 2, canvas.height / 2);
    const k = canvas.width / 380;
    g.scale(k, k);
    if (thing.art) drawFish(g, thing.name, thing.art);
    else drawJunk(g, thing.shape);
    if (silhouette) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = 'rgba(150,180,185,.28)';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.globalCompositeOperation = 'source-over';
    }
  }

  root.FishArt = { draw };
})(this);
