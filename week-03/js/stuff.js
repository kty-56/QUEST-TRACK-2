// 사진 재료: 장소마다 쓰는 것만 내려받아 그래픽카드에 올린다. 낮음 화질은 s 폴더의 반 크기를 쓴다
// 그림은 assets/world 에 있다 (Poly Haven 등 CC0 사진으로 만든 것. README 의 "쓴 자료")
(function (root) {
  'use strict';
  const BASE = 'assets/world/', VER = '?v=18', KEEP = 14, kept = new Map(), waiting = new Map(), lists = new Map();
  let sharp = 4, small = false;
  const key = name => (small ? 's/' : '') + name;

  // 비치는 정도(알파)에 높이를 담은 그림이 있어서, 색이 알파에 곱해지지 않게 연다
  async function open(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' ' + r.status);
    const blob = await r.blob();
    try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { /* 옛날 브라우저 */ }
    return new Promise((ok, no) => {
      const i = new Image(), at = URL.createObjectURL(blob);
      i.onload = () => { URL.revokeObjectURL(at); ok(i); };
      i.onerror = () => no(new Error(url));
      i.src = at;
    });
  }

  function dress(t, tile) {
    t.wrapS = t.wrapT = tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.flipY = false; // 그림의 위가 v = 0
    t.keep = true;   // Props.dispose 가 건드리지 않는다
    return t;
  }
  // 못 받아도 게임은 돌아가야 한다: 회색 한 점
  function blank() {
    const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, THREE.RGBAFormat);
    t.needsUpdate = true;
    return dress(t, true);
  }

  // name 은 확장자를 뺀 파일 이름. tile: 이어 붙이는 무늬
  function load(name, tile) {
    const k = key(name);
    if (kept.has(k)) { const t = kept.get(k); kept.delete(k); kept.set(k, t); return Promise.resolve(t); } // 방금 쓴 것이 맨 뒤로
    if (!waiting.has(k)) waiting.set(k, open(BASE + k + '.webp' + VER).then(image => {
      const t = dress(new THREE.Texture(image), tile);
      Object.assign(t, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: sharp, needsUpdate: true });
      t.onUpdate = () => { t.onUpdate = null; if (image.close) image.close(); }; // 올린 뒤에는 원본을 안 들고 있는다
      kept.set(k, t);
      return t;
    }).catch(e => { console.warn('재료를 못 받음', e.message); return null; }).then(t => { waiting.delete(k); return t; }));
    return waiting.get(k);
  }

  // 숫자 자료(산의 높이 등)
  function data(name) {
    if (!lists.has(name)) lists.set(name, fetch(BASE + name + VER).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(b => { lists.get(name).got = b; return b; }).catch(e => { lists.delete(name); console.warn('재료를 못 받음', e.message); return null; }));
    return lists.get(name);
  }

  root.Stuff = {
    load, data,
    // 이미 받아 둔 것. 없으면 회색 점
    get: name => kept.get(key(name)) || blank(),
    got: name => (lists.has(name) && lists.get(name).got) || null,
    // 오래 안 쓴 것부터 그래픽카드에서 내린다. need 는 지금 장소가 쓰는 이름들
    trim(need) { const keep = new Set(need.map(key)); for (const [k, t] of kept) { if (kept.size <= KEEP) return; if (!keep.has(k)) { kept.delete(k); t.dispose(); } } },
    set sharp(v) { sharp = v; }, get small() { return small; }, set small(v) { small = !!v; }
  };
})(this);
