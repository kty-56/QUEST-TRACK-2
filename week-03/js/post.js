// 마무리 효과(높음 화질): 밝은 곳의 빛 번짐, 햇살 줄기, 색 보정, 가장자리 어둡게
(function (root) {
  'use strict';
  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const BRIGHT = `uniform sampler2D map; varying vec2 vUv;
    void main() {
      vec3 c = min(texture2D(map, vUv).rgb, vec3(3.0));
      float l = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * smoothstep(0.82, 1.25, l), 1.0);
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
  const FINAL = `uniform sampler2D map, near, wide, rays; uniform float shafts, time, focus; uniform vec3 tint, flash; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      c += texture2D(near, vUv).rgb * 0.3 + texture2D(wide, vUv).rgb * 0.42;
      if (shafts > 0.01) c += texture2D(rays, vUv).rgb * tint * shafts;
      c = mix(c, 1.0 - exp(-c * 1.55), smoothstep(0.55, 1.3, c)); // 밝은 곳이 하얗게 날아가지 않게
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.13);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
      c += mix(vec3(-0.008, 0.004, 0.016), vec3(0.014, 0.006, -0.012), smoothstep(0.15, 0.8, l));
      vec2 q = vUv - 0.5;
      c += flash * (1.0 - c) * (0.35 + dot(q, q));
      c *= 1.0 - dot(q, q) * (0.42 + focus * 0.5);
      c += (hash(vUv * 911.0 + fract(time)) - 0.5) / 255.0; // 하늘에 색 띠가 안 생기게
      gl_FragColor = vec4(c, 1.0);
    }`;

  function create(renderer, samples) {
    const size = new THREE.Vector2(), at = new THREE.Vector3();
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const gl2 = renderer.capabilities.isWebGL2;
    const small = () => new THREE.WebGLRenderTarget(4, 4, Object.assign({ depthBuffer: false }, opts));
    const full = gl2 ? new THREE.WebGLMultisampleRenderTarget(4, 4, opts) : new THREE.WebGLRenderTarget(4, 4, opts);
    if (gl2) full.samples = samples; // 높음은 2: 내장 그래픽에서도 돌아가게
    const a = small(), b = small(), c = small(), d = small();
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
    const bright = pass(BRIGHT, { map: { value: full.texture } });
    const blur = pass(BLUR, { map: { value: null }, dir: { value: new THREE.Vector2() } });
    const final = pass(FINAL, {
      map: { value: full.texture }, near: { value: a.texture }, wide: { value: c.texture },
      rays: { value: b.texture }, shafts: { value: 0 }, time: { value: 0 }, tint: { value: new THREE.Color() },
      focus: { value: 0 }, flash: { value: new THREE.Color(0, 0, 0) }
    });
    const rays = pass(RAYS, { map: { value: a.texture }, sun: { value: new THREE.Vector2() } });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright), stage = new THREE.Scene(), eye = new THREE.Camera();
    quad.frustumCulled = false;
    stage.add(quad);
    const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(stage, eye); };
    const smear = (from, to, x, y) => { blur.uniforms.map.value = from.texture; blur.uniforms.dir.value.set(x / to.width, y / to.height); draw(blur, to); };

    return {
      samples,
      // focus: 싸우는 동안 가장자리를 조금 어둡게, flash: 특별한 순간의 빛깔
      focus: final.uniforms.focus, flash: final.uniforms.flash.value,
      render(scene, camera, sky, time) {
        renderer.getDrawingBufferSize(size);
        if (full.width !== size.x || full.height !== size.y) {
          full.setSize(size.x, size.y);
          for (const t of [a, b]) t.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4));
          for (const t of [c, d]) t.setSize(Math.ceil(size.x / 12), Math.ceil(size.y / 12));
        }
        renderer.setRenderTarget(full);
        renderer.render(scene, camera);
        const shadows = renderer.shadowMap.needsUpdate;
        renderer.shadowMap.needsUpdate = false;
        draw(bright, a);
        smear(a, b, 1, 0); smear(b, a, 0, 1);
        smear(a, d, 1, 0); smear(d, c, 0, 1); smear(c, d, 1.6, 0); smear(d, c, 0, 1.6);
        at.copy(sky.disc).multiplyScalar(300).add(camera.position).project(camera);
        const seen = at.z < 1 ? Math.max(0, 1.25 - Math.max(Math.abs(at.x), Math.abs(at.y))) : 0;
        const u = final.uniforms;
        rays.uniforms.sun.value.set(at.x * .5 + .5, at.y * .5 + .5);
        u.shafts.value = Math.min(1, seen * 2) * (sky.rain ? 0 : 1) * (sky.night >= 1 ? .5 : 1);
        u.tint.value.copy(sky.sunColor);
        u.time.value = time;
        if (u.shafts.value > .01) draw(rays, b);
        draw(final, null);
        renderer.shadowMap.needsUpdate = shadows;
      },
      dispose() { for (const t of [full, a, b, c, d]) t.dispose(); for (const m of [bright, blur, rays, final]) m.dispose(); quad.geometry.dispose(); }
    };
  }
  root.Post = { create };
})(this);
