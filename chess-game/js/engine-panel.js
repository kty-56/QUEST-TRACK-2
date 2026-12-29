'use strict';
/* 엔진 패널: 봇이 생각하는 과정과 '이 판 분석'을 보여 준다.
   여기 나오는 숫자는 전부 탐색 중인 엔진이 보낸 값이고, 값이 없으면 비워 둔다 */
let eng = null;        // {src:'bot'|'live', ply, book, running, d(마지막 정보)}
let live = null, liveOn = false; // 분석용 일꾼

const num = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : String(Math.round(n));
const white = (score, ply) => ply % 2 ? -score : score;

function engineInfo(src, d) { // 일꾼이 보낸 정보 한 묶음
  if (!G || (src === 'live' && !liveOn) || d.id > G.moves.length) return;
  if (src === 'bot' && liveOn) return;
  eng = { src, ply: d.id, running: d.kind !== 'done', d };
  if (src === 'live' && !eng.running) liveOn = false;
  renderEngine(); drawArrow();
}
function engineBook(ply) { if (liveOn) return; eng = { src: 'bot', ply, book: true, running: false }; renderEngine(); }
function engineReset() { stopLive(); eng = null; }
function stopLive() { if (live) { live.terminate(); live = null; } liveOn = false; if (eng && eng.src === 'live') eng.running = false; }
function startLive() {
  stopLive(); E.load(null, list(view)); if (E.result()) return;
  live = makeWorker(); liveOn = true;
  eng = { src: 'live', ply: view, running: true, d: null };
  live.postMessage({ type: 'live', id: view, moves: list(view), ms: 60000, lines: 3 }); renderEngine(); drawArrow();
}
/* 다른 수로 옮기면 분석도 따라간다 */
function followLive() { if (liveOn && eng && eng.ply !== view) { E.load(null, list(view)); if (E.result()) stopLive(); else startLive(); } }

function sanLine(ply, pv, max) {
  E.load(null, list(ply)); const o = [];
  for (const m of pv.slice(0, max)) {
    if (!E.legal().includes(m)) break;
    const n = E.ply(); o.push((n % 2 ? (o.length ? '' : (n >> 1) + 1 + '… ') : (n >> 1) + 1 + '. ') + E.san(m)); E.make(m);
  }
  return o.join(' ');
}
function renderEngine() {
  const el = $('#engine'); if (el.hidden) return;
  $('#eLive').textContent = liveOn ? '분석 멈추기' : '이 판 분석하기';
  const box = $('#eBody');
  if (!eng) { box.innerHTML = '<p class="empty">봇이 생각을 시작하면 여기에서 볼 수 있어요. 지금 판을 엔진에게 물어보려면 위 버튼을 누르세요.</p>'; return; }
  const who = eng.src === 'bot' ? '봇' : '분석', at = eng.ply ? `${Math.ceil(eng.ply / 2)}수째 ${G.moves[eng.ply - 1] ? G.moves[eng.ply - 1].san : ''} 다음` : '첫 수';
  if (eng.book) { box.innerHTML = `<div class="ehead"><strong>봇이 정석을 따라 뒀어요</strong><span>${at}</span></div><p class="empty">책에 있는 수순이라 계산하지 않았어요.</p>`; return; }
  const d = eng.d; if (!d || !d.lines.length) { box.innerHTML = `<div class="ehead"><strong class="thinking">${who} 준비 중</strong><span>${at}</span></div>`; return; }
  const top = d.lines[0], best = sanLine(eng.ply, top.pv, 1).replace(/^\d+(\.|…) /, '');
  let now = ''; if (eng.running && d.at) { E.load(null, list(eng.ply)); now = E.legal().includes(d.at) ? E.san(d.at) : ''; }
  const cell = (k, v, t) => `<div${t ? ` title="${t}"` : ''}><dt>${k}</dt><dd>${v}</dd></div>`;
  box.innerHTML = `<div class="ehead"><strong${eng.running ? ' class="thinking"' : ''}>${eng.running ? (eng.src === 'bot' ? '봇 생각 중' : '분석 중') : eng.src === 'bot' ? '봇의 마지막 생각' : '분석 결과'}</strong><span>${at}</span></div>
    <div class="ebest"><b>${scoreText(white(top.score, eng.ply))}</b><span>최선 <strong>${best}</strong></span></div>
    <div class="eprog"><i style="width:${eng.running ? d.idx / Math.max(1, d.total) * 100 : 100}%"></i></div>
    <p class="enow">${eng.running ? `깊이 ${d.searching}에서 ${d.total}개 중 ${d.idx}번째 수 ${now}` : `깊이 ${d.depth}까지 다 읽었어요`}</p>
    <dl class="estat">${cell('깊이', d.depth + ' <small>최대 ' + d.sel + '</small>', '끝까지 읽은 깊이 / 가장 깊이 들어간 곳')}${cell('노드', num(d.nodes), '지금까지 살펴본 판의 수')}${cell('초당', num(d.nps), '1초에 살펴본 판의 수 (NPS)')}${cell('시간', (d.ms / 1000).toFixed(1) + '초')}</dl>
    <ol class="epv">${d.lines.map((l, i) => `<li><b>${scoreText(white(l.score, eng.ply))}</b><span>${sanLine(eng.ply, l.pv, i ? 6 : 10)}</span></li>`).join('')}</ol>
    ${ladder(d.log, eng.ply)}`;
}
/* 깊이 사다리: 한 단계 깊어질 때마다 점수가 어떻게 바뀌고 언제 마음을 바꿨는지 */
function ladder(log, ply) {
  if (log.length < 2) return '';
  const L = log.slice(-26), n = L.length, W = 320, H = 74, bw = W / Math.max(n, 12), top = Math.min(900, Math.max(80, ...L.map(x => Math.abs(x.score)))), y = s => (H - 14) / 2 - Math.max(-1, Math.min(1, white(s, ply) / top)) * ((H - 14) / 2 - 3);
  let h = `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" class="mid"/>`;
  L.forEach((x, i) => {
    const turn = i > 0 && x.move !== L[i - 1].move, cx = i * bw + bw / 2, a = y(0), b = y(x.score);
    h += `<rect x="${i * bw + 1.5}" width="${bw - 3}" y="${Math.min(a, b)}" height="${Math.max(1.5, Math.abs(a - b))}" class="${turn ? 'turn' : ''}"><title>깊이 ${x.d}: ${sanLine(ply, [x.move], 1)} ${scoreText(white(x.score, ply))}, ${num(x.nodes)} 노드, ${(x.ms / 1000).toFixed(2)}초</title></rect>`;
    if (n < 14 || i % 2 === (n - 1) % 2) h += `<text x="${cx}" y="${H - 4}">${x.d}</text>`;
  });
  const turns = L.filter((x, i) => i && x.move !== L[i - 1].move).length;
  return `<figure class="ladder"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="깊이별 점수">${h}</svg><figcaption>깊이별 점수. ${turns ? `<i></i> 최선 수를 바꾼 깊이 (${turns}번)` : '처음부터 같은 수를 골랐어요'}</figcaption></figure>`;
}

