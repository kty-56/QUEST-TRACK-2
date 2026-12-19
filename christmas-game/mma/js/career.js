/* 커리어 규칙 — 다음 상대, 난이도, 경기 결과 반영, 랭킹, 훈련·코치·장비·체육관·기술 해금 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const D = MMA.Data;

  const Career = {
    cap(p) { return D.GYM.cap(p.gym); },
    // 현재 커리어 경기 정보
    current(p) {
      if (p.champion) {
        // 챔피언이 된 뒤에는 방어전: 지금까지의 상대와 챔피언 난이도로 재대결
        const pool = D.CAREER.flatMap(t => t.fights);
        const oppId = pool[(p.defenses * 5 + 11) % pool.length];
        return { defense: true, tier: D.CAREER.length - 1, tierDef: D.CAREER[D.CAREER.length - 1], oppId, idx: 0, total: 1 };
      }
      const tierDef = D.CAREER[p.tier];
      return { tier: p.tier, tierDef, oppId: tierDef.fights[p.fight], idx: p.fight, total: tierDef.fights.length };
    },
    diffFor(oppId, p, settings) {
      const base = p && p.champion ? 'champion' : D.FIGHTERS[oppId].diff;
      let i = D.DIFF_ORDER.indexOf(base) + (settings ? settings.diffAdj : 0);
      i = Math.max(0, Math.min(D.DIFF_ORDER.length - 1, i));
      return D.DIFF_ORDER[i];
    },
    oppName(id) { const f = D.FIGHTERS[id]; return f.name[MMA.I18N.lang] || f.name.en; },
    // 경기 결과를 커리어에 반영
    applyResult(p, r, isCareer) {
      const out = { money: 0, sessions: 0, tierCleared: null, champion: false, next: null };
      // AI 가 기억할 플레이어 습관 (지난 기록은 줄이고 이번 경기를 더함)
      const h = p.habits, o = r.habits || {};
      ['jab', 'power', 'kick', 'td', 'clinch', 'total'].forEach(k => { h[k] = (h[k] || 0) * 0.6 + (o[k] || 0); });
      h.aggr = Math.min(1, (o.total || 0) / 60);
      if (!p.met.includes(r.oppId)) p.met.push(r.oppId);
      if (!isCareer) return out;
      const cur = this.current(p);
      const purse = cur.tierDef.purse * (cur.defense ? 1.2 : 1);
      const finish = ['ko', 'tko', 'sub'].includes(r.method);
      if (r.win === true) {
        p.record.w++;
        p.record[r.method === 'dec' ? 'dec' : r.method]++;
        out.money = Math.round(purse * (finish ? 1.4 : 1));
        out.sessions = 3;
        if (cur.defense) { p.defenses++; }
        else {
          p.fight++;
          if (p.fight >= cur.tierDef.fights.length) {
            out.tierCleared = cur.tierDef.key;
            p.fight = 0; p.tier++;
            if (p.tier >= D.CAREER.length) { p.tier = D.CAREER.length - 1; p.champion = true; out.champion = true; }
          }
        }
        const nx = this.current(p); out.next = this.oppName(nx.oppId);
      } else {
        p.record.l++;
        out.money = Math.round(purse * 0.35);
        out.sessions = 2;
      }
      p.money += out.money; p.sessions += out.sessions;
      p.history.unshift({ opp: r.oppId, win: r.win, method: r.method, round: r.round, time: r.time });
      if (p.history.length > 30) p.history.length = 30;
      return out;
    },
    // 랭킹표 (1위가 챔피언)
    rankings(p) {
      const order = ['rudolph', 'silverback', 'kodiak', 'goliath', 'reyes', 'twinkle', 'fang', 'frank', 'dozier', 'crumbs', 'varo', 'waddles', 'marlow'];
      const list = order.map(id => ({ id, name: this.oppName(id) }));
      // 랭킹표를 채우는 가상의 선수
      [3, 6, 9, 12].forEach((pos, i) => list.splice(pos, 0, { id: 'f' + i, name: D.RANK_FILLERS[i][MMA.I18N.lang] || D.RANK_FILLERS[i].en }));
      const beaten = new Set(p.history.filter(h => h.win === true).map(h => h.opp));
      const me = { id: 'santa', name: MMA.t('profile_name'), me: true };
      if (p.champion) { list.unshift(me); }
      else {
        let idx = list.findIndex(x => beaten.has(x.id));
        if (idx >= 0) list.splice(idx, 0, me);
      }
      return list.slice(0, 16);
    },
    santaRank(p) { const r = this.rankings(p); const i = r.findIndex(x => x.me); return i < 0 ? 0 : i + 1; },

    /* 훈련 */
    train(p, id) {
      const tr = D.TRAINING.find(x => x.id === id);
      if (!tr) return { ok: false };
      if (p.sessions <= 0) return { ok: false, msg: 'no_sessions' };
      if (p.money < tr.cost) return { ok: false, msg: 'no_money' };
      const cap = this.cap(p);
      const keys = Object.keys(tr.gains);
      if (keys.every(k => p.stats[k] >= cap)) return { ok: false, msg: 'stat_cap' };
      p.money -= tr.cost; p.sessions--;
      const coach = p.coaches.includes(tr.coach) ? 1.5 : 1;
      const gym = 1 + (p.gym - 1) * 0.1;
      const gains = {};
      keys.forEach((k, i) => {
        let g = tr.gains[k] * coach * gym;
        if (i === 0 && p.equipment.includes(tr.equip)) g += 1;
        g *= Math.max(0.4, 1 - (p.stats[k] - 40) / 110);   // 높을수록 오르기 어렵다
        g *= 0.85 + Math.random() * 0.3;
        g = Math.max(1, Math.round(g));
        const before = p.stats[k];
        p.stats[k] = Math.min(cap, before + g);
        if (p.stats[k] > before) gains[k] = p.stats[k] - before;
      });
      return { ok: true, gains, name: tr.name };
    },
    hire(p, id) { const c = D.COACHES.find(x => x.id === id); if (!c || p.coaches.includes(id)) return { ok: false }; if (p.money < c.cost) return { ok: false, msg: 'no_money' }; p.money -= c.cost; p.coaches.push(id); return { ok: true }; },
    buy(p, id) { const e = D.EQUIPMENT.find(x => x.id === id); if (!e || p.equipment.includes(id)) return { ok: false }; if (p.money < e.cost) return { ok: false, msg: 'no_money' }; p.money -= e.cost; p.equipment.push(id); return { ok: true }; },
    upgradeGym(p) { if (p.gym >= D.GYM.maxLevel) return { ok: false }; const c = D.GYM.cost(p.gym); if (p.money < c) return { ok: false, msg: 'no_money' }; p.money -= c; p.gym++; return { ok: true }; },
    unlock(p, id) {
      const u = D.UNLOCKS.find(x => x.id === id); if (!u || p.unlocks.includes(id)) return { ok: false };
      if (p.stats[u.req[0]] < u.req[1]) return { ok: false, msg: 'req' };
      if (p.money < u.cost) return { ok: false, msg: 'no_money' };
      p.money -= u.cost; p.unlocks.push(id); return { ok: true };
    },
    // 기술 사용 가능 여부 (해금이 필요 없는 기술은 항상 가능)
    hasMove(p, name) { const m = D.MOVES[name]; return !!m && (!m.unlock || p.unlocks.includes(m.unlock)); },
    // 기술 강화: kind 'p'(힘) 또는 's'(속도)
    upgradeMove(p, name, kind) {
      if (!this.hasMove(p, name)) return { ok: false, msg: 'up_need' };
      const u = p.moveUp[name] || (p.moveUp[name] = { p: 0, s: 0 });
      const lv = u[kind] || 0; if (lv >= D.UPGRADE.max) return { ok: false };
      const c = D.UPGRADE.cost(lv); if (p.money < c) return { ok: false, msg: 'no_money' };
      p.money -= c; u[kind] = lv + 1; return { ok: true };
    },
    // 스타일 룰렛: 가중치 추첨
    spinStyle(p, rnd) {
      if (p.money < D.ROULETTE_COST) return { ok: false, msg: 'no_money' };
      p.money -= D.ROULETTE_COST;
      const list = D.SANTA_STYLES, total = list.reduce((a, s) => a + s.w, 0);
      let r = (rnd || Math.random)() * total, pick = list[0];
      for (const s of list) { if (r < s.w) { pick = s; break; } r -= s.w; }
      const same = p.style === pick.id; p.style = pick.id;
      return { ok: true, style: pick, same };
    }
  };
  MMA.Career = Career;
})();
