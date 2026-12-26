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

// 늘 같은 순서의 난수
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const PLACES = ['lake', 'river', 'reservoir', 'sea'];
const rod = id => DATA.rods.find(r => r.id === id);
const bait = id => DATA.baits.find(b => b.id === id);
const ctx = extra => Object.assign({ place: 'lake', band: 'day', weather: 'clear', rod: rod('bamboo'), bait: bait('worm') }, extra);

// ---- 자료 ----
test('장소마다 물고기 8종 이상, 다섯 등급이 모두 있다', () => {
  assert.deepStrictEqual(DATA.places.map(p => p.id), PLACES);
  const names = new Set();
  for (const id of PLACES) {
    assert.ok(DATA.fish[id].length >= 8, id);
    assert.deepStrictEqual([...new Set(DATA.fish[id].map(f => f.rarity))].sort(), [1, 2, 3, 4, 5], id);
    for (const f of DATA.fish[id]) {
      assert.ok(f.maxCm > f.minCm && f.weight > 0 && f.art && f.art.back, f.name);
      assert.ok(!names.has(f.name), '이름이 겹친다: ' + f.name);
      names.add(f.name);
    }
  }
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

// ---- 낚시 ----
const toBite = (f, c, rand) => {
  Fishing.press(f, c, rand);
  Fishing.step(f, 0.6, {}, c, rand);
  Fishing.release(f, c, rand);
  for (let i = 0; i < 400 && f.phase !== 'bite'; i++) Fishing.step(f, 0.05, {}, c, rand);
  assert.strictEqual(f.phase, 'bite');
  return f;
};
// 장력이 0.6 아래면 감고, 물고기가 튀면 반대로 버티는 낚시꾼
function fight(f, c, rand, { steer = true } = {}) {
  for (let i = 0; i < 4000 && f.phase === 'reeling'; i++)
    Fishing.step(f, 0.05, { holding: f.tension < 0.6, side: steer && f.mood === 'run' ? -f.dir : 0 }, c, rand);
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
  for (let i = 0; i < 20; i++) events.push(Fishing.step(f, 0.05, {}, c, rand));
  assert.ok(events.includes('land'));
  assert.strictEqual(f.phase, 'waiting');
});

test('톡톡 건드릴 때 채면 도망가고, 조용할 때 누르면 걷는다', () => {
  const rand = seeded(3), c = ctx();
  let f, nibbled = false;
  for (let n = 0; n < 20 && !nibbled; n++) {
    f = Fishing.create();
    Fishing.press(f, c, rand); Fishing.step(f, 0.6, {}, c, rand); Fishing.release(f, c, rand);
    for (let i = 0; i < 400 && f.phase !== 'bite'; i++) {
      if (Fishing.step(f, 0.05, {}, c, rand) === 'nibble') { nibbled = true; break; }
    }
  }
  assert.ok(nibbled, '입질 전에 건드리는 신호가 있어야 한다');
  assert.strictEqual(Fishing.press(f, c, rand), 'early');
  assert.strictEqual(f.phase, 'waiting');
  f.nibble = 0;
  assert.strictEqual(Fishing.press(f, c, rand), 'pickup');
  assert.strictEqual(f.phase, 'idle');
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

test('계속 감으면 끊어지고, 내버려 두면 빠진다', () => {
  for (const [holding, want] of [[true, 'snap'], [false, 'slip']]) {
    const rand = seeded(7), c = ctx(), f = toBite(Fishing.create(), c, rand);
    Fishing.press(f, c, rand);
    let ev = null;
    for (let i = 0; i < 400 && f.phase === 'reeling'; i++) ev = Fishing.step(f, 0.05, { holding }, c, rand) || ev;
    assert.deepStrictEqual([f.phase, ev], ['lost', want]);
  }
});

test('장력을 지키면 흔한 물고기는 시작 장비로 잡힌다', () => {
  for (const place of PLACES) {
    const c = ctx({ place });
    for (let s = 1; s <= 30; s++) {
      const rand = seeded(s * 31 + 1), f = toBite(Fishing.create(), c, rand);
      Fishing.press(f, c, rand);
      if (f.fish.rarity > 2) continue;
      assert.strictEqual(fight(f, c, rand), 'caught', `${place} ${f.fish.name} ${f.fish.cm}cm`);
    }
  }
});

test('전설 물고기도 좋은 낚싯대와 반대로 버티기면 잡힌다', () => {
  const c = ctx({ rod: rod('legend') });
  for (const place of PLACES) {
    const kind = DATA.fish[place].find(f => f.rarity === 5);
    let wins = 0;
    for (let s = 1; s <= 20; s++) {
      const rand = seeded(s * 97), f = toBite(Fishing.create(), Object.assign({}, c, { place }), rand);
      f.fish = { name: kind.name, rarity: 5, cm: kind.maxCm };
      Fishing.press(f, c, rand);
      if (fight(f, c, rand) === 'caught') wins++;
    }
    assert.ok(wins >= 16, `${kind.name} ${wins}/20`);
  }
});

test('물고기는 조건(시간·날씨·거리)을 따르고 크기는 범위 안', () => {
  const rand = seeded(11);
  for (const place of PLACES) for (const band of ['day', 'night']) for (const power of [0.1, 1]) {
    for (let i = 0; i < 600; i++) {
      const got = Fishing.pick(ctx({ place, band }), power, false, rand);
      if (got.junk) continue;
      const kind = DATA.fish[place].find(f => f.name === got.name);
      assert.ok(got.cm >= kind.minCm && got.cm <= kind.maxCm);
      if (kind.when) assert.strictEqual(kind.when, band, got.name);
      if (kind.weather) assert.strictEqual(kind.weather, 'clear', got.name);
      if (kind.far) assert.ok(power >= kind.far, got.name);
    }
  }
});

test('좋은 미끼는 귀한 물고기를 더 부른다', () => {
  const count = b => {
    const rand = seeded(13);
    let n = 0;
    for (let i = 0; i < 4000; i++) if (Fishing.pick(ctx({ bait: bait(b) }), 1, false, rand).rarity >= 3) n++;
    return n;
  };
  assert.ok(count('gold') > count('worm') * 1.4, `${count('gold')} vs ${count('worm')}`);
});

// ---- 저장 ----
const mem = init => {
  const m = new Map(init ? [[Save.KEY, init]] : []);
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, x) => m.set(k, String(x)) };
};

test('저장값이 없거나 깨지면 기본값', () => {
  for (const raw of [null, '{oops', 'null', '[1]', '{"v":2,"coins":"x","dex":5,"own":3,"use":{"rod":"없는것"}}'])
    assert.deepStrictEqual(Save.load(mem(raw)), Save.blank(), String(raw));
});

test('예전 저장의 도감은 이어받는다', () => {
  const s = Save.load(mem('{"tier":4,"dex":{"붕어":{"count":2,"maxCm":31}},"beaten":[0]}'));
  assert.deepStrictEqual(s.dex, { '붕어': { count: 2, maxCm: 31 } });
  assert.strictEqual(s.coins, 0);
});

test('저장하고 다시 읽으면 같고, 저장이 막혀도 죽지 않는다', () => {
  const s = mem(), state = Save.blank();
  Object.assign(state, { coins: 70, xp: 9, daily: '2026-12-26' });
  state.own.rod.push('carbon'); state.use.rod = 'carbon';
  state.quests.push({ type: 'place', place: 'sea', need: 3, have: 1, reward: 100 });
  Save.write(s, state);
  assert.deepStrictEqual(Save.load(s), state);
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepStrictEqual(Save.load(bad), Save.blank());
  assert.doesNotThrow(() => Save.write(bad, state));
});

// ---- 성장 ----
const info = extra => Object.assign({ place: 'lake', band: 'day', weather: 'clear', perfect: false }, extra);

test('레벨은 경험치가 쌓일수록 천천히 오른다', () => {
  assert.deepStrictEqual(Progress.level(0), { level: 1, have: 0, need: 60 });
  assert.deepStrictEqual(Progress.level(60), { level: 2, have: 0, need: 105 });
  assert.ok(Progress.level(5000).level > 10);
});

test('잡으면 돈·경험치·도감이 쌓이고, 처음 잡은 종과 최고 기록을 알려 준다', () => {
  const s = Save.blank();
  const a = Progress.record(s, { name: '붕어', cm: 30, rarity: 1 }, info());
  assert.ok(a.first && a.coins > 0 && a.xp > 0 && s.coins >= a.coins);
  assert.deepStrictEqual(s.dex['붕어'], { count: 1, maxCm: 30 });
  assert.ok(a.achievements.some(x => x.id === 'first'), '첫 물고기 업적');
  const b = Progress.record(s, { name: '붕어', cm: 35, rarity: 1 }, info({ perfect: true }));
  assert.ok(!b.first && b.best && b.achievements.every(x => x.id !== 'first'));
  assert.strictEqual(s.stats.total, 2);
  assert.strictEqual(s.stats.perfect, 1);
});

test('고물은 도감에 안 남고 돈만 조금', () => {
  const s = Save.blank();
  const r = Progress.record(s, { name: '낡은 장화', junk: true, price: 5, rarity: 0, cm: 0 }, info());
  assert.strictEqual(r.coins, 5);
  assert.deepStrictEqual([s.dex, s.stats.total], [{}, 0]);
});

test('과제는 늘 3개, 다 하면 보상을 주고 새로 채운다', () => {
  const s = Save.blank(), rand = seeded(17);
  Progress.quests(s, rand);
  assert.strictEqual(s.quests.length, 3);
  for (const q of s.quests) assert.ok(Progress.questText(q).length > 3 && q.reward > 0 && q.need > 0);
  s.quests[0] = { type: 'place', place: 'lake', need: 1, have: 0, reward: 111 };
  const before = s.coins;
  const r = Progress.record(s, { name: '붕어', cm: 30, rarity: 1 }, info(), rand);
  assert.ok(r.quests.some(q => q.reward === 111));
  assert.ok(s.coins >= before + r.coins + 111);
  assert.strictEqual(s.quests.length, 3);
});

test('상점: 돈이 모자라면 못 사고, 사면 바로 쓰고, 산 건 다시 고른다', () => {
  const s = Save.blank();
  assert.strictEqual(Progress.buy(s, 'rod', 'carbon'), 'poor');
  s.coins = 1000;
  assert.strictEqual(Progress.buy(s, 'rod', 'carbon'), 'bought');
  assert.deepStrictEqual([s.coins, s.use.rod], [400, 'carbon']);
  assert.strictEqual(Progress.buy(s, 'rod', 'bamboo'), 'equipped');
  assert.deepStrictEqual([s.coins, s.use.rod], [400, 'bamboo']);
  assert.strictEqual(Progress.buy(s, 'rod', '없는것'), 'none');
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
    { kind: 'pose', id: A, nick: '철수', x: 18, z: -11, yaw: 0, level: 1, hat: 'none', float: 'red', bob: null });
  assert.deepStrictEqual(Net.decode(pose(A, { l: 7, h: 'straw', c: 'gold', b: [3, -900] })),
    { kind: 'pose', id: A, nick: '철수', x: 1, z: 2, yaw: 0, level: 7, hat: 'straw', float: 'gold', bob: [3, -40] });
  assert.deepStrictEqual(msg({ t: '하이' }), { kind: 'chat', id: A, nick: '철수', text: '하이' });
  assert.deepStrictEqual(msg({ f: '붕어', s: 30, r: 1 }), { kind: 'catch', id: A, nick: '철수', fish: '붕어', cm: 30, rarity: 1 });
  assert.deepStrictEqual(msg({ e: 2 }), { kind: 'emote', id: A, nick: '철수', emote: 2 });
  assert.deepStrictEqual(Net.decode(JSON.stringify({ id: A, bye: 1 })), { kind: 'bye', id: A });
  for (const o of [{ t: '   ' }, { f: '', s: 3, r: 1 }, { f: '붕어', s: 99999, r: 1 }, { f: '붕어', s: 3, r: 9 }, { e: 99 }])
    assert.strictEqual(msg(o), null, JSON.stringify(o));
});

