// 장소 · 물고기 · 장비 · 업적. 화면과 무관한 자료만 둔다.
(function (root) {
  'use strict';
  // lv: 이 레벨부터 갈 수 있다, pay: 물고기 값 배수, hard: 물고기 힘에 더하는 값, snow: 비가 눈으로 온다
  const places = [
    { id: 'lake', name: '거울 호수', desc: '처음이면 여기부터', lv: 1, pay: 1, hard: 0 },
    { id: 'river', name: '여울 강', desc: '물살이 있어서 조금 어렵다', lv: 1, pay: 1.05, hard: .02 },
    { id: 'reservoir', name: '갈대 저수지', desc: '값을 조금 더 쳐 준다', lv: 1, pay: 1.05, hard: .02 },
    { id: 'sea', name: '등대 바다', desc: '어종이 제일 많다', lv: 1, pay: 1.15, hard: .05 },
    { id: 'blossom', name: '벚꽃 연못', desc: '꽃잎 아래 비단잉어가 논다', lv: 5, pay: 1.25, hard: .06 },
    { id: 'glacier', name: '설산 빙호', desc: '비싼 대신 고기가 힘이 세다', lv: 8, pay: 1.6, hard: .1, snow: true },
    { id: 'reef', name: '산호섬', desc: '알록달록한 열대어가 산다', lv: 12, pay: 1.7, hard: .12 },
    { id: 'oasis', name: '사막 오아시스', desc: '모래 언덕 사이에 숨은 샘이다', lv: 15, pay: 1.8, hard: .13 },
    { id: 'volcano', name: '화산 호수', desc: '용암 옆이라 고기가 사납다', lv: 18, pay: 1.9, hard: .15 },
    { id: 'swamp', name: '반딧불 늪', desc: '탁한 물에 큰 놈이 숨어 있다', lv: 24, pay: 2.05, hard: .17 },
    { id: 'cave', name: '수정 동굴', desc: '깊은 데 사는 고기가 많다', lv: 30, pay: 2.3, hard: .2 },
    { id: 'temple', name: '물에 잠긴 신전', desc: '기둥 사이로 옛날 고기가 다닌다', lv: 36, pay: 2.6, hard: .22 },
    { id: 'wreck', name: '난파선 바다', desc: '크라켄을 봤다는 사람이 있다', lv: 42, pay: 2.95, hard: .25 },
    { id: 'cloud', name: '구름 위 호수', desc: '하늘에 떠 있다. 제일 비싸다', lv: 50, pay: 3.4, hard: .28 }
  ];

  // 돌연변이: 색이 통째로 다르다. 드문 것부터 뽑는다. art 는 [등색, 배색, 지느러미색], glow 는 스스로 내는 빛
  const muts = [
    { id: 'galaxy', name: '은하', mult: 20, chance: 1 / 2000, color: '#9c7bff', art: ['#1c1450', '#6a3cb0', '#3a5ce0'], glow: '#2a1460', tip: '몸속에 별이 떠 있다' },
    { id: 'rainbow', name: '무지개', mult: 25, chance: 1 / 2500, color: '#ff8fc8', art: ['#e0559a', '#8fe3ff', '#ffc94a'], glow: '#4a3048', tip: '몸에 무지개가 흐른다' },
    { id: 'crystal', name: '수정', mult: 12, chance: 1 / 900, color: '#8fdcff', art: ['#6cc3ea', '#eafaff', '#a9d8ff'], glow: '#1d5270', tip: '비늘이 유리처럼 비친다' },
    { id: 'aurora', name: '오로라', mult: 10, chance: 1 / 700, color: '#5cf0c0', art: ['#14606c', '#8affd0', '#8a5cf0'], glow: '#0c4a48', tip: '초록빛과 보랏빛이 몸을 타고 흐른다' },
    { id: 'gold', name: '황금', mult: 8, chance: 1 / 500, color: '#ffc93c', art: ['#d18a00', '#ffe894', '#ffb31f'], glow: '#4d3000', tip: '온몸이 금빛이다' },
    { id: 'lava', name: '용암', mult: 6, chance: 1 / 400, color: '#ff7a3c', art: ['#1e1210', '#5a1c10', '#a82c10'], glow: '#3c0c02', tip: '갈라진 비늘 사이로 용암이 비친다' },
    { id: 'ghost', name: '유령', mult: 5, chance: 1 / 320, color: '#b9c8ff', art: ['#a8b8e6', '#eef2ff', '#c6d2f8'], glow: '#30406e', tip: '뒤가 비쳐 보인다' },
    { id: 'neon', name: '형광', mult: 4, chance: 1 / 250, color: '#3df0b0', art: ['#00c98d', '#d6ff5c', '#ff4fc3'], glow: '#0a6b4c', tip: '어두운 데서 빛난다' },
    { id: 'candy', name: '솜사탕', mult: 3, chance: 1 / 200, color: '#ff9ed2', art: ['#ff8ec4', '#d4f0ff', '#8ad4ff'], glow: '#3c1c30', tip: '분홍과 하늘색이 달콤하게 섞였다' },
    { id: 'zombie', name: '좀비', mult: 3, chance: 1 / 200, color: '#8fc06a', art: ['#4c6440', '#a8b484', '#5c3c4c'], glow: '#0c1808', tip: '꿰맨 자국이 있다. 그래도 잘 문다' },
    { id: 'dark', name: '흑화', mult: 2.5, chance: 1 / 200, color: '#8b7fae', art: ['#17141f', '#3a3348', '#241d33'], glow: '#0c0618', tip: '속까지 새까맣다' },
    { id: 'albino', name: '알비노', mult: 2.5, chance: 1 / 200, color: '#ffb9b0', art: ['#efe2da', '#fffaf5', '#f5b3a8'], glow: '#1c1210', tip: '하얗고 눈이 붉다' }
  ];
  const mutOf = id => muts.find(m => m.id === id);
  // 돌연변이의 색을 입힌 몸. base 는 원래 몸(모양을 고를 때 쓴다)
  function paint(art, id) {
    const m = mutOf(id);
    return m ? { ...art, back: m.art[0], belly: m.art[1], fin: m.art[2], mut: m.id, glow: m.glow, base: art } : art;
  }

  // 특성: 생김새는 같지만 싸움과 값이 다르다. str 은 당기는 힘 배수, style 은 싸우는 성격을 바꾼다
  const traits = [
    { id: 'treasure', name: '보물 삼킨', mult: 2.2, str: 1.05, xp: 1, chance: .01, tip: '배 속에 보석이 들어 있다' },
    { id: 'twin', name: '쌍둥이', mult: 1.9, str: 1.2, xp: 1.6, chance: .015, tip: '두 마리가 한 바늘에 물렸다' },
    { id: 'fierce', name: '사나운', mult: 1.6, str: 1.28, xp: 1.5, chance: .02, tip: '제일 세게 당긴다. 그만큼 비싸다' },
    { id: 'lively', name: '팔팔한', mult: 1.3, str: 1.04, xp: 1.2, chance: .025, style: 'jump', tip: '어떤 고기든 자꾸 뛰어오른다' },
    { id: 'sly', name: '약삭빠른', mult: 1.3, str: 1.04, xp: 1.3, chance: .025, style: 'dart', tip: '방향을 자꾸 바꾼다' },
    { id: 'sleepy', name: '졸린', mult: .95, str: .72, xp: .8, chance: .02, style: 'steady', tip: '자다가 물었다. 거의 안 버틴다' },
    { id: 'fancy', name: '고운', mult: 1.5, str: 1, xp: 1, chance: .03, tip: '무늬가 고와서 비싸게 팔린다' },
    { id: 'wise', name: '노련한', mult: 1.25, str: 1.1, xp: 2, chance: .03, tip: '잘 버틴다. 경험치를 두 배 준다' },
    { id: 'roe', name: '알밴', mult: 1.35, str: 1, xp: 1, chance: .04, tip: '알이 꽉 차서 값이 더 나간다' },
    { id: 'strong', name: '힘센', mult: 1.35, str: 1.18, xp: 1.3, chance: .05, tip: '세게 당기지만 값이 더 나간다' },
    { id: 'plump', name: '통통한', mult: 1.2, str: 1.06, xp: 1, chance: .05, tip: '살이 올라 묵직하다' },
    { id: 'gentle', name: '순한', mult: .85, str: .85, xp: 1, chance: .04, tip: '금방 끌려온다. 값은 조금 덜하다' }
  ];
  const traitOf = id => traits.find(t => t.id === id);
  // 화면에 부르는 이름: 힘센 황금 붕어
  const title = fish => [fish.shiny && '반짝이', fish.trait && (traitOf(fish.trait) || {}).name, fish.mut && (mutOf(fish.mut) || {}).name, fish.name].filter(Boolean).join(' ');

  // 등급: 0 은 고물, 6 은 전설 속 괴물. str 은 당기는 힘, pool 은 지칠 때까지 버티는 양
  const rarity = [
    { name: '고물', color: '#9aa6a8', price: 4, xp: 0, str: .15, pool: .5 },
    { name: '흔함', color: '#c9d6d2', price: 20, xp: 6, str: .48, pool: 1 },
    { name: '드묾', color: '#6fd39b', price: 48, xp: 9, str: .68, pool: 1.25 },
    { name: '희귀', color: '#5cb0f7', price: 150, xp: 14, str: 1.15, pool: 1.8 },
    { name: '영웅', color: '#c49bf5', price: 460, xp: 28, str: 1.57, pool: 3.1 },
    { name: '전설', color: '#f5bd4f', price: 1800, xp: 75, str: 1.8, pool: 6 },
    { name: '신화', color: '#ff6f61', price: 7500, xp: 240, str: 2.05, pool: 8 }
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
    dive: { name: '파고드는 고기', tip: '밑으로 처박으면 줄을 풀어라' },
    jump: { name: '뛰는 고기', tip: '뛰어오르면 손을 놓아라' }
  };

  // weight: 같은 등급 안에서 나오는 정도, when: 나오는 시간대, weather: 나오는 날씨, far: 이만큼은 멀리 던져야, lv: 이 레벨부터 나온다
  // art: [모양, 등색, 배색, 지느러미색, 무늬]. 물고기가 아닌 모양: squid 오징어, octopus 문어, serpent 바다뱀, turtle 거북, whale 고래, jelly 해파리, ray 가오리. 끝에 tusk(뿔), heads(머리 셋)를 더할 수 있다
  const f = (name, r, minCm, maxCm, weight, style, art, cond) =>
    Object.assign({ name, rarity: r, minCm, maxCm, weight, style, art: { shape: art[0], back: art[1], belly: art[2], fin: art[3], mark: art[4] || 'none', ...(art[5] && { extra: art[5] }) } }, cond);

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
      f('앨리게이터가', 5, 120, 280, 0.5, 'steady', ['sturgeon', '#4d4a30', '#cfc79a', '#5c5838', 'plates'], { far: 0.6 }),
      f('중고기', 1, 8, 16, 15, 'steady', ['slim', '#6b5a3a', '#e3cf9a', '#b8793e', 'blotch']),
      f('몰개', 1, 7, 14, 15, 'dart', ['slim', '#74887c', '#eef0dc', '#a9b48e', 'band']),
      f('보우핀', 3, 40, 90, 5, 'dive', ['long', '#4f5a36', '#c9c48c', '#3f7a4c', 'blotch'], { weather: 'rain' }),
      f('황금송어', 5, 35, 75, .55, 'jump', ['oval', '#c98a1c', '#ffd98a', '#e2582c', 'spots'], { when: 'dawn' }),
      f('은붕어', 1, 10, 30, 16, 'steady', ['oval', '#8a948c', '#f0f2ea', '#a4aca0', 'scales']),
      f('호랑무늬송어', 3, 30, 70, 5, 'jump', ['oval', '#6a5a24', '#f0d890', '#c87a3c', 'stripes'], { when: 'dawn' }),
      f('가죽잉어', 4, 40, 95, 1.8, 'steady', ['oval', '#7aa0a4', '#eef8f6', '#9cc0c0', 'scales'], { weather: 'fog' }),
      f('산천붕어', 1, 10, 32, 14, 'steady', ['oval', '#4a5c4a', '#cfd4b0', '#6f7a4a', 'scales'], { when: 'dawn' }),
      f('마블송어', 4, 40, 100, 1.8, 'dive', ['oval', '#5a4a2c', '#e6dcb4', '#b0803c', 'blotch'], { when: 'dusk' }),
      f('네시', 6, 600, 1500, 1, 'dive', ['serpent', '#2f4a48', '#a8b8a0', '#3c5c56', 'blotch'], { lv: 20, far: .7, weather: 'fog' })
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
      f('왕연어', 5, 80, 150, 0.6, 'jump', ['tuna', '#2f4a44', '#d98a72', '#3f5a52', 'spots'], { far: 0.7 }),
      f('배가사리', 1, 7, 14, 15, 'steady', ['slim', '#5a6a4a', '#e0dcb4', '#c97a5a', 'spots']),
      f('꾸구리', 2, 7, 13, 9, 'dive', ['slim', '#8a5a2c', '#ecc98a', '#a06a34', 'stripes'], { when: 'night' }),
      f('감돌고기', 3, 7, 14, 5, 'dart', ['slim', '#2c2a2a', '#d9b98a', '#1f1c1c', 'band'], { weather: 'cloudy' }),
      f('골리앗타이거피시', 5, 70, 150, .5, 'dart', ['oval', '#5a6a6c', '#e9ece6', '#c8432c', 'scales'], { weather: 'cloudy' }),
      f('줄납자루', 1, 5, 11, 16, 'dart', ['deep', '#4c8a80', '#f0e4dc', '#e07a6a', 'band']),
      f('북방쏘가리', 3, 30, 70, 5, 'dive', ['oval', '#6a5a34', '#e8dcb0', '#84703f', 'blotch'], { when: 'dusk' }),
      f('대서양연어', 4, 50, 105, 1.8, 'jump', ['tuna', '#3c4c74', '#f0f2fa', '#5a6c98', 'spots'], { when: 'night' }),
      f('새코미꾸리', 1, 8, 18, 14, 'dive', ['long', '#7a5c3a', '#e8cf9c', '#c86a3c', 'blotch']),
      f('도라도', 4, 50, 120, 1.8, 'jump', ['oval', '#c98a1c', '#ffe28a', '#e2582c', 'scales'], { when: 'day' }),
      f('교룡', 6, 700, 1800, 1, 'jump', ['serpent', '#2c6a5c', '#d8e8b8', '#d8a83c', 'scales'], { lv: 20, far: .7, weather: 'rain' })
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
      f('피라루쿠', 5, 150, 300, 0.5, 'steady', ['long', '#4a4a3c', '#d97a5a', '#a83c2c', 'scales'], { far: 0.7 }),
      f('왜몰개', 1, 4, 7, 14, 'dart', ['slim', '#8aa06a', '#f2f0cc', '#d0b85a', 'band']),
      f('얼룩동사리', 2, 10, 20, 9, 'dive', ['oval', '#5a4630', '#c9ac78', '#6b5438', 'blotch']),
      f('블루캣피시', 3, 60, 140, 5, 'dive', ['catfish', '#4a6a86', '#e4ecf0', '#5a7c96']),
      f('메콩대왕메기', 5, 150, 300, .5, 'dive', ['catfish', '#6a7278', '#eceae2', '#7c858a'], { weather: 'rain' }),
      f('붉은납자루', 1, 5, 10, 16, 'dart', ['deep', '#a85a4a', '#f8e4d8', '#e2503c', 'band']),
      f('대두어', 3, 40, 90, 5, 'steady', ['oval', '#4a6a3c', '#d8e0b0', '#7a4c78', 'scales'], { when: 'day' }),
      f('타이거머스키', 4, 70, 140, 1.8, 'dart', ['slim', '#6a7044', '#ece8c0', '#a86a34', 'stripes'], { weather: 'cloudy' }),
      f('밀어', 1, 4, 10, 16, 'dive', ['oval', '#7a6a4c', '#e0d4b4', '#c87a4c', 'blotch']),
      f('기바통돔', 3, 25, 55, 5, 'steady', ['deep', '#5c6a3c', '#e4d89a', '#c8923c', 'stripes'], { when: 'dusk' }),
      f('나마즈', 6, 500, 1400, 1, 'dive', ['catfish', '#2c2a34', '#a89a7c', '#4a4454', 'blotch'], { lv: 22, far: .7, when: 'night' })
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
      f('백상아리', 5, 200, 500, 0.35, 'dart', ['tuna', '#5f6c74', '#f4f6f6', '#525e66'], { far: 0.8 }),
      f('도루묵', 1, 12, 26, 16, 'steady', ['slim', '#8a7a5a', '#f0ead2', '#a8946a', 'spots']),
      f('독가시치', 2, 20, 45, 9, 'dart', ['deep', '#5a5a34', '#c9c48a', '#6c6a3c', 'spots'], { when: 'day' }),
      f('대구', 3, 40, 110, 5, 'dive', ['oval', '#7a6a48', '#efe8d0', '#8c7a54', 'blotch'], { weather: 'cloudy' }),
      f('귀상어', 5, 180, 400, .4, 'dart', ['tuna', '#7a7264', '#f0ece0', '#6a6254'], { when: 'dusk' }),
      f('보리멸', 1, 12, 28, 18, 'dart', ['slim', '#c0a878', '#fbf4e0', '#d4c090']),
      f('달고기', 3, 25, 60, 5, 'steady', ['deep', '#8a7a44', '#e8dca8', '#6c5e34', 'spots'], { weather: 'fog' }),
      f('황새치', 5, 200, 420, .4, 'jump', ['sword', '#4c4644', '#d8d4cc', '#3a3634'], { far: .8 }),
      f('쏨뱅이', 1, 10, 28, 16, 'dive', ['deep', '#a8442c', '#f2d0b0', '#c8603c', 'blotch']),
      f('살오징어', 2, 15, 35, 14, 'dart', ['squid', '#b8604c', '#f6dcd0', '#d88a74', 'spots'], { when: 'night' }),
      f('참문어', 3, 40, 110, 6, 'dive', ['octopus', '#a8482c', '#f0c8a8', '#8a3420', 'spots']),
      f('푸른바다거북', 4, 70, 140, 1.8, 'steady', ['turtle', '#4a6a3c', '#e8dcac', '#6a8a5c', 'plates'], { weather: 'clear' }),
      f('시서펜트', 6, 900, 2600, 1, 'dart', ['serpent', '#1c4a6a', '#a8d8d0', '#2c7a8a', 'stripes'], { lv: 24, far: .7 })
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
      f('시베리아철갑상어', 5, 100, 220, 0.6, 'dive', ['sturgeon', '#4a4438', '#d6cdb4', '#5a5344', 'plates'], { far: 0.7 }),
      f('은빙어', 1, 8, 18, 18, 'dart', ['slim', '#9ab4c2', '#f8fbfc', '#c3d6de']),
      f('북극대구', 2, 18, 40, 14, 'dive', ['oval', '#6a6656', '#ddd9c6', '#7c7866', 'spots']),
      f('곱사연어', 3, 40, 75, 7, 'jump', ['tuna', '#6a7a6a', '#f0d8d0', '#8a8f80', 'spots'], { when: 'day' }),
      f('돌리바든', 4, 40, 95, 2.4, 'dart', ['oval', '#4a6a72', '#f0c8a0', '#e0603c', 'spots'], { when: 'dusk' }),
      f('그린란드상어', 5, 200, 550, .4, 'steady', ['tuna', '#4c5450', '#8a928c', '#3f4744', 'blotch'], { when: 'night' }),
      f('얼음망둑', 1, 6, 15, 18, 'dive', ['oval', '#6a94a8', '#e4f4f8', '#88b0c0', 'blotch']),
      f('눈꽃송어', 3, 30, 75, 6, 'jump', ['oval', '#94b4c8', '#fafdff', '#b8d0de', 'spots'], { weather: 'rain' }),
      f('스틸헤드', 4, 60, 120, 1.9, 'jump', ['tuna', '#2c7a6c', '#c8f4e0', '#7a5ac8', 'scales'], { when: 'night' }),
      f('유리해파리', 1, 8, 24, 16, 'steady', ['jelly', '#9cc8e0', '#f0faff', '#c0e0f0']),
      f('일각고래', 5, 300, 520, .5, 'dive', ['whale', '#8a98a4', '#f0f4f4', '#6c7a86', 'spots', 'tusk'], { far: .7 }),
      f('이쿠투르소', 6, 800, 2200, 1, 'dive', ['octopus', '#2c5a7a', '#c8e8f4', '#1c3c5a', 'spots'], { lv: 26, far: .7, when: 'night' })
    ],
    reef: [
      f('흰동가리', 1, 6, 12, 40, 'dart', ['deep', '#f07a1c', '#fff3e4', '#2a1c14', 'patch']),
      f('파랑돔', 1, 5, 9, 34, 'dart', ['deep', '#1c5fe0', '#6fc0ff', '#f2c51c']),
      f('노랑자리돔', 1, 6, 13, 28, 'dart', ['deep', '#e8b800', '#fff08a', '#f5cf2c']),
      f('줄도화돔', 1, 7, 14, 26, 'steady', ['oval', '#d98a6a', '#ffe6d8', '#e8a08a', 'band']),
      f('나비고기', 1, 10, 20, 24, 'dart', ['deep', '#f0c81c', '#fffbe0', '#2c2a24', 'stripes']),
      f('청줄청소놀래기', 1, 6, 13, 18, 'dart', ['slim', '#2456c8', '#e8f6ff', '#1a2a4c', 'band']),
      f('용치놀래기', 1, 12, 28, 18, 'dart', ['slim', '#3c8a5a', '#f2b08a', '#d85a5a', 'band']),
      f('깃대돔', 2, 14, 25, 16, 'steady', ['deep', '#26221c', '#fff2b0', '#e8d24a', 'stripes']),
      f('남양쥐돔', 2, 15, 31, 15, 'dart', ['deep', '#1a3fc0', '#3a6ce0', '#f7cf1c', 'patch']),
      f('거북복', 2, 12, 40, 12, 'steady', ['deep', '#d9b81c', '#fff0a0', '#c8a010', 'spots']),
      f('파랑비늘돔', 2, 30, 70, 13, 'dive', ['oval', '#1c9a9a', '#7fe0c8', '#f07aa8', 'scales']),
      f('가시복', 3, 18, 50, 7, 'steady', ['deep', '#8a6a3c', '#fff6e0', '#a8844c', 'spots']),
      f('쏠배감펭', 3, 18, 38, 6, 'steady', ['deep', '#a83a2c', '#f6dcc8', '#c8553c', 'stripes'], { when: 'night' }),
      f('곰치', 3, 60, 150, 6, 'dive', ['long', '#6a5220', '#e2c46a', '#54421c', 'blotch'], { when: 'night' }),
      f('골든트레발리', 3, 40, 100, 5, 'dart', ['deep', '#c8a81c', '#fff2a8', '#e6c62c', 'stripes'], { when: 'day' }),
      f('바라쿠다', 4, 70, 160, 3, 'dart', ['slim', '#4a6470', '#eef4f4', '#3c525c', 'stripes'], { far: .5 }),
      f('무명갈전갱이', 4, 70, 165, 2.4, 'dive', ['deep', '#5a6a70', '#e2e8e6', '#46545a', 'spots']),
      f('나폴레옹피시', 4, 90, 220, 2, 'steady', ['deep', '#1f8a86', '#8fd8b0', '#2c6cb0', 'scales'], { weather: 'clear' }),
      f('흑기흉상어', 4, 90, 180, 1.8, 'dart', ['tuna', '#8a7e6a', '#f6f2e6', '#2a2622'], { weather: 'cloudy' }),
      f('대왕쥐가오리', 5, 250, 600, .6, 'steady', ['ray', '#1e2a38', '#5a6c80', '#16202c']),
      f('붉평치', 5, 90, 190, .6, 'steady', ['deep', '#4a5aa8', '#f4a48a', '#e2321c', 'spots'], { when: 'dawn' }),
      f('고래상어', 5, 400, 900, .35, 'steady', ['tuna', '#34506a', '#e8eef0', '#2c445a', 'spots'], { far: .8 }),
      f('만다린피시', 1, 4, 8, 18, 'dart', ['oval', '#1c5cd0', '#f08a2c', '#2ca88a', 'stripes']),
      f('유니콘피시', 3, 30, 70, 5, 'steady', ['deep', '#5a7488', '#c8d8e0', '#3c8ac0'], { when: 'day' }),
      f('푸른고리문어', 3, 10, 20, 5, 'dart', ['octopus', '#c8a03c', '#fff0c0', '#2c6ae0', 'spots'], { when: 'dusk' }),
      f('상자해파리', 2, 15, 40, 12, 'steady', ['jelly', '#5cb0d8', '#e8fbff', '#8ad0f0']),
      f('매부리바다거북', 4, 60, 115, 1.8, 'steady', ['turtle', '#9a5c24', '#f8e0a0', '#b8803c', 'plates']),
      f('자라탄', 6, 1200, 3600, 1, 'steady', ['turtle', '#2c6a4c', '#e0d08c', '#4a8a5c', 'plates'], { lv: 26, far: .7 })
    ],
    volcano: [
      f('재붕어', 1, 12, 38, 40, 'steady', ['oval', '#4c4a4a', '#b8b0a8', '#5e5650', 'scales']),
      f('현무암망둑', 1, 9, 22, 32, 'dive', ['oval', '#26282c', '#6c6a68', '#36383c', 'blotch']),
      f('온천송사리', 1, 3, 6, 24, 'dart', ['slim', '#4a90a0', '#ffd8a0', '#f08a3c']),
      f('유황피라미', 1, 7, 17, 26, 'dart', ['slim', '#a8a01c', '#fff6a0', '#d8c62c', 'band']),
      f('불티치', 1, 6, 12, 20, 'jump', ['slim', '#5a1c14', '#ff9a3c', '#ff5a1c', 'spots']),
      f('숯가자미', 2, 25, 60, 16, 'dive', ['flat', '#1f1d1f', '#5c5454', '#2c282a', 'spots']),
      f('용암꺽지', 2, 14, 32, 15, 'dive', ['deep', '#3a1814', '#e8602c', '#8a2a1c', 'stripes']),
      f('간헐천미꾸라지', 2, 12, 28, 14, 'dart', ['long', '#5a7a7a', '#d8ece4', '#7a9a94', 'spots'], { when: 'dawn' }),
      f('구리돔', 2, 22, 50, 12, 'steady', ['deep', '#9a4a24', '#f0b47c', '#7a3a1c', 'scales']),
      f('먹잉어', 3, 45, 110, 7, 'steady', ['oval', '#14121c', '#4a4460', '#2a2438', 'scales']),
      f('화산장어', 3, 60, 150, 6, 'dive', ['long', '#2a1410', '#f07a2c', '#5a2014', 'blotch'], { when: 'night' }),
      f('블랙아로와나', 3, 50, 110, 5, 'jump', ['long', '#6a6a74', '#e0dce0', '#86828c', 'scales'], { weather: 'fog' }),
      f('단풍연어', 4, 60, 130, 3, 'jump', ['tuna', '#7a1c10', '#ffb03c', '#e2421c', 'spots']),
      f('화산메기', 4, 80, 190, 2.6, 'dive', ['catfish', '#1f100e', '#f2622c', '#6a1c10', 'blotch'], { when: 'night' }),
      f('유황철갑상어', 4, 90, 210, 2.2, 'dive', ['sturgeon', '#6a6420', '#f0e69a', '#8a8228', 'plates'], { far: .5 }),
      f('용암가물치', 4, 70, 160, 2, 'jump', ['long', '#2c1a18', '#ff8a3c', '#a8341c', 'patch'], { weather: 'rain' }),
      f('붉은산갈치', 5, 180, 420, .6, 'dart', ['ribbon', '#c42a14', '#ffd25c', '#ff6a1c', 'stripes'], { when: 'dusk' }),
      f('주홍잉어', 5, 80, 170, .6, 'jump', ['oval', '#e2381c', '#ffe08a', '#ffa01c', 'scales'], { when: 'dawn' }),
      f('미흑점상어', 5, 220, 600, .4, 'dart', ['tuna', '#1a1214', '#8a2a1c', '#e2521c', 'blotch'], { far: .7 }),
      f('숯불송사리', 1, 3, 7, 20, 'dart', ['slim', '#2a1a18', '#f86a2c', '#c83c1c', 'spots']),
      f('용암거북복', 3, 20, 50, 5, 'steady', ['deep', '#5a1c10', '#f8a03c', '#c8401c', 'plates'], { when: 'day' }),
      f('흑요석거북', 4, 60, 130, 1.8, 'steady', ['turtle', '#1c1a20', '#8a4a34', '#3a2c30', 'plates'], { when: 'day' }),
      f('용암문어', 3, 40, 110, 5, 'dive', ['octopus', '#6a1c10', '#ffa04c', '#a83018', 'blotch']),
      f('현무', 6, 900, 2400, 1, 'steady', ['turtle', '#1c2c30', '#7a9a8c', '#c8502c', 'plates'], { lv: 28, far: .7 })
    ],
    blossom: [
      f('금붕어', 1, 5, 18, 42, 'steady', ['deep', '#e8641c', '#ffd9a0', '#ff8a3c', 'scales']),
      f('벚꽃붕어', 1, 10, 34, 36, 'steady', ['oval', '#e08aa4', '#ffeef2', '#f2a8bc', 'scales']),
      f('구피', 1, 2, 6, 26, 'dart', ['slim', '#4a8ac0', '#f6e8c0', '#f05a9a', 'spots']),
      f('네온테트라', 1, 2, 5, 24, 'dart', ['slim', '#1c8ae0', '#f4f8fa', '#e8384a', 'band']),
      f('꽃잎송사리', 1, 3, 6, 22, 'dart', ['slim', '#f0a0b8', '#fff6f8', '#ffc4d4']),
      f('분홍피라미', 1, 7, 16, 24, 'dart', ['slim', '#c87a94', '#fdeef0', '#f0889c', 'band']),
      f('홍백금붕어', 1, 6, 20, 18, 'steady', ['deep', '#e23c2c', '#fffaf4', '#f8e8e0', 'patch']),
      f('유금', 2, 8, 22, 16, 'steady', ['deep', '#f08a1c', '#fff0c8', '#ffb45c', 'scales']),
      f('진주린', 2, 8, 20, 14, 'steady', ['deep', '#e8a060', '#fff8ec', '#f4c090', 'spots']),
      f('엔젤피시', 2, 8, 18, 14, 'dart', ['deep', '#c8c4b0', '#f8f6ec', '#3a3630', 'stripes']),
      f('베타', 2, 4, 8, 12, 'dart', ['oval', '#3a2cb8', '#6a8af0', '#d02c7a'], { when: 'day' }),
      f('난주', 2, 10, 24, 12, 'steady', ['deep', '#d84a24', '#ffd08a', '#f07a3c', 'scales']),
      f('오란다', 2, 12, 30, 11, 'steady', ['deep', '#e8582c', '#fff2e2', '#f8a07c', 'patch']),
      f('홍백잉어', 3, 40, 90, 8, 'steady', ['oval', '#e8442c', '#fffcf6', '#f6e4dc', 'patch']),
      f('대정삼색잉어', 3, 40, 90, 6, 'steady', ['oval', '#e0482c', '#fffaf0', '#2a2624', 'blotch']),
      f('디스커스', 3, 12, 24, 7, 'dart', ['deep', '#e88a2c', '#f8d86a', '#3a9ac8', 'stripes']),
      f('플라워혼', 3, 20, 40, 5, 'dive', ['deep', '#d83a54', '#f8b08a', '#5a7ac8', 'spots'], { when: 'dusk' }),
      f('꽃메기', 3, 40, 95, 5, 'dive', ['catfish', '#a85a78', '#f8dce4', '#c87a94', 'spots'], { weather: 'rain' }),
      f('소화삼색잉어', 4, 50, 100, 2.8, 'steady', ['oval', '#1c1a1c', '#f8efe6', '#d8382c', 'patch']),
      f('금린비단잉어', 4, 50, 105, 2.2, 'dart', ['oval', '#3a5a9a', '#f0f4fa', '#e86a3c', 'scales'], { when: 'day' }),
      f('벚꽃송어', 4, 35, 80, 2.4, 'jump', ['oval', '#c85a80', '#ffeaf0', '#e88aa8', 'spots'], { when: 'dawn' }),
      f('실버아로와나', 4, 60, 120, 1.8, 'jump', ['long', '#a8b4bc', '#f8fafa', '#c4ced4', 'scales'], { far: .5 }),
      f('홍룡아로와나', 5, 70, 140, .6, 'jump', ['long', '#b81c1c', '#f8a060', '#e03c24', 'scales'], { when: 'dusk' }),
      f('댕기갈치', 5, 150, 360, .5, 'dart', ['ribbon', '#e87aa0', '#fff0f4', '#ffb0c8', 'band'], { when: 'night' }),
      f('할배잉어', 5, 100, 200, .45, 'steady', ['oval', '#8a6a24', '#f8e8b0', '#c89a3c', 'scales'], { far: .7 }),
      f('철쭉송사리', 1, 3, 7, 18, 'dart', ['slim', '#d84a8a', '#ffe4f0', '#f07ab0']),
      f('황금비단잉어', 4, 50, 110, 1.8, 'steady', ['oval', '#d8981c', '#fff0b8', '#f0b83c', 'scales'], { weather: 'clear' }),
      f('별주부', 6, 200, 480, 1, 'steady', ['turtle', '#3c5c4a', '#f0dca8', '#7a9a5c', 'plates'], { lv: 24, far: .5, when: 'day' })
    ],
    swamp: [
      f('늪붕어', 1, 12, 38, 40, 'steady', ['oval', '#3e4a24', '#a8a868', '#5a6430', 'scales']),
      f('이끼망둑', 1, 7, 18, 32, 'dive', ['oval', '#2f4a2c', '#8aa066', '#42603a', 'blotch']),
      f('모기고기', 1, 3, 6, 26, 'dart', ['slim', '#6a7050', '#d0d4b4', '#848a64']),
      f('진흙미꾸라지', 1, 10, 24, 24, 'dive', ['long', '#4a3c24', '#a89468', '#5c4c30', 'spots']),
      f('웅덩이피라미', 1, 6, 15, 24, 'dart', ['slim', '#5a6a3c', '#d8dcb0', '#a88a3c', 'band']),
      f('개구리밥송사리', 1, 3, 6, 20, 'dart', ['slim', '#5a8a2c', '#d4eca0', '#7ab03c']),
      f('늪메기', 2, 30, 75, 16, 'dive', ['catfish', '#2c3420', '#8a8c5c', '#3a4228']),
      f('아프리카폐어', 2, 40, 100, 13, 'dive', ['long', '#5c5644', '#b0a888', '#6a6450', 'spots']),
      f('얼룩가물치', 2, 30, 70, 13, 'jump', ['long', '#38401c', '#a8ac6c', '#4c5428', 'blotch']),
      f('부들장어', 2, 35, 80, 12, 'dive', ['long', '#5a4a1c', '#c0ac60', '#74602c', 'band']),
      f('반딧불이치', 2, 8, 20, 12, 'dart', ['slim', '#1c2a1c', '#d8ff6a', '#a8e83c', 'spots'], { when: 'night' }),
      f('독가시메기', 3, 50, 120, 6, 'dive', ['catfish', '#3c4a3c', '#b8d08a', '#5a7a4c', 'blotch'], { weather: 'fog' }),
      f('이끼가아', 3, 60, 140, 6, 'dart', ['slim', '#3a5428', '#b8c484', '#54703a', 'plates']),
      f('거북등잉어', 3, 45, 100, 6, 'steady', ['oval', '#4c3c1c', '#c8a860', '#6a5428', 'plates']),
      f('전기메기', 3, 40, 100, 5, 'steady', ['catfish', '#5a5450', '#d8c8bc', '#8a5a4c', 'spots'], { when: 'night' }),
      f('큰입늪배스', 3, 30, 75, 6, 'jump', ['oval', '#2f4a24', '#c8d09c', '#48643a', 'band'], { when: 'dawn' }),
      f('늪지왕장어', 4, 90, 200, 2.6, 'dive', ['long', '#1f2814', '#7a8448', '#303c1c', 'blotch'], { when: 'night' }),
      f('맹그로브타폰', 4, 80, 190, 2.4, 'jump', ['tuna', '#4a6a5c', '#e8f0e0', '#6a8a78', 'scales'], { far: .5 }),
      f('별철갑상어', 4, 90, 210, 2, 'dive', ['sturgeon', '#5a6660', '#c8d0c4', '#6e7a72', 'plates'], { weather: 'fog' }),
      f('호랑이가물치', 4, 60, 140, 2.2, 'jump', ['long', '#6a4a14', '#e8c868', '#8a641c', 'stripes']),
      f('도깨비메기', 5, 120, 280, .6, 'dive', ['catfish', '#14281c', '#5ae88a', '#2c8a5a', 'spots'], { when: 'night' }),
      f('자르디니아로와나', 5, 90, 190, .5, 'jump', ['long', '#4c3820', '#b89a58', '#6a5030', 'scales'], { weather: 'rain' }),
      f('이무기메기', 5, 200, 460, .4, 'dive', ['catfish', '#1a2010', '#5c6838', '#28301a', 'plates'], { far: .7 }),
      f('늪자라', 2, 20, 55, 12, 'steady', ['turtle', '#4a4a24', '#c8b878', '#5c5c34', 'plates']),
      f('초록아나콘다', 5, 250, 600, .5, 'dive', ['serpent', '#3a4a1c', '#c8c078', '#4c5c28', 'spots'], { when: 'day' }),
      f('이무기', 6, 1000, 2800, 1, 'jump', ['serpent', '#1c3a2c', '#a8b86a', '#c89a3c', 'scales'], { lv: 30, far: .7, weather: 'rain' })
    ],
    cave: [
      f('눈먼동굴고기', 1, 5, 12, 40, 'dart', ['slim', '#e8c8c0', '#fff4f0', '#f4d8d0']),
      f('수정송사리', 1, 3, 7, 30, 'dart', ['slim', '#6ab8e0', '#f0fcff', '#a0dcf4']),
      f('박쥐망둑', 1, 8, 20, 28, 'dive', ['oval', '#2c2438', '#7a6c8c', '#3e3450', 'blotch']),
      f('석회피라미', 1, 7, 16, 26, 'dart', ['slim', '#a8a498', '#f8f6ee', '#c0bcb0', 'band']),
      f('동굴붕어', 1, 12, 36, 26, 'steady', ['oval', '#5a5468', '#c4bcd0', '#6c667c', 'scales']),
      f('야광멸치', 1, 5, 11, 22, 'dart', ['slim', '#2c4a7a', '#8affea', '#4cd0e0', 'band']),
      f('종유석꺽지', 2, 15, 36, 15, 'dive', ['deep', '#7a6e5c', '#dcd4c0', '#948874', 'stripes']),
      f('보라돔', 2, 18, 42, 14, 'steady', ['deep', '#6a3cb0', '#d8b8f8', '#8a5ad0', 'scales']),
      f('투명메기', 2, 12, 30, 13, 'dart', ['catfish', '#a8c4cc', '#f0fafc', '#c4dce2']),
      f('반달동자개', 2, 15, 38, 12, 'dive', ['catfish', '#3c4468', '#c0c8e8', '#525c88', 'band'], { when: 'night' }),
      f('초록쏘가리', 2, 20, 50, 11, 'dart', ['oval', '#0f7a54', '#a8f0cc', '#1c9a6c', 'blotch']),
      f('청송어', 3, 35, 85, 7, 'jump', ['oval', '#1c3cb0', '#a8c8ff', '#3a64e0', 'spots']),
      f('석류잉어', 3, 45, 105, 6, 'steady', ['oval', '#a8142c', '#ff9aa0', '#d82c48', 'scales']),
      f('호박농어', 3, 40, 95, 6, 'dart', ['oval', '#c88a14', '#ffeaa8', '#e8ac30', 'stripes']),
      f('먹장어', 3, 70, 170, 5, 'dive', ['long', '#121018', '#3c3650', '#1e1a28'], { when: 'night' }),
      f('달넙치', 3, 35, 85, 5, 'steady', ['flat', '#8a94b0', '#e8eefc', '#a4aeca', 'spots']),
      f('알비노아로와나', 4, 70, 150, 2.6, 'jump', ['long', '#7ab0c4', '#fce8f8', '#c8a0e0', 'scales']),
      f('초롱아귀', 4, 60, 150, 2.4, 'dive', ['deep', '#1c1420', '#5a4668', '#58e8f0', 'spots'], { when: 'night' }),
      f('흰철갑상어', 4, 100, 230, 2, 'dive', ['sturgeon', '#8ab0c8', '#f4fcff', '#b0d4e8', 'plates'], { far: .5 }),
      f('청상어', 4, 120, 280, 1.8, 'dart', ['tuna', '#2c4a90', '#dce8fc', '#3c60b0']),
      f('투라치', 5, 220, 520, .55, 'dart', ['ribbon', '#4a90e0', '#e0f8ff', '#b07cf8', 'scales'], { when: 'dawn' }),
      f('실러캔스', 5, 120, 240, .5, 'steady', ['oval', '#1c2450', '#6a7cc8', '#2c387a', 'spots'], { when: 'night' }),
      f('거대동굴메기', 5, 200, 480, .4, 'dive', ['catfish', '#2a2834', '#8c88a0', '#3a3848', 'blotch'], { far: .7 }),
      f('동굴물뱀', 2, 40, 100, 11, 'dart', ['serpent', '#4c4460', '#c8c0dc', '#5c5474', 'band']),
      f('등불해파리', 3, 20, 60, 6, 'steady', ['jelly', '#3c6ae0', '#c8f4ff', '#5cf0e0']),
      f('요르문간드', 6, 2000, 6000, 1, 'dive', ['serpent', '#1c2c4a', '#7ab8d8', '#3c5c9a', 'plates'], { lv: 34, far: .7 })
    ],
    oasis: [
      f('사막송사리', 1, 3, 7, 40, 'dart', ['slim', '#5a8aa8', '#f4ecd0', '#3c6a9a', 'stripes']),
      f('모래망둑', 1, 6, 15, 32, 'dive', ['oval', '#c8a468', '#f8ecd0', '#a8844c', 'spots']),
      f('나일틸라피아', 1, 15, 45, 28, 'steady', ['deep', '#7a7a6a', '#e8e0c4', '#c87a5c', 'stripes']),
      f('사해송사리', 1, 3, 6, 22, 'dart', ['slim', '#a8b0a0', '#fafaf0', '#d8c88a']),
      f('야자붕어', 1, 10, 32, 24, 'steady', ['oval', '#7a6a2c', '#ecd890', '#5c8a3c', 'scales']),
      f('오아시스피라미', 1, 6, 15, 24, 'dart', ['slim', '#3c9a9a', '#f0f8e8', '#e8a03c', 'band']),
      f('코끼리주둥이고기', 2, 12, 35, 14, 'dart', ['long', '#4c4438', '#b0a48c', '#5c5444']),
      f('비키르', 2, 25, 70, 14, 'dive', ['long', '#6a6a44', '#e4dcb0', '#7c7c50', 'stripes']),
      f('걷는메기', 2, 25, 65, 13, 'dive', ['catfish', '#4a4438', '#c8bca0', '#5c5444', 'spots'], { when: 'night' }),
      f('보석시클리드', 2, 6, 15, 12, 'dart', ['deep', '#a82c1c', '#ff9a5c', '#3cb0d8', 'spots']),
      f('뱀머리가물치', 2, 25, 60, 11, 'jump', ['long', '#5c5030', '#d8cc94', '#6c6038', 'blotch']),
      f('파하카복어', 3, 15, 45, 7, 'steady', ['deep', '#8a7a2c', '#f8ecb0', '#d85c2c', 'stripes']),
      f('사막바브', 3, 40, 95, 6, 'steady', ['oval', '#b08a4c', '#f8e8c0', '#c8703c', 'scales'], { when: 'day' }),
      f('나일아로와나', 3, 45, 100, 6, 'jump', ['oval', '#5c6458', '#d8dcc8', '#74806c', 'scales'], { when: 'dawn' }),
      f('클라운나이프피시', 3, 40, 100, 5, 'dart', ['slim', '#8a9098', '#f0f2ee', '#5c646c', 'spots'], { when: 'night' }),
      f('호랑이줄고기', 4, 50, 120, 2.6, 'dart', ['oval', '#7a8078', '#f4eedc', '#e2502c', 'stripes']),
      f('분두메기', 4, 80, 180, 2.2, 'dive', ['catfish', '#3c3a34', '#b8ae98', '#4c4840'], { when: 'dusk' }),
      f('나일가오리', 4, 120, 320, 1.8, 'steady', ['ray', '#8a7448', '#f0e4c0', '#a08a5c'], { far: .5 }),
      f('나일퍼치', 5, 100, 200, .6, 'dive', ['deep', '#7a848c', '#eef0ea', '#8c969c', 'scales']),
      f('옥시링쿠스', 5, 80, 170, .5, 'dart', ['sturgeon', '#a87c2c', '#fae8b0', '#2c6a9a', 'plates'], { when: 'dawn' }),
      f('바실로사우루스', 5, 900, 1800, .35, 'steady', ['whale', '#6a5c48', '#dccfae', '#7c6c54', 'blotch'], { far: .7 }),
      f('아펩', 6, 1500, 4000, 1, 'dart', ['serpent', '#8a2c1c', '#f0c45c', '#1c4a6a', 'stripes'], { lv: 20, far: .7, when: 'night' })
    ],
    temple: [
      f('대리석붕어', 1, 12, 38, 40, 'steady', ['oval', '#b8b4ac', '#f8f6f0', '#a09c94', 'blotch']),
      f('기둥망둑', 1, 7, 18, 32, 'dive', ['oval', '#8a8474', '#e4dcc8', '#9c9684', 'stripes']),
      f('실고기', 1, 10, 30, 26, 'dart', ['long', '#6a8a5c', '#e0e8b8', '#7c9c6c', 'band']),
      f('모자이크돔', 1, 8, 20, 26, 'dart', ['deep', '#2c7aa8', '#f0d88a', '#d8603c', 'plates']),
      f('푸른녹붕어', 1, 12, 36, 24, 'steady', ['oval', '#3c8a7a', '#b8dcc0', '#8a6a3c', 'scales']),
      f('보름달물해파리', 1, 10, 35, 22, 'steady', ['jelly', '#8a9ad8', '#f0f0ff', '#b8c0f0']),
      f('항아리문어', 2, 15, 45, 15, 'dive', ['octopus', '#a86a4c', '#f0d4b8', '#7c4830', 'blotch']),
      f('유리오징어', 2, 10, 30, 14, 'dart', ['squid', '#7ac0c8', '#f0fcfa', '#a8e0e0', 'spots']),
      f('청동잉어', 2, 30, 80, 13, 'steady', ['oval', '#7a5c2c', '#e0bc78', '#4c8a74', 'scales']),
      f('성벽돔', 2, 20, 50, 12, 'steady', ['deep', '#5c6470', '#d0d4d8', '#747c88', 'plates']),
      f('은화돔', 2, 12, 30, 12, 'dart', ['deep', '#a8b0b8', '#fafcfc', '#c8d0d8', 'scales']),
      f('투구물고기', 3, 40, 95, 7, 'dive', ['sturgeon', '#6a4c34', '#d8b88c', '#5c4430', 'plates']),
      f('바이올렛곰치', 3, 70, 170, 6, 'dive', ['long', '#4c2c6a', '#c8a0d8', '#6a3c8a', 'spots'], { when: 'night' }),
      f('황금가면돔', 3, 25, 60, 6, 'steady', ['deep', '#c8921c', '#fff0b0', '#2c3c7a', 'patch'], { when: 'day' }),
      f('자이언트구라미', 3, 35, 80, 6, 'steady', ['deep', '#8a6a4c', '#f0dcb8', '#c89a6c', 'scales']),
      f('메두사해파리', 3, 40, 120, 5, 'steady', ['jelly', '#a83c6a', '#ffd8e0', '#e87aa0'], { when: 'dusk' }),
      f('돌거북', 4, 70, 160, 2.4, 'steady', ['turtle', '#7a7668', '#d8d0b8', '#8c8878', 'plates']),
      f('대왕문어', 4, 150, 420, 2, 'dive', ['octopus', '#8a2c20', '#f0b89c', '#6a1c14', 'spots'], { far: .5 }),
      f('팔각철갑상어', 4, 110, 250, 1.8, 'dive', ['sturgeon', '#3c5c5c', '#c0d8cc', '#4c7070', 'plates'], { weather: 'fog' }),
      f('둔클레오스테우스', 5, 300, 700, .5, 'steady', ['deep', '#4a4438', '#b8a888', '#5c5444', 'plates'], { far: .7 }),
      f('모사사우루스', 5, 700, 1500, .4, 'dart', ['serpent', '#2c4450', '#c8ccb8', '#3c5866', 'blotch'], { when: 'day' }),
      f('대왕산갈치', 5, 300, 1100, .5, 'dart', ['ribbon', '#8a98a8', '#f4f8fa', '#e23c3c', 'spots'], { when: 'dawn' }),
      f('히드라', 6, 1200, 3200, 1, 'jump', ['serpent', '#3c5c2c', '#d0d088', '#8a2c3c', 'scales', 'heads'], { lv: 38, far: .6, when: 'night' }),
      f('카리브디스', 6, 1500, 4200, 1, 'dive', ['jelly', '#1c4a6a', '#9ce0e8', '#2c7a9a'], { lv: 38, far: .7 })
    ],
    wreck: [
      f('돛대멸치', 1, 6, 14, 40, 'dart', ['slim', '#4c6a80', '#eef4f4', '#8aa4b4', 'band']),
      f('닻망둑', 1, 9, 22, 32, 'dive', ['oval', '#3c444c', '#a8b0b0', '#4c565e', 'blotch']),
      f('널빤지가자미', 1, 15, 40, 26, 'steady', ['flat', '#7a5c3c', '#e8d8b8', '#8c6c48', 'spots']),
      f('따개비볼락', 1, 12, 30, 26, 'steady', ['deep', '#4c4444', '#c8bcb0', '#5c5454', 'spots']),
      f('대서양고등어', 1, 20, 50, 28, 'dart', ['tuna', '#2c6a74', '#f0f4f0', '#3c5c68', 'stripes']),
      f('작은부레관해파리', 1, 8, 25, 18, 'steady', ['jelly', '#4c5ce0', '#f0d0ff', '#e05cb0']),
      f('돛오징어', 2, 25, 70, 15, 'dart', ['squid', '#a83c4c', '#f8d4d4', '#c85c6c', 'spots']),
      f('밧줄장어', 2, 50, 130, 14, 'dive', ['long', '#8a7450', '#e0d0a8', '#9c8660', 'stripes']),
      f('청어', 2, 20, 45, 14, 'dart', ['slim', '#2c4c7a', '#f4f8fa', '#5c7a9a', 'scales']),
      f('해적돔', 2, 25, 60, 12, 'steady', ['deep', '#1c1a1c', '#d8d0c0', '#a82c2c', 'stripes']),
      f('구리병볼락', 2, 20, 48, 12, 'dive', ['deep', '#2c6a4c', '#b8e0c0', '#3c8a60', 'scales']),
      f('불꽃오징어', 3, 10, 30, 6, 'dart', ['squid', '#c8342c', '#ffd05c', '#7a1c5c', 'blotch'], { when: 'day' }),
      f('늑대고기', 3, 60, 150, 6, 'dive', ['long', '#4c5c74', '#b0bcc8', '#5c6c84', 'stripes']),
      f('유령상어', 3, 60, 140, 6, 'dart', ['tuna', '#a8b0b4', '#f4f8f8', '#8c969c'], { weather: 'fog' }),
      f('만타가오리', 3, 150, 400, 5, 'steady', ['ray', '#1c242c', '#e0e8ec', '#141a20', 'patch']),
      f('장수거북', 4, 120, 230, 2.4, 'steady', ['turtle', '#1c2a34', '#b0c0c4', '#2c3c48', 'plates']),
      f('대왕오징어', 4, 400, 1200, 2.2, 'dive', ['squid', '#8a2420', '#f0b8a8', '#a83c34', 'spots'], { when: 'night' }),
      f('범고래', 4, 400, 850, 1.8, 'jump', ['whale', '#14181c', '#f8fafa', '#0c1014', 'patch'], { when: 'day' }),
      f('돌묵상어', 4, 400, 1000, 1.6, 'steady', ['tuna', '#5c5448', '#c8beb0', '#4c463c', 'blotch'], { far: .5 }),
      f('향유고래', 5, 900, 1900, .5, 'dive', ['whale', '#4a4c50', '#a8a8a4', '#3c3e42'], { far: .6 }),
      f('메갈로돈', 5, 900, 1800, .4, 'dart', ['tuna', '#3c4850', '#e8ece8', '#2c363c'], { when: 'dusk' }),
      f('유령선장어', 5, 200, 500, .5, 'dive', ['long', '#5c8a8a', '#e0fff4', '#8ad0c0', 'band'], { weather: 'fog' }),
      f('모비딕', 6, 1800, 3000, 1, 'jump', ['whale', '#d8dcd8', '#fcfcf8', '#b8bcb8', 'spots'], { lv: 44, far: .6, when: 'day' }),
      f('크라켄', 6, 2500, 8000, 1, 'dive', ['octopus', '#6a1c2c', '#e88a7a', '#3c0c1c', 'blotch'], { lv: 44, far: .7 }),
      f('레비아탄', 6, 3000, 10000, 1, 'dart', ['serpent', '#143848', '#8ac8c0', '#1c6a7a', 'plates'], { lv: 46, far: .8, weather: 'rain' })
    ],
    cloud: [
      f('솜털송사리', 1, 3, 8, 40, 'dart', ['slim', '#c8d8f0', '#ffffff', '#e0e8f8']),
      f('뭉게붕어', 1, 12, 38, 34, 'steady', ['oval', '#d8dce8', '#ffffff', '#f0d8e0', 'scales']),
      f('바람피라미', 1, 7, 18, 28, 'dart', ['slim', '#7ab8d8', '#f8ffff', '#a8d8e8', 'band']),
      f('새털날치', 1, 15, 40, 26, 'jump', ['slim', '#4c8ad0', '#f8fcff', '#e8f0fa', 'band']),
      f('이슬해파리', 1, 6, 20, 22, 'steady', ['jelly', '#a8d8e8', '#fafeff', '#d0f0f8']),
      f('참새망둑', 1, 7, 18, 24, 'dart', ['oval', '#8a6a4c', '#f8ecd8', '#a8845c', 'spots']),
      f('노을송어', 2, 25, 65, 15, 'jump', ['oval', '#d8705c', '#ffe8c8', '#f0a04c', 'spots'], { when: 'dusk' }),
      f('소나기메기', 2, 30, 80, 14, 'dive', ['catfish', '#5c6c84', '#d0dce8', '#748498', 'band'], { weather: 'rain' }),
      f('무지개날치', 2, 20, 48, 13, 'jump', ['slim', '#d85c8a', '#fff4d0', '#5cb8e0', 'band']),
      f('연꼬리돔', 2, 15, 40, 13, 'dart', ['deep', '#e84c3c', '#fff8e0', '#3c7ad8', 'stripes']),
      f('안개장어', 2, 45, 120, 12, 'dive', ['long', '#94a4b0', '#eef2f4', '#c4ced4'], { weather: 'fog' }),
      f('달가오리', 3, 80, 220, 7, 'steady', ['ray', '#d8d0a8', '#fffcec', '#e8e0b8', 'spots'], { when: 'night' }),
      f('번개메기', 3, 60, 150, 6, 'dart', ['catfish', '#3c4470', '#f8e45c', '#5c68a0', 'stripes'], { weather: 'rain' }),
      f('학잉어', 3, 50, 110, 6, 'steady', ['oval', '#f0f0ec', '#ffffff', '#d83c34', 'patch']),
      f('우박복어', 3, 20, 55, 6, 'steady', ['deep', '#8aa8c8', '#fafcff', '#a8c0d8', 'spots']),
      f('하늘문어', 3, 40, 130, 5, 'dart', ['octopus', '#5c9ad8', '#e8f8ff', '#3c74b0', 'spots'], { when: 'day' }),
      f('깃발오징어', 4, 100, 300, 2.4, 'dart', ['squid', '#8a6ac8', '#f0e4ff', '#a888e0', 'spots']),
      f('구름거북', 4, 120, 300, 2.2, 'steady', ['turtle', '#b8c8e0', '#fff8f0', '#d0dcf0', 'plates']),
      f('태풍돛새치', 4, 180, 380, 1.8, 'jump', ['sword', '#2c4a8a', '#e0ecf8', '#4c6ab8', 'stripes'], { far: .5 }),
      f('용문잉어', 5, 120, 260, .55, 'jump', ['oval', '#d83c24', '#fff0c0', '#f0b02c', 'scales'], { when: 'dawn' }),
      f('비행고래', 5, 1200, 2800, .4, 'steady', ['whale', '#4c74a8', '#f0f8fc', '#6c94c4', 'spots'], { far: .7 }),
      f('바람산갈치', 5, 200, 700, .5, 'jump', ['ribbon', '#e8e0d0', '#ffffff', '#d8b85c', 'plates'], { when: 'day' }),
      f('곤', 6, 5000, 20000, 1, 'steady', ['whale', '#24406a', '#c8e0f0', '#3c6090', 'spots'], { lv: 52, far: .7 }),
      f('케찰코아틀', 6, 1500, 4500, 1, 'jump', ['serpent', '#1c8a5c', '#f8e08a', '#d83c4c', 'scales'], { lv: 52, far: .6, when: 'day' }),
      f('바하무트', 6, 4000, 15000, 1, 'dive', ['oval', '#3c3468', '#d8c8f0', '#e0b04c', 'plates'], { lv: 54, far: .8, when: 'night' })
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
    { id: 'glass', name: '글라스 민장대', price: 700, lv: 2, power: 1.1, cast: 1.05, luck: .02, forge: [280, 11000], color: '#5f8f6a', desc: '대나무보다 조금 더 질기다' },
    { id: 'carbon', name: '카본 낚싯대', price: 2700, lv: 3, power: 1.25, cast: 1.1, luck: .04, forge: [500, 14000], color: '#2f3b44', desc: '글라스보다 질기고 멀리 나간다' },
    { id: 'hunter', name: '배스 베이트대', price: 3200, lv: 4, power: 1.3, cast: 1.2, luck: .04, forge: [900, 14200], color: '#5a6b2f', desc: '카본보다 멀리 나간다' },
    { id: 'swift', name: '바다 루어대', price: 4200, lv: 5, power: 1.3, cast: 1.1, luck: .05, haul: 1.35, forge: [1200, 14500], color: '#d8c23a', desc: '줄이 1.35배 빨리 감긴다' },
    { id: 'long', name: '원투대 4.2m', price: 5400, lv: 6, power: 1.4, cast: 1.5, luck: .07, forge: [1600, 15000], color: '#3f6fa8', desc: '원투용. 아주 멀리 나간다' },
    { id: 'pro', name: '토너먼트 스피닝대', price: 8800, lv: 9, power: 1.6, cast: 1.2, luck: .1, forge: [2600, 15500], color: '#1f5f8a', desc: '큰 고기가 걸려도 잘 버틴다' },
    { id: 'clover', name: '계류 송어대', price: 13000, lv: 10, power: 1.6, cast: 1.15, luck: .1, boost: { luck: 1.5 }, forge: [4000, 15500], color: '#3f9a4a', desc: '귀한 고기가 1.5배 잘 문다' },
    { id: 'merchant', name: '선상 우럭대', price: 17000, lv: 12, power: 1.65, cast: 1.15, luck: .1, boost: { coin: 1.4 }, forge: [5000, 15500], color: '#a8742c', desc: '물고기 값을 1.4배 받는다' },
    { id: 'scholar', name: '낚시교실 연습대', price: 17000, lv: 12, power: 1.65, cast: 1.15, luck: .1, boost: { xp: 1.6 }, forge: [5000, 15500], color: '#7a5fb0', desc: '경험치를 1.6배 받는다' },
    { id: 'crystal', name: '은어 놀림대', price: 24000, lv: 14, power: 1.8, cast: 1.25, luck: .12, glow: true, boost: { shiny: 3 }, forge: [7000, 16000], color: '#7fd6e8', desc: '반짝이가 3배 자주 보인다' },
    { id: 'legend', name: '참돔 타이라바대', price: 30000, lv: 18, power: 2.1, cast: 1.35, luck: .2, forge: [10000, 15000], color: '#b8862b', desc: '전설 등급 잡을 때 쓴다' },
    { id: 'abyss', name: '심해 지깅대', price: 55000, lv: 20, power: 2.3, cast: 1.35, luck: .2, boost: { big: 2 }, forge: [12000, 20000], color: '#1c2f5c', desc: '큰 고기가 2배 잘 문다' },
    { id: 'frost', name: '전층 내림대', price: 85000, lv: 22, power: 2.35, cast: 1.35, luck: .22, glow: true, boost: { bite: 1.7 }, forge: [14000, 24000], color: '#9fd8ea', desc: '입질이 1.7배 빨리 온다' },
    { id: 'thunder', name: '전동 지깅대', price: 110000, lv: 24, power: 2.5, cast: 1.4, luck: .22, haul: 1.5, glow: true, boost: { xp: 1.5 }, forge: [16000, 28000], color: '#f0d84a', desc: '1.5배 빨리 감기고 경험치도 1.5배' },
    { id: 'solar', name: '갯바위 돌돔대', price: 160000, lv: 26, power: 2.7, cast: 1.4, luck: .25, glow: true, haul: 1.1, boost: { luck: 2, coin: 1.3 }, forge: [20000, 34000], color: '#e8742a', desc: '행운 2배, 물고기 값 1.3배' },
    { id: 'moon', name: '밤볼락 전용대', price: 240000, lv: 28, power: 2.9, cast: 1.45, luck: .28, glow: true, boost: { luck: 2.5, shiny: 3 }, forge: [24000, 44000], color: '#c9d4ff', desc: '행운 2.5배, 반짝이 3배' },
    { id: 'galaxy', name: '참치 빅게임대', price: 400000, lv: 32, power: 3.2, cast: 1.5, luck: .3, glow: true, haul: 1.2, boost: { luck: 3, big: 2, bite: 1.4, coin: 1.5 }, forge: [30000, 60000], color: '#8a5fe0', desc: '행운 3배, 대물 2배, 값 1.5배' },
    { id: 'phoenix', name: '장인 수제 통죽대', price: 750000, lv: 36, power: 3.6, cast: 1.55, luck: .35, haul: 1.3, glow: true, boost: { luck: 4, coin: 2, bite: 1.5 }, forge: [45000, 90000], color: '#ff6a2a', desc: '행운 4배, 값 2배, 입질 1.5배' },
    { id: 'abysslord', name: '청새치 트롤링대', price: 1600000, lv: 45, power: 4.2, cast: 1.6, luck: .4, haul: 1.4, glow: true, boost: { luck: 6, big: 3, coin: 2.5, xp: 2, shiny: 4 }, forge: [80000, 160000], color: '#3a2a6e', desc: '행운 6배, 대물 3배, 값 2.5배' },
    { id: 'admin', name: '관리자 낚싯대', price: 0, lv: 1, power: 12, cast: 1.6, luck: 1, glow: true, haul: 2.6, adminOnly: true, tough: true, boost: { luck: 20, big: 5, bite: 5, coin: 5, xp: 5 }, color: '#ff3d6e', desc: '줄이 절대 안 끊어진다. 행운 20배, 나머지 5배' }
  ];

  // 이름을 바꾼 물고기: 예전 이름으로 저장된 도감과 살림망을 이어 준다 (save.js)
  const renamed = { 유리잉어: '가죽잉어', 은하수연어: '대서양연어', 가시연잉어: '대두어', 오로라연어: '스틸헤드', 화룡어: '붉은산갈치', 불사조잉어: '주홍잉어', 심연화산상어: '미흑점상어', 마그마메기: '화산메기', 연기아로와나: '블랙아로와나', 불꽃연어: '단풍연어', 흑요석잉어: '먹잉어' };

  // 부적: 10분 동안 걸리는 배수. 겹쳐 쓸 수 있고, 또 사면 시간이 늘어난다
  const charms = [
    { id: 'luck', name: '네잎클로버', price: 900, color: '#3f9a4a', boost: { luck: 2 }, desc: '귀한 고기 2배' },
    { id: 'bell', name: '입질 방울', price: 500, color: '#d8c23a', boost: { bite: 2 }, desc: '입질 2배' },
    { id: 'giant', name: '대물 봉돌', price: 700, color: '#5c6f8a', boost: { big: 3 }, desc: '대물 3배' },
    { id: 'book', name: '낚시 비법 노트', price: 600, color: '#7a5fb0', boost: { xp: 2 }, desc: '경험치 2배' },
    { id: 'incense', name: '고사상 향로', price: 1000, color: '#c9962c', boost: { coin: 2 }, desc: '물고기 값 2배' },
    { id: 'stardust', name: '야광 가루', price: 1500, color: '#5a78d8', boost: { shiny: 4 }, desc: '반짝이 4배' },
    { id: 'mutagen', name: '수상한 물약', price: 6000, color: '#8a5cf0', boost: { mutant: 5 }, desc: '돌연변이 5배' },
    { id: 'storm', name: '기우제 부적', price: 4000, color: '#3f7f94', boost: { luck: 2, bite: 2, big: 2 }, desc: '행운, 입질, 대물 2배' },
    { id: 'dragon', name: '용왕님 비늘', price: 12000, color: '#a82a3a', boost: { luck: 4, coin: 2, xp: 2, shiny: 3 }, desc: '행운 4배, 값과 경험치 2배, 반짝이 3배' }
  ];

  // speed: 감는 속도, drag: 한계를 넘은 줄이 버티는 시간
  const reels = [
    { id: 'basic', name: '기본 릴', price: 0, lv: 1, speed: 1, drag: 1, forge: [130, 9000], color: '#8a9399', desc: '처음 쓰는 릴' },
    { id: 'light', name: '스피닝 릴 2000번', price: 1000, lv: 2, speed: 1.15, drag: 1.15, forge: [450, 13000], color: '#4f7f8f', desc: '기본 릴보다 빨리 감긴다' },
    { id: 'copper', name: '스피닝 릴 3000번', price: 2600, lv: 4, speed: 1.2, drag: 1.25, forge: [900, 14000], color: '#b8713f', desc: '2000번보다 조금 낫다' },
    { id: 'marine', name: '바다 장구통 릴', price: 5500, lv: 7, speed: 1.3, drag: 1.4, forge: [2300, 15000], color: '#2c4f7c', desc: '줄이 잘 안 끊긴다' },
    { id: 'turbo', name: '하이기어 베이트 릴', price: 11000, lv: 10, speed: 1.65, drag: 1.15, forge: [4000, 15000], color: '#c93a3a', desc: '아주 빠른 대신 버팀은 약하다' },
    { id: 'anchor', name: '파워기어 지깅 릴', price: 14000, lv: 11, speed: 1.3, drag: 2, forge: [5000, 15000], color: '#4a5560', desc: '빠르진 않아도 버팀이 세다' },
    { id: 'golden', name: '소형 전동 릴', price: 27000, lv: 15, speed: 1.5, drag: 1.7, forge: [9500, 14500], color: '#c99a35', desc: '속도랑 버팀 둘 다 좋다' },
    { id: 'titan', name: '스피닝 릴 8000번', price: 60000, lv: 20, speed: 1.6, drag: 2.2, forge: [13000, 22000], color: '#a8b8c4', desc: '소형 전동 릴보다 버팀이 세다' },
    { id: 'comet', name: '고속 전동 릴', price: 135000, lv: 25, speed: 1.9, drag: 2, forge: [17000, 32000], color: '#4aa8e0', desc: '거의 2배로 빨리 감긴다' },
    { id: 'dragon', name: '심해 전동 릴', price: 340000, lv: 32, speed: 2, drag: 2.7, forge: [28000, 60000], color: '#a82a3a', desc: '속도 2배, 버팀 2.7배' },
    { id: 'eternal', name: '트롤링 릴 80W', price: 950000, lv: 42, speed: 2.4, drag: 3.3, forge: [60000, 120000], color: '#e8dcff', desc: '제일 빠르고 제일 안 끊긴다' }
  ];

  // wait: 기다림 배수, boost: 등급마다 무는 배수, big: 큰 놈이 물 확률, shiny: 반짝이 배수
  const baits = [
    { id: 'worm', name: '지렁이', price: 0, lv: 1, wait: 1, boost: [1, 1, 1, 1, 1, 1], desc: '기본 미끼' },
    { id: 'paste', name: '떡밥', price: 300, lv: 1, wait: .65, boost: [1, 1, 1.1, 1, 1, 1], desc: '입질이 빨라진다' },
    { id: 'corn', name: '옥수수', price: 900, lv: 2, wait: .75, boost: [.9, 1, 1.35, 1, 1, 1], desc: '드묾 등급이 잘 문다' },
    { id: 'lure', name: '미노우 루어', price: 2000, lv: 4, wait: .85, boost: [1, .85, 1.5, 1.6, 1.3, 1.2], desc: '희귀 등급이 잘 문다' },
    { id: 'shrimp', name: '생새우', price: 4000, lv: 6, wait: .75, boost: [.6, .9, 1.4, 1.5, 1.4, 1.3], big: .35, desc: '큰 놈이 잘 문다' },
    { id: 'squid', name: '오징어 살', price: 7000, lv: 8, wait: .8, boost: [.6, .8, 1.4, 1.7, 1.5, 1.3], big: .2, desc: '희귀, 영웅이 잘 문다' },
    { id: 'glow', name: '축광 웜', price: 11000, lv: 10, wait: .55, boost: [.7, .9, 1.3, 1.6, 1.5, 1.5], desc: '입질이 아주 빠르다' },
    { id: 'gold', name: '금색 스푼', price: 15000, lv: 13, wait: .8, boost: [.5, .7, 1, 2, 2.4, 2.4], big: .15, desc: '영웅, 전설이 잘 문다' },
    { id: 'crab', name: '참게', price: 24000, lv: 16, wait: .85, boost: [.4, .7, 1.2, 2, 2.2, 2], big: .6, desc: '대물 노릴 때 쓴다' },
    { id: 'fairy', name: '크릴 분말', price: 65000, lv: 22, wait: .7, boost: [.4, .7, 1.2, 2, 2.4, 2.4], shiny: 3, desc: '반짝이가 3배 자주 문다' },
    { id: 'cosmic', name: '수제 메탈지그', price: 180000, lv: 30, wait: .5, boost: [.2, .5, 1, 2.6, 3.4, 3.6], big: .4, shiny: 2, desc: '전설이 제일 잘 문다' }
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
    { id: 'halo', name: '천사 머리띠', price: 25000, color: '#ffe9a0' },
    { id: 'horns', name: '도깨비 뿔', price: 60000, color: '#a82a3a' }
  ];

  const floats = [
    { id: 'red', name: '빨강 찌', price: 0, color: '#e4483b' },
    { id: 'lime', name: '형광 막대찌', price: 150, color: '#8fe04a' },
    { id: 'sky', name: '하늘색 찌', price: 150, color: '#4ab8ea' },
    { id: 'violet', name: '보라색 찌', price: 400, color: '#a77bea' },
    { id: 'gold', name: '금박 찌', price: 900, color: '#f0b930' },
    { id: 'aurora', name: '삼색 전자찌', price: 4000, lv: 8, color: '#5ff0c4' },
    { id: 'pearl', name: '자개 찌', price: 8000, lv: 14, color: '#f4ece2' },
    { id: 'comet', name: '캐미 야광찌', price: 12000, lv: 17, color: '#ff8fc2' },
    { id: 'galaxy', name: '반짝이 구슬찌', price: 14000, lv: 22, color: '#7d86ff' },
    { id: 'ruby', name: '빨간 유리찌', price: 20000, lv: 24, color: '#ff3a5a' },
    { id: 'emerald', name: '초록 유리찌', price: 26000, lv: 26, color: '#2adf8a' },
    { id: 'moon', name: '밤낚시 전자찌', price: 40000, lv: 30, color: '#dfe6ff' },
    { id: 'sun', name: '집어등 찌', price: 60000, lv: 34, color: '#ffb02a' },
    { id: 'abyss', name: '옻칠 찌', price: 100000, lv: 40, color: '#8a4aff' }
  ];

  const achievements = [
    { id: 'first', name: '첫 손맛', desc: '첫 물고기를 잡았다', reward: 50 },
    { id: 'ten', name: '낚시 입문', desc: '10마리를 잡았다', reward: 100 },
    { id: 'fifty', name: '낚시 좀 하네', desc: '50마리를 잡았다', reward: 300 },
    { id: 'twohundred', name: '강태공', desc: '200마리를 잡았다', reward: 1500 },
    { id: 'fivehundred', name: '손목 조심', desc: '500마리를 잡았다', reward: 5000 },
    { id: 'thousand', name: '천 마리', desc: '1000마리를 잡았다', reward: 12000 },
    { id: 'twothousand', name: '집에 안 가?', desc: '2000마리를 잡았다', reward: 25000 },
    { id: 'rare', name: '오늘 운 좋네', desc: '희귀 이상을 잡았다', reward: 100 },
    { id: 'legend', name: '전설 첫 마리', desc: '전설 물고기를 잡았다', reward: 1000 },
    { id: 'legends', name: '전설 사냥', desc: '전설 물고기를 5종 모았다', reward: 10000 },
    { id: 'meter', name: '1미터 클럽', desc: '100cm 이상을 잡았다', reward: 200 },
    { id: 'big', name: '월척이다', desc: '월척 이상을 낚았다', reward: 150 },
    { id: 'bigs', name: '월척 단골', desc: '월척 이상을 100마리 낚았다', reward: 6000 },
    { id: 'monster', name: '괴물 사냥꾼', desc: '괴물급 크기를 낚았다', reward: 500 },
    { id: 'shiny', name: '반짝이 첫 마리', desc: '반짝이 물고기를 낚았다', reward: 500 },
    { id: 'shinies', name: '반짝이 부자', desc: '반짝이 물고기를 20마리 낚았다', reward: 8000 },
    { id: 'mutant', name: '돌연변이 첫 마리', desc: '돌연변이 물고기를 낚았다', reward: 600 },
    { id: 'mutants', name: '돌연변이 연구원', desc: '돌연변이 12가지를 모두 낚았다', reward: 40000 },
    { id: 'perfect', name: '번개 챔질', desc: '완벽한 챔질 20번', reward: 250 },
    { id: 'perfects', name: '반응속도 1등', desc: '완벽한 챔질 300번', reward: 6000 },
    { id: 'dodge', name: '줄 풀 줄 아네', desc: '뛰어오르는 고기를 30번 받아넘겼다', reward: 500 },
    { id: 'dodges', name: '그만 좀 뛰어라', desc: '뛰어오르는 고기를 300번 받아넘겼다', reward: 6000 },
    { id: 'sailor', name: '뱃사람 다 됐네', desc: '배 위에서 30마리를 잡았다', reward: 2500 },
    { id: 'owl', name: '밤낚시꾼', desc: '밤에 10마리를 잡았다', reward: 200 },
    { id: 'blossom', name: '꽃놀이', desc: '벚꽃 연못에서 물고기를 잡았다', reward: 400 },
    { id: 'glacier', name: '빙호 첫 손맛', desc: '설산 빙호에서 물고기를 잡았다', reward: 1000 },
    { id: 'reef', name: '산호섬 도착', desc: '산호섬에서 물고기를 잡았다', reward: 1500 },
    { id: 'volcano', name: '화산도 식후경', desc: '화산 호수에서 물고기를 잡았다', reward: 3000 },
    { id: 'swamp', name: '늪에 발 담그기', desc: '반딧불 늪에서 물고기를 잡았다', reward: 5000 },
    { id: 'cave', name: '동굴 탐험가', desc: '수정 동굴에서 물고기를 잡았다', reward: 8000 },
    { id: 'oasis', name: '사막에서 낚시', desc: '사막 오아시스에서 물고기를 잡았다', reward: 2500 },
    { id: 'temple', name: '신전 구경', desc: '물에 잠긴 신전에서 물고기를 잡았다', reward: 10000 },
    { id: 'wreck', name: '난파선 발견', desc: '난파선 바다에서 물고기를 잡았다', reward: 13000 },
    { id: 'cloud', name: '구름 위 산책', desc: '구름 위 호수에서 물고기를 잡았다', reward: 18000 },
    { id: 'mythic', name: '진짜 있었네', desc: '신화 등급을 낚았다', reward: 10000 },
    { id: 'mythics', name: '괴물 수집가', desc: '신화 등급 7종을 모았다', reward: 60000 },
    { id: 'traits', name: '별별 고기', desc: '특성이 붙은 물고기를 50마리 낚았다', reward: 5000 },
    { id: 'market', name: '어시장 단골', desc: '물고기 100마리를 팔았다', reward: 500 },
    { id: 'markets', name: '어시장 큰손', desc: '물고기 1500마리를 팔았다', reward: 15000 },
    { id: 'forge', name: '+5 달성', desc: '장비 하나를 +5 까지 강화했다', reward: 500 },
    { id: 'master', name: '+10 달성', desc: '장비 하나를 +10 까지 강화했다', reward: 4000 },
    { id: 'forges', name: '대장간 단골', desc: '강화를 모두 합쳐 40번 했다', reward: 10000 },
    { id: 'levelten', name: '두 자릿수', desc: '레벨 10이 되었다', reward: 1500 },
    { id: 'leveltwenty', name: '레벨 20', desc: '레벨 20이 되었다', reward: 6000 },
    { id: 'levelthirty', name: '레벨 30', desc: '레벨 30이 되었다', reward: 15000 },
    { id: 'half', name: '도감 수집가', desc: '20종을 모았다', reward: 500 },
    { id: 'forty', name: '도감 40종', desc: '40종을 모았다', reward: 3000 },
    { id: 'sixty', name: '물고기 박사', desc: '60종을 모았다', reward: 6000 },
    { id: 'hundred', name: '도감 100종', desc: '100종을 모았다', reward: 15000 },
    { id: 'twohundredkinds', name: '도감 200종', desc: '200종을 모았다', reward: 30000 },
    { id: 'threehundred', name: '도감 300종', desc: '300종을 모았다', reward: 50000 },
    { id: 'dexlake', name: '호수 박사', desc: '거울 호수 물고기를 신화 빼고 모두 모았다', reward: 4000 },
    { id: 'dexriver', name: '강 박사', desc: '여울 강 물고기를 신화 빼고 모두 모았다', reward: 4000 },
    { id: 'dexreservoir', name: '저수지 박사', desc: '갈대 저수지 물고기를 신화 빼고 모두 모았다', reward: 4000 },
    { id: 'dexsea', name: '바다 박사', desc: '등대 바다 물고기를 신화 빼고 모두 모았다', reward: 4000 },
    { id: 'dexglacier', name: '빙호 박사', desc: '설산 빙호 물고기를 신화 빼고 모두 모았다', reward: 5000 },
    { id: 'dexreef', name: '산호섬 박사', desc: '산호섬 물고기를 신화 빼고 모두 모았다', reward: 7000 },
    { id: 'dexvolcano', name: '화산 박사', desc: '화산 호수 물고기를 신화 빼고 모두 모았다', reward: 9000 },
    { id: 'dexblossom', name: '연못 박사', desc: '벚꽃 연못 물고기를 신화 빼고 모두 모았다', reward: 4500 },
    { id: 'dexswamp', name: '늪 박사', desc: '반딧불 늪 물고기를 신화 빼고 모두 모았다', reward: 11000 },
    { id: 'dexcave', name: '동굴 박사', desc: '수정 동굴 물고기를 신화 빼고 모두 모았다', reward: 14000 },
    { id: 'dexoasis', name: '오아시스 박사', desc: '사막 오아시스 물고기를 신화 빼고 모두 모았다', reward: 8000 },
    { id: 'dextemple', name: '신전 박사', desc: '물에 잠긴 신전 물고기를 신화 빼고 모두 모았다', reward: 17000 },
    { id: 'dexwreck', name: '난파선 박사', desc: '난파선 바다 물고기를 신화 빼고 모두 모았다', reward: 20000 },
    { id: 'dexcloud', name: '구름 박사', desc: '구름 위 호수 물고기를 신화 빼고 모두 모았다', reward: 25000 },
    { id: 'all', name: '도감 완성', desc: '모든 물고기를 모았다', reward: 30000 },
    { id: 'winner', name: '대회 우승', desc: '대어 대회에서 1등', reward: 300 }
  ];

  const MAX_PLUS = 10, BAG_MAX = 24, BAG_HUGE = 120; // 강화 끝 단계, 살림망 칸 수, 관리자의 살림망

  const emotes = ['hi', 'laugh', 'party', 'cry', 'good'], emoteNames = ['안녕', '웃음', '축하', '울음', '최고'];

  for (const b of baits) b.boost[6] = b.boost[5]; // 신화는 전설과 같은 미끼를 좋아한다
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

  // 물고기 크기. 관리자는 1cm 부터 1000km 까지 마음대로 정한다
  const CM_MAX = 1e8;
  const trim = (n, d) => String(Number(n.toFixed(d)));
  const long = cm => (cm < 1000 ? `${cm}cm` : cm < 100000 ? `${trim(cm / 100, cm < 10000 ? 1 : 0)}m` : `${trim(cm / 100000, cm < 1e7 ? 1 : 0)}km`);
  // '300', '12m', '3.5km', '3미터' → 센티미터. 못 읽거나 벗어나면 null
  function readCm(text) {
    const m = /^([\d,]*\.?\d+)\s*(cm|m|km|센티|센티미터|미터|킬로미터|킬로)?$/i.exec(String(text).trim()), unit = m && (m[2] || 'cm').toLowerCase();
    const cm = m ? Math.round(Number(m[1].replace(/,/g, '')) * ({ m: 100, 미터: 100, km: 100000, 킬로: 100000, 킬로미터: 100000 }[unit] || 1)) : 0;
    return cm >= 1 && cm <= CM_MAX ? cm : null;
  }

  const DATA = { CM_MAX, long, readCm, places, muts, mutOf, paint, traits, traitOf, title, rarity, grades, styles, fish, all, junk, rods, charms, reels, baits, hats, floats, achievements, emotes, emoteNames, MAX_PLUS, BAG_MAX, BAG_HUGE, renamed, kindOf: name => byName.get(Object.hasOwn(renamed, name) ? renamed[name] : name), gradeOf };
  if (typeof module !== 'undefined') module.exports = DATA;
  else root.DATA = DATA;
})(this);
