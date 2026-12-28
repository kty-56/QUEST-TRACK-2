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
  const PMG = [], PEG = [];
  for (let p = 0; p < 16; p++) {
    PMG.push(new Int16Array(128)); PEG.push(new Int16Array(128));
    const t = p & 7, c = p >> 3;
    if (!t || t > 6) continue;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const i = (c ? r : 7 - r) * 8 + f, s = c ? -1 : 1;
      PMG[p][r * 16 + f] = s * (MGV[t] + MGT[t][i]);
      PEG[p][r * 16 + f] = s * (EGV[t] + EGT[t][i]);
    }
  }
  const PASS_MG = [0, 0, 5, 10, 20, 40, 60, 0], PASS_EG = [0, 8, 14, 28, 50, 85, 130, 0];

  /* ---------- 해시 ---------- */
  let seed = 20261227;
  const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZL = [], ZH = [];
  for (let p = 0; p < 16; p++) {
    ZL.push(new Int32Array(128)); ZH.push(new Int32Array(128));
    for (let s = 0; s < 128; s++) { ZL[p][s] = rnd32(); ZH[p][s] = rnd32(); }
  }
  const ZCL = new Int32Array(16), ZCH = new Int32Array(16), ZEL = new Int32Array(129), ZEH = new Int32Array(129);
  for (let i = 1; i < 16; i++) { ZCL[i] = rnd32(); ZCH[i] = rnd32(); }
  for (let i = 1; i < 129; i++) { ZEL[i] = rnd32(); ZEH[i] = rnd32(); }
  const ZSL = rnd32(), ZSH = rnd32();

  /* ---------- 판 상태 ---------- */
  const board = new Int8Array(128);
  let side = 0, castle = 0, ep = -1, half = 0, hl = 0, hh = 0, mg = 0, eg = 0, phase = 0, gp = 0, startFull = 1, startSide = 0;
  const king = [4, 116];
  const HN = 2048;
  const uMove = new Int32Array(HN), uCastle = new Int8Array(HN), uEp = new Int16Array(HN), uHalf = new Int16Array(HN),
    uL = new Int32Array(HN), uH = new Int32Array(HN);
  const CMASK = new Uint8Array(128).fill(15);
  CMASK[0] = 13; CMASK[7] = 14; CMASK[4] = 12; CMASK[112] = 7; CMASK[119] = 11; CMASK[116] = 3;

  const KN = [33, 31, 18, 14, -33, -31, -18, -14], DIAG = [17, 15, -17, -15], ORTH = [16, 1, -16, -1], ALL = DIAG.concat(ORTH);
  const DIRS = [null, null, KN, DIAG, ORTH, ALL, ALL];

  const put = (p, s) => { board[s] = p; hl ^= ZL[p][s]; hh ^= ZH[p][s]; mg += PMG[p][s]; eg += PEG[p][s]; phase += PH[p & 7]; if ((p & 7) === 6) king[p >> 3] = s; };
  const take = (s) => { const p = board[s]; board[s] = 0; hl ^= ZL[p][s]; hh ^= ZH[p][s]; mg -= PMG[p][s]; eg -= PEG[p][s]; phase -= PH[p & 7]; };

  function setFen(fen) {
    const a = (fen || START).split(' ');
    board.fill(0); hl = hh = mg = eg = phase = gp = 0;
    let r = 7, f = 0;
    for (const ch of a[0]) {
      if (ch === '/') { r--; f = 0; } else if (ch >= '1' && ch <= '8') f += +ch;
      else { const t = LETTERS.indexOf(ch.toUpperCase()); put(t + (ch === ch.toLowerCase() ? 8 : 0), r * 16 + f); f++; }
    }
    side = startSide = a[1] === 'b' ? 1 : 0;
    castle = 0;
    for (const ch of a[2] || '') castle |= { K: 1, Q: 2, k: 4, q: 8 }[ch] || 0;
    ep = a[3] && a[3] !== '-' ? parseSq(a[3]) : -1;
    half = +a[4] || 0; startFull = +a[5] || 1;
    hl ^= ZCL[castle] ^ ZEL[ep + 1]; hh ^= ZCH[castle] ^ ZEH[ep + 1];
    if (side) { hl ^= ZSL; hh ^= ZSH; }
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

  function attacked(s, by) {
    const c = by << 3;
    const d = by ? 16 : -16; // 폰이 있을 자리
    let t = s + d - 1; if (!(t & 0x88) && board[t] === (1 | c)) return true;
    t = s + d + 1; if (!(t & 0x88) && board[t] === (1 | c)) return true;
    for (let i = 0; i < 8; i++) { t = s + KN[i]; if (!(t & 0x88) && board[t] === (2 | c)) return true; }
    for (let i = 0; i < 8; i++) {
      const q = ALL[i]; t = s + q;
      if (t & 0x88) continue;
      if (board[t] === (6 | c)) return true;
      while (!(t & 0x88)) {
        const p = board[t];
        if (p) { if (p >> 3 === by) { const k = p & 7; if (k === 5 || k === (i < 4 ? 3 : 4)) return true; } break; }
        t += q;
      }
    }
    return false;
  }
  const inCheck = () => attacked(king[side], side ^ 1);

  /* 수 = 출발 | 도착<<7 | 승진<<14 | 잡은 말<<17 | 앙파상<<21 | 캐슬링<<22 */
  const EPF = 1 << 21, CSF = 1 << 22;
  const FROM = m => m & 127, TO = m => (m >> 7) & 127, PROMO = m => (m >> 14) & 7, CAP = m => (m >> 17) & 15;

  function gen(out, capsOnly) {
    let n = 0;
    const us = side, c = us << 3, them = us ^ 1;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s];
      if (!p || p >> 3 !== us) continue;
      const t = p & 7;
      if (t === 1) {
        const d = us ? -16 : 16, last = us ? 0 : 7;
        let to = s + d;
        if (!board[to]) {
          if (to >> 4 === last) {
            const b = s | to << 7; out[n++] = b | 5 << 14;
            if (!capsOnly) { out[n++] = b | 2 << 14; out[n++] = b | 4 << 14; out[n++] = b | 3 << 14; }
          } else if (!capsOnly) {
            out[n++] = s | to << 7;
            if (s >> 4 === (us ? 6 : 1) && !board[to + d]) out[n++] = s | (to + d) << 7;
          }
        }
        for (let k = -1; k < 2; k += 2) {
          to = s + d + k;
          if (to & 0x88) continue;
          const q = board[to];
          if (q && q >> 3 === them) {
            const b = s | to << 7 | q << 17;
            if (to >> 4 === last) { out[n++] = b | 5 << 14; if (!capsOnly) { out[n++] = b | 2 << 14; out[n++] = b | 4 << 14; out[n++] = b | 3 << 14; } }
            else out[n++] = b;
          } else if (to === ep) out[n++] = s | to << 7 | (1 | them << 3) << 17 | EPF;
        }
      } else {
        const D = DIRS[t], slide = t > 2 && t < 6;
        for (let i = 0; i < D.length; i++) {
          let to = s + D[i];
          while (!(to & 0x88)) {
            const q = board[to];
            if (q) { if (q >> 3 === them) out[n++] = s | to << 7 | q << 17; break; }
            if (!capsOnly) out[n++] = s | to << 7;
            if (!slide) break;
            to += D[i];
          }
        }
        if (t === 6 && !capsOnly) {
          const ks = us ? 4 : 1, qs = us ? 8 : 2;
          if (castle & (ks | qs) && !attacked(s, them)) {
            if (castle & ks && !board[s + 1] && !board[s + 2] && !attacked(s + 1, them)) out[n++] = s | (s + 2) << 7 | CSF;
            if (castle & qs && !board[s - 1] && !board[s - 2] && !board[s - 3] && !attacked(s - 1, them)) out[n++] = s | (s - 2) << 7 | CSF;
          }
        }
      }
    }
    return n;
  }

  /* 두고 나서 내 킹이 잡히면 되돌리고 false */
  function make(m) {
    const from = m & 127, to = (m >> 7) & 127, p = board[from], us = side, c = us << 3;
    uMove[gp] = m; uCastle[gp] = castle; uEp[gp] = ep; uHalf[gp] = half; uL[gp] = hl; uH[gp] = hh; gp++;
    half++;
    if (m & EPF) { take(to + (us ? 16 : -16)); half = 0; } else if (board[to]) { take(to); half = 0; }
    take(from);
    const pr = (m >> 14) & 7;
    put(pr ? pr | c : p, to);
    if (m & CSF) { if (to > from) { take(from + 3); put(4 | c, from + 1); } else { take(from - 4); put(4 | c, from - 1); } }
    hl ^= ZEL[ep + 1] ^ ZCL[castle]; hh ^= ZEH[ep + 1] ^ ZCH[castle];
    ep = -1;
    if ((p & 7) === 1) {
      half = 0;
      if (to - from === 32 || from - to === 32) {
        const e = 1 | (us ^ 1) << 3;
        if ((!((to + 1) & 0x88) && board[to + 1] === e) || (!((to - 1) & 0x88) && board[to - 1] === e)) ep = (from + to) >> 1;
      }
    }
    castle &= CMASK[from] & CMASK[to];
    hl ^= ZEL[ep + 1] ^ ZCL[castle] ^ ZSL; hh ^= ZEH[ep + 1] ^ ZCH[castle] ^ ZSH;
    side ^= 1;
    if (attacked(king[us], side)) { undo(); return false; }
    return true;
  }
  function undo() {
    gp--; side ^= 1;
    const m = uMove[gp];
    if (m) {
      const from = m & 127, to = (m >> 7) & 127, c = side << 3;
      const p = (m >> 14) & 7 ? 1 | c : board[to];
      if (m & CSF) { if (to > from) { take(from + 1); put(4 | c, from + 3); } else { take(from - 1); put(4 | c, from - 4); } }
      take(to); put(p, from);
      const cap = (m >> 17) & 15;
      if (cap) put(cap, m & EPF ? to + (side ? 16 : -16) : to);
    }
    castle = uCastle[gp]; ep = uEp[gp]; half = uHalf[gp]; hl = uL[gp]; hh = uH[gp];
  }
  function makeNull() {
    uMove[gp] = 0; uCastle[gp] = castle; uEp[gp] = ep; uHalf[gp] = half; uL[gp] = hl; uH[gp] = hh; gp++;
    hl ^= ZEL[ep + 1] ^ ZEL[0] ^ ZSL; hh ^= ZEH[ep + 1] ^ ZEH[0] ^ ZSH;
    ep = -1; half++; side ^= 1;
  }

  function legal(capsOnly) {
    const b = [], n = gen(b, capsOnly), o = [];
    for (let i = 0; i < n; i++) if (make(b[i])) { undo(); o.push(b[i]); }
    return o;
  }
  function insufficient() {
    if (phase > 2 || (phase === 2 && !board.includes(3))) return false;
    let minor = 0, bishops = [], other = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s], t = p & 7;
      if (!p || t === 6) continue;
      if (t === 2) minor++; else if (t === 3) { minor++; bishops.push([p >> 3, ((s >> 4) + s) & 1]); } else other++;
    }
    if (other) return false;
    return minor <= 1 || (minor === 2 && bishops.length === 2 && bishops[0][0] !== bishops[1][0] && bishops[0][1] === bishops[1][1]);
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

  /* ---------- 형세 평가 (둘 차례 쪽 기준, 센티폰) ---------- */
  const cnt = [new Int8Array(10), new Int8Array(10)], hiB = new Int8Array(10), loW = new Int8Array(10);
  const pcs = new Int16Array(32);
  function evaluate() {
    let m = mg, e = eg, n = 0, bw = 0, bb = 0;
    cnt[0].fill(0); cnt[1].fill(0); hiB.fill(-1); loW.fill(9);
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s], t = p & 7;
      if (!t) continue;
      if (t === 1) {
        const f = (s & 7) + 1, r = s >> 4;
        cnt[p >> 3][f]++;
        if (p >> 3) { if (r > hiB[f]) hiB[f] = r; } else if (r < loW[f]) loW[f] = r;
        pcs[n++] = s;
      } else if (t === 3) { if (p >> 3) bb++; else bw++; } else if (t === 4) pcs[n++] = s;
    }
    if (bw > 1) { m += 25; e += 40; }
    if (bb > 1) { m -= 25; e -= 40; }
    for (let i = 0; i < n; i++) {
      const s = pcs[i], p = board[s], c = p >> 3, g = c ? -1 : 1, f = (s & 7) + 1, r = s >> 4;
      if ((p & 7) === 1) {
        if (cnt[c][f] > 1) { m -= g * 5; e -= g * 9; }
        if (!cnt[c][f - 1] && !cnt[c][f + 1]) { m -= g * 10; e -= g * 12; }
        const passed = c ? loW[f] >= r && loW[f - 1] >= r && loW[f + 1] >= r : hiB[f] <= r && hiB[f - 1] <= r && hiB[f + 1] <= r;
        if (passed) { const a = c ? 7 - r : r; m += g * PASS_MG[a]; e += g * PASS_EG[a]; }
      } else if (!cnt[c][f]) { const o = cnt[c ^ 1][f]; m += g * (o ? 12 : 25); e += g * 8; }
    }
    // 킹 앞 폰 방패
    for (let c = 0; c < 2; c++) {
      const k = king[c], d = c ? -16 : 16; let miss = 0;
      for (let j = -1; j < 2; j++) {
        const a = k + d + j, b = a + d;
        if ((a & 0x88) && (j !== 0)) continue;
        if (!(a & 0x88) && board[a] === (1 | c << 3)) continue;
        if (!(b & 0x88) && board[b] === (1 | c << 3)) { miss++; continue; }
        miss += 3;
      }
      m += (c ? 1 : -1) * miss * 7;
    }
    const ph = phase > 24 ? 24 : phase;
    const v = ((m * ph + e * (24 - ph)) / 24) | 0;
    return (side ? -v : v) + 10;
  }

  /* ---------- 탐색 ---------- */
  const TN = 1 << 19, TM = TN - 1;
  let tk = null, tm, ts, td, tf;
  const STOP = { stop: true };
  let nodes = 0, deadline = 0, root = 0;
  const now = () => performance.now();
  const killers = new Int32Array(256), hist = new Int32Array(16 * 128);
  const bufs = [], scs = [];
  for (let i = 0; i < 130; i++) { bufs.push(new Int32Array(256)); scs.push(new Int32Array(256)); }

  function initSearch(ms) {
    if (!tk) { tk = new Int32Array(TN); tm = new Int32Array(TN); ts = new Int16Array(TN); td = new Int8Array(TN); tf = new Int8Array(TN); }
    nodes = 0; root = gp; deadline = now() + ms; killers.fill(0);
    for (let i = 0; i < hist.length; i++) hist[i] >>= 3;
  }
  function drawn() {
    if (half >= 100) return true;
    let n = 0;
    for (let i = gp - 2; i >= 0 && i >= gp - half; i -= 2) if (uL[i] === hl && uH[i] === hh) { if (i >= root || ++n > 1) return true; }
    return phase <= 2 && insufficient();
  }
  function pick(b, s, i, n) {
    let k = i;
    for (let j = i + 1; j < n; j++) if (s[j] > s[k]) k = j;
    const m = b[k], v = s[k]; b[k] = b[i]; s[k] = s[i]; b[i] = m; s[i] = v;
    return m;
  }
  function tick() { if ((++nodes & 1023) === 0 && now() > deadline) throw STOP; }

  function quiesce(alpha, beta, ply) {
    tick();
    const check = ply < 110 && inCheck();
    let best = -INF;
    if (!check) {
      best = evaluate();
      if (best >= beta || ply > 110) return best;
      if (best > alpha) alpha = best;
    }
    const stand = best, b = bufs[ply], s = scs[ply], n = gen(b, !check);
    for (let i = 0; i < n; i++) s[i] = VAL[CAP(b[i]) & 7] * 16 - (board[FROM(b[i])] & 7) + (PROMO(b[i]) ? 9000 : 0);
    for (let i = 0; i < n; i++) {
      const m = pick(b, s, i, n);
      if (!check) {
        if (!PROMO(m) && stand + VAL[CAP(m) & 7] + 180 < alpha) continue;
        // 지켜진 싼 말을 비싼 말로 잡는 수는 버린다
        const a = VAL[board[FROM(m)] & 7], v = VAL[CAP(m) & 7];
        if (a > v + 60 && a < 10000 && pawnGuard(TO(m))) continue;
      }
      if (!make(m)) continue;
      const v = -quiesce(-beta, -alpha, ply + 1);
      undo();
      if (v > best) { best = v; if (v > alpha) { alpha = v; if (v >= beta) break; } }
    }
    return best === -INF ? -MATE + ply : best;
  }
  function pawnGuard(s) {
    const e = 1 | (side ^ 1) << 3, d = side ? -16 : 16;
    const a = s + d - 1, b = s + d + 1;
    return (!(a & 0x88) && board[a] === e) || (!(b & 0x88) && board[b] === e);
  }

  function search(depth, alpha, beta, ply, nullOk) {
    if (drawn()) return 0;
    const check = inCheck();
    if (check) depth++;
    if (depth <= 0 || ply > 90) return quiesce(alpha, beta, ply);
    tick();
    const a0 = alpha, pv = beta - alpha > 1, ix = hl & TM;
    let tmv = 0;
    if (tk[ix] === hh && tf[ix]) {
      tmv = tm[ix];
      if (td[ix] >= depth && !pv) {
        let v = ts[ix]; if (v > MATE_NEAR) v -= ply; else if (v < -MATE_NEAR) v += ply;
        const f = tf[ix];
        if (f === 1 || (f === 2 && v >= beta) || (f === 3 && v <= alpha)) return v;
      }
    }
    const st = check ? 0 : evaluate();
    if (!pv && !check && beta < MATE_NEAR && beta > -MATE_NEAR) {
      if (depth <= 3 && st - 110 * depth >= beta) return st;
      if (nullOk && depth >= 3 && st >= beta && phase > 3) {
        makeNull();
        const v = -search(depth - 3 - (depth > 6 ? 1 : 0), -beta, -beta + 1, ply + 1, false);
        undo();
        if (v >= beta) return v > MATE_NEAR ? beta : v;
      }
    }
    const b = bufs[ply], s = scs[ply], n = gen(b, false), k1 = killers[ply * 2], k2 = killers[ply * 2 + 1];
    for (let i = 0; i < n; i++) {
      const m = b[i];
      s[i] = m === tmv ? 2e9 : CAP(m) || PROMO(m) ? 1e9 + VAL[CAP(m) & 7] * 16 - (board[FROM(m)] & 7) + (PROMO(m) === 5 ? 9000 : 0)
        : m === k1 ? 9e8 : m === k2 ? 8e8 : hist[board[FROM(m)] * 128 + TO(m)];
    }
    let best = -INF, bm = 0, seen = 0;
    for (let i = 0; i < n; i++) {
      const m = pick(b, s, i, n), quiet = !CAP(m) && !PROMO(m);
      if (quiet && !pv && !check && depth <= 2 && seen > 0 && best > -MATE_NEAR && st + 130 * depth < alpha) {
        if (!make(m)) continue;
        if (!inCheck()) { undo(); continue; }
        undo();
      }
      const pc = board[FROM(m)];
      if (!make(m)) continue;
      seen++;
      let v;
      if (seen === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let r = 0;
        if (depth >= 3 && quiet && !check && seen > 3) { r = seen > 12 ? 2 : 1; if (depth > 6) r++; if (pv && r > 1) r--; if (inCheck()) r = 0; }
        v = -search(depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && r) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      undo();
      if (v > best) {
        best = v; bm = m;
        if (v > alpha) {
          alpha = v;
          if (v >= beta) {
            if (quiet) {
              if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
              const h = pc * 128 + TO(m); hist[h] += depth * depth; if (hist[h] > 5e8) for (let j = 0; j < hist.length; j++) hist[j] >>= 1;
            }
            break;
          }
        }
      }
    }
    if (!seen) return check ? -MATE + ply : 0;
    tk[ix] = hh; tm[ix] = bm; td[ix] = depth; tf[ix] = best >= beta ? 2 : best > a0 ? 1 : 3;
    ts[ix] = best > MATE_NEAR ? best + ply : best < -MATE_NEAR ? best - ply : best;
    return best;
  }

  /* 루트에서 list 중 가장 좋은 수와 점수 */
  function rootBest(list, depth) {
    let alpha = -INF, bm = 0;
    for (const m of list) {
      make(m);
      let v;
      if (!bm) v = -search(depth - 1, -INF, INF, 1, true);
      else {
        v = -search(depth - 1, -alpha - 1, -alpha, 1, true);
        if (v > alpha) v = -search(depth - 1, -INF, -alpha, 1, true);
      }
      undo();
      if (v > alpha) { alpha = v; bm = m; }
    }
    return { move: bm, score: alpha };
  }
  const front = (list, m) => { const i = list.indexOf(m); if (i > 0) { list.splice(i, 1); list.unshift(m); } };
  /* 깊이를 1씩 늘리며 step(d) 실행. 시간이 다 되면 마지막으로 끝낸 깊이까지만 쓴다 */
  function deepen(ms, maxDepth, step) {
    initSearch(ms);
    let d = 1;
    try { for (; d <= maxDepth; d++) if (step(d)) { d++; break; } } catch (e) { if (e !== STOP) throw e; while (gp > root) undo(); }
    return d - 1;
  }

  const LEVELS = [
    { depth: 1, noise: 170, slip: 0.22 },
    { depth: 2, noise: 75, slip: 0.07 },
    { depth: 3, noise: 28, slip: 0 },
    { depth: 5, ms: 700 },
    { depth: 40, ms: 2500 }
  ];
  function gauss() { return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); }
  function botMove(level) {
    const L = LEVELS[level], list = legal();
    if (list.length < 2) return list[0] || 0;
    if (L.ms) {
      let bm = list[0];
      deepen(L.ms, L.depth, d => { const r = rootBest(list, d); bm = r.move; front(list, bm); return Math.abs(r.score) > MATE - d; });
      return bm;
    }
    if (Math.random() < L.slip) return list[Math.random() * list.length | 0];
    initSearch(8000);
    let bm = 0, bv = -1e9;
    try {
      for (const m of list) {
        make(m); const v = -search(L.depth - 1, -INF, INF, 1, true); undo();
        const x = Math.max(-3000, Math.min(3000, v)) + gauss() * L.noise;
        if (x > bv) { bv = x; bm = m; }
      }
    } catch (e) { if (e !== STOP) throw e; while (gp > root) undo(); }
    return bm || list[0];
  }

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

  /* 현재 판에서 played 를 두었을 때의 평가. 점수는 모두 둔 쪽 기준 */
  function analyze(played, ms, maxDepth) {
    const list = legal();
    let r = { best: list[0], bestScore: 0, second: 0, secondScore: null, playedScore: 0 };
    const depth = deepen(ms, maxDepth || 30, d => {
      const a = rootBest(list, d); front(list, a.move);
      let b = null, p = a.score;
      if (list.length > 1) { const rest = list.slice(1); b = rootBest(rest, d); if (b.score > a.score) { const t = b; b = { move: a.move, score: a.score }; a.move = t.move; a.score = t.score; } }
      if (played && played !== a.move) p = b && played === b.move ? b.score : rootBest([played], d).score;
      else p = a.score;
      // 같은 깊이에서 다시 봤더니 둔 수가 더 좋으면 그 수가 최선
      if (played && p > a.score) { b = { move: a.move, score: a.score }; a.move = played; a.score = p; }
      r = { best: a.move, bestScore: a.score, second: b ? b.move : 0, secondScore: b ? b.score : null, playedScore: p };
      return a.score > MATE - d || (list.length === 1 && d >= 6);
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
    pieceAt: s => board[s], side: () => side, kingSq: c => king[c], ply: () => gp, evaluate, botMove, analyze, classify, sacrifice, winPct,
    hashState: () => [hl, hh, mg, eg, phase].join()
  };
}

/* Worker 안에서 도는 부분 */
function chessWorkerMain(create) {
  const E = create();
  self.onmessage = ev => {
    const d = ev.data;
    try {
      E.load(d.fen, d.moves);
      if (d.type === 'bot') self.postMessage({ type: 'bot', id: d.id, move: E.botMove(d.level) });
      else if (d.type === 'hint') self.postMessage({ type: 'hint', id: d.id, move: E.analyze(0, d.ms).best });
      else {
        const r = E.analyze(d.move, d.ms);
        self.postMessage({ type: 'note', id: d.id, r, c: E.classify(d.move, r, d.prevCapTo), bestSan: E.san(r.best) });
      }
    } catch (e) { self.postMessage({ type: 'error', id: d.id, what: d.type, message: String(e && e.message || e) }); }
  };
}
if (typeof module !== 'undefined') module.exports = { createChessEngine };
