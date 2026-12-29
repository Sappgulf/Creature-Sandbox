// The ground, the sea and the grass, all drawn from the same few maps the
// simulation keeps, so what you see is what the creatures live on.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';
import { HN, GN, SIZE, GS, HALF } from '../sim/land.js';

import { refugeInfluence } from '../sim/items.js';

U.uLake={value:new THREE.Vector3()}; U.uSnowpack = { value: null }; U.uWeatherLife = { value: 0 }; U.uZone = { value: null }; U.uRefuge = { value: null }; U.uST = { value: 0 }; U.uBrush = { value: new THREE.Vector4(0, 0, 0, 0) }; U.uBrushC = { value: new THREE.Color(1, 1, 1) }; U.uView = { value: 0 }; U.uEye = { value: new THREE.Vector3() };

const clampRain=x=>Math.max(0,Math.min(9,x));
const FN = (HN - 1) * 2 + 1; // the drawn land is twice as fine as the one the animals walk on
export const MAPS = /* glsl */ `
uniform sampler2D uLand, uField, uZone, uTint, uRefuge, uSnowpack; uniform float uWeatherLife, uST, uSpring, uAutumn, uSize;
float hAt(vec2 p) { return texture2D(uLand, ((p + uSize * 0.5) * 2.0 + 0.5) / (uSize * 2.0 + 1.0)).r; }
vec3 nAt(vec2 p) { float e = 0.8; return normalize(vec3(hAt(p - vec2(e, 0.0)) - hAt(p + vec2(e, 0.0)), 2.0 * e, hAt(p - vec2(0.0, e)) - hAt(p + vec2(0.0, e)))); }
vec4 fieldAt(vec2 p) { return texture2D(uField, (p + uSize*0.5) / uSize); }
vec4 zoneAt(vec2 p) { return texture2D(uZone, (p + uSize*0.5) / uSize); }
float tempAt(vec4 f) { return f.a * 2.4 - 1.2 + uST; }
float seasonalSnowAt(vec4 f, vec2 p) { float pt = sin(p.x * 0.41 + sin(p.y * 0.33) * 1.7) * sin(p.y * 0.37 + sin(p.x * 0.29) * 2.0); return smoothstep(-0.2, -0.46, tempAt(f) - 0.34 * smoothstep(0.05, 0.7, pt) * smoothstep(0.0, -0.3, f.a * 2.4 - 1.2) * smoothstep(0.45, 0.1, uST)); }
float snowAt(vec4 f, vec2 p) { return uWeatherLife > 0.5 ? texture2D(uSnowpack,(p+uSize*0.5)/uSize).r : seasonalSnowAt(f,p); }
`;
const GROUND = /* glsl */ `
// colours are written the way a painter sees them and squared for the light
vec3 grassCol(vec4 z, float n, float m) { float md = max(0.0, 1.0 - z.x - z.y - z.z - z.w); vec3 c = md * mix(vec3(0.45, 0.58, 0.31), vec3(0.63, 0.68, 0.36), n) + z.x * mix(vec3(0.43, 0.51, 0.43), vec3(0.62, 0.62, 0.5), n) + z.y * mix(vec3(0.34, 0.47, 0.29), vec3(0.47, 0.55, 0.31), n) + z.z * mix(vec3(0.78, 0.7, 0.4), vec3(0.86, 0.77, 0.46), n) + z.w * mix(vec3(0.36, 0.52, 0.38), vec3(0.5, 0.61, 0.4), n);
  c = mix(c, mix(c, vec3(0.78, 0.6, 0.3), 0.4), uAutumn * (1.0 - z.z) * (1.0 - z.w * 0.75)); c = mix(c, c * vec3(0.94, 1.07, 0.9), uSpring); return c * (0.9 + 0.2 * m); }
vec3 soilCol(vec4 z, float n) { float md = max(0.0, 1.0 - z.x - z.y - z.z - z.w); return (md * vec3(0.6, 0.48, 0.35) + z.x * vec3(0.56, 0.52, 0.48) + z.y * vec3(0.47, 0.35, 0.25) + z.z * mix(vec3(0.93, 0.78, 0.54), vec3(0.88, 0.66, 0.42), n) + z.w * vec3(0.42, 0.37, 0.28)) * (0.88 + 0.24 * n); }
`;
const VT = /* glsl */ `${MAPS} attribute vec2 iT; varying vec3 vP; varying float vD; varying vec3 vN2; void main() { vec3 p = position; p.xz += iT; vec2 q = clamp(p.xz, vec2(-uSize*0.5), vec2(uSize*0.5)); p.y = hAt(q); vP = p; vN2 = nAt(q); vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`;
const FT = /* glsl */ `${LIGHT}${MAPS}${GROUND}
varying vec3 vP; varying float vD; varying vec3 vN2; uniform vec4 uBrush; uniform vec3 uBrushC; uniform float uView; uniform sampler2D uSplat;
void main() {
  vec2 p = vP.xz; vec4 a = texture2D(uNoise, p / 14.0), b = texture2D(uNoise, p / 4.3), c0 = texture2D(uNoise, p / 1.7); vec4 f = fieldAt(p), z = zoneAt(p); vec3 n = normalize(vN2); float h = vP.y, slope = 1.0 - n.y;
  float n1 = a.r * 0.6 + b.g * 0.4; vec3 soil = soilCol(z, n1), g = grassCol(z, n1, b.r);
  float ripple = sin((p.x * 0.8 + p.y * 1.7 + a.r * 7.0) * 2.2) * 0.5 + 0.5; soil = mix(soil, soil * (0.94 + 0.1 * ripple), z.z);
  float bio = f.r * 1.7 - f.b * 0.42; float k = smoothstep(0.06, 0.34, bio + (b.g - 0.5) * 0.34 + (c0.b - 0.5) * 0.2); vec3 c = mix(soil, g, k);
  float beach = smoothstep(0.46, 0.2, h + (n1 - 0.5) * 0.3) * (1.0 - z.w * 0.8); c = mix(c, mix(vec3(0.93, 0.84, 0.64), vec3(0.87, 0.75, 0.54), b.r), beach); c = mix(c, mix(vec3(0.45, 0.4, 0.28), vec3(0.4, 0.46, 0.27), b.g), z.w * smoothstep(0.32, 0.02, h + (n1 - 0.5) * 0.25) * 0.75);
  { float gr = smoothstep(0.72, 0.8, c0.a * 0.5 + c0.g * 0.5) * (1.0 - k * (1.0 - beach)); c *= 1.0 - 0.16 * gr; float fine = texture2D(uNoise, p / 0.62).b; c *= 0.93 + 0.14 * fine; float rp = sin(h * 46.0 + (a.g - 0.5) * 9.0 + (b.r - 0.5) * 4.0); c *= 1.0 + beach * 0.045 * rp; c = mix(c, c * vec3(1.06, 1.02, 0.92), smoothstep(0.4, 0.7, b.a) * 0.6); }
  float rock = smoothstep(0.13, 0.27, slope + (b.r - 0.5) * 0.12 + z.x * 0.03); vec3 rc = mix(vec3(0.52, 0.5, 0.5), vec3(0.67, 0.62, 0.57), b.g) * (0.82 + 0.3 * c0.r); rc = mix(rc, rc * vec3(1.18, 0.95, 0.76), z.z); if (rock > 0.01) { float ly = h * 3.1 + (a.r - 0.5) * 2.6 + (b.g - 0.5) * 1.1, bd = abs(fract(ly) - 0.5) * 2.0, gn = texture2D(uNoise, vec2(p.x + p.y, h * 1.6) / 1.3).b; rc *= (0.86 + 0.2 * smoothstep(0.04, 0.3, bd)) * (0.84 + 0.3 * smoothstep(0.3, 0.7, gn)); rc = mix(rc, rc * vec3(1.1, 1.0, 0.88), step(0.5, fract(ly * 0.5)) * 0.7); } c = mix(c, rc, rock);
  { float sc = z.x * smoothstep(0.48, 0.62, a.g * 0.65 + b.b * 0.35) * (1.0 - beach); float st = c0.a * 0.55 + texture2D(uNoise, p / 0.9).g * 0.45; vec3 pc = mix(vec3(0.46, 0.46, 0.5), vec3(0.7, 0.68, 0.68), smoothstep(0.35, 0.65, st)); c = mix(c, pc, sc * 0.85); }
  float leafy = z.y * uAutumn * smoothstep(0.5, 0.75, c0.g); c = mix(c, vec3(0.8, 0.42, 0.16), leafy * 0.6 * (1.0 - rock));
  float s = snowAt(f, p); s = smoothstep(0.22, 0.6, s + (n1 - 0.5) * 0.5 - rock * 0.35 * smoothstep(0.2, 0.36, slope)); vec3 sc = mix(vec3(0.85, 0.89, 0.96), vec3(0.74, 0.82, 0.95), smoothstep(0.3, 0.75, b.r) * 0.8 + 0.2 * smoothstep(0.4, 0.7, a.g)); float tr = smoothstep(0.18, 0.6, f.b); sc *= 1.0 - tr * 0.13;
  float soilWet = smoothstep(0.56,0.94,f.g)*uWeatherLife; float damp = max(uWet,soilWet);
  float wetln = smoothstep(0.24, 0.0, h) * 0.38 + damp * 0.22 * (1.0 - s); c *= 1.0 - wetln; c = mix(c, sc, s);
  // little bumps so the light catches the ground
  vec2 e = vec2(0.02, 0.0); float bh = b.b; vec3 bn = normalize(n + vec3(bh - texture2D(uNoise, p / 4.3 + e).b, 0.0, bh - texture2D(uNoise, p / 4.3 + e.yx).b) * (0.9 - 0.5 * s));
  float sh = shadeAt(vP, n, 0.03); vec3 v = normalize(cameraPosition - vP); float ao = 0.86 + 0.14 * smoothstep(0.2, 0.7, a.g);
  vec3 L = lit(c * c, bn, v, vP, ao, 0.12, sh); vec3 hv = normalize(uSun + v); L += uSunC * sh * (s * step(0.988, h_(floor(p * 85.0))) * smoothstep(22.0, 8.0, vD) * 0.9 * pow(max(dot(hv, bn), 0.0), 6.0) + wetln * 0.25 * pow(max(dot(hv, bn), 0.0), 30.0));
  // Rain gathers in flat hollows. The sheen lingers as the ground dries.
  if (damp > 0.01 && h > 0.0) {
    float pool = smoothstep(0.45, 0.66, n1 + 0.14 * tr) * smoothstep(0.95, 0.999, n.y) * (1.0 - s);
    float glint = pow(max(dot(hv, vec3(0., 1., 0.)), 0.0), 65.0);
    L = mix(L, uSky * 0.58 + uSunC * sh * glint, pool * damp * 0.56);
  }
  if (h < 0.0) { float cs = texture2D(uNoise, p / 5.0 + uTime * 0.02).g * texture2D(uNoise, p / 4.1 - uTime * 0.017).b; L *= 1.0 + smoothstep(0.16, 0.42, cs) * 0.9 * smoothstep(-3.0, -0.2, h) * smoothstep(0.0, -0.25, h); }
  if (uView > 0.5) { float t = tempAt(f) + (texture2D(uRefuge, (p + uSize*0.5) / uSize).r * 255.0 - 128.0) * (0.48 / 127.0), gr = f.r; vec3 o = uView < 1.5 ? (t < 0.0 ? mix(vec3(0.95, 0.95, 0.9), vec3(0.18, 0.42, 0.92), clamp(-t * 1.5, 0.0, 1.0)) : mix(vec3(0.95, 0.95, 0.9), vec3(0.95, 0.3, 0.12), clamp(t * 1.5, 0.0, 1.0))) : mix(vec3(0.75, 0.4, 0.2), vec3(0.2, 0.8, 0.3), smoothstep(0.02, 0.6, gr)); L = mix(L, o * o * (0.35 + dot(L, vec3(0.5))), 0.72); }
  if (uBrush.w > 0.0) { float d = length(p - uBrush.xy), R = uBrush.z; float ring = smoothstep(0.13, 0.03, abs(d - R)) + smoothstep(R, 0.0, d) * 0.16; float dash = step(0.35, fract(atan(p.y - uBrush.y, p.x - uBrush.x) * 5.1 + uTime * 0.35)); L += uBrushC * (smoothstep(0.13, 0.03, abs(d - R)) * dash + smoothstep(R, 0.0, d) * 0.16) * uBrush.w; ring; }
  gl_FragColor = vec4(haze(L, vP, vD), 1.0);
}`.replace('void main() {', 'float h_(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nvoid main() {');

