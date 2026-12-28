// 자체 대국으로 평가 조정용 자료 만들기: node gen-data.js 출력파일 초 씨앗 노드수
const [,, out, sec, seed, nn] = process.argv, fs = require('fs'), { createChessEngine } = require('../../js/engine.js');
const E = createChessEngine(); E.warm(); const { CHESS_BOOK } = require('../../js/book.js'), L = CHESS_BOOK.map(l => l.split('|')[1].split(' '));
let sd = +seed * 7919; const rnd = n => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return (sd >> 8) % n; };
const t0 = Date.now(); let g = 0, p = 0;
while (Date.now() - t0 < sec * 1000) {
  E.clearHash(); E.setFen(E.START); const mv = [], rec = [];
  const l = L[rnd(L.length)]; for (const s of l.slice(0, rnd(9))) { const m = E.parseSan(s); E.make(m); mv.push(m); }
  for (let i = 0; i < 4; i++) { const q = E.legal(); if (!q.length) break; let m, k = 0; do { m = q[rnd(q.length)]; } while (E.see(m) < -50 && k++ < 20); E.make(m); mv.push(m); }
  let r = null, hi = 0;
  while (!(r = E.result()) && mv.length < 260) {
    const x = E.think({ ms: 2000, nodes: +nn }), cp = E.side() ? -x.score : x.score;
    if (mv.length < 12 && Math.abs(cp) > 350) break;
    if (!E.inCheck() && !E.CAP(x.move) && !E.PROMO(x.move) && Math.abs(cp) < 2500) rec.push(E.getFen() + '|' + cp);
    hi = Math.abs(cp) > 1200 ? hi + 1 : 0; if (hi > 5) { r = { winner: cp > 0 ? 0 : 1 }; break; }
    E.make(x.move); mv.push(x.move);
  }
  if (!r && mv.length < 260) continue;
  const w = !r || r.winner < 0 ? 0.5 : r.winner ? 0 : 1; g++; p += rec.length;
  fs.appendFileSync(out, rec.map(x => x + '|' + w + '\n').join(''));
}
console.log(g + '판', p + '자리');