test('사람 목록: 들어오고, 나가고, 소식 없으면 사라진다', () => {
  const room = Net.createRoom(B);
  room.receive(Net.decode(pose(B)), 0);
  assert.strictEqual(room.list().length, 0, '내 메시지는 무시');
  room.receive(Net.decode(pose(A)), 0);
  assert.deepStrictEqual(room.list().map(p => p.nick), ['철수']);
  room.prune(6000);
  assert.strictEqual(room.list().length, 1);
  room.prune(7100);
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
  assert.strictEqual(f.subs.length, 1);
  assert.strictEqual(f.opened.length, 1);
});

test('내 것이 하나도 안 돌아오면 다시 구독하고, 그래도 조용하면 새로 연결한다', () => {
  const { link, sent, run, f } = paced({ echo: false });
  idle(link, run, 8000);
  assert.deepStrictEqual(f.subs, [['sub', 'r/lake'], ['sub', 'r/lake']]);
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

test('걷기: 물에는 못 들어가고, 부두 위로만 나갈 수 있다', () => {
  assert.deepStrictEqual(Controls.walk({ x: 0, z: 6 }, 0, -1), { x: 0, z: 5 });
  assert.deepStrictEqual(Controls.walk({ x: 0, z: -3 }, 0, -2), { x: 0, z: -3 }, '물가에서 멈춘다');
  assert.deepStrictEqual(Controls.walk({ x: 0, z: -3 }, 1, -2), { x: 1, z: -3 }, '물가를 따라 미끄러진다');
  const dock = Controls.DOCK;
  assert.deepStrictEqual(Controls.walk({ x: dock.x, z: -3 }, 0, -2), { x: dock.x, z: -5 }, '부두');
  assert.deepStrictEqual(Controls.walk({ x: dock.x, z: -8 }, 3, 0), { x: dock.x, z: -8 }, '부두에서 안 빠진다');
  assert.strictEqual(Controls.onDock({ x: dock.x, z: -5 }), true);
  assert.strictEqual(Controls.onDock({ x: 0, z: 5 }), false);
  assert.deepStrictEqual(Controls.walk({ x: 17.5, z: 6 }, 3, 0), { x: 17.5, z: 6 });
});
