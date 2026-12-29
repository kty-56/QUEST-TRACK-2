/* 브라우저 자동 점검 (Node.js 22+, 크롬, 인터넷 필요)
 * 실행: node tests/browser-smoke.js [스크린샷 저장 폴더] [게임 주소, 이 폴더를 쓰려면 -] [부분: first hands online fish phone account rename, 없으면 전부]
 * 크롬에 PC 두 사람과 휴대폰 한 사람을 띄워 실제 중계 서버를 거쳐 서로 보이기·채팅·차단·나가기와
 * 낚시(키보드·마우스·터치), 도감·살림망·장비·상점·설정을 확인한다. first 는 처음 온 사람이 가입하고 안내를 따라
 * 첫 물고기를 팔 때까지, hands 는 마우스와 자판의 편한 길(스스로 잡히는 마우스, 창 단축키)이다. 부분마다 따로 돌릴 수 있다.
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
const PARTS = process.argv.slice(4).length ? process.argv.slice(4) : ['first', 'hands', 'online', 'fish', 'phone', 'account', 'rename'];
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

const KEYS = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowRight: ['ArrowRight', 39], Digit1: ['1', 49] };
for (const c of 'QWEADSCBNMVGFHTJL') KEYS['Key' + c] = [c.toLowerCase(), c.charCodeAt(0)];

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
  const mouse = (type, x, y, down) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: down ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const click = async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, true); await mouse('mouseReleased', x, y); };
  return {
    send, ev, key, mouse, click,
    // 화면에 보이는 그 자리를 진짜 마우스로 누른다
    press: async sel => {
      const at = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      if (!at) throw new Error('화면에 없다: ' + sel);
      await click(at.x, at.y);
    },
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
const BY_TOUCH = "on => document.getElementById('btnFish').dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 9, pointerType: 'touch', bubbles: true }))";
const has = (seen, ...phases) => phases.every(p => seen.includes(p));

const PLACES = 14;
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

// 처음 온 사람: 가입하면 바로 낚시터, 안내가 시키는 대로만 해서 첫 물고기를 낚아 판다. 전부 진짜 마우스와 자판으로
async function first() {
  const p = await player('처음'), room = newRoom(), name = '점검' + Math.random().toString(36).slice(2, 7), at = "__game.state().lesson", X = 480, Y = 230;
  await enter(p, name, room, '&account=1&lesson=1&quality=low'); await gate(p);
  await p.press('#accNick'); await p.send('Input.insertText', { text: name });
  await p.press('#accPass'); await p.send('Input.insertText', { text: 'fish1234' });
  await p.press('#accAgain'); await p.send('Input.insertText', { text: 'fish1234' });
  await p.key('Enter');
  check('가입하면 고를 것 없이 바로 첫 낚시로 간다', await p.until("!!window.__game && __game.state().mode === 'field' && __game.state().lesson === 'look'", 60000), await p.ev("document.getElementById('accError').textContent"));
  await sleep(800);
  check('안내 중에는 다른 것이 안 보인다', await p.ev("['info', 'notes', 'hudButtons', 'chat'].every(id => getComputedStyle(document.getElementById(id)).visibility === 'hidden')"));
  check('마우스가 안 잡혔으면 클릭하라고 말한다', (await p.state()).locked || await p.ev("document.getElementById('prompt').textContent.includes('클릭')"), await p.ev("document.getElementById('prompt').textContent"));
  await p.click(X, Y);
  check('클릭하면 마우스가 잡힌다', await p.until('!!document.pointerLockElement', 4000));
  await p.shot('50-first-look');
  let mx = X;
  const turn = async dx => { for (let left = dx; Math.abs(left) > 1;) { const d = Math.max(-40, Math.min(40, left)); left -= d; if (mx + d < 60 || mx + d > 900) { mx = X; await p.mouse('mouseMoved', mx, Y); } mx += d; await p.mouse('mouseMoved', Math.round(mx), Y); await sleep(14); } };
  await turn(260); await turn(-520);
  check('둘러보면 걷기로 넘어간다', await p.until(`${at} === 'walk'`, 3000), await p.ev(at));
  // 빛이 어디 있는지는 화면이 말해 준다. 그쪽으로 고개를 돌려서 W
  check('가야 할 곳이 화면에 보인다', await p.ev("!document.getElementById('way').classList.contains('hidden') && /[0-9]m/.test(document.getElementById('way').textContent)"));
  for (let i = 0; i < 40; i++) {
    const off = await p.ev("(() => { const q = __game.state().pos, e = Math.atan2(q.x, q.z - .6) - q.yaw; return Math.atan2(Math.sin(e), Math.cos(e)); })()");
    if (Math.abs(off) < .08) break;
    await turn(Math.max(-110, Math.min(110, -off / .0022)));
  }
  await p.shot('51-first-walk');
  await p.key('KeyW', 'down');
  check('빛까지 걸으면 던지기로 넘어간다', await p.until(`${at} === 'cast'`, 12000), [await p.ev(at), (await p.state()).pos]);
  await p.key('KeyW', 'up');
  let caught = false, minus = 0;
  for (let tries = 0; tries < 3 && !caught; tries++) {
    await p.mouse('mousePressed', X, Y, true);
    await p.until("__game.state().fishing.power > .9", 4000); await p.mouse('mouseReleased', X, Y);
    if (!tries) check('놓으면 기다리기로 넘어간다', await p.until(`${at} === 'wait'`, 5000), await p.ev(at));
    if (!tries) await p.shot('52-first-wait');
    await p.until("__game.state().fishing.phase === 'bite'", 12000);
    await p.click(X, Y);
    // 화면이 시키는 것만 한다: 감아·놔, 왼쪽·오른쪽
    let held = false, side = '';
    for (const end = Date.now() + 45000; Date.now() < end;) {
      const s = JSON.parse(await p.ev("JSON.stringify({ phase: __game.state().fishing.phase, act: document.getElementById('fight').dataset.act, left: document.getElementById('sideL').classList.contains('on'), right: document.getElementById('sideR').classList.contains('on') })"));
      if (s.phase !== 'reeling') { caught = s.phase === 'caught'; break; }
      const pull = s.act === 'hold', to = s.left ? 'KeyA' : s.right ? 'KeyD' : '';
      if (pull !== held) { await p.mouse(pull ? 'mousePressed' : 'mouseReleased', X, Y, pull); held = pull; }
      if (to !== side) { if (side) await p.key(side, 'up'); if (to) await p.key(to, 'down'); side = to; }
      if (!minus++) await p.shot('53-first-fight');
      await sleep(30);
    }
    if (held) await p.mouse('mouseReleased', X, Y);
    if (side) await p.key(side, 'up');
    if (!caught) await sleep(900);
  }
  check('시키는 대로만 하면 첫 물고기가 잡힌다', caught, (await p.state()).fishing);
  check('잡으면 살림망을 열라고 한다', await p.until(`${at} === 'bag' && document.getElementById('prompt').textContent.includes('살림망')`, 5000), await p.ev("document.getElementById('prompt').textContent"));
  await sleep(2200); await p.shot('54-first-caught');
  await p.key('KeyV'); await sleep(400);
  check('팔 단추에 찌가 매달려 있다', await p.ev("!!document.querySelector('[data-sell=all].aim .bob')"));
  await p.shot('55-first-sell');
  const before = (await p.state()).save.coins;
  await p.press('[data-sell=all]'); await sleep(700);
  const s = await p.state();
  check('팔면 안내가 끝나고 선물을 받는다', s.lesson === null && s.save.guide.learned && s.save.coins >= before + 150, [s.lesson, before, s.save.coins]);
  check('마우스가 스스로 다시 잡힌다', await p.until('!!document.pointerLockElement', 3000));
  check('다음에 할 일이 나온다', await p.ev("!document.getElementById('goal').classList.contains('hidden') && document.getElementById('goal').textContent.includes('떡밥')"), await p.ev("document.getElementById('goal').textContent"));
  await sleep(500); await p.shot('56-first-end');
  await p.send('Page.reload'); await sleep(800); await inside(p);
  check('다시 오면 안내 없이 이어서 한다', await p.ev("!document.getElementById('menu').classList.contains('fresh') && __game.state().mode === 'menu' && document.getElementById('startWord').textContent === '이어서 낚시'"));
  await tidyNames(p, room, name);
}

// 마우스와 자판: 시작을 누르면 바로 잡히고, 창을 열면 풀리고, 닫으면 다시 잡힌다
async function hands() {
  const p = await player('손'), room = newRoom(), X = 480, Y = 230, tab = 'Pages.tab()', locked = '!!document.pointerLockElement';
  await enter(p, '손맛', room, '&quality=low');
  // 레벨이 모자란 곳도 전부 보이되 잠겨 있고, 눌러도 안 들어가진다
  const shut = await p.ev("[...document.querySelectorAll('#places button')].map(b => [b.offsetHeight > 20, b.classList.contains('locked'), DATA.places.find(q => q.id === b.dataset.place).lv > 1])");
  check('낚시터가 전부 보이고, 레벨이 모자란 곳만 잠겨 있다', shut.every(([seen, lock, high]) => seen && lock === high) && shut.some(r => r[1]), shut);
  await p.shot('09-places');
  await p.ev("document.querySelector('#places button.locked').click()"); await sleep(1500);
  check('잠긴 곳은 눌러도 안 들어가진다', (await p.state()).mode === 'menu');
  // 등대 바다: 뭍에서 정면으로 걸어 방파제 위로 올라간다
  await p.ev("__game.go('sea')"); await p.until("__game.state().mode === 'field'"); await sleep(1200);
  await p.ev("World.stand(5.5, 1); World.look(World.position().yaw / .0024, 0)");
  await p.key('KeyW', 'down'); const up = await p.until("__game.state().pos.z < -5", 5000); await p.key('KeyW', 'up');
  check('등대 바다의 방파제로 걸어서 올라간다', up, (await p.state()).pos);
  await p.send('Page.reload'); await sleep(500); await p.until(`!!window.__game && !document.getElementById('boot')`, 40000);
  await p.press('#start');
  check('시작을 누르면 마우스가 바로 잡힌다', await p.until(`__game.state().mode === 'field' && ${locked}`, 9000), [(await p.state()).mode, await p.ev(locked)]);
  for (const [code, name] of [['KeyM', 'map'], ['KeyV', 'bag'], ['KeyN', 'shop'], ['KeyG', 'gear'], ['KeyC', 'look'], ['KeyB', 'dex'], ['KeyJ', 'quests'], ['KeyL', 'rank']]) {
    await p.key(code);
    const open = await p.until(`${tab} === '${name}' && !document.pointerLockElement`, 3000);
    await sleep(120); await p.key(code);
    check(`${code.slice(3)} 로 ${name} 창이 열리고, 또 누르면 닫히면서 마우스가 다시 잡힌다`, open && await p.until(`!${tab} && ${locked}`, 3000), [await p.ev(tab), await p.ev(locked)]);
  }
  await p.key('Escape');
  check('Esc 로 설정이 열린다', await p.until(`${tab} === 'settings'`, 3000));
  await sleep(500); await p.key('KeyE');
  check('E 로 옆 탭', await p.until(`${tab} === 'map'`, 2000), await p.ev(tab));
  await p.key('KeyQ');
  check('Q 로 앞 탭', await p.until(`${tab} === 'settings'`, 2000), await p.ev(tab));
  await p.press('[data-pause=resume]');
  check('계속하기를 누르면 닫히고 잡힌다', await p.until(`!${tab} && ${locked}`, 3000));

  // 옷장: 거울로 입어 보고, 사서 입고, 색을 바꾼다
  await p.ev('__game.state().save.coins = 5000');
  await p.key('KeyC'); await p.until("!!document.querySelector('.closet .mirror canvas')", 3000); await sleep(300);
  check('거울에 내 모습이 보인다', await p.until("(() => { const c = document.querySelector('.mirror canvas'), d = c.getContext('2d').getImageData(c.width / 2 - 8, c.height / 2, 16, 16).data; return d.every((v, i) => i % 4 !== 3 || v > 200); })()", 6000));
  await p.press('[data-closet=top]'); await sleep(250); await p.press('[data-look="top:hoodie"]'); await sleep(250);
  const tried = (await p.state()).save, before = [tried.use.top, tried.own.top.includes('hoodie'), tried.coins];
  await p.press('[data-item="top:hoodie"]'); await sleep(250); await p.press('[data-color="2"]'); await sleep(250);
  const dressed = (await p.state()).save;
  check('입어 보기만 하면 안 사지고, 사면 바로 입는다', !before[1] && before[0] !== 'hoodie' && before[2] === 5000 && dressed.use.top === 'hoodie' && dressed.coins === 5000 - 1500, [before, dressed.use.top, dressed.coins]);
  check('옷 색을 고른다', dressed.style.c.top === 2, dressed.style);
  await p.key('KeyC'); await p.until(`!${tab} && ${locked}`, 3000);

  // 지도에서 바로 옮겨 간다. 낚시터에서 나가지 않는다
  await p.key('KeyM'); await sleep(500);
  await p.press('.pin[data-place=river]'); await sleep(200);
  if ((await p.state()).place === 'lake') { check('지도에서 고르면 설명이 나온다', await p.ev("document.querySelector('.spot h4').textContent === '여울 강'")); await p.ev("Pages.tab() === 'map' && document.querySelector('[data-go=river]') && document.querySelector('[data-go=river]').click()"); }
  check('지도에서 누르면 그 낚시터로 바로 간다', await p.until("__game.state().place === 'river'", 6000) && await p.until(locked, 4000), [(await p.state()).place, await p.ev(locked)]);
  await sleep(900);

  // 던지는 중에 창을 열면 물고기가 기다려 준다
  await p.mouse('mousePressed', X, Y, true); await sleep(420); await p.mouse('mouseReleased', X, Y);
  await p.until("__game.state().fishing.phase === 'waiting'", 5000);
  await p.key('KeyN'); await p.until(`${tab} === 'shop'`, 2000); await sleep(200);
  const t0 = (await p.state()).fishing; await sleep(900); const t1 = (await p.state()).fishing;
  check('창을 보는 동안에는 낚시가 멈춰 있다', t0.phase === t1.phase && t0.t === t1.t, [t0, t1]);
  await p.key('Escape'); await sleep(300);

  // 방금 잡은 것을 F 로 판다
  await p.ev("(() => { const s = __game.state().save; s.stats.total = 20; })()");
  let got = false;
  for (let tries = 0; tries < 5 && !got; tries++) {
    await p.until("['idle', 'caught', 'lost', 'waiting', 'bite'].includes(__game.state().fishing.phase)", 9000);
    if (['idle', 'caught', 'lost'].includes((await p.state()).fishing.phase)) { await p.key('Space', 'down'); await sleep(450); await p.key('Space', 'up'); }
    await p.ev(autoplay(BY_KEY)); const s = await p.state(); got = s.fishing.phase === 'caught' && !s.fishing.fish.junk; if (!got) await sleep(700);
  }
  const shown = await p.until("!document.getElementById('catch').classList.contains('hidden') && !document.getElementById('catchSell').classList.contains('hidden')", 6000), had = (await p.state()).save;
  await p.shot('57-hands-card'); await p.key('KeyF'); await sleep(300);
  const now = (await p.state()).save;
  check('잡은 카드에서 F 를 누르면 바로 팔린다', shown && now.bag.length === had.bag.length - 1 && now.coins > had.coins, [shown, had.bag.length, now.bag.length, had.coins, now.coins]);
  await sleep(1500); await p.key('KeyH');
  check('H 로 풍경만 보기', await p.until("getComputedStyle(document.getElementById('hud')).visibility === 'hidden'", 2000)); await p.key('KeyH');
  check('H 를 또 누르면 돌아온다', await p.until("getComputedStyle(document.getElementById('hud')).visibility === 'visible'", 2000));

  // 손가락이 닿으면 모바일 단추가, 마우스를 쓰면 PC 화면이 나온다
  await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: X, y: Y }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('손가락이 닿으면 모바일 조작으로', await p.until("__game.state().control === 'touch' && document.getElementById('btnFish').offsetParent !== null", 2000));
  await p.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await p.click(X, Y);
  check('마우스를 누르면 PC 조작으로', await p.until("__game.state().control === 'pc'", 2000));

  // 마우스를 못 잡는 브라우저(앱 안의 창 같은 곳)에서도 첫 안내가 막히지 않는다
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "Element.prototype.requestPointerLock = undefined; localStorage.removeItem('week03.save');" });
  await enter(p, '못 잡는 창', room, '&lesson=1&quality=low'); await p.press('#start');
  await p.until("__game.state().lesson === 'look'", 12000); await sleep(400); await p.click(X, Y);
  check('마우스를 못 잡으면 방향키로 둘러보라고 말한다', await p.until("/방향키/.test(document.getElementById('prompt').textContent)", 3000), await p.ev("document.getElementById('prompt').textContent"));
  await p.key('ArrowRight', 'down');
  check('방향키로 둘러봐도 다음으로 넘어간다', await p.until("__game.state().lesson === 'walk'", 5000), (await p.state()).lesson); await p.key('ArrowRight', 'up');
}

// 두 사람이 만나 말하고, 끊기고, 떠난다
async function online() {
  const a = await player('A'), b = await player('B'), room = newRoom();
  await Promise.all([[a, '갑돌이'], [b, '을순이']].map(async ([p, nick]) => { await enter(p, nick, room, '&quality=high'); await join(p, nick); }));
  check('서로 보인다', await a.until("__game.state().peers.some(p => p.nick === '을순이') && __game.state().shown === 1")
    && await b.until("__game.state().peers.some(p => p.nick === '갑돌이') && __game.state().shown === 1"), [await a.state(), await b.state()]);

  const wear = await a.ev('Look.encode(__game.state().save.style, __game.state().save.use)');
  check('상대가 입은 옷 그대로 보인다', wear.length > 20 && await b.until(`__game.state().peers[0].look === ${JSON.stringify(wear)}`, 4000), [wear, (await b.state()).peers[0]]);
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
  // 1.6초만 떠 있으므로 지금 보이는지가 아니라 한 번이라도 떴는지를 본다
  await a.ev("(() => { const e = document.getElementById('selfEmote'); window.__emoted = 0; new MutationObserver(() => { if (!e.classList.contains('hidden')) __emoted++; }).observe(e, { attributes: true, attributeFilter: ['class'] }); })()");
  await a.key('Digit1');
  check('1 키로 감정표현', await a.until('__emoted > 0', 3000));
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

  await a.ev("document.querySelector('#hudButtons [data-open=settings]').click(); document.querySelector('[data-pause=home]').click()");
  check('처음 화면으로 나가면 상대 화면에서 사라진다', await b.until('__game.state().peers.length === 0 && __game.state().shown === 0', 5000), (await b.state()).peers);
  await a.ev("__game.go('lake')");
  check('다시 들어오면 보인다', await b.until('__game.state().peers.length === 1'));
  await b.ev("document.querySelector('#hudButtons [data-open=rank]').click()");
  await b.until("!!document.querySelector('[data-block]')");
  await b.press('[data-invite]');
  check('초대 단추가 이 방 주소를 준다', await b.until(`/주소를 복사했어|room=${room}/.test(document.getElementById('toasts').textContent)`, 3000), await b.ev("document.getElementById('toasts').textContent"));
  await b.shot('58-rank');
  await b.ev("document.querySelector('[data-block]').click(); document.getElementById('panelClose').click()");
  await sayNow('차단 확인용');
  await sleep(2500);
  check('차단한 사람은 말도 모습도 안 보인다',
    await b.ev("!document.getElementById('chatLog').textContent.includes('차단 확인용')") && (await b.state()).peers.length === 0, await b.state());

  // 새로 들어와도 차단은 남아 있고, 설정에서 풀면 다시 들린다
  await b.ev('location.reload()').catch(() => {});
  await sleep(1500);
  await b.until(`!!window.__game && document.querySelectorAll("#places button").length === ${PLACES}`, 30000);
  await b.ev("__game.go('lake')");
  await b.until('__game.state().online', 20000);
  await sleep(3000);
  check('다시 들어와도 차단이 남아 있다', (await b.state()).peers.length === 0, (await b.state()).peers);
  await b.ev("document.querySelector('#hudButtons [data-open=settings]').click()");
  check('설정에 차단한 사람이 나온다', await b.until("!!document.querySelector('[data-unblock]')", 3000));
  await b.ev("document.querySelector('[data-unblock]').scrollIntoView({ block: 'center' })");
  await b.shot('59-blocked');
  await b.press('[data-unblock]');
  check('차단을 풀면 목록에서 빠진다', await b.until("!document.querySelector('[data-unblock]')", 3000));
  await b.ev("document.getElementById('panelClose').click()");
  check('풀면 다시 보인다', await b.until('__game.state().peers.length === 1', 8000));
  await sayNow('이제 들리지');
  check('풀면 말도 다시 들린다', await b.until("document.getElementById('chatLog').textContent.includes('이제 들리지')", 8000));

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
  for (let tries = 0; tries < 5; tries++) {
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
    await sleep(700); // 놓친 뒤 0.45초는 버튼을 받지 않는다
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
  await a.key('KeyQ'); await sleep(200);

  // ---- 도감 · 살림망 · 장비 · 상점 ----
  const tab = id => a.ev(`document.querySelector('#tabs [data-tab=${id}]').click()`), saved = async () => (await a.state()).save;
  await a.key('KeyB');
  check('B 키로 도감 (모든 물고기)', await a.ev("!document.getElementById('panel').classList.contains('hidden') && document.querySelectorAll('.fish').length === DATA.all.length"), await a.ev("document.querySelectorAll('.fish').length"));
  await sleep(400);
  await a.shot('07-dex');
  await a.key('Escape');
  check('Esc 로 창이 닫힌다', await a.until("!Pages.tab() && (document.getElementById('panel').classList.contains('hidden') || getComputedStyle(document.getElementById('panel')).pointerEvents === 'none')", 1500));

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
  await a.ev("document.querySelector('[data-shelf=rod]').click()");
  await a.ev("document.querySelector('[data-item=\"rod:carbon\"]').click()");
  let shop = await saved();
  check('상점에서 사면 바로 장착', shop.use.rod === 'carbon' && shop.coins === 5000 - await a.ev("DATA.rods.find(r => r.id === 'carbon').price"), shop);
  await sleep(400);
  await a.shot('09-shop');
  await tab('gear');
  await a.ev("document.querySelector('[data-slot=rod]').click()");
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
  await a.ev("__game.state().save.xp = 1e6; Pages.tab() || document.querySelector('#hudButtons [data-open=gear]').click(); document.querySelector('[data-upgrade=rod]').click()");
  await a.key('Escape');
  for (const id of ['river', 'reservoir', 'sea', 'blossom', 'glacier', 'reef', 'oasis', 'volcano', 'swamp', 'cave', 'temple', 'wreck', 'cloud']) {
    await a.ev(`__game.go('${id}')`);
    check('이동: ' + id, await a.until(`document.getElementById('hudPlace').textContent === DATA.places.find(p => p.id === '${id}').name`, 8000));
    await sleep(1300);
    await a.shot('11-' + id);
  }

  await a.send('Page.reload');
  await sleep(500);
  await a.until(`!!window.__game && document.querySelectorAll("#places button").length === ${PLACES}`, 40000);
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
  await m.until("__game.state().mode === 'field' && !document.getElementById('veil').classList.contains('on')", 8000); // 가림막이 덮고 있는 동안은 손가락을 받지 않는다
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
  let caught = await m.ev(autoplay(BY_TOUCH));
  for (let i = 0; i < 3 && !caught.includes('caught'); i++) { // 놓치는 일도 있다. 다시 던진다
    await sleep(700); await touch('touchStart', [f]); await sleep(450); await touch('touchEnd', []); await sleep(100);
    caught = await m.ev(autoplay(BY_TOUCH));
  }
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
  await m.until(`!!window.__game && document.querySelectorAll("#places button").length === ${PLACES}`, 40000);
  ms = await m.state();
  check('고른 조작법과 화질이 남는다', ms.control === 'pc' && ms.quality === 'high', [ms.control, ms.quality]);
  await m.ev(`document.querySelector('.menu-tools [data-open=settings]').click(); document.querySelector('[data-set="control:auto"]').click(); document.getElementById('panelClose').click()`);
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
  await a.key('KeyQ'); await a.until('!document.pointerLockElement', 4000); await a.key('KeyQ');
  check('Q 를 또 눌러도 잡힌다', await a.until('!!document.pointerLockElement', 4000));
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
    check(`가입 창이 ${w}×${h} 에서 옆으로 안 넘치고 단추까지 닿는다`, await b.ev("(() => { const m = document.getElementById('menu'), g = document.getElementById('accGo'); g.scrollIntoView({ block: 'nearest' }); const r = g.getBoundingClientRect(), ok = m.scrollWidth <= m.clientWidth && r.top >= 0 && r.bottom <= innerHeight + 1; m.scrollTop = 0; return ok; })()"));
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
  check('첫 화면이 옆으로 안 넘친다', await b.ev("document.getElementById('menu').scrollWidth <= document.getElementById('menu').clientWidth"));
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
    for (const part of PARTS) { console.log('[' + part + ']'); await { first, hands, online, fish, phone, account, rename }[part](); }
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
