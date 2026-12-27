'use strict';
// 균형 재기. 실행: week-03 폴더에서  node tests/balance.js  (20초 안에 끝난다. 싸움만 보려면 뒤에 "싸움")
// 실력이 중간인 낚시꾼(반응 0.23초, 가끔 실수)이 게임 규칙 그대로 12시간을 놀며 언제 무엇을 얻는지 잰다.
// 목표를 벗어난 줄에는 ✘ 가 붙고 끝날 때 오류로 끝난다.
const DATA = require('../js/data.js');
const Env = require('../js/env.js');
const Fishing = require('../js/fishing.js');
const Progress = require('../js/progress.js');
const Guide = require('../js/guide.js');
const Save = require('../js/save.js');

// 목표는 기본 길(네 낚싯대와 네 릴)로 잰다. 능력이 붙은 나머지 낚싯대는 취향대로 사는 덤이다
const only = (list, ids) => list.filter(x => ids.includes(x.id));
const PATH = only(DATA.rods, ['bamboo', 'carbon', 'pro', 'legend']), REELS = only(DATA.reels, ['basic', 'light', 'marine', 'golden']), BAITS = only(DATA.baits, ['worm', 'paste', 'lure', 'shrimp', 'gold']);
const HATS = only(DATA.hats, ['none', 'straw', 'cap', 'beanie', 'crown']), FLOATS = DATA.floats.filter(x => x.price <= 14000);
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const DT = 1 / 30;
// slow: 보고 움직이기까지, high·low: 놓고 감는 장력, wobble: 그 눈대중이 흔들리는 폭, steer·hop: 버틸 방향·점프를 알아챌 확률
const SKILL = {
  초보: { slow: .32, high: .82, low: .45, wobble: .12, steer: .45, hop: .55, miss: .08, cast: .5 },
  중간: { slow: .23, high: .78, low: .52, wobble: .07, steer: .8, hop: .85, miss: .03, cast: .75 },
  고수: { slow: .17, high: .8, low: .6, wobble: .04, steer: .95, hop: .97, miss: 0, cast: .9 }
};

// 한 번 던져서 끝날 때까지. 사람은 조금 늦게 보고 움직인다
function fishOnce(f, ctx, me, rand, { dt = DT, fish } = {}) {
  let time = 0, fight = 0, runs = 0, jumps = 0, holding = false;
  const go = input => { time += dt; return Fishing.step(f, dt, input, ctx, rand); };
  Fishing.press(f, ctx, rand);
  const aim = Math.min(.6, .6 * (me.cast + rand() * (1.08 - me.cast)));
  while (f.t < aim) go({});
  Fishing.release(f, ctx, rand);
  while (f.phase === 'flying') go({});
  if (fish) f.fish = fish;
  const teaser = rand() < .35;
  let nextTease = 1.6;
  while (f.phase === 'waiting') {
    const e = go({});
    if (e === 'nibble' && rand() < me.miss) Fishing.press(f, ctx, rand);
    else if (teaser && f.t > nextTease && f.nibble <= 0 && f.phase === 'waiting') { Fishing.press(f, ctx, rand); nextTease = f.t + 1.4 + rand(); }
  }
  const react = me.slow + rand() * .25 + (rand() < me.miss ? .8 : 0);
  let end = null;
  while (f.phase === 'bite') { end = go({}) || end; if (f.phase === 'bite' && f.t >= react) Fishing.press(f, ctx, rand); }
  const seen = [], late = Math.max(1, Math.round(me.slow / dt));
  let high = me.high, low = me.low, notice = true, mood = '', wasDir = 0;
  while (f.phase === 'reeling' && fight < 180) {
    seen.push([f.tension, f.mood, f.dir]);
    const [tension, now, dir] = seen.length > late ? seen.shift() : [.45, 'calm', 0];
    if (now !== mood || dir !== wasDir) { mood = now; wasDir = dir; notice = rand() < (now === 'jump' ? me.hop : me.steer); }
    if (now === 'tired') holding = true;
    else if (now === 'jump' && notice) holding = false;
    else if (holding ? tension > high - (now === 'run' ? .08 : 0) : tension < low) {
      holding = !holding;
      high = me.high + (rand() - .5) * 2 * me.wobble;
      low = me.low + (rand() - .5) * 2 * me.wobble;
    }
    end = go({ holding, side: now === 'run' && notice ? -dir : 0 });
    fight += dt;
    if (end === 'run') runs++;
    if (end === 'jump') jumps++;
  }
  return { time, fight, runs, jumps, end, won: f.phase === 'caught' };
}

