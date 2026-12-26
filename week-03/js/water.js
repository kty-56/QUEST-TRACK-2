// 물: 비친 풍경, 잔물결, 햇빛 반짝임, 물가 거품, 파문.
(function (root) {
  'use strict';
  const RIPPLES = 8;
  const VERT = `
    uniform float time, amp;
    varying vec3 vWorld; varying vec4 vClip;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      float swell = sin(w.x * 0.31 + time * 1.1) * 0.5 + sin(w.z * 0.47 + time * 1.5) * 0.35 + sin((w.x + w.z) * 0.19 + time * 0.8) * 0.4;
      w.y += swell * amp * smoothstep(-4.0, -11.0, w.z);
      vWorld = w.xyz;
      vClip = projectionMatrix * viewMatrix * w;
      gl_Position = vClip;
    }`;
  const FRAG = `
    uniform sampler2D mirror;
    uniform float useMirror, time, amp, rain, night;
    uniform vec3 deep, shallow, sunDir, sunColor, zenith, horizon, fogColor;
    uniform float fogNear, fogFar;
    uniform vec2 flow;
    uniform vec4 ripples[${RIPPLES}];
    varying vec3 vWorld; varying vec4 vClip;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    vec2 slope(vec2 p) {
      float h = noise(p);
      return vec2(noise(p + vec2(0.12, 0.0)) - h, noise(p + vec2(0.0, 0.12)) - h) / 0.12;
    }
    void main() {
      vec2 p = vWorld.xz;
      float dist = length(cameraPosition - vWorld);
      float calm = 1.0 / (1.0 + dist * 0.035);
      vec2 g = slope(p * vec2(0.55, 0.85) - flow * time * 0.6 + vec2(time * 0.13, time * 0.09)) * 0.55
             + slope(p * vec2(1.6, 2.2) - flow * time * 2.2 + vec2(-time * 0.17, time * 0.23)) * 0.3;
      g *= (0.075 + amp * 0.55) * (0.35 + calm);
      float light = 0.0;
      for (int i = 0; i < ${RIPPLES}; i++) {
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
      vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 R = reflect(-V, N);
      vec3 sky = mix(horizon, zenith, pow(max(R.y, 0.0), 0.55));
      vec3 refl = sky;
      if (useMirror > 0.5) {
        vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
        uv.y = 1.0 - uv.y;
        uv += vec2(N.x, N.z) * 0.09;
        refl = texture2D(mirror, clamp(uv, 0.002, 0.998)).rgb;
      }
      float depth = smoothstep(-4.6, -12.0, vWorld.z);
      vec3 body = mix(shallow, deep, depth) * (1.0 - night * 0.55);
      vec3 col = mix(body, refl, clamp(fres * 0.85 + 0.2, 0.0, 0.94));
      float s = max(dot(R, sunDir), 0.0);
      col += sunColor * (pow(s, 320.0) * 1.5 + pow(s, 40.0) * 0.12);
      float edge = smoothstep(-5.7, -4.5, vWorld.z + noise(p * 1.4 + time * 0.25) * 0.8 + sin(time * 1.1 + p.x * 0.5) * (0.18 + amp));
      float foam = edge * smoothstep(0.35, 0.75, noise(p * 3.6 + vec2(time * 0.35, time * 0.2)));
      col = mix(col, vec3(0.93, 0.97, 0.97) * (1.0 - night * 0.6), foam * 0.75);
      col += light * 0.22 * (1.0 - night * 0.5);
      col = mix(col, fogColor, smoothstep(fogNear, fogFar, dist));
      gl_FragColor = vec4(col, mix(0.62, 1.0, depth));
    }`;

  function create({ mirror, deep, shallow, amp, flow }) {
    const uniforms = {
      mirror: { value: null }, useMirror: { value: mirror ? 1 : 0 }, time: { value: 0 }, amp: { value: amp }, rain: { value: 0 }, night: { value: 0 },
      deep: { value: new THREE.Color(deep) }, shallow: { value: new THREE.Color(shallow) }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunColor: { value: new THREE.Color() }, zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
      fogColor: { value: new THREE.Color() }, fogNear: { value: 60 }, fogFar: { value: 300 }, flow: { value: new THREE.Vector2(flow[0], flow[1]) },
      ripples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) }
    };
    const geo = new THREE.PlaneGeometry(440, 280, 176, 140);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true }));
    mesh.position.set(0, 0, -143.5); // z -3.5 ~ -283.5
    mesh.frustumCulled = false;

    const target = mirror ? new THREE.WebGLRenderTarget(4, 4) : null;
    if (target) uniforms.mirror.value = target.texture;
    const eye = new THREE.PerspectiveCamera(), size = new THREE.Vector2();
    let next = 0;

    return {
      mesh,
      ripple(x, z, strength) { uniforms.ripples.value[next++ % RIPPLES].set(x, z, uniforms.time.value, strength); },
      update(time, sky) {
        uniforms.time.value = time;
        uniforms.sunDir.value.copy(sky.disc);
        uniforms.sunColor.value.copy(sky.sunColor).multiplyScalar(Math.min(1, sky.sunInt * 1.5));
        uniforms.zenith.value.copy(sky.zenith);
        uniforms.horizon.value.copy(sky.horizon);
        uniforms.fogColor.value.copy(sky.fog);
        uniforms.fogNear.value = sky.fogNear;
        uniforms.fogFar.value = sky.fogFar;
        uniforms.rain.value = sky.rain;
        uniforms.night.value = sky.night;
      },
      // 수면 아래에서 거꾸로 본 풍경을 먼저 그려 둔다
      reflect(renderer, scene, camera, hide, clip) {
        if (!target) return;
        renderer.getDrawingBufferSize(size);
        const w = Math.max(2, Math.floor(size.x * .5)), h = Math.max(2, Math.floor(size.y * .5));
        if (target.width !== w || target.height !== h) target.setSize(w, h);
        eye.fov = camera.fov; eye.aspect = camera.aspect; eye.near = camera.near; eye.far = camera.far;
        eye.updateProjectionMatrix();
        eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
        eye.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ');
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

  root.Water = { create };
})(this);
