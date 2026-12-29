import { GARDEN } from '../sim/items.js';
// Everything that grows or stands on the island, drawn many at a time.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';
import { flora, SHAPES, FRUIT } from '../art/flora.js';
import { leafSheet } from '../art/leaves.js';
import { Rng } from '../core/rng.js';
import { PLANTS } from '../sim/world.js';

const V = /* glsl */ `
attribute vec3 aCol; attribute vec4 aExt, iPos, iMisc; attribute float iHide; uniform float uTime, uWind; varying vec3 vP, vN, vC, vL; varying vec4 vE; varying float vD, vR2, vCold, vHide;
void main() {
  vE = aExt; vR2 = fract(iMisc.z); { float q = clamp((uTime - abs(iHide)) / 0.4, 0.0, 1.0); vHide = iHide == 0.0 ? 0.0 : iHide > 0.0 ? q : 1.0 - q; } float c = cos(iPos.w), s = sin(iPos.w), sc = iMisc.x; vec3 p = position; float k = aExt.z, sd = aExt.w; vCold = iMisc.w; vL = position;
  if (k > 6.5 && k < 7.5) { float g = smoothstep(aExt.x - 0.1, aExt.x + 0.06, iMisc.y); p = position - normal * 0.1 * (1.0 - g); if (g < 0.02) p = vec3(0.0, -9.0, 0.0); }
  bool stiff = k > 5.5 && k < 6.5 || k > 9.5; float hgt = max(0.0, p.y), gust = sin(uTime * 0.9 + iPos.x * 0.24 + iPos.z * 0.17) * 0.6 + 0.4 * sin(uTime * 2.1 + iPos.x * 0.7);
  vec3 w = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) * sc; vec3 n = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c); w += iPos.xyz;
  if (!stiff) { w.xz += vec2(0.022, 0.012) * (gust + 0.35) * hgt * hgt * uWind * 0.6; if (k > 0.5 && k < 4.5 || k > 8.5) { float f = uTime * 3.4 + sd * 40.0 + w.y * 1.5; w += vec3(sin(f), sin(f * 0.83 + 1.0) * 0.7, cos(f * 0.9)) * 0.011 * uWind * (0.6 + 0.4 * gust); } }
  vP = w; vN = normalize(n); vC = aCol; vec4 m = viewMatrix * vec4(w, 1.0); vD = -m.z; gl_Position = projectionMatrix * m;
}`;
const ALPHA = /* glsl */ `
vec4 card(vec4 e, float bare) { if (e.z > 0.5 && e.z < 2.5 || e.z > 8.5 && e.z < 9.5) { vec4 t = texture2D(uLeaf, e.xy); vec2 d = fwidth(e.xy) * vec2(1024.0, 512.0); t.a *= 1.0 + max(0.0, log2(max(d.x, d.y))) * 0.09; if (e.z < 1.5 && e.w < bare) t.a = 0.0; return t; } return vec4(0.62, 0.62, 0.0, 1.0); }`;
const F = /* glsl */ `${LIGHT}
uniform sampler2D uLeaf; uniform float uAutumn, uWinter, uSpring; varying vec3 vP, vN, vC, vL; varying vec4 vE; varying float vD, vR2, vCold, vHide; ${ALPHA}
void main() {
  float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  { float hide = max(vHide * 1.2, smoothstep(2.2, 1.2, vD) * 1.25); if (hide > 0.03 && dz < hide) discard; }
  float cold = clamp(uWinter * 0.75 + vCold * 1.4, 0.0, 1.0), k = vE.z; vec4 t = card(vE, clamp(max(uWinter, vCold * 0.4) * 1.35 - 0.2, 0.0, 1.0)); float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.08) + 0.5, 0.0, 1.0); if (a < 0.1) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP); bool leaf = k > 0.5 && k < 4.5 || k > 8.5 && k < 9.5; if (!gl_FrontFacing && !leaf) n = -n; float tone = t.r * 1.55, sn = 0.0; vec3 c = vC;
  if (leaf) { c *= mix(0.72, 1.12, t.r) ; c = mix(c, c * vec3(1.08, 1.03, 0.86), fract(vR2 * 5.3)); }
  if (k > 3.5 && k < 4.5) { float ax = abs(vE.x), vn = abs(fract(vE.y * 7.0 - ax * 1.4) - 0.5); c *= 1.0 + 0.2 * smoothstep(0.42, 0.5, vn) * smoothstep(1.0, 0.7, ax) + 0.25 * smoothstep(0.07, 0.02, ax) - 0.12 * smoothstep(0.75, 1.0, ax); }
  if (k > 0.5 && k < 1.5) { vec3 au = mix(vec3(0.98, 0.72, 0.24), vec3(0.88, 0.33, 0.17), fract(vR2 * 3.7 + vE.w * 0.35)); c = mix(c, au * (0.5 + 0.65 * length(vC)) * mix(0.75, 1.15, t.r), clamp(uAutumn * 1.7 - vE.w * 0.55, 0.0, 1.0) * 0.94); float bl = uSpring * step(0.62, fract(vE.w * 7.0)) * step(0.42, vR2) * step(vR2, 0.8); c = mix(c, mix(vec3(1.0, 0.78, 0.85), vec3(1.0, 0.94, 0.92), fract(vE.w * 13.0)) * mix(0.86, 1.06, t.r) * (0.62 + 0.5 * length(vC)), bl * 0.92); }
  if (k > 8.5 && k < 9.5) c = mix(vec3(0.36, 0.5, 0.3), c, smoothstep(0.3, 0.7, t.b)) * mix(0.75, 1.1, t.r);
  if (k > 4.5 && k < 5.5) { float m = texture2D(uNoise, vec2(vE.w * 1.2, vL.y * 0.9)).g; c = mix(c, vec3(0.2, 0.18, 0.18), smoothstep(0.66, 0.74, texture2D(uNoise, vec2(vE.w * 0.5 + 0.1, vL.y * 3.4)).r) * 0.85); c *= 0.9 + 0.2 * m; }
  if (k > 7.5 && k < 8.5) { float f1 = texture2D(uNoise, vec2(vE.w * 3.0 + sin(vL.y * 3.0) * 0.05, vL.y * 0.34 + vR2)).g, f2 = texture2D(uNoise, vec2(vE.w * 6.0, vL.y * 0.9)).b; float groove = smoothstep(0.34, 0.5, f1 * 0.7 + f2 * 0.3); c *= mix(0.55, 1.12, groove); n = normalize(n + (vec3(f1, 0.0, f2) - vec3(0.5, 0.0, 0.5)) * 0.5); float moss = smoothstep(0.75, 0.0, vL.y) * smoothstep(0.4, 0.62, f2) * (1.0 - smoothstep(0.2, 0.6, cold)); c = mix(c, vec3(0.36, 0.5, 0.22), moss * 0.75); }
  if (k > 5.5 && k < 6.5 || k > 9.5 && k < 10.5) { vec4 r1 = texture2D(uNoise, vP.xz / 1.9 + vP.y * 0.31), r2 = texture2D(uNoise, vP.zy / 0.8 + vP.x * 0.2); c *= 0.78 + 0.34 * r1.g + 0.16 * (r2.b - 0.5); n = normalize(n + (vec3(r1.b, r2.g, r2.b) - 0.5) * 0.38); if (k > 9.5) c *= mix(vec3(0.86, 0.74, 0.68), vec3(1.1, 1.06, 1.0), smoothstep(0.35, 0.65, texture2D(uNoise, vec2(r1.r * 0.05, vP.y * 0.62)).g)); else { float moss = smoothstep(0.45, 0.85, n.y) * smoothstep(0.45, 0.66, r1.r) * (1.0 - smoothstep(0.1, 0.5, cold)) * step(0.3, vR2); c = mix(c, vec3(0.42, 0.55, 0.26), moss * 0.7); } }
  if (k > 11.5 && k < 12.5) { c = mix(vec3(0.85, 0.89, 0.96), vec3(0.76, 0.83, 0.95), smoothstep(0.35, 0.7, texture2D(uNoise, vP.xz / 4.3).b)); a *= smoothstep(0.0, 0.1, vL.y); }
  sn = smoothstep(0.12, 0.62, cold) * smoothstep(0.18, 0.72, n.y + (leaf ? (t.r - 0.5) * 0.9 : 0.0) + (texture2D(uNoise, vP.xz / 2.3).g - 0.5) * 0.4); c = mix(c, vec3(0.84, 0.89, 0.97) * mix(0.84, 1.03, t.r), (k > 6.5 && k < 7.5 ? 0.3 : k > 1.5 && k < 2.5 && vL.y < 0.9 ? 0.62 : 0.94) * sn);
  float raw = shadeAt(vP, n, leaf ? 0.16 : 0.05), sh = leaf ? mix(0.16, 1.0, raw) : raw; vec3 L = lit(c * c, n, v, vP, 0.94, leaf ? 0.38 : 0.12, sh);
  if (leaf) { float th = pow(max(dot(-v, uSun), 0.0), 3.0); L += c * c * vec3(1.05, 1.1, 0.55) * uSunC * (0.25 + 0.75 * raw) * (th * 0.85 + 0.07) * (1.0 - sn); }
  float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0); L += fr * uSky * 0.16; if (k > 6.5 && k < 7.5) { vec3 hv = normalize(uSun + v); L += uSunC * raw * pow(max(dot(n, hv), 0.0), 34.0) * 0.4 + c * c * (0.1 + 0.25 * fr); }
  if (uWet > 0.0 && !leaf) { vec3 hv = normalize(uSun + uSky * 0.0 + v); L = mix(L, L * 0.8, uWet * 0.5) + uSky * uWet * 0.12 * pow(max(n.y, 0.0), 2.0); }
  if (k > 10.5 && k < 11.5) L = L * 0.5 + c * c * (0.35 + 3.2 * uNight);
  if (k > 12.5 && k < 13.5) { float w = texture2D(uNoise, vP.xz / 2.0 + uTime * 0.03).g * texture2D(uNoise, vP.xz / 1.4 - uTime * 0.025).b; vec3 q = mix(vec3(0.45, 0.95, 0.9), vec3(0.1, 0.5, 0.58), smoothstep(0.1, 0.95, 1.0 - vE.x)); L = q * q * (uSunC * 0.45 * raw + uSky * 0.9) + smoothstep(0.2, 0.42, w) * 0.35 * (uSky + uSunC * 0.4); }
  gl_FragColor = vec4(haze(L, vP, vD), a);
}`;
U.uLeaf = { value: null };
const TALL = new Set(['blossom', 'oak', 'beech', 'birch', 'pine', 'willow', 'palm', 'cactus', 'acacia', 'mangrove', 'snag', 'tree', 'crag', 'mesa', 'arch', 'oldoak','glacier','redmesa','delta','flowerhill','cedar']);
const TINY = new Set(['pebble', 'tuft', 'daisy', 'bells', 'shell', 'star', 'lily', 'shroom', 'heather', 'fern0', 'ice', 'lupine', 'rush']);
const CAP = { pebble: 700, tuft: 420, fern0: 340, daisy: 260, heather: 300, bush: 200, tree: 150 };

