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
    #ifdef ROCKY
      varying vec3 vAt, vNormal;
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
      #elif defined(ROCKY)
        vAt = w.xyz; vNormal = n;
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
    #ifdef ROCKY
      uniform sampler2D crag, canopy; uniform vec3 rock, snowTone; uniform float snowLine, woodLine;
      varying vec3 vAt, vNormal;
    #endif
    #if defined(LAVA) || defined(MOLTEN)
      uniform float time, heat;
      vec3 molten(float edge, float along, float across) { // 가운데는 노랗게 흐르고 가장자리는 검붉게 식는다
        float flow = texture2D(vein, vec2(across, along - time * 0.006)).b * 0.75 + texture2D(vein, vec2(across * 2.3 + 0.4, along * 2.1 - time * 0.011)).b * 0.55;
        return mix(vec3(0.42, 0.05, 0.02), mix(vec3(0.95, 0.24, 0.04), vec3(1.0, 0.74, 0.26), smoothstep(0.3, 0.75, flow)), smoothstep(0.05, 0.7, edge * (0.55 + flow)));
      }
    #endif
    #ifdef LAVA
      uniform vec4 vent; // 분화구의 x, z, 높이, 비탈의 길이
    #endif
    #ifdef MOLTEN
      varying vec2 vUv;
    #endif
    void main() {
      vec3 c = vCol;
      #ifdef CARD
        vec4 t = texture2D(map, vUv);
        if (t.a < 0.4) discard;
        c *= t.rgb * light(texture2D(bump, vUv).xyz * 2.0 - 1.0, vSide);
      #endif
      #ifdef ROCKY
        // 무늬는 물가에서 바라본 쪽으로 펴야 비탈에서 늘어지지 않는다
        vec2 q = vec2(atan(vAt.x, -vAt.z) * 290.0, vAt.y * 1.1 + length(vAt.xz) * 0.35);
        #ifdef CLOSE
          q *= 2.4;
        #endif
        vec4 a = texture2D(crag, q / vec2(120.0, 170.0)), b = texture2D(crag, (q.yx + 31.0) / vec2(74.0, 53.0));
        vec3 n = normalize(vNormal - vec3(-vAt.z, 0.0, vAt.x) / 290.0 * ((a.r - 0.5) * 2.6 + (b.g - 0.5) * 1.7) - vec3(0.0, (a.g - 0.5) * 1.3 + (b.r - 0.5) * 0.9, 0.0));
        float hollow = (0.42 - a.b) * 0.9 + (0.42 - b.b) * 0.5; // 골에는 눈과 나무가 모이고 등마루는 드러난다
        c = rock * (0.96 - hollow * 0.75) * vCol;
        float tree = smoothstep(-0.03, 0.07, (woodLine - vAt.y) / 34.0 + hollow * 0.7 + (vNormal.y - 0.62) * 0.9);
        c = mix(c, texture2D(canopy, q / 88.0).rgb * vCol, tree);
        n = normalize(mix(n, vNormal, tree * 0.6));
        float cap = smoothstep(-0.03, 0.09, min((vAt.y - snowLine) / 46.0, 0.22) + hollow + (vNormal.y - 0.6) * 1.1);
        c = mix(c, snowTone * (1.0 - max(hollow, 0.0) * 0.14), cap);
        c *= light(n, side);
      #endif
      #ifdef MOLTEN
        c = molten(1.0 - abs(vUv.x), vUv.y * 0.006, vUv.x * 0.06 + 0.5) * (0.8 + heat * 0.35);
        gl_FragColor = vec4(mix(c, vAir, vMelt * vMelt * 0.6), smoothstep(1.0, 0.8, abs(vUv.x)));
        return;
      #endif
      c = mix(c, vAir, vMelt);
      #ifdef LAVA
        vec2 o = vAt.xz - vent.xy; float run = length(o), turn = atan(o.x * vent.y - o.y * vent.x, -dot(o, vent.xy)); // 우리를 보는 쪽이 0
        float halo = 0.0, band = 0.0; vec3 fire = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float k = float(i), lead = i == 0 ? -0.62 : i == 1 ? -0.12 : i == 2 ? 0.3 : 0.85, far = vent.w * (i == 0 ? 0.62 : i == 1 ? 1.05 : i == 2 ? 0.44 : 0.7);
          float bend = (texture2D(vein, vec2(run / 210.0 + k * 0.37, k * 0.21 + 0.1)).b - 0.4) * 34.0 * smoothstep(8.0, 60.0, run);
          float s = (turn - lead) * run + bend, w = mix(2.4, 5.2, run / vent.w) * (0.7 + texture2D(vein, vec2(run / 60.0, k * 0.3)).b * 0.8), left = smoothstep(far, far * 0.8, run);
          float in_ = smoothstep(w, w * 0.15, abs(s)) * left;
          if (in_ > band) { band = in_; fire = molten(in_, run * 0.012, s * 0.012 + k * 0.3); }
          halo += exp(-abs(s) / (w * 2.6)) * left;
        }
        float rim = smoothstep(vent.z * 0.9, vent.z * 0.99, vAt.y) * smoothstep(1.7, 0.4, abs(turn));
        c = mix(c, fire * (0.85 + heat * 0.35), smoothstep(0.0, 0.35, band) * (1.0 - vMelt * vMelt * 0.6));
        c += vec3(0.95, 0.2, 0.04) * (halo * (0.1 + heat * 0.3) + rim * (0.12 + heat * 0.5));
      #endif
      gl_FragColor = vec4(c, 1.0);
    }`;

  const color = v => ({ value: new THREE.Color(v || 0) });
  function lamps(sky) {
    const u = { sunLight: color(), skyLight: color(), groundLight: color(), side: { value: new THREE.Vector3(0, 1, 0) }, fogNear: { value: 80 }, fogFar: { value: 420 }, gloom: color(), grey: { value: 0 } };
    for (const k of ['zenith', 'middle', 'horizon', 'away', 'sunDir', 'murk', 'dim']) u[k] = sky.uniforms[k];
    return u;
  }
  const paint = (lamp, more, opts) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, lamp, more), vertexShader: VERT, fragmentShader: FRAG, vertexColors: true }, opts));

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

  // kinds: [{ core, leaves, share, big }]
  function album(renderer, kinds, rnd, low) {
    const scene = stage(CELL * ACROSS, CELL * DOWN), cells = [], inks = [], mean = new THREE.Color(0, 0, 0);
    const ink = opts => { const m = new THREE.ShaderMaterial(Object.assign({}, PRINT, opts)); inks.push(m); return m; };
    const leafMap = { map: { value: Props.foliage() } }, skin = [ink({}), ink({ uniforms: leafMap, defines: { MAP: 1 } })], form = [ink({ defines: { SHAPE: 1 } }), ink({ uniforms: leafMap, defines: { MAP: 1, SHAPE: 1 } })];
    const order = kinds.flatMap(k => Array(Math.max(1, Math.round(k.share * ACROSS * DOWN))).fill(k)).slice(0, ACROSS * DOWN);
    while (order.length < ACROSS * DOWN) order.push(kinds[order.length % kinds.length]);
    order.forEach((k, i) => {
      const x = i % ACROSS, y = Math.floor(i / ACROSS), at = new THREE.Group();
      at.position.set((x + .5) * CELL, y * CELL + FOOT, 0);
      at.rotation.y = rnd() * 7;
      at.add(new THREE.Mesh(k.core, skin[0]), new THREE.Mesh(k.leaves, skin[1]));
      scene.add(at);
      cells.push({ kind: k, u: x / ACROSS, v: y / DOWN });
      mean.add(new THREE.Color(k.mean));
    });
    const w = low ? 1024 : 2048, map = print(renderer, scene, w, w / 4, mean.multiplyScalar(.6 / order.length));
    scene.traverse(o => { if (o.isMesh) o.material = form[skin.indexOf(o.material)]; });
    const bump = print(renderer, scene, w, w / 4, FACE);
    inks.forEach(m => m.dispose());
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
  function mountains({ lamp, low, crag, canopy, heat }, f, seed) {
    const cols = [], rows = low ? 11 : 22, r0 = f.belt[0], r1 = f.belt[1];
    for (let a = -PI; a < PI - .001;) { cols.push(a); a += (Math.abs(a) < 1.25 ? .0056 : .03) * (low ? 2 : 1); }
    const up = (x, z) => {
      const a = Math.atan2(x, -z), r = Math.hypot(x, z), crag = ridge(x * .021 + seed, z * .021, low ? 3 : 5);
      let e = f.low * (.35 + noise(a * 5 + 50 + seed, 3.3) * .8) * (.4 + crag);
      f.peaks.forEach(([deg, far, tall, wide], i) => {
        const t = deg * PI / 180, dx = x - Math.sin(t) * far, dz = z + Math.cos(t) * far, q = Math.hypot(dx, dz) / wide;
        if (q >= 1) return;
        // 봉우리에서 사방으로 뻗는 능선과 그 사이의 골
        const turn = (Math.atan2(dz, dx) / PI * 2.6 + (noise(dx * .035 + i * 7, dz * .035) - .5) * 1.5 + i * .37 + 9) % 1, gully = 1 - Math.abs(turn * 2 - 1);
        e = Math.max(e, tall * Math.pow(1 - q, 1.12) * (1 - .4 * gully * Math.min(1, q * 2.6)) + (crag - .42) * tall * .3 * Math.min(1, q * 5) * (1 - q));
      });
      if (f.vent) {
        const [deg, far, tall, wide] = f.vent, t = deg * PI / 180, dx = x - Math.sin(t) * far, dz = z + Math.cos(t) * far, q = Math.hypot(dx, dz) / wide, a = Math.atan2(dz, dx);
        if (q < 1) e = Math.max(e, Math.min(tall * (.97 + (noise(a * 2.2 + 9, 4) - .5) * .13), tall * 1.36 * Math.pow(1 - q, 1.9) + (crag - .42) * 17 * Math.min(1, q * 4) * (1 - q)));
      }
      return e * step(r0 - 6, r0 + 40, r) * (1 - step(r1 - 50, r1, r)) - 2;
    };
    const n = cols.length, pos = [], col = [], index = [];
    for (let i = 0; i < n; i++) for (let j = 0; j <= rows; j++) {
      const r = mix(r0, r1, j / rows), x = Math.sin(cols[i]) * r, z = -Math.cos(cols[i]) * r, v = .92 + noise(x * .05, z * .05) * .16;
      pos.push(x, up(x, z), z);
      col.push(v, v, v);
      if (j < rows) { const p = i * (rows + 1) + j, q = (i + 1) % n * (rows + 1) + j; index.push(p, q, p + 1, q, q + 1, p + 1); }
    }
    const geo = shape({ position: pos, color: col }, index);
    geo.computeVertexNormals();
    const v = f.vent, lava = v && { vein: crag, time: Props.wind, heat, vent: { value: new THREE.Vector4(Math.sin(v[0] * PI / 180) * v[1], -Math.cos(v[0] * PI / 180) * v[1], v[2], v[3]) } };
    const mesh = new THREE.Mesh(geo, paint(lamp, Object.assign({
      crag, canopy: { value: canopy.texture }, rock: color(f.rock), snowTone: color('#f6f9fd'), snowLine: { value: f.snow }, woodLine: { value: f.line }
    }, lava), { defines: Object.assign({ ROCKY: 1 }, lava && { LAVA: 1 }), side: THREE.DoubleSide }));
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
    const pos = [], col = [], index = [], sand = tone(cfg.sand, .8), grass = tone(cfg.grass[1], .9), floor = snow ? grass : blend(tone(cfg.grass[1], .4), tone(cfg.pines[0][0], .8), .5);
    for (let i = 0; i <= n; i++) ds.forEach((d, j) => {
      const a = (i / n * 2 - 1) * SPAN, [x, y, z] = spot(a, d), v = .85 + noise(x * .3, z * .3) * .3;
      const c = blend(blend(d < .3 ? sand.map(v => v * .66) : sand, grass, step(.8, 3.6, d + (noise(a * 60, 3) - .5) * 3)), floor, step(4, 10, d));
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
    const stand = deck(), low_ = trees.cells.filter(c => c.kind.bush), tall = trees.cells.filter(c => !c.kind.bush), columns = (low ? 90 : 170) * (cfg.barren ? .3 : 1);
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
        const d = 104 - i / n * 105, a = f.vent[0] * PI / 180 + (noise(i * .075, 5.5) - .5) * .07 * step(-8, 40, d) + .012, w = (1.5 + noise(i * .3, 2.2) * 1.6 + step(24, 0, d) * 2.2) / f.shore;
        for (const s of [-1, 0, 1]) { const [x, y, z] = spot(a + s * w, d); p.push(x, Math.max(y, -.1) + (s ? .15 : .75), z); uv.push(s, d); c.push(1, 1, 1); }
        if (i < n) for (const k of [i * 3, i * 3 + 1]) idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
      }
      const m = new THREE.Mesh(shape({ position: p, normal: p, color: c, uv }, idx), paint(lamp, { vein: crag, time: Props.wind, heat }, { defines: { MOLTEN: 1 }, side: THREE.DoubleSide, transparent: true }));
      m.frustumCulled = false; m.renderOrder = 7;
      scene.add(m);
    }

    // 언덕을 덮은 숲: 뒤로 갈수록 높고 옅은 띠
    const row = printRow(renderer, trees, rnd, low), print = card(row);
    const strips = cfg.barren ? [[30, .8], [66, 1]] : f.bare ? [[6, 1], [22, 1.05], [40, 1.1], [62, 1.15], [88, 1.2]] : low ? [[17, 1], [42, 1.1], [80, 1.2]] : [[17, .96], [28, 1.02], [42, 1.08], [58, 1.14], [76, 1.2], [96, 1.25]];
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

  const pickOf = (list, rnd) => list[Math.floor(rnd() * list.length)];

  // ---- 땅 ----
  // 풀밭을 바로 위에서 내려다본 그림. r 밝기, g 키, b 누런 정도
  function printTurf(renderer, low) {
    const n = low ? 5200 : 15000, rand = Props.dice(97), scene = stage(1, 1), p = [], c = [], clumps = Array.from({ length: 110 }, () => [rand(), rand(), .035 + rand() * .06, rand()]);
    for (let i = 0; i < n; i++) {
      const t = i / n, [cx, cy, r, dry] = clumps[Math.floor(rand() * 110)], a = rand() * 7, from = rand() * r * .5, len = r * (.4 + rand() * .8), b = a + (rand() - .5) * 1.1, bend = (rand() - .5) * .9;
      const x0 = cx + Math.cos(a) * from, y0 = cy + Math.sin(a) * from, xm = x0 + Math.cos(b) * len * .55, ym = y0 + Math.sin(b) * len * .55, x1 = xm + Math.cos(b + bend) * len * .45, y1 = ym + Math.sin(b + bend) * len * .45;
      const w = .0017 + rand() * .0016, nx = -Math.sin(b) * w, ny = Math.cos(b) * w, z = t * 20, k = .72 + rand() * .5, d = clamp(dry * .7 + rand() * .4 - .1, 0, 1);
      const root = [(.1 + t * .2) * k, .1 + t * .25, d], half = [(.26 + t * .4) * k, .3 + t * .4, d], tip = [(.4 + t * .55) * k, .45 + t * .55, d];
      // 가장자리에 걸친 잎은 반대쪽에도 그려야 이어 붙인 자리가 안 보인다
      for (const ox of [0, x0 < .15 ? 1 : x0 > .85 ? -1 : null]) for (const oy of [0, y0 < .15 ? 1 : y0 > .85 ? -1 : null]) {
        if (ox === null || oy === null) continue;
        const at = (x, y, q) => p.push(x + ox, y + oy, z + q);
        at(x0 - nx, y0 - ny, 0); at(x0 + nx, y0 + ny, 0); at(xm + nx, ym + ny, .001); at(x0 - nx, y0 - ny, 0); at(xm + nx, ym + ny, .001); at(xm - nx, ym - ny, .001); at(xm - nx, ym - ny, .001); at(xm + nx, ym + ny, .001); at(x1, y1, .001);
        for (const q of [root, root, half, root, half, half, half, half, tip]) c.push(...q);
      }
    }
    const mesh = new THREE.Mesh(shape({ position: p, normal: p, color: c, uv: new Float32Array(p.length / 3 * 2) }), new THREE.ShaderMaterial(PRINT));
    scene.add(mesh);
    const t = print(renderer, scene, low ? 512 : 1024, low ? 512 : 1024, new THREE.Color(.12, .1, .4), true).texture;
    mesh.geometry.dispose(); mesh.material.dispose();
    return t;
  }
  // 모래: r 모래의 밝기, g 자갈(없으면 0, 있으면 밝기), b 자갈의 빛깔 또는 자갈 둘레의 그늘, a 모래의 높이
  const BEACH = `
    varying vec2 vUv;
    float h(vec2 p, float n) { p = mod(p, n); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float v(vec2 p, float n) { p *= n; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i, n), h(i + vec2(1.0, 0.0), n), f.x), mix(h(i + vec2(0.0, 1.0), n), h(i + vec2(1.0, 1.0), n), f.x), f.y); }
    void main() {
      float grit = v(vUv, 300.0) * 0.45 + v(vUv, 130.0) * 0.3 + v(vUv, 47.0) * 0.25, soft = v(vUv, 6.0) * 0.6 + v(vUv, 14.0) * 0.4;
      float comb = sin(6.2831853 * (vUv.y * 19.0 + (v(vUv, 5.0) - 0.5) * 2.4 + (v(vUv, 13.0) - 0.5) * 0.7)) * smoothstep(0.3, 0.75, v(vUv, 4.0));
      float shade = 0.5 + (grit - 0.5) * 0.5 + (soft - 0.5) * 0.16 + comb * 0.045, tall = 0.2 + soft * 0.3 + comb * 0.1 + grit * 0.07, stone = 0.0, hue = 1.0;
      float speck = h(floor(vUv * 420.0), 420.0);
      shade += (step(0.994, speck) - step(speck, 0.012)) * 0.26;
      for (int k = 0; k < 3; k++) {
        float n = k == 0 ? 34.0 : k == 1 ? 17.0 : 8.0, keep = k == 0 ? 0.34 : k == 1 ? 0.3 : 0.22, s = float(k) * 31.0;
        vec2 p = vUv * n, c = floor(p);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = c + vec2(float(x), float(y));
          if (h(g + s, n) > keep) continue;
          vec2 o = p - g - 0.5 - (vec2(h(g + s + 3.0, n), h(g + s + 5.0, n)) - 0.5) * 0.7;
          float a = h(g + s + 7.0, n) * 6.28, r = 0.2 + 0.2 * h(g + s + 11.0, n);
          vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * o; q.y *= 1.25 + 0.5 * h(g + s + 13.0, n);
          float d = length(q) / r;
          if (stone == 0.0) hue *= 1.0 - 0.5 * smoothstep(1.5, 0.75, length(q - mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(0.02, 0.3) * r) / r);
          if (d < 1.0) {
            float z = sqrt(1.0 - d * d);
            stone = 0.4 + 0.6 * clamp(z * 0.75 - dot(o / r, vec2(0.12, 0.42)), 0.0, 1.0) + (grit - 0.5) * 0.12; hue = h(g + s + 17.0, n);
          }
        }
      }
      gl_FragColor = vec4(shade, stone, hue, tall);
    }`;
  const prints = {};
  function printTile(renderer, fragmentShader, low) {
    const scene = stage(1, 1), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false }));
    m.frustumCulled = false;
    scene.add(m);
    const t = print(renderer, scene, low ? 512 : 1024, low ? 512 : 1024, new THREE.Color(0, 0, 0), true).texture;
    m.geometry.dispose(); m.material.dispose();
    return t;
  }

  // 땅의 바탕색. 풀도 같은 색에서 자라야 심은 티가 안 난다
  function toneOf(cfg) {
    const g = cfg.grass.map(c => tone(c));
    return (x, z, y) => {
      const n = noise(x * .085 + 3, z * .085) * .62 + noise(x * .33, z * .33 + 8) * .38 - .5, c = blend(g[0], g[n > 0 ? 2 : 1], Math.min(1, Math.abs(n) * 4.2));
      return y > 3 ? blend(c, g[1], .5).map(v => v * .9) : c;
    };
  }
  const trail = z => Math.sin(z * .21) * 1.6; // 물가에서 숲으로 난 오솔길

  function ground({ scene, cfg, low, height, plain, lamp, eye, LAND, turf, beach }) {
    const geo = new THREE.PlaneGeometry(2, 2, low ? 120 : 190, low ? 100 : 160);
    geo.rotateX(-PI / 2);
    const p = geo.attributes.position.array, col = new Float32Array(p.length), sandy = new Float32Array(p.length / 3), hue = toneOf(cfg), sand = sandOf(cfg, LAND);
    const spread = (v, r) => Math.sign(v) * (Math.abs(v) * .3 + Math.pow(Math.abs(v), 2.4) * .7) * r; // 발밑은 촘촘하게
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] = spread(p[i], 100), z = p[i + 2] = spread(p[i + 2], 75) + 1, y = p[i + 1] = height(x, z);
      hue(x, z, y).forEach((v, k) => { col[i + k] = v; });
      sandy[i / 3] = sand(x, z, y);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('sandy', new THREE.BufferAttribute(sandy, 1));
    geo.computeVertexNormals();
    const wet = { value: 0 }, m = Props.lit();
    // 색의 결은 화면 점마다: 풀잎, 모래와 자갈, 젖은 모래에 비친 하늘, 물속 빛무늬
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, lamp, {
        uTime: Props.wind, uEye: eye, uSand: color(cfg.sand), uBed: color(cfg.bed), uStone: { value: new THREE.Color('#8f8a80').multiplyScalar(cfg.stone || 1) }, uSnow: { value: cfg.snow ? 1 : 0 }, uPlain: plain, uWet: wet, uSwash: { value: .012 + cfg.water.amp * .2 },
        uGrain: Sky.grain, uTurf: turf, uBeach: beach, uOpen: { value: cfg.cave ? .12 : 1 }
      });
      s.vertexShader = 'attribute float sandy; varying float vSandy; varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSandy = sandy; vAt = position;');
      s.fragmentShader = `uniform sampler2D uGrain, uTurf, uBeach; uniform float uOpen, uTime, uSnow, uPlain, uWet, uSwash; uniform vec3 uEye, uSand, uBed, uStone, sunLight; varying float vSandy; varying vec3 vAt;
        ${Sky.AIR}
        float gloss = 0.0, bumpG = 0.0;
        float grainAt(vec2 p) { return texture2D(uGrain, p / 64.0).b; }
        ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gp = vAt.xz;
        if (uPlain > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb * 0.9, uSand * 0.85, step(0.5, vSandy)); else {
          float big = grainAt(gp * 0.31 + 3.0), mid = grainAt(gp * 1.37 + 7.0), far = length(uEye - vAt), close = clamp(1.0 - far / 26.0, 0.0, 1.0);
          vec4 b = texture2D(uBeach, gp * 0.52), b2 = texture2D(uBeach, gp.yx * vec2(0.17, 0.12) + 0.31);
          vec3 t = texture2D(uTurf, gp * 0.46).rgb; float patches = grainAt(gp.yx * 0.77 + 19.0);
          float under = smoothstep(0.08, -0.5, vAt.y), tide = vAt.y + (mid - 0.5) * 0.05 - (sin(uTime * 0.6 + gp.x * 0.35) * 0.5 + 0.5) * uSwash;
          float damp = smoothstep(0.105, 0.035, tide);
          // 해 쪽으로 조금 옮겨 읽은 높이와의 차이가 작은 굴곡의 빛과 그늘이 된다
          float relief = (texture2D(uBeach, (gp - normalize(sunDir.xz + 0.001) * 0.028) * 0.52).a - b.a) * close;
          vec3 sand = uSand * (0.42 + b.r * 1.0 + (b2.r - 0.5) * 0.5) * (0.92 + big * 0.18);
          float stony = smoothstep(0.52, 0.8, grainAt(gp * 0.62 + 40.0) + smoothstep(0.2, 0.02, vAt.y) * 0.24), stone = smoothstep(0.12, 0.34, b.g);
          vec3 cobble = mix(uStone, uStone * mix(vec3(1.25, 1.08, 0.86), vec3(1.2), uSnow), step(0.62, b.b)) * (0.7 + b.b * 0.7) * (0.25 + b.g);
          sand *= (1.0 - relief * 1.3) * mix(1.0, mix(b.b, 1.0, stone), stony * 0.8);
          sand = mix(sand, cobble, stony * stone);
          vec3 turf;
          if (uSnow > 0.5) { // 눈밭: 바람이 쓸고 간 결, 푸른 그늘, 반짝이는 알갱이
            float comb = b2.a * 0.7 + b.a * 0.25 + big * 0.35;
            turf = diffuseColor.rgb * mix(vec3(0.72, 0.82, 0.97), vec3(1.02), smoothstep(0.3, 0.75, comb)) * (0.97 + (b.r - 0.5) * 0.1) * (1.0 - relief * 0.5);
            vec2 q = floor(gp * 46.0); float spark = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
            turf += vec3(0.75, 0.85, 1.0) * step(0.985, spark) * pow(0.5 + 0.5 * sin(spark * 900.0 + dot(normalize(uEye - vAt), vec3(37.0, 11.0, 23.0)) * 3.0), 8.0) * close * close;
          } else {
            turf = diffuseColor.rgb * (0.5 + t.r * 1.0) * (0.82 + mid * 0.2 + patches * 0.16);
            turf = mix(turf, turf * vec3(1.36, 1.12, 0.66), clamp((t.b - 0.45) * 0.8 + smoothstep(0.5, 0.78, big) * 0.7, 0.0, 1.0) * 0.62);
          }
          float edge = smoothstep(0.38, 0.62, vSandy + (mid - 0.5) * 0.55 + (big - 0.5) * 0.4 + (0.42 - t.g) * 0.55 * (1.0 - uSnow)) * mix(1.0, smoothstep(0.2, 0.1, vAt.y + (mid - 0.5) * 0.12), uSnow);
          vec3 land = mix(turf, sand, edge);
          float soaked = max(damp, uWet * (0.55 + 0.45 * smoothstep(0.35, 0.7, big)));
          land *= mix(vec3(1.0), vec3(0.52, 0.49, 0.46), soaked * mix(0.35, 1.0, edge));
          gloss = max(damp * edge, uWet * edge * smoothstep(0.42, 0.62, mid + (big - 0.5) * 0.6) * 0.8) * (1.0 - under); bumpG = (b.a - 0.4) * 0.5 + (mid - 0.5) * 0.12;
          vec3 bed = mix(uBed * (0.5 + b.r * 0.75 + mid * 0.2) * mix(b.b, 1.0, stone), cobble * 0.62, stone * 0.8);
          land = mix(land, bed, under);
          if (vAt.y < 0.02) { // 물속 빛무늬는 물에 잠긴 곳에서만
            vec2 cp = gp * 1.5 + vec2(sin(uTime * 0.7 + gp.y), cos(uTime * 0.6 + gp.x)) * 0.25;
            float ca = pow(1.0 - abs(grainAt(cp + uTime * 0.22) - grainAt(cp * 1.3 - uTime * 0.19)), 9.0);
            land += vec3(0.5, 0.6, 0.5) * ca * 0.38 * smoothstep(0.02, -0.12, vAt.y);
          }
          diffuseColor.rgb = land;
        }`).replace('#include <fog_fragment>', `
        if (gloss > 0.01) { // 젖은 모래의 윤기
          vec3 V = normalize(uEye - vAt), N = normalize(vec3(bumpG * 0.16, 1.0, bumpG * 0.12)), R = reflect(-V, N);
          float f = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, haze(R) * uOpen, f * gloss * 0.8) + sunLight * (pow(max(dot(R, sunDir), 0.0), 120.0) * 0.9 + pow(max(dot(R, sunDir), 0.0), 18.0) * 0.12) * gloss;
        }
        #include <fog_fragment>`);
    };
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return wet;
  }

  // ---- 가까운 풀·나무·바위 ----
  // 휘어진 잎 여러 장. 뿌리는 땅색에 묻히고 끝은 햇빛이 비쳐 밝다
  function tussock(rand, { blades, wide, spread, arch }) {
    const p = [], n = [], c = [], idx = [];
    for (let i = 0; i < blades; i++) {
      const a = i / blades * PI * 2 + rand() * .9, r = Math.sqrt(rand()) * spread, dx = Math.cos(a), dz = Math.sin(a), h = .55 + rand() * .45, lean = arch * (.35 + rand() * .9), turn = a + PI / 2 + (rand() - .5) * 1.4, w = wide * (.7 + rand() * .5), k = p.length / 3, g = .85 + rand() * .3;
      const sx = Math.cos(turn) * w, sz = Math.sin(turn) * w, x = dx * r, z = dz * r;
      const at = (t, side, col) => { const out = lean * t * t * h, y = h * (t - .18 * arch * t * t * t); p.push(x + dx * out + sx * side, y, z + dz * out + sz * side); n.push(...unit(dx * .3, 1, dz * .3)); c.push(...col.map(v => v * g)); };
      at(0, -1, [.5, .52, .46]); at(0, 1, [.5, .52, .46]); at(.55, -.8, [.98, .98, .9]); at(.55, .8, [.98, .98, .9]); at(1, -.26, [1.42, 1.32, .96]); at(1, .26, [1.42, 1.32, .96]);
      idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 5, k + 2, k + 5, k + 4);
    }
    return shape({ position: p, normal: n, color: c }, idx);
  }

  // 풀의 재질: 바람 물결이 들판을 쓸고 지나가고, 해를 마주 보면 잎이 비쳐 빛난다. 코앞의 풀은 눕는다
  function blade(eye, tall) {
    const m = Props.lit({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = Props.wind; s.uniforms.uEye = eye;
      s.fragmentShader = s.fragmentShader.replace(/\( gl_FrontFacing \) \? (vLightFront|vIndirectFront) : (vLightBack|vIndirectBack)/g, '$1');
      s.vertexShader = 'uniform float uTime; uniform vec3 uEye;\n' + s.vertexShader
        .replace('#include <project_vertex>', `
          vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
          vec3 root = instanceMatrix[3].xyz;
          float up = position.y, reach = up * up * length(instanceMatrix[1].xyz), ph = root.x * 0.6 + root.z * 0.45;
          float gust = sin(root.x * 0.24 + root.z * 0.13 - uTime * 1.35) * 0.6 + sin(root.x * 0.11 - root.z * 0.29 - uTime * 0.8) * 0.4; gust = gust * 0.5 + 0.5; gust *= gust;
          mvPosition.xz += vec2(gust * 0.62 + sin(uTime * 2.3 + ph) * 0.13, sin(uTime * 1.8 + ph * 1.4) * 0.1 + gust * 0.14) * reach;
          vec2 off = mvPosition.xz - uEye.xz; float close = 1.0 - smoothstep(${tall ? '0.7, 2.3' : '0.45, 1.5'}, length(root.xz - uEye.xz));
          mvPosition.y -= (mvPosition.y - root.y) * close * 0.92;
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <shadowmap_vertex>', `
          vLightFront *= 0.9 + gust * 0.25;
          #if NUM_DIR_LIGHTS > 0
            vLightFront += PI * directionalLights[0].color * pow(max(dot(normalize(mvPosition.xyz), directionalLights[0].direction), 0.0), 4.0) * up * 0.6;
          #endif
          #include <shadowmap_vertex>`);
    };
    m.customProgramCacheKey = () => 'blade-' + !!tall;
    return m;
  }

  // 풀밭은 네모 칸으로 나눠 심는다. 등 뒤의 칸은 건너뛰고 먼 칸은 성기게 그린다
  function meadow(geo, material, list, size, far) {
    const group = new THREE.Group(), lots = new Map();
    for (const p of list) { const k = Math.floor(p.x / size) + ',' + Math.floor(p.z / size); if (!lots.has(k)) lots.set(k, []); lots.get(k).push(p); }
    for (const lot of lots.values()) {
      const part = new THREE.BufferGeometry(), mid = new THREE.Vector3();
      for (const name in geo.attributes) part.setAttribute(name, geo.attributes[name]);
      part.setIndex(geo.index);
      for (const p of lot) mid.add(HUE3.set(p.x, p.y, p.z));
      part.boundingSphere = new THREE.Sphere(mid.multiplyScalar(1 / lot.length), size * .85 + 1);
      const mesh = Props.scatter(part, material, lot, false);
      mesh.frustumCulled = true;
      mesh.renderOrder = 1;
      mesh.userData = { mid, n: lot.length };
      group.add(mesh);
    }
    group.userData.thin = eye => { for (const m of group.children) m.count = Math.ceil(m.userData.n * clamp(1.3 - m.userData.mid.distanceTo(eye) / far, .22, 1)); };
    return group;
  }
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

  function plants({ scene, cfg, low, best, rnd, height, eye, kinds, trees, card, LAND, lamp, crag, canopy }) {
    const P = Props, span = (a, b) => a + rnd() * (b - a), pick = list => pickOf(list, rnd), near = (x, z, p, r) => p && Math.hypot(x - p[0], z - p[1]) < r, seed = (cfg.far.seed || 0) * 3.7, D = Controls.DOCK;
    const hue = toneOf(cfg), hide = [], tint = (r, g = r, b = r) => new THREE.Color(r, g, b), put = (geo, mat, list, shadow, order = 0) => { if (!list.length) return geo.dispose(); const m = P.scatter(geo, mat, list, shadow); m.renderOrder = order; scene.add(m); return m; };
    // 물가가 있는 자리: 앞쪽은 z, 양옆은 x
    const bankZ = x => { let a = -.5, b = -7; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (height(x, m) > .02) a = m; else b = m; } return b; };
    const bankFar = x => { let a = -46, b = -28; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (height(x, m) > .1) a = m; else b = m; } return a; };
    const bankX = (side, z) => { let a = 10, b = 100; for (let i = 0; i < 13; i++) { const m = (a + b) / 2; if (height(side * m, z) < .02) a = m; else b = m; } return side * b; };

    // 나무: 숲과 빈터가 번갈아 나온다. 먼 것은 사진 판으로 세운다
    const reach = low ? 30 : best ? 62 : 41, taken = new Map(), stand = deck(), tall = trees.cells.filter(c => !c.kind.bush), low_ = trees.cells.filter(c => c.kind.bush);
    const room = (x, z, r) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const p of taken.get(u + ',' + v) || []) if (Math.hypot(p[0] - x, p[1] - z) < (r + p[2]) * .5) return false; const k = i + ',' + j; if (!taken.has(k)) taken.set(k, []); taken.get(k).push([x, z, r]); return true; };
    const board = (x, y, z, s, h, cell, v) => { const l = Math.hypot(x, z), w = (rnd() - .5) * .16; stand.add(x, y - .12, z, -z / l, x / l, CELL * s, CELL * s * h, cell, [v * (1 + w), v, v * (1 - w)], rnd() < .5 ? 1 : -1); };
    const edgeTrees = [];
    let close = 0, away = 0;
    const main = kinds.filter(k => !k.bush), scale = cfg.tall || 1, picked = cfg.petals ? main.slice(1) : main; // 벚꽃 연못 가까이에는 솔을 심지 않는다
    for (const [i, [x, z, s, ry]] of (cfg.grove || []).entries()) { picked[i % picked.length].list.push({ x, y: height(x, z) - .1, z, s, h: 1.1, ry, c: tint(1) }); room(x, z, 3); } // 가까이에 골라 심은 나무
    // 물에 발을 담근 나무. 배가 다니는 물 안의 것은 cfg.block 과 맞아야 해서 자리를 정해 두고, 그 너머만 흩어 심는다
    for (const [i, [x, z, s]] of (cfg.wade || []).entries()) { main[i % main.length].list.push({ x, y: -.08, z, s, h: 1.08, ry: i * 1.7, c: tint(1) }); room(x, z, 5.4); }
    for (let i = 0, n = 0; cfg.wade && i < 600 && n < (low ? 5 : 13); i++) {
      const x = (rnd() < .5 ? -1 : 1) * span(9, 44), z = span(-54, -11), s = span(1.5, 2.5);
      if (height(x, z) > -.2 || (z > -36 && Math.abs(x) < 31) || !room(x, z, 5.4)) continue;
      pick(main).list.push({ x, y: -.08, z, s, h: span(.95, 1.2), ry: rnd() * 7, c: tint(span(.86, 1.05)) }); n++;
    }
    for (let i = 0; i < 9000; i++) {
      const x = span(-94, 94), z = span(-70, 76), y = height(x, z), dist = Math.hypot(x, z), near_ = dist < reach;
      if (y < .22 || (near_ ? close > cfg.trees * (low ? .24 : .5) : away > cfg.trees * (low ? .8 : 2))) continue;
      if (!(Math.abs(x) > 22 + rnd() * 3 || z > (cfg.beach ? 22 : 19) + rnd() * 4 || (cfg.farBank && z < -40))) continue;
      if (near(x, z, cfg.cabin, 6) || near(x, z, cfg.lighthouse, 9) || (cfg.bridge && Math.abs(x - 40) < 3.4 && z < 0)) continue;
      const grove = noise(x * .052 + seed, z * .052) * .64 + noise(x * .15, z * .15 + 9) * .36;
      if (rnd() > step(.36, .56, grove) * .95 + .05) continue;
      const s = (span(.8, 1.3) + grove * .5 + (rnd() < .08 ? .4 : 0)) * scale;
      if (!room(x, z, 1.9 * s)) continue;
      const want = rnd() < .5 ? noise(x * .08 + 40, z * .08 + seed) * .999 : rnd();
      if (near_) { let v = want, k = kinds[0]; for (const o of kinds) if (!o.bush && (v -= o.share / kinds.total) <= 0) { k = o; break; } k.list.push({ x, y: y - .15, z, s, h: span(.9, 1.25), ry: rnd() * 7, c: tint(span(.88, 1.1), span(.92, 1.06), span(.84, 1)) }); close++; edgeTrees.push([x, z]); }
      else { board(x, y, z, s * 1.12, span(.95, 1.2), tall[Math.floor(want * tall.length)], span(.8, 1.05)); away++; }
    }
    if (low_.length) for (let i = 0; i < cfg.trees * (low ? .4 : 1.1); i++) { const x = span(-90, 90), z = span(-70, 70), y = height(x, z); if (y > .24 && Math.hypot(x, z) > reach && noise(x * .052 + seed, z * .052) > .4) board(x, y, z, span(.35, .8), 1, pick(low_), span(.75, 1)); }
    if (stand.size) { const m = new THREE.Mesh(stand.done(), card(trees)); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); }
    const trunk = P.sway(.02, 1.2), leaf = low ? null : P.leafy(.02, 1.2);
    for (const k of kinds) {
      if (k.bush) continue;
      if (!k.list.length) { k.near.core.dispose(); if (k.near.leaves) k.near.leaves.dispose(); continue; }
      scene.add(P.forest(k.near.core, trunk, k.list, !low));
      if (k.near.leaves) scene.add(P.forest(k.near.leaves, leaf, k.list, false, { order: 1 })); // 잎은 안쪽 덩어리 다음에 그려서 가려진 잎을 건너뛴다
    }

    // 덤불: 숲 가장자리에
    const bushes = [];
    for (let i = 0; i < 700 && bushes.length < (low ? 50 : 110); i++) {
      const t = pick(edgeTrees.length ? edgeTrees : [[30, 10]]), x = t[0] + span(-3.4, 3.4), z = t[1] + span(-3.4, 3.4), y = height(x, z);
      if (y < .2 || (Math.abs(x) < 15 && z < 18) || near(x, z, cfg.cabin, 4)) continue;
      bushes.push({ x, y: y - .08, z, s: span(.55, 1.35), ry: rnd() * 7, c: tint(span(.85, 1.1), span(.9, 1.06), span(.8, 1)) });
    }
    const shrub = kinds.find(k => k.bush);
    if (shrub && bushes.length) { scene.add(P.forest(shrub.near.core, trunk, bushes, !low)); if (shrub.near.leaves) scene.add(P.forest(shrub.near.leaves, P.leafy(.03, .1), bushes, false, { order: 1 })); }

    // 바위: 물가를 따라 몇 군데에 큰 것과 작은 것이 모여 있다
    const rocks = [], pebbles = [], stone = v => (cfg.snow ? tint(v * .98, v * 1.02, v * 1.1) : tint(v * dim, v * .985 * dim, v * .95 * dim)), dim = cfg.stone || 1;
    const heapRocks = (x, z, n, big, wide) => { for (let i = 0; i < n; i++) { const r = i ? wide * (.4 + rnd()) : 0, a = rnd() * 7, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * .7, s = big * (i ? .18 + rnd() * .5 : 1); if (Math.abs(px - D.x) < 1.9 && pz < 0 && pz > -14) continue; rocks.push({ x: px, y: Math.max(height(px, pz), -.5) + s * .06, z: pz, s, h: span(.8, 1.1), ry: rnd() * 7, rx: span(-.15, .15), c: stone(span(.82, 1.08)) }); } };
    for (let i = 0; i < 15; i++) { const s = rnd() < .5 ? -1 : 1, x = s * span(13, 30); heapRocks(x, bankZ(x) + span(-1, .5), 5, span(.45, .95), 1.5); }
    if (!cfg.beach) for (let i = 0; i < 26; i++) { const s = i % 2 ? -1 : 1, z = -5 - i / 26 * 66 + span(-2, 2); heapRocks(bankX(s, z) - s * span(-.5, 1), z, 5, span(.6, 1.5), 2.4); }
    if (cfg.farBank) for (let i = 0; i < 40; i++) { const x = span(-48, 48); heapRocks(x, bankFar(x) + span(.2, 1), 5, span(.35, 1.25), 1.7); }
    for (const [x, d, n, big] of [[-7.6, .15, 6, .34], [-2.7, .5, 4, .17], [2.5, .3, 5, .26], [8.6, .2, 5, .42], [-12, .1, 5, .5]]) heapRocks(x, bankZ(x) + d, n, big, .7);
    put(P.rock(), P.lit(), rocks, !low);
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
      const clump = (x, z, n) => { for (let k = 0; k < n; k++) { const px = x + span(-1.3, 1.3), pz = z + span(-.8, .8), y = height(px, pz); if (y > .16 || y < -.75 || Math.abs(px - D.x) < 2.6) continue; tails.push({ x: px, y: Math.min(y, 0) - .05, z: pz, s: span(.8, 1.2), ry: rnd() * 7, c: tint(span(.85, 1.15), span(.9, 1.1), span(.8, 1)) }); } };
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

    // 풀: 풀밭 전체에 짧은 풀, 군데군데 키 큰 포기
    const grass = [], clumps = [], sand = sandOf(cfg, LAND), dry = cfg.tuft && cfg.tuft.map(c => tone(c)), fireplace = [-6.5, 3];
    const total = (low ? 2700 : best ? 21000 : 11500) * (cfg.snow ? .16 : cfg.cave ? 0 : cfg.barren ? .1 : 1);
    for (let i = 0; i < total; i++) {
      const u = span(-1, 1), x = u * (9 + 22 * Math.abs(u)), z = -2.9 + Math.pow(rnd(), 1.25) * 29, y = height(x, z), bare = sand(x, z, y);
      if (y < .2 || bare > .5 || near(x, z, fireplace, 1.5)) continue;
      const thick = noise(x * .62 + 11, z * .62), lush = noise(x * .19, z * .19 + 31);
      if (rnd() > .35 + thick * 1.1 - (cfg.beach ? .5 : 0) || (cfg.snow && thick < .55)) continue;
      const c = dry ? pick(dry) : hue(x, z, y), v = span(.88, 1.16), w = (rnd() - .4) * .22;
      grass.push({ x, y: y - .012, z, s: (.085 + thick * .1 + lush * .07 + rnd() * .04) * (1 - bare * .7), h: span(.85, 1.25), ry: rnd() * 7, c: tint(c[0] * v * (1 + w), c[1] * v, c[2] * v * (1 - w * .6)) });
    }
    for (let i = 0; i < (cfg.cave ? 0 : low ? 90 : 330); i++) {
      const shore_ = i % 3 === 0, over = cfg.farBank && i % 4 === 1, x = shore_ ? span(-26, 26) : over ? span(-46, 46) : span(-27, 27), z = shore_ ? bankZ(x) + span(1, 2.4) : over ? bankFar(x) - rnd() * 2.6 : span(-1, 24), y = height(x, z);
      if (y < .16 || Math.abs(x - trail(z)) < 1.3 || near(x, z, fireplace, 2) || (cfg.beach && z < 6) || (Math.abs(x - D.x) < 1.7 && z < 0) || ((cfg.snow || cfg.barren) && rnd() < .6)) continue;
      const c = dry ? pick(dry) : hue(x, z, y), n = 2 + Math.floor(rnd() * 4), start = Math.abs(x) < 12 && z < 2.5 ? .62 : 1; // 시작하는 자리의 풀은 물을 가리지 않게 낮게
      for (let k = 0; k < n; k++) { const v = span(.8, 1.05); clumps.push({ x: x + span(-.4, .4), y: y - .02, z: z + span(-.3, .3), s: span(.3, .62) * start, h: span(.9, 1.2), ry: rnd() * 7, c: tint(c[0] * v * 1.08, c[1] * v, c[2] * v * .82) }); }
    }
    if (cfg.cave) for (const list of [grass, clumps]) list.push({ x: 0, y: -9, z: 0, s: .01, c: tint(1) }); // 풀이 없는 곳
    const lawn = meadow(tussock(rnd, { blades: low ? 7 : 9, wide: .05, spread: .55, arch: .75 }), blade(eye), grass, 5, 34);
    const wild = meadow(tussock(rnd, { blades: low ? 9 : 16, wide: .02, spread: .16, arch: .7 }), blade(eye, true), clumps, 11, 60);
    scene.add(lawn, wild);
    hide.push(lawn, wild);

    // 들꽃: 같은 꽃끼리 모여 핀다
    const flowers = [];
    if (!cfg.snow && !cfg.barren) for (let i = 0; i < (low ? 16 : 34); i++) {
      const cx = i < 7 ? span(-12, 4) : span(-24, 24), cz = i < 7 ? span(-1.3, 2.6) : span(-1, 24), c = pick(['#fbf6e8', '#f3d04e', '#ee8fb0', '#a993e0', '#fbf6e8']);
      for (let k = 0, n = 5 + rnd() * 9; k < n; k++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 1.2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = height(x, z); if (y > .2 && sand(x, z, y) < .42 && !(cfg.beach && z < 14)) flowers.push({ x, y, z, s: span(.55, .95), ry: rnd() * 7, c }); }
    }
    if (flowers.length) for (const m of [put(P.flower(), P.sway(.3, 0), flowers), put(P.stem(), P.sway(.3, 0), flowers.map(f => Object.assign({}, f, { c: null })))]) hide.push(m);

    // 땅에 떨어진 것들
    const wood = [], bits = [], leaves = [];
    if (!cfg.snow) {
      const logs = [[-4.9, 1, 1.05, .35], [10.8, .7, 1.25, -.5], [-14.6, .8, 1.4, .2]];
      put(driftwood(), P.lit(), logs.map(([x, d, s, ry]) => { const z = bankZ(x) + d; return { x, y: height(x, z) - .02, z, s, ry, c: tint(cfg.barren ? .3 : 1) }; }), !low);
      for (let i = 0; i < (low ? 24 : 70); i++) { const x = span(-20, 20), z = span(-2.6, 14), y = height(x, z); if (y > .1) bits.push({ x, y: y + .004, z, s: span(.1, .36), ry: rnd() * 7, c: tint(span(.8, 1.2) * (cfg.barren ? .45 : 1)) }); }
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
    if (cfg.stacks) islets({ scene, cfg, rnd, low, lamp, trees, card, crag, canopy });
    return { hide, thin: at => { lawn.userData.thin(at); wild.userData.thin(at); } };
  }

  // 얕은 바닥의 산호밭: 가지·부채·뇌·탁자 모양이 무리 지어 자란다
  function corals({ low, rnd, height, put, tint }) {
    const P = Props, D = Controls.DOCK, rand = P.dice(53), PALE = '#f0e4d0', DARK = '#b9a68e', mold = (l, y1) => P.shade(P.merge(l, true), -.05, y1, .5, 1.18);
    // 가지 산호: 끝이 갈라지며 하얗게 자란다
    const branch = () => { const l = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, k = .1 + Math.sqrt(i / 11) * .42, x = Math.cos(a) * k, z = Math.sin(a) * k, y = .62 - k * .5 + rand() * .16; l.push(...P.limb([x * .2, 0, z * .2], [x, y, z], .055, .04, DARK, 6)); for (let q = 0; q < 3; q++) { const b = a + q * 2.1, t = [x + Math.cos(b) * .12, y + .14 + rand() * .1, z + Math.sin(b) * .12]; l.push(P.limb([x, y, z], t, .036, .022, PALE, 5)[0], P.part(P.ball(.023, 5, 4), '#ffffff', ...t)); } } return mold(l, .8); };
    const brain = () => mold([P.part(P.clump(.42, 2, 3), PALE, 0, .14, 0, 0, 0, 0, 1.1, .85, 1), P.part(P.clump(.26, 5, 2), PALE, .44, .06, .16), P.part(P.clump(.2, 8, 2), PALE, -.34, .05, .3)], .5);
    // 탁자 산호: 가장자리가 들쭉날쭉한 접시가 층층이
    const table = () => { const plate = (r, x, y, z, s) => { const g = new THREE.CylinderGeometry(r, r * .35, .1, 22, 2), a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const b = Math.atan2(a[i], a[i + 2]), q = Math.hypot(a[i], a[i + 2]) / r, w = 1 + q * (.14 * Math.sin(b * 3 + s) + .1 * Math.sin(b * 7 + s * 2)); a[i] *= w; a[i + 2] *= w; a[i + 1] += q * q * .07; } g.computeVertexNormals(); return P.part(g, PALE, x, y, z); }; return mold([P.part(P.cyl(.07, .15, .5, 7), DARK, 0, .16), plate(.46, 0, .3, 0, 1), plate(.32, .2, .46, .1, 3), plate(.2, -.12, .58, -.08, 5)], .62); };
    const fan = () => { const l = []; for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2, y = .85 - Math.abs(a) * .22; l.push(P.limb([0, 0, 0], [Math.sin(a) * y * .55, Math.cos(a) * y * .55, .02], .04, .03, DARK, 5)[0], P.limb([Math.sin(a) * y * .5, Math.cos(a) * y * .5, .02], [Math.sin(a * 1.08) * y, Math.cos(a * 1.08) * y, 0], .032, .012, PALE, 5)[0]); } for (const r of [.35, .5, .63, .74]) l.push(P.part(new THREE.TorusGeometry(r, .012, 4, 14, 2.1), PALE, 0, 0, 0, 0, 0, PI / 2 - 1.05)); return mold(l, .8); };
    const INK = [['#f0705a', '#f29a45', '#e8789c', '#eec85a'], ['#d8b04a', '#6fae7c', '#d87a5e'], ['#c08a52', '#78a88a', '#cc7a5c'], ['#c84f8a', '#e2543f', '#9a66c4']];
    const lots = [[], [], [], []], beds = [[-3.2, -6.6], [1.2, -7.4], [-7.4, -7], [3.1, -9.6], [8.6, -7.4], [-11.5, -8.4], [-5, -11], [12.4, -9.4], [.6, -13.4], [8.2, -12.6], [-15.5, -7.6], [17, -8], [-10, -13], [-1.6, -17], [5, -16.5]];
    for (const [bx, bz] of beds) for (let i = 0; i < (low ? 10 : 24); i++) {
      const a = rnd() * 7, r = Math.pow(rnd(), .7) * 2.2, x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r * .8, y = height(x, z), q = rnd();
      if (y > -.7 || Math.abs(x - D.x) < .3) continue;
      const kind = q < .42 ? 0 : q < .72 ? 1 : q < .82 ? 2 : 3, ink = INK[kind];
      lots[kind].push({ x, y: y - .05, z, s: Math.min(-y * .95, .5 + rnd() * .8 * (1.2 - r / 2.6)), ry: rnd() * 7, c: tint(1).set(ink[Math.floor(noise(bx * .7 + i * .13, bz) * ink.length * .999)]).multiplyScalar(1.05 + rnd() * .35) });
    }
    [branch(), brain(), table(), fan()].forEach((g, i) => put(g, P.lit(), lots[i], false));
  }

  // 바다에 솟은 절벽 바위와 야자수가 선 작은 모래섬
  function islets({ scene, cfg, rnd, low, lamp, trees, card, crag, canopy }) {
    const P = Props, stand = deck(), tall = trees.cells.filter(c => !c.kind.bush), bush = trees.cells.filter(c => c.kind.bush), ink = paint(lamp), S = low ? 28 : 56, R = low ? 14 : 30;
    const cliff = paint(lamp, { crag, canopy: { value: canopy.texture }, rock: color('#c2b597'), snowTone: color('#ffffff'), snowLine: { value: 999 }, woodLine: { value: 14 } }, { defines: { ROCKY: 1, CLOSE: 1 } });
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
        return [X + u * r + up_ * wide * .2 * Math.sin(seed * 2), high * (up_ * mix(peak, .95, crown) + crown * .06) - .8, Z + v * r];
      };
      mold(at, (q, k, i) => { const streak = noise(i * .8 + seed, q[1] * .06), v = 1.08 - clamp(streak * .9 - .3, 0, .5) - step(1.6, .2, q[1]) * .3; return [v, v * .985, v * .95]; }, cliff);
      for (let i = 0; i < (low ? 8 : 18); i++) { const a = rnd() * 7, k = .8 + rnd() * .18, [x, y, z] = at(a, k); plant(x, y, z, .75 + rnd() * .8, rnd() < .45 ? tall : bush); }
    }
    for (const [deg, far, long] of cfg.cays) {
      const t = deg * PI / 180, X = Math.sin(t) * far, Z = -Math.cos(t) * far, top = (x, z) => 1.5 * (1 - x * x - z * z) - .25;
      mold((a, k) => { const r = (1 - k) * (.86 + noise(Math.cos(a) * 1.5 + far, Math.sin(a) * 1.5) * .3); return [X + Math.cos(a) * r * long, top(Math.cos(a) * (1 - k), Math.sin(a) * (1 - k)), Z + Math.sin(a) * r * long * .5]; }, q => blend(sand, turf, step(.7, 1, q[1])).map(v => v * .95), ink);
      for (let i = 0; i < 9; i++) { const a = rnd() * 7, r = rnd() * .5, x = Math.cos(a) * r, z = Math.sin(a) * r; plant(X + x * long, top(x, z), Z + z * long * .5, 1.1 + rnd() * .7, i < 6 ? tall : bush); }
    }
    const m = new THREE.Mesh(stand.done(), card(trees)); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
  }

  // 모래가 드러난 정도 0~1. 땅의 무늬와 풀 심는 자리가 같은 것을 쓴다
  const sandOf = (cfg, LAND) => (x, z, y) => {
    const tongue = (noise(x * .42 + 30, 1.5) - .5) * 1.9 + (noise(x * 1.7, 8.5) - .5) * .6; // 풀밭이 물가로 혀처럼 나온다
    let s = y < LAND + .3 ? Math.max(1 - clamp((z + tongue + 2.05) / 1.1, 0, 1), y < LAND - .05 ? 1 : 0) : 0;
    if (cfg.beach && y < 2.4) s = Math.max(s, 1 - clamp((z - 12) / 4, 0, 1));
    if (cfg.barren) s = Math.max(s, step(.34, .5, noise(x * .13 + 3, z * .13 + 50) * .7 + noise(x * .5, z * .5) * .3));
    if (z < 24 && z > -3) s = Math.max(s, .82 * (1 - clamp((Math.abs(x - trail(z)) - .28 - noise(z * .7, 4) * .3) / .95, 0, 1)));
    return s;
  };

  // 불탄 나무: 잎 없이 뒤틀린 가지만 남았다
  function deadTree(seed) {
    const h = heap(), rand = Props.dice(seed), low = tone('#221d1b'), high = tone('#5d5049');
    const grow = (from, yaw, up, len, r, deep) => {
      const pts = [[...from, r]];
      let [x, y, z] = from;
      for (let i = 1; i <= 3; i++) { yaw += (rand() - .5) * .9; up += (rand() - .4) * .35; const l = len / 3; x += Math.cos(yaw) * Math.cos(up) * l; z += Math.sin(yaw) * Math.cos(up) * l; y += Math.sin(up) * l; pts.push([x, y, z, r * (1 - i * .27)]); }
      stick(h, pts, low, high, deep ? 4 : 5);
      if (deep < 2) for (let i = 0; i < 3 - deep; i++) { const q = pts[1 + i % 3]; grow(q.slice(0, 3), yaw + (rand() - .5) * 2.6, up * .8 + rand() * .5 - .1, len * .62, q[3] * .72, deep + 1); }
    };
    const pts = [[0, -.1, 0, .2], [.05, .9, .04, .14], [-.1, 1.8, .1, .11], [.08, 2.7, .02, .075], [.02, 3.5, -.08, .03]];
    stick(h, pts, low, high, 7);
    for (let i = 0; i < 7; i++) { const t = 1.1 + i * .33, q = pts[Math.min(3, Math.floor(t / .9))]; grow([q[0], t, q[2]], i * 2.4 + rand(), .35 + rand() * .5, 1.5 - i * .13, .07 - i * .005, 0); }
    return h.done();
  }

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
    const hole = shell(-.2, 1.04), wide = 11.5, INK = ['#2fc4ff', '#4d86ff', '#9a5cff', '#cf62f2', '#36e6cf'].map(c => new THREE.Color(c)), gems = [], deep = [], lights = [], up = v3(0, 1, 0);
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

  // 이 장소의 나무들. leafy 는 사진 찍을 잎 달린 모양, near 는 가까이 심는 모양
  function species(cfg, low) {
    const P = Props, birch = cfg.far.birch || 0, list = [], add = (leafy, plain, share, mean, more) => list.push(Object.assign({ core: leafy.core, leaves: leafy.leaves, near: low ? { core: plain() } : leafy, share, mean, list: [] }, more));
    if (cfg.dead) {
      const none = () => shape({ position: Array(9).fill(0), normal: Array(9).fill(0), color: Array(9).fill(0), uv: Array(6).fill(0) });
      for (const seed of [11, 29, 47]) { const core = deadTree(seed); list.push({ core, leaves: none(), near: { core: core.clone() }, share: 1 / 3, mean: '#3a322e', list: [] }); }
      list.total = 1;
      return list;
    }
    if (cfg.mires) for (const [i, c] of cfg.mires.entries()) add(P.mireLeaf(...c, 5 + i * 9), () => P.mireTree(...c), 1 / cfg.mires.length, c[0]);
    else if (cfg.palms) for (const [i, c] of cfg.palms.entries()) add(P.palmLeaf(...c, 7 + i * 13), () => P.palmTree(...c, 7 + i * 13), 1 / cfg.palms.length, c[0]);
    else cfg.pines.forEach(c => add(P.pineLeaf(...c, cfg.snow), () => P.pine(...c, cfg.snow), cfg.pineShare * (1 - birch) / cfg.pines.length, c[1]));
    if (!cfg.palms && !cfg.mires && cfg.pineShare < 1) cfg.leaves.forEach((c, i) => add(P.broadLeaf(...c, 5 + i * 11), () => P.broad(...c), (1 - cfg.pineShare) * (1 - birch) / cfg.leaves.length, c[0]));
    if (birch) add(P.birchLeaf(...cfg.far.birchTone), () => P.birch(...cfg.far.birchTone), birch, cfg.far.birchTone[0]);
    const shrub = [cfg.leaves[0][0], cfg.snow ? '#6f8f84' : cfg.grass[1]];
    add(P.bushLeaf(...shrub), () => P.bush(...shrub), .1, shrub[0], { bush: true });
    list.total = list.reduce((s, k) => s + (k.bush ? 0 : k.share), 0);
    return list;
  }

  function create(o) {
    const { renderer, scene, cfg, sky, rnd, low } = o, lamp = lamps(sky), f = cfg.far, eye = { value: new THREE.Vector3() }, heat = { value: 0 }, kinds = species(cfg, low), trees = album(renderer, kinds, rnd, low), prints_ = [trees];
    const card = t => paint(lamp, { map: { value: t.map.texture }, bump: { value: t.bump.texture } }, { defines: { CARD: 1 }, side: THREE.DoubleSide });
    const name = low ? 'low' : 'high', same = prints[name] || (prints[name] = { turf: { value: printTurf(renderer, low) }, beach: { value: printTile(renderer, BEACH, low) }, crag: { value: printTile(renderer, CRAG, low) } });
    const all = Object.assign({ lamp, eye, heat, kinds, trees, card, canopy: printCanopy(renderer, trees, rnd, low) }, same, o), wet = ground(all);
    if (f.shore) prints_.push(shore(all));
    if (!cfg.cave) scene.add(mountains(all, f, f.seed || 0));
    const near = plants(all), cave = cfg.cave && cavern(all);
    if (cave) near.hide.push(...cave.hide);
    for (const k of kinds) { k.core.dispose(); k.leaves.dispose(); } // 사진을 찍느라 올린 원본. 심은 나무는 꼭짓점을 다시 올려 쓴다
    return {
      cave, hide: near.hide, // 물에 비치지 않아도 되는 것
      update(env, camera) {
        lamp.sunLight.value.copy(env.sunColor).multiplyScalar(env.sunInt);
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
        eye.value.copy(camera.position);
        near.thin(camera.position);
      },
      dispose() { all.canopy.dispose(); for (const p of prints_) { p.map.dispose(); p.bump.dispose(); } }
    };
  }

  root.Scenery = { create };
})(this);
