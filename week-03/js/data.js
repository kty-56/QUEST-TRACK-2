// 장소 · 물고기
(function (root) {
  'use strict';
  const places = [
    { id: 'lake', name: '호수', desc: '잔잔한 물' },
    { id: 'river', name: '강', desc: '흐르는 물살' },
    { id: 'reservoir', name: '저수지', desc: '노을 지는 둑' },
    { id: 'sea', name: '바다', desc: '등대와 방파제' }
  ];

  const f = (name, minCm, maxCm, weight) => ({ name, minCm, maxCm, weight });
  const fish = {
    lake: [f('붕어', 12, 40, 50), f('블루길', 8, 20, 35), f('향어', 30, 70, 15)],
    river: [f('피라미', 6, 15, 45), f('꺽지', 12, 28, 30), f('쏘가리', 20, 60, 20), f('메기', 30, 100, 5)],
    reservoir: [f('떡붕어', 20, 50, 45), f('배스', 20, 60, 35), f('잉어', 40, 110, 17), f('가물치', 50, 120, 3)],
    sea: [f('고등어', 20, 45, 45), f('우럭', 18, 60, 30), f('광어', 30, 90, 18), f('참돔', 30, 100, 6), f('참치', 100, 250, 1)]
  };

  const DATA = { places, fish };
  if (typeof module !== 'undefined') module.exports = DATA;
  else root.DATA = DATA;
})(this);
