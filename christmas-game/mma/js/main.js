/* 시작 — 렌더러·장면·카메라, 메뉴 배경 연출, 경기 흐름, 키보드/마우스 입력, 품질·프레임 관리 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const t = (k, v) => MMA.t(k, v);

  const QUALITY = {
    low: { pr: 0.75, shadows: false, shadowSize: 512, crowd: 250, snow: 250, aa: false },
    medium: { pr: 1, shadows: true, shadowSize: 1024, crowd: 600, snow: 500, aa: true },
    high: { pr: 1.5, shadows: true, shadowSize: 2048, crowd: 1100, snow: 900, aa: true },
    ultra: { pr: 2, shadows: true, shadowSize: 4096, crowd: 1800, snow: 1500, aa: true }
  };
  const QORDER = ['low', 'medium', 'high', 'ultra'];

  const App = {
    renderer: null, scene: null, camera: null, arena: null, match: null, paused: false,
    keys: {}, time: 0, menuFighters: [], restT: 0, resting: false, autoQ: null,
    fps: { acc: 0, n: 0, low: 0, value: 60 },

    boot() {
      if (!window.THREE) { document.getElementById('loading-text').textContent = MMA.t('cdn_fail'); return; }
      MMA.Save.load();
      const st = MMA.Save.settings;
      MMA.I18N.lang = st.lang || (navigator.language && navigator.language.startsWith('ko') ? 'ko' : 'en');
      MMA.I18N.apply();
      document.getElementById('loading-text').textContent = t('loading');
      const Q = QUALITY[st.quality] || QUALITY.high;
      const canvas = document.getElementById('game');
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance' });
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(52, 1, 0.05, 120);
      this.arena = MMA.Arena.build(this.scene, Q);
      this.applyQuality(false);
      this.buildMenuScene();
      window.addEventListener('resize', () => this.resize()); this.resize();
      this.bindInput();
      MMA.UI.init();
      // 첫 화면
      setTimeout(() => {
        document.getElementById('loading').classList.remove('show');
        if (!st.lang) MMA.UI.go('s-lang', true); else MMA.UI.go('s-menu', true);
      }, 300);
      this.last = performance.now();
      const loop = now => { requestAnimationFrame(loop); this.frame(now); };
      requestAnimationFrame(loop);
    },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    },
    // 품질 적용 (rebuild: 관중·눈 개수까지 다시 만들기)
    applyQuality(rebuild) {
      const st = MMA.Save.settings, Q = QUALITY[this.autoQ || st.quality] || QUALITY.high;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
      this.renderer.shadowMap.enabled = Q.shadows;
      this.arena.setShadows(Q.shadows, Q.shadowSize);
      this.scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { m.needsUpdate = true; }); } });
      if (rebuild && !this.match) {
        this.autoQ = null;
        const old = this.arena.group; this.scene.remove(old);
        old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
        this.arena = MMA.Arena.build(this.scene, QUALITY[st.quality]);
        this.applyQuality(false);
      }
    },
    // 메인 메뉴 배경: 산타와 루돌프의 대치
    buildMenuScene() {
      const D = MMA.Data;
      const santa = new MMA.Fighter({ id: 10, def: { look: D.SANTA_LOOK, stats: MMA.Save.defaultProfile().stats }, scene: this.scene, name: 'santa' });
      const rud = new MMA.Fighter({ id: 11, def: D.FIGHTERS.rudolph, scene: this.scene, name: 'rudolph' });
      santa.pos.set(-0.95, 0, 0); santa.yaw = Math.PI / 2;
      rud.pos.set(1.05, 0, 0); rud.yaw = -Math.PI / 2;
      this.menuFighters = [santa, rud];
    },
    setMenuVisible(v) { this.menuFighters.forEach(f => { f.rig.root.visible = v; }); },
    project(p) {
      const v = p.clone().project(this.camera);
      if (v.z > 1) return null;
      return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
    },

    /* ───── 경기 흐름 ───── */
    startFight(opts) {
      MMA.Audio.init();
      if (this.match) { this.match.dispose(); this.match = null; }
      const st = MMA.Save.settings;
      const prof = opts.career ? MMA.Save.profile : (MMA.Save.profile || MMA.Save.tempProfile());
      const cur = opts.career ? MMA.Career.current(prof) : null;
      this.setMenuVisible(false);
      this.match = new MMA.Match({
        scene: this.scene, arena: this.arena, camera: this.camera, settings: st, profile: prof,
        oppId: opts.oppId, diff: opts.diff, career: opts.career, roundMin: st.roundMin, quality: st.quality,
        eventName: cur ? (cur.defense ? 'TITLE DEFENSE' : 'STAGE ' + (cur.tier + 1)) : '',
        hooks: {
          note: (s, ty) => MMA.UI.note(s, ty), banner: (a, b, ms) => MMA.UI.banner(a, b, ms), float: (s, p, c) => MMA.UI.float(s, p, c),
          prompt: k => MMA.UI.prompt(k), rest: info => this.startRest(info), end: r => this.onEnd(r)
        }
      });
      this.match.career = !!opts.career;
      this.paused = false; this.resting = false; this.keys = {};
      MMA.UI.stack = [];
      MMA.UI.showOnly('hud');
      MMA.UI.hudStart(this.match);
    },
    startRest(info) { this.resting = true; this.restT = 10; MMA.UI.rest(info, this.restT); },
    endRest() { if (!this.resting || !this.match) return; this.resting = false; this.match.nextRound(); MMA.UI.showOnly('hud'); },
    pause() { if (!this.match || this.match.state === 'over' || this.resting) return; this.paused = true; this.keys = {}; MMA.UI.stack = []; MMA.UI.showOnly('s-pause'); },
    resume() { this.paused = false; this.keys = {}; MMA.UI.stack = []; MMA.UI.showOnly('hud'); },
    forfeit() {
      if (!this.match) return;
      this.paused = false;
      this.match.forfeit();
      this.onEnd(this.match.result);
    },
    onEnd(r) {
      r.career = this.match.career;
      let reward = null;
      const prof = MMA.Save.profile;
      if (prof) {
        reward = MMA.Career.applyResult(prof, r, r.career);
        MMA.Save.saveProfile();
        if (!r.career) reward = null;
      }
      MMA.Audio.play(r.win === true ? 'win' : 'lose');
      MMA.UI.result(r, reward);
    },
    toMenu(keepUI) {
      if (this.match) { this.match.dispose(); this.match = null; }
      this.paused = false; this.resting = false;
      this.arena.setJumbo();
      this.setMenuVisible(true);
      if (!keepUI) MMA.UI.go('s-menu', true);
    },

    /* ───── 입력 ───── */
    bindInput() {
      const prevent = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
      window.addEventListener('keydown', e => {
        if (MMA.UI.waitKey) return;
        MMA.Audio.init();
        if (this.match && prevent.includes(e.code)) e.preventDefault();
        if (e.code === 'Escape') {
          if (this.match && !this.resting && this.match.state !== 'over') { if (this.paused) { if (MMA.UI.cur === 's-pause') this.resume(); else MMA.UI.back(); } else this.pause(); }
          else if (!this.match && MMA.UI.stack.length) MMA.UI.back();
          return;
        }
        if (this.resting && e.code === 'Space') { this.endRest(); return; }
        if (e.repeat) return;
        this.keys[e.code] = true;
        if (this.match && !this.paused && this.match.state === 'fight') this.onPress(e.code);
      });
      window.addEventListener('keyup', e => { this.keys[e.code] = false; });
      window.addEventListener('blur', () => { this.keys = {}; });
      const canvas = this.renderer.domElement;
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      window.addEventListener('mousedown', e => {
        if (!this.match || this.paused || this.match.state !== 'fight' || e.target !== canvas) return;
        MMA.Audio.init();
        const easy = MMA.Save.settings.control === 'easy';
        if (e.button === 0) this.doAction(easy ? 'attack' : 'jab');
        if (e.button === 2) this.doAction(easy ? 'strong' : 'cross');
      });
    },
    keyMap() { const st = MMA.Save.settings; return st.control === 'easy' ? st.keysEasy : st.keys; },
    held(action) { const c = this.keyMap()[action]; return !!(c && this.keys[c]); },
    onPress(code) {
      const map = this.keyMap();
      for (const a in map) if (map[a] === code) this.doAction(a);
    },
    // 키 동작 → 선수 동작 이름
    doAction(a) {
      const m = this.match, f = m.santa, o = m.opp, push = x => f.cmd.actions.push(x);
      const easy = MMA.Save.settings.control === 'easy';
      if (['up', 'down', 'left', 'right'].includes(a)) return;
      if (f.state === 'ground') {
        const gmap = { jab: 'gstrike', cross: 'gstrike', lhook: 'gstrike', rhook: 'gstrike', upper: 'gstrike', body: 'gstrike', elbow: 'gstrike', attack: 'gstrike',
          clinch: 'gadv', grapple: 'gadv', takedown: 'gsub', strong: 'gsub', guard: 'gdef', bodyguard: 'gdef' };
        if (gmap[a]) push(gmap[a]);
        return;
      }
      if (!easy) {
        const special = { special1: 'giftpunch', special2: 'powerkick', special3: 'sackslam' }[a];
        if (special) return push(special);
        if (a === 'takedown') return push(this.held('left') || this.held('right') ? 'singleleg' : 'takedown');
        if (a === 'guard' || a === 'bodyguard') return;
        return push(a);
      }
      // 간편 조작: 상황에 맞는 기술을 자동으로 고른다
      const d = m.dist();
      const comboIdx = (f.state === 'attack' || f.comboT > 0) ? f.combo : 0;
      if (a === 'attack') {
        if (f.state === 'clinch') return push('knee');
        const seq = d < 1.15 ? ['jab', 'cross', 'lhook', 'upper', 'body'] : d < 1.6 ? ['jab', 'cross', 'lhook', 'lowkick'] : ['jab', 'cross', 'frontkick'];
        return push(seq[comboIdx % seq.length]);
      }
      if (a === 'strong') {
        if (f.state === 'clinch') return push(f.hasMove('elbow') ? 'elbow' : 'knee');
        // 해금한 새 기술도 섞어서 쓴다
        const pick = list => { const ok = list.filter(n => f.hasMove(n)); return ok[comboIdx % ok.length]; };
        if (d < 1.1) return push(pick(['upper', 'rhook', 'overhand', 'spinfist']));
        if (d < 1.65) return push(o.guard === 'body' && f.hasMove('highkick') ? 'highkick' : pick(['midkick', 'spinkick', 'flyknee', 'overhand']));
        return push(f.hasMove('superman') && comboIdx % 2 === 0 ? 'superman' : 'frontkick');
      }
      if (a === 'dodge') {
        if (o.state === 'attack' && o.act) { const mv = o.act.mv; if (mv.kind === 'kick') return push('back'); return push(o.act.name === 'jab' || o.act.name === 'lhook' ? 'slipR' : 'slipL'); }
        return push('back');
      }
      if (a === 'grapple') {
        if (f.state === 'clinch') return push('takedown');
        if (o.state === 'shoot' || o.state === 'down') return push(o.state === 'down' ? 'clinch' : 'takedown');
        return push(d < 1.05 ? 'clinch' : 'takedown');
      }
      if (a === 'special') {
        const cd = n => (f.cds[n] || 0) <= 0;
        if (f.hasMove('sackslam') && f.special >= 100 && cd('sackslam')) return push('sackslam');
        if (f.hasMove('powerkick') && f.special >= 50 && cd('powerkick')) return push('powerkick');
        return push('giftpunch');
      }
      if (a === 'taunt') return push('taunt');
    },
    // 매 프레임: 이동과 가드 (누르고 있는 키)
    readHeld() {
      const m = this.match, f = m.santa, c = f.cmd, easy = MMA.Save.settings.control === 'easy';
      if (m.state !== 'fight') { c.mx = c.mz = 0; c.guard = null; return; }
      c.mz = (this.held('up') ? 1 : 0) - (this.held('down') ? 1 : 0);
      c.mx = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
      if (easy) {
        if (this.held('guard')) { const o = m.opp; c.guard = (o.state === 'attack' && o.act && o.act.mv.zone !== 'head') ? 'body' : 'high'; }
        else c.guard = null;
      } else c.guard = this.held('guard') ? 'high' : this.held('bodyguard') ? 'body' : null;
    },

    /* ───── 프레임 ───── */
    frame(now) {
      const rawDt = Math.max(0, Math.min(0.1, (now - this.last) / 1000) || 0); this.last = now;
      this.time += rawDt;
      const dt = Math.min(0.05, rawDt);
      let excite = 0.2;
      if (this.match) {
        if (!this.paused) {
          if (this.resting) {
            this.restT -= rawDt; MMA.UI.restCount(this.restT);
            if (this.restT <= 0) this.endRest();
          } else {
            this.readHeld();
            this.match.update(rawDt);
          }
          MMA.UI.hud(this.match);
        }
        excite = this.match.state === 'fight' ? 0.35 + (this.match.ground ? 0.2 : 0) : 0.6;
      } else {
        // 메뉴: 두 선수 대치 + 천천히 도는 카메라
        this.menuFighters.forEach(f => { f.state = 'free'; f.cmd.mx = 0; f.cmd.mz = 0; f.pose(dt, null, this.time); });
        const a = this.time * 0.12;
        this.camera.position.set(Math.sin(a) * 1.2 - 0.2, 1.65, -3.6 + Math.cos(a) * 0.4);
        this.camera.lookAt(0.2, 1.3, 0);
        if (this.camera.fov !== 46) { this.camera.fov = 46; this.camera.updateProjectionMatrix(); }
      }
      this.arena.update(dt, this.time, excite);
      MMA.Audio.setCrowd(this.match ? 1 : 0.4, rawDt);
      this.renderer.render(this.scene, this.camera);
      this.monitorFps(rawDt);
    },
    // 프레임이 계속 낮으면 그래픽 효과를 자동으로 줄인다 (전투 기능은 그대로)
    monitorFps(dt) {
      const f = this.fps; f.acc += dt; f.n++;
      if (f.acc < 2) return;
      f.value = f.n / f.acc; f.acc = 0; f.n = 0;
      if (!MMA.Save.settings.autoQuality || document.hidden) return;
      if (f.value < 38) f.low++; else f.low = 0;
      if (f.low >= 2) {
        f.low = 0;
        const cur = this.autoQ || MMA.Save.settings.quality, i = QORDER.indexOf(cur);
        if (i > 0) { this.autoQ = QORDER[i - 1]; this.applyQuality(false); }
      }
    }
  };
  MMA.App = App;
  window.addEventListener('DOMContentLoaded', () => App.boot());
})();
