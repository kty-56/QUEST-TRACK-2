// 조작법 계산 (화면과 무관 — Node 테스트에서도 불러온다)
(function (root) {
  'use strict';
  const DEAD = .15;

  // choice: 'auto' | 'pc' | 'touch', coarse: 손가락으로 누르는 기기인지
  const resolve = (choice, coarse) => (choice === 'pc' || choice === 'touch' ? choice : coarse ? 'touch' : 'pc');

  // 조이스틱을 가운데에서 (dx, dy) 만큼 끌었을 때의 이동. 길이는 1 을 넘지 않는다
  function stick(dx, dy, radius) {
    const len = Math.hypot(dx, dy);
    if (len < radius * DEAD) return { fwd: 0, side: 0 };
    const k = 1 / Math.max(len, radius);
    return { fwd: -dy * k || 0, side: dx * k || 0 };
  }

  function keys(k) {
    const fwd = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    const side = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const len = Math.hypot(fwd, side) || 1;
    return { fwd: fwd / len, side: side / len };
  }

  // 걸을 수 있는 곳: 물가 땅과, 물로 뻗은 발판. 발판은 장소마다 다르다
  // ways = [x1, z1, x2, z2, 반너비, 끝이 둥근지] 토막들, y = 밟는 높이, slope = 뭍에서 오르는 비탈의 길이, boat = 배를 매 두는 자리
  const SPOTS = {
    lake: { y: .46, ways: [[5.5, -3.2, 5.5, -10.4, 1], [5.5, -9.6, 1.4, -9.6, .85]], boat: [8.1, -7.2] },
    river: { y: .4, ways: [[3.1, -3.2, 3.9, -4.8, .75, 1], [3.9, -4.8, 5.2, -6.2, .75, 1], [5.2, -6.2, 6.1, -8.2, .75, 1], [5.7, -9.2, 7, -9.5, 1.5, 1]], boat: [9.1, -6.8] },
    reservoir: { y: .5, ways: [[5.5, -3.2, 5.5, -7.3, .6], [3.4, -8.9, 7.6, -8.9, 1.7]], boat: [9.4, -8.4] },
    sea: { y: .66, slope: 1.5, ways: [[5.5, -3.2, 5.5, -11.4, 1.6]], boat: [8.9, -7.6] },
    blossom: { y: .5, ways: [[5.5, -3.2, 5.5, -6, .8], [3.6, -7.8, 7.4, -7.8, 1.9]], boat: [9.3, -7.8] },
    glacier: { y: .34, ways: [[2.6, -3.2, 3.2, -7.4, 2.2, 1], [6, -3.2, 6, -8, 2, 1]], boat: [10.4, -8] },
    reef: { y: .56, ways: [[5.5, -3.2, 5.5, -9.4, .7], [3.8, -11, 7.2, -11, 1.7]], boat: [8.3, -7.4] },
    oasis: { y: .5, ways: [[2.6, -4.4, 8.4, -4.4, 1.3], [3.6, -6.6, 7.4, -6.6, 1.2]], boat: [9.6, -7.2] },
    volcano: { y: .46, ways: [[4.6, -3.2, 5.4, -8.6, 1.6, 1]], boat: [9, -7.6] },
    swamp: { y: .44, ways: [[3.4, -3.2, 5.9, -5.9, .6, 1], [5.9, -5.9, 4.1, -8.6, .6, 1], [4.1, -8.6, 6, -10.6, .8, 1]], boat: [8.7, -7.4] },
    cave: { y: .44, ways: [[5.2, -3.2, 5.6, -8.2, 1.5, 1]], boat: [9, -7.4] },
    temple: { y: .52, ways: [[5.5, -3.2, 5.5, -11, 1.5]], boat: [8.8, -7.6] },
    wreck: { y: .56, ways: [[5.5, -3.2, 5.5, -10.6, 1.5]], boat: [8.8, -7.4] },
    cloud: { y: .4, ways: [[5.4, -3.2, 5, -5, .95, 1], [5, -5, 5.9, -7.3, .95, 1], [5.9, -7.3, 5.2, -10, 1.5, 1]], boat: [9.2, -7.4] }
  };
  const SHORE = -3.4, BOAT = { x: 0, z: 0, half: .95, speed: 5, reach: 3.2 };
  let spot, walls = [];
  function use(id) { walls = []; spot = SPOTS[id] || SPOTS.lake; [BOAT.x, BOAT.z] = spot.boat; }
  use('lake');
  // 토막에서 벗어난 거리. 위에 있으면 0
  function away([x1, z1, x2, z2, half, round], p) {
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), t = ((p.x - x1) * dx + (p.z - z1) * dz) / L, side = Math.abs((p.x - x1) * dz - (p.z - z1) * dx) / L, over = Math.max(-t, t - L, 0);
    return round ? Math.max(0, Math.hypot(over, side) - half) : Math.hypot(over, Math.max(0, side - half));
  }
  const gap = p => Math.min(...spot.ways.map(w => away(w, p)));
  const onDock = p => p.z < SHORE && gap(p) < 1e-9;
  const onLand = p => p.z >= SHORE && p.z <= 16 && Math.abs(p.x) <= 18;
  const deck = () => spot.y;
  // 뭍의 높이 land 에서 발판까지 비탈을 얼마나 올라왔는지로 셈한 발밑 높이
  const foot = (p, land) => { const [x, , , , half] = spot.ways[0], k = spot.slope && Math.abs(p.x - x) <= half ? Math.max(0, Math.min(1, 1 - (p.z - SHORE) / spot.slope)) : 0; return land + (spot.y - land) * k; };
  // 발판 밑에 못 들어가게 옆으로 m 만큼 밀어낸 자리 (감아 올리는 고기)
  function shove(p, m) {
    let { x, z } = p;
    for (let n = 0; n < 4; n++) {
      for (const [x1, z1, x2, z2, half] of spot.ways) {
        const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), t = Math.max(0, Math.min(L, ((x - x1) * dx + (z - z1) * dz) / L)), cx = x1 + dx / L * t, cz = z1 + dz / L * t, r = half + m;
        let ox = x - cx, oz = z - cz, d = Math.hypot(ox, oz);
        if (d >= r) continue;
        if (d < 1e-4) { // 한가운데면 더 트인 옆으로
          d = 1; ox = dz / L; oz = -dx / L;
          if (gap({ x: cx + ox * r, z: cz + oz * r }) < gap({ x: cx - ox * r, z: cz - oz * r })) { ox = -ox; oz = -oz; }
        }
        x = cx + ox / d * r; z = cz + oz / d * r;
      }
      if (gap({ x, z }) >= m - 1e-6) break; // 겹친 발판 사이에서는 몇 번 더 밀어낸다
    }
    return { x, z };
  }
  // 물 쪽 끝
  const tip = () => { const w = spot.ways[spot.ways.length - 1]; return { x: w[2], z: w[3] }; };
  // 물고기 떼처럼 발판 밑을 피해야 하는 것: x 를 발판 옆으로 비켜 준다
  function dodge(id, x) {
    const out = SPOTS[id] || SPOTS.lake, far = out.ways.filter(w => Math.min(w[1], w[3]) < -6.5), lo = Math.min(...far.map(w => Math.min(w[0], w[2]) - w[4])) - 2.3, hi = Math.max(...far.map(w => Math.max(w[0], w[2]) + w[4])) + 2.3;
    return x <= lo || x >= hi ? x : x < (lo + hi) / 2 ? lo : hi;
  }

  // 걸어서 지나갈 수 없는 것(기둥, 천막, 의자) [x, z, 반지름]. 몸의 굵기는 BODY
  const BODY = .22;
  const block = list => { walls = list; };
  // 둘레 m 안에 아무것도 없는 자리인지
  const open = (p, m = 0) => !walls.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r + BODY + m);
  // 부딪힌 것의 둘레로 비켜난 자리. 처음부터 안에 있었으면 막지 않는다
  function aside(p, from) {
    let { x, z } = p;
    for (const [cx, cz, r] of walls) {
      const d = Math.hypot(x - cx, z - cz), R = r + BODY;
      if (d >= R || Math.hypot(from.x - cx, from.z - cz) < R - .02) continue;
      const k = R / (d || 1e-6);
      x = cx + (x - cx) * k; z = cz + (z - cz) * k;
    }
    return { x, z };
  }

  // pos 에서 (dx, dz) 만큼. 막히면 벽을 따라 미끄러진다
  function walk(pos, dx, dz) {
    for (const want of [{ x: pos.x + dx, z: pos.z + dz }, { x: pos.x + dx, z: pos.z }, { x: pos.x, z: pos.z + dz }]) {
      const next = walls.length ? aside(want, pos) : want;
      if (onLand(next) || onDock(next)) return next;
    }
    return { x: pos.x, z: pos.z };
  }

  // 신의 걸음: 물 위든 하늘이든 막히지 않는다. 세상 끝에서만 멈춘다
  const roam = (pos, dx, dz) => ({ x: Math.max(-30, Math.min(30, pos.x + dx)), z: Math.max(-34, Math.min(16, pos.z + dz)) });

  // ---- 배 ----
  // 보는 쪽으로 밀면 천천히 붙고, 놓으면 미끄러지다 선다. 부두와 뭍, solid 가 막는 곳은 못 지나간다
  const afloat = (p, solid) => Math.abs(p.x) <= 26 && p.z <= -5 && p.z >= -29 && gap(p) > BOAT.half && !(solid && solid(p.x, p.z));

  // b = { x, z, yaw, vx, vz }, (px, pz) 는 미는 방향(길이 0~1). 부딪힌 세기를 돌려준다
  function sail(b, px, pz, dt, solid, fast = 1) {
    const top = BOAT.speed * fast, k = 1 - Math.exp(-dt * (px || pz ? 1.3 : .75));
    b.vx += (px * top - b.vx) * k;
    b.vz += (pz * top - b.vz) * k;
    let hit = 0;
    const stuck = !afloat(b, solid); // 어쩌다 막힌 곳에 놓였으면 빠져나올 수는 있어야 한다
    if (!stuck && !afloat({ x: b.x + b.vx * dt, z: b.z }, solid)) { hit = Math.abs(b.vx); b.vx = 0; }
    if (!stuck && !afloat({ x: b.x + b.vx * dt, z: b.z + b.vz * dt }, solid)) { hit = Math.max(hit, Math.abs(b.vz)); b.vz = 0; }
    const to = roam(b, b.vx * dt, b.vz * dt), pace = Math.hypot(b.vx, b.vz);
    b.x = to.x;
    b.z = to.z;
    b.turn = 0;
    if (pace > .3) {
      let gap = Math.atan2(-b.vx, -b.vz) - b.yaw;
      gap = Math.atan2(Math.sin(gap), Math.cos(gap));
      b.turn = gap * Math.min(1, pace / 2);
      b.yaw += gap * (1 - Math.exp(-dt * Math.min(2.2, pace * .9)));
    }
    return hit;
  }

  // 배에서 내려설 자리. 너무 멀면 null
  function landing(p) {
    const spots = spot.ways.map(([x1, z1, x2, z2, half]) => {
      const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, t = Math.max(.4, Math.min(L - .4, (p.x - x1) * ux + (p.z - z1) * uz)), s = Math.max(.35 - half, Math.min(half - .35, (p.x - x1) * uz - (p.z - z1) * ux));
      return { x: x1 + ux * t + uz * s, z: z1 + uz * t - ux * s };
    }).concat({ x: Math.max(-17, Math.min(17, p.x)), z: SHORE + .4 }).filter(s => onDock(s) || onLand(s)).map(s => ({ ...s, far: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.far - b.far);
    return spots[0].far <= BOAT.reach ? { x: spots[0].x, z: spots[0].z } : null;
  }

  const Controls = { BOAT, SPOTS, SHORE, use, block, open, gap, deck, foot, shove, tip, dodge, afloat, sail, landing, roam, resolve, stick, keys, walk, onDock };
  if (typeof module !== 'undefined') module.exports = Controls;
  else root.Controls = Controls;
})(this);
