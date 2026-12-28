// 모두가 같이 보는 시간·날씨·대회·시세·물고기 떼. 시계만 보고 계산하므로 서버가 필요 없다.
(function (root) {
  'use strict';
  const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const DAY_MS = 16 * 60 * 1000;       // 게임 속 하루
  const WEATHER_MS = 4 * 60 * 1000;
  const CONTEST_EVERY = 10 * 60 * 1000, CONTEST_LAST = 3 * 60 * 1000;
  const MARKET_MS = 8 * 60 * 1000, MARKET_RATE = 1.5;
  // [하루 중 어디까지, 그때의 시각] 낮이 길고 밤은 짧게
  const STOPS = [[0, 7.5], [.55, 17], [.68, 20], [.88, 29], [1, 31.5]];

  function hour(ms) {
    const p = (ms % DAY_MS) / DAY_MS;
    for (let i = 1; i < STOPS.length; i++) {
      if (p <= STOPS[i][0]) {
        const [a, ha] = STOPS[i - 1], [b, hb] = STOPS[i];
        return (ha + (hb - ha) * (p - a) / (b - a)) % 24;
      }
    }
    return 12;
  }

  const band = h => (h >= 5 && h < 7.5 ? 'dawn' : h >= 7.5 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');

  // 번호마다 정해진 0~1 값
  function dice(n) {
    const x = Math.sin(n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function weather(ms) {
    const r = dice(Math.floor(ms / WEATHER_MS));
    return r < .5 ? 'clear' : r < .72 ? 'cloudy' : r < .9 ? 'rain' : 'fog';
  }

  function contest(ms) {
    const id = Math.floor(ms / CONTEST_EVERY), into = ms - id * CONTEST_EVERY;
    const active = into < CONTEST_LAST;
    return { id, active, left: Math.ceil(((active ? CONTEST_LAST : CONTEST_EVERY) - into) / 1000) };
  }

  // 장소를 모두 한 번씩 돌고 다시 섞는다. 40분 안에 어느 곳이든 값이 오르고, 같은 곳이 연달아 나오지 않는다
  function round(n) {
    const left = DATA.places.map(p => p.id), out = [];
    for (let i = 0; left.length; i++) out.push(left.splice(Math.floor(dice(n * 7 + i + .5) * left.length), 1)[0]);
    return out;
  }
  function market(ms) {
    const slot = Math.floor(ms / MARKET_MS), size = DATA.places.length, n = Math.floor(slot / size), order = round(n);
    if (order[0] === round(n - 1)[size - 1]) order.splice(0, 2, order[1], order[0]);
    return { place: order[slot - n * size], rate: MARKET_RATE, left: Math.ceil(((slot + 1) * MARKET_MS - ms) / 1000) };
  }

  // 물고기 떼: 낚시터마다 5분에 한 번 모여서 3분 반 동안 머문다. 물가에서 던져 닿는 곳, 부두 밑은 아닌 곳
  const SCHOOL_MS = 5 * 60 * 1000, SCHOOL_LAST = 3.5 * 60 * 1000, SCHOOL_R = 3.2;
  function school(ms, place) {
    const i = DATA.places.findIndex(p => p.id === place), at = ms + i * 61000, n = Math.floor(at / SCHOOL_MS), into = at - n * SCHOOL_MS; // 낚시터마다 모이는 때가 다르다
    if (into >= SCHOOL_LAST) return null;
    let x = -13 + dice(n * 5 + i + .3) * 26;
    x = (typeof module !== 'undefined' ? require('./controls.js') : root.Controls).dodge(place, x);
    return { x: Math.round(x * 10) / 10, z: Math.round((-9 - dice(n * 5 + i + 77.7) * 4.5) * 10) / 10, left: Math.ceil((SCHOOL_LAST - into) / 1000) };
  }
  const inSchool = (spot, at) => !!spot && !!at && Math.hypot(at.x - spot.x, at.z - spot.z) <= SCHOOL_R;

  const Env = { DAY_MS, SCHOOL_R, hour, band, weather, contest, market, school, inSchool };
  if (typeof module !== 'undefined') module.exports = Env;
  else root.Env = Env;
})(this);
