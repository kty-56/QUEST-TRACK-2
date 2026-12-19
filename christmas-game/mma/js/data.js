/* 게임 데이터 — 기술, 선수, 커리어, 훈련. 밸런스 숫자는 여기서 조절한다. */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};

  const STATS = ['punch', 'kick', 'speed', 'move', 'health', 'stamina', 'wrestling', 'ground', 'defense', 'recovery'];

  /* 타격 기술
   * limb: 판정에 쓰는 신체 부위 표시점, zone: 노리는 부위(head/body/leg)
   * dur: 전체 길이(초), act: 판정이 켜지는 구간(0~1 비율), dmg: 기본 피해, st: 스태미나 소모
   * pow: 위력 능력치(punch/kick), step: 공격 중 앞으로 나가는 거리, anim: 애니메이션 이름 */
  const MOVES = {
    jab:       { kind: 'punch', limb: 'lHand',  zone: 'head', dur: 0.36, act: [0.30, 0.52], dmg: 4,  st: 3,  pow: 'punch', step: 0.15, anim: 'jab',      cat: 'jab' },
    cross:     { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.48, act: [0.34, 0.54], dmg: 8,  st: 5,  pow: 'punch', step: 0.2,  anim: 'cross',    cat: 'power' },
    lhook:     { kind: 'punch', limb: 'lHand',  zone: 'head', dur: 0.54, act: [0.36, 0.56], dmg: 10, st: 6,  pow: 'punch', step: 0.1,  anim: 'lhook',    cat: 'power' },
    rhook:     { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.58, act: [0.38, 0.58], dmg: 11, st: 7,  pow: 'punch', step: 0.1,  anim: 'rhook',    cat: 'power' },
    upper:     { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.56, act: [0.40, 0.60], dmg: 12, st: 7,  pow: 'punch', step: 0.12, anim: 'upper',    cat: 'power' },
    body:      { kind: 'punch', limb: 'rHand',  zone: 'body', dur: 0.50, act: [0.36, 0.56], dmg: 7,  st: 5,  pow: 'punch', step: 0.2,  anim: 'body',     cat: 'power' },
    elbow:     { kind: 'punch', limb: 'lElbow', zone: 'head', dur: 0.48, act: [0.36, 0.58], dmg: 12, st: 6,  pow: 'punch', step: 0.15, anim: 'elbow',    cat: 'power', unlock: 'elbow' },
    lowkick:   { kind: 'kick',  limb: 'rShin',  zone: 'leg',  dur: 0.60, act: [0.38, 0.60], dmg: 7,  st: 6,  pow: 'kick',  step: 0.1,  anim: 'lowkick',  cat: 'kick' },
    midkick:   { kind: 'kick',  limb: 'rShin',  zone: 'body', dur: 0.70, act: [0.40, 0.60], dmg: 12, st: 9,  pow: 'kick',  step: 0.1,  anim: 'midkick',  cat: 'kick' },
    highkick:  { kind: 'kick',  limb: 'rShin',  zone: 'head', dur: 0.86, act: [0.42, 0.60], dmg: 20, st: 13, pow: 'kick',  step: 0.1,  anim: 'highkick', cat: 'kick', unlock: 'highkick' },
    frontkick: { kind: 'kick',  limb: 'lFoot',  zone: 'body', dur: 0.60, act: [0.38, 0.58], dmg: 9,  st: 7,  pow: 'kick',  step: 0.15, anim: 'frontkick', cat: 'kick', push: 0.9 },
    knee:      { kind: 'kick',  limb: 'rKnee',  zone: 'body', dur: 0.52, act: [0.38, 0.62], dmg: 12, st: 7,  pow: 'kick',  step: 0.25, anim: 'knee',     cat: 'kick' },
    // 산타 특수 기술 (sp: 게이지 소모, cd: 재사용 대기)
    giftpunch: { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.80, act: [0.50, 0.70], dmg: 18, st: 6,  pow: 'punch', step: 0.35, anim: 'giftpunch', cat: 'special', special: true, sp: 35, cd: 8, push: 1.4 },
    powerkick: { kind: 'kick',  limb: 'rShin',  zone: 'head', dur: 1.00, act: [0.50, 0.68], dmg: 26, st: 10, pow: 'kick',  step: 0.3,  anim: 'powerkick', cat: 'special', special: true, sp: 50, cd: 12, unlock: 'powerkick', push: 1.2 },
    sackslam:  { kind: 'punch', limb: 'sack',   zone: 'head', dur: 1.25, act: [0.55, 0.72], dmg: 30, st: 12, pow: 'punch', step: 0.2,  anim: 'sackslam', cat: 'special', special: true, sp: 100, cd: 20, unlock: 'sack', knockdown: 0.6 },
    // 새 기술 (훈련 → 기술에서 해금)
    overhand:  { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.62, act: [0.40, 0.60], dmg: 13, st: 8,  pow: 'punch', step: 0.2,  anim: 'overhand', cat: 'power', unlock: 'overhand' },
    superman:  { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.70, act: [0.48, 0.66], dmg: 11, st: 9,  pow: 'punch', step: 0.65, anim: 'superman', cat: 'power', unlock: 'superman' },
    spinfist:  { kind: 'punch', limb: 'rHand',  zone: 'head', dur: 0.72, act: [0.48, 0.66], dmg: 12, st: 8,  pow: 'punch', step: 0.15, anim: 'spinfist', cat: 'power', unlock: 'spinfist' },
    flyknee:   { kind: 'kick',  limb: 'rKnee',  zone: 'body', dur: 0.78, act: [0.46, 0.66], dmg: 18, st: 12, pow: 'kick',  step: 0.7,  anim: 'flyknee',  cat: 'kick', unlock: 'flyknee', knockdown: 0.15 },
    spinkick:  { kind: 'kick',  limb: 'rFoot',  zone: 'body', dur: 0.82, act: [0.46, 0.64], dmg: 16, st: 11, pow: 'kick',  step: 0.15, anim: 'spinkick', cat: 'kick', unlock: 'spinkick', push: 1.0 },
    // 그라운드 파운딩
    gpunch:    { kind: 'ground', dur: 0.45, act: [0.45, 0.6], dmg: 6, st: 4, pow: 'punch', anim: 'gpunch' }
  };

  /* 난이도 — 반응 시간, 방어/카운터 확률, 공격 정확도, 콤보 길이, 판단 주기 */
  const DIFFS = {
    novice:   { react: 0.50, defend: 0.25, counter: 0.06, accuracy: 0.55, combo: 1, think: 0.9, td: 0.25, sprawl: 0.25, mult: 0.85 },
    normal:   { react: 0.34, defend: 0.45, counter: 0.16, accuracy: 0.72, combo: 2, think: 0.66, td: 0.45, sprawl: 0.45, mult: 0.95 },
    expert:   { react: 0.22, defend: 0.62, counter: 0.30, accuracy: 0.85, combo: 3, think: 0.48, td: 0.62, sprawl: 0.62, mult: 1.0 },
    champion: { react: 0.15, defend: 0.74, counter: 0.42, accuracy: 0.93, combo: 4, think: 0.36, td: 0.75, sprawl: 0.75, mult: 1.05 }
  };
  const DIFF_ORDER = ['novice', 'normal', 'expert', 'champion'];

  /* 전투 스타일 — 선호 거리와 기술 가중치 */
  const STYLES = {
    boxer:     { range: 0.90, w: { jab: 5, cross: 4, lhook: 3, rhook: 3, upper: 2, body: 3, lowkick: 0.3, midkick: 0.2, frontkick: 0.2, knee: 0.3, elbow: 0.3 }, td: 0.05, clinch: 0.1, aggr: 0.6 },
    kickboxer: { range: 1.21, w: { jab: 3, cross: 3, lhook: 2, rhook: 1, upper: 1, body: 1, lowkick: 4, midkick: 4, highkick: 2, frontkick: 2, knee: 2 }, td: 0.05, clinch: 0.3, aggr: 0.6 },
    wrestler:  { range: 1.09,  w: { jab: 3, cross: 2, lhook: 1, rhook: 2, upper: 1, body: 1, lowkick: 1, frontkick: 0.5, knee: 1 }, td: 0.9, clinch: 0.6, aggr: 0.7 },
    mma:       { range: 1.05, w: { jab: 4, cross: 3, lhook: 2, rhook: 2, upper: 1, body: 2, lowkick: 2, midkick: 2, highkick: 1, frontkick: 1, knee: 1, elbow: 1, overhand: 1, spinkick: 0.5 }, td: 0.4, clinch: 0.4, aggr: 0.6 },
    brawler:   { range: 0.94,  w: { jab: 2, cross: 4, lhook: 4, rhook: 5, upper: 3, body: 2, lowkick: 1, knee: 1, overhand: 3, superman: 1 }, td: 0.15, clinch: 0.4, aggr: 0.85 },
    speed:     { range: 1.25,  w: { jab: 5, cross: 3, lhook: 2, lowkick: 3, midkick: 2, frontkick: 3, highkick: 1 }, td: 0.1, clinch: 0.1, aggr: 0.45, hitrun: true },
    tank:      { range: 0.98, w: { jab: 2, cross: 3, rhook: 3, body: 4, upper: 2, frontkick: 2, knee: 1, midkick: 1 }, td: 0.15, clinch: 0.5, aggr: 0.5 },
    grappler:  { range: 1.09,  w: { jab: 3, cross: 2, lowkick: 2, frontkick: 1, knee: 1 }, td: 0.8, clinch: 0.5, aggr: 0.55, subs: true },
    trickster: { range: 1.17,  w: { jab: 3, cross: 2, frontkick: 4, lowkick: 2, body: 2, upper: 1 }, td: 0.2, clinch: 0.2, aggr: 0.45, hitrun: true },
    boss:      { range: 1.09,  w: { jab: 4, cross: 4, lhook: 3, rhook: 4, upper: 3, body: 3, lowkick: 3, midkick: 3, highkick: 2, frontkick: 2, knee: 2, elbow: 2, overhand: 2, flyknee: 1, spinkick: 1, spinfist: 1 }, td: 0.55, clinch: 0.5, aggr: 0.75 }
  };

  const S = (punch, kick, speed, move, health, stamina, wrestling, ground, defense, recovery) =>
    ({ punch, kick, speed, move, health, stamina, wrestling, ground, defense, recovery });

  /* 산타 외형 */
  const SANTA_LOOK = { species: 'santa', scale: 1.0, girth: 1.3, belly: 1, armLen: 0.97, legLen: 0.92, head: 1.08,
    colors: { skin: 0xf1c4a6, top: 0xb3121d, bottom: 0xa5101a, trim: 0xf6f3ee, glove: 0x1d1d1d, boot: 0x141414 } };

  /* 상대 선수 — 이름은 모두 이 게임을 위해 지어낸 가상 인물 */
  const FIGHTERS = {
    marlow:   { name: { ko: '대니 "투피스" 말로', en: 'Danny "Two-Piece" Marlow' }, species: 'human', style: 'boxer', diff: 'novice',
      stats: S(42, 20, 45, 42, 36, 38, 18, 15, 34, 35), h: 178, w: 70,
      look: { species: 'human', outfit: 'boxer', scale: 0.98, girth: 0.95, armLen: 1.03, legLen: 1.0, head: 1,
        colors: { skin: 0xc68a63, top: null, bottom: 0x1b4fd1, trim: 0xffffff, glove: 0xd11b1b, hair: 0x2a1c12, boot: 0x222222 } } },
    waddles:  { name: { ko: '월드워스 경 (펭귄)', en: 'Sir Waddlesworth' }, species: 'penguin', style: 'trickster', diff: 'novice',
      stats: S(30, 38, 42, 30, 38, 40, 22, 25, 42, 40), h: 120, w: 38,
      look: { species: 'penguin', scale: 0.78, girth: 1.35, armLen: 0.8, legLen: 0.6, head: 1.15,
        colors: { skin: 0x16181f, top: 0xf2f2f2, bottom: 0x16181f, trim: 0xff9a1f, glove: 0x16181f, boot: 0xff9a1f } } },
    varo:     { name: { ko: '카이 "정강이 파괴자" 바로', en: 'Kai "Shin Splitter" Varo' }, species: 'human', style: 'kickboxer', diff: 'novice',
      stats: S(40, 52, 50, 50, 42, 45, 22, 20, 40, 40), h: 182, w: 74,
      look: { species: 'human', outfit: 'muay', scale: 1.0, girth: 0.92, armLen: 1.0, legLen: 1.06, head: 0.98,
        colors: { skin: 0xe0b08a, top: null, bottom: 0xd4a017, trim: 0xb3121d, glove: 0x2244cc, hair: 0x111111, boot: 0xffffff } } },
    crumbs:   { name: { ko: '크럼스 맥크리스피 (진저브레드)', en: 'Crumbs McCrispy' }, species: 'gingerbread', style: 'brawler', diff: 'normal',
      stats: S(52, 35, 52, 48, 40, 34, 28, 22, 34, 38), h: 170, w: 66,
      look: { species: 'gingerbread', scale: 0.95, girth: 1.05, armLen: 0.98, legLen: 0.95, head: 1.25,
        colors: { skin: 0xb06a2e, top: 0xb06a2e, bottom: 0xb06a2e, trim: 0xffffff, glove: 0x2ea84a, boot: 0xb06a2e } } },
    dozier:   { name: { ko: '빅 행크 도지어', en: 'Big Hank Dozier' }, species: 'human', style: 'wrestler', diff: 'normal',
      stats: S(46, 32, 40, 44, 55, 55, 62, 52, 46, 45), h: 185, w: 102,
      look: { species: 'human', outfit: 'singlet', scale: 1.03, girth: 1.25, armLen: 0.98, legLen: 0.95, head: 1.02,
        colors: { skin: 0xf0c2a2, top: 0x1a3d8f, bottom: 0x1a3d8f, trim: 0xd0d0d0, glove: 0x111111, hair: 0xb8752e, boot: 0x1a3d8f } } },
    frank:    { name: { ko: '프로스트바이트 프랭크 (눈사람)', en: 'Frostbite Frank' }, species: 'snowman', style: 'tank', diff: 'normal',
      stats: S(54, 40, 34, 34, 68, 50, 45, 35, 50, 55), h: 190, w: 120,
      look: { species: 'snowman', scale: 1.05, girth: 1.45, armLen: 0.95, legLen: 0.85, head: 1.25,
        colors: { skin: 0xf4f8ff, top: 0xf4f8ff, bottom: 0xf4f8ff, trim: 0x1f6e43, glove: 0x6b4423, boot: 0xe6eef8 } } },
    fang:     { name: { ko: '그레이 팽 (늑대)', en: 'Grey Fang' }, species: 'wolf', style: 'speed', diff: 'normal',
      stats: S(54, 56, 66, 68, 52, 60, 40, 42, 55, 52), h: 186, w: 80,
      look: { species: 'wolf', scale: 1.02, girth: 0.95, armLen: 1.02, legLen: 1.05, head: 1.0,
        colors: { skin: 0x7b7f86, top: 0x7b7f86, bottom: 0x2b2b30, trim: 0xd8dade, glove: 0x30343a, boot: 0x5c6066 } } },
    twinkle:  { name: { ko: '타락한 엘프 트윙클', en: 'Twinkle the Fallen' }, species: 'elf', style: 'grappler', diff: 'expert',
      stats: S(48, 58, 66, 64, 50, 62, 60, 70, 58, 55), h: 168, w: 60,
      look: { species: 'elf', scale: 0.92, girth: 0.85, armLen: 1.0, legLen: 1.02, head: 1.0,
        colors: { skin: 0xdcc6b0, top: 0x1f3a24, bottom: 0x241a2e, trim: 0x9b1c31, glove: 0x241a2e, hair: 0xe8e4d8, boot: 0x241a2e } } },
    reyes:    { name: { ko: '마르코 "엔진" 레예스', en: 'Marco "The Engine" Reyes' }, species: 'human', style: 'mma', diff: 'expert',
      stats: S(62, 62, 64, 62, 62, 72, 64, 62, 62, 62), h: 183, w: 84,
      look: { species: 'human', outfit: 'mma', scale: 1.0, girth: 1.05, armLen: 1.02, legLen: 1.0, head: 1,
        colors: { skin: 0xa86b45, top: 0x111111, bottom: 0x111111, trim: 0xe0b020, glove: 0x111111, hair: 0x0a0a0a, boot: 0x111111 } } },
    goliath:  { name: { ko: '에버그린 골리앗 (트리 전사)', en: 'Evergreen Goliath' }, species: 'tree', style: 'kickboxer', diff: 'expert',
      stats: S(64, 72, 50, 50, 74, 64, 52, 48, 64, 60), h: 205, w: 125,
      look: { species: 'tree', scale: 1.12, girth: 1.3, armLen: 1.05, legLen: 1.0, head: 0.95,
        colors: { skin: 0x1f6b35, top: 0x1f6b35, bottom: 0x5b3a1e, trim: 0xf2c230, glove: 0x5b3a1e, boot: 0x4a2f18 } } },
    kodiak:   { name: { ko: '우르사 코디악 (곰)', en: 'Ursa Kodiak' }, species: 'bear', style: 'brawler', diff: 'expert',
      stats: S(76, 60, 56, 52, 80, 68, 74, 64, 66, 64), h: 210, w: 160,
      look: { species: 'bear', scale: 1.14, girth: 1.45, armLen: 1.0, legLen: 0.9, head: 1.12,
        colors: { skin: 0x5a3a22, top: 0x5a3a22, bottom: 0x3a2414, trim: 0x8a6040, glove: 0x2a1a10, boot: 0x3a2414 } } },
    silverback: { name: { ko: '실버백 샘 (고릴라)', en: 'Silverback Sam' }, species: 'gorilla', style: 'brawler', diff: 'champion',
      stats: S(84, 64, 64, 60, 84, 74, 72, 66, 72, 70), h: 195, w: 170,
      look: { species: 'gorilla', scale: 1.1, girth: 1.4, armLen: 1.22, legLen: 0.82, head: 1.0,
        colors: { skin: 0x1c1c1e, top: 0x1c1c1e, bottom: 0x1c1c1e, trim: 0x9a9aa0, glove: 0x111111, boot: 0x2a2a2c } } },
    rudolph:  { name: { ko: '루돌프', en: 'Rudolph' }, species: 'reindeer', style: 'boss', diff: 'champion', boss: true,
      stats: S(86, 84, 72, 68, 92, 86, 82, 78, 80, 78), h: 215, w: 140,
      look: { species: 'reindeer', scale: 1.18, girth: 1.3, armLen: 1.05, legLen: 1.02, head: 1.0,
        colors: { skin: 0x6b4226, top: 0x6b4226, bottom: 0xb3121d, trim: 0xe8d8bc, glove: 0xb3121d, boot: 0x2a1a10 } } }
  };

  /* 커리어 8단계 */
  const CAREER = [
    { key: 'tier1', fights: ['marlow', 'waddles'], purse: 260 },
    { key: 'tier2', fights: ['varo', 'crumbs'], purse: 380 },
    { key: 'tier3', fights: ['dozier', 'frank'], purse: 520 },
    { key: 'tier4', fights: ['fang', 'twinkle'], purse: 700 },
    { key: 'tier5', fights: ['reyes', 'goliath'], purse: 900 },
    { key: 'tier6', fights: ['kodiak'], purse: 1150 },
    { key: 'tier7', fights: ['silverback'], purse: 1400 },
    { key: 'tier8', fights: ['rudolph'], purse: 2500 }
  ];

  /* 랭킹 표에만 나오는 가상의 선수들 */
  const RANK_FILLERS = [
    { ko: '토미 "얼음송곳" 베일', en: 'Tommy "Icepick" Vale' }, { ko: '눈썰매 빌리', en: 'Sledgehammer Billy' },
    { ko: '오로라 "북극광" 린드', en: 'Aurora "Northern Light" Lind' }, { ko: '닥터 너트크래커', en: 'Doc Nutcracker' }
  ];

  /* 훈련 — stat 성장량 */
  const TRAINING = [
    { id: 'punch', name: 'tr_punch', desc: 'tr_punch_d', cost: 60, gains: { punch: 3, speed: 1 }, coach: 'boxing', equip: 'bag' },
    { id: 'kick', name: 'tr_kick', desc: 'tr_kick_d', cost: 60, gains: { kick: 3, speed: 1 }, coach: 'muay', equip: 'pads' },
    { id: 'wrestling', name: 'tr_wrestling', desc: 'tr_wrestling_d', cost: 70, gains: { wrestling: 3, defense: 1 }, coach: 'wrestle', equip: 'mats' },
    { id: 'bjj', name: 'tr_bjj', desc: 'tr_bjj_d', cost: 70, gains: { ground: 3, wrestling: 1 }, coach: 'bjj', equip: 'dummy' },
    { id: 'strength', name: 'tr_strength', desc: 'tr_strength_d', cost: 60, gains: { health: 3, move: 1, punch: 1 }, coach: 'sc', equip: 'sled' },
    { id: 'cardio', name: 'tr_cardio', desc: 'tr_cardio_d', cost: 50, gains: { stamina: 3, recovery: 2 }, coach: 'sc', equip: 'sled' },
    { id: 'defense', name: 'tr_defense', desc: 'tr_defense_d', cost: 60, gains: { defense: 3, move: 1 }, coach: 'boxing', equip: 'mirror' }
  ];
  const COACHES = [
    { id: 'boxing', name: 'co_boxing', cost: 500, trains: 'tr_punch' },
    { id: 'muay', name: 'co_muay', cost: 500, trains: 'tr_kick' },
    { id: 'wrestle', name: 'co_wrestle', cost: 600, trains: 'tr_wrestling' },
    { id: 'bjj', name: 'co_bjj', cost: 600, trains: 'tr_bjj' },
    { id: 'sc', name: 'co_sc', cost: 550, trains: 'tr_strength' }
  ];
  const EQUIPMENT = [
    { id: 'bag', name: 'eq_bag', desc: 'eq_desc_bag', cost: 300 },
    { id: 'pads', name: 'eq_pads', desc: 'eq_desc_pads', cost: 300 },
    { id: 'mats', name: 'eq_mats', desc: 'eq_desc_mats', cost: 350 },
    { id: 'dummy', name: 'eq_dummy', desc: 'eq_desc_dummy', cost: 350 },
    { id: 'sled', name: 'eq_sled', desc: 'eq_desc_sled', cost: 320 },
    { id: 'mirror', name: 'eq_mirror', desc: 'eq_desc_mirror', cost: 300 }
  ];
  const GYM = { maxLevel: 5, cap: lvl => 50 + lvl * 10, cost: lvl => [0, 400, 900, 1600, 2600][lvl] || 0 };
  const UNLOCKS = [
    { id: 'highkick', name: 'sk_highkick', desc: 'sk_highkick_d', cost: 200, req: ['kick', 46] },
    { id: 'elbow', name: 'sk_elbow', desc: 'sk_elbow_d', cost: 200, req: ['punch', 46] },
    { id: 'bodylock', name: 'sk_bodylock', desc: 'sk_bodylock_d', cost: 250, req: ['wrestling', 48] },
    { id: 'powerkick', name: 'sk_powerkick', desc: 'sk_powerkick_d', cost: 450, req: ['kick', 55] },
    { id: 'subs', name: 'sk_subs', desc: 'sk_subs_d', cost: 400, req: ['ground', 55] },
    { id: 'sack', name: 'sk_sack', desc: 'sk_sack_d', cost: 700, req: ['punch', 62] },
    { id: 'overhand', name: 'sk_overhand', desc: 'sk_overhand_d', cost: 220, req: ['punch', 44] },
    { id: 'superman', name: 'sk_superman', desc: 'sk_superman_d', cost: 300, req: ['move', 48] },
    { id: 'spinfist', name: 'sk_spinfist', desc: 'sk_spinfist_d', cost: 320, req: ['speed', 50] },
    { id: 'flyknee', name: 'sk_flyknee', desc: 'sk_flyknee_d', cost: 420, req: ['kick', 54] },
    { id: 'spinkick', name: 'sk_spinkick', desc: 'sk_spinkick_d', cost: 380, req: ['kick', 50] }
  ];
  // 기술 강화 대상 (훈련 → 기술 탭에 나오는 순서)
  const STRIKES = ['jab', 'cross', 'lhook', 'rhook', 'upper', 'body', 'elbow', 'overhand', 'superman', 'spinfist',
    'lowkick', 'midkick', 'highkick', 'frontkick', 'knee', 'flyknee', 'spinkick', 'giftpunch', 'powerkick', 'sackslam'];
  // 힘·속도 강화: 단계마다 힘 +10%, 속도 +6% (최대 5단계)
  const UPGRADE = { max: 5, powPer: 0.10, spdPer: 0.06, cost: lv => 60 + lv * 60 };

  /* 산타 싸움 스타일 (룰렛) — 실제 경기 능력에 곱해진다 */
  const SANTA_STYLES = [
    { id: 'allround', w: 30, rar: 'common', mod: {} },
    { id: 'boxer', w: 16, rar: 'rare', mod: { punchDmg: 1.15, punchSpd: 1.1 } },
    { id: 'kicker', w: 16, rar: 'rare', mod: { kickDmg: 1.15, kickSpd: 1.1 } },
    { id: 'wrestler', w: 14, rar: 'rare', mod: { td: 0.15, clinch: 0.15, ground: 0.1 } },
    { id: 'tank', w: 10, rar: 'epic', mod: { taken: 0.85, move: 0.95 } },
    { id: 'speedster', w: 8, rar: 'epic', mod: { move: 1.15, punchSpd: 1.08, kickSpd: 1.08 } },
    { id: 'marathon', w: 8, rar: 'epic', mod: { stCost: 0.8, stRegen: 1.25 } },
    { id: 'jiujitsu', w: 6, rar: 'epic', mod: { sub: 0.15, ground: 0.2 } },
    { id: 'reindeer', w: 2, rar: 'legend', mod: { punchDmg: 1.15, kickDmg: 1.15, taken: 0.9, stRegen: 1.15 } }
  ];
  const ROULETTE_COST = 100;

  /* 조작 — 기본 키 (설정에서 바꿀 수 있음) */
  const KEYS_EXPERT = {
    up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
    jab: 'KeyJ', cross: 'KeyK', lhook: 'KeyU', rhook: 'KeyI', upper: 'KeyO', body: 'KeyH', elbow: 'KeyL',
    lowkick: 'KeyN', midkick: 'KeyM', highkick: 'Comma', frontkick: 'KeyB', knee: 'KeyY',
    guard: 'Space', bodyguard: 'KeyC', slipL: 'KeyQ', slipR: 'KeyE', back: 'ShiftLeft',
    clinch: 'KeyF', takedown: 'KeyG', special1: 'KeyR', special2: 'KeyT', special3: 'KeyV', taunt: 'KeyX',
    overhand: 'Digit1', superman: 'Digit2', spinfist: 'Digit3', flyknee: 'Digit4', spinkick: 'Digit5'
  };
  const KEYS_EASY = {
    up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
    attack: 'KeyJ', strong: 'KeyK', guard: 'Space', dodge: 'ShiftLeft', grapple: 'KeyF', special: 'KeyR', taunt: 'KeyX'
  };

  MMA.Data = { STATS, MOVES, DIFFS, DIFF_ORDER, STYLES, FIGHTERS, SANTA_LOOK, CAREER, RANK_FILLERS, TRAINING, COACHES, EQUIPMENT, GYM, UNLOCKS, STRIKES, UPGRADE, SANTA_STYLES, ROULETTE_COST, KEYS_EXPERT, KEYS_EASY };
})();
