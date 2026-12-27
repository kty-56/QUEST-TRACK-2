// 관리자가 모두에게 보여 주는 연출: 불꽃놀이, 코인·물고기·하트 비, 지진, 하늘의 목소리. 할 때만 그린다.
(function (root) {
  'use strict';
  // 떨어지는 조각: 크기 1 짜리 그림을 가운데에 그린다. spin 은 뒤집히는 정도
  const heart = c => g => { g.fillStyle = c; g.beginPath(); g.moveTo(0, .45); g.bezierCurveTo(-.75, -.05, -.45, -.6, 0, -.22); g.bezierCurveTo(.45, -.6, .75, -.05, 0, .45); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-.22, -.2, .1, .07, -.6, 0, 7); g.fill(); };
  const petal = (c, d) => g => { g.fillStyle = c; g.beginPath(); g.moveTo(0, .5); g.bezierCurveTo(-.5, .1, -.35, -.5, -.06, -.42); g.lineTo(0, -.32); g.lineTo(.06, -.42); g.bezierCurveTo(.35, -.5, .5, .1, 0, .5); g.fill(); g.strokeStyle = d; g.lineWidth = .04; g.beginPath(); g.moveTo(0, .42); g.lineTo(0, -.1); g.stroke(); };
  const fish = (c, d) => g => { g.fillStyle = d; g.beginPath(); g.moveTo(.28, 0); g.lineTo(.6, -.26); g.lineTo(.52, 0); g.lineTo(.6, .26); g.fill(); g.beginPath(); g.moveTo(-.1, -.2); g.lineTo(.12, -.4); g.lineTo(.2, -.14); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(-.05, 0, .42, .24, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-.06, .11, .32, .09, 0, 0, 7); g.fill(); g.fillStyle = '#14202a'; g.beginPath(); g.arc(-.3, -.05, .045, 0, 7); g.fill(); };
  const coin = g => { g.fillStyle = '#a8741a'; g.beginPath(); g.arc(0, .03, .45, 0, 7); g.fill(); g.fillStyle = '#f3c14a'; g.beginPath(); g.arc(0, 0, .44, 0, 7); g.fill(); g.strokeStyle = '#c98f24'; g.lineWidth = .06; g.beginPath(); g.arc(0, 0, .33, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,250,220,.75)'; g.beginPath(); g.ellipse(-.16, -.18, .13, .07, -.7, 0, 7); g.fill(); };
  const flake = g => { g.strokeStyle = '#f4fbff'; g.lineWidth = .1; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a); g.moveTo(0, 0); g.lineTo(x * .48, y * .48); for (const s of [-1, 1]) { g.moveTo(x * .28, y * .28); g.lineTo(x * .28 + Math.cos(a + s) * .16, y * .28 + Math.sin(a + s) * .16); } } g.stroke(); };
  const strip = c => g => { g.fillStyle = c; g.fillRect(-.16, -.4, .32, .8); };
  const bubble = g => { g.strokeStyle = 'rgba(220,245,255,.85)'; g.lineWidth = .05; g.fillStyle = 'rgba(190,230,255,.16)'; g.beginPath(); g.arc(0, 0, .45, 0, 7); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = .08; g.beginPath(); g.arc(0, 0, .31, 3.5, 4.6); g.stroke(); };
  const leaf = (c, d) => g => { g.fillStyle = c; g.beginPath(); g.moveTo(0, -.5); g.bezierCurveTo(.42, -.2, .34, .26, 0, .4); g.bezierCurveTo(-.34, .26, -.42, -.2, 0, -.5); g.fill(); g.strokeStyle = d; g.lineWidth = .06; g.beginPath(); g.moveTo(0, -.4); g.lineTo(0, .55); g.stroke(); };
  const RAIN = {
    snow: [flake], confetti: ['#e8567a', '#f3c14a', '#5aa8e0', '#6cc28a', '#b48ae0'].map(strip), bubbles: [bubble], leaves: [leaf('#d9722b', '#a04a18'), leaf('#c8402c', '#8a2618'), leaf('#e8b23c', '#b07c1c')],
    coins: [coin], fish: [fish('#e8843a', '#c25a22'), fish('#5f9fc4', '#38718f'), fish('#d8b84a', '#a5852a'), fish('#c8586a', '#8f3346')],
    hearts: [heart('#e8567a'), heart('#f2a03c'), heart('#5aa8e0')], petals: [petal('#f6bccb', '#e08aa2'), petal('#fbdde4', '#eba6b8'), petal('#e88aa8', '#c25c80')]
  };
  const SLOW = { snow: 90, bubbles: 70, leaves: 110 };
  const COLORS = ['#ffd76a', '#ff7a8a', '#7ad7ff', '#a4ff9a', '#d79aff', '#ffffff'];
  const calm = () => document.documentElement.classList.contains('calm');
  const pick = list => list[Math.floor(Math.random() * list.length)];
  let canvas, g, bits = [], rockets = [], stars = [], bolts = [], last = 0, running = false, voiceTimer;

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
      if (b.face) { g.save(); g.translate(b.x, b.y); g.rotate(b.turn + b.age * b.roll); g.scale(b.size * (b.flip ? Math.cos(b.age * b.flip + b.turn) : 1), b.size); b.face(g); g.restore(); }
      else { g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, 2.4, 0, 7); g.fill(); }
    }
    // 유성: 꼬리를 끌고 비스듬히 떨어진다
    stars = stars.filter(s => s.y < H * .75);
    for (const s of stars) {
      if ((s.wait -= dt) > 0) continue;
      s.x -= s.v * dt; s.y += s.v * .5 * dt;
      const tail = g.createLinearGradient(s.x, s.y, s.x + s.long, s.y - s.long * .5), k = Math.min(1, (H * .75 - s.y) / (H * .2));
      tail.addColorStop(0, `rgba(255,255,255,${k})`); tail.addColorStop(.2, `rgba(160,210,255,${k * .6})`); tail.addColorStop(1, 'rgba(120,150,255,0)');
      g.strokeStyle = tail; g.lineWidth = s.wide; g.lineCap = 'round';
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + s.long, s.y - s.long * .5); g.stroke();
    }
    // 번개: 번쩍인 뒤 스르르 사라진다
    bolts = bolts.filter(b => (b.age += dt) < .7);
    for (const b of bolts) {
      if (b.age < 0) continue;
      const k = 1 - b.age / .7;
      if (b.light) { g.fillStyle = `rgba(205,220,255,${k * k * b.light})`; g.fillRect(0, 0, W, H); }
      for (const [w, a] of [[14, .12], [6, .35], [2.2, 1]]) {
        g.strokeStyle = `rgba(215,228,255,${k * a})`; g.lineWidth = w; g.lineJoin = 'round';
        for (const path of b.paths) { g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
      }
    }
    g.globalAlpha = 1;
    running = !!(rockets.length || bits.length || stars.length || bolts.length);
    canvas.style.display = running ? 'block' : 'none';
    if (running) requestAnimationFrame(frame);
  }

  function bolt(W, H, wait, light) {
    const trunk = [], paths = [trunk];
    let x = W * (.15 + Math.random() * .7);
    for (let y = 0; y < H * .52; y += 12 + Math.random() * 22) {
      trunk.push([x, y]);
      if (Math.random() < .16) { // 곁가지
        const side = Math.random() < .5 ? -1 : 1, twig = [[x, y]];
        for (let i = 1; i < 6; i++) twig.push([x + side * i * (8 + Math.random() * 14), y + i * (8 + Math.random() * 14)]);
        paths.push(twig);
      }
      x += (Math.random() - .5) * 46;
    }
    bolts.push({ paths, age: -wait, light });
  }

  function play(kind) {
    const less = calm() ? .4 : 1; // 화면 흔들림을 끈 사람에게는 조금만, 흔들림은 빼고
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
    else if (kind === 'meteor') for (let i = 0; i < 40 * less && stars.length < 120; i++) stars.push({ x: W * (.2 + Math.random() * 1.1), y: -20 - Math.random() * H * .15, v: 700 + Math.random() * 700, long: 120 + Math.random() * 220, wide: 1.2 + Math.random() * 2.2, wait: Math.random() * 6 });
    else if (kind === 'lightning') for (let i = 0; i < 5 && bolts.length < 12; i++) bolt(W, H, i * (.6 + Math.random() * .5), less < 1 ? 0 : .22); // 눈부심에 약한 사람에게는 번쩍임을 뺀다
    else if (RAIN[kind]) for (let i = 0; i < 90 * less && bits.length < 600; i++)
      bits.push({ x: Math.random() * W, y: -40, vx: Math.random() * 40 - 20, vy: SLOW[kind] || 160, life: SLOW[kind] ? 9 : 6, age: -Math.random() * 3.5, face: pick(RAIN[kind]), turn: Math.random() * 6.3, roll: Math.random() * 3 - 1.5, flip: ['coins', 'petals', 'confetti', 'leaves'].includes(kind) ? 3 + Math.random() * 5 : 0, size: 22 + Math.random() * 20, drag: .5, fall: SLOW[kind] || 260 });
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
