// 온라인: 같은 낚시터 사람들의 위치와 채팅. 공개 중계 서버라서 받은 것은 전부 믿지 않는다.
(function (root) {
  'use strict';
  const NICK_MAX = 12, TEXT_MAX = 100, RAW_MAX = 1000, PEER_MAX = 30, GONE_MS = 7000;
  const CHAT_WINDOW = 5000, CHAT_BURST = 5, SEND_GAP = 800;

  // 숫자가 7개 이상 이어지면(사이에 -, ., 공백, 괄호 허용) 전화번호로 보고 가린다
  const tidy = s => String(s).normalize('NFKC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '')
    .replace(/\d(?:[\s\-.()]*\d){6,}/g, '***').trim();
  const cut = (s, n) => Array.from(s).slice(0, n).join('').trim();
  const cleanText = s => cut(tidy(s), TEXT_MAX);
  const cleanNick = s => cut(tidy(s), NICK_MAX) || '낚시꾼';

  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const isNum = Number.isFinite;

  // 받은 글을 검사해서 { kind, id, ... } 로. 이상하면 null
  function decode(raw) {
    if (typeof raw !== 'string' || raw.length > RAW_MAX) return null;
    let d;
    try { d = JSON.parse(raw); } catch (e) { return null; }
    if (!d || typeof d.id !== 'string' || !/^[a-z0-9]{8,16}$/.test(d.id)) return null;
    if (d.bye) return { kind: 'bye', id: d.id };
    if (typeof d.n !== 'string') return null;
    const nick = cleanNick(d.n);
    if (typeof d.t === 'string') {
      const text = cleanText(d.t);
      return text ? { kind: 'chat', id: d.id, nick, text } : null;
    }
    if (!isNum(d.x) || !isNum(d.z) || !isNum(d.y)) return null;
    return { kind: 'pose', id: d.id, nick, x: clamp(d.x, -18, 18), z: clamp(d.z, -3.4, 16), yaw: d.y };
  }

  function createRoom(selfId) {
    const peers = new Map(), muted = new Set(), times = new Map();
    function receive(m, now) {
      if (!m || m.id === selfId || muted.has(m.id)) return null;
      if (m.kind === 'bye') { peers.delete(m.id); return m; }
      if (m.kind === 'pose') {
        if (!peers.has(m.id) && peers.size >= PEER_MAX) return null;
        peers.set(m.id, { id: m.id, nick: m.nick, x: m.x, z: m.z, yaw: m.yaw, seen: now });
        return m;
      }
      if (times.size > 200) times.clear();
      const recent = (times.get(m.id) || []).filter(t => now - t < CHAT_WINDOW);
      if (recent.length >= CHAT_BURST) return null;
      times.set(m.id, recent.concat(now));
      return m;
    }
    return {
      receive,
      list: () => Array.from(peers.values()),
      prune: now => { for (const p of peers.values()) if (now - p.seen > GONE_MS) peers.delete(p.id); },
      mute: id => { muted.add(id); peers.delete(id); },
      clear: () => peers.clear()
    };
  }

  // mqtt 는 MQTT.js 모양이면 된다
  function link({ mqtt, url, root: base, id, onMessage, onStatus }) {
    const client = mqtt.connect(url, { clientId: 'fc-' + id, clean: true, reconnectPeriod: 3000, connectTimeout: 8000 });
    let topic = null, lastChat = -SEND_GAP;
    const send = data => client.publish(topic, JSON.stringify(data));
    const ready = () => client.connected && topic;

    client.on('connect', () => { if (topic) client.subscribe(topic); onStatus(true); });
    client.on('close', () => onStatus(false));
    client.on('error', () => onStatus(false));
    client.on('message', (from, payload, packet) => {
      if (from !== topic || (packet && packet.retain) || payload.length > RAW_MAX) return;
      const m = decode(payload.toString());
      if (m) onMessage(m);
    });

    function leave() {
      if (ready()) { send({ id, bye: 1 }); client.unsubscribe(topic); }
      topic = null;
    }

    return {
      leave,
      join(place) {
        leave();
        topic = base + '/' + place;
        if (client.connected) client.subscribe(topic);
      },
      pose(nick, x, z, yaw) {
        const round = v => Math.round(v * 100) / 100;
        if (ready()) send({ id, n: cleanNick(nick), x: round(x), z: round(z), y: round(yaw) });
      },
      // 보낸 글을 돌려준다. 못 보냈으면 null
      chat(nick, text, now) {
        const t = cleanText(text);
        if (!ready() || !t || now - lastChat < SEND_GAP) return null;
        lastChat = now;
        send({ id, n: cleanNick(nick), t });
        return t;
      },
      close() { leave(); client.end(); }
    };
  }

  const Net = { cleanNick, cleanText, decode, createRoom, link };
  if (typeof module !== 'undefined') module.exports = Net;
  else root.Net = Net;
})(this);
