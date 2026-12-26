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

  function wallet(save) {
    const l = Progress.level(save.xp);
    for (const id of ['coins', 'menuCoins']) text(id, won(save.coins));
    for (const id of ['level', 'menuLevel']) text(id, `Lv.${l.level}`);
    $('xpFill').style.width = l.have / l.need * 100 + '%';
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
    const when = { night: '밤', day: '낮', dawn: '새벽', dusk: '해 질 녘' }, sky = { rain: '비 올 때', clear: '맑을 때' };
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

  function shopPage({ save, onBuy }) {
    const out = [el('p', 'lead', `가진 코인 ${won(save.coins)}`)];
    for (const [kind, title, list] of [['rod', '낚싯대', DATA.rods], ['bait', '미끼', DATA.baits], ['hat', '모자 (다른 사람에게 보여)', DATA.hats], ['float', '찌 색', DATA.floats]]) {
      out.push(heading(title));
      out.push(with_(el('div', 'rows'), ...list.map(item => {
        const own = save.own[kind].includes(item.id), used = save.use[kind] === item.id;
        const b = button(used ? '사용 중' : own ? '바꾸기' : `${won(item.price)} 코인`, () => onBuy(kind, item.id), used ? 'on' : own ? '' : 'buy');
        b.dataset.item = `${kind}:${item.id}`;
        b.disabled = used || (!own && save.coins < item.price);
        const dot = el('s');
        dot.style.background = item.color || '#7a6a52';
        return with_(el('div', 'row-item'), dot, with_(el('span'), el('strong', '', item.name), el('small', '', item.desc || '')), b);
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

  function rankPage({ save, contest, board, best }) {
    const list = entries => (entries.length
      ? with_(el('ol'), ...entries.map(e => with_(el('li', e.mine ? 'mine' : ''), el('span', '', e.nick), el('b', '', `${e.fish} ${e.cm}cm`))))
      : el('p', 'lead', '아직 기록이 없어.'));
    const mins = Math.floor(contest.left / 60), secs = String(contest.left % 60).padStart(2, '0');
    return [
      heading('대어 대회'),
      el('p', 'lead', contest.active ? `진행 중 · ${mins}:${secs} 남음. 가장 큰 물고기를 낚은 사람이 300코인!` : `다음 대회까지 ${mins}:${secs}. 10분마다 3분 동안 열려.`),
      list(board),
      heading('이 낚시터 최대어 (접속한 동안)'),
      list(best),
      heading('내 기록'),
      el('p', 'lead', `모두 ${save.stats.total}마리 · 완벽한 챔질 ${save.stats.perfect}번 · 번 돈 ${won(save.stats.earned)} 코인 · 대회 우승 ${save.stats.wins}번`)
    ];
  }

  // 코드 입력 칸. 관리자가 되면 공지·채팅 지우기가 나온다
  function codeRows({ admin, save, onCode, onAdmin, onDrop, onCoins }) {
    const line = (label, id, hint, name, act) => {
      const input = el('input'), form = el('form', 'code');
      Object.assign(input, { id, placeholder: hint, maxLength: 200, autocomplete: 'off' });
      form.append(input, button(name, () => form.requestSubmit()));
      form.onsubmit = e => { e.preventDefault(); if (input.value.trim()) act(input); };
      return with_(el('div', 'setting'), el('span', '', label), form);
    };
    if (!admin) return [line('코드 입력', 'codeLine', '코드', '확인', input => onCode(input.value))];
    return [
      line('관리자 공지', 'noticeLine', '이 낚시터 사람들에게 알릴 말', '보내기', input => { onAdmin('notice', '', input.value.trim()); input.value = ''; }),
      line('내 코인 정하기', 'coinLine', `지금 ${won(save.coins)}`, '적용', input => onCoins(input.value)),
      with_(el('div', 'setting'), el('span', '', '관리자'), with_(el('div', 'code'), button('채팅 지우기', () => onAdmin('clear')), button('관리자 끄기', onDrop)))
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
      ...codeRows(data),
      el('p', 'lead', 'PC: WASD 이동 · 마우스 시점 · 클릭 꾹 눌렀다 놓기로 던지기 · 튀면 A/D 로 버티기 · Enter 채팅 · 1~5 감정표현 · B 도감 · N 상점 · J 과제 · L 랭킹 · M 지도')
    ];
  }

  const PAGES = { dex: dexPage, shop: shopPage, quests: questPage, rank: rankPage, settings: settingsPage };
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
