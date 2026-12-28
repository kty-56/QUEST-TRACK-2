// 온라인: 같은 낚시터 사람들의 위치·채팅·조과. 공개 중계 서버라서 받은 것은 형식부터 확인한다.
// 채팅 내용과 횟수는 막지 않는다. 길이와 형식은 화면이 깨지지 않을 만큼만 본다.
(function (root) {
  'use strict';
  const NICK_MAX = 12, TEXT_MAX = 500, RAW_MAX = 4000, PEER_MAX = 30, GONE_MS = 15000;

  // 줄바꿈은 빈칸으로, 화면을 망가뜨리는 보이지 않는 제어 문자만 뺀다
  const tidy = s => String(s).replace(/\s+/g, ' ').replace(/[\p{Cc}\u200B\u202A-\u202E\u2066-\u2069]/gu, '').trim();
  const cut = (s, n) => Array.from(s).slice(0, n).join('').trim();
  const cleanText = s => cut(tidy(s), TEXT_MAX);
  const cleanNick = s => cut(tidy(s), NICK_MAX) || '낚시꾼';

  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA, Num = typeof module !== 'undefined' ? require('./num.js') : root.Num;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const isNum = Number.isFinite;
  const within = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  const idOr = (x, other) => (typeof x === 'string' && /^[a-z]{1,12}$/.test(x) ? x : other);

  // 받은 글을 검사해서 { kind, id, ... } 로. 이상하면 null
  function decode(raw) {
    if (typeof raw !== 'string' || raw.length > RAW_MAX) return null;
    let d;
    try { d = JSON.parse(raw); } catch (e) { return null; }
    if (!d || typeof d.id !== 'string' || !/^[a-z0-9]{8,16}$/.test(d.id)) return null;
    if (d.bye) return { kind: 'bye', id: d.id };
    if (typeof d.n !== 'string') return null;
    const id = d.id, nick = cleanNick(d.n), seq = Number.isInteger(d.q) ? { seq: d.q } : {};
    if (d.a !== undefined) {
      const ok = ['mute', 'unmute', 'kick', 'notice', 'clear', 'gift', 'event', 'sky', 'contest', 'crown', 'warp', 'freeze', 'show', 'voice', 'size', 'school'].includes(d.a) && [d.to, d.x, d.sig].every(v => typeof v === 'string') && isNum(d.at);
      // by: 켜져 있는 이벤트를 남이 대신 전해 줄 때 원래 명령한 사람
      const from = typeof d.by === 'string' && /^[a-z0-9]{8,16}$/.test(d.by) ? d.by : id;
      return ok ? { kind: 'admin', id, nick, from, act: d.a, to: d.to, text: d.x, at: d.at, sig: d.sig, ...seq } : null;
    }
    if (d.k !== undefined) return d.k === 1 ? { kind: 'ask', id, nick, ...seq } : null;
    if (d.t !== undefined) {
      const text = typeof d.t === 'string' ? cleanText(d.t) : '';
      return text ? { kind: 'chat', id, nick, text, ...seq } : null;
    }
    if (d.f !== undefined) {
      const fish = typeof d.f === 'string' ? cut(tidy(d.f), 16) : '';
      return fish && within(d.s, 0, DATA.CM_MAX) && within(d.r, 0, 6) ? { kind: 'catch', id, nick, fish, cm: d.s, rarity: d.r, ...(d.w === 1 ? { shiny: true } : {}), ...(DATA.mutOf(d.m) ? { mut: d.m } : {}), ...seq } : null;
    }
    if (d.e !== undefined) return within(d.e, 0, 9) ? { kind: 'emote', id, nick, emote: d.e, ...seq } : null;
    if (!isNum(d.x) || !isNum(d.z) || !isNum(d.y)) return null;
    const b = d.b;
    return {
      kind: 'pose', id, nick, x: clamp(d.x, -70, 70), z: clamp(d.z, -90, 45), ...(isNum(d.v) ? { up: clamp(d.v, 0, 25) } : {}), ...(isNum(d.g) ? { size: clamp(d.g, .1, 30) } : {}), ...(isNum(d.o) ? { boat: d.o } : {}), yaw: d.y,
      level: d.l === -1 ? '∞' : Num.tally(d.l) || 1, hat: idOr(d.h, 'none'), look: typeof d.u === 'string' && d.u.length < 160 ? d.u : '', float: idOr(d.c, 'red'),
      bob: Array.isArray(b) && isNum(b[0]) && isNum(b[1]) ? [clamp(b[0], -40, 40), clamp(b[1], -40, 16)] : null
    };
  }

  // 아이디 앞쪽은 접속할 때마다 바뀌고 끝 네 글자는 그 사람 것으로 남는다. 차단은 이걸로 기억한다
  const faceOf = id => id.slice(-4);

  function createRoom(selfId, blocked = []) {
    const peers = new Map(), muted = new Set(blocked);
    function receive(m, now) {
      if (!m || m.id === selfId) return null;
      if (muted.has(faceOf(m.id)) && m.kind !== 'admin') return null; // 관리자를 차단해서 내보내기를 피할 수는 없다
      if (m.kind === 'bye') peers.delete(m.id);
      if (m.kind === 'pose') {
        if (!peers.has(m.id) && peers.size >= PEER_MAX) return null;
        const { kind, ...pose } = m;
        peers.set(m.id, Object.assign(pose, { seen: now }));
      }
      return m;
    }
    return {
      receive,
      list: () => Array.from(peers.values()),
      prune: now => { for (const p of peers.values()) if (now - p.seen > GONE_MS) peers.delete(p.id); },
      mute: id => { muted.add(faceOf(id)); for (const key of peers.keys()) if (faceOf(key) === faceOf(id)) peers.delete(key); },
      unmute: face => muted.delete(face),
      clear: () => peers.clear()
    };
  }

  // mqtt 는 MQTT.js 모양이면 된다.
  // 공개 중계 서버는 한 사람이 1초에 5개 넘게 보내면 그 뒤를 버린다. 그래서 여기서 줄을 세워 내보낸다:
  // 말·조과·감정표현은 순서대로 전부, 위치는 가장 새 것 하나만
  function link({ mqtt, url, root: base, id, onMessage, onStatus, gap = 250, now = Date.now, later = setTimeout }) {
    const queue = [], redo = [], QUEUE_MAX = 300, POSE_EVERY = 2000, CONFIRM_MS = 3500, RETRIES = 3, DEAF_MS = 6000;
    const waitingEcho = new Set(), seen = new Set();
    let seq = 0;
    const wide = base + '/all'; // 모든 낚시터에 같이 가는 것: 이벤트와 전체 공지
    let topic = null, pose = null, sentAt = -1e15, poseAt = -1e15, waiting = false;
    let client, healing = false, quietSince = null, strikes = 0;
    const ready = () => client.connected && !healing && topic;
    const publish = item => client.publish(item.topic, JSON.stringify(item.data));
    const heard = () => { quietSince = null; strikes = 0; };

    function pump() {
      while (!waiting && client.connected && !healing && (queue.length || redo.length || pose)) {
        const wait = sentAt + gap - now();
        if (wait > 0) {
          waiting = true;
          later(() => { waiting = false; pump(); }, wait);
          return;
        }
        listen();
        if (healing) return;
        // 말이 밀려 있어도 위치는 가끔 내보내야 남의 화면에서 안 사라진다
        const posing = pose && (!(queue.length || redo.length) || now() - poseAt >= POSE_EVERY);
        // 다시 보내는 것은 새 말이 다 나간 뒤에. 앞에 끼우면 새 말이 한없이 밀린다
        const item = posing ? pose : queue.shift() || redo.shift();
        if (posing) { pose = null; poseAt = now(); }
        if (!posing) confirm(item); // 답이 바로 올 수 있으니 보내기 전에
        publish(item);
        sentAt = now();
      }
    }

    const listenAll = () => { for (const t of [wide, topic]) if (t) client.subscribe(t); };

    // 서 있어도 위치를 2초마다 보내니 내 것이 계속 돌아와야 정상이다.
    // 연결돼 있는데 안 돌아오면 받는 길이 끊긴 것: 다시 구독하고, 그래도 조용하면 새로 연결한다
    function listen() {
      if (quietSince === null) quietSince = now();
      else if (now() - quietSince >= DEAF_MS) {
        quietSince = now();
        if (!strikes++) return listenAll();
        heard();
        healing = true;
        onStatus(false);
        client.end(true);
        open();
      }
    }

    // 내가 보낸 것은 서버가 나에게도 돌려준다. 안 돌아오면 버려진 것이라 다시 보낸다
    function confirm(item) {
      waitingEcho.add(item.data.q);
      later(() => {
        if (!waitingEcho.delete(item.data.q) || (item.topic !== topic && item.topic !== wide) || (item.tries >= RETRIES && !healing)) return; // 연결이 먹통이던 동안의 시도는 봐준다
        item.tries++;
        redo.push(item);
        pump();
      }, CONFIRM_MS);
    }

    // 연결을 되살리는 동안 친 말은 받아 두었다가 붙으면 보낸다
    function say(data, to = topic) {
      if (!to || !(client.connected || healing)) return false;
      if (queue.length < QUEUE_MAX) queue.push({ topic: to, data: Object.assign(data, { q: ++seq }), tries: 0 });
      pump();
      return true;
    }

    function receive(from, payload, packet) {
      if ((from !== topic && from !== wide) || (packet && packet.retain) || payload.length > RAW_MAX) return;
      const m = decode(payload.toString());
      if (!m || (from === wide ? !['ask', 'admin'].includes(m.kind) : m.kind === 'ask')) return;
      if (m.id === id) { heard(); waitingEcho.delete(m.seq); return; }
      if (m.seq !== undefined) {
        const key = m.id + ':' + m.seq; // 다시 보낸 것은 한 번만
        if (seen.has(key)) return;
        seen.add(key);
        if (seen.size > 800) seen.delete(seen.values().next().value);
      }
      onMessage(from === wide ? Object.assign(m, { everywhere: true }) : m);
    }

    function open() {
      const c = client = mqtt.connect(url, { clientId: 'fc-' + id, clean: true, reconnectPeriod: 3000, connectTimeout: 8000 });
      c.on('connect', () => { healing = false; heard(); listenAll(); onStatus(true); pump(); });
      c.on('close', () => { if (c === client) onStatus(false); });
      c.on('error', () => { if (c === client) onStatus(false); });
      c.on('message', receive);
    }
    open();

    function leave() {
      pose = null;
      if (ready()) { publish({ topic, data: { id, bye: 1 } }); client.unsubscribe(topic); }
      topic = null;
    }
    const round = v => Math.round(v * 100) / 100;

    return {
      leave,
      join(place) {
        leave();
        topic = base + '/' + place;
        heard();
        if (client.connected) client.subscribe(topic);
      },
      pose(nick, p) {
        if (!ready()) return;
        pose = { topic, data: { id, n: cleanNick(nick), x: round(p.x), z: round(p.z), y: round(p.yaw), v: p.up > .3 ? round(p.up) : undefined, g: p.size && p.size !== 1 ? p.size : undefined, o: Number.isFinite(p.boat) ? round(p.boat) : undefined, l: Num.pack('', p.level), h: p.hat, u: p.look || undefined, c: p.float, b: p.bob ? p.bob.map(round) : undefined } };
        pump();
      },
      // 투명해질 때: 나간 것처럼 알리고 이 자리에 남는다
      vanish() { pose = null; if (ready()) publish({ topic, data: { id, bye: 1 } }); },
      // 보낸 글을 돌려준다. 못 보냈으면 null
      chat(nick, text) {
        const t = cleanText(text);
        return t && say({ id, n: cleanNick(nick), t }) ? t : null;
      },
      catch(nick, fish) { say({ id, n: cleanNick(nick), f: fish.name, s: fish.cm, r: fish.rarity, w: fish.shiny ? 1 : undefined, m: fish.mut || undefined }); },
      // everywhere: 모든 낚시터에. 메뉴에 있어도 보낼 수 있다
      admin: (nick, c, everywhere) => say({ id, n: cleanNick(nick), a: c.act, to: c.to, x: c.text, at: c.at, sig: c.sig, by: c.from === id ? undefined : c.from }, everywhere ? wide : topic),
      ask: nick => say({ id, n: cleanNick(nick), k: 1 }, wide), // 켜져 있는 이벤트를 아는 사람?
      emote(nick, e) { say({ id, n: cleanNick(nick), e }); },
      close() { leave(); client.end(); }
    };
  }

  const Net = { cleanNick, cleanText, decode, faceOf, createRoom, link };
  if (typeof module !== 'undefined') module.exports = Net;
  else root.Net = Net;
})(this);
