// node chess-game/tests/ui2.test.js [주소] [스크린샷 폴더]  — 시계, 엔진 패널, 설정, 종료, 저장
require('./browser.js')(async ({ ok, ev, until, shot, click, clickOn, at, sq, setPos, cdp, sleep }) => {
  await clickOn('#levels label:nth-child(6)'); await clickOn('#times label:nth-child(3)'); await shot('b1-setup'); await clickOn('#setupForm .primary');
  ok('마스터 · 5분+3초로 시작', await ev('G.level===5&&G.clock.left[0]===300000&&G.clock.inc===3000'));
  await sleep(300); ok('첫 수 전에는 시계가 멈춤', await ev('G.clock.left[0]') === 300000);
  await clickOn('.tabs [data-tab=engine]'); ok('엔진 탭', await ev('!$("#engine").hidden&&$("#record").hidden'));
  // 책에 없는 수를 둬서 봇이 직접 생각하게 한다
  await click(await sq('a2')); await click(await sq('a4'));
  ok('봇이 생각하는 중 정보', await until('eng&&eng.running&&eng.d&&eng.d.depth>=6')); await shot('b2-thinking');
  const a = await ev('({n:eng.d.nodes,ms:eng.d.ms,nps:eng.d.nps,arrows:$("#arrows").children.length,t:$("#eBody").textContent})');
  ok('NPS = 노드 ÷ 시간', Math.abs(a.nps - a.n / a.ms * 1000) < a.nps * 0.02, a); ok('생각하는 수 화살표', a.arrows > 0);
  ok('봇이 답함', await until('G.moves.length===2', 20000)); await until('G.moves[1].note');
  ok('마지막 정보의 최선 수 = 실제로 둔 수', await ev('!eng.running&&eng.d.lines[0].move===G.moves[1].m'));
  ok('봇 시계가 줄고 3초가 더해짐', await ev('G.clock.left[1]>285000&&G.clock.left[1]<303000'), await ev('G.clock.left'));
  const c = await ev('G.clock.left[0]'); await sleep(500); ok('내 시계가 흐름', c - await ev('G.clock.left[0]') > 350);
  // 최선 수 창
  ok('내 차례면 최선 수 3개', await until('best&&best.ply===2&&best.d&&best.d.lines.length===3&&best.d.depth>5', 20000)); await ev('eng&&(eng.running=false),drawArrow(),0'); await shot('c1-best');
  ok('창의 수는 모두 둘 수 있는 수이고 점수 순서', await ev('(()=>{E.load(null,list(2));const l=E.legal(),b=best.d.lines;return b.every(x=>l.includes(x.move))&&b[0].score>=b[1].score&&b[1].score>=b[2].score&&new Set(b.map(x=>x.move)).size===3})()'));
  ok('화살표와 목록에 같은 표시', await until('best.d.depth>=8&&document.querySelectorAll("#best .badge").length===3', 20000) && await ev('(()=>{const a=[...document.querySelectorAll("#arrows .badge")].map(x=>x.dataset.kind),k=bestKinds();return a.length>0&&a.every(x=>k.includes(x))})()')); await shot('c1-best');
  const li = await at('#best li:nth-child(2)'); await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: li[0], y: li[1] }); await sleep(80); ok('줄에 올리면 그 수순', await ev('bestHover===1&&$("#arrows .reply")!==null')); await shot('c2-hover'); await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
  await clickOn('#best label'); ok('화살표만 끄기', await ev('!OPT.bestArrows&&$("#arrows").children.length===0&&!$("#best").hidden')); await clickOn('#best label');
  const w0 = await ev('$("#board").offsetWidth'); await clickOn('#bestClose'); ok('✕로 끄기', await ev('$("#best").hidden&&coach===null&&$("#arrows").children.length===0&&$("#bBest").textContent==="최선 수 켜기"')); await shot('c3-off');
  await cdp('Page.reload'); await sleep(600); await until('typeof G!=="undefined"&&G'); ok('끈 것이 새로고침해도 유지', await ev('$("#best").hidden')); await clickOn('#bBest'); ok('다시 켜기', await until('best&&best.d&&!$("#best").hidden', 20000)); await clickOn('.tabs [data-tab=engine]');
  // 이 판 분석
  await clickOn('#eLive'); ok('분석: 줄 3개', await until('eng.src==="live"&&eng.d&&eng.d.lines.length===3&&eng.d.depth>5', 20000)); await shot('b3-live');
  await clickOn('#nPrev'); ok('수를 옮기면 분석도 따라감', await until('eng.src==="live"&&eng.ply===1&&eng.d&&eng.d.depth>5')); await clickOn('#eLive'); ok('분석 멈춤', await ev('!liveOn'));
  await clickOn('#nLast'); await clickOn('.tabs [data-tab=record]');
  // 시간 초과
  await ev('G.clock.left[0]=350,0'); ok('시간 초과면 끝', await until('G.end&&G.end.type==="time"&&G.end.winner===1', 3000)); ok('결과 창', await until('!$("#over").hidden')); await sleep(300); await shot('b4-time');
  await clickOn('#oReview');
  // 설정
  await clickOn('#bSet'); await clickOn('#themes label:nth-child(2)'); await clickOn('.checks label:nth-child(4)'); await sleep(100); await shot('b5-settings'); await clickOn('#setClose');
  ok('판 색 바뀜', (await ev('getComputedStyle(sqEls[0]).backgroundColor')) === 'rgb(165, 113, 74)', await ev('getComputedStyle(sqEls[0]).backgroundColor'));
  await cdp('Page.reload'); await sleep(600); await until('typeof G!=="undefined"&&G'); ok('설정이 남음', await ev('OPT.theme==="walnut"&&!OPT.coords'));
  await clickOn('#setupForm .primary');
  // 미리 매긴 표시 = 실제로 뒀을 때의 표시
  await setPos(['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6']); ok('퀸 희생 !! 를 화살표에 미리 표시', await until('best&&best.ply===8&&best.d&&$("#arrows .badge[data-kind=brilliant]")!==null', 25000), await ev('best.d&&best.d.lines.map(l=>[E.uci(l.move),l.score])')); await shot('c5-brilliant');
  await click(await sq('f3')); await click(await sq('e5')); await until('G.moves[8]&&G.moves[8].note', 9000); ok('두면 똑같이 !!', await ev('G.moves[8].note.kind') === 'brilliant');
  // 메이트가 있는 판에서는 메이트를 첫 줄에
  await setPos(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']); ok('한 수 메이트를 맨 위에', await until('best&&best.ply===6&&best.d&&E.uci(best.d.lines[0].move)==="h5f7"', 20000)); ok('훨씬 나쁜 수는 화살표로 권하지 않음', await ev('document.querySelectorAll("#arrows .good").length') === 1); ok('메이트라고 알려 줌', await until('$("#bestBody").textContent.includes("내가 1수 안에 메이트")')); await shot('c4-mate');
  // 메이트 연출 + 그래프
  await setPos(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']); await click(await sq('h5')); await click(await sq('f7'));
  ok('진 킹이 쓰러짐', await until('document.querySelector(".fallen")!==null')); await sleep(1100); ok('평가가 와도 킹은 누워 있음', await ev('document.querySelector(".fallen")!==null')); await shot('b6-fall'); ok('끝난 판에서는 멈춤', await ev('best&&!!best.why')); ok('결과와 그래프', await until('!$("#over").hidden&&$("#overCard .graph")!==null')); await until('G.moves[6].note'); await sleep(200); await shot('b7-over');
  await clickOn('#oReview'); await clickOn('#graph .graph'); ok('그래프를 누르면 그 수로', await ev('view>0&&view<7'), await ev('view'));
  // 예전 버전 저장 이어받기
  await ev(`localStorage.removeItem('chess-game-v2'),localStorage.setItem('chess-game-v1',JSON.stringify({G:{level:4,me:0,moves:[],end:null},sound:false})),0`); await ev('save=()=>{},0'); await cdp('Page.reload'); await sleep(600); await until('typeof G!=="undefined"&&G');
  ok('예전 저장 이어받기', await ev('G.level===5&&OPT.sound===false'));
  for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 640]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await ev('showTab("engine")'); await sleep(120);
    const r = await ev('({over:document.documentElement.scrollWidth-innerWidth,oy:document.documentElement.scrollHeight-innerHeight,b:$("#board").getBoundingClientRect().bottom,n:$("#bNew").getBoundingClientRect().bottom})'); ok(`컴퓨터 화면 ${w}x${h}`, r.over <= 0 && r.oy <= 0 && r.b <= h && r.n <= h, r); await shot('b-pc' + w);
  }
});
