// 평가 가중치 조정 (Texel 방식): node tune.js 자료파일... → 새 WEIGHTS 를 출력
// 각 자리에서 가중치를 조금씩 바꿔 평가가 얼마나 달라지는지 재고(선형 근사), 예상 승률과 실제 결과의 차이를 줄인다
const fs = require('fs'), { createChessEngine } = require('../../js/engine.js'), E = createChessEngine(); E.warm();
let rows = [].concat(...process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8').trim().split('\n')));
let sd = 5; const rnd = () => (sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
rows.sort(() => 0); for (let i = rows.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [rows[i], rows[j]] = [rows[j], rows[i]]; }
rows = rows.slice(0, 90000); const N = rows.length, P = E.W.length, K = 1 / 230;
const sig = x => 1 / (1 + Math.exp(-x * K)), y = new Float32Array(N), base = new Float32Array(N), J = new Float32Array(N * P), W0 = Array.from(E.W);
const small = k => ({ kAtt: 8, kHit: 12, kWeak: 20, kNoQ: 80, kChk: 60, kBase: 30, matM: 8, matE: 8 }[k] || 3), step = new Float32Array(P), reg = new Float32Array(P);
for (const k in E.WEIGHTS) E.WEIGHTS[k].forEach((_, i) => { step[E.W_OFF[k] + i] = small(k); reg[E.W_OFF[k] + i] = k[0] === 'k' && k !== 'kOpen' ? 40 : 12; });
const ev = () => { const v = E.evalRaw(); return E.side() ? -v : v; };
rows.forEach((r, n) => {
  const [fen, cp, w] = r.split('|'); E.setFen(fen); y[n] = 0.5 * +w + 0.5 * sig(+cp); base[n] = ev();
  for (let p = 0; p < P; p++) { E.W[p] = W0[p] + step[p]; const v = ev(); E.W[p] = W0[p]; J[n * P + p] = (v - base[n]) / step[p]; }
  if (n % 15000 === 0) console.error(n, '/', N);
});
const T = N * 0.9 | 0, d = new Float64Array(P), m1 = new Float64Array(P), m2 = new Float64Array(P);
const err = (a, b) => { let s = 0; for (let n = a; n < b; n++) { let x = base[n]; for (let p = 0; p < P; p++) x += d[p] * J[n * P + p]; s += (sig(x) - y[n]) ** 2; } return s / (b - a); };
console.error('처음 오차', err(0, T).toFixed(6), '검증', err(T, N).toFixed(6));
for (let it = 1; it <= 250; it++) {
  const g = new Float64Array(P);
  for (let n = 0; n < T; n++) { let x = base[n]; const o = n * P; for (let p = 0; p < P; p++) x += d[p] * J[o + p]; const s = sig(x), e = (s - y[n]) * s * (1 - s); if (e) for (let p = 0; p < P; p++) g[p] += e * J[o + p]; }
  for (let p = 0; p < P; p++) { const q = g[p] / T * K * 2 + 4e-7 * d[p] / (reg[p] * reg[p]) * 100; m1[p] = 0.9 * m1[p] + 0.1 * q; m2[p] = 0.999 * m2[p] + 0.001 * q * q; d[p] -= (step[p] / 6) * (m1[p] / (1 - 0.9 ** it)) / (Math.sqrt(m2[p] / (1 - 0.999 ** it)) + 1e-12); }
  if (it % 50 === 0) console.error(it, err(0, T).toFixed(6), err(T, N).toFixed(6));
}
const out = {}; for (const k in E.WEIGHTS) out[k] = E.WEIGHTS[k].map((v, i) => Math.round(W0[E.W_OFF[k] + i] + d[E.W_OFF[k] + i]));
console.log(JSON.stringify(out));
