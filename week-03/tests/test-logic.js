'use strict';
// 실행: week-03 폴더에서  node --test tests/test-logic.js
const test = require('node:test');
const assert = require('node:assert');
const DATA = require('../js/data.js');
const Env = require('../js/env.js');
const Fishing = require('../js/fishing.js');
const Save = require('../js/save.js');
const Progress = require('../js/progress.js');
const Net = require('../js/net.js');
const Controls = require('../js/controls.js');
const Boost = require('../js/boost.js');
const Admin = require('../js/admin.js');
const Account = require('../js/account.js');
const Guide = require('../js/guide.js');
const Look = require('../js/look.js');

// 늘 같은 순서의 난수
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const PLACES = ['lake', 'river', 'reservoir', 'sea', 'blossom', 'glacier', 'reef', 'oasis', 'volcano', 'swamp', 'cave', 'temple', 'wreck', 'cloud'];
const Num = require('../js/num.js');
const Pace = require('../js/pace.js');
const rod = (id, plus) => Progress.stats('rod', id, plus);
const reel = (id, plus) => Progress.stats('reel', id, plus);
const bait = id => DATA.baits.find(b => b.id === id);
const ctx = extra => Object.assign({ place: 'lake', band: 'day', weather: 'clear', level: 1, rod: rod('bamboo'), reel: reel('basic'), bait: bait('worm') }, extra);

// ---- 자료 ----
test('열네 곳에 404종, 장소마다 여섯 등급이 모두 있다', () => {
  assert.deepStrictEqual(DATA.places.map(p => p.id), PLACES);
  assert.deepStrictEqual(DATA.places.map(p => p.lv), [1, 1, 1, 1, 5, 8, 12, 15, 18, 24, 30, 36, 42, 50]);
  assert.strictEqual(DATA.all.length, 404);
  assert.strictEqual(new Set(DATA.all.map(f => f.name)).size, 404, '이름이 겹친다');
  const shapes = ['slim', 'oval', 'deep', 'long', 'flat', 'tuna', 'sword', 'catfish', 'sturgeon', 'ribbon', 'squid', 'octopus', 'serpent', 'turtle', 'whale', 'jelly', 'ray'];
  const marks = ['none', 'scales', 'stripes', 'spots', 'blotch', 'band', 'patch', 'plates'];
  for (const id of PLACES) {
    const always = DATA.fish[id].filter(f => !f.lv);
    assert.deepStrictEqual([...new Set(DATA.fish[id].map(f => f.rarity))].sort(), [1, 2, 3, 4, 5, 6], id);
    assert.deepStrictEqual([1, 2, 3, 4, 5].filter(r => !always.some(f => f.rarity === r)), [], id);
    if (DATA.places.find(p => p.id === id).lv === 1) {
      const later = DATA.fish[id].filter(f => f.lv);
      assert.strictEqual(later.filter(f => f.rarity < 6).length, 2, id);
      assert.ok(later.some(f => f.rarity === 5) && later.every(f => f.lv >= 5 && f.lv <= (f.rarity === 6 ? 24 : 12)), id);
    }
    for (const f of DATA.fish[id]) {
      assert.ok(f.maxCm > f.minCm && f.weight > 0, f.name);
      assert.ok(shapes.includes(f.art.shape) && marks.includes(f.art.mark) && f.art.back && f.art.belly && f.art.fin, f.name);
      assert.ok(DATA.styles[f.style], f.name);
    }
  }
});

test('장비: 싼 것부터 놓이고, 기본 장비는 공짜이고, 뒤로 갈수록 힘이 세고, id 는 온라인으로 보낼 수 있는 모양이다', () => {
  const least = { rods: 21, reels: 11, baits: 11, hats: 13, floats: 14, charms: 8 };
  for (const [kind, n] of Object.entries(least)) {
    const list = DATA[kind], open = list.filter(x => !x.adminOnly);
    assert.ok(list.length >= n, kind);
    assert.strictEqual(new Set(list.map(x => x.id)).size, list.length, kind);
    assert.strictEqual(new Set(list.map(x => x.name)).size, list.length, kind);
    for (const x of list) assert.ok(/^[a-z]{1,12}$/.test(x.id) && x.price >= 0, x.id);
    if (kind === 'charms') continue;
    assert.strictEqual(open[0].price, 0, kind);
    for (let i = 1; i < open.length; i++) assert.ok(open[i].price >= open[i - 1].price && (open[i].lv || 0) >= (open[i - 1].lv || 0), open[i].id);
  }
  // 기본 길(능력 없는 것)은 비쌀수록 모든 수치가 낫다
  for (const [list, ids] of [[DATA.rods, ['bamboo', 'carbon', 'pro', 'legend']], [DATA.reels, ['basic', 'light', 'marine', 'golden']]]) {
    const path = ids.map(id => list.find(x => x.id === id));
    for (let i = 1; i < 4; i++) for (const k of ['power', 'cast', 'luck', 'speed', 'drag']) if (k in path[i]) assert.ok(path[i][k] > path[i - 1][k], path[i].id + k);
  }
  for (const x of [...DATA.rods, ...DATA.charms]) for (const k of Object.keys(x.boost || {})) assert.ok(Boost.KEYS.includes(k), x.id);
  assert.strictEqual(new Set(DATA.achievements.map(a => a.id)).size, DATA.achievements.length);
});

// ---- 시간 · 날씨 · 대회 (모두에게 같아야 한다) ----
test('시각은 0~24 이고 하루를 고루 지나간다', () => {
  const bands = new Set();
  for (let ms = 0; ms < Env.DAY_MS; ms += 5000) {
    const h = Env.hour(ms);
    assert.ok(h >= 0 && h < 24, String(h));
    bands.add(Env.band(h));
  }
  assert.deepStrictEqual([...bands].sort(), ['dawn', 'day', 'dusk', 'night']);
  assert.strictEqual(Env.hour(12345), Env.hour(12345 + Env.DAY_MS));
});

test('날씨는 4분 동안 같고, 네 가지가 다 나온다', () => {
  const slot = 4 * 60 * 1000;
  assert.strictEqual(Env.weather(slot * 7), Env.weather(slot * 7 + slot - 1));
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(Env.weather(i * slot));
  assert.deepStrictEqual([...seen].sort(), ['clear', 'cloudy', 'fog', 'rain']);
});

test('대회는 10분마다 3분 동안', () => {
  const ten = 10 * 60 * 1000;
  assert.deepStrictEqual(Env.contest(ten * 5), { id: 5, active: true, left: 180 });
  assert.deepStrictEqual(Env.contest(ten * 5 + 179000), { id: 5, active: true, left: 1 });
  assert.deepStrictEqual(Env.contest(ten * 5 + 180000), { id: 5, active: false, left: 420 });
});

test('시세: 8분마다 한 곳, 112분이면 열네 곳을 다 돌고 연달아 같은 곳이 없다', () => {
  const slot = 8 * 60 * 1000;
  const at = i => Env.market(i * slot);
  assert.deepStrictEqual(Env.market(slot * 3 + 1000), { place: at(3).place, rate: 1.5, left: 479 });
  assert.strictEqual(Env.market(slot * 4 - 1).place, at(3).place);
  for (let n = 0; n < 400; n++) {
    assert.strictEqual(new Set(PLACES.map((_, k) => at(n * PLACES.length + k).place)).size, PLACES.length);
    if (n) assert.notStrictEqual(at(n * PLACES.length).place, at(n * PLACES.length - 1).place);
  }
});

// ---- 낚시 ----
const rarityOf = (place, r) => DATA.fish[place].find(f => f.rarity === r);
const fishOf = (kind, cm, place) => Fishing.make(kind, cm || kind.maxCm, place || PLACES.find(p => DATA.fish[p].includes(kind)));
const toWait = (f, c, rand, power = .6) => {
  Fishing.press(f, c, rand);
  Fishing.step(f, power, {}, c, rand);
  Fishing.release(f, c);
  while (f.phase === 'flying') Fishing.step(f, .05, {}, c, rand);
  assert.strictEqual(f.phase, 'waiting');
  return f;
};
const toBite = (f, c, rand) => {
  toWait(f, c, rand);
  for (let i = 0; i < 400 && f.phase === 'waiting'; i++) Fishing.step(f, .05, {}, c, rand);
  assert.strictEqual(f.phase, 'bite');
  return f;
};
const hooked = (fish, c, rand) => {
  const f = toBite(Fishing.create(), c, rand);
  f.fish = fish;
  assert.strictEqual(Fishing.press(f, c, rand), 'hook');
  return f;
};
// 장력이 0.7 아래면 감고, 뛰면 놓고, 내달리면 반대로 버티는 낚시꾼
function fight(f, c, rand, { steer = true, hop = true, dt = .05, seen = [], limit = .7 } = {}) {
  for (let i = 0; i < 120 / dt && f.phase === 'reeling'; i++) {
    const e = Fishing.step(f, dt, { holding: f.mood === 'tired' || (f.tension < limit && !(hop && f.mood === 'jump')), side: steer && f.mood === 'run' ? -f.dir : 0 }, c, rand);
    if (e) seen.push(e);
  }
  return f.phase;
}

test('누르고 있으면 힘이 차올랐다 내려가고, 놓으면 그만큼 날아간다', () => {
  const rand = seeded(1), c = ctx(), f = Fishing.create();
  assert.strictEqual(Fishing.press(f, c, rand), 'charge');
  Fishing.step(f, 0.3, {}, c, rand);
  assert.ok(f.power > 0.4 && f.power < 0.6, String(f.power));
  Fishing.step(f, 0.3, {}, c, rand);
  assert.ok(f.power > 0.95);
  Fishing.step(f, 0.6, {}, c, rand);
  assert.ok(f.power < 0.05);
  Fishing.step(f, 0.45, {}, c, rand);
  assert.strictEqual(Fishing.release(f, c, rand), 'cast');
  assert.strictEqual(f.phase, 'flying');
  assert.ok(Math.abs(f.dist - (5 + 17 * f.power)) < 1e-9);
  const events = [];
  for (let i = 0; i < 20 && f.phase === 'flying'; i++) events.push(Fishing.step(f, 0.05, {}, c, rand));
  assert.ok(events.includes('land'));
  assert.strictEqual(f.phase, 'waiting');
  assert.ok(f.fish && f.fish.name, '떨어질 때 고기가 정해진다');
});

test('톡톡 건드릴 때 채면 도망가고 다른 고기가 온다', () => {
  const rand = seeded(3), c = ctx();
  let f, nibbled = false;
  for (let n = 0; n < 20 && !nibbled; n++) {
    f = toWait(Fishing.create(), c, rand);
    for (let i = 0; i < 400 && f.phase === 'waiting' && !nibbled; i++) nibbled = Fishing.step(f, 0.05, {}, c, rand) === 'nibble';
  }
  assert.ok(nibbled, '입질 전에 건드리는 신호가 있어야 한다');
  const was = f.fish;
  assert.strictEqual(Fishing.press(f, c, rand), 'early');
  assert.strictEqual(f.phase, 'waiting');
  assert.ok(f.fish !== was && f.t === 0);
});

test('유혹: 쉬었다 누르면 기다림이 줄고, 마구 누르면 늘어나되 끝없이 늘지는 않는다', () => {
  const rand = seeded(5), c = ctx();
  for (let n = 0; n < 60; n++) {
    const f = toWait(Fishing.create(), c, rand);
    f.wait = 6; f.nibbles = [];
    Fishing.step(f, .5, {}, c, rand);
    assert.strictEqual(Fishing.press(f, c, rand), 'tease');
    assert.ok(f.wait >= 5 && f.wait <= 5.4, String(f.wait));
    for (const t of f.nibbles) assert.ok(t > f.t && t < f.wait - .5);
    f.nibbles = [];
    const before = f.wait;
    Fishing.step(f, .3, {}, c, rand);
    assert.strictEqual(Fishing.press(f, c, rand), 'spook');
    assert.ok(Math.abs(f.wait - before - .8) < 1e-9);
    for (let i = 0; i < 10; i++) Fishing.press(f, c, rand);
    assert.ok(f.wait <= before + 2.4 + 1e-9, '마구 눌러도 2.4초까지만');
    Fishing.step(f, 1.25, {}, c, rand);
    assert.strictEqual(f.nibble > 0 ? 'tease' : Fishing.press(f, c, rand), 'tease');
  }
});

test('꾹 누르고 있으면 줄을 걷고, 짧게 누르면 안 걷는다', () => {
  const rand = seeded(7), c = ctx();
  let f = toWait(Fishing.create(), c, rand);
  f.wait = 9; f.nibbles = [];
  Fishing.press(f, c, rand);
  f.nibbles = [];
  let ev = null;
  for (let i = 0; i < 10; i++) ev = Fishing.step(f, .05, { holding: true }, c, rand) || ev;
  assert.deepStrictEqual([f.phase, ev], ['waiting', null]);
  assert.ok(f.holdT > .45);
  for (let i = 0; i < 3; i++) ev = Fishing.step(f, .05, { holding: true }, c, rand) || ev;
  assert.deepStrictEqual([f.phase, ev], ['idle', 'pickup']);
  f = toWait(f, c, rand);
  f.wait = 9; f.nibbles = [];
  Fishing.press(f, c, rand);
  for (let i = 0; i < 30; i++) { f.nibbles = []; Fishing.step(f, .05, { holding: i < 5 }, c, rand); }
  assert.strictEqual(f.phase, 'waiting');
  assert.strictEqual(f.holdT, 0);
});

test('입질 바로 앞(0.12초)에 누른 것은 완벽한 챔질로 친다', () => {
  const rand = seeded(9), c = ctx();
  for (const [left, want] of [[.1, 'hook'], [.3, 'tease']]) {
    const f = toWait(Fishing.create(), c, rand);
    f.nibbles = []; f.wait = f.t + left;
    assert.strictEqual(Fishing.press(f, c, rand), want);
    assert.strictEqual(f.perfect, want === 'hook');
  }
});

test('입질을 놓치면 실패, 바로 채면 완벽한 챔질', () => {
  const rand = seeded(5), c = ctx();
  let f = toBite(Fishing.create(), c, rand), ev = null;
  for (let i = 0; i < 40 && f.phase === 'bite'; i++) ev = Fishing.step(f, 0.05, {}, c, rand) || ev;
  assert.deepStrictEqual([f.phase, ev], ['lost', 'missed']);
  f = toBite(f, c, rand);
  Fishing.step(f, 0.2, {}, c, rand);
  assert.strictEqual(Fishing.press(f, c, rand), 'hook');
  assert.deepStrictEqual([f.phase, f.perfect], ['reeling', true]);
});

test('계속 감기만 하면 끊어지고, 내버려 두면 빠진다', () => {
  for (const [r, holding, want] of [[3, true, 'snap'], [4, true, 'snap'], [5, true, 'snap'], [1, false, 'slip'], [3, false, 'slip']]) {
    let n = 0;
    for (let s = 1; s <= 20; s++) {
      const rand = seeded(s * 71), c = ctx(), f = hooked(fishOf(rarityOf('lake', r)), c, rand);
      let ev = null;
      for (let i = 0; i < 800 && f.phase === 'reeling'; i++) ev = Fishing.step(f, 0.05, { holding }, c, rand) || ev;
      if (ev === want) n++;
    }
    assert.ok(n >= 18, `등급 ${r} ${want} ${n}/20`);
  }
});

test('장력이 1 이 되어도 바로 끊기지 않고, 릴이 좋을수록 오래 버틴다', () => {
  const time = r => {
    const rand = seeded(3), c = ctx({ reel: r }), f = hooked(fishOf(rarityOf('lake', 5)), c, rand);
    f.moodT = 99; f.tension = 1;
    let t = 0;
    while (f.phase === 'reeling') { Fishing.step(f, 1 / 120, { holding: true }, c, rand); t += 1 / 120; }
    return t;
  };
  assert.ok(Math.abs(time(reel('basic')) - .35) < .03, String(time(reel('basic'))));
  assert.ok(Math.abs(time(reel('golden')) - .35 * 1.7) < .03, String(time(reel('golden'))));
  const rand = seeded(3), c = ctx(), f = hooked(fishOf(rarityOf('lake', 5)), c, rand);
  f.moodT = 99; f.tension = 1;
  Fishing.step(f, .2, { holding: true }, c, rand);
  assert.ok(f.strain > .5 && f.strain < .65, String(f.strain));
  Fishing.step(f, .5, { holding: false }, c, rand);
  assert.ok(f.phase === 'reeling' && f.strain < .1, '늦기 전에 놓으면 풀린다');
});

test('잘 다루면 흔한·드문 물고기는 시작 장비로 늘 잡힌다', () => {
  for (const place of PLACES) for (const kind of DATA.fish[place].filter(k => k.rarity <= 2)) for (let s = 1; s <= 12; s++) {
    const rand = seeded(s * 31 + 1), c = ctx({ place });
    assert.strictEqual(fight(hooked(fishOf(kind), c, rand), c, rand), 'caught', kind.name + s);
  }
});