const VS = /* glsl */ `varying vec3 vP; varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`;
const FS = /* glsl */ `${LIGHT}${MAPS}
uniform vec3 uLake; varying vec3 vP; varying float vD;
float rainRing(vec2 p,float phaseOffset) {
  vec2 cell=floor(p), q=fract(p)-.5;
  float seed=fract(dot(cell,vec2(.1031,.2379))+fract(cell.x*cell.y*.0131));
  q-=vec2(fract(seed*7.13)-.5,fract(seed*3.71)-.5)*.28;
  float age=fract(uTime*1.42+seed+phaseOffset), radius=.04+age*.39;
  return (1.-smoothstep(.018,.052,abs(length(q)-radius)))*(1.-age)*smoothstep(.0,.12,age);
}
void main() {
  vec2 p=vP.xz;
  float edgeMax=uSize*.5,inside=step(max(abs(p.x),abs(p.y)),edgeMax-.1),edge=smoothstep(edgeMax-3.,edgeMax-.1,max(abs(p.x),abs(p.y)));
  float h=mix(inside>.5?hAt(p):-5.,-5.,edge), depth=-h;if(depth<-.12)discard;
  float coast=1.-smoothstep(.55,2.92,depth), d=mix(5.,depth,coast), marsh=0.,lake=0.;
  // Offshore water has no biome texture, ice or local terrain shadow.
  // Skip those samples entirely instead of doing work at the horizon.
  if(coast>.002){marsh=zoneAt(p).w*coast;lake=1.-smoothstep(uLake.z*.9,uLake.z+2.1,length(p-uLake.xy));}
  vec4 a=texture2D(uNoise,p/9.+vec2(uTime*.012,uTime*.008));
  vec4 b=texture2D(uNoise,p/6.1-vec2(uTime*.01,uTime*.015));
  vec4 c=texture2D(uNoise,p/2.3+vec2(-uTime*.03,uTime*.022));
  float far=clamp(vD/90.,0.,1.), wind=clamp((uWind-.75)*.55,0.,1.), shelter=max(marsh,lake*.60);
  float swell=(.09+.13*wind)*(1.-shelter*.65);
  // Two crossing wave trains and the existing advected noise form coherent crests.
  float waveLOD=1.-smoothstep(42.,72.,vD),w1=0.,w2=0.;
  if(waveLOD>.005){w1=sin(dot(p,vec2(.80,.53))*2.1+uTime*1.38+a.r*1.8);w2=sin(dot(p,vec2(-.43,.90))*3.3-uTime*1.72+b.g*1.6);}
  vec2 slope=vec2((a.g+b.b-1.)*.23+(c.g-.5)*.20,(a.b+b.g-1.)*.23+(c.b-.5)*.20);
  slope+=swell*(vec2(.80,.53)*w1+vec2(-.43,.90)*w2*.58)*(1.-far*.60)*waveLOD;
  vec3 n=normalize(vec3(slope.x,1.+far*2.,slope.y)),v=normalize(cameraPosition-vP);
  vec3 shall=mix(vec3(.29,.81,.75),vec3(.29,.46,.35),marsh),deep=mix(vec3(.055,.32,.52),vec3(.09,.22,.25),marsh);
  shall=mix(shall,vec3(.31,.70,.68),lake*.35);deep=mix(deep,vec3(.07,.38,.48),lake*.48);
  float absorb=1.-exp(-max(d,0.)*mix(.74,3.,marsh));vec3 col=mix(shall*shall,deep*deep,absorb);
  float s=cloudAt(p);
  if(coast>.002)s*=shadeAt(vP,vec3(0.,1.,0.),.0);
  vec3 L=col*(uSunC*(.35+.65*s)*.67+uSky*.83);
  // Thin moving caustic lace reveals depth and seabed in the shallows.
  if(depth>0. && depth<1.35 && vD<42.){
    vec2 cp=p*mix(3.8,2.4,marsh)+vec2(a.g,b.r)*1.8;
    float line=1.-smoothstep(.035,.19,abs(sin(cp.x+sin(cp.y*.91+uTime*.72))*sin(cp.y+sin(cp.x*.71-uTime*.83))));
    float caustic=line*(1.-smoothstep(.2,1.32,depth))*smoothstep(.02,.16,depth)*(1.-marsh*.8)*smoothstep(.23,.72,a.g*.60+c.r*.40);
    L+=uSunC*s*caustic*.075*(1.-smoothstep(30.,42.,vD));
  }
  float nd=max(dot(n,v),0.),fr=.055+.945*pow(1.-nd,5.);
  fr=max(fr,marsh*(.35+.32*pow(1.-max(v.y,0.),2.)));
  vec3 rf=reflect(-v,n);rf.y=abs(rf.y);vec2 rq=rf.xz/(.16+rf.y);
  float cl=smoothstep(.46,.72,texture2D(uNoise,rq*.11+uTime*.0011).a*.62+texture2D(uNoise,rq*.32+uTime*.0016).r*.38)*smoothstep(.02,.25,rf.y);
  vec3 reflection=mix(mix(uFog*.69,uSky*1.15,smoothstep(.0,.5,rf.y)),uSunC*.28+uSky*.73,cl*.80);
  L=mix(L,reflection*mix(vec3(1.),vec3(.79,1.07,1.09),marsh),fr*.76);
  vec3 hv=normalize(uSun+v);float shine=max(dot(n,hv),0.);
  float glint=pow(shine,90.); L+=uSunC*s*(glint*.19+glint*glint*glint*2.8)*(1.-marsh*.43);
  L+=uSky*s*smoothstep(.78,1.,w1*.69+w2*.31)*smoothstep(.46,.75,b.g)*(.018+.027*wind)*waveLOD;
  // Waves dissolve into a broken, delicate edge. Inland lakes have lapping
  // water rather than a uniform strip of ocean surf.
  float foam=0.;
  if(depth<1.4 && coast>.002){
    float surf=wind*(1.-shelter);
    float w=depth+(a.r-.5)*.09+.035*sin(uTime*1.1+a.g*8.);
    float crest=smoothstep(.72-surf*.18,1.,cos(w*14.+uTime*1.82+b.r*3.8));
    float lace=smoothstep(.34,.69,c.r*.68+b.g*.32);
    foam=(1.-smoothstep(.015,.075+.05*surf,w))*(.22+.62*lace);
    foam+=crest*lace*(.34+surf*.53)*(1.-smoothstep(.12,.74+surf*.4,depth));
    foam*=1.-marsh*.92;foam*=1.-lake*.86;
  }
  // Rain rings cover every visible water surface, not just a random camera patch.
  if(uRain>.01 && vD<65.){
    float rip=(rainRing(p*3.2,.0)+rainRing(p*2.1+8.3,.37)*.48)*uRain*(1.-smoothstep(29.,65.,vD));
    L+=uSky*rip*.24;L*=1.-rip*.04;
  }
  float al=mix(mix(.29,.17,marsh),1.,smoothstep(.0,mix(1.7,.39,marsh),d));
  float ice=0.;
  if(coast>.002){
    float snow=seasonalSnowAt(fieldAt(p),p);ice=snow*coast*smoothstep(3.4,1.,d+(a.r-.5)*2.)*step(.3,snow);
    if(ice>.002){vec3 ic=mix(vec3(.72,.86,.94),vec3(.95,.97,1.),smoothstep(.4,.7,a.r));ic=mix(ic,vec3(.6,.78,.9),smoothstep(.03,.0,abs(b.r-.5))*.6);
      L=mix(L,lit(ic*ic,vec3(0.,1.,0.),v,vP,1.,0.,s),ice*.93);al=max(al,ice*.96);}
  }
  foam*=1.-ice;L=mix(L,(uSunC*(.3+.7*s)*.5+uSky)*.86,clamp(foam,0.,1.)*.78);
  al=max(al,clamp(foam,0.,1.)*.84);
  gl_FragColor=vec4(haze(L,vP,vD),al*smoothstep(-.12,.025,depth));
}`;

