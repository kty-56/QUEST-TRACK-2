// 관리자가 모두에게 보여 주는 연출: 불꽃놀이, 코인·물고기·하트 비, 지진, 하늘의 목소리. 할 때만 그린다.
(function (root) {
  'use strict';
  const RAIN = { coins: ['🪙', '💰'], fish: ['🐟', '🐠', '🐡', '🦈'], hearts: ['💖', '💛', '💙'] };
  const COLORS = ['#ffd76a', '#ff7a8a', '#7ad7ff', '#a4ff9a', '#d79aff', '#ffffff'];
  const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  let canvas, g, bits = [], rockets = [], last = 0, running = false, voiceTimer;

  function setup() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'show';
    document.body.append(canvas);
    g = canvas.getContext('2d');
  }

  function burst(x, y) {
    const color = pick(COLORS), other = pick(COLORS), size = 120 + Math.random() * 140;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, v = size * Math.sqrt(Math.random());
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.3 + Math.random() * .7, age: 0, color: i % 4 ? color : other, drag: 1.4, fall: 70 });
    }
  }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), W = canvas.width, H = canvas.height;
    last = now;
    g.clearRect(0, 0, W, H);
    rockets = rockets.filter(r => {
      if ((r.wait -= dt) > 0) return true;
      r.y -= H * .75 * dt;
      g.fillStyle = '#ffe9b0';
      g.fillRect(r.x - 1.5, r.y, 3, 12);
      if (r.y > r.top) return true;
      burst(r.x, r.y);
      return false;
    });
    bits = bits.filter(b => (b.age += dt) < b.life && b.y < H + 60);
    for (const b of bits) {
      if (b.age < 0) continue; // 아직 차례가 아닌 것
      b.vx -= b.vx * b.drag * dt;
      b.vy += (b.fall - b.vy * b.drag) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      g.globalAlpha = Math.min(1, (b.life - b.age) * 1.6);
      if (b.face) { g.font = `${b.size}px sans-serif`; g.fillText(b.face, b.x, b.y); }
      else { g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, 2.4, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    running = !!(rockets.length || bits.length);
    canvas.style.display = running ? 'block' : 'none';
    if (running) requestAnimationFrame(frame);
  }

  function play(kind) {
    const less = calm() ? .4 : 1; // 움직임 줄이기를 켠 사람에게는 조금만, 화면 흔들림은 빼고
    if (kind === 'quake') {
      if (less < 1) return;
      document.body.classList.remove('quake');
      void document.body.offsetWidth;
      document.body.classList.add('quake');
      setTimeout(() => document.body.classList.remove('quake'), 1600);
      return;
    }
    setup();
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const W = canvas.width, H = canvas.height;
    if (kind === 'fireworks') for (let i = 0; i < 14 * less && rockets.length < 40; i++) rockets.push({ x: W * (.12 + Math.random() * .76), y: H, top: H * (.12 + Math.random() * .3), wait: i * .4 });
    else if (RAIN[kind]) for (let i = 0; i < 90 * less && bits.length < 600; i++)
      bits.push({ x: Math.random() * W, y: -40, vx: Math.random() * 40 - 20, vy: 160, life: 6, age: -Math.random() * 3.5, face: pick(RAIN[kind]), size: 22 + Math.random() * 20, drag: .5, fall: 260 });
    if (running) return;
    running = true;
    last = performance.now();
    canvas.style.display = 'block';
    requestAnimationFrame(frame);
  }

  function voice(text) {
    let box = document.getElementById('voice');
    if (!box) { box = document.createElement('div'); box.id = 'voice'; document.body.append(box); }
    box.textContent = text;
    box.classList.remove('on');
    void box.offsetWidth;
    box.classList.add('on');
    clearTimeout(voiceTimer);
    voiceTimer = setTimeout(() => box.classList.remove('on'), 5500);
  }

  root.Show = { play, voice };
})(this);
