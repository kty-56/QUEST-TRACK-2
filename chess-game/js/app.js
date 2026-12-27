'use strict';
const $ = s => document.querySelector(s);
const E = createChessEngine(), BOOK = buildChessBook(E);
const LEVELS = [
  ['왕초보', '한 수 앞만 보고 자주 엉뚱한 수를 둬요'],
  ['초보', '공짜 말은 잡지만 실수가 잦아요'],
  ['중수', '세 수 앞을 보고 큰 실수가 드물어요'],
  ['고수', '다섯 수 앞까지 보고 실수를 벌해요'],
  ['최강', '한 수에 2.5초씩 전력으로 생각해요']
];
const NOTE_MS = 900, SAVE = 'chess-game-v1';
const ENDS = { checkmate: '체크메이트', stalemate: '스테일메이트로 무승부', insufficient: '말이 부족해서 무승부', threefold: '같은 판 3번 반복으로 무승부', fifty: '50수 규칙으로 무승부', resign: '기권' };

let G = null;            // {level, me, moves:[{m,san,note,book}], end}
let view = 0;            // 지금 보고 있는 수순 위치
let flip = false, sel = -1, targets = [], arrow = null, drag = null;
let sound = true, bot = null, analyst = null, botReady = null, botAsked = -1, noteAt = 0, noteQueued = 0, hintBusy = false, broken = false, setupOpen = false;

/* ---------- 저장 ---------- */
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ G, sound })); } catch (e) { /* 저장이 막힌 브라우저 */ } }
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE)); if (!d) return false;
    sound = d.sound !== false;
    if (!d.G) return false;
    E.load(null, d.G.moves.map(x => x.m)); G = d.G; return true;
  } catch (e) { G = null; return false; }
}

/* ---------- 일꾼 (봇 / 평가) ---------- */
function makeWorker() {
  const src = createChessEngine.toString() + '\n(' + chessWorkerMain.toString() + ')(createChessEngine);';
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  const w = new Worker(url); w.onmessage = onWorker;
  w.onerror = e => { broken = true; console.error('worker', e.message); render(); };
  return w;
}
function resetWorkers() {
  if (bot) bot.terminate(); if (analyst) analyst.terminate();
  bot = makeWorker(); analyst = makeWorker(); botReady = null; botAsked = -1; noteQueued = 0; hintBusy = false; noteAt = 0;
}
const list = n => G.moves.slice(0, n).map(x => x.m);
function onWorker(ev) {
  const d = ev.data;
  if (d.type === 'error') { broken = true; console.error(d.what, d.message); return render(); }
  if (d.type === 'bot') { botReady = d.move; return step(); }
  if (d.type === 'hint') {
    hintBusy = false;
    if (view === G.moves.length && d.id === view) arrow = { m: d.move, ply: view };
    return render();
  }
  const x = G.moves[d.id]; if (!x) return;
  let kind = d.c.kind; const prev = d.id ? G.moves[d.id - 1].note : null;
  if (x.book) kind = 'book';
  else if ((kind === 'mistake' || kind === 'blunder') && prev && (prev.kind === 'blunder' || prev.kind === 'mistake' || prev.kind === 'miss') && d.c.winAfter >= 45) kind = 'miss';
  x.note = { kind, loss: d.c.loss, score: d.r.playedScore, best: d.r.best, bestSan: d.bestSan, bestScore: d.r.bestScore };
  noteAt = performance.now();
  if (d.id === G.moves.length - 1 && sound) noteSound(kind);
  save(); render(); step();
  if (G.end && !$('#over').hidden) showOver();
}
function askNotes() {
  for (let i = noteQueued; i < G.moves.length; i++) {
    if (G.moves[i].note) continue;
    const p = i ? G.moves[i - 1].m : 0;
    analyst.postMessage({ type: 'note', id: i, moves: list(i), move: G.moves[i].m, ms: NOTE_MS, prevCapTo: p && E.CAP(p) ? E.TO(p) : -1 });
  }
  noteQueued = G.moves.length;
}

