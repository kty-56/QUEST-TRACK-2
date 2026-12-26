/* 브라우저 자동 점검 (Node.js 22+ 와 크롬 필요)
 * 실행: node tests/browser-smoke.js [스크린샷 저장 폴더]
 * 크롬을 화면 없이 켜서 이동 → 낚시 → 시비 → 말싸움 → 티어 갱신 → 저장 확인까지 진행한다.
 * AI 는 가짜 심판을 쓴다. 마지막에만 틀린 키로 실제 API 에 한 번 접속해 SDK 로딩과 오류 처리를 본다(요금 없음). */
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => fs.existsSync(p));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'w3-shots'));
const PORT = 9334;
fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'w3-chrome-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let ws, msgId = 0, fails = 0;
const pending = {};

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': (TYPES[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8' });
  fs.createReadStream(file).pipe(res);
});

function send(method, params) {
  return new Promise((res, rej) => { const id = ++msgId; pending[id] = { res, rej }; ws.send(JSON.stringify({ id, method, params: params || {} })); });
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('평가 실패: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
  return r.result.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64'));
}
const KEYS = { KeyW: ['w', 87], KeyA: ['a', 65], KeyE: ['e', 69], KeyM: ['m', 77], Space: [' ', 32], Enter: ['Enter', 13] };
async function key(code, type) {
  const [k, vk] = KEYS[code];
  const base = { code, key: k, windowsVirtualKeyCode: vk };
  if (type !== 'up') await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown', text: code === 'Enter' ? '\r' : undefined }, base));
  if (type !== 'down') await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}
function check(name, ok, detail) {
  console.log((ok ? '  ✔ ' : '  ✘ ') + name + (ok ? '' : '  → ' + JSON.stringify(detail)));
  if (!ok) fails++;
}
async function until(expr, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await ev(expr)) return true;
  return false;
}
const state = () => ev('JSON.parse(JSON.stringify(__game.state()))');

