// node chess-game/tests/fuzz.test.js [판 수]  — 무작위 대국으로 판 상태가 어긋나지 않는지 검사
const { createChessEngine } = require('../js/engine.js');
const V1 = require('./engine-v1.js').createChessEngine();
const E = createChessEngine(), F = createChessEngine();
const N = +process.argv[2] || 60; let bad = 0, pos = 0, checks = 0;
let sd = 7; const rnd = n => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return (sd >> 8) % n; };
const die = (w, x) => { if (bad++ < 8) console.log('FAIL', w, E.getFen(), x || ''); };
const evalKey = e => e.hashState().split(',').slice(0, 7).join();
let pool = [];
for (let g = 0; g < N; g++) {
  E.setFen(E.START);
  for (let i = 0; i < 160 && !E.result(); i++) {
    const fen = E.getFen(), st = E.hashState(), l = E.legal(); pos++;
    // 예전 엔진(독립 구현)과 합법 수 목록이 같은가
    V1.setFen(fen); const a = l.map(E.uci).sort().join(), b = V1.legal().map(V1.uci).sort().join(); if (a !== b) die('합법 수 목록', a + ' / ' + b);
    // 차례대로 쌓은 해시·평가가 처음부터 계산한 것과 같은가
    F.setFen(fen); if (evalKey(F) !== evalKey(E)) die('증분 해시/평가');
    if (E.inCheck() !== E.attacked(E.kingSq(E.side()), E.side() ^ 1)) die('체크 상태');
    for (const m of l) {
      if (!E.pseudo(m)) die('pseudo 거절', E.uci(m));
      const gc = E.givesCheck(m); E.make(m); const c = E.inCheck(); if (c !== E.attacked(E.kingSq(E.side()), E.side() ^ 1)) die('둔 뒤 체크', E.uci(m)); E.undo();
      if (c && !gc) die('givesCheck 놓침', E.uci(m)); if (gc && !c && !E.isCastle(m) && !E.isEp(m) && !E.PROMO(m)) die('givesCheck 헛것', E.uci(m)); checks += c;
      E.see(m);
    }
    if (E.hashState().split(',').slice(0, 12).join() !== st.split(',').slice(0, 12).join() || E.getFen() !== fen) die('되돌리기');
    // 다른 판의 수(해시 충돌 흉내)를 pseudo 가 거르는가: 통과했다면 실제 수 목록에 있어야 한다
    for (const m of pool) if (E.pseudo(m)) { const ok = E.make(m); if (ok) { E.undo(); if (!l.includes(m)) die('pseudo 통과한 가짜 수', E.uci(m)); } }
    pool = pool.concat(l).slice(-150);
    E.make(l[rnd(l.length)]);
  }
}
// 평가가 흑백 대칭인가: 판을 뒤집고 색을 바꿔도 같은 점수
const sw = t => t.replace(/[a-z]/gi, c => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
const flip = f => { const a = f.split(' '); return [a[0].split('/').reverse().map(sw).join('/'), a[1] === 'w' ? 'b' : 'w', a[2] === '-' ? '-' : sw(a[2]), a[3] === '-' ? '-' : a[3][0] + (9 - +a[3][1]), a[4], a[5]].join(' '); };
for (let g = 0; g < N; g++) { E.setFen(E.START); for (let i = 0; i < 200 && !E.result(); i++) { const l = E.legal(); E.make(l[rnd(l.length)]); const f = E.getFen(), a = E.evaluate(); E.setFen(flip(f)); const b = E.evaluate(); E.setFen(f); if (Math.abs(a - b) > 1) die('평가 대칭', a + ' / ' + b); } }
// 교환 평가: 답을 아는 판
for (const [fen, s, want] of [['1k1r4/1pp4p/p7/4p3/8/P5P1/1PP4P/2K1R3 w - - 0 1', 'Rxe5', 100], ['1k1r3q/1ppn3p/p4b2/4p3/8/P2N2P1/1PP1R1BP/2K1Q3 w - - 0 1', 'Nxe5', -220],
  ['4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'exd5', 100], ['3rk3/8/8/3p4/8/8/8/3QK3 w - - 0 1', 'Qxd5', 100 - 950], ['4k3/8/4r3/8/8/8/4R3/4K3 w - - 0 1', 'Rxe6+', 500], ['4k3/4p3/3r4/8/8/B7/8/4K3 w - - 0 1', 'Bxd6', 170]]) {
  E.setFen(fen); const v = E.see(E.parseSan(s)); if (v !== want) { bad++; console.log('FAIL see', s, v, '!=', want); }
}
console.log(`${pos}개 판, 체크 ${checks}번 ` + (bad ? bad + '개 실패' : '모두 통과')); process.exit(bad ? 1 : 0);