test('전설 물고기: 좋은 장비와 솜씨면 잡히고, 시작 장비로 서툴면 거의 못 잡는다', () => {
  const wins = (c, how) => {
    let n = 0;
    for (const place of PLACES) for (let s = 1; s <= 12; s++) {
      const rand = seeded(s * 97), at = Object.assign({}, c, { place });
      if (fight(hooked(fishOf(rarityOf(place, 5)), at, rand), at, rand, how) === 'caught') n++;
    }
    return n / 60;
  };
  const good = wins(ctx({ rod: rod('legend'), reel: reel('golden') })), poor = wins(ctx(), { steer: false, hop: false });
  assert.ok(good >= .9, '좋은 장비 ' + good);
  assert.ok(poor < .3, '시작 장비 ' + poor);
});

test('꾹 누르고만 있으면 어떤 낚싯대로도 못 잡는다', () => {
  for (const [r, plus, l] of [['bamboo', 0, 'basic'], ['legend', 10, 'golden'], ['abysslord', 10, 'eternal'], ['admin', 0, 'eternal']]) for (let kind = 1; kind <= 5; kind++) for (let s = 1; s <= 8; s++) {
    const mine = Save.blank();
    mine.own.rod.push(r); mine.own.reel.push(l); mine.use.rod = r; mine.use.reel = l; mine.plus['rod:' + r] = plus; mine.plus['reel:' + l] = plus;
    const g = Progress.gear(mine, true), rand = seeded(s * 31), c = ctx({ rod: g.rod, reel: g.reel }), f = hooked(fishOf(rarityOf('lake', kind)), c, rand);
    for (let t = 0; t < 40 && f.phase === 'reeling'; t += .05) Fishing.step(f, .05, { holding: true, side: 0 }, c, rand);
    assert.notStrictEqual(f.phase, 'caught', [r, kind, s].join());
  }
});

test('성격이 다르면 다르게 싸운다', () => {
  const c = ctx({ rod: rod('pro'), reel: reel('marine') }), told = {};
  for (const style of Object.keys(DATA.styles)) {
    const kind = Object.assign({}, rarityOf('lake', 3), { style });
    told[style] = { run: 0, jump: 0, dodge: 0, runTime: 0 };
    for (let s = 1; s <= 40; s++) {
      const rand = seeded(s * 13), f = hooked(fishOf(kind, 40, 'lake'), c, rand), seen = [];
      while (f.phase === 'reeling') {
        const e = Fishing.step(f, .05, { holding: f.mood === 'tired' || (f.tension < .7 && f.mood !== 'jump') }, c, rand);
        if (e) seen.push(e);
        if (f.mood === 'run') told[style].runTime += .05;
      }
      for (const e of seen) if (e in told[style]) told[style][e]++;
    }
  }
  assert.ok(told.dart.run > told.steady.run * 1.6, JSON.stringify(told));
  assert.ok(told.dive.runTime / told.dive.run > told.dart.runTime / told.dart.run * 1.8, JSON.stringify(told));
  assert.ok(told.jump.jump > told.steady.jump * 4 && told.dive.jump === 0, JSON.stringify(told));
  assert.ok(told.jump.dodge > told.jump.jump * .9, '놓아 주면 받아넘긴다');
});

test('점프: 예고 뒤에 뛰고, 놓으면 힘이 크게 빠지고, 감고 있으면 장력이 확 오른다', () => {
  const c = ctx(), rand = seeded(21);
  const leap = holding => {
    const f = hooked(fishOf(rarityOf('lake', 3)), c, rand);
    Object.assign(f, { mood: 'jump', jumpT: -Fishing.WARN, tension: .5, stamina: .9 });
    const seen = [], top = [];
    let warn = 0;
    while (f.phase === 'reeling' && f.mood === 'jump') {
      const e = Fishing.step(f, .02, { holding: holding && f.jumpT >= 0 }, c, rand);
      if (f.jumpT < 0) warn += .02;
      if (e) seen.push(e);
      top.push(f.tension);
    }
    return { seen, top: Math.max(...top), stamina: f.stamina, warn, dodged: f.dodged };
  };
  const good = leap(false), bad = leap(true);
  assert.deepStrictEqual([good.seen, good.dodged], [['jump', 'dodge'], 1]);
  assert.ok(Math.abs(good.warn - .35) < .05, String(good.warn));
  assert.ok(good.stamina < .8 && good.top <= .51, JSON.stringify(good));
  assert.ok(!bad.seen.includes('dodge') && bad.top > .95, JSON.stringify(bad));
});

test('희귀 이상은 지치기 전에 딱 한 번 발악하고, 지치면 시원하게 끌려온다', () => {
  for (const r of [2, 3, 4, 5]) for (let s = 1; s <= 10; s++) {
    const rand = seeded(s * 53), c = ctx({ rod: rod('legend', 10), reel: reel('golden', 10) }), f = hooked(fishOf(rarityOf('sea', r), 0, 'sea'), c, rand), seen = [];
    assert.strictEqual(fight(f, c, rand, { seen }), 'caught');
    assert.strictEqual(seen.filter(e => e === 'surge').length, r >= 3 ? 1 : 0, `${r}: ${seen}`);
    assert.strictEqual(seen.filter(e => e === 'tired').length, 1);
    if (r >= 3) assert.ok(seen.indexOf('surge') < seen.indexOf('tired'));
  }
  const rand = seeded(5), c = ctx(), f = hooked(fishOf(rarityOf('sea', 2), 0, 'sea'), c, rand);
  f.stamina = 0;
  Fishing.step(f, .02, { holding: true }, c, rand);
  assert.strictEqual(f.mood, 'tired');
  while (f.phase === 'reeling') Fishing.step(f, .05, { holding: true }, c, rand);
  assert.strictEqual(f.phase, 'caught', '지친 뒤에는 꾹 감아도 안 끊긴다');
});

test('좋은 장력을 지키면 흐름이 차서 빨리 감긴다', () => {
  const pull = flow => {
    const rand = seeded(5), c = ctx(), f = hooked(fishOf(rarityOf('sea', 2), 0, 'sea'), c, rand);
    Object.assign(f, { moodT: 99, tension: .6, flow, dist: 14, stamina: .5 });
    Fishing.step(f, .1, { holding: true }, c, rand);
    return 14 - f.dist;
  };
  assert.ok(Math.abs(pull(1) / pull(0) - 1.35) < .03, String(pull(1) / pull(0)));
  const rand = seeded(5), c = ctx(), f = hooked(fishOf(rarityOf('sea', 2), 0, 'sea'), c, rand);
  Object.assign(f, { moodT: 99, flow: 0 });
  for (let i = 0; i < 60; i++) { f.tension = .65; Fishing.step(f, .05, { holding: false }, c, rand); }
  assert.ok(f.flow > .5, String(f.flow));
});

test('화면이 빠르든 느리든(1/144~0.1초) 싸움이 비슷하게 끝난다', () => {
  const run = dt => {
    let time = 0, wins = 0;
    for (let s = 1; s <= 80; s++) {
      const rand = seeded(s * 211), c = ctx({ rod: rod('carbon'), reel: reel('light') }), f = hooked(fishOf(rarityOf('river', 3), 45, 'river'), c, rand);
      if (fight(f, c, rand, { dt }) === 'caught') { wins++; time += f.t; }
    }
    return { wins, time: time / wins };
  };
  const base = run(1 / 60);
  for (const dt of [1 / 144, 1 / 30, .1]) {
    const got = run(dt);
    assert.ok(Math.abs(got.time / base.time - 1) < .12 && Math.abs(got.wins - base.wins) <= 6, `${dt}: ${JSON.stringify([got, base])}`);
  }
});

test('물고기는 조건(시간·날씨·거리·레벨)을 따르고 크기와 등급은 범위 안', () => {
  const rand = seeded(11), met = new Set();
  for (const place of PLACES) for (const band of ['day', 'night']) for (const power of [0.1, 1]) for (const level of [1, 12]) {
    for (let i = 0; i < 600; i++) {
      const got = Fishing.pick(ctx({ place, band, level }), power, false, rand);
      if (got.junk) { assert.ok(got.price > 0 && got.rarity === 0); continue; }
      const kind = DATA.fish[place].find(f => f.name === got.name);
      met.add(got.name);
      assert.ok(Number.isInteger(got.cm) && got.cm >= kind.minCm && got.cm <= kind.maxCm);
      assert.strictEqual(got.grade, DATA.gradeOf(got.name, got.cm));
      assert.deepStrictEqual([got.style, got.rarity], [(got.trait && DATA.traitOf(got.trait).style) || kind.style, kind.rarity]);
      if (kind.when) assert.strictEqual(kind.when, band, got.name);
      if (kind.weather) assert.strictEqual(kind.weather, 'clear', got.name);
      if (kind.far) assert.ok(power >= kind.far, got.name);
      if (kind.lv) assert.ok(level >= kind.lv, got.name);
    }
  }
  assert.ok(DATA.all.some(k => k.lv && met.has(k.name)), '레벨이 되면 새 어종이 나온다');
});

test('크기 등급과 반짝이가 정한 만큼 나온다', () => {
  const rand = seeded(19), n = 60000, grades = [0, 0, 0, 0, 0];
  let shiny = 0, fish = 0;
  for (let i = 0; i < n; i++) {
    const got = Fishing.pick(ctx(), 1, false, rand);
    if (got.junk) continue;
    fish++;
    grades[got.grade]++;
    if (got.shiny) shiny++;
  }
  assert.ok(Math.abs(shiny / fish - 1 / 60) < .003, String(fish / shiny));
  grades.forEach((g, i) => assert.ok(Math.abs(g / fish - DATA.grades[i].chance) < .06, `${i}: ${g / fish}`));
  assert.ok(grades[4] / fish > .005 && grades[4] / fish < .04, String(grades[4] / fish));
});

test('좋은 미끼·운 좋은 낚싯대·완벽한 던지기는 귀한 물고기를 더 부르고, 생새우는 큰 놈을 부른다', () => {
  const count = (extra, perfect, ok = g => g.rarity >= 3) => {
    const rand = seeded(13);
    let n = 0;
    for (let i = 0; i < 12000; i++) if (ok(Fishing.pick(ctx(extra), 1, perfect, rand))) n++;
    return n;
  };
  const base = count({}, false);
  assert.ok(count({ bait: bait('gold') }, false) > base * 1.4);
  assert.ok(count({ rod: rod('legend', 10) }, false) > base * 1.15);
  assert.ok(count({}, true) > base * 1.1);
  assert.ok(count({ bait: bait('shrimp') }, false, g => g.grade >= 2) > count({}, false, g => g.grade >= 2) * 1.2);
});

// ---- 저장 ----
const mem = init => {
  const m = new Map(init ? [[Save.KEY, init]] : []);
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, x) => m.set(k, String(x)) };
};

test('저장값이 없거나 깨지면 기본값', () => {
  for (const raw of [null, '{oops', 'null', '[1]', '{"v":2,"coins":"x","dex":5,"own":3,"use":{"rod":"없는것"}}',
    '{"v":3,"plus":{"rod:bamboo":99,"rod:legend":3,"x":1},"bag":[null,{},{"u":1,"name":"없는고기","cm":3}],"stats":5,"quests":[{"type":"place","place":"달","need":1,"reward":5,"have":0},{"type":"any","need":1,"reward":5}]}'])
    assert.deepStrictEqual(Save.load(mem(raw)), Save.blank(), String(raw));
});

test('예전 저장의 도감은 이어받는다', () => {
  const s = Save.load(mem('{"tier":4,"dex":{"붕어":{"count":2,"maxCm":31}},"beaten":[0]}'));
  assert.deepStrictEqual(s.dex, { '붕어': { count: 2, maxCm: 31 } });
  assert.strictEqual(s.coins, 0);
});

test('v2 저장은 하나도 안 잃고 옮기고, 낚싯대에 붙어 있던 릴도 챙겨 준다', () => {
  const v2 = {
    v: 2, coins: 12345, xp: 2222, dex: { '붕어': { count: 7, maxCm: 38 }, '청새치': { count: 1, maxCm: 300 } },
    own: { rod: ['bamboo', 'carbon', 'pro'], bait: ['worm', 'paste', 'gold'], hat: ['none', 'crown'], float: ['red', 'gold'] },
    use: { rod: 'pro', bait: 'gold', hat: 'crown', float: 'gold' },
    quests: [{ type: 'place', place: 'sea', need: 5, reward: 225, have: 2 }, { type: 'fish', place: 'lake', name: '붕어', need: 3, reward: 180, have: 1 }, { type: 'rare', need: 1, reward: 260, have: 0 }],
    ach: ['first', 'ten', 'legend', 'meter'], stats: { total: 88, perfect: 21, earned: 30000, wins: 2, night: 9 }, daily: '2026-12-25'
  };
  const s = Save.load(mem(JSON.stringify(v2)));
  for (const k of ['coins', 'xp', 'dex', 'quests', 'ach', 'daily']) assert.deepStrictEqual(s[k], v2[k], k);
  for (const k of ['rod', 'bait', 'hat', 'float']) assert.deepStrictEqual([s.own[k], s.use[k]], [v2.own[k], v2.use[k]], k);
  assert.deepStrictEqual([s.own.reel, s.use.reel], [['basic', 'light', 'marine'], 'marine']);
  for (const [k, n] of Object.entries(v2.stats)) assert.strictEqual(s.stats[k], n, k);
  assert.deepStrictEqual([s.v, s.bag, s.plus, s.stats.sold], [3, [], {}, 0]);
  const box = mem();
  Save.write(box, s);
  assert.deepStrictEqual(Save.load(box), s, '한 번 옮긴 뒤에도 그대로');
  assert.strictEqual(Progress.gear(s).rod.id, 'pro');
});

test('이름을 바꾼 물고기도 도감·살림망·과제가 이어진다', () => {
  const [was, now] = Object.entries(DATA.renamed)[0], rarity = DATA.kindOf(now).rarity, box = memory();
  for (const [a, b] of Object.entries(DATA.renamed)) assert.ok(DATA.kindOf(a) === DATA.kindOf(b) && DATA.kindOf(b).name === b);
  box.setItem(Save.KEY, JSON.stringify({ v: 3, dex: { [was]: { count: 4, maxCm: 70, shiny: true } }, bag: [{ u: 3, name: was, cm: 60, grade: 1, place: 'lake', worth: 90 }], quests: [{ type: 'fish', place: 'lake', name: was, need: 3, have: 1, reward: 10 }] }));
  const s = Save.load(box);
  assert.deepStrictEqual(s.dex, { [now]: { count: 4, maxCm: 70, shiny: true } });
  assert.deepStrictEqual([s.bag[0].name, s.bag[0].rarity, s.quests[0].name], [now, rarity, now]);
});

test('저장하고 다시 읽으면 같고, 저장이 막혀도 죽지 않는다', () => {
  const s = mem(), state = Save.blank(), rand = seeded(31);
  Object.assign(state, { coins: 70, xp: 9, daily: '2026-12-26' });
  state.own.rod.push('carbon'); state.use.rod = 'carbon';
  state.plus['rod:carbon'] = 4;
  Progress.quests(state, rand);
  for (let i = 0; i < 5; i++) Progress.record(state, Fishing.pick(ctx(), 1, false, rand), info(), rand);
  assert.ok(state.bag.length);
  Progress.lock(state, state.bag[0].u);
  Save.write(s, state);
  assert.deepStrictEqual(Save.load(s), state);
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepStrictEqual(Save.load(bad), Save.blank());
  assert.doesNotThrow(() => Save.write(bad, state));
});

// ---- 성장 ----
const info = extra => Object.assign({ place: 'lake', band: 'day', weather: 'clear', perfect: false }, extra);
const crucian = (cm, extra) => Object.assign(Fishing.make(DATA.kindOf('붕어'), cm, 'lake'), extra);

test('레벨은 경험치가 쌓일수록 천천히 오른다', () => {
  assert.deepStrictEqual(Progress.level(0), { level: 1, exact: 1, have: 0, need: 60 });
  assert.deepStrictEqual(Progress.level(60), { level: 2, exact: 2, have: 0, need: 105 });
  assert.ok(Progress.level(5000).level > 10);
});

