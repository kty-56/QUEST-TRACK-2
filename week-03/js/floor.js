// 땅과 풀밭: 실제 땅을 찍은 사진 세 가지(들판, 물가, 길)를 높이에 맞춰 섞고, 그 위에 풀 포기 사진을 세운다
(function (root) {
  'use strict';
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 사진마다 평균 색(0~255). 들판 색을 정할 때와 물에 비친 땅을 칠할 때 쓴다
  const MEAN = { soil: [81, 75, 53], lawn: [119, 103, 70], leaffall: [86, 66, 36], dry: [145, 124, 102], ripple: [111, 102, 93], sand: [124, 110, 87], snow: [102, 102, 104], ash: [67, 58, 50], mire: [83, 69, 43], mud: [47, 32, 17], moss: [77, 76, 27], pebble: [103, 94, 85], grit: [147, 138, 127], cobble: [94, 80, 62], rock: [158, 147, 132], cliff: [122, 98, 75], basalt: [30, 25, 21], lichen: [62, 52, 42], paving: [97, 82, 66] };
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  // [사진, 한 장이 덮는 너비(m), 바라는 평균 색]
  const ink = ([name, , hex]) => new THREE.Vector3(...(hex ? rgb(hex).map((v, i) => v / MEAN[name][i]) : [1, 1, 1]));

  const PARS = `
    uniform sampler2D uGrain, uField, uShore, uTrail; uniform vec3 uFieldInk, uShoreInk, uTrailInk, uSize;
    uniform float uOpen, uTime, uSnow, uPlain, uWet, uSwash; uniform vec3 uEye, uBed, sunLight; varying float vSandy; varying vec3 vAt;
    float gloss = 0.0, bumpG = 0.0;
    float grainAt(vec2 p) { return texture2D(uGrain, p / 64.0).b; }
    // 갈래 안에서 읽어도 되게 번지는 정도(기울기)를 밖에서 구해 넘긴다. 그래서 필요한 사진만 읽는다
    #if __VERSION__ == 300
      #define READ(t, uv, dx, dy) textureGrad(t, uv, dx, dy)
      #define WHEN(c) if (c)
    #else
      #define READ(t, uv, dx, dy) texture2D(t, uv)
      #define WHEN(c)
    #endif
    // 사진 한 장의 색과 높이. 가까운 데서는 해 쪽 이웃과 높이를 견줘 작은 굴곡에도 볕과 그늘을 준다
    vec4 coat(sampler2D t, vec2 uv, vec2 dx, vec2 dy, vec2 sun, vec3 dye, float near_) {
      vec4 a = READ(t, uv, dx, dy);
      #ifndef LITE
        WHEN(near_ > 0.0) a.rgb *= clamp(1.0 - (READ(t, uv + sun, dx, dy).a - a.a) * 2.3 * near_, 0.5, 1.5);
      #endif
      return vec4(a.rgb * dye, (a.a - 0.35) * 1.54);
    }
    vec2 spin(vec2 p) { return mat2(0.8, 0.6, -0.6, 0.8) * p; }`;

  const PAINT = `#include <color_fragment>
    vec2 gp = vAt.xz;
    float shoreAt = smoothstep(0.262, 0.2, vAt.y);
    if (uPlain > 0.5) { // 물에 비친 땅은 평균 색이면 넉넉하다
      vec3 a = texture2D(uField, gp / uSize.x, 8.0).rgb * uFieldInk, b = mix(texture2D(uTrail, gp / uSize.z, 8.0).rgb * uTrailInk, texture2D(uShore, gp / uSize.y, 8.0).rgb * uShoreInk, shoreAt);
      diffuseColor.rgb = mix(a, b, step(0.5, vSandy)) * (uSnow > 0.5 ? 1.0 : 0.92);
    } else {
      float big = grainAt(gp * 0.31 + 3.0), mid = grainAt(gp * 1.37 + 7.0), wide_ = grainAt(gp.yx * 0.11 + 19.0), far = length(uEye - vAt), close = clamp(1.0 - far / 26.0, 0.0, 1.0);
      vec2 sun = normalize(sunDir.xz + 0.001) * 0.0065 * (1.0 - 0.5 * sunDir.y), dx = dFdx(gp), dy = dFdy(gp);
      float relief = clamp(1.6 - far / 11.0, 0.0, 1.0), bare = clamp(vSandy + (mid - 0.5) * 0.4 + (big - 0.5) * 0.34, 0.0, 1.0);
      float shoreK = clamp(shoreAt + (big - 0.5) * 0.7 * shoreAt * (1.0 - shoreAt) * 4.0, 0.0, 1.0);
      vec4 f = vec4(0.0, 0.0, 0.0, 0.4), low_ = f, way = f;
      float vast = smoothstep(13.0, 30.0, far); // 먼 땅은 사진을 크게 펴서 밋밋해지지 않게
      WHEN(bare < 0.66 && vast < 1.0) {
        #ifdef LITE
          f = coat(uField, gp / uSize.x, dx / uSize.x, dy / uSize.x, sun, uFieldInk, 0.0);
        #else // 같은 사진을 돌려 겹쳐서 되풀이되는 무늬를 지운다
          float turn = wide_ + (mid - 0.5) * 0.2, k = uSize.x / 0.79;
          vec4 f2 = f;
          WHEN(turn < 0.6) f = coat(uField, gp / uSize.x, dx / uSize.x, dy / uSize.x, sun, uFieldInk, relief);
          WHEN(turn > 0.4) f2 = coat(uField, spin(gp) / k + 0.37, spin(dx) / k, spin(dy) / k, spin(sun), uFieldInk, relief);
          f = mix(f, f2, turn <= 0.4 ? 0.0 : turn >= 0.6 ? 1.0 : smoothstep(0.42, 0.58, turn + (f2.a - f.a) * 0.12));
        #endif
      }
      WHEN(shoreK > 0.24 && (bare > 0.34 || vAt.y < 0.1)) low_ = coat(uShore, gp / uSize.y, dx / uSize.y, dy / uSize.y, sun, uShoreInk, relief);
      WHEN(shoreK < 0.76 && bare > 0.34) way = coat(uTrail, gp / uSize.z, dx / uSize.z, dy / uSize.z, sun, uTrailInk, relief);
      vec4 b = mix(way, low_, shoreK <= 0.24 ? 0.0 : shoreK >= 0.76 ? 1.0 : smoothstep(0.38, 0.62, shoreK + (low_.a - way.a) * 0.25));
      vec3 near_ = f.rgb;
      WHEN(vast > 0.0) { float k = uSize.x * 7.5; vec4 v = READ(uField, spin(gp) / k, spin(dx) / k, spin(dy) / k); near_ = mix(near_, v.rgb * uFieldInk * (0.62 + v.a * 0.95) * (0.84 + mid * 0.32), vast); }
      if (uSnow > 0.5) { // 눈밭: 바람이 쓸고 간 결, 푸른 그늘, 반짝이는 알갱이
        float lum = dot(f.rgb, vec3(0.333)) / (dot(uFieldInk, vec3(0.333)) * 0.403);
        float drift = grainAt(vec2(gp.x * 0.5, gp.y * 1.9) + big * 3.0) * 0.6 + big * 0.5;
        near_ = vec3(0.9, 0.935, 0.98) * mix(vec3(0.76, 0.85, 0.97), vec3(1.03), smoothstep(0.3, 0.72, drift)) * mix(1.0, clamp(lum, 0.75, 1.2), 0.62);
        vec2 q = floor(gp * 46.0); float spark = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
        near_ += vec3(0.75, 0.85, 1.0) * step(0.985, spark) * pow(0.5 + 0.5 * sin(spark * 900.0 + dot(normalize(uEye - vAt), vec3(37.0, 11.0, 23.0)) * 3.0), 8.0) * close * close;
      } else near_ *= (0.8 + big * 0.26 + wide_ * 0.14) * mix(vec3(1.0), vec3(1.1, 1.0, 0.84), smoothstep(0.46, 0.76, wide_) * 0.6);
      float edge = bare <= 0.34 ? 0.0 : bare >= 0.66 ? 1.0 : smoothstep(-0.16, 0.16, (b.a - f.a) * 0.3 + bare * 2.0 - 1.0);
      b.rgb *= 0.88 + big * 0.24;
      float under = smoothstep(0.08, -0.5, vAt.y), tide = vAt.y + (mid - 0.5) * 0.05 - (sin(uTime * 0.6 + gp.x * 0.35) * 0.5 + 0.5) * uSwash;
      float damp = smoothstep(0.105, 0.035, tide);
      vec3 land = mix(near_, b.rgb, edge);
      float soaked = max(damp, uWet * (0.55 + 0.45 * smoothstep(0.35, 0.7, big)));
      land *= mix(vec3(1.0), vec3(0.52, 0.49, 0.46), soaked * mix(0.4, 1.0, edge));
      gloss = max(damp * edge, uWet * edge * smoothstep(0.42, 0.62, mid + (big - 0.5) * 0.6) * 0.8) * (1.0 - under); bumpG = (b.a - 0.4) * 0.6 + (mid - 0.5) * 0.12;
      float grey = dot(low_.rgb, vec3(0.333));
      land = mix(land, mix(low_.rgb, uBed * (0.45 + grey * 1.7), 0.6) * 0.92, under);
      if (vAt.y < 0.02) { // 물속 빛무늬는 물에 잠긴 곳에서만
        vec2 cp = gp * 1.5 + vec2(sin(uTime * 0.7 + gp.y), cos(uTime * 0.6 + gp.x)) * 0.25;
        float ca = pow(1.0 - abs(grainAt(cp + uTime * 0.22) - grainAt(cp * 1.3 - uTime * 0.19)), 9.0);
        land += vec3(0.5, 0.6, 0.5) * ca * 0.34 * smoothstep(0.02, -0.12, vAt.y);
      }
      diffuseColor.rgb = land;
    }`;

  const GLOSS = `
    if (gloss > 0.01) { // 젖은 땅의 윤기
      vec3 V = normalize(uEye - vAt), N = normalize(vec3(bumpG * 0.16, 1.0, bumpG * 0.12)), R = reflect(-V, N);
      float f = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, haze(R) * uOpen, f * gloss * 0.8) + sunLight * (pow(max(dot(R, sunDir), 0.0), 120.0) * 0.9 + pow(max(dot(R, sunDir), 0.0), 18.0) * 0.12) * gloss;
    }
    #include <fog_fragment>`;

  function ground({ scene, cfg, low, lite, height, plain, lamp, eye, sand }) {
    const geo = new THREE.PlaneGeometry(2, 2, low ? 96 : 150, low ? 80 : 124);
    geo.rotateX(-PI / 2);
    const p = geo.attributes.position.array, sandy = new Float32Array(p.length / 3);
    const spread = (v, r) => Math.sign(v) * (Math.abs(v) * .3 + Math.pow(Math.abs(v), 2.4) * .7) * r; // 발밑은 촘촘하게
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] = spread(p[i], 100), z = p[i + 2] = spread(p[i + 2], 75) + 1, y = p[i + 1] = height(x, z);
      sandy[i / 3] = sand(x, z, y);
    }
    geo.setAttribute('sandy', new THREE.BufferAttribute(sandy, 1));
    geo.computeVertexNormals();
    const wet = { value: 0 }, m = new THREE.MeshLambertMaterial(), { field, shore, trail } = cfg.floor, tex = l => ({ value: Stuff.get(l[0]) });
    if (low || lite) m.defines = { LITE: 1 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, lamp, {
        uTime: Props.wind, uEye: eye, uField: tex(field), uShore: tex(shore), uTrail: tex(trail), uFieldInk: { value: ink(field) }, uShoreInk: { value: ink(shore) }, uTrailInk: { value: ink(trail) }, uSize: { value: new THREE.Vector3(field[1], shore[1], trail[1]) },
        uBed: { value: new THREE.Color(cfg.bed) }, uSnow: { value: cfg.snow ? 1 : 0 }, uPlain: plain, uWet: wet, uSwash: { value: .012 + cfg.water.amp * .2 }, uGrain: Sky.grain, uOpen: { value: cfg.cave ? .12 : 1 }
      });
      s.vertexShader = 'attribute float sandy; varying float vSandy; varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSandy = sandy; vAt = position;');
      s.fragmentShader = Sky.AIR + PARS + s.fragmentShader.replace('#include <color_fragment>', PAINT).replace('#include <fog_fragment>', GLOSS);
    };
    m.customProgramCacheKey = () => 'floor' + !!(low || lite);
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true;
    mesh.renderOrder = 2.5; // 풀과 나무를 먼저 그리면 그 뒤에 가린 땅은 계산하지 않는다
    scene.add(mesh);
    return wet;
  }

  // ---- 풀 ----
  const GREEN = [72, 80, 43]; // 풀 그림의 바탕이 되는 색
  // 풀 포기 그림 여덟 칸: 0 짧은 풀, 1 이삭 섞인 풀, 2 마른 풀, 3 물가의 키 큰 풀, 4 고사리, 5 잡풀, 6 흰·노란 꽃, 7 분홍·보라 꽃
  // 칸마다 그림의 색이 달라서(마른 풀은 누렇다) 심은 풀의 색이 제대로 나오게 맞춘다: [그림의 평균 색, 밝기]
  const LEAFY = [[71, 78, 36, 1], [79, 84, 47, 1], [148, 131, 70, 1.14], [100, 106, 53, 1.1], [55, 68, 27, .82], [81, 86, 29, .95]], HUE = LEAFY.map(([r, g, b]) => new THREE.Vector4(r, g, b, .25 * (r + g + b)).divideScalar((r + g + b) / 3)).concat([0, 0].map(() => new THREE.Vector4(1, 1, 1, 0)));
  const GAIN = LEAFY.map(([r, g, b, k]) => new THREE.Vector3(Math.pow(GREEN[0] / r, .9) * k, Math.pow(GREEN[1] / g, .9) * k, Math.pow(GREEN[2] / b, .6) * k)).concat([0, 0].map(() => new THREE.Vector3(1, 1, 1)));
  const TUFT = { lawn: 0, seedy: 1, straw: 2, sedge: 3, fern: 4, weed: 5, daisy: 6, cosmos: 7 };
  // 세 장을 어긋나게 세운 한 포기. 가운데가 살짝 벌어진다
  function bunch(leaves = 3) {
    const pos = [], nor = [], col = [], uv = [], idx = [];
    for (let i = 0; i < leaves; i++) {
      const a = i / leaves * PI + .3, c = Math.cos(a), s = Math.sin(a), off = .07 * (i - 1), k = pos.length / 3;
      for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) {
        const lean = y * .12 * (i % 2 ? 1 : -1);
        pos.push(x * c - s * (off + lean), y, x * s + c * (off + lean)); nor.push(-s * .25, 1, c * .25); const l = y ? 1.12 : .52; col.push(l, l, l * (y ? .94 : 1)); uv.push(x + .5, y);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    g.setIndex(idx);
    return g;
  }

  // 풀의 재질: 바람 물결이 들판을 쓸고 지나가고, 해를 마주 보면 잎이 비쳐 빛난다. 코앞의 풀은 눕는다
  function blade(eye, cells, tall) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: Stuff.get('tufts'), alphaTest: .5, alphaToCoverage: true }), pick = Array.from({ length: 4 }, (_, i) => cells[i % cells.length]), gain = pick.map(c => GAIN[c]);
    m.onBeforeCompile = s => {
      s.uniforms.uTime = Props.wind; s.uniforms.uEye = eye; s.uniforms.uCells = { value: pick }; s.uniforms.uGain = { value: gain }; s.uniforms.uHue = { value: pick.map(c => HUE[c]) };
      // 그림자는 한 번만 읽는다: 풀잎은 어차피 잘아서 부드러운 그림자와 구별되지 않는다
      s.fragmentShader = '#undef DOUBLE_SIDED\n#undef SHADOWMAP_TYPE_PCF_SOFT\nvarying vec4 vHue;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vHue.rgb * dot(diffuseColor.rgb, vec3(0.3333)), vHue.a);').replace('#include <alphatest_fragment>', `
        vec2 q = vUv * vec2(2048.0, 1024.0);
        float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))) + 1e-6)), cut = diffuseColor.a * (1.0 + min(lod, 2.5) * 0.16), crisp = clamp((cut - 0.42) / max(fwidth(cut), 0.001) + 0.5, 0.0, 1.0);
        diffuseColor.a = mix(crisp, cut, smoothstep(2.0, 3.6, lod)); // 멀면 칼같이 자르지 않아야 네모로 뭉치지 않는다
        if (diffuseColor.a < 0.35) discard;`);
      s.vertexShader = '#undef DOUBLE_SIDED\nuniform float uTime, uCells[4]; uniform vec3 uEye, uGain[4]; uniform vec4 uHue[4]; varying vec4 vHue;\n' + s.vertexShader
        .replace('#include <uv_vertex>', `
          vec3 root = instanceMatrix[3].xyz; float dice = fract(sin(dot(root.xz, vec2(12.9898, 78.233))) * 43758.5453) * 4.0, cell = uCells[int(min(3.0, dice))];
          vUv = vec2((mod(cell, 4.0) + 0.02 + 0.96 * (fract(dice * 7.0) < 0.5 ? uv.x : 1.0 - uv.x)) / 4.0, (floor(cell / 4.0) + 0.99 - uv.y * 0.98) / 2.0);`)
        .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.xyz *= uGain[int(min(3.0, dice))]; vHue = uHue[int(min(3.0, dice))];')
        .replace('#include <project_vertex>', `
          vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
          float up = position.y, reach = up * up * length(instanceMatrix[1].xyz), ph = root.x * 0.6 + root.z * 0.45;
          float gust = sin(root.x * 0.24 + root.z * 0.13 - uTime * 1.35) * 0.6 + sin(root.x * 0.11 - root.z * 0.29 - uTime * 0.8) * 0.4; gust = gust * 0.5 + 0.5; gust *= gust;
          mvPosition.xz += vec2(gust * 0.42 + sin(uTime * 2.3 + ph) * 0.09, sin(uTime * 1.8 + ph * 1.4) * 0.07 + gust * 0.1) * reach;
          float close = 1.0 - smoothstep(${tall ? '0.8, 2.6' : '0.45, 1.5'}, length(root.xz - uEye.xz));
          mvPosition.y -= (mvPosition.y - root.y) * close * 0.9;
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <shadowmap_vertex>', `
          vLightFront *= 0.92 + gust * 0.2;
          #if NUM_DIR_LIGHTS > 0
            vLightFront += directionalLights[0].color * pow(max(dot(normalize(mvPosition.xyz), directionalLights[0].direction), 0.0), 4.0) * up * 1.5;
          #endif
          #include <shadowmap_vertex>`);
    };
    m.customProgramCacheKey = () => 'tuft' + !!tall;
    return m;
  }

  // 네모 칸으로 나눠 심는다. 등 뒤의 칸은 건너뛰고 먼 칸은 성기게 그린다
  function meadow(material, list, size, far, leaves) {
    const group = new THREE.Group(), lots = new Map(), geo = bunch(leaves), at = new THREE.Vector3();
    for (const p of list) { const k = Math.floor(p.x / size) + ',' + Math.floor(p.z / size); if (!lots.has(k)) lots.set(k, []); lots.get(k).push(p); }
    for (const lot of lots.values()) {
      const part = new THREE.BufferGeometry(), mid = new THREE.Vector3();
      for (const name in geo.attributes) part.setAttribute(name, geo.attributes[name]);
      part.setIndex(geo.index);
      for (const p of lot) mid.add(at.set(p.x, p.y, p.z));
      part.boundingSphere = new THREE.Sphere(mid.multiplyScalar(1 / lot.length), size * .85 + 1);
      const mesh = Props.scatter(part, material, lot, false);
      mesh.frustumCulled = true;
      mesh.matrixAutoUpdate = false;
      mesh.userData = { mid, n: lot.length };
      group.add(mesh);
    }
    // 가까운 칸부터 그려서 뒤에 가린 풀은 계산하지 않는다
    group.userData.thin = eye => { for (const m of group.children) { const d = m.userData.mid.distanceTo(eye); m.count = Math.ceil(m.userData.n * clamp(1.35 - d / far, .16, 1)); m.renderOrder = 1 + d * .005; } };
    return group;
  }
  // 그림의 평균 색으로 나눠, 심은 풀이 바라는 색이 되게 한다
  const shade = hex => rgb(hex).map((v, i) => v / GREEN[i]);

  root.Floor = {
    ground, blade, meadow, shade, TUFT, MEAN,
    need: cfg => (cfg.floor ? [...new Set([cfg.floor.field[0], cfg.floor.shore[0], cfg.floor.trail[0]])] : [])
  };
})(this);
