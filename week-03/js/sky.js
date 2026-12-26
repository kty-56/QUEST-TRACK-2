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
    fog: [.6, .55, .45, 10, 85, .98]
  };

  const VERT = `varying vec3 vDir;
    void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG = `
    uniform vec3 zenith, horizon, sunColor, sunDir, cloudColor;
    uniform float cover, time, stars, sunSize, detail;
    varying vec3 vDir;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 5; i++) { if (float(i) >= detail) break; v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
      return v;
    }
    void main() {
      vec3 d = normalize(vDir);
      float y = max(d.y, 0.0);
      vec3 col = mix(horizon, zenith, pow(y, 0.55));
      float s = max(dot(d, sunDir), 0.0);
      col += sunColor * (pow(s, 6.0) * 0.16 + pow(s, 90.0) * 0.4) * (1.0 - cover * 0.6);
      col = mix(col, min(sunColor * 1.25 + 0.12, vec3(1.0)), smoothstep(1.0 - sunSize, 1.0 - sunSize * 0.7, s) * (1.0 - cover * 0.85));
      if (stars > 0.0 && d.y > 0.03) {
        vec2 g = vec2(atan(d.z, d.x) * 90.0, d.y * 130.0);
        float h = hash(floor(g));
        if (h > 0.965) {
          float m = smoothstep(0.34, 0.0, length(fract(g) - 0.5));
          col += vec3(m * stars * (0.65 + 0.35 * sin(time * 2.0 + h * 90.0)) * (1.0 - cover * 0.8));
        }
      }
      if (d.y > 0.0) {
        vec2 uv = d.xz / (d.y + 0.16) * 1.15 + vec2(time * 0.006, time * 0.002);
        float n = fbm(uv);
        float edge = 0.78 - cover * 0.58;
        float c = smoothstep(edge, edge + 0.3, n);
        float lit = clamp((n - fbm(uv + sunDir.xz * 0.16)) * 3.0 + 0.6, 0.0, 1.0);
        vec3 cc = mix(cloudColor * 0.8, cloudColor + sunColor * (0.1 + 0.3 * pow(s, 4.0)), lit);
        col = mix(col, cc, c * smoothstep(0.015, 0.2, d.y) * 0.92);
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

  function create(detail) {
    const uniforms = {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, cloudColor: { value: new THREE.Color() },
      cover: { value: .3 }, time: { value: 0 }, stars: { value: 0 }, sunSize: { value: .0009 }, detail: { value: detail }
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 18),
      new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false }));
    dome.renderOrder = -10;
    dome.frustumCulled = false;

    const state = {
      light: new THREE.Vector3(), disc: new THREE.Vector3(), sunColor: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
      zenith: uniforms.zenith.value, horizon: uniforms.horizon.value, fog: new THREE.Color(),
      sunInt: 1, hemiInt: 1, fogNear: 60, fogFar: 300, night: 0, rain: 0
    };

    function update(hour, weather, camera, time) {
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
      uniforms.sunSize.value = night ? .0006 : .0011;
      uniforms.time.value = time;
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
      return state;
    }
    return { dome, update, state };
  }

  root.Sky = { create };
})(this);
