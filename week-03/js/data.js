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

  // when: 나오는 시간대, weather: 나오는 날씨, far: 이만큼은 세게 던져야 나온다
  // art: [모양, 등색, 배색, 지느러미색, 무늬]
  const f = (name, r, minCm, maxCm, weight, art, cond) =>
    Object.assign({ name, rarity: r, minCm, maxCm, weight, art: { shape: art[0], back: art[1], belly: art[2], fin: art[3], mark: art[4] || 'none' } }, cond);

  const fish = {
    lake: [
      f('붕어', 1, 12, 40, 50, ['oval', '#5f6236', '#d9cf98', '#8d7a3c', 'scales']),
      f('블루길', 1, 8, 22, 35, ['deep', '#2f5560', '#e3ad5c', '#2d4a55', 'stripes']),
      f('빙어', 1, 7, 15, 25, ['slim', '#7f9a9c', '#e9f1ee', '#a7bcb8']),
      f('향어', 2, 30, 70, 18, ['oval', '#54482f', '#c8a86a', '#6d5630', 'scales']),
      f('강준치', 2, 35, 80, 14, ['slim', '#66798a', '#e6ecee', '#8b9aa6']),
      f('드렁허리', 2, 30, 60, 14, ['long', '#6b4a1f', '#d6a64a', '#7a5a2a', 'spots'], { when: 'night' }),
      f('백조어', 3, 20, 45, 8, ['slim', '#8fa7b8', '#f6f8f8', '#c5d0d6'], { when: 'dusk' }),
      f('초어', 3, 50, 100, 5, ['oval', '#56663d', '#cfd2a4', '#69724a', 'scales'], { far: 0.5 }),
      f('무지개송어', 4, 30, 65, 2.5, ['oval', '#3f6b57', '#e8e2da', '#6d8b72', 'band'], { weather: 'clear' }),
      f('철갑상어', 5, 90, 180, 0.6, ['sturgeon', '#3c4750', '#bfc3bd', '#4a555e', 'plates'], { far: 0.7 })
    ],
    river: [
      f('피라미', 1, 6, 16, 45, ['slim', '#4f7b80', '#e8eee6', '#d98a4e', 'band']),
      f('갈겨니', 1, 8, 18, 30, ['slim', '#5b6f3f', '#ead58a', '#c9a13f', 'band']),
      f('모래무지', 1, 8, 20, 25, ['slim', '#8a7a57', '#e5dcc2', '#9b8a64', 'spots']),
      f('꺽지', 2, 12, 28, 20, ['deep', '#4a3d2b', '#a8905e', '#5c4a30', 'spots']),
      f('누치', 2, 25, 55, 16, ['oval', '#70806e', '#dde2d6', '#8b937a', 'scales']),
      f('은어', 2, 12, 28, 16, ['slim', '#61794a', '#e9e6c4', '#d5b546'], { when: 'day' }),
      f('쏘가리', 3, 20, 60, 8, ['deep', '#8a6a22', '#e8c66a', '#7a5c1c', 'blotch']),
      f('메기', 3, 30, 100, 7, ['catfish', '#2f3328', '#b9b596', '#3b4032'], { when: 'night' }),
      f('산천어', 4, 20, 45, 3, ['oval', '#56704f', '#ecd9b4', '#b8743f', 'spots'], { when: 'dawn' }),
      f('연어', 4, 50, 90, 2.5, ['tuna', '#4a6372', '#e59a7c', '#5a6d78', 'spots'], { far: 0.6 }),
      f('황쏘가리', 5, 30, 60, 0.7, ['deep', '#d99a12', '#ffe28a', '#e2a81c', 'blotch'])
    ],
    reservoir: [
      f('떡붕어', 1, 20, 50, 45, ['deep', '#68704d', '#dcdcc0', '#7b8058', 'scales']),
      f('살치', 1, 10, 25, 30, ['slim', '#8a9ba5', '#f1f4f2', '#b6c2c6']),
      f('동자개', 1, 12, 25, 24, ['catfish', '#7a5b1e', '#e0bd58', '#6b4f1a', 'blotch'], { when: 'night' }),
      f('배스', 2, 20, 60, 30, ['oval', '#43602f', '#d9dfb0', '#566b38', 'band']),
      f('잉어', 2, 40, 110, 18, ['oval', '#5a4a2a', '#cfae63', '#7c5f2e', 'scales']),
      f('장어', 3, 40, 100, 9, ['long', '#2e3830', '#d8d2a8', '#3a463c'], { weather: 'rain' }),
      f('가물치', 3, 50, 120, 6, ['long', '#2f3a22', '#a8a878', '#3b4a2a', 'blotch']),
      f('비단잉어', 4, 40, 90, 3, ['oval', '#e8552d', '#fbf5ec', '#f08a4a', 'patch'], { when: 'day' }),
      f('대왕메기', 4, 80, 150, 2.5, ['catfish', '#1f2421', '#8f8c78', '#2a312d', 'spots'], { when: 'night', far: 0.5 }),
      f('황금잉어', 5, 60, 120, 0.7, ['oval', '#e2a400', '#ffe9a0', '#f3bd1e', 'scales'], { far: 0.6 })
    ],
    sea: [
      f('전갱이', 1, 15, 35, 40, ['slim', '#4e7a83', '#e4ecea', '#c8b060', 'band']),
      f('고등어', 1, 20, 45, 40, ['tuna', '#1f5a78', '#e8eef0', '#4a7a8c', 'stripes']),
      f('우럭', 1, 18, 50, 28, ['deep', '#2f3438', '#8e8f87', '#3a4044', 'blotch']),
      f('볼락', 1, 12, 30, 24, ['deep', '#6a3f2e', '#c9906a', '#7a4a36', 'stripes'], { when: 'night' }),
      f('광어', 2, 30, 90, 20, ['flat', '#6e5c3c', '#b29a6a', '#7d6a46', 'spots']),
      f('농어', 2, 35, 100, 18, ['slim', '#3f5c66', '#dfe6e4', '#566f78'], { weather: 'rain' }),
      f('갈치', 3, 60, 150, 8, ['ribbon', '#b9c6cc', '#f3f7f8', '#cbd6da'], { when: 'night' }),
      f('참돔', 3, 30, 100, 7, ['deep', '#d9545a', '#f6c3b8', '#e2737a', 'spots']),
      f('방어', 4, 50, 120, 3.5, ['tuna', '#2a5766', '#eceae0', '#d8b23c', 'band'], { far: 0.5 }),
      f('참치', 4, 100, 250, 2, ['tuna', '#16314d', '#c9d3da', '#d8b23c'], { far: 0.7 }),
      f('청새치', 5, 180, 320, 0.7, ['sword', '#1b3f86', '#d6e0e8', '#27529f', 'stripes'], { far: 0.8, weather: 'clear' })
    ]
  };

  const junk = [
    { name: '낡은 장화', price: 5, weight: 40, shape: 'boot' },
    { name: '빈 깡통', price: 3, weight: 34, shape: 'can' },
    { name: '해초 뭉치', price: 4, weight: 20, shape: 'weed' },
    { name: '보물상자', price: 280, weight: 6, shape: 'chest' }
  ];

  // power: 버티는 힘, reel: 감는 속도, cast: 던지는 거리
  const rods = [
    { id: 'bamboo', name: '대나무 낚싯대', price: 0, power: 1, reel: 1, cast: 1, color: '#b48a4a', desc: '처음 쓰는 낚싯대' },
    { id: 'carbon', name: '카본 낚싯대', price: 600, power: 1.25, reel: 1.15, cast: 1.1, color: '#2f3b44', desc: '더 질기고 조금 더 멀리' },
    { id: 'pro', name: '프로 낚싯대', price: 2600, power: 1.6, reel: 1.3, cast: 1.2, color: '#1f5f8a', desc: '큰 물고기도 거뜬' },
    { id: 'legend', name: '용비늘 낚싯대', price: 9000, power: 2.1, reel: 1.45, cast: 1.35, color: '#b8862b', desc: '전설을 끌어올리는 낚싯대' }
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
    { id: 'all', name: '도감 완성', desc: '모든 물고기를 모았다', reward: 8000 },
    { id: 'winner', name: '대회 우승', desc: '대어 대회에서 1등', reward: 300 }
  ];

  const emotes = ['👋', '😂', '🎉', '😭', '👍'];

  const DATA = { places, rarity, fish, junk, rods, baits, hats, floats, achievements, emotes };
  if (typeof module !== 'undefined') module.exports = DATA;
  else root.DATA = DATA;
})(this);
