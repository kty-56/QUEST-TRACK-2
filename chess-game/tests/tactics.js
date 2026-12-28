// 전술·전략 문제집: node chess-game/tests/tactics.js [한 문제 ms] — 예전 엔진과 나란히 푼다
const { Worker, isMainThread, parentPort } = require('worker_threads'), path = require('path');
const WAC = `2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - -;Qg6
8/7p/5k2/5p2/p1p2P2/Pr1pPK2/1P1R3P/8 b - -;Rxb2
5rk1/1ppb3p/p1pb4/6q1/3P1p1r/2P1R2P/PP1BQ1P1/5RKN w - -;Rg3
r1bq2rk/pp3pbp/2p1p1pQ/7P/3P4/2PB1N2/PP3PPR/2KR4 w - -;Qxh7+
5k2/6pp/p1qN4/1p1p4/3P4/2PKP2Q/PP3r2/3R4 b - -;Qc4+
7k/p7/1R5K/6r1/6p1/6P1/8/8 w - -;Rb7
rnbqkb1r/pppp1ppp/8/4P3/6n1/7P/PPPNPPP1/R1BQKBNR b KQkq -;Ne3
r4q1k/p2bR1rp/2p2Q1N/5p2/5p2/2P5/PP3PPP/R5K1 w - -;Rf7
3q1rk1/p4pp1/2pb3p/3p4/6Pr/1PNQ4/P1PB1PP1/4RRK1 b - -;Bh2+
2br2k1/2q3rn/p2NppQ1/2p1P3/Pp5R/4P3/1P3PPP/3R2K1 w - -;Rxh7
r1b1kb1r/3q1ppp/pBp1pn2/8/Np3P2/5B2/PPP3PP/R2Q1RK1 w kq -;Bxc6
4k1r1/2p3r1/1pR1p3/3pP2p/3P2qP/P4N2/1PQ4P/5R1K b - -;Qxf3+
5rk1/pp4p1/2n1p2p/2Npq3/2p5/6P1/P3P1BP/R4Q1K w - -;Qxf8+
r2rb1k1/pp1q1p1p/2n1p1p1/2bp4/5P2/PP1BPR1Q/1BPN2PP/R5K1 w - -;Qxh7+
1R6/1brk2p1/4p2p/p1P1Pp2/P7/6P1/1P4P1/2R3K1 w - -;Rxb7
r4rk1/ppp2ppp/2n5/2bqp3/8/P2PB3/1PP1NPPP/R2Q1RK1 w - -;Nc3
1k5r/pppbn1pp/4q1r1/1P3p2/2NPp3/1QP5/P4PPP/R1B1R1K1 w - -;Ne5
R7/P4k2/8/8/8/8/r7/6K1 w - -;Rh8
r1b2rk1/ppbn1ppp/4p3/1QP4q/3P4/N4N2/5PPP/R1B2RK1 w - -;c6
r2qkb1r/1ppb1ppp/p7/4p3/P1Q1P3/2P5/5PPP/R1B2KNR b kq -;Bb5`;
const BK = `1k1r4/pp1b1R2/3q2pp/4p3/2B5/4Q3/PPP2B2/2K5 b - -;Qd1+
3r1k2/4npp1/1ppr3p/p6P/P2PPPP1/1NR5/5K2/2R5 w - -;d5
2q1rr1k/3bbnnp/p2p1pp1/2pPp3/PpP1P1P1/1P2BNNP/2BQ1PRK/7R b - -;f5
rnbqkb1r/p3pppp/1p6/2ppP3/3N4/2P5/PPP1QPPP/R1B1KB1R w KQkq -;e6
r1b2rk1/2q1b1pp/p2ppn2/1p6/3QP3/1BN1B3/PPP3PP/R4RK1 w - -;Nd5 a4
2r3k1/pppR1pp1/4p3/4P1P1/5P2/1P4K1/P1P5/8 w - -;g6
1nk1r1r1/pp2n1pp/4p3/q2pPp1N/b1pP1P2/B1P2R2/2P1B1PP/R2Q2K1 w - -;Nf6
4b3/p3kp2/6p1/3pP2p/2pP1P2/4K1P1/P3N2P/8 w - -;f5
2kr1bnr/pbpq4/2n1pp2/3p3p/3P1P1B/2N2N1Q/PPP3PP/2KR1B1R w - -;f5
3rr1k1/pp3pp1/1qn2np1/8/3p4/PP1R1P2/2P1NQPP/R1B3K1 b - -;Ne5
2r1nrk1/p2q1ppp/bp1p4/n1pPp3/P1P1P3/2PBB1N1/4QPPP/R4RK1 w - -;f4
r3r1k1/ppqb1ppp/8/4p1NQ/8/2P5/PP3PPP/R3R1K1 b - -;Bf5
r2q1rk1/4bppp/p2p4/2pP4/3pP3/3Q4/PP1B1PPP/R3R1K1 w - -;b4
rnb2r1k/pp2p2p/2pp2p1/q2P1p2/8/1Pb2NP1/PB2PPBP/R2Q1RK1 w - -;Qd2 Qe1
2r3k1/1p2q1pp/2b1pr2/p1pp4/6Q1/1P1PP1R1/P1PN2PP/5RK1 w - -;Qxg7+
r1bqkb1r/4npp1/p1p4p/1p1pP1B1/8/1B6/PPPN1PPP/R2Q1RK1 w kq -;Ne4
r2q1rk1/1ppnbppp/p2p1nb1/3Pp3/2P1P1P1/2N2N1P/PPB1QP2/R1B2RK1 b - -;h5
r1bq1rk1/pp2ppbp/2np2p1/2n5/P3PP2/N1P2N2/1PB3PP/R1B1QRK1 b - -;Nb3
3rr3/2pq2pk/p2p1pnp/8/2QBPP2/1P6/P5PP/4RRK1 b - -;Rxe4
r4k2/pb2bp1r/1p1qp2p/3pNp2/3P1P2/2N3P1/PPP1Q2P/2KRR3 w - -;g4
3rn2k/ppb2rpp/2ppqp2/5N2/2P1P3/1P5Q/PB3PPP/3RR1K1 w - -;Nh6
2r2rk1/1bqnbpp1/1p1ppn1p/pP6/N1P1P3/P2B1N1P/1B2QPP1/R2R2K1 b - -;Bxe4
r1bqk2r/pp2bppp/2p5/3pP3/P2Q1P2/2N1B3/1PP3PP/R4RK1 b kq -;f6
r2qnrnk/p2b2b1/1p1p2pp/2pPpp2/1PP1P3/PRNBB3/3QNPPP/5RK1 w - -;f4`;
const all = [...WAC.split('\n').map((l, i) => ['WAC' + (i + 1), l]), ...BK.split('\n').map((l, i) => ['BK' + (i + 1), l])];
if (!isMainThread) {
  const mk = f => require(path.join(__dirname, f)).createChessEngine(), N = mk('../js/engine.js'), O = mk('./engine-v1.js'); Object.assign(N.CFG, JSON.parse(process.argv[3] || '{}')); N.warm(); O.analyze(0, 200);
  parentPort.on('message', ({ i, ms }) => {
    const [name, l] = all[i], [fen, bm] = l.split(';'), good = m => bm.split(' ').map(s => N.parseSan(s)).includes(m);
    N.setFen(fen); const st = N.getFen(); N.clearHash(); const r = N.think({ ms }), okN = good(r.move), s = N.san(r.move), clean = N.getFen() === st;
    O.setFen(fen); const L = O.LEVELS[4]; L.ms = ms; const b = process.argv[4] ? 0 : O.botMove(4);
    parentPort.postMessage({ i, name, okN, okO: good(b), s, bm, d: r.depth, sc: r.score, nps: r.nps, clean });
  });
  parentPort.postMessage(null);
} else {
  const ms = +process.argv[2] || 1000; let next = 0, res = []; const T = 2; require('os').setPriority(10);
  for (let k = 0; k < T; k++) { const w = new Worker(__filename, { argv: process.argv.slice(2) }); w.on('message', r => {
    if (r) res.push(r); if (next < all.length) return w.postMessage({ i: next++, ms });
    w.terminate(); if (res.length === all.length && !res.done) { res.done = 1; res.sort((a, b) => a.i - b.i);
      const c = (p, k) => res.filter(x => x.name.startsWith(p) && x[k]).length;
      if (!process.argv[4]) res.filter(x => !x.okN).forEach(x => console.log('틀림', x.name, '둔 수', x.s, '정답', x.bm, '깊이', x.d, '점수', x.sc));
      console.log(`한 문제 ${ms}ms  WAC 20문제: 새 ${c('WAC', 'okN')} / 예전 ${c('WAC', 'okO')}   BK 24문제: 새 ${c('BK', 'okN')} / 예전 ${c('BK', 'okO')}`);
      if (res.some(x => !x.clean)) { console.log('FAIL 탐색 뒤 판이 바뀜'); process.exit(1); } }
  }); }
}
