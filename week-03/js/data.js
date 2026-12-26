// 장소 · 물고기 · 장비 · 업적. 화면과 무관한 자료만 둔다.
(function (root) {
  'use strict';
  // lv: 이 레벨부터 갈 수 있다, pay: 물고기 값 배수, hard: 물고기 힘에 더하는 값, snow: 비가 눈으로 온다
  const places = [
    { id: 'lake', name: '거울 호수', desc: '산에 둘러싸인 잔잔한 물', lv: 1, pay: 1, hard: 0 },
    { id: 'river', name: '여울 강', desc: '단풍 사이로 흐르는 물살', lv: 1, pay: 1.05, hard: .02 },
    { id: 'reservoir', name: '갈대 저수지', desc: '둑과 갈대, 긴 노을', lv: 1, pay: 1.05, hard: .02 },
    { id: 'sea', name: '등대 바다', desc: '파도와 등대, 대물의 바다', lv: 1, pay: 1.15, hard: .05 },
    { id: 'glacier', name: '설산 빙호', desc: '눈과 오로라, 값비싼 찬물 고기', lv: 8, pay: 1.6, hard: .1, snow: true }
  ];

  // 등급: 0 은 고물. str 은 당기는 힘, pool 은 지칠 때까지 버티는 양
  const rarity = [
    { name: '고물', color: '#9aa6a8', price: 4, xp: 0, str: .15, pool: .5 },
    { name: '흔함', color: '#c9d6d2', price: 20, xp: 6, str: .48, pool: 1 },
    { name: '드묾', color: '#6fd39b', price: 48, xp: 9, str: .68, pool: 1.25 },
    { name: '희귀', color: '#5cb0f7', price: 150, xp: 14, str: 1.15, pool: 1.8 },
    { name: '영웅', color: '#c49bf5', price: 460, xp: 28, str: 1.57, pool: 3.1 },
    { name: '전설', color: '#f5bd4f', price: 1800, xp: 75, str: 1.8, pool: 6 }
  ];

  // 크기 등급. min: 그 어종의 가장 작은 것(0)과 큰 것(1) 사이 어디부터인지, mult: 값 배수, chance: 나올 확률
  const grades = [
    { name: '소', min: 0, mult: .7, chance: .2 },
    { name: '중', min: .25, mult: 1, chance: .42 },
    { name: '대', min: .55, mult: 1.4, chance: .28 },
    { name: '월척', min: .8, mult: 2.2, chance: .085 },
    { name: '괴물', min: .97, mult: 4, chance: .015 }
  ];

  // 싸우는 성격. steady: 묵직하게 버팀, dart: 짧고 잦은 방향 바꾸기, dive: 길고 무거운 처박기, jump: 자주 뛰어오름
  const styles = {
    steady: { name: '묵직한 고기', tip: '꾸준히 감으면 지친다' },
    dart: { name: '날쌘 고기', tip: '방향이 자꾸 바뀐다' },
    dive: { name: '파고드는 고기', tip: '길게 처박으니 줄을 내줘라' },
    jump: { name: '뛰는 고기', tip: '뛰어오르면 손을 놓아라' }
  };

  // weight: 같은 등급 안에서 나오는 정도, when: 나오는 시간대, weather: 나오는 날씨, far: 이만큼은 멀리 던져야, lv: 이 레벨부터 나온다
  // art: [모양, 등색, 배색, 지느러미색, 무늬]
  const f = (name, r, minCm, maxCm, weight, style, art, cond) =>
    Object.assign({ name, rarity: r, minCm, maxCm, weight, style, art: { shape: art[0], back: art[1], belly: art[2], fin: art[3], mark: art[4] || 'none' } }, cond);

  const fish = {
    lake: [
      f('붕어', 1, 12, 40, 50, 'steady', ['oval', '#5f6236', '#d9cf98', '#8d7a3c', 'scales']),
      f('블루길', 1, 8, 22, 35, 'dart', ['deep', '#2f5560', '#e3ad5c', '#2d4a55', 'stripes']),
      f('빙어', 1, 7, 15, 25, 'dart', ['slim', '#7f9a9c', '#e9f1ee', '#a7bcb8']),
      f('참붕어', 1, 4, 10, 18, 'dart', ['slim', '#8a8a5e', '#e6e4cc', '#a39c6c', 'band']),
      f('납자루', 1, 5, 11, 16, 'steady', ['deep', '#6f8f8a', '#e9e6da', '#d98a7a', 'band']),
      f('각시붕어', 1, 3, 6, 12, 'dart', ['deep', '#4f7f93', '#f0cf9a', '#e06a4a', 'band'], { when: 'day' }),
      f('치리', 1, 12, 25, 16, 'jump', ['slim', '#7d97a0', '#f2f5f2', '#b5c2c4']),
      f('향어', 2, 30, 70, 18, 'steady', ['oval', '#54482f', '#c8a86a', '#6d5630', 'scales']),
      f('강준치', 2, 35, 80, 14, 'jump', ['slim', '#66798a', '#e6ecee', '#8b9aa6']),
      f('드렁허리', 2, 30, 60, 14, 'dive', ['long', '#6b4a1f', '#d6a64a', '#7a5a2a', 'spots'], { when: 'night' }),
      f('옐로퍼치', 2, 15, 35, 12, 'dart', ['deep', '#8a7a24', '#ecd98a', '#d9802f', 'stripes']),
      f('크래피', 2, 15, 40, 10, 'jump', ['deep', '#4b5a4c', '#dfe3d4', '#59685a', 'spots']),
      f('대농갱이', 2, 20, 45, 10, 'dive', ['catfish', '#5c4f2a', '#cbbd86', '#4f4424'], { when: 'night' }),
      f('백조어', 3, 20, 45, 8, 'jump', ['slim', '#8fa7b8', '#f6f8f8', '#c5d0d6'], { when: 'dusk' }),
      f('초어', 3, 50, 100, 5, 'steady', ['oval', '#56663d', '#cfd2a4', '#69724a', 'scales'], { far: .5 }),
      f('끄리', 3, 20, 45, 7, 'dart', ['slim', '#5d7f86', '#f0e6dc', '#c7694e', 'band'], { lv: 5 }),
      f('월아이', 3, 35, 80, 6, 'steady', ['oval', '#6b6228', '#e9e2b8', '#8a7c34', 'blotch'], { when: 'night' }),
      f('브라운송어', 3, 30, 80, 5, 'jump', ['oval', '#7a5a2c', '#ecd79a', '#a8793c', 'spots']),
      f('무지개송어', 4, 30, 65, 2.5, 'jump', ['oval', '#3f6b57', '#e8e2da', '#6d8b72', 'band'], { weather: 'clear' }),
      f('호수송어', 4, 45, 110, 2, 'dive', ['oval', '#4a5a55', '#d8dcd0', '#c98a5a', 'spots'], { far: 0.5 }),
      f('머스키', 4, 70, 140, 1.8, 'dart', ['slim', '#5f6b3c', '#e5e2bc', '#a2603a', 'stripes'], { weather: 'cloudy' }),
      f('철갑상어', 5, 90, 180, .6, 'dive', ['sturgeon', '#3c4750', '#bfc3bd', '#4a555e', 'plates'], { far: .7 }),
      f('칼루가철갑상어', 5, 180, 380, .6, 'dive', ['sturgeon', '#2b3338', '#d9d6c6', '#39434a', 'plates'], { lv: 10, far: .7 }),
      f('앨리게이터가', 5, 120, 280, 0.5, 'steady', ['sturgeon', '#4d4a30', '#cfc79a', '#5c5838', 'plates'], { far: 0.6 })
    ],
    river: [
      f('피라미', 1, 6, 16, 45, 'dart', ['slim', '#4f7b80', '#e8eee6', '#d98a4e', 'band']),
      f('갈겨니', 1, 8, 18, 30, 'dart', ['slim', '#5b6f3f', '#ead58a', '#c9a13f', 'band']),
      f('모래무지', 1, 8, 20, 25, 'steady', ['slim', '#8a7a57', '#e5dcc2', '#9b8a64', 'spots']),
      f('버들치', 1, 6, 14, 18, 'dart', ['slim', '#6d6a3c', '#e2dcae', '#a89a58', 'band']),
      f('돌고기', 1, 7, 16, 16, 'steady', ['slim', '#5e4c36', '#e6d3a6', '#8a6f48', 'band']),
      f('참마자', 1, 12, 22, 14, 'steady', ['slim', '#7f8d8a', '#eceee6', '#a8b2a6', 'spots']),
      f('꺽지', 2, 12, 28, 20, 'dive', ['deep', '#4a3d2b', '#a8905e', '#5c4a30', 'spots']),
      f('누치', 2, 25, 55, 16, 'steady', ['oval', '#70806e', '#dde2d6', '#8b937a', 'scales']),
      f('은어', 2, 12, 28, 16, 'jump', ['slim', '#61794a', '#e9e6c4', '#d5b546'], { when: 'day' }),
      f('쉬리', 2, 8, 14, 11, 'dart', ['slim', '#2f5f8a', '#f2c25a', '#e88a3a', 'band']),
      f('퉁가리', 2, 8, 14, 9, 'dive', ['catfish', '#a07a2c', '#ecd07c', '#86641f'], { when: 'night' }),
      f('동사리', 2, 10, 18, 9, 'dive', ['oval', '#4a3a28', '#b39a6c', '#5c4932', 'blotch']),
      f('쏘가리', 3, 20, 60, 8, 'dart', ['deep', '#8a6a22', '#e8c66a', '#7a5c1c', 'blotch']),
      f('메기', 3, 30, 100, 7, 'dive', ['catfish', '#2f3328', '#b9b596', '#3b4032'], { when: 'night' }),
      f('어름치', 3, 20, 40, 5, 'steady', ['oval', '#6a7470', '#eef0e6', '#8c948a', 'spots']),
      f('미유기', 3, 15, 35, 5, 'dive', ['catfish', '#3a3a2a', '#b5ab7c', '#45452f'], { when: 'night' }),
      f('곤들매기', 3, 20, 55, 4, 'dart', ['oval', '#3f5a4f', '#e8a070', '#c9603f', 'spots'], { when: 'dawn' }),
      f('산천어', 4, 20, 45, 3, 'jump', ['oval', '#56704f', '#ecd9b4', '#b8743f', 'spots'], { when: 'dawn' }),
      f('연어', 4, 50, 90, 2.5, 'jump', ['tuna', '#4a6372', '#e59a7c', '#5a6d78', 'spots'], { far: .6 }),
      f('열목어', 4, 40, 90, 2.4, 'steady', ['oval', '#6a5a4c', '#e6cfae', '#a2563e', 'spots'], { lv: 6 }),
      f('황복', 4, 25, 45, 2, 'steady', ['deep', '#8a7a2c', '#f7f1d8', '#d9b23c', 'band'], { weather: 'rain' }),
      f('종어', 4, 40, 90, 1.8, 'dive', ['catfish', '#6b6a5a', '#dedac2', '#7c7a66']),
      f('황쏘가리', 5, 30, 60, .7, 'dart', ['deep', '#d99a12', '#ffe28a', '#e2a81c', 'blotch']),
      f('무태장어', 5, 80, 200, .8, 'dive', ['long', '#4a4322', '#cfc38a', '#5a522c', 'blotch'], { lv: 10, when: 'night' }),
      f('왕연어', 5, 80, 150, 0.6, 'jump', ['tuna', '#2f4a44', '#d98a72', '#3f5a52', 'spots'], { far: 0.7 })
    ],
    reservoir: [
      f('떡붕어', 1, 20, 50, 45, 'steady', ['deep', '#68704d', '#dcdcc0', '#7b8058', 'scales']),
      f('살치', 1, 10, 25, 30, 'dart', ['slim', '#8a9ba5', '#f1f4f2', '#b6c2c6']),
      f('동자개', 1, 12, 25, 24, 'dive', ['catfish', '#7a5b1e', '#e0bd58', '#6b4f1a', 'blotch'], { when: 'night' }),
      f('송사리', 1, 2, 4, 10, 'dart', ['slim', '#8a8458', '#eee8c6', '#b8b084']),
      f('버들붕어', 1, 4, 7, 14, 'dart', ['deep', '#3f6a6a', '#d98a5a', '#c9503c', 'stripes']),
      f('미꾸라지', 1, 8, 18, 18, 'dive', ['long', '#6a5326', '#d9bd72', '#7a6232', 'spots']),
      f('납지리', 1, 5, 10, 14, 'steady', ['deep', '#7a9a94', '#efe0d8', '#d97a86', 'band']),
      f('배스', 2, 20, 60, 30, 'jump', ['oval', '#43602f', '#d9dfb0', '#566b38', 'band']),
      f('잉어', 2, 40, 110, 18, 'steady', ['oval', '#5a4a2a', '#cfae63', '#7c5f2e', 'scales']),
      f('틸라피아', 2, 20, 50, 12, 'steady', ['deep', '#5a5f5c', '#d8cfc2', '#a0605a', 'stripes']),
      f('찬넬동자개', 2, 30, 90, 10, 'dive', ['catfish', '#5f6a70', '#e2e6e2', '#6c777c', 'spots']),
      f('장어', 3, 40, 100, 9, 'dive', ['long', '#2e3830', '#d8d2a8', '#3a463c'], { weather: 'rain' }),
      f('가물치', 3, 50, 120, 6, 'jump', ['long', '#2f3a22', '#a8a878', '#3b4a2a', 'blotch']),
      f('피라냐', 3, 15, 35, 5, 'dart', ['deep', '#3c4a50', '#d9482f', '#7c3226', 'spots']),
      f('줄무늬농어', 3, 40, 110, 4.5, 'jump', ['oval', '#566a72', '#eef2ee', '#74868c', 'stripes'], { weather: 'cloudy' }),
      f('비단잉어', 4, 40, 90, 3, 'steady', ['oval', '#e8552d', '#fbf5ec', '#f08a4a', 'patch'], { when: 'day' }),
      f('대왕메기', 4, 80, 150, 2.5, 'dive', ['catfish', '#1f2421', '#8f8c78', '#2a312d', 'spots'], { when: 'night', far: .5 }),
      f('백련어', 4, 60, 120, 2.6, 'jump', ['oval', '#7d8a90', '#eef0ec', '#98a3a6', 'scales'], { lv: 7 }),
      f('아로와나', 4, 50, 100, 2, 'jump', ['long', '#a87f2a', '#f4dc9a', '#c99a3a', 'scales'], { when: 'dusk' }),
      f('레드테일캣피시', 4, 60, 130, 1.8, 'dive', ['catfish', '#2c2a28', '#f3ead2', '#d9502c', 'band'], { far: 0.5 }),
      f('전기뱀장어', 4, 100, 200, 1.6, 'dive', ['long', '#3a3a34', '#d98a3a', '#45443c'], { weather: 'rain' }),
      f('황금잉어', 5, 60, 120, .7, 'steady', ['oval', '#e2a400', '#ffe9a0', '#f3bd1e', 'scales'], { far: .6 }),
      f('민물청어', 5, 90, 180, .7, 'steady', ['oval', '#26302f', '#8f9a8c', '#2f3b3a', 'scales'], { lv: 11, far: .6 }),
      f('피라루쿠', 5, 150, 300, 0.5, 'steady', ['long', '#4a4a3c', '#d97a5a', '#a83c2c', 'scales'], { far: 0.7 })
    ],
    sea: [
      f('전갱이', 1, 15, 35, 40, 'dart', ['slim', '#4e7a83', '#e4ecea', '#c8b060', 'band']),
      f('고등어', 1, 20, 45, 40, 'dart', ['tuna', '#1f5a78', '#e8eef0', '#4a7a8c', 'stripes']),
      f('우럭', 1, 18, 50, 28, 'dive', ['deep', '#2f3438', '#8e8f87', '#3a4044', 'blotch']),
      f('볼락', 1, 12, 30, 24, 'steady', ['deep', '#6a3f2e', '#c9906a', '#7a4a36', 'stripes'], { when: 'night' }),
      f('멸치', 1, 5, 14, 20, 'dart', ['slim', '#4a6a7a', '#eef4f4', '#8aa0a8']),
      f('전어', 1, 15, 28, 18, 'dart', ['deep', '#5a7a80', '#eef0e0', '#c8b866', 'spots']),
      f('학꽁치', 1, 20, 38, 16, 'jump', ['slim', '#4f8a84', '#f2f7f5', '#9cc0ba']),
      f('숭어', 1, 30, 80, 16, 'jump', ['slim', '#6a7a80', '#eceff0', '#8c9a9e', 'scales']),
      f('문절망둑', 1, 10, 25, 16, 'steady', ['oval', '#8a7650', '#e6d8b4', '#9c8860', 'spots']),
      f('광어', 2, 30, 90, 20, 'dive', ['flat', '#6e5c3c', '#b29a6a', '#7d6a46', 'spots']),
      f('농어', 2, 35, 100, 18, 'jump', ['slim', '#3f5c66', '#dfe6e4', '#566f78'], { weather: 'rain' }),
      f('쥐노래미', 2, 20, 50, 10, 'dive', ['oval', '#7a5a34', '#d9bd8a', '#8a683e', 'blotch']),
      f('쥐치', 2, 15, 30, 9, 'steady', ['deep', '#7a7458', '#cfc8a4', '#6a8a8c', 'blotch']),
      f('벵에돔', 2, 20, 50, 9, 'dive', ['deep', '#2c3a3e', '#7a8a8a', '#34444a', 'scales']),
      f('붕장어', 2, 40, 90, 8, 'dive', ['long', '#6a5a40', '#e8dcc0', '#58492f', 'spots'], { when: 'night' }),
      f('갈치', 3, 60, 150, 8, 'steady', ['ribbon', '#b9c6cc', '#f3f7f8', '#cbd6da'], { when: 'night' }),
      f('참돔', 3, 30, 100, 7, 'dive', ['deep', '#d9545a', '#f6c3b8', '#e2737a', 'spots']),
      f('민어', 3, 50, 120, 7, 'dive', ['oval', '#7c6a5c', '#e8ddc8', '#b08f5e', 'scales'], { lv: 6, when: 'dusk' }),
      f('감성돔', 3, 25, 60, 5, 'dive', ['deep', '#4a5256', '#d5d8d4', '#3a4246', 'stripes'], { when: 'dawn' }),
      f('돌돔', 3, 30, 70, 4.5, 'dive', ['deep', '#3a3f42', '#d9dcd6', '#2c3033', 'stripes']),
      f('삼치', 3, 40, 100, 5, 'dart', ['tuna', '#3a6a7c', '#eef2f2', '#54808e', 'spots']),
      f('자주복', 3, 30, 70, 4, 'steady', ['oval', '#3c3a34', '#f6f4ea', '#4a463c', 'blotch']),
      f('방어', 4, 50, 120, 3.5, 'dart', ['tuna', '#2a5766', '#eceae0', '#d8b23c', 'band'], { far: .5 }),
      f('참치', 4, 100, 250, 2, 'steady', ['tuna', '#16314d', '#c9d3da', '#d8b23c'], { far: .7 }),
      f('능성어', 4, 50, 120, 1.6, 'dive', ['deep', '#6a4a34', '#cfae8a', '#7a5a40', 'stripes']),
      f('만새기', 4, 60, 150, 1.8, 'jump', ['slim', '#2a9a6a', '#f2d84a', '#2a7aa0', 'spots'], { weather: 'clear' }),
      f('부시리', 4, 60, 150, 1.8, 'dart', ['tuna', '#2f6a6a', '#eef0e4', '#d9c23c', 'band'], { far: 0.5 }),
      f('다금바리', 4, 50, 130, 1.4, 'dive', ['deep', '#4f3f34', '#b59a7c', '#5c4a3c', 'blotch'], { weather: 'fog' }),
      f('청새치', 5, 180, 320, .7, 'jump', ['sword', '#1b3f86', '#d6e0e8', '#27529f', 'stripes'], { far: .8, weather: 'clear' }),
      f('돗돔', 5, 100, 200, .8, 'dive', ['deep', '#2c2a30', '#7d7a7a', '#3a373f', 'blotch'], { lv: 12, far: .7 }),
      f('돛새치', 5, 150, 300, 0.5, 'jump', ['sword', '#24508a', '#e2e8ea', '#1f3f7c', 'stripes'], { far: 0.7 }),
      f('개복치', 5, 100, 280, 0.5, 'steady', ['deep', '#8a9498', '#d8dedc', '#76828a'], { when: 'day' }),
      f('산갈치', 5, 200, 500, 0.35, 'steady', ['ribbon', '#c4ced4', '#f6fafa', '#e0453c'], { when: 'night' }),
      f('백상아리', 5, 200, 500, 0.35, 'dart', ['tuna', '#5f6c74', '#f4f6f6', '#525e66'], { far: 0.8 })
    ],
    glacier: [
      f('버들개', 1, 6, 15, 42, 'dart', ['slim', '#5c6b4c', '#dfe2cf', '#8d9470']),
      f('둑중개', 1, 7, 17, 28, 'dive', ['oval', '#6b5c45', '#c9bb98', '#7d6c50', 'blotch']),
      f('황어', 1, 18, 45, 30, 'steady', ['slim', '#4f6470', '#e9e2d2', '#c8553e', 'band']),
      f('연준모치', 1, 5, 9, 20, 'dart', ['slim', '#6a7a4c', '#f0d8a8', '#c98a4a', 'band']),
      f('금강모치', 1, 6, 10, 18, 'dart', ['slim', '#8a7a3c', '#f4e6bc', '#e0803c', 'band']),
      f('사루기', 2, 20, 50, 18, 'jump', ['oval', '#5b6a83', '#d9dbe4', '#8a5fa0', 'spots'], { when: 'day' }),
      f('홍송어', 2, 20, 60, 22, 'dart', ['oval', '#3e5a55', '#e79a7a', '#c9583f', 'spots']),
      f('홍연어', 3, 45, 80, 8, 'jump', ['tuna', '#a8322c', '#d9624a', '#4c6a4f']),
      f('모오캐', 3, 35, 110, 9, 'dive', ['long', '#4b4733', '#c6b98a', '#57523a', 'blotch'], { when: 'night' }),
      f('은연어', 3, 45, 90, 6, 'jump', ['tuna', '#5a7480', '#eef0ec', '#78909a', 'spots'], { when: 'dawn' }),
      f('북극곤들매기', 3, 30, 90, 6, 'dart', ['oval', '#3c5a62', '#e8603c', '#d9482c', 'spots']),
      f('강꼬치고기', 4, 60, 130, 3, 'dart', ['slim', '#4a5c38', '#dcd9a8', '#8a6a3c', 'spots'], { far: .5 }),
      f('흰연어', 4, 60, 130, 3.5, 'jump', ['tuna', '#8696a0', '#f7f8f7', '#a9b6bd', 'scales'], { weather: 'rain' }),
      f('넬마', 4, 60, 140, 2, 'jump', ['slim', '#7a8c94', '#f6f8f6', '#98a8ae', 'scales']),
      f('타이멘', 5, 100, 200, .8, 'steady', ['oval', '#5a3f3a', '#c98a6c', '#a33f33', 'spots'], { far: .6 }),
      f('시베리아철갑상어', 5, 100, 220, 0.6, 'dive', ['sturgeon', '#4a4438', '#d6cdb4', '#5a5344', 'plates'], { far: 0.7 })
    ]
  };

  const junk = [
    { name: '낡은 장화', price: 5, weight: 40, shape: 'boot' },
    { name: '빈 깡통', price: 3, weight: 34, shape: 'can' },
    { name: '해초 뭉치', price: 4, weight: 20, shape: 'weed' },
    { name: '보물상자', price: 280, weight: 6, shape: 'chest' }
  ];

  // power: 버티는 힘, cast: 던지는 거리, luck: 귀한 고기가 더 무는 정도(.1 = 10%), forge: [첫, 마지막] 강화 비용
  // haul: 감는 속도 배수, boost: 이벤트처럼 걸리는 배수, tough: 줄이 안 끊어짐
  const rods = [
    { id: 'bamboo', name: '대나무 낚싯대', price: 0, lv: 1, power: 1, cast: 1, luck: 0, forge: [150, 10000], color: '#b48a4a', desc: '처음 쓰는 낚싯대' },
    { id: 'glass', name: '유리섬유 낚싯대', price: 700, lv: 2, power: 1.1, cast: 1.05, luck: .02, forge: [280, 11000], color: '#5f8f6a', desc: '대나무보다 조금 더 질기다' },
    { id: 'carbon', name: '카본 낚싯대', price: 2200, lv: 3, power: 1.25, cast: 1.1, luck: .04, forge: [500, 14000], color: '#2f3b44', desc: '더 질기고 조금 더 멀리' },
    { id: 'hunter', name: '사냥꾼 낚싯대', price: 3200, lv: 4, power: 1.3, cast: 1.2, luck: .04, forge: [900, 14200], color: '#5a6b2f', desc: '짧고 굵어서 힘으로 버틴다' },
    { id: 'swift', name: '번개 낚싯대', price: 4200, lv: 5, power: 1.3, cast: 1.1, luck: .05, haul: 1.35, forge: [1200, 14500], color: '#d8c23a', desc: '줄이 1.35배 빨리 감긴다' },
    { id: 'long', name: '원투 낚싯대', price: 5400, lv: 6, power: 1.4, cast: 1.5, luck: .07, forge: [1600, 15000], color: '#3f6fa8', desc: '누구보다 멀리 던진다' },
    { id: 'pro', name: '프로 낚싯대', price: 8000, lv: 9, power: 1.6, cast: 1.2, luck: .1, forge: [2600, 15500], color: '#1f5f8a', desc: '큰 물고기도 거뜬' },
    { id: 'clover', name: '네잎클로버 낚싯대', price: 13000, lv: 10, power: 1.6, cast: 1.15, luck: .1, boost: { luck: 1.5 }, forge: [4000, 15500], color: '#3f9a4a', desc: '귀한 고기가 1.5배 잘 문다' },
    { id: 'merchant', name: '상인의 낚싯대', price: 17000, lv: 12, power: 1.65, cast: 1.15, luck: .1, boost: { coin: 1.4 }, forge: [5000, 15500], color: '#a8742c', desc: '물고기 값을 1.4배 받는다' },
    { id: 'scholar', name: '학자의 낚싯대', price: 17000, lv: 12, power: 1.65, cast: 1.15, luck: .1, boost: { xp: 1.6 }, forge: [5000, 15500], color: '#7a5fb0', desc: '경험치를 1.6배 받는다' },
    { id: 'crystal', name: '수정 낚싯대', price: 24000, lv: 14, power: 1.8, cast: 1.25, luck: .12, glow: true, boost: { shiny: 3 }, forge: [7000, 16000], color: '#7fd6e8', desc: '반짝이가 3배 자주 보인다' },
    { id: 'legend', name: '용비늘 낚싯대', price: 30000, lv: 18, power: 2.1, cast: 1.35, luck: .2, forge: [10000, 15000], color: '#b8862b', desc: '전설을 끌어올리는 낚싯대' },
    { id: 'abyss', name: '심해 낚싯대', price: 55000, lv: 20, power: 2.3, cast: 1.35, luck: .2, boost: { big: 2 }, forge: [12000, 20000], color: '#1c2f5c', desc: '큰 놈만 골라 문다' },
    { id: 'frost', name: '서리꽃 낚싯대', price: 85000, lv: 22, power: 2.35, cast: 1.35, luck: .22, glow: true, boost: { bite: 1.7 }, forge: [14000, 24000], color: '#9fd8ea', desc: '입질이 1.7배 빨리 온다' },
    { id: 'thunder', name: '천둥 낚싯대', price: 110000, lv: 24, power: 2.5, cast: 1.4, luck: .22, haul: 1.5, glow: true, boost: { xp: 1.5 }, forge: [16000, 28000], color: '#f0d84a', desc: '번개처럼 감기고 경험치 1.5배' },
    { id: 'solar', name: '태양 낚싯대', price: 160000, lv: 26, power: 2.7, cast: 1.4, luck: .25, glow: true, haul: 1.1, boost: { luck: 2, coin: 1.3 }, forge: [20000, 34000], color: '#e8742a', desc: '행운 2배, 물고기 값 1.3배' },
    { id: 'moon', name: '달빛 낚싯대', price: 240000, lv: 28, power: 2.9, cast: 1.45, luck: .28, glow: true, boost: { luck: 2.5, shiny: 3 }, forge: [24000, 44000], color: '#c9d4ff', desc: '행운 2.5배, 반짝이 3배' },
    { id: 'galaxy', name: '은하수 낚싯대', price: 400000, lv: 32, power: 3.2, cast: 1.5, luck: .3, glow: true, haul: 1.2, boost: { luck: 3, big: 2, bite: 1.4, coin: 1.5 }, forge: [30000, 60000], color: '#8a5fe0', desc: '행운 3배, 큰 놈, 빠른 입질, 값 1.5배' },
    { id: 'phoenix', name: '불사조 낚싯대', price: 750000, lv: 36, power: 3.6, cast: 1.55, luck: .35, haul: 1.3, glow: true, boost: { luck: 4, coin: 2, bite: 1.5 }, forge: [45000, 90000], color: '#ff6a2a', desc: '행운 4배, 값 2배, 빠른 입질' },
    { id: 'abysslord', name: '심연의 왕', price: 1600000, lv: 45, power: 4.2, cast: 1.6, luck: .4, haul: 1.4, glow: true, boost: { luck: 6, big: 3, coin: 2.5, xp: 2, shiny: 4 }, forge: [80000, 160000], color: '#3a2a6e', desc: '바다 밑바닥에서 건진 단 하나의 낚싯대' },
    { id: 'admin', name: '관리자의 낚싯대', price: 0, lv: 1, power: 12, cast: 1.6, luck: 1, glow: true, haul: 2.6, adminOnly: true, tough: true, boost: { luck: 20, big: 5, bite: 5, coin: 5, xp: 5 }, color: '#ff3d6e', desc: '줄이 절대 안 끊어진다. 행운 20배, 나머지 5배' }
  ];

  // 부적: 10분 동안 걸리는 배수. 겹쳐 쓸 수 있고, 또 사면 시간이 늘어난다
  const charms = [
    { id: 'luck', name: '행운의 부적', price: 900, color: '#3f9a4a', boost: { luck: 2 }, desc: '10분 동안 귀한 고기 2배' },
    { id: 'bell', name: '입질 방울', price: 500, color: '#d8c23a', boost: { bite: 2 }, desc: '10분 동안 입질이 2배 빨리' },
    { id: 'giant', name: '거인의 추', price: 700, color: '#5c6f8a', boost: { big: 3 }, desc: '10분 동안 큰 물고기가 잘 문다' },
    { id: 'book', name: '낚시 비법서', price: 600, color: '#7a5fb0', boost: { xp: 2 }, desc: '10분 동안 경험치 2배' },
    { id: 'incense', name: '황금 향로', price: 1000, color: '#c9962c', boost: { coin: 2 }, desc: '10분 동안 물고기 값 2배' },
    { id: 'stardust', name: '별가루 병', price: 1500, color: '#5a78d8', boost: { shiny: 4 }, desc: '10분 동안 반짝이 4배' },
    { id: 'storm', name: '폭풍의 부적', price: 4000, color: '#3f7f94', boost: { luck: 2, bite: 2, big: 2 }, desc: '10분 동안 행운·입질·대물 2배' },
    { id: 'dragon', name: '용의 축복', price: 12000, color: '#a82a3a', boost: { luck: 4, coin: 2, xp: 2, shiny: 3 }, desc: '10분 동안 행운 4배, 값·경험치 2배, 반짝이 3배' }
  ];

  // speed: 감는 속도, drag: 한계를 넘은 줄이 버티는 시간
  const reels = [
    { id: 'basic', name: '기본 릴', price: 0, lv: 1, speed: 1, drag: 1, forge: [130, 9000], color: '#8a9399', desc: '느리지만 믿음직한 릴' },
    { id: 'light', name: '경량 스피닝 릴', price: 1000, lv: 2, speed: 1.15, drag: 1.15, forge: [450, 13000], color: '#4f7f8f', desc: '가볍게 돌아가 빨리 감긴다' },
    { id: 'copper', name: '구리 릴', price: 2600, lv: 4, speed: 1.2, drag: 1.25, forge: [900, 14000], color: '#b8713f', desc: '묵직하게 손에 감긴다' },
    { id: 'marine', name: '바다 통릴', price: 5500, lv: 7, speed: 1.3, drag: 1.4, forge: [2300, 15000], color: '#2c4f7c', desc: '드랙이 줄을 지켜 준다' },
    { id: 'turbo', name: '고속 릴', price: 11000, lv: 10, speed: 1.65, drag: 1.15, forge: [4000, 15000], color: '#c93a3a', desc: '버팀은 약해도 누구보다 빨리 감는다' },
    { id: 'anchor', name: '닻줄 릴', price: 14000, lv: 11, speed: 1.3, drag: 2, forge: [5000, 15000], color: '#4a5560', desc: '한계를 넘어도 줄이 끈질기게 버틴다' },
    { id: 'golden', name: '황금 전동 릴', price: 27000, lv: 15, speed: 1.5, drag: 1.7, forge: [9500, 14500], color: '#c99a35', desc: '전설의 힘도 받아 내는 릴' },
    { id: 'titan', name: '티타늄 릴', price: 60000, lv: 20, speed: 1.6, drag: 2.2, forge: [13000, 22000], color: '#a8b8c4', desc: '가볍고 단단한 깊은 바다의 릴' },
    { id: 'comet', name: '혜성 릴', price: 135000, lv: 25, speed: 1.9, drag: 2, forge: [17000, 32000], color: '#4aa8e0', desc: '꼬리를 끌며 줄을 빨아들인다' },
    { id: 'dragon', name: '용의 심장 릴', price: 340000, lv: 32, speed: 2, drag: 2.7, forge: [28000, 60000], color: '#a82a3a', desc: '감을 때마다 맥박이 느껴진다' },
    { id: 'eternal', name: '영원의 릴', price: 950000, lv: 42, speed: 2.4, drag: 3.3, forge: [60000, 120000], color: '#e8dcff', desc: '한 번도 멈춘 적이 없다는 릴' }
  ];

  // wait: 기다림 배수, boost: 등급마다 무는 배수, big: 큰 놈이 물 확률, shiny: 반짝이 배수
  const baits = [
    { id: 'worm', name: '지렁이', price: 0, lv: 1, wait: 1, boost: [1, 1, 1, 1, 1, 1], desc: '무난한 기본 미끼' },
    { id: 'paste', name: '떡밥', price: 300, lv: 1, wait: .65, boost: [1, 1, 1.1, 1, 1, 1], desc: '입질이 훨씬 빨리 온다' },
    { id: 'corn', name: '옥수수', price: 900, lv: 2, wait: .75, boost: [.9, 1, 1.35, 1, 1, 1], desc: '드묾 등급이 좋아한다' },
    { id: 'lure', name: '반짝 루어', price: 2000, lv: 4, wait: .85, boost: [1, .85, 1.5, 1.6, 1.3, 1.2], desc: '드문 고기가 잘 문다' },
    { id: 'shrimp', name: '생새우', price: 4000, lv: 6, wait: .75, boost: [.6, .9, 1.4, 1.5, 1.4, 1.3], big: .35, desc: '큰 놈이 잘 문다' },
    { id: 'squid', name: '오징어 살', price: 7000, lv: 8, wait: .8, boost: [.6, .8, 1.4, 1.7, 1.5, 1.3], big: .2, desc: '냄새로 멀리 있는 고기를 부른다' },
    { id: 'glow', name: '야광 미끼', price: 11000, lv: 10, wait: .55, boost: [.7, .9, 1.3, 1.6, 1.5, 1.5], desc: '밤에도 눈에 띄어 금방 문다' },
    { id: 'gold', name: '황금 미끼', price: 15000, lv: 13, wait: .8, boost: [.5, .7, 1, 2, 2.4, 2.4], big: .15, desc: '영웅·전설을 부른다' },
    { id: 'crab', name: '참게', price: 24000, lv: 16, wait: .85, boost: [.4, .7, 1.2, 2, 2.2, 2], big: .6, desc: '월척만 노리는 사람의 미끼' },
    { id: 'fairy', name: '요정 가루', price: 65000, lv: 22, wait: .7, boost: [.4, .7, 1.2, 2, 2.4, 2.4], shiny: 3, desc: '반짝이가 3배 자주 문다' },
    { id: 'cosmic', name: '별똥별 조각', price: 180000, lv: 30, wait: .5, boost: [.2, .5, 1, 2.6, 3.4, 3.6], big: .4, shiny: 2, desc: '전설이 스스로 찾아온다' }
  ];

  const hats = [
    { id: 'none', name: '모자 없음', price: 0, color: '#3a2c22' },
    { id: 'straw', name: '밀짚모자', price: 200, color: '#d8b968' },
    { id: 'cap', name: '캡 모자', price: 200, color: '#2e6fb0' },
    { id: 'beanie', name: '비니', price: 300, color: '#b8433a' },
    { id: 'bucket', name: '벙거지', price: 500, color: '#7d8a5a' },
    { id: 'fedora', name: '중절모', price: 900, color: '#4a3a30' },
    { id: 'santa', name: '산타 모자', price: 1200, color: '#c9302c' },
    { id: 'cat', name: '고양이 귀', price: 2500, color: '#e8a0b0' },
    { id: 'wizard', name: '마법사 모자', price: 4000, color: '#4a3a8a' },
    { id: 'crown', name: '왕관', price: 6000, color: '#f2c14e' },
    { id: 'viking', name: '뿔 투구', price: 9000, color: '#8a939a' },
    { id: 'halo', name: '천사 고리', price: 25000, color: '#ffe9a0' },
    { id: 'horns', name: '용의 뿔', price: 60000, color: '#a82a3a' }
  ];

  const floats = [
    { id: 'red', name: '빨강 찌', price: 0, color: '#e4483b' },
    { id: 'lime', name: '형광 찌', price: 150, color: '#8fe04a' },
    { id: 'sky', name: '하늘 찌', price: 150, color: '#4ab8ea' },
    { id: 'violet', name: '보라 찌', price: 400, color: '#a77bea' },
    { id: 'gold', name: '금빛 찌', price: 900, color: '#f0b930' },
    { id: 'aurora', name: '오로라 찌', price: 4000, lv: 8, color: '#5ff0c4' },
    { id: 'pearl', name: '진주 찌', price: 8000, lv: 14, color: '#f4ece2' },
    { id: 'comet', name: '혜성 찌', price: 12000, lv: 17, color: '#ff8fc2' },
    { id: 'galaxy', name: '은하 찌', price: 14000, lv: 22, color: '#7d86ff' },
    { id: 'ruby', name: '루비 찌', price: 20000, lv: 24, color: '#ff3a5a' },
    { id: 'emerald', name: '에메랄드 찌', price: 26000, lv: 26, color: '#2adf8a' },
    { id: 'moon', name: '달빛 찌', price: 40000, lv: 30, color: '#dfe6ff' },
    { id: 'sun', name: '태양 찌', price: 60000, lv: 34, color: '#ffb02a' },
    { id: 'abyss', name: '심연 찌', price: 100000, lv: 40, color: '#8a4aff' }
  ];

  const achievements = [
    { id: 'first', name: '첫 손맛', desc: '첫 물고기를 잡았다', reward: 50 },
    { id: 'ten', name: '낚시 입문', desc: '10마리를 잡았다', reward: 100 },
    { id: 'fifty', name: '꾼의 길', desc: '50마리를 잡았다', reward: 300 },
    { id: 'twohundred', name: '강태공', desc: '200마리를 잡았다', reward: 1500 },
    { id: 'fivehundred', name: '물때를 아는 사람', desc: '500마리를 잡았다', reward: 5000 },
    { id: 'thousand', name: '물가의 전설', desc: '1000마리를 잡았다', reward: 12000 },
    { id: 'twothousand', name: '물과 하나', desc: '2000마리를 잡았다', reward: 25000 },
    { id: 'rare', name: '귀한 만남', desc: '희귀 이상을 잡았다', reward: 100 },
    { id: 'legend', name: '전설의 주인', desc: '전설 물고기를 잡았다', reward: 1000 },
    { id: 'legends', name: '전설을 좇는 사람', desc: '전설 물고기를 5종 모았다', reward: 10000 },
    { id: 'meter', name: '1미터 클럽', desc: '100cm 이상을 잡았다', reward: 200 },
    { id: 'big', name: '월척이다', desc: '월척 이상을 낚았다', reward: 150 },
    { id: 'bigs', name: '월척 단골', desc: '월척 이상을 100마리 낚았다', reward: 6000 },
    { id: 'monster', name: '괴물 사냥꾼', desc: '괴물급 크기를 낚았다', reward: 500 },
    { id: 'shiny', name: '반짝이는 행운', desc: '반짝이 물고기를 낚았다', reward: 500 },
    { id: 'shinies', name: '별을 모으는 사람', desc: '반짝이 물고기를 20마리 낚았다', reward: 8000 },
    { id: 'perfect', name: '번개 챔질', desc: '완벽한 챔질 20번', reward: 250 },
    { id: 'perfects', name: '찰나의 손끝', desc: '완벽한 챔질 300번', reward: 6000 },
    { id: 'dodge', name: '줄 다루는 손', desc: '뛰어오르는 고기를 30번 받아넘겼다', reward: 500 },
    { id: 'dodges', name: '물고기와 춤을', desc: '뛰어오르는 고기를 300번 받아넘겼다', reward: 6000 },
    { id: 'owl', name: '밤낚시꾼', desc: '밤에 10마리를 잡았다', reward: 200 },
    { id: 'glacier', name: '눈 덮인 빙호', desc: '설산 빙호에서 물고기를 잡았다', reward: 1000 },
    { id: 'market', name: '어시장 단골', desc: '물고기 100마리를 팔았다', reward: 500 },
    { id: 'markets', name: '어시장 큰손', desc: '물고기 1500마리를 팔았다', reward: 15000 },
    { id: 'forge', name: '손에 익은 장비', desc: '장비 하나를 +5 까지 강화했다', reward: 500 },
    { id: 'master', name: '장인의 도구', desc: '장비 하나를 +10 까지 강화했다', reward: 4000 },
    { id: 'forges', name: '대장간 단골', desc: '강화를 모두 합쳐 40번 했다', reward: 10000 },
    { id: 'levelten', name: '물가의 이름난 손', desc: '레벨 10이 되었다', reward: 1500 },
    { id: 'leveltwenty', name: '바람을 읽는 사람', desc: '레벨 20이 되었다', reward: 6000 },
    { id: 'levelthirty', name: '전설로 남을 낚시꾼', desc: '레벨 30이 되었다', reward: 15000 },
    { id: 'half', name: '도감 수집가', desc: '20종을 모았다', reward: 500 },
    { id: 'forty', name: '걸어 다니는 도감', desc: '40종을 모았다', reward: 3000 },
    { id: 'sixty', name: '물고기 박사', desc: '60종을 모았다', reward: 6000 },
    { id: 'hundred', name: '살아 있는 백과사전', desc: '100종을 모았다', reward: 15000 },
    { id: 'dexlake', name: '호수 박사', desc: '거울 호수 물고기를 모두 모았다', reward: 4000 },
    { id: 'dexriver', name: '강 박사', desc: '여울 강 물고기를 모두 모았다', reward: 4000 },
    { id: 'dexreservoir', name: '저수지 박사', desc: '갈대 저수지 물고기를 모두 모았다', reward: 4000 },
    { id: 'dexsea', name: '바다 박사', desc: '등대 바다 물고기를 모두 모았다', reward: 4000 },
    { id: 'dexglacier', name: '빙호 박사', desc: '설산 빙호 물고기를 모두 모았다', reward: 5000 },
    { id: 'all', name: '도감 완성', desc: '모든 물고기를 모았다', reward: 30000 },
    { id: 'winner', name: '대회 우승', desc: '대어 대회에서 1등', reward: 300 }
  ];

  const MAX_PLUS = 10, BAG_MAX = 24; // 강화 끝 단계, 살림망 칸 수

  const emotes = ['hi', 'laugh', 'party', 'cry', 'good'], emoteNames = ['안녕', '웃음', '축하', '울음', '최고'];

  const all = Object.values(fish).flat();
  const byName = new Map(all.map(k => [k.name, k]));

  // 그 어종 안에서 이 크기가 몇 등급(0~4)인지
  function gradeOf(name, cm) {
    const k = byName.get(name);
    if (!k) return 1;
    const ratio = (cm - k.minCm) / (k.maxCm - k.minCm);
    let g = 0;
    while (g < grades.length - 1 && ratio >= grades[g + 1].min) g++;
    return g;
  }

  const DATA = { places, rarity, grades, styles, fish, all, junk, rods, charms, reels, baits, hats, floats, achievements, emotes, emoteNames, MAX_PLUS, BAG_MAX, kindOf: name => byName.get(name), gradeOf };
  if (typeof module !== 'undefined') module.exports = DATA;
  else root.DATA = DATA;
})(this);