// ---- 싸움 ----
const gearOf = (rod, reel, plus = 0) => ({ rod: Progress.stats('rod', rod, plus), reel: Progress.stats('reel', reel, plus) });
const FIT = { 1: gearOf('bamboo', 'basic'), 2: gearOf('bamboo', 'basic'), 3: gearOf('carbon', 'light', 2), 4: gearOf('pro', 'marine'), 5: gearOf('pro', 'marine', 5) };

function fights(rarity, gear, me, n, { dt = DT, style } = {}) {
  const rand = seeded(rarity * 1000 + 7), fits = k => k.rarity === rarity && (!style || k.style === style);
  const kinds = DATA.places.flatMap(p => DATA.fish[p.id].filter(fits).map(k => [k, p.id]));
  const got = [], out = { snap: 0, slip: 0, missed: 0, caught: 0 };
  for (let i = 0; i < n; i++) {
    const [kind, place] = kinds[i % kinds.length], ctx = { place, band: 'day', weather: 'clear', level: 20, ...gear, bait: DATA.baits[0] };
    const fish = Fishing.make(kind, Math.round(kind.minCm + (kind.maxCm - kind.minCm) * Math.pow(rand(), 1.4)), place);
    const r = fishOnce(Fishing.create(), ctx, me, rand, { dt, fish });
    out[r.end]++;
    if (r.won) got.push(r);
  }
  const mean = key => got.reduce((s, r) => s + r[key], 0) / (got.length || 1);
  const times = got.map(r => r.fight).sort((a, b) => a - b), part = p => times[Math.floor(times.length * p)] || 0;
  const hooked = n - out.missed;
  return { win: got.length / hooked, snap: out.snap / hooked, slip: out.slip / hooked, fight: mean('fight'), p10: part(.1), p90: part(.9), runs: mean('runs'), jumps: mean('jumps') };
}

// every 초마다 눌러 보며 입질을 기다린다(톡톡이 보이면 0.25초 뒤에는 멈춘다)
function waits(every, n) {
  const rand = seeded(77), ctx = { place: 'lake', band: 'day', weather: 'clear', level: 1, ...gearOf('bamboo', 'basic'), bait: DATA.baits[0] };
  let time = 0, early = 0;
  for (let i = 0; i < n; i++) {
    const f = Fishing.create();
    Fishing.press(f, ctx, rand); Fishing.step(f, .5, {}, ctx, rand); Fishing.release(f, ctx, rand);
    while (f.phase === 'flying') Fishing.step(f, DT, {}, ctx, rand);
    for (let next = every; f.phase === 'waiting'; time += DT, next -= DT) {
      Fishing.step(f, DT, {}, ctx, rand);
      if (!every || next > 0 || f.phase !== 'waiting' || (f.nibble > 0 && f.nibble < .1)) continue;
      next = every;
      if (Fishing.press(f, ctx, rand) === 'early') early++;
    }
  }
  return { mean: time / n, early: early / n };
}

