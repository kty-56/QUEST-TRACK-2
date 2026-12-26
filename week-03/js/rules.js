// 말싸움 계산 (화면과 무관 — Node 테스트에서도 불러온다)
(function (root) {
  'use strict';
  const TIERS = ['F','E','D','C','B','A','S','SS','SSS','SSR','R','RR','RRR','Y'];
  const MAX_TURNS = 8;
  const TIME_LIMIT = 40;
  const TIMEOUT_DAMAGE = 15;

  function newBattle(npcTier) {
    return { npcTier, me: 100, foe: 100, turn: 0, used: [], result: null, busy: false };
  }

  const score = x => Math.min(10, Math.max(0, Math.round(Number(x)) || 0));
  const points = s => score(s && s.logic) + score(s && s.drip);
  // 공백·문장부호를 빼고 비교한다
  const normalize = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') || String(s).trim();

  function judgeEnd(b) {
    if (b.foe <= 0) b.result = 'win';
    else if (b.me <= 0) b.result = 'lose';
    else if (b.turn >= MAX_TURNS) b.result = b.me > b.foe ? 'win' : b.me < b.foe ? 'lose' : 'draw';
  }

  function playTurn(b, line, verdict) {
    if (b.result) return { toFoe: 0, toMe: 0 };
    const key = normalize(line);
    const toFoe = b.used.includes(key) ? 0 : points(verdict.player);
    b.used.push(key);
    b.turn++;
    b.foe = Math.max(0, b.foe - toFoe);
    let toMe = 0;
    if (b.foe > 0) {
      toMe = Math.round(points(verdict.reply) * (0.4 + 0.25 * b.npcTier / (TIERS.length - 1)));
      b.me = Math.max(0, b.me - toMe);
    }
    judgeEnd(b);
    return { toFoe, toMe };
  }

  function timeout(b) {
    if (b.result) return { toMe: 0 };
    b.turn++;
    b.me = Math.max(0, b.me - TIMEOUT_DAMAGE);
    judgeEnd(b);
    return { toMe: TIMEOUT_DAMAGE };
  }

  // 무티어는 -1
  const nextTier = (myTier, b) => (b.result === 'win' && b.npcTier > myTier ? b.npcTier : myTier);

  const Rules = { TIERS, MAX_TURNS, TIME_LIMIT, newBattle, playTurn, timeout, nextTier };
  if (typeof module !== 'undefined') module.exports = Rules;
  else root.Rules = Rules;
})(this);
