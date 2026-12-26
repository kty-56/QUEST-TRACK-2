// 저장: 돈·경험치·도감·장비·과제. storage 는 localStorage 모양이면 된다.
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const KEY = 'week03.save';
  const SHOP = { rod: 'rods', bait: 'baits', hat: 'hats', float: 'floats' };

  const blank = () => ({
    v: 2, coins: 0, xp: 0, dex: {},
    own: { rod: ['bamboo'], bait: ['worm'], hat: ['none'], float: ['red'] },
    use: { rod: 'bamboo', bait: 'worm', hat: 'none', float: 'red' },
    quests: [], ach: [], stats: { total: 0, perfect: 0, earned: 0, wins: 0, night: 0 }, daily: ''
  });
  const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const count = x => (Number.isFinite(x) && x >= 0 ? x : 0);

  function load(storage) {
    const s = blank();
    let raw;
    try { raw = JSON.parse(storage.getItem(KEY)); } catch (e) { return s; }
    if (!isObj(raw)) return s;
    // 예전 저장에도 도감은 있었다
    if (isObj(raw.dex)) {
      for (const [name, d] of Object.entries(raw.dex))
        if (d && Number.isFinite(d.count) && Number.isFinite(d.maxCm)) s.dex[name] = { count: d.count, maxCm: d.maxCm };
    }
    if (raw.v !== 2) return s;
    s.coins = count(raw.coins);
    s.xp = count(raw.xp);
    for (const kind of Object.keys(SHOP)) {
      const known = id => DATA[SHOP[kind]].some(x => x.id === id);
      if (isObj(raw.own) && Array.isArray(raw.own[kind]))
        for (const id of raw.own[kind]) if (known(id) && !s.own[kind].includes(id)) s.own[kind].push(id);
      if (isObj(raw.use) && s.own[kind].includes(raw.use[kind])) s.use[kind] = raw.use[kind];
    }
    if (Array.isArray(raw.quests))
      s.quests = raw.quests.filter(q => isObj(q) && typeof q.type === 'string' && q.need > 0 && q.reward > 0).slice(0, 3);
    if (Array.isArray(raw.ach)) s.ach = raw.ach.filter(id => DATA.achievements.some(a => a.id === id));
    if (isObj(raw.stats)) for (const k of Object.keys(s.stats)) s.stats[k] = count(raw.stats[k]);
    if (typeof raw.daily === 'string') s.daily = raw.daily;
    return s;
  }

  function write(storage, state) {
    try { storage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 저장이 막힌 브라우저: 이번 판만 유지 */ }
  }

  const Save = { KEY, blank, load, write };
  if (typeof module !== 'undefined') module.exports = Save;
  else root.Save = Save;
})(this);
