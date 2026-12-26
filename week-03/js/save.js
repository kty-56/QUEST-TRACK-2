// 티어·도감 저장. storage 는 localStorage 모양이면 된다.
(function (root) {
  'use strict';
  const KEY = 'week03.save';
  const blank = () => ({ tier: -1, dex: {}, beaten: [] });
  const isTier = t => Number.isInteger(t) && t >= 0 && t <= 13;
  const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);

  function load(storage) {
    const s = blank();
    let raw;
    try { raw = JSON.parse(storage.getItem(KEY)); } catch (e) { return s; }
    if (!isObj(raw)) return s;
    if (isTier(raw.tier)) s.tier = raw.tier;
    if (isObj(raw.dex)) {
      for (const [name, d] of Object.entries(raw.dex))
        if (d && Number.isFinite(d.count) && Number.isFinite(d.maxCm)) s.dex[name] = { count: d.count, maxCm: d.maxCm };
    }
    if (Array.isArray(raw.beaten)) s.beaten = raw.beaten.filter(isTier);
    return s;
  }

  function write(storage, state) {
    try { storage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 저장이 막힌 브라우저: 이번 판만 유지 */ }
  }

  function addFish(state, fish) {
    const d = state.dex[fish.name] || { count: 0, maxCm: 0 };
    state.dex[fish.name] = { count: d.count + 1, maxCm: Math.max(d.maxCm, fish.cm) };
  }

  function biggest(state) {
    let best = null;
    for (const [name, d] of Object.entries(state.dex))
      if (!best || d.maxCm > best.cm) best = { name, cm: d.maxCm };
    return best;
  }

  const Save = { KEY, load, write, addFish, biggest };
  if (typeof module !== 'undefined') module.exports = Save;
  else root.Save = Save;
})(this);
