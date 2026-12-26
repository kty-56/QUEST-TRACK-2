// 게임 흐름: 지도 → 낚시터(낚시 + 같은 곳 사람들과 채팅·대회)
(function () {
  'use strict';
  const { $, show, text } = UI;
  const BROKER = 'wss://broker.emqx.io:8084/mqtt';
  const ROOT_TOPIC = 'fishchat-7f3k9q/v1';
  const NICK_SLOT = 'week03.nick', SETTINGS_SLOT = 'week03.settings', CONTROL_SLOT = 'week03.control', PLACE_SLOT = 'week03.place';
  const HELD_SLOT = 'week03.held', LUCK_SLOT = 'week03.luck', GIFT_SLOT = 'week03.gifts', CHARM_SLOT = 'week03.charms', FREE_SLOT = 'week03.free', GOD_SLOT = 'week03.god', KICK_SLOT = 'week03.kicked';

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
  let kickedUntil = Number(storage.getItem(KICK_SLOT)) || 0;
  const isMuted = id => (muted.get(id) || 0) > Date.now();
  const stored = (slot, blank) => { try { return Object.assign(blank, JSON.parse(storage.getItem(slot))); } catch (e) { return blank; } };

  // ---- 이벤트 ----
  // held: 관리자가 켜 둔 명령(event·sky·contest)의 서명된 원본. 그대로 간직했다가 늦게 온 사람에게 전해 준다
  const held = {}, everywhere = roomName + '/*', myLuck = stored(LUCK_SLOT, { luck: 1, until: 0 });
  const charms = stored(CHARM_SLOT, {}); // 부적 → 언제까지
  let free = storage.getItem(FREE_SLOT) === '1', robot = false, robotAt = 0, robotHold = false, want = '', combo = 0;
  const mortal = { endless: false, fly: false, water: false, hidden: false, speed: 1 }, god = stored(GOD_SLOT, { ...mortal });
  let frozenUntil = 0, given = { fish: '', until: 0 }; // 관리자가 얼린 때, 관리자가 물게 해 준 물고기
  const mighty = () => admin && god.endless && god.fly && free;
  // 관리자 왕관은 서명된 것만. 사람 목록과 이름표에 붙는다
  const crowned = () => { const c = live('crown'); return c && c.on ? held.crown.from : ''; };
  const folk = () => { const id = crowned(); return room.list().map(p => (p.id === id ? { ...p, nick: '👑 ' + p.nick } : p)); };
  let boost = Boost.none(), boostLeft = 0, skySet = null, surprised = Boost.surprise(Date.now()).active;
  const live = act => Boost.current(held[act], Date.now());

  function refreshBoost() {
    const now = Date.now(), event = live('event'), gift = myLuck.until > now ? { luck: myLuck.luck, left: Math.ceil((myLuck.until - now) / 1000) } : null;
    const worn = DATA.charms.filter(c => charms[c.id] > now).map(c => Object.assign({ left: Math.ceil((charms[c.id] - now) / 1000) }, c.boost));
    const auto = Boost.surprise(now), on = [event, auto.active && auto, gift, ...worn].filter(b => b && Boost.label(b));
    boost = Boost.combine(...on);
    boostLeft = on.length ? Math.min(...on.map(b => b.left)) : 0;
    skySet = live('sky');
    if (auto.active && !surprised && mode === 'field') { UI.toast(`깜짝 이벤트! 5분 동안 ${Boost.label(auto)}`, 'gold'); Sound.play('horn'); }
    surprised = auto.active;
  }

  function setLuck(luck, minutes) {
    Object.assign(myLuck, { luck, until: Date.now() + minutes * 60000 });
    storage.setItem(LUCK_SLOT, JSON.stringify(myLuck));
    refreshBoost();
  }

  // 더 새로 켠 것만 받는다. 배수가 전부 1 이면 껐다는 뜻
  function adopt(c, quiet) {
    if (!Boost.life(c) || (held[c.act] && held[c.act].at >= c.at)) return;
    held[c.act] = { from: c.from, act: c.act, to: c.to, text: c.text, at: c.at, sig: c.sig };
    heard(c.act);
    storage.setItem(HELD_SLOT, JSON.stringify(held));
    refreshBoost();
    if (quiet || !live(c.act)) return;
    if (c.act === 'event') {
      const what = Boost.label(live('event'));
      UI.toast(what ? `이벤트 시작! ${what}` : '이벤트가 끝났어', what ? 'gold' : '');
      if (what) { UI.chat('', `이벤트 시작! ${what} (${live('event').m}분)`, 'note big'); Sound.play('horn'); }
    }
    if (c.act === 'sky') UI.chat('', '관리자가 날씨와 시간을 바꿨어');
    if (c.act === 'contest') contestTick();
  }

  // 켜져 있는 것은 누구든 20초쯤마다 한 번 다시 알린다. 관리자가 나가도, 연결이 끊겼던 사람에게도 전해진다.
  // 남이 먼저 알리면 내 차례를 미루므로 사람이 많아도 말이 늘지 않는다
  const told = {}, tellAt = {};
  function heard(act) {
    told[act] = Date.now();
    tellAt[act] = told[act] + 15000 + Math.random() * 10000;
  }
  function tell() {
    if (link && online) for (const act of Boost.HELD) if (Date.now() >= (tellAt[act] || 0) && live(act)) { heard(act); link.admin(nick, held[act], true); }
  }
  // 새로 온 사람이 물으면 곧 알린다
  function answer() {
    for (const act of Boost.HELD) tellAt[act] = Math.min(tellAt[act] || 0, Math.max(Date.now() + 300 + Math.random() * 2000, (told[act] || 0) + 3000));
  }

  const typing = () => document.activeElement === $('chatLine');
  const panelOpen = () => !!UI.tab();
  const frozen = () => frozenUntil > Date.now();
  const move = () => frozen() ? { fwd: 0, side: 0 } : (stick.fwd || stick.side ? stick : Controls.keys(keys));
  const quality = () => params.get('quality') || (settings.quality === 'auto' ? (coarse || lowered ? 'low' : 'high') : settings.quality);
  function sky() {
    const now = Date.now(), set = skySet, time = set && Boost.TIME[set.time];
    return {
      hour: fixedHour !== null ? fixedHour : time || Env.hour(now),
      weather: fixedWeather || (set && set.weather !== 'auto' ? set.weather : Env.weather(now))
    };
  }
  const gear = (list, id) => list.find(x => x.id === id) || list[0];
  // 관리자를 끄면 관리자 낚싯대는 저절로 기본 낚싯대가 된다
  const rod = () => { const r = gear(DATA.rods, save.use.rod); return r.adminOnly && !admin ? DATA.rods[0] : r; };
  const ctx = () => {
    const s = sky();
    return { place: place.id, band: Env.band(s.hour), weather: s.weather, rod: rod(), bait: gear(DATA.baits, save.use.bait), boost: Boost.combine(boost, rod().boost), want: (admin && want) || (given.until > Date.now() ? given.fish : '') };
  };
  const vibrate = pattern => { if (control === 'touch' && navigator.vibrate) navigator.vibrate(pattern); };
  const keep = () => { Save.write(storage, save); UI.wallet(save, power()); };
  const power = () => ({ free: !!admin && free, endless: !!admin && god.endless });

  // ---- 온라인 ----
  function sendPose(force) {
    if (!link || mode !== 'field' || (admin && god.hidden)) return;
    const p = World.position(), now = Date.now(), bob = World.bobber();
    const state = { x: p.x, z: p.z, yaw: p.yaw, up: p.up, level: admin && god.endless ? -1 : Progress.level(save.xp).level, hat: save.use.hat, float: save.use.float, bob };
    const sign = [p.x, p.z, p.yaw, p.up, ...(bob || [])].map(v => v.toFixed(1)).join() + state.level + state.hat + state.float;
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
    const minutes = Math.min(120, parseInt(c.text, 10) || 0);
    if (c.act === 'mute') { muted.set(c.to, Date.now() + (minutes || 10) * 60000); UI.chat('', `관리자가 ${name} 님의 말을 ${minutes || 10}분 막았어`); }
    if (c.act === 'unmute') { muted.delete(c.to); UI.chat('', `${name} 님이 다시 말할 수 있어`); }
    if (c.act === 'kick') {
      if (c.to === myId) {
        kickedUntil = Date.now() + (minutes || 5) * 60000;
        storage.setItem(KICK_SLOT, kickedUntil);
        toMap();
        UI.toast(`관리자가 내보냈어. ${minutes || 5}분 뒤에 다시 들어올 수 있어`, 'bad');
      } else UI.chat('', `관리자가 ${name} 님을 내보냈어`);
    }
    if (c.act === 'gift') {
      if (!c.to || c.to === myId) take(c);
      if (c.to !== myId) UI.chat('', `관리자가 ${c.to ? name + ' 님에게' : '모두에게'} 선물을 보냈어`);
    }
    const said = Boost.parse(c.act, c.text), forMe = c.to === myId || (!c.to && c.from !== myId);
    if (c.act === 'voice') { Show.voice(c.text); UI.chat('', '👑 ' + c.text, 'note big'); Sound.play('horn'); }
    if (c.act === 'show' && said) { Show.play(said.kind); if (said.kind === 'quake') UI.toast('땅이 흔들린다!', 'gold'); Sound.play(said.kind === 'quake' ? 'snap' : 'level'); }
    if (c.act === 'freeze' && said && forMe) { frozenUntil = Date.now() + said.s * 1000; letGo(); UI.toast(`관리자가 ${said.s}초 동안 얼렸어`, 'bad'); }
    if (c.act === 'warp' && said && forMe && mode === 'field') warp(said);
    if (Boost.HELD.includes(c.act)) adopt(c);
    if (mode === 'field') sync();
  }

  function warp({ x, z, place: id }) {
    if (id && id !== place.id) { if (!DATA.places.some(p => p.id === id)) return; go(id); }
    if (x !== undefined) World.stand(x, z);
    letGo();
    Object.assign(fishing, Fishing.create());
    UI.toast('관리자가 불렀어!', 'gold');
    sendPose(true);
  }

  // 관리자가 바로 낚기: 진짜로 낚은 것과 똑같이 뽑고 똑같이 적는다. 남에게는 제일 좋은 하나만 알린다
  function bulk(n) {
    if (!admin) return;
    if (mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘');
    const c = ctx();
    let top = null, coins = 0, xp = 0;
    for (let i = 0; i < n; i++) {
      const fish = Fishing.pick(c, 1, true, Math.random), r = Progress.record(save, fish, { place: c.place, band: c.band, weather: c.weather, perfect: true, boost: c.boost });
      coins += r.coins;
      xp += r.xp;
      if (!top || fish.rarity > top.rarity || (fish.rarity === top.rarity && fish.cm > top.cm)) top = fish;
    }
    keep();
    UI.closePanel();
    World.caught(top);
    Sound.play('caught', top.rarity);
    UI.card(top, { coins, xp, first: false, best: false }, true, n > 1 ? [`${n}마리 중 가장 좋은 것`] : []);
    if (top.junk) return;
    link && link.catch(nick, top);
    record(best, myId, nick, top.name, top.cm, true);
  }

  function setGod(part) {
    if (!admin) return;
    const was = god.hidden;
    Object.assign(god, part);
    storage.setItem(GOD_SLOT, JSON.stringify(god));
    if (god.hidden && !was && link) link.vanish();
    keep();
    sendPose(true);
  }

  // "무한" 이라고 쓰거나 셀 수 있는 끝을 넘기면 무한
  function amount(value, most) {
    const t = value.replace(/[,\s]/g, '');
    if (/^(무한|무한대|∞|inf|infinity)$/i.test(t)) return Infinity;
    if (!/^\d+$/.test(t)) return null;
    return Number(t) > most ? Infinity : Number(t);
  }

  // 같은 선물을 다시 보내 두 번 받는 일이 없게 받은 표를 적어 둔다
  function take(c) {
    const gift = Boost.parse('gift', c.text), got = stored(GIFT_SLOT, {});
    if (!gift || got[c.sig]) return;
    const rodGift = gift.rod && DATA.rods.find(r => r.id === gift.rod && !r.adminOnly);
    if ((gift.rod && !rodGift) || (gift.fish && !Progress.kindOf(gift.fish))) return;
    for (const sig of Object.keys(got)) if (Date.now() - got[sig] > 15 * 60000) delete got[sig];
    got[c.sig] = Date.now();
    storage.setItem(GIFT_SLOT, JSON.stringify(got));
    let what = '';
    if (gift.coin) { save.coins = Math.min(Boost.COIN_MAX, save.coins + gift.coin); what = `+${gift.coin.toLocaleString('ko-KR')} 코인`; }
    if (gift.luck) { setLuck(gift.luck, gift.m); what = `${gift.m}분 동안 행운 ×${gift.luck}`; }
    if (gift.up) { save.xp = Progress.xpFor(Math.min(Progress.LEVELS, Progress.level(save.xp).level + gift.up)); what = `레벨 +${gift.up}`; }
    if (rodGift) { if (!save.own.rod.includes(rodGift.id)) save.own.rod.push(rodGift.id); save.use.rod = rodGift.id; what = rodGift.name; }
    if (gift.fish) { given = { fish: gift.fish, until: Date.now() + gift.m * 60000 }; what = `${gift.m}분 동안 ${gift.fish}만 물어`; }
    keep();
    UI.toast('관리자 선물! ' + what, 'gold');
    Sound.play('coin');
  }

  // wide: 모든 낚시터에 가는 명령
  async function command(act, to = '', value = '', wide = false) {
    if (!admin) return;
    if (!wide && mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘');
    const c = { from: myId, act, to, text: Net.cleanText(value), at: Date.now() };
    c.sig = await admin.sign(c, wide ? everywhere : where());
    if (!link || !link.admin(nick, c, wide)) return UI.toast('아직 채팅 서버에 연결 안 됐어');
    obey(c);
    if (UI.tab() === 'admin') openPanel('admin');
  }

  function setAdmin(who) {
    admin = who;
    document.body.classList.toggle('admin', !!who);
    if (!who) { free = robot = robotHold = false; want = ''; storage.removeItem(FREE_SLOT); }
    if (!who) { Object.assign(god, mortal); storage.removeItem(GOD_SLOT); }
    UI.wallet(save, power());
  }

  async function useCode(code) {
    UI.toast('확인 중…');
    const got = await Admin.unlock(storage, code);
    if (!got) return UI.toast('틀린 코드야', 'bad');
    setAdmin(got);
    UI.toast('관리자 권한을 받았어', 'gold');
    Sound.play('level');
    if (UI.tab() === 'settings') openPanel('admin');
  }

  function onMessage(m) {
    if (m.kind === 'ask') return answer();
    if (m.kind === 'admin') {
      const same = held[m.act];
      if (same && same.sig === m.sig) return heard(m.act); // 이미 아는 이벤트를 누가 전해 준 것
      if (!m.everywhere && mode !== 'field') return;
      const here = m.everywhere ? everywhere : where();
      Admin.verify(m, here, Date.now(), undefined, Boost.life(m)).then(ok => {
        if (ok && (m.everywhere || (mode === 'field' && here === where()))) obey(m);
      });
      return;
    }
    if (m.kind === 'chat' && isMuted(m.id)) return;
    const known = room.list().find(p => p.id === m.id);
    if (!room.receive(m, Date.now())) return;
    if (m.kind === 'pose' && !known) {
      UI.chat('', `${m.nick} 님이 여기 있어`);
      World.setPeers(folk());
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

  // 10분마다 열리는 대어 대회와 관리자가 여는 번개 대회. 시작과 끝을 각자 시계로 알아챈다
  function contestNow() {
    const now = Env.contest(Date.now()), extra = live('contest');
    return !now.active && extra ? { id: 'e' + held.contest.at, active: true, left: extra.left } : now;
  }

  function contestTick() {
    const now = contestNow(), was = contest;
    contest = now;
    if (was.active && (!now.active || was.id !== now.id)) finishContest();
    if (now.active && (!was.active || was.id !== now.id)) {
      board = new Map();
      if (mode === 'field') { UI.toast('대어 대회 시작! 3분 동안 가장 큰 물고기', 'gold'); Sound.play('horn'); }
    }
  }

  function finishContest() {
    const top = ranked(board)[0];
    if (!top || mode !== 'field') return;
    if (!top.mine) return UI.toast(`대회 끝 · 1등 ${top.nick} 님 ${top.fish} ${top.cm}cm`);
    save.stats.wins++;
    Progress.earn(save, 300);
    Progress.award(save, null);
    keep();
    UI.toast(`대회 우승! ${top.fish} ${top.cm}cm · +300 코인`, 'gold');
    Sound.play('level');
  }

  function sync() {
    const left = contest.left;
    refreshBoost();
    tell();
    contestTick();
    refreshAdmin();
    if (UI.tab() === 'rank' && contest.left !== left) openPanel('rank'); // 남은 시간이 바뀔 때만
    if (mode !== 'field') return;
    sendPose(false);
    room.prune(Date.now());
    World.setPeers(folk());
    UI.people(folk(), block, admin && { muted: isMuted, run: command });
    text('hudNet', netLabel());
    const s = sky(), h = Math.floor(s.hour), min = String(Math.floor((s.hour % 1) * 6) * 10).padStart(2, '0');
    text('hudTime', `${String(h).padStart(2, '0')}:${min} · ${{ clear: '맑음', cloudy: '흐림', rain: '비', fog: '안개' }[s.weather] || ''}`);
    const what = Boost.label(boost);
    show('eventBar', !!what);
    if (what) text('eventBar', what + (boostLeft <= 7200 ? ` · ${clock(boostLeft)}` : ''));
    const top = ranked(board)[0];
    show('banner', contest.active);
    if (contest.active) text('banner', `대어 대회 ${clock(contest.left)}` + (top ? ` · 1등 ${top.nick} ${top.cm}cm` : ' · 아직 기록 없음'));
  }

  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const crowd = () => room.list().map(p => ({ id: p.id, nick: p.nick, level: p.level, muted: isMuted(p.id) }));

  // 관리자 창은 사람이 드나들거나 이벤트가 바뀔 때만, 글을 쓰는 중이 아닐 때 다시 그린다
  let adminSign = '';
  function refreshAdmin() {
    if (UI.tab() !== 'admin' || $('panelBody').contains(document.activeElement)) return;
    const sign = JSON.stringify([crowd().map(p => [p.id, p.nick, p.muted]), Boost.label(live('event') || {}), contest.active]);
    if (sign !== adminSign) { adminSign = sign; openPanel('admin'); }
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
      save, settings, contest, board: ranked(board), best: ranked(best), surprise: Boost.surprise(Date.now()), onSet: set,
      admin, onCode: useCode, onAdmin: command, onOpen: openPanel,
      people: crowd(), event: live('event'), sky: skySet, myLuck: myLuck.until > Date.now() ? myLuck.luck : 1,
      onEvent: spec => command('event', '', JSON.stringify(spec || Object.assign(Boost.none(), { m: 1440 })), true),
      onSky: spec => command('sky', '', JSON.stringify(Object.assign({ m: 60 }, spec)), true),
      onContest: () => (contest.active ? UI.toast('이미 대회 중이야') : command('contest', '', '{"m":3}', true)),
      onNotice: (value, wide) => command('notice', '', value, wide),
      onGift: (to, gift, wide) => command('gift', to, JSON.stringify(gift), wide),
      god: { ...god, all: !!mighty() }, crown: !!crowned(),
      onGod(key, value) { setGod({ [key]: value }); openPanel(UI.tab()); },
      onGodMode() {
        const on = !mighty();
        free = on;
        storage.setItem(FREE_SLOT, on ? '1' : '0');
        setGod({ endless: on, fly: on, water: on, speed: on ? 3 : 1 });
        setLuck(on ? 100 : 1, on ? 24 * 60 : 0);
        if (on) Progress.buy(save, 'rod', 'admin', { admin: true });
        keep();
        UI.toast(on ? '신 모드! 무한 코인 · 무한 레벨 · 하늘 날기 · 행운 ×100' : '신 모드를 껐어', 'gold');
        Sound.play('level');
        openPanel(UI.tab());
      },
      onUnlock() {
        if (!admin) return;
        for (const [kind, list] of [['rod', DATA.rods], ['bait', DATA.baits], ['hat', DATA.hats], ['float', DATA.floats]])
          for (const x of list) if (!x.adminOnly && !save.own[kind].includes(x.id)) save.own[kind].push(x.id);
        keep();
        UI.toast('장비를 전부 열었어', 'gold');
        openPanel('admin');
      },
      onDex() {
        if (!admin) return;
        for (const k of Progress.all()) if (!save.dex[k.name]) save.dex[k.name] = { count: 1, maxCm: k.maxCm };
        Progress.award(save, null);
        keep();
        UI.toast('도감을 전부 채웠어', 'gold');
        openPanel('admin');
      },
      onQuests() {
        if (!admin) return;
        const sum = save.quests.reduce((n, q) => n + q.reward, 0);
        Progress.earn(save, sum);
        save.quests = [];
        Progress.quests(save);
        keep();
        UI.toast(`과제를 끝냈어 +${sum}`, 'gold');
        openPanel('admin');
      },
      onCatch: bulk,
      onShow: kind => command('show', '', JSON.stringify({ kind }), true),
      onVoice: value => command('voice', '', value, true),
      onCrown: () => command('crown', '', JSON.stringify({ m: 1440, on: crowned() ? 0 : 1 }), true),
      onSummon(to, wide) { if (mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘'); const p = World.position(); command('warp', to, JSON.stringify({ x: Math.round(p.x * 10) / 10, z: Math.round(Math.max(p.z, -3) * 10) / 10 + 1.5, ...(wide && { place: place.id }) }), wide); },
      onFreeze: to => command('freeze', to, '{"s":10}'),
      onVisit(id) { const p = room.list().find(x => x.id === id); if (p && admin) { World.stand(p.x, p.z + 1.2); UI.closePanel(); sendPose(true); } },
      onMyLuck(n) { if (admin) { setLuck(n, 24 * 60); openPanel('admin'); } },
      onLevel(value) {
        const n = amount(value, Progress.LEVELS);
        if (!admin) return;
        if (!n) return UI.toast('1 이상의 숫자나 "무한"이라고 써 줘', 'bad');
        if (n !== Infinity) save.xp = Progress.xpFor(n);
        setGod({ endless: n === Infinity });
        Sound.play('level');
        UI.toast(n === Infinity ? '레벨이 무한이 됐어' : `레벨을 ${n.toLocaleString('ko-KR')}(으)로 바꿨어`, 'gold');
        openPanel('admin');
      },
      onCoins(value) {
        const n = amount(value, Boost.COIN_MAX);
        if (!admin) return;
        if (n === null) return UI.toast('숫자나 "무한"이라고 써 줘', 'bad');
        free = n === Infinity;
        storage.setItem(FREE_SLOT, free ? '1' : '0');
        if (!free) save.coins = n;
        keep();
        Sound.play('coin');
        UI.toast(free ? '코인이 무한이 됐어' : `코인을 ${n.toLocaleString('ko-KR')}(으)로 바꿨어`, 'gold');
        openPanel('admin');
      },
      onDrop() { Admin.drop(storage); setAdmin(null); setLuck(1, 0); if (save.use.rod === 'admin') save.use.rod = 'bamboo'; keep(); UI.toast('관리자를 껐어'); openPanel('settings'); },
      onBuy(kind, id) {
        const result = Progress.buy(save, kind, id, { admin: !!admin, free: admin && free });
        if (result === 'bought') Sound.play('coin');
        keep();
        sendPose(true);
        openPanel('shop');
      },
      free: !!admin && free, robot, want, charms,
      onFree() { if (!admin) return; free = !free; storage.setItem(FREE_SLOT, free ? '1' : '0'); keep(); openPanel(UI.tab()); },
      onRobot() { if (!admin) return; robot = !robot; robotHold = false; UI.toast(robot ? '자동 낚시를 켰어. 물가에 서 있으면 알아서 낚아' : '자동 낚시를 껐어'); openPanel('admin'); },
      onWant(name) { if (!admin) return; want = name; UI.toast(name ? `이제 ${name}만 물어` : '아무거나 물어'); },
      onCharm(id) {
        const c = DATA.charms.find(x => x.id === id), pay = admin && free ? 0 : c.price;
        if (save.coins < pay) return UI.toast('코인이 모자라', 'bad');
        save.coins -= pay;
        charms[id] = Math.min(Math.max(Date.now(), charms[id] || 0) + 10 * 60000, Date.now() + 60 * 60000);
        storage.setItem(CHARM_SLOT, JSON.stringify(charms));
        refreshBoost();
        keep();
        Sound.play('coin');
        UI.toast(`${c.name}! ${Boost.label(c.boost)}`, 'gold');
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
    if (frozen()) return;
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
    // 놓치지 않고 이어 낚으면 한 마리마다 코인 5%씩, 50%까지
    if (!fish.junk) combo++;
    const extra = Math.min(50, Math.max(0, combo - 1) * 5);
    const r = Progress.record(save, fish, { place: c.place, band: c.band, weather: c.weather, perfect: fishing.perfect, boost: Boost.combine(c.boost, fish.junk ? null : { coin: 1 + extra / 100 }) });
    keep();
    World.caught(fish);
    Sound.play('caught', fish.rarity);
    vibrate([80, 40, 120]);
    UI.card(fish, r, fishing.perfect, [
      ...(extra && !fish.junk ? [`연속 ${combo}마리 · 코인 +${extra}%`] : []),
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

  // 관리자의 자동 낚시: 사람이 누르는 것과 똑같은 길로 던지고, 채고, 감는다
  function autoFish(now) {
    robotHold = false;
    if (!robot || panelOpen()) return;
    const p = fishing.phase, m = move();
    if (['idle', 'caught', 'lost'].includes(p)) {
      if (!robotAt) robotAt = now + (p === 'caught' ? 1800 : 700);
      if (now < robotAt || m.fwd || m.side || !World.nearWater()) return;
      robotAt = 0;
      press();
    } else if (p === 'charge' && fishing.power >= .93) cast();
    else if (p === 'bite') press();
    else if (p === 'reeling') robotHold = fishing.tension < .7;
  }

  function stepFishing(dt) {
    const phase = fishing.phase;
    if (['idle', 'caught', 'lost'].includes(phase)) return;
    const m = move();
    if ((phase === 'waiting' || phase === 'bite') && (m.fwd || m.side)) { fishing.phase = 'idle'; return; } // 걸으면 걷는다
    const holding = mouseDown || fishHeld || !!keys.Space || robotHold;
    const happened = Fishing.step(fishing, dt, { holding, side: robot && !m.side ? -fishing.dir : m.side > .3 ? 1 : m.side < -.3 ? -1 : 0 }, ctx(), Math.random);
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
    if (LOSS[happened]) { combo = 0; Sound.play(happened === 'snap' ? 'snap' : 'lost'); UI.toast(LOSS[happened], 'bad'); }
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
    if (playing) { autoFish(now); stepFishing(dt); }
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
      god: admin ? god : null, floatColor: gear(DATA.floats, save.use.float).color, showcase: !playing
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
      mode, admin: !!admin, save, boost, sky: sky(), fishing, online, nick, control, quality: quality(), width: $('view').width, contest,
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
  Admin.restore(storage).then(a => { if (a && !admin) setAdmin(a); });
  // 새로고침해도 켜져 있던 이벤트가 이어진다. 저장된 것도 서명을 다시 확인한다
  for (const c of Object.values(stored(HELD_SLOT, {})))
    if (c && Boost.life(c)) Admin.verify(c, everywhere, Date.now(), undefined, Boost.life(c)).then(ok => { if (ok) adopt(c, true); });
  if (window.mqtt) {
    link = Net.link({
      mqtt: window.mqtt, url: BROKER, id: myId,
      root: ROOT_TOPIC + (roomName ? '/' + roomName : ''),
      onMessage, onStatus: on => { online = on; if (on) { sendPose(true); link.ask(nick); } }
    });
  }
  setInterval(sync, 150); // 탭이 뒤에 있어도 신호는 계속 보낸다
  setInterval(() => {
    const s = sky();
    Sound.ambience({ night: Env.band(s.hour) === 'night', rain: s.weather === 'rain', sea: place && place.id === 'sea', quiet: document.hidden });
  }, 1000);
  requestAnimationFrame(frame);
})();
