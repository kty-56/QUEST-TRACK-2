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

  const Controls = { resolve, stick, keys, walk, onDock, DOCK };
  if (typeof module !== 'undefined') module.exports = Controls;
  else root.Controls = Controls;
})(this);
