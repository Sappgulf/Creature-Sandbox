// How a creature's surface is drawn: coat pattern, fur, eyes, mouth and rare gifts.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';
import { BONES } from '../art/body.js';
export const NB = BONES.length, GENE = NB * 3, ROW = GENE + 14, MAXC = 192;

export const poseData = new Float32Array(ROW * MAXC * 4);
export const poseTex = new THREE.DataTexture(poseData, ROW, MAXC, THREE.RGBAFormat, THREE.FloatType); poseTex.minFilter = poseTex.magFilter = THREE.NearestFilter;

// Keep dirty rows until Three confirms an upload. A small close-up can send
// a few whole RGBA rows; a crowded view still uses one efficient full upload.
const dirty = new Uint8Array(MAXC);
let dirtyCount = 0, initialUpload = true;
export function markPoseRow(row) { if (!dirty[row]) { dirty[row] = 1; dirtyCount++; } }
poseTex.onUpdate = () => { dirty.fill(0); dirtyCount = 0; initialUpload = false; };
export function flushPoseRows() {
  if (!dirtyCount) return 0;
  poseTex.clearUpdateRanges();
  const partial = !initialUpload && dirtyCount <= 8;
  if (partial) for (let i = 0; i < MAXC; i++) if (dirty[i]) poseTex.addUpdateRange(i * ROW * 4, ROW * 4);
  poseTex.needsUpdate = true;
  return (partial ? dirtyCount : MAXC) * ROW * 16;
}