test('잡으면 살림망·경험치·도감이 쌓이고, 처음 잡은 종과 최고 기록을 알려 준다', () => {
  const s = Save.blank();
  const a = Progress.record(s, crucian(30), info());
  assert.ok(a.first && a.worth > 0 && a.xp > 0 && a.coins === 0);
  assert.deepStrictEqual(s.dex['붕어'], { count: 1, maxCm: 30 });
  assert.deepStrictEqual(s.bag, [{ u: 1, name: '붕어', cm: 30, rarity: 1, grade: 2, shiny: false, mut: '', trait: '', perfect: false, place: 'lake', worth: a.worth, lock: false }]);
  assert.ok(a.achievements.some(x => x.id === 'first'), '첫 물고기 업적');
  const b = Progress.record(s, crucian(35, { shiny: true }), info({ perfect: true }));
  assert.ok(!b.first && b.best && b.shiny && b.grade === 3 && b.worth > a.worth * 4 && b.achievements.every(x => x.id !== 'first'));
  assert.deepStrictEqual([s.stats.total, s.stats.perfect, s.stats.big, s.stats.shiny, s.dex['붕어'].shiny], [2, 1, 1, 1, true]);
  assert.ok(Math.abs(Progress.value(crucian(30, { shiny: true })).worth / Progress.value(crucian(30)).worth - 4) < .1);
});

test('고물은 도감·살림망에 안 남고 바로 돈이 된다', () => {
  const s = Save.blank();
  const r = Progress.record(s, { name: '낡은 장화', junk: true, price: 5, rarity: 0, cm: 0 }, info());
  assert.deepStrictEqual([r.coins, s.coins], [5, 5]);
  assert.deepStrictEqual([s.dex, s.stats.total, s.bag], [{}, 0, []]);
});

test('살림망이 가득 차면 잠기지 않은 가장 싼 것을 팔고 알린다', () => {
  const s = Save.blank();
  for (let i = 0; i < 24; i++) assert.strictEqual(Progress.record(s, crucian(30 + (i % 9)), info()).sold, null);
  const cheap = s.bag.reduce((a, b) => (b.worth < a.worth ? b : a));
  Progress.lock(s, cheap.u);
  const next = s.bag.filter(b => !b.lock).reduce((a, b) => (b.worth < a.worth ? b : a)), coins = s.coins;
  const r = Progress.record(s, crucian(38), info());
  assert.deepStrictEqual(r.sold, { name: '붕어', cm: next.cm, coins: next.worth });
  assert.ok(s.bag.length === 24 && s.bag.some(b => b.u === cheap.u) && s.coins >= coins + next.worth);
  for (const b of s.bag) b.lock = true;
  const full = Progress.record(s, crucian(13), info());
  assert.strictEqual(full.sold.cm, 13, '전부 잠갔으면 방금 잡은 것을 판다');
});

test('팔기: 잠긴 것은 빼고, 시세가 오른 곳 것은 비싸게, 두 번 눌러도 한 번만', () => {
  const s = Save.blank();
  for (const [cm, place] of [[30, 'lake'], [31, 'lake'], [33, 'river']]) Progress.record(s, crucian(cm), info({ place }));
  const [a, b, c] = s.bag.slice(), market = { place: 'river', rate: 1.5, left: 10 }, coins = s.coins;
  assert.strictEqual(Progress.lock(s, a.u), true);
  assert.deepStrictEqual([Progress.price(b, market), Progress.price(c, market)], [b.worth, Math.round(c.worth * 1.5)]);
  const r = Progress.sell(s, 'all', market);
  assert.deepStrictEqual([r.count, r.coins, s.coins, s.bag.length], [2, b.worth + Math.round(c.worth * 1.5), coins + r.coins, 1]);
  assert.strictEqual(Progress.sell(s, a.u, null).count, 1, '하나씩은 잠긴 것도 팔 수 있다');
  assert.deepStrictEqual([Progress.sell(s, a.u, null).coins, Progress.sell(s, 'all', null).count, s.stats.sold], [0, 0, 3]);
  Progress.record(s, crucian(30), info());
  assert.ok(s.bag[0].u > c.u, '번호는 다시 쓰지 않는다');
});

test('과제는 늘 3개, 다 하면 보상을 주고 새로 채운다', () => {
  const s = Save.blank(), rand = seeded(17);
  Progress.quests(s, rand);
  assert.strictEqual(s.quests.length, 3);
  s.quests[0] = { type: 'place', place: 'lake', need: 1, have: 0, reward: 111 };
  const before = s.coins;
  const r = Progress.record(s, crucian(30), info(), rand);
  assert.ok(r.quests.some(q => q.reward === 111));
  assert.ok(s.coins >= before + 111);
  assert.strictEqual(s.quests.length, 3);
});

test('과제: 종류마다 글이 있고, 열린 곳에서만 나오고, 할 일을 하면 찬다', () => {
  const rand = seeded(23), types = new Set();
  for (let i = 0; i < 400; i++) {
    const s = Save.blank();
    s.stats.total = 10;
    s.xp = i % 2 ? 0 : 1400;
    for (const q of Progress.quests(s, rand)) {
      types.add(q.type);
      assert.ok(Progress.questText(q).length > 3 && q.reward > 0 && q.need > 0 && !/undefined|알 수 없는/.test(Progress.questText(q)), JSON.stringify(q));
      if (q.place === 'glacier') assert.ok(Progress.level(s.xp).level >= 8);
      if (q.name) assert.ok(DATA.fish[q.place].some(k => k.name === q.name && !k.lv));
    }
    assert.strictEqual(new Set(s.quests.map(q => q.type)).size, 3);
  }
  assert.deepStrictEqual([...types].sort(), ['any', 'big', 'dodge', 'fish', 'night', 'perfect', 'place', 'rare', 'rarity', 'sell', 'size', 'tease', 'upgrade']);
  const only = q => { const s = Save.blank(); s.quests = [Object.assign({ need: 9, have: 0, reward: 1 }, q)]; return s; };
  const caught = (q, fish, extra) => { const s = only(q); Progress.record(s, fish, info(extra), rand); return s.quests[0].have; };
  for (const [q, fish, extra, want] of [
    [{ type: 'any' }, crucian(30), {}, 1], [{ type: 'place', place: 'sea' }, crucian(30), {}, 0], [{ type: 'fish', name: '붕어' }, crucian(30), {}, 1],
    [{ type: 'size', cm: 40 }, crucian(40), {}, 1], [{ type: 'rare' }, crucian(30), {}, 0], [{ type: 'perfect' }, crucian(30), { perfect: true }, 1],
    [{ type: 'night' }, crucian(30), { band: 'night' }, 1], [{ type: 'rarity', rarity: 1 }, crucian(30), {}, 1], [{ type: 'rarity', rarity: 2 }, crucian(30), {}, 0],
    [{ type: 'big' }, crucian(38), {}, 1], [{ type: 'big' }, crucian(25), {}, 0], [{ type: 'tease' }, crucian(30, { teased: 2 }), {}, 1], [{ type: 'tease' }, crucian(30, { teased: 0 }), {}, 0], [{ type: 'dodge' }, crucian(30, { dodged: 2 }), {}, 2]
  ]) assert.strictEqual(caught(q, fish, extra), want, JSON.stringify(q));
  const s = only({ type: 'sell', need: 2, reward: 77 }), box = mem();
  Progress.record(s, crucian(30), info(), rand);
  Progress.record(s, crucian(31, { dodged: 3 }), info(), rand);
  assert.strictEqual(s.stats.dodge, 3);
  Progress.sell(s, 'all', null);
  Save.write(box, s);
  assert.strictEqual(Save.load(box).quests[0].have, 2, '정산 전에 꺼도 다 한 과제는 남는다');
  assert.strictEqual(Progress.settle(s, rand).quests[0].reward, 77);
  s.quests[1] = { type: 'upgrade', need: 1, have: 0, reward: 5 };
  s.coins = 1e5;
  Progress.upgrade(s, 'rod', 'bamboo');
  assert.deepStrictEqual(Progress.settle(s, rand).quests.map(q => q.type), ['upgrade']);
  assert.deepStrictEqual([Progress.settle(s, rand), s.quests.length], [{ quests: [], achievements: [] }, 3]);
});

test('과제: 처음 열 마리까지는 시작하자마자 할 수 있는 것만 나온다', () => {
  const rand = seeded(5), types = new Set();
  for (let i = 0; i < 200; i++) {
    const s = Save.blank();
    s.stats.total = i % 10;
    for (const q of Progress.quests(s, rand)) { types.add(q.type); assert.ok(!q.place || q.place === 'lake'); }
  }
  assert.deepStrictEqual([...types].sort(), ['any', 'fish', 'perfect', 'sell', 'tease']);
});

test('업적까지 얼마나 왔는지 세고, 다 찬 것과 받는 것이 같다', () => {
  const s = Save.blank();
  assert.deepStrictEqual(Progress.feat(s, 'fifty'), { have: 0, need: 50 });
  Object.assign(s.stats, { total: 70, perfect: 7 });
  s.dex['붕어'] = { count: 3, maxCm: 33 };
  assert.deepStrictEqual([Progress.feat(s, 'fifty'), Progress.feat(s, 'perfect'), Progress.feat(s, 'meter')], [{ have: 50, need: 50 }, { have: 7, need: 20 }, { have: 33, need: 100 }]);
  const full = DATA.achievements.filter(a => { const f = Progress.feat(s, a.id); return f.have >= f.need; }).map(a => a.id);
  assert.deepStrictEqual(Progress.award(s, null).map(a => a.id), full);
});

test('추천: 종류마다 가진 것 다음 물건을, 얼마가 모자란지와 함께', () => {
  const s = Save.blank();
  s.coins = 320;
  const pick = () => Progress.advise(s).map(a => [a.kind, a.item.id, a.lack, a.locked]);
  assert.deepStrictEqual(pick(), [['rod', 'glass', 380, true], ['reel', 'light', 680, true], ['bait', 'paste', 0, false]]);
  for (const kind of ['rod', 'reel', 'bait']) s.own[kind] = DATA[kind + 's'].filter(x => !x.adminOnly).map(x => x.id);
  assert.deepStrictEqual(pick(), []);
});

test('상점: 레벨이 모자라면 잠겨 있고, 돈이 모자라면 못 사고, 사면 바로 쓰고, 산 건 다시 고른다', () => {
  const s = Save.blank(), price = DATA.rods.find(r => r.id === 'carbon').price;
  assert.strictEqual(Progress.buy(s, 'rod', 'carbon'), 'locked');
  s.xp = 200;
  assert.strictEqual(Progress.buy(s, 'rod', 'carbon'), 'poor');
  s.coins = price + 400;
  assert.strictEqual(Progress.buy(s, 'rod', 'carbon'), 'bought');
  assert.deepStrictEqual([s.coins, s.use.rod], [400, 'carbon']);
  assert.strictEqual(Progress.buy(s, 'rod', 'bamboo'), 'equipped');
  assert.deepStrictEqual([s.coins, s.use.rod], [400, 'bamboo']);
  assert.strictEqual(Progress.buy(s, 'rod', '없는것'), 'none');
  assert.strictEqual(Progress.buy(s, '없는종류', 'x'), 'none');
  s.coins = 9999;
  assert.strictEqual(Progress.buy(s, 'reel', 'light'), 'bought');
  assert.deepStrictEqual([s.use.reel, Progress.gear(s).reel.speed], ['light', DATA.reels.find(r => r.id === 'light').speed]);
});

test('강화: 늘 성공하고 수치가 오르고, +5·+10 은 보너스, 끝이 있다', () => {
  const s = Save.blank();
  assert.strictEqual(Progress.upgrade(s, 'rod', 'bamboo'), 'poor');
  assert.strictEqual(Progress.upgrade(s, 'rod', 'carbon'), 'none', '안 가진 것');
  assert.strictEqual(Progress.upgrade(s, 'bait', 'worm'), 'none');
  s.coins = 1e6;
  for (const [kind, id, main] of [['rod', 'bamboo', 'power'], ['reel', 'basic', 'speed']]) {
    for (let plus = 0; plus < Progress.MAX_PLUS; plus++) {
      const was = Progress.gear(s)[kind], cost = Progress.upgradeCost(kind, id, plus), coins = s.coins;
      assert.strictEqual(Progress.upgrade(s, kind, id), 'done');
      const now = Progress.gear(s)[kind];
      assert.ok(cost > 0 && s.coins === coins - cost && now.plus === plus + 1 && now[main] > was[main], `${id}+${plus}`);
      assert.deepStrictEqual(Progress.stats(kind, id, plus + 1)[main], now[main]);
      if (plus) assert.ok(cost >= Progress.upgradeCost(kind, id, plus - 1));
    }
    assert.strictEqual(Progress.upgradeCost(kind, id, 10), null);
    assert.strictEqual(Progress.upgrade(s, kind, id), 'max');
    for (let p = 0; p <= 10; p++) assert.strictEqual(typeof Progress.perk(kind, p), p === 5 || p === 10 ? 'string' : 'object');
  }
  const up = (p, k) => Progress.stats('rod', 'pro', p)[k] - Progress.stats('rod', 'pro', p - 1)[k];
  assert.ok(up(5, 'luck') > 0 && up(4, 'luck') === 0 && up(10, 'cast') > up(9, 'cast') * 3);
  assert.deepStrictEqual(Progress.settle(s).achievements.map(a => a.id), ['forge', 'master']);
});

test('레벨이 오르면 새로 열린 것을 알려 준다', () => {
  assert.ok(Progress.unlocks(8).some(t => t.includes('설산 빙호')));
  assert.ok(Progress.unlocks(3).some(t => t.includes('카본 낚싯대')));
  assert.ok(Progress.unlocks(5).some(t => t.includes('거울 호수')));
  assert.deepStrictEqual([Progress.unlocks(1), Progress.unlocks(99)], [[], []]);
  const s = Save.blank();
  s.xp = 58;
  const r = Progress.record(s, crucian(30), info());
  assert.strictEqual(r.levelUp, 2);
  assert.deepStrictEqual(r.unlocks, Progress.unlocks(2));
});

test('업적은 한 번씩만, 도감을 다 모으면 장소 업적과 완성 업적', () => {
  const s = Save.blank();
  for (const k of DATA.all) s.dex[k.name] = { count: 1, maxCm: k.maxCm };
  const got = Progress.award(s, null).map(a => a.id);
  for (const id of ['half', 'all', 'legend', 'legends', 'meter', 'rare', 'glacier', ...PLACES.map(p => 'dex' + p)]) assert.ok(got.includes(id), id);
  assert.deepStrictEqual(Progress.award(s, null), []);
  s.stats.wins++;
  assert.deepStrictEqual(Progress.settle(s).achievements.map(a => a.id), ['winner']);
});

test('출석 보너스는 하루 한 번', () => {
  const s = Save.blank();
  assert.ok(Progress.daily(s, '2026-12-26') > 0);
  assert.strictEqual(Progress.daily(s, '2026-12-26'), 0);
  assert.ok(Progress.daily(s, '2026-12-27') > 0);
});

// ---- 온라인 ----
const A = 'aaaaaaaa1', B = 'bbbbbbbb2';
const pose = (id, extra) => JSON.stringify(Object.assign({ id, n: '철수', x: 1, z: 2, y: 0 }, extra));
const msg = o => Net.decode(JSON.stringify(Object.assign({ id: A, n: '철수' }, o)));

test('닉네임과 채팅을 다듬는다 (글자 수는 500까지)', () => {
  assert.strictEqual(Net.cleanNick('  아주아주아주아주긴닉네임입니다 '), '아주아주아주아주긴닉네임');
  assert.strictEqual(Net.cleanNick(' \u0000\n '), '낚시꾼');
  assert.strictEqual(Net.cleanText('  안녕\n\n  하세요  '), '안녕 하세요');
  assert.strictEqual(Net.cleanText('가'.repeat(900)).length, 500);
});

test('채팅은 검열하지 않고 친 그대로 보낸다', () => {
  for (const t of ['12345 67890','ㅋㅋㅋ ㅠㅠ ㅇㅈ', '👨‍👩‍👧 ！？', '붕어 55cm', '가'.repeat(500)])
    assert.strictEqual(Net.cleanText(t), t, t.slice(0, 20));
  assert.strictEqual(msg({ t: '가'.repeat(500) }).text.length, 500);
});

test('화면을 망가뜨리는 보이지 않는 문자만 뺀다', () => {
  assert.strictEqual(Net.cleanText('안\u202E녕\u0007\u200B'), '안녕');
  assert.strictEqual(Net.cleanNick('\u200B\u2066'), '낚시꾼');
});

