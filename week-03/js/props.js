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

  // 여러 조각을 꼭짓점 색을 가진 한 덩어리로 (면마다 빛이 달라 보인다). smooth 면 원래의 둥근 빛을 지킨다
  function merge(parts, smooth) {
    const pos = [], col = [], nor = [], c = new THREE.Color();
    for (const p of parts) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      g.applyMatrix4(p.m);
      const a = g.attributes.position.array, n = g.attributes.normal && g.attributes.normal.array, flip = p.m.determinant() < 0;
      const own = p.color ? null : g.attributes.color.array; // 색을 안 주면 모양이 가진 색을 쓴다
      if (!own) c.set(p.color);
      for (let i = 0; i < a.length; i += 9) for (const k of flip ? [0, 6, 3] : [0, 3, 6]) {
        pos.push(a[i + k], a[i + k + 1], a[i + k + 2]);
        if (own) col.push(own[i + k], own[i + k + 1], own[i + k + 2]); else col.push(c.r, c.g, c.b);
        if (smooth) nor.push(n[i + k], n[i + k + 1], n[i + k + 2]);
      }
      g.dispose();
      p.geo.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (smooth) out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    else out.computeVertexNormals();
    return out;
  }

  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, n = 8) => new THREE.CylinderGeometry(rt, rb, h, n);
  const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
  const ico = r => new THREE.IcosahedronGeometry(r, 0);
  const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

  const lit = opts => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts));
  function solid(parts, opts, smooth) {
    const m = new THREE.Mesh(merge(parts, smooth), lit(opts));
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

  // 한 번 만들어 두고 계속 쓰는 그림. dispose 가 건드리지 않는다
  const kept = new Map();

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

  // 넓게 퍼진 것은 방향별로 나눠 심는다. 등 뒤의 것은 통째로 건너뛸 수 있다
  function forest(geo, material, list, shadow, { slices = 12, order = 0 } = {}) {
    const group = new THREE.Group(), lots = Array.from({ length: slices }, () => []);
    for (const p of list) lots[Math.floor((Math.atan2(p.x, p.z) / (PI * 2) + 1) * slices) % slices].push(p);
    geo.computeBoundingSphere();
    const { center, radius } = geo.boundingSphere, reach = center.length() + radius + .3;
    for (const lot of lots) {
      if (!lot.length) continue;
      const part = new THREE.BufferGeometry(), box3 = new THREE.Box3(), v = new THREE.Vector3(); // 꼭짓점은 같이 쓰고 크기만 따로 갖는다
      for (const name in geo.attributes) part.setAttribute(name, geo.attributes[name]);
      let grow = 0;
      for (const p of lot) { box3.expandByPoint(v.set(p.x, p.y, p.z)); grow = Math.max(grow, p.s * Math.max(1, p.h || 1)); }
      part.boundingSphere = box3.getBoundingSphere(new THREE.Sphere());
      part.boundingSphere.radius += reach * grow;
      const mesh = scatter(part, material, lot, shadow);
      mesh.frustumCulled = true;
      mesh.renderOrder = order;
      group.add(mesh);
    }
    return group;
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
  const pine = (a, b, c, snow) => {
    const parts = [part(cyl(.07, .17, 1.5, 6), '#59402f', 0, .7)];
    for (let i = 0; i < 6; i++) {
      parts.push(part(skirt(1.22 - i * .185, 1.15 - i * .06, 14, i * 2.1), [a, a, b, b, c, c][i], 0, 1.3 + i * .5, 0, 0, i * 1.3));
      if (snow) parts.push(part(skirt(1.02 - i * .16, .92 - i * .05, 14, i * 2.1 + .4), '#e9f0f7', 0, 1.47 + i * .5, 0, 0, i * 1.3 + .16));
    }
    return shade(merge(parts), .5, 4.3, snow ? .78 : .62, snow ? 1.08 : 1.3);
  };
  const broad = (a, b, detail) => {
    const parts = [part(cyl(.1, .22, 2, 7), '#5e4634', 0, .95), part(cyl(.04, .08, 1, 5), '#5e4634', .35, 1.8, 0, 0, 0, -.7), part(cyl(.04, .08, 1, 5), '#5e4634', -.35, 1.7, .1, 0, 0, .75)];
    [[.98, a, 0, 2.5, 0], [.74, b, -.82, 2.05, .2], [.7, b, .8, 2.15, -.25], [.66, a, .12, 3.2, .1], [.6, b, .15, 2.1, .72], [.58, a, -.2, 2.2, -.75], [.5, b, -.55, 2.85, -.1]]
      .forEach(([r, c, x, y, z], i) => parts.push(part(clump(r, i * 1.9, detail), c, x, y, z, 0, i)));
    return shade(merge(parts), 1.3, 3.7, .6, 1.24);
  };
  // ---- 잎이 살아 있는 나무 (높음 화질) ----
  // 안쪽은 어두운 덩어리(그림자를 드리운다), 바깥은 잎 무늬가 그려진 얇은 판 여러 장
  const LEAF = 256;
  function foliage() {
    if (kept.has('foliage')) return kept.get('foliage');
    const c = document.createElement('canvas'), rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
    c.width = LEAF * 2; c.height = LEAF;
    const g = c.getContext('2d'), tone = (lo, hi) => { const v = Math.round((lo + rand() * (hi - lo)) * 255); return `rgb(${v},${v},${v})`; };
    // 왼쪽: 활엽수 잎 뭉치. 뒤에서 앞으로 갈수록 밝다
    for (let i = 0; i < 120; i++) {
      const t = i / 120, a = rand() * PI * 2, r = Math.sqrt(rand()) * 98, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, s = 15 + rand() * 9;
      g.save();
      g.translate(x, y);
      g.rotate(a + PI / 2 + (rand() - .5) * 1.7);
      g.fillStyle = tone(.42 + t * .3, .6 + t * .4);
      g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * .78, -s * .1, 0, s); g.quadraticCurveTo(-s * .78, -s * .1, 0, -s); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -s * .8); g.lineTo(0, s * .9); g.stroke();
      g.restore();
    }
    // 오른쪽: 침엽수 가지. 아래(줄기 쪽)에서 위(끝)로 자란다
    g.lineCap = 'round';
    for (const [x0, y0, x1, y1, len, n] of [[384, 252, 384, 26, 56, 78], [384, 190, 316, 118, 34, 34], [384, 190, 452, 118, 34, 34], [384, 128, 336, 66, 28, 28], [384, 128, 432, 66, 28, 28]]) {
      const dir = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, l = len * (1 - t * .55) * (.75 + rand() * .4), a = dir + side * (.95 - t * .5 + (rand() - .5) * .25);
        g.strokeStyle = tone(.5 + t * .2, .8 + t * .2); g.lineWidth = 3.4;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    }
    // 비치는 곳의 색을 잎 색으로 채워야 테두리가 검게 안 번진다
    const px = g.getImageData(0, 0, c.width, c.height).data, data = new Uint8Array(px.length);
    for (let i = 0; i < px.length; i += 4) { const v = px[i + 3] > 24 ? px[i] : 170; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = px[i + 3]; }
    const t = new THREE.DataTexture(data, c.width, c.height, THREE.RGBAFormat);
    Object.assign(t, { flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4, keep: true, needsUpdate: true });
    kept.set('foliage', t);
    return t;
  }

  function leafy(amp, base) {
    const m = lit({ side: THREE.DoubleSide, map: foliage(), alphaTest: .5, alphaToCoverage: true });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = wind;
      s.fragmentShader = s.fragmentShader.replace(/\( gl_FrontFacing \) \? (vLightFront|vIndirectFront) : (vLightBack|vIndirectBack)/g, '$1')
        // 멀어질수록 무늬가 뭉개져 잎이 사라지는 것을 메우고, 테두리는 한 점 너비로 부드럽게
        .replace('#include <alphatest_fragment>', `
          vec2 leafUv = vUv * ${LEAF}.0;
          float leafLod = max(0.0, 0.5 * log2(max(dot(dFdx(leafUv), dFdx(leafUv)), dot(dFdy(leafUv), dFdy(leafUv))) + 1e-6));
          float leafA = diffuseColor.a * (1.0 + leafLod * 0.28);
          diffuseColor.a = clamp((leafA - 0.45) / max(fwidth(leafA), 0.001) + 0.5, 0.0, 1.0);
          if (diffuseColor.a < 0.3) discard;`)
        .replace('vec3 outgoingLight = reflectedLight.directDiffuse', 'reflectedLight.indirectDiffuse *= 1.4;\n vec3 outgoingLight = reflectedLight.directDiffuse');
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3][0] * .6 + instanceMatrix[3][2] * .45;
        transformed.x += (sin(uTime * 1.6 + ph) + sin(uTime * .7 + ph * .3) * .8) * ${amp.toFixed(3)} * max(position.y - ${base.toFixed(3)}, 0.0);
        transformed.y += sin(uTime * 2.7 + ph + position.x * 5.0 + position.z * 4.0) * .012;
        #endif`);
    };
    m.customProgramCacheKey = () => `leafy-${amp}-${base}`;
    return m;
  }

  // 네모 판들을 하나로. quad = { at: [네 꼭짓점], uv: 0 활엽 | 1 침엽, light: [네 밝기], color, n: 빛을 받는 방향 }
  function cards(quads) {
    const pos = [], col = [], nor = [], uvs = [], c = new THREE.Color();
    for (const q of quads) {
      c.set(q.color);
      const u0 = q.u ? .5 + q.u[0] * .5 : 0, u1 = q.u ? .5 + q.u[1] * .5 : .5, [v0, v1] = q.v || [1, 0], uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        pos.push(...q.at[k]); uvs.push(...uv[k]); nor.push(...q.n);
        const l = q.light[k], w = q.white ? q.white[k] : 0;
        col.push((c.r * (1 - w) + .93 * w) * l, (c.g * (1 - w) + .96 * w) * l, (c.b * (1 - w) + w) * l);
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list, n] of [['position', pos, 3], ['color', col, 3], ['normal', nor, 3], ['uv', uvs, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    return g;
  }
  const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // 둥근 덩어리마다 겉에 잎 뭉치를 붙인다. 빛은 나무 전체가 하나의 둥근 덩어리인 것처럼 받는다
  function clothe(balls, mid, y0, y1, size, dense, seed) {
    const rand = dice(seed), quads = [], v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [r, color, x, y, z] of balls) for (let i = 0, count = Math.round(dense * r); i < count; i++) {
      const t = 1 - 2 * (i + .5) / count, a = i * 2.39996 + rand() * .6, k = Math.sqrt(1 - t * t);
      v.set(Math.cos(a) * k, t * .9, Math.sin(a) * k);
      const at = [x + v.x * r * .92, y + v.y * r * .92, z + v.z * r * .92], s = size * (.75 + rand() * .5);
      w.copy(v).add(n.set(rand() - .5, rand() - .5, rand() - .5).multiplyScalar(1.25)).normalize();
      u.crossVectors(Math.abs(w.y) > .9 ? n.set(1, 0, 0) : up, w).normalize().applyAxisAngle(w, rand() * PI * 2);
      const o = new THREE.Vector3().crossVectors(w, u), spot = (p, q) => at.map((c, j) => c + (u.getComponent(j) * p + o.getComponent(j) * q) * s * .5);
      const h = Math.max(0, Math.min(1, (at[1] - y0) / (y1 - y0))), l = (.66 + h * .72) * (.86 + rand() * .28);
      n.set(at[0] - mid[0], (at[1] - mid[1]) * 1.1 + .35, at[2] - mid[2]).normalize();
      quads.push({ at: [spot(-1, 1), spot(1, 1), spot(1, -1), spot(-1, -1)], light: [l * 1.06, l * 1.06, l * .9, l * .9], color, n: n.toArray() });
    }
    return cards(quads);
  }

  const CROWN = (a, b) => [[.98, a, 0, 2.5, 0], [.74, b, -.82, 2.05, .2], [.7, b, .8, 2.15, -.25], [.66, a, .12, 3.2, .1], [.6, b, .15, 2.1, .72], [.58, a, -.2, 2.2, -.75], [.5, b, -.55, 2.85, -.1]];
  const broadLeaf = (a, b, seed = 5) => {
    const balls = CROWN(a, b), dim = c => shade2(c, .74);
    return {
      core: shade(merge([part(cyl(.1, .22, 2, 9), '#5e4634', 0, .95), part(cyl(.04, .08, 1, 6), '#5e4634', .35, 1.8, 0, 0, 0, -.7), part(cyl(.04, .08, 1, 6), '#5e4634', -.35, 1.7, .1, 0, 0, .75),
        ...balls.map(([r, c, x, y, z], i) => part(clump(r * .84, i * 1.9, 1), dim(c), x, y, z, 0, i))]), 1.3, 3.7, .7, 1.2),
      leaves: clothe(balls, [0, 2.4, 0], 1.5, 3.7, .95, 30, seed)
    };
  };
  // 자작나무: 흰 줄기에 얇고 길쭉한 잎 덩어리
  const BIRCH = (a, b) => [[.56, a, 0, 2.35, 0], [.5, b, .34, 1.85, .16], [.5, b, -.3, 2.9, -.12], [.4, a, .16, 3.45, .06], [.44, a, -.4, 2.05, -.22], [.27, b, .02, 3.9, 0]];
  const birchTrunk = () => [part(cyl(.05, .1, 3.2, 7), '#d9d4c6', 0, 1.6), ...[.35, .8, 1.15, 1.7].map((y, i) => part(cyl(.088 - y * .013, .092 - y * .013, .06, 7), '#4b463f', 0, y, 0, .1 * (i % 2 ? 1 : -1))), part(cyl(.02, .04, .9, 5), '#cfc9ba', .2, 1.75, .08, 0, 0, -.6), part(cyl(.02, .04, .9, 5), '#cfc9ba', -.2, 2.1, -.08, 0, 0, .6)];
  const birch = (a, b) => shade(merge([...birchTrunk(), ...BIRCH(a, b).map(([r, c, x, y, z], i) => part(clump(r, i * 2.3), c, x, y, z, 0, i))]), .6, 3.9, .74, 1.2);
  const birchLeaf = (a, b) => ({
    core: shade(merge([...birchTrunk(), ...BIRCH(a, b).map(([r, c, x, y, z], i) => part(clump(r * .72, i * 2.3), shade2(c, .74), x, y, z, 0, i))]), .6, 3.9, .8, 1.15),
    leaves: clothe(BIRCH(a, b), [0, 2.4, 0], 1.3, 4, .66, 44, 23)
  });
  const bushLeaf = (a, b) => ({
    core: shade(merge([[.55, a, 0, .34, 0], [.42, b, .45, .24, .1], [.38, b, -.42, .2, -.1], [.3, a, .1, .22, .42]].map(([r, c, x, y, z], i) => part(clump(r * .82, i + 1), shade2(c, .6), x, y, z))), 0, .85, .6, 1.2),
    leaves: clothe([[.55, a, 0, .34, 0], [.42, b, .45, .24, .1], [.38, b, -.42, .2, -.1], [.3, a, .1, .22, .42]], [0, .15, 0], .05, .85, .5, 44, 9)
  });
  // 침엽수: 층층이 처진 가지. 한 가지는 등마루에서 양옆으로 꺾인 두 장이라 어느 쪽에서 봐도 얇지 않다
  const pineLeaf = (a, b, c, snow) => {
    const parts = [part(cyl(.06, .17, 3.6, 7), '#59402f', 0, 1.75)], quads = [], rand = dice(31), tones = [a, a, a, b, b, b, c, c, c];
    for (let i = 0; i < 6; i++) parts.push(part(skirt((1.22 - i * .185) * .7, 1.15 - i * .06, 12, i * 2.1), shade2([a, a, b, b, c, c][i], .68), 0, 1.3 + i * .5, 0, 0, i * 1.3));
    for (let i = 0; i < 9; i++) {
      const t = i / 8, r = 1.42 * Math.pow(1 - t, .82) + .2, y = .98 + t * 2.95, n = Math.round(11 - t * 5);
      for (let k = 0; k < n; k++) {
        const turn = (k + (i % 2) * .5 + (rand() - .5) * .4) / n * PI * 2, len = r * (.86 + rand() * .3), dx = Math.sin(turn), dz = Math.cos(turn), wide = len * .42 + .1, drop = len * (.42 - t * .75) + .05;
        const root = [dx * .03, y + .14, dz * .03], tip = [dx * len, y + .14 - drop, dz * len], l = (.72 + t * .52) * (.88 + rand() * .24);
        for (const s of [-1, 1]) {
          const side = p => [p[0] + dz * s * wide, p[1] - wide * .5, p[2] - dx * s * wide];
          quads.push({ at: [root, side(root), side(tip), tip], u: s < 0 ? [.5, 0] : [.5, 1], light: [l * .62, l * .55, l * .95, l * 1.22], color: tones[i], n: new THREE.Vector3(dx * .75 + dz * s * .35, .62, dz * .75 - dx * s * .35).normalize().toArray(), white: snow && [.95, .3, .25, .85] });
        }
      }
    }
    const top = 4.12;
    for (const s of [0, PI / 2]) quads.push({ at: [[Math.cos(s) * -.17, top - .62, Math.sin(s) * -.17], [Math.cos(s) * .17, top - .62, Math.sin(s) * .17], [Math.cos(s) * .17, top + .12, Math.sin(s) * .17], [Math.cos(s) * -.17, top + .12, Math.sin(s) * -.17]], u: [.2, .8], light: [1, 1, 1.25, 1.25], color: c, n: [0, 1, 0], white: snow && [.5, .5, .8, .8] });
    return { core: shade(merge(parts), .5, 4.3, .8, 1.2), leaves: cards(quads) };
  };
  // 야자수: 마디진 줄기가 +x 로 휘고, 꼭대기에서 긴 잎이 사방으로 처진다
  const FRONDS = seed => {
    const rand = dice(seed), list = [];
    for (let i = 0; i < 15; i++) {
      const low = i % 3 === 0, a = i * 2.39996 + rand() * .4, L = 1.75 + rand() * .4, up = low ? .15 + rand() * .2 : .75 + rand() * .55, drop = low ? 1.45 : 1.5 + rand() * .4;
      list.push({ dx: Math.cos(a), dz: Math.sin(a), wide: .5 + rand() * .1, tone: rand(), at: t => [.45 + Math.cos(a) * L * t * (1 - .16 * t), 3.58 + up * t - drop * t * t, Math.sin(a) * L * t * (1 - .16 * t)] });
    }
    return list;
  };
  const palmStem = () => {
    const at = t => [-.5 + .95 * t * t, 3.6 * t - .1, 0], list = [];
    for (let i = 0; i < 9; i++) list.push(limb(at(i / 9), at((i + 1) / 9), .125 - i * .0075, .142 - i * .0075, i % 2 ? '#a08a6c' : '#8f7a5e', 8)[0]);
    for (const [x, y, z] of [[.33, 3.42, .1], [.5, 3.38, -.13], [.56, 3.42, .1]]) list.push(part(ball(.095, 8, 6), '#6b4a2c', x, y, z));
    return list;
  };
  const palmLeaf = (a, b, seed) => {
    const quads = [];
    for (const f of FRONDS(seed)) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) {
      const p = f.at(j / 4), q = f.at((j + 1) / 4), side = o => [o[0] - f.dz * s * f.wide, o[1] - f.wide * .42, o[2] + f.dx * s * f.wide], l = .74 + j * .15 + f.tone * .16;
      quads.push({ at: [p, side(p), side(q), q], u: s < 0 ? [.5, 0] : [.5, 1], v: [1 - j / 4, .75 - j / 4], light: [l * .8, l * .72, l * .86, l], color: f.tone < .5 ? a : b, n: new THREE.Vector3(f.dx * .45 - f.dz * s * .3, .85, f.dz * .45 + f.dx * s * .3).normalize().toArray() });
    }
    return { core: shade(merge(palmStem()), 0, 3.6, .7, 1.1), leaves: cards(quads) };
  };
  const palmTree = (a, b, seed) => {
    const pos = [], col = [], c = new THREE.Color();
    for (const f of FRONDS(seed)) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) {
      const w = [.35, 1, .95, .6, .04], p = f.at(j / 4), q = f.at((j + 1) / 4), side = (o, k) => [o[0] - f.dz * s * f.wide * .62 * w[k], o[1] - f.wide * .3 * w[k], o[2] + f.dx * s * f.wide * .62 * w[k]], at = [p, side(p, j), side(q, j + 1), q];
      c.set(f.tone < .5 ? a : b).multiplyScalar((s < 0 ? .84 : 1) * (.8 + j * .1));
      for (const k of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) { pos.push(...at[k]); col.push(c.r, c.g, c.b); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return shade(merge([...palmStem(), { geo, color: null, m: new THREE.Matrix4() }]), 0, 3.6, .72, 1.1);
  };
  const bush = (a, b) => shade(merge([
    part(clump(.55, 1), a, 0, .34), part(clump(.42, 2), b, .45, .24, .1, .3, .8), part(clump(.38, 3), b, -.42, .2, -.1, 1, .2), part(clump(.3, 4), a, .1, .22, .42)
  ]), 0, .85, .55, 1.25);

  function rock() {
    // 큰 면 몇 개로 깎고 모서리만 닳은 바위. 방향마다 가장 가까운 깎인 면까지의 거리를 부드럽게 고른다
    const g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position.array, n = g.attributes.normal.array, rand = dice(41);
    const cuts = Array.from({ length: 15 }, (_, i) => { const y = 1 - 2 * (i + .5) / 15, k = Math.sqrt(1 - y * y), t = i * 2.4 + rand() * .7; return [Math.cos(t) * k, y, Math.sin(t) * k, .74 + rand() * .3]; });
    const at = (x, y, z) => {
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      let sum = 0;
      for (const [p, q, r, d] of cuts) { const c = (x * p + y * q + z * r) / d; if (c > 0) sum += Math.pow(c, 22); }
      const r = Math.pow(sum, -1 / 22) * (1 + .018 * Math.sin(x * 17 + z * 9) * Math.sin(y * 21 + x * 5));
      return new THREE.Vector3(x * r, y * r * .74, z * r);
    };
    const u = new THREE.Vector3(), v = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < a.length; i += 3) {
      d.set(a[i], a[i + 1], a[i + 2]);
      (Math.abs(d.y) > .8 ? u.set(1, 0, 0) : u.set(0, 1, 0)).cross(d).normalize().multiplyScalar(.02);
      v.crossVectors(d, u);
      const p = at(d.x, d.y, d.z), pu = at(d.x + u.x, d.y + u.y, d.z + u.z).sub(p), pv = at(d.x + v.x, d.y + v.y, d.z + v.z).sub(p);
      p.toArray(a, i);
      pu.cross(pv).normalize();
      if (pu.dot(p) < 0) pu.negate();
      pu.toArray(n, i);
    }
    return shade(merge([part(g, '#8d918b')], true), -.6, .6, .6, 1.16);
  }

  const stem = () => merge([part(cyl(.008, .01, .24, 4), '#7fae5c', 0, .12), part(cone(.02, .12, 4), '#7fae5c', .03, .07, 0, 0, 0, -.7, 1, 1, .3)]);
  const flower = () => merge([
    ...[0, 1, 2, 3, 4].map(i => part(new THREE.OctahedronGeometry(.03), '#ffffff', Math.cos(i * 1.257) * .035, .25, Math.sin(i * 1.257) * .035, 0, -i * 1.257, .35, 1.25, .3, .8)),
    part(ico(.016), '#f2c34a', 0, .262)
  ]);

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

  // 타고 다니는 낚싯배. +x 가 뱃머리, y 0 이 뱃전. 바닥이 물보다 높아 안에 물이 안 비친다
  function skiff(color) {
    const N = 16, M = 12, X0 = -1.8, X1 = 2.45, BED = -.2;
    const at = (t, k) => { const bow = Math.max(0, (t - .42) / .58); return { x: X0 + (X1 - X0) * t, w: .86 * (.9 + .1 * Math.min(1, t * 5)) * Math.pow(Math.max(0, 1 - Math.pow(bow, 2.3)), .8) * k, d: .6 * (1 - .5 * bow * bow) * k, lip: .24 * t * t * t }; };
    const loft = (rows, cols, point) => {
      const g = new THREE.BufferGeometry(), pos = [], idx = [];
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) pos.push(...point(i / rows, j / cols));
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const side = (t, j, k) => { const o = at(t, k), a = j * PI, c = Math.cos(a); return [o.x, o.lip - o.d * Math.pow(Math.sin(a), .5), o.w * Math.sign(c) * Math.pow(Math.abs(c), .62)]; };
    const rail = z => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 18 }, (_, i) => { const o = at(i / 17, 1); return new THREE.Vector3(o.x, o.lip + .01, z * o.w); })), 26, .045, 6);
    const wall = (t, lo) => loft(6, M, (k, j) => { const p = side(t, j, 1); return [p[0], lo + (p[1] - lo) * k, p[2] * k]; });
    const wood = '#b98f5e', trim = '#e4d2ac', parts = [
      part(loft(N, M, (t, j) => side(t, j, 1)), color),
      part(loft(N, M, (t, j) => { const p = side(t, j, .955); return [p[0], p[1] + .004, p[2]]; }), '#cdb78e'),
      part(wall(0, -.1), color, .0), part(wall(0, -.1), '#bfa77c', .035, .01), part(loft(10, 1, (t, j) => { const o = at(.005 + t * .87, .95); return [o.x, BED - .012, o.w * (j * 2 - 1)]; }), '#6b4d2e'), part(rail(1), trim), part(rail(-1), trim),
      part(box(.07, .09, 1.6), trim, X0, .02), part(box(.36, .055, 1.62), wood, -.95, -.02), part(box(.34, .055, 1.6), wood, .55, -.01),
      part(loft(6, 4, (t, j) => { const o = at(.8 + t * .19, .97); return [o.x, o.lip + .012, o.w * (j * 2 - 1)]; }), wood)
    ];
    for (let i = 0; i < 6; i++) parts.push(part(loft(10, 1, (t, j) => { const o = at(.01 + t * .86, .93); return [o.x, BED, o.w * ((i + j * .955) / 3 - 1)]; }), i % 2 ? '#a57c4e' : '#b28a5a'));
    // 뒤에 단 작은 모터, 짐 상자, 앞쪽 밧줄
    parts.push(part(box(.3, .2, .23), '#2b3338', -2, .3), part(box(.26, .08, .2), '#d5dde0', -2, .43), part(cyl(.035, .035, .85, 7), '#3a444a', -2, -.18), part(cyl(.022, .022, .5, 6), '#2b3338', -1.66, .3, .08, 0, 0, PI / 2 - .18),
      part(box(.42, .22, .27), '#c5492f', 1.12, BED + .11, -.2), part(box(.43, .05, .28), '#e9e2d2', 1.12, BED + .24, -.2), part(box(.12, .03, .05), '#2b3338', 1.12, BED + .28, -.2),
      part(new THREE.TorusGeometry(.13, .028, 5, 14), '#e0cfa2', 1.98, .22, 0, PI / 2), part(new THREE.TorusGeometry(.1, .028, 5, 14), '#cdb987', 1.98, .26, 0, PI / 2));
    return solid(parts, { side: THREE.DoubleSide });
  }

  // 창문 불빛은 밤에 켜지도록 따로 돌려준다
  function cabin(snow) {
    const g = new THREE.Group();
    const roof = cyl(2.5, 2.5, 4.6, 3);
    roof.rotateZ(PI / 2);
    roof.rotateX(-PI / 2);
    g.add(solid([
      part(box(4, 2.4, 3), '#9b6f4c', 0, 1.2),
      part(roof, '#6e3f36', 0, 3.1, 0, 0, 0, 0, 1, .6, 1),
      ...(snow ? [part(roof.clone(), '#f1f6fa', 0, 3.24, 0, 0, 0, 0, 1.03, .6, 1.04), part(box(.62, .16, .62), '#f1f6fa', 1.2, 4.8), ...[-1.5, -.6, .3, 1.1, 1.9].map((x, i) => part(cone(.05, .3 + i % 2 * .16, 5), '#dcedf6', x, 1.78 - i % 2 * .06, 2.14, PI))] : []),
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
    // 끝과 옆으로 갈수록 흐려져야 빛처럼 보인다
    const light = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vTo; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vTo = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN, vTo; void main() { float k = pow(max(dot(normalize(vN), normalize(vTo)), 0.0), 2.2) * vUv.y * vUv.y; gl_FragColor = vec4(vec3(1.0, 0.93, 0.72) * k * 0.55, 1.0); }'
    });
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(3.4, 34, 28, 1, true), light);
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

  // 댐: 물때가 앉은 벽, 가운데 수문 다섯과 권양기 집. 해를 등지고 서 있어서 색을 밝게 준다
  function dam(width) {
    const list = [part(box(width, 4.6, 3), '#b9b0a0', 0, .4), part(box(width, .3, 3.8), '#cfc7b6', 0, 2.8)], rail = '#66707a';
    for (let x = -width / 2 + 2; x < width / 2; x += 5.2) {
      if (Math.abs(x) > 19) list.push(part(box(.8, 4.4, .6), '#aca392', x, .4, 1.6));
      for (const k of [0, 2.6]) if (Math.abs(x + k) > 19) list.push(part(box(.09, .8, .09), rail, x + k, 3.3, 1.7));
    }
    for (const s of [-1, 1]) for (const y of [3.35, 3.68]) list.push(part(box(width / 2 - 19, .07, .07), rail, s * (width / 4 + 9.5), y, 1.7));
    for (let i = -3; i < 3; i++) list.push(part(box(1.5, 7.4, 4.6), '#c4bcab', i * 6.2 + 3.1, 1.8, .4), part(box(1.9, .3, 5), '#d6cfbf', i * 6.2 + 3.1, 5.6, .4));
    for (let i = -2; i <= 2; i++) {
      const x = i * 6.2;
      list.push(part(box(4.9, 3.4, .3), '#4f6873', x, .9, 1.9), part(box(3.1, 1.7, 2.6), '#d9d2c2', x, 6.9, .3), part(cyl(.1, 2.5, 1, 4), '#8c5244', x, 8.2, .3, 0, PI / 4), part(box(.7, .8, .1), '#3d4b55', x, 6.9, 1.62));
      for (const y of [-.2, .8, 1.8]) list.push(part(box(4.9, .16, .24), '#6f8893', x, y, 2.12));
      for (const k of [-1.5, 0, 1.5]) list.push(part(box(.16, 3.3, .2), '#627b86', x + k, .9, 2.1));
    }
    list.push(part(box(33, .4, 3), '#b3ab9a', 0, 5.85));
    return new THREE.Mesh(shade(merge(list), -1.6, 3.2, .95, 1.75), lit());
  }

  // 통나무 의자: 껍질은 어둡고 자른 면은 밝다
  function bench(snow) {
    const list = [part(cyl(.23, .25, 1.7, 11), '#6d4d36', 0, .2, 0, 0, 0, PI / 2), part(cyl(.05, .07, .26, 6), '#6d4d36', .35, .4, .12, .5)];
    for (const s of [-1, 1]) list.push(part(cyl(.215, .215, .02, 11), '#c79f6d', s * .85, .2, 0, 0, 0, PI / 2), part(cyl(.12, .12, .024, 11), '#b1854f', s * .852, .2, 0, 0, 0, PI / 2), part(clump(.16, s + 2), '#80807a', s * .55, .02, .17));
    if (snow) list.push(part(ball(1, 16, 8), '#f1f6fa', 0, .4, 0, 0, 0, 0, .8, .09, .19));
    return solid(list);
  }

  // 모닥불: 돌을 두른 장작과 일렁이는 불꽃 한 장(늘 카메라를 본다)
  function campfire() {
    const g = new THREE.Group(), list = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + .3;
      list.push(part(cyl(.05, .065, .74, 7), i % 2 ? '#4a3427' : '#5e4230', Math.cos(a) * .17, .27, Math.sin(a) * .17, 0, -a, .62), part(cyl(.045, .045, .02, 7), '#c39a68', Math.cos(a) * .385, .035 + .02, Math.sin(a) * .385, 0, -a, .62));
    }
    for (let i = 0; i < 10; i++) list.push(part(clump(.13 + i % 3 * .02, i * 1.7), ['#85867f', '#74766f', '#92908a'][i % 3], Math.cos(i * .628) * .56, .05, Math.sin(i * .628) * .56, 0, i * 2));
    list.push(part(cyl(.42, .5, .05, 12), '#2b2622', 0, .02));
    g.add(solid(list));
    const time = { value: 0 }, flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.15), new THREE.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; vec3 c = vec3(modelMatrix[3]), to = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z));
        gl_Position = projectionMatrix * viewMatrix * vec4(c + vec3(to.z, 0.0, -to.x) * position.x + vec3(0.0, position.y, 0.0) + to * 0.12, 1.0); }`,
      fragmentShader: `uniform float time; varying vec2 vUv;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
        void main() {
          float y = vUv.y, x = (vUv.x - 0.5) * 2.0 + (n(vec2(y * 2.4 - time * 2.2, 3.0)) - 0.5) * y * 0.9;
          float lick = n(vec2(x * 3.4, y * 2.8 - time * 3.1)) * 0.62 + n(vec2(x * 7.5, y * 6.0 - time * 5.2)) * 0.38;
          float f = 1.0 - abs(x) / mix(0.66, 0.1, pow(y, 0.75)) - y * 0.75 + (lick - 0.42) * 1.5;
          vec3 c = mix(vec3(0.95, 0.24, 0.04), vec3(1.0, 0.56, 0.1), smoothstep(0.05, 0.45, f));
          c = mix(c, vec3(1.0, 0.9, 0.56), smoothstep(0.5, 1.0, f));
          gl_FragColor = vec4(c, smoothstep(0.0, 0.2, f) * smoothstep(0.0, 0.08, y) * 0.94);
        }`
    }));
    flame.position.y = .66;
    flame.frustumCulled = false;
    g.add(flame);
    return { group: g, flame: time };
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

  // 종이등: 몸통은 따로 두어 밤에 켠다
  const paperLamp = () => merge([part(cyl(.05, .05, .05, 8), '#3a2620', 0, .2), part(cyl(.05, .05, .04, 8), '#3a2620', 0, -.19), part(cyl(.006, .006, .16, 4), '#3a2620', 0, .3)]);
  const paperShade = () => { const g = new THREE.SphereGeometry(.17, 12, 9), a = g.attributes.position.array, c = []; for (let i = 0; i < a.length; i += 3) { a[i + 1] *= 1.12; const v = .8 + .2 * Math.abs(Math.cos(a[i + 1] * 34)); c.push(v, v, v); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };

  // 붉은 아치 다리: +x 로 len 만큼 건너간다
  function archBridge(len, high) {
    const g = new THREE.Group(), red = '#b8352b', dark = '#8d2620', list = [], N = 18, at = t => [(t - .5) * len, high * Math.sin(t * PI)], tops = [];
    for (let i = 0; i < N; i++) {
      const [x0, y0] = at(i / N), [x1, y1] = at((i + 1) / N), l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      list.push(part(box(l * 1.02, .12, 2), i % 2 ? '#a9764c' : '#9a6a43', x, y, 0, 0, 0, a));
      for (const s of [-1, 1]) {
        list.push(part(box(l * 1.03, .3, .16), dark, x, y - .1, s * 1.02, 0, 0, a), part(box(l * 1.03, .1, .13), red, x, y + .95, s * .98, 0, 0, a), part(box(l * 1.03, .06, .08), red, x, y + .58, s * .98, 0, 0, a));
        if (i % 2 === 0) { list.push(part(box(.13, 1.05, .13), red, x0, y0 + .5, s * .98)); if (i % 6 === 0) { list.push(part(ball(.12, 8, 6), '#d9b15a', x0, y0 + 1.12, s * .98)); tops.push([x0, y0 + 1.05, s * 1.25]); } }
      }
    }
    for (const t of [.2, .8]) for (const s of [-1, 1]) { const [x, y] = at(t); list.push(part(cyl(.13, .15, y + 1.6, 8), dark, x, y / 2 - .8, s * .8)); }
    g.add(solid(list));
    return { group: g, tops };
  }

  // 정자: 기둥 여섯과 끝이 살짝 들린 기와지붕
  function pavilion() {
    const g = new THREE.Group(), red = '#a63a2e', list = [part(cyl(2.35, 2.5, .3, 6), '#a39a8c', 0, .1), part(cyl(2.15, 2.15, .12, 6), '#8f6242', 0, .3)], tops = [], roof = [], pos = [], col = [], c = new THREE.Color();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * PI * 2, b = a + PI / 3, x = Math.cos(a) * 1.85, z = Math.sin(a) * 1.85, X = Math.cos(b) * 1.85, Z = Math.sin(b) * 1.85, m = -(a + b) / 2 + PI / 2;
      list.push(part(cyl(.1, .115, 2.5, 8), red, x, 1.5, z), part(box(1.86, .2, .13), '#3f6b5e', (x + X) / 2, 2.62, (z + Z) / 2, 0, m), part(box(1.86, .07, .07), red, (x + X) / 2, .95, (z + Z) / 2, 0, m));
      tops.push([x * 1.22, 2.35, z * 1.22]);
      // 지붕 한 면: 처마로 갈수록 완만하고 모서리는 들린다
      const at = (u, v) => { const r = 3.05 * u, t = a + (b - a) * v, flat = Math.cos(PI / 6) / Math.cos(t - (a + b) / 2), lift = Math.pow(Math.abs(v * 2 - 1), 3) * u * u * .3; return [Math.cos(t) * r * flat, 2.62 + 1.75 * Math.pow(1 - u, 1.7) + lift, Math.sin(t) * r * flat]; };
      for (let j = 0; j < 5; j++) for (let k = 0; k < 10; k++) {
        const q = [at(j / 5, k / 10), at(j / 5, (k + 1) / 10), at((j + 1) / 5, (k + 1) / 10), at((j + 1) / 5, k / 10)];
        c.set(k % 2 ? '#4b5963' : '#5d6c76').multiplyScalar(j === 4 ? .85 : 1);
        for (const n of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) { pos.push(...q[n]); col.push(c.r, c.g, c.b); }
      }
    }
    list.push(part(ball(.2, 10, 8), '#c9a04a', 0, 4.45, 0), part(cone(.1, .4, 8), '#c9a04a', 0, 4.75, 0));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    roof.push({ geo, color: null, m: new THREE.Matrix4() });
    g.add(solid([...list, ...roof]));
    return { group: g, tops };
  }

  // 수정 한 무더기: 끝이 뾰족한 육각기둥 여럿
  function crystal(seed) {
    const rand = dice(seed), list = [];
    for (let i = 0; i < 8; i++) {
      const t = i ? .35 + rand() * .55 : 1, r = (.17 + rand() * .06) * (i ? .45 + t * .45 : 1), a = i * 2.4 + rand(), lean = i ? .35 + rand() * .55 : .08, g = new THREE.CylinderGeometry(r * .82, r * .62, t, 6, 1, true), tip = new THREE.ConeGeometry(r * .82, r * 1.9, 6, 1, true), m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(a) * lean, a, Math.sin(a) * lean));
      g.translate(0, t / 2, 0); tip.translate(0, t + r * .95, 0);
      m.setPosition(Math.sin(a) * (i ? .2 : 0), -.12, Math.cos(a) * (i ? .2 : 0));
      for (const geo of [g, tip]) list.push({ geo, color: '#ffffff', m });
    }
    return merge(list);
  }
  // 스스로 빛나는 수정의 재질: 속은 짙고 모서리와 끝이 환하다
  function gem() {
    return new THREE.ShaderMaterial({
      uniforms: { time: wind, power: { value: 1 } },
      vertexShader: `uniform float time; varying vec3 vN, vTo, vHue; varying float vUp, vPulse;
        void main() { mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vN = mat3(m) * normal; vTo = cameraPosition - w.xyz; vUp = position.y; vHue = instanceColor; vPulse = 0.9 + 0.1 * sin(time * 0.9 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float power; varying vec3 vN, vTo, vHue; varying float vUp, vPulse;
        void main() {
          vec3 n = normalize(vN), v = normalize(vTo); float face = abs(dot(n, v)), side = dot(n, normalize(vec3(0.35, 0.75, 0.5))) * 0.5 + 0.5;
          vec3 c = vHue * (0.26 + side * 0.5 + smoothstep(-0.1, 1.1, vUp) * 0.36) + mix(vHue, vec3(1.0), 0.55) * (pow(1.0 - face, 2.5) * 0.35 + pow(side, 7.0) * 0.4);
          gl_FragColor = vec4(c * vPulse * power, 1.0);
        }`
    });
  }

  // 늪의 나무: 밑동이 치마처럼 벌어지고 뿌리가 물 위로 드러난다. 가지마다 이끼가 늘어진다
  const MIRE = (a, b) => [[.8, a, 0, 3.75, 0], [.62, b, -.95, 3.45, .2], [.62, a, .95, 3.5, -.2], [.5, b, .25, 3.35, .85], [.52, a, -.25, 3.5, -.85], [.4, b, -1.5, 3.2, -.2], [.4, b, 1.5, 3.25, .25]];
  const mireStem = () => {
    const bark = '#6a5c4a', dark = '#544839', list = [part(cyl(.17, .3, 2.4, 9), bark, 0, 1.9), part(cyl(.3, .52, .8, 9), dark, 0, .55)];
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + (i % 3) * .16, x = Math.cos(a), z = Math.sin(a), r = .85 + (i % 4) * .16; list.push(...limb([x * .2, 1.25 - (i % 3) * .2, z * .2], [x * r * .62, .62, z * r * .62], .1, .075, bark, 6), limb([x * r * .62, .62, z * r * .62], [x * r, -.35, z * r], .075, .05, dark, 6)[0]); }
    for (const [x, y, z] of [[-.95, 3.3, .2], [.95, 3.35, -.2], [.25, 3.2, .85], [-.25, 3.35, -.85]]) list.push(limb([0, 2.3, 0], [x, y, z], .1, .05, bark, 6)[0]);
    return list;
  };
  const mireTree = (a, b) => shade(merge([...mireStem(), ...MIRE(a, b).map(([r, c, x, y, z], i) => part(clump(r, i * 1.9), c, x, y, z, 0, i)), ...Array.from({ length: 12 }, (_, i) => { const t = i * 2.4, r = .5 + (i % 4) * .33; return part(cone(.09, .9 + (i % 3) * .3, 4), '#8b9670', Math.cos(t) * r, 2.85, Math.sin(t) * r * .8, PI); })]), 0, 4.2, .62, 1.15);
  const mireLeaf = (a, b, seed) => {
    const leaves = clothe(MIRE(a, b), [0, 3.1, 0], 2.8, 4.4, .85, 32, seed), rand = dice(seed + 3), quads = [];
    for (let i = 0; i < 46; i++) {
      const t = i * 2.4 + rand(), r = .35 + Math.sqrt(rand()) * 1.45, x = Math.cos(t) * r, z = Math.sin(t) * r * .75, y = 3.35 - r * .15, l = .7 + rand() * 1.05, w = .16 + rand() * .12, f = rand() * 7, dx = Math.cos(f) * w, dz = Math.sin(f) * w, k = .8 + rand() * .35;
      quads.push({ at: [[x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx * .8, y - l, z + dz * .8], [x - dx * .8, y - l, z - dz * .8]], u: [0, 1], light: [k * .75, k * .75, k * 1.15, k * 1.15], color: i % 3 ? '#8f9b76' : '#a3a988', n: new THREE.Vector3(x * .4, .7, z * .4 + .3).normalize().toArray() });
    }
    const moss = cards(quads), out = new THREE.BufferGeometry();
    for (const k of ['position', 'color', 'normal', 'uv']) { const p = leaves.attributes[k], q = moss.attributes[k], all = new Float32Array(p.array.length + q.array.length); all.set(p.array); all.set(q.array, p.array.length); out.setAttribute(k, new THREE.BufferAttribute(all, p.itemSize)); }
    return { core: shade(merge([...mireStem(), ...MIRE(a, b).map(([r, c, x, y, z], i) => part(clump(r * .8, i * 1.9), shade2(c, .66), x, y, z, 0, i))]), 0, 4.2, .66, 1.12), leaves: out };
  };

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
    if (id === 'bucket') return [part(cyl(.3, .42, .13, 18), color, 0, 2.12), part(cyl(.25, .3, .24, 18), color, 0, 2.28), part(cyl(.303, .303, .04, 18), shade2(color, .7), 0, 2.19)];
    if (id === 'fedora') return [part(cyl(.45, .45, .03, 22), color, 0, 2.15), part(cyl(.22, .29, .26, 18), color, 0, 2.28), part(cyl(.295, .3, .07, 18), '#c9a35a', 0, 2.19), part(box(.05, .1, .3), shade2(color, .75), 0, 2.4)];
    if (id === 'santa') return [part(cyl(.3, .3, .1, 18), '#f4f1ea', 0, 2.13), part(cone(.28, .5, 16), color, .04, 2.4, 0, 0, 0, -.22), part(ball(.08, 12, 8), '#f4f1ea', .15, 2.64)];
    if (id === 'cat') return [part(new THREE.TorusGeometry(.275, .018, 6, 22, PI), '#2a2a30', 0, 1.98), ...[-1, 1].flatMap(k => [part(cone(.095, .2, 4), '#2a2a30', k * .17, 2.27, 0, 0, PI / 4, -k * .22), part(cone(.055, .13, 4), color, k * .17, 2.255, .035, 0, PI / 4, -k * .22)])];
    if (id === 'wizard') return [part(cyl(.5, .5, .03, 24), color, 0, 2.14), part(cone(.28, .72, 18), color, 0, 2.49, 0, -.12), part(cyl(.285, .29, .06, 18), '#e0b84a', 0, 2.18), part(new THREE.OctahedronGeometry(.055), '#ffe9a0', 0, 2.36, .235)];
    if (id === 'viking') return [part(new THREE.SphereGeometry(.305, 18, 10, 0, PI * 2, 0, PI / 2), color, 0, 2.03), part(cyl(.31, .31, .07, 18), '#b08a3e', 0, 2.05), part(box(.05, .3, .02), '#b08a3e', 0, 2.17, .27, -.5), ...[-1, 1].flatMap(k => [part(cyl(.05, .07, .18, 10), '#efe6cf', k * .36, 2.17, 0, 0, 0, -k * 1.1), part(cone(.05, .26, 10), '#efe6cf', k * .47, 2.33, 0, 0, 0, -k * .2)])];
    if (id === 'halo') return [part(new THREE.TorusGeometry(.24, .028, 10, 30), color, 0, 2.5, 0, PI / 2), part(new THREE.TorusGeometry(.24, .012, 8, 30), '#fffbe6', 0, 2.515, 0, PI / 2)];
    if (id === 'horns') return [-1, 1].flatMap(k => [part(cyl(.05, .075, .2, 9), shade2(color, .7), k * .17, 2.24, -.02, -.25, 0, -k * .45), part(cyl(.032, .05, .18, 9), color, k * .26, 2.4, -.09, -.6, 0, -k * .3), part(cone(.032, .2, 9), '#f0c04c', k * .3, 2.56, -.2, -.7, 0, -k * .05)]);
    return [];
  }

  // 어깨에서 돌아가는 팔. 오른손에는 낚싯대가 붙어 있다
  const PEER_ROD = 2.5;
  function avatar(look) {
    const n = look.seed, shirt = SHIRTS[n % SHIRTS.length], skin = SKIN[(n >> 3) % SKIN.length], hair = ['#3a2c22', '#1f1c1b', '#6b4a2c', '#8a6a45'][(n >> 5) % 4], vest = ['#6f7a52', '#4c6270', '#8a6a48', '#5b5470'][(n >> 7) % 4];
    const g = new THREE.Group(), torso = new THREE.Group();
    const legs = [-.14, .14].map(x => {
      const hip = new THREE.Group();
      hip.position.set(x, .86, 0);
      hip.add(solid([part(cyl(.125, .1, .5, 10), '#3b4455', 0, -.25), part(cyl(.115, .12, .36, 10), '#4d5a48', 0, -.6), part(ball(.12, 10, 8), '#4d5a48', 0, -.76, .06, 0, 0, 0, .95, .62, 1.5)], {}, true));
      g.add(hip);
      return hip;
    });
    const hat = DATA.hats.find(h => h.id === look.hat) || DATA.hats[0];
    torso.add(solid([
      part(cyl(.25, .27, .66, 16), shirt, 0, 1.2), part(ball(.27, 16, 10), shirt, 0, 1.52, 0, 0, 0, 0, 1.12, .62, .88), part(cyl(.262, .286, .5, 16), vest, 0, 1.24, 0, 0, 0, 0, 1, 1, 1.02), part(cyl(.282, .282, .05, 16), '#4a3627', 0, .93),
      part(box(.13, .12, .05), shade2(vest, .82), -.12, 1.13, .275), part(box(.13, .12, .05), shade2(vest, .82), .12, 1.13, .275), part(box(.03, .46, .02), shade2(vest, .7), 0, 1.24, .292),
      part(cyl(.1, .1, .14, 10), skin, 0, 1.68), part(ball(.265, 20, 16), skin, 0, 1.92), part(ball(.045, 8, 6), skin, .262, 1.9, 0), part(ball(.045, 8, 6), skin, -.262, 1.9, 0), part(ball(.032, 8, 6), shade2(skin, .92), 0, 1.89, .265),
      part(new THREE.SphereGeometry(.285, 18, 12, 0, PI * 2, 0, PI * .55), hair, 0, 1.95, -.02, -.35),
      part(ball(.034, 10, 8), '#22201e', -.09, 1.94, .238, 0, 0, 0, .85, 1.2, .6), part(ball(.034, 10, 8), '#22201e', .09, 1.94, .238, 0, 0, 0, .85, 1.2, .6), part(ball(.01, 6, 5), '#ffffff', -.08, 1.955, .262), part(ball(.01, 6, 5), '#ffffff', .1, 1.955, .262),
      part(ball(.036, 8, 6), '#e79a8a', -.155, 1.875, .2, 0, 0, 0, 1, .6, .5), part(ball(.036, 8, 6), '#e79a8a', .155, 1.875, .2, 0, 0, 0, 1, .6, .5), part(box(.34, .4, .16), '#7a5c3e', 0, 1.28, -.32), part(box(.36, .1, .18), '#68492f', 0, 1.46, -.32),
      ...hatParts(hat.id, hat.color)
    ], {}, true));
    const arm = s => {
      const a = new THREE.Group();
      a.position.set(s * .32, 1.5, 0);
      a.add(solid([...limb([0, 0, 0], [s * .05, -.29, .02], .088, .072, shirt), ...limb([s * .05, -.29, .02], [s * .02, -.53, .1], .058, .046, skin), part(ball(.066, 10, 8), skin, s * .015, -.59, .12)], {}, true));
      torso.add(a);
      return a;
    };
    const armL = arm(-1), armR = arm(1), rod = new THREE.Group();
    // 급이 높을수록 좋은 낚싯대를 든 모습으로
    const lv = look.level || 1, tone = lv >= 18 ? '#b8862b' : lv >= 9 ? '#1f5f8a' : lv >= 3 ? '#2f3b44' : '#a5803f';
    rod.add(solid([part(cyl(.02, .024, .34, 8), '#8a5a36', 0, -.02), part(cyl(.045, .045, .06, 12), '#9aa3a8', -.03, .16, .05, 0, 0, PI / 2), part(cyl(.006, .019, PEER_ROD - .1, 7), tone, 0, PEER_ROD / 2 + .1)], {}, true));
    rod.position.set(.015, -.59, .12);
    armR.add(rod);
    g.add(torso);
    return { group: g, legs, torso, armL, armR, rod };
  }
  const shade2 = (color, k) => '#' + new THREE.Color(color).multiplyScalar(k).getHexString();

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

  function shared(name, w, h, draw) {
    if (!kept.has(name)) { const t = texture(w, h, draw); t.keep = true; kept.set(name, t); }
    return kept.get(name);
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
      const lv = `Lv.${level === '∞' ? level : Num.short(level)}`, lw = g.measureText(lv).width;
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

  // 감정 그림(SVG)을 머리 위에 띄운다. 그림이 늦게 열리면 열리는 대로 나타난다
  function emoji(id) {
    const c = document.createElement('canvas'), img = new Image();
    c.width = c.height = 160;
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, 160, 160); t.needsUpdate = true; };
    img.src = FishArt.emoteUrl(id);
    return sprite(t, 1.05, 1.05);
  }

  // ---- 물고기 ----
  // 몸의 윤곽을 머리끝에서 꼬리자루까지 일곱 자리에서 정하고 그 사이를 부드럽게 잇는다. 몸길이는 1.
  // dorsal·anal: [시작, 끝, 높이들, 뒤로 눕는 정도], tail: [길이, 갈라짐, 높이], eye: [자리, 높이, 크기]
  const AT = [0, .07, .2, .4, .62, .85, 1];
  const FISH = {
    slim: { top: [.004, .04, .072, .094, .08, .042, .03], bot: [.004, .036, .07, .094, .076, .04, .028], wid: [.004, .03, .048, .054, .042, .02, .009], dorsal: [[.42, .56, [.03, .1, .078, .05, .02], .55]], anal: [[.68, .84, [.02, .075, .05, .035, .015], .5]], tail: [.16, .62, 1.05], eye: [.105, .22, .019] },
    oval: { top: [.004, .062, .13, .168, .14, .068, .05], bot: [.004, .05, .105, .148, .118, .06, .046], wid: [.004, .046, .076, .088, .066, .028, .013], dorsal: [[.33, .74, [.03, .115, .1, .085, .078, .04], .35]], anal: [[.72, .85, [.03, .085, .065, .03], .5]], tail: [.18, .42, 1], eye: [.12, .3, .021] },
    trout: { top: [.004, .046, .088, .118, .1, .058, .046], bot: [.004, .044, .085, .114, .094, .054, .043], wid: [.004, .036, .058, .066, .05, .024, .013], dorsal: [[.4, .55, [.03, .098, .085, .06, .03], .4], [.8, .85, [.01, .04, .02], 1.2]], anal: [[.7, .82, [.02, .08, .055, .02], .5]], tail: [.15, .22, 1.05], eye: [.105, .26, .02] },
    deep: { top: [.004, .075, .18, .215, .165, .066, .048], bot: [.004, .062, .14, .185, .14, .06, .044], wid: [.004, .044, .072, .08, .056, .024, .012], dorsal: [[.24, .56, [.03, .1, .125, .115, .1, .085], .2], [.56, .82, [.075, .115, .1, .05], .5]], anal: [[.62, .82, [.04, .11, .085, .04], .45]], tail: [.16, .26, 1], eye: [.125, .34, .027] },
    long: { top: [.004, .024, .036, .038, .035, .026, .014], bot: [.004, .022, .034, .036, .033, .024, .013], wid: [.004, .022, .031, .032, .028, .016, .006], dorsal: [[.32, 1, [.004, .024, .03, .032, .03, .024], .25]], anal: [[.46, 1, [.004, .022, .026, .026, .022], .25]], tail: [.07, -.5, .34], eye: [.055, .34, .009], wave: 13, swim: 1.5 },
    flat: { top: [.004, .07, .17, .215, .19, .088, .05], bot: [.004, .062, .16, .21, .185, .086, .048], wid: [.004, .026, .036, .038, .03, .016, .009], dorsal: [[.05, .94, [.01, .05, .07, .078, .07, .05, .02], .15]], anal: [[.2, .94, [.02, .06, .076, .072, .05, .02], .15]], tail: [.15, -.2, .85], eye: [.1, .34, .02] },
    tuna: { top: [.004, .05, .108, .142, .108, .034, .016], bot: [.004, .046, .102, .136, .1, .032, .015], wid: [.004, .042, .076, .09, .064, .024, .013], dorsal: [[.28, .47, [.08, .1, .07, .045, .015], .35], [.54, .63, [.03, .13, .05, .015], .95]], anal: [[.6, .69, [.03, .125, .05, .015], .95]], tail: [.16, .74, 1.5], eye: [.1, .16, .018], finlets: true },
    sword: { top: [.014, .036, .09, .108, .084, .034, .018], bot: [.012, .032, .08, .096, .072, .03, .016], wid: [.012, .032, .056, .064, .046, .021, .012], dorsal: [[.13, .62, [.09, .2, .17, .12, .09, .07, .05, .03], .5], [.8, .85, [.01, .03, .01], .9]], anal: [[.58, .68, [.02, .095, .04, .01], .85]], tail: [.17, .76, 1.55], eye: [.11, .1, .019], bill: .26 },
    catfish: { top: [.02, .052, .074, .078, .064, .044, .034], bot: [.018, .05, .076, .08, .058, .036, .03], wid: [.036, .078, .088, .07, .044, .02, .01], dorsal: [[.26, .33, [.02, .08, .05, .01], .35]], anal: [[.44, .98, [.02, .055, .06, .055, .045, .02], .3]], tail: [.1, .04, .95], eye: [.085, .62, .009], barbels: [[.03, .2, .16, .05], [.02, .14, .06, -.1]], swim: 1.25 },
    sturgeon: { top: [.004, .024, .06, .076, .06, .03, .02], bot: [.004, .014, .046, .06, .048, .026, .018], wid: [.006, .03, .056, .066, .048, .02, .011], dorsal: [[.74, .86, [.02, .085, .05, .015], .7]], anal: [[.79, .87, [.02, .065, .03, .01], .7]], tail: [.18, .72, 1.05, .55], eye: [.13, .34, .009], barbels: [[.075, .06, .02, -.055], [.09, .055, .012, -.05]], plates: true },
    ribbon: { top: [.006, .03, .05, .052, .044, .024, .003], bot: [.006, .028, .046, .048, .04, .02, .003], wid: [.005, .013, .018, .018, .014, .007, .002], dorsal: [[.07, .99, [.012, .034, .036, .034, .03, .024, .01], .1]], anal: [], tail: [0, 0, 0], eye: [.06, .2, .015], wave: 9, swim: 1.1 }
  };
  const MARKS = ['none', 'scales', 'stripes', 'spots', 'blotch', 'band', 'patch', 'plates'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 정해 둔 값들 사이를 부드럽게
  function along(list, at, t) {
    const last = list.length - 1;
    let i = 0;
    while (i < last - 1 && at(i + 1) < t) i++;
    const k = clamp((t - at(i)) / (at(i + 1) - at(i)), 0, 1), a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(last, i + 2)];
    return Math.max(0, b + .5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))));
  }
  // 주둥이는 뾰족하지 않고 뭉툭하게 부풀어야 살아 있는 고기로 보인다
  const body = (list, t) => (t < AT[1] ? list[0] + (list[1] - list[0]) * Math.pow(t / AT[1], .52) : along(list, i => AT[i], t));
  const even = (list, u) => along(list, i => i / (list.length - 1), u);

  // 꼭짓점마다 skin = (0 몸·1 지느러미·2 눈·3 속살, 몸에서 어디인지, 위아래 어디인지)
  function fishShape(shape) {
    const F = FISH[shape], pos = [], skin = [], index = [], RING = 18, SEG = 30, ROOT = -.36, xAt = t => .5 - t * (.5 - ROOT);
    const put = (x, y, z, k, u, v) => { pos.push(x, y, z); skin.push(k, u, v); return pos.length / 3 - 1; };
    for (let i = 0; i <= SEG; i++) {
      const t = Math.pow(i / SEG, 1.5), top = body(F.top, t), bot = body(F.bot, t), wid = body(F.wid, t);
      for (let j = 0; j < RING; j++) {
        const a = j / RING * PI * 2, s = Math.sin(a), c = Math.cos(a);
        put(xAt(t), (s > 0 ? top : bot) * s, wid * Math.sign(c) * Math.pow(Math.abs(c), .85), 0, t, s);
        if (i < SEG) { const p = i * RING, q = (j + 1) % RING; index.push(p + j, p + q, p + RING + j, p + q, p + RING + q, p + RING + j); }
      }
    }
    // 얇은 막: 밑선의 점들과 바깥으로 뻗는 방향을 받아 격자로 만든다
    function membrane(n, base, tip, rays = 1) {
      const from = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const u = i / n, b = base(u), e = tip(u, b);
        for (let j = 0; j < 4; j++) { const v = j / 3; put(b[0] + (e[0] - b[0]) * v, b[1] + (e[1] - b[1]) * v, b[2] + (e[2] - b[2]) * v, 1, u * rays, v); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const p = from + i * 4 + j; index.push(p, p + 4, p + 1, p + 1, p + 4, p + 5); }
    }
    for (const [list, side] of [[F.dorsal, 1], [F.anal, -1]]) for (const [t0, t1, heights, lean] of list) {
      const spiny = shape === 'deep' && side > 0 && t0 < .3;
      membrane(Math.max(6, Math.round((t1 - t0) * 34)), u => { const t = t0 + (t1 - t0) * u; return [xAt(t), side * (body(side > 0 ? F.top : F.bot, t) - .008), 0]; }, (u, b) => {
        const h = even(heights, u) * (spiny && Math.round(u * 11) % 2 ? .8 : 1);
        return [b[0] - lean * h, b[1] + side * (h + .006), 0];
      }, (t1 - t0) * 3);
    }
    if (F.tail[0]) {
      const [len, fork, tall, lift = 0] = F.tail, root = body(F.top, 1);
      membrane(16, u => [ROOT + .03, (1 - u * 2) * root * .9, 0], u => {
        const v = 1 - u * 2, e = Math.abs(v);
        const reach = fork >= 0 ? 1 - fork * (1 - Math.pow(e, 1.15)) : 1 + fork * e * e;
        return [ROOT + .03 - (len + .03) * reach * (v < 0 ? 1 - lift : 1), v * tall * .16 * (.55 + .45 * e) * (v < 0 ? 1 - lift * .6 : 1 + lift * .3), 0];
      }, 1.6);
    }
    // 가슴·배지느러미는 양쪽에 비스듬히
    const big = shape === 'tuna' || shape === 'sword' ? 1.45 : shape === 'long' ? .4 : shape === 'ribbon' ? .45 : shape === 'flat' ? .75 : 1;
    for (const s of [-1, 1]) {
      const t0 = .235, y0 = -body(F.bot, t0) * .3, z0 = body(F.wid, t0) * .92;
      membrane(6, u => [xAt(t0 + u * .03), y0 - u * .028 * big, s * z0], (u, b) => [b[0] - (.13 - u * .055) * big, b[1] - (.012 + u * .062) * big, s * (z0 + .05 * big * (1 - u * .4))], .8);
      if (shape === 'long' || shape === 'ribbon' || shape === 'sword') continue;
      const t1 = shape === 'sturgeon' ? .62 : shape === 'deep' || shape === 'flat' ? .3 : .47, y1 = -body(F.bot, t1) * .9, z1 = body(F.wid, t1) * .35;
      membrane(5, u => [xAt(t1 + u * .045), y1, s * z1], (u, b) => [b[0] - .075 + u * .02, b[1] - .062 + u * .035, s * (z1 + .01)], .7);
    }
    if (F.finlets) for (let i = 0; i < 6; i++) for (const side of [1, -1]) {
      const t = .7 + i * .045, y = side * body(side > 0 ? F.top : F.bot, t);
      membrane(2, u => [xAt(t + u * .022), y * .94, 0], (u, b) => [b[0] - .022, y + side * .016 * (1 - u * .7), 0], .2);
    }
    if (F.bill) {
      const from = pos.length / 3;
      for (let i = 0; i <= 6; i++) for (let j = 0; j < 8; j++) { const k = i / 6, a = j / 8 * PI * 2; put(.49 + k * F.bill, Math.sin(a) * .013 * (1 - k * .93) + k * .008, Math.cos(a) * .011 * (1 - k * .93), 0, 0, .8); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { const p = from + i * 8, q = (j + 1) % 8; index.push(p + j, p + 8 + j, p + q, p + q, p + 8 + j, p + 8 + q); }
    }
    for (const [t, len, out, drop] of F.barbels || []) for (const s of [-1, 1]) {
      const from = pos.length / 3, z0 = body(F.wid, t) * .7;
      for (let i = 0; i <= 7; i++) for (let j = 0; j < 4; j++) {
        const k = i / 7, a = j / 4 * PI * 2, r = .0045 * (1 - k * .8);
        put(xAt(t) - len * k * k * .7 + .02 * Math.sin(k * PI) + Math.cos(a) * r, drop * Math.sin(k * 2.4) - .01, s * (z0 + out * Math.sin(k * 1.9)) + Math.sin(a) * r, 0, .1, .8);
      }
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const p = from + i * 4, q = (j + 1) % 4; index.push(p + j, p + 4 + j, p + q, p + q, p + 4 + j, p + 4 + q); }
    }
    // 철갑상어 등과 옆구리의 뼈판
    if (F.plates) for (const [v, n] of [[1, 13], [.18, 20], [-.62, 11]]) for (const s of v === 1 ? [1] : [-1, 1]) for (let i = 0; i < n; i++) {
      const t = .2 + i / n * (v === 1 ? .52 : .74), a = Math.asin(v), h = v > 0 ? body(F.top, t) : body(F.bot, t), w = body(F.wid, t) * Math.cos(a);
      const y = h * v, z = s * w, up = v === 1 ? .024 : .008, size = v === 1 ? .022 : .014, x = xAt(t);
      const ny = v === 1 ? 1 : v * .4, nz = v === 1 ? 0 : s;
      const c = put(x - size * .5, y + ny * up, z + nz * up, 3, 0, 1), ring = [[size, 0], [0, size * .7], [-size, 0], [0, -size * .7]].map(([dx, dy]) => (v === 1 ? put(x + dx, y - .004, z + dy, 3, 0, 0) : put(x + dx, y + dy, z * .97, 3, 0, 0)));
      ring.forEach((p, k) => index.push(c, p, ring[(k + 1) % 4]));
    }
    // 눈: 가자미류는 두 눈이 한쪽에 몰려 있다
    const [et, ev, er] = F.eye;
    for (const [s, t, v] of shape === 'flat' ? [[1, et, ev], [1, et + .035, -.12]] : [[1, et, ev], [-1, et, ev]]) {
      const from = pos.length / 3, y = v * body(F.top, t), z = s * (body(F.wid, t) * Math.pow(Math.max(0, 1 - v * v), .425) - er * .3), ex = xAt(t);
      for (let i = 0; i <= 6; i++) for (let j = 0; j < 12; j++) { const a = i / 6 * PI * .5, b = j / 12 * PI * 2; put(ex + Math.sin(a) * Math.cos(b) * er, y + Math.sin(a) * Math.sin(b) * er, z + s * Math.cos(a) * er * .72, 2, Math.cos(a), 0); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) { const p = from + i * 12, q = (j + 1) % 12; index.push(p + j, p + 12 + j, p + q, p + q, p + 12 + j, p + 12 + q); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    // 감긴 방향이 조각마다 달라서, 몸은 가운데에서 바깥을 보게 맞춘다
    const n = geo.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) {
      const kind = skin[i], out = kind === 1 ? 0 : kind === 2 ? n[i + 2] * pos[i + 2] : n[i + 1] * pos[i + 1] * .3 + n[i + 2] * pos[i + 2];
      if (out < 0) { n[i] *= -1; n[i + 1] *= -1; n[i + 2] *= -1; }
    }
    return geo;
  }

  // ---- 물고기가 아닌 몸 ----
  // 오징어·문어·바다뱀·거북·고래·해파리·가오리. 물고기와 같은 규칙(+x 가 머리, 길이 1, 꼭짓점마다 skin)이라 무늬와 돌연변이가 그대로 입혀진다.
  // skin 첫째 값: 0 몸, 1 지느러미, 2 눈, 3 뿔·이빨, 4 등딱지, 5 가죽 같은 다리. 다리(빨판 있는 것)는 둘째 값이 1 을 넘는다
  const BEASTS = {
    squid: { kind: 1, wave: 5, swim: .75, tall: .17, slick: 1 }, octopus: { kind: 1, wave: 6.5, swim: .7, tall: .3, slick: 1 }, serpent: { kind: 2, wave: 9, swim: .8, tall: .075, slick: .35 },
    turtle: { kind: 3, wave: 3, swim: .12, tall: .2, slick: 1, roll: .32 }, whale: { kind: 4, wave: 3.6, swim: .8, tall: .21, slick: 1, roll: .16 }, jelly: { kind: 5, wave: 7, swim: .8, tall: .36, slick: 1 }, ray: { kind: 6, wave: 4, swim: .35, tall: .14, slick: 1, roll: .8 }
  };
  const mixed = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // 점들을 부드럽게 지나는 길
  function pathOf(list) {
    return u => {
      const n = list.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i, at = j => list[clamp(j, 0, n)];
      return list[0].map((_, c) => { const a = i ? at(i - 1)[c] : 2 * at(0)[c] - at(1)[c], b = at(i)[c], d = at(i + 1)[c], e = i + 2 > n ? 2 * at(n)[c] - at(n - 1)[c] : at(i + 2)[c]; return b + .5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); });
    };
  }
  function molder() {
    const pos = [], skin = [], index = [], T = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3();
    const put = (x, y, z, k, u, v) => { pos.push(x, y, z); skin.push(k, u, v); return pos.length / 3 - 1; };
    const o = {
      put, index,
      // 길을 따라 고리를 세운다. size(u) = [등 쪽, 배 쪽, 옆 굵기]
      tube(n, ring, path, size, { kind = 0, t = u => u, up = [0, 1, 0], v = s => s } = {}) {
        const from = pos.length / 3;
        for (let i = 0; i <= n; i++) {
          const u = i / n, p = path(u), a = path(Math.max(0, u - .01)), b = path(Math.min(1, u + .01)), [top, bot, wide] = size(u);
          T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.set(...(typeof up === 'function' ? up(u) : up)); U.addScaledVector(T, -U.dot(T)).normalize(); S.crossVectors(T, U);
          for (let j = 0; j < ring; j++) {
            const q = j / ring * PI * 2, s = Math.sin(q), c = Math.cos(q), h = (s > 0 ? top : bot) * s, w = wide * c;
            put(p[0] + U.x * h + S.x * w, p[1] + U.y * h + S.y * w, p[2] + U.z * h + S.z * w, kind, t(u), v(s, u, c));
            if (i < n) { const m = from + i * ring, k = (j + 1) % ring; index.push(m + j, m + ring + j, m + k, m + k, m + ring + j, m + ring + k); }
          }
        }
      },
      // 얇은 막
      sheet(n, m, at, rays = 1, kind = 1) {
        const from = pos.length / 3;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) put(...at(i / n, j / m), kind, i / n * rays * .42, j / m);
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = from + i * (m + 1) + j; index.push(p, p + m + 1, p + 1, p + 1, p + m + 1, p + m + 2); }
      },
      // 도톰한 지느러미발: 뿌리에서 끝까지의 길, 앞뒤 폭, 두께
      paddle(path, chord, thick, up, kind = 5) { o.tube(14, 12, path, u => { const c = chord(u) / 2, h = thick * (1 - u * .8); return [h, h, c]; }, { kind, up, t: u => .3 + u * .5, v: s => s * .5 }); },
      horn(path, r, kind = 3) { o.tube(9, 7, path, u => { const k = r * Math.pow(1 - u, .8) + .0004; return [k, k, k]; }, { kind, v: (s, u) => .35 + u * .65 }); },
      eye(x, y, z, dir, r, flat = .75) {
        const from = pos.length / 3, d = new THREE.Vector3(...dir).normalize(), a = new THREE.Vector3(0, 1, 0).cross(d).normalize(), b = new THREE.Vector3().crossVectors(d, a);
        for (let i = 0; i <= 7; i++) for (let j = 0; j < 14; j++) { const e = i / 7 * PI * .5, q = j / 14 * PI * 2, s = Math.sin(e) * r, c = Math.cos(e) * r * flat; put(x + (a.x * Math.cos(q) + b.x * Math.sin(q)) * s + d.x * c, y + (a.y * Math.cos(q) + b.y * Math.sin(q)) * s + d.y * c, z + (a.z * Math.cos(q) + b.z * Math.sin(q)) * s + d.z * c, 2, Math.cos(e), 0); }
        for (let i = 0; i < 7; i++) for (let j = 0; j < 14; j++) { const p = from + i * 14, q = (j + 1) % 14; index.push(p + j, p + 14 + j, p + q, p + q, p + 14 + j, p + 14 + q); }
      },
      done() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3));
        g.setIndex(index); g.computeVertexNormals();
        return g;
      }
    };
    return o;
  }

  const SHAPES = {
    // 삼각 지느러미가 달린 몸통이 앞, 머리와 다리가 뒤. 긴 촉수 둘은 끝이 넓다
    squid(f) {
      const R = list => u => even(list, u);
      const mantle = R([.002, .034, .058, .074, .082, .084, .078, .07]);
      f.tube(26, 20, u => [.5 - u * .56, 0, 0], u => { const r = mantle(u); return [r, r, r * .92]; }, { t: u => .2 + u * .5, v: s => s * .7 + .25 });
      f.tube(6, 20, u => [-.06 - u * .012, 0, 0], u => { const r = .07 - u * .02; return [r, r, r * .92]; }, { v: () => -.6 });
      const head = R([.046, .05, .054, .05, .04]);
      f.tube(8, 18, u => [-.045 - u * .1, 0, 0], u => { const r = head(u); return [r * .9, r * .9, r]; }, { t: u => .7 + u * .2, v: s => s * .6 + .1 });
      for (const s of [-1, 1]) {
        f.sheet(12, 6, (u, v) => { const x = .485 - u * .3, r = mantle((.5 - x) / .56) * .8, w = .15 * Math.pow(Math.sin(Math.pow(u, .72) * PI), .8); return [x - v * .035 * (1 - u), s * (r + w * v), .012 * Math.sin(u * 5 + v * 3) * v]; }, 1.4);
        f.eye(-.085, .008, s * .044, [0, .05, s], .023, .8);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) / 8 * PI * 2, y = Math.sin(a), z = Math.cos(a), L = .25 + (i % 3) * .025, w = i * 1.9;
        f.tube(16, 8, u => { const r = .026 + .055 * Math.sin(u * 2.2) + .008 * Math.sin(u * 9 + w); return [-.13 - L * u, y * r + .012 * Math.sin(u * 7 + w) * u, z * r + .012 * Math.cos(u * 6 + w) * u]; }, u => { const r = .0165 * Math.pow(1 - u, .7) + .0008; return [r, r, r]; }, { up: [0, y, z], t: u => 1.02 + u * .9 });
      }
      for (const s of [-1, 1]) f.tube(26, 8, u => [-.13 - .37 * u, -.01 + .03 * Math.sin(u * 6 + s), s * (.016 + .05 * Math.sin(u * 2.6)) + .012 * Math.sin(u * 8)], u => { const r = .0066 + .0135 * smooth(.78, .88, u) * smooth(1.02, .94, u); return [r * .7, r * .7, r]; }, { up: [0, 0, s], t: u => (u > .76 ? 1.1 + u : .8), v: (q, u) => (u > .76 ? q : .1) });
    },
    // 불룩한 자루 머리, 불거진 눈두덩, 막으로 이어진 여덟 다리
    octopus(f) {
      const bag = [.15, .15, .15, .152, .15, .138, .112, .084, .078];
      f.tube(28, 24, u => [.5 - u * .43, .035 * Math.sin((1 - u) * 1.9), 0], u => { const r = u < .45 ? .15 * Math.sqrt(Math.max(0, 1 - Math.pow((.45 - u) / .45, 2.2))) + .001 : even(bag, u); return [r * 1.02, r * .96, r * .94]; }, { t: u => .2 + u * .5, v: s => s * .75 + .3 });
      for (const s of [-1, 1]) {
        f.tube(9, 12, u => [.155 - u * .085, .062, s * .066], u => { const r = .034 * Math.sqrt(Math.max(0, Math.sin(u * PI))) + .001; return [r, r, r]; }, { t: () => .6, v: q => q * .5 + .5 });
        f.eye(.112, .07, s * .088, [.1, .25, s], .021, .8);
      }
      // 다리 사이의 막
      const N = 40, web = (a, u) => { const lobe = .5 + .5 * Math.cos(a * 8), r = mixed(.07, .165, Math.pow(u, .9)) * (1 - u * .22 * (1 - lobe)); return [.09 - u * (.1 + .07 * lobe), Math.sin(a) * r * .94, Math.cos(a) * r]; };
      f.sheet(N, 7, (p, v) => web(p * PI * 2 + PI / 8, v), 5, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) / 8 * PI * 2, y = Math.sin(a), z = Math.cos(a), L = .44 + .05 * Math.sin(i * 2.3), w = i * 2.1, curl = .05 + .03 * Math.sin(i * 1.7);
        f.tube(30, 10, u => { const r = .05 + .16 * Math.sin(Math.min(1, u * 1.25) * 1.75) - .06 * u * u + curl * Math.sin(u * 7 + w) * u; return [.075 - L * 1.25 * u + .05 * Math.sin(u * 5 + w) * u, y * r + z * .04 * Math.sin(u * 5.2 + w) * u, z * r - y * .04 * Math.sin(u * 5.2 + w) * u]; },
          u => { const r = .037 * Math.pow(1 - u, .85) + .0016; return [r, r, r]; }, { up: [0, y, z], t: u => 1.02 + u * .95 });
      }
    },
    // 치켜든 목, 용을 닮은 머리. 신화가 아닌 뱀은 뿔과 갈기 없이
    serpent(f, kin) {
      const wild = kin === 'snake' || kin === 'mosasaur', beefy = kin === 'mosasaur' ? 1.65 : 1;
      const way = pathOf(kin === 'mosasaur' ? [[.4, .02, 0], [.28, .02, 0], [.12, .02, 0], [-.06, .005, 0], [-.22, -.012, 0], [-.36, 0, 0], [-.46, .02, 0], [-.52, .05, 0]]
        : [[.375, .012, 0], [.33, .022, 0], [.27, .004, 0], [.19, -.062, 0], [.08, -.108, 0], [-.04, -.082, 0], [-.15, -.034, 0], [-.26, -.05, 0], [-.36, -.092, 0], [-.44, -.078, 0], [-.5, -.03, 0]]);
      const girth = [.024, .0245, .0275, .033, .037, .037, .034, .029, .021, .012, .0015], r_ = u => even(girth, u) * beefy;
      f.tube(84, 18, way, u => { const r = r_(u); return [r, r * .94, r * .86]; }, { t: u => .24 + u * .74 });
      // 머리: 넓은 뒤통수에서 주둥이로 좁아지고, 아래턱이 조금 벌어져 있다
      const skull = (X, Y, Z, turn, size) => {
      const S = beefy * (wild ? .92 : 1.06) * size, co = Math.cos(turn), si = Math.sin(turn), at = (u, y, z) => { const a = (u * .155 - .02) * size, h = y * S - u * .02 * size; return [X + a * co - h * si, Y + a * si + h * co, Z + z * S]; };
      f.tube(20, 18, u => at(u, 0, 0), u => { const w = even([.021, .029, .034, .032, .026, .0205, .0195, .0185, .012, .002], u) * S, h = even([.021, .029, .033, .03, .0235, .018, .0165, .0155, .011, .002], u) * S; return [h, h * .42, w]; }, { t: u => .24 - u * .2 });
      f.tube(16, 14, u => at(u * .94, -.008 - u * (wild ? .012 : .03), 0), u => { const w = even([.019, .025, .028, .025, .02, .0165, .016, .0145, .009, .002], u) * S; return [w * .3, w * .62, w * .95]; }, { t: u => .24 - u * .2, v: s => s * .5 - .5 });
      for (const s of [-1, 1]) {
        f.eye(...at(.36, .0165, s * .0265), [.25, .35, s], .0076 * S, .8);
        for (let i = 0; i < 6; i++) { const u = .5 + i * .085, w = even([.021, .029, .034, .032, .026, .0205, .0195, .0185, .012, .002], u) * .82, l = (i === 3 ? .017 : .0105) * (wild ? .7 : 1), a = at(u, -.007, s * w); f.horn(k => [a[0] + k * .003, a[1] - k * l * S, a[2]], .0028 * S); } // 이빨
        if (wild) continue;
        // 눈썹 뼈, 뒤로 휘는 뿔 두 쌍, 볼의 가시, 콧수염
        f.horn(k => { const p = at(.52 - k * .34, .022 + k * .008, s * (.021 + k * .012)); return p; }, .0085);
        f.horn(k => at(.16 - k * .92 + k * k * .12, .026 + .052 * k - .02 * k * k, s * (.019 + .03 * k - .012 * k * k)), .0115);
        f.horn(k => at(.1 - k * .5, .012 + .012 * k, s * (.03 + .036 * k)), .007);
        for (let i = 0; i < 4; i++) f.horn(k => at(.2 - i * .035 - k * (.24 - i * .03), -.004 - i * .007 - k * .012 * i, s * (.031 + k * .022)), .0046);
        f.tube(18, 5, u => { const p = at(.95 - u * 1.35, -.002 + .028 * Math.sin(u * 3.4) - u * .055, s * (.013 + .062 * Math.sin(u * 2))); return p; }, u => { const r = .0032 * (1 - u) + .0004; return [r, r, r]; }, { kind: 1, v: () => .9 });
        // 목 옆의 부채 갈기
        f.sheet(9, 4, (u, v) => { const a = mixed(-.9, 1.05, u), l = v * (.075 + .018 * Math.cos(u * 9 * PI)) , b = at(-.02, 0, s * .022); return [b[0] - Math.cos(a) * l * .92, b[1] + Math.sin(a) * l, b[2] + s * l * .5]; }, 2.4);
      }
      };
      skull(.365, kin === 'mosasaur' ? .02 : .014, 0, 0, 1);
      if (kin === 'heads') for (const [neck, turn] of [[[[.02, -.1, 0], [.12, -.03, .025], [.19, .085, .036], [.262, .135, .036]], .3], [[[.02, -.1, 0], [.12, -.158, -.025], [.2, -.152, -.036], [.262, -.118, -.036]], -.22]]) { // 목이 갈라진 머리 둘
        f.tube(26, 16, pathOf(neck), u => { const r = mixed(.031, .02, u); return [r, r * .94, r * .86]; }, { t: u => .5 - u * .24 });
        skull(...neck[3], turn, .78);
      }
      // 등지느러미: 가시마다 솟고 사이는 처진 막
      if (kin !== 'snake') f.sheet(wild ? 40 : 110, 3, (u, v) => { const k = .015 + u * .9, p = way(k), q = way(k + .01), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, r = r_(k) * .93, spine = wild ? 1 : .52 + .48 * Math.abs(Math.cos(u * 22 * PI)), h = (wild ? .02 : .05) * spine * smooth(-.02, .08, u) * (1 - u * .72) * v; return [p[0] + nx * (r + h) - h * .75, p[1] + ny * (r + h), 0]; }, 7);
      const end = way(1), fan = kin === 'mosasaur' ? .1 : .085;
      if (kin !== 'snake') for (const s of [-1, 1]) f.sheet(8, 4, (u, v) => [end[0] + .075 - v * .1 - Math.sin(u * PI) * .012 - u * v * .04, end[1] + .028 * (kin === 'mosasaur' ? -.6 : -1) * (1 - v) + s * u * fan * (.25 + v * .75) * (kin === 'mosasaur' && s < 0 ? 1.35 : 1), 0], 1.5);
      if (kin !== 'snake') for (const s of [-1, 1]) for (const [u, size] of kin === 'mosasaur' ? [[.22, 1.25], [.6, .8]] : [[.27, 1]]) {
        const p = way(u), z = s * r_(u) * .75;
        f.sheet(9, 5, (a, v) => { const l = v * size * (.13 - .05 * a + .012 * Math.cos(a * 8 * PI)), q = .35 + a * 1.05; return [p[0] - Math.sin(q) * l, p[1] - .008 - Math.cos(q) * l * .72, z + s * l * .62]; }, 1.8);
      }
    },
    // 둥근 등딱지와 노 같은 앞발
    turtle(f) {
      const dome = list => u => even(list, u), top = dome([.008, .058, .1, .127, .137, .128, .1, .06, .012]), wide = dome([.03, .13, .186, .21, .212, .194, .156, .098, .022]);
      f.tube(30, 32, u => [.29 - u * .62, -.005, 0], u => [top(u), .046 * Math.sqrt(Math.max(0, Math.sin(clamp(u * 1.02, 0, 1) * PI))) + .006, wide(u)], { kind: 4 });
      f.tube(22, 32, u => [.297 - u * .634, -.006, 0], u => [.016, .012, wide(u) * 1.055 + .004], { kind: 4, v: () => .02 }); // 등딱지 테두리
      f.tube(16, 16, u => [.235 + u * .245, .005 + u * .034, 0], u => { const h = even([.044, .046, .046, .052, .056, .052, .038, .022, .003], u); return [h, h * .84, h * .82]; }, { kind: 5, t: u => .3 - u * .28, v: s => s * .8 });
      f.tube(6, 10, u => [.452 + u * .046, .03 - u * .016, 0], u => { const h = .02 * (1 - u) + .002; return [h, h, h * .7]; }, { kind: 3, v: () => .15 }); // 부리
      for (const s of [-1, 1]) {
        f.eye(.415, .052, s * .036, [.3, .3, s], .0125, .7);
        f.paddle(pathOf([[.18, -.012, s * .15], [.17, -.03, s * .25], [.08, -.052, s * .36], [-.05, -.06, s * .43]]), u => mixed(.1, .035, Math.pow(u, .8)) + .05 * Math.sin(Math.min(1, u * 1.3) * PI), .017, [0, 1, 0]);
        f.paddle(pathOf([[-.24, -.012, s * .1], [-.31, -.022, s * .17], [-.4, -.03, s * .2]]), u => .07 + .045 * Math.sin(u * PI) - u * .04, .012, [0, 1, 0]);
      }
      f.horn(k => [-.31 - k * .07, -.012, 0], .014, 5);
    },
    // 매끈한 몸, 가로로 펼친 꼬리. 일각고래의 엄니, 향유고래의 뭉툭한 머리, 범고래의 높은 등지느러미
    whale(f, kin) {
      const sperm = kin === 'sperm', top = sperm ? [.05, .088, .1, .1, .098, .092, .076, .054, .034, .021, .015] : [.004, .042, .068, .086, .098, .1, .088, .066, .042, .024, .015], bot = sperm ? [.012, .034, .05, .07, .092, .1, .09, .066, .04, .022, .014] : [.004, .05, .084, .104, .112, .108, .09, .062, .037, .021, .013], wide = sperm ? [.036, .058, .066, .07, .08, .088, .078, .054, .032, .017, .011] : [.004, .046, .07, .087, .096, .094, .078, .054, .031, .016, .01];
      const pick = (l, u) => (u < .1 && !sperm ? l[1] * Math.pow(u / .1, .5) : even(l, u)), X = u => .5 - u * .88;
      if (sperm) f.tube(5, 24, u => [.5 + .012 * Math.sin((1 - u) * 1.57), 0, 0], u => { const k = Math.sqrt(1 - Math.pow(1 - u, 2)) + .01; return [top[0] * k, bot[0] * k, wide[0] * k]; }, { t: () => .02 });
      f.tube(44, 26, u => [X(u), 0, 0], u => [pick(top, u), pick(bot, u), pick(wide, u)], { t: u => u });
      const fluke = s => pathOf([[-.35, 0, s * .004], [-.385, .004, s * .06], [-.44, -.006, s * .125], [-.5, -.03, s * .185]]);
      for (const s of [-1, 1]) {
        f.paddle(fluke(s), u => mixed(.095, .012, Math.pow(u, .75)), .011, [0, 1, 0], 0);
        const long = kin === 'orca' ? .8 : 1;
        f.paddle(pathOf([[.2, -.05, s * .07], [.165, -.095, s * .125], [.1, -.13, s * .17], [.02, -.15, s * .19]]), u => (mixed(.075, .016, u) + .03 * Math.sin(u * PI)) * (kin === 'orca' ? 1.25 : 1) * long, .012, [.2, .7, s * .6], 0);
        f.eye(sperm ? .27 : .315, sperm ? -.022 : -.012, s * (sperm ? .073 : .079), [.1, .1, s], .0085, .7);
      }
      const h = kin === 'orca' ? .15 : sperm ? .022 : kin === 'narwhal' ? .008 : .05, x0 = kin === 'orca' ? .06 : -.09;
      f.sheet(9, 6, (u, v) => { const b = (.5 - (x0 - u * .1)) / .88, y = even(top, b) - .006; return [x0 - u * .1 * (1 - v * .72) - v * h * (kin === 'orca' ? .5 : 1), y + h * v * (1 - Math.pow(u * .8, 3)), 0]; }, 1, 0);
      if (kin === 'narwhal') f.horn(k => [.48 + k * .3, .006 + k * .012 + .0016 * Math.sin(k * 60), .012 + .0016 * Math.cos(k * 60)], .0088);
    },
    // 비치는 갓, 주름진 입다리, 가는 촉수
    jelly(f) {
      const N = 40, lap = a => 1 + .035 * Math.cos(a * 16), bell = (a, u) => { const q = u * 1.72, r = .2 * Math.sin(Math.min(q, 1.57) ) * (q > 1.57 ? 1 - (q - 1.57) * .9 : 1); return [.5 - .26 * (1 - Math.cos(q)), Math.sin(a) * r * lap(a), Math.cos(a) * r * lap(a)]; };
      f.sheet(N, 14, (p, v) => bell(p * PI * 2, v), 4, 0);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .3, y = Math.sin(a), z = Math.cos(a); f.sheet(24, 3, (u, v) => { const r = .04 + .035 * Math.sin(u * 3 + i), w = (v - .5) * .075 * (1 - u * .75), wob = Math.sin(u * 26 + i * 2 + v * 3) * .012 * (1 - u * .5); return [.31 - u * (.5 + .05 * Math.sin(i * 2)), y * (r + wob) + z * w, z * (r + wob) - y * w]; }, 3); }
      for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, y = Math.sin(a), z = Math.cos(a), L = .56 + .12 * Math.sin(i * 2.7); f.tube(18, 4, u => { const r = .172 * (1 - u * .45) + .018 * Math.sin(u * 9 + i * 1.3) * u; return [.2 - L * u * 1.06, y * r, z * r]; }, u => { const r = .0032 * (1 - u * .7); return [r, r, r]; }, { kind: 1, v: () => .8 }); }
    },
    // 마름모 날개와 채찍 꼬리, 입가의 뿔지느러미 한 쌍
    ray(f) {
      const lead = s => .44 - .05 * s - .3 * Math.pow(s, 1.7), rear = s => -.17 + .2 * Math.pow(s, .8) + .03 * Math.sin(s * PI);
      for (const side of [1, -1]) f.sheet(44, 16, (p, c) => {
        const w = p * 2 - 1, s = Math.abs(w), x = mixed(lead(s), rear(s), c), thick = (.052 * Math.pow(1 - s, 1.5) + .004 * (1 - s)) * Math.pow(Math.sin(Math.pow(c, .62) * PI), .8);
        return [x, side * thick * (side > 0 ? 1 : .6) + .03 * s * s, w * .27];
      }, 1, 0);
      f.tube(20, 7, u => [-.15 - u * .35, .004 + .014 * Math.sin(u * 5), 0], u => { const r = .0105 * Math.pow(1 - u, .8) + .0012; return [r, r, r]; }, { t: () => .9, v: q => q * .3 + .6 });
      for (const s of [-1, 1]) {
        f.paddle(pathOf([[.4, .002, s * .048], [.45, -.004, s * .06], [.5, -.02, s * .056]]), u => mixed(.05, .016, u), .008, [0, 0, s], 1);
        f.eye(.37, .02, s * .062, [.15, .45, s], .0105, .8);
      }
    }
  };
  // 같은 모양을 쓰지만 생김이 다른 것들
  const KIN = { 향유고래: 'sperm', 모비딕: 'sperm', 범고래: 'orca', 모사사우루스: 'mosasaur', 초록아나콘다: 'snake', 동굴물뱀: 'snake' };
  let kins = null;
  function kinOf(art) {
    if (art.extra) return art.extra === 'tusk' ? 'narwhal' : art.extra;
    art = art.base || art;
    kins = kins || new Map(Object.values(DATA.fish).flat().filter(k => KIN[k.name]).map(k => [k.art.shape + k.art.back + k.art.belly, KIN[k.name]]));
    return kins.get(art.shape + art.back + art.belly);
  }
  function beastShape(shape, kin) {
    const f = molder();
    SHAPES[shape](f, kin);
    const g = f.done(), at = g.attributes.position.array, n = g.attributes.normal.array, skin = g.attributes.skin.array;
    if (shape === 'ray' || shape === 'jelly') for (let i = 0, wing = 2 * 45 * 17 * 3; i < at.length; i += 3) { // 얇은 겉면은 등과 배를 나눠 칠한다
      if (skin[i] || (shape === 'ray' && i >= wing)) continue;
      if (shape === 'ray') { const up = i < wing / 2; if (n[i + 1] > 0 !== up) for (let k = 0; k < 3; k++) n[i + k] *= -1; skin[i + 1] = .5; skin[i + 2] = up ? .7 : -.8; }
      else { if (n[i] * .3 + n[i + 1] * at[i + 1] + n[i + 2] * at[i + 2] < 0) for (let k = 0; k < 3; k++) n[i + k] *= -1; skin[i + 1] = .5; skin[i + 2] = .15 + .35 * Math.sin(Math.atan2(at[i + 1], at[i + 2]) * 8); }
    }
    if (shape === 'jelly') for (let j = 0; j < 15; j++) { const p = j * 3, q = p + 40 * 15 * 3; for (let c = 0; c < 3; c++) n[p + c] = n[q + c] = (n[p + c] + n[q + c]) / 2; } // 이음매
    const idx = g.index.array, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < idx.length; i += 3) { // 면의 앞뒤를 빛 방향에 맞춘다
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      A.fromArray(at, a); B.fromArray(at, b).sub(A); C.fromArray(at, c).sub(A); B.cross(C);
      if (B.x * (n[a] + n[b] + n[c]) + B.y * (n[a + 1] + n[b + 1] + n[c + 1]) + B.z * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    }
    return g;
  }

  function fishSkin(art, shiny, shape) {
    const F = FISH[shape] || BEASTS[shape];
    const back = new THREE.Color(art.back), fin = new THREE.Color(art.fin), hsl = fin.getHSL({});
    const band = hsl.s < .13 || (hsl.s < .2 && hsl.l > .4) ? new THREE.Color('#e2685f') : fin.clone().multiplyScalar(1.1);
    const u = {
      uBack: { value: back }, uBelly: { value: new THREE.Color(art.belly) }, uFin: { value: fin }, uBand: { value: band },
      uMark: { value: Math.max(0, MARKS.indexOf(art.mark)) }, uShiny: { value: art.mut === 'rainbow' ? 2 : shiny ? 1 : 0 }, uKind: { value: Math.max(0, ['', 'galaxy', 'lava', 'aurora', 'candy', 'zombie'].indexOf(art.mut)) }, uRed: { value: art.mut === 'albino' ? 1 : 0 }, uGlow: { value: new THREE.Color(art.glow || '#000000') }, uTime: wind,
      uSwim: { value: 1 }, uPhase: { value: 0 }, uBend: { value: 0 }, uWave: { value: F.wave || 5.5 }, uBeast: { value: F.kind || 0 },
      uRim: { value: new THREE.Color(0, 0, 0) }, uOneSide: { value: shape === 'flat' ? 1 : 0 }, uSlick: { value: F.slick !== undefined ? F.slick : /long|catfish|ribbon|sturgeon/.test(shape) ? 1 : { sword: .85, tuna: .55 }[shape] || 0 }
    };
    const m = new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 46, specular: 0x5c666c });
    if (art.mut === 'ghost' || art.mut === 'crystal') Object.assign(m, { transparent: true, opacity: art.mut === 'ghost' ? .62 : .86 });
    if (shape === 'jelly' && !m.transparent) Object.assign(m, { transparent: true, opacity: .74 });
    if (shape === 'jelly') m.specular.set(0x20282c);
    m.extensions = { derivatives: true };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = `attribute vec3 skin; uniform float uSwim, uPhase, uBend, uWave, uBeast; varying vec3 vSkin, vObj;
        ` + s.vertexShader.replace('#include <beginnormal_vertex>', `
        float back = clamp(0.42 - position.x, 0.0, 1.1), amp = uSwim * (0.012 + back * back * 0.13), ph = position.x * uWave + uPhase;
        float lean = cos(ph) * uWave * amp - sin(ph) * uSwim * back * 0.26 + uBend * back * 0.9;
        float rise = step(3.5, uBeast) * step(uBeast, 4.5); // 고래는 위아래로 젓는다
        vec3 objectNormal = normalize(vec3(normal.x - lean * mix(normal.z, normal.y, rise), normal.y, normal.z));`)
          .replace('#include <begin_vertex>', `vec3 transformed = position;
        float swing = sin(ph) * amp - uBend * back * back * 0.45;
        transformed.z += swing * (1.0 - rise); transformed.y += swing * rise;
        if (uBeast > 5.5) transformed.y += sin(uPhase * 0.4 - abs(position.z) * 8.0) * position.z * position.z * 2.4 * min(1.0, 0.45 + uSwim);
        else if (uBeast > 4.5) transformed.yz *= 1.0 + 0.09 * sin(uPhase * 0.3 + position.x * 5.0) * smoothstep(0.02, 0.2, position.x);
        else if (uBeast > 2.5 && uBeast < 3.5 && skin.x > 4.5) transformed.y += sin(uPhase * 0.35) * max(abs(position.z) - 0.13, 0.0) * 0.55;
        if (skin.x == 1.0) transformed.z += sin(uPhase * 0.7 + position.x * 20.0) * skin.z * 0.008 * (1.0 + uSwim);
        vSkin = skin; vObj = position;`);
      s.fragmentShader = `uniform vec3 uBack, uBelly, uFin, uBand, uRim, uGlow; uniform float uMark, uShiny, uRed, uKind, uTime, uOneSide, uSlick, uBeast; varying vec3 vSkin, vObj;
        float fHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float fNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), f.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float gleam = 1.0; vec2 tilt = vec2(0.0);
        ` + s.fragmentShader.replace('#include <color_fragment>', `
        vec3 c; float v = vSkin.z, t = vSkin.y; vec2 at = uBeast > 5.5 ? vObj.xz : vObj.xy;
        if (vSkin.x > 4.5) { // 거북의 머리와 발: 자잘한 비늘
          vec2 q = vec2(vObj.x + vObj.y * 0.4, vObj.z + vObj.y * 0.6) * 44.0, i = floor(q), f = fract(q); float near1 = 8.0, near2 = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 r = o + 0.5 + 0.35 * (vec2(fHash(i + o), fHash(i + o + 17.0)) - 0.5) * 2.0 - f; float d = dot(r, r); if (d < near1) { near2 = near1; near1 = d; } else if (d < near2) near2 = d; }
          float seam = smoothstep(0.02, 0.2, sqrt(near2) - sqrt(near1));
          c = mix(uFin * 1.05, uBelly, smoothstep(0.1, -0.55, v)); c = mix(mix(c, uBelly, 0.55), c * 0.82, seam); gleam = 0.5;
        } else if (vSkin.x > 3.5) { // 등딱지: 여섯모 판이 이어지고 판마다 나이테가 있다
          vec2 q = vec2(vObj.x * 8.4 + 0.3, atan(vObj.z, vObj.y + 0.12) * 2.05); q.y += 0.5; q.x += mod(floor(q.y), 2.0) * 0.5;
          vec2 f = fract(q) - 0.5; float e = max(abs(f.x) * 0.86 + abs(f.y) * 0.5, abs(f.y)) * 2.0, seam = smoothstep(0.8, 0.92, e);
          c = mix(mix(uBack, uBelly, 0.42), uBack, smoothstep(0.1, 0.8, e)) * (0.9 + 0.16 * sin(e * 26.0)) * (0.86 + 0.28 * fNoise(vObj.xz * 34.0));
          c = mix(c, uBack * 0.34, seam * 0.85);
          if (v < 0.06) c = mix(uBack * 0.62, uBelly, smoothstep(-0.12, -0.4, v)) * (1.0 - 0.3 * smoothstep(0.42, 0.5, abs(fract(vObj.x * 6.5) - 0.5)));
          gleam = 1.1;
        } else if (vSkin.x > 2.5) { c = mix(uBack * 0.8, vec3(0.86, 0.87, 0.8), v); }
        else if (vSkin.x > 1.5) {
          c = mix(vec3(0.05), uRed > 0.5 ? vec3(0.9, 0.12, 0.1) : vec3(0.86, 0.7, 0.3), smoothstep(0.2, 0.42, t)); c = mix(c, vec3(0.015), smoothstep(0.74, 0.8, t)); gleam = 2.6;
        } else if (vSkin.x > 0.5) {
          float ray = smoothstep(0.15, 0.7, abs(sin(t * 46.0)));
          c = mix(uFin * 0.62, uFin * 1.12 + 0.04, ray) * (0.78 + 0.4 * v);
          c = mix(c, uBack * 0.8, (1.0 - v) * 0.35); gleam = 0.55;
          if (uMark == 3.0 || uMark == 4.0) c *= 1.0 - 0.4 * smoothstep(0.6, 0.72, fNoise(at * 62.0));
        } else {
          float n = fNoise(at * 13.0), side = uOneSide > 0.5 ? step(0.0, vObj.z) * 2.0 - 1.0 : 1.0;
          float k = uOneSide > 0.5 ? step(0.0, side) : smoothstep(-0.5, 0.34, v + (n - 0.5) * 0.35);
          vec3 spine = uBack * mix(1.0, 0.66, smoothstep(0.35, 1.0, v));
          c = mix(uBelly, spine, k);
          float silver = smoothstep(0.55, 0.0, abs(v + 0.12)) * (1.0 - uSlick * 0.7) * (uBeast > 0.5 ? 0.35 : 1.0);
          c = mix(c, uBelly * 0.55 + c * 0.6, silver * 0.45 * (1.0 - uOneSide));
          // 비늘: 엇갈린 줄마다 둥근 테두리. 멀면 뭉개지므로 지운다
          vec2 q = at * (uMark == 1.0 ? vec2(33.0, 40.0) : vec2(56.0, 66.0)); if (uBeast > 1.5 && uBeast < 2.5) q *= 1.9; float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
          vec2 f = vec2(fract(q.x), fract(q.y) - 0.5); float d = length(f * vec2(1.0, 1.15)), near = clamp(1.2 - length(fwidth(q)) * 1.6, 0.0, 1.0) * (1.0 - uSlick);
          float body = smoothstep(0.17, 0.25, t) * near;
          float rimS = smoothstep(0.5, 0.86, d) * step(d, 1.02), deepS = uMark == 1.0 ? 0.3 : 0.13;
          c *= 1.0 - rimS * deepS * body; c += (1.0 - d) * 0.08 * body * (uMark == 1.0 ? 1.4 : 0.7);
          tilt = (f - vec2(0.4, 0.0)) * vec2(-0.5, 0.75) * body * (uMark == 1.0 ? 0.55 : 0.3);
          gleam = 0.75 + 0.55 * silver + (fHash(vec2(floor(q.x), row)) - 0.5) * 0.4 * body;
          if (uMark == 2.0) { float s = sin(at.x * 58.0 + sin(at.y * 34.0) * 0.8 + n * 1.4); c *= 1.0 - 0.6 * smoothstep(0.1, 0.55, s) * smoothstep(-0.25, 0.25, v) * smoothstep(0.16, 0.24, t); }
          if (uMark == 3.0) { vec2 g = at * 30.0, i = floor(g); float h = fHash(i); vec2 o = fract(g) - 0.5 - (vec2(h, fHash(i + 9.0)) - 0.5) * 0.5;
            c *= 1.0 - 0.66 * smoothstep(0.24, 0.16, length(o)) * step(0.28, h) * smoothstep(-0.35, 0.05, v); }
          if (uMark == 4.0) { float b = fNoise(at * 19.0 + 3.0) * 0.65 + fNoise(at * 44.0) * 0.35; c *= 1.0 - 0.6 * smoothstep(0.5, 0.58, b) * smoothstep(-0.55, -0.1, v); }
          if (uMark == 5.0) { float w = smoothstep(0.34, 0.08, abs(v - 0.06 + (n - 0.5) * 0.12)); c = mix(c, uBand, w * 0.72); c *= 1.0 - 0.45 * smoothstep(0.7, 0.78, fNoise(at * 70.0)) * smoothstep(0.1, 0.4, v); }
          if (uMark == 6.0) { float r = fNoise(at * 9.0 + 5.0), b = fNoise(at * 12.0 + 31.0); c = mix(uBelly, uBack, smoothstep(0.5, 0.54, r) * smoothstep(-0.7, -0.3, v)); c = mix(c, vec3(0.05), smoothstep(0.64, 0.68, b) * smoothstep(-0.2, 0.1, v)); }
          float fishy = step(uBeast, 0.5); // 옆줄·아가미·입은 물고기에게만
          if (uBeast > 0.5 && uBeast < 1.5) { // 얼룩덜룩한 살갗, 다리 안쪽의 빨판
            c *= 0.84 + 0.34 * fNoise(at * 38.0);
            if (t > 1.0) { float along = fract((t - 1.0) * 19.0) - 0.5, under = v + 1.0, cup = length(vec2(along * 1.5, under * 1.15)); c = mix(c, uBelly, smoothstep(-0.1, -0.5, v)); c = mix(c, uBelly * 1.12, smoothstep(0.62, 0.5, cup)); c *= 1.0 - 0.55 * smoothstep(0.3, 0.2, cup); }
          } else if (uBeast > 1.5 && uBeast < 2.5) { // 배의 마디진 비늘판
            float plate = smoothstep(-0.42, -0.6, v); c = mix(c, uBelly * 0.96, plate * 0.8); c *= 1.0 - 0.42 * plate * smoothstep(0.7, 0.96, fract(t * 88.0));
          } else if (uBeast > 3.5 && uBeast < 4.5) { // 목 아래 주름과 입선
            c *= 1.0 - 0.34 * smoothstep(0.55, 0.95, sin(v * 52.0)) * smoothstep(-0.3, -0.42, v) * smoothstep(0.55, 0.42, t);
            c *= 1.0 - 0.6 * smoothstep(0.055, 0.02, abs(v + 0.36 - t * 0.75)) * smoothstep(0.24, 0.2, t);
            if (uMark == 6.0) { c = mix(uBelly, uBack, smoothstep(-0.34, -0.26, v + 0.2 * sin(at.x * 9.0 + 1.0))); vec2 o = (vec2(t, v) - vec2(0.2, 0.42)) / vec2(0.052, 0.17); c = mix(c, uBelly, smoothstep(1.1, 0.9, length(o))); }
            gleam = 1.3;
          } else if (uBeast > 4.5 && uBeast < 5.5) { // 비치는 갓: 결과 고리 무늬
            float r = length(vObj.yz); c = mix(uBelly * 1.05, uBack, smoothstep(0.02, 0.19, r)); c = mix(c, uFin, 0.35 * smoothstep(0.1, 0.5, v));
            c += uBelly * 0.4 * smoothstep(0.016, 0.006, abs(length(vec2(abs(vObj.y), abs(vObj.z)) - 0.055) - 0.032)) * step(0.2, vObj.x);
          } else if (uBeast > 5.5) {
            float s = abs(vObj.z), up = step(0.0, v);
            if (uMark == 6.0) { c = mix(uBelly, uBack, up); c = mix(c, uBelly, up * smoothstep(0.05, 0.02, abs(vObj.x - 0.27 + s * 0.9 + 0.05 * sin(s * 40.0))) * smoothstep(0.04, 0.07, s) * smoothstep(0.17, 0.12, s)); } // 만타의 어깨 무늬
            else if (up > 0.5) c = mix(uBack, uFin * 0.8, smoothstep(0.1, 0.27, s));
            c *= 0.86 + 0.24 * fNoise(vObj.xz * 26.0);
          }
          float lat = fishy * smoothstep(0.05, 0.02, abs(v - 0.1 + sin(t * 3.0) * 0.06)) * smoothstep(0.22, 0.3, t); c *= 1.0 - lat * 0.3 * near;
          float gill = t - 0.215 + v * v * 0.05; c *= 1.0 - fishy * 0.5 * smoothstep(0.012, 0.0, abs(gill)) * smoothstep(0.86, 0.6, abs(v)); c *= 1.0 - fishy * 0.18 * smoothstep(0.05, 0.0, gill) * step(0.0, gill);
          float mouth = smoothstep(0.1, 0.03, abs(v + 0.18 + t * 3.0)) * smoothstep(0.085, 0.05, t); c *= 1.0 - fishy * 0.7 * mouth;
        }
        diffuseColor.rgb = c;`)
          .replace('#include <specularmap_fragment>', 'float specularStrength = gleam;')
          .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(tilt, 0.0, 0.0)).xyz * 0.8);')
          .replace('#include <emissivemap_fragment>', `
          float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6);
          totalEmissiveRadiance += uRim * rim + uGlow * (.35 + rim * 1.8 + .25 * sin(uTime * 2.2 + vObj.x * 7.0));
          if (uKind > 0.5) {
            vec2 at = vObj.xy; float n = fNoise(at * 9.0 + 3.0), m = fNoise(at * 17.0 - 5.0);
            if (uKind < 1.5) {
              vec2 cell = floor(at * 60.0), in1 = fract(at * 60.0) - 0.5; float star = step(0.9, fHash(cell)) * smoothstep(0.4, 0.0, length(in1)) * (0.6 + 0.4 * sin(uTime * 3.0 + fHash(cell + 7.0) * 40.0));
              vec3 haze = mix(vec3(0.1, 0.12, 0.6), vec3(0.75, 0.12, 0.6), smoothstep(0.3, 0.7, n)); diffuseColor.rgb = mix(diffuseColor.rgb, haze * 0.5, 0.6);
              totalEmissiveRadiance += haze * smoothstep(0.45, 0.9, m) * 0.5 + vec3(1.5, 1.5, 1.8) * star;
            } else if (uKind < 2.5) {
              float crack = smoothstep(0.07, 0.0, abs(n - 0.5)) + 0.7 * smoothstep(0.05, 0.0, abs(m - 0.5));
              totalEmissiveRadiance += vec3(1.6, 0.42, 0.06) * crack * (0.75 + 0.25 * sin(uTime * 1.7 + at.x * 6.0));
            } else if (uKind < 3.5) {
              float w = sin(at.x * 15.0 + sin(at.y * 9.0 + uTime * 0.8) * 1.6 - uTime * 0.7);
              totalEmissiveRadiance += (vec3(0.08, 0.85, 0.5) * smoothstep(0.1, 1.0, w) + vec3(0.42, 0.16, 0.95) * smoothstep(0.1, 1.0, -w)) * 0.7;
            } else if (uKind < 4.5) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0, 0.42, 0.72), vec3(0.45, 0.8, 1.0), smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(at.x * 16.0 + n * 3.0))), 0.6);
            else diffuseColor.rgb = mix(diffuseColor.rgb, m > 0.5 ? vec3(0.2, 0.05, 0.08) : vec3(0.05, 0.12, 0.03), 0.7 * smoothstep(0.58, 0.66, n));
          }
          if (uShiny > 0.5) {
            // 진줏빛 금색: 보는 각도에 따라 은은하게만 물든다
            vec3 hue = mix(vec3(1.0, 0.8, 0.42), 0.62 + 0.38 * cos(6.2832 * (vObj.x * 0.9 + normal.y * 0.7 + rim * 0.5 + uTime * 0.08 + vec3(0.0, 0.33, 0.67))), uShiny > 1.5 ? 1.0 : 0.34);
            vec2 tc = fract(vObj.xy * 46.0) - 0.5; float tw = smoothstep(0.5, 0.0, length(tc)) * pow(fHash(floor(vObj.xy * 46.0)), 18.0) * pow(0.5 + 0.5 * sin(uTime * 5.0 + fHash(floor(vObj.xy * 46.0) + 3.0) * 40.0), 6.0);
            float lum = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15));
            diffuseColor.rgb = mix(diffuseColor.rgb, hue * (0.35 + lum * 0.95), 0.66);
            totalEmissiveRadiance += hue * (0.05 + rim * 0.5) + vec3(1.6, 1.4, 0.9) * tw;
          }`);
    };
    return { m, u };
  }

  // 연어는 도감 그림에서 참치 틀을 쓰지만, 입체로 보면 송어 몸이라야 연어로 보인다
  let salmon = null;
  function isSalmon(art) {
    art = art.base || art;
    salmon = salmon || new Set(Object.values(DATA.fish).flat().filter(k => k.name.endsWith('연어')).map(k => k.art.back + k.art.belly));
    return art.shape === 'tuna' && salmon.has(art.back + art.belly);
  }

  // +x 가 머리. userData 로 헤엄치는 세기·위상·휘어짐·테두리 빛을 바꾼다
  function fish3d(art, length, shiny) {
    const shape = isSalmon(art) || art.shape === 'oval' && ['band', 'spots', 'none'].includes(art.mark) ? 'trout' : FISH[art.shape] || BEASTS[art.shape] ? art.shape : 'oval', beast = BEASTS[shape];
    const { m, u } = fishSkin(art, shiny, shape), g = new THREE.Group(), mesh = new THREE.Mesh(beast ? beastShape(shape, kinOf(art)) : fishShape(shape), m);
    if (beast) mesh.rotation.x = beast.roll || 0; // 납작한 것은 옆에서 봐도 등이 보이게 기울인다
    g.add(mesh);
    g.scale.setScalar(length);
    if (beast) { g.userData = { skin: u, mesh, nose: art.extra === 'tusk' ? .78 : .5, wag: beast.swim, tall: beast.tall }; return g; }
    g.userData = { skin: u, mesh, nose: .5 + (FISH[shape].bill || 0), wag: FISH[shape].swim || 1, tall: body(FISH[shape].top, .4) + body(FISH[shape].bot, .4) };
    return g;
  }

  // 낚인 고물: 장화·깡통·해초·보물상자. 길이 1 쯤
  function junk3d(shape, length) {
    let list;
    if (shape === 'boot') list = [part(cyl(.17, .15, .56, 14), '#6b4a30', -.12, .2), part(ball(.17, 14, 10), '#7a5636', .14, -.12, 0, 0, 0, 0, 1.5, .8, .95), part(cyl(.155, .165, .22, 14), '#72502f', -.12, -.1), part(box(.66, .06, .3), '#33241a', .06, -.25), part(box(.14, .1, .28), '#33241a', -.18, -.3), part(new THREE.TorusGeometry(.17, .022, 8, 16), '#8d6a45', -.12, .47, 0, PI / 2), ...[0, 1, 2].map(i => part(box(.02, .02, .2), '#d8c7a4', .035 - i * .01, .02 + i * .11))];
    else if (shape === 'can') list = [part(cyl(.2, .2, .56, 20), '#9fb0b8'), part(cyl(.204, .204, .3, 20), '#c2554a'), part(cyl(.206, .206, .05, 20), '#efe6d2', 0, .04), part(new THREE.TorusGeometry(.19, .018, 6, 20), '#d5dfe3', 0, .28, 0, PI / 2), part(new THREE.TorusGeometry(.19, .018, 6, 20), '#d5dfe3', 0, -.28, 0, PI / 2), part(box(.1, .012, .06), '#dfe7ea', .05, .3, 0, 0, 0, .5)];
    else if (shape === 'weed') list = Array.from({ length: 13 }, (_, i) => part(cone(.045, .8, 5), ['#3f7a4a', '#2f6440', '#57924f'][i % 3], Math.sin(i * 2.4) * .13, -.1 + Math.cos(i * 1.7) * .1, Math.cos(i * 2.4) * .13, Math.cos(i * 2.4) * .5, 0, PI + Math.sin(i * 2.4) * .5, 1, 1, .35));
    else list = [part(box(.8, .36, .5), '#8a5a2c', 0, -.1), part(cyl(.25, .25, .8, 16), '#a26c34', 0, .08, 0, 0, 0, PI / 2, 1, 1, 1), ...[-.3, .3].map(x => part(cyl(.258, .258, .07, 16), '#e4b84a', x, .08, 0, 0, 0, PI / 2)), ...[-.3, .3].map(x => part(box(.07, .37, .515), '#e4b84a', x, -.1)), part(box(.81, .04, .51), '#c99a35', 0, .075), part(box(.13, .16, .05), '#f3cd5c', 0, .02, .26), part(ball(.025, 8, 6), '#33241a', 0, .02, .29)];
    const g = new THREE.Group(), mesh = new THREE.Mesh(merge(list, shape !== 'weed'), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: shape === 'can' || shape === 'chest' ? 60 : 12, specular: 0x777777 }));
    g.add(mesh);
    g.scale.setScalar(length);
    g.userData = { mesh, nose: .4, wag: 0, tall: .6 };
    return g;
  }

  // 물 위에서 보이는 물고기 그림자: 가장자리가 옅은 물고기 꼴, 꼬리를 흔든다
  function fishShadow() {
    const pos = [], edge = [], index = [], N = 16, half = x => (x > -.34 ? .15 * Math.pow(Math.max(0, Math.sin(Math.pow((.5 - x) / .9, .72) * PI)), .8) + .012 : .02 + (-.34 - x) * .72);
    for (let i = 0; i <= N; i++) { const x = .5 - i / N, h = Math.max(.004, half(x)); for (const [k, e] of [[-1.35, 0], [-.55, 1], [.55, 1], [1.35, 0]]) { pos.push(x, 0, h * k); edge.push(e * (i === 0 || i === N ? .3 : 1)); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const p = i * 4 + j; index.push(p, p + 1, p + 4, p + 1, p + 5, p + 4); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setIndex(index);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: false,
      uniforms: { dark: { value: .3 }, phase: { value: 0 }, wag: { value: 1 } },
      vertexShader: `attribute float edge; uniform float phase, wag; varying float vEdge;
        void main() { vec3 p = position; float b = 0.5 - p.x; p.z += sin(p.x * 6.0 + phase) * b * b * 0.16 * wag; vEdge = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float dark; varying float vEdge; void main() { gl_FragColor = vec4(0.015, 0.07, 0.085, dark * smoothstep(0.0, 0.8, vEdge)); }`
    });
    return new THREE.Mesh(geo, mat);
  }

  // 물고기 떼가 모인 자리: 빙빙 도는 그림자 무리와 그 위의 보글거리는 잔물결. 밤에는 물빛이 은은하게 난다
  function shoal(R, n) {
    const uniforms = { time: { value: 0 }, seen: { value: 0 }, night: { value: 0 }, light: { value: 1 }, wide: { value: R * 1.25 } }, g = new THREE.Group(), rand = dice(53);
    const pos = [], edge = [], who = [], index = [], N = 9, half = x => (x > -.34 ? .15 * Math.pow(Math.max(0, Math.sin(Math.pow((.5 - x) / .9, .72) * PI)), .8) + .012 : .02 + (-.34 - x) * .72);
    for (let k = 0; k < n; k++) {
      const base = pos.length / 3, me = [rand() * 7, R * (.16 + .74 * Math.sqrt((k + .5) / n)), (.5 + rand() * .5) * (k % 5 ? 1 : -1), .42 + rand() * .42];
      for (let i = 0; i <= N; i++) { const x = .5 - i / N, h = Math.max(.004, half(x)); for (const [q, e] of [[-1.3, 0], [-.5, 1], [.5, 1], [1.3, 0]]) { pos.push(x, 0, h * q); edge.push(e); who.push(...me); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const p = base + i * 4 + j; index.push(p, p + 1, p + 4, p + 1, p + 5, p + 4); }
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, list, w] of [['position', pos, 3], ['edge', edge, 1], ['who', who, 4]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, w));
    geo.setIndex(index);
    const fish = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute float edge; attribute vec4 who; uniform float time; varying float vEdge;
        void main() {
          float a = who.x + time * who.z, r = who.y * (0.88 + 0.16 * sin(time * 0.8 + who.x * 3.0)), b = 0.5 - position.x;
          vec2 on = vec2(cos(a), sin(a)), dir = vec2(-on.y, on.x) * sign(who.z), p = position.xz * who.w;
          p.y += sin(position.x * 6.0 - time * 9.0 + who.x * 5.0) * b * b * 0.18 * who.w;
          p = on * r + dir * p.x + vec2(-dir.y, dir.x) * p.y;
          vEdge = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, 0.0, p.y, 1.0);
        }`,
      fragmentShader: 'uniform float seen, night; varying float vEdge; void main() { gl_FragColor = vec4(mix(vec3(0.012, 0.055, 0.07), vec3(0.45, 0.95, 1.0), night), smoothstep(0.0, 0.8, vEdge) * seen * mix(0.58, 0.5, night)); }'
    }));
    const boil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: 'uniform float wide; varying vec2 vAt; void main() { vAt = position.xz * wide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * wide, 0.0, position.z * wide, 1.0); }',
      fragmentShader: `uniform float time, seen, night, light, wide; varying vec2 vAt;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
        // 칸마다 때를 달리해 번지는 작은 고리. 회차마다 자리가 바뀐다
        float rings(vec2 p, float speed, float px) {
          vec2 c = floor(p), f = fract(p) - 0.5; float t = time * speed + h(c) * 9.0, go = floor(t), age = fract(t);
          float d = length(f - (vec2(h(c + go), h(c + go + 5.0)) - 0.5) * 0.36);
          return (smoothstep(0.07 + px, 0.0, abs(d - age * 0.36)) + smoothstep(0.06 + px, 0.0, abs(d - age * 0.2)) * 0.7) * (1.0 - age * age) * step(0.22, h(c + go + 11.0));
        }
        void main() {
          float r = length(vAt) / wide + (n(vAt * 0.9 + time * 0.2) - 0.5) * 0.34, inside = smoothstep(1.0, 0.45, r);
          float px = length(fwidth(vAt)) * 0.8; // 멀리서 비스듬히 봐도 고리가 끊기지 않게
          float foam = rings(vAt * 1.05, 0.9, px) + rings(vAt * 1.9 + 7.0, 1.3, px * 1.9);
          foam += smoothstep(0.52, 0.72, n(vAt * 5.5 + vec2(time * 0.5, -time * 0.4)) * 0.6 + n(vAt * 12.0 - time * 0.7) * 0.4) * 0.9;
          foam = clamp(foam, 0.0, 1.0) * inside;
          float mass = smoothstep(1.0, 0.1, r) * 0.42;
          vec3 c = mix(mix(vec3(0.012, 0.06, 0.075), vec3(0.16, 0.62, 0.72), night), mix(vec3(0.95, 0.985, 1.0) * light, vec3(0.62, 1.0, 1.0), night), foam);
          gl_FragColor = vec4(c, max(mass, foam * 0.95) * seen);
        }`
    }));
    boil.renderOrder = 1; fish.renderOrder = 1.5;
    g.add(boil, fish);
    for (const m of g.children) m.frustumCulled = false;
    return { group: g, uniforms };
  }

  // 떼에서 튀어 오르는 잔고기
  const minnow = (belly = '#dfe9ec', back = '#5f7f8c', tail = '#8fa9b2') => merge([part(ball(.5, 10, 8), belly, 0, 0, 0, 0, 0, 0, 1, .32, .17), part(ball(.42, 8, 6), back, 0, .06, 0, 0, 0, 0, 1, .26, .15), part(cone(.17, .3, 4), tail, -.56, 0, 0, 0, 0, -PI / 2, 1, 1, .2)], true);

  // 여기로 오라는 표시: 땅에 퍼지는 고리와 그 위로 솟는 옅은 빛기둥
  function beacon(color) {
    const uniforms = { time: { value: 0 }, seen: { value: 0 }, far: { value: 1 }, tint: { value: new THREE.Color(color) } }, opts = { uniforms, transparent: true, depthWrite: false }, g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-PI / 2), new THREE.ShaderMaterial(Object.assign({
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz / 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time, seen; uniform vec3 tint; varying vec2 vAt;
        void main() {
          float r = length(vAt), still = smoothstep(0.055, 0.02, abs(r - 0.4)), rim = smoothstep(0.11, 0.04, abs(r - 0.4)), a = 0.0;
          for (int i = 0; i < 2; i++) { float k = fract(time * 0.42 + float(i) * 0.5); a += smoothstep(0.05, 0.0, abs(r - 0.4 - k * 0.55)) * (1.0 - k) * (1.0 - k); }
          vec3 c = mix(tint * vec3(0.78, 0.5, 0.2), tint * 1.12, clamp(still + a, 0.0, 1.0));
          gl_FragColor = vec4(c, clamp(max(still, rim * 0.5) + a * 0.9 + smoothstep(0.42, 0.0, r) * 0.24, 0.0, 1.0) * seen);
        }`
    }, opts)));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, 4, 28, 1, true).translate(0, 2, 0), new THREE.ShaderMaterial(Object.assign({
      vertexShader: 'varying float vY; varying vec3 vN, vTo; void main() { vY = position.y / 4.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vTo = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float time, seen, far; uniform vec3 tint; varying float vY; varying vec3 vN, vTo;
        void main() {
          float soft = pow(abs(dot(normalize(vN), normalize(vTo))), 1.7), fade = pow(1.0 - vY, 1.35);
          float flow = 0.86 + 0.14 * sin(vY * 16.0 - time * 3.4);
          gl_FragColor = vec4(mix(tint, vec3(1.0, 0.95, 0.76), fade * soft * 0.55), soft * fade * flow * 0.78 * seen * far);
        }`
    }, opts)));
    ring.renderOrder = 3; beam.renderOrder = 4;
    g.add(ring, beam);
    return { group: g, uniforms };
  }

  // ---- 손과 낚싯대 (낚싯대는 +y 로 뻗고 +z 가 위쪽) ----
  // 두 점을 잇는 둥근 마디
  function limb(a, b, r0, r1, color, n = 10) {
    const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), len = dir.length();
    const m = new THREE.Matrix4().compose(from.clone().addScaledVector(dir, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1));
    return [{ geo: new THREE.CylinderGeometry(r1, r0, len, n, 1, true), color, m }, part(ball(r0, n, 7), color, ...a), part(ball(r1, n, 7), color, ...b)];
  }

  // 뼈대에 살을 붙여 이음매 없는 손을 빚는다. fingers = [[마디 자리...], 굵기들], palm = [[from, to, r0, r1]...]
  // 거리를 재는 식 하나로 살을 만들고, 그 겉면을 칸마다 점 하나로 이어 붙인다
  function sculpt({ fingers, palm, cover, tones, rod }) {
    const V = (a, b, k) => a + (b - a) * k, soft = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return V(b, a, h) - k * h * (1 - h); };
    const bone = (x, y, z, a, b, r0, r1) => {
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], t = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
      bone.t = t;
      const dx = x - a[0] - bx * t, dy = y - a[1] - by * t, dz = z - a[2] - bz * t;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - V(r0, r1, t); // hypot 은 몇 배 느리다
    };
    const hit = { d: 0, finger: -1, along: 0 };
    const field = (x, y, z) => {
      let base = 9;
      for (const [a, b, r0, r1] of palm) base = soft(base, bone(x, y, z, a, b, r0, r1), .014);
      let all = base, near = base;
      hit.finger = -1; hit.along = 0;
      for (let f = 0; f < fingers.length; f++) {
        const [pts, rs] = fingers[f];
        let d = 9, best = 9, along = 0;
        for (let i = 0; i < pts.length - 1; i++) { const q = bone(x, y, z, pts[i], pts[i + 1], rs[i], rs[i + 1]); if (q < best) { best = q; along = i + bone.t; } d = soft(d, q, .004); }
        d -= .0014 * clamp((cover[f] - along) * 14, 0, 1); // 장갑이 덮은 만큼 도톰하다
        if (d < near) { near = d; hit.finger = f; hit.along = along; }
        all = soft(all, soft(base, d, .012), .0016);
      }
      return hit.d = all;
    };
    const lo = [9, 9, 9], hi = [-9, -9, -9], grow = (q, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r); hi[i] = Math.max(hi[i], q[i] + r); } };
    for (const [pts, rs] of fingers) pts.forEach((q, i) => grow(q, rs[i] + .006));
    for (const [a, b, r0, r1] of palm) { grow(a, r0 + .006); grow(b, r1 + .006); }
    const S = .0036, B = 4, [nx, ny, nz] = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / S) + 1), at = (i, j, k) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz).fill(1), id = new Int32Array(nx * ny * nz).fill(-1);
    // 겉면에서 먼 덩어리는 통째로 건너뛴다
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const mid = field(lo[0] + (i + 1.5) * S, lo[1] + (j + 1.5) * S, lo[2] + (k + 1.5) * S), far = Math.abs(mid) > S * 5;
      for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) val[at(a, b, c)] = far ? mid : field(lo[0] + a * S, lo[1] + b * S, lo[2] + c * S);
    }
    const pos = [], nor = [], col = [], index = [], EDGES = [];
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b)) EDGES.push([c, c | b]);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let under = 0;
      for (let c = 0; c < 8; c++) if (val[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))] < 0) under++;
      if (!under || under === 8) continue; // 겉면이 지나지 않는 칸
      const v = c => val[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))];
      let n = 0, x = 0, y = 0, z = 0;
      for (const [a, b] of EDGES) {
        const p = v(a), q = v(b);
        if (p < 0 === q < 0) continue;
        const t = p / (p - q); n++;
        x += V(a & 1, b & 1, t); y += V(a >> 1 & 1, b >> 1 & 1, t); z += V(a >> 2 & 1, b >> 2 & 1, t);
      }
      id[at(i, j, k)] = pos.length / 3;
      const px = lo[0] + (i + x / n) * S, py = lo[1] + (j + y / n) * S, pz = lo[2] + (k + z / n) * S, e = .0012;
      const o = field(px, py, pz);
      let gx = field(px + e, py, pz) - o, gy = field(px, py + e, pz) - o, gz = field(px, py, pz + e) - o;
      const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      gx /= l; gy /= l; gz /= l;
      // 살이 맞닿은 틈은 어둡다
      const open = clamp(field(px + gx * .009, py + gy * .009, pz + gz * .009) / .009, 0, 1), touch = rod ? clamp((Math.hypot(px, pz) - .022) / .016, 0, 1) : 1;
      field(px, py, pz);
      pos.push(px, py, pz); nor.push(gx, gy, gz);
      col.push(...tones(hit.finger, hit.along, px, py, pz).map(c => c * (.52 + .48 * open) * (.62 + .38 * touch)));
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = val[at(i, j, k)] < 0;
      if (a === val[at(i + 1, j, k)] < 0 && a === val[at(i, j + 1, k)] < 0 && a === val[at(i, j, k + 1)] < 0) continue;
      for (const [b, p, q, r] of [[at(i + 1, j, k), [0, -1, -1], [0, 0, -1], [0, -1, 0]], [at(i, j + 1, k), [-1, 0, -1], [-1, 0, 0], [0, 0, -1]], [at(i, j, k + 1), [-1, -1, 0], [0, -1, 0], [-1, 0, 0]]]) {
        if (a === val[b] < 0) continue;
        const [w, x, y, z] = [p, q, [0, 0, 0], r].map(o => id[at(i + o[0], j + o[1], k + o[2])]);
        index.push(...(a ? [w, x, y, w, y, z] : [w, y, x, w, z, y]));
      }
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    geo.setIndex(index);
    return geo;
  }

  // 손가락이 드러나는 낚시 장갑. 눈밭에서는 손끝까지 덮는다
  const inkOf = c => new THREE.Color(c).toArray();
  function gloved(snow, short) {
    const skin = inkOf('#e0a67c'), pink = inkOf('#d98a6c'), cloth = inkOf(snow ? '#2f4159' : '#333b42'), worn = inkOf(snow ? '#40577a' : '#4a545c');
    const mixTo = (a, b, k) => a.map((v, i) => v + (b[i] - v) * clamp(k, 0, 1));
    return (finger, along, x, y, z) => {
      const grain = .95 + .05 * Math.sin(x * 900) * Math.sin(y * 870) * Math.sin(z * 910), end = finger < 0 ? 9 : short[finger];
      if (snow || along < end) return mixTo(cloth, worn, .5 + .5 * Math.sin(x * 120 + y * 90)).map(v => v * grain);
      const fold = Math.exp(-Math.pow((along - Math.round(along)) / .07, 2)); // 마디의 주름
      return mixTo(skin, pink, fold * .45 + clamp((along - 2.2) * .7, 0, .5)).map(v => v * (1 - fold * .1));
    };
  }
  const NAIL = '#eebfa3';
  // 손가락마다 장갑이 끝나는 자리의 도톰한 단
  const hems = (fingers, short) => fingers.map(([pts, rs], f) => {
    const i = Math.floor(short[f]), k = short[f] - i, a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), r = rs[i] + (rs[i + 1] - rs[i]) * k;
    return { geo: new THREE.TorusGeometry(r + .0004, .0021, 6, 22), color: '#c9712d', m: new THREE.Matrix4().compose(a.clone().lerp(b, k), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.sub(a).normalize()), new THREE.Vector3(1, 1, 1)) };
  });

  // y 축을 감아쥔 오른손과 팔
  function fist(snow) {
    const short = [.86, .9, .88, .84, 1.2], fingers = [0, 1, 2, 3].map(i => {
      const y = .04 - i * .0262, r = [.0128, .0135, .0129, .0113][i] * (snow ? 1.14 : 1), far = [0, .004, .002, -.004][i];
      return [[[.047, y, .012], [.0385, y - .001, -.027 - far], [-.004, y - .003, -.0385 - far], [-.0315, y - .004, -.0145]], [r * 1.1, r, r * .94, r * .82]];
    });
    fingers.push([[[.04, -.052, .02], [.031, -.012, .04], [.018, .022, .0385], [.004, .048, .0325]], [.0185, .0162, .0142, .0118].map(r => r * (snow ? 1.1 : 1))]);
    const palm = [0, 1, 2, 3].map(i => [[.044, -.064, .003], [.0455, .037 - i * .0262, .011], .019, .0145]).concat([[[.034, -.056, .014], [.032, .012, .008], .018, .014], [[.044, -.062, .003], [.078, -.112, .004], .0225, .025]]);
    const name = 'fist' + !!snow; // 왼손은 오른손을 뒤집은 것이라 한 번만 빚는다
    if (!kept.has(name)) kept.set(name, sculpt({ fingers, palm, cover: snow ? [9, 9, 9, 9, 9] : short, tones: gloved(snow, short), rod: true }));
    const list = [{ geo: kept.get(name), color: null, m: new THREE.Matrix4() }];
    if (!snow) {
      list.push(...hems(fingers, short));
      for (let f = 0; f < 4; f++) { const [a, b] = fingers[f][0].slice(2), r = fingers[f][1][3] * .93; list.push(part(ball(1, 12, 8), NAIL, a[0] + (b[0] - a[0]) * .86 - r * .66, b[1], a[2] + (b[2] - a[2]) * .86 - r * .75, 0, .72, 0, .0075, .006, .0022)); }
      list.push(part(ball(1, 12, 8), NAIL, .0055, .0485, .0435, -.3, .15, .28, .0072, .0098, .0026));
      // 손등의 덧댄 가죽
      for (let i = 0; i < 4; i++) list.push(part(ball(1, 12, 8), '#262c31', .0575, .0385 - i * .0262, .013, 0, 0, 0, .0062, .0098, .0125));
    }
    return list;
  }

  // 소매: 천이 접힌 주름과 도톰한 단. snow 면 털을 두른 두꺼운 겨울옷
  function sleeve(a, b, snow, more = 1) { // more: 같은 쪽으로 더 길게. 팔 끝이 화면 안에서 끊겨 보이지 않게
    const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), len = dir.length(), fat = snow ? 1.24 : 1, cloth = inkOf(snow ? '#a5452f' : '#46605a'), R = 30, N = Math.round(34 * more);
    const turn = new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1));
    const pos = [], col = [], index = [];
    for (let i = -1; i <= N; i++) for (let j = 0; j <= R; j++) { // 맨 앞 한 줄은 손목 쪽으로 말려 들어가 속이 비어 보이지 않게
      const t = Math.max(0, i) / 34, c = j / R * PI * 2, y = i < 0 ? .014 : t * len, cuff = t < .085 ? 1 : 0;
      const wave = Math.sin(y * 62 + Math.sin(c * 2 + 1) * 1.7 + Math.sin(c + y * 9) * 1.2), deep = (.35 + .65 * Math.pow(.5 + .5 * Math.sin(c + 2.3), 1.4)) * Math.exp(-t * 1.4), fold = cuff ? .3 * Math.sin(c * 15) * .25 : wave * deep;
      const puff = snow && !cuff ? Math.sqrt(Math.abs(Math.sin((t - .085) * 13))) : 0; // 누빈 겨울옷의 볼록한 칸
      const r = (.0415 + t * .034 + (cuff ? .0045 : 0) + (snow ? puff * .006 : fold * .0042)) * fat;
      const w = i < 0 ? .015 : i ? r : r * .95;
      pos.push(Math.cos(c) * w, y, Math.sin(c) * w);
      const k = (cuff ? .72 : snow ? .7 + puff * .3 : .95 + fold * .24) * (i < 0 ? .25 : 1);
      col.push(cloth[0] * k, cloth[1] * k, cloth[2] * k);
      if (i < N && j < R) { const p = (i + 1) * (R + 1) + j; index.push(p, p + R + 1, p + 1, p + 1, p + R + 1, p + R + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const n = geo.attributes.normal;
    for (let i = 0; i <= N + 1; i++) { const p = i * (R + 1), q = p + R, v = [0, 1, 2].map(k => (n.array[p * 3 + k] + n.array[q * 3 + k]) / 2); n.setXYZ(p, ...v); n.setXYZ(q, ...v); } // 이어 붙인 줄이 안 보이게
    const list = [{ geo, color: null, m: turn }], put = q => { q.m.premultiply(turn); list.push(q); };
    if (snow) { const rand = dice(17); for (let i = 0; i < 44; i++) { const c = i / 22 * PI * 2 + (i > 21 ? .14 : 0), r = .0135 + rand() * .0035, w = i > 21 ? .055 : .051; put(part(ball(r, 9, 7), rand() < .5 ? '#f1ece2' : '#e2dacd', Math.cos(c) * w, (i > 21 ? .021 : .003) + rand() * .004, Math.sin(c) * w)); } } // 뭉실한 양털 단
    else { put(part(new THREE.TorusGeometry(.0465, .0021, 5, 30), '#c9712d', 0, len * .088, 0, PI / 2)); put(part(cyl(.0062, .0062, .004, 12), '#d9c9a4', 0, len * .045, .0475, PI / 2)); }
    return list;
  }
  // 손목을 조이는 띠
  const strap = (a, b, snow) => (snow ? [] : [Object.assign(limb(a, b, 0, 0, '#c9712d', 3)[0], { geo: new THREE.CylinderGeometry(.027, .0265, .0135, 22) })]);
  const flesh = () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 14, specular: 0x1c1814 });
  // 손은 빚는 데 품이 들어서 한 번 만든 모양을 두고 쓴다
  function moulded(name, make) { if (!kept.has(name)) kept.set(name, merge(make(), true)); return kept.get(name); }

  const ROD = { y0: .1, len: 1.92 };
  // 휘어짐: 끝으로 갈수록 크게. 화면(셰이더)과 계산(낚싯줄이 나오는 끝)이 같은 식을 쓴다
  function rodPoint(bx, bz, y, out) {
    const L = y - ROD.y0, B = Math.hypot(bx, bz);
    out.set(0, y, 0);
    if (L <= 0 || B < 1e-4) return out;
    let side = 0, up = 0;
    for (let i = 0; i < 8; i++) { const a = B * Math.pow(L / ROD.len * (i + .5) / 8, 1.2); side += Math.sin(a) * L / 8; up += Math.cos(a) * L / 8; }
    return out.set(bx / B * side, ROD.y0 + up, bz / B * side);
  }

  const BEND = `uniform vec2 uFlex; vec3 bendRod(vec3 p, inout vec3 n) {
    float L = p.y - ${ROD.y0.toFixed(2)}, B = length(uFlex);
    if (L <= 0.0 || B < 0.0001) return p;
    vec2 d = uFlex / B; float side = 0.0, up = 0.0, a;
    for (int i = 0; i < 8; i++) { a = B * pow(L / ${ROD.len.toFixed(2)} * (float(i) + 0.5) / 8.0, 1.2); side += sin(a); up += cos(a); }
    a = B * pow(L / ${ROD.len.toFixed(2)}, 1.2);
    float o = dot(p.xz, d), m = dot(n.xz, d); vec2 rest = p.xz - o * d, nr = n.xz - m * d;
    n = vec3(nr + d * (m * cos(a) + n.y * sin(a)), n.y * cos(a) - m * sin(a)).xzy;
    return vec3(rest + d * (side * L / 8.0 + o * cos(a)), ${ROD.y0.toFixed(2)} + up * L / 8.0 - o * sin(a)).xzy;
  }`;

  function rodMesh({ id, color, plus = 0 }, flex, glow) {
    const c = new THREE.Color(color), dark = '#' + c.clone().multiplyScalar(.6).getHexString(), light = '#' + c.clone().lerp(new THREE.Color('#fff'), .16).getHexString();
    const wrap = plus >= 5 ? '#f0c04c' : { bamboo: '#7d2f28', carbon: '#c8452f', pro: '#cfdde6', legend: '#7a1f24' }[id] || '#c8ccd0';
    const grip = { bamboo: '#8a5a36', carbon: '#23282c', pro: '#c79b68', legend: '#5a1f22' }[id] || '#c79b68', metal = id === 'legend' ? '#e9bf5a' : '#c8ccd0';
    const list = [part(cyl(.0215, .0235, .2, 14), grip, 0, -.115), part(ball(.0265, 14, 10), id === 'legend' ? '#e9bf5a' : '#2a2f33', 0, -.222, 0, 0, 0, 0, 1, .8, 1), part(cyl(.0245, .0245, .016, 14), metal, 0, -.01), part(cyl(.0205, .0205, .14, 14), '#2a2f33', 0, .062), part(cyl(.0245, .0245, .014, 14), metal, 0, .135), part(cyl(.0175, .0225, .05, 14), grip, 0, .166)];
    for (let i = 0; i < 6; i++) list.push(part(cyl(.0232, .0232, .005, 14), dark, 0, -.195 + i * .03));
    // 대: 여러 마디로 나눠야 부드럽게 휜다
    const N = 34, y0 = .185, y1 = ROD.y0 + ROD.len, r = k => .0162 * Math.pow(1 - k, .8) + .0032;
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N, h = (y1 - y0) / N, node = id === 'bamboo' && i % 4 === 3;
      const shade = id === 'bamboo' ? (i % 4 === 0 ? light : color) : id === 'legend' ? (i % 2 ? color : '#8d6420') : id === 'pro' ? (i > 24 ? light : color) : color;
      list.push(part(new THREE.CylinderGeometry(r(b), r(a), h, 9, 1, true), shade, 0, y0 + h * (i + .5)));
      if (node) list.push(part(cyl(r(b) * 1.16, r(b) * 1.16, .009, 10), dark, 0, y0 + h * (i + 1)));
    }
    for (const [i, y] of ROD.guides.entries()) {
      const k = (y - y0) / (y1 - y0), g = .021 - i * .0021;
      list.push(part(new THREE.TorusGeometry(g, .0021, 6, 14), metal, 0, y, r(Math.min(1, k)) + g, PI / 2 - .25), part(cyl(r(Math.min(1, k)) + .0016, r(Math.min(1, k)) + .0016, .034, 9), wrap, 0, y));
    }
    const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: id === 'bamboo' ? 0x4a4030 : 0x8a949a });
    m.onBeforeCompile = s => {
      s.uniforms.uFlex = flex; s.uniforms.uTime = wind; s.uniforms.uGlow = glow;
      s.vertexShader = BEND + 'varying float vAlong;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 bent = bendRod(position, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = bent; vAlong = position.y;');
      s.fragmentShader = 'uniform float uTime; uniform vec3 uGlow; varying float vAlong;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uGlow * (0.12 + pow(0.5 + 0.5 * sin(vAlong * 5.0 - uTime * 2.6), 8.0)) * step(0.18, vAlong);');
    };
    const mesh = new THREE.Mesh(merge(list, true), m);
    mesh.frustumCulled = false;
    return mesh;
  }
  ROD.guides = [.46, .74, 1, 1.24, 1.47, 1.68, 1.87, 2.015];
  ROD.reel = [0, .062, .062];

  // 손·팔·낚싯대·릴 한 벌. spool 과 crank 는 돌고, left 는 손잡이를 따라간다
  function rig({ rod, reel, snow }) {
    const g = new THREE.Group(), flex = { value: new THREE.Vector2() }, glow = { value: new THREE.Color(0, 0, 0) };
    const armM = flesh(), metalM = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x9aa4aa });
    if (rod.plus >= 10 || rod.glow) glow.value.set(rod.color).lerp(new THREE.Color('#ffd98a'), .5);
    const pole = rodMesh(rod, flex, glow);
    const arm = new THREE.Mesh(moulded('arm' + !!snow, () => [...fist(snow), ...strap([.062, -.09, .0035], [.07, -.101, .0035], snow), ...sleeve([.078, -.114, .004], [.3, -.62, -.03], snow)]), armM);
    arm.position.set(0, -.105, 0);
    const c = new THREE.Color((reel && reel.color) || '#8a9399'), deep = '#' + c.clone().multiplyScalar(.55).getHexString(), plate = '#' + c.getHexString(), trim = reel && reel.plus >= 5 ? '#f0c04c' : '#d5dadd';
    const [, ry, rz] = ROD.reel, seat = new THREE.Group();
    seat.position.set(0, ry, rz);
    seat.add(new THREE.Mesh(merge([
      part(cyl(.047, .047, .016, 26), plate, .04, 0, 0, 0, 0, PI / 2), part(cyl(.047, .047, .016, 26), plate, -.04, 0, 0, 0, 0, PI / 2),
      part(new THREE.TorusGeometry(.046, .0042, 8, 26), trim, .047, 0, 0, 0, PI / 2), part(new THREE.TorusGeometry(.046, .0042, 8, 26), trim, -.047, 0, 0, 0, PI / 2),
      part(cyl(.03, .036, .01, 22), deep, .052, 0, 0, 0, 0, PI / 2), part(cyl(.014, .014, .014, 14), trim, .057, 0, 0, 0, 0, PI / 2),
      part(cyl(.03, .036, .01, 22), deep, -.052, 0, 0, 0, 0, PI / 2), part(box(.085, .05, .014), deep, 0, 0, -.044), part(box(.03, .11, .012), '#9aa3a8', 0, 0, -.05),
      part(cyl(.0045, .0045, .09, 8), trim, 0, .044, .01, 0, 0, PI / 2), part(cyl(.0045, .0045, .09, 8), trim, 0, -.044, .01, 0, 0, PI / 2)
    ], true), metalM));
    const spool = new THREE.Mesh(merge([part(cyl(.035, .035, .066, 20), '#e6efe8', 0, 0, 0, 0, 0, PI / 2), ...[-2, -1, 0, 1, 2].map(i => part(new THREE.TorusGeometry(.0352, .0022, 5, 18), i % 2 ? '#b9c9c6' : '#f6fbf7', i * .013, 0, 0, i * .12, PI / 2 + i * .03)), part(box(.06, .075, .006), '#c3d0cd', 0, 0, 0)], true), metalM);
    const crank = new THREE.Mesh(merge([part(cyl(.012, .012, .022, 14), trim, -.064, 0, 0, 0, 0, PI / 2), part(box(.008, .078, .016), trim, -.074, .028, 0), part(ball(.01, 10, 8), trim, -.074, .062, 0), part(cyl(.0115, .0135, .04, 14), rod.id === 'legend' ? '#7a1f24' : '#33393d', -.1, .062, 0, 0, 0, PI / 2), part(ball(.0135, 12, 8), '#4a5257', -.12, .062, 0)], true), metalM);
    seat.add(spool, crank);
    const left = new THREE.Group();
    // 손등이 보이게 위에서 감아쥔다 (오른손을 뒤집어 왼손으로)
    const flip = new THREE.Matrix4().makeRotationX(.35).multiply(new THREE.Matrix4().set(0, .84, 0, 0, -.9, 0, 0, 0, 0, 0, -.74, 0, 0, 0, 0, 1));
    left.add(new THREE.Mesh(moulded('left' + !!snow, () => [...fist(snow).map(p => ({ geo: p.geo, color: p.color, m: flip.clone().multiply(p.m) })), ...sleeve([-.09, -.066, -.026], [-.36, -.55, -.01], snow)]), armM));
    g.add(pole, arm, seat, left);
    g.traverse(o => { o.frustumCulled = false; });
    return { group: g, flex: flex.value, glow: glow.value, spool, crank, seat, left, arm };
  }

  // 잡은 물고기를 받쳐 드는 왼손 (손바닥이 +y)
  function palm(snow) {
    const short = [.62, .62, .62, .62, 1.2], fingers = [0, 1, 2, 3].map(i => {
      const z = -.034 + i * .0225, L = [.056, .07, .066, .05][i], r = [.0112, .0128, .0132, .0124][i] * (snow ? 1.14 : 1);
      return [[[.036, -.01, z], [.038 + L * .45, -.009, z * 1.12], [.038 + L * .82, .004, z * 1.16], [.038 + L * 1.05, .024, z * 1.17]], [r * 1.08, r, r * .94, r * .8]];
    });
    fingers.push([[[-.022, -.012, .03], [.004, -.006, .06], [.03, .006, .079], [.05, .024, .086]], [.0185, .0165, .0142, .0118].map(r => r * (snow ? 1.1 : 1))]);
    const base = [0, 1, 2, 3].map(i => [[-.04, -.016, 0], [.034, -.011, -.034 + i * .0225], .019, .0142]).concat([[[-.034, -.016, .01], [-.09, -.042, .022], .0225, .025]]);
    const m = new THREE.Mesh(moulded('palm' + !!snow, () => [{ geo: sculpt({ fingers, palm: base, cover: snow ? [9, 9, 9, 9, 9] : short, tones: gloved(snow, short) }), color: null, m: new THREE.Matrix4() }, ...(snow ? [] : hems(fingers, short)), ...strap([-.066, -.031, .017], [-.078, -.0365, .0195], snow), ...sleeve([-.086, -.041, .021], [-.33, -.49, .33], snow, 2)]), flesh());
    m.frustumCulled = false;
    m.visible = false;
    return m;
  }

  // ---- 낚싯줄: 멀어도 끊겨 보이지 않게 화면에서 늘 같은 굵기로 ----
  function cord(n) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), index = [];
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf4f7f8, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    // pts: 세 개씩 이어진 점, px: 거리 1 에서 화면 한 점의 크기
    mesh.userData.lay = (pts, count, eye, px) => {
      for (let i = 0; i < count; i++) {
        const a = Math.max(0, i - 1) * 3, b = Math.min(count - 1, i + 1) * 3, k = i * 3;
        const tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2];
        const vx = pts[k] - eye.x, vy = pts[k + 1] - eye.y, vz = pts[k + 2] - eye.z;
        let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
        const w = Math.max(.0011, Math.sqrt(vx * vx + vy * vy + vz * vz) * px * .62) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nx *= w; ny *= w; nz *= w;
        pos.set([pts[k] - nx, pts[k + 1] - ny, pts[k + 2] - nz, pts[k] + nx, pts[k + 1] + ny, pts[k + 2] + nz], i * 6);
      }
      geo.setDrawRange(0, Math.max(0, count - 1) * 6);
      geo.attributes.position.needsUpdate = true;
    };
    return mesh;
  }

  // ---- 알갱이: 물방울·빛 가루. 색과 크기가 저마다 다르다 ----
  function grains(n, additive) {
    const geo = new THREE.BufferGeometry(), at = new Float32Array(n * 3).fill(-99), tint = new Float32Array(n * 4), size = new Float32Array(n);
    const live = Array.from({ length: n }, () => ({ life: 0 }));
    for (const [k, a, w] of [['position', at, 3], ['tint', tint, 4], ['size', size, 1]]) geo.setAttribute(k, new THREE.BufferAttribute(a, w).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { scale: { value: 500 } },
      vertexShader: `attribute vec4 tint; attribute float size; uniform float scale; varying vec4 vTint;
        void main() { vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(90.0, max(size > 0.0 ? 1.6 : 0.0, size * scale / max(0.1, -p.z))); }`,
      fragmentShader: additive
        ? 'varying vec4 vTint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) * 1.4 + smoothstep(0.35, 0.1, d); gl_FragColor = vec4(vTint.rgb * a * vTint.a, 1.0); }'
        : 'varying vec4 vTint; void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; float lit = 0.82 + 0.5 * smoothstep(0.5, 0.0, length(q + vec2(0.13, 0.16)) * 2.0); gl_FragColor = vec4(vTint.rgb * lit, vTint.a * smoothstep(1.0, 0.62, d)); }'
    });
    const mesh = new THREE.Points(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    let next = 0, busy = false;
    return {
      mesh, mat,
      // 한 알: 자리, 속도, 색, 크기, 사는 시간, 중력, 공기 저항
      add(x, y, z, vx, vy, vz, color, s, time, g = 9.8, drag = 0, floor = -9) {
        const p = live[next], k = next;
        next = (next + 1) % n;
        busy = true;
        Object.assign(p, { life: 1, x, y, z, vx, vy, vz, s, time, g, drag, floor });
        tint[k * 4] = color.r; tint[k * 4 + 1] = color.g; tint[k * 4 + 2] = color.b;
      },
      update(dt) {
        if (!busy) return;
        busy = false;
        for (let i = 0; i < n; i++) {
          const p = live[i];
          if (p.life <= 0) continue;
          p.life -= dt / p.time;
          if (p.y < p.floor && p.vy < 0) p.life = 0;
          if (p.life <= 0) { size[i] = 0; at[i * 3 + 1] = -99; busy = true; continue; }
          const k = Math.max(0, 1 - p.drag * dt);
          p.vy -= p.g * dt;
          p.vx *= k; p.vy *= k; p.vz *= k;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          at[i * 3] = p.x; at[i * 3 + 1] = p.y; at[i * 3 + 2] = p.z;
          size[i] = p.s * (additive ? Math.min(1, p.life * 2.5) : .6 + p.life * .4);
          tint[i * 4 + 3] = additive ? Math.min(1, p.life * 2) * Math.min(1, (1 - p.life) * 12) : Math.min(1, p.life * 3) * .9;
          busy = true;
        }
        for (const k in geo.attributes) geo.attributes[k].needsUpdate = true;
      }
    };
  }

  // ---- 바람에 날리는 것들: 눈·비·잎·꽃잎·홀씨. 움직임은 전부 그래픽카드가 계산한다 ----
  function drift({ kind, n, colors = ['#ffffff'], size = .1, box = [16, 9, 16], fall = 1, wind = [.4, .1] }) {
    const flat = kind === 'leaf' || kind === 'petal', rain = kind === 'rain';
    const seeds = new Float32Array(n * 4).map(() => Math.random()), tints = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) c.set(colors[i % colors.length]).multiplyScalar(.85 + Math.random() * .3).toArray(tints, i * 3);
    const uniforms = { time: { value: 0 }, eye: { value: new THREE.Vector3() }, light: { value: new THREE.Color(1, 1, 1) }, scale: { value: 500 }, amount: { value: 1 } };
    const wrap = `attribute vec4 seed; attribute vec3 tint; uniform float time, scale, amount; uniform vec3 eye, light; varying vec4 vTint;
      vec3 place(out float fade) {
        vec3 box = vec3(${box.map(v => v.toFixed(1)).join()}), p = (seed.xyz * 2.0 - 1.0) * box; float k = 0.65 + seed.w * 0.7;
        p += vec3(${wind[0].toFixed(3)}, ${(-fall).toFixed(3)}, ${wind[1].toFixed(3)}) * time * k;
        ${rain ? '' : 'p.xz += vec2(sin(time * 0.9 * k + seed.w * 43.0), cos(time * 0.7 * k + seed.x * 31.0)) * 0.45;'}
        vec3 mid = vec3(eye.x, box.y - 0.2, eye.z - box.z * 0.35);
        p = mod(p - mid + box, box * 2.0) - box + mid;
        vec3 e = abs(p - mid) / box; fade = smoothstep(1.0, 0.8, max(e.x, e.z)) * smoothstep(0.4, 1.4, distance(p, eye)) * amount;
        return p;
      }`;
    if (rain || !flat) {
      const each = rain ? 2 : 1, geo = new THREE.BufferGeometry(), s = new Float32Array(n * each * 4), t = new Float32Array(n * each * 3), end = new Float32Array(n * each);
      for (let i = 0; i < n * each; i++) { const k = Math.floor(i / each); s.set(seeds.subarray(k * 4, k * 4 + 4), i * 4); t.set(tints.subarray(k * 3, k * 3 + 3), i * 3); end[i] = i % each; }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * each * 3), 3));
      geo.setAttribute('seed', new THREE.BufferAttribute(s, 4)); geo.setAttribute('tint', new THREE.BufferAttribute(t, 3)); geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms,
        vertexShader: wrap + (rain
          ? ' attribute float end; void main() { float fade; vec3 p = place(fade); p += vec3(0.03, 0.62, 0.0) * end; vTint = vec4(tint * light, 0.42 * fade * (1.0 - end * 0.8)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }'
          : ` void main() { float fade; vec3 p = place(fade); vec4 m = viewMatrix * vec4(p, 1.0); vTint = vec4(tint * light, fade); gl_Position = projectionMatrix * m; gl_PointSize = clamp(${size.toFixed(3)} * (0.6 + seed.w * 0.8) * scale / max(0.3, -m.z), 1.4, 26.0); }`),
        fragmentShader: rain ? 'varying vec4 vTint; void main() { gl_FragColor = vTint; }'
          : 'varying vec4 vTint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vTint.rgb, vTint.a * smoothstep(1.0, 0.25, d) * 0.92); }'
      });
      const mesh = rain ? new THREE.LineSegments(geo, mat) : new THREE.Points(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      return { mesh, uniforms };
    }
    const geo = new THREE.InstancedBufferGeometry(), tall = kind === 'leaf' ? 1.25 : 1, bow = kind === 'leaf' ? .22 : .3;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -.5 * tall, 0, .34, 0, bow, 0, .5 * tall, 0, -.34, 0, bow, 0, 0, 0], 3));
    geo.setIndex([4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0]);
    geo.instanceCount = n;
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    geo.setAttribute('tint', new THREE.InstancedBufferAttribute(tints, 3));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms,
      vertexShader: wrap + ` void main() { float fade; vec3 c = place(fade), q = position * ${size.toFixed(3)} * (0.7 + seed.w * 0.6) * smoothstep(0.0, 0.5, fade);
        float a = time * (1.1 + seed.x * 1.6) + seed.w * 40.0, b = time * (0.7 + seed.y) + seed.z * 30.0;
        q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; q.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * q.xz;
        vTint = vec4(tint * light * (0.72 + 0.4 * abs(sin(a + b))), 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(c + q, 1.0); }`,
      fragmentShader: 'varying vec4 vTint; void main() { gl_FragColor = vTint; }'
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    return { mesh, uniforms };
  }

  // ---- 살아 있는 것들 ----
  // 날갯짓은 꼭짓점에서: beat = (날갯짓 위상, 세기)
  function flock(geo, n) {
    const m = lit({ side: THREE.DoubleSide }), beat = new Float32Array(n * 2);
    geo.setAttribute('beat', new THREE.InstancedBufferAttribute(beat, 2).setUsage(THREE.DynamicDrawUsage));
    m.onBeforeCompile = s => {
      s.vertexShader = 'attribute vec2 beat; attribute float wing;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += wing * sin(beat.x - wing * 0.9) * beat.y; transformed.x *= 1.0 - wing * 0.18 * abs(sin(beat.x)) * step(0.01, beat.y);`);
    };
    m.customProgramCacheKey = () => 'flock';
    const mesh = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D();
    mesh.frustumCulled = false;
    return {
      mesh, n,
      set(i, x, y, z, ry, rx, rz, s, phase, amp) {
        o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.setScalar(s); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        beat[i * 2] = phase; beat[i * 2 + 1] = amp;
      },
      flush() { mesh.instanceMatrix.needsUpdate = true; geo.attributes.beat.needsUpdate = true; }
    };
  }

  // +z 를 보고 나는 새. 날개는 가운데에서 꺾인다
  function birdShape(top, tip, belly) {
    const geo = merge([part(ball(.13, 10, 8), belly, 0, 0, 0, 0, 0, 0, .8, .72, 2.1), part(ball(.085, 10, 8), belly, 0, .045, .3), part(cone(.026, .12, 6), '#e0a03a', 0, .035, .41, PI / 2), part(cone(.1, .26, 5), top, 0, 0, -.34, PI / 2 + .1, 0, 0, 1, 1, .3)], true);
    const body = geo.attributes.position.count, p = Array.from(geo.attributes.position.array), n = Array.from(geo.attributes.normal.array), c = Array.from(geo.attributes.color.array), a = new THREE.Color(top), b = new THREE.Color(tip);
    const wing = new Array(body).fill(0), outline = [[.05, .02, .16, -.14], [.42, .07, .19, -.13], [.8, .03, .1, -.12], [1.12, -.02, -.1, -.16]];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const [x0, y0, f0, r0] = outline[i], [x1, y1, f1, r1] = outline[i + 1], col = i === 2 ? b : a;
      for (const [x, y, z] of [[x0, y0, f0], [x0, y0, r0], [x1, y1, f1], [x1, y1, f1], [x0, y0, r0], [x1, y1, r1]]) { p.push(x * s, y, z); n.push(0, 1, 0); c.push(col.r, col.g, col.b); wing.push(x * .8); }
    }
    const out = new THREE.BufferGeometry();
    geo.dispose();
    out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); out.setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
    return out;
  }

  function butterflyShape(color, dark) {
    const p = [], c = [], n = [], wing = [], a = new THREE.Color(color), b = new THREE.Color(dark);
    const tri = (pts, col) => { for (const [x, z, k] of pts) { p.push(x, 0, z); n.push(0, 1, 0); const t = k ? b : col; c.push(t.r, t.g, t.b); wing.push(Math.abs(x) * 1.4); } };
    for (const s of [-1, 1]) { tri([[0, .1, 0], [s * .75, .72, 1], [s * .9, .1, 0]], a); tri([[0, .1, 0], [s * .9, .1, 0], [0, -.12, 0]], a); tri([[0, .05, 0], [s * .62, -.12, 0], [s * .42, -.66, 1]], a); tri([[0, .05, 0], [s * .42, -.66, 1], [0, -.3, 0]], a); }
    tri([[-.05, .4, 1], [.05, .4, 1], [0, -.45, 1]], b);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
    return g;
  }

  const soft = list => { const m = new THREE.Mesh(merge(list, true), lit()); m.castShadow = m.receiveShadow = true; return m; };
  const duck = drake => soft([
    part(ball(.2, 14, 10), drake ? '#c9c3b6' : '#a5805a', 0, .08, -.02, 0, 0, 0, .95, .72, 1.6), part(ball(.17, 12, 8), drake ? '#6d4a35' : '#94704e', 0, .1, .17, 0, 0, 0, .95, .85, 1),
    ...limb([0, .12, .24], [0, .3, .31], .07, .062, drake ? '#1f6a4c' : '#a5805a'), part(ball(.092, 12, 10), drake ? '#23795a' : '#94704e', 0, .35, .33, 0, 0, 0, .9, .95, 1.1),
    ...(drake ? [part(new THREE.TorusGeometry(.066, .012, 6, 14), '#f4f1e6', 0, .2, .27, 1.2)] : []), part(box(.075, .028, .13), drake ? '#e8b83a' : '#c98a45', 0, .335, .45), part(ball(.013, 6, 5), '#101010', .07, .375, .37), part(ball(.013, 6, 5), '#101010', -.07, .375, .37),
    part(cone(.09, .22, 6), drake ? '#2b2b2b' : '#7a5a3e', 0, .16, -.36, -PI / 2 - .5, 0, 0, 1, 1, .4)
  ]);
  const heron = () => soft([
    ...limb([.05, 0, 0], [.05, .62, .02], .012, .013, '#8a7a4a', 6), ...limb([-.05, 0, .06], [-.05, .62, 0], .012, .013, '#8a7a4a', 6),
    part(ball(.17, 14, 10), '#9aa9b5', 0, .78, -.04, .35, 0, 0, .85, .9, 1.75), part(ball(.14, 10, 8), '#76838f', 0, .82, -.2, .35, 0, 0, .9, .7, 1.8),
    ...limb([0, .88, .2], [0, 1.06, .32], .052, .04, '#e6ebee'), ...limb([0, 1.06, .32], [0, 1.24, .2], .04, .034, '#e6ebee'), ...limb([0, 1.24, .2], [0, 1.4, .28], .034, .036, '#eef2f4'),
    part(ball(.06, 10, 8), '#eef2f4', 0, 1.42, .32, 0, 0, 0, .85, .85, 1.3), part(cone(.022, .3, 6), '#d9a441', 0, 1.41, .53, PI / 2), part(cone(.02, .22, 5), '#2c3a46', 0, 1.45, .2, -PI / 2 - .35), part(ball(.011, 6, 5), '#101010', .045, 1.435, .36), part(ball(.011, 6, 5), '#101010', -.045, 1.435, .36)
  ]);
  const seal = () => soft([
    part(ball(.42, 18, 12), '#8c9aa5', 0, .26, -.1, .06, 0, 0, .92, .7, 2.1), part(ball(.3, 16, 12), '#98a6b0', 0, .42, .62, -.35, 0, 0, .95, .95, 1.25), part(ball(.13, 12, 8), '#c3cdd3', 0, .42, .92, 0, 0, 0, 1.1, .8, .8),
    part(ball(.034, 8, 6), '#15181b', 0, .47, 1.02), part(ball(.042, 10, 8), '#0c0e10', .14, .56, .82), part(ball(.042, 10, 8), '#0c0e10', -.14, .56, .82),
    part(ball(.2, 10, 6), '#77858f', .4, .12, .3, 0, .5, -.3, 1.25, .22, .62), part(ball(.2, 10, 6), '#77858f', -.4, .12, .3, 0, -.5, .3, 1.25, .22, .62), part(ball(.2, 10, 6), '#77858f', .12, .16, -.98, 0, -.5, 0, .5, .24, 1.3), part(ball(.2, 10, 6), '#77858f', -.12, .16, -.98, 0, .5, 0, .5, .24, 1.3)
  ]);
  const snowman = () => soft([
    part(ball(.46, 18, 12), '#eef4f9', 0, .38), part(ball(.34, 18, 12), '#f3f7fb', 0, .98), part(ball(.25, 18, 12), '#f7fafc', 0, 1.46), part(cone(.045, .28, 8), '#e8792f', 0, 1.46, .33, PI / 2),
    part(ball(.028, 8, 6), '#1b1d1f', -.09, 1.54, .22), part(ball(.028, 8, 6), '#1b1d1f', .09, 1.54, .22), ...[0, 1, 2].map(i => part(ball(.027, 8, 6), '#1b1d1f', 0, .84 + i * .13, .33 - Math.abs(i - 1) * .02)),
    part(new THREE.TorusGeometry(.24, .06, 8, 18), '#b8483c', 0, 1.25, 0, PI / 2), part(box(.12, .34, .05), '#a63f34', .15, 1.08, .3, -.12, 0, -.12), part(cyl(.2, .2, .26, 16), '#2f3a44', 0, 1.78), part(cyl(.32, .32, .035, 18), '#2f3a44', 0, 1.65), part(cyl(.205, .205, .05, 16), '#b8483c', 0, 1.69),
    ...limb([.3, 1.05, 0], [.78, 1.36, .05], .02, .012, '#5d4634', 6), ...limb([-.3, 1.05, 0], [-.76, 1.22, .1], .02, .012, '#5d4634', 6)
  ]);

  // ---- 얼음 ----
  function floe() {
    const g = new THREE.CylinderGeometry(1, .9, .2, 9, 1), a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) { const n = 1 + .16 * Math.sin(Math.atan2(a[i], a[i + 2]) * 3 + 1) + .09 * Math.sin(Math.atan2(a[i], a[i + 2]) * 5); a[i] *= n; a[i + 2] *= n; }
    const out = merge([part(g, '#ffffff')]), p = out.attributes.position.array, c = out.attributes.color.array, n = out.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { const top = n[i + 1] > .5; const v = top ? [.93, .97, 1] : p[i + 1] > 0 ? [.66, .87, .95] : [.36, .68, .8]; c[i] = v[0]; c[i + 1] = v[1]; c[i + 2] = v[2]; }
    return out;
  }
  // 물에 뜬 얼음산: 깎인 면이 닳은 봉우리 몇 개. 누운 면에는 눈이 쌓이고 물가는 푸르다
  function berg(seed) {
    const rand = dice(Math.round(seed * 97) + 5), pos = [], nor = [], col = [], u = new THREE.Vector3(), v = new THREE.Vector3(), d = new THREE.Vector3();
    for (const [size, tall, ox, oz] of [[1, 1.2, 0, 0], [.7, .75, .8, .15], [.55, .55, -.8, -.1]]) {
      const cuts = Array.from({ length: 12 }, (_, i) => { const y = .95 - 1.25 * (i + .5) / 12, k = Math.sqrt(1 - y * y), t = i * 2.4 + rand() * 1.1; return [Math.cos(t) * k, y, Math.sin(t) * k, .62 + rand() * .42]; });
      const at = (x, y, z) => {
        const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
        let sum = 1e-9;
        for (const [p, q, r, e] of cuts) { const c = (x * p + y * q + z * r) / e; if (c > 0) sum += Math.pow(c, 60); }
        const r = Math.min(1.5, Math.pow(sum, -1 / 60)) * size;
        return new THREE.Vector3(x * r + ox, y * r * tall, z * r + oz);
      };
      const g = new THREE.IcosahedronGeometry(1, 13), a = g.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) {
        d.set(a[i], a[i + 1], a[i + 2]);
        (Math.abs(d.y) > .8 ? u.set(1, 0, 0) : u.set(0, 1, 0)).cross(d).normalize().multiplyScalar(.03);
        v.crossVectors(d, u);
        const p = at(d.x, d.y, d.z), n = at(d.x + u.x, d.y + u.y, d.z + u.z).sub(p).cross(at(d.x + v.x, d.y + v.y, d.z + v.z).sub(p)).normalize();
        if (n.dot(d) < 0) n.negate();
        const snow = clamp((n.y - .3) * 3.2, 0, 1), sea = clamp(1 - p.y * 2.6, 0, 1), seam = .94 + .06 * Math.sin(p.y * 19 + p.x * 4) + (rand() - .5) * .02, ice = [.62 - sea * .34, .83 - sea * .14, .95 - sea * .06];
        pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
        col.push(...ice.map((c, k) => (c + ([1.02, 1.05, 1.08][k] - c) * snow) * (snow > .5 ? 1 : seam) * 1.12));
      }
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) out.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return out;
  }

  // 난파선에서 나온 것들
  const barrel = () => { const list = Array.from({ length: 6 }, (_, i) => { const y = (i - 2.5) * .15, r = u => .3 + .075 * Math.cos(u * 3.1); return part(cyl(r(y + .075), r(y - .075), .152, 16), i % 2 ? '#7a5636' : '#84603d', 0, y); }); for (const y of [-.3, -.12, .12, .3]) list.push(part(cyl(.3 + .078 * Math.cos(y * 3.1) + .012, .3 + .078 * Math.cos(y * 3.1) + .012, .045, 16), '#3c3a38', 0, y)); return [...list, part(cyl(.27, .27, .92, 16), '#5e4329')]; };
  const crate = () => { const list = [part(box(.8, .7, .8), '#6a4e34')]; for (const s of [-1, 1]) for (const [w, h, d, x, y, z] of [[.86, .1, .06, 0, .3, .4 * s], [.86, .1, .06, 0, -.3, .4 * s], [.06, .1, .86, .4 * s, .3, 0], [.06, .1, .86, .4 * s, -.3, 0], [.1, .72, .06, .38, 0, .4 * s], [.1, .72, .06, -.38, 0, .4 * s]]) list.push(part(box(w, h, d), '#86643f', x, y, z)); for (let i = 0; i < 5; i++) list.push(part(box(.15, .04, .82), i % 2 ? '#7a5a3a' : '#8a6844', (i - 2) * .165, .37, 0)); return list; };
  const planks = () => [[0, 0, 2.3, .1], [.1, .26, 1.9, -.05], [-.15, -.25, 2.1, .03]].map(([x, z, w, r], i) => part(box(w, .06, .22), ['#7a5c3e', '#6c5036', '#866646'][i], x, i * .012, z, 0, r)).concat([part(box(.14, .06, .85), '#5e4630', -.5, .055, 0, 0, .06), part(box(.14, .06, .8), '#5e4630', .6, .055, 0, 0, -.1)]);

  // 지우는 화면의 모양·재질·그림을 모두 버린다
  function dispose(obj) {
    obj.traverse(o => {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      for (const m of [].concat(o.material || [])) { for (const t of [m.map, m.alphaMap]) if (t && !t.keep) t.dispose(); m.dispose(); }
    });
    if (obj.parent) obj.parent.remove(obj);
  }

  // ---- 굽는 긴 몸 ----
  // 괴물의 다리와 바다뱀. 등줄기 spine 에 점을 적고 lay(굵기, 배 쪽) 을 부르면 그 모양대로 휜다
  const HIDES = {
    // 배 쪽(가로 가운데)에 빨판 두 줄, 등은 얼룩
    sucker: (back, belly) => g => {
      const c = new THREE.Color(back), d = new THREE.Color(belly);
      for (let x = 0; x < 256; x++) { const k = Math.pow(Math.max(0, 1 - Math.abs(x - 128) / 62), .7); g.fillStyle = '#' + c.clone().lerp(d, k * .85).getHexString(); g.fillRect(x, 0, 1, 256); }
      for (let i = 0; i < 260; i++) { const x = i * 97.3 % 256, y = i * 61.7 % 256, s = 2 + i * 13 % 9; if (Math.abs(x - 128) < 58) continue; g.fillStyle = i % 3 ? 'rgba(0,0,0,.16)' : 'rgba(255,190,170,.1)'; for (const o of [-256, 0, 256]) { g.beginPath(); g.ellipse(x, y + o, s, s * .7, i, 0, 7); g.fill(); } }
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) {
        const x = 128 + e * 26, y = i * 64 + (e > 0 ? 48 : 16), r = 21;
        g.fillStyle = 'rgba(30,4,10,.4)'; g.beginPath(); g.arc(x, y + 2, r + 2, 0, 7); g.fill();
        g.fillStyle = '#' + d.clone().lerp(new THREE.Color('#fff2e6'), .45).getHexString(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = '#' + c.clone().lerp(d, .35).getHexString(); g.beginPath(); g.arc(x, y, r * .55, 0, 7); g.fill();
      }
    },
    // 겹친 비늘과 배의 가로 판
    scale: (back, belly) => g => {
      const c = new THREE.Color(back), d = new THREE.Color(belly);
      for (let x = 0; x < 256; x++) { const k = Math.min(1, Math.max(0, 1.5 - Math.abs(x - 128) / 46)); g.fillStyle = '#' + c.clone().lerp(d, k).getHexString(); g.fillRect(x, 0, 1, 256); }
      for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
        const x = i * 32 + (j % 2 ? 16 : 0), y = (j * 32) % 288;
        if (Math.abs(x - 128) < 58) continue;
        const v = ((i * 7 + j % 8 * 5) % 6) / 6;
        g.fillStyle = `rgba(0,0,0,${.2 + v * .14})`; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill();
        g.fillStyle = '#' + c.clone().multiplyScalar(.95 + v * .5).getHexString(); g.beginPath(); g.arc(x, y - 4, 16, 0, 7); g.fill();
        g.strokeStyle = 'rgba(210,255,245,.16)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 4, 14, .5, 2.6); g.stroke();
      }
      g.fillStyle = 'rgba(0,20,26,.3)'; for (let y = 0; y < 256; y += 32) g.fillRect(74, y, 108, 5);
    }
  };
  function bendy(hide, back, belly, { segs = 40, sides = 12, repeat = 12, crest = null, crestColor = back } = {}) {
    const map = texture(256, 256, HIDES[hide](back, belly));
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, repeat);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhongMaterial({ map, shininess: 60, specular: '#5a6a70' }));
    const row = sides + 1, n = (segs + 1) * row, geo = mesh.geometry, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), index = [];
    for (let i = 0; i <= segs; i++) for (let j = 0; j < row; j++) {
      uv[(i * row + j) * 2] = j / sides; uv[(i * row + j) * 2 + 1] = i / segs;
      if (i < segs && j < sides) { const a = i * row + j, b = a + row; index.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    mesh.frustumCulled = false;
    const group = new THREE.Group();
    group.add(mesh);
    let fin = null;
    if (crest) {
      // 등지느러미: 톱니처럼 오르내리는 얇은 막
      const m = segs * 2, at = new Float32Array((m + 1) * 6), list = [];
      for (let i = 0; i < m; i++) list.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      fin = { m, at, geo: new THREE.BufferGeometry() };
      fin.geo.setAttribute('position', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage));
      fin.geo.setIndex(list);
      const film = new THREE.Mesh(fin.geo, new THREE.MeshPhongMaterial({ color: crestColor, side: THREE.DoubleSide, flatShading: true, shininess: 40, specular: '#4a6a6a' }));
      film.frustumCulled = false;
      group.add(film);
    }
    const spine = new Float32Array((segs + 1) * 3), T = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3(), tops = new Float32Array((segs + 1) * 3);
    const cosines = Array.from({ length: row }, (_, j) => [Math.cos(j / sides * PI * 2), Math.sin(j / sides * PI * 2)]);
    return {
      group, spine, segs,
      // thick(u): 그 자리의 굵기. back: 등이 향할 쪽(대강이면 된다). flat: 위아래로 눌린 정도
      lay(thick, up, flat = 1) {
        N.copy(up);
        for (let i = 0; i <= segs; i++) {
          const a = Math.max(0, i - 1) * 3, b = Math.min(segs, i + 1) * 3, k = i * 3, r = thick(i / segs);
          T.set(spine[b] - spine[a], spine[b + 1] - spine[a + 1], spine[b + 2] - spine[a + 2]);
          if (T.lengthSq() < 1e-8) T.set(0, 1, 0);
          T.normalize();
          N.addScaledVector(T, -N.dot(T));
          if (N.lengthSq() < 1e-6) N.set(T.y, -T.x, .01);
          N.normalize();
          S.crossVectors(T, N);
          for (let j = 0; j < row; j++) {
            const [c, s] = cosines[j], v = (i * row + j) * 3; // j = 0 이 등, 가운데가 배
            for (const [e, x, y, z] of [[0, N.x, S.x, k], [1, N.y, S.y, k + 1], [2, N.z, S.z, k + 2]]) { nor[v + e] = x * c + y * s; pos[v + e] = spine[z] + (x * c * flat + y * s) * r; }
          }
          tops[k] = N.x; tops[k + 1] = N.y; tops[k + 2] = N.z;
        }
        geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
        if (!fin) return;
        for (let i = 0; i <= fin.m; i++) {
          const u = i / fin.m, f = u * segs, a = Math.min(segs - 1, Math.floor(f)), t = f - a, r = thick(u) * flat, high = crest(u) * (i % 2 ? .52 : 1);
          for (let e = 0; e < 3; e++) {
            const p = spine[a * 3 + e] * (1 - t) + spine[a * 3 + 3 + e] * t, q = tops[a * 3 + e] * (1 - t) + tops[a * 3 + 3 + e] * t, lean = spine[a * 3 + e] - spine[a * 3 + 3 + e];
            fin.at[i * 6 + e] = p + q * r * .9;
            fin.at[i * 6 + 3 + e] = p + q * (r + high) + lean * (i % 2 ? 0 : .5) * Math.min(1, high);
          }
        }
        fin.geo.attributes.position.needsUpdate = true;
      }
    };
  }

  root.Props = {
    part, merge, lit, solid, sway, wind, scatter, forest, box, cyl, cone, ico, ball,
    clump, shade, dice, foliage, pine, broad, birch, bush, leafy, pineLeaf, broadLeaf, birchLeaf, bushLeaf, palmLeaf, palmTree, mireLeaf, mireTree, rock, stem, flower,
    dock, skiff, cabin, lighthouse, sailboat, bridge, dam, bench, campfire, lantern, paperLamp, paperShade, archBridge, pavilion, crystal, gem,
    avatar, PEER_ROD, texture, shared, sprite, tag, bubble, emoji, fish3d, junk3d, fishShadow, shoal, minnow, beacon,
    ROD, rodPoint, rig, palm, limb, cord, grains, drift, flock, birdShape, butterflyShape, duck, heron, seal, snowman, floe, berg, barrel, crate, planks, bendy, dispose
  };
})(this);
