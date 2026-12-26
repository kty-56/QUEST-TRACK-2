'use strict';
// 실행: week-03 폴더에서  node --test tests/test-logic.js
const test = require('node:test');
const assert = require('node:assert');
const DATA = require('../js/data.js');

test('장소 네 곳마다 물고기가 있다', () => {
  assert.deepStrictEqual(DATA.places.map(p => p.id), ['lake', 'river', 'reservoir', 'sea']);
  for (const p of DATA.places) assert.ok(DATA.fish[p.id].length >= 3, p.id);
});

// ---- 저장 ----
const Save = require('../js/save.js');
const mem = init => {
  const m = new Map(init ? [[Save.KEY, init]] : []);
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, x) => m.set(k, String(x)) };
};
const fresh = { tier: -1, dex: {}, beaten: [] };

test('저장값이 없거나 깨지면 기본값', () => {
  for (const raw of [null, '{oops', 'null', '[1]', '{"tier":99,"dex":5,"beaten":"x"}'])
    assert.deepStrictEqual(Save.load(mem(raw)), fresh, String(raw));
});

test('저장이 막혀도 죽지 않는다', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepStrictEqual(Save.load(bad), fresh);
  assert.doesNotThrow(() => Save.write(bad, fresh));
});

test('저장하고 다시 읽으면 같다', () => {
  const s = mem();
  const state = { tier: 4, dex: { '붕어': { count: 2, maxCm: 31 } }, beaten: [0, 4] };
  Save.write(s, state);
  assert.deepStrictEqual(Save.load(s), state);
});

test('도감은 마릿수와 최대 크기를 남긴다', () => {
  const s = Save.load(mem());
  assert.strictEqual(Save.biggest(s), null);
  Save.addFish(s, { name: '붕어', cm: 30 });
  Save.addFish(s, { name: '붕어', cm: 20 });
  Save.addFish(s, { name: '메기', cm: 55 });
  assert.deepStrictEqual(s.dex['붕어'], { count: 2, maxCm: 30 });
  assert.deepStrictEqual(Save.biggest(s), { name: '메기', cm: 55 });
});

// ---- 낚시 ----
const Fishing = require('../js/fishing.js');
const half = () => 0.5;
const pool = DATA.fish.lake;
const bitten = () => {
  const f = Fishing.create();
  Fishing.cast(f, half);
  for (let i = 0; i < 100 && f.phase === 'waiting'; i++) Fishing.step(f, 0.1, false, pool, half);
  return f;
};

test('던지면 1.5~5초 뒤 입질', () => {
  for (const [r, sec] of [[0, 1.5], [0.999, 5]]) {
    const f = Fishing.create();
    Fishing.cast(f, () => r);
    Fishing.step(f, sec - 0.1, false, pool, half);
    assert.strictEqual(f.phase, 'waiting');
    Fishing.step(f, 0.11, false, pool, half);
    assert.strictEqual(f.phase, 'bite');
  }
});

test('입질을 1초 놓치면 실패, 기다리는 중 클릭하면 걷는다', () => {
  const f = bitten();
  Fishing.step(f, 1.1, false, pool, half);
  assert.strictEqual(f.phase, 'lost');
  Fishing.cast(f, half);
  Fishing.click(f);
  assert.strictEqual(f.phase, 'idle');
});

test('계속 당기면 끊어지고, 계속 놓으면 빠진다', () => {
  for (const holding of [true, false]) {
    const f = bitten();
    Fishing.click(f);
    for (let i = 0; i < 40; i++) Fishing.step(f, 0.1, holding, pool, half);
    assert.strictEqual(f.phase, 'lost');
  }
});

test('장력을 가운데로 유지하면 잡는다', () => {
  const f = bitten();
  Fishing.click(f);
  assert.strictEqual(f.phase, 'reeling');
  for (let i = 0; i < 100 && f.phase === 'reeling'; i++) Fishing.step(f, 0.1, f.tension < 0.5, pool, half);
  assert.strictEqual(f.phase, 'caught');
  const kind = pool.find(x => x.name === f.fish.name);
  assert.ok(f.fish.cm >= kind.minCm && f.fish.cm <= kind.maxCm);
});

// ---- 온라인 ----
const Net = require('../js/net.js');
const A = 'aaaaaaaa1', B = 'bbbbbbbb2';
const pose = (id, extra) => JSON.stringify(Object.assign({ id, n: '철수', x: 1, z: 2, y: 0 }, extra));