test('이상한 메시지는 버린다', () => {
  for (const raw of ['', '{', 'null', '[]', '{"id":"x"}', pose(A, { x: 'a' }), pose('<script>'), 'x'.repeat(9000)])
    assert.strictEqual(Net.decode(raw), null, raw.slice(0, 30));
  assert.deepStrictEqual(Net.decode(pose(A, { x: 999, z: -999 })),
    { kind: 'pose', id: A, nick: '철수', x: 70, z: -90, yaw: 0, level: 1, hat: 'none', look: '', float: 'red', bob: null });
  assert.deepStrictEqual(Net.decode(pose(A, { l: 7, h: 'straw', c: 'gold', b: [3, -900] })),
    { kind: 'pose', id: A, nick: '철수', x: 1, z: 2, yaw: 0, level: 7, hat: 'straw', look: '', float: 'gold', bob: [3, -40] });
  assert.deepStrictEqual(msg({ t: '하이' }), { kind: 'chat', id: A, nick: '철수', text: '하이' });
  assert.deepStrictEqual(msg({ f: '붕어', s: 30, r: 1 }), { kind: 'catch', id: A, nick: '철수', fish: '붕어', cm: 30, rarity: 1 });
  assert.deepStrictEqual(msg({ e: 2 }), { kind: 'emote', id: A, nick: '철수', emote: 2 });
  assert.deepStrictEqual(Net.decode(JSON.stringify({ id: A, bye: 1 })), { kind: 'bye', id: A });
  for (const o of [{ t: '   ' }, { f: '', s: 3, r: 1 }, { f: '붕어', s: 1e9, r: 1 }, { f: '붕어', s: 3, r: 9 }, { e: 99 }])
    assert.strictEqual(msg(o), null, JSON.stringify(o));
});

test('사람 목록: 들어오고, 나가고, 소식 없으면 사라진다', () => {
  const room = Net.createRoom(B);
  room.receive(Net.decode(pose(B)), 0);
  assert.strictEqual(room.list().length, 0, '내 메시지는 무시');
  room.receive(Net.decode(pose(A)), 0);
  assert.deepStrictEqual(room.list().map(p => p.nick), ['철수']);
  room.prune(14000);
  assert.strictEqual(room.list().length, 1);
  room.prune(15100);
  assert.strictEqual(room.list().length, 0);
  room.receive(Net.decode(pose(A)), 8000);
  room.receive({ kind: 'bye', id: A }, 8001);
  assert.strictEqual(room.list().length, 0);
});

test('사람은 30명까지만 받는다', () => {
  const room = Net.createRoom(B);
  for (let i = 0; i < 50; i++) room.receive(Net.decode(pose('peer000' + (100 + i))), 0);
  assert.strictEqual(room.list().length, 30);
});

test('채팅 횟수 제한은 없고, 차단한 사람만 안 보인다', () => {
  const room = Net.createRoom(B);
  const say = now => room.receive({ kind: 'chat', id: A, nick: '철수', text: 'ㅋ' }, now);
  for (let i = 0; i < 200; i++) assert.ok(say(i));
  room.receive(Net.decode(pose(A)), 6000);
  room.mute(A);
  assert.strictEqual(say(20000), null);
  room.receive(Net.decode(pose(A)), 20001);
  assert.strictEqual(room.list().length, 0);
});

test('차단: 다시 들어와서 아이디 앞이 바뀌어도 그대로고, 풀면 다시 보인다', () => {
  const face = Net.faceOf(A), again = 'zzzzzz' + face, room = Net.createRoom(B, [face]);
  const say = id => room.receive({ kind: 'chat', id, nick: '철수', text: 'ㅋ' }, 0);
  assert.strictEqual(say(A), null);
  assert.strictEqual(say(again), null);
  assert.ok(room.receive({ kind: 'admin', id: again, act: 'kick' }, 0), '관리자 명령은 차단으로 못 피한다');
  room.unmute(face);
  assert.ok(say(again));
  room.receive(Net.decode(pose(again)), 1);
  assert.strictEqual(room.list().length, 1);
  room.mute(again);
  assert.strictEqual(room.list().length, 0);
});

function fakeMqtt() {
  const sent = [], subs = [], handlers = {}, opened = [], ended = [];
  const client = {
    connected: false, on: (k, f) => { handlers[k] = f; }, end: force => ended.push(force),
    subscribe: t => subs.push(['sub', t]), unsubscribe: t => subs.push(['unsub', t]),
    publish: (t, m) => sent.push([t, JSON.parse(m)])
  };
  return { mqtt: { connect: url => { opened.push(url); return client; } }, client, sent, subs, handlers, opened, ended };
}

test('장소마다 다른 방을 쓰고, 연달아 보내도 막지 않고, 옮길 때 인사하고 나간다', () => {
  const f = fakeMqtt(), got = [], status = [];
  const link = Net.link({ mqtt: f.mqtt, url: 'x', root: 'r', id: B, gap: 0, later: () => {}, onMessage: m => got.push(m), onStatus: s => status.push(s) });
  link.join('lake');
  assert.strictEqual(link.chat('나', '연결 전'), null, '연결 전에는 못 보낸다');
  f.client.connected = true;
  f.handlers.connect();
  assert.deepStrictEqual(f.subs.pop(), ['sub', 'r/lake']);
  assert.deepStrictEqual(status, [true]);
  f.handlers.message('r/lake', pose(A), {});
  f.handlers.message('r/sea', pose(A), {});
  f.handlers.message('r/lake', pose(A), { retain: true });
  assert.strictEqual(got.length, 1, '다른 방과 저장된(retain) 메시지는 무시');
  for (let i = 0; i < 20; i++) assert.strictEqual(link.chat('나', ' 11111 22222 '), '11111 22222');
  const said = () => { const [t, m] = f.sent.pop(); delete m.q; return [t, m]; }; // q 는 확인용 번호
  assert.deepStrictEqual(said(), ['r/lake', { id: B, n: '나', t: '11111 22222' }]);
  link.catch('나', { name: '붕어', cm: 31, rarity: 1 });
  assert.deepStrictEqual(said(), ['r/lake', { id: B, n: '나', f: '붕어', s: 31, r: 1 }]);
  link.emote('나', 3);
  assert.deepStrictEqual(said(), ['r/lake', { id: B, n: '나', e: 3 }]);
  link.pose('나', { x: 1.234, z: 2, yaw: 0, level: 3, hat: 'cap', float: 'sky', bob: [1.005, -8] });
  assert.deepStrictEqual(f.sent.pop(), ['r/lake', { id: B, n: '나', x: 1.23, z: 2, y: 0, l: 3, h: 'cap', c: 'sky', b: [1, -8] }]);
  link.join('sea');
  assert.deepStrictEqual(f.sent.pop(), ['r/lake', { id: B, bye: 1 }]);
  assert.deepStrictEqual(f.subs.slice(-2), [['unsub', 'r/lake'], ['sub', 'r/sea']]);
});

// 가짜 시계: 1초에 5개 넘게 보내면 중계 서버가 버리므로 시간 간격을 본다
function paced({ echo = true, got = [] } = {}) {
  let t = 0;
  const timers = [], sent = [], f = fakeMqtt();
  f.client.publish = (topic, m) => {
    sent.push(Object.assign({ at: t, topic }, JSON.parse(m)));
    if (echo) f.handlers.message(topic, m, {});
  };
  const link = Net.link({ mqtt: f.mqtt, url: 'x', root: 'r', id: B, onMessage: m => got.push(m), onStatus() {}, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }) });
  link.join('lake');
  f.client.connected = true;
  f.handlers.connect();
  const run = until => {
    for (;;) {
      timers.sort((x, y) => x.at - y.at);
      if (!timers.length || timers[0].at > until) break;
      const next = timers.shift();
      t = next.at;
      next.fn();
    }
    t = until;
  };
  return { link, sent, run, f };
}

test('연달아 말해도 하나도 안 버리고, 중계 서버 한도 안에서 순서대로 보낸다', () => {
  const { link, sent, run } = paced();
  const said = Array.from({ length: 40 }, (_, i) => '말' + i);
  for (const t of said) assert.strictEqual(link.chat('나', t), t);
  for (let i = 0; i < 10; i++) link.pose('나', { x: i, z: 0, yaw: 0 });
  run(60000);
  assert.deepStrictEqual(sent.filter(m => m.t).map(m => m.t), said);
  assert.deepStrictEqual(sent.filter(m => m.x !== undefined).map(m => m.x), [9], '위치는 마지막 것만');
  for (let i = 1; i < sent.length; i++) assert.ok(sent[i].at - sent[i - 1].at >= 250, String(sent[i].at - sent[i - 1].at));
});

test('말이 밀려 있어도 위치는 2초 남짓마다 나간다(안 그러면 남에게서 사라진다)', () => {
  const { link, sent, run } = paced();
  for (let i = 0; i < 60; i++) link.chat('나', 'ㅋ' + i);
  for (let t = 0; t <= 12000; t += 150) { run(t); link.pose('나', { x: 1, z: 0, yaw: 0 }); }
  const at = sent.filter(m => m.x !== undefined && m.at <= 12000).map(m => m.at);
  assert.ok(at.length >= 4, String(at.length));
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] <= 2600, String(at[i] - at[i - 1]));
});

test('장소를 옮겨도 밀린 말은 말한 장소로 간다', () => {
  const { link, sent, run } = paced();
  link.chat('나', '하나');
  link.chat('나', '둘');
  link.join('sea');
  run(5000);
  assert.deepStrictEqual(sent.filter(m => m.t).map(m => [m.t, m.topic]), [['하나', 'r/lake'], ['둘', 'r/lake']]);
});

test('서버가 말을 버리면(내게도 안 돌아오면) 세 번까지 다시 보낸다', () => {
  const { link, sent, run } = paced({ echo: false });
  link.chat('나', '들려?');
  run(60000);
  const tries = sent.filter(m => m.t === '들려?');
  assert.strictEqual(tries.length, 4);
  assert.ok(tries.every(m => m.q === tries[0].q), '같은 번호여야 받는 쪽이 거른다');
});

test('돌아온 말은 다시 안 보내고, 같은 말이 두 번 와도 한 번만 보인다', () => {
  const got = [], { link, sent, run, f } = paced({ got });
  link.chat('나', '안녕');
  run(60000);
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(got.length, 0, '내 말은 위로 안 올린다');
  const other = JSON.stringify({ id: A, n: '철수', t: 'ㅋㅋ', q: 7 });
  for (let i = 0; i < 3; i++) f.handlers.message('r/lake', other, {});
  f.handlers.message('r/lake', JSON.stringify({ id: A, n: '철수', t: 'ㅋㅋ', q: 8 }), {});
  assert.deepStrictEqual(got.map(m => [m.text, m.seq]), [['ㅋㅋ', 7], ['ㅋㅋ', 8]], '일부러 두 번 친 말은 둘 다');
});

test('내 말이 안 돌아와도 새로 친 말이 재전송에 밀려 늦어지지 않는다', () => {
  const { link, sent, run } = paced({ echo: false });
  for (let i = 1; i <= 25; i++) { run(i * 60); link.chat('나', '도배 ' + i); }
  run(9000); // 25개를 0.25초 간격으로 보내면 6.5초면 다 나간다
  assert.strictEqual(new Set(sent.filter(m => m.t).map(m => m.t)).size, 25);
});

// 서 있어도 위치를 2초마다 보낸다
const idle = (link, run, until) => { for (let t = 0; t <= until; t += 2000) { run(t); link.pose('나', { x: 0, z: 0, yaw: 0 }); } };

test('내 것이 계속 돌아오면 연결을 건드리지 않는다', () => {
  const { link, run, f } = paced();
  idle(link, run, 60000);
  assert.strictEqual(f.subs.length, 2);
  assert.strictEqual(f.opened.length, 1);
});

test('내 것이 하나도 안 돌아오면 다시 구독하고, 그래도 조용하면 새로 연결한다', () => {
  const { link, sent, run, f } = paced({ echo: false });
  idle(link, run, 8000);
  assert.deepStrictEqual(f.subs, [['sub', 'r/all'], ['sub', 'r/lake'], ['sub', 'r/all'], ['sub', 'r/lake']]);
  assert.strictEqual(f.opened.length, 1);
  idle(link, run, 16000);
  assert.strictEqual(f.opened.length, 2, '새 연결');
  assert.strictEqual(f.ended.length, 1, '예전 연결은 끊는다');
  f.client.connected = false;
  assert.strictEqual(link.chat('나', '다시 붙는 중'), '다시 붙는 중', '그 사이에 친 말은 받아 둔다');
  f.client.connected = true;
  f.handlers.connect();
  run(20000);
  assert.ok(sent.some(m => m.t === '다시 붙는 중'));
});

// ---- 이벤트 · 관리자 ----
const command = (act, spec, at = 1e12) => ({ from: A, act, to: '', text: JSON.stringify(spec), at });

test('보내는 길이 먹통이던 동안 한 말은 새로 연결한 뒤에 전해진다', () => {
  const { link, sent, run, f } = paced({ echo: false });
  link.chat('나', '들어가라');
  idle(link, run, 14000); // 그 사이에 다시 구독하고, 새 연결을 연다
  assert.strictEqual(f.opened.length, 2);
  run(18000);
  const before = sent.filter(m => m.t).length;
  f.handlers.connect();
  run(19000);
  assert.strictEqual(sent.filter(m => m.t).length, before + 1);
});

test('이벤트 값: 정해진 범위의 정수만 받고, 이상하면 1 배이거나 버린다', () => {
  assert.deepStrictEqual(Boost.parse('event', '{"m":10,"luck":5,"coin":1001,"xp":-2,"bite":1.5}'), { m: 10, luck: 5, coin: 1, xp: 1, bite: 1, big: 1, shiny: 1, mutant: 1 });
  for (const bad of ['', 'x', 'null', '[]', '{}', '{"m":0}', '{"m":9999,"luck":5}']) assert.strictEqual(Boost.parse('event', bad), null, bad);
  assert.deepStrictEqual(Boost.parse('sky', '{"m":60,"weather":"fog","time":"night"}'), { m: 60, weather: 'fog', time: 'night' });
  assert.strictEqual(Boost.parse('sky', '{"m":60,"weather":"태풍","time":"night"}'), null);
  assert.strictEqual(Boost.parse('sky', '{"m":60,"weather":"fog","time":"toString"}'), null);
  assert.deepStrictEqual(Boost.parse('gift', '{"coin":5000}'), { coin: 5000 });
  assert.deepStrictEqual(Boost.parse('gift', '{"luck":5,"m":10}'), { luck: 5, m: 10 });
  for (const bad of ['{"coin":-5}', '{"coin":1e16}', '{"coin":"9a"}', '{"coin":"무한"}', '{"luck":5}', '{"luck":1001,"m":5}']) assert.strictEqual(Boost.parse('gift', bad), null, bad);
  assert.strictEqual(Boost.parse('kick', '{"m":5}'), null);
});

test('신 명령: 정한 모양만 받는다', () => {
  assert.deepStrictEqual(Boost.parse('gift', '{"up":10}'), { up: 10 });
  assert.deepStrictEqual(Boost.parse('gift', '{"rod":"galaxy"}'), { rod: 'galaxy' });
  assert.deepStrictEqual(Boost.parse('gift', '{"item":"hat:crown"}'), { item: 'hat:crown' });
  assert.deepStrictEqual(Boost.parse('gift', '{"charm":"luck","m":30}'), { charm: 'luck', m: 30 });
  assert.deepStrictEqual(Boost.parse('gift', '{"make":"붕어","mut":"gold","trait":"<b>","shiny":1}'), { make: '붕어', mut: 'gold', trait: '', shiny: 1, giant: 0 });
  assert.deepStrictEqual(Boost.parse('school', '{"x":3,"z":-12,"m":5}'), { x: 3, z: -12, m: 5 });
  for (const [act, bad] of [['gift', '{"item":"rod:admin"}'], ['gift', '{"item":"hat:<b>"}'], ['gift', '{"charm":"luck"}'], ['gift', '{"make":""}'], ['school', '{"x":300,"z":-12,"m":5}'], ['school', '{"x":3,"z":-12}']]) assert.strictEqual(Boost.parse(act, bad), null, bad);
  assert.deepStrictEqual(Boost.parse('warp', '{"x":1.5,"z":-3,"place":"sea"}'), { x: 1.5, z: -3, place: 'sea' });
  assert.deepStrictEqual(Boost.parse('freeze', '{"s":10}'), { s: 10 });
  assert.deepStrictEqual(Boost.parse('show', '{"kind":"quake"}'), { kind: 'quake' });
  assert.strictEqual(Boost.parse('crown', '{"m":60,"on":0}').on, false);
  for (const [act, bad] of [['gift', '{"rod":"<b>"}'], ['gift', '{"up":-1}'], ['warp', '{}'], ['warp', '{"x":"1","z":2}'], ['freeze', '{"s":61}'], ['show', '{"kind":"x"}'], ['crown', '{}']])
    assert.strictEqual(Boost.parse(act, bad), null, act + bad);
});

test('무한 레벨과 날고 있는 높이가 전해지고, 이상한 값은 버린다', () => {
  const far = Net.decode(pose(A, { l: -1, v: 8 }));
  assert.strictEqual(far.level, '∞');
  assert.strictEqual(far.up, 8);
  assert.strictEqual(Net.decode(pose(A, { l: -2, v: 999 })).level, 1);
  assert.strictEqual(Net.decode(pose(A, { v: 999 })).up, 25);
  assert.strictEqual('up' in Net.decode(pose(A, { v: 'x' })), false);
});

