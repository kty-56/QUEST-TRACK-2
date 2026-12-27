// 창: 지도, 살림망, 상점, 장비, 도감, 과제, 랭킹, 설정, 관리자. 받은 값을 보여 주기만 하고, 누른 것은 main.js 에 넘긴다.
(function (root) {
  'use strict';
  const { $, show, text, won, clock, el, with_, art, icon, mark, wide, bar, coin, button, keycap, patch, fishArt, hang, move } = Dom;
  const toast = (...a) => root.UI.toast(...a);

  // ---- 창에서 함께 쓰는 것 ----
  const heading = (t, side) => with_(el('h3', '', t), side && el('small', '', side));
  const lead = t => el('p', 'lead', t);
  const pct = n => `${n > 0 ? '+' : ''}${Math.round(n * 100)}%`;
  const narrow = () => $('panelBody').clientWidth < 620;
  const placeOf = id => DATA.places.find(p => p.id === id);
  // 지금 눌러야 할 것에는 찌가 매달린다. 할 일 카드의 찌와 같은 그림이다
  const bob = () => with_(el('i', 'bob'), art(FishArt.item('float', DATA.floats[0])));
  const aimAt = (e, on) => { if (on) { e.classList.add('aim'); e.prepend(bob()); } return e; };
  const STATS = {
    rod: [['power', '힘', n => Math.round(n * 100)], ['cast', '비거리', n => Math.round(n * 100)], ['luck', '행운', pct]],
    reel: [['speed', '감기', n => Math.round(n * 100)], ['drag', '버팀', n => Math.round(n * 100)]]
  };
  // 관리자 낚싯대는 관리자에게만, 막대의 끝을 정할 때도 뺀다
  const LISTS = { rod: DATA.rods.filter(r => !r.adminOnly), reel: DATA.reels, bait: DATA.baits, hat: DATA.hats, float: DATA.floats };
  const stock = (kind, admin) => (kind === 'rod' && admin ? DATA.rods : LISTS[kind]);
  const gifts = x => [x.haul > 1 && `감기 ×${x.haul}`, ...(x.boost ? Boost.label(x.boost).split(', ') : [])].filter(Boolean);
  const KINDS = { rod: '낚싯대', reel: '릴', bait: '미끼', hat: '모자', float: '찌' };
  const best = Object.fromEntries(Object.entries(STATS).map(([kind, rows]) => [kind,
    Object.fromEntries(rows.map(([k]) => [k, Math.max(...LISTS[kind].map(x => Progress.stats(kind, x.id, Progress.MAX_PLUS)[k]))]))]));

  // 능력치 한 줄: 막대(지금 + 다음), 숫자
  function statRow(kind, [key, label, fmt], now, next) {
    const top = best[kind][key], up = next !== undefined && fmt(next) !== fmt(now);
    return with_(el('div', 'stat'), el('span', '', label),
      with_(el('span', 'bar'), up && wide(el('u', 'more'), Math.max(now, next) / top), wide(el('u'), Math.min(now, up ? next : now) / top)),
      with_(el('b', '', String(fmt(now))), up && el('em', next > now ? '' : 'less', String(fmt(next)))));
  }

  // 미끼가 무엇에 좋은지
  function baitTraits(x) {
    const rare = (x.boost[3] + x.boost[4] + x.boost[5]) / 3;
    return [x.wait < 1 && `입질 ${Math.round((1 / x.wait - 1) * 100)}% 빠름`, rare > 1.05 && `희귀 이상 ×${(Math.round(rare * 10) / 10)}`, x.big && `큰 놈 +${Math.round(x.big * 100)}%`, x.shiny && `반짝이 ×${x.shiny}`].filter(Boolean);
  }

  // ---- 지도 ----
  // 산에서 녹은 물이 강을 지나 호수와 저수지로, 바다로 간다. 핀의 자리는 그림의 백분율
  const SPOTS = { glacier: [19, 28], river: [41.5, 36.8], lake: [36, 64], reservoir: [63, 49.6], sea: [84, 65.6], reef: [77, 85.5], volcano: [15, 74], blossom: [62.5, 17.5], swamp: [50, 85.5], cave: [9.6, 48.5], oasis: [30.5, 84], temple: [66, 33.5], wreck: [88.500, 29], cloud: [40.500, 9.500] };
  const pine = (x, y, s = 1) => `<path d="M${x} ${y - 13 * s}l${5.500 * s} ${8 * s}h-${2 * s}l${3.500 * s} ${6 * s}h-${14 * s}l${3.500 * s}-${6 * s}h-${2 * s}z"/>`;
  const LANDMAP = `<svg class="landmap" viewBox="0 -40 640 500" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M0-40h640v500H0z" fill="#0f3f54"/>
    <defs><path id="coast" d="M-20-60H492c-10 22-10 40-18 60-16 32 24 50 12 86-9 27 27 40 20 74-6 27-39 32-35 62 4 29-26 34-26 62 0 35-34 40-40 72-3 16-2 30-6 44-6 22-26 34-22 62l2 20H-20z"/></defs>
    <use href="#coast" stroke="#174f66" stroke-width="60"/><use href="#coast" stroke="#1f6880" stroke-width="30"/><use href="#coast" fill="#41664f" stroke="#d8c690" stroke-width="5"/>
    <path d="M-20 244c80-32 140-2 170 40s30 80 28 116c-1 26 8 52 6 80H-20z" fill="#4c7355"/><path d="M322-60c-12 24-8 40 0 60 10 34 58 40 74 74s50 30 88 22c2-32-26-60-10-96 8-20 8-38 18-60z" fill="#4c7355"/>
    <path d="M322 292c30-14 70-6 92 8-12 14-10 30-12 44-28 4-70-14-80-52z" fill="#6d7d47"/><path d="M336 298l60 34M350 292l52 30M330 312l54 30" stroke="#7f8f55" stroke-width="2"/>
    <path d="M-20 186L46 66l24 34 42-78 38 62 22-28 58 92-46 40-86-12-58 20z" fill="#5f7a86"/>
    <path d="M46 66l24 34-20 44-34-22zM112 22l38 62-28 44-30-46zM172 56l58 92-40 10-26-56z" fill="#7d97a2"/>
    <path d="M112 22l17 28-9-2-7 9-9-9-9 4zM46 66l12 17-8-1-6 7-8-6zM172 56l16 26-8-2-7 8-8-14z" fill="#f2f7f5"/>
    <path d="M142 118c26 6 40 22 58 26 30 8 44-10 68 2 24 11 26 30 14 48-10 16-20 26-28 48" stroke="#2c7f98" stroke-width="13"/>
    <path d="M142 118c26 6 40 22 58 26 30 8 44-10 68 2 24 11 26 30 14 48-10 16-20 26-28 48" stroke="#5bb7cc" stroke-width="6"/>
    <path d="M282 288c36 8 54-22 78-52M446 218c20 2 34 14 52 24" stroke="#2c7f98" stroke-width="11"/><path d="M282 288c36 8 54-22 78-52M446 218c20 2 34 14 52 24" stroke="#5bb7cc" stroke-width="5"/>
    <path d="M82 104c14-14 62-16 76 0 8 12-10 24-38 24S72 116 82 104z" fill="#bfe6f0"/><path d="M96 108l16-6 10 8 18-5" stroke="#fff" stroke-width="2.500"/>
    <path d="M176 266c8-24 52-34 86-24 30 8 40 32 20 50-24 20-108 18-106-26z" fill="#2c7f98"/><path d="M184 268c8-18 46-28 76-19 24 7 32 26 14 39-22 16-92 14-90-20z" fill="#4aa8c0"/><path d="M206 262h26M222 274h34" stroke="#9fdbe6" stroke-width="2.500"/>
    <path d="M352 214c10-20 74-26 94-6 8 10-2 26-24 30-34 6-78 0-70-24z" fill="#2c7f98"/><path d="M360 214c10-14 62-20 78-4 6 8-4 18-22 21-28 5-62 0-56-17z" fill="#4aa8c0"/><path d="M447 200v32" stroke="#d9d3c2" stroke-width="5"/>
    <g stroke="#c9b574" stroke-width="2"><path d="M366 236v-10M372 238v-13M379 239v-10M424 236v-11M430 234v-12"/></g>
    <path d="M498 296c14-22 66-26 84-4 10 16-14 28-42 28s-50-8-42-24z" fill="#1f6880" stroke="#1f6880" stroke-width="22"/><path d="M498 296c14-22 66-26 84-4 10 16-14 28-42 28s-50-8-42-24z" fill="#5a7a58" stroke="#d8c690" stroke-width="4"/>
    <path d="M545 284l4-46h12l4 46z" fill="#f3f0e6"/><path d="M547.500 262h15l1.200 12h-17.500zM549.400 240h11.200l.8 9h-12.800z" fill="#d9545a"/><path d="M547 230h16v9h-16z" fill="#33434c"/><path d="M549 232h12v5h-12z" fill="#ffe48a"/><path d="M545 230l10-8 10 8z" fill="#d9545a"/>
    <g fill="#2c4c3e">${[[14, 238], [116, 222], [306, 60], [326, 74], [300, 88], [196, 340], [330, 160], [350, 172], [332, 184], [150, 330], [168, 346],
      [24, 18], [42, 4], [66, 16], [222, 14], [244, 0], [262, 18], [396, -10], [418, 4], [440, -8], [14, 330], [28, 346], [12, 418], [30, 436]].map(t => pine(...t)).join('')}</g>
    <g stroke="#3f8ba3" stroke-width="2.500"><path d="M560 60c6-5 12-5 18 0s12 5 18 0M520 130c6-5 12-5 18 0s12 5 18 0M590 210c6-5 12-5 18 0M580 372c6-5 12-5 18 0s12 5 18 0M420 436c6-5 12-5 18 0s12 5 18 0M572 436c6-5 12-5 18 0"/></g>
    <path d="M462 372c4-24 52-34 82-20 26 12 22 40-6 46-34 8-80 2-76-26z" fill="#2fb7b8" stroke="#2fb7b8" stroke-width="24"/><path d="M462 372c4-24 52-34 82-20 26 12 22 40-6 46-34 8-80 2-76-26z" fill="#7fe0d0" stroke="#d6f3e2" stroke-width="2" stroke-dasharray="7 9"/>
    <path d="M478 366c8-15 40-18 52-7 8 9-4 18-24 18s-34-1-28-11z" fill="#f2dfaa"/><path d="M486 364c8-10 28-12 36-4 4 6-6 10-18 10s-22 0-18-6z" fill="#5fa65c"/>
    <path d="M498 364c1-10 0-16-3-22M512 362c0-7 2-12 5-16" stroke="#8a5f34" stroke-width="3"/><path d="M495 342c-7-4-12-2-14 3 5-1 10-1 14-3zM495 342c-2-6-7-8-12-6 4 1 8 3 12 6zM495 342c5-6 11-5 14 0-5-1-10-1-14 0zM495 342c0-6 4-10 9-10-3 3-6 6-9 10zM517 346c-5-3-9-1-10 2 4 0 7-1 10-2zM517 346c4-5 9-4 11 0-4-1-8-1-11 0zM517 346c0-4 3-7 6-7-2 2-4 5-6 7z" fill="#2f8f4c"/>
    <path d="M470 388l3-7 3 7M540 384l3-8 4 8M530 392l3-6 3 6" stroke="#ff7a6a" stroke-width="3"/>
    <path d="M44 400c8-14 26-30 36-52 8-6 24-6 32 0 12 22 28 38 40 52-24 16-84 18-108 0z" fill="#4a3338"/><path d="M80 348c8-6 24-6 32 0 12 22 28 38 40 52-10 7-26 11-44 12-6-20-20-40-28-64z" fill="#37262b"/>
    <path d="M80 348c8-6 24-6 32 0-4 8-28 8-32 0z" fill="#ff8a34"/><path d="M96 353c-4 12 6 16 2 26s4 14 0 24M106 351c2 10 10 14 12 26" stroke="#ff5a1c" stroke-width="4"/><path d="M96 353c-4 12 6 16 2 26" stroke="#ffd25c" stroke-width="1.600"/>
    <path d="M90 340c-10-8-2-18 8-16 2-10 18-12 22-3 10-2 14 9 5 13-8 4-14 1-18 5-5 4-12 4-17 1z" fill="#8d7a80"/><path d="M62 410c14-8 52-8 68 0 8 7-14 14-34 14s-42-7-34-14z" fill="#22454c"/><path d="M80 411h22M92 417h24" stroke="#ff9a4c" stroke-width="2"/>
    <path d="M362 50c8-15 58-18 72-3 8 10-8 22-34 23s-46-7-38-20z" fill="#2c7f98"/><path d="M368 50c8-11 48-13 60-2 6 8-8 15-29 16s-38-5-31-14z" fill="#6fbecb"/><path d="M384 54c6-9 22-9 28 0" stroke="#c8382c" stroke-width="3.500"/>
    <g>${[[356, 40, 11], [372, 28, 12], [396, 24, 11], [420, 27, 12], [440, 40, 11], [444, 58, 9], [352, 58, 9], [366, 72, 8]].map(([x, y, r]) => `<path d="M${x} ${y + r}v7" stroke="#5a3a34" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r}" fill="#f29ab8"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .55}" fill="#ffc6d8"/>`).join('')}</g>
    <g transform="translate(61 0)"><path d="M206 392c8-20 86-24 104-6 12 14-10 30-50 31s-60-10-54-25z" fill="#26381f"/><path d="M214 392c8-14 76-17 90-4 8 10-10 21-44 22s-50-8-46-18z" fill="#55682f"/><path d="M236 398h14M262 390h18M256 405h12" stroke="#8fae48" stroke-width="3"/><path d="M222 390v-22M222 390l-7 7M222 390l7 7M292 386v-20M292 386l-6 7M292 386l6 7" stroke="#1a2416" stroke-width="4"/><path d="M209 368c2-12 24-12 27 0-4 5-22 5-27 0zM279 366c2-11 24-11 27 0-4 5-22 5-27 0z" fill="#2f4a2a"/><g fill="#e6ff7a"><circle cx="244" cy="378" r="2"/><circle cx="262" cy="372" r="2"/><circle cx="272" cy="381" r="1.600"/><circle cx="250" cy="366" r="1.600"/></g></g>
    <path d="M26 212c0-26 14-42 34-42s36 16 36 42z" fill="#4c626d"/><path d="M38 212c0-18 9-28 22-28s24 10 24 28z" fill="#10142a"/><path d="M44 212l5-15 5 15zM54 212l4-9 4 9z" fill="#8a6cf0"/><path d="M66 212l5-18 6 18z" fill="#5cc8f8"/>
    <path d="M138 386c14-24 92-28 112 0 8 20-16 38-58 38s-66-18-54-38z" fill="#dcb46c"/><path d="M146 384c16-16 44-18 62-8-20 2-40 6-62 20z" fill="#f0d08c"/><path d="M168 388c8-10 44-11 54 0-6 11-46 12-54 0z" fill="#22a8a4"/><path d="M180 388h16M194 393h14" stroke="#b0f0e0" stroke-width="2"/><path d="M160 386c1-9 0-15-4-21M232 386c-1-8 1-13 5-18" stroke="#8a5a30" stroke-width="3"/><path d="M156 365c-6-4-11-2-13 2M156 365c5-5 10-4 13 0M156 365c-2-6-7-8-11-7M156 365c1-5 5-8 10-8M237 368c-5-4-9-2-11 1M237 368c5-4 9-3 11 1M237 368c0-5 4-7 8-7" stroke="#2f8a4c" stroke-width="3.500"/>
    <path d="M374 128c8-18 78-22 92-3 8 14-10 26-46 26s-54-10-46-23z" fill="#2c7f98"/><path d="M382 128c10-13 62-16 76-3 6 9-8 17-36 18s-46-7-40-15z" fill="#4ab8ba"/><path d="M398 98l24-11 24 11v5h-48z" fill="#f2ecdc"/><path d="M401 103h6v27h-6zM413 103h6v27h-6zM425 103h6v27h-6zM437 103h6v27h-6z" fill="#e0d8c2"/><path d="M382 116h6v14h-6zM456 119h5v11h-5z" fill="#cfc6ae"/>
    <path d="M536 104c10-6 18 2 28-1s20-5 34 1" stroke="#5a92a8" stroke-width="3"/><path d="M536 98l8-17 38 6 9 12c-16 6-40 6-55-1z" fill="#6b4630"/><path d="M540 91l46 4" stroke="#a87a4c" stroke-width="2"/><path d="M556 83l8-31M572 86l7-22" stroke="#7d5636" stroke-width="3"/><path d="M563 55c9 2 13 9 12 17l-8-3-3 4-6-3z" fill="#e4d8bc"/><path d="M600 112l5-9 6 9zM526 110l5-8 5 8z" fill="#22303a"/>
    <g fill="#fff"><path d="M206 12c2-12 18-14 23-5 6-14 28-14 32-1 8-9 24-6 25 4 12-2 18 12 6 16-20 6-66 6-84 1-9-2-9-13-2-15z" fill="#c8dcf0" transform="translate(4 7)"/><path d="M206 10c2-12 18-14 23-5 6-14 28-14 32-1 8-9 24-6 25 4 12-2 18 12 6 16-20 6-66 6-84 1-9-2-9-13-2-15z"/></g><path d="M228 14c8-7 40-8 50 0-8 7-42 7-50 0z" fill="#4cc0e0"/><path d="M240 14h16M252 17h12" stroke="#e8fbff" stroke-width="2"/>
    <g transform="translate(22 52)"><g class="boat"><path d="M572 170h34l-7 11h-20z" fill="#a8743c"/><path d="M588 142v26" stroke="#e8e2d0" stroke-width="2.500"/><path d="M591 144c12 6 16 14 16 22h-16zM585 148c-8 5-11 11-11 18h11z" fill="#f3f0e6"/></g></g>
    <g transform="translate(596 2)"><circle r="21" stroke="#3f8ba3" stroke-width="2"/><path d="M0-15L5.500 0 0 15-5.500 0z" fill="#f2f7f5"/><path d="M0-15L5.500 0h-11z" fill="#d5402c"/></g>
  </svg>`;
  const strength = hard => (hard <= 0 ? '약함' : hard < .04 ? '보통' : hard < .08 ? '조금 셈' : hard < .13 ? '아주 셈' : hard < .18 ? '사나움' : hard < .22 ? '괴물 같음' : '제일 셈');
  let mapPick = '';

  function mapPage(data) {
    const { save, market, place, level, onPlace, contest, surprise } = data, pick = placeOf(mapPick) || placeOf(place) || DATA.places[0];
    const choosePin = id => { if (mapPick !== id) { mapPick = id; redraw(); } };
    const pins = DATA.places.map(p => {
      const locked = level < p.lv, here = p.id === place, sale = market && market.place === p.id;
      const b = mark(button('', () => {}, ['pin', here && 'here', locked && 'locked', p === pick && 'on'].filter(Boolean).join(' ')), { place: p.id, key: 'pin' + p.id });
      b.style.cssText = `left:${SPOTS[p.id][0]}%;top:${SPOTS[p.id][1]}%`;
      b.onpointerenter = e => { if (e.pointerType === 'mouse') choosePin(p.id); };
      b.onfocus = e => { if (e.currentTarget.matches(':focus-visible')) choosePin(p.id); };
      // 손가락은 처음 누르면 고르기만 하고, 고른 것을 또 누르면 간다
      b.onclick = () => (pick === p || mapPick === p.id ? here ? data.onResume() : onPlace(p.id) : choosePin(p.id));
      return with_(b, here ? bob() : with_(el('i', 'dot'), locked && icon('lock')),
        with_(el('span'), el('strong', '', p.name), el('small', sale ? 'sale' : '', here ? '지금 여기' : locked ? `Lv.${p.lv}부터` : sale ? `고기 값 +${Math.round((market.rate - 1) * 100)}%` : `도감 ${Progress.found(save, p.id)}/${DATA.fish[p.id].length}`)));
    });
    const row = (a, b, cls) => with_(el('div'), el('dt', '', a), el('dd', cls, b)), sale = market && market.place === pick.id, swarm = data.school(pick.id), locked = level < pick.lv, here = pick.id === place;
    const go = mark(button(here ? '여기서 계속하기' : locked ? `Lv.${pick.lv}부터 갈 수 있어` : '여기로 가기', () => (here ? data.onResume() : onPlace(pick.id)), locked ? 'lock' : 'buy'), { go: pick.id });
    aimAt(go, data.aim === 'place:' + pick.id);
    const got = Progress.found(save, pick.id), all = DATA.fish[pick.id].length;
    return [
      with_(el('div', 'atlas'),
        with_(el('div', 'chart'), art(LANDMAP), ...pins),
        with_(el('aside', 'spot'), art(FishArt.scene(pick.id)), with_(el('div', 'spot-text'), el('h4', '', pick.name), el('p', '', pick.desc)),
          with_(el('dl'),
            row('고기 값', (pick.pay > 1 ? `×${pick.pay}` : '보통') + (sale ? `, 오늘 +${Math.round((market.rate - 1) * 100)}% (${clock(market.left)})` : ''), sale ? 'sale' : ''),
            row('물고기 힘', strength(pick.hard)), row('물고기 떼', swarm ? `지금 모여 있음 (${clock(swarm.left)})` : '흩어져 있음', swarm ? 'good-news' : ''),
            with_(el('div', 'spot-dex'), el('dt', '', '도감'), with_(el('dd'), `${got}/${all}`, bar(got / all)))), go)),
      with_(el('div', 'map-news'),
        with_(el('p', contest.active ? 'on' : ''), icon('rank'), contest.active ? `대어 대회 중, ${clock(contest.left)} 남음` : `다음 대어 대회까지 ${clock(contest.left)}`),
        surprise && Boost.label(surprise) && with_(el('p', surprise.active ? 'on' : ''), icon('gift'), surprise.active ? `깜짝 이벤트 중: ${Boost.label(surprise)}, ${clock(surprise.left)} 남음` : `깜짝 이벤트까지 ${clock(surprise.left)}`))
    ];
  }

  // ---- 도감 ----
  const WHEN = { night: '밤', day: '낮', dawn: '새벽', dusk: '해 질 녘' };
  const SKY = { rain: '비 올 때', clear: '맑을 때', cloudy: '흐릴 때', fog: '안개 낄 때' };
  const habits = (k, p) => [k.when && WHEN[k.when], k.weather && (p.snow && k.weather === 'rain' ? '눈 올 때' : SKY[k.weather]), k.far && '멀리 던지기', k.lv && `Lv.${k.lv}부터`].filter(Boolean);
  let dexPlace = 'all', dexPick = '', dexMut = '';
  const drops = ids => (ids && ids.length ? with_(el('span', 'drops'), ...ids.map(id => { const d = el('i'); d.style.background = DATA.mutOf(id).color; return d; })) : null);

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
        const c = button('', () => { dexMut = ''; dexPick = dexPick === k.name && narrow() ? '' : k.name; redraw(); }, ['fish', !got && 'unknown', (narrow() ? k.name === dexPick : k === pick) && 'selected'].filter(Boolean).join(' '));
        mark(c, { key: 'fish' + k.name });
        c.style.setProperty('--tier', tier.color);
        return with_(c, fishArt(k, { dark: !got, shiny: got && got.shiny }), got && got.shiny && icon('star'), got && drops(got.muts), el('strong', '', got ? k.name : '???'),
          el('i', '', tier.name), el('small', '', got ? `${got.count}마리, 최대 ${DATA.long(got.maxCm)}` : habits(k, p).join(', ') || '아직 못 잡음'));
      }))
    ]).filter(Boolean));
    return [
      with_(el('div', 'chips dex-chips'), ...chips),
      with_(el('div', 'dex'), list, dexDetail(pick, save))
    ];
  }

  function dexDetail(k, save) {
    const p = DATA.places.find(x => DATA.fish[x.id].includes(k)), got = save.dex[k.name], tier = DATA.rarity[k.rarity], style = DATA.styles[k.style];
    const box = with_(el('aside', dexPick ? 'dex-detail picked' : 'dex-detail'), fishArt(k, { dark: !got, shiny: got && got.shiny && !dexMut, mut: got && got.muts && got.muts.includes(dexMut) ? dexMut : '', w: 520, h: 230 }));
    box.style.setProperty('--tier', tier.color);
    const row = (a, b) => with_(el('div'), el('dt', '', a), el('dd', '', b));
    box.append(with_(el('div', 'detail-text'), with_(el('p', 'rarity'), el('b', '', tier.name), el('span', '', p.name)), el('h4', '', got ? k.name : '아직 못 잡은 물고기')));
    if (got) {
      // 잡힐 수 있는 크기 가운데 내 기록이 어디쯤인지
      const at = Math.max(0, Math.min(1, (got.maxCm - k.minCm) / (k.maxCm - k.minCm))), scale = el('div', 'scale');
      scale.style.setProperty('--at', at * 100 + '%');
      box.append(with_(el('div', 'size'), with_(scale, el('b', '', DATA.long(got.maxCm))), with_(el('p'), el('span', '', DATA.long(k.minCm)), el('em', '', `내 기록은 ${DATA.grades[DATA.gradeOf(k.name, got.maxCm)].name} 크기`), el('span', '', DATA.long(k.maxCm)))));
    }
    const when = habits(k, p);
    box.append(with_(el('dl'), row('나오는 때', when.length ? when.join(', ') : '언제나'), got && row('잡은 수', `${got.count}마리`), got && style && row(style.name, style.tip), got && got.shiny && row('반짝이', '낚은 적 있음')));
    // 낚아 본 돌연변이는 눌러서 다시 볼 수 있다
    if (got) box.append(with_(el('div', 'mutants'), el('p', '', '돌연변이'), with_(el('div'), ...DATA.muts.map(m => {
      const has = (got.muts || []).includes(m.id), b = mark(button('', () => { dexMut = dexMut === m.id ? '' : m.id; dexPick = k.name; redraw(); }, dexMut === m.id && has ? 'on' : ''), { mutant: m.id });
      b.disabled = !has;
      b.title = has ? `${m.name}, 값 ×${m.mult}` : '아직 못 낚음';
      b.style.setProperty('--drop', m.color);
      return with_(b, el('i'), el('span', '', has ? m.name : '?'));
    }))));
    return box;
  }

  // ---- 살림망 ----
  const BAGSORT = [['new', '최근'], ['price', '값'], ['size', '크기']];
  let bagSort = 'new';

  function bagPage({ save, room: cells, market, aim, onSell, onLock, onOpen, inField, onResume, touch, lesson }) {
    const free = save.bag.filter(b => !b.lock), sum = free.reduce((n, b) => n + Progress.price(b, market), 0), sale = market && placeOf(market.place), full = save.bag.length >= cells - 4;
    if (!save.bag.length) {
      return [with_(el('div', 'empty'), icon('bag'), el('strong', '', '살림망이 비었어'), lead('잡은 물고기는 여기 모여. 한꺼번에 팔면 코인이 돼.'),
        inField ? button('낚시하러 가기', onResume, 'buy') : null)];
    }
    const all = mark(with_(button('', () => onSell('all'), 'buy big'), el('span', '', '모두 팔기'), coin(sum), !touch && keycap('F')), { sell: 'all' });
    all.disabled = !free.length;
    const head = with_(el('div', 'bag-head'),
      with_(el('div'), with_(el('p', 'bag-count'), el('b', '', String(save.bag.length)), ` / ${cells}마리`), bar(save.bag.length / cells, full ? 'full' : '')),
      lesson ? el('p', 'sale', '노란 단추를 누르면 코인이 들어와') : sale && with_(el('p', 'sale'), icon('market'), `오늘은 ${sale.name} 고기가 +${Math.round((market.rate - 1) * 100)}%`), aimAt(all, aim === 'sell:all'));
    // 네 자리부터는 '팔기' 를 빼야 값이 단추에 다 들어간다
    const order = { price: (a, b) => Progress.price(b, market) - Progress.price(a, market), size: (a, b) => b.cm - a.cm }[bagSort], pile = save.bag.slice().reverse();
    if (order) pile.sort(order);
    const slots = pile.map(b => {
      const tier = DATA.rarity[b.rarity], up = market && market.place === b.place, big = b.grade >= 3, price = Progress.price(b, market);
      const s = mark(el('div', ['slot', b.lock && 'locked', b.shiny && 'shiny', b.mut && 'mutant', b.mut].filter(Boolean).join(' ')), { key: 'bag' + b.u }), mut = DATA.mutOf(b.mut), trait = DATA.traitOf(b.trait);
      s.style.setProperty('--tier', mut ? mut.color : tier.color);
      const keep = mark(button('', () => onLock(b.u), 'round'), { lock: b.u });
      keep.append(icon(b.lock ? 'lock' : 'unlock'));
      keep.setAttribute('aria-label', b.lock ? '잠금 풀기' : '잠그기');
      keep.title = b.lock ? '잠금 풀기' : '모두 팔기에서 빼기';
      return with_(s, fishArt(Progress.kindOf(b.name), { shiny: b.shiny, mut: b.mut }), with_(el('p'), el('strong', '', b.name), el('span', big ? 'grade big' : 'grade', DATA.grades[b.grade].name)),
        el('small', '', `${b.shiny ? '반짝이 ' : ''}${mut ? mut.name + ' ' : ''}${tier.name}, ${DATA.long(b.cm)}${trait ? ', ' + trait.name : ''}`),
        with_(el('div', 'slot-act'), keep, mark(with_(button('', () => onSell(b.u), up ? 'up' : ''), el('i', 'coin'), el('b', '', won(price)), price < 1000 && el('span', '', '팔기')), { sell: b.u })));
    });
    // 빈 자리도 보여 준다. 얼마나 더 넣을 수 있는지 한눈에
    const room = narrow() ? [] : Array.from({ length: Math.max(0, Math.min(24, cells - save.bag.length)) }, () => el('div', 'slot none'));
    const sorts = save.bag.length > 1 && !lesson && with_(el('div', 'bag-sort'), el('span', '', '차례'), seg(BAGSORT, bagSort, v => { bagSort = v; redraw(); }, v => ({ sort: v })));
    return [head, sorts, with_(el('div', 'slots'), ...slots, ...room), el('p', 'tip', '자물쇠를 누른 물고기는 모두 팔기에서 빠져.')];
  }

  // ---- 내 모습 ----
  // 상점에서는 모자를 미리 써 볼 수 있다
  let tryHat = '';
  const wearing = look => ({ ...look, hat: tryHat || look.hat });
  const hatName = id => DATA.hats.find(h => h.id === id).name;
  function mirror(look, tip) {
    return with_(mark(el('section', 'me'), { key: 'me' }), el('canvas'), with_(el('div'), el('strong', '', '내 캐릭터'), el('b', '', (tryHat && tryHat !== look.hat ? '써 보는 중: ' : '') + hatName(wearing(look).hat)), el('small', '', tip)));
  }
  function reflect() {
    const c = $('panelBody').querySelector('.me canvas');
    if (c && given.look) Portrait.show(c, wearing(given.look));
  }
  function tryOn(id) {
    if (tryHat === id || openTab !== 'shop') return;
    tryHat = id;
    const b = $('panelBody').querySelector('.me b');
    if (b) b.textContent = (id && id !== given.look.hat ? '써 보는 중: ' : '') + hatName(wearing(given.look).hat);
    reflect();
  }

  // ---- 장비 ----
  // 왼쪽에 내 모습과 다섯 칸, 고른 칸의 강화와 바꾸기가 오른쪽에
  let gearKind = 'rod';

  function gearPage({ save, onBuy, onUpgrade, onOpen, admin, free, look, aim }) {
    const now = Progress.gear(save, !!admin), itemOf = (kind, id) => DATA[kind + 's'].find(x => x.id === id);
    const plusTag = n => (n ? el('b', 'plus', `+${n}`) : null);
    const slots = Object.keys(KINDS).map(kind => {
      const x = itemOf(kind, save.use[kind]), b = mark(button('', () => { gearKind = kind; redraw(); }, kind === gearKind ? 'wear on' : 'wear'), { slot: kind, key: 'slot' + kind });
      b.setAttribute('aria-pressed', kind === gearKind);
      return with_(b, art(FishArt.item(kind, x)), with_(el('span'), el('small', '', KINDS[kind]), with_(el('strong', '', x.name), STATS[kind] ? plusTag(now[kind].plus) : null)));
    });

    const kind = gearKind, used = itemOf(kind, save.use[kind]), bench = with_(mark(el('section', 'bench'), { key: 'bench' + kind }));
    if (STATS[kind]) {
      const g = now[kind], cost = Progress.upgradeCost(kind, g.id, g.plus), next = cost === null ? null : Progress.stats(kind, g.id, g.plus + 1), lack = free || cost === null ? 0 : Num.lack(save.coins, cost);
      const go = mark(button('', () => onUpgrade(kind, g.id), 'buy big' + (lack > 0 ? ' poor' : '')), { upgrade: kind });
      if (cost === null) { go.disabled = true; go.append(el('span', '', '끝까지 강화했어')); }
      else go.append(icon('up'), el('span', '', `+${g.plus + 1} 로 강화`), coin(cost));
      const perks = [5, Progress.MAX_PLUS].map(n => [n, Progress.perk(kind, n)]).filter(p => p[1]);
      with_(bench, with_(el('div', 'bench-top'), art(FishArt.item(kind, used)), with_(el('div'), with_(el('h4', '', g.name), plusTag(g.plus)), used.desc && el('p', '', used.desc),
        with_(el('span', 'pips'), ...Array.from({ length: Progress.MAX_PLUS }, (_, i) => el('i', [i < g.plus && 'on', (i + 1) % 5 === 0 && 'key'].filter(Boolean).join(' ')))))),
      with_(el('div', 'stats'), ...STATS[kind].map(s => statRow(kind, s, g[s[0]], next ? next[s[0]] : undefined))),
      gifts(used).length ? with_(el('p', 'traits'), ...gifts(used).map(t => el('span', '', t))) : null,
      with_(el('ul', 'perks'), ...perks.map(([n, t]) => with_(el('li', g.plus >= n ? 'on' : ''), el('b', '', `+${n}`), el('span', '', t)))),
      with_(el('div', 'bench-act'), aimAt(go, aim === 'forge:' + kind), lack > 0 && el('small', '', `${won(lack)} 코인 더 모으면 돼`)));
    } else {
      const traits = kind === 'bait' ? baitTraits(used) : [];
      with_(bench, with_(el('div', 'bench-top'), art(FishArt.item(kind, used)), with_(el('div'), el('h4', '', used.name), used.desc && el('p', '', used.desc), traits.length ? with_(el('p', 'traits'), ...traits.map(t => el('span', '', t))) : null)));
    }
    const mine = stock(kind, admin).filter(x => save.own[kind].includes(x.id));
    const tiles = mine.map(x => {
      const on = save.use[kind] === x.id, plus = STATS[kind] ? Progress.plusOf(save, kind, x.id) : 0;
      const b = mark(button('', () => onBuy(kind, x.id), on ? 'tile on' : 'tile'), { item: `${kind}:${x.id}`, key: `${kind}:${x.id}` });
      b.setAttribute('aria-pressed', on);
      return with_(b, art(FishArt.item(kind, x)), el('span', '', x.name + (plus ? ` +${plus}` : '')), el('small', '', on ? '쓰는 중' : kind === 'bait' ? baitTraits(x)[0] || '무난함' : '바꾸기'));
    });
    const shop = mark(button('', () => { shelfNext = kind; onOpen('shop'); }, 'tile more'), { key: 'toshop' });
    shop.append(icon('shop'), el('span', '', '상점에서'), el('small', '', '더 보기'));
    return [with_(el('div', 'outfit'),
      with_(el('div', 'wardrobe'), mirror(look, '끌면 돌아가'), with_(el('div', 'wears'), ...slots)),
      with_(el('div', 'work'), bench, heading('가진 ' + KINDS[kind], `${mine.length}개`), with_(el('div', 'tiles'), ...tiles, shop)))];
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
    mutagen: '<path d="M27 6h10v16l13 25c4 8 0 12-7 12H21c-7 0-11-4-7-12l13-25z" fill="#e2d8ff" fill-opacity=".3" stroke="#c8b8f4" stroke-width="2.4"/><path d="M25 4h14v6H25z" fill="#8a5f34"/><path d="M21 35c7-4 15 5 23 0l5 12c3 6 0 9-6 9H21c-6 0-9-3-6-9z" fill="#8a5cf0"/><path d="M21 35c7-4 15 5 23 0l2 5c-8 4-16-4-27 0z" fill="#5cf0c0"/><circle cx="26" cy="48" r="3" fill="#ff8fc8"/><circle cx="37" cy="51" r="2.200" fill="#5cf0c0"/><circle cx="34" cy="27" r="2" fill="#5cf0c0"/><circle cx="30" cy="20" r="1.500" fill="#ff8fc8"/>',
    storm: '<path d="M16 34C6 33 6 20 16 19c1-10 16-13 21-5 9-3 17 4 14 11 6 3 3 9-3 9z" fill="#5f8b9c"/><path d="M16 34C6 33 6 20 16 19c1-6 6-9 12-9-6 3-8 8-8 13-7 0-8 7-4 11z" fill="#a9cbd6"/><path d="M34 30L23 45h8l-4 14 15-19h-8l5-10z" fill="#ffd64a"/><path d="M16 42l-3 7M48 42l-3 7" stroke="#6cc4ea" stroke-width="3"/>',
    dragon: '<path d="M32 6c13 6 20 16 18 30-2 13-10 21-18 22-8-1-16-9-18-22C12 22 19 12 32 6z" fill="#8f1f30"/><path d="M32 6c-9 8-12 18-10 30 1 10 5 17 10 22-8-1-16-9-18-22C12 22 19 12 32 6z" fill="#d8495a"/><path d="M20 28c4-4 8-4 12 0 4-4 8-4 12 0M18 38c5-4 9-4 14 0 5-4 9-4 14 0M22 48c4-3 7-3 10 0 3-3 6-3 10 0M25 19c2-3 5-3 7 0 2-3 5-3 7 0" stroke="#ffb45a" stroke-width="2.4"/>'
  };
  const charmArt = c => art(`<svg class="item-art" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CHARM_ART[c.id] || CHARM_ART.luck}</svg>`);
  const SHELVES = [['pick', '추천'], ['rod', '낚싯대'], ['reel', '릴'], ['bait', '미끼'], ['charm', '부적'], ['hat', '모자'], ['float', '찌']];
  let shelf = 'pick';

  // 지금 쓰는 것과 견준 줄
  function compare(kind, x, save, admin) {
    const cur = Progress.gear(save, !!admin)[kind], it = Progress.stats(kind, x.id, Progress.plusOf(save, kind, x.id)), used = save.use[kind] === x.id;
    return STATS[kind].map(([key, label, fmt]) => {
      const gap = used ? 0 : Math.round((it[key] - cur[key]) * 100);
      return with_(el('p', 'cmp'), el('span', '', label), el('b', '', String(fmt(it[key]))), gap ? el('em', gap > 0 ? 'more' : 'less', `${gap > 0 ? '+' : ''}${gap}`) : null);
    });
  }

  function good(kind, x, { save, onBuy, admin, free, aim }, wideCard) {
    const level = admin ? Infinity : Progress.level(save.xp).level, own = save.own[kind].includes(x.id), used = save.use[kind] === x.id, locked = !own && level < (x.lv || 1), lack = own || locked || free ? 0 : Num.lack(save.coins, x.price);
    const b = mark(button('', () => onBuy(kind, x.id), used ? 'on' : own ? '' : locked ? 'lock' : lack ? 'buy poor' : 'buy'), { item: `${kind}:${x.id}` });
    if (used) { b.disabled = true; b.append(icon('check'), el('span', '', '쓰는 중')); }
    else if (own) b.append(el('span', '', '바꾸기'));
    else if (locked) b.append(icon('lock'), el('span', '', `Lv.${x.lv}부터`));
    else b.append(wideCard && !lack ? el('span', '', '사기') : '', coin(x.price));
    const body = with_(el('div', 'good-text'), wideCard && el('small', 'kind', KINDS[kind]), el('strong', '', x.name), x.desc && el('small', '', x.desc), ...(STATS[kind] ? compare(kind, x, save, admin) : []));
    const traits = kind === 'bait' ? baitTraits(x) : gifts(x);
    if (traits.length) body.append(with_(el('p', 'traits'), ...traits.map(t => el('span', '', t))));
    const foot = wideCard ? with_(el('div', 'good-foot'), lack ? with_(el('p', 'saving'), bar(Number(save.coins) / x.price), el('small', '', `${won(lack)} 코인 더 모으면 살 수 있어`)) : null, b) : b;
    const card = with_(mark(el('div', ['good', wideCard && 'wide', used && 'used', locked && 'locked'].filter(Boolean).join(' ')), { key: `${kind}:${x.id}` }), art(FishArt.item(kind, x)), body, foot);
    if (kind === 'hat') { card.onpointerenter = () => tryOn(x.id); card.onclick = () => tryOn(x.id); }
    return aimAt(card, aim === `${kind}:${x.id}`);
  }

  function shopPage(data) {
    const { save, admin, free, charms, onCharm, look, aim } = data, next = Progress.advise(save), count = kind => LISTS[kind].filter(x => save.own[kind].includes(x.id)).length;
    const shelves = SHELVES.map(([id, name]) => {
      const b = mark(button('', () => { shelf = id; tryHat = ''; $('panelBody').scrollTop = 0; redraw(); }, id === shelf ? 'selected' : ''), { shelf: id, key: 'shelf' + id });
      if (aim && aim.startsWith(id + ':') && id !== shelf) b.append(bob());
      return with_(b, el('span', '', name), LISTS[id] ? el('small', '', `${count(id)}/${LISTS[id].length}`) : null);
    });
    const out = [with_(el('div', 'chips shelves'), ...shelves)];
    if (shelf === 'pick') {
      out.push(lead(next.length ? '지금 쓰는 것 바로 다음에 살 만한 것들이야.' : '낚싯대, 릴, 미끼를 다 모았어. 부적이나 모자를 구경해 봐.'),
        with_(el('div', 'picks'), ...next.map(a => good(a.kind, a.item, data, true))));
      return out;
    }
    if (shelf === 'charm') {
      out.push(lead('산 순간부터 10분 동안 효과가 있어. 여러 개를 겹쳐 써도 돼.'), with_(el('div', 'goods'), ...DATA.charms.map(c => {
        const left = Math.ceil(((charms[c.id] || 0) - Date.now()) / 60000), b = mark(button('', () => onCharm(c.id), !free && save.coins < c.price ? 'buy poor' : 'buy'), { charm: c.id });
        b.append(coin(c.price));
        return with_(mark(el('div', left > 0 ? 'good used' : 'good'), { key: 'charm:' + c.id }), charmArt(c),
          with_(el('div', 'good-text'), el('strong', '', c.name), el('small', '', c.desc), left > 0 && with_(el('p', 'traits'), el('span', '', `${left}분 남음`))), b);
      })));
      return out;
    }
    // 살 것을 먼저, 가진 것은 아래로
    const all = stock(shelf, admin), own = all.filter(x => save.own[shelf].includes(x.id)), rest = all.filter(x => !own.includes(x)), size = STATS[shelf] ? 'goods big' : shelf === 'bait' ? 'goods' : 'goods small';
    if (shelf === 'hat') out.push(mirror(look, '모자를 누르면 써 볼 수 있어'));
    if (rest.length) out.push(with_(mark(el('div', size), { key: 'new' + shelf }), ...rest.map(x => good(shelf, x, data))));
    out.push(mark(heading('가진 ' + KINDS[shelf], `${own.length}개`), { key: 'hown' + shelf }), with_(mark(el('div', size), { key: 'own' + shelf }), ...own.map(x => good(shelf, x, data))));
    return out;
  }

  // ---- 과제 · 업적 ----
  const OPENS = { shop: '상점 열기', gear: '장비 열기', map: '지도 열기', dex: '도감 열기' };

  function questPage({ save, goal, onOpen, inField, onResume }) {
    const rows = DATA.achievements.map(a => ({ a, done: save.ach.includes(a.id), ...Progress.feat(save, a.id) }));
    const feat = ({ a, done, have, need }) => with_(mark(el('div', done ? 'feat done' : 'feat'), { key: 'feat' + a.id }), with_(el('s'), icon(done ? 'check' : 'star')),
      with_(el('span'), el('strong', '', a.name), el('small', '', a.desc), !done && need > 1 ? bar(have / need) : null), with_(el('em'), with_(el('span', 'price'), el('i', 'coin'), won(a.reward)), !done && need > 1 ? el('small', '', `${won(have)}/${won(need)}`) : null));
    const todo = rows.filter(r => !r.done).sort((x, y) => y.have / y.need - x.have / x.need), done = rows.filter(r => r.done);
    return [
      goal && heading('지금 할 일'),
      goal && with_(el('section', 'now'), bob(), with_(el('div', 'now-text'), el('strong', '', goal.text), el('small', '', goal.why), bar(goal.have / goal.need)),
        with_(el('div', 'now-side'), with_(el('em'), el('i', 'coin'), `+${won(goal.coin)}`), el('small', '', `${won(goal.have)}/${won(goal.need)}${goal.unit ? ' ' + goal.unit : ''}`)),
        OPENS[goal.open] ? mark(button(OPENS[goal.open], () => onOpen(goal.open), 'buy'), { goto: goal.open }) : inField ? button('낚시하러 가기', onResume, 'buy') : null),
      heading('과제', '끝내면 새로 나와'),
      with_(el('div', 'quests'), ...save.quests.map(q => with_(mark(el('div', 'quest'), { key: q.type }), el('strong', '', Progress.questText(q)),
        with_(el('em'), el('i', 'coin'), won(q.reward)), bar(q.have / q.need), el('small', '', `${Math.min(q.have, q.need)}/${q.need}`)))),
      heading('업적', `${done.length}/${rows.length}`),
      with_(el('div', 'feats'), ...todo.map(feat)),
      done.length ? heading('해낸 업적', `${done.length}개`) : null,
      done.length ? with_(el('div', 'feats'), ...done.map(feat)) : null
    ];
  }

  // ---- 랭킹 ----
  const lvOf = p => (p.level === '∞' ? '∞' : Num.short(p.level));
  function rankPage({ save, contest, board, best: top, surprise, inField, people, onBlock, admin, onAdmin, onInvite, canShare }) {
    const list = (entries, none) => (entries.length
      ? with_(el('ol'), ...entries.map(e => with_(el('li', e.mine ? 'mine' : ''), el('span', '', e.nick), el('small', '', e.fish), el('b', '', DATA.long(e.cm)))))
      : lead(none));
    const s = save.stats, stat = (label, n) => with_(el('div'), el('dt', '', label), el('dd', '', n));
    const luck = surprise && Boost.label(surprise);
    return [
      with_(el('div', 'boards'),
        with_(el('section', contest.active ? 'contest on' : 'contest'), icon('rank'),
          with_(el('div'), el('strong', '', contest.active ? '대어 대회 진행 중' : '다음 대어 대회'), el('small', '', contest.active ? '제일 큰 고기 잡으면 300 코인' : '10분마다 3분씩. 1등은 300 코인')), el('b', '', clock(contest.left))),
        luck && with_(el('section', surprise.active ? 'contest on' : 'contest'), icon('gift'),
          with_(el('div'), el('strong', '', surprise.active ? '깜짝 이벤트 진행 중' : '다음 깜짝 이벤트'), el('small', '', `${luck}, 5분 동안`)), el('b', '', clock(surprise.left)))),
      with_(el('div', 'boards'),
        with_(el('div'), heading('이번 대회 순위'), list(board, contest.active ? '아직 아무도 못 잡았어. 지금 잡으면 1등이야.' : '대회가 열리면 여기에 순위가 나와.')),
        with_(el('div'), heading('이 낚시터 최대어'), list(top, inField ? '아직 기록이 없어. 첫 기록을 세워 봐.' : '낚시터에 들어가면 볼 수 있어.'))),
      inField && heading('같이 낚시하는 사람', `${people.length}명`),
      inField && (people.length ? with_(el('div', 'folk'), ...people.map(p => with_(mark(el('div'), { key: 'folk' + p.id }), el('i', '', `Lv.${lvOf(p)}`), el('span', '', p.nick), mark(button('차단', () => onBlock(p.id, p.nick)), { block: p.id }),
        ...(admin ? [button(p.muted ? '말 풀기' : '말 막기', () => onAdmin(p.muted ? 'unmute' : 'mute', p.id)), button('내보내기', () => onAdmin('kick', p.id))] : []))))
        : lead('지금은 혼자야. 친구를 불러서 같이 낚시해 봐.')),
      inField && with_(el('p', 'invite'), mark(button(canShare ? '친구 부르기' : '초대 주소 복사', onInvite), { invite: '1' })),
      heading('내 기록'),
      with_(el('dl', 'mine-stats'), stat('낚은 물고기', `${won(s.total)}마리`), stat('월척 이상', `${won(s.big || 0)}마리`), stat('반짝이', `${won(s.shiny || 0)}마리`), stat('돌연변이', `${won(s.mutant || 0)}마리`), stat('특성 물고기', `${won(s.trait || 0)}마리`), stat('완벽한 챔질', `${won(s.perfect)}번`),
        stat('버틴 점프', `${won(s.dodge || 0)}번`), stat('판 물고기', `${won(s.sold || 0)}마리`), stat('번 코인', won(s.earned)), stat('대회 우승', `${won(s.wins)}번`))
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
  function entry(id, hint, acts, key, max = 200) {
    const input = el('input'), form = el('form', 'code');
    Object.assign(input, { id, placeholder: hint, maxLength: max, autocomplete: 'off', value: key ? draft[key] : '' });
    input.oninput = e => { e.target.sent = false; if (key) draft[key] = e.target.value; };
    // 다시 그려도 살아남는 것은 화면에 있는 입력칸이다. 그쪽을 읽는다
    const run = act => {
      const live = $(id), value = live.value.trim();
      if (!value) return;
      live.sent = !key; // 받아들여져서 다시 그려지면 비우고, 틀렸으면 글이 남는다
      act(value, live);
      if (live.isConnected && live.value.trim() === value && document.activeElement === live) live.select(); // 틀렸으면 그대로 다시 치면 된다
    };
    form.append(input, ...acts.map(([name, act]) => button(name, () => run(act))));
    form.onsubmit = e => { e.preventDefault(); run(acts[0][1]); };
    return form;
  }

  // [누르는 것, 하는 일]
  const KEYGUIDE = [
    ['낚시', [[['mouse:hold'], '꾹 눌렀다 놓으면 던지기'], [['mouse'], '찌가 쑥 들어가면 채기'], [['mouse:hold'], '누르면 감고, 놓으면 풀기'], [['A', 'D'], '달아나는 반대쪽으로 버티기'], [['F'], '잡은 고기 바로 팔기']]],
    ['움직이기', [[['W', 'A', 'S', 'D'], '걷기'], [['mouse:move'], '둘러보기'], [['Q'], '마우스 풀기, 다시 잡기'], [['E'], '부두 옆에서 배 타기, 내리기'], [['Enter'], '채팅'], [['1', '5'], '감정표현 다섯 가지'], [['H'], '글자 없이 풍경만 보기']]],
    ['창', [[['M'], '지도'], [['V'], '살림망'], [['N'], '상점'], [['G'], '장비'], [['B'], '도감'], [['J'], '과제'], [['L'], '랭킹'], [['Esc'], '설정, 창 닫기']]]
  ];
  const TOUCHGUIDE = [
    ['낚시', [[['pad:던지기'], '꾹 눌렀다 놓으면 던지기'], [['pad:챔질'], '찌가 쑥 들어가면 누르기'], [['pad:감기'], '누르면 감고, 놓으면 풀기'], [['stick'], '달아나는 반대쪽으로 밀어서 버티기']]],
    ['움직이기', [[['stick'], '걷기'], [['drag'], '화면을 끌어서 둘러보기'], [['pad:배 타기'], '부두 옆 배에 다가가면 나와']]]
  ];

  function settingsPage(data) {
    const { settings, onSet, touch } = data;
    const choice = (label, key, options) => line(label, seg(options, settings[key], v => onSet(key, v), v => ({ set: `${key}:${v}` })));
    const slider = (label, key, min, max, step, show) => {
      const input = el('input'), out = el('b', 'amount', show(settings[key]));
      Object.assign(input, { type: 'range', min, max, step, value: settings[key] });
      input.setAttribute('aria-label', label);
      input.dataset.key = 'slide' + key;
      input.oninput = e => { e.target.nextElementSibling.textContent = show(Number(e.target.value)); onSet(key, Number(e.target.value), true); };
      return line(label, with_(el('div', 'slide'), input, out));
    };
    const onOff = [[true, '켜기'], [false, '끄기']], group = (name, ...kids) => with_(el('section', 'settings'), heading(name), ...kids);
    return [
      with_(el('div', 'pause'), data.inField && mark(button('계속하기', data.onResume, 'buy big'), { pause: 'resume' }), mark(button(data.inField ? '낚시 안내 다시 보기' : '낚시 안내 보기', data.onLesson, 'big'), { pause: 'lesson' }),
        data.inField && mark(button('로비로 가기', data.onHome, 'big'), { pause: 'home' })),
      with_(el('div', 'setups'),
        group('화면',
          choice('화면 색', 'theme', [['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']]),
          choice('그래픽', 'quality', [['auto', '자동'], ['best', '최고'], ['high', '높음'], ['low', '낮음']]),
          data.canScale && choice('글자 크기', 'scale', [[.88, '작게'], [1, '보통'], [1.14, '크게']]),
          slider('시점 감도', 'sens', .4, 2.2, .1, n => `×${n.toFixed(1)}`),
          choice('화면 흔들림', 'shake', [['auto', '자동'], ['on', '켜기'], ['off', '끄기']]),
          choice('조작법', 'control', [['auto', '자동'], ['pc', 'PC'], ['touch', '모바일']])),
        group('소리',
          slider('소리 크기', 'volume', 0, 1, .05, n => `${Math.round(n * 100)}%`),
          choice('음악', 'music', onOff),
          choice('배경음', 'ambient', onOff),
          heading('차단한 사람'),
          data.blocked.length
            ? with_(el('div', 'folk'), ...data.blocked.map(b => with_(mark(el('div'), { key: 'blocked' + b.face }), el('span', '', b.nick), mark(button('차단 풀기', () => data.onUnblock(b.face)), { unblock: b.face }))))
            : lead('아직 없어. 랭킹 창의 사람 목록에서 차단할 수 있어.')),
        group('계정',
          data.account ? line('닉네임', with_(el('div', 'who'), el('b', '', data.account), button('로그아웃', data.onLogout))) : line('닉네임', el('b', '', `${data.nick} (손님)`)),
          data.account && line('닉네임 변경', entry('renameLine', '새 닉네임', [['변경', data.onRename]], '', 12)),
          ...(data.admin ? [
            line('무한 코인', seg(onOff, data.free, on => { if (on !== data.free) data.onFree(); }, v => ({ admin: 'set-free:' + v }))),
            line('무한 레벨', seg(onOff, data.god.endless, on => data.onGod('endless', on), v => ({ admin: 'set-endless:' + v }))),
            line('신 모드', seg(onOff, data.god.all, on => { if (on !== data.god.all) data.onGodMode(); }, v => ({ admin: 'set-god:' + v })))
          ] : []),
          data.admin
            ? line('관리자', with_(el('div', 'code'), button('관리자 창 열기', () => data.onOpen('admin'))))
            : line('코드 입력', entry('codeLine', '코드', [['확인', data.onCode]]))),
        with_(el('section', 'settings'), heading('조작'), ...(touch ? TOUCHGUIDE : KEYGUIDE).map(([name, rows]) => with_(el('div', 'keyset'), el('h5', '', name),
          with_(el('dl', 'keys'), ...rows.map(([keys, what]) => with_(el('div'), with_(el('dt'), ...keys.map((k, i) => [i && keys[0] === '1' ? el('span', '', '~') : null, keycap(k)]).flat()), el('dd', '', what))))))))
    ];
  }

  // ---- 관리자 ----
  // 다시 그려도 고르던 것과 쓰던 글이 남게 여기 둔다
  const draft = {
    tab: 'me', to: '', sure: '',
    make: '크라켄', makeMut: '', makeTrait: '', makeShiny: false, makeGiant: true, makeCm: 0,
    item: 'hat:crown', charm: 'dragon', rod: 'galaxy', power: 'fly', fish: '', fishCm: 0, coins: '', levels: '',
    luck: 5, coin: 1, xp: 1, bite: 1, big: 1, shiny: 1, mutant: 1, m: 10, eventFish: '', eventCm: 0,
    place: 'sea', voice: '', notice: '', minutes: 10
  };
  const PRESETS = [['행운 데이', { luck: 5 }], ['코인 데이', { coin: 3 }], ['경험치 데이', { xp: 3 }], ['입질 데이', { bite: 3 }], ['대물 데이', { big: 5 }], ['반짝이 데이', { shiny: 10 }], ['돌연변이 데이', { mutant: 10 }], ['전부 다', { luck: 5, coin: 3, xp: 3, bite: 3, big: 3, shiny: 3, mutant: 3 }], ['최대로', { luck: 1000, coin: 1000, xp: 1000, bite: 1000, big: 1000, shiny: 1000, mutant: 1000 }]];
  const BODY = [[.1, '콩알'], [.4, '꼬마'], [1, '보통'], [2.5, '거인'], [6, '초대형'], [15, '빌딩'], [30, '산']];
  const LONGS = [[0, '원래대로'], [30, '30cm'], [100, '1m'], [1000, '10m'], [10000, '100m'], [100000, '1km']];
  const POWER = { fly: '하늘 날기', water: '물 위 걷기', ghost: '벽 통과', tough: '줄 안 끊기기', instant: '던지면 바로 입질', yank: '채면 바로 끌어올리기' };
  const SHOW = [['fireworks', '불꽃놀이'], ['coins', '코인 비'], ['fish', '물고기 비'], ['hearts', '하트 비'], ['petals', '꽃비'], ['meteor', '유성우'], ['lightning', '번개'], ['quake', '지진'], ['snow', '함박눈'], ['confetti', '색종이'], ['bubbles', '비눗방울'], ['leaves', '낙엽']];
  const BEASTS = [['kraken', '크라켄'], ['leviathan', '레비아탄'], ['whale', '고래'], ['tornado', '회오리'], ['ufo', 'UFO']];
  const TIMES = [['auto', '자동'], ['dawn', '새벽'], ['day', '낮'], ['dusk', '노을'], ['night', '밤'], ...Array.from({ length: 24 }, (_, h) => ['h' + h, `${h}시`])];

  function adminPage(data) {
    if (!data.admin) return [lead('관리자만 볼 수 있어')];
    const { event, sky, people: crowd = [], save, god } = data;
    const set = (key, value) => { draft[key] = value; redraw(); };
    const act = (name, id, run, cls) => mark(button(name, run, cls), { admin: id });
    const pick = (options, now, run, id) => seg(options, now, run, v => ({ admin: `${id}:${v}` }));
    const times = list => list.map(n => [n, '×' + n]), rows = (...kids) => with_(el('div', 'settings'), ...kids), chips = (...kids) => with_(el('div', 'chips'), ...kids), both = (...kids) => with_(el('div', 'code'), ...kids);
    const toggle = (name, id, on, run) => line(name, act(on ? '켜짐' : '꺼짐', id, run, on ? 'selected' : ''));
    const power = (name, key) => toggle(name, key, god[key], () => data.onGod(key, !god[key]));
    // 되돌릴 수 없는 것은 한 번 더 물어본다
    const sure = (name, id, run, cls) => act(draft.sure === id ? '정말? 한 번 더' : name, id, () => { if (draft.sure !== id) return set('sure', id); draft.sure = ''; run(); redraw(); }, draft.sure === id ? 'bad' : cls);
    const muts = first => [['', first], ...DATA.muts.map(m => [m.id, `${m.name} (값 ×${m.mult})`])], traits = first => [['', first], ...DATA.traits.map(t => [t.id, `${t.name} (값 ×${t.mult})`])];
    // 물고기 크기: 단추로 고르거나 '7m' 처럼 직접 쓴다
    const length = (id, now, run) => {
      const known = LONGS.some(([n]) => n === now);
      return line('크기', with_(el('div', 'lengths'), pick(known ? LONGS : [...LONGS, [now, DATA.long(now)]], now, run, id),
        entry(id + 'Line', '직접 쓰기 (예: 45, 7m, 3km)', [['적용', value => { const cm = DATA.readCm(value); if (cm) run(cm); else toast('45, 7m, 3km 처럼 써 줘 (1cm~1000km)', 'bad'); }]])));
    };
    const pages = {
      me() {
        return [
          chips(act(god.all ? '신 모드 끄기' : '신 모드 한 번에 켜기', 'god', () => data.onGodMode(), god.all ? 'selected' : 'buy'),
            act('장비 전부 해금', 'unlock', () => data.onUnlock()), act('가진 장비 전부 +10', 'forge', () => data.onForge()), act('도감 전부 채우기', 'dex', () => data.onDex()), act('과제 바로 끝내기', 'quests', () => data.onQuests()),
            act('업적 전부 달성', 'awards', () => data.onAwards()), act('부적 전부 켜기 (1시간)', 'charms', () => data.onCharms()), act('살림망 전부 팔기', 'sell-all', () => data.onSell('all'))),
          heading('코인과 레벨'),
          rows(
            toggle('무한 코인', 'free', data.free, () => data.onFree()),
            toggle('무한 레벨', 'endless', god.endless, () => data.onGod('endless', !god.endless)),
            line('내 코인 정하기', entry('coinLine', `지금 ${data.free ? '무한' : Num.short(save.coins)}`, [['적용', data.onCoins]])),
            line('내 레벨 정하기', entry('levelLine', `지금 ${god.endless ? '무한' : Num.short(Progress.level(save.xp).exact)}`, [['적용', data.onLevel]])),
            lead(`숫자를 쓰면 딱 그만큼 들어가 (${Num.DIGITS}자리까지). 끝없이 쓰려면 "무한"이라고 써.`),
            line('물고기 값', pick(times([1, 2, 10, 100, 1000]), god.pay, n => data.onGod('pay', n), 'pay')),
            line('경험치', pick(times([1, 2, 10, 100, 1000]), god.learn, n => data.onGod('learn', n), 'learn')),
            line('행운', pick(times([1, 5, 10, 100, 1000]), data.myLuck, n => data.onMyLuck(n), 'my-luck'))),
          heading('낚시'),
          rows(
            line('관리자의 낚싯대', act(save.use.rod === 'admin' ? '들고 있음' : '들기', 'rod', () => data.onBuy('rod', 'admin'), save.use.rod === 'admin' ? 'selected' : '')),
            toggle('자동 낚시', 'robot', data.robot, () => data.onRobot()),
            power('던지면 바로 입질', 'instant'), power('채면 바로 끌어올리기', 'yank'), power('줄 절대 안 끊기기', 'tough'),
            power(`살림망 ${DATA.BAG_HUGE}칸`, 'bag')),
          heading('몸과 움직임'),
          rows(
            power('하늘 날기 (보는 쪽으로)', 'fly'), power('물 위 걷기', 'water'), power('벽 통과', 'ghost'), power('투명해지기', 'hidden'),
            toggle('이름 위 왕관', 'crown', data.crown, () => data.onCrown()),
            line('걷는 속도', pick(times([1, 2, 3, 5, 10]), god.speed, n => data.onGod('speed', n), 'speed')),
            line('몸 크기 (남에게도 보여)', with_(el('div', 'lengths'), pick(BODY, god.size, n => data.onGod('size', n), 'size'),
              entry('bodyLine', `배수 직접 쓰기 (지금 ×${god.size})`, [['적용', value => { const n = Number(value); if (n >= Boost.SIZE[0] && n <= Boost.SIZE[1]) data.onGod('size', n); else toast(`${Boost.SIZE[0]}부터 ${Boost.SIZE[1]}까지 쓸 수 있어`, 'bad'); }]]))),
            line('순간이동', chips(...DATA.places.map(p => act(p.name, 'go:' + p.id, () => data.onGo(p.id)))))),
          rows(with_(el('div', 'setting acts'), act('채팅 지우기', 'clear', () => data.onAdmin('clear')), sure('관리자 끄기', 'drop', () => data.onDrop())))
        ];
      },
      fish() {
        const made = () => ({ name: draft.make, mut: draft.makeMut, trait: draft.makeTrait, shiny: draft.makeShiny, giant: draft.makeGiant, cm: draft.makeCm });
        const kind = DATA.kindOf(draft.make), look = Fishing.craft(made(), () => .5);
        return [
          heading('이제부터 낚는 물고기', '바꾸면 바로 적용돼'),
          rows(
            line('어종', choose('wantFish', allFish('아무거나'), data.want, v => data.onWant(v))),
            line('등급', pick([[0, '아무거나'], ...DATA.rarity.map((r, i) => [i, r.name]).slice(1)], god.tier, n => data.onGod('tier', n), 'tier')),
            length('fate', god.cm, n => data.onGod('cm', n)),
            !god.cm && power('늘 괴물 크기', 'giant'),
            power('늘 반짝이', 'shiny'),
            line('돌연변이', choose('godMut', muts('가끔 (원래대로)'), god.mut || '', v => data.onGod('mut', v))),
            line('특성', choose('godTrait', traits('가끔 (원래대로)'), god.trait || '', v => data.onGod('trait', v))),
            line('한 번에 몇 마리', pick([1, 2, 5, 10, 50].map(n => [n, n + '마리']), god.many, n => data.onGod('many', n), 'many')),
            line('던지지 않고 바로', chips(...[1, 10, 100].map(n => act(n + '마리 낚기', 'catch:' + n, () => data.onCatch(n))))),
            with_(el('div', 'setting acts'), act('물고기 떼 부르기 (5분)', 'school', () => data.onSchool()), act('전부 원래대로', 'reset', () => data.onReset()))),
          heading('물고기 만들기', '고른 그대로 살림망에 들어가'),
          with_(mark(el('div', 'made'), { key: 'made' }), fishArt(kind, { shiny: look.shiny, mut: look.mut, w: 420, h: 192 }), with_(el('div'), el('strong', '', DATA.title(look)), el('small', '', `${DATA.rarity[look.rarity].name}, ${DATA.long(look.cm)}, ${won(Progress.value(look).worth)} 코인`), el('small', '', `보통 ${DATA.long(kind.minCm)}~${DATA.long(kind.maxCm)}`))),
          rows(
            line('어종', choose('makeFish', allFish('고르기').slice(1), draft.make, v => set('make', v))),
            length('make', draft.makeCm, n => set('makeCm', n)),
            !draft.makeCm && toggle('괴물 크기', 'make-giant', draft.makeGiant, () => set('makeGiant', !draft.makeGiant)),
            toggle('반짝이', 'make-shiny', draft.makeShiny, () => set('makeShiny', !draft.makeShiny)),
            line('돌연변이', choose('makeMut', muts('없음'), draft.makeMut, v => set('makeMut', v))),
            line('특성', choose('makeTrait', traits('없음'), draft.makeTrait, v => set('makeTrait', v))),
            with_(el('div', 'setting acts'), act('1마리 넣기', 'make:1', () => data.onMake(made(), 1), 'buy'), act('10마리 넣기', 'make:10', () => data.onMake(made(), 10)),
              act('이 낚시터 모두에게 선물', 'make-all', () => data.onGift('', wrap())), act('모든 낚시터에 선물', 'make-world', () => data.onGift('', wrap(), true))))
        ];
      },
      folk() {
        const who = crowd.find(p => p.id === draft.to), wide = draft.to === '*', to = who ? who.id : '', name = who ? who.nick : wide ? '모든 낚시터' : '이 낚시터 모두';
        const gift = what => { if (what) data.onGift(to, what, wide); };
        const number = (value, make) => { const n = Num.read(value); if (n && n !== Infinity) gift(make(n)); else toast(`1 이상의 숫자로 써 줘 (${Num.DIGITS}자리까지)`, 'bad'); };
        const levels = (value, key, top) => { const n = Number(value.replace(/,/g, '')); if (Number.isInteger(n) && n >= 1 && n <= top) gift({ [key]: n }); else toast(`1부터 ${won(top)} 사이 숫자로 써 줘`, 'bad'); };
        const things = [['릴', 'reel'], ['미끼', 'bait'], ['모자', 'hat'], ['찌', 'float']].map(([label, kind]) => [label, LISTS[kind].filter(x => x.price).map(x => [`${kind}:${x.id}`, x.name])]);
        const aim = (id, label, small) => with_(mark(button(label, () => set('to', id), id === draft.to || (!id && !who && !wide) ? 'selected' : ''), { admin: 'to:' + id, key: 'to' + id }), small && el('small', '', small));
        return [
          heading('누구에게', `이 낚시터에 ${crowd.length}명`),
          chips(aim('', '이 낚시터 모두'), aim('*', '모든 낚시터'), ...crowd.map(p => aim(p.id, p.nick, ` Lv.${lvOf(p)}`))),
          heading(`${name}에게 선물`),
          rows(
            line('코인', entry('giftLine', '얼마나 (예: 10000)', [['주기', value => number(value, n => ({ coin: Num.pack('', n) }))], ...(who ? [['이만큼으로 바꾸기', value => number(value, n => ({ money: Num.pack('', n) }))]] : [])], 'coins')),
            line('레벨', entry('giftLevel', '몇 레벨 (예: 10)', [['올리기', value => levels(value, 'up', 1000000)], ...(who ? [['이 레벨로 바꾸기', value => levels(value, 'level', 1000000000)]] : [])], 'levels')),
            line('바로 주기', chips(act('행운 ×5 (10분)', 'luck-gift', () => gift({ luck: 5, m: 10 })), act('행운 ×100 (10분)', 'luck-more', () => gift({ luck: 100, m: 10 })), act('상점 장비 전부', 'all-gift', () => gift({ all: 1 })), act(`만든 물고기 (${draft.make})`, 'make-gift', () => gift(wrap())))),
            line('낚싯대', both(choose('giftRod', LISTS.rod.map(r => [r.id, r.name]), draft.rod, v => { draft.rod = v; }), act('주기', 'rod-gift', () => gift({ rod: draft.rod })))),
            line('장비', both(choose('giftItem', things, draft.item, v => { draft.item = v; }), act('주기', 'item-gift', () => gift({ item: draft.item })))),
            line('부적 (30분)', both(choose('giftCharm', DATA.charms.map(c => [c.id, c.name]), draft.charm, v => { draft.charm = v; }), act('주기', 'charm-gift', () => gift({ charm: draft.charm, m: 30 })))),
            line('능력 빌려주기 (10분)', both(choose('giftPower', Object.entries(POWER), draft.power, v => { draft.power = v; }), act('빌려주기', 'power-gift', () => gift({ power: draft.power, m: 10 }))))),
          heading(`${name}에게 물게 하기`, '10분 동안 이 물고기만'),
          rows(
            line('어종', choose('giftFish', allFish('고르기'), draft.fish, v => set('fish', v))),
            length('bitten', draft.fishCm, n => set('fishCm', n)),
            with_(el('div', 'setting acts'), act('물게 하기', 'fish-gift', () => (draft.fish ? gift({ fish: draft.fish, m: 10, ...(draft.fishCm && { cm: draft.fishCm }) }) : toast('물고기를 먼저 골라 줘')), 'buy'))),
          heading(who ? `${name}에게 할 것` : `${name}에게 장난`),
          rows(
            line('몸 크기 (10분)', chips(...BODY.map(([n, label]) => act(label, 'body:' + n, () => data.onSize(to, n, wide))))),
            line('부르기', chips(act('여기로 소환', 'summon', () => data.onSummon(to, wide)), who && act('저 사람에게 가기', 'visit', () => data.onVisit(who.id)), act('10초 얼리기', 'freeze', () => data.onFreeze(to, wide)))),
            who && line('시간', pick([5, 10, 30, 60, 120].map(n => [n, n + '분']), draft.minutes, n => set('minutes', n), 'minutes')),
            who && with_(el('div', 'setting acts'), act(who.muted ? '말 풀기' : '말 막기', 'mute', () => data.onAdmin(who.muted ? 'unmute' : 'mute', who.id, String(draft.minutes))), sure('내보내기', 'kick', () => data.onAdmin('kick', who.id, String(draft.minutes)))),
            !who && lead('한 사람을 고르면 코인·레벨 바꾸기, 말 막기, 내보내기도 나와.'))
        ];
      },
      world() {
        const running = event ? Boost.words(event) : '', now = { weather: 'auto', time: 'auto', ...(sky && { weather: sky.weather, time: sky.time }) };
        const setSky = part => { Object.assign(now, part); data.onSky({ weather: now.weather, time: now.time }); }; // 잇달아 눌러도 앞에 고른 것이 남는다
        const plan = () => ({ ...Object.fromEntries(Boost.KEYS.map(k => [k, draft[k]])), m: draft.m, ...(draft.eventFish && { fish: draft.eventFish }), ...(draft.eventCm && { cm: draft.eventCm }) });
        const names = { luck: '행운 (희귀 이상)', coin: '코인', xp: '경험치', bite: '입질 속도', big: '큰 물고기', shiny: '반짝이', mutant: '돌연변이' };
        return [
          lead('여기 있는 것은 모든 낚시터에 한꺼번에 적용돼.'),
          heading('나타나게 하기'),
          chips(...BEASTS.map(([kind, name]) => act(name, 'show:' + kind, () => data.onShow(kind))), ...SHOW.map(([kind, name]) => act(name, 'show:' + kind, () => data.onShow(kind)))),
          heading('말하기'),
          with_(el('div', 'says'), entry('voiceLine', '화면에 크게 띄울 말', [['크게 띄우기', (value, input) => { data.onVoice(value); input.value = draft.voice = ''; }]], 'voice'),
          entry('noticeLine', '채팅창에 남길 공지', [['모든 낚시터', (value, input) => { data.onNotice(value, true); input.value = draft.notice = ''; }], ['여기만', (value, input) => { data.onNotice(value, false); input.value = draft.notice = ''; }]], 'notice')),
          heading('이벤트'),
          with_(el('section', running ? 'contest on' : 'contest'), icon('gift'), with_(el('div'), el('strong', '', running ? '이벤트 진행 중' : '꺼져 있어'),
            el('small', '', running || '지금 접속한 사람, 나중에 들어온 사람 모두 적용돼.')), running && event.left ? el('b', '', clock(event.left)) : null),
          chips(...PRESETS.map(([name, spec], i) => act(name, 'preset:' + i, () => { Object.assign(draft, Boost.none(), spec); redraw(); }))),
          rows(
            ...Boost.KEYS.map(k => line(names[k], pick(times([1, 2, 3, 5, 10, 100, 1000]), draft[k], n => set(k, n), k))),
            line('이 물고기만 물기', choose('eventFish', allFish('안 정함'), draft.eventFish, v => set('eventFish', v))),
            length('event', draft.eventCm, n => set('eventCm', n)),
            line('시간', pick([[5, '5분'], [10, '10분'], [30, '30분'], [60, '1시간'], [1440, '하루']], draft.m, n => set('m', n), 'm')),
            with_(el('div', 'setting acts'), act('이벤트 시작', 'event', () => { const p = plan(); if (Boost.words(p)) data.onEvent(p); else toast('배수나 물고기를 하나는 골라 줘'); }, 'buy'), running && act('이벤트 끄기', 'event-stop', () => data.onEvent(null)))),
          heading('날씨와 시각'),
          rows(
            line('날씨', pick([['auto', '자동'], ['clear', '맑음'], ['cloudy', '흐림'], ['rain', '비'], ['fog', '안개']], now.weather, weather => setSky({ weather }), 'weather')),
            line('시각', choose('skyTime', TIMES, now.time, time => setSky({ time })))),
          heading('대회와 여행'),
          rows(
            line('번개 대회', act('3분 대회 열기', 'contest', () => data.onContest())),
            line('모두 다른 낚시터로', both(choose('sendPlace', DATA.places.map(p => [p.id, p.name]), draft.place, v => { draft.place = v; }), sure('보내기', 'send-world', () => data.onSend(draft.place)))))
        ];
      }
    };
    const wrap = () => ({ make: draft.make, mut: draft.makeMut, trait: draft.makeTrait, shiny: draft.makeShiny ? 1 : 0, giant: draft.makeGiant ? 1 : 0, ...(draft.makeCm && { cm: draft.makeCm }) });
    const nav = with_(mark(el('div', 'chips shelves'), { key: 'rooms' }), ...[['me', '나'], ['fish', '물고기'], ['folk', '사람들'], ['world', '세상']].map(([id, name]) =>
      mark(button(name, () => { draft.tab = id; draft.sure = ''; $('panelBody').scrollTop = 0; redraw(); }, draft.tab === id ? 'selected' : ''), { admin: 'tab:' + id, key: 'tab' + id })));
    return [nav, ...pages[draft.tab]().filter(Boolean).map((e, i) => (e.dataset.key ? e : mark(e, { key: draft.tab + i })))];
  }

  // ---- 창 ----
  const PAGES = { map: mapPage, bag: bagPage, shop: shopPage, gear: gearPage, dex: dexPage, quests: questPage, rank: rankPage, settings: settingsPage, admin: adminPage };
  const TITLES = { map: '지도', bag: '살림망', shop: '상점', gear: '장비', dex: '도감', quests: '과제', rank: '랭킹', settings: '설정', admin: '관리자' };
  let openTab = null, given = null, closing, memo = null;
  const redraw = () => { if (openTab) open(openTab, given); };

  // data.aim: 지금 할 일이 가리키는 것('bait:paste', 'forge:rod', 'place:river', 'sell:all'). 새로 열 때 그것이 있는 칸부터 보여 준다
  let shelfNext = ''; // 장비 창에서 "상점에서 더 보기" 를 눌렀을 때 바로 갈 칸
  function focusOn(tab, data) {
    const [kind, id] = (data.aim || '').split(':');
    if (tab === 'shop') shelf = shelfNext || (LISTS[kind] ? kind : 'pick');
    if (tab === 'gear' && kind === 'forge') gearKind = id;
    if (tab === 'map') mapPick = kind === 'place' ? id : '';
    shelfNext = '';
  }

  // 고른 색인 자리로 종이가 미끄러진다
  function ink(still) {
    const on = $('tabs').querySelector('.selected'), i = $('tabInk');
    if (!on) return;
    i.classList.toggle('still', !!still);
    i.style.cssText = `width:${on.offsetWidth}px;height:${on.offsetHeight}px;transform:translate(${on.offsetLeft}px,${on.offsetTop}px)`;
  }
  root.addEventListener('resize', () => openTab && ink(true));

  // 판 물고기는 칸에서 튀어 올라 위의 코인으로 빨려 든다
  function flyOff(body, kids) {
    const keep = new Set(kids.flatMap(k => Array.from(k.querySelectorAll ? k.querySelectorAll('.slot') : []).map(s => s.dataset.key))), view = body.getBoundingClientRect(), to = $('panelCoins').getBoundingClientRect();
    const gone = Array.from(body.querySelectorAll('.slot[data-key]')).filter(s => !keep.has(s.dataset.key)).map(s => s.querySelector('canvas')).filter(Boolean);
    let n = 0;
    for (const c of gone) {
      const r = c.getBoundingClientRect();
      if (r.bottom < view.top || r.top > view.bottom || n >= 16) continue;
      const f = document.createElement('canvas');
      f.width = c.width; f.height = c.height; f.className = 'flyer';
      f.getContext('2d').drawImage(c, 0, 0);
      f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
      document.body.append(f);
      const x = to.left + to.width / 2 - r.left - r.width / 2, y = to.top + to.height / 2 - r.top - r.height / 2;
      const a = f.animate([{ transform: 'none' }, { transform: `translate(${x * .12}px,${y * .1 - 26}px) rotate(-8deg) scale(.9)`, offset: .3 }, { transform: `translate(${x}px,${y}px) rotate(18deg) scale(.08)`, opacity: .5 }], { duration: 430, delay: n++ * 24, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'backwards' });
      a.onfinish = a.oncancel = () => f.remove();
    }
    if (n) setTimeout(() => Dom.bump($('panelCoins'), 1.22), 400 + n * 24);
  }

  function open(tab, data) {
    const order = Array.from($('tabs').querySelectorAll('button')).map(b => b.dataset.tab), way = Math.sign(order.indexOf(tab) - order.indexOf(openTab)) || 1;
    const same = openTab === tab, fresh = !openTab, body = $('panelBody'), held = body.contains(document.activeElement);
    if (fresh) { dexPlace = 'all'; dexPick = dexMut = ''; clearTimeout(closing); $('panel').classList.remove('closing'); }
    if (!same) { tryHat = ''; focusOn(tab, data); }
    openTab = tab;
    given = data;
    show('panel', true);
    document.body.classList.add('paneled');
    for (const b of $('tabs').querySelectorAll('button')) {
      const on = b.dataset.tab === tab, want = !on && data.goal && data.goal.open === b.dataset.tab;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
      b.classList.toggle('want', !!want);
      if (on && !same) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    ink(fresh);
    text('panelTitle', TITLES[tab]);
    const kids = PAGES[tab](data).filter(Boolean);
    if (same && tab === 'bag') flyOff(body, kids);
    if (same) patch(body, kids);
    else {
      body.dataset.tab = tab;
      body.replaceChildren(...kids);
      body.scrollTop = 0;
      if (!fresh) move(body, [{ opacity: 0, transform: `translateX(${way * 30}px)` }, { opacity: 1, transform: 'none' }], 240);
      const aim = body.querySelector('.aim');
      if (aim) aim.scrollIntoView({ block: 'nearest' });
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
      const e = $('panelBody').querySelector(`[data-key="bench${key.split(':')[0]}"]`);
      if (!e) continue;
      move(e, [{ boxShadow: '0 0 0 0 #f2bf62' }, { boxShadow: '0 0 34px 0 rgba(242,191,98,.65)', offset: .3 }, { boxShadow: '0 0 0 0 rgba(242,191,98,0)' }], 620);
      move(e.querySelector('.item-art'), [{ transform: 'none' }, { transform: 'rotate(-9deg) scale(1.16)' }, { transform: 'rotate(4deg) scale(1.04)' }, { transform: 'none' }], 420);
      move(e.querySelector('.plus'), [{ transform: 'scale(1)' }, { transform: 'scale(1.7)' }, { transform: 'scale(1)' }], 420);
    }
  }

  function close() {
    if (!openTab) return;
    openTab = null;
    document.body.classList.remove('paneled');
    const box = $('panel');
    if (box.contains(document.activeElement)) document.activeElement.blur();
    box.classList.add('closing'); // 사라지는 동안에도 눌림은 뒤로 지나간다
    clearTimeout(closing);
    closing = setTimeout(() => { show('panel', false); box.classList.remove('closing'); $('panelBody').replaceChildren(); }, 170);
  }

  // 창이 열려 있으면 Tab 이 뒤로 새지 않는다
  $('panel').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const all = Array.from($('panel').querySelectorAll('button, input, select')).filter(x => !x.disabled && x.offsetParent), first = all[0], last = all[all.length - 1], now = document.activeElement;
    if (e.shiftKey ? now === first || !all.includes(now) : now === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  });

  // 옆 탭: Q 와 E 로 넘긴다
  function beside(step) {
    const ids = Array.from($('tabs').querySelectorAll('button')).filter(b => b.offsetParent).map(b => b.dataset.tab);
    return ids[(ids.indexOf(openTab) + step + ids.length) % ids.length];
  }

  root.Pages = { open, close, tab: () => openTab, beside };
})(this);