/** One tuft repeated many times around the point you look at. */
function tuft(blades) { const pos = [], idx = [], r = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; for (let b = 0; b < blades; b++) { const a = r(b) * 6.283, d = Math.sqrt(r(b + 50)) * 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d, t = r(b + 90) * 6.283, w = 0.5, i = pos.length / 4, q = r(b + 130); const C = Math.cos(t) * w, S = Math.sin(t) * w; const P = (u, y) => pos.push(x, z, y, 0); void P; for (const [u, y] of [[-1, 0], [1, 0], [-0.75, 0.55], [0.75, 0.55], [0, 1]]) pos.push(x, z, y, q, C * u, S * u, Math.cos(t + 1.57), Math.sin(t + 1.57)); void i; const o = b * 5; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); } return { data: new Float32Array(pos), idx }; }
const VG = /* glsl */ `${MAPS}${GROUND}
attribute vec4 aA, aB; attribute vec2 aC; attribute vec3 iC; uniform float uTime, uWind, uSpan, uD0; uniform sampler2D uNoise; varying vec3 vP, vN, vC; varying float vD, vT;
float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  vec2 cell = iC.xy + aC * iC.z; vec2 e2 = mod(cell, 2.0), e4 = mod(cell, 4.0), e8 = mod(cell, 8.0); float rk = dot(e8, e8) < 0.5 ? 3.0 : dot(e4, e4) < 0.5 ? 2.0 : dot(e2, e2) < 0.5 ? 1.0 : 0.0; float r1 = h1(cell + 91.7), r2 = h1(cell.yx + 17.3); vec2 p = (cell + (vec2(r1, r2) - 0.5) * exp2(rk)) * uSpan;
  gl_Position = vec4(0.0, 0.0, -9.0, 1.0); vP = vN = vC = vec3(0.0); vD = vT = 0.0; float h = hAt(p), far = distance(cameraPosition, vec3(p.x, h, p.y)) / uD0, edge = smoothstep(1.0, 0.72, far * exp2(-rk)); if (h < 0.2 || edge < 0.01) return; float wide = max(uSpan / 0.3, 0.6) * max(1.0, far * 1.45);
  vec4 f = fieldAt(p), z = zoneAt(p); float sn = snowAt(f, p); vec3 n = nAt(p); vec4 meadow = texture2D(uNoise, p / 14.0), detail = texture2D(uNoise, p / 4.3);
  float nz = meadow.r * 0.6 + detail.g * 0.4;
  float bio = f.r * 1.5 - f.b * 0.36; bio -= z.x * 0.9 * smoothstep(0.47, 0.6, meadow.g * 0.65 + detail.b * 0.35); float on = smoothstep(0.08, 0.3, bio + (r1 - 0.5) * 0.28) * smoothstep(0.2, 0.38, h) * step(1.0 - n.y, 0.17) * edge; float tall = mix(0.1, 0.36, clamp(bio, 0.0, 1.0)) * (0.65 + 0.7 * r2) * (1.0 + z.w * 0.5 - z.x * 0.25) * (1.0 - sn * 0.3); on *= step(sn * 0.94, r2); if (on < 0.02) return;
  // Blooms share a palette in patches, thinning out in dry or grazed grass.
  float bloom = smoothstep(0.47, 0.71, meadow.b * 0.72 + detail.r * 0.28);
  float flower = step(0.98 - bloom * (0.19 + 0.15 * uSpring) + 0.05 * (z.z + z.w), r1) * (1.0 - sn) * smoothstep(0.35, 0.6, f.r) * (1.0 - uAutumn * 0.8) * step(aA.w, 0.24); tall *= 1.0 + flower * 0.55;
  vec2 bp = p + aA.xy * 0.45 * wide; float y = mix(aA.z, smoothstep(0.0, 0.72, aA.z), flower);
  float gust = texture2D(uNoise, p / 34.0 - vec2(uTime * 0.045, uTime * 0.02)).r; vec2 bend = vec2(0.75, 0.35) * (gust * 0.7 - 0.12 + 0.1 * sin(uTime * 2.6 + r1 * 6.28 + p.x)) * uWind + (vec2(aA.w, fract(aA.w * 7.3)) - 0.5) * 0.9;
  float bw = 0.03 * wide * (1.0 + flower * y * 6.0) * (0.7 + 0.6 * aA.w); vec3 w = vec3(bp.x + aB.x * bw, 0.0, bp.y + aB.y * bw); w.y = hAt(bp) - 0.03 + y * tall * on; w.xz += bend * y * y * tall * on;
  vec3 col = grassCol(z, nz, detail.r); col *= mix(0.74, 1.1, y); col = mix(col, vec3(0.9, 0.83, 0.5), 0.3 * r2 * y * (1.0 - z.w)); float hue = meadow.a + 0.15 * (r2 - 0.5); vec3 fc = hue < 0.36 ? vec3(1.0, 0.95, 0.93) : hue < 0.5 ? vec3(1.0, 0.8, 0.28) : hue < 0.61 ? vec3(0.93, 0.55, 0.72) : vec3(0.68, 0.6, 0.95); col = mix(col, fc, flower * smoothstep(0.64, 0.82, y)); col = mix(col, vec3(0.84, 0.89, 0.97), sn * smoothstep(0.2, 0.9, y) * 0.85);
  vC = col; vT = y; vN = normalize(mix(n, vec3(aB.z, 0.4, aB.w), 0.28)); vP = w; vec4 m = viewMatrix * vec4(w, 1.0); vD = -m.z; gl_Position = projectionMatrix * m;
}`;
const FG = /* glsl */ `${LIGHT} varying vec3 vP, vN, vC; varying float vD, vT; void main() { vec3 v = normalize(cameraPosition - vP), n = normalize(vN); float sh = shadeAt(vP, vec3(0.0, 1.0, 0.0), 0.05); vec3 L = lit(vC * vC, n, v, vP, 0.55 + 0.45 * vT, 0.35, sh); L += vC * vC * uSunC * sh * pow(max(dot(-v, uSun), 0.0), 3.0) * 0.8 * vT; gl_FragColor = vec4(haze(L, vP, vD), 1.0); }`;

