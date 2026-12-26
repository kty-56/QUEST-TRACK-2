// 코드로 만드는 효과음
(function (root) {
  'use strict';
  const TUNES = {
    cast: [300, 180], bite: [880, 880, 880], caught: [523, 659, 784, 1046], lost: [300, 200],
    hit: [220, 110], hurt: [150, 90], win: [523, 659, 784, 1046, 1318], lose: [392, 330, 262, 196]
  };
  let ctx;
  function play(name) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume();
      TUNES[name].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .09;
        o.type = 'triangle';
        o.frequency.value = freq;
        g.gain.setValueAtTime(.12, t);
        g.gain.exponentialRampToValueAtTime(.001, t + .12);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + .13);
      });
    } catch (e) { /* 소리가 안 나는 환경에서도 게임은 진행 */ }
  }
  root.Sound = { play };
})(this);
