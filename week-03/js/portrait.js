// 거울: 남에게 보이는 내 모습을 그대로 작은 화면에 그린다. 화면에 거울이 있을 때만 돈다
(function (root) {
  'use strict';
  // 무엇을 고르는지에 따라 어디를 가까이 볼지: [바라보는 높이, 거리, 화각]
  const VIEWS = { all: [.98, 5.3, 24], head: [1.6, 2.5, 17], top: [1.22, 3.7, 22], legs: [.62, 3.9, 22], feet: [.24, 3.5, 18] };
  let renderer, scene, camera, person = null, turn = .35, held = null, target = null, view = 'all', eye = null, last = 0, act = '', actAt = 0;

  function setup() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(24, 1, .1, 30);
    const key = new THREE.DirectionalLight(0xfff1dc, .8), back = new THREE.DirectionalLight(0x9fd4f2, .5), floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), new THREE.ShadowMaterial({ opacity: .34 }));
    key.position.set(1.8, 3.4, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.6, bottom: -.6, near: 1, far: 9 });
    key.shadow.normalBias = .015;
    key.shadow.bias = -.0006;
    back.position.set(-2.6, 2.4, -3);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(new THREE.HemisphereLight(0xe2eefa, 0x7a7466, .74), key, key.target, back, floor);
    key.target.position.y = .9;
  }

  function frame(now) {
    if (!target || !target.isConnected) { target = null; return; }
    const dt = Math.min(.05, (now - last) / 1000), ratio = Math.min(2, (devicePixelRatio || 1) * (target.currentCSSZoom || 1)), w = Math.round(target.clientWidth * ratio), h = Math.round(target.clientHeight * ratio);
    last = now;
    if (w && h) {
      if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
      const size = renderer.domElement;
      if (size.width !== w || size.height !== h) renderer.setSize(w, h, false);
      const goal = VIEWS[view], k = 1 - Math.exp(-dt * 7);
      eye = eye ? eye.map((v, i) => v + (goal[i] - v) * k) : goal.slice();
      camera.aspect = w / h;
      camera.fov = eye[2];
      camera.position.set(0, eye[0] + .16, eye[1] / Math.min(1, camera.aspect * 1.7));
      camera.lookAt(0, eye[0], 0);
      camera.updateProjectionMatrix();
      if (act && (now - actAt) / 1000 > 1.7) act = '';
      person.group.rotation.y = turn;
      person.pose(dt, { act: 'idle', speed: 0, emote: act || null, emoteT: (now - actAt) / 1000 });
      renderer.render(scene, camera);
      const g = target.getContext('2d');
      g.clearRect(0, 0, w, h);
      g.drawImage(renderer.domElement, 0, 0);
    }
    requestAnimationFrame(frame);
  }

  // canvas 에 look(Look.dress 의 결과)을 보여 준다. 끌면 돌아간다. near: 가까이 볼 곳
  function show(canvas, look, near = 'all') {
    if (!renderer) setup();
    if (person) person.dress(look);
    else { person = People.make(look, { size: 1024, shadow: true }); scene.add(person.group); }
    view = VIEWS[near] ? near : 'all';
    if (target === canvas) return;
    const idle = !target;
    target = canvas;
    eye = null;
    canvas.onpointerdown = e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => { if (held !== null) { turn += (e.clientX - held) * .012; held = e.clientX; } };
    canvas.onpointerup = canvas.onpointercancel = () => { held = null; };
    if (idle) { last = performance.now(); requestAnimationFrame(frame); }
  }
  // 새 옷을 사면 엄지를 든다
  const cheer = () => { act = 'good'; actAt = performance.now(); };

  root.Portrait = { show, cheer };
})(this);
