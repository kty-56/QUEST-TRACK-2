/* 경기 — 라운드·시간, 타격 판정, 클린치, 테이크다운, 그라운드, 서브미션, KO/TKO/판정, 카메라, 심판 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const THREE = window.THREE;
  const D = MMA.Data, t = (k, v) => MMA.t(k, v);
  const rnd = Math.random;
  // 체력에 들어가는 피해 비율 — 경기가 몇 분 동안 이어지도록 조절 (넉다운 확률은 원래 위력으로 계산)
  const HP_SCALE = 0.22;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

  const REF_LOOK = { species: 'human', outfit: 'ref', scale: 0.97, girth: 1.0, armLen: 1, legLen: 1, head: 1,
    colors: { skin: 0xe8b896, top: 0x16181d, bottom: 0x5a5f6a, trim: 0xffffff, glove: 0xe8b896, boot: 0x111111 } };

  /* 타격 이펙트 (재사용 풀) */
  class FX {
    constructor(scene) {
      this.pool = [];
      const geo = new THREE.SphereGeometry(1, 8, 6);
      for (let i = 0; i < 60; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
        m.visible = false; scene.add(m); this.pool.push({ m, life: 0, max: 1, v: new THREE.Vector3(), s: 0.05, g: 0 });
      }
      this.i = 0;
    }
    burst(pos, color, n, speed, size, grav) {
      for (let k = 0; k < n; k++) {
        const p = this.pool[this.i++ % this.pool.length];
        p.m.visible = true; p.m.position.copy(pos); p.m.material.color.setHex(Array.isArray(color) ? color[k % color.length] : color);
        p.v.set(rnd() - 0.5, rnd() * 0.8, rnd() - 0.5).normalize().multiplyScalar(speed * (0.4 + rnd() * 0.8));
        p.life = p.max = 0.25 + rnd() * 0.35; p.s = size * (0.6 + rnd() * 0.6); p.g = grav || 0;
      }
    }
    update(dt) {
      for (const p of this.pool) {
        if (p.life <= 0) continue;
        p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
        p.v.y -= p.g * dt; p.m.position.addScaledVector(p.v, dt);
        const k = p.life / p.max; p.m.scale.setScalar(p.s * (0.4 + k)); p.m.material.opacity = k;
      }
    }
    dispose(scene) { this.pool.forEach(p => scene.remove(p.m)); }
  }

  class Match {
    constructor(o) {
      this.scene = o.scene; this.arena = o.arena; this.camera = o.camera; this.hooks = o.hooks || {};
      this.settings = o.settings; this.career = !!o.career; this.oppId = o.oppId; this.diff = o.diff;
      this.rounds = 3; this.roundLen = (o.roundMin || 3) * 60;
      const prof = o.profile;
      const santaDef = { look: D.SANTA_LOOK, stats: prof.stats, style: 'mma' };
      const oppDef = D.FIGHTERS[o.oppId];
      this.santa = new MMA.Fighter({ id: 0, def: santaDef, isPlayer: true, scene: this.scene, name: t('profile_name'), unlocks: prof.unlocks, moveUp: prof.moveUp, styleMod: (D.SANTA_STYLES[prof.style] || {}).mod });
      this.opp = new MMA.Fighter({ id: 1, def: oppDef, scene: this.scene, name: oppDef.name[MMA.I18N.lang] || oppDef.name.en, noseLight: o.quality !== 'low' });
      this.fighters = [this.santa, this.opp];
      this.ai = new MMA.AI(this.opp, o.diff, prof.habits);
      this.ref = new MMA.Fighter({ id: 2, def: { look: REF_LOOK, stats: D.FIGHTERS.marlow.stats }, scene: this.scene, name: 'ref' });
      this.ref.isRef = true;
      const sh = this.settings.quality !== 'low';
      this.fighters.forEach(f => f.rig.setShadows(sh)); this.ref.rig.setShadows(sh);
      this.fx = new FX(this.scene);
      this.time = 0; this.round = 1; this.clock = this.roundLen; this.state = 'intro'; this.stateT = 0;
      this.hitStop = 0; this.slow = 0; this.slowScale = 1; this.shake = 0;
      this.clinch = null; this.ground = null; this.result = null;
      this.rs = []; // 라운드별 점수 기록
      this.cam = { pos: new THREE.Vector3(0, 3, -7), look: new THREE.Vector3(0, 1.2, 0), mode: 'intro' };
      this.arena.setJumbo('SANTA', (oppDef.name.en || '').toUpperCase().replace(/"[^"]*"\s*/g, ''), this.career ? 'CAREER · ' + (o.eventName || '') : 'EXHIBITION');
      this.startRound();
    }
    other(f) { return f === this.santa ? this.opp : this.santa; }
    dist() { return Math.hypot(this.santa.pos.x - this.opp.pos.x, this.santa.pos.z - this.opp.pos.z); }
    note(text, type) { if (this.hooks.note) this.hooks.note(text, type); }
    banner(text, sub, ms) { if (this.hooks.banner) this.hooks.banner(text, sub, ms); }
    float(text, f, color) { if (this.hooks.float) { const p = f.rig.world('headC', _c).clone(); p.y += 0.35; this.hooks.float(text, p, color); } }
    rstat(f) { const r = this.rs[this.round - 1]; return r[f === this.santa ? 0 : 1]; }

    startRound() {
      this.rs[this.round - 1] = [{ sig: 0, power: 0, td: 0, kd: 0, ctrl: 0, dmg: 0, att: 0 }, { sig: 0, power: 0, td: 0, kd: 0, ctrl: 0, dmg: 0, att: 0 }];
      this.clinch = null; this.ground = null;
      this.santa.pos.set(0, 0, -2.4); this.opp.pos.set(0, 0, 2.4);
      this.santa.yaw = 0; this.opp.yaw = Math.PI;
      this.fighters.forEach(f => { f.resetState(); f.kdRound = 0; });
      this.ref.pos.set(2.2, 0, 0); this.ref.yaw = -Math.PI / 2;
      this.clock = this.roundLen; this.state = 'intro'; this.stateT = 0; this.cam.mode = 'intro';
      MMA.Audio.say(MMA.I18N.lang === 'ko' ? this.round + '라운드' : 'Round ' + this.round);
      this.banner(t('round_n', { n: this.round }), '', 1800);
    }

    /* ───── 이벤트 ───── */
    onWindup(f, name) {
      const mv = D.MOVES[name];
      if (f === this.santa) { this.ai.observe(mv.cat === 'special' ? 'power' : mv.cat, this.time); this.ai.onOppWindup(name, this); }
      this.rstat(f).att++;
    }
    special(f, name) {
      if (name === 'giftpunch') { this.float(t('gift_line'), f, '#ffe066'); MMA.Audio.play('jingle'); }
      if (name === 'sackslam') { this.float(t('sack_line'), f, '#ffe066'); MMA.Audio.play('hoho'); }
      if (name === 'powerkick') { MMA.Audio.play('jingle'); }
      MMA.Audio.cheer(0.4);
    }
    onTaunt(f) {
      const o = this.other(f);
      const line = o.def.boss ? (rnd() < 0.5 ? t('taunt_line') : t('taunt_line2')) : t('taunt_generic');
      this.float(line, f, '#ffffff'); MMA.Audio.play('hoho'); MMA.Audio.cheer(0.5);
      f.special = Math.min(100, f.special + 25);
      if (f === this.santa) { this.ai.onTaunted(); if (o.def.boss) { o.rage = true; this.note(t('rudolph_rage'), 'boss'); } }
    }
    onWhiff(f) { f.st -= 1.5; }
    onGetUp(f) { this.note(t('standup'), 'info'); }

    /* ───── 타격 판정: 공격 부위 표시점이 상대 부위에 실제로 닿았는지 ───── */
    zonePos(def, zone, out) {
      if (zone === 'head') return { p: def.rig.world('headC', out), r: 0.15 * def.s };
      if (zone === 'body') return { p: def.rig.world('chestC', out), r: 0.24 * def.s * Math.sqrt(def.def.look.girth || 1) };
      const a = def.rig.world('lKnee', out).clone(), b = def.rig.world('rKnee', _b);
      const s = this.attTip || a;
      const pick = a.distanceTo(s) < b.distanceTo(s) ? a : b;
      out.copy(pick); out.y += 0.12 * def.s;
      return { p: out, r: 0.2 * def.s };
    }
    checkStrike(att, def, act) {
      if (['down', 'ko'].includes(def.state)) return;
      const mv = act.mv;
      const tip = att.rig.world(mv.limb, _a);
      this.attTip = tip;
      const z = this.zonePos(def, mv.zone, _c);
      const dx = tip.x - z.p.x, dz = tip.z - z.p.z, dy = tip.y - z.p.y;
      const d = Math.sqrt(dx * dx + dz * dz + dy * dy * 0.3);
      const tol = z.r + (mv.special ? 0.2 : 0.1);
      if (d > tol) return;
      act.hit = true;
      // 회피 성공
      if (def.state === 'dodge' && def.act.name !== 'back') {
        const nt = def.act.t / def.act.dur;
        if (mv.zone === 'head' && nt > 0.05 && nt < 0.9) { def.counterT = 0.6; this.float(t('slipped'), def, '#7fd4ff'); MMA.Audio.play('whoosh', 1); return; }
      }
      this.resolveHit(att, def, mv, z.p.clone());
    }
    resolveHit(att, def, mv, pos) {
      const up = att.moveUp[att.act && att.act.name] || {};
      let dmg = mv.dmg * (0.55 + att.stats[mv.pow] / 90) * att.fatigueDmg() * att.dmgMult * (att.rage ? 1.15 : 1)
        * (1 + D.UPGRADE.powPer * (up.p || 0)) * (mv.kind === 'kick' ? att.sm.kickDmg : att.sm.punchDmg) * def.sm.taken;
      dmg *= 1 - def.stats.defense / 400;
      dmg *= 1 + 0.06 * Math.min(5, Math.max(0, att.combo - 1));
      let counter = false;
      if (def.state === 'attack' && def.act && def.act.t / def.act.dur < def.act.mv.act[0]) { dmg *= 1.4; counter = true; }
      else if (att.counterT > 0) { dmg *= 1.5; counter = true; att.counterT = 0; }
      // 방어
      const g = def.state === 'free' ? def.guard : null;
      let blocked = false, perfect = false, checked = false;
      if (g) {
        if (mv.zone === 'head') { if (g === 'high') blocked = true; else dmg *= 0.85; }
        else if (mv.zone === 'body') { if (g === 'body') blocked = true; else dmg *= 0.7; }
        else if (mv.zone === 'leg') { if (g === 'body') { blocked = true; checked = true; } }
      }
      if (blocked) {
        perfect = def.guardT < 0.2 && !mv.special;
        if (perfect) {
          dmg = 0; att.state = 'stun'; att.stunT = 0.55; att.act = null; att.rig.spin = 0; att.hideProps();
          def.counterT = 0.7; def.special += 6;
          this.float(t('perfect_block'), def, '#7fffb0'); MMA.Audio.play('block', 1.4);
        } else {
          dmg *= (mv.special ? 0.45 : 0.15) + (1 - def.stats.defense / 100) * 0.12;
          def.st -= mv.dmg * 0.45;
          if (checked) { att.legDmg += mv.dmg * 0.6; att.hp -= mv.dmg * 0.25 * HP_SCALE; this.float(t('checked'), def, '#7fd4ff'); }
          MMA.Audio.play('block', 1);
        }
        def.guardT = Math.max(def.guardT, 0.2);
      }
      // 적용
      def.hp -= dmg * HP_SCALE;
      const rsA = this.rstat(att);
      att.fs.landed++; rsA.dmg += dmg;
      if (!blocked) { att.fs.sig++; rsA.sig++; if (dmg >= 9) { att.fs.power++; rsA.power++; } }
      if (mv.zone === 'body' && !blocked) def.st -= dmg * 0.6;
      if (mv.zone === 'leg' && !blocked) def.legDmg += dmg;
      att.special = Math.min(100, att.special + (blocked ? 2 : 5)); def.special = Math.min(100, def.special + 3);
      if (counter && !perfect) this.float(t('counter'), att, '#ffcf4d');
      if (!blocked) {
        def.takeHit(dmg, mv.zone, mv.kind === 'kick' || dmg > 12);
        const heavy = dmg > 13;
        MMA.Audio.play(heavy ? 'heavy' : mv.kind === 'kick' ? 'kick' : 'punch', Math.min(1.3, 0.5 + dmg / 14));
        this.hitStop = heavy ? 0.1 : 0.05;
        if (this.settings.shake) this.shake = Math.min(0.25, 0.04 + dmg * 0.008);
        this.fx.burst(pos, mv.special ? [0xff3344, 0x33ff66, 0xffcc33, 0xffffff] : 0xffffff, mv.special ? 18 : 6, mv.special ? 3 : 1.6, mv.special ? 0.05 : 0.03, mv.special ? 4 : 0);
        MMA.Audio.cheer(Math.min(0.6, dmg / 30));
        if (att.combo >= 3 && att === this.santa) this.float(t('combo_n', { n: att.combo }), att, '#ffd34d');
        if (mv.push) { const dx = def.pos.x - att.pos.x, dz = def.pos.z - att.pos.z, l = Math.hypot(dx, dz) || 1; def.pos.x += dx / l * mv.push * 0.5; def.pos.z += dz / l * mv.push * 0.5; }
      }
      if (att === this.santa && att.special >= 35 && att.special - 5 < 35) this.note(t('special_ready'), 'special');
      // 승부 결정
      if (def.hp <= 0) { def.hp = 0; this.finish(att, def.state === 'ground' ? 'tko' : 'ko'); return; }
      if (!blocked && mv.zone === 'head') {
        const chance = clamp((dmg - 6) / 22, 0, 1) * Math.pow(1 - def.hpRatio, 1.2) * 1.5 + (mv.knockdown || 0) * 0.5;
        if (rnd() < chance) this.knockdown(att, def);
      } else if (!blocked && mv.knockdown && rnd() < mv.knockdown) this.knockdown(att, def);
      // 루돌프 분노 모드
      if (def.def.boss && !def.rage && def.hpRatio < 0.5) { def.rage = true; this.note(t('rudolph_rage'), 'boss'); MMA.Audio.cheer(0.8); }
    }
    knockdown(att, def) {
      if (def.state === 'down' || def.state === 'ground') return;
      def.resetState(); def.state = 'down'; def.downT = 2.6 - def.stats.recovery / 100;
      def.kdRound++; att.fs.kd++; this.rstat(att).kd++;
      this.clinch = null;
      this.banner(t('knockdown'), '', 1200); MMA.Audio.play('thud'); MMA.Audio.cheer(1);
      this.slow = 0.9; this.slowScale = 0.35;
      if (def.kdRound >= 3) this.finish(att, 'tko');
    }

    /* ───── 클린치 ───── */
    tryClinch(f) {
      const o = this.other(f);
      if (o.state === 'down') { this.startGround(f, o, 'side'); return; }
      if (f.st < 5) return;
      const d = this.dist();
      if (d > 1.25 * (f.s + o.s) / 2 + 0.1 || !['free', 'attack', 'hit', 'stun'].includes(o.state)) { f.state = 'stumble'; f.stunT = 0.3; return; }
      f.st -= 5;
      if (f === this.santa) this.ai.observe('clinch', this.time);
      const p = 0.55 + (f.stats.wrestling - o.stats.wrestling) / 150 + (o.state === 'hit' || o.state === 'stun' ? 0.25 : 0);
      if (rnd() < p) {
        this.clinch = { a: f, b: o, t: 0, idle: 0 };
        [f, o].forEach(x => { x.resetState(); x.state = 'clinch'; });
        this.note(t('clinch_on'), 'info'); MMA.Audio.play('step', 2);
      } else { f.state = 'stumble'; f.stunT = 0.4; }
    }
    clinchAction(f, a) {
      const c = this.clinch; if (!c) return;
      const o = this.other(f);
      if (f.act) return;
      const strikeMap = { knee: 'knee', jab: 'knee', lowkick: 'knee', midkick: 'knee', frontkick: 'knee', elbow: 'elbow', cross: 'elbow', lhook: 'elbow', rhook: 'elbow', upper: 'elbow', body: 'knee' };
      if (strikeMap[a]) {
        let name = strikeMap[a]; if (name === 'elbow' && !f.hasMove('elbow')) name = 'knee';
        const mv = D.MOVES[name]; if (f.st < mv.st) return;
        f.st -= mv.st; f.act = { name, mv, t: 0, dur: mv.dur / f.speedMul(), hit: false }; f.fs.thrown++; this.rstat(f).att++;
        if (f === this.santa) this.ai.observe('kick', this.time);
        MMA.Audio.play('whoosh', 0.8); c.idle = 0;
        return;
      }
      if (a === 'clinch') { // 이탈
        const p = 0.45 + (f.stats.wrestling - o.stats.wrestling) / 150 + (o.st < 15 ? 0.2 : 0) + f.sm.clinch - o.sm.clinch;
        f.st -= 4;
        if (rnd() < p) this.breakClinch(t('clinch_break'));
        return;
      }
      if (a === 'takedown' || a === 'singleleg') {
        if (f.st < 10) return;
        f.st -= 10; f.fs.tdAtt++;
        if (f === this.santa) this.ai.observe('td', this.time);
        const body = !f.isSanta || f.hasMoveUnlock('bodylock');
        const p = 0.4 + (f.stats.wrestling - o.stats.wrestling) / 110 + (o.st < 15 ? 0.2 : 0) + (body ? 0.1 : 0) + f.sm.td - o.sm.td;
        if (rnd() < p) { f.fs.td++; this.rstat(f).td++; this.startGround(f, o, body ? 'side' : 'guard'); this.banner(t('takedown'), '', 900); MMA.Audio.play('thud'); MMA.Audio.cheer(0.6); }
        else { this.breakClinch(t('td_defended')); f.state = 'stumble'; f.stunT = 0.5; }
      }
    }
    breakClinch(msg) {
      const c = this.clinch; if (!c) return;
      this.clinch = null;
      [c.a, c.b].forEach(x => { x.resetState(); });
      const dx = c.b.pos.x - c.a.pos.x, dz = c.b.pos.z - c.a.pos.z, l = Math.hypot(dx, dz) || 1;
      c.a.pos.x -= dx / l * 0.35; c.a.pos.z -= dz / l * 0.35; c.b.pos.x += dx / l * 0.35; c.b.pos.z += dz / l * 0.35;
      if (msg) this.note(msg, 'info');
    }
    updateClinch(dt) {
      const c = this.clinch;
      c.t += dt; c.idle += dt;
      const a = c.a, b = c.b;
      // 서로 붙어서 천천히 돈다
      const mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2;
      let ang = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z) + dt * 0.25;
      const half = 0.36 * (a.s + b.s) / 2;
      a.pos.set(mx - Math.sin(ang) * half, 0, mz - Math.cos(ang) * half);
      b.pos.set(mx + Math.sin(ang) * half, 0, mz + Math.cos(ang) * half);
      a.yaw = ang; b.yaw = ang + Math.PI;
      [a, b].forEach(f => {
        f.st = Math.min(f.stCap, f.st + dt * 2);
        if (f.act) {
          f.act.t += dt;
          if (!f.act.hit && f.act.t / f.act.dur >= f.act.mv.act[0]) { f.act.hit = true; const o = this.other(f); this.resolveHit(f, o, f.act.mv, o.rig.world('chestC', _c).clone()); }
          if (f.act && f.act.t >= f.act.dur) f.act = null;
        }
      });
      if (this.clinch && c.idle > 6) { this.breakClinch(); this.note(t('ref_standup'), 'info'); }
    }

    /* ───── 테이크다운 ───── */
    tryTakedown(f, type) {
      const o = this.other(f);
      if (o.state === 'down') { this.startGround(f, o, 'side'); return; }
      if (o.state === 'shoot') { this.trySprawl(f); return; }
      if (f.st < 10) return;
      const d = this.dist();
      if (d > 2.4 * f.s) { f.state = 'stumble'; f.stunT = 0.25; return; }
      f.st -= 10; f.fs.tdAtt++;
      f.state = 'shoot'; f.guard = null;
      f.act = { name: 'shoot', type, t: 0, dur: type === 'single' ? 0.55 : 0.68, speed: clamp((d - 0.65) / 0.35, 0, 5), resolved: false };
      if (f === this.santa) { this.ai.observe('td', this.time); this.ai.onOppShoot(this); }
      else if (this.hooks.prompt) this.hooks.prompt('sprawl');
      MMA.Audio.play('whoosh', 1.4);
    }
    trySprawl(f) {
      const o = this.other(f);
      if (o.state !== 'shoot' || o.act.resolved || !['free', 'attack', 'hit'].includes(f.state)) return;
      f.resetState(); f.state = 'sprawl'; f.act = { name: 'sprawl', t: 0, dur: 0.7 };
    }
    checkTakedown(att, def, act) {
      const d = this.dist();
      if (d > 1.05 * (att.s + def.s) / 2 && act.t / act.dur < 0.85) return;
      act.resolved = true;
      if (d > 1.3 * (att.s + def.s) / 2) { att.state = 'stumble'; att.stunT = 0.4; att.act = null; return; }
      let p = (act.type === 'single' ? 0.58 : 0.5) + (att.stats.wrestling - def.stats.wrestling) / 110;
      if (def.state === 'hit' || def.state === 'stun') p += 0.25;
      if (def.state === 'attack' && def.act && def.act.mv.kind === 'kick') p += 0.3; // 킥 잡기
      if (def.state === 'sprawl') p -= 0.6;
      p += (att.stRatio - def.stRatio) * 0.15;
      if (def.state === 'ground' || def.state === 'down') return;
      if (rnd() < clamp(p, 0.04, 0.95)) {
        att.fs.td++; this.rstat(att).td++;
        def.hp -= 3 + att.stats.wrestling * 0.03; def.st -= 6;
        this.startGround(att, def, 'guard');
        this.banner(t('takedown'), '', 900); MMA.Audio.play('thud'); MMA.Audio.cheer(0.7);
        if (this.settings.shake) this.shake = 0.12;
      } else {
        att.resetState(); att.state = 'stumble'; att.stunT = 0.75;
        def.counterT = 0.7;
        this.float(def.state === 'sprawl' ? t('sprawl') : t('td_defended'), def, '#7fd4ff');
        MMA.Audio.play('step', 2);
      }
    }

    /* ───── 그라운드 ───── */
    startGround(top, bottom, pos) {
      this.clinch = null;
      [top, bottom].forEach(x => { x.resetState(); x.state = 'ground'; });
      top.groundRole = 'top'; bottom.groundRole = 'bottom';
      const anchor = bottom.pos.clone(); this.arena.clamp(anchor, 1.3);
      const yaw = Math.atan2(top.pos.x - bottom.pos.x, top.pos.z - bottom.pos.z);
      this.ground = { top, bottom, pos, t: 0, idle: 0, sub: null, anchor, yaw, advT: [0, 0] };
      this.cam.mode = 'ground';
      this.note(t('pos_' + pos), 'info');
    }
    endGround(msg) {
      const g = this.ground; if (!g) return;
      this.ground = null; this.cam.mode = 'fight';
      [g.top, g.bottom].forEach(x => x.resetState());
      const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
      g.bottom.pos.set(g.anchor.x - fx * 0.6, 0, g.anchor.z - fz * 0.6);
      g.top.pos.set(g.anchor.x + fx * 0.7, 0, g.anchor.z + fz * 0.7);
      this.arena.clamp(g.bottom.pos, 0.45); this.arena.clamp(g.top.pos, 0.45);
      if (msg) this.note(msg, 'info');
    }
    groundPose(f) {
      const g = this.ground;
      if (!g) return { pose: 'supFlat' };
      const top = g.top === f, s = g.sub;
      if (top) {
        const pose = g.pos === 'guard' ? 'topGuard' : g.pos === 'side' ? 'topSide' : 'topMount';
        if (s && s.att === f) return { pose, extra: 'subChoke', rate: 6 };
        if (s && s.def === f) return { pose, extra: 'struggle', w: 0.5, wiggle: true, rate: 8 };
        return { pose, rate: 8 };
      }
      if (s && s.att === f) return { pose: 'subLegs', rate: 6 };
      const pose = g.pos === 'guard' ? 'supGuard' : 'supFlat';
      if (s && s.def === f) return { pose, extra: 'struggle', w: 0.8, wiggle: true, rate: 8 };
      return { pose, rate: 8 };
    }
    groundAction(f, a) {
      const g = this.ground; if (!g) return;
      const o = this.other(f), top = g.top === f, idx = f === this.santa ? 0 : 1;
      if (g.sub) {
        const skill = 0.6 + f.stats.ground / 100;
        if (a === 'gsub' && g.sub.att === f) g.sub.prog += 6 * skill;
        if ((a === 'gdef' || a === 'gadv') && g.sub.def === f) g.sub.prog -= 8.5 * skill * (f.st > 5 ? 1 : 0.5);
        return;
      }
      const strikes = ['gstrike', 'jab', 'cross', 'lhook', 'rhook', 'upper', 'body', 'elbow'];
      if (strikes.includes(a)) {
        if (f.act || f.st < 3) return;
        const mv = D.MOVES.gpunch; f.st -= mv.st;
        f.act = { name: 'gpunch', mv, t: 0, dur: mv.dur / f.speedMul(), hit: false }; f.fs.thrown++; this.rstat(f).att++;
        return;
      }
      if (a === 'gdef') { f.gdefT = 0.6; return; }
      if (g.advT[idx] > 0) return;
      if (a === 'gadv' || a === 'clinch') {
        g.advT[idx] = 0.9; f.st -= 6;
        if (top) {
          if (g.pos === 'mount') return;
          const p = 0.33 + (f.stats.ground - o.stats.ground) / 120 + (o.st < 15 ? 0.2 : 0) + f.sm.ground - o.sm.ground - (o.gdefT > 0 ? 0.15 : 0);
          if (rnd() < p) { g.pos = g.pos === 'guard' ? 'side' : 'mount'; g.idle = 0; this.note(t('pos_' + g.pos), 'info'); MMA.Audio.cheer(0.3); }
        } else {
          const p = 0.3 + ((f.stats.ground + f.stats.wrestling) - (o.stats.ground + o.stats.wrestling)) / 240 + (o.st < 15 ? 0.2 : 0) + f.sm.ground - o.sm.ground;
          if (rnd() < p) {
            g.idle = 0;
            if (g.pos === 'mount') { g.pos = 'side'; this.note(t('escape'), 'info'); }
            else if (g.pos === 'side') { g.pos = 'guard'; this.note(t('escape'), 'info'); }
            else { this.endGround(t('standup')); }
          }
        }
        return;
      }
      if (a === 'gsub' || a === 'takedown') {
        g.advT[idx] = 1.2;
        const can = top ? g.pos !== 'guard' : g.pos === 'guard';
        if (!can || f.st < 12) return;
        f.st -= 12;
        const name = top ? (g.pos === 'side' ? 'sub_armtri' : (rnd() < 0.5 ? 'sub_armbar' : 'sub_kimura')) : (rnd() < 0.5 ? 'sub_triangle' : 'sub_armbar');
        let prog = 28 + (f.stats.ground - o.stats.ground) * 0.35;
        if (f.isSanta && f.hasMoveUnlock('subs')) prog += 12;
        prog += f.sm.sub * 100;
        g.sub = { att: f, def: o, prog: clamp(prog, 10, 60), t: 0, name };
        this.note(t('sub_attempt', { name: t(name) }), 'sub');
        MMA.Audio.cheer(0.5);
        if (o === this.santa && this.hooks.prompt) this.hooks.prompt('subdef');
      }
    }
    updateGround(dt) {
      const g = this.ground;
      g.t += dt; g.idle += dt; g.advT[0] -= dt; g.advT[1] -= dt;
      const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw), rx = -fz, rz = fx;
      const B = g.bottom, T = g.top, s = (B.s + T.s) / 2;
      B.pos.lerp(_a.set(g.anchor.x, 0, g.anchor.z), Math.min(1, dt * 8)); B.yaw = g.yaw;
      let tx, tz, ty;
      if (g.pos === 'guard') { tx = g.anchor.x + fx * 0.6 * s; tz = g.anchor.z + fz * 0.6 * s; ty = g.yaw + Math.PI; }
      else if (g.pos === 'mount') { tx = g.anchor.x - fx * 0.18 * s; tz = g.anchor.z - fz * 0.18 * s; ty = g.yaw + Math.PI; }
      else { tx = g.anchor.x - fx * 0.3 * s + rx * 0.5 * s; tz = g.anchor.z - fz * 0.3 * s + rz * 0.5 * s; ty = Math.atan2(-rx, -rz); }
      T.pos.lerp(_a.set(tx, 0, tz), Math.min(1, dt * 8));
      let d = ty - T.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; T.yaw += d * Math.min(1, dt * 8);
      T.fs.ctrl += dt; this.rstat(T).ctrl += dt;
      [T, B].forEach(f => {
        if (f.gdefT > 0) f.gdefT -= dt;
        f.st = Math.min(f.stCap, f.st + dt * (g.sub ? -3.5 : 2.5));
        if (f.act) {
          f.act.t += dt;
          if (!f.act.hit && f.act.t / f.act.dur >= f.act.mv.act[0]) {
            f.act.hit = true; g.idle = 0;
            const o = this.other(f), top = f === T;
            let dmg = f.act.mv.dmg * (0.55 + f.stats.punch / 90) * f.dmgMult * f.fatigueDmg() * f.sm.punchDmg * this.other(f).sm.taken * (top ? { guard: 0.75, side: 1.0, mount: 1.35 }[g.pos] : 0.35);
            if (o.gdefT > 0) dmg *= 0.4;
            dmg *= 1 - o.stats.defense / 400;
            o.hp -= dmg * HP_SCALE * 1.2; o.rig.flashT = 0.12; f.fs.landed++; f.fs.sig++; this.rstat(f).sig++; this.rstat(f).dmg += dmg;
            f.special = Math.min(100, f.special + 3);
            MMA.Audio.play('punch', 0.5 + dmg / 15); this.fx.burst(o.rig.world('headC', _c).clone(), 0xffffff, 4, 1.2, 0.025);
            if (this.settings.shake) this.shake = 0.05;
            if (o.hp <= 0) { o.hp = 0; this.finish(f, 'tko'); return; }
          }
          if (f.act && f.act.t >= f.act.dur) f.act = null;
        }
      });
      if (!this.ground) return;
      // 서브미션 진행
      if (g.sub) {
        const sb = g.sub; sb.t += dt; g.idle = 0;
        sb.prog += dt * (7 + (sb.att.stats.ground - sb.def.stats.ground) * 0.22 - sb.def.stRatio * 4 + (sb.def.hpRatio < 0.3 ? 4 : 0));
        if (sb.prog >= 100) { this.finish(sb.att, 'sub'); return; }
        if (sb.prog <= 0 || sb.t > 8 || sb.att.st <= 0) {
          g.sub = null; sb.att.st -= 8;
          this.note(t('sub_escaped'), 'info');
          if (g.top === sb.att && g.pos !== 'guard') g.pos = 'guard';
        }
      }
      if (g.idle > 14) this.endGround(t('ref_standup'));
    }

    /* ───── 경기 진행 ───── */
    update(rawDt) {
      let dt = Math.min(0.05, rawDt);
      this.time += dt;
      // 슬로 모션·히트스톱
      if (this.slow > 0) { this.slow -= rawDt; dt *= this.slowScale; }
      let fdt = dt;
      if (this.hitStop > 0) { this.hitStop -= rawDt; fdt = dt * 0.08; }
      this.stateT += rawDt;
      const S = this.santa, O = this.opp;

      if (this.state === 'intro') {
        // 선수 입장 후 심판의 "파이트!"
        S.cmd.mx = S.cmd.mz = 0; S.cmd.actions.length = 0;
        this.ref.extraPose = this.stateT > 1.6 ? 'refFight' : null;
        if (this.stateT > 2.3) {
          this.state = 'fight'; this.cam.mode = 'fight'; this.ref.extraPose = null;
          MMA.Audio.play('bell'); MMA.Audio.say(MMA.I18N.lang === 'ko' ? '파이트!' : 'Fight!'); MMA.Audio.cheer(0.8);
          this.banner(t('fight'), '', 900);
        }
      }
      if (this.state === 'fight') {
        this.clock -= dt;
        this.ai.update(fdt, this, this.time);
        // AI: 쓰러진 상대에게 달려들기
        if (S.state === 'down' && O.state === 'free' && this.dist() < 2.2 && rnd() < dt * 1.5) O.cmd.actions.push('clinch');
        this.fighters.forEach(f => f.update(fdt, this));
        if (this.clinch) this.updateClinch(fdt);
        if (this.ground) this.updateGround(fdt);
        if (this.state === 'fight' && this.clock <= 0) { this.clock = 0; this.endRound(); }
        // 기권 직전 상황 등으로 끝났으면 넘어감
      } else if (this.state === 'roundEnd') {
        this.fighters.forEach(f => { f.cmd.mx = f.cmd.mz = 0; f.cmd.guard = null; f.cmd.actions.length = 0; if (['free', 'hit', 'stun'].includes(f.state)) f.update(fdt, this); });
        if (this.stateT > 2.2) {
          if (this.round >= this.rounds) this.decision();
          else { this.state = 'rest'; this.stateT = 0; if (this.hooks.rest) this.hooks.rest(this.restInfo()); }
        }
      } else if (this.state === 'over') {
        if (this.stateT > 1.2) {
          const w = this.result.winnerF, l = this.result.loserF;
          if (w.state !== 'victory') { w.resetState(); w.state = 'victory'; }
          if (l.state !== 'ko' && l.state !== 'defeat') { l.resetState(); l.state = 'defeat'; }
          this.ref.extraPose = 'refWave';
        }
        if (this.stateT > 4.2 && !this.result.sent) { this.result.sent = true; if (this.hooks.end) this.hooks.end(this.result); }
      }

      // 서로 겹치지 않게 + 케이지 안에
      if (!this.clinch && !this.ground) {
        const dx = O.pos.x - S.pos.x, dz = O.pos.z - S.pos.z, d = Math.hypot(dx, dz) || 0.001;
        const minD = S.radius + O.radius + 0.12;
        if (d < minD && S.state !== 'down' && O.state !== 'down' && S.state !== 'ko' && O.state !== 'ko') {
          const push = (minD - d) / 2; S.pos.x -= dx / d * push; S.pos.z -= dz / d * push; O.pos.x += dx / d * push; O.pos.z += dz / d * push;
        }
      }
      this.fighters.forEach(f => {
        const hard = this.arena.clamp(f.pos, f.radius + 0.12);
        if (hard && f.state === 'hit' && !f._cageT) { MMA.Audio.play('cage', 0.8); f._cageT = 0.6; }
        if (f._cageT > 0) f._cageT -= dt;
      });
      // 심판: 두 선수 옆에서 거리를 두고 따라다닌다
      this.updateRef(dt);
      this.fighters.forEach(f => f.pose(fdt, this, this.time));
      this.ref.pose(dt, this, this.time);
      this.fx.update(dt);
      this.updateCamera(rawDt);
    }
    updateRef(dt) {
      const S = this.santa, O = this.opp, r = this.ref;
      const mx = (S.pos.x + O.pos.x) / 2, mz = (S.pos.z + O.pos.z) / 2;
      let dx = O.pos.x - S.pos.x, dz = O.pos.z - S.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      // 카메라에서 봤을 때 선수들 건너편 비스듬한 곳에 선다 (시야를 가리지 않게)
      const cp = this.cam.pos;
      let vx = mx - cp.x, vz = mz - cp.z; const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
      const ang = 0.85 * (r.refSide || 1), ca = Math.cos(ang), sa = Math.sin(ang);
      _a.set(mx + (vx * ca - vz * sa) * 2.4, 0, mz + (vx * sa + vz * ca) * 2.4);
      if (this.arena.wallDist(_a) < 0.6) { r.refFlipT = (r.refFlipT || 0) + dt; if (r.refFlipT > 1.2) { r.refSide = -(r.refSide || 1); r.refFlipT = 0; } }
      this.arena.clamp(_a, 0.7);
      const ox = r.pos.x, oz = r.pos.z;
      const dd = r.pos.distanceTo(_a);
      if (dd > 0.4) r.pos.lerp(_a, Math.min(1, dt * 1.6));
      const sp = Math.hypot(r.pos.x - ox, r.pos.z - oz) / Math.max(dt, 1e-4);
      r.walkPh += dt * sp * 5; r.moveAmt = Math.min(1, sp / 2.4); r.strafeAmt = 0;
      const want = Math.atan2(mx - r.pos.x, mz - r.pos.z);
      let d = want - r.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; r.yaw += d * Math.min(1, dt * 4);
      // 심판이 선수와 겹치지 않게
      [S, O].forEach(f => { const ex = r.pos.x - f.pos.x, ez = r.pos.z - f.pos.z, e = Math.hypot(ex, ez) || 0.01; if (e < 0.75) { r.pos.x += ex / e * (0.75 - e); r.pos.z += ez / e * (0.75 - e); } });
      this.arena.clamp(r.pos, 0.5);
    }
    updateCamera(dt) {
      const cam = this.camera, c = this.cam, S = this.santa, O = this.opp;
      const desired = _a, look = _b;
      if (c.mode === 'intro') {
        const a = this.stateT * 0.5 - 0.9;
        desired.set(Math.sin(a) * 5.2, 2.4, -Math.cos(a) * 5.2);
        look.set(0, 1.2, 0);
      } else if (c.mode === 'ko') {
        const L = this.result.loserF.pos, a = this.time * 0.35;
        desired.set(L.x + Math.sin(a) * 3.2, 1.9, L.z + Math.cos(a) * 3.2);
        look.set(L.x, 0.6, L.z);
      } else if (c.mode === 'ground' && this.ground) {
        const g = this.ground, fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
        // 산타 쪽 옆에서 내려다본다
        const side = (S.pos.x - g.anchor.x) * -fz + (S.pos.z - g.anchor.z) * fx >= 0 ? 1 : -1;
        desired.set(g.anchor.x - fz * 3.0 * side + fx * 0.6, 2.3, g.anchor.z + fx * 3.0 * side + fz * 0.6);
        look.set(g.anchor.x + fx * 0.3, 0.45, g.anchor.z + fz * 0.3);
      } else {
        const dx = S.pos.x - O.pos.x, dz = S.pos.z - O.pos.z, d = Math.hypot(dx, dz) || 1;
        const bx = dx / d, bz = dz / d; // 상대 → 산타 방향 (산타 뒤쪽)
        const rx = bz, rz = -bx;          // 화면 오른쪽
        const back = 2.3 + d * 0.45, h = 2.05 + d * 0.12, side = 0.95 * S.s;
        desired.set(S.pos.x + bx * back + rx * side, h, S.pos.z + bz * back + rz * side);
        // 케이지 밖으로 나가지 않게: 안쪽으로 밀고 대신 높인다
        const before = desired.clone();
        this.arena.clamp(desired, 0.3);
        const pushed = before.distanceTo(desired);
        desired.y += Math.min(1.3, pushed * 0.9);
        look.set(S.pos.x * 0.35 + O.pos.x * 0.65, 1.15, S.pos.z * 0.35 + O.pos.z * 0.65);
      }
      const k = 1 - Math.exp(-(c.mode === 'fight' ? 4.5 : 2.5) * dt);
      c.pos.lerp(desired, k); c.look.lerp(look, k);
      // 카메라가 선수 몸 안으로 들어가지 않게
      [S, O].forEach(f => { const ex = c.pos.x - f.pos.x, ez = c.pos.z - f.pos.z, e = Math.hypot(ex, ez); if (e < 0.7 && c.pos.y < 2.2) { c.pos.x += ex / (e || 1) * (0.7 - e); c.pos.z += ez / (e || 1) * (0.7 - e); } });
      cam.position.copy(c.pos);
      if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.2); cam.position.x += (rnd() - 0.5) * this.shake * 0.5; cam.position.y += (rnd() - 0.5) * this.shake * 0.5; }
      cam.lookAt(c.look);
      const fov = c.mode === 'fight' ? 58 : 52;
      if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * k; cam.updateProjectionMatrix(); }
    }

    endRound() {
      this.state = 'roundEnd'; this.stateT = 0;
      if (this.ground) this.endGround(); if (this.clinch) this.breakClinch();
      this.fighters.forEach(f => { if (f.state === 'down') { f.resetState(); } });
      MMA.Audio.play('bell3'); MMA.Audio.cheer(0.6);
      this.banner(t('round_end'), t('round_n', { n: this.round }), 1800);
    }
    restInfo() {
      const S = this.santa, O = this.opp, sc = this.scoreRound(this.round - 1);
      const tips = [];
      if (S.hpRatio < 0.45) tips.push('advice_hp');
      if (S.stRatio < 0.35) tips.push('advice_st');
      tips.push(sc[0] >= sc[1] ? 'advice_lead' : 'advice_behind');
      if (this.ai.style.td > 0.5) tips.push('advice_td');
      if ((this.ai.style.w.midkick || 0) + (this.ai.style.w.lowkick || 0) > 5) tips.push('advice_kick');
      return { round: this.round, tips: tips.slice(0, 3), santa: S, opp: O };
    }
    // 휴식 후 다음 라운드
    nextRound() {
      this.fighters.forEach(f => {
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * (0.06 + f.stats.recovery / 1000));
        f.stCap = f.maxSt * (1 - 0.05 * this.round);
        f.st = f.stCap; f.legDmg *= 0.6;
      });
      this.round++;
      this.startRound();
    }
    // 라운드 점수 (유효타·강타·테이크다운·다운·컨트롤·피해)
    scoreRound(i) {
      const r = this.rs[i]; if (!r) return [0, 0];
      return r.map(x => x.sig * 1 + x.power * 1.5 + x.td * 4 + x.kd * 10 + x.ctrl / 8 + x.dmg * 0.08 + x.att * 0.05);
    }
    decision() {
      const judges = [];
      for (let j = 0; j < 3; j++) {
        let a = 0, b = 0;
        for (let i = 0; i < this.rs.length; i++) {
          const sc = this.scoreRound(i);
          const s0 = sc[0] * (1 + (rnd() - 0.5) * 0.25), s1 = sc[1] * (1 + (rnd() - 0.5) * 0.25);
          const diff = s0 - s1, kd0 = this.rs[i][0].kd, kd1 = this.rs[i][1].kd;
          if (Math.abs(diff) < 1.2) { a += 10; b += 10; }
          else if (diff > 0) { a += 10; b += (diff > 18 || kd0 - kd1 >= 2) ? 8 : 9; }
          else { b += 10; a += (-diff > 18 || kd1 - kd0 >= 2) ? 8 : 9; }
        }
        judges.push([a, b]);
      }
      const sw = judges.filter(j => j[0] > j[1]).length, ow = judges.filter(j => j[1] > j[0]).length;
      let winner = null, decType = 'm_dec';
      if (sw > ow) winner = this.santa; else if (ow > sw) winner = this.opp;
      if (winner) {
        const ww = Math.max(sw, ow), dr = 3 - sw - ow;
        decType = ww === 3 ? 'm_dec_u' : (dr > 0 ? 'm_dec_m' : 'm_dec_s');
      }
      MMA.Audio.say(MMA.I18N.lang === 'ko' ? '심판 판정' : 'Judges decision');
      this.finish(winner, 'dec', { judges, decType });
    }
    finish(winner, method, extra) {
      if (this.state === 'over') return;
      const loser = winner ? this.other(winner) : null;
      const elapsed = this.roundLen - Math.max(0, this.clock);
      this.result = Object.assign({ win: winner === this.santa ? true : winner === null ? null : false, method, round: this.round,
        time: Math.floor(elapsed / 60) + ':' + String(Math.floor(elapsed % 60)).padStart(2, '0'),
        winnerF: winner || this.santa, loserF: loser || this.opp, oppId: this.oppId, diff: this.diff,
        stats: { santa: Object.assign({}, this.santa.fs), opp: Object.assign({}, this.opp.fs) }, habits: this.ai.obs }, extra || {});
      this.state = 'over'; this.stateT = 0;
      this.clinch = null;
      if (this.ground && method !== 'tko' && method !== 'sub') this.endGround();
      if (method === 'ko' || method === 'tko' || method === 'sub') {
        if (this.ground) { const g = this.ground; this.ground = null; [g.top, g.bottom].forEach(x => { x.act = null; }); }
        loser.resetState(); loser.state = 'ko';
        if (method === 'sub') { loser.state = 'defeat'; }
        this.slow = 1.6; this.slowScale = 0.3; this.cam.mode = 'ko';
        MMA.Audio.play('bell3'); MMA.Audio.cheer(1.2);
        this.banner(t('m_' + method), '', 2200);
        MMA.Audio.say(method === 'sub' ? (MMA.I18N.lang === 'ko' ? '서브미션!' : 'Submission!') : (MMA.I18N.lang === 'ko' ? '경기 종료!' : 'It is all over!'));
      } else if (method === 'dec') {
        this.banner(t('judges_dec'), winner ? (winner === this.santa ? t('win') : t('lose')) : t('draw'), 2400);
      }
      this.fighters.forEach(f => { f.cmd.actions.length = 0; f.cmd.mx = f.cmd.mz = 0; f.cmd.guard = null; });
    }
    forfeit() { this.finish(this.opp, 'forfeit'); this.result.sent = true; }
    dispose() {
      this.fighters.forEach(f => f.dispose()); this.ref.dispose(); this.fx.dispose(this.scene);
    }
  }

  // 해금 확인 도우미
  MMA.Fighter.prototype.hasMoveUnlock = function (id) { return !this.isSanta || this.unlocks.includes(id); };

  MMA.Match = Match;
})();
