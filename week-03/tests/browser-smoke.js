/* 브라우저 자동 점검 (Node.js 22+, 크롬, 인터넷 필요)
 * 실행: node tests/browser-smoke.js [스크린샷 저장 폴더] [게임 주소, 이 폴더를 쓰려면 -] [부분: online fish phone account rename, 없으면 전부]
 * 크롬에 PC 두 사람과 휴대폰 한 사람을 띄워 실제 중계 서버를 거쳐 서로 보이기·채팅·차단·나가기와
 * 낚시(키보드·마우스·터치), 도감·살림망·장비·상점·설정을 확인한다. 부분마다 따로(동시에도) 돌릴 수 있다.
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
const PORT = 9300 + Math.floor(Math.random() * 600);
const PARTS = process.argv.slice(4).length ? process.argv.slice(4) : ['online', 'fish', 'phone', 'account', 'rename'];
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

const KEYS = { KeyQ: ['q', 81], KeyW: ['w', 87], KeyB: ['b', 66], Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Digit1: ['1', 49], KeyV: ['v', 86], KeyG: ['g', 71], KeyD: ['d', 68] };

// 받는 길이 끊긴 상황 만들기: __deafen() 을 부르면 그때까지 연 소켓은 아무것도 못 받는다(보내기는 된다)
const DEAFEN = `(() => {
  const Real = WebSocket, made = [];
  window.WebSocket = class extends Real {
    constructor(u, p) { super(u, p); made.push(this); this.addEventListener('message', e => { if (this.deaf) e.stopImmediatePropagation(); }); }
  };
  window.__deafen = () => made.forEach(s => { s.deaf = true; });
  window.__sockets = () => made.length;
})()`;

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
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(who + ' ' + d.params.args.map(a => a.value || a.description).join(' ').slice(0, 800));
    // 이름 명부 서버는 두 곳이고, 하나는 꺼져 있어도 된다
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/hivemq|mosquitto/.test(d.params.entry.text + d.params.entry.url)) errors.push(who + ' ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  };
  const send = (method, params) => new Promise((res, rej) => { pending[++id] = { res, rej }; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('평가 실패: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: DEAFEN });
  await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
  const key = async (code, type) => {
    const base = { code, key: KEYS[code][0], windowsVirtualKeyCode: KEYS[code][1] };
    const text = code === 'Enter' ? '\r' : KEYS[code][0].length === 1 ? KEYS[code][0] : undefined;
    if (type !== 'up') await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown', text }, base));
    if (type !== 'down') await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
  };
  return {
    send, ev, key,
    state: () => ev('JSON.parse(JSON.stringify(__game.state()))'),
    until: async (expr, ms = 15000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await ev(expr)) return true;
      return false;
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

// 입질에 채고 장력을 지키는 낚시꾼. press 는 페이지 안에서 버튼을 누르고 떼는 코드
const autoplay = press => `new Promise(done => {
  const seen = []; let holding = false; const end = performance.now() + 60000;
  const press = ${press};
  (function f() {
    const s = __game.state().fishing;
    if (seen[seen.length - 1] !== s.phase) seen.push(s.phase);
    if (s.phase === 'caught' || s.phase === 'lost' || performance.now() > end) { if (holding) press(false); return done(seen); }
    if (s.phase === 'bite' && !holding) { holding = true; press(true); }
    else if (s.phase === 'reeling' && (s.tension < 0.55 && s.mood !== 'jump') !== holding) { holding = !holding; press(holding); }
    requestAnimationFrame(f);
  })();
})`;
const BY_KEY = "on => document.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: 'Space', bubbles: true }))";
const BY_TOUCH = "on => document.getElementById('btnFish').dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 9, bubbles: true }))";
const has = (seen, ...phases) => phases.every(p => seen.includes(p));

const PLACES = 5;
let base;
async function enter(p, nick, room, more = '') {
  await p.send('Page.navigate', { url: base + '?room=' + room + '&hour=10&weather=clear' + more });
  check(nick + ': 게임이 열린다', await p.until(`!!window.__game && document.querySelectorAll("#places button").length === ${PLACES}`, 40000));
}
async function join(p, nick, place = 'lake') {
  await p.ev(`document.getElementById('nick').value = '${nick}'; __game.go('${place}')`);
  check(nick + ': 채팅 서버 연결', await p.until("__game.state().mode === 'field' && __game.state().online", 20000), [await p.ev("document.getElementById('hudNet').textContent"), errors]);
}
const newRoom = () => 'test-' + Math.random().toString(36).slice(2, 10);
const sayTo = p => text => p.key('Enter').then(() => p.ev(`document.getElementById('chatLine').value = ${JSON.stringify(text)}`)).then(() => p.key('Enter'));

// 두 사람이 만나 말하고, 끊기고, 떠난다
async function online() {
  const a = await player('A'), b = await player('B'), room = newRoom();
  await Promise.all([[a, '갑돌이'], [b, '을순이']].map(async ([p, nick]) => { await enter(p, nick, room, '&quality=high'); await join(p, nick); }));
  check('서로 보인다', await a.until("__game.state().peers.some(p => p.nick === '을순이') && __game.state().shown === 1")
    && await b.until("__game.state().peers.some(p => p.nick === '갑돌이') && __game.state().shown === 1"), [await a.state(), await b.state()]);

  const z0 = (await b.state()).peers[0].z;
  await a.key('KeyW', 'down'); await a.until('__game.state().pos.z < -1.5'); await a.key('KeyW', 'up');
  check('움직이면 상대 화면에도 반영', await b.until(`__game.state().peers[0].z < ${z0 - 1.5}`), (await b.state()).peers);

  // ---- 채팅 ----
  await a.key('Enter');
  check('Enter 로 채팅창', (await a.ev('document.activeElement.id')) === 'chatLine');
  await a.send('Input.insertText', { text: '월척이다 <img src=x> 12345 67890' });
  await a.ev("document.getElementById('chatLine').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))");
  check('한글 조합 중 Enter 는 안 보낸다', (await a.ev("document.getElementById('chatLine').value")).length > 0);
  const before = (await a.state()).pos;
  await a.key('KeyW', 'down'); await sleep(400); await a.key('KeyW', 'up');
  const after = (await a.state()).pos;
  check('채팅 중에는 안 움직인다', before.z === after.z, { before, after });
  await a.ev("document.getElementById('chatLine').value = '월척이다 <img src=x> 12345 67890'");
  await a.key('Enter');
  check('보내면 창이 닫히고 다시 열리지 않는다', await a.ev("document.getElementById('chatEntry').classList.contains('hidden') && document.activeElement.id !== 'chatLine'"));
  const got = "document.getElementById('chatLog').textContent.includes('갑돌이월척이다 <img src=x> 12345 67890')";
  check('상대에게 친 그대로 도착', await b.until(got), await b.ev("document.getElementById('chatLog').textContent"));
  check('태그는 글자로만 보인다', await b.ev("!document.querySelector('#chatLog img')"));
  check('보낸 사람 화면에도 남는다', await a.ev(got));

  const sayNow = sayTo(a);
  for (let i = 1; i <= 25; i++) await sayNow('도배 ' + i);
  const missing = "Array.from({ length: 25 }, (_, i) => '도배 ' + (i + 1)).filter(t => !Array.from(document.querySelectorAll('#chatLog p')).some(p => p.lastChild.textContent === t))";
  check('연달아 25번 보내도 전부 도착', await b.until(missing + '.length === 0', 20000), { 안온것: await b.ev(missing) });
  await a.key('KeyW', 'down');
  for (let i = 1; i <= 6; i++) { await sayNow('걸으며 ' + i); await a.ev("document.getElementById('chatLine').blur()"); await a.key('KeyW', 'down'); await sleep(250); }
  await a.key('KeyW', 'up');
  check('걸으면서 말해도 전부 도착', await b.until("[1, 2, 3, 4, 5, 6].every(i => document.getElementById('chatLog').textContent.includes('걸으며 ' + i))", 15000));
  const long = '긴 말도 끝까지 간다 '.repeat(30).trim();
  await sayNow(long);
  check('300자 넘는 긴 말도 잘리지 않는다', await b.until(`document.getElementById('chatLog').textContent.includes(${JSON.stringify(long)})`), long.length);
  await sleep(400);
  await b.shot('01-chat-and-bubble');
  await a.key('Digit1');
  check('1 키로 감정표현', await a.ev("!document.getElementById('selfEmote').classList.contains('hidden')"));
  await sleep(300);
  await b.shot('02-emote');

  // 연결은 살아 있는데 아무것도 안 오는 상태(공개 서버에서 실제로 겪었다)
  const sockets = await a.ev('__sockets()');
  await a.ev('__deafen()');
  check('받는 길이 끊기면 스스로 새로 연결한다', await a.until(`__sockets() > ${sockets} && __game.state().online`, 30000), [sockets, await a.ev('__sockets()'), (await a.state()).online]);
  await b.key('Enter');
  await b.ev("document.getElementById('chatLine').value = '다시 들려?'");
  await b.key('Enter');
  check('되살아난 뒤에는 남의 말이 다시 들린다', await a.until("document.getElementById('chatLog').textContent.includes('다시 들려?')", 10000));

  await a.ev("document.getElementById('btnMap').click()");
  check('지도로 나가면 상대 화면에서 사라진다', await b.until('__game.state().peers.length === 0 && __game.state().shown === 0', 5000), (await b.state()).peers);
  await a.ev("__game.go('lake')");
  check('다시 들어오면 보인다', await b.until('__game.state().peers.length === 1'));
  await b.until("!!document.querySelector('#people button')");
  await b.ev("document.querySelector('#people button').click()");
  await sayNow('차단 확인용');
  await sleep(2500);
  check('차단한 사람은 말도 모습도 안 보인다',
    await b.ev("!document.getElementById('chatLog').textContent.includes('차단 확인용')") && (await b.state()).peers.length === 0, await b.state());

  // 다른 장소는 서로 안 보인다
  await a.ev("__game.go('sea')"); await b.ev("__game.go('river')");
  await sleep(2500);
  check('장소가 다르면 안 보인다', (await a.state()).peers.length === 0 && (await b.state()).peers.length === 0);
}

// 혼자 낚고, 팔고, 사고, 강화한다
async function fish() {
  const a = await player('A'), b = await player('B'), room = newRoom();
  await enter(a, '갑돌이', room, '&quality=high');
  await sleep(1500);
  await a.shot('00-menu');
  check('레벨이 모자란 낚시터는 못 간다', await a.ev("__game.go('glacier'), new Promise(r => setTimeout(() => r(__game.state().mode === 'menu'), 900))"));
  await join(a, '갑돌이');
  await enter(b, '을순이', room, '&quality=low');
  await join(b, '을순이');
  await a.until("__game.state().peers.length === 1");

  let seen = [];
  for (let tries = 0; tries < 4; tries++) {
    await a.key('Space', 'down'); await sleep(450);
    if (!tries) {
      check('누르고 있으면 힘이 모인다', (await a.state()).fishing.phase === 'charge', (await a.state()).fishing);
      await a.shot('03-charge');
    }
    await a.key('Space', 'up');
    if (!tries) {
      await sleep(1200);
      await a.shot('04-waiting');
      check('상대 화면에 내 찌가 보인다', await b.until("!!(__game.state().peers[0] && __game.state().peers[0].bob)", 4000), (await b.state()).peers);
      await a.until("['bite', 'reeling'].includes(__game.state().fishing.phase)", 15000);
      await a.ev(`new Promise(done => { ${''}
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })); setTimeout(() => done(1), 500); })`);
      await a.shot('05-fight');
    }
    seen = await a.ev(autoplay(BY_KEY));
    const s = await a.state();
    if (s.fishing.phase === 'caught' && !s.fishing.fish.junk) break;
    await sleep(400);
  }
  const caughtState = await a.state();
  check('던지기 → 입질 → 당기기 → 잡기', caughtState.fishing.phase === 'caught', [seen, caughtState.fishing]);
  await a.until("!document.getElementById('catch').classList.contains('hidden')", 6000); // 물고기를 들어 올린 뒤에 뜬다
  check('잡으면 카드가 뜬다', await a.ev("!document.getElementById('catch').classList.contains('hidden') && document.getElementById('catchName').textContent.length > 1"));
  check('코인과 도감이 쌓인다', caughtState.save.coins > 100 && Object.keys(caughtState.save.dex).length >= 1, caughtState.save);
  await sleep(600);
  await a.shot('06-catch');
  check('상대에게 조과 알림이 간다', await b.until("document.getElementById('chatLog').textContent.includes('갑돌이, ')", 6000), await b.ev("document.getElementById('chatLog').textContent.slice(-200)"));

  // ---- 진짜 마우스 ----
  await sleep(900);
  const mouse = (type, x, y, buttons) => a.send('Input.dispatchMouseEvent', { type, x, y, button: buttons || type === 'mouseReleased' ? 'left' : 'none', buttons, clickCount: 1 });
  await mouse('mousePressed', 480, 270, 1); await mouse('mouseReleased', 480, 270, 0); await sleep(400);
  check('PC: 클릭하면 마우스가 잠긴다', await a.ev('!!document.pointerLockElement'));
  const yaw0 = (await a.state()).pos.yaw;
  await mouse('mouseMoved', 540, 270, 0); await mouse('mouseMoved', 600, 270, 0); await sleep(300);
  const yaw1 = (await a.state()).pos.yaw;
  check('PC: 마우스를 움직이면 시점이 돈다', Math.abs(yaw1 - yaw0) > .05, [yaw0, yaw1]);
  await mouse('mousePressed', 600, 270, 1); await sleep(400);
  check('PC: 마우스를 누르고 있으면 힘이 모인다', (await a.state()).fishing.phase === 'charge', (await a.state()).fishing);
  await mouse('mouseReleased', 600, 270, 0); await sleep(150);
  check('PC: 놓으면 던진다', ['flying', 'waiting'].includes((await a.state()).fishing.phase), (await a.state()).fishing);
  await a.ev('document.exitPointerLock()');

  // ---- 도감 · 살림망 · 장비 · 상점 ----
  const tab = id => a.ev(`document.querySelector('#tabs [data-tab=${id}]').click()`), saved = async () => (await a.state()).save;
  await a.key('KeyB');
  check('B 키로 도감 (모든 물고기)', await a.ev("!document.getElementById('panel').classList.contains('hidden') && document.querySelectorAll('.fish').length === DATA.all.length"), await a.ev("document.querySelectorAll('.fish').length"));
  await sleep(400);
  await a.shot('07-dex');
  await a.key('Escape');
  check('Esc 로 창이 닫힌다', await a.until("!UI.tab() && (document.getElementById('panel').classList.contains('hidden') || getComputedStyle(document.getElementById('panel')).pointerEvents === 'none')", 1500));

  await a.key('KeyV');
  await sleep(400);
  await a.shot('08-bag');
  const bag0 = await saved();
  check('잡은 물고기가 살림망에 있다', bag0.bag.length >= 1, bag0.bag);
  await a.ev("document.querySelector('[data-sell=all]').click()");
  await sleep(200);
  const bag1 = await saved();
  check('모두 팔면 비고 코인이 는다', bag1.bag.length === 0 && bag1.coins > bag0.coins, [bag0.coins, bag1.coins, bag1.bag]);

  await a.ev("__game.state().save.coins = 5000; __game.state().save.xp = 1000");
  await tab('shop');
  await a.ev("document.querySelector('[data-item=\"rod:carbon\"]').click()");
  let shop = await saved();
  check('상점에서 사면 바로 장착', shop.use.rod === 'carbon' && shop.coins === 5000 - await a.ev("DATA.rods.find(r => r.id === 'carbon').price"), shop);
  await sleep(400);
  await a.shot('09-shop');
  await tab('gear');
  const power0 = await a.ev('__game.state().gear.rod.power');
  await a.ev("document.querySelector('[data-upgrade=rod]').click()");
  await sleep(200);
  check('강화하면 실제 성능이 오르고 코인이 준다', await a.ev('__game.state().gear.rod.power') > power0 && (await saved()).coins < shop.coins, [power0, await a.ev('__game.state().gear.rod')]);
  await sleep(400);
  await a.shot('10-gear');
  await tab('quests');
  check('과제 3개', await a.ev("document.querySelectorAll('.quest').length === 3"));
  await tab('rank');
  check('랭킹에 내 최대어', await a.ev("!!document.querySelector('#panelBody li.mine')"), await a.ev("document.getElementById('panelBody').textContent"));
  await tab('settings');
  await a.ev("document.querySelector('[data-set=\"music:false\"]').click()");
  await a.key('Escape');

  // ---- 다른 낚시터 ----
  await a.ev("__game.state().save.xp = 1e6; UI.tab() || document.querySelector('#hudButtons [data-open=gear]').click(); document.querySelector('[data-upgrade=rod]').click()");
  await a.key('Escape');
  for (const id of ['river', 'reservoir', 'sea', 'glacier']) {
    await a.ev(`__game.go('${id}')`);
    check('이동: ' + id, await a.until(`document.getElementById('hudPlace').textContent === DATA.places.find(p => p.id === '${id}').name`, 8000));
    await sleep(1300);
    await a.shot('11-' + id);
  }

  await a.send('Page.reload');
  await sleep(500);
  await a.until('!!window.__game', 40000);
  const s = await a.state();
  check('새로고침해도 닉네임·코인·장비·강화·도감이 남는다', s.nick === '갑돌이' && s.save.use.rod === 'carbon' && s.gear.rod.plus >= 2 && Object.keys(s.save.dex).length >= 1, s.save);
  check('음악 끄기가 남는다', await a.ev("JSON.parse(localStorage.getItem('week03.settings')).music === false"));
}

// 휴대폰 한 사람과 PC 한 사람
async function phone() {
  const a = await player('A'), room = newRoom(), url = base + '?room=' + room + '&hour=10&weather=clear';
  await enter(a, '갑돌이', room, '&quality=low');
  await join(a, '갑돌이');
  const m = await player('M');
  await m.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await m.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await m.send('Page.navigate', { url });
  await m.until(`!!window.__game && document.querySelectorAll("#places button").length === ${PLACES}`, 40000);
  let ms = await m.state();
  check('휴대폰은 자동으로 터치 조작 + 가벼운 그래픽', ms.control === 'touch' && ms.quality === 'low', [ms.control, ms.quality]);
  await m.shot('11-mobile-menu');
  const center = id => m.ev(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  const touch = (type, points) => m.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const tap = async id => { const p = await center(id); await touch('touchStart', [p]); await touch('touchEnd', []); };

  await m.ev("document.getElementById('nick').value = '병식이'; __game.go('lake')");
  check('휴대폰: 채팅 서버 연결', await m.until('__game.state().online', 20000));
  check('조이스틱과 버튼이 보인다', await m.ev("['stick', 'btnFish', 'btnChat', 'btnEmote'].every(id => document.getElementById(id).offsetParent !== null)"));

  // 조이스틱으로 걷는 동안 다른 손가락으로 둘러본다
  const s0 = (await m.state()).pos, c = await center('stick');
  await touch('touchStart', [{ x: c.x, y: c.y, id: 1 }]);
  await touch('touchStart', [{ x: c.x, y: c.y, id: 1 }, { x: 520, y: 180, id: 2 }]);
  await touch('touchMove', [{ x: c.x, y: c.y - 60, id: 1 }, { x: 560, y: 180, id: 2 }]);
  const reached = await m.until('__game.state().pos.z < -1');
  await touch('touchEnd', []);
  const s1 = (await m.state()).pos;
  check('조이스틱을 위로 밀면 앞으로 간다', reached, s1);
  check('다른 손가락을 끌면 시점이 돈다', Math.abs(s1.yaw - s0.yaw) > .1, [s0.yaw, s1.yaw]);
  await sleep(500);
  const s2 = (await m.state()).pos;
  check('손을 떼면 멈춘다', s2.z === s1.z && s2.x === s1.x, [s1, s2]);

  // 낚시 버튼: 진짜 터치로 꾹 눌렀다 뗀다
  const f = await center('btnFish');
  await touch('touchStart', [f]); await sleep(450);
  check('던지기 버튼을 누르고 있으면 힘이 모인다', (await m.state()).fishing.phase === 'charge', (await m.state()).fishing);
  await m.shot('12-mobile-charge');
  await touch('touchEnd', []); await sleep(100);
  check('떼면 던진다', ['flying', 'waiting'].includes((await m.state()).fishing.phase), (await m.state()).fishing);
  const caught = await m.ev(autoplay(BY_TOUCH));
  check('버튼으로 입질 → 당기기 → 잡기', has(caught, 'bite', 'reeling', 'caught'), caught);
  await sleep(500);
  await m.shot('13-mobile-catch');

  // 채팅
  await a.ev("__game.go('lake')");
  await m.until('__game.state().peers.length === 1');
  await tap('btnChat');
  check('채팅 버튼을 누르면 입력칸에 커서', await m.until("document.activeElement.id === 'chatLine'", 3000));
  await m.send('Input.insertText', { text: '폰에서 인사' });
  await m.shot('14-mobile-chat');
  await tap('btnSend');
  check('보내기 버튼으로 PC 쪽에 도착', await a.until("document.getElementById('chatLog').textContent.includes('병식이폰에서 인사')"));
  check('보낸 뒤 입력칸이 닫힌다', await m.ev("document.getElementById('chatEntry').classList.contains('hidden')"));

  // 조작법·화질 직접 고르기
  await m.ev("document.querySelector('#hudButtons [data-open=settings]').click()");
  await m.shot('15-mobile-settings');
  await m.ev("document.querySelector('[data-set=\"quality:high\"]').click()");
  await sleep(1500);
  check('설정에서 화질을 바꾼다', (await m.state()).quality === 'high', (await m.state()).quality);
  await m.ev("document.querySelector('[data-set=\"control:pc\"]').click()");
  check('PC 를 고르면 터치 버튼이 사라진다', (await m.state()).control === 'pc' && !(await m.ev("document.body.classList.contains('touch')")));
  await m.send('Page.reload');
  await sleep(500);
  await m.until('!!window.__game', 40000);
  ms = await m.state();
  check('고른 조작법과 화질이 남는다', ms.control === 'pc' && ms.quality === 'high', [ms.control, ms.quality]);
  await m.ev(`document.querySelector('#controlRow [data-control="auto"]').click()`);
  check('자동으로 되돌리면 다시 터치', (await m.state()).control === 'touch', (await m.state()).control);

  // 세로 화면
  await m.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(700);
  check('세로 메뉴가 옆으로 안 넘친다', await m.ev("document.getElementById('menu').scrollWidth <= 390"), await m.ev("document.getElementById('menu').scrollWidth"));
  await m.shot('16-portrait-menu');
  await m.ev("__game.go('sea')");
  await sleep(1200);
  await m.shot('17-portrait-field');
}

// 가입 창을 다루는 손
const fill = (p, nick, pass, again) => p.ev(`(() => { const set = (id, v) => { if (v !== null) document.getElementById(id).value = v; }; set('accNick', ${JSON.stringify(nick)}); set('accPass', ${JSON.stringify(pass)}); set('accAgain', ${JSON.stringify(again === undefined ? null : again)}); document.getElementById('accGo').click(); })()`);
const inside = p => p.until("!!window.__game && !document.getElementById('menu').classList.contains('gated') && !document.getElementById('logout').classList.contains('hidden')", 45000);
const error = p => p.until("!!document.getElementById('accError').textContent", 30000).then(() => p.ev("document.getElementById('accError').textContent"));
const gate = p => p.until("!!window.__game && document.getElementById('menu').classList.contains('gated')", 40000);
// 명부에 남긴 점검용 이름을 치운다
const tidyNames = (p, room, ...names) => p.ev(`Promise.all(['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'].map(async url => {
  const spots = await Promise.all(${JSON.stringify(names)}.map(Account.seat)), c = mqtt.connect(url, { reconnectPeriod: 0, connectTimeout: 6000 });
  await new Promise(r => { setTimeout(r, 7000); c.on('error', r); c.on('connect', () => Promise.all(spots.map(s => new Promise(k => c.publish('fishchat-7f3k9q/v1/names/${room}/' + s, '', { retain: true, qos: 1 }, k)))).then(r)); });
  c.end(true);
}))`);

// 가입 · 로그아웃 · 로그인 · 겹치는 닉네임 · Q 로 마우스 풀기
async function account() {
  const a = await player('A'), b = await player('B'), room = newRoom(), more = '&account=1', name = '점검' + Math.random().toString(36).slice(2, 7);
  // 전부터 하던 사람: 비밀번호만 만든다
  await enter(a, name, room);
  await join(a, name);
  await a.ev("(() => { const s = JSON.parse(localStorage.getItem('week03.save')); s.coins = 4321; localStorage.setItem('week03.save', JSON.stringify(s)); })()");
  await Promise.all([enter(a, name, room, more), enter(b, '새 사람', room, more)]);
  check('하던 사람은 비밀번호만 만든다', await gate(a) && await a.ev(`document.getElementById('accNick').value === '${name}' && !document.getElementById('accNick').readOnly && document.getElementById('accGo').textContent === '비밀번호 만들기'`));
  check('처음 온 사람은 회원가입이 나온다', await gate(b) && await b.ev("document.getElementById('accTitle').textContent === '회원가입' && !document.getElementById('accNick').readOnly"));
  check('가입 단추가 바로 보인다', await b.ev("document.getElementById('accGo').getBoundingClientRect().bottom <= innerHeight") && await a.ev("document.getElementById('accGo').getBoundingClientRect().bottom <= innerHeight"));
  await b.shot('30-signup'); await a.shot('31-old-player');
  await b.ev("__game.go('lake')"); await sleep(900);
  check('가입 전에는 못 들어간다', (await b.state()).mode === 'menu');
  await fill(a, null, 'fish1234', 'fish1235');
  check('비밀번호 두 개가 다르면 알려 준다', (await error(a)).includes('두 개가 달라'));
  await fill(a, null, 'fish1234', 'fish1234');
  check('비밀번호를 만들면 바로 시작한다', await inside(a), await a.ev("document.getElementById('accError').textContent"));
  let s = await a.state();
  check('닉네임과 코인이 그대로다', s.nick === name && s.save.coins === 4321, [s.nick, s.save.coins]);
  await a.shot('32-menu');

  await fill(b, name, 'other123', 'other123');
  check('이미 있는 닉네임은 못 쓴다', (await error(b)).includes('이미 쓰는'), await b.ev("document.getElementById('accError').textContent"));
  await b.shot('33-taken');
  await fill(b, name + 'B', 'other123', 'other123');
  check('다른 닉네임으로는 가입된다', await inside(b), await b.ev("document.getElementById('accError').textContent"));

  // Q: 잠긴 마우스가 풀리고, 다시 클릭하면 잡힌다
  await a.ev("__game.go('lake')");
  await a.until("__game.state().mode === 'field'"); await sleep(1200);
  const click = async () => { for (const type of ['mousePressed', 'mouseReleased']) await a.send('Input.dispatchMouseEvent', { type, x: 480, y: 200, button: 'left', clickCount: 1 }); };
  await click();
  check('클릭하면 마우스가 잡힌다', await a.until('!!document.pointerLockElement', 4000));
  await a.key('KeyQ');
  check('Q 를 누르면 마우스가 풀린다', await a.until('!document.pointerLockElement', 4000));
  await sleep(1500); await click();
  check('다시 클릭하면 또 잡힌다', await a.until('!!document.pointerLockElement', 4000));
  await a.key('Enter'); await a.key('KeyQ');
  check('채팅 중의 Q 는 글자다', await a.ev("!!document.pointerLockElement && document.getElementById('chatLine').value.toLowerCase() === 'q'"), await a.ev("document.getElementById('chatLine').value"));
  await a.ev("document.getElementById('chatLine').value = ''"); await a.key('Escape');

  // 로그아웃하고 다시 로그인
  await a.ev("document.querySelector('#hudButtons [data-open=settings]').click()"); await sleep(400);
  await a.shot('34-settings');
  await a.ev("[...document.querySelectorAll('#panelBody button')].find(b => b.textContent === '로그아웃').click()");
  await sleep(1200);
  check('로그아웃하면 로그인 창이 나온다', await gate(a) && await a.ev(`document.getElementById('accTitle').textContent === '로그인' && document.getElementById('accNick').value === '${name}'`));
  check('로그아웃하면 저장이 안 보인다', (await a.state()).save.coins !== 4321);
  await fill(a, name, 'fish9999');
  check('틀린 비밀번호는 안 된다', (await error(a)) === '비밀번호가 틀렸어');
  await a.shot('35-login');
  await fill(a, name, 'fish1234');
  check('맞는 비밀번호로 다시 들어온다', await inside(a));
  s = await a.state();
  check('하던 데부터 이어진다', s.nick === name && s.save.coins >= 4321, [s.nick, s.save.coins]);
  await a.send('Page.reload'); await sleep(800);
  check('새로고침해도 로그인돼 있다', await inside(a) && (await a.state()).nick === name);

  // 휴대폰 크기
  await b.ev("document.getElementById('logout').click()"); await sleep(1200); await gate(b);
  await b.ev("document.querySelector('#accTabs [data-view=signup]').click()");
  for (const [w, h, shot] of [[390, 844, '36-signup-portrait'], [844, 390, '37-signup-landscape']]) {
    await b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }); await sleep(500);
    check(`가입 창이 ${w}×${h} 에서 옆으로 안 넘치고 단추까지 닿는다`, await b.ev("(() => { const m = document.getElementById('menu'), g = document.getElementById('accGo'); g.scrollIntoView({ block: 'nearest' }); const r = g.getBoundingClientRect(), ok = m.scrollWidth <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1; m.scrollTop = 0; return ok; })()"));
    await b.shot(shot);
  }
  await tidyNames(a, room, name, name + 'B');
}

// 닉네임 바꾸기
async function rename() {
  const b = await player('B'), room = newRoom(), name = '점검' + Math.random().toString(36).slice(2, 7);
  await enter(b, name, room, '&account=1'); await gate(b);
  // 다른 사람이 먼저 등록해 둔 이름
  await b.ev(`Account.newKey(Date.now() - 60000).then(own => Account.claim({ mqtt, urls: ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], base: 'fishchat-7f3k9q/v1/names/${room}', nick: '${name}', own }))`);
  await fill(b, name + 'B', 'other123', 'other123');
  check('가입된다', await inside(b), await b.ev("document.getElementById('accError').textContent"));
  // 휴대폰에서 닉네임 바꾸기: 진짜 터치와 글자 입력으로
  const other = name + 'B', fresh = name + 'C';
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await b.send('Page.reload'); await sleep(800); await inside(b); await sleep(600);
  const tap = async id => { const p = await b.ev(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`); await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250); };
  await b.shot('40-phone-menu');
  check('첫 화면이 옆으로 안 넘친다', await b.ev("document.getElementById('menu').scrollWidth <= innerWidth"));
  const change = async to => { await tap('nickEdit'); await b.send('Input.insertText', { text: to }); await b.shot('41-phone-rename'); await tap('nickSave'); };
  await change(name);
  check('휴대폰: 남이 쓰는 닉네임으로는 못 바꾼다', await b.until("document.getElementById('nickNote').textContent.includes('이미 쓰는')", 30000), await b.ev("document.getElementById('nickRow').textContent"));
  await b.shot('42-phone-rename-taken');
  await tap('nickCancel');
  await change(fresh);
  check('휴대폰: 닉네임이 바뀐다', await b.until(`__game.state().nick === '${fresh}' && document.getElementById('nick').value === '${fresh}'`, 30000), [(await b.state()).nick, await b.ev("document.getElementById('nickNote').textContent")]);
  await b.send('Page.reload'); await sleep(800);
  check('새로고침해도 바뀐 닉네임이다', await inside(b) && (await b.state()).nick === fresh);
  // 낚시터 안에서는 설정에서 바꾼다
  await b.ev("__game.go('lake')"); await b.until("__game.state().mode === 'field'"); await sleep(1200);
  await b.ev("document.querySelector('#hudButtons [data-open=settings]').click()"); await sleep(500);
  await b.ev(`(() => { const i = document.getElementById('renameLine'); i.value = '${other}'; i.form.querySelector('button').click(); })()`);
  check('설정에서도 바뀐다. 전에 쓰던 이름도 다시 쓸 수 있다', await b.until(`__game.state().nick === '${other}'`, 30000), (await b.state()).nick);
  await b.shot('43-phone-settings');
  await b.send('Page.reload'); await sleep(800); await inside(b);
  await tidyNames(b, room, name, other, fresh);
}

async function main() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : 'http://127.0.0.1:' + server.address().port + '/';
  const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, ...gpu,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  // 어디서 멈춰도 크롬을 끄고 끝낸다
  setTimeout(() => { console.log('시간 초과', errors); chrome.kill(); process.exit(1); }, 420000).unref();
  try {
    for (let i = 0; i < 100; i++) { await sleep(200); try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; } catch (e) { /* 아직 */ } }
    for (const part of PARTS) { console.log('[' + part + ']'); await { online, fish, phone, account, rename }[part](); }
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