/* ---------- 진행 ---------- */
const turn = () => G.moves.length % 2;
const myTurn = () => G && !G.end && turn() === G.me;
function newGame(level, me) {
  G = { level, me, moves: [], end: null }; flip = me === 1; view = 0; arrow = null; clearSel(); broken = false;
  resetWorkers(); save(); render(); step();
}
function push(m, animate) {
  const n = G.moves.length;
  E.load(null, list(n));
  const san = E.san(m); E.make(m);
  const book = n < 24 && BOOK.has(E.posKey()) && (!n || G.moves[n - 1].book);
  G.moves.push({ m, san, book, note: null });
  const r = E.result(); if (r) G.end = r;
  view = G.moves.length; arrow = null; clearSel();
  if (sound) moveSound(E.CAP(m), E.inCheck());
  askNotes(); save(); render(animate ? m : 0); step();
  if (G.end) finish();
}
function finish() { const g = G; setTimeout(() => { if (G === g && G.end) showOver(); }, 1100); }
/* 봇 차례면: 책 수 또는 일꾼에게 부탁 → 내 수의 평가가 나온 뒤에 둔다 */
const LOUD = ['brilliant', 'great', 'mistake', 'miss', 'blunder']; // 배지를 볼 시간을 더 준다
let stepTimer = 0;
function step() {
  if (!G || G.end || turn() === G.me || broken || setupOpen) return;
  const n = G.moves.length;
  if (botAsked !== n) {
    botAsked = n; botReady = null;
    const b = G.level >= 2 ? bookMove() : 0;
    if (b) botReady = b; else bot.postMessage({ type: 'bot', id: n, moves: list(n), level: G.level });
  }
  if (!botReady || (n && !G.moves[n - 1].note)) return;
  const wait = n ? Math.max(0, noteAt + (LOUD.includes(G.moves[n - 1].note.kind) ? 1100 : 450) - performance.now()) : 500, g = G;
  clearTimeout(stepTimer);
  stepTimer = setTimeout(() => {
    if (G !== g || G.moves.length !== n || G.end || !botReady || setupOpen) return;
    const m = botReady; botReady = null; push(m, true);
  }, wait);
}
function bookMove() {
  E.load(null, list(G.moves.length)); if (!BOOK.has(E.posKey())) return 0;
  const o = E.legal().filter(m => { E.make(m); const k = BOOK.has(E.posKey()); E.undo(); return k; });
  return o.length ? o[Math.random() * o.length | 0] : 0;
}
function takeBack() {
  if (!G.moves.length) return;
  let n = G.moves.length - 1;
  if (n % 2 !== G.me) n--;
  if (n < 0) return;
  G.moves.length = n; G.end = null; view = n; arrow = null; clearSel(); broken = false;
  $('#over').hidden = true; clearTimeout(stepTimer); resetWorkers(); askNotes(); save(); render(); step();
}

