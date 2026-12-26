// 게임 흐름: 지도 → 낚시터 → 낚시 / 말싸움
(function () {
  'use strict';
  const { $, show, text } = UI;
  const KEY_SLOT = 'week03.apiKey';
  const ERRORS = {
    key: 'API 키가 틀렸거나 권한이 없어. 키를 다시 넣어 줘.',
    rate: '요청이 너무 많거나 한도를 넘었어. 잠깐 뒤에 다시 말해.',
    network: '연결이 안 돼. 인터넷을 확인하고 다시 말해.',
    api: 'AI 서버에서 오류가 났어. 다시 말해.',
    refusal: 'AI 가 이 말은 채점을 거절했어. 다른 말로 해 봐.',
    broken: '심판 답이 깨졌어. 다시 말해.',
    billing: 'API 크레딧이 없어. console.anthropic.com 의 결제(Billing)에서 충전해 줘.',
    request: 'API 가 요청을 거절했어.'
  };

  let storage;
  try { storage = window.localStorage; storage.getItem(KEY_SLOT); }
  catch (e) { storage = { getItem: () => null, setItem() {}, removeItem() {} }; }

  const save = Save.load(storage);
  const fishing = Fishing.create();
  const keys = {};
  let mode = 'menu', place = null, fight = null, mouseDown = false, judge = null, fakeJudge = null, last = performance.now();

  const apiKey = () => storage.getItem(KEY_SLOT) || '';
  const npcsOf = id => DATA.npcs.filter(n => n.place === id);
  const modalOpen = () => !$('keybox').classList.contains('hidden') || !$('dex').classList.contains('hidden');

  // ---- 이동 ----
  function release() {
    for (const k of Object.keys(keys)) delete keys[k];
    mouseDown = false;
  }

  function stopFishing() {
    fishing.phase = 'idle';
    World.setBobber('idle');
  }

  function go(id) {
    place = DATA.places.find(p => p.id === id);
    mode = 'field';
    World.load(id, npcsOf(id), save.beaten);
    stopFishing();
    show('menu', false);
    show('hud', true);
    text('hudPlace', place.name);
    UI.toast(`${place.name}에 도착했다`);
  }

  function toMap() {
    mode = 'menu';
    release();
    stopFishing();
    if (document.pointerLockElement) document.exitPointerLock();
    UI.menu(save, go);
    show('hud', false);
    show('menu', true);
  }

  // ---- 낚시 ----
  function act() {
    if (mode !== 'field' || modalOpen()) return;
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
    if (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD) return stopFishing();
    Fishing.step(fishing, dt, mouseDown || !!keys.Space, DATA.fish[place.id], Math.random);
    if (fishing.phase === before) return;
    World.setBobber(fishing.phase);
    if (fishing.phase === 'bite') Sound.play('bite');
    if (fishing.phase === 'lost') { Sound.play('lost'); UI.toast(before === 'bite' ? '입질을 놓쳤다' : '놓쳤다…'); }
    if (fishing.phase === 'caught') {
      Save.addFish(save, fishing.fish);
      Save.write(storage, save);
      Sound.play('caught');
      UI.toast(`${fishing.fish.name} ${fishing.fish.cm}cm 를 잡았다!`);
    }
  }

  function hint() {
    if (fishing.phase === 'waiting') return '기다리는 중… (클릭하면 걷기)';
    if (fishing.phase === 'bite') return '입질! 지금 클릭!';
    if (fishing.phase === 'reeling') return '눌렀다 뗐다 하며 초록 칸을 유지해';
    const npc = World.nearNpc();
    if (npc) return `E : ${npc.name}(${UI.tierName(npc.tier)}) 에게 시비 걸기`;
    if (!document.pointerLockElement) return '화면을 클릭하면 마우스로 둘러볼 수 있어';
    return World.nearWater() ? '클릭: 낚싯대 던지기' : '물가나 사람 쪽으로 가 보자';
  }

  // ---- 말싸움 ----
  function openKeys(why) {
    text('keyWhy', why || '말싸움 상대와 심판은 AI 라서 네 API 키가 필요해.');
    text('keyState', apiKey() ? '저장된 키가 있어.' : '저장된 키가 없어.');
    $('keyInput').value = '';
    release();
    if (document.pointerLockElement) document.exitPointerLock();
    show('keybox', true);
    $('keyInput').focus(); // 붙여넣은 키가 채팅칸으로 가면 안 된다
  }

  function closeKeys() {
    show('keybox', false);
    $('keyInput').value = '';
    if (mode === 'battle') $('line').focus();
  }

  function saveKey() {
    const value = $('keyInput').value.trim();
    if (!value) return text('keyState', '키를 입력해 줘.');
    storage.setItem(KEY_SLOT, value);
    judge = null;
    if (mode === 'battle') text('status', '키를 저장했어. 다시 말해 봐.');
    closeKeys();
  }

  function challenge(tier) {
    const npc = DATA.npcs.find(n => n.tier === tier);
    if (!npc || mode !== 'field') return;
    if (!apiKey() && !fakeJudge) return openKeys('말싸움을 하려면 API 키를 먼저 넣어 줘.');
    release();
    stopFishing();
    if (document.pointerLockElement) document.exitPointerLock();
    mode = 'battle';
    fight = { npc, b: Rules.newBattle(tier), history: [], left: Rules.TIME_LIMIT };
    UI.openBattle(npc, save.tier);
    UI.battle(fight.b, fight.left);
    $('line').focus();
  }

  function finish() {
    const { b, npc } = fight;
    const before = save.tier;
    if (b.result === 'win') {
      save.tier = Rules.nextTier(save.tier, b);
      if (!save.beaten.includes(npc.tier)) save.beaten.push(npc.tier);
      Save.write(storage, save);
    }
    Sound.play(b.result === 'win' ? 'win' : 'lose');
    const up = save.tier > before ? ` 티어 상승: ${UI.tierName(before)} → ${UI.tierName(save.tier)}` : '';
    UI.say('note', { win: '🏆 말싸움 승리!', lose: '💀 말문이 막혀 버렸다. 패배.', draw: '🤝 무승부.' }[b.result] + up);
    text('status', '');
  }

  async function submit(value) {
    const line = String(value).trim().slice(0, 200);
    const now = fight;
    if (mode !== 'battle' || modalOpen() || !line || now.b.busy || now.b.result) return;
    now.b.busy = true;
    text('status', `${now.npc.name} 이(가) 생각 중…`);
    UI.battle(now.b, now.left);
    try {
      if (!fakeJudge && !judge) judge = await AI.connect(apiKey());
      const verdict = await (fakeJudge || judge)({
        npc: now.npc, tierName: UI.tierName(now.npc.tier), history: now.history.slice(), line, biggest: Save.biggest(save)
      });
      if (fight !== now || mode !== 'battle') return; // 기다리는 사이에 도망간 경우
      const r = Rules.playTurn(now.b, line, verdict);
      const p = verdict.player;
      UI.say('me', line, `논리 ${p.logic} · 드립 ${p.drip} → -${r.toFoe}` + (r.toFoe === 0 && p.logic + p.drip > 0 ? ' (했던 말 반복!)' : ` · ${p.comment}`));
      if (r.toMe > 0 || now.b.foe > 0) UI.say('foe', verdict.reply.text, `내 멘탈 -${r.toMe}`);
      now.history.push({ me: line, foe: verdict.reply.text });
      Sound.play(r.toFoe >= r.toMe ? 'hit' : 'hurt');
      $('line').value = '';
      now.left = Rules.TIME_LIMIT;
      text('status', '');
      if (now.b.result) finish();
    } catch (err) {
      if (fight !== now || mode !== 'battle') return;
      const kind = AI.errorKind(err);
      console.warn('말싸움 판정 실패:', kind, err.message);
      now.left = Rules.TIME_LIMIT; // 실패한 시도가 시간 초과로 턴을 먹지 않게
      const why = kind === 'request' ? ` (${String(err.message).slice(0, 120)})` : '';
      text('status', ERRORS[kind] + why + ' (턴은 그대로야)');
      if (kind === 'key') { judge = null; openKeys(ERRORS.key); }
    } finally {
      now.b.busy = false;
      if (fight === now && mode === 'battle') {
        UI.battle(now.b, now.left);
        if (!modalOpen()) $('line').focus();
      }
    }
  }

  function leave() {
    const tier = fight.npc.tier;
    fight = null;
    mode = 'field';
    show('battle', false);
    $('line').blur();
    text('hudTier', UI.tierName(save.tier));
    // 이긴 상대의 머리 위 표시를 갱신하되 서 있던 자리는 유지
    if (save.beaten.includes(tier)) World.mark(tier);
  }

  function tickBattle(dt) {
    const { b } = fight;
    if (b.result || b.busy || modalOpen()) return;
    fight.left -= dt;
    if (fight.left <= 0) {
      const r = Rules.timeout(b);
      UI.say('note', `⏰ 말문이 막혔다! 멘탈 -${r.toMe}`);
      Sound.play('hurt');
      fight.left = Rules.TIME_LIMIT;
      if (b.result) finish();
    }
    UI.battle(b, fight.left);
  }

  // ---- 입력 ----
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape') {
      if (modalOpen()) { show('dex', false); closeKeys(); }
      return;
    }
    if (mode !== 'field' || modalOpen()) return;
    // 한글 입력 상태에서도 되도록 code 로 본다
    if (e.code === 'KeyE') {
      e.preventDefault();
      const npc = World.nearNpc();
      if (npc && !e.repeat) challenge(npc.tier);
      return;
    }
    if (e.code === 'KeyM') return toMap();
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) act(); }
    keys[e.code] = true;
  });
  document.addEventListener('keyup', e => { delete keys[e.code]; });
  window.addEventListener('blur', release);
  $('view').addEventListener('mousedown', e => {
    if (e.button !== 0 || mode !== 'field') return;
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

  $('line').addEventListener('keydown', e => {
    // 한글 조합 중의 Enter 는 글자 확정용이므로 보내지 않는다
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    submit($('line').value);
  });
  $('send').onclick = () => submit($('line').value);
  $('leave').onclick = leave;
  $('btnMap').onclick = () => { $('btnMap').blur(); toMap(); };
  $('btnKey').onclick = () => openKeys();
  $('btnDex').onclick = () => { UI.dex(save); show('dex', true); };
  $('dexClose').onclick = () => show('dex', false);
  $('keyClose').onclick = closeKeys;
  $('keySave').onclick = saveKey;
  $('keyInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveKey(); }
  });
  $('keyDelete').onclick = () => {
    storage.removeItem(KEY_SLOT);
    judge = null;
    text('keyState', '키를 지웠어.');
  };

  // ---- 루프 ----
  function frame(now) {
    const dt = Math.min(.25, (now - last) / 1000);
    last = now;
    if (mode === 'field') {
      World.update(dt, keys);
      if (!modalOpen()) stepFishing(dt);
      UI.field(fishing, hint());
      World.render();
    } else if (mode === 'battle') {
      tickBattle(dt);
      World.update(dt, {});
      World.render();
    }
    requestAnimationFrame(frame);
  }

  // 자동 점검용
  window.__game = {
    go, challenge, submit,
    setJudge: fn => { fakeJudge = fn; },
    state: () => ({ mode, save, fishing, battle: fight && fight.b, left: fight && fight.left, pos: place && World.position() })
  };

  if (!window.THREE) {
    document.body.textContent = '3D 엔진을 불러오지 못했어. 인터넷을 확인하고 새로고침해 줘.';
    return;
  }
  World.init($('view'));
  UI.menu(save, go);
  requestAnimationFrame(frame);
})();
