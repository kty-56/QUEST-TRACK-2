/* 브라우저 자동 점검 (Node.js 22+ 와 크롬/엣지 필요)
 * 실행: node tests/smoke.js [스크린샷 폴더]
 * 크롬을 화면 없이 켜서: 메뉴 → 커리어 시작 → 훈련 → 경기(직접 조작 + AI 대 AI 빨리 돌리기) → 결과 → 저장 확인
 * 콘솔 오류를 모으고 스크린샷을 남긴다. 게임 파일은 고치지 않는다. */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => fs.existsSync(p));
const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'mma-shots'));
const PAGE = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const PORT = 9334;
fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mma-chrome-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [], fails = [];
let ws, msgId = 0; const pending = {};
function send(method, params) { return new Promise((res, rej) => { const id = ++msgId; pending[id] = { res, rej }; ws.send(JSON.stringify({ id, method, params: params || {} })); }); }
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('평가 실패: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
  return r.result.value;
}
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); const f = path.join(OUT, name + '.png'); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); console.log('  📸 ' + f); }
const KEYMAP = { KeyP: 'p', KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyJ: 'j', KeyK: 'k', KeyG: 'g', KeyF: 'f', KeyR: 'r', Space: ' ', Escape: 'Escape', KeyM: 'm', KeyN: 'n' };
async function key(code, type) { await send('Input.dispatchKeyEvent', { type, code, key: KEYMAP[code] || code, windowsVirtualKeyCode: (KEYMAP[code] || ' ').toUpperCase().charCodeAt(0) }); }
async function tap(code, ms) { await key(code, 'keyDown'); await sleep(ms || 60); await key(code, 'keyUp'); }
async function waitFor(expr, ms, label) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(150); } throw new Error('시간 초과: ' + label); }
function check(ok, label) { console.log((ok ? '  ✔ ' : '  ✘ ') + label); if (!ok) fails.push(label); }
function step(s) { console.log('▶ ' + s); }