/* ---------- 판 그리기 ---------- */
const sqEls = {};
const xy = s => { const f = s & 7, r = s >> 4; return flip ? [7 - f, r] : [f, 7 - r]; };
function buildSquares() {
  const box = $('#squares'); box.innerHTML = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const f = flip ? 7 - x : x, r = flip ? y : 7 - y, s = r * 16 + f;
    const b = document.createElement('button'); b.type = 'button'; b.dataset.s = s;
    if (!x) b.innerHTML += `<em>${r + 1}</em>`; if (y === 7) b.innerHTML += `<u>${'abcdefgh'[f]}</u>`;
    b.dataset.base = 'sq' + ((f + r) % 2 ? '' : ' d'); sqEls[s] = b; box.append(b);
  }
}
const PN = ['', '폰', '나이트', '비숍', '룩', '퀸', '킹'];
let builtFlip = null;
function clearSel() { sel = -1; targets = []; }
function pct(score, mover) { const w = E.winPct(score); return mover ? 100 - w : w; }
function scoreText(cp) {
  if (Math.abs(cp) > E.MATE_NEAR) { const n = Math.ceil((E.MATE - Math.abs(cp)) / 2); return n ? (cp < 0 ? '-' : '') + 'M' + n : '#'; }
  return (cp > 0 ? '+' : cp < 0 ? '-' : '') + (Math.abs(cp) / 100).toFixed(1);
}
function render(anim) {
  if (!G) return;
  if (builtFlip !== flip) { buildSquares(); builtFlip = flip; }
  E.load(null, list(view));
  const live = view === G.moves.length, last = view ? G.moves[view - 1].m : 0;
  const chk = E.inCheck() ? E.kingSq(E.side()) : -1, mine = live && myTurn();
  let html = '';
  for (const k in sqEls) {
    const s = +k, p = E.pieceAt(s), el = sqEls[s];
    let c = el.dataset.base;
    if (last && (E.FROM(last) === s || E.TO(last) === s)) c += ' last';
    if (s === sel) c += ' sel'; if (s === chk) c += ' check';
    if (targets.some(m => E.TO(m) === s)) c += p || targets.some(m => E.TO(m) === s && E.isEp(m)) ? ' capt can' : ' move can';
    if (mine && p && p >> 3 === G.me) c += ' can';
    el.className = c;
    el.setAttribute('aria-label', E.sqName(s) + (p ? (p >> 3 ? ' 흑 ' : ' 백 ') + PN[p & 7] : ' 빈칸'));
    if (p) { const [x, y] = xy(s); html += `<div class="p" data-s="${s}" style="left:${x * 12.5}%;top:${y * 12.5}%">${pieceSvg(p)}</div>`; }
  }
  $('#pieces').innerHTML = html;
  if (anim) {
    slide(E.FROM(anim), E.TO(anim));
    if (E.isCastle(anim)) { const t = E.TO(anim), k = t > E.FROM(anim); slide(k ? t + 1 : t - 2, k ? t - 1 : t + 1); }
  }
  // 배지: 마지막 수와 그 직전 수(그 말이 아직 그 칸에 있을 때)
  let bh = '';
  for (const i of [view - 2, view - 1]) {
    const x = G.moves[i]; if (i < 0 || !x || !x.note) continue;
    const s = E.TO(x.m), p = E.pieceAt(s); if (!p || p >> 3 !== i % 2) continue;
    const [cx, cy] = xy(s);
    bh += badgeSvg(x.note.kind).replace('class="badge"', `class="badge${i === view - 1 ? '' : ' old'}" data-ply="${i}" style="left:${Math.min(94.5, cx * 12.5 + 9)}%;top:${Math.max(-1, cy * 12.5 - 1.5)}%"`);
  }
  if ($('#badges').dataset.h !== bh) { $('#badges').innerHTML = bh; $('#badges').dataset.h = bh; }
  drawArrow(); renderBar(live); renderPlayers(); renderVerdict(live); renderMoves();
  const o = openingName(); $('#opening').textContent = o || (G.moves.length ? '진행 중인 수순' : '첫 수를 기다리는 중');
  $('#bUndo').disabled = G.moves.length <= G.me; $('#bHint').disabled = !mine || hintBusy; $('#bHint').textContent = hintBusy ? '찾는 중' : '힌트';
  $('#bResign').disabled = !!G.end; $('#bSound').textContent = sound ? '소리 켬' : '소리 끔';
  $('#nFirst').disabled = $('#nPrev').disabled = view === 0; $('#nNext').disabled = $('#nLast').disabled = live;
}
function slide(from, to) {
  const el = $(`.p[data-s="${to}"]`); if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const [a, b] = xy(from), [c, d] = xy(to);
  el.style.zIndex = 2;
  el.animate([{ transform: `translate(${(a - c) * 100}%,${(b - d) * 100}%)` }, { transform: 'none' }], { duration: 190, easing: 'ease-out' });
}
function drawArrow() {
  const el = $('#arrows'); if (!arrow || arrow.ply !== view) { el.innerHTML = ''; return; }
  const [a, b] = xy(E.FROM(arrow.m)), [c, d] = xy(E.TO(arrow.m)), dx = c - a, dy = d - b, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const X = c + .5, Y = d + .5, hx = X - ux * .42, hy = Y - uy * .42, w = .24;
  el.innerHTML = `<g fill="#2f9e44" stroke="#2f9e44" opacity=".85"><line x1="${a + .5 + ux * .2}" y1="${b + .5 + uy * .2}" x2="${hx}" y2="${hy}" stroke-width=".17" stroke-linecap="round"/><path stroke="none" d="M${X} ${Y}L${hx - uy * w} ${hy + ux * w}L${hx + uy * w} ${hy - ux * w}z"/></g>`;
}
function renderBar() {
  let i = view - 1; while (i >= 0 && !G.moves[i].note) i--;
  const white = i < 0 ? 20 : (i % 2 ? -1 : 1) * G.moves[i].note.score;
  let w = Math.max(3, Math.min(97, E.winPct(white)));
  if (G.end && view === G.moves.length) w = G.end.winner === 0 ? 100 : G.end.winner === 1 ? 0 : 50;
  $('#evalfill').style.height = w + '%'; $('#evalbar').classList.toggle('flip', flip);
  const n = $('#evalnum'), up = white >= 0; n.textContent = scoreText(Math.abs(white)).replace('+', '');
  const bottom = up !== flip; n.style.cssText = (bottom ? 'bottom:4px;' : 'top:4px;') + 'color:' + (up ? '#20262f' : '#eef1f4');
}
const PV = [0, 1, 3, 3, 5, 9, 0];
function renderPlayers() {
  const have = [[], []]; let mat = 0;
  for (const k in sqEls) { const p = E.pieceAt(+k); if (p) { have[p >> 3][p & 7] = (have[p >> 3][p & 7] || 0) + 1; mat += (p >> 3 ? -1 : 1) * PV[p & 7]; } }
  const full = [0, 8, 2, 2, 2, 1];
  const row = c => {
    let caps = ''; // c 가 잡은 상대 말
    for (let t = 5; t > 0; t--) for (let i = Math.max(0, full[t] - (have[c ^ 1][t] || 0)); i > 0; i--) caps += pieceSvg(t | (c ^ 1) << 3);
    const lead = c ? -mat : mat, me = c === G.me, think = !me && !G.end && turn() === c;
    return `<i class="chip ${c ? 'b' : 'w'}"></i><span class="who">${me ? '나' : '봇 · ' + LEVELS[G.level][0]}</span>${think && !broken ? '<span class="tag thinking">생각 중</span>' : me && myTurn() ? '<span class="tag">내 차례</span>' : ''}<span class="caps">${caps}${lead > 0 ? '<b>+' + lead + '</b>' : ''}</span>`;
  };
  $('#pTop').innerHTML = row(flip ? 0 : 1); $('#pBottom').innerHTML = row(flip ? 1 : 0);
}
const BAD = ['inaccuracy', 'mistake', 'blunder', 'miss'];
function renderVerdict(live) {
  const el = $('#verdict');
  if (broken) { el.innerHTML = '<div class="vrow"><div><strong>봇이 멈췄어요</strong><p>무르기나 새 게임을 누르면 다시 시작해요.</p></div></div>'; return; }
  if (!view) {
    el.innerHTML = `<div class="vrow"><div><strong>${G.me === 0 ? '먼저 두세요' : '봇이 먼저 둬요'}</strong><p>내 말을 누르면 갈 수 있는 칸이 보여요. 끌어서 놓아도 돼요.</p></div></div>`; return;
  }
  // 위: 내 마지막 수, 아래: 봇의 마지막 수
  let mi = view - 1; if (mi % 2 !== G.me) mi--;
  const bi = view - 1 === mi ? -1 : view - 1;
  const row = (i, small) => {
    const x = G.moves[i]; if (i < 0 || !x) return '';
    const who = i % 2 === G.me ? '' : '봇 ';
    if (!x.note) return `<div class="vrow${small ? ' small' : ''}"><div><strong class="thinking">${who}${x.san} 평가하는 중</strong></div></div>`;
    const n = x.note, K = KINDS[n.kind], bad = BAD.includes(n.kind);
    if (small) return `<div class="vrow small">${badgeSvg(n.kind)}<span>${who}${x.san} · ${K.name}</span></div>`;
    const why = bad ? `더 좋은 수: ${n.bestSan} (${scoreText((i % 2 ? -1 : 1) * n.bestScore)})` : K.desc;
    return `<div class="vrow" data-kind="${n.kind}">${badgeSvg(n.kind)}<div><strong>${who}${x.san} · ${K.name}</strong><p>${why}</p></div>${bad ? `<button data-show="${i}">최선 보기</button>` : ''}</div>`;
  };
  let h = mi >= 0 ? row(mi, false) + (bi >= 0 ? row(bi, true) : '') : row(bi, false);
  if (arrow && arrow.ply === view && !live) h = `<div class="vrow"><div><strong>최선은 ${G.moves[view].note.bestSan}</strong><p>${G.moves[view].san} 대신 초록 화살표로 두는 수였어요.</p></div><button data-back="1">지금 판으로</button></div>`;
  el.innerHTML = h;
}
function renderMoves() {
  let h = '';
  G.moves.forEach((x, i) => {
    if (i % 2 === 0) h += `<li><span>${i / 2 + 1}.</span>`;
    h += `<button data-ply="${i + 1}" class="${view === i + 1 ? 'on' : ''}">${x.note ? badgeSvg(x.note.kind) : ''}${x.san}</button>`;
    if (i % 2) h += '</li>';
  });
  const el = $('#moves'); el.innerHTML = h;
  const on = el.querySelector('.on'); if (on) { const t = on.offsetTop - el.offsetTop; if (t < el.scrollTop || t + 34 > el.scrollTop + el.clientHeight) el.scrollTop = t - el.clientHeight / 2; }
}
let nameCache = {};
function openingName() {
  let n = view; while (n > 0 && !G.moves[n - 1].book) n--;
  if (!n) return '';
  const key = list(n).join(); if (nameCache[key]) return nameCache[key];
  E.load(null, list(n)); const v = BOOK.get(E.posKey()) || ''; E.load(null, list(view)); return (nameCache[key] = v);
}

