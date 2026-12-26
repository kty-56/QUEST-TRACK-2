/* 브라우저 자동 점검 (Node.js 22+, 크롬, 인터넷 필요)
 * 실행: node tests/browser-smoke.js [스크린샷 저장 폴더] [게임 주소]
 * 크롬에 PC 두 사람과 휴대폰 한 사람을 띄워 실제 중계 서버를 거쳐 서로 보이기·채팅·차단·나가기와 낚시를 확인한다.
 * 점검용 방(?room=test-...)을 써서 실제 낚시터에는 섞이지 않는다. */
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
const PORT = 9335;
fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'w3-chrome-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': (TYPES[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8' });
  fs.createReadStream(file).pipe(res);
});

const KEYS = { KeyW: ['w', 87], Space: [' ', 32], Enter: ['Enter', 13] };

// 사람마다 저장소와 창을 따로 만든다(탭으로 띄우면 뒤에 있는 쪽이 화면을 안 그린다)
let browser, browserSeq = 0;
async function browserSend(method, params) {
  if (!browser) {
    const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    browser = new WebSocket(webSocketDebuggerUrl);
    await new Promise(r => browser.onopen = r);
  }
  const reply = new Promise(r => browser.onmessage = m => r(JSON.parse(m.data)));
  browser.send(JSON.stringify({ id: ++browserSeq, method, params }));
  return (await reply).result;
}
async function newWindow() {
  const { browserContextId } = await browserSend('Target.createBrowserContext', {});
  const { targetId } = await browserSend('Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId });
  return `ws://127.0.0.1:${PORT}/devtools/page/${targetId}`;
}

// 창 하나 = 사람 한 명
async function player(who) {
  const ws = new WebSocket(await newWindow());
  await new Promise(r => ws.onopen = r);
  let id = 0;
  const pending = {};
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { const p = pending[d.id]; delete pending[d.id]; d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); return; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(who + ' 예외: ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(who + ' ' + d.params.args.map(a => a.value || a.description).join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(who + ' ' + d.params.entry.text);
  };
  const send = (method, params) => new Promise((res, rej) => { pending[++id] = { res, rej }; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('평가 실패: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false });
  return {
    send, ev,
    state: () => ev('JSON.parse(JSON.stringify(__game.state()))'),
    until: async (expr, ms = 15000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await ev(expr)) return true;
      return false;
    },
    key: async (code, type) => {
      const base = { code, key: KEYS[code][0], windowsVirtualKeyCode: KEYS[code][1] };
      if (type !== 'up') await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown', text: code === 'Enter' ? '\r' : undefined }, base));
      if (type !== 'down') await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
    },
    shot: async name => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64'));
    }
  };
}

function check(name, ok, detail) {
  console.log((ok ? '  ✔ ' : '  ✘ ') + name + (ok ? '' : '  → ' + JSON.stringify(detail)));
  if (!ok) fails++;
}

async function main() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = process.argv[3] || 'http://127.0.0.1:' + server.address().port + '/';
  const url = base + '?room=test-' + Math.random().toString(36).slice(2, 10);
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  // 어디서 멈춰도 크롬을 끄고 끝낸다
  setTimeout(() => { console.log('시간 초과', errors); chrome.kill(); process.exit(1); }, 280000).unref();
  try {
    for (let i = 0; i < 100; i++) { await sleep(200); try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; } catch (e) { /* 아직 */ } }
    const a = await player('A'), b = await player('B');
    for (const [p, nick] of [[a, '갑돌이'], [b, '을순이']]) {
      await p.send('Page.navigate', { url });
      check(nick + ': 게임이 열린다', await p.until('!!window.__game && document.querySelectorAll("#places button").length === 4', 30000));
      await p.ev(`document.getElementById('nick').value = '${nick}'; __game.go('lake')`);
      check(nick + ': 채팅 서버 연결', await p.until('__game.state().online', 20000), [await p.ev("document.getElementById('hudNet').textContent"), errors]);
    }

    check('서로 보인다', await a.until("__game.state().peers.some(p => p.nick === '을순이') && __game.state().shown === 1")
      && await b.until("__game.state().peers.some(p => p.nick === '갑돌이') && __game.state().shown === 1"), [await a.state(), await b.state()]);

    const z0 = (await b.state()).peers[0].z;
    await a.key('KeyW', 'down'); await a.until('__game.state().pos.z < 1'); await a.key('KeyW', 'up');
    check('움직이면 상대 화면에도 반영', await b.until(`__game.state().peers[0].z < ${z0 - 2}`), (await b.state()).peers);
    await b.shot('01-see-each-other');

    // 채팅
    await a.key('Enter');
    check('Enter 로 채팅창', (await a.ev('document.activeElement.id')) === 'chatLine');
    await a.send('Input.insertText', { text: '월척이다 <img src=x> 010-1234-5678' });
    await a.ev("document.getElementById('chatLine').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))");
    check('한글 조합 중 Enter 는 안 보낸다', (await a.ev("document.getElementById('chatLine').value")).length > 0);
    const before = (await a.state()).pos;
    await a.key('KeyW', 'down'); await sleep(400); await a.key('KeyW', 'up');
    const after = (await a.state()).pos;
    check('채팅 중에는 안 움직인다', before.z === after.z, { before, after });
    await a.ev("document.getElementById('chatLine').value = '월척이다 <img src=x> 010-1234-5678'");
    await a.key('Enter');
    check('보내면 창이 닫히고 다시 열리지 않는다', await a.ev("document.getElementById('chatEntry').classList.contains('hidden') && document.activeElement.id !== 'chatLine'"));
    const got = "document.getElementById('chatLog').textContent.includes('갑돌이월척이다 <img src=x> 010-1234-5678')";
    check('상대에게 친 그대로 도착', await b.until(got), await b.ev("document.getElementById('chatLog').textContent"));
    check('태그는 글자로만 보인다', await b.ev("!document.querySelector('#chatLog img')"));
    check('보낸 사람 화면에도 남는다', await a.ev(got));
    await sleep(300);
    await b.shot('02-chat');

    // 낚시 (입질·당기기는 반응이 빨라야 해서 페이지 안에서 누른다)
    await a.key('Space');
    const seen = await a.ev(`new Promise(done => {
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
    check('잡으면 물고기 팝업', await a.ev("!document.getElementById('catch').classList.contains('hidden') && document.getElementById('catchName').textContent.includes('cm')"));
    await a.shot('09-caught');

    // 진짜 마우스 (Space 로만 점검하면 클릭이 안 먹는 걸 놓친다)
    const mouse = (type, x, y, buttons) => a.send('Input.dispatchMouseEvent', { type, x, y, button: buttons || type === 'mouseReleased' ? 'left' : 'none', buttons, clickCount: 1 });
    const click = async () => { await mouse('mousePressed', 400, 200, 1); await mouse('mouseReleased', 400, 200, 0); await sleep(400); };
    await click();
    check('PC: 클릭하면 마우스가 잠긴다', await a.ev("!!document.pointerLockElement"));
    const yaw0 = (await a.state()).pos.yaw;
    await mouse('mouseMoved', 460, 200, 0); await mouse('mouseMoved', 520, 200, 0); await sleep(300);
    const yaw1 = (await a.state()).pos.yaw;
    check('PC: 마우스를 움직이면 시점이 돈다', Math.abs(yaw1 - yaw0) > .05, [yaw0, yaw1]);
    await click();
    check('PC: 한 번 더 클릭하면 던진다', (await a.state()).fishing.phase === 'waiting', (await a.state()).fishing);
    await a.ev('document.exitPointerLock()');

    for (const id of ['river', 'reservoir', 'sea']) { await a.ev(`__game.go('${id}')`); await sleep(1500); await a.shot('10-' + id); }
    await a.ev("__game.go('lake')");
    await sleep(2500);
    await a.shot('10-lake');

    // 나가기와 차단
    await a.ev("document.getElementById('btnMap').click()");
    check('지도로 나가면 상대 화면에서 사라진다', await b.until('__game.state().peers.length === 0 && __game.state().shown === 0', 5000), (await b.state()).peers);
    await a.ev("__game.go('lake')");
    check('다시 들어오면 보인다', await b.until('__game.state().peers.length === 1'));
    await b.until("!!document.querySelector('#people button')");
    await b.ev("document.querySelector('#people button').click()");
    await a.key('Enter');
    await a.ev("document.getElementById('chatLine').value = '차단 확인용'");
    await a.key('Enter');
    await sleep(2500);
    check('차단한 사람은 말도 모습도 안 보인다',
      await b.ev("!document.getElementById('chatLog').textContent.includes('차단 확인용')") && (await b.state()).peers.length === 0, await b.state());

    // 다른 장소는 서로 안 보인다
    await a.ev("__game.go('sea')"); await b.ev("__game.go('river')");
    await sleep(2500);
    check('장소가 다르면 안 보인다', (await a.state()).peers.length === 0 && (await b.state()).peers.length === 0);
    await a.shot('03-sea');

    await a.send('Page.reload');
    await sleep(500);
    await a.until('!!window.__game', 30000);
    const s = await a.state();
    check('새로고침해도 닉네임과 도감이 남는다', s.nick === '갑돌이' && Object.keys(s.save.dex).length === 1, s);

    // ---- 휴대폰 ----
    const m = await player('M');
    await m.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
    await m.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await m.send('Page.navigate', { url });
    await m.until('!!window.__game && document.querySelectorAll("#places button").length === 4', 30000);
    check('휴대폰은 자동으로 터치 조작', (await m.state()).control === 'touch', (await m.state()).control);
    await m.shot('04-mobile-menu');
    const center = id => m.ev(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    const touch = (type, points) => m.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const tap = async id => { const p = await center(id); await touch('touchStart', [p]); await touch('touchEnd', []); };

    await m.ev("document.getElementById('nick').value = '병식이'; __game.go('lake')");
    check('휴대폰: 채팅 서버 연결', await m.until('__game.state().online', 20000));
    check('조이스틱과 버튼이 보인다', await m.ev("['stick', 'btnFish', 'btnChat'].every(id => document.getElementById(id).offsetParent !== null)"));

    // 조이스틱으로 걷는 동안 다른 손가락으로 둘러본다
    const s0 = (await m.state()).pos, c = await center('stick');
    await touch('touchStart', [{ x: c.x, y: c.y, id: 1 }]);
    await touch('touchStart', [{ x: c.x, y: c.y, id: 1 }, { x: 520, y: 180, id: 2 }]);
    await touch('touchMove', [{ x: c.x, y: c.y - 60, id: 1 }, { x: 560, y: 180, id: 2 }]);
    const reached = await m.until('__game.state().pos.z < 1');
    await touch('touchEnd', []);
    const s1 = (await m.state()).pos;
    check('조이스틱을 위로 밀면 앞으로 간다', reached, s1);
    check('다른 손가락을 끌면 시점이 돈다', Math.abs(s1.yaw - s0.yaw) > .1, [s0.yaw, s1.yaw]);
    await sleep(500);
    const s2 = (await m.state()).pos;
    check('손을 떼면 멈춘다', s2.z === s1.z && s2.x === s1.x, [s1, s2]);

    // 낚시 버튼 (입질·당기기는 페이지 안에서 누르고 뗀다)
    await tap('btnFish');
    check('낚시 버튼을 누르면 던진다', (await m.state()).fishing.phase === 'waiting', (await m.state()).fishing);
    const caught = await m.ev(`new Promise(done => {
      const b = document.getElementById('btnFish'); const seen = []; let holding = false; const end = performance.now() + 30000;
      const press = on => { holding = on; b.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 9, bubbles: true })); };
      (function f() {
        const s = __game.state().fishing;
        if (seen[seen.length - 1] !== s.phase) seen.push(s.phase);
        if (s.phase === 'caught' || s.phase === 'lost' || performance.now() > end) { press(false); return done(seen); }
        if (s.phase === 'bite' && !holding) press(true);
        if (s.phase === 'reeling' && (s.tension < 0.5) !== holding) press(!holding);
        requestAnimationFrame(f); })(); })`);
    check('버튼으로 입질 → 당기기 → 잡기', caught.join() === 'waiting,bite,reeling,caught', caught);
    await m.shot('05-mobile-field');
    await a.shot('11-pc-menu');

    // 채팅
    await a.ev("__game.go('lake')");
    await m.until('__game.state().peers.length === 1');
    await tap('btnChat');
    check('채팅 버튼을 누르면 입력칸에 커서', await m.until("document.activeElement.id === 'chatLine'", 3000));
    await m.send('Input.insertText', { text: '폰에서 인사' });
    await m.shot('06-mobile-chat');
    await tap('btnSend');
    check('보내기 버튼으로 PC 쪽에 도착', await a.until("document.getElementById('chatLog').textContent.includes('병식이폰에서 인사')"));
    check('보낸 뒤 입력칸이 닫힌다', await m.ev("document.getElementById('chatEntry').classList.contains('hidden')"));

    // 조작법 직접 고르기
    await tap('btnMap');
    await m.ev(`document.querySelector('[data-control="pc"]').click()`);
    check('PC 를 고르면 터치 버튼이 사라진다', (await m.state()).control === 'pc' && !(await m.ev("document.body.classList.contains('touch')")));
    await m.send('Page.reload');
    await sleep(500);
    await m.until('!!window.__game', 30000);
    check('고른 조작법이 남는다', (await m.state()).control === 'pc', (await m.state()).control);
    await m.ev(`document.querySelector('[data-control="auto"]').click()`);
    check('자동으로 되돌리면 다시 터치', (await m.state()).control === 'touch', (await m.state()).control);

    // 세로 화면
    await m.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(500);
    check('세로 메뉴가 옆으로 안 넘친다', await m.ev("document.getElementById('menu').scrollWidth <= 390"), await m.ev("document.getElementById('menu').scrollWidth"));
    await m.shot('07-portrait-menu');
    await m.ev("__game.go('sea')");
    await sleep(800);
    await m.shot('08-portrait-field');

    check('콘솔 오류 0', errors.length === 0, errors);
  } finally {
    chrome.kill();
    server.close();
  }
  console.log('스크린샷: ' + OUT);
  console.log(fails ? `실패 ${fails}개` : '모두 통과');
  process.exit(fails ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