const CH = 8, SPAN = 0.17, TILE = 8.25;
const post = (x) => Math.max(0, Math.min(FN - 1, (x + SIZE / 2) * 2));

function blendByte(field, i, value, mix) {
  const delta = value * 255 - field[i], step = delta * mix;
  field[i] += Math.abs(step) < 1 && Math.abs(delta) >= 1 ? Math.sign(step) : step;
}
export class Island {
  constructor(scene) {
    this.sp=new THREE.Sphere();this.scene=scene;
    const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(TILE, TILE, 16, 16).rotateX(-Math.PI / 2); g.setAttribute('position', pl.attributes.position); g.setIndex(pl.index); this.tiles = new THREE.InstancedBufferAttribute(new Float32Array(512), 2); this.tiles.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', this.tiles); this.ground = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VT, fragmentShader: FT })); this.ground.frustumCulled = false; scene.add(this.ground);
    this.sea = new THREE.Mesh(new THREE.CircleGeometry(700, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false })); this.sea.renderOrder = 5; scene.add(this.sea); this.version = -1; this.resizeLand(SIZE); this.setGrass(100);
  }
  resizeLand(size){
    if(this.mapSize===size)return false;
    const n=this.mapSize=size,half=this.mapHalf=n/2,GN=this.gn=n/GS,HN=this.hn=n+1,FN=this.fn=n*2+1,tiles=this.tileN=n/8;
    U.uSize.value=n;U.uMapHalf.value=half;
    this.bounds=Array.from({length:tiles*tiles},()=>new THREE.Box3());
    this.dry=new Uint32Array((FN+1)**2);
    this.half=new Uint16Array(FN*FN);this.fine=new Float32Array(FN*FN);this.tmp=new Float32Array(FN*FN);
    this.rainPatch=new Uint8Array(GN*GN);this.snowpack=new Uint8Array(GN*GN);this.field=new Uint8Array(GN*GN*4);this.refuge=new Uint8Array(GN*GN).fill(128);this.zone=new Uint8Array(GN*GN*4);
    const tex=(key,data,n,format,type)=>{
      U[key].value?.dispose();const t=new THREE.DataTexture(data,n,n,format,type);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;U[key].value=t;
    };
    tex('uLand',this.half,FN,THREE.RedFormat,THREE.HalfFloatType);
    tex('uRainPatch',this.rainPatch,GN,THREE.RedFormat,THREE.UnsignedByteType);
    tex('uSnowpack',this.snowpack,GN,THREE.RedFormat,THREE.UnsignedByteType);
    tex('uField',this.field,GN,THREE.RGBAFormat,THREE.UnsignedByteType);
    tex('uRefuge',this.refuge,GN,THREE.RedFormat,THREE.UnsignedByteType);
    tex('uZone',this.zone,GN,THREE.RGBAFormat,THREE.UnsignedByteType);
    // Instance buffer capacity follows terrain, not the number of rendered tiles.
    if(this.tiles.count!==tiles*tiles){
      const old=this.ground.geometry,geo=new THREE.InstancedBufferGeometry();geo.setAttribute('position',old.getAttribute('position'));geo.setIndex(old.index);old.dispose();this.ground.geometry=geo;
      this.tiles=new THREE.InstancedBufferAttribute(new Float32Array(tiles*tiles*2),2).setUsage(THREE.DynamicDrawUsage);
      this.ground.geometry.setAttribute('iT',this.tiles);
    }
    this.ground.geometry.instanceCount=0;this.version=-1;this.viewLand=null;this.rainActive=false;this.rainKey=null;this.refugeActive=false;this.refugeWarm=this.refugeShade=null;U.uLocalRain.value=0;return true;
  }
  post(x){return Math.max(0,Math.min(this.fn-1,(x+this.mapHalf)*2));}
  /** n: how much grass, 100 = the full field. */
  setGrass(n) {
    this.viewLand = null;
    if (this.grass) { this.scene.remove(this.grass, this.farGrass); this.farGrass.geometry.dispose(); this.farGrass = null; this.grass.geometry.dispose(); this.grass.material.dispose(); this.grass = null; } this.count = n; if (!n) return; const { data, idx } = tuft(n < 60 ? 5 : 6), V = data.length / 8, all = new Float32Array(V * 10 * CH * CH), ix = new Uint16Array(idx.length * CH * CH);
    for (let k = 0; k < CH * CH; k++) { for (let i = 0; i < V; i++) { const o = (k * V + i) * 10; for (let q = 0; q < 8; q++) all[o + q] = data[i * 8 + q]; all[o + 8] = k % CH; all[o + 9] = Math.floor(k / CH); } for (let i = 0; i < idx.length; i++) ix[k * idx.length + i] = idx[i] + k * V; }
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.InterleavedBuffer(all, 10); g.setAttribute('aA', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('aC', new THREE.InterleavedBufferAttribute(b, 2, 8)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setIndex(new THREE.BufferAttribute(ix, 1)); this.patch = new THREE.InstancedBufferAttribute(new Float32Array(3 * 900), 3); this.patch.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', this.patch); g.instanceCount = 0;
    this.d0 = 15 * Math.sqrt(n / 100); this.grass = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uSpan: { value: SPAN }, uD0: { value: this.d0 } }, vertexShader: VG, fragmentShader: FG, side: THREE.DoubleSide })); this.grass.frustumCulled = false; // At coarse spacing the middle bend is subpixel. Share blade data
    // and material but submit just the two roots and tip of each blade.
    const far = new THREE.InstancedBufferGeometry(), tips = new Uint16Array(ix.length / 3);
    for (let i = 0; i < tips.length; i += 3) {
      const base = i / 3 * 5;
      tips[i] = base; tips[i + 1] = base + 1; tips[i + 2] = base + 4;
    }
    for (const k of ['position', 'aA', 'aB', 'aC']) far.setAttribute(k, g.attributes[k]);
    this.farPatch = new THREE.InstancedBufferAttribute(new Float32Array(3 * 900), 3).setUsage(THREE.DynamicDrawUsage);
    far.setAttribute('iC', this.farPatch);
    far.setIndex(new THREE.BufferAttribute(tips, 1));
    far.instanceCount = 0;
    this.farGrass = new THREE.Mesh(far, this.grass.material);
    this.farGrass.frustumCulled = false;
    this.scene.add(this.grass, this.farGrass);
  }
  /** Send only the ground and grass that the camera can see: fine tufts close by, wider ones further off. */
  view(eye, fr, land) {
    // Wind and seasonal shading run in the shader. Only visibility changes
    // require rebuilding and uploading the terrain and grass instance lists.
    if (this.viewLand === land && this.viewVersion === land.version && this.viewEye.equals(eye)
        && fr.planes.every((p, i) => p.equals(this.viewFrustum.planes[i]))) return;
    this.viewLand = land;
    this.viewVersion = land.version;
    (this.viewEye ??= new THREE.Vector3()).copy(eye);
    (this.viewFrustum ??= new THREE.Frustum()).copy(fr);
    const T = this.tiles, S = this.sp; let n = 0;
    for (const box of this.bounds) {
      if (fr.intersectsBox(box)) T.setXY(n++, box.min.x + TILE / 2, box.min.z + TILE / 2);
    }
    T.clearUpdateRanges(); T.addUpdateRange(0, n * 2); T.needsUpdate = true; this.ground.geometry.instanceCount = n;
    if (!this.grass) return; const P = this.patch, w = CH * SPAN; let m = 0, far = 0;
    const go = (ix, iz, l) => { const st = 2 ** l, sz = w * st, x = (ix * SPAN) + sz / 2, z = (iz * SPAN) + sz / 2, h = land.height(Math.max(-this.mapHalf+.1, Math.min(this.mapHalf-.1, x)), Math.max(-this.mapHalf+.1, Math.min(this.mapHalf-.1, z))), r = sz * 0.75 + 0.7; if (h < -0.35 * sz - 0.3) return; S.center.set(x, h, z); S.radius = r + sz * 0.3; if (!fr.intersectsSphere(S)) return; const d = Math.hypot(eye.x - x, eye.y - h, eye.z - z) - S.radius; if (l && d < this.d0 * 2 ** (l - 1)) { const q = CH * st / 2; go(ix, iz, l - 1); go(ix + q, iz, l - 1); go(ix, iz + q, l - 1); go(ix + q, iz + q, l - 1); return; } if (d > this.d0 * 8 || m + far >= 900 || !this.canGrow(x, z, sz)) return; if (l >= 2) this.farPatch.setXYZ(far++, ix, iz, st);
      else P.setXYZ(m++, ix, iz, st); };
    const R = Math.ceil(this.mapHalf / (w * 8)); for (let j = -R; j < R; j++) for (let i = -R; i < R; i++) go(i * CH * 8, j * CH * 8, 3); P.clearUpdateRanges(); P.addUpdateRange(0, m * 3); P.needsUpdate = true; this.grass.geometry.instanceCount = m;
    this.farPatch.clearUpdateRanges();
    if (far) { this.farPatch.addUpdateRange(0, far * 3); this.farPatch.needsUpdate = true; }
    this.farGrass.geometry.instanceCount = far;
  }
  sync(land, st, snap = false, items = [], clouds=[],springs=[]) {
    if(this.resizeLand(land.size))snap=true;const GN=this.gn,HALF=this.mapHalf;
    U.uLake.value.set(...land.lake); this.syncRain(clouds);
    if (land.version !== this.version || snap) { this.version = land.version; this.smooth(land.h); this.indexTerrain(); U.uLand.value.needsUpdate = true; for (let k = 0; k < GN * GN; k++) for (let q = 0; q < 4; q++) this.zone[k * 4 + q] = land.zone[k * 5 + q + 1] * 255; U.uZone.value.needsUpdate = true; }
    const F = this.field, m = snap ? 1 : 0.25;
    // The climate lens samples the same actual refuge influence as the
    // animals. Touch only nearby cells, not every station for every cell.
    let warmth, shade;
    if (items.some(p => p.k === 'sunstone' || p.k === 'shade')) {
      warmth = (this.refugeWarm ??= new Float64Array(GN * GN)); shade = (this.refugeShade ??= new Float64Array(GN * GN));
      warmth.fill(0); shade.fill(0);
      for (const p of items) {
        if ((p.k !== 'sunstone' && p.k !== 'shade') || land.height(p.x, p.z) <= 0) continue;
        const a = p.k === 'sunstone' ? warmth : shade;
        for (let j = Math.max(0, Math.floor((p.z + HALF - 3) / GS)); j <= Math.min(GN - 1, Math.floor((p.z + HALF + 3) / GS)); j++)
          for (let i = Math.max(0, Math.floor((p.x + HALF - 3) / GS)); i <= Math.min(GN - 1, Math.floor((p.x + HALF + 3) / GS)); i++) {
            const k = j * GN + i;
            if (land.cellHeight(k) > 0) a[k] = Math.max(a[k], refugeInfluence(p, i * GS - HALF + 1, j * GS - HALF + 1));
          }
      }
    }
    if (warmth || this.refugeActive) {
      let changed = false;
      for (let k = 0; k < GN * GN; k++) {
        const v = warmth ? Math.round(128 + (warmth[k] - shade[k]) * 127 / 0.48) : 128;
        if (this.refuge[k] !== v) { this.refuge[k] = v; changed = true; }
      }
      if (changed) U.uRefuge.value.needsUpdate = true;
      this.refugeActive = !!warmth;
    }
    let snowChanged=false; U.uWeatherLife.value=land.snowpack ? 1 : 0;
    for (let k = 0; k < GN * GN; k++) {
      if (land.snowpack) { const v=Math.round(land.snowpack[k]*255); if(v!==this.snowpack[k]) { this.snowpack[k]=v; snowChanged=true; } }
      const o = k * 4;
      blendByte(F, o, land.grass[k], m);
      blendByte(F, o + 1, land.wet[k], m);
      blendByte(F, o + 2, land.trod[k], m);
      blendByte(F, o + 3, (land.baseT(k) + 1.2) / 2.4, m);
    }
    if (snowChanged) U.uSnowpack.value.needsUpdate=true;
    // Trim the displayed grass only. The simulation still owns forage levels.
    for (const p of items) {
      if (p.k !== 'cottage' && p.k !== 'bed' && p.k !== 'rug' && p.k !== 'shade' && p.k !== 'sunstone') continue;
      const r = p.k === 'cottage' ? 3 : 2;
      for (let x = -r; x <= r; x += 2) for (let z = -r; z <= r; z += 2) {
        F[land.cell(p.x + x, p.z + z) * 4] = 0;
      }
    }
    for(const p of springs){if(land.height(p.x,p.z)<=.18)continue;const r=p.landmark?1.65:1.25;for(let j=Math.max(0,Math.floor((p.z+HALF-r)/GS));j<=Math.min(GN-1,Math.floor((p.z+HALF+r)/GS));j++)for(let i=Math.max(0,Math.floor((p.x+HALF-r)/GS));i<=Math.min(GN-1,Math.floor((p.x+HALF+r)/GS));i++){const x=i*GS-HALF+1,z=j*GS-HALF+1;if((x-p.x)**2+(z-p.z)**2<(r+.65)**2)F[(j*GN+i)*4]=0;}}
    U.uField.value.needsUpdate = true; U.uST.value = st;
  }
  // Rebuild alongside the height texture, including after sculpting or loading.
  syncRain(clouds){
    const GN=this.gn,HALF=this.mapHalf;
    // Rasterize only the affected disk cells. No per-fragment cloud list.
    if(!clouds.length && !this.rainActive){U.uLocalRain.value=0;return;}
    // During the steady part of a shower and while paused, neither geometry
    // nor the raster changes. Avoid clearing and uploading identical bytes.
    const key=clouds.map(c=>[c.x,c.z,c.r,Math.round(Math.min(1,.7+clampRain(9-c.left)*1.1)*Math.min(1,c.left/.7)*255)].join(',')).join('|');
    if(key===this.rainKey)return;
    this.rainKey=key;
    const F=this.rainPatch;F.fill(0);
    for(const c of clouds){
      const age=clampRain(9-c.left),a=Math.min(1,.7+age*1.1)*Math.min(1,c.left/.7),R=c.r;
      for(let z=Math.max(0,Math.floor((c.z+HALF-R)/GS));z<=Math.min(GN-1,Math.floor((c.z+HALF+R)/GS));z++)
        for(let x=Math.max(0,Math.floor((c.x+HALF-R)/GS));x<=Math.min(GN-1,Math.floor((c.x+HALF+R)/GS));x++){
          const d=Math.hypot(x*GS-HALF+1-c.x,z*GS-HALF+1-c.z)/R;
          if(d>=1)continue;const power=a*Math.min(1,(1-d)*2.8),k=z*GN+x;
          F[k]=Math.max(F[k],Math.round(power*255));
        }
    }
    this.rainActive=clouds.length>0;U.uLocalRain.value=+this.rainActive;U.uRainPatch.value.needsUpdate=true;
  }
  indexTerrain() {
    this.viewLand = null;
    const FN=this.fn,H = this.fine, D = this.dry, stride = FN + 1;
    // Summed area table of possible grass roots. Leave room for half-float rounding.
    for (let j = 0; j < FN; j++) {
      let row = 0;
      for (let i = 0; i < FN; i++) {
        if (H[j * FN + i] >= 0.199) row++;
        D[(j + 1) * stride + i + 1] = D[j * stride + i + 1] + row;
      }
    }
    for (let k = 0; k < this.bounds.length; k++) {
      const x=(k%this.tileN-this.tileN/2)*TILE,z=(Math.floor(k/this.tileN)-this.tileN/2)*TILE;
      const right = Math.ceil(this.post(x + TILE)), bottom = Math.ceil(this.post(z + TILE));
      let lo = Infinity, hi = -Infinity;
      for (let j = Math.floor(this.post(z)); j <= bottom; j++) {
        for (let i = Math.floor(this.post(x)); i <= right; i++) {
          const h = H[j * FN + i];
          lo = Math.min(lo, h); hi = Math.max(hi, h);
        }
      }
      // Include both texels used by linear filtering and half-float rounding.
      this.bounds[k].min.set(x, lo - 0.01, z);
      this.bounds[k].max.set(x + TILE, hi + 0.01, z + TILE);
    }
  }
  canGrow(x, z, size) {
    // Even a fine patch can contain a rank-three root jittered by four cells.
    const FN=this.fn,r = size / 2 + 4 * SPAN, D = this.dry;
    const a = Math.floor(this.post(x - r)), b = Math.ceil(this.post(x + r)) + 1;
    const top = Math.floor(this.post(z - r)) * (FN + 1), bottom = (Math.ceil(this.post(z + r)) + 1) * (FN + 1);
    return D[bottom + b] - D[bottom + a] > D[top + b] - D[top + a];
  }
  smooth(h) { const F = this.fine, T = this.tmp, N = this.fn, H = this.hn; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i >> 1, b = j >> 1, c = Math.min(H - 1, a + (i & 1)), d = Math.min(H - 1, b + (j & 1)); F[j * N + i] = (h[b * H + a] + h[b * H + c] + h[d * H + a] + h[d * H + c]) / 4; } for (let k = 0; k < 2; k++) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i; T[o] = i && i < N - 1 ? (F[o - 1] + 2 * F[o] + F[o + 1]) / 4 : F[o]; } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i; F[o] = j && j < N - 1 ? (T[o - N] + 2 * T[o] + T[o + N]) / 4 : T[o]; } } for (let i = 0; i < F.length; i++) this.half[i] = THREE.DataUtils.toHalfFloat(F[i]); }
}
