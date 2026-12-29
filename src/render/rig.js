// Bringing a body to life: a small skeleton, feet that find the ground, and a
// set of moods and actions that all blend into each other.
import { B, PARENT } from '../art/body.js';
import { poseData, ROW, GENE, NB, markPoseRow } from './skin.js';
import { clamp, lerp, damp, smooth, wrap, TAU } from '../core/math.js';

const M = (n) => Array.from({ length: n }, () => new Float32Array(12)); // rows of 3x4
const W = M(NB), Lm = new Float32Array(12);
function setTRS(m, x, y, z, ax, ay, az, sx, sy, sz) { // R = Ry * Rx * Rz
  const a = Math.cos(ax), b = Math.sin(ax), c = Math.cos(ay), d = Math.sin(ay), e = Math.cos(az), f = Math.sin(az);
  m[0] = (c * e + d * b * f) * sx; m[1] = (-c * f + d * b * e) * sy; m[2] = d * a * sz; m[3] = x;
  m[4] = a * f * sx; m[5] = a * e * sy; m[6] = -b * sz; m[7] = y;
  m[8] = (-d * e + c * b * f) * sx; m[9] = (d * f + c * b * e) * sy; m[10] = c * a * sz; m[11] = z;
}
function mul(o, a, b) { for (let r = 0; r < 12; r += 4) { const x = a[r], y = a[r + 1], z = a[r + 2], w = a[r + 3]; o[r] = x * b[0] + y * b[4] + z * b[8]; o[r + 1] = x * b[1] + y * b[5] + z * b[9]; o[r + 2] = x * b[2] + y * b[6] + z * b[10]; o[r + 3] = x * b[3] + y * b[7] + z * b[11] + w; } }

const KEYS = ['bodyY', 'pitch', 'roll', 'twist', 'chest', 'neckP', 'neckY', 'headP', 'headY', 'headR', 'earP', 'earS', 'tailP', 'tailY', 'fold', 'rear', 'crouch', 'blink', 'mood', 'mouth', 'lookX', 'lookY', 'shake', 'side'];
const FEET = [[B.fl1, 0, 0], [B.fr1, 0.5, 0.12], [B.bl1, 0.72, 0.5], [B.br1, 0.22, 0.62]];