/* ---------- 최선 수 창 ----------
   내 차례(또는 지난 수를 볼 때)마다 좋은 수 3개와 이어질 수순을 알아서 읽는다.
   판이 바뀌면 읽던 일꾼을 버리고, 새 일꾼을 미리 준비시켜 둔다 */
let coach = null, coachKey = '', best = null, bestHover = -1; // best = {ply, d, running, why}
function coachWorker() {
  const w = makeWorker();
  w.onmessage = ev => {
    const d = ev.data; if (w !== coach || !best) return;
    if (d.type === 'error') { best.why = '계산이 멈췄어요. 창을 껐다 켜면 다시 시작해요.'; best.running = false; return renderBest(); }
    if (d.type !== 'info' || d.id !== best.ply) return;
    best.d = d; best.running = d.kind !== 'done'; renderBest(); drawArrow();
  };
  w.onerror = e => { console.error('coach', e.message); };
  return w;
}
function syncBest() { // render 끝에서 부른다
  const on = OPT.best; document.body.classList.toggle('hasbest', on); $('#best').hidden = !on; $('#bBest').textContent = on ? '최선 수 끄기' : '최선 수 켜기'; $('#bBest').setAttribute('aria-pressed', on);
  let why = '';
  if (on && !setupOpen) { E.load(null, list(view)); if (E.result() || (G.end && view === G.moves.length)) why = '끝난 판이에요. 지난 수를 누르면 그때의 최선을 볼 수 있어요.'; else if (view === G.moves.length && turn() !== G.me) why = '봇이 두고 나면 바로 알려 줄게요.'; }
  const key = !on || setupOpen ? '' : why || view + ':' + list(view).join();
  if (key === coachKey) return;
  const busy = best && best.running; coachKey = key; bestHover = -1;
  if (!key) { if (coach) coach.terminate(); coach = null; best = null; return renderBest(); }
  if (busy && coach) { coach.terminate(); coach = null; }
  if (!coach) coach = coachWorker();
  best = { ply: view, d: null, running: !why, why };
  if (!why) coach.postMessage({ type: 'best', id: view, moves: list(view), ms: 10000, lines: 3, depth: 24 });
  renderBest(); drawArrow();
}
const bestLines = () => OPT.best && best && !best.why && best.ply === view && best.d ? best.d.lines : [];
/* 이 수를 두면 붙을 표시(!!, !, ★ …)를 미리 매긴다. 얕게 읽었을 때는 자주 바뀌므로 깊이 8부터 */
function bestKinds() {
  const d = best && best.d; if (!d || (d.depth < 8 && best.running)) return [];
  if (d.kinds) return d.kinds;
  const L = d.lines, n = best.ply; E.load(null, list(n)); const count = E.legal().length;
  return (d.kinds = L.map(l => {
    const c = E.classify(l.move, { best: L[0].move, bestScore: L[0].score, secondScore: L[1] ? L[1].score : null, playedScore: l.score, legalCount: count }, capTo(n));
    E.make(l.move); const b = isBook(n); E.undo(); return finalKind(c, n, b);
  }));
}
const feel = p => p > 80 ? '크게 유리' : p > 58 ? '유리' : p >= 42 ? '비슷' : p >= 20 ? '불리' : '크게 불리';
function renderBest() {
  const el = $('#bestBody'); if (!OPT.best) return;
  if (!best) { el.innerHTML = ''; return; }
  if (best.why) { el.innerHTML = `<p class="empty">${best.why}</p>`; return; }
  const d = best.d, mine = best.ply % 2 === G.me;
  if (!d || !d.lines.length) { el.innerHTML = '<p class="empty thinking">좋은 수를 찾는 중</p>'; return; }
  const K = bestKinds();
  el.innerHTML = `<ol>${d.lines.map((l, i) => {
    const s = sanLine(best.ply, l.pv, 7), m = s.match(/^\d+(?:\.|…) (\S+) ?(.*)$/) || ['', s, ''], mate = Math.abs(l.score) > E.MATE_NEAR, n = Math.ceil((E.MATE - Math.abs(l.score)) / 2);
    const say = mate ? (l.score > 0 === mine ? `내가 ${n}수 안에 메이트` : `봇이 ${n}수 안에 메이트`) : '나에게 ' + feel(E.winPct(mine ? l.score : -l.score));
    return `<li data-i="${i}" class="r${i}"><div><i>${i + 1}</i>${K[i] ? badgeSvg(K[i]) : ''}<strong>${m[1]}</strong><b>${scoreText(white(l.score, best.ply))}</b></div><em>${K[i] ? KINDS[K[i]].name + ', ' : ''}${say}</em>${m[2] ? `<p>${m[2]}</p>` : ''}</li>`;
  }).join('')}</ol><p class="bfoot">${best.running ? `더 읽는 중, 깊이 ${d.depth}` : `깊이 ${d.depth}까지 읽었어요`}</p>`;
}