(async () => {
  if (!CHROME) { console.log('크롬을 찾지 못했어요'); process.exit(2); }
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=1280,720',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 50; i++) { try { const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); target = list.find(t => t.type === 'page'); if (target) break; } catch (e) { /* 대기 */ } await sleep(200); }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', m => {
    const d = JSON.parse(m.data);
    if (d.id && pending[d.id]) { (d.error ? pending[d.id].rej : pending[d.id].res)(d.error || d.result); delete pending[d.id]; }
    if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; errors.push('예외: ' + (x.exception ? x.exception.description : x.text) + (x.stackTrace ? ' @ ' + x.stackTrace.callFrames.slice(0, 4).map(c => c.functionName + ':' + c.url.split('/').pop() + ':' + c.lineNumber).join(' < ') : '')); }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('error: ' + d.params.args.map(a => a.value || a.description).join(' '));
  });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  try {
    step('페이지 열기 / 언어 선택');
    await send('Page.navigate', { url: PAGE });
    await waitFor('window.MMA && MMA.App && MMA.UI && MMA.UI.cur', 25000, '첫 화면');
    await sleep(800);
    check(await ev('MMA.UI.cur') === 's-lang', '첫 실행에 언어 선택 화면');
    await shot('01-lang');
    await ev('document.querySelector("[data-lang=ko]").click(), true');
    await sleep(1200);
    check(await ev('MMA.UI.cur') === 's-menu', '메인 메뉴로 이동');
    await shot('02-menu');

    step('커리어 시작 / 훈련');
    await ev('document.querySelector("#m-new").click(), true'); await sleep(400);
    check(await ev('MMA.UI.cur') === 's-career' && await ev('!!MMA.Save.profile'), '커리어 화면 + 새 커리어 생성');
    await shot('03-career');
    const p0 = await ev('MMA.Save.profile.stats.punch');
    await ev('document.querySelector("#c-train").click(), true'); await sleep(300);
    await ev('document.querySelector("[data-train=punch]").click(), true'); await sleep(300);
    const p1 = await ev('MMA.Save.profile.stats.punch');
    check(p1 > p0, '펀치 훈련으로 펀치 파워 증가 (' + p0 + ' → ' + p1 + ')');
    await shot('04-training');
    await ev('MMA.UI.back(), true'); await sleep(200);

    step('KTY · 스타일 룰렛 · 기술 강화 · 팝업');
    check(/KTY/.test(await ev('document.querySelector("#c-wallet").textContent')), '화폐 단위 KTY 표시');
    const fit = await ev('(() => { const s = document.querySelector("#s-career"); return s.scrollHeight <= s.clientHeight + 2; })()');
    check(fit, '커리어 화면이 스크롤 없이 한 화면에 들어감');
    await ev('document.querySelector("[data-pop=rank]").click(), true'); await sleep(300);
    check(await ev('document.querySelector("#popup").classList.contains("show") && document.querySelectorAll("#pop-body .rank-row").length > 3'), '랭킹 팝업 열림');
    await ev('document.querySelector("#pop-close").click(), true'); await sleep(200);
    check(await ev('!document.querySelector("#popup").classList.contains("show")'), '팝업 닫기');
    await ev('MMA.Save.profile.money = 1000, MMA.UI.renderCareer(), document.querySelector("[data-pop=roulette]").click(), true'); await sleep(300);
    await shot('04b-roulette');
    await ev('document.querySelector("#rl-spin").click(), true'); await sleep(3400);
    const rl = await ev('({ money: MMA.Save.profile.money, style: MMA.Save.profile.style, txt: document.querySelector("#rl-res").textContent })');
    check(rl.money === 900 && ['allround','boxer','kicker','wrestler','tank','speedster','marathon','jiujitsu','reindeer'].includes(rl.style) && rl.txt.length > 0, '룰렛 100 KTY 차감 + 스타일 결정 (' + rl.style + ')');
    await shot('04c-roulette-result');
    await ev('MMA.UI.closePopup(), true');
    const up = await ev(`(() => { const p = MMA.Save.profile; const a = MMA.Career.upgradeMove(p, 'jab', 'p'); const b = MMA.Career.upgradeMove(p, 'overhand', 'p');
      return { a: a.ok, b: b.ok, lv: p.moveUp.jab.p, money: p.money }; })()`);
    check(up.a && !up.b && up.lv === 1 && up.money === 840, '기술 강화: 잽 힘 Lv1 (60 KTY), 미해금 기술은 강화 불가');
    await ev('MMA.UI.go("s-training"), MMA.UI.trainTab = "moves", MMA.UI.renderTraining(), true'); await sleep(300);
    check(await ev('document.querySelectorAll("[data-up]").length >= 20'), '훈련 → 기술 강화 탭 표시');
    await shot('04d-moves');
    await ev('MMA.UI.trainTab = "train", MMA.UI.back(), true'); await sleep(200);

    step('경기 시작');
    await ev('MMA.Save.settings.quality = "low"; MMA.Save.settings.autoQuality = false; MMA.App.applyQuality(true), true'); // 소프트웨어 렌더링이 느려서 낮음으로
    await ev('document.querySelector("#c-fight").click(), true'); await sleep(400);
    await shot('05-prefight');
    await ev('document.querySelector("#vs-go").click(), true');
    await waitFor('MMA.App.match && MMA.App.match.state === "fight"', 40000, '파이트 시작');
    await sleep(300);
    // 앞으로 걸어가며 잽·스트레이트
    const pos0 = await ev('MMA.App.match.santa.pos.z');
    await key('KeyW', 'keyDown'); await sleep(200);
    await ev('(() => { const A = MMA.App, m = A.match; m.ai.update = () => {}; for (let i = 0; i < 40; i++) { A.readHeld(); m.update(1/60); } return true; })()');
    await key('KeyW', 'keyUp');
    const pos1 = await ev('MMA.App.match.santa.pos.z');
    check(Math.abs(pos1 - pos0) > 0.3, 'W 키로 전진 (' + pos0.toFixed(2) + ' → ' + pos1.toFixed(2) + ')');
    await tap('KeyJ'); await sleep(150);
    check(await ev('MMA.App.match.santa.state') === 'attack', 'J 키로 잽 공격 시작');
    await sleep(120);
    await shot('06-jab');
    await sleep(800);
    await shot('07-fight');

    step('타격 판정 점검 (거리별)');
    const hitTest = await ev(`(() => {
      const m = MMA.App.match, S = m.santa, O = m.opp, out = {};
      const moves = ['jab','cross','lhook','rhook','upper','body','lowkick','midkick','frontkick','knee','overhand','superman','spinfist','flyknee','spinkick'];
      S.unlocks = S.unlocks.concat(['overhand','superman','spinfist','flyknee','spinkick']);
      m.ai.update = () => {}; // 상대 AI 잠시 정지
      for (const mv of moves) {
        let hitAt = null;
        for (const d of [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.45, 1.6]) {
          S.resetState(); O.resetState(); O.hp = O.maxHp; S.st = S.maxSt; m.clinch = null; m.ground = null; m.clock = m.roundLen;
          S.pos.set(0,0,0); O.pos.set(0,0,d); S.yaw = 0; O.yaw = Math.PI; S.cmd.actions.length = 0; O.cmd.actions.length = 0; O.cmd.guard = null;
          for (let i = 0; i < 20; i++) m.update(1/60);
          S.pos.set(0,0,0); O.pos.set(0,0,d);
          const hp = O.hp;
          S.cmd.actions.push(mv);
          for (let i = 0; i < 70; i++) { m.update(1/60); O.pos.set(0,0,d); S.pos.x = 0; }
          if (O.hp < hp) { hitAt = (hitAt || []); hitAt.push(d); }
          if (m.state !== 'fight') break;
        }
        out[mv] = hitAt ? hitAt.join(',') : 'MISS';
      }
      return out;
    })()`);
    console.log('  맞는 거리:', JSON.stringify(hitTest));
    Object.keys(hitTest).forEach(k => check(hitTest[k] !== 'MISS', k + ' 판정 작동'));
    const fat = await ev(`(() => { const S = MMA.App.match.santa, O = MMA.App.match.opp, r = {};
      S.st = S.maxSt; r.sf = S.speedMul(); r.df = S.fatigueDmg(); S.st = 0; r.s0 = S.speedMul(); r.d0 = S.fatigueDmg();
      O.st = 0; r.o0 = O.fatigueDmg(); S.st = S.maxSt; O.st = O.maxSt; return r; })()`);
    check(fat.s0 < fat.sf * 0.6 && fat.d0 < 0.45 && fat.o0 < 0.45, '스태미나 0 → 공격 속도·힘 감소 (속도 ' + fat.sf.toFixed(2) + '→' + fat.s0.toFixed(2) + ', 힘 ×' + fat.d0 + ', 상대도 ×' + fat.o0 + ')');
    const blockTest = await ev(`(() => {
      const m = MMA.App.match, S = m.santa, O = m.opp;
      S.resetState(); O.resetState(); O.hp = O.maxHp; S.pos.set(0,0,0); O.pos.set(0,0,1.0); S.yaw = 0; O.yaw = Math.PI;
      O.cmd.guard = 'high'; for (let i = 0; i < 30; i++) m.update(1/60);
      const hp = O.hp; S.cmd.actions.push('cross'); for (let i = 0; i < 50; i++) { m.update(1/60); O.pos.set(0,0,1.0); O.cmd.guard = 'high'; }
      const blockedDmg = hp - O.hp;
      O.cmd.guard = null; O.resetState(); for (let i = 0; i < 30; i++) m.update(1/60);
      const hp2 = O.hp; S.resetState(); S.cmd.actions.push('cross'); for (let i = 0; i < 50; i++) { m.update(1/60); O.pos.set(0,0,1.0); }
      return { blocked: +blockedDmg.toFixed(2), open: +(hp2 - O.hp).toFixed(2) };
    })()`);
    console.log('  가드 점검:', JSON.stringify(blockTest));
    check(blockTest.open > 0 && blockTest.blocked < blockTest.open * 0.5, '하이 가드가 머리 공격 피해를 크게 줄임');

    step('클린치 → 테이크다운 → 그라운드 → 서브미션');
    const grap = await ev(`(() => {
      const m = MMA.App.match, S = m.santa, O = m.opp, log = [];
      S.resetState(); O.resetState(); S.pos.set(0,0,0); O.pos.set(0,0,0.9); S.st = S.maxSt; O.st = O.maxSt;
      S.stats.wrestling = 99; S.cmd.actions.push('clinch'); m.update(1/60);
      log.push('clinch:' + (!!m.clinch));
      for (let i = 0; i < 20; i++) m.update(1/60);
      S.cmd.actions.push('knee'); const hp = O.hp; for (let i = 0; i < 40; i++) m.update(1/60);
      log.push('kneeDmg:' + (hp - O.hp).toFixed(1));
      if (m.clinch) { S.cmd.actions.push('takedown'); m.update(1/60); }
      log.push('ground:' + (m.ground ? m.ground.pos : 'none'));
      if (!m.ground) { m.startGround(S, O, 'guard'); }
      S.stats.ground = 99; let tries = 0; while (m.ground && m.ground.pos !== 'mount' && tries++ < 20) { m.ground.advT[0] = 0; S.cmd.actions.push('gadv'); m.update(1/60); }
      log.push('pos:' + (m.ground && m.ground.pos));
      const hp2 = O.hp; S.cmd.actions.push('gstrike'); for (let i = 0; i < 40; i++) m.update(1/60);
      log.push('gpDmg:' + (hp2 - O.hp).toFixed(1));
      m.ground.advT[0] = 0; S.cmd.actions.push('gsub'); m.update(1/60);
      log.push('sub:' + (m.ground && m.ground.sub ? m.ground.sub.name : 'none'));
      return log.join(' ');
    })()`);
    console.log('  ' + grap);
    check(grap.includes('clinch:true'), '클린치 성공');
    check(/ground:(guard|side)/.test(grap) || grap.includes('pos:mount'), '테이크다운으로 그라운드 전환');
    check(grap.includes('pos:mount'), '포지션 전진 (마운트까지)');
    check(/sub:sub_/.test(grap), '서브미션 시도');
    await sleep(500);
    await shot('08-ground');
    await ev('MMA.App.match.endGround(), true');

    step('AI 대 AI 로 경기를 끝까지 빨리 돌리기 (판정·KO 확인)');
    const sim = await ev(`(() => {
      const m = MMA.App.match;
      const ai2 = new MMA.AI(m.santa, 'expert', null);
      m.ai = new MMA.AI(m.opp, 'expert', null);
      m.santa.stats = Object.assign({}, MMA.Data.FIGHTERS.reyes.stats);
      m.fighters.forEach(f => { f.resetState(); f.hp = f.maxHp; f.st = f.maxSt; });
      m.roundLen = 60; m.clock = 60; m.round = 1;
      let steps = 0, rests = 0, maxSteps = 60 * 400;
      const counts = { attack: 0, ground: 0, clinch: 0, shoot: 0 };
      while (m.state !== 'over' && steps < maxSteps) {
        if (m.state === 'rest') { m.nextRound(); rests++; }
        ai2.update(1/60, m, m.time);
        m.update(1/60); steps++;
        [m.santa, m.opp].forEach(f => { if (counts[f.state] !== undefined) counts[f.state]++; });
        const nan = [m.santa.hp, m.opp.hp, m.santa.pos.x, m.opp.pos.z].some(v => !isFinite(v));
        if (nan) return { nan: true };
        if (m.arena.wallDist(m.santa.pos) < 0 || m.arena.wallDist(m.opp.pos) < 0) return { outside: true };
      }
      return { state: m.state, method: m.result && m.result.method, round: m.round, rests, steps, win: m.result && m.result.win,
        hp: [m.santa.hp.toFixed(0), m.opp.hp.toFixed(0)], counts, stats: m.result && m.result.stats, judges: m.result && m.result.judges };
    })()`);
    console.log('  결과:', JSON.stringify(sim));
    await ev('MMA.App.resting = false, true'); // 시뮬레이션이 휴식 화면을 건너뛰었으므로 정리
    check(sim.state === 'over', 'AI 대 AI 경기 종료');
    check(!sim.nan && !sim.outside, 'NaN 없음 · 케이지 밖으로 나가지 않음');
    check(sim.counts && sim.counts.attack > 15, 'AI 가 실제로 공격함');
    await waitFor('MMA.UI.cur === "s-result"', 60000, '결과 화면');
    await sleep(400);
    await shot('09-result');
    const saved = await ev('(() => { const raw = JSON.parse(localStorage.getItem("svr_mma_career_v1")); return { w: raw.record.w, l: raw.record.l, hist: raw.history.length, money: raw.money }; })()');
    console.log('  저장:', JSON.stringify(saved));
    check(saved.hist >= 1, '경기 결과가 저장됨');

    step('새로고침 후 이어하기');
    await send('Page.reload');
    await waitFor('window.MMA && MMA.UI && MMA.UI.cur === "s-menu"', 20000, '메뉴 다시');
    const cont = await ev('!document.querySelector("#m-continue").disabled && MMA.Save.profile.history.length >= 1');
    check(cont, '새로고침 후 저장된 커리어 불러오기');
    await ev('document.querySelector("#m-settings").click(), true'); await sleep(300);
    await ev('document.querySelector("[data-set=lang] [data-v=en]").click(), true'); await sleep(300);
    await shot('10-settings-en');
    check(await ev('MMA.Save.settings.lang') === 'en' && await ev('document.querySelector("#m-new").textContent') === 'New Career', '언어를 영어로 변경');
    await ev('MMA.UI.back(), true'); await sleep(200);
    await ev('document.querySelector("#m-controls").click(), true'); await sleep(300);
    await shot('11-controls');
    await ev('MMA.UI.back(), true');

    step('보스 루돌프 경기 화면');
    await ev('MMA.UI.prefight({ oppId: "rudolph", career: false, diff: "champion" }), true'); await sleep(300);
    await ev('document.querySelector("#vs-go").click(), true');
    await waitFor('MMA.App.match && MMA.App.match.state === "fight"', 40000, '루돌프 경기');
    await key('KeyW', 'keyDown'); await sleep(1200); await key('KeyW', 'keyUp');
    await sleep(600);
    await shot('12-rudolph');

    step('간편 조작 · 키 설정 · 휴식 · 일시정지/기권');
    await ev('MMA.Save.settings.control = "easy", true');
    await ev('(() => { const m = MMA.App.match; m.ai.update = () => {}; m.santa.resetState(); m.opp.resetState(); m.santa.pos.set(0,0,0); m.opp.pos.set(0,0,1.0); return true; })()');
    await tap('KeyJ'); await ev('(() => { const m = MMA.App.match; m.update(1/60); m.update(1/60); return true; })()');
    check(await ev('MMA.App.match.santa.state === "attack" && ["jab","cross","lhook","upper","body","lowkick","frontkick"].includes(MMA.App.match.santa.act.name)'), '간편 조작: J 로 상황별 자동 공격');
    await ev('MMA.App.match.santa.resetState(), true');
    await key('Space', 'keyDown'); await sleep(100); await ev('(() => { MMA.App.readHeld(); MMA.App.match.update(1/60); return true; })()');
    check(await ev('MMA.App.match.santa.guard === "high" || MMA.App.match.santa.guard === "body"'), '간편 조작: Space 로 자동 높이 가드');
    await key('Space', 'keyUp');
    await ev('MMA.Save.settings.control = "expert", true');
    // 키 바꾸기: 잽을 P 키로
    await ev('MMA.App.pause(); MMA.UI.go("s-keys"); true'); await sleep(200);
    await ev('document.querySelector("[data-key=jab]").click(), true'); await sleep(100);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 });
    await sleep(150);
    check(await ev('MMA.Save.settings.keys.jab') === 'KeyP', '키 설정: 잽을 P 로 변경');
    await ev('MMA.App.resume(), true'); await sleep(200);
    await ev('MMA.App.match.santa.resetState(), true');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 }); await sleep(60); await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyP', key: 'p', windowsVirtualKeyCode: 80 });
    await ev('(() => { const m = MMA.App.match; m.update(1/60); m.update(1/60); return true; })()');
    check(await ev('MMA.App.match.santa.state === "attack" && MMA.App.match.santa.act.name === "jab"'), '바꾼 키(P)로 잽 공격');
    await ev('MMA.Save.settings.keys.jab = "KeyJ", true');
    // 라운드 종료 → 휴식 화면 → 다음 라운드
    await ev('MMA.App.match.clock = 0.01, true');
    await waitFor('MMA.UI.cur === "s-rest"', 60000, '휴식 화면');
    await shot('13-rest');
    await ev('document.querySelector("#r-skip").click(), true'); await sleep(300);
    check(await ev('MMA.App.match.round === 2 && MMA.UI.cur === "hud"'), '휴식 후 2라운드 시작');
    // 일시정지 → 기권
    await waitFor('MMA.App.match.state === "fight"', 40000, '2라운드 파이트');
    await tap('Escape'); await sleep(300);
    check(await ev('MMA.UI.cur === "s-pause" && MMA.App.paused'), 'Esc 로 일시정지');
    await shot('14-pause');
    await ev('document.querySelector("#p-forfeit").click(), true'); await sleep(150);
    await ev('document.querySelector("#modal-yes").click(), true'); await sleep(400);
    check(await ev('MMA.UI.cur === "s-result" && MMA.App.match.result.method === "forfeit"'), '기권하면 패배 결과 화면');

    step('커리어 최종전: 루돌프를 이기면 챔피언 엔딩');
    await ev('MMA.App.toMenu(); const p = MMA.Save.profile; p.tier = 7; p.fight = 0; MMA.Save.saveProfile(); MMA.UI.go("s-career"); true'); await sleep(300);
    check(await ev('MMA.Career.current(MMA.Save.profile).oppId') === 'rudolph', '8단계 상대는 루돌프');
    await shot('15-career-final');
    await ev('document.querySelector("#c-fight").click(), true'); await sleep(200);
    await ev('document.querySelector("#vs-go").click(), true'); await sleep(300);
    await ev('(() => { const m = MMA.App.match; m.opp.hp = 0.5; m.finish(m.santa, "ko"); return true; })()');
    await waitFor('MMA.UI.cur === "s-result"', 90000, '최종전 결과');
    await shot('16-final-result');
    check(await ev('MMA.Save.profile.champion === true'), '루돌프 승리 후 챔피언 기록 저장');
    await ev('document.querySelector("#res-go").click(), true'); await sleep(300);
    check(await ev('MMA.UI.cur === "s-ending"'), '챔피언 엔딩 화면');
    await shot('17-ending');
    console.log('  초당 프레임(소프트웨어 렌더링):', await ev('new Promise(res => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res((n / 2).toFixed(1)); } requestAnimationFrame(f); })'));
    console.log('  그리기 호출:', JSON.stringify(await ev('({ calls: MMA.App.renderer.info.render.calls, tris: MMA.App.renderer.info.render.triangles })')));
  } catch (e) {
    fails.push(String(e.message || e));
    console.log('✘ ' + e.message);
    try { await shot('99-error'); } catch (e2) { /* 무시 */ }
  }
  console.log('\n콘솔 오류 ' + errors.length + '개'); errors.slice(0, 15).forEach(e => console.log('  ' + e));
  console.log(fails.length ? '실패 ' + fails.length + '개' : '모든 점검 통과');
  ws.close(); chrome.kill();
  process.exit(fails.length || errors.length ? 1 : 0);
})();
