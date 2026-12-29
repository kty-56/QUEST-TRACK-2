// 옷장: 몸·얼굴·머리를 고르고, 옷은 사기 전에 입어 본다. 그리기만 하고 사고 바꾸는 일은 main.js 가 한다
(function (root) {
  'use strict';
  const { $, el, with_, icon, coin, mark, button, wide } = Dom;
  const SHELVES = [['body', '얼굴'], ['hair', '머리'], ['top', '윗옷'], ['bot', '바지'], ['vest', '조끼'], ['shoe', '신발'], ['hat', '모자'], ['glass', '안경']];
  const NEAR = { body: 'head', hair: 'head', glass: 'head', hat: 'head', top: 'top', vest: 'top', bot: 'legs', shoe: 'feet' };
  let shelf = '', tried = {}; // tried: 아직 안 샀지만 거울에서 입어 보는 옷. 종류 → { id, color }

  // 작은 사진. 없음은 빈 동그라미
  function thumb(key) {
    const i = Look.THUMBS.indexOf(key), e = el('i', i < 0 ? 'thumb none' : 'thumb');
    if (i >= 0) e.style.backgroundPosition = `${i % 8 / 7 * 100}% ${Math.floor(i / 8) / (Math.ceil(Look.THUMBS.length / 8) - 1) * 100}%`;
    return e;
  }

  // 거울에 비친 차림: 지금 입은 것에 입어 보는 것을 겹친다
  function worn(save, bare) {
    const style = { ...save.style, c: { ...save.style.c } }, use = { ...save.use };
    for (const [kind, t] of Object.entries(tried)) { use[kind] = t.id; style.c[kind] = t.color; }
    if (bare) use.hat = 'none'; // 얼굴과 머리를 고를 때는 모자를 벗겨서 보여 준다
    return Look.dress({ style, use });
  }
  const mirror = () => mark(with_(el('div', 'mirror'), el('canvas')), { key: 'mirror' });
  function reflect(data) {
    const c = $('panelBody').querySelector('.mirror canvas');
    if (c) Portrait.show(c, worn(data.save, data.tab === 'look' && (shelf === 'hair' || shelf === 'body')), data.tab === 'look' ? NEAR[shelf] : 'all');
  }

  // 색 고르기
  const swatches = (colors, now, pick, name) => with_(el('div', 'swatches'), ...colors.map((c, i) => {
    const b = mark(button('', () => pick(i), i === now ? 'on' : ''), { color: i, key: name + i });
    b.style.setProperty('--dye', c.color);
    b.title = c.name;
    b.setAttribute('aria-label', c.name);
    b.setAttribute('aria-pressed', i === now);
    return b;
  }));

  function page(data, redraw) {
    const { save, onStyle, onBuy, admin, free } = data, s = save.style, level = admin ? Infinity : Progress.level(save.xp).level;
    if (!shelf) shelf = 'body';
    const kind = shelf, clothes = Look.LISTS[kind];
    const shelves = with_(mark(el('div', 'chips shelves'), { key: 'shelves' }), ...SHELVES.map(([id, name]) => mark(button(name, () => { shelf = id; redraw(); $('panelBody').querySelector('.looks').scrollTop = 0; }, id === shelf ? 'selected' : ''), { closet: id, key: 'closet' + id })));
    const tile = (key, name, on, run, note, extra = '') => {
      const b = mark(with_(button('', run, ['look', on && 'on', extra].filter(Boolean).join(' ')), thumb(key), el('strong', '', name), note), { look: key, key });
      b.setAttribute('aria-pressed', !!on);
      return b;
    };
    let grid, foot;
    if (kind === 'body') {
      grid = [
        with_(mark(el('div', 'seg'), { key: 'bodies' }), ...Look.bodies.map(b => { const e = mark(button(b.name, () => onStyle({ g: b.id }), s.g === b.id ? 'selected' : ''), { body: b.id }); e.setAttribute('aria-pressed', s.g === b.id); return e; })),
        with_(mark(el('div', 'looks faces'), { key: 'faces' + s.g }), ...Array.from({ length: Look.faces }, (_, i) => tile(`face:${s.g}${i}`, `얼굴 ${i + 1}`, s.face === i, () => onStyle({ face: i }))))
      ];
      foot = [el('strong', '', '살빛'), swatches(Look.tones, s.tone, i => onStyle({ tone: i }), 'tone'),
        el('strong', '', '눈썹'), with_(el('div', 'seg'), ...['가는 눈썹', '짙은 눈썹'].slice(0, Look.brows).map((name, i) => mark(button(name, () => onStyle({ brow: i }), s.brow === i ? 'selected' : ''), { brow: i })))];
    } else if (kind === 'hair') {
      grid = [with_(mark(el('div', 'looks'), { key: 'hairs' }), ...Look.hairs.map(h => tile('hair:' + h.id, h.name, s.hair === h.id, () => onStyle({ hair: h.id }))))];
      foot = [el('strong', '', '머리 색'), swatches(Look.dyes, s.dye, i => onStyle({ dye: i }), 'dye')];
    } else {
      const now = tried[kind] ? tried[kind].id : save.use[kind], x = clothes.find(c => c.id === now), own = save.own[kind].includes(now), locked = !own && level < (x.lv || 1), color = tried[kind] ? tried[kind].color : s.c[kind];
      grid = [with_(mark(el('div', 'looks'), { key: 'rack' + kind }), ...clothes.map(c => {
        const mine = save.own[kind].includes(c.id), shut = !mine && level < (c.lv || 1), on = c.id === now;
        const note = on && !tried[kind] ? el('small', 'using', '입는 중') : mine ? el('small', '', '가진 것') : shut ? with_(el('small', 'shut'), icon('lock'), `Lv.${c.lv}부터`) : with_(el('small', 'cost'), coin(c.price));
        // 가진 옷은 누르면 바로 갈아입고, 아닌 옷은 거울에서 입어 본다
        return tile(c.id === 'none' ? 'none:' + kind : `${kind}:${c.id}`, c.name, on, () => {
          if (mine) { delete tried[kind]; if (save.use[kind] === c.id) redraw(); else onBuy(kind, c.id); }
          else { tried[kind] = { id: c.id, color: 0 }; redraw(); }
        }, note, !mine && 'new');
      }))];
      const lack = own || locked || free ? 0 : Num.lack(save.coins, x.price);
      const buy = own ? null : mark(button('', () => { const c = tried[kind] ? tried[kind].color : 0; if (onBuy(kind, x.id, c)) { delete tried[kind]; Portrait.cheer(); redraw(); } }, locked ? 'lock big' : lack ? 'buy big poor' : 'buy big'), { item: `${kind}:${x.id}` });
      if (buy) with_(buy, ...(locked ? [icon('lock'), el('span', '', `Lv.${x.lv}부터 살 수 있어`)] : [el('span', '', '사기'), coin(x.price)]));
      foot = [with_(el('p', 'now-worn'), el('strong', '', x.name), el('small', '', tried[kind] ? '입어 보는 중' : now === 'none' ? '' : '입는 중')),
        x.colors && swatches(x.colors, (color || 0) % x.colors.length, i => { if (tried[kind]) { tried[kind].color = i; redraw(); } else onStyle({ c: { ...s.c, [kind]: i } }); }, 'cloth'),
        buy, lack > 0 && with_(el('div', 'saving'), with_(el('span', 'bar'), wide(el('u'), Number(save.coins) / x.price)), el('small', '', `${Dom.won(lack)} 코인 더 모으면 살 수 있어`)),
        tried[kind] && mark(button('벗기', () => { delete tried[kind]; redraw(); }, 'quiet'), { undress: kind })];
    }
    return [with_(mark(el('div', 'closet'), { key: 'closet' }), with_(el('div', 'closet-me'), mirror(), with_(mark(el('div', 'closet-foot'), { key: 'foot' + kind }), ...foot)), with_(el('div', 'closet-rack'), shelves, ...grid))];
  }

  root.Closet = { page, mirror, reflect, thumb, start() { tried = {}; }, open(kind) { shelf = kind; } };
})(this);
