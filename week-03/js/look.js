// 차림새: 옷 목록과 색, 얼굴·머리 고르기, 남에게 보내는 짧은 글자. 화면과 무관해서 Node 시험에서도 불러온다
(function (root) {
  'use strict';
  const c = (...list) => list.map(([name, color]) => ({ name, color }));
  const tops = [
    { id: 'tee', name: '반팔 티', price: 0, colors: c(['흰색', '#f3f1ea'], ['검정', '#303136'], ['남색', '#33415f'], ['회색', '#9b9ea2'], ['올리브', '#717757'], ['벽돌색', '#a9553f']) },
    { id: 'crew', name: '긴팔 티', price: 0, colors: c(['회색', '#a3a5a8'], ['검정', '#2c2d31'], ['남색', '#31405e'], ['크림', '#e6dcc6'], ['진초록', '#3d5747'], ['자주', '#6d3543']) },
    { id: 'shirt', name: '체크 남방', price: 400, colors: c(['빨강', '#c24236'], ['파랑', '#4568a0'], ['초록', '#4a7a55'], ['겨자', '#c99f45'], ['회색', '#a0a2a5']) },
    { id: 'stripe', name: '줄무늬 티', price: 600, colors: c(['흰색', '#ffffff'], ['하늘', '#c2dcf0'], ['모래', '#ecd7ae']) },
    { id: 'polo', name: '카라티', price: 700, colors: c(['아이보리', '#ebe5d6'], ['진초록', '#2f5a47'], ['파랑', '#3c5d8c'], ['와인', '#83363f'], ['겨자', '#d3ab49']) },
    { id: 'hoodie', name: '후드티', price: 1500, colors: c(['회색', '#9b9ea3'], ['검정', '#2d2e33'], ['버건디', '#863b41'], ['초록', '#46664f'], ['베이지', '#d5c5a3'], ['파랑', '#3d6190']) },
    { id: 'knit', name: '꽈배기 니트', price: 2200, colors: c(['크림', '#ece2cf'], ['남색', '#38465f'], ['벽돌색', '#8a4337'], ['이끼색', '#626c48'], ['회색', '#93979b']) },
    { id: 'field', name: '야전 재킷', price: 3600, colors: c(['국방색', '#7c8060'], ['남색', '#475060'], ['카키', '#ab956c'], ['갈색', '#5a4c44']) },
    { id: 'coat', name: '우비', price: 5200, lv: 4, colors: c(['노랑', '#edbb26'], ['파랑', '#41779a'], ['초록', '#46694e'], ['빨강', '#cb4b3d']) },
    { id: 'hawaii', name: '꽃무늬 셔츠', price: 6500, lv: 5, colors: c(['바다색', '#3a8bbd'], ['빨강', '#cf4c43'], ['초록', '#357a56'], ['검정', '#31333b']) },
    { id: 'puffer', name: '패딩', price: 9800, lv: 7, colors: c(['검정', '#303238'], ['빨강', '#c2433a'], ['파랑', '#38699a'], ['노랑', '#e0aa42'], ['카키', '#636d53']) },
    { id: 'suit', name: '정장', price: 28000, lv: 12, colors: c(['남색', '#2b334a'], ['검정', '#27282d'], ['회색', '#777a80'], ['갈색', '#776049']) }
  ];
  const vests = [
    { id: 'none', name: '조끼 없음', price: 0 },
    { id: 'vest', name: '낚시 조끼', price: 900, colors: c(['카키', '#b3a37f'], ['국방색', '#6c7757'], ['남색', '#465368'], ['회색', '#979a9e']) },
    { id: 'life', name: '구명조끼', price: 2600, colors: c(['주황', '#ea6a27'], ['노랑', '#e0bb2c'], ['파랑', '#356da6'], ['빨강', '#c13a33']) }
  ];
  const bots = [
    { id: 'jeans', name: '청바지', price: 0, colors: c(['중청', '#93b4da'], ['진청', '#5b7297'], ['검정', '#5a5c63'], ['연청', '#c3daee']) },
    { id: 'slack', name: '면바지', price: 0, colors: c(['베이지', '#c0a980'], ['먹색', '#474d56'], ['올리브', '#6b7055'], ['갈색', '#836950'], ['아이보리', '#dfd9ca']) },
    { id: 'shorts', name: '반바지', price: 500, colors: c(['베이지', '#c2ae88'], ['초록', '#586850'], ['남색', '#41526b'], ['회색', '#96999c'], ['주황', '#ce7450']) },
    { id: 'track', name: '츄리닝 바지', price: 900, colors: c(['검정', '#292b31'], ['남색', '#2d4270'], ['빨강', '#8a333a'], ['회색', '#62656b']) },
    { id: 'cargo', name: '건빵바지', price: 1900, colors: c(['국방색', '#787858'], ['검정', '#38393d'], ['모래', '#a89068']) },
    { id: 'mompe', name: '몸빼바지', price: 2400, colors: c(['자주', '#9a4a78'], ['남색', '#3e4c82'], ['초록', '#457a60'], ['빨강', '#b04245']) },
    { id: 'overall', name: '멜빵바지', price: 4200, lv: 3, colors: c(['청색', '#93b6e4'], ['진청', '#566a96'], ['갈색', '#7a664f']) },
    { id: 'wader', name: '가슴장화', price: 7800, lv: 6, colors: c(['국방색', '#767c5a'], ['회색', '#676b70'], ['갈색', '#8d7453']) },
    { id: 'trouser', name: '정장 바지', price: 14000, lv: 12, colors: c(['남색', '#2f374e'], ['검정', '#2b2c31'], ['회색', '#7c7f85'], ['갈색', '#7c654e']) }
  ];
  const shoes = [
    { id: 'sneak', name: '흰 운동화', price: 0 },
    { id: 'slide', name: '삼선 슬리퍼', price: 150, colors: c(['남색', '#2c3f68'], ['검정', '#2d2e33'], ['빨강', '#ae3c3c']) },
    { id: 'run', name: '파란 운동화', price: 700 },
    { id: 'rubber', name: '고무장화', price: 1200, colors: c(['초록', '#4a6a50'], ['노랑', '#dfae2c'], ['검정', '#373c42'], ['빨강', '#b8423d']) },
    { id: 'hike', name: '등산화', price: 2800 },
    { id: 'boots', name: '가죽 부츠', price: 4600, colors: c(['갈색', '#8a6243'], ['검정', '#34343a'], ['황토', '#b58d5a']) },
    { id: 'loafer', name: '가죽 구두', price: 9000, lv: 9 }
  ];
  const glasses = [
    { id: 'none', name: '안경 없음', price: 0 },
    { id: 'horn', name: '뿔테 안경', price: 800, colors: c(['검정', '#38383c'], ['호박색', '#8a5c38']) },
    { id: 'round', name: '금테 안경', price: 1800 },
    { id: 'shades', name: '선글라스', price: 3200 },
    { id: 'three', name: '3D 안경', price: 5000 }
  ];
  const hats = [
    { id: 'none', name: '모자 없음', price: 0, color: '#3a2c22' },
    { id: 'straw', name: '밀짚모자', price: 200, color: '#d8b968' },
    { id: 'cap', name: '캡 모자', price: 200, color: '#2e6fb0', colors: c(['파랑', '#3a70ac'], ['검정', '#2f3035'], ['빨강', '#b8403a'], ['베이지', '#cdb98f'], ['흰색', '#eeebe2']) },
    { id: 'beanie', name: '비니', price: 300, color: '#b8433a', colors: c(['빨강', '#bb4940'], ['검정', '#313237'], ['겨자', '#d0a03f'], ['회색', '#9a9da1'], ['남색', '#3b4a6b']) },
    { id: 'bucket', name: '벙거지', price: 500, color: '#7d8a5a', colors: c(['카키', '#87936a'], ['베이지', '#cdbb94'], ['남색', '#435069'], ['검정', '#36373b']) },
    { id: 'flapcap', name: '햇빛 가리개 모자', price: 700, color: '#c9b78e', colors: c(['베이지', '#d2c19a'], ['회색', '#9ea1a4'], ['국방색', '#737b5c']) },
    { id: 'newsboy', name: '헌팅캡', price: 800, color: '#8d8274', colors: c(['회갈색', '#9d9183'], ['먹색', '#55575c'], ['밤색', '#7d5a41']) },
    { id: 'fedora', name: '중절모', price: 900, color: '#4a3a30', colors: c(['밤색', '#6d5645'], ['회색', '#8a8c90'], ['검정', '#3d3d42']) },
    { id: 'santa', name: '산타 모자', price: 1200, color: '#c9302c' },
    { id: 'cat', name: '고양이 귀', price: 2500, color: '#e8a0b0', colors: c(['검정', '#38383f'], ['치즈색', '#dc9c55'], ['흰색', '#efece6']) },
    { id: 'wizard', name: '마법사 모자', price: 4000, color: '#4a3a8a', colors: c(['보라', '#54448c'], ['밤색', '#5a4334'], ['남색', '#2f4470']) },
    { id: 'crown', name: '왕관', price: 6000, color: '#f2c14e' },
    { id: 'viking', name: '뿔 투구', price: 9000, color: '#8a939a' },
    { id: 'halo', name: '천사 머리띠', price: 25000, color: '#ffe9a0' },
    { id: 'horns', name: '도깨비 뿔', price: 60000, color: '#a82a3a', colors: c(['빨강', '#d03038'], ['먹색', '#50505a']) }
  ];
  // 얼굴과 머리는 돈이 들지 않는다
  const bodies = [{ id: 'm', name: '남자' }, { id: 'f', name: '여자' }];
  const faces = 4, brows = 2;
  const tones = [['밝은 살빛', [1.09, 1.11, 1.13]], ['보통', [1, 1, 1]], ['볕에 탄 살빛', [.87, .82, .77]], ['구릿빛', [.73, .65, .59]], ['갈색', [.55, .46, .41]], ['짙은 갈색', [.38, .31, .28]]].map(([name, rgb]) => ({ name, rgb, color: '#' + [.83, .645, .53].map((v, i) => Math.round(Math.min(1, v * rgb[i]) * 255).toString(16).padStart(2, '0')).join('') }));
  const hairs = [
    { id: 'short1', name: '짧은 머리' }, { id: 'short4', name: '넘긴 머리' }, { id: 'short3', name: '옆 가르마' }, { id: 'short2', name: '더벅머리' }, { id: 'mush', name: '긴 단발' },
    { id: 'bob', name: '단발' }, { id: 'ponytail', name: '묶은 머리' }, { id: 'long', name: '긴 머리' }, { id: 'braid', name: '땋은 머리' }, { id: 'afro', name: '뽀글머리' }, { id: 'none', name: '민머리' }
  ];
  const dyes = c(['검정', '#2b2725'], ['흑갈색', '#43332a'], ['갈색', '#6b4a33'], ['밝은 갈색', '#9a7049'], ['금발', '#d6b372'], ['회색', '#97979b'], ['흰머리', '#e0e0dc'], ['빨강', '#9c3a2c'], ['파랑', '#3f6590'], ['분홍', '#cf7f97']);

  const LISTS = { top: tops, vest: vests, bot: bots, shoe: shoes, glass: glasses, hat: hats };
  const KINDS = Object.keys(LISTS); // 상점에서 파는 것
  const find = (kind, id) => LISTS[kind].find(x => x.id === id);
  const int = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);

  const blank = () => ({ g: 'm', face: 0, tone: 1, brow: 0, hair: 'short1', dye: 0, c: { top: 0, vest: 0, bot: 0, shoe: 0, glass: 0, hat: 0 } });
  // 저장에서 읽은 모습을 바르게 고친다
  function tidy(raw) {
    const s = blank(), r = raw && typeof raw === 'object' ? raw : {}, col = r.c && typeof r.c === 'object' ? r.c : {};
    s.g = r.g === 'f' ? 'f' : 'm';
    s.face = int(r.face, faces); s.tone = 'tone' in r ? int(r.tone, tones.length) : 1; s.brow = int(r.brow, brows); s.dye = int(r.dye, dyes.length);
    s.hair = hairs.some(h => h.id === r.hair) ? r.hair : s.g === 'f' ? 'ponytail' : 'short1';
    for (const k of KINDS) s.c[k] = int(col[k], 99);
    return s;
  }

  // 남에게 보내는 글자: 몸·얼굴·살빛·눈썹 . 머리-색 . 윗옷-색 . 조끼-색 . 바지-색 . 신발-색 . 안경-색 . 모자-색 . 낚싯대
  const encode = (style, use) => [style.g + style.face + style.tone + style.brow, `${style.hair}-${style.dye}`, ...KINDS.map(k => `${use[k]}-${style.c[k] || 0}`), use.rod || ''].join('.');
  function decode(text) {
    const p = typeof text === 'string' && text.length < 160 ? text.split('.') : [];
    if (p.length !== KINDS.length + 3 || !/^[mf]\d{3}$/.test(p[0])) return null;
    const pair = s => { const i = s.lastIndexOf('-'); return [s.slice(0, i), Number(s.slice(i + 1))]; }, [hair, dye] = pair(p[1]), style = tidy({ g: p[0][0], face: +p[0][1], tone: +p[0][2], brow: +p[0][3], hair, dye }), use = {};
    KINDS.forEach((k, i) => { const [id, color] = pair(p[i + 2]); use[k] = find(k, id) ? id : LISTS[k][0].id; style.c[k] = int(color, 99); });
    use.rod = /^[a-z]{1,12}$/.test(p[p.length - 1]) ? p[p.length - 1] : '';
    return { style, use };
  }

  // 모습을 안 보낸 사람은 번호로 정한 차림
  function random(seed) {
    let n = (Math.abs(Math.floor(seed)) || 1) >>> 0;
    const dice = k => { n = (Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return Math.floor(n / 4294967296 * k); }, any = l => l[dice(l.length)];
    dice(9); dice(9);
    const g = dice(2) ? 'f' : 'm', style = tidy({ g, face: dice(4), tone: [0, 1, 1, 1, 2, 2][dice(6)], brow: dice(2), hair: any(g === 'm' ? ['short1', 'short1', 'short4', 'short3', 'short2'] : ['ponytail', 'bob', 'long', 'braid', 'mush']), dye: [0, 0, 0, 1, 1, 2, 3][dice(7)] });
    const use = { top: any(['tee', 'crew', 'shirt', 'polo', 'hoodie', 'field', 'stripe', 'knit']), vest: any(['none', 'none', 'none', 'vest']), bot: any(['jeans', 'jeans', 'slack', 'shorts', 'cargo', 'track']), shoe: any(['sneak', 'run', 'hike', 'slide', 'rubber']), glass: any(['none', 'none', 'none', 'none', 'horn', 'shades']), hat: 'none' };
    for (const k of KINDS) style.c[k] = dice(6);
    return { style, use };
  }

  // 화면에 그릴 때 쓰는 값: 조각 이름과 색
  function dress({ style, use }) {
    const paint = (kind, id) => { const x = find(kind, id), list = x && x.colors; return list ? list[(style.c[kind] || 0) % list.length].color : null; };
    const worn = kind => (use[kind] && use[kind] !== 'none' ? [use[kind], paint(kind, use[kind])] : null);
    // 가슴장화는 장화까지 한 벌이다
    const shoe = use.bot === 'wader' ? ['rubber', '#4d4f4a'] : worn('shoe');
    return { g: style.g, skin: `skin-${style.g}${style.face + 1}`, tone: tones[style.tone].rgb, brow: style.brow, hair: [style.hair === 'none' ? '' : style.hair, dyes[style.dye].color], top: worn('top') || ['tee', '#f3f1ea'], vest: worn('vest'), bot: worn('bot') || ['jeans', '#93b4da'], shoe, glass: worn('glass'), hat: worn('hat'), pole: use.rod || 'bamboo' };
  }

  // 옷장에 보여 주는 작은 사진(assets/people/thumbs.webp)의 차례. 한 줄에 여덟 장
  const THUMBS = [...bodies.flatMap(b => Array.from({ length: faces }, (_, i) => `face:${b.id}${i}`)), ...hairs.map(h => 'hair:' + h.id), ...KINDS.flatMap(k => LISTS[k].filter(x => x.id !== 'none').map(x => `${k}:${x.id}`))];

  const Look = { THUMBS, tops, vests, bots, shoes, glasses, hats, bodies, faces, brows, tones, hairs, dyes, LISTS, KINDS, blank, tidy, encode, decode, random, dress };
  if (typeof module !== 'undefined') module.exports = Look;
  else root.Look = Look;
})(this);