// ---- 살아 보기 ----
function life(seed, hours) {
  const rand = seeded(seed), me = SKILL.중간, save = Save.blank(), start = Math.floor(rand() * 1e9) * 1000;
  // firsts: 무엇을 몇 분에 처음 얻었나, fresh: 새것이 생긴 때, log: 10분마다 [번 돈, 경험치, 레벨, 돈이 온 곳]
  const firsts = {}, fresh = [], log = [], caught = [0, 0, 0, 0, 0, 0], from = { 판매: 0, 과제: 0, 업적: 0, 고물: 0, 할일: 0 };
  let time = 0, place = 'lake', stay = 600, casts = 0;
  const mark = (name, isNew) => {
    if (!(name in firsts)) firsts[name] = time / 60;
    if (isNew) fresh.push([time / 60, name]);
  };
  const told = r => {
    for (const q of r.quests) from.과제 += q.reward;
    for (const a of r.achievements) { from.업적 += a.reward; mark('업적 ' + a.name, true); }
  };
  Progress.quests(save, rand);
  Progress.daily(save, 'x');
  Progress.earn(save, Guide.GIFT);
  Guide.begin(save);

  function shop() {
    const lv = Progress.level(save.xp).level, bagWorth = save.bag.reduce((s, b) => s + b.worth, 0);
    const wants = [];
    for (const [kind, list] of [['rod', PATH], ['reel', REELS], ['bait', BAITS]])
      for (const x of list) if (!save.own[kind].includes(x.id) && (x.lv || 1) <= lv) wants.push([kind, x]);
    const need = ([kind, x]) => x.price * (kind === 'bait' && x.id !== 'paste' ? 1.4 : 1); // 귀한 미끼보다 낚싯대와 릴을 먼저 산다
    wants.sort((a, b) => need(a) - need(b));
    const goal = wants[0], step = next(), price = goal ? goal[1].price : step ? step.cost : Infinity;
    if (save.bag.length < 15 && save.coins + bagWorth < price) return; // 살림망이 찼거나, 팔면 다음 것을 살 수 있을 때 판다
    from.판매 += Progress.sell(save, 'all', Env.market(start + time * 1000)).coins;
    told(Progress.settle(save, rand));
    time += 8;
    for (const [kind, x] of wants) if (Progress.buy(save, kind, x.id) === 'bought') { mark(x.name, true); time += 6; }
    // 다음 살 것이 있으면 가진 돈의 4분의 1만 강화에 쓴다. 새것이 한참 없으면 심심해서 조금 더 쓴다
    const bored = Math.min(1, (time / 60 - (fresh.length ? fresh[fresh.length - 1][0] : 0)) / 15);
    const saving = PATH.concat(REELS, BAITS).some(x => x.price && (x.lv || 1) <= lv + 1 && !Object.values(save.own).flat().includes(x.id));
    for (let cut = saving ? .25 + .45 * bored : 1; ;) {
      const n = next();
      if (!n || n.cost > save.coins * cut) break;
      time += 4;
      if (n.name) { Progress.buy(save, n.kind, n.id); mark(n.name, true); continue; }
      Progress.upgrade(save, n.kind, n.id);
      told(Progress.settle(save, rand));
      mark(`${n.id} +${Progress.plusOf(save, n.kind, n.id)}`, true);
    }
  }
  // 싼 것부터 강화하되 지금 쓰는 것을 먼저 친다. 모자와 찌도 그 사이에 하나씩 산다
  function next() {
    const list = [];
    for (const kind of ['rod', 'reel']) for (const id of save.own[kind]) {
      const cost = Progress.upgradeCost(kind, id, Progress.plusOf(save, kind, id));
      if (cost !== null) list.push({ kind, id, cost, used: save.use[kind] === id });
    }
    const lv = Progress.level(save.xp).level;
    for (const [kind, all] of [['hat', HATS], ['float', FLOATS]]) for (const x of all)
      if (!save.own[kind].includes(x.id) && (x.lv || 1) <= lv) list.push({ kind, id: x.id, name: x.name, cost: x.price });
    return list.sort((a, b) => a.cost * (a.used ? .5 : 1) - b.cost * (b.used ? .5 : 1))[0];
  }

  while (time < hours * 3600) {
    const now = start + time * 1000, lv = Progress.level(save.xp).level, market = Env.market(now);
    if (stay <= 0) {
      const open = DATA.places.filter(p => p.lv <= lv).map(p => p.id);
      const far = DATA.places.filter(p => p.lv > 1 && p.lv <= lv).map(p => p.id);
      place = far.length && rand() < .5 ? far[far.length - 1 - Math.floor(rand() * Math.min(2, far.length))] : open.includes(market.place) && rand() < .4 ? market.place : open[Math.floor(rand() * open.length)];
      stay = 500 + rand() * 500;
      time += 12;
    }
    const gear = Progress.gear(save);
    const ctx = { place, band: Env.band(Env.hour(now)), weather: Env.weather(now), level: lv, rod: gear.rod, reel: gear.reel, bait: gear.bait };
    const f = Fishing.create(), before = time, r = fishOnce(f, ctx, me, rand);
    time += r.time + 2.2 + rand() * 3 + (rand() < .08 ? 20 : 0); // 카드를 보고, 둘러보고, 가끔 말도 한다
    casts++;
    if (r.won) {
      const got = Progress.record(save, f.fish, { place, band: ctx.band, weather: ctx.weather, perfect: f.perfect, market }, rand);
      caught[f.fish.rarity]++;
      if (got.first) mark(f.fish.name, true);
      if (got.shiny) mark('반짝이', !('반짝이' in firsts));
      if (got.levelUp) { mark('레벨 ' + got.levelUp); if (got.unlocks.length) fresh.push([time / 60, 'Lv' + got.levelUp]); }
      from.고물 += got.coins;
      if (got.sold) from.판매 += got.sold.coins;
      told(got);
      shop();
      for (const g of Guide.settle(save)) { from.할일 += g.coin; mark('할 일 ' + g.id); }
    }
    stay -= time - before;
    while (log.length <= time / 600) log.push([save.stats.earned, save.xp, Progress.level(save.xp).level, { ...from }]);
    if (save.own.rod.length + save.own.reel.length === 8) {
      if (save.plus['rod:legend'] === 10 && save.plus['reel:golden'] === 10) mark('마지막 장비 +10');
      if (!next()) mark('전부 강화');
    }
  }
  return { save, firsts, fresh, caught, log, casts };
}

