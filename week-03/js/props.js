// 3D 소품: 나무·풀·바위·부두·배·사람. 전부 코드로 만든 낮은 면수 모델.
(function (root) {
  'use strict';
  const PI = Math.PI;

  // 조각 하나: 모양, 색, 위치, 회전, 크기
  function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    return { geo, color, m };
  }

  // 여러 조각을 꼭짓점 색을 가진 한 덩어리로 (면마다 빛이 달라 보인다)
  function merge(parts) {
    const pos = [], col = [], c = new THREE.Color();
    for (const p of parts) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      g.applyMatrix4(p.m);
      const a = g.attributes.position.array;
      c.set(p.color);
      for (let i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); col.push(c.r, c.g, c.b); }
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
  }

  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, n = 8) => new THREE.CylinderGeometry(rt, rb, h, n);
  const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
  const ico = r => new THREE.IcosahedronGeometry(r, 0);
  const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

  const lit = opts => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts));
  function solid(parts, opts) {
    const m = new THREE.Mesh(merge(parts), lit(opts));
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // 바람에 흔들리는 재질 (풀·갈대·나무)
  const wind = { value: 0 };
  // blade: 얇은 잎. 뒷면도 앞면과 같은 빛을 받아야 검게 안 보인다
  function sway(amp, base, blade) {
    const m = lit(blade ? { side: THREE.DoubleSide } : {});
    m.onBeforeCompile = s => {
      s.uniforms.uTime = wind;
      if (blade) s.fragmentShader = s.fragmentShader.replace(/\( gl_FrontFacing \) \? (vLightFront|vIndirectFront) : (vLightBack|vIndirectBack)/g, '$1');
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3][0] * .6 + instanceMatrix[3][2] * .45;
        transformed.x += (sin(uTime * 1.6 + ph) + sin(uTime * .7 + ph * .3) * .8) * ${amp.toFixed(3)} * max(position.y - ${base.toFixed(3)}, 0.0);
        #endif`);
    };
    m.customProgramCacheKey = () => `sway-${amp}-${base}-${!!blade}`;
    return m;
  }

  // 같은 모양을 여러 곳에 한 번에
  function scatter(geo, material, list, shadow) {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
      o.scale.set(p.s, p.s * (p.h || 1), p.s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      if (p.c) mesh.setColorAt(i, c.set(p.c));
    });
    mesh.frustumCulled = false; // r128 은 원본 모양의 크기로만 잘라내서 꺼 둔다
    mesh.castShadow = !!shadow;
    mesh.receiveShadow = true;
    return mesh;
  }

  // 아래는 어둡고 위는 밝게, 조각마다 조금씩 다르게: 한 덩어리 색이 아니라 잎이 겹친 것처럼 보인다
  function shade(geo, y0, y1, low, high) {
    const p = geo.attributes.position.array, c = geo.attributes.color.array;
    for (let i = 0; i < p.length; i += 9) {
      const speck = .93 + .14 * Math.abs(Math.sin(p[i] * 91.7 + p[i + 1] * 47.3 + p[i + 2] * 63.1));
      for (let k = i; k < i + 9; k += 3) {
        const t = Math.max(0, Math.min(1, (p[k + 1] - y0) / (y1 - y0))), v = (low + (high - low) * t) * speck;
        c[k] *= v * (1 + t * .06); c[k + 1] *= v; c[k + 2] *= v * (1 - t * .05);
      }
    }
    return geo;
  }

  // 가장자리가 들쭉날쭉한 침엽수 한 층
  function skirt(r, h, n, seed) {
    const g = new THREE.ConeGeometry(r, h, n, 1, true), a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      if (a[i + 1] > 0) continue;
      const k = Math.round(Math.atan2(a[i], a[i + 2]) / (PI * 2) * n + n) % n, out = k % 2 ? 1.12 : .74;
      a[i] *= out; a[i + 2] *= out;
      a[i + 1] -= (k % 2 ? .16 : -.05) + Math.sin(k * 5.3 + seed) * .05;
    }
    return g;
  }

  // 울퉁불퉁한 잎 덩어리
  function clump(r, seed, detail = 1) {
    const g = new THREE.IcosahedronGeometry(r, detail), a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const n = 1 + .13 * Math.sin(a[i] * 7.1 / r + seed) + .11 * Math.sin(a[i + 1] * 8.3 / r + seed * 2) + .09 * Math.sin(a[i + 2] * 9.7 / r);
      a[i] *= n; a[i + 1] *= n * .88; a[i + 2] *= n;
    }
    return g;
  }

  // ---- 식물·바위 (원본 모양) ----
  const pine = (a, b, c) => {
    const parts = [part(cyl(.07, .17, 1.5, 6), '#59402f', 0, .7)];
    for (let i = 0; i < 6; i++) parts.push(part(skirt(1.22 - i * .185, 1.15 - i * .06, 14, i * 2.1), [a, a, b, b, c, c][i], 0, 1.3 + i * .5, 0, 0, i * 1.3));
    return shade(merge(parts), .5, 4.3, .62, 1.3);
  };
  const broad = (a, b, detail) => {
    const parts = [part(cyl(.1, .22, 2, 7), '#5e4634', 0, .95), part(cyl(.04, .08, 1, 5), '#5e4634', .35, 1.8, 0, 0, 0, -.7), part(cyl(.04, .08, 1, 5), '#5e4634', -.35, 1.7, .1, 0, 0, .75)];
    [[.98, a, 0, 2.5, 0], [.74, b, -.82, 2.05, .2], [.7, b, .8, 2.15, -.25], [.66, a, .12, 3.2, .1], [.6, b, .15, 2.1, .72], [.58, a, -.2, 2.2, -.75], [.5, b, -.55, 2.85, -.1]]
      .forEach(([r, c, x, y, z], i) => parts.push(part(clump(r, i * 1.9, detail), c, x, y, z, 0, i)));
    return shade(merge(parts), 1.3, 3.7, .6, 1.24);
  };
  const bush = (a, b) => shade(merge([
    part(clump(.55, 1), a, 0, .34), part(clump(.42, 2), b, .45, .24, .1, .3, .8), part(clump(.38, 3), b, -.42, .2, -.1, 1, .2), part(clump(.3, 4), a, .1, .22, .42)
  ]), 0, .85, .55, 1.25);

  function rock() {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      // 같은 꼭짓점은 같이 움직여야 틈이 안 생긴다
      const n = Math.sin(a[i] * 12.9 + a[i + 1] * 78.2 + a[i + 2] * 37.7) * .12 + 1;
      a[i] *= n; a[i + 1] *= n * .72; a[i + 2] *= n;
    }
    return shade(merge([part(g, '#8d918b')]), -.6, .6, .62, 1.14);
  }

  // 풀 한 포기: 가는 삼각형 여러 장
  function tuft(rand) {
    const pos = [], col = [], low = new THREE.Color('#ffffff').multiplyScalar(.66), high = new THREE.Color('#ffffff').multiplyScalar(1.32);
    for (let i = 0; i < 7; i++) {
      const a = rand() * PI * 2, r = rand() * .16, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = .55 + rand() * .45, lean = .28, w = .03;
      const sx = Math.cos(a + PI / 2) * w, sz = Math.sin(a + PI / 2) * w;
      const tx = x + Math.cos(a) * lean * h, tz = z + Math.sin(a) * lean * h;
      pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz, tx, h, tz);
      col.push(low.r, low.g, low.b, low.r, low.g, low.b, high.r, high.g, high.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    // 풀은 위를 보는 것으로 해야 얼룩지지 않는다
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: pos.length }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    return g;
  }

  const flower = () => merge([
    part(cyl(.01, .01, .24, 4), '#8fc070', 0, .12),
    ...[0, 1, 2, 3, 4].map(i => part(new THREE.OctahedronGeometry(.03), '#ffffff', Math.cos(i * 1.257) * .035, .25, Math.sin(i * 1.257) * .035, 0, -i * 1.257, .35, 1.25, .3, .8)),
    part(ico(.016), '#f2c34a', 0, .262)
  ]);
  const reed = () => merge([
    part(cyl(.012, .022, 1.7, 5), '#8f9a52', 0, .85),
    part(cyl(.05, .05, .3, 6), '#6d4526', 0, 1.55),
    part(cone(.05, 1.3, 4), '#7d9148', .14, .65, 0, 0, 0, -.16, 1, 1, .2)
  ]);
  const lily = () => merge([part(new THREE.CircleGeometry(.5, 14, .35, PI * 2 - .7), '#4c8552', 0, 0, 0, -PI / 2)]);

  // ---- 큰 구조물 ----
  function dock(info) {
    const list = [], wood = ['#9a7350', '#8c6744', '#a37d58'];
    let i = 0;
    for (let z = -3.3; z > info.end - .2; z -= .37) list.push(part(box(info.half * 2 + .25, .09, .32), wood[i++ % 3], info.x, .42, z, 0, (i % 2 ? .012 : -.01)));
    for (let z = -4.2; z > info.end - .3; z -= 2.1) for (const s of [-1, 1])
      list.push(part(cyl(.11, .13, 2.3, 7), '#5c432f', info.x + s * (info.half + .12), -.35, z));
    for (const s of [-1, 1]) list.push(part(box(.1, .12, -info.end - 3.2), '#6f5138', info.x + s * info.half, .34, (info.end - 3.4) / 2));
    return solid(list);
  }

  function rowboat(color) {
    const hull = new THREE.CylinderGeometry(.62, .62, 2.3, 8, 1, true, 0, PI);
    hull.rotateZ(-PI / 2);
    const tip = () => { const g = new THREE.ConeGeometry(.62, .9, 8, 1, true, 0, PI); g.rotateZ(-PI / 2); return g; };
    const stern = new THREE.CircleGeometry(.62, 8, PI, PI);
    stern.rotateY(PI / 2);
    return solid([
      part(hull, color), part(tip(), color, 1.6), part(stern, color, -1.15),
      part(box(.3, .07, 1.15), '#c9a377', -.45, -.08), part(box(.3, .07, 1.15), '#c9a377', .5, -.08),
      part(box(2.3, .07, .08), '#d8c7a4', 0, 0, .6), part(box(2.3, .07, .08), '#d8c7a4', 0, 0, -.6)
    ], { side: THREE.DoubleSide });
  }

  // 창문 불빛은 밤에 켜지도록 따로 돌려준다
  function cabin() {
    const g = new THREE.Group();
    const roof = cyl(2.5, 2.5, 4.6, 3);
    roof.rotateZ(PI / 2);
    roof.rotateX(-PI / 2);
    g.add(solid([
      part(box(4, 2.4, 3), '#9b6f4c', 0, 1.2),
      part(roof, '#6e3f36', 0, 3.1, 0, 0, 0, 0, 1, .6, 1),
      part(box(.55, 1.5, .55), '#7b7670', 1.2, 4),
      part(box(.9, 1.6, .08), '#5a3b28', -.9, .8, 1.52)
    ]));
    const glass = new THREE.MeshBasicMaterial({ color: 0x35424a });
    for (const x of [.4, 1.35]) {
      const w = new THREE.Mesh(box(.65, .65, .06), glass);
      w.position.set(x, 1.35, 1.52);
      g.add(w);
    }
    return { group: g, glass };
  }

  function lighthouse() {
    const list = [];
    for (let i = 0; i < 5; i++) list.push(part(cyl(1.35 - i * .13, 1.48 - i * .13, 2, 12), i % 2 ? '#c94a3f' : '#eeeae0', 0, 1 + i * 2));
    list.push(part(cyl(1.15, 1.15, .25, 12), '#3b4248', 0, 10.1), part(cone(.95, 1, 12), '#c94a3f', 0, 11.9));
    const g = new THREE.Group();
    g.add(solid(list));
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
    const room = new THREE.Mesh(cyl(.62, .62, 1.1, 10), lamp);
    room.position.y = 10.8;
    const beam = new THREE.Group();
    beam.position.y = 10.8;
    // 끝으로 갈수록 흐려져야 빛처럼 보인다
    const fade = texture(4, 64, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(.75, '#000');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    const light = new THREE.MeshBasicMaterial({ color: 0xfff2c0, alphaMap: fade, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(3.4, 34, 16, 1, true), light);
      c.rotation.z = s * PI / 2;
      c.position.x = s * 17;
      beam.add(c);
    }
    g.add(room, beam);
    return { group: g, beam };
  }

  function sailboat() {
    const sail = (w, h) => {
      const s = new THREE.BufferGeometry();
      s.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, w, 0, 0, 0, h, 0], 3));
      return s;
    };
    return solid([
      part(box(4, .7, 1.4), '#8a4b38', 0, .25), part(box(3, .25, 1.2), '#eee6d2', 0, .7),
      part(cyl(.06, .06, 5, 6), '#5a4a3a', 0, 3),
      part(sail(2.2, 4), '#f4efe2', .1, 1.1), part(sail(-1.6, 3.2), '#e9e2d0', -.1, 1.1)
    ], { side: THREE.DoubleSide });
  }

  function bridge(length) {
    const list = [];
    const n = Math.ceil(length / .8);
    for (let i = 0; i <= n; i++) {
      const t = i / n, z = -t * length, y = .6 + Math.sin(t * PI) * 2.2;
      list.push(part(box(3, .25, .86), i % 2 ? '#8c5b3e' : '#7e5036', 0, y, z, Math.cos(t * PI) * 2.2 * PI / length));
      if (i % 3 === 0) for (const s of [-1.4, 1.4]) list.push(part(box(.14, 1.1, .14), '#b0493a', s, y + .6, z));
    }
    for (const t of [.25, .5, .75]) list.push(part(cyl(.3, .36, 4, 8), '#77716a', 0, -1.4 + Math.sin(t * PI) * 1.6, -t * length));
    return solid(list);
  }

  function dam(width) {
    const list = [part(box(width, 4.2, 3), '#aaa496', 0, .6), part(box(width, .35, 3.6), '#8f897d', 0, 2.85)];
    for (let x = -width / 2 + 3; x < width / 2; x += 7) list.push(part(box(1.2, 4.6, 3.5), '#98927f', x, .6, .2));
    return solid(list);
  }

  // 모닥불: 장작 + 흔들리는 불꽃
  function campfire() {
    const g = new THREE.Group(), list = [];
    for (let i = 0; i < 5; i++) list.push(part(cyl(.07, .08, .9, 6), '#5a3d28', Math.cos(i * 1.257) * .2, .14, Math.sin(i * 1.257) * .2, 0, -i * 1.257, 1.25));
    for (let i = 0; i < 9; i++) list.push(part(ico(.13), '#7d807a', Math.cos(i * .7) * .55, .06, Math.sin(i * .7) * .55));
    g.add(solid(list));
    const flames = [['#ff6a1f', .26, .75], ['#ffa42a', .18, .6], ['#ffe27a', .1, .42]].map(([c, r, h]) => {
      const f = new THREE.Mesh(cone(r, h, 7), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .88, depthWrite: false }));
      f.position.y = .18 + h / 2;
      g.add(f);
      return f;
    });
    return { group: g, flames };
  }

  function lantern() {
    const g = new THREE.Group();
    g.add(solid([part(cyl(.05, .06, 1.4, 6), '#3a3f45', 0, .7), part(cone(.19, .16, 8), '#2c3035', 0, 1.65)]));
    const glow = new THREE.MeshBasicMaterial({ color: 0x6c6a55 });
    const bulb = new THREE.Mesh(ball(.12, 10, 8), glow);
    bulb.position.y = 1.48;
    g.add(bulb);
    return { group: g, glow };
  }

  // ---- 사람 ----
  const SHIRTS = ['#c8594a', '#3f7fb5', '#4e9a69', '#c79a3b', '#7a6bb5', '#c46b92', '#3f9a9a', '#d07a3a'];
  const SKIN = ['#f2c9a0', '#e8b48a', '#f5d3b0', '#d9a074'];

  function hatParts(id, color) {
    if (id === 'straw') return [part(cyl(.56, .56, .04, 18), color, 0, 2.14), part(cyl(.22, .29, .2, 14), color, 0, 2.24), part(cyl(.295, .295, .06, 14), '#8a4b38', 0, 2.17)];
    if (id === 'cap') return [part(new THREE.SphereGeometry(.29, 16, 8, 0, PI * 2, 0, PI / 2), color, 0, 2.03), part(box(.34, .035, .28), color, 0, 2.07, .34)];
    if (id === 'beanie') return [part(new THREE.SphereGeometry(.295, 16, 10, 0, PI * 2, 0, PI * .52), color, 0, 2.02, 0, 0, 0, 0, 1, 1.25, 1), part(ball(.08, 8, 6), '#efe7d6', 0, 2.42)];
    if (id === 'crown') {
      const list = [part(cyl(.25, .23, .15, 12), color, 0, 2.24)];
      for (let i = 0; i < 6; i++) list.push(part(cone(.055, .16, 5), color, Math.cos(i * 1.047) * .21, 2.38, Math.sin(i * 1.047) * .21));
      return list;
    }
    return [];
  }

  function avatar(look) {
    const n = look.seed, shirt = SHIRTS[n % SHIRTS.length], skin = SKIN[(n >> 3) % SKIN.length];
    const g = new THREE.Group();
    const legs = [-.14, .14].map(x => {
      const hip = new THREE.Group();
      hip.position.set(x, .86, 0);
      hip.add(solid([part(cyl(.12, .095, .82, 8), '#3b4455', 0, -.41), part(box(.2, .13, .33), '#4a362a', 0, -.79, .06)]));
      g.add(hip);
      return hip;
    });
    const arm = (s, forward) => [
      part(cyl(.085, .065, .62, 8), shirt, s * .37, 1.25 + forward * .09, forward * .24, -forward, 0, s * .12),
      part(ball(.072, 8, 6), skin, s * .41, .94 + forward * .28, forward * .47)
    ];
    const hat = DATA.hats.find(h => h.id === look.hat) || DATA.hats[0];
    g.add(solid([
      part(cyl(.25, .29, .72, 12), shirt, 0, 1.21),
      part(ball(.27, 14, 8), shirt, 0, 1.55, 0, 0, 0, 0, 1.12, .6, .9),
      part(cyl(.1, .1, .14, 8), skin, 0, 1.68),
      part(ball(.265, 18, 14), skin, 0, 1.92),
      part(new THREE.SphereGeometry(.285, 16, 10, 0, PI * 2, 0, PI * .55), '#3a2c22', 0, 1.95, -.02, -.35),
      part(ball(.033, 8, 6), '#22201e', -.09, 1.93, .245), part(ball(.033, 8, 6), '#22201e', .09, 1.93, .245),
      ...arm(-1, .1), ...arm(1, .9),
      part(box(.42, .5, .2), '#6f7a52', 0, 1.28, -.3),
      part(cyl(.012, .025, 2.3, 5), '#6b5138', .41, 1.72, 1.12, 1.05),
      ...hatParts(hat.id, hat.color)
    ]));
    return { group: g, legs };
  }

  // ---- 글자판 ----
  function texture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function sprite(tex, w, h) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    s.scale.set(w, h, 1);
    return s;
  }

  const FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
  function pill(g, x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
  }

  function tag(nick, level) {
    const tex = texture(512, 96, g => {
      g.textBaseline = 'middle';
      g.font = `600 34px ${FONT}`;
      const lv = `Lv.${level}`, lw = g.measureText(lv).width;
      g.font = `700 42px ${FONT}`;
      const nw = g.measureText(nick).width, w = Math.min(500, lw + nw + 66), x = 256 - w / 2;
      pill(g, x, 12, w, 70, 35, 'rgba(9,27,34,.74)');
      g.fillStyle = '#fff';
      g.fillText(nick, x + 42 + lw, 49, w - lw - 60);
      g.font = `600 34px ${FONT}`;
      g.fillStyle = '#f5bd4f';
      g.fillText(lv, x + 26, 50);
    });
    return sprite(tex, 2.6, .49);
  }

  // 긴 말은 여러 줄로 (최대 5줄)
  function bubble(text) {
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `600 40px ${FONT}`;
    const lines = [''];
    for (const ch of text) {
      if (probe.measureText(lines[lines.length - 1] + ch).width > 560) lines.push('');
      lines[lines.length - 1] += ch;
      if (lines.length > 5) break;
    }
    if (lines.length > 5) { lines.length = 5; lines[4] = lines[4].slice(0, -1) + '…'; }
    const h = lines.length * 52 + 68;
    let width = 0;
    const tex = texture(640, h, g => {
      g.font = `600 40px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      width = Math.max(...lines.map(l => g.measureText(l).width)) + 60;
      pill(g, 320 - width / 2, 4, width, h - 32, 30, 'rgba(255,255,255,.95)');
      g.beginPath(); g.moveTo(298, h - 30); g.lineTo(320, h - 4); g.lineTo(342, h - 30); g.fill();
      g.fillStyle = '#172a30';
      lines.forEach((l, i) => g.fillText(l, 320, 42 + i * 52));
    });
    const s = sprite(tex, 3.4, 3.4 * h / 640);
    s.center.set(.5, 0);
    return s;
  }

  const emoji = e => sprite(texture(160, 160, g => {
    g.font = '120px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(e, 80, 90);
  }), 1, 1);

  // 튀어오르는 물고기 (+x 가 머리)
  const TALL = { slim: .24, oval: .4, deep: .52, long: .16, flat: .52, tuna: .36, sword: .32, catfish: .28, sturgeon: .2, ribbon: .1 };
  function fish3d(art, length) {
    const h = TALL[art.shape] || .35;
    const body = ball(.5, 14, 10).toNonIndexed();
    const top = new THREE.Color(art.back), low = new THREE.Color(art.belly), c = new THREE.Color();
    const tail = cone(.2, .3, 4), dorsal = cone(.14, .24, 4);
    const eye = ball(.035, 8, 6);
    const list = [
      part(tail, art.fin, -.58, 0, 0, 0, 0, -PI / 2, Math.max(.7, h * 2.4), 1, .16),
      part(dorsal, art.fin, -.04, h * .5, 0, 0, 0, -.3, 1, .9, .14),
      part(eye, '#111111', .34, h * .1, .085), part(eye.clone(), '#111111', .34, h * .1, -.085)
    ];
    const rest = merge(list);
    body.scale(1, h, .2);
    const p = body.attributes.position.array, colors = [];
    for (let i = 0; i < p.length; i += 3) {
      c.copy(low).lerp(top, Math.max(0, Math.min(1, p[i + 1] / h * 3 + .55)));
      colors.push(c.r, c.g, c.b);
    }
    body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    body.deleteAttribute('uv');
    body.computeVertexNormals();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(body, lit()), new THREE.Mesh(rest, lit()));
    g.scale.setScalar(length);
    return g;
  }

  // 지우는 화면의 모양·재질·그림을 모두 버린다
  function dispose(obj) {
    obj.traverse(o => {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); }
    });
    if (obj.parent) obj.parent.remove(obj);
  }

  root.Props = {
    part, merge, lit, solid, sway, wind, scatter, box, cyl, cone, ico, ball,
    clump, shade, pine, broad, bush, rock, tuft, flower, reed, lily,
    dock, rowboat, cabin, lighthouse, sailboat, bridge, dam, campfire, lantern,
    avatar, texture, sprite, tag, bubble, emoji, fish3d, dispose
  };
})(this);
