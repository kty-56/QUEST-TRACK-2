// node chess-game/tests/stability.test.js — 규칙 세부, 시간 제한, 해시, 종반, 난이도 정보
const { createChessEngine } = require('../js/engine.js'), E = createChessEngine(); E.warm();
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fail++; };
const can = (fen, u) => { E.setFen(fen); return E.legal().some(m => E.uci(m) === u); };
const C = 'r3k2r/8/8/8/8/8/8/R3K2R';
ok('캐슬링 네 방향', can(C + ' w KQkq -', 'e1g1') && can(C + ' w KQkq -', 'e1c1') && can(C + ' b KQkq -', 'e8g8') && can(C + ' b KQkq -', 'e8c8'));
ok('권리가 없으면 캐슬링 불가', !can(C + ' w kq -', 'e1g1') && !can(C + ' w kq -', 'e1c1'));
ok('체크 중 캐슬링 불가', !can('4k3/8/8/8/4r3/8/8/R3K2R w KQ -', 'e1g1'));
ok('공격받는 칸을 지나는 캐슬링 불가', !can('4k3/8/8/8/5r2/8/8/R3K2R w KQ -', 'e1g1') && can('4k3/8/8/8/5r2/8/8/R3K2R w KQ -', 'e1c1'));
ok('도착 칸이 공격받으면 불가', !can('4k3/8/8/8/6r1/8/8/R3K2R w KQ -', 'e1g1'));
ok('b1만 공격받는 건 괜찮음', can('4k3/8/8/8/1r6/8/8/R3K2R w KQ -', 'e1c1'));
ok('룩이 없으면 캐슬링 불가', !can('4k3/8/8/8/8/8/8/R3K3 w KQ -', 'e1g1'));
E.setFen(C + ' w KQkq -'); E.make(E.parseSan('Rxh8+')); ok('룩이 잡히면 권리도 사라짐', E.getFen().split(' ')[2] === 'Qq', E.getFen());
ok('앙파상은 바로 다음 수에만', (() => { E.setFen('4k3/3p4/8/4P3/8/8/8/4K3 b - -'); E.make(E.parseSan('d5')); const a = !!E.parseSan('exd6'); E.make(E.parseSan('Kd2')); E.make(E.parseSan('Kd7')); return a && !E.parseSan('exd6'); })());
ok('앙파상으로 킹이 드러나면 불가', !can('8/8/8/K2pP2r/8/8/8/4k3 w - d6', 'e5d6'));
ok('승진 네 가지', (() => { E.setFen('3n3k/4P3/8/8/8/8/8/4K3 w - -'); return E.legal().filter(m => E.PROMO(m)).length === 8; })());
ok('두 번 체크면 킹만 움직임', (() => { E.setFen('4k3/8/8/8/1b6/8/4r3/R3K2R w KQ -'); return E.inCheck() && E.legal().every(m => (E.pieceAt(E.FROM(m)) & 7) === 6); })());
E.setFen('7k/5Q2/6K1/8/8/8/8/8 b - -'); ok('스테일메이트', E.result().type === 'stalemate');
E.setFen('7k/6Q1/6K1/8/8/8/8/8 b - - 100 80'); ok('50수째에 메이트면 메이트가 먼저', E.result().type === 'checkmate');
E.setFen('8/8/4k3/8/8/2B1b3/8/4K3 w - -'); ok('같은 색 비숍끼리는 무승부', E.result() && E.result().type === 'insufficient'); 
E.setFen('8/8/4k3/8/8/2Bb4/8/4K3 w - -'); ok('다른 색 비숍은 계속', E.result() === null, E.result());

// 시간 제한 (다른 프로그램이 CPU 를 쓰면 한두 번은 튈 수 있어 가운데 값으로 본다)
const over = []; for (const fen of [E.START, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 'R7/P4k2/8/8/8/8/r7/6K1 w - -', '8/8/8/8/8/2k5/2p5/2K5 b - -']) for (const ms of [1, 5, 20, 100, 300]) {
  E.setFen(fen); const st = E.hashState().split(',').slice(0, 12).join(), t = performance.now(), r = E.think({ ms }); over.push(performance.now() - t - ms);
  if (!E.legal().includes(r.move)) ok('시간이 짧아도 합법 수', false, [fen, ms]); if (E.hashState().split(',').slice(0, 12).join() !== st) ok('중단 뒤 판 복구', false, [fen, ms]);
}
over.sort((a, b) => a - b);
let gap = 0, last = performance.now(); for (const e = last + 500; last < e;) { const t = performance.now(); if (t - last > 5) gap += t - last; last = t; } // 이 프로그램이 멈춰 있던 시간
if (gap > 50) console.log(`건너뜀 제한 시간 검사: 다른 프로그램이 CPU 를 쓰는 중 (0.5초 중 ${gap.toFixed(0)}ms 멈춤). 가운데 값 ${over[10].toFixed(1)}ms`);
else ok(`제한 시간 초과: 보통 ${over[10].toFixed(1)}ms, 가장 심할 때 ${over[19].toFixed(1)}ms`, over[10] < 5 && over[19] < 40);
const cu = process.cpuUsage(); E.botThink(5, { clock: { left: 1000, inc: 0 } }); const cd = process.cpuUsage(cu).user / 1000; ok('남은 시간 1초면 0.25초 안에', cd < 290, cd);

