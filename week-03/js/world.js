// 1인칭 3D 낚시터 (Three.js r128). 물은 -z 쪽, 물가는 z = -4.
(function (root) {
  'use strict';
  const LOOK = {
    lake: { sky: ['#2f9bff', '#d8f3ff'], fog: 0xd8f3ff, ground: 0x7ed321, water: '#12b5c9', wave: .05, sun: 'grin',
      trees: 34, hills: 0x3fae5a, ducks: 3, banner: '★ 제1회 동네 낚시왕 선발대회 ★',
      signs: [['낚시 금지', '(아님)'], ['오리배 30분', '5,000원']] },
    river: { sky: ['#36c5f0', '#fff6c2'], fog: 0xfff6c2, ground: 0x9ccc3c, water: '#1e9be0', wave: .10, sun: 'wink',
      trees: 20, hills: 0x6aa84f, farBank: true, rocks: 22, ducks: 1, banner: '♨ 물 좋고 고기 좋은 강 ♨',
      signs: [['물이 흐름', '진짜로'], ['메기 조심', '수염 있음']] },
    reservoir: { sky: ['#ff5f6d', '#ffd27a'], fog: 0xffd27a, ground: 0xd9a441, water: '#4f9e58', wave: .025, sun: 'sleepy',
      trees: 14, hills: 0xb0603a, reeds: 90, dam: true, ducks: 2, banner: '◆ 월척 기원 · 대박 나세요 ◆',
      signs: [['수영 금지', '(진지함)'], ['잉어빵 팜', '(잉어 아님)']] },
    sea: { sky: ['#1450d8', '#9fe8ff'], fog: 0x9fe8ff, ground: 0xf2d08a, water: '#0b5fd0', wave: .24, sun: 'cool',
      trees: 0, lighthouse: true, pods: 36, ducks: 1, shark: true, banner: '※ 상어는 연출입니다 ※',
      signs: [['상어 조심', '^^'], ['방파제 위', '춤 금지']] }
  };
  const EYE = 1.65;

  let renderer, scene, camera, water, waterBase, foam, bobber, alarm, line, rod;
  let yaw = 0, pitch = 0, clock = 0, phase = 'idle', look = LOOK.lake;
  let clouds = [], ducks = [], fins = null, leapers = [], nextLeap = 2, sunSprite;
  const peers = new Map();

  // 장소마다 늘 같은 모양이 나오게 하는 난수
  function seeded(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  // 닉네임표(노란 팻말)와 말풍선(꼬리 달린 흰 풍선)
  function board(text, speech, y) {
    const tex = Props.canvas(512, 128, g => {
      g.font = 'bold 48px "Black Han Sans", "Malgun Gothic", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = Math.min(496, g.measureText(text).width + 48);
      g.fillStyle = speech ? '#fff' : '#ffe600';
      g.strokeStyle = '#141414';
      g.lineWidth = 8;
      g.fillRect(256 - w / 2, 6, w, 80);
      g.strokeRect(256 - w / 2, 6, w, 80);
      if (speech) {
        g.beginPath(); g.moveTo(236, 86); g.lineTo(250, 122); g.lineTo(282, 86); g.fill(); g.stroke();
        g.fillRect(232, 76, 56, 12);
      }
      g.fillStyle = '#141414';
      g.fillText(text, 256, 49, 468);
    });
    const s = Props.sprite(tex, 2.8, .7);
    s.position.y = y;
    return s;
  }

  function person(p) {
    const n = parseInt(p.id.slice(-4), 36);
    const shirt = new THREE.Color().setHSL(n % 12 / 12, .85, .55).getHex();
    const body = Props.person(n, shirt);
    body.group.position.set(p.x, 0, p.z);
    scene.add(body.group);
    return Object.assign(body, { x: p.x, z: p.z, yaw: p.yaw, nick: '', tag: null, bubble: null, until: 0, stride: 0 });
  }

  // 접속자 목록대로 캐릭터를 만들고, 옮기고, 지운다
  function setPeers(list) {
    const here = new Set(list.map(p => p.id));
    for (const [id, o] of peers) if (!here.has(id)) { Props.dispose(o.group); peers.delete(id); }
    for (const p of list) {
      let o = peers.get(p.id);
      if (!o) peers.set(p.id, o = person(p));
      Object.assign(o, { x: p.x, z: p.z, yaw: p.yaw });
      if (o.nick !== p.nick) {
        if (o.tag) Props.dispose(o.tag);
        o.nick = p.nick;
        o.tag = board(p.nick, false, 3.05);
        o.group.add(o.tag);
      }
    }
  }

  function bubble(id, text) {
    const o = peers.get(id);
    if (!o) return;
    if (o.bubble) Props.dispose(o.bubble);
    const chars = Array.from(text);
    o.bubble = board(chars.length > 18 ? chars.slice(0, 17).join('') + '…' : text, true, 3.75);
    o.group.add(o.bubble);
    o.until = clock + 6;
  }

  function makeWater() {
    foam = Props.canvas(256, 256, g => {
      g.fillStyle = look.water;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (const [x, y] of [[20, 40], [150, 90], [60, 160], [180, 215]]) {
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 16, y - 14, x + 32, y); g.quadraticCurveTo(x + 48, y + 14, x + 64, y); g.stroke();
      }
    });
    foam.wrapS = foam.wrapT = THREE.RepeatWrapping;
    foam.repeat.set(30, 18);
    const geo = new THREE.PlaneGeometry(200, 120, 80, 48);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.MeshLambertMaterial({ map: foam, emissive: 0x222222 });
    m.userData.own = true;
    water = new THREE.Mesh(geo, m);
    water.position.set(0, -.25, -64);
    scene.add(water);
    waterBase = geo.attributes.position.array.slice();
  }

  function scenery() {
    const P = Props, rnd = seeded(look.banner.length * 9973);
    const spread = (a, b) => a + rnd() * (b - a);
    const leaf = [0x2fa84f, 0x58c322, 0x1f8a5b];
    P.box(scene, 60, 1, 34, look.ground, 0, -.5, 13);
    makeWater();

    for (let i = 0; i < look.trees; i++) {
      // 물을 가리지 않게 뒤쪽과 옆에만 심는다
      const side = i % 3;
      const x = side === 0 ? spread(-30, 30) : (side === 1 ? -1 : 1) * spread(20, 29);
      const z = side === 0 ? spread(19, 29) : spread(-2, 22);
      const h = spread(1.5, 3.2);
      P.cyl(scene, .2, .28, h, 0x8a5a2b, x, h / 2, z, .14);
      if (i % 2) P.ball(scene, h * .65, leaf[i % 3], x, h * 1.35, z, .06);
      else P.cone(scene, h * .7, h * 1.6, leaf[i % 3], x, h * 1.5, z, .06);
    }
    for (let i = 0; i < 70; i++)
      P.cone(scene, .09, spread(.2, .45), 0x3f9b1f, spread(-22, 22), .15, spread(-2.5, 18), 0, 4);
    for (let i = 0; i < 26; i++) {
      const x = spread(-20, 20), z = spread(-2, 16);
      P.cyl(scene, .015, .015, .24, 0x3f9b1f, x, .12, z);
      P.ball(scene, .08, [0xff4d8d, 0xffffff, 0xffe600, 0xe8231a][i % 4], x, .28, z);
    }
    if (look.hills) for (let i = 0; i < 9; i++) {
      const h = spread(10, 24), x = -100 + i * 25, z = -spread(95, 110);
      P.cone(scene, spread(16, 24), h, look.hills, x, h / 2 - 1, z, .025, 7);
      if (h > 18) P.cone(scene, 5, h * .24, 0xffffff, x, h * .9, z + 1.5, 0, 7);
    }
    if (look.farBank) {
      P.box(scene, 120, 1, 10, look.ground, 0, -.3, -34);
      for (let i = 0; i < 26; i++) P.ball(scene, spread(1, 2.2), leaf[i % 3], spread(-55, 55), 1.4, -spread(32, 38), .06);
    }
    for (let i = 0; i < (look.rocks || 0); i++)
      P.mesh(scene, new THREE.DodecahedronGeometry(spread(.3, 1.1)), 0x9aa3ad, spread(-25, 25), -.1, -spread(4, 6), .08);
    for (let i = 0; i < (look.reeds || 0); i++) {
      const x = (i % 2 ? -1 : 1) * spread(13, 29), z = -spread(4, 9), h = spread(1.2, 2.2);
      P.cyl(scene, .03, .05, h, 0x8aa02c, x, h / 2 - .4, z);
      if (i % 3 === 0) P.cyl(scene, .09, .09, .4, 0x7a4a1e, x, h - .4, z);
    }
    if (look.dam) P.box(scene, 70, 3, 2, 0xc9c2b4, 0, .8, -45, .02);
    for (let i = 0; i < (look.pods || 0); i++) {
      const g = new THREE.Group();
      for (let k = 0; k < 3; k++) P.cyl(g, .25, .4, 1.8, 0xb8b8b0, 0, 0, 0, i % 3 ? 0 : .12).rotation.set(k === 1 ? 1.6 : 0, 0, k === 2 ? 1.6 : 0);
      g.position.set((i % 2 ? -1 : 1) * spread(6, 30), -.2, -spread(4.5, 6.5));
      g.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      scene.add(g);
    }
    if (look.lighthouse) {
      for (let i = 0; i < 5; i++) P.cyl(scene, 1.7 - i * .14, 1.84 - i * .14, 2, i % 2 ? 0xe8231a : 0xffffff, 22, .5 + i * 2, -22, .05);
      P.cyl(scene, 1.4, 1.4, 1.2, 0xffe600, 22, 10.1, -22, .06);
      P.cone(scene, 1.6, 1.5, 0xe8231a, 22, 11.4, -22, .08);
      P.box(scene, 4, 1, 20, 0xc9c2b4, 22, -.4, -13, .02);
    }

    scene.add(P.sign(look.signs[0], -8.5, -2.6, .07), P.sign(look.signs[1], 9.5, -1.8, -.09));
    scene.add(P.banner(look.banner, -3, 5.2, -9, 9));

    sunSprite = P.sun(look.sun);
    sunSprite.position.set(34, 30, -110);
    scene.add(sunSprite);
    clouds = [];
    for (let i = 0; i < 6; i++) {
      const c = P.cloud(rnd);
      c.position.set(-90 + i * 34, spread(22, 38), -spread(70, 100));
      scene.add(c);
      clouds.push(c);
    }
    ducks = [];
    for (let i = 0; i < look.ducks; i++) {
      const d = P.duckBoat();
      scene.add(d);
      ducks.push({ group: d, cx: -13 + i * 13, cz: -17 - (i % 2) * 8, r: 3 + i, speed: .12 + i * .04, at: i * 2 });
    }
    fins = null;
    if (look.shark) {
      fins = new THREE.Group();
      P.cone(fins, .55, 1.3, 0x5b6b7a, 0, .4, 0, .12, 4).scale.z = .25;
      scene.add(fins);
    }
    leapers = [];
    nextLeap = clock + 1.5;
  }

  // 물에서 튀어오르는 왕눈 물고기
  function leap(x, z) {
    const colors = [0xff7a00, 0x8fd3ff, 0xff4d8d, 0xc0c0c0, 0x7ed321];
    const f = Props.fish(colors[Math.floor(Math.random() * colors.length)]);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.6, .8, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }));
    ring.material.userData.own = true;
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, .05, z);
    scene.add(f, ring);
    leapers.push({ f, ring, x, z, t: 0, dir: Math.random() < .5 ? -1 : 1 });
  }

  function animate(dt) {
    for (const c of clouds) { c.position.x += dt * .8; if (c.position.x > 110) c.position.x = -110; }
    sunSprite.material.rotation = Math.sin(clock * .8) * .18;
    for (const d of ducks) {
      const a = d.at + clock * d.speed;
      d.group.position.set(d.cx + Math.cos(a) * d.r, Math.sin(clock * 2 + d.at) * .08 - .2, d.cz + Math.sin(a) * d.r);
      d.group.rotation.y = -a;
      d.group.rotation.z = Math.sin(clock * 1.7 + d.at) * .06;
    }
    if (fins) {
      const a = clock * .45;
      fins.position.set(Math.cos(a) * 9, -.2, -16 + Math.sin(a) * 4);
      fins.rotation.y = Math.atan2(-Math.sin(a) * 9, Math.cos(a) * 4);
    }
    if (clock > nextLeap) {
      nextLeap = clock + 2.5 + Math.random() * 4;
      leap(Math.random() * 28 - 14, -9 - Math.random() * 13);
    }
    for (let i = leapers.length - 1; i >= 0; i--) {
      const o = leapers[i];
      o.t += dt / 1.2;
      o.f.position.set(o.x + o.dir * (o.t - .5) * 3, Math.sin(Math.PI * Math.min(1, o.t)) * 3 - .4, o.z);
      o.f.rotation.set(0, o.dir > 0 ? 0 : Math.PI, Math.cos(Math.PI * o.t) * 1.2);
      o.ring.scale.setScalar(1 + o.t * 2);
      o.ring.material.opacity = Math.max(0, 1 - o.t);
      if (o.t >= 1) { Props.dispose(o.f); Props.dispose(o.ring); leapers.splice(i, 1); }
    }
  }

  function makeTackle() {
    const P = Props;
    if (rod) camera.remove(rod);
    rod = new THREE.Group();
    P.cyl(rod, .012, .03, 1.6, 0xffe600, 0, .8, 0);
    for (const y of [.35, .7, 1.05]) P.cyl(rod, .028, .028, .05, 0x141414, 0, y, 0);
    P.cyl(rod, .04, .04, .24, 0xe8231a, 0, .08, 0);
    P.mesh(rod, new THREE.TorusGeometry(.07, .025, 8, 14), 0x0b4fd8, -.06, .24, 0);
    rod.position.set(.4, -.55, -.7);
    rod.rotation.set(-1.0, 0, .12);
    camera.add(rod);

    bobber = new THREE.Group();
    P.mesh(bobber, new THREE.SphereGeometry(.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8231a, 0, 0, 0, .14);
    P.mesh(bobber, new THREE.SphereGeometry(.16, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xffffff, 0, 0, 0, .14);
    alarm = P.sprite(P.canvas(128, 128, g => {
      g.font = '900 120px "Black Han Sans", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 16;
      g.strokeStyle = '#141414';
      g.strokeText('!', 64, 66);
      g.fillStyle = '#ffe600';
      g.fillText('!', 64, 66);
    }), 1.3, 1.3);
    alarm.position.y = 1;
    bobber.add(alarm);
    scene.add(bobber);
    line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff }));
    line.frustumCulled = false;
    scene.add(line);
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
    camera.fov = camera.aspect < 1 ? 82 : 70; // 세로 화면에서도 양옆이 보이게
    camera.updateProjectionMatrix();
  }

  function load(placeId) {
    if (scene) { scene.remove(camera); Props.dispose(scene); }
    look = LOOK[placeId];
    scene = new THREE.Scene();
    scene.background = Props.sky(look.sky[0], look.sky[1]);
    scene.fog = new THREE.Fog(look.fog, 55, 170);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x777766, .5));
    const light = new THREE.DirectionalLight(0xffffff, .42);
    light.position.set(8, 20, 10);
    scene.add(light);
    scenery();
    peers.clear();

    camera.position.set(Math.random() * 8 - 4, EYE, 6);
    yaw = 0; pitch = -.02;
    makeTackle();
    scene.add(camera);
    phase = 'idle';
    setBobber('idle');
  }

  // move: { fwd, side } 각각 -1..1
  function update(dt, move) {
    clock += dt;
    const { fwd, side } = move;
    if (fwd || side) {
      const step = 5 * dt;
      const p = camera.position;
      p.x += (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * step;
      p.z += (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * step;
      p.x = Math.max(-18, Math.min(18, p.x));
      p.z = Math.max(-3.4, Math.min(16, p.z));
    }
    // 걸을 때 머리가 통통 튄다
    camera.position.y = EYE + (fwd || side ? Math.abs(Math.sin(clock * 9)) * .07 : 0);
    camera.rotation.set(pitch, yaw, 0);

    const a = water.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3)
      a[i + 1] = waterBase[i + 1] + Math.sin(waterBase[i] * .5 + clock * 1.6) * look.wave + Math.cos(waterBase[i + 2] * .7 + clock) * look.wave;
    water.geometry.attributes.position.needsUpdate = true;
    foam.offset.set(clock * .02, Math.sin(clock * .5) * .03);

    const k = Math.min(1, dt * 10);
    for (const o of peers.values()) {
      const p = o.group.position;
      const walking = Math.hypot(o.x - p.x, o.z - p.z) > .08;
      p.x += (o.x - p.x) * k;
      p.z += (o.z - p.z) * k;
      o.stride = walking ? o.stride + dt * 11 : 0;
      o.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(o.stride + i * Math.PI) * .7; });
      p.y = walking ? Math.abs(Math.sin(o.stride)) * .12 : 0;
      // 눈동자가 따로 논다
      o.eyes.forEach((eye, i) => { eye.position.x = (i ? .15 : -.15) + Math.sin(clock * (3 + i) + i * 2) * .035; });
      o.group.rotation.y = o.yaw + Math.PI;
      if (o.bubble && clock > o.until) { Props.dispose(o.bubble); o.bubble = null; }
    }
    animate(dt);
    if (phase !== 'idle') {
      const bite = phase === 'bite';
      bobber.position.y = -.1 + (bite ? Math.sin(clock * 30) * .14 - .12 : Math.sin(clock * 3) * .04);
      alarm.visible = bite;
      alarm.scale.setScalar(1.3 + Math.sin(clock * 20) * .3);
      camera.updateMatrixWorld();
      const tip = rod.localToWorld(new THREE.Vector3(0, 1.6, 0));
      line.geometry.setFromPoints([tip, bobber.position]);
    }
  }

  // 낚시 상태에 맞춰 찌를 보이거나 숨긴다. 던지는 순간 바라보는 쪽 물 위에 놓는다.
  function setBobber(next) {
    if (next === 'waiting' && phase !== 'waiting') {
      const x = camera.position.x - Math.sin(yaw) * 7;
      bobber.position.set(Math.max(-25, Math.min(25, x)), -.1, -8);
    }
    if (next === 'caught' && phase === 'reeling') leap(bobber.position.x, bobber.position.z);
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
