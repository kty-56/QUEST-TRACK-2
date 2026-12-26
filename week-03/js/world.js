// 1인칭 낚시터 (Three.js r128). 물은 -z 쪽, 걸을 수 있는 물가는 z >= -3.4 와 부두.
(function (root) {
  'use strict';
  const PI = Math.PI, EYE = 1.65, LAND = .25, DECK = .46;

  const PLACES = {
    lake: {
      water: { deep: '#123f4f', shallow: '#3f8f85', amp: .022, flow: [0, 0] },
      grass: ['#6c9a45', '#59883a', '#86ab50'], sand: '#c2ad7c', bed: '#3d4f3c',
      pines: [['#2b5537', '#346340', '#40724a'], ['#335c42', '#3f6d4d', '#4b7d57']], pineShare: .65,
      leaves: [['#578c3f', '#6ea247'], ['#47793b', '#619145']],
      ranges: [[215, 62, '#55717a', .5, 40], [165, 34, '#3d5f55', .34, 99], [125, 15, '#335239', .16, 99]],
      reeds: 110, lilies: 80, trees: 360, boat: '#3f6f8f', cabin: [-27, 9, .7]
    },
    river: {
      water: { deep: '#1f525a', shallow: '#5da393', amp: .03, flow: [.75, .05] },
      grass: ['#8f9a45', '#7d8a38', '#aaa64e'], sand: '#bfae8a', bed: '#4a5646',
      pines: [['#3b5f3c', '#487047', '#558052']], pineShare: .25,
      leaves: [['#d9822b', '#eaa23a'], ['#bf4a2e', '#d9632f'], ['#d6ae35', '#e9c94e'], ['#6b8f3a', '#81a646']],
      ranges: [[210, 56, '#6b6f86', .5, 99], [155, 28, '#72624f', .32, 99], [118, 13, '#6a5a38', .14, 99]],
      reeds: 70, lilies: 0, trees: 330, boat: '#8a4f3a', farBank: true, stones: 26, bridge: true
    },
    reservoir: {
      water: { deep: '#2e4a37', shallow: '#73905f', amp: .012, flow: [0, 0] },
      grass: ['#ab9a4e', '#948a40', '#c1aa5b'], sand: '#b59f74', bed: '#44492f',
      pines: [['#4c6238', '#5a7141', '#69804b']], pineShare: .15,
      leaves: [['#e2a1b6', '#f0bccb'], ['#7c9a47', '#93ae55'], ['#8f9e48', '#a8b458']],
      ranges: [[210, 40, '#8a6f75', .5, 99], [150, 20, '#7a6248', .3, 99]],
      reeds: 420, lilies: 110, trees: 260, boat: '#5d6d45', dam: true, cabin: [29, 11, -.8]
    },
    sea: {
      water: { deep: '#0b4368', shallow: '#32aaa6', amp: .15, flow: [.1, .3] },
      grass: ['#9ba45a', '#87944c', '#b3ae66'], sand: '#d2b981', bed: '#6d7a62',
      pines: [['#33603f', '#3f704a', '#4c8056']], pineShare: 1,
      leaves: [['#5b8a45', '#70a04e']],
      ranges: [[230, 20, '#4a6a80', .55, 99, true]],
      reeds: 0, lilies: 0, trees: 110, beach: true, lighthouse: [33, -27], sailboat: true, breakwater: true
    }
  };

  let renderer, camera, quality = 'high', clip, clock = 0;
  let scene, place, cfg, sky, water, sunLight, hemi, mountains = [];
  let yaw = 0, pitch = 0, shake = 0, baseFov = 70;
  let rod, rodParts, rodColor = '', bobber, bobberTop, line, alarm, marker;
  let target = { x: 0, z: -12 }, hookDist = 10, phase = 'idle', flightFrom;
  let drops, rain, flies, birds = [], shadows = [], fire, lamps = [], glows = [], windows, beam, floaters = [], leapers = [], nextLeap = 3;
  let lawn, post = null, frames = 0, scale = 1, crowns = [], mist = [], skyState;
  const peers = new Map();

  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wave = (x, z) => Math.sin(x * .11) * Math.cos(z * .13) * .5 + Math.sin(x * .23 + z * .17) * .25 + .75;

  // 만 모양: 앞쪽은 트여 있고 멀어질수록 넓어진다
  const coast = z => 31 + (-3.6 - z) * .7 + Math.sin(z * .16) * 3;

  function height(x, z) {
    const out = -1.6 - z + Math.sin(x * .35) * .35 + Math.sin(x * .9 + 1) * .15, side = Math.abs(x) - coast(z);
    const far = cfg.farBank ? -37 + Math.sin(x * .09) * 2.5 - z : -1;
    if (out > 0 && side < 0 && far <= 0) {
      const d = Math.min(out, -side * 1.5);
      return Math.max(-1.6, LAND - (d < 2 ? d * .16 : .32 + (d - 2) * .5)); // 완만하게 잠기다가 깊어진다
    }
    let rise = Math.max(0, z - 20) * .2 + Math.max(0, Math.abs(x) - 23) * .11;
    if (far > 0) rise = far * .16;
    else if (out > 0) rise = Math.min(rise, Math.max(0, side) * .28);
    return LAND + Math.min(rise, 13) * wave(x, z) + (rise > .2 ? wave(x * 3, z * 3) * Math.min(1, rise) * .5 : 0);
  }

  // ---- 땅 ----
  // 색의 결은 화면 점마다 계산한다: 풀밭 얼룩, 모래 알갱이와 물결 자국, 젖은 모래, 물속 빛무늬
  function groundMaterial() {
    const m = Props.lit();
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: Props.wind, uSand: { value: new THREE.Color(cfg.sand) }, uBed: { value: new THREE.Color(cfg.bed) } });
      s.vertexShader = 'attribute float sandy; varying float vSandy; varying vec3 vAt;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSandy = sandy; vAt = position;');
      s.fragmentShader = `uniform float uTime; uniform vec3 uSand, uBed; varying float vSandy; varying vec3 vAt;
        float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gp = vAt.xz;
        float n1 = gNoise(gp * 0.55), n2 = gNoise(gp * 2.3 + 7.0), n3 = gNoise(gp * 9.0), n4 = gNoise(gp * 34.0);
        float fade = clamp(1.0 - length(vViewPositionG) / 45.0, 0.0, 1.0);
        float rise = gNoise(gp * 9.0 + vec2(0.35, -0.25)) - n3;
        vec3 turf = diffuseColor.rgb * (0.78 + n1 * 0.3 + n2 * 0.16 + (n3 - 0.5) * 0.3 * fade + (n4 - 0.5) * 0.24 * fade + rise * 0.3 * fade);
        turf = mix(turf, turf * vec3(1.16, 1.02, 0.7), smoothstep(0.55, 0.85, n2) * 0.45);
        float ridge = sin(gp.y * 9.0 + sin(gp.x * 0.9) * 1.6 + n1 * 5.0) * 0.5 + 0.5;
        vec3 sand = uSand * (0.84 + n1 * 0.14 + (n4 - 0.5) * 0.16 * fade + ridge * 0.05 * fade + (n3 - 0.5) * 0.1 * fade);
        sand = mix(sand, sand * 0.55, smoothstep(0.93, 0.99, gNoise(gp * 17.0)) * fade);
        sand *= mix(0.6, 1.0, smoothstep(0.03, 0.12, vAt.y + (n2 - 0.5) * 0.05)); // 젖은 모래
        float edge = smoothstep(0.44, 0.56, vSandy + (n2 - 0.5) * 0.5 + (n3 - 0.5) * 0.3);
        vec3 ground = mix(turf, sand, edge);
        float under = smoothstep(0.12, -0.5, vAt.y);
        vec2 cp = gp * 1.5 + vec2(sin(uTime * 0.7 + gp.y), cos(uTime * 0.6 + gp.x)) * 0.25;
        float ca = pow(1.0 - abs(gNoise(cp + uTime * 0.22) - gNoise(cp * 1.3 - uTime * 0.19)), 9.0);
        ground = mix(ground, uBed * (0.85 + n2 * 0.4), under) + vec3(0.5, 0.6, 0.5) * ca * 0.38 * smoothstep(0.02, -0.12, vAt.y);
        diffuseColor.rgb = ground;`);
      s.vertexShader = 'varying vec3 vViewPositionG;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vViewPositionG = mvPosition.xyz;');
      s.fragmentShader = 'varying vec3 vViewPositionG;\n' + s.fragmentShader;
    };
    return m;
  }

  function terrain() {
    const geo = new THREE.PlaneGeometry(2, 2, quality === 'high' ? 200 : 120, quality === 'high' ? 170 : 100);
    geo.rotateX(-PI / 2);
    const p = geo.attributes.position.array, col = new Float32Array(p.length), sandy = new Float32Array(p.length / 3);
    const c = new THREE.Color(), grass = cfg.grass.map(g => new THREE.Color(g));
    const spread = (v, r) => Math.sign(v) * (Math.abs(v) * .3 + Math.pow(Math.abs(v), 2.4) * .7) * r; // 발밑은 촘촘하게
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] = spread(p[i], 100), z = p[i + 2] = spread(p[i + 2], 75) + 1, y = p[i + 1] = height(x, z);
      const n = Math.sin(x * .17 + Math.sin(z * .13) * 2) + Math.sin(z * .21 - x * .07);
      c.copy(grass[0]).lerp(grass[n > 0 ? 2 : 1], Math.min(1, Math.abs(n) * .7));
      if (y > 3) c.lerp(grass[1], .6).multiplyScalar(.88);
      c.toArray(col, i);
      const shore = 1 - Math.max(0, Math.min(1, (z + 1.7) / 1.3));
      let s = y < LAND + .3 ? Math.max(shore, y < LAND - .04 ? 1 : 0) : 0;
      if (cfg.beach && y < 2.4) s = Math.max(s, 1 - Math.max(0, Math.min(1, (z - 12) / 4)));
      if (z < 24 && z > -3) s = Math.max(s, .8 * (1 - Math.max(0, Math.min(1, (Math.abs(x - Math.sin(z * .21) * 1.6 - (z < 1 ? (1 - z) * 1.5 : 0)) - .35) / 1.1)))); // 오솔길
      sandy[i / 3] = s;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('sandy', new THREE.BufferAttribute(sandy, 1));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, groundMaterial());
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ---- 먼 산 ----
  function range([radius, tall, color, haze, snow, gaps], seed) {
    const n = 260, pos = [], shade = [];
    const ridge = (a, f, s) => 1 - Math.abs(Math.sin(a * f + s));
    const h = i => {
      const a = i / n * PI * 2;
      let v = .5 * ridge(a, 4, seed) + .32 * ridge(a, 9, seed * 2.3) + .18 * ridge(a, 23, seed * 4.1) + Math.sin(i * 7.7 + seed) * .025;
      if (gaps) v = Math.max(0, Math.sin(a * 3 + seed) - .55) * 2.2 * (.5 + v);
      return tall * Math.max(.03, v - .12);
    };
    for (let i = 0; i < n; i++) {
      const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2, h0 = h(i), h1 = h((i + 1) % n);
      const at = (a, y, r) => [Math.sin(a) * r, y, Math.cos(a) * r];
      const lit = 1 + Math.max(-.16, Math.min(.16, (h1 - h0) * .09));
      // 봉우리가 앞뒤로 조금 들쭉날쭉해야 덩어리처럼 보인다
      const top0 = at(a0, h0, radius + h0 * .25), top1 = at(a1, h1, radius + h1 * .25);
      const low0 = at(a0, -4, radius - tall * .3), low1 = at(a1, -4, radius - tall * .3);
      pos.push(...low0, ...low1, ...top0, ...top0, ...low1, ...top1);
      for (const s of [lit, lit, lit * 1.05, lit * 1.05, lit, lit * 1.05]) shade.push(s);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
    const uniforms = { base: { value: new THREE.Color(color) }, haze: { value: new THREE.Color() }, amount: { value: haze }, light: { value: 1 }, snow: { value: snow } };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide,
      vertexShader: `attribute float shade; varying float vShade; varying float vY;
        void main() { vShade = shade; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 base, haze; uniform float amount, light, snow; varying float vShade; varying float vY;
        void main() {
          vec3 col = base * vShade;
          col = mix(col, vec3(0.93, 0.95, 0.99) * vShade, smoothstep(snow - 2.0, snow + 3.0, vY + (vShade - 1.0) * 30.0));
          col *= light;
          col = mix(col, haze, clamp(amount + (1.0 - smoothstep(-1.0, 16.0, vY)) * 0.3, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`
    }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    mountains.push(uniforms);
  }

  // ---- 건너편 물가의 숲 ----
  function farShore(rnd) {
    const land = new THREE.Mesh(new THREE.RingGeometry(106, 165, 120, 1), new THREE.MeshLambertMaterial({ color: new THREE.Color(cfg.grass[1]).multiplyScalar(.7) }));
    land.rotation.x = -PI / 2;
    land.position.y = .22;
    scene.add(land);
    const kinds = cfg.pines.map(c => ({ geo: Props.pine(...c), list: [] }))
      .concat(cfg.pineShare < .5 ? cfg.leaves.map(c => ({ geo: Props.broad(...c, 0), list: [] })) : []);
    for (let i = 0; i < (quality === 'high' ? 760 : 260); i++) {
      const a = rnd() * PI * 2, r = 107 + Math.pow(rnd(), 1.5) * 16;
      kinds[Math.floor(rnd() * kinds.length)].list.push({ x: Math.sin(a) * r, y: -.1, z: Math.cos(a) * r, s: 1.3 + rnd() * 1.5, h: .9 + rnd() * .5, ry: rnd() * 7 });
    }
    for (const k of kinds) if (k.list.length) scene.add(Props.scatter(k.geo, Props.lit(), k.list));
  }

  // ---- 나무·풀·바위 ----
  const pickOf = (list, rnd) => list[Math.floor(rnd() * list.length)];
  const inWater = (x, z) => height(x, z) < 0;

  function plants(rnd) {
    const P = Props, low = quality !== 'high', span = (a, b) => a + rnd() * (b - a);
    const sway = P.sway(.02, 1.2);
    const pines = cfg.pines.map(c => ({ geo: P.pine(...c), list: [] }));
    const broads = cfg.leaves.map(c => ({ geo: P.broad(...c), list: [] }));
    const near = (x, z, p, r) => p && Math.hypot(x - p[0], z - p[1]) < r;
    let placed = 0;
    for (let i = 0; i < 2600 && placed < cfg.trees * (low ? .5 : 1); i++) {
      const x = span(-88, 88), z = span(-58, 74), y = height(x, z);
      const onSide = Math.abs(x) > 22 + rnd() * 3, behind = z > (cfg.beach ? 22 : 19) + rnd() * 4, farBank = cfg.farBank && z < -40;
      if (y < .2 || !(onSide || behind || farBank)) continue;
      if (near(x, z, cfg.cabin, 6) || near(x, z, cfg.lighthouse, 9) || (cfg.bridge && Math.abs(x - 40) < 3 && z < 0)) continue;
      const kind = rnd() < cfg.pineShare ? pickOf(pines, rnd) : pickOf(broads, rnd);
      kind.list.push({ x, y: y - .15, z, s: span(.85, 1.75), h: span(.85, 1.25), ry: rnd() * 7 });
      placed++;
    }
    for (const k of pines.concat(broads)) if (k.list.length) scene.add(P.scatter(k.geo, sway, k.list, !low));

    const bushes = [], rocks = [], flowers = [], grass = [], reeds = [], lilies = [];
    for (let i = 0; i < 160; i++) {
      const x = span(-45, 45), z = span(-3, 40), y = height(x, z);
      if (y < .2 || (Math.abs(x) < 14 && z < 18) || near(x, z, cfg.cabin, 4)) continue;
      bushes.push({ x, y: y - .08, z, s: span(.5, 1.3), ry: rnd() * 7 });
    }
    for (let i = 0; i < 90; i++) {
      // 물가를 따라
      const edge = i < 60;
      const x = edge ? (rnd() < .5 ? -1 : 1) * span(7.5, 30) : span(-34, 34), z = edge ? span(-5.2, -3) : span(-2, 30);
      if (Math.abs(x - Controls.DOCK.x) < 2.2 || (Math.abs(x) < 9 && z > -2 && z < 17)) continue;
      rocks.push({ x, y: Math.max(height(x, z), -.15) - .02, z, s: span(.14, edge ? .6 : .45), ry: rnd() * 7 });
    }
    const flowerColors = ['#fbf6e8', '#f3d04e', '#ee8fb0', '#a993e0', '#f08a50'];
    for (let i = 0; i < (low ? 110 : 340); i++) {
      const x = span(-24, 24), z = span(-2.6, 24);
      if (height(x, z) < .2 || (cfg.beach && z < 14) || Math.abs(x - Math.sin(z * .21) * 1.6) < 1.2) continue;
      flowers.push({ x, y: height(x, z), z, s: span(.55, 1), ry: rnd() * 7, c: pickOf(flowerColors, rnd) });
    }
    for (let i = 0; i < (low ? 3200 : 17000); i++) {
      const x = span(-1, 1), z = -2.7 + Math.pow(rnd(), 1.35) * 30;
      grassAt(Math.sign(x) * Math.pow(Math.abs(x), 1.25) * 27, z);
    }
    function grassAt(x, z) {
      const y = height(x, z);
      if (y < .2 || (cfg.beach && z < 14) || Math.abs(x - Math.sin(z * .21) * 1.6) < .9 || Math.hypot(x + 6.5, z - 3) < 1.5 || (z < -1.7 && rnd() < .6)) return;
      // 무리 지어 길고 짧게
      const thick = .5 + .5 * Math.sin(x * .9 + Math.sin(z * .7) * 2) * Math.sin(z * .8 + 1);
      grass.push({ x, y: y - .02, z, s: .13 + thick * .2 + rnd() * .1, ry: rnd() * 7, c: pickOf(cfg.grass, rnd) });
    }
    for (let i = 0; i < cfg.reeds * (low ? .45 : 1); i += 7) {
      let x = (rnd() < .5 ? -1 : 1) * span(8, 30), z = span(-6.4, -3.6);
      if (i % 3 === 0 && cfg.reeds > 300) z = span(-12, -5), x = (x < 0 ? -1 : 1) * span(15, 34);
      if (Math.abs(x - Controls.DOCK.x) < 3) continue;
      for (let k = 0; k < 7; k++) reeds.push({ x: x + span(-.8, .8), y: -.3, z: z + span(-.6, .6), s: span(.6, 1.15), ry: rnd() * 7 });
    }
    for (let i = 0; i < cfg.lilies * (low ? .5 : 1); i += 8) {
      const x = i % 16 ? span(-22, -8) : span(11, 24), z = span(-15, -7);
      for (let k = 0; k < 8; k++) {
        const px = x + span(-2.2, 2.2), pz = z + span(-1.6, 1.6);
        if (inWater(px, pz)) lilies.push({ x: px, y: .045 + rnd() * .01, z: pz, s: span(.4, .95), ry: rnd() * 7 });
      }
    }
    const solid = P.lit({ side: THREE.DoubleSide });
    lawn = P.scatter(P.tuft(rnd), P.sway(.2, 0, true), grass);
    scene.add(P.scatter(P.bush(cfg.leaves[0][0], cfg.grass[1]), sway, bushes, !low), P.scatter(P.rock(), solid, rocks, !low),
      P.scatter(P.flower(), P.sway(.3, 0), flowers), lawn,
      P.scatter(P.reed(), P.sway(.07, .3), reeds), P.scatter(P.lily(), solid, lilies));
  }

  // ---- 구조물 ----
  function structures(rnd) {
    const P = Props, D = Controls.DOCK;
    scene.add(P.dock(D));
    lamps = [];
    glows = [];
    for (const [x, z, light] of [[D.x + D.half + .05, -4, 0], [D.x - D.half - .05, -10.3, 1]]) {
      const l = P.lantern();
      l.group.position.set(x, light ? .1 : LAND - .05, z);
      scene.add(l.group);
      glows.push(l.glow);
      if (light) {
        const point = new THREE.PointLight(0xffc873, 0, 13, 2);
        point.position.set(x, 1.7, z);
        scene.add(point);
        lamps.push(point);
      }
    }

    const camp = P.campfire();
    camp.group.position.set(-6.5, LAND, 3);
    const warm = new THREE.PointLight(0xff8a3c, .5, 11, 2);
    warm.position.set(-6.5, 1.3, 3);
    scene.add(camp.group, warm);
    fire = { flames: camp.flames, light: warm };
    for (const [x, z, r] of [[-8.1, 3.4, 1.35], [-6, 4.6, .15]]) {
      const log = P.solid([P.part(P.cyl(.24, .24, 1.7, 8), '#7a553a', 0, 0, 0, 0, 0, PI / 2)]);
      log.position.set(x, LAND + .2, z);
      log.rotation.y = r;
      scene.add(log);
    }

    floaters = [];
    if (cfg.boat) {
      const boat = P.rowboat(cfg.boat);
      boat.position.set(D.x + 2.6, .28, -7.4);
      boat.rotation.y = 1.35;
      scene.add(boat);
      floaters.push({ o: boat, y: .28, roll: .035, k: 1.2 });
    }
    windows = null;
    if (cfg.cabin) {
      const c = P.cabin(), [x, z, ry] = cfg.cabin;
      c.group.position.set(x, height(x, z) - .1, z);
      c.group.rotation.y = ry;
      scene.add(c.group);
      windows = c.glass;
    }
    beam = null;
    if (cfg.lighthouse) {
      const [x, z] = cfg.lighthouse, l = P.lighthouse();
      l.group.position.set(x, .9, z);
      scene.add(l.group);
      beam = l.beam;
      const rocks = [];
      for (let i = 0; i < 70; i++) {
        const a = rnd() * 7, r = rnd() * 6;
        rocks.push({ x: x + Math.cos(a) * r, y: .7 - r * .17 - rnd() * .3, z: z + Math.sin(a) * r, s: .9 + rnd() * 1.2, ry: rnd() * 7, rx: rnd() });
      }
      scene.add(P.scatter(P.rock(), P.lit(), rocks));
    }
    if (cfg.breakwater) {
      const rocks = [];
      for (let i = 0; i < 150; i++) {
        const t = rnd();
        rocks.push({ x: -13 - t * 24 + (rnd() - .5) * 2.4, y: -.1 + rnd() * .55, z: -5 - t * 17 + (rnd() - .5) * 2.4, s: .55 + rnd() * .7, ry: rnd() * 7, rx: rnd() });
      }
      scene.add(P.scatter(P.rock(), P.lit(), rocks, quality === 'high'));
    }
    if (cfg.sailboat) {
      const s = P.sailboat();
      s.position.set(-30, 0, -75);
      s.rotation.y = .5;
      scene.add(s);
      floaters.push({ o: s, y: 0, roll: .06, k: .8, drift: 1 });
    }
    if (cfg.stones) {
      const stones = [], foam = new THREE.MeshBasicMaterial({ color: 0xf0f8f6, transparent: true, opacity: .45, depthWrite: false });
      for (let i = 0; i < cfg.stones; i++) {
        const x = (rnd() < .5 ? -1 : 1) * (9 + rnd() * 30), z = -9 - rnd() * 24, s = .35 + rnd() * .9;
        stones.push({ x, y: 0, z, s, ry: rnd() * 7 });
        const ring = new THREE.Mesh(new THREE.RingGeometry(s * .75, s * 1.25, 20), foam);
        ring.rotation.x = -PI / 2;
        ring.position.set(x + s * .25, .06, z);
        ring.scale.x = 1.35;
        scene.add(ring);
      }
      scene.add(P.scatter(P.rock(), P.lit(), stones));
    }
    if (cfg.bridge) {
      const b = P.bridge(38);
      b.position.set(40, 0, -1);
      scene.add(b);
    }
    if (cfg.dam) {
      const d = P.dam(170);
      d.position.set(0, 0, -78);
      scene.add(d);
    }
  }

  // ---- 분위기: 새, 물고기 그림자, 비, 반딧불, 물방울 ----
  function points(n, color, size, additive) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3));
    // 점이 네모로 보이지 않게 둥근 그림을 씌운다
    const dot = Props.texture(32, 32, g => {
      const grad = g.createRadialGradient(16, 16, 2, 16, 16, 15);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(.6, 'rgba(255,255,255,.9)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
    });
    const p = new THREE.Points(geo, new THREE.PointsMaterial({
      map: dot, color, size, transparent: true, opacity: .9, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    }));
    p.frustumCulled = false;
    scene.add(p);
    return p;
  }

  function atmosphere(rnd) {
    birds = [];
    const feather = new THREE.MeshBasicMaterial({ color: cfg.beach ? 0xf2f4f5 : 0x2c3338, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const wings = [-1, 1].map(s => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.18, 0, 0, .18, s * .9, 0, .05], 3));
        const w = new THREE.Mesh(geo, feather);
        g.add(w);
        return w;
      });
      scene.add(g);
      birds.push({ g, wings, r: 26 + rnd() * 26, h: 12 + rnd() * 9, at: rnd() * 7, speed: .09 + rnd() * .05 });
    }
    shadows = [];
    const dark = new THREE.MeshBasicMaterial({ color: 0x06201f, transparent: true, opacity: .2, depthWrite: false });
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CircleGeometry(.3, 12), dark);
      body.rotation.x = -PI / 2;
      body.scale.set(1.9, .65, 1);
      const tail = new THREE.Mesh(new THREE.CircleGeometry(.22, 3), dark);
      tail.rotation.x = -PI / 2;
      tail.position.x = -.66;
      g.add(body, tail);
      const s = .7 + rnd() * .8;
      g.scale.setScalar(s);
      g.position.set(rnd() * 24 - 12, .05, -8 - rnd() * 14);
      scene.add(g);
      shadows.push({ g, cx: rnd() * 24 - 12, cz: -8 - rnd() * 13, r: 1.5 + rnd() * 3.5, at: rnd() * 7, speed: (.12 + rnd() * .18) * (rnd() < .5 ? -1 : 1) });
    }
    const n = quality === 'high' ? 1500 : 500;
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = rnd() * 36 - 18, y = rnd() * 14, z = rnd() * 36 - 18;
      pos.set([x, y, z, x + .02, y + .5, z], i * 6);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc8dbe6, transparent: true, opacity: .42 }));
    rain.frustumCulled = false;
    rain.visible = false;
    scene.add(rain);
    flies = points(80, 0xd8ff7a, .11, true);
    flies.userData.at = Array.from({ length: 80 }, () => {
      const x = (rnd() < .5 ? -1 : 1) * (4 + rnd() * 18), z = -7 + rnd() * 16;
      return { x, y: .5 + rnd() * 1.8, z, k: rnd() * 9 };
    });
    // 물이 튈 때 솟는 왕관 모양 물막
    const film = Props.texture(128, 64, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(.35, 'rgba(255,255,255,.75)'); grad.addColorStop(1, 'rgba(255,255,255,.12)');
      g.fillStyle = grad;
      for (let i = 0; i < 32; i++) { const top = (i % 2 ? 4 : 26) + rnd() * 12; g.fillRect(i * 4, top, 4.4, h - top); }
    });
    crowns = Array.from({ length: 5 }, () => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, .62, 1, 28, 1, true), new THREE.MeshBasicMaterial({ map: film, color: 0xeefaff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, t: 1, power: 0 };
    });
    // 새벽과 밤, 물 위에 낮게 깔리는 안개
    const haze = Props.texture(128, 64, (g, w, h) => {
      const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
      grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.setTransform(1, 0, 0, .5, 0, 16); g.fillStyle = grad; g.fillRect(0, -32, w, h * 2);
    });
    mist = Array.from({ length: quality === 'high' ? 12 : 5 }, (_, i) => {
      const s = Props.sprite(haze, 34 + rnd() * 22, 5 + rnd() * 3);
      s.position.set(rnd() * 110 - 55, 1.3 + rnd() * .8, -30 - rnd() * 55);
      s.userData.at = s.position.x;
      s.renderOrder = 2;
      scene.add(s);
      return s;
    });
    const p = points(320, 0xf2fbff, .07);
    drops = { mesh: p, list: Array.from({ length: 320 }, () => ({ life: 0 })), next: 0 };
  }

  function splash(x, z, power) {
    water.ripple(x, z, Math.min(1.4, power));
    if (power >= .5) {
      const c = crowns.find(c => c.t >= 1) || crowns[0];
      Object.assign(c, { t: 0, power });
      c.mesh.position.set(x, .02, z);
    }
    for (let i = 0; i < 44 * power; i++) {
      const d = drops.list[drops.next = (drops.next + 1) % drops.list.length];
      const a = Math.random() * 7, v = (.35 + Math.random()) * 1.2 * power;
      Object.assign(d, { x, y: .05, z, vx: Math.cos(a) * v, vy: 1.2 + Math.random() * 2.4 * power, vz: Math.sin(a) * v, life: 1 });
    }
  }

  // ---- 낚싯대·찌 (손에 든 것) ----
  function tackle(color) {
    if (rod) Props.dispose(rod);
    const P = Props, seg = 7, len = .26;
    rod = new THREE.Group();
    rod.add(P.solid([
      P.part(P.cyl(.032, .036, .42, 10), '#c79b68', 0, -.14),
      P.part(P.cyl(.038, .038, .05, 10), '#2a2f33', 0, -.36),
      P.part(P.cyl(.042, .042, .05, 14), '#c8ccd0', -.05, .08, .02, 0, 0, PI / 2),
      P.part(P.cyl(.02, .02, .085, 10), '#2a2f33', -.05, .08, .02, 0, 0, PI / 2),
      P.part(P.box(.012, .07, .012), '#2a2f33', -.092, .055, .02),
      P.part(P.ball(.016, 8, 6), '#c79b68', -.1, .022, .02),
      // 쥔 손과 소매
      P.part(P.ball(.05, 14, 10), '#e8b48a', .012, -.03, .014, 0, 0, 0, .95, 1.25, .85),
      ...[0, 1, 2, 3].map(i => P.part(P.ball(.0165, 10, 8), '#edbd95', -.012, .012 - i * .029, -.03, 0, 0, .1, 2, .92, 1.15)),
      P.part(P.cyl(.036, .046, .12, 12), '#e8b48a', .055, -.115, .05, -.5, 0, .55),
      P.part(P.cyl(.052, .078, .34, 14), '#35606b', .15, -.29, .16, -.5, 0, .5),
      P.part(P.cyl(.056, .056, .035, 14), '#274a54', .078, -.16, .078, -.5, 0, .5)
    ]));
    rodParts = [];
    let parent = rod, y = .06;
    for (let i = 0; i < seg; i++) {
      const joint = new THREE.Group();
      joint.position.y = y;
      const r0 = .022 - i * .0024, r1 = r0 - .0024;
      joint.add(P.solid([
        P.part(P.cyl(r1, r0, len, 8), color, 0, len / 2),
        P.part(P.cyl(r0 + .004, r0 + .004, .022, 8), '#d9c07a', 0, .02),
        P.part(new THREE.TorusGeometry(.018 - i * .0013, .0028, 6, 10), '#c8ccd0', 0, len - .02, -.026 + i * .002)
      ]));
      parent.add(joint);
      rodParts.push(joint);
      parent = joint;
      y = len;
    }
    rod.traverse(o => { o.castShadow = false; });
    rod.position.set(.44, -.52, -.72);
    rod.rotation.set(-.86, -.02, -.02);
    camera.add(rod);
  }

  function makeBobber() {
    const P = Props;
    bobber = new THREE.Group();
    const cap = new THREE.SphereGeometry(.13, 16, 10, 0, PI * 2, 0, PI / 2), base = new THREE.SphereGeometry(.13, 16, 10, 0, PI * 2, PI / 2, PI / 2);
    bobberTop = new THREE.MeshLambertMaterial({ color: '#e4483b', emissive: '#e4483b', emissiveIntensity: .2 });
    const top = new THREE.Mesh(cap, bobberTop);
    top.scale.y = 1.25;
    const under = new THREE.Mesh(base, new THREE.MeshLambertMaterial({ color: 0xf6f2e8 }));
    under.scale.y = 1.25;
    const stick = new THREE.Mesh(P.cyl(.012, .012, .3, 6), bobberTop);
    stick.position.y = .28;
    bobber.add(top, under, stick);
    alarm = P.sprite(P.texture(128, 128, g => {
      g.fillStyle = '#f5bd4f';
      g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
      g.fillStyle = '#10252c';
      g.font = '900 84px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('!', 64, 70);
    }), .9, .9);
    alarm.position.y = 1.05;
    bobber.add(alarm);
    scene.add(bobber);
    line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3())),
      new THREE.LineBasicMaterial({ color: 0xf4f7f8, transparent: true, opacity: .75 }));
    line.frustumCulled = false;
    scene.add(line);
    // 힘을 모을 때 떨어질 자리
    marker = new THREE.Mesh(new THREE.RingGeometry(.42, .55, 32), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: .8, depthWrite: false }));
    marker.rotation.x = -PI / 2;
    marker.visible = false;
    scene.add(marker);
  }

  // ---- 사람 ----
  function setPeers(list) {
    const here = new Set(list.map(p => p.id));
    for (const [id, o] of peers) if (!here.has(id)) { removePeer(o); peers.delete(id); }
    for (const p of list) {
      let o = peers.get(p.id);
      if (o && (o.hat !== p.hat || o.scene !== scene)) { removePeer(o); o = null; }
      if (!o) {
        const body = Props.avatar({ seed: parseInt(p.id.slice(-4), 36) || 1, hat: p.hat });
        body.group.position.set(p.x, groundY(p.x, p.z), p.z);
        scene.add(body.group);
        o = Object.assign(body, { scene, hat: p.hat, label: '', tag: null, bubble: null, until: 0, emote: null, emoteUntil: 0, stride: 0, line: null, float: null });
        peers.set(p.id, o);
      }
      Object.assign(o, { x: p.x, z: p.z, up: p.up || 0, yaw: p.yaw, bob: p.bob, floatColor: (DATA.floats.find(f => f.id === p.float) || DATA.floats[0]).color });
      const label = p.nick + '|' + p.level;
      if (o.label !== label) {
        if (o.tag) Props.dispose(o.tag);
        o.label = label;
        o.tag = Props.tag(p.nick, p.level);
        o.tag.position.y = 2.75;
        o.group.add(o.tag);
      }
    }
  }

  function removePeer(o) {
    Props.dispose(o.group);
    if (o.line) Props.dispose(o.line);
    if (o.float) Props.dispose(o.float);
  }

  function bubble(id, text) {
    const o = peers.get(id);
    if (!o) return;
    if (o.bubble) Props.dispose(o.bubble);
    o.bubble = Props.bubble(text);
    o.bubble.position.y = 3.1;
    o.group.add(o.bubble);
    o.until = clock + Math.min(14, 5 + text.length * .05);
  }

  function emote(id, face) {
    const o = peers.get(id);
    if (!o) return;
    if (o.emote) Props.dispose(o.emote);
    o.emote = Props.emoji(face);
    o.group.add(o.emote);
    o.emoteUntil = clock + 2.4;
  }

  const groundY = (x, z) => (Controls.onDock({ x, z }) ? DECK : z < -3.4 ? .06 : LAND);

  function movePeers(dt) {
    const k = Math.min(1, dt * 9);
    for (const o of peers.values()) {
      const p = o.group.position;
      const walking = Math.hypot(o.x - p.x, o.z - p.z) > .09;
      p.x += (o.x - p.x) * k;
      p.z += (o.z - p.z) * k;
      o.stride = walking ? o.stride + dt * 10 : 0;
      o.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(o.stride + i * PI) * .65; });
      o.high = (o.high || 0) + ((o.up || 0) - (o.high || 0)) * k; // 날고 있는 관리자
      p.y = groundY(p.x, p.z) + o.high + (walking ? Math.abs(Math.sin(o.stride)) * .06 : Math.sin(clock * 1.6 + p.x) * .012);
      o.group.rotation.y = o.yaw + PI;
      if (o.bubble && clock > o.until) { Props.dispose(o.bubble); o.bubble = null; }
      if (o.emote) {
        const left = o.emoteUntil - clock;
        o.emote.position.y = 2.9 + (2.4 - left) * .35 + (o.bubble ? .9 : 0);
        o.emote.scale.setScalar(Math.min(1, (2.4 - left) * 5) * .95);
        if (left <= 0) { Props.dispose(o.emote); o.emote = null; }
      }
      // 남의 찌와 낚싯줄
      if (o.bob && !o.line) {
        o.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, p]), new THREE.LineBasicMaterial({ color: 0xf4f7f8, transparent: true, opacity: .55 }));
        o.line.frustumCulled = false;
        o.float = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), new THREE.MeshLambertMaterial({ color: o.floatColor, emissive: o.floatColor, emissiveIntensity: .3 }));
        scene.add(o.line, o.float);
        splash(o.bob[0], o.bob[1], .5);
      }
      if (o.line) {
        o.line.visible = o.float.visible = !!o.bob;
        if (o.bob) {
          o.float.position.set(o.bob[0], .05 + Math.sin(clock * 3 + p.x) * .03, o.bob[1]);
          o.group.updateMatrixWorld();
          o.line.geometry.setFromPoints([o.group.localToWorld(new THREE.Vector3(.41, 2.3, 2.1)), o.float.position]);
        } else { Props.dispose(o.line); Props.dispose(o.float); o.line = o.float = null; }
      }
    }
  }

  // ---- 화면 만들기 ----
  function init(canvas, q) {
    quality = q;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5);
    renderer.clippingPlanes = [clip]; // 늘 한 장을 켜 둬야 재질을 다시 만들지 않는다
    camera = new THREE.PerspectiveCamera(70, 1, .08, 900);
    camera.rotation.order = 'YXZ';
    window.addEventListener('resize', resize);
  }

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.6 : 1) * (quality === 'high' ? scale : 1));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    baseFov = camera.aspect < 1 ? 84 : 68;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  }

  function load(id) {
    if (scene) {
      scene.remove(camera);
      water.dispose();
      Props.dispose(scene);
    }
    place = id;
    cfg = PLACES[id];
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xbfe0ee, 70, 330);
    renderer.shadowMap.enabled = quality === 'high';
    if (quality === 'high' && !post) post = Post.create(renderer);
    if (quality !== 'high' && post) { post.dispose(); post = null; }
    resize();
    peers.clear();
    mountains = [];
    leapers = [];
    nextLeap = clock + 2;

    sky = Sky.create(quality === 'high' ? 5 : 3);
    scene.add(sky.dome);
    hemi = new THREE.HemisphereLight(0xffffff, 0x666655, .7);
    sunLight = new THREE.DirectionalLight(0xffffff, .8);
    sunLight.castShadow = quality === 'high';
    sunLight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunLight.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
    sunLight.shadow.bias = -.0006;
    sunLight.shadow.normalBias = .03;
    scene.add(hemi, sunLight, sunLight.target);

    water = Water.create(Object.assign({ mirror: quality === 'high' }, cfg.water));
    scene.add(water.mesh);
    const rnd = seeded(id.length * 7919 + id.charCodeAt(0) * 131);
    terrain();
    if (!cfg.beach) farShore(rnd);
    cfg.ranges.forEach((r, i) => range(r, i * 2.1 + id.length));
    plants(rnd);
    structures(rnd);
    atmosphere(rnd);
    makeBobber();
    tackle(rodColor || DATA.rods[0].color);
    scene.add(camera);

    camera.position.set(Math.random() * 3 - 1.5, LAND + EYE, .8);
    yaw = 0;
    pitch = -.09;
    phase = 'idle';
    shake = 0;
  }

  // ---- 낚시 장면 ----
  const forward = () => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

  function aim(dist) {
    const f = forward(), c = camera.position;
    const z = Math.max(cfg.farBank ? -33 : -36, Math.min(-6, c.z + f.z * dist));
    return { x: Math.max(-29, Math.min(29, c.x + f.x * dist)), z };
  }

  function tip() {
    camera.updateMatrixWorld();
    return rodParts[rodParts.length - 1].localToWorld(new THREE.Vector3(0, .26, 0));
  }

  function event(name, f) {
    if (name === 'cast') {
      target = aim(f.dist);
      flightFrom = tip();
    } else if (name === 'land') splash(target.x, target.z, .9);
    else if (name === 'nibble') splash(bobber.position.x, bobber.position.z, .22);
    else if (name === 'bite') { splash(bobber.position.x, bobber.position.z, .7); shake = .25; }
    else if (name === 'hook') { hookDist = Math.max(1, f.dist); splash(bobber.position.x, bobber.position.z, 1); shake = .35; }
    else if (name === 'run') splash(bobber.position.x, bobber.position.z, .8);
    else if (name === 'snap') { splash(bobber.position.x, bobber.position.z, .7); shake = .7; }
    else if (name === 'slip' || name === 'missed' || name === 'early') splash(bobber.position.x, bobber.position.z, .4);
  }

  // 잡은 물고기가 물에서 눈앞으로 튀어 오른다
  function caught(fish) {
    splash(bobber.position.x, bobber.position.z, 1.4);
    const kind = Progress.kindOf(fish.name);
    if (!kind) return;
    const size = Math.max(.35, Math.min(1.7, fish.cm / 75));
    const mesh = Props.fish3d(kind.art, size);
    scene.add(mesh);
    const f = forward(), c = camera.position;
    leapers.push({ mesh, from: bobber.position.clone(), to: new THREE.Vector3(c.x + f.x * 2.6, c.y - .25, c.z + f.z * 2.6), t: 0, time: 1.5, high: 2.4, side: yaw });
  }

  function jump() {
    const names = DATA.fish[place];
    const kind = names[Math.floor(Math.random() * Math.min(6, names.length))];
    const mesh = Props.fish3d(kind.art, .5 + Math.random() * .5);
    const x = Math.random() * 30 - 15, z = -10 - Math.random() * 16, d = Math.random() < .5 ? -1.4 : 1.4;
    scene.add(mesh);
    splash(x, z, .6);
    leapers.push({ mesh, from: new THREE.Vector3(x, -.3, z), to: new THREE.Vector3(x + d, -.4, z), t: 0, time: 1, high: 1.3, side: d > 0 ? PI / 2 : -PI / 2, land: true });
  }

  function placeBobber(s) {
    const f = s.fishing, was = phase;
    phase = f ? f.phase : 'idle';
    const out = ['flying', 'waiting', 'bite', 'reeling'].includes(phase);
    bobber.visible = line.visible = out;
    marker.visible = phase === 'charge';
    if (phase === 'charge') {
      const a = aim((5 + 17 * f.power) * s.rod.cast);
      marker.position.set(a.x, .07, a.z);
      marker.scale.setScalar(1 + Math.sin(clock * 8) * .07 + (f.power >= .92 ? .35 : 0));
      marker.material.color.set(f.power >= .92 ? 0xf5bd4f : 0xfff2c8);
    }
    if (!out) return;
    const b = bobber.position, t = tip();
    if (phase === 'flying') {
      const k = Math.min(1, f.t / Fishing.FLIGHT), from = flightFrom || t;
      b.set(from.x + (target.x - from.x) * k, from.y * (1 - k) + Math.sin(k * PI) * (1.2 + f.power * 2.2), from.z + (target.z - from.z) * k);
    } else if (phase === 'reeling') {
      const c = camera.position, nearZ = Math.min(-5.4, c.z - 2.4), k = Math.max(0, Math.min(1.5, f.dist / hookDist));
      const nearX = c.x + (target.x - c.x) * .15;
      const side = f.mood === 'run' ? f.dir * 1.7 : 0;
      const fwd = forward();
      // 감을수록 다가오고, 튈 때는 옆으로 내달린다
      const tx = nearX + (target.x - nearX) * k + Math.cos(yaw) * side + Math.sin(clock * 7) * .12;
      const tz = Math.min(-5, nearZ + (target.z - nearZ) * k - Math.sin(yaw) * side + fwd.z * 0);
      b.x += (tx - b.x) * .12;
      b.z += (tz - b.z) * .12;
      b.y = -.03 + Math.sin(clock * 22) * .05;
      if (Math.random() < (f.mood === 'run' ? .12 : .025)) splash(b.x, b.z, f.mood === 'run' ? .55 : .25);
    } else {
      if (was === 'flying') water.ripple(target.x, target.z, 1);
      const dip = phase === 'bite' ? -.17 + Math.sin(clock * 34) * .06 : f.nibble > 0 ? -.09 : Math.sin(clock * 2.4) * .022;
      b.set(target.x + Math.sin(clock * .5) * .05, .04 + dip, target.z);
    }
    alarm.visible = phase === 'bite';
    alarm.scale.setScalar(.9 + Math.sin(clock * 18) * .14);
    // 낚싯줄: 팽팽할수록 덜 처진다
    const sag = phase === 'flying' ? .25 : phase === 'reeling' ? Math.max(0, .55 - f.tension) : .6;
    const pts = line.geometry.attributes.position;
    for (let i = 0; i < 24; i++) {
      const k = i / 23;
      pts.setXYZ(i, t.x + (b.x - t.x) * k, t.y + (b.y + .2 - t.y) * k - Math.sin(k * PI) * sag * 1.4, t.z + (b.z - t.z) * k);
      if (pts.getY(i) < .03) pts.setY(i, .03);
    }
    pts.needsUpdate = true;
  }

  function bendRod(s, dt) {
    const f = s.fishing;
    let bend = .06, lean = 0;
    if (f && f.phase === 'reeling') { bend = .35 + f.tension * 1.25; lean = f.mood === 'run' ? -f.dir * .16 : 0; }
    else if (f && f.phase === 'charge') bend = -f.power * .45;
    else if (f && f.phase === 'bite') bend = .5 + Math.sin(clock * 30) * .12;
    const k = Math.min(1, dt * 12);
    for (const joint of rodParts) {
      joint.rotation.x += (-bend / rodParts.length * 1.15 - joint.rotation.x) * k;
      joint.rotation.z += (lean / rodParts.length - joint.rotation.z) * k;
    }
    const cast = f && f.phase === 'flying' ? Math.max(0, 1 - f.t * 3) : 0;
    const pull = f && f.phase === 'charge' ? f.power : 0;
    rod.rotation.x += (-.86 + pull * .8 - cast * .7 - rod.rotation.x) * Math.min(1, dt * 14);
  }

  function animate(dt, env) {
    for (const b of birds) {
      const a = b.at + clock * b.speed;
      b.g.visible = !env.night && !env.rain;
      b.g.position.set(Math.cos(a) * b.r, b.h + Math.sin(a * 3) * 1.2, -34 + Math.sin(a) * b.r * .6);
      b.g.rotation.y = -a;
      b.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(clock * 5 + b.at * 3) * .5; });
    }
    for (const [i, s] of shadows.entries()) {
      const a = s.at + clock * s.speed;
      let x = s.cx + Math.cos(a) * s.r, z = s.cz + Math.sin(a) * s.r * .6;
      // 기다리는 동안 한 마리가 찌 곁으로 다가온다
      if (i === 0 && (phase === 'waiting' || phase === 'bite')) {
        x = target.x + Math.cos(clock * .9) * (phase === 'bite' ? .35 : 1.1);
        z = target.z + Math.sin(clock * .9) * (phase === 'bite' ? .35 : 1.1);
      }
      const p = s.g.position, dx = x - p.x, dz = z - p.z;
      p.x += dx * Math.min(1, dt * 1.6);
      p.z += dz * Math.min(1, dt * 1.6);
      if (Math.hypot(dx, dz) > .02) s.g.rotation.y = Math.atan2(-dz, dx);
    }
    rain.visible = !!env.rain;
    if (env.rain) {
      const pos = rain.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 6) {
        pos[i + 1] -= 19 * dt;
        if (pos[i + 1] < 0) pos[i + 1] += 14;
        pos[i + 4] = pos[i + 1] + .55;
      }
      rain.geometry.attributes.position.needsUpdate = true;
      rain.position.set(camera.position.x, 0, camera.position.z);
      if (Math.random() < .3) water.ripple(Math.random() * 20 - 10, -6 - Math.random() * 16, .3);
    }
    flies.visible = env.night >= .6 && !env.rain && !cfg.beach;
    if (flies.visible) {
      const pos = flies.geometry.attributes.position;
      flies.userData.at.forEach((f, i) => {
        const blink = Math.sin(clock * 2.2 + f.k * 3) > -.3;
        pos.setXYZ(i, f.x + Math.sin(clock * .4 + f.k) * 1.2, blink ? f.y + Math.sin(clock * .9 + f.k * 2) * .35 : -50, f.z + Math.cos(clock * .33 + f.k) * 1.2);
      });
      pos.needsUpdate = true;
    }
    const pos = drops.mesh.geometry.attributes.position;
    drops.list.forEach((d, i) => {
      if (d.life <= 0) return pos.setXYZ(i, 0, -50, 0);
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < 0) d.life = 0;
      pos.setXYZ(i, d.x, d.y, d.z);
    });
    pos.needsUpdate = true;
    for (const c of crowns) {
      c.t += dt * 2.3;
      c.mesh.visible = c.t < 1;
      if (c.t >= 1) continue;
      const r = (.16 + Math.sqrt(c.t) * .5) * c.power;
      c.mesh.scale.set(r, Math.max(.01, Math.sin(Math.min(1, c.t * 1.15) * PI) * .62 * c.power), r);
      c.mesh.position.y = c.mesh.scale.y / 2;
      c.mesh.material.opacity = (1 - c.t) * .85;
    }
    const damp = env.rain ? .1 : Math.max(env.night * .16, env.dawn * .42);
    for (const [i, s] of mist.entries()) {
      s.visible = damp > .02;
      s.position.x = s.userData.at + Math.sin(clock * .03 + i) * 9;
      s.material.opacity = damp * (.7 + .3 * Math.sin(clock * .2 + i * 2));
      s.material.color.copy(env.horizon);
    }
    fire.flames.forEach((f, i) => {
      f.scale.set(1 + Math.sin(clock * 11 + i * 2) * .12, 1 + Math.sin(clock * 13 + i * 4) * .22 + Math.sin(clock * 7) * .1, 1);
      f.rotation.y = clock * (1 + i);
    });
    fire.light.intensity = (.35 + env.night * .9) * (1 + Math.sin(clock * 17) * .08 + Math.sin(clock * 29) * .05);
    for (const l of lamps) l.intensity = env.night * 1.3;
    for (const g of glows) g.color.set(env.night ? '#ffd98c' : '#77745f');
    if (windows) windows.color.set(env.night ? '#ffcf72' : '#3d4f58');
    if (beam) { beam.visible = env.night >= .6; beam.rotation.y = clock * .5; }
    for (const f of floaters) {
      f.o.position.y = f.y + Math.sin(clock * f.k) * (.03 + cfg.water.amp * .8);
      f.o.rotation.z = Math.sin(clock * f.k * .8 + 1) * f.roll;
      if (f.drift) f.o.position.x = -30 + Math.sin(clock * .012) * 45;
    }
    if (clock > nextLeap) { nextLeap = clock + 4 + Math.random() * 6; jump(); }
    for (let i = leapers.length - 1; i >= 0; i--) {
      const o = leapers[i];
      o.t += dt / o.time;
      const k = Math.min(1, o.t);
      o.mesh.position.lerpVectors(o.from, o.to, k);
      o.mesh.position.y += Math.sin(k * PI) * o.high;
      o.mesh.rotation.set(0, o.side + Math.sin(clock * 14) * .25, o.land ? Math.cos(k * PI) * .9 : Math.sin(clock * 16) * .25);
      if (o.t >= 1) {
        if (o.land) splash(o.to.x, o.to.z, .6);
        Props.dispose(o.mesh);
        leapers.splice(i, 1);
      }
    }
  }

  // s = { move: {fwd, side}, hour, weather, fishing, rod, floatColor, showcase }
  function update(dt, s) {
    clock += dt;
    Props.wind.value = clock;
    if (s.rod && s.rod.color !== rodColor) { rodColor = s.rod.color; tackle(rodColor); }
    bobberTop.color.set(s.floatColor || '#e4483b');
    bobberTop.emissive.set(s.floatColor || '#e4483b');

    let walking = false;
    if (s.showcase) {
      // 첫 화면: 천천히 둘러본다
      camera.position.set(Math.sin(clock * .045) * 5, 2.9, 3.5);
      yaw = Math.sin(clock * .06) * .34;
      pitch = -.12;
      rod.visible = false;
    } else {
      rod.visible = true;
      const { fwd, side } = s.move;
      walking = !!(fwd || side);
      if (walking) {
        const god = s.god || {}, step = 4.6 * dt * (god.speed || 1), c = camera.position;
        if (god.fly) c.y = Math.max(groundY(c.x, c.z) + EYE, Math.min(26, c.y + Math.sin(pitch) * fwd * step));
        const to = (god.fly || god.water || !(Controls.onDock(c) || c.z >= -3.4) ? Controls.roam : Controls.walk)({ x: c.x, z: c.z }, (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * step, (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * step);
        c.x = to.x;
        c.z = to.z;
      }
      const y = groundY(camera.position.x, camera.position.z) + EYE + (walking ? Math.abs(Math.sin(clock * 8.5)) * .05 : Math.sin(clock * 1.4) * .006);
      if (!(s.god && s.god.fly) || camera.position.y < y) camera.position.y += (y - camera.position.y) * Math.min(1, dt * 14);
    }
    shake = Math.max(0, shake - dt * 1.8);
    camera.rotation.set(pitch + (Math.random() - .5) * shake * .035, yaw + (Math.random() - .5) * shake * .035, 0);
    const fov = baseFov - (s.fishing && s.fishing.phase === 'reeling' ? 7 : s.fishing && s.fishing.phase === 'bite' ? 4 : 0);
    if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }

    const env = sky.update(s.hour, s.weather, camera, clock);
    skyState = env;
    scene.fog.color.copy(env.fog);
    scene.fog.near = env.fogNear;
    scene.fog.far = env.fogFar;
    hemi.color.copy(env.hemiSky);
    hemi.groundColor.copy(env.hemiGround);
    hemi.intensity = env.hemiInt;
    sunLight.color.copy(env.sunColor);
    sunLight.intensity = env.sunInt;
    const c = camera.position;
    sunLight.target.position.set(c.x, 0, c.z - 8);
    sunLight.position.set(c.x + env.light.x * 60, env.light.y * 60, c.z - 8 + env.light.z * 60);
    const day = Math.min(1, .32 + env.sunInt * .55 + env.hemiInt * .35);
    for (const m of mountains) {
      m.haze.value.copy(env.horizon);
      m.light.value = env.night >= 1 ? .42 : day;
    }
    water.update(clock, env);
    movePeers(dt);
    placeBobber(s);
    bendRod(s, dt);
    animate(dt, env);
  }

  function render() {
    if (!scene) return;
    renderer.shadowMap.needsUpdate = frames++ % 2 === 0;
    water.reflect(renderer, scene, camera, [rod, line, marker, flies, rain, lawn, ...crowns.map(c => c.mesh), ...mist], clip);
    if (post) post.render(scene, camera, skyState, clock);
    else renderer.render(scene, camera);
  }

  function turn(dx, dy) {
    yaw -= dx * .0024;
    pitch = Math.max(-1.1, Math.min(1.1, pitch - dy * .0024));
  }

  root.World = {
    init, load, update, render, look: turn, event, caught, setPeers, bubble, emote,
    setQuality(q) {
      quality = q;
      if (!scene) return;
      const keep = [camera.position.clone(), yaw, pitch];
      load(place);
      camera.position.copy(keep[0]);
      yaw = keep[1];
      pitch = keep[2];
    },
    // 화면이 버벅이면 그리는 해상도를 한 단계 낮춘다. 더 못 낮추면 false
    coarser() {
      if (scale < .65) return false;
      scale *= .86;
      resize();
      return true;
    },
    nearWater: () => camera.position.z < 2.5,
    position: () => ({ x: camera.position.x, z: camera.position.z, yaw, up: Math.max(0, camera.position.y - EYE - groundY(camera.position.x, camera.position.z) - .1) }),
    // 순간이동
    stand(x, z) { const to = Controls.roam({ x, z }, 0, 0); camera.position.set(to.x, groundY(to.x, to.z) + EYE, to.z); },
    bobber: () => (['waiting', 'bite', 'reeling'].includes(phase) ? [bobber.position.x, bobber.position.z] : null),
    peerCount: () => peers.size
  };
})(this);
