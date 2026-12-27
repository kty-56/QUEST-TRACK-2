// node chess-game/tests/ui.test.js [주소] [스크린샷 폴더]  — 크롬에서 실제 입력으로 점검
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
const URL_ = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : pathToFileURL(path.join(__dirname, '../index.html')).href, SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chess-ui-'));
  const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--window-size=1366,768', 'about:blank']);
  const port = await new Promise(r => { let s = ''; ch.stderr.on('data', d => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) r(m[1]); }); });
  const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = {}, errors = [];
  ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id) wait[d.id]?.(d); else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value).join(' ')); };
  const cdp = (method, params = {}) => new Promise(r => { wait[++id] = d => r(d.result); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async x => { const r = await cdp('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(x + ' → ' + r.exceptionDetails.exception?.description); return r.result.value; };
  const until = async (x, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(x)) return true; await sleep(60); } return false; };
  const shot = async n => { if (SHOTS) fs.writeFileSync(path.join(SHOTS, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')); };
  const mouse = (type, p, b = 1) => cdp('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : b, clickCount: 1 });
  const click = async p => { await mouse('mouseMoved', p, 0); await mouse('mousePressed', p); await mouse('mouseReleased', p); };
  const at = q => ev(`(()=>{const e=document.querySelector(${JSON.stringify(q)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
  const sq = s => at(`.sq[data-s="${(s.charCodeAt(1) - 49) * 16 + s.charCodeAt(0) - 97}"]`);
  const clickOn = async q => click(await at(q));
  const tap = async p => { await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const n = () => ev('G.moves.length');
  const setPos = (sans, level = 0, me = 0) => ev(`(()=>{newGame(${level},${me});E.setFen(E.START);const o=[];for(const s of ${JSON.stringify(sans)}){const m=E.parseSan(s);if(!m)throw Error(s);o.push({m,san:s,book:false,note:{kind:'good',loss:0,score:0,best:m,bestSan:s,bestScore:0}});E.make(m)}G.moves=o;noteQueued=o.length;view=o.length;render();step()})()`);

  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: URL_ }); await until('document.readyState==="complete"&&typeof G!=="undefined"'); await sleep(300);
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
  // 크기별: 가로 넘침 없음, 판과 버튼이 보임
  for (const [w, h, m] of [[390, 844, 1], [360, 640, 1], [844, 390, 1], [768, 1024, 1], [1920, 1080, 0], [1024, 700, 0]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!m }); await sleep(250);
    const r = await ev('(()=>{scrollTo(0,0);const r=$("#board").getBoundingClientRect(),v=$("#verdict").getBoundingClientRect();return {w:r.width,h:r.height,over:document.documentElement.scrollWidth-innerWidth,b:r.bottom<=innerHeight,v:v.bottom<=innerHeight+1,l:r.left>=0}})()');
    ok(`화면 ${w}x${h}`, r.over <= 0 && r.b && r.v && r.l && Math.abs(r.w - r.h) < 1 && r.w > 200, r); await shot(`m-${w}`);
  }
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  await ev('scrollTo(0,0),newGame(1,0)'); await tap(await sq('g1')); await tap(await sq('f3')); ok('휴대폰 터치로 두기', await n() === 1); ok('휴대폰에서 봇 답', await until('G.moves.length===2&&G.moves[1].note')); await sleep(300); await shot('m-touch');
  await ev('openSetup(false)'); await sleep(100); await shot('m-setup'); await ev('closeSetup();$("#help").hidden=false'); await shot('m-help');
  ok('콘솔 오류 없음', !errors.length, errors);
  console.log(fail ? `\n${fail}개 실패` : '\n모두 통과'); ws.close(); ch.kill(); await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* 크롬이 아직 잡고 있음 */ } process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
