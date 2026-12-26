// 장소 · 물고기 · 장비 · 업적. 화면과 무관한 자료만 둔다.
(function (root) {
  'use strict';
  const places = [
    { id: 'lake', name: '거울 호수', desc: '산에 둘러싸인 잔잔한 물' },
    { id: 'river', name: '여울 강', desc: '단풍 사이로 흐르는 물살' },
    { id: 'reservoir', name: '갈대 저수지', desc: '둑과 갈대, 긴 노을' },
    { id: 'sea', name: '등대 바다', desc: '파도와 등대, 대물의 바다' }
  ];

  // 등급: 0 은 고물
  const rarity = [
    { name: '고물', color: '#9aa6a8', price: 4, xp: 0 },
    { name: '흔함', color: '#c9d6d2', price: 20, xp: 10 },
    { name: '드묾', color: '#6fd39b', price: 45, xp: 22 },
    { name: '희귀', color: '#5cb0f7', price: 120, xp: 55 },
    { name: '영웅', color: '#c49bf5', price: 320, xp: 130 },
    { name: '전설', color: '#f5bd4f', price: 1100, xp: 420 }
  ];

  // weight: 같은 등급 안에서 나오는 정도, when: 나오는 시간대, weather: 나오는 날씨, far: 이만큼은 세게 던져야 나온다
  // art: [모양, 등색, 배색, 지느러미색, 무늬]
  const f = (name, r, minCm, maxCm, weight, art, cond) =>
    Object.assign({ name, rarity: r, minCm, maxCm, weight, art: { shape: art[0], back: art[1], belly: art[2], fin: art[3], mark: art[4] || 'none' } }, cond);

  const fish = {
    lake: [
      f('붕어', 1, 12, 40, 50, ['oval', '#5f6236', '#d9cf98', '#8d7a3c', 'scales']),
      f('블루길', 1, 8, 22, 35, ['deep', '#2f5560', '#e3ad5c', '#2d4a55', 'stripes']),
      f('빙어', 1, 7, 15, 25, ['slim', '#7f9a9c', '#e9f1ee', '#a7bcb8']),
      f('참붕어', 1, 4, 10, 18, ['slim', '#8a8a5e', '#e6e4cc', '#a39c6c', 'band']),
      f('납자루', 1, 5, 11, 16, ['deep', '#6f8f8a', '#e9e6da', '#d98a7a', 'band']),
      f('각시붕어', 1, 3, 6, 12, ['deep', '#4f7f93', '#f0cf9a', '#e06a4a', 'band'], { when: 'day' }),
      f('치리', 1, 12, 25, 16, ['slim', '#7d97a0', '#f2f5f2', '#b5c2c4']),
      f('향어', 2, 30, 70, 18, ['oval', '#54482f', '#c8a86a', '#6d5630', 'scales']),
      f('강준치', 2, 35, 80, 14, ['slim', '#66798a', '#e6ecee', '#8b9aa6']),
      f('드렁허리', 2, 30, 60, 14, ['long', '#6b4a1f', '#d6a64a', '#7a5a2a', 'spots'], { when: 'night' }),
      f('옐로퍼치', 2, 15, 35, 12, ['deep', '#8a7a24', '#ecd98a', '#d9802f', 'stripes']),
      f('크래피', 2, 15, 40, 10, ['deep', '#4b5a4c', '#dfe3d4', '#59685a', 'spots']),
      f('대농갱이', 2, 20, 45, 10, ['catfish', '#5c4f2a', '#cbbd86', '#4f4424'], { when: 'night' }),
      f('백조어', 3, 20, 45, 8, ['slim', '#8fa7b8', '#f6f8f8', '#c5d0d6'], { when: 'dusk' }),
      f('초어', 3, 50, 100, 5, ['oval', '#56663d', '#cfd2a4', '#69724a', 'scales'], { far: 0.5 }),
      f('끄리', 3, 20, 45, 7, ['slim', '#5d7f86', '#f0e6dc', '#c7694e', 'band']),
      f('월아이', 3, 35, 80, 6, ['oval', '#6b6228', '#e9e2b8', '#8a7c34', 'blotch'], { when: 'night' }),
      f('브라운송어', 3, 30, 80, 5, ['oval', '#7a5a2c', '#ecd79a', '#a8793c', 'spots']),
      f('무지개송어', 4, 30, 65, 2.5, ['oval', '#3f6b57', '#e8e2da', '#6d8b72', 'band'], { weather: 'clear' }),
      f('호수송어', 4, 45, 110, 2, ['oval', '#4a5a55', '#d8dcd0', '#c98a5a', 'spots'], { far: 0.5 }),
      f('머스키', 4, 70, 140, 1.8, ['slim', '#5f6b3c', '#e5e2bc', '#a2603a', 'stripes'], { weather: 'cloudy' }),
      f('철갑상어', 5, 90, 180, 0.6, ['sturgeon', '#3c4750', '#bfc3bd', '#4a555e', 'plates'], { far: 0.7 }),
      f('칼루가철갑상어', 5, 180, 380, 0.6, ['sturgeon', '#2b3338', '#d9d6c6', '#39434a', 'plates'], { far: 0.7 }),
      f('앨리게이터가', 5, 120, 280, 0.5, ['sturgeon', '#4d4a30', '#cfc79a', '#5c5838', 'plates'], { far: 0.6 })
    ],
    river: [
      f('피라미', 1, 6, 16, 45, ['slim', '#4f7b80', '#e8eee6', '#d98a4e', 'band']),
      f('갈겨니', 1, 8, 18, 30, ['slim', '#5b6f3f', '#ead58a', '#c9a13f', 'band']),
      f('모래무지', 1, 8, 20, 25, ['slim', '#8a7a57', '#e5dcc2', '#9b8a64', 'spots']),
      f('버들치', 1, 6, 14, 18, ['slim', '#6d6a3c', '#e2dcae', '#a89a58', 'band']),
      f('돌고기', 1, 7, 16, 16, ['slim', '#5e4c36', '#e6d3a6', '#8a6f48', 'band']),
      f('참마자', 1, 12, 22, 14, ['slim', '#7f8d8a', '#eceee6', '#a8b2a6', 'spots']),
      f('꺽지', 2, 12, 28, 20, ['deep', '#4a3d2b', '#a8905e', '#5c4a30', 'spots']),
      f('누치', 2, 25, 55, 16, ['oval', '#70806e', '#dde2d6', '#8b937a', 'scales']),
      f('은어', 2, 12, 28, 16, ['slim', '#61794a', '#e9e6c4', '#d5b546'], { when: 'day' }),
      f('쉬리', 2, 8, 14, 11, ['slim', '#2f5f8a', '#f2c25a', '#e88a3a', 'band']),
      f('퉁가리', 2, 8, 14, 9, ['catfish', '#a07a2c', '#ecd07c', '#86641f'], { when: 'night' }),
      f('동사리', 2, 10, 18, 9, ['oval', '#4a3a28', '#b39a6c', '#5c4932', 'blotch']),
      f('쏘가리', 3, 20, 60, 8, ['deep', '#8a6a22', '#e8c66a', '#7a5c1c', 'blotch']),
      f('메기', 3, 30, 100, 7, ['catfish', '#2f3328', '#b9b596', '#3b4032'], { when: 'night' }),
      f('어름치', 3, 20, 40, 5, ['oval', '#6a7470', '#eef0e6', '#8c948a', 'spots']),
      f('미유기', 3, 15, 35, 5, ['catfish', '#3a3a2a', '#b5ab7c', '#45452f'], { when: 'night' }),
      f('곤들매기', 3, 20, 55, 4, ['oval', '#3f5a4f', '#e8a070', '#c9603f', 'spots'], { when: 'dawn' }),
      f('산천어', 4, 20, 45, 3, ['oval', '#56704f', '#ecd9b4', '#b8743f', 'spots'], { when: 'dawn' }),
      f('연어', 4, 50, 90, 2.5, ['tuna', '#4a6372', '#e59a7c', '#5a6d78', 'spots'], { far: 0.6 }),
      f('열목어', 4, 40, 90, 2.4, ['oval', '#6a5a4c', '#e6cfae', '#a2563e', 'spots']),
      f('황복', 4, 25, 45, 2, ['deep', '#8a7a2c', '#f7f1d8', '#d9b23c', 'band'], { weather: 'rain' }),
      f('종어', 4, 40, 90, 1.8, ['catfish', '#6b6a5a', '#dedac2', '#7c7a66']),
      f('황쏘가리', 5, 30, 60, 0.7, ['deep', '#d99a12', '#ffe28a', '#e2a81c', 'blotch']),
      f('무태장어', 5, 80, 200, 0.8, ['long', '#4a4322', '#cfc38a', '#5a522c', 'blotch'], { when: 'night' }),
      f('왕연어', 5, 80, 150, 0.6, ['tuna', '#2f4a44', '#d98a72', '#3f5a52', 'spots'], { far: 0.7 })
    ],
    reservoir: [
      f('떡붕어', 1, 20, 50, 45, ['deep', '#68704d', '#dcdcc0', '#7b8058', 'scales']),
      f('살치', 1, 10, 25, 30, ['slim', '#8a9ba5', '#f1f4f2', '#b6c2c6']),
      f('동자개', 1, 12, 25, 24, ['catfish', '#7a5b1e', '#e0bd58', '#6b4f1a', 'blotch'], { when: 'night' }),
      f('송사리', 1, 2, 4, 10, ['slim', '#8a8458', '#eee8c6', '#b8b084']),
      f('버들붕어', 1, 4, 7, 14, ['deep', '#3f6a6a', '#d98a5a', '#c9503c', 'stripes']),
      f('미꾸라지', 1, 8, 18, 18, ['long', '#6a5326', '#d9bd72', '#7a6232', 'spots']),
      f('납지리', 1, 5, 10, 14, ['deep', '#7a9a94', '#efe0d8', '#d97a86', 'band']),
      f('배스', 2, 20, 60, 30, ['oval', '#43602f', '#d9dfb0', '#566b38', 'band']),
      f('잉어', 2, 40, 110, 18, ['oval', '#5a4a2a', '#cfae63', '#7c5f2e', 'scales']),
      f('틸라피아', 2, 20, 50, 12, ['deep', '#5a5f5c', '#d8cfc2', '#a0605a', 'stripes']),
      f('찬넬동자개', 2, 30, 90, 10, ['catfish', '#5f6a70', '#e2e6e2', '#6c777c', 'spots']),
      f('장어', 3, 40, 100, 9, ['long', '#2e3830', '#d8d2a8', '#3a463c'], { weather: 'rain' }),
      f('가물치', 3, 50, 120, 6, ['long', '#2f3a22', '#a8a878', '#3b4a2a', 'blotch']),
      f('피라냐', 3, 15, 35, 5, ['deep', '#3c4a50', '#d9482f', '#7c3226', 'spots']),
      f('줄무늬농어', 3, 40, 110, 4.5, ['oval', '#566a72', '#eef2ee', '#74868c', 'stripes'], { weather: 'cloudy' }),
      f('비단잉어', 4, 40, 90, 3, ['oval', '#e8552d', '#fbf5ec', '#f08a4a', 'patch'], { when: 'day' }),
      f('대왕메기', 4, 80, 150, 2.5, ['catfish', '#1f2421', '#8f8c78', '#2a312d', 'spots'], { when: 'night', far: 0.5 }),
      f('백련어', 4, 60, 120, 2.6, ['oval', '#7d8a90', '#eef0ec', '#98a3a6', 'scales']),
      f('아로와나', 4, 50, 100, 2, ['long', '#a87f2a', '#f4dc9a', '#c99a3a', 'scales'], { when: 'dusk' }),
      f('레드테일캣피시', 4, 60, 130, 1.8, ['catfish', '#2c2a28', '#f3ead2', '#d9502c', 'band'], { far: 0.5 }),
      f('전기뱀장어', 4, 100, 200, 1.6, ['long', '#3a3a34', '#d98a3a', '#45443c'], { weather: 'rain' }),
      f('황금잉어', 5, 60, 120, 0.7, ['oval', '#e2a400', '#ffe9a0', '#f3bd1e', 'scales'], { far: 0.6 }),
      f('민물청어', 5, 90, 180, 0.7, ['oval', '#26302f', '#8f9a8c', '#2f3b3a', 'scales'], { far: 0.6 }),
      f('피라루쿠', 5, 150, 300, 0.5, ['long', '#4a4a3c', '#d97a5a', '#a83c2c', 'scales'], { far: 0.7 })
    ],
    sea: [
      f('전갱이', 1, 15, 35, 40, ['slim', '#4e7a83', '#e4ecea', '#c8b060', 'band']),
      f('고등어', 1, 20, 45, 40, ['tuna', '#1f5a78', '#e8eef0', '#4a7a8c', 'stripes']),
      f('우럭', 1, 18, 50, 28, ['deep', '#2f3438', '#8e8f87', '#3a4044', 'blotch']),
      f('볼락', 1, 12, 30, 24, ['deep', '#6a3f2e', '#c9906a', '#7a4a36', 'stripes'], { when: 'night' }),
      f('멸치', 1, 5, 14, 20, ['slim', '#4a6a7a', '#eef4f4', '#8aa0a8']),
      f('전어', 1, 15, 28, 18, ['deep', '#5a7a80', '#eef0e0', '#c8b866', 'spots']),
      f('학꽁치', 1, 20, 38, 16, ['slim', '#4f8a84', '#f2f7f5', '#9cc0ba']),
      f('숭어', 1, 30, 80, 16, ['slim', '#6a7a80', '#eceff0', '#8c9a9e', 'scales']),
      f('문절망둑', 1, 10, 25, 16, ['oval', '#8a7650', '#e6d8b4', '#9c8860', 'spots']),
      f('광어', 2, 30, 90, 20, ['flat', '#6e5c3c', '#b29a6a', '#7d6a46', 'spots']),
      f('농어', 2, 35, 100, 18, ['slim', '#3f5c66', '#dfe6e4', '#566f78'], { weather: 'rain' }),
      f('쥐노래미', 2, 20, 50, 10, ['oval', '#7a5a34', '#d9bd8a', '#8a683e', 'blotch']),
      f('쥐치', 2, 15, 30, 9, ['deep', '#7a7458', '#cfc8a4', '#6a8a8c', 'blotch']),
      f('벵에돔', 2, 20, 50, 9, ['deep', '#2c3a3e', '#7a8a8a', '#34444a', 'scales']),
      f('붕장어', 2, 40, 90, 8, ['long', '#6a5a40', '#e8dcc0', '#58492f', 'spots'], { when: 'night' }),
      f('갈치', 3, 60, 150, 8, ['ribbon', '#b9c6cc', '#f3f7f8', '#cbd6da'], { when: 'night' }),
      f('참돔', 3, 30, 100, 7, ['deep', '#d9545a', '#f6c3b8', '#e2737a', 'spots']),
      f('민어', 3, 50, 120, 7, ['oval', '#7c6a5c', '#e8ddc8', '#b08f5e', 'scales'], { when: 'dusk' }),
      f('감성돔', 3, 25, 60, 5, ['deep', '#4a5256', '#d5d8d4', '#3a4246', 'stripes'], { when: 'dawn' }),
      f('돌돔', 3, 30, 70, 4.5, ['deep', '#3a3f42', '#d9dcd6', '#2c3033', 'stripes']),
      f('삼치', 3, 40, 100, 5, ['tuna', '#3a6a7c', '#eef2f2', '#54808e', 'spots']),
      f('자주복', 3, 30, 70, 4, ['oval', '#3c3a34', '#f6f4ea', '#4a463c', 'blotch']),
      f('방어', 4, 50, 120, 3.5, ['tuna', '#2a5766', '#eceae0', '#d8b23c', 'band'], { far: 0.5 }),
      f('참치', 4, 100, 250, 2, ['tuna', '#16314d', '#c9d3da', '#d8b23c'], { far: 0.7 }),
      f('능성어', 4, 50, 120, 1.6, ['deep', '#6a4a34', '#cfae8a', '#7a5a40', 'stripes']),
      f('만새기', 4, 60, 150, 1.8, ['slim', '#2a9a6a', '#f2d84a', '#2a7aa0', 'spots'], { weather: 'clear' }),
      f('부시리', 4, 60, 150, 1.8, ['tuna', '#2f6a6a', '#eef0e4', '#d9c23c', 'band'], { far: 0.5 }),
      f('다금바리', 4, 50, 130, 1.4, ['deep', '#4f3f34', '#b59a7c', '#5c4a3c', 'blotch'], { weather: 'fog' }),
      f('청새치', 5, 180, 320, 0.7, ['sword', '#1b3f86', '#d6e0e8', '#27529f', 'stripes'], { far: 0.8, weather: 'clear' }),
      f('돗돔', 5, 100, 200, 0.8, ['deep', '#2c2a30', '#7d7a7a', '#3a373f', 'blotch'], { far: 0.7 }),
      f('돛새치', 5, 150, 300, 0.5, ['sword', '#24508a', '#e2e8ea', '#1f3f7c', 'stripes'], { far: 0.7 }),
      f('개복치', 5, 100, 280, 0.5, ['deep', '#8a9498', '#d8dedc', '#76828a'], { when: 'day' }),
      f('산갈치', 5, 200, 500, 0.35, ['ribbon', '#c4ced4', '#f6fafa', '#e0453c'], { when: 'night' }),
      f('백상아리', 5, 200, 500, 0.35, ['tuna', '#5f6c74', '#f4f6f6', '#525e66'], { far: 0.8 })
    ]
  };

  const junk = [
    { name: '낡은 장화', price: 5, weight: 40, shape: 'boot' },
    { name: '빈 깡통', price: 3, weight: 34, shape: 'can' },
    { name: '해초 뭉치', price: 4, weight: 20, shape: 'weed' },
    { name: '보물상자', price: 280, weight: 6, shape: 'chest' }
  ];

  // power: 버티는 힘, reel: 감는 속도, cast: 던지는 거리, boost: 이 낚싯대만의 배수(js/boost.js 와 같은 이름)
  // tough: 줄이 안 끊어지고 안 빠진다, adminOnly: 관리자만 쓴다
  const rods = [
    { id: 'bamboo', name: '대나무 낚싯대', price: 0, power: 1, reel: 1, cast: 1, color: '#b48a4a', desc: '처음 쓰는 낚싯대' },
    { id: 'glass', name: '유리섬유 낚싯대', price: 250, power: 1.12, reel: 1.05, cast: 1.05, color: '#5f8f6a', desc: '대나무보다 조금 더 질기다' },
    { id: 'carbon', name: '카본 낚싯대', price: 600, power: 1.25, reel: 1.15, cast: 1.1, color: '#2f3b44', desc: '더 질기고 조금 더 멀리' },
    { id: 'swift', name: '번개 낚싯대', price: 1500, power: 1.25, reel: 1.7, cast: 1.1, color: '#d8c23a', desc: '감는 속도가 아주 빠르다' },
    { id: 'long', name: '원투 낚싯대', price: 1900, power: 1.4, reel: 1.2, cast: 1.5, color: '#3f6fa8', desc: '누구보다 멀리 던진다' },
    { id: 'pro', name: '프로 낚싯대', price: 2600, power: 1.6, reel: 1.3, cast: 1.2, color: '#1f5f8a', desc: '큰 물고기도 거뜬' },
    { id: 'clover', name: '네잎클로버 낚싯대', price: 4500, power: 1.5, reel: 1.25, cast: 1.15, color: '#3f9a4a', boost: { luck: 1.5 }, desc: '귀한 고기가 1.5배 잘 문다' },
    { id: 'merchant', name: '상인의 낚싯대', price: 6000, power: 1.6, reel: 1.3, cast: 1.15, color: '#a8742c', boost: { coin: 1.4 }, desc: '물고기 값을 1.4배 받는다' },
    { id: 'scholar', name: '학자의 낚싯대', price: 6000, power: 1.6, reel: 1.3, cast: 1.15, color: '#7a5fb0', boost: { xp: 1.6 }, desc: '경험치를 1.6배 받는다' },
    { id: 'legend', name: '용비늘 낚싯대', price: 9000, power: 2.1, reel: 1.45, cast: 1.35, color: '#b8862b', desc: '전설을 끌어올리는 낚싯대' },
    { id: 'abyss', name: '심해 낚싯대', price: 18000, power: 2.4, reel: 1.45, cast: 1.35, color: '#1c2f5c', boost: { big: 2 }, desc: '큰 놈만 골라 문다' },
    { id: 'frost', name: '서리꽃 낚싯대', price: 32000, power: 2.4, reel: 1.55, cast: 1.35, color: '#9fd8ea', boost: { bite: 1.7 }, desc: '입질이 1.7배 빨리 온다' },
    { id: 'solar', name: '태양 낚싯대', price: 70000, power: 2.8, reel: 1.65, cast: 1.4, color: '#e8742a', boost: { luck: 2, coin: 1.3 }, desc: '행운 2배, 물고기 값 1.3배' },
    { id: 'galaxy', name: '은하수 낚싯대', price: 200000, power: 3.4, reel: 1.85, cast: 1.5, color: '#8a5fe0', boost: { luck: 3, big: 2, bite: 1.4, coin: 1.5 }, desc: '행운 3배, 큰 놈, 빠른 입질, 값 1.5배' },
    { id: 'admin', name: '관리자의 낚싯대', price: 0, power: 12, reel: 4, cast: 1.6, color: '#ff3d6e', adminOnly: true, tough: true, boost: { luck: 20, big: 5, bite: 5, coin: 5, xp: 5 }, desc: '줄이 절대 안 끊어진다. 행운 20배, 나머지 5배' }
  ];

  // 부적: 10분 동안 걸리는 배수. 겹쳐 쓸 수 있고, 또 사면 시간이 늘어난다
  const charms = [
    { id: 'luck', name: '행운의 부적', price: 900, color: '#3f9a4a', boost: { luck: 2 }, desc: '10분 동안 귀한 고기 2배' },
    { id: 'bell', name: '입질 방울', price: 500, color: '#d8c23a', boost: { bite: 2 }, desc: '10분 동안 입질이 2배 빨리' },
    { id: 'giant', name: '거인의 추', price: 700, color: '#5c6f8a', boost: { big: 3 }, desc: '10분 동안 큰 물고기가 잘 문다' },
    { id: 'book', name: '낚시 비법서', price: 600, color: '#7a5fb0', boost: { xp: 2 }, desc: '10분 동안 경험치 2배' }
  ];

  const baits = [
    { id: 'worm', name: '지렁이', price: 0, wait: 1, boost: [1, 1, 1, 1, 1, 1], desc: '무난한 기본 미끼' },
    { id: 'paste', name: '떡밥', price: 300, wait: 0.6, boost: [1, 1, 1.1, 1, 1, 1], desc: '입질이 훨씬 빨리 온다' },
    { id: 'lure', name: '반짝 루어', price: 1200, wait: 0.9, boost: [1, 0.85, 1.6, 1.6, 1.3, 1.2], desc: '드문 고기가 잘 문다' },
    { id: 'gold', name: '황금 미끼', price: 5000, wait: 0.85, boost: [1, 0.7, 1, 2, 2.5, 2.5], desc: '영웅·전설을 부른다' }
  ];

  const hats = [
    { id: 'none', name: '모자 없음', price: 0, color: '#3a2c22' },
    { id: 'straw', name: '밀짚모자', price: 200, color: '#d8b968' },
    { id: 'cap', name: '캡 모자', price: 200, color: '#2e6fb0' },
    { id: 'beanie', name: '비니', price: 300, color: '#b8433a' },
    { id: 'crown', name: '왕관', price: 6000, color: '#f2c14e' }
  ];

  const floats = [
    { id: 'red', name: '빨강 찌', price: 0, color: '#e4483b' },
    { id: 'lime', name: '형광 찌', price: 150, color: '#8fe04a' },
    { id: 'sky', name: '하늘 찌', price: 150, color: '#4ab8ea' },
    { id: 'gold', name: '금빛 찌', price: 900, color: '#f0b930' }
  ];

  const achievements = [
    { id: 'first', name: '첫 손맛', desc: '첫 물고기를 잡았다', reward: 50 },
    { id: 'ten', name: '낚시 입문', desc: '10마리를 잡았다', reward: 150 },
    { id: 'fifty', name: '꾼의 길', desc: '50마리를 잡았다', reward: 500 },
    { id: 'twohundred', name: '강태공', desc: '200마리를 잡았다', reward: 2000 },
    { id: 'rare', name: '귀한 만남', desc: '희귀 이상을 잡았다', reward: 200 },
    { id: 'legend', name: '전설의 주인', desc: '전설 물고기를 잡았다', reward: 1500 },
    { id: 'meter', name: '1미터 클럽', desc: '100cm 이상을 잡았다', reward: 400 },
    { id: 'perfect', name: '번개 챔질', desc: '완벽한 챔질 20번', reward: 500 },
    { id: 'owl', name: '밤낚시꾼', desc: '밤에 10마리를 잡았다', reward: 400 },
    { id: 'half', name: '도감 수집가', desc: '20종을 모았다', reward: 1000 },
    { id: 'sixty', name: '물고기 박사', desc: '60종을 모았다', reward: 4000 },
    { id: 'all', name: '도감 완성', desc: '모든 물고기를 모았다', reward: 20000 },
    { id: 'winner', name: '대회 우승', desc: '대어 대회에서 1등', reward: 300 }
  ];

  const emotes = ['👋', '😂', '🎉', '😭', '👍'];

  const DATA = { places, rarity, fish, junk, rods, charms, baits, hats, floats, achievements, emotes };
  if (typeof module !== 'undefined') module.exports = DATA;
  else root.DATA = DATA;
})(this);