// 해시를 비우고 다시 찾아도, 다른 판을 많이 거쳐도 메이트 답이 같다
const mate = 'r4r1k/6pp/7N/8/2Q5/8/1q4PP/6K1 w - -'; for (let i = 0; i < 3; i++) { E.setFen(i ? 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 w - -' : E.START); E.think({ ms: 60000, nodes: 30000 }); E.setFen(mate); const r = E.think({ ms: 60000, nodes: 30000 }); if (E.san(r.move) !== 'Qg8+' || r.score !== E.MATE - 3) ok('해시가 섞여도 2수 메이트', false, r.score); }
ok('해시가 섞여도 같은 답', true);
E.setFen('8/k7/3p4/p2P1p2/P2P1P2/8/8/K7 w - -'); let r = E.think({ ms: 60000, nodes: 600000 }); ok('라스커-라이헬름 (해시표 시험) Kb1', E.san(r.move) === 'Kb1' && r.score > 150, [E.san(r.move), r.score]);
// 되풀이로 비기기: 지고 있으면 영구 체크를 찾는다
E.setFen('6k1/5ppp/8/8/8/1q6/r4PPP/3Q2K1 w - -'); r = E.think({ ms: 60000, nodes: 20000 }); ok('백랭크 메이트', E.san(r.move) === 'Qd8#', E.san(r.move));
E.setFen('5rk1/5ppp/8/6Q1/8/1q6/r5PP/7K w - -'); r = E.think({ ms: 60000, nodes: 40000 }); ok('정보가 앞뒤가 맞음 (PV 첫 수 = 고른 수, 로그 깊이 증가)', r.lines[0].pv[0] === r.move && r.log.every((x, i) => x.d === i + 1) && r.log.every((x, i) => !i || x.nodes >= r.log[i - 1].nodes));

// 킹+폰 표: 알려진 승리 판 수와 비교
let w0 = 0; for (let k = 0; k < 64; k++) for (let b = 0; b < 64; b++) for (let p = 8; p < 56; p++) { if ((p & 7) > 3) continue; const g = Array(64).fill(''); if (k === b || k === p || b === p) continue; const x = Math.max(Math.abs((k & 7) - (b & 7)), Math.abs((k >> 3) - (b >> 3))); if (x < 2) continue; const d = b - p; if ((d === 7 && (p & 7) > 0) || (d === 9 && (p & 7) < 7)) continue; g[k] = 'K'; g[b] = 'k'; g[p] = 'P'; let f = ''; for (let y = 7; y >= 0; y--) { for (let z = 0; z < 8; z++) f += g[y * 8 + z] || '1'; if (y) f += '/'; } E.setFen(f + ' w - -'); if (E.kpk()) w0++; }
ok('킹+폰 표의 승리 수 (a~d줄 62480 = 알려진 전체 124960의 절반)', w0 === 62480, w0);

// 이론 종반: 혼자 끝까지 둬서 50수 안에 메이트
for (const [n, fen, ms] of [['퀸', '8/8/8/3k4/8/8/8/KQ6 w - -', 40], ['룩', '8/8/8/3k4/8/8/8/KR6 w - -', 60], ['비숍 둘', '8/8/8/3k4/8/8/8/KBB5 w - -', 80], ['비숍+나이트', '8/8/8/3k4/8/8/8/KBN5 w - -', 150], ['비숍+나이트(흰 칸)', '8/8/8/3k4/8/8/8/K1BN4 w - -', 150], ['비숍+나이트(구석)', '7k/8/8/8/8/8/8/KBN5 w - -', 150], ['폰', '3k4/8/3K4/3P4/8/8/8/8 w - -', 60]]) {
  E.setFen(fen); let k = 0; const h = []; const f0 = E.getFen(); while (!E.result() && k < 160) { const m = E.think({ ms: 60000, nodes: ms * 250 }).move; h.push(m); E.load(f0, h); k++; }
  const q = E.result(); ok(`${n} 종반을 이김 (${Math.ceil(k / 2)}수)`, q && q.type === 'checkmate', q);
}
console.log(fail ? `\n${fail}개 실패` : '\n모두 통과'); process.exit(fail ? 1 : 0);
