// 화면 그리기. 게임 상태는 main.js 가 갖고, 여기는 받은 값을 보여 주기만 한다.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };

  // 남이 보낸 글은 항상 textContent 로만 넣는다
  function el(tag, cls, value) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value !== undefined) e.textContent = value;
    return e;
  }

  function menu(onPick) {
    $('places').replaceChildren(...DATA.places.map(p => {
      const b = el('button');
      b.dataset.place = p.id;
      b.append(el('strong', '', p.name), el('small', '', p.desc));
      b.onclick = () => onPick(p.id);
      return b;
    }));
  }

  function dex(save) {
    const all = Object.entries(save.dex);
    $('dexList').replaceChildren(...(all.length ? all.map(([name, d]) => {
      const li = el('li');
      li.append(el('span', '', name), el('span', '', `${d.count}마리 · 최대 ${d.maxCm}cm`));
      return li;
    }) : [el('li', '', '아직 잡은 물고기가 없어.')]));
  }

  // who 가 없으면 안내 글
  function chat(who, value) {
    const p = el('p', who ? '' : 'note');
    if (who) p.append(el('b', '', who));
    p.append(document.createTextNode(value));
    $('chatLog').append(p);
    while ($('chatLog').children.length > 8) $('chatLog').firstChild.remove();
  }

  const clearChat = () => $('chatLog').replaceChildren();

  let shown = '';
  function people(list, onBlock) {
    const sign = JSON.stringify(list.map(p => [p.id, p.nick]));
    if (sign === shown) return; // 바뀔 때만 다시 그려야 버튼이 눌린다
    shown = sign;
    $('people').replaceChildren(...list.map(p => {
      const row = el('div', '', p.nick);
      const b = el('button', '', '차단');
      b.onclick = () => onBlock(p.id, p.nick);
      row.append(b);
      return row;
    }));
  }

  function field(f, hint) {
    text('prompt', hint);
    show('fishing', f.phase === 'reeling');
    if (f.phase === 'reeling') {
      $('needle').style.left = f.tension * 100 + '%';
      $('progress').style.width = Math.min(1, f.progress) * 100 + '%';
    }
  }

  let toastTimer;
  function toast(value) {
    text('toast', value);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => text('toast', ''), 2500);
  }

  root.UI = { $, show, text, menu, dex, chat, clearChat, people, field, toast };
})(this);
