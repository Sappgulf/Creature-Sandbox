import { hex } from '../core/math.js';

// Flat-shaded boards with an optional pitch around the ridge axis.
function board(k, x, y, z, w, h, d, color, pitch = 0) {
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const rotate = ([u, v, t]) => [u * c - v * s, u * s + v * c, t];
  const half = [w / 2, h / 2, d / 2];
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const n = [0, 0, 0], start = k.count;
    n[i] = side;
    for (const [a, b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const q = [...half];
      q[i] *= side; q[(i + 1) % 3] *= a * side; q[(i + 2) % 3] *= b;
      const [u, v, t] = rotate(q);
      k.v([x + u, y + v, z + t], rotate(n), color, [0, 0, 14, 0]);
    }
    k.i.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
}

export function furnishings(make, lod) {
  const wood = hex('#99512f'), honey = hex('#e4a25f'), cream = hex('#fff0bb');
  const jade = hex('#278d84'), red = hex('#c54234'), gold = hex('#ffc34b');
  for (const style of ['fence', 'gate']) make(style, 1, k => {
    for (const side of [-1, 1]) {
      const x = side * 1.5;
      board(k, x, 0.45, 0, 0.2, 1.65, 0.21, wood);
      board(k, x, 1.16, 0, 0.25, 0.16, 0.25, cream);
      k.ball([x, 1.3, 0], [0.16, 0.15, 0.16], honey, 8);
      if (style === 'gate') {
        // The open leaves actually point away from the opening, not across it.
        for (const y of [0.43, 0.88]) board(k, x, y, -0.47, 0.16, 0.16, 1.05, jade);
        board(k, x, 0.65, -0.93, 0.16, 1.03, 0.18, cream);
        k.ball([x, 1.06, -0.95], 0.085, gold, 8);
        if (!lod) for (const y of [0.44, 0.9]) board(k, x, y, 0.03, 0.25, 0.11, 0.16, wood);
      }
    }
    if (style === 'fence') {
      for (const y of [0.43, 0.92]) board(k, 0, y, 0, 2.83, 0.2, 0.14, honey);
      if (!lod) for (const x of [-1.35, 1.35]) for (const y of [0.43, 0.92])
        k.ball([x, y, 0.09], 0.055, wood, 6);
    }
  });
  make('cottage', 2, k => {
    for (let i = -4; i <= 4; i++) board(k, i * 0.39, -0.14, 0, 0.385, 0.36, 3.52, i % 2 ? wood : hex('#b2693d'));
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        board(k, side * 1.7, 0.85, end * 1.7, 0.23, 3, 0.23, wood);
        board(k, side * 1.7, 0.22, end * 1.7, 0.32, 0.6, 0.32, jade);
      }
      for (let i = 0; i < 3; i++) board(k, side * 1.7, i * 0.25, 0, 0.16, 0.24, 3.3, honey);
      board(k, side * 1.7, 0.68, 0, 0.23, 0.1, 3.4, cream);
      k.ball([side * 1.7, 1.58, 1.89], [0.14, 0.22, 0.14], gold, 8, 11);
      board(k, side * 1.7, 1.83, 1.88, 0.35, 0.08, 0.35, jade);
    }
    for (let i = 0; i < 10; i++) board(k, 0, i * 0.24, -1.7, 3.3, 0.235, 0.16, i % 2 ? honey : hex('#d98e49'));
    board(k, 0, 1.38, -1.59, 1.48, 1.16, 0.12, jade);
    for (const x of [-0.32, 0.32]) for (const y of [1.15, 1.61]) {
      k.ball([x, y, -1.5], [0.31, 0.23, 0.06], cream, 10, 11);
    }
    board(k, 0, 0.77, -1.5, 1.75, 0.12, 0.46, wood);
  });
  make('cottageRoof', 3, k => {
    for (const side of [-1, 1]) {
      const angle = -side * Math.atan(0.6);
      board(k, side * 1.06, 2.57, 0, 2.56, 0.22, 4.32, red, angle);
      if (!lod) for (let i = 0; i < 5; i++) {
        const x = 0.24 + 0.43 * i;
        board(k, side * x, 3.36 - 0.6 * x, 0, 0.55, 0.11, 4.31, i % 2 ? hex('#df5734') : hex('#ed7541'), angle + side * 0.09);
      }
      for (const z of [-2.17, 2.17]) board(k, side * 1.06, 2.56, z, 2.67, 0.22, 0.13, cream, angle);
    }
    board(k, 0, 3.31, 0, 0.32, 0.26, 4.53, wood);
    board(k, 0, 2.25, 1.7, 3.56, 0.22, 0.25, wood);
    board(k, 1.2, 2.96, -1.15, 0.52, 1.15, 0.55, wood);
    board(k, 1.2, 3.53, -1.15, 0.67, 0.2, 0.7, cream);
    k.ball([0, 2.54, 2.2], [0.5, 0.5, 0.1], jade, 16);
    k.ball([0, 2.45, 2.3], [0.21, 0.16, 0.05], cream, 10);
    for (const i of [-1, 0, 1]) k.ball([i * 0.2, 2.76 - Math.abs(i) * 0.08, 2.3], 0.087, cream, 8);
  });
  make('bed', 4, k => {
    k.ball([0, 0.13, 0], [1, 0.19, 0.84], cream, 16);
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7;
      k.ball([0.91 * Math.sin(a), 0.23 - 0.1 * Math.cos(a), 0.74 * Math.cos(a)], [0.28, 0.25, 0.25], jade, 8);
    }
    k.ball([0, 0.36, -0.52], [0.56, 0.19, 0.27], gold);
  });
  make('rug', 5, k => {
    board(k, 0, 0.06, 0, 2.7, 0.1, 1.88, red);
    for (const i of [-1, 1]) {
      for (const x of [0.89, 1.18]) board(k, i * x, 0.115, 0, 0.11, 0.02, 1.88, gold);
      if (!lod) for (let j = -5; j <= 5; j++) board(k, i * 1.39, 0.07, j * 0.17, 0.19, 0.06, 0.09, cream);
    }
    for (let i = -3; i <= 3; i++) board(k, 0, 0.12, i * 0.17, 1.4 - Math.abs(i) * 0.36, 0.02, 0.17, cream);
  });
  make('bowl', 6, k => {
    k.tube([[0, 0, 0], [0, 0.08, 0], [0, 0.3, 0], [0, 0.38, 0], [0, 0.38, 0], [0, 0.1, 0]], [0.34, 0.38, 0.51, 0.53, 0.43, 0.26], jade, cream, 16, 14);
    k.tube([[0, 0.34, 0], [0, 0.38, 0], [0, 0.41, 0], [0, 0.38, 0]], [0.52, 0.55, 0.52, 0.45], cream, gold, 16, 14);
    if (!lod) for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      k.ball([0.467 * Math.sin(a), 0.22, 0.467 * Math.cos(a)], [0.035, 0.055, 0.035], cream, 6);
    }
    k.ball([0, 0.1, 0], [0.31, 0.04, 0.31], jade);
    for (let i = 0; i < 6; i++) k.ball([0.26 * Math.sin(i * 2.4), 0.31 + i * 0.034, 0.26 * Math.cos(i * 2.4)], 0.17, i % 2 ? gold : red, 10, 7, [0.11 + i * 0.15, 0]);
  });
  make('trough',15,k=>{
    // Three visible groups of fruit empty independently as the herd eats.
    for(const x of [-.70,.70])board(k,x,.085,0,.20,.20,.77,wood);
    board(k,0,.18,0,1.72,.13,.72,wood);
    for(const z of [-.35,.35]){
      board(k,0,.37,z,1.85,.34,.12,honey);
      board(k,0,.54,z,1.94,.09,.18,jade);
    }
    for(const x of [-.89,.89]){
      board(k,x,.37,0,.12,.34,.76,honey);
      board(k,x,.54,0,.19,.09,.84,jade);
      if(!lod)for(const z of [-.23,.23])k.ball([x+Math.sign(x)*.067,.40,z],.042,cream,6);
    }
    for(let j=0;j<12;j++){const column=j%3,row=Math.floor(j/3),x=(column-1)*.53+Math.sin(row*2.4)*.07,z=(row%2?-.14:.14),y=.30+Math.floor(row/2)*.17;
      k.ball([x,y,z],.13,j%2?gold:red,10,7,[(j+.4)/12,0]);
    }
  });
  make('waterpan',17,k=>{
    const blue=hex('#398ba8'),rim=hex('#d6dfc2'),dark=hex('#226275');
    k.tube([[0,.025,0],[0,.09,0],[0,.24,0],[0,.29,0],[0,.29,0],[0,.09,0]],[.36,.48,.61,.64,.53,.35],dark,blue,18,14);
    k.tube([[0,.26,0],[0,.31,0],[0,.31,0]],[.62,.64,.54],rim,rim,18,14);
    k.ball([0,.10,0],[.39,.045,.39],dark,12);
    if(!lod)for(let j=0;j<8;j++){const a=j*Math.PI/4;k.ball([Math.cos(a)*.54,.16,Math.sin(a)*.54],[.04,.054,.04],rim,6);}
  });
  make('panWater',18,k=>k.ball([0,0,0],[.49,.015,.49],hex('#68d2de'),20,13,[.75,0],hex('#287f9d')));
  make('camp',19,k=>{
    // A trailhead post with an enamel waypoint crest and a small resting stone.
    k.ball([0,.07,0],[.58,.12,.48],hex('#a6a18a'),14,6);
    board(k,0,.82,0,.19,1.58,.19,wood);
    board(k,0,1.49,.025,.98,.55,.13,honey);
    board(k,0,1.49,.105,.84,.42,.045,jade);
    k.ball([0,1.49,.15],[.135,.135,.026],gold,12,11);
    for(const x of [-.38,.38])k.ball([x,1.49,.145],.045,cream,7);
    for(const z of [-.14,.14])board(k,0,1.8,z,.84,.10,.16,cream);
    board(k,.34,.87,.04,.13,.55,.12,wood,.5);
    k.ball([.46,.65,.13],[.075,.12,.075],gold,8,11);
  });
  make('trail',20,k=>{
    const a=hex('#b5a68b'),b=hex('#897b69');
    for(let i=0;i<3;i++)k.ball([(i-1)*.48,.065,0],[.37,.095,.55],i%2?a:b,12,6);
    if(!lod)for(let i=0;i<4;i++)k.ball([(i-1.5)*.28,.035,.51],[.14,.065,.10],a,8,6);
    for(const x of [-.82,.82])k.ball([x,.07,0],[.12,.08,.23],hex('#d4bf9c'),8,6);
  });
  make('sunstone', 8, k => {
    const slate = hex('#6d6258'), amber = hex('#e9a553'), pale = hex('#ffe0a7');
    k.ball([0, 0.02, 0], [1.24, 0.135, 1.24], slate, 24);
    k.ball([0, 0.14, 0], [0.83, 0.12, 0.83], hex('#b77842'), 20);
    k.ball([0, 0.22, 0], [0.34, 0.08, 0.34], amber, 16, 11);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, x = Math.sin(a), z = Math.cos(a);
      k.ball([x, 0.15, z], [0.16, 0.13, 0.16], j % 2 ? pale : amber, 8);
      if (!lod) k.tube([[x * 0.45, 0.235, z * 0.45], [x * 0.74, 0.217, z * 0.74]], [0.035, 0.014], pale, amber, 5, 11);
    }
  });
  make('shade', 9, k => {
    for (const x of [-1.26, 1.26]) for (const z of [-1.23, 1.23]) {
      board(k, x, 1.04, z, 0.15, 2.25, 0.16, wood);
      k.ball([x, 2.17, z], [0.10, 0.13, 0.10], gold, 8);
      board(k, x, 0.15, z, 0.29, 0.3, 0.29, jade);
    }
    for (const x of [-1.26, 1.26]) board(k, x, 2.03, 0, 0.13, 0.13, 2.58, honey);
    for (const z of [-1.23, 1.23]) board(k, 0, 2.03, z, 2.6, 0.13, 0.13, honey);
    k.ball([0, 0.015, 0], [0.93, 0.035, 0.93], hex('#7fb4a1'), 20);
    for (let i = 0; i < (lod ? 4 : 8); i++) {
      const a = i * Math.PI / (lod ? 2 : 4);
      k.ball([Math.sin(a) * 0.9, 0.055, Math.cos(a) * 0.9], [0.12, 0.035, 0.12], cream, 6);
    }
  });
  make('shadeRoof', 10, k => {
    const mint = hex('#85c8b3'), dark = hex('#438c7b');
    for (const side of [-1, 1]) {
      const angle = -side * Math.atan(0.28);
      board(k, side * 0.72, 2.24, 0, 1.58, 0.075, 2.99, mint, angle);
      for (let j = 0; j < (lod ? 2 : 4); j++)
        board(k, side * 0.72, 2.29, 1.04 - j * (lod ? 2.08 : 0.69), 1.57, 0.015, 0.15, dark, angle);
      board(k, side * 1.43, 2.06, 0, 0.08, 0.22, 3.04, dark);
      if (!lod) for (let i = -4; i <= 4; i++) for (const z of [-1.48, 1.48]) {
        const x = i * 0.31; if (Math.sign(x) !== side) continue;
        k.ball([x, 2.44 - Math.abs(x) * 0.28 - 0.10, z], [0.12, 0.10, 0.06], cream, 6);
      }
    }
    board(k, 0, 2.46, 0, 0.13, 0.12, 3.12, wood);
  });
  make('barrel',11,k=>{
    const dark=hex('#60372b'), warm=hex('#b77c4f'), iron=hex('#416e77');
    k.tube([[0,0.02,0],[0,0.22,0],[0,0.55,0],[0,0.90,0],[0,0.90,0],[0,0.16,0]],
      [0.41,0.48,0.52,0.46,0.38,0.36],dark,warm,20,14);
    for(const y of [0.17,0.70,0.88]) k.tube([[0,y-0.045,0],[0,y+0.045,0]],[y===0.88?0.48:0.52,y===0.88?0.48:0.52],iron,iron,18,14);
    if(!lod) for(let i=0;i<12;i++) { const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a); k.tube([[x*0.43,0.03,z*0.43],[x*0.522,0.49,z*0.522],[x*0.462,0.87,z*0.462]],[0.009,0.009,0.009],dark,dark,4,0); }
    k.ball([0.49,0.20,0],[0.10,0.11,0.11],gold,10);
    k.tube([[0.48,0.19,0],[0.66,0.19,0],[0.67,0.11,0]],[0.045,0.035,0.026],iron,iron,8,14);
    k.ball([0,0.12,0],[0.36,0.04,0.36],dark,12);
    board(k,0,0.49,0.51,0.15,0.61,0.035,cream);
    board(k,0,0.49,0.535,0.055,0.52,0.025,iron);
    for(const y of [0.26,0.49,0.72]) board(k,0.08,y,0.535,0.065,0.025,0.02,iron);
  });
  make('barrelGauge',13,k=>k.ball([0,0,0.56],[0.068,0.041,0.028],hex('#65c7d4'),12));
  make('barrelWater',12,k=>k.ball([0,0,0],[0.35,0.027,0.35],hex('#65c7d4'),20,0,[0,0],hex('#3580a1')));
  make('ball', 7, k => {
    k.ball([0, 0.43, 0], 0.43, red, 16);
    k.ball([0, 0.43, 0], [0.45, 0.16, 0.45], cream, 16);
    for (const i of [-1, 1]) k.ball([0, 0.43, i * 0.4], [0.16, 0.16, 0.06], jade, 10);
  });
}
