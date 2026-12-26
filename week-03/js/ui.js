// 화면 그리기. 게임 상태는 main.js 가 갖고, 여기는 받은 값을 보여 주기만 한다.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  const CHAT_KEEP = 100;

  // 남이 보낸 글은 항상 textContent 로만 넣는다
  function el(tag, cls, value) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value !== undefined) e.textContent = value;
    return e;
  }
  const with_ = (e, ...kids) => { e.append(...kids); return e; };
  const button = (label, onclick, cls) => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.onclick = () => { b.blur(); onclick(); };
    return b;
  };
  const won = n => n.toLocaleString('ko-KR');

  function menu(save, onPick) {
    $('places').replaceChildren(...DATA.places.map(p => {
      const got = DATA.fish[p.id].filter(f => save.dex[f.name]).length;
      const b = button('', () => onPick(p.id), 'place');
      b.dataset.place = p.id;
      b.append(with_(el('span', 'place-text'), el('strong', '', p.name), el('small', '', p.desc)), el('em', '', `${got}/${DATA.fish[p.id].length}`));
      return b;
    }));
    wallet(save);
  }

  // 1억이 넘으면 자리를 넘치지 않게 줄여 쓴다 (예: 12.3억)
  const short = n => (n < 1e8 ? won(n) : new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 }).format(n));
  let power = { free: false, endless: false }; // 무한 코인, 무한 레벨
  function wallet(save, now = power) {
    power = now;
    const { free, endless } = now;
    const l = Progress.level(save.xp);
    for (const id of ['coins', 'menuCoins']) text(id, free ? '∞' : short(save.coins));
    for (const id of ['level', 'menuLevel']) text(id, `Lv.${endless ? '∞' : short(l.level)}`);
    $('xpFill').style.width = (endless ? 1 : l.have / l.need) * 100 + '%';
  }

  // ---- 채팅 ----
  // who 가 없으면 안내 글
  function chat(who, value, cls) {
    const log = $('chatLog');
    const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
    const p = el('p', cls || (who ? '' : 'note'));
    if (who) p.append(el('b', '', who));
    p.append(document.createTextNode(value));
    log.append(p);
    while (log.children.length > CHAT_KEEP) log.firstChild.remove();
    if (stuck || cls === 'me') log.scrollTop = log.scrollHeight;
  }
  const clearChat = () => $('chatLog').replaceChildren();

  let shown = '';
  function people(list, onBlock, admin) {
    const sign = JSON.stringify([!!admin, list.map(p => [p.id, p.nick, p.level, admin && admin.muted(p.id)])]);
    if (sign === shown) return; // 바뀔 때만 다시 그려야 버튼이 눌린다
    shown = sign;
    $('people').replaceChildren(...list.map(p =>
      with_(el('div'), el('i', '', `Lv.${p.level}`), el('span', '', p.nick), button('차단', () => onBlock(p.id, p.nick)),
        ...(admin ? [button(admin.muted(p.id) ? '말 풀기' : '말 막기', () => admin.run(admin.muted(p.id) ? 'unmute' : 'mute', p.id)), button('내보내기', () => admin.run('kick', p.id))] : []))));
  }

  // ---- 낚시 계기판 ----
  function meters(f, touch) {
    const charge = f.phase === 'charge', fight = f.phase === 'reeling';
    show('power', charge);
    show('fight', fight);
    if (charge) {
      $('powerFill').style.width = f.power * 100 + '%';
      $('power').classList.toggle('perfect', f.power >= .92);
    }
    if (!fight) return;
    const run = f.mood === 'run';
    $('needle').style.left = Math.min(100, f.tension * 100) + '%';
    $('fight').classList.toggle('danger', f.tension > .82);
    $('stamina').style.width = f.stamina * 100 + '%';
    text('distance', `${f.dist.toFixed(1)}m`);
    const key = f.dir > 0 ? (touch ? '조이스틱 왼쪽' : 'A') : (touch ? '조이스틱 오른쪽' : 'D');
    text('dirHint', run ? (f.dir > 0 ? `◀ ${key} 로 버텨!` : `${key} 로 버텨! ▶`) : f.tension > .82 ? '줄이 끊어지겠어! 놓아!' : f.tension < .12 ? '감아! 빠지겠어' : '');
  }

  function toast(value, kind) {
    const t = el('div', kind || '', value);
    $('toasts').append(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), 3200);
  }

  // ---- 잡았을 때 카드 ----
  let catchTimer;
  function card(fish, r, perfect, news) {
    const tier = DATA.rarity[fish.rarity];
    $('catch').style.setProperty('--tier', tier.color);
    text('catchRarity', fish.junk ? '건져 올렸다' : tier.name);
    text('catchName', fish.junk ? fish.name : `${fish.name} ${fish.cm}cm`);
    const thing = fish.junk ? DATA.junk.find(j => j.name === fish.name) : Progress.kindOf(fish.name);
    FishArt.draw($('catchFish'), thing);
    const tags = [r.first && '처음 잡은 종', r.best && '최고 기록', perfect && !fish.junk && '완벽한 챔질'].filter(Boolean);
    $('catchTags').replaceChildren(...tags.map(t => el('span', '', t)));
    text('catchReward', `+${won(r.coins)} 코인` + (r.xp ? `  ·  +${r.xp} XP` : ''));
    $('catchNews').replaceChildren(...news.map(n => el('li', '', n)));
    show('catch', false);
    void $('catch').offsetWidth; // 애니메이션 다시 시작
    show('catch', true);
    clearTimeout(catchTimer);
    catchTimer = setTimeout(() => show('catch', false), fish.rarity >= 4 || news.length ? 5200 : 3400);
  }
  const hideCard = () => show('catch', false);

  // ---- 창 (도감 · 상점 · 과제 · 랭킹 · 설정) ----
  const heading = t => el('h3', '', t);

  function dexPage({ save }) {
    const out = [];
    const total = Progress.all().length, have = Object.keys(save.dex).filter(n => Progress.kindOf(n)).length;
    out.push(el('p', 'lead', `모은 물고기 ${have} / ${total}`));
    const when = { night: '밤', day: '낮', dawn: '새벽', dusk: '해 질 녘' }, sky = { rain: '비 올 때', clear: '맑을 때', cloudy: '흐릴 때', fog: '안개 낄 때' };
    for (const p of DATA.places) {
      out.push(heading(p.name));
      out.push(with_(el('div', 'grid'), ...DATA.fish[p.id].map(k => {
        const got = save.dex[k.name];
        const canvas = el('canvas');
        canvas.width = 190;
        canvas.height = 100;
        FishArt.draw(canvas, k, !got);
        const cond = [k.when && when[k.when], k.weather && sky[k.weather], k.far && '멀리 던지기'].filter(Boolean).join(' · ');
        const c = with_(el('div', got ? 'fish' : 'fish unknown'), canvas, el('strong', '', got ? k.name : '???'),
          el('i', '', DATA.rarity[k.rarity].name), el('small', '', got ? `${got.count}마리 · 최대 ${got.maxCm}cm` : cond || '아직 못 만남'));
        c.style.setProperty('--tier', DATA.rarity[k.rarity].color);
        return c;
      })));
    }
    return out;
  }

  // 낚싯대끼리 견줄 수 있게 숫자로 보여 준다
  const rodStats = r => `힘 ${r.power} · 감기 ${r.reel} · 거리 ${r.cast}` + (r.boost ? ` · ${Boost.label(r.boost)}` : '');

  function shopPage({ save, onBuy, admin, free, charms, onCharm }) {
    const out = [el('p', 'lead', `가진 코인 ${free ? '∞' : won(save.coins)}`), heading('부적 (10분 · 또 사면 시간이 늘어나)')];
    out.push(with_(el('div', 'rows'), ...DATA.charms.map(c => {
      const left = Math.ceil(((charms[c.id] || 0) - Date.now()) / 60000), b = button(`${won(c.price)} 코인`, () => onCharm(c.id), 'buy'), dot = el('s');
      b.dataset.charm = c.id;
      b.disabled = !free && save.coins < c.price;
      dot.style.background = c.color;
      return with_(el('div', 'row-item'), dot, with_(el('span'), el('strong', '', c.name), el('small', '', c.desc + (left > 0 ? ` · ${left}분 남음` : ''))), b);
    })));
    for (const [kind, title, list] of [['rod', '낚싯대', DATA.rods.filter(r => admin || !r.adminOnly)], ['bait', '미끼', DATA.baits], ['hat', '모자 (다른 사람에게 보여)', DATA.hats], ['float', '찌 색', DATA.floats]]) {
      out.push(heading(title));
      out.push(with_(el('div', 'rows'), ...list.map(item => {
        const own = save.own[kind].includes(item.id), used = save.use[kind] === item.id;
        const b = button(used ? '사용 중' : own ? '바꾸기' : `${won(item.price)} 코인`, () => onBuy(kind, item.id), used ? 'on' : own ? '' : 'buy');
        b.dataset.item = `${kind}:${item.id}`;
        b.disabled = used || (!own && !free && save.coins < item.price);
        const dot = el('s');
        dot.style.background = item.color || '#7a6a52';
        return with_(el('div', 'row-item'), dot, with_(el('span'), el('strong', '', item.name), el('small', '', item.desc || ''), ...(kind === 'rod' ? [el('small', 'stats', rodStats(item))] : [])), b);
      })));
    }
    return out;
  }

  function questPage({ save }) {
    const out = [heading('오늘의 과제')];
    out.push(with_(el('div', 'rows'), ...save.quests.map(q => {
      const bar = el('u');
      bar.style.width = Math.min(1, q.have / q.need) * 100 + '%';
      return with_(el('div', 'quest'), el('strong', '', Progress.questText(q)), el('em', '', `${Math.min(q.have, q.need)}/${q.need} · ${won(q.reward)} 코인`), with_(el('span', 'progress'), bar));
    })));
    out.push(heading(`업적 ${save.ach.length} / ${DATA.achievements.length}`));
    out.push(with_(el('div', 'rows'), ...DATA.achievements.map(a =>
      with_(el('div', save.ach.includes(a.id) ? 'row-item done' : 'row-item'), el('s', '', save.ach.includes(a.id) ? '✓' : ''),
        with_(el('span'), el('strong', '', a.name), el('small', '', a.desc)), el('em', '', `${won(a.reward)} 코인`)))));
    return out;
  }

  function rankPage({ save, contest, board, best, surprise }) {
    const list = entries => (entries.length
      ? with_(el('ol'), ...entries.map(e => with_(el('li', e.mine ? 'mine' : ''), el('span', '', e.nick), el('b', '', `${e.fish} ${e.cm}cm`))))
      : el('p', 'lead', '아직 기록이 없어.'));
    const mins = Math.floor(contest.left / 60), secs = String(contest.left % 60).padStart(2, '0');
    const next = `${Math.floor(surprise.left / 60)}:${String(surprise.left % 60).padStart(2, '0')}`;
    return [
      heading('깜짝 이벤트'),
      el('p', 'lead', surprise.active ? `지금 ${Boost.label(surprise)}! ${next} 남음` : `다음은 ${Boost.label(surprise)} · ${next} 뒤에 5분 동안`),
      heading('대어 대회'),
      el('p', 'lead', contest.active ? `진행 중 · ${mins}:${secs} 남음. 가장 큰 물고기를 낚은 사람이 300코인!` : `다음 대회까지 ${mins}:${secs}. 10분마다 3분 동안 열려.`),
      list(board),
      heading('이 낚시터 최대어 (접속한 동안)'),
      list(best),
      heading('내 기록'),
      el('p', 'lead', `모두 ${save.stats.total}마리 · 완벽한 챔질 ${save.stats.perfect}번 · 번 돈 ${won(save.stats.earned)} 코인 · 대회 우승 ${save.stats.wins}번`)
    ];
  }

  // ---- 관리자 ----
  // 다시 그려도 고르던 것과 쓰던 글이 남게 여기 둔다
  const draft = { voice: '', rod: 'galaxy', luck: 5, coin: 1, xp: 1, bite: 1, big: 1, m: 10, minutes: 10, notice: '', gift: '10000' };
  const PRESETS = [['행운 폭발', { luck: 5 }], ['황금 어장', { coin: 3 }], ['경험치 잔치', { xp: 3 }], ['입질 폭풍', { bite: 3 }], ['대물의 날', { big: 5 }], ['전부 다', { luck: 5, coin: 3, xp: 3, bite: 3, big: 3 }]];

  const line = (label, ...kids) => with_(el('div', 'setting'), el('span', '', label), ...kids);
  const seg = (options, now, pick, mark) => with_(el('div', 'seg'), ...options.map(([value, name]) => {
    const b = button(name, () => pick(value), value === now ? 'selected' : '');
    if (mark) b.dataset.admin = `${mark}:${value}`;
    return b;
  }));
  // 글 한 줄 + 단추들. acts: [[이름, 누르면], ...] Enter 는 첫 단추
  function entry(id, hint, acts, key) {
    const input = el('input'), form = el('form', 'code');
    Object.assign(input, { id, placeholder: hint, maxLength: 200, autocomplete: 'off', value: key ? draft[key] : '' });
    if (key) input.oninput = () => { draft[key] = input.value; };
    const run = act => { if (input.value.trim()) act(input.value.trim(), input); };
    form.append(input, ...acts.map(([name, act]) => button(name, () => run(act))));
    form.onsubmit = e => { e.preventDefault(); run(acts[0][1]); };
    return form;
  }

  function choose(id, options, now, pick) {
    const box = el('select');
    box.id = id;
    box.append(...options.map(([value, name]) => { const o = el('option', '', name); o.value = value; return o; }));
    box.value = now;
    box.onchange = () => { pick(box.value); box.blur(); };
    return box;
  }

  function wantBox({ want, onWant }) {
    const box = el('select'), option = (value, name) => { const o = el('option', '', name); o.value = value; return o; };
    box.id = 'wantFish';
    box.append(option('', '아무거나'), ...DATA.places.map(p => {
      const g = el('optgroup');
      g.label = p.name;
      g.append(...DATA.fish[p.id].map(k => option(k.name, `${k.name} (${DATA.rarity[k.rarity].name})`)));
      return g;
    }));
    box.value = want;
    box.onchange = () => { onWant(box.value); box.blur(); };
    return box;
  }

  function adminPage(data) {
    if (!data.admin) return [el('p', 'lead', '관리자만 볼 수 있어')];
    const { event, sky, people, save } = data;
    const again = () => panel('admin', data), set = (key, value) => { draft[key] = value; again(); };
    const act = (name, mark, run, cls) => { const b = button(name, run, cls); b.dataset.admin = mark; return b; };
    const times = list => list.map(n => [n, '×' + n]), rows = (...kids) => with_(el('div', 'admin-rows'), ...kids);
    const running = event ? Boost.label(event) : '', now = { weather: 'auto', time: 'auto', ...(sky && { weather: sky.weather, time: sky.time }) };
    const setSky = part => { Object.assign(now, part); data.onSky({ weather: now.weather, time: now.time }); }; // 잇달아 눌러도 앞에 고른 것이 남는다
    const coins = () => {
      const n = Number(draft.gift.replace(/[,\s]/g, ''));
      if (Number.isInteger(n) && n >= 1 && n <= Boost.COIN_MAX) return { coin: n };
      toast('선물할 코인을 숫자로 넣어 줘', 'bad');
      return null;
    };
    const gift = (to, what) => { if (what) data.onGift(to, what); };
    const lucky = { luck: 5, m: 10 };
    const toggle = (name, mark, on, run) => line(name, act(on ? '켜짐' : '꺼짐', mark, run, on ? 'selected' : ''));
    const { god } = data, pickRod = DATA.rods.filter(r => !r.adminOnly);
    return [
      heading('신의 힘'),
      with_(el('div', 'chips'), act(god.all ? '신 모드 끄기' : '신 모드 한 번에 켜기', 'god', data.onGodMode, god.all ? 'selected' : 'buy'),
        act('장비 전부 해금', 'unlock', data.onUnlock), act('도감 전부 채우기', 'dex', data.onDex), act('과제 바로 끝내기', 'quests', data.onQuests)),
      with_(el('div', 'chips'), el('span', 'chip-label', '바로 낚기'), ...[1, 10, 100].map(n => act(n + '마리', 'catch:' + n, () => data.onCatch(n)))),
      rows(
        toggle('무한 레벨', 'endless', god.endless, () => data.onGod('endless', !god.endless)),
        toggle('무한 코인', 'free', data.free, data.onFree),
        toggle('하늘 날기 (보는 쪽으로)', 'fly', god.fly, () => data.onGod('fly', !god.fly)),
        toggle('물 위 걷기', 'water', god.water, () => data.onGod('water', !god.water)),
        toggle('투명해지기', 'hidden', god.hidden, () => data.onGod('hidden', !god.hidden)),
        toggle('이름 위 왕관', 'crown', data.crown, data.onCrown),
        line('걷는 속도', seg(times([1, 2, 3, 5]), god.speed, n => data.onGod('speed', n), 'speed'))
      ),
      heading('모두에게 보여 주기 (모든 낚시터)'),
      with_(el('div', 'chips'), ...[['fireworks', '불꽃놀이'], ['coins', '코인 비'], ['fish', '물고기 비'], ['hearts', '하트 비'], ['quake', '지진']].map(([kind, name]) => act(name, 'show:' + kind, () => data.onShow(kind)))),
      entry('voiceLine', '하늘에서 울릴 말', [['하늘의 목소리', (value, input) => { data.onVoice(value); input.value = draft.voice = ''; }]], 'voice'),
      with_(el('div', 'chips'), act('모든 낚시터 사람을 여기로 소환', 'summon-world', () => data.onSummon('', true)), act('모든 낚시터에 코인 선물', 'gift-world', () => { const what = coins(); if (what) data.onGift('', what, true); }),
        act('모든 낚시터에 은하수 낚싯대', 'rod-world', () => data.onGift('', { rod: 'galaxy' }, true))),
      heading('이벤트 (모든 낚시터)'),
      el('p', 'lead', running ? `진행 중 · ${running}` : '배수를 고르고 시작을 누르면 모두에게 걸려. 늦게 들어온 사람도 받아.'),
      with_(el('div', 'chips'), ...PRESETS.map(([name, spec], i) => act(name, 'preset:' + i, () => { Object.assign(draft, Boost.none(), spec); again(); }))),
      rows(
        line('행운 (희귀 이상)', seg(times([1, 2, 5, 10, 50, 100]), draft.luck, n => set('luck', n), 'luck')),
        line('코인', seg(times([1, 2, 3, 5, 10, 100]), draft.coin, n => set('coin', n), 'coin')),
        line('경험치', seg(times([1, 2, 3, 5, 10, 100]), draft.xp, n => set('xp', n), 'xp')),
        line('입질 속도', seg(times([1, 2, 3, 5, 10]), draft.bite, n => set('bite', n), 'bite')),
        line('큰 물고기', seg(times([1, 2, 3, 5, 10]), draft.big, n => set('big', n), 'big')),
        line('시간', seg([[5, '5분'], [10, '10분'], [30, '30분'], [60, '1시간'], [1440, '하루']], draft.m, n => set('m', n), 'm')),
        line('', with_(el('div', 'code'),
          act('이벤트 시작', 'event', () => (Boost.label(draft) ? data.onEvent({ luck: draft.luck, coin: draft.coin, xp: draft.xp, bite: draft.bite, big: draft.big, m: draft.m }) : toast('배수를 하나는 골라 줘')), 'buy'),
          ...(running ? [act('이벤트 끄기', 'event-stop', () => data.onEvent(null))] : [])))
      ),
      heading('하늘과 대회 (모든 낚시터)'),
      rows(
        line('날씨', seg([['auto', '자동'], ['clear', '맑음'], ['cloudy', '흐림'], ['rain', '비'], ['fog', '안개']], now.weather, weather => setSky({ weather }), 'weather')),
        line('시간대', seg([['auto', '자동'], ['dawn', '새벽'], ['day', '낮'], ['dusk', '노을'], ['night', '밤']], now.time, time => setSky({ time }), 'time')),
        line('번개 대회', with_(el('div', 'code'), act('3분 대회 열기', 'contest', data.onContest)))
      ),
      heading('공지'),
      entry('noticeLine', '알릴 말', [
        ['여기만', (value, input) => { data.onNotice(value, false); input.value = draft.notice = ''; }],
        ['모든 낚시터', (value, input) => { data.onNotice(value, true); input.value = draft.notice = ''; }]
      ], 'notice'),
      heading(`이 낚시터 사람들 ${people.length}명`),
      rows(
        line('선물할 코인', entry('giftLine', '코인', [['모두에게 코인', () => gift('', coins())]], 'gift')),
        line('모두에게', with_(el('div', 'chips'), act('행운 ×5 (10분)', 'luck-all', () => gift('', lucky)), act('레벨 +10', 'up-all', () => gift('', { up: 10 })), act('여기로 소환', 'summon-all', () => data.onSummon('')), act('10초 얼리기', 'freeze-all', () => data.onFreeze('')))),
        line('선물할 낚싯대', choose('giftRod', pickRod.map(r => [r.id, r.name]), draft.rod, v => { draft.rod = v; })),
        line('말 막기·내보내기 시간', seg([5, 10, 30, 60].map(n => [n, n + '분']), draft.minutes, n => set('minutes', n), 'minutes'))
      ),
      with_(el('div', 'rows'), ...(people.length ? people.map(p => {
        const row = with_(el('div', 'row-item person'), with_(el('span'), el('strong', '', p.nick), el('small', '', `Lv.${p.level}`)), with_(el('div', 'chips'),
          act('코인 주기', 'coin-gift', () => gift(p.id, coins())), act('행운 ×5', 'luck-gift', () => gift(p.id, lucky)),
          act('낚싯대 주기', 'rod-gift', () => gift(p.id, { rod: draft.rod })), act('레벨 +10', 'up-gift', () => gift(p.id, { up: 10 })),
          act('여기로 소환', 'summon', () => data.onSummon(p.id)), act('저 사람에게 가기', 'visit', () => data.onVisit(p.id)), act('10초 얼리기', 'freeze', () => data.onFreeze(p.id)),
          act(p.muted ? '말 풀기' : '말 막기', 'mute', () => data.onAdmin(p.muted ? 'unmute' : 'mute', p.id, String(draft.minutes))),
          act('내보내기', 'kick', () => data.onAdmin('kick', p.id, String(draft.minutes)))));
        row.dataset.person = p.id;
        return row;
      }) : [el('p', 'lead', '지금은 나 혼자야')])),
      heading('나'),
      rows(
        line('관리자의 낚싯대', act(save.use.rod === 'admin' ? '들고 있음' : '들기', 'rod', () => { data.onBuy('rod', 'admin'); data.onOpen('admin'); }, save.use.rod === 'admin' ? 'selected' : '')),
        line('자동 낚시', act(data.robot ? '켜짐' : '꺼짐', 'robot', data.onRobot, data.robot ? 'selected' : '')),
        line('낚을 물고기 고르기', wantBox(data)),
        line('내 행운', seg(times([1, 2, 5, 10, 50, 100]), data.myLuck, data.onMyLuck, 'my-luck')),
        line('내 코인 정하기', entry('coinLine', `지금 ${data.free ? '무한' : won(save.coins)} · "무한"도 돼`, [['적용', data.onCoins]])),
        line('내 레벨 정하기', entry('levelLine', `지금 ${god.endless ? '무한' : Progress.level(save.xp).level} · "무한"도 돼`, [['적용', data.onLevel]])),
        line('관리자', with_(el('div', 'code'), act('채팅 지우기', 'clear', () => data.onAdmin('clear')), act('관리자 끄기', 'drop', data.onDrop)))
      )
    ];
  }

  function settingsPage(data) {
    const { settings, onSet } = data;
    const choice = (label, key, options) => with_(el('div', 'setting'), el('span', '', label),
      with_(el('div', 'seg'), ...options.map(([value, name]) => {
        const b = button(name, () => onSet(key, value), settings[key] === value ? 'selected' : '');
        b.dataset.set = `${key}:${value}`;
        return b;
      })));
    const slider = (label, key, min, max, step) => {
      const input = el('input');
      Object.assign(input, { type: 'range', min, max, step, value: settings[key] });
      input.oninput = () => onSet(key, Number(input.value), true);
      return with_(el('div', 'setting'), el('span', '', label), input);
    };
    return [
      choice('조작법', 'control', [['auto', '자동'], ['pc', 'PC'], ['touch', '모바일']]),
      choice('그래픽', 'quality', [['auto', '자동'], ['high', '높음'], ['low', '낮음']]),
      slider('소리 크기', 'volume', 0, 1, .05),
      choice('배경음', 'ambient', [[true, '켜기'], [false, '끄기']]),
      slider('마우스·터치 감도', 'sens', .4, 2.2, .1),
      ...(data.admin ? [
        line('무한 코인', seg([[true, '켜기'], [false, '끄기']], data.free, on => { if (on !== data.free) data.onFree(); }, 'set-free')),
        line('무한 레벨', seg([[true, '켜기'], [false, '끄기']], data.god.endless, on => data.onGod('endless', on), 'set-endless')),
        line('신 모드', seg([[true, '켜기'], [false, '끄기']], data.god.all, on => { if (on !== data.god.all) data.onGodMode(); }, 'set-god'))
      ] : []),
      data.admin
        ? line('관리자', with_(el('div', 'code'), button('관리자 창 열기', () => data.onOpen('admin'))))
        : line('코드 입력', entry('codeLine', '코드', [['확인', data.onCode]])),
      el('p', 'lead', 'PC: WASD 이동 · 마우스 시점 · 클릭 꾹 눌렀다 놓기로 던지기 · 튀면 A/D 로 버티기 · Enter 채팅 · 1~5 감정표현 · B 도감 · N 상점 · J 과제 · L 랭킹 · M 지도')
    ];
  }

  const PAGES = { dex: dexPage, shop: shopPage, quests: questPage, rank: rankPage, settings: settingsPage, admin: adminPage };
  let openTab = null;
  function panel(tab, data) {
    const same = openTab === tab, scroll = $('panelBody').scrollTop;
    openTab = tab;
    show('panel', true);
    for (const b of $('tabs').querySelectorAll('button')) b.classList.toggle('selected', b.dataset.tab === tab);
    $('panelBody').replaceChildren(...PAGES[tab](data));
    $('panelBody').scrollTop = same ? scroll : 0;
  }
  function closePanel() { openTab = null; show('panel', false); }

  root.UI = { $, show, text, menu, wallet, chat, clearChat, people, meters, toast, card, hideCard, panel, closePanel, tab: () => openTab };
})(this);
