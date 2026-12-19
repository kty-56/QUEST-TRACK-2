/* 선수 — 능력치, 상태 기계(이동/공격/피격/회피/클린치/그라운드…), 포즈 합성
 * 플레이어와 AI 는 똑같이 fighter.cmd (이동 값 + 동작 대기열) 로 조종된다. */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const THREE = window.THREE;
  const R = MMA.Rig, D = MMA.Data;
  const P = R.P;

  const _v = new THREE.Vector3();

  class Fighter {
    constructor(o) {
      this.id = o.id; this.def = o.def; this.isPlayer = !!o.isPlayer; this.isSanta = o.def.look.species === 'santa';
      this.name = o.name; this.stats = Object.assign({}, o.def.stats);
      this.unlocks = o.unlocks || []; this.moveUp = o.moveUp || {};
      this.sm = Object.assign({ punchDmg: 1, punchSpd: 1, kickDmg: 1, kickSpd: 1, td: 0, clinch: 0, ground: 0, taken: 1, move: 1, stCost: 1, stRegen: 1, sub: 0 }, o.styleMod || {});
      this.rig = R.build(o.def.look, { noseLight: o.noseLight });
      o.scene.add(this.rig.root);
      this.s = this.rig.s; this.radius = 0.3 * this.s * Math.sqrt(o.def.look.girth || 1);
      this.pos = new THREE.Vector3(); this.yaw = 0; this.vel = new THREE.Vector3();
      this.maxHp = 70 + this.stats.health * 1.1;
      this.maxSt = 60 + this.stats.stamina * 0.9;
      this.dmgMult = o.dmgMult || 1;
      this.cmd = { mx: 0, mz: 0, guard: null, actions: [] };
      this.tgt = R.newPose(); this.base = R.newPose();
      this.resetForFight();
    }
    resetForFight() {
      this.hp = this.maxHp; this.st = this.maxSt; this.stCap = this.maxSt; this.special = 0; this.cds = {};
      this.legDmg = 0; this.rage = false;
      this.fs = { thrown: 0, landed: 0, sig: 0, td: 0, tdAtt: 0, kd: 0, ctrl: 0, power: 0 };
      this.resetState();
    }
    resetState() {
      this.state = 'free'; this.act = null; this.guard = null; this.guardT = 9; this.buffer = null;
      this.combo = 0; this.comboT = 0; this.counterT = 0; this.stunT = 0; this.downT = 0; this.kdRound = 0;
      this.walkPh = 0; this.moveAmt = 0; this.strafeAmt = 0; this.cmd.actions.length = 0;
      this.rig.spin = 0; this.groundRole = null; this.subRole = null; this.hitZone = null; this.hitT = 0;
      if (this.rig.extras.gift) this.rig.extras.gift.visible = false;
      if (this.rig.extras.sack) this.rig.extras.sack.visible = false;
    }
    get hpRatio() { return Math.max(0, this.hp / this.maxHp); }
    get stRatio() { return Math.max(0, this.st / this.maxSt); }
    // 스태미나가 40% 아래로 떨어지면 점점 느려지고(최저 55%) 약해진다(최저 40%) — 플레이어·상대 모두 적용
    stFactor() { return Math.min(1, this.stRatio / 0.4); }
    fatigueSpd() { return 0.55 + 0.45 * this.stFactor(); }
    fatigueDmg() { return 0.4 + 0.6 * this.stFactor(); }
    speedMul() { return (0.82 + this.stats.speed / 220) * this.fatigueSpd(); }
    moveSpeed() { return (1.6 + this.stats.move * 0.012) * (1 - Math.min(0.35, this.legDmg / 120)) * (0.75 + 0.25 * this.stFactor()) * this.sm.move; }
    canAct() { return this.state === 'free' || (this.state === 'attack' && this.act && this.act.t / this.act.dur > 0.62); }
    hasMove(name) { const m = D.MOVES[name]; if (!m) return false; if (!m.unlock) return true; return !this.isSanta || this.unlocks.includes(m.unlock); }

    /* 공격 시작 (조건 확인 후) */
    startAttack(name, match) {
      const mv = D.MOVES[name];
      if (!mv || !this.hasMove(name)) { if (this.isPlayer && mv) match.note(MMA.t('locked_skill'), 'warn'); return false; }
      if (mv.special) {
        if (!this.isSanta) return false;
        if ((this.cds[name] || 0) > 0) { if (this.isPlayer) match.note(MMA.t('cooldown'), 'warn'); return false; }
        if (this.special < mv.sp) { if (this.isPlayer) match.note(MMA.t('not_enough_special'), 'warn'); return false; }
        this.special -= mv.sp; this.cds[name] = mv.cd;
        match.special(this, name);
      }
      const chained = this.state === 'attack';
      this.combo = chained || this.comboT > 0 ? this.combo + 1 : 1;
      const up = this.moveUp[name] || {}, isKick = mv.kind === 'kick';
      const spd = this.speedMul() * (chained ? 1.1 : 1) * (1 + D.UPGRADE.spdPer * (up.s || 0)) * (isKick ? this.sm.kickSpd : this.sm.punchSpd);
      this.state = 'attack';
      this.act = { name, mv, t: 0, dur: mv.dur / spd, hit: false, done: false, chained };
      this.st -= mv.st * (this.st < 15 ? 1.2 : 1) * this.sm.stCost;
      if (this.isPlayer && this.stRatio < 0.25 && !mv.special && !(this._tiredN > 0)) { match.note(MMA.t('tired'), 'warn'); this._tiredN = 6; } else if (this._tiredN > 0) this._tiredN--;
      this.fs.thrown++;
      this.guard = null;
      if (this.rig.extras.gift) this.rig.extras.gift.visible = name === 'giftpunch';
      if (this.rig.extras.sack) this.rig.extras.sack.visible = name === 'sackslam';
      match.onWindup(this, name);
      MMA.Audio.play('whoosh', mv.kind === 'kick' ? 1.2 : 0.8);
      return true;
    }

    /* 한 프레임 */
    update(dt, match) {
      const opp = match.other(this);
      const cmd = this.cmd;
      // 타이머
      for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt;
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
      if (this.counterT > 0) this.counterT -= dt;
      this.guardT += dt;

      // 대기열 동작 처리
      while (cmd.actions.length) {
        const a = cmd.actions.shift();
        this.handleAction(a, match, opp);
      }

      // 상태별 처리
      const st = this.state;
      if (st === 'free') {
        // 가드
        const g = cmd.guard;
        if (g !== this.guard) { this.guard = g; if (g) this.guardT = 0; }
        this.locomote(dt, match, opp, this.guard ? 0.62 : 1);
        // 스태미나 회복
        const regen = (2.6 + this.stats.recovery * 0.05) * (this.guard ? 0.55 : 1) * this.sm.stRegen;
        this.st = Math.min(this.stCap, this.st + regen * dt);
        if (this.buffer) { const b = this.buffer; this.buffer = null; this.startAttack(b, match); }
      } else if (st === 'attack') {
        const a = this.act; a.t += dt;
        const nt = a.t / a.dur, mv = a.mv;
        // 발 내딛기
        if (nt > 0.15 && nt < mv.act[1]) { const step = (mv.step || 0) * this.s / (a.dur * (mv.act[1] - 0.15)); this.moveDir(match, opp, step * dt, 0); }
        else this.locomote(dt, match, opp, 0.15);
        if (!a.hit && nt >= mv.act[0] && nt <= mv.act[1]) match.checkStrike(this, opp, a);
        if (!a.done && nt > mv.act[1]) { a.done = true; if (!a.hit) match.onWhiff(this, a); }
        // 콤보: 회복 구간에서 다음 공격으로 끊어 잇기
        if (this.buffer && nt > Math.max(0.62, mv.act[1] + 0.02) && !mv.special) { const b = this.buffer; this.buffer = null; this.comboT = 0.5; this.startAttack(b, match); }
        else if (nt >= 1) { this.state = 'free'; this.act = null; this.rig.spin = 0; this.comboT = 0.45; this.hideProps(); }
      } else if (st === 'hit' || st === 'stumble' || st === 'stun') {
        this.stunT -= dt; this.locomote(dt, match, opp, 0.2);
        if (this.stunT <= 0) this.state = 'free';
      } else if (st === 'dodge') {
        const a = this.act; a.t += dt;
        const nt = a.t / a.dur;
        if (a.name === 'back') this.moveDir(match, opp, -dt * 3.2 * Math.sin(Math.PI * nt) * 1.6, 0);
        else this.moveDir(match, opp, -dt * 0.4, (a.name === 'slipL' ? -1 : 1) * dt * 1.4 * Math.sin(Math.PI * nt));
        if (nt >= 1) { this.state = 'free'; this.act = null; }
      } else if (st === 'shoot') {
        const a = this.act; a.t += dt; const nt = a.t / a.dur;
        if (nt < 0.6) this.moveDir(match, opp, dt * a.speed, 0);
        if (!a.resolved && nt > 0.35) match.checkTakedown(this, opp, a);
        if (nt >= 1) { this.state = 'free'; this.act = null; }
      } else if (st === 'sprawl') {
        const a = this.act; a.t += dt; if (a.t >= a.dur) { this.state = 'free'; this.act = null; }
      } else if (st === 'taunt') {
        const a = this.act; a.t += dt;
        if (a.t >= a.dur) { this.state = 'free'; this.act = null; }
      } else if (st === 'down') {
        this.downT -= dt;
        if (this.downT <= 0 && this.hp > 0) { this.state = 'stun'; this.stunT = 0.5; match.onGetUp(this); }
      }
      // 상대를 바라본다 (그라운드·클린치는 match 가 정함)
      if (['free', 'attack', 'hit', 'dodge', 'stumble', 'stun', 'taunt', 'shoot'].includes(this.state) && opp) {
        const want = Math.atan2(opp.pos.x - this.pos.x, opp.pos.z - this.pos.z);
        let d = want - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        this.yaw += d * Math.min(1, dt * (this.state === 'attack' ? 5 : 10));
      }
      this.st = Math.max(0, this.st);
      this.special = Math.min(100, this.special);
    }

    handleAction(a, match, opp) {
      if (this.state === 'ko' || this.state === 'victory' || this.state === 'defeat' || this.state === 'down') return;
      if (this.state === 'clinch') { match.clinchAction(this, a); return; }
      if (this.state === 'ground') { match.groundAction(this, a); return; }
      const mv = D.MOVES[a];
      if (mv && mv.kind !== 'ground') {
        if (this.state === 'free') this.startAttack(a, match);
        else if (this.state === 'attack') this.buffer = a; // 콤보 입력 저장
        return;
      }
      if (!this.canAct() && a !== 'back') return;
      switch (a) {
        case 'slipL': case 'slipR': case 'back':
          if (this.state !== 'free' && !(this.state === 'attack' && this.act.t / this.act.dur > 0.55)) return;
          if (this.st < 4) return;
          this.st -= a === 'back' ? 5 : 4; this.state = 'dodge'; this.guard = null;
          this.act = { name: a, t: 0, dur: (a === 'back' ? 0.42 : 0.38) / Math.min(1.15, this.speedMul()) };
          MMA.Audio.play('step', 1.5);
          break;
        case 'clinch': if (this.state === 'free') match.tryClinch(this); break;
        case 'takedown': case 'singleleg': if (this.state === 'free') match.tryTakedown(this, a === 'singleleg' ? 'single' : 'double'); break;
        case 'sprawl': match.trySprawl(this); break;
        case 'taunt':
          if (this.state !== 'free' || (this.cds.taunt || 0) > 0) { if (this.isPlayer && (this.cds.taunt || 0) > 0) match.note(MMA.t('cooldown'), 'warn'); return; }
          this.cds.taunt = 15; this.state = 'taunt'; this.act = { name: 'taunt', t: 0, dur: 1.6 };
          match.onTaunt(this);
          break;
      }
    }

    // 상대 기준 앞(+)/뒤(-), 오른쪽(+)/왼쪽(-) 으로 이동
    moveDir(match, opp, fwd, right) {
      let fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      if (opp) { const dx = opp.pos.x - this.pos.x, dz = opp.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1; fx = dx / l; fz = dz / l; }
      const rx = -fz, rz = fx;
      this.pos.x += fx * fwd + rx * right; this.pos.z += fz * fwd + rz * right;
    }
    locomote(dt, match, opp, mul) {
      const c = this.cmd;
      let mz = c.mz, mx = c.mx; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      const sp = this.moveSpeed() * mul * (mz < 0 ? 0.85 : 1);
      // 부드러운 가속
      const k = Math.min(1, dt * 10);
      this.vel.x += (mz * sp - this.vel.x) * k; this.vel.z += (mx * sp - this.vel.z) * k;
      this.moveDir(match, opp, this.vel.x * dt, this.vel.z * dt);
      const amt = Math.hypot(this.vel.x, this.vel.z);
      this.moveAmt = this.vel.x / 2.4; this.strafeAmt = this.vel.z / 2.4;
      const prev = this.walkPh;
      this.walkPh += dt * amt * 5.2;
      if (amt > 0.3 && Math.floor(prev / Math.PI) !== Math.floor(this.walkPh / Math.PI)) MMA.Audio.play('step', 0.6);
    }
    hideProps() { if (this.rig.extras.gift) this.rig.extras.gift.visible = false; if (this.rig.extras.sack) this.rig.extras.sack.visible = false; }

    /* 피격 처리 */
    takeHit(dmg, zone, heavy) {
      this.hitZone = zone; this.hitT = 0;
      if (this.state === 'ground' || this.state === 'down' || this.state === 'ko') { this.rig.flashT = 0.12; return; }
      if (this.state === 'attack' && dmg < 6 && !heavy) { this.rig.flashT = 0.1; return; } // 가벼운 공격은 공격을 끊지 못함
      if (this.state === 'clinch') { this.rig.flashT = 0.12; return; }
      this.hideProps(); this.rig.spin = 0;
      this.state = 'hit'; this.act = null; this.buffer = null; this.guard = null;
      this.stunT = Math.min(0.75, 0.14 + dmg * 0.018); this.rig.flashT = 0.12;
    }

    /* 포즈 합성 */
    pose(dt, match, time) {
      const base = this.base, tgt = this.tgt, rig = this.rig;
      R.copyPose(R.STANCE, base);
      if (this.isRef || this.neutral) R.overlay(base, P.neutral);
      if (this.extraPose) R.overlay(base, P[this.extraPose], this.extraW == null ? 1 : this.extraW);
      let rate = 12;
      // 걷기: 발을 번갈아 앞뒤로, 들어 올림
      const ph = this.walkPh, mv = Math.min(1, Math.abs(this.moveAmt) + Math.abs(this.strafeAmt));
      if (mv > 0.02) {
        const sw = Math.sin(ph), lift = 0.07 * mv;
        base.lF += sw * 0.14 * this.moveAmt * 1.4; base.rF -= sw * 0.14 * this.moveAmt * 1.4;
        base.lFy = Math.max(0, sw) * lift; base.rFy = Math.max(0, -sw) * lift;
        base.hips[2] += this.strafeAmt * 0.08; base.spine[2] -= this.strafeAmt * 0.06;
        base.lHip[2] += Math.max(0, sw) * this.strafeAmt * 0.12; base.rHip[2] += Math.max(0, -sw) * this.strafeAmt * 0.12;
        base.py += Math.abs(Math.cos(ph)) * 0.015 - 0.01;
      } else {
        // 대기 중 호흡·바운스
        base.py += Math.sin(time * 4.2 + this.id) * 0.012;
        base.chest[0] += Math.sin(time * 2.1 + this.id) * 0.015;
      }
      if (this.st < this.maxSt * 0.25) { base.spine[0] += 0.1; base.lSh[0] += 0.25; base.rSh[0] += 0.25; base.lEl[0] += 0.4; base.rEl[0] += 0.4; } // 지치면 손이 처짐
      if (this.guard === 'high') R.overlay(base, P.guardHigh, Math.min(1, this.guardT * 12));
      else if (this.guard === 'body') R.overlay(base, P.guardBody, Math.min(1, this.guardT * 12));

      const st = this.state;
      rig.spin = 0;
      if (st === 'attack' && this.act) {
        const a = this.act, mv = a.mv, nt = Math.min(1, a.t / a.dur);
        rig.spin = R.sampleAnim(mv.anim, nt, base, tgt);
        if (a.name === 'powerkick' && nt >= 0.98) rig.spin = 0;
        // 조준: 상대의 실제 머리/몸/다리 위치를 향해 팔·다리 각도를 보정
        const aim = R.AIM[mv.anim], opp = match && match.other ? match.other(this) : null;
        if (aim && opp && mv.limb) {
          if (!a.aim) a.aim = [0, 0];
          a.aimN = (a.aimN || 0) + 1;
          if ((a.aimN === 1 || a.aimN % 3 === 0) && nt < mv.act[1]) {
            const ext = this._ext || (this._ext = R.newPose());
            const midSpin = R.sampleAnim(mv.anim, (mv.act[0] + mv.act[1]) / 2, base, ext);
            rig.root.position.set(this.pos.x, 0, this.pos.z); rig.root.rotation.y = this.yaw;
            const sp = rig.spinner.rotation.y; rig.spinner.rotation.y = midSpin;
            const z = match.zonePos(opp, mv.zone, this._aimT || (this._aimT = new THREE.Vector3()));
            rig.solveAim(ext, mv.limb, aim, z.p, a.aim);
            rig.spinner.rotation.y = sp;
            const d = Math.hypot(opp.pos.x - this.pos.x, opp.pos.z - this.pos.z);
            a.aimScale = Math.max(0, Math.min(1, 1 - (d - 1.6 * this.s) / 0.6));
          }
          const e = nt < mv.act[0] ? Math.min(1, nt / mv.act[0]) : nt <= mv.act[1] ? 1 : 1 - (nt - mv.act[1]) / (1 - mv.act[1]);
          const w = e * e * (3 - 2 * e) * (a.aimScale == null ? 1 : a.aimScale);
          R.addAim(tgt, aim, a.aim[0] * w, a.aim[1] * w);
        }
        rate = 32;
      } else if (st === 'taunt') {
        R.sampleAnim('taunt', this.act.t / this.act.dur, base, tgt);
        tgt.py += Math.abs(Math.sin(time * 9)) * 0.03; tgt.hips[2] = Math.sin(time * 9) * 0.12; rate = 16;
      } else if (st === 'hit' || st === 'stun') {
        R.copyPose(base, tgt);
        const w = st === 'stun' ? 0.5 : Math.min(1, this.stunT * 5);
        R.overlay(tgt, this.hitZone === 'body' ? P.hitBody : this.hitZone === 'leg' ? P.hitLeg : P.hitHead, w);
        rate = 22;
      } else if (st === 'stumble') { R.copyPose(base, tgt); R.overlay(tgt, P.stumble); rate = 14; }
      else if (st === 'dodge') {
        R.copyPose(base, tgt);
        const nt = this.act.t / this.act.dur, e = Math.sin(Math.PI * Math.min(1, nt * 1.15));
        R.overlay(tgt, this.act.name === 'slipL' ? P.slipL : this.act.name === 'slipR' ? P.slipR : P.backstep, e);
        rate = 26;
      } else if (st === 'shoot') { R.copyPose(base, tgt); R.overlay(tgt, P.shoot); rate = 20; }
      else if (st === 'sprawl') { R.copyPose(base, tgt); R.overlay(tgt, P.sprawl); rate = 20; }
      else if (st === 'clinch') {
        R.overlay(base, P.clinch);
        if (this.act && this.act.mv) { rig.spin = 0; R.sampleAnim(this.act.mv.anim, Math.min(1, this.act.t / this.act.dur), base, tgt); rate = 26; }
        else { R.copyPose(base, tgt); tgt.py += Math.sin(time * 5 + this.id) * 0.01; }
      } else if (st === 'ground') {
        const gp = match.groundPose(this);
        R.copyPose(R.STANCE, base); R.overlay(base, P[gp.pose]);
        base.ikL = 0; base.ikR = 0;
        if (gp.extra) R.overlay(base, P[gp.extra], gp.w == null ? 1 : gp.w);
        if (this.act && this.act.mv) { R.sampleAnim('gpunch', Math.min(1, this.act.t / this.act.dur), base, tgt); rate = 24; }
        else { R.copyPose(base, tgt); if (gp.wiggle) { tgt.spine[2] = Math.sin(time * 14) * 0.15; tgt.neck[1] = Math.sin(time * 11) * 0.3; } }
        rate = Math.min(rate, gp.rate || 10);
      } else if (st === 'down') {
        R.copyPose(R.STANCE, tgt); R.overlay(tgt, this.hp <= 0 ? P.koFlat : P.sitDazed); tgt.ikL = 0; tgt.ikR = 0; rate = 9;
      } else if (st === 'ko') { R.copyPose(R.STANCE, tgt); R.overlay(tgt, P.koFlat); tgt.ikL = 0; tgt.ikR = 0; rate = 7; }
      else if (st === 'victory') {
        R.copyPose(R.STANCE, tgt); R.overlay(tgt, P.victory);
        tgt.py = Math.abs(Math.sin(time * 5)) * 0.1; tgt.lSh[2] += Math.sin(time * 5) * 0.15; tgt.rSh[2] -= Math.sin(time * 5) * 0.15; rate = 8;
      } else if (st === 'defeat') { R.copyPose(R.STANCE, tgt); R.overlay(tgt, P.defeat); rate = 5; }
      else R.copyPose(base, tgt);
      rig.apply(tgt, rate, dt);
      rig.flash(dt);
      // 월드 위치
      rig.root.position.set(this.pos.x, 0, this.pos.z);
      rig.root.rotation.y = this.yaw;
      // 루돌프 코 빛
      if (rig.extras.noseMat) {
        const glow = this.rage ? 2.2 + Math.sin(time * 12) * 0.8 : 1.3 + Math.sin(time * 3) * 0.2;
        rig.extras.noseMat.emissiveIntensity = glow;
        if (rig.extras.noseLight) rig.extras.noseLight.intensity = glow * 0.8;
      }
    }

    worldPos(marker) { return this.rig.world(marker, _v); }
    dispose() { this.rig.dispose(); }
  }

  MMA.Fighter = Fighter;
})();
