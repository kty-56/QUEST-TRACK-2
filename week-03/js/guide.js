// 길잡이: 첫 한 마리를 낚아 팔 때까지의 안내, 그다음부터 하나씩 주는 할 일, 지금 무엇을 누를지, 왜 놓쳤는지.
// 규칙은 하나도 안 바꾼다. 여기는 알려 주기만 한다
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const DATA = node ? require('./data.js') : root.DATA, Progress = node ? require('./progress.js') : root.Progress, Fishing = node ? require('./fishing.js') : root.Fishing;

  // ---- 첫 낚시 안내 ----
  const STEPS = ['look', 'walk', 'cast', 'wait', 'hook', 'reel', 'bag', 'sell'], GIFT = 150;
  // 지금 어느 단계인지. 외워 둔 순서가 아니라 벌어진 일을 보고 정하므로 놓치면 저절로 던지기로 돌아간다
  // now = { looked 0~1, near(노란 빛에 닿았나), phase, caught(살림망에 든 수), sold, tab }
  function step(was, now) {
    if (now.sold) return 'end';
    if (now.phase === 'reeling') return 'reel';
    if (now.phase === 'bite') return 'hook';
    if (now.phase === 'waiting') return 'wait';
    if (now.caught) return now.tab === 'bag' ? 'sell' : 'bag';
    if (now.phase === 'charge' || now.phase === 'flying') return 'cast';
    if (was === 'look' && now.looked < 1) return 'look';
    return (was === 'look' || was === 'walk') && !now.near ? 'walk' : 'cast';
  }

  // ---- 할 일 ----
  // open: 어느 창에서 하는지, at: 그 창의 무엇을 누르는지, buy: 사는 것이면 코인이 얼마나 모였는지를 보여 준다
  const list = kind => DATA[{ rod: 'rods', reel: 'reels', bait: 'baits' }[kind]];
  const has = (kind, id) => s => Number(list(kind).slice(list(kind).findIndex(x => x.id === id)).some(x => s.own[kind].includes(x.id)));
  const buy = (kind, id, coin, why) => {
    const x = list(kind).find(x => x.id === id);
    return { id, text: `${x.name} 사기`, why: why || x.desc, open: 'shop', at: `${kind}:${id}`, have: has(kind, id), need: 1, buy: x, coin };
  };
  const visit = (id, coin, why) => ({ id, text: `${DATA.places.find(p => p.id === id).name}에서 한 마리 잡기`, why, open: 'map', at: `place:${id}`, have: s => Progress.found(s, id), need: 1, coin });
  const dex = (need, coin) => ({ id: 'dex' + need, text: `도감 ${need}종 채우기`, why: '낚시터, 시간, 날씨마다 다른 고기가 나와', open: 'dex', have: s => Progress.known(s).length, need, coin });
  const stat = (id, key, need, text, why, coin, more) => ({ id, text, why, have: s => s.stats[key], need, coin, ...more });
  const tier = r => s => Progress.known(s).filter(k => k.rarity >= r).length;

  const DEX = DATA.all.filter(k => k.rarity < 6).length;
  const GOALS = [
    buy('bait', 'paste', 60, '입질이 훨씬 빨라져'),
    stat('five', 'total', 5, '물고기 5마리 잡기', '찌가 쑥 들어가면 바로 눌러', 100),
    { id: 'forge', text: '낚싯대 강화하기', why: '강화하면 줄이 덜 팽팽해져', open: 'gear', at: 'forge:rod', have: Progress.topPlus, need: 1, coin: 100 },
    stat('perfect', 'perfect', 3, '완벽한 챔질 3번', '찌가 들어가는 순간 누르면 고기가 지친 채로 걸려', 120),
    stat('quest', 'quests', 1, '과제 하나 끝내기', '과제는 늘 세 개 있고, 끝내면 새로 나와', 120, { open: 'quests' }),
    visit('river', 150, '낚시터마다 사는 물고기가 달라'),
    stat('boat', 'boat', 1, '배 타고 한 마리 잡기', '물가에 매어 둔 배를 타고 멀리 나가 봐', 200),
    buy('rod', 'glass', 150),
    dex(10, 200),
    buy('reel', 'light', 200),
    visit('sea', 200, '어종이 제일 많은 곳이야'),
    buy('rod', 'carbon', 300),
    stat('big', 'big', 1, '월척 낚기', '던질 때 노란 칸에서 놓으면 큰 놈이 잘 물어', 300),
    { id: 'rare', text: '희귀 등급 물고기 잡기', why: '멀리 던질수록 귀한 고기가 잘 물어', have: tier(3), need: 1, coin: 300 },
    buy('bait', 'lure', 300),
    { id: 'plus5', text: '장비 하나를 +5 까지 강화', why: '+5 가 되면 보너스 능력이 붙어', open: 'gear', at: 'forge:rod', have: Progress.topPlus, need: 5, coin: 400 },
    dex(20, 400),
    visit('blossom', 500, 'Lv.5 부터 갈 수 있어. 비단잉어가 산다'),
    { id: 'eight', text: '레벨 8 되기', why: '설산 빙호가 열려', have: s => Progress.level(s.xp).level, need: 8, coin: 500 },
    visit('glacier', 600, '값이 비싼 대신 고기가 힘이 세'),
    buy('reel', 'marine', 700),
    dex(30, 800),
    stat('shiny', 'shiny', 1, '반짝이 낚기', '가끔 색이 다른 물고기가 물어. 4배 비싸', 800),
    buy('rod', 'pro', 900),
    { id: 'hero', text: '영웅 등급 물고기 잡기', why: '물고기 떼가 모인 곳에 던져 봐', have: tier(4), need: 1, coin: 1000 },
    dex(50, 1000),
    { id: 'myth', text: '전설 등급 물고기 잡기', why: '도감에서 언제 나오는지 볼 수 있어', open: 'dex', have: tier(5), need: 1, coin: 1500 },
    buy('reel', 'golden', 1500),
    { id: 'plus10', text: '장비 하나를 +10 까지 강화', why: '+10 이면 능력이 하나 더 붙어', open: 'gear', at: 'forge:rod', have: Progress.topPlus, need: 10, coin: 2000 },
    buy('rod', 'legend', 2000),
    dex(80, 2500),
    visit('reef', 2500, 'Lv.12 부터 갈 수 있어. 열대어가 산다'),
    stat('mutant', 'mutant', 1, '돌연변이 낚기', '색이 통째로 다른 물고기야. 값이 몇 배로 뛰어', 3000),
    visit('oasis', 3200, 'Lv.15 부터 갈 수 있어. 모래 바다 한가운데 샘이야'),
    visit('volcano', 4000, 'Lv.18 부터 갈 수 있어. 용암 옆에 사는 고기들이야'),
    dex(120, 6000),
    visit('swamp', 6000, 'Lv.24 부터 갈 수 있어. 반딧불이 뜨는 밤이 좋아'),
    visit('cave', 9000, 'Lv.30 부터 갈 수 있어. 수정이 빛나는 물속에 눈 없는 고기가 산다'),
    dex(200, 12000),
    visit('temple', 14000, 'Lv.36 부터 갈 수 있어. 가라앉은 신전 기둥 사이에 던져 봐'),
    visit('wreck', 18000, 'Lv.42 부터 갈 수 있어. 크라켄이 나온다는 바다야'),
    visit('cloud', 24000, 'Lv.50 부터 갈 수 있어. 구름 위에 뜬 호수야'),
    dex(300, 26000),
    { id: 'myths', text: '전설 물고기 5종 모으기', why: '도감에서 언제 나오는지 볼 수 있어', open: 'dex', have: tier(5), need: 5, coin: 4000 },
    { id: 'mythic', text: '신화 등급 물고기 잡기', why: '이야기에만 나오는 고기야. 아주 가끔 물어', open: 'dex', have: tier(6), need: 1, coin: 40000 },
    { id: 'dex' + DEX, text: `도감 ${DEX}종 채우기`, why: '신화 등급은 빼고 전부 모으면 돼', open: 'dex', have: s => Progress.known(s).filter(k => k.rarity < 6).length, need: DEX, coin: 50000 }
  ];
  const reached = (g, save) => g.have(save) >= g.need;

  // 안내가 끝났을 때, 그리고 전부터 하던 사람이 처음 켰을 때: 이미 한 것은 보상 없이 넘긴다
  function begin(save) {
    const g = GOALS.find(g => !reached(g, save));
    save.guide = { learned: true, goal: g ? g.id : 'end' };
  }
  // 이룬 할 일을 차례로 넘기며 보상을 준다. 넘긴 것들을 돌려준다
  function settle(save) {
    const done = [];
    if (!save.guide.learned) return done;
    for (let i = GOALS.findIndex(g => g.id === save.guide.goal); i >= 0 && i < GOALS.length && reached(GOALS[i], save);) {
      Progress.earn(save, GOALS[i].coin);
      done.push(GOALS[i++]);
      save.guide.goal = i < GOALS.length ? GOALS[i].id : 'end';
    }
    return done;
  }
  // 화면에 보여 줄 지금 할 일. 다 했으면 null
  function goal(save) {
    const g = save.guide.learned && GOALS.find(g => g.id === save.guide.goal);
    if (!g) return null;
    const view = { id: g.id, text: g.text, why: g.why, open: g.open || '', at: g.at || '', coin: g.coin, have: Math.min(g.need, g.have(save)), need: g.need, unit: '', ready: false };
    if (!g.buy) return view;
    const { price, lv = 1 } = g.buy;
    if (Progress.level(save.xp).level < lv) return Object.assign(view, { why: `Lv.${lv}부터 살 수 있어`, have: Progress.level(save.xp).level, need: lv, unit: '레벨', open: '', at: '' });
    return Object.assign(view, { have: save.coins >= price ? price : save.coins, need: price, unit: '코인', ready: save.coins >= price, why: save.coins >= price ? '지금 살 수 있어' : view.why });
  }

  // ---- 단추에 찍는 점: 지금 눌러 볼 만한 것이 있을 때만 ----
  function dots(save, room = Progress.BAG_MAX) {
    const g = Progress.gear(save), cost = kind => Progress.upgradeCost(kind, g[kind].id, g[kind].plus);
    return {
      bag: save.bag.length >= room - 4,
      shop: Progress.advise(save).filter(a => !a.locked && !a.lack).map(a => a.item.id).join(),
      gear: ['rod', 'reel'].filter(kind => cost(kind) !== null && cost(kind) <= Number(save.coins) * .5).map(kind => kind + g[kind].plus).join()
    };
  }

  // ---- 싸울 때 지금 할 것 ----
  // act: hold(감기) · let(놓기), side: 'left' | 'right'(버틸 쪽). 많이 낚아 본 사람(coach 끔)에게는 급한 것만 말한다
  let pulling = true;
  function tell(f, coach) {
    const side = f.mood === 'run' && f.dir ? (f.dir > 0 ? 'left' : 'right') : '';
    if (f.t < .05) pulling = true;
    if (f.tension > Fishing.SWEET[1] - .05 || f.strain > 0) pulling = false;
    else if (f.tension < Fishing.SWEET[0] + .08) pulling = true;
    const act = f.mood === 'tired' ? 'hold' : f.mood === 'jump' ? 'let' : pulling ? 'hold' : 'let';
    const out = (word, tone, more) => ({ word, tone, act, side, ...more });
    if (f.mood === 'jump') return out(f.jumpT < 0 ? '뛴다! 놔!' : '놓고 기다려', 'jump');
    if (f.mood === 'tired') return out('지쳤다! 쭉 감아!', 'good');
    if (f.strain > 0 || (!side && f.tension > .88)) return out(side ? `끊어진다! 놓고 ${side === 'left' ? '왼쪽' : '오른쪽'}으로!` : '끊어진다! 놔!', 'bad');
    if (side) return out(`${side === 'left' ? '왼쪽' : '오른쪽'}으로 버텨!`, 'run');
    if (f.tension < .12) return out('빠진다! 감아!', 'bad');
    return out(coach ? (act === 'hold' ? '감아' : '잠깐 놔') : '', '');
  }

  // ---- 놓친 까닭과 고치는 법 ----
  function why(kind, f, touch) {
    const keys = touch ? '조이스틱을 반대쪽으로 밀어서' : 'A 나 D 를 눌러서 반대쪽으로';
    switch (kind) {
      case 'snap': return ['줄이 끊어졌어', f.mood === 'run' ? `옆으로 달아날 때는 ${keys} 버텨` : f.mood === 'jump' ? '물고기가 뛰면 손을 놔야 해' : '빨간 칸에 닿기 전에 잠깐 놔'];
      case 'slip': return ['바늘이 빠졌어', '줄이 헐렁하면 빠져. 다시 감아서 초록 칸에 둬'];
      case 'missed': return ['입질을 놓쳤어', '찌가 물속으로 쑥 들어가면 바로 눌러'];
      case 'early': return ['너무 빨랐어', '톡톡 건드릴 때는 참고, 쑥 들어갈 때 눌러'];
      case 'spook': return ['고기가 놀랐어', '흔들었으면 1초쯤 쉬었다가 또 눌러'];
      default: return ['', ''];
    }
  }

  const Guide = { STEPS, GIFT, GOALS, step, begin, settle, goal, dots, tell, why };
  if (node) module.exports = Guide;
  else root.Guide = Guide;
})(this);
