// Small lives and passing moments: butterflies, birds, frogs, a whale, a rainbow, lights in the winter sky.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';
import { LocalRain } from './local-rain.js';
import { Sculpt } from '../art/sdf.js';
import { TAU, clamp, damp, hex, lerp, smooth, wrap } from '../core/math.js';

const VS = `attribute vec3 aCol; varying vec3 vP, vN, vC; varying float vD; void main(){ mat4 world = modelMatrix;
#ifdef USE_INSTANCING
  world *= instanceMatrix;
#endif
  vec4 w = world * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(world) * normal); vC = aCol; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`;
const solid = () => new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: `${LIGHT} varying vec3 vP, vN, vC; varying float vD; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float sh = shadeAt(vP, n, 0.05); vec3 L = lit(vC * vC, n, v, vP, 0.95, 0.35, sh); float f = pow(1.0 - max(dot(n, v), 0.0), 3.0); L += f * (uSky * 0.35 + uSunC * 0.12 * sh) * (vC + 0.2); vec3 h = normalize(uSun + v); L += uSunC * sh * pow(max(dot(n, h), 0.0), 40.0) * 0.18; gl_FragColor = vec4(haze(L, vP, vD), 1.0); }` });
function body(f, paint, cell) { const S = new Sculpt(); S.eyes = []; f(S); const m = eyed(S.mesh(cell), S.eyes), g = new THREE.BufferGeometry(), col = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) { const c = paint(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], m.mats, i); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(m.index, 1)); return g; }
function eyed(m, list) { const N = 10, M = 6, k = (N + 1) * (M + 1), n = m.n + list.length * k, g = (a, c, T) => { const o = new T(n * c); o.set(a); return o; }; m.pos = g(m.pos, 3, Float32Array); m.nor = g(m.nor, 3, Float32Array); m.mats = g(m.mats, 4, Uint8Array); const ix = Array.from(m.index); let i = m.n; for (const [x, y, z, r, code] of list) { const st = i; for (let a = 0; a <= M; a++) for (let b = 0; b <= N; b++) { const t = (a / M) * Math.PI, p = (b / N) * TAU, d = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]; for (let q = 0; q < 3; q++) { m.nor[i * 3 + q] = d[q]; m.pos[i * 3 + q] = [x, y, z][q] + d[q] * r; } m.mats[i * 4] = code; i++; } for (let a = 0; a < M; a++) for (let b = 0; b < N; b++) { const o = st + a * (N + 1) + b; ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); } } m.n = n; m.index = n < 65536 ? new Uint16Array(ix) : new Uint32Array(ix); return m; }
const H = (s) => hex(s), eye = (S, x, y, z, r) => { for (const s of [1, -1]) { S.eyes.push([x * s, y, z, r * 1.25, 254], [x * s * 1.12 + 0.2 * r * s, y + r * 0.6, z + r * 0.75, r * 0.42, 253]); } }, dark = (M, i, c) => (M[i * 4] === 254 ? [0.05, 0.04, 0.05] : M[i * 4] === 253 ? [1.6, 1.6, 1.6] : M[i * 4] > 128 ? [0.07, 0.05, 0.06] : c);
const PER_SPECIES=4,FRONTIER_SPECIES=12;
const LITTLE = {
  frog: { zone: 4, name: 'Marsh frog', cell: 0.024, make: () => body((S) => { S.ell(0, [0, 0.12, 0], [0.12, 0.09, 0.15], { k: 0.05 }); S.ell(0, [0, 0.17, 0.11], [0.1, 0.07, 0.08], { k: 0.04 }); for (const s of [1, -1]) { S.ell(0, [s * 0.065, 0.24, 0.12], [0.04, 0.045, 0.04], { k: 0.02 }); S.ell(0, [s * 0.13, 0.08, -0.06], [0.05, 0.06, 0.1], { k: 0.02 }); S.cap(0, [s * 0.1, 0.09, 0.1], [s * 0.14, 0.01, 0.17], 0.026, 0.024, { k: 0.02 }); S.ell(0, [s * 0.15, 0.015, 0.02], [0.05, 0.018, 0.09], { k: 0.02 }); } eye(S, 0.072, 0.25, 0.15, 0.024); }, (x, y, z, M, i) => dark(M, i, y < 0.1 && z > -0.05 ? H('#e8e6a8') : Math.sin(z * 40 + x * 30) > 0.72 ? H('#3f7a34') : H('#7cc24e')), 0.024), jump: 1.1, hop: 0.55, rest: 2.6 },
  hare: { zone: 1, name: 'Snow hare', cell: 0.03, make: () => body((S) => { S.ell(0, [0, 0.2, -0.05], [0.14, 0.16, 0.2], { k: 0.08 }); S.ell(0, [0, 0.36, 0.15], [0.11, 0.11, 0.13], { k: 0.05 }); S.ell(0, [0, 0.25, -0.28], [0.07, 0.07, 0.07], { k: 0.03 }); for (const s of [1, -1]) { S.cap(0, [s * 0.05, 0.44, 0.1], [s * 0.09, 0.72, 0.0], 0.034, 0.026, { k: 0.02 }); S.ell(0, [s * 0.1, 0.08, -0.1], [0.06, 0.09, 0.13], { k: 0.04 }); S.cap(0, [s * 0.06, 0.14, 0.12], [s * 0.06, 0.02, 0.16], 0.036, 0.032, { k: 0.03 }); } eye(S, 0.085, 0.39, 0.21, 0.023); S.ell(0, [0, 0.35, 0.28], [0.02, 0.016, 0.016], { k: 0.003, mat: 1 }); }, (x, y, z, M, i) => dark(M, i, y > 0.66 ? H('#5b5356') : y > 0.45 && Math.abs(x) > 0.03 ? H('#e9dcdc') : H('#f4f2f4')), 0.03), jump: 1.5, hop: 0.6, rest: 1.8 },
  lizard: { zone: 3, name: 'Sand lizard', cell: 0.02, make: () => body((S) => { S.cap(0, [0, 0.075, -0.1], [0, 0.085, 0.1], 0.055, 0.05, { k: 0.03 }); S.ell(0, [0, 0.1, 0.19], [0.055, 0.04, 0.075], { k: 0.03 }); S.chain(0, [[0, 0.07, -0.1], [0.05, 0.045, -0.28], [-0.02, 0.03, -0.45]], [0.045, 0.026, 0.008], { k: 0.02 }); for (const s of [1, -1]) for (const z of [0.08, -0.09]) S.cap(0, [s * 0.03, 0.07, z], [s * 0.13, 0.015, z + 0.04], 0.024, 0.016, { k: 0.02 }); for (let i = 0; i < 6; i++) S.ell(0, [0, 0.13, 0.12 - i * 0.05], [0.012, 0.03, 0.02], { k: 0.01 }); eye(S, 0.046, 0.12, 0.21, 0.016); }, (x, y, z, M, i) => dark(M, i, y > 0.13 ? H('#e2703a') : Math.sin(z * 60) > 0.35 ? H('#c98f45') : H('#efc978')), 0.02), dash: 3.4, rest: 2.2 },
  hedgehog: { zone: 2, name: 'Hedgehog', cell: 0.026, make: () => body((S) => { S.ell(0, [0, 0.15, -0.04], [0.15, 0.14, 0.19], { k: 0.05 }); S.cap(0, [0, 0.11, 0.12], [0, 0.085, 0.25], 0.075, 0.026, { k: 0.04 }); for (let i = 0; i < 46; i++) { const y = 0.1 + (i / 46) * 0.88, a = i * 2.4, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q - 0.15]; if (d[2] > 0.62) continue; S.cap(0, [d[0] * 0.14, 0.15 + d[1] * 0.13, -0.04 + d[2] * 0.18], [d[0] * 0.2, 0.15 + d[1] * 0.19, -0.07 + d[2] * 0.25], 0.018, 0.005, { k: 0.008, mat: 2 }); } for (const s of [1, -1]) { S.ell(0, [s * 0.07, 0.2, 0.13], [0.03, 0.03, 0.015], { k: 0.01 }); for (const z of [0.1, -0.12]) S.ell(0, [s * 0.07, 0.025, z], [0.03, 0.03, 0.04], { k: 0.02 }); } eye(S, 0.045, 0.14, 0.18, 0.017); S.ell(0, [0, 0.095, 0.275], [0.022, 0.02, 0.02], { k: 0.003, mat: 1 }); }, (x, y, z, M, i) => dark(M, i, M[i * 4 + 1] > 90 ? H('#6d5142') : z > 0.08 ? H('#e6c9a2') : H('#8b6a53')), 0.026), dash: 0.7, rest: 1.2 },
  duck: { zone: 0, name: 'Lake duck', cell: 0.026, swim: 1, make: () => body((S) => { S.ell(0, [0, 0.1, -0.02], [0.15, 0.12, 0.23], { k: 0.05 }); S.cap(0, [0, 0.17, -0.2], [0, 0.22, -0.29], 0.06, 0.02, { k: 0.04 }); S.cap(0, [0, 0.14, 0.13], [0, 0.33, 0.17], 0.065, 0.055, { k: 0.04 }); S.ell(0, [0, 0.38, 0.19], [0.085, 0.08, 0.09], { k: 0.03 }); S.ell(0, [0, 0.355, 0.3], [0.045, 0.02, 0.055], { k: 0.006, mat: 2 }); for (const s of [1, -1]) S.ell(0, [s * 0.13, 0.13, -0.05], [0.035, 0.08, 0.16], { k: 0.02 }); eye(S, 0.066, 0.4, 0.245, 0.017); }, (x, y, z, M, i) => dark(M, i, M[i * 4 + 1] > 110 ? H('#f0a53c') : y > 0.29 ? H('#2f8a72') : y > 0.255 && z > 0 ? H('#f6f2e6') : Math.abs(x) > 0.12 ? H('#8c96a8') : z > 0.05 ? H('#a5694c') : H('#e9e2d2')), 0.026), glide: 0.4, rest: 3 },
  squirrel: {
    zone: 0, name: 'Red squirrel', jump: 1.45, hop: 0.42, rest: 1.15, size: 1.35, lod: true,
    make: light => body(S => {
      S.ell(0, [0, 0.21, -0.035], [0.135, 0.18, 0.19], { k: 0.05 });
      S.ell(0, [0, 0.385, 0.115], [0.139, 0.13, 0.14], { k: 0.065 });
      S.ell(0, [0, 0.35, 0.224], [0.087, 0.057, 0.061], { k: 0.03 });
      S.chain(0, [[0, 0.15, -0.15], [0, 0.23, -0.335], [0, 0.46, -0.37], [0, 0.59, -0.26], [0, 0.55, -0.15]],
        [0.054, 0.097, 0.126, 0.11, 0.04], { k: 0.05 });
      for (const side of [-1, 1]) {
        S.cap(0, [side * 0.083, 0.45, 0.08], [side * 0.106, 0.605, 0.04], 0.053, 0.016, { k: 0.024 });
        S.ell(0, [side * 0.108, 0.108, -0.082], [0.09, 0.108, 0.122], { k: 0.035 });
        S.ell(0, [side * 0.115, 0.033, 0.006], [0.05, 0.035, 0.118], { k: 0.016 });
        S.cap(0, [side * 0.105, 0.263, 0.055], [side * 0.04, 0.222, 0.188], 0.046, 0.031, { k: 0.025 });
      }
      eye(S, 0.096, 0.409, 0.211, 0.028);
      S.eyes.push([0, 0.366, 0.283, 0.022, 254]);
    }, (x, y, z, M, i) => {
      const cream = (z > 0.1 && y < 0.38 && Math.abs(x) < 0.092) || (z < -0.1 && y > 0.5 && z > -0.23);
      return dark(M, i, cream ? H('#ffe4ba') : y < 0.07 || y > 0.56 && z > 0 ? H('#843a28') : z < -0.22 ? H('#ca5422') : H('#eb843a'));
    }, light ? 0.036 : 0.025)
  },
  turtle: {
    zone: 4, name: 'Painted turtle', bank: true, dash: 0.48, rest: 2.8, size: 1.5, lod: true,
    make: light => body(S => {
      S.ell(0, [0, 0.137, -0.02], [0.233, 0.16, 0.276], { k: 0.03 });
      S.ell(0, [0, 0.115, -0.02], [0.254, 0.043, 0.298], { k: 0.02 });
      S.cap(0, [0, 0.125, 0.18], [0, 0.195, 0.325], 0.068, 0.08, { k: 0.035 });
      S.ell(0, [0, 0.195, 0.352], [0.096, 0.077, 0.1], { k: 0.035 });
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        S.cap(0, [side * 0.12, 0.1, end * 0.13], [side * 0.21, 0.043, end * 0.19], 0.056, 0.048, { k: 0.018 });
      }
      eye(S, 0.072, 0.221, 0.405, 0.02);
    }, (x, y, z, M, i) => {
      const shell = (x / 0.254) ** 2 + ((z + 0.02) / 0.298) ** 2;
      if (z > 0.265) return dark(M, i, y < 0.178 ? H('#ffda86') : z < 0.348 && y > 0.2 ? H('#ff702f') : H('#59905c'));
      if (shell > 0.79 && y > 0.09) return H('#ffb842');
      if (y < 0.13) return H('#658451');
      const seam = Math.abs(Math.sin(Math.atan2(x, z + 0.02) * 4));
      return shell > 0.26 && (shell < 0.38 || seam < 0.28) ? H('#a3bd54') : H('#336849');
    }, light ? 0.037 : 0.026)
  },
  pika:{zone:1,region:'glacier',frontier:true,name:'Alpine pika',jump:.85,hop:.52,rest:1.55,size:1.45,lod:true,
    make:light=>body(S=>{
      S.ell(0,[0,.18,-.035],[.16,.15,.21],{k:.055});S.ell(0,[0,.32,.13],[.13,.125,.12],{k:.045});
      S.ell(0,[0,.23,-.24],[.055,.054,.051],{k:.025});
      for(const side of [-1,1]){
        S.ell(0,[side*.098,.43,.05],[.062,.083,.04],{k:.022});
        S.ell(0,[side*.09,.092,-.04],[.075,.076,.138],{k:.028});
        S.cap(0,[side*.07,.15,.13],[side*.07,.035,.18],.04,.03,{k:.026});
      }
      eye(S,.105,.343,.195,.022);S.eyes.push([0,.283,.25,.023,254]);
    },(x,y,z,M,i)=>dark(M,i,y<.13?H('#e7ddc5'):y>.42?H('#9b8071'):z>.1?H('#b69a80'):H('#7f776b')),light?.039:.027)},
  otter:{zone:4,region:'delta',frontier:true,name:'River otter',swim:1,glide:.78,rest:1.3,size:1.55,lod:true,
    make:light=>body(S=>{
      S.ell(0,[0,.10,-.03],[.13,.10,.29],{k:.047});
      S.ell(0,[0,.18,.23],[.108,.095,.12],{k:.044});
      S.ell(0,[0,.138,.32],[.085,.061,.088],{k:.030});
      S.chain(0,[[0,.08,-.23],[.04,.08,-.38],[.09,.07,-.54],[.13,.055,-.63]],[.078,.05,.025,.008],{k:.035});
      for(const side of [-1,1]){
        S.ell(0,[side*.08,.23,.202],[.039,.034,.026],{k:.018});
        for(const z of [-.2,.1])S.ell(0,[side*.12,.045,z],[.067,.035,.09],{k:.02});
      }
      eye(S,.077,.21,.285,.021);S.eyes.push([0,.18,.395,.021,254]);
    },(x,y,z,M,i)=>dark(M,i,y<.12&&z>.18?H('#f2d5a6'):y<.07?H('#c39d72'):H('#77553c')),light?.038:.026)}
};
const VB = `attribute vec4 iA, iB; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vD; varying vec3 vP; void main(){ float sd = iA.w, flap = iB.w, t = uTime * iB.x + sd * 20.0; vec3 p = position; float a = sin(t) * flap; vec2 s = vec2(cos(a), sin(a)); float side = sign(p.x + 0.0001); vec3 q = vec3(p.x * s.x, abs(p.x) * s.y, p.z) * iB.y; float h = iB.z; q = vec3(q.x * cos(h) + q.z * sin(h), q.y, -q.x * sin(h) + q.z * cos(h)); vU = vec2(abs(p.x), p.z); vC = vec3(fract(sd * 7.13), fract(sd * 3.7), side); vP = iA.xyz + q; vec4 m = viewMatrix * vec4(vP, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`;
const wings = (frag) => new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: VB, fragmentShader: `${LIGHT} varying vec2 vU; varying vec3 vC, vP; varying float vD; void main(){ ${frag} }` });
const FLY = wings('vec2 q = vU; float up = smoothstep(0.52, 0.48, length((q - vec2(0.45, 0.32)) * vec2(1.0, 1.25))), lo = smoothstep(0.4, 0.36, length((q - vec2(0.32, -0.36)) * vec2(1.1, 1.0))), bd = step(q.x, 0.05) * step(abs(q.y), 0.42), a = max(max(up, lo), bd); if (a < 0.5) discard; vec3 c = vC.x < 0.33 ? vec3(1.0, 0.72, 0.2) : vC.x < 0.66 ? vec3(0.55, 0.72, 1.0) : vec3(1.0, 0.96, 0.92); float rim = max(smoothstep(0.38, 0.5, length((q - vec2(0.45, 0.32)) * vec2(1.0, 1.25))) * up, step(0.86, fract(q.x * 6.0)) * 0.4); c = mix(c, vec3(0.16, 0.1, 0.14), max(rim, bd) * 0.85); vec3 L = c * c * (uSunC * 0.55 + uSky * 0.7); gl_FragColor = vec4(haze(L, vP, vD), 1.0);');
const BIRD = wings('float w = 0.13 * (1.0 - vU.x * 0.8) + 0.02, bod = step(vU.x, 0.09) * step(abs(vU.y), 0.34); float a = max(step(abs(vU.y - vU.x * 0.28 + 0.02), w), bod); if (a < 0.5) discard; vec3 c = mix(vec3(0.97, 0.96, 0.94), vec3(0.25, 0.27, 0.32), step(0.78, vU.x)); if (vC.y > 0.5) c = mix(vec3(0.45, 0.37, 0.33), vec3(0.2, 0.17, 0.18), step(0.7, vU.x)); vec3 L = c * c * (uSunC * 0.5 + uSky * 0.7); gl_FragColor = vec4(haze(L, vP, vD), 1.0);');