test('켜 둔 이벤트는 정한 시간만 살아 있고, 남은 시간을 알려 준다', () => {
  const c = command('event', { m: 10, luck: 5 });
  assert.strictEqual(Boost.life(c), 600000);
  assert.strictEqual(Boost.current(c, 1e12 + 60000).left, 540);
  assert.strictEqual(Boost.current(c, 1e12 + 600000), null);
  assert.strictEqual(Boost.current(undefined, 1e12), null);
  assert.strictEqual(Boost.life({ act: 'kick', text: '{"m":60}', at: 0 }), 0, '내보내기는 오래 살아 있지 않는다');
});

test('배수는 곱해지고 1000 을 안 넘고, 이름표로 읽힌다', () => {
  assert.deepStrictEqual(Boost.combine({ luck: 5, coin: 2 }, false, null, { luck: 3 }), { luck: 15, coin: 2, xp: 1, bite: 1, big: 1, shiny: 1, mutant: 1 });
  assert.strictEqual(Boost.combine({ luck: 100 }, { luck: 50 }).luck, 1000);
  assert.strictEqual(Boost.label(Boost.combine({ luck: 5 }, { coin: 2 })), '행운 ×5, 코인 ×2');
  assert.strictEqual(Boost.label(Boost.none()), '');
});

test('깜짝 이벤트는 20분마다 5분, 대회와 안 겹치고 다음 것을 미리 알려 준다', () => {
  let on = 0;
  const kinds = new Set();
  for (let s = 0; s < 7200; s++) {
    const now = 1.7e12 + s * 1000, e = Boost.surprise(now);
    assert.ok(e.left > 0 && Boost.label(e));
    if (!e.active) { assert.strictEqual(Boost.label(Boost.surprise(now + e.left * 1000)), Boost.label(e)); continue; }
    on++;
    kinds.add(Boost.label(e));
    assert.ok(!Env.contest(now).active);
  }
  assert.strictEqual(on, 1800);
  assert.ok(kinds.size >= 4, [...kinds].join());
});

test('행운이 오르면 희귀 이상이 뚜렷이 늘고, 평소에는 전설이 드물다', () => {
  const rate = (place, luck) => {
    const rand = seeded(7), n = 20000, c = ctx({ place, boost: { luck, bite: 1, big: 1, shiny: 1 } }), got = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) got[Fishing.pick(c, 1, false, rand).rarity]++;
    return { rare: (got[3] + got[4] + got[5]) / n, legend: got[5] / n };
  };
  for (const place of PLACES) {
    const plain = rate(place, 1), lucky = rate(place, 5), wild = rate(place, 100);
    assert.ok(plain.rare > .05 && plain.rare < .16 && plain.legend < .01, place + JSON.stringify(plain));
    assert.ok(lucky.rare > plain.rare * 2.5, place + JSON.stringify([plain, lucky]));
    assert.ok(wild.rare > .85, place + JSON.stringify(wild));
  }
});

test('이벤트: 큰 물고기·빠른 입질·코인·경험치 배수가 실제로 먹힌다', () => {
  const avg = big => { const rand = seeded(3), c = ctx({ boost: { luck: 1, bite: 1, big } }); let sum = 0, n = 0; for (let i = 0; i < 6000; i++) { const f = Fishing.pick(c, .5, false, rand); if (f.name === '붕어') { sum += f.cm; n++; } } return sum / n; };
  assert.ok(avg(3) > avg(1) * 1.2, [avg(1), avg(3)].join());
  const wait = bite => { const rand = seeded(5), c = ctx({ boost: { luck: 1, bite, big: 1, shiny: 1 } }), f = Fishing.create(); Fishing.press(f, c, rand); Fishing.step(f, .3, {}, c, rand); Fishing.release(f, c); while (f.phase === 'flying') Fishing.step(f, .1, {}, c, rand); return f.wait; };
  assert.ok(Math.abs(wait(3) - wait(1) / 3) < 1e-9 && wait(10) >= .7);
  const fish = Fishing.make(DATA.all.find(f => f.name === '붕어'), 30, 'lake'), info = boost => ({ place: 'lake', band: 'day', weather: 'clear', boost: Boost.combine(boost) });
  const one = Progress.record(Save.blank(), fish, info()), many = Progress.record(Save.blank(), fish, info({ coin: 3, xp: 2 }));
  assert.ok(Math.abs(many.worth - one.worth * 3) <= 2, JSON.stringify([one, many]));
  assert.strictEqual(many.xp, one.xp * 2);
});

test('레벨과 코인에 끝이 없다: 하나씩 센 것과 같고, 아주 커도 바로 답한다', () => {
  for (let xp = 0; xp < 60000; xp += 7) {
    let lv = 1, need = 60, left = xp;
    while (left >= need) { left -= need; lv++; need = 60 + (lv - 1) * 45; }
    assert.deepStrictEqual(Progress.level(xp), { level: lv, exact: lv, have: left, need });
  }
  for (const lv of [201, 99999, 20000001, 12345678901234567890n, 10n ** 30n, 10n ** 33n + 12345n, BigInt('9'.repeat(68))]) {
    assert.strictEqual(Progress.level(Progress.xpFor(lv)).exact, lv);
    assert.strictEqual(BigInt(Progress.level(Num.minus(Progress.xpFor(lv), 1)).exact), BigInt(lv) - 1n);
  }
  const s = Save.blank();
  s.coins = Number.MAX_SAFE_INTEGER;
  Progress.earn(s, 500);
  assert.strictEqual(s.coins, BigInt(Number.MAX_SAFE_INTEGER) + 500n, '끝을 넘어도 그대로 쌓인다');
  assert.strictEqual(Net.decode(JSON.stringify({ ...JSON.parse(pose(A)), l: 123456 })).level, 123456);
});

test('큰 수: 넣은 수 그대로이고, 무한이라고 써야만 무한이다', () => {
  assert.strictEqual(Num.read('99,999,999,999,999,999,999'), 99999999999999999999n);
  assert.strictEqual(Num.read('9'.repeat(68)), BigInt('9'.repeat(68)));
  assert.strictEqual(Num.read('123'), 123);
  for (const t of ['무한', '무한대', ' ∞ ']) assert.strictEqual(Num.read(t), Infinity);
  for (const t of ['9'.repeat(69), '1e9', '-5', '3.5', 'Infinity', '만원', '']) assert.strictEqual(Num.read(t), null, t);
  const store = mem(), s = Save.load(store);
  s.coins = 99999999999999999999n;
  s.xp = Progress.xpFor(10n ** 30n);
  Save.write(store, s);
  const back = Save.load(store);
  assert.deepStrictEqual([back.coins, Progress.level(back.xp).exact], [99999999999999999999n, 10n ** 30n]);
  assert.strictEqual(Progress.buy(back, 'bait', DATA.baits.find(b => b.price > 0).id), 'bought');
  assert.strictEqual(back.coins, 99999999999999999999n - BigInt(DATA.baits.find(b => b.price > 0).price));
  assert.deepStrictEqual([Num.short(99999999), Num.short(150000000), Num.short(10n ** 68n)], ['99,999,999', '1.5억', '1무량대수']);
  assert.strictEqual(Net.decode(JSON.stringify({ ...JSON.parse(pose(A)), l: '99999999999999999999' })).level, 99999999999999999999n);
});

test('돌연변이와 특성: 드물게 나오고, 값에 곱해지고, 도감과 살림망에 남는다', () => {
  const rand = seeded(11), n = 60000, seen = {}, traits = {};
  for (let i = 0; i < n; i++) { const f = Fishing.pick(ctx({ place: PLACES[i % 10], level: 40 }), rand(), false, rand); if (f.junk) continue; if (f.mut) seen[f.mut] = (seen[f.mut] || 0) + 1; if (f.trait) traits[f.trait] = 1; }
  assert.deepStrictEqual(Object.keys(seen).sort(), DATA.muts.map(m => m.id).sort());
  assert.strictEqual(Object.keys(traits).length, DATA.traits.length);
  const all = Object.values(seen).reduce((a, b) => a + b);
  assert.ok(all / n > .002 && all / n < .04, `돌연변이 ${(all / n * 100).toFixed(2)}%`);
  for (const m of DATA.muts) {
    const k = Progress.value(crucian(30, { mut: m.id })).worth / Progress.value(crucian(30)).worth;
    assert.ok(Math.abs(k / m.mult - 1) < .05, m.id);
  }
  const store = mem(), s = Save.load(store), r = Progress.record(s, crucian(30, { mut: 'gold', trait: 'plump' }), info());
  assert.ok(r.fresh && r.achievements.some(a => a.id === 'mutant'));
  assert.ok(!Progress.record(s, crucian(31, { mut: 'gold' }), info()).fresh);
  Save.write(store, s);
  const back = Save.load(store);
  assert.deepStrictEqual([back.dex['붕어'].muts, back.stats.mutant, back.bag[0].mut, back.bag[0].trait], [['gold'], 2, 'gold', 'plump']);
  const always = Fishing.pick(ctx({ fate: { mut: 'neon' } }), .5, true, rand);
  assert.strictEqual(always.mut, 'neon');
  const lively = Fishing.make(DATA.kindOf('붕어'), 30, 'lake', false, '', 'lively');
  assert.deepStrictEqual([DATA.kindOf('붕어').style, lively.style], ['steady', 'jump'], '팔팔한 고기는 뛰어오른다');
});

test('관리자 낚싯대는 관리자만, 무한 코인이면 돈이 안 든다', () => {
  const s = Save.blank();
  assert.strictEqual(Progress.buy(s, 'rod', 'admin'), 'none');
  assert.strictEqual(Progress.buy(s, 'rod', 'galaxy'), 'locked');
  assert.strictEqual(Progress.buy(s, 'rod', 'galaxy', { admin: true, free: true }), 'bought');
  assert.strictEqual(s.coins, 0);
  assert.strictEqual(Progress.buy(s, 'rod', 'admin', { admin: true }), 'bought');
  assert.strictEqual(s.use.rod, 'admin');
});

test('관리자 낚싯대는 안 끊기지만, 누르고만 있으면 못 잡고 제대로 다뤄야 잡힌다', () => {
  for (const holding of [true, false]) {
    const mine = Save.blank();
    mine.own.rod.push('admin');
    mine.use.rod = 'admin';
    const rand = seeded(9), c = ctx({ rod: Progress.gear(mine, true).rod }), f = hooked(fishOf(rarityOf('sea', 5), 0, 'sea'), c, rand);
    for (let t = 0; t < 60 && f.phase === 'reeling'; t += .05) Fishing.step(f, .05, { holding, side: 0 }, c, rand);
    assert.strictEqual(f.phase, 'reeling');
    assert.strictEqual(fight(f, c, rand), 'caught');
  }
});

test('고른 물고기만 물고, 낚싯대 능력이 제대로 적혀 있다', () => {
  const rand = seeded(2), c = ctx({ want: '백상아리' });
  for (let i = 0; i < 200; i++) assert.strictEqual(Fishing.pick(c, .1, false, rand).name, '백상아리');
  assert.ok(DATA.rods.length >= 15);
  assert.strictEqual(new Set(DATA.rods.map(r => r.id)).size, DATA.rods.length);
  for (const x of [...DATA.rods, ...DATA.charms]) for (const k of Object.keys(x.boost || {})) assert.ok(Boost.KEYS.includes(k), x.id);
  const open = DATA.rods.filter(r => !r.adminOnly).map(r => r.price);
  assert.deepStrictEqual(open, [...open].sort((a, b) => a - b), '싼 것부터');
});

// ---- 길잡이 ----
test('첫 낚시 안내: 하는 대로 다음 단계로 가고, 놓치면 던지기로 돌아가고, 팔면 끝난다', () => {
  const base = { looked: 0, near: false, phase: 'idle', caught: 0, sold: 0, tab: null };
  let at = 'look';
  const next = (want, change) => { at = Guide.step(at, Object.assign(base, change)); assert.strictEqual(at, want, JSON.stringify(change)); };
  next('look', { looked: .5 });
  next('walk', { looked: 1 });
  next('cast', { near: true });
  next('cast', { near: false }); // 한 번 닿았으면 다시 걸으라고 하지 않는다
  next('cast', { phase: 'charge' });
  next('wait', { phase: 'waiting' });
  next('hook', { phase: 'bite' });
  next('cast', { phase: 'lost' });
  next('reel', { phase: 'reeling' });
  next('bag', { phase: 'caught', caught: 1 });
  next('sell', { tab: 'bag' });
  next('bag', { tab: null });
  next('sell', { tab: 'bag' });
  next('end', { tab: null, caught: 0, sold: 1 });
  assert.strictEqual(Guide.step('look', { ...base, sold: 0, looked: 0, phase: 'charge' }), 'cast', '둘러보지 않고 바로 던져도 된다');
});

test('첫 낚시 안내 중에는 톡톡 두 번 뒤에 물고, 늦게 채도 되고, 버틸 때까지 달아나고, 줄이 안 끊긴다', () => {
  const rand = seeded(12), c = { ...ctx(), lesson: true, want: '붕어', rod: { ...ctx().rod, tough: true } }, f = Fishing.create();
  Fishing.press(f, c, rand);
  Fishing.release(f, c);
  const seen = [];
  const until = (phase, input = {}) => { for (let i = 0; i < 6000 && f.phase !== phase; i++) { const e = Fishing.step(f, 1 / 60, input, c, rand); if (e) seen.push(e); } assert.strictEqual(f.phase, phase); };
  until('bite');
  assert.deepStrictEqual(seen, ['land', 'nibble', 'nibble', 'bite']);
  assert.strictEqual(f.fish.name, '붕어');
  for (let i = 0; i < 60 * 6; i++) Fishing.step(f, 1 / 60, {}, c, rand);
  assert.strictEqual(f.phase, 'bite', '6초 동안 못 채도 안 달아난다');
  Fishing.press(f, c, rand);
  for (let i = 0; i < 60 * 12; i++) Fishing.step(f, 1 / 60, { holding: i % 90 < 45 }, c, rand);
  assert.deepStrictEqual([f.phase, f.mood], ['reeling', 'run'], '버티지 않으면 계속 달아난다');
  for (let i = 0; i < 60; i++) Fishing.step(f, 1 / 60, { side: -f.dir }, c, rand);
  assert.ok(f.braced >= .7);
  for (let i = 0; i < 60 * 90 && f.phase === 'reeling'; i++) Fishing.step(f, 1 / 60, { holding: Guide.tell(f, true).act === 'hold', side: f.mood === 'run' ? -f.dir : 0 }, c, rand);
  assert.strictEqual(f.phase, 'caught');
});

test('할 일: 이룰 때마다 보상을 주고 다음으로 넘어간다. 한 번만', () => {
  const s = Save.blank();
  assert.deepStrictEqual([Guide.goal(s), Guide.settle(s)], [null, []], '안내를 마치기 전에는 없다');
  Guide.begin(s);
  assert.strictEqual(Guide.goal(s).id, 'paste');
  s.coins = 120;
  assert.deepStrictEqual([Guide.goal(s).have, Guide.goal(s).need, Guide.goal(s).ready], [120, 300, false]);
  s.coins = 350;
  assert.ok(Guide.goal(s).ready);
  Progress.buy(s, 'bait', 'paste');
  assert.deepStrictEqual(Guide.settle(s).map(g => g.id), ['paste']);
  assert.strictEqual(s.coins, 50 + Guide.GOALS[0].coin);
  assert.deepStrictEqual(Guide.settle(s), []);
  s.stats.total = 5; s.plus['rod:bamboo'] = 1; // 앞당겨 해 둔 것도 차례가 오면 바로 쳐 준다
  assert.deepStrictEqual(Guide.settle(s).map(g => g.id), ['five', 'forge']);
  assert.strictEqual(Guide.goal(s).id, 'perfect');
  const box = mem();
  Save.write(box, s);
  assert.deepStrictEqual(Save.load(box).guide, s.guide);
});

test('할 일: 전부터 하던 사람은 이미 한 것을 보상 없이 건너뛰고, 다 하면 끝이다', () => {
  const s = Save.load(mem(JSON.stringify({ v: 3, coins: 10, xp: 200, own: { bait: ['worm', 'lure'], rod: ['bamboo', 'carbon'] }, plus: { 'rod:carbon': 2 }, stats: { total: 40, perfect: 9 } })));
  assert.strictEqual(s.guide.learned, true, '안내는 다시 안 한다');
  Guide.begin(s);
  assert.deepStrictEqual([Guide.goal(s).id, s.coins], ['quest', 10]);
  assert.strictEqual(new Set(Guide.GOALS.map(g => g.id)).size, Guide.GOALS.length);
  for (const g of Guide.GOALS) {
    assert.ok(g.text && g.why && g.coin > 0 && g.need > 0 && g.have(s) >= 0, g.id);
    const [kind, id] = (g.at || '').split(':');
    if (g.buy) assert.ok(DATA[kind + 's'].some(x => x.id === id));
  }
  const rich = Save.blank();
  for (const k of DATA.all) rich.dex[k.name] = { count: 1, maxCm: k.maxCm };
  for (const kind of ['rod', 'reel', 'bait']) rich.own[kind] = DATA[kind + 's'].map(x => x.id);
  Object.assign(rich, { xp: 1e6, plus: { 'rod:bamboo': 10 } });
  Object.assign(rich.stats, { total: 999, perfect: 99, quests: 9, big: 9, shiny: 9, mutant: 9, trait: 99, boat: 9 });
  Guide.begin(rich);
  assert.deepStrictEqual([rich.guide.goal, Guide.goal(rich), Guide.settle(rich)], ['end', null, []]);
});

