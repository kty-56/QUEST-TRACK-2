/* 화면 — 메뉴, 커리어, 훈련, 선수 정보, 빠른 대전, 설정, 키 설정, 조작법, VS 화면, HUD, 휴식, 결과, 엔딩 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const D = MMA.Data, C = () => MMA.Career, S = () => MMA.Save;
  const t = (k, v) => MMA.t(k, v);
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SCREENS = ['s-lang', 's-menu', 's-career', 's-training', 's-profile', 's-exh', 's-settings', 's-keys', 's-controls', 's-prefight', 'hud', 's-rest', 's-pause', 's-result', 's-ending'];

  const UI = {
    cur: null, stack: [], trainTab: 'train', exhPick: null, exhDiff: 'normal', waitKey: null,
    init() {
      document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { MMA.Audio.play('ui'); this.back(); }));
      document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
        MMA.Audio.init(); S().settings.lang = b.dataset.lang; S().saveSettings(); this.setLang(b.dataset.lang); this.go('s-menu', true);
      }));
      $('#m-continue').onclick = () => { this.click(); if (!S().profile) return this.toast(t('no_save')); this.go('s-career'); };
      $('#m-new').onclick = () => { this.click(); const start = () => { S().newCareer(); this.go('s-career'); }; if (S().profile) this.confirm(t('new_career_confirm'), start); else start(); };
      $('#m-training').onclick = () => { this.click(); if (!S().profile) return this.toast(t('no_save')); this.go('s-training'); };
      $('#m-profile').onclick = () => { this.click(); if (!S().profile) return this.toast(t('no_save')); this.go('s-profile'); };
      $('#m-exh').onclick = () => { this.click(); this.go('s-exh'); };
      $('#m-settings').onclick = () => { this.click(); this.go('s-settings'); };
      $('#m-controls').onclick = () => { this.click(); this.go('s-controls'); };
      $('#c-train').onclick = () => { this.click(); this.go('s-training'); };
      $('#c-fight').onclick = () => { this.click(); const cur = C().current(S().profile); this.prefight({ oppId: cur.oppId, career: true }); };
      $('#t-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; this.click(); this.trainTab = b.dataset.tab; this.renderTraining(); });
      $('#x-start').onclick = () => { if (!this.exhPick) return; this.click(); this.prefight({ oppId: this.exhPick, career: false, diff: this.exhDiff }); };
      $('#vs-go').onclick = () => { MMA.Audio.play('uiok'); MMA.App.startFight(this.pending); };
      $('#keys-reset').onclick = () => { this.click(); const st = S().settings; if (st.control === 'easy') st.keysEasy = JSON.parse(JSON.stringify(D.KEYS_EASY)); else st.keys = JSON.parse(JSON.stringify(D.KEYS_EXPERT)); S().saveSettings(); this.renderKeys(); };
      $('#p-resume').onclick = () => { this.click(); MMA.App.resume(); };
      $('#p-controls').onclick = () => { this.click(); this.go('s-controls'); };
      $('#p-settings').onclick = () => { this.click(); this.go('s-settings'); };
      $('#p-forfeit').onclick = () => { this.click(); this.confirm(t('forfeit_confirm'), () => MMA.App.forfeit()); };
      $('#r-skip').onclick = () => { this.click(); MMA.App.endRest(); };
      $('#end-ok').onclick = () => { this.click(); this.stack = []; this.go('s-menu', true); this.go('s-career'); };
      $('#pop-close').onclick = () => { this.click(); this.closePopup(); };
      $('#popup').addEventListener('click', e => { if (e.target.id === 'popup' && !this._spinning) this.closePopup(); });
      window.addEventListener('keydown', e => { if (e.code === 'Escape' && $('#popup').classList.contains('show')) { e.stopPropagation(); if (!this._spinning) this.closePopup(); } }, true);
      $('#modal-no').onclick = () => { this.click(); $('#modal').classList.remove('show'); };
      $('#modal-yes').onclick = () => { this.click(); $('#modal').classList.remove('show'); if (this._yes) this._yes(); };
      // 키 설정: 다음에 누르는 키를 기록
      window.addEventListener('keydown', e => {
        if (!this.waitKey) return;
        e.preventDefault(); e.stopPropagation();
        if (e.code !== 'Escape') { const st = S().settings, map = st.control === 'easy' ? st.keysEasy : st.keys; map[this.waitKey] = e.code; S().saveSettings(); }
        this.waitKey = null; this.renderKeys();
      }, true);
    },
    click() { MMA.Audio.init(); MMA.Audio.play('ui'); },
    setLang(l) { MMA.I18N.lang = l; MMA.I18N.apply(); if (this.cur) this.render(this.cur); },
    toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('on'), 2000); },
    popup(title, html) { $('#pop-title').textContent = title; $('#pop-body').innerHTML = html; $('#popup').classList.add('show'); $('#pop-body').scrollTop = 0; },
    closePopup() { $('#popup').classList.remove('show'); this._pop = null; if (this.cur === 's-career') this.renderCareer(); },
    styleBadge(id) { const s = D.SANTA_STYLES.find(x => x.id === id) || D.SANTA_STYLES[0]; return `<span class="style-badge rar-${s.rar}">🎯 ${t('ss_' + s.id)} · ${t('rar_' + s.rar)}</span>`; },
    confirm(msg, yes) { $('#modal-text').textContent = msg; this._yes = yes; $('#modal').classList.add('show'); },

    /* 화면 이동 */
    go(id, reset) {
      if (reset) this.stack = [];
      else if (this.cur && this.cur !== id && this.cur !== 'hud') this.stack.push(this.cur);
      this.showOnly(id);
    },
    showOnly(id) {
      SCREENS.forEach(s => { const el = document.getElementById(s); if (el) el.classList.toggle('show', s === id || (s === 'hud' && MMA.App.match && id !== 's-result' && id !== 's-ending')); });
      this.cur = id; this.render(id);
    },
    back() {
      const prev = this.stack.pop();
      if (this.waitKey) this.waitKey = null;
      if (!prev) { if (MMA.App.match && MMA.App.paused) this.showOnly('s-pause'); else this.showOnly('s-menu'); return; }
      if (prev === 's-prefight' && !this.pending) return this.back();
      this.showOnly(prev);
    },
    render(id) {
      const r = { 's-menu': this.renderMenu, 's-career': this.renderCareer, 's-training': this.renderTraining, 's-profile': this.renderProfile, 's-exh': this.renderExh,
        's-settings': this.renderSettings, 's-keys': this.renderKeys, 's-controls': this.renderControls }[id];
      if (r) r.call(this);
    },
    wallet(p) { return `<span class="pill gold">🪙 ${p.money} ${t('coins')}</span><span class="pill">🎟 ${t('sessions')} ${p.sessions}</span>`; },
    statBar(label, v, cap, cmp) {
      return `<div class="stat"><div class="stat-top"><span>${label}</span><b>${Math.round(v)}</b></div><div class="stat-bar${cmp ? ' cmp' : ''}"><i style="width:${Math.min(100, v)}%"></i>${cap ? `<span class="cap" style="left:${cap}%"></span>` : ''}</div></div>`;
    },

    renderMenu() {
      $('#m-continue').disabled = !S().profile;
      $('#m-training').disabled = !S().profile; $('#m-profile').disabled = !S().profile;
    },
    renderCareer() {
      const p = S().profile; if (!p) return;
      const cur = C().current(p), op = D.FIGHTERS[cur.oppId];
      const diff = C().diffFor(cur.oppId, p, S().settings);
      $('#c-wallet').innerHTML = this.wallet(p);
      const st = D.SANTA_STYLES.find(x => x.id === p.style) || D.SANTA_STYLES[0];
      $('#c-next').innerHTML = `<h3>${t('next_opp')}</h3><div class="opp-name">${esc(C().oppName(cur.oppId))}</div>
        <div><span class="tag red">${t('st_' + op.style)}</span><span class="tag">${t('difficulty')}: ${t('diff_' + diff)}</span>${op.boss ? '<span class="tag gold">BOSS</span>' : ''}</div>
        <div class="row gap" style="margin:8px 0"><span class="muted">${t('height')} ${op.h}cm</span><span class="muted">${t('weight')} ${op.w}kg</span></div>
        <div class="muted">${cur.defense ? t('defend_title') : t(cur.tierDef.key) + ' · ' + t('stage_of', { a: cur.tier + 1, b: D.CAREER.length }) + ' · ' + t('fight_of', { a: cur.idx + 1, b: cur.total })}</div>
        ${p.champion ? `<div class="tag gold" style="margin-top:6px">🏆 ${t('champion_badge')}</div>` : ''}
        <div style="margin-top:12px"><div class="muted" style="font-size:12px">${t('style')}</div>${this.styleBadge(p.style)}<div class="muted" style="font-size:12px;margin-top:4px">${t('ss_' + st.id + '_d')}</div></div>`;
      const tiles = [
        ['event', '🏟', t('pop_event'), t(cur.defense ? 'defend_title' : cur.tierDef.key)],
        ['opp', '🥊', t('next_opp'), esc(C().oppName(cur.oppId))],
        ['rank', '📊', t('pop_rank'), (r => r === 0 ? t('unranked') : r === 1 ? 'C' : '#' + (r - 1))(C().santaRank(p))],
        ['record', '📈', t('pop_record'), `${p.record.w} - ${p.record.l}`],
        ['history', '📜', t('pop_history'), p.history.length + ''],
        ['roulette', '🎰', t('roulette'), t('spin_btn', { c: D.ROULETTE_COST })]
      ];
      $('#c-tiles').innerHTML = tiles.map(x => `<button class="tile" data-pop="${x[0]}"><div class="ic">${x[1]}</div><div class="tt">${x[2]}</div><div class="sub">${x[3]}</div></button>`).join('');
      $('#c-tiles').querySelectorAll('[data-pop]').forEach(b => b.onclick = () => { this.click(); this.careerPopup(b.dataset.pop); });
    },
    careerPopup(kind) {
      const p = S().profile; if (!p) return;
      const cur = C().current(p), op = D.FIGHTERS[cur.oppId];
      this._pop = kind;
      if (kind === 'event') {
        const tiers = D.CAREER.map((td, i) => `<div class="kv"><span>${i < p.tier || p.champion ? '✅' : i === p.tier ? '▶' : '🔒'} ${t(td.key)}</span><b>${td.fights.length}</b></div>`).join('');
        this.popup(t('pop_event'), `<div class="opp-name">${cur.defense ? t('defend_title') : t(cur.tierDef.key)}</div>
          <div class="muted">${cur.defense ? '' : t('stage_of', { a: cur.tier + 1, b: D.CAREER.length }) + ' · ' + t('fight_of', { a: cur.idx + 1, b: cur.total })}</div>
          ${p.champion ? `<div class="tag gold">🏆 ${t('champion_badge')}</div>` : ''}<div style="margin-top:10px">${tiers}</div>`);
      } else if (kind === 'opp') {
        this.popup(t('next_opp'), `<div class="opp-name">${esc(C().oppName(cur.oppId))}</div>
          <div><span class="tag red">${t('st_' + op.style)}</span>${op.boss ? '<span class="tag gold">BOSS</span>' : ''}</div>
          <div style="margin-top:8px">${D.STATS.map(s => this.statBar(t('s_' + s), op.stats[s], 0, true)).join('')}</div>`);
      } else if (kind === 'rank') {
        const rk = C().rankings(p);
        this.popup(t('pop_rank'), rk.map((r, i) => `<div class="rank-row${r.me ? ' me' : ''}"><span>${i === 0 ? 'C' : '#' + i}</span><span>${esc(r.name)}</span></div>`).join('') +
          (rk.some(r => r.me) ? '' : `<div class="rank-row me"><span>—</span><span>${t('profile_name')} (${t('unranked')})</span></div>`));
      } else if (kind === 'record') {
        const rec = p.record;
        this.popup(t('pop_record'), `<div class="big-num">${rec.w} - ${rec.l}</div><div class="muted">${t('win_methods', rec)}</div>
          <div style="margin-top:10px">${D.STATS.map(s => this.statBar(t('s_' + s), p.stats[s], C().cap(p))).join('')}</div>`);
      } else if (kind === 'history') {
        this.popup(t('pop_history'), p.history.length ? p.history.map(h => `<div class="hist"><span class="${h.win ? 'w' : 'l'}">${h.win ? 'W' : h.win === null ? 'D' : 'L'}</span><span>${esc(C().oppName(h.opp))}</span><span class="muted">${t('m_' + h.method)} · ${h.round}R ${h.time}</span></div>`).join('') : `<p class="muted">${t('no_history')}</p>`);
      } else if (kind === 'roulette') this.renderRoulette();
    },
    renderRoulette(resultHtml) {
      const p = S().profile;
      const cells = D.SANTA_STYLES.map(s => `<div class="cell rar-${s.rar}">${t('ss_' + s.id)}<small>${t('rar_' + s.rar)}</small></div>`).join('');
      this.popup(t('roulette'), `<p class="muted">${t('roulette_d', { c: D.ROULETTE_COST })}</p>
        <div>${t('style')}: ${this.styleBadge(p.style)} <span class="pill gold">🪙 ${p.money} KTY</span></div>
        <div class="roulette"><div class="strip" id="rl-strip">${cells.repeat(8)}</div></div>
        <div id="rl-res" style="min-height:22px;font-weight:800;text-align:center">${resultHtml || ''}</div>
        <div class="row center" style="margin:8px 0 12px"><button class="btn primary" id="rl-spin" ${p.money < D.ROULETTE_COST ? 'disabled' : ''}>${t('spin_btn', { c: D.ROULETTE_COST })}</button></div>
        <div class="style-list">${D.SANTA_STYLES.map(s => `<div class="${s.id === p.style ? 'me' : ''}"><b class="rar-${s.rar}">${t('ss_' + s.id)}</b> <span class="muted">(${t('rar_' + s.rar)})</span><br>${t('ss_' + s.id + '_d')}</div>`).join('')}</div>`);
      const box = $('#pop-body .roulette'), strip = $('#rl-strip');
      const W = 140, n = D.SANTA_STYLES.length, idx = Math.max(0, D.SANTA_STYLES.findIndex(s => s.id === p.style));
      const place = (i, anim) => { strip.style.transition = anim ? 'transform 2.6s cubic-bezier(0.12,0.8,0.2,1)' : 'none'; strip.style.transform = `translateX(${box.clientWidth / 2 - (i * W + W / 2)}px)`; };
      place(n + idx, false);
      $('#rl-spin').onclick = () => {
        if (this._spinning) return;
        const r = C().spinStyle(p);
        if (!r.ok) { MMA.Audio.play('deny'); this.toast(t(r.msg)); return; }
        S().saveProfile(); this._spinning = true; $('#rl-spin').disabled = true; $('#rl-res').textContent = t('spinning');
        MMA.Audio.play('ui');
        const target = n * 6 + D.SANTA_STYLES.indexOf(r.style);
        requestAnimationFrame(() => place(target, true));
        let ticks = 0; const tk = setInterval(() => { if (++ticks > 14) clearInterval(tk); else MMA.Audio.play('ui'); }, 150);
        setTimeout(() => {
          this._spinning = false; MMA.Audio.play(r.style.rar === 'legend' || r.style.rar === 'epic' ? 'bell' : 'train');
          if (this._pop === 'roulette') this.renderRoulette(r.same ? t('same_style') : t('got_style', { s: t('ss_' + r.style.id) }));
        }, 2800);
      };
    },
    renderTraining() {
      const p = S().profile; if (!p) return;
      $('#t-wallet').innerHTML = this.wallet(p);
      const cap = C().cap(p);
      $('#t-stats').innerHTML = `<h3>${t('cap_info', { n: cap, l: p.gym })}</h3>` + D.STATS.map(s => this.statBar(t('s_' + s), p.stats[s], cap)).join('');
      document.querySelectorAll('#t-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.trainTab));
      const body = $('#t-body'); let h = '';
      if (this.trainTab === 'train') {
        h = D.TRAINING.map(tr => `<div class="item"><div class="grow"><div class="nm">${t(tr.name)} ${p.coaches.includes(tr.coach) ? '<span class="tag gold">COACH</span>' : ''}${p.equipment.includes(tr.equip) ? '<span class="tag">GEAR</span>' : ''}</div>
          <div class="ds">${t(tr.desc)} · ${Object.keys(tr.gains).map(k => t('s_' + k) + ' +' + tr.gains[k]).join(', ')}</div></div>
          <button class="btn sm primary" data-train="${tr.id}" ${p.sessions <= 0 || p.money < tr.cost ? 'disabled' : ''}>${t('train_btn', { c: tr.cost })}</button></div>`).join('');
        if (p.sessions <= 0) h = `<p class="muted">${t('no_sessions')}</p>` + h;
      } else if (this.trainTab === 'coach') {
        h = D.COACHES.map(c => `<div class="item"><div class="grow"><div class="nm">${t(c.name)}</div><div class="ds">${t('co_desc', { train: t(c.trains) })}</div></div>
          ${p.coaches.includes(c.id) ? `<span class="tag gold">${t('hired')}</span>` : `<button class="btn sm" data-hire="${c.id}" ${p.money < c.cost ? 'disabled' : ''}>${t('hire_btn', { c: c.cost })}</button>`}</div>`).join('');
      } else if (this.trainTab === 'equip') {
        h = D.EQUIPMENT.map(e => `<div class="item"><div class="grow"><div class="nm">${t(e.name)}</div><div class="ds">${t(e.desc)}</div></div>
          ${p.equipment.includes(e.id) ? `<span class="tag gold">${t('owned')}</span>` : `<button class="btn sm" data-buy="${e.id}" ${p.money < e.cost ? 'disabled' : ''}>${t('buy_btn', { c: e.cost })}</button>`}</div>`).join('');
      } else if (this.trainTab === 'gym') {
        const c = D.GYM.cost(p.gym);
        h = `<div class="item"><div class="grow"><div class="nm">${t('gym_name', { l: p.gym })}</div><div class="ds">${t('gym_desc')} · ${t('cap_info', { n: cap, l: p.gym })}</div></div>
          ${p.gym >= D.GYM.maxLevel ? `<span class="tag gold">${t('gym_max')}</span>` : `<button class="btn sm primary" data-gym ${p.money < c ? 'disabled' : ''}>${t('gym_up', { c })}</button>`}</div>`;
      } else if (this.trainTab === 'moves') {
        const pips = n => `<span class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
        h = D.STRIKES.map(name => {
          const mv = D.MOVES[name], has = C().hasMove(p, name), u = p.moveUp[name] || { p: 0, s: 0 };
          const btn = k => { const lv = u[k] || 0; return lv >= D.UPGRADE.max ? `<span class="tag gold">${t(k === 'p' ? 'up_pow' : 'up_spd')} ${t('up_max')}</span>`
            : `<button class="btn sm" data-up="${name}" data-k="${k}" ${!has || p.money < D.UPGRADE.cost(lv) ? 'disabled' : ''}>${t('up_btn', { k: t(k === 'p' ? 'up_pow' : 'up_spd'), c: D.UPGRADE.cost(lv) })}</button>`; };
          return `<div class="item"><div class="grow"><div class="nm">${t('a_' + name)} ${mv.special ? '<span class="tag gold">SP</span>' : ''}${has ? '' : ' 🔒'}</div>
            <div class="ds">${t('up_pow')} ${pips(u.p || 0)} +${Math.round((u.p || 0) * D.UPGRADE.powPer * 100)}% · ${t('up_spd')} ${pips(u.s || 0)} +${Math.round((u.s || 0) * D.UPGRADE.spdPer * 100)}%${has ? '' : ' · ' + t('up_need')}</div></div>
            <div class="up-row">${btn('p')}${btn('s')}</div></div>`;
        }).join('');
      } else {
        h = D.UNLOCKS.map(u => { const ok = p.stats[u.req[0]] >= u.req[1]; return `<div class="item"><div class="grow"><div class="nm">${t(u.name)}</div><div class="ds">${t(u.desc)} · ${t('sk_req', { stat: t('s_' + u.req[0]), n: u.req[1] })}</div></div>
          ${p.unlocks.includes(u.id) ? `<span class="tag gold">${t('unlocked')}</span>` : `<button class="btn sm" data-unlock="${u.id}" ${!ok || p.money < u.cost ? 'disabled' : ''}>${ok ? t('unlock_btn', { c: u.cost }) : '🔒 ' + t('locked')}</button>`}</div>`; }).join('');
      }
      body.innerHTML = h;
      const done = (res, msg) => { if (!res.ok) { MMA.Audio.play('deny'); if (res.msg) this.toast(t(res.msg === 'req' ? 'locked' : res.msg)); return; } MMA.Audio.play('train'); S().saveProfile(); if (msg) $('#t-log').textContent = msg; this.renderTraining(); };
      body.querySelectorAll('[data-train]').forEach(b => b.onclick = () => { const r = C().train(p, b.dataset.train); done(r, r.ok ? t('train_result', { name: t(r.name), gains: Object.keys(r.gains).map(k => t('s_' + k) + ' +' + r.gains[k]).join(', ') || '-' }) + ' · ' + t('sessions_left', { n: p.sessions }) : ''); });
      body.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => done(C().hire(p, b.dataset.hire)));
      body.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => done(C().buy(p, b.dataset.buy)));
      body.querySelectorAll('[data-gym]').forEach(b => b.onclick = () => done(C().upgradeGym(p)));
      body.querySelectorAll('[data-up]').forEach(b => b.onclick = () => done(C().upgradeMove(p, b.dataset.up, b.dataset.k)));
      body.querySelectorAll('[data-unlock]').forEach(b => b.onclick = () => done(C().unlock(p, b.dataset.unlock)));
    },
    renderProfile() {
      const p = S().profile; if (!p) return;
      const h = p.habits, tot = Math.max(1, h.total);
      const pct = v => Math.round(v * 100);
      $('#p-body').innerHTML = `<div class="card"><h3>${t('profile_name')} ${t('profile_nick')}</h3>
          <div class="big-num">${p.record.w} - ${p.record.l}</div><div class="muted">${t('win_methods', p.record)}</div>
          <div class="muted" style="margin:6px 0">${t('ranking')}: ${C().santaRank(p) ? t('rank_n', { n: C().santaRank(p) === 1 ? 'C' : C().santaRank(p) - 1 }) : t('unranked')} ${p.champion ? '· 🏆 ' + t('champion_badge') : ''}</div>
          ${D.STATS.map(s => this.statBar(t('s_' + s), p.stats[s], C().cap(p))).join('')}</div>
        <div class="card"><h3>${t('skill_tab')}</h3>${D.UNLOCKS.map(u => `<span class="tag ${p.unlocks.includes(u.id) ? 'gold' : ''}">${p.unlocks.includes(u.id) ? '✔' : '🔒'} ${t(u.name)}</span>`).join('')}
          <h3>${t('coach_tab')} / ${t('equip_tab')}</h3>${p.coaches.map(c => `<span class="tag">${t(D.COACHES.find(x => x.id === c).name)}</span>`).join('') || '-'}<br>${p.equipment.map(e => `<span class="tag">${t(D.EQUIPMENT.find(x => x.id === e).name)}</span>`).join('') || ''}
          <h3>${t('ai_memory')}</h3>
          ${this.statBar(t('hb_jab'), pct(h.jab / tot), 0, true)}${this.statBar(t('hb_power'), pct(h.power / tot), 0, true)}${this.statBar(t('hb_kick'), pct(h.kick / tot), 0, true)}
          ${this.statBar(t('hb_td'), pct(h.td / tot), 0, true)}${this.statBar(t('hb_aggr'), pct(h.aggr || 0), 0, true)}</div>`;
    },
    renderExh() {
      const p = S().profile;
      const met = p ? p.met : [];
      const ids = Object.keys(D.FIGHTERS);
      if (!this.exhPick || !met.includes(this.exhPick)) this.exhPick = met[0] || null;
      $('#x-list').innerHTML = ids.map(id => { const f = D.FIGHTERS[id], ok = met.includes(id); return `<button class="opp-card${ok ? '' : ' locked'}${this.exhPick === id ? ' on' : ''}" data-opp="${id}">
        <div class="nm" style="font-weight:700">${ok ? esc(C().oppName(id)) : '???'}</div><div class="ds muted">${ok ? t('st_' + f.style) : t('locked')}</div></button>`; }).join('');
      $('#x-diff').innerHTML = D.DIFF_ORDER.map(d => `<button class="btn sm ${this.exhDiff === d ? 'primary' : ''}" data-d="${d}">${t('diff_' + d)}</button>`).join('');
      $('#x-list').querySelectorAll('[data-opp]').forEach(b => b.onclick = () => { this.click(); this.exhPick = b.dataset.opp; this.renderExh(); });
      $('#x-diff').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { this.click(); this.exhDiff = b.dataset.d; this.renderExh(); });
      $('#x-start').disabled = !this.exhPick;
    },
    renderSettings() {
      const st = S().settings;
      const seg = (key, opts, cur) => `<div class="seg" data-set="${key}">${opts.map(o => `<button data-v="${o[0]}" class="${String(cur) === String(o[0]) ? 'on' : ''}">${o[1]}</button>`).join('')}</div>`;
      const range = (key, v) => `<input type="range" min="0" max="1" step="0.05" value="${v}" data-vol="${key}">`;
      $('#set-body').innerHTML = [
        [t('set_lang'), seg('lang', [['ko', '한국어'], ['en', 'English']], st.lang)],
        [t('set_control'), seg('control', [['expert', t('ctrl_expert')], ['easy', t('ctrl_easy')]], st.control)],
        [t('set_round'), seg('roundMin', [1, 2, 3, 5].map(n => [n, t('min_n', { n })]), st.roundMin)],
        [t('set_diff'), seg('diffAdj', [[-1, t('diff_adj_m1')], [0, t('diff_adj_0')], [1, t('diff_adj_p1')]], st.diffAdj)],
        [t('set_master'), range('master', st.vol.master)], [t('set_sfx'), range('sfx', st.vol.sfx)], [t('set_crowd'), range('crowd', st.vol.crowd)], [t('set_voice'), range('voice', st.vol.voice)],
        [t('set_quality'), seg('quality', ['low', 'medium', 'high', 'ultra'].map(q => [q, t('q_' + q)]), st.quality)],
        [t('set_autoq'), seg('autoQuality', [[true, t('on')], [false, t('off')]], st.autoQuality)],
        [t('set_shake'), seg('shake', [[true, t('on')], [false, t('off')]], st.shake)],
        [t('set_hints'), seg('hints', [[true, t('on')], [false, t('off')]], st.hints)],
        [t('set_keys'), `<button class="btn sm" id="open-keys">${t('set_keys')}</button>`],
        [t('set_reset'), `<button class="btn sm danger" id="reset-career" ${S().profile ? '' : 'disabled'}>${t('set_reset')}</button>`]
      ].map(r => `<div class="set-row"><span>${r[0]}</span>${r[1]}</div>`).join('') + `<p class="muted" style="font-size:12px">${t('quality_note')}</p>`;
      $('#set-body').querySelectorAll('[data-set]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
        this.click();
        const k = g.dataset.set; let v = b.dataset.v;
        if (v === 'true') v = true; else if (v === 'false') v = false; else if (k === 'roundMin' || k === 'diffAdj') v = +v;
        st[k] = v; S().saveSettings();
        if (k === 'lang') this.setLang(v);
        if (k === 'quality') MMA.App.applyQuality(true);
        this.renderSettings();
      }));
      $('#set-body').querySelectorAll('[data-vol]').forEach(r => r.oninput = () => { st.vol[r.dataset.vol] = +r.value; S().saveSettings(); MMA.Audio.init(); MMA.Audio.applyVolumes(); });
      $('#open-keys').onclick = () => { this.click(); this.go('s-keys'); };
      $('#reset-career').onclick = () => { this.click(); this.confirm(t('reset_confirm'), () => { S().resetCareer(); this.toast(t('saved')); this.renderSettings(); }); };
    },
    keyName(code) {
      if (!code) return '—';
      return code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'L-Shift').replace('ShiftRight', 'R-Shift').replace('ControlLeft', 'L-Ctrl').replace('Comma', ',').replace('Period', '.').replace('Slash', '/').replace('Space', 'Space').replace('Semicolon', ';');
    },
    actionLabel(a) { return t('a_' + a); },
    renderKeys() {
      const st = S().settings, map = st.control === 'easy' ? st.keysEasy : st.keys;
      $('#keys-body').innerHTML = `<p class="muted">${t(st.control === 'easy' ? 'ctrl_easy' : 'ctrl_expert')}</p>` + Object.keys(map).map(a => `<div class="set-row"><span>${this.actionLabel(a)}</span>
        <button class="btn sm key-btn ${this.waitKey === a ? 'wait' : ''}" data-key="${a}">${this.waitKey === a ? t('press_key') : this.keyName(map[a])}</button></div>`).join('');
      $('#keys-body').querySelectorAll('[data-key]').forEach(b => b.onclick = () => { this.click(); this.waitKey = b.dataset.key; this.renderKeys(); });
    },
    renderControls() {
      const st = S().settings, easy = st.control === 'easy', map = easy ? st.keysEasy : st.keys;
      const rows = Object.keys(map).map(a => `<tr><td><kbd>${this.keyName(map[a])}</kbd></td><td>${this.actionLabel(a)}</td></tr>`).join('');
      $('#ctl-body').innerHTML = `<h3>${t(easy ? 'ctrl_easy' : 'ctrl_expert')}</h3><table class="ctl">${rows}<tr><td><kbd>Esc</kbd></td><td>${t('a_pause')}</td></tr></table>
        <p class="muted">${t('ctrl_mouse', easy ? { a: t('a_attack'), b: t('a_strong') } : { a: t('a_jab'), b: t('a_cross') })}</p>
        <h3>${t('ctrl_clinch')}</h3><p>${t(easy ? 'e_c_hint' : 'c_hint')}</p>
        <h3>${t('ctrl_ground')}</h3><p>${t(easy ? 'e_g_hint_top' : 'g_hint_top')}<br>${t(easy ? 'e_g_hint_bot' : 'g_hint_bot')}</p>`;
    },

    /* 경기 전 VS 화면 */
    prefight(opts) {
      const p = S().profile || S().tempProfile();
      const diff = opts.diff || C().diffFor(opts.oppId, p, S().settings);
      this.pending = Object.assign({}, opts, { diff });
      const op = D.FIGHTERS[opts.oppId];
      const side = (cls, name, sub, stats) => `<div class="opp-name">${esc(name)}</div><div class="muted">${sub}</div>${D.STATS.map(s => this.statBar(t('s_' + s), stats[s], 0, cls === 'b')).join('')}`;
      $('#vs-a').className = 'vs-side a'; $('#vs-b').className = 'vs-side b';
      $('#vs-a').innerHTML = side('a', t('profile_name'), t('profile_nick') + (S().profile ? ` · ${p.record.w}-${p.record.l}` : '') + ` · 🎯 ${t('ss_' + (p.style || 'allround'))}`, p.stats);
      $('#vs-b').innerHTML = side('b', C().oppName(opts.oppId), `${t('st_' + op.style)} · ${t('diff_' + diff)}`, op.stats);
      const cur = opts.career ? C().current(p) : null;
      $('#vs-event').textContent = opts.career ? (cur.defense ? t('defend_title') : t(cur.tierDef.key)) : t('exh_label');
      this.go('s-prefight');
    },

    /* HUD */
    hudStart(m) {
      $('#h-name-a').textContent = t('profile_name');
      $('#h-name-b').textContent = m.opp.name;
      $('#h-notes').innerHTML = ''; $('#floats').innerHTML = '';
      const icons = [['giftpunch', 'R'], ['powerkick', 'T'], ['sackslam', 'V'], ['taunt', 'X']];
      $('#h-sp-icons').innerHTML = icons.map(i => `<div class="sp-icon" data-sp="${i[0]}"><span>${this.spKey(i[0])} ${t(i[0] === 'giftpunch' ? 'a_special1' : i[0] === 'powerkick' ? 'a_special2' : i[0] === 'sackslam' ? 'a_special3' : 'a_taunt')}</span><i class="cd"></i></div>`).join('');
    },
    spKey(name) {
      const st = S().settings;
      if (st.control === 'easy') return '[' + this.keyName(name === 'taunt' ? st.keysEasy.taunt : st.keysEasy.special) + ']';
      return '[' + this.keyName(st.keys[{ giftpunch: 'special1', powerkick: 'special2', sackslam: 'special3', taunt: 'taunt' }[name]]) + ']';
    },
    hud(m) {
      const S0 = m.santa, O = m.opp;
      const setBar = (id, v) => { const el = document.getElementById(id); const w = (Math.max(0, Math.min(1, v)) * 100).toFixed(1) + '%'; if (el.style.width !== w) el.style.width = w; };
      setBar('h-hp-a', S0.hpRatio); setBar('h-hpd-a', S0.hpRatio); setBar('h-st-a', S0.st / S0.maxSt);
      setBar('h-hp-b', O.hpRatio); setBar('h-hpd-b', O.hpRatio); setBar('h-st-b', O.st / O.maxSt);
      $('#h-st-a').parentNode.classList.toggle('low', S0.st < 15);
      setBar('h-sp', S0.special / 100);
      const c = Math.max(0, Math.ceil(m.clock));
      $('#h-time').textContent = Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0');
      $('#h-round').textContent = t('round_n', { n: m.round }) + ' / 3';
      document.querySelectorAll('[data-sp]').forEach(el => {
        const n = el.dataset.sp, mv = D.MOVES[n];
        const cd = S0.cds[n] || 0, need = mv ? mv.sp : 0, has = n === 'taunt' || S0.hasMove(n);
        el.classList.toggle('off', !has);
        el.classList.toggle('ready', has && cd <= 0 && S0.special >= need);
        el.querySelector('.cd').style.width = cd > 0 ? (cd / (mv ? mv.cd : 15) * 100) + '%' : '0%';
      });
      // 서브미션 게이지
      const sub = m.ground && m.ground.sub, box = $('#h-sub');
      if (sub) {
        box.hidden = false;
        box.querySelector('.sub-name').textContent = t(sub.name);
        box.querySelector('i').style.width = Math.max(0, Math.min(100, sub.prog)) + '%';
        const easy = S().settings.control === 'easy';
        box.querySelector('.sub-hint').textContent = sub.def === S0 ? '▶ ' + (easy ? 'SPACE / F' : 'SPACE / F') + ' !!!' : '▶ ' + (easy ? 'K' : 'G') + ' !!!';
      } else box.hidden = true;
      // 상황별 조작 힌트
      let hint = '';
      if (S().settings.hints) {
        const easy = S().settings.control === 'easy';
        if (S0.state === 'clinch') hint = t(easy ? 'e_c_hint' : 'c_hint');
        else if (S0.state === 'ground') hint = t((easy ? 'e_' : '') + (m.ground && m.ground.top === S0 ? 'g_hint_top' : 'g_hint_bot'));
      }
      const hEl = $('#h-hint'); if (hEl.textContent !== hint) hEl.textContent = hint;
      if (this._promptT > 0) { this._promptT -= 1 / 60; if (this._promptT <= 0) $('#h-prompt').hidden = true; }
    },
    prompt(kind) {
      const st = S().settings, easy = st.control === 'easy';
      const el = $('#h-prompt');
      if (kind === 'sprawl') el.textContent = t('sprawl') + ' [' + this.keyName(easy ? st.keysEasy.grapple : st.keys.takedown) + ']';
      else el.textContent = 'SPACE!';
      el.hidden = false; this._promptT = 0.8;
    },
    note(text, type) {
      const box = $('#h-notes'); const el = document.createElement('div');
      el.className = 'note ' + (type || ''); el.textContent = text; box.appendChild(el);
      while (box.children.length > 4) box.removeChild(box.firstChild);
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
    },
    banner(text, sub, ms) {
      const b = $('#h-banner'); b.querySelector('.b-main').textContent = text; b.querySelector('.b-sub').textContent = sub || '';
      const m = b.querySelector('.b-main'); m.style.animation = 'none'; void m.offsetWidth; m.style.animation = '';
      b.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('on'), ms || 1200);
    },
    float(text, worldPos, color) {
      const p = MMA.App.project(worldPos); if (!p) return;
      const el = document.createElement('div'); el.className = 'float'; el.textContent = text; el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.color = color || '#fff';
      $('#floats').appendChild(el); setTimeout(() => el.remove(), 1350);
    },

    /* 휴식 */
    rest(info, secs) {
      $('#r-title').textContent = t('round_end') + ' · ' + t('round_n', { n: info.round });
      const row = (l, a, b) => `<div class="cmp-row"><b>${a}</b><span class="lbl">${l}</span><b>${b}</b></div>`;
      const sa = info.santa.fs, so = info.opp.fs;
      $('#r-stats').innerHTML = `<div>${row(t('stats_strikes'), sa.sig, so.sig)}${row(t('stats_td'), sa.td, so.td)}</div><div>${row(t('hp'), Math.round(info.santa.hp), Math.round(info.opp.hp))}${row(t('stats_kd'), sa.kd, so.kd)}</div>`;
      $('#r-tips').innerHTML = info.tips.map(k => `<li>${t(k)}</li>`).join('');
      this.restCount(secs);
      this.showOnly('s-rest');
    },
    restCount(n) { $('#r-count').textContent = t('next_round_in', { n: Math.max(0, Math.ceil(n)) }); },

    /* 결과 */
    result(r, reward) {
      const m = r;
      const cls = r.win === true ? 'win' : r.win === false ? 'lose' : 'draw';
      const title = r.win === true ? t('win') : r.win === false ? t('lose') : t('draw');
      const method = r.method === 'dec' ? t(r.decType || 'm_dec') : t('m_' + r.method);
      const sa = r.stats.santa, so = r.stats.opp;
      const acc = f => f.thrown ? Math.round(f.landed / f.thrown * 100) + '%' : '0%';
      const row = (l, a, b) => `<div class="cmp-row"><b>${a}</b><span class="lbl">${l}</span><b>${b}</b></div>`;
      const ctrl = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
      let h = `<div class="res-title ${cls}">${title}</div><div class="res-method">${method} · ${t('by', { method: '', round: m.round, time: m.time }).replace(/^\s*·\s*/, '')}</div>
        <div class="cmp-row"><b>${t('profile_name')}</b><span class="lbl">VS</span><b>${esc(C().oppName(r.oppId))}</b></div>
        ${row(t('stats_strikes'), sa.sig, so.sig)}${row(t('stats_acc'), acc(sa), acc(so))}${row(t('stats_td'), sa.td + '/' + sa.tdAtt, so.td + '/' + so.tdAtt)}${row(t('stats_kd'), sa.kd, so.kd)}${row(t('stats_ctrl'), ctrl(sa.ctrl), ctrl(so.ctrl))}`;
      if (r.judges) h += `<h3>${t('scorecards')}</h3><div class="judges">${r.judges.map((j, i) => `<span>${t('judge_n', { n: i + 1 })}: ${j[0]}-${j[1]}</span>`).join('')}</div>`;
      if (reward) {
        h += `<div class="reward">${t('reward')}: ${t('reward_line', { c: reward.money, s: reward.sessions })}`;
        if (reward.tierCleared) h += `<br>${t('tier_clear', { tier: t(reward.tierCleared) })}`;
        if (r.win && reward.next && !reward.champion) h += `<br>${t('next_unlocked', { name: esc(reward.next) })}`;
        h += '</div>';
        if (r.win === false) h += `<p class="muted">${t('retry_note')}</p>`;
      }
      h += `<div class="row gap center">`;
      if (r.career) {
        if (r.win !== true) h += `<button class="btn" id="res-retry">${t('retry')}</button><button class="btn" id="res-train">${t('m_training')}</button>`;
        h += `<button class="btn primary" id="res-go">${reward && reward.champion ? t('continue_btn') : t('to_career')}</button>`;
      } else h += `<button class="btn" id="res-retry">${t('retry')}</button><button class="btn primary" id="res-menu">${t('to_menu')}</button>`;
      h += '</div>';
      $('#res-body').innerHTML = h;
      this.stack = [];
      this.showOnly('s-result');
      const back = () => { MMA.App.toMenu(); };
      const q = s => document.querySelector(s);
      if (q('#res-retry')) q('#res-retry').onclick = () => { this.click(); MMA.App.toMenu(true); this.prefight({ oppId: r.oppId, career: r.career, diff: r.career ? null : r.diff }); };
      if (q('#res-train')) q('#res-train').onclick = () => { this.click(); back(); this.go('s-career'); this.go('s-training'); };
      if (q('#res-menu')) q('#res-menu').onclick = () => { this.click(); back(); };
      if (q('#res-go')) q('#res-go').onclick = () => { this.click(); back(); if (reward && reward.champion) this.go('s-ending'); else this.go('s-career'); };
    }
  };
  MMA.UI = UI;
})();
