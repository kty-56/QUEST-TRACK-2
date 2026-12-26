// 화면 그리기. 게임 상태는 main.js 가 갖고, 여기는 받은 값을 보여 주기만 한다.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const tierName = t => (t < 0 ? '무티어' : Rules.TIERS[t]);
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };

  function el(tag, cls, value) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value !== undefined) e.textContent = value;
    return e;
  }

  function menu(save, onPick) {
    text('menuTier', tierName(save.tier));
    text('hudTier', tierName(save.tier));
    $('places').replaceChildren(...DATA.places.map(p => {
      const b = el('button');
      b.dataset.place = p.id;
      const won = p.tiers.filter(t => save.beaten.includes(t)).length;
      b.append(el('strong', '', p.name), el('small', '', p.desc),
        el('small', '', `티어 ${tierName(p.tiers[0])} ~ ${tierName(p.tiers[p.tiers.length - 1])} · 이긴 상대 ${won}/${p.tiers.length}`));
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

  // 말풍선 하나. note 는 작은 글씨(점수 등)
  function say(who, value, note) {
    const d = el('div', 'msg ' + who, value);
    if (note) d.append(el('small', '', note));
    $('log').append(d);
    $('log').scrollTop = $('log').scrollHeight;
  }

  function openBattle(npc, myTier) {
    text('myTier', tierName(myTier));
    text('foeName', npc.name);
    text('foeTier', tierName(npc.tier));
    $('log').replaceChildren();
    $('line').value = '';
    text('status', '');
    text('leave', '도망가기');
    show('compose', true);
    show('battle', true);
    say('foe', npc.opener);
  }

  function battle(b, left) {
    $('myHp').style.width = b.me + '%';
    $('foeHp').style.width = b.foe + '%';
    text('myHpText', '멘탈 ' + b.me);
    text('foeHpText', '멘탈 ' + b.foe);
    text('clock', b.result ? '끝' : String(Math.ceil(left)));
    $('clock').classList.toggle('low', !b.result && left <= 10);
    text('turns', `${b.turn} / ${Rules.MAX_TURNS} 턴`);
    $('send').disabled = b.busy;
    $('line').readOnly = b.busy;
    if (b.result) {
      show('compose', false);
      text('leave', '낚시터로 돌아가기');
    }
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

  root.UI = { $, show, text, tierName, menu, dex, say, openBattle, battle, field, toast };
})(this);
