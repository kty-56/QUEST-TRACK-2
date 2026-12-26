// 게임 흐름: 지도 → 낚시터(낚시 + 같은 곳 사람들과 채팅·대회)
(function () {
  'use strict';
  const { $, show, text } = UI;
  const BROKER = 'wss://broker.emqx.io:8084/mqtt';
  const ROOT_TOPIC = 'fishchat-7f3k9q/v1';
  const NICK_SLOT = 'week03.nick', SETTINGS_SLOT = 'week03.settings', CONTROL_SLOT = 'week03.control', PLACE_SLOT = 'week03.place';

  let storage;
  try { storage = window.localStorage; storage.getItem(NICK_SLOT); }
  catch (e) { storage = { getItem: () => null, setItem() {}, removeItem() {} }; }
  storage.removeItem('week03.apiKey'); // 예전 AI 버전이 남긴 키는 지운다

  // ?room=이름 : 그 이름끼리 따로 모인다. ?quality= ?hour= ?weather= : 화면 확인용
  const params = new URLSearchParams(location.search);
  const roomName = (params.get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
  const fixedHour = params.has('hour') ? Number(params.get('hour')) % 24 : null;
  const fixedWeather = params.get('weather');
  const myId = Array.from(crypto.getRandomValues(new Uint8Array(10)), n => (n % 36).toString(36)).join('');
  const room = Net.createRoom(myId);

  const save = Save.load(storage);
  const fishing = Fishing.create();
  const keys = {};
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const settings = { control: storage.getItem(CONTROL_SLOT) || 'auto', quality: 'auto', volume: .7, ambient: true, sens: 1 };
  try {
    const kept = JSON.parse(storage.getItem(SETTINGS_SLOT)) || {};
    for (const k of ['quality', 'volume', 'ambient', 'sens']) if (typeof kept[k] === typeof settings[k]) settings[k] = kept[k];
  } catch (e) { /* 처음이거나 깨진 설정 */ }

  let nick = Net.cleanNick(storage.getItem(NICK_SLOT) || '낚시꾼' + Math.floor(1000 + Math.random() * 9000));
  let mode = 'menu', place = null, online = false, link = null, last = performance.now();
  let control = Controls.resolve(settings.control, coarse);
  let mouseDown = false, fishHeld = false, dragging = false, noLock = false;
  let sentPose = '', sentAt = 0, stick = { fwd: 0, side: 0 }, stickId = null, lookId = null, lookX = 0, lookY = 0;
  let contest = Env.contest(Date.now()), board = new Map(), best = new Map(), reelTick = 0, strainTick = 0, slowSince = 0, lowered = false, dailyBonus = 0;

  let admin = null;
  const muted = new Map(); // id → 언제까지 말 막힘
  let kickedUntil = 0;
  const isMuted = id => (muted.get(id) || 0) > Date.now();

  const typing = () => document.activeElement === $('chatLine');
  const panelOpen = () => !!UI.tab();
  const move = () => (stick.fwd || stick.side ? stick : Controls.keys(keys));
  const quality = () => params.get('quality') || (settings.quality === 'auto' ? (coarse || lowered ? 'low' : 'high') : settings.quality);
  const sky = () => ({ hour: fixedHour === null ? Env.hour(Date.now()) : fixedHour, weather: fixedWeather || Env.weather(Date.now()) });
  const gear = (list, id) => list.find(x => x.id === id) || list[0];
  const rod = () => gear(DATA.rods, save.use.rod);
  const ctx = () => {
    const s = sky();
    return { place: place.id, band: Env.band(s.hour), weather: s.weather, rod: rod(), bait: gear(DATA.baits, save.use.bait) };
  };
  const vibrate = pattern => { if (control === 'touch' && navigator.vibrate) navigator.vibrate(pattern); };
  const keep = () => { Save.write(storage, save); UI.wallet(save); };

  // ---- 온라인 ----
  function sendPose(force) {
    if (!link || mode !== 'field') return;
    const p = World.position(), now = Date.now(), bob = World.bobber();
    const state = { x: p.x, z: p.z, yaw: p.yaw, level: Progress.level(save.xp).level, hat: save.use.hat, float: save.use.float, bob };
    const sign = [p.x, p.z, p.yaw, ...(bob || [])].map(v => v.toFixed(1)).join() + state.level + state.hat + state.float;
    if (!force && sign === sentPose && now - sentAt < 2000) return; // 가만히 있으면 2초마다
    sentPose = sign;
    sentAt = now;
    link.pose(nick, state);
  }

  function record(map, id, name, fish, cm, mine) {
    const old = map.get(id);
    if (!old || cm > old.cm) map.set(id, { nick: name, fish, cm, mine });
  }
  const ranked = map => Array.from(map.values()).sort((a, b) => b.cm - a.cm).slice(0, 10);

  const where = () => roomName + '/' + place.id;

  function obey(c) {
    const p = room.list().find(x => x.id === c.to), name = c.to === myId ? nick : p ? p.nick : '누군가';
    if (c.act === 'notice') { UI.chat('', '📢 ' + c.text, 'note big'); UI.toast('📢 ' + c.text, 'gold'); }
    if (c.act === 'clear') { UI.clearChat(); UI.chat('', '관리자가 채팅을 지웠어'); }
    if (c.act === 'mute') { muted.set(c.to, Date.now() + 10 * 60000); UI.chat('', `관리자가 ${name} 님의 말을 10분 막았어`); }
    if (c.act === 'unmute') { muted.delete(c.to); UI.chat('', `${name} 님이 다시 말할 수 있어`); }
    if (c.act === 'kick') {
      if (c.to === myId) { kickedUntil = Date.now() + 5 * 60000; toMap(); UI.toast('관리자가 내보냈어. 5분 뒤에 다시 들어올 수 있어', 'bad'); }
      else UI.chat('', `관리자가 ${name} 님을 내보냈어`);
    }
    if (mode === 'field') sync();
  }

  async function command(act, to = '', value = '') {
    if (!admin || mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘');
    const c = { from: myId, act, to, text: Net.cleanText(value), at: Date.now() };
    c.sig = await admin.sign(c, where());
    if (!link || !link.admin(nick, c)) return UI.toast('아직 채팅 서버에 연결 안 됐어');
    obey(c);
  }

  async function useCode(code) {
    UI.toast('확인 중…');
    const got = await Admin.unlock(storage, code);
    if (!got) return UI.toast('틀린 코드야', 'bad');
    admin = got;
    UI.toast('관리자 권한을 받았어', 'gold');
    Sound.play('level');
    if (UI.tab() === 'settings') openPanel('settings');
  }

  function onMessage(m) {
    if (m.kind === 'admin') {
      const here = where();
      Admin.verify(m, here).then(ok => { if (ok && mode === 'field' && here === where()) obey(m); });
      return;
    }
    if (m.kind === 'chat' && isMuted(m.id)) return;
    const known = room.list().find(p => p.id === m.id);
    if (!room.receive(m, Date.now())) return;
    if (m.kind === 'pose' && !known) {
      UI.chat('', `${m.nick} 님이 여기 있어`);
      World.setPeers(room.list());
      sendPose(true); // 새로 온 사람이 나를 바로 보게
    }
    if (m.kind === 'bye' && known) UI.chat('', `${known.nick} 님이 나갔어`);
    if (m.kind === 'chat') {
      UI.chat(m.nick, m.text);
      World.bubble(m.id, m.text);
      Sound.play('chat');
    }
    if (m.kind === 'catch' && m.rarity > 0) {
      UI.chat('', `🎣 ${m.nick} 님이 ${m.fish} ${m.cm}cm 를 낚았다!`, m.rarity >= 3 ? 'note big' : 'note');
      record(best, m.id, m.nick, m.fish, m.cm);
      if (contest.active) record(board, m.id, m.nick, m.fish, m.cm);
      if (m.rarity === 5) UI.toast(`${m.nick} 님이 전설의 ${m.fish}을(를) 낚았다!`, 'gold');
    }
    if (m.kind === 'emote') { World.emote(m.id, DATA.emotes[m.emote] || DATA.emotes[0]); Sound.play('emote'); }
  }

  function netLabel() {
    if (!link) return '채팅을 못 불러왔어 (낚시는 돼)';
    if (!online) return '채팅 서버 연결 중…';
    return `여기 ${room.list().length + 1}명` + (roomName ? ` · 방 ${roomName}` : '');
  }

  // 10분마다 열리는 대어 대회. 시작과 끝을 각자 시계로 알아챈다
  function contestTick() {
    const now = Env.contest(Date.now()), was = contest;
    contest = now;
    if (now.active && (!was.active || was.id !== now.id)) {
      board = new Map();
      if (mode === 'field') { UI.toast('대어 대회 시작! 3분 동안 가장 큰 물고기', 'gold'); Sound.play('horn'); }
    }
    if (!now.active && was.active) {
      const top = ranked(board)[0];
      if (!top || mode !== 'field') return;
      if (top.mine) {
        save.stats.wins++;
        Progress.earn(save, 300);
        Progress.award(save, null);
        keep();
        UI.toast(`대회 우승! ${top.fish} ${top.cm}cm · +300 코인`, 'gold');
        Sound.play('level');
      } else UI.toast(`대회 끝 · 1등 ${top.nick} 님 ${top.fish} ${top.cm}cm`);
    }
  }

  function sync() {
    const left = contest.left;
    contestTick();
    if (UI.tab() === 'rank' && contest.left !== left) openPanel('rank'); // 남은 시간이 바뀔 때만
    if (mode !== 'field') return;
    sendPose(false);
    room.prune(Date.now());
    World.setPeers(room.list());
    UI.people(room.list(), block, admin && { muted: isMuted, run: command });
    text('hudNet', netLabel());
    const s = sky(), h = Math.floor(s.hour), min = String(Math.floor((s.hour % 1) * 6) * 10).padStart(2, '0');
    text('hudTime', `${String(h).padStart(2, '0')}:${min} · ${{ clear: '맑음', cloudy: '흐림', rain: '비', fog: '안개' }[s.weather] || ''}`);
    const remain = `${Math.floor(contest.left / 60)}:${String(contest.left % 60).padStart(2, '0')}`;
    const top = ranked(board)[0];
    show('banner', contest.active);
    if (contest.active) text('banner', `대어 대회 ${remain}` + (top ? ` · 1등 ${top.nick} ${top.cm}cm` : ' · 아직 기록 없음'));
  }

  function block(id, name) {
    room.mute(id);
    UI.chat('', `${name} 님을 차단했어`);
    sync();
  }

  // ---- 채팅 · 감정표현 ----
  function openChat() {
    letGo();
    show('chatEntry', true);
    $('chatLine').focus();
  }

  function closeChat() {
    $('chatLine').value = '';
    $('chatLine').blur();
    show('chatEntry', false);
  }

  function sendChat() {
    const value = $('chatLine').value;
    if (!value.trim()) return closeChat();
    if (isMuted(myId)) return UI.toast('관리자가 말을 막았어. 잠시 뒤에 다시 해 봐', 'bad');
    const sent = link && link.chat(nick, value);
    if (!sent) return UI.toast('아직 채팅 서버에 연결 안 됐어');
    UI.chat(nick, sent, 'me');
    closeChat();
  }

  function emote(i) {
    if (mode !== 'field' || !DATA.emotes[i]) return;
    if (link && performance.now() - (emote.at || 0) > 600) { emote.at = performance.now(); link.emote(nick, i); }
    text('selfEmote', DATA.emotes[i]);
    $('selfEmote').classList.remove('hidden');
    void $('selfEmote').offsetWidth;
    Sound.play('emote');
    clearTimeout(emote.timer);
    emote.timer = setTimeout(() => show('selfEmote', false), 1600);
    show('emotes', control === 'pc');
  }

  // ---- 이동 ----
  function letGo() {
    for (const k of Object.keys(keys)) delete keys[k];
    mouseDown = fishHeld = dragging = false;
    lookId = null;
    resetStick();
    if (fishing.phase === 'charge') fishing.phase = 'idle'; // 모으던 힘은 없던 일로
  }

  function resetStick() {
    stickId = null;
    stick = { fwd: 0, side: 0 };
    $('knob').style.transform = '';
  }

  function applyControl() {
    control = Controls.resolve(settings.control, coarse);
    document.body.classList.toggle('touch', control === 'touch');
    for (const b of $('controlRow').querySelectorAll('button')) b.classList.toggle('selected', b.dataset.control === settings.control);
    show('emotes', control === 'pc');
    letGo();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function set(key, value, quiet) {
    const before = quality();
    settings[key] = value;
    if (key === 'control') { storage.setItem(CONTROL_SLOT, value); applyControl(); }
    else storage.setItem(SETTINGS_SLOT, JSON.stringify(settings));
    if (key === 'volume') Sound.setVolume(value);
    if (key === 'ambient') Sound.setAmbient(value);
    if (key === 'quality') { lowered = false; if (quality() !== before) World.setQuality(quality()); }
    if (!quiet) openPanel('settings');
  }

  // ---- 창 ----
  function openPanel(tab) {
    if (document.pointerLockElement) document.exitPointerLock();
    if (!UI.tab()) letGo();
    Progress.quests(save);
    UI.panel(tab, {
      save, settings, contest, board: ranked(board), best: ranked(best), onSet: set,
      admin, onCode: useCode, onAdmin: command,
      onCoins(value) {
        const n = Number(value.replace(/[,\s]/g, ''));
        if (!admin) return;
        if (!Number.isInteger(n) || n < 0 || n > 999999999) return UI.toast('0부터 999,999,999까지 숫자로 넣어 줘', 'bad');
        save.coins = n;
        keep();
        Sound.play('coin');
        UI.toast(`코인을 ${n.toLocaleString('ko-KR')}으로 바꿨어`, 'gold');
        openPanel('settings');
      },
      onDrop() { Admin.drop(storage); admin = null; UI.toast('관리자를 껐어'); openPanel('settings'); },
      onBuy(kind, id) {
        const result = Progress.buy(save, kind, id);
        if (result === 'bought') Sound.play('coin');
        keep();
        sendPose(true);
        openPanel('shop');
      }
    });
  }

  // ---- 지도 ----
  function go(id) {
    if (Date.now() < kickedUntil) return UI.toast('관리자가 내보냈어. 잠시 뒤에 다시 들어와', 'bad');
    place = DATA.places.find(p => p.id === id);
    nick = Net.cleanNick($('nick').value || nick);
    $('nick').value = nick;
    storage.setItem(NICK_SLOT, nick);
    storage.setItem(PLACE_SLOT, id);
    mode = 'field';
    room.clear();
    board = new Map();
    best = new Map();
    World.load(id);
    Object.assign(fishing, Fishing.create());
    UI.clearChat();
    UI.hideCard();
    UI.closePanel();
    closeChat();
    if (link) link.join(id);
    show('menu', false);
    show('hud', true);
    text('hudPlace', place.name);
    UI.toast(`${place.name}에 도착했다`);
    if (dailyBonus) { UI.toast(`출석 보너스 +${dailyBonus} 코인`, 'gold'); dailyBonus = 0; }
    if (document.activeElement) document.activeElement.blur();
    Sound.unlock();
    sync();
    sendPose(true);
  }

  function toMap() {
    mode = 'menu';
    letGo();
    Object.assign(fishing, Fishing.create());
    closeChat();
    UI.closePanel();
    UI.hideCard();
    if (link) link.leave();
    room.clear();
    World.setPeers([]);
    if (document.pointerLockElement) document.exitPointerLock();
    show('hud', false);
    show('menu', true);
    UI.menu(save, go);
  }

  // ---- 낚시 ----
  const LOSS = { missed: '입질을 놓쳤다', snap: '줄이 끊어졌다!', slip: '바늘이 빠졌다…' };

  function press() {
    if (mode !== 'field' || panelOpen()) return;
    if (['idle', 'caught', 'lost'].includes(fishing.phase)) {
      if (!World.nearWater()) return UI.toast('물가에 더 가까이 가야 해');
      UI.hideCard();
    }
    const did = Fishing.press(fishing, ctx(), Math.random);
    if (did === 'charge') Sound.play('charge');
    if (did === 'early') { World.event('early'); UI.toast('아직이야! 고기가 놀랐어'); }
    if (did === 'hook') {
      World.event('hook', fishing);
      Sound.play('hook');
      vibrate(60);
      if (fishing.perfect) UI.toast('완벽한 챔질!', 'gold');
    }
  }

  // 누르던 것을 뗐다: 힘을 모으던 중이면 던진다
  function cast() {
    if (mode !== 'field' || Fishing.release(fishing, ctx()) !== 'cast') return;
    World.event('cast', fishing);
    Sound.play('cast');
  }

  function onCaught() {
    const fish = fishing.fish, c = ctx();
    const r = Progress.record(save, fish, { place: c.place, band: c.band, weather: c.weather, perfect: fishing.perfect });
    keep();
    World.caught(fish);
    Sound.play('caught', fish.rarity);
    vibrate([80, 40, 120]);
    UI.card(fish, r, fishing.perfect, [
      ...(r.levelUp ? [`레벨 업! Lv.${r.levelUp}`] : []),
      ...r.quests.map(q => `과제 달성: ${Progress.questText(q)} +${q.reward}`),
      ...r.achievements.map(a => `업적 「${a.name}」 +${a.reward}`)
    ]);
    if (!fish.junk) {
      if (link) link.catch(nick, fish);
      record(best, myId, nick, fish.name, fish.cm, true);
      if (contest.active) record(board, myId, nick, fish.name, fish.cm, true);
    }
    if (r.levelUp || r.quests.length) Sound.play('level');
  }

  function stepFishing(dt) {
    const phase = fishing.phase;
    if (['idle', 'caught', 'lost'].includes(phase)) return;
    const m = move();
    if ((phase === 'waiting' || phase === 'bite') && (m.fwd || m.side)) { fishing.phase = 'idle'; return; } // 걸으면 걷는다
    const holding = mouseDown || fishHeld || !!keys.Space;
    const happened = Fishing.step(fishing, dt, { holding, side: m.side > .3 ? 1 : m.side < -.3 ? -1 : 0 }, ctx(), Math.random);
    if (fishing.phase === 'reeling') {
      if (holding && (reelTick -= dt) <= 0) { reelTick = .09; Sound.play('reel'); }
      if (fishing.tension > .82 && (strainTick -= dt) <= 0) { strainTick = .22; Sound.play('strain'); vibrate(20); }
    }
    if (!happened) return;
    World.event(happened, fishing);
    if (happened === 'land') Sound.play('splash');
    if (happened === 'nibble') { Sound.play('nibble'); vibrate(25); }
    if (happened === 'bite') { Sound.play('bite'); vibrate([120, 60, 120]); }
    if (happened === 'run') Sound.play('run');
    if (LOSS[happened]) { Sound.play(happened === 'snap' ? 'snap' : 'lost'); UI.toast(LOSS[happened], 'bad'); }
    if (happened === 'caught') onCaught();
  }

  function hint() {
    const touch = control === 'touch';
    switch (fishing.phase) {
      case 'charge': return '놓으면 던진다! 가득 찼을 때 놓으면 대물 확률 ↑';
      case 'flying': return '';
      case 'waiting': return '톡톡 건드릴 땐 참고, 찌가 쑥 들어가면 채!';
      case 'bite': return touch ? '지금이야! 눌러!' : '지금이야! 클릭!';
      case 'reeling': return '꾹 눌러 감고, 빨개지기 전에 놓기';
      default:
        if (typing()) return '';
        if (!World.nearWater()) return '물가로 가 보자';
        if (touch) return '던지기를 꾹 눌렀다 놓아 봐';
        if (!document.pointerLockElement && !noLock) return '화면을 클릭하면 마우스로 둘러볼 수 있어 · Space 로도 낚시';
        return '클릭을 꾹 눌렀다 놓으면 던진다 · Enter 채팅';
    }
  }

  // ---- 키보드 ----
  const PANEL_KEYS = { KeyB: 'dex', KeyN: 'shop', KeyJ: 'quests', KeyL: 'rank' };
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape') return UI.closePanel();
    if (typing() || (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    if (PANEL_KEYS[e.code]) return UI.tab() === PANEL_KEYS[e.code] ? UI.closePanel() : openPanel(PANEL_KEYS[e.code]);
    if (mode !== 'field' || panelOpen()) return;
    // 한글 입력 상태에서도 되도록 code 로 본다
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); return openChat(); }
    if (e.code === 'KeyM') return toMap();
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    if (n) return emote(Number(n[1]) - 1);
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(); }
    if (e.code.startsWith('Arrow')) e.preventDefault();
    keys[e.code] = true;
  });
  document.addEventListener('keyup', e => {
    const had = keys[e.code];
    delete keys[e.code];
    if (e.code === 'Space' && had) cast();
  });
  $('chatLine').addEventListener('keydown', e => {
    e.stopPropagation(); // 같은 Enter 가 채팅창을 다시 열지 않게
    if (e.key === 'Escape') return closeChat();
    // 한글 조합 중의 Enter 는 글자 확정용이므로 보내지 않는다
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    sendChat();
  });
  $('chatLine').addEventListener('blur', () => { if (!$('chatLine').value) show('chatEntry', false); });
  window.addEventListener('blur', letGo);

  // ---- 마우스 ----
  function lockMouse() {
    try {
      const p = $('view').requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { noLock = true; }
  }
  $('view').addEventListener('mousedown', e => {
    if (control !== 'pc' || mode !== 'field' || panelOpen()) return;
    if (e.button === 2) { dragging = true; return; }
    if (e.button !== 0) return;
    if (typing()) closeChat();
    if (!document.pointerLockElement) {
      lockMouse();
      if (!noLock) return; // 첫 클릭은 마우스를 잡는 데 쓴다
    }
    mouseDown = true;
    press();
  });
  document.addEventListener('mouseup', e => {
    if (e.button === 2) dragging = false;
    else if (e.button === 0 && mouseDown) { mouseDown = false; cast(); }
  });
  document.addEventListener('mousemove', e => {
    if (mode === 'field' && (document.pointerLockElement || dragging))
      World.look(e.movementX * settings.sens, e.movementY * settings.sens);
  });
  // 마우스 잠금이 안 되는 환경: 클릭으로 바로 낚시하고 오른쪽 끌기·방향키로 둘러본다
  document.addEventListener('pointerlockerror', () => {
    if (!noLock) UI.toast('마우스 잠금이 안 돼. 오른쪽 버튼을 끌거나 방향키로 둘러봐');
    noLock = true;
  });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) noLock = false; });
  window.addEventListener('contextmenu', e => { if (mode === 'field' || control === 'touch') e.preventDefault(); });

  // ---- 터치 ----
  // 손가락이 버튼 밖으로 나가도 떼는 순간까지 따라간다
  function hold(el, down, moved, up) {
    el.addEventListener('pointerdown', e => {
      // 안 받는 입력(PC 의 화면 클릭)은 건드리지 않는다. preventDefault 하면 mousedown 이 아예 안 온다
      if (down(e) === false) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 이미 떨어진 손가락 */ }
    });
    if (moved) el.addEventListener('pointermove', moved);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, up);
  }

  function dragStick(e) {
    if (e.pointerId !== stickId) return;
    const box = $('stick').getBoundingClientRect(), r = box.width / 2;
    stick = Controls.stick(e.clientX - box.left - r, e.clientY - box.top - r, r);
    $('knob').style.transform = `translate(${stick.side * r * .6}px, ${-stick.fwd * r * .6}px)`;
  }
  hold($('stick'), e => { stickId = e.pointerId; dragStick(e); }, dragStick,
    e => { if (e.pointerId === stickId) resetStick(); });

  hold($('btnFish'), () => { fishHeld = true; press(); }, null, () => { if (fishHeld) { fishHeld = false; cast(); } });

  hold($('view'), e => {
    if (control !== 'touch' || lookId !== null) return false;
    if (typing()) closeChat();
    lookId = e.pointerId;
    lookX = e.clientX;
    lookY = e.clientY;
  }, e => {
    if (e.pointerId !== lookId || mode !== 'field') return;
    World.look((e.clientX - lookX) * 1.8 * settings.sens, (e.clientY - lookY) * 1.8 * settings.sens);
    lookX = e.clientX;
    lookY = e.clientY;
  }, e => { if (e.pointerId === lookId) lookId = null; });

  // ---- 버튼 ----
  $('btnChat').onclick = openChat; // 휴대폰 키보드는 누른 그 순간에 focus 해야 뜬다
  $('btnSend').addEventListener('pointerdown', e => e.preventDefault()); // 입력칸 focus 유지
  $('btnSend').onclick = sendChat;
  $('btnEmote').onclick = () => $('emotes').classList.toggle('hidden');
  $('emotes').replaceChildren(...DATA.emotes.map((face, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = face;
    const key = document.createElement('small');
    key.textContent = i + 1;
    b.append(key);
    b.onclick = () => { b.blur(); emote(i); };
    return b;
  }));
  for (const b of $('controlRow').querySelectorAll('button'))
    b.onclick = () => { b.blur(); set('control', b.dataset.control, true); };
  for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { b.blur(); openPanel(b.dataset.open); };
  for (const b of $('tabs').querySelectorAll('button')) b.onclick = () => { b.blur(); openPanel(b.dataset.tab); };
  $('panelClose').onclick = () => UI.closePanel();
  $('panel').addEventListener('click', e => { if (e.target === $('panel')) UI.closePanel(); });
  $('btnMap').onclick = () => { $('btnMap').blur(); toMap(); };
  window.addEventListener('pagehide', () => { if (link) link.leave(); });
  window.addEventListener('pageshow', e => { if (e.persisted && link && mode === 'field') link.join(place.id); });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });

  // ---- 루프 ----
  // 버벅이면 먼저 해상도를 조금씩 낮추고, 그래도 3초 넘게 버벅이면 가벼운 그래픽으로 바꾼다
  let smooth = 16, checkAt = 0;
  function watch(raw, now) {
    if (params.has('quality') || lowered || document.hidden || quality() !== 'high') return;
    if (raw < 400) smooth += (raw - smooth) * .05; // 장소를 불러올 때의 긴 멈춤은 뺀다
    if (now > checkAt) {
      checkAt = now + 1500;
      if (smooth > 24) World.coarser();
    }
    if (settings.quality !== 'auto') return;
    if (raw < 42) { slowSince = 0; return; }
    slowSince = slowSince || now;
    if (now - slowSince > 3000) {
      lowered = true;
      World.setQuality('low');
      UI.toast('화면이 버벅여서 그래픽을 낮췄어 (설정에서 바꿀 수 있어)');
    }
  }

  function frame(now) {
    const raw = now - last, dt = Math.min(.1, raw / 1000);
    last = now;
    watch(raw, now);
    const playing = mode === 'field';
    if (playing) stepFishing(dt);
    const busy = ['charge', 'flying', 'reeling'].includes(fishing.phase);
    if (playing) {
      if (keys.ArrowLeft) World.look(-700 * dt, 0);
      if (keys.ArrowRight) World.look(700 * dt, 0);
      if (keys.ArrowUp) World.look(0, -450 * dt);
      if (keys.ArrowDown) World.look(0, 450 * dt);
    }
    const s = sky();
    World.update(dt, {
      move: playing && !busy && !panelOpen() ? move() : { fwd: 0, side: 0 },
      hour: s.hour, weather: s.weather, fishing: playing ? fishing : null, rod: rod(),
      floatColor: gear(DATA.floats, save.use.float).color, showcase: !playing
    });
    World.render();
    if (playing) {
      UI.meters(fishing, control === 'touch');
      $('hud').classList.toggle('busy', ['charge', 'reeling'].includes(fishing.phase) && !typing());
      text('prompt', hint());
      text('btnFish', { charge: '놓기', flying: '…', waiting: '걷기', bite: '챔질!', reeling: '감기' }[fishing.phase] || '던지기');
      $('btnFish').classList.toggle('hot', fishing.phase === 'bite');
    }
    requestAnimationFrame(frame);
  }

  // 자동 점검용
  window.__game = {
    go,
    state: () => ({
      mode, admin: !!admin, save, fishing, online, nick, control, quality: quality(), width: $('view').width, contest,
      peers: room.list(), shown: World.peerCount(), pos: place && World.position()
    })
  };

  if (!window.THREE) {
    document.body.textContent = '3D 엔진을 불러오지 못했어. 인터넷을 확인하고 새로고침해 줘.';
    return;
  }
  Sound.setVolume(settings.volume);
  Sound.setAmbient(settings.ambient);
  World.init($('view'), quality());
  World.load(DATA.places.some(p => p.id === storage.getItem(PLACE_SLOT)) ? storage.getItem(PLACE_SLOT) : 'lake');
  applyControl();
  Progress.quests(save);
  const today = new Date();
  dailyBonus = Progress.daily(save, `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`);
  Save.write(storage, save);
  UI.menu(save, go);
  $('nick').value = nick;
  Admin.restore(storage).then(a => { admin = admin || a; });
  if (window.mqtt) {
    link = Net.link({
      mqtt: window.mqtt, url: BROKER, id: myId,
      root: ROOT_TOPIC + (roomName ? '/' + roomName : ''),
      onMessage, onStatus: on => { online = on; if (on) sendPose(true); }
    });
  }
  setInterval(sync, 150); // 탭이 뒤에 있어도 신호는 계속 보낸다
  setInterval(() => {
    const s = sky();
    Sound.ambience({ night: Env.band(s.hour) === 'night', rain: s.weather === 'rain', sea: place && place.id === 'sea', quiet: document.hidden });
  }, 1000);
  requestAnimationFrame(frame);
})();
