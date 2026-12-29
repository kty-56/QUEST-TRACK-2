// 그래픽 속도 맞추기: 컴퓨터마다 알맞은 화질을 고르고, 노는 동안 해상도를 올리고 내린다
// 재는 것은 두 가지: 장면 사이의 간격, 그래픽카드가 한 장면에 쓴 시간(알려 주는 브라우저에서만).
// 한가한 그래픽카드는 전기를 아끼느라 일부러 느긋하게 그리므로, 쓴 시간이 길다고 느린 것은 아니다. 간격이 벌어질 때만 믿는다
(function (root) {
  'use strict';
  const LADDER = ['low', 'mid', 'high', 'best'];
  const FLOOR = { low: .5, mid: .64, high: .7, best: .7 }; // 이보다 흐리게는 안 그린다. 그래도 느리면 화질을 내린다
  const SPAN = 1000, SLOW = 18.6, GOAL = 13.4;
  // 이 셰이더에 REF ms 가 걸리는 컴퓨터가 1600×900 한 장면에 쓰는 시간: 화질마다 [해상도와 상관없이 드는 것, 점의 수만큼 드는 것]
  const REF = 4.2, PIXELS = 1.44e6, COST = { high: [5.5, 8.5], mid: [4.5, 7], low: [3, 4.2] }, AIM = 11.5; // AIM: 16.7ms 에 꽉 채우지 않고 남겨 둬야 안 끊긴다
  const round = v => Math.round(v * 50) / 50, mid = list => { const s = list.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

  // 시험 그림에 걸린 시간과 그릴 점의 수로 알맞은 화질과 처음 해상도를 고른다. 못 쟀으면 높음부터 해 본다
  function fitted(ms, pixels, q) {
    const [flat, each] = COST[q], k = ms / REF;
    return Math.min(1, Math.sqrt(Math.max(0, AIM - flat * k) / (each * k * pixels / PIXELS)));
  }
  const guess = (ms, pixels) => (!(ms > 0) || fitted(ms, pixels, 'high') >= .8 ? 'high' : fitted(ms, pixels, 'mid') >= .64 ? 'mid' : 'low');
  const start = (ms, pixels, q) => (ms > 0 && COST[q] ? Math.max(FLOOR[q], round(fitted(ms, pixels, q))) : 1);

  // 한 장면마다 step 을 부른다. 바꿀 것이 있을 때만 돌려준다: { scale } 해상도, { worse } 화질을 한 단계 내릴 때, { better } 화질을 올려도 될 만큼 오래 넉넉했을 때
  function create(quality, start = 1) {
    const floor = FLOOR[quality] || .7, top = LADDER.indexOf(quality);
    let scale = Math.max(floor, Math.min(1, round(start))), from = null, gaps = [], spent = [], calm = 0, stuck = 0, wait = 4, sinceUp = 99, capped = false, easy = 0, whole = 0, late = 0, hold = 0; // whole: 해상도를 내리기 전의 간격, late: 잇따라 느렸던 횟수
    const set = v => { scale = v; calm = 0; return { scale }; };
    function step(gap, gpu, now) {
      if (gap > 400 || from === null || now < hold) { from = now; gaps = []; spent = []; late = 0; return null; } // 불러오는 동안의 긴 멈춤은 뺀다
      gaps.push(gap);
      if (gpu > 0) spent.push(gpu);
      if (now - from < SPAN || gaps.length < 8) return null;
      // 어쩌다 한 번 멈칫한 것은 빼고 셈한다. 해상도를 내린다고 나아지지 않는다
      const sorted = gaps.slice().sort((a, b) => a - b), usual = sorted.slice(0, sorted.length - Math.ceil(sorted.length * .05)), mean = usual.reduce((a, b) => a + b, 0) / usual.length, g = mid(spent), even = sorted[Math.floor(sorted.length * .9)] - sorted[Math.floor(sorted.length * .1)] < 3.5;
      const missed = sorted.filter(v => v > 25).length / sorted.length; // 평균은 괜찮아도 자꾸 한 장면씩 빠지면 끊겨 보인다
      from = now; gaps = []; spent = []; sinceUp++;
      if (capped) { if (even && Math.abs(mean - 33.3) < 1.5) return null; capped = false; }
      const slow = mean > SLOW || (mean < 26 && missed > .08), busy = slow && (!g || g > 11);
      if (busy) {
        easy = 0;
        if (scale === 1) whole = mean;
        if (++late < 2 && mean < 40) return null; // 두 번 잇따라 느릴 때만
        if (sinceUp < 5) wait = Math.min(64, wait * 2); // 올렸다가 바로 느려졌으면 다음에는 더 오래 지켜본다
        const want = Math.max(floor, round(scale * Math.max(.78, Math.min(.94, Math.sqrt(g ? GOAL / Math.max(g, mean > 24 ? mean * .8 : 0) : 15.5 / mean)))));
        if (want < scale - .01) { stuck = 0; return set(want); }
        // 내리기 전에도, 바닥까지 내린 뒤에도 똑같이 33ms 면 절전 때문에 묶인 것이다. 흐리게 그려 봐야 소용없으니 되돌린다
        if (!g && even && Math.abs(mean - 33.3) < 1.5 && Math.abs(whole - 33.3) < 1.5 && scale < 1) { capped = true; stuck = 0; return set(1); }
        calm = 0;
        return mean > 24 && ++stuck >= 3 && top > 0 ? (stuck = 0, { worse: true }) : null;
      }
      late = 0;
      if (slow) { calm = 0; return mean > 26 && ++stuck >= 5 && top > 0 ? (stuck = 0, { worse: true }) : null; } // 그래픽카드는 노는데 느리다
      stuck = 0;
      if (++calm < wait || (scale < 1 && g > 12.5 && calm < wait * 5)) return null; // 빠듯하면 올리지 않고 오래 지켜본다
      if (scale < 1) {
        const can = Math.min(1, round(scale + .08));
        sinceUp = 0;
        return set(can);
      }
      return top >= 0 && top < 2 && ++easy === 12 ? { better: true } : null;
    }
    // 장소를 새로 열고 나서 ms 동안은 재지 않는다
    const rest = (now, ms) => { hold = now + ms; };
    return { step, rest, get scale() { return scale; } };
  }

  // 시험 그림: 사진을 여러 번 읽는 셰이더를 몇 번 그려서 가장 빠른 것을 잰다. 게임 화면과 따로 만들었다 버린다
  function probe() {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 768;
      const gl = c.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
      if (!gl) return 0;
      const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      const bye = v => { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return v; };
      if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return bye(99); // 그래픽카드 없이 그리는 컴퓨터
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram();
      gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nout vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0); }'));
      gl.attachShader(p, make(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; uniform sampler2D t; in vec2 v; out vec4 o; void main() { vec2 p = v; vec3 c = vec3(0.0); for (int i = 0; i < 36; i++) { vec4 s = texture(t, p); p = p * 1.07 + s.xy * 0.03; c += s.rgb * (0.5 + 0.5 * sin(p.x * 3.0 + s.a)); } o = vec4(c / 36.0, 1.0); }'));
      gl.linkProgram(p); gl.useProgram(p);
      const n = 512, px = new Uint8Array(n * n * 4); let seed = 7;
      for (let i = 0; i < px.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; px[i] = seed >> 16; }
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D);
      const out = new Uint8Array(4), draw = (size, times) => { gl.viewport(0, 0, size, size); const t = performance.now(); for (let i = 0; i < times; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); return performance.now() - t; };
      draw(64, 1);
      const small = draw(256, 1); if (small > 40) return bye(99);
      let best = 1e9; const end = performance.now() + 160;
      for (let i = 0; i < 12 && (i < 3 || performance.now() < end); i++) best = Math.min(best, draw(768, 2)); // 쉬던 그래픽카드가 제 속도를 낼 때까지 몇 번
      return bye(best);
    } catch (e) { return 0; }
  }

  const Pace = { LADDER, guess, start, create, probe, REF };
  if (typeof module !== 'undefined') module.exports = Pace;
  else root.Pace = Pace;
})(this);
