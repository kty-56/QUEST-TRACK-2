// 꾸미는 창의 내 모습: 남에게 보이는 캐릭터를 그대로 작은 화면에 그린다. 창이 열려 있을 때만 돈다
(function (root) {
  'use strict';
  let renderer, scene, camera, body, worn = '', turn = .45, held = null, target = null, look = null, last = 0;

  function setup() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, .1, 30);
    const sun = new THREE.DirectionalLight(0xfff0d8, .85), rim = new THREE.DirectionalLight(0x8fd0ff, .45);
    sun.position.set(2, 3, 4);
    rim.position.set(-3, 2, -3);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(.85, .95, .1, 40), new THREE.MeshLambertMaterial({ color: 0x2c5a66 }));
    floor.position.y = -.05;
    scene.add(new THREE.HemisphereLight(0xdcecff, 0x4a5a58, .75), sun, rim, floor);
  }

  function dress() {
    const key = [look.seed, look.hat, look.level].join();
    if (key === worn) return;
    worn = key;
    if (body) Props.dispose(body.group);
    body = Props.avatar(look);
    body.armR.rotation.x = -.7;
    body.rod.rotation.x = .45;
    scene.add(body.group);
  }

  function frame(now) {
    if (!target || !target.isConnected) { target = null; return; }
    const dt = Math.min(.05, (now - last) / 1000), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    last = now;
    dress();
    if (!held && !still) turn += dt * .5;
    const ratio = Math.min(2, devicePixelRatio || 1), w = Math.round(target.clientWidth * ratio), h = Math.round(target.clientHeight * ratio);
    if (w && h) {
      if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.set(0, 1.75, 5.9 / Math.min(1, camera.aspect * 1.1));
      camera.lookAt(0, 1.4, 0);
      camera.updateProjectionMatrix();
      body.group.rotation.y = turn;
      body.torso.scale.y = 1 + (still ? 0 : Math.sin(now / 700) * .006);
      renderer.render(scene, camera);
      const g = target.getContext('2d');
      g.clearRect(0, 0, w, h);
      g.drawImage(renderer.domElement, 0, 0);
    }
    requestAnimationFrame(frame);
  }

  // canvas 에 look = { seed, hat, level } 을 보여 준다. 끌면 돌아간다
  function show(canvas, next) {
    if (!renderer) setup();
    look = next;
    if (target === canvas) return;
    const idle = !target;
    target = canvas;
    canvas.onpointerdown = e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => { if (held !== null) { turn += (e.clientX - held) * .012; held = e.clientX; } };
    canvas.onpointerup = canvas.onpointercancel = () => { held = null; };
    if (idle) { last = performance.now(); requestAnimationFrame(frame); }
  }
  root.Portrait = { show };
})(this);
