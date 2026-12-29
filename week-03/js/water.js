// 물: 비친 풍경, 잔물결, 햇빛 반짝임, 물가 거품, 파문.
(function (root) {
  'use strict';
  const RIPPLES = 8;
  // 물결의 높이. 찌·배·얼음이 물과 따로 놀지 않게 셰이더와 같은 식을 쓴다
  function wave(x, z, t, amp) {
    const k = Math.max(0, Math.min(1, (-4 - z) / 7));
    return (Math.sin(x * .31 + t * 1.1) * .5 + Math.sin(z * .47 + t * 1.5) * .35 + Math.sin((x + z) * .19 + t * .8) * .4) * amp * k * k * (3 - 2 * k);
  }
  const VERT = `
    uniform float time, amp;
    uniform mat4 seen;
    varying vec3 vWorld; varying vec4 vClip;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      float k = clamp((-4.0 - w.z) / 7.0, 0.0, 1.0), swell = sin(w.x * 0.31 + time * 1.1) * 0.5 + sin(w.z * 0.47 + time * 1.5) * 0.35 + sin((w.x + w.z) * 0.19 + time * 0.8) * 0.4;
      w.y += swell * amp * k * k * (3.0 - 2.0 * k); // 위의 wave() 와 같은 식
      vWorld = w.xyz;
      vClip = seen * w; // 비친 풍경을 그릴 때의 눈으로 본 자리. 한 장면 묵은 그림도 어긋나지 않는다
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    uniform sampler2D mirror, grain;
    uniform float useMirror, time, amp, rain, night, busy;
    uniform vec3 deep, shallow, sunColor, wood;
    uniform float fogNear, fogFar, tall, grey, clear, reef, heat;
    uniform vec2 ember;
    ${Sky.AIR}
    uniform vec2 flow;
    uniform vec4 ripples[${RIPPLES}];
    varying vec3 vWorld; varying vec4 vClip;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // 미리 구워 둔 무늬(sky.js)에서 값과 기울기를 꺼내 쓴다
    float noise(vec2 p) { return texture2D(grain, p / 64.0).b; }
    vec2 slope(vec2 p) { return (texture2D(grain, p / 64.0).rg - 0.5) * 4.0; }
    // 물거품 그물: 칸마다 점 하나, 가장 가까운 둘까지 거리의 차이가 작은 곳이 줄이 된다
    float lace(vec2 p) {
      vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        float h = hash(i + o), k = hash(i + o + 41.0);
        vec2 r = o + 0.5 + 0.42 * sin(time * 0.7 + 6.28 * vec2(h, k)) - f;
        float d = dot(r, r);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return 1.0 - smoothstep(0.02, 0.2, sqrt(b) - sqrt(a));
    }
    void main() {
      vec2 p = vWorld.xz;
      float dist = length(cameraPosition - vWorld);
      float calm = 1.0 / (1.0 + dist * 0.035);
      vec2 g = slope(p * vec2(0.55, 0.85) - flow * time * 0.6 + vec2(time * 0.13, time * 0.09)) * 0.55
             + slope(p * vec2(1.6, 2.2) - flow * time * 2.2 + vec2(-time * 0.17, time * 0.23)) * 0.3
             + slope(p * vec2(4.6, 6.2) - flow * time * 3.5 + vec2(time * 0.5, -time * 0.42)) * 0.17 * calm;
      g *= (0.075 + amp * 0.55) * (0.35 + calm);
      float light = 0.0;
      if (busy > 0.5) for (int i = 0; i < ${RIPPLES}; i++) {
        vec4 r = ripples[i];
        float age = time - r.z;
        if (age > 0.0 && age < 2.4) {
          vec2 d = p - r.xy;
          float len = length(d) + 0.001;
          float w = exp(-pow((len - age * 1.3) * 3.2, 2.0)) * (1.0 - age / 2.4) * r.w;
          g += d / len * w * 0.45 * cos((len - age * 1.3) * 11.0);
          light += w;
        }
      }
      if (rain > 0.0) {
        vec2 cell = floor(p * 1.6), f = fract(p * 1.6) - 0.5;
        float h = hash(cell), age = fract(time * 1.3 + h * 7.0);
        float ring = smoothstep(0.07, 0.0, abs(length(f) - age * 0.45)) * (1.0 - age);
        g += normalize(f + 0.001) * ring * 0.5 * calm;
        light += ring * 0.45 * calm;
      }
      light = min(light, 0.55); // 파문이 겹쳐도 하얗게 타지 않게
      vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 R = reflect(-V, N);
      vec3 refl;
      if (useMirror > 0.5) {
        vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
        uv += vec2(N.x, -N.z) * 0.09;
        refl = texture2D(mirror, clamp(uv, 0.002, 0.998)).rgb;
      } else { // 휴대폰: 하늘빛에 건너편 숲의 어두운 띠만 얹는다
        float up = abs(R.y);
        refl = haze(normalize(vec3(R.x, up + 0.01, R.z)));
        float along = atan(R.x, -R.z) * 9.0, top = tall * (0.62 + 0.75 * noise(vec2(along, 3.0)) + 0.22 * noise(vec2(along * 6.0, 9.0)));
        vec3 bank = wood * (0.72 + 0.56 * noise(vec2(along * 5.0, up * 60.0 + 9.0))); // 나무 색을 그대로 얹으면 흙탕물로 보여서 물빛에 섞는다
        if (tall < 1.0) bank = mix(deep * (1.0 - night * 0.55), bank, 0.42);
        refl = mix(refl, bank, smoothstep(top * 1.25, top * 0.55, up) * step(0.001, tall) * 0.86 * (1.0 - smoothstep(fogNear, fogFar, dist + 90.0) * 0.9));
      }
      float depth = smoothstep(-3.4, clear, vWorld.z);
      vec3 tint = mix(shallow, deep, depth);
      if (reef > 0.5) { // 산호 덩어리는 짙은 얼룩으로, 모래톱은 환한 옥빛으로 비친다
        float patches = noise(p * 0.13 + 5.0) * 0.6 + noise(p * 0.37 + 11.0) * 0.4, bar = noise(p * vec2(0.035, 0.06) + 2.0);
        tint = mix(tint, shallow * 1.06, smoothstep(0.5, 0.74, bar) * depth * 0.75);
        tint = mix(tint, vec3(0.05, 0.27, 0.33), smoothstep(0.52, 0.66, patches) * 0.6 * smoothstep(-15.0, -24.0, p.y));
      }
      vec3 body = tint * (1.0 - night * 0.55);
      body = mix(body, vec3(dot(body, vec3(0.3, 0.55, 0.15))) * vec3(0.82, 0.98, 1.0), grey * 0.6) * (1.0 - grey * 0.18); // 흐린 날의 물은 잿빛이 돈다
      body += shallow * max(0.0, g.x * 0.6 + g.y) * (0.35 + amp) * (1.0 - night * 0.7); // 햇빛이 물결을 비쳐 나온다
      float shine = clamp(fres * 0.88 + 0.16, 0.0, 0.95);
      vec3 col = mix(body, refl, shine);
      float s = max(dot(R, sunDir), 0.0);
      float glint = smoothstep(0.45, 0.95, noise(p * vec2(7.0, 11.0) + time * vec2(0.9, -1.1)));
      col += sunColor * (pow(s, 380.0) * 2.4 + pow(s, 70.0) * glint * 0.75 + pow(s, 22.0) * 0.07) * (1.0 - rain * 0.8);
      // 해·달까지 이어지는 빛의 길
      vec2 to = normalize(vWorld.xz - cameraPosition.xz), sunAt = normalize(sunDir.xz);
      float road = max(dot(to, sunAt), 0.0), low = 1.0 - smoothstep(0.3, 0.75, sunDir.y);
      float glitter = smoothstep(0.5, 0.86, noise(p * vec2(1.5, 5.5) + vec2(time * 0.5, -time * 0.8)) * 0.55 + noise(p * vec2(4.0, 13.0) - time * vec2(0.7, 0.4)) * 0.45);
      col += sunColor * (pow(road, 420.0) * (0.1 + glitter * 0.85) + pow(road, 60.0) * glitter * 0.16) * low * smoothstep(3.0, 9.0, dist) * (1.0 - grey) * (1.0 - rain);
      if (heat > 0.0) { // 용암까지 이어지는 붉은 빛의 길
        float path = max(dot(to, ember), 0.0);
        col += vec3(1.0, 0.3, 0.07) * (pow(path, 520.0) * (0.12 + glitter) + pow(path, 70.0) * glitter * 0.22) * heat * smoothstep(3.0, 9.0, dist);
      }
      // 물가: 밀려왔다 사라지는 흰 줄과 그 뒤에 남는 거품 그물
      float white = 0.0;
      if (vWorld.z > -11.0) {
        float d = -3.2 - vWorld.z + sin(p.x * 0.35) * 0.35 + sin(p.x * 0.9 + 1.0) * 0.15 + (noise(p * 0.9) - 0.5) * 0.4 + sin(time * 0.6 + p.x * 0.35) * (0.08 + amp * 0.6);
        float reach = 1.1 + amp * 14.0;
        if (d < reach + 1.05) { // 거품 그물은 비싸서 거품이 닿는 곳에서만
          float net = lace(p * 1.9) * 0.75 + lace(p * 4.3 + 3.0) * 0.4;
          white = smoothstep(0.2, 0.0, abs(d - 0.12)) * (0.45 + 0.55 * net);
          for (int i = 0; i < 2; i++) {
            float ph = fract(time * 0.09 + float(i) * 0.5), at = (1.0 - ph) * reach + 0.15;
            float gone = sin(ph * 3.14159);
            white += (smoothstep(0.13, 0.0, abs(d - at)) * 0.55 * (0.3 + net) + smoothstep(0.0, 0.1, d - at) * smoothstep(0.9, 0.0, d - at) * net * 0.45) * gone;
          }
        }
      }
      if (amp > 0.1) white += smoothstep(0.62, 0.85, noise(p * vec2(0.35, 0.9) + time * vec2(0.12, 0.35))) * smoothstep(0.55, 0.8, noise(p * vec2(2.4, 5.0) - time * 0.3)) * 0.4 * depth * calm * 2.0;
      white = clamp(white, 0.0, 1.0);
      col = mix(col, vec3(0.94, 0.98, 0.98) * (1.0 - night * 0.6), white * 0.85);
      col += light * 0.22 * (1.0 - night * 0.5);
      col = mix(col, haze(vec3(-V.x, 0.0, -V.z)), smoothstep(fogNear, fogFar, dist));
      gl_FragColor = vec4(col, max(max(mix(0.42 - reef * 0.2, 1.0, smoothstep(0.0, 0.75, depth)), shine), white));
    }`;

  function create({ mirror, fine = 1, deep, shallow, amp, flow, sky, wood, tall, clear = -11.5, reef, ember }) { // clear: 여기부터 바닥이 안 비친다. ember: 용암이 있는 쪽(도)
    const uniforms = {
      grain: Sky.grain, mirror: { value: null }, useMirror: { value: mirror ? 1 : 0 }, time: { value: 0 }, amp: { value: amp }, rain: { value: 0 }, night: { value: 0 }, busy: { value: 0 },
      deep: { value: new THREE.Color(deep) }, shallow: { value: new THREE.Color(shallow) }, 
      sunColor: { value: new THREE.Color() }, wood: { value: new THREE.Color() }, tall: { value: tall }, grey: { value: 0 }, seen: { value: new THREE.Matrix4() }, fogNear: { value: 60 }, fogFar: { value: 300 }, flow: { value: new THREE.Vector2(flow[0], flow[1]) },
      clear: { value: clear }, reef: { value: reef ? 1 : 0 }, heat: { value: 0 }, ember: { value: new THREE.Vector2(Math.sin((ember || 0) * Math.PI / 180), -Math.cos((ember || 0) * Math.PI / 180)) },
      ripples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) }
    };
    for (const k of ['zenith', 'middle', 'horizon', 'away', 'sunDir', 'murk', 'dim']) uniforms[k] = sky.uniforms[k];
    const shade = new THREE.Color(wood || '#000000');
    const geo = new THREE.PlaneGeometry(440, 280, Math.round(176 * fine), Math.round(140 * fine));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true }));
    mesh.position.set(0, 0, -141.8); // z -1.8 부터. 땅이 0 보다 높은 곳은 저절로 가려진다
    mesh.frustumCulled = false;

    const target = mirror ? new THREE.WebGLRenderTarget(4, 4) : null;
    if (target) uniforms.mirror.value = target.texture;
    const eye = new THREE.PerspectiveCamera(), size = new THREE.Vector2();
    let next = 0, last = -9;

    return {
      mesh,
      ripple(x, z, strength) { last = uniforms.time.value; uniforms.ripples.value[next++ % RIPPLES].set(x, z, uniforms.time.value, strength); },
      update(time, sky) {
        uniforms.time.value = time;
        uniforms.busy.value = time - last < 2.4 ? 1 : 0;
        uniforms.sunColor.value.copy(sky.sunColor).multiplyScalar(Math.min(1, sky.sunInt * 1.5));
        uniforms.wood.value.copy(shade).multiplyScalar(.12 + sky.hemiInt * .42 * (sky.hemiSky.r + sky.hemiSky.g) / 2 + sky.sunInt * .35);
        uniforms.grey.value = sky.grey;
        uniforms.fogNear.value = sky.fogNear;
        uniforms.fogFar.value = sky.fogFar;
        uniforms.rain.value = sky.rain;
        uniforms.night.value = sky.night;
        if (ember !== undefined) uniforms.heat.value = .16 + sky.night * .84;
      },
      // 수면 아래에서 거꾸로 본 풍경을 먼저 그려 둔다
      reflect(renderer, scene, camera, hide, clip) {
        if (!target) return;
        renderer.getDrawingBufferSize(size);
        const w = Math.max(2, Math.floor(size.x * mirror)), h = Math.max(2, Math.floor(size.y * mirror));
        if (target.width !== w || target.height !== h) target.setSize(w, h);
        eye.fov = camera.fov; eye.aspect = camera.aspect; eye.near = camera.near; eye.far = camera.far;
        eye.updateProjectionMatrix();
        eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
        eye.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ');
        eye.updateMatrixWorld();
        uniforms.seen.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
        const seen = hide.map(o => o.visible);
        hide.forEach(o => { o.visible = false; });
        mesh.visible = false;
        clip.constant = .03; // 물 아래 것은 비치지 않게
        renderer.setRenderTarget(target);
        renderer.render(scene, eye);
        renderer.setRenderTarget(null);
        clip.constant = 1e5;
        mesh.visible = true;
        hide.forEach((o, i) => { o.visible = seen[i]; });
      },
      dispose() { if (target) target.dispose(); }
    };
  }

  root.Water = { create, wave };
})(this);
