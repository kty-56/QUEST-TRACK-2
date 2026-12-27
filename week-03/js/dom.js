// 화면을 만드는 작은 도구. 낚시 화면(ui.js)과 창(pages.js)이 함께 쓴다.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  const won = n => Math.round(n).toLocaleString('ko-KR');
  const short = n => (n < 1e8 ? won(n) : new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 }).format(n));
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  // 화면 흔들림을 끈 사람(main.js 의 steady). 떨림과 화면을 크게 쓸고 지나가는 것만 뺀다
  const still = { get matches() { return document.documentElement.classList.contains('calm'); } };

  // 남이 보낸 글은 항상 textContent 로만 넣는다
  function el(tag, cls, value) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value !== undefined) e.textContent = value;
    return e;
  }
  const with_ = (e, ...kids) => { e.append(...kids.filter(k => k !== null && k !== undefined && k !== false && k !== '')); return e; };
  const art = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };
  const icon = name => art(FishArt.icon(name));
  const mark = (e, data) => { Object.assign(e.dataset, data); return e; };
  const wide = (u, k) => { u.style.width = Math.max(0, Math.min(1, k)) * 100 + '%'; return u; };
  const bar = (k, cls) => with_(el('span', 'bar'), wide(el('u', cls), k));
  const coin = n => with_(el('span', 'price'), el('i', 'coin'), el('b', '', won(n)));
  // 눌러서 고른 단추에 초점이 남으면 Space 가 낚시 대신 그 단추를 또 누른다. 키보드로 고른 때만 남긴다
  const button = (label, onclick, cls) => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.onclick = e => { if (e.detail) e.currentTarget.blur(); onclick(); };
    return b;
  };

  // ---- 무엇을 누르는지 보여 주는 그림 ----
  // 안내에 나오는 자판·마우스·화면 단추는 어디서나 같은 그림이다
  const MOUSE = '<svg class="mouse" viewBox="-2 -2 28 38" aria-hidden="true"><path class="m-body" d="M12 1C5.500 1 1.500 5.500 1.500 12v9.500C1.500 28.500 6 33 12 33s10.500-4.500 10.500-11.500V12C22.500 5.500 18.500 1 12 1z"/><path class="m-left" d="M11.200 1C5.200 1.300 1.500 5.700 1.500 12v2.200h9.700z"/><path class="m-line" d="M12 1v13.200M1.500 14.200h21"/></svg>';
  const STICK = '<svg class="ministick" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15.500"/><circle class="s-knob" cx="17" cy="17" r="7"/></svg>';
  const DRAG = '<svg class="ministick drag" viewBox="0 0 44 34" aria-hidden="true"><path d="M9 11l-6 6 6 6M35 11l6 6-6 6M4 17h36"/><circle class="s-knob" cx="22" cy="17" r="7"/></svg>';
  function keycap(token) {
    const [name, how = ''] = token.split(':');
    if (name === 'mouse') { const m = art(MOUSE); m.classList.add('m-' + (how || 'tap')); return m; }
    if (name === 'pad') return el('span', 'pad', how);
    if (name === 'stick') { const s = art(STICK); if (how) s.classList.add('s-' + how); return s; }
    if (name === 'drag') return art(DRAG);
    return el('kbd', name.length > 1 ? 'long' : '', name);
  }

  // ---- 다시 그리기 ----
  // 같은 창을 다시 그릴 때는 달라진 곳만 고친다. 스크롤·초점·쓰던 글(한글 조합 포함)이 그대로 남고 막대는 스르륵 움직인다
  const HANDLERS = ['onclick', 'oninput', 'onsubmit', 'onchange', 'onpointerenter', 'onfocus'];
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

  // ---- 움직임 ----
  const move = (e, frames, time = 320, more) => { if (e && e.animate) e.animate(frames, { duration: time, easing: 'cubic-bezier(.2,.8,.3,1)', ...more }); };
  const bump = (e, size = 1.07) => move(e, [{ transform: 'scale(1)' }, { transform: `scale(${size})` }, { transform: 'scale(1)' }], 280);

  root.Dom = { $, show, text, won, short, clock, still, el, with_, art, icon, mark, wide, bar, coin, button, keycap, patch, fishArt, hang, move, bump };
})(this);