export class Wonders {
  constructor(scene, casters) {
    this.scene = scene; this.casters = casters; this.localRain = new LocalRain(scene); this.mat = solid(); this.dep = new THREE.MeshBasicMaterial({ colorWrite: false }); this.small = []; this.geo = {}; this.groups = {}; this.transform = new THREE.Matrix4();
    const quad = new Float32Array([-1, 0, -0.8, 0, 0, -0.8, 0, 0, 0.8, -1, 0, 0.8, 0, 0, -0.8, 1, 0, -0.8, 1, 0, 0.8, 0, 0, 0.8]), flock = (n, mat) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return { g, a, b, m, n }; };
    this.flies = flock(26, FLY); this.fly = Array.from({ length: 26 }, (_, i) => ({ sd: (i * 0.618) % 1, x: 0, z: 0, y: 1, h: i, on: false })); this.birds = flock(22, BIRD); this.flockT = 20; this.flock = null;
    // soft puffs for dust, steam, splashes and sparkles
    const N = 420, pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); this.pa = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.pb = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.pa.setUsage(THREE.DynamicDrawUsage); this.pb.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('iA', this.pa); pg.setAttribute('iB', this.pb); pg.instanceCount = 0; this.pg = pg; this.N = N; this.parts = [];
    this.pm = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iA, iB; varying vec2 vU; varying vec4 vB; varying float vD; varying vec3 vP; void main(){ vU = position.xy; vB = iB; vP = iA.xyz; vec4 m = viewMatrix * vec4(iA.xyz, 1.0); vec2 q = position.xy; if (iB.w >= 4.0) q.x *= 0.07; if (iB.w >= 3.0 && iB.w < 4.0) m += viewMatrix * vec4(q.x, 0.0, -q.y, 0.0) * iA.w; else m.xy += q * iA.w; vD = -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: `${LIGHT} varying vec2 vU; varying vec4 vB; varying float vD; varying vec3 vP; void main(){ float d = length(vU), k = fract(vB.w) , a; vec3 c = vB.rgb; if (vB.w < 1.0) { a = smoothstep(1.0, 0.1, d) * k; c = c * (uSunC * 0.35 + uSky * 0.75); } else if (vB.w < 2.0) { float s = max(0.0, 1.0 - d) * max(max(0.0, 1.0 - abs(vU.x) * 7.0), max(0.0, 1.0 - abs(vU.y) * 7.0)); a = (s + pow(max(0.0, 1.0 - d), 5.0)) * k; c *= 2.2; } else if (vB.w < 4.0) { a = (vB.w < 3.0 ? smoothstep(1.0, 0.75, d) : 1.0 - smoothstep(0.025, 0.13, abs(d - 0.84))) * k; c *= uSunC * 0.5 + uSky * 0.7; } else { a = smoothstep(1.0, 0.2, abs(vU.y)) * k * 0.6; c = uSky * 1.5; } gl_FragColor = vec4(haze(c, vP, vD), a); }` })); this.pm.frustumCulled = false; this.pm.renderOrder = 9; scene.add(this.pm);
    // rainbow and winter lights: big quiet shapes in the sky
    this.bow = new THREE.Mesh(new THREE.RingGeometry(150, 180, 90, 1, 0, Math.PI), new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vR; void main(){ vR = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uK; varying vec3 vR; void main(){ float t = (length(vR.xy) - 150.0) / 30.0; vec3 c = clamp(vec3(1.5 - abs(t - 0.86) * 5.0 + 0.0, 1.35 - abs(t - 0.52) * 4.4, 1.4 - abs(t - 0.24) * 5.0), 0.0, 1.0); c.r += clamp(0.6 - abs(t - 0.08) * 8.0, 0.0, 1.0) * 0.6; float e = smoothstep(0.0, 0.14, t) * smoothstep(1.0, 0.86, t) * smoothstep(0.0, 34.0, vR.y); gl_FragColor = vec4(c * e * uK * 0.34, 1.0); }' })); this.bow.visible = false; this.bow.frustumCulled = false; this.bow.renderOrder = 6; scene.add(this.bow);
    this.aur = new THREE.Mesh(new THREE.CylinderGeometry(260, 260, 120, 80, 1, true), new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU = uv; vec3 p = position + vec3(cameraPosition.x, 92.0, cameraPosition.z); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }', fragmentShader: 'uniform float uK, uTime; uniform sampler2D uNoise; varying vec2 vU; void main(){ float x = vU.x * 3.0, w = texture2D(uNoise, vec2(x * 0.5 + uTime * 0.004, uTime * 0.006)).g; float base = 0.12 + w * 0.42, y = (vU.y - base) / (0.28 + 0.4 * texture2D(uNoise, vec2(x * 1.7, uTime * 0.012)).r); float ray = 0.45 + 0.75 * texture2D(uNoise, vec2(x * 5.0 + uTime * 0.02, 0.3)).b; float a = smoothstep(0.0, 0.06, y) * pow(max(0.0, 1.0 - y), 1.7) * ray * smoothstep(0.3, 0.62, texture2D(uNoise, vec2(x * 0.33 + 0.2, uTime * 0.003)).a + 0.12); vec3 c = mix(vec3(0.12, 1.0, 0.55), vec3(0.55, 0.25, 1.0), smoothstep(0.15, 0.8, y)); gl_FragColor = vec4(c * a * uK * 0.8, 1.0); }' })); this.aur.visible = false; this.aur.frustumCulled = false; this.aur.renderOrder = 5; scene.add(this.aur);
    this.star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uK; varying vec2 vU; void main(){ float a = pow(vU.x, 3.0) * smoothstep(0.5, 0.0, abs(vU.y - 0.5)) * uK; gl_FragColor = vec4(vec3(1.0, 0.95, 0.8) * a * 3.0, 1.0); }' })); this.star.visible = false; this.star.frustumCulled = false; this.star.renderOrder = 7; scene.add(this.star); this.now = {}; this.seenAt = {};
  }
  // One draw per species. The shadow pass reads the same transforms.
  group(k, T, light) {
    const key = light && T.lod ? k + '-light' : k;
    const geo = this.geo[key] ??= T.make(light);
    let group = this.groups[k];
    if (!group) {
      const m = new THREE.InstancedMesh(geo, this.mat, FRONTIER_SPECIES), c = new THREE.InstancedMesh(geo, this.dep, FRONTIER_SPECIES);
      c.instanceMatrix = m.instanceMatrix;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = c.frustumCulled = false;
      m.visible = c.visible = false;
      this.scene.add(m); this.casters.add(c);
      group = this.groups[k] = { m, c };
    }
    group.m.geometry = group.c.geometry = geo;
    return group;
  }
  reset(w, light = false) {
    this.localRain.reset(); this.small = []; this.w = w; this.wakeIn = 0; this.flock = null; this.parts = [];
    this.whaleT = 50; this.rained = 0; this.bowT = 0; this.now = {};
    for (const f of this.fly) f.on = false;
    for (const k in this.groups) this.groups[k].m.visible = this.groups[k].c.visible = false;
    let i = 0;
    for (const k in LITTLE) {
      const T = LITTLE[k];if(T.frontier&&!w.land.frontier)continue;
      for (let q = 0; q < (T.frontier?6:w.land.frontier?FRONTIER_SPECIES:PER_SPECIES); q++) {
        const at = this.spot(T, (w.seed % 97) + i * 31 + q * 7);
        if (!at) continue;
        const group = this.group(k, T, light);
        this.small.push({ k, T, group, visible: false, x: at[0], z: at[1], hx: at[0], hz: at[1],
          h: q * 2.1, y: 0, t: q * 0.7, act: 0, sd: i * 1.7 + q, s: T.size ?? 1.25 });
      }
      i++;
    }
    this.light = light;
  }
  spot(T, s) { const L = this.w.land, r = (n) => { const x = Math.sin(s * 12.9 + n * 78.2) * 43758.5; return x - Math.floor(x); }; if(T.region&&L.frontier){const q=L.regions.find(r=>r.k===T.region);if(!q)return null;for(let i=0;i<360;i++){const x=q.x+(r(i*2)-.5)*q.r*1.45,z=q.z+(r(i*2+1)-.5)*q.r*1.45,h=L.height(x,z);if(Math.hypot(x-q.x,z-q.z)<q.r*.75&&(T.swim?h<-.35&&h>-1.8:h>.18&&h<6.5))return [x,z];}return null;}if(T.swim){if(L.frontier&&s%3!==0){const delta=L.regions.find(q=>q.zone===4);for(let i=0;i<90;i++){const x=delta.x+(r(i*2)-.5)*delta.r,z=delta.z+(r(i*2+1)-.5)*delta.r;if(L.height(x,z)<-.45&&L.height(x,z)>-2)return [x,z];}}const q=L.lake;return [q[0]+(r(1)-.5)*q[2]*.7,q[1]+(r(2)-.5)*q[2]*.7];} for (let i = 0; i < (T.bank ? 600 : 160); i++) { const x = (r(i*2)-.5)*(L.frontier?224:100), z=(r(i*2+1)-.5)*(L.frontier?224:100), h = L.height(x, z); if ((T.bank ? h > -0.06 && h < 0.29 : h > 0.18 && h < 5) && L.zoneOf(x, z) === T.zone) return [x, z]; } return null; }
  add(p) { if (this.parts.length < this.N) this.parts.push({ vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 1, s0: 0.2, s1: 0.4, a: 1, kind: 0, c: [1, 1, 1], ...p }); }
  burst(n, f) { for (let i = 0; i < n; i++) this.add(f(i, i * 2.399, Math.random())); }
  ripple(x, z, radius, life) {
    this.add({ x, z, y: 0.012, kind: 3, c: [0.74, 0.97, 1], a: 0.84, s0: radius * 0.22, s1: radius, life });
  }
  waterLife(dt, focus, dist, land) {
    this.wakeIn -= dt;
    if (this.wakeIn > 0) return;
    this.wakeIn = 0.28;
    const w = this.w, radius = Math.min(22, dist * 0.9);
    let left = 8;
    w.around(focus.x, focus.z, radius, c => {
      if (left && c.swim && !c.held && c.dying == null && c.v > 0.25 && land.height(c.x, c.z) < 0) {
        this.ripple(c.x, c.z, 0.52 + c.p.scale * 0.52, 1.15);
        left--;
      }
    });
    // Duck wakes are centered behind moving bodies. Global rain rings now
    // run in the water shader, so weather cannot flood this CPU particle pool.
    for(const s of (this.small??[]))if(left&&s.visible&&s.T.swim&&s.act>0&&land.height(s.x,s.z)<-.04){
      this.ripple(s.x-Math.sin(s.h)*.27,s.z-Math.cos(s.h)*.27,.42,1.05);left--;
    }
  }
  splash(x, z, k = 1) { this.burst(Math.round(16 * k), (i, a, r) => ({ x, y: 0.05, z, vx: Math.cos(a) * r * 2.2 * k, vz: Math.sin(a) * r * 2.2 * k, vy: 2 + r * 3 * k, g: -9, life: 0.8, s0: 0.07 * k, s1: 0.02, c: [0.85, 0.95, 1], kind: 2 })); this.burst(6, (i, a) => ({ x, y: 0.05, z, vx: Math.cos(a) * 0.9 * k, vz: Math.sin(a) * 0.9 * k, life: 1.1, s0: 0.3 * k, s1: 0.9 * k, a: 0.5, c: [0.95, 1, 1] })); }
  tick(dt, rate, cam, focus, dist, t, calm = false, light = false) {
    const w = this.w; if (!w) return; const L = w.land, near = dist < 46, spd = Math.min(rate, 2.5), night = w.night, zone = L.zoneOf(focus.x, focus.z); this.now = {};
    if (near && rate > 0 && !calm) this.waterLife(dt, focus, dist, L);
    if (this.light !== light) {
      for (const k in this.groups) if (LITTLE[k].lod) this.group(k, LITTLE[k], light);
      this.light = light;
    }
    for (const k in this.groups) this.groups[k].m.count = 0;
    // the little ones
    for (const s of this.small) {
      const T = s.T, d = Math.hypot(s.x - focus.x, s.z - focus.z);
      s.visible = near && d < dist * 1.4 + 12;
      if (!s.visible) continue;
      const q = dt * spd;
      s.t -= q;
      if (s.act > 0) {
        const step = Math.min(q, s.act) * s.run;
        s.act = Math.max(0, s.act - q);
        s.x += Math.sin(s.h) * step; s.z += Math.cos(s.h) * step;
      }
      if (s.t <= 0 && q > 0) {
        let foe = null;
        if (T.jump || T.dash) w.around(s.x, s.z, 2.6, c => { if (!c.held && c.dying == null) foe = c; });
        const back = Math.hypot(s.x - s.hx, s.z - s.hz) > 6, r = Math.sin(t * 17.3 + s.sd * 5);
        s.h = foe ? Math.atan2(s.x - foe.x, s.z - foe.z) : back ? Math.atan2(s.hx - s.x, s.hz - s.z) + r * 0.4 : s.h + r * 1.6;
        const len = T.jump ? T.hop : T.dash ? 0.5 + 0.3 * r : 2.4;
        const v = T.jump ? T.jump / T.hop : T.dash ?? T.glide;
        const h = L.height(s.x + Math.sin(s.h) * v * len, s.z + Math.cos(s.h) * v * len);
        const ok = T.swim ? h < -0.35 : T.bank ? h > -0.1 && h < 0.4 : h > (T.zone === 4 ? -0.3 : 0.12) && h < 6;
        if (ok) { s.act = s.len = len; s.run = v; } else s.h += 1.9;
        s.t = len + (foe ? 0.05 : T.rest * (0.4 + Math.abs(r)) * (night > 0.5 && T.zone !== 4 ? 3 : 1));
      }
      s.sh = s.sh == null ? s.h : s.sh + wrap(s.h - s.sh) * (1 - Math.exp(-9 * dt));
      const jump = T.jump && s.act > 0 ? Math.sin((1 - s.act / s.len) * Math.PI) : 0;
      const ground = T.swim ? -0.05 + 0.02 * Math.sin(t * 2 + s.sd) : Math.max(-0.1, L.height(s.x, s.z));
      s.y = ground + jump * 0.42;
      const wob = s.act > 0 && T.dash ? (T.bank ? Math.sin(t * 9 + s.sd) * 0.09 : Math.sin(t * 34) * 0.14) : 0;
      const sq = 1 + (jump > 0 ? 0.12 : 0.025 * Math.sin(t * 5 + s.sd));
      const a = s.sh + wob, c = Math.cos(a) * s.s, si = Math.sin(a) * s.s;
      // Point up at takeoff, then tip forward for landing.
      const pitch = jump ? (0.5 - s.act / s.len) * 0.9 : 0, sp = Math.sin(pitch), cp = Math.cos(pitch);
      this.transform.set(c, si * sp, si * cp, s.x,
        0, s.s * sq * cp, -s.s * sp, s.y,
        -si, c * sp, c * cp, s.z, 0, 0, 0, 1);
      s.group.m.setMatrixAt(s.group.m.count++, this.transform);
      if (d < 9 && dist < 20) this.now['little:' + s.k] = s;
    }
    for (const k in this.groups) {
      const { m, c } = this.groups[k];
      c.count = m.count;
      c.visible = m.visible = m.count > 0;
      if (m.count) m.instanceMatrix.needsUpdate = true;
    }
    // butterflies over flowers, dragonflies over pools
    const day = 1 - night, want = near && w.si !== 3 && w.weather.kind !== 'rain' && zone !== 1 ? (zone === 3 ? 4 : 16) * smooth(0.2, 0.7, day) : 0, F = this.flies; let n = 0;
    for (let i = 0; i < this.fly.length; i++) { const f = this.fly[i];
      if (i < want && (!f.on || Math.hypot(f.x - focus.x, f.z - focus.z) > 17)) { const a = i * 2.4 + t, R = 4 + 11 * f.sd; f.x = focus.x + Math.cos(a) * R; f.z = focus.z + Math.sin(a) * R; f.on = L.height(f.x, f.z) > 0.05 || zone === 4; f.y = 0; f.lift = 0; f.check = f.sd * 0.2; }
      if (!f.on || i >= want) { if (i >= want) f.on = false; continue; }
      f.h += (Math.sin(t * 0.9 + f.sd * 40) + Math.sin(t * 2.3 + f.sd * 17)) * dt * 1.7;
      // Stagger proximity checks and lift away from a moving herd.
      f.check -= dt;
      if (f.check <= 0 && rate > 0 && !calm) {
        f.check = 0.22;
        let closest = 2.25;
        w.around(f.x, f.z, 1.5, c => {
          if (c.held || c.dying != null || c.v < 0.45) return;
          const dx = f.x - c.x, dz = f.z - c.z, d = dx * dx + dz * dz;
          if (d < closest) { closest = d; f.away = Math.atan2(dx, dz); f.lift = 1; }
        });
      }
      f.lift = Math.max(0, f.lift - dt * 0.95);
      if (f.lift) f.h += wrap(f.away - f.h) * (1 - Math.exp(-dt * 9 * f.lift));
      const v = 0.75 + 1.95 * f.lift; f.x += Math.sin(f.h) * v * dt; f.z += Math.cos(f.h) * v * dt;
      const gy = Math.max(0, L.height(f.x, f.z)) + 0.45 + f.lift * 1.25 + 0.35 * Math.sin(t * 1.3 + f.sd * 30) + 0.12 * Math.sin(t * 5 + f.sd * 9); f.y = f.y ? damp(f.y, gy, 5, dt) : gy;
      F.a.setXYZW(n, f.x, f.y, f.z, f.sd); F.b.setXYZW(n, 15 + f.sd * 6, 0.11 + 0.05 * f.sd, f.h, 0.95); n++;
    }
    F.g.instanceCount = n; F.m.visible = n > 0; F.a.needsUpdate = F.b.needsUpdate = true; if (n > 6 && dist < 16) this.now.flies = 1;
    // birds: gulls by day, geese heading south in autumn
    const B = this.birds; this.flockT -= dt * spd; if (!this.flock && this.flockT < 0 && night < 0.3) { const geese = w.si === 2, a = Math.random() * TAU; this.flock = { geese, n: geese ? 17 : 9, a, x: focus.x - Math.sin(a) * 75, z: focus.z - Math.cos(a) * 75, t: 0, y: geese ? 13 : 9 }; } let m = 0; const K = this.flock; if (K) { const v = K.geese ? 6.4 : 5; K.t += dt * Math.min(spd, 1.6); if (!K.geese) K.a += Math.sin(K.t * 0.25) * 0.05 * dt; K.x += Math.sin(K.a) * v * dt; K.z += Math.cos(K.a) * v * dt; for (let i = 0; i < K.n; i++) { const row = K.geese ? Math.ceil(i / 2) : 0, sd = i % 2 ? 1 : -1, ox = K.geese ? sd * row * 1.25 : Math.sin(i * 5.1 + K.t * 0.3) * 6, oz = K.geese ? -row * 1.2 : Math.cos(i * 3.3 + K.t * 0.22) * 6, c = Math.cos(K.a), s = Math.sin(K.a), sd2 = K.geese ? 0.7 + ((i * 0.618) % 1) * 0.29 : ((i * 0.618) % 1) * 0.13; B.a.setXYZW(m, K.x + ox * c + oz * s, K.y + Math.sin(K.t + i) * 0.35, K.z - ox * s + oz * c, sd2); B.b.setXYZW(m, K.geese ? 6.5 : 4 + (i % 3), K.geese ? 1.25 : 0.8, K.a, i % 4 === 0 && !K.geese ? 0.16 : 0.62); m++; } const d = Math.hypot(K.x - focus.x, K.z - focus.z); if (d < 24 && K.geese) this.now.geese = 1; if (K.t > 34 && d > 60) { this.flock = null; this.flockT = K.geese ? 50 : 30 + Math.random() * 40; } } B.g.instanceCount = m; B.m.visible = m > 0; B.a.needsUpdate = B.b.needsUpdate = true;
    // a whale, now and then, out beyond the shore
    if (!this.whale) { const g = body((S) => { S.chain(0, [[0, 0, 1.9], [0, 0.1, 0.6], [0, 0.05, -0.9], [0, 0.0, -2.2], [0, 0.05, -3.1]], [0.75, 1.0, 0.85, 0.42, 0.16], { k: 0.3 }); S.ell(0, [0, -0.3, 1.9], [0.8, 0.5, 1.0], { k: 0.3 }); for (const s of [1, -1]) { S.ell(0, [s * 0.55, 0.05, -3.4], [0.62, 0.09, 0.32], { k: 0.12, rot: [0, s * 28, 0] }); S.ell(0, [s * 1.25, -0.35, 0.7], [0.72, 0.1, 0.32], { k: 0.12, rot: [0, s * 24, s * -18] }); } S.ell(0, [0, 1.0, -0.9], [0.09, 0.28, 0.3], { k: 0.15 }); eye(S, 0.88, 0.0, 1.55, 0.1); }, (x, y, z, M, i) => dark(M, i, y < -0.18 && z > -1.4 ? (Math.sin(x * 16) > 0.55 && z > 0.2 ? H('#b9cdd6') : H('#eaf2f2')) : H('#6f9dbb')), 0.13); this.whale = new THREE.Mesh(g, this.mat); this.whale.frustumCulled = false; this.whale.matrixAutoUpdate = false; this.whale.visible = false; this.scene.add(this.whale); }
    this.whaleT -= dt * Math.min(spd, 1.5); if (this.whaleT < 0 && !this.wh) { const a = Math.atan2(focus.x - cam.position.x, focus.z - cam.position.z) + (Math.random() - 0.5) * 0.5; let R = 20; while (R < 120 && (L.height(focus.x + Math.sin(a) * R, focus.z + Math.cos(a) * R) > -2.2 && Math.max(Math.abs(focus.x + Math.sin(a) * R), Math.abs(focus.z + Math.cos(a) * R)) < L.bound)) R += 3; this.wh = { x: focus.x + Math.sin(a) * (R + 7), z: focus.z + Math.cos(a) * (R + 7), h: a + 1.57, t: 0, R }; } const W = this.wh; this.whale.visible = !!W; if (W) { W.t += dt * 0.42; const k = W.t, y = Math.sin(clamp(k / 1) * Math.PI) * 4.6 - 2.6, pi = -(0.95 - k * 1.9), s = 1.35, c = Math.cos(W.h), q = Math.sin(W.h), f = k * 7 - 3.5; if (!W.in && k > 0.08) { W.in = 1; this.splash(W.x - q * 1.6, W.z - c * 1.6, 3.4); } if (!W.out && k > 0.84) { W.out = 1; this.splash(W.x + q * 2.6, W.z + c * 2.6, 4.4); } const cp = Math.cos(pi), sp = Math.sin(pi); this.whale.matrix.set(c * s, q * sp * s, q * cp * s, W.x + q * f, 0, cp * s, -sp * s, y, -q * s, c * sp * s, c * cp * s, W.z + c * f, 0, 0, 0, 1); this.whale.matrixWorld.copy(this.whale.matrix); if (k > 0.2 && k < 0.9 && W.R < 60) this.now.whale = 1; if (k > 1) { this.wh = null; this.whaleT = 70 + Math.random() * 80; } }
    // after rain, a rainbow
    const wet = w.weather.kind === 'rain' ? w.weather.k : 0; if (wet > 0.7) this.rained = 1; if (this.rained && wet < 0.45) { this.rained = 0; if (night < 0.2) this.bowT = 26; } this.bowT = Math.max(0, this.bowT - dt * Math.min(spd, 1.5)); const bk = smooth(0, 5, this.bowT) * smooth(26, 21, this.bowT) * day; this.bow.visible = bk > 0.01; if (bk > 0.01) { const s = U.uSun.value; this.bow.position.set(focus.x - s.x * 300, -60, focus.z - s.z * 300); this.bow.lookAt(cam.position.x, -60, cam.position.z); this.bow.material.uniforms.uK.value = bk; if (bk > 0.5) this.now.rainbow = 1; }
    const ak = smooth(0.6, 1, night) * (w.si === 3 ? 1 : zone === 1 ? 0.8 : 0) * (w.weather.kind === 'clear' || w.weather.kind === 'wind' ? 1 : 0.15); this.ak = damp(this.ak ?? 0, ak, 0.8, dt); this.aur.visible = this.ak > 0.02; this.aur.material.uniforms.uK.value = this.ak; if (this.ak > 0.4) this.now.aurora = 1;
    if (night > 0.7 && !this.sh && Math.random() < dt * 0.05) this.sh = { t: 0, a: Math.atan2(focus.x - cam.position.x, focus.z - cam.position.z) + (Math.random() - 0.5) * 0.8, y: 0.18 + Math.random() * 0.2, d: Math.random() < 0.5 ? 1 : -1 }; const Q = this.sh; this.star.visible = !!Q; if (Q) { Q.t += dt * 1.3; const R = 300, a = Q.a + Q.d * (Q.t - 0.5) * 0.35, y = R * (Q.y - Q.t * 0.1); this.star.position.set(cam.position.x + Math.sin(a) * R, cam.position.y + y, cam.position.z + Math.cos(a) * R); this.star.lookAt(cam.position); this.star.rotateZ(Q.d > 0 ? 0.28 : Math.PI - 0.28); this.star.scale.set(46, 1.3, 1); this.star.material.uniforms.uK.value = Math.sin(clamp(Q.t) * Math.PI); this.now.shooting = 1; if (Q.t > 1) this.sh = null; }
    // steam on the spring, dust devils in the heat, rain where you asked for it
    const sp = w.marks.find((q) => q.k === 'spring'); if (sp && near && Math.hypot(sp.x - focus.x, sp.z - focus.z) < 30) { const y = L.height(sp.x, sp.z) + 0.2; if (Math.random() < dt * 9) { const a = Math.random() * TAU, R = Math.random() * 1.2; this.add({ x: sp.x + Math.cos(a) * R, y, z: sp.z + Math.sin(a) * R, vy: 0.55, vx: 0.12, life: 3, s0: 0.35, s1: 1.1, a: 0.24, c: [1, 1, 1] }); } }
    if (near && zone === 3 && (w.weather.kind === 'heat' || w.weather.kind === 'wind') && !this.dev && Math.random() < dt * 0.12) { const a = Math.random() * TAU; this.dev = { x: focus.x + Math.cos(a) * 11, z: focus.z + Math.sin(a) * 11, a: a + 2.6, t: 0 }; } const D = this.dev; if (D) { D.t += dt; D.a += Math.sin(D.t) * dt * 0.7; D.x += Math.cos(D.a) * dt * 1.6; D.z += Math.sin(D.a) * dt * 1.6; const g = Math.max(0, L.height(D.x, D.z)); for (let i = 0; i < 3; i++) { const y = Math.random() ** 0.7 * 4.2, a = D.t * 9 + y * 2 + i * 2.1, R = 0.18 + y * 0.24; this.add({ x: D.x + Math.cos(a) * R, y: g + y, z: D.z + Math.sin(a) * R, vx: -Math.sin(a) * 2.4, vz: Math.cos(a) * 2.4, vy: 0.9, life: 0.55, s0: 0.16, s1: 0.5, a: 0.34, c: [0.95, 0.76, 0.5] }); } this.now.devil = 1; if (D.t > 15 || L.zoneOf(D.x, D.z) !== 3) this.dev = null; }
    this.localRain.update(w,focus,dist,calm,light);
    let j = 0; for (let i = 0; i < this.parts.length; i++) { const p = this.parts[i]; p.t += dt; if (p.t >= p.life) continue; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.t / p.life; this.pa.setXYZW(j, p.x, p.y, p.z, lerp(p.s0, p.s1, k)); this.pb.setXYZW(j, p.c[0], p.c[1], p.c[2], p.kind + clamp(p.a * Math.min(1, k * 6) * (1 - k), 0, 0.99)); this.parts[j++] = p; } this.parts.length = j; this.pg.instanceCount = j; this.pm.visible = j > 0; if(j>0)for(const a of [this.pa,this.pb]){a.clearUpdateRanges();a.addUpdateRange(0,j*4);a.needsUpdate=true;}
  }
}
export { LITTLE };