// ---- 표 ----
const pct = x => (Math.round(x * 100) + '%').padStart(4), num = (x, w = 0) => x.toFixed(1).padStart(w);
const show = m => (m === Infinity ? '못 함' : m < 100 ? Math.round(m) + '분' : num(m / 60) + '시간');

function fightTables() {
  console.log('싸움 (맞는 장비, 어종 고루 섞어서)\n등급  실력  잡음  끊김  빠짐    평균    10~90%        내달림 점프');
  for (const r of [1, 2, 3, 4, 5]) for (const who of Object.keys(SKILL)) {
    const g = fights(r, FIT[r], SKILL[who], 300);
    console.log(`${DATA.rarity[r].name}  ${who}  ${pct(g.win)}  ${pct(g.snap)}  ${pct(g.slip)}  ${num(g.fight, 5)}초 ${num(g.p10, 5)}~${num(g.p90).padEnd(4)}초  ${num(g.runs, 4)}  ${num(g.jumps)}`);
  }
  console.log('\n성격별 (희귀, 중간 실력)');
  for (const style of Object.keys(DATA.styles)) {
    const g = fights(3, FIT[3], SKILL.중간, 300, { style });
    console.log(`${style.padEnd(7)} 잡음 ${pct(g.win)}  ${num(g.fight)}초  내달림 ${num(g.runs)}  점프 ${num(g.jumps)}`);
  }
  console.log('\n기다림 (지렁이, 입질까지)');
  for (const [name, every] of [['가만히', 0], ['1.3초마다 유혹', 1.3], ['마구 누르기', .3]]) {
    const w = waits(every, 600);
    console.log(`${name}: 평균 ${num(w.mean)}초  헛챔질로 놀람 ${num(w.early)}번/마리`);
  }
  console.log('\n장비 안 맞을 때 (중간 실력)');
  for (const [name, r, ...gear] of [['희귀 · 시작 장비', 3, 'bamboo', 'basic'], ['영웅 · 카본', 4, 'carbon', 'light'], ['전설 · 시작 장비', 5, 'bamboo', 'basic'],
    ['전설 · 카본+5', 5, 'carbon', 'light', 5], ['전설 · 타이라바대', 5, 'legend', 'golden'], ['전설 · 타이라바대+10', 5, 'legend', 'golden', 10]]) {
    const g = fights(r, gearOf(...gear), SKILL.중간, 300);
    console.log(`${name}: 잡음 ${pct(g.win)}  ${num(g.fight)}초`);
  }
  console.log('\n화면 속도가 달라도 (희귀, 중간)');
  for (const dt of [1 / 144, 1 / 60, 1 / 30, .1]) {
    const g = fights(3, FIT[3], SKILL.중간, 300, { dt });
    console.log(`dt ${dt.toFixed(4)}: 잡음 ${pct(g.win)}  ${num(g.fight)}초`);
  }
}

