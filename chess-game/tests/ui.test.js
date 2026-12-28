// node chess-game/tests/ui.test.js [주소] [스크린샷 폴더]  — 두기, 규칙, 표시, 화면 크기
require('./browser.js')(async ({ ok, ev, until, shot, click, clickOn, tap, at, sq, n, setPos, cdp, mouse, sleep }) => {
  ok('처음에 난이도 창', !(await ev('$("#setup").hidden'))); await shot('1-setup');
  await clickOn('#levels label:nth-child(3)'); await clickOn('#setupForm .primary');
  ok('시작', await ev('$("#setup").hidden&&G.level===2'));
  // 클릭으로 두기
  await click(await sq('e2')); ok('갈 수 있는 칸 2개', await ev('document.querySelectorAll(".sq.move").length') === 2); await shot('2-select');
  await click(await sq('e4')); ok('클릭으로 두기', await n() === 1);
  ok('봇이 답함', await until('G.moves.length===2')); ok('정석 표시', await ev('G.moves[0].note.kind') === 'book');
  // 끌어서 두기
  const a = await sq('g1'), b = await sq('f3'); await mouse('mousePressed', a); for (let i = 1; i <= 5; i++) await mouse('mouseMoved', [a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5]); await mouse('mouseReleased', b);
  ok('끌어서 두기', await n() === 3); await until('G.moves.length===4&&G.moves[3].note');
  // 안 되는 수
  await click(await sq('a1')); await click(await sq('a5')); ok('불법 수는 거절', await n() === 4);
  // 힌트, 무르기
  await clickOn('#bHint'); ok('힌트 화살표', await until('$("#arrows").innerHTML!==""')); await shot('3-hint');
  await clickOn('#bUndo'); ok('무르기', await n() === 2);
  // 나쁜 수: 퀸을 공짜로
  await setPos(['e4', 'd5']); await click(await sq('d1')); await click(await sq('g4')); await until('G.moves.length===4&&G.moves[3].note');
  ok('퀸 헌납은 ??/?', ['blunder', 'mistake'].includes(await ev('G.moves[2].note.kind')), await ev('G.moves[2].note')); await sleep(400); await shot('4-blunder');
  ok('판 위 배지', await ev('document.querySelectorAll("#badges .badge").length') >= 1);
  await clickOn('#verdict button'); ok('최선 보기', await ev('view===2&&$("#arrows").innerHTML!==""')); await shot('5-best');
  await clickOn('#verdict button'); ok('지금 판으로', await ev('view===G.moves.length'));
  // !! : 레갈 메이트
  await setPos(['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6']); await click(await sq('f3')); await click(await sq('e5')); await until('G.moves[8]&&G.moves[8].note');
  ok('퀸 희생은 !!', await ev('G.moves[8].note.kind') === 'brilliant', await ev('G.moves[8].note')); await sleep(350); await shot('6-brilliant');
  // 캐슬링, 앙파상, 승진
  await setPos(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']); await click(await sq('e1')); await click(await sq('g1')); ok('캐슬링', await ev('G.moves[6].san') === 'O-O');
  await setPos(['e4', 'a6', 'e5', 'd5']); await click(await sq('e5')); await click(await sq('d6')); ok('앙파상', await ev('G.moves[4].san') === 'exd6');
  await setPos(['h4', 'g5', 'hxg5', 'h6', 'gxh6', 'a6', 'h7', 'a5']); await click(await sq('h7')); await click(await sq('g8')); ok('승진 창', !(await ev('$("#promo").hidden'))); await shot('7-promo');
  await clickOn('#promo button[data-t="2"]'); ok('나이트 승진', await ev('G.moves[8].san') === 'hxg8=N', await ev('G.moves.at(-1).san'));
  // 메이트 → 결과 창
  await setPos(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']); await click(await sq('h5')); await click(await sq('f7'));
  ok('이기면 결과 창', await until('!$("#over").hidden&&G.moves[6].note&&$("#overCard").textContent.includes("이겼어요")')); await sleep(300); await shot('8-win');
  await clickOn('#oReview'); await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }); ok('화살표 키로 되짚기', await ev('view===6'));
  // 흑으로, 저장
  await ev('newGame(4,1)'); ok('흑이면 봇이 먼저', await until('G.moves.length===1')); await until('G.moves[0].note');
  await click(await sq('e7')); await click(await sq('e5')); await until('G.moves.length===3', 9000); await shot('9-black');
  const before = await n(); await cdp('Page.reload'); await sleep(700); await until('typeof G!=="undefined"&&G'); ok('새로고침해도 이어짐', await n() === before && await ev('$("#setup").hidden&&flip'));
  // 키보드
  await ev('newGame(0,0)'); const key = async k => { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: 13, text: '\r' }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: 13 }); };
  await ev('sqEls[E.parseSq("d2")].focus()'); await key('Enter'); await ev('sqEls[E.parseSq("d4")].focus()'); await key('Enter'); ok('키보드로 두기', await ev('G.moves[0]&&G.moves[0].san') === 'd4');
  ok('선택 칸이 말을 가리지 않음', await ev('getComputedStyle($("#pieces")).zIndex') === '2');
  await until('G.moves.length>=2');
});
