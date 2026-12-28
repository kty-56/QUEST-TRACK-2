// 첫 화면과 낚시 화면. 게임 상태는 main.js 가 갖고, 여기는 받은 값을 보여 주기만 한다. 창은 pages.js
(function (root) {
  'use strict';
  const { $, show, text, won, short, clock, still, el, with_, art, icon, mark, wide, bar, coin, button, keycap, patch, move, bump } = Dom;
  const CHAT_KEEP = 100, QUIET = 9000;
  const floatArt = id => art(FishArt.item('float', DATA.floats.find(f => f.id === id) || DATA.floats[0]));
  const isTouch = () => document.body.classList.contains('touch');

  // 다 불러왔으면 시작 화면을 걷는다
  function ready() {
    const b = $('boot');
    if (!b) return;
    b.classList.add('done');
    setTimeout(() => b.remove(), 520);
  }

  // ---- 첫 화면 ----
  // fresh: 아직 낚시하는 법을 안 배운 사람. 고를 것을 줄이고 시작 단추만 크게 보여 준다
  function menu(save, onPick, { level = Progress.level(save.xp).level, market, fresh = false, last = '' } = {}) {
    const from = DATA.places.find(p => p.id === last && level >= (p.lv || 1)) || DATA.places[0];
    $('menu').classList.toggle('fresh', fresh);
    text('startWord', fresh ? '낚시 시작' : '이어서 낚시');
    text('startPlace', fresh ? '하는 법은 가서 알려 줄게' : from.name);
    $('start').onclick = e => { if (e.detail) e.currentTarget.blur(); onPick(from.id); };
    const shut = DATA.places.filter(p => level < (p.lv || 1)); // 다음에 열릴 곳 하나만 보여 주고 나머지는 몇 곳인지만 알린다
    const rows = DATA.places.map(p => {
      const list = DATA.fish[p.id], got = Progress.found(save, p.id), locked = level < (p.lv || 1);
      const b = button('', () => { float(b); onPick(p.id); }, locked ? `place locked${p === shut[0] ? '' : ' later'}` : 'place');
      b.dataset.place = p.id;
      const right = el('span', 'place-side');
      if (locked) right.append(icon('lock'), el('b', '', `Lv.${p.lv}`));
      else right.append(el('b', '', `${got}/${list.length}`), bar(got / list.length));
      const sale = market && market.place === p.id && !locked;
      b.append(art(FishArt.scene(p.id)), with_(el('span', 'place-text'), el('strong', '', p.name),
        el('small', sale ? 'sale' : '', sale ? `오늘 고기 값 +${Math.round((market.rate - 1) * 100)}%` : p.desc)), right);
      b.onpointerenter = b.onfocus = () => float(b);
      return b;
    });
    const line = with_(el('i', 'line'), floatArt(save.use.float));
    $('places').style.setProperty('--n', DATA.places.length - Math.max(0, shut.length - 1));
    $('places').replaceChildren(...rows, ...(shut.length > 1 ? [el('p', 'more-places', `레벨을 올리면 ${shut.length - 1}곳이 더 열려`)] : []), line);
    float(rows.find(b => b.dataset.place === from.id));
    wallet(save);
  }
  // 줄에 매단 찌가 고른 낚시터 옆으로 간다
  function float(row) {
    const line = $('places').querySelector('.line');
    if (line) line.style.setProperty('--at', DATA.places.findIndex(p => p.id === row.dataset.place));
  }

  // ---- 지갑: 코인이 굴러 올라간다 ----
  let coins = null, coinRoll = 0, rolled = 0, power = { free: false, endless: false, room: Progress.BAG_MAX }; // 무한 코인, 무한 레벨
  const putCoins = n => { rolled = n; for (const id of ['coins', 'menuCoins', 'panelCoins']) text(id, n === Infinity ? '∞' : short(n)); };
  function wallet(save, now = power) {
    power = now;
    const l = Progress.level(save.xp), from = coins, to = now.free ? Infinity : save.coins;
    for (const id of ['level', 'menuLevel', 'panelLevel']) text(id, `Lv.${now.endless ? '∞' : short(l.exact)}`);
    $('xpFill').style.transform = `scaleX(${now.endless ? 1 : l.have / l.need})`;
    text('bagCount', `${save.bag.length}/${now.room}`);
    $('bagBox').classList.toggle('full', save.bag.length >= now.room - 4);
    if (from === to) return;
    coins = to;
    cancelAnimationFrame(coinRoll);
    if (from === null || to === Infinity || from === Infinity || typeof to === 'bigint' || typeof rolled === 'bigint' || document.hidden) return putCoins(to);
    if (to > from) for (const id of ['wallet', 'panelCoins']) bump($(id));
    const start = performance.now(), seen = rolled;
    (function roll(now) {
      const k = Math.min(1, Math.max(0, now - start) / 600), ease = 1 - Math.pow(1 - k, 3);
      putCoins(seen + (to - seen) * ease);
      if (k < 1) coinRoll = requestAnimationFrame(roll);
    })(start);
  }

  // ---- 지금 할 일 ----
  const KEY_OF = { map: 'M', bag: 'V', shop: 'N', gear: 'G', look: 'C', dex: 'B', quests: 'J', rank: 'L' };
  let goalId = '';
  function goal(g, quests) {
    const box = $('goal'), near = quests.slice().sort((a, b) => b.have / b.need - a.have / a.need).slice(0, g ? 1 : 3);
    show('goal', !!g);
    if (g) {
      box.dataset.go = g.open;
      box.classList.toggle('ready', g.ready);
      patch(box, [with_(el('i', 'bob'), floatArt()), with_(el('span', 'goal-text'), el('strong', '', g.text), el('small', '', g.why)), KEY_OF[g.open] ? el('kbd', '', KEY_OF[g.open]) : el('span'),
        with_(el('span', 'goal-bar'), bar(g.have / g.need), el('em', '', `${short(g.have)}/${short(g.need)}${g.unit === '코인' ? ' 코인' : ''}`))]);
      if (goalId && goalId !== g.id) move(box, [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], 420);
      goalId = g.id;
    }
    patch($('tracker'), near.map(q => with_(mark(el('div'), { key: q.type + (q.name || q.place || q.cm || q.rarity || '') }),
      el('span', '', Progress.questText(q)), el('em', '', `${Math.min(q.have, q.need)}/${q.need}`), bar(q.have / q.need))));
  }

  // 단추에 찍는 점: 지금 눌러 볼 만한 것이 있다
  function dots(on) {
    for (const b of document.querySelectorAll('#hudButtons [data-open], #tabs [data-tab]')) b.classList.toggle('dotted', !!on[b.dataset.open || b.dataset.tab]);
    $('btnMenu').classList.toggle('dotted', Object.values(on).some(Boolean));
  }

  // ---- 채팅 ----
  // who 가 없으면 안내 글. 한동안 조용하면 흐려진다
  let quietTimer;
  function chat(who, value, cls) {
    const log = $('chatLog');
    const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
    const p = el('p', cls || (who ? '' : 'note'));
    if (who) p.append(el('b', '', who));
    p.append(document.createTextNode(value));
    log.append(p);
    while (log.children.length > CHAT_KEEP) log.firstChild.remove();
    if (stuck || cls === 'me') log.scrollTop = log.scrollHeight;
    wake();
  }
  function wake() {
    $('chat').classList.remove('quiet');
    clearTimeout(quietTimer);
    quietTimer = setTimeout(() => $('chat').classList.add('quiet'), QUIET);
  }
  const clearChat = () => $('chatLog').replaceChildren();

  // ---- 지금 누를 것 (화면 가운데 아래) ----
  // spec = { keys: [그림들], text, sub, tone: ''|'now'|'bad'|'dim' } 또는 null. 같은 말이면 손대지 않는다
  let asked = '';
  function prompt(spec) {
    const sign = spec ? JSON.stringify(spec) : '';
    if (sign === asked) return;
    asked = sign;
    const box = $('prompt');
    box.dataset.tone = (spec && spec.tone) || '';
    if (!spec) return box.replaceChildren();
    const keys = spec.keys && spec.keys.length ? with_(el('span', spec.keys.length > 3 ? 'keys wasd' : 'keys'), ...spec.keys.map(keycap)) : null;
    box.replaceChildren(...[keys, with_(el('span', 'ask'), el('strong', '', spec.text), spec.sub && el('small', '', spec.sub))].filter(Boolean));
  }

  // 첫 낚시 안내의 줄: 찌가 매듭을 하나씩 지나간다. at 이 음수면 치운다
  function lesson(at, of) {
    const on = at >= 0, rail = $('rail');
    $('hud').classList.toggle('teaching', on);
    show('lesson', on);
    if (!on) return;
    if (rail.children.length !== of + 1) rail.replaceChildren(...Array.from({ length: of }, (_, i) => { const k = el('i'); k.style.setProperty('--i', i / (of - 1)); return k; }), with_(el('b'), floatArt()));
    rail.style.setProperty('--at', at / (of - 1));
    Array.from(rail.querySelectorAll('i')).forEach((k, i) => k.classList.toggle('done', i <= at));
    rail.setAttribute('aria-label', `낚시 안내 ${of}단계 중 ${at + 1}단계`);
  }

  // ---- 낚시 계기판 ----
  // 휜 낚싯대 모양의 호 위로 찌가 움직인다. 매 장면 불리므로 바뀐 값만 쓴다
  const HALF = 26, RADIUS = 380, TOP = 24; // 호의 절반 각도, 반지름, 꼭대기 높이 (index.html 의 viewBox 기준)
  const arc = r => {
    const a = HALF * Math.PI / 180, cy = TOP + RADIUS, x = r * Math.sin(a), y = cy - r * Math.cos(a);
    return `M${(200 - x).toFixed(1)} ${y.toFixed(1)}A${r} ${r} 0 0 1 ${(200 + x).toFixed(1)} ${y.toFixed(1)}`;
  };
  for (const p of document.querySelectorAll('#meters .arc')) p.setAttribute('d', arc(RADIUS + (p.id === 'strain' ? 16 : 0)));

  const wrote = {};
  const put = (id, key, value) => {
    if (wrote[id + key] === value) return;
    wrote[id + key] = value;
    $(id).style[key] = value;
  };
  const dash = (from, long) => `0 ${from.toFixed(1)} ${long.toFixed(1)} 100`;

  let sides = null, phase = '';
  // tell: Guide.tell 이 정한 지금 할 것
  function meters(f, tell, touch) {
    if (phase !== f.phase) { phase = f.phase; $('hud').dataset.phase = phase; }
    const charge = phase === 'charge', fight = phase === 'reeling', hold = phase === 'waiting' && f.holdT > .12 ? Math.min(1, f.holdT / Fishing.HOLD) : 0;
    show('power', charge);
    show('fight', fight);
    put('reelIn', 'opacity', hold ? '1' : '0');
    if (hold) put('reelIn', 'strokeDasharray', `${(hold * 100).toFixed(0)} 100`);
    if (charge) {
      put('powerFill', 'strokeDasharray', `${(f.power * 100).toFixed(1)} 100`);
      $('power').classList.toggle('perfect', f.power >= Fishing.PERFECT_CAST);
    }
    // 끊어지기 직전이면 화면 가장자리가 붉어진다
    put('risk', 'opacity', fight ? Math.max(f.strain, Math.min(1, Math.max(0, f.tension - .84) / .16) * .75).toFixed(2) : '0');
    if (!fight) return;
    if (sides !== !!touch) {
      sides = !!touch;
      text('sideL', touch ? '◀' : 'A');
      text('sideR', touch ? '▶' : 'D');
    }
    const box = $('fight');
    text('dirHint', tell.word);
    if (box.dataset.tone !== tell.tone) box.dataset.tone = tell.tone;
    if (box.dataset.act !== tell.act) box.dataset.act = tell.act;
    $('sideL').classList.toggle('on', tell.side === 'left');
    $('sideR').classList.toggle('on', tell.side === 'right');
    put('needle', 'transform', `rotate(${((Math.min(1, f.tension) - .5) * HALF * 2).toFixed(2)}deg)`);
    put('strain', 'strokeDasharray', dash(50 - f.strain * 50, f.strain * 100));
    put('flow', 'strokeDasharray', dash(50, f.flow * 35));
    box.classList.toggle('full', f.flow > .97);
    box.classList.toggle('sweet', f.tension >= Fishing.SWEET[0] && f.tension <= Fishing.SWEET[1]);
    put('stamina', 'transform', `scaleX(${f.stamina.toFixed(3)})`);
    text('distance', `${f.dist.toFixed(1)}m`);
  }

  // ---- 알림 ----
  // 같은 말이 잇달아 오면 쌓지 않고 이미 뜬 것을 더 오래 둔다
  function toast(value, kind) {
    const box = $('toasts'), last = box.lastElementChild;
    if (last && last.textContent === value && !last.classList.contains('gone')) { bump(last, 1.04); return age(last); }
    const t = el('div', kind || '', value);
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    age(t);
  }
  function age(t) {
    clearTimeout(t.timer);
    t.timer = setTimeout(() => {
      t.classList.add('gone');
      setTimeout(() => t.remove(), 220);
    }, 3200);
  }

  let levelTimer;
  function levelUp(level, unlocks = []) {
    const news = unlocks.slice(0, 4), more = unlocks.length - news.length;
    $('levelUp').replaceChildren(
      with_(el('p', 'level-no'), el('small', '', '레벨'), el('b', '', short(level))),
      with_(el('div'), el('strong', '', '레벨 업!'), with_(el('ul'), ...news.map(n => el('li', '', n)), more > 0 && el('li', '', `외 ${more}개`))));
    show('levelUp', false);
    void $('levelUp').offsetWidth;
    show('levelUp', true);
    $('hud').classList.add('leveling');
    clearTimeout(levelTimer);
    levelTimer = setTimeout(() => { show('levelUp', false); $('hud').classList.remove('leveling'); }, 3600 + news.length * 700);
  }

  // 낚시터에 들어섰을 때 크게 한 번 뜨는 이름
  let arriveTimer;
  function arrive(name, line) {
    const box = $('arrive');
    clearTimeout(arriveTimer);
    box.replaceChildren(el('strong', '', name), el('span', '', line));
    show('arrive', false);
    void box.offsetWidth;
    show('arrive', true);
    arriveTimer = setTimeout(() => show('arrive', false), 3000);
  }

  // 물 위의 물고기 떼 이름표. at 은 화면 좌표, null 이면 치운다
  function school(at, left) {
    show('school', !!at);
    if (!at) return;
    text('schoolLeft', clock(left));
    $('school').style.transform = `translate(${(at.x / zoom).toFixed(1)}px, ${(at.y / zoom).toFixed(1)}px) translate(-50%, -100%)`;
  }

  // 가야 할 곳에 매단 찌. 화면 밖이면 가장자리에 붙어 그쪽을 가리킨다. at 은 화면 좌표, far 는 남은 거리(m), ahead·side 는 나한테서 본 쪽
  function way(at, { far, ahead, side: turn }) {
    show('way', !!at);
    if (!at) return;
    const box = $('way'), side = 70 * zoom, bob = box.firstElementChild;
    if (!bob.firstChild) bob.append(floatArt());
    const x = ahead > 0 ? at.x : turn < 0 ? 0 : innerWidth, dir = x < side ? 'left' : x > innerWidth - side ? 'right' : '';
    const px = Math.max(side, Math.min(innerWidth - side, x)), py = dir ? innerHeight * .4 : Math.max(120 * zoom, Math.min(innerHeight * .6, at.y));
    if (box.className !== dir) box.className = dir;
    text('wayFar', `${Math.max(1, Math.round(far))}m`);
    box.style.transform = `translate(${(px / zoom).toFixed(1)}px, ${(py / zoom).toFixed(1)}px) translate(-50%, -100%)`;
  }

  // ---- 장소를 옮길 때 물이 차올라 화면을 덮는다 ----
  // 도는 중에 또 불려도 맡긴 일(fn)은 저마다 꼭 한 번씩 한다
  let jobs = [], veil = 'open', veilTimer;
  function fade(fn) {
    return new Promise((done, fail) => {
      jobs.push({ fn, done, fail });
      if (veil === 'rising') return;
      const covered = veil === 'covered', box = $('veil');
      veil = 'rising';
      clearTimeout(veilTimer);
      if (!covered) {
        box.className = '';
        void box.offsetWidth; // 걷히던 중이면 아래에서 다시 시작
        box.className = 'on';
      }
      veilTimer = setTimeout(change, covered ? 0 : still.matches ? 140 : 360);
    });
  }
  async function change() {
    // 새 장소의 사진 재료를 받느라 오래 걸리면 가림막에 그렇게 적는다
    const slow = setTimeout(() => $('veil').classList.add('wait'), 600);
    while (jobs.length) {
      const job = jobs.shift();
      try { job.done(await job.fn()); } catch (e) { job.fail(e); }
    }
    clearTimeout(slow);
    $('veil').classList.remove('wait');
    veil = 'covered';
    veilTimer = setTimeout(() => {
      veil = 'open';
      $('veil').className = 'off';
      veilTimer = setTimeout(() => { $('veil').className = ''; }, 520);
    }, 80);
  }

  // ---- 잡았을 때 카드: 물고기를 계측자 위에 올린다 ----
  let catchTimer, cmRoll;
  function ruler([from, to], cm) {
    const per = (to - from) / cm, top = 1 / per; // 1cm 의 폭, 화면 폭이 몇 cm 인지
    const big = Array.from({ length: 9 }, (_, e) => [1, 2, 5].map(n => n * 10 ** e)).flat().find(n => top / n <= (document.body.classList.contains('compact') ? 5 : 8)) || 1e9, small = big / 5, x = n => ((from + n * per) * 1000).toFixed(1);
    let ticks = '', marks = '';
    for (let i = 0; from + i * small * per <= .995; i++) {
      const n = i * small, main = i % 5 === 0;
      ticks += `M${x(n)} 0v${main ? 14 : 8}`;
      if (main && from + n * per < .97) marks += `<span style="left:${((from + n * per) * 100).toFixed(2)}%">${cm < 1000 ? n : n ? DATA.long(n) : 0}</span>`;
    }
    return `<svg viewBox="0 0 1000 14" preserveAspectRatio="none" aria-hidden="true"><path d="${ticks}"/></svg>${marks}<i class="edge" style="--from:${(from * 100).toFixed(2)}%;--to:${(to * 100).toFixed(2)}%"></i>`;
  }

  // sell = { price, run }: 카드에서 바로 팔기. 없으면 단추를 숨긴다
  function card(fish, r, perfect, news = [], sell = null) {
    const box = $('catch'), tier = DATA.rarity[fish.rarity], size = DATA.grades[r.grade || 0], grand = !fish.junk && (fish.shiny || fish.mut || r.grade >= 4 || fish.rarity >= 5), mut = DATA.mutOf(fish.mut), trait = DATA.traitOf(fish.trait);
    box.style.setProperty('--tier', mut ? mut.color : tier.color);
    box.className = ['hidden', fish.junk ? 'junk' : `tier${fish.rarity}`, grand && 'grand', fish.shiny && 'shiny', mut && 'mutant', mut && mut.id === 'rainbow' && 'rainbow'].filter(Boolean).join(' ');
    text('catchRarity', fish.junk ? '건져 올렸다' : tier.name);
    text('catchName', fish.junk ? fish.name : DATA.title({ ...fish, trait: '' }));
    const thing = fish.junk ? DATA.junk.find(j => j.name === fish.name) : Progress.kindOf(fish.name);
    const span = FishArt.draw($('catchFish'), thing, false, { shiny: fish.shiny, mut: fish.mut, fill: .88 });
    $('catchRuler').innerHTML = fish.junk ? '' : ruler(span, fish.cm);
    const seal = !fish.junk && r.grade >= 3; // 월척부터 낙관을 찍는다
    show('catchSeal', seal);
    if (seal) text('catchSeal', size.name);
    const tags = [mut && `값 ×${mut.mult}`, r.first && '처음 잡은 종', r.best && '최고 기록', perfect && !fish.junk && '완벽한 챔질', trait && `${trait.name} 녀석`, !fish.junk && !seal && `크기 ${size.name}`].filter(Boolean);
    $('catchTags').replaceChildren(...tags.map(t => el('span', t.startsWith('크기') || t.endsWith('녀석') ? 'plain' : '', t)));
    $('catchReward').replaceChildren(...(fish.junk || !r.worth ? [el('i', 'coin'), el('b', '', `+${won(r.coins)} 코인`)] : [...(sell ? [] : [el('i', 'coin'), el('b', '', won(r.worth))]), el('span', '', '살림망에 넣음')]), r.xp ? el('span', 'xp-gain', `+${r.xp} XP`) : '');
    $('catchNews').replaceChildren(...news.map(n => el('li', '', n)));
    const go = $('catchSell');
    show('catchSell', !!sell);
    if (sell) {
      go.disabled = false;
      go.replaceChildren(...[!isTouch() && keycap('F'), el('span', '', '바로 팔기'), coin(sell.price)].filter(Boolean));
      go.onclick = e => { if (e.detail) go.blur(); sell.run(); };
    }
    box.querySelector('.catch-rays').replaceChildren(...(grand && !still.matches ? Array.from({ length: 12 }, (_, i) => {
      const s = el('i');
      s.style.cssText = `left:${6 + Math.random() * 88}%;animation-delay:${(i * .13).toFixed(2)}s;--drift:${Math.round(Math.random() * 40 - 20)}px`;
      return s;
    }) : []));
    void box.offsetWidth; // 애니메이션 다시 시작
    show('catch', true);
    $('hud').classList.add('carding');
    count(fish.junk ? 0 : fish.cm);
    clearTimeout(catchTimer);
    catchTimer = setTimeout(hideCard, grand || fish.rarity >= 4 || news.length ? 6000 : 4400);
    // 카드에 안 가리는 가운데 (물고기를 세울 자리. 화면 가운데가 0, 위·오른쪽이 1)
    const b = box.getBoundingClientRect(), all = $('hud').getBoundingClientRect().height || innerHeight;
    return { x: 0, y: 1 - (Math.max(90, b.top * innerHeight / all) / 2 + 12) / innerHeight * 2 };
  }
  function cardSold(got) {
    const go = $('catchSell');
    go.disabled = true;
    go.replaceChildren(icon('check'), el('span', '', '팔았어'), coin(got));
    bump(go);
    clearTimeout(catchTimer);
    catchTimer = setTimeout(hideCard, 1300);
  }
  function count(cm) {
    cancelAnimationFrame(cmRoll);
    if (!cm || document.hidden) return text('catchCm', cm ? DATA.long(cm) : '');
    const start = performance.now();
    (function roll(now) {
      const k = Math.min(1, Math.max(0, now - start - 120) / 620);
      text('catchCm', DATA.long(Math.max(1, Math.round(cm * (1 - Math.pow(1 - k, 3))))));
      if (k < 1) cmRoll = requestAnimationFrame(roll);
    })(start);
  }
  function hideCard() {
    clearTimeout(catchTimer);
    show('catch', false);
    $('hud').classList.remove('carding');
  }

  // ---- 화면 크기 ----
  // 큰 모니터에서는 글자와 단추가 함께 커지고, 좁은 화면에서는 단추를 한 단추 뒤로 모은다
  let zoom = 1, scale = 1;
  const drawer = on => { $('hud').classList.toggle('menu-open', on); $('btnMenu').setAttribute('aria-expanded', on); };
  function fit() {
    const small = isTouch() || innerWidth < 760;
    zoom = small ? (Math.min(innerWidth, innerHeight) > 600 ? 1.2 : 1) : Math.max(.8, Math.min(2.4, innerHeight / 860, innerWidth / 1240)) * scale;
    document.documentElement.style.setProperty('--zoom', zoom.toFixed(3));
    if (document.body.classList.contains('compact') === small) return;
    document.body.classList.toggle('compact', small);
    drawer(false);
  }
  function setScale(n) { scale = n; fit(); }
  $('btnMenu').onclick = e => { if (e.detail) $('btnMenu').blur(); drawer(!$('hud').classList.contains('menu-open')); };
  $('hudButtons').addEventListener('click', () => drawer(false));
  document.addEventListener('pointerdown', e => { if ($('hud').classList.contains('menu-open') && !e.target.closest('#dock, #btnMenu')) drawer(false); });
  window.addEventListener('resize', fit);
  new MutationObserver(fit).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  fit();

  for (const i of document.querySelectorAll('[data-icon]')) i.innerHTML = FishArt.icon(i.dataset.icon);

  root.UI = { $, show, text, ready, menu, wallet, goal, dots, prompt, lesson, chat, wake, clearChat, meters, toast, levelUp, arrive, school, way, fade, card, cardSold, hideCard, setScale };
})(this);