test('할 일: 살 레벨이 아직이면 레벨을 먼저 보여 준다', () => {
  const s = Save.blank();
  s.guide = { learned: true, goal: 'carbon' };
  const g = Guide.goal(s);
  assert.deepStrictEqual([g.have, g.need, g.unit, g.open], [1, 3, '레벨', '']);
  s.xp = 200;
  assert.deepStrictEqual([Guide.goal(s).unit, Guide.goal(s).at], ['코인', 'rod:carbon']);
});

test('싸울 때 말: 급한 것이 먼저이고, 말대로 하면 시작 장비로도 거의 다 잡는다', () => {
  const f = Object.assign(Fishing.create(), { phase: 'reeling', t: 3, tension: .6 });
  const say = (change, coach) => Guide.tell(Object.assign(f, { mood: 'calm', dir: 0, strain: 0, tension: .6, jumpT: 0 }, change), coach);
  assert.deepStrictEqual([say({ mood: 'run', dir: 1 }).side, say({ mood: 'run', dir: -1 }).side], ['left', 'right']);
  assert.deepStrictEqual([say({ mood: 'jump', jumpT: -.2 }).act, say({ tension: 1, strain: .3 }).act, say({ tension: .05 }).act, say({ mood: 'tired' }).act], ['let', 'let', 'hold', 'hold']);
  assert.strictEqual(say({}, false).word, '', '많이 해 본 사람에게는 급한 것만');
  assert.ok(say({}, true).word);
  const rand = seeded(3);
  let won = 0;
  for (let i = 0; i < 60; i++) {
    const c = ctx(), fight = Fishing.create();
    Fishing.press(fight, c, rand); Fishing.step(fight, .55, {}, c, rand); Fishing.release(fight, c);
    while (fight.phase !== 'bite') Fishing.step(fight, 1 / 60, {}, c, rand);
    fight.fish = Fishing.make(DATA.kindOf(['붕어', '블루길', '향어'][i % 3]), DATA.kindOf(['붕어', '블루길', '향어'][i % 3]).minCm + 8, 'lake');
    Fishing.press(fight, c, rand);
    for (let n = 0; n < 60 * 120 && fight.phase === 'reeling'; n++) { const t = Guide.tell(fight, true); Fishing.step(fight, 1 / 60, { holding: t.act === 'hold', side: t.side === 'left' ? -1 : t.side === 'right' ? 1 : 0 }, c, rand); }
    if (fight.phase === 'caught') won++;
  }
  assert.ok(won >= 57, `${won}/60`);
});

test('놓친 까닭: 저마다 까닭과 고치는 법이 있고, 휴대폰에는 키보드 말을 안 쓴다', () => {
  for (const kind of ['snap', 'slip', 'missed', 'early', 'spook']) for (const mood of ['calm', 'run', 'jump']) for (const touch of [true, false]) {
    const [what, how] = Guide.why(kind, { mood }, touch);
    assert.ok(what && how);
    if (touch) assert.ok(!/[A-Z] /.test(how), how);
  }
});

test('물고기 떼: 낚시터마다 시계로 정해지고, 던져서 닿고, 발판과 안 겹치고, 쉬는 때가 있다', () => {
  for (const { id } of DATA.places) {
    Controls.use(id);
    let on = 0, spots = new Set();
    for (let m = 0; m < 600; m++) {
      const s = Env.school(m * 20000, id);
      if (!s) continue;
      on++;
      spots.add(s.x + ',' + s.z);
      assert.ok(Math.abs(s.x) <= 13 && s.z <= -9 && s.z >= -13.5 && s.left > 0 && s.left <= 210 && Controls.gap(s) >= 1.9, `${id} ${JSON.stringify(s)}`);
    }
    assert.ok(on / 600 > .65 && on / 600 < .75 && spots.size > 30, `${id} ${on} ${spots.size}`);
  }
  Controls.use('lake');
  assert.ok(Env.inSchool({ x: 0, z: -10 }, { x: 2, z: -11 }) && !Env.inSchool({ x: 0, z: -10 }, { x: 5, z: -10 }) && !Env.inSchool(null, { x: 0, z: 0 }));
});

test('레벨에 필요한 경험치를 거꾸로 셈한다', () => {
  for (const lv of [1, 2, 7, 50, 200]) assert.strictEqual(Progress.level(Progress.xpFor(lv)).level, lv);
  assert.strictEqual(Progress.level(Progress.xpFor(7) - 1).level, 6);
});

test('모든 낚시터에 가는 것은 따로 오가고, 채팅·위치는 그 길로 못 들어온다', () => {
  const f = fakeMqtt(), got = [];
  const link = Net.link({ mqtt: f.mqtt, url: 'x', root: 'r', id: B, gap: 0, later: () => {}, onMessage: m => got.push(m), onStatus() {} });
  f.client.connected = true;
  f.handlers.connect();
  assert.deepStrictEqual(f.subs, [['sub', 'r/all']], '메뉴에서도 이벤트는 듣는다');
  assert.ok(link.ask('나'));
  assert.deepStrictEqual(f.sent.pop(), ['r/all', { id: B, n: '나', k: 1, q: 1 }]);
  const c = Object.assign(command('event', { m: 10, luck: 5 }), { sig: 's' });
  link.admin('나', c, true);
  const [topic, sent] = f.sent.pop();
  assert.strictEqual(topic, 'r/all');
  assert.strictEqual(sent.by, A, '남이 켠 이벤트를 전할 때는 원래 사람을 적는다');
  const C = 'c'.repeat(10);
  f.handlers.message('r/all', JSON.stringify(Object.assign(sent, { id: C })), {});
  assert.strictEqual(got.length, 1);
  assert.deepStrictEqual([got[0].kind, got[0].id, got[0].from, got[0].everywhere, got[0].text], ['admin', C, A, true, c.text]);
  f.handlers.message('r/all', JSON.stringify({ id: C, n: '도배꾼', t: '모두에게 광고' }), {});
  f.handlers.message('r/all', pose(C), {});
  assert.strictEqual(got.length, 1);
  assert.strictEqual(link.chat('나', '메뉴에서 말하기'), null);
});

test('관리자 명령: 서명한 그대로일 때만, 이벤트는 켜져 있는 동안만 통한다', async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const url = b => Buffer.from(b).toString('base64url'), pub = url(await crypto.subtle.exportKey('raw', pair.publicKey));
  const sign = async (c, where) => Object.assign(c, { sig: url(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(JSON.stringify([where, c.from, c.act, c.to, c.text, c.at])))) });
  const c = await sign(command('event', { m: 30, luck: 5 }), '/*'), t = c.at, min = 60000;
  const ok = (cmd, where, now) => Admin.verify(cmd, where, now, pub, Boost.life(cmd));
  assert.ok(await ok(c, '/*', t));
  assert.ok(await ok(c, '/*', t + 29 * min), '켜져 있는 동안은 나중에 전해 받아도');
  assert.ok(!(await ok(c, '/*', t + 31 * min)));
  assert.ok(!(await ok(c, '/*', t - 6 * min)), '미래에서 온 것');
  assert.ok(!(await ok(c, '/lake', t)), '다른 곳으로 옮겨 붙이기');
  assert.ok(!(await ok({ ...c, text: c.text.replace('5', '9') }, '/*', t)), '배수 고치기');
  assert.ok(!(await ok({ ...c, text: '{"m":120,"luck":5}' }, '/*', t + 40 * min)), '시간 늘리기');
  assert.ok(!(await ok({ ...c, from: B }, '/*', t)));
  const gift = await sign({ from: A, act: 'gift', to: B, text: '{"coin":500,"m":120}', at: t }, '/lake');
  assert.ok(await ok(gift, '/lake', t + 4 * min));
  assert.ok(!(await ok(gift, '/lake', t + 6 * min)), '선물은 오래된 것을 다시 보내도 안 통한다');
  assert.ok(!(await Admin.verify(c, '/*', t)), '진짜 열쇠로 서명한 것이 아니면');
});

test('몸 크기·연출·반짝이: 정한 것만 받고, 크기는 0.1~30 배를 안 벗어난다', () => {
  assert.deepStrictEqual(Boost.parse('size', '{"n":6,"m":10}'), { n: 6, m: 10 });
  for (const x of ['{"n":100,"m":10}', '{"n":6}', '{"n":"6","m":10}', '{"m":10}']) assert.strictEqual(Boost.parse('size', x), null, x);
  for (const kind of ['meteor', 'lightning', 'petals']) assert.deepStrictEqual(Boost.parse('show', JSON.stringify({ kind })), { kind });
  assert.strictEqual(Net.decode(pose(A, { g: 2.5 })).size, 2.5);
  assert.strictEqual(Net.decode(pose(A, { g: 9999 })).size, 30);
  assert.strictEqual(Net.decode(pose(A, { g: -3 })).size, .1);
  assert.strictEqual('size' in Net.decode(pose(A, { g: 'x' })), false);
});

test('반짝이 배수와 관리자가 정한 크기·반짝이가 실제로 먹힌다', () => {
  const run = extra => { const rand = seeded(11), c = ctx(extra); let shiny = 0, giant = 0, n = 0; for (let i = 0; i < 12000; i++) { const f = Fishing.pick(c, .5, false, rand); if (!f.rarity) continue; n++; shiny += f.shiny ? 1 : 0; giant += f.grade === 4 ? 1 : 0; } return { shiny: shiny / n, giant: giant / n }; };
  const plain = run({}), many = run({ boost: { luck: 1, bite: 1, big: 1, shiny: 10 } }), dust = run({ bait: bait('fairy') }), fate = run({ fate: { giant: true, shiny: true } });
  assert.ok(plain.shiny > .01 && plain.shiny < .025, String(plain.shiny));
  assert.ok(many.shiny > .13 && many.shiny < .21, String(many.shiny));
  assert.ok(dust.shiny > plain.shiny * 2, String(dust.shiny));
  assert.deepStrictEqual(fate, { shiny: 1, giant: 1 });
});

test('빛나는 낚싯대는 온라인에서도 알 수 있고, 새 장비 능력이 장비에 실린다', () => {
  const s = Save.blank();
  s.own.rod.push('phoenix');
  s.use.rod = 'phoenix';
  const g = Progress.gear(s);
  assert.ok(g.rod.glow);
  assert.deepStrictEqual(g.rod.boost, DATA.rods.find(r => r.id === 'phoenix').boost);
});

// ---- 조작 ----
test('조작법: 고른 값이 우선이고, 자동이면 터치 기기는 모바일', () => {
  assert.strictEqual(Controls.resolve('auto', true), 'touch');
  assert.strictEqual(Controls.resolve('auto', false), 'pc');
  assert.strictEqual(Controls.resolve('pc', true), 'pc');
  assert.strictEqual(Controls.resolve('touch', false), 'touch');
  assert.strictEqual(Controls.resolve('이상한값', true), 'touch');
});

test('조이스틱: 가운데 근처는 정지, 위는 앞으로, 끝을 넘어도 1', () => {
  assert.deepStrictEqual(Controls.stick(3, -3, 60), { fwd: 0, side: 0 });
  assert.deepStrictEqual(Controls.stick(0, -60, 60), { fwd: 1, side: 0 });
  assert.deepStrictEqual(Controls.stick(30, 0, 60), { fwd: 0, side: 0.5 });
  const far = Controls.stick(300, 300, 60);
  assert.ok(Math.abs(Math.hypot(far.fwd, far.side) - 1) < 1e-9 && far.fwd < 0 && far.side > 0);
});

test('키보드: 대각선도 속도는 1, 반대 키는 상쇄', () => {
  assert.deepStrictEqual(Controls.keys({}), { fwd: 0, side: 0 });
  assert.deepStrictEqual(Controls.keys({ KeyW: true, KeyS: true }), { fwd: 0, side: 0 });
  const d = Controls.keys({ KeyW: true, KeyD: true });
  assert.ok(Math.abs(Math.hypot(d.fwd, d.side) - 1) < 1e-9);
});

test('걷기: 물에는 못 들어가고, 발판 위로만 나갈 수 있다', () => {
  Controls.use('lake');
  assert.deepStrictEqual(Controls.walk({ x: 0, z: 6 }, 0, -1), { x: 0, z: 5 });
  assert.deepStrictEqual(Controls.walk({ x: 0, z: -3 }, 0, -2), { x: 0, z: -3 }, '물가에서 멈춘다');
  assert.deepStrictEqual(Controls.walk({ x: 0, z: -3 }, 1, -2), { x: 1, z: -3 }, '물가를 따라 미끄러진다');
  const x = Controls.SPOTS.lake.ways[0][0];
  assert.deepStrictEqual(Controls.walk({ x, z: -3 }, 0, -2), { x, z: -5 }, '발판');
  assert.deepStrictEqual(Controls.walk({ x, z: -8 }, 3, 0), { x, z: -8 }, '발판에서 안 빠진다');
  assert.strictEqual(Controls.onDock({ x, z: -5 }), true);
  assert.strictEqual(Controls.onDock({ x: 0, z: 5 }), false);
  assert.deepStrictEqual(Controls.walk({ x: 17.5, z: 6 }, 3, 0), { x: 17.5, z: 6 });
});

test('발판: 장소마다 모양이 다르고, 뭍에서 물 쪽 끝까지 끊기지 않으며, 배는 끝에서 닿는 곳에 있다', () => {
  const ids = DATA.places.map(p => p.id), shapes = new Set();
  assert.deepStrictEqual(Object.keys(Controls.SPOTS).sort(), ids.slice().sort());
  for (const id of ids) {
    Controls.use(id);
    const spot = Controls.SPOTS[id], S = .1, key = p => `${Math.round(p.x / S)},${Math.round(p.z / S)}`, seen = new Set(), tip = Controls.tip();
    shapes.add(JSON.stringify(spot.ways));
    let q = [{ x: 0, z: 0 }]; seen.add(key(q[0]));
    let near = 9, boat = 9;
    while (q.length) {
      const next = [];
      for (const p of q) for (const [a, b] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
        const n = { x: p.x + a, z: p.z + b };
        if (n.z > 1 || seen.has(key(n)) || !(Controls.onDock(n) || n.z >= Controls.SHORE) || Math.abs(n.x) > 18) continue;
        const got = Controls.walk(p, a, b);
        assert.ok(Math.hypot(got.x - n.x, got.z - n.z) < 1e-6, id);
        seen.add(key(n)); next.push(n);
        near = Math.min(near, Math.hypot(n.x - tip.x, n.z - tip.z)); boat = Math.min(boat, Math.hypot(n.x - spot.boat[0], n.z - spot.boat[1]));
      }
      q = next;
    }
    assert.ok(near < .3, `${id}: 끝까지 간다 (${near.toFixed(2)})`);
    assert.ok(boat < Controls.BOAT.reach, `${id}: 배에 닿는다 (${boat.toFixed(2)})`);
    assert.ok(Controls.afloat({ x: spot.boat[0], z: spot.boat[1] }), `${id}: 배가 발판에 안 걸린다`);
    const down = Controls.landing({ x: spot.boat[0], z: spot.boat[1] });
    assert.ok(down && (Controls.onDock(down) || down.z >= Controls.SHORE), `${id}: 배에서 내린다`);
    // 감아 올리는 고기와 물고기 떼는 발판 밑으로 안 들어간다
    const out = Controls.shove({ x: tip.x, z: tip.z }, .4);
    assert.ok(Controls.gap(out) >= .4 - 1e-6, `${id}: 고기를 옆으로 민다`);
    for (let x = -12; x <= 12; x += .5) assert.ok(Controls.gap({ x: Controls.dodge(id, x), z: tip.z }) > 1.5, `${id}: 떼가 비켜 간다`);
  }
  assert.strictEqual(shapes.size, ids.length, '똑같은 발판은 없다');
  Controls.use('lake');
});

