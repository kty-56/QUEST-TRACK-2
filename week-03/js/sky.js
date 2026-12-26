// 하늘: 시각과 날씨에 따라 색·해·달·구름·별이 바뀌고, 그에 맞는 빛 값을 돌려준다.
(function (root) {
  'use strict';
  // [시각, 하늘 위, 지평선, 해/달 빛, 세기, 위에서 오는 빛, 바닥 반사광, 세기, 별]
  const KEYS = [
    [0, '#06102a', '#1b2f55', '#a9c2f0', .34, '#4a63a0', '#1a2230', .62, 1],
    [4.6, '#0a1433', '#2a3a62', '#a9c2f0', .3, '#4a63a0', '#1a2230', .6, .9],
    [6, '#3f619c', '#f4a98a', '#ffb98a', .55, '#a3b0d2', '#544a44', .62, .1],
    [7.5, '#4a88c9', '#f5dcc0', '#ffe2b4', .72, '#c6d8ee', '#6c6652', .66, 0],
    [12, '#2f74c0', '#bfe0ee', '#fff3da', .82, '#d2e6ff', '#7a7560', .68, 0],
    [15.5, '#3a77bb', '#cfe2e6', '#ffe9c2', .8, '#cfe0f6', '#7a705a', .66, 0],
    [17.6, '#4a66a3', '#ffc27a', '#ffb065', .78, '#c2b2c4', '#6a5040', .62, 0],
    [19, '#343a73', '#f2826a', '#ff7a52', .5, '#8a7aa8', '#40343a', .6, .2],
    [20.4, '#0b1738', '#33406e', '#a9c2f0', .3, '#51679f', '#1c2432', .6, .9],
    [24, '#06102a', '#1b2f55', '#a9c2f0', .34, '#4a63a0', '#1a2230', .62, 1]
  ];
  // [구름 양, 회색으로 섞는 정도, 해 세기, 안개 시작, 안개 끝, 밝기]
  const WEATHER = {
    clear: [.34, 0, 1, 70, 330, 1],
    cloudy: [.78, .4, .62, 60, 300, .96],
    rain: [.97, .66, .34, 26, 190, .78],
    fog: [.6, .55, .45, 10, 85, .98],
    snow: [.9, .42, .5, 16, 150, .98]
  };

  // 구름 무늬: 한 번만 구워 두고 하늘은 꺼내 쓰기만 한다. 사방이 이어진다. r = 뭉게구름 덩어리, g = 가장자리의 잔결
  const BAKE = `
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p, float n) {
      vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(mix(hash(mod(i, n)), hash(mod(i + vec2(1.0, 0.0), n)), f.x), mix(hash(mod(i + vec2(0.0, 1.0), n)), hash(mod(i + vec2(1.0, 1.0), n)), f.x), f.y);
    }
    float puffs(vec2 p, float n) {
      vec2 i = floor(p), f = fract(p); float d = 1.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), c = mod(i + o, n), r = o + vec2(hash(c), hash(c + 57.0)) - f;
        d = min(d, dot(r, r));
      }
      return 1.0 - sqrt(d);
    }
    float fbm(vec2 p, float n) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p * n, n); n *= 2.0; a *= 0.5; } return v; }
    void main() {
      vec2 p = vUv + (vec2(fbm(vUv + 0.31, 5.0), fbm(vUv + 0.77, 5.0)) - 0.5) * 0.05;
      float billow = puffs(p * 9.0, 9.0) * 0.5 + puffs(p * 19.0, 19.0) * 0.3 + puffs(p * 41.0, 41.0) * 0.2;
      float shape = fbm(p, 4.0);
      gl_FragColor = vec4(clamp((shape * 0.62 + billow * 0.42 - 0.22) * 1.55, 0.0, 1.0), puffs(p * 23.0, 23.0) * 0.55 + fbm(p + 0.5, 31.0) * 0.45, 0.0, 1.0);
    }`;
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
  const clouds = { value: null }, grain = { value: null };
  function bake(renderer) {
    if (clouds.value) return;
    const size = renderer.capabilities.maxTextureSize >= 4096 ? 1024 : 512;
    clouds.value = print(renderer, BAKE, size);
    grain.value = print(renderer, GRAIN, 1024);
  }
  function print(renderer, fragmentShader, size) {
    const target = new THREE.WebGLRenderTarget(size, size, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false }));
    quad.frustumCulled = false;
    renderer.setRenderTarget(target);
    renderer.render(quad, new THREE.Camera());
    renderer.setRenderTarget(null);
    quad.geometry.dispose();
    quad.material.dispose();
    target.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return target.texture;
  }

  const VERT = `varying vec3 vDir;
    void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG = `
    uniform vec3 zenith, horizon, sunColor, sunDir, cloudColor;
    uniform vec3 wash;
    uniform sampler2D clouds;
    uniform float cover, time, stars, sunSize, detail, aurora;
    varying vec3 vDir;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    // 하늘 높이 깔린 구름. 큰 무늬를 다른 크기로 한 번 더 섞어 되풀이가 안 보이게 한다
    float high(vec2 uv) { return texture2D(clouds, uv).r * 0.72 + texture2D(clouds, uv * 0.37 + 0.41).r * 0.28; }
    // 지평선 위로 솟은 뭉게구름. 높이 올라갈수록 옅어진다
    float tower(vec2 q) { return texture2D(clouds, q * vec2(1.0, 0.85) + 0.13).r * 0.66 + texture2D(clouds, q * vec2(0.5, 0.3) + 0.6).r * 0.5 - max(q.y - 0.05, 0.0) * 1.25; }
    vec3 paint(float n, float toSun, float edge, float s) {
      float lit = clamp((n - toSun) * 3.2 + 0.68 - smoothstep(edge + 0.08, edge + 0.42, n) * 0.3, 0.0, 1.0);
      vec3 dark = mix(cloudColor * 0.7, zenith, 0.3), bright = cloudColor + sunColor * (0.1 + 0.5 * pow(s, 5.0));
      return mix(dark, bright, lit * lit * (3.0 - 2.0 * lit));
    }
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
      return col * 0.78 * smoothstep(0.02, 0.12, y) * smoothstep(1.0, 0.7, y);
    }
    void main() {
      vec3 d = normalize(vDir);
      float y = max(d.y, 0.0);
      vec3 col = mix(horizon, zenith, pow(y, 0.55));
      float s = max(dot(d, sunDir), 0.0);
      col += sunColor * (pow(s, 5.0) * 0.12 + pow(s, 48.0) * 0.2 + pow(s, 420.0) * 0.5) * (1.0 - cover * 0.6);
      col = mix(col, sunColor * 1.5 + 0.7, smoothstep(1.0 - sunSize, 1.0 - sunSize * 0.55, s) * (1.0 - cover * 0.85)); // 1 을 넘는 밝기는 빛 번짐이 받는다
      col = mix(col, horizon * 1.06, exp(-y * 11.0) * 0.55);
      if (stars > 0.0 && d.y > 0.03) {
        vec2 g = vec2(atan(d.z, d.x) * 90.0, d.y * 130.0);
        float h = hash(floor(g));
        if (h > 0.965) {
          float m = smoothstep(0.2, 0.0, length((fract(g) - 0.5) * vec2(max(0.25, sqrt(1.0 - d.y * d.y)), 1.0))) * (0.4 + (h - 0.965) * 40.0);
          col += vec3(m * stars * (0.65 + 0.35 * sin(time * 2.0 + h * 90.0)) * (1.0 - cover * 0.8));
        }
      }
      if (aurora > 0.01 && d.y > 0.03) col += lights(d) * aurora;
      col += wash * exp(-y * 3.0);
      if (d.y > 0.0) {
        float edge = 0.78 - cover * 0.58, fine = detail > 3.5 ? 1.0 : 0.0;
        vec2 uv = d.xz / (d.y + 0.24) * 0.17 + vec2(time * 0.0009, time * 0.0003);
        float n = high(uv);
        if (fine > 0.5) n += (texture2D(clouds, uv * 6.1 + time * 0.0006).g - 0.5) * 0.13;
        float c = smoothstep(edge, edge + 0.17, n);
        if (c > 0.002) { // 구름이 없는 하늘에서는 구름의 명암을 계산하지 않는다
          vec2 to = sunDir.xz * 0.022;
          vec3 cc = paint(n, high(uv + to) * 0.6 + high(uv + to * 2.4) * 0.4, edge, s);
          cc += sunColor * (1.0 - smoothstep(edge, edge + 0.12, n)) * pow(s, 8.0) * 0.8; // 해 앞을 지나는 구름의 금빛 테두리
          col = mix(col, cc, c * smoothstep(0.1, 0.34, d.y) * 0.95);
        }
        if (d.y < 0.5) {
          // 이음매(뒤쪽)에서 무늬가 끊기지 않게 정수 배로 감고, 미끄러지는 쪽 좌표를 고른다
          float turn = atan(d.x, -d.z) / 6.2831853 * 3.0;
          vec2 q = vec2(turn + time * 0.0005, d.y);
          float bulk = 0.77 - cover * 0.34, m = tower(q);
          if (fine > 0.5) m += (texture2D(clouds, q * vec2(5.0, 5.4)).g - 0.5) * 0.12;
          float k = smoothstep(bulk, bulk + 0.09, m);
          if (k > 0.002) {
            vec2 away = vec2(sunDir.x * 0.4 - d.x * 0.4, max(sunDir.y - d.y, 0.12));
            away = normalize(away) * 0.03;
            vec3 cc = paint(m, tower(q + away) * 0.6 + tower(q + away * 2.2) * 0.4, bulk, s);
            cc += sunColor * (1.0 - smoothstep(bulk, bulk + 0.08, m)) * pow(s, 6.0) * 0.7;
            cc = mix(cc, horizon * 1.03, 0.62 * exp(-d.y * 9.0)); // 먼 구름은 하늘빛에 잠긴다
            col = mix(col, cc, k * smoothstep(0.0, 0.05, d.y) * 0.96);
          }
        }
      }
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
    return c.multiplyScalar(1 - amount).add(new THREE.Color(l * .96, l, l * 1.05).multiplyScalar(amount));
  };

  function create(detail, { snow, aurora } = {}) {
    const uniforms = {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, cloudColor: { value: new THREE.Color() },
      cover: { value: .3 }, time: { value: 0 }, stars: { value: 0 }, sunSize: { value: .0009 }, detail: { value: detail },
      clouds, aurora: { value: 0 }, wash: { value: new THREE.Color(0, 0, 0) }
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 18),
      new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false }));
    dome.renderOrder = 10; // 맨 뒤지만 나중에 그려서 나무·산에 가린 곳은 계산하지 않는다
    dome.frustumCulled = false;

    const state = {
      light: new THREE.Vector3(), disc: new THREE.Vector3(), sunColor: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
      zenith: uniforms.zenith.value, horizon: uniforms.horizon.value, fog: new THREE.Color(),
      sunInt: 1, hemiInt: 1, fogNear: 60, fogFar: 300, night: 0, rain: 0, snow: 0, dawn: 0
    };

    function update(hour, weather, camera, time) {
      if (snow && weather === 'rain') weather = 'snow'; // 설산에서는 비가 눈으로 온다
      const [, zenith, horizon, sun, sunInt, hemiSky, hemiGround, hemiInt, stars] = at(hour);
      const [cover, mix, sunK, near, far, bright] = WEATHER[weather] || WEATHER.clear;
      const night = hour >= 20 || hour < 5.2;
      // 해는 물 쪽(-z) 하늘을 왼쪽에서 오른쪽으로 지난다. 밤에는 달이 뜬다
      const t = Math.max(0, Math.min(1, (hour - 5.3) / 14.6));
      if (night) state.disc.set(-.38, .42, -.82);
      else state.disc.set(.75 - 1.5 * t, Math.max(.03, Math.sin(t * Math.PI) * .72), -.68);
      state.disc.normalize();
      // 그림자가 너무 길어지지 않게 빛은 조금 높게
      state.light.copy(state.disc);
      state.light.y = Math.max(.34, state.light.y);
      state.light.normalize();

      uniforms.zenith.value.copy(grey(zenith, mix, bright));
      uniforms.horizon.value.copy(grey(horizon, mix * .9, bright));
      uniforms.sunColor.value.copy(sun);
      uniforms.sunDir.value.copy(state.disc);
      uniforms.cloudColor.value.copy(uniforms.horizon.value).lerp(new THREE.Color('#ffffff'), night ? .06 : .55).multiplyScalar(bright * bright);
      uniforms.cover.value = cover;
      uniforms.stars.value = stars * (1 - mix);
      uniforms.sunSize.value = night ? .00045 : .0006;
      uniforms.time.value = time;
      uniforms.aurora.value = aurora ? Math.min(1, stars * 1.15) * (1 - mix) * aurora : 0;
      dome.position.copy(camera.position);

      state.sunColor.copy(sun);
      state.sunInt = sunInt * sunK;
      state.hemiSky.copy(grey(hemiSky, mix * .7, 1));
      state.hemiGround.copy(hemiGround);
      state.hemiInt = hemiInt * (weather === 'rain' ? .92 : 1);
      state.fog.copy(uniforms.horizon.value);
      state.fogNear = near;
      state.fogFar = far;
      state.night = stars > .5 || night ? 1 : hour > 18.6 || hour < 6 ? .6 : 0;
      state.rain = weather === 'rain' ? 1 : 0;
      state.snow = weather === 'snow' ? 1 : 0;
      state.dawn = Math.max(0, 1 - Math.abs(hour - 6.4) / 2.4);
      return state;
    }
    return { dome, update, state, wash: uniforms.wash.value, detail: uniforms.detail };
  }

  root.Sky = { create, bake, grain };
})(this);
