/* 상대 AI — 거리 조절, 공격 선택, 반응 방어, 카운터, 테이크다운, 그라운드 판단
 * 적응형: 플레이어가 쓴 기술 통계(이번 경기 + 지난 경기 기억)를 가중치로 바꿔 방어·카운터 비중을 조절한다.
 * (머신러닝이 아니라 통계와 가중치 기반 의사결정이다.) */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const D = MMA.Data;
  const rnd = Math.random;

  // 기술별 대략적인 사거리 (선수 중심 사이 거리, 키 1 기준) — tests/smoke.js 의 측정값으로 맞춤
  const REACH = { jab: 1.1, cross: 1.1, lhook: 1.0, rhook: 1.0, upper: 0.9, body: 1.05, elbow: 0.85, lowkick: 1.1, midkick: 1.15, highkick: 1.15, frontkick: 1.25, knee: 0.9, overhand: 1.05, superman: 1.5, spinfist: 1.05, flyknee: 1.4, spinkick: 1.2 };

  function pickWeighted(w, filter) {
    let sum = 0; const keys = [];
    for (const k in w) { if (w[k] > 0 && (!filter || filter(k))) { sum += w[k]; keys.push(k); } }
    let r = rnd() * sum;
    for (const k of keys) { r -= w[k]; if (r <= 0) return k; }
    return keys[keys.length - 1];
  }

  class AI {
    constructor(f, diffKey, memory) {
      this.f = f; this.diffKey = diffKey;
      this.d = Object.assign({}, D.DIFFS[diffKey]);
      this.style = D.STYLES[f.def.style] || D.STYLES.mma;
      this.f.dmgMult = this.d.mult;
      this.mem = memory || null;
      this.obs = { jab: 0, power: 0, kick: 0, td: 0, clinch: 0, total: 0 };
      this.atkTimes = [];
      this.oppGuard = { high: 0, body: 0, none: 0 };
      this.thinkT = 0.5; this.circle = rnd() < 0.5 ? 1 : -1; this.circleT = 2;
      this.holdGuard = null; this.holdT = 0; this.combo = []; this.retreatT = 0;
      this.sched = []; this.announced = {}; this.tauntRage = 0; this.tapT = 0;
      this.bias = { guard: 0, check: 0, sprawl: 0, counter: 0, power: 0 };
    }
    // 플레이어 행동 기록
    observe(cat, t) {
      if (!this.obs.hasOwnProperty(cat)) return;
      this.obs[cat]++; this.obs.total++;
      this.atkTimes.push(t);
      this.updateBias();
    }
    updateBias() {
      const o = this.obs, n = Math.max(10, o.total), m = this.mem;
      const memW = this.diffKey === 'novice' ? 0 : 0.5;
      const share = k => o[k] / n + (m && m.total > 5 ? (m[k] / m.total) * memW * 0.5 : 0);
      const aggr = Math.min(1, this.atkTimes.length / 14);
      this.bias.guard = Math.min(0.8, share('jab') * 1.4);
      this.bias.power = Math.min(0.8, share('power') * 1.2);
      this.bias.check = Math.min(0.9, share('kick') * 1.8);
      this.bias.sprawl = Math.min(0.9, share('td') * 3);
      this.bias.counter = Math.min(0.8, aggr * 0.7 + (m ? (m.aggr || 0) * memW * 0.3 : 0));
    }
    announce(key, match) {
      if (this.announced[key] || this.diffKey === 'novice') return;
      this.announced[key] = true; match.note(MMA.t(key), 'ai');
    }

    // 상대가 공격 준비 동작을 시작했을 때
    onOppWindup(name, match) {
      const f = this.f, opp = match.other(f), mv = D.MOVES[name];
      if (!mv || !['free', 'attack'].includes(f.state)) return;
      const react = this.d.react * (0.8 + rnd() * 0.5) * (f.st < 10 ? 1.3 : 1);
      const toActive = (mv.dur / opp.speedMul()) * mv.act[0];
      if (react > toActive + 0.03) return; // 너무 빨라서 반응 못 함
      const dist = match.dist();
      const defMul = this.tauntRage > 0 ? 0.6 : 1;
      let pDef = this.d.defend * defMul;
      if (mv.cat === 'jab') pDef *= 1 + this.bias.guard;
      if (mv.cat === 'power') pDef *= 1 + this.bias.power;
      if (mv.cat === 'kick') pDef *= 1 + this.bias.check;
      if (this.bias.guard > 0.35 && mv.cat === 'jab') this.announce('ai_read_jab', match);
      if (this.bias.power > 0.4 && mv.cat === 'power') this.announce('ai_read_power', match);
      if (this.bias.check > 0.35 && mv.cat === 'kick') this.announce('ai_read_kick', match);
      const pCounter = this.d.counter * (1 + this.bias.counter);
      if (this.bias.counter > 0.45) this.announce('ai_read_aggr', match);
      const r = rnd();
      let resp = null;
      if (r < pDef) {
        if (mv.zone === 'head') {
          const q = rnd();
          if (mv.kind === 'punch' && q < 0.35) resp = name === 'lhook' || name === 'jab' ? 'slipR' : 'slipL';
          else if (mv.kind === 'kick' && q < 0.3 && dist < 2) resp = 'back';
          else resp = 'G:high';
        } else resp = 'G:body';
      } else if (r < pDef + pCounter && dist < 1.5 && f.st > 10) {
        resp = rnd() < 0.6 ? 'jab' : 'cross';
      }
      if (resp) this.sched.push({ t: react, a: resp, ttl: toActive + mv.dur * 0.5 });
    }
    onOppShoot(match) {
      const f = this.f;
      const react = this.d.react * (0.8 + rnd() * 0.4);
      if (rnd() < this.d.sprawl * (1 + this.bias.sprawl)) this.sched.push({ t: react, a: 'sprawl', ttl: 0.6 });
      if (this.bias.sprawl > 0.4) this.announce('ai_read_td', match);
    }
    onTaunted() { this.tauntRage = 6; }

    update(dt, match, time) {
      const f = this.f, c = f.cmd, opp = match.other(f);
      if (this.tauntRage > 0) this.tauntRage -= dt;
      // 오래된 공격 기록 지우기 (최근 10초만)
      while (this.atkTimes.length && time - this.atkTimes[0] > 10) this.atkTimes.shift();
      // 상대 가드 습관 관찰
      if (opp.guard === 'high') this.oppGuard.high += dt; else if (opp.guard === 'body') this.oppGuard.body += dt; else this.oppGuard.none += dt;
      // 예약된 반응 실행
      for (let i = this.sched.length - 1; i >= 0; i--) {
        const s = this.sched[i]; s.t -= dt; s.ttl -= dt;
        if (s.t <= 0) {
          this.sched.splice(i, 1);
          if (s.a.startsWith('G:')) { this.holdGuard = s.a.slice(2); this.holdT = 0.55; }
          else c.actions.push(s.a);
        }
      }
      if (this.holdT > 0) { this.holdT -= dt; if (this.holdT <= 0) this.holdGuard = null; }

      if (f.state === 'ground') { this.groundAI(dt, match); c.mx = c.mz = 0; c.guard = null; return; }
      if (f.state === 'clinch') { this.clinchAI(dt, match); c.mx = c.mz = 0; c.guard = null; return; }
      if (!['free', 'attack', 'hit', 'stun', 'dodge'].includes(f.state)) { c.mx = c.mz = 0; c.guard = null; return; }

      const dist = match.dist();
      const st = this.style;
      const rage = f.rage || this.tauntRage > 0;
      const aggr = st.aggr * (rage ? 1.35 : 1) * (f.stRatio < 0.3 ? 0.5 : 1);
      const range = st.range * (0.85 + 0.15 * f.s);
      // 이동
      let want = range;
      if (f.stRatio < 0.22 || this.retreatT > 0) want = 2.6;
      if (this.retreatT > 0) this.retreatT -= dt;
      c.mz = Math.max(-1, Math.min(1, (dist - want) * 1.8));
      this.circleT -= dt;
      if (this.circleT <= 0) { this.circleT = 1.5 + rnd() * 2.5; this.circle = rnd() < 0.5 ? -this.circle : this.circle; }
      const wall = match.arena.wallDist(f.pos);
      c.mx = this.circle * (wall < 1.2 ? 0.95 : 0.45);
      if (dist < 0.75) c.mz = -0.6;
      // 가드
      const inDanger = dist < 1.9;
      let g = this.holdGuard;
      if (!g && inDanger && f.state === 'free' && rnd() < 0.02 + this.bias.guard * 0.05) { this.holdGuard = 'high'; this.holdT = 0.4 + rnd() * 0.5; }
      c.guard = g;

      // 판단 주기
      this.thinkT -= dt;
      if (this.combo.length && f.state === 'attack' && !f.buffer) f.buffer = this.combo.shift();
      if (this.thinkT > 0 || f.state !== 'free') return;
      this.thinkT = this.d.think * (0.7 + rnd() * 0.6) * (rage ? 0.75 : 1);
      if (this.holdGuard && rnd() < 0.6) return;
      // 그래플링 선택
      if (opp.state === 'free' || opp.state === 'attack') {
        if (dist < 1.9 && dist > 0.8 && rnd() < st.td * this.d.td * 0.35 * (f.stRatio > 0.3 ? 1 : 0.3)) { c.actions.push(rnd() < 0.5 ? 'takedown' : 'singleleg'); return; }
        if (dist < 1.1 && rnd() < st.clinch * 0.25) { c.actions.push('clinch'); return; }
      }
      // 타격 선택
      if (dist < range + 0.3 && rnd() < aggr + 0.25) {
        if (rnd() > this.d.accuracy && dist > range + 0.1) { c.mz = 1; return; } // 거리 판단 실수
        const w = Object.assign({}, st.w);
        // 상대가 머리를 막으면 몸·다리를, 몸을 막으면 머리를 노린다
        const og = this.oppGuard, tot = og.high + og.body + og.none + 0.01;
        if (og.high / tot > 0.35) { w.body = (w.body || 1) * 2; w.lowkick = (w.lowkick || 1) * 2; w.midkick = (w.midkick || 0.5) * 1.6; }
        if (og.body / tot > 0.3) { w.lhook = (w.lhook || 1) * 1.6; w.highkick = (w.highkick || 0.3) * 1.8; }
        // 거리별 적합한 기술
        const fits = k => { const m = D.MOVES[k]; if (!m || m.special || !f.hasMove(k)) return false; if (m.unlock && !f.def.boss && this.diffKey === 'novice') return false;
          const reach = REACH[k] * f.s;
          return dist < reach + 0.05; };
        const first = pickWeighted(w, fits);
        if (!first) { c.mz = 1; return; }
        c.actions.push(first);
        const n = Math.floor(rnd() * this.d.combo);
        this.combo = [];
        for (let i = 0; i < n; i++) { const k = pickWeighted(w, k2 => D.MOVES[k2] && D.MOVES[k2].kind === 'punch' && fits(k2)); if (k) this.combo.push(k); }
        if (st.hitrun) this.retreatT = 0.8 + rnd() * 0.6;
      }
    }

    clinchAI(dt, match) {
      const f = this.f, c = f.cmd;
      this.thinkT -= dt;
      if (this.thinkT > 0) return;
      this.thinkT = this.d.think * (0.8 + rnd() * 0.6);
      const r = rnd(), st = this.style;
      if (r < 0.45) c.actions.push(rnd() < 0.7 ? 'knee' : (f.hasMove('elbow') ? 'elbow' : 'knee'));
      else if (r < 0.45 + st.td * 0.35) c.actions.push('takedown');
      else if (r < 0.85) c.actions.push('clinch'); // 이탈 시도
    }

    groundAI(dt, match) {
      const f = this.f, c = f.cmd, g = match.ground;
      if (!g) return;
      const top = g.top === f;
      // 서브미션 중
      if (g.sub) {
        const rate = { novice: 3, normal: 5, expert: 7, champion: 9 }[this.diffKey];
        this.tapT -= dt;
        if (this.tapT <= 0) { this.tapT = 1 / rate * (0.7 + rnd() * 0.6); c.actions.push(g.sub.att === f ? 'gsub' : 'gdef'); }
        return;
      }
      this.thinkT -= dt;
      if (this.thinkT > 0) return;
      this.thinkT = this.d.think * (1.0 + rnd() * 0.8);
      const st = this.style, r = rnd();
      const groundSkill = f.stats.ground / 100;
      if (top) {
        const subP = (st.subs ? 0.25 : 0.08) * (g.pos !== 'guard' ? 1.5 : 0) * (0.5 + groundSkill);
        if (r < subP) c.actions.push('gsub');
        else if (r < subP + (g.pos === 'mount' ? 0.1 : 0.3)) c.actions.push('gadv');
        else c.actions.push('gstrike');
      } else {
        const subP = g.pos === 'guard' ? (st.subs ? 0.2 : 0.06) * (0.5 + groundSkill) : 0;
        if (r < subP) c.actions.push('gsub');
        else if (r < subP + 0.5) c.actions.push('gadv');
        else if (r < 0.8) c.actions.push('gdef');
        else c.actions.push('gstrike');
      }
    }
  }

  MMA.AI = AI;
})();
