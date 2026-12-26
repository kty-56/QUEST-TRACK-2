// B급 낚시터 소품: 만화식 음영, 검은 테두리, 왕눈. 그림은 전부 코드로 만든다.
(function (root) {
  'use strict';
  const toons = new Map();
  let gradient, ink;

  // 색마다 재질 하나를 돌려 쓴다 (화면을 다시 만들어도 버리지 않는다)
  function toon(color) {
    if (!gradient) {
      gradient = new THREE.DataTexture(new Uint8Array([120, 200, 255]), 3, 1, THREE.LuminanceFormat);
      gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
      gradient.needsUpdate = true;
      ink = new THREE.MeshBasicMaterial({ color: 0x141414, side: THREE.BackSide });
    }
    if (!toons.has(color)) toons.set(color, new THREE.MeshToonMaterial({ color, gradientMap: gradient }));
    return toons.get(color);
  }

  // edge > 0 이면 뒤집은 껍데기를 덧씌워 검은 테두리를 만든다
  function mesh(parent, geo, color, x, y, z, edge) {
    const m = new THREE.Mesh(geo, toon(color));
    m.position.set(x, y, z);
    if (edge) {
      const line = new THREE.Mesh(geo, ink);
      line.scale.setScalar(1 + edge);
      m.add(line);
    }
    parent.add(m);
    return m;
  }
  const box = (p, w, h, d, c, x, y, z, e) => mesh(p, new THREE.BoxGeometry(w, h, d), c, x, y, z, e);
  const cyl = (p, rt, rb, h, c, x, y, z, e) => mesh(p, new THREE.CylinderGeometry(rt, rb, h, 9), c, x, y, z, e);
  const cone = (p, r, h, c, x, y, z, e, n) => mesh(p, new THREE.ConeGeometry(r, h, n || 9), c, x, y, z, e);
  const ball = (p, r, c, x, y, z, e) => mesh(p, new THREE.SphereGeometry(r, 14, 10), c, x, y, z, e);

  function canvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return new THREE.CanvasTexture(c);
  }

  // own: 화면을 버릴 때 같이 버려야 하는 재질
  function sprite(tex, w, h, fog) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, fog: fog !== false });
    m.userData.own = true;
    const s = new THREE.Sprite(m);
    s.scale.set(w, h, 1);
    return s;
  }

  function dispose(obj) {
    obj.traverse(o => {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      const m = o.material;
      if (m && m.userData.own) { if (m.map) m.map.dispose(); m.dispose(); }
    });
    if (obj.parent) obj.parent.remove(obj);
  }

  const sky = (top, bottom) => canvas(2, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(.65, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

  // 얼굴 달린 해. mood: 'grin' | 'wink' | 'sleepy' | 'cool'
  function sun(mood) {
    const tex = canvas(256, 256, g => {
      g.translate(128, 128);
      g.lineWidth = 7;
      g.strokeStyle = '#141414';
      g.fillStyle = '#ff9d00';
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.beginPath(); g.moveTo(-18, -74); g.lineTo(0, -122); g.lineTo(18, -74); g.closePath(); g.fill(); g.stroke();
      }
      g.fillStyle = '#ffe600';
      g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#141414';
      const eye = x => { g.beginPath(); g.ellipse(x, -18, 10, 16, 0, 0, 7); g.fill(); };
      const shut = x => { g.beginPath(); g.arc(x, -22, 15, .2, Math.PI - .2); g.stroke(); };
      if (mood === 'cool') {
        g.fillRect(-60, -34, 52, 30); g.fillRect(8, -34, 52, 30); g.fillRect(-70, -34, 140, 8);
      } else if (mood === 'sleepy') { shut(-28); shut(28); }
      else { eye(-28); if (mood === 'wink') shut(28); else eye(28); }
      g.beginPath(); g.arc(0, 16, 36, .15, Math.PI - .15); g.closePath(); g.fillStyle = '#c8102e'; g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.fillRect(-12, 20, 24, 12);
      if (mood === 'sleepy') { g.fillStyle = '#141414'; g.font = 'bold 40px sans-serif'; g.fillText('z Z', 44, -44); }
    });
    return sprite(tex, 26, 26, false);
  }

  const SERIF = '"Gungsuh", "궁서", "GungSeo", "Nanum Myeongjo", serif';

  function textTexture(w, h, lines, bg, color, border) {
    return canvas(w, h, g => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.lineWidth = 14;
      g.strokeStyle = border;
      g.strokeRect(7, 7, w - 14, h - 14);
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const size = Math.floor(h / (lines.length + 1));
      g.font = `bold ${size}px ${SERIF}`;
      lines.forEach((t, i) => g.fillText(t, w / 2, h * (i + 1) / (lines.length + 1) + (lines.length > 1 ? (i ? 8 : -8) : 4), w - 44));
    });
  }

  function flat(parent, tex, w, h, x, y, z) {
    const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    m.userData.own = true;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    parent.add(p);
    return p;
  }

  // 삐뚤게 박은 팻말
  function sign(lines, x, z, tilt) {
    const g = new THREE.Group();
    cyl(g, .09, .11, 1.5, 0x8a5a2b, 0, .75, 0, .25);
    flat(g, textTexture(384, 224, lines, '#fff8dc', '#141414', '#c8102e'), 2.6, 1.5, 0, 2, .1);
    g.position.set(x, 0, z);
    g.rotation.z = tilt;
    return g;
  }

  // 두 막대 사이 현수막
  function banner(text, x, y, z, width) {
    const g = new THREE.Group();
    for (const side of [-1, 1]) cyl(g, .08, .08, y + 1, 0x777777, side * (width / 2 + .1), (y + 1) / 2, 0, .3);
    flat(g, textTexture(1024, 144, [text], '#ffe600', '#e8231a', '#0b4fd8'), width, width * 144 / 1024, 0, y, 0);
    g.position.set(x, 0, z);
    return g;
  }

  // 흰 눈알 + 까만 눈동자. 눈동자는 돌려받아서 흔든다
  function googly(parent, x, y, z, r) {
    ball(parent, r, 0xffffff, x, y, z, .18);
    return ball(parent, r * .45, 0x141414, x, y, z + r * .85);
  }

  function duckBoat() {
    const g = new THREE.Group();
    ball(g, .9, 0xffe600, 0, .35, 0, .06).scale.set(1, .6, 1.4);
    cyl(g, .22, .3, .9, 0xffe600, 0, 1.05, .9, .12);
    ball(g, .42, 0xffe600, 0, 1.65, .95, .08);
    cone(g, .2, .5, 0xff7a00, 0, 1.55, 1.45, .12).rotation.x = Math.PI / 2;
    googly(g, -.2, 1.8, 1.25, .13);
    googly(g, .2, 1.8, 1.25, .13);
    for (const side of [-1, 1]) cyl(g, .04, .04, 1, 0xffffff, side * .55, 1.1, -.3, .5);
    box(g, 1.5, .12, 1.2, 0xe8231a, 0, 1.62, -.3, .06);
    return g;
  }

  function fish(color) {
    const g = new THREE.Group();
    ball(g, .35, color, 0, 0, 0, .1).scale.set(1.6, 1, .7);
    cone(g, .28, .45, color, -.75, 0, 0, .14).rotation.z = -Math.PI / 2;
    googly(g, .3, .12, .22, .13);
    ball(g, .07, 0xe8231a, .55, -.08, .05);
    return g;
  }

  // 모자는 사람마다 다르다: 고깔 · 벙거지 · 밀짚 · 머리 위 오리
  function hat(g, kind, color) {
    if (kind === 0) { cone(g, .26, .55, color, 0, 2.45, 0, .1); ball(g, .08, 0xffffff, 0, 2.74, 0, .2); }
    else if (kind === 1) { cyl(g, .26, .33, .26, color, 0, 2.23, 0, .08); cyl(g, .48, .48, .05, color, 0, 2.11, 0, .05); }
    else if (kind === 2) { cone(g, .62, .3, 0xf0cf6a, 0, 2.27, 0, .06, 12); }
    else {
      ball(g, .18, 0xffe600, 0, 2.3, 0, .12);
      ball(g, .12, 0xffe600, 0, 2.48, .1, .14);
      cone(g, .06, .16, 0xff7a00, 0, 2.46, .26, .2).rotation.x = Math.PI / 2;
    }
  }

  function person(seed, shirt) {
    const g = new THREE.Group();
    const legs = [-.17, .17].map(x => {
      const hip = new THREE.Group();
      hip.position.set(x, .8, 0);
      cyl(hip, .12, .12, .8, 0x2d3a8a, 0, -.4, 0, .16);
      box(hip, .24, .12, .38, 0xe8231a, 0, -.76, .08, .12);
      g.add(hip);
      return hip;
    });
    cyl(g, .28, .38, .8, shirt, 0, 1.2, 0, .07);
    ball(g, .36, 0xffcf9e, 0, 1.9, 0, .07);
    const eyes = [googly(g, -.15, 1.98, .31, .12), googly(g, .15, 1.98, .31, .12)];
    ball(g, .1, 0xc8102e, 0, 1.74, .31).scale.set(1.4, .6, .5);
    hat(g, seed % 4, shirt);
    cyl(g, .025, .035, 2.2, 0x8a5a2b, .45, 1.4, .5).rotation.x = .9;
    return { group: g, legs, eyes };
  }

  function cloud(rnd) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) ball(g, 2 + rnd() * 1.8, 0xffffff, i * 2.8 - 4.2, rnd() * 1.2, rnd(), .06);
    return g;
  }

  root.Props = { mesh, box, cyl, cone, ball, canvas, sprite, flat, dispose, sky, sun, sign, banner, googly, duckBoat, fish, person, cloud };
})(this);
