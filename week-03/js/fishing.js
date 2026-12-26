// 낚시 진행: idle → waiting → bite → reeling → caught | lost
(function (root) {
  'use strict';
  const BITE_WINDOW = 1;

  const create = () => ({ phase: 'idle', t: 0, wait: 0, tension: 0.5, progress: 0, fish: null });

  function cast(f, rand) {
    if (f.phase !== 'idle' && f.phase !== 'caught' && f.phase !== 'lost') return;
    Object.assign(f, create(), { phase: 'waiting', wait: 1.5 + 3.5 * rand() });
  }

  function click(f) {
    if (f.phase === 'waiting') f.phase = 'idle';
    else if (f.phase === 'bite') Object.assign(f, { phase: 'reeling', t: 0 });
  }

  function pick(list, rand) {
    let r = rand() * list.reduce((sum, x) => sum + x.weight, 0);
    const kind = list.find(x => (r -= x.weight) < 0) || list[list.length - 1];
    return { name: kind.name, cm: Math.round(kind.minCm + (kind.maxCm - kind.minCm) * rand()) };
  }

  function step(f, dt, holding, list, rand) {
    f.t += dt;
    if (f.phase === 'waiting' && f.t >= f.wait) Object.assign(f, { phase: 'bite', t: 0 });
    else if (f.phase === 'bite' && f.t > BITE_WINDOW) f.phase = 'lost';
    else if (f.phase === 'reeling') {
      f.tension += (holding ? 0.6 : -0.5) * dt;
      if (f.tension >= 1 || f.tension <= 0) { f.phase = 'lost'; return; }
      if (f.tension >= 0.3 && f.tension <= 0.7) f.progress += 0.35 * dt;
      if (f.progress >= 1) Object.assign(f, { phase: 'caught', fish: pick(list, rand) });
    }
  }

  const Fishing = { create, cast, click, step };
  if (typeof module !== 'undefined') module.exports = Fishing;
  else root.Fishing = Fishing;
})(this);
