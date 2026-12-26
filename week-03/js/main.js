// 게임 흐름: 지도 → 낚시터(낚시 + 같은 곳 사람들과 채팅)
(function () {
  'use strict';
  const { $, show, text } = UI;
  const BROKER = 'wss://broker.emqx.io:8084/mqtt';
  const ROOT_TOPIC = 'fishchat-7f3k9q/v1';
  const NICK_SLOT = 'week03.nick';
  const CONTROL_SLOT = 'week03.control';
  const FISH_LABEL = { waiting: '걷기', bite: '낚아!', reeling: '당기기' };

  let storage;
  try { storage = window.localStorage; storage.getItem(NICK_SLOT); }
  catch (e) { storage = { getItem: () => null, setItem() {}, removeItem() {} }; }
  storage.removeItem('week03.apiKey'); // 예전 AI 버전이 남긴 키는 지운다

  // 주소 뒤에 ?room=이름 을 붙이면 그 이름끼리 따로 모인다
  const roomName = (new URLSearchParams(location.search).get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
  const myId = Array.from(crypto.getRandomValues(new Uint8Array(10)), n => (n % 36).toString(36)).join('');
  const room = Net.createRoom(myId);

  const save = Save.load(storage);
  const fishing = Fishing.create();
  const keys = {};
  let nick = Net.cleanNick(storage.getItem(NICK_SLOT) || '낚시꾼' + Math.floor(1000 + Math.random() * 9000));
  let mode = 'menu', place = null, mouseDown = false, online = false, link = null, last = performance.now();
  let sentPose = '', sentAt = 0;
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  let choice = storage.getItem(CONTROL_SLOT) || 'auto';
  let control = Controls.resolve(choice, coarse);
  let stick = { fwd: 0, side: 0 }, stickId = null, lookId = null, lookX = 0, lookY = 0, fishHeld = false;

  const typing = () => document.activeElement === $('chatLine');
  const move = () => (stick.fwd || stick.side ? stick : Controls.keys(keys));
  const dexOpen = () => !$('dex').classList.contains('hidden');

  // ---- 온라인 ----
  function sendPose(force) {
    if (!link || mode !== 'field') return;
    const p = World.position(), now = Date.now();
    const sign = [p.x, p.z, p.yaw].map(v => v.toFixed(1)).join();
    if (!force && sign === sentPose && now - sentAt < 2000) return; // 가만히 있으면 2초마다
    sentPose = sign;
    sentAt = now;
    link.pose(nick, p.x, p.z, p.yaw);
  }

  function onMessage(m) {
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
  }

  function netLabel() {
    if (!link) return '채팅을 못 불러왔어 (낚시는 돼)';
    if (!online) return '채팅 서버 연결 중…';
    return `여기 ${room.list().length + 1}명` + (roomName ? ` · 방 ${roomName}` : '');
  }

  function sync() {
    if (mode !== 'field') return;
    sendPose(false);
    room.prune(Date.now());
    World.setPeers(room.list());
    UI.people(room.list(), block);
    text('hudNet', netLabel());
  }

  function block(id, name) {
    room.mute(id);
    UI.chat('', `${name} 님을 차단했어`);
    sync();
  }

  // ---- 채팅 입력 ----
  function openChat() {
    release();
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
    const sent = link && link.chat(nick, value, Date.now());
    if (!sent) return UI.toast(online ? '너무 빨라. 잠깐 뒤에 보내' : '아직 채팅 서버에 연결 안 됐어');
    UI.chat(nick, sent);
    closeChat();
  }

  // ---- 이동 ----
  function release() {
    for (const k of Object.keys(keys)) delete keys[k];
    mouseDown = fishHeld = false;
    lookId = null;
    resetStick();
  }

  function resetStick() {
    stickId = null;
    stick = { fwd: 0, side: 0 };
    $('knob').style.transform = '';
  }

  function applyControl() {
    control = Controls.resolve(choice, coarse);
    document.body.classList.toggle('touch', control === 'touch');
    for (const b of $('controlRow').querySelectorAll('button')) b.classList.toggle('selected', b.dataset.control === choice);
    release();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function stopFishing() {
    fishing.phase = 'idle';
    World.setBobber('idle');
  }

  function go(id) {
    place = DATA.places.find(p => p.id === id);
    nick = Net.cleanNick($('nick').value || nick);
    $('nick').value = nick;
    storage.setItem(NICK_SLOT, nick);
    mode = 'field';
    room.clear();
    World.load(id);
    stopFishing();
    UI.clearChat();
    UI.hideCatch();
    closeChat();
    if (link) link.join(id);
    show('menu', false);
    show('hud', true);
    text('hudPlace', place.name);
    UI.toast(`${place.name}에 도착했다`);
    if (document.activeElement) document.activeElement.blur();
    sync();
    sendPose(true);
  }

  function toMap() {
    mode = 'menu';
    release();
    stopFishing();
    closeChat();
    if (link) link.leave();
    room.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    show('hud', false);
    show('menu', true);
  }

  // ---- 낚시 ----
  function act() {
    if (mode !== 'field' || dexOpen()) return;
    if (['idle', 'caught', 'lost'].includes(fishing.phase)) {
      if (!World.nearWater()) return UI.toast('물가에 더 가까이 가야 해');
      Fishing.cast(fishing, Math.random);
      Sound.play('cast');
    } else Fishing.click(fishing);
    World.setBobber(fishing.phase);
  }

  function stepFishing(dt) {
    const before = fishing.phase;
    if (!['waiting', 'bite', 'reeling'].includes(before)) return;
    const m = move();
    if (m.fwd || m.side) return stopFishing();
    Fishing.step(fishing, dt, mouseDown || fishHeld || !!keys.Space, DATA.fish[place.id], Math.random);
    if (fishing.phase === before) return;
    World.setBobber(fishing.phase);
    if (fishing.phase === 'bite') Sound.play('bite');
    if (fishing.phase === 'lost') { Sound.play('lost'); UI.toast(before === 'bite' ? '입질을 놓쳤다' : '놓쳤다…'); }
    if (fishing.phase === 'caught') {
      Save.addFish(save, fishing.fish);
      Save.write(storage, save);
      Sound.play('caught');
      UI.caught(fishing.fish);
    }
  }

  function hint() {
    const touch = control === 'touch';
    if (fishing.phase === 'waiting') return touch ? '기다리는 중…' : '기다리는 중… (클릭하면 걷기)';
    if (fishing.phase === 'bite') return touch ? '입질! 지금 눌러!' : '입질! 지금 클릭!';
    if (fishing.phase === 'reeling') return '눌렀다 뗐다 하며 초록 칸을 유지해';
    if (typing()) return '';
    if (touch) return World.nearWater() ? '' : '물가로 가 보자';
    if (!document.pointerLockElement) return '화면 클릭: 마우스로 둘러보기 · Enter: 채팅';
    return World.nearWater() ? '클릭: 낚싯대 던지기 · Enter: 채팅' : '물가로 가 보자 · Enter: 채팅';
  }

  // ---- 입력 ----
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape') return show('dex', false);
    if (mode !== 'field' || dexOpen() || typing()) return;
    // 한글 입력 상태에서도 되도록 code 로 본다
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); return openChat(); }
    if (e.code === 'KeyM') return toMap();
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) act(); }
    keys[e.code] = true;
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
  document.addEventListener('keyup', e => { delete keys[e.code]; });
  window.addEventListener('blur', release);
  $('view').addEventListener('mousedown', e => {
    if (control !== 'pc' || e.button !== 0 || mode !== 'field') return;
    if (typing()) closeChat();
    if (!document.pointerLockElement) {
      const p = $('view').requestPointerLock();
      if (p && p.catch) p.catch(() => {});
      return;
    }
    mouseDown = true;
    act();
  });
  document.addEventListener('mouseup', () => { mouseDown = false; });
  document.addEventListener('mousemove', e => {
    if (mode === 'field' && document.pointerLockElement) World.look(e.movementX, e.movementY);
  });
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

  hold($('btnFish'), () => { fishHeld = true; act(); }, null, () => { fishHeld = false; });

  hold($('view'), e => {
    if (control !== 'touch' || lookId !== null) return false;
    if (typing()) closeChat();
    lookId = e.pointerId;
    lookX = e.clientX;
    lookY = e.clientY;
  }, e => {
    if (e.pointerId !== lookId || mode !== 'field') return;
    World.look((e.clientX - lookX) * 1.8, (e.clientY - lookY) * 1.8);
    lookX = e.clientX;
    lookY = e.clientY;
  }, e => { if (e.pointerId === lookId) lookId = null; });

  $('btnChat').onclick = openChat; // 휴대폰 키보드는 누른 그 순간에 focus 해야 뜬다
  $('btnSend').addEventListener('pointerdown', e => e.preventDefault()); // 입력칸 focus 유지
  $('btnSend').onclick = sendChat;
  for (const b of $('controlRow').querySelectorAll('button')) {
    b.onclick = () => {
      choice = b.dataset.control;
      storage.setItem(CONTROL_SLOT, choice);
      b.blur();
      applyControl();
    };
  }
  window.addEventListener('contextmenu', e => { if (control === 'touch') e.preventDefault(); });

  $('btnMap').onclick = () => { $('btnMap').blur(); toMap(); };
  $('btnDex').onclick = () => { $('btnDex').blur(); UI.dex(save); show('dex', true); };
  $('dexClose').onclick = () => show('dex', false);
  window.addEventListener('pagehide', () => { if (link) link.leave(); });
  window.addEventListener('pageshow', e => { if (e.persisted && link && mode === 'field') link.join(place.id); });

  // ---- 루프 ----
  function frame(now) {
    const dt = Math.min(.25, (now - last) / 1000);
    last = now;
    if (mode === 'field') {
      World.update(dt, move());
      if (!dexOpen()) stepFishing(dt);
      UI.field(fishing, hint());
      text('btnFish', FISH_LABEL[fishing.phase] || '던지기');
      World.render();
    }
    requestAnimationFrame(frame);
  }

  // 자동 점검용
  window.__game = {
    go,
    state: () => ({ mode, save, fishing, online, nick, control, peers: room.list(), shown: place && World.peerCount(), pos: place && World.position() })
  };

  if (!window.THREE) {
    document.body.textContent = '3D 엔진을 불러오지 못했어. 인터넷을 확인하고 새로고침해 줘.';
    return;
  }
  World.init($('view'));
  applyControl();
  UI.menu(go);
  $('nick').value = nick;
  if (window.mqtt) {
    link = Net.link({
      mqtt: window.mqtt, url: BROKER, id: myId,
      root: ROOT_TOPIC + (roomName ? '/' + roomName : ''),
      onMessage, onStatus: on => { online = on; if (on) sendPose(true); }
    });
  }
  setInterval(sync, 150); // 탭이 뒤에 있어도 신호는 계속 보낸다
  requestAnimationFrame(frame);
})();
