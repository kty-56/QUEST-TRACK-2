/* 3D 캐릭터 — 관절 계층(스켈레톤) 리그와 포즈 애니메이션
 * 모든 선수는 같은 관절 구조(엉덩이-척추-가슴-목-머리, 어깨-팔꿈치-손목, 고관절-무릎-발목)를 쓰고
 * 종(산타, 순록, 곰 …)마다 체형과 겉모습만 다르게 만든다.
 * 포즈 = 관절 회전값 묶음. 공격은 키프레임 포즈를 시간에 따라 섞어서 재생하고, 다리는 2관절 IK 로 바닥에 붙인다. */
(function () {
  'use strict';
  const MMA = window.MMA = window.MMA || {};
  const THREE = window.THREE;
  const PI = Math.PI;

  const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKnee', 'lAnk', 'rHip', 'rKnee', 'rAnk'];
  const SCALARS = ['py', 'pz', 'px', 'ph', 'lF', 'rF', 'lFy', 'rFy', 'ikL', 'ikR'];

  /* ───────── 기하 도우미 ───────── */
  const geoCache = {};
  // 근육 모양 팔다리: 위·아래 둥근 끝 + 가운데 볼록 (Lathe 회전체)
  function limbGeo(len, r1, r2, bulge, seg) {
    const key = ['l', len, r1, r2, bulge, seg].map(v => (typeof v === 'number' ? v.toFixed(3) : v)).join(':');
    if (geoCache[key]) return geoCache[key];
    const pts = [];
    for (let i = 0; i <= 4; i++) { const a = PI / 2 * (1 - i / 4); pts.push(new THREE.Vector2(Math.max(0.0005, r1 * Math.cos(a)), r1 * Math.sin(a) * 0.7)); }
    const N = 9;
    for (let i = 1; i < N; i++) { const t = i / N; pts.push(new THREE.Vector2(r1 + (r2 - r1) * t + bulge * Math.sin(PI * t), -len * t)); }
    for (let i = 0; i <= 4; i++) { const a = -PI / 2 * (i / 4); pts.push(new THREE.Vector2(Math.max(0.0005, r2 * Math.cos(a)), -len + r2 * Math.sin(a) * 0.7)); }
    pts.reverse();
    return (geoCache[key] = new THREE.LatheGeometry(pts, seg || 12));
  }
  function sphereGeo(r, w, h) { const k = 's' + r.toFixed(3) + (w || 14); return geoCache[k] || (geoCache[k] = new THREE.SphereGeometry(r, w || 14, h || 10)); }
  function coneGeo(r, h, seg) { const k = 'c' + r.toFixed(3) + h.toFixed(3) + (seg || 10); return geoCache[k] || (geoCache[k] = new THREE.ConeGeometry(r, h, seg || 10)); }
  function cylGeo(r1, r2, h, seg) { const k = 'y' + [r1, r2, h].map(v => v.toFixed(3)).join(':') + (seg || 10); return geoCache[k] || (geoCache[k] = new THREE.CylinderGeometry(r1, r2, h, seg || 10)); }
  function boxGeo(x, y, z) { const k = 'b' + [x, y, z].map(v => v.toFixed(3)).join(':'); return geoCache[k] || (geoCache[k] = new THREE.BoxGeometry(x, y, z)); }
  function torusGeo(r, t) { const k = 't' + r.toFixed(3) + t.toFixed(3); return geoCache[k] || (geoCache[k] = new THREE.TorusGeometry(r, t, 8, 20)); }

  /* ───────── 포즈 정의 (오서독스: 왼발·왼손이 앞) ─────────
   * 회전 규칙: x 음수 = 팔/다리를 앞으로, 몸통 x 양수 = 앞으로 숙임, y 양수 = 왼쪽으로 돎,
   * 왼팔 z 양수 = 바깥으로, 오른팔 z 음수 = 바깥으로. */
  const STANCE = {
    hips: [0, -0.4, 0], spine: [0.1, 0.15, 0], chest: [0.06, 0.15, 0], neck: [-0.06, 0.05, 0], head: [0.02, 0.05, 0],
    lSh: [-0.75, 0, -0.2], lEl: [-1.95, 0, 0], lWr: [0, 0, 0], rSh: [-0.55, 0, 0.25], rEl: [-2.2, 0, 0], rWr: [0, 0, 0],
    lHip: [0, 0, 0.06], lKnee: [0, 0, 0], lAnk: [0, 0, 0], rHip: [0, 0, -0.06], rKnee: [0, 0, 0], rAnk: [0, 0, 0],
    py: -0.07, pz: 0, px: 0, ph: 1, lF: 0.24, rF: -0.2, lFy: 0, rFy: 0, ikL: 1, ikR: 1
  };
  const G_L = { lSh: [-0.55, 0, -0.42], lEl: [-2.55, 0, 0] }, G_R = { rSh: [-0.5, 0, 0.42], rEl: [-2.55, 0, 0] };
  const P = {
    stance: STANCE,
    neutral: { hips: [0, 0, 0], spine: [0.02, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], lSh: [0.05, 0, 0.12], lEl: [-0.15, 0, 0], rSh: [0.05, 0, -0.12], rEl: [-0.15, 0, 0], lF: 0.04, rF: -0.04, py: 0, lHip: [0, 0, 0.03], rHip: [0, 0, -0.03] },
    guardHigh: Object.assign({ neck: [0.12, 0.05, 0], head: [0.1, 0, 0], spine: [0.2, 0.15, 0], py: -0.1 }, G_L, G_R),
    guardBody: { lSh: [-0.15, 0, -0.38], lEl: [-2.05, 0, 0], rSh: [-0.15, 0, 0.38], rEl: [-2.05, 0, 0], spine: [0.38, 0.15, 0], chest: [0.15, 0.1, 0], neck: [-0.2, 0, 0], py: -0.16, lFy: 0.06 },
    jab: Object.assign({ hips: [0, -0.55, 0], spine: [0.1, -0.05, 0], chest: [0.06, -0.2, 0], neck: [-0.05, 0.3, 0], head: [0, 0.25, 0], lSh: [-1.52, 0, -0.1], lEl: [-0.06, 0, 0], pz: 0.08 }, G_R),
    crossW: { chest: [0.06, -0.05, 0], py: -0.1 },
    cross: Object.assign({ hips: [0, 0.05, 0], spine: [0.14, 0.3, 0], chest: [0.08, 0.38, 0], neck: [-0.05, -0.35, 0], head: [0, -0.25, 0], rSh: [-1.52, 0, 0.08], rEl: [-0.06, 0, 0], pz: 0.12, rF: -0.12 }, G_L),
    lhookW: { hips: [0, -0.25, 0], chest: [0.06, 0.2, 0], lSh: [-0.35, 0, 0.9], lEl: [-1.9, 0, 0] },
    lhook: Object.assign({ hips: [0, -0.6, 0], spine: [0.1, -0.3, 0], chest: [0.05, -0.35, 0], neck: [0, 0.6, 0], head: [0, 0.5, 0], lSh: [0, 0, 1.45], lEl: [-1.7, 0, 0], pz: 0.05 }, G_R),
    rhookW: { hips: [0, -0.15, 0], chest: [0.06, -0.1, 0], rSh: [-0.3, 0, -0.9], rEl: [-1.9, 0, 0] },
    rhook: Object.assign({ hips: [0, 0.3, 0], spine: [0.1, 0.35, 0], chest: [0.05, 0.4, 0], neck: [0, -0.5, 0], head: [0, -0.4, 0], rSh: [0, 0, -1.45], rEl: [-1.7, 0, 0], pz: 0.05, rF: -0.1 }, G_L),
    upperW: { py: -0.18, spine: [0.25, 0.2, 0], chest: [0.1, 0.25, 0], rSh: [-0.35, 0, 0.2], rEl: [-1.9, 0, 0] },
    upper: Object.assign({ py: -0.03, spine: [0.02, 0.3, 0], chest: [-0.05, 0.4, 0], neck: [0.05, -0.4, 0], head: [0, -0.3, 0], rSh: [-1.2, 0, 0.12], rEl: [-1.95, 0, 0], pz: 0.12 }, G_L),
    bodyW: { py: -0.2, spine: [0.3, 0.2, 0] },
    body: Object.assign({ py: -0.26, spine: [0.38, 0.3, 0], chest: [0.12, 0.35, 0], neck: [-0.35, -0.3, 0], rSh: [-1.3, 0, 0.1], rEl: [-0.12, 0, 0], pz: 0.14 }, G_L),
    elbowW: { hips: [0, -0.2, 0], chest: [0.06, 0.2, 0], lSh: [-0.3, 0, 1.0], lEl: [-2.4, 0, 0] },
    elbow: Object.assign({ hips: [0, -0.7, 0], spine: [0.12, -0.3, 0], chest: [0.05, -0.45, 0], neck: [0, 0.7, 0], head: [0, 0.5, 0], lSh: [-0.12, 0, 1.5], lEl: [-2.7, 0, 0], pz: 0.18 }, G_R),
    lkW: { hips: [0, 0.2, 0], rHip: [-0.4, 0, -0.3], rKnee: [0.9, 0, 0], ikR: 0, lF: 0.12 },
    lowkick: Object.assign({ hips: [0, 0.75, 0], spine: [0.05, -0.35, -0.15], chest: [0, -0.3, 0], neck: [0, -0.1, 0], rHip: [-0.5, 0, -0.6], rKnee: [0.2, 0, 0], ikR: 0, lF: 0.08, rSh: [0.25, 0, 0.35], rEl: [-1.0, 0, 0] }, G_L),
    mkCh: { hips: [0, 0.5, 0], spine: [0.0, -0.3, -0.2], chest: [0, -0.25, 0], rHip: [-1.0, 0, -0.6], rKnee: [1.8, 0, 0], ikR: 0, lF: 0.05, py: -0.04 },
    midkick: Object.assign({ hips: [0, 1.05, 0], spine: [0.0, -0.5, -0.38], chest: [0, -0.45, 0], neck: [0, -0.1, 0.25], rHip: [-0.2, 0, -1.38], rKnee: [0.1, 0, 0], ikR: 0, lF: 0.04, py: -0.05, rSh: [0.35, 0, 0.4], rEl: [-0.8, 0, 0] }, G_L),
    hkCh: { hips: [0, 0.6, 0], spine: [-0.05, -0.3, -0.3], chest: [0, -0.3, 0], rHip: [-1.3, 0, -0.9], rKnee: [2.0, 0, 0], ikR: 0, lF: 0.05, py: -0.03 },
    highkick: Object.assign({ hips: [0, 1.15, 0], spine: [-0.12, -0.5, -0.55], chest: [0, -0.45, 0], neck: [0, -0.15, 0.4], rHip: [-0.25, 0, -1.98], rKnee: [0.1, 0, 0], ikR: 0, lF: 0.04, py: -0.02, rSh: [0.4, 0, 0.5], rEl: [-0.6, 0, 0] }, G_L),
    fkCh: { lHip: [-1.4, 0, 0.05], lKnee: [1.95, 0, 0], ikL: 0, rF: -0.12, spine: [-0.05, 0.15, 0], hips: [0, -0.15, 0] },
    frontkick: Object.assign({ lHip: [-1.48, 0, 0.05], lKnee: [0.05, 0, 0], lAnk: [0.6, 0, 0], ikL: 0, rF: -0.15, spine: [-0.28, 0.15, 0], chest: [-0.05, 0.1, 0], neck: [0.25, 0, 0], hips: [0, -0.15, 0], py: -0.05, pz: -0.04 }, G_L, G_R),
    kneeCh: { rHip: [-0.9, 0, 0], rKnee: [1.4, 0, 0], ikR: 0, hips: [0, 0.1, 0] },
    knee: { rHip: [-1.55, 0, 0], rKnee: [2.15, 0, 0], ikR: 0, hips: [0, 0.35, 0], spine: [-0.12, 0, 0], chest: [0, -0.2, 0], pz: 0.22, lF: 0.0, lSh: [-1.45, 0, -0.45], lEl: [-1.4, 0, 0], rSh: [-1.45, 0, 0.45], rEl: [-1.4, 0, 0] },
    giftW: { rSh: [0.6, 0, 0.45], rEl: [-1.6, 0, 0], chest: [0.06, -0.45, 0], hips: [0, -0.55, 0], py: -0.12, lSh: [-1.0, 0, 0.3], lEl: [-0.6, 0, 0] },
    gift: Object.assign({ hips: [0, 0.25, 0], spine: [0.15, 0.35, 0], chest: [0.08, 0.5, 0], neck: [-0.05, -0.45, 0], head: [0, -0.3, 0], rSh: [-1.55, 0, 0.04], rEl: [-0.04, 0, 0], pz: 0.3, rF: -0.1 }, G_L),
    sackW: { lSh: [-2.9, 0, -0.25], rSh: [-2.9, 0, 0.25], lEl: [-0.5, 0, 0], rEl: [-0.5, 0, 0], spine: [-0.3, 0, 0], chest: [-0.1, 0, 0], hips: [0, 0, 0], py: 0.02 },
    sack: { lSh: [-1.2, 0, -0.25], rSh: [-1.2, 0, 0.25], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0], spine: [0.55, 0, 0], chest: [0.2, 0, 0], hips: [0, 0, 0], py: -0.22, pz: 0.15 },
    overhandW: { rSh: [-0.2, 0, -0.7], rEl: [-1.7, 0, 0], chest: [0.06, -0.15, 0], py: -0.1 },
    overhand: Object.assign({ hips: [0, 0.1, 0], spine: [0.3, 0.35, 0], chest: [0.12, 0.45, 0], neck: [-0.3, -0.35, 0], rSh: [-2.0, 0, 0.2], rEl: [-0.35, 0, 0], py: -0.14, pz: 0.14, rF: -0.12 }, G_L),
    supW: { rHip: [-0.8, 0, 0], rKnee: [1.4, 0, 0], ikR: 0, py: -0.05, rSh: [-0.3, 0, 0.3], rEl: [-1.9, 0, 0] },
    superman: Object.assign({ hips: [0, 0.1, 0], spine: [0.15, 0.35, 0], chest: [0.08, 0.4, 0], neck: [-0.1, -0.35, 0], rSh: [-1.55, 0, 0.06], rEl: [-0.06, 0, 0], py: 0.1, pz: 0.25, lFy: 0.15, rFy: 0.22, rF: -0.4, lF: 0.1 }, G_L),
    spinW: { chest: [0.06, 0.3, 0], rSh: [-0.2, 0, -0.3], rEl: [-1.8, 0, 0] },
    spinfist: Object.assign({ hips: [0, 0, 0], spine: [0.05, 0.5, 0], chest: [0, 0.4, 0], neck: [0, -0.6, 0], rSh: [0, 0, -1.5], rEl: [-0.15, 0, 0] }, G_L),
    flyW: { py: -0.15, rHip: [-0.4, 0, 0], rKnee: [0.8, 0, 0], ikR: 0 },
    flyknee: { py: 0.25, hips: [0, 0.2, 0], spine: [-0.1, 0, 0], rHip: [-1.6, 0, 0], rKnee: [2.2, 0, 0], lHip: [-0.3, 0, 0.1], lKnee: [1.6, 0, 0], ikR: 0, ikL: 0, pz: 0.25, lSh: [-1.5, 0, -0.45], lEl: [-1.3, 0, 0], rSh: [-1.5, 0, 0.45], rEl: [-1.3, 0, 0] },
    sbkCh: { rHip: [-0.9, 0, 0], rKnee: [1.8, 0, 0], ikR: 0, spine: [0.2, 0, 0], lF: 0.05 },
    sbk: { rHip: [1.35, 0, 0], rKnee: [0.1, 0, 0], rAnk: [0.6, 0, 0], ikR: 0, spine: [0.75, 0, 0], chest: [0.1, 0, 0], neck: [-0.7, 0, 0], lF: 0.08, hips: [0, 0, 0], py: -0.05 },
    taunt1: { hips: [0, 0, 0], spine: [0, 0.1, 0], rSh: [-0.45, 0, 0.55], rEl: [-2.65, 0, 0], lSh: [-0.2, 0, 0.6], lEl: [-1.3, 0, 0], neck: [0, 0.2, 0], lF: 0.1, rF: -0.1 },
    taunt2: { hips: [0, 0, 0], spine: [-0.25, 0, 0], neck: [-0.3, 0, 0], lSh: [-0.3, 0, -0.15], lEl: [-1.3, 0, 0], rSh: [-0.3, 0, 0.15], rEl: [-1.3, 0, 0], py: -0.04, lF: 0.1, rF: -0.1 },
    hitHead: { neck: [-0.38, 0, 0], head: [-0.3, 0, 0], spine: [-0.12, 0.15, 0], chest: [-0.1, 0.15, 0], py: -0.05, pz: -0.1 },
    hitBody: { spine: [0.5, 0.15, 0], chest: [0.22, 0.1, 0], py: -0.16, lSh: [-0.1, 0, -0.35], lEl: [-2.0, 0, 0], rSh: [-0.1, 0, 0.35], rEl: [-2.0, 0, 0] },
    hitLeg: { py: -0.14, lKnee: [0.5, 0, 0], spine: [0.15, 0.15, 0.12] },
    slipL: { spine: [0.2, 0.15, -0.42], chest: [0.1, 0.15, -0.2], neck: [0, 0, 0.25], py: -0.16, px: 0.13 },
    slipR: { spine: [0.2, 0.15, 0.42], chest: [0.1, 0.15, 0.2], neck: [0, 0, -0.25], py: -0.16, px: -0.13 },
    backstep: { spine: [-0.06, 0.15, 0], py: -0.05, lF: 0.05, rF: -0.32 },
    clinch: { hips: [0, -0.1, 0], spine: [0.32, 0.05, 0], chest: [0.12, 0, 0], neck: [0.18, 0, 0], lSh: [-1.78, 0, -0.55], lEl: [-1.15, 0, 0], rSh: [-1.78, 0, 0.55], rEl: [-1.15, 0, 0], py: -0.06, lF: 0.12, rF: -0.25 },
    shoot: { hips: [0, -0.1, 0], py: -0.46, spine: [0.95, 0, 0], chest: [0.25, 0, 0], neck: [-0.65, 0, 0], head: [-0.2, 0, 0], lSh: [-1.3, 0, -0.12], lEl: [-0.6, 0, 0], rSh: [-1.3, 0, 0.12], rEl: [-0.6, 0, 0], lF: 0.55, rF: -0.45, pz: 0.25 },
    sprawl: { hips: [0, 0, 0], py: -0.5, spine: [1.0, 0, 0], chest: [0.2, 0, 0], neck: [-0.6, 0, 0], lSh: [-1.55, 0, -0.1], lEl: [-0.3, 0, 0], rSh: [-1.55, 0, 0.1], rEl: [-0.3, 0, 0], lF: -0.55, rF: -0.75, pz: -0.2 },
    stumble: { hips: [0, 0, 0], py: -0.3, spine: [0.7, 0, 0], neck: [-0.4, 0, 0], lSh: [-1.0, 0, 0.3], lEl: [-0.4, 0, 0], rSh: [-1.0, 0, -0.3], rEl: [-0.4, 0, 0], lF: 0.35, rF: -0.35 },
    // 그라운드
    supGuard: { ph: 0.17, py: 0, hips: [-1.5, 0, 0], spine: [0.1, 0, 0], chest: [0.12, 0, 0], neck: [0.45, 0, 0], head: [0.1, 0, 0], lSh: [-1.9, 0, -0.3], lEl: [-1.1, 0, 0], rSh: [-1.9, 0, 0.3], rEl: [-1.1, 0, 0], lHip: [-1.25, 0, 0.6], lKnee: [1.75, 0, 0], rHip: [-1.25, 0, -0.6], rKnee: [1.75, 0, 0], ikL: 0, ikR: 0, lF: 0, rF: 0 },
    supFlat: { ph: 0.15, py: 0, hips: [-1.55, 0, 0], spine: [0.05, 0, 0], chest: [0.05, 0, 0], neck: [0.3, 0, 0], head: [0, 0, 0], lSh: [-1.6, 0, -0.15], lEl: [-1.4, 0, 0], rSh: [-1.6, 0, 0.15], rEl: [-1.4, 0, 0], lHip: [-0.5, 0, 0.25], lKnee: [1.0, 0, 0], rHip: [-0.5, 0, -0.25], rKnee: [1.0, 0, 0], ikL: 0, ikR: 0 },
    koFlat: { ph: 0.12, py: 0, hips: [-1.57, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0.6, 0], lSh: [0, 0, 1.3], lEl: [-0.3, 0, 0], rSh: [0, 0, -1.2], rEl: [-0.5, 0, 0], lHip: [0, 0, 0.18], lKnee: [0.15, 0, 0], rHip: [-0.2, 0, -0.1], rKnee: [0.4, 0, 0], ikL: 0, ikR: 0, lWr: [0, 0, 0], rWr: [0, 0, 0] },
    sitDazed: { ph: 0.15, py: 0, hips: [-0.45, 0, 0], spine: [0.1, 0, 0], chest: [0, 0, 0], neck: [0.3, 0.3, 0], head: [0, 0, 0.2], lSh: [0.7, 0, 0.35], lEl: [0, 0, 0], rSh: [0.7, 0, -0.35], rEl: [0, 0, 0], lHip: [-1.15, 0, 0.2], lKnee: [0.4, 0, 0], rHip: [-1.0, 0, -0.25], rKnee: [0.8, 0, 0], ikL: 0, ikR: 0 },
    topGuard: { ph: 0.52, py: 0, pz: 0, hips: [0.2, 0, 0], spine: [0.45, 0, 0], chest: [0.15, 0, 0], neck: [-0.5, 0, 0], head: [-0.1, 0, 0], lSh: [-1.2, 0, -0.2], lEl: [-1.3, 0, 0], rSh: [-1.2, 0, 0.2], rEl: [-1.3, 0, 0], lHip: [-0.2, 0, 0.35], lKnee: [1.75, 0, 0], rHip: [-0.2, 0, -0.35], rKnee: [1.75, 0, 0], ikL: 0, ikR: 0, lAnk: [0.5, 0, 0], rAnk: [0.5, 0, 0] },
    topMount: { ph: 0.47, py: 0, pz: 0, hips: [0.1, 0, 0], spine: [0.15, 0, 0], chest: [0.05, 0, 0], neck: [-0.15, 0, 0], head: [0, 0, 0], lSh: [-1.0, 0, -0.2], lEl: [-1.6, 0, 0], rSh: [-1.0, 0, 0.2], rEl: [-1.6, 0, 0], lHip: [-0.55, 0, 0.95], lKnee: [2.2, 0, 0], rHip: [-0.55, 0, -0.95], rKnee: [2.2, 0, 0], ikL: 0, ikR: 0 },
    topSide: { ph: 0.42, py: 0, pz: 0, hips: [0.5, 0, 0], spine: [0.7, 0, 0], chest: [0.2, 0, 0], neck: [-0.6, 0, 0], head: [0, 0, 0], lSh: [-1.4, 0, -0.3], lEl: [-0.6, 0, 0], rSh: [-1.0, 0, 0.3], rEl: [-0.8, 0, 0], lHip: [-0.45, 0, 0.5], lKnee: [1.9, 0, 0], rHip: [-0.1, 0, -0.6], rKnee: [1.7, 0, 0], ikL: 0, ikR: 0 },
    gpW: { rSh: [-2.5, 0, 0.45], rEl: [-2.2, 0, 0], chest: [0.1, -0.35, 0] },
    gp: { rSh: [-0.95, 0, 0.15], rEl: [-0.1, 0, 0], chest: [0.25, 0.3, 0], spine: [0.65, 0, 0] },
    subChoke: { lSh: [-1.6, 0, -0.95], lEl: [-1.9, 0, 0], rSh: [-1.6, 0, 0.95], rEl: [-1.9, 0, 0], spine: [0.95, 0, 0], neck: [-0.5, 0, 0] },
    subLegs: { ph: 0.17, hips: [-1.5, 0, 0], spine: [0.15, 0, 0], neck: [0.5, 0, 0], lSh: [-0.7, 0, -0.1], lEl: [-1.9, 0, 0], rSh: [-0.7, 0, 0.1], rEl: [-1.9, 0, 0], lHip: [-1.65, 0, 0.3], lKnee: [0.6, 0, 0], rHip: [-1.6, 0, -0.35], rKnee: [0.9, 0, 0], ikL: 0, ikR: 0 },
    struggle: { lSh: [-2.2, 0, -0.1], lEl: [-0.4, 0, 0], rSh: [-2.2, 0, 0.1], rEl: [-0.4, 0, 0], neck: [0.6, 0.3, 0] },
    victory: { hips: [0, 0, 0], spine: [-0.15, 0, 0], chest: [-0.05, 0, 0], neck: [-0.3, 0, 0], head: [-0.1, 0, 0], lSh: [-0.2, 0, 2.75], lEl: [-0.25, 0, 0], rSh: [-0.2, 0, -2.75], rEl: [-0.25, 0, 0], lF: 0.12, rF: -0.12, py: 0, lHip: [0, 0, 0.1], rHip: [0, 0, -0.1] },
    defeat: { hips: [0, 0, 0], spine: [0.45, 0, 0], chest: [0.1, 0, 0], neck: [0.6, 0, 0], head: [0.1, 0, 0], lSh: [0.05, 0, 0.08], lEl: [-0.25, 0, 0], rSh: [0.05, 0, -0.08], rEl: [-0.25, 0, 0], py: -0.04, lF: 0.06, rF: -0.06 },
    refFight: { rSh: [-1.45, 0, 0.15], rEl: [-0.1, 0, 0], lSh: [-1.45, 0, -0.15], lEl: [-0.1, 0, 0], spine: [0.2, 0, 0] },
    refWave: { lSh: [-0.2, 0, 2.2], lEl: [-0.3, 0, 0], rSh: [-0.2, 0, -2.2], rEl: [-0.3, 0, 0], spine: [0.05, 0, 0] }
  };

  /* 키프레임 애니메이션 — [시간 비율, 포즈 이름 또는 null(기본 자세)] */
  const ANIMS = {
    jab: [[0, null], [0.30, 'jab'], [0.55, 'jab'], [1, null]],
    cross: [[0, null], [0.14, 'crossW'], [0.34, 'cross'], [0.56, 'cross'], [1, null]],
    lhook: [[0, null], [0.18, 'lhookW'], [0.36, 'lhook'], [0.58, 'lhook'], [1, null]],
    rhook: [[0, null], [0.18, 'rhookW'], [0.38, 'rhook'], [0.6, 'rhook'], [1, null]],
    upper: [[0, null], [0.2, 'upperW'], [0.4, 'upper'], [0.62, 'upper'], [1, null]],
    body: [[0, null], [0.18, 'bodyW'], [0.36, 'body'], [0.58, 'body'], [1, null]],
    elbow: [[0, null], [0.2, 'elbowW'], [0.36, 'elbow'], [0.6, 'elbow'], [1, null]],
    lowkick: [[0, null], [0.2, 'lkW'], [0.38, 'lowkick'], [0.62, 'lowkick'], [1, null]],
    midkick: [[0, null], [0.22, 'mkCh'], [0.4, 'midkick'], [0.62, 'midkick'], [0.82, 'mkCh'], [1, null]],
    highkick: [[0, null], [0.24, 'hkCh'], [0.42, 'highkick'], [0.62, 'highkick'], [0.82, 'hkCh'], [1, null]],
    frontkick: [[0, null], [0.2, 'fkCh'], [0.38, 'frontkick'], [0.6, 'frontkick'], [0.8, 'fkCh'], [1, null]],
    knee: [[0, null], [0.22, 'kneeCh'], [0.38, 'knee'], [0.62, 'knee'], [1, null]],
    giftpunch: [[0, null], [0.3, 'giftW'], [0.5, 'gift'], [0.72, 'gift'], [1, null]],
    powerkick: [[0, null, 0], [0.3, 'hkCh', PI], [0.5, 'highkick', 2 * PI], [0.68, 'highkick', 2 * PI], [1, null, 2 * PI]],
    sackslam: [[0, null], [0.32, 'sackW'], [0.55, 'sack'], [0.75, 'sack'], [1, null]],
    overhand: [[0, null], [0.22, 'overhandW'], [0.4, 'overhand'], [0.62, 'overhand'], [1, null]],
    superman: [[0, null], [0.3, 'supW'], [0.48, 'superman'], [0.68, 'superman'], [1, null]],
    spinfist: [[0, null, 0], [0.3, 'spinW', PI * 0.8], [0.48, 'spinfist', 2 * PI], [0.68, 'spinfist', 2 * PI], [1, null, 2 * PI]],
    flyknee: [[0, null], [0.25, 'flyW'], [0.46, 'flyknee'], [0.68, 'flyknee'], [1, null]],
    spinkick: [[0, null, 0], [0.3, 'sbkCh', PI * 0.8], [0.46, 'sbk', PI], [0.66, 'sbk', PI], [1, null, 2 * PI]],
    taunt: [[0, null], [0.15, 'taunt1'], [0.4, 'taunt2'], [0.62, 'taunt2'], [0.82, 'taunt1'], [1, null]],
    gpunch: [[0, null], [0.4, 'gpW'], [0.55, 'gp'], [0.75, 'gp'], [1, null]]
  };

  /* 기술별 조준 관절 — yaw(좌우)·pitch(상하) 보정을 어느 관절에 더할지 */
  const AIM = {
    jab: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['lSh', 0, 1]], max: [0.7, 0.8] },
    cross: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 0, 1]], max: [0.7, 0.8] },
    lhook: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['lSh', 2, 1]], max: [0.7, 0.8] },
    rhook: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 2, 1]], max: [0.7, 0.8] },
    upper: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 0, 1]], max: [0.6, 0.6] },
    body: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 0, 1]], max: [0.6, 0.7] },
    elbow: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['lSh', 2, 1]], max: [0.6, 0.7] },
    giftpunch: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 0, 1]], max: [0.7, 0.8] },
    sackslam: { yaw: [['chest', 1, 1]], pitch: [['lSh', 0, 1], ['rSh', 0, 1]], max: [0.6, 0.9] },
    lowkick: { yaw: [['hips', 1, 1]], pitch: [['rHip', 2, 1]], max: [0.6, 0.7] },
    midkick: { yaw: [['hips', 1, 1]], pitch: [['rHip', 2, 1]], max: [0.6, 0.7] },
    highkick: { yaw: [['hips', 1, 1]], pitch: [['rHip', 2, 1]], max: [0.6, 0.8] },
    powerkick: { yaw: [['hips', 1, 1]], pitch: [['rHip', 2, 1]], max: [0.6, 0.8] },
    frontkick: { yaw: [['hips', 1, 1]], pitch: [['lHip', 0, 1]], max: [0.5, 0.6] },
    knee: { yaw: [['hips', 1, 1]], pitch: [['rHip', 0, 1]], max: [0.5, 0.5] },
    overhand: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 0, 1]], max: [0.7, 0.8] },
    superman: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 0, 1]], max: [0.7, 0.8] },
    spinfist: { yaw: [['chest', 1, 0.6], ['spine', 1, 0.4]], pitch: [['rSh', 2, 1]], max: [0.8, 0.8] },
    flyknee: { yaw: [['hips', 1, 1]], pitch: [['rHip', 0, 1]], max: [0.5, 0.6] },
    spinkick: { yaw: [['hips', 1, 1]], pitch: [['rHip', 0, 1]], max: [0.7, 0.7] }
  };
  function addAim(pose, aim, a, b) {
    for (const j of aim.yaw) pose[j[0]][j[1]] += a * j[2];
    for (const j of aim.pitch) pose[j[0]][j[1]] += b * j[2];
  }

  /* ───────── 포즈 계산 도우미 ───────── */
  function newPose() {
    const p = {}; JOINTS.forEach(j => { p[j] = [0, 0, 0]; }); SCALARS.forEach(s => { p[s] = 0; }); p.ph = 1; return p;
  }
  function copyPose(src, dst) {
    dst = dst || newPose();
    for (let i = 0; i < JOINTS.length; i++) { const j = JOINTS[i], a = src[j], b = dst[j]; b[0] = a[0]; b[1] = a[1]; b[2] = a[2]; }
    for (let i = 0; i < SCALARS.length; i++) dst[SCALARS[i]] = src[SCALARS[i]];
    return dst;
  }
  // 부분 포즈를 전체 포즈 위에 덮어쓴다 (다리 각도를 직접 주면 그 다리는 IK 를 끈다)
  function overlay(full, part, w) {
    if (!part) return full;
    if (w == null) w = 1;
    for (const k in part) {
      const v = part[k];
      if (Array.isArray(v)) { const d = full[k]; if (!d) continue; d[0] += (v[0] - d[0]) * w; d[1] += (v[1] - d[1]) * w; d[2] += (v[2] - d[2]) * w; }
      else if (k in full) full[k] += (v - full[k]) * w;
    }
    if (part.ikL === undefined && (part.lHip || part.lKnee) && part.lF === undefined) full.ikL += (0 - full.ikL) * w;
    if (part.ikR === undefined && (part.rHip || part.rKnee) && part.rF === undefined) full.ikR += (0 - full.ikR) * w;
    return full;
  }
  function lerpPose(a, b, t, out) {
    for (let i = 0; i < JOINTS.length; i++) {
      const j = JOINTS[i], x = a[j], y = b[j], o = out[j];
      o[0] = x[0] + (y[0] - x[0]) * t; o[1] = x[1] + (y[1] - x[1]) * t; o[2] = x[2] + (y[2] - x[2]) * t;
    }
    for (let i = 0; i < SCALARS.length; i++) { const s = SCALARS[i]; out[s] = a[s] + (b[s] - a[s]) * t; }
    return out;
  }
  const smooth = t => t * t * (3 - 2 * t);
  const _ka = newPose(), _kb = newPose();
  // 키프레임 샘플: base(현재 기본 자세) 위에 키 포즈를 얹어 시간 t(0~1) 의 포즈를 out 에 만든다. 회전(spin) 값을 돌려준다
  function sampleAnim(name, t, base, out) {
    const keys = ANIMS[name];
    if (!keys) { copyPose(base, out); return 0; }
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const k0 = keys[i], k1 = keys[i + 1];
    const u = Math.max(0, Math.min(1, (t - k0[0]) / Math.max(1e-4, k1[0] - k0[0])));
    copyPose(base, _ka); overlay(_ka, k0[1] ? P[k0[1]] : null);
    copyPose(base, _kb); overlay(_kb, k1[1] ? P[k1[1]] : null);
    lerpPose(_ka, _kb, smooth(u), out);
    const s0 = k0[2] || 0, s1 = k1[2] || 0;
    return s0 + (s1 - s0) * u;
  }

  /* 2관절 다리 IK — 발이 엉덩이 기준 앞으로 d, 위로 lift 만큼 떨어진 곳에 닿도록 고관절·무릎 각도를 구한다 */
  function legIK(T, S, H, d, out) {
    let D = Math.sqrt(H * H + d * d);
    const maxD = (T + S) * 0.999; if (D > maxD) D = maxD; if (D < 0.05) D = 0.05;
    const phi = Math.atan2(d, H);
    const alpha = Math.acos(Math.max(-1, Math.min(1, (T * T + D * D - S * S) / (2 * T * D))));
    const knee = PI - Math.acos(Math.max(-1, Math.min(1, (T * T + S * S - D * D) / (2 * T * S))));
    out[0] = -(phi + alpha); out[1] = knee;
    return out;
  }
  const _ik = [0, 0];

  /* ───────── 재질 ───────── */
  function mkMat(color, o) {
    o = o || {};
    return new THREE.MeshStandardMaterial({ color, roughness: o.r != null ? o.r : 0.72, metalness: o.m || 0, emissive: o.e || 0x000000, emissiveIntensity: o.ei || 1, flatShading: !!o.flat });
  }

  /* ───────── 캐릭터 만들기 ───────── */
  function build(look, opts) {
    opts = opts || {};
    const s = look.scale || 1, g = look.girth || 1, al = look.armLen || 1, ll = look.legLen || 1, tl = look.torsoLen || 1, hs = look.head || 1;
    const C = look.colors || {};
    const sp = look.species;
    const mats = [];
    const M = (c, o) => { const m = mkMat(c, o); mats.push(m); return m; };
    const furry = ['bear', 'wolf', 'gorilla', 'reindeer'].includes(sp);
    const skin = M(C.skin, { r: furry ? 0.95 : 0.6 });
    const top = C.top != null ? M(C.top, { r: sp === 'santa' ? 0.9 : 0.7 }) : skin;
    const bottom = M(C.bottom != null ? C.bottom : C.skin, { r: 0.8 });
    const trim = M(C.trim != null ? C.trim : 0xffffff, { r: 0.9 });
    const glove = M(C.glove != null ? C.glove : 0x111111, { r: 0.45 });
    const boot = M(C.boot != null ? C.boot : C.skin, { r: 0.55 });
    const dark = M(0x111111, { r: 0.4 });
    const white = M(0xffffff, { r: 0.4 });

    const T = 0.44 * ll * s, SH = 0.44 * ll * s, ankH = 0.075 * s;
    const hipH = T + SH + ankH;
    const U = 0.29 * al * s, F = 0.27 * al * s;

    const root = new THREE.Group();
    const spinner = new THREE.Group(); root.add(spinner); // 회전 기술용
    const J = {};
    const G = (name, parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x || 0, y || 0, z || 0); parent.add(o); if (name) J[name] = o; return o; };
    const mesh = (geo, mat, parent, x, y, z, sx, sy, sz) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
      if (sx) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
      m.castShadow = true; m.receiveShadow = false; parent.add(m); return m;
    };

    G('hips', spinner, 0, hipH, 0);
    G('spine', J.hips, 0, 0.1 * s, 0);
    G('chest', J.spine, 0, 0.2 * s * tl, 0);
    G('neck', J.chest, 0, 0.27 * s * tl, 0);
    G('head', J.neck, 0, 0.08 * s, 0);
    const shX = 0.19 * s * (0.55 + 0.45 * g), shY = 0.21 * s * tl;
    G('lSh', J.chest, shX, shY, 0); G('lEl', J.lSh, 0, -U, 0); G('lWr', J.lEl, 0, -F, 0);
    G('rSh', J.chest, -shX, shY, 0); G('rEl', J.rSh, 0, -U, 0); G('rWr', J.rEl, 0, -F, 0);
    const hx = 0.095 * s * (0.6 + 0.4 * g);
    G('lHip', J.hips, hx, -0.03 * s, 0); G('lKnee', J.lHip, 0, -T, 0); G('lAnk', J.lKnee, 0, -SH, 0);
    G('rHip', J.hips, -hx, -0.03 * s, 0); G('rKnee', J.rHip, 0, -SH * 0 - T, 0); G('rAnk', J.rKnee, 0, -SH, 0);

    // 판정용 표시점
    const mk = {};
    const marker = (name, parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); mk[name] = o; };
    marker('lHand', J.lWr, 0, -0.06 * s, 0.01); marker('rHand', J.rWr, 0, -0.06 * s, 0.01);
    marker('lElbow', J.lEl, 0, 0, 0); marker('rElbow', J.rEl, 0, 0, 0);
    marker('lFoot', J.lAnk, 0, -0.03 * s, 0.1 * s); marker('rFoot', J.rAnk, 0, -0.03 * s, 0.1 * s);
    marker('lShin', J.lKnee, 0, -SH * 0.7, 0.03 * s); marker('rShin', J.rKnee, 0, -SH * 0.7, 0.03 * s);
    marker('lKnee', J.lKnee, 0, 0, 0.06 * s); marker('rKnee', J.rKnee, 0, 0, 0.06 * s);
    marker('headC', J.head, 0, 0.1 * s * hs, 0.02 * s);
    marker('chestC', J.chest, 0, 0.06 * s, 0.07 * s * g);
    marker('sack', J.rWr, 0, -0.45 * s, 0.05);

    /* 공통 몸통 */
    const torsoMat = top, armMat = (sp === 'santa' || sp === 'elf') ? top : skin;
    const thighMat = ['santa', 'elf', 'singlet'].includes(sp) || look.outfit === 'singlet' ? (look.outfit === 'singlet' ? top : bottom) : skin;
    const shinMat = sp === 'santa' ? boot : (sp === 'elf' ? bottom : skin);
    if (sp !== 'snowman') {
      mesh(sphereGeo(0.16 * s), bottom, J.hips, 0, 0.0, 0, g * 1.0, 0.72, g * 0.78);
      const ab = mesh(limbGeo(0.24 * s * tl, 0.15 * s * g, 0.135 * s * g, 0.0, 14), torsoMat, J.spine, 0, 0.21 * s * tl, 0); ab.scale.set(1, 1, 0.74);
      const ch = mesh(limbGeo(0.3 * s * tl, 0.185 * s * (0.6 + 0.4 * g), 0.145 * s * g, 0.015 * s, 16), torsoMat, J.chest, 0, 0.3 * s * tl, 0); ch.scale.set(1, 1, 0.7);
      mesh(cylGeo(0.05 * s * Math.sqrt(g), 0.06 * s * Math.sqrt(g), 0.14 * s), skin, J.neck, 0, 0.03 * s, 0);
    }
    // 팔
    const armR = 0.052 * s * Math.pow(g, 0.6);
    ['l', 'r'].forEach(side => {
      mesh(limbGeo(U, armR, armR * 0.8, 0.012 * s * g, 10), armMat, J[side + 'Sh'], 0, 0, 0);
      mesh(limbGeo(F, armR * 0.85, armR * 0.65, 0.008 * s, 10), sp === 'santa' ? top : skin, J[side + 'El'], 0, 0, 0);
      const gl = mesh(sphereGeo(0.064 * s), glove, J[side + 'Wr'], 0, -0.05 * s, 0.012 * s, 1, 0.92, 1.15);
      gl.userData.glove = true;
      if (sp === 'santa') mesh(torusGeo(armR * 0.85, 0.022 * s), trim, J[side + 'El'], 0, -F * 0.9, 0).rotation.x = PI / 2;
      if (furry || look.muscle) mesh(sphereGeo(armR * 1.45), armMat, J[side + 'Sh'], 0, -0.02 * s, 0, 1.05, 1.0, 1.0); // 어깨 근육
    });
    // 다리
    const legR = 0.1 * s * Math.pow(g, 0.7);
    ['l', 'r'].forEach(side => {
      mesh(limbGeo(T, legR, legR * 0.68, 0.012 * s, 12), thighMat, J[side + 'Hip'], 0, 0, 0);
      mesh(limbGeo(SH, legR * 0.7, legR * 0.45, 0.016 * s, 12), shinMat, J[side + 'Knee'], 0, 0, 0);
      const ft = mesh(sphereGeo(0.06 * s, 12, 8), sp === 'penguin' ? trim : boot, J[side + 'Ank'], 0, -0.035 * s, 0.05 * s, 0.85, 0.6, 2.0);
      ft.userData.foot = true;
    });

    /* 종별 장식 */
    const H = J.head, hr = 0.105 * s * hs;
    const face = (eyeColor, eyeY, eyeZ, spread) => {
      const em = M(eyeColor || 0x1a1a1a, { r: 0.2 });
      mesh(sphereGeo(0.016 * s * hs), em, H, spread || 0.038 * s * hs, eyeY, eyeZ);
      mesh(sphereGeo(0.016 * s * hs), em, H, -(spread || 0.038 * s * hs), eyeY, eyeZ);
    };
    const extras = {};
    if (sp === 'santa' || sp === 'human' || sp === 'elf') {
      mesh(sphereGeo(hr, 18, 14), skin, H, 0, 0.1 * s * hs, 0, 0.92, 1.08, 1.0);
      face(sp === 'elf' ? 0x5a1a8a : 0x1f2a3a, 0.115 * s * hs, 0.088 * s * hs);
      mesh(sphereGeo(0.022 * s * hs), skin, H, 0, 0.09 * s * hs, 0.1 * s * hs, 0.9, 1, 1.1); // 코
      mesh(sphereGeo(0.028 * s * hs), skin, H, 0.096 * s * hs, 0.1 * s * hs, 0, 0.5, 1, 0.8); // 귀
      mesh(sphereGeo(0.028 * s * hs), skin, H, -0.096 * s * hs, 0.1 * s * hs, 0, 0.5, 1, 0.8);
    }
    if (sp === 'santa') {
      // 배, 벨트, 수염, 모자
      const belly = mesh(sphereGeo(0.25 * s, 20, 16), top, J.spine, 0, 0.1 * s, 0.08 * s, 1.05, 0.95, 0.95);
      extras.belly = belly;
      mesh(torusGeo(0.235 * s, 0.03 * s), dark, J.spine, 0, 0.02 * s, 0.07 * s, 1.08, 1, 0.98).rotation.x = PI / 2;
      mesh(boxGeo(0.1 * s, 0.08 * s, 0.03 * s), M(0xe0b020, { m: 0.8, r: 0.3 }), J.spine, 0, 0.02 * s, 0.33 * s);
      mesh(boxGeo(0.05 * s, 0.42 * s, 0.02 * s), trim, J.chest, 0, 0.12 * s, 0.13 * s, 1, 1, 1).rotation.x = -0.1;
      mesh(torusGeo(0.17 * s, 0.035 * s), trim, J.hips, 0, 0.05 * s, 0, 1.25, 1, 0.95).rotation.x = PI / 2;
      ['l', 'r'].forEach(side => mesh(cylGeo(legR * 0.72, legR * 0.6, SH * 0.55), boot, J[side + 'Knee'], 0, -SH * 0.72, 0));
      ['l', 'r'].forEach(side => mesh(torusGeo(legR * 0.72, 0.02 * s), trim, J[side + 'Knee'], 0, -SH * 0.45, 0).rotation.x = PI / 2);
      const beard = M(0xf4f2ee, { r: 1 });
      [[0, 0.02, 0.08, 0.085, 1.2, 1.1, 0.9], [0.05, 0.035, 0.07, 0.06, 1, 1, 0.9], [-0.05, 0.035, 0.07, 0.06, 1, 1, 0.9], [0, -0.04, 0.07, 0.07, 1, 1.2, 0.8], [0.07, 0.07, 0.04, 0.045, 1, 1.3, 1], [-0.07, 0.07, 0.04, 0.045, 1, 1.3, 1]].forEach(b =>
        mesh(sphereGeo(b[3] * s * hs, 12, 10), beard, H, b[0] * s * hs, b[1] * s * hs, b[2] * s * hs, b[4], b[5], b[6]));
      mesh(sphereGeo(0.03 * s * hs), beard, H, 0.035 * s * hs, 0.075 * s * hs, 0.105 * s * hs, 1.4, 0.6, 0.8); // 콧수염
      mesh(sphereGeo(0.03 * s * hs), beard, H, -0.035 * s * hs, 0.075 * s * hs, 0.105 * s * hs, 1.4, 0.6, 0.8);
      mesh(boxGeo(0.035 * s, 0.01 * s, 0.01 * s), beard, H, 0.04 * s * hs, 0.14 * s * hs, 0.095 * s * hs);
      mesh(boxGeo(0.035 * s, 0.01 * s, 0.01 * s), beard, H, -0.04 * s * hs, 0.14 * s * hs, 0.095 * s * hs);
      mesh(sphereGeo(0.025 * s * hs), M(0xe8968a, { r: 0.5 }), H, 0, 0.092 * s * hs, 0.112 * s * hs); // 빨간 코끝
      const hat = new THREE.Group(); hat.position.set(0, 0.17 * s * hs, -0.01 * s); hat.rotation.set(-0.35, 0, 0.15); H.add(hat);
      mesh(coneGeo(0.1 * s * hs, 0.26 * s * hs, 14), top, hat, 0, 0.12 * s * hs, 0);
      mesh(torusGeo(0.098 * s * hs, 0.028 * s * hs), trim, hat, 0, 0, 0).rotation.x = PI / 2;
      const pom = mesh(sphereGeo(0.035 * s * hs), trim, hat, 0, 0.25 * s * hs, 0);
      extras.pom = pom;
      // 특수 기술 소품: 선물 상자, 선물 주머니
      const gift = new THREE.Group(); J.rWr.add(gift); gift.position.set(0, -0.07 * s, 0.02); gift.visible = false;
      mesh(boxGeo(0.16 * s, 0.16 * s, 0.16 * s), M(0x1f8f4a, { r: 0.5 }), gift);
      mesh(boxGeo(0.17 * s, 0.17 * s, 0.035 * s), M(0xe0b020, { r: 0.4, m: 0.4 }), gift);
      mesh(boxGeo(0.035 * s, 0.17 * s, 0.17 * s), M(0xe0b020, { r: 0.4, m: 0.4 }), gift);
      extras.gift = gift;
      const sack = new THREE.Group(); J.rWr.add(sack); sack.position.set(0.12 * s, -0.3 * s, 0.05); sack.visible = false;
      mesh(sphereGeo(0.26 * s, 14, 12), M(0x8a5a2b, { r: 1 }), sack, 0, -0.1 * s, 0, 1, 1.15, 1);
      mesh(cylGeo(0.05 * s, 0.09 * s, 0.12 * s), M(0x8a5a2b, { r: 1 }), sack, 0, 0.16 * s, 0);
      mesh(torusGeo(0.06 * s, 0.015 * s), M(0xb3121d), sack, 0, 0.17 * s, 0).rotation.x = PI / 2;
      extras.sack = sack;
    }
    if (sp === 'human') {
      if (C.hair != null) mesh(sphereGeo(hr * 1.02, 16, 10, 0), M(C.hair, { r: 0.9 }), H, 0, 0.13 * s * hs, -0.01 * s, 0.93, 0.8, 1.0);
      if (look.outfit === 'boxer' || look.outfit === 'muay') {
        ['l', 'r'].forEach(side => mesh(cylGeo(legR * 1.12, legR * 1.0, T * 0.45), bottom, J[side + 'Hip'], 0, -T * 0.2, 0));
        mesh(cylGeo(0.18 * s * g, 0.17 * s * g, 0.07 * s), trim, J.hips, 0, 0.07 * s, 0, 1, 1, 0.8);
      }
      if (look.outfit === 'muay') {
        ['l', 'r'].forEach(side => mesh(cylGeo(legR * 0.5, legR * 0.5, 0.06 * s), trim, J[side + 'Knee'], 0, -SH * 0.95, 0));
        mesh(torusGeo(0.1 * s, 0.018 * s), M(0xb3121d), H, 0, 0.16 * s, 0).rotation.x = PI / 2 - 0.2; // 몽콘
      }
      if (look.outfit === 'singlet') {
        ['l', 'r'].forEach(side => mesh(cylGeo(legR * 1.05, legR * 0.95, T * 0.4), top, J[side + 'Hip'], 0, -T * 0.18, 0));
        ['l', 'r'].forEach(side => mesh(cylGeo(0.05 * s, 0.05 * s, 0.07 * s), trim, J[side + 'Knee'], 0, 0, 0, 1.6, 1, 1.6)); // 무릎 보호대
      }
      if (look.outfit === 'mma') {
        ['l', 'r'].forEach(side => mesh(cylGeo(legR * 1.1, legR * 1.0, T * 0.55), bottom, J[side + 'Hip'], 0, -T * 0.25, 0));
        mesh(boxGeo(0.06 * s, 0.25 * s, 0.01 * s), trim, J.chest, 0.08 * s, 0.1 * s, 0.13 * s);
      }
      if (look.outfit === 'boxer' || look.outfit === 'muay' || look.outfit === 'mma') {
        // 맨몸 근육 표현
        const pm = M(C.skin, { r: 0.6 });
        mesh(sphereGeo(0.085 * s * g), pm, J.chest, 0.075 * s, 0.13 * s, 0.075 * s * g, 1.1, 0.7, 0.6);
        mesh(sphereGeo(0.085 * s * g), pm, J.chest, -0.075 * s, 0.13 * s, 0.075 * s * g, 1.1, 0.7, 0.6);
        for (let i = 0; i < 3; i++) for (let k = -1; k <= 1; k += 2) mesh(sphereGeo(0.035 * s), pm, J.spine, k * 0.04 * s, 0.03 * s + i * 0.07 * s, 0.1 * s * g, 1, 0.8, 0.5);
      }
    }
    if (sp === 'elf') {
      mesh(coneGeo(0.025 * s, 0.11 * s, 6), skin, H, 0.11 * s, 0.13 * s, -0.01, 1, 1, 0.5).rotation.z = -1.2;
      mesh(coneGeo(0.025 * s, 0.11 * s, 6), skin, H, -0.11 * s, 0.13 * s, -0.01, 1, 1, 0.5).rotation.z = 1.2;
      mesh(sphereGeo(hr * 1.04), M(C.hair, { r: 0.9 }), H, 0, 0.12 * s, -0.025 * s, 0.95, 0.85, 1.0);
      const hat = mesh(coneGeo(0.1 * s, 0.32 * s, 12), top, H, 0, 0.3 * s, -0.06 * s); hat.rotation.x = -0.5;
      mesh(torusGeo(0.095 * s, 0.02 * s), trim, H, 0, 0.17 * s, -0.01 * s).rotation.x = PI / 2 - 0.3;
      mesh(cylGeo(0.17 * s, 0.2 * s, 0.16 * s), top, J.hips, 0, -0.02 * s, 0, 1, 1, 0.8); // 튜닉 자락
      mesh(torusGeo(0.15 * s, 0.022 * s), trim, J.spine, 0, 0.02 * s, 0, 1, 1, 0.8).rotation.x = PI / 2;
    }
    if (sp === 'penguin') {
      mesh(sphereGeo(hr * 1.1, 16, 12), skin, H, 0, 0.1 * s, 0);
      mesh(sphereGeo(hr * 0.8), top, H, 0, 0.08 * s, 0.045 * s, 1, 1, 0.8);
      const bk = mesh(coneGeo(0.03 * s, 0.1 * s, 8), trim, H, 0, 0.08 * s, 0.14 * s); bk.rotation.x = PI / 2;
      face(0x111111, 0.13 * s, 0.1 * s, 0.04 * s);
      mesh(sphereGeo(0.21 * s * g, 16, 12), top, J.spine, 0, 0.18 * s, 0.07 * s, 0.9, 1.3, 0.75); // 흰 배
      mesh(torusGeo(0.07 * s, 0.015 * s), M(0xb3121d), J.neck, 0, 0.02 * s, 0).rotation.x = PI / 2; // 나비넥타이 대신 목도리
    }
    if (sp === 'gingerbread') {
      mesh(cylGeo(hr * 1.25, hr * 1.25, 0.09 * s, 20), skin, H, 0, 0.11 * s, 0).rotation.x = PI / 2;
      const icing = M(0xffffff, { r: 0.4 });
      mesh(torusGeo(0.04 * s, 0.006 * s), icing, H, 0, 0.07 * s, 0.05 * s).rotation.z = PI;
      mesh(sphereGeo(0.018 * s), M(0x1a1a1a), H, 0.045 * s, 0.14 * s, 0.05 * s);
      mesh(sphereGeo(0.018 * s), M(0x1a1a1a), H, -0.045 * s, 0.14 * s, 0.05 * s);
      [0x2ea84a, 0xd61f3c, 0xe0b020].forEach((c, i) => mesh(sphereGeo(0.03 * s), M(c, { r: 0.3 }), J.chest, 0, 0.18 * s - i * 0.1 * s, 0.13 * s * g, 1, 1, 0.6));
      ['lEl', 'rEl', 'lKnee', 'rKnee'].forEach(j => mesh(torusGeo(0.05 * s, 0.008 * s), icing, J[j], 0, -0.2 * s, 0).rotation.x = PI / 2);
    }
    if (sp === 'snowman') {
      const snow = M(0xf4f8ff, { r: 0.95 });
      mesh(sphereGeo(0.3 * s, 20, 16), snow, J.hips, 0, 0.1 * s, 0, 1.1, 0.9, 1);
      mesh(sphereGeo(0.25 * s, 20, 16), snow, J.chest, 0, 0.12 * s, 0);
      mesh(sphereGeo(hr * 1.25, 18, 14), snow, H, 0, 0.1 * s, 0);
      [0, 1, 2].forEach(i => mesh(sphereGeo(0.025 * s), dark, J.chest, 0, 0.25 * s - i * 0.1 * s, 0.23 * s));
      face(0x111111, 0.14 * s, 0.11 * s, 0.045 * s);
      const nose = mesh(coneGeo(0.025 * s, 0.16 * s, 8), M(0xff7a1a, { r: 0.5 }), H, 0, 0.1 * s, 0.19 * s); nose.rotation.x = PI / 2;
      mesh(cylGeo(0.1 * s, 0.1 * s, 0.2 * s, 14), dark, H, 0, 0.3 * s, 0);
      mesh(cylGeo(0.15 * s, 0.15 * s, 0.02 * s, 14), dark, H, 0, 0.2 * s, 0);
      mesh(torusGeo(0.11 * s, 0.035 * s), trim, J.neck, 0, 0.03 * s, 0).rotation.x = PI / 2;
      mesh(boxGeo(0.07 * s, 0.25 * s, 0.03 * s), trim, J.chest, 0.08 * s, 0.25 * s, 0.2 * s).rotation.z = 0.2;
    }
    if (sp === 'tree') {
      const leaf = M(C.skin, { r: 0.85, flat: true });
      [[0.34, 0.32, 0.18], [0.29, 0.3, 0.38], [0.22, 0.26, 0.55]].forEach((c, i) => mesh(coneGeo(c[0] * s, c[1] * s, 10), leaf, J.spine, 0, c[2] * s - 0.05 * s, 0, 1, 1, 0.85));
      mesh(coneGeo(0.16 * s, 0.3 * s, 10), leaf, H, 0, 0.14 * s, 0);
      mesh(sphereGeo(0.09 * s, 12, 10), M(0x5b3a1e), H, 0, 0.04 * s, 0.03 * s, 1, 0.9, 0.9);
      face(0xffe066, 0.07 * s, 0.11 * s, 0.035 * s);
      const star = mesh(new THREE.OctahedronGeometry(0.06 * s), M(0xf2c230, { e: 0xf2a020, ei: 0.8, m: 0.5 }), H, 0, 0.33 * s, 0);
      extras.star = star;
      const ornCols = [0xd61f3c, 0x2a6fdb, 0xf2c230, 0xffffff, 0xb04ad6];
      for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 0.05 + (i % 4) * 0.12, r = 0.3 - (i % 4) * 0.05; mesh(sphereGeo(0.03 * s), M(ornCols[i % 5], { r: 0.2, m: 0.5, e: ornCols[i % 5], ei: 0.25 }), J.spine, Math.sin(a) * r * s, y * s, Math.cos(a) * r * s * 0.85); }
    }
    if (sp === 'wolf' || sp === 'bear' || sp === 'gorilla' || sp === 'reindeer') {
      const light = M(C.trim, { r: 0.95 });
      if (sp === 'wolf') {
        mesh(sphereGeo(hr * 1.05, 16, 12), skin, H, 0, 0.11 * s, 0, 0.95, 1, 1.05);
        const sn = mesh(coneGeo(0.06 * s, 0.17 * s, 10), light, H, 0, 0.07 * s, 0.13 * s, 1, 1, 0.8); sn.rotation.x = PI / 2;
        mesh(sphereGeo(0.018 * s), dark, H, 0, 0.075 * s, 0.215 * s);
        [-1, 1].forEach(k => { const e = mesh(coneGeo(0.04 * s, 0.1 * s, 6), skin, H, k * 0.06 * s, 0.22 * s, -0.01 * s); e.rotation.z = -k * 0.25; });
        face(0xf2c230, 0.13 * s, 0.085 * s, 0.04 * s);
        const tail = new THREE.Group(); J.hips.add(tail); tail.position.set(0, 0.02 * s, -0.13 * s); tail.rotation.x = -2.3;
        mesh(limbGeo(0.35 * s, 0.05 * s, 0.03 * s, 0.025 * s, 8), skin, tail);
        mesh(sphereGeo(0.12 * s * g), light, J.chest, 0, 0.08 * s, 0.09 * s, 1.1, 1.2, 0.6);
      }
      if (sp === 'bear') {
        mesh(sphereGeo(hr * 1.2, 16, 12), skin, H, 0, 0.11 * s, 0);
        mesh(sphereGeo(0.065 * s), light, H, 0, 0.07 * s, 0.11 * s, 1, 0.8, 1.1);
        mesh(sphereGeo(0.025 * s), dark, H, 0, 0.09 * s, 0.17 * s);
        [-1, 1].forEach(k => mesh(sphereGeo(0.04 * s), skin, H, k * 0.1 * s, 0.22 * s, -0.01 * s, 1, 1, 0.6));
        face(0x111111, 0.15 * s, 0.1 * s, 0.045 * s);
        mesh(sphereGeo(0.2 * s * g), light, J.spine, 0, 0.12 * s, 0.07 * s, 1, 1.2, 0.7);
      }
      if (sp === 'gorilla') {
        mesh(sphereGeo(hr * 1.05, 16, 12), skin, H, 0, 0.11 * s, -0.01 * s, 1, 1.1, 1);
        mesh(sphereGeo(0.075 * s), M(0x3a3a3e, { r: 0.8 }), H, 0, 0.06 * s, 0.07 * s, 1.2, 0.8, 0.9);
        mesh(boxGeo(0.17 * s, 0.03 * s, 0.05 * s), skin, H, 0, 0.15 * s, 0.08 * s);
        face(0x5a3a1a, 0.13 * s, 0.1 * s, 0.035 * s);
        mesh(sphereGeo(0.2 * s * g), light, J.chest, 0, 0.12 * s, -0.08 * s, 1.1, 1, 0.6); // 은빛 등
        const pm = M(0x2a2a2e, { r: 0.8 });
        mesh(sphereGeo(0.1 * s * g), pm, J.chest, 0.08 * s, 0.13 * s, 0.08 * s * g, 1.1, 0.7, 0.6);
        mesh(sphereGeo(0.1 * s * g), pm, J.chest, -0.08 * s, 0.13 * s, 0.08 * s * g, 1.1, 0.7, 0.6);
      }
      if (sp === 'reindeer') {
        mesh(sphereGeo(hr * 1.05, 16, 12), skin, H, 0, 0.12 * s, -0.02 * s, 0.9, 1.05, 1.1);
        const muz = mesh(sphereGeo(0.075 * s, 14, 10), light, H, 0, 0.07 * s, 0.12 * s, 0.9, 0.85, 1.4);
        extras.muzzle = muz;
        const noseMat = M(0xff2020, { e: 0xff1010, ei: 1.4, r: 0.3 });
        extras.nose = mesh(sphereGeo(0.042 * s, 14, 12), noseMat, H, 0, 0.09 * s, 0.215 * s);
        extras.noseMat = noseMat;
        face(0x1a0a0a, 0.15 * s, 0.085 * s, 0.05 * s);
        [-1, 1].forEach(k => { const e = mesh(coneGeo(0.035 * s, 0.11 * s, 6), skin, H, k * 0.1 * s, 0.17 * s, -0.02 * s, 1, 1, 0.5); e.rotation.z = -k * 1.1; });
        // 뿔: 가지가 갈라지는 원통
        const ant = M(0xd9c7a0, { r: 0.7 });
        [-1, 1].forEach(k => {
          const a = new THREE.Group(); a.position.set(k * 0.05 * s, 0.2 * s, -0.02 * s); a.rotation.set(-0.3, 0, -k * 0.5); H.add(a);
          const seg = (parent, len, r, rx, rz, y) => { const gg = new THREE.Group(); gg.position.y = y; gg.rotation.set(rx, 0, rz); parent.add(gg); mesh(cylGeo(r * 0.7, r, len, 6), ant, gg, 0, len / 2, 0); return gg; };
          const b1 = seg(a, 0.22 * s, 0.022 * s, 0, 0, 0);
          const b2 = seg(b1, 0.2 * s, 0.018 * s, -0.5, -k * 0.4, 0.22 * s);
          const b3 = seg(b2, 0.18 * s, 0.014 * s, 0.3, -k * 0.5, 0.2 * s);
          seg(b1, 0.12 * s, 0.012 * s, 0.9, k * 0.3, 0.12 * s);
          seg(b2, 0.12 * s, 0.011 * s, 0.9, k * 0.5, 0.1 * s);
          seg(b3, 0.09 * s, 0.009 * s, 0.6, k * 0.6, 0.12 * s);
          seg(b3, 0.08 * s, 0.009 * s, -0.4, -k * 0.6, 0.16 * s);
        });
        // 근육: 가슴·복근·승모근
        const pm = M(C.skin, { r: 0.85 });
        mesh(sphereGeo(0.11 * s * g), pm, J.chest, 0.085 * s, 0.13 * s, 0.085 * s * g, 1.1, 0.75, 0.6);
        mesh(sphereGeo(0.11 * s * g), pm, J.chest, -0.085 * s, 0.13 * s, 0.085 * s * g, 1.1, 0.75, 0.6);
        mesh(sphereGeo(0.09 * s * g), pm, J.chest, 0.1 * s, 0.27 * s, -0.02 * s, 1.0, 0.6, 0.9);
        mesh(sphereGeo(0.09 * s * g), pm, J.chest, -0.1 * s, 0.27 * s, -0.02 * s, 1.0, 0.6, 0.9);
        for (let i = 0; i < 3; i++) for (let k = -1; k <= 1; k += 2) mesh(sphereGeo(0.04 * s), light, J.spine, k * 0.045 * s, 0.03 * s + i * 0.075 * s, 0.13 * s * g, 1, 0.8, 0.5);
        mesh(sphereGeo(0.13 * s * g), light, J.chest, 0, 0.2 * s, 0.06 * s, 1, 0.6, 0.6);
        ['l', 'r'].forEach(side => mesh(cylGeo(legR * 1.12, legR * 1.0, T * 0.45), bottom, J[side + 'Hip'], 0, -T * 0.2, 0));
        mesh(cylGeo(0.18 * s * g, 0.17 * s * g, 0.07 * s), M(0xf6f3ee), J.hips, 0, 0.07 * s, 0, 1, 1, 0.8);
        extras.noseLight = opts.noseLight !== false ? new THREE.PointLight(0xff2020, 1.2, 3.5 * s) : null;
        if (extras.noseLight) { extras.noseLight.position.set(0, 0.09 * s, 0.3 * s); H.add(extras.noseLight); }
      }
      if (sp !== 'reindeer') ['l', 'r'].forEach(side => mesh(cylGeo(legR * 1.12, legR * 1.0, T * 0.45), bottom, J[side + 'Hip'], 0, -T * 0.2, 0));
    }
    if (look.outfit === 'ref') {
      mesh(sphereGeo(hr * 1.02), M(0x222222, { r: 0.9 }), H, 0, 0.13 * s, -0.01 * s, 0.93, 0.8, 1.0);
      mesh(boxGeo(0.1 * s, 0.1 * s, 0.01 * s), M(0xffffff), J.chest, 0.06 * s, 0.17 * s, 0.135 * s); // 이름표
    }

    const rig = {
      root, spinner, J, mk, mats, extras, look, s, T, SH, hipH,
      cur: copyPose(STANCE), tgt: newPose(), spin: 0,
      flashT: 0,
      // 다리 IK 를 목표 포즈에 반영 (포즈를 직접 고침)
      solveLegs(t) {
        const H0 = rig.hipH * t.ph + t.py * s - ankH;
        const lean = t.hips[0];
        if (t.ikL > 0.001) { legIK(rig.T, rig.SH, Math.max(0.05, H0 - t.lFy), t.lF, _ik); const w = t.ikL; t.lHip[0] += (_ik[0] - lean - t.lHip[0]) * w; t.lKnee[0] += (_ik[1] - t.lKnee[0]) * w; t.lAnk[0] += (-_ik[0] - _ik[1] - t.lAnk[0]) * w; }
        if (t.ikR > 0.001) { legIK(rig.T, rig.SH, Math.max(0.05, H0 - t.rFy), t.rF, _ik); const w = t.ikR; t.rHip[0] += (_ik[0] - lean - t.rHip[0]) * w; t.rKnee[0] += (_ik[1] - t.rKnee[0]) * w; t.rAnk[0] += (-_ik[0] - _ik[1] - t.rAnk[0]) * w; }
      },
      setJoints(c) {
        for (let i = 0; i < JOINTS.length; i++) { const j = JOINTS[i], r = c[j]; J[j].rotation.set(r[0], r[1], r[2]); }
        J.hips.position.set(c.px * s, rig.hipH * c.ph + c.py * s, c.pz * s);
      },
      apply(target, rate, dt) {
        const k = rate >= 999 ? 1 : 1 - Math.exp(-rate * dt);
        rig.solveLegs(target);
        lerpPose(rig.cur, target, k, rig.cur);
        rig.setJoints(rig.cur);
        spinner.rotation.y = rig.spin;
      },
      /* 조준: 공격 포즈(pose)에서 두 개의 보정값(좌우 yaw, 상하 pitch)을 찾아
       * 공격 부위(limb)가 목표점(target, 월드 좌표)에 가장 가까워지게 한다. 팔·다리 길이는 그대로라 닿지 않는 거리는 여전히 닿지 않는다. */
      solveAim(pose, limb, aim, target, out) {
        const tmp = rig._aimTmp || (rig._aimTmp = newPose());
        const tip = rig._aimV || (rig._aimV = new THREE.Vector3());
        const evalAt = (a, b, res) => {
          copyPose(pose, tmp); addAim(tmp, aim, a, b); rig.solveLegs(tmp); rig.setJoints(tmp);
          root.updateMatrixWorld(true); mk[limb].getWorldPosition(res); return res;
        };
        const p0 = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3();
        let a = out[0] || 0, b = out[1] || 0; const h = 0.04;
        for (let it = 0; it < 2; it++) {
          evalAt(a, b, p0); evalAt(a + h, b, pa); evalAt(a, b + h, pb);
          const ex = target.x - p0.x, ey = target.y - p0.y, ez = target.z - p0.z;
          const ja = [(pa.x - p0.x) / h, (pa.y - p0.y) / h, (pa.z - p0.z) / h], jb = [(pb.x - p0.x) / h, (pb.y - p0.y) / h, (pb.z - p0.z) / h];
          const A = ja[0] * ja[0] + ja[1] * ja[1] + ja[2] * ja[2] + 0.02, B = ja[0] * jb[0] + ja[1] * jb[1] + ja[2] * jb[2], Cc = jb[0] * jb[0] + jb[1] * jb[1] + jb[2] * jb[2] + 0.02;
          const ga = ja[0] * ex + ja[1] * ey + ja[2] * ez, gb = jb[0] * ex + jb[1] * ey + jb[2] * ez;
          const det = A * Cc - B * B; if (Math.abs(det) < 1e-6) break;
          a += (Cc * ga - B * gb) / det; b += (A * gb - B * ga) / det;
          a = Math.max(-aim.max[0], Math.min(aim.max[0], a)); b = Math.max(-aim.max[1], Math.min(aim.max[1], b));
        }
        out[0] = a; out[1] = b;
        rig.setJoints(rig.cur); // 실제 표시 자세로 되돌림
        return out;
      },
      flash(dt) {
        if (rig.flashT > 0) rig.flashT -= dt;
        const v = Math.max(0, rig.flashT) * 4;
        for (let i = 0; i < mats.length; i++) { const m = mats[i]; if (m.userData.baseE === undefined) m.userData.baseE = m.emissive.getHex(); if (m.userData.baseE === 0) m.emissive.setRGB(v * 0.6, v * 0.1, v * 0.1); }
      },
      world(name, v) { return mk[name].getWorldPosition(v); },
      setShadows(on) { root.traverse(o => { if (o.isMesh) o.castShadow = on; }); },
      dispose() { mats.forEach(m => m.dispose()); if (root.parent) root.parent.remove(root); }
    };
    // 처음 포즈 적용
    copyPose(STANCE, rig.tgt);
    rig.apply(rig.tgt, 999, 0);
    return rig;
  }

  MMA.Rig = { build, P, ANIMS, AIM, addAim, STANCE, JOINTS, SCALARS, newPose, copyPose, overlay, lerpPose, sampleAnim, legIK };
})();
