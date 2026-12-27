// 하늘: 시각과 날씨에 따라 색·해·달·구름·별이 바뀌고, 그에 맞는 빛 값을 돌려준다.
(function (root) {
  'use strict';
  // [시각, 하늘 꼭대기, 가운데, 해 쪽 지평선, 반대쪽 지평선, 해·달 빛, 세기, 위에서 오는 빛, 바닥 반사광, 세기, 별]
  const KEYS = [
    [0, '#071230', '#12264f', '#2c4675', '#233a66', '#b4c8f4', .46, '#5f7ab8', '#232c3e', .74, 1],
    [4.4, '#0a1838', '#1a2f5c', '#3d4f7c', '#2a3d6a', '#b4c8f4', .38, '#5f78b2', '#242c3c', .72, .9],
    [5.4, '#28437f', '#6f78aa', '#e8a58c', '#7d86b4', '#ffc9a0', .3, '#8f9cc8', '#443f46', .72, .3],
    [6.2, '#4672b6', '#a7a9d2', '#ffc794', '#bdb4d4', '#ffd09c', .62, '#b2bcdc', '#5c5550', .7, 0],
    [7.6, '#3a7ac6', '#8dbce6', '#ffe9ca', '#cfdfec', '#ffe6bf', .8, '#c8daf0', '#6e6954', .7, 0],
    [12, '#1f63b8', '#5da2de', '#cde7f3', '#bcdcee', '#fff5e2', .9, '#cfe3fa', '#7c7862', .68, 0],
    [15.5, '#2866b4', '#70a8dc', '#e4ebdf', '#c4dbea', '#ffeecd', .86, '#cddff4', '#7a725c', .68, 0],
    [17.4, '#3664ac', '#98abd6', '#ffdb9c', '#cdc6d6', '#ffcf8c', .84, '#bcc3de', '#6e5f4e', .68, 0],
    [18.6, '#34549c', '#a488b8', '#ffbc6c', '#a892ba', '#ffb46c', .74, '#a6a8ce', '#5a4c44', .68, 0],
    [19.4, '#263f80', '#8468a6', '#ff9a5a', '#7a72a8', '#ff9f66', .5, '#8088bc', '#423c42', .68, .15],
    [20.2, '#132652', '#40508c', '#a07088', '#3e4c80', '#c9b8d8', .16, '#5e74ae', '#2a3040', .7, .6],
    [21, '#071230', '#12264f', '#2c4675', '#233a66', '#b4c8f4', .46, '#5f7ab8', '#232c3e', .74, 1],
    [24, '#071230', '#12264f', '#2c4675', '#233a66', '#b4c8f4', .46, '#5f7ab8', '#232c3e', .74, 1]
  ];
  // [구름 양, 두께, 회색으로 섞는 정도, 해 세기, 안개 시작, 안개 끝, 밝기, 지평선 안개, 비, 눈]
  const WEATHER = {
    clear: [.46, 1, 0, 1, 80, 420, 1, 0, 0, 0],
    cloudy: [.72, 1.1, .36, .66, 64, 340, .97, .12, 0, 0],
    rain: [.84, 1.5, .62, .36, 26, 200, .82, .4, 1, 0],
    fog: [.5, .7, .5, .5, 8, 125, 1, 1, 0, 0],
    snow: [.86, 1.2, .42, .52, 16, 160, .98, .6, 0, 1]
  };

  // 물결과 땅의 잔무늬: 64칸짜리 부드러운 무늬. rg = 기울기, b = 값
  const GRAIN = `
    varying vec2 vUv;
    float hash(vec2 p) { p = mod(p, 64.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec2 p = vUv * 64.0, i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
      vec2 g = 6.0 * f * (1.0 - f) * vec2(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x));
      gl_FragColor = vec4(g * 0.25 + 0.5, mix(mix(a, b, u.x), mix(c, d, u.x), u.y), 1.0);
    }`;
  // 입체 잡음을 그림 한 장에서 꺼내는 밑그림: g 는 r 을 한 층 밀어 놓은 것이라 두 층을 한 번에 읽는다
  const LATTICE = `
    varying vec2 vUv;
    float hash(vec2 p) { p = mod(p, 256.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { vec2 i = floor(vUv * 256.0); gl_FragColor = vec4(hash(i), hash(i - vec2(37.0, 239.0)), 0.0, 1.0); }`;

  // 구름: 땅을 감싼 얇은 층을 따라가며 빛을 모은다. 비싸서 하늘 전체를 넓은 그림 한 장에 조금씩 나눠 굽는다
  const CLOUDS = `
    uniform sampler2D lattice;
    uniform vec3 sunDir, glow, shade, top;
    uniform float cover, thick, drift, grow;
    varying vec2 vUv;
    const float R = 150.0, LOW = 1.5, TALL = 1.7;
    float noise(vec3 x) {
      vec3 p = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      vec2 g = texture2DLodEXT(lattice, (p.xy + vec2(37.0, 239.0) * p.z + f.xy + 0.5) / 256.0, 0.0).yx;
      return mix(g.x, g.y, f.z);
    }
    float puff(vec3 x) { return abs(noise(x) * 2.0 - 1.0); }
    float reach(float y, float h) { float b = R * y; return sqrt(b * b + h * (2.0 * R + h)) - b; }
    // 뭉게구름 덩어리: 밑은 판판하고 위로 갈수록 좁아진다
    float mass(vec3 p, float h) {
      vec2 q = p.xz + vec2(drift, drift * 0.3);
      float m = noise(vec3(q * 0.23, 2.5 + grow)) * 0.6 + noise(vec3(q * 0.6, 9.5 - grow)) * 0.4;
      return (m - 0.5) * 2.6 + (cover - 0.5) * 2.0 - h * h * 1.15 - h * 0.35 - (1.0 - smoothstep(0.0, 0.07, h)) * 0.9 + 0.1;
    }
    float bumps(vec3 p) {
      vec3 q = p + vec3(drift, grow * 0.7, drift * 0.3);
      return puff(q * 1.15) * 0.48 + puff(q * 2.6 + 3.1) * 0.28 + puff(q * 5.7 + 7.7) * 0.16 + puff(q * 12.3 + 1.7) * 0.08;
    }
    float height(vec3 p) { return (length(p + vec3(0.0, R, 0.0)) - R - LOW) / TALL; }
    void main() {
      float y = vUv.y * (0.4 + 0.6 * vUv.y), a = (vUv.x - 0.5) * 6.2831853, flat_ = sqrt(max(0.0, 1.0 - y * y));
      vec3 d = vec3(sin(a) * flat_, y, -cos(a) * flat_);
      float t0 = reach(y, LOW), t1 = min(reach(y, LOW + TALL), t0 + 9.0), s = dot(d, sunDir);
      float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      float dt = (t1 - t0) / float(STEPS), t = t0 + dt * jitter, through = 1.0;
      vec3 light = vec3(0.0);
      // 해를 등지면 부드럽고 해 앞을 지나면 가장자리가 빛난다
      float beam = 0.72 + 0.5 * pow(max(s, 0.0), 6.0) + 1.1 * pow(max(s, 0.0), 60.0);
      for (int i = 0; i < STEPS; i++) {
        vec3 p = d * t;
        float h = height(p), m = mass(p, h);
        if (m > -0.32) {
          float n = clamp((m + (bumps(p) - 0.42) * 1.6) * 3.4, 0.0, 1.0);
          if (n > 0.004) {
            float block = 0.0, far = 0.12;
            for (int j = 0; j < 4; j++) {
              vec3 q = p + sunDir * far;
              float e = mass(q, height(q));
              block += clamp((e + (puff((q + vec3(drift, grow * 0.7, drift * 0.3)) * 1.15) - 0.42) * 0.8) * 2.0, 0.0, 1.0) * far * 0.8;
              far *= 1.75;
            }
            float lit = exp(-block * 3.4 * thick) * 0.72 + exp(-block * 0.8 * thick) * 0.28;
            vec3 c = glow * lit * beam + mix(shade * (0.78 + 0.5 * noise(vec3(p.xz * 0.9 + drift, 21.0))), top, smoothstep(0.0, 0.75, h)); // 밑면에도 얼룩이 있어야 흐린 하늘이 판때기 같지 않다
            float gone = exp(-n * dt * 7.0 * thick);
            light += c * through * (1.0 - gone);
            through *= gone;
            if (through < 0.02) break;
          }
        }
        t += dt;
      }
      float a_ = (1.0 - through) / 0.98;
      // 높은 하늘의 새털구름
      vec2 q = d.xz * reach(y, 5.2) + drift * 1.6;
      q += (vec2(noise(vec3(q * 0.17, 4.0)), noise(vec3(q * 0.17, 14.0))) - 0.5) * 5.0 + (vec2(noise(vec3(q * 0.7, 24.0)), noise(vec3(q * 0.7, 34.0))) - 0.5) * 0.7;
      // 결이 고르면 나이테처럼 보인다. 굵기와 짙기가 다른 결을 겹치고 군데군데만 남긴다
      float wisp = noise(vec3(q.x * 0.3, q.y * 1.1, 8.0)) * 0.46 + noise(vec3(q.x * 0.62, q.y * 2.7, 3.0)) * 0.3 + noise(vec3(q.x * 1.3, q.y * 6.4, 5.0)) * 0.14 + noise(vec3(q * 5.0, 11.0)) * 0.1;
      wisp = smoothstep(0.4, 0.86, wisp) * smoothstep(0.42, 0.78, noise(vec3(q * 0.19 + 7.0, 5.0)) + (cover - 0.5) * 0.12) * smoothstep(0.04, 0.3, y) * 0.5;
      vec3 thin = glow * (0.62 + 0.8 * pow(max(s, 0.0), 8.0)) + top * 0.5;
      float left = 1.0 - clamp(a_, 0.0, 1.0);
      light += thin * wisp * left;
      a_ = 1.0 - left * (1.0 - wisp);
      // 먼 구름은 하늘빛에 잠긴다
      float near = smoothstep(0.0, 0.03, y) * (1.0 - 0.55 * exp(-y * 14.0));
      gl_FragColor = vec4(light * near * 0.5 + (jitter - 0.5) / 255.0, a_ * near);
    }`;

  const grain = { value: null }, lattice = { value: null }, old = { value: null }, fresh = { value: null }, turn = { value: 1 };
  let painter = null;
  const quad = (fragmentShader, uniforms = {}, more) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial(Object.assign({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, uniforms, depthTest: false, depthWrite: false }, more)));
    m.frustumCulled = false;
    return m;
  };
  const eye = new THREE.Camera();

  function bake(renderer) {
    if (grain.value) return;
    grain.value = print(renderer, GRAIN, 1024, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    grain.value.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    lattice.value = print(renderer, LATTICE, 256, {});
    painter = clouds(renderer);
  }
  function print(renderer, fragmentShader, size, opts) {
    const target = new THREE.WebGLRenderTarget(size, size, Object.assign({ wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }, opts)), mesh = quad(fragmentShader);
    renderer.setRenderTarget(target);
    renderer.render(mesh, eye);
    renderer.setRenderTarget(null);
    mesh.geometry.dispose();
    mesh.material.dispose();
    return target.texture;
  }

  // 그림 세 장을 돌려 쓴다: 두 장은 겹쳐 보이며 서서히 바뀌고, 그동안 나머지 한 장을 세로로 조금씩 굽는다
  function clouds(renderer) {
    const u = {
      lattice, sunDir: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, top: { value: new THREE.Color() },
      cover: { value: .4 }, thick: { value: 1 }, drift: { value: 0 }, grow: { value: 0 }
    };
    let panes = [], mesh = null, parts = 48, at = 0, rough = null;
    function size(low) {
      if (low === rough) return;
      rough = low;
      for (const p of panes) p.dispose();
      if (mesh) mesh.material.dispose();
      const w = low ? 1024 : 2048;
      panes = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(w, w / 4, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }));
      mesh = quad(CLOUDS, u, { defines: { STEPS: low ? 28 : 64 }, extensions: { shaderTextureLOD: true } });
    }
    function paint(pane, from, to) {
      const w = pane.width;
      pane.scissorTest = true;
      pane.scissor.set(Math.floor(from * w), 0, Math.ceil(to * w) - Math.floor(from * w), pane.height);
      renderer.setRenderTarget(pane);
      renderer.render(mesh, eye);
      renderer.setRenderTarget(null);
    }
    const take = (s, time) => {
      u.sunDir.value.copy(s.disc); u.glow.value.copy(s.glow); u.shade.value.copy(s.shade); u.top.value.copy(s.top);
      u.cover.value = s.cover; u.thick.value = s.thick; u.drift.value = time * .006 % 256; u.grow.value = time * .004 % 256;
    };
    return {
      // 장소를 옮기거나 하늘이 확 바뀌면 한 번에 다 굽는다
      whole(low, s, time) {
        size(low);
        take(s, time);
        paint(panes[0], 0, 1);
        old.value = fresh.value = panes[0].texture;
        panes = [panes[1], panes[2], panes[0]];
        at = 0; turn.value = 1;
      },
      some(s, time) {
        if (!at) take(s, time);
        paint(panes[0], at / parts, (at + 1) / parts);
        at++;
        turn.value = at / parts;
        if (at < parts) return;
        at = 0;
        old.value = fresh.value; fresh.value = panes[0].texture;
        panes = [panes[1], panes[2], panes[0]];
        turn.value = 0;
      }
    };
  }

  // 그 방향의 하늘빛. 산과 숲과 물도 같은 식을 써서 먼 것이 하늘에 녹아든다. haze 는 비와 안개에 잠긴 빛
  const AIR = `
    uniform vec3 zenith, middle, horizon, away, sunDir, murk;
    uniform float dim;
    vec3 air(vec3 d) {
      float y = max(d.y, 0.0), side = dot(normalize(d.xz + 0.0001), normalize(sunDir.xz + 0.0001)) * 0.5 + 0.5;
      vec3 c = mix(mix(away, horizon, side * side * (3.0 - 2.0 * side)), middle, 1.0 - exp(-y * 6.5));
      return mix(c, zenith, smoothstep(0.1, 0.8, y));
    }
    float soak(float y) { return dim * exp(-y * mix(3.6, 1.3, dim * dim)); }
    vec3 haze(vec3 d) { return mix(air(d), murk, soak(max(d.y, 0.0))); }`;
  const VERT = `varying vec3 vDir;
    void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG = `
    uniform vec3 sunColor, wash;
    uniform sampler2D old, fresh, grain;
    uniform float turn, time, stars, moon, blaze, aurora;
    varying vec3 vDir;
    ${AIR}
    float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec2 p) { return texture2D(grain, p / 64.0).b; }
    // 오로라 커튼 한 장: 밑단은 또렷하고 위로 길게 번지며, 세로 결이 흔들린다
    float veil(vec2 dir, float y, float low, float k) {
      float fold = noise(dir * 2.2 + vec2(k * 7.0 + time * 0.021, k * 3.0 - time * 0.017));
      float base = low + (fold - 0.5) * 0.42 + (noise(dir * 7.0 + k * 11.0 + time * 0.05) - 0.5) * 0.09;
      float up = y - base, ray = noise(dir * 46.0 + vec2(time * 0.22 + fold * 9.0, k * 5.0)) * 0.6 + noise(dir * 17.0 - time * 0.1 + k) * 0.6;
      float body = smoothstep(-0.018, 0.012, up) * exp(-max(up, 0.0) * mix(9.0, 3.6, ray));
      return body * (0.28 + ray * ray * 1.15) * smoothstep(0.2, 0.62, noise(dir * 1.3 + vec2(k * 4.0 - time * 0.012, k * 9.0)));
    }
    vec3 lights(vec3 d) {
      vec2 dir = normalize(d.xz + 0.0001);
      float y = d.y, a = veil(dir, y, 0.2, 1.0), b = veil(dir, y, 0.36, 2.3), c = veil(dir, y, 0.5, 3.7);
      vec3 low = vec3(0.1, 1.0, 0.52), mid = vec3(0.1, 0.72, 0.9), high = vec3(0.62, 0.24, 0.95);
      vec3 col = a * mix(low, mid, smoothstep(0.24, 0.56, y)) + b * mix(low * vec3(0.8, 0.9, 1.3), high, smoothstep(0.36, 0.74, y)) * 0.9 + c * mix(mid, high, smoothstep(0.45, 0.85, y)) * 0.75;
      return col * 0.7 * smoothstep(0.02, 0.12, y) * smoothstep(1.0, 0.7, y);
    }
    void main() {
      vec3 d = normalize(vDir);
      float y = max(d.y, 0.0), s = max(dot(d, sunDir), 0.0);
      vec3 col = air(d);
      vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, (sqrt(0.16 + 2.4 * y) - 0.4) / 1.2);
      // 넓은 그림을 늘려 쓰는 티가 안 나게 아주 조금 흩뜨린다
      uv += (vec2(noise(d.xz * 210.0 + y * 90.0), noise(d.zx * 190.0 - y * 110.0)) - 0.5) * vec2(0.0022, 0.0046);
      vec4 cloud = mix(texture2D(old, uv), texture2D(fresh, uv), turn);
      float open = 1.0 - cloud.a;
      // 해 둘레의 따뜻한 빛. 하얗게 타지 않게 하늘빛을 밀어내며 섞는다
      col = mix(col, sunColor * 1.08, (pow(s, 7.0) * 0.2 + pow(s, 64.0) * 0.3) * blaze);
      if (stars > 0.0 && d.y > 0.02) {
        vec3 g = d * 92.0, cell = floor(g);
        float h = hash(cell);
        if (h > 0.985 - 0.013 * stars) {
          vec3 spot = cell + 0.3 + 0.4 * vec3(hash(cell + 3.7), hash(cell + 9.1), hash(cell + 5.3));
          float big = hash(cell + 21.0); big = big * big * big;
          float m = smoothstep(0.11 + big * 0.13, 0.0, length(cross(spot, d)));
          col += mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.9, 0.76), hash(cell + 13.0)) * m * (0.5 + big * 1.7) * stars * (0.8 + 0.2 * sin(time * 2.4 + h * 900.0)) * smoothstep(0.02, 0.2, d.y);
        }
        // 은하수
        float band = dot(d, vec3(0.61, 0.52, 0.6)), milk = exp(-band * band * 22.0) * (noise(d.xy * 9.0 + d.z * 5.0) * 0.7 + noise(d.zy * 23.0 + d.x * 11.0) * 0.5 - 0.25);
        col += vec3(0.4, 0.44, 0.62) * max(milk, 0.0) * 0.55 * stars * smoothstep(0.05, 0.4, d.y);
      }
      if (aurora > 0.01 && d.y > 0.03) col += lights(d) * aurora;
      col += wash * exp(-y * 3.0);
      if (moon > 0.0) {
        vec3 side = normalize(cross(sunDir, vec3(0.0, 1.0, 0.0))), lift = cross(side, sunDir);
        vec2 q = vec2(dot(d, side), dot(d, lift)) / 0.038;
        float r = length(q), face = smoothstep(1.0, 0.95, r) * step(0.5, s);
        float sea = smoothstep(0.42, 0.66, noise(q * 1.25 + 7.3) * 0.7 + noise(q * 3.1 + 2.0) * 0.3);
        vec3 stone = vec3(1.02, 1.0, 0.93) * (1.0 - sea * 0.26) * (0.86 + 0.14 * sqrt(max(0.0, 1.0 - r * r)));
        col = mix(col, stone, face * moon * (0.3 + 0.7 * open));
        col += vec3(0.5, 0.6, 0.85) * (exp(-max(r - 1.0, 0.0) * 0.55) * 0.3 + exp(-r * 0.09) * 0.13) * moon * (1.0 - face);
      } else col = mix(col, sunColor * 1.35 + vec3(0.55, 0.42, 0.24), smoothstep(0.99958, 0.99972, s) * blaze);
      col = col * open + cloud.rgb * 2.0;
      col = mix(col, murk, soak(y));
      gl_FragColor = vec4(col, 1.0);
    }`;

  function at(hour) {
    let i = 1;
    while (i < KEYS.length - 1 && KEYS[i][0] < hour) i++;
    const a = KEYS[i - 1], b = KEYS[i], t = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
    return a.map((v, k) => (typeof v === 'number' ? v + (b[k] - v) * t : new THREE.Color(v).lerp(new THREE.Color(b[k]), t)));
  }

  const grey = (c, amount, bright) => {
    const l = (c.r * .3 + c.g * .55 + c.b * .15) * bright;
    return c.multiplyScalar(1 - amount).add(new THREE.Color(l * .97, l, l * 1.04).multiplyScalar(amount));
  };
  const WHITE = new THREE.Color('#ffffff');
  // 장소마다 다른 공기: 밝기는 그대로 두고 빛깔만 그쪽으로 옮긴다
  const HUE = new THREE.Color(), tinge = (c, [hue, day, dark], night) => c.lerp(HUE.set(hue).multiplyScalar(Math.max(c.r, c.g, c.b) * (night ? 1.15 : 1)), night ? dark : day);

  function create(quality, { snow, aurora, mood } = {}) {
    const color = () => ({ value: new THREE.Color() });
    const uniforms = {
      zenith: color(), middle: color(), horizon: color(), away: color(), sunColor: color(), sunDir: { value: new THREE.Vector3(0, 1, 0) }, murk: color(),
      old, fresh, turn, grain, time: { value: 0 }, stars: { value: 0 }, moon: { value: 0 }, blaze: { value: 1 }, dim: { value: 0 }, aurora: { value: 0 }, wash: { value: new THREE.Color(0, 0, 0) }
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 18),
      new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false }));
    dome.renderOrder = 10; // 맨 뒤지만 나중에 그려서 나무·산에 가린 곳은 계산하지 않는다
    dome.frustumCulled = false;

    const state = {
      light: new THREE.Vector3(), disc: new THREE.Vector3(), sunColor: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
      zenith: uniforms.zenith.value, horizon: uniforms.horizon.value, fog: new THREE.Color(),
      glow: new THREE.Color(), shade: new THREE.Color(), top: new THREE.Color(), cover: .4, thick: 1,
      sunInt: 1, hemiInt: 1, fogNear: 60, fogFar: 300, night: 0, rain: 0, snow: 0, dawn: 0, murk: 0
    };
    let now = null, was = 0, hourWas = 0;

    function update(hour, weather, camera, time) {
      if (snow && weather === 'rain') weather = 'snow'; // 설산에서는 비가 눈으로 온다
      // 날씨는 몇 초에 걸쳐 바뀐다
      const want = WEATHER[weather] || WEATHER.clear, first = !now;
      if (first) now = want.slice();
      else { const k = 1 - Math.exp(-Math.max(0, time - was) * .5); for (let i = 0; i < want.length; i++) now[i] += (want[i] - now[i]) * k; }
      let [cover, thick, mix, sunK, near, far, bright, murk, rain, flakes] = now;
      if (mood && mood.fog) { near = Math.min(near, mood.fog[0]); far = Math.min(far, mood.fog[1]); murk = Math.max(murk, mood.fog[2]); }
      if (mood && mood.cloud) { cover = Math.max(cover, mood.cloud[0]); thick = Math.max(thick, mood.cloud[1]); mix = Math.max(mix, mood.cloud[2]); sunK = Math.min(sunK, 1 - mood.cloud[2] * .7); } // 늘 구름 낀 곳
      const [, zenith, middle, horizon, away, sun, sunInt, hemiSky, hemiGround, hemiInt, stars] = at(hour);
      const night = hour >= 20.2 || hour < 5;
      if (mood) for (const [c, k] of [[zenith, 'zenith'], [middle, 'middle'], [horizon, 'horizon'], [away, 'away'], [hemiSky, 'shade']]) if (mood[k]) tinge(c, mood[k], night);
      const shady = mood && mood.dim && !night ? mood.dim : 1; // 낮에도 어둑한 곳
      if (shady < 1) for (const c of [zenith, middle, horizon, away, hemiSky]) c.multiplyScalar(shady);
      // 해는 물 쪽(-z) 하늘을 왼쪽에서 오른쪽으로 지난다. 밤에는 달이 뜬다
      const t = Math.max(0, Math.min(1, (hour - 5.1) / 14.9));
      if (night) state.disc.set(-.4, .31, -.82);
      else state.disc.set(.75 - 1.5 * t, Math.max(.015, Math.sin(t * Math.PI) * .72), -.68);
      state.disc.normalize();
      // 그림자가 너무 길어지지 않게 빛은 조금 높게
      state.light.copy(state.disc);
      state.light.y = Math.max(.34, state.light.y);
      state.light.normalize();

      const u = uniforms;
      u.zenith.value.copy(grey(zenith, mix, bright));
      u.middle.value.copy(grey(middle, mix * .95, bright));
      u.horizon.value.copy(grey(horizon, mix * .85, bright));
      u.away.value.copy(grey(away, mix * .9, bright));
      state.fog.copy(u.horizon.value).lerp(u.away.value, .55);
      if (murk > .01) for (const k of ['horizon', 'away']) u[k].value.lerp(state.fog, Math.min(1, murk));
      u.murk.value.copy(state.fog);
      u.dim.value = Math.min(1, murk);
      u.sunColor.value.copy(sun);
      u.sunDir.value.copy(state.disc);
      u.stars.value = stars * (1 - mix) * ((mood && mood.stars) || 1);
      u.moon.value = night ? Math.min(1, hour >= 20.2 ? (hour - 20.2) * 2 : (5 - hour) * 2) * (1 - mix * .7) : 0;
      u.blaze.value = (night ? .25 : 1) * sunK * sunK;
      u.time.value = time;
      u.aurora.value = aurora ? Math.min(1, stars * 1.15) * (1 - mix) * aurora : 0;
      dome.position.copy(camera.position);

      state.sunColor.copy(sun);
      state.sunInt = sunInt * sunK * shady;
      state.hemiSky.copy(grey(hemiSky, mix * .7, 1));
      state.hemiGround.copy(hemiGround);
      state.hemiInt = hemiInt * (night ? 1 + mix * .75 : 1 - rain * .08); // 비 오는 밤에도 발밑은 보이게
      state.fogNear = near;
      state.fogFar = far;
      state.night = night || stars > .5 ? 1 : hour > 18.6 || hour < 6 ? .6 : 0;
      state.rain = rain > .03 ? rain : 0;
      state.snow = flakes > .03 ? flakes : 0;
      state.murk = murk;
      state.dawn = Math.max(0, 1 - Math.abs(hour - 6.4) / 2.4);
      // 구름이 받는 빛: 해 빛깔, 그늘에 스미는 하늘빛
      const lum = night ? .5 : .2 + sunInt * .82;
      state.glow.copy(sun).lerp(WHITE, night ? 0 : .15).multiplyScalar(lum * (.35 + .65 * sunK));
      grey(state.shade.copy(u.away.value).lerp(u.middle.value, .3), .3, 1).multiplyScalar((night ? .62 : .66) * (1 - rain * .2));
      grey(state.top.copy(u.away.value).lerp(u.middle.value, .2), .3, 1).lerp(WHITE, night ? .06 : .2).multiplyScalar(night ? .8 : .76);
      state.cover = cover; state.thick = thick; state.grey = mix;
      if (first || Math.abs(hour - hourWas) > .5) painter.whole(quality === 'low', state, time);
      else painter.some(state, time);
      was = time; hourWas = hour;
      return state;
    }
    return { dome, update, state, uniforms, wash: uniforms.wash.value };
  }

  root.Sky = { create, bake, grain, AIR };
})(this);