// The bound has to cover all rotations and the shader's maximum wind displacement.
function extent(positions) {
  let radius2 = 0, height = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    radius2 = Math.max(radius2, x * x + y * y + z * z);
    height = Math.max(height, y);
  }
  return { radius: Math.sqrt(radius2), sway: 0.062 * height * height + 0.12 };
}

// Reuse batches while the eye and the view planes stay inside this margin.
const PAN = 2, TURN = 0.085;
const clampR = (r) => Math.min(74, Math.max(11, r));
export class Scenery {
  constructor(scene, casters, o = {}) {
    this.scene = scene; this.casters = casters; const { px, w, h } = leafSheet(o.sheet ?? 256), t = new THREE.DataTexture(px, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uLeaf.value = t;
    this.mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, fragmentShader: F, side: THREE.DoubleSide, alphaToCoverage: true });
    this.dep = new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, fragmentShader: `uniform sampler2D uLeaf; uniform float uWinter; varying vec4 vE; varying float vCold; ${ALPHA} void main() { if (card(vE, clamp(max(uWinter, vCold * 0.4) * 1.35 - 0.2, 0.0, 1.0)).a < 0.45) discard; gl_FragColor = vec4(1.0); }`, side: THREE.DoubleSide });
    this.sets = {}; this.far = {}; const near = flora(0), light = flora(1); for (const k of Object.keys(near)) { this.sets[k] = this.set(near[k], light[k], CAP[k] ?? 140); this.far[k] = this.set(k === 'spiral' ? near[k] : light[k], light[k], CAP[k] ?? 140); }
    this.batches = [...Object.values(this.sets), ...Object.values(this.far)];
    this.view = new THREE.Frustum();
    this.blooms = []; this.bits = []; this.lodAt = 34; this.eye = new THREE.Vector3(); this.aim = new THREE.Vector3();
  }
  set(m, l, cap) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); const geo = (m) => { const g = new THREE.InstancedBufferGeometry(), A = (n, d, s) => g.setAttribute(n, new THREE.BufferAttribute(d, s)); A('position', m.pos, 3); A('normal', m.nor, 3); A('aCol', m.col, 3); A('aExt', m.ext, 4); g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.setAttribute('iPos', a); g.setAttribute('iMisc', b); g.setAttribute('iHide', hd); g.instanceCount = 0; return g; }; const hd = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); hd.setUsage(THREE.DynamicDrawUsage); const a2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a2.setUsage(THREE.DynamicDrawUsage); b2.setUsage(THREE.DynamicDrawUsage); const g = geo(m), h = geo(l); h.setAttribute('iPos', a2); h.setAttribute('iMisc', b2); h.deleteAttribute('iHide'); const s = new THREE.Mesh(g, this.mat), d = new THREE.Mesh(h, this.dep); s.frustumCulled = d.frustumCulled = false; s.visible = d.visible = false; this.scene.add(s); this.casters.add(d); return { ...extent(m.pos), g, h, a, b, a2, b2, hd, cap, n: 0, m: 0, s, d }; }
  /** Small things on the ground, for looks only: they follow the land, not the rules. */
  scatter(w, full = 1) {
    const r = new Rng(w.seed ^ 0x77), L = w.land, z = new Float32Array(5),span=L.frontier?L.half-1:63,factor=L.frontier?3.6:1; this.bits = []; const put = (k, x, y, s) => w.marks.some((m) => (m.x - x) ** 2 + (m.z - y) ** 2 < (m.r + 0.7) ** 2) ? 0 : this.bits.push([k, x, y, r.next() * 6.28, s * r.range(0.75, 1.3), r.next()]);
    for (let i = 0; i < 9000 * full * factor && this.bits.length < 2100 * full * factor; i++) { const x = r.range(-span, span), y = r.range(-span, span), h = L.height(x, y); L.zoneAt(x, y, z); const q = r.next();
      if (h < 0) { if (h > -0.7 && h < -0.12 && z[4] > 0.45 && q < 0.8) put('lily', x, y, 1); continue; } if (h < 0.1 || h > 7.4 || Math.abs(L.height(x + 0.8, y) - L.height(x - 0.8, y)) + Math.abs(L.height(x, y + 0.8) - L.height(x, y - 0.8)) > 1.1) continue;
      if (h < 0.42 && z[4] < 0.5) { if (q < 0.7) put(q < 0.3 ? 'pebble' : q < 0.44 ? 'shell' : q < 0.5 ? 'star' : q < 0.55 ? 'drift' : 'tuft', x, y, 1); continue; }
      let a = q; for (const [zi, list] of [[0, [['daisy', 0.24], ['bells', 0.04], ['pebble', 0.03]]], [1, [['heather', 0.15], ['juniper', 0.09], ['mound', 0.1], ['pebble', 0.1], ['ice', L.height(x, y) > 3 ? 0.05 : 0.015]]], [2, [['fern0', 0.3], ['shroom', 0.08], ['bells', 0.12], ['pebble', 0.03]]], [3, [['tuft', 0.18], ['scrub', 0.15], ['agave', 0.09], ['pebble', 0.14]]], [4, [['giant', 0.16], ['fern0', 0.12], ['bells', 0.04], ['shroom', 0.03]]]]) { if (z[zi] < 0.4) continue; let hit = false; for (const [k, p] of list) { a -= p * z[zi]; if (a < 0) { put(k, x, y, 1); hit = true; break; } } if (hit) break; } }
    // Add groups at the meadow edge and shallow banks without moving older decorations.
    for (let i = 0; i < 3000 * full*factor; i++) {
      const x = r.range(-(L.frontier?L.half-5:55),L.frontier?L.half-5:55), y = r.range(-(L.frontier?L.half-5:55),L.frontier?L.half-5:55), h = L.height(x, y);
      if (h > -0.22 && h < 0.18 && L.zoneOf(x, y) === 4) put('rush', x, y, 1);
      if (h < 0.6 || h > 2.8 || L.zoneOf(x, y) !== 0 || r.next() > 0.09) continue;
      for (let j = 0; j < 3; j++) put('lupine', x + r.range(-0.8, 0.8), y + r.range(-0.8, 0.8), 1);
    }
  }
  // Bucket the immutable ground-scatter positions. Querying near a herd
  // inspects only the local buckets, and keeps original draw/batch-cap order.
  bitCandidates(x,z,R) {
    const cell=16, key=(i,j)=>i*64+j;
    if(this.bitSource!==this.bits){
      this.bitSource=this.bits;this.bitGrid=new Map();this.bitMask=new Uint32Array(Math.ceil(this.bits.length/32));
      this.bits.forEach((b,i)=>{const k=key(Math.floor(b[1]/cell),Math.floor(b[2]/cell)),a=this.bitGrid.get(k);if(a)a.push(i);else this.bitGrid.set(k,[i]);});
    }
    const out=[],inside=i=>{const b=this.bits[i];return Math.abs(b[1]-x)<=R&&Math.abs(b[2]-z)<=R;};
    if(R>=85){for(let i=0;i<this.bits.length;i++)if(inside(i))out.push(i);return out;}
    const mask=this.bitMask;mask.fill(0);
    for(let i=Math.floor((x-R)/cell);i<=Math.floor((x+R)/cell);i++)for(let j=Math.floor((z-R)/cell);j<=Math.floor((z+R)/cell);j++){
      const a=this.bitGrid.get(key(i,j));if(a)for(const n of a)if(inside(n))mask[n>>>5]|=1<<(n&31);
    }
    for(let i=0;i<mask.length;i++){let b=mask[i];while(b){out.push((i<<5)+31-Math.clz32(b&-b));b&=b-1;}}
    return out;
  }
  needsView(eye, frustum) {
    if (!this.culling || eye.distanceToSquared(this.eye) > PAN * PAN) return true;
    for (let i = 0; i < 4; i++) {
      if (this.view.planes[i].normal.distanceToSquared(frustum.planes[i].normal) > TURN * TURN) return true;
    }
    return false;
  }
  // Conservative first pass before terrain/snow/veil lookups. The h range
  // covers even sculpted peaks and the deepest seeded terrain. Shadow
  // candidates and previously veiled objects always use the exact path.
  mightShow(k,x,z,scale,own){
    if(!this.culling||own?.veil)return true;
    const reach=(TALL.has(k)?this.reach:3)+this.cast;
    if((x-this.aim.x)**2+(z-this.aim.z)**2<reach*reach)return true;
    const cache=this.visualExtents??=new Map();
    let bounds=cache.get(k);
    if(!bounds){
      let radius=0,sway=0;
      for(const n of SHAPES[k]??[k])for(const set of [this.sets,this.far]){
        const q=set[n];if(q){radius=Math.max(radius,q.radius);sway=Math.max(sway,q.sway);}
      }
      bounds={radius,sway};cache.set(k,bounds);
    }
    const dx=x-this.eye.x,dz=z-this.eye.z,dy0=-8.2-this.eye.y,dy1=14-this.eye.y;
    const d=Math.hypot(dx,dz,Math.max(Math.abs(dy0),Math.abs(dy1)));
    const margin=bounds.radius*scale+bounds.sway+PAN+TURN*d;
    for(let i=0;i<4;i++){const n=this.view.planes[i].normal;if(dx*n.x+dz*n.z+Math.max(dy0*n.y,dy1*n.y)<-margin)return false;}
    return true;
  }
  put(k, x, y, z, a, s, food, r, cold, own) {
    const veil = own && (TALL.has(k) || own.look) ? this.veil(own, x, y + 1.5 * s, z) : 0, list = SHAPES[k];
    if (list) k = list[Math.floor(r * 7.31 * list.length) % list.length];
    const dx = x - this.eye.x, dy = y - this.eye.y, dz = z - this.eye.z;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz), tiny = TINY.has(k);
    const S = (distance > this.lodAt * (tiny ? 0.45 : 1) ? this.far : this.sets)[k];
    if (!S) return;
    // A plant outside the picture can still cast a shadow into it.
    const near = (TALL.has(k) ? this.reach : 3) + this.cast;
    if (S.m < S.cap && !(this.cast > 24 && tiny) && (x - this.aim.x) ** 2 + (z - this.aim.z) ** 2 < near * near) {
      const j = S.m++;
      S.a2.setXYZW(j, x, y, z, a); S.b2.setXYZW(j, s, food, Math.min(0.999, r), cold);
    }
    if (S.n >= S.cap) return;
    if (this.culling) {
      // Side planes pass through the eye. A normal change of TURN can move
      // the plane at this point by at most TURN * distance, plus eye motion.
      const margin = S.radius * s + S.sway + PAN + TURN * distance;
      for (let i = 0; i < 4; i++) {
        const n = this.view.planes[i].normal;
        if (dx * n.x + dy * n.y + dz * n.z < -margin) return;
      }
    }
    const i = S.n++;
    S.a.setXYZW(i, x, y, z, a); S.b.setXYZW(i, s, food, Math.min(0.999, r), cold); S.hd.setX(i, veil);
  }
  /** Tall things between you and what you look at fade out, all at once, and come back the same way. */
  veil(q, x, y, z) { const e = this.eye, f = this.aim, ax = f.x - e.x, ay = f.y - e.y, az = f.z - e.z, dl = Math.hypot(ax, ay, az) || 1, qx = x - e.x, qy = y - e.y, qz = z - e.z, al = (qx * ax + qy * ay + qz * az) / dl, d2 = qx * qx + qy * qy + qz * qz, r = Math.sqrt(Math.max(0, d2 - al * al)), R = (1.7 + dl * 0.06) * (q.veil > 0 ? 1.25 : 1), on = r < R && al > 0 && al < dl - 0.8 || d2 < (q.veil > 0 ? 30 : 20); if (this.snap) q.veil = on ? 0.001 : 0; else if (on !== q.veil > 0) q.veil = on ? this.t : q.veil ? -this.t : 0; return q.veil ?? 0; }
  // Furnished floors remove only noninteractive scatter. Keep the original
  // seeds/decoration list so moving the item restores the garden below it.
  floorScatter(w){
    if(this.trimBits===this.bits&&this.trimYard===w.yard&&this.trimSprings===w.frontier?.springs&&this.trimVersion===w.land.version)return;
    this.trimBits=this.bits;this.trimYard=w.yard;this.trimSprings=w.frontier?.springs;this.trimVersion=w.land.version;
    const hide=this.trimScatter=new Set(),size={cottage:[1.84,1.84],rug:[1.45,1.03],bed:[1.1,.98],sunstone:[1.25,1.25],shade:[1.07,1.07],barrel:[.55,.55],bowl:[.57,.57],trough:[.95,.52],waterpan:[.65,.65],trail:[.97,.62],camp:[.54,.48]};
    const covers=w.props.filter(p=>Object.hasOwn(size,p.k)&&w.land.height(p.x,p.z)>0).map(p=>[p.x,p.z,...size[p.k],Math.cos(p.a),Math.sin(p.a)]);
    for(const s of w.frontier?.springs??[])if(w.land.height(s.x,s.z)>.18)covers.push([s.x,s.z,s.landmark?1.6:1.25,s.landmark?1.6:1.25,1,0]);
    if(!covers.length)return;
    for(let i=0;i<this.bits.length;i++){
      const b=this.bits[i];if(b[0]==='lily'||b[0]==='rush')continue;
      for(const [x,z,r0,r1,ca,sa] of covers){const dx=b[1]-x,dz=b[2]-z;if(Math.abs(ca*dx+sa*dz)<=r0&&Math.abs(-sa*dx+ca*dz)<=r1){hide.add(i);break;}}
    }
  }
  sync(w, t, focus, dist, eye, clock = 0, snap = false, frustum = null) {
    this.snap = snap;
    this.culling = !!frustum;
    if (frustum) this.view.copy(frustum);
    this.eye.copy(eye); this.aim.copy(focus); this.t = Math.max(0.01, clock); const all = this.batches; this.cast = clampR(dist * 0.95 + 5) * 1.42; this.reach = 8 / Math.max(0.3, U.uSun.value.y / Math.hypot(U.uSun.value.x, U.uSun.value.z)); for (const S of all) S.n = S.m = 0; const L = w.land, cold = (x, z) => w.snow(x, z) * 0.8;
    for (const p of w.props) {
      const h = L.height(p.x, p.z);
      if (p.k === 'lily' ? h >= 0 : h < 0) continue;
      this.put(p.k, p.x, p.k === 'lily' ? 0 : h - 0.025, p.z, p.a, GARDEN.includes(p.k) ? 1.15 : 1, p.k==='trough'?(p.food??3)/3:p.food ?? 1, (p.id * 0.618) % 1, cold(p.x, p.z), p);
      if(p.k==='waterpan'&&p.water>.012)this.put('panWater',p.x,h+.12+p.water*.13,p.z,p.a,1,p.water,0,0,p);
      if (p.k === 'barrel') { const water=p.water??0; this.put('barrelGauge',p.x,h+0.24+0.48*water,p.z,p.a,1,1,0,0,p); if(water>0.015)this.put('barrelWater',p.x,h+0.25+0.55*water,p.z,p.a,1,1,0,0,p); }
      if ((p.k === 'cottage' || p.k === 'shade') && (dist > 10 || (focus.x - p.x) ** 2 + (focus.z - p.z) ** 2 > 16)) {
        this.put(p.k === 'shade' ? 'shadeRoof' : 'cottageRoof', p.x, h - 0.025, p.z, p.a, 1, 1, 0, cold(p.x, p.z), p);
      }
    }
    for(const s of w.frontier?.springs??[]){if(s.landmark||L.height(s.x,s.z)<=.18||!this.mightShow('seep',s.x,s.z,1,s))continue;this.put('seep',s.x,L.height(s.x,s.z)-.02,s.z,0,1,1,.5,cold(s.x,s.z),s);}
    for (const q of w.trees) {
      if(L.frontier&&!this.mightShow(q.k,q.x,q.z,q.s,q))continue;
      this.put(q.k, q.x, L.height(q.x, q.z) - 0.05, q.z, q.a, q.s, 1, (q.a * 0.37) % 1, cold(q.x, q.z), q);
    }
    for (const m of w.marks) this.put(m.k, m.x, Math.max(m.k === 'spiral' ? -0.35 : -9, L.height(m.x, m.z)) - 0.04, m.z, m.a, 1, 1, 0.5, m.k === 'spring' ? 0 : cold(m.x, m.z), m.k === 'oldoak' || m.k === 'arch' ? m : null);
    for (const p of w.plants) {
      const k = p.kind === 'tree' ? (p.look ??= FRUIT[L.zoneOf(p.x,p.z)][p.id % FRUIT[L.zoneOf(p.x,p.z)].length]) : p.kind;
      const g=p.age<1?p.age*p.age*(3-2*p.age):1,pop=p.age<1?1+.12*Math.sin(p.age*9):1,s=(p.kind==='tree'?p.h/1.98:p.s)*(.08+.92*g)*pop;
      if(L.frontier&&!this.mightShow(k,p.x,p.z,s,p))continue;
      this.put(k,p.x,(p.kind==='waterleaf'||p.kind==='lotus')?.035:L.height(p.x,p.z)-(p.kind==='reed'?0:.03),p.z,p.a,s,Math.min(1,p.food/PLANTS[p.kind].max),(p.a*.31)%1,cold(p.x,p.z),p);
    }
    const R = dist * 1.35 + 14; this.floorScatter(w);
    if (dist < 70) for (const i of this.bitCandidates(focus.x,focus.z,R)) {
      if(this.trimScatter.has(i))continue;const b=this.bits[i];
      const x = b[1], z = b[2];
      const h = L.height(x, z);
      // Recheck the waterline after the player raises or lowers the land.
      if (b[0] === 'rush') {
        if (h > -0.24 && h < 0.23) this.put('rush', x, h - 0.03, z, b[3], b[4], 1, b[5], cold(x, z));
      } else if (b[0] === 'lily') {
        if (h < -0.1) this.put('lily', x, 0, z, b[3], b[4], 1, b[5], 0);
      } else if (h > 0.05) {
        const cd = cold(x, z);
        if (b[0] === 'mound') {
          if (cd > 0.3) this.put('mound', x, h - 0.1, z, b[3], b[4] * Math.min(1, cd * 1.4), 1, b[5], 1);
        } else this.put(b[0], x, h - 0.02, z, b[3], b[4], 1, b[5], cd);
      }
    }
    for (const d of w.dens) this.put('den', d.x, L.height(d.x, d.z) - 0.06, d.z, d.a, 1, 1, 0, cold(d.x, d.z)); for (const m of w.meat) if (m.food > 0.05) this.put('meat', m.x, L.height(m.x, m.z), m.z, m.a, 0.55 + 0.07 * m.food, 1, 0, 0);
    this.blooms = this.blooms.filter((b) => t - b.t < 90 && t >= b.t); for (const b of this.blooms) { const q = t - b.t, s = Math.min(1, q / 4) * Math.min(1, (90 - q) / 10); this.put('bloom', b.x, L.height(b.x, b.z), b.z, b.a, s * 1.15, 1, 0, 0); }
    for (const S of all) { S.g.instanceCount = S.n; S.h.instanceCount = S.m; const send = (q, n) => { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; }; if (S.n) { send(S.a, S.n); send(S.b, S.n); send(S.hd, S.n); } if (S.m) { send(S.a2, S.m); send(S.b2, S.m); } S.s.visible = S.n > 0; S.d.visible = S.m > 0; }
  }
}