const GOALS = [['스피닝 릴 2000번', 0, 12], ['카본 낚싯대', 10, 15], ['레벨 5', 10, 20], ['레벨 8', 35, 60], ['바다 장구통 릴', 30, 60], ['토너먼트 스피닝대', 50, 75],
  ['소형 전동 릴', 120, 210], ['참돔 타이라바대', 180, 240], ['마지막 장비 +10', 240, 600], ['전부 강화', 480, 690]];

// 다 강화하기 전까지 새것 없이 지낸 가장 긴 시간 [분, 언제부터]
function longestGap({ fresh, firsts }) {
  const times = [0, ...fresh.map(x => x[0]).filter(t => t <= Math.min(600, firsts['전부 강화'] || 600))];
  return times.slice(1).map((t, i) => [t - times[i], times[i]]).reduce((a, b) => (b[0] > a[0] ? b : a));
}

function growthTables() {
  const lives = [11, 222, 3333, 44444, 555555, 6666666, 77777, 888, 99].map(seed => life(seed, 12));
  const line = (ok, text) => { console.log((ok ? '  ' : '✘ ') + text); return ok ? 0 : 1; };
  let bad = 0;
  console.log('\n성장 (중간 실력 아홉 명의 가운데 값, 오른쪽은 한 명씩)');
  for (const [name, lo, hi] of GOALS) {
    const each = lives.map(l => (name in l.firsts ? l.firsts[name] : Infinity)), mid = each.slice().sort((a, b) => a - b)[4];
    bad += line(mid >= lo && mid <= hi, `${name.padEnd(12)} ${show(mid).padStart(7)}   (목표 ${show(lo)}~${show(hi)})   ${each.map(show).join(' ')}`);
  }
  const gaps = lives.map(longestGap), worst = Math.max(...gaps.map(g => g[0]));
  bad += line(worst <= 20, `새것 없이 가장 길었던 때 ${num(worst)}분 (목표 20분 아래)   ${gaps.map(g => `${num(g[0])}분@${Math.round(g[1])}`).join(' ')}`);

  console.log('\n시각      번 돈    XP   레벨  분당 코인  분당 XP   판매 / 과제 / 업적 / 고물');
  const mean = pick => lives.reduce((sum, l) => sum + pick(l.log), 0) / lives.length;
  for (const m of [10, 20, 30, 40, 60, 90, 120, 180, 240, 360, 480, 600]) {
    const i = m / 10, rate = k => String(Math.round(mean(log => log[i][k] - log[i - 1][k]) / 10));
    console.log(`${String(m).padStart(4)}분 ${Math.round(mean(log => log[i][0])).toLocaleString().padStart(9)} ${String(Math.round(mean(log => log[i][1]))).padStart(6)}  ${num(mean(log => log[i][2]), 5)}  ${rate(0).padStart(7)}  ${rate(1).padStart(6)}   ${Object.keys(lives[0].log[i][3]).map(k => Math.round(mean(log => log[i][3][k]))).join(' / ')}`);
  }
  const l = lives[0];
  console.log(`\n첫 사람: ${l.casts}번 던져 ${l.save.stats.total}마리, 도감 ${Object.keys(l.save.dex).length}종, 업적 ${l.save.ach.length}개, 등급별(고물~전설) ${l.caught.join('/')}`);
  console.log(bad ? `\n목표를 벗어난 것 ${bad}개` : '\n모두 목표 안');
  return bad;
}

if (require.main === module) {
  const began = Date.now();
  fightTables();
  if (process.argv[2] !== '싸움' && growthTables()) process.exitCode = 1;
  console.log(`(${num((Date.now() - began) / 1000)}초 걸림)`);
}
module.exports = { SKILL, fishOnce, fights, gearOf, life };
