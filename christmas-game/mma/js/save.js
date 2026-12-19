/* 저장 — 커리어(profile)와 설정(settings)을 브라우저 localStorage 에 보관한다 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const D = MMA.Data;
  const PKEY = 'svr_mma_career_v1', SKEY = 'svr_mma_settings_v1';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function defaultProfile() {
    const stats = {}; D.STATS.forEach(s => { stats[s] = 40; });
    return {
      v: 1, stats, money: 300, sessions: 3,
      tier: 0, fight: 0, champion: false, defenses: 0,
      record: { w: 0, l: 0, ko: 0, tko: 0, sub: 0, dec: 0 },
      history: [], met: [],
      coaches: [], equipment: [], gym: 1, unlocks: [], style: 'allround', moveUp: {},
      habits: { jab: 0, power: 0, kick: 0, td: 0, clinch: 0, total: 0, aggr: 0 }
    };
  }
  function defaultSettings() {
    return {
      lang: null, control: 'expert', roundMin: 3, diffAdj: 0,
      vol: { master: 0.8, sfx: 0.9, crowd: 0.6, voice: 0.8 },
      quality: 'high', autoQuality: true, shake: true, hints: true,
      keys: clone(D.KEYS_EXPERT), keysEasy: clone(D.KEYS_EASY)
    };
  }
  // 저장본에 빠진 칸이 있으면 기본값으로 채운다 (버전이 바뀌어도 안전)
  function fill(def, obj) {
    if (!obj || typeof obj !== 'object') return def;
    Object.keys(def).forEach(k => {
      if (obj[k] === undefined || obj[k] === null && def[k] !== null) obj[k] = def[k];
      else if (def[k] && typeof def[k] === 'object' && !Array.isArray(def[k])) obj[k] = fill(def[k], obj[k]);
    });
    return obj;
  }

  const Save = {
    profile: null,
    settings: null,
    hasCareer() { try { return !!localStorage.getItem(PKEY); } catch (e) { return false; } },
    load() {
      try { this.settings = fill(defaultSettings(), JSON.parse(localStorage.getItem(SKEY) || 'null')); } catch (e) { this.settings = defaultSettings(); }
      try { const raw = localStorage.getItem(PKEY); this.profile = raw ? fill(defaultProfile(), JSON.parse(raw)) : null; } catch (e) { this.profile = null; }
      // 숫자 이상값 방지
      if (this.profile) D.STATS.forEach(s => { const v = +this.profile.stats[s]; this.profile.stats[s] = isFinite(v) ? Math.max(1, Math.min(100, v)) : 40; });
    },
    newCareer() { this.profile = defaultProfile(); this.saveProfile(); return this.profile; },
    saveProfile() { if (!this.profile) return; try { localStorage.setItem(PKEY, JSON.stringify(this.profile)); } catch (e) { /* 저장 공간 없음 */ } },
    saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(this.settings)); } catch (e) { /* 무시 */ } },
    resetCareer() { try { localStorage.removeItem(PKEY); } catch (e) { /* 무시 */ } this.profile = null; },
    defaultProfile, defaultSettings,
    // 빠른 대전·메뉴용 임시 프로필 (저장하지 않음)
    tempProfile() { return defaultProfile(); }
  };
  MMA.Save = Save;
})();
