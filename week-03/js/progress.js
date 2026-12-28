// 성장: 값 매기기, 레벨, 과제, 업적, 상점, 강화, 살림망, 출석
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const Num = typeof module !== 'undefined' ? require('./num.js') : root.Num;
  const SHOP = { rod: 'rods', reel: 'reels', bait: 'baits', hat: 'hats', float: 'floats' };
  const { MAX_PLUS, BAG_MAX } = DATA;
  const all = () => DATA.all;
  const kindOf = DATA.kindOf;
  const placeOf = id => DATA.places.find(p => p.id === id);
  const itemOf = (kind, id) => (DATA[SHOP[kind]] || []).find(x => x.id === id);

  // 레벨 n+1 까지 모두 22.5n² + 37.5n. 레벨에 끝이 없으므로 하나씩 세지 않고 바로 푼다
  const total = n => (n * (45 * n + 75)) / 2;
  // level 은 견주는 데 쓰는 숫자, exact 는 보여 줄 정확한 레벨(아주 크면 BigInt)
  function level(xp) {
    if (typeof xp === 'bigint' || xp > 1e13) return huge(BigInt(xp));
    let n = Math.max(0, Math.floor((Math.sqrt(1406.25 + 90 * xp) - 37.5) / 45));
    while (total(n + 1) <= xp) n++;
    while (n > 0 && total(n) > xp) n--;
    return { level: n + 1, exact: n + 1, have: xp - total(n), need: 60 + n * 45 };
  }
  const bigTotal = n => (n * (45n * n + 75n)) / 2n;
  function root2(x) { // 정수 제곱근. 답보다 큰 데서 시작해 내려온다
    let a = 1n << BigInt(Math.ceil(x.toString(2).length / 2));
    for (;;) { const b = (a + x / a) / 2n; if (b >= a) return a; a = b; }
  }
  function huge(xp) {
    let n = (root2(5625n + 360n * xp) - 75n) / 90n;
    while (bigTotal(n + 1n) <= xp) n++;
    while (n > 0n && bigTotal(n) > xp) n--;
    return { level: Number(n) + 1, exact: Num.tally(n + 1n), have: Number(xp - bigTotal(n)), need: 60 + Number(n) * 45 };
  }
  const xpFor = target => Num.tally(bigTotal(BigInt(target) - 1n));

  // 레벨로 열리는 어종은 값도 더 나간다. info.boost: 이벤트 배수
  function value(fish, info = {}) {
    const { coin, xp } = info.boost || { coin: 1, xp: 1 };
    if (fish.junk) return { worth: Math.round(fish.price * coin), xp: 0 };
    const kind = kindOf(fish.name), r = DATA.rarity[fish.rarity], ratio = (fish.cm - kind.minCm) / (kind.maxCm - kind.minCm);
    const mut = DATA.mutOf(fish.mut), trait = DATA.traitOf(fish.trait);
    const pay = info.place ? placeOf(info.place).pay : 1;
    const worth = .755 * r.price * pay * (kind.lv ? 1.25 : 1) * Math.max(.4, .85 + .3 * ratio) * DATA.grades[fish.grade].mult * (info.perfect ? 1.15 : 1) * (fish.shiny ? 4 : 1) * (mut ? mut.mult : 1) * (trait ? trait.mult : 1) * coin;
    return { worth: Math.round(worth), xp: Math.round(.915 * r.xp * (pay > 1.2 ? 1.25 : 1) * (fish.grade >= 3 ? 1.5 : 1) * (fish.shiny ? 2 : 1) * (mut ? 2 : 1) * (trait ? trait.xp : 1)) * xp };
  }

  // ---- 장비 ----
  const plusOf = (save, kind, id) => save.plus[`${kind}:${id}`] || 0;
  const PERKS = {
    rod: { 5: '귀한 고기 +5%', 10: '비거리 +10%, 귀한 고기 +10%' },
    reel: { 5: '줄이 더 오래 버틴다', 10: '감는 속도 +10%' }
  };
  const perk = (kind, plus) => (PERKS[kind] && PERKS[kind][plus]) || null;

  function stats(kind, id, plus = 0) {
    const x = itemOf(kind, id), five = plus >= 5, ten = plus >= MAX_PLUS;
    const fix = n => Math.round(n * 1000) / 1000;
    if (kind === 'rod') return { power: fix(x.power * (1 + .03 * plus)), cast: fix(x.cast * (1 + .005 * plus) + (ten ? .1 : 0)), luck: fix(x.luck + (five ? .05 : 0) + (ten ? .1 : 0)) };
    return { speed: fix(x.speed * (1 + .015 * plus) + (ten ? .1 : 0)), drag: fix(x.drag * (1 + .03 * plus) + (five ? .2 : 0)) };
  }

  // 관리자를 끄면 관리자 낚싯대는 저절로 기본 낚싯대가 된다
  function gear(save, admin = false) {
    const forged = kind => {
      const mine = itemOf(kind, save.use[kind]), x = mine.adminOnly && !admin ? DATA.rods[0] : mine, plus = plusOf(save, kind, x.id);
      return { id: x.id, name: x.name, color: x.color, plus, ...stats(kind, x.id, plus), ...(kind === 'rod' ? { haul: x.haul || 1, boost: x.boost || null, tough: !!x.tough, glow: !!x.glow } : {}) };
    };
    return { rod: forged('rod'), reel: forged('reel'), bait: itemOf('bait', save.use.bait), hat: itemOf('hat', save.use.hat), float: itemOf('float', save.use.float) };
  }

  // plus 에서 다음 단계로 가는 값. 끝까지 갔으면 null
  function upgradeCost(kind, id, plus) {
    const x = itemOf(kind, id);
    if (!x || !x.forge || plus >= MAX_PLUS) return null;
    const [first, last] = x.forge;
    return Math.round((first + (last - first) * Math.pow(plus / (MAX_PLUS - 1), 1.5)) / 10) * 10;
  }

  // free: 무한 코인
  function upgrade(save, kind, id, { free = false } = {}) {
    const x = itemOf(kind, id);
    if (!x || !x.forge || !save.own[kind].includes(id)) return 'none';
    const plus = plusOf(save, kind, id), cost = upgradeCost(kind, id, plus);
    if (cost === null) return 'max';
    if (!free) {
      if (save.coins < cost) return 'poor';
      save.coins = Num.minus(save.coins, cost);
    }
    save.plus[`${kind}:${id}`] = plus + 1;
    advance(save, q => (q.type === 'upgrade' ? 1 : 0));
    return 'done';
  }

  // 관리자는 관리자 낚싯대를 쓰고 레벨에 안 막힌다. 무한 코인(free)이면 돈이 안 든다
  function buy(save, kind, id, { admin = false, free = false } = {}) {
    const item = itemOf(kind, id);
    if (!item || (item.adminOnly && !admin)) return 'none';
    if (save.own[kind].includes(id)) { save.use[kind] = id; return 'equipped'; }
    if (!admin && level(save.xp).level < (item.lv || 1)) return 'locked';
    if (!free) {
      if (save.coins < item.price) return 'poor';
      save.coins = Num.minus(save.coins, item.price);
    }
    save.own[kind].push(id);
    save.use[kind] = id;
    return 'bought';
  }

  // 다음에 살 만한 것: 종류마다 가진 것 가운데 제일 좋은 것의 바로 다음 물건
  function advise(save) {
    const lv = level(save.xp).level;
    return ['rod', 'reel', 'bait'].map(kind => {
      const list = DATA[SHOP[kind]].filter(x => !x.adminOnly), x = list[Math.max(...list.map((x, i) => (save.own[kind].includes(x.id) ? i : 0))) + 1];
      return x && { kind, item: x, lack: Num.lack(save.coins, x.price), locked: lv < (x.lv || 1) };
    }).filter(Boolean);
  }

  // 그 레벨이 되면 새로 열리는 것들
  function unlocks(lv) {
    if (lv < 2) return [];
    const out = DATA.places.filter(p => p.lv === lv).map(p => `${p.name} 열림`);
    for (const [kind, list] of Object.entries(SHOP)) for (const x of DATA[list]) if (x.lv === lv) out.push(`상점에 ${x.name} 추가`);
    for (const p of DATA.places) for (const k of DATA.fish[p.id]) {
      if (k.lv === lv) out.push(k.rarity >= 5 ? `${p.name}에 ${DATA.rarity[k.rarity].name} 물고기 등장` : `${p.name}에 ${DATA.rarity[k.rarity].name} 물고기 추가`);
    }
    return out;
  }

  // ---- 과제 ----
  // 레벨이 오르면 보상도 커진다
  const TEMPLATES = [
    (rand, lv) => { const p = any(open(lv), rand), need = 3 + Math.floor(rand() * 3); return { type: 'place', place: p.id, need, reward: need * 30 }; },
    (rand, lv) => {
      const p = any(open(lv), rand), easy = DATA.fish[p.id].filter(k => k.rarity === 1 && !k.when && !k.weather);
      return { type: 'fish', place: p.id, name: any(easy, rand).name, need: 2, reward: 100 };
    },
    rand => { const cm = any([40, 60, 80], rand); return { type: 'size', cm, need: 1, reward: cm * 2 }; },
    () => ({ type: 'rare', need: 1, reward: 150 }),
    () => ({ type: 'perfect', need: 3, reward: 90 }),
    () => ({ type: 'night', need: 3, reward: 120 }),
    () => ({ type: 'dodge', need: 3, reward: 120 }),
    rand => { const rarity = any([2, 2, 3], rand), need = rarity === 2 ? 3 : 2; return { type: 'rarity', rarity, need, reward: rarity === 2 ? 110 : 220 }; },
    () => ({ type: 'big', need: 1, reward: 160 }),
    () => ({ type: 'tease', need: 3, reward: 100 }),
    () => ({ type: 'sell', need: 8, reward: 80 }),
    (rand, lv) => (lv >= 3 ? { type: 'upgrade', need: 1, reward: 100 } : { type: 'any', need: 5, reward: 90 })
  ];
  // 처음 열 마리까지는 지금 당장 할 수 있는 것만
  const EASY = [
    () => ({ type: 'any', need: 4, reward: 70 }),
    rand => ({ type: 'fish', place: 'lake', name: any(['붕어', '블루길', '빙어'], rand), need: 2, reward: 90 }),
    () => ({ type: 'perfect', need: 2, reward: 80 }),
    () => ({ type: 'tease', need: 2, reward: 80 }),
    () => ({ type: 'sell', need: 5, reward: 60 })
  ];
  const any = (list, rand) => list[Math.floor(rand() * list.length)];
  const open = lv => DATA.places.filter(p => p.lv <= lv);

  // 과제를 늘 3개로 채운다(같은 종류는 겹치지 않게)
  function quests(save, rand = Math.random) {
    const lv = Math.min(1e6, level(save.xp).level), list = save.stats.total < 10 ? EASY : TEMPLATES;
    while (save.quests.length < 3) {
      const q = any(list, rand)(rand, lv);
      if (save.quests.some(x => x.type === q.type) || q.type === save.lastQuest) continue;
      save.quests.push(Object.assign(q, { have: 0, reward: Math.round(q.reward * (1 + .2 * (lv - 1)) / 10) * 10 }));
    }
    return save.quests;
  }

  function questText(q) {
    const place = q.place && (placeOf(q.place) || {}).name;
    switch (q.type) {
      case 'any': return `물고기 ${q.need}마리 잡기`;
      case 'place': return `${place}에서 물고기 ${q.need}마리`;
      case 'fish': return `${q.name} ${q.need}마리 (${place})`;
      case 'size': return `${DATA.long(q.cm)} 넘는 물고기 잡기`;
      case 'rare': return '희귀 등급 이상 잡기';
      case 'perfect': return `완벽한 챔질로 ${q.need}마리`;
      case 'night': return `밤에 물고기 ${q.need}마리`;
      case 'dodge': return `점프 ${q.need}번 버티기`;
      case 'rarity': return `${(DATA.rarity[q.rarity] || {}).name} 등급 물고기 ${q.need}마리`;
      case 'big': return '월척 이상 낚기';
      case 'tease': return `찌를 톡톡 흔들어서 ${q.need}마리`;
      case 'sell': return `물고기 ${q.need}마리 팔기`;
      case 'upgrade': return '장비 한 번 강화하기';
      default: return '알 수 없는 과제';
    }
  }

  // 잡았을 때 과제가 몇 칸 차는지
  const FITS = {
    any: () => 1,
    place: (q, fish, info) => info.place === q.place,
    fish: (q, fish) => fish.name === q.name,
    size: (q, fish) => fish.cm >= q.cm,
    rare: (q, fish) => fish.rarity >= 3,
    perfect: (q, fish, info) => info.perfect,
    night: (q, fish, info) => info.band === 'night',
    rarity: (q, fish) => fish.rarity === q.rarity,
    big: (q, fish) => fish.grade >= 3,
    tease: (q, fish) => fish.teased > 0,
    dodge: (q, fish) => fish.dodged || 0
  };

  function advance(save, add) {
    for (const q of save.quests) q.have = Math.min(q.need, q.have + Number(add(q)));
  }

  // 다 한 과제와 새 업적의 보상을 준다. 팔기·강화·대회 우승 뒤에도 불러서 알린다
  function settle(save, rand = Math.random, fish = null) {
    const done = save.quests.filter(q => q.have >= q.need);
    for (const q of done) {
      earn(save, q.reward);
      save.stats.quests++;
      save.quests.splice(save.quests.indexOf(q), 1);
      save.lastQuest = q.type; // 방금 끝낸 과제가 바로 또 나오면 재미없다
      quests(save, rand);
    }
    return { quests: done, achievements: award(save, fish) };
  }

  // ---- 업적 ----
  const known = save => all().filter(k => save.dex[k.name]);
  const found = (save, place, upTo = 6) => DATA.fish[place].filter(k => k.rarity <= upTo && save.dex[k.name]).length;
  const mutsSeen = save => new Set(Object.values(save.dex).flatMap(d => d.muts || []));
  const topPlus = save => Math.max(0, ...Object.values(save.plus));
  const count = key => s => s.stats[key], species = s => known(s).length, tier = r => s => known(s).filter(k => k.rarity >= r).length, lv = s => level(s.xp).level;
  // [지금 얼마나, 얼마가 되면]. 셀 수 없는 것(그 순간의 물고기를 보는 것)은 0 이나 1
  const RULES = {
    first: [count('total'), 1],
    ten: [count('total'), 10],
    fifty: [count('total'), 50],
    twohundred: [count('total'), 200],
    fivehundred: [count('total'), 500],
    thousand: [count('total'), 1000],
    twothousand: [count('total'), 2000],
    rare: [tier(3), 1],
    legend: [tier(5), 1],
    legends: [tier(5), 5],
    meter: [s => Math.max(0, ...known(s).map(k => s.dex[k.name].maxCm)), 100],
    big: [count('big'), 1],
    bigs: [count('big'), 100],
    monster: [(s, f) => (f && f.grade === 4 ? 1 : 0), 1],
    shiny: [count('shiny'), 1],
    shinies: [count('shiny'), 20],
    mutant: [count('mutant'), 1],
    mutants: [s => mutsSeen(s).size, DATA.muts.length],
    perfect: [count('perfect'), 20],
    perfects: [count('perfect'), 300],
    dodge: [count('dodge'), 30],
    dodges: [count('dodge'), 300],
    sailor: [count('boat'), 30],
    owl: [count('night'), 10],
    glacier: [s => found(s, 'glacier'), 1],
    reef: [s => found(s, 'reef'), 1],
    volcano: [s => found(s, 'volcano'), 1],
    blossom: [s => found(s, 'blossom'), 1],
    swamp: [s => found(s, 'swamp'), 1],
    cave: [s => found(s, 'cave'), 1],
    oasis: [s => found(s, 'oasis'), 1],
    temple: [s => found(s, 'temple'), 1],
    wreck: [s => found(s, 'wreck'), 1],
    cloud: [s => found(s, 'cloud'), 1],
    mythic: [tier(6), 1],
    mythics: [tier(6), 7],
    traits: [count('trait'), 50],
    twohundredkinds: [species, 200],
    threehundred: [species, 300],
    market: [count('sold'), 100],
    markets: [count('sold'), 1500],
    forge: [topPlus, 5],
    master: [topPlus, MAX_PLUS],
    forges: [s => Object.values(s.plus).reduce((a, b) => a + b, 0), 40],
    levelten: [lv, 10],
    leveltwenty: [lv, 20],
    levelthirty: [lv, 30],
    half: [species, 20],
    forty: [species, 40],
    sixty: [species, 60],
    hundred: [species, 100],
    ...Object.fromEntries(DATA.places.map(p => ['dex' + p.id, [s => found(s, p.id, 5), DATA.fish[p.id].filter(k => k.rarity < 6).length]])),
    all: [species, all().length],
    winner: [count('wins'), 1]
  };
  // 업적까지 얼마나 왔는지
  function feat(save, id) {
    const [have, need] = RULES[id];
    return { have: Math.min(need, have(save)), need };
  }

  // 새로 달성한 업적을 주고 상금을 더한다
  function award(save, fish) {
    const fresh = DATA.achievements.filter(a => !save.ach.includes(a.id) && RULES[a.id][0](save, fish) >= RULES[a.id][1]);
    for (const a of fresh) { save.ach.push(a.id); earn(save, a.reward); }
    return fresh;
  }

  function earn(save, coins) {
    save.coins = Num.plus(save.coins, coins);
    save.stats.earned += coins;
  }

  // ---- 살림망 ----
  const price = (item, market) => Math.round(item.worth * (market && market.place === item.place ? market.rate : 1));

  function out(save, item, market) {
    const coins = price(item, market);
    save.bag.splice(save.bag.indexOf(item), 1);
    save.stats.sold++;
    earn(save, coins);
    return coins;
  }

  // which: 'all'(잠근 것 빼고 전부) | u(그 한 마리)
  function sell(save, which, market) {
    const list = save.bag.filter(b => (which === 'all' ? !b.lock : b.u === which));
    const coins = list.reduce((sum, b) => sum + out(save, b, market), 0);
    advance(save, q => (q.type === 'sell' ? list.length : 0));
    return { coins, count: list.length };
  }

  // 잠그거나 푼다. 잠긴 상태를 돌려준다
  function lock(save, u) {
    const item = save.bag.find(b => b.u === u);
    if (!item) return false;
    item.lock = !item.lock;
    return item.lock;
  }

  // 낚아 올린 것을 저장에 반영하고, 화면에 알릴 것을 돌려준다.
  // info = { place, band, weather, perfect, boost(이벤트 배수), market(살림망이 넘쳐 팔 때 쓸 시세, 없으면 제값), room(살림망 칸 수) }
  function record(save, fish, info, rand = Math.random) {
    const { worth, xp: base } = value(fish, info);
    if (fish.junk) {
      earn(save, worth);
      return { coins: worth, worth: 0, xp: 0, first: false, best: false, grade: 0, shiny: false, mut: '', trait: '', fresh: false, levelUp: null, unlocks: [], quests: [], achievements: [], sold: null };
    }
    const old = save.dex[fish.name], first = !old, best = !!old && fish.cm > old.maxCm, { stats } = save;
    // 돌연변이는 어종마다 무엇을 봤는지 적어 둔다. mutant: 이 종류의 돌연변이를 처음 봤는지
    const mutant = !!fish.mut && !mutsSeen(save).has(fish.mut), seen = [...new Set([...(old && old.muts || []), fish.mut].filter(Boolean))];
    save.dex[fish.name] = { count: (old ? old.count : 0) + 1, maxCm: Math.max(old ? old.maxCm : 0, fish.cm) };
    if (fish.shiny || (old && old.shiny)) save.dex[fish.name].shiny = true;
    if (seen.length) save.dex[fish.name].muts = seen;
    if (fish.mut) stats.mutant++;
    if (fish.trait) stats.trait++;
    stats.total++;
    if (info.perfect) stats.perfect++;
    if (info.band === 'night') stats.night++;
    if (info.boat) stats.boat++;
    if (fish.grade >= 3) stats.big++;
    if (fish.shiny) stats.shiny++;
    stats.dodge += fish.dodged || 0;

    const xp = base * (first ? 2 : 1), before = level(save.xp).level;
    save.xp = Num.plus(save.xp, xp);
    const { level: after, exact } = level(save.xp), news = [];
    for (let lv = before + 1; lv <= Math.min(after, 1000); lv++) news.push(...unlocks(lv));

    save.bag.push({ u: ++save.lastU, name: fish.name, cm: fish.cm, rarity: fish.rarity, grade: fish.grade, shiny: !!fish.shiny, mut: fish.mut || '', trait: fish.trait || '', perfect: !!info.perfect, place: info.place, worth, lock: false });
    let sold = null;
    if (save.bag.length > (info.room || BAG_MAX)) {
      const cheap = save.bag.filter(b => !b.lock).reduce((a, b) => (price(b, info.market) < price(a, info.market) ? b : a));
      sold = { name: cheap.name, cm: cheap.cm, coins: out(save, cheap, info.market) };
    }
    advance(save, q => (FITS[q.type] ? FITS[q.type](q, fish, info) : 0));
    return {
      coins: 0, worth, xp, first, best, grade: fish.grade, shiny: !!fish.shiny, mut: fish.mut || '', trait: fish.trait || '', fresh: mutant, levelUp: after > before ? exact : null, unlocks: news, sold,
      ...settle(save, rand, fish)
    };
  }

  function daily(save, date) {
    if (save.daily === date) return 0;
    save.daily = date;
    earn(save, 100);
    return 100;
  }

  const Progress = {
    MAX_PLUS, BAG_MAX, level, xpFor, value, unlocks, quests, questText, record, settle, award, feat, found, known, mutsSeen, topPlus, earn, daily, all, kindOf,
    gear, stats, plusOf, perk, upgradeCost, upgrade, advise, buy, price, sell, lock
  };
  if (typeof module !== 'undefined') module.exports = Progress;
  else root.Progress = Progress;
})(this);
