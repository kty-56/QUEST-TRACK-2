// 1인칭 3D 낚시터 (Three.js r128). 물은 -z 쪽, 물가는 z = -4.
(function (root) {
  'use strict';
  const LOOK = {
    lake:      { sky: 0x9fd3f0, ground: 0x6fae55, water: 0x2f8f9d, wave: .04, trees: 40, hills: 0x4d8c57 },
    river:     { sky: 0xbfe3ff, ground: 0x8aa864, water: 0x3f9fc9, wave: .10, trees: 22, hills: 0x5b7f4a, farBank: true, rocks: 26 },
    reservoir: { sky: 0xf0b27a, ground: 0x8d8a78, water: 0x4f6f52, wave: .02, trees: 14, hills: 0x6b5a48, reeds: 90, dam: true },
    sea:       { sky: 0x6f8fd0, ground: 0x9a9a96, water: 0x1d4f86, wave: .22, trees: 0, lighthouse: true, pods: 40 }
  };
  const EYE = 1.65;

  let renderer, scene, camera, water, waterBase, bobber, line, rod;
  let yaw = 0, pitch = 0, clock = 0, phase = 'idle', look = LOOK.lake;
  const peers = new Map();

  const mat = color => new THREE.MeshLambertMaterial({ color });
  function mesh(geo, color, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    (parent || scene).add(m);
    return m;
  }
  const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
  const cyl = (rt, rb, h, c, x, y, z, p) => mesh(new THREE.CylinderGeometry(rt, rb, h, 8), c, x, y, z, p);
  const ball = (r, c, x, y, z, p) => mesh(new THREE.SphereGeometry(r, 12, 10), c, x, y, z, p);

  // 장소마다 늘 같은 모양이 나오게 하는 난수
  function seeded(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  // 글자 판: 닉네임표와 말풍선
  function board(text, fill, color, y) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.font = 'bold 48px "Malgun Gothic", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = Math.min(500, g.measureText(text).width + 40);
    g.fillStyle = fill;
    g.fillRect(256 - w / 2, 8, w, 80);
    g.fillStyle = color;
    g.fillText(text, 256, 50, 480);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    sprite.scale.set(2.8, .525, 1);
    sprite.position.y = y;
    return sprite;
  }

  function drop(sprite) {
    if (!sprite) return;
    sprite.material.map.dispose();
    sprite.material.dispose();
    sprite.parent.remove(sprite);
  }

  function person(p) {
    const g = new THREE.Group();
    const hue = parseInt(p.id.slice(-4), 36) % 360 / 360;
    const shirt = new THREE.Color().setHSL(hue, .6, .5).getHex();
    cyl(.14, .14, .8, 0x2d3a4a, -.17, .4, 0, g);
    cyl(.14, .14, .8, 0x2d3a4a, .17, .4, 0, g);
    cyl(.3, .36, .8, shirt, 0, 1.2, 0, g);
    ball(.27, 0xf0c49a, 0, 1.85, 0, g);
    ball(.04, 0x222222, -.1, 1.9, .25, g);
    ball(.04, 0x222222, .1, 1.9, .25, g);
    cyl(.18, .34, .2, shirt, 0, 2.11, 0, g);
    cyl(.02, .03, 2.2, 0x6b4a2b, .45, 1.4, .5, g).rotation.x = .9;
    g.position.set(p.x, 0, p.z);
    scene.add(g);
    return { group: g, x: p.x, z: p.z, yaw: p.yaw, nick: '', tag: null, bubble: null, until: 0 };
  }

  // 접속자 목록대로 캐릭터를 만들고, 옮기고, 지운다
  function setPeers(list) {
    const here = new Set(list.map(p => p.id));
    for (const [id, o] of peers) if (!here.has(id)) { drop(o.tag); drop(o.bubble); scene.remove(o.group); peers.delete(id); }
    for (const p of list) {
      let o = peers.get(p.id);
      if (!o) peers.set(p.id, o = person(p));
      Object.assign(o, { x: p.x, z: p.z, yaw: p.yaw });
      if (o.nick !== p.nick) {
        drop(o.tag);
        o.nick = p.nick;
        o.tag = board(p.nick, 'rgba(10,30,50,.75)', '#fff', 2.6);
        o.group.add(o.tag);
      }
    }
  }

  function bubble(id, text) {
    const o = peers.get(id);
    if (!o) return;
    drop(o.bubble);
    o.bubble = board(Array.from(text).length > 18 ? Array.from(text).slice(0, 17).join('') + '…' : text, '#fff', '#10202e', 3.2);
    o.group.add(o.bubble);
    o.until = clock + 6;
  }

  function scenery(id) {
    const rnd = seeded(id.length * 9973);
    box(60, 1, 34, look.ground, 0, -.5, 13);
    const geo = new THREE.PlaneGeometry(200, 120, 80, 48);
    geo.rotateX(-Math.PI / 2);
    water = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: look.water, shininess: 80, flatShading: true }));
    water.position.set(0, -.25, -64);
    scene.add(water);
    waterBase = geo.attributes.position.array.slice();

    for (let i = 0; i < look.trees; i++) {
      // 물을 가리지 않게 뒤쪽과 옆에만 심는다
      const side = i % 3;
      const x = side === 0 ? -30 + rnd() * 60 : (side === 1 ? -1 : 1) * (20 + rnd() * 9);
      const z = side === 0 ? 19 + rnd() * 10 : -2 + rnd() * 24;
      const h = 1.5 + rnd() * 2;
      cyl(.2, .25, h, 0x6b4a2b, x, h / 2, z);
      mesh(new THREE.ConeGeometry(1.2 + rnd(), h * 1.6, 7), 0x2f6b3a, x, h * 1.5, z);
    }
    if (look.hills) for (let i = 0; i < 9; i++) {
      const h = 10 + rnd() * 14;
      mesh(new THREE.ConeGeometry(16 + rnd() * 8, h, 6), look.hills, -100 + i * 25, h / 2 - 1, -95 - rnd() * 15);
    }
    if (look.farBank) {
      box(120, 1, 10, look.ground, 0, -.3, -34);
      for (let i = 0; i < 30; i++) mesh(new THREE.ConeGeometry(1.4, 4, 7), 0x2f6b3a, -55 + rnd() * 110, 2, -32 - rnd() * 6);
    }
    for (let i = 0; i < (look.rocks || 0); i++)
      mesh(new THREE.DodecahedronGeometry(.3 + rnd() * .8), 0x7d8288, -25 + rnd() * 50, -.1, -4 - rnd() * 2);
    for (let i = 0; i < (look.reeds || 0); i++) {
      const x = (i % 2 ? -1 : 1) * (13 + rnd() * 16);
      cyl(.03, .05, 1.2 + rnd(), 0xb5a642, x, .4, -4 - rnd() * 5);
    }
    if (look.dam) box(70, 3, 2, 0x8f9499, 0, .8, -45);
    for (let i = 0; i < (look.pods || 0); i++) {
      const g = new THREE.Group();
      for (let k = 0; k < 3; k++) cyl(.25, .4, 1.8, 0x8c8c88, 0, 0, 0, g).rotation.set(k === 1 ? 1.6 : 0, 0, k === 2 ? 1.6 : 0);
      g.position.set((i % 2 ? -1 : 1) * (6 + rnd() * 24), -.2, -4.5 - rnd() * 2);
      g.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      scene.add(g);
    }
    if (look.lighthouse) {
      cyl(1.2, 1.8, 10, 0xf4f4f4, 22, 4.5, -22);
      cyl(1.4, 1.4, 1.2, 0xd63a3a, 22, 10, -22);
      mesh(new THREE.ConeGeometry(1.5, 1.4, 8), 0xd63a3a, 22, 11.3, -22);
      box(4, 1, 20, 0x8f9499, 22, -.4, -13);
    }
  }

  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    camera = new THREE.PerspectiveCamera(70, 1, .1, 300);
    camera.rotation.order = 'YXZ';
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function load(placeId) {
    look = LOOK[placeId];
    scene = new THREE.Scene();
    scene.background = new THREE.Color(look.sky);
    scene.fog = new THREE.Fog(look.sky, 45, 140);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x446644, .85));
    const sun = new THREE.DirectionalLight(0xffffff, .55);
    sun.position.set(8, 20, 10);
    scene.add(sun);
    scenery(placeId);
    peers.clear();

    camera.position.set(Math.random() * 8 - 4, EYE, 6);
    yaw = 0; pitch = -.05;
    rod = new THREE.Group();
    cyl(.012, .03, 1.6, 0x3a2b1c, 0, .8, 0, rod);
    rod.position.set(.4, -.55, -.7);
    rod.rotation.set(-1.0, 0, .12);
    camera.add(rod);
    scene.add(camera);
    bobber = ball(.12, 0xff3b30, 0, -.15, -8);
    line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff }));
    line.frustumCulled = false;
    scene.add(line);
    setBobber('idle');
  }

  function update(dt, keys) {
    clock += dt;
    const fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    const side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (fwd || side) {
      const step = 5 * dt / Math.hypot(fwd, side);
      const p = camera.position;
      p.x += (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * step;
      p.z += (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * step;
      p.x = Math.max(-18, Math.min(18, p.x));
      p.z = Math.max(-3.4, Math.min(16, p.z));
    }
    camera.rotation.set(pitch, yaw, 0);
    const a = water.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3)
      a[i + 1] = waterBase[i + 1] + Math.sin(waterBase[i] * .5 + clock * 1.6) * look.wave + Math.cos(waterBase[i + 2] * .7 + clock) * look.wave;
    water.geometry.attributes.position.needsUpdate = true;
    const k = Math.min(1, dt * 10);
    for (const o of peers.values()) {
      o.group.position.x += (o.x - o.group.position.x) * k;
      o.group.position.z += (o.z - o.group.position.z) * k;
      o.group.rotation.y = o.yaw + Math.PI;
      if (o.bubble && clock > o.until) { drop(o.bubble); o.bubble = null; }
    }
    if (phase !== 'idle') {
      bobber.position.y = -.15 + (phase === 'bite' ? Math.sin(clock * 30) * .12 - .1 : Math.sin(clock * 3) * .03);
      camera.updateMatrixWorld();
      const tip = rod.localToWorld(new THREE.Vector3(0, 1.6, 0));
      line.geometry.setFromPoints([tip, bobber.position]);
    }
  }

  // 낚시 상태에 맞춰 찌를 보이거나 숨긴다. 던지는 순간 바라보는 쪽 물 위에 놓는다.
  function setBobber(next) {
    if (next === 'waiting' && phase !== 'waiting') {
      const x = camera.position.x - Math.sin(yaw) * 7;
      bobber.position.set(Math.max(-25, Math.min(25, x)), -.15, -8);
    }
    phase = next === 'waiting' || next === 'bite' || next === 'reeling' ? next : 'idle';
    bobber.visible = line.visible = phase !== 'idle';
  }

  function turn(dx, dy) {
    yaw -= dx * .0025;
    pitch = Math.max(-1.2, Math.min(1.2, pitch - dy * .0025));
  }

  root.World = {
    init, load, update, look: turn, setBobber, setPeers, bubble,
    nearWater: () => camera.position.z < 2,
    position: () => ({ x: camera.position.x, z: camera.position.z, yaw }),
    peerCount: () => peers.size,
    render: () => scene && renderer.render(scene, camera)
  };
})(this);