test('닉네임과 채팅을 다듬는다', () => {
  assert.strictEqual(Net.cleanNick('  아주아주아주아주긴닉네임입니다 '), '아주아주아주아주긴닉네임');
  assert.strictEqual(Net.cleanNick(' \u0000\n '), '낚시꾼');
  assert.strictEqual(Net.cleanText('  안녕\n\n  하세요  '), '안녕 하세요');
  assert.strictEqual(Net.cleanText('가'.repeat(300)).length, 100);
});

test('전화번호처럼 보이는 숫자는 가린다', () => {
  for (const t of ['010-1234-5678', '01012345678', '010 1234 5678', '０１０.１２３４.５６７８', '02-123-4567'])
    assert.strictEqual(Net.cleanText('번호 ' + t), '번호 ***', t);
  for (const t of ['붕어 55cm 3마리', '2026년 12월', '123456'])
    assert.strictEqual(Net.cleanText(t), t, t);
});

test('이상한 메시지는 버린다', () => {
  for (const raw of ['', '{', 'null', '[]', '{"id":"x"}', pose(A, { x: 'a' }), pose('<script>'), 'x'.repeat(2000)])
    assert.strictEqual(Net.decode(raw), null, raw.slice(0, 30));
  assert.deepStrictEqual(Net.decode(pose(A, { x: 999, z: -999 })), { kind: 'pose', id: A, nick: '철수', x: 18, z: -3.4, yaw: 0 });
  assert.deepStrictEqual(Net.decode(JSON.stringify({ id: A, n: '철수', t: '하이' })), { kind: 'chat', id: A, nick: '철수', text: '하이' });
  assert.deepStrictEqual(Net.decode(JSON.stringify({ id: A, bye: 1 })), { kind: 'bye', id: A });
  assert.strictEqual(Net.decode(JSON.stringify({ id: A, n: '철수', t: '   ' })), null);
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

test('도배는 5초에 5개까지, 차단한 사람은 안 보인다', () => {
  const room = Net.createRoom(B);
  const say = now => room.receive({ kind: 'chat', id: A, nick: '철수', text: 'ㅋ' }, now);
  for (let i = 0; i < 5; i++) assert.ok(say(i));
  assert.strictEqual(say(10), null);
  assert.ok(say(5100));
  room.receive(Net.decode(pose(A)), 6000);
  room.mute(A);
  assert.strictEqual(say(20000), null);
  assert.strictEqual(room.list().length, 0);
  room.receive(Net.decode(pose(A)), 20001);
  assert.strictEqual(room.list().length, 0);
});

function fakeMqtt() {
  const sent = [], subs = [], handlers = {};
  const client = {
    connected: false, on: (k, f) => { handlers[k] = f; }, end() {},
    subscribe: t => subs.push(['sub', t]), unsubscribe: t => subs.push(['unsub', t]),
    publish: (t, m) => sent.push([t, JSON.parse(m)])
  };
  return { mqtt: { connect: () => client }, client, sent, subs, handlers };
}

test('장소마다 다른 방을 쓰고, 옮길 때 인사하고 나간다', () => {
  const f = fakeMqtt(), got = [], status = [];
  const link = Net.link({ mqtt: f.mqtt, url: 'x', root: 'r', id: B, onMessage: m => got.push(m), onStatus: s => status.push(s) });
  link.join('lake');
  assert.strictEqual(link.chat('나', '연결 전', 0), null, '연결 전에는 못 보낸다');
  f.client.connected = true;
  f.handlers.connect();
  assert.deepStrictEqual(f.subs.pop(), ['sub', 'r/lake']);
  assert.deepStrictEqual(status, [true]);
  f.handlers.message('r/lake', pose(A), {});
  f.handlers.message('r/sea', pose(A), {});
  f.handlers.message('r/lake', pose(A), { retain: true });
  assert.strictEqual(got.length, 1, '다른 방과 저장된(retain) 메시지는 무시');
  assert.strictEqual(link.chat('나', ' 010-1111-2222 ', 1000), '***');
  assert.strictEqual(link.chat('나', '너무 빨리', 1500), null);
  assert.deepStrictEqual(f.sent.pop(), ['r/lake', { id: B, n: '나', t: '***' }]);
  link.join('sea');
  assert.deepStrictEqual(f.sent.pop(), ['r/lake', { id: B, bye: 1 }]);
  assert.deepStrictEqual(f.subs.slice(-2), [['unsub', 'r/lake'], ['sub', 'r/sea']]);
});
