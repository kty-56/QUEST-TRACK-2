// 낚시 진행: idle → charge(힘 모으기) → flying → waiting → bite → reeling → caught | lost
// ctx = { place, band, weather, rod, bait, boost: 이벤트 배수(없으면 1) }
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const TIER = [0, 100, 38, 9, 3.2, .6]; // 등급마다 무는 정도. 어종이 늘어도 전설이 흔해지지 않게 등급부터 뽑는다
  const PLAIN = { luck: 1, bite: 1, big: 1 };
  const FLIGHT = .7, PERFECT_HOOK = .35, PERFECT_CAST = .92, SLACK_LIMIT = 1.2;

  const create = () => ({
    phase: 'idle', t: 0, power: 0, dist: 0, max: 0, wait: 0, nibble: 0, nibbles: [],
    tension: .45, stamina: 1, mood: 'calm', moodT: 0, dir: 0, slack: 0, fish: null, perfect: false, perfectCast: false
  });

  function weighted(list, weight, rand) {
    let r = rand() * list.reduce((sum, x) => sum + weight(x), 0);
    return list.find(x => (r -= weight(x)) < 0) || list[list.length - 1];
  }

  // 무엇이 물었는지. 조건에 맞는 등급을 먼저 뽑고(미끼·거리·행운이 귀한 쪽을 민다) 그 안에서 어종을 고른다
  function pick(ctx, power, perfectCast, rand) {
    const { luck, big } = ctx.boost || PLAIN;
    if (!ctx.want && rand() < .07 / Math.sqrt(luck)) {
      const j = weighted(DATA.junk, x => x.weight, rand);
      const price = j.shape === 'chest' ? Math.round(j.price * (.6 + rand() * 1.2)) : j.price;
      return { name: j.name, junk: true, rarity: 0, cm: 0, price, str: j.shape === 'chest' ? .5 : .12 };
    }
    const want = ctx.want && Object.values(DATA.fish).flat().find(k => k.name === ctx.want); // 관리자가 고른 물고기
    const pool = want ? [want] : DATA.fish[ctx.place].filter(k =>
      (!k.when || k.when === ctx.band) && (!k.weather || k.weather === ctx.weather) && (!k.far || power >= k.far));
    const tier = weighted([1, 2, 3, 4, 5].filter(r => pool.some(k => k.rarity === r)), r => TIER[r] * ctx.bait.boost[r]
      * (r >= 3 ? (.6 + power * .8) * (perfectCast ? 1.4 : 1) * luck : 1), rand);
    const kind = weighted(pool.filter(k => k.rarity === tier), k => k.weight, rand);
    let roll = 0;
    for (let i = 0; i < big; i++) roll = Math.max(roll, rand()); // 대물 ×3 은 세 번 뽑아 제일 큰 것
    const ratio = Math.min(1, Math.pow(roll, 1.6) + power * .08);
    return { name: kind.name, rarity: kind.rarity, cm: Math.round(kind.minCm + (kind.maxCm - kind.minCm) * ratio), str: .22 + .15 * kind.rarity + .28 * ratio };
  }

  function startWait(f, ctx, rand) {
    f.phase = 'waiting';
    f.t = 0;
    f.nibble = 0;
    f.wait = Math.max(.7, (2.2 + 4 * rand()) * ctx.bait.wait / (ctx.boost || PLAIN).bite);
    const count = Math.floor(rand() * 3);
    f.nibbles = Array.from({ length: count }, () => .5 + rand() * Math.max(.1, f.wait - 1.1)).sort((a, b) => a - b);
  }

  // 낚시 버튼을 누른 순간
  function press(f, ctx, rand) {
    if (f.phase === 'idle' || f.phase === 'caught' || f.phase === 'lost') {
      Object.assign(f, create(), { phase: 'charge' });
      return 'charge';
    }
    if (f.phase === 'waiting') {
      if (f.nibble > 0) { startWait(f, ctx, rand); return 'early'; } // 톡톡일 때 채면 도망간다
      f.phase = 'idle';
      return 'pickup';
    }
    if (f.phase === 'bite') {
      Object.assign(f, {
        phase: 'reeling', perfect: f.t <= PERFECT_HOOK, t: 0, tension: .45, mood: 'calm', moodT: .7 + rand(), dir: 0, slack: 0
      });
      f.stamina = f.perfect ? .82 : 1;
      f.dist = Math.max(9, f.dist);
      f.max = f.dist * 1.6;
      return 'hook';
    }
    return null;
  }

  // 낚시 버튼을 뗀 순간
  function release(f, ctx) {
    if (f.phase !== 'charge') return null;
    f.dist = (5 + 17 * f.power) * ctx.rod.cast;
    f.perfectCast = f.power >= PERFECT_CAST;
    f.phase = 'flying';
    f.t = 0;
    return 'cast';
  }

  function lose(f, why) {
    f.phase = 'lost';
    return why;
  }

  // input = { holding, side: -1|0|1 }
  function reel(f, dt, input, ctx, rand) {
    let event = null;
    const strength = (f.fish.str || .42 + .15 * f.fish.rarity) / ctx.rod.power;
    f.moodT -= dt;
    if (f.moodT <= 0) {
      if (f.mood === 'calm' && !f.fish.junk && rand() < .15 + (.45 + strength * .35) * f.stamina) {
        Object.assign(f, { mood: 'run', dir: rand() < .5 ? -1 : 1, moodT: .5 + rand() * (.6 + strength * .5) });
        event = 'run';
      } else Object.assign(f, { mood: 'calm', dir: 0, moodT: .8 + rand() * 1.4 });
    }
    const run = f.mood === 'run';
    const pull = strength * (run ? 1 : .35) * (.45 + .55 * f.stamina);
    const counter = run && (input.side || 0) === -f.dir; // 튀는 반대쪽으로 버티기
    const k = counter ? .5 : 1;
    if (input.holding) {
      f.tension += (.36 + .6 * pull) * k * dt;
      const sweet = f.tension > .5 && f.tension < .85 ? 1.35 : 1;
      f.dist -= 2.6 * ctx.rod.reel * sweet * (run ? .25 : 1) * dt;
      f.stamina -= .09 * dt / (.5 + strength);
    } else {
      f.tension -= (.6 - .25 * pull * k) * dt;
      f.dist += (run ? 2.2 * pull * k : .15) * dt;
      f.stamina -= .015 * dt / (.5 + strength);
    }
    if (counter) f.stamina -= .12 * dt;
    f.stamina = Math.max(0, f.stamina);
    f.dist = Math.min(f.max, f.dist);
    f.slack = f.tension <= .02 ? f.slack + dt : 0;
    f.tension = Math.max(0, f.tension);
    if (ctx.rod.tough) { f.tension = Math.min(.84, f.tension); f.slack = 0; }
    if (f.tension >= 1) return lose(f, 'snap');
    if (f.slack > SLACK_LIMIT) return lose(f, 'slip');
    if (f.dist <= 0) { f.dist = 0; f.phase = 'caught'; return 'caught'; }
    return event;
  }

  // 시간이 흐른다. 일어난 일을 글자로 돌려준다
  function step(f, dt, input, ctx, rand) {
    f.t += dt;
    switch (f.phase) {
      case 'charge': {
        const c = (f.t % 1.2) / .6;
        f.power = c <= 1 ? c : 2 - c;
        return null;
      }
      case 'flying':
        if (f.t < FLIGHT) return null;
        startWait(f, ctx, rand);
        return 'land';
      case 'waiting':
        f.nibble = Math.max(0, f.nibble - dt);
        if (f.t >= f.wait) {
          Object.assign(f, { phase: 'bite', t: 0, nibble: 0, fish: pick(ctx, f.power, f.perfectCast, rand) });
          return 'bite';
        }
        if (f.nibbles.length && f.t >= f.nibbles[0]) {
          f.nibbles.shift();
          f.nibble = .35;
          return 'nibble';
        }
        return null;
      case 'bite':
        return f.t > .9 + (ctx.rod.reel - 1) * .4 ? lose(f, 'missed') : null;
      case 'reeling':
        return reel(f, dt, input, ctx, rand);
      default:
        return null;
    }
  }

  const Fishing = { create, press, release, step, pick, FLIGHT };
  if (typeof module !== 'undefined') module.exports = Fishing;
  else root.Fishing = Fishing;
})(this);
