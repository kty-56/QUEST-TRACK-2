// 성장: 값 매기기, 레벨, 과제, 업적, 상점, 출석
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const SHOP = { rod: 'rods', bait: 'baits', hat: 'hats', float: 'floats' };
  const all = () => Object.values(DATA.fish).flat();
  const kindOf = name => all().find(k => k.name === name);

  // 레벨 n+1 까지 모두 22.5n² + 37.5n. 레벨에 끝이 없으므로 하나씩 세지 않고 바로 푼다
  const total = n => (n * (45 * n + 75)) / 2;
  const COINS = Number.MAX_SAFE_INTEGER, LEVELS = 20000000; // 숫자가 정확한 끝
  function level(xp) {
    let n = Math.max(0, Math.floor((Math.sqrt(1406.25 + 90 * xp) - 37.5) / 45));
    while (total(n + 1) <= xp) n++;
    while (n > 0 && total(n) > xp) n--;
    return { level: n + 1, have: xp - total(n), need: 60 + n * 45 };
  }
  const xpFor = target => total(target - 1);

  function value(fish, perfect) {
    if (fish.junk) return { coins: fish.price, xp: 0 };
    const kind = kindOf(fish.name), r = DATA.rarity[fish.rarity];
    const ratio = kind ? (fish.cm - kind.minCm) / (kind.maxCm - kind.minCm) : .5;
    return { coins: Math.round(r.price * (.6 + .8 * ratio) * (perfect ? 1.2 : 1)), xp: r.xp };
  }

  const TEMPLATES = [
    rand => { const p = DATA.places[Math.floor(rand() * 4)], need = 3 + Math.floor(rand() * 4); return { type: 'place', place: p.id, need, reward: need * 45 }; },
    rand => {
      const p = DATA.places[Math.floor(rand() * 4)];
      const easy = DATA.fish[p.id].filter(k => k.rarity === 1 && k.weight >= 25 && !k.when && !k.weather); // 흔한 것만
      return { type: 'fish', place: p.id, name: easy[Math.floor(rand() * easy.length)].name, need: 2, reward: 220 };
    },
    rand => { const cm = [40, 60, 80][Math.floor(rand() * 3)]; return { type: 'size', cm, need: 1, reward: cm * 4 }; },
    () => ({ type: 'rare', need: 1, reward: 260 }),
    () => ({ type: 'perfect', need: 3, reward: 170 }),
    () => ({ type: 'night', need: 3, reward: 200 })
  ];

  // 과제를 늘 3개로 채운다(같은 종류는 겹치지 않게)
  function quests(save, rand = Math.random) {
    while (save.quests.length < 3) {
      const q = TEMPLATES[Math.floor(rand() * TEMPLATES.length)](rand);
      if (!save.quests.some(x => x.type === q.type)) save.quests.push(Object.assign(q, { have: 0 }));
    }
    return save.quests;
  }

  function questText(q) {
    const place = q.place && (DATA.places.find(p => p.id === q.place) || {}).name;
    switch (q.type) {
      case 'place': return `${place}에서 물고기 ${q.need}마리`;
      case 'fish': return `${q.name} ${q.need}마리 (${place})`;
      case 'size': return `${q.cm}cm 넘는 물고기 잡기`;
      case 'rare': return '희귀 등급 이상 잡기';
      case 'perfect': return `완벽한 챔질로 ${q.need}마리`;
      case 'night': return `밤에 물고기 ${q.need}마리`;
      default: return '알 수 없는 과제';
    }
  }

  const fits = (q, fish, info) => ({
    place: () => info.place === q.place,
    fish: () => fish.name === q.name,
    size: () => fish.cm >= q.cm,
    rare: () => fish.rarity >= 3,
    perfect: () => info.perfect,
    night: () => info.band === 'night'
  }[q.type] || (() => false))();

  const RULES = {
    first: s => s.stats.total >= 1,
    ten: s => s.stats.total >= 10,
    fifty: s => s.stats.total >= 50,
    twohundred: s => s.stats.total >= 200,
    rare: (s, f) => !!f && f.rarity >= 3,
    legend: (s, f) => !!f && f.rarity === 5,
    meter: (s, f) => !!f && f.cm >= 100,
    perfect: s => s.stats.perfect >= 20,
    owl: s => s.stats.night >= 10,
    half: s => Object.keys(s.dex).length >= 20,
    sixty: s => Object.keys(s.dex).length >= 60,
    all: s => Object.keys(s.dex).length >= all().length,
    winner: s => s.stats.wins >= 1
  };

  // 새로 달성한 업적을 주고 상금을 더한다
  function award(save, fish) {
    const fresh = DATA.achievements.filter(a => !save.ach.includes(a.id) && RULES[a.id](save, fish));
    for (const a of fresh) { save.ach.push(a.id); earn(save, a.reward); }
    return fresh;
  }

  function earn(save, coins) {
    save.coins = Math.min(COINS, save.coins + coins);
    save.stats.earned += coins;
  }

  // 낚아 올린 것을 저장에 반영하고, 화면에 알릴 것을 돌려준다. info.boost: 이벤트 배수
  function record(save, fish, info, rand = Math.random) {
    const plain = value(fish, info.perfect), { coin, xp: study } = info.boost || { coin: 1, xp: 1 };
    const coins = Math.round(plain.coins * coin), base = Math.round(plain.xp * study);
    earn(save, coins);
    if (fish.junk) return { coins, xp: 0, first: false, best: false, levelUp: null, quests: [], achievements: [] };

    const old = save.dex[fish.name], first = !old, best = !!old && fish.cm > old.maxCm;
    save.dex[fish.name] = { count: (old ? old.count : 0) + 1, maxCm: Math.max(old ? old.maxCm : 0, fish.cm) };
    save.stats.total++;
    if (info.perfect) save.stats.perfect++;
    if (info.band === 'night') save.stats.night++;
    const xp = base * (first ? 2 : 1), before = level(save.xp).level;
    save.xp += xp;
    const after = level(save.xp).level;

    const done = [];
    for (const q of save.quests) if (fits(q, fish, info) && ++q.have >= q.need) done.push(q);
    if (done.length) {
      save.quests = save.quests.filter(q => !done.includes(q));
      for (const q of done) earn(save, q.reward);
      quests(save, rand);
    }
    return { coins, xp, first, best, levelUp: after > before ? after : null, quests: done, achievements: award(save, fish) };
  }

  // 관리자는 관리자 낚싯대를 쓰고, 무한 코인(free)이면 돈이 안 든다
  function buy(save, kind, id, { admin = false, free = false } = {}) {
    const item = (DATA[SHOP[kind]] || []).find(x => x.id === id);
    if (!item || (item.adminOnly && !admin)) return 'none';
    if (save.own[kind].includes(id)) { save.use[kind] = id; return 'equipped'; }
    if (!free) {
      if (save.coins < item.price) return 'poor';
      save.coins -= item.price;
    }
    save.own[kind].push(id);
    save.use[kind] = id;
    return 'bought';
  }

  function daily(save, date) {
    if (save.daily === date) return 0;
    save.daily = date;
    earn(save, 100);
    return 100;
  }

  const Progress = { LEVELS, level, xpFor, value, quests, questText, record, award, earn, buy, daily, all, kindOf };
  if (typeof module !== 'undefined') module.exports = Progress;
  else root.Progress = Progress;
})(this);
