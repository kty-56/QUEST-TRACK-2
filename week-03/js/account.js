// 계정: 이 브라우저에 만드는 닉네임 + 비밀번호. 회원 정보를 맡길 서버가 없어서 비밀번호는 밖으로 안 나간다.
// 닉네임이 겹치지 않게, 글을 보관해 주는 공개 서버 두 곳에 "이 이름은 찼다"는 서명된 표시만 올린다.
(function (root) {
  'use strict';
  const LIST = 'week03.accounts', ME = 'week03.me', LAST = 'week03.last', MOVED = 'week03.moved', PENDING = 'week03.pending', FREED = 'week03.freed', NICK = 'week03.nick';
  // 계정마다 따로 두는 것. 화질·소리·조작법처럼 기기에 맞춘 것은 같이 쓴다
  const PERSONAL = ['save', 'nick', 'look', 'admin', 'luck', 'gifts', 'charms', 'free', 'god', 'blocked'].map(k => 'week03.' + k);
  const PASS_MIN = 4, ROUNDS = 310000, SINCE = Date.UTC(2026, 11, 1), RENEW_MS = 12 * 3600 * 1000;
  const FULL = '브라우저 저장 공간이 꽉 찼어';
  const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };
  const utf = s => new TextEncoder().encode(s);
  const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function lock(pass, salt, rounds) {
    const base = await crypto.subtle.importKey('raw', utf(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return text(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: rounds }, base, 256));
  }

  // ---- 이름 명부 ----
  // 서버에는 이름 대신 이름의 해시를 올린다. 같은 이름이면 같은 자리다
  const seat = async nick => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', utf(nick))).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
  const body = (spot, at) => utf(spot + '|' + at);

  async function newKey(now) {
    const pair = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
    return { pub: text(await crypto.subtle.exportKey('raw', pair.publicKey)), key: await crypto.subtle.exportKey('jwk', pair.privateKey), at: now };
  }
  async function stamp(spot, own) {
    const key = await crypto.subtle.importKey('jwk', own.key, ALG, false, ['sign']);
    return { k: own.pub, at: own.at, s: text(await crypto.subtle.sign(SIGN, key, body(spot, own.at))) };
  }
  async function genuine(raw, spot, now) {
    try {
      const r = JSON.parse(raw);
      if (typeof r.k !== 'string' || typeof r.s !== 'string' || !Number.isInteger(r.at) || r.at < SINCE || r.at > now + 300000) return null;
      const key = await crypto.subtle.importKey('raw', bytes(r.k), ALG, false, ['verify']);
      return await crypto.subtle.verify(SIGN, key, bytes(r.s), body(spot, r.at)) ? { k: r.k, at: r.at, s: r.s } : null;
    } catch (e) { return null; }
  }
  const sooner = (a, b) => a.at < b.at || (a.at === b.at && a.k < b.k);

  // 'ok' 내 이름이 됐다 · 'taken' 먼저 쓴 사람이 있다 · 'offline' 아무 데도 못 물어봤다
  async function claim({ mqtt, urls, base, nick, own, listen = 2000, settle = 1500, patience = 12000, extra = 5000, now = Date.now }) {
    if (!mqtt) return 'offline';
    const spot = await seat(nick), topic = base + '/' + spot, mine = await stamp(spot, own);
    const checks = []; let first = null;
    const see = raw => checks.push(genuine(raw, spot, now()).then(r => { if (r && r.k !== own.pub && (!first || sooner(r, first))) first = r; }));
    const desks = urls.map(url => {
      const desk = { up: false };
      const c = desk.client = mqtt.connect(url, { clientId: 'fn-' + text(crypto.getRandomValues(new Uint8Array(9))), clean: true, reconnectPeriod: 0, connectTimeout: patience });
      desk.asked = new Promise(done => {
        c.on('connect', () => c.subscribe(topic, { qos: 1 }, err => { if (err) return done(); setTimeout(() => { desk.up = true; done(); }, listen); }));
        c.on('message', (t, payload) => { if (t === topic && payload.length && payload.length < 1000) see(payload.toString()); });
        c.on('error', done);
        c.on('close', () => { desk.up = false; done(); });
      });
      return desk;
    });
    try {
      // 한 곳이 답하면 나머지는 조금만 더 기다린다
      const all = Promise.all(desks.map(d => d.asked));
      await Promise.race([sleep(patience), all, Promise.race(desks.map(d => d.asked.then(() => (d.up ? 0 : sleep(patience))))).then(() => sleep(extra))]);
      await Promise.all(checks);
      const up = desks.filter(d => d.up);
      if (!up.length) return 'offline';
      const tell = r => Promise.all(up.map(d => Promise.race([sleep(5000), new Promise(done => d.client.publish(topic, JSON.stringify(r), { qos: 1, retain: true }, err => done(!err)))])));
      const beaten = () => first && sooner(first, mine);
      if (!beaten()) {
        const told = await tell(mine);
        if (!told.some(Boolean)) return 'offline';
        await sleep(settle); // 같은 순간에 같은 이름을 만든 사람이 있는지
        await Promise.all(checks);
        if (!first) return 'ok';
      }
      // 겹쳤다면 먼저 만든 쪽 표시가 두 서버에 남게 한다
      await tell(beaten() ? first : mine);
      return beaten() ? 'taken' : 'ok';
    } finally { for (const d of desks) d.client.end(true); }
  }

  // 닉네임을 바꾸면 쓰던 이름은 남이 쓸 수 있게 비운다
  // pub: 그 이름에 걸어 둔 내 열쇠. 그사이 남이 쓰기 시작했으면 건드리지 않는다. 한 곳이라도 답했으면 true
  async function release({ mqtt, urls, base, nick, pub, listen = 2000, patience = 12000 }) {
    if (!mqtt) return false;
    const topic = base + '/' + await seat(nick);
    const told = await Promise.all(urls.map(url => new Promise(done => {
      const c = mqtt.connect(url, { clientId: 'fn-' + text(crypto.getRandomValues(new Uint8Array(9))), clean: true, reconnectPeriod: 0, connectTimeout: patience });
      let open = true;
      const end = ok => { if (open) { open = false; c.end(true); done(ok === true); } };
      setTimeout(end, patience);
      c.on('error', end);
      c.on('close', end);
      c.on('message', (t, payload) => {
        if (t !== topic || !payload.length || !open) return;
        let mine = false;
        try { mine = JSON.parse(payload.toString()).k === pub; } catch (e) { /* 내 표시가 아니다 */ }
        if (mine) c.publish(topic, '', { qos: 1, retain: true }, err => end(!err)); else end(true);
      });
      c.on('connect', () => c.subscribe(topic, { qos: 1 }, err => { if (err) end(); else setTimeout(() => end(true), listen); }));
    })));
    return told.some(Boolean);
  }

  // ---- 이 브라우저의 계정들 ----
  function open(storage, { ask, drop = async () => {}, clean, now = Date.now, rounds = ROUNDS }) {
    const read = (slot, blank) => { try { return JSON.parse(storage.getItem(slot)) || blank; } catch (e) { return blank; } };
    const list = () => { const l = read(LIST, []); return Array.isArray(l) ? l.filter(a => a && typeof a.nick === 'string' && a.own) : []; };
    const find = nick => list().find(a => a.nick === nick);
    const place = (key, nick) => key + '@' + nick;
    const moved = () => storage.getItem(MOVED) !== null;
    const name = s => (String(s).trim() ? clean(String(s).normalize('NFC')) : '');
    let me = find(storage.getItem(ME)) ? storage.getItem(ME) : null;

    // 게임이 쓰는 저장소. 로그인한 계정의 칸만 보인다
    function scoped() {
      if (!me && !moved()) return storage; // 계정이 생기기 전부터 있던 저장
      const spare = new Map(); // 로그아웃한 동안에는 아무 계정에도 안 적는다
      const pick = k => (!PERSONAL.includes(k) ? [storage, k] : me ? [storage, place(k, me)] : [null, k]);
      return {
        getItem(k) { const [s, key] = pick(k); return s ? s.getItem(key) : spare.has(key) ? spare.get(key) : null; },
        setItem(k, v) { const [s, key] = pick(k); if (s) s.setItem(key, v); else spare.set(key, String(v)); },
        removeItem(k) { const [s, key] = pick(k); if (s) s.removeItem(key); else spare.delete(key); }
      };
    }

    function enter(nick) { storage.setItem(ME, nick); storage.setItem(LAST, nick); }

    // 바꾸기 전에 쓰던 이름들을 비운다. 도중에 창이 닫히면 다음에 마저 한다
    let freeing = Promise.resolve();
    const freed = () => { const l = read(FREED, []); return Array.isArray(l) ? l.filter(f => f && typeof f.nick === 'string' && f.own) : []; };
    const forget = nick => storage.setItem(FREED, JSON.stringify(freed().filter(f => f.nick !== nick)));
    const free = () => (freeing = freeing.then(async () => { for (const f of freed()) if (await drop(f.nick, f.own.pub)) forget(f.nick); }).catch(() => {}));

    // 이름을 명부에 맡는다. { own } 아니면 { error }
    async function reserve(nick) {
      await freeing;
      const before = freed().find(f => f.nick === nick); // 아직 못 비운 내 예전 이름
      // 도중에 창이 닫혀도 다시 하면 내 것으로 알아보게, 열쇠를 먼저 적어 둔다
      let wait = read(PENDING, null);
      if (!wait || wait.nick !== nick || !wait.own) wait = { nick, own: before ? before.own : await newKey(now()) };
      try { storage.setItem(PENDING, JSON.stringify(wait)); } catch (e) { return { error: FULL }; }
      const said = await ask(nick, wait.own);
      if (said === 'ok') { if (before) forget(nick); return { own: wait.own }; }
      if (said !== 'taken') return { error: '연결이 안 돼서 닉네임을 확인 못 했어. 잠깐 뒤에 다시 해 봐', offline: true };
      storage.removeItem(PENDING);
      return { error: '누가 이미 쓰는 닉네임이야', at: 'nick', taken: true };
    }

    async function rename(rawNick) {
      const nick = name(rawNick), old = me, was = find(me);
      if (!old) return { error: '로그인부터 해 줘' };
      if (!nick) return { error: '닉네임을 적어 줘', at: 'nick' };
      if (nick === old) return { ok: true };
      if (find(nick)) return { error: '이 기기에 있는 다른 계정 닉네임이야', at: 'nick' };
      const got = await reserve(nick);
      if (got.error) return got;
      try {
        for (const k of PERSONAL) { const v = storage.getItem(place(k, old)); if (v !== null) storage.setItem(place(k, nick), v); }
        storage.setItem(place(NICK, nick), nick);
        storage.setItem(LIST, JSON.stringify(list().map(a => (a.nick === old ? { ...a, nick, own: got.own, renewed: now() } : a))));
        storage.setItem(FREED, JSON.stringify([...freed(), { nick: old, own: was.own }]));
        enter(nick);
      } catch (e) { return { error: FULL }; }
      me = nick;
      for (const k of PERSONAL) storage.removeItem(place(k, old));
      storage.removeItem(PENDING);
      free();
      return { ok: true };
    }

    async function signup(rawNick, pass, again) {
      const nick = name(rawNick);
      if (!nick) return { error: '닉네임을 적어 줘', at: 'nick' };
      if (find(nick)) return { error: '이 기기에 있는 계정이야. 로그인해 줘', at: 'nick' };
      if (pass.length < PASS_MIN) return { error: `비밀번호는 ${PASS_MIN}글자 이상으로 해 줘`, at: 'pass' };
      if (pass !== again) return { error: '비밀번호 두 개가 달라', at: 'again' };
      const got = await reserve(nick);
      if (got.error) return got;
      const salt = text(crypto.getRandomValues(new Uint8Array(16)));
      const account = { nick, salt, rounds, hash: await lock(pass, salt, rounds), own: got.own, renewed: now() };
      try {
        if (!moved()) for (const k of PERSONAL) { const v = storage.getItem(k); if (v !== null) storage.setItem(place(k, nick), v); }
        storage.setItem(place(NICK, nick), nick);
        storage.setItem(LIST, JSON.stringify([...list(), account]));
        storage.setItem(MOVED, nick); // 예전 저장은 지우지 않고, 다음 계정에 또 옮기지만 않는다
        enter(nick);
      } catch (e) { return { error: FULL }; }
      storage.removeItem(PENDING);
      return { ok: true };
    }

    async function login(rawNick, pass) {
      const nick = name(rawNick), a = find(nick);
      if (!nick) return { error: '닉네임을 적어 줘', at: 'nick' };
      if (!a) return { error: '이 기기에 없는 계정이야. 가입한 기기에서만 로그인돼', at: 'nick' };
      if (await lock(pass, a.salt, a.rounds) !== a.hash) return { error: '비밀번호가 틀렸어', at: 'pass' };
      enter(nick);
      return { ok: true };
    }

    // 서버가 명부를 잊어도 이름이 남게, 가끔 다시 올린다
    async function renew() {
      await free();
      const a = me && find(me);
      if (!a || now() - (a.renewed || 0) < RENEW_MS || await ask(a.nick, a.own) !== 'ok') return;
      storage.setItem(LIST, JSON.stringify(list().map(x => (x.nick === a.nick ? { ...x, renewed: now() } : x))));
    }

    return {
      get me() { return me; },
      storage: scoped(), signup, login, rename, renew,
      old: !me && !moved() && storage.getItem(NICK) ? name(storage.getItem(NICK)) : '', // 계정이 생기기 전부터 하던 사람의 닉네임
      any: list().length > 0, last: storage.getItem(LAST) || '',
      logout: () => storage.removeItem(ME)
    };
  }

  const Account = { open, claim, release, seat, newKey, PERSONAL, PASS_MIN };
  if (typeof module !== 'undefined') module.exports = Account;
  else root.Account = Account;
})(this);
