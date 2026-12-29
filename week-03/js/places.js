// 장소마다 다른 발판과 소품. 모두 재료 한 장(Clad)을 입는 조각이라 한 덩어리로 합쳐 한 번에 그린다
(function (root) {
  'use strict';
  const PI = Math.PI, P = Props, LAND = .25, DEEP = -1.9;
  const mix = (a, b, t) => a + (b - a) * t;

  // 풀·나무·돌이 비켜야 하는 자리 [x, z, 반지름]
  const CLEAR = {
    lake: [[-6.5, 3, 2.3], [-9.6, 4.8, 1.2], [10.6, .6, 2]], river: [[-12.6, -.9, 3.6], [-3.6, .5, 1]], reservoir: [[-7, 3.6, 2.4], [-3.2, 1.4, .9]], sea: [[-7.4, 2.4, 1], [-11, 4.4, 2.6], [10.4, .4, 2], [-4.4, 11.4, 3], [-6.4, 7.2, 2.6], [8.8, 5.2, 1.7], [13.2, 8.4, 2.6]],
    blossom: [[-6.4, 3.4, 2.4], [3.9, -1.6, .8], [7.1, -1.6, .8]], glacier: [[-7, 2.6, 2.4], [-3.2, 1.6, .8]], reef: [[-6.6, 2.4, 2.4], [-13.4, 2.4, 3]], oasis: [[-6.8, 3, 3], [11.6, 1, 1.6]],
    volcano: [[-7, 3, 2.6], [-3.4, 1.6, .9]], swamp: [[-6.8, 2.6, 1.8], [-10.4, -1.4, 1.6]], cave: [[-6.6, 2.4, 2], [2.4, 4, 1.2]], temple: [[-6.6, 2.6, 1.6], [9.4, .4, 1.4]], wreck: [[-6.5, 3, 2], [10.4, .4, 2], [-5.4, 8.8, 2.7], [12.2, 7.4, 3.2], [8.2, 4.2, 1.3]], cloud: [[-6.6, 2.6, 1.6]]
  };

  // ---- 조각 만들기 ----
  function smoothen(g) { // 같은 자리의 꼭짓점끼리 빛을 고르게 한다
    const a = g.attributes.position.array, sum = new Map(), key = i => `${a[i].toFixed(3)},${a[i + 1].toFixed(3)},${a[i + 2].toFixed(3)}`, n = new Float32Array(a.length);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < a.length; i += 9) {
      A.fromArray(a, i); B.fromArray(a, i + 3).sub(A); C.fromArray(a, i + 6).sub(A); B.cross(C);
      for (let k = 0; k < 9; k += 3) { const q = key(i + k), s = sum.get(q); if (s) s.add(B); else sum.set(q, B.clone()); }
    }
    for (let i = 0; i < a.length; i += 3) C.copy(sum.get(key(i))).normalize().toArray(n, i);
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    return g;
  }
  // 울퉁불퉁한 바위. flat 을 주면 그 높이에서 윗면이 판판하다
  function rockShape(seed, flat, detail = 2) {
    const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2], r = 1 + .2 * Math.sin(x * 2.1 + seed) * Math.cos(z * 1.9 + seed * 1.7) + .13 * Math.sin(y * 3.7 + x * 2.3 + seed * 2.3) + .06 * Math.sin(x * 6.7 + z * 5.9 + seed);
      a[i] = x * r; a[i + 2] = z * r; a[i + 1] = y * r;
      if (flat !== undefined && a[i + 1] > flat) a[i + 1] = flat + (a[i + 1] - flat) * .07;
    }
    return smoothen(g);
  }

  function kit({ rnd, height, low }) {
    const list = [], bright = [], marks = [], S = Clad.SKIN, R = (a, b) => a + rnd() * (b - a), pick = l => l[Math.floor(rnd() * l.length)];
    const put = (skin, color, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const p = P.part(geo, color, x, y, z, rx, ry, rz, sx, sy, sz); p.skin = S[skin]; list.push(p); return p; };
    const box = (skin, color, w, h, d, x, y, z, rx, ry, rz) => put(skin, color, P.box(w, h, d), x, y, z, rx, ry, rz);
    const cyl = (skin, color, rt, rb, h, x, y, z, rx, ry, rz, n = 12) => Object.assign(put(skin, color, P.cyl(rt, rb, h, low ? Math.max(5, n >> 1) : n), x, y, z, rx, ry, rz), { smooth: true });
    const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
    // a 에서 b 까지 뻗은 둥근 막대
    function pole(skin, color, a, b, r0, r1 = r0, n = 8) {
      const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), len = dir.length(), p = { geo: new THREE.CylinderGeometry(r1, r0, len, n), color, skin: S[skin], smooth: true, m: new THREE.Matrix4().compose(from.addScaledVector(dir, .5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), ONE) };
      list.push(p);
      return p;
    }
    // a 에서 b 까지 뻗은 널. 너비는 위아래로, turn 만큼 돌려 눕힌다
    function beam(skin, color, a, b, wide, thick, turn = 0) {
      const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), len = dir.length();
      list.push({ geo: P.box(wide, len, thick), color, skin: S[skin], m: new THREE.Matrix4().compose(from.addScaledVector(dir, .5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn)), ONE) });
    }
    const lathe = (skin, color, prof, x, y, z, s = 1, n = 18) => Object.assign(put(skin, color, new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), low ? 10 : n), x, y, z, 0, 0, 0, s), { smooth: true });
    // 가운데가 처진 밧줄
    const rope = (color, a, b, sag, r = .018) => Object.assign(put('cloth', color, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return new THREE.Vector3(mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)); })), 10, r, 5)), { smooth: true });
    const coil = (color, x, y, z, r = .17) => { for (let i = 0; i < 3; i++) Object.assign(put('cloth', color, new THREE.TorusGeometry(r - i * .012, .021, 5, 18), x + R(-.01, .01), y + .02 + i * .036, z, PI / 2), { smooth: true }); };
    const rock = (skin, color, seed, x, y, z, sx, sy, sz, flat, ry = seed) => Object.assign(put(skin, color, rockShape(seed, flat, low ? 1 : 2), x, y, z, 0, ry, 0, sx, sy, sz), { smooth: true });
    // 밤에 켜지는 것
    const glow = (geo, x, y, z, color = '#ffffff') => { const p = P.part(geo, color, x, y, z); bright.push(p); return p; };
    const mark = (kind, x, y, z, more) => marks.push(Object.assign({ kind, at: new THREE.Vector3(x, y, z) }, more));
    // fn 안에서 만든 것을 통째로 옮긴다
    function at(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) {
      const from = [list.length, bright.length, marks.length], m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
      fn();
      for (let i = from[0]; i < list.length; i++) list[i].m.premultiply(m);
      for (let i = from[1]; i < bright.length; i++) bright[i].m.premultiply(m);
      for (let i = from[2]; i < marks.length; i++) marks[i].at.applyMatrix4(m);
    }
    // 따로 움직이는 덩어리: 안에서 만든 조각을 떼어 준다
    function apart(kind, x, y, z, fn, more) { const n = list.length; fn(); marks.push(Object.assign({ kind, at: new THREE.Vector3(x, y, z), parts: list.splice(n) }, more)); }

    // 널을 가로로 깐 바닥. 말뚝은 every 마다, high(i, 옆) 만큼 바닥 위로 솟는다
    function deck([x0, z0], [x1, z1], half, y, { color = '#8d8070', wide = .165, gap = .014, worn = .6, skin = 'board', beam = '#5f5245', every = 2.1, first = .5, post = .1, high = () => 0, thick = .045 } = {}) {
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, a = Math.atan2(dx, dz), n = Math.floor(L / (wide + gap)), c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const t = (i + .5) * L / n, side = R(-.03, .03) * worn;
        c.set(color).multiplyScalar(R(.84, 1.12));
        box(skin, '#' + c.getHexString(), half * 2 + R(-.06, .08) * worn, thick, wide, x0 + ux * t + uz * side, y - thick / 2 + R(-.005, .005) * worn, z0 + uz * t - ux * side, R(-.012, .012) * worn, a + R(-.014, .014) * worn, R(-.006, .006) * worn);
      }
      for (const s of [-1, 0, 1]) box('log', beam, .08, .13, L, x0 + dx / 2 + uz * s * (half - .16), y - thick - .066, z0 + dz / 2 - ux * s * (half - .16), 0, a);
      let i = 0;
      for (let t = first; every && t < L + .05; t += every, i++) {
        for (const s of [-1, 1]) { const px = x0 + ux * t + uz * s * (half + post * .55), pz = z0 + uz * t - ux * s * (half + post * .55), up = high(i, s); pole('log', beam, [px + R(-.03, .03), DEEP, pz + R(-.03, .03)], [px, y + (up || -.02), pz], post * 1.12, post, 9); }
        box('log', beam, half * 2 + .1, .13, .07, x0 + ux * t, y - .24, z0 + uz * t, 0, a);
      }
    }
    // 모닥불·화톳불의 불꽃 자리
    const fire = (x, y, z, size = 1) => mark('fire', x, y, z, { size });
    const lamp = (x, y, z) => mark('lamp', x, y, z);

    // ---- 낚시꾼의 짐 ----
    const chair = (x, y, z, ry, color) => at(x, y, z, ry, () => {
      for (const s of [-1, 1]) {
        pole('plain', '#3a3e42', [s * .27, 0, .25], [s * .27, .43, -.2], .012); pole('plain', '#3a3e42', [s * .27, 0, -.25], [s * .27, .45, .22], .012); pole('plain', '#3a3e42', [s * .27, .42, -.2], [s * .27, .92, -.36], .012); pole('plain', '#3a3e42', [s * .3, .44, .2], [s * .3, .63, .16], .011);
        box('board', '#7a5c40', .05, .024, .46, s * .3, .64, -.04);
      }
      box('cloth', color, .54, .02, .46, 0, .42, .01, .05); box('cloth', color, .54, .46, .02, 0, .7, -.285, -.3);
    });
    const cooler = (x, y, z, ry, color) => at(x, y, z, ry, () => { box('plain', '#d9d8d2', .62, .32, .4, 0, .17, 0); box('plain', color, .66, .085, .44, 0, .37, 0); box('plain', '#d9d8d2', .2, .03, .06, 0, .425, 0); for (const s of [-1, 1]) box('plain', color, .03, .05, .2, s * .325, .27, 0); });
    const tackle = (x, y, z, ry, color = '#3d5345') => at(x, y, z, ry, () => { box('plain', color, .42, .16, .23, 0, .08, 0); box('plain', '#23292c', .43, .02, .24, 0, .165, 0); box('plain', color, .42, .05, .23, 0, .2, 0); pole('plain', '#23292c', [-.1, .25, 0], [.1, .25, 0], .012); for (const s of [-1, 1]) box('plain', '#b9bbb6', .04, .05, .02, s * .12, .165, .125); });
    const bucket = (x, y, z, color = '#8c9296') => { Object.assign(lathe('rust', color, [[0, .02], [.115, .02], [.15, .28], [.158, .285], [.15, .27], [.112, .05]], x, y, z, 1, 14)); cyl('plain', '#1c2a2e', .143, .143, .01, x, y + .2, z, 0, 0, 0, 14); };
    const net = (x, y, z, ry) => at(x, y, z, ry, () => { pole('plain', '#40484c', [0, .02, 0], [1.05, .05, 0], .014); Object.assign(put('plain', '#9aa0a2', new THREE.TorusGeometry(.24, .012, 5, 20), 1.3, .06, 0, PI / 2), { smooth: true }); Object.assign(put('cloth', '#3d5a50', new THREE.ConeGeometry(.235, .06, 14, 1, true), 1.3, .03, 0, PI), { smooth: true }); });
    // 받침대에 걸친 낚싯대
    const rodRest = (x, y, z, ry, color = '#27414a') => at(x, y, z, ry, () => { for (const [d, h] of [[0, .5], [.95, .68]]) { pole('plain', '#70777a', [0, 0, -d], [0, h, -d], .011); for (const s of [-1, 1]) pole('plain', '#70777a', [0, h, -d], [s * .05, h + .07, -d], .008); } pole('plain', '#2a2320', [0, .46, .45], [0, .6, -.35], .017); pole('plain', color, [0, .6, -.35], [0, 1.15, -3.4], .012, .003); cyl('plain', '#b9bcbd', .045, .045, .05, 0, .5, .12, 0, 0, PI / 2); });
    // 손잡이 달린 등. 유리는 밤에 켜진다
    const lantern = (x, y, z, s = 1) => { at(x, y, z, 0, () => { cyl('plain', '#33383a', .085, .095, .04, 0, .02, 0); cyl('plain', '#33383a', .03, .09, .06, 0, .25, 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; pole('plain', '#33383a', [Math.cos(a) * .078, .03, Math.sin(a) * .078], [Math.cos(a) * .07, .23, Math.sin(a) * .07], .006, .006, 4); } Object.assign(put('plain', '#33383a', new THREE.TorusGeometry(.055, .006, 4, 12, PI), 0, .27, 0), { smooth: true }); glow(P.cyl(.058, .066, .17, 10), 0, .13, 0); }, s); };
    // 기둥 끝에 매단 등
    const lampPost = (x, y, z, ry, high = 2.1, skin = 'log', color = '#5f5245') => { at(x, y, z, ry, () => { pole(skin, color, [0, y < 0 ? DEEP - y : -.3, 0], [0, high, 0], .075, .06); pole(skin, color, [0, high - .16, 0], [.46, high - .06, 0], .035, .03, 6); pole(skin, color, [0, high - .5, 0], [.28, high - .12, 0], .026, .022, 6); lantern(.42, high - .42, 0); }); lamp(x + Math.cos(ry) * .42, y + high - .3, z - Math.sin(ry) * .42); };
    // 통나무 의자, 장작더미, 돌을 두른 모닥불
    const seat = (x, z, ry, len = 1.6) => at(x, LAND, z, ry, () => { cyl('bark', '#6b5744', .2, .21, len, 0, .19, 0, 0, 0, PI / 2, 14); for (const s of [-1, 1]) cyl('log', '#b3946c', .185, .185, .01, s * (len / 2 + .003), .19, 0, 0, 0, PI / 2, 14); box('log', '#a58a66', len - .04, .02, .2, 0, .385, 0); rock('rock', '#8d8a84', x + 2, -len * .32, .02, .2, .16, .12, .13); });
    const woodpile = (x, y, z, ry, wide = 7, rows = 4) => at(x, y, z, ry, () => { for (let j = 0; j < rows; j++) for (let i = 0; i < wide - (j % 2); i++) { const r = R(.068, .088), px = (i - (wide - 1 - j % 2) / 2) * .168; cyl('bark', pick(['#6b5744', '#5d4b3b', '#7a6450']), r, r, .5 + R(-.05, .04), px, .08 + j * .148, R(-.02, .02), PI / 2, 0, 0, 9); cyl('log', '#c0a077', r * .9, r * .9, .008, px, .08 + j * .148, .262, PI / 2, 0, 0, 9); } for (const s of [-1, 1]) pole('log', '#5f5245', [s * (wide * .084 + .06), -.2, 0], [s * (wide * .084 + .06), rows * .15 + .12, 0], .035); });
    const campfire = (x, z, charred = '#2e2925', wood = '#5b4836') => at(x, LAND, z, 0, () => {
      cyl('rock', '#2b2724', .5, .58, .05, 0, .015, 0, 0, 0, 0, 14);
      for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2; rock('rock', pick(['#8a867e', '#77736d', '#9a948a']), i * 1.9, Math.cos(a) * .6, .05, Math.sin(a) * .6, R(.13, .17), R(.1, .14), R(.12, .16)); }
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3; pole(i % 2 ? 'bark' : 'log', i % 2 ? wood : charred, [Math.cos(a) * .42, .05, Math.sin(a) * .42], [Math.cos(a) * -.05, .46, Math.sin(a) * -.05], .055, .042); }
      fire(0, .1, 0, 1); mark('smoke', 0, .9, 0, { big: .5 });
    });
    // 천을 씌운 삼각 천막
    const tent = (x, z, ry, color, w = 2.1, d = 2.5, h = 1.5) => at(x, LAND, z, ry, () => {
      const l = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), dark = '#2b2a28';
      for (const s of [-1, 1]) { box('cloth', color, l + .06, .02, d, s * w / 4, h / 2, 0, 0, 0, -s * a); for (const e of [-1, 1]) rope('#cfc4a8', [s * w / 2 * .5, h * .5, e * d / 2], [s * (w / 2 + .75), .02, e * (d / 2 + .35)], .01, .006); }
      for (const [z0, open] of [[-d / 2, 0], [d / 2 - .3, 1]]) for (let i = 0; i < 9; i++) { const t = (i + .5) / 9 * 2 - 1, tall = h * (1 - Math.abs(t)) - .03; if (tall > .06 && !(open && Math.abs(t) < .34)) box('cloth', open ? color : dark, w / 9 + .005, tall, .015, t * w / 2, tall / 2, z0); }
      box('plain', dark, w * .9, .012, d * .9, 0, .01, 0);
      for (const e of [-1, 1]) pole('plain', '#8a8f90', [0, 0, e * d / 2], [0, h + .06, e * d / 2], .018);
    });
    // 파라솔: 천 여덟 폭
    const parasol = (x, y, z, r, a, b, skin = 'cloth', high = 2.25, tilt = 0) => at(x, y, z, 0, () => {
      pole('plain', skin === 'thatch' ? '#7b6347' : '#c9cbc8', [0, 0, 0], [0, high + .1, 0], skin === 'thatch' ? .05 : .022);
      for (let i = 0; i < 8; i++) { const g = new THREE.CylinderGeometry(.03, r, r * .42, 3, 1, true, i * PI / 4, PI / 4); Object.assign(put(skin, i % 2 ? a : b, g, 0, high - r * .16, 0, tilt), { smooth: true }); Object.assign(put(skin, i % 2 ? a : b, new THREE.CylinderGeometry(r, r * .985, .13, 3, 1, true, i * PI / 4, PI / 4), 0, high - r * .16 - r * .21 - .06, 0, tilt), { smooth: true }); }
      Object.assign(put(skin, '#4a4a44', new THREE.CylinderGeometry(r * .97, .04, r * .4, 16, 1, true), 0, high - r * .18, 0, PI + tilt), { smooth: true });
    });
    const barrel = (x, y, z, color = '#77593c', s = 1, lie = 0) => at(x, y, z, 0, () => { lathe('board', color, [[0, 0], [.27, 0], [.33, .2], [.355, .42], [.33, .64], [.27, .84], [.25, .84], [.25, .8], [0, .8]], 0, 0, 0, 1, 20); for (const [h, r] of [[.08, .3], [.27, .348], [.57, .348], [.76, .3]]) cyl('rust', '#5d5752', r, r, .045, 0, h, 0, 0, 0, 0, 20); }, s, 0, lie);
    const drum = (x, y, z, color, s = 1) => at(x, y, z, 0, () => { cyl('rust', color, .29, .29, .86, 0, .43, 0, 0, 0, 0, 18); for (const h of [.02, .29, .57, .84]) cyl('rust', color, .305, .305, .03, 0, h, 0, 0, 0, 0, 18); }, s);
    const crate = (x, y, z, ry, color = '#84694c', s = 1) => at(x, y, z, ry, () => { box('board', color, .7, .5, .5, 0, .25, 0); for (const e of [-1, 1]) for (const h of [.09, .41]) box('board', color, .74, .1, .03, 0, h, e * .26); for (const e of [-1, 1]) for (const q of [-1, 1]) box('board', color, .07, .52, .05, e * .335, .26, q * .265); }, s);
    const buoy = (x, y, z, color, r = .17) => { Object.assign(put('plain', color, P.ball(r, 14, 10), x, y, z), { smooth: true }); cyl('plain', '#2d2f30', .02, .03, r * .7, x, y + r * 1.1, z); };
    return { list, bright, marks, R, pick, put, box, cyl, pole, beam, lathe, rope, coil, rock, glow, mark, at, apart, deck, fire, lamp, chair, cooler, tackle, bucket, net, rodRest, lantern, lampPost, seat, woodpile, campfire, tent, parasol, barrel, drum, crate, buoy, height, low };
  }

  // ---- 큰 소품 ----
  // 열린 배 모양의 겉면. flip 이 -1 이면 엎어 둔 것
  function hull(L, W, H, flip = 1, inside = false) {
    const g = new THREE.BufferGeometry(), N = 18, M = 10, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const u = i / N * 2 - 1, w = W / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), .62), a = j / M * PI, c = Math.cos(a), q = Math.pow(Math.abs(u), 3);
      pos.push(u * L / 2, flip * (H * .3 * q - H * Math.pow(Math.sin(a), .6) * (1 - .3 * q)), w * Math.sign(c) * Math.pow(Math.abs(c), .7));
      if (i < N && j < M) { const k = i * (M + 1) + j, b = k + M + 1; idx.push(...((flip > 0) === inside ? [k, b, k + 1, k + 1, b, b + 1] : [k, k + 1, b, b, k + 1, b + 1])); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function canoe(K, color) {
    Object.assign(K.put('paint', color, hull(3.9, .86, .42, -1), 0, .1, 0), { smooth: true });
    for (const s of [-1, 1]) K.pole('log', '#a58a66', [-1.7, .12, s * .2], [1.7, .12, s * .2], .018);
    K.pole('log', '#a58a66', [.6, .56, -.62], [-1, .5, .3], .017); K.box('board', '#a58a66', .4, .016, .15, -1.15, .49, .39, 0, .52);
  }
  function rowboat(K, color) {
    Object.assign(K.put('board', color, hull(3.6, 1.3, .62)), { smooth: true }); Object.assign(K.put('board', '#4a4334', hull(3.48, 1.22, .57, 1, true), 0, .01, 0), { smooth: true });
    for (const x of [-.8, .35]) K.box('board', '#6b614c', .3, .04, 1.1, x, -.12, 0); K.box('board', '#6b614c', .25, .04, .5, 1.35, .02, 0);
  }

  // 천 한 장: fn(u, v) 가 자리를 준다. 앞뒤로 두 겹
  function sheet(fn, nu, nv) {
    const pos = [], idx = [], w = nu + 1, half = w * (nv + 1), g = new THREE.BufferGeometry();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const n = Array.from(g.attributes.normal.array);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos.concat(pos.map((v, i) => v - n[i] * .015)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n.concat(n.map(v => -v)), 3));
    g.setIndex(idx.concat(idx.map((_, i) => idx[i - i % 3 + [0, 2, 1][i % 3]] + half)));
    return g;
  }
  // 둘둘 접어 쌓은 그물 더미
  function netHeap(K, x, z, ry, wide, tones) {
    K.at(x, LAND, z, ry, () => {
      for (let i = 0, n = K.low ? 9 : 17; i < n; i++) {
        const t = i / n, r = wide * (1 - t * .72), a0 = K.R(0, 6), cx = K.R(-.12, .12) * wide, cz = K.R(-.1, .1) * wide, w = K.R(.07, .1), y = .05 + Math.pow(t, .8) * .42;
        const loop = Array.from({ length: 9 }, (_, k) => { const a = a0 + k / 9 * PI * 2, q = r * K.R(.72, 1.06); return new THREE.Vector3(cx + Math.cos(a) * q, y + K.R(-.03, .05), cz + Math.sin(a) * q * .66); });
        Object.assign(K.put('cloth', K.pick(tones), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), K.low ? 16 : 30, w, 6, true)), { smooth: true });
      }
      Object.assign(K.put('cloth', tones[0], P.ball(1, 14, 8), 0, .1, 0, 0, 0, 0, wide * .8, .3, wide * .55), { smooth: true });
      const line = Array.from({ length: 12 }, (_, k) => { const a = k * .62 + 1, q = wide * (.3 + k * .055); return [Math.cos(a) * q, .54 - q / wide * .4, Math.sin(a) * q * .66]; });
      line.forEach((p, k) => { if (k) K.pole('cloth', '#cdbf98', line[k - 1], p, .01, .01, 4); if (k % 2) K.buoy(...p, k % 4 === 1 ? '#d9732e' : '#e4dcc8', .075); });
    });
  }
  // 생선 상자
  const tub = (K, x, y, z, ry, color) => K.at(x, y, z, ry, () => { K.box('plain', color, .54, .28, .38, 0, .15, 0); K.box('plain', '#26333a', .48, .02, .32, 0, .285, 0); });
  // 받침에 엎어 둔 낡은 나무배
  function upturned(K, x, z, ry, color, L = 4.4) {
    K.at(x, LAND, z, ry, () => {
      const H = .7, up = .42, keel = u => up + H * (1 - .6 * Math.abs(u) ** 3), wood = '#75664f';
      for (const s of [-1, 1]) { K.pole('log', wood, [s * L * .26, up - .08, -.95], [s * L * .26, up - .08, .95], .06); for (const e of [-1, 1]) for (const d of [-.17, .17]) K.pole('log', wood, [s * L * .26 + d, -.1, e * .7], [s * L * .26, up - .05, e * .58], .04); }
      Object.assign(K.put('paint', color, hull(L, 1.6, H, -1), 0, up, 0), { smooth: true }); Object.assign(K.put('board', '#4a4034', hull(L * .97, 1.5, H * .92, -1, true), 0, up, 0), { smooth: true });
      for (let i = 0; i < 10; i++) { const a = i / 5 - 1, b = a + .2; K.pole('board', '#8d7f68', [a * L / 2, keel(a), 0], [b * L / 2, keel(b), 0], .035, .035, 6); }
      for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const w = u => .8 * Math.max(0, 1 - Math.abs(u) ** 2.4) ** .62 + .02, a = i / 5 - 1, b = a + .2, y = u => up - H * .3 * Math.abs(u) ** 3; K.pole('board', '#8d7f68', [a * L / 2, y(a), s * w(a)], [b * L / 2, y(b), s * w(b)], .028, .028, 6); }
      K.pole('log', '#a08c6c', [-1.7, .05, 1.35], [1.3, up + .5, .86], .024); K.at(1.36, up + .52, .85, 0, () => K.box('board', '#a08c6c', .5, .02, .13, .22, .03, 0, 0, 0, .15)); // 기대 둔 노
    });
  }
  // 어구 창고: 해풍에 바랜 널벽, 녹슨 골함석 지붕, 벽에 걸린 부표와 밧줄
  function gearShed(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      const W = 3.7, D = 2.5, C = ['#8b8172', '#7e7466', '#958b7b', '#867a69'], wall = (px, pz, turn, long, high, open) => K.at(px, 0, pz, turn, () => { const n = Math.round(long / .19); for (let i = 0; i < n; i++) { const u = (i + .5) / n * long - long / 2, h = high(u) + K.R(-.03, .02); if (open && u > open[0] && u < open[1]) { K.box('board', K.pick(C), long / n - .008, h - 1.98, .04, u, 1.98 + (h - 1.98) / 2, 0); continue; } K.box('board', K.pick(C), long / n - .008, h, .04, u, h / 2, 0, 0, 0, K.R(-.006, .006)); } });
      K.box('concrete', '#a39c8d', W + .3, .2, D + .3, 0, .02, 0);
      wall(0, D / 2, 0, W, () => 2.42, [-.35, .95]); wall(0, -D / 2, 0, W, () => 1.96); for (const s of [-1, 1]) wall(s * W / 2, 0, PI / 2, D, u => 2.19 - u * .185);
      for (const px of [-W / 2, W / 2]) for (const e of [-1, 1]) K.box('log', '#6b5f50', .1, e > 0 ? 2.45 : 1.98, .1, px, e > 0 ? 1.22 : .99, e * D / 2);
      K.box('plain', '#14110e', W - .2, 1.9, .02, 0, 1.02, D / 2 - .5); K.box('plain', '#1f1a15', W - .2, .02, .6, 0, .13, D / 2 - .3); // 문 안의 어둠
      K.at(-1.02, 0, D / 2 + .075, 0, () => { for (let i = 0; i < 6; i++) K.box('paint', '#5d7f86', .205, 1.94, .035, (i - 2.5) * .212, 1.08, 0); for (const h of [.42, 1.72]) K.box('board', '#6b5f50', 1.28, .11, .03, 0, h, .03); K.box('rust', '#4c443e', .04, .2, .05, .52, 1.08, .04); }); K.box('rust', '#6d5a4c', 2.9, .05, .05, -.35, 2.1, D / 2 + .08);
      for (let i = 0; i < 22; i++) { const q = i % 9 === 4 || i % 9 === 5; K.box('rust', q ? '#8b5a42' : i % 2 ? '#7f8d8c' : '#74827f', .2, .022 + (i % 2) * .022, D + .85, (i - 10.5) * .2, 2.27, .06, -.185); }
      for (const [bx, by, c, r] of [[1.2, 1.62, '#d9732e', .15], [1.5, 1.5, '#e4dcc8', .13], [1.28, 1.22, '#d9b23a', .14], [1.6, 1.12, '#d9732e', .16]]) { K.buoy(bx, by, D / 2 + .16, c, r); K.pole('cloth', '#b7a57e', [bx, by + r, D / 2 + .1], [1.4, 2.02, D / 2 + .05], .008, .008, 4); }
      for (let i = 0; i < 3; i++) Object.assign(K.put('cloth', '#b7a57e', new THREE.TorusGeometry(.2 - i * .01, .02, 5, 18), W / 2 + .07 + i * .025, 1.35, .3, 0, PI / 2), { smooth: true });
      K.rock('cloth', '#40695d', 4.1, W / 2 + .12, 1.5, -.55, .16, .62, .34); // 벽에 걸어 둔 그물
      K.drum(-W / 2 - .45, 0, .5, '#4f6f8a', .92); tub(K, .55, .1, D / 2 + .62, .1, '#3a74a8'); tub(K, .57, .4, D / 2 + .6, -.06, '#3a74a8'); tub(K, 1.2, .1, D / 2 + .56, .3, '#c9762e');
      K.box('rust', '#4f5a58', .22, .06, .3, .3, 2.34, D / 2 + .26); K.glow(P.ball(.07, 10, 8), .3, 2.26, D / 2 + .32); K.lamp(.3, 2.2, D / 2 + .6);
    });
  }
  // 발에 널어 말리는 미역
  function seaweed(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      for (let m = 0; m < 3; m++) K.at((m - 1) * 1.45, 0, K.R(-.12, .12), K.R(-.05, .05), () => {
        for (const e of [-1, 1]) { K.pole('log', '#8b7a5c', [-.62, .48 + e * .09, e * 1.1], [.62, .48 + e * .09, e * 1.1], .03); for (const s of [-1, 1]) K.pole('log', '#8b7a5c', [s * .55, -.1, e * 1.1], [s * .55, .48 + e * .09, e * 1.1], .03); }
        K.box('thatch', '#c1ad80', 1.16, .025, 2.35, 0, .515, 0, -.08);
        for (let i = 0; i < (K.low ? 20 : 44); i++) { const px = K.R(-.5, .5), pz = K.R(-.75, .75), l = K.R(.2, .36), c = K.pick(['#2a2c1e', '#343626', '#1f2118', '#3b3a28']); let q = [px, .54 + pz * .08, pz - l]; for (let k = 1; k <= 3; k++) { const n = [px + K.R(-.05, .05), .54 + (pz - l + l * 2 * k / 3) * .08 + K.R(0, .014), pz - l + l * 2 * k / 3]; K.beam('cloth', c, q, n, K.R(.022, .05), .012, PI / 2); q = n; } }
      });
    });
  }
  // 돛을 걸쳐 만든 그늘막과 배의 키
  function sailTent(K, x, z, ry) {
    const W = 3.6, D = 1.75, top = u => 2.12 - .2 * (1 - (u * 2 - 1) ** 2), wood = '#6e5c48';
    K.at(x, LAND, z, ry, () => {
      for (const s of [-1, 1]) for (const e of [-1, 1]) K.pole('log', wood, [s * (W / 2 + .1), -.2, e * .72], [s * W / 2, 2.4, e * -.1], .065, .05); K.pole('log', wood, [-W / 2 - .45, 2.18, 0], [W / 2 + .5, 2.2, 0], .07, .055);
      for (const e of [-1, 1]) Object.assign(K.put('cloth', e > 0 ? '#c3b697' : '#b3a587', sheet((u, v) => { const tear = v > .8 ? Math.max(0, Math.sin(u * 23 + e) * .5 + Math.sin(u * 57) * .35) * (v - .8) * 1.6 : 0, k = v - tear; return [(u - .5) * W * (1 + k * .06), top(u) - k * 1.75 - .16 * Math.sin(k * PI) + .035 * Math.sin(u * 19 + k * 5), e * (k * D + .03) + .05 * Math.sin(u * 13 + 2)]; }, 22, 9)), { smooth: true });
      for (const s of [-1, 1]) for (const e of [-1, 1]) { K.rope('#a08f6a', [s * W / 2, .42, e * D * .95], [s * (W / 2 + .55), .02, e * (D + .75)], .02, .011); K.pole('log', wood, [s * (W / 2 + .55), -.2, e * (D + .75)], [s * (W / 2 + .62), .22, e * (D + .85)], .03); }
      K.box('cloth', '#5e4a3c', 1.7, .05, .8, -.5, .03, -.45, 0, .1); K.barrel(1.15, 0, -.5, '#6f583e', .9); K.crate(.45, 0, -.75, .2, '#7a6448', .8); K.lantern(.45, .41, -.75, 1.2); K.lamp(.45, .8, -.6);
      K.at(W / 2 + .75, 0, .1, -PI / 2 + .35, () => { K.crate(0, 0, -.35, 0, '#6f5c45', 1.1); K.at(0, .66, .08, 0, () => { // 상자에 기대 둔 키
        const c = '#6b4a30'; for (const [r, w] of [[.5, .045], [.14, .06]]) Object.assign(K.put('board', c, new THREE.TorusGeometry(r, w, 7, 28)), { smooth: true }); K.cyl('rust', '#a5823c', .07, .07, .14, 0, 0, 0, PI / 2); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = r => [Math.cos(a) * r, Math.sin(a) * r, 0]; K.pole('board', c, q(.1), q(.62), .024, .02); K.pole('board', c, q(.62), q(.76), .034, .022); }
      }, 1, -.2); });
    });
  }
  // 모래에 묻힌 배의 뼈대
  function ribs(K, x, z, ry) {
    const wood = ['#5c4e40', '#54473a', '#665646'];
    K.at(x, K.height(x, z) - .25, z, ry, () => {
      K.pole('log', wood[1], [-3.3, .1, 0], [2.9, .22, 0], .17, .13, 10);
      const span = i => 1.55 * Math.max(.3, 1 - ((i - 2.6) / 5) ** 2), curve = (px, w, s, t) => { const a = t * 1.75; return [px + t * .1, .1 + (1 - Math.cos(a)) * 1.5, s * Math.sin(Math.min(a, 1.5)) * w]; };
      for (let i = 0; i < 7; i++) { const px = -2.7 + i * .9, w = span(i); for (const s of [-1, 1]) { const tall = i === 2 && s > 0 ? .4 : i === 5 && s < 0 ? .5 : K.R(.74, 1.04), n = 5, at = t => curve(px, w, s, t * tall); for (let k = 0; k < n; k++) K.pole('log', wood[i % 3], at(k / n), at((k + 1.04) / n), .115 - k * .01, .105 - k * .01, 7); } }
      for (const [k, from, to] of [[0, 0, 5], [1, 0, 6], [2, 1, 5], [3, 1, 3]]) for (let i = from; i < to; i++) { const t = .42 + k * .125, side = j => { const p = curve(-2.7 + j * .9, span(j), -1, t); p[2] -= .12; return p; }; K.beam('board', wood[(k + i) % 3], side(i - (i === from ? .3 : .02)), side(i + 1.02 + (i === to - 1 ? .35 : 0)), .2, .045, .62 - k * .16); } // 아직 붙어 있는 널
    });
  }
  // 포탄 무더기
  function shot(K, x, z) { const r = .085; for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) for (let j = 0; j < 3 - l; j++) Object.assign(K.put('concrete', '#45423f', P.ball(r, 10, 8), x + (i - (2 - l) / 2) * r * 2, LAND + r * .8 + l * r * 1.42, z + (j - (2 - l) / 2) * r * 2), { smooth: true }); }

  // 통나무집: 귀를 맞춰 쌓은 벽, 너와 지붕, 돌 굴뚝, 앞마루
  function logCabin(K) {
    const W = 5.2, D = 3.8, r = .14, C = ['#8a6e50', '#7d6348', '#957859', '#84694c'], rows = 9, top = .32 + rows * .262;
    K.box('block', '#8d8a82', W + .3, .5, D + .3, 0, .06, 0);
    for (let i = 0; i < rows; i++) {
      const y = .42 + i * .262, c = K.pick(C);
      for (const s of [-1, 1]) { K.cyl('log', c, r, r, W + .62, K.R(-.05, .05), y, s * D / 2, 0, 0, PI / 2, 10); K.cyl('log', K.pick(C), r, r, D + .62, s * W / 2, y + .131, K.R(-.05, .05), PI / 2, 0, 0, 10); }
    }
    for (const s of [-1, 1]) for (let i = 0; i < 19; i++) { const z = (i + .5) / 19 * D - D / 2, h = 1.42 * (1 - Math.abs(z) / (D / 2)); if (h > .05) K.box('board', K.pick(C), .07, h, .2, s * W / 2, top + .14 + h / 2, z); }
    const run = D / 2 + .62, tilt = Math.atan2(1.42, D / 2), long = run / Math.cos(tilt);
    for (const s of [-1, 1]) { K.box('shingle', '#77695b', W + 1.3, .1, long, 0, top + 1.62 - Math.sin(tilt) * long / 2, s * Math.cos(tilt) * long / 2, s * tilt); for (const e of [-1, 1]) K.box('board', '#6a5440', .07, .2, long, e * (W / 2 + .64), top + 1.56 - Math.sin(tilt) * long / 2, s * Math.cos(tilt) * long / 2, s * tilt); }
    K.cyl('log', '#6a5440', .1, .1, W + 1.34, 0, top + 1.66, 0, 0, 0, PI / 2, 8);
    K.box('block', '#8f8b83', .8, 4.9, .7, W / 2 + .36, 2.2, -.5); K.box('block', '#9b978e', .95, .14, .85, W / 2 + .36, 4.62, -.5); K.mark('smoke', W / 2 + .36, 5, -.5, { big: 1 });
    // 문과 창
    const f = D / 2 + .13; K.box('board', '#5b4433', .96, 1.98, .07, -1.15, 1.3, f); for (const [x, y, w, h] of [[-1.68, 1.32, .11, 2.1], [-.62, 1.32, .11, 2.1], [-1.15, 2.36, 1.18, .12]]) K.box('board', '#a08a6c', w, h, .12, x, y, f); K.box('rust', '#4a4542', .04, .16, .05, -.82, 1.3, f + .06);
    K.glow(P.box(1.06, .84, .04), 1.12, 1.56, f); for (const [x, y, w, h] of [[.53, 1.56, .1, 1.04], [1.71, 1.56, .1, 1.04], [1.12, 2.03, 1.28, .1], [1.12, 1.09, 1.36, .12], [1.12, 1.56, .05, .86], [1.12, 1.56, 1.1, .05]]) K.box('board', '#a08a6c', w, h, .1, x, y, f + .02);
    K.at(0, .2, D / 2 + .95, 0, () => { K.deck([-W / 2, 0], [W / 2, 0], .82, .16, { color: '#8a7a64', every: 0, worn: .3 }); for (const x of [-2.4, 0, 2.4]) K.pole('log', '#7d6348', [x, -.3, .7], [x, 2.1, .7], .085); K.pole('log', '#7d6348', [-2.7, 2.12, .7], [2.7, 2.12, .7], .09); for (const s of [-1.55, 1.25]) K.pole('log', '#7d6348', [s - .85, .95, .7], [s + 1.1, .95, .7], .045); });
    K.box('shingle', '#77695b', W + .9, .08, 2.1, 0, 2.72, D / 2 + .98, .22); K.box('block', '#8d8a82', 1.2, .16, .4, -1.15, .16, D / 2 + 2);
    K.woodpile(1.35, .36, D / 2 + .5, 0, 9, 4); K.lantern(-.32, 1.95, D / 2 + .3, 1.2); K.lamp(-.32, 2, D / 2 + .5);
  }

  // 둥글게 이은 초가지붕
  function softRoof(w, d, h) {
    const N = 16, M = 12, pos = [], idx = [], g = new THREE.BufferGeometry(), at = (i, j) => { const u = i / N * 2 - 1, v = j / M * 2 - 1, r = Math.pow(Math.pow(Math.abs(u), 3) + Math.pow(Math.abs(v), 2.1), 1); return [u * w / 2, h * Math.max(0, 1 - r * .92) - .14 * Math.max(Math.abs(u), Math.abs(v)) ** 8, v * d / 2]; };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { pos.push(...at(i, j)); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + M + 1, k + 1, k + M + 2); } }
    const edge = []; for (let i = 0; i <= N; i++) edge.push(at(i, 0)); for (let j = 1; j <= M; j++) edge.push(at(N, j)); for (let i = N - 1; i >= 0; i--) edge.push(at(i, M)); for (let j = M - 1; j >= 0; j--) edge.push(at(0, j));
    const base = pos.length / 3; edge.forEach(([x, y, z], i) => { pos.push(x, y, z, x * .95, y - .24, z * .95); if (i < edge.length - 1) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // 물레방앗간: 흙벽과 초가지붕, 물살에 도는 바퀴
  function watermill(K) {
    const wood = '#6f5b47', X = -12.6;
    K.at(X, LAND, -.9, 0, () => {
      K.box('block', '#8b867c', 3.5, .5, 2.7, 0, .05, 0); K.box('plain', '#bda37c', 3.1, 1.85, 2.3, 0, 1.2, 0);
      for (const x of [-1.56, -.5, .55, 1.56]) for (const z of [-1.16, 1.16]) K.box('log', wood, .16, 1.95, .16, x, 1.2, z); for (const z of [-1.18, 1.18]) for (const y of [.36, 1.3, 2.12]) K.box('log', wood, 3.3, .13, .13, 0, y, z); for (const x of [-1.58, 1.58]) for (const y of [.36, 2.12]) K.box('log', wood, .13, .13, 2.4, x, y, 0); for (const x of [-1.58, 1.58]) K.box('log', wood, .14, 1.9, .14, x, 1.2, 0);
      K.box('board', '#5d4a39', .84, 1.4, .06, .02, 1.05, 1.2); K.glow(P.box(.62, .5, .04), 1.05, 1.62, 1.19); for (const x of [-.2, 0, .2]) K.box('log', wood, .04, .52, .05, 1.05 + x, 1.62, 1.21); K.box('log', wood, .72, .05, .06, 1.05, 1.62, 1.215);
      Object.assign(K.put('thatch', '#a88f62', softRoof(4.5, 3.9, 1.35), 0, 2.2, 0), { smooth: true }); for (const z of [-1.1, -.4, .4, 1.1]) K.rope('#8a744e', [-2.2, 2.32 + (1.1 - Math.abs(z)) * .5, z], [2.2, 2.32 + (1.1 - Math.abs(z)) * .5, z], -.5, .02);
      K.lamp(1.05, 1.7, 1.6);
    });
    for (const z of [-2.5, -4.75]) { K.pole('log', wood, [X - .5, DEEP, z], [X, 1.02, z], .1); K.pole('log', wood, [X + .5, DEEP, z], [X, 1.02, z], .1); }
    K.apart('spin', X, .98, -3.6, () => {
      K.cyl('log', '#5d4a39', .13, .13, 2.5, 0, 0, 0, PI / 2);
      for (const z of [-.42, .42]) { for (const [r, w] of [[1.36, .075], [.96, .05]]) Object.assign(K.put('log', wood, new THREE.TorusGeometry(r, w, 5, 30), 0, 0, z), { smooth: true }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; K.box('board', wood, .11, 2.72, .06, 0, 0, z, 0, 0, a / 1); if (i > 3) break; } }
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; K.box('board', '#7d6850', .38, .035, .92, Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0, 0, 0, a); }
    }, { axis: 'z', speed: -.55 });
    K.mark('solid', X, 0, -3.6, { r: 1.6 });
  }

  // 저수지 관리소: 콘크리트 벽과 골함석 지붕
  function pumpHouse(K) {
    K.box('concrete', '#b1ab9c', 4.4, 2.7, 3, 0, 1.3, 0); K.box('concrete', '#9c9687', 4.7, .3, 3.3, 0, .05, 0);
    for (let i = 0; i < 26; i++) K.box('rust', i % 2 ? '#7f8c86' : '#6f7c77', .2, .04 + (i % 2) * .03, 3.9, i * .2 - 2.5, 2.92 - i * .012, 0, .02);
    K.box('paint', '#4f6f62', .95, 2, .06, -1.1, 1.2, 1.53); K.glow(P.box(1.2, .75, .04), .95, 1.65, 1.51); for (const [x, y, w, h] of [[.95, 2.06, 1.36, .08], [.95, 1.24, 1.36, .1], [.3, 1.65, .08, .85], [1.6, 1.65, .08, .85], [.95, 1.65, .05, .8]]) K.box('plain', '#d6d2c6', w, h, .07, x, y, 1.54);
    for (const x of [2.32, 2.6]) { K.cyl('rust', '#5f7f8c', .1, .1, 2.6, x, 1.2, .4); K.cyl('rust', '#5f7f8c', .14, .14, .06, x, 1.8, .4); } K.cyl('plain', '#b9bcbd', .02, .02, 2, -1.8, 3.8, -.9); K.lamp(-.2, 2.4, 1.9);
  }

  // 오징어 덕장
  function squidRack(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      const wood = '#8b7a64', C = ['#d8ae96', '#cf9f88', '#e0bca6', '#c79780'];
      for (const pz of [-.9, .9]) for (const px of [-1.9, 0, 1.9]) { K.pole('log', wood, [px - .28, -.15, pz], [px, 2.05, pz], .045); K.pole('log', wood, [px + .28, -.15, pz], [px, 2.05, pz], .045); }
      for (const pz of [-.9, .9]) K.pole('log', wood, [-2.2, 2, pz], [2.2, 2, pz], .04);
      for (const y of [1.98, 1.3]) for (const pz of [-.6, 0, .6]) {
        if (y < 1.5) for (const e of [-1, 1]) K.pole('log', wood, [e * 1.9, 1.3, -.95], [e * 1.9, 1.3, .95], .032);
        K.rope('#c9bb98', [-2, y, pz], [2, y, pz], .04, .008);
        for (let i = 0; i < 9; i++) { const px = -1.7 + i * .42 + K.R(-.05, .05), c = K.pick(C), t = K.R(-.14, .14); K.at(px, y - .03, pz, K.R(-.35, .35), () => { K.put('cloth', c, new THREE.ConeGeometry(.085, .32, 6), 0, -.2, 0, 0, 0, 0, 1, 1, .16); K.box('cloth', c, .15, .15, .012, 0, -.1, 0, 0, 0, PI / 4); for (const l of [-.05, -.018, .018, .05]) K.box('cloth', c, .014, .24, .008, l * 1.2, -.46, 0, 0, 0, l * 1.6); }, 1, 0, t); }
      }
      tub(K, 2.7, 0, .5, .6, '#3a74a8');
    });
  }

  // 석등
  function stoneLantern(K, x, y, z, s = 1) {
    const G = '#a39e92', H = '#8f8b80';
    K.at(x, y, z, .2, () => {
      K.cyl('concrete', H, .3, .36, .16, 0, .06, 0, 0, 0, 0, 6); K.cyl('concrete', G, .22, .28, .12, 0, .2, 0, 0, 0, 0, 6); K.lathe('concrete', G, [[.13, 0], [.12, .1], [.095, .3], [.12, .5], [.14, .58]], 0, .26, 0, 1, 8);
      K.cyl('concrete', G, .3, .2, .14, 0, .9, 0, 0, 0, 0, 6); for (let i = 0; i < 6; i++) { const a = i * PI / 3; K.box('concrete', G, .075, .3, .075, Math.sin(a) * .195, 1.12, Math.cos(a) * .195, 0, a); } K.glow(P.cyl(.15, .15, .26, 6), 0, 1.12, 0);
      K.cyl('concrete', H, .2, .47, .17, 0, 1.35, 0, 0, 0, 0, 6); K.cyl('concrete', H, .47, .43, .05, 0, 1.245, 0, 0, 0, 0, 6); K.cyl('concrete', G, .1, .19, .1, 0, 1.47, 0, 0, 0, 0, 6); Object.assign(K.put('concrete', G, P.ball(.085, 10, 8), 0, 1.58, 0, 0, 0, 0, 1, 1.25, 1), { smooth: true });
    }, s);
    K.lamp(x, y + 1.1 * s, z);
  }
  // 그네
  function swing(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      const wood = '#6f5b47';
      for (const s of [-1, 1]) { K.pole('log', wood, [s * 1.35, -.2, .55], [s * 1.1, 3.5, 0], .09, .075); K.pole('log', wood, [s * 1.35, -.2, -.55], [s * 1.1, 3.5, 0], .09, .075); K.pole('log', wood, [s * 1.27, .9, -.42], [s * 1.27, .9, .42], .045); K.rope('#c3ab78', [s * .32, 3.42, 0], [s * .27, .52, .1], 0, .02); }
      K.pole('log', wood, [-1.5, 3.45, 0], [1.5, 3.45, 0], .085); K.box('board', '#9a7a58', .78, .045, .27, 0, .5, .1); for (const [px, c] of [[-1.1, '#b8433a'], [1.1, '#3f6f8f']]) K.box('cloth', c, .09, .9, .01, px, 3, .12, .1, 0, .06);
    });
  }

  // 얼음낚시 천막: 네 벽이 바깥으로 당겨진 네모 천막
  function iceTent(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      const w = 1.15, h = 1.95, C = ['#c9552a', '#d96a35', '#b84a24', '#d15f2e'], face = (a, b, c, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill(0), 3)); K.put('cloth', color, g); };
      for (let i = 0; i < 4; i++) { const a = i * PI / 2, s = Math.sin(a), c = Math.cos(a), at = (u, y, o) => [u * c + o * s, y, -u * s + o * c], hub = at(0, h * .52, w * 1.22), q = [at(-w, 0, w), at(w, 0, w), at(w * .84, h, w * .84), at(-w * .84, h, w * .84)]; q.forEach((p, k) => face(p, q[(k + 1) % 4], hub, C[(i + k) % 4])); face(q[3], q[2], [0, h * 1.13, 0], C[i]); for (const p of q) K.pole('plain', '#2b2f32', p, hub, .012, .012, 5); }
      K.box('cloth', '#2a2624', .82, 1.5, .02, 0, .78, w * 1.13, .12); K.glow(P.box(.34, .3, .02), .62, 1.4, w * 1.09); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; if (Math.abs(Math.sin(a - PI / 2)) < .3 && Math.cos(a) > 0) continue; K.rock('plain', '#f0f5fa', i, Math.sin(a) * 1.62, .02, Math.cos(a) * 1.62, .34, .16, .28); }
      K.lamp(0, 1.2, 1.9);
    });
  }
  function sled(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      for (const s of [-1, 1]) { K.box('board', '#8a6a48', .05, .05, 1.7, s * .3, .05, 0); K.pole('log', '#8a6a48', [s * .3, .05, .84], [s * .3, .36, 1.08], .026); for (const d of [-.6, 0, .6]) K.box('board', '#8a6a48', .04, .2, .05, s * .3, .16, d); }
      for (let i = 0; i < 5; i++) K.box('board', '#a5835c', .11, .025, 1.6, (i - 2) * .145, .27, .04); K.box('cloth', '#3f5a4a', .52, .34, .62, 0, .45, -.4); K.box('plain', '#c2402e', .5, .24, .4, 0, .41, .24); for (const d of [-.4, .24]) K.box('cloth', '#d8cba8', .62, .02, .06, 0, d < 0 ? .63 : .535, d); K.rope('#d8cba8', [0, .3, 1.05], [.4, .04, 2.1], .06, .014);
    });
  }

  function hammock(K, x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), C = ['#d8694e', '#efe6d2', '#4fa8b8', '#efe6d2', '#e8b94a', '#efe6d2', '#d8694e'];
    K.at((x0 + x1) / 2, LAND, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => {
      const half = L * .33, y = u => 1.42 - .72 * (1 - u * u);
      C.forEach((c, k) => { for (let i = 0; i < 8; i++) { const u = (i + .5) / 4 - 1, dy = (y(u + .125) - y(u - .125)), l = Math.hypot(half / 4, dy), v = (k - 3) / 3; K.box('cloth', c, l * 1.03, .014, .125 * (1 - .45 * u ** 4), u * half, y(u) + v * v * .12 - .1, v * .4 * (1 - .5 * u ** 4), 0, 0, Math.atan2(dy, half / 4)); } });
      for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) K.rope('#d3c39c', [s * half, 1.33 + k * k * .02, k * .11], [s * (L / 2 - .12), 1.75, 0], .02, .007);
    });
  }
  function torch(K, x, z) {
    const y = K.height(x, z); K.pole('log', '#8f7a55', [x, y - .2, z], [x + .03, y + 1.5, z], .032, .028); K.lathe('thatch', '#7a6240', [[.02, 0], [.07, .06], [.095, .2], [.08, .2], [.05, .1]], x + .03, y + 1.46, z, 1, 10); K.fire(x + .03, y + 1.6, z, .36);
  }
  const jar = (K, x, y, z, s, c) => K.lathe('plain', c, [[0, 0], [.16, .01], [.21, .06], [.34, .3], [.365, .46], [.29, .62], [.155, .72], [.13, .8], [.19, .86], [.165, .875], [.1, .8], [.08, .7]], x, y, z, s, 22);
  function rug(K, w, d) {
    K.box('cloth', '#7e2b28', w, .014, d, 0, .009, 0);
    for (const s of [-1, 1]) { K.box('cloth', '#d9b168', w * .94, .015, .035, 0, .0095, s * d * .43); K.box('cloth', '#d9b168', .035, .015, d * .86, s * w * .455, .0095, 0); K.box('cloth', '#264d63', w * .86, .015, .07, 0, .0098, s * d * .35); for (let i = 0; i < 22; i++) K.box('cloth', '#e3d6b4', .012, .006, .09, s * (w / 2 + .03), .006, (i - 10.5) * d / 23, 0, PI / 2); }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * w * .165; K.box('cloth', i % 2 ? '#264d63' : '#d9b168', .22, .015, .22, x, .0102, 0, 0, PI / 4); K.box('cloth', '#7e2b28', .12, .0155, .12, x, .0105, 0, 0, PI / 4); }
  }
  // 줄무늬 그늘막: 네 기둥 사이로 천이 처진다
  function awning(K, x, z, ry) {
    K.at(x, LAND, z, ry, () => {
      const W = 3.4, D = 2.7, A = '#a8462f', B = '#e6d3a8', n = 10, y = (u, v) => 2.12 + v * .2 - .24 * (1 - u * u) - .1 * (1 - v * v);
      for (const s of [-1, 1]) for (const e of [-1, 1]) { K.pole('log', '#7a6046', [s * W / 2, -.2, e * D / 2], [s * W / 2, y(1, e) + .12, e * D / 2], .045); K.rope('#cdb98e', [s * W / 2, y(1, e) + .05, e * D / 2], [s * (W / 2 + .8), .02, e * (D / 2 + .7)], .02, .01); }
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const u = (i + .5) / n * 2 - 1, v = (j + .5) / 5 * 2 - 1, du = (y(u + 1 / n, v) - y(u - 1 / n, v)), dv = (y(u, v + .2) - y(u, v - .2)); K.box('cloth', i % 2 ? A : B, W / n * 1.02, .014, D / 5 * 1.03, u * W / 2, y(u, v), v * D / 2, -Math.atan2(dv, D / 5), 0, Math.atan2(du, W / n)); }
      for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1; for (const e of [-1, 1]) K.put('cloth', i % 2 ? A : B, new THREE.CylinderGeometry(W / n / 2, W / n / 2, .012, 10, 1, false, 0, PI), u * W / 2, y(u, e) - .02, e * (D / 2 + .01), PI / 2, PI / 2 * 0, 0, 1, 1, 1.4); }
      rug(K, 2.7, 1.9); for (const [px, pz, c] of [[-1, -.6, '#264d63'], [-.4, -.72, '#d9a24a'], [.3, -.66, '#8a2f3a'], [1, -.55, '#d9a24a']]) Object.assign(K.put('cloth', c, P.ball(1, 14, 10), px, .17, pz, .5, 0, 0, .27, .1, .22), { smooth: true });
      K.at(.1, 0, .25, 0, () => { K.cyl('rust', '#b98a3e', .34, .34, .03, 0, .24, 0, 0, 0, 0, 20); for (let i = 0; i < 4; i++) K.pole('log', '#5d4532', [Math.cos(i * 1.57) * .22, 0, Math.sin(i * 1.57) * .22], [Math.cos(i * 1.57 + .8) * .22, .23, Math.sin(i * 1.57 + .8) * .22], .016); K.lathe('rust', '#c79a4a', [[0, 0], [.07, .01], [.1, .07], [.06, .15], [.025, .18], [.035, .21], [0, .25]], 0, .255, 0, 1, 14); for (const a of [.6, 2.4, 4]) K.cyl('plain', '#4f8a8a', .028, .02, .06, Math.cos(a) * .2, .285, Math.sin(a) * .2); });
      K.lantern(-1.2, 1.4, D / 2 - .1, 1.3); K.lamp(-1.2, 1.6, D / 2); K.lantern(1.2, 1.4, D / 2 - .1, 1.3);
    });
  }
  // 둥근 탐사 천막
  function dome(K, a, b) {
    const r = 1.45; for (let i = 0; i < 12; i++) Object.assign(K.put('cloth', i % 3 === 1 ? b : a, new THREE.SphereGeometry(r, 2, 9, i * PI / 6, PI / 6, 0, PI / 2), 0, 0, 0, 0, 0, 0, 1, .86, 1), { smooth: true });
    for (const t of [0, PI / 3, PI * 2 / 3]) Object.assign(K.put('plain', '#30363a', new THREE.TorusGeometry(r + .012, .014, 5, 30, PI), 0, 0, 0, 0, t, 0, 1, .86, 1), { smooth: true });
    K.at(0, 0, 0, .3, () => { Object.assign(K.put('cloth', '#2a2f33', new THREE.SphereGeometry(r + .012, 8, 8, PI / 2 - .36, .72, .62, .93), 0, 0, 0, 0, 0, 0, 1, .86, 1), { smooth: true }); K.glow(P.box(.3, .24, .02), .72, .85, 1.0); K.lamp(0, .9, 1.9); }); K.cyl('plain', '#33383a', r * .98, r * .98, .02, 0, .012, 0, 0, 0, 0, 24);
  }
  // 물 위의 오두막: 말뚝, 널벽, 녹슨 함석지붕
  function stiltHut(K, x, z, ry) {
    const wood = '#5f5444', C = ['#6b5f4c', '#5f5444', '#766a56'];
    K.at(x, 0, z, ry, () => {
      for (const px of [-1.5, 0, 1.5]) for (const pz of [-1.2, 1.2]) K.pole('log', '#4a4236', [px, DEEP, pz], [px, 1.1, pz], .11); K.deck([-1.9, 0], [1.9, 0], 1.7, 1.2, { color: '#6b6250', beam: '#4a4236', every: 0, worn: 1 });
      for (let i = 0; i < 16; i++) { const px = -1.45 + i * .193; K.box('board', K.pick(C), .18, 1.75 + K.R(-.06, .04), .05, px, 2.08, -1.1); if (px < -.75 || px > .1) K.box('board', K.pick(C), .18, 1.75 + K.R(-.06, .04), .05, px, 2.08, 1.0); } for (const s of [-1, 1]) for (let i = 0; i < 11; i++) K.box('board', K.pick(C), .05, 1.75, .18, s * 1.5, 2.08, -1.02 + i * .195);
      for (const s of [-1, 1]) for (let i = 0; i < 18; i++) K.box('rust', i % 2 ? '#8a5a40' : '#7a5240', .2, .03 + (i % 2) * .02, 1.75, i * .2 - 1.7, 3.12, s * .72, s * .42); K.glow(P.box(.5, .42, .03), .72, 2.25, 1.03); K.box('board', wood, .6, .06, .08, .72, 2.5, 1.04); K.box('board', wood, .06, .5, .06, .72, 2.25, 1.05); K.box('board', '#3a3328', .8, 1.6, .03, -.35, 2, .96);
      for (let i = 0; i < 5; i++) K.pole('log', wood, [-.6, .1 + i * .25, 1.95], [.1, .1 + i * .25, 1.95], .03); for (const px of [-.6, .1]) K.pole('log', wood, [px, -1, 2], [px, 1.3, 1.85], .04); K.lantern(1.2, 2.3, 1.2, 1.3); K.lamp(1.2, 2.3, 1.5);
    });
    K.mark('solid', x, 0, z, { r: 2.4 });
  }
  function mineCart(K, x, y, z, ry, gems) {
    K.at(x, y, z, ry, () => {
      const c = '#75665c'; for (const s of [-1, 1]) { K.box('rust', c, .05, .56, 1.25, s * .43, .56, 0, 0, 0, -s * .16); K.box('rust', c, .84, .56, .05, 0, .56, s * .62, s * .1); for (const d of [-.36, .36]) K.cyl('rust', '#54483f', .15, .15, .06, s * .36, .14, d, 0, 0, PI / 2, 14); K.box('rust', '#54483f', .98, .05, .06, 0, .84, s * .66); K.box('rust', '#54483f', .06, .05, 1.36, s * .49, .84, 0); } K.box('rust', '#54483f', .7, .06, 1.2, 0, .28, 0); K.box('rock', '#4e556c', .8, .1, 1.14, 0, .72, 0);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .06 + i * .035, s = K.R(.14, .28); if (gems && i % 3 === 0) { const g = P.crystal(i + 3); g.scale(.36, .4, .36); K.glow(g, Math.cos(a) * r * .8, .8, Math.sin(a) * r * 1.5, ['#8fbccb', '#a49bcb', '#b9a3cc'][i / 3]).keep = true; } else K.rock('rock', '#5f6680', i, Math.cos(a) * r, .8, Math.sin(a) * r * 1.5, .16, .13, .15); }
    });
  }
  function cannon(K, x, y, z, ry) {
    K.at(x, y, z, ry, () => { K.at(0, .46, 0, 0, () => K.lathe('concrete', '#4a4744', [[0, -.06], [.06, -.05], [.05, 0], [.17, .03], [.18, .1], [.165, .5], [.14, .9], [.115, 1.2], [.15, 1.27], [.15, 1.33], [.09, 1.34], [.08, 1.1]], 0, 0, 0, 1, 18), 1, PI / 2 - .06); for (const s of [-1, 1]) { K.box('board', '#6d5640', .09, .26, .95, s * .19, .28, .32); K.box('board', '#6d5640', .09, .16, .5, s * .19, .46, .1); for (const d of [0, .62]) K.cyl('board', '#5a4634', .13, .13, .08, s * .27, .13, d, 0, 0, PI / 2, 14); } for (const d of [0, .62]) K.pole('log', '#5a4634', [-.3, .13, d], [.3, .13, d], .04); for (let i = 0; i < 4; i++) Object.assign(K.put('concrete', '#45423f', P.ball(.085, 12, 9), .52 + (i % 2) * .16 - (i === 3 ? .08 : 0), .085 + (i === 3 ? .13 : 0), .1 + (i > 1 ? .15 : 0)), { smooth: true }); });
  }

  // ---- 장소 열네 곳 ----
  const BUILD = {
    // 호수: 오래 쓴 ㄱ자 나무 부두, 통나무집, 모닥불
    lake(K) {
      const { R } = K, y = .46, W = { color: '#91836f', beam: '#65584a' };
      K.deck([5.5, -2.9], [5.5, -10.5], 1, y, Object.assign({ high: (i, s) => (i === 3 ? .75 : i === 1 && s > 0 ? .6 : 0) }, W));
      K.deck([4.5, -9.6], [1.3, -9.6], .85, y, Object.assign({ first: .9, every: 2, high: (i, s) => (i === 1 ? .72 : 0) }, W));
      K.rope('#b9a57c', [6.56, .92, -5.55], [6.56, 1.06, -9.7], .32); K.coil('#b9a57c', 6.1, y, -8.4);
      K.lampPost(4.45, y, -10.55, PI, 1.9);
      K.at(2.6, y, -10.15, 0, () => { K.box('board', '#8a7a64', 1.4, .05, .3, 0, .44, 0); for (const s of [-1, 1]) K.box('log', '#65584a', .09, .42, .26, s * .55, .21, 0); });
      K.bucket(1.75, y, -9.15); K.tackle(4.1, y, -9.25, .5); K.rodRest(5.1, y, -9.6, .08); K.net(5.95, y, -6.9, 1.7);
      for (const h of [-.25, .05, .35]) K.box('log', '#65584a', .5, .06, .08, 6.62, h, -8.9, 0, PI / 2); // 물로 내려가는 사다리
      K.campfire(-6.5, 3);
      K.seat(-8.15, 3.35, 1.4); K.seat(-6.1, 4.75, .12); K.seat(-4.9, 3.9, -.85, 1.1); K.woodpile(-9.7, LAND, 4.9, .5, 8, 5);
      K.at(-8.9, LAND, 2.1, .8, () => { K.cyl('bark', '#6b5744', .26, .29, .42, 0, .2, 0, 0, 0, 0, 14); K.cyl('log', '#b3946c', .25, .25, .01, 0, .415, 0, 0, 0, 0, 14); K.pole('log', '#8f7350', [.05, .44, 0], [.42, .92, .1], .017); K.box('plain', '#8a8f92', .17, .1, .028, .05, .45, 0, 0, -.2, .8); }); // 도끼가 꽂힌 그루터기
      // 뭍에 엎어 둔 카누
      K.at(10.7, LAND, .55, 1.25, () => { for (const s of [-1, 1]) K.pole('log', '#65584a', [s * 1.1, .06, -.5], [s * 1.1, .06, .5], .06); canoe(K, '#8e3b2c'); });
      K.at(-27, K.height(-27, 9) - .05, 9, .7, () => logCabin(K));
    },

    // 강: 징검다리를 건너 너럭바위로. 물레방아가 돈다
    river(K) {
      const { R } = K, y = .4, C = ['#8f8a80', '#7f7b73', '#9b958a', '#86827a'];
      [[3.1, -3.5, .82], [3.95, -4.85, .74], [4.75, -5.85, .7], [5.55, -6.9, .76], [6.05, -7.95, .72]].forEach(([x, z, s], i) => K.rock('rock', C[i % 4], i * 2.3 + 1, x, y - .36, z, s, .62, s * .92, .58));
      K.rock('rock', '#8d877c', 9.2, 6.4, y - .62, -9.35, 2.15, 1.06, 1.72, .585, .3); K.rock('rock', '#7d7970', 4.1, 7.9, -.35, -10.5, 1, .7, .8); K.rock('rock', '#969086', 5.7, 4.2, -.45, -10.2, .8, .62, .7);
      for (let i = 0; i < 9; i++) { const a = R(0, 7), r = R(1.5, 3); K.rock('rock', K.pick(C), i * 3.1, 3.4 + Math.cos(a) * r * .8, -.3, -5.8 + Math.sin(a) * r, R(.25, .45), R(.3, .5), R(.25, .4)); }
      // 물에 걸쳐 쓰러진 큰 나무
      K.pole('bark', '#6a5a4a', [10.8, .75, -2.6], [14.6, .1, -8.8], .42, .25, 12); K.pole('bark', '#6a5a4a', [12.9, .5, -6], [15, 1.1, -6.6], .12, .05); K.pole('bark', '#6a5a4a', [13.7, .3, -7.4], [12.6, .9, -8.6], .1, .04);
      for (let i = 0; i < 9; i++) { const a = i * .7; K.pole('bark', '#5d4e40', [10.75, .75, -2.55], [10.4 + Math.cos(a) * .15, .75 + Math.sin(a) * .85, -2.2 + Math.cos(a) * .85], .12, .03, 5); }
      K.tackle(5.7, y, -9.1, .7, '#5b3d33'); K.rodRest(7.2, y, -9.2, -.15, '#5a3326'); K.net(5.4, y, -9.9, .4); K.cooler(-3.4, LAND, .3, .5, '#a5522e'); K.chair(-4.1, LAND, .9, .25, '#7a5a34');
      watermill(K);
    },

    // 저수지: 드럼통 위에 띄운 좌대
    reservoir(K) {
      const { R } = K, y = .5, steel = '#8b9296';
      // 건너가는 발판: 구멍 뚫린 철판과 쇠난간
      K.box('rust', '#9aa09f', 1.2, .05, 4.3, 5.5, y - .03, -5.15); for (const s of [-1, 1]) { K.box('plain', steel, .06, .14, 4.3, 5.5 + s * .62, y - .06, -5.15); for (let i = 0; i < 4; i++) K.pole('plain', steel, [5.5 + s * .62, y, -3.2 - i * 1.3], [5.5 + s * .62, y + .92, -3.2 - i * 1.3], .02); for (const h of [.5, .92]) K.pole('plain', steel, [5.5 + s * .62, y + h, -3.1], [5.5 + s * .62, y + h, -7.2], .018); }
      for (let i = 0; i < 12; i++) K.box('plain', '#5f6668', 1.1, .012, .03, 5.5, y + .002, -3.3 - i * .34);
      K.deck([3.35, -8.9], [7.65, -8.9], 1.72, y, { color: '#a08a6a', beam: '#6b7274', every: 0, worn: .25, wide: .19 });
      for (const [x, z] of [-10.1, -8.9, -7.7].flatMap(z => [3.9, 5, 6.1, 7.2].map(x => [x, z]))) K.at(x, .07, z, 0, () => { K.cyl('plain', '#2f5d8c', .29, .29, .86, 0, 0, 0, PI / 2, 0, 0, 16); for (const d of [-.28, 0, .28]) K.cyl('plain', '#2a527c', .302, .302, .035, 0, 0, d, PI / 2, 0, 0, 16); });
      for (const s of [-1, 1]) for (const e of [-1, 1]) K.pole('plain', steel, [5.5 + s * 2.1, y, -8.9 + e * 1.66], [5.5 + s * 2.1, y + .9, -8.9 + e * 1.66], .022);
      K.pole('plain', steel, [3.4, y + .9, -7.24], [4.75, y + .9, -7.24], .018); K.pole('plain', steel, [6.25, y + .9, -7.24], [7.6, y + .9, -7.24], .018); K.pole('plain', steel, [3.4, y + .9, -7.24], [3.4, y + .9, -10.56], .018); K.pole('plain', steel, [7.6, y + .9, -7.24], [7.6, y + .9, -10.56], .018);
      K.parasol(3.95, y, -9.7, 1.3, '#39664a', '#e4e0d2'); K.chair(4.3, y, -8.9, PI + .15, '#3d5a48'); K.chair(6.9, y, -8.7, PI - .3, '#3d5a48'); K.cooler(5.5, y, -7.75, .05, '#3c6ea8'); K.tackle(5.35, y, -9.4, .3); K.rodRest(4.9, y, -9.3, .1); K.rodRest(6.1, y, -9.3, -.08, '#5a2d2d'); K.bucket(7.2, y, -10.1, '#4a78a8');
      K.at(3.7, y, -7.6, 0, () => { K.lantern(0, .0, 0, 1.25); }); K.lamp(3.7, y + .5, -7.6);
      // 뭍의 천막과 버너, 앞마당
      K.tent(-7.2, 4, .45, '#6f7c55'); K.chair(-4.9, LAND, 3, -.5, '#8a5a3a'); K.cooler(-5.6, LAND, 2.2, .3, '#a5522e');
      K.at(-3.3, LAND, 1.4, .3, () => { K.box('board', '#a08a6a', .8, .035, .5, 0, .5, 0); for (const s of [-1, 1]) { K.pole('plain', steel, [s * .34, 0, -.2], [s * .34, .49, .2], .012); K.pole('plain', steel, [s * .34, 0, .2], [s * .34, .49, -.2], .012); } K.cyl('plain', '#2f3438', .1, .12, .07, -.1, .55, 0); K.lathe('plain', '#b9bcbd', [[0, 0], [.1, 0], [.115, .05], [.1, .13], [.03, .15], [0, .17]], -.1, .59, 0); K.cyl('plain', '#c9cbc8', .035, .03, .08, .18, .56, .08); });
      K.at(29, K.height(29, 11) - .05, 11, -.8, () => pumpHouse(K));
    },

    // 바다: 테트라포드를 쌓은 콘크리트 방파제, 오징어 덕장
    sea(K) {
      const { R } = K, y = .66;
      K.box('concrete', '#a9a598', 3.3, 2.6, 8.7, 5.5, y - 1.3, -7.15); K.box('concrete', '#b3afa2', 3.42, .16, 8.8, 5.5, y - .08, -7.15);
      K.box('concrete', '#a9a598', 3.3, 1, 1.6, 5.5, y - .56, -2.7, .12).pass = true; // 뭍에서 오르는 비탈. 밟고 지나가는 것이라 막지 않는다
      for (const z of [-4.6, -7.4, -10.2]) for (const s of [-1, 1]) K.at(5.5 + s * 1.36, y, z, 0, () => { K.cyl('rust', '#6b4a38', .1, .13, .26, 0, .13, 0); K.cyl('rust', '#6b4a38', .16, .13, .06, 0, .28, 0); });
      K.rope('#c4b48e', [6.86, y + .2, -7.4], [8.1, .5, -7.5], .16, .026); K.coil('#c4b48e', 6.4, y, -8.3, .24);
      for (const z of [-5.6, -8.6]) for (const h of [.1]) Object.assign(K.put('plain', '#26282a', new THREE.TorusGeometry(.27, .1, 7, 18), 7.24, h, z, 0, PI / 2), { smooth: true }); // 뱃전이 닿는 폐타이어
      for (let i = 0; i < 6; i++) K.box('rust', '#7a5a48', .05, .05, .5, 7.2, y - .1 - i * .28, -9.6); for (const s of [-1, 1]) K.box('rust', '#7a5a48', .05, 1.8, .05, 7.2, y - .75, -9.6 + s * .25);
      for (let i = 0; i < 9; i++) K.box('paint', i % 2 ? '#d9b23a' : '#33332f', .1, .165, .98, i < 5 ? 3.94 : 7.06, y + .07, -4 - (i % 5) * 1.6 - (i > 4 ? .8 : 0)); // 가장자리의 노란 줄
      K.at(4.3, y, -10.9, 0, () => { K.pole('plain', '#d6d4cc', [0, 0, 0], [0, 1.25, 0], .035); Object.assign(K.put('plain', '#c8452f', new THREE.TorusGeometry(.26, .075, 8, 22), 0, 1.05, .08), { smooth: true }); for (let i = 0; i < 4; i++) Object.assign(K.put('plain', '#ece9df', new THREE.TorusGeometry(.26, .078, 8, 5, .4), 0, 1.05, .08, 0, 0, i * PI / 2 - .2), { smooth: true }); K.box('board', '#d6d4cc', .6, .08, .05, 0, 1.38, 0); });
      K.at(6.2, y, -5.3, .2, () => { tub(K, 0, 0, 0, 0, '#3a74a8'); tub(K, .02, .3, .02, .05, '#3a74a8'); tub(K, .58, 0, .05, 0, '#c9762e'); K.net(-.2, .02, .6, .3); });
      K.rodRest(6.2, y, -10.3, -.12, '#8a2f28'); K.rodRest(5.2, y, -10.5, .1); K.bucket(5.75, y, -9.6, '#3a74a8'); K.lampPost(3.98, y, -7.4, 0, 2.7, 'rust', '#7d8486');
      const heap = []; for (let i = 0; i < (K.low ? 16 : 34); i++) heap.push([R(1.9, 3.5), R(-.7, .15), -4.6 - i / (K.low ? 16 : 34) * 7.4 + R(-.3, .3)]); for (let i = 0; i < (K.low ? 8 : 16); i++) heap.push([R(3.2, 7.8), R(-.8, .05), R(-13.4, -12)]);
      for (let i = 0; i < (K.low ? 24 : 58); i++) { const t = i / (K.low ? 24 : 58); heap.push([-13 - t * 24 + R(-1.1, 1.1), R(-.5, .5), -5 - t * 17 + R(-1.1, 1.1)]); } // 왼쪽으로 뻗은 방파제
      K.mark('tetra', 0, 0, 0, { list: heap });
      squidRack(K, -11, 4.2, .35);
      K.at(-7.4, LAND, 2.4, 0, () => { K.drum(0, 0, 0, '#7a5a48', .8); K.cyl('plain', '#1d1815', .2, .2, .02, 0, .685, 0); for (let i = 0; i < 4; i++) K.pole('log', '#4b3a2c', [Math.cos(i * 1.6) * .12, .5, Math.sin(i * 1.6) * .12], [Math.cos(i * 1.6 + 2.6) * .16, .95, Math.sin(i * 1.6 + 2.6) * .16], .035); K.fire(0, .66, 0, .85); K.mark('smoke', 0, 1.3, 0, { big: .45 }); });
      K.at(-6.1, LAND, 3.1, .4, () => K.crate(0, 0, 0, 0)); K.at(-8.7, LAND, 3, -.5, () => K.crate(0, 0, 0, 0, '#7a6a55', .9));
      K.at(10.4, LAND, .5, .3, () => { for (let i = 0; i < 9; i++) K.buoy(R(-.9, .9), .16 + (i % 3 ? 0 : .22), R(-.6, .6), K.pick(['#d9732e', '#d9732e', '#e8e2d0', '#d9b23a']), R(.14, .2)); K.coil('#c4b48e', -.9, 0, .9, .26); });
      netHeap(K, 10.75, .55, .3, .85, ['#7a4c3c', '#6b4234', '#86564a', '#70483a']);
      gearShed(K, -4.4, 11.4, 2.62); upturned(K, -6.4, 7.2, .3, '#5b8390'); seaweed(K, 13.2, 8.4, -.5);
      netHeap(K, 8.8, 5.2, -.5, 1.05, ['#47584c', '#516557', '#3d4d43', '#5a6d5e']);
      K.at(8.8, LAND, 5.2, -.5, () => { K.coil('#c4b48e', -1.35, 0, .4, .26); tub(K, 1.5, 0, -.35, .4, '#3a74a8'); tub(K, 1.48, .3, -.34, .28, '#c9762e'); });
      K.apart('float', 1, .02, -15, () => K.buoy(0, .06, 0, '#d9732e', .32), { roll: .12, k: 1.3 }); K.apart('float', 13.5, .02, -14, () => K.buoy(0, .06, 0, '#d9732e', .32), { roll: .12, k: 1.1 });
    },

    // 벚꽃 연못: 돌다리를 건너 물 위의 마루로
    blossom(K) {
      const { R } = K, y = .5, G = '#a5a196', red = '#8c3b30', dark = '#6a4a38';
      for (let i = 0; i < 4; i++) K.box('block', G, 1.6 + R(-.05, .05), .2, .72, 5.5 + R(-.03, .03), y - .1, -3.05 - i * .76, 0, R(-.02, .02)); for (const z of [-3.6, -5.1]) for (const s of [-1, 1]) K.box('block', '#8f8b81', .3, 2, .34, 5.5 + s * .55, y - 1.2, z);
      K.deck([3.5, -7.8], [7.5, -7.8], 1.98, y, { color: '#9a7a58', beam: dark, every: 0, worn: .12, wide: .24, gap: .008 });
      for (const x of [3.6, 5.5, 7.4]) for (const z of [-5.95, -9.65]) { K.box('block', G, .34, .5, .34, x, -.05, z); K.pole('log', dark, [x, .1, z], [x, y - .05, z], .1); K.box('block', '#8f8b81', .42, 1.6, .42, x, -1.05, z); }
      // 낮은 난간: 살을 댄 나무 울
      const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .5); for (let i = 0; i <= n; i++) { const t = i / n, x = mix(x0, x1, t), z = mix(z0, z1, t); K.box('board', red, .07, i % 2 ? .3 : .46, .07, x, y + (i % 2 ? .15 : .23), z); } for (const h of [.3, .44]) K.pole('log', red, [x0, y + h, z0], [x1, y + h, z1], h > .4 ? .035 : .022); };
      rail(3.5, -9.72, 7.5, -9.72); rail(3.52, -5.9, 3.52, -9.72); rail(7.48, -5.9, 7.48, -9.72); rail(3.5, -5.9, 4.6, -5.9); rail(6.4, -5.9, 7.5, -5.9);
      K.at(4.5, y, -8, .1, () => { K.box('board', dark, .8, .05, .5, 0, .28, 0); for (const s of [-1, 1]) for (const e of [-1, 1]) K.box('board', dark, .05, .26, .05, s * .34, .13, e * .2); K.lathe('plain', '#dcd8cb', [[0, 0], [.07, .01], [.1, .07], [.07, .13], [.03, .14], [0, .16]], -.12, .305, 0); K.cyl('plain', '#cdd3c4', .035, .025, .045, .14, .33, .06); K.cyl('plain', '#cdd3c4', .035, .025, .045, .2, .33, -.08); });
      for (const [x, z, c] of [[4.5, -7.35, '#8a4a50'], [4.4, -8.7, '#5a6f62']]) K.at(x, y, z, .1, () => K.box('cloth', c, .52, .09, .52, 0, .045, 0));
      stoneLantern(K, 3.9, LAND, -1.6); stoneLantern(K, 7.1, LAND, -1.6); stoneLantern(K, -9.4, LAND, .4, 1.15);
      for (let i = 0; i < 9; i++) { const z = -1.7 + i * .8; K.rock('rock', G, i * 1.7, 5.45 + Math.sin(i * 1.3) * .28, LAND - .06, z, R(.36, .44), .16, R(.3, .36), .6); } // 마당의 디딤돌
      swing(K, -6.4, 3.4, .5);
      K.rodRest(6.4, y, -8.9, -.1, '#4a3a5a'); K.tackle(6.9, y, -8.3, 1.2, '#5a3a40');
    },

    // 빙호: 물가에서 뻗은 얼음판, 얼음낚시 천막과 난로
    glacier(K) {
      const { R } = K, y = .34;
      K.mark('ice', 0, 0, 0, { rim: [[.2, -3], [.1, -5.4], [.7, -7.6], [1.9, -9.4], [3.4, -9.9], [4.6, -9.5], [5.8, -10.2], [7.2, -9.7], [8.2, -8], [8.35, -5.8], [8.1, -3]], y });
      for (const [x, z, r] of [[3, -6.6, .24], [6.6, -7.4, .24]]) { K.cyl('plain', '#0e3240', r, r, .012, x, y + .008, z, 0, 0, 0, 20); Object.assign(K.put('plain', '#dfeaf2', new THREE.TorusGeometry(r + .05, .05, 6, 20), x, y + .01, z, PI / 2), { smooth: true }); for (let i = 0; i < 7; i++) K.rock('marble', '#d3e6f2', i * 1.3 + x, x + Math.cos(i) * (r + .24), y + .02, z + Math.sin(i) * (r + .22), R(.05, .1), R(.04, .08), R(.05, .1)); }
      K.at(6.05, y, -7, .3, () => { K.pole('plain', '#c2402e', [0, 0, 0], [0, .95, 0], .02); K.pole('plain', '#c2402e', [0, .95, 0], [.2, .95, 0], .016); K.pole('plain', '#c2402e', [.2, .95, 0], [.2, 1.15, 0], .016); for (let i = 0; i < 7; i++) K.box('plain', '#8f989c', .19, .014, .09, 0, .08 + i * .07, 0, .35, i * .9); }); // 얼음 송곳
      K.at(2.1, y, -5.5, 1.2, () => { K.box('board', '#9a7a58', .42, .05, .34, 0, .3, 0); for (const s of [-1, 1]) K.box('board', '#7a5c40', .04, .3, .3, s * .17, .15, 0); });
      K.rodRest(3.1, y, -6.1, 0, '#c2402e'); K.bucket(3.7, y, -6.3, '#c2402e'); K.tackle(6.9, y, -6.5, .4, '#2f4f6a');
      for (const [x, z, c] of [[.9, -7, '#d9732e'], [7.8, -6.6, '#d9732e'], [4.7, -9, '#d9732e']]) { K.pole('log', '#b99a62', [x, y - .1, z], [x + .04, y + 1.5, z], .014); K.box('cloth', c, .34, .2, .01, x + .2, y + 1.38, z, 0, .2, -.06); }
      iceTent(K, -7.2, 3.2, .7); K.lampPost(-3.9, LAND, 3.6, .4, 2, 'log', '#6a5a4c');
      // 연통 달린 쇠난로
      K.at(-4.6, LAND, 1.7, .5, () => { K.cyl('rust', '#4a4542', .27, .27, .55, 0, .45, 0, 0, 0, 0, 16); K.cyl('rust', '#4a4542', .3, .3, .04, 0, .74, 0, 0, 0, 0, 16); for (let i = 0; i < 3; i++) K.pole('rust', '#4a4542', [Math.cos(i * 2.1) * .2, 0, Math.sin(i * 2.1) * .2], [Math.cos(i * 2.1) * .2, .2, Math.sin(i * 2.1) * .2], .022); K.cyl('rust', '#5a5450', .07, .07, 1.5, -.12, 1.45, -.08); K.cyl('rust', '#5a5450', .13, .1, .05, -.12, 2.22, -.08); K.box('plain', '#120d0b', .26, .2, .02, 0, .42, .265); K.lathe('plain', '#7c8488', [[0, 0], [.1, 0], [.115, .06], [.09, .14], [.03, .16], [0, .19]], .08, .76, .05); K.fire(0, .3, .3, .34); K.mark('smoke', -.12, 2.3, -.08, { big: .55 }); });
      K.woodpile(-3.1, LAND, 1.1, -.3, 5, 3);
      sled(K, -9.8, 1.2, .9);
      K.at(-25, K.height(-25, 6) - .05, 6, .95, () => logCabin(K));
    },

    // 산호섬: 흰 널 산책로 끝에 초가 그늘
    reef(K) {
      const { R } = K, y = .56, W = { color: '#c9bda6', beam: '#a3927a', worn: .4 };
      K.deck([5.5, -2.9], [5.5, -9.4], .72, y, Object.assign({ every: 1.9, post: .07, high: () => .82 }, W)); K.deck([3.75, -11], [7.25, -11], 1.7, y, Object.assign({ every: 1.6, first: .15, post: .08, high: (i, s) => (s > 0 || i === 2 ? .82 : 0) }, W));
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -3.4 - i * 1.9; K.rope('#d3c39c', [5.5 + s * .76, y + .74, z], [5.5 + s * .76, y + .74, z - 1.9], .14, .02); }
      K.parasol(4.35, y, -11.7, 1.55, '#a88d5c', '#b99c68', 'thatch', 2.35);
      for (const [x, ry] of [[5.6, PI + .1], [6.7, PI - .1]]) K.at(x, y, -11.3, ry, () => { for (let i = 0; i < 6; i++) K.box('board', '#b99a72', .56, .025, .13, 0, .26, .55 - i * .15); for (let i = 0; i < 4; i++) K.box('board', '#b99a72', .56, .025, .13, 0, .32 + i * .1, -.42 - i * .1, .75); for (const s of [-1, 1]) { K.box('board', '#9a7c58', .04, .05, 1.1, s * .27, .23, .08); for (const z of [-.35, .5]) K.box('board', '#9a7c58', .05, .23, .05, s * .27, .115, z); } });
      hammock(K, -13.4, .2, -10.6, -1.9); K.parasol(-5.4, LAND, 3.4, 1.5, '#a88d5c', '#b99c68', 'thatch', 2.4);
      K.at(-6.8, LAND, 2.6, .5, () => { K.box('cloth', '#d8694e', .8, .012, 1.8, 0, .012, 0); for (let i = 0; i < 5; i++) K.box('cloth', '#efe6d2', .8, .013, .12, 0, .013, -.72 + i * .36); });
      for (const [x, z] of [[-3.7, .4], [-9.4, 3.9], [3.6, -2.1], [7.5, -2.1]]) torch(K, x, z);
      K.at(-9.2, LAND, 1, .2, () => { for (const [x, c, d] of [[0, '#e8c14a', '#d8694e'], [.55, '#4fa8b8', '#efe6d2']]) K.at(x, .75, 0, x, () => { Object.assign(K.put('plain', c, P.ball(1, 18, 12), 0, .25, 0, .1, 0, 0, .27, 1.05, .035), { smooth: true }); Object.assign(K.put('plain', d, P.ball(1, 14, 10), 0, .25, .008, .1, 0, 0, .06, 1.0, .034), { smooth: true }); }); });
      K.at(-1.9, LAND, 3.1, 0, () => { for (let i = 0; i < 4; i++) Object.assign(K.put('bark', '#6d5a3c', P.ball(.13, 12, 9), Math.cos(i * 1.6) * .16, .1 + (i === 3 ? .2 : 0), Math.sin(i * 1.6) * .16, i), { smooth: true }); });
      K.rodRest(6.9, y, -9.9, -.2, '#d8694e');
    },

    // 오아시스: 사암 선착장, 줄무늬 천막과 양탄자
    oasis(K) {
      const { R } = K, y = .5, S = '#cfa570';
      K.box('sandstone', S, 5.9, 2.4, 2.7, 5.5, y - 1.2, -4.35); K.box('sandstone', S, 3.9, 2.4, 2.5, 5.5, y - 1.2, -6.6); K.box('sandstone', '#d8b07c', 6.05, .14, 2.85, 5.5, y - .07, -4.35); K.box('sandstone', '#d8b07c', 4.05, .14, 2.6, 5.5, y - .072, -6.62);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.box('sandstone', S, .4, .5, 1.7, 5.5 + s * (2.2 + i * .34), y - .42 - i * .2, -6.75); // 물로 내려가는 계단
      K.box('sandstone', '#d8b07c', 5.9, .1, .5, 5.5, LAND + .06, -2.8);
      for (const s of [-1, 1]) K.at(5.5 + s * 2.65, y, -5.4, 0, () => { K.box('sandstone', '#d8b07c', .52, .7, .52, 0, .35, 0); K.box('sandstone', '#dfbb8a', .62, .1, .62, 0, .74, 0); K.lathe('rust', '#b98a3e', [[0, 0], [.12, .02], [.16, .06], [.34, .2], [.36, .24], [.32, .22], [0, .12]], 0, .79, 0); K.fire(0, .92, 0, .6); });
      for (const [x, z, s, c] of [[3.1, -3.7, 1, '#b5673f'], [3.6, -3.4, .72, '#c98a5a'], [7.9, -3.5, .92, '#a85c38']]) jar(K, x, y, z, s, c);
      K.at(5.5, y, -4.3, 0, () => rug(K, 2.4, 1.5));
      awning(K, -6.8, 3.2, .35); for (const [x, z, s, c] of [[-9.5, 1.7, 1.1, '#b5673f'], [-9.9, 2.3, .8, '#c98a5a'], [-9.2, 2.4, .6, '#a85c38'], [11.4, .9, 1.15, '#b5673f'], [12, .5, .75, '#c98a5a']]) jar(K, x, LAND, z, s, c);
      K.rodRest(6.7, y, -7.1, -.1, '#8a4a2a'); K.tackle(4.4, y, -6.4, .4, '#7a4a30');
    },

    // 화산: 식은 용암 기둥 위의 발판, 탐사대의 천막
    volcano(K) {
      const { R } = K, C = ['#5b5452', '#4f4947', '#665e5b', '#575150'], y = .46, r = .43, dx = r * 1.5, dz = r * Math.sqrt(3), lava = [];
      for (let i = -6; i <= 6; i++) for (let j = -4; j <= 6; j++) {
        const x = 5 + i * dx, z = -5.9 + (j + (i & 1) * .5) * -dz + 1.2, cx = mix(4.6, 5.4, Math.max(0, Math.min(1, (-3.2 - z) / 5.4))), d = Math.max(0, Math.hypot(Math.max(0, Math.abs(x - cx) - 1.25), Math.max(0, -8.6 - z - 1), Math.max(0, z + 3.4)));
        if (d > 1.7) continue;
        const edge = d > .25, h = edge ? y - .2 - d * R(.25, .75) + (Math.sin(i * 2.7 + j * 1.9) > .86 && Math.abs(x - 5) > 2 ? R(.5, 1.2) : 0) : y - .012 + Math.sin(i * 5.1 + j * 3.3) * .014;
        K.put('rock', K.pick(C), new THREE.CylinderGeometry(r * .985, r * .985, h + 2, 6), x, h / 2 - 1, z, 0, PI / 6);
        if (edge && d < 1.2 && Math.sin(i * 3.7 + j * 7.1) > .1) lava.push([x + r, z]);
      }
      for (let i = 0; i < 16; i++) { const a = R(0, 7), q = R(10.4, 17), s = i % 2 ? 1 : -1, x = s * q, z = R(-4.6, -2.2), h = R(.2, 1.7); for (let k = 0; k < 4; k++) K.put('rock', K.pick(C), new THREE.CylinderGeometry(.4, .4, h + 1.4 - k * .22, 6), x + [0, dx, 0, dx][k] * .93, (h - k * .22) / 2 - .4, z + [0, dz / 2, dz, -dz / 2][k] * .93, 0, PI / 6); }
      K.mark('lava', 0, 0, 0, { cracks: [[-2.6, .9, 2.4, .35], [-9.6, 1.6, 3, -.5], [3.2, 6.4, 3.4, .9], [-12.4, 6.2, 2.6, .2], [10.8, 3.4, 2.8, -.4], [8.9, 9.2, 3, .6]] });
      K.at(-7.2, LAND, 3.6, .5, () => { dome(K, '#c96a34', '#d8d5cc'); });
      K.at(-3.5, LAND, 1.6, -.3, () => { for (let i = 0; i < 3; i++) K.pole('plain', '#a9adae', [Math.cos(i * 2.1) * .42, 0, Math.sin(i * 2.1) * .42], [0, 1.25, 0], .016); K.box('plain', '#d9b23a', .24, .2, .2, 0, 1.36, 0); K.cyl('plain', '#22282b', .06, .07, .14, 0, 1.36, .15, PI / 2); }); // 측량기
      K.at(-5.2, LAND, 1.9, .3, () => { K.box('plain', '#33383c', .8, .42, .5, 0, .21, 0); K.box('plain', '#c96a34', .82, .05, .52, 0, .33, 0); K.box('plain', '#4a5358', .34, .02, .26, .12, .44, 0); K.box('plain', '#9fd0c4', .3, .2, .015, .12, .54, -.12, -.25); });
      K.pole('plain', '#a9adae', [-9.4, LAND, 2.2], [-9.4, 3.2, 2.2], .025); for (const [s, h] of [[.5, 2.9], [.36, 2.6]]) K.pole('plain', '#a9adae', [-9.4 - s, h, 2.2], [-9.4 + s, h, 2.2], .012); K.box('cloth', '#c96a34', .5, .3, .01, -9.12, 3.02, 2.24, 0, 0, -.05);
      K.chair(-5.9, LAND, 5, -2.4, '#c96a34'); K.cooler(-8.9, LAND, 5.2, .7, '#c96a34'); K.rodRest(5.9, y, -8.2, -.1, '#c96a34'); K.tackle(4.6, y, -7.6, .5, '#33383c'); K.lantern(6.3, y, -7.2, 1.2); K.lamp(6.3, y + .4, -7.2);
    },

    // 늪: 삐뚤빼뚤한 널길, 매단 등, 가라앉은 배
    swamp(K) {
      const { R } = K, y = .44, W = { color: '#6b6250', beam: '#4a4236', worn: 1.5, wide: .2, gap: .035, post: .075, every: 1.6, first: .3, high: (i, s) => ((i + (s > 0 ? 1 : 0)) % 3 ? 0 : R(.5, 1.05)) };
      K.deck([3.3, -3], [5.95, -5.95], .55, y, W); K.deck([5.95, -5.8], [4.05, -8.7], .55, y, W); K.deck([4, -8.5], [6.1, -10.75], .78, y, W);
      const hang = (x, z, lean, h) => { K.pole('bark', '#544a3c', [x, DEEP, z], [x + lean * .4, h, z], .085, .05); K.pole('bark', '#544a3c', [x + lean * .4, h, z], [x + lean * 1.15, h + .1, z + .1], .045, .02, 6); K.pole('plain', '#2c2a26', [x + lean, h + .08, z + .08], [x + lean, h - .22, z + .08], .006); K.lantern(x + lean, h - .52, z + .08, 1.15); K.lamp(x + lean, h - .3, z + .08); };
      hang(6.9, -5.6, -.75, 2.2); hang(3.1, -9, .7, 2.05); hang(-6.2, 1.2, .6, 2.3); hang(-9.2, 3.8, .7, 2.1);
      K.at(-10.6, -.34, -4.9, .55, () => { rowboat(K, '#5a5140'); }, 1, .06, .32); // 물에 반쯤 잠긴 헌 배
      for (const [x, z] of [[-1.4, -5.4], [1.1, -7.6], [9.8, -5.2], [-4.6, -6.8], [12.4, -8.4], [2.3, -11.6]]) for (let i = 0; i < 3; i++) { const a = i * 2.2 + x; K.pole('bark', '#51493b', [x + Math.cos(a) * .2, DEEP, z + Math.sin(a) * .2], [x + Math.cos(a) * .3, R(.1, .8), z + Math.sin(a) * .3], .13, .05, 7); } // 물에서 솟은 옛 뿌리
      K.at(-6.8, LAND, 2.8, .3, () => { K.barrel(0, 0, 0, '#5a4c38', .85); K.lantern(0, .7, 0, 1.5); K.crate(1, 0, .2, .4, '#5f523f'); K.crate(1.1, .5, .15, .9, '#6b5c46', .7); K.net(-.9, .02, .9, .7); for (let i = 0; i < 3; i++) K.pole('log', '#6b5c46', [-1 - i * .12, 0, -.2], [-.8 - i * .1, 1.9 + i * .2, -.6], .02); });
      stiltHut(K, -13.6, -9.6, .7); K.rodRest(5.5, y, -10.2, -.6, '#4a5a34'); K.bucket(4.6, y, -9.5, '#5d665c');
    },

    // 수정 동굴: 바위 턱, 옛 광산의 선로와 수레
    cave(K) {
      const { R } = K, y = .44, C = ['#5f6680', '#555b74', '#6a7190'];
      K.rock('rock', C[0], 3.7, 5.3, y - 1.22, -5.1, 2.25, 1.6, 3.4, .775, 0); K.rock('rock', C[1], 7.3, 5.7, y - .96, -8, 1.95, 1.3, 1.85, .74, .4); for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; K.rock('rock', K.pick(C), i * 1.7, 5.4 + s * R(1.9, 2.5), R(-.5, -.1), -3.8 - i * .62, R(.4, .75), R(.35, .7), R(.4, .7)); }
      // 선로와 침목
      const line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, a = Math.atan2(ux, uz); for (let t = .2; t < L; t += .55) K.box('log', '#5d4d40', 1.05, .09, .16, x0 + ux * t, LAND + .03, z0 + uz * t, 0, a + R(-.04, .04)); for (const s of [-1, 1]) { K.box('rust', '#7a5a48', .05, .09, L, (x0 + x1) / 2 + uz * s * .36, LAND + .12, (z0 + z1) / 2 - ux * s * .36, 0, a); } };
      line(2.6, 12, 2.1, 1.2); mineCart(K, 2.38, LAND + .16, 3.9, .046, 1); line(-9, 11.5, -8, 2.4); mineCart(K, -8.35, LAND + .16, 5.4, -.11, 0);
      for (const z of [8, 11.5]) for (const cx of [2.5]) { for (const s of [-1, 1]) K.pole('log', '#6b5846', [cx + s * 1.25, LAND - .1, z], [cx + s * 1.1, 2.7, z], .13, .12); K.pole('log', '#6b5846', [cx - 1.5, 2.75, z], [cx + 1.5, 2.8, z], .13); K.lantern(cx - .7, 2.3, z, 1.2); K.lamp(cx - .7, 2.4, z); } // 갱목
      K.lampPost(3.75, y, -8.9, .3, 1.9, 'log', '#6b5846'); K.lampPost(-4.8, LAND, 1.6, -.4, 2, 'log', '#6b5846');
      K.at(-6.5, LAND, 2.2, .4, () => { K.crate(0, 0, 0, 0, '#6b5846'); K.crate(.85, 0, .1, .5, '#75614d'); K.crate(.35, .5, .05, .2, '#6b5846', .8); K.barrel(-.9, 0, .1, '#5d4d3e', .8); K.pole('log', '#8a7050', [1.7, 0, .4], [1.55, .95, .1], .02); K.box('rust', '#6e6a68', .62, .05, .05, 1.55, .97, .1, 0, .3, .12); K.pole('log', '#8a7050', [1.95, 0, .3], [1.7, 1, 0], .018); K.box('rust', '#6e6a68', .24, .3, .02, 1.96, .12, .32, .3); });
      K.rodRest(5.9, y, -8.4, -.1, '#5a6ad0'); K.tackle(4.9, y, -7.6, .3, '#3c4460');
    },

    // 물에 잠긴 신전: 이끼 낀 돌 둑길과 난간, 화로
    temple(K) {
      const { R } = K, y = .52, G = '#a6a48e', H = '#b5b29c';
      K.box('mossy', G, 3, 2.4, 8.2, 5.5, y - 1.32, -7.1);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) K.box('plain', K.pick([G, H, '#9b9a86']), .99, .16, .9, 4.5 + j + R(-.01, .01), y - .08 + R(-.012, .012), -3.3 - i * .92, R(-.008, .008), R(-.01, .01), R(-.008, .008));
      K.box('plain', H, 3.2, .14, .5, 5.5, y - .2, -2.75); K.box('plain', H, 3.6, .14, .5, 5.5, LAND + .02, -2.35);
      const gone = new Set(['1-4', '-1-2', '-1-6']);
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -3.5 - i * .92, x = 5.5 + s * 1.62; if (i % 4 === 0) { K.box('plain', H, .36, .95, .36, x, y + .4, z); K.box('plain', H, .46, .1, .46, x, y + .92, z); Object.assign(K.put('plain', H, P.ball(.17, 12, 9), x, y + 1.1, z), { smooth: true }); continue; } if (gone.has(s + '-' + i)) { K.rock('rock', G, i, x + s * .5, -.2, z, .3, .3, .3); continue; } K.lathe('plain', H, [[.1, 0], [.11, .06], [.06, .12], [.1, .3], [.07, .44], [.1, .52]], x, y, z, 1, 10); if (!gone.has(s + '-' + (i + 1))) K.box('plain', H, .26, .1, .96, x, y + .57, z - .02); }
      for (const s of [-1, 1]) K.at(5.5 + s * 1.05, y, -10.55, 0, () => { K.cyl('plain', H, .2, .26, .5, 0, .25, 0); K.lathe('rust', '#8a7348', [[0, 0], [.14, .02], [.34, .18], [.36, .24], [.31, .2], [0, .1]], 0, .5, 0); K.fire(0, .66, 0, .62); });
      for (let i = 0; i < 4; i++) K.box('mossy', G, 3 - i * .1, .4, .4, 5.5, y - .5 - i * .28, -11.4 - i * .36); // 물속으로 이어지는 계단
      const column = (x, z, h, r = .42) => { K.box('plain', H, r * 2.7, .26, r * 2.7, x, K.height(x, z) + .1, z); K.cyl('plain', H, r * .93, r, h, x, K.height(x, z) + h / 2 + .2, z, 0, 0, 0, 18); for (let i = 0; i < 12; i++) K.box('plain', '#8d8c78', .035, h * .98, .035, x + Math.cos(i * PI / 6) * r * .97, K.height(x, z) + h / 2 + .2, z + Math.sin(i * PI / 6) * r * .97, 0, -i * PI / 6); };
      column(-6.6, 2.8, 1.5); column(-9.4, 1.4, 2.6); column(9.4, .5, .9); K.at(-4.7, LAND + .36, 3.9, .7, () => K.cyl('plain', H, .38, .41, 2.1, 0, 0, 0, 0, 0, PI / 2, 18)); K.at(10.9, LAND + .34, 1.9, -.5, () => { K.cyl('plain', H, .38, .4, 1.3, 0, 0, 0, 0, 0, PI / 2, 18); K.box('plain', H, .3, 1, 1, .95, .1, 0, .3); });
      for (const [x, z, s] of [[-8, 4, .5], [-3.6, 4.6, .35], [8.6, 2.2, .4], [-11.4, 3.2, .6]]) K.at(x, LAND, z, x, () => K.box('mossy', G, s * 1.6, s, s * 1.2, 0, s * .4, 0, R(-.1, .1), 0, R(-.12, .12)));
      K.rodRest(5.9, y, -9.6, -.08, '#3a6a5c'); K.tackle(4.7, y, -9.4, .4, '#4a5a44');
    },

    // 난파선 바다: 떠내려온 갑판 조각이 발판
    wreck(K) {
      const { R } = K, y = .56, W = '#7d6d5a', D = '#54483c';
      K.deck([5.5, -2.7], [5.5, -10.7], 1.5, y, { color: W, beam: D, worn: 1, wide: .23, gap: .02, every: 0, thick: .07 });
      for (let i = 0; i < 7; i++) { const z = -3.8 - i * 1.12; for (const [s, h] of [[-1, 1.5 - Math.abs(i - 3) * .22], [1, .1]]) { const x = 5.5 + s * 1.5; K.pole('log', D, [5.5 + s * .4, -1.5, z], [x + s * .1, -.3, z], .14, .13); K.pole('log', D, [x + s * .1, -.3, z], [x + s * .22, y + h, z], .13, .08); } } // 뱃전의 늑골
      for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++) if (!(j === 3 && k)) K.box('board', W, .05, .26, R(3, 3.9), 3.72 - j * .03, y - .75 + j * .32, -5.1 - k * 3.7, 0, 0, .06);
      K.box('board', D, .16, .14, 7.6, 7.02, y + .05, -6.9);
      // 부러진 돛대와 찢어진 돛
      K.pole('log', '#6e5c48', [4.7, -.5, -8.3], [4.45, 4.2, -8.6], .19, .13, 12); K.pole('log', '#6e5c48', [3.2, 3.2, -8.5], [6.3, 3.55, -8.6], .07, .05); for (let i = 0; i < 9; i++) { const t = i / 9, L = 1.1 + Math.sin(i * 2.1) * .35 + (i > 6 ? -.6 : 0); K.box('cloth', i % 3 ? '#b5a98c' : '#a89b7e', .345, L, .012, 3.35 + i * .335, 3.22 + t * .34 - L / 2, -8.55 + Math.sin(i * .9) * .05, .06 * Math.sin(i), .16 * Math.sin(i * 1.3)); }
      K.rope('#a08f6a', [4.45, 4.1, -8.6], [6.98, y + .1, -4.3], .25, .02); K.rope('#a08f6a', [4.45, 4.1, -8.6], [3.75, y + .9, -5], .2, .02);
      cannon(K, 6.1, y, -5.4, PI / 2 + .25); K.barrel(4.4, y, -4.6, '#6f583e'); K.barrel(4.5, y + .33, -5.7, '#6f583e', .9, PI / 2 - .05); K.crate(6.3, y, -9.4, .3, '#7a6448'); K.coil('#a08f6a', 5.6, y, -7.4, .26); K.lantern(6.3, y + .5, -9.4, 1.3); K.lamp(6.3, y + 1, -9.4); K.rodRest(5.5, y, -9.7, 0, '#6a3a2c');
      // 난파선 널을 쌓아 피운 불
      K.at(-6.5, LAND, 3, 0, () => { K.cyl('rock', '#3a342e', .8, .95, .05, 0, .01, 0, 0, 0, 0, 16); for (let i = 0; i < 8; i++) { const a = i * .785; K.at(0, 0, 0, -a, () => K.box('board', i % 2 ? '#4a3d32' : W, .22, 1.25, .05, .33, .5, 0, 0, 0, .52)); } K.fire(0, .25, 0, 1.35); K.mark('smoke', 0, 1.5, 0, { big: .8 }); });
      K.at(-8.2, LAND, 3.6, 1.3, () => K.box('board', W, 1.8, .09, .34, 0, .32, 0)); K.crate(-8.5, LAND, 3.2, 1.1, '#6f5c45', .6); K.crate(-7.9, LAND, 4.2, 1.5, '#6f5c45', .6); K.barrel(-4.7, LAND, 4.6, '#6f583e');
      sailTent(K, -5.4, 8.8, .28); ribs(K, 12.2, 7.4, .85); K.at(8.2, -.08, 4.2, 0, () => cannon(K, 0, LAND, 0, 2.5), 1, .08, -.12); shot(K, 7.3, 3.5);
      K.at(10.6, LAND - .1, .5, .8, () => { K.box('board', '#8a6a3a', .9, .5, .56, 0, .25, 0); for (const s of [-.3, .3]) K.box('rust', '#6a5a4c', .07, .53, .59, s, .25, 0); K.at(0, .5, -.28, 0, () => { K.cyl('board', '#8a6a3a', .28, .28, .9, 0, .02, .2, 0, 0, PI / 2, 14); }, 1, -.9); for (let i = 0; i < 30; i++) K.cyl('plain', '#e0b53e', .035, .035, .008, R(-.38, .38), .5 + R(0, .06), R(-.2, .22), R(-.4, .4), 0, R(-.4, .4), 9); }); // 열린 보물 상자
    },

    // 구름 위: 떠 있는 대리석 원판을 디디고 간다
    cloud(K) {
      const { R } = K, y = .4, M = '#e6e0dc', gold = '#c9a04a';
      const disc = (x, z, r) => { K.cyl('marble', M, r, r * .97, .2, x, y - .1, z, 0, 0, 0, 36); K.cyl('plain', gold, r + .025, r + .025, .06, x, y - .1, z, 0, 0, 0, 36); K.lathe('marble', '#d4cdd2', [[0, -.62], [r * .3, -.52], [r * .7, -.3], [r * .95, 0]], x, y - .2, z, 1, 30); };
      disc(5.4, -3.35, .98); disc(5, -5.05, .95); disc(5.55, -6.55, .72); disc(5.85, -7.65, .85); disc(5.35, -9.75, 1.72);
      for (let i = 0; i < 11; i++) { const a = -.5 + i / 10 * 4.1 - PI / 2, x = 5.35 + Math.cos(a) * 1.62, z = -9.75 - Math.sin(a) * -1.62; if (z > -8.4) continue; K.lathe('plain', gold, [[.05, 0], [.035, .06], [.02, .12], [.03, .3], [.02, .5], [.035, .62]], x, y, z, 1, 8); }
      for (let i = 0; i < 2; i++) Object.assign(K.put('plain', gold, new THREE.TorusGeometry(1.62, .025, 6, 40, 3.5), 5.35, y + .62 - i * .3, -9.75, PI / 2, 0, -PI - .18), { smooth: true });
      const orb = (x, by, z, h) => { K.lathe('marble', M, [[.22, 0], [.2, .05], [.1, .1], [.07, h * .5], [.1, h - .1], [.17, h - .04], [.17, h]], x, by, z, 1, 14); K.lathe('plain', gold, [[.17, 0], [.2, .05], [.13, .1]], x, by + h, z, 1, 14); K.glow(P.ball(.15, 16, 12), x, by + h + .2, z); K.lamp(x, by + h + .2, z); };
      orb(3.7, LAND, -2.2, 1.1); orb(7.1, LAND, -2.2, 1.1); orb(-4.9, LAND, 2, 1.1); orb(-8.3, LAND, 2, 1.1); orb(6.55, y, -10.6, .8);
      K.at(-6.6, LAND, 2.9, 0, () => { K.cyl('marble', M, 1.25, 1.35, .18, 0, .06, 0, 0, 0, 0, 36); K.cyl('plain', gold, 1.28, 1.28, .05, 0, .1, 0, 0, 0, 0, 36); for (const a of [2.2, 3.4, 4.6]) K.at(Math.cos(a) * .85, .15, Math.sin(a) * .85, -a + PI / 2, () => { K.box('marble', M, .8, .08, .34, 0, .42, 0); for (const s of [-1, 1]) K.box('marble', '#d4cdd2', .1, .4, .3, s * .28, .2, 0); }); });
      K.rodRest(5.6, y, -10.4, -.1, '#c9a04a'); K.tackle(4.5, y, -9.5, .5, '#8a9ac8');
    }
  };

  // ---- 한 덩어리로 ----
  // 방파제에 엉켜 쌓인 네 발 콘크리트
  function tetra(list, low) {
    const S = Clad.SKIN.concrete, parts = [], up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const d of [[0, 1, 0], [.94, -.33, 0], [-.47, -.33, .82], [-.47, -.33, -.82]]) { const v = new THREE.Vector3(...d).normalize(); parts.push({ geo: new THREE.CylinderGeometry(.2, .36, .95, low ? 6 : 10), color: '#a6a294', skin: S, smooth: true, m: new THREE.Matrix4().compose(v.clone().multiplyScalar(.42), new THREE.Quaternion().setFromUnitVectors(up, v), one) }); }
    return P.scatter(P.merge(parts, true, true), Clad.skin(), list.map(([x, y, z], i) => ({ x, y, z, s: .95 + (i * 37 % 10) * .02, rx: i * 1.7, ry: i * 2.3, rz: i * 1.1 })), !low);
  }
  // 얼음판: 가장자리가 깨진 두꺼운 얼음. 위에는 눈이 덮인다(Clad.frost)
  function iceShelf({ rim, y }, rnd) {
    const line = []; rim.forEach((p, i) => { const q = rim[Math.min(rim.length - 1, i + 1)]; for (let k = 0; k < 4 && (k === 0 || i < rim.length - 1); k++) { const t = k / 4, e = i === 0 || i === rim.length - 1 ? 0 : .16; line.push([mix(p[0], q[0], t) + (rnd() - .5) * e, mix(p[1], q[1], t) + (rnd() - .5) * e]); } });
    const pos = [], top = new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, -z)))).toNonIndexed().attributes.position.array;
    for (let i = 0; i < top.length; i += 3) pos.push(top[i], y, -top[i + 1]);
    const cx = 4.3, cz = -5.5, low = line.map(([x, z]) => [x + (cx - x) * .035 + (rnd() - .5) * .1, -.1 - rnd() * .06, z + (cz - z) * .035]), deep = line.map(([x, z]) => [x + (cx - x) * .13, -.62, z + (cz - z) * .13]);
    for (let i = 0, n = line.length; i < n; i++) { const j = (i + 1) % n, a = [line[i][0], y, line[i][1]], b = [line[j][0], y, line[j][1]]; for (const [p, q, r, s] of [[a, b, low[i], low[j]], [low[i], low[j], deep[i], deep[j]]]) pos.push(...p, ...q, ...r, ...q, ...s, ...r); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    // 위를 보는 면이 뒤집혔으면 바로 세운다
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < top.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); }
    return Object.assign(P.part(g, '#a4d3e6'), { skin: Clad.SKIN.marble });
  }
  // 땅이 갈라진 틈으로 비치는 용암
  function lavaCracks({ cracks }, height, rnd) {
    const pos = [], uv = [], idx = [];
    for (const [x, z, len, turn] of cracks) for (const [bend, l, o] of [[turn, len, 0], [turn + .9, len * .5, len * .1], [turn - 1.1, len * .42, -len * .15]]) {
      const n = 14, base = pos.length / 3; let px = x + Math.cos(turn) * o - Math.cos(bend) * (o ? 0 : l / 2), pz = z - Math.sin(turn) * o + Math.sin(bend) * (o ? 0 : l / 2), a = bend;
      for (let i = 0; i <= n; i++) { const t = i / n, w = .34 * Math.sin(Math.min(1, t * 1.25 + .12) * PI) ** .6 * (.7 + rnd() * .5) + .02; for (const s of [-1, 1]) { const qx = px + Math.sin(a) * w * s, qz = pz + Math.cos(a) * w * s; pos.push(qx, height(qx, qz) + .012, qz); uv.push(s, t * l + x); } a += (rnd() - .5) * .9; a += (bend - a) * .35; px += Math.cos(a) * l / n; pz -= Math.sin(a) * l / n; if (i < n) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { time: P.wind, grain: Sky.grain }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time; uniform sampler2D grain; varying vec2 vUv;
        void main() { // 가운데만 가늘게 달아오르고, 둘레는 그을린 채 땅으로 스며든다
          float jag = texture2D(grain, vec2(vUv.y * 0.13, 0.2)).b - 0.5, fine = texture2D(grain, vec2(vUv.x * 0.05 + 0.6, vUv.y * 0.31)).b, flow = texture2D(grain, vec2(vUv.x * 0.03, vUv.y * 0.07 - time * 0.003)).b;
          float d = abs(vUv.x + jag * 0.9) + (fine - 0.5) * 0.5, slit = smoothstep(0.24, 0.04, d), heat = smoothstep(0.62, 0.1, d) * 0.5;
          vec3 fire = mix(vec3(0.72, 0.1, 0.02), mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.8, 0.36), smoothstep(0.45, 0.75, flow)), slit) * (0.9 + 0.14 * sin(time * 1.3 + vUv.y * 2.0));
          float scorch = smoothstep(1.0, 0.45, abs(vUv.x) + (fine - 0.5) * 0.4);
          gl_FragColor = vec4(mix(vec3(0.05, 0.035, 0.03), fire, max(slit, heat * heat * 1.6)), max(slit, scorch * 0.78));
        }` }));
    m.renderOrder = 1;
    return m;
  }

  // 걷다가 부딪히는 것: 무릎과 가슴 사이에 걸리는 조각을 동그라미 몇 개로 바꾼다
  function barriers(list, id) {
    const out = [], box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), foot = (Controls.SPOTS[id] || Controls.SPOTS.lake).y;
    for (const p of list) {
      if (p.pass) continue;
      p.geo.computeBoundingBox(); box.copy(p.geo.boundingBox).getSize(size).multiply(e.setFromMatrixScale(p.m));
      const world = box.clone().applyMatrix4(p.m); world.getCenter(c);
      const floor = c.z < -3.4 ? foot : LAND;
      if (world.min.y > floor + 1.5 || world.max.y < floor + .42 || c.z < -13 || c.z > 17 || Math.abs(c.x) > 19) continue;
      // 바닥에 비친 모양의 긴 쪽을 따라 동그라미를 늘어놓는다
      const axes = [0, 1, 2].map(i => { const v = new THREE.Vector3().setFromMatrixColumn(p.m, i).normalize(); return { len: size.getComponent(i), x: v.x, z: v.z, flat: Math.hypot(v.x, v.z) }; }).filter(a => a.flat > .3).map(a => ({ ...a, len: a.len * a.flat })).sort((a, b) => b.len - a.len);
      const long = axes[0] || { len: .1, x: 1, z: 0, flat: 1 }, short = axes[1] ? axes[1].len : .05, r = Math.min(.9, Math.max(.05, short / 2)), n = Math.max(1, Math.ceil(long.len / Math.max(.3, r * 1.6)));
      if (n > 40) continue;
      for (let i = 0; i < n; i++) { const t = n > 1 ? (i / (n - 1) - .5) * Math.max(0, long.len - r * 2) / long.flat : 0; out.push([c.x + long.x * t, c.z + long.z * t, r]); }
    }
    return out;
  }

  // 장소 하나를 짓는다. 움직이거나 켜고 끌 것들은 world.js 가 돌린다
  function build(id, { scene, rnd, height, low }) {
    const K = kit({ rnd, height, low }), out = { fires: [], lamps: [], smoke: [], floats: [], spins: [], solid: [], walls: [], glow: null };
    (BUILD[id] || BUILD.lake)(K);
    for (const k of K.marks) {
      const { x, y, z } = k.at;
      if (k.kind === 'fire') { const f = P.flame(k.size); f.position.set(x, y, z); scene.add(f); out.fires.push({ x, y, z, size: k.size }); }
      else if (k.kind === 'lamp') out.lamps.push([x, y, z]);
      else if (k.kind === 'smoke') out.smoke.push([x, y, z, k.big]);
      else if (k.kind === 'solid') out.solid.push([x, z, k.r]);
      else if (k.kind === 'tetra') scene.add(tetra(k.list, low));
      else if (k.kind === 'ice') K.list.push(iceShelf(k, rnd));
      else if (k.kind === 'lava') scene.add(lavaCracks(k, height, rnd));
      else { const m = P.solid(k.parts); m.position.copy(k.at); scene.add(m); (k.kind === 'spin' ? out.spins : out.floats).push(Object.assign({ mesh: m }, k)); }
    }
    out.walls = barriers(K.list.concat(...K.marks.filter(k => k.parts).map(k => k.parts.map(p => Object.assign({}, p, { m: new THREE.Matrix4().makeTranslation(k.at.x, k.at.y, k.at.z).multiply(p.m) })))), id);
    scene.add(P.solid(K.list));
    const night = K.bright.filter(p => !p.keep), always = K.bright.filter(p => p.keep);
    if (night.length) { const m = new THREE.Mesh(P.merge(night, true), new THREE.MeshLambertMaterial({ vertexColors: true })); out.glow = m.material; scene.add(m); }
    if (always.length) scene.add(new THREE.Mesh(P.merge(always, true), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a5a8a' })));
    return out;
  }

  root.Places = { build, CLEAR };
})(this);
