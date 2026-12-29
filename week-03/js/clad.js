// 구조물의 재료: 나무·돌·콘크리트·녹슨 쇠 같은 실제 사진 열여섯 칸(assets/world/skins.webp)을 조각마다 골라 입힌다
// 한 장만 쓰기 때문에 재료가 아무리 많아도 한 번에 그린다
(function (root) {
  'use strict';
  const PI = Math.PI;
  const SKIN = { plain: 0, log: 1, board: 2, paint: 3, bark: 4, thatch: 5, shingle: 6, slate: 7, concrete: 8, block: 9, sandstone: 10, marble: 11, rust: 12, cloth: 13, rock: 14, mossy: 15 };
  // 사진 한 칸이 덮는 너비(m)
  const WIDE = [1.5, 1.1, .8, 1.1, 1.1, 1.5, 2, 2.2, 2.4, 2.2, 2.4, 2.2, 1.3, .6, 2.2, 2.2], GRAIN = new Set([1, 2, 3, 4, 5]);
  const frost = { value: 0 }, moss = { value: 0 }, sun = { value: new THREE.Vector3(0, 1, 0) };

  // 재료를 안 정한 조각은 색을 보고 고른다: 갈색이면 나무, 잿빛이면 돌
  const HSL = {}, tint = new THREE.Color();
  function guess(p) {
    if (!p.color) return SKIN.plain;
    tint.set(p.color).getHSL(HSL);
    if (HSL.h > .03 && HSL.h < .125 && HSL.s > .16 && HSL.l < .66) return p.geo.type === 'BoxGeometry' ? SKIN.board : SKIN.log;
    return HSL.s < .16 && HSL.l < .74 && HSL.l > .3 ? SKIN.concrete : SKIN.plain;
  }

  // 조각 하나를 감쌀 사진 자리. a 는 아직 안 옮긴 꼭짓점(세모마다 셋), n 번째 조각. 돌려주는 것은 [u, v, 칸]들
  const dice = n => { const x = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
  function wrap(p, a, n) {
    const id = p.skin === undefined ? guess(p) : p.skin, T = WIDE[id] * (p.wide || 1), e = p.m.elements, S = [0, 4, 8].map(i => Math.hypot(e[i], e[i + 1], e[i + 2])), out = new Float32Array(a.length), du = dice(n), dv = dice(n + 57);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < a.length; i++) { const v = a[i] * S[i % 3]; if (v < lo[i % 3]) lo[i % 3] = v; if (v > hi[i % 3]) hi[i % 3] = v; }
    const size = hi.map((v, i) => v - lo[i]), long = size.indexOf(Math.max(...size)), round = /Cylinder|Cone|Lathe/.test(p.geo.type);
    const turns = round && Math.max(1, Math.round(PI * Math.max(size[0], size[2]) / T)), column = Math.floor(du * 4);
    const P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < a.length; i += 9) {
      for (let k = 0; k < 9; k++) P[k / 3 | 0][k % 3] = a[i + k] * S[k % 3];
      const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vy = P[2][1] - P[0][1], vz = P[2][2] - P[0][2];
      const N = [Math.abs(uy * vz - uz * vy), Math.abs(uz * vx - ux * vz), Math.abs(ux * vy - uy * vx)], axis = N[1] > N[0] && N[1] > N[2] ? 1 : N[0] > N[2] ? 0 : 2;
      if (round && axis !== 1) { // 둥근 옆면은 빙 둘러 감는다
        const b = P.map(q => Math.atan2(q[0], q[2])), top = Math.max(...b);
        for (let k = 0; k < 3; k++) { out[i + k * 3] = (top - b[k] > PI ? b[k] + PI * 2 : b[k]) / (PI * 2) * turns + du; out[i + k * 3 + 1] = -P[k][1] / T + dv; out[i + k * 3 + 2] = id; }
        continue;
      }
      // 나무는 긴 쪽이 결 방향, 나머지는 세로가 사진의 세로
      let g = axis === 1 ? 2 : 1, c = 3 - axis - g;
      if (GRAIN.has(id) && long !== axis && long !== g) { c = g; g = long; }
      const narrow = id === 2 && size[c] < .34;
      for (let k = 0; k < 3; k++) {
        const across = P[k][c], along = P[k][g];
        out[i + k * 3] = narrow ? (column + .5 + (across - (lo[c] + hi[c]) / 2) / Math.max(.12, size[c]) * .9) / 4 : across / T + du;
        out[i + k * 3 + 1] = (g === 1 ? -along : along) / (id === 2 ? 1.6 : T) + dv; out[i + k * 3 + 2] = id;
      }
    }
    return out;
  }

  // 높이가 바뀌는 쪽과 해를 견줘 작은 굴곡에 볕과 그늘을 주고, 물에 닿는 곳은 젖어 검게, 윗면에는 이끼나 눈을 얹는다
  const HEAD = 'uniform float uFrost, uMoss; uniform vec3 uSun; varying vec3 vAt, vUp;\n', WEAR = (map, lean) => `
        float cladUp = normalize(vUp).y;
        #ifndef LITE
          vec3 px = dFdx(vAt), py = dFdy(vAt), cn = normalize(cross(px, py)), r1 = cross(py, cn), r2 = cross(cn, px);
          float cladDet = dot(px, r1), cladLean = dot(r1 * dFdx(${map}) + r2 * dFdy(${map}), uSun) / (abs(cladDet) + 1e-7) * sign(cladDet);
          diffuseColor.rgb *= clamp(1.0 - cladLean * ${lean}, 0.62, 1.4);
        #endif
        float cladWet = smoothstep(0.12, -0.04, vAt.y + (cladH - 0.5) * 0.07);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.5, 0.4), cladWet);
        float cladLum = dot(diffuseColor.rgb, vec3(0.333));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.52, 0.2) * (0.35 + cladLum * 1.2), uMoss * smoothstep(0.5, 0.95, cladUp * 0.5 + (1.0 - cladH) * 0.45 + sin(vAt.x * 2.1 + vAt.z * 1.7) * 0.12));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 0.99) * (0.86 + 0.2 * cladH) * mix(vec3(0.93, 0.97, 1.0), vec3(1.0), 0.5 + 0.5 * sin(vAt.x * 1.3 + sin(vAt.z * 1.9) * 1.6)), uFrost * smoothstep(0.55, 0.8, cladUp + (cladH - 0.5) * 0.35) * (1.0 - cladWet));`;
  const place = more => `#include <begin_vertex>
        vec4 cladAt = vec4(transformed, 1.0); vec3 cladN = normal;
        #ifdef USE_INSTANCING
          cladAt = instanceMatrix * cladAt; cladN = mat3(instanceMatrix) * cladN;
        #endif
        vAt = (modelMatrix * cladAt).xyz; vUp = mat3(modelMatrix) * cladN;${more || ''}`;

  function skin(opts) {
    const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uSkins: { value: Stuff.get('skins') }, uFrost: frost, uMoss: moss, uSun: sun });
      s.vertexShader = 'attribute vec3 clad; varying vec3 vClad, vAt, vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', place(' vClad = clad;'));
      s.fragmentShader = 'uniform sampler2D uSkins; varying vec3 vClad;\n' + HEAD + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float cladId = floor(vClad.z + 0.5);
        vec2 cladCell = (vec2(mod(cladId, 4.0), floor(cladId / 4.0)) + 0.0625 + fract(vClad.xy) * 0.875) * 0.25;
        #if __VERSION__ == 300
          vec4 cladT = textureGrad(uSkins, cladCell, dFdx(vClad.xy) * 0.21875, dFdy(vClad.xy) * 0.21875);
        #else
          vec4 cladT = texture2D(uSkins, cladCell);
        #endif
        float cladH = (cladT.a - 0.35) * 1.54;
        diffuseColor.rgb *= cladT.rgb * 1.72;${WEAR('cladT.a', '0.02')}`);
    };
    m.customProgramCacheKey = () => 'clad';
    return m;
  }

  // 스캔한 바위의 재질. 제 그림(rocks.webp)을 그대로 입는다
  function stone(opts) {
    const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true, map: Stuff.get('rocks') }, opts));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uFrost: frost, uMoss: moss, uSun: sun });
      s.vertexShader = 'varying vec3 vAt, vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', place());
      s.fragmentShader = HEAD + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float cladL = texelColor.g, cladH = clamp(cladL * 1.3 - 0.1, 0.0, 1.0);${WEAR('cladL', '0.012')}`);
    };
    m.customProgramCacheKey = () => 'stone';
    return m;
  }

  root.Clad = { SKIN, wrap, skin, stone, frost, moss, sun, dice };
})(this);
