// 1인칭 낚시터 (Three.js r128). 물은 -z 쪽, 걸을 수 있는 물가는 z >= -3.4 와 부두.
(function (root) {
  'use strict';
  const PI = Math.PI, EYE = 1.65, LAND = .25;

  const PLACES = {
    lake: {
      floor: { field: ['lawn', 2.8, '#5f6241'], shore: ['pebble', 2.4, '#8b857a'], trail: ['soil', 2.4, '#665b3d'] }, turf: { short: [0, 0, 1, 5], tall: [3, 4, 5, 1] }, logs: [[-14.6, .8, 1.4, .2], [10.8, .7, 1.25, -.5]], twigs: 1,
      wood: [['fir', .34, '#3a4a2c'], ['slim', .26, '#36462d'], ['pine', .14, '#46552f'], ['birch', .14, '#7b8a45'], ['oak', .12, '#5a6a35', '#667540'], ['bush', .1, '#4f6032', '#5b6a38']], tall: 1.15,
      water: { deep: '#123f4f', shallow: '#3f8f85', amp: .022, flow: [0, 0] },
      grass: ['#688846', '#54733c', '#8b9a50'], sand: '#c2ad80', bed: '#3d4f3c',
      far: { top: 22.42, shore: 104, hills: [2, 10], gap: [-20, 17] },
      reeds: 110, lilies: 80, trees: 360, boat: '#3f6f8f', cabin: [-27, 9, .7], ducks: true
    },
    river: {
      floor: { field: ['leaffall', 2.6, '#7d6038'], shore: ['cobble', 2.6, '#8d8272'], trail: ['soil', 2.4, '#6b5c44'] }, turf: { short: [0, 5, 2, 0], tall: [4, 5, 2, 1], ink: '#75703a', gold: '#a5813e', thick: .7, bloom: .4 }, logs: [[-8.4, .9, 1.2, .5]], twigs: 1, moss: .15,
      wood: [['maple', .3, '#b5682c', '#9c4428', '#c0903a'], ['maple', .22, '#bd8a34', '#a87a2e', '#8a8238'], ['birch', .16, '#b89a3c'], ['oak', .12, '#7a7a38', '#8f7c34'], ['fir', .2, '#37472c'], ['bush', .1, '#8f6a30', '#7a6a34']], tall: 1.1,
      water: { deep: '#1f525a', shallow: '#5da393', amp: .03, flow: [.75, .05] },
      grass: ['#8f9a45', '#7d8a38', '#aaa64e'], sand: '#bfae8a', bed: '#4a5646',
      far: { top: 23.71, shore: 96, lift: 5, bare: true, hills: [4, 12], gap: [13, 15], vista: [6, 13], seed: 4, mute: .55 },
      reeds: 70, lilies: 0, trees: 330, boat: '#8a4f3a', farBank: true, stones: 26, bridge: true, litter: ['#d9822b', '#c04a2c', '#e0b840', '#b8652a']
    },
    reservoir: {
      floor: { field: ['dry', 2.6, '#857c56'], shore: ['mud', 2.8, '#66573f'], trail: ['grit', 2.4, '#94876c'] }, turf: { short: [0, 1, 5, 2], tall: [3, 1, 5, 2], ink: '#66703a', gold: '#93894c', bloom: .5 }, logs: [[12.4, .5, 1.1, -.5]], twigs: 0.5,
      wood: [['pine', .42, '#46552f'], ['oak', .36, '#64753a', '#727f42'], ['laurel', .22, '#55663a'], ['bush', .1, '#6a7038', '#7d7c44']], tall: 1.05,
      water: { deep: '#2e4a37', shallow: '#73905f', amp: .012, flow: [0, 0] },
      grass: ['#9d9558', '#85864a', '#b0a266'], sand: '#b59f74', bed: '#44492f',
      far: { top: 12.76, shore: 116, bare: true, hills: [3, 9], gap: [-8, 18], seed: 9 },
      reeds: 420, lilies: 110, trees: 260, boat: '#5d6d45', dam: true, cabin: [29, 11, -.8], heron: true, litter: ['#f3c3d0', '#f7d6de', '#eeb2c3']
    },
    sea: {
      floor: { field: ['dry', 2.8, '#8f8a62'], shore: ['sand', 3, '#a8946f'], trail: ['sand', 3.4, '#b3a07b'] }, turf: { short: [2, 1, 2, 0], tall: [2, 3, 2, 2], ink: '#727640', gold: '#9c8f55', thick: .8, bloom: .6 }, logs: [[-9.6, 1.4, 1.1, .15]], twigs: 0.4,
      wood: [['blown', 1, '#3d4b2e'], ['bush', .1, '#5a6638']], tall: 1.05,
      water: { deep: '#0b4368', shallow: '#32aaa6', amp: .15, flow: [.1, .3] },
      grass: ['#9ba45a', '#87944c', '#b3ae66'], sand: '#d2b981', bed: '#6d7a62',
      far: { top: 10.5, seed: 14 },
      reeds: 0, lilies: 0, trees: 110, beach: true, lighthouse: [33, -27], sailboat: true, breakwater: true
    },
    glacier: {
      floor: { field: ['snow', 3.2], shore: ['pebble', 2.6, '#808890'], trail: ['snow', 2.4, '#b9c6d2'] }, turf: { short: [2, 2, 2, 2], tall: [2, 2, 2, 2], ink: '#868069', gold: '#9a9278', thick: .055, tufts: .4 },
      wood: [['snowfir', .8, '#34443a'], ['slim', .2, '#2f3f36'], ['bush', .06, '#8a8f86']], tall: 1.15,
      water: { deep: '#0f3f58', shallow: '#63b2c4', amp: .014, flow: [0, 0] },
      grass: ['#e6eef6', '#d6e2ee', '#f4f8fb'], tuft: ['#b9a878', '#cdbf97', '#968d68'], sand: '#dfe8f0', bed: '#4b7f93',
      far: { top: 24.42, shore: 104, hills: [1, 6], gap: [4, 22], seed: 21 },
      reeds: 0, lilies: 0, trees: 330, boat: '#a8483a', cabin: [-25, 6, .95], snow: true, aurora: 1
    },
    reef: {
      floor: { field: ['lawn', 2.8, '#696c45'], shore: ['ripple', 3.2, '#ddcfb2'], trail: ['ripple', 3.6, '#e2d5ba'] }, turf: { short: [0, 1, 0, 5], tall: [3, 4, 3, 5], ink: '#687a3a', gold: '#8c8c48' },
      wood: [['palm', 1, '#66753a'], ['bush', .1, '#4f6a34', '#5f7a3c']],
      water: { deep: '#0b7fa3', shallow: '#56dccb', amp: .06, flow: [.08, .16], clear: -25, reef: true },
      grass: ['#8aa347', '#74923c', '#a8b45c'], sand: '#f8eed6', bed: '#efe6c4', stone: 1.45,
      tall: 1.35,
      grove: [[-10.6, -1.9, 1.5, 1.9], [-13.4, .2, 1.8, 2.6], [-15.6, -1.4, 1.35, 1.2], [11.6, -1.2, 1.55, 1.1], [14.6, .8, 1.85, .3], [-9.2, 5.6, 1.6, 3.4], [9.8, 6.4, 1.7, -.4]],
      far: { top: 14.4, seed: 23 },
      stacks: [[-26, 116, 25, 15, 1.3], [-34, 134, 34, 20, 4.2], [-18.5, 150, 17, 10, 2.6], [15, 170, 30, 17, 5.1], [24, 132, 20, 11, 3.4], [36, 142, 33, 19, 6.3]], cays: [[-6, 78, 9], [-37, 45, 8], [31, 54, 9]],
      reeds: 0, lilies: 0, trees: 170, boat: '#e2a13c', beach: true, sailboat: true, coral: true, shoal: ['#ffd84a', '#2f86c9', '#f0b62c'],
      mood: { zenith: ['#3f8fe6', .3, .1], middle: ['#8fd0ee', .3, .1], horizon: ['#ffe9cf', .3, .1], away: ['#ffe6d6', .28, .1] }
    },
    volcano: {
      floor: { field: ['ash', 2.8, '#4b4340'], shore: ['grit', 2.4, '#4a4644'], trail: ['lichen', 3.2, '#48413e'] }, turf: { short: [2, 2, 2, 2], tall: [2, 2, 2, 2], ink: '#4b4738', gold: '#5f573f', thick: .1, tufts: .7 }, logs: [[-13, .8, 1.2, .3]], twigs: 0.5,
      wood: [['dead', 1, '#3c3633']],
      water: { deep: '#0c3035', shallow: '#23665f', amp: .014, flow: [0, 0], ember: -11 },
      grass: ['#3b3534', '#2d2928', '#4a423e'], tuft: ['#6d5b45', '#584836', '#80694c'], sand: '#454140', bed: '#23292a', stone: .4,
      barren: true, tall: 1.15,
      grove: [[-12.4, -.6, 1.35, .6], [-15.8, 1.4, 1.7, 2.1], [12.6, .6, 1.45, 3.2], [16.4, -.8, 1.7, 1.4], [-10.5, 7, 1.3, 4]],
      far: { top: 16.62, shore: 104, hills: [2, 6], gap: [-11, 24], seed: 31, vent: [-11, 276, 88, 132] },
      reeds: 0, lilies: 0, trees: 150, boat: '#6d3a30', shoal: ['#f2a27a', '#7a2f2a', '#c8553a'], steam: [[-9, -9.5, 1.5], [-17, -14, 2.2], [13.5, -12, 1.9], [3, -21, 2.4]],
      mood: { zenith: ['#6f6f96', .42, .2], middle: ['#c8a6a4', .42, .3], horizon: ['#ff9d68', .42, .75], away: ['#d99a8a', .42, .5], shade: ['#c9a59c', .4, .35] }
    },
    blossom: {
      floor: { field: ['lawn', 2.8, '#666942'], shore: ['pebble', 2.2, '#9a9182'], trail: ['grit', 2.2, '#b3a587'] }, turf: { short: [0, 0, 1, 0], tall: [3, 5, 1, 3], ink: '#70803c', gold: '#93934a', bloom: 1.5 }, twigs: .4,
      wood: [['cherry', .6, '#e8ccd6', '#f2e0e6', '#dfb6c4'], ['cherry', .32, '#f0dfe4', '#ecd2da'], ['pine', .08, '#46552f'], ['bloomBush', .1, '#5a6c38', '#66763c']],
      water: { deep: '#2c5a5c', shallow: '#7fb09a', amp: .008, flow: [.05, 0] },
      grass: ['#8aa552', '#75934a', '#a5b765'], sand: '#cbb893', bed: '#5a6650',
      tall: 1.12,
      grove: [[-10.4, -.9, 1.35, 1], [-13.6, 1.4, 1.6, 3], [11.4, -.4, 1.4, 2], [14.8, 1.2, 1.7, 5], [-9.4, 6.5, 1.4, 4], [-14.8, -26.6, 1.25, 2], [-8.2, -28.4, 1.1, 0]],
      far: { top: 21.76, shore: 92, lift: 4, bare: true, hills: [3, 8], gap: [6, 18], vista: [8, 8], seed: 12 },
      reeds: 60, lilies: 60, trees: 300, boat: '#8a4a3c', farBank: true, pond: true, isle: [-11.5, -25.5, 6.4],
      block: [[-11.6, -25, 5.3], [-18, -25, 2.2], [-21, -25, 2.4], [-18, -2, 3.6], [-27, -7, 8.4], [-28, -13, 6.2], [-27.5, -18.5, 6], [-26, -22.5, 7], [-27, -30, 6.6], [16, -2, 3.6], [26, -7, 9], [27.5, -13.5, 6.4], [27, -20, 7.4], [27, -25, 7.6], [28, -30.5, 6.8]], litter: ['#f8c4d4', '#fde3ea', '#f3a9c1'], petals: true, shoal: ['#f6efe4', '#e2553a', '#e2553a'],
      mood: { horizon: ['#ffe2e4', .34, .1], away: ['#f6dcea', .3, .1], middle: ['#a9cdf0', .2, 0] }
    },
    swamp: {
      floor: { field: ['mire', 2.8, '#50492f'], shore: ['mud', 2.8, '#3f3323'], trail: ['mud', 2.4, '#4b3d2a'] }, turf: { short: [5, 4, 0, 4], tall: [3, 4, 3, 5], ink: '#55622f', gold: '#75703a', bloom: .3 }, logs: [[-4.9, 1, 1.05, .35], [12, .5, 1.35, -.4], [-13.4, .6, 1.5, .3]], twigs: 1, moss: .5,
      wood: [['mire', 1, '#4a5632', '#566238'], ['bush', .1, '#4a5a30', '#55643a']],
      water: { deep: '#1c2a18', shallow: '#56643a', amp: .008, flow: [.02, 0] },
      grass: ['#5c6b34', '#4b5a2e', '#74803f'], sand: '#6b5d44', bed: '#2c3320', stone: .62,
      tall: 1.5, wade: [[-14.5, -13, 1.9], [17, -14.5, 2], [-19.5, -19.5, 2.2], [23, -20.5, 2.2], [-24.5, -12, 2], [14.5, -25, 1.8], [-13.5, -26, 1.8], [25.5, -11, 1.9], [-23, -28.5, 2.1], [20.5, -30.5, 2]],
      block: [[-14.5, -13, 2.3], [17, -14.5, 2.4], [-19.5, -19.5, 2.6], [23, -20.5, 2.6], [-24.5, -12, 2.4], [14.5, -25, 2.2], [-13.5, -26, 2.2], [25.5, -11, 2.3], [-23, -28.5, 2.5], [20.5, -30.5, 2.4], [-15.5, -1.5, 4], [-22, -1.5, 4.6], [14.5, -1.5, 4], [21, -1.5, 4.8], [-27, -2.5, 3.6], [27.5, -3.4, 3.6]],
      grove: [[-11.8, -.6, 1.7, 1], [13.2, .4, 1.8, 2], [-15.5, 4, 2, 4]],
      far: { shore: 84, hills: [0, 3], seed: 41 },
      reeds: 420, lilies: 190, trees: 330, boat: '#54482f', plain: true, flies: 420, mist: .85, shoal: ['#c9c48a', '#5f6a35', '#8a8648'],
      mood: { zenith: ['#7f967c', .55, .25], middle: ['#a5b38a', .6, .35], horizon: ['#d6d3a0', .55, .4], away: ['#b4bd94', .55, .4], shade: ['#b3c092', .5, .35], dim: .74, fog: [18, 230, .3] }
    },
    cave: {
      floor: { field: ['rock', 3, '#4c5163'], shore: ['grit', 2.6, '#565d73'], trail: ['cliff', 3.4, '#4a4e60'] }, turf: { thick: 0 },
      water: { deep: '#0c4a78', shallow: '#2ed4cf', amp: .01, flow: [0, 0], clear: -27, wood: '#5f7fd8', tall: 9 },
      grass: ['#3a3f55', '#30354a', '#454b63'], sand: '#5d6277', bed: '#3f6f8a', stone: .72,
      barren: true, cave: true, far: {}, reeds: 0, lilies: 0, trees: -1, boat: '#4a5f8a', mist: .16, block: [[-15.5, -20, 4.4], [19, -25, 5.4], [-30.5, -12, 5.2], [31, -13, 5.4], [-25, -37, 6.6], [-28, -28.5, 1.8], [-17, -2.2, 2.8], [16, -2.2, 3], [26, -2.2, 3]], shoal: ['#9ff2ff', '#5a86ff', '#c58bff']
    },
    oasis: {
      floor: { field: ['dry', 2.8, '#8f8456'], shore: ['ripple', 3.4, '#cfa673'], trail: ['ripple', 3.8, '#d9b17e'] }, turf: { short: [2, 0, 1, 2], tall: [3, 2, 3, 2], ink: '#737a3c', gold: '#9c8c50', thick: .5, bloom: .5 },
      wood: [['date', 1, '#6c7850'], ['bush', .1, '#75803f', '#8a8a4e']],
      water: { deep: '#0b6f80', shallow: '#62d6c0', amp: .012, flow: [.02, 0], clear: -19 },
      grass: ['#8a9a48', '#76883c', '#a8a85a'], tuft: ['#9aa050', '#b8ac68', '#7f8f42'], sand: '#e6c48a', bed: '#cdb98a', stone: 1.12, hue: [1.18, .94, .68], pebble: '#b89468',
      tall: 1.3,
      grove: [[-10.8, -1.7, 1.45, 1.9], [-17.2, 2.4, 1.75, 2.6], [11.4, -1.3, 1.5, 1], [17.6, .6, 1.8, .2], [-9, 7, 1.5, 3.4], [-19, -23.6, 1.15, .8], [-11.2, -27.6, 1.25, 2.4], [-10, -23, .95, 4.6], [-17.8, -28.2, 1.05, 3.4]],
      far: { top: 21.39, shore: 106, hills: [1, 7], belt: [168, 384], sand: '#dcaa6c', seed: 17 },
      reeds: 70, lilies: 24, trees: 150, boat: '#b8623a', desert: true, wonder: 'oasis', isle: [-14.5, -24.5, 7.4], shoal: ['#ffd98a', '#d9743a', '#3f9aa8'],
      mood: { zenith: ['#2f7fd8', .35, .05], middle: ['#8cc4e8', .3, .05], horizon: ['#ffe0b0', .42, .1], away: ['#f8d8b0', .4, .1], shade: ['#e8d0a8', .2, 0], stars: 1.75 }
    },
    temple: {
      floor: { field: ['moss', 2.6, '#5c6636'], shore: ['cobble', 2.4, '#7f7c68'], trail: ['paving', 2.6, '#7d7a62'] }, turf: { short: [5, 0, 4, 0], tall: [4, 4, 5, 3], ink: '#5a7034', gold: '#7a8040' }, twigs: .5, moss: .55,
      wood: [['jungle', .5, '#465630', '#53643a'], ['laurel', .3, '#3f5029'], ['palm', .2, '#5b6c36'], ['bush', .1, '#465a2e', '#55683a']],
      water: { deep: '#0c5560', shallow: '#4cc4b0', amp: .012, flow: [.02, .02], clear: -20 },
      grass: ['#5f8a44', '#4c7638', '#7c9c50'], sand: '#cfc6a8', bed: '#8fb0a0', stone: 1.3, pebble: '#a8a496',
      tall: 1.25,
      grove: [[-17.4, -.8, 1.5, 1], [-20, 4, 1.8, 3], [17.6, .8, 1.6, 2], [-9.6, 8, 1.5, 4]],
      far: { top: 17.26, shore: 118, hills: [3, 11], gap: [-2, 12], seed: 52 },
      reeds: 60, lilies: 70, trees: 330, boat: '#6f8a80', wonder: 'temple', mist: .3, shoal: ['#c9f2e4', '#2f8f86', '#e8c25a'],
      block: [[-13, -13.5, 1], [15, -14, 1], [-13.4, -21.5, 1.05], [15.6, -22.5, 1.05], [-20, -27, 2.2], [22.5, -28.5, 2.2], [-14, -31, 1.1], [16.4, -32.5, 1.1]],
      mood: { zenith: ['#3f8ea0', .4, .15], middle: ['#9ad0c8', .4, .15], horizon: ['#f6ecc4', .45, .2], away: ['#cfe6cc', .42, .2], shade: ['#bfe0cc', .3, .15], fog: [60, 330, .1] }
    },
    wreck: {
      floor: { field: ['dry', 2.6, '#6d6a4e'], shore: ['sand', 3, '#7d7462'], trail: ['grit', 2.8, '#81776a'] }, turf: { short: [2, 1, 2, 2], tall: [2, 3, 2, 2], ink: '#666444', gold: '#857a56', thick: .7, bloom: 0 }, logs: [[11.6, .9, 1.3, -.2]], twigs: 0.3,
      wood: [['blown', .55, '#36432f'], ['dead', .45, '#6a625a'], ['bush', .1, '#5a5f44']],
      water: { deep: '#0c2830', shallow: '#3c6c6a', amp: .21, flow: [.16, .42] },
      grass: ['#6c7450', '#5a6344', '#828660'], tuft: ['#8a8460', '#76724e', '#9c946c'], sand: '#8d8470', bed: '#3f4a46', stone: .52,
      far: { top: 12.28, seed: 77 },
      stacks: [[24, 78, 17, 8, 1.7], [30, 96, 26, 11, 4.6], [-37, 72, 14, 8, 2.9], [11, 128, 20, 12, 6.1], [-6, 150, 15, 13, 3.3]], crag: '#50565a',
      reeds: 0, lilies: 0, trees: 34, boat: '#7a4a34', beach: true, wonder: 'wreck', jetsam: true, thunder: true, mist: .34, shoal: ['#a8b8b4', '#4a5c60', '#c8a05a'],
      block: [[24.4, -25.6, 2], [21.6, -24, 2.3], [18.8, -22.4, 2.4], [16, -20.9, 2.2], [13.4, -19.4, 1.4]],
      mood: { zenith: ['#46585f', .62, .3], middle: ['#7d8f90', .62, .35], horizon: ['#c2c4a8', .6, .35], away: ['#94a39e', .62, .35], shade: ['#9fb0ac', .45, .25], dim: .92, fog: [34, 270, .24], cloud: [.82, 1.4, .4] }
    },
    cloud: {
      floor: { field: ['lawn', 2.8, '#78804f'], shore: ['grit', 2.2, '#cfcad2'], trail: ['paving', 2.6, '#c6c1bc'] }, turf: { short: [0, 0, 1, 0], tall: [1, 3, 5, 1], ink: '#7f944e', gold: '#a3a860', bloom: 1.6 },
      wood: [['cherry', .4, '#e6dcf2', '#d8ccec'], ['birch', .35, '#b8c08a'], ['cherry', .25, '#f4ecdc', '#eee0c8'], ['bush', .1, '#66794a', '#7d8a58']],
      water: { deep: '#3f8fc0', shallow: '#b4e6ee', amp: .01, flow: [.02, .01], clear: -22 },
      grass: ['#9cc070', '#86ac5e', '#b8d088'], sand: '#d0cbd8', bed: '#c4dcea', stone: 1.75, hue: [1, .98, 1.04], pebble: '#a8a4b4',
      tall: 1.05,
      grove: [[-18.4, 1.6, 1.4, 1], [19, 3, 1.5, 3], [-9.4, 7.4, 1.3, 4]],
      far: { hills: [0, 0] }, reeds: 40, lilies: 60, trees: 90, boat: '#f0ece2', wonder: 'heaven', wonderSky: true, mist: .5, shoal: ['#ffffff', '#8ab8f0', '#f6c8e0'],
      mood: { zenith: ['#5a9cf0', .5, .05], middle: ['#b4dcfa', .5, .1], horizon: ['#ffeedd', .6, .2], away: ['#e8f0ff', .6, .2], shade: ['#e6ecfa', .3, .1], fog: [54, 190, .16], stars: 1.4 }
    }
  };

  // 화질마다 다른 것. ratio: 화면의 점보다 촘촘히 그리는 한도, samples: 0 이면 마무리 효과 없이 바로 그린다,
  // shade: 그림자 지도의 크기, mirror: 물에 비친 그림의 크기, turns: 그림자와 비친 그림을 몇 장면에 한 번 새로 그리는지, fine: 물결 그물
  const GRADES = {
    low: { ratio: 1, samples: 1, lite: true, bare: true, shade: 0, mirror: 0, turns: 2, fine: .42, sharp: 2 },
    mid: { ratio: 1.25, samples: 1, lite: true, shade: 1536, mirror: .32, turns: 3, fine: .7, sharp: 2 },
    high: { ratio: 1.6, samples: 1, shade: 1536, mirror: .36, turns: 3, fine: 1, sharp: 4 },
    best: { ratio: 2, samples: 4, shade: 4096, mirror: .85, turns: 1, fine: 1, sharp: 8 }
  };
  const finger = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches), grade = () => GRADES[quality] || GRADES.high;
  // 휴대폰의 그래픽카드는 여러 점으로 그려 계단을 지우는 것(antialias)이 싸고, 컴퓨터의 내장 그래픽은 그게 전체 시간의 절반이다
  if (finger) Object.assign(GRADES.low, { samples: 0 });
  let renderer, meter, camera, quality = 'high', clip, clock = 0, still = { matches: false }, pointScale = 500, dayLight = 1;
  let scene, place, cfg, sky, water, land, sunLight, hemi, aura;
  let yaw = 0, pitch = 0, shake = 0, lean = 0, baseFov = 70, hooked = 0, released = false, spot = null;
  let gear, cradle, heldRod = null, heldReel = null, bobber, bobberTop, line, alarm, marker, burst;
  let target = { x: 0, z: -12 }, hookDist = 10, phase = 'idle', foe = null, trophy = null;
  let drops, sparks, trail, rings = [], crowns = [], drifts = [], storm, flies, birds, butterflies, shadows = [], lurker, litter, smoke = [], smokeAt = [], schools = [], plume = null, papers = null, halos = null;
  let fires = [], ember, lamps = [], lampSpots = [], glow_ = null, spins = [], beam, floaters = [], crewAt = null, leapers = [], nextLeap = 3;
  let post = null, frames = 0, scale = 1, stale = true, mist = [], skyState;
  let swarm = null, guide = null, called = { school: null, beacon: null }, thrown = false, aimAt = null; // called: 밖에서 켜 둔 표시
  const flightFrom = new THREE.Vector3(), flash = new THREE.Color(0, 0, 0), plain = { value: 0 }, hidden = [];
  const peers = new Map();

  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wave = (x, z) => Math.sin(x * .11) * Math.cos(z * .13) * .5 + Math.sin(x * .23 + z * .17) * .25 + .75;

  // 만 모양: 앞쪽은 트여 있고 멀어질수록 넓어진다
  const coast = z => (cfg.pond ? 21 + (-3.6 - z) * .12 + Math.sin(z * .3) * 1.4 : 31 + (-3.6 - z) * .7 + Math.sin(z * .16) * 3);

  function height(x, z) {
    const out = -1.6 - z + Math.sin(x * .35) * .35 + Math.sin(x * .9 + 1) * .15, side = Math.abs(x) - coast(z);
    const far = cfg.farBank ? -37 + Math.sin(x * .09) * 2.5 - z : -1;
    if (out > 0 && side < 0 && far <= 0) {
      const d = Math.min(out, -side * 1.5), i = cfg.isle, bump = i ? 1 - Math.pow(Math.hypot(x - i[0], z - i[1]) / i[2], 2) * (2.1 + Math.sin(x * 1.3 + z) * .25) : -9; // 못 가운데의 작은 섬
      return Math.max(-1.6, bump, LAND - (d < 2 ? d * .16 : .32 + (d - 2) * .5)); // 완만하게 잠기다가 깊어진다
    }
    let rise = Math.max(0, z - 20) * .2 + Math.max(0, Math.abs(x) - 23) * .11;
    if (far > 0) rise = far * .16;
    else if (out > 0) rise = Math.min(rise, Math.max(0, side) * .28);
    if (cfg.wonderSky) rise *= .14;
    return LAND + Math.min(rise, 13) * wave(x, z) + (rise > .2 ? wave(x * 3, z * 3) * Math.min(1, rise) * .5 : 0);
  }

  // ---- 타고 다니는 배 ----
  const SEAT = 1.12, FLOAT = .36; // 앉은 눈높이(뱃전에서), 물에서 뱃전까지
  const boat = { on: false, mesh: null, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, turn: 0, wake: 0 };
  let rocky = [], hop = null; // hop: 배에 오르내리는 짧은 걸음
  const solidAt = (x, z) => height(x, z) > -.28 || rocky.some(([a, b, r]) => (a - x) * (a - x) + (b - z) * (b - z) < (r + .9) * (r + .9));
  function moor() { Object.assign(boat, { on: false, x: Controls.BOAT.x, z: Controls.BOAT.z, yaw: .06, vx: 0, vz: 0, turn: 0 }); hop = null; }

  // 물결에 얹는다. 앞뒤와 옆의 높이 차이만큼 기운다
  function settleBoat(mesh, x, z, yaw, roll = 0, trim = 0) {
    const sx = -Math.sin(yaw), sz = -Math.cos(yaw), f = surface(x + sx * 1.6, z + sz * 1.6), b = surface(x - sx * 1.6, z - sz * 1.6), l = surface(x + sz * .8, z - sx * .8), r = surface(x - sz * .8, z + sx * .8);
    mesh.position.set(x, FLOAT + (f + b + l + r) / 4 + Math.sin(clock * 1.1 + x) * .012, z);
    mesh.rotation.set((r - l) / 1.6 * -.7 + Math.sin(clock * .9 + z) * .012 + roll, yaw + PI / 2, (f - b) / 3.2 * .8 + Math.sin(clock * .74 + x) * .008 + trim, 'YXZ');
  }

  // 지금 오를 수 있으면 'in', 내릴 수 있으면 'out', 타고 있는데 뭍이 멀면 'far'
  function boatNear() {
    const c = camera.position;
    if (hop) return '';
    if (boat.on) return Controls.landing(boat) ? 'out' : 'far';
    return Math.hypot(boat.x - c.x, boat.z - c.z) < 4 ? 'in' : '';
  }
  function board() {
    const can = boatNear(), c = camera.position;
    if (can === 'in') {
      boat.on = true;
      boat.vx = boat.vz = 0;
      hop = { t: 0, from: c.clone() };
    } else if (can === 'out') {
      const to = Controls.landing(boat);
      boat.on = false;
      boat.vx = boat.vz = 0;
      hop = { t: 0, from: c.clone(), to: new THREE.Vector3(to.x, groundY(to.x, to.z) + tall, to.z) };
    } else return can;
    water.ripple(boat.x, boat.z, .5);
    ring(boat.x, boat.z, .9, .7);
    return can;
  }

  function ride(dt, s) {
    const c = camera.position, { fwd, side } = s.move, sin = Math.sin(yaw), cos = Math.cos(yaw), out = s.fishing && ['waiting', 'bite'].includes(s.fishing.phase);
    const push = hop || out ? 0 : 1, pace = Math.hypot(boat.vx, boat.vz);
    const god = s.god || {}, fast = clamp(god.speed || 1, .1, 10), parts = Math.ceil(fast * dt / .06); // 빠를수록 잘게 나눠 가야 바위를 뚫지 않는다
    let hit = 0;
    // 유령: 어디든 막힌 곳이라고 하면 sail 은 '갇혔으니 빠져나가게' 두고 아무 데서도 막지 않는다
    for (let i = 0; i < parts; i++) hit = Math.max(hit, Controls.sail(boat, (-sin * fwd + cos * side) * push, (-cos * fwd - sin * side) * push, dt / parts, god.ghost ? () => true : solidAt, fast));
    if (hit > 1.2) { shake = Math.max(shake, Math.min(.5, hit * .1)); splash(boat.x - sin * 1.8, boat.z - cos * 1.8, .4); }
    boat.push = push && (fwd || side) ? 1 : 0;
    settleBoat(boat.mesh, boat.x, boat.z, boat.yaw, clamp(boat.turn * .1, -.12, .12), Math.min(.12, pace * .012));
    if (god.ghost) boat.mesh.position.y = Math.max(boat.mesh.position.y, height(boat.x, boat.z) + .3); // 뭍 위로도 간다
    // 지나간 자리에 물살이 남는다
    boat.wake += pace * dt;
    if (boat.wake > .8) {
      boat.wake = 0;
      const bx = Math.sin(boat.yaw), bz = Math.cos(boat.yaw), x = boat.x + bx * 1.9, z = boat.z + bz * 1.9;
      water.ripple(x, z, Math.min(.7, .15 + pace * .1));
      if (pace > 1.6) { ring(x, z, Math.min(1.8, .5 + pace * .08), .55); spray(x, .06, z, quality === 'low' ? 5 : 10, Math.min(3.4, 1 + pace * .12), .7, .04); for (const e of [-1, 1]) spray(boat.x - bx * 1.7 + bz * .4 * e, .06, boat.z - bz * 1.7 - bx * .4 * e, quality === 'low' ? 2 : 4, .9, .5, .03); }
    }
    const m = boat.mesh, back = .5; // 뒤쪽 자리에 앉는다
    A.set(boat.x + Math.sin(boat.yaw) * back, m.position.y + SEAT * bulk(s) + Math.sin(clock * 1.4) * .005, boat.z + Math.cos(boat.yaw) * back);
    if (!hop) return c.copy(A);
    stepHop(dt, A);
  }
  function stepHop(dt, to) {
    hop.t = Math.min(1, hop.t + dt / .55);
    const k = ease(hop.t);
    camera.position.lerpVectors(hop.from, to, k);
    camera.position.y += Math.sin(k * PI) * .28;
    if (hop.t >= 1) hop = null;
  }

  const pickOf = (list, rnd) => list[Math.floor(rnd() * list.length)];

  // ---- 구조물 ----
  function structures(rnd) {
    const P = Props, site = Places.build(place, { scene, rnd, height, low: quality === 'low' });
    fires = site.fires;
    spins = site.spins;
    glow_ = site.glow;
    smokeAt.push(...site.smoke);
    // 불빛과 등불. 빛의 수가 바뀌면 재질을 전부 다시 만들게 되니 어디서나 셋만 두고, 등불 둘은 가까운 등으로 옮겨 다닌다
    ember = new THREE.PointLight(0xff8a3c, 0, 11, 2);
    if (fires[0]) ember.position.set(fires[0].x, fires[0].y + 1.1, fires[0].z);
    scene.add(ember);
    lampSpots = site.lamps;
    lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffc873, 0, 13, 2); l.userData = { at: -1, k: 0 }; scene.add(l); return l; });

    floaters = site.floats.map(f => ({ o: f.mesh, y: f.at.y, roll: f.roll, k: f.k }));
    schools = [];
    boat.mesh = P.skiff(cfg.boat || '#e9e4d6');
    scene.add(boat.mesh);
    moor();
    rocky = (cfg.block || []).concat(site.solid);
    Controls.block(site.walls);
    for (const [x, z, big] of cfg.steam || []) smokeAt.push([x, .1, z, big]);
    creatures(rnd);
    if (cfg.snow) icescape(rnd);
    if (cfg.coral) tropics(rnd);
    papers = halos = null;
    if (cfg.pond) garden(rnd);
    if (site.lamps.length) halos = (halos || []).concat(halo(site.lamps.concat(site.fires.filter(f => f.size > .5).map(f => [f.x, f.y + .35, f.z])), cfg.wonder === 'heaven' ? 0xffe2a8 : 0xff9f4c, 1.7));
    if (land.wonder) halos = (halos || []).concat([halo(land.wonder.lights, land.wonder.tint, cfg.wonder === 'heaven' ? 2.2 : 3.4)]);
    if (cfg.jetsam) flotsam(rnd);
    if (land.cave) halos = (halos || []).concat([0, 1].map(k => halo(land.cave.halos.filter(o => (o.ink.r > .45) === !!k).map(o => [o.p.x, o.p.y, o.p.z]), k ? 0x7a3ad8 : 0x1f7fd0, 9)));
    beam = null;
    if (cfg.lighthouse) {
      const [x, z] = cfg.lighthouse, l = P.lighthouse();
      l.group.position.set(x, .9, z);
      scene.add(l.group);
      beam = l.beam;
      const rocks = [];
      for (let i = 0; i < 70; i++) {
        const a = rnd() * 7, r = rnd() * 6;
        rocks.push({ x: x + Math.cos(a) * r, y: .7 - r * .17 - rnd() * .3, z: z + Math.sin(a) * r, s: .9 + rnd() * 1.2, ry: rnd() * 7, rx: rnd() });
      }
      scene.add(Rocks.scatter(rocks, { shadow: false, low: true, slices: 1 }));
    }
    if (cfg.breakwater) {
      for (let t = 0; t <= 1; t += .1) rocky.push([-13 - t * 24, -5 - t * 17, 1.9]);
    }
    if (cfg.sailboat) {
      const s = P.sailboat();
      s.position.set(-30, 0, -75);
      s.rotation.y = .5;
      scene.add(s);
      floaters.push({ o: s, y: 0, roll: .06, k: .8, drift: 1 });
    }
    if (cfg.stones) {
      const stones = [], foam = new THREE.MeshLambertMaterial({ map: ART.foam(), transparent: true, opacity: .35, depthWrite: false });
      for (let i = 0; i < cfg.stones; i++) {
        const x = (rnd() < .5 ? -1 : 1) * (9 + rnd() * 30), z = -9 - rnd() * 24, s = .35 + rnd() * .9;
        stones.push({ x, y: 0, z, s, ry: rnd() * 7 });
        rocky.push([x, z, s]);
        if (z < -15) continue; // 먼 돌의 거품은 흰 점선으로만 보인다
        const ring = new THREE.Mesh(new THREE.PlaneGeometry(s * 3, s * 3), foam);
        ring.rotation.x = -PI / 2;
        ring.position.set(x + s * .2, .05, z);
        ring.scale.x = 1.25;
        ring.renderOrder = 1;
        scene.add(ring);
      }
      scene.add(Rocks.scatter(stones.map(o => Object.assign(o, { y: -.06, h: .85, c: new THREE.Color(.95, .94, .9) })), { near: 24, slices: 4, shadow: false, low: quality === 'low' }));
    }
    if (cfg.bridge) {
      const b = P.bridge(38);
      b.position.set(40, 0, -1);
      scene.add(b);
    }
    if (cfg.dam) {
      const d = P.dam(170);
      d.position.set(0, 0, -78);
      scene.add(d);
    }
  }

  // 장소마다 사는 것들: 호수의 오리 가족, 저수지의 왜가리, 빙호의 물범
  function creatures(rnd) {
    const P = Props;
    crewAt = null;
    if (cfg.ducks) for (let i = 0; i < 4; i++) {
      const d = P.duck(i === 0);
      d.scale.setScalar(i > 1 ? .62 : 1);
      scene.add(d);
      floaters.push({ o: d, y: .02, roll: .03, k: 2.1, at: i, swim: { x: -9, z: -15.5, r: 4.6, speed: .11, at: 1 - i * .26 } });
    }
    if (cfg.heron) {
      const h = P.heron();
      h.position.set(-14.5, height(-14.5, -4.4) + .02, -4.4);
      h.scale.setScalar(1.05);
      scene.add(h);
      crewAt = { o: h, yaw: 1.3 };
    }
  }

  // 밤에 번지는 빛무리
  function halo(at, color, size) {
    const p = points(at.length, color, size, true);
    p.material.map = ART.puff();
    p.renderOrder = 12;
    at.forEach((q, i) => p.geometry.attributes.position.setXYZ(i, ...q));
    return p;
  }

  // 못 가운데 섬의 정자, 뭍으로 건너가는 붉은 다리, 종이등
  function garden(rnd) {
    const P = Props, [x, z] = cfg.isle, hall = P.pavilion(), bridge = P.archBridge(10.5, 1.5), at = [], add = (o, x, y, z, ry, tops) => { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); o.updateMatrixWorld(); for (const t of tops) at.push(o.localToWorld(A.set(...t)).toArray()); };
    add(hall.group, x + .6, 1, z, .25, hall.tops);
    add(bridge.group, x - 9, .5, z + .6, .06, bridge.tops);
    const poles = [];
    for (const [px, pz] of [[-9.2, -2], [9.6, -2.1], [-13, 3.4], [13.4, 4.2], [-3, -39.6], [2.5, -39.4], [8, -40], [13.5, -39.6], [19, -39.8]]) { const y = height(px, pz); poles.push(P.part(P.cyl(.05, .06, 2.5, 7), '#6a3a2c', px, y + 1.25, pz), P.part(P.box(.5, .05, .05), '#6a3a2c', px + .2, y + 2.4, pz)); at.push([px + .38, y + 2.02, pz]); }
    scene.add(P.solid(poles));
    const hung = at.length;
    for (let i = 0; i < 11; i++) at.push([-16 + rnd() * 30, .16, -11 - rnd() * 17]); // 물에 띄운 등
    const list = at.map(([x, y, z], i) => ({ x, y, z, s: i < hung ? 1.15 : .95, ry: rnd() * 7, c: i % 3 ? '#ffe3b0' : '#ffb18f' }));
    papers = P.scatter(P.paperShade(), new THREE.MeshBasicMaterial({ vertexColors: true }), list, false);
    scene.add(papers, P.scatter(P.paperLamp(), P.lit(), list.slice(0, hung).map(o => Object.assign({}, o, { c: null })), false));
    halos = [halo(at, 0xff9a4a, 2.6)];
  }

  // 난파선에서 흘러나온 통과 궤짝과 널빤지. 물결을 따라 일렁인다
  function flotsam(rnd) {
    const P = Props, make = [P.barrel, P.crate, P.planks];
    [[-7.5, -9.5, 0], [-11.8, -14, 2], [-5.2, -17.5, 1], [2.2, -20.5, 0], [11.6, -12.8, 2], [-19, -11.5, 0], [-22, -21, 1], [8.4, -26, 2], [-12.5, -27, 0], [1.5, -33, 1], [25, -14, 0], [-2, -40, 0], [9, -44, 2]].forEach(([x, z, k], i) => {
      const o = P.solid(make[k](), {}, k === 0), tub = new THREE.Group();
      o.rotation.set(k ? 0 : PI / 2 + .1, 0, k ? .06 : .3 + i); tub.rotation.y = rnd() * 7; tub.position.set(x, 0, z); tub.scale.setScalar(.85 + rnd() * .3); tub.add(o); scene.add(tub);
      floaters.push({ o: tub, y: k === 2 ? .02 : -.06, roll: .09 + rnd() * .06, k: 1 + rnd() * .5, at: i * 1.7 });
      if (k < 2) rocky.push([x, z, .15]);
    });
  }

  // 산호 위를 도는 색색의 작은 물고기들
  function tropics(rnd) {
    const P = Props, n = quality === 'low' ? 16 : 40;
    schools = [['#ffd84a', '#f2b62c', '#fff0b0'], ['#ff8f4a', '#f6f1e4', '#ff7a3a'], ['#4fb7ea', '#2467b8', '#ffe066']].map((c, i) => {
      const mesh = new THREE.InstancedMesh(P.minnow(...c), P.lit(), n);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, x: [-3, 2.5, -8.5][i], z: [-7.4, -8.8, -8.6][i], all: Array.from({ length: n }, () => ({ r: .5 + rnd() * 1.7, at: rnd() * 1.6, y: rnd() * .5, s: .12 + rnd() * .1, k: rnd() * 7 })) };
    });
  }

  // 얼음 조각, 먼 얼음산, 물범, 눈사람
  function icescape(rnd) {
    const P = Props, ice = P.lit(), far = [];
    for (let i = 0; i < 60; i++) {
      const x = (rnd() * 2 - 1) * 62, z = -9 - rnd() * 74;
      if ((Math.abs(x) < 15 && z > -40) || height(x, z) > -.3) continue;
      far.push({ x, y: .04, z, s: .7 + rnd() * rnd() * 3.4, h: .6 + rnd() * .5, ry: rnd() * 7 });
    }
    for (let i = 0; i < 46; i++) { // 물가에 밀려온 살얼음
      const x = (rnd() < .5 ? -1 : 1) * (7.6 + rnd() * 24);
      if (Controls.gap({ x, z: -5 }) < .8) continue;
      far.push({ x, y: .02, z: -3.9 - rnd() * 2.6, s: .22 + rnd() * .6, h: .5, ry: rnd() * 7 });
    }
    scene.add(P.scatter(P.floe(), ice, far, quality !== 'low'));
    for (const [x, z, s, seed] of [[-31, -50, 5.4, 1], [27, -62, 7.6, 2.3], [-7, -88, 9.5, 4.1], [52, -44, 5, 5.2]]) {
      const b = new THREE.Mesh(P.berg(seed), P.lit());
      b.position.set(x, .2, z);
      b.scale.set(s, s * .92, s);
      b.rotation.y = seed;
      scene.add(b);
      floaters.push({ o: b, y: .2, roll: .006, k: .3, at: seed });
    }
    const raft = new THREE.Mesh(P.floe(), P.lit()), s = P.seal();
    raft.scale.set(1.75, 1.6, 1.45);
    raft.position.set(-12.5, .03, -16);
    rocky.push([-12.5, -16, 1.8]);
    for (const f of far) if (f.s > .6 && Math.abs(f.x) < 30 && f.z > -34) rocky.push([f.x, f.z, f.s * .8]);
    s.scale.set(.62, .68, .74);
    s.position.y = .09;
    s.rotation.y = 1.1;
    raft.add(s);
    scene.add(raft);
    floaters.push({ o: raft, y: .03, roll: .02, k: .9, at: 2 });
    const man = P.snowman();
    man.position.set(-15.5, height(-15.5, -.6) - .06, -.6);
    man.rotation.y = .75;
    scene.add(man);
  }

  // ---- 자리 표시: 물고기 떼, 걸어갈 자리 ----
  function signs() {
    const P = Props, low = quality === 'low', R = Env.SCHOOL_R || 3.2;
    swarm = Object.assign(P.shoal(R, low ? 16 : 30), { R, x: 0, z: -11, wait: 0, hops: Array.from({ length: 4 }, () => ({ t: 1 })) });
    swarm.fish = new THREE.InstancedMesh(P.minnow(...(cfg.shoal || [])), P.lit(), 4);
    swarm.birds = P.flock(cfg.barren ? P.birdShape('#4a4144', '#231f22', '#6b5d5c') : P.birdShape('#d3dadf', '#2e343a', '#fbfcfc'), 5);
    swarm.fish.frustumCulled = false;
    guide = P.beacon('#ffc62e');
    for (const o of [swarm.group, swarm.fish, swarm.birds.mesh, guide.group]) { o.visible = false; scene.add(o); }
  }
  // 다른 자리로 불리면 옅어졌다가 새 자리에서 나타난다
  function moveSign(o, at, dt) {
    const u = o.uniforms, away = at && Math.hypot(at.x - o.group.position.x, at.z - o.group.position.z) > .05;
    if (away && u.seen.value < .02) o.group.position.set(at.x, 0, at.z);
    u.seen.value = clamp(u.seen.value + (at && !(away && u.seen.value > .01) ? 1.4 : -2.2) * dt, 0, 1);
    u.time.value = clock;
    return o.group.visible = u.seen.value > .01;
  }
  function animateSigns(dt, env) {
    const s = swarm, u = s.uniforms, on = moveSign(s, called.school, dt), { x, z } = s.group.position, seen = u.seen.value, dark = env.night >= 1;
    s.fish.visible = on; s.birds.mesh.visible = on && !dark;
    if (on) {
      s.group.position.y = surface(x, z) + .035;
      u.night.value = toward(u.night.value, dark ? 1 : 0, 3, dt); u.light.value = .3 + dayLight * .7;
      const spot = () => { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * s.R * .8; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; };
      if ((s.wait -= dt) < 0 && seen > .5) {
        s.wait = .2 + Math.random() * .6;
        const hop = s.hops.find(h => h.t >= 1), [hx, hz] = spot();
        if (hop) { Object.assign(hop, { t: 0, x: hx, z: hz, yaw: Math.random() * 7, high: .5 + Math.random() * .6, size: .3 + Math.random() * .16 }); ring(hx, hz, .4); spray(hx, .05, hz, 10, 1.7, .6, .045); }
      }
      if (Math.random() < dt * 7 * seen) { const [px, pz] = spot(); spray(px, .05, pz, 4, 1.3, .4, .04); }
      if (dark && Math.random() < dt * 7 * seen) { const [px, pz] = spot(); shimmer(A.set(px, .15, pz), 1, '#7fe9ff', .3, .55, .06, 1.8); }
      s.hops.forEach((h, i) => {
        if (h.t < 1) {
          h.t += dt / (.42 + h.high * .45);
          const k = Math.min(1, h.t), out = (k - .5) * h.high * 1.5;
          DUMMY.position.set(h.x + Math.cos(h.yaw) * out, 4 * h.high * k * (1 - k) - .06, h.z - Math.sin(h.yaw) * out);
          DUMMY.rotation.set(0, h.yaw, 1.15 * (1 - 2 * k) + Math.sin(clock * 40) * .12, 'YZX'); DUMMY.scale.setScalar(h.size);
          if (h.t >= 1) { spray(DUMMY.position.x, .05, DUMMY.position.z, 9, 1.3, .6, .042); ring(DUMMY.position.x, DUMMY.position.z, .26); }
        } else DUMMY.scale.setScalar(0);
        DUMMY.updateMatrix();
        s.fish.setMatrixAt(i, DUMMY.matrix);
      });
      s.fish.instanceMatrix.needsUpdate = true;
      if (!dark) {
        // 저마다 돌다가 가끔 물을 스치듯 내려온다
        for (let i = 0; i < s.birds.n; i++) {
          const a = clock * (.62 + i * .05) + i * 1.257, r = 1.7 + i * .5 + Math.sin(clock * .5 + i) * .4, dive = Math.pow(Math.max(0, Math.sin(clock * .7 + i * 2.4)), 14);
          s.birds.set(i, x + Math.cos(a) * r, 4 + i * .55 + Math.sin(a * 2 + i) * .5 - dive * (3 + i * .5), z + Math.sin(a) * r, -a, dive * .4, -.42, .62 * seen, clock * 9 + i * 3, dive > .1 ? .2 : .42 + .2 * Math.sin(clock * .8 + i * 2));
        }
        s.birds.flush();
      }
    }
    if (moveSign(guide, called.beacon, dt)) {
      const p = guide.group.position, c = camera.position;
      p.y = Math.max(groundY(p.x, p.z), height(p.x, p.z)) + .035;
      guide.uniforms.far.value = clamp((Math.hypot(p.x - c.x, p.z - c.z) - .7) / 2, .12, 1); // 다가서면 기둥이 옅어져 앞을 안 가린다
      if (Math.random() < dt * 3) shimmer(A.set(p.x, .4, p.z), 1, '#ffd45e', .45, .8, .05, 1.8);
    }
  }

  // ---- 분위기: 새, 물고기 그림자, 비, 반딧불, 물방울 ----
  function points(n, color, size, additive) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3));
    // 점이 네모로 보이지 않게 둥근 그림을 씌운다
    const dot = Props.shared('dot', 32, 32, g => {
      const grad = g.createRadialGradient(16, 16, 2, 16, 16, 15);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(.6, 'rgba(255,255,255,.9)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
    });
    const p = new THREE.Points(geo, new THREE.PointsMaterial({
      map: dot, color, size, transparent: true, opacity: .9, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    }));
    p.frustumCulled = false;
    scene.add(p);
    return p;
  }

  const glow = (g, w, h, stops) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    stops.forEach(([at, a]) => grad.addColorStop(at, `rgba(255,255,255,${a})`));
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  };
  const ART = {
    haze: () => Props.shared('haze', 128, 64, (g, w, h) => {
      const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
      grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.setTransform(1, 0, 0, .5, 0, 16); g.fillStyle = grad; g.fillRect(0, -32, w, h * 2);
    }),
    // 화산재 구름 한 덩이: 둥근 뭉치가 겹쳐 위는 밝고 아래는 어둡다
    ash: () => Props.shared('ash', 128, 128, g => {
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4, r = Math.sqrt(i / 46) * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 13 + Math.abs(Math.sin(i * 3.7)) * 11, v = Math.round(200 - (y - 30) * 1.1 + Math.sin(i * 5.1) * 18), grad = g.createRadialGradient(x - 2, y - 4, 1, x, y, s);
        grad.addColorStop(0, `rgba(${v},${v},${v},.62)`); grad.addColorStop(.55, `rgba(${v - 22},${v - 22},${v - 22},.36)`); grad.addColorStop(1, `rgba(${v - 40},${v - 40},${v - 40},0)`);
        g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
      }
    }),
    puff: () => Props.shared('puff', 64, 64, (g, w, h) => glow(g, w, h, [[0, .55], [.5, .28], [1, 0]])),
    // 솟는 물막: 위로 갈수록 갈라지는 물줄기
    film: () => Props.shared('film', 256, 128, (g, w, h) => {
      for (let i = 0; i < 150; i++) {
        const x = i / 150 * w, top = 8 + Math.abs(Math.sin(i * 1.7) * 30 + Math.sin(i * .61) * 26), grad = g.createLinearGradient(0, top, 0, h);
        grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(.16, 'rgba(255,255,255,.85)'); grad.addColorStop(.6, 'rgba(255,255,255,.42)'); grad.addColorStop(1, 'rgba(255,255,255,.05)');
        g.fillStyle = grad;
        g.fillRect(x, top, 1 + (i % 3) * .9, h - top);
        if (i % 4 === 0) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x, top + 1, 1.4 + (i % 3) * .7, 0, 7); g.fill(); }
      }
    }),
    // 수면에 번지는 거품 고리
    foam: () => Props.shared('foam', 256, 256, g => {
      g.translate(128, 128);
      for (let i = 0; i < 520; i++) {
        const a = i * 2.399, r = 96 + Math.sin(a * 5) * 7 + Math.sin(i * 7.3) * 13;
        g.fillStyle = `rgba(255,255,255,${.25 + .5 * Math.abs(Math.sin(i * 3.1))})`;
        g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 1.5 + Math.abs(Math.sin(i * 1.3)) * 4.2, 0, 7); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke();
    }),
    aim: () => Props.shared('aim', 256, 256, g => {
      g.translate(128, 128); g.strokeStyle = '#fff'; g.lineCap = 'round';
      g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.stroke();
      g.lineWidth = 4; g.globalAlpha = .55; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.stroke();
      g.globalAlpha = 1; g.lineWidth = 9;
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -122); g.lineTo(0, -84); g.stroke(); }
    }),
    // 물고기 뒤에서 퍼지는 빛살
    rays: () => Props.shared('rays', 512, 512, g => {
      g.translate(256, 256);
      // 옅은 살을 여러 겹 겹쳐 가장자리를 부드럽게
      for (let i = 0; i < 22; i++) for (let k = 1; k <= 7; k++) {
        const w = (.016 + Math.abs(Math.sin(i * 2.3)) * .05) * k / 4, r = 170 + Math.abs(Math.sin(i * 1.37)) * 84, grad = g.createRadialGradient(0, 0, 8, 0, 0, r);
        grad.addColorStop(0, 'rgba(255,255,255,.09)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad; g.save(); g.rotate(i / 22 * Math.PI * 2 + Math.sin(i * 5) * .1); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -w, w); g.fill(); g.restore();
      }
      const core = g.createRadialGradient(0, 0, 4, 0, 0, 200);
      core.addColorStop(0, 'rgba(255,255,255,.75)'); core.addColorStop(.4, 'rgba(255,255,255,.2)'); core.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = core; g.fillRect(-256, -256, 512, 512);
    })
  };

  // 장소마다 다른 바람 속 풍경
  const AIR = {
    lake: { kind: 'seed', n: 44, size: .04, colors: ['#fffdf0', '#fff3c4'], fall: .1, wind: [.4, .12], day: true },
    river: { kind: 'leaf', n: 84, size: .15, colors: ['#e08a2c', '#c9502f', '#e2b53b', '#a93f2a', '#d9702e'], fall: .75, wind: [1.15, .25] },
    reservoir: { kind: 'petal', n: 110, size: .095, colors: ['#f6cbd7', '#f0b4c6', '#fbe3ea'], fall: .5, wind: [.6, .2] },
    sea: { kind: 'seed', n: 26, size: .03, colors: ['#ffffff'], fall: .05, wind: [1.6, .5], day: true },
    glacier: { kind: 'snow', n: 170, size: .035, colors: ['#ffffff', '#dff0ff'], fall: .34, wind: [.45, .15] },
    reef: { kind: 'seed', n: 24, size: .03, colors: ['#ffffff', '#fff2d0'], fall: .05, wind: [1, .3], day: true },
    volcano: { kind: 'seed', n: 90, size: .03, colors: ['#ff8a34', '#ff5a1e', '#ffc05e', '#8d8480'], fall: -.42, wind: [.5, .12], glow: true },
    blossom: { kind: 'petal', n: 300, size: .1, colors: ['#f9cbd9', '#f4aec5', '#fde8ee'], fall: .5, wind: [.7, .2] },
    swamp: { kind: 'seed', n: 50, size: .028, colors: ['#e6e3b4', '#c9d29a'], fall: .03, wind: [.12, .06], day: true },
    cave: { kind: 'seed', n: 110, size: .026, colors: ['#8fe6ff', '#b59bff', '#7ff0df'], fall: -.05, wind: [.08, .05], glow: true },
    oasis: { kind: 'seed', n: 70, size: .022, colors: ['#f0d6a0', '#e0b878'], fall: .06, wind: [1.5, .35], day: true },
    temple: { kind: 'leaf', n: 34, size: .1, colors: ['#5f8f45', '#88a850', '#c0b058'], fall: .35, wind: [.35, .1] },
    wreck: { kind: 'seed', n: 90, size: .03, colors: ['#dfe8e8', '#b8c8c8'], fall: .25, wind: [3.2, .9] },
    cloud: { kind: 'seed', n: 90, size: .05, colors: ['#ffffff', '#fff4d8', '#e8e4ff'], fall: -.06, wind: [.35, .1], glow: true }
  };
  const BUTTERFLIES = { temple: ['#5fd0e0', '#16303a'], cloud: ['#ffffff', '#b8c4f0'], blossom: ['#fbf3d8', '#c98a9c'], lake: ['#f4d35e', '#33302a'], river: ['#e8833a', '#2c211b'], reservoir: ['#f3f0ff', '#6d5b86'] };

  function atmosphere(rnd) {
    const low = quality === 'low';
    drifts = [];
    const air = AIR[place], blow = o => { const d = Props.drift(o); scene.add(d.mesh); drifts.push(Object.assign(d, { when: o })); return d; };
    if (air) blow(Object.assign({}, air, { n: Math.round(air.n * (low ? .5 : 1)) }));
    storm = blow(cfg.snow ? { kind: 'snow', n: low ? 520 : 1500, size: .11, colors: ['#ffffff', '#eef6ff'], fall: 1.5, wind: [1.1, .35], box: [15, 8, 15] }
      : { kind: 'rain', n: low ? 420 : 1300, colors: ['#c8dbe6'], fall: 19, wind: [.8, 0], box: [17, 8, 17] });
    storm.storm = true;

    // 새: 바다는 갈매기, 다른 곳은 먼 하늘의 산새
    const gull = cfg.beach;
    birds = Object.assign(Props.flock(gull ? Props.birdShape('#c9d2d8', '#2e343a', '#fbfcfc') : Props.birdShape('#39434a', '#20272c', '#5b656b'), gull ? 9 : 6), { all: [] });
    for (let i = 0; i < birds.n; i++) birds.all.push({ r: (gull ? 11 : 26) + rnd() * 26, h: (gull ? 6 : 12) + rnd() * 9, at: rnd() * 7, z: gull ? -26 - rnd() * 14 : -36, speed: (gull ? .16 : .1) + rnd() * .06, s: gull ? 1 : .9, x: 0, y: 0 });
    scene.add(birds.mesh);
    butterflies = null;
    if (BUTTERFLIES[place]) {
      butterflies = Object.assign(Props.flock(Props.butterflyShape(...BUTTERFLIES[place]), 7), { all: [] });
      for (let i = 0; i < 7; i++) butterflies.all.push({ x: (i % 2 ? 1 : -1) * (2.6 + rnd() * 7), z: -2.2 + rnd() * 5, k: rnd() * 40, s: .1 + rnd() * .05 });
      scene.add(butterflies.mesh);
    }

    // 물속에 비치는 물고기 그림자. 맨 앞 것이 내 찌를 노린다
    shadows = [];
    for (let i = 0; i < 7; i++) {
      const mesh = Props.fishShadow();
      mesh.renderOrder = 1;
      scene.add(mesh);
      shadows.push({ mesh, u: mesh.material.uniforms, len: .5 + rnd() * .6, cx: rnd() * 24 - 12, cz: -8 - rnd() * 13, r: 1.5 + rnd() * 3.5, at: rnd() * 7, speed: (.12 + rnd() * .18) * (rnd() < .5 ? -1 : 1), x: rnd() * 24 - 12, z: -9 - rnd() * 13, yaw: 0, ph: rnd() * 9, seen: 1 });
    }
    lurker = Object.assign(shadows.shift(), { seen: 0, flee: 0 });

    const many = cfg.flies ? cfg.flies * (low ? .5 : 1) : 80;
    flies = points(many, 0xd8ff7a, cfg.flies ? .42 : .11, true);
    if (cfg.flies) flies.material.map = ART.puff();
    flies.userData.at = Array.from({ length: many }, () => {
      const x = (rnd() < .5 ? -1 : 1) * (cfg.flies ? 1 + rnd() * 24 : 4 + rnd() * 18), z = cfg.flies ? 7 - rnd() * 42 : -7 + rnd() * 16;
      return { x, y: .5 + rnd() * 1.8, z, k: rnd() * 9 };
    });
    // 물이 튈 때 솟는 물막. 앞의 넷은 왕관, 뒤의 다섯은 큰 물기둥
    crowns = Array.from({ length: 9 }, (_, i) => {
      const tall = i > 3, mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, tall ? .5 : .62, 1, 28, 1, true), new THREE.MeshBasicMaterial({ map: ART.film(), color: 0xeefaff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      return { mesh, tall, t: 1, power: 0 };
    });
    rings = Array.from({ length: 16 }, () => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ART.foam(), transparent: true, depthWrite: false }));
      mesh.rotation.x = -PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { mesh, t: 1, size: 1 };
    });
    // 큰 것이 물을 가를 때 피어오르는 물안개
    gusts = Array.from({ length: quality !== 'low' ? 16 : 7 }, () => {
      const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: ART.puff(), transparent: true, depthWrite: false }));
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      return { mesh, t: 1 };
    });
    // 새벽과 밤, 물 위에 낮게 깔리는 안개
    mist = Array.from({ length: quality !== 'low' ? 12 : 5 }, () => {
      const s = Props.sprite(ART.haze(), 34 + rnd() * 22, 5 + rnd() * 3);
      s.position.set(rnd() * 110 - 55, 1.3 + rnd() * .8, -30 - rnd() * 55);
      s.userData.at = s.position.x;
      s.renderOrder = 2;
      scene.add(s);
      return s;
    });
    // 화산에서 솟는 연기 기둥과 분화구의 붉은 빛
    plume = null;
    if (cfg.far.vent) {
      const [deg, far, tall] = cfg.far.vent, t = deg * PI / 180, x = Math.sin(t) * far, z = -Math.cos(t) * far, n = low ? 12 : 22;
      plume = { x, y: tall * .93, z, all: [], glow: Props.sprite(ART.puff(), 130, 90) };
      plume.glow.material.blending = THREE.AdditiveBlending;
      plume.glow.position.set(x, tall * 1.02, z);
      plume.glow.renderOrder = 11; // 하늘(10)을 그린 다음에
      scene.add(plume.glow);
      for (let i = 0; i < n; i++) {
        const s = Props.sprite(ART.ash(), 1, 1);
        s.userData = { k: i / n, spin: rnd() * 7, off: rnd() - .5 };
        s.renderOrder = 12;
        scene.add(s);
        plume.all.push(s);
      }
    }
    // 굴뚝과 모닥불의 연기
    smoke = [];
    for (const [x, y, z, big] of smokeAt) for (let i = 0; i < 5; i++) {
      const s = Props.sprite(ART.puff(), 1, 1);
      s.userData = { x, y, z, big, k: i / 5, spin: rnd() * 6 };
      s.material.fog = true;
      s.renderOrder = 2;
      scene.add(s);
      smoke.push(s);
    }
    // 물에 떠서 흘러가는 잎
    litter = null;
    if (cfg.litter) {
      const n = cfg.petals ? (low ? 90 : 260) : low ? 14 : 30, geo = new THREE.CircleGeometry(.5, 6);
      geo.scale(.62, 1, 1);
      geo.rotateX(-PI / 2);
      litter = { mesh: new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), n), all: [] };
      litter.mesh.frustumCulled = false;
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) { litter.all.push({ x: rnd() * 80 - 40, z: -5.5 - rnd() * 24, k: rnd() * 7, s: (.1 + rnd() * .1) * (cfg.petals ? .6 : 1) }); litter.mesh.setColorAt(i, c.set(pickOf(cfg.litter, rnd))); }
      scene.add(litter.mesh);
    }
    drops = Props.grains(low ? 260 : 460, false);
    sparks = Props.grains(low ? 140 : 300, true);
    scene.add(drops.mesh, sparks.mesh);
    trail = wakeStrip();
    scene.add(trail.mesh);
  }

  // 물고기가 지나간 자리에 남는 물살
  function wakeStrip() {
    const N = 26, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 9), fade = new Float32Array(N * 3), index = [];
    geo.setAttribute('side', new THREE.BufferAttribute(new Float32Array(N * 3).map((_, i) => i % 3 - 1), 1));
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('fade', new THREE.BufferAttribute(fade, 1).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < N - 1; i++) for (const j of [0, 1]) { const p = i * 3 + j; index.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); }
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, bright: { value: 1 } },
      vertexShader: 'attribute float fade, side; varying float vFade; varying vec3 vAt; varying float vSide; void main() { vFade = fade; vAt = position; vSide = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time, bright; varying float vFade, vSide; varying vec3 vAt;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          float e = abs(vSide), foam = n(vAt.xz * 5.0 + time * 0.2) * 0.6 + n(vAt.xz * 13.0) * 0.4;
          float a = smoothstep(1.0, 0.75, e) * (0.3 + 0.7 * smoothstep(0.35, 0.8, e)) * smoothstep(0.36, 0.7, foam + vFade * 0.24);
          gl_FragColor = vec4(vec3(0.95, 0.985, 1.0) * bright, a * vFade * 0.85);
        }`
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    const nodes = [];
    let wait = 0;
    return {
      mesh,
      // power 0 이면 새 물살은 안 생기고 남은 것만 옅어진다
      update(dt, x, z, power) {
        for (const n of nodes) n.age += dt;
        while (nodes.length && nodes[nodes.length - 1].age > 1.7) nodes.pop();
        const head = nodes[0], far = head ? Math.hypot(x - head.x, z - head.z) : 9;
        if (power > 0 && ((wait -= dt) <= 0 || far > .4) && far > .06) {
          if (far > 3) nodes.length = 0;
          nodes.unshift({ x, z, dx: head && far < 3 ? (x - head.x) / far : 0, dz: head && far < 3 ? (z - head.z) / far : 1, age: 0, power });
          if (nodes.length > N) nodes.pop();
          wait = .06;
        }
        mesh.visible = nodes.length > 1;
        if (!mesh.visible) return;
        for (let i = 0; i < N; i++) {
          const n = nodes[Math.min(i, nodes.length - 1)], w = (.1 + n.age * .62) * (.55 + n.power * .6), y = surface(n.x, n.z) + .035;
          for (let j = 0, k = i * 9; j < 3; j++, k += 3) { pos[k] = n.x + n.dz * w * (j - 1); pos[k + 1] = y; pos[k + 2] = n.z - n.dx * w * (j - 1); }
          fade[i * 3] = fade[i * 3 + 1] = fade[i * 3 + 2] = i < nodes.length ? Math.max(0, 1 - n.age / 1.7) * n.power * (i ? 1 : .3) : 0;
        }
        geo.attributes.position.needsUpdate = geo.attributes.fade.needsUpdate = true;
        mesh.material.uniforms.time.value = clock;
        mesh.material.uniforms.bright.value = dayLight;
      },
      clear() { nodes.length = 0; mesh.visible = false; }
    };
  }

  const surface = (x, z) => Water.wave(x, z, clock, cfg.water.amp);
  const WATER_DROP = new THREE.Color(), SPARK = new THREE.Color();

  function ring(x, z, size, slow = 1) {
    const r = rings.find(r => r.t >= 1) || rings.reduce((a, b) => (a.t > b.t ? a : b));
    Object.assign(r, { t: 0, size, slow, x, z });
    r.mesh.rotation.z = Math.random() * 7;
  }

  function spray(x, y, z, n, up, out, size = .05) {
    WATER_DROP.setRGB(.86, .95, 1).multiplyScalar(.35 + dayLight * .65);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, v = (.3 + Math.random()) * out;
      drops.add(x + Math.cos(a) * .06, y, z + Math.sin(a) * .06, Math.cos(a) * v, up * (.35 + Math.random() * .75), Math.sin(a) * v, WATER_DROP, size * (.5 + Math.random()), 1.6, 9.8, .2, -.02);
    }
  }

  function splash(x, z, power) {
    water.ripple(x, z, Math.min(1.4, power));
    if (power >= .5) {
      const c = crowns.find(c => !c.tall && c.t >= 1) || crowns[0];
      Object.assign(c, { t: 0, power, x, z, slow: 1 });
      ring(x, z, .8 * power);
    }
    spray(x, .05, z, Math.round((quality !== 'low' ? 40 : 22) * power), 1.6 + 2.2 * power, 1.15 * power, .035 + .025 * power);
  }

  // 큰 고기가 솟을 때의 물기둥
  function column(x, z, high) {
    const c = crowns.find(c => c.tall && c.t >= 1) || crowns[4];
    Object.assign(c, { t: 0, power: high, x, z, slow: 1 });
    ring(x, z, .75 * high); ring(x, z, 1.25 * high, .6);
    water.ripple(x, z, 1.4);
    spray(x, .1, z, quality !== 'low' ? 130 : 60, 3.4 * high, 1.1 * high, .06);
  }

  // 빛 가루: 위로 천천히 떠오르며 반짝인다
  function shimmer(at, n, color, spread, up, size = .06, time = 1.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, b = Math.random() * 2 - 1, r = spread * (.3 + Math.random() * .7);
      SPARK.set(color).lerp(WHITE, Math.random() * .5).multiplyScalar(.9);
      sparks.add(at.x + Math.cos(a) * r * .4, at.y + b * spread * .3, at.z + Math.sin(a) * r * .4, Math.cos(a) * r * .9, up * (.4 + Math.random()), Math.sin(a) * r * .9, SPARK, size * (.5 + Math.random()), time * (.6 + Math.random() * .7), .5, 1.1);
    }
  }
  const WHITE = new THREE.Color('#ffffff');

  // ---- 손에 든 것: 팔·낚싯대·릴 ----
  const LINE = 28, rest = { x: .3, y: -.255, z: -.66, rx: -.88, ry: .02, rz: .06 };
  const hand = Object.assign({}, rest), want = Object.assign({}, rest), flex = { x: 0, z: .05, vx: 0, vz: 0, tx: 0, tz: 0, kick: 0 };
  const sway = { x: 0, y: 0, yaw: 0, pitch: 0 }, rope = new Float32Array(LINE * 3), ropeWas = new Float32Array(LINE * 3), laid = new Float32Array((LINE + 9) * 3);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Quaternion(), tipAt = new THREE.Vector3(), mouth = new THREE.Vector3();
  const grip = new THREE.Group(); // 손에 든 것. 몸이 아주 작아지면 같이 작아져야 땅에 안 박힌다
  let gearKey = '', ropeLen = .5, ropeMode = 'hang', ropeFresh = true, crankTurn = 0, crankSpeed = 0, leftGrip = 0, bobAt = { y: 0, v: 0, tx: 0, tz: 0, back: 0, sink: 0 };

  function tackle(s) {
    const r = s.rod || DATA.rods[0], l = s.reel || {}, key = [r.id, r.color, r.plus, l.id, l.color, l.plus, !!cfg.snow, scene.uuid].join();
    if (key === gearKey) return;
    gearKey = key;
    if (gear) { Props.dispose(gear.group); Props.dispose(cradle); }
    gear = Props.rig({ rod: { id: r.id, color: r.color, plus: r.plus || 0 }, reel: l, snow: cfg.snow });
    cradle = Props.palm(cfg.snow);
    grip.add(gear.group);
    camera.add(grip, cradle);
    gear.group.rotation.order = 'YXZ';
  }

  function makeBobber() {
    const P = Props;
    bobber = new THREE.Group();
    // 길쭉한 막대찌: 물 위로 나온 줄무늬 끝이 오르내리는 것이 보여야 한다
    bobberTop = new THREE.MeshLambertMaterial({ color: '#e4483b', emissive: '#e4483b', emissiveIntensity: .25 });
    const paint = (geo, m, y, sy = 1) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.scale.y = sy; bobber.add(o); return o; };
    const white = new THREE.MeshLambertMaterial({ color: 0xf6f2e8, emissive: 0xf6f2e8, emissiveIntensity: .12 }), dark = new THREE.MeshLambertMaterial({ color: 0x23323a });
    paint(new THREE.SphereGeometry(.082, 16, 12, 0, PI * 2, 0, PI / 2), bobberTop, .02, 1.5);
    paint(new THREE.SphereGeometry(.082, 16, 12, 0, PI * 2, PI / 2, PI / 2), white, .02, 1.9);
    paint(P.cyl(.013, .017, .11, 8), white, .185);
    paint(P.cyl(.0125, .013, .1, 8), bobberTop, .29);
    paint(P.cyl(.012, .0125, .07, 8), dark, .375);
    paint(P.cyl(.0115, .012, .1, 8), bobberTop, .46);
    paint(P.ball(.022, 10, 8), bobberTop, .52);
    paint(P.cyl(.007, .007, .16, 6), dark, -.2);
    alarm = P.sprite(P.shared('alarm', 128, 128, g => {
      g.translate(64, 64);
      g.fillStyle = 'rgba(8,26,35,.9)'; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.fill();
      g.strokeStyle = '#f5bd4f'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#ffd36e'; g.beginPath(); g.moveTo(-9, -32); g.quadraticCurveTo(0, -38, 9, -32); g.lineTo(5, 9); g.quadraticCurveTo(0, 13, -5, 9); g.closePath(); g.fill();
      g.beginPath(); g.arc(0, 25, 7.5, 0, 7); g.fill();
    }), .7, .7);
    alarm.position.y = 1.15;
    bobber.add(alarm);
    scene.add(bobber);
    line = P.cord(LINE + 9);
    scene.add(line);
    // 힘을 모을 때 떨어질 자리
    marker = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ART.aim(), color: 0xfff2c8, transparent: true, opacity: .8, depthWrite: false }));
    marker.rotation.x = -PI / 2;
    marker.visible = false;
    marker.renderOrder = 2;
    scene.add(marker);
  }

  const forward = () => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

  // 화면에서는 먼 거리를 조금 당긴다. 던진 만큼 멀어지되 찌와 물고기가 점처럼 작아지지 않게
  function aim(dist) {
    dist = 5.5 + (dist - 5) * .62;
    const f = forward(), c = camera.position;
    const z = Math.max(cfg.farBank ? -33 : -36, Math.min(-6, c.z + f.z * dist));
    const x = Math.max(-29, Math.min(29, c.x + f.x * dist)), near = boat.on && Math.hypot(x - c.x, z - c.z) < 3.4; // 배 안에 떨어지지 않게
    return near ? { x: x + (x < boat.x ? -3.4 : 3.4), z } : { x, z };
  }

  const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
  const ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pose = (x, y, z, rx, ry, rz) => { want.x = x; want.y = y; want.z = z; want.rx = rx; want.ry = ry; want.rz = rz; };

  // 낚시 흐름에 맞춰 팔을 옮긴다. 기다릴 때는 낮추고, 던질 때는 젖혔다가 휘두르고, 싸울 때는 세워 버틴다
  function moveHands(s, dt, walking) {
    const f = s.fishing, holding = !!s.holding;
    let rate = 9, crank = 0, grab = 0;
    if (phase === 'charge') {
      const p = ease(f.power);
      pose(.3 + p * .1, -.3 + p * .16, -.62 + p * .1, -.88 + p * 1.62, .02 - p * .1, .06 - p * .34);
      if (f.power > .9) want.x += Math.sin(clock * 47) * .0022;
      rate = 13;
    } else if (phase === 'flying') {
      // 채찍질: 앞으로 확 휘두르고, 줄이 풀리는 동안 앞으로 뻗은 채 멈춘다
      if (f.t < .15) { pose(.2, -.19, -.8, -1.5, .1, .08); rate = 27; }
      else { pose(.27, -.3, -.72, -1.24, -.02, 0); rate = 7; }
    } else if (phase === 'waiting') pose(.31, -.33, -.63, -1.06, -.13, -.07);
    else if (phase === 'bite') { pose(.3, -.32, -.64, -1.12, -.13, -.05); rate = 16; }
    else if (phase === 'reeling') {
      const load = f.tension, tired = f.mood === 'tired', up = holding ? .2 : -.04;
      pose(.25, -.285 + load * .02, -.6 + load * .03, -.92 + up + (f.mood === 'run' ? -.1 : 0) + (tired ? .1 : 0) + Math.max(0, f.dir || 0) * .14, -.05, .02 + (f.dir || 0) * (f.dir > 0 ? .4 : .2));
      const shiver = Math.max(0, load - .55) * .014 + (f.strain || 0) * .012;
      want.x += Math.sin(clock * 61) * shiver; want.y += Math.sin(clock * 53 + 1) * shiver;
      if (hooked < .3) { want.rx += .5 * (1 - hooked / .3); rate = 20; } // 챔질: 위로 확 채 올린다
      crank = holding && hooked > .16 ? 13 * (f.mood === 'run' ? .4 : tired ? 1.5 : 1 + (f.flow || 0) * .35) : f.mood === 'run' ? -7 * load : 0;
      grab = 1;
    } else if (phase === 'caught') { pose(.52, -.46, -.6, -.52, -.42, -.5); rate = 6; }
    else if (phase === 'lost') { pose(.3, -.3, -.62, -.74, .02, .1); rate = 8; }
    else pose(rest.x, rest.y, rest.z, rest.rx, rest.ry, rest.rz);
    if (ropeMode === 'back') { crank = 26; grab = 1; }
    const was = hand.rx;
    for (const k in want) hand[k] = toward(hand[k], want[k], rate, dt);

    // 몸을 돌리거나 걸으면 손이 조금 늦게 따라온다
    sway.x = toward(sway.x, clamp((yaw - sway.yaw) / dt * .012, -.09, .09), 10, dt);
    sway.y = toward(sway.y, clamp((pitch - sway.pitch) / dt * .012, -.06, .06), 10, dt);
    sway.yaw = yaw; sway.pitch = pitch;
    const step = walking ? 1 : 0, g = gear.group;
    g.position.set(hand.x + sway.x * .35 + Math.sin(clock * 4.25) * .009 * step, hand.y + Math.sin(clock * 1.4) * .0028 - Math.abs(Math.sin(clock * 4.25)) * .012 * step - sway.y * .2, hand.z);
    g.scale.setScalar(.88);
    g.rotation.set(hand.rx + sway.y * .8, hand.ry + sway.x, hand.rz + sway.x * .5 + Math.sin(clock * 1.1) * .004);
    // 세로 화면에서는 손이 화면 밖으로 나가지 않게 안쪽으로
    if (camera.aspect < 1) { g.position.x *= .5 + camera.aspect * .2; g.position.z -= .14; g.position.y -= .1; }

    crankSpeed = toward(crankSpeed, crank, 12, dt);
    crankTurn += crankSpeed * dt;
    gear.crank.rotation.x = -crankTurn;
    const paying = phase === 'flying' ? 46 : crankSpeed * 1.6;
    gear.spool.rotation.x -= paying * dt;
    // 왼손은 감을 때 릴 손잡이를 잡고, 평소에는 아래로 내려가 있다
    leftGrip = toward(leftGrip, grab, 9, dt);
    const a = crankTurn, l = gear.left, seat = gear.seat.position;
    l.visible = leftGrip > .04;
    l.position.set(-.104 - (1 - leftGrip) * .22, seat.y - .004 + Math.cos(a) * .062 * leftGrip - (1 - leftGrip) * .34, seat.z - Math.sin(a) * .062 * leftGrip - (1 - leftGrip) * .1);
    l.rotation.set(Math.sin(a) * .12, 0, (1 - leftGrip) * .5);
    return (hand.rx - was) / Math.max(dt, .001);
  }

  // 휘어짐은 용수철: 물고기 쪽으로 끌리고, 갑자기 놓이면 출렁인다
  function flexRod(s, dt, swing) {
    const f = s.fishing;
    let load = .05, shake = 0;
    if (phase === 'reeling') { load = .26 + f.tension * 1.05; shake = (f.mood === 'run' || f.mood === 'jump' ? .12 : f.mood === 'tired' ? .01 : .045) * (.4 + f.tension); }
    else if (phase === 'bite') { load = .5; shake = .1; }
    else if (phase === 'waiting') load = f.nibble > 0 ? .17 + Math.sin(clock * 40) * .05 : .06;
    else if (phase === 'caught') load = .12;
    let tx = 0, tz = load;
    if (ropeMode === 'out' && phase !== 'flying') {
      A.set(rope[(LINE - 1) * 3], rope[(LINE - 1) * 3 + 1], rope[(LINE - 1) * 3 + 2]).sub(tipAt).normalize().applyQuaternion(Q.setFromRotationMatrix(gear.group.matrixWorld).invert());
      const side = Math.hypot(A.x, A.z) || 1;
      tx = A.x / side * load; tz = A.z / side * load;
    }
    // 휘두르는 빠르기만큼 뒤로 눕는다
    tz += clamp(-swing * .075, -1.15, 1.15);
    tx += Math.sin(clock * 31) * shake; tz += Math.sin(clock * 37 + 2) * shake + flex.kick;
    flex.kick = toward(flex.kick, 0, 9, dt);
    for (let left = Math.min(dt, .1); left > 1e-5; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      flex.vx += ((tx - flex.x) * 300 - flex.vx * 16) * h; flex.vz += ((tz - flex.z) * 300 - flex.vz * 16) * h;
      flex.x = clamp(flex.x + flex.vx * h, -1.9, 1.9); flex.z = clamp(flex.z + flex.vz * h, -1.9, 1.9);
    }
    gear.flex.set(flex.x, flex.z);
    camera.updateMatrixWorld();
    Props.rodPoint(flex.x, flex.z, Props.ROD.y0 + Props.ROD.len, tipAt);
    tipAt.applyMatrix4(gear.group.matrixWorld);
  }

  // ---- 낚싯줄 ----
  // 점을 이은 밧줄. 끝이 묶여 있으면 찌나 물고기까지, 풀려 있으면 매달려 흔들린다
  function pull(dt, end, slack) {
    const last = (LINE - 1) * 3, seg = ropeLen / (LINE - 1);
    if (ropeFresh || Math.hypot(rope[0] - tipAt.x, rope[1] - tipAt.y, rope[2] - tipAt.z) > 4) {
      for (let i = 0; i < LINE; i++) { const k = i / (LINE - 1), j = i * 3; rope[j] = ropeWas[j] = end ? tipAt.x + (end.x - tipAt.x) * k : tipAt.x; rope[j + 1] = ropeWas[j + 1] = end ? tipAt.y + (end.y - tipAt.y) * k : tipAt.y - ropeLen * k; rope[j + 2] = ropeWas[j + 2] = end ? tipAt.z + (end.z - tipAt.z) * k : tipAt.z; }
      ropeFresh = false;
    }
    const n = Math.max(1, Math.min(8, Math.round(dt * 90))), h = dt / n;
    for (let step = 0; step < n; step++) {
      for (let j = 3; j <= last; j += 3) {
        const drag = end ? .968 : .985;
        for (let a = 0; a < 3; a++) { const v = (rope[j + a] - ropeWas[j + a]) * drag; ropeWas[j + a] = rope[j + a]; rope[j + a] += v; }
        rope[j + 1] -= 9.8 * h * h;
      }
      for (let it = 0; it < (end ? 9 : 14); it++) {
        rope[0] = tipAt.x; rope[1] = tipAt.y; rope[2] = tipAt.z;
        if (end) { rope[last] = end.x; rope[last + 1] = end.y; rope[last + 2] = end.z; }
        for (let j = 0; j < last; j += 3) {
          const dx = rope[j + 3] - rope[j], dy = rope[j + 4] - rope[j + 1], dz = rope[j + 5] - rope[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          const far = (d - seg) / d, a = j === 0 ? 0 : j + 3 === last && !end ? .9 : .5, b = j === 0 ? 1 : j + 3 === last && !end ? .1 : .5;
          rope[j] += dx * far * a; rope[j + 1] += dy * far * a; rope[j + 2] += dz * far * a;
          rope[j + 3] -= dx * far * b; rope[j + 4] -= dy * far * b; rope[j + 5] -= dz * far * b;
        }
      }
    }
    if (end) { rope[last] = end.x; rope[last + 1] = end.y; rope[last + 2] = end.z; }
    // 팽팽하면 곧게 편다. 늘어지면 물 위에 눕는다
    const taut = end ? clamp(1 - slack * 30, 0, 1) : 0;
    for (let i = 1; i < LINE - 1; i++) {
      const j = i * 3, k = i / (LINE - 1);
      if (taut > 0) for (let a = 0; a < 3; a++) { const v = rope[a] + (rope[last + a] - rope[a]) * k; rope[j + a] += (v - rope[j + a]) * taut * .5; }
      const floor = rope[j + 2] < -1.8 ? surface(rope[j], rope[j + 2]) + .015 : LAND + .02;
      if (rope[j + 1] < floor) { rope[j + 1] = floor; ropeWas[j + 1] = floor; }
    }
  }

  function layLine() {
    // 릴에서 나와 고리를 하나씩 지나 끝으로
    const g = Props.ROD.guides, m = gear.group.matrixWorld;
    let n = 0;
    const put = v => { laid[n * 3] = v.x; laid[n * 3 + 1] = v.y; laid[n * 3 + 2] = v.z; n++; };
    put(A.set(0, Props.ROD.reel[1] + .03, Props.ROD.reel[2] + .034).applyMatrix4(m));
    for (let i = 0; i < g.length - 1; i++) {
      Props.rodPoint(flex.x, flex.z, g[i], A);
      Props.rodPoint(flex.x, flex.z, g[i] + .02, B);
      // 고리는 대의 위쪽에 달려 있다
      B.sub(A).normalize(); C.set(0, 0, 1).addScaledVector(B, -B.z).normalize();
      put(A.addScaledVector(C, .032 - i * .0032).applyMatrix4(m));
    }
    // 계산한 점은 살짝 다듬어서 그린다. 꺾인 자리가 실처럼 둥글어진다
    for (let i = 0; i < LINE; i++) for (let a = 0, j = i * 3, k = (n + i) * 3; a < 3; a++) {
      const p = Math.max(0, i - 2) * 3 + a, q = Math.max(0, i - 1) * 3 + a, r = Math.min(LINE - 1, i + 1) * 3 + a, t = Math.min(LINE - 1, i + 2) * 3 + a;
      laid[k + a] = i === 0 || i === LINE - 1 ? rope[j + a] : (rope[p] + rope[q] * 2 + rope[j + a] * 2 + rope[r] * 2 + rope[t]) / 8;
    }
    line.material.color.setRGB(.96, .97, .98).multiplyScalar(.3 + dayLight * .7);
    line.userData.lay(laid, n + LINE, camera.position, 2 * Math.tan(camera.fov * PI / 360) / Math.max(300, window.innerHeight));
  }

  // ---- 내 찌와 물고기 ----
  const fishLength = fish => (fish && fish.cm ? clamp(.52 + fish.cm / 100 * .95, .55, 3) : .55);
  const artOf = fish => { const k = fish && Object.values(DATA.fish).flat().find(k => k.name === fish.name); return k && DATA.paint(k.art, fish.mut); };
  // 물고기 몸은 한 번만 만든다. 기다리는 동안 물속에 아주 작게 미리 그려 두고, 물 때와 들어 올릴 때 그대로 쓴다. 그래야 그 순간에 멈칫하지 않는다
  let spare = null;
  const tagOf = fish => fish && [fish.name, fish.mut || '', fish.shiny ? 1 : 0].join();
  function keepBody(tag, g) {
    if (spare) Props.dispose(spare.g);
    spare = { tag, g };
  }
  function ready(fish) {
    const art = artOf(fish), tag = tagOf(fish);
    if (spare && spare.tag === tag) return;
    if (art && (Breed.BODY[art.shape] || (art.form || {}).pat)) later(.25, () => { Breed.skin(art); });
    later(.4, () => {
      if (phase !== 'waiting' || (spare && spare.tag === tag)) return;
      const g = modelOf(fish, .002);
      g.position.set(target.x, -.4, target.z);
      g.traverse(o => { o.frustumCulled = false; });
      scene.add(g);
      keepBody(tag, g);
    });
  }
  function modelOf(fish, length) {
    const art = artOf(fish);
    if (spare && spare.tag === tagOf(fish)) {
      const { g } = spare, u = g.userData.skin;
      spare = null;
      g.scale.setScalar(art ? length : length * .8);
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
      g.traverse(o => { o.frustumCulled = true; });
      if (u) { u.uSwim.value = 1; u.uPhase.value = u.uBend.value = 0; u.uRim.value.setScalar(0); }
      return g;
    }
    if (art) return Props.fish3d(art, length, fish.shiny);
    const junk = fish && DATA.junk.find(j => j.name === fish.name);
    return Props.junk3d(junk ? junk.shape : 'boot', length * .8);
  }
  function wag(g, phase, amount, bend) {
    const u = g.userData.skin;
    if (!u) return;
    u.uPhase.value = phase; u.uSwim.value = amount * g.userData.wag; u.uBend.value = bend || 0;
  }

  // 바늘에 걸린 고기. 싸움이 끝날 때까지 줄 끝에 있다
  function hookFish(fish) {
    if (foe) Props.dispose(foe.g);
    const len = fishLength(fish) * 1.25, g = modelOf(fish, len), b = bobber.position, c = camera.position; // 멀리서도 몸짓이 읽히게 조금 크게
    g.rotation.order = 'YZX';
    scene.add(g);
    const dx = target.x - c.x, dz = target.z - c.z, d = Math.hypot(dx, dz) || 1;
    foe = { g, len, tag: tagOf(fish), junk: !artOf(fish), x: b.x, y: -.3, z: b.z, yaw: 0, roll: 0, pitch: 0, lat: 0, v: 0, y: -.3, tilt: Math.random() < .5 ? -1 : 1, speed: 0, ph: 0, spray: 0, was: 0, dx: dx / d, dz: dz / d, nx: c.x + dx * .1, nz: Math.min(-5.3, c.z - 2.6) };
  }

  function fight(f, dt) {
    if (!foe) hookFish(f.fish);
    const o = foe, run = f.mood === 'run', tired = f.mood === 'tired', air = f.mood === 'jump' && f.jumpT >= 0, warn = f.mood === 'jump' && f.jumpT < 0;
    const k = clamp(f.dist / (f.start || hookDist), 0, 1.5), room = .35 + k * .65, dir = f.dir || 0;
    // 옆으로 내달린 만큼은 천천히 되돌아온다
    const lat = run ? dir * 5.2 * room : o.junk || tired ? 0 : Math.sin(clock * .8) * 1.1 * room;
    o.v = toward(o.v, clamp((lat - o.lat) * 2.2, -5.5, 5.5), run ? 7 : 2.4, dt);
    o.lat += o.v * dt;
    let tx = o.nx + (target.x - o.nx) * k - o.dz * o.lat, tz = o.nz + (target.z - o.nz) * k + o.dx * o.lat;
    tz = Math.min(-4.9, Math.max(cfg.farBank ? -34 : -44, tz));
    ({ x: tx, z: tz } = Controls.shove({ x: tx, z: tz }, .9)); // 발판 밑으로 들어가지 않게
    const px = o.x, pz = o.z;
    o.x = toward(o.x, tx, 7, dt); o.z = toward(o.z, tz, 7, dt);
    const vx = (o.x - px) / dt, vz = (o.z - pz) / dt;
    o.speed = toward(o.speed, Math.hypot(vx, vz), 8, dt);
    const top = surface(o.x, o.z), deep = o.junk ? .12 : run ? .1 + o.len * .03 : .26 + o.len * .1;
    let y = top - deep, pitch = 0, roll = 0, amount = run ? 1.7 : .9, beat = run ? 21 : 9;
    if (warn) { const u = 1 + f.jumpT / .35; y = top - deep - .3 * Math.sin(u * PI) + .16 * u; pitch = .5 * u; beat = 26; amount = 1.8; }
    if (air) {
      // 물 위로 솟아 머리를 흔들고 떨어진다
      const u = clamp(f.jumpT / (Fishing.AIR || .6), 0, 1), high = .85 + Math.min(1.1, o.len * .5);
      y = top - .1 + 4 * high * u * (1 - u);
      pitch = 1.15 * (1 - 2 * u); roll = Math.sin(clock * 30) * .55; amount = 2.4; beat = 30;
    }
    if (tired) { y = top + .03 + o.len * .012; roll = 1.42 * o.tilt; amount = .22; beat = 3.4; } // 배를 보이며 끌려온다
    o.y = air ? y : toward(o.y, y, warn ? 14 : 8, dt);
    // 머리: 달릴 때는 달리는 쪽, 버틸 때는 끌려오면서 도리질
    const lead = Math.atan2(-(tipAt.z - o.z), tipAt.x - o.x), away = Math.atan2(-vz, vx);
    // 곧장 마주 보면 몸이 안 보인다: 버틸 때는 비스듬히 몸을 틀고 도리질한다
    if (run && dir) o.tilt = -dir;
    let face = run && o.speed > .5 ? away : lead + o.tilt * (tired ? .95 : .85) + (tired || o.junk ? 0 : Math.sin(clock * 6.5) * .45 * (.3 + f.tension));
    if (air) face = (Math.cos(lead) < 0 ? PI : 0) + Math.sin(clock * 24) * .3; // 옆모습이 다 보이게 뛴다
    const turn = Math.atan2(Math.sin(face - o.yaw), Math.cos(face - o.yaw));
    o.yaw += turn * (1 - Math.exp(-(run ? 9 : 5) * dt));
    o.roll = toward(o.roll, roll, tired ? 3 : 18, dt); o.pitch = toward(o.pitch, pitch, 16, dt);
    o.ph -= beat * dt;
    o.g.position.set(o.x, o.y, o.z);
    o.g.rotation.set(o.junk ? clock * .7 : o.roll, o.yaw, o.pitch);
    wag(o.g, o.ph, amount, clamp(turn * .8, -.7, .7));
    if (o.g.userData.skin) o.g.userData.skin.uRim.value.setScalar((air ? .55 : .28) * dayLight + .1);
    const reach = o.len * .46;
    mouth.set(o.x + Math.cos(o.yaw) * Math.cos(o.pitch) * reach, o.y + Math.sin(o.pitch) * reach, o.z - Math.sin(o.yaw) * Math.cos(o.pitch) * reach);

    // 물살과 물보라
    const force = air ? 0 : clamp(o.speed / 2.6, 0, 1.25) * (run ? 1.2 : .7) + (warn ? .5 : 0);
    trail.update(dt, o.x, o.z, force > .12 ? force : 0);
    if (o.was !== (air ? 1 : 0)) { // 뛰어오를 때와 떨어질 때
      o.was = air ? 1 : 0;
      splash(o.x, o.z, .75 + o.len * .35);
      if (o.len > 1.2) column(o.x, o.z, .45 + o.len * .22);
      if (!air) shake = Math.max(shake, .22);
    }
    if ((o.spray -= dt * (run ? 13 : warn ? 18 : tired ? 1.6 : 2.6) * (.5 + f.tension * .8)) <= 0) {
      o.spray = 1;
      if (run) { spray(mouth.x, top + .04, mouth.z, 7, 1.7 + o.len * .6, .8 + o.len * .3, .045); if (Math.random() < .4) water.ripple(o.x, o.z, .5); }
      else if (air) spray(o.x, o.y, o.z, 6, .5, .7, .04);
      else { spray(mouth.x, top + .03, mouth.z, tired ? 3 : 5, 1.1, .5, .035); water.ripple(mouth.x, mouth.z, warn ? .9 : .42); if (Math.random() < .5) ring(mouth.x, mouth.z, .32 + o.len * .12); }
    }
  }

  // 기다릴 때 찌를 살피는 그림자. 물고기가 클수록 크다
  function stalk(f, dt) {
    const o = lurker, waiting = phase === 'waiting' || phase === 'bite', fighting = phase === 'reeling' && foe && !foe.junk;
    if (fighting) { o.x = foe.x; o.z = foe.z; o.yaw = foe.yaw; o.len = foe.len; o.ph = foe.ph; o.seen = toward(o.seen, foe.y > .1 ? .35 : f.mood === 'tired' ? 0 : 1, 10, dt); }
    else if (waiting) {
      const size = f.fish ? (f.fish.junk ? .32 : fishLength(f.fish)) : .75;
      if (o.of !== f.fish || o.wait > f.t) { // 새 고기: 먼 데서 나타난다
        const a = 2.4 + Math.random() * 1.6;
        Object.assign(o, { of: f.fish, len: size, at: a, x: target.x + Math.cos(a) * 5, z: target.z - Math.abs(Math.sin(a)) * 5, seen: 0, flee: 0, side: Math.random() < .5 ? -1 : 1 });
      }
      o.wait = f.t;
      const left = f.wait - f.t, near = clamp(f.near === undefined ? f.t / f.wait : f.near, 0, 1);
      let r = 4.3 - 3.2 * Math.pow(near, .8), rate = 1.7;
      o.at += dt * o.side * (.35 + near * .6);
      if (f.nibble > 0) { r = o.len * .42 + .08 + Math.abs(Math.sin(clock * 9)) * .2; rate = 8; }  // 톡 건드린다
      else if (phase === 'bite') { r = o.len * .3; rate = 13; }
      else if (left < .45) { r = 1.5 + o.len * .4; rate = 3; } // 덮치기 직전 한 발 물러선다
      const x = target.x + Math.cos(o.at) * r, z = Math.min(-5, target.z + Math.sin(o.at) * r * .8), px = o.x, pz = o.z;
      o.x = toward(o.x, x, rate, dt); o.z = toward(o.z, z, rate, dt);
      const close = r < 1.8 ? 1 : 0, vx = o.x - px, vz = o.z - pz, face = close ? Math.atan2(-(target.z - o.z), target.x - o.x) : Math.atan2(-vz, vx);
      o.yaw += Math.atan2(Math.sin(face - o.yaw), Math.cos(face - o.yaw)) * (1 - Math.exp(-6 * dt));
      o.seen = toward(o.seen, .35 + near * .65, 2.4, dt);
      o.ph -= dt * (5 + Math.hypot(vx, vz) / dt * 3.2);
    } else {
      // 놀라서 달아난다
      if (o.seen > .02) { o.x += Math.cos(o.yaw) * dt * 6; o.z -= Math.sin(o.yaw) * dt * 6; o.ph -= dt * 24; o.seen = toward(o.seen, 0, 2.6, dt); }
      o.of = false; // null 은 '아직 모르는 고기'라서 구별한다
    }
    lay(o, 1);
  }

  function lay(o, k) {
    const m = o.mesh;
    m.visible = o.seen > .02 && o.z < -4.4;
    if (!m.visible) return;
    m.position.set(o.x, surface(o.x, o.z) + .03, o.z);
    m.rotation.y = o.yaw;
    m.scale.set(o.len, 1, o.len * .95);
    o.u.phase.value = o.ph;
    o.u.dark.value = (.2 + k * .34) * o.seen * (.35 + dayLight * .65);
  }

  function placeBobber(s, dt) {
    const f = s.fishing, was = phase, b = bobber.position;
    phase = f ? f.phase : 'idle';
    const started = was !== phase;
    if (started) {
      hooked = 0;
      thrown = thrown && !['idle', 'charge', 'lost', 'caught'].includes(phase);
      if (phase === 'flying') { ropeFresh = false; released = false; }
      if (phase !== 'reeling' && foe && phase !== 'caught') { release(phase === 'lost'); }
      // 물에 있던 찌는 순식간에 사라지지 않고 감겨 돌아온다
      if (['waiting', 'bite', 'lost', 'reeling'].includes(was) && ['idle', 'lost'].includes(phase) && ropeMode === 'out') { ropeMode = 'back'; bobAt.back = 0; flightFrom.copy(b); }
      if (phase === 'charge') { ropeMode = 'hang'; ropeLen = .5; ropeFresh = ropeFresh || was === 'reeling'; }
      if (phase === 'flying' || phase === 'reeling' || phase === 'waiting') ropeMode = 'out';
      if (phase === 'idle' && was === 'caught') ropeMode = 'hang';
    }
    hooked += dt;
    marker.visible = phase === 'charge';
    if (phase === 'charge') {
      const a = aimAt = aim((5 + 17 * f.power) * ((s.rod && s.rod.cast) || 1)), full = f.power >= .92;
      marker.position.set(a.x, surface(a.x, a.z) + .06, a.z);
      marker.scale.setScalar((full ? 1 : .72) + Math.sin(clock * 8) * .04);
      marker.rotation.z = clock * .7;
      marker.material.color.set(full ? 0xffc34d : 0xfff2c8);
      marker.material.opacity = full ? 1 : .72;
    }
    const swing = moveHands(s, dt, s.walking);
    flexRod(s, dt, swing);

    let end = null, slack = 0, show = true, tiltX = 0, tiltZ = 0;
    const night = 1 - dayLight;
    if (ropeMode === 'loose') { show = false; }
    else if (phase === 'flying') {
      const T = Fishing.FLIGHT, k = clamp((f.t - .1) / (T - .1), 0, 1);
      if (k <= 0) { flightFrom.copy(tipAt); b.copy(tipAt); b.y -= .12; }
      else {
        if (!released) { released = true; flightFrom.copy(tipAt); }
        const from = flightFrom, high = 1.1 + f.power * 2.4;
        b.set(from.x + (target.x - from.x) * k, from.y * (1 - k) + 4 * high * k * (1 - k) * .75 + .05 * k, from.z + (target.z - from.z) * k);
        tiltX = 1.5 - k * 2.6;
      }
      end = b; slack = .05 * Math.sin(k * PI);
    } else if (phase === 'waiting' || phase === 'bite') {
      const top = surface(target.x, target.z);
      // 물 위에 뜬 힘과 물결. 톡톡이면 잠깐씩, 입질이면 쑥 끌려 들어간다
      const sink = phase === 'bite' ? -.62 + Math.sin(clock * 21) * .07 : f.nibble > 0 ? -.2 * Math.max(0, Math.sin(f.nibble * 27)) : 0;
      for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); bobAt.v += ((sink - bobAt.y) * (sink ? 420 : 95) - bobAt.v * (sink ? 26 : 4.6)) * h; bobAt.y += bobAt.v * h; }
      const drag = phase === 'bite' ? .35 : 0, lx = Math.cos(o2(lurker)) * drag, lz = -Math.sin(o2(lurker)) * drag;
      bobAt.tx = toward(bobAt.tx, lx, 8, dt); bobAt.tz = toward(bobAt.tz, lz, 8, dt);
      b.set(target.x + Math.sin(clock * .5) * .06 + bobAt.tx, top + .05 + bobAt.y, target.z + Math.cos(clock * .41) * .05 + bobAt.tz);
      const e = .7, a = cfg.water.amp;
      tiltX = (Water.wave(b.x, b.z + e, clock, a) - Water.wave(b.x, b.z - e, clock, a)) / e * .8 + Math.sin(clock * 1.7) * .05 + bobAt.tz * 1.6 - bobAt.v * .06;
      tiltZ = -(Water.wave(b.x + e, b.z, clock, a) - Water.wave(b.x - e, b.z, clock, a)) / e * .8 + Math.sin(clock * 1.3 + 1) * .05 - bobAt.tx * 1.6;
      end = b; slack = phase === 'bite' ? 0 : .012;
    } else if (phase === 'reeling') {
      fight(f, dt);
      // 찌는 물고기 조금 앞에서 줄을 따라 물을 가른다
      const gap = Math.min(.5, (1.5 + foe.len * .3) / Math.max(1, tipAt.distanceTo(mouth)));
      A.copy(mouth).lerp(tipAt, gap);
      const top = surface(A.x, A.z) + .05;
      b.set(toward(b.x, A.x, 16, dt), toward(b.y, Math.max(A.y, top), 16, dt), toward(b.z, A.z, 16, dt));
      tiltX = .6; tiltZ = clamp((tipAt.x - b.x) * -.12, -.9, .9);
      end = mouth; slack = Math.max(0, .34 - f.tension) * .035;
    } else if (phase === 'caught' && trophy && !trophy.huge) {
      show = false;
      end = trophy.hook; slack = .006;
      if (trophy.held) ropeMode = 'out';
    } else if (ropeMode === 'back') {
      bobAt.back += dt / .42;
      const k = ease(Math.min(1, bobAt.back));
      b.copy(flightFrom).lerp(A.set(tipAt.x, tipAt.y - .45, tipAt.z), k);
      b.y += Math.sin(k * PI) * .5;
      if (bobAt.back < .4 && Math.random() < dt * 30) spray(b.x, .05, b.z, 2, .8, .4, .03);
      tiltX = -.8; end = b; slack = .004;
      if (bobAt.back >= 1) { ropeMode = 'hang'; ropeLen = .45; end = null; for (let i = 0; i < LINE; i++) for (let a = 0; a < 3; a++) { const v = [tipAt.x, tipAt.y - .45 * i / (LINE - 1), tipAt.z][a]; rope[i * 3 + a] = ropeWas[i * 3 + a] = v; } }
    } else ropeLen = toward(ropeLen, .45, 6, dt);

    if (end) { const d = tipAt.distanceTo(end); ropeLen = d * (1 + slack); }
    pull(dt, end, slack);
    if (!end && ropeMode === 'hang') {
      const j = (LINE - 1) * 3, i = j - 9;
      b.set(rope[j], rope[j + 1], rope[j + 2]);
      tiltX = clamp((rope[j + 2] - rope[i + 2]) * -7, -1.2, 1.2); tiltZ = clamp((rope[j] - rope[i]) * 7, -1.2, 1.2);
    }
    bobber.visible = show && !s.showcase;
    line.visible = !s.showcase;
    const near = camera.position.distanceTo(b), inWaterNow = phase === 'waiting' || phase === 'bite';
    bobber.scale.setScalar(ropeMode === 'hang' ? .62 * grip.scale.x : phase === 'reeling' ? .62 + Math.max(0, near - 5) * .03 : .8 + Math.max(0, near - 4) * .085);
    bobber.rotation.set(toward(bobber.rotation.x, tiltX, 14, dt), 0, toward(bobber.rotation.z, tiltZ, 14, dt));
    bobberTop.emissiveIntensity = .22 + night * (inWaterNow ? 1.5 : .5); // 밤에는 전자찌처럼 끝이 빛난다
    alarm.visible = phase === 'bite';
    alarm.scale.setScalar((.62 + Math.sin(clock * 18) * .06) / Math.max(1, bobber.scale.x * .55));
    stalk(f || {}, dt);
    if (phase !== 'reeling') trail.update(dt, 0, 0, 0);
    if (!s.showcase) layLine();
  }
  const o2 = o => o.yaw + PI;

  // 줄 끝의 고기를 놓친다: 물속으로 사라진다
  function release(lost) {
    if (!foe) return;
    if (lost) { Object.assign(lurker, { x: foe.x, z: foe.z, yaw: foe.yaw + PI, len: foe.len, seen: foe.junk ? 0 : 1 }); splash(foe.x, foe.z, .7); }
    Props.dispose(foe.g);
    foe = null;
  }

  function event(name, f) {
    const b = bobber.position;
    if (name === 'cast') { target = aim(f.dist); thrown = true; if (trophy) putAway(); }
    else if (name === 'land') { splash(target.x, target.z, .9); b.set(target.x, 0, target.z); bobAt.y = -.45; bobAt.v = -1.5; ring(target.x, target.z, .6, .7); ready(f.fish); }
    else if (name === 'nibble') { splash(b.x, b.z, .16); ring(b.x, b.z, .34); }
    else if (name === 'bite') { splash(b.x, b.z, .75); ring(b.x, b.z, .9); shake = .2; flex.kick = .4; }
    else if (name === 'hook') { hookDist = Math.max(1, f.dist); splash(b.x, b.z, 1.05); shake = .32; }
    else if (name === 'run') { splash(b.x, b.z, .7); flex.kick = .35; }
    else if (name === 'surge') { splash(b.x, b.z, 1.2); column(b.x, b.z, .8); shake = .45; flex.kick = .5; flash.set('#5b86a8'); }
    else if (name === 'dodge') { shimmer(foe ? A.set(foe.x, .4, foe.z) : b, 16, '#9fe8ff', .9, 1.2); flex.kick = -.4; }
    else if (name === 'tired') { splash(b.x, b.z, .6); flex.kick = -.3; }
    else if (name === 'tease') { bobAt.v += 1.5; flex.kick = .32; water.ripple(b.x, b.z, .55); ring(b.x, b.z, .42); spray(b.x, .05, b.z, 5, 1, .5, .03); hand.rx += .07; }
    else if (name === 'spook' || name === 'early') { if (name === 'early') ready(f.fish); splash(b.x, b.z, name === 'early' ? .5 : .35); hand.rx += .1; Object.assign(lurker, { of: false, yaw: lurker.yaw + PI, x: lurker.x + Math.cos(lurker.yaw + PI) * 1.4, z: lurker.z - Math.sin(lurker.yaw + PI) * 1.4 }); }
    else if (name === 'snap') {
      splash(b.x, b.z, .8); shake = .55; flex.kick = -1.2;
      ropeMode = 'loose'; ropeLen = 2.4; ropeFresh = false;
      for (let i = 0; i < LINE; i++) { const k = i / (LINE - 1); for (let a = 0; a < 3; a++) { const v = rope[a] + (rope[(LINE - 1) * 3 + a] - rope[a]) * k * .22; rope[i * 3 + a] = v; ropeWas[i * 3 + a] = v + [0, -.03 * k, -.05 * k][a]; } }
    } else if (name === 'slip' || name === 'missed') { splash(b.x, b.z, .4); flex.kick = -.7; }
  }

  // ---- 큰 연출 ----
  // acts: 잠깐 나왔다가 스스로 치워지는 것들. step 이 false 를 돌려주면 끝난다
  let acts = [], gusts = [];
  function act(step, more) { acts.push(Object.assign({ t: 0, step }, more)); }
  const later = (wait, fn) => act(a => a.t < wait || fn());
  function runActs(dt) {
    const now = acts;
    acts = [];
    for (const a of now) { a.t += dt; if (a.step(a, dt)) acts.push(a); else if (a.g) Props.dispose(a.g); }
    for (const p of gusts) {
      if (p.t >= 1) continue;
      p.t += dt / p.time;
      const k = Math.min(1, p.t), s = p.mesh;
      s.visible = p.t < 1;
      s.position.set(p.x + p.vx * k, p.y + p.up * Math.sqrt(k) - p.up * .45 * k * k, p.z + p.vz * k);
      s.scale.setScalar(p.size * (.35 + Math.sqrt(k) * .9));
      s.material.opacity = Math.min(1, k * 9) * Math.pow(1 - k, 1.3) * p.thick;
      s.material.color.setRGB(.9, .96, 1).multiplyScalar(.3 + dayLight * .72);
    }
  }
  // 물안개 한 덩이
  function gust(x, y, z, size, up, thick = .5, out = size * .5) {
    const p = gusts.find(p => p.t >= 1);
    if (!p) return;
    const a = Math.random() * 7;
    Object.assign(p, { t: 0, x, y, z, size, up, thick, time: 1.3 + Math.sqrt(size) * .28, vx: Math.cos(a) * out, vz: Math.sin(a) * out });
    p.mesh.material.rotation = a;
  }
  // 집채만 한 것이 물을 가를 때. p 는 물기둥 높이의 절반쯤(m)
  function gush(x, z, p) {
    const n = quality === 'low' ? 50 : 150, away = Math.hypot(x - camera.position.x, z - camera.position.z), c = crowns.find(c => c.tall && c.t >= 1) || crowns[4];
    water.ripple(x, z, 1.4);
    Object.assign(c, { t: 0, power: p, x, z, slow: 1 / Math.sqrt(Math.max(1, p * .7)) });
    ring(x, z, p * 1.1, .7 / Math.sqrt(p)); ring(x, z, p * 2, .45 / Math.sqrt(p));
    WATER_DROP.setRGB(.88, .96, 1).multiplyScalar(.35 + dayLight * .65);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, h = p * (.3 + Math.random() * 2.3), v = Math.sqrt(19.6 * h), out = Math.sqrt(p) * (.4 + Math.random() * 1.5);
      drops.add(x + Math.cos(a) * p * .3, .1, z + Math.sin(a) * p * .3, Math.cos(a) * out, v, Math.sin(a) * out, WATER_DROP, (.05 + p * .055) * (.5 + Math.random()), 3.4, 9.8, .08, -.1);
    }
    for (let i = 0; i < (quality === 'low' ? 3 : 5); i++) gust(x + (Math.random() - .5) * p, p * .2, z + (Math.random() - .5) * p, p * (1.5 + Math.random()), p * (.6 + Math.random() * .9), .8);
    shake = Math.max(shake, clamp(p * 2.2 / (6 + away), 0, .8));
  }

  // 빛기둥. 위아래 끝이 사라지고 가장자리가 옅다
  function lightShaft(color, top, bottom, high) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, high, 40, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(color) }, power: { value: 0 }, time: { value: 0 }, down: { value: 0 }, soft: { value: 1.4 } },
      vertexShader: 'varying vec2 vUv; varying float vEdge; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vEdge = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 color; uniform float power, time, down, soft; varying vec2 vUv; varying float vEdge;
        void main() {
          float y = mix(vUv.y, 1.0 - vUv.y, down), fade = pow(1.0 - y, soft) * smoothstep(0.0, 0.03, y);
          float streak = 0.72 + 0.16 * sin(vUv.x * 113.0 + time * 1.7) + 0.12 * sin(vUv.x * 57.0 - time * 1.1), run = 0.88 + 0.12 * sin(vUv.y * 26.0 - time * 7.0);
          gl_FragColor = vec4(color * pow(vEdge, 1.6) * fade * streak * run * power, 1.0);
        }`
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }
  function pillar(x, z, color, high, wide, life) {
    const g = lightShaft(color, wide * .8, wide, high), u = g.material.uniforms;
    g.position.set(x, high / 2 - .1, z);
    scene.add(g);
    act(a => {
      const k = a.t / life;
      u.time.value = clock; u.power.value = Math.min(1, a.t * 5) * Math.pow(Math.max(0, 1 - k), 1.2) * (.55 + dayLight * .25);
      g.scale.set(.5 + Math.sqrt(Math.min(1, k * 3)) * .6, 1, .5 + Math.sqrt(Math.min(1, k * 3)) * .6);
      return k < 1;
    }, { g });
  }

  // 이 물에 들일 수 있는 크기와 가장 먼 곳
  const room = () => (cfg.cave ? { far: -29, len: 15 } : cfg.pond ? { far: -27, len: 17 } : cfg.farBank ? { far: -30, len: 21 } : { far: -74, len: 60 });
  // 진짜 크기대로 보이다가 24m 를 넘으면 천천히 커져서 60m 에서 멈춘다
  function hugeLength(cm) { const m = cm / 100; return Math.min(room().len, m <= 24 ? m : 24 + 7.8 * Math.log10(m / 24)); }
  // 보는 쪽 먼 물에서 바위·섬·발판과 안 겹치는 자리. turn 은 화면 가운데에서 비켜 설 만큼(라디안)
  function openWater(len, turn = 0) {
    const c = camera.position, tip = Controls.tip(), far = room().far, away = 9 + len * (camera.aspect < 1 ? 1.15 : .92) + Math.max(0, c.y - 3) * .9, look = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    let best = null;
    for (const a of [0, .3, -.3, .6, -.6, .95, -.95, 1.4, -1.4]) {
      const way = clamp(look, -1.25, 1.25) + turn + a, z = clamp(c.z - Math.cos(way) * away, far, -9 - len * .25), side = Math.max(6, coast(z) - len * .4), x = clamp(c.x - Math.sin(way) * away, -side, side);
      let bad = Math.abs(a) + Math.max(0, 5 + len * .5 - Math.hypot(x - c.x, z - c.z)) * .3 + Math.max(0, 4 + len * .3 - Math.hypot(x - tip.x, z - tip.z)) * .2;
      for (const [rx, rz, r] of rocky.concat(cfg.isle ? [cfg.isle] : [])) if (Math.abs(rz - z) < r + 2 + len * .1 && Math.abs(rx - x) < r + len * .42) bad += 1.2;
      if (!best || bad < best.bad) best = { x, z, bad };
    }
    return best;
  }

  // 거대한 몸이 물을 뚫고 솟아 옆으로 넘어가며 떨어진다. u 는 0~1
  const leapTime = len => 1.7 + len * .045;
  function leapAt(o, at, side) {
    const c = camera.position, right = Math.atan2(-(at.x - c.x), -(at.z - c.z));
    Object.assign(o, { at, side, right, u: 0, out: false, back: false, drip: 0, warn: .7, yaw: right + (side < 0 ? PI : 0) + side * .22 });
    o.g.visible = false;
  }
  function leapStep(o, dt) {
    const { g, len, at, side } = o, cos = Math.cos(o.right), sin = Math.sin(o.right), power = len * .1 + .5, along = v => [at.x + cos * v * side, at.z - sin * v * side];
    if (o.warn > 0) { // 솟기 전에 물이 끓어오른다
      o.warn -= dt;
      const [x, z] = along(-len * .3);
      if (Math.random() < dt * 26) { const r = Math.random() * len * .16, a = Math.random() * 7; spray(x + Math.cos(a) * r, .05, z + Math.sin(a) * r, 3, 1.5 + power * .5, .6, .05 + power * .03); ring(x + Math.cos(a) * r, z + Math.sin(a) * r, .6 + power * .5, .8); }
      return true;
    }
    o.u += dt / leapTime(len);
    const u = Math.min(1, o.u), rise = 4 * u * (1 - u), [x, z] = along((u - .5) * len * .72);
    g.visible = true;
    g.position.set(x, -len * .52 + rise * len * .86, z);
    g.rotation.set(Math.sin(u * PI) * .5 * side + Math.sin(u * 9) * .05, o.yaw, 1.2 - ease(u) * 2.25);
    wag(g, -clock * (3.2 + 30 / (len + 6)), .8, Math.sin(u * PI) * .22);
    if (g.userData.skin) g.userData.skin.uRim.value.setScalar(.16 + dayLight * .34);
    if (!o.out && u > .07) { o.out = true; const [a, b] = along(-len * .28); gush(a, b, power); later(.16, () => gush(a + power * .4, b, power * .6)); }
    if (!o.back && u > .8) { o.back = true; const [a, b] = along(len * .3); gush(a, b, power * 1.15); later(.2, () => gush(a - power * .7 * cos * side, b + power * .7 * sin * side, power * .85)); }
    // 몸에서 쏟아지는 물
    if (u > .1 && u < .85 && (o.drip += dt * (quality === 'low' ? 26 : 80)) > 1) {
      WATER_DROP.setRGB(.88, .96, 1).multiplyScalar(.35 + dayLight * .65);
      for (; o.drip > 1; o.drip--) { A.set(Math.random() - .5, -.06, (Math.random() - .5) * .12).applyMatrix4(g.matrixWorld); if (A.y > .2) drops.add(A.x, A.y, A.z, Math.random() - .5, -.5, Math.random() - .5, WATER_DROP, .04 + len * .006, 2.2, 9.8, .05, -.1); }
    }
    if (o.u >= 1) g.visible = false;
    return o.u < 1;
  }

  // ---- 바다 괴물 ----
  const LIFE = { kraken: 11, leviathan: 10, whale: 9, tornado: 11, ufo: 10.5 };
  const BEAST = {
    kraken() {
      const k = clamp(room().len / 34, .45, 1), at = openWater(26 * k), g = new THREE.Group(), art = artOf({ name: '크라켄' }) || { shape: 'octopus', back: '#6a1c2c', belly: '#e88a7a' }, low = quality === 'low';
      const head = Props.fish3d(art, 23 * k), legs = [];
      head.rotation.order = 'YXZ';
      // 이쪽을 노려보는 눈
      for (const e of [-1, 1]) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(.027, 18, 12), new THREE.MeshBasicMaterial({ color: '#ffc23c', fog: false })), slit = new THREE.Mesh(new THREE.SphereGeometry(.0125, 12, 8), new THREE.MeshBasicMaterial({ color: '#160406' })), lid = new THREE.Mesh(new THREE.SphereGeometry(.031, 18, 10, 0, PI * 2, 0, PI * .5), new THREE.MeshPhongMaterial({ color: '#5a1826', shininess: 60, specular: '#5a6a70' }));
        ball.position.set(.112, .078, e * .074);
        slit.position.set(.112, .1, e * .081); slit.scale.set(.55, .5, 1.5);
        lid.position.copy(ball.position); lid.rotation.set(e * .5, 0, -1.05);
        head.add(ball, slit, lid);
      }
      g.position.set(at.x, 0, at.z);
      g.add(head);
      const n = low ? 6 : 8, facing = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
      for (let i = 0; i < n; i++) {
        const a = .86 + i / (n - 1) * (PI * 2 - 1.72), body = Props.bendy('sucker', '#6a1c2c', '#e09080', { segs: low ? 22 : 34, sides: low ? 8 : 12, repeat: 7 });
        legs.push({ body, a: a + facing, high: k * (13 + (i * 5 % 4) * 1.7), r: k * (6.6 + (i % 2) * 1.3), at: i * 1.7, wet: 0, hit: i === 0 || i === n - 1 }); // 앞쪽 둘은 물을 내리친다
        g.add(body.group);
      }
      gush(at.x, at.z, 3.4 * k);
      return { g, step(t, dt, left) {
        const up = ease(clamp(t / 2, 0, 1)) * ease(clamp(left / 1.8, 0, 1));
        head.position.set(0, -13 * k + up * 13 * k + Math.sin(clock * 1.1) * .4 * k, 0);
        head.rotation.set(Math.sin(clock * .8) * .06 - .1, facing + PI / 2, PI / 2 + Math.sin(clock * .6) * .05);
        wag(head, -clock * 2, .8, 0);
        if (head.userData.skin) head.userData.skin.uRim.value.setScalar(.14 + dayLight * .55);
        for (const o of legs) {
          const mine = clamp((up - .04 * (o.at % 1)) * 1.05, 0, 1), slam = o.hit ? Math.pow(Math.max(0, Math.sin((t - 3.4) * 1.5 + (o.at ? .7 : 0))), 3) * clamp((t - 3) * 2, 0, 1) * clamp(left - 2, 0, 1) : 0;
          const { spine, segs } = o.body, step = o.high / segs, sway = Math.sin(clock * 1.1 + o.at) * .22;
          let r = o.r, y = -o.high * (1 - mine) - 1.2 * k, a = o.a, bend = -.24;
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            spine[i * 3] = Math.sin(a) * r; spine[i * 3 + 1] = y; spine[i * 3 + 2] = Math.cos(a) * r;
            // 밖으로 벌어졌다가 끝에서 말린다. 내리칠 때는 바깥으로 눕는다
            bend = -.24 + u * .55 + Math.sin(clock * 1.5 + o.at - u * 4.2) * .34 * u + slam * u * 2.1 + (1 - slam) * Math.pow(Math.max(0, u - .5) * 2, 2) * (2.4 + Math.sin(clock * 1.3 + o.at) * .9);
            r += Math.sin(bend) * step; y += Math.cos(bend) * step; a += sway * u * .06;
          }
          A.set(-Math.sin(o.a), 0, -Math.cos(o.a));
          o.body.lay(u => k * (1.12 * Math.pow(1 - u, .8) + .07), A, .86);
          const tip = segs * 3, down = spine[tip + 1] < 1.2 && slam > .5;
          if (down && !o.wet) { gush(at.x + spine[tip], at.z + spine[tip + 2], 2.3 * k); o.wet = 1; } else if (!down && slam < .2) o.wet = 0;
          if (Math.random() < dt * 2.4) { const x = at.x + Math.sin(o.a) * o.r, z = at.z + Math.cos(o.a) * o.r; ring(x, z, 1.5 * k, .8); spray(x, .1, z, 5, 2, 1, .08); }
        }
        if (left < 1.2 && !g.userData.gone) { g.userData.gone = 1; gush(at.x, at.z, 3 * k); }
      } };
    },
    leviathan() {
      const k = clamp(room().len / 48, .38, 1), at = openWater(40 * k), low = quality === 'low', side = Math.random() < .5 ? -1 : 1, right = Math.atan2(-(at.x - camera.position.x), -(at.z - camera.position.z));
      const crest = u => k * 2 * Math.pow(Math.sin(Math.min(1, u * 1.03) * PI), .6) * (u < .05 ? u / .05 : 1), body = Props.bendy('scale', '#175060', '#a8d8c8', { segs: low ? 46 : 84, sides: low ? 10 : 16, repeat: 24, crest, crestColor: '#2f9aa0' });
      const g = new THREE.Group(), skull = seaHead(k);
      g.add(body.group, skull);
      // 지나갈 길: 큰 활 하나와 작은 활 하나. 길이로 다시 나눠 두고 몸이 그 위를 미끄러진다
      const way = [], N = 260;
      for (let i = 0; i <= N; i++) { const p = i / N, x = -34 + p * 74, y = x < -20 ? -4 - (-20 - x) * .6 : x < 13 ? Math.sin((x + 20) / 33 * PI) * 15.5 - 4 : x < 31 ? Math.sin((x - 13) / 18 * PI) * 8 - 4 : -4 - (x - 31) * .9; way.push([x * k, y * k, 0]); }
      for (let i = 1; i <= N; i++) way[i][2] = way[i - 1][2] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
      const all = way[N][2], long = 60 * k, spot = (d, v) => { let i = 0, j = N; while (j - i > 1) { const m = (i + j) >> 1; if (way[m][2] < d) i = m; else j = m; } const t = (d - way[i][2]) / Math.max(1e-6, way[j][2] - way[i][2]); return v.set(way[i][0] + (way[j][0] - way[i][0]) * t, way[i][1] + (way[j][1] - way[i][1]) * t, Math.sin(d * .11 / k) * 1.6 * k); };
      g.position.set(at.x, 0, at.z);
      g.rotation.y = right + (side < 0 ? PI : 0);
      let was = -9;
      const thick = u => k * (u < .1 ? 1.15 + u * 5 : 1.65 * Math.pow(1 - (u - .1) / .9, .62) + .05), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), V = new THREE.Vector3();
      return { g, step(t, dt, left) {
        const head = t / LIFE.leviathan * (all + long);
        for (let i = 0; i <= body.segs; i++) { spot(clamp(head - i / body.segs * long, 0, all - .01), P); P.toArray(body.spine, i * 3); }
        body.group.visible = head > 1;
        body.lay(thick, up.set(-.5, 1, 0));
        // 머리는 몸 앞에 붙어 가는 쪽을 본다
        spot(clamp(head, 0, all - .02), P); spot(clamp(head - 2 * k, 0, all - .03), V);
        const face = Math.atan2(P.y - V.y, P.x - V.x);
        skull.position.copy(P); skull.rotation.set(0, 0, face); skull.visible = head < all - 1;
        skull.userData.jaw.rotation.z = -.16 - Math.max(0, Math.sin(clock * 1.7)) * .32;
        // 몸이 물을 가르는 곳마다 물보라
        for (const [x, big] of [[-17.4, 1], [10.4, 1], [15.6, .7], [28.4, .7]]) {
          V.set(x * k, 0, 0).applyAxisAngle(WORLD_UP, g.rotation.y);
          const near = way.reduce((b, w) => (Math.abs(w[0] - x * k) < Math.abs(b[0] - x * k) ? w : b))[2];
          if (was < near && head >= near) gush(at.x + V.x, at.z + V.z, 3.2 * k * big);
          else if (head > near && head - long < near && Math.random() < dt * 9) { const a = at.x + V.x, b = at.z + V.z; spray(a, .1, b, 8, 4 * k + 1, 2.2 * k + .5, .12); ring(a, b, 2.4 * k, .7); if (Math.random() < .4) gust(a, .5, b, 3.4 * k, 2 * k, .4); }
        }
        was = head;
      } };
    },
    whale() {
      const len = Math.min(room().len, 24), art = artOf({ name: '비행고래' }) || artOf({ name: '향유고래' }), g = Props.fish3d(art, len), side = Math.random() < .5 ? -1 : 1, o = { g, len };
      g.rotation.order = 'YZX';
      leapAt(o, openWater(len), side);
      let leaps = 1, rest = 0;
      return { g, step(t, dt) {
        if (rest > 0) { if ((rest -= dt) <= 0 && leaps++ < 2) leapAt(o, openWater(len, side * .3), -side); return; }
        if (o.u < 1 && !leapStep(o, dt)) rest = .9;
      } };
    },
    tornado() {
      const k = clamp(room().len / 34, .5, 1), at = openWater(36 * k), high = 30 * k, g = new THREE.Group(), side = Math.random() < .5 ? -1 : 1, low = quality === 'low', skins = [], puffs = [];
      for (let i = 0; i < (low ? 2 : 3); i++) {
        const geo = new THREE.CylinderGeometry(1, 1, 1, low ? 26 : 44, low ? 18 : 40, true), mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
          uniforms: { time: { value: 0 }, grow: { value: 0 }, high: { value: high }, wide: { value: k * (1.3 + i * .55) }, thick: { value: [1, .72, .4][i] }, spin: { value: [2.6, 2, 1.5][i] }, light: { value: new THREE.Color() }, haze: { value: new THREE.Color() } },
          vertexShader: `uniform float time, high, wide; varying vec2 vUv; varying float vEdge, vY;
            void main() {
              float y = position.y + 0.5, a = atan(position.z, position.x), r = wide * (0.75 + 5.2 * pow(y, 2.4) + 1.3 * pow(1.0 - y, 9.0)) * (1.0 + 0.05 * sin(a * 3.0 + y * 14.0 - time * 5.0));
              vec3 n = vec3(cos(a), 0.0, sin(a)), p = n * r;
              p.x += sin(y * 3.4 + time * 0.9) * wide * 1.7 * y; p.z += cos(y * 2.7 + time * 0.7) * wide * 1.2 * y; p.y = y * high;
              vUv = vec2(a / 6.28318, y); vY = y;
              vec4 v = modelViewMatrix * vec4(p, 1.0);
              vEdge = abs(dot(normalize(normalMatrix * n), normalize(-v.xyz)));
              gl_Position = projectionMatrix * v;
            }`,
          fragmentShader: `uniform float time, grow, thick, spin; uniform vec3 light, haze; varying vec2 vUv; varying float vEdge, vY;
            float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float n(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, w), b = mod(i.x + 1.0, w); return mix(mix(h(vec2(a, i.y)), h(vec2(b, i.y)), f.x), mix(h(vec2(a, i.y + 1.0)), h(vec2(b, i.y + 1.0)), f.x), f.y); }
            void main() {
              float x = vUv.x + vY * 1.6 - time * spin * 0.16, y = vY * 9.0 - time * 1.4;
              float m = n(vec2(x * 8.0, y), 8.0) * 0.55 + n(vec2(x * 20.0, y * 1.7), 20.0) * 0.45;
              float a = smoothstep(0.0, 0.42, vEdge) * mix(0.42, 1.0, smoothstep(0.3, 0.62, m)) * thick * smoothstep(1.0 - grow, 1.06 - grow, vY + 0.05) * smoothstep(1.0, 0.8, vY);
              vec3 c = mix(light * (0.3 + m * 0.95), haze, 0.06 + vY * 0.2);
              gl_FragColor = vec4(c, a);
            }`
        }), mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        mesh.renderOrder = 3;
        skins.push(mat);
        g.add(mesh);
      }
      // 꼭대기의 먹구름
      for (let i = 0; i < (low ? 7 : 13); i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ART.ash(), transparent: true, depthWrite: false, opacity: 0 }));
        s.userData = { a: i * 2.4, r: k * (1 + Math.sqrt(i) * 3.4), y: high * (.97 + (i % 3) * .03) };
        s.scale.set(k * 15, k * 9, 1); s.material.rotation = Math.sin(i) * .4;
        puffs.push(s); g.add(s);
      }
      scene.add(g);
      return { g, step(t, dt, left) {
        const on = ease(clamp(t / 1.8, 0, 1)) * ease(clamp(left / 1.6, 0, 1)), x = at.x + side * (t / LIFE.tornado - .5) * 20 * k, z = at.z + Math.sin(t * .9) * 2.2 * k;
        g.position.set(x, -.1, z);
        for (const m of skins) { m.uniforms.time.value = clock; m.uniforms.grow.value = on; m.uniforms.light.value.setRGB(.62, .72, .78).multiplyScalar(.28 + dayLight * .75); if (skyState) m.uniforms.haze.value.copy(skyState.horizon); }
        for (const s of puffs) { const u = s.userData, a = u.a + clock * .7; s.position.set(Math.cos(a) * u.r, u.y, Math.sin(a) * u.r); s.material.opacity = on * .85; s.material.color.setScalar(.22 + dayLight * .5); }
        if (on < .6) return;
        WATER_DROP.setRGB(.88, .96, 1).multiplyScalar(.35 + dayLight * .65);
        for (let i = 0; i < (low ? 2 : 6); i++) { // 밑동에서 돌며 튀는 물
          const a = Math.random() * 7, r = k * (1.4 + Math.random() * 2.2);
          drops.add(x + Math.cos(a) * r, .2, z + Math.sin(a) * r, -Math.sin(a) * 8 * k, 3 + Math.random() * 6, Math.cos(a) * 8 * k, WATER_DROP, .1 + Math.random() * .1, 1.5, 7, .3, -.1);
        }
        if (Math.random() < dt * 7) { gust(x, .4, z, k * (4 + Math.random() * 3), 2.4 * k, .5); ring(x, z, 3.4 * k, .9); }
        const away = Math.hypot(x - camera.position.x, z - camera.position.z);
        shake = Math.max(shake, clamp(5 / away, 0, .3));
      } };
    },
    ufo() {
      const k = clamp(room().len / 34, .55, 1), at = openWater(20 * k), g = new THREE.Group(), ship = new THREE.Group(), side = Math.random() < .5 ? -1 : 1, hover = 13.5 * k;
      const metal = new THREE.MeshPhongMaterial({ color: '#9aa6b2', shininess: 120, specular: '#dff0ff' }), dark = new THREE.MeshPhongMaterial({ color: '#4c5662', shininess: 60, specular: '#8898a8' });
      const lathe = (list, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), 48), m); ship.add(o); return o; };
      lathe([[0, -.95], [1.2, -.95], [1.5, -.8], [2.2, -.74]], dark);
      lathe([[2.2, -.74], [4.2, -.42], [5.5, -.08], [5.62, .06], [5.4, .2], [4, .62], [2.5, .98], [2, 1.06]], metal);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.05, 32, 14, 0, PI * 2, 0, PI / 2), new THREE.MeshPhongMaterial({ color: '#8fe8d8', emissive: '#2a7a70', transparent: true, opacity: .62, shininess: 160, specular: '#ffffff' }));
      dome.position.y = 1; dome.scale.y = .85; ship.add(dome);
      const bulbs = [], low = quality === 'low';
      for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); b.position.set(Math.cos(a) * 4.85, -.3, Math.sin(a) * 4.85); bulbs.push(b); ship.add(b); }
      const eye = new THREE.Mesh(new THREE.CircleGeometry(1.35, 32), new THREE.MeshBasicMaterial({ color: '#d8fff2', fog: false })); eye.rotation.x = PI / 2; eye.position.y = -.97; ship.add(eye);
      const beam = lightShaft('#8dffd8', 1.3 * k, 5 * k, hover - .6 * k), glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ART.puff(), color: '#8dffd8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      beam.material.uniforms.down.value = 1; beam.material.uniforms.soft.value = .45; beam.position.y = (hover - .6 * k) / 2; glow.rotation.x = -PI / 2; glow.scale.setScalar(17 * k); glow.position.y = .3; glow.renderOrder = 3;
      ship.scale.setScalar(k);
      g.add(ship, beam, glow);
      g.position.set(at.x, 0, at.z);
      // 빛기둥에 끌려 올라가는 물고기
      const kinds = (DATA.fish[place] || DATA.fish.lake).filter(f => f.rarity < 4), lifted = Array.from({ length: low ? 3 : 6 }, (_, i) => { const long = k * (1.3 + (i % 3) * .5), m = Props.fish3d(DATA.paint(kinds[i * 3 % kinds.length].art), long); m.visible = false; g.add(m); return { m, long, at: i * 1.13, a: i * 2.4 }; });
      return { g, step(t, dt, left) {
        const come = ease(clamp(t / 1.6, 0, 1)), leave = Math.pow(clamp((1.3 - left) / 1.3, 0, 1), 2), on = clamp((t - 1.9) * 2, 0, 1) * clamp((left - 1.5) * 2.5, 0, 1);
        ship.position.set(side * (1 - come) * 70 - side * leave * 90, hover + (1 - come) * 26 + leave * 60 + Math.sin(clock * 1.6) * .3, -(1 - come) * 40);
        ship.rotation.set(Math.sin(clock * 1.3) * .05, clock * 1.1, side * (1 - come) * .5 + Math.cos(clock * 1.1) * .05 - side * leave * .4);
        bulbs.forEach((b, i) => b.material.color.set(['#ffd76a', '#ff7a6a', '#7affc8'][(i + Math.floor(clock * 6)) % 3]).multiplyScalar(.8 + .3 * Math.sin(clock * 9 + i)));
        const u = beam.material.uniforms;
        u.time.value = clock; u.power.value = on * (.75 + .1 * Math.sin(clock * 13)) * (.8 + dayLight * .25); beam.visible = on > .01;
        glow.material.opacity = on * (.5 + Math.sin(clock * 5) * .08); glow.visible = on > .01;
        for (const o of lifted) {
          const p = (t - 2.2 - o.at) / 2.6;
          o.m.visible = p > 0 && p < 1 && on > .2;
          if (!o.m.visible) { if (p > 0 && !o.up) o.up = 1; continue; }
          if (!o.up) { o.up = 1; splash(at.x + Math.cos(o.a) * 2 * k, at.z + Math.sin(o.a) * 2 * k, 1.3); }
          const r = (1 - p) * 2.6 * k, a = o.a + p * 5;
          o.m.position.set(Math.cos(a) * r, p * p * (hover - 2 * k) + .2, Math.sin(a) * r); o.m.rotation.set(p * 4 + o.a, a, Math.sin(p * 9) * .8); o.m.scale.setScalar(o.long * Math.min(1, (1 - p) * 4)); wag(o.m, -clock * 16, 1.4, 0);
        }
        if (on > .3) { if (Math.random() < dt * 5) { ring(at.x, at.z, 3.4 * k, .8); water.ripple(at.x + Math.random() * 3 - 1.5, at.z + Math.random() * 3 - 1.5, 1); } if (Math.random() < dt * 40) shimmer(A.set(at.x, .6, at.z), 1, '#a8ffe4', 5 * k, 3.4, .16, 1.6); }
      } };
    }
  };
  const WORLD_UP = new THREE.Vector3(0, 1, 0);
  // 바다뱀의 머리: +x 가 앞. 두개골, 턱, 뒤로 뻗은 뿔, 이빨, 빛나는 눈
  function seaHead(k) {
    const g = new THREE.Group(), jaw = new THREE.Group(), hide = new THREE.MeshPhongMaterial({ color: '#175060', shininess: 60, specular: '#5a8a90' }), pale = new THREE.MeshPhongMaterial({ color: '#a8d8c8', shininess: 40 }), bone = new THREE.MeshPhongMaterial({ color: '#e8e4cc', shininess: 70 }), fin = new THREE.MeshPhongMaterial({ color: '#2f9aa0', side: THREE.DoubleSide, flatShading: true });
    const put = (to, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
    // 옆에서 본 윤곽을 따라 고리를 이어 만든다: [앞뒤, 가운데 높이, 반높이, 반너비]
    const loft = (rows, m, to) => {
      const n = 18, at = [], index = [];
      rows.forEach(([x, y, h, w], i) => { for (let j = 0; j <= n; j++) { const a = j / n * PI * 2; at.push(x, y + Math.cos(a) * h, Math.sin(a) * w); if (i && j < n) { const p = (i - 1) * (n + 1) + j, q = p + n + 1; index.push(p, p + 1, q, p + 1, q + 1, q); } } });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setIndex(index); geo.computeVertexNormals();
      put(to, geo, m, 0, 0, 0);
    };
    loft([[-1.6, 0, 1.15, 1.15], [-.6, .15, 1.45, 1.55], [.4, .3, 1.35, 1.5], [1.4, .3, .95, 1.1], [2.6, .22, .62, .82], [3.6, .18, .55, .78], [4.3, .12, .4, .6], [4.6, .05, .02, .02]], hide, g);
    loft([[-.4, -.1, .5, 1.2], [.9, -.2, .36, 1], [2.4, -.16, .26, .72], [3.6, -.08, .22, .62], [4.1, 0, .02, .02]], pale, jaw);
    jaw.position.set(0, -.55, 0);
    for (const e of [-1, 1]) {
      const eye = put(g, new THREE.SphereGeometry(.3, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd85a', fog: false }), 1.05, .78, e * 1.02); eye.scale.set(1.15, .8, .6);
      put(g, new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#0a1412' }), 1.18, .78, e * 1.17).scale.set(.5, 1.5, .6);
      put(g, new THREE.ConeGeometry(.34, 1.5, 6), hide, .75, 1.25, e * .85, 0, 0, 1.15); // 눈두덩
      put(g, new THREE.ConeGeometry(.3, 3.2, 10), bone, -1.7, 1.75, e * .85, e * .25, 0, 1.05);
      put(g, new THREE.ConeGeometry(.2, 1.9, 8), bone, -1.5, .85, e * 1.45, e * .6, 0, 1.3);
      // 아가미 옆 지느러미
      const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0, .5, 0, -2.4, 1.5, e * 1.5, -1.9, .4, e * 1.8, 0, 0, 0, -1.9, .4, e * 1.8, -2.5, -.5, e * 1.6, 0, -.5, 0, -2.5, -.5, e * 1.6, -1.8, -1.3, e * 1], 3)); f.computeVertexNormals();
      put(g, f, fin, -.7, 0, e * 1.35);
      for (let i = 0; i < 6; i++) { put(g, new THREE.ConeGeometry(.1, .5, 6), bone, 1.7 + i * .48, -.32, e * (.86 - i * .07), PI); if (i < 5) put(jaw, new THREE.ConeGeometry(.09, .42, 6), bone, 1.5 + i * .5, .2, e * (.78 - i * .06)); }
    }
    g.add(jaw);
    g.scale.setScalar(k * 1.12);
    g.userData.jaw = jaw;
    return g;
  }

  // 모두에게 보이는 바다 괴물. 낚시터가 아니거나 모르는 이름이면 조용히 넘어간다
  function monster(kind) {
    if (!scene || !gear || !gear.group.visible || !BEAST[kind]) return false;
    // 한꺼번에 둘까지. 더 부르면 먼저 온 것을 서둘러 보낸다
    const now = acts.filter(a => a.beast);
    if (now.some(a => a.kind === kind && a.t < 2)) return false;
    if (now.length > 1) now[0].t = Math.max(now[0].t, now[0].life - 1.4);
    if (now.length > 3) return false;
    const o = BEAST[kind]();
    if (!o.g.parent) scene.add(o.g);
    act((a, dt) => { o.step(a.t, dt, a.life - a.t); return a.t < a.life; }, { g: o.g, beast: true, kind, life: LIFE[kind] });
    if (root.Sound) Sound.play('monster', kind);
    return true;
  }

  // ---- 잡은 순간 ----
  // 0 고물, 1 흔한 고기, 2 희귀·영웅, 3 전설·반짝이·괴물, 4 신화
  const tierOf = fish => (fish.junk || !artOf(fish) ? 0 : fish.rarity >= 6 ? 4 : fish.rarity >= 5 || fish.shiny || fish.mut || fish.grade >= 4 ? 3 : fish.rarity >= 3 ? 2 : 1);
  const HERO = [{ rise: .5, show: .75 }, { rise: .56, show: .9 }, { rise: .72, show: 1.25 }, { rise: 1.3, show: 2.1 }, { rise: 1.75, show: 2.8 }];
  const HUGE = 800, realCm = fish => clamp(Number(fish && fish.cm) || 40, .5, 1e8), colorOf = fish => (DATA.rarity[clamp(Math.round(fish.rarity) || 0, 0, DATA.rarity.length - 1)] || DATA.rarity[0]).color;

  // 물에서 솟아 눈앞에 온전히 보인다. 카드를 띄우기 좋은 때(초)를 돌려준다
  function caught(fish) {
    if (trophy) endTrophy();
    const tier = tierOf(fish), from = foe ? new THREE.Vector3(foe.x, -.2, foe.z) : bobber.position.clone();
    if (foe && foe.tag === tagOf(fish)) { keepBody(foe.tag, foe.g); foe = null; } // 줄 끝에 있던 그 몸을 그대로 들어 올린다
    release(false);
    trail.clear();
    const cm = realCm(fish), big = !fish.junk && cm > 105, color = colorOf(fish);
    if (tier === 4) myth(from, color);
    if (tier && cm > HUGE) return caughtHuge(fish, tier, cm, color, from);
    // 물고기 크기 차이가 느껴지되 화면을 넘지 않게
    const view = 2 * Math.tan(baseFov * PI / 360) * camera.aspect, far = big ? 2.35 : 1.02;
    const len = Math.min(big ? 1.35 + Math.min(1, (cm - 105) / 200) * 1.25 : .3 * Math.min(1, .4 + cm / 24) + .4 * Math.sqrt(cm / 105), view * far * (camera.aspect < 1 ? .74 : .5));
    const g = modelOf(fish, len);
    g.rotation.order = 'YZX';
    scene.add(g);
    trophy = { g, tier, fish, big, len, far, color, from, t: 0, sway: 0, hook: new THREE.Vector3().copy(from), held: false, out: 0, dust: 0, spin: Math.random() < .5 ? -1 : 1 };
    lurker.seen = 0;
    splash(from.x, from.z, 1 + tier * .2);
    if (tier >= 2) column(from.x, from.z, tier >= 3 ? 1.5 : 1.05);
    if (tier >= 1) shimmer(A.copy(from).setY(.4), [0, 10, 46, 110, 200][tier], tier === 3 && fish.shiny ? '#fff0b8' : color, 1.1 + tier * .3, 1.4 + tier * .8, .05 + tier * .012, 1.4 + tier * .4);
    if (tier >= 2) shake = Math.max(shake, .3);
    if (tier >= 3) flash.set(color).multiplyScalar(tier === 4 ? .75 : .5);
    return HERO[tier].show;
  }

  // 신화: 낚은 자리에서 빛기둥이 서고 물기둥이 둘레를 따라 차례로 솟는다
  function myth(from, color) {
    const { x, z } = from, n = quality === 'low' ? 4 : 7;
    pillar(x, z, color, 46, 2.6, 4.6);
    pillar(x, z, '#fff6dc', 46, .9, 3.4);
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + .4, r = 3.4 + (i % 2) * .8; later(.15 + i * .11, () => { column(x + Math.cos(a) * r, Math.min(-5.4, z + Math.sin(a) * r), 1.5); shake = Math.max(shake, .25); }); }
    for (let i = 0; i < 3; i++) later(.2 + i * .45, () => { ring(x, z, 2.6 + i * 1.7, .5); shimmer(A.set(x, .8, z), quality === 'low' ? 14 : 44, i % 2 ? '#fff0b8' : color, 4.5, 6, .13, 2.4); });
    later(1.5, () => { flash.set(color).multiplyScalar(.4); });
    shake = Math.max(shake, .6);
  }

  // 손에 들 수 없는 크기: 저 앞 물에서 진짜 크기로 솟았다가 떨어진다
  function caughtHuge(fish, tier, cm, color, from) {
    const len = hugeLength(cm), g = modelOf(fish, len);
    g.rotation.order = 'YZX';
    scene.add(g);
    trophy = { g, tier, fish, len, color, huge: true, t: 0, out: 0, rest: 0, side: Math.random() < .5 ? -1 : 1, hook: new THREE.Vector3().copy(from), held: false };
    leapAt(trophy, openWater(len), trophy.side);
    lurker.seen = 0;
    ropeMode = 'hang'; ropeFresh = true; ropeLen = .45;
    splash(from.x, from.z, 1.3);
    if (tier >= 3) flash.set(color).multiplyScalar(.5);
    return trophy.warn + leapTime(len) * .66;
  }
  function showHuge(o, dt, now, walking) {
    o.t += dt;
    if (now !== 'caught' || walking || o.t > 60) o.out = 1;
    if (o.out && o.warn > 0) return endTrophy();
    aura.intensity = 0;
    if (o.rest > 0) {
      burst.visible = false;
      if (o.out) return endTrophy();
      // 카드가 떠 있는 동안 비켜난 자리에서 가끔 다시 뛴다
      if ((o.rest -= dt) <= 0) leapAt(o, openWater(o.len, spot && camera.aspect >= 1 ? -Math.atan(spot.x * Math.tan(camera.fov * PI / 360) * camera.aspect) * .8 : 0), o.side = -o.side);
      return;
    }
    if (!leapStep(o, dt)) { o.rest = 2.6; if (o.out) return endTrophy(); }
    const p = o.g.position, lit = o.g.visible ? Math.sin(Math.min(1, o.u) * PI) : 0;
    burst.visible = o.tier >= 2 && lit > .05;
    if (!burst.visible) return;
    A.copy(p).sub(camera.position).normalize();
    const s = o.len * (o.tier === 4 ? 2.6 : o.tier === 3 ? 2 : 1.5);
    burst.position.copy(p).addScaledVector(A, o.len * .3); burst.position.y = Math.max(o.len * .1, burst.position.y);
    burst.quaternion.copy(camera.quaternion);
    burst.rotateZ(clock * .1);
    burst.scale.set(s, s, 1);
    burst.material.color.set(o.color).multiplyScalar(lit * (o.tier >= 3 ? .5 : .28) * (.45 + dayLight * .55));
    if (o.tier >= 3 && Math.random() < dt * 30) shimmer(p, 1, o.color, o.len * .5, 1, .1 + o.len * .008, 1.6);
  }

  const putAway = () => { if (trophy && !trophy.out) trophy.out = .001; };
  function endTrophy() {
    Props.dispose(trophy.g);
    trophy = null;
    cradle.visible = false;
    aura.intensity = 0; burst.visible = false;
    if (ropeMode === 'out' && phase === 'caught') { ropeMode = 'hang'; ropeFresh = true; ropeLen = .45; }
  }

  function showTrophy(dt, now, walking) {
    const o = trophy;
    if (!o) return;
    if (o.huge) return showHuge(o, dt, now, walking);
    const { rise, show } = HERO[o.tier], special = o.tier >= 3, godly = o.tier === 4;
    o.t += dt;
    if (now !== 'caught' || walking || o.t > (special ? 14 : 10)) putAway();
    if (o.out) o.out += dt / .28;
    if (o.out >= 1) return endTrophy();
    // 특별한 고기는 꼭대기에서 시간이 느려진 듯 머문다
    const u = Math.min(1, o.t / rise), k = special ? (u < .45 ? u / .45 * .5 : .5 + ease((u - .45) / .55) * .5) : ease(u);
    const beside = ease(clamp((o.t - show - .1) / .5, 0, 1)), wide = camera.aspect >= 1;
    // 카드가 뜨면 옆(세로 화면은 위)으로 비켜 준다
    const h = Math.tan(camera.fov * PI / 360) * o.far, at = spot || (wide ? { x: -.6, y: .06 } : { x: 0, y: .4 });
    const cx = (wide ? -.02 : 0) * (1 - beside) + at.x * beside, cy = (wide ? .06 : .2) * (1 - beside) + at.y * beside;
    const fit = Math.min(wide ? .88 : .7, h * camera.aspect * 2 * (wide ? .33 : .5) / (o.len * (o.g.userData.nose + .52))), small = 1 - beside * (1 - fit);
    camera.updateMatrixWorld();
    A.set(cx * h * camera.aspect, cy * h + (o.big ? h * .06 : 0), -o.far).applyMatrix4(camera.matrixWorld);
    const p = o.g.position;
    p.lerpVectors(o.from, A, k);
    p.y += Math.sin(k * PI) * (special ? 1.5 : .85) * (1 - k * .35);
    const settle = clamp((o.t - rise) / .5, 0, 1), swing = Math.exp(-(o.t - rise) * 1.6) * Math.sin((o.t - rise) * 9) * .3 * (o.t > rise ? 1 : 0);
    // 머리를 낚싯대 쪽(오른쪽)으로, 옆모습이 보이게. 특별하면 한 바퀴 천천히 돈다
    const turn = special ? o.spin * (1 - ease(u)) * PI * 2 + Math.sin(o.t * .55) * .5 * settle : (1 - k) * 1.5 * o.spin + Math.sin(o.t * .8) * .3 * settle;
    o.g.rotation.set(Math.sin(clock * 2.1) * .04 + (1 - k) * o.spin * .7, yaw + turn - (wide ? beside * .28 : 0), (1 - k) * 1.1 + swing + .05);
    const shrink = o.out ? 1 - ease(o.out) : 1;
    if (o.out) { p.y -= ease(o.out) * .55; }
    o.g.scale.setScalar(o.len * small * Math.max(.02, shrink));
    const flap = Math.exp(-o.t * .55) * .9 + (Math.sin(o.t * 1.7) > .86 ? .7 : .1);
    wag(o.g, clock * -(7 + flap * 11), flap, Math.sin(clock * 1.3) * .12);
    const skin = o.g.userData.skin;
    if (skin) skin.uRim.value.set(o.color).lerp(WHITE, o.tier < 2 ? .7 : .25).multiplyScalar([.2, .3, .6, .85, 1.1][o.tier] * (.45 + dayLight * .55));
    // 입에 걸린 줄
    A.set(o.g.userData.skin ? .485 : 0, o.g.userData.skin ? 0 : .3, 0).applyMatrix4(o.g.matrixWorld);
    o.hook.copy(A);
    o.held = true;

    // 손에 들 만한 크기면 아래에서 받쳐 든다
    const lift = o.big || o.out ? 0 : ease(clamp((o.t - rise * .85) / .3, 0, 1));
    cradle.visible = lift > .02;
    if (cradle.visible) {
      A.copy(p); A.y -= o.len * small * (o.g.userData.tall * .46) + .012; camera.worldToLocal(A);
      cradle.position.set(A.x - .03, A.y - (1 - lift) * .5, A.z + .01);
      cradle.rotation.set(.1, .15, swing * .5);
      cradle.scale.setScalar(wide ? 1 : .86);
    }

    // 빛
    const shine = (special ? 1 : [.4, .5, .7][o.tier]) * Math.min(1, o.t * 3) * shrink * (1 - beside * .45);
    aura.color.set(o.color).lerp(WHITE, .35);
    aura.intensity = shine * (1.25 + (1 - dayLight) * .5);
    aura.distance = 1 + o.len * 1.3;
    A.set(0, 0, .8).applyQuaternion(camera.quaternion);
    aura.position.copy(p).add(A); aura.position.y += .5;
    burst.visible = o.tier >= 2;
    if (burst.visible) {
      const s = o.far * (godly ? 3.3 : special ? 2.3 : 1.35) * (.5 + .5 * ease(u));
      burst.position.copy(p).addScaledVector(A, -.45);
      burst.quaternion.copy(camera.quaternion);
      burst.rotateZ(clock * (special ? .16 : .1));
      burst.scale.set(s, s, 1);
      burst.material.color.set(o.color).multiplyScalar(shine * (godly ? .8 : special ? .62 : .3) * (.4 + dayLight * .6) * k);
    }
    if (special) sky.wash.set(o.color).multiplyScalar((.32 - dayLight * .2) * Math.min(1, o.t) * shrink * (1 - beside * .5));
    if ((o.dust += dt * [0, 3, 14, 34, 70][o.tier] * (1 - beside * .6)) > 1 && !o.out) {
      const n = Math.floor(o.dust);
      o.dust -= n;
      shimmer(p, n, o.fish.shiny ? ['#fff2b0', '#b8f5ff', '#ffc4ee'][Math.floor(Math.random() * 3)] : o.color, o.len * .9 + .1, .32, .013 * o.far + .008, 1.3);
    }
    if (o.t < rise + 1.2 && Math.random() < dt * 34) { WATER_DROP.setRGB(.86, .95, 1).multiplyScalar(.35 + dayLight * .65); drops.add(p.x + (Math.random() - .5) * o.len * .7, p.y - o.len * .1, p.z, 0, -.2, 0, WATER_DROP, .012 * o.far, 1, 6, 0, -.02); }
  }

  // 물 위로 저절로 뛰는 물고기
  function jump() {
    const kinds = DATA.fish[place], kind = kinds[Math.floor(Math.random() * Math.min(6, kinds.length))];
    const len = .45 + Math.random() * .5, mesh = Props.fish3d(kind.art, len);
    mesh.rotation.order = 'YZX';
    const x = Math.random() * 30 - 15, z = -11 - Math.random() * 16, d = Math.random() < .5 ? -1.5 : 1.5;
    scene.add(mesh);
    splash(x, z, .55);
    leapers.push({ mesh, from: new THREE.Vector3(x, -.3, z), to: new THREE.Vector3(x + d, -.35, z + Math.random() - .5), t: 0, time: .95, high: 1 + len * .5, side: d > 0 ? 0 : PI, len, done: () => splash(x + d, z, .5) });
  }

  // ---- 사람 ----
  const TOP = 1.86; // 모자 쓴 머리끝
  function setPeers(list) {
    const here = new Set(list.map(p => p.id));
    for (const [id, o] of peers) if (!here.has(id)) { removePeer(o); peers.delete(id); }
    for (const p of list) {
      let o = peers.get(p.id);
      const grown = p.level === '∞' ? 99 : Math.min(99, Number(p.level)), rod = DATA.rods.filter(r => !r.adminOnly && (r.lv || 1) <= grown).pop().id; // 낚싯대를 안 알려 준 사람은 레벨로 짐작한다
      if (o && o.scene !== scene) { removePeer(o); o = null; }
      const worn = p.look || [p.hat, rod].join('|');
      if (!o || o.worn !== worn) {
        // 모습을 보내 주지 않는 사람은 번호로 정한 차림에 모자만 따라 씌운다
        const look = (p.look && Look.decode(p.look)) || Look.random(parseInt(p.id.slice(-4), 36) || 1);
        if (!p.look && Look.hats.some(h => h.id === p.hat)) look.use.hat = p.hat;
        if (!look.use.rod) look.use.rod = rod;
        const dressed = Look.dress(look);
        if (o) { o.body.dress(dressed); o.worn = worn; }
        else {
          const body = People.make(dressed, { size: quality === 'low' ? 512 : 1024, shadow: quality !== 'low' });
          body.group.position.set(p.x, groundY(p.x, p.z), p.z);
          scene.add(body.group);
          if (quality === 'low') body.group.add(People.blob());
          o = { body, group: body.group, worn, seen: 1, poleSeen: 1, scene, label: '', tag: null, bubble: null, until: 0, emote: null, emoteUntil: 0, line: null, float: null, cast: 9, reel: 0, show: 0, prize: null, speed: 0, turn: p.yaw, tip: new THREE.Vector3(), goal: new THREE.Vector3(), at: new THREE.Vector3(), pose: { act: 'idle' } };
          peers.set(p.id, o);
        }
      }
      if (p.bob && !o.bob) { o.cast = 0; o.goal.set(p.bob[0], 0, p.bob[1]); }
      // 찌가 움직이면 감고 있는 것이다
      if (p.bob && o.bob && o.cast > 1.2 && Math.hypot(p.bob[0] - o.goal.x, p.bob[1] - o.goal.z) > .12) o.reel = clock + .9;
      if (p.bob) o.goal.set(p.bob[0], 0, p.bob[1]);
      Object.assign(o, { x: p.x, z: p.z, boat: p.boat, up: p.up || 0, size: clamp(Number(p.size) || 1, .1, 30), yaw: p.yaw, bob: p.bob, floatColor: (DATA.floats.find(f => f.id === p.float) || DATA.floats[0]).color });
      const label = p.nick + '|' + p.level;
      if (o.label !== label) {
        if (o.tag) Props.dispose(o.tag);
        o.label = label;
        o.tag = Props.tag(p.nick, p.level);
        o.tag.position.y = TOP + .3;
        o.group.add(o.tag);
      }
    }
  }

  function removePeer(o) {
    o.body.dispose();
    Props.dispose(o.group);
    if (o.line) Props.dispose(o.line);
    if (o.float) Props.dispose(o.float);
    if (o.prize) Props.dispose(o.prize);
    if (o.hull) Props.dispose(o.hull);
  }

  // 남이 탄 배. 내 배와 같은 모양이고 배마다 색이 다르다
  const HULLS = ['#3f6f8f', '#a8483a', '#5d6d45', '#e2a13c', '#6a5a8c', '#e9e4d6'];
  function rowPeer(o, dt) {
    const p = o.group.position, aboard = o.boat !== undefined;
    if (!aboard) { if (o.hull) { Props.dispose(o.hull); o.hull = null; } return false; }
    if (!o.hull) { o.hull = Props.skiff(HULLS[Math.abs(Math.round(o.x * 7)) % HULLS.length]); o.heading = o.boat; scene.add(o.hull); }
    o.heading += Math.atan2(Math.sin(o.boat - o.heading), Math.cos(o.boat - o.heading)) * Math.min(1, dt * 5);
    const x = p.x - Math.sin(o.heading) * .5, z = p.z - Math.cos(o.heading) * .5, gone = Math.hypot(o.x - p.x, o.z - p.z);
    settleBoat(o.hull, x, z, o.heading);
    o.seat = { x: x + Math.sin(o.heading) * .92, z: z + Math.cos(o.heading) * .92 }; // 뒤쪽 널에 앉는다
    if (gone > .15 && Math.random() < dt * 5) water.ripple(x + Math.sin(o.heading) * 1.9, z + Math.cos(o.heading) * 1.9, .35);
    return true;
  }

  function bubble(id, text) {
    const o = peers.get(id);
    if (!o) return;
    if (o.bubble) Props.dispose(o.bubble);
    o.bubble = Props.bubble(text);
    o.bubble.position.y = TOP + .5;
    o.group.add(o.bubble);
    o.until = clock + Math.min(14, 5 + text.length * .05);
  }

  function emote(id, face) {
    const o = peers.get(id);
    if (!o) return;
    if (o.emote) Props.dispose(o.emote);
    o.emote = Props.emoji(face);
    o.face = face;
    o.group.add(o.emote);
    o.emoteUntil = clock + 2.4;
  }

  // 옆 사람이 낚은 물고기: 물에서 튀어올라 머리 위로 들어 올린다
  function peerCatch(id, fish) {
    const o = peers.get(id), art = fish && artOf({ name: fish.fish, mut: fish.mut });
    if (!o || !art) return;
    if (o.prize) { Props.dispose(o.prize); o.prize = null; }
    const cm = realCm(fish), special = fish.rarity >= 5 || fish.shiny || !!fish.mut;
    if (cm > HUGE && acts.filter(a => a.huge).length < 2) { // 들 수 없는 크기는 먼 물에서 뛴다
      const len = hugeLength(cm), g = Props.fish3d(art, len, fish.shiny), leap = { g, len };
      g.rotation.order = 'YZX';
      scene.add(g);
      leapAt(leap, openWater(len, clamp((o.x - camera.position.x) * -.03, -.35, .35)), Math.random() < .5 ? -1 : 1);
      act((a, dt) => leapStep(leap, dt), { g, huge: true });
      if (fish.rarity >= 6) later(leap.warn, () => pillar(leap.at.x, leap.at.z, colorOf(fish), 60, 2 + len * .08, 4.5));
      return;
    }
    o.prize = Props.fish3d(art, clamp(.4 * Math.min(1, .4 + cm / 24) + cm / 100 * .75, .2, 1.9), fish.shiny);
    o.prize.rotation.order = 'YZX';
    if (o.prize.userData.skin) o.prize.userData.skin.uRim.value.setScalar(.16 + dayLight * .5); // 하늘을 등져도 무늬가 보이게
    scene.add(o.prize);
    o.show = clock;
    o.from = o.float ? o.float.position.clone() : new THREE.Vector3(o.goal.x || o.x, 0, o.goal.z || o.z - 5);
    if (!o.float && !o.bob) o.from.set(o.x - Math.sin(o.yaw) * 6, 0, Math.min(-5, o.z - Math.cos(o.yaw) * 6));
    splash(o.from.x, o.from.z, .9);
    if (special) column(o.from.x, o.from.z, 1);
    if (fish.rarity >= 6) pillar(o.from.x, o.from.z, colorOf(fish), 40, 1.8, 4);
    o.prizeColor = fish.mut ? DATA.mutOf(fish.mut).color : fish.rarity >= 3 || fish.shiny ? colorOf(fish) : null;
    o.prizeLast = special ? 5.5 : 3.6;
    if (o.prizeColor) shimmer(o.from, special ? 60 : 24, o.prizeColor, 1.2, 1.8);
  }

  let tall = EYE; // 지금 내 눈높이
  const bulk = s => clamp(Number(s.size) || 1, .1, 30);
  const groundY = (x, z) => (Controls.onDock({ x, z }) ? Controls.deck() : z < Controls.SHORE ? .06 : Controls.foot({ x, z }, LAND)); // 물 위를 걷는 관리자도 있다
  const floorY = (c, god) => (god.ghost ? Math.max(groundY(c.x, c.z), height(c.x, c.z)) : groundY(c.x, c.z)); // 유령은 언덕 위로도 오른다

  // 세상의 자리를 그 사람 몸 기준으로
  function toBody(o, v, out) {
    const p = o.group.position, s = o.group.scale.x, a = -o.group.rotation.y, x = (v.x - p.x) / s, z = (v.z - p.z) / s;
    return out.set(x * Math.cos(a) + z * Math.sin(a), (v.y - p.y) / s, -x * Math.sin(a) + z * Math.cos(a));
  }
  function posePeer(o, dt, row) {
    const s = o.pose, reeling = o.reel > clock, c = camera.position, near = Math.hypot(c.x - o.group.position.x, c.z - o.group.position.z);
    s.act = o.cast < .3 ? 'back' : o.cast < .62 ? 'fling' : o.prize ? 'show' : reeling ? 'reel' : o.bob ? 'wait' : row && o.speed > .5 ? 'row' : o.speed > .35 ? 'walk' : 'idle';
    s.speed = row ? 0 : o.speed;
    s.sit = !!row;
    s.strain = reeling ? .5 + .5 * Math.sin(clock * 2.3 + o.x) : 0;
    s.size = o.prize ? o.prize.scale.x : 0;
    // 눈길: 물고기나 찌를 보고, 할 일이 없으면 가까이 있는 나를 본다
    let see = null;
    if (o.prize) see = A.copy(o.prize.position);
    else if (o.bob && o.cast > .4) see = A.copy(o.float ? o.float.position : o.goal);
    else if (near < 5) see = A.set(c.x, c.y, c.z);
    s.at = see ? toBody(o, see, o.at) : null;
    if (s.at && s.at.z < -.4 && !o.prize) s.at = null; // 등 뒤는 돌아보지 않는다
    s.emote = o.emote ? o.face : null;
    s.emoteT = 2.4 - (o.emoteUntil - clock);
    // 화면 밖이거나 멀면 가끔만 움직인다
    o.skip = (o.skip || 0) + dt;
    const far = near / Math.max(1, o.big || 1);
    if (far > 34 && o.skip < .07) return;
    o.body.pose(Math.min(.12, o.skip), s);
    o.skip = 0;
    o.body.detail(far, quality === 'low' ? .55 : 1);
  }

  // 바로 옆 사람의 몸과 낚싯대는 비쳐 보이게. 이름표와 말풍선은 그대로 둔다
  function clearView(o, dt) {
    const c = camera.position, p = o.group.position, big = Math.max(1, Math.pow(o.big || 1, .6)), away = Math.hypot(p.x - c.x, p.z - c.z) / big;
    let body = 1, rod = 1;
    if (away < 6) {
      body = .05 + .95 * ease(clamp((away - .7) / .9, 0, 1));
      o.group.updateMatrixWorld();
      const r = o.body.rod;
      r.localToWorld(A.set(0, 0, 0)); r.localToWorld(B.set(0, Props.PEER_ROD, 0)).sub(A);
      const t = clamp(C.copy(c).sub(A).dot(B) / B.lengthSq(), 0, 1); // 낚싯대에서 내 눈에 가장 가까운 곳
      rod = Math.min(body, .05 + .95 * ease(clamp((A.addScaledVector(B, t).distanceTo(c) / big - .5) / 1.1, 0, 1)));
    }
    o.seen = toward(o.seen, body, 8, dt); o.poleSeen = toward(o.poleSeen, rod, 8, dt);
    o.body.see = o.seen;
    for (const m of o.body.rod.children) { m.visible = o.poleSeen > .06; m.material.transparent = o.poleSeen < .99; m.material.opacity = o.poleSeen; }
  }

  // 이름표·말풍선은 몸이 아주 작거나 커도 읽히게: 작은 몸에서는 그대로, 큰 몸에서는 몸보다 천천히 커진다
  function fitTag(o, tag, k = 1) {
    if (!tag.userData.own) tag.userData.own = tag.scale.clone();
    tag.scale.copy(tag.userData.own).multiplyScalar(k * o.sign);
  }
  function movePeers(dt) {
    const k = Math.min(1, dt * 9);
    for (const o of peers.values()) {
      const p = o.group.position;
      if (o.home && o.boat !== undefined) { p.x = o.home.x; p.z = o.home.z; } else o.home = null;
      const wasX = p.x, wasZ = p.z, row = rowPeer(o, dt);
      p.x += (o.x - p.x) * (row ? Math.min(1, dt * 5) : k);
      p.z += (o.z - p.z) * (row ? Math.min(1, dt * 5) : k);
      o.speed = toward(o.speed, dt > 0 ? Math.min(6, Math.hypot(p.x - wasX, p.z - wasZ) / dt) : 0, 7, dt);
      o.cast += dt;
      o.high = (o.high || 0) + ((o.up || 0) - (o.high || 0)) * k; // 날고 있는 관리자
      o.big = toward(o.big || 1, o.size, 3, dt);
      if (Math.abs(o.group.scale.x - o.big) > .001) o.group.scale.setScalar(o.big);
      p.y = (row ? o.hull.position.y - .2 : groundY(p.x, p.z)) + o.high - Math.max(0, o.big - 1) * .02;
      // 몸은 보는 쪽으로 부드럽게 돌아선다
      o.turn += Math.atan2(Math.sin(o.yaw - o.turn), Math.cos(o.yaw - o.turn)) * Math.min(1, dt * 7);
      o.group.rotation.y = o.turn + PI;
      if (row) { o.home = o.home || new THREE.Vector3(); o.home.copy(p); p.x = o.seat.x; p.z = o.seat.z; }
      o.sign = Math.max(1, Math.pow(o.big, .62)) / o.big;
      posePeer(o, dt, row);
      clearView(o, dt);
      if (o.bubble && clock > o.until) { Props.dispose(o.bubble); o.bubble = null; }
      if (o.emote) {
        const left = o.emoteUntil - clock;
        o.emote.position.y = TOP + (.75 + (2.4 - left) * .3 + (o.bubble ? .9 : 0)) * o.sign;
        fitTag(o, o.emote, Math.min(1, (2.4 - left) * 5) * .9);
        if (left <= 0) { Props.dispose(o.emote); o.emote = null; }
      }
      const low = row ? .62 : 0; // 앉아 있으면 이름도 내려온다
      if (o.tag) { o.tag.position.y = toward(o.tag.position.y, TOP - low + .3 * o.sign, 8, dt); fitTag(o, o.tag); }
      if (o.bubble) { o.bubble.position.y = TOP - low + .55 * o.sign; fitTag(o, o.bubble); }
      if (o.prize) showPrize(o, dt);
      // 남의 찌와 낚싯줄: 휘두른 뒤에 날아가 떨어진다
      if (o.bob && !o.line && o.cast > .42) {
        o.line = Props.cord(12);
        o.float = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), new THREE.MeshLambertMaterial({ color: o.floatColor, emissive: o.floatColor, emissiveIntensity: .3 }));
        o.float.scale.y = 1.4;
        o.fly = o.cast < 1.2 ? 0 : 1;
        scene.add(o.line, o.float);
      }
      if (o.line) {
        if (!o.bob) { Props.dispose(o.line); Props.dispose(o.float); o.line = o.float = null; continue; }
        o.body.tip(o.tip);
        const f = o.float.position;
        if (o.fly < 1) {
          o.fly = Math.min(1, o.fly + dt / .62);
          f.copy(o.tip).lerp(o.goal, o.fly);
          f.y += Math.sin(o.fly * PI) * 1.8;
          if (o.fly >= 1) splash(o.goal.x, o.goal.z, .55);
        } else {
          f.x = toward(f.x, o.goal.x, 7, dt); f.z = toward(f.z, o.goal.z, 7, dt);
          f.y = surface(f.x, f.z) + .05 + (o.reel > clock ? Math.sin(clock * 20) * .05 : 0);
          if (o.reel > clock && Math.random() < dt * 5) splash(f.x, f.z, .2);
        }
        const sag = o.reel > clock ? .05 : .5;
        for (let i = 0; i < 12; i++) {
          const t = i / 11, j = i * 3;
          peerLine[j] = o.tip.x + (f.x - o.tip.x) * t;
          peerLine[j + 1] = Math.max(.05, o.tip.y + (f.y + .15 - o.tip.y) * t - Math.sin(t * PI) * sag);
          peerLine[j + 2] = o.tip.z + (f.z - o.tip.z) * t;
        }
        o.line.material.opacity = .55;
        o.line.material.color.setScalar(.3 + dayLight * .7);
        o.line.userData.lay(peerLine, 12, camera.position, 2 * Math.tan(camera.fov * PI / 360) / Math.max(300, window.innerHeight));
      }
    }
  }
  const peerLine = new Float32Array(36);

  function showPrize(o, dt) {
    const t = clock - o.show, k = ease(clamp(t / .75, 0, 1)), g = o.prize;
    // 두 손으로 가슴 앞에 받쳐 든다
    const big = o.big || 1, a = o.group.rotation.y, out = (.40 + g.scale.x * .03) * big;
    A.set(o.group.position.x + Math.sin(a) * out, o.group.position.y + (o.body.high * .665 + .035 + Math.min(.2, g.scale.x * .10)) * big, o.group.position.z + Math.cos(a) * out);
    g.position.lerpVectors(o.from, A, k);
    g.position.y += Math.sin(k * PI) * 1.5;
    g.rotation.set((1 - k) * 2, a + PI + PI / 2 * (1 - k) + Math.sin(clock * 1.2) * .05 * k, (1 - k) * 1.1);
    wag(g, -clock * 12, .3 + Math.exp(-t * .8), 0);
    if (o.prizeColor && Math.random() < dt * 14) shimmer(g.position, 1, o.prizeColor, g.scale.x * .8, .5, .06);
    if (t > o.prizeLast) { Props.dispose(g); o.prize = null; }
  }

  // ---- 화면 만들기 ----
  function init(canvas, q) {
    quality = q;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: finger && q === 'low', powerPreference: 'high-performance' });
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.debug.checkShaderErrors = false; // 재질마다 그래픽카드의 답을 기다리느라 멈칫한다
    clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5);
    renderer.clippingPlanes = [clip]; // 늘 한 장을 켜 둬야 재질을 다시 만들지 않는다
    camera = new THREE.PerspectiveCamera(70, 1, .08, 900);
    camera.rotation.order = 'YXZ';
    still = { get matches() { return document.documentElement.classList.contains('calm'); } }; // 설정의 '화면 흔들림'
    window.addEventListener('resize', resize);
    Sky.bake(renderer);
    meter = stopwatch();
  }

  // 그래픽카드가 한 장면에 쓴 시간을 가끔 잰다. 알려 주지 않는 브라우저에서는 늘 0
  function stopwatch() {
    const gl = renderer.getContext(), ext = renderer.capabilities.isWebGL2 && gl.getExtension('EXT_disjoint_timer_query_webgl2');
    let asked = null, open = false;
    return {
      begin() { if (!ext || asked || frames % 7) return; asked = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, asked); open = true; }, // 7: 번갈아 그리는 일이 고루 걸리게
      end() { if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); open = false; } },
      take() { // 새로 잰 값이 있으면 한 번만 준다
        if (!asked || open) return 0;
        const lost = gl.getParameter(ext.GPU_DISJOINT_EXT);
        if (!lost && !gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) return 0;
        const ms = lost ? 0 : gl.getQueryParameter(asked, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(asked);
        asked = null;
        return ms;
      }
    };
  }

  function resize() {
    // 최고: 화면보다 촘촘히 그려 줄인다. 휴대폰은 화면이 촘촘해서 낮음이라도 조금 더 또렷하게
    const own = window.devicePixelRatio || 1, most = finger ? Math.max(1.5, grade().ratio) : grade().ratio;
    renderer.setPixelRatio((quality === 'best' ? Math.max(1.5, Math.min(own, most)) : Math.min(own, most)) * scale);
    if (post) post.crisp.value = .6 + (1 - scale) * 1.1;
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    baseFov = camera.aspect < 1 ? 84 : 68;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
    stale = true;
  }

  // 이 장소가 쓰는 사진 재료. [이름, 이어 붙이는 무늬인지]
  const needs = id => { const c = PLACES[id] || PLACES.lake; return [['skins'], ['rocks'], ...(c.wood ? [['leaves'], ['tufts']] : []), ...Floor.need(c).map(n => [n, true]), ...(c.far.top ? [['peaks-' + (PLACES[id] ? id : 'lake')]] : [])]; };
  // 재료를 다 받을 때까지 기다린다. step 은 받은 만큼(0~1)
  let next = null;
  function ready(id, step, q = next || quality) {
    Stuff.small = q === 'low';
    Stuff.sharp = Math.min((GRADES[q] || GRADES.high).sharp, renderer.capabilities.getMaxAnisotropy());
    const list = needs(id);
    let n = 0;
    return Promise.all(list.map(([name, tile]) => Stuff.load(name, tile).then(() => step && step(++n / list.length))));
  }
  function load(id) {
    if (scene) {
      scene.remove(camera);
      water.dispose();
      land.dispose();
      for (const o of peers.values()) removePeer(o);
      if (gear) { Props.dispose(gear.group); Props.dispose(cradle); gear = null; }
      Props.dispose(scene);
      sunLight.shadow.dispose();
    }
    place = PLACES[id] ? id : 'lake';
    cfg = PLACES[place];
    Controls.use(id);
    Stuff.trim(needs(id).map(n => n[0]));
    Clad.frost.value = cfg.snow ? 1 : 0;
    Clad.moss.value = cfg.moss || 0;
    scene = new THREE.Scene();
    scene.autoUpdate = false; // 자리 계산은 한 장면에 한 번만 (render)
    scene.fog = new THREE.Fog(0xbfe0ee, 70, 330);
    renderer.shadowMap.enabled = quality !== 'low';
    const G = grade();
    if (post && post.of !== G) { post.dispose(); post = null; }
    if (G.samples && !post) post = Object.assign(Post.create(renderer, G), { of: G });
    resize();
    peers.clear();
    leapers = [];
    called = { school: null, beacon: null };
    thrown = false;
    trophy = foe = spare = null;
    acts = [];
    nextBolt = bolt = 0;
    nextLeap = clock + 2;
    frames = 0; // 새 해의 그림자 지도를 첫 장면부터 그린다
    raw = true;

    sky = Sky.create(quality, { snow: cfg.snow, aurora: cfg.aurora, mood: cfg.mood });
    scene.add(sky.dome);
    hemi = new THREE.HemisphereLight(0xffffff, 0x666655, .7);
    sunLight = new THREE.DirectionalLight(0xffffff, .8);
    sunLight.castShadow = quality !== 'low';
    sunLight.shadow.mapSize.setScalar(Math.min(G.shade || 2048, renderer.capabilities.maxTextureSize));
    Object.assign(sunLight.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
    sunLight.shadow.bias = -.0006;
    sunLight.shadow.normalBias = .03;
    // 잡은 물고기를 비추는 빛. 켜고 끌 때 재질을 다시 만들지 않게 늘 둔다
    aura = new THREE.PointLight(0xffffff, 0, 5, 1.6);
    scene.add(hemi, sunLight, sunLight.target, aura);

    water = Water.create(Object.assign({ sky, wood: cfg.desert ? '#a8885a' : cfg.far.shore && !cfg.dam ? cfg.wood[0][2] : cfg.dam ? '#8a8272' : null, tall: cfg.far.shore ? .06 + cfg.far.hills[1] / cfg.far.shore : 0, mirror: G.mirror, fine: G.fine }, cfg.water));
    scene.add(water.mesh);
    const rnd = seeded(id.length * 7919 + id.charCodeAt(0) * 131);
    smokeAt = [];
    land = Scenery.create({ renderer, scene, cfg, id: place, sky, rnd, height, plain, LAND, clear: Places.CLEAR[id] || [], low: quality === 'low', lite: !!G.lite, best: quality === 'best' });
    structures(rnd);
    atmosphere(rnd);
    signs();
    makeBobber();
    burst = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ART.rays(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    burst.visible = false;
    burst.renderOrder = 3;
    scene.add(burst);

    // 물가를 따라 넓게 흩어져야 옆 사람 낚싯대가 눈앞을 안 가린다. 바위나 의자 속에서 시작하지 않게 빈 자리를 고른다
    let start;
    for (let i = 0; i < 40; i++) { start = { x: Math.random() * 14 - 11, z: Math.random() * 1.4 }; if (Controls.open(start, .35)) break; }
    camera.position.set(start.x, LAND + EYE, start.z);
    yaw = 0;
    pitch = -.09;
    phase = 'idle';
    shake = lean = 0;
    ropeMode = 'hang';
    ropeFresh = true;
    Object.assign(hand, rest);
    Object.assign(flex, { x: 0, z: .05, vx: 0, vz: 0, kick: 0 });
    gearKey = '';
    tackle({ rod: heldRod, reel: heldReel });
    scene.add(camera);
    // 첫 물고기가 튈 때 멈칫하지 않게 재질을 미리 만들어 둔다
    warm = Props.fish3d(DATA.fish.lake[0].art, .01);
    scene.add(warm);
  }

  // 장소를 연 뒤 첫 장면에서, 숨어 있거나 등 뒤에 있는 것까지 전부 한 번 그려 둔다.
  // 그래야 돌아다니다가 처음 보는 것이 나올 때마다 재질과 그림을 준비하느라 끊기지 않는다. 가림막 뒤에서 한다
  let raw = false, warm = null, waiting = [];
  function rehearse() {
    const was = [];
    scene.traverse(o => { if (o.isLight || o.isScene) return; was.push(o, o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; });
    draw(true);
    for (let i = 0; i < was.length; i += 3) { was[i].visible = was[i + 1]; was[i].frustumCulled = was[i + 2]; }
    if (warm) { scene.remove(warm); Props.dispose(warm); warm = null; }
    raw = false;
    frames = 0;
  }
  // 막 연 장소가 매끄럽게 돌기 시작하면 끝나는 약속. 탭이 뒤에 있어서 안 그리더라도 1.5초면 끝낸다
  function settled() {
    return new Promise(done => { waiting.push(done); setTimeout(done, 1500); });
  }

  // ---- 살아 움직이는 풍경 ----
  function animate(dt, env) {
    const calmSky = !env.rain && !env.snow, light = .28 + dayLight * .78;
    // 새: 날갯짓하다가 가끔 활공한다
    birds.mesh.visible = !env.night && calmSky;
    if (birds.mesh.visible) {
      birds.all.forEach((b, i) => {
        const a = b.at + clock * b.speed, glide = Math.sin(clock * .45 + b.at * 5) > .1, bank = Math.sin(a * 2) * .12 - .32;
        birds.set(i, Math.cos(a) * b.r, b.h + Math.sin(a * 3) * 1.2, b.z + Math.sin(a) * b.r * .6, -a, 0, bank, b.s, clock * 7.5 + b.at * 9, glide ? .07 : .55);
      });
      birds.flush();
    }
    if (butterflies) {
      butterflies.mesh.visible = !env.night && calmSky;
      if (butterflies.mesh.visible) {
        butterflies.all.forEach((b, i) => {
          const t = clock * .55 + b.k, x = b.x + Math.sin(t) * 1.5 + Math.sin(t * 2.7) * .4, z = b.z + Math.cos(t * .8) * 1.1, still = Math.sin(t * .6 + b.k) > .75;
          butterflies.set(i, x, .62 + Math.sin(t * 1.9) * .28 + Math.sin(clock * 9 + b.k) * .035, z, Math.sin(t * .7 + b.k) * 3, -.35, 0, b.s, clock * (still ? 7 : 21) + b.k * 3, 1);
        });
        butterflies.flush();
      }
    }
    for (const s of shadows) {
      const a = s.at + clock * s.speed, x = s.cx + Math.cos(a) * s.r, z = s.cz + Math.sin(a) * s.r * .6, dx = x - s.x, dz = z - s.z;
      s.x += dx * Math.min(1, dt * 1.6); s.z += dz * Math.min(1, dt * 1.6);
      if (Math.hypot(dx, dz) > .02) s.yaw = Math.atan2(-dz, dx);
      s.ph -= dt * 5;
      lay(s, 0);
    }
    for (const d of drifts) {
      d.mesh.visible = d.storm ? !!(env.rain || env.snow) : !(d.when.day && (env.night || !calmSky)) && !(env.snow && cfg.snow);
      if (!d.mesh.visible) continue;
      const u = d.uniforms;
      u.time.value = clock; u.eye.value.copy(camera.position); u.light.value.setScalar(d.when.glow ? 1.3 : light); u.scale.value = pointScale;
    }
    if (env.rain && Math.random() < .3) water.ripple(Math.random() * 20 - 10, -6 - Math.random() * 16, .3);
    flies.visible = env.night >= .6 && calmSky && !cfg.beach && !cfg.snow && !cfg.barren;
    if (flies.visible) {
      const pos = flies.geometry.attributes.position;
      flies.userData.at.forEach((f, i) => {
        const blink = Math.sin(clock * 2.2 + f.k * 3) > -.3;
        pos.setXYZ(i, f.x + Math.sin(clock * .4 + f.k) * 1.2, blink ? f.y + Math.sin(clock * .9 + f.k * 2) * .35 : -50, f.z + Math.cos(clock * .33 + f.k) * 1.2);
      });
      pos.needsUpdate = true;
    }
    animateSigns(dt, env);
    drops.mat.uniforms.scale.value = sparks.mat.uniforms.scale.value = pointScale;
    drops.update(dt);
    sparks.update(dt);
    for (const c of crowns) {
      c.t += dt * (c.tall ? 1.25 : 2.3) * (c.slow || 1);
      c.mesh.visible = c.t < 1;
      if (c.t >= 1) continue;
      const r = c.tall ? (.2 + Math.sqrt(c.t) * .34) * c.power : (.16 + Math.sqrt(c.t) * .5) * c.power, up = Math.sin(Math.min(1, Math.pow(c.t, c.tall ? .55 : .8) * 1.08) * PI);
      c.mesh.scale.set(r, Math.max(.01, up * (c.tall ? 2.3 : .62) * c.power), r);
      c.mesh.position.set(c.x, c.mesh.scale.y / 2 - .02, c.z);
      c.mesh.material.opacity = Math.min(1, (1 - c.t) * 1.7) * .85;
      c.mesh.material.color.setRGB(.93, .98, 1).multiplyScalar(.3 + dayLight * .7);
    }
    for (const r of rings) {
      r.t += dt * .8 * (r.slow || 1);
      r.mesh.visible = r.t < 1;
      if (r.t >= 1) continue;
      r.mesh.position.set(r.x, surface(r.x, r.z) + .04, r.z);
      r.mesh.scale.setScalar(r.size * (.25 + Math.pow(r.t, .6) * 1.5));
      r.mesh.material.opacity = Math.pow(1 - r.t, 1.7) * .5;
      r.mesh.material.color.setScalar(.3 + dayLight * .7);
    }
    const damp = env.rain ? .1 : Math.max(env.night * .16, env.dawn * .42, cfg.mist || (cfg.snow ? .2 : cfg.barren ? .3 : 0));
    for (const [i, s] of mist.entries()) {
      s.visible = damp > .02;
      s.position.x = s.userData.at + Math.sin(clock * .03 + i) * 9;
      s.material.opacity = damp * (.7 + .3 * Math.sin(clock * .2 + i * 2));
      s.material.color.copy(cfg.cave ? CAVE.haze : env.horizon);
    }
    for (const s of smoke) {
      const u = s.userData, k = (clock * .13 + u.k) % 1, r = u.big * (.35 + k * 1.5);
      s.position.set(u.x + k * k * 2.4 * u.big, u.y + k * 3.4 * u.big, u.z + Math.sin(k * 5 + u.spin) * .25);
      s.scale.set(r, r, 1);
      s.material.rotation = u.spin + k;
      s.material.opacity = Math.sin(Math.min(1, k * 1.4 + .05) * PI) * .3;
      s.material.color.setRGB(.82, .84, .87).multiplyScalar(.3 + dayLight * .7);
    }
    if (plume) {
      const dark = env.night, soot = .24 + dayLight * .5;
      for (const s of plume.all) {
        const u = s.userData, k = (clock * .016 + u.k) % 1, r = 26 + Math.pow(k, .8) * 92, warm = Math.pow(1 - k, 3) * (.35 + dark * .9);
        s.position.set(plume.x + k * k * 95 + u.off * (6 + k * 34) + Math.sin(k * 7 + u.spin) * 4, plume.y + Math.pow(k, .75) * 128, plume.z + 14);
        s.scale.set(r, r * .86, 1);
        s.material.rotation = Math.sin(u.spin) * .5 + k * .5;
        s.material.opacity = Math.min(1, k * 9) * Math.pow(1 - k, .8) * .85 * (1 - env.murk * .75);
        s.material.color.setRGB(soot * .98 + warm, soot * .92 + warm * .3, soot * .92 + warm * .08).lerp(env.fog, k * .4 * (1 - dark * .5));
      }
      plume.glow.material.color.setRGB(1, .3, .08).multiplyScalar((.25 + dark * .75) * (.9 + Math.sin(clock * 1.3) * .06 + Math.sin(clock * 3.7) * .04) * (1 - env.murk * .7));
    }
    if (papers) papers.material.color.set(env.night ? '#ffffff' : '#c9bcae').multiplyScalar(env.night ? 1.05 : .3 + dayLight * .7);
    if (halos) for (const [i, p] of halos.entries()) { p.visible = env.night >= .6; p.material.opacity = (cfg.cave ? .42 : .6) * (.92 + Math.sin(clock * .9 + i * 2) * .08); }
    if (cfg.cave && env.wet && Math.random() < dt * 14) { const q = land.cave.foot, a = Math.random() * 7, r = Math.random() * 4; ring(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r, .3); } // 비는 뚫린 천장 아래로만 떨어진다
    for (const o of schools) {
      o.all.forEach((f, i) => {
        const a = clock * (.32 + (i % 5) * .02) + f.at * 1.5, r = f.r * (1 + Math.sin(clock * .4 + f.k) * .15);
        DUMMY.position.set(o.x + Math.cos(a) * r * 1.4, -.72 - f.y + Math.sin(clock * .8 + f.k) * .07, o.z + Math.sin(a) * r); DUMMY.rotation.set(0, -a - PI / 2 + Math.sin(clock * 7 + f.k) * .16, 0); DUMMY.scale.setScalar(f.s); DUMMY.updateMatrix();
        o.mesh.setMatrixAt(i, DUMMY.matrix);
      });
      o.mesh.instanceMatrix.needsUpdate = true;
    }
    if (litter) {
      litter.all.forEach((l, i) => {
        const x = (l.x + clock * (cfg.water.flow[0] * .7 + .06) + 500) % 90 - 45, z = l.z + Math.sin(clock * .2 + l.k) * .6;
        DUMMY.position.set(x, surface(x, z) + .035, z); DUMMY.rotation.set(0, l.k + clock * .12, 0); DUMMY.scale.setScalar(l.s * 2); DUMMY.updateMatrix();
        litter.mesh.setMatrixAt(i, DUMMY.matrix);
      });
      litter.mesh.instanceMatrix.needsUpdate = true;
    }
    if (fires.length) {
      ember.intensity = (.35 + env.night * .9) * Math.min(1, fires[0].size + .2) * (1 + Math.sin(clock * 17) * .08 + Math.sin(clock * 29) * .05);
      const f = fires[Math.floor(Math.random() * fires.length)];
      if (f.size > .5 && Math.random() < dt * (env.night ? 9 : 4)) { SPARK.setRGB(1, .55, .2); sparks.add(f.x + (Math.random() - .5) * .3, f.y + .5 * f.size, f.z + (Math.random() - .5) * .3, (Math.random() - .3) * .4, .9 + Math.random(), (Math.random() - .5) * .4, SPARK, .035, 1.6, -.25, .4); }
    }
    lightLamps(dt, env.night);
    if (glow_) { glow_.color.set(env.night ? '#000000' : cfg.wonder === 'heaven' ? '#f6f4ee' : '#74797a'); glow_.emissive.set(env.night ? '#ffd48a' : '#000000'); }
    for (const s of spins) s.mesh.rotation[s.axis] = clock * s.speed;
    if (beam) { beam.visible = env.night >= .6; beam.rotation.y = clock * .5; }
    for (const f of floaters) {
      const p = f.o.position;
      if (f.drift) p.x = -30 + Math.sin(clock * .012) * 45;
      if (f.swim) { // 오리: 줄지어 둥글게 헤엄친다
        const a = clock * f.swim.speed + f.swim.at;
        p.x = f.swim.x + Math.cos(a) * f.swim.r; p.z = f.swim.z + Math.sin(a) * f.swim.r * .55;
        f.o.rotation.y = Math.atan2(-Math.sin(a) * f.swim.speed, Math.cos(a) * .55 * f.swim.speed);
        if (Math.random() < dt * .8) water.ripple(p.x, p.z, .22);
      }
      p.y = f.y + surface(p.x, p.z) + Math.sin(clock * f.k + (f.at || 0)) * (f.roll * .5 + .008);
      f.o.rotation.z = Math.sin(clock * f.k * .8 + 1 + (f.at || 0)) * f.roll;
    }
    if (crewAt) { crewAt.o.rotation.y = crewAt.yaw + Math.sin(clock * .35) * .25; crewAt.o.rotation.x = Math.max(0, Math.sin(clock * .21) - .9) * 5; }
    // 난파선 바다: 먼 구름 속이 가끔 번쩍인다
    if (cfg.thunder && clock > nextBolt) { if (nextBolt && !still.matches) { bolt = 1; nextBolt = clock + (Math.random() < .35 ? .22 : 7 + Math.random() * 15); } else nextBolt = clock + 5; }
    if (bolt > 0) { bolt = Math.max(0, bolt - dt * 3.2); sky.wash.setRGB(.55, .66, .8).multiplyScalar(bolt * (.16 + (1 - dayLight) * .34)); }
    if (clock > nextLeap) { nextLeap = clock + 4 + Math.random() * 6; jump(); }
    for (let i = leapers.length - 1; i >= 0; i--) {
      const o = leapers[i];
      o.t += dt / o.time;
      const k = Math.min(1, o.t);
      o.mesh.position.lerpVectors(o.from, o.to, k);
      o.mesh.position.y += 4 * o.high * k * (1 - k);
      o.mesh.rotation.set(Math.sin(clock * 22) * .3, o.side, 1.15 * (1 - 2 * k));
      wag(o.mesh, -clock * 26, 1.6, 0);
      if (o.t >= 1) {
        o.done();
        Props.dispose(o.mesh);
        leapers.splice(i, 1);
      }
    }
  }
  // 등불 둘을 가장 가까운 등에 둔다. 자리를 옮길 때는 꺼졌다가 새 자리에서 켜진다
  function lightLamps(dt, night) {
    const c = camera.position, near = night ? lampSpots.map((p, i) => [Math.hypot(p[0] - c.x, p[2] - c.z), i]).sort((a, b) => a[0] - b[0]).slice(0, 2).map(p => p[1]) : [];
    for (const l of lamps) {
      const u = l.userData, stay = near.includes(u.at);
      u.k = clamp(u.k + (stay ? 2 : -3) * dt, 0, 1);
      if (!stay && u.k <= 0) { const free = near.find(i => !lamps.some(o => o.userData.at === i)); u.at = free === undefined ? -1 : free; if (u.at >= 0) l.position.set(...lampSpots[u.at]); }
      l.intensity = night * 1.3 * u.k;
    }
  }
  const DUMMY = new THREE.Object3D();
  let nextBolt = 0, bolt = 0;

  // s = { move: {fwd, side}, hour, weather, fishing, holding, rod, reel, floatColor, showcase, god: 관리자의 { fly, water, speed }, size: 내 몸 크기 }
  function update(dt, s) {
    dt = Math.max(dt, 1e-4);
    clock += dt;
    Props.wind.value = clock;
    if (s.rod) heldRod = s.rod;
    if (s.reel) heldReel = s.reel;
    tackle({ rod: heldRod, reel: heldReel });
    bobberTop.color.set(s.floatColor || '#e4483b');
    bobberTop.emissive.set(s.floatColor || '#e4483b');

    let walking = false;
    if (s.showcase) {
      // 첫 화면: 왼쪽은 메뉴가 덮으니 부두와 산이 오른쪽에 오게 서서, 숨 쉬듯 아주 천천히 움직인다
      const tall_ = camera.aspect < 1, k = clock * .045;
      camera.position.set((tall_ ? 1.4 : -2.4) + Math.sin(k) * .9, 2.05 + Math.sin(k * .7 + 1) * .22, 1.1 + Math.cos(k * .8) * .5);
      yaw = (tall_ ? -.2 : -.36) + Math.sin(k * .6 + .5) * .05;
      pitch = -.035 + Math.sin(k * .5) * .012;
      gear.group.visible = false;
      settleBoat(boat.mesh, boat.x, boat.z, boat.yaw);
    } else {
      gear.group.visible = true;
      const { fwd, side } = s.move;
      tall = EYE * bulk(s);
      const hold = clamp(bulk(s) / .45, .3, 1);
      if (Math.abs(grip.scale.x - hold) > .001) { grip.scale.setScalar(hold); camera.near = .08 * hold; camera.updateProjectionMatrix(); }
      if (boat.on) ride(dt, s);
      else {
        boat.push = 0;
        // 두고 멀리 가면 다음에 또 탈 수 있게 부두로 돌아와 있다
        if (Math.hypot(boat.x - camera.position.x, boat.z - camera.position.z) > 11 && Math.hypot(boat.x - Controls.BOAT.x, boat.z - Controls.BOAT.z) > .1) moor();
        settleBoat(boat.mesh, boat.x, boat.z, boat.yaw);
        if (hop) stepHop(dt, hop.to);
      }
      const god = s.god || {};
      walking = !boat.on && !hop && !!(fwd || side);
      if (walking) {
        const step = 4.6 * dt * clamp(god.speed || 1, .1, 10), c = camera.position, parts = Math.ceil(step / .25), dx = (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * step / parts, dz = (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * step / parts;
        if (god.fly) c.y = Math.max(floorY(c, god) + tall, Math.min(Math.max(26, tall + 26), c.y + Math.sin(pitch) * fwd * step));
        for (let i = 0; i < parts; i++) {
          const free = god.fly || god.water || !(Controls.onDock(c) || c.z >= -3.4) || Controls.walk(c, 0, 1e-6).z === c.z; // 유령이 풀려 못 걷는 곳에 남았어도 돌아올 수 있게
          const to = god.ghost ? { x: clamp(c.x + dx, -70, 70), z: clamp(c.z + dz, -90, 45) } : (free ? Controls.roam : Controls.walk)({ x: c.x, z: c.z }, dx, dz);
          c.x = to.x;
          c.z = to.z;
        }
      }
      const y = floorY(camera.position, god) + tall + (walking ? Math.abs(Math.sin(clock * 8.5)) * .05 : Math.sin(clock * 1.4) * .006);
      if (!boat.on && !hop && (!god.fly || camera.position.y < y)) camera.position.y += (y - camera.position.y) * Math.min(1, dt * 14);
    }
    s.walking = walking;
    const f = s.fishing, fighting = f && f.phase === 'reeling', calm = still.matches;
    shake = calm ? 0 : Math.max(0, shake - dt * 1.8);
    lean = toward(lean, calm || !fighting ? 0 : (f.dir || 0) * .018 * (.4 + f.tension), 4, dt);
    camera.rotation.set(pitch + (Math.random() - .5) * shake * .035, yaw + (Math.random() - .5) * shake * .035, lean);
    const fov = baseFov - (s.showcase ? 14 : fighting ? 11 : f && (f.phase === 'bite' || f.phase === 'waiting') ? 6 : 0);
    if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 2.6); camera.updateProjectionMatrix(); }
    pointScale = renderer.domElement.height / 2 / Math.tan(camera.fov * PI / 360);
    camera.updateMatrixWorld(); // screen() 이 이번 장면의 자리로 답하게

    flash.multiplyScalar(Math.exp(-dt * 2.4));
    sky.wash.multiplyScalar(Math.exp(-dt * 3));
    const env = sky.update(s.hour, s.weather, camera, clock);
    if (cfg.cave) shelter(env);
    skyState = env;
    dayLight = Math.min(1, .16 + env.sunInt * .72 + env.hemiInt * .42 * (env.night >= 1 ? .35 : 1));
    scene.fog.color.copy(env.fog);
    scene.fog.near = env.fogNear;
    scene.fog.far = env.fogFar;
    hemi.color.copy(env.hemiSky);
    hemi.groundColor.copy(env.hemiGround);
    if (cfg.snow) hemi.groundColor.lerp(SNOWLIGHT, .55 * dayLight); // 눈밭이 아래에서도 밝게 비춘다
    hemi.intensity = env.hemiInt;
    sunLight.color.copy(env.sunColor);
    sunLight.intensity = env.sunInt;
    const c = camera.position;
    sunLight.target.position.set(c.x, 0, c.z - 8);
    sunLight.position.set(c.x + env.light.x * 60, env.light.y * 60, c.z - 8 + env.light.z * 60);
    land.update(env, camera);
    water.update(clock, env);
    movePeers(dt);
    showTrophy(dt, f ? f.phase : 'idle', walking);
    runActs(dt);
    placeBobber(s, dt);
    animate(dt, env);
    if (post) {
      post.focus.value = toward(post.focus.value, fighting ? .55 + (f.strain || 0) * .5 : trophy && !trophy.huge ? .4 : 0, 4, dt);
      post.flash.copy(flash);
    }
  }
  const SNOWLIGHT = new THREE.Color('#a9bfd8');
  // 동굴 안에서는 하늘 대신 수정 빛을 받는다. 바깥 빛은 뚫린 천장으로만(open) 들어온다
  const CAVE = { open: new THREE.Color(), haze: new THREE.Color('#4f74c8') };
  function shelter(env) {
    env.open = CAVE.open.copy(env.sunColor).lerp(env.hemiSky, .35).multiplyScalar(env.sunInt * (env.night >= 1 ? .62 : 1.15));
    env.wet = env.rain;
    env.hemiSky.set('#86a4d8').lerp(env.open, .22); env.hemiGround.set('#4a4680'); env.hemiInt = .68;
    env.sunInt *= .14;
    env.fog.set('#0f1a34'); env.fogNear = 300; env.fogFar = 900;
    env.night = 1; env.rain = env.snow = env.murk = env.grey = env.dawn = 0;
  }

  function render() {
    if (!scene) return;
    stale = false;
    if (raw) rehearse();
    draw(false);
    if (waiting.length && frames > 5) for (const done of waiting.splice(0)) done();
  }
  function draw(all_) {
    // 그림자와 물에 비친 풍경을 번갈아 새로 그린다
    const { turns } = grade(), turn = frames % turns, all = all_ || turns < 2 || frames < 3;
    meter.begin();
    frames++;
    scene.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = turn === 0 || all;
    hidden.length = 0;
    hidden.push(gear.group, cradle, line, alarm, marker, flies, burst, sparks.mesh, trail.mesh, lurker.mesh, swarm.group, guide.group, ...land.hide);
    for (const d of drifts) hidden.push(d.mesh);
    for (const c of crowns) if (!c.tall) hidden.push(c.mesh);
    for (const r of rings) hidden.push(r.mesh);
    for (const s of shadows) hidden.push(s.mesh);
    for (const m of mist) hidden.push(m);
    for (const p of gusts) hidden.push(p.mesh);
    if (trophy && trophy.held) hidden.push(trophy.g);
    // 비친 풍경은 흐려서 구름과 땅의 잔결을 덜 그려도 티가 안 난다
    if (turn === 1 || all) {
      plain.value = 1;
      water.reflect(renderer, scene, camera, hidden, clip);
      plain.value = 0;
    }
    if (post) post.render(scene, camera, skyState, clock);
    else renderer.render(scene, camera);
    meter.end();
  }

  function turn(dx, dy) {
    yaw -= dx * .0024;
    pitch = Math.max(-1.1, Math.min(1.1, pitch - dy * .0024));
  }

  const SEEN = new THREE.Vector3(), seenAt = Array.from({ length: 8 }, () => ({ x: 0, y: 0, ahead: false }));
  let seenNext = 0;
  root.World = {
    init, ready, load, settled, update, render, look: turn, event, caught, peerCatch, monster, setPeers, bubble, emote,
    // 새 화질의 재료를 다 받은 다음에 갈아 끼운다. 그동안은 지금 화면이 그대로 돈다
    async setQuality(q) {
      if (!scene) { quality = q; return; }
      next = q;
      let at;
      do { at = place; await ready(at); } while (at !== place && next === q);
      if (next !== q) return;
      quality = q;
      next = null;
      const keep = [camera.position.clone(), yaw, pitch], on = called, { on: aboard, x, z, yaw: head } = boat;
      load(place);
      Object.assign(boat, { on: aboard, x, z, yaw: head });
      camera.position.copy(keep[0]);
      yaw = keep[1];
      pitch = keep[2];
      called = on;
    },
    // 그리는 해상도(1 이 그 화질의 제 해상도). 빠르기에 맞춰 pace.js 가 정한다
    get fine() { return scale; },
    set fine(k) { if (k === scale) return; scale = k; if (!scene) return; const fov = camera.fov; resize(); camera.fov = fov; camera.updateProjectionMatrix(); },
    get stale() { return stale; }, // 크기가 바뀌고 아직 다시 그리지 않았다
    spent: () => meter.take(),
    // 다음에 여는 장소부터 쓸 화질
    regrade(q) { next = null; quality = q; },
    // 카드가 뜬 뒤 물고기가 비켜 설 자리(화면 -1~1). 안 정하면 가로 화면은 왼쪽, 세로 화면은 위
    catchSpot(x, y) { spot = x === undefined || x === null ? null : { x, y }; },
    // 물고기 떼가 모인 자리와 걸어갈 자리의 표시. null 이면 치운다. 같은 값으로 자주 불러도 된다
    school(at) { called.school = at || null; },
    beacon(at) { called.beacon = at || null; },
    // 던진 찌가 떨어질(떠 있는) 자리와, 힘을 모으는 동안 겨눈 자리. 없으면 null
    target: () => (thrown ? target : null),
    aimed: () => (phase === 'charge' ? aimAt : null),
    // 세계 좌표가 화면 어디인지(CSS 픽셀). 돌려준 것은 몇 번 뒤에 다시 쓰니 오래 들고 있지 말 것
    screen(x, y, z) {
      const o = seenAt[seenNext = (seenNext + 1) % seenAt.length], v = SEEN.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      o.ahead = v.z < 0;
      v.applyMatrix4(camera.projectionMatrix);
      o.x = (v.x + 1) / 2 * window.innerWidth;
      o.y = (1 - v.y) / 2 * window.innerHeight;
      return o;
    },
    nearWater: () => boat.on || camera.position.z < 2.5,
    boatNear, board,
    // 타고 있으면 얼마나 빠르고 모터를 얼마나 쓰는지. 내렸으면 null
    aboard: () => (boat.on ? { x: boat.x, z: boat.z, yaw: boat.yaw, pace: Math.hypot(boat.vx, boat.vz), push: boat.push || 0 } : null),
    position: () => ({ x: camera.position.x, z: camera.position.z, yaw, boat: boat.on ? boat.yaw : undefined, up: boat.on ? 0 : Math.max(0, camera.position.y - tall - groundY(camera.position.x, camera.position.z) - .1) }),
    // 순간이동
    stand(x, z) { boat.on = false; hop = null; const to = Controls.roam({ x, z }, 0, 0); camera.position.set(to.x, groundY(to.x, to.z) + tall, to.z); },
    bobber: () => (['waiting', 'bite', 'reeling'].includes(phase) ? [bobber.position.x, bobber.position.z] : null),
    peerCount: () => peers.size,
    // 자동 점검용: 그래픽카드에 올라간 모양과 그림의 수
    memory: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length, calls: renderer.info.render.calls })
  };
})(this);
