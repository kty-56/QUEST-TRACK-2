// 게임 흐름: 지도 → 낚시터(낚시 + 같은 곳 사람들과 채팅·대회)
(function () {
  'use strict';
  const { $, show, text } = UI;
  const BROKER = 'wss://broker.emqx.io:8084/mqtt';
  const ROOT_TOPIC = 'fishchat-7f3k9q/v1';
  const NICK_SLOT = 'week03.nick', SETTINGS_SLOT = 'week03.settings', CONTROL_SLOT = 'week03.control', PLACE_SLOT = 'week03.place', FRESH_SLOT = 'week03.fresh', FIT_SLOT = 'week03.fit';
  const HELD_SLOT = 'week03.held', LUCK_SLOT = 'week03.luck', GIFT_SLOT = 'week03.gifts', CHARM_SLOT = 'week03.charms', FREE_SLOT = 'week03.free', GOD_SLOT = 'week03.god', KICK_SLOT = 'week03.kicked', LOOK_SLOT = 'week03.look', BLOCK_SLOT = 'week03.blocked';

  let storage;
  try { storage = window.localStorage; storage.getItem(NICK_SLOT); }
  catch (e) { storage = { getItem: () => null, setItem() {}, removeItem() {} }; }
  storage.removeItem('week03.apiKey'); // 예전 AI 버전이 남긴 키는 지운다
  const device = storage; // 계정으로 나누기 전의 저장소

  // ?room=이름 : 그 이름끼리 따로 모인다. ?quality= ?hour= ?weather= : 화면 확인용
  const params = new URLSearchParams(location.search);
  const roomName = (params.get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
  const fixedHour = params.has('hour') ? Number(params.get('hour')) % 24 : null;
  const fixedWeather = params.get('weather');
  const letters = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => (x % 36).toString(36)).join('');
  // 계정. 점검용 방(test-)은 가입 없이 들어가고, &account=1 을 붙이면 거기서도 가입한다
  const testing = roomName.startsWith('test-'), canKeep = (() => { try { device.setItem('week03.try', '1'); const ok = device.getItem('week03.try') === '1'; device.removeItem('week03.try'); return ok; } catch (e) { return false; } })();
  const NAME_DESKS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const names = { mqtt: window.mqtt, urls: NAME_DESKS, base: ROOT_TOPIC + '/names' + (testing ? '/' + roomName : '') };
  const account = Account.open(device, {
    clean: Net.cleanNick,
    ask: (name, own) => Account.claim({ ...names, nick: name, own }),
    drop: (name, pub) => Account.release({ ...names, nick: name, pub })
  });
  storage = account.storage;
  // 저장이 막힌 브라우저는 계정을 둘 곳이 없으니 예전처럼 바로 한다
  let gated = !account.me && canKeep && (!testing || params.has('account')), guest = false;
  // 뒤 네 글자가 옷·머리 색을 정한다. 다시 들어와도 같은 모습이게 적어 둔다
  if (!/^[a-z0-9]{4}$/.test(storage.getItem(LOOK_SLOT) || '')) storage.setItem(LOOK_SLOT, letters(4));
  const myId = letters(6) + storage.getItem(LOOK_SLOT);
  // 차단한 사람: [{ face, nick }]. 다음에 들어와도 그대로다
  const readBlocked = () => {
    try { return JSON.parse(storage.getItem(BLOCK_SLOT)).filter(b => b && /^[a-z0-9]{4}$/.test(b.face) && typeof b.nick === 'string'); } catch (e) { return []; }
  };
  let blocked = readBlocked();
  const room = Net.createRoom(myId, blocked.map(b => b.face));

  const save = Save.load(storage);
  if (!save.style) save.style = Look.random(parseInt(myId.slice(-4), 36)).style; // 아직 안 꾸민 사람도 저마다 다르게 생겼다
  const fishing = Fishing.create();
  const keys = {};
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const settings = { control: storage.getItem(CONTROL_SLOT) || 'auto', quality: 'auto', volume: .7, ambient: true, music: true, sens: 1, scale: 1, shake: 'auto', theme: 'auto' };
  try {
    const kept = JSON.parse(storage.getItem(SETTINGS_SLOT)) || {};
    for (const k of ['quality', 'volume', 'ambient', 'music', 'sens', 'scale', 'shake', 'theme']) if (typeof kept[k] === typeof settings[k]) settings[k] = kept[k];
  } catch (e) { /* 처음이거나 깨진 설정 */ }

  // 화면 흔들림: '자동' 이면 기기의 '움직임 줄이기'를 따른다
  const lessMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const steady = () => document.documentElement.classList.toggle('calm', settings.shake === 'auto' ? lessMotion.matches : settings.shake === 'off');
  if (lessMotion.addEventListener) lessMotion.addEventListener('change', steady);
  steady();

  // 화면 색: '자동' 이면 기기를 따른다
  const darkDevice = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  function paintTheme(soft) {
    const root = document.documentElement, dark = settings.theme === 'auto' ? darkDevice.matches : settings.theme === 'dark';
    if (soft) { root.classList.add('tint'); setTimeout(() => root.classList.remove('tint'), 380); }
    root.classList.toggle('dark', dark);
    root.classList.toggle('light', !dark);
    document.querySelector('meta[name=theme-color]').content = dark ? '#07181f' : '#dfe8e0';
  }
  if (darkDevice.addEventListener) darkDevice.addEventListener('change', () => paintTheme(true));
  paintTheme();

  let nick = account.me || Net.cleanNick(storage.getItem(NICK_SLOT) || '낚시꾼' + Math.floor(1000 + Math.random() * 9000));
  let mode = 'menu', place = null, online = false, link = null, last = performance.now();
  let fingers = coarse, control = Controls.resolve(settings.control, fingers); // fingers: 마지막에 쓴 것이 손가락인지
  let mouseDown = false, fishHeld = false, dragging = false;
  // noLock: 마우스를 못 잡는 환경, tamed: 한 번이라도 잡혔는지, freed: Q 로 풀어 둔 상태
  let noLock = false, tamed = false, freed = false;
  let sentPose = '', sentAt = 0, stick = { fwd: 0, side: 0 }, stickId = null, lookId = null, lookX = 0, lookY = 0;
  let contest = Env.contest(Date.now()), board = new Map(), best = new Map(), buzzTick = 0, dailyBonus = 0;
  let trip = 0, restUntil = 0, cardTimer = 0, market = Env.market(Date.now()), skipped = false;
  let lesson = null, note = null, slips = 0, fresh = null, swarm = null; // 첫 낚시 안내, 방금 놓친 까닭, 잇달아 놓친 수, 카드에 뜬 고기, 물고기 떼
  const noLesson = testing && !params.has('lesson');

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
  const mortal = { endless: false, fly: false, water: false, hidden: false, giant: false, shiny: false, mut: '', trait: '', instant: false, yank: false, tough: false, ghost: false, bag: false, tier: 0, cm: 0, many: 1, pay: 1, learn: 1, size: 1, speed: 1 }, god = stored(GOD_SLOT, { ...mortal });
  let lured = null; // 관리자가 부른 물고기 떼
  const gather = () => (lured && lured.place === place.id && lured.until > Date.now() ? { x: lured.x, z: lured.z, left: Math.ceil((lured.until - Date.now()) / 1000) } : Env.school(Date.now(), place.id));
  let shrunk = { n: 1, until: 0 }; // 관리자가 바꿔 놓은 내 몸 크기
  const size = () => (shrunk.until > Date.now() ? shrunk.n : admin ? god.size : 1);
  let frozenUntil = 0, given = { fish: '', cm: 0, until: 0 }; // 관리자가 얼린 때, 관리자가 물게 해 준 물고기
  const lent = {}; // 관리자가 빌려준 능력 → 언제까지
  const can = key => (admin && god[key]) || lent[key] > Date.now();
  // 움직임을 그리는 쪽에 넘길 능력
  const powers = () => (Object.keys(lent).some(k => lent[k] > Date.now()) ? { ...(admin ? god : mortal), fly: can('fly'), water: can('water'), ghost: can('ghost') } : admin ? god : null);
  const roomy = () => (admin && god.bag ? DATA.BAG_HUGE : undefined); // 살림망 칸 수. 보통은 정해진 만큼
  const mighty = () => admin && god.endless && god.fly && free;
  // 관리자 왕관은 서명된 것만. 사람 목록과 이름표에 붙는다
  const crowned = () => { const c = live('crown'); return c && c.on ? held.crown.from : ''; };
  const folk = () => { const id = crowned(); return room.list().map(p => (p.id === id ? { ...p, nick: '[관리자] ' + p.nick } : p)); };
  let boost = Boost.none(), boostLeft = 0, skySet = null, surprised = Boost.surprise(Date.now()).active;
  const live = act => Boost.current(held[act], Date.now());

  function refreshBoost() {
    const now = Date.now(), event = live('event'), gift = myLuck.until > now ? { luck: myLuck.luck, left: Math.ceil((myLuck.until - now) / 1000) } : null;
    const worn = DATA.charms.filter(c => charms[c.id] > now).map(c => Object.assign({ left: Math.ceil((charms[c.id] - now) / 1000) }, c.boost));
    const auto = Boost.surprise(now), on = [event, auto.active && auto, gift, ...worn].filter(b => b && (Boost.label(b) || b.fish || b.cm));
    boost = Boost.combine(...on);
    boostLeft = on.length ? Math.min(...on.map(b => b.left)) : 0;
    skySet = live('sky');
    if (auto.active && !surprised && mode === 'field' && !lesson) { UI.toast(`깜짝 이벤트! 5분 동안 ${Boost.label(auto)}`, 'gold'); Sound.play('horn'); }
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
      const what = Boost.words(live('event'));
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
  const panelOpen = () => !!Pages.tab();
  const frozen = () => frozenUntil > Date.now();
  const move = () => frozen() ? { fwd: 0, side: 0 } : (stick.fwd || stick.side ? stick : Controls.keys(keys));
  // 자동 화질: 처음 켤 때 컴퓨터의 빠르기를 재서 정하고 기억한다. 휴대폰은 늘 가벼운 것
  // cap: 렉 때문에 내린 뒤에는 그 위로 저절로 올리지 않는다
  let fit = 'high', cap = 2, roomier = false, eased = 1; // eased: 다음에 시작할 해상도
  const quality = () => params.get('quality') || (settings.quality === 'auto' ? (coarse ? 'low' : fit) : settings.quality);
  const points = () => { const wide = Math.min(window.devicePixelRatio || 1, 1.6); return Math.round(window.innerWidth * window.innerHeight * wide * wide); };
  const fitting = () => settings.quality === 'auto' && !coarse && !params.has('quality');
  function measure() {
    if (!fitting()) return;
    const kept = stored(FIT_SLOT, {});
    if (kept.cap >= 0) cap = kept.cap;
    if (!Pace.LADDER.includes(kept.q) || !(kept.s > 0) || !(Math.abs(Math.log(kept.p / points())) < .35) || !(Date.now() - kept.at < 12096e5)) return probe();
    fit = kept.q;
    eased = kept.s;
  }
  function probe() {
    const ms = Pace.probe(), q = Pace.LADDER[Math.min(cap, Pace.LADDER.indexOf(Pace.guess(ms, points())))];
    eased = Pace.start(ms, points(), q);
    refit(q);
  }
  function refit(q) {
    fit = q;
    storage.setItem(FIT_SLOT, JSON.stringify({ q, s: eased, cap, p: points(), at: Date.now() }));
  }
  // 한참 넉넉했으면 다시 재 보고 한 단계 올린다. 가림막 뒤에서 부른다
  function climb() {
    if (!roomier || !fitting()) return;
    roomier = false;
    const up = Pace.LADDER.indexOf(fit) + 1;
    if (up > cap || Pace.LADDER.indexOf(Pace.guess(Pace.probe(), points())) < up) return;
    eased = .85;
    refit(Pace.LADDER[up]);
    World.regrade(quality());
  }
  function sky() {
    const now = Date.now(), set = skySet, time = set && Boost.hourOf(set.time);
    return {
      hour: fixedHour !== null ? fixedHour : time || Env.hour(now),
      weather: fixedWeather || (set && set.weather !== 'auto' ? set.weather : Env.weather(now))
    };
  }
  // 강화까지 더한 지금 장비. 바뀔 때만 다시 계산한다
  let gear = Progress.gear(save), level = Progress.level(save.xp).level;
  const power = () => ({ free: !!admin && free, endless: !!admin && god.endless, room: roomy() || DATA.BAG_MAX });
  const ctx = () => {
    const s = sky(), there = Env.inSchool(swarm, World.target()) ? { bite: 1.6, luck: 1.35 } : null, out = deep() ? { big: 1.4, luck: 1.15 } : null;
    return { place: place.id, band: Env.band(s.hour), weather: s.weather, level, rod: lesson || can('tough') ? { ...gear.rod, tough: true } : gear.rod, reel: { ...gear.reel, speed: gear.reel.speed * gear.rod.haul }, bait: gear.bait,
      boost: Boost.combine(boost, gear.rod.boost, there, out, can('instant') && { bite: 100 }, admin && { coin: god.pay, xp: god.learn }), fate: admin ? { ...god, cm: god.cm || asked().cm } : asked().cm ? { cm: asked().cm } : null, lesson: !!lesson,
      want: lesson ? '붕어' : (admin && want) || asked().fish };
  };
  // 관리자가 나에게, 또는 이벤트로 모두에게 물게 한 물고기
  function asked() {
    if (given.until > Date.now()) return given;
    const e = live('event');
    return e ? { fish: e.fish && DATA.kindOf(e.fish) ? e.fish : '', cm: e.cm || 0 } : { fish: '', cm: 0 };
  }
  // 배를 타고 멀리 나간 물
  const deep = () => { const b = World.aboard(); return !!b && b.z < -15; };
  const vibrate = pattern => { if (control === 'touch' && navigator.vibrate) navigator.vibrate(pattern); };
  const keep = () => {
    gear = Progress.gear(save, !!admin);
    level = power().endless ? Infinity : Progress.level(save.xp).level;
    Save.write(storage, save);
    UI.wallet(save, power());
    point();
  };

  // 할 일 카드와 단추의 점. 점은 그 창을 한 번 열어 보면 값이 바뀔 때까지 꺼진다
  const looked = {};
  function point() {
    const now = Guide.dots(save, power().room), tab = Pages.tab();
    if (tab in now) looked[tab] = now[tab];
    UI.goal(lesson ? null : Guide.goal(save), save.quests);
    UI.dots(Object.fromEntries(Object.entries(now).map(([k, v]) => [k, !!v && v !== looked[k]])));
    for (const k of Object.keys(looked)) if (!now[k]) delete looked[k];
  }

  // ---- 온라인 ----
  function sendPose(force) {
    if (!link || mode !== 'field' || (admin && god.hidden)) return;
    const p = World.position(), now = Date.now(), bob = World.bobber();
    const state = { x: p.x, z: p.z, yaw: p.yaw, up: p.up, boat: p.boat, size: size(), level: level === Infinity ? -1 : Progress.level(save.xp).exact, look: Look.encode(save.style, save.use), hat: save.use.hat, float: save.use.float, bob };
    const sign = [p.x, p.z, p.yaw, p.up, p.boat === undefined ? 99 : p.boat, ...(bob || [])].map(v => v.toFixed(1)).join() + [state.level, state.look, state.float, state.size].join();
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

  // 다 찬 과제와 새 업적, 이룬 할 일을 챙겨 주고 알린다
  function settle() {
    const { quests, achievements } = Progress.settle(save), goals = Guide.settle(save);
    for (const q of quests) UI.toast(`과제 완료: ${Progress.questText(q)} +${won(q.reward)} 코인`, 'gold');
    for (const a of achievements) UI.toast(`업적: ${a.name} +${won(a.reward)} 코인`, 'gold');
    for (const g of goals) UI.toast(`할 일 완료: ${g.text} +${won(g.coin)} 코인`, 'gold');
    if (goals.length) Sound.play('level');
  }
  const won = n => n.toLocaleString('ko-KR');
  // 대회에는 그 어종이 실제로 자라는 크기까지만 친다. 관리자가 늘린 물고기가 상을 타지 않게
  const fair = (name, cm) => { const k = DATA.kindOf(name); return !!k && cm <= k.maxCm; };
  // 받침을 보고 토씨를 고른다. 한글로 안 끝나면 받침이 없는 것으로 본다
  const josa = (word, withEnd, noEnd) => { const c = String(word).charCodeAt(String(word).length - 1) - 0xAC00; return word + (c >= 0 && c < 11172 && c % 28 ? withEnd : noEnd); };

  function obey(c) {
    const p = room.list().find(x => x.id === c.to), name = c.to === myId ? nick : p ? p.nick : '누군가';
    if (c.act === 'notice') { UI.chat('', '공지: ' + c.text, 'note big'); UI.toast(c.text, 'gold'); Sound.play('notice'); }
    if (c.act === 'clear') { UI.clearChat(); UI.chat('', '관리자가 채팅을 지웠어'); }
    const minutes = Math.min(120, parseInt(c.text, 10) || 0);
    if (c.act === 'mute') { muted.set(c.to, Date.now() + (minutes || 10) * 60000); UI.chat('', `관리자가 ${name} 님의 말을 ${minutes || 10}분 막았어`); }
    if (c.act === 'unmute') { muted.delete(c.to); UI.chat('', `${name} 님이 다시 말할 수 있어`); }
    if (c.act === 'kick') {
      if (c.to === myId) {
        kickedUntil = Date.now() + (minutes || 5) * 60000;
        storage.setItem(KICK_SLOT, kickedUntil);
        leave();
        UI.toast(`관리자가 내보냈어. ${minutes || 5}분 뒤에 다시 들어올 수 있어`, 'bad');
      } else UI.chat('', `관리자가 ${name} 님을 내보냈어`);
    }
    if (c.act === 'gift') {
      if (!c.to || c.to === myId) take(c);
      if (c.to !== myId) UI.chat('', `관리자가 ${c.to ? name + ' 님에게' : '모두에게'} 선물을 보냈어`);
    }
    const said = Boost.parse(c.act, c.text), forMe = c.to === myId || (!c.to && c.from !== myId);
    if (c.act === 'voice') { Show.voice(c.text); UI.chat('', '관리자: ' + c.text, 'note big'); Sound.play('horn'); }
    if (c.act === 'show' && said && Boost.MONSTERS.includes(said.kind)) { if (mode === 'field') World.monster(said.kind); UI.toast({ kraken: '크라켄이 나타났다!', leviathan: '레비아탄이 지나간다!', whale: '고래다!', tornado: '회오리다!', ufo: '저게 뭐야?' }[said.kind], 'gold'); }
    else if (c.act === 'show' && said) { Show.play(said.kind); if (said.kind === 'quake') UI.toast('땅이 흔들린다!', 'gold'); Sound.play({ quake: 'surge', lightning: 'boom', meteor: 'shiny' }[said.kind] || 'level'); }
    if (c.act === 'freeze' && said && forMe) { frozenUntil = Date.now() + said.s * 1000; letGo(); UI.toast(`관리자가 ${said.s}초 동안 얼렸어`, 'bad'); }
    if (c.act === 'size' && said && forMe) { shrunk = { n: said.n, until: Date.now() + said.m * 60000 }; UI.toast(said.n > 1 ? '관리자가 거인으로 만들었어!' : said.n < 1 ? '관리자가 꼬마로 만들었어!' : '원래 크기로 돌아왔어', 'gold'); sendPose(true); }
    if (c.act === 'warp' && said && forMe && mode === 'field') warp(said);
    if (c.act === 'school' && said && mode === 'field') { lured = { place: place.id, x: said.x, z: said.z, until: Math.min(Date.now(), c.at) + said.m * 60000 }; UI.toast('관리자가 물고기 떼를 불렀어', 'gold'); }
    if (Boost.HELD.includes(c.act)) adopt(c);
    if (mode === 'field') sync();
  }

  async function warp({ x, z, place: id }) {
    if (id && id !== place.id) {
      if (!DATA.places.some(p => p.id === id)) return;
      await go(id, true);
      if (mode !== 'field' || place.id !== id) return; // 그 사이에 다른 데로 갔다
    }
    if (x !== undefined) World.stand(x, z);
    letGo();
    clearTimeout(cardTimer);
    Object.assign(fishing, Fishing.create());
    UI.toast('관리자가 불렀어!', 'gold');
    sendPose(true);
  }

  // 관리자가 바로 낚기: 진짜로 낚은 것과 똑같이 뽑고 똑같이 적는다. 남에게는 제일 좋은 하나만 알린다
  function bulk(n) {
    if (!admin) return;
    if (mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘');
    const c = ctx();
    let top = null, best1 = null, coins = 0, xp = 0;
    for (let i = 0; i < n; i++) {
      const fish = Fishing.pick(c, 1, true, Math.random), r = Progress.record(save, fish, { place: c.place, band: c.band, weather: c.weather, perfect: true, boost: c.boost, market, room: roomy() });
      coins += r.coins + (r.sold ? r.sold.coins : 0);
      xp += r.xp;
      if (!top || fish.rarity > top.rarity || (fish.rarity === top.rarity && fish.cm > top.cm)) { top = fish; best1 = r; }
    }
    keep();
    closePanel();
    World.caught(top);
    Sound.play('caught', top.rarity, top);
    clearTimeout(cardTimer);
    UI.card(top, { ...best1, xp }, true, n > 1 ? [`${n}마리 중 가장 좋은 것`, ...(coins ? [`살림망이 넘쳐서 판 값 +${won(coins)} 코인`] : [])] : []);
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

  // 상점에 있는 것을 전부 갖는다
  function ownAll() {
    for (const [kind, list] of Object.entries(DATA.SHOP)) for (const x of DATA[list]) if (!x.adminOnly && !save.own[kind].includes(x.id)) save.own[kind].push(x.id);
  }

  // 같은 선물을 다시 보내 두 번 받는 일이 없게 받은 표를 적어 둔다
  function take(c) {
    const gift = Boost.parse('gift', c.text), got = stored(GIFT_SLOT, {});
    if (!gift || got[c.sig]) return;
    const rodGift = gift.rod && DATA.rods.find(r => r.id === gift.rod && !r.adminOnly);
    const [kind, thing] = (gift.item || ':').split(':'), itemGift = gift.item && DATA.SHOP[kind] && DATA[DATA.SHOP[kind]].find(x => x.id === thing && !x.adminOnly), charmGift = gift.charm && DATA.charms.find(x => x.id === gift.charm), made = gift.make && Fishing.craft({ ...gift, name: gift.make }, Math.random);
    if ((gift.item && !itemGift) || (gift.charm && !charmGift) || (gift.make && !made) || (gift.rod && !rodGift) || (gift.fish && !Progress.kindOf(gift.fish))) return;
    for (const sig of Object.keys(got)) if (Date.now() - got[sig] > 15 * 60000) delete got[sig];
    got[c.sig] = Date.now();
    storage.setItem(GIFT_SLOT, JSON.stringify(got));
    let what = '';
    if (gift.coin) { save.coins = Num.plus(save.coins, gift.coin); what = `+${won(gift.coin)} 코인`; }
    if (gift.luck) { setLuck(gift.luck, gift.m); what = `${gift.m}분 동안 행운 ×${gift.luck}`; }
    if (gift.up) { save.xp = Progress.xpFor(Num.plus(Progress.level(save.xp).exact, gift.up)); what = `레벨 +${gift.up}`; }
    if (rodGift) { if (!save.own.rod.includes(rodGift.id)) save.own.rod.push(rodGift.id); save.use.rod = rodGift.id; what = rodGift.name; }
    if (itemGift) { if (!save.own[kind].includes(thing)) save.own[kind].push(thing); save.use[kind] = thing; what = itemGift.name; }
    if (charmGift) { charms[charmGift.id] = Math.max(charms[charmGift.id] || 0, Date.now() + gift.m * 60000); storage.setItem(CHARM_SLOT, JSON.stringify(charms)); refreshBoost(); what = `${gift.m}분 동안 ${charmGift.name}`; }
    if (made) { stow(made); what = `살림망에 ${DATA.title(made)} ${DATA.long(made.cm)}`; }
    if (gift.fish) { given = { fish: gift.fish, cm: gift.cm || 0, until: Date.now() + gift.m * 60000 }; what = `${gift.m}분 동안 ${gift.cm ? DATA.long(gift.cm) + '짜리 ' : ''}${gift.fish}만 물어`; }
    if (gift.level) { save.xp = Progress.xpFor(gift.level); what = `이제 레벨 ${won(gift.level)}`; }
    if (gift.money) { save.coins = gift.money; what = `코인이 ${won(gift.money)}`; }
    if (gift.all) { ownAll(); what = '상점 장비와 옷 전부'; }
    if (gift.power) { lent[gift.power] = Date.now() + gift.m * 60000; what = `${gift.m}분 동안 ${{ fly: '하늘 날기', water: '물 위 걷기', ghost: '벽 통과', tough: '줄 안 끊기기', instant: '던지면 바로 입질', yank: '채면 바로 끌어올리기' }[gift.power]}`; }
    keep();
    UI.toast('관리자 선물! ' + what, 'gold');
    Sound.play('coin');
  }

  // 낚지 않고 살림망에 바로 넣는다
  function stow(fish) {
    const s = sky();
    return Progress.record(save, fish, { place: fish.place || (place && place.id) || 'lake', band: Env.band(s.hour), weather: s.weather, perfect: false, boost: Boost.none(), market, room: roomy() });
  }

  // wide: 모든 낚시터에 가는 명령
  async function command(act, to = '', value = '', wide = false) {
    if (!admin) return;
    if (!wide && mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘');
    const c = { from: myId, act, to, text: Net.cleanText(value), at: Date.now() };
    c.sig = await admin.sign(c, wide ? everywhere : where());
    if (!link || !link.admin(nick, c, wide)) return UI.toast('채팅이 아직 연결 안 됐어');
    obey(c);
    if (Pages.tab() === 'admin') openPanel('admin');
  }

  function setAdmin(who) {
    admin = who;
    document.body.classList.toggle('admin', !!who);
    if (!who) { free = robot = robotHold = false; want = ''; storage.removeItem(FREE_SLOT); }
    if (!who) { Object.assign(god, mortal); storage.removeItem(GOD_SLOT); }
    keep();
    if (mode === 'menu') menu();
  }

  async function useCode(code) {
    UI.toast('확인 중');
    const got = await Admin.unlock(storage, code);
    if (!got) return UI.toast('틀린 코드야', 'bad');
    setAdmin(got);
    UI.toast('관리자 권한을 받았어', 'gold');
    Sound.play('level');
    if (Pages.tab() === 'settings') openPanel('admin');
  }

  const met = new Set(); // 들어왔다고 이미 알린 사람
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
      if (!met.has(m.id)) { met.add(m.id); UI.chat('', `${m.nick} 들어옴`); }
      World.setPeers(folk());
      sendPose(true); // 새로 온 사람이 나를 바로 보게
    }
    if (m.kind === 'bye') { met.delete(m.id); if (known) UI.chat('', `${known.nick} 나감`); }
    if (m.kind === 'chat') {
      UI.chat(m.nick, m.text);
      World.bubble(m.id, m.text);
      if (!lesson) Sound.play('chat');
    }
    if (m.kind === 'catch' && m.rarity > 0) {
      World.peerCatch(m.id, m);
      UI.chat('', `${m.nick}, ${DATA.title({ ...m, name: m.fish })} ${DATA.long(m.cm)} 잡음`, m.rarity >= 3 || m.shiny || m.mut ? 'note big' : 'note');
      record(best, m.id, m.nick, m.fish, m.cm);
      if (contest.active && fair(m.fish, m.cm)) record(board, m.id, m.nick, m.fish, m.cm);
      if (m.rarity === 6) { UI.toast(`${m.nick}, 신화 ${m.fish} 잡음!`, 'gold'); Sound.play('horn'); }
      else if (m.mut) UI.toast(`${m.nick}, ${DATA.title({ mut: m.mut, name: m.fish })} 낚음!`, 'gold');
      else if (m.rarity === 5) UI.toast(`${m.nick}, 전설 ${m.fish} 잡음!`, 'gold');
    }
    if (m.kind === 'emote') { World.emote(m.id, DATA.emotes[m.emote] || DATA.emotes[0]); Sound.play('emote'); }
  }

  function netLabel() {
    if (!link) return '채팅 연결 실패';
    if (!online) return '채팅 연결 중';
    return `접속 ${room.list().length + 1}명` + (roomName ? ` (방 ${roomName})` : '');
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
      if (mode === 'field' && !lesson) { UI.toast('대어 대회 시작! 3분 안에 제일 큰 고기', 'gold'); Sound.play('horn'); }
    }
  }

  function finishContest() {
    const top = ranked(board)[0];
    if (!top || mode !== 'field') return;
    if (!top.mine) return UI.toast(`대회 끝! 1등 ${top.nick}, ${top.fish} ${DATA.long(top.cm)}`);
    save.stats.wins++;
    Progress.earn(save, 300);
    settle();
    keep();
    UI.toast(`대회 1등! ${top.fish} ${DATA.long(top.cm)}, +300 코인`, 'gold');
    Sound.play('level');
  }

  let second = 0;
  function sync() {
    refreshBoost();
    tell();
    contestTick();
    refreshAdmin();
    market = Env.market(Date.now());
    // 남은 시간이 보이는 창은 1초에 한 번
    const now = Math.floor(Date.now() / 1000), tab = Pages.tab();
    if (now !== second && (tab === 'rank' || tab === 'map' || tab === 'bag')) openPanel(tab);
    second = now;
    if (mode !== 'field') return;
    sendPose(false);
    room.prune(Date.now());
    World.setPeers(folk());
    text('hudNet', netLabel());
    const s = sky(), h = Math.floor(s.hour), min = String(Math.floor((s.hour % 1) * 6) * 10).padStart(2, '0');
    text('hudTime', `${String(h).padStart(2, '0')}:${min} ${skyWord(s)}`);
    const sale = market.place === place.id;
    show('hudSale', sale);
    if (sale) text('hudSale', `오늘 고기 값 +${Math.round((market.rate - 1) * 100)}%`);
    const wish = live('event'), what = [Boost.label(boost), wish && Boost.words({ fish: wish.fish, cm: wish.cm })].filter(Boolean).join(', ');
    show('eventBar', !!what);
    if (what) text('eventBar', what + (boostLeft <= 7200 ? ` ${clock(boostLeft)}` : ''));
    const top = ranked(board)[0];
    show('banner', contest.active);
    if (contest.active) text('banner', `대어 대회 ${clock(contest.left)}` + (top ? `, 1등 ${top.nick} ${DATA.long(top.cm)}` : ''));
    const was = swarm;
    swarm = lesson ? null : gather();
    if (!swarm !== !was || (swarm && swarm.x !== was.x)) {
      World.school(swarm);
      if (swarm && was !== undefined) UI.chat('', '물고기 떼가 나타났어. 그 자리에 던지면 금방 물어');
    }
  }

  const skyWord = s => ({ clear: '맑음', cloudy: '흐림', rain: place.snow ? '눈' : '비', fog: '안개' }[s.weather] || '');
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const crowd = () => room.list().map(p => ({ id: p.id, nick: p.nick, level: p.level, muted: isMuted(p.id) }));

  // 관리자 창은 사람이 드나들거나 이벤트가 바뀔 때만, 글을 쓰는 중이 아닐 때 다시 그린다
  let adminSign = '';
  function refreshAdmin() {
    if (Pages.tab() !== 'admin' || document.activeElement.nodeName === 'SELECT') return;
    const sign = JSON.stringify([crowd().map(p => [p.id, p.nick, p.muted]), Boost.words(live('event') || {}), contest.active]);
    if (sign !== adminSign) { adminSign = sign; openPanel('admin'); }
  }

  function block(id, name) {
    const face = Net.faceOf(id);
    room.mute(id);
    blocked = [...blocked.filter(b => b.face !== face), { face, nick: name }];
    storage.setItem(BLOCK_SLOT, JSON.stringify(blocked));
    UI.toast(`${name} 님을 차단했어. 설정에서 다시 풀 수 있어`);
    sync();
    if (Pages.tab() === 'rank') openPanel('rank');
  }

  function unblock(face) {
    const who = blocked.find(b => b.face === face);
    if (!who) return;
    room.unmute(face);
    blocked = blocked.filter(b => b !== who);
    storage.setItem(BLOCK_SLOT, JSON.stringify(blocked));
    UI.toast(`${who.nick} 님 차단을 풀었어`, 'good');
    if (Pages.tab() === 'settings') openPanel('settings');
  }

  // 같은 곳으로 오는 주소. 휴대폰은 보내기 창을 띄우고, 컴퓨터는 복사해 준다
  async function invite() {
    const url = location.origin + location.pathname + (roomName ? '?room=' + roomName : '');
    try {
      if (control === 'touch' && navigator.share) return await navigator.share({ title: '온라인 낚시터', text: `${place.name}에서 같이 낚시하자`, url });
      await navigator.clipboard.writeText(url);
      UI.toast('주소를 복사했어. 친구한테 붙여 넣어 줘');
    } catch (e) { if (e.name !== 'AbortError') UI.toast(url); } // 복사가 막힌 브라우저에서는 주소를 보여 준다
  }

  const unphoto = () => document.body.classList.remove('photo'); // 풍경만 보기를 끝낸다

  // ---- 채팅 · 감정표현 ----
  function openChat() {
    if (lesson) return;
    unphoto();
    letGo();
    show('chatEntry', true);
    UI.wake();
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
    if (!sent) return UI.toast('채팅이 아직 연결 안 됐어');
    UI.chat(nick, sent, 'me');
    closeChat();
  }

  function emote(i) {
    if (mode !== 'field' || !DATA.emotes[i]) return;
    if (link && performance.now() - (emote.at || 0) > 600) { emote.at = performance.now(); link.emote(nick, i); }
    $('selfEmote').innerHTML = FishArt.emoteArt(DATA.emotes[i]);
    $('selfEmote').classList.remove('hidden');
    void $('selfEmote').offsetWidth;
    Sound.play('emote');
    clearTimeout(emote.timer);
    emote.timer = setTimeout(() => show('selfEmote', false), 1600);
    faces();
  }
  // 감정 단추는 마우스가 풀려 있을 때만. 잡혀 있을 때는 숫자 자판이 있다
  const faces = () => show('emotes', control === 'pc' && !document.pointerLockElement);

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
    control = Controls.resolve(settings.control, fingers);
    document.body.classList.toggle('touch', control === 'touch');
    letGo();
    if (control !== 'pc') freeMouse();
    faces();
  }
  // '자동' 이면 마지막에 쓴 것을 따른다. 손가락과 마우스가 다 되는 노트북에서도 헷갈리지 않게
  document.addEventListener('pointerdown', e => {
    const now = e.pointerType === 'touch';
    if (settings.control !== 'auto' || !(now || e.pointerType === 'mouse') || now === fingers) return; // 펜이나 종류를 모르는 입력으로는 안 바꾼다
    fingers = now;
    applyControl();
  }, true);

  function set(key, value, quiet) {
    const before = quality();
    settings[key] = value;
    if (key === 'control') { storage.setItem(CONTROL_SLOT, value); applyControl(); }
    else storage.setItem(SETTINGS_SLOT, JSON.stringify(settings));
    if (key === 'volume') Sound.setVolume(value);
    if (key === 'ambient') Sound.setAmbient(value);
    if (key === 'music') Sound.setMusic(value);
    if (key === 'scale') UI.setScale(value);
    if (key === 'shake') steady();
    if (key === 'theme') paintTheme(true);
    if (key === 'quality') { if (value === 'best') UI.toast('렉 걸리면 높음으로 바꿔'); if (value === 'auto') { storage.setItem(FIT_SLOT, '{}'); cap = 2; measure(); } if (quality() !== before) { World.fine = 1; World.setQuality(quality()); } }
    if (!quiet) openPanel('settings');
  }

  // ---- 계정 ----
  function logout() {
    keep();
    account.logout();
    if (link) link.close();
    location.reload(); // 다른 계정의 것이 하나도 안 섞이게 처음부터 다시 연다
  }

  let renaming = false;
  // 새 닉네임으로 바꾼다. 안 되면 까닭을 돌려준다
  async function rename(value) {
    if (renaming) return '확인 중이야';
    renaming = true;
    keep();
    const r = await account.rename(value).catch(() => ({ error: '오류가 났어. 다시 눌러 줘' }));
    renaming = false;
    if (r.error) return r.error;
    nick = account.me;
    $('nick').value = nick;
    keep();
    sendPose(true);
    UI.toast('닉네임을 바꿨어');
    return '';
  }
  // 첫 화면의 닉네임 칸
  function nickRow(editing, note = '') {
    $('nick').readOnly = guest || (!!account.me && !editing);
    $('nickRow').classList.toggle('editing', editing);
    show('nickEdit', !!account.me && !editing);
    show('nickSave', editing);
    show('nickCancel', editing);
    show('logout', !!account.me);
    text('nickNote', note);
    show('nickNote', !!note);
  }
  $('nickEdit').onclick = () => { nickRow(true); $('nick').focus(); $('nick').select(); };
  $('nickCancel').onclick = () => { $('nick').value = nick; nickRow(false); };
  $('nickRow').onsubmit = async e => {
    e.preventDefault();
    $('nick').blur();
    if (!$('nickRow').classList.contains('editing') || renaming) return;
    for (const id of ['nickSave', 'nickCancel']) $(id).disabled = true;
    $('nick').readOnly = true;
    text('nickSave', '확인 중');
    const error = await rename($('nick').value);
    for (const id of ['nickSave', 'nickCancel']) $(id).disabled = false;
    text('nickSave', '저장');
    nickRow(!!error, error);
  };

  // ---- 창 ----
  function openPanel(tab) {
    if (gated) return;
    unphoto();
    freeMouse();
    if (!panelOpen()) { letGo(); Sound.play('open'); }
    Progress.quests(save);
    const task = lesson ? null : Guide.goal(save);
    Pages.open(tab, {
      save, room: power().room, gear, level, settings, contest, board: ranked(board), best: ranked(best), market, onSet: set,
      goal: task, aim: lesson ? 'sell:all' : task ? task.at : '', lesson: !!lesson,
      touch: control === 'touch', canScale: !document.body.classList.contains('compact'), nick,
      inField: mode === 'field', place: mode === 'field' ? place.id : '', school: id => Env.school(Date.now(), id),
      onPlace: id => go(id), onResume: closePanel, onHome: toMenu, onBlock: block, blocked, onUnblock: unblock,
      onLesson() { closePanel(); if (mode === 'field') startLesson(); else { lessonNext = true; go('lake'); } },
      account: account.me, onLogout: logout,
      async onRename(value) { UI.toast('닉네임 확인 중'); const error = await rename(value); if (error) return UI.toast(error, 'bad'); nickRow(false); if (Pages.tab() === 'settings') openPanel('settings'); },
      admin, surprise: Boost.surprise(Date.now()), onCode: useCode, onAdmin: command, onOpen: openPanel,
      canShare: control === 'touch' && !!navigator.share, onInvite: invite,
      people: crowd(), event: live('event'), sky: skySet, myLuck: myLuck.until > Date.now() ? myLuck.luck : 1,
      onEvent: spec => command('event', '', JSON.stringify(spec || Object.assign(Boost.none(), { m: 1440 })), true),
      onSky: spec => command('sky', '', JSON.stringify(Object.assign({ m: 60 }, spec)), true),
      onContest: () => (contest.active ? UI.toast('이미 대회 중이야') : command('contest', '', '{"m":3}', true)),
      onNotice: (value, wide) => command('notice', '', value, wide),
      onGift: (to, gift, wide) => command('gift', to, JSON.stringify(gift), wide),
      god: { ...god, all: !!mighty() }, crown: !!crowned(),
      onGod(key, value) { setGod({ [key]: value }); openPanel(Pages.tab()); },
      onGodMode() {
        const on = !mighty();
        free = on;
        storage.setItem(FREE_SLOT, on ? '1' : '0');
        setGod({ endless: on, fly: on, water: on, ghost: on, tough: on, bag: on, speed: on ? 3 : 1 });
        setLuck(on ? 100 : 1, on ? 24 * 60 : 0);
        if (on) Progress.buy(save, 'rod', 'admin', { admin: true });
        keep();
        UI.toast(on ? '신 모드 켜짐' : '신 모드 꺼짐', 'gold');
        Sound.play('level');
        openPanel(Pages.tab());
      },
      onUnlock() {
        if (!admin) return;
        ownAll();
        keep();
        UI.toast('장비와 옷을 전부 열었어', 'gold');
        openPanel('admin');
      },
      onDex() {
        if (!admin) return;
        for (const k of Progress.all()) if (!save.dex[k.name]) save.dex[k.name] = { count: 1, maxCm: k.maxCm };
        settle();
        keep();
        UI.toast('도감을 전부 채웠어', 'gold');
        openPanel('admin');
      },
      onQuests() {
        if (!admin) return;
        for (const q of save.quests) q.have = q.need;
        settle();
        keep();
        openPanel('admin');
      },
      onCatch: bulk,
      onMake(like, n) {
        if (!admin) return;
        let last = null;
        for (let i = 0; i < n; i++) stow(last = Fishing.craft(like, Math.random));
        keep();
        Sound.play('caught', last.rarity, last);
        UI.toast(`살림망에 ${DATA.title(last)} ${n > 1 ? n + '마리' : DATA.long(last.cm)}`, 'gold');
        openPanel('admin');
      },
      onSchool() {
        if (!admin) return;
        if (mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘');
        const p = World.position(), at = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)) * 10) / 10;
        command('school', '', JSON.stringify({ x: at(p.x - Math.sin(p.yaw) * 9, -26, 26), z: at(p.z - Math.cos(p.yaw) * 9, -32, -8), m: 5 }));
        closePanel();
      },
      onCharms() {
        if (!admin) return;
        for (const c of DATA.charms) charms[c.id] = Date.now() + 60 * 60000;
        storage.setItem(CHARM_SLOT, JSON.stringify(charms));
        refreshBoost();
        keep();
        UI.toast('부적을 전부 1시간 켰어', 'gold');
        Sound.play('level');
        openPanel('admin');
      },
      onAwards() {
        if (!admin) return;
        save.ach = DATA.achievements.map(a => a.id);
        keep();
        UI.toast('업적을 전부 달성했어', 'gold');
        Sound.play('level');
        openPanel('admin');
      },
      onShow: kind => command('show', '', JSON.stringify({ kind }), true),
      onVoice: value => command('voice', '', value, true),
      onCrown: () => command('crown', '', JSON.stringify({ m: 1440, on: crowned() ? 0 : 1 }), true),
      onSummon(to, wide) { if (mode !== 'field') return UI.toast('낚시터에 들어가서 써 줘'); const p = World.position(); command('warp', to, JSON.stringify({ x: Math.round(p.x * 10) / 10, z: Math.round(Math.max(p.z, -3) * 10) / 10 + 1.5, ...(wide && { place: place.id }) }), wide); },
      onSize: (to, n, wide) => command('size', to, JSON.stringify({ n, m: 10 }), wide),
      onReset() { if (!admin) return; want = ''; setGod({ tier: 0, cm: 0, giant: false, shiny: false, mut: '', trait: '', many: 1 }); openPanel('admin'); },
      onSend: id => command('warp', '', JSON.stringify({ place: id }), true),
      onGo(id) { closePanel(); go(id, true); },
      onForge() {
        if (!admin) return;
        for (const kind of ['rod', 'reel']) for (const x of DATA[kind + 's']) if (x.forge && save.own[kind].includes(x.id)) save.plus[`${kind}:${x.id}`] = DATA.MAX_PLUS;
        settle();
        keep();
        UI.toast('가진 장비를 전부 +10 으로 만들었어', 'gold');
        Sound.play('upgrade');
        openPanel('admin');
      },
      onFreeze: (to, wide) => command('freeze', to, '{"s":10}', wide),
      onVisit(id) { const p = room.list().find(x => x.id === id); if (p && admin) { World.stand(p.x, p.z + 1.2); closePanel(); sendPose(true); } },
      onMyLuck(n) { if (admin) { setLuck(n, 24 * 60); openPanel('admin'); } },
      onLevel(value) {
        const n = Num.read(value);
        if (!admin) return;
        if (!n) return UI.toast(`1 이상의 숫자(${Num.DIGITS}자리까지)나 "무한"이라고 써 줘`, 'bad');
        if (n !== Infinity) save.xp = Progress.xpFor(n);
        setGod({ endless: n === Infinity });
        Sound.play('level');
        UI.toast(n === Infinity ? '무한 레벨 켜짐' : `레벨 ${won(n)}`, 'gold');
        openPanel('admin');
      },
      onCoins(value) {
        const n = Num.read(value);
        if (!admin) return;
        if (n === null) return UI.toast(`숫자(${Num.DIGITS}자리까지)나 "무한"이라고 써 줘`, 'bad');
        free = n === Infinity;
        storage.setItem(FREE_SLOT, free ? '1' : '0');
        if (!free) save.coins = n;
        keep();
        Sound.play('coin');
        UI.toast(free ? '무한 코인 켜짐' : `코인 ${won(n)}`, 'gold');
        openPanel('admin');
      },
      onDrop() { Admin.drop(storage); setAdmin(null); setLuck(1, 0); if (save.use.rod === 'admin') save.use.rod = 'bamboo'; keep(); UI.toast('관리자를 껐어'); openPanel('settings'); },
      // 몸·얼굴·머리와 옷 색. 옷마다 고른 색을 기억해 두었다가 다시 입으면 그 색으로 돌아온다
      onStyle(part) {
        if (part.g && part.g !== save.style.g && ['short1', 'ponytail'].includes(save.style.hair)) part.hair = part.g === 'f' ? 'ponytail' : 'short1';
        save.style = Look.tidy({ ...save.style, ...part });
        for (const kind of DATA.wear) save.hue[`${kind}:${save.use[kind]}`] = save.style.c[kind];
        Sound.play('click');
        keep();
        sendPose(true);
        openPanel('look');
      },
      onBuy(kind, id, color) {
        const result = Progress.buy(save, kind, id, { admin: !!admin, free: power().free });
        if (result === 'poor') { UI.toast('코인이 모자라', 'bad'); return false; }
        if (result === 'locked') { UI.toast('아직 레벨이 모자라', 'bad'); return false; }
        if (DATA.wear.includes(kind)) { if (color !== undefined) save.hue[`${kind}:${id}`] = color; save.style.c[kind] = save.hue[`${kind}:${id}`] || 0; }
        Sound.play(result === 'bought' ? 'buy' : 'click');
        settle();
        keep();
        sendPose(true);
        openPanel(Pages.tab());
        return true;
      },
      onUpgrade(kind, id) {
        const result = Progress.upgrade(save, kind, id, { free: power().free });
        if (result === 'poor') return UI.toast('코인이 모자라', 'bad');
        if (result !== 'done') return;
        Sound.play('upgrade');
        settle();
        keep();
        openPanel('gear');
      },
      onSell: sell,
      onLock(u) { Progress.lock(save, u); keep(); openPanel('bag'); },
      free: !!admin && free, robot, want, charms,
      onFree() { if (!admin) return; free = !free; storage.setItem(FREE_SLOT, free ? '1' : '0'); keep(); openPanel(Pages.tab()); },
      onRobot() { if (!admin) return; robot = !robot; robotHold = false; UI.toast(robot ? '자동 낚시 켜짐' : '자동 낚시 꺼짐'); openPanel('admin'); },
      onWant(name) { if (!admin) return; want = name; UI.toast(name ? `이제 ${name}만 물어` : '아무거나 물어'); openPanel('admin'); },
      onCharm(id) {
        const c = DATA.charms.find(x => x.id === id), pay = admin && free ? 0 : c.price;
        if (save.coins < pay) return UI.toast('코인이 모자라', 'bad');
        save.coins = Num.minus(save.coins, pay);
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

  // 창을 닫으면 바로 다시 낚시한다. 마우스도 스스로 잡는다
  function closePanel() {
    if (!panelOpen()) return;
    Pages.close();
    Sound.play('close');
    point();
    if (mode === 'menu') menu();
    catchMouse();
  }

  function sell(what) {
    const got = Progress.sell(save, what, market);
    if (!got.count) return UI.toast('팔 물고기가 없어');
    Sound.play('sell');
    if (!lesson) UI.toast(`${got.count}마리 팔아서 +${won(got.coins)} 코인`, 'gold');
    settle();
    keep();
    if (lesson) lesson.sold = true;
    if (Pages.tab() === 'bag') openPanel('bag');
  }

  // ---- 낚시터 옮기기 ----
  // force: 관리자 창에서 고르거나 관리자가 부르면 레벨이 모자라도 간다. 지도와 첫 화면에서는 관리자도 레벨을 본다
  function go(id, force) {
    if (gated) return;
    if (Date.now() < kickedUntil) return UI.toast('관리자가 내보냈어. 잠시 뒤에 다시 들어와', 'bad');
    const next = DATA.places.find(p => p.id === id);
    if (!force && level < next.lv) return UI.toast(`${josa(next.name, '은', '는')} Lv.${next.lv}부터 갈 수 있어`, 'bad');
    Sound.unlock();
    const mine = ++trip; // 가림막이 도는 사이에 또 누르면 마지막 것만
    return UI.fade(() => {
      climb();
      return World.ready(id).then(() => { if (mine !== trip) return null; enter(next); return World.settled(); });
    });
  }

  function enter(next) {
    const id = next.id;
    place = next;
    if (!account.me && !guest) {
      nick = Net.cleanNick($('nick').value || nick);
      $('nick').value = nick;
      storage.setItem(NICK_SLOT, nick);
    }
    storage.setItem(PLACE_SLOT, id);
    mode = 'field';
    unphoto();
    room.clear();
    met.clear();
    board = new Map();
    best = new Map();
    World.load(id);
    if (pace) pace.rest(performance.now(), 3500); // 막 열었을 때는 그림을 올리느라 잠깐 느리다
    clearTimeout(cardTimer);
    Object.assign(fishing, Fishing.create());
    UI.clearChat();
    UI.hideCard();
    Pages.close();
    closeChat();
    if (link) link.join(id);
    show('menu', false);
    show('hud', true);
    text('hudPlace', place.name);
    if (document.activeElement) document.activeElement.blur();
    Sound.play('place');
    swarm = undefined;
    note = fresh = null;
    freed = false;
    point();
    sync();
    sendPose(true);
    UI.arrive(place.name, [skyWord(sky()), market.place === id && `오늘 고기 값 +${Math.round((market.rate - 1) * 100)}%`].filter(Boolean).join(', '));
    if (lessonNext || (!save.guide.learned && !noLesson)) startLesson();
    lessonNext = false;
    greet();
    catchMouse();
  }
  // 안내가 끝난 다음에 말한다. 처음 온 사람에게 한꺼번에 쏟지 않게
  function greet() {
    if (!dailyBonus || lesson) return;
    UI.toast(`출석 보너스 +${dailyBonus} 코인`, 'gold');
    dailyBonus = 0;
  }

  // 처음 화면으로
  function toMenu() {
    const mine = ++trip;
    return UI.fade(() => { if (mine === trip) leave(); });
  }

  function leave() {
    trip++;
    mode = 'menu';
    lesson = null;
    UI.lesson(-1);
    World.beacon(null);
    World.school(swarm = null);
    letGo();
    clearTimeout(cardTimer);
    Object.assign(fishing, Fishing.create());
    closeChat();
    Pages.close();
    UI.hideCard();
    if (link) link.leave();
    room.clear();
    World.setPeers([]);
    freeMouse();
    show('hud', false);
    show('menu', true);
    menu();
  }
  const menu = () => UI.menu(save, go, { level, market, fresh: !save.guide.learned && !noLesson, last: storage.getItem(PLACE_SLOT) });

  // ---- 첫 낚시 안내 ----
  // 단계는 guide.js 가 정하고, 여기는 벌어진 일을 모아 넘긴다
  const FROM = { x: 2, z: 9 }, SPOT = { x: 0, z: .6 }; // 안내를 시작하는 자리, 노란 빛이 서는 물가
  let lessonNext = false;
  function startLesson() {
    clearTimeout(cardTimer);
    Object.assign(fishing, Fishing.create());
    UI.hideCard();
    lesson = { step: 'look', looked: 0, near: false, caught: 0, sold: false };
    World.stand(FROM.x, FROM.z);
    World.beacon(SPOT);
    World.school(swarm = null);
    UI.lesson(0, Guide.STEPS.length);
    $('hud').dataset.step = 'look';
    point();
    letGo();
  }
  function teach() {
    const p = World.position();
    if (Math.hypot(p.x - SPOT.x, p.z - SPOT.z) < 1.8 || p.z < SPOT.z + .4) lesson.near = true;
    const next = Guide.step(lesson.step, { looked: lesson.looked, near: lesson.near, phase: fishing.phase, caught: lesson.caught, sold: lesson.sold, tab: Pages.tab() });
    if (next === lesson.step) return;
    if (next === 'end') return endLesson(true);
    if (Guide.STEPS.indexOf(next) > Guide.STEPS.indexOf(lesson.step)) Sound.play('nibble');
    lesson.step = next;
    World.beacon(next === 'walk' ? SPOT : null);
    UI.lesson(Guide.STEPS.indexOf(next), Guide.STEPS.length);
    $('hud').dataset.step = next;
  }
  function endLesson(done) {
    const first = !save.guide.learned;
    lesson = null;
    UI.lesson(-1);
    World.beacon(null);
    if (first && done) Progress.earn(save, Guide.GIFT);
    if (first) Guide.begin(save);
    keep();
    if (!done) return greet();
    closePanel();
    Sound.play('levelup');
    setTimeout(greet, 3600);
    UI.hideCard();
    const next = `다음에 할 일은 ${control === 'touch' ? '위쪽' : '왼쪽 위'}에 나와`;
    UI.arrive(first ? '첫 낚시 성공!' : '안내는 여기까지야', first ? `선물 ${Guide.GIFT} 코인. ${next}` : next);
  }

  // ---- 낚시 ----
  const holding = () => mouseDown || fishHeld || !!keys.Space || robotHold;
  // 놓친 까닭을 한동안 보여 준다. 고치는 법은 처음이거나 잇달아 놓칠 때만
  function explain(kind, ms) {
    const [text, sub] = Guide.why(kind, fishing, control === 'touch');
    note = { text, sub: lesson || save.stats.total < 12 || slips > 1 ? sub : '', until: performance.now() + ms };
  }

  function press() {
    if (frozen()) return;
    if (mode !== 'field' || panelOpen()) return;
    if (['idle', 'caught', 'lost'].includes(fishing.phase)) {
      if (performance.now() < restUntil) return; // 감던 손가락이 카드를 바로 넘기지 않게
      if (lesson && (lesson.caught || (lesson.step === 'look' || lesson.step === 'walk'))) return;
      if (!World.nearWater()) return; // 화면이 이미 물가로 가라고 말하고 있다
      UI.hideCard();
      note = fresh = null;
    }
    const did = Fishing.press(fishing, ctx(), Math.random);
    if (did === 'charge') Sound.play('charge');
    if (did === 'tease' || did === 'spook') { World.event(did, fishing); Sound.play(did); }
    if (did === 'spook') explain('spook', 2200);
    if (did === 'early') { World.event('early', fishing); Sound.play('spook'); explain('early', 2600); }
    if (did === 'hook') {
      if (can('yank')) Object.assign(fishing, { dist: 0, stamina: 0, mood: 'tired' }); // 채면 바로 끌려온다
      World.event('hook', fishing);
      Sound.play(fishing.perfect ? 'hookPerfect' : 'hook');
      vibrate(60);
      note = null;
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
    const fish = fishing.fish, c = ctx(), perfect = fishing.perfect;
    // 놓치지 않고 이어 낚으면 한 마리마다 값이 5%씩, 50%까지 오른다
    if (!fish.junk) combo++;
    slips = 0;
    if (lesson) lesson.caught++;
    const extra = Math.min(50, Math.max(0, combo - 1) * 5);
    const r = Progress.record(save, fish, { place: c.place, band: c.band, weather: c.weather, perfect, market, boat: !!World.aboard(), room: roomy(), boost: Boost.combine(c.boost, fish.junk ? null : { coin: 1 + extra / 100 }) });
    // 한 번에 여러 마리: 똑같은 놈이 줄줄이 딸려 온다
    if (admin && !lesson && !fish.junk) for (let i = 1; i < god.many; i++) Progress.record(save, { ...fish }, { place: c.place, band: c.band, weather: c.weather, perfect, market, room: roomy(), boost: c.boost });
    const goals = Guide.settle(save), mine = fish.junk || lesson ? null : save.bag.find(b => b.u === save.lastU);
    keep();
    Sound.play('caught', fish.rarity, fish);
    vibrate(fish.rarity >= 4 || fish.shiny || fish.mut ? [80, 40, 80, 40, 260] : [80, 40, 120]);
    // 물고기가 솟구치는 것을 먼저 보고, 그다음에 카드
    const showAt = World.caught(fish) * 1000;
    restUntil = performance.now() + showAt + 250;
    cardTimer = setTimeout(() => {
      const free = UI.card(fish, r, perfect, [
        ...(r.fresh ? [`돌연변이 도감에 ${DATA.mutOf(r.mut).name} 추가 (${Progress.mutsSeen(save).size}/${DATA.muts.length})`] : []),
        ...(r.trait ? [`${DATA.traitOf(r.trait).name} 녀석: ${DATA.traitOf(r.trait).tip}`] : []),
        ...(extra && !fish.junk ? [`연속 ${combo}마리, 값 +${extra}%`] : []),
        ...goals.map(g => `할 일 완료: ${g.text} +${won(g.coin)} 코인`),
        ...r.quests.map(q => `과제 완료: ${Progress.questText(q)} +${won(q.reward)} 코인`),
        ...r.achievements.map(a => `업적: ${a.name} +${won(a.reward)} 코인`)
      ], mine && { price: Progress.price(mine, market), run: sellFresh });
      fresh = mine && mine.u;
      if (free) World.catchSpot(free.x, free.y);
      if (r.sold) UI.toast(`살림망이 꽉 차서 ${josa(r.sold.name, '을', '를')} 팔았어 +${r.sold.coins} 코인`);
      if (r.levelUp && level !== Infinity) cardTimer = setTimeout(() => { UI.levelUp(r.levelUp, r.unlocks); Sound.play('levelup'); }, 900);
      else if (r.quests.length || goals.length) Sound.play('level');
    }, showAt);
    if (fish.junk) return;
    if (link) link.catch(nick, fish);
    record(best, myId, nick, fish.name, fish.cm, true);
    if (contest.active && fair(fish.name, fish.cm)) record(board, myId, nick, fish.name, fish.cm, true);
  }

  // 방금 잡은 것을 카드에서 바로 판다 (F)
  function sellFresh() {
    if (!fresh || $('catch').classList.contains('hidden')) return; // 카드가 떠 있을 때만
    const got = Progress.sell(save, fresh, market);
    fresh = null;
    if (!got.count) return;
    Sound.play('sell');
    UI.cardSold(got.coins);
    settle();
    keep();
  }

  // ---- 배 ----
  const CALM = ['idle', 'caught', 'lost'];
  const canBoard = () => mode === 'field' && !lesson && !panelOpen() && !frozen() && CALM.includes(fishing.phase) ? World.boatNear() : '';
  function stepAboard() {
    if (!canBoard()) return;
    const did = World.board();
    if (did === 'far') return UI.toast('물가에 가까이 대면 내릴 수 있어');
    if (!did) return;
    Sound.play('land');
    UI.hideCard();
    note = fresh = null;
    if (did === 'in' && !save.stats.boat) UI.toast(control === 'touch' ? '조이스틱으로 몰면 돼. 멀리 나가면 큰 놈이 잘 물어' : 'W A S D 로 몰면 돼. 멀리 나가면 큰 놈이 잘 물어');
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
    else if (p === 'reeling') robotHold = fishing.mood === 'tired' || (fishing.mood !== 'jump' && fishing.tension < .7);
  }

  const VIBES = { nibble: 25, bite: [120, 60, 120], run: 40, jump: [30, 30, 60], dodge: 30, surge: [60, 40, 60], snap: 200 };

  function stepFishing(dt) {
    const phase = fishing.phase;
    if (['idle', 'caught', 'lost'].includes(phase)) return;
    const m = move();
    if ((phase === 'waiting' || phase === 'bite') && (m.fwd || m.side)) { // 걸으면 걷는다
      fishing.phase = 'idle';
      World.event('pickup', fishing);
      Sound.play('pickup');
      return;
    }
    const happened = Fishing.step(fishing, dt, { holding: holding(), side: robot && !m.side ? -fishing.dir : m.side > .3 ? 1 : m.side < -.3 ? -1 : 0 }, ctx(), Math.random);
    if (fishing.phase === 'reeling' && fishing.strain > 0 && (buzzTick -= dt) <= 0) { buzzTick = .12; vibrate(30); }
    if (!happened) return;
    World.event(happened, fishing);
    if (VIBES[happened]) vibrate(VIBES[happened]);
    if (happened === 'missed' || happened === 'snap' || happened === 'slip') {
      combo = 0;
      slips++;
      Sound.play(happened === 'snap' ? 'snap' : 'lost');
      explain(happened, 5200);
      restUntil = performance.now() + 450;
    } else if (happened === 'caught') onCaught();
    else if (happened === 'land') Sound.play('splash', .35);
    else Sound.play(happened);
  }

  // 줄 감는 소리·풀리는 소리·줄 우는 소리는 상태를 따라 이어진다
  function hum(playing) {
    const fight = playing && !panelOpen() && fishing.phase === 'reeling', on = fight && holding(), run = fight && fishing.mood === 'run';
    Sound.loop('reel', on ? Math.min(1.4, gear.reel.speed * gear.rod.haul) * (run ? .45 : 1 + fishing.flow * .3) : 0);
    Sound.loop('drag', run && !on ? .5 + fishing.tension * .5 : 0);
    const ship = playing && !panelOpen() && World.aboard();
    Sound.loop('motor', ship ? Math.min(1.5, ship.pace / 5 * .7 + ship.push * .45) : 0);
    Sound.loop('strain', fight ? Math.max(0, (fishing.tension - .78) / .22) : 0);
  }

  // ---- 지금 누를 것 ----
  // 화면 가운데 아래 한 곳에서만 말한다. 물고기를 여럿 잡아 본 사람에게는 줄인다
  function ask(tell) {
    const touch = control === 'touch', { phase } = fishing, total = save.stats.total, at = performance.now();
    const HOLD = touch ? 'pad:던지기' : 'mouse:hold', TAP = touch ? 'pad:챔질' : 'mouse';
    if (panelOpen() || typing()) return null;
    if (!touch && !noLock && !document.pointerLockElement) {
      return freed ? { keys: ['Q'], text: '다시 둘러보기', sub: '화면을 클릭해도 돼', tone: 'dim' } : { keys: ['mouse'], text: lesson && lesson.step === 'look' ? '화면을 클릭하면 시작해' : '화면을 클릭하면 이어서 해' };
    }
    if (phase === 'bite') return { keys: [TAP], text: '지금 눌러!', tone: 'now' };
    if (note && at < note.until && phase !== 'charge' && phase !== 'reeling') return { text: note.text, sub: note.sub, tone: 'bad' };
    if (lesson) return coach(tell, touch, HOLD);
    if (phase === 'charge') return World.aimed() && Env.inSchool(swarm, World.aimed()) ? { text: '노란 칸에서 놔', sub: '물고기 떼에 닿아!', tone: 'now' } : { text: '노란 칸에서 놔' };
    if (phase === 'waiting') {
      if (Env.inSchool(swarm, World.target())) return { text: '물고기 떼 한가운데야', sub: '금방 물 거야', tone: 'dim' };
      if (total < 3) return { text: '기다려', sub: '찌가 쑥 들어가면 눌러' };
      return total < 9 ? { keys: [touch ? 'pad:유혹' : 'mouse'], text: '가볍게 누르면 더 빨리 물어', sub: '자주 누르면 놀라서 달아나', tone: 'dim' } : null;
    }
    if (phase === 'reeling') return total < 4 ? { text: '찌를 초록 칸에 두면 빨리 지쳐', tone: 'dim' } : null;
    if (phase === 'flying') return null;
    if (!World.nearWater()) return { keys: touch ? ['stick'] : ['W', 'A', 'S', 'D'], text: '물가로 가', tone: total < 6 ? '' : 'dim' };
    if (deep()) return { keys: [HOLD], text: '꾹 눌러서 던지기', sub: '깊은 물이라 큰 놈이 잘 물어', tone: 'dim' };
    return { keys: [HOLD], text: '꾹 눌러서 던지기', sub: total < 3 ? '힘이 노란 칸에 왔을 때 놓으면 멀리 가' : '', tone: total < 6 ? '' : 'dim' };
  }

  // 노란 빛이 나한테서 앞으로, 오른쪽으로 얼마나 떨어져 있는지
  function toSpot() {
    const p = World.position(), dx = SPOT.x - p.x, dz = SPOT.z - p.z, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    return { far: Math.hypot(dx, dz), ahead: -dx * sin - dz * cos, side: dx * cos - dz * sin };
  }

  // 안내 중에는 단계마다 무엇을, 왜 하는지까지 말한다
  function coach(tell, touch, HOLD) {
    const { phase } = fishing;
    switch (lesson.step) {
      case 'look':
        if (!touch && noLock) return { keys: ['←', '→'], text: '주위를 둘러봐', sub: '방향키를 누르거나 오른쪽 버튼을 끌면 고개가 돌아가' };
        return { keys: [touch ? 'drag' : 'mouse:move'], text: '주위를 둘러봐', sub: touch ? '화면을 끌면 고개가 돌아가' : '마우스를 움직이면 고개가 돌아가' };
      case 'walk': {
        const { ahead, side } = toSpot(), lost = ahead < Math.abs(side) * .9; // 노란 빛이 화면 밖에 있다
        return { keys: [touch ? 'stick' : 'W', ...(touch ? [] : ['A', 'S', 'D'])], text: '노란 빛까지 걸어가', sub: lost ? `빛은 ${side < 0 ? '왼쪽' : '오른쪽'}에 있어. 고개를 돌려 봐` : touch ? '왼쪽 조이스틱을 위로 밀어' : 'W 를 누르고 있으면 앞으로 가' };
      }
      case 'cast':
        if (phase === 'charge') return { keys: [touch ? HOLD : 'mouse:let'], text: '노란 칸에서 놔!', sub: '지나가도 괜찮아. 다시 차올라' };
        if (phase === 'flying') return { text: '좋아, 날아간다' };
        return World.nearWater() ? { keys: [HOLD], text: '꾹 누르고 있어', sub: '힘이 차오르면 낚싯줄을 던질 수 있어' } : { keys: touch ? ['stick'] : ['W', 'A', 'S', 'D'], text: '물가로 더 가' };
      case 'wait': return { text: '아직 누르지 마', sub: '톡톡 건드리는 건 맛만 보는 거야. 찌가 쑥 들어가면 눌러' };
      case 'hook': return { keys: [touch ? 'pad:챔질' : 'mouse'], text: '지금 눌러!', tone: 'now' };
      case 'reel': {
        const left = tell.side === 'left';
        if (tell.side) return { keys: [touch ? `stick:${tell.side}` : left ? 'A' : 'D'], text: touch ? `조이스틱을 ${left ? '왼쪽' : '오른쪽'}으로` : `${left ? 'A' : 'D'} 를 꾹 눌러서 버텨`, sub: '물고기가 달아나는 반대쪽이야', tone: 'now' };
        if (tell.tone === 'good') return { keys: [touch ? 'pad:감기' : 'mouse:hold'], text: '지쳤어! 쭉 감아', sub: '이제 끌려 나와' };
        return tell.act === 'hold' ? { keys: [touch ? 'pad:감기' : 'mouse:hold'], text: '꾹 눌러서 감아', sub: '찌를 초록 칸에 두면 물고기가 빨리 지쳐' } : { keys: [touch ? 'pad:놓기' : 'mouse:let'], text: '잠깐 놔', sub: '빨간 칸에 오래 있으면 줄이 끊어져' };
      }
      case 'bag': return { keys: [touch ? 'pad:살림망' : 'V'], text: '살림망을 열어 봐', sub: '잡은 물고기는 살림망에 모여' };
      default: return null;
    }
  }

  // ---- 키보드 ----
  const PANEL_KEYS = { KeyM: 'map', KeyB: 'dex', KeyV: 'bag', KeyG: 'gear', KeyC: 'look', KeyN: 'shop', KeyJ: 'quests', KeyL: 'rank', KeyK: 'admin' };
  let paused = 0; // Esc 로 마우스가 풀려 설정이 열린 때
  document.addEventListener('keydown', e => {
    if (gated) return;
    const field = mode === 'field', on = document.activeElement;
    if (e.code === 'Escape') {
      if (e.repeat || performance.now() - paused < 300) return; // 방금 그 Esc 로 열린 설정을 도로 닫지 않게
      if (panelOpen()) return closePanel();
      if (field && !typing()) openPanel('settings');
      return;
    }
    if (typing() || (e.target && (e.target.tagName === 'SELECT' || (e.target.tagName === 'INPUT' && e.target.type !== 'range')))) return;
    // 한글 입력 상태에서도 되도록 code 로 본다
    if (PANEL_KEYS[e.code]) {
      if (e.code === 'KeyK' && !admin) return;
      if (e.repeat || (lesson && !(e.code === 'KeyV' && lesson.caught))) return; // 안내 중에는 살림망만
      return Pages.tab() === PANEL_KEYS[e.code] ? closePanel() : openPanel(PANEL_KEYS[e.code]);
    }
    if (panelOpen()) {
      if (e.repeat) return;
      if (e.code === 'KeyQ' || e.code === 'KeyE') openPanel(Pages.beside(e.code === 'KeyE' ? 1 : -1));
      if (e.code === 'KeyF' && Pages.tab() === 'bag') sell('all');
      return;
    }
    if (!field) {
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && !(on && on !== document.body && on.closest('button, input'))) $('start').click();
      return;
    }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); return openChat(); }
    if (e.code === 'KeyQ') return e.repeat ? undefined : document.pointerLockElement ? freeMouse(true) : catchMouse();
    if (e.code === 'KeyE') return e.repeat ? undefined : stepAboard();
    if (e.code === 'KeyF') return sellFresh();
    if (e.code === 'KeyT' && lesson) return endLesson(false);
    if (e.code === 'KeyH' && !e.repeat && !lesson) {
      if (document.body.classList.toggle('photo')) UI.toast('H 를 다시 누르면 돌아와');
      return;
    }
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
  // 낚시터에서는 늘 잡혀 있다. 창을 열면 풀리고 닫으면 스스로 다시 잡힌다. Q 로 풀었다 잡았다 한다
  let letting = false, locked = false, clicked = false, tries = 0;
  function freeMouse(byHand) {
    if (!document.pointerLockElement) return;
    freed = !!byHand;
    letting = true;
    letGo();
    document.exitPointerLock();
  }
  function catchMouse() {
    if (control !== 'pc' || mode !== 'field' || panelOpen() || noLock || document.pointerLockElement) return;
    freed = false;
    lockMouse();
  }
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
      clicked = true;
      freed = false;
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
    if (mode === 'field' && !panelOpen() && (document.pointerLockElement || dragging)) turn(e.movementX * settings.sens, e.movementY * settings.sens);
  });
  function turn(dx, dy) {
    World.look(dx, dy);
    if (lesson) lesson.looked = Math.min(1, lesson.looked + Math.hypot(dx, dy) / 600);
  }
  // 한 번도 안 잡히면 마우스를 못 잡는 환경이다: 클릭으로 바로 낚시하고 오른쪽 끌기·방향키로 둘러본다.
  // 전에 잡혔는데 안 되는 것은 방금 Esc 로 풀어서 잠깐 막힌 것이라 조금 뒤에 다시 해 본다
  document.addEventListener('pointerlockerror', () => {
    if (tamed) { if (tries++ < 3) setTimeout(catchMouse, 600); return; }
    if (!clicked) return;
    if (!noLock) UI.toast('오른쪽 버튼을 끌거나 방향키로 둘러봐');
    noLock = true;
    faces();
  });
  document.addEventListener('pointerlockchange', () => {
    // 잡히자마자 Q 를 누르면 '잡혔다' 는 알림이 풀린 뒤에 온다. 잡힌 걸 본 적이 없으면 Esc 로 풀린 게 아니다
    const on = !!document.pointerLockElement, ours = letting || !locked;
    if (!on) letting = false;
    locked = on;
    tries = 0;
    faces();
    if (on) {
      noLock = false;
      tamed = true;
      if (panelOpen() || mode !== 'field' || control !== 'pc') freeMouse(); // 잡히는 사이에 창이 열렸다
      return;
    }
    if (ours) return;
    letGo();
    // Esc 는 브라우저가 먼저 가져가서 마우스만 풀린다. 다른 게임처럼 그때 설정을 연다
    if (mode === 'field' && !panelOpen() && !typing() && document.hasFocus()) { paused = performance.now(); openPanel('settings'); }
  });
  // 글자 칸은 길게 눌러 붙여넣을 수 있어야 한다
  window.addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT' && (mode === 'field' || control === 'touch')) e.preventDefault(); });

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
    turn((e.clientX - lookX) * 1.8 * settings.sens, (e.clientY - lookY) * 1.8 * settings.sens);
    lookX = e.clientX;
    lookY = e.clientY;
  }, e => { if (e.pointerId === lookId) lookId = null; });

  // ---- 버튼 ----
  $('btnBoat').onclick = e => { e.currentTarget.blur(); stepAboard(); };
  $('btnHome').onclick = toMenu;
  $('btnMouse').onclick = catchMouse;
  $('btnChat').onclick = openChat; // 휴대폰 키보드는 누른 그 순간에 focus 해야 뜬다
  $('btnSend').addEventListener('pointerdown', e => e.preventDefault()); // 입력칸 focus 유지
  $('btnSend').onclick = sendChat;
  $('btnEmote').onclick = () => $('emotes').classList.toggle('hidden');
  $('lessonSkip').onclick = () => { $('lessonSkip').blur(); if (lesson) endLesson(false); };
  $('goal').onclick = () => { $('goal').blur(); if ($('goal').dataset.go) openPanel($('goal').dataset.go); };
  $('emotes').replaceChildren(...DATA.emotes.map((face, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = FishArt.emoteArt(face);
    b.setAttribute('aria-label', DATA.emoteNames[i]);
    b.title = DATA.emoteNames[i];
    const key = document.createElement('small');
    key.textContent = i + 1;
    b.append(key);
    b.onclick = () => { b.blur(); emote(i); };
    return b;
  }));
  for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { b.blur(); openPanel(b.dataset.open); };
  for (const b of $('tabs').querySelectorAll('button')) b.onclick = () => { b.blur(); openPanel(b.dataset.tab); };
  $('panelClose').onclick = closePanel;
  $('panel').addEventListener('click', e => { if (e.target === $('panel')) closePanel(); });
  window.addEventListener('pagehide', () => { if (link) link.leave(); });
  window.addEventListener('pageshow', e => { if (e.persisted && link && mode === 'field') link.join(place.id); });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
  document.addEventListener('keydown', () => Sound.unlock(), { once: true });
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#menu button, #tabs button, #hudButtons button, .seg button, .chips button, .wear')) Sound.play('click'); });

  // ---- 루프 ----
  // 버벅이면 먼저 해상도를 낮추고, 여유가 생기면 도로 올린다. 다 낮춰도 버벅이면 화질을 한 단계 내린다
  let smooth = 16.7, pace = null;
  function watch(raw, now) {
    if (raw < 400) smooth += (raw - smooth) * .05; // 장소를 불러올 때의 긴 멈춤은 뺀다
    const q = quality(), spent = World.spent();
    if (params.has('quality') || document.hidden) return;
    if (!pace || pace.of !== q) { pace = Object.assign(Pace.create(q, eased), { of: q }); pace.rest(now, 3000); World.fine = pace.scale; eased = 1; }
    const tell = pace.step(raw, spent, now);
    if (!tell) return;
    if (tell.scale) { World.fine = tell.scale; if (fitting()) { eased = tell.scale; refit(q); eased = 1; } }
    else if (!fitting()) return;
    else if (tell.better) roomier = true; // 다음 장소를 열 때 올린다
    else if (mode === 'field' && ['charge', 'flying', 'bite', 'reeling'].includes(fishing.phase)) return; // 싸우는 중에는 미룬다. 조금 뒤에 또 물어본다
    else {
      eased = Math.min(1, pace.scale * 1.2);
      cap = Pace.LADDER.indexOf(q) - 1;
      refit(Pace.LADDER[cap]);
      World.setQuality(quality());
      UI.toast('렉이 있어서 그래픽을 낮췄어');
    }
  }

  function frame(now) {
    const raw = now - last, dt = Math.min(.1, raw / 1000);
    last = now;
    watch(raw, now);
    const playing = mode === 'field';
    const paused = panelOpen(); // 창을 보는 동안에는 물고기도 기다려 준다
    if (playing) { autoFish(now); if (!paused) stepFishing(dt); if (lesson) teach(); }
    hum(playing);
    const busy = ['charge', 'flying', 'reeling'].includes(fishing.phase);
    if (playing) {
      const dx = (keys.ArrowRight ? 700 : 0) - (keys.ArrowLeft ? 700 : 0), dy = (keys.ArrowDown ? 450 : 0) - (keys.ArrowUp ? 450 : 0);
      if (dx || dy) turn(dx * dt, dy * dt);
    }
    const s = sky();
    World.update(dt, {
      move: playing && !busy && !paused ? move() : { fwd: 0, side: 0 },
      hour: s.hour, weather: s.weather, fishing: playing ? fishing : null, holding: playing && holding(),
      rod: gear.rod, reel: gear.reel, god: powers(), size: size(), floatColor: gear.float.color, showcase: !playing
    });
    // 창이 덮고 있을 때는 뒤 풍경을 한 번 걸러 그린다
    if (!paused || World.stale || (skipped = !skipped)) World.render();
    if (playing) {
      const touch = control === 'touch', tell = fishing.phase === 'reeling' ? Guide.tell(fishing, !!lesson || save.stats.total < 5) : null, spec = ask(tell);
      UI.meters(fishing, tell, touch);
      UI.prompt(spec);
      const dock = paused || typing() ? '' : canBoard();
      show('btnBoat', dock === 'in' || dock === 'out');
      text('boatWord', dock === 'out' ? '배에서 내리기' : '배 타기');
      $('hud').classList.toggle('busy', ['charge', 'reeling'].includes(fishing.phase) && !typing());
      if (touch) {
        text('btnFish', { charge: '놓기', flying: '…', waiting: lesson ? '기다려' : '유혹', bite: '챔질!', reeling: tell && tell.act === 'let' ? '놓기' : '감기' }[fishing.phase] || '던지기');
        $('btnFish').classList.toggle('hot', fishing.phase === 'bite');
        $('btnFish').classList.toggle('rest', !!tell && tell.act === 'let');
        // 안내가 말하는 단추를 화면에서도 짚어 준다
        const key = lesson && spec && spec.keys ? spec.keys[0] : '';
        $('hud').dataset.point = key.startsWith('stick') ? 'stick' : key === 'pad:살림망' ? 'bag' : key.startsWith('pad') ? 'fish' : '';
      }
      const swim = swarm && !paused && !lesson && World.screen(swarm.x, .5, swarm.z);
      UI.way(lesson && lesson.step === 'walk' && !paused ? World.screen(SPOT.x, 1.9, SPOT.z) : null, toSpot());
      UI.school(swim && swim.ahead && swim.y > 40 && !['charge', 'reeling'].includes(fishing.phase) ? swim : null, swarm ? swarm.left : 0);
    }
    requestAnimationFrame(frame);
  }

  // 자동 점검용
  window.__game = {
    go,
    state: () => ({
      mode, place: place && place.id, admin: !!admin, save, gear, level, boost, sky: sky(), fishing, online, nick, control, quality: quality(), width: $('view').width, contest,
      peers: room.list(), shown: World.peerCount(), pos: place && World.position(), lesson: lesson && lesson.step, locked: !!document.pointerLockElement
    })
  };

  async function boot() {
    Sound.setVolume(settings.volume);
    Sound.setAmbient(settings.ambient);
    Sound.setMusic(settings.music);
    UI.setScale(settings.scale);
    measure();
    World.init($('view'), quality());
    const first = DATA.places.some(p => p.id === storage.getItem(PLACE_SLOT) && p.lv <= level) ? storage.getItem(PLACE_SLOT) : 'lake';
    await World.ready(first, k => $('boot').style.setProperty('--load', .6 + k * .4));
    World.load(first);
    applyControl();
    // 전부터 하던 사람과 점검용 방은 안내 없이 할 일부터
    if ((save.guide.learned && !Guide.GOALS.some(g => g.id === save.guide.goal)) || (!save.guide.learned && noLesson)) Guide.begin(save);
    Progress.quests(save);
    const today = new Date();
    if (!gated) dailyBonus = Progress.daily(save, `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`);
    keep();
    menu();
    $('nick').value = nick;
    nickRow(false);
    $('logout').onclick = logout;
    if (gated) Gate.open(account, {
      onDone() { try { sessionStorage.setItem(FRESH_SLOT, '1'); } catch (e) { /* 저장이 막힌 브라우저 */ } location.reload(); },
      onGuest() {
        gated = false;
        guest = true;
        nick = '손님' + Math.floor(1000 + Math.random() * 9000);
        $('nick').value = nick;
        nickRow(false);
        menu();
        if (!save.guide.learned) go('lake');
      }
    });
    else setTimeout(() => account.renew().catch(() => {}), 8000);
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
      Sound.ambience({ place: place ? place.id : 'lake', hour: s.hour, night: Env.band(s.hour) === 'night', rain: s.weather === 'rain', quiet: document.hidden });
    }, 1000);
    last = performance.now();
    requestAnimationFrame(now => { frame(now); UI.ready(); });
    // 방금 가입한 사람은 고를 것 없이 바로 첫 낚시로
    let joined = false;
    try { joined = !!sessionStorage.getItem(FRESH_SLOT); sessionStorage.removeItem(FRESH_SLOT); } catch (e) { /* 저장이 막힌 브라우저 */ }
    if (joined && !gated && !save.guide.learned) go('lake');
  }

  if (!window.THREE) {
    document.body.textContent = '게임을 못 불러왔어. 인터넷 확인하고 새로고침해 줘.';
    return;
  }
  // 무거운 준비를 시작하기 전에 불러오는 화면부터 한 번 그리게 한다
  if (document.hidden) boot();
  else requestAnimationFrame(() => setTimeout(boot, 0));
})();
