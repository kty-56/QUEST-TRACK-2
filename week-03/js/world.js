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
      reeds: 110, lilies: 80, trees: 360, boat: '#3f6f8f', cabin: [-27, 9, .7], ducks: true
    },
    river: {
      water: { deep: '#1f525a', shallow: '#5da393', amp: .03, flow: [.75, .05] },
      grass: ['#8f9a45', '#7d8a38', '#aaa64e'], sand: '#bfae8a', bed: '#4a5646',
      pines: [['#3b5f3c', '#487047', '#558052']], pineShare: .25,
      leaves: [['#d9822b', '#eaa23a'], ['#bf4a2e', '#d9632f'], ['#d6ae35', '#e9c94e'], ['#6b8f3a', '#81a646']],
      ranges: [[210, 56, '#6b6f86', .5, 99], [155, 28, '#72624f', .32, 99], [118, 13, '#6a5a38', .14, 99]],
      reeds: 70, lilies: 0, trees: 330, boat: '#8a4f3a', farBank: true, stones: 26, bridge: true, litter: ['#d9822b', '#c04a2c', '#e0b840', '#b8652a']
    },
    reservoir: {
      water: { deep: '#2e4a37', shallow: '#73905f', amp: .012, flow: [0, 0] },
      grass: ['#ab9a4e', '#948a40', '#c1aa5b'], sand: '#b59f74', bed: '#44492f',
      pines: [['#4c6238', '#5a7141', '#69804b']], pineShare: .15,
      leaves: [['#e2a1b6', '#f0bccb'], ['#7c9a47', '#93ae55'], ['#8f9e48', '#a8b458']],
      ranges: [[210, 40, '#8a6f75', .5, 99], [150, 20, '#7a6248', .3, 99]],
      reeds: 420, lilies: 110, trees: 260, boat: '#5d6d45', dam: true, cabin: [29, 11, -.8], heron: true, litter: ['#f3c3d0', '#f7d6de', '#eeb2c3']
    },
    sea: {
      water: { deep: '#0b4368', shallow: '#32aaa6', amp: .15, flow: [.1, .3] },
      grass: ['#9ba45a', '#87944c', '#b3ae66'], sand: '#d2b981', bed: '#6d7a62',
      pines: [['#33603f', '#3f704a', '#4c8056']], pineShare: 1,
      leaves: [['#5b8a45', '#70a04e']],
      ranges: [[230, 20, '#4a6a80', .55, 99, true]],
      reeds: 0, lilies: 0, trees: 110, beach: true, lighthouse: [33, -27], sailboat: true, breakwater: true
    },
    glacier: {
      water: { deep: '#0f3f58', shallow: '#63b2c4', amp: .014, flow: [0, 0] },
      grass: ['#e6eef6', '#d6e2ee', '#f4f8fb'], tuft: ['#b9a878', '#cdbf97', '#968d68'], sand: '#dfe8f0', bed: '#4b7f93',
      pines: [['#24483f', '#2d564a', '#386355'], ['#2a4f49', '#345e55', '#406c61']], pineShare: 1,
      leaves: [['#e4edf5', '#d3e0ea']],
      ranges: [[225, 104, '#6d86a3', .36, 14], [172, 50, '#7f97b0', .24, 2], [126, 14, '#cfdce8', .1, -30]],
      reeds: 0, lilies: 0, trees: 330, boat: '#a8483a', cabin: [-25, 6, .95], snow: true, aurora: 1
    }
  };

  let renderer, camera, quality = 'high', clip, clock = 0, still = { matches: false }, pointScale = 500, dayLight = 1;
  let scene, place, cfg, sky, water, sunLight, hemi, aura, mountains = [];
  let yaw = 0, pitch = 0, shake = 0, lean = 0, baseFov = 70, hooked = 0, released = false, spot = null;
  let gear, cradle, heldRod = null, heldReel = null, bobber, bobberTop, line, alarm, marker, burst;
  let target = { x: 0, z: -12 }, hookDist = 10, phase = 'idle', foe = null, trophy = null;
  let drops, sparks, trail, rings = [], crowns = [], drifts = [], storm, flies, birds, butterflies, shadows = [], lurker, litter, smoke = [], smokeAt = [];
  let fire, lamps = [], glows = [], windows, beam, floaters = [], crewAt = null, leapers = [], nextLeap = 3;
  let farLeaves = [], lawn, post = null, frames = 0, scale = 1, mist = [], skyState;
  const flightFrom = new THREE.Vector3(), flash = new THREE.Color(0, 0, 0), plain = { value: 0 }, hidden = [];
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
      Object.assign(s.uniforms, { uTime: Props.wind, uSand: { value: new THREE.Color(cfg.sand) }, uBed: { value: new THREE.Color(cfg.bed) }, uSnow: { value: cfg.snow ? 1 : 0 }, uPlain: plain, uGrain: Sky.grain });
      s.vertexShader = 'attribute float sandy; varying float vSandy; varying vec3 vAt;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSandy = sandy; vAt = position;');
      s.fragmentShader = `uniform sampler2D uGrain; uniform float uTime, uSnow, uPlain; uniform vec3 uSand, uBed; varying float vSandy; varying vec3 vAt;
        float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float gNoise(vec2 p) { return texture2D(uGrain, p / 64.0).b; }
        ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gp = vAt.xz;
        if (uPlain > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb * 0.98, uSand * 0.9, step(0.5, vSandy)); else {
        float n1 = gNoise(gp * 0.55), n2 = gNoise(gp * 2.3 + 7.0), n3 = gNoise(gp * 9.0), n4 = gNoise(gp * 34.0);
        float fade = clamp(1.0 - length(vViewPositionG) / 45.0, 0.0, 1.0);
        float rise = gNoise(gp * 9.0 + vec2(0.35, -0.25)) - n3;
        vec3 turf = diffuseColor.rgb * (0.78 + n1 * 0.3 + n2 * 0.16 + (n3 - 0.5) * 0.3 * fade + (n4 - 0.5) * 0.24 * fade + rise * 0.3 * fade);
        turf = mix(turf, turf * vec3(1.16, 1.02, 0.7), smoothstep(0.55, 0.85, n2) * 0.45);
        if (uSnow > 0.5) { // 눈밭: 바람이 쓸고 간 결, 푸른 골, 반짝이는 알갱이
          float dune = sin(gp.x * 1.1 + gp.y * 2.6 + n1 * 5.0) * 0.5 + 0.5;
          turf = diffuseColor.rgb * mix(vec3(0.8, 0.87, 0.97), vec3(1.0), clamp(0.3 + n1 * 0.45 + dune * 0.3 + rise * 0.7 * fade, 0.0, 1.0)) * (0.95 + (n4 - 0.5) * 0.06 * fade);
          turf += vec3(0.5, 0.6, 0.7) * step(0.993, gHash(floor(gp * 42.0))) * fade * fade * smoothstep(2.0, 5.0, length(vViewPositionG)) * (0.6 + 0.4 * sin(uTime * 2.0 + gp.x * 40.0));
        }
        float ridge = sin(gp.y * 9.0 + sin(gp.x * 0.9) * 1.6 + n1 * 5.0) * 0.5 + 0.5;
        vec3 sand = uSand * (0.84 + n1 * 0.14 + (n4 - 0.5) * 0.16 * fade + ridge * 0.05 * fade + (n3 - 0.5) * 0.1 * fade);
        sand = mix(sand, sand * 0.55, smoothstep(0.93, 0.99, gNoise(gp * 17.0)) * fade);
        sand *= mix(0.6, 1.0, smoothstep(0.03, 0.12, vAt.y + (n2 - 0.5) * 0.05)); // 젖은 모래
        float edge = smoothstep(0.44, 0.56, vSandy + (n2 - 0.5) * 0.5 + (n3 - 0.5) * 0.3);
        vec3 ground = mix(turf, sand, edge);
        float under = smoothstep(0.12, -0.5, vAt.y);
        ground = mix(ground, uBed * (0.85 + n2 * 0.4), under);
        if (vAt.y < 0.02) { // 물속 빛무늬는 물에 잠긴 곳에서만
          vec2 cp = gp * 1.5 + vec2(sin(uTime * 0.7 + gp.y), cos(uTime * 0.6 + gp.x)) * 0.25;
          float ca = pow(1.0 - abs(gNoise(cp + uTime * 0.22) - gNoise(cp * 1.3 - uTime * 0.19)), 9.0);
          ground += vec3(0.5, 0.6, 0.5) * ca * 0.38 * smoothstep(0.02, -0.12, vAt.y);
        }
        diffuseColor.rgb = ground; }`);
      s.vertexShader = 'varying vec3 vViewPositionG;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vViewPositionG = mvPosition.xyz;');
      s.fragmentShader = 'varying vec3 vViewPositionG;\n' + s.fragmentShader;
    };
    return m;
  }

  function terrain() {
    const geo = new THREE.PlaneGeometry(2, 2, quality !== 'low' ? 200 : 120, quality !== 'low' ? 170 : 100);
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
    const n = 260, pos = [], shade = [], along = [];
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
      for (const a of [a0, a1, a0, a0, a1, a1]) along.push(a * radius);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
    geo.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
    const uniforms = { base: { value: new THREE.Color(color) }, haze: { value: new THREE.Color() }, amount: { value: haze }, light: { value: 1 }, snow: { value: snow } };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide,
      vertexShader: `attribute float shade, along; varying float vShade, vY, vAlong;
        void main() { vShade = shade; vY = position.y; vAlong = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 base, haze; uniform float amount, light, snow; varying float vShade, vY, vAlong;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          vec3 col = base * vShade;
          if (snow < 90.0) { // 눈 사이로 드러난 바위 능선과 골짜기의 푸른 그늘
            vec2 p = vec2(vAlong, vY);
            float a = noise(vec2(p.x * 0.09 + p.y * 0.05, p.y * 0.045)), b = noise(vec2(p.x * 0.3 - p.y * 0.16, p.y * 0.11)), c = noise(vec2(p.x * 0.75 + p.y * 0.4, p.y * 0.3));
            float cap = smoothstep(snow - 4.0, snow + 10.0, vY + (vShade - 1.0) * 30.0 + (b - 0.5) * 26.0);
            float rock = smoothstep(0.5, 0.62, a * 0.4 + b * 0.38 + c * 0.22 + (1.0 - vShade) * 0.35);
            vec3 white = mix(vec3(0.66, 0.77, 0.92), vec3(0.97, 0.98, 1.0), smoothstep(0.3, 0.62, a * 0.5 + b * 0.5 + (vShade - 1.0) * 1.5));
            col = mix(col * (0.78 + c * 0.4), white * vShade, cap * (1.0 - rock * 0.86));
          }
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
    const land = new THREE.Mesh(new THREE.RingGeometry(106, 165, 120, 1), new THREE.MeshLambertMaterial({ color: new THREE.Color(cfg.grass[1]).multiplyScalar(cfg.snow ? .95 : .7) }));
    land.rotation.x = -PI / 2;
    land.position.y = .22;
    scene.add(land);
    const kinds = cfg.pines.map(c => ({ geo: Props.pine(...c, cfg.snow), list: [] }))
      .concat(cfg.pineShare < .5 ? cfg.leaves.map(c => ({ geo: Props.broad(...c, 0), list: [] })) : []);
    for (let i = 0; i < (quality !== 'low' ? 760 : 260); i++) {
      const a = rnd() * PI * 2, r = 107 + Math.pow(rnd(), 1.5) * 16;
      kinds[Math.floor(rnd() * kinds.length)].list.push({ x: Math.sin(a) * r, y: -.1, z: Math.cos(a) * r, s: 1.3 + rnd() * 1.5, h: .9 + rnd() * .5, ry: rnd() * 7 });
    }
    for (const k of kinds) if (k.list.length) scene.add(Props.forest(k.geo, Props.lit(), k.list, false, { slices: 16 }));
  }

  // ---- 나무·풀·바위 ----
  const pickOf = (list, rnd) => list[Math.floor(rnd() * list.length)];
  const inWater = (x, z) => height(x, z) < 0;

  function plants(rnd) {
    const P = Props, low = quality === 'low', span = (a, b) => a + rnd() * (b - a);
    const sway = P.sway(.02, 1.2);
    const leaf = low ? null : P.leafy(.02, 1.2);
    const pines = cfg.pines.map(c => Object.assign(low ? { core: P.pine(...c, cfg.snow) } : P.pineLeaf(...c, cfg.snow), { list: [] }));
    const broads = cfg.leaves.map((c, i) => Object.assign(low ? { core: P.broad(...c) } : P.broadLeaf(...c, 5 + i * 11), { list: [] }));
    const tints = cfg.snow ? ['#ffffff', '#eef4f8'] : ['#ffffff', '#f2ffe2', '#fff0d8', '#e4f2e8', '#fffbe8'];
    const near = (x, z, p, r) => p && Math.hypot(x - p[0], z - p[1]) < r;
    farLeaves = [];
    let placed = 0;
    for (let i = 0; i < 2600 && placed < cfg.trees * (low ? .5 : 1); i++) {
      const x = span(-88, 88), z = span(-58, 74), y = height(x, z);
      const onSide = Math.abs(x) > 22 + rnd() * 3, behind = z > (cfg.beach ? 22 : 19) + rnd() * 4, farBank = cfg.farBank && z < -40;
      if (y < .2 || !(onSide || behind || farBank)) continue;
      if (near(x, z, cfg.cabin, 6) || near(x, z, cfg.lighthouse, 9) || (cfg.bridge && Math.abs(x - 40) < 3 && z < 0)) continue;
      const kind = rnd() < cfg.pineShare ? pickOf(pines, rnd) : pickOf(broads, rnd);
      kind.list.push({ x, y: y - .15, z, s: span(.85, 1.75), h: span(.85, 1.25), ry: rnd() * 7, c: low ? null : pickOf(tints, rnd) });
      placed++;
    }
    for (const k of pines.concat(broads)) if (k.list.length) {
      scene.add(P.forest(k.core, sway, k.list, !low));
      if (!k.leaves) continue;
      // 잎은 안쪽 덩어리 다음에 그려서 가려진 잎을 건너뛴다
      const close = p => !k.far || quality === 'best' || Math.hypot(p.x, p.z) < 42;
      scene.add(P.forest(k.leaves, leaf, k.list.filter(close), false, { order: 1 }));
      if (!k.far) continue;
      const rest = P.forest(k.far, leaf, k.list.filter(p => !close(p)), false, { order: 1 });
      scene.add(rest);
      farLeaves.push(rest); // 물에 비칠 때는 뺀다. 흐려서 안쪽 덩어리만으로도 나무로 보인다
    }

    const bushes = [], rocks = [], flowers = [], grass = [], reeds = [], lilies = [];
    for (let i = 0; i < 160; i++) {
      const x = span(-45, 45), z = span(-3, 40), y = height(x, z);
      if (y < .2 || (Math.abs(x) < 14 && z < 18) || near(x, z, cfg.cabin, 4)) continue;
      bushes.push({ x, y: y - .08, z, s: span(.5, 1.3), ry: rnd() * 7, c: low ? null : '#ffffff' }); // 나무와 재질을 같이 쓰므로 색도 똑같이 있어야 한다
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
      if (cfg.snow || height(x, z) < .2 || (cfg.beach && z < 14) || Math.abs(x - Math.sin(z * .21) * 1.6) < 1.2) continue;
      flowers.push({ x, y: height(x, z), z, s: span(.55, 1), ry: rnd() * 7, c: pickOf(flowerColors, rnd) });
    }
    for (let i = 0; i < (low ? 3200 : quality === 'best' ? 34000 : 17000); i++) {
      const x = span(-1, 1), z = -2.7 + Math.pow(rnd(), 1.35) * 30;
      grassAt(Math.sign(x) * Math.pow(Math.abs(x), 1.25) * 27, z);
    }
    function grassAt(x, z) {
      const y = height(x, z);
      if (y < .2 || (cfg.beach && z < 14) || Math.abs(x - Math.sin(z * .21) * 1.6) < .9 || Math.hypot(x + 6.5, z - 3) < 1.5 || (z < -1.7 && rnd() < .6) || (cfg.snow && rnd() < .86)) return;
      // 무리 지어 길고 짧게
      const thick = .5 + .5 * Math.sin(x * .9 + Math.sin(z * .7) * 2) * Math.sin(z * .8 + 1);
      grass.push({ x, y: y - .02, z, s: .13 + thick * .2 + rnd() * .1, ry: rnd() * 7, c: pickOf(cfg.tuft || cfg.grass, rnd) });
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
    lawn = P.forest(P.tuft(rnd), P.sway(.2, 0, true), grass, false, { order: 1 });
    const shrub = [cfg.leaves[0][0], cfg.snow ? '#6f8f84' : cfg.grass[1]];
    if (low) scene.add(P.scatter(P.bush(...shrub), sway, bushes));
    else { const b = P.bushLeaf(...shrub); scene.add(P.forest(b.core, sway, bushes, true), P.forest(b.leaves, P.leafy(.03, .1), bushes, false, { order: 1 })); }
    scene.add(P.forest(P.rock(), solid, rocks, !low),
      P.scatter(P.flower(), P.sway(.3, 0), flowers), P.scatter(P.stem(), P.sway(.3, 0), flowers.map(f => Object.assign({}, f, { c: null }))), lawn,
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
    fire = { flames: camp.flames, light: warm, x: -6.5, z: 3 };
    smokeAt.push([-6.5, 1.1, 3, .5]);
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
      const c = P.cabin(cfg.snow), [x, z, ry] = cfg.cabin;
      c.group.position.set(x, height(x, z) - .1, z);
      c.group.rotation.y = ry;
      scene.add(c.group);
      windows = c.glass;
      smokeAt.push([x + Math.cos(ry) * 1.2, height(x, z) + 4.8, z - Math.sin(ry) * 1.2, 1]);
    }
    creatures(rnd);
    if (cfg.snow) icescape(rnd);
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
      scene.add(P.scatter(P.rock(), P.lit(), rocks, quality !== 'low'));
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

  // 장소마다 사는 것들: 호수의 오리 가족, 저수지의 왜가리, 빙호의 물범
  function creatures(rnd) {
    const P = Props;
    crewAt = null;
    if (cfg.ducks) for (let i = 0; i < 4; i++) {
      const d = P.duck(i === 0);
      d.scale.setScalar(i > 1 ? .62 : 1);
      scene.add(d);
      floaters.push({ o: d, y: .02, roll: .03, k: 2.1, at: i, swim: { x: -9, z: -15.5, r: 4.6, speed: .11, at: 1 - i * .26 } });
    }
    if (cfg.heron) {
      const h = P.heron();
      h.position.set(-9.6, height(-9.6, -4.6) + .02, -4.6);
      h.scale.setScalar(1.05);
      scene.add(h);
      crewAt = { o: h, yaw: 1.3 };
    }
  }

  // 얼음 조각, 먼 얼음산, 물범, 눈사람
  function icescape(rnd) {
    const P = Props, ice = P.lit(), far = [];
    for (let i = 0; i < 60; i++) {
      const x = (rnd() * 2 - 1) * 62, z = -9 - rnd() * 74;
      if ((Math.abs(x) < 15 && z > -40) || height(x, z) > -.3) continue;
      far.push({ x, y: .04, z, s: .7 + rnd() * rnd() * 3.4, h: .6 + rnd() * .5, ry: rnd() * 7 });
    }
    for (let i = 0; i < 46; i++) { // 물가에 밀려온 살얼음
      const x = (rnd() < .5 ? -1 : 1) * (7.6 + rnd() * 24);
      if (Math.abs(x - Controls.DOCK.x) < 2.4) continue;
      far.push({ x, y: .02, z: -3.9 - rnd() * 2.6, s: .22 + rnd() * .6, h: .5, ry: rnd() * 7 });
    }
    scene.add(P.scatter(P.floe(), ice, far, quality !== 'low'));
    for (const [x, z, s, seed] of [[-31, -50, 5.4, 1], [27, -62, 7.6, 2.3], [-7, -88, 9.5, 4.1], [52, -44, 5, 5.2]]) {
      const b = new THREE.Mesh(P.berg(seed), P.lit());
      b.position.set(x, .2, z);
      b.scale.set(s, s * .92, s);
      b.rotation.y = seed;
      scene.add(b);
      floaters.push({ o: b, y: .2, roll: .006, k: .3, at: seed });
    }
    const raft = new THREE.Mesh(P.floe(), P.lit()), s = P.seal();
    raft.scale.set(1.75, 1.6, 1.45);
    raft.position.set(-12.5, .03, -16);
    s.scale.set(.62, .68, .74);
    s.position.y = .09;
    s.rotation.y = 1.1;
    raft.add(s);
    scene.add(raft);
    floaters.push({ o: raft, y: .03, roll: .02, k: .9, at: 2 });
    const man = P.snowman();
    man.position.set(-9.6, height(-9.6, -.4) - .06, -.4);
    man.rotation.y = .75;
    scene.add(man);
  }

  // ---- 분위기: 새, 물고기 그림자, 비, 반딧불, 물방울 ----
  function points(n, color, size, additive) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3));
    // 점이 네모로 보이지 않게 둥근 그림을 씌운다
    const dot = Props.shared('dot', 32, 32, g => {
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

  const glow = (g, w, h, stops) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    stops.forEach(([at, a]) => grad.addColorStop(at, `rgba(255,255,255,${a})`));
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  };
  const ART = {
    haze: () => Props.shared('haze', 128, 64, (g, w, h) => {
      const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
      grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.setTransform(1, 0, 0, .5, 0, 16); g.fillStyle = grad; g.fillRect(0, -32, w, h * 2);
    }),
    puff: () => Props.shared('puff', 64, 64, (g, w, h) => glow(g, w, h, [[0, .55], [.5, .28], [1, 0]])),
    // 솟는 물막: 위로 갈수록 갈라지는 물줄기
    film: () => Props.shared('film', 256, 128, (g, w, h) => {
      for (let i = 0; i < 150; i++) {
        const x = i / 150 * w, top = 8 + Math.abs(Math.sin(i * 1.7) * 30 + Math.sin(i * .61) * 26), grad = g.createLinearGradient(0, top, 0, h);
        grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(.16, 'rgba(255,255,255,.85)'); grad.addColorStop(.6, 'rgba(255,255,255,.42)'); grad.addColorStop(1, 'rgba(255,255,255,.05)');
        g.fillStyle = grad;
        g.fillRect(x, top, 1 + (i % 3) * .9, h - top);
        if (i % 4 === 0) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x, top + 1, 1.4 + (i % 3) * .7, 0, 7); g.fill(); }
      }
    }),
    // 수면에 번지는 거품 고리
    foam: () => Props.shared('foam', 256, 256, g => {
      g.translate(128, 128);
      for (let i = 0; i < 520; i++) {
        const a = i * 2.399, r = 96 + Math.sin(a * 5) * 7 + Math.sin(i * 7.3) * 13;
        g.fillStyle = `rgba(255,255,255,${.25 + .5 * Math.abs(Math.sin(i * 3.1))})`;
        g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 1.5 + Math.abs(Math.sin(i * 1.3)) * 4.2, 0, 7); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke();
    }),
    aim: () => Props.shared('aim', 256, 256, g => {
      g.translate(128, 128); g.strokeStyle = '#fff'; g.lineCap = 'round';
      g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.stroke();
      g.lineWidth = 4; g.globalAlpha = .55; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.stroke();
      g.globalAlpha = 1; g.lineWidth = 9;
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -122); g.lineTo(0, -84); g.stroke(); }
    }),
    // 물고기 뒤에서 퍼지는 빛살
    rays: () => Props.shared('rays', 512, 512, g => {
      g.translate(256, 256);
      // 옅은 살을 여러 겹 겹쳐 가장자리를 부드럽게
      for (let i = 0; i < 22; i++) for (let k = 1; k <= 7; k++) {
        const w = (.016 + Math.abs(Math.sin(i * 2.3)) * .05) * k / 4, r = 170 + Math.abs(Math.sin(i * 1.37)) * 84, grad = g.createRadialGradient(0, 0, 8, 0, 0, r);
        grad.addColorStop(0, 'rgba(255,255,255,.09)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad; g.save(); g.rotate(i / 22 * Math.PI * 2 + Math.sin(i * 5) * .1); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -w, w); g.fill(); g.restore();
      }
      const core = g.createRadialGradient(0, 0, 4, 0, 0, 200);
      core.addColorStop(0, 'rgba(255,255,255,.75)'); core.addColorStop(.4, 'rgba(255,255,255,.2)'); core.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = core; g.fillRect(-256, -256, 512, 512);
    })
  };

  // 장소마다 다른 바람 속 풍경
  const AIR = {
    lake: { kind: 'seed', n: 44, size: .04, colors: ['#fffdf0', '#fff3c4'], fall: .1, wind: [.4, .12], day: true },
    river: { kind: 'leaf', n: 84, size: .15, colors: ['#e08a2c', '#c9502f', '#e2b53b', '#a93f2a', '#d9702e'], fall: .75, wind: [1.15, .25] },
    reservoir: { kind: 'petal', n: 110, size: .095, colors: ['#f6cbd7', '#f0b4c6', '#fbe3ea'], fall: .5, wind: [.6, .2] },
    sea: { kind: 'seed', n: 26, size: .03, colors: ['#ffffff'], fall: .05, wind: [1.6, .5], day: true },
    glacier: { kind: 'snow', n: 170, size: .035, colors: ['#ffffff', '#dff0ff'], fall: .34, wind: [.45, .15] }
  };
  const BUTTERFLIES = { lake: ['#f4d35e', '#33302a'], river: ['#e8833a', '#2c211b'], reservoir: ['#f3f0ff', '#6d5b86'] };

  function atmosphere(rnd) {
    const low = quality === 'low';
    drifts = [];
    const air = AIR[place], blow = o => { const d = Props.drift(o); scene.add(d.mesh); drifts.push(Object.assign(d, { when: o })); return d; };
    if (air) blow(Object.assign({}, air, { n: Math.round(air.n * (low ? .5 : 1)) }));
    storm = blow(cfg.snow ? { kind: 'snow', n: low ? 520 : 1500, size: .11, colors: ['#ffffff', '#eef6ff'], fall: 1.5, wind: [1.1, .35], box: [15, 8, 15] }
      : { kind: 'rain', n: low ? 420 : 1300, colors: ['#c8dbe6'], fall: 19, wind: [.8, 0], box: [17, 8, 17] });
    storm.storm = true;

    // 새: 바다는 갈매기, 다른 곳은 먼 하늘의 산새
    const gull = cfg.beach;
    birds = Object.assign(Props.flock(gull ? Props.birdShape('#c9d2d8', '#2e343a', '#fbfcfc') : Props.birdShape('#39434a', '#20272c', '#5b656b'), gull ? 9 : 6), { all: [] });
    for (let i = 0; i < birds.n; i++) birds.all.push({ r: (gull ? 11 : 26) + rnd() * 26, h: (gull ? 6 : 12) + rnd() * 9, at: rnd() * 7, z: gull ? -26 - rnd() * 14 : -36, speed: (gull ? .16 : .1) + rnd() * .06, s: gull ? 1 : .9, x: 0, y: 0 });
    scene.add(birds.mesh);
    butterflies = null;
    if (BUTTERFLIES[place]) {
      butterflies = Object.assign(Props.flock(Props.butterflyShape(...BUTTERFLIES[place]), 7), { all: [] });
      for (let i = 0; i < 7; i++) butterflies.all.push({ x: (i % 2 ? 1 : -1) * (2.6 + rnd() * 7), z: -2.2 + rnd() * 5, k: rnd() * 40, s: .1 + rnd() * .05 });
      scene.add(butterflies.mesh);
    }

    // 물속에 비치는 물고기 그림자. 맨 앞 것이 내 찌를 노린다
    shadows = [];
    for (let i = 0; i < 7; i++) {
      const mesh = Props.fishShadow();
      mesh.renderOrder = 1;
      scene.add(mesh);
      shadows.push({ mesh, u: mesh.material.uniforms, len: .5 + rnd() * .6, cx: rnd() * 24 - 12, cz: -8 - rnd() * 13, r: 1.5 + rnd() * 3.5, at: rnd() * 7, speed: (.12 + rnd() * .18) * (rnd() < .5 ? -1 : 1), x: rnd() * 24 - 12, z: -9 - rnd() * 13, yaw: 0, ph: rnd() * 9, seen: 1 });
    }
    lurker = Object.assign(shadows.shift(), { seen: 0, flee: 0 });

    flies = points(80, 0xd8ff7a, .11, true);
    flies.userData.at = Array.from({ length: 80 }, () => {
      const x = (rnd() < .5 ? -1 : 1) * (4 + rnd() * 18), z = -7 + rnd() * 16;
      return { x, y: .5 + rnd() * 1.8, z, k: rnd() * 9 };
    });
    // 물이 튈 때 솟는 물막. 앞의 넷은 왕관, 뒤의 둘은 큰 물기둥
    crowns = Array.from({ length: 6 }, (_, i) => {
      const tall = i > 3, mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, tall ? .5 : .62, 1, 28, 1, true), new THREE.MeshBasicMaterial({ map: ART.film(), color: 0xeefaff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      return { mesh, tall, t: 1, power: 0 };
    });
    rings = Array.from({ length: 10 }, () => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ART.foam(), transparent: true, depthWrite: false }));
      mesh.rotation.x = -PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { mesh, t: 1, size: 1 };
    });
    // 새벽과 밤, 물 위에 낮게 깔리는 안개
    mist = Array.from({ length: quality !== 'low' ? 12 : 5 }, () => {
      const s = Props.sprite(ART.haze(), 34 + rnd() * 22, 5 + rnd() * 3);
      s.position.set(rnd() * 110 - 55, 1.3 + rnd() * .8, -30 - rnd() * 55);
      s.userData.at = s.position.x;
      s.renderOrder = 2;
      scene.add(s);
      return s;
    });
    // 굴뚝과 모닥불의 연기
    smoke = [];
    for (const [x, y, z, big] of smokeAt) for (let i = 0; i < 5; i++) {
      const s = Props.sprite(ART.puff(), 1, 1);
      s.userData = { x, y, z, big, k: i / 5, spin: rnd() * 6 };
      s.material.fog = true;
      s.renderOrder = 2;
      scene.add(s);
      smoke.push(s);
    }
    // 물에 떠서 흘러가는 잎
    litter = null;
    if (cfg.litter) {
      const n = low ? 14 : 30, geo = new THREE.CircleGeometry(.5, 6);
      geo.scale(.62, 1, 1);
      geo.rotateX(-PI / 2);
      litter = { mesh: new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), n), all: [] };
      litter.mesh.frustumCulled = false;
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) { litter.all.push({ x: rnd() * 80 - 40, z: -5.5 - rnd() * 24, k: rnd() * 7, s: .1 + rnd() * .1 }); litter.mesh.setColorAt(i, c.set(pickOf(cfg.litter, rnd))); }
      scene.add(litter.mesh);
    }
    drops = Props.grains(low ? 260 : 460, false);
    sparks = Props.grains(low ? 140 : 300, true);
    scene.add(drops.mesh, sparks.mesh);
    trail = wakeStrip();
    scene.add(trail.mesh);
  }

  // 물고기가 지나간 자리에 남는 물살
  function wakeStrip() {
    const N = 26, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 9), fade = new Float32Array(N * 3), index = [];
    geo.setAttribute('side', new THREE.BufferAttribute(new Float32Array(N * 3).map((_, i) => i % 3 - 1), 1));
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('fade', new THREE.BufferAttribute(fade, 1).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < N - 1; i++) for (const j of [0, 1]) { const p = i * 3 + j; index.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); }
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, bright: { value: 1 } },
      vertexShader: 'attribute float fade, side; varying float vFade; varying vec3 vAt; varying float vSide; void main() { vFade = fade; vAt = position; vSide = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time, bright; varying float vFade, vSide; varying vec3 vAt;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          float e = abs(vSide), foam = n(vAt.xz * 5.0 + time * 0.2) * 0.6 + n(vAt.xz * 13.0) * 0.4;
          float a = smoothstep(1.0, 0.75, e) * (0.3 + 0.7 * smoothstep(0.35, 0.8, e)) * smoothstep(0.36, 0.7, foam + vFade * 0.24);
          gl_FragColor = vec4(vec3(0.95, 0.985, 1.0) * bright, a * vFade * 0.85);
        }`
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    const nodes = [];
    let wait = 0;
    return {
      mesh,
      // power 0 이면 새 물살은 안 생기고 남은 것만 옅어진다
      update(dt, x, z, power) {
        for (const n of nodes) n.age += dt;
        while (nodes.length && nodes[nodes.length - 1].age > 1.7) nodes.pop();
        const head = nodes[0], far = head ? Math.hypot(x - head.x, z - head.z) : 9;
        if (power > 0 && ((wait -= dt) <= 0 || far > .4) && far > .06) {
          if (far > 3) nodes.length = 0;
          nodes.unshift({ x, z, dx: head && far < 3 ? (x - head.x) / far : 0, dz: head && far < 3 ? (z - head.z) / far : 1, age: 0, power });
          if (nodes.length > N) nodes.pop();
          wait = .06;
        }
        mesh.visible = nodes.length > 1;
        if (!mesh.visible) return;
        for (let i = 0; i < N; i++) {
          const n = nodes[Math.min(i, nodes.length - 1)], w = (.1 + n.age * .62) * (.55 + n.power * .6), y = surface(n.x, n.z) + .035;
          for (let j = 0, k = i * 9; j < 3; j++, k += 3) { pos[k] = n.x + n.dz * w * (j - 1); pos[k + 1] = y; pos[k + 2] = n.z - n.dx * w * (j - 1); }
          fade[i * 3] = fade[i * 3 + 1] = fade[i * 3 + 2] = i < nodes.length ? Math.max(0, 1 - n.age / 1.7) * n.power * (i ? 1 : .3) : 0;
        }
        geo.attributes.position.needsUpdate = geo.attributes.fade.needsUpdate = true;
        mesh.material.uniforms.time.value = clock;
        mesh.material.uniforms.bright.value = dayLight;
      },
      clear() { nodes.length = 0; mesh.visible = false; }
    };
  }

  const surface = (x, z) => Water.wave(x, z, clock, cfg.water.amp);
  const WATER_DROP = new THREE.Color(), SPARK = new THREE.Color();

  function ring(x, z, size, slow = 1) {
    const r = rings.find(r => r.t >= 1) || rings.reduce((a, b) => (a.t > b.t ? a : b));
    Object.assign(r, { t: 0, size, slow, x, z });
    r.mesh.rotation.z = Math.random() * 7;
  }

  function spray(x, y, z, n, up, out, size = .05) {
    WATER_DROP.setRGB(.86, .95, 1).multiplyScalar(.35 + dayLight * .65);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, v = (.3 + Math.random()) * out;
      drops.add(x + Math.cos(a) * .06, y, z + Math.sin(a) * .06, Math.cos(a) * v, up * (.35 + Math.random() * .75), Math.sin(a) * v, WATER_DROP, size * (.5 + Math.random()), 1.6, 9.8, .2, -.02);
    }
  }

  function splash(x, z, power) {
    water.ripple(x, z, Math.min(1.4, power));
    if (power >= .5) {
      const c = crowns.find(c => !c.tall && c.t >= 1) || crowns[0];
      Object.assign(c, { t: 0, power, x, z, wide: 1 });
      ring(x, z, .8 * power);
    }
    spray(x, .05, z, Math.round((quality !== 'low' ? 40 : 22) * power), 1.6 + 2.2 * power, 1.15 * power, .035 + .025 * power);
  }

  // 큰 고기가 솟을 때의 물기둥
  function column(x, z, high) {
    const c = crowns.find(c => c.tall && c.t >= 1) || crowns[4];
    Object.assign(c, { t: 0, power: high, x, z, wide: .55 });
    ring(x, z, .75 * high); ring(x, z, 1.25 * high, .6);
    water.ripple(x, z, 1.4);
    spray(x, .1, z, quality !== 'low' ? 130 : 60, 3.4 * high, 1.1 * high, .06);
  }

  // 빛 가루: 위로 천천히 떠오르며 반짝인다
  function shimmer(at, n, color, spread, up, size = .06, time = 1.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, b = Math.random() * 2 - 1, r = spread * (.3 + Math.random() * .7);
      SPARK.set(color).lerp(WHITE, Math.random() * .5).multiplyScalar(.9);
      sparks.add(at.x + Math.cos(a) * r * .4, at.y + b * spread * .3, at.z + Math.sin(a) * r * .4, Math.cos(a) * r * .9, up * (.4 + Math.random()), Math.sin(a) * r * .9, SPARK, size * (.5 + Math.random()), time * (.6 + Math.random() * .7), .5, 1.1);
    }
  }
  const WHITE = new THREE.Color('#ffffff');

  // ---- 손에 든 것: 팔·낚싯대·릴 ----
  const LINE = 28, rest = { x: .3, y: -.255, z: -.66, rx: -.88, ry: .02, rz: .06 };
  const hand = Object.assign({}, rest), want = Object.assign({}, rest), flex = { x: 0, z: .05, vx: 0, vz: 0, tx: 0, tz: 0, kick: 0 };
  const sway = { x: 0, y: 0, yaw: 0, pitch: 0 }, rope = new Float32Array(LINE * 3), ropeWas = new Float32Array(LINE * 3), laid = new Float32Array((LINE + 9) * 3);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Quaternion(), tipAt = new THREE.Vector3(), mouth = new THREE.Vector3();
  let gearKey = '', ropeLen = .5, ropeMode = 'hang', ropeFresh = true, crankTurn = 0, crankSpeed = 0, leftGrip = 0, bobAt = { y: 0, v: 0, tx: 0, tz: 0, back: 0, sink: 0 };

  function tackle(s) {
    const r = s.rod || DATA.rods[0], l = s.reel || {}, key = [r.id, r.color, r.plus, l.id, l.color, l.plus, !!cfg.snow, scene.uuid].join();
    if (key === gearKey) return;
    gearKey = key;
    if (gear) { Props.dispose(gear.group); Props.dispose(cradle); }
    gear = Props.rig({ rod: { id: r.id, color: r.color, plus: r.plus || 0 }, reel: l, snow: cfg.snow });
    cradle = Props.palm(cfg.snow);
    camera.add(gear.group, cradle);
    gear.group.rotation.order = 'YXZ';
  }

  function makeBobber() {
    const P = Props;
    bobber = new THREE.Group();
    // 길쭉한 막대찌: 물 위로 나온 줄무늬 끝이 오르내리는 것이 보여야 한다
    bobberTop = new THREE.MeshLambertMaterial({ color: '#e4483b', emissive: '#e4483b', emissiveIntensity: .25 });
    const paint = (geo, m, y, sy = 1) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.scale.y = sy; bobber.add(o); return o; };
    const white = new THREE.MeshLambertMaterial({ color: 0xf6f2e8, emissive: 0xf6f2e8, emissiveIntensity: .12 }), dark = new THREE.MeshLambertMaterial({ color: 0x23323a });
    paint(new THREE.SphereGeometry(.082, 16, 12, 0, PI * 2, 0, PI / 2), bobberTop, .02, 1.5);
    paint(new THREE.SphereGeometry(.082, 16, 12, 0, PI * 2, PI / 2, PI / 2), white, .02, 1.9);
    paint(P.cyl(.013, .017, .11, 8), white, .185);
    paint(P.cyl(.0125, .013, .1, 8), bobberTop, .29);
    paint(P.cyl(.012, .0125, .07, 8), dark, .375);
    paint(P.cyl(.0115, .012, .1, 8), bobberTop, .46);
    paint(P.ball(.022, 10, 8), bobberTop, .52);
    paint(P.cyl(.007, .007, .16, 6), dark, -.2);
    alarm = P.sprite(P.shared('alarm', 128, 128, g => {
      g.translate(64, 64);
      g.fillStyle = 'rgba(8,26,35,.9)'; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.fill();
      g.strokeStyle = '#f5bd4f'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#ffd36e'; g.beginPath(); g.moveTo(-9, -32); g.quadraticCurveTo(0, -38, 9, -32); g.lineTo(5, 9); g.quadraticCurveTo(0, 13, -5, 9); g.closePath(); g.fill();
      g.beginPath(); g.arc(0, 25, 7.5, 0, 7); g.fill();
    }), .7, .7);
    alarm.position.y = 1.15;
    bobber.add(alarm);
    scene.add(bobber);
    line = P.cord(LINE + 9);
    scene.add(line);
    // 힘을 모을 때 떨어질 자리
    marker = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ART.aim(), color: 0xfff2c8, transparent: true, opacity: .8, depthWrite: false }));
    marker.rotation.x = -PI / 2;
    marker.visible = false;
    marker.renderOrder = 2;
    scene.add(marker);
  }

  const forward = () => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

  // 화면에서는 먼 거리를 조금 당긴다. 던진 만큼 멀어지되 찌와 물고기가 점처럼 작아지지 않게
  function aim(dist) {
    dist = 5.5 + (dist - 5) * .62;
    const f = forward(), c = camera.position;
    const z = Math.max(cfg.farBank ? -33 : -36, Math.min(-6, c.z + f.z * dist));
    return { x: Math.max(-29, Math.min(29, c.x + f.x * dist)), z };
  }

  const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
  const ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pose = (x, y, z, rx, ry, rz) => { want.x = x; want.y = y; want.z = z; want.rx = rx; want.ry = ry; want.rz = rz; };

  // 낚시 흐름에 맞춰 팔을 옮긴다. 기다릴 때는 낮추고, 던질 때는 젖혔다가 휘두르고, 싸울 때는 세워 버틴다
  function moveHands(s, dt, walking) {
    const f = s.fishing, holding = !!s.holding;
    let rate = 9, crank = 0, grab = 0;
    if (phase === 'charge') {
      const p = ease(f.power);
      pose(.3 + p * .1, -.3 + p * .16, -.62 + p * .1, -.88 + p * 1.62, .02 - p * .1, .06 - p * .34);
      if (f.power > .9) want.x += Math.sin(clock * 47) * .0022;
      rate = 13;
    } else if (phase === 'flying') {
      // 채찍질: 앞으로 확 휘두르고, 줄이 풀리는 동안 앞으로 뻗은 채 멈춘다
      if (f.t < .15) { pose(.2, -.19, -.8, -1.5, .1, .08); rate = 27; }
      else { pose(.27, -.3, -.72, -1.24, -.02, 0); rate = 7; }
    } else if (phase === 'waiting') pose(.31, -.33, -.63, -1.06, -.13, -.07);
    else if (phase === 'bite') { pose(.3, -.32, -.64, -1.12, -.13, -.05); rate = 16; }
    else if (phase === 'reeling') {
      const load = f.tension, tired = f.mood === 'tired', up = holding ? .2 : -.04;
      pose(.25, -.285 + load * .02, -.6 + load * .03, -.92 + up + (f.mood === 'run' ? -.1 : 0) + (tired ? .1 : 0) + Math.max(0, f.dir || 0) * .14, -.05, .02 + (f.dir || 0) * (f.dir > 0 ? .4 : .2));
      const shiver = Math.max(0, load - .55) * .014 + (f.strain || 0) * .012;
      want.x += Math.sin(clock * 61) * shiver; want.y += Math.sin(clock * 53 + 1) * shiver;
      if (hooked < .3) { want.rx += .5 * (1 - hooked / .3); rate = 20; } // 챔질: 위로 확 채 올린다
      crank = holding && hooked > .16 ? 13 * (f.mood === 'run' ? .4 : tired ? 1.5 : 1 + (f.flow || 0) * .35) : f.mood === 'run' ? -7 * load : 0;
      grab = 1;
    } else if (phase === 'caught') { pose(.52, -.46, -.6, -.52, -.42, -.5); rate = 6; }
    else if (phase === 'lost') { pose(.3, -.3, -.62, -.74, .02, .1); rate = 8; }
    else pose(rest.x, rest.y, rest.z, rest.rx, rest.ry, rest.rz);
    if (ropeMode === 'back') { crank = 26; grab = 1; }
    const was = hand.rx;
    for (const k in want) hand[k] = toward(hand[k], want[k], rate, dt);

    // 몸을 돌리거나 걸으면 손이 조금 늦게 따라온다
    sway.x = toward(sway.x, clamp((yaw - sway.yaw) / dt * .012, -.09, .09), 10, dt);
    sway.y = toward(sway.y, clamp((pitch - sway.pitch) / dt * .012, -.06, .06), 10, dt);
    sway.yaw = yaw; sway.pitch = pitch;
    const step = walking ? 1 : 0, g = gear.group;
    g.position.set(hand.x + sway.x * .35 + Math.sin(clock * 4.25) * .009 * step, hand.y + Math.sin(clock * 1.4) * .0028 - Math.abs(Math.sin(clock * 4.25)) * .012 * step - sway.y * .2, hand.z);
    g.scale.setScalar(.88);
    g.rotation.set(hand.rx + sway.y * .8, hand.ry + sway.x, hand.rz + sway.x * .5 + Math.sin(clock * 1.1) * .004);
    // 세로 화면에서는 손이 화면 밖으로 나가지 않게 안쪽으로
    if (camera.aspect < 1) { g.position.x *= .5 + camera.aspect * .2; g.position.z -= .14; g.position.y -= .1; }

    crankSpeed = toward(crankSpeed, crank, 12, dt);
    crankTurn += crankSpeed * dt;
    gear.crank.rotation.x = -crankTurn;
    const paying = phase === 'flying' ? 46 : crankSpeed * 1.6;
    gear.spool.rotation.x -= paying * dt;
    // 왼손은 감을 때 릴 손잡이를 잡고, 평소에는 아래로 내려가 있다
    leftGrip = toward(leftGrip, grab, 9, dt);
    const a = crankTurn, l = gear.left, seat = gear.seat.position;
    l.visible = leftGrip > .04;
    l.position.set(-.104 - (1 - leftGrip) * .22, seat.y - .004 + Math.cos(a) * .062 * leftGrip - (1 - leftGrip) * .34, seat.z - Math.sin(a) * .062 * leftGrip - (1 - leftGrip) * .1);
    l.rotation.set(Math.sin(a) * .12, 0, (1 - leftGrip) * .5);
    return (hand.rx - was) / Math.max(dt, .001);
  }

  // 휘어짐은 용수철: 물고기 쪽으로 끌리고, 갑자기 놓이면 출렁인다
  function flexRod(s, dt, swing) {
    const f = s.fishing;
    let load = .05, shake = 0;
    if (phase === 'reeling') { load = .26 + f.tension * 1.05; shake = (f.mood === 'run' || f.mood === 'jump' ? .12 : f.mood === 'tired' ? .01 : .045) * (.4 + f.tension); }
    else if (phase === 'bite') { load = .5; shake = .1; }
    else if (phase === 'waiting') load = f.nibble > 0 ? .17 + Math.sin(clock * 40) * .05 : .06;
    else if (phase === 'caught') load = .12;
    let tx = 0, tz = load;
    if (ropeMode === 'out' && phase !== 'flying') {
      A.set(rope[(LINE - 1) * 3], rope[(LINE - 1) * 3 + 1], rope[(LINE - 1) * 3 + 2]).sub(tipAt).normalize().applyQuaternion(Q.setFromRotationMatrix(gear.group.matrixWorld).invert());
      const side = Math.hypot(A.x, A.z) || 1;
      tx = A.x / side * load; tz = A.z / side * load;
    }
    // 휘두르는 빠르기만큼 뒤로 눕는다
    tz += clamp(-swing * .075, -1.15, 1.15);
    tx += Math.sin(clock * 31) * shake; tz += Math.sin(clock * 37 + 2) * shake + flex.kick;
    flex.kick = toward(flex.kick, 0, 9, dt);
    for (let left = Math.min(dt, .1); left > 1e-5; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      flex.vx += ((tx - flex.x) * 300 - flex.vx * 16) * h; flex.vz += ((tz - flex.z) * 300 - flex.vz * 16) * h;
      flex.x = clamp(flex.x + flex.vx * h, -1.9, 1.9); flex.z = clamp(flex.z + flex.vz * h, -1.9, 1.9);
    }
    gear.flex.set(flex.x, flex.z);
    camera.updateMatrixWorld();
    Props.rodPoint(flex.x, flex.z, Props.ROD.y0 + Props.ROD.len, tipAt);
    tipAt.applyMatrix4(gear.group.matrixWorld);
  }

  // ---- 낚싯줄 ----
  // 점을 이은 밧줄. 끝이 묶여 있으면 찌나 물고기까지, 풀려 있으면 매달려 흔들린다
  function pull(dt, end, slack) {
    const last = (LINE - 1) * 3, seg = ropeLen / (LINE - 1);
    if (ropeFresh || Math.hypot(rope[0] - tipAt.x, rope[1] - tipAt.y, rope[2] - tipAt.z) > 4) {
      for (let i = 0; i < LINE; i++) { const k = i / (LINE - 1), j = i * 3; rope[j] = ropeWas[j] = end ? tipAt.x + (end.x - tipAt.x) * k : tipAt.x; rope[j + 1] = ropeWas[j + 1] = end ? tipAt.y + (end.y - tipAt.y) * k : tipAt.y - ropeLen * k; rope[j + 2] = ropeWas[j + 2] = end ? tipAt.z + (end.z - tipAt.z) * k : tipAt.z; }
      ropeFresh = false;
    }
    const n = Math.max(1, Math.min(8, Math.round(dt * 90))), h = dt / n;
    for (let step = 0; step < n; step++) {
      for (let j = 3; j <= last; j += 3) {
        const drag = end ? .968 : .985;
        for (let a = 0; a < 3; a++) { const v = (rope[j + a] - ropeWas[j + a]) * drag; ropeWas[j + a] = rope[j + a]; rope[j + a] += v; }
        rope[j + 1] -= 9.8 * h * h;
      }
      for (let it = 0; it < (end ? 9 : 14); it++) {
        rope[0] = tipAt.x; rope[1] = tipAt.y; rope[2] = tipAt.z;
        if (end) { rope[last] = end.x; rope[last + 1] = end.y; rope[last + 2] = end.z; }
        for (let j = 0; j < last; j += 3) {
          const dx = rope[j + 3] - rope[j], dy = rope[j + 4] - rope[j + 1], dz = rope[j + 5] - rope[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          const far = (d - seg) / d, a = j === 0 ? 0 : j + 3 === last && !end ? .9 : .5, b = j === 0 ? 1 : j + 3 === last && !end ? .1 : .5;
          rope[j] += dx * far * a; rope[j + 1] += dy * far * a; rope[j + 2] += dz * far * a;
          rope[j + 3] -= dx * far * b; rope[j + 4] -= dy * far * b; rope[j + 5] -= dz * far * b;
        }
      }
    }
    if (end) { rope[last] = end.x; rope[last + 1] = end.y; rope[last + 2] = end.z; }
    // 팽팽하면 곧게 편다. 늘어지면 물 위에 눕는다
    const taut = end ? clamp(1 - slack * 30, 0, 1) : 0;
    for (let i = 1; i < LINE - 1; i++) {
      const j = i * 3, k = i / (LINE - 1);
      if (taut > 0) for (let a = 0; a < 3; a++) { const v = rope[a] + (rope[last + a] - rope[a]) * k; rope[j + a] += (v - rope[j + a]) * taut * .5; }
      const floor = rope[j + 2] < -1.8 ? surface(rope[j], rope[j + 2]) + .015 : LAND + .02;
      if (rope[j + 1] < floor) { rope[j + 1] = floor; ropeWas[j + 1] = floor; }
    }
  }

  function layLine() {
    // 릴에서 나와 고리를 하나씩 지나 끝으로
    const g = Props.ROD.guides, m = gear.group.matrixWorld;
    let n = 0;
    const put = v => { laid[n * 3] = v.x; laid[n * 3 + 1] = v.y; laid[n * 3 + 2] = v.z; n++; };
    put(A.set(0, Props.ROD.reel[1] + .03, Props.ROD.reel[2] + .034).applyMatrix4(m));
    for (let i = 0; i < g.length - 1; i++) {
      Props.rodPoint(flex.x, flex.z, g[i], A);
      Props.rodPoint(flex.x, flex.z, g[i] + .02, B);
      // 고리는 대의 위쪽에 달려 있다
      B.sub(A).normalize(); C.set(0, 0, 1).addScaledVector(B, -B.z).normalize();
      put(A.addScaledVector(C, .032 - i * .0032).applyMatrix4(m));
    }
    // 계산한 점은 살짝 다듬어서 그린다. 꺾인 자리가 실처럼 둥글어진다
    for (let i = 0; i < LINE; i++) for (let a = 0, j = i * 3, k = (n + i) * 3; a < 3; a++) {
      const p = Math.max(0, i - 2) * 3 + a, q = Math.max(0, i - 1) * 3 + a, r = Math.min(LINE - 1, i + 1) * 3 + a, t = Math.min(LINE - 1, i + 2) * 3 + a;
      laid[k + a] = i === 0 || i === LINE - 1 ? rope[j + a] : (rope[p] + rope[q] * 2 + rope[j + a] * 2 + rope[r] * 2 + rope[t]) / 8;
    }
    line.material.color.setRGB(.96, .97, .98).multiplyScalar(.3 + dayLight * .7);
    line.userData.lay(laid, n + LINE, camera.position, 2 * Math.tan(camera.fov * PI / 360) / Math.max(300, window.innerHeight));
  }

  // ---- 내 찌와 물고기 ----
  const fishLength = fish => (fish && fish.cm ? clamp(.52 + fish.cm / 100 * .95, .55, 3) : .55);
  const artOf = fish => { const k = fish && Object.values(DATA.fish).flat().find(k => k.name === fish.name); return k && k.art; };
  function modelOf(fish, length) {
    const art = artOf(fish);
    if (art) return Props.fish3d(art, length, fish.shiny);
    const junk = fish && DATA.junk.find(j => j.name === fish.name);
    return Props.junk3d(junk ? junk.shape : 'boot', length * .8);
  }
  function wag(g, phase, amount, bend) {
    const u = g.userData.skin;
    if (!u) return;
    u.uPhase.value = phase; u.uSwim.value = amount * g.userData.wag; u.uBend.value = bend || 0;
  }

  // 바늘에 걸린 고기. 싸움이 끝날 때까지 줄 끝에 있다
  function hookFish(fish) {
    if (foe) Props.dispose(foe.g);
    const len = fishLength(fish) * 1.25, g = modelOf(fish, len), b = bobber.position, c = camera.position; // 멀리서도 몸짓이 읽히게 조금 크게
    g.rotation.order = 'YZX';
    scene.add(g);
    const dx = target.x - c.x, dz = target.z - c.z, d = Math.hypot(dx, dz) || 1;
    foe = { g, len, junk: !artOf(fish), x: b.x, y: -.3, z: b.z, yaw: 0, roll: 0, pitch: 0, lat: 0, v: 0, y: -.3, tilt: Math.random() < .5 ? -1 : 1, speed: 0, ph: 0, spray: 0, was: 0, dx: dx / d, dz: dz / d, nx: c.x + dx * .1, nz: Math.min(-5.3, c.z - 2.6) };
  }

  function fight(f, dt) {
    if (!foe) hookFish(f.fish);
    const o = foe, run = f.mood === 'run', tired = f.mood === 'tired', air = f.mood === 'jump' && f.jumpT >= 0, warn = f.mood === 'jump' && f.jumpT < 0;
    const k = clamp(f.dist / (f.start || hookDist), 0, 1.5), room = .35 + k * .65, dir = f.dir || 0;
    // 옆으로 내달린 만큼은 천천히 되돌아온다
    const lat = run ? dir * 5.2 * room : o.junk || tired ? 0 : Math.sin(clock * .8) * 1.1 * room;
    o.v = toward(o.v, clamp((lat - o.lat) * 2.2, -5.5, 5.5), run ? 7 : 2.4, dt);
    o.lat += o.v * dt;
    let tx = o.nx + (target.x - o.nx) * k - o.dz * o.lat, tz = o.nz + (target.z - o.nz) * k + o.dx * o.lat;
    tz = Math.min(-4.9, Math.max(cfg.farBank ? -34 : -44, tz));
    // 부두 밑으로 들어가지 않게
    const D = Controls.DOCK;
    if (tz > D.end - .6 && Math.abs(tx - D.x) < 2.1) tx = D.x + (tx < D.x ? -2.1 : 2.1);
    const px = o.x, pz = o.z;
    o.x = toward(o.x, tx, 7, dt); o.z = toward(o.z, tz, 7, dt);
    const vx = (o.x - px) / dt, vz = (o.z - pz) / dt;
    o.speed = toward(o.speed, Math.hypot(vx, vz), 8, dt);
    const top = surface(o.x, o.z), deep = o.junk ? .12 : run ? .1 + o.len * .03 : .26 + o.len * .1;
    let y = top - deep, pitch = 0, roll = 0, amount = run ? 1.7 : .9, beat = run ? 21 : 9;
    if (warn) { const u = 1 + f.jumpT / .35; y = top - deep - .3 * Math.sin(u * PI) + .16 * u; pitch = .5 * u; beat = 26; amount = 1.8; }
    if (air) {
      // 물 위로 솟아 머리를 흔들고 떨어진다
      const u = clamp(f.jumpT / (Fishing.AIR || .6), 0, 1), high = .85 + Math.min(1.1, o.len * .5);
      y = top - .1 + 4 * high * u * (1 - u);
      pitch = 1.15 * (1 - 2 * u); roll = Math.sin(clock * 30) * .55; amount = 2.4; beat = 30;
    }
    if (tired) { y = top + .03 + o.len * .012; roll = 1.42 * o.tilt; amount = .22; beat = 3.4; } // 배를 보이며 끌려온다
    o.y = air ? y : toward(o.y, y, warn ? 14 : 8, dt);
    // 머리: 달릴 때는 달리는 쪽, 버틸 때는 끌려오면서 도리질
    const lead = Math.atan2(-(tipAt.z - o.z), tipAt.x - o.x), away = Math.atan2(-vz, vx);
    // 곧장 마주 보면 몸이 안 보인다: 버틸 때는 비스듬히 몸을 틀고 도리질한다
    if (run && dir) o.tilt = -dir;
    let face = run && o.speed > .5 ? away : lead + o.tilt * (tired ? .95 : .85) + (tired || o.junk ? 0 : Math.sin(clock * 6.5) * .45 * (.3 + f.tension));
    if (air) face = (Math.cos(lead) < 0 ? PI : 0) + Math.sin(clock * 24) * .3; // 옆모습이 다 보이게 뛴다
    const turn = Math.atan2(Math.sin(face - o.yaw), Math.cos(face - o.yaw));
    o.yaw += turn * (1 - Math.exp(-(run ? 9 : 5) * dt));
    o.roll = toward(o.roll, roll, tired ? 3 : 18, dt); o.pitch = toward(o.pitch, pitch, 16, dt);
    o.ph -= beat * dt;
    o.g.position.set(o.x, o.y, o.z);
    o.g.rotation.set(o.junk ? clock * .7 : o.roll, o.yaw, o.pitch);
    wag(o.g, o.ph, amount, clamp(turn * .8, -.7, .7));
    if (o.g.userData.skin) o.g.userData.skin.uRim.value.setScalar((air ? .55 : .28) * dayLight + .1);
    const reach = o.len * .46;
    mouth.set(o.x + Math.cos(o.yaw) * Math.cos(o.pitch) * reach, o.y + Math.sin(o.pitch) * reach, o.z - Math.sin(o.yaw) * Math.cos(o.pitch) * reach);

    // 물살과 물보라
    const force = air ? 0 : clamp(o.speed / 2.6, 0, 1.25) * (run ? 1.2 : .7) + (warn ? .5 : 0);
    trail.update(dt, o.x, o.z, force > .12 ? force : 0);
    if (o.was !== (air ? 1 : 0)) { // 뛰어오를 때와 떨어질 때
      o.was = air ? 1 : 0;
      splash(o.x, o.z, .75 + o.len * .35);
      if (o.len > 1.2) column(o.x, o.z, .45 + o.len * .22);
      if (!air) shake = Math.max(shake, .22);
    }
    if ((o.spray -= dt * (run ? 13 : warn ? 18 : tired ? 1.6 : 2.6) * (.5 + f.tension * .8)) <= 0) {
      o.spray = 1;
      if (run) { spray(mouth.x, top + .04, mouth.z, 7, 1.7 + o.len * .6, .8 + o.len * .3, .045); if (Math.random() < .4) water.ripple(o.x, o.z, .5); }
      else if (air) spray(o.x, o.y, o.z, 6, .5, .7, .04);
      else { spray(mouth.x, top + .03, mouth.z, tired ? 3 : 5, 1.1, .5, .035); water.ripple(mouth.x, mouth.z, warn ? .9 : .42); if (Math.random() < .5) ring(mouth.x, mouth.z, .32 + o.len * .12); }
    }
  }

  // 기다릴 때 찌를 살피는 그림자. 물고기가 클수록 크다
  function stalk(f, dt) {
    const o = lurker, waiting = phase === 'waiting' || phase === 'bite', fighting = phase === 'reeling' && foe && !foe.junk;
    if (fighting) { o.x = foe.x; o.z = foe.z; o.yaw = foe.yaw; o.len = foe.len; o.ph = foe.ph; o.seen = toward(o.seen, foe.y > .1 ? .35 : f.mood === 'tired' ? 0 : 1, 10, dt); }
    else if (waiting) {
      const size = f.fish ? (f.fish.junk ? .32 : fishLength(f.fish)) : .75;
      if (o.of !== f.fish || o.wait > f.t) { // 새 고기: 먼 데서 나타난다
        const a = 2.4 + Math.random() * 1.6;
        Object.assign(o, { of: f.fish, len: size, at: a, x: target.x + Math.cos(a) * 5, z: target.z - Math.abs(Math.sin(a)) * 5, seen: 0, flee: 0, side: Math.random() < .5 ? -1 : 1 });
      }
      o.wait = f.t;
      const left = f.wait - f.t, near = clamp(f.near === undefined ? f.t / f.wait : f.near, 0, 1);
      let r = 4.3 - 3.2 * Math.pow(near, .8), rate = 1.7;
      o.at += dt * o.side * (.35 + near * .6);
      if (f.nibble > 0) { r = o.len * .42 + .08 + Math.abs(Math.sin(clock * 9)) * .2; rate = 8; }  // 톡 건드린다
      else if (phase === 'bite') { r = o.len * .3; rate = 13; }
      else if (left < .45) { r = 1.5 + o.len * .4; rate = 3; } // 덮치기 직전 한 발 물러선다
      const x = target.x + Math.cos(o.at) * r, z = Math.min(-5, target.z + Math.sin(o.at) * r * .8), px = o.x, pz = o.z;
      o.x = toward(o.x, x, rate, dt); o.z = toward(o.z, z, rate, dt);
      const close = r < 1.8 ? 1 : 0, vx = o.x - px, vz = o.z - pz, face = close ? Math.atan2(-(target.z - o.z), target.x - o.x) : Math.atan2(-vz, vx);
      o.yaw += Math.atan2(Math.sin(face - o.yaw), Math.cos(face - o.yaw)) * (1 - Math.exp(-6 * dt));
      o.seen = toward(o.seen, .35 + near * .65, 2.4, dt);
      o.ph -= dt * (5 + Math.hypot(vx, vz) / dt * 3.2);
    } else {
      // 놀라서 달아난다
      if (o.seen > .02) { o.x += Math.cos(o.yaw) * dt * 6; o.z -= Math.sin(o.yaw) * dt * 6; o.ph -= dt * 24; o.seen = toward(o.seen, 0, 2.6, dt); }
      o.of = false; // null 은 '아직 모르는 고기'라서 구별한다
    }
    lay(o, 1);
  }

  function lay(o, k) {
    const m = o.mesh;
    m.visible = o.seen > .02 && o.z < -4.4;
    if (!m.visible) return;
    m.position.set(o.x, surface(o.x, o.z) + .03, o.z);
    m.rotation.y = o.yaw;
    m.scale.set(o.len, 1, o.len * .95);
    o.u.phase.value = o.ph;
    o.u.dark.value = (.2 + k * .34) * o.seen * (.35 + dayLight * .65);
  }

  function placeBobber(s, dt) {
    const f = s.fishing, was = phase, b = bobber.position;
    phase = f ? f.phase : 'idle';
    const started = was !== phase;
    if (started) {
      hooked = 0;
      if (phase === 'flying') { ropeFresh = false; released = false; }
      if (phase !== 'reeling' && foe && phase !== 'caught') { release(phase === 'lost'); }
      // 물에 있던 찌는 순식간에 사라지지 않고 감겨 돌아온다
      if (['waiting', 'bite', 'lost', 'reeling'].includes(was) && ['idle', 'lost'].includes(phase) && ropeMode === 'out') { ropeMode = 'back'; bobAt.back = 0; flightFrom.copy(b); }
      if (phase === 'charge') { ropeMode = 'hang'; ropeLen = .5; ropeFresh = ropeFresh || was === 'reeling'; }
      if (phase === 'flying' || phase === 'reeling' || phase === 'waiting') ropeMode = 'out';
      if (phase === 'idle' && was === 'caught') ropeMode = 'hang';
    }
    hooked += dt;
    marker.visible = phase === 'charge';
    if (phase === 'charge') {
      const a = aim((5 + 17 * f.power) * ((s.rod && s.rod.cast) || 1)), full = f.power >= .92;
      marker.position.set(a.x, surface(a.x, a.z) + .06, a.z);
      marker.scale.setScalar((full ? 1 : .72) + Math.sin(clock * 8) * .04);
      marker.rotation.z = clock * .7;
      marker.material.color.set(full ? 0xffc34d : 0xfff2c8);
      marker.material.opacity = full ? 1 : .72;
    }
    const swing = moveHands(s, dt, s.walking);
    flexRod(s, dt, swing);

    let end = null, slack = 0, show = true, tiltX = 0, tiltZ = 0;
    const night = 1 - dayLight;
    if (ropeMode === 'loose') { show = false; }
    else if (phase === 'flying') {
      const T = Fishing.FLIGHT, k = clamp((f.t - .1) / (T - .1), 0, 1);
      if (k <= 0) { flightFrom.copy(tipAt); b.copy(tipAt); b.y -= .12; }
      else {
        if (!released) { released = true; flightFrom.copy(tipAt); }
        const from = flightFrom, high = 1.1 + f.power * 2.4;
        b.set(from.x + (target.x - from.x) * k, from.y * (1 - k) + 4 * high * k * (1 - k) * .75 + .05 * k, from.z + (target.z - from.z) * k);
        tiltX = 1.5 - k * 2.6;
      }
      end = b; slack = .05 * Math.sin(k * PI);
    } else if (phase === 'waiting' || phase === 'bite') {
      const top = surface(target.x, target.z);
      // 물 위에 뜬 힘과 물결. 톡톡이면 잠깐씩, 입질이면 쑥 끌려 들어간다
      const sink = phase === 'bite' ? -.62 + Math.sin(clock * 21) * .07 : f.nibble > 0 ? -.2 * Math.max(0, Math.sin(f.nibble * 27)) : 0;
      for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); bobAt.v += ((sink - bobAt.y) * (sink ? 420 : 95) - bobAt.v * (sink ? 26 : 4.6)) * h; bobAt.y += bobAt.v * h; }
      const drag = phase === 'bite' ? .35 : 0, lx = Math.cos(o2(lurker)) * drag, lz = -Math.sin(o2(lurker)) * drag;
      bobAt.tx = toward(bobAt.tx, lx, 8, dt); bobAt.tz = toward(bobAt.tz, lz, 8, dt);
      b.set(target.x + Math.sin(clock * .5) * .06 + bobAt.tx, top + .05 + bobAt.y, target.z + Math.cos(clock * .41) * .05 + bobAt.tz);
      const e = .7, a = cfg.water.amp;
      tiltX = (Water.wave(b.x, b.z + e, clock, a) - Water.wave(b.x, b.z - e, clock, a)) / e * .8 + Math.sin(clock * 1.7) * .05 + bobAt.tz * 1.6 - bobAt.v * .06;
      tiltZ = -(Water.wave(b.x + e, b.z, clock, a) - Water.wave(b.x - e, b.z, clock, a)) / e * .8 + Math.sin(clock * 1.3 + 1) * .05 - bobAt.tx * 1.6;
      end = b; slack = phase === 'bite' ? 0 : .012;
    } else if (phase === 'reeling') {
      fight(f, dt);
      // 찌는 물고기 조금 앞에서 줄을 따라 물을 가른다
      const gap = Math.min(.5, (1.5 + foe.len * .3) / Math.max(1, tipAt.distanceTo(mouth)));
      A.copy(mouth).lerp(tipAt, gap);
      const top = surface(A.x, A.z) + .05;
      b.set(toward(b.x, A.x, 16, dt), toward(b.y, Math.max(A.y, top), 16, dt), toward(b.z, A.z, 16, dt));
      tiltX = .6; tiltZ = clamp((tipAt.x - b.x) * -.12, -.9, .9);
      end = mouth; slack = Math.max(0, .34 - f.tension) * .035;
    } else if (phase === 'caught' && trophy) {
      show = false;
      end = trophy.hook; slack = .006;
      if (trophy.held) ropeMode = 'out';
    } else if (ropeMode === 'back') {
      bobAt.back += dt / .42;
      const k = ease(Math.min(1, bobAt.back));
      b.copy(flightFrom).lerp(A.set(tipAt.x, tipAt.y - .45, tipAt.z), k);
      b.y += Math.sin(k * PI) * .5;
      if (bobAt.back < .4 && Math.random() < dt * 30) spray(b.x, .05, b.z, 2, .8, .4, .03);
      tiltX = -.8; end = b; slack = .004;
      if (bobAt.back >= 1) { ropeMode = 'hang'; ropeLen = .45; end = null; for (let i = 0; i < LINE; i++) for (let a = 0; a < 3; a++) { const v = [tipAt.x, tipAt.y - .45 * i / (LINE - 1), tipAt.z][a]; rope[i * 3 + a] = ropeWas[i * 3 + a] = v; } }
    } else ropeLen = toward(ropeLen, .45, 6, dt);

    if (end) { const d = tipAt.distanceTo(end); ropeLen = d * (1 + slack); }
    pull(dt, end, slack);
    if (!end && ropeMode === 'hang') {
      const j = (LINE - 1) * 3, i = j - 9;
      b.set(rope[j], rope[j + 1], rope[j + 2]);
      tiltX = clamp((rope[j + 2] - rope[i + 2]) * -7, -1.2, 1.2); tiltZ = clamp((rope[j] - rope[i]) * 7, -1.2, 1.2);
    }
    bobber.visible = show && !s.showcase;
    line.visible = !s.showcase;
    const near = camera.position.distanceTo(b), inWaterNow = phase === 'waiting' || phase === 'bite';
    bobber.scale.setScalar(ropeMode === 'hang' ? .62 : phase === 'reeling' ? .62 + Math.max(0, near - 5) * .03 : .8 + Math.max(0, near - 4) * .085);
    bobber.rotation.set(toward(bobber.rotation.x, tiltX, 14, dt), 0, toward(bobber.rotation.z, tiltZ, 14, dt));
    bobberTop.emissiveIntensity = .22 + night * (inWaterNow ? 1.5 : .5); // 밤에는 전자찌처럼 끝이 빛난다
    alarm.visible = phase === 'bite';
    alarm.scale.setScalar((.62 + Math.sin(clock * 18) * .06) / Math.max(1, bobber.scale.x * .55));
    stalk(f || {}, dt);
    if (phase !== 'reeling') trail.update(dt, 0, 0, 0);
    if (!s.showcase) layLine();
  }
  const o2 = o => o.yaw + PI;

  // 줄 끝의 고기를 놓친다: 물속으로 사라진다
  function release(lost) {
    if (!foe) return;
    if (lost) { Object.assign(lurker, { x: foe.x, z: foe.z, yaw: foe.yaw + PI, len: foe.len, seen: foe.junk ? 0 : 1 }); splash(foe.x, foe.z, .7); }
    Props.dispose(foe.g);
    foe = null;
  }

  function event(name, f) {
    const b = bobber.position;
    if (name === 'cast') { target = aim(f.dist); if (trophy) putAway(); }
    else if (name === 'land') { splash(target.x, target.z, .9); b.set(target.x, 0, target.z); bobAt.y = -.45; bobAt.v = -1.5; ring(target.x, target.z, .6, .7); }
    else if (name === 'nibble') { splash(b.x, b.z, .16); ring(b.x, b.z, .34); }
    else if (name === 'bite') { splash(b.x, b.z, .75); ring(b.x, b.z, .9); shake = .2; flex.kick = .4; }
    else if (name === 'hook') { hookDist = Math.max(1, f.dist); splash(b.x, b.z, 1.05); shake = .32; }
    else if (name === 'run') { splash(b.x, b.z, .7); flex.kick = .35; }
    else if (name === 'surge') { splash(b.x, b.z, 1.2); column(b.x, b.z, .8); shake = .45; flex.kick = .5; flash.set('#5b86a8'); }
    else if (name === 'dodge') { shimmer(foe ? A.set(foe.x, .4, foe.z) : b, 16, '#9fe8ff', .9, 1.2); flex.kick = -.4; }
    else if (name === 'tired') { splash(b.x, b.z, .6); flex.kick = -.3; }
    else if (name === 'tease') { bobAt.v += 1.5; flex.kick = .32; water.ripple(b.x, b.z, .55); ring(b.x, b.z, .42); spray(b.x, .05, b.z, 5, 1, .5, .03); hand.rx += .07; }
    else if (name === 'spook' || name === 'early') { splash(b.x, b.z, name === 'early' ? .5 : .35); hand.rx += .1; Object.assign(lurker, { of: false, yaw: lurker.yaw + PI, x: lurker.x + Math.cos(lurker.yaw + PI) * 1.4, z: lurker.z - Math.sin(lurker.yaw + PI) * 1.4 }); }
    else if (name === 'snap') {
      splash(b.x, b.z, .8); shake = .55; flex.kick = -1.2;
      ropeMode = 'loose'; ropeLen = 2.4; ropeFresh = false;
      for (let i = 0; i < LINE; i++) { const k = i / (LINE - 1); for (let a = 0; a < 3; a++) { const v = rope[a] + (rope[(LINE - 1) * 3 + a] - rope[a]) * k * .22; rope[i * 3 + a] = v; ropeWas[i * 3 + a] = v + [0, -.03 * k, -.05 * k][a]; } }
    } else if (name === 'slip' || name === 'missed') { splash(b.x, b.z, .4); flex.kick = -.7; }
  }

  // ---- 잡은 순간 ----
  // 0 고물, 1 흔한 고기, 2 희귀·영웅, 3 전설·반짝이·괴물
  const tierOf = fish => (fish.junk || !artOf(fish) ? 0 : fish.rarity >= 5 || fish.shiny || fish.grade >= 4 ? 3 : fish.rarity >= 3 ? 2 : 1);
  const HERO = [{ rise: .5, show: .75 }, { rise: .56, show: .9 }, { rise: .72, show: 1.25 }, { rise: 1.3, show: 2.1 }];

  // 물에서 솟아 눈앞에 온전히 보인다. 카드를 띄우기 좋은 때(초)를 돌려준다
  function caught(fish) {
    if (trophy) endTrophy();
    const tier = tierOf(fish), from = foe ? new THREE.Vector3(foe.x, -.2, foe.z) : bobber.position.clone();
    release(false);
    trail.clear();
    const cm = fish.cm || 40, big = !fish.junk && cm > 105, color = DATA.rarity[fish.rarity || 0].color;
    // 물고기 크기 차이가 느껴지되 화면을 넘지 않게
    const view = 2 * Math.tan(baseFov * PI / 360) * camera.aspect, far = big ? 2.35 : 1.02;
    const len = Math.min(big ? 1.35 + Math.min(1, (cm - 105) / 200) * 1.25 : .3 + .4 * Math.sqrt(cm / 105), view * far * (camera.aspect < 1 ? .74 : .5));
    const g = modelOf(fish, len);
    g.rotation.order = 'YZX';
    scene.add(g);
    trophy = { g, tier, fish, big, len, far, color, from, t: 0, sway: 0, hook: new THREE.Vector3().copy(from), held: false, out: 0, dust: 0, spin: Math.random() < .5 ? -1 : 1 };
    lurker.seen = 0;
    splash(from.x, from.z, 1 + tier * .2);
    if (tier >= 2) column(from.x, from.z, tier === 3 ? 1.5 : 1.05);
    if (tier >= 1) shimmer(A.copy(from).setY(.4), [0, 10, 46, 110][tier], tier === 3 && fish.shiny ? '#fff0b8' : color, 1.1 + tier * .3, 1.4 + tier * .8, .05 + tier * .012, 1.4 + tier * .4);
    if (tier >= 2) shake = Math.max(shake, .3);
    if (tier === 3) flash.set(color).multiplyScalar(.5);
    return HERO[tier].show;
  }

  const putAway = () => { if (trophy && !trophy.out) trophy.out = .001; };
  function endTrophy() {
    Props.dispose(trophy.g);
    trophy = null;
    cradle.visible = false;
    aura.intensity = 0; burst.visible = false;
    if (ropeMode === 'out' && phase === 'caught') { ropeMode = 'hang'; ropeFresh = true; ropeLen = .45; }
  }

  function showTrophy(dt, now, walking) {
    const o = trophy;
    if (!o) return;
    const { rise, show } = HERO[o.tier], special = o.tier === 3;
    o.t += dt;
    if (now !== 'caught' || walking || o.t > (special ? 14 : 10)) putAway();
    if (o.out) o.out += dt / .28;
    if (o.out >= 1) return endTrophy();
    // 특별한 고기는 꼭대기에서 시간이 느려진 듯 머문다
    const u = Math.min(1, o.t / rise), k = special ? (u < .45 ? u / .45 * .5 : .5 + ease((u - .45) / .55) * .5) : ease(u);
    const beside = ease(clamp((o.t - show - .1) / .5, 0, 1)), wide = camera.aspect >= 1;
    // 카드가 뜨면 옆(세로 화면은 위)으로 비켜 준다
    const h = Math.tan(camera.fov * PI / 360) * o.far, at = spot || (wide ? { x: -.6, y: .06 } : { x: 0, y: .4 });
    const cx = (wide ? -.02 : 0) * (1 - beside) + at.x * beside, cy = (wide ? .06 : .2) * (1 - beside) + at.y * beside;
    const fit = Math.min(wide ? .88 : .7, h * camera.aspect * 2 * (wide ? .33 : .5) / (o.len * (o.g.userData.nose + .52))), small = 1 - beside * (1 - fit);
    camera.updateMatrixWorld();
    A.set(cx * h * camera.aspect, cy * h + (o.big ? h * .06 : 0), -o.far).applyMatrix4(camera.matrixWorld);
    const p = o.g.position;
    p.lerpVectors(o.from, A, k);
    p.y += Math.sin(k * PI) * (special ? 1.5 : .85) * (1 - k * .35);
    const settle = clamp((o.t - rise) / .5, 0, 1), swing = Math.exp(-(o.t - rise) * 1.6) * Math.sin((o.t - rise) * 9) * .3 * (o.t > rise ? 1 : 0);
    // 머리를 낚싯대 쪽(오른쪽)으로, 옆모습이 보이게. 특별하면 한 바퀴 천천히 돈다
    const turn = special ? o.spin * (1 - ease(u)) * PI * 2 + Math.sin(o.t * .55) * .5 * settle : (1 - k) * 1.5 * o.spin + Math.sin(o.t * .8) * .3 * settle;
    o.g.rotation.set(Math.sin(clock * 2.1) * .04 + (1 - k) * o.spin * .7, yaw + turn - (wide ? beside * .28 : 0), (1 - k) * 1.1 + swing + .05);
    const shrink = o.out ? 1 - ease(o.out) : 1;
    if (o.out) { p.y -= ease(o.out) * .55; }
    o.g.scale.setScalar(o.len * small * Math.max(.02, shrink));
    const flap = Math.exp(-o.t * .55) * .9 + (Math.sin(o.t * 1.7) > .86 ? .7 : .1);
    wag(o.g, clock * -(7 + flap * 11), flap, Math.sin(clock * 1.3) * .12);
    const skin = o.g.userData.skin;
    if (skin) skin.uRim.value.set(o.color).lerp(WHITE, o.tier < 2 ? .7 : .25).multiplyScalar([.2, .3, .6, .85][o.tier] * (.45 + dayLight * .55));
    // 입에 걸린 줄
    A.set(o.g.userData.skin ? .485 : 0, o.g.userData.skin ? 0 : .3, 0).applyMatrix4(o.g.matrixWorld);
    o.hook.copy(A);
    o.held = true;

    // 손에 들 만한 크기면 아래에서 받쳐 든다
    const lift = o.big || o.out ? 0 : ease(clamp((o.t - rise * .7) / .3, 0, 1));
    cradle.visible = lift > .02;
    if (cradle.visible) {
      A.copy(p); A.y -= o.len * small * (o.g.userData.tall * .46) + .012; camera.worldToLocal(A);
      cradle.position.set(A.x - .03, A.y - (1 - lift) * .5, A.z + .01);
      cradle.rotation.set(.1, .15, swing * .5);
      cradle.scale.setScalar(wide ? 1 : .86);
    }

    // 빛
    const shine = (special ? 1 : [.4, .5, .7][o.tier]) * Math.min(1, o.t * 3) * shrink * (1 - beside * .45);
    aura.color.set(o.color).lerp(WHITE, .35);
    aura.intensity = shine * (1.25 + (1 - dayLight) * .5);
    aura.distance = 1 + o.len * 1.3;
    A.set(0, 0, .8).applyQuaternion(camera.quaternion);
    aura.position.copy(p).add(A); aura.position.y += .5;
    burst.visible = o.tier >= 2;
    if (burst.visible) {
      const s = o.far * (special ? 2.3 : 1.35) * (.5 + .5 * ease(u));
      burst.position.copy(p).addScaledVector(A, -.45);
      burst.quaternion.copy(camera.quaternion);
      burst.rotateZ(clock * (special ? .16 : .1));
      burst.scale.set(s, s, 1);
      burst.material.color.set(o.color).multiplyScalar(shine * (special ? .62 : .3) * (.4 + dayLight * .6) * k);
    }
    if (special) sky.wash.set(o.color).multiplyScalar((.32 - dayLight * .2) * Math.min(1, o.t) * shrink * (1 - beside * .5));
    if ((o.dust += dt * [0, 3, 14, 34][o.tier] * (1 - beside * .6)) > 1 && !o.out) {
      const n = Math.floor(o.dust);
      o.dust -= n;
      shimmer(p, n, o.fish.shiny ? ['#fff2b0', '#b8f5ff', '#ffc4ee'][Math.floor(Math.random() * 3)] : o.color, o.len * .9 + .1, .32, .013 * o.far + .008, 1.3);
    }
    if (o.t < rise + 1.2 && Math.random() < dt * 34) { WATER_DROP.setRGB(.86, .95, 1).multiplyScalar(.35 + dayLight * .65); drops.add(p.x + (Math.random() - .5) * o.len * .7, p.y - o.len * .1, p.z, 0, -.2, 0, WATER_DROP, .012 * o.far, 1, 6, 0, -.02); }
  }

  // 물 위로 저절로 뛰는 물고기
  function jump() {
    const kinds = DATA.fish[place], kind = kinds[Math.floor(Math.random() * Math.min(6, kinds.length))];
    const len = .45 + Math.random() * .5, mesh = Props.fish3d(kind.art, len);
    mesh.rotation.order = 'YZX';
    const x = Math.random() * 30 - 15, z = -11 - Math.random() * 16, d = Math.random() < .5 ? -1.5 : 1.5;
    scene.add(mesh);
    splash(x, z, .55);
    leapers.push({ mesh, from: new THREE.Vector3(x, -.3, z), to: new THREE.Vector3(x + d, -.35, z + Math.random() - .5), t: 0, time: .95, high: 1 + len * .5, side: d > 0 ? 0 : PI, len, done: () => splash(x + d, z, .5) });
  }

  // ---- 사람 ----
  function setPeers(list) {
    const here = new Set(list.map(p => p.id));
    for (const [id, o] of peers) if (!here.has(id)) { removePeer(o); peers.delete(id); }
    for (const p of list) {
      let o = peers.get(p.id);
      const grown = p.level === '∞' ? 99 : p.level, rank = grown >= 18 ? 3 : grown >= 9 ? 2 : grown >= 3 ? 1 : 0; // 든 낚싯대가 바뀌는 레벨
      if (o && (o.hat !== p.hat || o.rank !== rank || o.scene !== scene)) { removePeer(o); o = null; }
      if (!o) {
        const body = Props.avatar({ seed: parseInt(p.id.slice(-4), 36) || 1, hat: p.hat, level: grown });
        body.group.position.set(p.x, groundY(p.x, p.z), p.z);
        scene.add(body.group);
        o = Object.assign(body, { scene, hat: p.hat, rank, label: '', tag: null, bubble: null, until: 0, emote: null, emoteUntil: 0, stride: 0, line: null, float: null, cast: 9, reel: 0, show: 0, prize: null, arm: -.7, pole: .45, off: -.15, tip: new THREE.Vector3(), at: new THREE.Vector3(), goal: new THREE.Vector3() });
        peers.set(p.id, o);
      }
      if (p.bob && !o.bob) { o.cast = 0; o.goal.set(p.bob[0], 0, p.bob[1]); }
      // 찌가 움직이면 감고 있는 것이다
      if (p.bob && o.bob && o.cast > 1.2 && Math.hypot(p.bob[0] - o.goal.x, p.bob[1] - o.goal.z) > .12) o.reel = clock + .9;
      if (p.bob) o.goal.set(p.bob[0], 0, p.bob[1]);
      Object.assign(o, { x: p.x, z: p.z, up: p.up || 0, size: p.size || 1, yaw: p.yaw, bob: p.bob, floatColor: (DATA.floats.find(f => f.id === p.float) || DATA.floats[0]).color });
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
    if (o.prize) Props.dispose(o.prize);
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

  // 옆 사람이 낚은 물고기: 물에서 튀어올라 머리 위로 들어 올린다
  function peerCatch(id, fish) {
    const o = peers.get(id), art = fish && artOf({ name: fish.fish });
    if (!o || !art) return;
    if (o.prize) Props.dispose(o.prize);
    o.prize = Props.fish3d(art, clamp(.4 + (fish.cm || 30) / 100 * .75, .45, 1.9), fish.shiny);
    o.prize.rotation.order = 'YZX';
    if (o.prize.userData.skin) o.prize.userData.skin.uRim.value.setScalar(.16 + dayLight * .5); // 하늘을 등져도 무늬가 보이게
    scene.add(o.prize);
    o.show = clock;
    o.from = o.float ? o.float.position.clone() : new THREE.Vector3(o.goal.x || o.x, 0, o.goal.z || o.z - 5);
    if (!o.float && !o.bob) o.from.set(o.x - Math.sin(o.yaw) * 6, 0, Math.min(-5, o.z - Math.cos(o.yaw) * 6));
    const special = fish.rarity >= 5 || fish.shiny;
    splash(o.from.x, o.from.z, .9);
    if (special) column(o.from.x, o.from.z, 1);
    o.prizeColor = fish.rarity >= 3 || fish.shiny ? DATA.rarity[clamp(fish.rarity || 1, 0, 5)].color : null;
    o.prizeLast = special ? 5.5 : 3.6;
    if (o.prizeColor) shimmer(o.from, special ? 60 : 24, o.prizeColor, 1.2, 1.8);
  }

  let tall = EYE; // 지금 내 눈높이
  const groundY = (x, z) => (Controls.onDock({ x, z }) ? DECK : z < -3.4 ? .06 : LAND); // 물 위를 걷는 관리자도 있다

  function posePeer(o, dt, walking) {
    let arm = -.72, pole = .5, off = -.12, lean = 0, rate = 8;
    const reeling = o.reel > clock;
    if (o.cast < .28) { arm = -2.55; pole = -1; off = -.7; lean = -.14; rate = 15; }
    else if (o.cast < .55) { arm = -1.2; pole = 1.4; off = -.5; lean = .16; rate = 24; }
    else if (o.prize) { arm = -.5; pole = .25; off = -2.75; lean = -.06; }
    else if (reeling) { arm = -1.2 + Math.sin(clock * 3.1 + o.x) * .1; pole = .52 + Math.sin(clock * 3.1 + o.x) * .16; off = -1.15 + Math.sin(clock * 15) * .11; lean = -.13; }
    else if (o.bob) { arm = -1; pole = .98 + Math.sin(clock * .9 + o.x) * .02; off = -.85; }
    else if (walking) { arm = -.55; pole = .3; off = Math.sin(o.stride) * .5; }
    o.arm = toward(o.arm, arm, rate, dt); o.pole = toward(o.pole, pole, rate, dt); o.off = toward(o.off, off, rate, dt);
    o.armR.rotation.x = o.arm;
    o.armR.rotation.z = o.bob || reeling ? -.16 : 0;
    o.armL.rotation.x = o.off;
    o.armL.rotation.z = o.prize ? .25 : reeling || o.bob ? .42 : .06;
    o.rod.rotation.x = o.pole - o.arm;
    o.torso.rotation.x = toward(o.torso.rotation.x, lean, 9, dt);
  }

  function movePeers(dt) {
    const k = Math.min(1, dt * 9);
    for (const o of peers.values()) {
      const p = o.group.position;
      const walking = Math.hypot(o.x - p.x, o.z - p.z) > .09;
      p.x += (o.x - p.x) * k;
      p.z += (o.z - p.z) * k;
      o.stride = walking ? o.stride + dt * 10 : 0;
      o.cast += dt;
      o.legs[0].rotation.x = Math.sin(o.stride) * .65; o.legs[1].rotation.x = -Math.sin(o.stride) * .65;
      o.high = (o.high || 0) + ((o.up || 0) - (o.high || 0)) * k; // 날고 있는 관리자
      o.big = toward(o.big || 1, o.size, 3, dt);
      if (Math.abs(o.group.scale.x - o.big) > .001) o.group.scale.setScalar(o.big);
      p.y = groundY(p.x, p.z) + o.high + (walking ? Math.abs(Math.sin(o.stride)) * .06 : Math.sin(clock * 1.6 + p.x) * .012);
      o.group.rotation.y = o.yaw + PI;
      posePeer(o, dt, walking);
      if (o.bubble && clock > o.until) { Props.dispose(o.bubble); o.bubble = null; }
      if (o.emote) {
        const left = o.emoteUntil - clock;
        o.emote.position.y = 2.9 + (2.4 - left) * .35 + (o.bubble ? .9 : 0);
        o.emote.scale.setScalar(Math.min(1, (2.4 - left) * 5) * .95);
        if (left <= 0) { Props.dispose(o.emote); o.emote = null; }
      }
      if (o.tag) o.tag.position.y = toward(o.tag.position.y, o.prize ? 3.35 : 2.75, 8, dt);
      if (o.prize) showPrize(o, dt);
      // 남의 찌와 낚싯줄: 휘두른 뒤에 날아가 떨어진다
      if (o.bob && !o.line && o.cast > .42) {
        o.line = Props.cord(12);
        o.float = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), new THREE.MeshLambertMaterial({ color: o.floatColor, emissive: o.floatColor, emissiveIntensity: .3 }));
        o.float.scale.y = 1.4;
        o.fly = o.cast < 1.2 ? 0 : 1;
        scene.add(o.line, o.float);
      }
      if (o.line) {
        if (!o.bob) { Props.dispose(o.line); Props.dispose(o.float); o.line = o.float = null; continue; }
        o.group.updateMatrixWorld();
        o.rod.localToWorld(o.tip.set(0, Props.PEER_ROD, 0));
        const f = o.float.position;
        if (o.fly < 1) {
          o.fly = Math.min(1, o.fly + dt / .62);
          f.copy(o.tip).lerp(o.goal, o.fly);
          f.y += Math.sin(o.fly * PI) * 1.8;
          if (o.fly >= 1) splash(o.goal.x, o.goal.z, .55);
        } else {
          f.x = toward(f.x, o.goal.x, 7, dt); f.z = toward(f.z, o.goal.z, 7, dt);
          f.y = surface(f.x, f.z) + .05 + (o.reel > clock ? Math.sin(clock * 20) * .05 : 0);
          if (o.reel > clock && Math.random() < dt * 5) splash(f.x, f.z, .2);
        }
        const sag = o.reel > clock ? .05 : .5;
        for (let i = 0; i < 12; i++) {
          const t = i / 11, j = i * 3;
          peerLine[j] = o.tip.x + (f.x - o.tip.x) * t;
          peerLine[j + 1] = Math.max(.05, o.tip.y + (f.y + .15 - o.tip.y) * t - Math.sin(t * PI) * sag);
          peerLine[j + 2] = o.tip.z + (f.z - o.tip.z) * t;
        }
        o.line.material.opacity = .55;
        o.line.material.color.setScalar(.3 + dayLight * .7);
        o.line.userData.lay(peerLine, 12, camera.position, 2 * Math.tan(camera.fov * PI / 360) / Math.max(300, window.innerHeight));
      }
    }
  }
  const peerLine = new Float32Array(36);

  function showPrize(o, dt) {
    const t = clock - o.show, k = ease(clamp(t / .75, 0, 1)), g = o.prize;
    A.set(o.group.position.x, o.group.position.y + 2.42 + Math.min(.35, g.scale.x * .12), o.group.position.z);
    g.position.lerpVectors(o.from, A, k);
    g.position.y += Math.sin(k * PI) * 1.5;
    g.rotation.set((1 - k) * 2, o.yaw + PI / 2 * (1 - k) + Math.sin(clock * 1.2) * .25 * k, (1 - k) * 1.1);
    wag(g, -clock * 12, .3 + Math.exp(-t * .8), 0);
    if (o.prizeColor && Math.random() < dt * 14) shimmer(g.position, 1, o.prizeColor, g.scale.x * .8, .5, .06);
    if (t > o.prizeLast) { Props.dispose(g); o.prize = null; }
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
    still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    window.addEventListener('resize', resize);
    Sky.bake(renderer);
  }

  function resize() {
    const own = window.devicePixelRatio || 1;
    renderer.setPixelRatio(quality === 'low' ? Math.min(own, 1) : (quality === 'best' ? Math.max(1.5, Math.min(own, 2)) : Math.min(own, 1.6)) * scale); // 최고: 화면보다 촘촘히 그려 줄인다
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
      for (const o of peers.values()) removePeer(o);
      if (gear) { Props.dispose(gear.group); Props.dispose(cradle); gear = null; }
      Props.dispose(scene);
      sunLight.shadow.dispose();
    }
    place = id;
    cfg = PLACES[id] || PLACES.lake;
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xbfe0ee, 70, 330);
    renderer.shadowMap.enabled = quality !== 'low';
    const samples = quality === 'low' ? 0 : quality === 'best' ? 4 : 2;
    if (post && post.samples !== samples) { post.dispose(); post = null; }
    if (samples && !post) post = Post.create(renderer, samples);
    resize();
    peers.clear();
    mountains = [];
    leapers = [];
    trophy = foe = null;
    nextLeap = clock + 2;
    frames = 0; // 새 해의 그림자 지도를 첫 장면부터 그린다

    sky = Sky.create(quality !== 'low' ? 5 : 3, { snow: cfg.snow, aurora: cfg.aurora });
    scene.add(sky.dome);
    hemi = new THREE.HemisphereLight(0xffffff, 0x666655, .7);
    sunLight = new THREE.DirectionalLight(0xffffff, .8);
    sunLight.castShadow = quality !== 'low';
    sunLight.shadow.mapSize.setScalar(quality === 'best' ? Math.min(4096, renderer.capabilities.maxTextureSize) : 2048);
    Object.assign(sunLight.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
    sunLight.shadow.bias = -.0006;
    sunLight.shadow.normalBias = .03;
    // 잡은 물고기를 비추는 빛. 켜고 끌 때 재질을 다시 만들지 않게 늘 둔다
    aura = new THREE.PointLight(0xffffff, 0, 5, 1.6);
    scene.add(hemi, sunLight, sunLight.target, aura);

    water = Water.create(Object.assign({ mirror: quality === 'low' ? 0 : quality === 'best' ? .85 : .44 }, cfg.water));
    scene.add(water.mesh);
    const rnd = seeded(id.length * 7919 + id.charCodeAt(0) * 131);
    smokeAt = [];
    terrain();
    if (!cfg.beach) farShore(rnd);
    cfg.ranges.forEach((r, i) => range(r, i * 2.1 + id.length));
    plants(rnd);
    structures(rnd);
    atmosphere(rnd);
    makeBobber();
    burst = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ART.rays(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    burst.visible = false;
    burst.renderOrder = 3;
    scene.add(burst);

    camera.position.set(Math.random() * 3 - 1.5, LAND + EYE, .8);
    yaw = 0;
    pitch = -.09;
    phase = 'idle';
    shake = lean = 0;
    ropeMode = 'hang';
    ropeFresh = true;
    Object.assign(hand, rest);
    Object.assign(flex, { x: 0, z: .05, vx: 0, vz: 0, kick: 0 });
    gearKey = '';
    tackle({ rod: heldRod, reel: heldReel });
    scene.add(camera);
    // 첫 물고기가 튈 때 멈칫하지 않게 재질을 미리 만들어 둔다
    const warm = Props.fish3d(DATA.fish.lake[0].art, .01);
    scene.add(warm);
    renderer.compile(scene, camera);
    Props.dispose(warm);
  }

  // ---- 살아 움직이는 풍경 ----
  function animate(dt, env) {
    const calmSky = !env.rain && !env.snow, light = .28 + dayLight * .78;
    // 새: 날갯짓하다가 가끔 활공한다
    birds.mesh.visible = !env.night && calmSky;
    if (birds.mesh.visible) {
      birds.all.forEach((b, i) => {
        const a = b.at + clock * b.speed, glide = Math.sin(clock * .45 + b.at * 5) > .1, bank = Math.sin(a * 2) * .12 - .32;
        birds.set(i, Math.cos(a) * b.r, b.h + Math.sin(a * 3) * 1.2, b.z + Math.sin(a) * b.r * .6, -a, 0, bank, b.s, clock * 7.5 + b.at * 9, glide ? .07 : .55);
      });
      birds.flush();
    }
    if (butterflies) {
      butterflies.mesh.visible = !env.night && calmSky;
      if (butterflies.mesh.visible) {
        butterflies.all.forEach((b, i) => {
          const t = clock * .55 + b.k, x = b.x + Math.sin(t) * 1.5 + Math.sin(t * 2.7) * .4, z = b.z + Math.cos(t * .8) * 1.1, still = Math.sin(t * .6 + b.k) > .75;
          butterflies.set(i, x, .62 + Math.sin(t * 1.9) * .28 + Math.sin(clock * 9 + b.k) * .035, z, Math.sin(t * .7 + b.k) * 3, -.35, 0, b.s, clock * (still ? 7 : 21) + b.k * 3, 1);
        });
        butterflies.flush();
      }
    }
    for (const s of shadows) {
      const a = s.at + clock * s.speed, x = s.cx + Math.cos(a) * s.r, z = s.cz + Math.sin(a) * s.r * .6, dx = x - s.x, dz = z - s.z;
      s.x += dx * Math.min(1, dt * 1.6); s.z += dz * Math.min(1, dt * 1.6);
      if (Math.hypot(dx, dz) > .02) s.yaw = Math.atan2(-dz, dx);
      s.ph -= dt * 5;
      lay(s, 0);
    }
    for (const d of drifts) {
      d.mesh.visible = d.storm ? !!(env.rain || env.snow) : !(d.when.day && (env.night || !calmSky)) && !(env.snow && cfg.snow);
      if (!d.mesh.visible) continue;
      const u = d.uniforms;
      u.time.value = clock; u.eye.value.copy(camera.position); u.light.value.setScalar(light); u.scale.value = pointScale;
    }
    if (env.rain && Math.random() < .3) water.ripple(Math.random() * 20 - 10, -6 - Math.random() * 16, .3);
    flies.visible = env.night >= .6 && calmSky && !cfg.beach && !cfg.snow;
    if (flies.visible) {
      const pos = flies.geometry.attributes.position;
      flies.userData.at.forEach((f, i) => {
        const blink = Math.sin(clock * 2.2 + f.k * 3) > -.3;
        pos.setXYZ(i, f.x + Math.sin(clock * .4 + f.k) * 1.2, blink ? f.y + Math.sin(clock * .9 + f.k * 2) * .35 : -50, f.z + Math.cos(clock * .33 + f.k) * 1.2);
      });
      pos.needsUpdate = true;
    }
    drops.mat.uniforms.scale.value = sparks.mat.uniforms.scale.value = pointScale;
    drops.update(dt);
    sparks.update(dt);
    for (const c of crowns) {
      c.t += dt * (c.tall ? 1.25 : 2.3);
      c.mesh.visible = c.t < 1;
      if (c.t >= 1) continue;
      const r = c.tall ? (.2 + Math.sqrt(c.t) * .34) * c.power : (.16 + Math.sqrt(c.t) * .5) * c.power, up = Math.sin(Math.min(1, Math.pow(c.t, c.tall ? .55 : .8) * 1.08) * PI);
      c.mesh.scale.set(r, Math.max(.01, up * (c.tall ? 2.3 : .62) * c.power), r);
      c.mesh.position.set(c.x, c.mesh.scale.y / 2 - .02, c.z);
      c.mesh.material.opacity = Math.min(1, (1 - c.t) * 1.7) * .85;
      c.mesh.material.color.setRGB(.93, .98, 1).multiplyScalar(.3 + dayLight * .7);
    }
    for (const r of rings) {
      r.t += dt * .8 * (r.slow || 1);
      r.mesh.visible = r.t < 1;
      if (r.t >= 1) continue;
      r.mesh.position.set(r.x, surface(r.x, r.z) + .04, r.z);
      r.mesh.scale.setScalar(r.size * (.25 + Math.pow(r.t, .6) * 1.5));
      r.mesh.material.opacity = Math.pow(1 - r.t, 1.7) * .5;
      r.mesh.material.color.setScalar(.3 + dayLight * .7);
    }
    const damp = env.rain ? .1 : Math.max(env.night * .16, env.dawn * .42, cfg.snow ? .2 : 0);
    for (const [i, s] of mist.entries()) {
      s.visible = damp > .02;
      s.position.x = s.userData.at + Math.sin(clock * .03 + i) * 9;
      s.material.opacity = damp * (.7 + .3 * Math.sin(clock * .2 + i * 2));
      s.material.color.copy(env.horizon);
    }
    for (const s of smoke) {
      const u = s.userData, k = (clock * .13 + u.k) % 1, r = u.big * (.35 + k * 1.5);
      s.position.set(u.x + k * k * 2.4 * u.big, u.y + k * 3.4 * u.big, u.z + Math.sin(k * 5 + u.spin) * .25);
      s.scale.set(r, r, 1);
      s.material.rotation = u.spin + k;
      s.material.opacity = Math.sin(Math.min(1, k * 1.4 + .05) * PI) * .3;
      s.material.color.setRGB(.82, .84, .87).multiplyScalar(.3 + dayLight * .7);
    }
    if (litter) {
      litter.all.forEach((l, i) => {
        const x = (l.x + clock * (cfg.water.flow[0] * .7 + .06) + 500) % 90 - 45, z = l.z + Math.sin(clock * .2 + l.k) * .6;
        DUMMY.position.set(x, surface(x, z) + .035, z); DUMMY.rotation.set(0, l.k + clock * .12, 0); DUMMY.scale.setScalar(l.s * 2); DUMMY.updateMatrix();
        litter.mesh.setMatrixAt(i, DUMMY.matrix);
      });
      litter.mesh.instanceMatrix.needsUpdate = true;
    }
    fire.flames.forEach((f, i) => {
      f.scale.set(1 + Math.sin(clock * 11 + i * 2) * .12, 1 + Math.sin(clock * 13 + i * 4) * .22 + Math.sin(clock * 7) * .1, 1);
      f.rotation.y = clock * (1 + i);
    });
    fire.light.intensity = (.35 + env.night * .9) * (1 + Math.sin(clock * 17) * .08 + Math.sin(clock * 29) * .05);
    if (Math.random() < dt * (env.night ? 9 : 4)) { SPARK.setRGB(1, .55, .2); sparks.add(fire.x + (Math.random() - .5) * .3, .6, fire.z + (Math.random() - .5) * .3, (Math.random() - .3) * .4, .9 + Math.random(), (Math.random() - .5) * .4, SPARK, .035, 1.6, -.25, .4); }
    for (const l of lamps) l.intensity = env.night * 1.3;
    for (const g of glows) g.color.set(env.night ? '#ffd98c' : '#77745f');
    if (windows) windows.color.set(env.night ? '#ffcf72' : cfg.snow ? '#e8b765' : '#3d4f58');
    if (beam) { beam.visible = env.night >= .6; beam.rotation.y = clock * .5; }
    for (const f of floaters) {
      const p = f.o.position;
      if (f.drift) p.x = -30 + Math.sin(clock * .012) * 45;
      if (f.swim) { // 오리: 줄지어 둥글게 헤엄친다
        const a = clock * f.swim.speed + f.swim.at;
        p.x = f.swim.x + Math.cos(a) * f.swim.r; p.z = f.swim.z + Math.sin(a) * f.swim.r * .55;
        f.o.rotation.y = Math.atan2(-Math.sin(a) * f.swim.speed, Math.cos(a) * .55 * f.swim.speed);
        if (Math.random() < dt * .8) water.ripple(p.x, p.z, .22);
      }
      p.y = f.y + surface(p.x, p.z) + Math.sin(clock * f.k + (f.at || 0)) * (f.roll * .5 + .008);
      f.o.rotation.z = Math.sin(clock * f.k * .8 + 1 + (f.at || 0)) * f.roll;
    }
    if (crewAt) { crewAt.o.rotation.y = crewAt.yaw + Math.sin(clock * .35) * .25; crewAt.o.rotation.x = Math.max(0, Math.sin(clock * .21) - .9) * 5; }
    if (clock > nextLeap) { nextLeap = clock + 4 + Math.random() * 6; jump(); }
    for (let i = leapers.length - 1; i >= 0; i--) {
      const o = leapers[i];
      o.t += dt / o.time;
      const k = Math.min(1, o.t);
      o.mesh.position.lerpVectors(o.from, o.to, k);
      o.mesh.position.y += 4 * o.high * k * (1 - k);
      o.mesh.rotation.set(Math.sin(clock * 22) * .3, o.side, 1.15 * (1 - 2 * k));
      wag(o.mesh, -clock * 26, 1.6, 0);
      if (o.t >= 1) {
        o.done();
        Props.dispose(o.mesh);
        leapers.splice(i, 1);
      }
    }
  }
  const DUMMY = new THREE.Object3D();

  // s = { move: {fwd, side}, hour, weather, fishing, holding, rod, reel, floatColor, showcase, god: 관리자의 { fly, water, speed }, size: 내 몸 크기 }
  function update(dt, s) {
    dt = Math.max(dt, 1e-4);
    clock += dt;
    Props.wind.value = clock;
    if (s.rod) heldRod = s.rod;
    if (s.reel) heldReel = s.reel;
    tackle({ rod: heldRod, reel: heldReel });
    bobberTop.color.set(s.floatColor || '#e4483b');
    bobberTop.emissive.set(s.floatColor || '#e4483b');

    let walking = false;
    if (s.showcase) {
      // 첫 화면: 천천히 둘러본다
      camera.position.set(Math.sin(clock * .045) * 5, 2.9, 3.5);
      yaw = Math.sin(clock * .06) * .34;
      pitch = -.12;
      gear.group.visible = false;
    } else {
      gear.group.visible = true;
      const { fwd, side } = s.move;
      walking = !!(fwd || side);
      if (walking) {
        const god = s.god || {}, step = 4.6 * dt * (god.speed || 1), c = camera.position;
        if (god.fly) c.y = Math.max(groundY(c.x, c.z) + tall, Math.min(26, c.y + Math.sin(pitch) * fwd * step));
        const to = (god.fly || god.water || !(Controls.onDock(c) || c.z >= -3.4) ? Controls.roam : Controls.walk)({ x: c.x, z: c.z }, (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * step, (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * step);
        c.x = to.x;
        c.z = to.z;
      }
      tall = EYE * (s.size || 1);
      const y = groundY(camera.position.x, camera.position.z) + tall + (walking ? Math.abs(Math.sin(clock * 8.5)) * .05 : Math.sin(clock * 1.4) * .006);
      if (!(s.god && s.god.fly) || camera.position.y < y) camera.position.y += (y - camera.position.y) * Math.min(1, dt * 14);
    }
    s.walking = walking;
    const f = s.fishing, fighting = f && f.phase === 'reeling', calm = still.matches;
    shake = calm ? 0 : Math.max(0, shake - dt * 1.8);
    lean = toward(lean, calm || !fighting ? 0 : (f.dir || 0) * .018 * (.4 + f.tension), 4, dt);
    camera.rotation.set(pitch + (Math.random() - .5) * shake * .035, yaw + (Math.random() - .5) * shake * .035, lean);
    const fov = baseFov - (fighting ? 11 : f && (f.phase === 'bite' || f.phase === 'waiting') ? 6 : 0);
    if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 2.6); camera.updateProjectionMatrix(); }
    pointScale = renderer.domElement.height / 2 / Math.tan(camera.fov * PI / 360);

    flash.multiplyScalar(Math.exp(-dt * 2.4));
    sky.wash.multiplyScalar(Math.exp(-dt * 3));
    const env = sky.update(s.hour, s.weather, camera, clock);
    skyState = env;
    dayLight = Math.min(1, .16 + env.sunInt * .72 + env.hemiInt * .42 * (env.night >= 1 ? .35 : 1));
    scene.fog.color.copy(env.fog);
    scene.fog.near = env.fogNear;
    scene.fog.far = env.fogFar;
    hemi.color.copy(env.hemiSky);
    hemi.groundColor.copy(env.hemiGround);
    if (cfg.snow) hemi.groundColor.lerp(SNOWLIGHT, .55 * dayLight); // 눈밭이 아래에서도 밝게 비춘다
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
    showTrophy(dt, f ? f.phase : 'idle', walking);
    placeBobber(s, dt);
    animate(dt, env);
    if (post) {
      post.focus.value = toward(post.focus.value, fighting ? .55 + (f.strain || 0) * .5 : trophy ? .4 : 0, 4, dt);
      post.flash.copy(flash);
    }
  }
  const SNOWLIGHT = new THREE.Color('#a9bfd8');

  function render() {
    if (!scene) return;
    renderer.shadowMap.needsUpdate = frames++ % 2 === 0 || quality === 'best';
    hidden.length = 0;
    hidden.push(gear.group, cradle, line, alarm, marker, flies, lawn, burst, sparks.mesh, trail.mesh, lurker.mesh);
    if (quality !== 'best') hidden.push(...farLeaves);
    for (const d of drifts) hidden.push(d.mesh);
    for (const c of crowns) if (!c.tall) hidden.push(c.mesh);
    for (const r of rings) hidden.push(r.mesh);
    for (const s of shadows) hidden.push(s.mesh);
    for (const m of mist) hidden.push(m);
    if (trophy && trophy.held) hidden.push(trophy.g);
    // 비친 풍경은 흐려서 구름과 땅의 잔결을 덜 그려도 티가 안 난다
    const detail = sky.detail.value;
    sky.detail.value = Math.min(3, detail);
    plain.value = 1;
    water.reflect(renderer, scene, camera, hidden, clip);
    sky.detail.value = detail;
    plain.value = 0;
    if (post) post.render(scene, camera, skyState, clock);
    else renderer.render(scene, camera);
  }

  function turn(dx, dy) {
    yaw -= dx * .0024;
    pitch = Math.max(-1.1, Math.min(1.1, pitch - dy * .0024));
  }

  root.World = {
    init, load, update, render, look: turn, event, caught, peerCatch, setPeers, bubble, emote,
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
    // 카드가 뜬 뒤 물고기가 비켜 설 자리(화면 -1~1). 안 정하면 가로 화면은 왼쪽, 세로 화면은 위
    catchSpot(x, y) { spot = x === undefined || x === null ? null : { x, y }; },
    nearWater: () => camera.position.z < 2.5,
    position: () => ({ x: camera.position.x, z: camera.position.z, yaw, up: Math.max(0, camera.position.y - tall - groundY(camera.position.x, camera.position.z) - .1) }),
    // 순간이동
    stand(x, z) { const to = Controls.roam({ x, z }, 0, 0); camera.position.set(to.x, groundY(to.x, to.z) + tall, to.z); },
    bobber: () => (['waiting', 'bite', 'reeling'].includes(phase) ? [bobber.position.x, bobber.position.z] : null),
    peerCount: () => peers.size,
    // 자동 점검용: 그래픽카드에 올라간 모양과 그림의 수
    memory: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length, calls: renderer.info.render.calls })
  };
})(this);
