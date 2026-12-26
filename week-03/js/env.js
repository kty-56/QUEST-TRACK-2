// 모두가 같이 보는 시간·날씨·대회. 시계만 보고 계산하므로 서버가 필요 없다.
(function (root) {
  'use strict';
  const DAY_MS = 16 * 60 * 1000;       // 게임 속 하루
  const WEATHER_MS = 4 * 60 * 1000;
  const CONTEST_EVERY = 10 * 60 * 1000, CONTEST_LAST = 3 * 60 * 1000;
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

  function weather(ms) {
    const x = Math.sin(Math.floor(ms / WEATHER_MS) * 12.9898) * 43758.5453;
    const r = x - Math.floor(x);
    return r < .5 ? 'clear' : r < .72 ? 'cloudy' : r < .9 ? 'rain' : 'fog';
  }

  function contest(ms) {
    const id = Math.floor(ms / CONTEST_EVERY), into = ms - id * CONTEST_EVERY;
    const active = into < CONTEST_LAST;
    return { id, active, left: Math.ceil(((active ? CONTEST_LAST : CONTEST_EVERY) - into) / 1000) };
  }

  const Env = { DAY_MS, hour, band, weather, contest };
  if (typeof module !== 'undefined') module.exports = Env;
  else root.Env = Env;
})(this);
