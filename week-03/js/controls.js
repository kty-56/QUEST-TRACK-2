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

  // 걸을 수 있는 곳: 물가 땅과, 물로 뻗은 부두
  const DOCK = { x: 5.5, half: 1.1, end: -10.5 }, SHORE = -3.4;
  const onDock = p => p.z < SHORE && p.z >= DOCK.end && Math.abs(p.x - DOCK.x) <= DOCK.half;
  const onLand = p => p.z >= SHORE && p.z <= 16 && Math.abs(p.x) <= 18;

  // pos 에서 (dx, dz) 만큼. 막히면 벽을 따라 미끄러진다
  function walk(pos, dx, dz) {
    for (const next of [{ x: pos.x + dx, z: pos.z + dz }, { x: pos.x + dx, z: pos.z }, { x: pos.x, z: pos.z + dz }])
      if (onLand(next) || onDock(next)) return next;
    return { x: pos.x, z: pos.z };
  }

  // 신의 걸음: 물 위든 하늘이든 막히지 않는다. 세상 끝에서만 멈춘다
  const roam = (pos, dx, dz) => ({ x: Math.max(-30, Math.min(30, pos.x + dx)), z: Math.max(-34, Math.min(16, pos.z + dz)) });

  // ---- 배 ----
  // 보는 쪽으로 밀면 천천히 붙고, 놓으면 미끄러지다 선다. 부두와 뭍, solid 가 막는 곳은 못 지나간다
  const BOAT = { x: 8.15, z: -7.4, half: .95, speed: 5, reach: 3.2 };
  const afloat = (p, solid) => Math.abs(p.x) <= 26 && p.z <= -5 && p.z >= -29
    && !(Math.abs(p.x - DOCK.x) < DOCK.half + BOAT.half && p.z > DOCK.end - BOAT.half) && !(solid && solid(p.x, p.z));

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
    const spots = [{ x: Math.max(DOCK.x - .7, Math.min(DOCK.x + .7, p.x)), z: Math.max(DOCK.end + .4, Math.min(SHORE - .4, p.z)) }, { x: Math.max(-17, Math.min(17, p.x)), z: SHORE + .4 }]
      .map(s => ({ ...s, far: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.far - b.far);
    return spots[0].far <= BOAT.reach ? { x: spots[0].x, z: spots[0].z } : null;
  }

  const Controls = { BOAT, afloat, sail, landing, roam, resolve, stick, keys, walk, onDock, DOCK };
  if (typeof module !== 'undefined') module.exports = Controls;
  else root.Controls = Controls;
})(this);
