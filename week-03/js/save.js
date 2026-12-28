// 저장: 돈·경험치·도감·장비·강화·살림망·과제. storage 는 localStorage 모양이면 된다.
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const Num = typeof module !== 'undefined' ? require('./num.js') : root.Num;
  const KEY = 'week03.save';
  const Look = typeof module !== 'undefined' ? require('./look.js') : root.Look;
  const { SHOP } = DATA;
  // 예전에는 릴이 낚싯대에 붙어 있었다. 가진 낚싯대만큼 릴도 챙겨 줘야 감는 속도가 줄지 않는다
  const OLD_REEL = {
    carbon: 'light', swift: 'marine', long: 'light', pro: 'marine', clover: 'marine', merchant: 'marine', scholar: 'marine',
    legend: 'golden', abyss: 'golden', frost: 'golden', solar: 'golden', galaxy: 'golden'
  };

  const blank = () => ({
    v: 3, coins: 0, xp: 0, dex: {},
    // 값이 0 인 옷은 처음부터 갖고 있다
    own: { rod: ['bamboo'], reel: ['basic'], bait: ['worm'], float: ['red'], ...Object.fromEntries(DATA.wear.map(kind => [kind, DATA[SHOP[kind]].filter(x => !x.price).map(x => x.id)])) },
    use: { rod: 'bamboo', reel: 'basic', bait: 'worm', float: 'red', ...Object.fromEntries(DATA.wear.map(kind => [kind, DATA[SHOP[kind]][0].id])) },
    style: null, hue: {}, // 몸·얼굴·머리와 입은 옷 색 (look.js, 아직 안 골랐으면 비어 있다), 옷마다 고른 색
    plus: {}, bag: [], lastU: 0, quests: [], lastQuest: '', ach: [],
    stats: { total: 0, perfect: 0, earned: 0, wins: 0, night: 0, sold: 0, dodge: 0, big: 0, shiny: 0, mutant: 0, trait: 0, boat: 0, quests: 0 }, daily: '',
    guide: { learned: false, goal: '' } // 첫 낚시 안내를 마쳤는지, 지금 할 일이 무엇인지 (guide.js)
  });
  const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const count = x => (Number.isFinite(x) && x >= 0 ? x : 0);
  const money = x => { const n = Num.tally(typeof x === 'number' ? Math.floor(count(x)) : x); return n === null ? 0 : n; }; // 아주 큰 수는 글자로 담겨 있다
  const known = (list, id) => (list.some(x => x.id === id) ? id : '');
  const within = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

  function bagItem(b) {
    const kind = isObj(b) && DATA.kindOf(b.name);
    if (!kind || !within(b.u, 1, Infinity) || !Number.isFinite(b.cm) || !within(b.grade, 0, 4) || !DATA.places.some(p => p.id === b.place)) return null;
    return { u: b.u, name: kind.name, cm: b.cm, rarity: kind.rarity, grade: b.grade, shiny: !!b.shiny, mut: known(DATA.muts, b.mut), trait: known(DATA.traits, b.trait), perfect: !!b.perfect, place: b.place, worth: count(b.worth), lock: !!b.lock };
  }

  function questOk(q) {
    return isObj(q) && typeof q.type === 'string' && q.need > 0 && q.reward > 0 && Number.isFinite(q.have) && q.have >= 0
      && (!['place', 'fish'].includes(q.type) || DATA.places.some(p => p.id === q.place)) && (q.type !== 'fish' || !!DATA.kindOf(q.name));
  }

  function load(storage) {
    const s = blank();
    let raw;
    try { raw = JSON.parse(storage.getItem(KEY)); } catch (e) { return s; }
    if (!isObj(raw)) return s;
    // 예전 저장에도 도감은 있었다
    if (isObj(raw.dex)) {
      for (const [was, d] of Object.entries(raw.dex)) {
        const name = Object.hasOwn(DATA.renamed, was) ? DATA.renamed[was] : was;
        if (name === '__proto__' || !isObj(d) || !Number.isFinite(d.count) || !Number.isFinite(d.maxCm)) continue;
        s.dex[name] = { count: d.count, maxCm: d.maxCm };
        if (d.shiny) s.dex[name].shiny = true;
        const muts = Array.isArray(d.muts) ? [...new Set(d.muts)].filter(id => DATA.mutOf(id)) : [];
        if (muts.length) s.dex[name].muts = muts;
      }
    }
    if (raw.v !== 2 && raw.v !== 3) return s;
    s.coins = money(raw.coins);
    s.xp = money(raw.xp);
    for (const kind of Object.keys(SHOP)) {
      const known = id => DATA[SHOP[kind]].some(x => x.id === id);
      if (isObj(raw.own) && Array.isArray(raw.own[kind]))
        for (const id of raw.own[kind]) if (known(id) && !s.own[kind].includes(id)) s.own[kind].push(id);
      if (isObj(raw.use) && s.own[kind].includes(raw.use[kind])) s.use[kind] = raw.use[kind];
    }
    if (isObj(raw.style)) s.style = Look.tidy(raw.style);
    if (isObj(raw.hue)) for (const kind of DATA.wear) for (const id of s.own[kind]) if (within(raw.hue[`${kind}:${id}`], 1, 98)) s.hue[`${kind}:${id}`] = raw.hue[`${kind}:${id}`];
    if (raw.v === 2) {
      s.own.reel = [...new Set(s.own.rod.map(id => OLD_REEL[id] || 'basic'))];
      s.use.reel = OLD_REEL[s.use.rod] || 'basic';
    }
    if (isObj(raw.plus)) {
      for (const kind of ['rod', 'reel']) for (const id of s.own[kind])
        if (within(raw.plus[`${kind}:${id}`], 1, DATA.MAX_PLUS)) s.plus[`${kind}:${id}`] = raw.plus[`${kind}:${id}`];
    }
    if (Array.isArray(raw.bag)) {
      for (const b of raw.bag.map(bagItem)) if (b && s.bag.length < DATA.BAG_HUGE && !s.bag.some(x => x.u === b.u)) s.bag.push(b);
    }
    s.lastU = Math.max(Math.floor(count(raw.lastU)), ...s.bag.map(b => b.u), 0);
    if (Array.isArray(raw.quests)) s.quests = raw.quests.filter(questOk).slice(0, 3).map(q => (q.name ? { ...q, name: DATA.kindOf(q.name).name } : q));
    if (typeof raw.lastQuest === 'string') s.lastQuest = raw.lastQuest;
    if (Array.isArray(raw.ach)) s.ach = [...new Set(raw.ach)].filter(id => DATA.achievements.some(a => a.id === id));
    if (isObj(raw.stats)) for (const k of Object.keys(s.stats)) s.stats[k] = count(raw.stats[k]);
    if (typeof raw.daily === 'string') s.daily = raw.daily;
    // 안내가 생기기 전부터 하던 사람은 이미 할 줄 안다
    s.guide.learned = isObj(raw.guide) ? !!raw.guide.learned : s.stats.total > 0;
    if (isObj(raw.guide) && typeof raw.guide.goal === 'string') s.guide.goal = raw.guide.goal;
    return s;
  }

  function write(storage, state) {
    try { storage.setItem(KEY, JSON.stringify(state, Num.pack)); } catch (e) { /* 저장이 막힌 브라우저: 이번 판만 유지 */ }
  }

  const Save = { KEY, blank, load, write };
  if (typeof module !== 'undefined') module.exports = Save;
  else root.Save = Save;
})(this);
