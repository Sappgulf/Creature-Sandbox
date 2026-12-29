// One light for the whole island: a sun (or moon) with a soft shadow, sky
// above, warm bounce from the ground, drifting cloud shade and distance haze.
import * as THREE from 'three';

export const U = {
  uWinter: { value: 0 }, uSpring: { value: 0 }, uAutumn: { value: 0 },
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.75, 0.35).normalize() }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(60, 220) },
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowPx: { value: 1 / 2048 }, uNoise: { value: null }, uCloud: { value: 0.35 }, uWind: { value: 1 }, uMist: { value: 0 }, uWet: { value: 0 }, uRain:{value:0}, uLocalRain:{value:0}, uRainPatch:{value:null}, uMapHalf:{value:64}, uNight: { value: 0 },
  uLand: { value: null }, uField: { value: null }, uTint: { value: null }, uSeason: { value: 0 }, uSize: { value: 128 }, uFocus: { value: new THREE.Vector3() },
};

/** A tiling noise picture made once: four soft layers in one texture. */
export function noiseTexture(n = 128) {
  const px = new Uint8Array(n * n * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let ch = 0; ch < 4; ch++) { const sum = new Float32Array(n * n); let amp = 1;
    for (const c of [[4, 8, 16, 32], [8, 16, 32], [16, 32, 64], [3, 6, 12]][ch]) { const g = Array.from({ length: c * c }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * c, v = (y / n) * c, X = Math.floor(u), Y = Math.floor(v); let a = u - X, b = v - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i, j) => g[((Y + j) % c) * c + ((X + i) % c)]; sum[y * n + x] += amp * ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b); } amp *= 0.55; }
    let lo = 1e9, hi = -1e9; for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) px[i * 4 + ch] = ((sum[i] - lo) / (hi - lo)) * 255; }
  const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const LIGHT = /* glsl */ `
precision highp sampler2DShadow;
uniform float uTime, uShadowPx, uCloud, uMist, uWet, uRain, uLocalRain, uMapHalf, uNight, uWind; uniform vec3 uSun, uSunC, uSky, uGnd, uFog; uniform vec2 uFogR; uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform sampler2D uNoise,uRainPatch;
float shadeAt(vec3 p, vec3 n, float bias) {
  vec4 s = uShadowM * vec4(p + n * bias, 1.0); vec3 q = s.xyz / s.w; vec2 ed = abs(q.xy - 0.5); float out1 = smoothstep(0.44, 0.5, max(ed.x, ed.y)); if (out1 >= 1.0 || q.z > 1.0) return 1.0; q.z -= 0.0006;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) * (uShadowPx * 2.1); float r = 0.0;
  #ifdef FUR
    return mix(0.5 * (texture(uShadow, vec3(q.xy + m * vec2(-0.5, 0.3), q.z)) + texture(uShadow, vec3(q.xy + m * vec2(0.5, -0.4), q.z))), 1.0, out1);
  #endif
  r += texture(uShadow, vec3(q.xy + m * vec2(0.18, 0.12), q.z)); r += texture(uShadow, vec3(q.xy + m * vec2(-0.62, 0.38), q.z)); r += texture(uShadow, vec3(q.xy + m * vec2(0.45, -0.7), q.z)); r += texture(uShadow, vec3(q.xy + m * vec2(0.7, 0.66), q.z)); r += texture(uShadow, vec3(q.xy + m * vec2(-0.35, -0.9), q.z));
  return mix(r * 0.2, 1.0, out1);
}
float cloudAt(vec2 p) { float c = texture2D(uNoise, p / 150.0 + vec2(uTime * 0.0032, uTime * 0.0014)).a; float local=uLocalRain>0.5 && max(abs(p.x),abs(p.y))<uMapHalf ? texture2D(uRainPatch,(p+uMapHalf)/(uMapHalf*2.0)).r:0.0; return (1.0 - uCloud * smoothstep(0.42, 0.72, c))*(1.0-.40*local); }
vec3 lit(vec3 alb, vec3 n, vec3 v, vec3 p, float ao, float soft, float sh) {
  float nl = dot(n, uSun), w = clamp((nl + soft) / (1.0 + soft), 0.0, 1.0); sh *= cloudAt(p.xz);
  vec3 sun = uSunC * w * mix(sh, 1.0, 0.0); sun *= mix(vec3(1.0), vec3(1.18, 0.98, 0.86), (1.0 - w) * soft);
  float up = n.y * 0.5 + 0.5; vec3 amb = mix(uGnd, uSky, up) * ao;
  return alb * (sun * (0.55 + 0.45 * ao) + amb);
}
vec3 haze(vec3 c, vec3 p, float d) { float f = 1.0 - exp(-max(0.0, d - uFogR.x) / uFogR.y); f += uMist * 0.49 * smoothstep(6.0, 52.0, d) * (1.0 - smoothstep(0.0, 8.0, p.y)); f = clamp(f + 0.16 * smoothstep(8.0, -1.0, p.y) * smoothstep(30.0, 140.0, d), 0.0, 0.94); return mix(c, uFog, f); }
`;

/** Shadow pass: its own scene of simple stand-ins, drawn into a depth picture. */
export class Shadow {
  constructor(size = 2048) {
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 160); this.set(size);
  }
  set(size) {
    this.rt?.dispose(); const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: d, stencilBuffer: false, generateMipmaps: false }); this.size = size; U.uShadow.value = d; U.uShadowPx.value = 1 / size;
  }
  render(gl, focus, radius) {
    const c = this.cam, s = U.uSun.value; c.left = c.bottom = -radius; c.right = c.top = radius; c.updateProjectionMatrix();
    // snap to whole shadow pixels so edges do not crawl
    c.position.copy(focus).addScaledVector(s, 80); c.up.set(0, 1, 0); if (Math.abs(s.y) > 0.99) c.up.set(0, 0, 1); c.lookAt(focus); c.updateMatrixWorld();
    const px = (2 * radius) / this.size, v = focus.clone().applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()), o = new THREE.Vector3(0, 0, 0).applyMatrix4(c.matrixWorldInverse);
    const dx = Math.round(o.x / px) * px - o.x, dy = Math.round(o.y / px) * px - o.y; void v; const X = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), Y = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1); c.position.addScaledVector(X, -dx).addScaledVector(Y, -dy); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    gl.setRenderTarget(this.rt); gl.clear(false, true, false); gl.render(this.scene, c); gl.setRenderTarget(null);
    U.uShadowM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
}
