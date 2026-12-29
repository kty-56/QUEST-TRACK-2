// 나무: 진짜 잎과 가지를 찍은 사진(assets/world/leaves)을 가지마다 붙여 만든다.
// 심을 때는 보는 방향이 비슷한 나무끼리 한 덩어리로 합쳐서, 숲 전체를 몇 번만에 그린다
(function (root) {
  'use strict';
  const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 그림 한 장(2048 x 2560): 512 칸 네 줄은 가지, 맨 아랫줄은 나무껍질 여덟 가지
  const ROWS = 5, CELL = { fir: 0, fir2: 1, pine: 2, snowy: 3, ash: 4, laurel: 5, birch: 6, mixed: 7, bloom: 8, bloom2: 9, frond: 10, fern: 12, moss: 13, twig: 14, heart: 15 };
  const BARK = { pine: 0, brown: 1, cherry: 2, palm: 3, birch: 4, willow: 5, dark: 6, dead: 7 };
  // 칸마다 사진의 평균 색. 원하는 색을 이것으로 나눠 곱한다
  const MEAN = { 0: [55, 65, 31], 1: [53, 62, 30], 2: [58, 55, 35], 3: [155, 162, 150], 4: [91, 108, 42], 5: [69, 74, 21], 6: [101, 112, 49], 7: [94, 97, 32], 8: [191, 160, 169], 9: [189, 159, 167], 10: [104, 113, 65], 12: [84, 90, 42], 13: [121, 135, 104], 14: [125, 109, 98], 15: [101, 103, 29] };
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  // 사진의 색을 원하는 색으로 끌어당긴다. pull 1 이면 평균이 딱 그 색
  const dye = (cell, hex, pull = 1) => (hex ? rgb(hex).map((v, i) => mix(1, v / Math.max(36, MEAN[cell][i]), pull)) : [1, 1, 1]);
  const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // ---- 모양 쌓기 ----
  function kit(tall) {
    const pos = [], nor = [], col = [], uv = [], gust = [], idx = [];
    // gust: [바람에 휘는 정도, 잎이 파르르 떠는 정도]
    const put = (p, n, c, l, u, v, flit) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c[0] * l, c[1] * l, c[2] * l); uv.push(u, v); gust.push(Math.pow(clamp(p.y / tall, 0, 1.2), 1.7), flit); return pos.length / 3 - 1; };
    const r = V(), a = V(), n1 = V();
    return {
      // 껍질을 두른 줄기. path = [[x, y, z, 굵기]...]
      tube(path, sides, bark, tint = [1, 1, 1], lift = 0) {
        let run = 0, last = null;
        const tri = t => { t = Math.abs(t % 2); return t > 1 ? 2 - t : t; };
        path.forEach(([x, y, z, w], i) => {
          const b = path[Math.max(0, i - 1)], e = path[Math.min(path.length - 1, i + 1)], d = V(e[0] - b[0], e[1] - b[1], e[2] - b[2]).normalize(), s = V(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), t = d.clone().cross(s);
          if (i) run += Math.hypot(x - b[0], y - b[1], z - b[2]);
          const ring = [];
          for (let k = 0; k <= sides; k++) {
            const q = k / sides * PI * 2; n1.copy(s).multiplyScalar(Math.cos(q)).addScaledVector(t, Math.sin(q));
            a.set(x + n1.x * w, y + n1.y * w, z + n1.z * w);
            ring.push(put(a, n1, tint, .62 + .3 * clamp(n1.y * .5 + .5, 0, 1) + lift, (bark + .06 + .88 * tri(k / sides * 4)) / 8, (4.02 + .96 * tri(run / 1.1)) / ROWS, 0));
          }
          if (last) for (let k = 0; k < sides; k++) idx.push(last[k], last[k + 1], ring[k], last[k + 1], ring[k + 1], ring[k]);
          last = ring;
        });
      },
      // 가지 사진 한 장. p 에서 d 쪽으로 len 만큼 뻗고 앞면은 f 쪽. segs 로 나눠 bend 만큼 위로 휘고, fold 만큼 가운데를 접는다
      card(p, d, f, len, wide, cell, tint, l0, l1, n, { segs = 1, bend = 0, fold = 0, hang = false, flit = 1 } = {}) {
        const cx = cell % 4, cy = Math.floor(cell / 4), long = cell === CELL.frond;
        r.crossVectors(d, f).normalize();
        const cols = fold ? [-1, 0, 1] : [-1, 1];
        let last = null;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs, ring = [];
          for (const s of cols) {
            a.copy(p).addScaledVector(d, len * t).addScaledVector(r, s * wide / 2);
            a.y += len * bend * t * t;
            if (s) a.addScaledVector(f, -Math.abs(s) * fold * wide / 2);
            n1.copy(n).addScaledVector(r, s * .3).normalize();
            const across = .5 + s * .485, along = hang ? t : 1 - t;
            ring.push(put(a, n1, tint, mix(l0, l1, t), long ? (cx + .01 + 1.97 * t) / 4 : (cx + across) / 4, long ? (cy + .02 + across * .975) / ROWS : (cy + .012 + along * .98) / ROWS, flit * t));
          }
          if (last) for (let k = 0; k < cols.length - 1; k++) idx.push(last[k], last[k + 1], ring[k], last[k + 1], ring[k + 1], ring[k]);
          last = ring;
        }
      },
      done: () => ({ pos, nor, col, uv, gust, idx })
    };
  }

  // d 에 수직이면서 want 쪽을 보는 방향
  const facing = (d, want) => { const f = want.clone().addScaledVector(d, -want.dot(d)); return f.lengthSq() < 1e-4 ? V(d.y, -d.x, 0).normalize() : f.normalize(); };
  const jitter = (rand, k) => V((rand() - .5) * k, (rand() - .5) * k, (rand() - .5) * k);

  // ---- 나무 종류 ----
  // 전나무: 줄기를 돌아가며 뻗은 가지. 아래는 처지고 위는 들린다. 가지마다 조금씩 돌아 있어 옆에서 봐도 바늘잎이 보인다
  function fir({ seed, tint, snow, tall = 4.3, wide = 1.22, count = 128, few }) {
    const k = kit(tall), rand = dice(seed), n = V(), cells = snow ? [CELL.snowy, CELL.snowy, CELL.fir] : [CELL.fir, CELL.fir2];
    k.tube([[0, -.15, 0, .115], [0, .3, 0, .085], [.02, 1.6, 0, .062], [-.01, 3, .01, .034], [0, tall - .1, 0, .008]], 6, BARK.pine, [.8, .8, .85]);
    if (few) count = 60;
    for (let i = 0; i < count; i++) {
      const t = Math.pow(i / count, 1.12), y = mix(.34, tall - .32, t), gap = .84 + .3 * Math.sin(i * .9 + seed) * Math.sin(i * .31), reach = (wide * Math.pow(1 - t, .82) + .15) * gap, a = i * 2.39996 + (rand() - .5) * .7, len = reach * (.8 + rand() * .36), up = mix(-.42, .8, t) + (rand() - .5) * .3;
      const d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)), cell = cells[Math.floor(rand() * cells.length)], side = V(-Math.sin(a), 0, Math.cos(a)), roll = (rand() - .5) * 2.1, f = facing(d, UP.clone().multiplyScalar(Math.cos(roll)).addScaledVector(side, Math.sin(roll)));
      const l = mix(.72, 1.1, t) * (.84 + rand() * .32);
      n.set(d.x * .8, .55, d.z * .8).normalize();
      k.card(V(d.x * .02, y, d.z * .02), d, f, len, len * .9 + .12, cell, dye(cell, cell === CELL.snowy ? null : tint), l * .4, l * 1.14, n, { segs: t < .5 && !few ? 2 : 1, bend: mix(.14, .03, t), fold: .22, flit: .5 });
    }
    for (let i = 0; i < 9; i++) { // 줄기 둘레의 어두운 속가지
      const a = i * 2.4, d = V(Math.cos(a) * .3, 1, Math.sin(a) * .3).normalize(), y = .3 + i * .36, w = 1.05 * (1 - i / 11);
      k.card(V(0, y, 0), d, facing(d, V(Math.sin(a), 0, -Math.cos(a))), Math.min(1, (tall - y) * .62), w, CELL.fir, dye(CELL.fir, tint), .3, .52, V(Math.cos(a), .5, Math.sin(a)).normalize(), { flit: .2 });
    }
    k.card(V(0, tall - .56, 0), UP, V(1, 0, 0), .66, .34, CELL.fir, dye(CELL.fir, tint), .9, 1.15, UP); k.card(V(0, tall - .56, 0), UP, V(0, 0, 1), .66, .34, CELL.fir, dye(CELL.fir, tint), .9, 1.15, UP);
    return k.done();
  }

  // 넓은 잎 나무: 울퉁불퉁한 수관 안팎을 잎 달린 가지로 채운다
  function broad({ seed, cells, tints, bark = BARK.brown, wood = [1, 1, 1], tall = 4.1, mid = 2.4, wide = 1.56, high = 1.6, limbs = 8, count = 250, size = .62, girth = .1, lumps = 13, droop = 0, few, bare = .16, lean = .14 }) {
    const k = kit(tall), rand = dice(seed), c = V(lean * .6, mid, 0), n = V();
    if (few) { count = Math.round(count * .42); size *= 1.42; limbs = Math.min(limbs, 4); }
    const bumps = Array.from({ length: lumps }, (_, i) => { const y = 1 - 2 * (i + .5) / lumps, a = i * 2.4 + rand() * 1.2, s = Math.sqrt(1 - y * y); return { d: V(Math.cos(a) * s, y * .92 + .06, Math.sin(a) * s).normalize(), k: .16 + rand() * .42, hue: Math.floor(rand() * tints.length) }; });
    const lump = d => { let best = bumps[0], m = 0; for (const b of bumps) { const q = Math.pow(Math.max(0, d.dot(b.d)), 7) * b.k; if (q > m) { m = q; best = b; } } return { far: .7 + m, on: clamp(m / best.k, 0, 1), hue: best.hue }; };
    if (girth) {
      const top = mid + high * .35, at = t => V(lean * Math.sin(t * 2.2) * t, mix(-.15, top, t), lean * .5 * Math.sin(t * 3.1));
      k.tube([0, .07, .16, .4, .7, 1].map((t, i) => { const p = at(t); return [p.x, p.y, p.z, girth * [1.75, 1.18, 1, .84, .6, .2][i]]; }), few ? 5 : 8, bark, wood);
      for (let i = 0; i < limbs; i++) {
        const t = mix(.4, .92, i / limbs), a = i * 2.4 + rand() * .7, e = mix(.2, 1.05, i / limbs) + (rand() - .5) * .3, d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), p = at(t), q = c.clone().add(V(d.x * wide, d.y * high, d.z * wide).multiplyScalar(lump(d).far * .82)), m = p.clone().lerp(q, .5); m.y -= .1 * p.distanceTo(q) * (1 - droop); const w = girth * mix(.52, .3, i / limbs);
        k.tube([[p.x, p.y, p.z, w], [m.x, m.y, m.z, w * .62], [q.x, q.y, q.z, w * .16]], few ? 3 : 5, bark, wood);
      }
    }
    const y0 = mid - high, y1 = mid + high;
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + .5) / count, a = i * 2.39996 + rand() * .5, s = Math.sqrt(1 - y * y), d = V(Math.cos(a) * s, y, Math.sin(a) * s), o = lump(d);
      if (y < -.62 && rand() < .55 || rand() < bare * (1 - o.on)) continue; // 덩어리 사이로는 하늘이 비친다
      const deep = .56 + .48 * Math.sqrt(rand()), p = c.clone().add(V(d.x * wide, d.y * high, d.z * wide).multiplyScalar(o.far * deep)), len = size * (.78 + rand() * .46);
      const g = d.clone().multiplyScalar(.85).addScaledVector(UP, .42 - droop * 1.5).add(jitter(rand, 1.1)).normalize(), f = facing(g, d.clone().multiplyScalar(.55).addScaledVector(UP, .4).add(jitter(rand, 1.5)));
      const cell = cells[Math.floor(rand() * cells.length)], tint = dye(cell, tints[rand() < .8 ? o.hue : Math.floor(rand() * tints.length)]);
      const l = mix(.5, 1.06, clamp((deep - .5) / .5, 0, 1)) * mix(.8, 1.12, clamp((p.y - y0) / (y1 - y0), 0, 1)) * mix(.84, 1.08, o.on) * (.88 + rand() * .24);
      n.copy(d).addScaledVector(UP, .32).addScaledVector(f, .4).normalize();
      k.card(p.addScaledVector(g, -len * .52), g, f, len, len * (.94 + rand() * .2), cell, tint, l * .74, l * 1.1, n, { flit: 1 });
    }
    return k.done();
  }

  // 소나무: 굽은 붉은 줄기, 위쪽에 몰린 가지마다 바늘잎이 구름처럼 납작하게 앉는다
  function pine({ seed, tint, few, blown = 0 }) {
    const tall = 4.2, k = kit(tall), rand = dice(seed), n = V(), turn = rand() * 6, S = (rand() < .5 ? -1 : 1) * (.2 + rand() * .22);
    const at = t => V(Math.sin(t * 2.6 + turn) * S * t - Math.sin(turn) * 0 + blown * t * t * .9, mix(-.15, 3.7, t), Math.cos(t * 2.1 + turn) * S * .6 * t);
    k.tube([0, .06, .22, .42, .62, .82, 1].map((t, i) => { const p = at(t); return [p.x, p.y, p.z, [.17, .115, .098, .084, .066, .044, .016][i]]; }), few ? 5 : 8, BARK.pine, [1.25, 1.02, .84]);
    const tuft = (c, r, flat, count) => {
      if (few) { count = Math.round(count * .55); r *= 1.12; }
      for (let i = 0; i < count; i++) {
        const y = 1 - 1.55 * (i + .5) / count, a = i * 2.4 + rand(), s = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * s, y, Math.sin(a) * s), q = (.45 + .5 * Math.sqrt(rand())) * r, p = c.clone().add(V(d.x * q, d.y * q * flat, d.z * q)), len = r * (.66 + rand() * .34);
        const g = d.clone().multiplyScalar(.8).addScaledVector(UP, .75).add(jitter(rand, .8)).normalize(), f = facing(g, UP.clone().multiplyScalar(.7).add(d).add(jitter(rand, 1.2))), l = mix(.62, 1.12, clamp((y + .55) / 1.5, 0, 1)) * (.86 + rand() * .26);
        n.copy(d).addScaledVector(UP, .7).normalize();
        k.card(p.addScaledVector(g, -len * .5), g, f, len, len * 1.12, CELL.pine, dye(CELL.pine, tint), l * .6, l * 1.14, n, { flit: .6 });
      }
    };
    const limbs = 12;
    for (let i = 0; i < limbs; i++) {
      const t = mix(.42, .97, i / (limbs - 1)), p = at(t), a = turn + i * 2.4 + rand() * .5, len = mix(1.3, .4, i / (limbs - 1)) * (.62 + rand() * .62), rise = mix(.02, .42, i / (limbs - 1)) + rand() * .12, q = V(p.x + Math.cos(a) * len + blown * .5, p.y + rise * len + .08, p.z + Math.sin(a) * len), m = p.clone().lerp(q, .55); m.y -= .1 * len;
      k.tube([[p.x, p.y, p.z, .05 - i * .003], [m.x, m.y, m.z, .034 - i * .002], [q.x, q.y, q.z, .012]], few ? 3 : 5, BARK.pine, [1.2, 1, .84]);
      tuft(q, .52 - i * .012, .5, 11); if (len > .7) tuft(m.clone().lerp(q, .3).add(V(-Math.sin(a) * .3, .12, Math.cos(a) * .3)), .4, .5, 7);
    }
    tuft(at(1).add(V(0, .12, 0)), .56, .62, 15);
    return k.done();
  }

  // 야자수: 휜 줄기 끝에서 긴 잎이 사방으로 처진다. date 는 대추야자(곧고 잎이 많고 은빛)
  function palm({ seed, tint, few, date }) {
    const tall = 4.4, k = kit(tall), rand = dice(seed), top = date ? 3.35 : 3.55, S = date ? .12 : .95, at = t => V(-S * .5 + S * t * t, mix(-.12, top, t), Math.sin(t * 2) * S * .12), head = at(1), n = V();
    k.tube(Array.from({ length: 7 }, (_, i) => { const t = i / 6, p = at(t); return [p.x, p.y, p.z, i ? mix(.13, .085, t) + (date ? .03 : 0) : .2]; }), few ? 6 : 9, date ? BARK.dark : BARK.palm, date ? [1.35, 1.22, 1.05] : [.92, .88, .82]);
    const fronds = (date ? 34 : 24) * (few ? .6 : 1);
    for (let i = 0; i < fronds; i++) {
      const t = i / fronds, a = i * 2.39996 + rand() * .3, old = t < .2, up = mix(-.75, 1.25, Math.pow(t, .8)) + (rand() - .5) * .2, d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)), len = (date ? 1.5 : 1.85) * (.86 + rand() * .26) * (t > .9 ? .7 : 1), l = mix(.62, 1.12, t) * (.9 + rand() * .2);
      n.set(d.x * .4, .9, d.z * .4).normalize();
      k.card(head.clone().add(V(d.x * .05, (rand() - .5) * .14, d.z * .05)), d, facing(d, UP), len, len * (date ? .42 : .52), CELL.frond, dye(CELL.frond, old ? '#8d7a4c' : tint, old ? .9 : 1), l * .7, l * 1.1, n, { segs: few ? 3 : 5, bend: -mix(.28, .72, 1 - Math.abs(t - .55)), fold: date ? .34 : .5, flit: .9 });
    }
    return k.done();
  }

  // 늪나무: 밑동이 넓게 퍼지고, 가지마다 이끼가 수염처럼 늘어진다
  function mire({ seed, tints, few }) {
    const tall = 4.3, k = kit(tall), rand = dice(seed), n = V(), lean = (rand() - .5) * .5, at = y => V(lean * Math.pow(Math.max(0, y) / 3.8, 1.5), y, lean * .4 * Math.sin(y));
    k.tube([[-.4, .46], [0, .34], [.3, .24], [.8, .17], [1.7, .135], [2.7, .1], [3.5, .05], [3.95, .015]].map(([y, w]) => { const p = at(y); return [p.x, p.y, p.z, w]; }), few ? 6 : 10, BARK.willow, [.78, .78, .72]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + rand() * .6; k.tube([[Math.cos(a) * .2, .42, Math.sin(a) * .2, .07], [Math.cos(a) * .42, .05, Math.sin(a) * .42, .085], [Math.cos(a) * .66, -.35, Math.sin(a) * .66, .07]], 5, BARK.willow, [.72, .72, .68]); }
    const leaf = (p, d, len, l) => { const cell = rand() < .6 ? CELL.fern : CELL.ash, g = d.clone().multiplyScalar(.9).addScaledVector(UP, .3).add(jitter(rand, .9)).normalize(), f = facing(g, UP.clone().add(jitter(rand, 1.2))); n.copy(d).addScaledVector(UP, .8).normalize(); k.card(p.clone().addScaledVector(g, -len * .45), g, f, len, len, cell, dye(cell, tints[Math.floor(rand() * tints.length)]), l * .68, l * 1.08, n); };
    const limbs = few ? 7 : 11;
    for (let i = 0; i < limbs; i++) {
      const u = i / (limbs - 1), y = mix(1.9, 3.7, u), a = i * 2.4 + rand() * .6, len = mix(1.75, .6, u * u) * (.82 + rand() * .36), p = at(y), q = V(p.x + Math.cos(a) * len, y + .28 + rand() * .25, p.z + Math.sin(a) * len), m = p.clone().lerp(q, .5); m.y += .1;
      k.tube([[p.x, p.y, p.z, .075 - u * .035], [m.x, m.y, m.z, .045 - u * .018], [q.x, q.y, q.z, .01]], few ? 3 : 5, BARK.willow, [.76, .76, .7]);
      const cards = few ? 8 : 17;
      for (let j = 0; j < cards; j++) { const t = .4 + .68 * (j + rand()) / cards, d = V(Math.cos(a + (rand() - .5) * 2.4), rand() * .5, Math.sin(a + (rand() - .5) * 2.4)).normalize(), s = p.clone().lerp(q, t); s.add(V((rand() - .5) * .5, (rand() - .2) * .3, (rand() - .5) * .5)); leaf(s, d, (few ? .78 : .56) * (.8 + rand() * .4), mix(.72, 1.08, rand())); }
      for (let j = 0, c = u < .75 ? (few ? 3 : 7) : 2; j < c; j++) { const t = .35 + rand() * .62, s = p.clone().lerp(q, t), h = .45 + rand() * rand() * 1.1, b = rand() * PI, l = .55 + rand() * .34; k.card(V(s.x, s.y + .05, s.z), V(0, -1, 0), V(Math.cos(b), 0, Math.sin(b)), h, h * (.3 + rand() * .3), CELL.moss, dye(CELL.moss, '#717d60', .8), l * 1.05, l * .85, V(Math.cos(a) * .5, .8, Math.sin(a) * .5).normalize(), { hang: true, flit: 1.6 }); }
    }
    for (let i = 0; i < (few ? 8 : 18); i++) { const a = i * 2.4, r = Math.sqrt(rand()) * .7; leaf(at(3.75).add(V(Math.cos(a) * r, rand() * .4, Math.sin(a) * r)), V(Math.cos(a), .4, Math.sin(a)).normalize(), few ? .8 : .58, 1.05); }
    return k.done();
  }

  // 타 죽은 나무: 잎은 없고 잔가지만 남았다
  function dead({ seed, wood = [.34, .31, .3], few }) {
    const tall = 4, k = kit(tall), rand = dice(seed), tips = [];
    const grow = (from, yaw, up, len, w, deep) => {
      const path = [[...from, w]]; let [x, y, z] = from;
      for (let i = 1; i <= 3; i++) { yaw += (rand() - .5) * .8; up += (rand() - .42) * .32; const l = len / 3; x += Math.cos(yaw) * Math.cos(up) * l; z += Math.sin(yaw) * Math.cos(up) * l; y += Math.sin(up) * l; path.push([x, y, z, w * (1 - i * .27)]); }
      k.tube(path, deep ? 3 : few ? 4 : 5, BARK.dead, wood); tips.push([V(x, y, z), V(Math.cos(yaw) * Math.cos(up), Math.sin(up) + .15, Math.sin(yaw) * Math.cos(up)).normalize(), len]);
      if (deep < 1) for (let i = 0; i < 2; i++) { const q = path[1 + i]; grow(q.slice(0, 3), yaw + (i ? -1 : 1) * (.5 + rand() * .7), up * .8 + rand() * .4, len * .62, q[3] * .72, deep + 1); }
    };
    const path = [[0, -.15, 0, .26], [.03, .25, .02, .17], [.06, .95, .04, .14], [-.1, 1.85, .1, .105], [.08, 2.75, .02, .07], [.02, 3.55, -.08, .025]];
    k.tube(path, few ? 5 : 8, BARK.dead, wood);
    for (let i = 0; i < 8; i++) { const t = 1.05 + i * .32, q = path[Math.min(4, 1 + Math.floor(t / .9))]; grow([q[0], t, q[2]], i * 2.4 + rand(), .35 + rand() * .5, 1.4 - i * .12, .06 - i * .004, 0); }
    for (const [p, d, len] of tips) for (let i = 0; i < 2; i++) { const s = .5 + len * .45; k.card(p.clone().addScaledVector(d, -s * .3), d, facing(d, jitter(rand, 2)), s, s, CELL.twig, wood.map(v => v * 1.1), .8, .9, UP, { flit: .35 }); }
    return k.done();
  }

  const MAKE = { fir, pine, palm, mire, dead, broad };
  // 이름으로 고르는 나무들. place 의 wood 목록에 [이름, 섞는 비율, 색...] 으로 적는다
  const KIND = {
    fir: (c, s, few) => fir({ seed: s, tint: c[0], few }),
    slim: (c, s, few) => fir({ seed: s, tint: c[0], few, wide: .86, count: 120 }),
    snowfir: (c, s, few) => fir({ seed: s, tint: c[0], few, snow: true }),
    pine: (c, s, few) => pine({ seed: s, tint: c[0], few }),
    blown: (c, s, few) => pine({ seed: s, tint: c[0], few, blown: .9 }),
    oak: (c, s, few) => broad({ seed: s, cells: [CELL.ash, CELL.ash, CELL.heart], tints: c, few }),
    laurel: (c, s, few) => broad({ seed: s, cells: [CELL.laurel], tints: c, few, wide: 1.4, high: 1.7 }),
    maple: (c, s, few) => broad({ seed: s, cells: [CELL.mixed, CELL.mixed, CELL.heart], tints: c, bark: BARK.cherry, wood: [.7, .66, .64], few, count: 255 }),
    birch: (c, s, few) => broad({ seed: s, cells: [CELL.birch], tints: c, bark: BARK.birch, wood: [1.15, 1.13, 1.08], few, wide: .92, high: 1.55, mid: 2.6, limbs: 8, count: 190, size: .56, girth: .075, droop: .3, bare: .34, lean: .2 }),
    cherry: (c, s, few) => broad({ seed: s, cells: [CELL.bloom, CELL.bloom, CELL.bloom2], tints: c, bark: BARK.cherry, wood: [.5, .44, .43], few, wide: 1.85, high: 1.12, mid: 2.55, limbs: 9, count: 265, size: .6, girth: .125, lean: .3, lumps: 14, bare: .35 }),
    jungle: (c, s, few) => broad({ seed: s, cells: [CELL.fern, CELL.laurel, CELL.heart], tints: c, bark: BARK.willow, wood: [.8, .8, .74], few, wide: 1.75, high: 1.05, mid: 3.05, tall: 4.3, limbs: 8, count: 240, size: .66, girth: .14 }),
    palm: (c, s, few) => palm({ seed: s, tint: c[0], few }),
    date: (c, s, few) => palm({ seed: s, tint: c[0], few, date: true }),
    mire: (c, s, few) => mire({ seed: s, tints: c, few }),
    dead: (c, s, few) => dead({ seed: s, few, wood: c[0] ? rgb(c[0]).map(v => v / 110) : undefined }),
    bush: (c, s, few) => broad({ seed: s, cells: [CELL.ash, CELL.heart, CELL.laurel], tints: c, few, tall: 1.1, mid: .36, wide: .66, high: .46, count: 52, size: .4, girth: 0, lumps: 6, limbs: 0, bare: .05 }),
    bloomBush: (c, s, few) => broad({ seed: s, cells: [CELL.ash, CELL.bloom], tints: c, few, tall: 1.1, mid: .36, wide: .66, high: .46, count: 52, size: .4, girth: 0, lumps: 6, limbs: 0, bare: .05 })
  };

  // 이 장소의 나무들: [{ model, share, mean, bush, list }]
  function species(cfg, few) {
    const list = [];
    for (const [i, [name, share, ...tones]] of cfg.wood.entries()) {
      const bush = /ush$/.test(name);
      // 같은 종류라도 모양이 다른 것을 두 그루 만든다
      for (let j = 0, n = bush || few || cfg.wood.length > 5 ? 1 : 2; j < n; j++) list.push({ model: KIND[name](tones, 17 + i * 31 + j * 101 + (cfg.far.seed || 0), few), share: share / n, mean: tones[tones.length >> 1] || '#4a4038', bush, petal: name === 'cherry', list: [] });
    }
    list.total = list.reduce((s, k) => s + (k.bush ? 0 : k.share), 0);
    return list;
  }

  function geometry({ pos, nor, col, uv, gust, idx }) {
    const g = new THREE.BufferGeometry();
    for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['gust', gust, 2]]) g.setAttribute(name, a instanceof Float32Array ? new THREE.BufferAttribute(a, n) : new THREE.Float32BufferAttribute(a, n));
    g.setIndex(idx instanceof Uint32Array ? new THREE.BufferAttribute(idx, 1) : idx);
    return g;
  }

  // ---- 재질 ----
  const DOTS = 'vec2(2048.0, 2560.0)';
  // 멀어질수록 무늬가 뭉개져 잎이 사라지는 것을 메우고, 테두리는 한 점 너비로 부드럽게
  const CUT = `
    vec3 leafSide = normalize(cross(dFdx(vAt), dFdy(vAt))); float leafFace = abs(dot(leafSide, normalize(vAt)));
    if (vUv.y < 0.8) diffuseColor.a *= smoothstep(0.08, 0.36, leafFace);
    vec2 leafUv = vUv * ${DOTS};
    float leafLod = max(0.0, 0.5 * log2(max(dot(dFdx(leafUv), dFdx(leafUv)), dot(dFdy(leafUv), dFdy(leafUv))) + 1e-6));
    float leafA = diffuseColor.a * (1.0 + leafLod * (vUv.y < 0.2 ? 0.12 : 0.24)); // 바늘잎은 성긴 채로 둔다
    diffuseColor.a = clamp((leafA - 0.45) / max(fwidth(leafA), 0.001) + 0.5, 0.0, 1.0);
    if (diffuseColor.a < 0.35) discard;`;
  function skin() {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: Stuff.get('leaves'), alphaTest: .5, alphaToCoverage: true });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = Props.wind;
      // 앞뒤 어느 쪽에서 봐도 같은 빛을 받는다. 뒷면 빛은 계산하지 않는다
      s.fragmentShader = '#undef DOUBLE_SIDED\nvarying vec3 vAt;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', CUT);
      s.vertexShader = '#undef DOUBLE_SIDED\nuniform float uTime; attribute vec2 gust; varying vec3 vAt;\n' + s.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float ph = position.x * 0.35 + position.z * 0.27, blow = sin(uTime * 1.1 + ph) * 0.6 + sin(uTime * 0.47 + ph * 0.4) + 0.5;
          transformed.xz += vec2(0.075, 0.03) * blow * gust.x;
          transformed.y += (sin(uTime * 3.1 + ph * 7.0 + position.y * 5.0) * 0.5 + sin(uTime * 4.7 + position.x * 6.0)) * 0.016 * gust.y;`)
        .replace('#include <shadowmap_vertex>', `
          vAt = mvPosition.xyz;
          #if NUM_DIR_LIGHTS > 0 // 해를 마주 보면 얇은 잎이 비쳐 빛난다
            float leafy = step(uv.y, 0.8), petal = step(uv.x, 0.5) * step(0.4, uv.y) * step(uv.y, 0.6);
            vIndirectFront *= 1.0 + petal * 0.45; vLightFront += directionalLights[0].color * petal * 0.22; // 꽃잎은 그늘에서도 환하다
            vLightFront += directionalLights[0].color * leafy * (0.55 * max(0.0, -dot(transformedNormal, directionalLights[0].direction) * 0.6 + 0.4) + 1.5 * pow(max(dot(normalize(mvPosition.xyz), directionalLights[0].direction), 0.0), 5.0));
          #endif
          #include <shadowmap_vertex>`);
    };
    m.customProgramCacheKey = () => 'tree';
    return m;
  }

  // ---- 심기 ----
  // 자리마다 { x, y, z, s 크기, h 세로 비율, ry 돌린 각도, c 색 }. 방향별로 합쳐서 등 뒤의 숲은 통째로 건너뛴다
  function plant(kinds, { sectors = 8, shadow = false } = {}) {
    const group = new THREE.Group(), lots = Array.from({ length: sectors }, () => []), mat = skin(), ONE = { r: 1, g: 1, b: 1 };
    for (const k of kinds) for (const p of k.list) lots[Math.floor((Math.atan2(p.x, p.z) / (PI * 2) + 1) * sectors) % sectors].push([k.model, p]);
    const depth = shadow && new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: Stuff.get('leaves'), alphaTest: .4 });
    for (const lot of lots) {
      if (!lot.length) continue;
      const n = lot.reduce((a, [m]) => a + m.pos.length / 3, 0), t = lot.reduce((a, [m]) => a + m.idx.length, 0);
      const out = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), col: new Float32Array(n * 3), uv: new Float32Array(n * 2), gust: new Float32Array(n * 2), idx: new Uint32Array(t) };
      let v = 0, q = 0;
      for (const [m, p] of lot) {
        const s = p.s, h = s * (p.h || 1), c = Math.cos(p.ry || 0), e = Math.sin(p.ry || 0), hue = p.c || ONE, count = m.pos.length / 3;
        for (let i = 0; i < count; i++) {
          const x = m.pos[i * 3], z = m.pos[i * 3 + 2], a = m.nor[i * 3], b = m.nor[i * 3 + 2], w = (v + i) * 3;
          out.pos[w] = p.x + (x * c + z * e) * s; out.pos[w + 1] = p.y + m.pos[i * 3 + 1] * h; out.pos[w + 2] = p.z + (z * c - x * e) * s;
          out.nor[w] = a * c + b * e; out.nor[w + 1] = m.nor[i * 3 + 1]; out.nor[w + 2] = b * c - a * e;
          out.col[w] = m.col[i * 3] * hue.r; out.col[w + 1] = m.col[i * 3 + 1] * hue.g; out.col[w + 2] = m.col[i * 3 + 2] * hue.b;
          out.gust[(v + i) * 2] = m.gust[i * 2] * s; out.gust[(v + i) * 2 + 1] = m.gust[i * 2 + 1] * s;
        }
        out.uv.set(m.uv, v * 2);
        for (let i = 0; i < m.idx.length; i++) out.idx[q + i] = m.idx[i] + v;
        v += count; q += m.idx.length;
      }
      const mesh = new THREE.Mesh(geometry(out), mat);
      mesh.geometry.computeBoundingSphere();
      if (shadow) { mesh.castShadow = true; mesh.customDepthMaterial = depth; }
      mesh.renderOrder = 1;
      group.add(mesh);
    }
    return group;
  }

  root.Trees = { species, geometry, plant, skin, KIND, MAKE, CELL, CUT, broad, NEED: ['leaves'] };
})(this);