/* ---------- 입력 ---------- */
function select(s) {
  E.load(null, list(G.moves.length)); sel = s; targets = E.legal().filter(m => E.FROM(m) === s);
}
function tryMove(to, animate) {
  const c = targets.filter(m => E.TO(m) === to); if (!c.length) return false;
  if (c.length > 1) askPromo(c, animate); else push(c[0], animate);
  return true;
}
function askPromo(c, animate) {
  const el = $('#promo'); el.hidden = false;
  el.innerHTML = '<div>' + [5, 4, 3, 2].map(t => `<button data-t="${t}" aria-label="${PN[t]}">${pieceSvg(t | G.me << 3)}</button>`).join('') + '</div><button data-t="0">취소</button>';
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.hidden = true; const m = c.find(x => E.PROMO(x) === +b.dataset.t); if (m) push(m, animate); else { clearSel(); render(); } };
  el.querySelector('button').focus({ preventScroll: true });
}
function sqAt(e) {
  const r = $('#board').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
  if (x < 0 || y < 0 || x > 7 || y > 7) return -1;
  return flip ? y * 16 + 7 - x : (7 - y) * 16 + x;
}
/* 칸을 눌렀을 때. 이미 고른 칸이면 true */
function press(s) {
  if (view !== G.moves.length) { view = G.moves.length; arrow = null; clearSel(); render(); return false; }
  if (!myTurn()) return false;
  if (sel >= 0 && sel !== s && tryMove(s, true)) return false;
  E.load(null, list(view)); const p = E.pieceAt(s), again = s === sel;
  if (p && p >> 3 === G.me) select(s); else clearSel();
  render(); return again;
}
const boardEl = $('#board');
boardEl.addEventListener('pointerdown', e => {
  if (!G || e.button || !e.isPrimary || !$('#promo').hidden) return;
  const s = sqAt(e); if (s < 0) return;
  const again = press(s);
  if (sel === s) { drag = { s, again, x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; try { boardEl.setPointerCapture(e.pointerId); } catch (_) { /* 합성 이벤트 */ } }
});
boardEl.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  drag.on = true; const el = $(`.p[data-s="${drag.s}"]`), r = boardEl.getBoundingClientRect(); if (!el) return;
  el.classList.add('drag'); el.style.left = (e.clientX - r.left) / r.width * 100 - 6.25 + '%'; el.style.top = (e.clientY - r.top) / r.height * 100 - 6.25 + '%';
  document.querySelectorAll('.sq.over').forEach(x => x.classList.remove('over'));
  const t = sqAt(e); if (targets.some(m => E.TO(m) === t)) sqEls[t].classList.add('over');
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
  if (d.on) { const t = e.type === 'pointerup' ? sqAt(e) : -1; if (t === d.s || !tryMove(t, false)) render(); }
  else if (d.again) { clearSel(); render(); }
}
boardEl.addEventListener('pointerup', endDrag); boardEl.addEventListener('pointercancel', endDrag);
// 키보드(Enter/Space)로 칸을 누른 경우만. 마우스·터치는 위에서 처리했다
$('#squares').addEventListener('click', e => { const b = e.target.closest('.sq'); if (b && e.detail === 0 && G) { const s = +b.dataset.s; if (press(s)) { clearSel(); render(); } } });