// what one animal looks like, sent once for each animal drawn
const GENES = /* glsl */ `uniform vec4 uG[13];
#define g0 uG[0]
#define g1 uG[1]
#define g2 uG[2]
#define g3 uG[3]
#define g4 uG[4]
#define g5 uG[5]
#define g6 uG[6]
#define g7 uG[7]
#define g8 uG[8]
#define g9 uG[9]
#define g10 uG[10]
#define g11 uG[11]
#define g12 uG[12]
`;
const SKIN = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D uPose; attribute vec4 aBone, aWeight, aInfo, aMat; attribute vec2 aEye; attribute float aRow;
mat4 boneM(float b) { int i = int(b + 0.5) * 3, r = int(aRow + 0.5); vec4 a = texelFetch(uPose, ivec2(i, r), 0), c = texelFetch(uPose, ivec2(i + 1, r), 0), d = texelFetch(uPose, ivec2(i + 2, r), 0); return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0); }
mat4 skinM() { return boneM(aBone.x) * aWeight.x + boneM(aBone.y) * aWeight.y + boneM(aBone.z) * aWeight.z + boneM(aBone.w) * aWeight.w; }
`;
const VERT = /* glsl */ `${SKIN}${GENES}
varying vec3 vP, vN, vR, vRN; varying vec4 vI, vM; varying vec2 vE; varying float vD, vS;
uniform float uShells, uTime, uWind;
void main() {
  vec3 pos = position; vR = position; vRN = normal; vI = aInfo; vM = aMat; vE = aEye; vS = 0.0;
  mat4 m = skinM(); vec3 n = normalize(mat3(m) * normal);
  #ifdef FUR
    vS = (float(gl_InstanceID) + 1.0) / uShells; float len = g11.x * aInfo.y * (1.-g10.x*.32);
    vec3 comb = normalize(vec3(0.0, -0.55, -0.85)); comb -= normal * dot(comb, normal); pos += (normal * vS + comb * vS * vS * (0.9+g10.x*.60)) * len;
    vec4 w = m * vec4(pos, 1.0); w.xyz += vec3(sin(uTime * 2.3 + w.x * 2.0 + w.z), 0.0, cos(uTime * 1.9 + w.z * 2.0)) * vS * vS * len * 0.16 * uWind * (1.-g10.x*.62);
  #else
    vec4 w = m * vec4(pos, 1.0);
  #endif
  vP = w.xyz; vN = n; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `${LIGHT}${GENES}
precision highp sampler3D; uniform sampler3D uN3, uSpot;
varying vec3 vP, vN, vR, vRN; varying vec4 vI, vM; varying vec2 vE; varying float vD, vS;
uniform float uUnder; float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = p - i; return textureLod(uN3, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0, 0.0).r; }
float spots(vec3 p, float fill) { return smoothstep(fill + 0.06, fill - 0.06, textureLod(uSpot, p / 8.0, 0.0).r * 1.5); }
vec3 coat(out float glow, out float gloss) {
  vec3 p = vR; float r = g7.x, yb = g7.y, bl = g7.z, seed = g11.z * 40.0; glow = 0.0; gloss = 0.0;
  vec3 q = vec3(abs(p.x), p.y, p.z), s = p + seed; float n = vn(p * 7.0 + seed), m = 0.0, id = g1.w, gr = g3.w;
  float back = smoothstep(yb - r * 0.2, yb + r * 0.75, p.y), rear = smoothstep(bl * 0.3, -bl, p.z), headK = smoothstep(g8.z * 1.15, g8.z * 0.95, length(p - vec3(0.0, g8.x, g8.y)));
  if (id < 0.5) m = 0.0;
  else if (id < 1.5) m = smoothstep(0.52, 0.56, vn(vec3(q.x * 0.4, p.yz) * gr * 0.62 + seed) * 0.8 + vn(p * gr * 1.7 + seed) * 0.2);
  else if (id < 2.5) m = spots(s * gr * 0.95, 0.47) * (0.35 + 0.65 * back);
  else if (id < 3.5) { float w = p.z * gr * 3.0 + (n - 0.5) * 2.6 + q.x * 2.0 - p.y * 1.2; m = smoothstep(0.1, 0.42, sin(w)) * smoothstep(yb - r * 1.0, yb + r * 0.2, p.y); m = max(m, smoothstep(0.2, 0.5, sin(p.y * gr * 5.5 + n * 2.0)) * smoothstep(yb - r * 0.7, yb - r * 1.1, p.y)); }
  else if (id < 4.5) m = smoothstep(0.02, 0.09, p.y - (yb + r * (0.18 + (n - 0.5) * 0.5)) + 0.06 * sin(p.z * 9.0 + seed)) * (1.0 - headK * 0.7);
  else if (id < 5.5) { float t = p.z < -bl - r * 0.4 ? p.z * 1.0 : p.y; m = smoothstep(-0.05, 0.25, sin((p.z < -bl - r * 0.4 ? p.z * 26.0 : (p.y < yb - r * 0.6 ? p.y * 30.0 : p.z * gr * 2.4 + 1.0)) + n)); }
  else if (id < 6.5) { vec3 e = p - vec3(0.0, g8.x + g8.z * 0.08, g8.y + g8.z * 0.65); m = headK * smoothstep(1.0, 0.85, length(vec3(abs(e.x) - g8.z * 0.36, e.y * 1.35, e.z * 0.8)) / (g8.z * 0.72)); m = max(m, smoothstep(g7.w * 0.62, g7.w * 0.5, p.y + (n - 0.5) * 0.08)); m = max(m, smoothstep(-bl - r * 0.9 - 0.12, -bl - r * 0.9 - 0.2, p.z)); }
  else m = smoothstep(0.62, 0.66, vn(s * gr * 5.0)) * 0.9;
  float under = smoothstep(yb - r * 0.1, yb - r * 0.62, p.y + (n - 0.5) * 0.05) * smoothstep(g7.w * 0.75, g7.w * 0.95, p.y) * (1.0 - headK);
  under = max(under, headK * smoothstep(g8.x - g8.z * 0.18, g8.x - g8.z * 0.55, p.y)); under = max(under, 0.75 * headK * smoothstep(g8.z * 0.42, g8.z * 0.2, q.x) * smoothstep(g8.y + g8.z * 0.8, g8.y + g8.z * 1.1, p.z));
  vec3 c = g0.rgb * (0.9 + 0.2 * n) * mix(1.0, 0.86, back * 0.6); c = mix(c, g2.rgb, under * 0.92); c = mix(c, g1.rgb, clamp(m * g2.w, 0.0, 1.0) * (1.0 - under * 0.75));
  float mg = g4.w;
  if (mg > 0.5 && mg < 1.5) { float sp = spots(s * 5.2, 0.3) * back; float line = smoothstep(0.03, 0.0, abs(p.y - (yb + r * 0.35 + 0.03 * sin(p.z * 14.0)))) * (1.0 - headK); glow = (sp + line) * (0.65 + 0.35 * sin(uTime * 1.7 + p.z * 5.0 + seed)); }
  if (mg > 1.5 && mg < 2.5) { gloss = 0.6; c = mix(c, 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.62) + dot(vN, vec3(0.35, 0.6, 0.2)) + n * 0.2)), 0.16); }
  if (mg > 2.5 && mg < 3.5) { float cr = vn(p * 6.0 + seed); float v = smoothstep(0.06, 0.0, abs(cr - 0.5)) * (0.4 + 0.6 * back); glow = v * (0.75 + 0.25 * sin(uTime * 2.6 + cr * 20.0)); c = mix(c, g1.rgb, v); }
  if (mg > 4.5 && mg < 5.5) { float st = smoothstep(0.86, 0.96, vn(p * 24.0 + seed)) * back; glow = st * (0.6 + 0.4 * sin(uTime * 3.0 + p.x * 60.0 + p.z * 40.0)); c = mix(c, g1.rgb, back * 0.75); }
  if (mg > 5.5) {
    // Pale crescents along the coat, visibly unlike scattered Starry dots.
    vec2 uv=vec2(fract(p.z*3.8+seed)-.5,(p.y-yb)*2.8-.35);
    float outer=1.-smoothstep(.20,.25,length(uv)),inner=1.-smoothstep(.16,.21,length(uv-vec2(.095,.035)));
    float cres=max(0.,outer-inner)*back*(1.-headK);
    c=mix(c,vec3(.78,.91,1.),cres*.94);glow=cres*(.28+.10*sin(uTime*1.1+p.z*2.));
    gloss=.25;
  }
  return c;
}
void main() {
  if (g11.w < 0.999 && h31(floor(vR * 34.0)) > g11.w) discard;
  float mat = vI.x > 0.9 ? 5.0 : 0.0; vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float ao = vI.z, glow = 0.0, gloss = 0.0, spec = 0.0; vec3 c;
  #ifdef FUR
    if (mat > 4.5 || max(max(vM.x, vM.y), max(vM.z, vM.w)) > 0.42) discard; float ln0 = vI.y * g11.x, dens = mix(74.0, 46.0, clamp(g11.x * 9.0, 0.0, 1.0)); vec3 fp = vR * dens, rn = normalize(vRN), fr = fract(fp) - 0.5; float h = h31(floor(fp)); if (ln0 < 0.002 + h * 0.007) discard; fr -= rn * dot(fr, rn); if (length(fr) > 0.74 * (1.0 - vS * 0.8) * (0.62 + 0.5 * h)) discard; float longK = clamp(ln0 * 24.0, 0.0, 1.0);
  #endif
  if (mat > 4.5 && mat < 5.5) {
    // the eye: iris, pupil, two glints, lids
    vec2 e = vE; float R = length(e); vec2 lk = g6.zw * 0.24; vec2 q = e - lk; float d = length(q); float pr = 0.42 + 0.2 * g5.w + 0.075 * uNight;
    vec3 ir = g5.rgb * (0.55 + 0.9 * smoothstep(0.5, -0.6, q.y)); c = mix(vec3(0.96, 0.95, 0.93), ir, smoothstep(0.86, 0.8, d)); c = mix(c, g5.rgb * 0.22, smoothstep(0.62, 0.86, d) * smoothstep(0.88, 0.82, d) * 0.7);
    float pu = g9.z > 0.5 ? length(q * vec2(1.75, 0.85)) : d; c = mix(c, vec3(0.035, 0.025, 0.04), smoothstep(pr + 0.05, pr - 0.05, pu));
    c *= 0.75 + 0.25 * smoothstep(0.95, 0.3, e.y + 0.25); float hi = smoothstep(0.24, 0.17, length(q - vec2(-0.26, 0.34))) + 0.6 * smoothstep(0.13, 0.08, length(q - vec2(0.24, -0.26))); 
    float blink = g6.x, mood = g6.y, up = mix(0.93, -0.3, blink) - abs(mood) * 0.12 + (mood < 0.0 ? mood * -0.5 * e.x * -1.0 : 0.0) , lo = mix(-1.05, -0.3, blink) + max(0.0, mood) * 0.34 - 0.2 * e.x * e.x * max(0.0, mood); up -= 0.18 * e.x * e.x;
    float lid = max(smoothstep(up - 0.03, up + 0.03, e.y), smoothstep(lo + 0.03, lo - 0.03, e.y)), edge = smoothstep(0.12, 0.0, abs(e.y - up)) ;
    float eyeShade = shadeAt(vP, n, 0.05);
    vec3 L = lit(mix(c, vec3(0.05), edge * 0.5), n, v, vP, 1.0, 0.6, eyeShade); L += hi * (0.35 + uSunC * 0.35 + uSky * 0.5) * (1.0 - lid); if (lid > 0.0) { float a0, a1; vec3 k = coat(a0, a1) * 0.93; k = mix(k, k * 0.22, smoothstep(0.13, 0.05, abs(e.y - up + 0.02)) * smoothstep(0.95, 0.8, abs(e.x)) * smoothstep(0.6, 0.9, blink)); L = mix(L, lit(k * k, n, v, vP, 0.92, 0.5, eyeShade), lid); }
    L += g4.w > 0.5 && g4.w < 1.5 ? g5.rgb * 0.25 * uNight * (1.0 - lid) : vec3(0.0); gl_FragColor = vec4(haze(L, vP, vD), 1.0); return;
  }
  c = coat(glow, gloss); float bare = 0.0;
  { float w = smoothstep(0.42, 0.52, vM.w); c = mix(c, mix(g1.rgb, g0.rgb * 0.45, 0.45), w); bare = max(bare, w); w = smoothstep(0.42, 0.52, vM.z); c = mix(c, mix(vec3(0.93, 0.62, 0.56), g0.rgb, 0.3), w); bare = max(bare, w);
    w = smoothstep(0.42, 0.52, vM.y); c = mix(c, g4.rgb * (0.86 + 0.14 * sin(vR.y * 90.0 + vR.z * 60.0)), w); spec = mix(spec, 0.25, w); bare = max(bare, w); if (g4.w > 0.5 && g4.w < 1.5) glow = max(glow, 0.35 * w); { float mr = g8.z * mix(0.5, 0.36, clamp((g9.y - g8.y - g8.z * 0.72 - 0.05) / 0.27, 0.0, 1.0)); vec3 q = (vR - vec3(0.0, g9.x + mr * 0.5, g9.y - mr * 0.05)) / vec3(mr * 0.62, mr * 0.44, mr * 0.75); float e = length(q) + abs(vR.x) / mr * 0.18 * step(q.y, 0.0); w = smoothstep(1.06, 0.94, e); } c = mix(c, g3.rgb, w); spec = mix(spec, 0.8, w); bare = max(bare, w);
    if (vI.x > 0.2) { float t = vn(vR * 60.0); vec3 lf = mix(vec3(0.24, 0.42, 0.13), vec3(0.52, 0.68, 0.24), t); if (h31(floor(vR * 26.0)) > 0.93) lf = vec3(0.98, 0.8, 0.86); c = mix(c, lf, smoothstep(0.2, 0.26, vI.x)); } }
  // mouth: a small painted line that opens to chew or call
  { vec2 e = vec2(abs(vR.x), vR.y - (g9.x - g8.z * 0.24)); float w = g8.z * 0.34, fz = smoothstep(g9.y - g8.z * 0.85, g9.y - g8.z * 0.55, vR.z); float curve = e.y - (e.x * e.x / w) * (0.55 + 0.5 * g9.w) + e.x * 0.0; float lw = 0.0085 + g8.w * 0.05; float ln = smoothstep(lw, lw * 0.55, abs(curve + g8.w * 0.03)) * smoothstep(w, w * 0.8, e.x) * fz; c = mix(c, mix(vec3(0.16, 0.07, 0.07), vec3(0.5, 0.16, 0.18), g8.w), ln * 0.92); }
  c = mix(c, c * 0.62, g10.x * 0.55); float sn = g10.y * smoothstep(0.25, 0.75, n.y); c = mix(c, vec3(0.93, 0.95, 1.0), sn);
  float sh = shadeAt(vP, n, 0.045);
  #ifdef FUR
    ao *= mix(0.97, 0.55 + 0.5 * vS, longK); c *= mix(1.0, 0.8 + 0.3 * vS + (h - 0.5) * 0.12, longK);
  #else
    ao *= mix(1.0, 0.72, clamp(vI.y * g11.x * 24.0, 0.0, 1.0) * uUnder);
  #endif
  vec3 L = lit(c * c * 1.06, n, v, vP, ao, 0.42, sh); float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0); float fz = mix(0.55 + g11.x * 5.0, 0.12, bare); L += f * fz * c * (1.0 + 0.36 * max(0.0, -dot(v, uSun)) * sh) * (uSky * 0.7 + uSunC * (0.25 + 0.75 * sh) * 0.5);
  vec3 hv = normalize(uSun + v); L += uSunC * sh * (spec * 0.7 * pow(max(dot(n, hv), 0.0), 40.0) + (gloss + g10.x * 0.5) * 0.3 * pow(max(dot(n, hv), 0.0), 18.0));
  vec3 gc = g4.w < 1.5 ? vec3(0.35, 1.0, 0.82) : g4.w < 3.5 ? vec3(1.0, 0.36, 0.06) : vec3(0.8, 0.86, 1.0); L += gc * glow * (0.25 + 1.5 * uNight); L += g12.rgb * f * g12.w;
  gl_FragColor = vec4(haze(L, vP, vD), 1.0);
}`;
const cube = (d, n) => { const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** Coat patterns read their noise and their spots from two small blocks made once. */
function blocks() {
  let q = 9; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647, a = new Uint8Array(32 ** 3).map(() => rnd() * 255.99), N = 64, C = 8, P = Array.from({ length: C ** 3 }, () => [rnd(), rnd(), rnd()]), b = new Uint8Array(N ** 3);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = ((x + 0.5) / N) * C, v = ((y + 0.5) / N) * C, w = ((z + 0.5) / N) * C, X = Math.floor(u), Y = Math.floor(v), Z = Math.floor(w); let d = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const h = P[((Z + k + C) % C) * C * C + ((Y + j + C) % C) * C + ((X + i + C) % C)]; d = Math.min(d, Math.hypot(X + i + 0.15 + h[0] * 0.7 - u, Y + j + 0.15 + h[1] * 0.7 - v, Z + k + 0.15 + h[2] * 0.7 - w) / (0.6 + h[0] * 0.6)); } b[(z * N + y) * N + x] = Math.min(255, (d / 1.5) * 255); }
  return [cube(a, 32), cube(b, N)];
}
const [N3, SPOT] = blocks();
/** Tell a mesh which row of the pose table is its own. */
export function own(mesh, row) { const g = poseData.subarray((row * ROW + GENE) * 4, (row * ROW + GENE + 13) * 4); mesh.onBeforeRender = (r, s, c, geo, m) => { m.uniforms.uG.value = g; m.uniformsNeedUpdate = true; }; return mesh; }
const share = () => ({ ...U, uPose: { value: poseTex }, uN3: { value: N3 }, uSpot: { value: SPOT }, uG: { value: new Float32Array(52) }, uShells: { value: 12 }, uUnder: { value: 1 } });
export const skinMat = new THREE.ShaderMaterial({ uniforms: share(), vertexShader: VERT, fragmentShader: FRAG });
export const furMats = [14, 8, 5].map((n) => { const m = new THREE.ShaderMaterial({ uniforms: share(), vertexShader: VERT, fragmentShader: FRAG, defines: { FUR: 1 } }); m.uniforms.uShells.value = n; return m; });
export const depthMat = new THREE.ShaderMaterial({ uniforms: { uPose: { value: poseTex } }, vertexShader: `${SKIN}\nvoid main(){ vec4 w = skinM() * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide, colorWrite: false });