test('부딪히기: 기둥 앞에서 옆으로 비켜 가고, 안에 놓였어도 빠져나온다', () => {
  Controls.use('lake');
  Controls.block([[0, 3, .5]]);
  let p = { x: .1, z: 6 };
  for (let i = 0; i < 200; i++) { p = Controls.walk(p, 0, -.05); assert.ok(Math.hypot(p.x, p.z - 3) >= .7 - 1e-6, '안 파고든다'); }
  assert.ok(p.z < 2, '돌아서 지나간다');
  assert.strictEqual(Controls.open({ x: 0, z: 3.4 }), false);
  assert.strictEqual(Controls.open({ x: 0, z: 4 }, .1), true);
  assert.strictEqual(Controls.open({ x: 0, z: 4 }, .4), false, '여유를 두고 고른다');
  let q = { x: 0, z: 3.1 };
  for (let i = 0; i < 40; i++) q = Controls.walk(q, 0, .05);
  assert.ok(q.z > 4, '안에서 나온다');
  Controls.use('lake');
  assert.strictEqual(Controls.open({ x: 0, z: 3 }), true, '장소가 바뀌면 지운다');
});

// ---- 그래픽 속도 ----
test('화질 고르기: 빠른 컴퓨터는 높음, 느릴수록 낮은 화질, 못 쟀으면 높음부터', () => {
  const full = 1920 * 1080;
  assert.strictEqual(Pace.guess(0, full), 'high');
  assert.strictEqual(Pace.guess(.6, full * 2.25), 'high');
  assert.strictEqual(Pace.guess(Pace.REF, 1.44e6), 'high');
  assert.strictEqual(Pace.guess(Pace.REF * 2, full), 'low');
  assert.strictEqual(Pace.guess(Pace.REF * 1.3, full), 'mid');
  assert.strictEqual(Pace.guess(99, full), 'low');
});
test('처음 해상도: 빠르면 그대로, 빠듯하면 여유를 두고 조금 낮게, 못 쟀으면 그대로', () => {
  assert.strictEqual(Pace.start(0, 1.44e6, 'high'), 1);
  assert.strictEqual(Pace.start(1, 1.44e6, 'high'), 1);
  const tight = Pace.start(Pace.REF, 1.44e6, 'high');
  assert.ok(tight >= .8 && tight < .95, String(tight));
  for (const q of Pace.LADDER) for (const ms of [.5, 3, 6, 99]) { const s = Pace.start(ms, 2e6, q); assert.ok(s >= .5 && s <= 1, `${q} ${ms} ${s}`); }
});
test('해상도 조절: 평균은 괜찮아도 한 장면씩 자꾸 빠지면 내린다', () => {
  const p = Pace.create('high');
  let now = 0, n = 0, told = null;
  while (now < 8000 && !told) { const gap = n++ % 9 === 0 ? 33.3 : 16.67; now += gap; told = p.step(gap, 15.5, now); }
  assert.ok(told && told.scale < 1, JSON.stringify(told));
});
test('등대 발판의 비탈: 뭍에서 발판까지 발밑이 이어서 올라가고, 옆이나 다른 곳은 그대로', () => {
  Controls.use('sea');
  const at = z => Controls.foot({ x: 5.5, z }, .25);
  assert.strictEqual(at(0), .25); assert.ok(at(-2.6) > .3 && at(-2.6) < Controls.deck()); assert.ok(Math.abs(at(Controls.SHORE) - Controls.deck()) < 1e-9);
  assert.strictEqual(Controls.foot({ x: 0, z: -3 }, .25), .25);
  Controls.use('lake'); assert.strictEqual(at(-3), .25);
});

// 장면을 넣어 보며 돌리는 가짜 컴퓨터. cost(해상도 배율) 는 그래픽카드가 쓰는 시간, sync 는 화면이 새로 그려지는 간격
function drive(pace, cost, seconds, { sync = 16.67, seen = true, from = 0 } = {}) {
  let now = from; const said = [];
  while (now < from + seconds * 1000) {
    const g = cost(pace.scale, now), gap = Math.ceil(g / sync - .02) * sync;
    now += gap;
    const tell = pace.step(gap, seen ? g : 0, now);
    if (tell) said.push(Object.assign({ at: Math.round((now - from) / 1000) }, tell));
    if (tell && (tell.worse || tell.better)) break;
  }
  return said;
}
test('해상도 조절: 넉넉하면 그대로, 모자라면 60장면이 나올 때까지만 내리고 오르락내리락하지 않는다', () => {
  assert.deepStrictEqual(drive(Pace.create('high'), () => 9, 60), [], '넉넉하면 안 건드린다');
  for (const seen of [true, false]) {
    const p = Pace.create('high'), said = drive(p, s => 21 * s * s, 90, { seen });
    assert.ok(p.scale < .92 && p.scale >= .7 && 21 * p.scale * p.scale < 16.67, `60장면 (${p.scale})`);
    assert.ok(!said.some(t => t.worse), '화질은 그대로');
    assert.ok(said.length < 12, `자꾸 바뀌지 않는다 (${said.length})`);
  }
});
test('해상도 조절: 한가한 그래픽카드가 느긋하게 그리는 것은 느린 것이 아니다', () => {
  const p = Pace.create('low');
  for (let now = 0; now < 90000; now += 16.67) { const tell = p.step(16.67, 16.2, now); assert.ok(!tell || tell.better, JSON.stringify(tell)); }
  assert.strictEqual(p.scale, 1);
});
test('해상도 조절: 어쩌다 멈칫하는 것과 막 들어왔을 때 버벅이는 것에는 안 흔들린다', () => {
  const p = Pace.create('high');
  let now = 0, n = 0;
  while (now < 60000) { const gap = n++ % 240 === 100 ? 120 : n % 240 === 102 ? 90 : 16.67; now += gap; assert.strictEqual(p.step(gap, 0, now), null, `${now}`); }
  const q = Pace.create('high'); now = 0; q.step(16, 0, now); q.rest(now, 3000);
  while (now < 2900) { now += 45; assert.strictEqual(q.step(45, 0, now), null); }
  assert.strictEqual(q.scale, 1);
  assert.ok(drive(q, s => 30 * s * s, 6, { from: now, seen: false }).length, '그 뒤에도 느리면 내린다');
});
test('화질 내리기: 해상도를 다 내려도 느리면 한 단계 내리고, 낮음 아래로는 안 간다', () => {
  for (const seen of [true, false]) {
    const said = drive(Pace.create('high'), s => 60 * s * s, 40, { seen });
    assert.ok(said.length && said[said.length - 1].worse && said[said.length - 1].at <= 15, JSON.stringify(said));
  }
  assert.ok(!drive(Pace.create('low'), s => 80 * s * s, 60).some(t => t.worse));
});
test('절전으로 30장면에 묶이면 흐리게 두지 않고, 잠깐 느렸다 돌아오면 해상도도 돌아온다', () => {
  const p = Pace.create('high'), said = drive(p, () => 6, 60, { sync: 33.33, seen: false });
  assert.strictEqual(p.scale, 1);
  assert.ok(!said.some(t => t.worse), JSON.stringify(said));
  const q = Pace.create('high');
  drive(q, s => 26 * s * s, 10); assert.ok(q.scale < .9);
  drive(q, s => 10 * s * s, 120, { from: 10000 }); assert.strictEqual(q.scale, 1);
});
test('아주 넉넉한 컴퓨터가 낮은 화질이면 올려도 된다고 알려 준다', () => {
  assert.ok(drive(Pace.create('mid'), () => 3, 60).some(t => t.better));
  assert.ok(!drive(Pace.create('high'), () => 3, 60).some(t => t.better), '높음 위로는 사람이 고른다');
});

// ---- 계정 ----
const memory = (seed = {}) => {
  const m = new Map(Object.entries(seed));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, all: () => JSON.stringify([...m]) };
};
// 글을 보관해 주는 중계 서버 흉내. down 이면 연결이 안 된다
function desks(...down) {
  const kept = {}, live = [];
  return {
    kept,
    connect(url) {
      const on = {}, subs = new Set(), client = {
        url, subs, on: (name, f) => { on[name] = f; }, emit: (...a) => on[a[0]] && on[a[0]](...a.slice(1)), end() { live.splice(live.indexOf(client), 1); },
        subscribe(t, o, done) { subs.add(t); setTimeout(() => { done(null); if (kept[url + t]) client.emit('message', t, kept[url + t]); }, 1); },
        publish(t, raw, o, done) { if (o.retain) kept[url + t] = raw; for (const c of live) if (c.url === url && c.subs.has(t)) setTimeout(() => c.emit('message', t, raw), 1); done(null); }
      };
      live.push(client);
      setTimeout(() => client.emit(down.includes(url) ? 'close' : 'connect'), 1);
      return client;
    }
  };
}
const quick = { urls: ['a', 'b'], base: 'names', listen: 80, settle: 160, patience: 900, extra: 160 };
const accounts = (storage, mqtt = desks()) => Account.open(storage, { clean: Net.cleanNick, rounds: 1000, ask: (nick, own) => Account.claim({ ...quick, mqtt, nick, own }), drop: (nick, pub) => Account.release({ ...quick, mqtt, nick, pub }) });

test('계정: 가입하고, 로그아웃하고, 맞는 비밀번호로만 다시 들어온다', async () => {
  const s = memory(), mqtt = desks();
  assert.strictEqual(accounts(s, mqtt).me, null);
  assert.deepStrictEqual(await accounts(s, mqtt).signup(' 갑돌이 ', 'abcd12', 'abcd12'), { ok: true });
  const a = accounts(s, mqtt);
  assert.strictEqual(a.me, '갑돌이');
  a.logout();
  assert.strictEqual(accounts(s, mqtt).me, null);
  assert.strictEqual((await accounts(s, mqtt).login('갑돌이', 'abcd13')).at, 'pass');
  assert.strictEqual((await accounts(s, mqtt).login('없는이', 'abcd12')).at, 'nick');
  assert.strictEqual(accounts(s, mqtt).me, null);
  assert.deepStrictEqual(await accounts(s, mqtt).login('갑돌이', 'abcd12'), { ok: true });
  assert.strictEqual(accounts(s, mqtt).me, '갑돌이');
  assert.ok(!s.all().includes('abcd12') && !JSON.stringify(mqtt.kept).includes('abcd12'), '비밀번호 원문은 어디에도 없다');
  assert.ok(!JSON.stringify(mqtt.kept).includes(JSON.parse(s.getItem('week03.accounts'))[0].hash), '서버에는 비밀번호와 관련된 것이 안 간다');
});

test('계정: 빈 닉네임, 짧은 비밀번호, 서로 다른 비밀번호는 안 된다', async () => {
  const a = accounts(memory());
  assert.strictEqual((await a.signup('  ', 'abcd', 'abcd')).at, 'nick');
  assert.strictEqual((await a.signup('갑', 'abc', 'abc')).at, 'pass');
  assert.strictEqual((await a.signup('갑', 'abcd', 'abce')).at, 'again');
});

test('계정: 전부터 하던 사람은 저장이 이어지고, 다음 계정에는 안 섞인다', async () => {
  const s = memory({ 'week03.nick': '병식이', 'week03.save': '{"coins":777}', 'week03.settings': '{"volume":0.2}' }), mqtt = desks();
  assert.strictEqual(accounts(s, mqtt).old, '병식이');
  assert.strictEqual((await accounts(s, mqtt).signup('병식이', 'pass1', 'pass1')).ok, true);
  let a = accounts(s, mqtt);
  assert.strictEqual(a.storage.getItem('week03.save'), '{"coins":777}');
  a.storage.setItem('week03.save', '{"coins":900}');
  a.logout();
  a = accounts(s, mqtt);
  assert.strictEqual(a.old, '');
  assert.strictEqual(a.storage.getItem('week03.save'), null, '로그아웃하면 남의 저장이 안 보인다');
  a.storage.setItem('week03.save', '{"coins":1}');
  assert.strictEqual((await a.signup('새사람', 'pass2', 'pass2')).ok, true);
  a = accounts(s, mqtt);
  assert.strictEqual(a.storage.getItem('week03.save'), null);
  assert.strictEqual(a.storage.getItem('week03.settings'), '{"volume":0.2}', '기기 설정은 같이 쓴다');
  await a.login('병식이', 'pass1');
  assert.strictEqual(accounts(s, mqtt).storage.getItem('week03.save'), '{"coins":900}');
});

test('닉네임 변경: 저장이 따라오고, 비밀번호는 그대로고, 쓰던 이름은 남이 쓸 수 있다', async () => {
  const s = memory({ 'week03.nick': '병식이', 'week03.save': '{"coins":777}' }), mqtt = desks();
  await accounts(memory(), mqtt).signup('남의것', 'pass9', 'pass9');
  await accounts(s, mqtt).signup('병식이', 'pass1', 'pass1');
  const a = accounts(s, mqtt);
  assert.strictEqual((await a.rename('남의것')).taken, true);
  assert.strictEqual((await a.rename(' ')).at, 'nick');
  assert.strictEqual(a.me, '병식이');
  assert.deepStrictEqual(await a.rename('새이름'), { ok: true });
  assert.strictEqual(a.me, '새이름');
  assert.strictEqual(a.storage.getItem('week03.save'), '{"coins":777}');
  a.storage.setItem('week03.save', '{"coins":800}');
  await new Promise(r => setTimeout(r, 400));
  assert.strictEqual((await accounts(memory(), mqtt).signup('병식이', 'pass2', 'pass2')).ok, true, '비워 준 이름');
  assert.strictEqual((await accounts(memory(), mqtt).signup('새이름', 'pass2', 'pass2')).taken, true);
  a.logout();
  assert.strictEqual((await accounts(s, mqtt).login('병식이', 'pass1')).at, 'nick');
  assert.strictEqual((await accounts(s, mqtt).login('새이름', 'pass1')).ok, true);
  assert.strictEqual(accounts(s, mqtt).storage.getItem('week03.save'), '{"coins":800}');
});

test('닉네임 변경: 이름을 못 비운 채 창이 닫히면 다음에 비우고, 그 전에는 나만 되찾는다', async () => {
  const s = memory(), mqtt = desks(), ask = (nick, own) => Account.claim({ ...quick, mqtt, nick, own });
  const cut = () => Account.open(s, { clean: Net.cleanNick, rounds: 1000, ask, drop: async () => false }); // 비우는 신호가 못 나간다
  await cut().signup('하나', 'pass1', 'pass1');
  assert.strictEqual((await cut().rename('둘')).ok, true);
  assert.strictEqual((await accounts(memory(), mqtt).signup('하나', 'pass2', 'pass2')).taken, true);
  assert.strictEqual((await cut().rename('하나')).ok, true, '내 예전 이름');
  assert.strictEqual((await cut().rename('셋')).ok, true);
  await accounts(s, mqtt).renew();
  assert.strictEqual((await accounts(memory(), mqtt).signup('하나', 'pass2', 'pass2')).ok, true);
  await Account.release({ ...quick, mqtt, nick: '하나', pub: '남의 열쇠' });
  assert.strictEqual((await accounts(memory(), mqtt).signup('하나', 'pass3', 'pass3')).taken, true, '남의 이름은 못 비운다');
});

test('닉네임: 다른 기기에서 이미 쓰는 이름은 못 쓴다. 한 서버가 꺼져도 막는다', async () => {
  const mqtt = desks();
  assert.strictEqual((await accounts(memory(), mqtt).signup('kim', 'pass1', 'pass1')).ok, true);
  assert.strictEqual((await accounts(memory(), mqtt).signup('kim', 'pass2', 'pass2')).taken, true);
  assert.strictEqual((await accounts(memory(), mqtt).signup('Kim', 'pass2', 'pass2')).ok, true, '글자가 다르면 다른 이름');
  const half = desks('a');
  half.kept['b' + 'names/' + await Account.seat('kim')] = mqtt.kept['b' + 'names/' + await Account.seat('kim')];
  assert.strictEqual((await accounts(memory(), half).signup('kim', 'pass2', 'pass2')).taken, true);
});

test('닉네임: 동시에 만들면 먼저인 쪽 하나만 되고, 명부에도 그쪽이 남는다', async () => {
  const mqtt = desks(), at = Date.now(), one = await Account.newKey(at - 5), two = await Account.newKey(at);
  const said = await Promise.all([one, two].map(own => Account.claim({ ...quick, mqtt, nick: '동시', own })));
  assert.deepStrictEqual(said, ['ok', 'taken']);
  await new Promise(r => setTimeout(r, 120));
  for (const raw of Object.values(mqtt.kept)) assert.strictEqual(JSON.parse(raw).k, one.pub);
});

test('닉네임: 서버에 못 물어보면 가입을 미루고, 가짜 표시에는 안 속는다', async () => {
  const s = memory();
  assert.strictEqual((await accounts(s, desks('a', 'b')).signup('갑', 'pass1', 'pass1')).offline, true);
  assert.strictEqual(accounts(s).me, null);
  const mqtt = desks(), spot = 'names/' + await Account.seat('갑');
  mqtt.kept['a' + spot] = JSON.stringify({ k: 'AAAA', at: Date.now(), s: 'AAAA' });
  mqtt.kept['b' + spot] = 'x';
  assert.strictEqual((await accounts(s, mqtt).signup('갑', 'pass1', 'pass1')).ok, true);
});