function go(n) { n = Math.max(0, Math.min(G.moves.length, n)); if (n === view) return; const fwd = n === view + 1; view = n; arrow = null; clearSel(); render(fwd ? G.moves[n - 1].m : 0); }
$('#nFirst').onclick = () => go(0); $('#nPrev').onclick = () => go(view - 1); $('#nNext').onclick = () => go(view + 1); $('#nLast').onclick = () => go(G.moves.length);
$('#moves').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.ply); };
$('#verdict').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.back) return go(G.moves.length);
  const i = +b.dataset.show; view = i; arrow = { m: G.moves[i].note.best, ply: i }; clearSel(); render();
};
document.addEventListener('keydown', e => {
  if (!G) return;
  if (e.key === 'Escape') { if (!$('#help').hidden) $('#help').hidden = true; else if (!$('#over').hidden) $('#over').hidden = true; else if (setupOpen && !$('#setupClose').hidden) closeSetup(); return; }
  if (document.querySelector('.overlay:not([hidden])')) return;
  if (e.key === 'ArrowLeft') go(view - 1); else if (e.key === 'ArrowRight') go(view + 1);
});
$('#bUndo').onclick = takeBack;
$('#bHint').onclick = () => { if (!myTurn() || view !== G.moves.length) return; hintBusy = true; analyst.postMessage({ type: 'hint', id: view, moves: list(view), ms: 900 }); render(); };
$('#bFlip').onclick = () => { flip = !flip; render(); };
$('#bSound').onclick = () => { sound = !sound; save(); render(); if (sound) moveSound(); };
let resignArm = 0;
$('#bResign').onclick = () => {
  const b = $('#bResign');
  if (!resignArm) { b.textContent = '정말 기권?'; resignArm = setTimeout(() => { resignArm = 0; b.textContent = '기권'; }, 2500); return; }
  clearTimeout(resignArm); resignArm = 0; b.textContent = '기권'; clearTimeout(stepTimer);
  G.end = { type: 'resign', winner: G.me ^ 1 }; view = G.moves.length; clearSel(); save(); render(); showOver();
};

