// 사람: 몸·머리·옷 조각을 골라 한 사람으로 합치고(그리기 한 번), 서고 걷고 던지고 감는 몸짓을 만든다.
// 조각과 그림은 assets/people 에 있고 필요한 것만 그때그때 불러온다 (MakeHuman, CC0)
(function (root) {
  'use strict';
  const BASE = 'assets/people/', VER = '?v=17', PI = Math.PI, ROD = 2.5;
  // 그림 한 장(1024)에서 조각마다 쓰는 자리: x, y, 너비, 높이
  const SLOT = { top: [0, 0, 512, 512], bot: [512, 0, 512, 512], body: [0, 512, 512, 512], hair: [512, 512, 256, 256], hat: [768, 512, 256, 256], vest: [512, 768, 256, 256], shoe: [768, 768, 256, 224], glass: [896, 992, 128, 32] };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- 불러오기 ----
  let list = null, listing = null;
  const pieces = new Map(), images = new Map(), pixels = new Map();
  const ready = () => listing || (listing = fetch(BASE + 'list.json' + VER).then(r => { if (!r.ok) throw new Error('people ' + r.status); return r.json(); }).then(d => {
    for (const g of 'mf') for (const cover in d.hide[g]) for (const t in d.hide[g][cover]) d.hide[g][cover][t] = Uint8Array.from(atob(d.hide[g][cover][t]), c => c.charCodeAt(0));
    d.masked = new Set(d.masked);
    d.rest = { m: d.rest.m.map(p => V(...p)), f: d.rest.f.map(p => V(...p)) };
    return (list = d);
  }).catch(e => { listing = null; throw e; }));

  function piece(g, name) {
    const key = g + '/' + name;
    if (!pieces.has(key)) pieces.set(key, fetch(BASE + key + '.bin' + VER).then(r => { if (!r.ok) throw new Error(key + ' ' + r.status); return r.arrayBuffer(); }).then(b => {
      const [n, ...count] = list.parts[g][name];
      let at = 0;
      const take = (T, len) => { const a = new T(b, at, len); at += len * T.BYTES_PER_ELEMENT; return a; };
      return { n, pos: take(Int16Array, n * 3), uv: take(Uint16Array, n * 2), idx: count.map(c => take(Uint16Array, c)), nor: take(Int8Array, n * 3), bone: take(Uint8Array, n * 4), wei: take(Uint8Array, n * 4) };
    }).catch(e => { pieces.delete(key); throw e; }));
    return pieces.get(key);
  }
  function image(name) {
    if (!images.has(name)) images.set(name, new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => { images.delete(name); no(new Error('그림 ' + name)); };
      i.src = BASE + 'tex/' + name + '.webp' + VER;
    }));
    return images.get(name);
  }
  // 그림을 정한 크기의 점들로. 자주 쓰는 것은 잠시 갖고 있는다
  let paper = null;
  async function dots(name, w, h) {
    const key = name + w + 'x' + h, had = pixels.get(key);
    if (had) { pixels.delete(key); pixels.set(key, had); return had; }
    const img = await image(name);
    if (!paper) { paper = document.createElement('canvas'); paper.g = paper.getContext('2d', { willReadFrequently: true }); }
    if (paper.width < w || paper.height < h) { paper.width = Math.max(paper.width, w); paper.height = Math.max(paper.height, h); }
    paper.g.clearRect(0, 0, w, h);
    paper.g.drawImage(img, 0, 0, w, h);
    const d = paper.g.getImageData(0, 0, w, h).data;
    pixels.set(key, d);
    if (pixels.size > 26) pixels.delete(pixels.keys().next().value);
    return d;
  }

  // ---- 합치기 ----
  // look: Look.dress() 가 내놓은 것 { g, skin: 그림 이름, tone, brow, hair: [조각, 색], top: [조각, 색], ... }
  const hexOf = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255); };
  async function weld(look, size) {
    await ready();
    const g = look.g, hide = list.hide[g], worn = ['body', 'hair', 'hat', 'glass', 'top', 'vest', 'bot', 'shoe'].map(slot => ({ slot, id: slot === 'body' ? 'body' : look[slot] && look[slot][0], tint: slot !== 'body' && look[slot] && look[slot][1] })).filter(w => w.id && list.parts[g][w.id]);
    const parts = await Promise.all(worn.map(w => piece(g, w.id))), k = size / 1024, total = parts.reduce((a, p) => a + p.n, 0);
    const pos = new Float32Array(total * 3), nor = new Int8Array(total * 3), uv = new Float32Array(total * 2), bone = new Uint8Array(total * 4), wei = new Uint8Array(total * 4), idx = [[], [], []];
    let base = 0;
    worn.forEach((w, i) => {
      const p = parts[i], [sx, sy, sw, sh] = SLOT[w.slot], covers = worn.map(o => hide[o.id] && hide[o.id][w.id]).filter(Boolean);
      const gone = v => { for (const m of covers) if (m[v >> 3] >> (v & 7) & 1) return true; return false; };
      for (let j = 0; j < p.n * 3; j++) { pos[base * 3 + j] = p.pos[j] / 10000; nor[base * 3 + j] = p.nor[j]; }
      for (let j = 0; j < p.n; j++) { uv[(base + j) * 2] = (sx + p.uv[j * 2] / 65535 * sw) / 1024; uv[(base + j) * 2 + 1] = (sy + p.uv[j * 2 + 1] / 65535 * sh) / 1024; }
      bone.set(p.bone, base * 4); wei.set(p.wei, base * 4);
      const off = covers.length ? Uint8Array.from({ length: p.n }, (_, v) => gone(v) ? 1 : 0) : null;
      for (let l = 0; l < 3; l++) {
        const a = p.idx[Math.min(l, p.idx.length - 1)], out = idx[l];
        const most = w.slot === 'hair' ? 1 : 3; // 모자 위로 머리카락 끝이 삐져나오지 않게 머리는 한 점만 가려져도 뺀다
        for (let j = 0; j < a.length; j += 3) if (!off || off[a[j]] + off[a[j + 1]] + off[a[j + 2]] < most) out.push(base + a[j], base + a[j + 1], base + a[j + 2]);
      }
      base += p.n;
    });
    // 그림 한 장
    const out = new Uint8Array(size * size * 4).fill(255);
    for (const w of worn) {
      const [sx, sy, sw, sh] = SLOT[w.slot].map(v => Math.round(v * k)), t = w.tint ? hexOf(w.tint) : null;
      const d = await dots(w.slot === 'body' ? look.skin : w.id, sw, sh), m = t && list.masked.has(w.id) ? await dots(w.id + '-m', sw, sh) : null;
      const lay = w.slot === 'body' ? await dots('hairline-' + g, sw, Math.round(sh * 288 / 512)) : null, tone = look.tone, hair = look.hair ? hexOf(look.hair[1]) : [.2, .15, .12], brow = look.brow, line = Math.round(sh * 288 / 512), ex = sw * 394 / 512, ey = sh * 414 / 512, bald = !look.hair || !look.hair[0], strand = w.slot === 'hair';
      for (let y = 0; y < sh; y++) for (let x = 0, i = y * sw * 4, o = ((sy + y) * size + sx) * 4; x < sw; x++, i += 4, o += 4) {
        let r = d[i], gg = d[i + 1], b = d[i + 2], a = d[i + 3];
        if (lay) {
          if (x < ex || y < ey) { r *= tone[0]; gg *= tone[1]; b *= tone[2]; } // 눈동자는 살빛으로 물들이지 않는다
          if (y < line) {
            const s = bald ? lay[i + 2] / 255 * .22 : lay[i + 2] / 255 * .9, e = lay[i + brow] / 255 * .82;
            for (const q of [s, e]) if (q > .004) { r += (hair[0] * 150 - r) * q; gg += (hair[1] * 150 - gg) * q; b += (hair[2] * 150 - b) * q; }
          }
        } else if (t) {
          const q = m ? m[i] / 255 : 1, u = strand ? 1.9 : 1;
          if (strand && a < 12) { r = gg = b = 128; }
          r *= 1 + (t[0] * u - 1) * q; gg *= 1 + (t[1] * u - 1) * q; b *= 1 + (t[2] * u - 1) * q;
        }
        out[o] = r > 255 ? 255 : r; out[o + 1] = gg > 255 ? 255 : gg; out[o + 2] = b > 255 ? 255 : b; out[o + 3] = a;
      }
    }
    const tex = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    const at = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3, true), uv: new THREE.BufferAttribute(uv, 2), skinIndex: new THREE.BufferAttribute(bone, 4), skinWeight: new THREE.BufferAttribute(wei, 4, true) };
    const geos = idx.map(i => { const q = new THREE.BufferGeometry(); for (const n in at) q.setAttribute(n, at[n]); q.setIndex(new THREE.BufferAttribute(total < 65536 ? Uint16Array.from(i) : Uint32Array.from(i), 1)); q.boundingSphere = new THREE.Sphere(V(0, .95, 0), 1.5); return q; });
    return { geos, tex };
  }

  // ---- 재질: 점마다 빛을 계산하고, 그림의 투명값을 윤기로 쓴다. 살은 빛이 스며들어 그늘 끝이 붉다 ----
  function skin(map) {
    const m = new THREE.MeshPhongMaterial({ map, side: THREE.DoubleSide, skinning: true, specular: 0xffffff, shininess: 20 });
    m.uniforms_ = { uFade: { value: 1 } };
    m.onBeforeCompile = s => {
      s.uniforms.uFade = m.uniforms_.uFade;
      const lights = THREE.ShaderChunk.lights_phong_pars_fragment.replace(/float dotNL = saturate\( dot\( geometry\.normal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/, `float rawNL = dot( geometry.normal, directLight.direction ), dotNL = mix( saturate( rawNL ), saturate( ( rawNL + .3 ) / 1.3 ), fleshy );
        vec3 irradiance = dotNL * directLight.color + fleshy * vec3( .11, .025, .012 ) * smoothstep( -.32, .05, rawNL ) * ( 1. - smoothstep( .05, .45, rawNL ) ) * directLight.color;`);
      s.fragmentShader = 'uniform float uFade;\nfloat fleshy = 0., gloss = 0.;\n' + s.fragmentShader
        .replace('#include <lights_phong_pars_fragment>', lights)
        .replace('#include <map_fragment>', `
          float grit = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
          if ( uFade < .995 && uFade <= grit ) discard;
          vec4 texel = texture2D( map, vUv );
          if ( vUv.x > .5 && vUv.x < .75 && vUv.y > .5 && vUv.y < .75 ) { if ( texel.a < .42 ) discard; gloss = .42; }
          else gloss = clamp( ( 1. - texel.a ) * 2., 0., 1. );
          fleshy = step( vUv.x, .5 ) * step( .5, vUv.y );
          if ( fleshy > .5 ) { gloss = .2; if ( vUv.x > .38 && vUv.y > .905 ) { gloss = .95; fleshy = 0.; } }
          diffuseColor.rgb *= texel.rgb;`)
        .replace('#include <specularmap_fragment>', 'float specularStrength = .012 + gloss * gloss * .55;')
        .replace('#include <lights_phong_fragment>', THREE.ShaderChunk.lights_phong_fragment.replace('material.specularShininess = shininess;', 'material.specularShininess = mix( 7., 95., gloss * gloss );'))
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          float rimK = pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 4. );
          reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * rimK * ( .55 + gloss );`);
    };
    m.customProgramCacheKey = () => 'people';
    return m;
  }

  // ---- 뼈 ----
  // 기본 자세에서 모든 뼈의 방향은 똑바르다. 그래서 몸 기준의 방향만 정하면 된다
  const B = {}, Z = V(0, 0, 1), BIG = V(1.07, 1.07, 1.07); // 멀리서도 표정이 보이게 머리를 조금 키운다
  const t1 = V(), t2 = V(), t3 = V(), t4 = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  // 앞 a, 위 b 로 세운 방향
  const frame = (a, b, out) => { const x = t1.copy(a).normalize(), z = t2.crossVectors(x, b).normalize(), y = t3.crossVectors(z, x); m1.makeBasis(x, y, z); return out.setFromRotationMatrix(m1); };
  const between = (a, b, c, d, out) => { frame(a, b, q1); frame(c, d, q2); return out.copy(q2).multiply(q1.invert()); };

  class Rig {
    constructor(g) {
      list.bones.forEach((n, i) => { B[n] = i; });
      this.rest = list.rest[g];
      this.parent = list.parent;
      this.q = list.bones.map(() => new THREE.Quaternion());
      this.p = this.rest.map(p => p.clone());
      const r = this.rest, s = this.side = {};
      for (const k of 'LR') {
        const S = r[B['uarm' + k]], E = r[B['farm' + k]], H = r[B['hand' + k]], f = r[B['finA' + k]].clone().sub(H).normalize(), th = r[B['thuB' + k]].clone().sub(H).normalize(), palm = V().crossVectors(f, th).multiplyScalar(k === 'L' ? 1 : -1).normalize();
        const up = E.clone().sub(S), fore = H.clone().sub(E), bend = V().crossVectors(fore, up).normalize(), T = r[B['thigh' + k]], K = r[B['shin' + k]], A = r[B['foot' + k]], th2 = K.clone().sub(T), sh = A.clone().sub(K);
        s[k] = { S, E, H, up, fore, bend, f, palm, la: up.length(), lb: fore.length(), thigh: th2, shin: sh, lt: th2.length(), ls: sh.length(), knee: V(k === 'L' ? 1 : -1, 0, 0).crossVectors(th2.clone().add(sh), Z).normalize(), ankle: A };
      }
      this.leg = s.L.lt + s.L.ls;
      this.high = r[B.head].y + .165;
    }
    // 부모를 따라 자리를 정하고, 몸 기준 방향 q 를 적는다
    set(i, q) { const u = this.parent[i]; if (u >= 0) this.p[i].copy(this.rest[i]).sub(this.rest[u]).applyQuaternion(this.q[u]).add(this.p[u]); this.q[i].copy(q); }
    follow(i) { this.set(i, this.q[this.parent[i]]); }
    // 두 마디 뼈를 목표에 닿게. pole 쪽으로 굽는다
    reach(k, a, b, target, pole, la, lb, up, low, bend) {
      const s = this.p[a], d = t4.copy(target).sub(s); let len = d.length();
      const most = (la + lb) * .9985; if (len > most) { d.multiplyScalar(most / len); len = most; }
      const least = Math.abs(la - lb) + .02; if (len < least) { d.multiplyScalar(least / Math.max(len, 1e-5)); len = least; }
      const dir = d.clone().normalize(), n = V().crossVectors(dir, pole).normalize(), side = V().crossVectors(n, dir).normalize(), c = clamp((la * la + len * len - lb * lb) / (2 * la * len), -1, 1), mid = dir.clone().multiplyScalar(la * c).addScaledVector(side, la * Math.sqrt(1 - c * c)), end = d.clone();
      between(up, bend, mid, n, this.q[a]);
      this.p[b].copy(s).add(mid);
      between(low, bend, end.sub(mid), n, this.q[b]);
      return end.normalize();
    }
  }

  // ---- 몸짓 ----
  // 걸음: 발이 땅에 붙어 있는 동안은 뒤로 밀리고, 뜨면 앞으로 넘어온다
  function step(ph, run) {
    const stay = mix(.62, .38, run), u = ((ph % 1) + 1) % 1;
    if (u < stay) { const t = u / stay; return { z: .5 - t, y: 0, tilt: t < .16 ? mix(.32, 0, t / .16) * (1 - run * .6) : t > .62 ? -mix(0, .75, smooth(.62, 1, t)) : 0, lift: t > .62 ? smooth(.62, 1, t) * .5 : 0 }; }
    const t = (u - stay) / (1 - stay);
    return { z: -.5 + smooth(0, 1, t), y: Math.sin(t * PI) * mix(.09, .24, run) + (1 - t) * .02, tilt: t < .5 ? -mix(.75, .1, t * 2) : mix(.1, .32, t * 2 - 1), lift: 0 };
  }
  const WAYS = { // 오른손 자리(몸 기준, 키에 비례), 낚싯대 방향, 손가락 방향, 왼손이 하는 일, 숙임, 어깨 돌림
    idle: { grip: [-.185, .56, .185], rod: [-.07, .86, .50], fin: [.62, -.1, .75], left: 0, lean: .01, twist: 0 },
    walk: { grip: [-.195, .55, .20], rod: [-.12, .74, .66], fin: [.5, -.1, .85], left: 0, lean: .05, twist: 0 },
    wait: { grip: [-.075, .572, .15], rod: [-.02, .44, .90], fin: [.85, -.3, .3], left: 2, lean: .05, twist: -.10 },
    reel: { grip: [-.055, .588, .135], rod: [-.09, .74, .66], fin: [.85, -.3, .3], left: 2, lean: -.10, twist: -.08 },
    back: { grip: [-.15, .90, -.01], rod: [-.22, .42, -.88], fin: [.5, .75, .4], left: 3, lean: -.12, twist: -.42 },
    fling: { grip: [-.09, .80, .27], rod: [.02, .22, .97], fin: [.75, -.2, .5], left: 3, lean: .17, twist: .16 },
    show: { grip: [-.20, .655, .215], rod: [-.05, 1, .02], fin: [.55, .1, .8], left: 4, lean: -.05, twist: 0 },
    row: { grip: [-.12, .56, .20], rod: [-.08, .62, .78], fin: [.8, -.2, .5], left: 5, lean: .06, twist: 0 }
  };

  let blobTex = null;
  function blob() {
    if (!blobTex) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      c.width = c.height = 64;
      r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(.55, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      blobTex = new THREE.CanvasTexture(c);
      blobTex.keep = true;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .8), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: .8 }));
    m.rotation.x = -PI / 2;
    m.position.y = .015;
    m.renderOrder = 1;
    return m;
  }

  // 한 번에 하나씩 만든다. 여럿이 한꺼번에 들어와도 화면이 멈칫하지 않게
  let queue = Promise.resolve();
  const later = job => { const p = queue.then(() => new Promise(ok => setTimeout(ok, 0))).then(job); queue = p.catch(() => {}); return p; };

  class Person {
    constructor(look, { size = 1024, shadow = true } = {}) {
      this.group = new THREE.Group();
      this.size = size;
      this.shadow = shadow;
      this.level = -1;
      this.fade = 0;       // 다 불러오면 서서히 나타난다
      this.see = 1;
      this.time = Math.random() * 50;
      this.stride = Math.random();
      this.now = { grip: V(-.235, .555, .175), rod: V(0, .8, .6), fin: V(.5, 0, .8), left: V(.2, .5, .1), lean: 0, twist: 0, sit: 0, go: 0, run: 0, bend: 0, face: V(0, 0, 1), curl: .35, free: 1, hips: 0, wave: 0 };
      this.high = 1.79;
      this.dress(look);
    }
    dress(look) {
      const key = JSON.stringify([look, this.size]);
      if (key === this.key) return this.done;
      this.key = key;
      if (!this.rod || this.pole !== look.pole) { // 낚싯대는 바로 바꿔 쥔다
        const old = this.rod;
        this.pole = look.pole;
        this.rod = Props.peerRod(look.pole);
        this.rod.visible = !!this.mesh;
        this.group.add(this.rod);
        if (old) Props.dispose(old);
      }
      return (this.done = later(async () => {
        if (this.gone || this.key !== key) return;
        const w = await weld(look, this.size);
        if (this.gone || this.key !== key) { w.geos.forEach(g => g.dispose()); w.tex.dispose(); return; }
        const old = this.mesh, m = new THREE.SkinnedMesh(w.geos[0], skin(w.tex)), bones = list.bones.map(() => new THREE.Bone());
        this.rig = new Rig(look.g);
        this.high = this.rig.high;
        m.bindMode = 'detached';
        m.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
        m.skeleton.update = function () { if (this.boneTexture) this.boneTexture.needsUpdate = true; };
        m.castShadow = this.shadow;
        m.receiveShadow = this.shadow;
        this.geos = w.geos;
        this.mesh = m;
        this.level = 0;
        if (this.last) this.pose(...this.last);
        this.group.add(m);
        if (old) this.drop(old);
        this.rod.visible = true;
      }).catch(e => { if (this.key === key) this.key = ''; console.warn('사람 그림을 못 불러왔어', e); }));
    }
    drop(m) { this.group.remove(m); (m.geos || []).forEach(g => g.dispose()); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); if (m.skeleton.boneTexture) m.skeleton.boneTexture.dispose(); }
    dispose() { this.gone = true; if (this.mesh) { this.geos.forEach(g => g.dispose()); this.drop(this.mesh); this.mesh = null; } }
    // 멀수록 단순하게
    detail(far, k = 1) {
      if (!this.mesh) return;
      const l = far > 26 * k ? 2 : far > 9 * k ? 1 : 0;
      if (l !== this.level) { this.level = l; this.mesh.geometry = this.geos[l]; }
    }
    // 낚싯대 끝(몸 기준이 아니라 세상 기준)
    tip(out) { this.group.updateMatrixWorld(); const b = this.now.bend; return this.rod.localToWorld(out.set(0, ROD * (1 - b * b * .16), b * ROD * .42)); }

    // s: { act, speed, sit, at: 볼 곳(몸 기준) 또는 null, emote, crank, strain, side }
    pose(dt, s) {
      this.last = [0, s];
      this.fade = Math.min(1, this.fade + dt * 2.2);
      if (!this.rig) return;
      this.time += dt;
      const R = this.rig, n = this.now, T = this.time, w = WAYS[s.act] || WAYS.idle, H = R.high, fast = s.act === 'fling' ? 26 : s.act === 'back' ? 13 : 7, k = 1 - Math.exp(-dt * fast), k2 = 1 - Math.exp(-dt * 6), near = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
      const speed = s.sit ? 0 : s.speed || 0, go = smooth(.12, .7, speed), run = smooth(1.9, 3.6, speed);
      n.go = near(n.go, go, 9); n.run = near(n.run, run, 6); n.sit = near(n.sit, s.sit ? 1 : 0, 6);
      const pace = mix(.92, 1.42, clamp(speed / 3.6, 0, 1)); // 1초에 도는 걸음 수(두 발)
      this.stride += dt * pace * (n.go > .02 ? 1 : 0);
      const ph = this.stride, long = clamp(speed / Math.max(.2, pace) * mix(.62, .38, n.run), 0, 1.0) * n.go;
      const em = s.emote, et = s.emoteT || 0, breath = Math.sin(T * 1.55), sway = Math.sin(T * .47) * .5 + Math.sin(T * .31 + 2) * .5;

      // 골반: 걸을 때는 위아래로, 서 있을 때는 무게를 이쪽저쪽으로
      const drop = n.go * mix(.028, .075, n.run) + (s.act === 'reel' ? .05 : 0) + (em === 'party' ? Math.abs(Math.sin(et * 7)) * -.06 : 0), bob = n.go * Math.cos(ph * 4 * PI) * mix(-.018, .035, n.run);
      const seat = R.rest[B.thighL].y - .30; // 배의 널에 앉는 높이
      const hipY = -drop + bob - n.sit * seat, hipX = (n.go * Math.sin(ph * 2 * PI) * .018 + (1 - n.go) * sway * .022) * (1 - n.sit), hipZ = s.act === 'reel' ? -.06 : 0;
      const root0 = R.p[0].copy(R.rest[0]); root0.x += hipX; root0.y += hipY; root0.z += n.hips = near(n.hips, hipZ, 5);
      n.lean = near(n.lean, w.lean + n.run * .10 + (s.strain || 0) * -.10 + (em === 'laugh' ? -.10 + Math.sin(et * 16) * .025 : em === 'cry' ? .20 + Math.sin(et * 11) * .012 : em === 'hi' ? .02 : 0), s.act === 'fling' ? 18 : 7);
      n.twist = near(n.twist, w.twist, s.act === 'fling' ? 20 : 8);
      const swing = n.go * Math.sin(ph * 2 * PI);
      const e = new THREE.Euler(), q = new THREE.Quaternion(), turn = (x, y, z) => q.setFromEuler(e.set(x, y, z, 'YXZ')).clone();
      R.q[0].copy(turn(n.lean * .25 - n.sit * .16, swing * -.10 + n.twist * .15, hipX * .9 - n.go * Math.sin(ph * 2 * PI) * .03));
      const spine = turn(n.lean * .7 + n.sit * .06 + breath * .004, swing * .02 + n.twist * .6, -hipX * 1.1), chest = turn(n.lean + n.sit * .10 + breath * .012, swing * .14 + n.twist, -hipX * .6);
      R.set(B.spine, spine); R.set(B.chest, chest);
      // 고개: 볼 곳이 있으면 그쪽, 없으면 천천히 둘러본다
      const look = s.at ? t1.copy(s.at).sub(R.p[B.chest]).add(V(0, -.42, 0)) : t1.set(Math.sin(T * .23) * .5 + Math.sin(T * .11 + 1) * .5, Math.sin(T * .17) * .1 - .05, 1.4);
      const yaw = clamp(Math.atan2(look.x, Math.max(.05, look.z)), -1.15, 1.15), pit = clamp(-Math.atan2(look.y, Math.hypot(look.x, look.z)), -.5, .62);
      n.headY = near(n.headY || 0, em ? yaw * .4 : yaw, 3.6); n.headX = near(n.headX || 0, em === 'laugh' ? -.3 : em === 'cry' ? .5 : pit, 3.6);
      R.set(B.neck, turn(n.headX * .4 + n.lean * .3, n.headY * .4 + swing * .03, 0)); R.set(B.head, turn(n.headX, n.headY, sway * .02));

      // 다리
      for (const [c, o] of [['L', 0], ['R', .5]]) {
        const L = R.side[c], sgn = c === 'L' ? 1 : -1, w0 = step(ph + o, n.run), thigh = B['thigh' + c], shin = B['shin' + c], foot = B['foot' + c], toe = B['toe' + c], ank = L.ankle;
        R.p[thigh].copy(R.rest[thigh]).sub(R.rest[0]).applyQuaternion(R.q[0]).add(R.p[0]);
        const wide = mix(1, .62, n.go), stand = V(ank.x * wide - sgn * .015 * (1 - n.go), ank.y, ank.z + (c === 'L' ? .05 : -.06) * (1 - n.go) * (s.act === 'idle' ? 1 : 1.9)), lift = w0.lift * n.go * .13;
        const aim = stand.clone(); aim.z += w0.z * long * 2 * .5 / .5 * .62; aim.y += w0.y * n.go * clamp(.35 + long, 0, 1.15) + lift;
        aim.lerp(V(sgn * .135, ank.y, .50 + (c === 'L' ? .06 : 0)), n.sit);
        R.reach(c, thigh, shin, aim, V(sgn * mix(.16, .1, n.go), 0, 1), L.lt, L.ls, L.thigh, L.shin, L.knee);
        const f = turn(-w0.tilt * n.go, sgn * mix(.20, .04, n.go), 0);
        R.set(foot, f); R.set(toe, w0.lift ? turn(-w0.tilt * n.go * .25, sgn * .1, 0) : f);
      }

      // 오른손: 낚싯대
      const lift = em === 'party' ? .28 + Math.sin(et * 14) * .03 : 0, reelBeat = s.act === 'reel' ? Math.sin(T * 3.1) : 0;
      t2.set(...w.grip).multiplyScalar(H); t2.y += lift * .5 + reelBeat * .03 - n.sit * seat; if (s.act === 'idle' || s.act === 'walk') { t2.z += Math.sin(ph * 2 * PI) * .035 * n.go; t2.y += breath * .003 + Math.abs(swing) * .012; }
      n.grip.lerp(t2, k);
      t2.set(...w.rod); if (s.act === 'reel') t2.y += reelBeat * .16; if (s.act === 'wait') t2.y += Math.sin(T * .9) * .012; t2.x += (s.side || 0) * .3; n.rod.lerp(t2.normalize(), k).normalize();
      n.fin.lerp(t2.set(...w.fin), k);
      for (const c of 'RL') { const i = B['clav' + c], up = (c === 'R' ? s.act === 'back' ? .22 : lift * .5 : em === 'party' || em === 'hi' ? .16 : 0) + breath * .006 + (em === 'laugh' ? Math.abs(Math.sin(et * 16)) * .08 : 0); R.set(i, chest.clone().multiply(turn(0, 0, (c === 'L' ? 1 : -1) * (up - .075)))); R.p[B['uarm' + c]].copy(R.rest[B['uarm' + c]]).sub(R.rest[i]).applyQuaternion(R.q[i]).add(R.p[i]); }
      const d = n.rod, fR = V().copy(n.fin).addScaledVector(d, -n.fin.dot(d)).normalize(), pR = V().crossVectors(fR, d).negate();
      const showing = s.act === 'show', rodAt = n.grip.clone();
      if (showing) { // 물고기를 두 손으로 받쳐 든다. 낚싯대는 어깨에 기대 둔다
        const half = clamp((s.size || .5) * .26, .1, .30);
        t2.set(-half, H * .665 + breath * .004, .40); n.showR = (n.showR || n.grip.clone()).lerp(t2, k2); R.reach('R', B.uarmR, B.farmR, V().copy(n.showR).add(V(-.055, .0, -.075)), V(-.5, -.8, -.3), R.side.R.la, R.side.R.lb, R.side.R.up, R.side.R.fore, R.side.R.bend);
        this.hand('R', V(.55, .05, .8), V(0, 1, .05), .35);
      } else {
        n.showR = null;
        const wrist = n.grip.clone().addScaledVector(fR, -.078).addScaledVector(pR, -.03);
        R.reach('R', B.uarmR, B.farmR, wrist, V(-.62, -.55, -.62), R.side.R.la, R.side.R.lb, R.side.R.up, R.side.R.fore, R.side.R.bend);
        this.hand('R', fR, pR, 1);
      }
      // 낚싯대
      if (showing) { t2.set(-.27, .30, .10); d.lerp(t3.set(.05, 1, -.03).normalize(), k2).normalize(); rodAt.copy(t2); n.lay = near(n.lay || 0, 1, 6); } else n.lay = near(n.lay || 0, 0, 9);
      const down = V(0, -1, 0).addScaledVector(d, d.y); if (down.lengthSq() < .01) down.set(0, 0, 1); down.normalize();
      if (Math.abs(d.y) > .75) down.lerp(V(.25, -.1, 1).addScaledVector(d, -(d.x * .25 - d.y * .1 + d.z)).normalize(), smooth(.75, .98, Math.abs(d.y)) * (d.z < -.3 ? 0 : 1)).normalize();
      m1.makeBasis(t2.crossVectors(d, down).normalize(), d, down); this.rod.quaternion.setFromRotationMatrix(m1); this.rod.position.copy(rodAt);
      n.bend = near(n.bend, s.act === 'reel' ? .42 + (s.strain || 0) * .5 + reelBeat * .08 : s.act === 'back' ? -.18 : s.act === 'fling' ? -.25 : s.act === 'wait' ? .05 : 0, s.act === 'fling' ? 24 : 9);
      this.rod.userData.bend.value = n.bend;
      if (s.act === 'reel') this.crank = (this.crank || 0) + dt * (s.crank || 13);
      this.rod.userData.spin(this.crank || 0);

      // 왼손
      const S = R.p[B.uarmL], swingL = -Math.sin(ph * 2 * PI) * n.go, aim = V(), fin = V(), pal = V(), pole = V(.55, -.35, -.75);
      let curl = .3, mode = w.left;
      if (em === 'hi') { aim.set(.33 + Math.sin(et * 9) * .06, H * .945, .16); fin.set(Math.sin(et * 9) * .38, 1, .05); pal.set(0, 0, 1); pole.set(.8, -.8, -.1); curl = .05; mode = -1; }
      else if (em === 'good') { aim.set(.17, H * .73, .37); fin.set(-.75, .1, .55); pal.set(-.5, -.15, -.8); pole.set(.8, -.6, -.2); curl = 1; mode = -1; this.thumb = 1; }
      else if (em === 'party') { aim.set(.27 + Math.sin(et * 14) * .02, H * 1.05, .10); fin.set(.1, 1, .1); pal.set(0, 0, 1); pole.set(.9, -.3, .1); curl = 1; mode = -1; }
      else if (em === 'laugh') { aim.set(.06, H * .60, .20); fin.set(-.9, -.1, .3); pal.set(-.2, .1, -1); pole.set(.8, -.5, .2); curl = .25; mode = -1; }
      else if (em === 'cry') { aim.set(.075, H * .845, .20).applyQuaternion(q.setFromEuler(e.set(.18, 0, 0))); fin.set(-.35, .9, .1); pal.set(-.1, -.1, -1); pole.set(.7, -.8, .2); curl = .45; mode = -1; }
      else if (mode === 1) { aim.copy(rodAt).addScaledVector(d, .215).addScaledVector(down, .012); fin.set(-.8, .1, .35); }
      else if (mode === 2) { const a = this.crank || 0; aim.copy(rodAt).addScaledVector(d, .015 + Math.cos(a) * .052).addScaledVector(down, .085 + Math.sin(a) * .052).add(V(.105, 0, 0)); fin.set(-.75, -.15, .6); }
      else if (mode === 3) { aim.copy(rodAt).addScaledVector(d, -.20); fin.set(-.6, .2, .65); }
      else if (mode === 4) { const half = clamp((s.size || .5) * .26, .1, .30); aim.set(half + .055, H * .665 + breath * .004, .325); fin.set(-.55, .05, .8); pal.set(0, 1, .05); pole.set(.5, -.8, -.3); curl = .35; }
      else if (mode === 5) { aim.set(.2, .46, .26); fin.set(-.35, -.2, .9); pal.set(-.1, -1, -.1); curl = .3; }
      else { aim.set(S.x + .05 + n.run * -.03, S.y - .485 + n.run * .17 + Math.abs(swingL) * .02, S.z + .05 + swingL * mix(.16, .30, n.run) + n.run * .10); fin.set(-.05, -1, .12 + swingL * .3 + n.run * .9); pal.set(-1, -.05, -.18); pole.set(.35, -.1, -1); curl = mix(.32, .7, n.run); if (n.sit > .5) { aim.set(.17, .50, .30); fin.set(-.2, -.25, .95); pal.set(0, -1, -.15); pole.set(.8, -.4, -.3); } }
      if (mode >= 1 && mode <= 3) { // 낚싯대나 손잡이를 쥔 손
        const g2 = fin.addScaledVector(d, -fin.dot(d)).normalize(); pal.crossVectors(g2, d); aim.addScaledVector(g2, -.076).addScaledVector(pal, -.03); curl = .95;
      }
      n.left.lerp(aim, mode === 2 ? Math.min(1, k * 2.2) : k); n.finL = (n.finL || fin.clone()).lerp(fin, k); n.palL = (n.palL || pal.clone()).lerp(pal, k); n.poleL = (n.poleL || pole.clone()).lerp(pole, k2); n.curl = near(n.curl, curl, 9);
      R.reach('L', B.uarmL, B.farmL, n.left, n.poleL, R.side.L.la, R.side.L.lb, R.side.L.up, R.side.L.fore, R.side.L.bend);
      this.hand('L', n.finL, n.palL, n.curl, em === 'good');
      this.write();
      this.mesh.material.uniforms_.uFade.value = this.fade * this.see;
    }

    // 손: 손가락 방향 f, 손바닥 방향 p, 쥐는 정도
    hand(c, f, p, curl, thumb) {
      const R = this.rig, L = R.side[c], i = B['hand' + c], fore = B['farm' + c], sgn = c === 'L' ? 1 : -1;
      R.p[i].copy(R.rest[i]).sub(R.rest[fore]).applyQuaternion(R.q[fore]).add(R.p[fore]);
      const up = V().copy(p).addScaledVector(V().copy(f).normalize(), -V().copy(f).normalize().dot(p));
      between(L.f, L.palm, f, up, R.q[i]);
      // 손목이 꺾인 만큼 아래팔도 절반 돌아간다
      const ax = V().copy(R.p[i]).sub(R.p[fore]).normalize(), rel = q1.copy(R.q[i]).multiply(q2.copy(R.q[fore]).invert()).clone(), dot = rel.x * ax.x + rel.y * ax.y + rel.z * ax.z, twist = new THREE.Quaternion(ax.x * dot, ax.y * dot, ax.z * dot, rel.w).normalize(); if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
      R.q[fore].premultiply(new THREE.Quaternion().slerp(twist, .5));
      const bend = V().crossVectors(L.f, L.palm).normalize(), A = B['finA' + c], C = B['finB' + c], t = B['thuA' + c], u = B['thuB' + c], qa = new THREE.Quaternion().setFromAxisAngle(bend, .12 + curl * 1.12), qb = new THREE.Quaternion().setFromAxisAngle(bend, .22 + curl * 2.35);
      R.set(A, R.q[i].clone().multiply(qa)); R.set(C, R.q[i].clone().multiply(qb));
      const op = thumb ? -.35 : curl * .75, qt = new THREE.Quaternion().setFromAxisAngle(L.f, sgn * op).multiply(new THREE.Quaternion().setFromAxisAngle(bend, thumb ? -.35 : curl * .35)), qu = qt.clone().multiply(new THREE.Quaternion().setFromAxisAngle(L.palm, -sgn * (thumb ? -.1 : curl * .5)));
      R.set(t, R.q[i].clone().multiply(qt)); R.set(u, R.q[i].clone().multiply(qu));
    }
    write() {
      const R = this.rig, out = this.mesh.skeleton.boneMatrices, o = t1;
      for (let i = 0; i < R.q.length; i++) {
        m2.makeRotationFromQuaternion(R.q[i]);
        if (i === B.head) m2.scale(BIG);
        o.copy(R.rest[i]).applyMatrix4(m2);
        m2.setPosition(R.p[i].x - o.x, R.p[i].y - o.y, R.p[i].z - o.z);
        m2.toArray(out, i * 16);
      }
    }
  }

  // 자주 보이는 것을 미리 받아 둔다
  const warm = look => ready().then(() => Promise.all([piece(look.g, 'body'), ...['hair', 'hat', 'top', 'bot', 'shoe'].filter(k => look[k] && look[k][0]).flatMap(k => [piece(look.g, look[k][0]), image(look[k][0])]), image(look.skin), image('hairline-' + look.g)])).catch(() => {});

  root.People = { ROD, SLOT, ready, warm, weld, skin, blob, make: (look, opts) => new Person(look, opts), get list() { return list; } };
})(this);