async function main() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=800,450',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
  try {
    let target;
    for (let i = 0; i < 100 && !target; i++) {
      await sleep(200);
      try { target = (await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json()).find(t => t.type === 'page'); } catch (e) { /* 아직 */ }
    }
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id) { const p = pending[d.id]; delete pending[d.id]; d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); return; }
      if (d.method === 'Runtime.exceptionThrown') errors.push('예외: ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' '));
      if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + (d.params.entry.url || ''));
    };
    await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
    await send('Page.navigate', { url });
    check('게임이 열린다', await until('!!window.__game && document.querySelectorAll("#places button").length === 4', 20000));
    await shot('01-menu');

    for (const id of ['lake', 'river', 'reservoir', 'sea']) {
      await ev(`__game.go('${id}')`);
      await sleep(700);
      await shot('02-' + id);
    }

    // 낚시
    await ev("__game.go('lake')");
    await key('KeyW', 'down'); await until('__game.state().pos.z < 1'); await key('KeyW', 'up');
    await key('Space', 'down'); await key('Space', 'up');
    check('Space 로 낚싯대를 던진다', (await state()).fishing.phase === 'waiting', await state());
    // 입질에 맞추기와 당기기는 반응이 빨라야 해서 페이지 안에서 프레임마다 Space 를 누르고 뗀다
    const seen = await ev(`new Promise(done => {
      const seen = []; let holding = false; const end = performance.now() + 30000;
      const press = on => { holding = on; document.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: 'Space', bubbles: true })); };
      (function f() {
        const s = __game.state().fishing;
        if (seen[seen.length - 1] !== s.phase) seen.push(s.phase);
        if (s.phase === 'caught' || s.phase === 'lost' || performance.now() > end) return done(seen);
        if (s.phase === 'bite' && !holding) press(true);
        if (s.phase === 'reeling' && (s.tension < 0.5) !== holding) press(!holding);
        requestAnimationFrame(f); })(); })`);
    check('입질 → 당기기 → 잡기', seen.join() === 'waiting,bite,reeling,caught', seen);
    await key('Space', 'up');
    let s = await state();
    check('물고기를 잡아 도감에 남는다', s.fishing.phase === 'caught' && Object.keys(s.save.dex).length === 1, s.fishing);

    // 키 없이 시비
    await ev('__game.challenge(0)');
    check('키가 없으면 키 입력 화면', await ev("!document.getElementById('keybox').classList.contains('hidden')"));
    await shot('04-keybox');
    await ev("document.getElementById('keyClose').click()");

    // 가짜 심판: 내 점수는 만점, 상대는 약하게. 응답을 조금 늦춘다
    await ev(`window.__calls = 0; __game.setJudge(async i => { __calls++; await new Promise(r => setTimeout(r, 300));
      return { player: { logic: 10, drip: 10, comment: '시험' }, reply: { text: '<img src=x onerror=alert(1)> 흥', logic: 2, drip: 2 } }; })`);
    await ev('__game.challenge(0)');
    check('시비를 걸면 말싸움 시작', (await state()).mode === 'battle');
    await send('Input.insertText', { text: '아저씨 입질보다 잔소리가 먼저 오네' });
    await ev("document.getElementById('line').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))");
    check('한글 조합 중 Enter 는 안 보낸다', (await ev('__calls')) === 0);
    const before = (await state()).pos;
    await key('KeyW', 'down'); await sleep(400); await key('KeyW', 'up');
    const after = (await state()).pos;
    check('말싸움 중에는 W 를 눌러도 안 움직인다', before.z === after.z && before.x === after.x, { before, after });
    await ev("document.getElementById('line').value = '아저씨 입질보다 잔소리가 먼저 오네'");
    await key('Enter'); await key('Enter');
    await until('!__game.state().battle.busy');
    s = await state();
    check('Enter 두 번에도 요청은 하나', (await ev('__calls')) === 1 && s.battle.turn === 1, s.battle);
    check('AI 글은 태그가 아니라 글자로 보인다', await ev("!document.querySelector('#log img') && document.getElementById('log').textContent.includes('<img')"));
    await shot('05-battle');
    for (let i = 1; i < 6 && !(await state()).battle.result; i++) {
      await ev(`__game.submit('받아라 ${i}번째 드립')`);
    }
    s = await state();
    check('멘탈 0 이면 승리, 티어 F', s.battle.result === 'win' && s.save.tier === 0, s);
    await shot('06-win');
    await ev("document.getElementById('leave').click()");
    check('낚시터로 돌아간다', (await state()).mode === 'field');
    await sleep(300);
    await shot('07-after');

    // 실패한 판정은 턴을 쓰지 않는다
    await ev("__game.setJudge(async () => { throw Object.assign(new Error('x'), { kind: 'broken' }); })");
    await ev('__game.challenge(1)');
    await ev("document.getElementById('line').value = '남겨 둘 말'");
    await ev("__game.submit('남겨 둘 말')");
    s = await state();
    check('판정 실패는 턴·입력 유지', s.battle.turn === 0 && s.battle.me === 100 && (await ev("document.getElementById('line').value")) === '남겨 둘 말', s.battle);
    // 시간 초과
    await ev('__game.state().battle && (window.__left = __game.state().left)');
    check('제한 시간이 흐른다', (await ev('__left')) <= 40, await ev('__left'));
    await ev("document.getElementById('leave').click()");

    // 리뷰에서 나온 문제들
    await ev("__game.setJudge(async () => { await new Promise(r => setTimeout(r, 300)); throw Object.assign(new Error('x'), { kind: 'broken' }); })");
    await ev('__game.challenge(1)');
    await sleep(600);
    const locked = await ev("(() => { window.__p = __game.submit('기다리는 말'); return document.getElementById('line').readOnly; })()");
    check('AI 를 기다리는 동안 입력칸은 잠긴다', locked === true, locked);
    const left = await ev('__p.then(() => __game.state().left)');
    check('판정이 실패하면 시간이 다시 40초', left === 40, left);
    check('실패 뒤에는 다시 칠 수 있다', (await ev("document.getElementById('line').readOnly")) === false);
    await ev("window.__calls = 0; __game.setJudge(async () => { __calls++; throw Object.assign(new Error('x'), { kind: 'key' }); })");
    await ev("__game.submit('키 오류')");
    check('키 오류면 키 입력칸에 커서', (await ev('document.activeElement.id')) === 'keyInput', await ev('document.activeElement.id'));
    await ev("__game.submit('창이 열린 동안')");
    check('키 창이 열려 있으면 말이 안 나간다', (await ev('__calls')) === 1, await ev('__calls'));
    await send('Input.insertText', { text: 'sk-ant-pasted' });
    check('붙여넣은 키가 채팅칸에 안 들어간다', !(await ev("document.getElementById('line').value")).includes('sk-ant'));
    await key('Enter');
    const saved = await ev("[localStorage.getItem('week03.apiKey'), document.getElementById('keybox').classList.contains('hidden'), document.activeElement.id]");
    check('Enter 로 키 저장 후 채팅칸으로', saved[0] === 'sk-ant-pasted' && saved[1] && saved[2] === 'line', saved);
    await ev("localStorage.removeItem('week03.apiKey'); document.getElementById('leave').click()");

    await send('Page.reload');
    await sleep(500);
    await until('!!window.__game', 20000);
    s = await state();
    check('새로고침해도 티어와 도감이 남는다', s.save.tier === 0 && Object.keys(s.save.dex).length === 1, s.save);

    check('콘솔 오류 0', errors.length === 0, errors);

    // 실제 SDK + 틀린 키
    await ev("localStorage.setItem('week03.apiKey', 'sk-ant-smoke-test-invalid'); __game.go('lake'); __game.challenge(0)");
    await ev("__game.submit('연결 시험')");
    const status = await ev("document.getElementById('status').textContent + '|' + document.getElementById('keyWhy').textContent");
    check('틀린 키는 실제 API 에서 키 오류로 안내', status.includes('키가 틀렸'), status);
    await shot('08-badkey');
    await ev("localStorage.removeItem('week03.apiKey')");
  } finally {
    chrome.kill();
    server.close();
    if (ws) ws.close();
  }
  console.log('스크린샷: ' + OUT);
  console.log(fails ? `실패 ${fails}개` : '모두 통과');
  process.exitCode = fails ? 1 : 0;
}
main().catch(e => { console.error(e); process.exit(1); });