/* ---------- 창 ---------- */
$('#levels').innerHTML = LEVELS.map((l, i) => `<label><input type="radio" name="level" value="${i}"${i === 1 ? ' checked' : ''}><span><b>${l[0]}</b><small>${l[1]}</small></span></label>`).join('');
document.querySelectorAll('.colors i').forEach(i => { i.innerHTML = pieceSvg(+i.dataset.pc); });
$('#legend').innerHTML = Object.keys(KINDS).map(k => `<div>${badgeSvg(k)}<b>${KINDS[k].name}</b><span>${KINDS[k].desc}</span></div>`).join('');
function openSetup(first) { setupOpen = true; $('#over').hidden = true; $('#setup').hidden = false; $('#setupClose').hidden = first || !!G.end; if (!first) $('#setupForm').level.value = G.level; }
function closeSetup() { setupOpen = false; $('#setup').hidden = true; step(); }
$('#bNew').onclick = () => openSetup(false); $('#setupClose').onclick = closeSetup;
$('#setupForm').onsubmit = e => {
  e.preventDefault(); const f = e.target, c = f.color.value;
  setupOpen = false; $('#setup').hidden = true;
  newGame(+f.level.value, c === 'w' ? 0 : c === 'b' ? 1 : Math.random() * 2 | 0);
};
$('#bHelp').onclick = () => { $('#help').hidden = false; }; $('#helpClose').onclick = () => { $('#help').hidden = true; };
document.querySelectorAll('#help,#over').forEach(o => o.addEventListener('click', e => { if (e.target === o) o.hidden = true; }));
function showOver() {
  const w = G.end.winner, title = w < 0 ? '비겼어요' : w === G.me ? '이겼어요!' : '졌어요';
  const pending = G.moves.some(x => !x.note), st = [0, 1].map(c => {
    const a = G.moves.filter((x, i) => i % 2 === c && x.note), n = {}; let s = 0;
    a.forEach(x => { n[x.note.kind] = (n[x.note.kind] || 0) + 1; s += Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * x.note.loss) - 3.1669)); });
    return { n, acc: a.length ? (s / a.length).toFixed(1) + '%' : '-' };
  });
  const a = st[G.me], b = st[G.me ^ 1];
  $('#overCard').innerHTML = `<h2>${title}</h2><p>${ENDS[G.end.type]} · ${Math.ceil(G.moves.length / 2)}수</p><table class="sum"><tr><th></th><th>나</th><th>봇</th></tr><tr class="acc"><td>정확도${pending ? ' (계산 중)' : ''}</td><td>${a.acc}</td><td>${b.acc}</td></tr>` +
    Object.keys(KINDS).filter(k => a.n[k] || b.n[k]).map(k => `<tr><td>${badgeSvg(k)}${KINDS[k].name}</td><td>${a.n[k] || 0}</td><td>${b.n[k] || 0}</td></tr>`).join('') +
    '</table><div class="row"><button id="oReview">수순 다시 보기</button><button id="oNew" class="primary">새 게임</button></div>';
  $('#over').hidden = false;
  $('#oReview').onclick = () => { $('#over').hidden = true; }; $('#oNew').onclick = () => openSetup(false);
}