export class Rig {
  constructor(p, mesh, row, seed) {
    this.p = p; this.f = mesh.frame; this.rest = mesh.rest; this.row = row; this.t = seed * 13.7; this.seed = seed; this.phase = seed * 5; this.spd = 0; this.v = {}; this.g = {}; for (const k of KEYS) this.v[k] = this.g[k] = 0;
    this.nextBlink = 1 + seed * 3; this.nextTwitch = 0.5 + seed * 3; this.twitch = 0; this.glance = [0, 0]; this.nextGlance = 0; this.turn = 0; this.lastH = null; this.hop = 0; this.head = [0, 0, 0]; this.feet = [0, 0, 0, 0]; this.stepped = -1; this.wet = 0; this.snow = 0; this.fade = 1; this.flash = 0;
    // Segment lengths and rest angles are fixed for this animal, even as it grows.
    this.legs = this.f.legs.map(({ top, mid, foot }) => ({
      upper: Math.hypot(mid[1] - top[1], mid[2] - top[2]),
      lower: Math.hypot(foot[1] - mid[1], foot[2] - mid[2]),
      r1: Math.atan2(top[2] - mid[2], top[1] - mid[1]),
      r2: Math.atan2(mid[2] - foot[2], mid[1] - foot[1])
    }));
    this.loc = Array.from({ length: NB }, () => [0, 0, 0, 0, 0, 0, 1, 1, 1]);
  }
  /** s: {x,y,z,h (heading), speed, act, k (0..1 through the act), grow, look:[x,y,z]|null, slopeP, slopeR, swim, cold, hot, food:[x,y,z]|null, happy} */
  update(dt, s) {
    markPoseRow(this.row);
    const { p, f, v, g, rest } = this; this.t += dt; const t = this.t, act = s.act, gw = s.grow, legK = lerp(0.66, 1, gw), headK = lerp(1.42, 1, gw), sc = p.scale * lerp(0.34, 1, gw) * (s.pop ?? 1);
    this.sc = sc; const drop = f.L * (1 - legK); const sp = s.speed / sc; this.spd = damp(this.spd, sp, 9, dt); const run = smooth(1.7, 3.6, this.spd), walk = clamp(this.spd / 0.8);
    if (this.lastH === null) this.lastH = s.h; const dh = wrap(s.h - this.lastH); this.lastH = s.h; this.turn = damp(this.turn, clamp(dh / Math.max(dt, 0.001) * 0.16, -0.7, 0.7), 6, dt);
    for (const k of KEYS) g[k] = 0; g.earS = 0;
    const br = Math.sin(t * (1.9 + 2.5 * run) + this.seed);
    // idle life
    this.nextBlink -= dt; if (this.nextBlink < -0.13) this.nextBlink = 1.6 + ((Math.sin(t * 91.7) + 1) * 2.2); const blinking = this.nextBlink < 0 ? 1 : 0;
    this.nextGlance -= dt; if (this.nextGlance < 0) { this.nextGlance = 1.4 + (Math.sin(t * 37.1) + 1) * 1.8; this.glance = Math.sin(t * 17.3) > -0.2 ? [Math.sin(t * 51.3) * 0.85, Math.sin(t * 29.9) * 0.22] : [0, 0]; }
    this.nextTwitch -= dt; if (this.nextTwitch < 0) { this.nextTwitch = 1.5 + (Math.sin(t * 77) + 1) * 2.5; this.twitch = Math.sin(t * 3.7) > 0 ? 1 : -1; } this.twitch = damp(this.twitch, 0, 7, dt);
    g.neckY = this.glance[0] * (1 - run) * 0.6 + this.turn * 0.8; g.headY = this.glance[0] * 0.5 * (1 - run); g.headP = this.glance[1] - 0.05; g.tailY = Math.sin(t * (1.25 + p.social) + this.seed) * (0.13 + p.social * 0.2) - this.turn;
    // Settle into a listening tilt as an idle animal glances sideways.
    if (act === 'idle' || act === 'sit') {
      g.headR = this.glance[0] * (0.11 + 0.15 * (1 - p.nerve));
      g.earP += Math.sin(t * 2.3 + this.seed * TAU) * 0.09;
    }
    g.tailP = 0.05 + run * 0.35; g.earP -= run * 0.7; g.neckP = run * 0.25; g.mood = s.happy ? 0.8 : 0.25; g.twist = this.turn * 0.35; g.roll = -this.turn * 0.22 * walk;
    const headLow = (height = 0.05) => { // bring the muzzle to the ground, or as near as this body can
      const R = Math.hypot(f.tip[1] - f.n0[1], f.tip[2] - f.n0[2]), a0 = Math.atan2(f.tip[1] - f.n0[1], f.tip[2] - f.n0[2]), n0 = f.n0[1] - drop, want = clamp((height - n0) / R, -1, 1), short = Math.max(0, n0 - R * 0.96 - (height - 0.05)); g.neckP = a0 - Math.asin(want) - 0.35 - Math.min(0.5, short * 1.6); g.headP = 0.35; g.chest = 0; g.pitch = Math.min(0.62, short * 1.5); g.neckY = this.turn * 0.3; g.headY = 0; };
    switch (act) {
      case 'drink': {
        headLow(s.bowlHeight==null?.06:clamp(s.bowlHeight/sc,.03,f.tip[1]-drop));
        const elapsed=s.elapsed??0,hunter=!!p.hunter,lap=Math.max(0,Math.sin(elapsed*(hunter?12:6.2)+this.seed));
        const swallow=hunter?0:Math.max(0,Math.sin(elapsed*1.9-1.2))**4;
        g.mouth=lap*(hunter?.30:.16)*(1-swallow*.8);g.neckP-=swallow*.075;g.headP-=swallow*.11;
        g.neckY=Math.sin(t*2.1)*.038;g.tailY+=Math.sin(t*1.4)*.14;g.mood=.55;
        if(s.naturalWater){g.earP+=Math.sin(elapsed*(hunter?2.8:1.7))*.10;g.headR=Math.sin(t*1.7)*.035;}
        break;
      }
      case 'graze': case 'eat': headLow(s.bowlHeight == null ? 0.05 : clamp(s.bowlHeight / sc, 0.05, f.tip[1] - drop)); g.mouth = Math.max(0, Math.sin(t * 9)) * 0.55; g.neckY = Math.sin(t * 1.1 + this.seed) * (s.bowlHeight == null ? 0.28 : 0.07); g.tailY += Math.sin(t * 2.2) * 0.3; g.mood = 0.7; break;
      case 'dig': headLow(); g.neckP += Math.sin(t * 11) * 0.09; g.headY = Math.sin(t * 11) * 0.2; break;
      case 'reach': { const y = (s.food ? s.food[1] - s.y : p.reach) / sc, top = f.tip[1] - drop, more = y - top; g.neckP = -clamp(more * 0.9 + 0.35, 0.2, 0.95); g.headP = 0.35; g.rear = clamp((more - f.nl * 0.35 - 0.1) * 1.5, 0, 0.85); g.mouth = Math.max(0, Math.sin(t * 9)) * 0.6; g.neckY = Math.sin(t * 1.7) * 0.15; g.headY = 0; break; }
      case 'sleep': g.fold = 1; g.blink = 1; g.neckY = this.seed > 0.5 ? 1.25 : -1.25; g.neckP = 0.95 + f.nl * 0.35; g.headP = 0.2; g.headY = g.neckY * 0.5; g.tailY = -g.neckY * 1.1; g.tailP = -0.25; g.earP = -0.45; g.mood = 0.4; g.roll = g.neckY * 0.06; break;
      case 'rest': g.fold = 0.92; g.headP += 0.05; g.neckP = 0.1; g.blink = 0.35; g.mood = 0.6; break;
      case 'sit': g.rear = 0.42; g.side = 1; g.headP += 0.2; g.mood = 0.6; break;
      case 'groom': {
        const elapsed=s.elapsed??0,wet=smooth(.36,.68,s.wet??0),shiver=wet*smooth(0,.15,elapsed)*(1-smooth(.96,1.42,elapsed)),beat=Math.sin(elapsed*42);
        g.neckY=1.7*(this.seed>.5?1:-1)*(1-shiver*.8);g.neckP=.35;g.headY=g.neckY*.45;
        g.headP=.30+Math.sin(t*7)*.18;g.blink=.7;
        g.twist+=beat*.29*shiver;g.roll+=Math.cos(elapsed*42)*.19*shiver;
        g.headR=-beat*.28*shiver;g.earS+=beat*.28*shiver;g.tailY-=beat*.38*shiver;g.shake=Math.max(g.shake,shiver*.70);
        break;
      }
      case 'court': g.headP = -0.1 + Math.sin(t * 5) * 0.25; g.neckP = -0.25; g.tailP = 0.7; g.tailY = Math.sin(t * 7) * 0.6; g.mood = 1; g.roll = Math.sin(t * 5) * 0.1; g.bodyY = Math.abs(Math.sin(t * 5)) * 0.09; g.headR = Math.sin(t * 2.5) * 0.25; break;
      case 'tend': case 'snuggle': {
        const adult = act === 'tend', beat = Math.sin((s.elapsed ?? 0) * 5.2);
        const ease = clamp((s.elapsed ?? 0) * 2.5);
        g.neckP = ease * (adult ? 0.45 + 0.15 * beat : -0.32);
        g.headR = ease * (adult ? 0.12 * beat : 0.24 * Math.sin(t * 2));
        g.earP = adult ? 0.18 : -0.38;
        g.crouch = adult ? 0.09 : 0.18;
        g.blink = adult ? 0 : 0.8;
        g.tailY = Math.sin(t * (adult ? 3 : 7)) * (adult ? 0.28 : 0.62);
        g.mouth = adult ? Math.max(0, beat) * 0.32 : 0;
        g.mood = 1;
        break;
      }
      case 'greet': {
        // A confident nod or a quieter head tilt, with a different beat for each partner.
        const nod = Math.sin(t * (4 + p.social * 3) + this.seed * TAU);
        g.neckP = -0.2 + nod * (0.12 + 0.18 * p.nerve);
        g.headR = (this.seed < 0.5 ? -1 : 1) * (1 - p.nerve) * 0.45;
        g.earP = 0.28 + 0.14 * nod; g.tailP = 0.2 + p.nerve * 0.5;
        g.tailY = Math.sin(t * (5 + p.social * 6)) * (0.2 + 0.7 * p.social);
        g.mouth = Math.max(0, nod) * 0.28; g.mood = 0.95;
        break;
      }
      case 'nurse': {
        const sip = Math.sin(t * 8.4);
        g.neckP = 0.24 + sip * 0.06; g.headP = -0.32; g.mouth = 0.16 + sip * 0.12;
        g.earP = -0.2; g.blink = 0.55; g.tailY = Math.sin(t * 5) * 0.32; g.mood = 0.9;
        break;
      }
      case 'nuzzle': {
        const lean = Math.sin(clamp((s.elapsed ?? 0) / 1.6) * Math.PI);
        g.neckP = 0.28 + lean * 0.22; g.headP = 0.16; g.headR = Math.sin(t * 3) * 0.32;
        g.earP = -(0.75 - p.nerve * 0.5) * lean; g.tailP = 0.2 + 0.4 * p.social;
        g.tailY = Math.sin(t * (6 + p.social * 6)) * (0.2 + lean * p.social);
        g.blink = 0.88; g.mood = 1; g.crouch = lean * 0.16;
        break;
      }
      case 'play': {
        // Bow, spring, then absorb the landing. Partners bound out of phase.
        const beat = (t * (0.72 + this.seed * 0.13)) % 1;
        const flight = clamp((beat - 0.35) / 0.42), hop = 4 * flight * (1 - flight);
        const bow = smooth(0, 0.22, beat) * (1 - smooth(0.26, 0.38, beat));
        const land = smooth(0.72, 0.8, beat) * (1 - smooth(0.8, 1, beat));
        g.crouch = 0.48 * bow + 0.42 * land; g.pitch = 0.31 * bow + (flight - 0.5) * hop * 0.85;
        g.bodyY = hop * 0.58; g.fold = hop * 0.32; g.twist = Math.sin(t * 3) * hop * 0.24;
        g.neckP = -0.42 * bow; g.earP = 0.35 * bow - 0.5 * hop;
        g.tailP = 0.75; g.tailY = Math.sin(t * 13) * 0.78; g.mood = 1; g.mouth = 0.28;
        break;
      }
      case 'alert': g.neckP = -0.45; g.headP = 0.25; g.earP = 0.3; g.earS = -0.15; g.mood = -0.1; g.neckY = this.glance[0] * 1.2; g.lookY = 0; g.tailP = 0.6; break;
      case 'flee': g.earP = -0.95; g.neckP = 0.15; g.mood = -0.3; g.tailP = 0.8; break;
      case 'stalk': g.crouch = 0.55; g.neckP = 0.45; g.headP = -0.35; g.earP = 0.2; g.tailP = -0.2; g.tailY = Math.sin(t * 2.4) * 0.5; g.mood = -0.8; g.neckY = 0; g.headY = 0; break;
      case 'chase': g.neckP = 0.35; g.headP = -0.2; g.earP = -0.4; g.mood = -0.8; g.mouth = 0.4; g.neckY = 0; break;
      case 'call': g.neckP = -0.6; g.headP = -0.35; g.mouth = 0.5 + 0.5 * Math.sin(t * 6); g.earP = -0.3; g.mood = 0.6; break;
      case 'birth': g.fold = 0.9; g.neckY = 1.3; g.neckP = 0.5; g.headY = 0.5; g.mood = 1; g.blink = 0.4; break;
      case 'held': g.fold = 0; g.neckP = -0.1; g.mood = 0.3; g.earP = -0.4 + Math.sin(t * 6) * 0.1; g.tailY = Math.sin(t * 5) * 0.5; g.pitch = -0.25 + Math.sin(t * 2.2) * 0.08; g.roll = Math.sin(t * 1.7) * 0.12; break;
      case 'die': g.fold = 1; g.blink = 1; g.neckP = 1.1; g.headP = 0.3; g.tailP = -0.3; g.earP = -0.6; break;
      case 'wave': g.rear = 0.85; g.side = 1; g.neckP = 0.1; g.mood = 1; g.headR = Math.sin(t * 2.5) * 0.2; g.mouth = 0.25; break;
    }
    if (s.curious) {
      g.headR = (this.seed < 0.5 ? -1 : 1) * (0.16 + p.nerve * 0.25);
      g.earP = 0.45; g.tailP = 0.35;
    }
    const swimMix=clamp(s.swimBlend??(s.swim?1:0));
    if (swimMix>0) { g.fold=Math.max(g.fold,.3*swimMix);g.neckP=lerp(g.neckP,Math.min(g.neckP,-.4),swimMix);
      g.pitch=lerp(g.pitch,-.1,swimMix);g.tailY+=Math.sin(t*(4.2+2.0*p.swim)+this.seed*6)*(.15+.34*p.swim)*swimMix; }
    if (s.cold > 0.2) { g.shake = s.cold; g.earP = -0.7; g.tailP = -0.3; g.crouch = Math.max(g.crouch, 0.25); g.mood = Math.min(g.mood, -0.15); }
    if (s.hot > 0.2) { g.mouth = Math.max(g.mouth, 0.35 + 0.25 * Math.sin(t * 13)); g.headP += 0.12; }
    if (s.look && act !== 'nurse' && act !== 'nuzzle' && act !== 'sleep' && act !== 'die' && act !== 'eat' && act !== 'graze' && act !== 'drink' && act !== 'dig' && act !== 'reach' && act !== 'groom') {
      const dx = s.look[0] - s.x, dz = s.look[2] - s.z, a = wrap(Math.atan2(dx, dz) - s.h), d = Math.hypot(dx, dz), e = Math.atan2(s.look[1] - (s.y + (f.head[1] - drop) * sc), d); if (Math.abs(a) < 2.3) { const c = clamp(a, -1.5, 1.5); g.neckY = c * 0.5; g.headY = c * 0.42; g.headP = -e * (act === 'tend' || act === 'snuggle' ? 0.28 : 0.7); g.lookX = clamp(a - c * 0.92, -0.5, 0.5) * 1.5; g.lookY = clamp(e, -0.6, 0.6); } }
    if (blinking) g.blink = 1;
    const blend = 1 - Math.exp(-(act === 'play' ? 14 : 7.5) * dt);
    const settle = 1 - Math.exp(-4.5 * dt);
    for (const k of KEYS) {
      const weight = k === 'blink' ? 1 - Math.exp(-30 * dt) : k === 'mouth' ? 1 - Math.exp(-22 * dt)
        : k === 'fold' || k === 'rear' ? settle : blend;
      v[k] = lerp(v[k], g[k], weight);
    }

    // walking: each foot plants, then swings; the gait closes up as speed rises
    const stride = (0.34 + f.L * legK * 1.35) * (1 + run * 0.7); this.phase += (this.spd * dt) / stride; const ph = this.phase, still = 1 - clamp(this.spd * 2.2), swimK = swimMix;
    const bounce = (Math.sin(ph * TAU * 2) * 0.022 * walk * (1 - run) + Math.abs(Math.sin(ph * TAU)) * 0.13 * run)*(1-swimK*.74), sleepBr = br * 0.012;
    const lie = f.yb - drop - f.r * 0.72, shake = v.shake * Math.sin(t * 47) * 0.02, by = v.bodyY * (1 - v.fold * 0.3) + bounce - v.fold * lie * (act === 'play' ? 0.4 : 1) - v.crouch * f.L * legK * 0.42 - drop - v.side * v.rear * 0.12;
    const L = this.loc, set = (b, x, y, z, ax, ay, az, sx = 1, sy = 1, sz = 1) => { const l = L[b]; l[0] = x; l[1] = y; l[2] = z; l[3] = ax; l[4] = ay; l[5] = az; l[6] = sx; l[7] = sy; l[8] = sz; };
    const squash = 1 + sleepBr * (1 + v.fold);
    set(B.hips, rest[0][0] + shake, rest[0][1] + by, rest[0][2], v.pitch - v.rear + Math.sin(ph * TAU + 1) * 0.1 * run, -v.twist * 0.5, v.roll + Math.sin(ph * TAU) * 0.035 * walk, squash, squash, 1);
    set(B.chest, 0, 0, 0, v.chest - v.rear * 0.12 + Math.sin(ph * TAU) * 0.12 * run, v.twist, -Math.sin(ph * TAU) * 0.03 * walk, squash, squash, 1);
    set(B.neck, 0, 0, 0, v.neckP * 0.62 + v.rear * 0.55 + Math.sin(ph * TAU * 2 + 0.7) * 0.05 * walk + br * 0.012, v.neckY * 0.62, 0);
    set(B.head, 0, 0, 0, v.neckP * 0.3 + v.headP + v.rear * 0.4 - Math.sin(ph * TAU * 2 + 0.7) * 0.04 * walk, v.headY + v.neckY * 0.25, v.headR, headK, headK, headK);
    const tw = this.twitch; set(B.earL, 0, 0, 0, -v.earP * 0.75 + Math.max(0, tw) * 0.5, Math.max(0, tw) * -0.4 , v.earS - Math.max(0, tw) * 0.3 + Math.min(0, v.earP) * 0.35); set(B.earR, 0, 0, 0, -v.earP * 0.75 + Math.max(0, -tw) * 0.5, Math.max(0, -tw) * 0.4, -v.earS + Math.max(0, -tw) * 0.3 - Math.min(0, v.earP) * 0.35);
    const wag = (i) => v.tailY * (0.5 + i * 0.12) + Math.sin(t * 2.1 - i * 0.7 + this.seed * 6) * 0.07 + Math.sin(ph * TAU - i) * 0.12 * walk; for (let i = 0; i < 3; i++) set(B.tail1 + i, 0, 0, 0, v.tailP * (i ? 0.32 : 0.5) + (i ? 0 : v.pitch * 0.4), wag(i), 0);
    set(B.jaw, 0, 0, 0, v.mouth * 0.42, 0, 0);
    // world matrices for spine, head, tail
    const root = Lm; setTRS(root, s.x, s.y + (s.lift ?? 0), s.z, s.slopeP ?? 0, s.h, s.slopeR ?? 0, sc, sc, sc);
    for (let b = 0; b < 10; b++) { const l = L[b], pa = PARENT[b]; if (pa < 0) { setTRS(tmp, l[0], l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8]); mul(W[b], root, tmp); } else { setTRS(tmp, rest[b][0] - rest[pa][0], rest[b][1] - rest[pa][1], rest[b][2] - rest[pa][2], l[3], l[4], l[5], l[6], l[7], l[8]); mul(W[b], W[pa], tmp); } }
    // legs, solved in body space so feet stay where they are planted
    for (let i = 0; i < 4; i++) {
      const [b, off, gallop] = FEET[i], leg = f.legs[i], front = i < 2, par = front ? B.chest : B.hips; // order: fl, fr, bl, br
      const o = lerp(off, gallop, run), q = (((ph + o) % 1) + 1) % 1, sw = 0.4 + run * 0.15; let fz, fy;
      if (q < sw) { const k = q / sw; fz = lerp(-0.5, 0.5, k * k * (3 - 2 * k)); fy = Math.sin(k * Math.PI) * (0.075 + 0.16 * run + f.L * 0.1); if (this.feet[i] === 0) this.feet[i] = 1; } else { fz = lerp(0.5, -0.5, (q - sw) / (1 - sw)); fy = 0; if (this.feet[i] === 1) { this.feet[i] = 0; this.stepped = i; } }
      const mv = 1 - still; fz *= stride * mv * 0.92; fy *= mv; if (swimK>0) { const stroke=t*(5.4+1.9*p.swim)+i*1.7;fz=lerp(fz,Math.sin(stroke)*(.14+.12*p.swim),swimK);fy=lerp(fy,.12+Math.cos(stroke)*.08,swimK); }
      let tx = leg.foot[0], ty = leg.foot[1] + fy, tz = leg.foot[2] + fz;
      if (v.fold > 0.01) { const k = v.fold, r = f.r; tx = lerp(tx, leg.sx * (r * 0.92), k); tz = lerp(tz, front ? leg.top[2] + r * 0.85 : leg.top[2] + r * 0.55, k); ty = lerp(ty, leg.foot[1], k); }
      if (act === 'play') ty += v.bodyY * (front ? 1.04 : 0.9);
      if (act === 'held') { tz += Math.sin(t * 4 + i * 1.5) * 0.12; ty += 0.05; }
      if (front && v.rear > 0.05) { const k = clamp(v.rear * 1.6); if (v.side < 0.5) { ty = lerp(ty, ty + f.L * 0.75 + v.rear * 0.5, k); tz = lerp(tz, tz - 0.02 + v.rear * 0.12, k); } else if (act === 'wave' && i === 0) { ty += 0.45 + 0.1 * Math.sin(t * 9); tz += 0.12; } }
      // hip position in world, target in world
      // Only the hip origin is needed. Transform the point without composing a full matrix.
      const parent = W[par], hx = leg.top[0] - rest[par][0], hy = leg.top[1] - rest[par][1], hz = leg.top[2] - rest[par][2];
      for (let j = 0; j < 12; j += 4) hipM[j + 3] = parent[j] * hx + parent[j + 1] * hy + parent[j + 2] * hz + parent[j + 3];
      const wx = root[0] * tx + root[1] * ty + root[2] * tz + root[3], wy = root[4] * tx + root[5] * ty + root[6] * tz + root[7], wz = root[8] * tx + root[9] * ty + root[10] * tz + root[11];
      const isc2 = 1 / (sc * sc), dx = wx - hipM[3], dy = wy - hipM[7], dz = wz - hipM[11]; // into body axes
      const lx = (root[0] * dx + root[4] * dy + root[8] * dz) * isc2, ly = (root[1] * dx + root[5] * dy + root[9] * dz) * isc2, lz = (root[2] * dx + root[6] * dy + root[10] * dz) * isc2;
      const { upper, lower, r1, r2 } = this.legs[i], a1 = upper * legK, a2 = lower * legK;
      const length = Math.sqrt(ly * ly + lz * lz), D = clamp(length, Math.abs(a1 - a2) + 0.02, (a1 + a2) * 0.999);
      const stretch = Math.max(1, length / (a1 + a2)), base = Math.atan2(-lz, -ly);
      const cosA = clamp((a1 * a1 + D * D - a2 * a2) / (2 * a1 * D), -1, 1), bend = front ? 1 : -1, A = base + bend * Math.acos(cosA); // thigh angle
      const kx = -Math.sin(A) * a1, ky = -Math.cos(A) * a1, fzz = -Math.sin(base) * D, fyy = -Math.cos(base) * D, S = Math.atan2(-(fzz - kx), -(fyy - ky)), out = Math.atan2(lx, Math.max(0.05, -ly)) * 0.9;
      const st = Math.min(1.25, stretch), co = Math.cos(out), so = Math.sin(out);
      legM(W[b], root, hipM, A - r1, co, so, legK * st); const m = W[b], ox = leg.mid[0] - leg.top[0], oy = leg.mid[1] - leg.top[1], oz = leg.mid[2] - leg.top[2]; hipM[3] = m[0] * ox + m[1] * oy + m[2] * oz + m[3]; hipM[7] = m[4] * ox + m[5] * oy + m[6] * oz + m[7]; hipM[11] = m[8] * ox + m[9] * oy + m[10] * oz + m[11];
      legM(W[b + 1], root, hipM, S - r2, co, so, legK * st); const m2 = W[b + 1], ux = leg.foot[0] - leg.mid[0], uy = leg.foot[1] - leg.mid[1], uz = leg.foot[2] - leg.mid[2]; hipM[3] = m2[0] * ux + m2[1] * uy + m2[2] * uz + m2[3]; hipM[7] = m2[4] * ux + m2[5] * uy + m2[6] * uz + m2[7]; hipM[11] = m2[8] * ux + m2[9] * uy + m2[10] * uz + m2[11];
      legM(W[b + 2], root, hipM, (q < sw ? Math.sin((q / sw) * Math.PI) * 0.5 : 0) * mv + (0.6*swimK), 1, 0, 1);
    }
    // write skin matrices: world * inverse rest
    const o = this.row * ROW * 4; for (let b = 0; b < NB; b++) { const m = W[b], r = rest[b], q = o + b * 12; for (let k = 0; k < 12; k += 4) { poseData[q + k] = m[k]; poseData[q + k + 1] = m[k + 1]; poseData[q + k + 2] = m[k + 2]; poseData[q + k + 3] = m[k + 3] - m[k] * r[0] - m[k + 1] * r[1] - m[k + 2] * r[2]; } }
    const h = W[B.head], hx = 0, hy = f.head[1] - rest[B.head][1] + 0.1, hz = f.head[2] - rest[B.head][2]; this.head[0] = h[0] * hx + h[1] * hy + h[2] * hz + h[3]; this.head[1] = h[4] * hx + h[5] * hy + h[6] * hz + h[7]; this.head[2] = h[8] * hx + h[9] * hy + h[10] * hz + h[11];
    const e = o + GENE * 4; put(e + 24, v.blink, v.mood, v.lookX + this.glance[0] * 0.25, v.lookY + this.glance[1]); poseData[e + 35] = clamp(v.mouth); poseData[e + 39] = v.mood; put(e + 40, s.wet ?? 0, s.snow ?? 0, 0, 0); poseData[e + 47] = this.fade;
  }
  /** Colours and gene marks only change when a creature is made. */
  dress(c) {
    markPoseRow(this.row);
    const e = this.row * ROW * 4 + GENE * 4, f = this.f, p = this.p; put(e, ...c.a, p.scale); put(e + 4, ...c.b, c.mark); put(e + 8, ...c.belly, c.marks); put(e + 12, ...c.nose, c.grain); put(e + 16, ...c.horn, c.magic); put(e + 20, ...c.iris, p.eyes);
    put(e + 28, f.r, f.yb, f.bl, f.L); put(e + 32, f.head[1], f.head[2], f.hr, 0); put(e + 36, f.tip[1], f.tip[2], p.hunter ? 1 : 0, 0); put(e + 44, c.furLen, 0, this.seed, 1); put(e + 48, 0, 0, 0, 0);
  }
  rim(r, g, b, a) { markPoseRow(this.row); put(this.row * ROW * 4 + GENE * 4 + 48, r, g, b, a); }
}
const tmp = new Float32Array(12), hipM = new Float32Array(12);
function put(o, a, b, c, d) { poseData[o] = a; poseData[o + 1] = b; poseData[o + 2] = c; poseData[o + 3] = d; }
// Leg rotations have no local yaw or offset. Compose only the three basis
// columns we use; the two segments also share a roll angle for this frame.
function legM(o, root, at, pitch, cr, sr, stretch) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (let j = 0; j < 12; j += 4) {
    const x = root[j], y = root[j + 1], z = root[j + 2], yz = y * cp + z * sp;
    o[j] = x * cr + yz * sr;
    o[j + 1] = (-x * sr + yz * cr) * stretch;
    o[j + 2] = z * cp - y * sp;
    o[j + 3] = at[j + 3];
  }
}
