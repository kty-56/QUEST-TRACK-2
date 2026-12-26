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

  const Controls = { resolve, stick, keys };
  if (typeof module !== 'undefined') module.exports = Controls;
  else root.Controls = Controls;
})(this);
