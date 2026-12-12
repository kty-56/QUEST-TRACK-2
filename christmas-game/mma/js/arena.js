/* 경기장 — 팔각형 철제 케이지, 매트, 관중석, 조명, 광고판, 크리스마스 장식, 눈 */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const THREE = window.THREE;
  const PI = Math.PI;

  const RC = 5.0;                      // 팔각형 꼭짓점까지 거리
  const APO = RC * Math.cos(PI / 8);   // 변까지 거리 (약 4.62m)
  const FENCE_H = 1.8;
  const NORMALS = []; for (let k = 0; k < 8; k++) NORMALS.push([Math.cos(k * PI / 4), Math.sin(k * PI / 4)]);
  const vert = k => { const a = PI / 8 + k * PI / 4; return [RC * Math.cos(a), RC * Math.sin(a)]; };

  function canvasTex(w, h, draw, mirror) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  function matTexture() {
    return canvasTex(1024, 1024, (g, w, h) => {
      const cx = w / 2, cy = h / 2;
      g.fillStyle = '#e9ecef'; g.fillRect(0, 0, w, h);
      // 미세한 천 질감
      for (let i = 0; i < 9000; i++) { g.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.025) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      // 가장자리 띠 (빨강/초록)
      g.save(); g.translate(cx, cy);
      const oct = (r) => { g.beginPath(); for (let k = 0; k <= 8; k++) { const a = PI / 8 + k * PI / 4; g.lineTo(r * Math.cos(a), r * Math.sin(a)); } };
      oct(500); g.fillStyle = '#a3111b'; g.fill();
      oct(462); g.fillStyle = '#eef0f2'; g.fill();
      oct(462); g.strokeStyle = '#1f6e43'; g.lineWidth = 10; g.stroke();
      // 중앙 로고
      g.globalAlpha = 0.9;
      g.beginPath(); g.arc(0, 0, 150, 0, PI * 2); g.fillStyle = '#b3121d'; g.fill();
      g.beginPath(); g.arc(0, 0, 150, 0, PI * 2); g.lineWidth = 10; g.strokeStyle = '#e0b020'; g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 54px Impact, Arial Black, sans-serif'; g.fillText('SANTA', 0, -48);
      g.font = 'bold 34px Impact, Arial Black, sans-serif'; g.fillText('VS', 0, 2);
      g.font = 'bold 50px Impact, Arial Black, sans-serif'; g.fillText('RUDOLPH', 0, 50);
      g.globalAlpha = 0.25;
      // 눈송이 무늬
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4, r = 320;
        g.save(); g.translate(r * Math.cos(a), r * Math.sin(a)); g.strokeStyle = '#1f6e43'; g.lineWidth = 6;
        for (let k = 0; k < 6; k++) { g.rotate(PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 40); g.moveTo(0, 25); g.lineTo(10, 34); g.moveTo(0, 25); g.lineTo(-10, 34); g.stroke(); }
        g.restore();
      }
      g.globalAlpha = 0.55; g.fillStyle = '#1f2a44'; g.font = 'bold 40px Impact, Arial Black, sans-serif';
      ['NORTH POLE FC', 'ELF ENERGY', 'SLEIGH EXPRESS', 'COCOA KING'].forEach((txt, i) => {
        g.save(); g.rotate(i * PI / 2); g.fillText(txt, 0, 400); g.restore();
      });
      g.restore();
    }, true);
  }
  function fenceTexture() {
    const t = canvasTex(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(30,30,34,0.95)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function adTexture(text, sub, bg, fg) {
    return canvasTex(512, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 56px Impact, Arial Black, sans-serif'; g.fillText(text, w / 2, h / 2 - 12);
      g.font = 'bold 22px Arial, sans-serif'; g.globalAlpha = 0.85; g.fillText(sub, w / 2, h / 2 + 36);
    });
  }

  function build(scene, Q) {
    const group = new THREE.Group(); scene.add(group);
    scene.background = new THREE.Color(0x05070d);
    scene.fog = new THREE.Fog(0x05070d, 18, 42);

    /* 조명 */
    const hemi = new THREE.HemisphereLight(0x9fb4ff, 0x1a1010, 0.38); group.add(hemi);
    const key = new THREE.SpotLight(0xfff4e6, 1.55, 30, 0.62, 0.5, 1.2);
    key.position.set(0, 13, 1.5); key.target.position.set(0, 0, 0); group.add(key); group.add(key.target);
    key.castShadow = !!Q.shadows; key.shadow.mapSize.set(Q.shadowSize || 1024, Q.shadowSize || 1024); key.shadow.bias = -0.0004;
    key.shadow.camera.near = 6; key.shadow.camera.far = 20;
    const rims = [];
    [[0xff3344, 1, 1], [0x33ff88, -1, 1], [0x4488ff, 1, -1], [0xffcc44, -1, -1]].forEach(c => {
      const sl = new THREE.SpotLight(c[0], 0.55, 26, 0.5, 0.7, 1.5);
      sl.position.set(c[1] * 8, 9, c[2] * 8); sl.target.position.set(0, 0.5, 0); group.add(sl); group.add(sl.target); rims.push(sl);
    });
    const fill = new THREE.DirectionalLight(0xbfd0ff, 0.35); fill.position.set(-4, 8, -6); group.add(fill);

    /* 바닥과 무대 */
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x0b0d14, roughness: 1 }));
    floor.rotation.x = -PI / 2; floor.position.y = -0.95; group.add(floor);
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.9, RC + 1.1, 0.95, 8, 1, false, PI / 8),
      new THREE.MeshStandardMaterial({ color: 0x141821, roughness: 0.8 }));
    stage.position.y = -0.48; group.add(stage);
    const apron = new THREE.Mesh(new THREE.CircleGeometry(RC + 0.9, 8, PI / 8), new THREE.MeshStandardMaterial({ color: 0x1b2332, roughness: 0.9 }));
    apron.rotation.x = -PI / 2; apron.position.y = -0.005; group.add(apron);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(RC, 8, PI / 8), new THREE.MeshStandardMaterial({ map: matTexture(), roughness: 0.85 }));
    mat.rotation.x = -PI / 2; mat.position.y = 0.002; mat.receiveShadow = true; group.add(mat);
    // CircleGeometry 의 UV 가 원형이라 텍스처가 팔각형 안에 그대로 맞는다

    /* 케이지 */
    const ftex = fenceTexture();
    const fenceMat = new THREE.MeshStandardMaterial({ map: ftex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.45, color: 0x9aa0a8 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.5 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0xb3121d, roughness: 0.6 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1d6b40, roughness: 0.5 });
    const fencePanels = [];
    for (let k = 0; k < 8; k++) {
      const [x1, z1] = vert(k), [x2, z2] = vert(k + 1);
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ft = ftex.clone(); ft.needsUpdate = true; ft.repeat.set(len * 6, FENCE_H * 6);
      const fm = fenceMat.clone(); fm.map = ft;
      const pnl = new THREE.Mesh(new THREE.PlaneGeometry(len, FENCE_H), fm);
      pnl.position.set((x1 + x2) / 2, FENCE_H / 2 + 0.05, (z1 + z2) / 2);
      pnl.lookAt(0, FENCE_H / 2, 0); group.add(pnl); fencePanels.push(pnl);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 8), railMat);
      rail.position.set((x1 + x2) / 2, FENCE_H + 0.08, (z1 + z2) / 2); rail.rotation.z = PI / 2; rail.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      group.add(rail);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, FENCE_H + 0.2, 10), postMat);
      post.position.set(x1, (FENCE_H + 0.2) / 2, z1); group.add(post);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, FENCE_H * 0.9, 10), padMat);
      pad.position.set(x1 * 0.985, FENCE_H * 0.5, z1 * 0.985); group.add(pad);
    }

    /* 크리스마스 전구 (케이지 위) */
    const bulbsPer = 10, bulbN = bulbsPer * 8;
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbN);
    const bulbCols = [0xff3344, 0x33ff66, 0xffcc33, 0x4499ff, 0xffffff].map(c => new THREE.Color(c));
    const m4 = new THREE.Matrix4();
    let bi = 0;
    for (let k = 0; k < 8; k++) {
      const [x1, z1] = vert(k), [x2, z2] = vert(k + 1);
      for (let i = 0; i < bulbsPer; i++) {
        const t = (i + 0.5) / bulbsPer, sag = Math.sin(t * PI) * 0.08;
        m4.makeTranslation(x1 + (x2 - x1) * t, FENCE_H + 0.18 - sag, z1 + (z2 - z1) * t);
        bulbs.setMatrixAt(bi, m4); bulbs.setColorAt(bi, bulbCols[bi % bulbCols.length]); bi++;
      }
    }
    group.add(bulbs);

    /* 광고판 */
    const ads = [['ELF ENERGY', 'Drink of champions', ['#0e5a32', '#063a1f'], '#ffe27a'], ['SLEIGH EXPRESS', 'Delivered by midnight', ['#a3111b', '#5c0810'], '#ffffff'],
      ['COCOA KING', 'Hot. Always.', ['#4a2a14', '#24140a'], '#ffd9a0'], ['NORTH POLE FC', 'Official arena', ['#162a5c', '#0a1430'], '#ffffff']];
    for (let k = 0; k < 8; k++) {
      const a = ads[k % ads.length];
      const tex = adTexture(a[0], a[1], a[2], a[3]);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: tex }));
      const ang = k * PI / 4, r = APO + 1.05;
      board.position.set(Math.cos(ang) * r, -0.45, Math.sin(ang) * r);
      board.lookAt(Math.cos(ang) * (r + 5), -0.45, Math.sin(ang) * (r + 5)); group.add(board);
    }

    /* 관중석 (계단) + 관중 */
    const stairPts = [];
    let r0 = 8.2, y0 = -0.95;
    stairPts.push(new THREE.Vector2(r0, y0));
    for (let i = 0; i < 9; i++) { y0 += 0.55; stairPts.push(new THREE.Vector2(r0, y0)); r0 += 1.05; stairPts.push(new THREE.Vector2(r0, y0)); }
    stairPts.push(new THREE.Vector2(r0, y0 + 4));
    const stands = new THREE.Mesh(new THREE.LatheGeometry(stairPts, 48), new THREE.MeshStandardMaterial({ color: 0x1a1d27, roughness: 0.95, side: THREE.DoubleSide }));
    group.add(stands);

    const crowdN = Q.crowd || 600;
    const bodyGeo = new THREE.CylinderGeometry(0.17, 0.22, 0.62, 7); bodyGeo.translate(0, 0.31, 0);
    const headGeo = new THREE.SphereGeometry(0.12, 8, 6); headGeo.translate(0, 0.75, 0);
    const crowdBody = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), crowdN);
    const crowdHead = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), crowdN);
    const shirt = [0xb3121d, 0x1f6e43, 0xf2f2f2, 0x2a4a8a, 0xe0b020, 0x333333, 0x8a2be2, 0xd94f00].map(c => new THREE.Color(c));
    const skins = [0xf1c4a6, 0xc68a63, 0x8d5524, 0xe0ac69, 0xffdbac, 0x6b4226 /* 순록 관중 */, 0xf4f8ff /* 눈사람 관중 */].map(c => new THREE.Color(c));
    const crowd = [];
    for (let i = 0; i < crowdN; i++) {
      const row = Math.floor(Math.random() * 9), ang = Math.random() * PI * 2;
      const rr = 8.2 + row * 1.05 + 0.5, yy = -0.95 + (row + 1) * 0.55;
      crowd.push({ x: Math.cos(ang) * rr, z: Math.sin(ang) * rr, y: yy, ph: Math.random() * PI * 2, sp: 4 + Math.random() * 4, ang: Math.atan2(-Math.sin(ang), -Math.cos(ang)) });
      crowdBody.setColorAt(i, shirt[i % shirt.length]); crowdHead.setColorAt(i, skins[(i * 7) % skins.length]);
    }
    group.add(crowdBody); group.add(crowdHead);
    const dummy = new THREE.Object3D();
    function updateCrowd(t, excite) {
      for (let i = 0; i < crowdN; i++) {
        const c = crowd[i];
        const jump = Math.max(0, Math.sin(t * c.sp + c.ph)) * (0.04 + excite * 0.28);
        dummy.position.set(c.x, c.y + jump, c.z); dummy.rotation.set(0, c.ang + Math.sin(t * 0.7 + c.ph) * 0.3, 0); dummy.updateMatrix();
        crowdBody.setMatrixAt(i, dummy.matrix); crowdHead.setMatrixAt(i, dummy.matrix);
      }
      crowdBody.instanceMatrix.needsUpdate = true; crowdHead.instanceMatrix.needsUpdate = true;
    }

    /* 크리스마스 트리 4그루 */
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x175c30, roughness: 0.9, flatShading: true });
    const ornCols = [0xff3344, 0xffcc33, 0x4499ff, 0xffffff];
    const treeLights = [];
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(p => {
      const tg = new THREE.Group(); tg.position.set(p[0] * 6.9, -0.95, p[1] * 6.9); group.add(tg);
      [[1.5, 2.2, 1.6], [1.2, 1.9, 2.8], [0.85, 1.6, 3.9]].forEach(c => { const cn = new THREE.Mesh(new THREE.ConeGeometry(c[0], c[1], 9), treeMat); cn.position.y = c[2]; tg.add(cn); });
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshStandardMaterial({ color: 0xffd34d, emissive: 0xffb020, emissiveIntensity: 1.2 }));
      star.position.y = 4.95; tg.add(star); treeLights.push(star);
      for (let i = 0; i < 18; i++) {
        const a = i * 2.1, h = 1.0 + (i % 6) * 0.55, rr = 1.45 - (i % 6) * 0.2;
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: ornCols[i % 4] }));
        o.position.set(Math.cos(a) * rr, h, Math.sin(a) * rr); tg.add(o); treeLights.push(o);
      }
    });

    /* 천장: 대형 전광판 + 눈송이 장식 */
    const jumboCanvas = document.createElement('canvas'); jumboCanvas.width = 512; jumboCanvas.height = 256;
    const jumboTex = new THREE.CanvasTexture(jumboCanvas);
    const jumbo = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.1, 4.2), [0, 1, 2, 3, 4, 5].map(i => (i === 2 || i === 3) ? new THREE.MeshStandardMaterial({ color: 0x111111 }) : new THREE.MeshBasicMaterial({ map: jumboTex })));
    jumbo.position.y = 9.5; group.add(jumbo);
    function setJumbo(a, b, sub) {
      const g = jumboCanvas.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#0b1730'); gr.addColorStop(1, '#050a14');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      g.fillStyle = '#b3121d'; g.fillRect(0, 0, 512, 14); g.fillStyle = '#1f6e43'; g.fillRect(0, 242, 512, 14);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      g.font = 'bold 40px Impact, Arial Black, sans-serif'; g.fillText(a || 'SANTA', 256, 70);
      g.fillStyle = '#e0b020'; g.font = 'bold 32px Impact, Arial Black, sans-serif'; g.fillText('VS', 256, 125);
      g.fillStyle = '#fff'; g.font = 'bold 40px Impact, Arial Black, sans-serif'; g.fillText(b || 'RUDOLPH', 256, 180);
      g.fillStyle = '#9fb4ff'; g.font = 'bold 20px Arial, sans-serif'; g.fillText(sub || 'MMA CAREER', 256, 225);
      jumboTex.needsUpdate = true;
    }
    setJumbo();
    const flakeMat = new THREE.MeshStandardMaterial({ color: 0xdff3ff, emissive: 0x88c8ff, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 });
    const flakes = [];
    for (let i = 0; i < 10; i++) {
      const f = new THREE.Group();
      for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.04), flakeMat); b.rotation.z = k * PI / 3; f.add(b); }
      for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.04), flakeMat); const a = k * PI / 3; b.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0); b.rotation.z = a + PI / 4; f.add(b); }
      const ang = i * PI / 5, rr = 7 + (i % 2) * 2;
      f.position.set(Math.cos(ang) * rr, 7.5 + (i % 3) * 0.8, Math.sin(ang) * rr); f.userData.sp = 0.3 + Math.random() * 0.4;
      group.add(f); flakes.push(f);
    }

    /* 눈 (입자) */
    const snowN = Q.snow || 600;
    const snowGeo = new THREE.BufferGeometry(), sp = new Float32Array(snowN * 3);
    for (let i = 0; i < snowN; i++) { sp[i * 3] = (Math.random() - 0.5) * 36; sp[i * 3 + 1] = Math.random() * 12; sp[i * 3 + 2] = (Math.random() - 0.5) * 36; }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const snowTex = canvasTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.09, map: snowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
    group.add(snow);

    const arena = {
      group, RC, APO, FENCE_H, key, rims, bulbs, setJumbo,
      // 케이지 안에 가둔다. 벽에 부딪히면 true
      clamp(p, margin) {
        let hit = false; const lim = APO - (margin || 0.4);
        for (let k = 0; k < 8; k++) {
          const n = NORMALS[k], d = p.x * n[0] + p.z * n[1];
          if (d > lim) { p.x -= (d - lim) * n[0]; p.z -= (d - lim) * n[1]; hit = true; }
        }
        return hit;
      },
      // 벽까지 남은 거리 (가장 가까운 변)
      wallDist(p) { let m = 99; for (let k = 0; k < 8; k++) { const n = NORMALS[k]; m = Math.min(m, APO - (p.x * n[0] + p.z * n[1])); } return m; },
      update(dt, t, excite) {
        updateCrowd(t, excite || 0);
        // 전구 반짝임
        if (Math.floor(t * 3) !== arena._blink) {
          arena._blink = Math.floor(t * 3);
          for (let i = 0; i < bulbN; i++) bulbs.setColorAt(i, bulbCols[(((i + arena._blink) % bulbCols.length) + bulbCols.length) % bulbCols.length]);
          bulbs.instanceColor.needsUpdate = true;
        }
        treeLights.forEach((o, i) => { if (o.material.emissive) o.material.emissiveIntensity = 0.9 + Math.sin(t * 3 + i) * 0.4; });
        flakes.forEach(f => { f.rotation.y += dt * f.userData.sp; f.rotation.z += dt * f.userData.sp * 0.3; });
        const pos = snowGeo.attributes.position.array;
        for (let i = 0; i < snowN; i++) {
          pos[i * 3 + 1] -= dt * (0.5 + (i % 5) * 0.12);
          pos[i * 3] += Math.sin(t + i) * dt * 0.15;
          if (pos[i * 3 + 1] < -0.9) pos[i * 3 + 1] = 12;
        }
        snowGeo.attributes.position.needsUpdate = true;
        jumbo.rotation.y += dt * 0.15;
      },
      setShadows(on, size) {
        key.castShadow = on;
        if (on && size && key.shadow.mapSize.x !== size) { key.shadow.mapSize.set(size, size); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
      }
    };
    return arena;
  }

  MMA.Arena = { build, RC, APO };
})();
