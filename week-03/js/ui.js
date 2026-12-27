// 화면 그리기. 게임 상태는 main.js 가 갖고, 여기는 받은 값을 보여 주기만 한다.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  const CHAT_KEEP = 100;
  const won = n => Math.round(n).toLocaleString('ko-KR');
  const short = n => (n < 1e8 ? won(n) : new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 }).format(n));
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // 남이 보낸 글은 항상 textContent 로만 넣는다
  function el(tag, cls, value) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value !== undefined) e.textContent = value;
    return e;
  }
  const with_ = (e, ...kids) => { e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
  const art = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };
  const icon = name => art(FishArt.icon(name));
  const mark = (e, data) => { Object.assign(e.dataset, data); return e; };
  // 눌러서 고른 단추에 초점이 남으면 Space 가 낚시 대신 그 단추를 또 누른다. 키보드로 고른 때만 남긴다
  const button = (label, onclick, cls) => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.onclick = e => { if (e.detail) e.currentTarget.blur(); onclick(); };
    return b;
  };

  // ---- 다시 그리기 ----
  // 같은 창을 다시 그릴 때는 달라진 곳만 고친다. 스크롤·초점·쓰던 글(한글 조합 포함)이 그대로 남고 막대는 스르륵 움직인다
  const HANDLERS = ['onclick', 'oninput', 'onsubmit', 'onchange'];
  const keyOf = n => (n.dataset && n.dataset.key) || '';
  function alike(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
    if (a.nodeType === 3) return true;
    if (a.namespaceURI !== 'http://www.w3.org/1999/xhtml') return a.outerHTML === b.outerHTML;
    return a.id === b.id && keyOf(a) === keyOf(b) && a.dataset.art === b.dataset.art;
  }
  function morph(old, next) {
    if (old.nodeType === 3) { if (old.data !== next.data) old.data = next.data; return; }
    if (old.namespaceURI !== next.namespaceURI || old instanceof SVGElement || old.nodeName === 'CANVAS') return;
    for (const { name } of Array.from(old.attributes)) if (!next.hasAttribute(name)) old.removeAttribute(name);
    for (const { name, value } of next.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
    for (const h of HANDLERS) old[h] = next[h];
    if (old.nodeName === 'SELECT') {
      const value = next.value;
      patch(old, next.childNodes);
      if (old !== document.activeElement) old.value = value;
      return;
    }
    if (old.nodeName !== 'INPUT') return patch(old, next.childNodes);
    if (old === document.activeElement && !old.sent) return;
    if (old.type === 'range' || old.sent || !old.value) old.value = next.value;
    old.sent = false;
  }
  function patch(parent, nodes) {
    const kids = Array.from(nodes), keep = new Set(kids.map(keyOf)), keyed = new Map();
    for (const c of Array.from(parent.children)) if (keyOf(c)) keep.has(keyOf(c)) ? keyed.set(keyOf(c), c) : c.remove();
    let at = parent.firstChild;
    for (const next of kids) {
      const old = keyOf(next) ? keyed.get(keyOf(next)) : at;
      if (old && alike(old, next)) {
        if (old === at) at = at.nextSibling; else parent.insertBefore(old, at);
        morph(old, next);
      } else {
        parent.insertBefore(next, at);
        if (at && !keyOf(next) && !keyOf(at)) { const gone = at; at = at.nextSibling; gone.remove(); }
      }
    }
    while (at) { const gone = at; at = at.nextSibling; gone.remove(); }
  }

  // ---- 물고기 그림 ----
  // 도감은 칸이 백 개가 넘는다. 보이는 칸부터, 한 장면에 조금씩만 그린다
  const waiting = [];
  const eyes = 'IntersectionObserver' in window ? new IntersectionObserver(list => {
    for (const e of list) if (e.isIntersecting) { eyes.unobserve(e.target); queue(e.target); }
  }, { rootMargin: '160px' }) : null;
  function queue(canvas) {
    if (!waiting.length) setTimeout(paint, 0);
    waiting.push(canvas);
  }
  function paint() {
    const until = performance.now() + 6;
    while (waiting.length && performance.now() < until) {
      const c = waiting.shift();
      if (c.isConnected && c.brush) { c.brush(); c.brush = null; }
    }
    if (waiting.length) setTimeout(paint, 12);
  }
  function fishArt(kind, { dark, shiny, w = 300, h = 160, fill = .92 } = {}) {
    const c = mark(el('canvas'), { art: [kind.name, dark ? 1 : 0, shiny ? 1 : 0, w].join() });
    c.width = w;
    c.height = h;
    c.brush = () => FishArt.draw(c, kind, dark, { shiny, fill });
    return c;
  }
  const hang = box => { for (const c of box.querySelectorAll('canvas')) if (c.brush) eyes ? eyes.observe(c) : queue(c); };

  // ---- 첫 화면 ----
  let onPlace = null;
  function menu(save, onPick, { level = Progress.level(save.xp).level, market } = {}) {
    onPlace = onPick;
    const rows = DATA.places.map(p => {
      const list = DATA.fish[p.id], got = list.filter(f => save.dex[f.name]).length, locked = level < (p.lv || 1);
      const b = button('', () => { float(b); onPlace(p.id); }, locked ? 'place locked' : 'place');
      b.dataset.place = p.id;
      const right = el('span', 'place-side');
      if (locked) right.append(icon('lock'), el('b', '', `Lv.${p.lv}`));
      else right.append(el('b', '', `${got}/${list.length}`), with_(el('span', 'bar'), wide(el('u'), got / list.length)));
      b.append(art(FishArt.scene(p.id)), with_(el('span', 'place-text'), el('strong', '', p.name),
        el('small', '', market && market.place === p.id && !locked ? `오늘 고기 값 +${Math.round((market.rate - 1) * 100)}%` : p.desc)), right);
      b.onpointerenter = b.onfocus = () => float(b);
      return b;
    });
    const line = el('i', 'line');
    line.innerHTML = FishArt.item('float', DATA.floats.find(f => f.id === save.use.float) || DATA.floats[0]);
    $('places').replaceChildren(...rows, line);
    let last = null;
    try { last = localStorage.getItem('week03.place'); } catch (e) { /* 저장이 막힌 브라우저 */ }
    float(rows.find(b => b.dataset.place === last && !b.classList.contains('locked')) || rows[0]);
    wallet(save);
  }
  // 줄에 매단 찌가 고른 낚시터 옆으로 간다
  function float(row) {
    const line = $('places').querySelector('.line');
    if (line) line.style.setProperty('--at', DATA.places.findIndex(p => p.id === row.dataset.place));
  }
  const wide = (u, k) => { u.style.width = Math.max(0, Math.min(1, k)) * 100 + '%'; return u; };

  // ---- 지갑: 코인이 굴러 올라간다 ----
  let coins = null, coinRoll = 0, rolled = 0, power = { free: false, endless: false }; // 무한 코인, 무한 레벨
  const putCoins = n => { rolled = n; for (const id of ['coins', 'menuCoins', 'panelCoins']) text(id, n === Infinity ? '∞' : short(n)); };
  function wallet(save, now = power) {
    power = now;
    const l = Progress.level(save.xp), from = coins, to = now.free ? Infinity : save.coins;
    for (const id of ['level', 'menuLevel', 'panelLevel']) text(id, `Lv.${now.endless ? '∞' : short(l.level)}`);
    $('xpFill').style.transform = `scaleX(${now.endless ? 1 : l.have / l.need})`;
    if (from === to) return;
    coins = to;
    cancelAnimationFrame(coinRoll);
    if (from === null || to === Infinity || from === Infinity || still.matches || document.hidden) return putCoins(to);
    if (to > from) for (const id of ['wallet', 'panelCoins']) bump($(id));
    const start = performance.now(), seen = rolled;
    (function roll(now) {
      const k = Math.min(1, Math.max(0, now - start) / 600), ease = 1 - Math.pow(1 - k, 3);
      putCoins(seen + (to - seen) * ease);
      if (k < 1) coinRoll = requestAnimationFrame(roll);
    })(start);
  }
  const move = (e, frames, time = 320, more) => { if (e && e.animate && !still.matches) e.animate(frames, { duration: time, easing: 'cubic-bezier(.2,.8,.3,1)', ...more }); };
  const bump = e => move(e, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], 280);

  // ---- 시세와 과제 (화면 가장자리) ----
  function market(m) {
    const p = m && DATA.places.find(x => x.id === m.place);
    show('market', !!p);
    if (p) text('marketText', `${p.name} 고기 +${Math.round((m.rate - 1) * 100)}% (${clock(m.left)})`);
  }
  function tracker(quests) {
    const best = quests.reduce((a, q) => (!a || q.have / q.need > a.have / a.need ? q : a), null);
    patch($('tracker'), quests.map(q => with_(mark(el('div', q === best ? 'near' : ''), { key: q.type + (q.name || q.place || q.cm || q.rarity || '') }),
      el('span', '', Progress.questText(q)), el('em', '', `${Math.min(q.have, q.need)}/${q.need}`), with_(el('span', 'bar'), wide(el('u'), q.have / q.need)))));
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
  // 휜 낚싯대 모양의 호 위로 찌가 움직인다. 매 장면 불리므로 바뀐 값만 쓴다
  const HALF = 26, RADIUS = 380, TOP = 22; // 호의 절반 각도, 반지름, 꼭대기 높이 (index.html 의 viewBox 기준)
  const arc = r => {
    const a = HALF * Math.PI / 180, cy = TOP + RADIUS, x = r * Math.sin(a), y = cy - r * Math.cos(a);
    return `M${(200 - x).toFixed(1)} ${y.toFixed(1)}A${r} ${r} 0 0 1 ${(200 + x).toFixed(1)} ${y.toFixed(1)}`;
  };
  for (const p of document.querySelectorAll('#meters .arc')) p.setAttribute('d', arc(RADIUS + (p.id === 'strain' ? 14 : p.classList.contains('ticks') ? -13 : 0)));

  const wrote = {};
  const put = (id, key, value) => {
    if (wrote[id + key] === value) return;
    wrote[id + key] = value;
    $(id).style[key] = value;
  };
  const dash = (from, long) => `0 ${from.toFixed(1)} ${long.toFixed(1)} 100`;

  function say(f) {
    const left = f.dir > 0, side = left ? '왼쪽' : '오른쪽'; // 달아나는 반대쪽으로 버틴다
    if (f.mood === 'jump') return f.jumpT < 0 ? ['뛴다! 손을 놔', 'jump'] : ['놓고 기다려', 'jump'];
    if (f.mood === 'tired') return ['지쳤다! 쭉 감아', 'good'];
    if (f.mood === 'run') return [f.surged && f.stamina <= .26 ? `마지막 힘이야! ${side}으로` : `${side}으로 버텨!`, f.strain > 0 ? 'bad' : 'run'];
    if (f.strain > 0 || f.tension > .88) return ['끊어지겠어! 놓아', 'bad'];
    if (f.tension < .12) return ['감아! 빠지겠어', 'bad'];
    return ['', ''];
  }

  let sides = null, phase = '';
  function meters(f, touch) {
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
    if (!fight) return;
    if (sides !== !!touch) {
      sides = !!touch;
      text('sideL', touch ? '◀' : 'A');
      text('sideR', touch ? '▶' : 'D');
    }
    const [line, tone] = say(f), run = f.mood === 'run';
    text('dirHint', line);
    if ($('fight').dataset.tone !== tone) $('fight').dataset.tone = tone;
    $('sideL').classList.toggle('on', run && f.dir > 0);
    $('sideR').classList.toggle('on', run && f.dir < 0);
    put('needle', 'transform', `rotate(${((Math.min(1, f.tension) - .5) * HALF * 2).toFixed(2)}deg)`);
    put('strain', 'strokeDasharray', dash(50 - f.strain * 50, f.strain * 100));
    put('flow', 'strokeDasharray', dash(50, f.flow * 35));
    $('fight').classList.toggle('full', f.flow > .97);
    put('stamina', 'transform', `scaleX(${f.stamina.toFixed(3)})`);
    text('distance', `${f.dist.toFixed(1)}m`);
  }

  // ---- 알림 ----
  function toast(value, kind) {
    const t = el('div', kind || '', value), box = $('toasts');
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => {
      t.classList.add('gone');
      setTimeout(() => t.remove(), 220);
    }, 3000);
  }

  let levelTimer;
  function levelUp(level, unlocks = []) {
    const news = unlocks.slice(0, 4), more = unlocks.length - news.length;
    $('levelUp').replaceChildren(
      with_(el('p', 'level-no'), el('small', '', '레벨'), el('b', '', String(level))),
      with_(el('div'), el('strong', '', '레벨이 올랐어'), with_(el('ul'), ...news.map(n => el('li', '', n)), more > 0 && el('li', '', `그리고 ${more}가지 더`))));
    show('levelUp', false);
    void $('levelUp').offsetWidth;
    show('levelUp', true);
    $('hud').classList.add('leveling');
    clearTimeout(levelTimer);
    levelTimer = setTimeout(() => { show('levelUp', false); $('hud').classList.remove('leveling'); }, 3600 + news.length * 700);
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
  function change() {
    while (jobs.length) {
      const job = jobs.shift();
      try { job.done(job.fn()); } catch (e) { job.fail(e); }
    }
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
    const big = [1, 2, 5, 10, 20, 50, 100].find(n => top / n <= (document.body.classList.contains('compact') ? 5 : 8)) || 200, small = big / 5, x = n => ((from + n * per) * 1000).toFixed(1);
    let ticks = '', marks = '';
    for (let i = 0; from + i * small * per <= .995; i++) {
      const n = i * small, main = i % 5 === 0;
      ticks += `M${x(n)} 0v${main ? 14 : 8}`;
      if (main && from + n * per < .97) marks += `<span style="left:${((from + n * per) * 100).toFixed(2)}%">${n}</span>`;
    }
    return `<svg viewBox="0 0 1000 14" preserveAspectRatio="none" aria-hidden="true"><path d="${ticks}"/></svg>${marks}<i class="edge" style="--from:${(from * 100).toFixed(2)}%;--to:${(to * 100).toFixed(2)}%"></i>`;
  }

  function card(fish, r, perfect, news = []) {
    const box = $('catch'), tier = DATA.rarity[fish.rarity], size = DATA.grades[r.grade || 0], grand = !fish.junk && (fish.shiny || r.grade >= 4 || fish.rarity >= 5);
    box.style.setProperty('--tier', tier.color);
    box.className = ['hidden', fish.junk ? 'junk' : `tier${fish.rarity}`, grand && 'grand', fish.shiny && 'shiny'].filter(Boolean).join(' ');
    text('catchRarity', fish.junk ? '건져 올렸다' : tier.name);
    text('catchName', fish.junk ? fish.name : `${fish.shiny ? '반짝이 ' : ''}${fish.name}`);
    const thing = fish.junk ? DATA.junk.find(j => j.name === fish.name) : Progress.kindOf(fish.name);
    const span = FishArt.draw($('catchFish'), thing, false, { shiny: fish.shiny, fill: .88 });
    $('catchRuler').innerHTML = fish.junk ? '' : ruler(span, fish.cm);
    const seal = !fish.junk && r.grade >= 3; // 월척부터 낙관을 찍는다
    show('catchSeal', seal);
    if (seal) text('catchSeal', size.name);
    const tags = [r.first && '처음 잡은 종', r.best && '최고 기록', perfect && !fish.junk && '완벽한 챔질', !fish.junk && !seal && `크기 ${size.name}`].filter(Boolean);
    $('catchTags').replaceChildren(...tags.map(t => el('span', t.startsWith('크기') ? 'plain' : '', t)));
    $('catchReward').replaceChildren(...(fish.junk || !r.worth ? [el('i', 'coin'), el('b', '', `+${won(r.coins)} 코인`)] : [el('i', 'coin'), el('b', '', won(r.worth)), el('span', '', '살림망에 넣음')]), r.xp ? el('span', 'xp-gain', `+${r.xp} XP`) : '');
    $('catchNews').replaceChildren(...news.map(n => el('li', '', n)));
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
    catchTimer = setTimeout(hideCard, grand || fish.rarity >= 4 || news.length ? 5600 : 3800);
    // 카드에 안 가리는 가운데 (물고기를 세울 자리. 화면 가운데가 0, 위·오른쪽이 1)
    const b = box.getBoundingClientRect();
    return { x: 0, y: 1 - (Math.max(90, b.top) / 2 + 12) / innerHeight * 2 };
  }
  function count(cm) {
    cancelAnimationFrame(cmRoll);
    if (!cm || still.matches || document.hidden) return text('catchCm', cm ? `${cm}cm` : '');
    const start = performance.now();
    (function roll(now) {
      const k = Math.min(1, Math.max(0, now - start - 120) / 620);
      text('catchCm', `${Math.round(cm * (1 - Math.pow(1 - k, 3)))}cm`);
      if (k < 1) cmRoll = requestAnimationFrame(roll);
    })(start);
  }
  function hideCard() {
    clearTimeout(catchTimer);
    show('catch', false);
    $('hud').classList.remove('carding');
  }

  // ---- 창에서 함께 쓰는 것 ----
  const heading = (t, side) => with_(el('h3', '', t), side && el('small', '', side));
  const lead = t => el('p', 'lead', t);
  const pct = n => `${n > 0 ? '+' : ''}${Math.round(n * 100)}%`;
  const STATS = {
    rod: [['power', '힘', n => Math.round(n * 100)], ['cast', '비거리', n => Math.round(n * 100)], ['luck', '행운', pct]],
    reel: [['speed', '감기', n => Math.round(n * 100)], ['drag', '버팀', n => Math.round(n * 100)]]
  };
  // 관리자 낚싯대는 관리자에게만, 막대의 끝을 정할 때도 뺀다
  const LISTS = { rod: DATA.rods.filter(r => !r.adminOnly), reel: DATA.reels, bait: DATA.baits, hat: DATA.hats, float: DATA.floats };
  const stock = (kind, admin) => (kind === 'rod' && admin ? DATA.rods : LISTS[kind]);
  const gifts = x => [x.haul > 1 && `감기 ×${x.haul}`, ...(x.boost ? Boost.label(x.boost).split(' · ') : [])].filter(Boolean);
  const KINDS = { rod: '낚싯대', reel: '릴', bait: '미끼', hat: '모자', float: '찌' };
  const best = Object.fromEntries(Object.entries(STATS).map(([kind, rows]) => [kind,
    Object.fromEntries(rows.map(([k]) => [k, Math.max(...LISTS[kind].map(x => Progress.stats(kind, x.id, Progress.MAX_PLUS)[k]))]))]));

  // 능력치 한 줄: 막대(지금 + 다음), 숫자
  function statRow(kind, [key, label, fmt], now, next) {
    const top = best[kind][key], up = next !== undefined && next !== now;
    return with_(el('div', 'stat'), el('span', '', label),
      with_(el('span', 'bar'), up && wide(el('u', 'more'), Math.max(now, next) / top), wide(el('u'), Math.min(now, up ? next : now) / top)),
      with_(el('b', '', String(fmt(now))), up && el('em', next > now ? '' : 'less', String(fmt(next)))));
  }

  // 미끼가 무엇에 좋은지
  function baitTraits(x) {
    const rare = (x.boost[3] + x.boost[4] + x.boost[5]) / 3;
    return [x.wait < 1 && `입질 ${Math.round((1 / x.wait - 1) * 100)}% 빠름`, rare > 1.05 && `희귀 이상 ×${(Math.round(rare * 10) / 10)}`, x.big && `큰 놈 +${Math.round(x.big * 100)}%`, x.shiny && `반짝이 ×${x.shiny}`].filter(Boolean);
  }

  // ---- 도감 ----
  const WHEN = { night: '밤', day: '낮', dawn: '새벽', dusk: '해 질 녘' };
  const SKY = { rain: '비 올 때', clear: '맑을 때', cloudy: '흐릴 때', fog: '안개 낄 때' };
  const habits = (k, p) => [k.when && WHEN[k.when], k.weather && (p.snow && k.weather === 'rain' ? '눈 올 때' : SKY[k.weather]), k.far && '멀리 던지기', k.lv && `Lv.${k.lv}부터`].filter(Boolean);
  let dexPlace = 'all', dexPick = '';

  function dexPage({ save }) {
    const total = DATA.all.length, have = DATA.all.filter(k => save.dex[k.name]).length;
    const chip = (id, name, got, all) => mark(button('', () => { dexPlace = id; dexPick = ''; redraw(); }, dexPlace === id ? 'selected' : ''), { place: id, key: 'chip' + id });
    const chips = [['all', '전체', have, total], ...DATA.places.map(p => [p.id, p.name, DATA.fish[p.id].filter(k => save.dex[k.name]).length, DATA.fish[p.id].length])]
      .map(c => with_(chip(...c), el('span', '', c[1]), el('small', '', `${c[2]}/${c[3]}`)));
    const places = DATA.places.filter(p => dexPlace === 'all' || dexPlace === p.id);
    const first = places.flatMap(p => DATA.fish[p.id]), pick = first.find(k => k.name === dexPick) || first.find(k => save.dex[k.name]) || first[0];
    const list = with_(el('div', 'dex-list'), ...places.flatMap(p => [
      dexPlace === 'all' && mark(heading(p.name, `${DATA.fish[p.id].filter(k => save.dex[k.name]).length}/${DATA.fish[p.id].length}`), { key: 'h' + p.id }),
      with_(mark(el('div', 'grid'), { key: 'g' + p.id }), ...DATA.fish[p.id].map(k => {
        const got = save.dex[k.name], tier = DATA.rarity[k.rarity];
        const c = button('', () => { dexPick = dexPick === k.name && narrow() ? '' : k.name; redraw(); }, ['fish', !got && 'unknown', (narrow() ? k.name === dexPick : k === pick) && 'selected'].filter(Boolean).join(' '));
        mark(c, { key: 'fish' + k.name });
        c.style.setProperty('--tier', tier.color);
        return with_(c, fishArt(k, { dark: !got, shiny: got && got.shiny }), got && got.shiny && icon('star'), el('strong', '', got ? k.name : '???'),
          el('i', '', tier.name), el('small', '', got ? `${got.count}마리, 최대 ${got.maxCm}cm` : habits(k, p).join(', ') || '아직 못 만남'));
      }))
    ]).filter(Boolean));
    return [
      with_(el('div', 'chips dex-chips'), ...chips),
      with_(el('div', 'dex'), list, dexDetail(pick, save))
    ];
  }
  const narrow = () => $('panelBody').clientWidth < 620;

  function dexDetail(k, save) {
    const p = DATA.places.find(x => DATA.fish[x.id].includes(k)), got = save.dex[k.name], tier = DATA.rarity[k.rarity], style = DATA.styles[k.style];
    const box = with_(el('aside', dexPick ? 'dex-detail picked' : 'dex-detail'), fishArt(k, { dark: !got, shiny: got && got.shiny, w: 520, h: 230 }));
    box.style.setProperty('--tier', tier.color);
    const row = (a, b) => with_(el('div'), el('dt', '', a), el('dd', '', b));
    box.append(with_(el('div', 'detail-text'), with_(el('p', 'rarity'), el('b', '', tier.name), el('span', '', p.name)), el('h4', '', got ? k.name : '아직 못 만난 물고기')));
    if (got) {
      // 잡힐 수 있는 크기 가운데 내 기록이 어디쯤인지
      const at = Math.max(0, Math.min(1, (got.maxCm - k.minCm) / (k.maxCm - k.minCm))), scale = el('div', 'scale');
      scale.style.setProperty('--at', at * 100 + '%');
      box.append(with_(el('div', 'size'), with_(scale, el('b', '', `${got.maxCm}cm`)), with_(el('p'), el('span', '', `${k.minCm}cm`), el('em', '', `내 기록은 ${DATA.grades[DATA.gradeOf(k.name, got.maxCm)].name} 크기`), el('span', '', `${k.maxCm}cm`))));
    }
    const when = habits(k, p);
    box.append(with_(el('dl'), row('나오는 때', when.length ? when.join(', ') : '언제나'), got && row('잡은 수', `${got.count}마리`), got && style && row(style.name, style.tip), got && got.shiny && row('반짝이', '낚은 적 있음')));
    return box;
  }

  // ---- 살림망 ----
  function bagPage({ save, market, onSell, onLock }) {
    const free = save.bag.filter(b => !b.lock), sum = free.reduce((n, b) => n + Progress.price(b, market), 0), sale = market && DATA.places.find(p => p.id === market.place);
    const all = mark(with_(button('', () => onSell('all'), 'buy'), el('span', '', '모두 팔기'), el('i', 'coin'), el('b', '', won(sum))), { sell: 'all' });
    const head = with_(el('div', 'bag-head'),
      with_(el('div'), with_(el('p', 'bag-count'), el('b', '', String(save.bag.length)), ` / ${Progress.BAG_MAX}마리`), with_(el('span', 'bar'), wide(el('u', save.bag.length >= Progress.BAG_MAX ? 'full' : ''), save.bag.length / Progress.BAG_MAX))),
      sale && with_(el('p', 'sale'), icon('market'), `오늘 시세: ${sale.name} 고기 +${Math.round((market.rate - 1) * 100)}%`), all);
    if (!save.bag.length) return [head, with_(el('div', 'empty'), icon('bag'), el('strong', '', '살림망이 비었어'), lead('낚은 물고기가 여기 담겨. 모아 뒀다가 시세 좋은 날 팔아 봐.'))];
    // 네 자리부터는 '팔기' 를 빼야 값이 단추에 다 들어간다
    const slots = save.bag.slice().reverse().map(b => {
      const tier = DATA.rarity[b.rarity], up = market && market.place === b.place, big = b.grade >= 3;
      const s = mark(el('div', ['slot', b.lock && 'locked', b.shiny && 'shiny'].filter(Boolean).join(' ')), { key: 'bag' + b.u });
      s.style.setProperty('--tier', tier.color);
      const keep = mark(button('', () => onLock(b.u), 'round'), { lock: b.u });
      keep.append(icon(b.lock ? 'lock' : 'unlock'));
      keep.setAttribute('aria-label', b.lock ? '잠금 풀기' : '잠그기');
      keep.title = b.lock ? '잠금 풀기' : '잠그면 모두 팔기에서 빠져';
      return with_(s, fishArt(Progress.kindOf(b.name), { shiny: b.shiny }), with_(el('p'), el('strong', '', b.name), el('span', big ? 'grade big' : 'grade', DATA.grades[b.grade].name)),
        el('small', '', `${b.shiny ? '반짝이 ' : ''}${tier.name}, ${b.cm}cm`),
        with_(el('div', 'slot-act'), keep, mark(with_(button('', () => onSell(b.u), up ? 'up' : ''), el('i', 'coin'), el('b', '', won(Progress.price(b, market))), Progress.price(b, market) < 1000 && el('span', '', '팔기')), { sell: b.u })));
    });
    for (let i = save.bag.length; i < Progress.BAG_MAX; i++) slots.push(mark(el('div', 'slot blank'), { key: 'blank' + i }));
    return [head, with_(el('div', 'slots'), ...slots)];
  }

  // ---- 장비 ----
  // 내 모습. 상점에서는 모자를 미리 써 볼 수 있다
  let tryHat = '';
  const wearing = look => ({ ...look, hat: tryHat || look.hat });
  const hatName = id => DATA.hats.find(h => h.id === id).name;
  function mirror(look, tip) {
    return with_(mark(el('section', 'me'), { key: 'me' }), el('canvas'), with_(el('div'), el('strong', '', '내 모습'), el('b', '', (tryHat && tryHat !== look.hat ? '입어 보는 중: ' : '') + hatName(wearing(look).hat)), el('small', '', tip)));
  }
  function reflect() {
    const c = $('panelBody').querySelector('.me canvas');
    if (c && given.look) Portrait.show(c, wearing(given.look));
  }
  function tryOn(id) {
    if (tryHat === id || openTab !== 'shop') return;
    tryHat = id;
    const b = $('panelBody').querySelector('.me b');
    if (b) b.textContent = (id && id !== given.look.hat ? '입어 보는 중: ' : '') + hatName(wearing(given.look).hat);
    reflect();
  }

  function gearPage({ save, onBuy, onUpgrade, admin, free, look }) {
    const now = Progress.gear(save, !!admin);
    const forge = kind => {
      const g = now[kind], item = DATA[kind + 's'].find(x => x.id === g.id), cost = Progress.upgradeCost(kind, g.id, g.plus), next = cost === null ? null : Progress.stats(kind, g.id, g.plus + 1);
      const go = mark(button('', () => onUpgrade(kind, g.id), 'buy' + (cost !== null && !free && save.coins < cost ? ' poor' : '')), { upgrade: kind });
      if (cost === null) { go.disabled = true; go.append(el('span', '', item.forge ? '끝까지 강화했어' : '더 강해질 데가 없어')); }
      else go.append(icon('up'), el('span', '', '강화'), el('i', 'coin'), el('b', '', won(cost)));
      const perks = [5, Progress.MAX_PLUS].map(n => [n, Progress.perk(kind, n)]).filter(p => p[1]);
      return with_(mark(el('section', 'forge'), { key: 'forge' + kind }),
        with_(el('div', 'forge-top'), art(FishArt.item(kind, item)), with_(el('div'), el('small', '', KINDS[kind]), with_(el('strong', '', g.name), el('b', 'plus', g.plus ? `+${g.plus}` : '')),
          with_(el('span', 'pips'), ...Array.from({ length: Progress.MAX_PLUS }, (_, i) => el('i', [i < g.plus && 'on', (i + 1) % 5 === 0 && 'key'].filter(Boolean).join(' ')))))),
        ...STATS[kind].map(s => statRow(kind, s, g[s[0]], next ? next[s[0]] : undefined)),
        gifts(item).length ? with_(el('p', 'traits'), ...gifts(item).map(t => el('span', '', t))) : null,
        with_(el('ul', 'perks'), ...perks.map(([n, t]) => with_(el('li', g.plus >= n ? 'on' : ''), el('b', '', `+${n}`), el('span', '', t)))), go);
    };
    const owned = kind => with_(mark(el('div', 'owned'), { key: 'own' + kind }), el('h4', '', KINDS[kind]), with_(el('div', 'tiles'), ...stock(kind, admin).filter(x => save.own[kind].includes(x.id)).map(x => {
      const used = save.use[kind] === x.id, plus = STATS[kind] ? Progress.plusOf(save, kind, x.id) : 0;
      const b = mark(button('', () => onBuy(kind, x.id), used ? 'tile on' : 'tile'), { item: `${kind}:${x.id}`, key: `${kind}:${x.id}` });
      b.setAttribute('aria-pressed', used);
      return with_(b, art(FishArt.item(kind, x)), el('span', '', x.name + (plus ? ` +${plus}` : '')), el('small', '', used ? '쓰는 중' : kind === 'bait' ? baitTraits(x)[0] || '무난함' : '바꾸기'));
    })));
    return [mirror(look, '남들에게 이렇게 보여. 끌면 돌아가'), with_(el('div', 'forges'), forge('rod'), forge('reel')), heading('가진 것 바꾸기'), ...Object.keys(KINDS).map(owned)];
  }

  // ---- 상점 ----
  // 부적마다 다른 물건
  const CHARM_ART = {
    luck: '<path d="M32 34c-2 10-1 17-6 25" stroke="#2f7a3c" stroke-width="3.6"/><path d="M32 31C22 33 12 28 14 20c2-6 9-6 12-1-2-7 2-13 7-12 7 1 7 9 1 14 6-3 14-2 15 4 1 7-9 9-17 6z" fill="#3f9d52"/><path d="M32 31c-7 0-13-3-14-8M32 31c0-7-1-13 1-19M32 31c5-1 10-3 13-7" stroke="#8fdc98" stroke-width="2"/><path d="M33 33c6 1 12 6 9 12-3 4-9 2-9-3 0-3 0-6 0-9z" fill="#358846"/>',
    bell: '<path d="M32 6v6" stroke="#8a6420" stroke-width="4"/><path d="M14 46c5-5 5-10 5-18 0-10 6-16 13-16s13 6 13 16c0 8 0 13 5 18z" fill="#e6b23c"/><path d="M19 46c4-6 5-11 5-18 0-8 3-13 8-16-7 0-13 6-13 16 0 8 0 13-5 18z" fill="#ffe08a"/><path d="M12 46h40" stroke="#a8741a" stroke-width="5"/><circle cx="32" cy="54" r="5" fill="#a8741a"/><path d="M52 14c4 4 6 9 6 14M12 14c-4 4-6 9-6 14" stroke="#ffe9b0" stroke-width="2.4"/>',
    giant: '<path d="M24 20a8 8 0 1 1 16 0" stroke="#8a97a3" stroke-width="5"/><path d="M18 22h28l9 32H9z" fill="#5d6a76"/><path d="M18 22h9l-6 32H9z" fill="#8f9ca8"/><path d="M9 54h46" stroke="#3c4650" stroke-width="4"/><path d="M27 33l5-5v18M27 46h10" stroke="#e8eef2" stroke-width="3"/>',
    book: '<path d="M10 14c8-4 16-3 22 2v40c-6-5-14-6-22-2z" fill="#7a55b0"/><path d="M54 14c-8-4-16-3-22 2v40c6-5 14-6 22-2z" fill="#5a3d8c"/><path d="M13 13c7-3 14-2 19 2v36c-5-4-12-5-19-2zM51 13c-7-3-14-2-19 2v36c5-4 12-5 19-2z" fill="#f4ead2"/><path d="M17 21c4-1 8 0 11 1M17 28c4-1 8 0 11 1M17 35c4-1 8 0 11 1" stroke="#a08f72" stroke-width="2"/><path d="M36 30c4-7 9-7 12-2-3 5-8 5-12 2zM36 30l-1-3M36 30l-1 3" fill="#5f9fc4" stroke="#38718f" stroke-width="1.6"/>',
    incense: '<path d="M27 17c-5-5 5-7 0-13M37 17c-5-5 5-7 0-13" stroke="#dfe6ea" stroke-opacity=".7" stroke-width="2.6"/><path d="M18 27c2-6 8-9 14-9s12 3 14 9z" fill="#ffe08a"/><path d="M11 30h42c0 12-8 20-21 20S11 42 11 30z" fill="#c98f24"/><path d="M16 32c2 10 8 15 16 16-13 0-20-7-21-18z" fill="#f3c14a"/><path d="M9 29h46" stroke="#8a5c14" stroke-width="5"/><path d="M20 48l-4 10M44 48l4 10M32 50v7" stroke="#8a5c14" stroke-width="4.4"/><circle cx="32" cy="39" r="4.500" fill="#8a5c14"/>',
    stardust: '<path d="M26 6h12v12l9 14c5 10-1 25-15 25S12 42 17 32l9-14z" fill="#cfe0ff" fill-opacity=".25" stroke="#cfdcf6" stroke-width="2.4"/><path d="M25 5h14v7H25z" fill="#a8743c"/><path d="M17 36c8-5 20 4 30-1 3 10-3 21-15 21S13 46 17 36z" fill="#4a62c0"/><path d="M32 38l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#ffe9a0"/><circle cx="23" cy="44" r="1.800" fill="#fff"/><circle cx="42" cy="42" r="1.600" fill="#fff"/><circle cx="33" cy="26" r="1.600" fill="#fff"/>',
    storm: '<path d="M16 34C6 33 6 20 16 19c1-10 16-13 21-5 9-3 17 4 14 11 6 3 3 9-3 9z" fill="#5f8b9c"/><path d="M16 34C6 33 6 20 16 19c1-6 6-9 12-9-6 3-8 8-8 13-7 0-8 7-4 11z" fill="#a9cbd6"/><path d="M34 30L23 45h8l-4 14 15-19h-8l5-10z" fill="#ffd64a"/><path d="M16 42l-3 7M48 42l-3 7" stroke="#6cc4ea" stroke-width="3"/>',
    dragon: '<path d="M32 6c13 6 20 16 18 30-2 13-10 21-18 22-8-1-16-9-18-22C12 22 19 12 32 6z" fill="#8f1f30"/><path d="M32 6c-9 8-12 18-10 30 1 10 5 17 10 22-8-1-16-9-18-22C12 22 19 12 32 6z" fill="#d8495a"/><path d="M20 28c4-4 8-4 12 0 4-4 8-4 12 0M18 38c5-4 9-4 14 0 5-4 9-4 14 0M22 48c4-3 7-3 10 0 3-3 6-3 10 0M25 19c2-3 5-3 7 0 2-3 5-3 7 0" stroke="#ffb45a" stroke-width="2.4"/>'
  };
  const charmArt = c => art(`<svg class="item-art" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CHARM_ART[c.id] || CHARM_ART.luck}</svg>`);
  function shopPage({ save, onBuy, admin, free, charms, onCharm, look }) {
    const level = admin ? Infinity : Progress.level(save.xp).level, out = [];
    out.push(mark(heading('부적', '10분 동안, 또 사면 시간이 늘어나'), { key: 'hcharm' }));
    out.push(with_(mark(el('div', 'goods'), { key: 'goodscharm' }), ...DATA.charms.map(c => {
      const left = Math.ceil(((charms[c.id] || 0) - Date.now()) / 60000), b = mark(button('', () => onCharm(c.id), !free && save.coins < c.price ? 'buy poor' : 'buy'), { charm: c.id });
      b.append(el('i', 'coin'), el('b', '', won(c.price)));
      return with_(mark(el('div', left > 0 ? 'good used' : 'good'), { key: 'charm:' + c.id }), charmArt(c),
        with_(el('div', 'good-text'), el('strong', '', c.name), el('small', '', c.desc), left > 0 && with_(el('p', 'traits'), el('span', '', `${left}분 남음`))), b);
    })));
    for (const kind of Object.keys(KINDS)) {
      const mine = LISTS[kind].filter(x => save.own[kind].includes(x.id)).length;
      out.push(mark(heading(KINDS[kind] + (kind === 'hat' ? ' (다른 사람에게 보여)' : ''), `${mine}/${LISTS[kind].length}`), { key: 'h' + kind }));
      if (kind === 'hat') out.push(mirror(look, '모자 그림에 마우스를 올리거나 누르면 써 볼 수 있어. 끌면 돌아가'));
      out.push(with_(mark(el('div', STATS[kind] ? 'goods big' : kind === 'bait' ? 'goods' : 'goods small'), { key: 'goods' + kind }), ...stock(kind, admin).map(x => {
        const own = save.own[kind].includes(x.id), used = save.use[kind] === x.id, locked = !own && level < (x.lv || 1), poor = !own && !locked && !free && save.coins < x.price;
        const b = mark(button('', () => onBuy(kind, x.id), used ? 'on' : own ? '' : locked ? 'lock' : poor ? 'buy poor' : 'buy'), { item: `${kind}:${x.id}` });
        if (used) { b.disabled = true; b.append(icon('check'), el('span', '', '쓰는 중')); }
        else if (own) b.append(el('span', '', '바꾸기'));
        else if (locked) b.append(icon('lock'), el('span', '', `Lv.${x.lv}부터`));
        else b.append(el('i', 'coin'), el('b', '', won(x.price)));
        const body = with_(el('div', 'good-text'), el('strong', '', x.name), x.desc && el('small', '', x.desc));
        if (STATS[kind]) {
          const cur = Progress.gear(save, !!admin)[kind], plus = Progress.plusOf(save, kind, x.id), it = Progress.stats(kind, x.id, plus);
          for (const [key, label, fmt] of STATS[kind]) {
            const gap = used ? 0 : Math.round((it[key] - cur[key]) * 100);
            body.append(with_(el('p', 'cmp'), el('span', '', label), el('b', '', String(fmt(it[key]))), gap ? el('em', gap > 0 ? 'more' : 'less', `${gap > 0 ? '+' : ''}${gap}`) : null));
          }
        }
        const traits = kind === 'bait' ? baitTraits(x) : gifts(x);
        if (traits.length) body.append(with_(el('p', 'traits'), ...traits.map(t => el('span', '', t))));
        const card = with_(mark(el('div', ['good', used && 'used', locked && 'locked'].filter(Boolean).join(' ')), { key: `${kind}:${x.id}` }), art(FishArt.item(kind, x)), body, b);
        if (kind === 'hat') { card.onpointerenter = () => tryOn(x.id); card.onclick = () => tryOn(x.id); }
        return card;
      })));
    }
    return out;
  }

  // ---- 과제 · 업적 ----
  function questPage({ save }) {
    return [
      heading('오늘의 과제'),
      with_(el('div', 'quests'), ...save.quests.map(q => with_(mark(el('div', 'quest'), { key: q.type }), el('strong', '', Progress.questText(q)),
        with_(el('em'), el('i', 'coin'), won(q.reward)), with_(el('span', 'bar'), wide(el('u'), q.have / q.need)), el('small', '', `${Math.min(q.have, q.need)}/${q.need}`)))),
      heading('업적', `${save.ach.length}/${DATA.achievements.length}`),
      with_(el('div', 'feats'), ...DATA.achievements.map(a => {
        const done = save.ach.includes(a.id);
        return with_(el('div', done ? 'feat done' : 'feat'), with_(el('s'), icon(done ? 'check' : 'star')), with_(el('span'), el('strong', '', a.name), el('small', '', a.desc)), with_(el('em'), el('i', 'coin'), won(a.reward)));
      }))
    ];
  }

  // ---- 랭킹 ----
  function rankPage({ save, contest, board, best: top, surprise }) {
    const list = (entries, none) => (entries.length
      ? with_(el('ol'), ...entries.map(e => with_(el('li', e.mine ? 'mine' : ''), el('span', '', e.nick), el('small', '', e.fish), el('b', '', `${e.cm}cm`))))
      : lead(none));
    const s = save.stats, stat = (label, n) => with_(el('div'), el('dt', '', label), el('dd', '', n));
    const luck = surprise && root.Boost && Boost.label(surprise);
    return [
      with_(el('section', contest.active ? 'contest on' : 'contest'), icon('rank'),
        with_(el('div'), el('strong', '', contest.active ? '대어 대회 진행 중' : '다음 대어 대회'), el('small', '', contest.active ? '가장 큰 물고기를 낚은 사람이 300 코인' : '10분마다 3분 동안 열려. 1등은 300 코인')), el('b', '', clock(contest.left))),
      luck && with_(el('section', surprise.active ? 'contest on' : 'contest'), icon('gift'),
        with_(el('div'), el('strong', '', surprise.active ? '깜짝 이벤트 진행 중' : '다음 깜짝 이벤트'), el('small', '', `${luck}, 5분 동안`)), el('b', '', clock(surprise.left))),
      with_(el('div', 'boards'),
        with_(el('div'), heading('이번 대회 순위'), list(board, contest.active ? '아직 기록이 없어. 지금 낚으면 1등!' : '대회가 열리면 여기에 순위가 떠.')),
        with_(el('div'), heading('이 낚시터 최대어'), list(top, '접속한 동안 낚은 것 가운데 제일 큰 것이 남아.'))),
      heading('내 기록'),
      with_(el('dl', 'mine-stats'), stat('낚은 물고기', `${won(s.total)}마리`), stat('월척 이상', `${won(s.big || 0)}마리`), stat('반짝이', `${won(s.shiny || 0)}마리`), stat('완벽한 챔질', `${won(s.perfect)}번`),
        stat('받아넘긴 점프', `${won(s.dodge || 0)}번`), stat('판 물고기', `${won(s.sold || 0)}마리`), stat('번 코인', won(s.earned)), stat('대회 우승', `${won(s.wins)}번`))
    ];
  }

  // ---- 설정 · 관리자가 함께 쓰는 칸 ----
  const line = (label, ...kids) => with_(el('div', 'setting'), el('span', '', label), ...kids);
  const seg = (options, now, pick, name) => with_(el('div', 'seg'), ...options.map(([value, label]) => {
    const b = button(label, () => pick(value), value === now ? 'selected' : '');
    b.setAttribute('aria-pressed', value === now);
    return name ? mark(b, name(value)) : b;
  }));
  function choose(id, options, now, pick) {
    const box = el('select'), option = ([value, name]) => { const o = el('option', '', name); o.value = value; return o; };
    box.id = id;
    box.append(...options.map(o => { if (!Array.isArray(o[1])) return option(o); const g = el('optgroup'); g.label = o[0]; g.append(...o[1].map(option)); return g; }));
    box.value = now;
    box.onchange = e => { const { value } = e.currentTarget; e.currentTarget.blur(); pick(value); };
    return box;
  }
  const allFish = first => [['', first], ...DATA.places.map(p => [p.name, DATA.fish[p.id].map(k => [k.name, `${k.name} (${DATA.rarity[k.rarity].name})`])])];

  // 글 한 줄 + 단추들. acts: [[이름, 누르면], ...] Enter 는 첫 단추
  function entry(id, hint, acts, key) {
    const input = el('input'), form = el('form', 'code');
    Object.assign(input, { id, placeholder: hint, maxLength: 200, autocomplete: 'off', value: key ? draft[key] : '' });
    input.oninput = e => { e.target.sent = false; if (key) draft[key] = e.target.value; };
    // 다시 그려도 살아남는 것은 화면에 있는 입력칸이다. 그쪽을 읽는다
    const run = act => {
      const live = $(id), value = live.value.trim();
      if (!value) return;
      live.sent = !key; // 받아들여져서 다시 그려지면 비우고, 틀렸으면 글이 남는다
      act(value, live);
    };
    form.append(input, ...acts.map(([name, act]) => button(name, () => run(act))));
    form.onsubmit = e => { e.preventDefault(); run(acts[0][1]); };
    return form;
  }

  const KEYGUIDE = [['WASD', '걷기'], ['마우스', '둘러보기'], ['클릭', '꾹 눌렀다 놓으면 던지기'], ['A D', '달아나는 반대쪽으로 버티기'], ['Q', '마우스 풀기'], ['Enter', '채팅'], ['1~5', '감정표현'],
    ['B', '도감'], ['V', '살림망'], ['G', '장비'], ['N', '상점'], ['J', '과제'], ['L', '랭킹'], ['M', '지도'], ['Esc', '창 닫기']];
  const TOUCHGUIDE = [['왼쪽 조이스틱', '걷기, 버티기'], ['화면 끌기', '둘러보기'], ['던지기', '꾹 눌렀다 놓기'], ['챔질', '찌가 쑥 들어가면 누르기'], ['감기', '누르면 감고, 놓으면 풀기']];

  function settingsPage(data) {
    const { settings, onSet } = data;
    const choice = (label, key, options) => line(label, seg(options, settings[key], v => onSet(key, v), v => ({ set: `${key}:${v}` })));
    const slider = (label, key, min, max, step, show) => {
      const input = el('input'), out = el('b', 'amount', show(settings[key]));
      Object.assign(input, { type: 'range', min, max, step, value: settings[key] });
      input.setAttribute('aria-label', label);
      input.dataset.key = 'slide' + key;
      input.oninput = e => { e.target.nextElementSibling.textContent = show(Number(e.target.value)); onSet(key, Number(e.target.value), true); };
      return line(label, with_(el('div', 'slide'), input, out));
    };
    const onOff = [[true, '켜기'], [false, '끄기']], touch = document.body.classList.contains('touch');
    return [
      with_(el('div', 'settings'),
        data.account && line('계정', with_(el('div', 'who'), el('b', '', data.account), button('로그아웃', data.onLogout))),
        choice('조작법', 'control', [['auto', '자동'], ['pc', 'PC'], ['touch', '모바일']]),
        choice('그래픽', 'quality', [['auto', '자동'], ['best', '최고'], ['high', '높음'], ['low', '낮음']]),
        slider('소리 크기', 'volume', 0, 1, .05, n => `${Math.round(n * 100)}%`),
        choice('음악', 'music', onOff),
        choice('배경음', 'ambient', onOff),
        slider('마우스·터치 감도', 'sens', .4, 2.2, .1, n => `×${n.toFixed(1)}`),
        ...(data.admin ? [
          line('무한 코인', seg(onOff, data.free, on => { if (on !== data.free) data.onFree(); }, v => ({ admin: 'set-free:' + v }))),
          line('무한 레벨', seg(onOff, data.god.endless, on => data.onGod('endless', on), v => ({ admin: 'set-endless:' + v }))),
          line('신 모드', seg(onOff, data.god.all, on => { if (on !== data.god.all) data.onGodMode(); }, v => ({ admin: 'set-god:' + v })))
        ] : []),
        data.admin
          ? line('관리자', with_(el('div', 'code'), button('관리자 창 열기', () => data.onOpen('admin'))))
          : line('코드 입력', entry('codeLine', '코드', [['확인', data.onCode]]))),
      heading('조작'),
      with_(el('dl', 'keys'), ...(touch ? TOUCHGUIDE : KEYGUIDE).map(([k, v]) => with_(el('div'), with_(el('dt'), ...(touch ? [el('kbd', '', k)] : k.split(' ').map(x => el('kbd', '', x)))), el('dd', '', v))))
    ];
  }

  // ---- 관리자 ----
  // 다시 그려도 고르던 것과 쓰던 글이 남게 여기 둔다
  const draft = { voice: '', rod: 'galaxy', fish: '', place: 'sea', luck: 5, coin: 1, xp: 1, bite: 1, big: 1, shiny: 1, m: 10, minutes: 10, notice: '', gift: '10000' };
  const PRESETS = [['행운 폭발', { luck: 5 }], ['황금 어장', { coin: 3 }], ['경험치 잔치', { xp: 3 }], ['입질 폭풍', { bite: 3 }], ['대물의 날', { big: 5 }], ['별 헤는 밤', { shiny: 10 }], ['전부 다', { luck: 5, coin: 3, xp: 3, bite: 3, big: 3, shiny: 3 }], ['신의 축복', { luck: 100, coin: 10, xp: 10, bite: 10, big: 10, shiny: 10 }]];

  const SIZES = [[.4, '꼬마'], [1, '보통'], [2.5, '거인'], [6, '산만 한 거인']];

  function adminPage(data) {
    if (!data.admin) return [lead('관리자만 볼 수 있어')];
    const { event, sky, people: crowd = [], save } = data;
    const set = (key, value) => { draft[key] = value; redraw(); };
    const act = (name, id, run, cls) => mark(button(name, run, cls), { admin: id });
    const pick = (options, now, run, id) => seg(options, now, run, v => ({ admin: `${id}:${v}` }));
    const times = list => list.map(n => [n, '×' + n]), rows = (...kids) => with_(el('div', 'settings'), ...kids);
    const running = event ? Boost.label(event) : '', now = { weather: 'auto', time: 'auto', ...(sky && { weather: sky.weather, time: sky.time }) };
    const minutes = [5, 10, 30, 60].map(n => [n, n + '분']), { god } = data;
    const toggle = (name, id, on, run) => line(name, act(on ? '켜짐' : '꺼짐', id, run, on ? 'selected' : ''));
    const setSky = part => { Object.assign(now, part); data.onSky({ weather: now.weather, time: now.time }); }; // 잇달아 눌러도 앞에 고른 것이 남는다
    const chips = (...kids) => with_(el('div', 'chips'), ...kids);
    const amount = () => {
      const n = Number(draft.gift.replace(/[,\s]/g, ''));
      if (Number.isInteger(n) && n >= 1 && n <= Boost.COIN_MAX) return { coin: n };
      toast('선물할 코인을 숫자로 넣어 줘', 'bad');
      return null;
    };
    const gift = (to, what) => { if (what) data.onGift(to, what); };
    const lucky = { luck: 5, m: 10 };
    return [
      heading('신의 힘'),
      chips(act(god.all ? '신 모드 끄기' : '신 모드 한 번에 켜기', 'god', () => data.onGodMode(), god.all ? 'selected' : 'buy'),
        act('장비 전부 해금', 'unlock', () => data.onUnlock()), act('도감 전부 채우기', 'dex', () => data.onDex()), act('과제 바로 끝내기', 'quests', () => data.onQuests()), act('가진 장비 전부 +10', 'forge', () => data.onForge())),
      rows(
        line('바로 낚기', chips(...[1, 10, 100].map(n => act(n + '마리', 'catch:' + n, () => data.onCatch(n))))),
        toggle('무한 레벨', 'endless', god.endless, () => data.onGod('endless', !god.endless)),
        toggle('무한 코인', 'free', data.free, () => data.onFree()),
        toggle('하늘 날기 (보는 쪽으로)', 'fly', god.fly, () => data.onGod('fly', !god.fly)),
        toggle('물 위 걷기', 'water', god.water, () => data.onGod('water', !god.water)),
        toggle('늘 괴물 크기로 낚기', 'giant', god.giant, () => data.onGod('giant', !god.giant)),
        toggle('늘 반짝이로 낚기', 'always-shiny', god.shiny, () => data.onGod('shiny', !god.shiny)),
        toggle('던지면 바로 입질', 'instant', god.instant, () => data.onGod('instant', !god.instant)),
        line('내 몸 크기 (남에게도 보여)', pick(SIZES, god.size, n => data.onGod('size', n), 'size')),
        line('순간이동', chips(...DATA.places.map(p => act(p.name, 'go:' + p.id, () => data.onGo(p.id))))),
        toggle('투명해지기', 'hidden', god.hidden, () => data.onGod('hidden', !god.hidden)),
        toggle('이름 위 왕관', 'crown', data.crown, () => data.onCrown()),
        line('걷는 속도', pick(times([1, 2, 3, 5]), god.speed, n => data.onGod('speed', n), 'speed'))),
      heading('모두에게 보여 주기', '모든 낚시터'),
      chips(...[['fireworks', '불꽃놀이'], ['coins', '코인 비'], ['fish', '물고기 비'], ['hearts', '하트 비'], ['petals', '꽃비'], ['meteor', '유성우'], ['lightning', '번개'], ['quake', '지진']].map(([kind, name]) => act(name, 'show:' + kind, () => data.onShow(kind)))),
      entry('voiceLine', '하늘에서 울릴 말', [['하늘의 목소리', (value, input) => { data.onVoice(value); input.value = draft.voice = ''; }]], 'voice'),
      chips(act('모든 낚시터 사람을 여기로 소환', 'summon-world', () => data.onSummon('', true)), act('모든 낚시터에 코인 선물', 'gift-world', () => { const what = amount(); if (what) data.onGift('', what, true); }),
        act('모든 낚시터에 고른 낚싯대', 'rod-world', () => data.onGift('', { rod: draft.rod }, true))),
      rows(line('다 같이 여행 보내기', with_(el('div', 'code'), choose('sendPlace', DATA.places.map(p => [p.id, p.name]), draft.place, v => { draft.place = v; }), act('모두 보내기', 'send-world', () => data.onSend(draft.place))))),
      heading('이벤트', '모든 낚시터'),
      with_(el('section', running ? 'contest on' : 'contest'), icon('gift'), with_(el('div'), el('strong', '', running ? '이벤트 진행 중' : '꺼져 있어'),
        el('small', '', running || '배수를 고르고 시작을 누르면 모두에게 걸려. 늦게 들어온 사람도 받아.')), running && event.left ? el('b', '', clock(event.left)) : null),
      with_(el('div', 'chips'), ...PRESETS.map(([name, spec], i) => act(name, 'preset:' + i, () => { Object.assign(draft, Boost.none(), spec); redraw(); }))),
      rows(
        line('행운 (희귀 이상)', pick(times([1, 2, 5, 10, 50, 100]), draft.luck, n => set('luck', n), 'luck')),
        line('코인', pick(times([1, 2, 3, 5, 10, 100]), draft.coin, n => set('coin', n), 'coin')),
        line('경험치', pick(times([1, 2, 3, 5, 10, 100]), draft.xp, n => set('xp', n), 'xp')),
        line('입질 속도', pick(times([1, 2, 3, 5, 10]), draft.bite, n => set('bite', n), 'bite')),
        line('큰 물고기', pick(times([1, 2, 3, 5, 10]), draft.big, n => set('big', n), 'big')),
        line('반짝이', pick(times([1, 2, 5, 10, 60]), draft.shiny, n => set('shiny', n), 'shiny')),
        line('시간', pick([[5, '5분'], [10, '10분'], [30, '30분'], [60, '1시간'], [1440, '하루']], draft.m, n => set('m', n), 'm')),
        with_(el('div', 'setting acts'),
          act('이벤트 시작', 'event', () => (Boost.label(draft) ? data.onEvent({ luck: draft.luck, coin: draft.coin, xp: draft.xp, bite: draft.bite, big: draft.big, shiny: draft.shiny, m: draft.m }) : toast('배수를 하나는 골라 줘')), 'buy'),
          running && act('이벤트 끄기', 'event-stop', () => data.onEvent(null)))),
      heading('하늘과 대회', '모든 낚시터'),
      rows(
        line('날씨', pick([['auto', '자동'], ['clear', '맑음'], ['cloudy', '흐림'], ['rain', '비'], ['fog', '안개']], now.weather, weather => setSky({ weather }), 'weather')),
        line('시간대', pick([['auto', '자동'], ['dawn', '새벽'], ['day', '낮'], ['dusk', '노을'], ['night', '밤']], now.time, time => setSky({ time }), 'time')),
        line('번개 대회', act('3분 대회 열기', 'contest', () => data.onContest()))),
      heading('공지'),
      entry('noticeLine', '알릴 말', [
        ['여기만', (value, input) => { data.onNotice(value, false); input.value = draft.notice = ''; }],
        ['모든 낚시터', (value, input) => { data.onNotice(value, true); input.value = draft.notice = ''; }]
      ], 'notice'),
      heading('이 낚시터 사람들', `${crowd.length}명`),
      rows(
        line('선물할 코인', entry('giftLine', '코인', [['모두에게 코인', () => gift('', amount())]], 'gift')),
        line('모두에게', chips(act('행운 ×5 (10분)', 'luck-all', () => gift('', lucky)), act('레벨 +10', 'up-all', () => gift('', { up: 10 })), act('여기로 소환', 'summon-all', () => data.onSummon('')), act('10초 얼리기', 'freeze-all', () => data.onFreeze('')))),
        line('선물할 낚싯대', choose('giftRod', LISTS.rod.map(r => [r.id, r.name]), draft.rod, v => { draft.rod = v; })),
        line('물게 해 줄 물고기 (10분)', with_(el('div', 'code'), choose('giftFish', allFish('고르기'), draft.fish, v => { draft.fish = v; }), act('모두에게', 'fish-all', () => (draft.fish ? gift('', { fish: draft.fish, m: 10 }) : toast('물고기를 먼저 골라 줘'))))),
        line('모두의 몸 크기 (10분)', chips(...SIZES.map(([n, name]) => act(name, 'size-all:' + n, () => data.onSize('', n))))),
        line('말 막기·내보내기 시간', pick(minutes, draft.minutes, n => set('minutes', n), 'minutes'))),
      with_(el('div', 'crowd'), ...(crowd.length ? crowd.map(p => mark(with_(el('div', 'person'), el('strong', '', p.nick), el('small', '', `Lv.${p.level}`), with_(el('div', 'chips'),
        act('코인 주기', 'coin-gift', () => gift(p.id, amount())), act('행운 ×5', 'luck-gift', () => gift(p.id, lucky)),
        act('낚싯대 주기', 'rod-gift', () => gift(p.id, { rod: draft.rod })), act('레벨 +10', 'up-gift', () => gift(p.id, { up: 10 })),
        act('여기로 소환', 'summon', () => data.onSummon(p.id)), act('저 사람에게 가기', 'visit', () => data.onVisit(p.id)), act('10초 얼리기', 'freeze', () => data.onFreeze(p.id)),
        act('고른 물고기 물게', 'fish-gift', () => (draft.fish ? gift(p.id, { fish: draft.fish, m: 10 }) : toast('물고기를 먼저 골라 줘'))), act('거인', 'big', () => data.onSize(p.id, 2.5)), act('꼬마', 'small', () => data.onSize(p.id, .4)), act('원래 크기', 'normal', () => data.onSize(p.id, 1)),
        act(p.muted ? '말 풀기' : '말 막기', 'mute', () => data.onAdmin(p.muted ? 'unmute' : 'mute', p.id, String(draft.minutes))),
        act('내보내기', 'kick', () => data.onAdmin('kick', p.id, String(draft.minutes))))), { person: p.id, key: 'person' + p.id })) : [lead('지금은 나 혼자야')])),
      heading('나'),
      rows(
        line('관리자의 낚싯대', act(save.use.rod === 'admin' ? '들고 있음' : '들기', 'rod', () => data.onBuy('rod', 'admin'), save.use.rod === 'admin' ? 'selected' : '')),
        toggle('자동 낚시', 'robot', data.robot, () => data.onRobot()),
        line('낚을 물고기 고르기', choose('wantFish', allFish('아무거나'), data.want, v => data.onWant(v))),
        line('내 행운', pick(times([1, 2, 5, 10, 50, 100]), data.myLuck, n => data.onMyLuck(n), 'my-luck')),
        line('내 코인 정하기', entry('coinLine', `지금 ${data.free ? '무한' : won(save.coins)} · "무한"도 돼`, [['적용', data.onCoins]])),
        line('내 레벨 정하기', entry('levelLine', `지금 ${god.endless ? '무한' : won(Progress.level(save.xp).level)} · "무한"도 돼`, [['적용', data.onLevel]])),
        with_(el('div', 'setting acts'), act('채팅 지우기', 'clear', () => data.onAdmin('clear')), act('관리자 끄기', 'drop', () => data.onDrop())))
    ];
  }

  // ---- 창 ----
  const PAGES = { dex: dexPage, bag: bagPage, gear: gearPage, shop: shopPage, quests: questPage, rank: rankPage, settings: settingsPage, admin: adminPage };
  const TITLES = { dex: '도감', bag: '살림망', gear: '장비', shop: '상점', quests: '과제', rank: '랭킹', settings: '설정', admin: '관리자' };
  let openTab = null, given = null, closing, memo = null;
  const redraw = () => { if (openTab) panel(openTab, given); };

  function panel(tab, data) {
    const same = openTab === tab, fresh = !openTab, body = $('panelBody'), held = body.contains(document.activeElement);
    if (fresh) { dexPlace = 'all'; dexPick = ''; clearTimeout(closing); $('panel').classList.remove('closing'); }
    openTab = tab;
    given = data;
    show('panel', true);
    for (const b of $('tabs').querySelectorAll('button')) {
      b.classList.toggle('selected', b.dataset.tab === tab);
      b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
      if (b.dataset.tab === tab && !same) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    text('panelTitle', TITLES[tab]);
    if (!same) tryHat = '';
    const kids = PAGES[tab](data).filter(Boolean);
    if (same) patch(body, kids);
    else {
      body.dataset.tab = tab;
      body.replaceChildren(...kids);
      body.scrollTop = 0;
      if (!fresh) move(body, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 200);
    }
    hang(body);
    reflect();
    const lost = held && !body.contains(document.activeElement);
    if (lost || (fresh && !(document.activeElement && document.activeElement.nodeName === 'INPUT'))) $('panel').querySelector('.sheet').focus({ preventScroll: true });
    cheer(data.save);
  }

  // 새로 산 것과 강화한 것을 한 번 반짝여 준다
  function cheer(save) {
    const was = memo, own = Object.entries(save.own).flatMap(([kind, ids]) => ids.map(id => `${kind}:${id}`));
    memo = { save, own, plus: { ...save.plus } };
    if (!was || was.save !== save) return;
    for (const key of own) if (!was.own.includes(key)) {
      const e = $('panelBody').querySelector(`[data-key="${key}"]`);
      move(e, [{ transform: 'scale(1)', boxShadow: '0 0 0 0 #f2bf62' }, { transform: 'scale(1.03)', boxShadow: '0 0 0 3px #f2bf62' }, { transform: 'scale(1)', boxShadow: '0 0 0 12px rgba(242,191,98,0)' }], 460);
    }
    for (const key of Object.keys(save.plus)) if (save.plus[key] > (was.plus[key] || 0)) {
      const e = $('panelBody').querySelector(`[data-key="forge${key.split(':')[0]}"]`);
      if (!e) continue;
      move(e, [{ boxShadow: '0 0 0 0 #f2bf62' }, { boxShadow: '0 0 34px 0 rgba(242,191,98,.65)', offset: .3 }, { boxShadow: '0 0 0 0 rgba(242,191,98,0)' }], 620);
      move(e.querySelector('.item-art'), [{ transform: 'none' }, { transform: 'rotate(-9deg) scale(1.16)' }, { transform: 'rotate(4deg) scale(1.04)' }, { transform: 'none' }], 420);
      move(e.querySelector('.plus'), [{ transform: 'scale(1)' }, { transform: 'scale(1.7)' }, { transform: 'scale(1)' }], 420);
    }
  }

  function closePanel() {
    if (!openTab) return;
    openTab = null;
    const box = $('panel');
    if (box.contains(document.activeElement)) document.activeElement.blur();
    box.classList.add('closing'); // 사라지는 동안에도 눌림은 뒤로 지나간다
    clearTimeout(closing);
    closing = setTimeout(() => { show('panel', false); box.classList.remove('closing'); $('panelBody').replaceChildren(); }, still.matches ? 0 : 170);
  }

  // 창이 열려 있으면 Tab 이 뒤로 새지 않는다
  $('panel').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const all = Array.from($('panel').querySelectorAll('button, input, select')).filter(x => !x.disabled && x.offsetParent), first = all[0], last = all[all.length - 1], now = document.activeElement;
    if (e.shiftKey ? now === first || !all.includes(now) : now === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  });

  // ---- 좁은 화면: 위쪽 단추를 한 단추 뒤로 모은다 ----
  const drawer = on => { $('hud').classList.toggle('menu-open', on); $('btnMenu').setAttribute('aria-expanded', on); };
  $('btnMenu').onclick = e => { if (e.detail) $('btnMenu').blur(); drawer(!$('hud').classList.contains('menu-open')); };
  $('hudButtons').addEventListener('click', () => drawer(false));
  document.addEventListener('pointerdown', e => { if ($('hud').classList.contains('menu-open') && !e.target.closest('#dock, #btnMenu')) drawer(false); });
  const fit = () => {
    const small = document.body.classList.contains('touch') || innerWidth < 760;
    if (document.body.classList.contains('compact') === small) return;
    document.body.classList.toggle('compact', small);
    drawer(false);
  };
  window.addEventListener('resize', fit);
  new MutationObserver(fit).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  fit();

  for (const i of document.querySelectorAll('[data-icon]')) i.innerHTML = FishArt.icon(i.dataset.icon);

  root.UI = { $, show, text, menu, wallet, market, tracker, chat, clearChat, people, meters, toast, levelUp, fade, card, hideCard, panel, closePanel, tab: () => openTab };
})(this);
