// 화면 검사 공통: 크롬을 띄우고 실제 마우스·터치·키보드 입력을 보낸다
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
const URL_ = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : pathToFileURL(path.join(__dirname, '../index.html')).href, SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fail++; };
module.exports = run => (async () => {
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
  await run({ ok, ev, until, shot, click, clickOn, tap, at, sq, n, setPos, cdp, mouse, sleep, errors });
  ok('콘솔 오류 없음', !errors.length, errors);
  console.log(fail ? `\n${fail}개 실패` : '\n모두 통과'); ws.close(); ch.kill(); await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* 크롬이 아직 잡고 있음 */ } process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