/* ---------- 형세 그래프 (수 평가에서 나온 점수) ---------- */
function gameGraph() {
  const n = G.moves.length; if (n < 4) return '';
  const W = 320, H = 56, pts = []; let last = 50;
  G.moves.forEach((x, i) => { if (x.note) last = E.winPct(white(x.note.score, i)); pts.push([(i + 0.5) / n * W, H - last / 100 * H, x.note]); });
  const path = pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const dots = pts.map((p, i) => p[2] && ['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(p[2].kind) ? `<circle cx="${p[0]}" cy="${p[1]}" r="3.200" fill="${KINDS[p[2].kind].color}"/>` : '').join('');
  const cur = view ? `<line class="cur" x1="${(view - 0.5) / n * W}" x2="${(view - 0.5) / n * W}" y1="0" y2="${H}"/>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="graph" role="img" aria-label="형세 그래프, 누르면 그 수로 이동"><rect width="${W}" height="${H}" class="gb"/><path class="gw" d="M0 ${H}L0 ${pts[0][1]}L${path}L${W} ${pts[n - 1][1]}L${W} ${H}z"/><line class="mid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>${cur}${dots}</svg>`;
}
function graphClick(e) { const s = e.target.closest('.graph'); if (!s) return -1; const r = s.getBoundingClientRect(); return Math.min(G.moves.length, Math.floor((e.clientX - r.left) / r.width * G.moves.length) + 1); }

/* ---------- 시계 ---------- */
const TIMES = [['없음', 0, 0], ['3분', 180, 0], ['5분 + 3초', 300, 3], ['10분', 600, 0], ['15분 + 10초', 900, 10]];
let tickAt = 0;
const clockOn = () => G && G.clock && !G.end && G.moves.length > 0 && !setupOpen;
/* 지난번 이후 흐른 시간을 지금 둘 차례 쪽에서 뺀다 */
function clockSync() {
  const t = performance.now(), dt = t - tickAt; tickAt = t;
  if (clockOn() && dt > 0) { const c = G.moves.length % 2; G.clock.left[c] = Math.max(0, G.clock.left[c] - dt); }
}
const clockText = ms => { if (ms < 20000) return (Math.floor(ms / 100) / 10).toFixed(1); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function clockTick() {
  if (!G || !G.clock) return;
  clockSync();
  for (const c of [0, 1]) { const el = $('#clk' + c); if (el) { el.textContent = clockText(G.clock.left[c]); el.className = 'clock' + (!G.end && G.moves.length % 2 === c ? ' run' : '') + (G.clock.left[c] < 20000 ? ' low' : ''); } }
  if (clockOn()) { const c = G.moves.length % 2; if (G.clock.left[c] <= 0) flagFall(c); }
}
