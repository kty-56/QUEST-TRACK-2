// 먼 풍경: 하늘빛에 녹아드는 산과 언덕, 건너편 숲과 물가
(function (root) {
  'use strict';
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    return mix(mix(hash(i, j), hash(i + 1, j), s), mix(hash(i, j + 1), hash(i + 1, j + 1), s), t);
  }
  // 능선처럼 뾰족하게 겹친 무늬
  function ridge(x, y, n = 5) {
    let v = 0, a = .5, w = 1;
    for (let k = 0; k < n; k++) {
      const r = 1 - Math.abs(noise(x, y) * 2 - 1), s = r * r * w;
      v += s * a; w = clamp(s * 2.2, 0, 1); a *= .5;
      x = x * 2.03 + 17.3; y = y * 2.03 - 9.1;
    }
    return v;
  }

  // ---- 먼 것의 빛 ----
  // 해가 늘 물 건너편에 있어서 먼 산과 숲은 그대로 두면 온종일 역광이다. 해가 있는 옆에서 비스듬히 받는 것으로 꾸민다
  const LIGHT = `
    uniform vec3 sunLight, skyLight, groundLight, side;
    vec3 light(vec3 n, vec3 to) { return sunLight * max(0.0, dot(n, to) * 0.82 + 0.18) + mix(groundLight, skyLight, n.y * 0.5 + 0.5); }`;
  // 멀수록 그 방향의 하늘빛에 잠긴다
  const VERT = `
    ${Sky.AIR} ${LIGHT}
    uniform vec3 gloom; uniform float fogNear, fogFar, grey;
    varying vec3 vCol, vAir; varying float vMelt;
    #ifdef CARD
      varying vec2 vUv; varying vec3 vSide;
    #endif
    #ifdef MOLTEN
      varying vec2 vUv;
    #endif
    #if defined(ROCKY) || defined(WORN) || defined(DUNE)
      varying vec3 vAt, vNormal;
    #endif
    #ifdef WORN
      attribute vec3 clad; varying vec3 vClad;
    #endif
    void main() {
      vec4 p = vec4(position, 1.0);
      vec3 n = normal, c = color;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      #ifdef USE_INSTANCING_COLOR
        c *= instanceColor;
      #endif
      vec4 w = modelMatrix * p;
      vec3 d = w.xyz - cameraPosition;
      float far = length(d);
      vAir = mix(haze(d / far), gloom, grey * smoothstep(0.0, 0.2, d.y / far)); // 흐린 날에는 파란 하늘이 아니라 그 앞의 구름빛
      vMelt = 1.0 - exp(-pow(far / 560.0, 1.3)) * (1.0 - 0.96 * smoothstep(fogNear, fogFar * 1.45, far));
      vCol = c;
      #ifdef CARD // 판은 늘 물가 쪽을 본다. normal.x 는 좌우를 뒤집었는지
        vec3 to = normalize(vec3(-w.x, 0.0, -w.z));
        vUv = uv;
        vSide = vec3((side.x * to.z - side.z * to.x) * normal.x, side.y, dot(side, to));
      #elif defined(ROCKY) || defined(WORN) || defined(DUNE)
        vAt = w.xyz; vNormal = n;
        #ifdef WORN
          vClad = clad;
        #endif
      #else
        vCol *= light(normalize(n), side);
      #endif
      #ifdef MOLTEN
        vUv = uv;
      #endif
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    ${LIGHT}
    varying vec3 vCol, vAir; varying float vMelt;
    uniform sampler2D vein;
    #ifdef CARD
      uniform sampler2D map, bump; varying vec2 vUv; varying vec3 vSide;
    #endif
    #if defined(ROCKY) || defined(WORN)
      uniform sampler2D skins; varying vec3 vAt, vNormal;
      // 재료 사진 한 칸(clad.js 와 같은 그림). a 는 높이
      vec4 skinAt(float id, vec2 p) {
        vec2 cell = (vec2(mod(id, 4.0), floor(id / 4.0)) + 0.0625 + fract(p) * 0.875) * 0.25;
        #if __VERSION__ == 300
          return textureGrad(skins, cell, dFdx(p) * 0.21875, dFdy(p) * 0.21875);
        #else
          return texture2D(skins, cell);
        #endif
      }
      // 높낮이만큼 빛을 받는 쪽을 기울인다. k 는 가장 높은 곳과 낮은 곳의 차이(m)
      vec3 rough(vec3 n, float h, float k) {
        vec3 px = dFdx(vAt), py = dFdy(vAt), a = cross(py, n), b = cross(n, px); float d = dot(px, a);
        return normalize(abs(d) * n - sign(d) * (dFdx(h) * a + dFdy(h) * b) * k);
      }
    #endif
    #ifdef ROCKY
      uniform sampler2D canopy; uniform vec3 rock; uniform float woodLine;
    #endif
    #ifdef DUNE
      uniform sampler2D crag; varying vec3 vAt, vNormal;
    #endif
    #ifdef WORN
      varying vec3 vClad;
    #endif
    #ifdef MOLTEN
      uniform float time, heat;
      vec3 molten(float edge, float along, float across) { // 가운데는 노랗게 흐르고 가장자리는 검붉게 식는다
        float flow = texture2D(vein, vec2(across, along - time * 0.006)).b * 0.75 + texture2D(vein, vec2(across * 2.3 + 0.4, along * 2.1 - time * 0.011)).b * 0.55;
        return mix(vec3(0.42, 0.05, 0.02), mix(vec3(0.95, 0.24, 0.04), vec3(1.0, 0.74, 0.26), smoothstep(0.3, 0.75, flow)), smoothstep(0.05, 0.7, edge * (0.55 + flow)));
      }
    #endif
    #ifdef MOLTEN
      varying vec2 vUv;
    #endif
    void main() {
      vec3 c = vCol;
      #ifdef CARD
        vec4 t = texture2D(map, vUv);
        if (t.a < 0.4) discard;
        vec3 n = texture2D(bump, vUv).xyz * 2.0 - 1.0; float airy = smoothstep(0.45, 0.7, min(t.r, t.b)); // 꽃잎은 희어서 알 수 있다
        c *= t.rgb * (sunLight * max(0.0, dot(n, vSide) * mix(0.72, 0.55, airy) + mix(0.28, 0.45, airy)) + mix(groundLight, skyLight, n.y * 0.5 + 0.5) * (1.0 + airy * 0.35));
      #endif
      #ifdef ROCKY
        // 실제 바위 사진을 크게 한 번, 작게 한 번 겹친다. 옆면을 보는 쪽에 따라 x 와 z 로 나눠 편다
        float turn = smoothstep(0.3, 0.7, abs(vNormal.x) / (abs(vNormal.x) + abs(vNormal.z) + 0.001)), wide = texture2D(vein, vec2(vAt.x + vAt.z, vAt.y * 2.0) * 0.0021).b;
        vec4 a = mix(skinAt(14.0, vAt.xy / 9.0), skinAt(14.0, vAt.zy / 9.0 + 0.4), turn), b = mix(skinAt(14.0, vAt.yx / 3.1), skinAt(14.0, vAt.yz / 3.1 + 0.3), turn);
        float h = ((a.a - 0.35) * 0.65 + (b.a - 0.35) * 0.35) * 1.54, hollow = 0.42 - h;
        // 멀면 결이 점보다 작아 벽돌처럼 깨진다. 잔결은 지우고 세로로 흐르는 큰 결만 남긴다
        float near_ = woodLine < -900.0 ? 1.0 : 1.0 - smoothstep(25.0, 80.0, distance(cameraPosition, vAt)), streak = texture2D(vein, vec2((vAt.x + vAt.z) * 0.011, vAt.y * 0.0016)).b;
        vec3 n = rough(normalize(vNormal), h, 0.9 * near_);
        c = rock * mix(vec3(0.58), a.rgb, 0.45 + 0.55 * near_) * 1.72 * (0.62 + mix(0.58, dot(b.rgb, vec3(0.333)), near_) * 0.68) * mix(0.5 + wide * 0.5 + streak * 0.5, 0.78 + wide * 0.44, near_) * vCol;
        c *= mix(vec3(1.0), vec3(0.34, 0.38, 0.34), smoothstep(1.5, 0.2, vAt.y + hollow * 1.6)); // 물에 젖는 밑동
        float tree = smoothstep(-0.03, 0.07, (woodLine - vAt.y) / 34.0 + hollow * 0.7 + (vNormal.y - 0.62) * 0.9);
        c = mix(c, texture2D(canopy, vAt.xz / 26.0 + vAt.y / 31.0).rgb * vCol, tree);
        n = normalize(mix(n, vNormal, tree * 0.6));
        c *= light(n, side);
      #endif
      #ifdef DUNE // 바람 결
        float wave_ = texture2D(crag, vec2(atan(vAt.x, -vAt.z) * 2.4, vAt.y * 0.01)).b, rib = sin(vAt.y * 1.9 + atan(vAt.x, -vAt.z) * 100.0 + wave_ * 9.0);
        c = vCol * (0.95 + wave_ * 0.1) * light(normalize(vNormal + vec3(0.0, rib * 0.05, 0.0)), side);
      #endif
      #ifdef WORN // 돌과 나무의 닳은 결, 물에 닿은 곳의 젖은 때
        vec4 t = skinAt(floor(vClad.z + 0.5), vClad.xy); float h = (t.a - 0.35) * 1.54;
        c = vCol * t.rgb * 1.72 * (0.76 + texture2D(vein, (vAt.xy + vAt.z * vec2(0.7, 0.3)) * 0.0048).b * 0.48);
        c = mix(c, c * vec3(0.4, 0.47, 0.36), smoothstep(1.1, 0.1, vAt.y + (h - 0.4) * 0.8));
        c *= light(rough(normalize(vNormal), h, 0.05), side);
      #endif
      #ifdef MOLTEN
        c = molten(1.0 - abs(vUv.x), vUv.y * 0.006, vUv.x * 0.06 + 0.5) * (0.8 + heat * 0.35);
        gl_FragColor = vec4(mix(c, vAir, vMelt * vMelt * 0.6), smoothstep(1.0, 0.7, abs(vUv.x) + texture2D(vein, vec2(vUv.y * 0.02 + vUv.x * 0.03, 0.3)).b * 0.3));
        return;
      #endif
      c = mix(c, vAir, vMelt);
      gl_FragColor = vec4(c, 1.0);
    }`;

  const color = v => ({ value: new THREE.Color(v || 0) });
  function lamps(sky) {
    const u = { sunLight: color(), skyLight: color(), groundLight: color(), side: { value: new THREE.Vector3(0, 1, 0) }, fogNear: { value: 80 }, fogFar: { value: 420 }, gloom: color(), grey: { value: 0 } };
    for (const k of ['zenith', 'middle', 'horizon', 'away', 'sunDir', 'murk', 'dim']) u[k] = sky.uniforms[k];
    return u;
  }
  const paint = (lamp, more, opts) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, lamp, more), vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, extensions: { derivatives: true } }, opts));

  // ---- 모양 쌓기 ----
  const tone = (c, k = 1) => { const o = new THREE.Color(c); return [o.r * k, o.g * k, o.b * k]; };
  const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  function shape(lists, index) {
    const g = new THREE.BufferGeometry();
    for (const k in lists) g.setAttribute(k, new THREE.Float32BufferAttribute(lists[k], k === 'uv' ? 2 : k === 'sandy' ? 1 : 3));
    if (index) g.setIndex(index);
    return g;
  }
  // 꼭짓점 = [자리, 빛 방향, 색]. 면은 빛 방향 쪽을 보게 뒤집어 준다
  function heap() {
    const p = [], n = [], c = [], e = new THREE.Vector3(), f = new THREE.Vector3();
    return {
      tri(a, b, d) {
        e.set(b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]);
        f.set(d[0][0] - a[0][0], d[0][1] - a[0][1], d[0][2] - a[0][2]);
        e.cross(f);
        const out = e.x * (a[1][0] + b[1][0] + d[1][0]) + e.y * (a[1][1] + b[1][1] + d[1][1]) + e.z * (a[1][2] + b[1][2] + d[1][2]);
        for (const v of out < 0 ? [a, d, b] : [a, b, d]) { p.push(...v[0]); n.push(...v[1]); c.push(...v[2]); }
      },
      done: () => shape({ position: p, normal: n, color: c })
    };
  }

  // 깎인 면이 보이는 바위
  function boulder(rand, detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position.array, h = heap(), at = i => {
      const [x, y, z] = [a[i], a[i + 1], a[i + 2]], n = .8 + .42 * noise(x * 1.7 + 5, z * 1.7 + y * 2.3), t = clamp(y * .5 + .5, 0, 1);
      return [[x * n * 1.15, y * n * .72, z * n], unit(x, y + .15, z), [.3 + t * .3, .3 + t * .3, .3 + t * .28]];
    };
    for (let i = 0; i < a.length; i += 9) {
      const v = [at(i), at(i + 3), at(i + 6)], n = unit(...[0, 1, 2].map(k => v[0][1][k] + v[1][1][k] + v[2][1][k])), k = .9 + rand() * .2;
      h.tri(...v.map(p => [p[0], n, p[2].map(c => c * k)]));
    }
    g.dispose();
    return h.done();
  }

  // 먼 갈대밭 한 무더기
  function sedge(low, high, rand) {
    const h = heap();
    for (let i = 0; i < 11; i++) {
      const a = rand() * 7, r = rand() * .5, x = Math.sin(a) * r, z = Math.cos(a) * r, t = .6 + rand() * .55, w = .045, b = rand() * 7, lean = (rand() - .5) * .5;
      const n = [0, .8, .6], c = Math.cos(b) * w, s = Math.sin(b) * w;
      h.tri([[x - c, -.2, z - s], n, tone(low, .8)], [[x + c, -.2, z + s], n, tone(low, .8)], [[x + lean, t, z + lean * .5], n, tone(high, .9 + rand() * .3)]);
    }
    return h.done();
  }

  // 물가에 쓰러진 나무: 뿌리는 뭍에, 가지는 물에 잠겼다
  function deadfall(rand) {
    const h = heap(), wood = tone('#8b7a68'), dark = tone('#5b4c3f'), rod = (from, to, r0, r1) => {
      const d = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), v = d.clone().normalize().cross(u);
      const ring = (p, r) => Array.from({ length: 6 }, (_, k) => { const a = k / 6 * PI * 2, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); return [[p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r], n.toArray(), blend(dark, wood, n.y * .5 + .5)]; });
      const a = ring(from, r0), b = ring(to, r1);
      for (let k = 0; k < 6; k++) { const q = (k + 1) % 6; h.tri(a[k], a[q], b[k]); h.tri(a[q], b[q], b[k]); }
    };
    rod([0, .5, 0], [6.4, -.1, .5], .3, .1);
    for (let i = 0; i < 7; i++) { const t = .32 + i * .09, x = 6.4 * t, y = .5 - .6 * t, s = i % 2 ? 1 : -1; rod([x, y, .5 * t], [x + .8 + rand() * .7, y + .5 + rand() * .9, .5 * t + s * (.4 + rand() * .8)], .07, .02); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; rod([0, .5, 0], [-.35 - rand() * .3, .5 + Math.cos(a) * .7, Math.sin(a) * .7], .1, .03); }
    return h.done();
  }

  // ---- 나무 사진 ----
  // 가까운 나무와 똑같은 나무를 미리 찍어 둔다: 한 장은 색, 한 장은 빛을 받는 방향. 먼 숲은 이 사진을 세워 만든다
  const CELL = 4.8, FOOT = .3, ACROSS = 8, DOWN = 2, WIDE = 96, TALL = 12;
  const PRINT = {
    vertexShader: 'varying vec3 vCol, vN; varying vec2 vUv; void main() { vCol = color; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vCol, vN; varying vec2 vUv;
      #ifdef MAP
        uniform sampler2D map;
      #endif
      void main() {
        vec4 c = vec4(vCol, 1.0);
        #ifdef MAP
          c *= texture2D(map, vUv); if (c.a < 0.5) discard; c.a = 1.0;
        #endif
        #ifdef SHAPE
          c.rgb = normalize(vN) * 0.5 + 0.5;
        #endif
        gl_FragColor = c;
      }`, vertexColors: true, side: THREE.DoubleSide
  };
  const stage = (w, h) => { const s = new THREE.Scene(); s.userData.eye = new THREE.OrthographicCamera(0, w, h, 0, -60, 60); return s; };
  // 두 배로 그려 반으로 줄인다. 바탕은 비치지만 색은 채워 둬야 테두리가 검게 안 번진다
  function print(renderer, scene, w, h, back, tile) {
    const opts = { minFilter: THREE.LinearFilter, generateMipmaps: false }, big = new THREE.WebGLRenderTarget(w * 2, h * 2, opts), end = new THREE.WebGLRenderTarget(w, h, { wrapS: THREE.RepeatWrapping, wrapT: tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
    const cover = (frag, uniforms) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vUv; ' + frag, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -1; return m; };
    const fill = cover('uniform vec3 tint; void main() { gl_FragColor = vec4(tint, 0.0); }', { tint: { value: back } }), shrink = cover('uniform sampler2D map; void main() { gl_FragColor = texture2D(map, vUv); }', { map: { value: big.texture } });
    scene.add(fill);
    renderer.setRenderTarget(big); renderer.clear(); renderer.render(scene, scene.userData.eye);
    renderer.setRenderTarget(end); renderer.render(shrink, scene.userData.eye);
    renderer.setRenderTarget(null);
    scene.remove(fill);
    for (const m of [fill, shrink]) { m.geometry.dispose(); m.material.dispose(); }
    big.dispose();
    end.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return end;
  }
  const FACE = new THREE.Color(.5, .62, .95);

  const LEAF_PRINT = {
    vertexShader: 'varying vec3 vCol, vN, vAt; varying vec2 vUv; void main() { vCol = color; vN = mat3(modelMatrix) * normal; vUv = uv; vec4 p = viewMatrix * modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform sampler2D map; varying vec3 vCol, vN, vAt; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        vec2 q = vUv * vec2(2048.0, 2560.0);
        float lod = max(0.0, 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))) + 1e-6)), face = abs(normalize(cross(dFdx(vAt), dFdy(vAt))).z);
        if (c.a * (1.0 + lod * (vUv.y < 0.2 ? 0.12 : 0.24)) * (vUv.y < 0.8 ? smoothstep(0.08, 0.36, face) : 1.0) < 0.48) discard;
        #ifdef SHAPE
          gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0);
        #else
          gl_FragColor = vec4(c.rgb * vCol, 1.0);
        #endif
      }`, vertexColors: true, side: THREE.DoubleSide
  };

  // kinds: Trees.species() 가 내놓은 것
  function album(renderer, kinds, rnd, low) {
    const scene = stage(CELL * ACROSS, CELL * DOWN), cells = [], mean = new THREE.Color(0, 0, 0), map_ = { map: { value: Stuff.get('leaves') } };
    const skin = new THREE.ShaderMaterial(Object.assign({ uniforms: map_ }, LEAF_PRINT)), form = new THREE.ShaderMaterial(Object.assign({ uniforms: map_, defines: { SHAPE: 1 } }, LEAF_PRINT));
    const order = kinds.flatMap(k => Array(Math.max(1, Math.round(k.share * ACROSS * DOWN))).fill(k)).slice(0, ACROSS * DOWN), geos = new Map(kinds.map(k => [k, Trees.geometry(k.model)]));
    while (order.length < ACROSS * DOWN) order.push(kinds[order.length % kinds.length]);
    order.forEach((k, i) => {
      const x = i % ACROSS, y = Math.floor(i / ACROSS), m = new THREE.Mesh(geos.get(k), skin);
      m.position.set((x + .5) * CELL, y * CELL + FOOT, 0);
      m.rotation.y = rnd() * 7;
      m.frustumCulled = false;
      scene.add(m);
      cells.push({ kind: k, u: x / ACROSS, v: y / DOWN });
      mean.add(new THREE.Color(k.mean));
    });
    const w = low ? 1024 : 2048, map = print(renderer, scene, w, w / 4, mean.multiplyScalar(.8 / order.length));
    scene.traverse(o => { if (o.isMesh) o.material = form; });
    const bump = print(renderer, scene, w, w / 4, FACE);
    for (const g of geos.values()) g.dispose();
    skin.dispose(); form.dispose();
    return { map, bump, cells, mean };
  }

  // 사진 판들을 한 덩어리로 쌓는다
  function deck() {
    const p = [], nor = [], c = [], uv = [], idx = [];
    return {
      // 밑동 자리, 옆 방향, 크기, 사진 칸, 색
      add(x, y, z, rx, rz, w, h, cell, tint, flip = 1) {
        const k = p.length / 3, e = .005, u0 = cell.u + e, u1 = cell.u + 1 / ACROSS - e, v0 = cell.v + e * 2, v1 = cell.v + 1 / DOWN - e * 2;
        for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
          p.push(x + rx * s * w / 2, y + (t - FOOT / CELL) * h, z + rz * s * w / 2); nor.push(flip, 0, 0);
          c.push(...tint.map(v => v * (t ? 1 : .62))); // 밑동은 그늘져 있다
          uv.push(s * flip < 0 ? u0 : u1, t ? v1 : v0);
        }
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      },
      get size() { return idx.length; },
      done: () => shape({ position: p, normal: nor, color: c, uv }, idx)
    };
  }

  // 나무를 여러 줄 세워 긴 띠 그림으로 굽는다. 언덕의 숲은 이 띠를 겹겹이 두른 것이다
  function printRow(renderer, trees, rnd, low) {
    const scene = stage(WIDE, TALL), d = deck(), list = [];
    for (let i = 0, n = 104; i < n; i++) {
      const x = (i + rnd() * .9) / n * WIDE, back = i % 2, s = (1.35 + rnd() * .9) * (noise(x / WIDE * 7, 5) * .4 + .82) * (back ? 1.16 : .94), v = (back ? .7 : .92) + rnd() * .2;
      list.push({ x, back, s, v, warm: (rnd() - .5) * .16, cell: trees.cells[Math.floor(rnd() * trees.cells.length)] });
    }
    for (const t of list.sort((a, b) => b.back - a.back)) for (const o of [0, t.x < 7 ? WIDE : t.x > WIDE - 7 ? -WIDE : null]) if (o !== null)
      d.add(t.x + o, -.05, t.back ? -5 : 5, 1, 0, CELL * t.s, CELL * t.s, t.cell, [t.v * (1 + t.warm), t.v, t.v * (1 - t.warm)]);
    const ink = opts => new THREE.ShaderMaterial(Object.assign({}, PRINT, opts)), mesh = new THREE.Mesh(d.done(), ink({ uniforms: { map: { value: trees.map.texture } }, defines: { MAP: 1 } }));
    // 색 그림에는 그늘이 담기고, 빛 방향 그림은 그대로 옮긴다
    const both = ink({ uniforms: { map: { value: trees.map.texture }, bump: { value: trees.bump.texture } }, fragmentShader: 'uniform sampler2D map, bump; varying vec2 vUv; void main() { if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(texture2D(bump, vUv).rgb, 1.0); }' });
    scene.add(mesh);
    const w = low ? 1024 : 2048, map = print(renderer, scene, w, w / 8, trees.mean), skin = mesh.material;
    mesh.material = both;
    const bump = print(renderer, scene, w, w / 8, FACE);
    mesh.geometry.dispose(); skin.dispose(); both.dispose();
    return { map, bump };
  }

  // 산비탈을 덮은 숲: 뒤에서 앞으로 나무를 겹쳐 세웠다. 사방으로 이어진다
  function printCanopy(renderer, trees, rnd, low) {
    const S = 72, n = 760, scene = stage(S, S), d = deck();
    for (let i = 0; i < n; i++) {
      const x = rnd() * S, y = (1 - (i + rnd()) / n) * S, s = .7 + rnd() * .6, v = .8 + rnd() * .35, cell = trees.cells[Math.floor(rnd() * trees.cells.length)], w = (rnd() - .5) * .14;
      for (const ox of [0, x < 5 ? S : x > S - 5 ? -S : null]) for (const oy of [0, y > S - 7 ? -S : null]) if (ox !== null && oy !== null)
        d.add(x + ox, y + oy, i / n * 20 + (oy ? 20 : 0), 1, 0, CELL * s, CELL * s, cell, [v * (1 + w), v, v * (1 - w)]);
    }
    const mesh = new THREE.Mesh(d.done(), new THREE.ShaderMaterial(Object.assign({}, PRINT, { uniforms: { map: { value: trees.map.texture } }, defines: { MAP: 1 } })));
    scene.add(mesh);
    const map = print(renderer, scene, low ? 512 : 1024, low ? 512 : 1024, trees.mean, true);
    mesh.geometry.dispose(); mesh.material.dispose();
    return map;
  }

  // 바위산의 결: rg 기울기, b 높이. 뾰족한 등마루가 가지를 친다
  const CRAG = `
    varying vec2 vUv;
    vec2 spin(vec2 p, float n) { p = mod(p, n); float h = fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453) * 6.2831853; return vec2(cos(h), sin(h)); }
    float wave(vec2 p, float n) {
      vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(mix(dot(spin(i, n), f), dot(spin(i + vec2(1.0, 0.0), n), f - vec2(1.0, 0.0)), u.x), mix(dot(spin(i + vec2(0.0, 1.0), n), f - vec2(0.0, 1.0)), dot(spin(i + 1.0, n), f - 1.0), u.x), u.y);
    }
    float tall(vec2 p) {
      float s = 0.0, a = 0.5, w = 1.0, n = 4.0;
      p += vec2(wave(p * 5.0, 5.0), wave(p * 5.0 + 2.5, 5.0)) * 0.05;
      for (int k = 0; k < 7; k++) { float r = 1.0 - abs(wave(p * n + float(k) * 1.37, n)) * 1.9; r *= r * w; s += r * a; w = clamp(r * 1.7, 0.0, 1.0); a *= 0.5; n *= 2.0; }
      return s;
    }
    void main() { float h = tall(vUv), e = 0.0012; gl_FragColor = vec4(clamp((vec2(tall(vUv + vec2(e, 0.0)), tall(vUv + vec2(0.0, e))) - h) / e * 0.028 + 0.5, 0.0, 1.0), h, 1.0); }`;

  // ---- 산 ----
  // 실제 산맥을 고도 자료로 떠서 구운 그림(assets/world/peaks-*.webp)을 멀리 둥글게 두른다. top 은 그림 맨 위의 높이각(도)
  // 그림의 위 반은 색과 비침, 아래 반은 법선(오른쪽, 우리 쪽)과 용암과 거리
  function skyline({ lamp, crag, heat, cfg }, id, top) {
    const R = 400, low = -1.6, across = 96, up = 7, pos = [], uv = [], idx = [];
    for (let i = 0; i <= across; i++) for (let j = 0; j <= up; j++) {
      const a = (i / across * 2 - 1) * PI, e = mix(low, top, j / up) * PI / 180;
      pos.push(Math.sin(a) * R, Math.tan(e) * R, -Math.cos(a) * R); uv.push(i / across, 1 - j / up);
      if (i < across && j < up) { const k = i * (up + 1) + j; idx.push(k, k + up + 1, k + 1, k + 1, k + up + 1, k + up + 2); }
    }
    const map = Stuff.get('peaks-' + id), m = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, lamp, { map: { value: map }, time: Props.wind, heat, grain: Sky.grain, mute: { value: cfg.far.mute || 0 } }, crag && { vein: crag }), side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `${Sky.AIR} uniform vec3 gloom; uniform float grey; varying vec2 vUv; varying vec3 vAir, vOut;
        void main() {
          vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vec3 d = normalize(w.xyz - cameraPosition);
          vAir = mix(haze(d), gloom, grey * smoothstep(0.0, 0.2, d.y)); vOut = vec3(position.x, 0.0, position.z);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `${LIGHT} uniform sampler2D map, vein, grain; uniform float time, heat, fogNear, fogFar, mute; varying vec2 vUv; varying vec3 vAir, vOut;
        void main() {
          vec4 c = texture2D(map, vec2(vUv.x, min(vUv.y, 0.995) * 0.5)), g = texture2D(map, vec2(vUv.x, 0.5 + max(vUv.y, 0.005) * 0.5));
          if (c.a < 0.02) discard;
          vec2 q = g.rg * 2.0 - 1.0; vec3 o = normalize(vOut), n = vec3(-o.z, 0.0, o.x) * q.x - o * q.y; n.y = sqrt(max(0.02, 1.0 - dot(q, q)));
          float cloud = smoothstep(0.34, 0.6, texture2D(grain, vec2(vUv.x * 2.6 + time * 0.0011, g.a * 0.7 + vUv.y * 0.25)).b); // 구름 그늘이 비탈을 지나간다
          vec3 hue = mix(c.rgb, vec3(dot(c.rgb, vec3(0.3, 0.55, 0.15))) * vec3(1.02, 1.0, 0.95), mute); // 얼룩덜룩한 산은 색을 눌러 멀어 보이게
          vec3 lit = hue * (light(n, side) - sunLight * max(0.0, dot(n, side) * 0.82 + 0.18) * cloud * 0.42);
          float far = 140.0 + 330.0 * g.a, melt = 1.0 - exp(-pow(far / 560.0, 1.3)) * (1.0 - 0.96 * smoothstep(fogNear, fogFar * 1.45, far));
          lit = mix(lit, vAir, melt);
          #ifdef LAVA
            float flow = texture2D(vein, vec2(vUv.x * 60.0, vUv.y * 5.0 - time * 0.006)).b * 0.75 + texture2D(vein, vec2(vUv.x * 130.0, vUv.y * 11.0 - time * 0.011)).b * 0.55;
            float crust = texture2D(grain, vec2(vUv.x * 22.0, vUv.y * 0.9)).b * 0.6 + texture2D(grain, vec2(vUv.x * 44.0 + 0.3, vUv.y * 2.1)).b * 0.4; // 식어서 검게 굳은 자리
            float arm = smoothstep(0.4738, 0.4748, vUv.x) * smoothstep(0.36, 0.39, vUv.y), leg = smoothstep(0.4570, 0.4590, vUv.x) * (1.0 - smoothstep(0.4698, 0.4712, vUv.x)) * smoothstep(0.40, 0.43, vUv.y);
            float live = g.b * (1.0 - arm) * (1.0 - leg) * smoothstep(0.17, 0.30, vUv.y + (crust - 0.5) * 0.12) * smoothstep(0.24, 0.56, crust);
            vec3 fire = mix(vec3(0.42, 0.05, 0.02), mix(vec3(0.95, 0.24, 0.04), vec3(1.0, 0.74, 0.26), smoothstep(0.3, 0.75, flow)), smoothstep(0.05, 0.7, live * (0.55 + flow)));
            lit = mix(lit, fire * (0.9 + heat * 0.35), smoothstep(0.12, 0.5, live) * (1.0 - melt * 0.35)) + vec3(0.9, 0.2, 0.04) * smoothstep(0.0, 0.4, live) * heat * 0.4;
          #endif
          gl_FragColor = vec4(lit, c.a);
        }`
    });
    if (id === 'volcano') m.defines = { LAVA: 1 };
    const mesh = new THREE.Mesh(shape({ position: pos, uv }, idx), m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    mesh.onBeforeRender = (r, s, camera) => { mesh.position.set(camera.position.x, 0, camera.position.z); mesh.updateMatrixWorld(); mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld); }; // 아무리 가도 가까워지지 않는다
    return mesh;
  }

  // 사막의 모래 언덕: 바람 쪽은 길고 반대쪽은 가파르다
  function dunes({ lamp, low, crag }, f, seed) {
    const cols = [], rows = low ? 22 : 44, r0 = f.belt[0], r1 = f.belt[1], sand = tone(f.sand);
    for (let a = -PI; a < PI - .001;) { cols.push(a); a += (Math.abs(a) < 1.25 ? .0056 : .03) * (low ? 2 : 1); }
    const up = (x, z) => {
      const r = Math.hypot(x, z), lay = (k, high) => { const s = (x * .9 + z * .34) * k + noise(x * k * .9 + seed, z * k * .9) * 2.3, u = s - Math.floor(s); return high * (u < .72 ? step(0, .72, u) : 1 - step(.72, 1, u)) * (.35 + noise(x * .011 + 9, z * .011 + seed) * .95); };
      return (lay(.013, 17 * step(140, 300, r) + 6) + lay(.034, 5) + 2) * step(r0 - 6, r0 + 40, r) * (1 - step(r1 - 50, r1, r)) - 2;
    };
    const n = cols.length, pos = [], col = [], index = [];
    for (let i = 0; i < n; i++) for (let j = 0; j <= rows; j++) {
      const r = mix(r0, r1, j / rows), x = Math.sin(cols[i]) * r, z = -Math.cos(cols[i]) * r, v = .92 + noise(x * .05, z * .05) * .16;
      pos.push(x, up(x, z), z); col.push(...sand.map(c => c * v));
      if (j < rows) { const p = i * (rows + 1) + j, q = (i + 1) % n * (rows + 1) + j; index.push(p, q, p + 1, q, q + 1, p + 1); }
    }
    const geo = shape({ position: pos, color: col }, index);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, paint(lamp, { crag }, { defines: { DUNE: 1 }, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    return mesh;
  }

  // ---- 건너편 물가와 숲 ----
  function shore({ renderer, scene, cfg, low, rnd, lamp, trees, card, crag, heat }) {
    const f = cfg.far, dim = cfg.stone || 1, SPAN = 1.42, seed = f.seed || 0, snow = cfg.snow;
    const edge = a => f.shore + (noise(a * 2.1 + 11 + seed, 1.7) - .5) * 18 + (noise(a * 7 + 31, 4.2 + seed) - .5) * 7 + (noise(a * 23, 9.1) - .5) * 2.2 - step(.78, 1.05, Math.abs(a)) * 10;
    const valley = a => (f.gap ? 1 - Math.exp(-Math.pow((a - f.gap[0] * PI / 180) / (f.gap[1] * PI / 180), 2)) * .85 : 1);
    const hill = a => mix(f.hills[0], f.hills[1], step(.2, .8, noise(a * 2.6 + 70 + seed, 3.1))) * valley(a);
    const open_ = a => (f.vent ? Math.exp(-Math.pow((a - f.vent[0] * PI / 180) / .16, 2)) : 0); // 용암이 내려오는 비탈
    const rise = (a, d) => (d < 0 ? Math.max(-1.4, d * .4) : Math.min(d / 2.4, 1) * (.35 + noise(a * 13 + 5, 2.2 + seed) * 1.1) + step(4, 86, d) * hill(a) + (noise(a * 17, d * .06) - .5) * Math.min(d * .06, 3.4)) + (f.lift || 0) * step(-30, 0, d) + open_(a) * step(3, 104, d) * 24;
    const spot = (a, d) => { const r = edge(a) + d; return [Math.sin(a) * r, rise(a, d), -Math.cos(a) * r]; };

    // 땅: 물가의 모래와 자갈, 풀밭, 나무 밑의 어두운 흙
    const ds = f.bare ? [-34, -20, -8, 0, 8, 20, 36, 56, 84, 112] : [-4, -1.4, -.3, .5, 1.6, 3.2, 6, 10, 16, 26, 38, 54, 74, 96, 118], n = low ? 110 : 230;
    const pos = [], col = [], index = [], sand = f.bare ? tone(cfg.floor.field[2]) : tone(cfg.sand, .8), grass = tone(cfg.grass[1], .9), floor = snow ? grass : cfg.desert ? tone(cfg.sand, .96) : blend(tone(cfg.grass[1], .4), tone(kindTone(cfg), .8), .5);
    for (let i = 0; i <= n; i++) ds.forEach((d, j) => {
      const a = (i / n * 2 - 1) * SPAN, [x, y, z] = spot(a, d), v = .85 + noise(x * .3, z * .3) * .3;
      const c = blend(blend(d < .3 && !f.bare ? sand.map(v => v * .66) : sand, grass, step(.8, 3.6, d + (noise(a * 60, 3) - .5) * 3)), floor, step(4, cfg.desert ? 7 : 10, d));
      pos.push(x, y, z); col.push(...c.map(k => k * v));
      if (i < n && j < ds.length - 1) { const p = i * ds.length + j, q = p + ds.length; index.push(p, q, p + 1, q, q + 1, p + 1); }
    });
    const geo = shape({ position: pos, color: col }, index);
    geo.computeVertexNormals();
    const land = new THREE.Mesh(geo, paint(lamp, {}, { side: THREE.DoubleSide }));
    land.frustumCulled = false;
    land.renderOrder = 7;
    scene.add(land);

    // 나무: 종류마다 몇 그루가 무리 짓고, 물가는 낮고 뒤로 갈수록 높다
    const stand = deck(), low_ = trees.cells.filter(c => c.kind.bush), tall = trees.cells.filter(c => !c.kind.bush), columns = (low ? 90 : 170) * (cfg.barren ? .3 : cfg.desert ? .34 : 1);
    if (!f.bare) {
      const plant = (a, d, s, h, cell, v, warm) => { const [x, y, z] = spot(a, d); stand.add(x, y - .12, z, Math.cos(a), Math.sin(a), CELL * s, CELL * s * h, cell, [v * (1 + warm), v, v * (1 - warm)], rnd() < .5 ? 1 : -1); };
      if (low_.length) for (let i = 0; i < columns * 1.6; i++) {
        const a = (rnd() * 2 - 1) * SPAN * .97;
        if (noise(a * 13 + seed, 14.2) > .3) plant(a, 1 + rnd() * 3, .42 + rnd() * .5, .8 + rnd() * .3, pickOf(low_, rnd), .8 + rnd() * .3, (rnd() - .5) * .2);
      }
      for (const [j, d0] of (low ? [3.2, 8, 14] : [2.8, 5.8, 9.4, 13.4]).entries()) for (let i = 0; i < columns; i++) {
        const a = ((i + rnd()) / columns * 2 - 1) * SPAN * .97, d = d0 + rnd() * 3.4, grove = noise(a * 8 + 3 + seed, d * .05), open = noise(a * 5.3 + 40 + seed, 7.7);
        if (rnd() < (j < 2 ? .16 + step(.5, .75, open) * .75 : step(.62, .85, open) * .5)) continue; // 트인 물가
        const cell = rnd() < .6 ? tall[Math.floor(noise(a * 11 + seed, 21.5) * .999 * tall.length)] : pickOf(tall, rnd); // 같은 나무끼리 모인다
        const s = (.8 + grove * 1.1 + j * .12) * (.74 + rnd() * .5) * (rnd() < .07 ? 1.4 : 1);
        plant(a, d, Math.min(2.7, s * 1.22), .94 + rnd() * .24, cell, (.8 + rnd() * .3) * (1 - j * .03), (rnd() - .5) * .18);
      }
    }
    if (stand.size) { const m = new THREE.Mesh(stand.done(), card(trees)); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); }

    if (!f.bare) {
      const rocks = [], reeds = [], logs = [], ink = paint(lamp), hue = (r, g, b) => new THREE.Color(r, g, b);
      for (let i = 0; i < (low ? 60 : 200); i++) { // 바위는 몇 군데에 몰려 있다
        const a = (Math.floor(rnd() * 17) / 17 * 2 - 1) * SPAN + (rnd() - .5) * .09, d = -1.8 + rnd() * 3, [x, y, z] = spot(a, d), v = .8 + rnd() * .5;
        rocks.push({ x, y: Math.max(y, -.2), z, s: .3 + rnd() * rnd() * 1.9, h: .7 + rnd() * .5, ry: rnd() * 7, c: snow ? hue(v * 1.5, v * 1.6, v * 1.7) : hue(v * dim, v * .98 * dim, v * .92 * dim) });
      }
      if (cfg.reeds) for (let i = 0; i < (low ? 120 : 420); i++) {
        const a = (Math.floor(rnd() * 26) / 26 * 2 - 1) * SPAN + (rnd() - .5) * .11, [x, , z] = spot(a, -2.6 + rnd() * 2.6), v = .7 + rnd() * .4;
        reeds.push({ x, y: -.1, z, s: 1.1 + rnd() * .8, ry: rnd() * 7, c: hue(v, v, v) });
      }
      for (let i = 0; i < 9; i++) { const a = (rnd() * 2 - 1) * .8, [x, , z] = spot(a, .4); logs.push({ x, y: .25, z, s: .8 + rnd() * .7, ry: -PI / 2 - a + (rnd() - .5) * 1.9, c: hue(.85, .85, .85) }); }
      for (const [g, list] of [[boulder(rnd), rocks], [sedge('#5f6f3a', '#a89c5c', rnd), reeds], [deadfall(rnd), logs]]) if (list.length) scene.add(Props.forest(g, ink, list, false, { slices: 20, order: 1 }));
    }

    if (f.vent) { // 산에서 호수로 흘러드는 용암
      const p = [], uv = [], c = [], idx = [], n = 46;
      for (let i = 0; i <= n; i++) {
        const d = 104 - i / n * 105, a = f.vent[0] * PI / 180 + (noise(i * .075, 5.5) - .5) * .07 * step(-8, 40, d) + .012, w = (1.2 + noise(i * .3, 2.2) * 1.1 + step(16, 0, d) * 1.1) / f.shore;
        for (const s of [-1, 0, 1]) { const [x, y, z] = spot(a + s * w, d); p.push(x, Math.max(y, -.1) + (s ? .15 : .75), z); uv.push(s, d); c.push(1, 1, 1); }
        if (i < n) for (const k of [i * 3, i * 3 + 1]) idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
      }
      const m = new THREE.Mesh(shape({ position: p, normal: p, color: c, uv }, idx), paint(lamp, { vein: crag, time: Props.wind, heat }, { defines: { MOLTEN: 1 }, side: THREE.DoubleSide, transparent: true }));
      m.frustumCulled = false; m.renderOrder = 7;
      scene.add(m);
    }

    // 언덕을 덮은 숲: 뒤로 갈수록 높고 옅은 띠
    const row = printRow(renderer, trees, rnd, low), print = card(row);
    const strips = cfg.desert ? [] : cfg.barren ? [[30, .8], [66, 1]] : f.bare ? [[6, 1], [22, 1.05], [40, 1.1], [62, 1.15], [88, 1.2]] : low ? [[17, 1], [42, 1.1], [80, 1.2]] : [[17, .96], [28, 1.02], [42, 1.08], [58, 1.14], [76, 1.2], [96, 1.25]];
    strips.forEach(([d, s], j) => {
      const m = low ? 60 : 110, p = [], uv = [], c = [], nor = [], idx = [], flip = j % 2 ? -1 : 1;
      let run = j * 31.7, last = null;
      for (let i = 0; i <= m; i++) {
        const a = (i / m * 2 - 1) * SPAN, [x, y, z] = spot(a, d + (noise(a * 9 + j * 5, 2.4) - .5) * 7), v = .82 + noise(a * 14 + j * 9, 6.1) * .36, tall = s * (.8 + noise(a * 6 + j * 13, 8.8) * .4) * (1 - step(.45, .85, open_(a)) * .97);
        if (last) run += Math.hypot(x - last[0], z - last[1]) / tall;
        last = [x, z];
        for (const t of [0, 1]) { p.push(x, y - 1.2 + t * TALL * tall, z); uv.push(run * flip / WIDE, .004 + t * .985); c.push(v, v, v); nor.push(flip, 0, 0); }
        if (i < m) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const mesh = new THREE.Mesh(shape({ position: p, normal: nor, color: c, uv }, idx), print);
      mesh.renderOrder = 3 + j * .5;
      mesh.frustumCulled = false;
      scene.add(mesh);
    });
    return row;
  }

  const kindTone = cfg => (cfg.wood ? cfg.wood[0][2] : '#3a4030');
  const pickOf = (list, rnd) => list[Math.floor(rnd() * list.length)];

  // ---- 땅 ----
  // 모래: r 모래의 밝기, g 자갈(없으면 0, 있으면 밝기), b 자갈의 빛깔 또는 자갈 둘레의 그늘, a 모래의 높이
  const prints = {};
  function printTile(renderer, fragmentShader, low) {
    const scene = stage(1, 1), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false }));
    m.frustumCulled = false;
    scene.add(m);
    const t = print(renderer, scene, low ? 512 : 1024, low ? 512 : 1024, new THREE.Color(0, 0, 0), true).texture;
    m.geometry.dispose(); m.material.dispose();
    return t;
  }

  const trail = z => Math.sin(z * .21) * 1.6; // 물가에서 숲으로 난 오솔길


  // ---- 가까운 풀·나무·바위 ----


  const HUE3 = new THREE.Vector3();

  // 부들: 갈색 이삭이 달린 줄기와 길게 휜 잎
  function cattail(rand) {
    const h = heap(), green = tone('#75894a'), dry = tone('#a89d5e'), brown = tone('#5e3d25');
    for (let i = 0; i < 13; i++) {
      const a = rand() * 7, r = rand() * .3, x = Math.cos(a) * r, z = Math.sin(a) * r, t = .9 + rand() * .75, lean = .12 + rand() * .3, w = .016, dx = Math.cos(a), dz = Math.sin(a), n = unit(dx * .5, .8, dz * .5), c = blend(green, dry, rand() * .8);
      const at = (k, s, m) => [[x + dx * lean * k * k - dz * w * s, t * k, z + dz * lean * k * k + dx * w * s], n, c.map(v => v * m)];
      h.tri(at(0, -1, .45), at(0, 1, .45), at(.6, 1, .95)); h.tri(at(0, -1, .45), at(.6, 1, .95), at(.6, -1, .95)); h.tri(at(.6, -.9, .95), at(.6, .9, .95), at(1, 0, 1.3));
    }
    for (let i = 0; i < 4; i++) {
      const a = rand() * 7, r = rand() * .22, x = Math.cos(a) * r, z = Math.sin(a) * r, t = 1.25 + rand() * .5, lx = (rand() - .5) * .16, lz = (rand() - .5) * .16;
      const tube = (y0, y1, r0, r1, c0, c1, S = 6) => { for (let k = 0; k < S; k++) { const v = (q, y, r, c) => { const b = q / S * PI * 2, f = y / t; return [[x + lx * f + Math.cos(b) * r, y, z + lz * f + Math.sin(b) * r], [Math.cos(b), .25, Math.sin(b)], c]; }; h.tri(v(k, y0, r0, c0), v(k + 1, y0, r0, c0), v(k + 1, y1, r1, c1)); h.tri(v(k, y0, r0, c0), v(k + 1, y1, r1, c1), v(k, y1, r1, c1)); } };
      tube(-.1, t, .009, .007, green.map(v => v * .5), green, 3);
      tube(t - .02, t + .03, .012, .03, brown, brown); tube(t + .03, t + .24, .031, .03, brown.map(v => v * .85), brown.map(v => v * 1.2)); tube(t + .24, t + .28, .03, .006, brown.map(v => v * 1.2), brown); tube(t + .28, t + .42, .005, .002, dry, dry, 3);
    }
    return h.done();
  }

  // 물 위의 연잎: 가장자리가 살짝 들리고 잎맥이 보인다
  function pad() {
    const h = heap(), S = 18, up = [0, 1, 0], mid = [[0, .004, 0], up, [.82, .9, .72]];
    const rim = k => { const a = .3 + k / S * (PI * 2 - .6), v = k % 2 ? 1.12 : .9; return [[Math.cos(a) * .5, .012 + (k % 3) * .006, Math.sin(a) * .5], unit(Math.cos(a) * .15, 1, Math.sin(a) * .15), [v, v, v * .9]]; };
    for (let k = 0; k < S; k++) h.tri(mid, rim(k), rim(k + 1));
    return h.done();
  }
  // 연꽃: 꽃잎 세 겹
  function lotus() {
    const h = heap(), pink = tone('#f2b9cc'), pale = tone('#fff3f2'), gold = tone('#f0c24e');
    for (const [n, r, y, w] of [[9, .2, .07, .07], [8, .15, .13, .06], [6, .08, .16, .045]]) for (let k = 0; k < n; k++) {
      const a = (k + n * .3) / n * PI * 2, c = Math.cos(a), s = Math.sin(a), nor = unit(c * .4, .9, s * .4), root = [[c * .02, .03, s * .02], nor, pale], tip = [[c * r, y, s * r], nor, pink];
      for (const q of [-1, 1]) h.tri(root, [[c * r * .55 - s * w * q, y * .45 + .02, s * r * .55 + c * w * q], nor, blend(pale, pink, .3)], tip);
    }
    for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2, b = a + PI / 3; h.tri([[0, .1, 0], [0, 1, 0], gold], [[Math.cos(a) * .035, .08, Math.sin(a) * .035], [0, 1, 0], gold], [[Math.cos(b) * .035, .08, Math.sin(b) * .035], [0, 1, 0], gold]); }
    return h.done();
  }

  // 구부러진 막대 하나. pts = [[x, y, z, 굵기]...]
  function stick(h, pts, low, high, S = 7) {
    const rings = pts.map(([x, y, z, r], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u);
      return Array.from({ length: S }, (_, k) => { const t = k / S * PI * 2, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)), g = noise(x * 9 + k, z * 9 + i) * .3 + .85; return [[x + n.x * r, y + n.y * r, z + n.z * r], n.toArray(), blend(low, high, n.y * .5 + .5).map(c => c * g)]; });
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < S; k++) { const q = (k + 1) % S; h.tri(rings[i][k], rings[i][q], rings[i + 1][k]); h.tri(rings[i][q], rings[i + 1][q], rings[i + 1][k]); }
    for (const [ring, p, s] of [[rings[0], pts[0], -1], [rings[rings.length - 1], pts[pts.length - 1], 1]]) for (let k = 0; k < S; k++) h.tri([[p[0], p[1], p[2]], [s, .1, 0], high], ...[ring[k], ring[(k + 1) % S]].map(v => [v[0], [s, .1, 0], blend(low, high, .8)]));
  }
  // 물에 밀려온 나무: 하얗게 바랬다
  function driftwood() {
    const h = heap(), low = tone('#6f6457'), high = tone('#c2b6a2');
    stick(h, [[-1, .06, .1, .035], [-.7, .11, .05, .07], [-.3, .1, -.03, .085], [.15, .12, .02, .08], [.6, .1, .13, .06], [1, .17, .16, .035], [1.18, .23, .14, .016]], low, high);
    stick(h, [[-.35, .12, 0, .045], [-.48, .27, -.16, .034], [-.52, .4, -.34, .022], [-.6, .46, -.46, .01]], low, high, 6);
    stick(h, [[.3, .12, .05, .04], [.46, .2, -.12, .028], [.7, .22, -.24, .015], [.82, .27, -.3, .006]], low, high, 6);
    return h.done();
  }
  function twig() { const h = heap(); stick(h, [[-.5, .02, 0, .022], [-.1, .03, .05, .02], [.25, .025, 0, .016], [.5, .05, .06, .008]], tone('#4d3a2a'), tone('#8d7356'), 4); stick(h, [[.05, .03, .03, .012], [.2, .06, .17, .006]], tone('#4d3a2a'), tone('#8d7356'), 3); return h.done(); }
  // 바닥에 떨어진 잎: 가운데가 접힌 마름모
  function fallen() { const h = heap(), n = [0, 1, 0], c = [1, 1, 1], d = [.72, .72, .72]; for (const s of [-1, 1]) { h.tri([[0, 0, -.5], n, d], [[.3 * s, .1, .02], n, c], [[0, .015, .5], n, d]); } return h.done(); }
  // 부채꼴 조개
  function shell() {
    const h = heap(), S = 9, root = [[0, .02, -.34], unit(0, .7, -.7), [.8, .7, .66]];
    const at = (k, r, y) => { const a = (k / S - .5) * 2.3, w = k % 2 ? 1.04 : .93, v = k % 2 ? 1.05 : .84; return [[Math.sin(a) * r * w, y, -.34 + Math.cos(a) * r * w], unit(Math.sin(a) * .5, 1, Math.cos(a) * .4), [v, v * .96, v * .93]]; };
    for (let k = 0; k < S; k++) { h.tri(root, at(k, .42, .2), at(k + 1, .42, .2)); h.tri(at(k, .42, .2), at(k + 1, .42, .2), at(k, .78, .03)); h.tri(at(k + 1, .42, .2), at(k + 1, .78, .03), at(k, .78, .03)); }
    return h.done();
  }
  function starfish() {
    const h = heap(), top = [[0, .16, 0], [0, 1, 0], [1.05, 1, .95]];
    const at = k => { const a = k / 10 * PI * 2, r = k % 2 ? .27 : 1; return [[Math.cos(a) * r, k % 2 ? .04 : .02, Math.sin(a) * r], unit(Math.cos(a) * .6, .8, Math.sin(a) * .6), k % 2 ? [.7, .68, .66] : [.95, .9, .85]]; };
    for (let k = 0; k < 10; k++) h.tri(top, at(k), at((k + 1) % 10));
    return h.done();
  }

  function plants({ scene, cfg, low, lite, best, rnd, height, eye, kinds, trees, card, LAND, lamp, canopy, clear }) {
    const P = Props, span = (a, b) => a + rnd() * (b - a), pick = list => pickOf(list, rnd), near = (x, z, p, r) => p && Math.hypot(x - p[0], z - p[1]) < r, seed = (cfg.far.seed || 0) * 3.7, busy = (x, z, more = 0) => clear.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + more); // busy: 소품이 놓인 자리
    const hide = [], tint = (r, g = r, b = r) => new THREE.Color(r, g, b), put = (geo, mat, list, shadow, order = 0) => { if (!list.length) return geo.dispose(); const m = P.scatter(geo, mat, list, shadow); m.renderOrder = order; scene.add(m); return m; };
    // 물가가 있는 자리: 앞쪽은 z, 양옆은 x
    const bankZ = x => { let a = -.5, b = -7; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (height(x, m) > .02) a = m; else b = m; } return b; };
    const bankFar = x => { let a = -46, b = -28; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (height(x, m) > .1) a = m; else b = m; } return a; };
    const bankX = (side, z) => { let a = 10, b = 100; for (let i = 0; i < 13; i++) { const m = (a + b) / 2; if (height(side * m, z) < .02) a = m; else b = m; } return side * b; };

    // 나무: 숲과 빈터가 번갈아 나온다. 먼 것은 사진 판으로 세운다
    const reach = low ? 17 : best ? 46 : 31, taken = new Map(), stand = deck(), tall = trees.cells.filter(c => !c.kind.bush), low_ = trees.cells.filter(c => c.kind.bush);
    const room = (x, z, r) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const p of taken.get(u + ',' + v) || []) if (Math.hypot(p[0] - x, p[1] - z) < (r + p[2]) * .5) return false; const k = i + ',' + j; if (!taken.has(k)) taken.set(k, []); taken.get(k).push([x, z, r]); return true; };
    const board = (x, y, z, s, h, cell, v) => { const l = Math.hypot(x, z), w = (rnd() - .5) * .16; stand.add(x, y - .12, z, -z / l, x / l, CELL * s, CELL * s * h, cell, [v * (1 + w), v, v * (1 - w)], rnd() < .5 ? 1 : -1); };
    const edgeTrees = [], pale = kinds.some(k => k.petal), hueOf = () => { if (!pale) return tint(span(.88, 1.1), span(.92, 1.06), span(.84, 1)); const v = span(.94, 1.06); return tint(v, v * span(.95, 1), v * span(.97, 1.02)); }; // 흰 꽃은 조금만 달라도 딴 색으로 보인다
    let close = 0, away = 0;
    const main = kinds.filter(k => !k.bush), scale = (cfg.tall || 1) * 1.5, picked = cfg.petals ? main.slice(1) : main; // 벚꽃 연못 가까이에는 솔을 심지 않는다
    for (const [i, [x, z, s, ry]] of (cfg.grove || []).entries()) { picked[i % picked.length].list.push({ x, y: height(x, z) - .1, z, s: s * 1.2, h: 1.1, ry, c: tint(1) }); room(x, z, 3); } // 가까이에 골라 심은 나무
    // 물에 발을 담근 나무. 배가 다니는 물 안의 것은 cfg.block 과 맞아야 해서 자리를 정해 두고, 그 너머만 흩어 심는다
    for (const [i, [x, z, s]] of (cfg.wade || []).entries()) { main[i % main.length].list.push({ x, y: -.08, z, s, h: 1.08, ry: i * 1.7, c: tint(1) }); room(x, z, 5.4); }
    for (let i = 0, n = 0; cfg.wade && i < 600 && n < (low ? 5 : 13); i++) {
      const x = (rnd() < .5 ? -1 : 1) * span(9, 44), z = span(-54, -11), s = span(1.5, 2.5);
      if (height(x, z) > -.2 || (z > -36 && Math.abs(x) < 31) || !room(x, z, 5.4)) continue;
      pick(main).list.push({ x, y: -.08, z, s, h: span(.95, 1.2), ry: rnd() * 7, c: tint(span(.86, 1.05)) }); n++;
    }
    for (let i = 0; i < 9000; i++) {
      const x = span(-94, 94), z = span(-70, 76), y = height(x, z), dist = Math.hypot(x, z), near_ = dist < reach;
      if (y < .22 || (cfg.desert && y > 2 + rnd()) || (near_ ? close > cfg.trees * (low ? .24 : .5) : away > cfg.trees * (low ? .8 : 2))) continue;
      if (!(Math.abs(x) > 22 + rnd() * 3 || z > (cfg.beach ? 22 : 19) + rnd() * 4 || (cfg.farBank && z < -40))) continue;
      if (cfg.far.vista && z < -20 && Math.abs(Math.atan2(x, -z) * 180 / PI - cfg.far.vista[0]) < cfg.far.vista[1] * (.75 + noise(x * .2, z * .2) * .5)) continue; // 산이 보이게 트인 쪽
      if (near(x, z, cfg.cabin, 6) || near(x, z, cfg.lighthouse, 9) || (cfg.bridge && Math.abs(x - 40) < 3.4 && z < 0)) continue;
      const grove = noise(x * .052 + seed, z * .052) * .64 + noise(x * .15, z * .15 + 9) * .36;
      if (rnd() > step(.36, .56, grove) * .95 + .05) continue;
      const s = (span(.8, 1.3) + grove * .5 + (rnd() < .08 ? .4 : 0)) * scale;
      if (!room(x, z, 1.9 * s)) continue;
      const want = rnd() < .5 ? noise(x * .08 + 40, z * .08 + seed) * .999 : rnd();
      if (near_) { let v = want, k = kinds[0]; for (const o of kinds) if (!o.bush && (v -= o.share / kinds.total) <= 0) { k = o; break; } k.list.push({ x, y: y - .15, z, s, h: span(.9, 1.25), ry: rnd() * 7, c: hueOf() }); close++; edgeTrees.push([x, z]); }
      else { board(x, y, z, s * 1.12, span(.95, 1.2), tall[Math.floor(want * tall.length)], span(.8, 1.05)); away++; }
    }
    if (low_.length) for (let i = 0; i < cfg.trees * (low ? .4 : 1.1); i++) { const x = span(-90, 90), z = span(-70, 70), y = height(x, z); if (y > .24 && !(cfg.desert && y > 1.6) && Math.hypot(x, z) > reach && noise(x * .052 + seed, z * .052) > .4) board(x, y, z, span(.35, .8), 1, pick(low_), span(.75, 1)); }
    if (stand.size) { const m = new THREE.Mesh(stand.done(), card(trees)); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); }
    // 덤불: 숲 가장자리에
    const bushes = [];
    for (let i = 0; i < 700 && bushes.length < (low ? 50 : 110); i++) {
      const t = pick(edgeTrees.length ? edgeTrees : [[30, 10]]), x = t[0] + span(-3.4, 3.4), z = t[1] + span(-3.4, 3.4), y = height(x, z);
      if (y < .2 || (Math.abs(x) < 15 && z < 18) || near(x, z, cfg.cabin, 4)) continue;
      bushes.push({ x, y: y - .08, z, s: span(.55, 1.35), ry: rnd() * 7, c: tint(span(.85, 1.1), span(.9, 1.06), span(.8, 1)) });
    }
    const shrub = kinds.find(k => k.bush);
    if (shrub) shrub.list = bushes;
    scene.add(Trees.plant(kinds, { shadow: !low, sectors: 8 }));

    // 바위: 물가를 따라 몇 군데에 큰 것과 작은 것이 모여 있다
    const rocks = [], pebbles = [], stone = v => (cfg.snow ? tint(v * .98, v * 1.02, v * 1.1) : tint(...(cfg.hue || [1, .985, .95]).map(c => c * v * dim))), dim = cfg.stone || 1;
    const heapRocks = (x, z, n, big, wide) => { for (let i = 0; i < n; i++) { const r = i ? wide * (.4 + rnd()) : 0, a = rnd() * 7, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * .7, s = big * (i ? .18 + rnd() * .5 : 1); if (Controls.gap({ x: px, z: pz }) < s * .9 + .2 || busy(px, pz, s * .5)) continue; rocks.push({ x: px, y: Math.max(height(px, pz), -.5) + s * .06, z: pz, s, h: span(.8, 1.1), ry: rnd() * 7, rx: span(-.15, .15), c: stone(span(.82, 1.08)) }); } };
    for (let i = 0; i < 15; i++) { const s = rnd() < .5 ? -1 : 1, x = s * span(13, 30); heapRocks(x, bankZ(x) + span(-1, .5), 5, span(.45, .95), 1.5); }
    if (!cfg.beach) for (let i = 0; i < 26; i++) { const s = i % 2 ? -1 : 1, z = -5 - i / 26 * 66 + span(-2, 2); heapRocks(bankX(s, z) - s * span(-.5, 1), z, 5, span(.6, 1.5), 2.4); }
    if (cfg.farBank) for (let i = 0; i < 40; i++) { const x = span(-48, 48); heapRocks(x, bankFar(x) + span(.2, 1), 5, span(.35, 1.25), 1.7); }
    for (const [x, d, n, big] of [[-7.6, .15, 6, .34], [-2.7, .5, 4, .17], [2.5, .3, 5, .26], [8.6, .2, 5, .42], [-12, .1, 5, .5]]) heapRocks(x, bankZ(x) + d, n, big, .7);
    scene.add(Rocks.scatter(rocks, { shadow: !low, low }));
    // 자갈: 물에 젖는 선을 따라 줄지어 깔린다
    for (let i = 0; i < (low ? 170 : 620); i++) {
      const x = span(-21, 21), z = bankZ(x) + (rnd() - .35) * (rnd() < .6 ? .7 : 2.2);
      if (noise(x * .8 + 9, z * .9) < .42 && rnd() < .8) continue;
      pebbles.push({ x, y: height(x, z) + .002, z, s: .014 + rnd() * rnd() * .055, h: span(.6, .9), ry: rnd() * 7, c: stone(span(.75, 1.25)) });
    }
    put(boulder(rnd, low ? 0 : 1), P.lit(), pebbles, false);

    // 물가의 풀: 부들과 연잎
    const tails = [], pads = [], blooms = [];
    if (cfg.reeds) {
      const clump = (x, z, n) => { for (let k = 0; k < n; k++) { const px = x + span(-1.3, 1.3), pz = z + span(-.8, .8), y = height(px, pz); if (y > .16 || y < -.75 || Controls.gap({ x: px, z: pz }) < 1.4) continue; tails.push({ x: px, y: Math.min(y, 0) - .05, z: pz, s: span(.8, 1.2), ry: rnd() * 7, c: tint(span(.85, 1.15), span(.9, 1.1), span(.8, 1)) }); } };
      for (let i = 0; i < cfg.reeds / (low ? 26 : 11); i++) { const x = (rnd() < .5 ? -1 : 1) * span(12.5, 30); clump(x, bankZ(x) - span(.1, 1.3), 6); }
      for (let i = 0; i < cfg.reeds / (low ? 26 : 9); i++) { const s = rnd() < .5 ? -1 : 1, z = span(-7, -44); clump(bankX(s, z) - s * span(.2, 2.4), z, 7); }
      if (cfg.farBank) for (let i = 0; i < 26; i++) { const x = span(-46, 46); clump(x, bankFar(x) + span(.3, 1.6), 5); }
      put(cattail(rnd), P.sway(.07, .3, true), tails, false);
    }
    for (let i = 0; i < cfg.lilies * (low ? .5 : 1); i += 8) {
      const x = i % 16 ? span(-24, -9) : span(12, 25), z = span(-16, -7);
      for (let k = 0; k < 8; k++) { const px = x + span(-2.2, 2.2), pz = z + span(-1.6, 1.6); if (height(px, pz) < 0) pads.push({ x: px, y: .04 + rnd() * .012, z: pz, s: span(.4, 1), ry: rnd() * 7, c: tint(span(.26, .4), span(.46, .56), span(.24, .3)) }); }
      if (rnd() < .75) { const p = pads[pads.length - 1]; if (p) blooms.push({ x: p.x + .1, y: .05, z: p.z + .2, s: span(.9, 1.3), ry: rnd() * 7, c: rnd() < .6 ? tint(1) : tint(1, .95, .82) }); }
    }
    put(pad(), P.lit(), pads, false); put(lotus(), P.lit({ side: THREE.DoubleSide }), blooms, false);

    // 풀: 풀밭 전체에 짧은 풀, 군데군데 키 큰 포기, 무리 지어 핀 들꽃
    const grass = [], clumps = [], flowers = [], sand = sandOf(cfg, LAND), turf = cfg.turf || {}, ink = Floor.shade(turf.ink || '#60683a'), gold = Floor.shade(turf.gold || '#8a7f45');
    const dye = (x, z, v) => { const g = step(.42, .72, noise(x * .11 + 5, z * .11 + 2)) * .55 + rnd() * .16; return tint(...ink.map((c, i) => mix(c, gold[i], g) * v)); };
    const total = (low ? 2600 : lite ? 6500 : best ? 15000 : 9000) * (turf.thick === undefined ? 1 : turf.thick);
    for (let i = 0; i < total; i++) {
      const u = span(-1, 1), x = u * (9 + 22 * Math.abs(u)), z = -2.9 + Math.pow(rnd(), 1.25) * 29, y = height(x, z), bare = sand(x, z, y);
      if (y < .2 || bare > .5 || busy(x, z)) continue;
      const thick = noise(x * .62 + 11, z * .62), lush = noise(x * .19, z * .19 + 31);
      if (rnd() > .35 + thick * 1.1 - (cfg.beach ? .5 : 0) || (cfg.snow && thick < .55)) continue;
      grass.push({ x, y: y - .02, z, s: (.3 + thick * .22 + lush * .16 + rnd() * .1) * (1 - bare * .6) * (turf.size || 1), h: span(.75, 1.1), ry: rnd() * 7, c: dye(x, z, span(.9, 1.14)) });
    }
    for (let i = 0; i < (low ? 100 : 380) * (turf.thick === 0 ? 0 : turf.tufts || 1); i++) {
      const shore_ = i % 3 === 0, over = cfg.farBank && i % 4 === 1, x = shore_ ? span(-26, 26) : over ? span(-46, 46) : span(-27, 27), z = shore_ ? bankZ(x) + span(1, 2.4) : over ? bankFar(x) - rnd() * 2.6 : span(-1, 24), y = height(x, z);
      if (y < .16 || Math.abs(x - trail(z)) < 1.3 || busy(x, z, .4) || (cfg.beach && z < 6) || Controls.gap({ x, z }) < .8 || ((cfg.snow || cfg.barren) && rnd() < .6)) continue;
      const n = 1 + Math.floor(rnd() * 3), start = Math.abs(x) < 12 && z < 2.5 ? .6 : 1; // 시작하는 자리의 풀은 물을 가리지 않게 낮게
      for (let k = 0; k < n; k++) clumps.push({ x: x + span(-.5, .5), y: y - .03, z: z + span(-.4, .4), s: span(.6, 1.05) * start * (turf.size || 1), h: span(.85, 1.15), ry: rnd() * 7, c: dye(x, z, span(.86, 1.1)) });
    }
    if (turf.bloom !== 0 && !cfg.snow && !cfg.barren) for (let i = 0; i < (low ? 12 : 30) * (turf.bloom || 1); i++) {
      const cx = i < 6 ? span(-12, 4) : span(-24, 24), cz = i < 6 ? span(-1.3, 2.6) : span(-1, 24);
      for (let k = 0, n = 3 + rnd() * 6; k < n; k++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 1.4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = height(x, z); if (y > .2 && sand(x, z, y) < .42 && !(cfg.beach && z < 14)) flowers.push({ x, y: y - .02, z, s: span(.42, .66), ry: rnd() * 7, c: tint(span(.95, 1.15)) }); }
    }
    const fields = [[grass, turf.short || [0, 0, 1, 0], false, 5, 34], [clumps, turf.tall || [3, 4, 5, 1], true, 11, 60], [flowers, turf.flowers || [6, 7, 6, 7], true, 11, 40]].filter(f => f[0].length).map(([list, cells, tall_, size, far]) => Floor.meadow(Floor.blade(eye, cells, tall_), list, size, far));
    for (const f of fields) scene.add(f);
    hide.push(...fields);

    // 땅에 떨어진 것들
    const wood = [], bits = [], leaves = [];
    if (cfg.logs) put(driftwood(), P.lit(), cfg.logs.map(([x, d, s, ry]) => { const z = bankZ(x) + d; return { x, y: height(x, z) - .02, z, s, ry, c: tint(cfg.barren ? .3 : 1) }; }), !low);
    if (cfg.twigs) {
      for (let i = 0; i < (low ? 24 : 70) * cfg.twigs; i++) { const x = span(-20, 20), z = span(-2.6, 14), y = height(x, z); if (y > .1) bits.push({ x, y: y + .004, z, s: span(.1, .36), ry: rnd() * 7, c: tint(span(.8, 1.2) * (cfg.barren ? .45 : 1)) }); }
      put(twig(), P.lit(), bits, false);
    }
    if (cfg.litter) {
      for (let i = 0; i < (low ? 220 : 760); i++) { const x = span(-20, 20), z = span(-2.7, 18), y = height(x, z); if (y > .12 && noise(x * .5, z * .5 + 60) > .4) leaves.push({ x, y: y + .012, z, s: span(.05, .1), ry: rnd() * 7, rx: span(-.3, .3), rz: span(-.3, .3), c: pick(cfg.litter) }); }
      put(fallen(), P.lit({ side: THREE.DoubleSide }), leaves, false);
    }
    if (cfg.beach) {
      const shells = [], stars = [];
      for (let i = 0; i < (low ? 40 : 110); i++) { const x = span(-20, 20), z = bankZ(x) + rnd() * rnd() * 5 + .1; shells.push({ x, y: height(x, z) + .004, z, s: span(.03, .075), ry: rnd() * 7, rx: span(-.2, .2), c: pick(['#f6e7d8', '#eec5b0', '#f3d9b4', '#d8b7a6', '#fbf4ea']) }); }
      for (let i = 0; i < 9; i++) { const x = i ? span(-18, 18) : -1.5, z = bankZ(x) + span(.5, 2.4); stars.push({ x, y: height(x, z) + .003, z, s: span(.07, .12), ry: rnd() * 7, c: pick(['#d9683f', '#e08a4c', '#c9553f']) }); }
      put(shell(), P.lit({ side: THREE.DoubleSide }), shells, false); put(starfish(), P.lit(), stars, false);
    }
    if (cfg.coral) corals({ low, rnd, height, put, tint });
    if (cfg.stacks) islets({ scene, cfg, rnd, low, lamp, trees, card, canopy });
    return { hide, thin: at => { for (const f of fields) f.userData.thin(at); } };
  }

  // 얕은 바닥의 산호밭: 가지·부채·뇌·탁자 모양이 무리 지어 자란다
  function corals({ low, rnd, height, put, tint }) {
    const P = Props, rand = P.dice(53), PALE = '#f0e4d0', DARK = '#b9a68e', mold = (l, y1) => P.shade(P.merge(l, true), -.05, y1, .5, 1.18);
    // 가지 산호: 끝이 갈라지며 하얗게 자란다
    const branch = () => { const l = []; for (let i = 0; i < 10; i++) { const a = i * 2.4, k = .1 + Math.sqrt(i / 10) * .42, x = Math.cos(a) * k, z = Math.sin(a) * k, y = .62 - k * .5 + rand() * .16; l.push(P.limb([x * .2, 0, z * .2], [x, y, z], .055, .04, DARK, 5)[0]); for (let q = 0; q < 3; q++) { const b = a + q * 2.1; l.push(P.limb([x, y - .02, z], [x + Math.cos(b) * .13, y + .15 + rand() * .1, z + Math.sin(b) * .13], .037, .012, PALE, 4)[0]); } } return mold(l, .8); };
    const brain = () => mold([P.part(P.clump(.42, 2, 2), PALE, 0, .14, 0, 0, 0, 0, 1.1, .85, 1), P.part(P.clump(.26, 5, 1), PALE, .44, .06, .16), P.part(P.clump(.2, 8, 1), PALE, -.34, .05, .3)], .5);
    // 탁자 산호: 가장자리가 들쭉날쭉한 접시가 층층이
    const table = () => { const plate = (r, x, y, z, s) => { const g = new THREE.CylinderGeometry(r, r * .35, .1, 22, 2), a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const b = Math.atan2(a[i], a[i + 2]), q = Math.hypot(a[i], a[i + 2]) / r, w = 1 + q * (.14 * Math.sin(b * 3 + s) + .1 * Math.sin(b * 7 + s * 2)); a[i] *= w; a[i + 2] *= w; a[i + 1] += q * q * .07; } g.computeVertexNormals(); return P.part(g, PALE, x, y, z); }; return mold([P.part(P.cyl(.07, .15, .5, 7), DARK, 0, .16), plate(.46, 0, .3, 0, 1), plate(.32, .2, .46, .1, 3), plate(.2, -.12, .58, -.08, 5)], .62); };
    const fan = () => { const l = []; for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2, y = .85 - Math.abs(a) * .22; l.push(P.limb([0, 0, 0], [Math.sin(a) * y * .55, Math.cos(a) * y * .55, .02], .04, .03, DARK, 5)[0], P.limb([Math.sin(a) * y * .5, Math.cos(a) * y * .5, .02], [Math.sin(a * 1.08) * y, Math.cos(a * 1.08) * y, 0], .032, .012, PALE, 5)[0]); } for (const r of [.35, .5, .63, .74]) l.push(P.part(new THREE.TorusGeometry(r, .012, 3, 8, 2.1), PALE, 0, 0, 0, 0, 0, PI / 2 - 1.05)); return mold(l, .8); };
    const INK = [['#f0705a', '#f29a45', '#e8789c', '#eec85a'], ['#d8b04a', '#6fae7c', '#d87a5e'], ['#c08a52', '#78a88a', '#cc7a5c'], ['#c84f8a', '#e2543f', '#9a66c4']];
    const lots = [[], [], [], []], beds = [[-3.2, -6.6], [1.2, -7.4], [-7.4, -7], [3.1, -9.6], [8.6, -7.4], [-11.5, -8.4], [-5, -11], [12.4, -9.4], [.6, -13.4], [8.2, -12.6], [-15.5, -7.6], [17, -8], [-10, -13], [-1.6, -17], [5, -16.5]];
    for (const [bx, bz] of beds) for (let i = 0; i < (low ? 10 : 24); i++) {
      const a = rnd() * 7, r = Math.pow(rnd(), .7) * 2.2, x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r * .8, y = height(x, z), q = rnd();
      if (y > -.7 || Controls.gap({ x, z }) < .05) continue;
      const kind = q < .42 ? 0 : q < .72 ? 1 : q < .82 ? 2 : 3, ink = INK[kind];
      lots[kind].push({ x, y: y - .05, z, s: Math.min(-y * .95, .5 + rnd() * .8 * (1.2 - r / 2.6)), ry: rnd() * 7, c: tint(1).set(ink[Math.floor(noise(bx * .7 + i * .13, bz) * ink.length * .999)]).multiplyScalar(1.05 + rnd() * .35) });
    }
    [branch(), brain(), table(), fan()].forEach((g, i) => put(g, P.lit(), lots[i], false));
  }

  // 바다에 솟은 절벽 바위와 야자수가 선 작은 모래섬
  function islets({ scene, cfg, rnd, low, lamp, trees, card, canopy }) {
    const P = Props, stand = deck(), tall = trees.cells.filter(c => !c.kind.bush), shrubs = trees.cells.filter(c => c.kind.bush), bush = shrubs.length ? shrubs : tall, ink = paint(lamp), S = low ? 28 : 56, R = low ? 14 : 30;
    const cliff = paint(lamp, { skins: { value: Stuff.get('skins') }, vein: Sky.grain, canopy: { value: canopy.texture }, rock: color(cfg.crag || '#c2b597'), woodLine: { value: cfg.crag ? -999 : 14 } }, { defines: { ROCKY: 1 } });
    const plant = (x, y, z, s, list) => { const l = Math.hypot(x, z), v = .8 + rnd() * .35; stand.add(x, y - .1, z, -z / l, x / l, CELL * s, CELL * s * (.9 + rnd() * .25), list[Math.floor(rnd() * list.length)], [v, v, v], rnd() < .5 ? 1 : -1); };
    const mold = (at, tone_, skin) => { // 둘레 S 칸, 높이 R 칸의 겉면
      const p = [], c = [], idx = [];
      for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { const q = at(i % S / S * PI * 2, j / R); p.push(...q); c.push(...tone_(q, j / R, i % S)); if (i < S && j < R) { const k = j * (S + 1) + i; idx.push(k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2); } }
      const g = shape({ position: p, color: c }, idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, skin); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
    };
    const sand = tone(cfg.sand), turf = tone(cfg.grass[1]);
    for (const [deg, far, high, wide, seed] of cfg.stacks) {
      const t = deg * PI / 180, X = Math.sin(t) * far, Z = -Math.cos(t) * far;
      const at = (a, k) => {
        const u = Math.cos(a), v = Math.sin(a), up_ = Math.min(1, k * 1.2), crown = Math.max(0, (k - .833) / .167), foot = Math.exp(-Math.pow((up_ - .06) * 15, 2)); // 물에 닿는 곳은 파도에 파였다
        const side = .52 + ridge(u * 1.5 + seed, v * 1.5 + up_ * .35, 4) * .5 + noise(u * 1.2 + seed * 3, v * 1.2 + up_ * 1.6) * .5, peak = .62 + noise(u * .9 + seed * 5, v * .9 + seed) * .7;
        const r = wide * side * (1.08 - up_ * .3 - foot * .2) * Math.sqrt(Math.max(0, 1 - crown * crown));
        if (cfg.crag) { const thin = r * Math.pow(1 - k, .62) * (.7 + ridge(u * 2.2 + seed, v * 2.2 + k * 2.6, 4) * .75) * 1.25; return [X + u * thin + k * wide * .55 * Math.sin(seed * 2), high * k * (.8 + peak * .4) * (.75 + noise(u * 2 + seed, v * 2) * .5 * (1 - k) + k * .25) - .8, Z + v * thin]; } // 파도에 깎인 뾰족한 바위
        return [X + u * r + up_ * wide * .2 * Math.sin(seed * 2), high * (up_ * mix(peak, .95, crown) + crown * .06) - .8, Z + v * r];
      };
      mold(at, (q, k, i) => { const streak = noise(i * .8 + seed, q[1] * .06), v = 1.08 - clamp(streak * .9 - .3, 0, .5) - step(1.6, .2, q[1]) * .3; return [v, v * .985, v * .95]; }, cliff);
      for (let i = 0; !cfg.crag && i < (low ? 8 : 18); i++) { const a = rnd() * 7, k = .8 + rnd() * .18, [x, y, z] = at(a, k); plant(x, y, z, .75 + rnd() * .8, rnd() < .45 ? tall : bush); }
    }
    for (const [deg, far, long] of cfg.cays || []) {
      const t = deg * PI / 180, X = Math.sin(t) * far, Z = -Math.cos(t) * far, top = (x, z) => 1.5 * (1 - x * x - z * z) - .25;
      mold((a, k) => { const r = (1 - k) * (.86 + noise(Math.cos(a) * 1.5 + far, Math.sin(a) * 1.5) * .3); return [X + Math.cos(a) * r * long, top(Math.cos(a) * (1 - k), Math.sin(a) * (1 - k)), Z + Math.sin(a) * r * long * .5]; }, q => blend(sand, turf, step(.7, 1, q[1])).map(v => v * .95), ink);
      for (let i = 0; i < 9; i++) { const a = rnd() * 7, r = rnd() * .5, x = Math.cos(a) * r, z = Math.sin(a) * r; plant(X + x * long, top(x, z), Z + z * long * .5, 1.1 + rnd() * .7, i < 6 ? tall : bush); }
    }
    if (!stand.size) return;
    const m = new THREE.Mesh(stand.done(), card(trees)); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
  }

  // 모래가 드러난 정도 0~1. 땅의 무늬와 풀 심는 자리가 같은 것을 쓴다
  const sandOf = (cfg, LAND) => (x, z, y) => {
    const tongue = (noise(x * .42 + 30, 1.5) - .5) * 1.9 + (noise(x * 1.7, 8.5) - .5) * .6; // 풀밭이 물가로 혀처럼 나온다
    let s = y < LAND + .3 ? Math.max(1 - clamp((z + tongue + 2.05) / 1.1, 0, 1), y < LAND - .05 ? 1 : 0) : 0;
    if (cfg.beach && y < 2.4) s = Math.max(s, 1 - clamp((z - 12) / 4, 0, 1));
    if (cfg.barren) s = Math.max(s, step(.34, .5, noise(x * .13 + 3, z * .13 + 50) * .7 + noise(x * .5, z * .5) * .3));
    if (cfg.desert) s = Math.max(s, step(.36, .56, noise(x * .17 + 3, z * .17 + 50) * .75 + noise(x * .6, z * .6) * .25 + clamp((z - 3) * .035, 0, .3) + clamp((y - 1.1) * .5, 0, .5)));
    if (z < 24 && z > -3) s = Math.max(s, .82 * (1 - clamp((Math.abs(x - trail(z)) - .28 - noise(z * .7, 4) * .3) / .95, 0, 1)));
    return s;
  };


  // ---- 수정 동굴 ----
  const ROCK = {
    vertexShader: 'varying vec3 vN, vAt, vGlow; varying vec2 vUv; void main() { vN = normal; vAt = position; vGlow = color; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D crag; uniform vec3 hole, day, dusk; uniform float wide; varying vec3 vN, vAt, vGlow; varying vec2 vUv;
      void main() {
        vec4 a = texture2D(crag, vUv), b = texture2D(crag, vUv.yx * 2.7 + 0.3);
        float gap = distance(vAt, hole) - wide * (0.84 + a.b * 0.34);
        if (gap < 0.0) discard; // 뚫린 천장
        vec3 N = normalize(vN), T = normalize(cross(vec3(0.0, 1.0, 0.001), N)), B = cross(N, T);
        vec3 n = normalize(N - T * ((a.r - 0.5) * 2.6 + (b.r - 0.5) * 1.5) - B * ((a.g - 0.5) * 2.6 + (b.g - 0.5) * 1.5));
        vec3 to = hole - vAt; float d = length(to), far = distance(cameraPosition, vAt);
        vec3 c = vec3(0.43, 0.42, 0.47) * (0.62 + (a.b + b.b * 0.5) * 0.75);
        c *= dusk * (0.62 + 0.38 * n.y) + vGlow * (0.55 + 0.6 * max(0.0, dot(n, normalize(vec3(-vAt.x, 6.0, 4.0 - vAt.z))))) + day * (max(dot(n, to / d), 0.0) * 0.85 + 0.06) / (1.0 + d * d / 700.0);
        c += day * smoothstep(3.2, 0.0, gap) * 0.22 * (0.5 + a.b);
        gl_FragColor = vec4(mix(c, vec3(0.05, 0.09, 0.19), smoothstep(30.0, 130.0, far) * 0.45), 1.0);
      }`
  };
  function cavern({ scene, low, rnd, height, crag }) {
    const P = Props, span = (a, b) => a + rnd() * (b - a), mid = new THREE.Vector3(0, -2, -18), size = new THREE.Vector3(56, 27, 62), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const shell = (a, e) => { // a 는 0 이 물 건너편, e 는 높이
      const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = -Math.cos(a) * Math.cos(e), k = 1 + (ridge(x * 2.1 + 4, z * 2.1 + y * 1.7, 4) - .42) * .34 + (noise(x * 3.1 + 9, z * 3.1 + y * 4) - .5) * .2;
      return v3(mid.x + x * size.x * k, mid.y + y * size.y * k, mid.z + z * size.z * k);
    };
    const hole = shell(-.2, 1.04), wide = 11.5, INK = ['#8fc3dc', '#a9b9e6', '#8a68cc', '#b48ad0', '#86cfc4'].map(c => new THREE.Color(c)), gems = [], deep = [], lights = [], up = v3(0, 1, 0);
    const grow = (p, s, ink, dir, list = gems) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir || up).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * 7))); list.push({ x: p.x, y: p.y, z: p.z, s, h: span(.9, 1.2), rx: e.x, ry: e.y, rz: e.z, c: ink.clone().lerp(INK[Math.floor(rnd() * 5)], .25) }); };
    const spots = [];
    for (const [x, z, s, k] of [[-15.5, -20, 4.4, 0], [19, -25, 5.6, 2], [-25, -37, 7, 3], [5, -50, 7.5, 1], [31, -13, 4.6, 0], [-31, -12, 5, 2], [-10.5, 1.5, 1.1, 4], [11, .2, 1.3, 2], [-14, 6, 1.6, 0], [15, 6, 1.8, 3]]) {
      const p = v3(x, Math.max(-.7, height(x, z)) - .05, z);
      grow(p, s, INK[k]); lights.push([v3(x, p.y + s * .6, z), INK[k], s]); spots.push(p);
      for (let i = 0; i < 4; i++) { const a = rnd() * 7, r = s * span(.4, .8); grow(v3(x + Math.cos(a) * r, p.y - .05, z + Math.sin(a) * r), s * span(.22, .45), INK[k]); }
    }
    for (let i = 0; i < (low ? 14 : 26); i++) { // 벽에서 안쪽으로 자란 것
      const a = (rnd() * 2 - 1) * 1.9, e = span(.08, .75), p = shell(a, e), s = span(1.6, 4.6), k = Math.floor(rnd() * 5);
      if (p.distanceTo(hole) < 17) continue;
      const dir = mid.clone().setY(6).sub(p).normalize().add(v3(0, .5, 0)).normalize();
      grow(p, s, INK[k], dir); grow(p.clone().add(v3(span(-2, 2), span(-1, 1), span(-1, 1))), s * .5, INK[k], dir); lights.push([p.addScaledVector(dir, s), INK[k], s]);
    }
    for (let i = 0; i < (low ? 40 : 110); i++) { const j = i % 11, x = Math.sin(j * 2.4 + 1) * 15 + span(-1.4, 1.4), z = -7.5 - j * 1.25 + span(-1, 1), y = height(x, z); if (y < -.7 && Math.abs(x - 5.5) > .4) grow(v3(x, y, z), span(.35, 1), INK[j % 5], null, deep); }
    // 바위마다 둘레 수정의 빛이 배어 있다
    const lit = p => { const c = [0, 0, 0]; for (const [q, ink, s] of lights) { const w = s * 3.1 / (7 + p.distanceToSquared(q)); c[0] += ink.r * w; c[1] += ink.g * w; c[2] += ink.b * w; } return c.map(v => Math.min(1.5, v)); };
    const pos = [], col = [], uv = [], idx = [], nor = [], A = low ? 72 : 144, E = low ? 26 : 50;
    for (let i = 0; i <= A; i++) for (let j = 0; j <= E; j++) { const a = (i / A * 2 - 1) * PI, p = shell(i === A ? -PI : a, -.12 + j / E * (PI / 2 + .12)); pos.push(p.x, p.y, p.z); col.push(...lit(p)); uv.push(i / A * 7, j / E * 2.4); if (i < A && j < E) { const k = i * (E + 1) + j; idx.push(k, k + E + 1, k + 1, k + 1, k + E + 1, k + E + 2); } }
    const wall = shape({ position: pos, color: col, uv }, idx);
    wall.computeVertexNormals();
    const n = wall.attributes.normal;
    for (let i = 0; i < n.count; i++) if (n.getX(i) * (mid.x - pos[i * 3]) + n.getY(i) * (mid.y - pos[i * 3 + 1]) + n.getZ(i) * (mid.z - pos[i * 3 + 2]) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    // 종유석과 석순
    const spike = (p, len, r, down) => {
      const S = 9, R = 7, base = pos2.length / 3;
      for (let j = 0; j <= R; j++) for (let k = 0; k <= S; k++) {
        const t = j / R, a = k / S * PI * 2, q = r * (Math.pow(1 - t, 1.25) + .03) * (1 + .22 * Math.sin(t * 17 + r * 9) * (1 - t) + .16 * Math.sin((k % S) * 2.1 + r * 5)), x = p.x + Math.cos(a) * q, z = p.z + Math.sin(a) * q, y = p.y + (down ? -t : t) * len;
        pos2.push(x, y, z); nor.push(Math.cos(a), down ? -.25 : .25, Math.sin(a)); col2.push(...lit(v3(x, y, z).multiplyScalar(1))); uv2.push(k / S * 1.2 + r, t * len / 11);
        if (j < R && k < S) { const m = base + j * (S + 1) + k; idx2.push(m, m + 1, m + S + 1, m + 1, m + S + 2, m + S + 1); }
      }
    }, pos2 = [], col2 = [], uv2 = [], idx2 = [];
    for (let i = 0; i < (low ? 44 : 96); i++) { const a = (rnd() * 2 - 1) * (i % 3 ? 1.1 : 2.6), p = shell(a, span(.42, 1.35)), len = span(2.5, 6) + (rnd() < .25 ? 5 : 0); if (p.distanceTo(hole) > 17.5) spike(p.add(v3(0, 1, 0)), len, len * span(.11, .19), true); }
    for (let i = 0; i < 26; i++) { const a = (rnd() * 2 - 1) * 1.5, p = shell(a, .02).lerp(mid, span(.1, .42)), len = span(1.6, 6); if (Math.abs(p.x) > 14 || p.z < -44) spike(v3(p.x, -1.2, p.z), len + 1, len * span(.2, .3)); }
    const uniforms = { crag, hole: { value: hole }, wide: { value: wide }, day: color(), dusk: { value: new THREE.Color('#222b4c') } }, skin = new THREE.ShaderMaterial(Object.assign({ uniforms, vertexColors: true, side: THREE.DoubleSide }, ROCK));
    for (const g of [wall, shape({ position: pos2, normal: nor, color: col2, uv: uv2 }, idx2)]) { const m = new THREE.Mesh(g, skin); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); }
    // 수정
    const glass = P.gem(), sets = [gems, deep].map((list, i) => { const m = P.scatter(P.crystal(9 + i * 8), glass, list, false); m.receiveShadow = false; scene.add(m); return m; });
    // 뚫린 천장에서 물까지 내려오는 빛기둥
    const foot = v3(-4.5, .06, -33), axis = hole.clone().sub(foot), tall = axis.length(), light = { value: new THREE.Color() };
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(wide * .62, wide * .46, tall * 1.4, 40, 1, true).translate(0, tall * .4, 0), new THREE.ShaderMaterial({
      uniforms: { light, time: P.wind }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY, vA, vUp; varying vec3 vN, vTo; void main() { vY = uv.y; vUp = (modelMatrix * vec4(position, 1.0)).y; vA = uv.x; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vTo = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 light; uniform float time; varying float vY, vA, vUp; varying vec3 vN, vTo;
        void main() {
          float soft = pow(abs(dot(normalize(vN), normalize(vTo))), 2.2), a = vA * 6.2831853;
          float ray = 0.62 + 0.2 * sin(a * 7.0 + time * 0.13) + 0.18 * sin(a * 17.0 - time * 0.21);
          gl_FragColor = vec4(light * soft * ray * mix(0.95, 0.8, vY) * smoothstep(0.0, 2.5, vUp), 1.0);
        }` }));
    beam.position.copy(foot); beam.quaternion.setFromUnitVectors(up, axis.normalize()); beam.renderOrder = 11; beam.frustumCulled = false;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(wide * .6, 40).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { light }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 light; varying vec2 vAt; void main() { gl_FragColor = vec4(light * pow(max(0.0, 1.0 - length(vAt)), 1.8) * 0.4, 1.0); }' }));
    pool.position.copy(foot); pool.renderOrder = 3;
    scene.add(beam, pool);
    return { hide: [sets[1], pool], halos: lights.map(([p, ink, s]) => ({ p, ink, s })), foot, update(open) { uniforms.day.value.copy(open).multiplyScalar(1.5); light.value.copy(open).multiplyScalar(1.5); } };
  }

  // ---- 장소의 얼굴: 사막의 흙성, 물에 잠긴 신전, 난파선, 구름 위의 섬 ----
  // 모두 paint 의 WORN(재료 사진을 입힌 낡은 겉면)으로 그린다. 세계 좌표로 한 덩어리로 합쳐 그리는 횟수를 아낀다
  const SKINS = Clad.SKIN;
  function wonders(all) {
    const { scene, cfg, low, rnd, height, lamp, trees, card } = all, P = Props, V3 = THREE.Vector3, span = (a, b) => a + rnd() * (b - a);
    const near = [], far = [], lights = [], glass = [], moving = [], own = new THREE.Matrix4();
    const skin = paint(lamp, { skins: { value: Stuff.get('skins') }, vein: Sky.grain }, { defines: { WORN: 1 }, side: THREE.DoubleSide });
    const flat = g => { const o = g.toNonIndexed(); g.dispose(); o.computeVertexNormals(); return o; };
    // n×m 칸의 겉면. ink(u, v) 가 null 이면 그 칸은 뚫린다. coat 는 입힐 재료
    const cloth = (n, m, at, ink, coat) => {
      const p = [], c = [], idx = [], live = [];
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { p.push(...at(i / n, j / m)); const k = ink(i / n, j / m); live.push(!!k); c.push(...(k || [0, 0, 0])); }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; if (live[k] && live[k + 1] && live[k + m + 1] && live[k + m + 2]) idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); }
      const geo = shape({ position: p, color: c }, idx);
      geo.computeVertexNormals();
      return { geo, color: null, m: new THREE.Matrix4(), skin: coat };
    };
    // 덩굴: 벽에 붙은 자리 [x, y, z, 벽이 보는 쪽 x, z, 퍼진 정도]마다 잎을 몇 장씩 단다. 잎은 가운데가 접힌 네모꼴
    const ivy = (spots, size = .17) => {
      const pos = [], nor = [], col = [], S = new V3(), T = new V3(), O = new V3(), at = new V3(), GREEN = ['#4c6b2f', '#5d7d38', '#3c5a2a', '#74893f'].map(c => tone(c));
      for (const [x, y, z, nx, nz, r] of spots) for (let i = 0, n = low ? 4 : 8; i < n; i++) {
        const s = size * span(.65, 1.3), a = (rnd() - .5) * 2.2, tilt = span(.25, .9), c = GREEN[Math.floor(rnd() * 4)], v = span(.75, 1.2), q = (rnd() - .5) * 2 * r;
        O.set(nx, 0, nz); S.set(-nz, 0, nx); at.set(x, y + (rnd() - .5) * 2 * r, z).addScaledVector(S, q).addScaledVector(O, .03 + rnd() * .1 + (r > .2 ? 0 : 0));
        T.set(0, -Math.cos(a), 0).addScaledVector(S, Math.sin(a)).addScaledVector(O, tilt * .7).normalize(); // 잎끝이 처지는 쪽
        const side_ = new V3().crossVectors(T, O).normalize(), base = at.clone(), tip = at.clone().addScaledVector(T, s * 1.25), mid_ = at.clone().addScaledVector(T, s * .45).addScaledVector(O, s * .1);
        for (const e of [-1, 1]) {
          const edge = mid_.clone().addScaledVector(side_, e * s * .48).addScaledVector(O, -s * .16), N = new V3().copy(O).addScaledVector(side_, e * .45).addScaledVector(T, -.2).normalize(); N.y += .35; N.normalize();
          for (const p of e < 0 ? [base, edge, tip] : [base, tip, edge]) { pos.push(p.x, p.y, p.z); nor.push(N.x, N.y, N.z); const k = v * (p === base ? .7 : p === tip ? 1.15 : 1); col.push(c[0] * k, c[1] * k, c[2] * k); }
        }
      }
      return { geo: shape({ position: pos, normal: nor, color: col }), color: null, m: new THREE.Matrix4(), skin: SKINS.plain };
    };
    const move = (list, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => { const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, s, s)); for (const p of list) p.m = m.clone().multiply(p.m); return list; };
    const add = (list, bucket = far) => bucket.push(...list);
    const kit = { P, scene, cfg, low, rnd, height, span, flat, cloth, ivy, move, add, near, far, lights, glass, moving, lamp, trees, card, own };
    const coats = ({ oasis, temple, wreck, heaven })[cfg.wonder](kit) || {}; // 색마다 정해 둔 재료
    for (const p of near.concat(far)) if (p.skin === undefined) p.skin = coats[p.color] !== undefined ? coats[p.color] : coats.rest;
    for (const p of far) p.wide = p.wide || 1.7; // 먼 것은 무늬를 크게 펴야 뭉개지지 않는다
    for (const [list, shadow] of [[near, !low], [far, false]]) if (list.length) { const m = new THREE.Mesh(P.merge(list, true, true), skin); m.frustumCulled = false; m.renderOrder = 6; m.castShadow = shadow; scene.add(m); }
    for (const g of glass) { g.mesh = new THREE.Mesh(P.merge(g.list, true), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); g.mesh.frustumCulled = false; scene.add(g.mesh); }
    return {
      lights, tint: { oasis: 0xff9a3c, temple: 0x58d8c8, wreck: 0x7ff0a8, heaven: 0xffd890 }[cfg.wonder],
      update(env, time) { for (const g of glass) g.mesh.material.color.set(env.night ? g.night : g.day).multiplyScalar(env.night ? 1 : .35 + env.sunInt * .6); for (const f of moving) f(env, time); }
    };
  }

  // 흙벽 성과 야자 섬의 무너진 문, 물가의 천막, 멀리 지나는 낙타들
  function oasis({ P, rnd, span, flat, cloth, move, add, near, far, lights, glass, height }) {
    const MUD = ['#c08a55', '#b67f4c', '#cb9660'], DARK = '#4a3020', mud = () => MUD[Math.floor(rnd() * 3)], slits = [];
    const tower = (x, z, w, h, ry = 0) => {
      const list = [P.part(flat(P.cyl(w * .56, w * .72, h, 4)), mud(), 0, h / 2 - .6, 0, 0, PI / 4), P.part(flat(P.cyl(w * .63, w * .6, .7, 4)), '#a87446', 0, h - .5, 0, 0, PI / 4)];
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 1], [1, 0], [0, -1], [-1, 0]]) list.push(P.part(flat(P.cone(.28 * w * .32, w * .3, 4)), '#d3a06a', a * w * .39, h + w * .1, b * w * .39, 0, PI / 4));
      const hole = [];
      for (let y = h * .42; y < h * .9; y += h * .2) for (const o of [-.16, .16]) hole.push(P.part(P.box(.16 * w * .5, h * .07, .1), DARK, o * w, y, w * (.5 - (y / h) * .08)));
      for (let y = h * .3; y < h * .92; y += h * .22) for (const o of [-.3, 0, .3]) list.push(P.part(P.cyl(.07, .07, .7, 5), '#6b4a30', o * w, y + h * .07, w * .52, PI / 2));
      add(move(list, x, 0, z, ry)); slits.push(...move(hole, x, 0, z, ry));
    };
    const wall = (x, z, long, h, ry) => { const list = [P.part(P.box(long, h, 1.5), mud(), 0, h / 2 - .6)]; for (let i = -long / 2 + .5; i < long / 2; i += 1.3) list.push(P.part(flat(P.cone(.42, .9, 4)), '#d3a06a', i, h - .25, .3, 0, PI / 4)); add(move(list, x, 0, z, ry)); };
    // 건너편 물가의 흙성
    const [X, Z, base] = [27, -107, 1.2], from = far.length, w0 = slits.length;
    for (const [x, z, w, h] of [[-13, 2, 6, 13], [13, 1, 6, 12], [-4.6, 4, 5, 11], [4.6, 4, 5, 11], [0, -8, 8, 21], [-9, -9, 6, 16], [9, -10, 7, 17.5], [21, -4, 4.6, 9]]) tower(x, z, w, h);
    wall(-8.8, 2.6, 5, 7, 0); wall(8.8, 2.4, 5, 7, 0); wall(0, 4.4, 5, 8, 0); wall(17, -1.6, 6, 5.4, -.4);
    add([P.part(P.cyl(1.5, 1.5, .5, 18), '#59381f', 0, 3.2, 5.2, PI / 2), P.part(P.box(3, 3.6, .5), '#59381f', 0, 1.2, 5.2), P.part(flat(P.cyl(6, 9, 2.4, 9)), '#c99a62', -11, .1, 5), P.part(flat(P.cyl(9, 12, 1.8, 9)), '#cf9f66', 12, 0, 3)]);
    move(far.slice(from), X, base, Z, -.24); move(slits.slice(w0), X, base, Z, -.24);
    for (const [x, y, z] of [[24, 9, -101], [30, 9, -101], [27, 16, -110], [18, 11, -104], [36, 11, -101]]) lights.push([x, y, z]);
    // 물 가운데 섬의 무너진 문과 담
    const gate = [], bricks = (x, y, z, w, h, d, tilt = 0) => { for (let j = 0, r = .42; j * r < h; j++) for (let i = 0; i < Math.max(1, Math.round(w / .8)); i++) gate.push(P.part(P.box(.8, r * .97, d), mud(), x + (i - (w / .8 - 1) / 2) * .8 + (j % 2 ? .12 : -.12), y + j * r + r / 2, z + (rnd() - .5) * .05, 0, (rnd() - .5) * .05, tilt)); };
    bricks(-1.9, -.4, 0, 1.6, 4.6, 1.2); bricks(1.9, -.4, 0, 1.6, 4.6, 1.2); bricks(-4.2, -.4, .1, 3, 1.7, .9); bricks(4.5, -.4, .2, 3.2, 1.1, .9);
    for (let i = 0; i < 13; i++) { const a = PI * (1 - i / 12); gate.push(P.part(P.box(.6, .86, 1.12), mud(), Math.cos(a) * 1.78, 4.05 + Math.sin(a) * 1.78, 0, 0, 0, a - PI / 2)); }
    bricks(-2.75, 4.2, 0, .8, 1.7, 1); bricks(-2.2, 5.5, 0, .8, .8, .95); bricks(2.75, 4.2, 0, .8, .5, 1);
    for (let i = 0; i < 7; i++) gate.push(P.part(P.box(.8, .42, .7), mud(), span(1.2, 5), -.05, span(.8, 2), rnd(), rnd() * 3, rnd()));
    const [ix, iz] = [-14.5, -24.5]; add(move(gate, ix - .5, .75, iz + .2, .32), near); lights.push([ix - .5, 2.3, iz + 1.4]);
    // 천막: 처진 줄무늬 천
    const tent = (x, z, ry, s, a, b) => {
      const y = height(x, z) - .03, ridge = u => 2.55 - .22 * Math.sin(u * PI), list = [];
      for (const side of [-1, 1]) list.push(cloth(16, 8, (u, v) => [(u - .5) * 4.4, ridge(u) - v * (1.75 + .25 * Math.cos(u * 4 * PI)) + .22 * Math.sin(v * PI) * -1, side * v * (1.9 + (side > 0 ? .5 : 0))], (u, v) => tone(Math.floor(u * 15.99) % 4 < 2 ? a : b, 1 - v * .18), SKINS.cloth));
      for (const px of [-2.15, 2.15]) list.push(P.part(P.cyl(.05, .06, 2.7, 7), '#7a5636', px, 1.25, 0), P.part(P.cyl(.035, .04, 1.2, 6), '#7a5636', px, .5, 2.3), P.part(P.cyl(.012, .012, 2.6, 4), '#d8c8a0', px * 1.32, 1.2, 0, 0, 0, px > 0 ? .62 : -.62));
      list.push(P.part(P.box(3.4, .05, 1.9), '#8d2f2a', 0, .05, .2), P.part(P.box(3.0, .055, 1.5), '#c9a04a', 0, .052, .2), P.part(P.box(2.7, .06, 1.2), '#7a2622', 0, .054, .2), P.part(P.ball(.3, 12, 8), '#b6543a', -1.1, .2, -.4, 0, 0, 0, 1.3, .5, .9), P.part(P.ball(.3, 12, 8), '#3f6f7a', .2, .2, -.5, 0, 0, 0, 1.3, .5, .9));
      for (const [px, pz, r] of [[2.8, .7, .3], [3.3, .3, .22], [2.75, 1.4, .2]]) list.push(P.part(P.ball(r, 14, 10), '#a85c36', px, r * .95, pz, 0, 0, 0, 1, 1.12, 1), P.part(P.cyl(r * .5, r * .36, r * .5, 12), '#94502e', px, r * 2.05, pz));
      add(move(list, x, y, z, ry, 0, 0, s), near); lights.push([x, y + 1.7 * s, z]);
    };
    tent(-13.6, 1.6, .5, 1.05, '#b8402f', '#efe2c4'); tent(14.6, 3.4, -.55, .95, '#2f6f7c', '#efe2c4');
    // 낙타 다섯
    const camel = () => { const c = '#a87a4c', d = '#8f6440', l = [P.part(P.ball(.72, 14, 10), c, 0, 1.9, 0, 0, 0, 0, 1.35, .86, .72), P.part(P.ball(.42, 12, 8), d, -.05, 2.5, 0, 0, 0, 0, 1, 1.05, .75), P.part(P.ball(.2, 10, 8), c, 1.75, 2.95, 0, 0, 0, -.25, 1.7, .9, .85), P.part(P.box(1, .5, 1.15), '#a63a2e', -.05, 2.25, 0)]; for (const [x, z] of [[-.6, -.26], [-.62, .26], [.6, -.26], [.58, .26]]) l.push(...P.limb([x, 1.6, z], [x + .06, .85, z], .15, .09, c, 7), ...P.limb([x + .06, .85, z], [x, 0, z], .085, .08, d, 7)); l.push(...P.limb([.8, 1.95, 0], [1.25, 1.75, 0], .26, .18, c), ...P.limb([1.25, 1.75, 0], [1.6, 2.9, 0], .18, .13, c)); return l; };
    for (let i = 0; i < 5; i++) { const t = (-13 - i * 2.1) * PI / 180, r = 108 + Math.sin(i * 2) * .8; add(move(camel(), Math.sin(t) * r, .9, -Math.cos(t) * r, .2, 0, 0, i === 2 ? .8 : 1.05)); }
    glass.push({ list: slits, night: '#ffb45a', day: '#3a2618' });
    const { log, cloth: rug, plain } = SKINS;
    return { rest: SKINS.sandstone, '#6b4a30': log, '#7a5636': log, '#59381f': SKINS.board, '#8d2f2a': rug, '#c9a04a': rug, '#7a2622': rug, '#b6543a': rug, '#3f6f7a': rug, '#a63a2e': rug, '#d8c8a0': plain, '#a85c36': plain, '#94502e': plain, '#a87a4c': plain, '#8f6440': plain };
  }

  // 대리석 기둥 길과 신전. 부러지고 기울고 덩굴이 감겼다
  function temple({ P, low, rnd, span, cloth, ivy, move, add, near, lights, glass, height }) {
    const STONE = ['#d9d3c2', '#cfc9b6', '#e2dccd', '#c6c2b2'], stone = () => STONE[Math.floor(rnd() * 4)];
    // 세로 홈이 팬 돌 한 토막
    const drum = (r0, r1, h, bust) => { const n = low ? 20 : 40, g = new THREE.CylinderGeometry(r1, r0, h, n, bust ? 3 : 1, true), a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const t = Math.atan2(a[i], a[i + 2]), k = 1 - .075 * (low ? .5 - .5 * Math.cos(t * 10) : Math.abs(Math.sin(t * 10))); a[i] *= k; a[i + 2] *= k; if (bust && a[i + 1] > h * .3) a[i + 1] -= (noise(t * 1.4 + 9 + r0, h) * .9 + .3 * Math.sin(t * 2)) * h * .6; } g.computeVertexNormals(); return g; };
    const pillar = (h, r, broken) => {
      const list = [P.part(P.box(r * 2.9, .5, r * 2.9), stone(), 0, .1), P.part(new THREE.TorusGeometry(r * 1.12, r * .2, 8, 22), stone(), 0, .5, 0, PI / 2)], n = Math.max(1, Math.round(h / (r * 2.7))), step_ = h / n;
      for (let i = 0; i < n; i++) { const k0 = 1 - .16 * i / n, k1 = 1 - .16 * (i + 1) / n, last = broken && i === n - 1; list.push(P.part(drum(r * k0, r * k1 * 1.015, step_, last), stone(), (rnd() - .5) * .05, .5 + (i + .5) * step_, (rnd() - .5) * .05, 0, rnd() * .1)); if (last) list.push(P.part(P.clump(r * .84, i + 3, 2), stone(), 0, .5 + h - step_ * .62, 0, 0, 0, 0, 1, .34, 1)); }
      if (!broken) list.push(P.part(P.cyl(r * 1.36, r * .88, r * .62, 22), stone(), 0, h + .5 + r * .3), P.part(P.box(r * 2.9, r * .42, r * 2.9), stone(), 0, h + .5 + r * .8));
      return list;
    };
    // 기둥을 감고 오르는 덩굴과 지붕에서 늘어진 덩굴
    const vines = (r, h, turns, n) => [ivy(Array.from({ length: n * 2 }, (_, i) => { const k = i / (n * 2), a = k * turns * PI * 2 + (rnd() - .5) * .5 + (i % 2) * .5; return [Math.cos(a) * r * .97, .3 + k * h, Math.sin(a) * r * .97, Math.cos(a), Math.sin(a), .34 * (1 - k * .5) * Math.min(1.4, r)]; }), .2)];
    const hang = (x, y, z, long) => { const spots = []; for (let q = 0; q < 5; q++) { const l = long * span(.4, 1), dx = (q - 2) * .26; for (let t = 0; t < l; t += .16) spots.push([x + dx + Math.sin(t * 1.7 + q) * .07, y - t, z + .08, 0, 1, .13 * (1 - t / l * .5)]); } return [ivy(spots, .16)]; };
    // 신전으로 이어지는 기둥 길
    for (const [x, z, h, r, broken, tilt] of [[-13, -13.5, 6.4, .78, 0, .02], [15, -14, 4, .78, 1, -.05], [-13.4, -21.5, 3, .82, 1, .06], [15.6, -22.5, 7.2, .82, 0, -.03], [-14, -31, 8, .88, 0, .02], [16.4, -32.5, 5.2, .88, 1, .1], [-15.4, -43, 5.6, .95, 1, -.04], [17.4, -44, 8.6, .95, 0, .02], [-17, -57, 9, 1, 0, 0], [19, -58, 9, 1, 0, .015]]) {
      const l = pillar(h, r, broken); if (h > 5) l.push(...vines(r, h * .8, 2.2, low ? 14 : 30)); if (!broken) l.push(...hang(r, h + .7, r * .9, 2.6), ...hang(-r * 1.1, h + .6, r * .6, 1.6)); add(move(l, x, -1.1, z, rnd(), 0, tilt), near);
    }
    // 반쯤 무너진 아치문
    const arch = [...pillar(7, 1.05, 0), ...move(pillar(7, 1.05, 0), 9, 0, 0)], voussoir = 13;
    for (let i = 0; i < voussoir; i++) { if (i > 8 && i < 11) continue; const a = PI * (1 - (i + .5) / voussoir), dip = i >= 11 ? .1 : 0; arch.push(P.part(P.box(1.12, 1.35, 1.9), stone(), 4.5 + Math.cos(a) * 4.5, 8.6 + Math.sin(a) * 4.5 - dip, 0, 0, 0, a - PI / 2)); }
    arch.push(P.part(P.box(1.1, 1.3, 1.8), stone(), 6.8, .3, 1.6, .4, .7, .5), P.part(P.box(1.1, 1.3, 1.8), stone(), 5.2, .1, 2.6, .2, 1.7, 1.2), ...hang(2.6, 11.8, 1, 4), ...hang(4.2, 12.6, 1, 3), ...vines(1.05, 6.6, 2.4, low ? 16 : 34));
    add(move(arch, -9.5, -1.4, -47, .1));
    // 두건 쓴 석상: 두 손으로 물그릇을 받쳐 들었다
    const statue = (x, z, ry, s, sink) => {
      const robe = new THREE.CylinderGeometry(.62, 1.12, 4.4, low ? 28 : 56, 10, true), a = robe.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) { const t = Math.atan2(a[i], a[i + 2]), low_ = clamp(.5 - a[i + 1] / 4.4, 0, 1), fold = 1 + (.03 + low_ * .09) * Math.sin(t * 9 + a[i + 1] * .35) + low_ * .04 * Math.sin(t * 17 + 2); a[i] *= fold * 1.08; a[i + 2] *= fold * .86; }
      robe.computeVertexNormals();
      const c = '#cbc7b6', hood = new THREE.SphereGeometry(.6, 22, 16, 0, PI * 2, 0, PI * .74);
      const list = [P.part(P.box(3, 1.4, 2.8), '#bdb8a6', 0, -.7), P.part(P.box(2.6, .3, 2.4), stone(), 0, .1), P.part(robe, c, 0, 2.45), P.part(P.ball(.74, 20, 12), c, 0, 4.62, -.04, 0, 0, 0, 1.02, .66, .8), P.part(P.cyl(.4, .78, 1.3, 24), c, 0, 5.1, -.1, -.05), P.part(hood, c, 0, 5.72, -.06, .12, 0, 0, .82, 1.12, .96), P.part(P.ball(.36, 18, 14), '#bab5a3', 0, 5.6, .24, .2, 0, 0, .92, 1.25, .78), P.part(P.cone(.05, .2, 6), '#bab5a3', 0, 5.58, .53, -.3), P.part(P.box(.34, .035, .06), '#9a9584', 0, 5.7, .5)];
      for (const e of [-1, 1]) list.push(...P.limb([e * .58, 4.6, .05], [e * .66, 3.72, .42], .25, .25, c), ...P.limb([e * .66, 3.72, .42], [e * .26, 3.76, 1.04], .26, .13, c), P.part(P.ball(.17, 10, 8), c, e * .28, 3.76, 1.12));
      list.push(P.part(P.cyl(.58, .24, .36, 20), stone(), 0, 3.98, 1.15), ...vines(1.1, 2.6, 1.4, low ? 8 : 18));
      add(move(list, x, sink, z, ry, 0, .02 * Math.sign(x), s), near);
      const at = new THREE.Vector3(0, 4.35, 1.15).applyEuler(new THREE.Euler(0, ry, 0)).multiplyScalar(s); lights.push([x + at.x, at.y + sink, z + at.z]);
      glass.push({ list: move([P.part(P.cyl(.5, .5, .04, 18), '#ffffff', 0, 4.16, 1.15)], x, sink, z, ry, 0, .02 * Math.sign(x), s), night: '#8ff5e4', day: '#4f9a94' });
    };
    statue(-20, -27, .5, 1.25, -.6); statue(22.5, -28.5, -.5, 1.25, -.6);
    // 신전 본채: 계단 위에 여덟 기둥, 한쪽 지붕이 내려앉았다
    const hall = [];
    for (let i = 0; i < 5; i++) hall.push(P.part(P.box(38 - i * 2, 1, 27 - i * 2), i % 2 ? '#cfc9b6' : '#d9d3c2', 0, -.3 + i * .9, 0));
    for (let i = 0; i < 8; i++) hall.push(...move(pillar(i === 6 ? 6.4 : 11, 1.05, i === 6), -13.3 + i * 3.8, 4, 9.5));
    for (let i = 0; i < 4; i++) for (const s of [-13.3, 13.3]) if (!(s > 0 && i === 1)) hall.push(...move(pillar(11, 1, 0), s, 4, 5 - i * 4.4));
    hall.push(P.part(P.box(20, 11.6, 13), '#8f8b7e', 0, 9.6, -3), P.part(P.box(4.2, 8, .4), '#23302f', 0, 8, 3.7), P.part(P.box(5.2, .7, .6), stone(), 0, 12.3, 3.8));
    hall.push(P.part(P.box(21.6, 1.5, 3), stone(), -4, 16.5, 9.5), P.part(P.box(3, 1.5, 19), stone(), -13.3, 16.5, 0), P.part(P.box(6, 1.4, 2.8), '#c6c2b2', 9.6, 15.7, 9.5, 0, .05, -.13)); // 오른쪽 끝은 기울어 걸려 있다
    for (let i = 0; i < 11; i++) hall.push(P.part(P.box(1, .9, .3), '#bab5a4', -13.8 + i * 1.94, 16.5, 11.05));
    hall.push(P.part(P.box(22.6, .55, 3.7), '#e2dccd', -4, 17.5, 9.5));
    const gable = new THREE.BufferGeometry(), G = [[-15, 17.8], [-.2, 22.6], [5.2, 20.5], [6.8, 17.8]], gp = [], front = 10.6, back_ = -8;
    for (const [a, b, c] of [[0, 1, 3], [1, 2, 3]]) for (const z of [front, back_]) gp.push(...G[a], z, ...G[b], z, ...G[c], z);
    for (let i = 0; i < 2; i++) { const a = G[i], b = G[i + 1]; gp.push(...a, front + .6, ...b, front + .6, ...b, back_, ...a, front + .6, ...b, back_, ...a, back_); }
    gable.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gable.computeVertexNormals();
    { const n = gable.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (n[i + 1] < -.05 || (Math.abs(n[i + 1]) < .05 && n[i + 2] < 0 && gp[i + 2] > 0)) { n[i] *= -1; n[i + 1] *= -1; n[i + 2] *= -1; } }
    hall.push({ geo: gable, color: '#d2ccba', m: new THREE.Matrix4() });
    for (const x of [-12, -7.5, -2, 3.2]) hall.push(...hang(x, 17, 11.2, span(2, 5)));
    for (let i = 0; i < 14; i++) hall.push(P.part(P.box(span(.8, 2.2), span(.7, 1.3), span(.8, 1.8)), stone(), span(6, 19), span(-.2, 1), span(11, 15), rnd() * 2, rnd() * 3, rnd()));
    add(move(hall, 2, -.4, -88, 0));
    glass.push({ list: [P.part(P.box(3.4, 7.2, .1), '#ffffff', 2, 7.4, -83.95)], night: '#3fae9f', day: '#20302f' }); lights.push([2, 8, -83], [-6, 4, -76], [10, 4, -76]);
    // 뭍의 조각들과 물로 내려가는 계단
    const y = (x, z) => height(x, z);
    add(move(pillar(1.9, .55, 1), -11.2, y(-11.2, -.4) - .15, -.4, .4, 0, .05), near); add(move(pillar(3.6, .55, 1), 12.4, y(12.4, .4) - .15, .4), near);
    const lying = [0, 1, 2].map(i => P.part(drum(.52, .5, 1.5, false), stone(), i * 1.62, .45, (i - 1) * .12, 0, 0, PI / 2)); for (let i = 0; i < 3; i++) for (const e of [-1, 1]) lying.push(P.part(P.cyl(.5, .5, .02, 20), '#b3ae9d', i * 1.62 + e * .75, .45, (i - 1) * .12, 0, 0, PI / 2)); add(move(lying, -15.8, y(-14, 2.4), 2.4, .35), near);
    for (let i = 0; i < 5; i++) add([P.part(P.box(4.6, .26, .62), stone(), -9.4, .16 - i * .17, -2.2 - i * .56)], near);
    const { sandstone, block } = SKINS;
    return { rest: SKINS.marble, '#8f8b7e': sandstone, '#d2ccba': sandstone, '#bdb8a6': block, '#23302f': SKINS.plain };
  }

  // 두 동강 난 큰 범선과 갈비뼈만 남은 배
  function wreck({ P, low, rnd, span, cloth, move, add, near, far, lights, glass, height }) {
    const WOOD = ['#5a4632', '#4d3b2a', '#665039', '#433426'], wood = k => WOOD[Math.abs(k) % 4], L = 34;
    const beam = u => 4.6 * Math.pow(Math.sin(clamp(.16 + u * .84, 0, 1) * PI), .55) * (u < .12 ? .92 : 1), sheer = u => 2.6 * Math.pow(Math.abs(u - .45) * 1.75, 2.2), deep = u => 5.4 * (1 - Math.pow(Math.max(0, u - .7) / .3, 2) * .62);
    const hull = (u, v, thick = 0) => { const t = v * PI / 2, b = Math.max(.12, beam(u) - thick), s = Math.sin(t); return [(u - .5) * L + Math.max(0, u - .75) * (1 - Math.abs(v)) * -6, sheer(u) - (deep(u) - thick) * Math.pow(Math.max(0, Math.cos(t)), .62), Math.sign(s) * Math.pow(Math.abs(s), .85) * b]; };
    const half = (u0, u1, tear) => { // tear 쪽 끝은 널빤지가 저마다 다른 길이로 뜯겨 있다
      const n = low ? 26 : 54, m = 28, list = [];
      list.push(cloth(n, m, (a, b) => hull(mix(u0, u1, a), b * 2 - 1), (a, b) => { const u = mix(u0, u1, a), row = Math.floor(b * m * .999), rag = noise(row * 3.7, 2) * .16, edge = tear > 0 ? u1 - rag : u0 + rag; if ((tear > 0 ? u > edge : u < edge) || (noise(u * 26 + 7, row * .55 + 3) > .74 && b > .08 && b < .92)) return null; const band = Math.abs(b - .5) > .39 ? 1.3 : 1; return tone(wood(row * 7), (.95 + noise(u * 60, row) * .55) * band); }, SKINS.board));
      for (let u = u0 + .015; u < u1 - .01; u += .036) for (let k = -9; k < 9; k++) { const a = hull(u, k / 9.4, .16), b = hull(u, (k + 1) / 9.4, .16); list.push(P.limb(a, b, .13, .13, '#3a2d20', 5)[0]); }
      list.push(cloth(Math.round(n * .8), 9, (a, b) => { const u = mix(u0, u1, a), w = beam(u) * .95; return [(u - .5) * L, sheer(u) - .9, (b * 2 - 1) * w]; }, (a, b) => { const u = mix(u0, u1, a), row = Math.floor(b * 9); return (tear > 0 ? u > u1 - .05 - noise(row, 7) * .1 : u < u0 + .05 + noise(row, 7) * .1) || noise(u * 40, row * 1.3) > .8 ? null : tone('#6a563e', .9 + noise(row * 3, u * 9) * .5); }, SKINS.board));
      for (const s of [-1, 1]) { const rag = noise((s < 0 ? 0 : m - 1) * 3.7, 2) * .16; for (let u = u0 + .02; u < u1 - .03; u += .012) if ((tear > 0 ? u < u1 - rag : u > u0 + rag) && noise(u * 80, s + 4) > .22) { const p = hull(u, s); list.push(P.part(P.box(.1, .75, .1), '#4d3b2a', p[0], p[1] + .35, p[2])); } }
      return list;
    };
    const mast = (x, y, h, r, yards, lean = 0) => {
      const list = [P.part(P.cyl(r * .55, r, h, 10), '#5e4a34', x, y + h / 2, 0)];
      for (const [k, wide, sail] of yards) { const Y = y + h * k; list.push(P.part(P.cyl(.09, .09, wide, 7), '#4a3a28', x + .3, Y, 0, PI / 2 + lean, 0, 0)); if (sail) list.push(cloth(low ? 14 : 26, low ? 12 : 22, (a, b) => { const w = (a - .5) * wide * (.94 + b * .08); return [x + .35 + Math.sin(b * 2.7) * 1.15 * (1 - Math.pow(a * 2 - 1, 2) * .5), Y - b * sail - Math.sin(a * PI) * .3 * b, w + (Y - y) * 0 + Math.tan(lean) * 0]; }, (a, b) => (noise(a * 7 + x, b * 6 + k * 9) > .69 || b > .72 + noise(a * 11 + k * 5, 3) * .42 || (Math.abs(a - .62) < .02 + b * .05 && b > .3) ? null : tone('#b9ae97', .62 + noise(a * 15, b * 13) * .5 - Math.abs(a - .5) * .2)), SKINS.cloth)); }
      return list;
    };
    const rope = (a, b) => P.limb(a, b, .055, .055, '#2f2820', 4)[0];
    // 고물 쪽: 뒤가 들려 창이 보인다
    const stern = half(0, .56, 1), panes = [];
    stern.push(P.part(P.box(8.4, 2.6, 7.6), '#57432f', -12.7, 4.2), P.part(P.box(6.2, 2.3, 7), '#4f3c2a', -13.9, 6.5), P.part(P.box(9, .3, 8.2), '#6f5a41', -12.6, 5.6), P.part(P.box(6.8, .3, 7.6), '#6f5a41', -13.8, 7.75), P.part(P.box(.4, .34, 8.4), '#a07c3e', -17, 5.5), P.part(P.box(.4, .34, 7.8), '#a07c3e', -17.05, 7.7));
    for (const [y, n, h] of [[4.3, 5, 1.2], [6.6, 4, 1]]) for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 1.35; panes.push(P.part(P.box(.1, h, .78), '#ffffff', -17.06, y, z)); stern.push(P.part(P.box(.16, h + .2, .12), '#a07c3e', -17.1, y, z + .46), P.part(P.box(.16, .1, .9), '#a07c3e', -17.12, y, z)); }
    for (const [x, y] of [[-14.5, 4.3], [-11, 4.3], [-14.5, 6.6]]) for (const s of [-1, 1]) panes.push(P.part(P.box(.8, .8, .1), '#ffffff', x, y, s * (y > 5 ? 3.52 : 3.82)));
    stern.push(...mast(-9.6, 3, 12, .32, [[.62, 7, 3.4], [.9, 4.6, 0]]), ...mast(-1.8, 1.4, 15, .44, [[.46, 11, 5.4], [.78, 8, 3.6]]), rope([-1.8, 15.6, 0], [-16.4, 7.8, 3]), rope([-1.8, 15.6, 0], [-16.4, 7.8, -3]), ...[-3.6, -2.4, -1.2].flatMap(o => [-1, 1].map(s => rope([-1.8, 13, 0], [o - 1.8, 2.2, s * 4.3]))), rope([-9.6, 14, 0], [-16.8, 8, 0]));
    const S = [-15, -1.7, -48, .62, -.2, -.17];
    add(move(stern, ...S)); glass.push({ list: move(panes, ...S), night: '#8ff0ac', day: '#2a3a34' });
    for (const p of [[-17.6, 4.6, 0], [-17.4, 6.8, 0]]) { const q = new THREE.Vector3(...p).applyEuler(new THREE.Euler(S[4], S[3], S[5], 'YXZ')); lights.push([q.x + S[0], q.y + S[1], q.z + S[2]]); }
    // 이물 쪽: 조금 떨어져 옆으로 누웠다
    const bow = half(.6, 1, -1); bow.push(...mast(8.4, 1.6, 10.5, .38, [[.5, 9, 4.4], [.86, 6, 0]]), ...P.limb([15, 2.6, 0], [23.5, 6.6, 0], .3, .12, '#5e4a34', 8), rope([8.4, 12, 0], [23, 6.4, 0]), rope([8.4, 12, 0], [15.6, 3.4, 0]), rope([8.4, 10, 0], [7.4, 2.4, 4]), rope([8.4, 10, 0], [7.4, 2.4, -4]));
    add(move(bow, -6, .1, -55, .42, .34, .24));
    // 갈비뼈만 남은 배
    const bones = [...P.limb([-8, -.6, 0], [8, -.2, 0], .32, .28, '#4a3a2a', 7), ...P.limb([8, -.2, 0], [10.4, 3.8, 0], .3, .16, '#4a3a2a', 7)];
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -7 + i * 1.75, w = 3 * Math.sin((i + 1.4) / 11 * PI) + .2, h = (2.2 + noise(i * 3.1, s + 5) * 2.4) * (noise(i * 1.7, s * 4 + 9) > .28 ? 1 : .5); let p = [x, -.5, 0]; for (let k = 1; k <= 5; k++) { const t = k / 5, q = [x + (rnd() - .5) * .08, -.5 + h * Math.pow(t, 1.5), s * w * Math.pow(t, .55)]; bones.push(...P.limb(p, q, .19 - k * .016, .175 - k * .016, wood(i), 6).slice(0, 2)); p = q; } }
    add(move(bones, 19, .1, -22.5, -.5, .16, .03), near);
    // 바닷가에 밀려온 것들
    const y = (x, z) => height(x, z), anchor = [P.part(P.cyl(.09, .11, 2.6, 8), '#3d3a38', 0, 1.3), P.part(P.cyl(.09, .09, 1.7, 8), '#5a4632', 0, 2.3, 0, 0, 0, PI / 2), P.part(new THREE.TorusGeometry(.22, .05, 8, 16), '#3d3a38', 0, 2.8), P.part(new THREE.TorusGeometry(1, .1, 8, 18, PI), '#3d3a38', 0, .95, 0, 0, 0, PI)];
    for (const s of [-1, 1]) anchor.push(P.part(P.cone(.26, .55, 4), '#3d3a38', s * .98, 1.12, 0, 0, 0, s * .2));
    add(move(anchor, -10.6, y(-10.6, -.9) - .4, -.9, .5, -.2, .34), near);
    add(move([...P.limb([0, .25, 0], [8.2, .6, 0], .24, .15, '#5e4a34', 9), P.part(P.cyl(.08, .08, 3.6, 7), '#4a3a28', 6, .6, 0, PI / 2), cloth(18, 12, (a, b) => [5.4 - b * 2.6, .16 + .24 * Math.abs(Math.sin(a * 9 + b * 4)) * (1 - b * .4), (a - .5) * 3.4], (a, b) => (noise(a * 8, b * 7) > .72 ? null : tone('#b9ae97', .7 + noise(a * 12, b * 9) * .4)), SKINS.cloth)], 11, y(12, .8) - .05, .8, .25), near);
    const { board, plain, rust } = SKINS;
    return { rest: SKINS.log, '#57432f': board, '#4f3c2a': board, '#6f5a41': board, '#4d3b2a': board, '#a07c3e': plain, '#2f2820': plain, '#3d3a38': rust };
  }

  // 구름 바다와 떠 있는 섬들, 떨어지는 물, 무지개
  const PUFFS = () => Props.shared('puffs', 1024, 256, g => {
    for (let c = 0; c < 4; c++) {
      const rand = Props.dice(91 + c * 37), blob = (x, y, r, v, a) => { const h = g.createRadialGradient(x - r * .2, y - r * .34, r * .05, x, y, r); h.addColorStop(0, `rgba(${v},${v},${v},${a})`); h.addColorStop(.62, `rgba(${v - 20},${v - 20},${v - 20},${a * .94})`); h.addColorStop(.86, `rgba(${v - 34},${v - 34},${v - 34},${a * .4})`); h.addColorStop(1, `rgba(${v - 40},${v - 40},${v - 40},0)`); g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      g.save(); g.beginPath(); g.rect(c * 256, 0, 256, 256); g.clip();
      const heads = Array.from({ length: 3 + c % 2 }, (_, i) => [56 + i * (144 / (2 + c % 2)) + rand() * 18, 74 + rand() * 66 + Math.abs(i - 1.2) * 24, 40 + rand() * 22]);
      for (let i = 0; i < 260; i++) { const [hx, hy, hr] = heads[Math.floor(rand() * heads.length)], a = rand() * 7, k = Math.sqrt(rand()), depth = i / 260, x = hx + Math.cos(a) * k * hr * (1.25 - depth * .3), y = Math.min(214, hy + Math.sin(a) * k * hr + depth * 26), r = (26 - depth * 13) * (.6 + rand() * .7); blob(c * 256 + clamp(x, r + 3, 253 - r), Math.max(r + 3, y), r, Math.round(clamp(255 - (y - hy + hr) * .5 - rand() * 14, 132, 255)), .72); }
      for (let i = 0; i < 90; i++) { const x = 34 + rand() * 188, r = 14 + rand() * 16; blob(c * 256 + x, 206 + rand() * 20, r, 168 + Math.round(rand() * 18), .3 * Math.min(1, Math.min(x - 14, 242 - x) / 40)); }
      g.restore();
    }
  });
  function heaven({ P, scene, low, rnd, span, cloth, ivy, move, add, far, lights, lamp, trees, card, moving, near, height }) {
    // 구름 판: 멀리서 가까이로 쌓는다
    const all = [], put = (deg, r, w, h, y) => all.push({ t: deg * PI / 180, r, w, h, y });
    for (const [deg, r, w, h] of [[-34, 300, 170, 118], [-12, 330, 150, 80], [12, 320, 190, 104], [38, 300, 180, 132], [62, 300, 170, 100], [-60, 300, 190, 110], [90, 300, 200, 100], [-90, 300, 200, 100], [130, 300, 220, 110], [180, 300, 220, 120], [-130, 300, 220, 100]]) put(deg, r, w, h, -14);
    for (let i = 0; i < (low ? 26 : 44); i++) put(i / (low ? 26 : 44) * 360 + span(-4, 4), span(160, 250), span(70, 120), span(22, 48), span(-11, -5));
    for (let i = 0; i < (low ? 30 : 64); i++) put(i / (low ? 30 : 64) * 360 + span(-3, 3), span(72, 128), span(26, 50), span(9, 19), span(-4.2, -2.4));
    all.sort((a, b) => b.r - a.r);
    const pos = [], uv = [], idx = [], dim_ = [];
    for (const c of all) { const x = Math.sin(c.t) * c.r, z = -Math.cos(c.t) * c.r, rx = Math.cos(c.t) * c.w / 2, rz = Math.sin(c.t) * c.w / 2, k = pos.length / 3, cell = Math.floor(rnd() * 4), flip = rnd() < .5; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x + rx * s, c.y + c.h * t, z + rz * s); uv.push((cell + ((s > 0) !== flip ? .985 : .015)) / 4, t * .97 + .015); dim_.push(clamp(c.r / 340, 0, 1), t, 0); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const sea = new THREE.Mesh(shape({ position: pos, uv, color: dim_ }, idx), new THREE.ShaderMaterial({
      uniforms: Object.assign({ map: { value: PUFFS() } }, lamp), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: `varying vec2 vUv; varying vec3 vK, vDir; void main() { vUv = uv; vK = color; vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${Sky.AIR} ${LIGHT} uniform sampler2D map; uniform float grey; varying vec2 vUv; varying vec3 vK, vDir;
        void main() {
          vec4 t = texture2D(map, vUv); if (t.a < 0.01) discard;
          vec3 d = normalize(vDir); float lum = smoothstep(0.5, 0.97, t.r), sunny = pow(max(dot(d, sunDir), 0.0), 6.0);
          vec3 lit = sunLight * (0.86 + sunny * 0.4) + skyLight * 0.6, shade_ = skyLight * vec3(0.56, 0.68, 0.86) + sunLight * vec3(0.1, 0.12, 0.17);
          vec3 c = mix(shade_, lit, lum * (0.35 + 0.65 * smoothstep(0.0, 0.55, vK.y)));
          c = mix(c, haze(vec3(d.x, max(d.y, 0.0), d.z)), 0.02 + vK.x * 0.2 + 0.1 * smoothstep(0.3, 0.0, vK.y));
          gl_FragColor = vec4(c, clamp(t.a * 1.25, 0.0, 1.0) * smoothstep(0.0, 0.16, vUv.y));
        }` }));
    sea.frustumCulled = false; sea.renderOrder = 1; scene.add(sea);
    moving.push((env, time) => { sea.rotation.y = Math.sin(time * .006) * .06; });
    // 떠 있는 섬
    const stand = deck(), tall = trees.cells.filter(c => !c.kind.bush), bush = trees.cells.filter(c => c.kind.bush), TURF = tone('#8fb46a'), TURF2 = tone('#b4c878'), ROCK_ = tone('#c4bcb4'), DARK = tone('#6d6872'), falls = [];
    const isle = (deg, r, y, R, deep, seed, many, fall) => {
      const t = deg * PI / 180, X = Math.sin(t) * r, Z = -Math.cos(t) * r, S = low ? 36 : r < 70 ? 64 : 46, V = low ? 12 : r < 70 ? 20 : 15, rim = a => R * (.72 + noise(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 + seed) * .5 + noise(Math.cos(a) * 4.4 + seed, Math.sin(a) * 4.4) * .13), top = (a, k) => y + (1 - k * k) * R * .2 + noise(Math.cos(a) * k * 2 + seed, Math.sin(a) * k * 2) * R * .1 - k * k * R * .06;
      const spot = (a, k) => [X + Math.cos(a) * rim(a) * k, top(a, k), Z + Math.sin(a) * rim(a) * k];
      far.push(cloth(S, 7, (u, v) => spot(u * PI * 2, v), (u, v) => blend(TURF2, TURF, v).map(c => c * (.8 + noise(u * 19 + seed, v * 6) * .4)), SKINS.plain));
      // 밑은 길이가 저마다 다른 바위가 여러 갈래로 매달린 꼴
      far.push(Object.assign(cloth(S, V, (u, v) => {
        const a = (u % 1) * PI * 2, k = 1 - Math.pow(v, 1.5), e = spot(a, 1), x = Math.cos(a) * rim(a) * k, z = Math.sin(a) * rim(a) * k, q = 1.5 / R;
        const fall_ = Math.pow(1 - Math.pow(k, 2.6), .72), lump = .3 + ridge(x * q * 1.5 + seed, z * q * 1.5 + 4, 4) * 1.1 + noise(x * q + seed * 2, z * q) * .5, bite = v ? (noise(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + fall_ * 5) - .35) * R * .16 * Math.min(1, v * 6) : 0;
        return [X + x - Math.cos(a) * bite, mix(top(a, 1), e[1], v) - deep * fall_ * lump * (.35 + .65 * (1 - k)) - (v ? deep * .06 : 0), Z + z - Math.sin(a) * bite];
      }, (u, v) => (v < .05 ? tone('#7d6248') : blend(ROCK_, DARK, clamp(v * .8 + noise(u * 24, v * 9) * .3 - .15, 0, 1))), SKINS.rock), { wide: 3.4 }));
      // 가장자리에서 늘어진 풀과 덩굴
      const edge = []; const E = Math.round(Math.min(low ? 50 : 110, R * 11)); for (let i = 0; i < E; i++) { const a = i / E * PI * 2, l = noise(Math.cos(a) * 6 + seed, Math.sin(a) * 6) * R * .3 - .4; const [px, py, pz] = spot(a, 1.0); for (let d = 0; d < l; d += .8) edge.push([px, py - .1 - d, pz, Math.cos(a), Math.sin(a), .5]); }
      far.push(ivy(edge, .8));
      for (let i = 0; i < many; i++) { const a = rnd() * 7, k = Math.sqrt(rnd()) * .78, [px, py, pz] = spot(a, k), l = Math.hypot(px, pz), s = span(.7, 1.2) * Math.min(1.5, R / 7), v = span(.85, 1.1), cell = (i % 4 === 3 && bush.length ? bush : tall)[Math.floor(rnd() * 9) % (i % 4 === 3 && bush.length ? bush : tall).length]; stand.add(px, py - .1, pz, -pz / l, px / l, CELL * s, CELL * s * 1.05, cell, [v, v, v], rnd() < .5 ? 1 : -1); }
      if (fall) { const a = Math.atan2(-Z, -X) + fall[0], [px, py, pz] = spot(a, .97), l = Math.hypot(px, pz); falls.push([px, py - .1, pz, -pz / l, px / l, fall[1], fall[2]]); }
    };
    isle(-23, 64, 19, 9, 13, 3.1, 9, [.25, 1.9, 25]); isle(17, 86, 22, 13, 20, 7.7, 13, [-.3, 2.8, 34]); isle(-7, 128, 33, 17, 27, 1.9, 14, [.1, 3.2, 46]); isle(33, 60, 12.5, 5.4, 8, 5.2, 5); isle(-40, 92, 27, 11, 17, 9.4, 9, [.4, 2, 38]); isle(5, 60, 19, 3.6, 6, 11.3, 2); isle(47, 108, 34, 14, 22, 13.8, 10, [-.2, 2.6, 46]); isle(-13, 50, 8.6, 2.6, 4.4, 15.1, 2); isle(160, 90, 24, 14, 22, 4.4, 9); isle(-140, 80, 18, 10, 16, 6.6, 7);
    { const m = new THREE.Mesh(stand.done(), card(trees)); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); }
    // 섬에서 구름으로 떨어지는 물
    const fp = [], fu = [], fi = [], fc = [];
    for (const [x, y, z, rx, rz, w, h] of falls) for (let j = 0; j <= 10; j++) { const k = j / 10, wide = w * (.72 + k * .75), out = Math.min(1, k * 5) * .5, l = Math.hypot(x, z), base = fp.length / 3; for (const s of [-1, 1]) { fp.push(x + rx * s * wide / 2 - x / l * out, y - k * h, z + rz * s * wide / 2 - z / l * out); fu.push(s * .5 + .5, k * h / 9); fc.push(k, w, 0); } if (j < 10) fi.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); }
    const water = new THREE.Mesh(shape({ position: fp, uv: fu, color: fc }, fi), new THREE.ShaderMaterial({
      uniforms: Object.assign({ grain: Sky.grain, time: P.wind }, lamp), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: 'varying vec2 vUv; varying vec3 vK; void main() { vUv = uv; vK = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${LIGHT} uniform sampler2D grain; uniform float time; varying vec2 vUv; varying vec3 vK;
        void main() { float a = texture2D(grain, vec2(vUv.x * 0.13 + vK.y, vUv.y * 0.018 - time * 0.021)).b, b = texture2D(grain, vec2(vUv.x * 0.34, vUv.y * 0.05 - time * 0.036)).b, e = min(vUv.x, 1.0 - vUv.x);
          float body = smoothstep(0.0, 0.22 + vK.x * 0.2, e + (a - 0.5) * 0.24) * (0.5 + 0.7 * smoothstep(0.3, 0.75, a * 0.6 + b * 0.5));
          gl_FragColor = vec4((sunLight * 0.7 + skyLight * 0.75) * (0.85 + b * 0.35), body * smoothstep(1.0, 0.45, vK.x) * 0.92); }` }));
    water.frustumCulled = false; water.renderOrder = 2; scene.add(water);
    // 무지개: 낮의 갠 하늘에만
    const bowMat = new THREE.ShaderMaterial({ uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float power; varying vec2 vAt; void main() { float k = (length(vAt) - 118.0) / 15.0; vec3 c = clamp(vec3(1.5 - abs(k - 1.0) * 3.2, 1.35 - abs(k - 0.56) * 3.4, 1.4 - abs(k - 0.2) * 3.6), 0.0, 1.0); c.r += 0.35 * smoothstep(0.18, 0.0, k); gl_FragColor = vec4(c * power * smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.86, k) * smoothstep(-6.0, 46.0, vAt.y), 1.0); }' });
    const bow = new THREE.Mesh(new THREE.RingGeometry(118, 133, 90, 1, 0, PI), bowMat), bt = 14 * PI / 180;
    bow.position.set(Math.sin(bt) * 235, -34, -Math.cos(bt) * 235); bow.rotation.y = -bt; bow.frustumCulled = false; bow.renderOrder = 1.5; scene.add(bow);
    moving.push(env => { bowMat.uniforms.power.value = (env.night ? 0 : .2) * clamp(1 - env.rain * 2 - env.grey * .9, 0, 1); bow.visible = bowMat.uniforms.power.value > .005; });
    // 물가의 돌 문과 등불 기둥
    const y = (x, z) => height(x, z), pale = ['#d8d4e2', '#c9c5d6', '#e6e3ec'];
    const cairns = [];
    for (const [x, z, h] of [[-10.2, -1.2, 2.3], [-14.8, .8, 2.8], [11.6, -.8, 2.5], [15.6, 1.2, 2]]) { const n = 8; for (let i = 0, up = y(x, z) - .08; i < n; i++) { const s = .56 * (1 - i / n * .72), t = h * .3 * (1 - i / n * .62) / 1.6; up += t * .5; cairns.push({ x: x + Math.sin(i * 2 + x) * .05, y: up, z: z + Math.cos(i * 3) * .04, s, h: t / s * 1.05, ry: i * 1.9 + x, rx: Math.sin(i * 5) * .06, kind: (i * 3 + 1) % 4, c: new THREE.Color(pale[i % 3]).multiplyScalar(1.5) }); up += t * .42; } lights.push([x, y(x, z) + h + .55, z]); }
    scene.add(Rocks.scatter(cairns, { near: 40, shadow: !low, low }));
  }

  function create(o) {
    const { renderer, scene, cfg, sky, rnd, low } = o, lamp = lamps(sky), f = cfg.far, eye = { value: new THREE.Vector3() }, heat = { value: 0 }, kinds = cfg.wood ? Trees.species(cfg, low) : [], trees = kinds.length ? album(renderer, kinds, rnd, low) : { cells: [] }, prints_ = kinds.length ? [trees] : [];
    const card = t => paint(lamp, { map: { value: t.map.texture }, bump: { value: t.bump.texture } }, { defines: { CARD: 1 }, side: THREE.DoubleSide });
    const name = low ? 'low' : 'high', same = !(f.vent || f.sand || cfg.cave) ? {} : prints[name] || (prints[name] = { crag: { value: printTile(renderer, CRAG, low) } });
    const all = Object.assign({ lamp, eye, heat, kinds, trees, card, canopy: kinds.length ? printCanopy(renderer, trees, rnd, low) : null }, same, o), wet = Floor.ground(Object.assign({ sand: sandOf(cfg, o.LAND) }, all));
    if (f.shore) prints_.push(shore(all));
    if (f.top) scene.add(skyline(all, o.id, f.top));
    if (f.sand) scene.add(dunes(all, f, f.seed || 0));
    const near = plants(all), cave = cfg.cave && cavern(all), wonder = cfg.wonder && wonders(all);
    if (cave) near.hide.push(...cave.hide);
    return {
      cave, wonder, hide: near.hide, // 물에 비치지 않아도 되는 것
      update(env, camera) {
        lamp.sunLight.value.copy(env.sunColor).multiplyScalar(env.sunInt);
        Clad.sun.value.copy(lamp.sunDir.value);
        lamp.skyLight.value.copy(env.hemiSky).multiplyScalar(env.hemiInt);
        lamp.groundLight.value.copy(env.hemiGround).multiplyScalar(env.hemiInt);
        const x = env.disc.x;
        lamp.side.value.set(x / (Math.abs(x) + .2) * 1.05, .62, .5).normalize();
        lamp.gloom.value.copy(env.shade).multiplyScalar(1.15);
        lamp.grey.value = Math.min(1, env.grey * 1.6) * (1 - Math.min(1, env.murk) * .5);
        lamp.fogNear.value = env.fogNear;
        lamp.fogFar.value = env.fogFar;
        wet.value = env.rain;
        heat.value = env.night;
        if (cave) cave.update(env.open);
        if (wonder) wonder.update(env, Props.wind.value);
        eye.value.copy(camera.position);
        near.thin(camera.position);
      },
      dispose() { if (all.canopy) all.canopy.dispose(); for (const p of prints_) { p.map.dispose(); p.bump.dispose(); } }
    };
  }

  root.Scenery = { create };
})(this);
