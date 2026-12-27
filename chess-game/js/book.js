/* 오프닝 책: "이름|수순". 이 수순 위에 있는 수는 '정석'으로 표시한다 */
const CHESS_BOOK = `
킹스 폰 오프닝|e4
퀸스 폰 오프닝|d4
잉글리시 오프닝|c4
레티 오프닝|Nf3
오픈 게임|e4 e5
킹스 나이트 오프닝|e4 e5 Nf3
루이 로페즈|e4 e5 Nf3 Nc6 Bb5
루이 로페즈 · 모피 디펜스|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3
루이 로페즈 · 교환 변화|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4
루이 로페즈 · 베를린 디펜스|e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8
이탈리안 게임|e4 e5 Nf3 Nc6 Bc4
이탈리안 게임 · 주오코 피아노|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O
이탈리안 게임 · 주오코 피아노|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+
이탈리안 게임 · 에반스 갬빗|e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5
투 나이츠 디펜스|e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O
투 나이츠 디펜스 · 나이트 공격|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6
스카치 게임|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6
스카치 게임|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7
포 나이츠 게임|e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6
페트로프 디펜스|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3
필리도르 디펜스|e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3
비엔나 게임|e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4
비숍스 오프닝|e4 e5 Bc4 Nf6 d3 c6 Nf3 d5
킹스 갬빗|e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5
시칠리안 디펜스|e4 c5
시칠리안 디펜스 · 나이도르프|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6
시칠리안 디펜스 · 드래곤|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O
시칠리안 디펜스 · 스베시니코프|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6
시칠리안 디펜스 · 타이마노프|e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7
시칠리안 디펜스 · 알라핀|e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6
시칠리안 디펜스 · 클로즈드|e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6
프렌치 디펜스|e4 e6 d4 d5
프렌치 디펜스 · 전진 변화|e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6
프렌치 디펜스 · 비나베르|e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7
프렌치 디펜스 · 교환 변화|e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6
프렌치 디펜스 · 타라시|e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7
카로칸 디펜스|e4 c6 d4 d5
카로칸 디펜스 · 클래식|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6
카로칸 디펜스 · 전진 변화|e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2
카로칸 디펜스 · 교환 변화|e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6
스칸디나비안 디펜스|e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6
피르츠 디펜스|e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O
모던 디펜스|e4 g6 d4 Bg7 Nc3 d6
알레힌 디펜스|e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4
클로즈드 게임|d4 d5
퀸스 갬빗|d4 d5 c4
퀸스 갬빗 거절|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4
퀸스 갬빗 거절 · 교환 변화|d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 c6
퀸스 갬빗 수락|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6
슬라브 디펜스|d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6
세미 슬라브 디펜스|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4
런던 시스템|d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6
런던 시스템|d4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6
런던 시스템|d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O
콜레 시스템|d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3
인디언 디펜스|d4 Nf6 c4
킹스 인디언 디펜스|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6
그륀펠트 디펜스|d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7
님조 인디언 디펜스|d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5
님조 인디언 디펜스 · 클래식|d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3
퀸스 인디언 디펜스|d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O
카탈란 오프닝|d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4
모던 베노니|d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6
더치 디펜스|d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O
잉글리시 오프닝 · 대칭 변화|c4 c5 Nf3 Nf6 Nc3 Nc6 g3 g6
잉글리시 오프닝 · 역 시칠리안|c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5
잉글리시 오프닝|c4 Nf6 Nc3 e6 Nf3 d5 d4
레티 오프닝|Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O
킹스 인디언 공격|Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4 d3
레티 오프닝|Nf3 Nf6 c4 g6 g3 Bg7 Bg2 O-O
`.trim().split('\n');

/* 판 모양 → 오프닝 이름. 이름이 없는 중간 판은 직전 이름을 이어받는다 */
function buildChessBook(E) {
  const map = new Map(), lines = CHESS_BOOK.map(l => { const [name, s] = l.split('|'); return { name, mv: s.split(' ') }; }).sort((a, b) => a.mv.length - b.mv.length);
  E.setFen(E.START); map.set(E.posKey(), '');
  for (const pass of [0, 1]) for (const { name, mv } of lines) {
    E.setFen(E.START); let last = '';
    mv.forEach((s, i) => {
      const m = E.parseSan(s); if (!m) throw new Error('책 오류: ' + name + ' ' + s);
      E.make(m); const k = E.posKey();
      if (i === mv.length - 1 && !pass) { if (!map.get(k)) map.set(k, name); }
      if (pass) { if (!map.get(k)) map.set(k, last); last = map.get(k); }
    });
  }
  return map;
}
if (typeof module !== 'undefined') module.exports = { CHESS_BOOK, buildChessBook };