/* ---------- 소리 ---------- */
let AC = null;
function tone(f, t, d, v, type) {
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + t; o.type = type || 'sine'; o.frequency.setValueAtTime(f, s);
    if (type === 'triangle') o.frequency.exponentialRampToValueAtTime(f * .5, s + d);
    g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(g).connect(AC.destination); o.start(s); o.stop(s + d);
  } catch (e) { /* 소리를 못 내는 환경 */ }
}
function moveSound(cap, check) { tone(cap ? 260 : 360, 0, .09, .35, 'triangle'); if (cap) tone(180, .035, .1, .3, 'triangle'); if (check) tone(880, .06, .16, .08); }
function noteSound(k) {
  if (k === 'brilliant') [784, 988, 1319].forEach((f, i) => tone(f, i * .08, .3, .09));
  else if (k === 'great') [659, 880].forEach((f, i) => tone(f, i * .08, .22, .08));
  else if (k === 'blunder') [233, 175].forEach((f, i) => tone(f, i * .13, .25, .12));
  else if (k === 'mistake' || k === 'miss') tone(233, 0, .22, .1);
}

/* ---------- 시작 ---------- */
if (restore()) { flip = G.me === 1; view = G.moves.length; resetWorkers(); askNotes(); render(); if (G.end) openSetup(false); else step(); }
else { G = { level: 1, me: 0, moves: [], end: null }; render(); openSetup(true); }