test('배: 미는 쪽으로 가고, 부두·뭍·바위에 막히고, 가까이 대야 내린다', () => {
  Controls.use('lake');
  const { BOAT, sail, afloat, landing } = Controls, at = (x, z) => ({ x, z, yaw: 0, vx: 0, vz: 0 }), run = (b, px, pz, time, solid) => { let hit = 0; for (let t = 0; t < time; t += 1 / 60) hit = Math.max(hit, sail(b, px, pz, 1 / 60, solid)); return hit; };
  const b = at(BOAT.x, BOAT.z);
  assert.ok(afloat(b), '매어 둔 자리는 물 위');
  run(b, 0, -1, 3);
  assert.ok(b.z < -15 && Math.abs(b.x - BOAT.x) < .01 && Math.abs(b.yaw) < .01, '앞으로');
  const far = b.z;
  run(b, 0, 0, 5);
  assert.ok(b.z < far - 1 && Math.hypot(b.vx, b.vz) < .2, '놓으면 미끄러지다 선다');
  run(b, 1, 0, 2);
  assert.ok(b.yaw < -1.2, '가는 쪽으로 뱃머리를 돌린다');
  assert.strictEqual(landing(b), null, '먼 물에서는 못 내린다');
  run(b, 1, 0, 30); run(b, 0, -1, 30);
  assert.ok(b.x <= 26 && b.z >= -29);
  const c = at(BOAT.x, BOAT.z);
  assert.ok(run(c, -1, 0, 4) > 0 && c.x > Controls.SPOTS.lake.ways[0][0] + Controls.SPOTS.lake.ways[0][4], '부두에 부딪힌다');
  assert.ok(landing(c) && Controls.onDock(landing(c)), '부두로 내린다');
  const d = at(-8, -8);
  run(d, 0, 1, 5);
  assert.ok(d.z <= -5 && landing(d).z > -3.4, '물가로 내린다');
  const e = at(0, -20);
  assert.ok(run(e, 0, -1, 6, (x, z) => Math.hypot(x, z + 26) < 3) > 0 && e.z > -23.1, '바위에 막힌다');
  const f = at(0, -26);
  run(f, 0, 1, 3, (x, z) => Math.hypot(x, z + 26) < 3);
  assert.ok(f.z > -20, '갇혀도 빠져나온다');
});

test('배에서 낚은 것을 세고, 위치에 배가 실려 남에게도 보인다', () => {
  const s = Save.blank(), fish = Fishing.craft({ name: '붕어' }, Math.random);
  Progress.record(s, fish, { place: 'lake', band: 'day', weather: 'clear', boat: true });
  Progress.record(s, fish, { place: 'lake', band: 'day', weather: 'clear' });
  assert.strictEqual(s.stats.boat, 1);
  const seen = extra => Net.decode(JSON.stringify({ id: 'abcdefgh1234', n: '뱃사공', x: 1, z: -12, y: 0, ...extra }));
  assert.strictEqual(seen({ o: 1.2 }).boat, 1.2);
  assert.ok(!('boat' in seen({})) && !('boat' in seen({ o: 'x' })));
});

test('관리자가 고른 그대로 물고기를 만든다', () => {
  const f = Fishing.craft({ name: '청새치', mut: 'gold', trait: 'twin', shiny: true, giant: true }, Math.random);
  assert.deepStrictEqual([f.name, f.mut, f.trait, f.shiny, f.grade], ['청새치', 'gold', 'twin', true, 4]);
  assert.strictEqual(Fishing.craft({ name: '없는고기' }, Math.random), null);
  const g = Fishing.craft({ name: '붕어', mut: 'x', trait: 'y' }, Math.random);
  assert.deepStrictEqual([g.mut, g.trait, g.shiny], ['', '', false]);
});

test('관리자가 할 수 있는 새 명령: 정한 모양만 받는다', () => {
  const ok = [['gift', { level: 999 }], ['gift', { all: 1 }], ['gift', { power: 'ghost', m: 10 }], ['gift', { fish: '크라켄', m: 10, cm: 5000 }], ['sky', { m: 60, weather: 'auto', time: 'h0' }], ['sky', { m: 60, weather: 'rain', time: 'h23' }],
    ...Boost.MONSTERS.map(kind => ['show', { kind }]), ['size', { n: .1, m: 10 }], ['size', { n: 30, m: 10 }]];
  for (const [act, d] of ok) assert.deepStrictEqual(Boost.parse(act, JSON.stringify(d)), d);
  assert.strictEqual(String(Boost.parse('gift', '{"money":"123456789012345678901234567890"}').money), '123456789012345678901234567890');
  for (const [act, bad] of [['gift', '{"level":0}'], ['gift', '{"level":1.5}'], ['gift', '{"all":2}'], ['gift', '{"power":"admin","m":10}'], ['gift', '{"power":"fly"}'], ['gift', '{"money":"무한"}'], ['sky', '{"m":60,"weather":"auto","time":"h24"}'], ['sky', '{"m":60,"weather":"auto","time":"h1x"}'], ['size', '{"n":31,"m":1}']]) assert.strictEqual(Boost.parse(act, bad), null, bad);
  for (const cm of [0, -5, 1.5, 1e9, '"50"']) assert.strictEqual('cm' in Boost.parse('gift', `{"make":"붕어","cm":${cm}}`), false, String(cm));
  assert.strictEqual(Boost.hourOf('h21'), 21);
  assert.ok(Boost.hourOf('h0') > 0 && Boost.hourOf('h0') < .1, '0시도 정한 시각이다');
  assert.strictEqual(Boost.hourOf('auto'), null);
  assert.strictEqual(Boost.words(Boost.parse('event', '{"m":10,"luck":5,"fish":"크라켄"}')), '행운 ×5, 크라켄만 물어');
  assert.strictEqual(Boost.words(Boost.parse('event', '{"m":10}')), '', '아무것도 안 고르면 이벤트가 아니다');
});

test('물고기 크기: 쓴 글을 읽고, 정한 크기 그대로 물고, 아무리 커도 값과 싸움이 멀쩡하다', () => {
  for (const [t, cm] of [['45', 45], ['45cm', 45], ['12m', 1200], ['1.5m', 150], ['3.5km', 350000], ['1000km', 1e8]]) assert.strictEqual(DATA.readCm(t), cm, t);
  for (const t of ['', '0', '-3', '크게', '1001km', 'm']) assert.ok(!DATA.readCm(t), t);
  assert.deepStrictEqual([45, 1500, 350000].map(DATA.long), ['45cm', '15m', '3.5km']);
  const rand = seeded(5);
  for (const cm of [1, 777, 1e8]) {
    const f = Fishing.pick(ctx({ fate: { cm } }), .5, false, rand);
    assert.strictEqual(f.cm, cm);
    const v = Progress.value(f);
    assert.ok(Number.isSafeInteger(v.worth) && v.worth > 0 && Number.isSafeInteger(v.xp), JSON.stringify(v));
    assert.ok(f.str > 0 && f.str < 4, String(f.str));
    assert.strictEqual(msg({ f: f.name, s: cm, r: f.rarity }).cm, cm);
  }
  assert.strictEqual(Fishing.craft({ name: '크라켄', cm: 12345 }, rand).cm, 12345);
  for (let i = 0; i < 50; i++) assert.strictEqual(Fishing.pick(ctx({ place: 'wreck', level: 60, fate: { tier: 6 } }), .1, false, rand).rarity, 6);
});

test('신화 등급은 천 번에 한두 번 문다', () => {
  const rand = seeded(3), c = ctx({ place: 'sea', level: 60 });
  let n = 0;
  for (let i = 0; i < 20000; i++) if (Fishing.pick(c, 1, false, rand).rarity === 6) n++;
  assert.ok(n > 5 && n < 60, String(n));
});

test('할 일: 새로 생긴 낚시터와 신화까지 이어지고, 사라진 할 일을 하던 사람도 이어서 한다', () => {
  for (const p of DATA.places) if (!['lake', 'reservoir'].includes(p.id)) assert.ok(Guide.GOALS.some(g => g.id === p.id), p.id);
  assert.ok(Guide.GOALS.some(g => g.id === 'mythic'));
  assert.strictEqual(Guide.GOALS.some(g => g.id === 'dex275'), false);
});

// ---- 옷장 ----
test('옷마다 남녀 모양·그림·사진이 다 있다', () => {
  const fs = require('fs'), dir = require('path').join(__dirname, '../assets/people/'), list = JSON.parse(fs.readFileSync(dir + 'list.json', 'utf8')), pic = new Set(fs.readdirSync(dir + 'tex'));
  for (const g of 'mf') {
    assert.ok(list.parts[g].body && fs.existsSync(`${dir}${g}/body.bin`), g);
    for (const kind of Look.KINDS) for (const x of Look.LISTS[kind]) if (x.id !== 'none') {
      assert.ok(list.parts[g][x.id] && fs.existsSync(`${dir}${g}/${x.id}.bin`), `${g} ${x.id} 모양`);
      assert.ok(pic.has(x.id + '.webp') && (!list.masked.includes(x.id) || pic.has(x.id + '-m.webp')), x.id + ' 그림');
    }
    for (const h of Look.hairs) if (h.id !== 'none') assert.ok(list.parts[g][h.id] && pic.has(h.id + '.webp'), h.id);
    for (let i = 1; i <= Look.faces; i++) assert.ok(pic.has(`skin-${g}${i}.webp`), g + i);
  }
  assert.strictEqual(new Set(Look.THUMBS).size, 2 * Look.faces + Look.hairs.length + Look.KINDS.reduce((n, k) => n + Look.LISTS[k].filter(x => x.id !== 'none').length, 0));
  assert.ok(fs.existsSync(dir + 'thumbs.webp'));
  for (const kind of Look.KINDS) for (const x of Look.LISTS[kind]) {
    assert.ok(/^[a-z]{1,12}$/.test(x.id) && x.name && x.price >= 0, x.id);
    for (const c of x.colors || []) assert.ok(/^#[0-9a-f]{6}$/.test(c.color) && c.name, x.id);
  }
});

test('차림새는 짧은 글자로 보내고 그대로 되살린다', () => {
  for (let i = 1; i < 300; i++) {
    const look = Look.random(i * 7919);
    look.use.rod = 'pro';
    const text = Look.encode(look.style, look.use);
    assert.ok(text.length < 160, text);
    assert.deepStrictEqual(Look.decode(text), look, text);
    assert.strictEqual(Net.decode(pose(A, { u: text })).look, text);
  }
  // 가장 긴 것도 들어간다
  const longest = k => Look.LISTS[k].reduce((a, x) => (x.id.length > a.id.length ? x : a)).id, use = Object.fromEntries(Look.KINDS.map(k => [k, longest(k)]));
  use.rod = DATA.rods.reduce((a, x) => (x.id.length > a.length ? x.id : a), '');
  assert.ok(Look.encode({ ...Look.blank(), hair: 'ponytail', c: Object.fromEntries(Look.KINDS.map(k => [k, 98])) }, use).length < 160);
});

test('남이 보낸 이상한 차림새는 버리거나 기본 옷으로 바꾼다', () => {
  for (const bad of ['', 'x', null, 5, {}, 'm000.short1-0', 'z000' + '.a-0'.repeat(7) + '.bamboo', 'm000' + '.a-0'.repeat(60)]) assert.strictEqual(Look.decode(bad), null, String(bad));
  const odd = Look.decode('m999.<b>-9999.없는옷-3.none-0.<img>-1.sneak--5.none-0.constructor-0.<script>');
  assert.deepStrictEqual([odd.style.g, odd.style.face, odd.style.tone, odd.style.hair, odd.style.dye], ['m', 0, 0, 'short1', 0]);
  assert.deepStrictEqual(odd.use, { top: 'tee', vest: 'none', bot: 'jeans', shoe: 'sneak', glass: 'none', hat: 'none', rod: '' });
  assert.ok(Look.dress(odd).top[1].startsWith('#'));
  assert.strictEqual(Net.decode(pose(A, { u: 'x'.repeat(300) })).look, '');
  assert.strictEqual(Net.decode(pose(A, { u: { a: 1 } })).look, '');
});

test('늘 윗옷과 바지를 입고 있다', () => {
  for (const use of [{}, { top: 'none', bot: 'none' }, { top: '없음', bot: undefined }]) {
    const d = Look.dress({ style: Look.blank(), use });
    assert.ok(d.top && d.bot && DATA.tops.some(x => x.id === (d.top[0])) || d.top[0] === '없음', JSON.stringify(use));
    assert.ok(d.bot);
  }
  assert.ok(!DATA.tops.some(x => x.id === 'none') && !DATA.bots.some(x => x.id === 'none'));
});

test('옷장이 생기기 전 저장도 이어받고, 새 옷은 사서 입고 색을 기억한다', () => {
  const s = Save.load(mem(JSON.stringify({ v: 3, coins: 1000, xp: 0, own: { rod: ['bamboo'], hat: ['none', 'crown'] }, use: { hat: 'crown' } })));
  assert.deepStrictEqual([s.use.hat, s.use.top, s.use.bot, s.use.shoe, s.style], ['crown', 'tee', 'jeans', 'sneak', null]);
  assert.ok(s.own.top.includes('tee') && s.own.top.includes('crew') && !s.own.top.includes('shirt'));
  assert.strictEqual(Progress.buy(s, 'top', 'coat'), 'locked');
  assert.strictEqual(Progress.buy(s, 'top', 'shirt'), 'bought');
  assert.deepStrictEqual([s.coins, s.use.top], [1000 - DATA.tops.find(x => x.id === 'shirt').price, 'shirt']);
  s.style = Look.tidy({ g: 'f', hair: 'bob', c: { top: 2 } });
  s.hue['top:shirt'] = 2;
  const box = mem();
  Save.write(box, s);
  assert.deepStrictEqual(Save.load(box), s);
  // 깨진 값은 바로잡는다
  box.setItem(Save.KEY, JSON.stringify({ ...s, style: { g: 'x', face: 77, hair: '<b>', c: { top: -3 } }, hue: { 'top:shirt': 1e9, 'top:coat': 3, x: 1 } }));
  const fixed = Save.load(box);
  assert.deepStrictEqual([fixed.style, fixed.hue], [Look.blank(), {}]);
});

test('모습과 낚싯대를 같이 보낸다', () => {
  const f = fakeMqtt(), link = Net.link({ mqtt: f.mqtt, url: 'x', root: 'r', id: B, gap: 0, later: () => {}, onMessage() {}, onStatus() {} });
  f.client.connected = true;
  link.join('lake');
  f.handlers.connect();
  const look = Look.random(5), text = Look.encode(look.style, { ...look.use, rod: 'carbon' });
  link.pose('나', { x: 0, z: 1, yaw: 0, level: 3, hat: 'none', look: text, float: 'red', bob: null });
  const [, sent] = f.sent.pop(), got = Net.decode(JSON.stringify(sent));
  assert.strictEqual(sent.u, text);
  assert.strictEqual(Look.decode(got.look).use.rod, 'carbon');
  for (const [item, ok] of [['top:coat', 1], ['shoe:boots', 1], ['glass:round', 1], ['skin:x', 0]]) assert.strictEqual(!!Boost.parse('gift', JSON.stringify({ item })), !!ok, item);
});

test('모든 물고기는 제 생김새가 있고, 서로 똑같이 생긴 물고기가 없다', () => {
  const Breed = require('../js/breed.js'), beasts = new Set(), seen = new Map(), names = { body: 'BODY', dor: 'DORSAL', an: 'ANAL', tail: 'TAIL', snout: 'SNOUT' };
  for (const f of Object.values(DATA.fish).flat()) {
    const form = f.art.form, { c, eyeC, dorC, ...build } = form || {};
    assert.ok(form, f.name + ' 의 생김새가 없다');
    // 색만 다른 물고기도 똑같이 생긴 것으로 친다
    const key = f.art.shape + JSON.stringify(Object.entries({ ...build, pat: (build.pat || []).map(([kind, , o]) => [kind, o]) }).sort(([a], [b]) => a < b ? -1 : 1));
    assert.ok(!seen.has(key), f.name + ' 와 ' + seen.get(key) + ' 의 생김새가 같다');
    seen.set(key, f.name);
    if (build.body) for (const [k, table] of Object.entries(names)) { const v = Array.isArray(build[k]) ? build[k][0] : build[k]; if (v) assert.ok(v === 'none' || v in Breed[table], `${f.name}: ${k} ${v}`); }
    else beasts.add(f.art.shape);
    for (const [kind] of build.pat || []) assert.ok(kind in Breed.PAT, f.name + ': 무늬 ' + kind);
  }
  assert.ok(seen.size > 400 && beasts.size > 5);
});
