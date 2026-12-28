// 엔진끼리 대국: node chess-game/tests/match.js [상대=v1|파일] [판 수] [한 수 ms] [옵션 JSON]
//   같은 오프닝을 흑백 바꿔 두 판씩 둔다. 옵션: {"a":레벨,"b":레벨} 난이도끼리, {"wa":{...}} 가중치 바꿔 비교, {"min":분} 시간 제한, {"n":노드} 시간 대신 노드 수로 같게 (다른 프로그램이 돌고 있어도 공평)
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), path = require('path');
const mk = f => require(path.resolve(__dirname, f)).createChessEngine();
if (!isMainThread) {
  const { opp, ms, opt } = workerData, A = mk(opt.fa || '../js/engine.js'), B = mk(opp), R = mk('../js/engine.js');
  for (const e of [A, B]) if (e.warm) e.warm();
  const { CHESS_BOOK } = require('../js/book.js'), lines = CHESS_BOOK.map(l => l.split('|')[1].split(' ')).filter(l => l.length > 5);
  const set = (E, w) => { if (typeof w === "string") w = JSON.parse(require("fs").readFileSync(w, "utf8")); if (w) for (const k in w) w[k].forEach((v, i) => { E.W[E.W_OFF[k] + i] = v; }); };
  set(A, opt.wa); set(B, opt.wb); Object.assign(A.CFG || {}, opt.ca); Object.assign(B.CFG || {}, opt.cb);
  const go = (E, lv, seed, nodes) => {
    if (lv !== undefined) return E.botThink(lv, { seed, nodes });
    if (E.think) return E.think(opt.n ? { ms: 60000, nodes: opt.n } : { ms });
    const l = E.LEVELS[4]; l.ms = ms; return { move: E.botMove(4) };
  };
  let sd = workerData.seed; const rnd = n => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return (sd >> 8) % n; };
  let open = [];
  parentPort.on('message', g => {
    if (g % 2 === 0 || !open.length) { // 정석 6~10수 + 무작위 두 수
      R.setFen(R.START); open = []; const l = lines[rnd(lines.length)];
      for (const s of l.slice(0, 6 + rnd(5))) { const m = R.parseSan(s); R.make(m); open.push(m); }
      for (let i = 0; i < 2; i++) { const q = R.legal(); if (!q.length) break; let m = 0, k = 0; do { m = q[rnd(q.length)]; } while (R.see(m) < 0 && k++ < 30); R.make(m); open.push(m); }
    }
    R.load(null, open); const mv = open.slice(), aWhite = g % 2 === 0; let r = null, slow = 0, slowAt = '', res = 0, dA = 0, dB = 0, nA = 0, nB = 0, low = 0, bad = '';
    const sa = rnd(1e9), sb = rnd(1e9);
    if (A.clearHash) A.clearHash(); if (B.clearHash) B.clearHash();
    while (!(r = R.result()) && mv.length < 300) {
      const a = (mv.length % 2 === 0) === aWhite, E = a ? A : B; E.load(null, mv);
      const t = performance.now(), x = go(E, a ? opt.a : opt.b, a ? sa : sb, a ? opt.na : opt.nb), dt = performance.now() - t; if (a && dt > slow) { slow = dt; slowAt = R.getFen(); }
      if (x.depth) { if (a) { dA += x.depth; nA++; } else { dB += x.depth; nB++; } }
      if (!R.legal().includes(x.move)) { bad = (a ? 'A' : 'B') + ' 불법 수 ' + R.uci(x.move) + ' ' + R.getFen(); r = { winner: R.side() ^ 1 }; break; }
      R.make(x.move); mv.push(x.move);
    }
    const w = r ? r.winner : -1; res = w < 0 ? 0.5 : (w === 0) === aWhite ? 1 : 0;
    parentPort.postMessage({ res, slow, slowAt, bad, len: mv.length, type: r && r.type || 'long', da: nA ? dA / nA : 0, db: nB ? dB / nB : 0 });
  });
  parentPort.postMessage(null);
} else {
  const opp = !process.argv[2] || process.argv[2] === 'v1' ? './engine-v1.js' : process.argv[2], N = +process.argv[3] || 60, ms = +process.argv[4] || 50, opt = JSON.parse(process.argv[5] || '{}');
  require('os').setPriority(10); const T = opt.t || 2, t0 = Date.now(); let next = 0, done = 0, w = 0, d = 0, l = 0, slow = 0, da = 0, db = 0, slowAt = ''; const bads = [], ty = {};
  const elo = p => -400 * Math.log10(1 / Math.min(0.999, Math.max(0.001, p)) - 1);
  const fin = () => {
    const n = w + d + l, p = (w + d / 2) / n, sd = Math.sqrt((w * (1 - p) ** 2 + d * (0.5 - p) ** 2 + l * p ** 2) / n / n) * 1.96;
    console.log(`${opt.name || ''} ${n}판: ${w}승 ${d}무 ${l}패  승점 ${(p * 100).toFixed(1)}%  Elo 차 ${elo(p).toFixed(0)} (95%: ${elo(p - sd).toFixed(0)} ~ ${elo(p + sd).toFixed(0)})  평균 깊이 ${(da / n).toFixed(1)} : ${(db / n).toFixed(1)}  가장 오래 생각 ${slow.toFixed(0)}ms (${slowAt})  ${JSON.stringify(ty)} ${((Date.now() - t0) / 1000).toFixed(0)}초`);
    bads.forEach(b => console.log('FAIL', b)); process.exit(bads.length ? 1 : 0);
  };
  for (let i = 0; i < T; i++) {
    const W = new Worker(__filename, { workerData: { opp, ms, opt, seed: (opt.seed || 1) * 7919 + i * 104729 } }); let g = 0;
    W.on('message', r => {
      if (r) { done++; if (r.res === 1) w++; else if (r.res) d++; else l++; if (r.slow > slow) { slow = r.slow; slowAt = r.slowAt; } da += r.da; db += r.db; ty[r.type] = (ty[r.type] || 0) + 1; if (r.bad) bads.push(r.bad); if (done >= N || (opt.min && Date.now() - t0 > opt.min * 6e4)) return fin(); }
      if (next < N) { next++; W.postMessage(g++); }
    });
    W.on('error', e => { console.log('FAIL', e.stack); process.exit(1); });
  }
}
