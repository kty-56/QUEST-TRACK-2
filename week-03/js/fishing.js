// 낚시 진행: idle → charge(힘 모으기) → flying → waiting → bite → reeling → caught | lost
// ctx = { place, band, weather, level, rod: {power, cast, luck, tough}, reel: {speed, drag}, bait: {wait, boost}, boost: 이벤트 배수(없으면 1), want: 이것만 문다, fate: 관리자가 정한 { giant, shiny, mut, trait, tier: 이 등급만, cm: 이 크기로 }, lesson: 처음 안내 중 } (강화까지 반영된 수치)
// 화면이 읽는 값:
//   fish 떨어질 때 미리 정해진 고기 · near 0~1 고기가 찌에 다가온 정도 · holdT 기다리며 꾹 누른 시간(HOLD 가 되면 걷는다)
//   tension 0~1 · strain 0~1(1 이면 끊김) · stamina 1→0 · flow 0~1 · dist/max m · mood calm|run|jump|tired
//   dir 달아나는 쪽(-1 왼쪽, 1 오른쪽) · jumpT 는 mood 가 jump 일 때만: 음수면 예고, 0~AIR 은 물 위에 뜬 동안
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const FLIGHT = .7, PERFECT_CAST = .92, PERFECT_HOOK = .36;
  const HOLD = .55, BUFFER = .12, REST = 1.2, SPOOK_MAX = 2.4;
  const TIRE = .9; // 이만큼 쉬지 않고 감으면 줄이 점점 뜨거워진다
  const WARN = .35, AIR = .6, SWEET = [.5, .85], SNAP = .35, SLACK = 1.3;
  const TICK = 1 / 60;
  const TIER = [0, 100, 38, 12, 4, .9, .12]; // 등급마다 무는 정도. 어종이 늘어도 전설이 흔해지지 않게 등급부터 뽑는다
  const PLAIN = { luck: 1, bite: 1, big: 1, shiny: 1, mutant: 1 };

  // calm·run: 가만히 있는·내달리는 시간, hold·pull: 그때 당기는 힘, jump: 뛰어오를 확률, flip: 달리다 방향을 꺾을 확률,
  // counter·give: 반대로 버틸 때·줄을 내줄 때 더 지치는 정도
  const STYLE = {
    steady: { calm: [1.2, 2.1], run: [.7, 1.2], hold: .52, pull: 1, jump: .05, flip: 0, counter: .35, give: .1 },
    dart: { calm: [.5, 1.1], run: [.4, .7], hold: .3, pull: .95, jump: .08, flip: .5, counter: .75, give: 0 },
    dive: { calm: [1.2, 2], run: [1.3, 2.1], hold: .4, pull: 1.1, jump: 0, flip: 0, counter: .3, give: .6 },
    jump: { calm: [.7, 1.3], run: [.5, .9], hold: .3, pull: 1.02, jump: .55, flip: 0, counter: .35, give: .1 }
  };

  const create = () => ({
    phase: 'idle', t: 0, power: 0, perfectCast: false, dist: 0, max: 0, start: 0,
    fish: null, wait: 0, near: 0, nibble: 0, nibbles: [], holdT: 0, held: false, rest: 0, spooked: 0, teased: 0,
    tension: .45, strain: 0, stamina: 1, flow: 0, slack: 0, jolt: 0, fury: 1,
    mood: 'calm', moodT: 0, dir: 0, jumpT: 0, air: 0, braced: 0, surged: false, dodged: 0, perfect: false, news: []
  });
  const between = ([a, b], rand) => a + (b - a) * rand();

  function weighted(list, weight, rand) {
    let r = rand() * list.reduce((sum, x) => sum + weight(x), 0);
    return list[list.findIndex(x => (r -= weight(x)) < 0)] ?? list[list.length - 1];
  }

  // 저마다의 chance 로 하나를 뽑거나 아무것도 안 뽑는다
  function one(list, k, rand) {
    let r = rand();
    const x = list.find(x => (r -= x.chance * k) < 0);
    return x ? x.id : '';
  }

  // 크기를 정한 물고기 한 마리
  function make(kind, cm, place, shiny, mut = '', trait = '') {
    const ratio = Math.max(0, Math.min(1.5, (cm - kind.minCm) / (kind.maxCm - kind.minCm))); // 터무니없이 커도 싸울 수는 있게
    return {
      name: kind.name, rarity: kind.rarity, cm, style: (trait && DATA.traitOf(trait).style) || kind.style, shiny: !!shiny, mut, trait, grade: DATA.gradeOf(kind.name, cm),
      str: DATA.rarity[kind.rarity].str * (1 + .22 * ratio) * (trait ? DATA.traitOf(trait).str : 1) + DATA.places.find(p => p.id === place).hard
    };
  }

  // 무엇이 물지. 조건에 맞는 등급을 먼저 뽑고(미끼·거리·행운이 귀한 쪽을 민다) 그 안에서 어종을 고른다
  function pick(ctx, power, perfectCast, rand) {
    const { luck, big, shiny, mutant } = ctx.boost || PLAIN, fate = ctx.fate || {}, want = ctx.want && DATA.kindOf(ctx.want);
    if (!want && !fate.tier && !fate.cm && rand() < .06 / Math.sqrt(luck)) {
      const j = weighted(DATA.junk, x => x.weight, rand), chest = j.shape === 'chest';
      return { name: j.name, junk: true, rarity: 0, cm: 0, price: chest ? Math.round(j.price * (.6 + rand() * 1.2)) : j.price, str: chest ? .5 : .15, style: 'steady', shiny: false, mut: '', trait: '', grade: 0 };
    }
    const chosen = !want && fate.tier && DATA.fish[ctx.place].filter(k => k.rarity === fate.tier);
    const pool = want ? [want] : chosen && chosen.length ? chosen : DATA.fish[ctx.place].filter(k => (!k.when || k.when === ctx.band) && (!k.weather || k.weather === ctx.weather)
      && (!k.far || power >= k.far) && (!k.lv || ctx.level >= k.lv));
    const tier = weighted([1, 2, 3, 4, 5, 6].filter(r => pool.some(k => k.rarity === r)), r => TIER[r] * ctx.bait.boost[r]
      * (r >= 3 ? (.6 + power * .8) * (perfectCast ? 1.25 : 1) * (1 + ctx.rod.luck) * luck : 1), rand);
    const kind = weighted(pool.filter(k => k.rarity === tier), k => k.weight, rand);
    let grade = 0;
    for (let i = 0; i < big; i++) grade = Math.max(grade, weighted([0, 1, 2, 3, 4], g => DATA.grades[g].chance, rand)); // 대물 ×3 은 세 번 뽑아 제일 큰 것
    if (grade < 3 && rand() < (ctx.bait.big || 0) + (perfectCast ? .15 : 0)) grade++;
    if (fate.giant) grade = 4;
    // 크기 등급마다 센티미터 칸을 나눠 그 안에서 고른다. 작은 물고기도 반올림으로 등급이 바뀌지 않는다
    const at = g => Math.ceil(kind.minCm + (kind.maxCm - kind.minCm) * DATA.grades[g].min);
    const lo = at(grade), hi = grade === 4 ? kind.maxCm : Math.max(lo, at(grade + 1) - 1);
    return make(kind, fate.cm || lo + Math.floor(rand() * (hi - lo + 1)), ctx.place, fate.shiny || rand() < (shiny || 1) * (ctx.bait.shiny || 1) / 60, fate.mut || one(DATA.muts, mutant || 1, rand), fate.trait || one(DATA.traits, 1, rand));
  }

  // 관리자가 고른 그대로 한 마리. like = { name, mut, trait, shiny, giant, cm }
  function craft(like, rand) {
    const kind = DATA.kindOf(like.name);
    if (!kind) return null;
    const { minCm, maxCm } = kind, from = like.giant ? Math.ceil(minCm + (maxCm - minCm) * DATA.grades[4].min) : minCm;
    return make(kind, like.cm || from + Math.floor(rand() * (maxCm - from + 1)), Object.keys(DATA.fish).find(id => DATA.fish[id].includes(kind)), !!like.shiny, DATA.mutOf(like.mut) ? like.mut : '', DATA.traitOf(like.trait) ? like.trait : '');
  }

  function startWait(f, ctx, rand) {
    const fish = pick(ctx, f.power, f.perfectCast, rand), rare = fish.rarity >= 3;
    const { bite } = ctx.boost || PLAIN, wait = Math.max(.7, Math.max(1.6, (2.4 + 3.6 * rand()) * ctx.bait.wait * (rare ? 1.15 : 1)) / bite);
    // 마지막 톡톡은 입질 바로 앞에 와서 숨을 멈추게 한다. 귀한 고기는 꼭 한 번은 건드려 본다
    const count = Math.floor(rand() * 3) + (rare ? 1 : 0), nibbles = [];
    for (let i = 0, at = wait - .65 - rand() * .5; i < count && at > .5; i++, at -= .6 + rand() * .9) nibbles.unshift(at);
    // 처음에는 톡톡 두 번을 꼭 보여 주고 문다
    const plan = ctx.lesson ? { wait: 4.4, nibbles: [1.5, 2.8] } : { wait, nibbles };
    Object.assign(f, { phase: 'waiting', t: 0, fish, ...plan, near: 0, nibble: 0, holdT: 0, held: false, rest: 0, spooked: 0, teased: 0, news: [] });
  }

  function hook(f, rand) {
    const start = Math.max(9, f.dist);
    Object.assign(f, {
      perfect: f.phase === 'waiting' || f.t <= PERFECT_HOOK, phase: 'reeling', t: 0, start, dist: start, max: start * 1.6,
      tension: .45, strain: 0, slack: 0, jolt: 0, fury: 1, grind: 0, mood: 'calm', moodT: .8 + rand() * .7, dir: 0, jumpT: 0, braced: 0, surged: false, dodged: 0, holdT: 0, news: []
    });
    f.stamina = f.perfect ? .85 : 1;
    f.flow = f.perfect ? .35 : 0;
    return 'hook';
  }

  // 낚시 버튼을 누른 순간
  function press(f, ctx, rand) {
    if (f.phase === 'idle' || f.phase === 'caught' || f.phase === 'lost') {
      Object.assign(f, create(), { phase: 'charge' });
      return 'charge';
    }
    if (f.phase === 'bite') return hook(f, rand);
    if (f.phase !== 'waiting') return null;
    if (f.wait - f.t <= BUFFER) return hook(f, rand);
    if (f.nibble > 0) { startWait(f, ctx, rand); return 'early'; } // 톡톡일 때 채면 도망가고 다른 고기가 온다
    f.held = true;
    const rested = f.rest <= 0;
    f.rest = REST;
    if (!rested) {
      const more = Math.min(.8, SPOOK_MAX - f.spooked); // 마구 눌러도 영영 안 물지는 않게
      f.spooked += more;
      f.wait += more;
      f.nibbles = f.nibbles.map(t => t + more);
      return 'spook';
    }
    f.teased++;
    f.wait = Math.max(f.t + .5, f.wait - .6 - rand() * .4);
    f.nibbles = f.nibbles.filter(t => t < f.wait - .6);
    const curious = f.t + .3 + rand() * .3;
    if (rand() < .35 && curious < f.wait - .6) f.nibbles.unshift(curious);
    return 'tease';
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

  function end(f, phase, why) {
    f.phase = phase;
    return why;
  }

  function calm(f, st, rand) {
    Object.assign(f, { mood: 'calm', dir: 0, moodT: between(st.calm, rand), fury: 1 });
    return null;
  }

  function run(f, time, dir, jolt) {
    Object.assign(f, { mood: 'run', dir, moodT: time, jolt });
    return 'run';
  }

  // 물고기가 다음에 무엇을 할지. 처음 안내(lesson) 중에는 안 뛰고, 반대로 버틸 줄 알 때까지 계속 내달린다
  function think(f, dt, s, st, holding, rand, lesson) {
    if (f.mood === 'jump') {
      const warned = f.jumpT < 0;
      f.jumpT += dt;
      if (warned) { f.air = 0; return f.jumpT >= 0 ? 'jump' : null; }
      if (holding) f.air += dt;
      if (f.jumpT < AIR) return null;
      f.jumpT = 0;
      calm(f, st, rand);
      if (f.air > .2) return null;
      f.dodged++;
      f.stamina = Math.max(0, f.stamina - .28 / Math.pow(DATA.rarity[f.fish.rarity].pool, .8));
      f.flow = Math.min(1, f.flow + .3);
      return 'dodge';
    }
    if (f.fish.rarity >= 3 && !f.surged && f.stamina <= .25) {
      run(f, 1.1 + .4 * s, rand() < .5 ? -1 : 1, .2);
      Object.assign(f, { surged: true, stamina: .25, fury: 1.5 });
      return 'surge';
    }
    f.moodT -= dt;
    if (f.moodT > 0 || (lesson && f.mood === 'run' && f.braced < .7)) return null;
    const jolt = .06 + .2 * s;
    if (f.mood === 'run') return rand() < st.flip ? run(f, between(st.run, rand), -f.dir, jolt / 2) : calm(f, st, rand);
    if (!lesson && rand() < st.jump) { Object.assign(f, { mood: 'jump', jumpT: -WARN, dir: 0 }); return null; }
    return (lesson && !f.braced) || rand() < .65 + .3 * f.stamina ? run(f, between(st.run, rand), rand() < .5 ? -1 : 1, jolt) : calm(f, st, rand);
  }

  // input = { holding, side: -1|0|1 }
  function reel(f, dt, input, ctx, rand) {
    const { holding } = input, { speed, drag } = ctx.reel, st = STYLE[f.fish.style], { pool } = DATA.rarity[f.fish.rarity];
    // 낚싯대가 아무리 좋아도 물고기 힘의 일부는 그대로 온다. 안 그러면 누르고만 있어도 잡힌다
    const s = f.fish.str * (.12 + .88 / ctx.rod.power), junk = f.fish.junk;
    let event = f.mood === 'tired' || junk ? null : think(f, dt, s, st, holding, rand, ctx.lesson);
    if (!junk && f.stamina <= 0 && f.mood !== 'jump' && f.mood !== 'tired' && (f.surged || f.fish.rarity < 3)) {
      Object.assign(f, { mood: 'tired', dir: 0, jolt: 0, strain: 0, stamina: 0, flow: Math.max(f.flow, .3) });
      event = 'tired';
    }
    const tired = f.mood === 'tired', running = f.mood === 'run', flying = f.mood === 'jump' && f.jumpT >= 0;
    const counter = running && (input.side || 0) === -f.dir; // 달아나는 반대쪽으로 버티기
    if (counter) f.braced += dt;
    const pull = s * (.55 + .45 * f.stamina) * (running ? st.pull * f.fury : st.hold * (1 + .4 * Math.sin(f.t * 5))) * (counter ? .45 : 1);

    // 장력
    if (tired) f.tension += holding ? (.62 - f.tension) * 3 * dt : -.35 * dt;
    else if (flying) f.tension += (holding ? 1.2 + .8 * s : -.3) * dt;
    else f.tension += (holding ? .34 + .75 * pull : Math.min(running ? .12 : -.3, .7 * pull - .72)) * dt; // 힘센 고기가 내달리면 놓아도 안 풀린다. 반대로 버텨야 한다
    const jolt = Math.min(f.jolt, dt * (counter ? .6 : 1.3)); // 내달리기 시작할 때 덜컥 당긴다
    f.jolt = Math.max(0, f.jolt - jolt * (counter ? 2 : 1));
    f.tension += jolt;
    // 쉬지 않고 감으면 장력이 갈수록 빨리 오른다. 잠깐 놓으면 식는다
    f.grind = holding && !tired && !junk ? f.grind + dt : Math.max(0, f.grind - dt * 4);
    f.tension += Math.max(0, f.grind - TIRE) * 2.4 * dt;
    if (ctx.rod.tough) f.tension = Math.min(.99, f.tension); // 안 끊어지는 낚싯대
    const stuck = holding && !tired && !junk && f.tension > .93; // 너무 팽팽하면 어떤 낚싯대로도 꿈쩍 안 한다
    const over = f.tension >= 1;
    f.tension = Math.max(0, Math.min(1, f.tension));
    f.strain = Math.max(0, Math.min(1, f.strain + (over ? dt / (SNAP * drag) : -dt / .7)));
    f.slack = f.tension <= .02 && !ctx.rod.tough ? f.slack + dt : 0;

    // 흐름: 좋은 장력을 지키는 동안 찬다
    const sweet = f.tension >= SWEET[0] && f.tension <= SWEET[1];
    f.flow = Math.max(0, Math.min(1, f.flow + (sweet ? dt / 4 : f.tension < SWEET[0] ? -dt / 5 : -dt / 1.5)));
    const flow = 1 + .35 * f.flow;

    // 힘: 줄이 팽팽할수록 빨리 지치고, 너무 늦추면 기운을 차린다
    if (!tired && !flying && !stuck) {
      const work = f.tension < .2 ? -.25 : .3 + f.tension + (counter ? st.counter : 0) + (running && !holding ? st.give : 0);
      const drain = .21 * work * (work > 0 ? flow * Math.sqrt(speed) : 1) / (pool * (.7 + .6 * s));
      f.stamina = Math.max(ctx.lesson && f.braced < .7 ? .35 : 0, Math.min(1, f.stamina - drain * dt)); // 처음에는 버티는 법을 배우기 전에 지치지 않는다
    }

    // 거리: 멀리서 걸어도 싸움이 늘어지지 않게 시작 거리에 맞춰 감긴다. 힘이 남은 고기는 발앞까지 오지 않는다
    if (holding) f.dist -= 2.1 * (.5 + f.start / 26) * speed * flow * (tired || junk ? 2 : flying || stuck ? 0 : running ? .12 : 1 - .5 * f.stamina) * dt;
    else f.dist += (running ? 1.8 * pull : tired || flying ? 0 : .12) * dt;
    f.dist = Math.max(tired || junk ? 0 : 1 + f.start * .28 * f.stamina, Math.min(f.max, f.dist));

    if (f.strain >= 1) return end(f, 'lost', 'snap');
    if (f.slack > (tired ? 3 : SLACK)) return end(f, 'lost', 'slip');
    if (f.dist <= 0) {
      Object.assign(f.fish, { teased: f.teased, dodged: f.dodged }); // 과제가 어떻게 낚았는지를 본다
      return end(f, 'caught', 'caught');
    }
    return event;
  }

  function tick(f, dt, input, ctx, rand) {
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
        f.rest -= dt;
        f.nibble = Math.max(0, f.nibble - dt);
        f.near = Math.min(1, f.t / f.wait);
        f.held = f.held && !!input.holding;
        f.holdT = f.held ? f.holdT + dt : 0;
        if (f.holdT >= HOLD) return end(f, 'idle', 'pickup');
        if (f.t >= f.wait) {
          Object.assign(f, { phase: 'bite', t: 0, near: 1, nibble: 0, holdT: 0 });
          return 'bite';
        }
        if (f.nibbles.length && f.t >= f.nibbles[0]) {
          f.nibbles.shift();
          f.nibble = .35;
          return 'nibble';
        }
        return null;
      case 'bite':
        return f.t > (ctx.lesson ? 8 : .95 + (ctx.reel.speed - 1) * .3) ? end(f, 'lost', 'missed') : null;
      case 'reeling':
        return reel(f, dt, input, ctx, rand);
      default:
        return null;
    }
  }

  // 시간이 흐른다. 일어난 일을 글자로 돌려준다.
  // 화면이 버벅여도 손맛이 같도록 짧게 나눠 계산하고, 한 번에 일이 둘 나면 다음 번에 마저 알린다
  function step(f, dt, input, ctx, rand) {
    const n = Math.max(1, Math.ceil(dt / TICK - 1e-6)), phase = f.phase;
    for (let i = 0; i < n; i++) {
      const event = tick(f, dt / n, input, ctx, rand);
      if (f.phase !== phase) { f.news.length = 0; return event; }
      if (event) f.news.push(event);
    }
    return f.news.shift() || null;
  }

  const Fishing = { create, press, release, step, pick, craft, make, FLIGHT, HOLD, WARN, AIR, SWEET, PERFECT_CAST };
  if (typeof module !== 'undefined') module.exports = Fishing;
  else root.Fishing = Fishing;
})(this);
