// 이벤트: 관리자가 켠 것(서명된 명령)과 시계로 열리는 깜짝 이벤트, 나만의 행운을 하나의 배수로 합친다.
(function (root) {
  'use strict';
  const Num = typeof module !== 'undefined' ? require('./num.js') : root.Num;
  const NAMES = { luck: '행운', coin: '코인', xp: '경험치', bite: '입질', big: '대물', shiny: '반짝이', mutant: '돌연변이' };
  const KEYS = Object.keys(NAMES), MAX = 1000, LUCK_MAX = 1000, MIN = 60000, LONGEST = 1440;
  const WEATHER = ['auto', 'clear', 'cloudy', 'rain', 'fog'], TIME = { auto: null, dawn: 6, day: 12, dusk: 18.4, night: 23 };
  const SHOWS = ['fireworks', 'coins', 'fish', 'hearts', 'petals', 'meteor', 'lightning', 'quake', 'snow', 'confetti', 'bubbles', 'leaves', 'kraken', 'leviathan', 'whale', 'tornado', 'ufo'];
  const MONSTERS = SHOWS.slice(-5); // 물에서 솟는 것. 화면이 아니라 낚시터 안에 나온다
  const POWERS = ['fly', 'water', 'ghost', 'tough', 'instant', 'yank']; // 남에게 빌려줄 수 있는 관리자 능력
  const SIZE = [.1, 30]; // 몸 크기의 끝
  const HELD = ['event', 'sky', 'contest', 'crown']; // 켜 두면 끝날 때까지 이어지는 명령
  const none = () => ({ luck: 1, coin: 1, xp: 1, bite: 1, big: 1, shiny: 1, mutant: 1 });

  // 명령에 딸린 글을 믿을 수 있는 값으로. 이상하면 null
  function parse(act, text) {
    let d;
    try { d = JSON.parse(text); } catch (e) { return null; }
    if (!d || typeof d !== 'object') return null;
    const whole = (x, hi) => (Number.isInteger(x) && x >= 1 && x <= hi ? x : null), m = whole(d.m, LONGEST);
    const cm = Number.isInteger(d.cm) && d.cm >= 1 && d.cm <= 1e8 ? { cm: d.cm } : {}, named = x => typeof x === 'string' && x && x.length <= 16;
    const id = x => (typeof x === 'string' && /^[a-z]{1,12}$/.test(x) ? x : '');
    if (act === 'gift') {
      const coin = Num.tally(d.coin), luck = whole(d.luck, LUCK_MAX), up = whole(d.up, 1000000);
      if (coin) return { coin };
      if (up) return { up };
      if (whole(d.level, 1000000000)) return { level: d.level };
      if (Num.tally(d.money)) return { money: Num.tally(d.money) };
      if (d.all === 1) return { all: 1 };
      if (typeof d.power === 'string') return POWERS.includes(d.power) && m ? { power: d.power, m } : null;
      if (typeof d.rod === 'string') return /^[a-z]{1,12}$/.test(d.rod) ? { rod: d.rod } : null;
      if (typeof d.item === 'string') return /^(reel|bait|float|top|vest|bot|shoe|glass|hat):[a-z]{1,12}$/.test(d.item) ? { item: d.item } : null;
      if (typeof d.charm === 'string') return /^[a-z]{1,12}$/.test(d.charm) && m ? { charm: d.charm, m } : null;
      if (typeof d.make === 'string') return d.make && d.make.length <= 16 ? { make: d.make, mut: id(d.mut), trait: id(d.trait), shiny: d.shiny === 1 ? 1 : 0, giant: d.giant === 1 ? 1 : 0, ...cm } : null;
      if (typeof d.fish === 'string') return m && named(d.fish) ? { fish: d.fish, m, ...cm } : null;
      return luck && m ? { luck, m } : null;
    }
    if (act === 'warp') {
      const spot = Number.isFinite(d.x) && Number.isFinite(d.z) ? { x: d.x, z: d.z } : {}, place = typeof d.place === 'string' && /^[a-z]{1,12}$/.test(d.place) ? { place: d.place } : {};
      return 'x' in spot || place.place ? Object.assign(spot, place) : null;
    }
    if (act === 'school') return Number.isFinite(d.x) && Number.isFinite(d.z) && Math.abs(d.x) <= 28 && d.z >= -34 && d.z <= -6 && m && m <= 10 ? { x: d.x, z: d.z, m } : null;
    if (act === 'size') return Number.isFinite(d.n) && d.n >= SIZE[0] && d.n <= SIZE[1] && m ? { n: d.n, m } : null;
    if (act === 'freeze') return whole(d.s, 60) ? { s: d.s } : null;
    if (act === 'show') return SHOWS.includes(d.kind) ? { kind: d.kind } : null;
    if (!m) return null;
    if (act === 'event') return Object.assign({ m, ...(named(d.fish) && { fish: d.fish }), ...cm }, ...KEYS.map(k => ({ [k]: whole(d[k], MAX) || 1 })));
    if (act === 'sky') return WEATHER.includes(d.weather) && (Object.hasOwn(TIME, d.time) || /^h(1?\d|2[0-3])$/.test(d.time)) ? { m, weather: d.weather, time: d.time } : null;
    return act === 'contest' || act === 'crown' ? { m, on: d.on !== 0 } : null;
  }

  // 정해 둔 시각. 'night' 이나 'h21' 처럼 온다. 저절로 흐르면 null
  const hourOf = time => (Object.hasOwn(TIME, time) ? TIME[time] : Number(time.slice(1)) || .01);

  // 서명한 때부터 몇 ms 동안 살아 있는 명령인지. 이어지는 명령이 아니면 0
  function life(c) {
    const d = HELD.includes(c.act) && parse(c.act, c.text);
    return d ? d.m * MIN : 0;
  }

  // 지금 살아 있으면 { ...값, left(초) }
  function current(c, now) {
    const left = c ? c.at + life(c) - now : 0;
    return left > 0 ? Object.assign(parse(c.act, c.text), { left: Math.ceil(left / 1000) }) : null;
  }

  // 20분마다 5분 동안 저절로 열린다. 대회(10분마다 앞 3분)와 겹치지 않는 때에
  const EVERY = 20 * MIN, START = 4 * MIN, LAST = 5 * MIN;
  const SURPRISE = [{ luck: 2 }, { coin: 2 }, { bite: 2 }, { luck: 3 }, { xp: 2 }, { big: 3 }, { shiny: 4 }, { mutant: 5 }];
  function surprise(now) {
    const n = Math.floor((now - START) / EVERY), into = now - START - n * EVERY, active = into < LAST;
    const kind = i => Object.assign(none(), SURPRISE[((i % SURPRISE.length) + SURPRISE.length) % SURPRISE.length]);
    return Object.assign(kind(active ? n : n + 1), { active, left: Math.ceil(((active ? LAST : EVERY) - into) / 1000) });
  }

  // 여러 배수를 곱한다
  function combine(...list) {
    const out = none();
    for (const b of list) if (b) for (const k of KEYS) out[k] = Math.min(LUCK_MAX, out[k] * (b[k] || 1));
    return out;
  }
  const label = b => KEYS.filter(k => b[k] > 1).map(k => `${NAMES[k]} ×${b[k]}`).join(', ');

  // 이벤트 한 줄 설명: 배수와, 물게 한 물고기와 크기
  const words = e => [label(e), e.fish && `${e.fish}만 물어`, e.cm && `크기 ${root.DATA ? root.DATA.long(e.cm) : e.cm + 'cm'}`].filter(Boolean).join(', ');

  const Boost = { NAMES, KEYS, HELD, SIZE, MONSTERS, POWERS, hourOf, none, parse, life, current, surprise, combine, label, words };
  if (typeof module !== 'undefined') module.exports = Boost;
  else root.Boost = Boost;
})(this);
