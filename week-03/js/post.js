// 마무리 효과: 밝은 곳의 빛 번짐, 햇살 줄기, 계단 현상 지우기, 색 보정. 낮음 화질은 뒤의 둘만 한다
(function (root) {
  'use strict';
  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  // 네 곳을 평균 내야 물결의 반짝임이 깜빡거리지 않는다
  const BRIGHT = `uniform sampler2D map; uniform vec2 px, knee; varying vec2 vUv;
    vec3 at(vec2 o) { return min(texture2D(map, vUv + o * px).rgb, vec3(3.0)); }
    void main() {
      vec3 c = (at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.25;
      float l = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * smoothstep(knee.x, knee.y, l), 1.0);
    }`;
  const BLUR = `uniform sampler2D map; uniform vec2 dir; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(map, vUv).rgb * 0.227;
      c += (texture2D(map, vUv + dir * 1.385).rgb + texture2D(map, vUv - dir * 1.385).rgb) * 0.316;
      c += (texture2D(map, vUv + dir * 3.231).rgb + texture2D(map, vUv - dir * 3.231).rgb) * 0.0702;
      gl_FragColor = vec4(c, 1.0);
    }`;
  // 햇살 줄기는 4분의 1 크기에서 계산해도 티가 안 난다
  const RAYS = `uniform sampler2D map; uniform vec2 sun; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 stepUv = (sun - vUv) / 14.0, p = vUv + stepUv * hash(vUv * 700.0);
      vec3 ray = vec3(0.0);
      float w = 1.0;
      for (int i = 0; i < 14; i++) { ray += texture2D(map, clamp(p, 0.0, 1.0)).rgb * w; w *= 0.93; p += stepUv; }
      gl_FragColor = vec4(ray * 0.035, 1.0);
    }`;
  const FINAL = `uniform sampler2D map, near, wide, rays; uniform float shafts, time, focus, edges, crisp, soft; uniform vec2 px; uniform vec3 tint, flash; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 at(vec2 o) { return texture2D(map, vUv + o).rgb; }
    float luma(vec3 c) { return dot(min(c, vec3(1.3)), vec3(0.299, 0.587, 0.114)); }
    // 가장자리의 결을 따라 섞어 계단을 지운다
    vec3 clean() {
      vec3 m = at(vec2(0.0));
      if (edges < 0.5) return m;
      float a = luma(at(-px)), b = luma(at(vec2(px.x, -px.y))), c = luma(at(vec2(-px.x, px.y))), d = luma(at(px)), l = luma(m);
      float lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d)));
      if (hi - lo < max(0.035, hi * 0.09)) return m * (1.0 + clamp((l - (a + b + c + d) * 0.25) / max(l, 0.06) * crisp, -0.1, 0.1)); // 잔결은 조금 또렷하게
      vec2 dir = vec2(c + d - a - b, a + c - b - d);
      dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03125, 0.0078)), -8.0, 8.0) * px;
      vec3 one = 0.5 * (at(dir * -0.1667) + at(dir * 0.1667)), two = one * 0.5 + 0.25 * (at(dir * -0.5) + at(dir * 0.5));
      float k = luma(two);
      return k < lo || k > hi ? one : two;
    }
    void main() {
      vec3 c = clean();
      #ifndef BARE
        c += texture2D(near, vUv).rgb * 0.2 + texture2D(wide, vUv).rgb * 0.24;
        if (shafts > 0.01) c += texture2D(rays, vUv).rgb * tint * shafts;
      #endif
      // 밝은 곳은 빛깔을 지키며 눌러 준다. 아주 밝은 것만 희게
      float m = max(c.r, max(c.g, c.b));
      if (m > 0.72) { float k = 0.72 + 0.28 * (1.0 - exp((0.72 - m) / soft)); c = mix(c * k / m, vec3(k), smoothstep(1.3, 3.4, m) * 0.7); }
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.07);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.26);
      c += mix(vec3(-0.004, 0.002, 0.01), vec3(0.01, 0.004, -0.008), smoothstep(0.15, 0.8, l));
      vec2 q = vUv - 0.5;
      c += flash * (1.0 - c) * (0.35 + dot(q, q));
      c *= 1.0 - dot(q, q) * (0.2 + focus * 0.5);
      c += (hash(vUv * 911.0 + fract(time)) - 0.5) / 255.0; // 하늘에 색 띠가 안 생기게
      gl_FragColor = vec4(c, 1.0);
    }`;

  // lite: 밝기를 1 까지만 담는 가벼운 그림에 그린다. 그만큼 빛 번짐이 시작하는 밝기를 낮춘다. bare: 빛 번짐과 햇살 줄기를 뺀다
  function create(renderer, { samples, lite, bare }) {
    const size = new THREE.Vector2(), at = new THREE.Vector3(), px = { value: new THREE.Vector2() };
    const opts = { type: lite ? THREE.UnsignedByteType : THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const many = samples > 1 && renderer.capabilities.isWebGL2;
    const small = () => new THREE.WebGLRenderTarget(4, 4, Object.assign({ depthBuffer: false }, opts));
    // 여러 점으로 그리기는 내장 그래픽에서 전체 시간의 절반을 쓴다. 높음은 그 대신 마지막에 가장자리를 다듬는다
    const full = many ? new THREE.WebGLMultisampleRenderTarget(4, 4, opts) : new THREE.WebGLRenderTarget(4, 4, opts);
    if (many) full.samples = samples;
    const a = small(), b = small(), c = small(), d = small();
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
    const bright = pass(BRIGHT, { map: { value: full.texture }, px, knee: { value: lite ? new THREE.Vector2(.86, 1.06) : new THREE.Vector2(.92, 1.5) } });
    const blur = pass(BLUR, { map: { value: null }, dir: { value: new THREE.Vector2() } });
    const final = pass(FINAL, {
      map: { value: full.texture }, near: { value: a.texture }, wide: { value: c.texture }, px, edges: { value: many ? 0 : 1 },
      rays: { value: b.texture }, shafts: { value: 0 }, time: { value: 0 }, tint: { value: new THREE.Color() },
      focus: { value: 0 }, flash: { value: new THREE.Color(0, 0, 0) }, crisp: { value: .6 }, soft: { value: lite ? .22 : .42 }
    });
    const rays = pass(RAYS, { map: { value: a.texture }, sun: { value: new THREE.Vector2() } });
    if (bare) final.defines = { BARE: 1 };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright), stage = new THREE.Scene(), eye = new THREE.Camera();
    quad.frustumCulled = false;
    stage.add(quad);
    const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(stage, eye); };
    const smear = (from, to, x, y) => { blur.uniforms.map.value = from.texture; blur.uniforms.dir.value.set(x / to.width, y / to.height); draw(blur, to); };

    return {
      crisp: final.uniforms.crisp, // 낮은 해상도로 그릴수록 더 또렷하게 다듬는다
      // focus: 싸우는 동안 가장자리를 조금 어둡게, flash: 특별한 순간의 빛깔
      focus: final.uniforms.focus, flash: final.uniforms.flash.value,
      render(scene, camera, sky, time) {
        renderer.getDrawingBufferSize(size);
        if (full.width !== size.x || full.height !== size.y) {
          full.setSize(size.x, size.y);
          for (const t of [a, b]) t.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4));
          for (const t of [c, d]) t.setSize(Math.ceil(size.x / 12), Math.ceil(size.y / 12));
          px.value.set(1 / size.x, 1 / size.y);
        }
        renderer.setRenderTarget(full);
        renderer.render(scene, camera);
        const shadows = renderer.shadowMap.needsUpdate;
        renderer.shadowMap.needsUpdate = false;
        if (!bare) {
          draw(bright, a);
          smear(a, b, 1, 0); smear(b, a, 0, 1);
          smear(a, d, 1, 0); smear(d, c, 0, 1); smear(c, d, 1.6, 0); smear(d, c, 0, 1.6);
        }
        at.copy(sky.disc).multiplyScalar(300).add(camera.position).project(camera);
        const seen = at.z < 1 ? Math.max(0, 1.25 - Math.max(Math.abs(at.x), Math.abs(at.y))) : 0;
        const u = final.uniforms;
        rays.uniforms.sun.value.set(at.x * .5 + .5, at.y * .5 + .5);
        u.shafts.value = Math.min(1, seen * 2) * (1 - Math.min(1, sky.rain)) * (sky.night >= 1 ? .5 : 1);
        u.tint.value.copy(sky.sunColor);
        u.time.value = time;
        if (!bare && u.shafts.value > .01) draw(rays, b);
        draw(final, null);
        renderer.shadowMap.needsUpdate = shadows;
      },
      dispose() { for (const t of [full, a, b, c, d]) t.dispose(); for (const m of [bright, blur, rays, final]) m.dispose(); quad.geometry.dispose(); }
    };
  }
  root.Post = { create };
})(this);
