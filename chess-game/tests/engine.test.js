// node chess-game/tests/engine.test.js
// node chess-game/tests/engine.test.js match 3 4   → 4단계와 3단계가 4판 (창을 여러 개 띄워 동시에 돌리면 빠르다)
const { createChessEngine } = require('../js/engine.js');
const { buildChessBook } = require('../js/book.js');
const E = createChessEngine();
let fail = 0;
const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + x)); if (!c) fail++; };

if (process.argv[2] !== 'match') {
// 1. 규칙: 알려진 perft 값과 비교
for (const [n, fen, d, want] of [
  ['시작판', E.START, 4, 197281],
  ['캐슬링·핀(kiwipete)', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['앙파상', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['승진', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['복합', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]
]) { E.setFen(fen); const h = E.hashState(), v = E.perft(d); ok('perft ' + n, v === want && h === E.hashState(), v + ' != ' + want); }

// 2. 게임 끝
const play = s => { E.setFen(E.START); for (const x of s.split(' ')) { const m = E.parseSan(x); if (!m) throw Error(x); E.make(m); } };
play('f3 e5 g4 Qh4'); ok('체크메이트', E.result()?.type === 'checkmate' && E.result().winner === 1);
play('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'); ok('3회 반복', E.result()?.type === 'threefold');
play('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1'); ok('2회 반복은 계속', E.result() === null);
for (const [n, fen, t] of [['스테일메이트', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'stalemate'], ['킹+나이트', '7k/8/6K1/8/8/8/8/6N1 b - - 0 1', 'insufficient'],
  ['킹+룩은 계속', '7k/8/8/8/8/8/8/K5R1 w - - 0 1', undefined], ['킹+폰은 계속', '7k/8/8/8/8/8/P7/K7 w - - 0 1', undefined],
  ['나이트 둘은 계속', '7k/8/8/8/8/8/8/K4NN1 w - - 0 1', undefined], ['50수', '7k/8/8/8/8/8/8/K5R1 w - - 100 90', 'fifty']]) { E.setFen(fen); ok(n, E.result()?.type === t, E.result()?.type); }

// 3. 오프닝 책
let book; try { book = buildChessBook(E); } catch (e) { ok(e.message, false); }
ok('오프닝 책 판 ' + (book && book.size) + '개', book && book.size > 300);

// 4. 수 등급
const kind = (fen, s, ms = 900) => { E.setFen(fen); const m = E.parseSan(s); if (!m) return 'no move'; const r = E.analyze(m, ms), c = E.classify(m, r, -1); console.log('     ', s, c.kind, 'd' + r.depth, 'best', E.san(r.best), r.bestScore, 'played', r.playedScore, '2nd', r.secondScore); return c.kind; };
const is = (n, k, ...w) => ok(n + ' → ' + k, w.includes(k), 'want ' + w);
is('나이트 헌납', kind('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'Nxe5'), 'mistake', 'blunder');
is('메이트 당하는 수', kind('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'g4'), 'blunder');
is('퀸을 공짜로 줌', kind('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qg4'), 'blunder', 'mistake');
is('퀸 희생 Qg8+', kind('r4r1k/6pp/7N/8/2Q5/8/1q4PP/6K1 w - - 0 1', 'Qg8+'), 'brilliant');
is('오페라 게임 Qb8+', kind('4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1', 'Qb8+'), 'brilliant');
is('레갈 메이트 Nxe5', kind('rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', 'Nxe5'), 'brilliant');
is('평범한 되잡기는 !가 아님', kind('r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4', 'dxc6'), 'best', 'excellent', 'good');
is('나이트 포크 Nc7+', kind('r3k2r/pp3ppp/8/3N4/8/8/PP3PPP/3q1RK1 w kq - 0 1', 'Nc7+'), 'best', 'great', 'good', 'excellent', 'blunder', 'mistake');
is('유일한 수', kind('k5r1/8/8/8/8/8/8/1r5K w - - 0 1', 'Kh2'), 'forced');
is('조용한 전개', kind('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 3', 'Nf6'), 'best', 'excellent', 'good');

}
// 5. 난이도 순서: 위 단계가 아래 단계를 이기는지 (match 를 붙였을 때만)
if (process.argv[2] === 'match') {
  E.LEVELS[3].ms = 100; E.LEVELS[4].ms = 350; // 시험용으로 비율만 유지
  for (const lo of process.argv[3] ? [process.argv[3] - 1] : [0, 1, 2, 3]) {
    let s = 0; const N = +process.argv[4] || 4;
    for (let g = 0; g < N; g++) {
      const ms = []; E.setFen(E.START); let r = null;
      for (let i = 0; i < 4; i++) { const l = E.legal(); const m = l[Math.random() * l.length | 0]; E.make(m); ms.push(m); }
      while (!(r = E.result()) && ms.length < 160) { const m = E.botMove((ms.length + g) % 2 ? lo : lo + 1); E.make(m); ms.push(m); }
      s += !r || r.winner < 0 ? 0.5 : (r.winner + g) % 2 ? 0 : 1;
    }
    console.log(`     ${lo + 2}단계 : ${lo + 1}단계 = ${s} : ${N - s}`);
    if (N > 2) ok(`난이도 ${lo + 2} > ${lo + 1}`, s > N / 2, s);
  }
}
console.log(fail ? `\n${fail}개 실패` : '\n모두 통과'); process.exit(fail ? 1 : 0);
