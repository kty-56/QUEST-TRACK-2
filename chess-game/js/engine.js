/* 체스 규칙 + 탐색 엔진. 화면(main)과 Web Worker 가 같은 코드를 쓴다.
   칸 번호는 0x88 방식: 칸 = 가로줄*16 + 세로줄 (a1 = 0, h8 = 119)
   말: 폰1 나이트2 비숍3 룩4 퀸5 킹6, 흑은 +8 */
function createChessEngine() {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const INF = 32000, MATE = 30000, MATE_NEAR = 29000;
  const LETTERS = ' PNBRQK';
  const VAL = [0, 100, 320, 330, 500, 900, 20000];

  /* ---------- 평가 표 (PeSTO, a8 부터) ---------- */
  const MGV = [0, 82, 337, 365, 477, 1025, 0], EGV = [0, 94, 281, 297, 512, 936, 0];
  const PH = [0, 0, 1, 1, 2, 4, 0];
  const MGT = [null,
    [0,0,0,0,0,0,0,0,98,134,61,95,68,126,34,-11,-6,7,26,31,65,56,25,-20,-14,13,6,21,23,12,17,-23,-27,-2,-5,12,17,6,10,-25,-26,-4,-4,-10,3,3,33,-12,-35,-1,-20,-23,-15,24,38,-22,0,0,0,0,0,0,0,0],
    [-167,-89,-34,-49,61,-97,-15,-107,-73,-41,72,36,23,62,7,-17,-47,60,37,65,84,129,73,44,-9,17,19,53,37,69,18,22,-13,4,16,13,28,19,21,-8,-23,-9,12,10,19,17,25,-16,-29,-53,-12,-3,-1,18,-14,-19,-105,-21,-58,-33,-17,-28,-19,-23],
    [-29,4,-82,-37,-25,-42,7,-8,-26,16,-18,-13,30,59,18,-47,-16,37,43,40,35,50,37,-2,-4,5,19,50,37,37,7,-2,-6,13,13,26,34,12,10,4,0,15,15,15,14,27,18,10,4,15,16,0,7,21,33,1,-33,-3,-14,-21,-13,-12,-39,-21],
    [32,42,32,51,63,9,31,43,27,32,58,62,80,67,26,44,-5,19,26,36,17,45,61,16,-24,-11,7,26,24,35,-8,-20,-36,-26,-12,-1,9,-7,6,-23,-45,-25,-16,-17,3,0,-5,-33,-44,-16,-20,-9,-1,11,-6,-71,-19,-13,1,17,16,7,-37,-26],
    [-28,0,29,12,59,44,43,45,-24,-39,-5,1,-16,57,28,54,-13,-17,7,8,29,56,47,57,-27,-27,-16,-16,-1,17,-2,1,-9,-26,-9,-10,-2,-4,3,-3,-14,2,-11,-2,-5,2,14,5,-35,-8,11,2,8,15,-3,1,-1,-18,-9,10,-15,-25,-31,-50],
    [-65,23,16,-15,-56,-34,2,13,29,-1,-20,-7,-8,-4,-38,-29,-9,24,2,-16,-20,6,22,-22,-17,-20,-12,-27,-30,-25,-14,-36,-49,-1,-27,-39,-46,-44,-33,-51,-14,-14,-22,-46,-44,-30,-15,-27,1,7,-8,-64,-43,-16,9,8,-15,36,12,-54,8,-28,24,14]];
  const EGT = [null,
    [0,0,0,0,0,0,0,0,178,173,158,134,147,132,165,187,94,100,85,67,56,53,82,84,32,24,13,5,-2,4,17,17,13,9,-3,-7,-7,-8,3,-1,4,7,-6,1,0,-5,-1,-8,13,8,8,10,13,0,2,-7,0,0,0,0,0,0,0,0],
    [-58,-38,-13,-28,-31,-27,-63,-99,-25,-8,-25,-2,-9,-25,-24,-52,-24,-20,10,9,-1,-9,-19,-41,-17,3,22,22,22,11,8,-18,-18,-6,16,25,16,17,4,-18,-23,-3,-1,15,10,-3,-20,-22,-42,-20,-10,-5,-2,-20,-23,-44,-29,-51,-23,-15,-22,-18,-50,-64],
    [-14,-21,-11,-8,-7,-9,-17,-24,-8,-4,7,-12,-3,-13,-4,-14,2,-8,0,-1,-2,6,0,4,-3,9,12,9,14,10,3,2,-6,3,13,19,7,10,-3,-9,-12,-3,8,10,13,3,-7,-15,-14,-18,-7,-1,4,-9,-15,-27,-23,-9,-23,-5,-9,-16,-5,-17],
    [13,10,18,15,12,12,8,5,11,13,13,11,-3,3,8,3,7,7,7,5,4,-3,-5,-3,4,3,13,1,2,1,-1,2,3,5,8,4,-5,-6,-8,-11,-4,0,-5,-1,-7,-12,-8,-16,-6,-6,0,2,-9,-9,-11,-3,-9,2,3,-1,-5,-13,4,-20],
    [-9,22,22,27,27,19,10,20,-17,20,32,41,58,25,30,0,-20,6,9,49,47,35,19,9,3,22,24,45,57,40,57,36,-18,28,19,47,31,34,39,23,-16,-27,15,6,9,17,10,5,-22,-23,-30,-16,-16,-23,-36,-32,-33,-28,-22,-43,-5,-32,-20,-41],
    [-74,-35,-18,-18,-11,15,4,-17,-12,17,14,17,17,38,23,11,10,17,23,15,20,45,44,13,-8,22,24,27,26,33,26,3,-18,-4,21,24,27,23,9,-11,-19,-3,11,21,23,16,7,-9,-27,-11,4,13,14,4,-5,-17,-53,-34,-21,-11,-28,-14,-24,-43]];
  const PM = new Int16Array(2048), PE = new Int16Array(2048); // [말<<7 | 칸], 백이 +
  for (let p = 0; p < 16; p++) {
    const t = p & 7, c = p >> 3;
    if (!t || t > 6) continue;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const i = (c ? r : 7 - r) * 8 + f, s = c ? -1 : 1, k = p << 7 | r * 16 + f;
      PM[k] = s * (MGV[t] + MGT[t][i]);
      PE[k] = s * (EGV[t] + EGT[t][i]);
    }
  }

  /* ---------- 해시 (32비트 두 개 = 64비트) ---------- */
  let seed = 20261227;
  const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZL = new Int32Array(2048), ZH = new Int32Array(2048);
  for (let i = 128; i < 2048; i++) { ZL[i] = rnd32(); ZH[i] = rnd32(); }
  const ZCL = new Int32Array(16), ZCH = new Int32Array(16), ZEL = new Int32Array(129), ZEH = new Int32Array(129);
  for (let i = 1; i < 16; i++) { ZCL[i] = rnd32(); ZCH[i] = rnd32(); }
  for (let i = 1; i < 129; i++) { ZEL[i] = rnd32(); ZEH[i] = rnd32(); }
  const ZSL = rnd32(), ZSH = rnd32();

  /* ---------- 두 칸의 관계표 [도착-출발+120] ---------- */
  const KN = [33, 31, 18, 14, -33, -31, -18, -14], DIAG = [17, 15, -17, -15], ORTH = [16, 1, -16, -1], ALL = DIAG.concat(ORTH);
  const DIRS = [null, null, KN, DIAG, ORTH, ALL, ALL].map(a => a && Int8Array.from(a));
  const REL = new Uint8Array(241);  // 1 나이트, 2 대각선, 4 직선, 8 킹, 16 백 폰, 32 흑 폰
  const STEP = new Int8Array(241);  // 한 줄 위에 있으면 한 칸 방향
  const DIST = new Uint8Array(241); // 킹 걸음 수
  for (const d of KN) REL[d + 120] |= 1;
  for (const d of ALL) { REL[d + 120] |= 8; for (let k = 1; k < 8; k++) { const x = d * k + 120; if (x >= 0 && x < 241) { REL[x] |= DIAG.includes(d) ? 2 : 4; STEP[x] = d; } } }
  REL[15 + 120] |= 16; REL[17 + 120] |= 16; REL[-15 + 120] |= 32; REL[-17 + 120] |= 32;
  for (let a = 0; a < 128; a++) if (!(a & 0x88)) for (let b = 0; b < 128; b++) if (!(b & 0x88)) DIST[b - a + 120] = Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4)));
  const REACH = Uint8Array.from([0, 16, 1, 2, 4, 6, 8, 0, 0, 32, 1, 2, 4, 6, 8, 0]);

  /* ---------- 판 상태 ---------- */
  const board = new Int8Array(128);
  let side = 0, castle = 0, ep = -1, half = 0, hl = 0, hh = 0, pl = 0, ph = 0, mg = 0, eg = 0, phase = 0, gp = 0, startFull = 1, startSide = 0;
  let chk = false; // 둘 차례 쪽이 체크인가 (수를 둘 때마다 갱신)
  const king = new Int16Array([4, 116]);
  const plist = new Int16Array(64), pidx = new Int8Array(128), pcnt = new Int8Array(2); // 색마다 말이 있는 칸 목록
  const HN = 4096;
  const uMove = new Int32Array(HN), uL = new Int32Array(HN), uH = new Int32Array(HN), U = new Int32Array(HN * 8);
  const CMASK = new Uint8Array(128).fill(15);
  CMASK[0] = 13; CMASK[7] = 14; CMASK[4] = 12; CMASK[112] = 7; CMASK[119] = 11; CMASK[116] = 3;

  // 판과 목록만 고친다 (되돌릴 때는 나머지 값을 스택에서 꺼낸다)
  function rawPut(p, s) { const c = p >> 3, n = pcnt[c]; board[s] = p; plist[c << 5 | n] = s; pidx[s] = n; pcnt[c] = n + 1; if ((p & 7) === 6) king[c] = s; }
  function rawDel(s) { const c = board[s] >> 3, n = --pcnt[c], q = plist[c << 5 | n], i = pidx[s]; board[s] = 0; plist[c << 5 | i] = q; pidx[q] = i; }
  function rawMove(a, b) { const p = board[a], c = p >> 3, i = pidx[a]; board[a] = 0; board[b] = p; plist[c << 5 | i] = b; pidx[b] = i; if ((p & 7) === 6) king[c] = b; }
  function put(p, s) { const k = p << 7 | s; rawPut(p, s); hl ^= ZL[k]; hh ^= ZH[k]; mg += PM[k]; eg += PE[k]; phase += PH[p & 7]; if ((p & 7) === 1) { pl ^= ZL[k]; ph ^= ZH[k]; } }
  function take(s) { const p = board[s], k = p << 7 | s; rawDel(s); hl ^= ZL[k]; hh ^= ZH[k]; mg -= PM[k]; eg -= PE[k]; phase -= PH[p & 7]; if ((p & 7) === 1) { pl ^= ZL[k]; ph ^= ZH[k]; } }
  function shift(a, b) {
    const p = board[a], x = p << 7 | a, y = p << 7 | b, l = ZL[x] ^ ZL[y], h = ZH[x] ^ ZH[y];
    rawMove(a, b); hl ^= l; hh ^= h; mg += PM[y] - PM[x]; eg += PE[y] - PE[x];
    if ((p & 7) === 1) { pl ^= l; ph ^= h; }
  }

  function setFen(fen) {
    const a = (fen || START).split(' ');
    board.fill(0); pcnt[0] = pcnt[1] = 0; hl = hh = pl = ph = mg = eg = phase = gp = 0;
    let r = 7, f = 0;
    for (const ch of a[0]) {
      if (ch === '/') { r--; f = 0; } else if (ch >= '1' && ch <= '8') f += +ch;
      else { const t = LETTERS.indexOf(ch.toUpperCase()); put(t + (ch === ch.toLowerCase() ? 8 : 0), r * 16 + f); f++; }
    }
    side = startSide = a[1] === 'b' ? 1 : 0;
    castle = 0;
    for (const ch of a[2] || '') castle |= { K: 1, Q: 2, k: 4, q: 8 }[ch] || 0;
    // 킹이나 룩이 제자리에 없으면 캐슬링 권리도 없다
    if (board[4] !== 6) castle &= 12; if (board[116] !== 14) castle &= 3;
    if (board[7] !== 4) castle &= 14; if (board[0] !== 4) castle &= 13; if (board[119] !== 12) castle &= 11; if (board[112] !== 12) castle &= 7;
    ep = a[3] && a[3] !== '-' ? parseSq(a[3]) : -1;
    if (ep >= 0) { // 잡을 폰이 실제로 있을 때만 (같은 판의 해시가 갈라지지 않게)
      const d = side ? 16 : -16, q = 1 | side << 3;
      if (!((!((ep + d + 1) & 0x88) && board[ep + d + 1] === q) || (!((ep + d - 1) & 0x88) && board[ep + d - 1] === q))) ep = -1;
    }
    half = +a[4] || 0; startFull = +a[5] || 1;
    hl ^= ZCL[castle] ^ ZEL[ep + 1]; hh ^= ZCH[castle] ^ ZEH[ep + 1];
    if (side) { hl ^= ZSL; hh ^= ZSH; }
    chk = attacked(king[side], side ^ 1);
  }
  const parseSq = s => (s.charCodeAt(1) - 49) * 16 + s.charCodeAt(0) - 97;
  const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);

  function placement() {
    let o = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = board[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { o += e; e = 0; }
        const L = LETTERS[p & 7]; o += p >> 3 ? L.toLowerCase() : L;
      }
      if (e) o += e;
      if (r) o += '/';
    }
    return o;
  }
  const castleStr = () => ((castle & 1 ? 'K' : '') + (castle & 2 ? 'Q' : '') + (castle & 4 ? 'k' : '') + (castle & 8 ? 'q' : '')) || '-';
  const posKey = () => placement() + ' ' + (side ? 'b' : 'w') + ' ' + castleStr() + ' ' + (ep < 0 ? '-' : sqName(ep));
  const getFen = () => posKey() + ' ' + half + ' ' + (startFull + ((gp + startSide) >> 1));

  function clear(a, b, d) { for (a += d; a !== b; a += d) if (board[a]) return false; return true; }
  function attacked(s, by) {
    for (let i = by << 5, e = i + pcnt[by]; i < e; i++) {
      const a = plist[i], p = board[a], k = s - a + 120;
      if (!(REL[k] & REACH[p])) continue;
      const t = p & 7;
      if (t < 3 || t === 6 || clear(a, s, STEP[k])) return true;
    }
    return false;
  }
  // from 이 비면서 열린 줄로 by 의 장거리 말이 k 를 보는가. stop 칸은 막힌 것으로 친다
  function discovered(k, from, by, stop) {
    const x = from - k + 120, d = STEP[x];
    if (!d) return false;
    for (let s = k + d; !(s & 0x88); s += d) {
      if (s === stop) return false;
      const p = board[s];
      if (!p || s === from) continue;
      return p >> 3 === by && (p & 7) > 2 && (p & 7) < 6 && (REL[x] & REACH[p] & 6) !== 0;
    }
    return false;
  }
  function direct(p, to, k) {
    const x = k - to + 120;
    if (!(REL[x] & REACH[p])) return false;
    const t = p & 7;
    return t < 3 || t === 6 || clear(to, k, STEP[x]);
  }
  const inCheck = () => chk;

  /* 수 = 출발 | 도착<<7 | 승진<<14 | 잡은 말<<17 | 앙파상<<21 | 캐슬링<<22 */
  const EPF = 1 << 21, CSF = 1 << 22;
  const FROM = m => m & 127, TO = m => (m >> 7) & 127, PROMO = m => (m >> 14) & 7, CAP = m => (m >> 17) & 15;

  /* 잡는 수와 퀸 승진 */
  function genCaps(out, n) {
    const us = side, them = us ^ 1, fw = us ? -16 : 16, last = us ? 0 : 7;
    for (let i = us << 5, e = i + pcnt[us]; i < e; i++) {
      const s = plist[i], t = board[s] & 7;
      if (t === 1) {
        let to = s + fw; const pr = to >> 4 === last ? 5 << 14 : 0;
        if (pr && !board[to]) out[n++] = s | to << 7 | pr;
        for (let k = -1; k < 2; k += 2) {
          to = s + fw + k;
          if (to & 0x88) continue;
          const q = board[to];
          if (q) { if (q >> 3 === them) out[n++] = s | to << 7 | q << 17 | pr; }
          else if (to === ep) out[n++] = s | to << 7 | (1 | them << 3) << 17 | EPF;
        }
        continue;
      }
      const D = DIRS[t], slide = t !== 2 && t !== 6;
      for (let j = 0; j < D.length; j++) {
        const d = D[j]; let to = s + d;
        if (slide) while (!(to & 0x88) && !board[to]) to += d;
        if (to & 0x88) continue;
        const q = board[to];
        if (q && q >> 3 === them) out[n++] = s | to << 7 | q << 17;
      }
    }
    return n;
  }
  /* 나머지: 조용한 수, 캐슬링, 퀸이 아닌 승진 */
  function genQuiets(out, n) {
    const us = side, them = us ^ 1, fw = us ? -16 : 16, last = us ? 0 : 7;
    for (let i = us << 5, e = i + pcnt[us]; i < e; i++) {
      const s = plist[i], t = board[s] & 7;
      if (t === 1) {
        let to = s + fw;
        if (to >> 4 === last) {
          for (let k = -1; k < 2; k++) {
            const q = k ? ((to + k) & 0x88 ? 0 : board[to + k]) : 0;
            if (k ? !q || q >> 3 !== them : board[to]) continue;
            const b = s | (to + k) << 7 | q << 17; out[n++] = b | 2 << 14; out[n++] = b | 4 << 14; out[n++] = b | 3 << 14;
          }
        } else if (!board[to]) {
          out[n++] = s | to << 7;
          if (s >> 4 === (us ? 6 : 1) && !board[to + fw]) out[n++] = s | (to + fw) << 7;
        }
        continue;
      }
      const D = DIRS[t], slide = t !== 2 && t !== 6;
      for (let j = 0; j < D.length; j++) {
        const d = D[j]; let to = s + d;
        while (!(to & 0x88) && !board[to]) { out[n++] = s | to << 7; if (!slide) break; to += d; }
      }
      if (t === 6 && castle & (us ? 12 : 3) && !chk) {
        if (castleOk(s, s + 2)) out[n++] = s | (s + 2) << 7 | CSF;
        if (castleOk(s, s - 2)) out[n++] = s | (s - 2) << 7 | CSF;
      }
    }
    return n;
  }
  function castleOk(s, to) {
    const us = side, them = us ^ 1;
    if (chk || s !== (us ? 116 : 4)) return false;
    if (to > s) return (castle & (us ? 4 : 1)) !== 0 && !board[s + 1] && !board[s + 2] && !attacked(s + 1, them);
    return (castle & (us ? 8 : 2)) !== 0 && !board[s - 1] && !board[s - 2] && !board[s - 3] && !attacked(s - 1, them);
  }
  const gen = (out, capsOnly) => { const n = genCaps(out, 0); return capsOnly ? n : genQuiets(out, n); };

  /* 해시표나 킬러에서 꺼낸 수가 지금 판에서도 둘 수 있는 모양인지 (해시 충돌 방어) */
  function pseudo(m) {
    const from = m & 127, to = (m >> 7) & 127, pr = (m >> 14) & 7, cap = (m >> 17) & 15, p = board[from], t = p & 7;
    if (!m || (from | to) & 0x88 || !p || p >> 3 !== side) return false;
    if (m & CSF) return t === 6 && !cap && !pr && (to === from + 2 || to === from - 2) && castleOk(from, to);
    if (t === 1) {
      const fw = side ? -16 : 16;
      if ((to >> 4 === (side ? 0 : 7)) !== (pr > 1 && pr < 6)) return false;
      if (m & EPF) return to === ep && (to === from + fw + 1 || to === from + fw - 1) && cap === (1 | (side ^ 1) << 3);
      if (cap) return board[to] === cap && cap >> 3 !== side && (to === from + fw + 1 || to === from + fw - 1);
      if (board[to]) return false;
      return to === from + fw || (to === from + 2 * fw && from >> 4 === (side ? 6 : 1) && !board[from + fw]);
    }
    if (pr || m & EPF || board[to] !== cap || (cap && cap >> 3 === side)) return false;
    return direct(p, to, from); // 이동 관계는 대칭이다 (폰 제외)
  }
  /* 두기 전에 체크가 되는 수인지 (특수한 수는 true 로 봐서 가지치기에서 뺀다) */
  function givesCheck(m) {
    if (m & (EPF | CSF | 7 << 14)) return true;
    const from = m & 127, to = (m >> 7) & 127, k = king[side ^ 1];
    return direct(board[from], to, k) || discovered(k, from, side, to);
  }

  /* 두고 나서 내 킹이 잡히면 되돌리고 false */
  function make(m) {
    const from = m & 127, to = (m >> 7) & 127, p = board[from], us = side, them = us ^ 1, c = us << 3, pr = (m >> 14) & 7, u = gp << 3, was = chk;
    uMove[gp] = m; uL[gp] = hl; uH[gp] = hh;
    U[u] = castle | (ep + 1) << 4 | half << 12 | (was ? 1 << 30 : 0); U[u + 1] = pl; U[u + 2] = ph; U[u + 3] = mg; U[u + 4] = eg; U[u + 5] = phase;
    gp++; half++;
    if (m & EPF) { take(to + (us ? 16 : -16)); half = 0; } else if (board[to]) { take(to); half = 0; }
    if (pr) { take(from); put(pr | c, to); } else shift(from, to);
    if (m & CSF) { if (to > from) shift(from + 3, from + 1); else shift(from - 4, from - 1); }
    const e0 = ep, c0 = castle;
    ep = -1;
    if ((p & 7) === 1) {
      half = 0;
      if (to - from === 32 || from - to === 32) {
        const e = 1 | them << 3;
        if ((!((to + 1) & 0x88) && board[to + 1] === e) || (!((to - 1) & 0x88) && board[to - 1] === e)) ep = (from + to) >> 1;
      }
    }
    castle &= CMASK[from] & CMASK[to];
    hl ^= ZEL[e0 + 1] ^ ZEL[ep + 1] ^ ZCL[c0] ^ ZCL[castle] ^ ZSL; hh ^= ZEH[e0 + 1] ^ ZEH[ep + 1] ^ ZCH[c0] ^ ZCH[castle] ^ ZSH;
    side = them;
    const k = king[us], ek = king[them], odd = m & (EPF | CSF | 7 << 14);
    if (was || (p & 7) === 6 || m & EPF ? attacked(k, them) : discovered(k, from, them, -1)) { undo(); return false; }
    chk = odd ? attacked(ek, us) : direct(p, to, ek) || discovered(ek, from, us, -1);
    return true;
  }
  function undo() {
    gp--; side ^= 1;
    const m = uMove[gp], u = gp << 3, x = U[u];
    if (m) {
      const from = m & 127, to = (m >> 7) & 127, c = side << 3, cap = (m >> 17) & 15;
      if (m & CSF) { if (to > from) rawMove(from + 1, from + 3); else rawMove(from - 1, from - 4); }
      if ((m >> 14) & 7) { rawDel(to); rawPut(1 | c, from); } else rawMove(to, from);
      if (cap) rawPut(cap, m & EPF ? to + (side ? 16 : -16) : to);
      pl = U[u + 1]; ph = U[u + 2]; mg = U[u + 3]; eg = U[u + 4]; phase = U[u + 5];
    }
    castle = x & 15; ep = ((x >> 4) & 255) - 1; half = (x >> 12) & 0xffff; chk = (x & 1 << 30) !== 0; hl = uL[gp]; hh = uH[gp];
  }
  function makeNull() {
    uMove[gp] = 0; uL[gp] = hl; uH[gp] = hh; U[gp << 3] = castle | (ep + 1) << 4 | half << 12 | (chk ? 1 << 30 : 0); gp++;
    hl ^= ZEL[ep + 1] ^ ZEL[0] ^ ZSL; hh ^= ZEH[ep + 1] ^ ZEH[0] ^ ZSH;
    ep = -1; half++; side ^= 1; chk = false;
  }

  /* 정적 교환 평가: m 으로 시작하는 교환에서 양쪽이 가장 싼 말부터 쓸 때 내 득실 */
  const sGain = new Int32Array(40), sSq = new Int16Array(40), sPc = new Int8Array(40);
  const SV = Int32Array.from([0, 100, 320, 330, 500, 950, 20000, 0, 0, 100, 320, 330, 500, 950, 20000, 0]);
  function see(m) {
    if (m & CSF) return 0;
    const to = (m >> 7) & 127; let from = m & 127, n = 0, us = side, cur = board[from], d = 0;
    sGain[0] = SV[(m >> 17) & 15] + ((m >> 14) & 7 ? SV[(m >> 14) & 7] - 100 : 0);
    if ((m >> 14) & 7) cur = (m >> 14) & 7;
    if (m & EPF) { const x = to + (us ? 16 : -16); sSq[n] = x; sPc[n++] = board[x]; board[x] = 0; }
    sSq[n] = from; sPc[n++] = board[from]; board[from] = 0;
    while (true) {
      us ^= 1; let bs = -1, bv = 99;
      for (let i = us << 5, e = i + pcnt[us]; i < e; i++) {
        const a = plist[i], p = board[a];
        if (!p || a === to || p >> 3 !== us) continue;
        const t = p & 7, k = to - a + 120;
        if (t >= bv || !(REL[k] & REACH[p])) continue;
        if (t < 3 || t === 6 || clear(a, to, STEP[k])) { bs = a; bv = t; if (t === 1) break; }
      }
      if (bs < 0) break;
      d++; sGain[d] = SV[cur & 7] - sGain[d - 1];
      if (bv === 6 && d > 0) { // 킹은 지켜진 칸을 잡을 수 없다
        const o = us ^ 1; let guarded = false; sSq[n] = bs; sPc[n++] = board[bs]; board[bs] = 0;
        for (let i = o << 5, e = i + pcnt[o]; i < e; i++) { const a = plist[i], p = board[a]; if (!p || a === to || p >> 3 !== o) continue; const k = to - a + 120, t = p & 7; if (REL[k] & REACH[p] && (t < 3 || t === 6 || clear(a, to, STEP[k]))) { guarded = true; break; } }
        if (guarded) d--;
        break;
      }
      cur = board[bs]; sSq[n] = bs; sPc[n++] = cur; board[bs] = 0;
      if (d > 30) break;
    }
    while (n) { n--; board[sSq[n]] = sPc[n]; }
    while (d > 0) { const v = -sGain[d]; if (v < sGain[d - 1]) sGain[d - 1] = v; d--; }
    return sGain[0];
  }

  function legal(capsOnly) {
    const b = [], n = gen(b, capsOnly), o = [];
    for (let i = 0; i < n; i++) if (make(b[i])) { undo(); o.push(b[i]); }
    return o;
  }
  function insufficient() {
    if (phase > 2) return false;
    let minor = 0, bis = 0, b0 = -1, same = false;
    for (let c = 0; c < 2; c++) for (let i = c << 5, e = i + pcnt[c]; i < e; i++) {
      const s = plist[i], t = board[s] & 7;
      if (t === 6) continue;
      if (t === 2) minor++;
      else if (t === 3) { minor++; bis++; const q = c << 1 | (((s >> 4) + s) & 1); if (b0 < 0) b0 = q; else same = (q ^ b0) === 2; }
      else return false;
    }
    return minor <= 1 || (minor === 2 && bis === 2 && same);
  }
  function repCount() {
    let n = 1;
    for (let i = gp - 2; i >= 0 && i >= gp - half; i -= 2) if (uL[i] === hl && uH[i] === hh) n++;
    return n;
  }
  /* 게임이 끝났는지: null 또는 {type, winner} */
  function result() {
    if (!legal().length) return inCheck() ? { type: 'checkmate', winner: side ^ 1 } : { type: 'stalemate', winner: -1 };
    if (insufficient()) return { type: 'insufficient', winner: -1 };
    if (repCount() >= 3) return { type: 'threefold', winner: -1 };
    if (half >= 100) return { type: 'fifty', winner: -1 };
    return null;
  }
  function san(m) {
    const from = FROM(m), to = TO(m), t = board[from] & 7;
    let s;
    if (m & CSF) s = to > from ? 'O-O' : 'O-O-O';
    else {
      s = t === 1 ? '' : LETTERS[t];
      if (t === 1) { if (CAP(m)) s += 'abcdefgh'[from & 7]; }
      else {
        const rivals = legal().filter(x => TO(x) === to && FROM(x) !== from && (board[FROM(x)] & 7) === t);
        if (rivals.length) {
          const sf = rivals.some(x => (FROM(x) & 7) === (from & 7)), sr = rivals.some(x => FROM(x) >> 4 === from >> 4);
          s += !sf ? 'abcdefgh'[from & 7] : !sr ? String((from >> 4) + 1) : sqName(from);
        }
      }
      if (CAP(m)) s += 'x';
      s += sqName(to);
      if (PROMO(m)) s += '=' + LETTERS[PROMO(m)];
    }
    make(m);
    if (inCheck()) s += legal().length ? '+' : '#';
    undo();
    return s;
  }
  const strip = s => s.replace(/[+#!?]/g, '');
  const parseSan = s => legal().find(m => strip(san(m)) === strip(s)) || 0;
  const uci = m => sqName(FROM(m)) + sqName(TO(m)) + (PROMO(m) ? LETTERS[PROMO(m)].toLowerCase() : '');
  function load(fen, moves) { setFen(fen); for (const m of moves || []) if (!make(m)) throw new Error('불법 수 ' + uci(m)); }
  function perft(d) {
    if (!d) return 1;
    const b = [], n = gen(b, false); let t = 0;
    for (let i = 0; i < n; i++) if (make(b[i])) { t += perft(d - 1); undo(); }
    return t;
  }

  /* ---------- 형세 평가 (둘 차례 쪽 기준, 센티폰) ----------
     말 위치표(PeSTO)는 make 가 차례로 더해 두고, 여기서는 나머지 요소를 계산한다.
     모든 항목은 중반(M)과 종반(E) 값이 따로 있고 남은 말에 따라 섞는다 (tapered). */
  const WEIGHTS = {
    matM: [0, 0, 0, 0, 0, 0], matE: [0, 0, 0, 0, 0, 0],                       // 말 값 보정 (폰..퀸)
    nMobM: [-36, -30, -8, -3, 2, 8, 13, 16, 19], nMobE: [-37, -26, -14, -8, 1, 4, 7, 8, 10],
    bMobM: [-40, -24, -6, 0, 6, 14, 16, 20, 20, 23, 30, 30, 34, 38], bMobE: [-42, -26, -16, -8, -2, 6, 12, 13, 17, 20, 22, 26, 27, 30],
    rMobM: [-36, -14, -4, -4, -4, 0, 6, 11, 16, 16, 17, 20, 25, 25, 28], rMobE: [-64, -38, -20, -12, 0, 12, 14, 22, 28, 30, 38, 40, 42, 42, 44],
    qMobM: [-24, -14, -8, 0, 4, 8, 14, 18, 20, 20, 24, 28, 30, 32], qMobE: [-60, -46, -28, -16, -6, 4, 8, 12, 16, 20, 24, 30, 34, 36], // 2칸 단위
    iso: [-6, -10], dbl: [-6, -18], back: [-7, -9],                           // 고립·더블·뒤처진 폰
    connM: [0, 0, 4, 6, 10, 26, 45, 0], connE: [0, 0, 0, 2, 6, 18, 40, 0],     // 서로 지키는 폰
    passM: [0, 0, 0, 0, 8, 25, 45, 0], passE: [0, 0, 4, 16, 34, 70, 110, 0],   // 패스드 폰
    pKingUs: [0, -4], pKingThem: [0, 8], pFree: [2, 7], pPath: [0, 8], pRook: [4, 10], pBlock: [-3, -8], // (계단 수를 곱함)
    outN: [24, 16], outB: [14, 6], shield: [8, 3], guard: [3, 3], badB: [-2, -5], pair: [22, 45],
    rOpen: [26, 8], rSemi: [10, 6], r7: [2, 14], rLink: [5, 3],
    tPawn: [48, 32], tMinor: [26, 22], tRook: [26, 18], hang: [28, 18], hangP: [3, 12], push: [10, 8],
    space: [2, 0], tempo: [14, 10],
    shel: [-26, 0, 12, 4, -6, -12, -16, -20], storm: [0, 0, -2, -4, -10, -26, -10, 0], kOpen: [-14, 0], // 킹 앞 폰 / 상대 폰의 돌격 (중반만)
    kAtt: [0, 0, 81, 52, 44, 10], kHit: [60], kWeak: [110], kNoQ: [-600], kChk: [0, 0, 560, 380, 720, 480], kBase: [-20]
  };
  const W_OFF = {}, W_LIST = [];
  for (const k in WEIGHTS) { W_OFF[k] = W_LIST.length; W_LIST.push(...WEIGHTS[k]); }
  const W = Int32Array.from(W_LIST);
  const o = W_OFF, oMatM = o.matM, oMatE = o.matE, oIso = o.iso, oDbl = o.dbl, oBack = o.back, oConnM = o.connM, oConnE = o.connE, oPassM = o.passM, oPassE = o.passE,
    oPKU = o.pKingUs, oPKT = o.pKingThem, oPF = o.pFree, oPP = o.pPath, oPR = o.pRook, oPB = o.pBlock, oOutN = o.outN, oOutB = o.outB, oShield = o.shield, oGuard = o.guard,
    oBadB = o.badB, oPair = o.pair, oROpen = o.rOpen, oRSemi = o.rSemi, oR7 = o.r7, oRLink = o.rLink, oTP = o.tPawn, oTM = o.tMinor, oTR = o.tRook, oHang = o.hang, oHangP = o.hangP, oPush = o.push,
    oSpace = o.space, oTempo = o.tempo, oShel = o.shel, oStorm = o.storm, oKOpen = o.kOpen, oKAtt = o.kAtt, oKHit = o.kHit, oKWeak = o.kWeak, oKNoQ = o.kNoQ, oKChk = o.kChk, oKBase = o.kBase;
  const oMobM = [0, 0, o.nMobM, o.bMobM, o.rMobM, o.qMobM], oMobE = [0, 0, o.nMobE, o.bMobE, o.rMobE, o.qMobE];

  // 폰 구조는 자주 되풀이되므로 따로 기억한다: [키, 키, 중반, 종반, 뒤쪽 폰(백,흑), 앞쪽 폰(백,흑), 패스드(백,흑), 칸 색별 폰 수]
  const PHN = 8192, PT = new Int32Array(PHN * 16);
  const rear = [new Int8Array(10), new Int8Array(10)], front_ = [new Int8Array(10), new Int8Array(10)];
  function pawnEntry() {
    const e = (pl & (PHN - 1)) << 4;
    if (PT[e] === pl && PT[e + 1] === ph && PT[e + 11] === 1) return e;
    let m = 0, g = 0, colors = 0; const pass = [0, 0];
    for (let c = 0; c < 2; c++) {
      const R = rear[c].fill(-1), F = front_[c].fill(-1); // 자기 쪽에서 본 줄 번호
      for (let i = c << 5, x = i + pcnt[c]; i < x; i++) {
        const s = plist[i]; if ((board[s] & 7) !== 1) continue;
        const f = (s & 7) + 1, r = c ? 7 - (s >> 4) : s >> 4;
        if (R[f] < 0 || r < R[f]) R[f] = r; if (r > F[f]) F[f] = r;
        colors += 1 << ((c << 1 | (((s >> 4) + s) & 1)) << 2);
      }
    }
    for (let c = 0; c < 2; c++) {
      const R = rear[c], F = front_[c], T = rear[c ^ 1], own = 1 | c << 3, foe = own ^ 8, fw = c ? -16 : 16, g1 = c ? -1 : 1;
      for (let i = c << 5, x = i + pcnt[c]; i < x; i++) {
        const s = plist[i]; if (board[s] !== own) continue;
        const f = (s & 7) + 1, r = c ? 7 - (s >> 4) : s >> 4;
        let vm = 0, ve = 0;
        const at = q => !(q & 0x88) && board[q] === own;
        const linked = at(s + 1) || at(s - 1) || at(s - fw + 1) || at(s - fw - 1);
        if (r < F[f]) { vm += W[oDbl]; ve += W[oDbl + 1]; }
        if (linked) { vm += W[oConnM + r]; ve += W[oConnE + r]; }
        else if (R[f - 1] < 0 && R[f + 1] < 0) { vm += W[oIso]; ve += W[oIso + 1]; }
        else if ((R[f - 1] < 0 || R[f - 1] > r) && (R[f + 1] < 0 || R[f + 1] > r)) {
          const a = s + 2 * fw + 1, b = s + 2 * fw - 1;
          if ((!(a & 0x88) && board[a] === foe) || (!(b & 0x88) && board[b] === foe)) { vm += W[oBack]; ve += W[oBack + 1]; }
        }
        // 앞과 옆 줄에 막을 상대 폰이 없으면 패스드 폰 (상대 줄 번호를 뒤집어 비교)
        if (r === F[f] && (T[f - 1] < 0 || 7 - T[f - 1] <= r) && (T[f] < 0 || 7 - T[f] <= r) && (T[f + 1] < 0 || 7 - T[f + 1] <= r)) {
          pass[c] |= (r + 1) << ((f - 1) << 2); vm += W[oPassM + r]; ve += W[oPassE + r];
        }
        m += g1 * vm; g += g1 * ve;
      }
    }
    const pack = a => { let v = 0; for (let f = 1; f < 9; f++) v |= (a[f] + 1) << ((f - 1) << 2); return v; };
    PT[e] = pl; PT[e + 1] = ph; PT[e + 2] = m; PT[e + 3] = g; PT[e + 4] = pack(rear[0]); PT[e + 5] = pack(rear[1]); PT[e + 6] = pack(front_[0]); PT[e + 7] = pack(front_[1]);
    PT[e + 8] = pass[0]; PT[e + 9] = pass[1]; PT[e + 10] = colors; PT[e + 11] = 1;
    return e;
  }

  const AT = new Uint8Array(256); // [색<<7 | 칸] 공격하는 말 종류: 폰1 나이트2 비숍4 룩8 퀸16 킹32
  const kN = new Int32Array(2), kW = new Int32Array(2), kH = new Int32Array(2), qn = new Int8Array(2);
  const nib = (v, f) => f < 0 || f > 7 ? 0 : (v >>> (f << 2)) & 15;
  function evalFull() {
    const pe = pawnEntry();
    let m = mg + PT[pe + 2], e = eg + PT[pe + 3];
    AT.fill(0);
    let nb0 = 0, nb1 = 0, pw = 0, pb = 0;
    for (let c = 0; c < 2; c++) {
      const fw = c ? -16 : 16, b = c << 7, k = king[c];
      for (let i = c << 5, x = i + pcnt[c]; i < x; i++) {
        const s = plist[i];
        if ((board[s] & 7) === 1) { const a = s + fw + 1, d = a - 2; if (!(a & 0x88)) AT[b | a] = 1; if (!(d & 0x88)) AT[b | d] = 1; if (c) pb++; else pw++; }
      }
      for (let j = 0; j < 8; j++) { const a = k + ALLD[j]; if (!(a & 0x88)) AT[b | a] |= 32; }
      kN[c] = kW[c] = kH[c] = qn[c] = 0;
    }
    for (let c = 0; c < 2; c++) {
      const b = c << 7, tb = b ^ 128, g = c ? -1 : 1, ek = king[c ^ 1], fw = c ? -16 : 16, own = 1 | c << 3;
      const rf = PT[pe + 4 + c], tf_ = PT[pe + 5 - c];
      let vm = 0, ve = 0, nb = 0;
      for (let i = c << 5, x = i + pcnt[c]; i < x; i++) {
        const s = plist[i], t = board[s] & 7;
        vm += W[oMatM + t]; ve += W[oMatE + t];
        if (t === 1 || t === 6) continue;
        const D = DIRS[t], bit = 1 << (t - 1); let mob = 0, hits = 0;
        for (let j = 0; j < D.length; j++) {
          const d = D[j]; let to = s + d;
          while (!(to & 0x88)) {
            AT[b | to] |= bit;
            if (DIST[to - ek + 120] < 2) hits++;
            const p = board[to];
            if (p) { if (p >> 3 !== c && !(AT[tb | to] & 1)) mob++; break; }
            if (!(AT[tb | to] & 1)) mob++;
            if (t === 2) break;
            to += d;
          }
        }
        if (hits) { kN[c]++; kW[c] += W[oKAtt + t]; kH[c] += hits; }
        const q = t === 5 ? mob >> 1 : mob; vm += W[oMobM[t] + q]; ve += W[oMobE[t] + q];
        const f = s & 7, r = c ? 7 - (s >> 4) : s >> 4;
        if (t < 4) {
          if (AT[b | s] & 1) {
            vm += W[oGuard]; ve += W[oGuard + 1];
            if (r > 2 && r < 6) { // 상대 폰이 쫓아낼 수 없는 자리 = 전초기지
              const l = nib(tf_, f - 1), h = nib(tf_, f + 1);
              if ((!l || 8 - l <= r) && (!h || 8 - h <= r)) { const z = t === 2 ? oOutN : oOutB; vm += W[z]; ve += W[z + 1]; }
            }
          }
          if (board[s + fw] === own) { vm += W[oShield]; ve += W[oShield + 1]; }
          if (t === 3) { nb++; const n = (PT[pe + 10] >>> ((c << 1 | (((s >> 4) + s) & 1)) << 2)) & 15; vm += n * W[oBadB]; ve += n * W[oBadB + 1]; }
        } else if (t === 4) {
          if (!nib(rf, f)) { const z = nib(tf_, f) ? oRSemi : oROpen; vm += W[z]; ve += W[z + 1]; }
          if (r === 6 && (c ? 7 - (ek >> 4) : ek >> 4) > 5) { vm += W[oR7]; ve += W[oR7 + 1]; }
        } else qn[c]++;
      }
      if (nb > 1) { vm += W[oPair]; ve += W[oPair + 1]; }
      if (c) nb1 = nb; else nb0 = nb;
      m += g * vm; e += g * ve;
    }
    for (let c = 0; c < 2; c++) {
      const b = c << 7, tb = b ^ 128, t_ = c ^ 1, g = c ? -1 : 1, k = king[c], ek = king[t_], fw = c ? -16 : 16;
      let vm = 0, ve = 0;
      if (phase > 1) for (let i = c << 5, x = i + pcnt[c]; i < x; i++) { const s = plist[i]; if ((board[s] & 7) === 4 && AT[b | s] & 8) { vm += W[oRLink]; ve += W[oRLink + 1]; } } // 서로 지키는 룩
      // 위협: 내가 공격하는 상대 말
      for (let i = t_ << 5, x = i + pcnt[t_]; i < x; i++) {
        const s = plist[i], t = board[s] & 7, a = AT[b | s];
        if (!a || t === 6) continue;
        if (t === 1) { if (!AT[tb | s]) { vm += W[oHangP]; ve += W[oHangP + 1]; } continue; }
        if (a & 1) { vm += W[oTP]; ve += W[oTP + 1]; }
        else {
          if (a & 6 && t > 3) { vm += W[oTM]; ve += W[oTM + 1]; } else if (a & 8 && t === 5) { vm += W[oTR]; ve += W[oTR + 1]; }
          if (!AT[tb | s]) { vm += W[oHang]; ve += W[oHang + 1]; }
        }
      }
      // 킹 안전: 폰 방패, 폰 돌격, 공격수의 수와 안전한 체크
      const kf = k & 7, of = PT[pe + 4 + c], ef = PT[pe + 7 - c], er = PT[pe + 5 - c]; let sh = 0;
      const mid = kf < 1 ? 1 : kf > 6 ? 6 : kf;
      for (let f = mid - 1; f <= mid + 1; f++) {
        const a = nib(of, f), z = nib(ef, f); sh += W[oShel + (a ? a - 1 : 0)];
        if (z) sh += W[oStorm + z - 1]; else if (!a) sh += W[oKOpen];
      }
      vm += sh;
      if (kN[t_] > 1 || (kN[t_] && qn[t_])) {
        let d = kN[t_] * kW[t_] + kH[t_] * W[oKHit] + W[oKBase] - sh * 4, weak = 0, cn = 0;
        if (!qn[t_]) d += W[oKNoQ];
        for (let j = 0; j < 8; j++) {
          const dir = ALLD[j]; let s = k + dir;
          if (!(s & 0x88) && AT[tb | s] && !(AT[b | s] & 31 & ~16)) weak++;
          const need = j < 4 ? 20 : 24;
          for (; !(s & 0x88); s += dir) {
            const p = board[s];
            if (!p) {
              const h = AT[tb | s] & need, u = AT[b | s];
              if (h && (!u || (u === 32 && (AT[tb | s] & (AT[tb | s] - 1))))) cn |= h;
            }
            if (p) break;
          }
          const n = k + KND[j];
          if (!(n & 0x88) && AT[tb | n] & 2 && !AT[b | n] && !(board[n] && board[n] >> 3 === t_)) cn |= 2;
        }
        d += weak * W[oKWeak];
        if (cn & 2) d += W[oKChk + 2]; if (cn & 4) d += W[oKChk + 3]; if (cn & 8) d += W[oKChk + 4]; if (cn & 16) d += W[oKChk + 5];
        if (d > 0) { if (d > 3000) d = 3000; vm -= d * d / 6800 | 0; ve -= d >> 5; }
      }
      // 패스드 폰: 킹과의 거리, 앞길, 뒤의 룩
      let pp = PT[pe + 8 + c];
      for (let f = 0; pp; f++, pp >>>= 4) {
        const r = (pp & 15) - 1; if (r < 3) continue;
        const s = (c ? 7 - r : r) << 4 | f, st = s + fw, w = r - 2;
        ve += w * (W[oPKU + 1] * DIST[k - st + 120] + W[oPKT + 1] * DIST[ek - st + 120]);
        if (board[st]) { vm += w * W[oPB]; ve += w * W[oPB + 1]; }
        else if (!AT[tb | st]) { vm += w * W[oPF]; ve += w * W[oPF + 1]; }
        let open = true; for (let q = st; !(q & 0x88); q += fw) if (board[q] || AT[tb | q]) { open = false; break; }
        if (open) { vm += w * W[oPP]; ve += w * W[oPP + 1]; }
        for (let q = s - fw; !(q & 0x88); q -= fw) { const p = board[q]; if (p) { if (p === (4 | c << 3)) { vm += W[oPR]; ve += W[oPR + 1]; } break; } }
        // 상대에게 폰과 킹뿐이고 킹이 따라오지 못하면 승진이 보장된다
        if (pcnt[t_] === 1 + (c ? pw : pb)) {
          const last = (c ? 0 : 112) | f, steps = 7 - r, far = DIST[ek - last + 120] - (side === c ? 0 : 1);
          let free = true; for (let q = st; !(q & 0x88); q += fw) if (board[q]) free = false;
          if (free && (far > steps)) ve += 350 + r * 30;
        }
      }
      // 공간: 상대 폰이 건드리지 못하는 중앙 뒤쪽 칸
      if (phase > 12) {
        let n = 0; const base = c ? 96 : 16, own = 1 | c << 3;
        for (let r = 0; r < 3; r++) for (let f = 2; f < 6; f++) { const s = base + r * (c ? -16 : 16) + f; if (!(AT[tb | s] & 1) && board[s] !== own) n++; }
        vm += n * W[oSpace] * (pcnt[c] - 6) >> 2;
      }
      m += g * vm; e += g * ve;
    }
    // 종반 배율: 비기기 쉬운 판은 점수를 줄인다
    const s = e > 0 ? 0 : 1, sp = s ? pb : pw;
    let scale = 64 - (sp < 4 ? (4 - sp) * (4 - sp) : 0);
    if (nb0 === 1 && nb1 === 1 && phase <= 14) { // 색이 다른 비숍
      let x = 0; for (let c = 0; c < 2; c++) for (let i = c << 5, z = i + pcnt[c]; i < z; i++) if ((board[plist[i]] & 7) === 3) x ^= ((plist[i] >> 4) + plist[i]) & 1;
      if (x) scale = phase === 2 ? 22 + sp * 3 : Math.min(scale, 50);
    }
    if (!sp) scale = Math.min(scale, noPawnScale(s));
    e = e * scale / 64 | 0;
    if (pcnt[0] === 1 || pcnt[1] === 1) { const x = mopUp(pcnt[0] === 1 ? 1 : 0); m += x; e += x; }
    const w = phase > 24 ? 24 : phase, tp = (W[oTempo] * w + W[oTempo + 1] * (24 - w)) / 24, v = (m * w + e * (24 - w)) / 24;
    return ((side ? -v : v) + tp) | 0;
  }
  const ALLD = DIRS[5], KND = DIRS[2];
  // 폰이 없는 쪽이 이기려면 룩 하나만큼은 앞서야 한다
  function noPawnScale(s) {
    let a = 0, b = 0, kn = 0;
    for (let c = 0; c < 2; c++) for (let i = c << 5, z = i + pcnt[c]; i < z; i++) { const t = board[plist[i]] & 7; if (t === 1 || t === 6) continue; if (c === s) { a += SV[t]; if (t === 2) kn++; else kn += 9; } else b += SV[t]; }
    if (a < 500 || (a === 640 && kn === 2)) return a === 640 || a === 650 || a === 660 ? 64 : 0;
    return a - b >= 480 ? 64 : 8;
  }
  /* 상대가 킹 하나뿐일 때: 구석으로 몰고 내 킹을 붙인다. 비숍+나이트는 비숍 색 구석으로 */
  function mopUp(c) {
    const t = c ^ 1, g = c ? -1 : 1, k = king[c], ek = king[t]; let r = 0, q = 0, bi = 0, kn = 0, pw = 0, bc = 0, first = -1, two = false;
    if (pcnt[t] !== 1) return 0;
    for (let i = c << 5, z = i + pcnt[c]; i < z; i++) { const s = plist[i], p = board[s] & 7; if (p === 1) pw++; else if (p === 2) kn++; else if (p === 3) { bi++; bc = ((s >> 4) + s) & 1; if (first >= 0 && first !== bc) two = true; first = bc; } else if (p === 4) r++; else if (p === 5) q++; }
    if (!(q || r || two || (bi && kn)) && !pw) return 0;
    if (pw && !(q || r)) return 0;
    const f = ek & 7, y = ek >> 4, edge = Math.max(Math.abs(2 * f - 7), Math.abs(2 * y - 7)) >> 1, man = (Math.abs(2 * f - 7) + Math.abs(2 * y - 7)) >> 1;
    let v = 300 + edge * 20 + man * 10 + (7 - DIST[k - ek + 120]) * 14;
    if (!q && !r && !two && !pw) { const d = bc ? Math.min(DIST[ek - 7 + 120], DIST[ek - 112 + 120]) : Math.min(DIST[ek + 120], DIST[ek - 119 + 120]), md = bc ? Math.min(7 - f + y, f + 7 - y) : Math.min(f + y, 14 - f - y); v = 300 + (7 - d) * 20 + (14 - md) * 16 + (7 - DIST[k - ek + 120]) * 14; }
    return g * v;
  }

  /* 킹+폰 대 킹: 모든 판(약 20만 개)의 승패를 거꾸로 계산해 둔 표 */
  let KPK = null;
  function buildKpk() {
    // 상태 = 둘쪽(0 폰 쪽) | 폰킹<<1 | 상대킹<<7 | 폰(파일 a~d, 줄 2~7)<<13.  0 모름, 1 비김, 2 이김
    const N = 24 << 13, R = new Uint8Array(N), sq = s => (s >> 3) << 4 | (s & 7), near = (a, b) => DIST[sq(a) - sq(b) + 120] < 2;
    const nb = []; for (let s = 0; s < 64; s++) nb.push(ALL.map(d => sq(s) + d).filter(t => !(t & 0x88)).map(t => (t >> 4) << 3 | (t & 7)));
    const pat = (p, s) => { const d = sq(s) - sq(p); return d === 15 || d === 17; };
    const id = (st, wk, bk, pi) => st | wk << 1 | bk << 7 | pi << 13;
    for (let pi = 0; pi < 24; pi++) for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) {
      const p = ((pi >> 2) + 1) << 3 | (pi & 3), bad = wk === bk || near(wk, bk) || wk === p || bk === p;
      if (bad) { R[id(0, wk, bk, pi)] = R[id(1, wk, bk, pi)] = 3; continue; }
      if (pat(p, bk)) R[id(0, wk, bk, pi)] = 3; // 폰 쪽 차례인데 상대가 이미 체크 = 있을 수 없는 판
      else if (p >> 3 === 6) { const to = p + 8; if (to !== wk && to !== bk && (!near(bk, to) || near(wk, to))) R[id(0, wk, bk, pi)] = 2; }
      const chk_ = pat(p, bk); let mv = 0, cap = false;
      for (const t of nb[bk]) { if (near(t, wk) || pat(p, t)) continue; if (t === p) { cap = true; mv++; } else mv++; }
      if (cap || (!mv && !chk_)) R[id(1, wk, bk, pi)] = 1; else if (!mv) R[id(1, wk, bk, pi)] = 2;
    }
    for (let ch = true; ch;) {
      ch = false;
      for (let pi = 0; pi < 24; pi++) { const p = ((pi >> 2) + 1) << 3 | (pi & 3);
        for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) {
          let i = id(0, wk, bk, pi);
          if (!R[i]) {
            let win = false, un = false;
            const look = v => { if (v === 2) win = true; else if (!v) un = true; };
            for (const t of nb[wk]) if (t !== p && !near(t, bk)) look(R[id(1, t, bk, pi)]);
            if (p >> 3 < 6 && p + 8 !== wk && p + 8 !== bk) { look(R[id(1, wk, bk, pi + 4)]); if (p >> 3 === 1 && p + 16 !== wk && p + 16 !== bk) look(R[id(1, wk, bk, pi + 8)]); }
            if (win) { R[i] = 2; ch = true; } else if (!un) { R[i] = 1; ch = true; }
          }
          i = id(1, wk, bk, pi);
          if (!R[i]) {
            let draw = false, un = false;
            for (const t of nb[bk]) if (t !== p && !near(t, wk) && !pat(p, t)) { const v = R[id(0, wk, t, pi)]; if (v === 1) draw = true; else if (!v) un = true; }
            if (draw) { R[i] = 1; ch = true; } else if (!un) { R[i] = 2; ch = true; }
          }
        } }
    }
    return R;
  }
  function kpk() { // 폰 쪽이 이기면 true
    if (!KPK) KPK = buildKpk();
    const c = pcnt[0] === 2 ? 0 : 1; let p = plist[c << 5]; if ((board[p] & 7) !== 1) p = plist[c << 5 | 1];
    const fy = c ? 7 : 0, fx = (p & 7) > 3 ? 7 : 0, x = s => ((s >> 4) ^ fy) << 3 | ((s & 7) ^ fx), q = x(p);
    return KPK[(side === c ? 0 : 1) | x(king[c]) << 1 | x(king[c ^ 1]) << 7 | (((q >> 3) - 1) << 2 | (q & 7)) << 13] === 2;
  }

  // 난이도용: 평가를 얼마나 자세히(lite), 얼마나 정확히(noise) 하는가
  let lite = false, noise = 0, noiseSeed = 0;
  const EVN = 1 << 17, evKey = new Int32Array(EVN), evVal = new Int16Array(EVN), evHi = new Int32Array(EVN);
  function evaluate() {
    const i = hl & (EVN - 1);
    if (evKey[i] === hl && evHi[i] === hh) return evVal[i];
    let v;
    if (pcnt[0] + pcnt[1] === 3 && phase === 0) {
      const c = pcnt[0] === 2 ? 0 : 1; let p = plist[c << 5]; if ((board[p] & 7) !== 1) p = plist[c << 5 | 1];
      v = kpk() ? (side === c ? 1 : -1) * (600 + (c ? 7 - (p >> 4) : p >> 4) * 20 - DIST[king[c] - p + 120]) : 0;
    } else if (lite) { const w = phase > 24 ? 24 : phase; v = (mg * w + eg * (24 - w)) / 24 | 0; if (side) v = -v; }
    else v = evalFull();
    if (noise) { let h = Math.imul(hl ^ noiseSeed, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA77); v += ((h >>> 16) / 65536 - ((h ^ hh) & 0xffff) / 65536) * noise | 0; }
    if (v > 20000) v = 20000; else if (v < -20000) v = -20000;
    evKey[i] = hl; evHi[i] = hh; evVal[i] = v;
    return v;
  }

  /* ---------- 탐색 ---------- */
  const MAXP = 120;
  const CFG = { razor: 2, iir: 4, rootRed: 1, lmr: 0, qchk: 1 }; // 가지치기 세기 (tests/match.js 로 비교)
  // 전치표: 두 칸씩 한 묶음. [키(위), 키(아래), 수, 점수<<16 | 깊이<<8 | 세대<<2 | 종류]  종류 1 정확, 2 이상, 3 이하
  let TT = null, TMASK = 0, age = 0;
  const STOP = { stop: true };
  let nodes = 0, deadline = 0, nodeCap = 0, nodeMin = 0, root = 0, seldep = 0, rootDepth = 0, t0 = 0, onTick = null, nextTick = 0;
  const now = () => performance.now();
  const PI = Int8Array.from([0, 0, 1, 2, 3, 4, 5, 0, 0, 6, 7, 8, 9, 10, 11, 0]);
  const SQ64 = s => (s >> 4) << 3 | (s & 7);
  const PCTO = (p, to) => PI[p] << 6 | (to >> 4) << 3 | (to & 7);
  const hist = new Int16Array(768 * 2), capH = new Int16Array(768 * 8), cont = new Int16Array(768 * 768), counter = new Int32Array(768);
  const killers = new Int32Array((MAXP + 4) * 2), evSt = new Int32Array(MAXP + 4), ctx = new Int32Array(MAXP + 4);
  const PVT = new Int32Array((MAXP + 2) * (MAXP + 2)), pvLen = new Int32Array(MAXP + 2), PW = MAXP + 2;
  // 노드마다 쓰는 수 목록 (특별 탐색이 겹쳐도 섞이지 않게 층마다 따로)
  const SLOTS = 300, BM = new Int32Array(SLOTS * 256), BS = new Int32Array(SLOTS * 256), sSt = new Int8Array(SLOTS), sI = new Int32Array(SLOTS), sN = new Int32Array(SLOTS), sB = new Int32Array(SLOTS), sTT = new Int32Array(SLOTS), sK = new Int32Array(SLOTS * 3), tried = new Int32Array(SLOTS * 64);
  let slot = 0;
  const LMR = new Int8Array(64 * 64);
  for (let d = 1; d < 64; d++) for (let n = 1; n < 64; n++) LMR[d << 6 | n] = Math.round(0.75 + Math.log(d) * Math.log(n) / 2.25);

  function clearHash() { if (TT) TT.fill(0); hist.fill(0); capH.fill(0); cont.fill(0); counter.fill(0); evKey.fill(0); evHi.fill(0); evVal.fill(0); }
  function initSearch(ms, cap) {
    if (!TT) { TMASK = (1 << 18) - 1; TT = new Int32Array((TMASK + 1) << 3); }
    nodes = 0; root = gp; seldep = 0; slot = 0; age = (age + 1) & 63; t0 = now(); deadline = t0 + ms; nodeCap = cap || 0; nodeMin = 0; nextTick = t0 + 100;
    killers.fill(0); ctx.fill(0);
  }
  function checkTime() {
    const t = now();
    if ((t > deadline && (nodes >= nodeMin || t > deadline + (deadline - t0) * 2)) || (nodeCap && nodes >= nodeCap)) throw STOP;
    if (onTick && t > nextTick) { nextTick = t + 100; onTick(); }
  }

  let ttM = 0, ttV = 0, ttD = 0, ttF = 0;
  function probe() {
    let i = (hl & TMASK) << 3;
    if (TT[i] !== hh || TT[i + 1] !== hl) { i += 4; if (TT[i] !== hh || TT[i + 1] !== hl) { ttM = 0; ttF = 0; ttD = -9; ttV = 0; return false; } }
    const x = TT[i + 3]; ttM = TT[i + 2]; ttV = x >> 16; ttD = (x << 16) >> 24; ttF = x & 3;
    return ttF !== 0;
  }
  function store(m, v, d, f, ply) {
    let i = (hl & TMASK) << 3;
    const a = TT[i + 3], b = TT[i + 7];
    if (!(TT[i] === hh && TT[i + 1] === hl)) {
      if (TT[i + 4] === hh && TT[i + 5] === hl) i += 4;
      else { // 오래되고 얕은 쪽을 버린다
        const qa = ((a << 16) >> 24) - (((age - (a >> 2 & 63)) & 63) << 2), qb = ((b << 16) >> 24) - (((age - (b >> 2 & 63)) & 63) << 2);
        if (qb < qa) i += 4;
      }
    }
    if (TT[i] === hh && TT[i + 1] === hl) {
      const x = TT[i + 3];
      if (!m) m = TT[i + 2];
      if (f !== 1 && d < ((x << 16) >> 24) - 3 && (x >> 2 & 63) === age) return;
    }
    if (v > MATE_NEAR) v += ply; else if (v < -MATE_NEAR) v -= ply;
    TT[i] = hh; TT[i + 1] = hl; TT[i + 2] = m; TT[i + 3] = v << 16 | (d & 255) << 8 | age << 2 | f;
  }
  const fromTT = (v, ply) => v > MATE_NEAR ? v - ply : v < -MATE_NEAR ? v + ply : v;

  function drawn() {
    if (half >= 100 && (!chk || legal().length)) return true;
    let n = 0;
    for (let i = gp - 4, e = gp - half; i >= e && i >= 0; i -= 2) if (uL[i] === hl && uH[i] === hh) { if (i >= root || ++n > 1) return true; }
    return phase <= 2 && insufficient();
  }
  // 50수 규칙에 가까워질수록 점수를 0 쪽으로 (킹만 남은 상대를 몰 때는 빼야 헤매지 않는다)
  const seval = () => half > 20 && pcnt[0] > 1 && pcnt[1] > 1 ? evaluate() * (220 - half) / 200 | 0 : evaluate();

  const bump = (a, i, b) => { a[i] += b - (a[i] * Math.abs(b) >> 14); };
  function qScore(m, ply) {
    const x = PCTO(board[m & 127], (m >> 7) & 127);
    return hist[x] * 2 + (ply > 0 && ctx[ply - 1] >= 0 ? cont[ctx[ply - 1] * 768 + x] : 0) + (ply > 1 && ctx[ply - 2] >= 0 ? cont[ctx[ply - 2] * 768 + x] : 0);
  }
  /* 다음에 볼 수: 전치표 수 → 이득인 잡기 → 킬러·맞수 → 조용한 수(히스토리 순) → 손해인 잡기 */
  function nextMove(S, ply, noQuiet) {
    const base = S << 8, k = S * 3;
    while (true) switch (sSt[S]) {
      case 0: sSt[S] = 1; if (sTT[S]) return sTT[S]; break;
      case 1: {
        const n = gen0(base, false); sN[S] = n; sI[S] = 0; sB[S] = 0; sSt[S] = 2;
        for (let i = base; i < base + n; i++) { const m = BM[i]; BS[i] = SV[(m >> 17) & 15] * 16 + (capH[PCTO(board[m & 127], (m >> 7) & 127) << 3 | (m >> 17) & 7] >> 3) + ((m >> 14) & 7 ? 14000 : 0); }
        break;
      }
      case 2: {
        if (sI[S] >= sN[S]) { sSt[S] = 3; break; }
        const m = best1(base, sI[S]++, sN[S]);
        if (m === sTT[S]) break;
        const a = SV[board[m & 127]], v = SV[(m >> 17) & 15];
        if (a > v && !((m >> 14) & 7) && see(m) < 0) { BM[base + sB[S]++] = m; break; }
        return m;
      }
      case 3: case 4: case 5: {
        const j = sSt[S]++ - 3, m = sK[k + j];
        if (noQuiet || !m || m === sTT[S] || (j && m === sK[k]) || (j > 1 && m === sK[k + 1]) || (m >> 14 & 7) === 5 || !pseudo(m) || (m >> 17) & 15) break;
        return m;
      }
      case 6: {
        if (noQuiet) { sSt[S] = 8; sI[S] = 0; break; }
        const f = sB[S], n = gen0(base + f, true); sI[S] = f; sN[S] = f + n; sSt[S] = 7;
        for (let i = base + f; i < base + f + n; i++) { const m = BM[i]; BS[i] = (m >> 14) & 7 ? -90000 : qScore(m, ply); }
        break;
      }
      case 7: {
        if (noQuiet || sI[S] >= sN[S]) { sSt[S] = 8; sI[S] = 0; break; }
        const m = best1(base, sI[S]++, sN[S]);
        if (m === sTT[S] || m === sK[k] || m === sK[k + 1] || m === sK[k + 2]) break;
        return m;
      }
      default: return sI[S] < sB[S] ? BM[base + sI[S]++] : 0;
    }
  }
  function gen0(at, quiet) { return (quiet ? genQuiets(BM, at) : genCaps(BM, at)) - at; }
  function best1(base, i, n) {
    let k = base + i; const e = base + n;
    for (let j = k + 1; j < e; j++) if (BS[j] > BS[k]) k = j;
    const a = base + i, m = BM[k], v = BS[k]; BM[k] = BM[a]; BS[k] = BS[a]; BM[a] = m; BS[a] = v;
    return m;
  }

  /* 조용한 판이 될 때까지 잡는 수(체크면 모든 수)만 더 읽는다 */
  function quiesce(alpha, beta, ply, qd) {
    if ((++nodes & 1023) === 0) checkTime();
    if (ply > seldep) seldep = ply;
    pvLen[ply] = 0;
    if (drawn()) return 0;
    if (ply >= MAXP) return seval();
    const a0 = alpha; let tt = 0, best = -INF, stand = -INF, bm = 0;
    if (probe()) {
      const v = fromTT(ttV, ply); tt = ttM;
      if (beta - alpha === 1 && half < 80 && (ttF === 1 || (ttF === 2 ? v >= beta : v <= alpha))) return v;
    }
    if (!chk) {
      best = stand = seval();
      if (ttF && Math.abs(ttV) < MATE_NEAR && (ttF === 1 || (ttF === 2 ? ttV > best : ttV < best))) best = ttV;
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
    }
    if (slot >= SLOTS - 2) return seval();
    const S = slot++, was = chk, base = S << 8;
    if (tt && (!pseudo(tt) || (!was && !(CAP(tt) || (tt >> 14 & 7) === 5)))) tt = 0;
    let n;
    if (was) n = genQuiets(BM, genCaps(BM, base)) - base; else n = genCaps(BM, base) - base;
    for (let i = base; i < base + n; i++) { const m = BM[i], v = SV[(m >> 17) & 15]; BS[i] = m === tt ? 1e9 : v ? v * 16 + 1e6 - (board[m & 127] & 7) : (m >> 14 & 7) === 5 ? 1e6 : was ? qScore(m, ply) : 0; }
    let seen = 0;
    for (let i = 0; i < n; i++) {
      const m = best1(base, i, n);
      if (best > -MATE_NEAR) {
        if (!was) {
          if (!((m >> 14) & 7) && stand + SV[(m >> 17) & 15] + 160 <= alpha && !givesCheck(m)) { const v = stand + SV[(m >> 17) & 15] + 160; if (v > best) best = v; continue; }
          if (see(m) < 0) continue;
        } else if (seen && !(m >> 17 & 15) && see(m) < 0) continue;
      }
      ctx[ply] = PCTO(board[m & 127], (m >> 7) & 127);
      if (!make(m)) continue;
      seen++;
      const v = -quiesce(-beta, -alpha, ply + 1, qd + 1);
      undo();
      if (v > best) { best = v; if (v > alpha) { bm = m; alpha = v; setPv(ply, m); if (v >= beta) break; } }
    }
    // 첫 단계에서는 공짜로 할 수 있는 체크도 읽는다 (메이트 위협)
    if (CFG.qchk && !was && qd < CFG.qchk && best < beta && best < MATE_NEAR) {
      n = genQuiets(BM, base) - base;
      for (let i = 0; i < n; i++) {
        const m = BM[base + i];
        if (m & (CSF | 7 << 14) || !givesCheck(m) || see(m) < 0) continue;
        ctx[ply] = PCTO(board[m & 127], (m >> 7) & 127);
        if (!make(m)) continue;
        const v = -quiesce(-beta, -alpha, ply + 1, qd + 1);
        undo();
        if (v > best) { best = v; if (v > alpha) { bm = m; alpha = v; setPv(ply, m); if (v >= beta) break; } }
      }
    }
    slot = S;
    if (was && !seen && best === -INF) return -MATE + ply;
    store(bm, best, 0, best >= beta ? 2 : best > a0 && a0 !== beta - 1 ? 1 : 3, ply);
    return best;
  }
  function setPv(ply, m) {
    const a = ply * PW, b = (ply + 1) * PW, n = ply + 1 <= MAXP ? pvLen[ply + 1] : 0;
    PVT[a] = m; for (let i = 0; i < n && i < MAXP; i++) PVT[a + i + 1] = PVT[b + i];
    pvLen[ply] = Math.min(n + 1, MAXP);
  }

  function search(depth, alpha, beta, ply, cut, excl) {
    if (chk && depth < 1) depth = 1;
    if (depth <= 0) return quiesce(alpha, beta, ply, 0);
    if ((++nodes & 1023) === 0) checkTime();
    pvLen[ply] = 0;
    if (drawn()) return 0;
    if (ply >= MAXP || slot >= SLOTS - 2) return seval();
    if (ply > seldep) seldep = ply;
    // 더 짧은 메이트를 이미 찾았으면 그만
    if (alpha < -MATE + ply) alpha = -MATE + ply; if (beta > MATE - ply - 1) beta = MATE - ply - 1;
    if (alpha >= beta) return alpha;
    const pv = beta - alpha > 1, a0 = alpha, was = chk;
    let tm = 0, tv = 0, td = -9, tf = 0;
    if (!excl && probe()) {
      tm = ttM; td = ttD; tf = ttF; tv = fromTT(ttV, ply);
      if (!pv && td >= depth && half < 80 && (tf === 1 || (tf === 2 ? tv >= beta : tv <= alpha))) return tv;
      if (tm && !pseudo(tm)) { tm = 0; tf = 0; td = -9; } // 다른 판의 기록이 섞였다
    }
    let ev = -INF, imp = false;
    if (was) evSt[ply] = ply > 1 ? evSt[ply - 2] : 0;
    else {
      ev = seval(); evSt[ply] = ev; imp = ply > 1 && ev > evSt[ply - 2];
      if (tf && Math.abs(tv) < MATE_NEAR && (tf === 1 || (tf === 2 ? tv > ev : tv < ev))) ev = tv;
    }
    const pieces = pcnt[side] > 1 && hasPiece(side);
    if (!pv && !was && !excl && Math.abs(beta) < MATE_NEAR) {
      // 지금도 한참 앞서면 상대가 못 뒤집는다고 본다
      if (depth <= 7 && ev - 75 * (depth - (imp ? 1 : 0)) >= beta) return ev;
      if (depth <= CFG.razor && ev + 260 * depth < alpha) { const v = quiesce(alpha, beta, ply, 0); if (v <= alpha) return v; }
      // 널 무브: 한 수 쉬어도 좋으면 자른다. 폰만 남았을 때(추크츠방)는 하지 않는다
      if (depth >= 3 && ev >= beta && pieces && ctx[ply - 1] >= 0) {
        const R = 3 + (depth >> 2) + Math.min(3, (ev - beta) / 180 | 0);
        ctx[ply] = -1; makeNull();
        let v = -search(depth - R, -beta, -beta + 1, ply + 1, !cut, 0);
        undo();
        if (v >= beta) {
          if (v > MATE_NEAR) v = beta;
          if (depth < 10) return v;
          ctx[ply] = -1; const s = ctx[ply - 1]; ctx[ply - 1] = -1; const w = search(depth - R, beta - 1, beta, ply, false, 0); ctx[ply - 1] = s; // 깊을 때는 널 무브 없이 한 번 더 확인
          if (w >= beta) return v;
        }
      }
    }
    if (depth >= CFG.iir && !tm && !excl && (pv || cut)) depth--; // 좋은 수를 모르면 한 단계 얕게 먼저
    const S = slot++, prev = ply ? ctx[ply - 1] : -1;
    sSt[S] = 0; sTT[S] = tm; sK[S * 3] = killers[ply * 2]; sK[S * 3 + 1] = killers[ply * 2 + 1]; sK[S * 3 + 2] = prev >= 0 ? counter[prev] : 0;
    let best = -INF, bm = 0, seen = 0, noQ = false, nt = 0, m;
    while ((m = nextMove(S, ply, noQ))) {
      if (m === excl) continue;
      const cap = (m >> 17) & 15, quiet = !cap && (m >> 14 & 7) !== 5, pc = board[m & 127], x = PCTO(pc, (m >> 7) & 127), gives = givesCheck(m);
      const h = quiet ? qScore(m, ply) : 0;
      let r = LMR[(depth > 63 ? 63 : depth) << 6 | (seen > 62 ? 63 : seen + 1)];
      if (best > -MATE_NEAR && pieces) {
        const ld = Math.max(0, depth - r);
        if (quiet) {
                    if (!was && !gives) { // 체크하는 수는 희생 공격의 씨앗이라 버리지 않는다
            if (!pv && seen >= (3 + depth * depth) / (imp ? 1 : 2)) continue;
            if (ld <= 7 && ev + 110 + 85 * ld <= alpha) continue;
            if (ld <= 4 && h < -5000 * (ld + 1)) continue;
          }
          if (gives ? ld <= 2 && see(m) < -350 : ld <= 8 && see(m) < -22 * ld * ld) continue;
        } else if (depth <= 6 && see(m) < -95 * depth - (gives ? 300 : 0)) continue;
      }
      // 이 수만 유독 좋으면(외길) 한 수 더 깊이 읽는다
      let ext = 0;
      if (m === tm && depth >= 7 && !excl && td >= depth - 3 && tf !== 3 && Math.abs(tv) < MATE_NEAR && ply < rootDepth * 2) {
        const sb = tv - 2 * depth, v = search((depth - 1) >> 1, sb - 1, sb, ply, cut, m);
        if (v < sb) ext = !pv && v < sb - 25 ? 2 : 1; else if (sb >= beta) { slot = S; return sb; } else if (tv >= beta) ext = -1;
        pvLen[ply] = 0;
      }
      if (!make(m)) continue;
      if (chk && !ext && ply < rootDepth * 2 && (pv || depth < 6)) ext = 1; // 체크 연장
      ctx[ply] = x; seen++;
      if (nt < 64) tried[S << 6 | nt++] = m;
      const nd = depth - 1 + ext;
      let v;
      if (seen === 1) v = -search(nd, -beta, -alpha, ply + 1, pv ? false : !cut, 0);
      else {
        let red = 0;
        if (depth >= 3 && seen > (pv ? 3 : 1)) {
          if (quiet) { red = r - CFG.lmr - (pv ? 1 : 0) + (cut ? 1 : 0) + (imp ? 0 : 1) - (h / 9000 | 0) - (chk ? 1 : 0) - (was ? 1 : 0); }
          else if (seen > 3) red = (r >> 1) + (cut ? 1 : 0) - (chk ? 1 : 0);
          if (red < 0) red = 0; if (red > nd - 1) red = Math.max(0, nd - 1);
        }
        v = -search(nd - red, -alpha - 1, -alpha, ply + 1, true, 0);
        if (v > alpha && red) v = -search(nd, -alpha - 1, -alpha, ply + 1, !cut, 0);
        if (v > alpha && pv) v = -search(nd, -beta, -alpha, ply + 1, false, 0);
      }
      undo();
      if (v > best) {
        best = v;
        if (v > alpha) {
          bm = m; if (pv) setPv(ply, m);
          if (v >= beta) { learn(S, nt, m, quiet, depth, ply, prev); break; }
          alpha = v;
        }
      }
    }
    slot = S;
    if (!seen) return excl ? alpha : best > -INF ? best : was ? -MATE + ply : 0;
    if (!excl) store(bm, best, depth, best >= beta ? 2 : best > a0 ? 1 : 3, ply);
    return best;
  }
  function hasPiece(c) { for (let i = c << 5, e = i + pcnt[c]; i < e; i++) { const t = board[plist[i]] & 7; if (t > 1 && t < 6) return true; } return false; }
  /* 가지를 자른 수를 기억한다: 킬러, 맞수, 히스토리. 먼저 봤지만 소용없던 수는 깎는다 */
  function learn(S, n, m, quiet, depth, ply, prev) {
    const b = Math.min(1600, 16 * depth * depth + 60 * depth), p2 = ply > 1 ? ctx[ply - 2] : -1;
    if (quiet) {
      if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
      if (prev >= 0) counter[prev] = m;
    }
    for (let i = 0; i < n; i++) {
      const q = tried[S << 6 | i], x = PCTO(board[q & 127], (q >> 7) & 127), d = q === m ? b : -b;
      if ((q >> 17) & 15) bump(capH, x << 3 | (q >> 17) & 7, d);
      else if (quiet) { bump(hist, x, d); if (prev >= 0) bump(cont, prev * 768 + x, d); if (p2 >= 0) bump(cont, p2 * 768 + x, d); }
    }
  }

  /* 루트: list 의 수를 [alpha, beta] 창으로 본다. 같은 깊이의 가장 좋은 수와 수순을 돌려준다 */
  let rootMove = 0, rootIdx = 0, rootTotal = 0;
  function rootSearch(list, depth, alpha, beta) {
    let best = -INF, bm = list[0], pvs = [];
    rootDepth = depth; rootTotal = list.length; evSt[0] = chk ? 0 : seval();
    for (let i = 0; i < list.length; i++) {
      const m = list[i], quiet = !CAP(m) && !PROMO(m), n0 = nodes;
      rootMove = m; rootIdx = i + 1;
      ctx[0] = PCTO(board[m & 127], (m >> 7) & 127);
      make(m); let v;
      const nd = depth - 1 + (chk ? 1 : 0);
      if (!i) v = -search(nd, -beta, -alpha, 1, false, 0);
      else {
        const red = depth >= 3 && i > 3 && quiet && !chk ? Math.max(0, Math.min(CFG.rootRed, LMR[Math.min(63, depth) << 6 | Math.min(63, i)] - 1)) : 0;
        v = -search(nd - red, -alpha - 1, -alpha, 1, true, 0);
        if (v > alpha && red) v = -search(nd, -alpha - 1, -alpha, 1, true, 0);
        if (v > alpha && v < beta) v = -search(nd, -beta, -alpha, 1, false, 0);
      }
      undo(); effort.set(m, (effort.get(m) || 0) + nodes - n0);
      if (v > best) { best = v; if (v > alpha || !i) { bm = m; pvs = [m]; for (let k = 0; k < pvLen[1]; k++) pvs.push(PVT[PW + k]); } if (v > alpha) alpha = v; if (v >= beta) break; }
    }
    return { move: bm, score: best, pv: pvs };
  }
  const effort = new Map();
  /* 지난 점수 둘레의 좁은 창에서 시작하고, 벗어나면 넓혀서 다시 (aspiration window) */
  function aspire(list, depth, guess) {
    let w = 18, a = -INF, b = INF;
    if (depth >= 5 && guess !== null && Math.abs(guess) < 5000) { a = guess - w; b = guess + w; }
    while (true) {
      const r = rootSearch(list, depth, Math.max(-INF, a), Math.min(INF, b));
      if (r.score <= a && a > -INF) { a = w > 400 ? -INF : r.score - w; } else if (r.score >= b && b < INF) { b = w > 400 ? INF : r.score + w; front(list, r.move); } else return r;
      w *= 2;
    }
  }
  const front = (list, m) => { const i = list.indexOf(m); if (i > 0) { list.splice(i, 1); list.unshift(m); } };
  function sortRoot(list, m) { list.sort((a, b) => (b === m) - (a === m) || (effort.get(b) || 0) - (effort.get(a) || 0)); }
  /* 깊이를 1씩 늘리며 step(d) 실행. 시간이 다 되면 마지막으로 끝낸 깊이까지만 쓴다 */
  function deepen(ms, maxDepth, step, cap) {
    initSearch(ms, cap); effort.clear();
    let d = 1;
    try { for (; d <= maxDepth; d++) if (step(d)) { d++; break; } } catch (e) { if (e !== STOP) throw e; while (gp > root) undo(); slot = 0; }
    onTick = null;
    return d - 1;
  }

  /* 생각하기. o = {ms, depth, nodes, lines, soft, info}
     info 로 넘기는 값은 모두 실제 탐색에서 나온 것이다 */
  function think(o) {
    const list = legal(), K = Math.min(o.lines || 1, list.length), out = { move: list[0] || 0, score: 0, depth: 0, sel: 0, nodes: 0, ms: 0, nps: 0, lines: [], log: [] };
    if (!list.length) return out;
    const stat = () => { const t = now() - t0; out.nodes = nodes; out.ms = t; out.nps = t > 1 ? Math.round(nodes / t * 1000) : 0; out.sel = seldep; };
    let cur = 0, line = 0, stable = 0, prevScore = null;
    const send = kind => { stat(); o.info({ kind, depth: out.depth, searching: cur, sel: out.sel, nodes: out.nodes, ms: out.ms, nps: out.nps, lines: out.lines, line, at: rootMove, idx: rootIdx, total: rootTotal, hash: hashFull(), log: out.log }); };
    const deep = Math.min(o.depth || 60, 60);
    initSearch(o.ms || 1000, 0);
    const run = d => {
      cur = d; const rest = list.slice(), got = [];
      for (line = 0; line < K; line++) {
        const old = out.lines[line], r = aspire(rest, d, old ? old.score : null);
        got.push({ move: r.move, score: r.score, pv: r.pv, depth: d }); rest.splice(rest.indexOf(r.move), 1);
        if (!line) { // 첫 줄은 나오는 대로 쓸 수 있다
          stable = r.move === out.move ? stable + 1 : 0; prevScore = d > 1 ? out.score : null;
          out.move = r.move; out.score = r.score; front(list, r.move);
          if (K === 1) sortRoot(list, r.move);
        }
      }
      got.sort((a, b) => b.score - a.score); out.lines = got; out.move = got[0].move; out.score = got[0].score; out.depth = d;
      stat(); out.log.push({ d, score: out.score, move: out.move, nodes: out.nodes, ms: out.ms });
      if (o.info) send('depth');
      if (Math.abs(out.score) > MATE - d && d > 4) return true; // 메이트를 끝까지 읽었다
      if (list.length === 1 && o.soft && d >= 6) return true;
      if (o.soft) {
        let s = o.soft; if (stable > 4) s *= 0.7; if (!stable) s *= 1.5; if (prevScore !== null && out.score < prevScore - 30) s *= 1.6;
        const share = (effort.get(out.move) || 0) / Math.max(1, nodes); if (d > 7 && share > 0.9) s *= 0.5;
        if (out.ms > s) return true;
      }
      return false;
    };
    if (o.info) { nextTick = 0; }
    const tickFn = o.info ? () => send('tick') : null;
    deepen(o.ms || 1000, deep, d => { onTick = tickFn; return run(d); }, o.nodes);
    stat(); if (o.info) send('done');
    return out;
  }
  function hashFull() { let n = 0; for (let i = 0; i < 4000; i += 4) if (TT[i + 3] & 3 && (TT[i + 3] >> 2 & 63) === age) n++; return n; }

  /* 난이도: 수를 일부러 틀리게 고르지 않는다. 읽는 깊이·시간·평가의 정밀함만 다르다 */
  const LEVELS = [
    { depth: 1, lite: true, noise: 160, ms: 3000 },
    { depth: 2, lite: true, noise: 60, ms: 3000 },
    { depth: 4, noise: 30, ms: 3000 },
    { depth: 7, ms: 3000 },
    { depth: 12, ms: 1800, soft: 1100 },
    { depth: 60, ms: 5000, soft: 3000 }
  ];
  let mode = '';
  function setMode(l, n, sd) { const k = l + '/' + n + '/' + sd; if (k !== mode) { if (mode || l || n) clearHash(); lite = l; noise = n; noiseSeed = sd | 0; mode = k; } }
  /* clock = {left, inc} 가 있으면 남은 시간에 맞춘다 */
  function botThink(level, o) {
    const L = LEVELS[level]; o = o || {};
    setMode(!!L.lite, L.noise || 0, L.noise ? o.seed || 0 : 0);
    let ms = L.ms, soft = L.soft || 0;
    if (o.clock) { const c = o.clock, b = c.left / 28 + c.inc * 0.75; soft = Math.min(soft || 1e9, b); ms = Math.min(ms, b * 2.5, c.left * 0.25); ms = Math.max(ms, 15); }
    return think({ ms, soft, depth: L.depth, nodes: o.nodes, info: o.info });
  }
  const botMove = (level, o) => botThink(level, o).move;

  /* ---------- 수 평가 ---------- */
  const winPct = cp => cp > MATE_NEAR ? 100 : cp < -MATE_NEAR ? 0 : 100 / (1 + Math.exp(-0.00368208 * cp));
  // sq 에서 벌어지는 교환으로 둘 차례 쪽이 얻는 값
  function exchange(sq) {
    let m = 0, w = 1e9;
    for (const x of legal(true)) if (TO(x) === sq) { const v = VAL[board[FROM(x)] & 7]; if (v < w) { w = v; m = x; } }
    if (!m) return 0;
    const g = VAL[CAP(m) & 7]; make(m); const r = g - exchange(sq); undo();
    return r > 0 ? r : 0;
  }
  // 둘 차례 쪽이 상대 말(폰 제외)을 공짜로 얻을 수 있는 최대 값
  function hanging() {
    let best = 0; const done = {};
    for (const x of legal(true)) {
      const to = TO(x);
      if (done[to] || (CAP(x) & 7) < 2) continue;
      done[to] = 1; const g = exchange(to); if (g > best) best = g;
    }
    return best;
  }
  function sacrifice(m) {
    let before = 0;
    if (!inCheck()) { makeNull(); before = hanging(); undo(); }
    make(m); const after = hanging(); undo();
    const net = after - VAL[CAP(m) & 7] - (PROMO(m) ? VAL[PROMO(m)] - 100 : 0);
    return { net, fresh: after > before + 100 };
  }

  /* 현재 판에서 played 를 두었을 때의 평가. 점수는 모두 둔 쪽 기준이고, 같은 깊이에서 비교한다 */
  function analyze(played, ms, maxDepth) {
    setMode(false, 0, 0);
    const list = legal();
    let r = { best: list[0], bestScore: 0, second: 0, secondScore: null, playedScore: 0, pv: [] };
    const depth = deepen(ms, maxDepth || 40, d => {
      nodeMin = 100000; // 다른 프로그램이 CPU 를 쓰고 있으면 시간을 최대 3배까지 늘려서라도 이만큼은 읽는다
      let a = aspire(list, d, d > 1 ? r.bestScore : null), b = null, p = a.score; front(list, a.move);
      if (list.length > 1) { b = aspire(list.slice(1), d, d > 1 ? r.secondScore : null); if (b.score > a.score) { const t = a; a = b; b = t; front(list, a.move); } }
      if (played && played !== a.move) p = played === b.move ? b.score : aspire([played], d, d > 1 ? r.playedScore : null).score;
      else p = a.score;
      // 같은 깊이에서 다시 봤더니 둔 수가 더 좋으면 그 수가 최선
      if (played && p > a.score) { b = a; a = { move: played, score: p, pv: [played] }; }
      r = { best: a.move, bestScore: a.score, second: b ? b.move : 0, secondScore: b ? b.score : null, playedScore: p, pv: a.pv };
      return Math.abs(a.score) > MATE - d || (list.length === 1 && d >= 6);
    });
    r.depth = depth; r.legalCount = list.length; r.nodes = nodes;
    return r;
  }
  /* 분석 결과 → 등급. prevTo = 직전에 상대가 잡은 칸(되잡기 판별용) */
  function classify(m, r, prevCapTo) {
    const wb = winPct(r.bestScore), wp = winPct(r.playedScore), loss = Math.max(0, wb - wp);
    const ws = r.secondScore === null ? 0 : winPct(r.secondScore);
    let k;
    const best = m === r.best || r.playedScore >= r.bestScore;
    if (r.legalCount === 1) k = 'forced';
    else if (loss >= 20) k = 'blunder';
    else if (loss >= 10) k = 'mistake';
    else if (loss >= 5) k = 'inaccuracy';
    else if (loss >= 2) k = 'good';
    else {
      k = best ? 'best' : 'excellent';
      const s = sacrifice(m);
      if (s.net >= 200 && wp >= 45 && ws < 95 && (s.fresh || wb - ws >= 5)) k = 'brilliant';
      else if (best && wb - ws >= 10 && ws < 90 && wp >= 25) {
        let easy = CAP(m) && TO(m) === prevCapTo;
        if (CAP(m)) { const g = VAL[CAP(m) & 7]; make(m); if (g - exchange(TO(m)) >= 100) easy = true; undo(); }
        if (!easy) k = 'great';
      }
    }
    return { kind: k, loss, winBefore: wb, winAfter: wp };
  }

  setFen(START);
  return {
    START, MATE, MATE_NEAR, LEVELS, setFen, getFen, posKey, load, legal, make, undo, san, parseSan, uci, sqName, parseSq, perft, result, inCheck,
    FROM, TO, PROMO, CAP, isCastle: m => !!(m & CSF), isEp: m => !!(m & EPF),
    pieceAt: s => board[s], side: () => side, kingSq: c => king[c], ply: () => gp, evaluate, warm: () => { if (!KPK) KPK = buildKpk(); setFen('r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9'); think({ ms: 120 }); clearHash(); setFen(START); }, think, botThink, botMove, analyze, clearHash, kpk, CFG, W, W_OFF, WEIGHTS, evalRaw: () => { PT[((pl & (PHN - 1)) << 4) + 11] = 0; return evalFull(); }, classify, sacrifice, winPct,
    hashState: () => [hl, hh, pl, ph, mg, eg, phase, castle, ep, half, chk, side, board.join(''), pcnt.join()].join(),
    see, pseudo, givesCheck, attacked, repCount
  };
}

/* Worker 안에서 도는 부분 */
function chessWorkerMain(create) {
  const E = create(); E.warm();
  self.onmessage = ev => {
    const d = ev.data, info = x => self.postMessage(Object.assign({ type: 'info', src: d.type, id: d.id }, x));
    try {
      E.load(d.fen, d.moves);
      if (d.type === 'bot') self.postMessage({ type: 'bot', id: d.id, move: E.botThink(d.level, { seed: d.seed, clock: d.clock, info }).move });
      else if (d.type === 'live' || d.type === 'best') E.think({ ms: d.ms, lines: d.lines, depth: d.depth, info });
      else if (d.type === 'hint') self.postMessage({ type: 'hint', id: d.id, move: E.think({ ms: d.ms }).move });
      else {
        const r = E.analyze(d.move, d.ms);
        self.postMessage({ type: 'note', id: d.id, r, c: E.classify(d.move, r, d.prevCapTo), bestSan: E.san(r.best) });
      }
    } catch (e) { self.postMessage({ type: 'error', id: d.id, what: d.type, message: String(e && e.message || e) }); }
  };
}
if (typeof module !== 'undefined') module.exports = { createChessEngine };
