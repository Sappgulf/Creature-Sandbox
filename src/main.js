// Starts the game and keeps it going: time, hands, camera, and what happens when.
import { Stage } from './render/stage.js';
import { Letters } from './render/letters.js';
import { World, STEP, GROWN, KITS } from './sim/world.js';
import { begin, check, goalById, WISHES } from './sim/goals.js';
import { pack, unpack, hasOld, readOld, bringOld } from './sim/save.js';
import { STEPS, openAt, middle, firstIsland, vista } from './game/journey.js';
import { byTool } from './game/tools.js';
import { store } from './game/store.js';
import { Pace } from './game/pace.js';
import { IslandClock } from './game/island-clock.js';
import { Sights } from './game/sights.js';
import { Sound } from './audio/sound.js';
import { UI } from './ui/ui.js';
import { say } from './ui/words.js';
import { clamp, lerp, damp, smooth, hyp } from './core/math.js';

const COL = { bush: [0.5, 1, 0.45], pear: [0.9,0.68,0.45], snowberry: [0.7,0.85,1], morel: [0.95,0.72,0.44], lotus:[.7,.9,1],sunpetal:[1,.7,.3], waterleaf: [0.4,0.8,0.8], tree: [0.5, 1, 0.45], root: [0.7, 0.95, 0.45], rain: [0.45, 0.8, 1.3], warm: [1.3, 0.6, 0.25], cool: [0.4, 0.8, 1.4], raise: [1.1, 0.95, 0.6], causeway:[1,.83,.56], dig: [0.4, 0.8, 1.3], den: [1.1, 0.9, 0.5], spark: [1.3, 0.95, 0.4], call: [1.2, 1.0, 0.6], arrive: [1.2, 0.8, 0.6] };

export class Game {
  constructor(canvas, root) {
    this.canvas = canvas; this.set = { sound: 0.8, music: 0.55, quality: 'auto', names: 'fav', calm: matchMedia('(prefers-reduced-motion: reduce)').matches, ...store.get('settings', {}) };
    this.book = { traits: {}, sights: {}, wishes: {}, stars: {}, ...store.get('book', {}) }; this.sound = new Sound(this.set); this.stage = new Stage(canvas, { worker: () => new Worker(new URL('./art/mesher.worker.js', import.meta.url), { type: 'module' }), onError: (m) => console.error(m) }); this.letters = new Letters(this.stage.herd); this.pace = new Pace(this); this.sights = new Sights(this);
    this.rate = 1; this.acc = 0; this.islandClock=new IslandClock();this.actualRate=1;this.timeSampled=false;this.timeLimited=false; this.sel = 0; this.tool = 'hand'; this.sub = null; this.fav = new Set(); this.hearts = 0; this.mode = 'title'; this.log = []; this.look = [0, 0]; this.fade = 1; this.tiltBy = 0; this.vel = [0, 0]; this.keys = new Set(); this.saveIn = 30; this.ui = new UI(this, root);
    this.coarse = matchMedia('(pointer: coarse)').matches; this.fit(); this.title(true); this.hands(); const refit = () => { this.refit = true; }; addEventListener('resize', refit); addEventListener('orientationchange', () => setTimeout(refit, 300)); for (const k of ['click', 'touchend']) addEventListener(k, () => this.sound.wake(), { capture: true, passive: true }); for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, (e) => e.preventDefault()); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.save(); setTimeout(() => this.ui.lost(), 1200); }); canvas.addEventListener('webglcontextrestored', () => location.reload()); this.stage.warm(); document.addEventListener('visibilitychange', () => { this.sound.pause(document.hidden); if (document.hidden) this.save(); this.last = 0; this.islandClock.reset(); }); addEventListener('pagehide', () => this.save()); requestAnimationFrame((t) => this.tick(t));
  }
  get w() { return this.world; }
  fit() { this.refit = false; const w = innerWidth, h = innerHeight; if (!w || !h) return; this.ui.fit(w, h); this.pace.size(w, h); }

  // ------------------------------------------------------------ which island
  open(w, at, dist = 15) {
    // Reapply on load too. Guided worlds keep their seeded pacing.
    this.moving = null; this.tool = 'hand'; this.sub = null; this.stage.overlay(0); w.socialPlay = this.mode === 'open'; if (this.mode === 'open') w.enableWeather();
    this.run = (this.run ?? 0) + 1; this.rate = 1; this.islandClock.reset();this.actualRate=1;this.timeSampled=false;this.timeLimited=false;this.was=1; this.between = false; this.world = w; w.events.length = 0; this.stage.reset(w); this.sights.reset(w); this.acc = 0; this.select(0); const m = at ?? middle(w); Object.assign(this.stage.want, { x: m.x, z: m.z, dist }); this.tiltBy = 0; this.stage.want.tilt = this.autoTilt(); this.stage.follow = 0; this.stage.snapCam = true; this.found = new Set(); this.log = []; this.seenTraits(); }
  title(first) {
    if (!first) this.save(); this.mode = 'title'; this.rate = 1; const w = new World({ seed: 4243, families: [['meadow', 9, [-9, 2]], ['stilt', 6, [-13, -2]], ['dune', 3, [-6, -3]], ['reed', 3, [-4, 5]]], wild: false, start: 0.1 }); for (let i = 0; i < 260; i++) w.step(); w.t = 90 * 0.12 + 90; w.season(); w.weather = { kind: 'clear', k: 0, left: 1e9 }; this.goal = null; this.open(w, { x: -9, z: 2 }, 13); this.letters.build(this.pace.level === 'low'); this.stage.want.yaw = 0.6; this.ui.show('title');
  }
  leaveTitle() { this.sound.wake(); this.sound.play('open'); this.letters.clear(); this.stage.rise = 0; }
  journey(fresh) {
    this.leaveTitle(); const s = !fresh && store.get('journey'); let w = s && unpack(s.world); this.mode = 'journey'; this.goal = null;
    if (w) { this.meta(s); this.open(w, null, 15); this.ui.show('play'); this.ui.say({ icon: 'home', text: 'Welcome back.', sub: `${w.creatures.length} animals, generation ${w.count.gen}.` }); }
    else { const f = firstIsland(4243 + Math.floor(Math.random() * 9000)), at = f.at; w = f.w; this.meta({ hearts: 6, j: { i: 0, s: {} }, fav: [] }); this.open(w, null, 9.5); this.stage.dist = 60; this.stage.snapCam = false; this.stage.tilt = 0.8; this.stage.focus.set(at[0], 1, at[1]); this.stage.want.yaw = vista(w, at); this.ui.show('play'); this.stepIn(); this.save(); }
  }
  meta(s) { this.hearts = s.hearts ?? 0; this.j = s.j ?? { i: 0, s: {} }; this.fav = new Set(s.fav ?? []); this.log = s.log ?? []; this.opts = s.opts ?? null; }
  island(o) {
    this.leaveTitle(); this.mode = 'open'; this.goal = null; this.j = null; if (!o) { const s = store.get('open'), w = s && unpack(s.world); if (w) { this.meta(s); this.j = null; const q=s.camera,frontier=w.land.frontier,valid=frontier&&q&&[q.x,q.z,q.dist,q.yaw,q.tilt].every(Number.isFinite)&&Math.max(Math.abs(q.x),Math.abs(q.z))<=w.land.bound&&q.dist>=3.6&&q.dist<=700&&q.tilt>=0&&q.tilt<=1.6;
    this.open(w,valid?q:null,valid?q.dist:20);if(valid){this.stage.want.yaw=q.yaw;this.stage.want.tilt=q.tilt;}this.ui.show('play');return; } o = { seed: 4243, kits: ['meadow', 'stilt', 'frost', 'hunter'] }; }
    const N = { meadow: 8, stilt: 7, frost: 7, dune: 7, reed: 7, aster: 6, briar: 6, mossback: 6, cliffhorn: 6, hunter: 3 }, w = new World({ seed: o.seed, land:{wide:true,...(o.layout==='frontier'?{archipelago:true,frontier:true}:o.layout==='archipelago'?{archipelago:true}:{})}, weatherLife: true, families: o.kits.map((k) => [k, N[k]]), wild: o.kits.includes('hunter') }); this.meta({}); this.j=null;const first=w.land.frontier?(w.creatures.find(c=>Math.max(Math.abs(c.x),Math.abs(c.z))<34)??w.creatures[0]):null;this.open(w,first?{x:first.x,z:first.z}:null,22);this.ui.show('play'); this.save(); }
  expedition(id) { if (this.mode === 'title') this.leaveTitle(); else this.save(); const { w, home } = begin(id); this.mode = 'goal'; this.goal = goalById[id]; this.j = null; this.meta({}); this.open(w, { x: home[0], z: home[1] }, 18); this.ui.show('play'); this.ui.brief(this.goal); }
  async bringOld() { this.leaveTitle(); const old = await readOld(localStorage), w = old && bringOld(old, 4243 + (old.creatures.length % 97)); if (!w) { this.ui.toast('That old save could not be read.'); this.title(); return; } this.mode = 'open'; this.goal = null; this.meta({}); this.j = null; this.open(w, null, 18); this.ui.show('play'); this.ui.say({ icon: 'home', text: `${w.creatures.length} of your old herd made it here.`, sub: 'Their bodies come from the genes they had before.', big: true }); this.save(); }
  hasOld() { return hasOld(localStorage); }
  save() { if (this.mode !== 'journey' && this.mode !== 'open') return; const ok = store.set(this.mode, { at: Date.now(), hearts: this.hearts, j: this.j, fav: [...this.fav], log: this.log.slice(-40), world:pack(this.w),...(this.w.land.frontier?{camera:{x:this.stage.want.x,z:this.stage.want.z,dist:this.stage.want.dist,yaw:this.stage.want.yaw,tilt:this.stage.want.tilt}}:{}) }); if (!ok && !this.warned) { this.warned = true; this.ui.toast('This browser is not letting the game save.'); } this.keep(); }
  keep() { store.set('book', this.book); store.set('settings', this.set); }

  // ------------------------------------------------------------ the journey
  get step() { return this.mode === 'journey' ? STEPS[this.j.i] ?? null : null; }
  stepIn() { const s = this.step; if (!s) return; if (s.hearts) this.earn(s.hearts); this.w.fertile = this.j.i < 5 ? 1.5 : this.j.i < 9 ? 0.75 : 1; this.ui.hint(s.tool ?? ''); s.start?.(this.w, this.j.s); const c = s.look?.(this.w, this.j.s); if (c && s.id !== 'raise') this.visit(c.x, c.z, 9); this.ui.task(true); }
  stepOn() {
    const s = this.step; if (!s || this.between) return; const r = s.test(this.w, this.j.s); this.ui.progress(r); if (r.slip) { this.ui.say({ icon: s.icon, text: 'Not quite this time.', sub: 'You can try again right away.' }); s.start?.(this.w, this.j.s); return; } if (!r.win) return;
    this.between = true; this.sound.play('win'); const from = this.open_ ?? openAt(this.j.i); this.earn(s.gift); this.ui.done(s); const run = this.run; setTimeout(() => { if (this.run !== run) return; this.between = false; this.j.i++; const now = openAt(this.j.i), fresh = now ? [...now].filter((x) => !from.has(x)) : ['all']; this.ui.tray(); if (fresh.length) this.ui.opened(fresh); this.stepIn(); if (!this.step) this.ui.finale(); this.save(); }, 2600);
  }
  /** Which tools can be used now, and what they cost. */
  allowed(id, sub) { if (id === 'items' || (id === 'food' && ['pumpkin', 'fall', 'reed', 'pear', 'snowberry', 'waterleaf','morel','lotus','sunpetal'].includes(sub))) return this.mode === 'open'; if (id === 'hand') return true; if (this.mode === 'goal') { const T = byTool[id], ids = T.subs ? T.subs.map((q) => q.id) : [id]; return (sub ? [sub] : ids).some((q) => q in this.w.goalState.left); } if (this.mode === 'journey') { const o = openAt(this.j.i); return !o || o.has(id) || (sub ? o.has(id + ':' + sub) : [...o].some((x) => x.startsWith(id + ':'))); } return true; }
  cost(t) { return this.mode === 'journey' ? t.cost ?? 0 : 0; }
  left(id) { return this.mode === 'goal' ? this.w.goalState.left[id] ?? 0 : Infinity; }
  earn(n, x, z) { if (this.mode !== 'journey' || !n) return; this.hearts += n; this.ui.heartsFrom(n, x == null ? null : this.stage.screen(x, this.w.land.height(x, z) + 1, z)); }

  // ------------------------------------------------------------ hands
  cur() { const T = byTool[this.tool]; return T.subs ? T.subs.find((q) => (q.action ?? q.kit ?? q.id) === this.sub) ?? T.subs.find((q) => this.allowed(T.id, q.id)) : T; }
  pick(id, sub) { if (!this.allowed(id)) return; this.moving = null; this.tool = id; this.sub = sub ?? null; this.stage.overlay(byTool[id].view ?? this.lens ?? 0); if (id !== 'hand') this.select(0); this.ui.tray(); this.sound.play('tap'); }
  use(x, z, drag) {
    const t = this.cur(), cost = this.cost(t); if (this.left(t.id) <= 0) { if (!drag) { this.ui.toast('None of those left here.'); this.sound.play('no'); } return false; } if (this.hearts < cost && this.mode === 'journey') { if (!drag || !this.poor) { this.ui.toast('You need more hearts. Births and full bellies earn them.'); this.sound.play('no'); this.poor = true; } return false; } this.poor = false;
    const r = this.w.use(t.id, x, z, { kit: t.kit, action: t.action, move: this.moving }); if (!r.ok) { if (!drag) { this.ui.toast(r.why); this.sound.play('no'); } return false; }
    if (this.mode === 'journey') { this.hearts -= cost; this.ui.count(); const s = this.j.s; if (t.id === 'bush') s.bush = (s.bush ?? 0) + 1; if (t.id === 'arrive') { s.invited = 1; } if (t.id === 'den') { s.dens = (s.dens ?? 0) + 1; if (this.step?.id === 'hunters') s.denT ??= this.w.t; } } if (this.mode === 'goal') { this.w.goalState.left[t.id]--; this.ui.tray(); }
    if (t.id === 'item') {
      this.moving = r.move ?? null;
      if (r.filled) this.ui.toast(t.action==='trough'?'Trail trough refilled.':t.action==='waterpan'?'Water pan refilled.':'Fruit bowl refilled.');
      if (r.gate) this.ui.toast(r.gate === 'gate' ? 'Gate opened.' : 'Gate closed.');
      this.ui.tray();
      if (this.moving) { this.sound.play('tap'); return true; }
    }
    this.sound.play({ item: 'plant', fall: 'plant', reed: 'plant', pumpkin: 'plant', pear: 'plant', snowberry: 'plant', waterleaf: 'plant', morel: 'plant', lotus:'plant', sunpetal:'plant', bush: 'plant', tree: 'plant', root: 'plant', raise: 'land', dig: 'land', causeway:'land' }[t.id] ?? t.id); if (!drag) this.buzz(10); this.stage.syncAt = 0; this.sights.puff(t.id, x, z, t.r ?? 1.2); if (t.id === 'spark') { const c = this.w.byId.get(r.id); this.ui.pop('spark', c); this.ui.say({ icon: 'spark', text: `${c.name} has a spark.`, sub: 'Their next young will differ more than usual.', id: c.id }); } if (t.id === 'arrive') this.seenTraits(); return true;
  }
  pet(id) { const c = this.w.byId.get(id); if (!c || c.dying != null) return; if (c.act === 'sleep') { this.ui.toast(c.name + ' is asleep. Let them rest.'); return; } if (!this.w.use('pet', c.x, c.z, { id }).ok) return; this.buzz([12, 50, 12, 50, 18]); this.sound.play('purr'); this.sound.voice(c.p, c.id, 'happy', 1, 0, c.age < GROWN); this.ui.pop('heart', c); const s = this.j?.s; if (s) { s.pets = (s.pets ?? 0) + 1; } c.pets = (c.pets ?? 0) + 1; if (c.pets === 1) this.earn(1, c.x, c.z); }
  select(id) { if (this.sel === id) return; this.sel = id; this.stage.sel = id; if (!id) this.stage.follow = 0; const c = id && this.w.byId.get(id); if (c) { this.sound.voice(c.p, c.id, c.act === 'sleep' ? 'sleep' : 'hi', 0.9, 0, c.age < GROWN); if (this.j) this.j.s.met = id; if (this.mode === 'goal' && this.goal.pick && !this.w.goalState.who) { this.w.goalState.who = id; this.star(id, true); this.ui.toast(c.name + ' it is. Keep the family going.'); } const s = this.stage.screen(c.x, 1, c.z); if (this.ui.beside || s[0] > this.stage.w - 400 || s[0] < 40 || s[1] > this.stage.h - 90) this.visit(c.x, c.z); } this.ui.card(id); }
  star(id, on = !this.fav.has(id)) { on ? this.fav.add(id) : this.fav.delete(id); const r = this.w.tree.get(id); if (r) r.star = on; this.sound.play(on ? 'open' : 'close'); }
  rename(id, n) { n = n.trim().slice(0, 18); if (!n) return; const r = this.w.tree.get(id), c = this.w.byId.get(id); if (r) r.name = n; if (c) { this.w.used.delete(c.name); c.name = n; this.w.used.add(n); } if (this.j?.s.babyId === id) this.j.s.baby = n; this.save(); }
  visit(x, z, dist) { this.stage.follow = 0; Object.assign(this.stage.want, { x, z }); if (dist) { this.stage.want.dist = dist; this.stage.want.tilt = this.autoTilt(); } }
  goTo(id) { const c = this.w.byId.get(id); if (!c) { this.ui.card(id); return; } this.visit(c.x, c.z, Math.min(this.stage.want.dist, 11)); if (this.tool !== 'hand') this.pick('hand'); this.select(id); }
  camBound(){return this.w?.land?.frontier?this.w.land.bound:60;}
  zoomLimit(){return this.w?.land?.frontier?Math.min(700,Math.max(520,460/this.stage.cam.aspect)):Math.min(520,Math.max(340,255/this.stage.cam.aspect));}
  autoTilt() { const d = this.stage.want.dist; return clamp(lerp(0.26, 0.92, smooth(5, 80, d)) + 0.47 * smooth(110, 260, d) + this.tiltBy, 0.1, 1.42); }

  hands() {
    const c = this.canvas, P = new Map(), S = this.stage, st = { mode: '', moved: 0 }; let pinch = null; const pos = (e) => [e.clientX, e.clientY]; const span = () => { const [a, b] = [...P.values()]; return { d: Math.max(20, hyp(a[0] - b[0], a[1] - b[1])), a: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }; const two = () => { const q = span(); q.x0 = q.x; q.y0 = q.y; q.at = S.pick(q.x, q.y); q.dist = S.want.dist; q.yaw = S.want.yaw; q.tilt = this.tiltBy; return q; };
    const slide = (x0, y0, x, y, h) => { const p = S.level(x0, y0, h), g = S.level(x, y, h); if (!p || !g) return [0, 0]; const mx = clamp(p.x - g.x, -14, 14), mz = clamp(p.z - g.z, -14, 14); S.want.x = clamp(S.focus.x + mx, -this.camBound(),this.camBound()); S.want.z = clamp(S.focus.z + mz, -this.camBound(),this.camBound()); S.focus.x = S.want.x; S.focus.z = S.want.z; S.camera(0); return [mx, mz]; }; this.stroke = () => { if (st.mode !== 'press') return; clearTimeout(st.timer); st.mode = 'paint'; st.next = 0; this.paint(st, st.first); };
    c.addEventListener('contextmenu', (e) => e.preventDefault()); c.addEventListener('pointerdown', (e) => {
      this.sound.wake(); c.setPointerCapture?.(e.pointerId); document.activeElement?.blur?.(); P.set(e.pointerId, pos(e)); this.vel = [0, 0]; const [x, y] = pos(e); if (this.mode === 'title') { if (this.letters.hit((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, innerWidth / innerHeight)) this.sound.play('heart'); return; }
      if (P.size === 2) { clearTimeout(st.timer); if (st.mode === 'carry') this.letGo(); st.mode = 'pinch'; pinch = two(); return; } if (P.size > 2) return;
      Object.assign(st, { x, y, x0: x, y0: y, t: performance.now(), moved: 0, id: 0, first: null, mode: 'press' }); if (e.button === 2 || e.button === 1 || e.altKey) { st.mode = 'turn'; return; } const at = S.pick(x, y); st.grab = at ? { x: at.x, z: at.z, y: Math.max(0, this.w.land.height(at.x, at.z)) } : null; st.touch = e.pointerType !== 'mouse';
      if (this.tool === 'hand') { st.id = S.touch(x, y, st.touch ? 22 : 12); if (st.id) st.timer = setTimeout(() => { if (st.mode === 'press' && st.moved < 9) this.lift(st); }, st.touch ? 260 : 150); } else { const t = this.cur(); if (t.drag && at) { st.did = false; st.first = at; if (st.touch) st.timer = setTimeout(this.stroke, 130); else this.stroke(); } }
    });
    c.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e); this.look = [(x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2]; this.at = [x, y]; if (!P.has(e.pointerId)) { this.hover = true; return; } P.set(e.pointerId, [x, y]); if (this.mode === 'title') return;
      if (st.mode === 'pinch' && P.size >= 2) {
        const q = span(), p = pinch; let da = q.a - p.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        if (!p.kind) { const dx = Math.abs(q.x - p.x0), dy = Math.abs(q.y - p.y0), zoom = Math.abs(Math.log(q.d / p.d)); if (zoom > 0.06 || Math.abs(da) > 0.1 || dx > 12) p.kind = 'free'; else if (dy > 12) p.kind = this.tool === 'hand' ? 'tilt' : 'free'; else return; Object.assign(p, { d: q.d, a: q.a, x: q.x, y: q.y }); return; }
        if (p.kind === 'tilt') { this.tiltBy = clamp(p.tilt + ((q.y - p.y) / innerHeight) * 1.8, -0.6, 0.9); S.want.tilt = this.autoTilt(); return; }
        const before = S.want.dist; S.want.dist = clamp((p.dist * p.d) / q.d, 3.6, this.zoomLimit()); if (!p.turn && Math.abs(da) > 0.16) p.turn = Math.sign(da) * 0.16; if (p.turn) S.want.yaw = p.yaw + da - p.turn; S.want.tilt = this.autoTilt();
        if (!S.follow) { this.toward(p.at, before); slide(p.lx ?? p.x, p.ly ?? p.y, q.x, q.y, p.at ? Math.max(0, this.w.land.height(p.at.x, p.at.z)) : 0); } p.lx = q.x; p.ly = q.y; return; }
      const dx = x - st.x, dy = y - st.y; st.x = x; st.y = y; st.moved += Math.abs(dx) + Math.abs(dy);
      if (st.mode === 'turn') { S.want.yaw -= dx * 0.006; this.tiltBy = clamp(this.tiltBy + dy * 0.004, -0.7, 0.9); S.want.tilt = this.autoTilt(); return; } if (st.mode === 'press' && st.first && this.tool !== 'hand' && this.cur().drag) { if (st.moved > 7) this.stroke(); } else if (st.mode === 'press' && st.moved > (st.touch ? 10 : 5)) { clearTimeout(st.timer); st.mode = st.id && !st.touch ? 'press2' : 'pan'; if (st.mode === 'press2') this.lift(st); else S.follow = 0; }
      if (st.mode === 'pan' && st.grab) { this.vel = slide(x - dx, y - dy, x, y, st.grab.y); st.vt = performance.now(); }
      if (st.mode === 'carry') st.over = [x, y]; if (st.mode === 'paint') st.at = S.pick(x, y);
    });
    const up = (e) => {
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId); clearTimeout(st.timer); if (st.mode === 'pinch') { if (P.size === 0) st.mode = ''; else if (P.size === 1) { const [q] = [...P.values()], at = S.pick(...q); Object.assign(st, { mode: 'pan', x: q[0], y: q[1], id: 0, moved: 99, grab: at ? { y: Math.max(0, this.w.land.height(at.x, at.z)) } : null }); if (S.follow) st.grab = null; } else pinch = two(); return; } if (e.type === 'pointerup' && st.mode === 'pan' && performance.now() - (st.vt ?? 0) < 60 && !this.set.calm) this.fling = [clamp(this.vel[0] * 9, -20, 20), clamp(this.vel[1] * 9, -20, 20)];
      if (st.mode === 'carry') this.letGo(); else if ((st.mode === 'press' || st.mode === 'press2') && e.type === 'pointerup' && this.mode !== 'title') this.click(st.x0, st.y0, st.touch); st.mode = '';
    }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up); this.st = st;
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (this.mode === 'title') return; const before = S.want.dist, k = e.ctrlKey ? 0.012 : 0.0016; S.want.dist = clamp(S.want.dist * Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * k), 3.6, this.zoomLimit()); S.want.tilt = this.autoTilt(); if (!S.follow) this.toward(S.pick(e.clientX, e.clientY), before); }, { passive: false });
    addEventListener('keydown', (e) => { if (e.target.matches?.('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if ((k === ' ' || k === 'enter') && e.target.closest?.('button, a')) return; if (this.ui.key(k, e)) { e.preventDefault(); return; } if (this.mode === 'title' || this.ui.modal) return; const A = { ' ': () => this.pause(), 1: () => this.speed(1), 2: () => this.speed(3), 3: () => this.speed(8), f: () => { if (this.sel) { this.stage.follow = this.stage.follow ? 0 : this.sel; this.ui.refresh(); } }, p: () => this.photo(), h: () => this.ui.hide(), n: () => this.nextOne(1), b: () => this.nextOne(-1) }[k]; if (A) { e.preventDefault(); if (!e.repeat || k === 'n' || k === 'b') A(); return; } this.keys.add(k); }); addEventListener('keyup', (e) => { if (e.key === 'Meta') this.keys.clear(); this.keys.delete(e.key.toLowerCase()); }); addEventListener('blur', () => {
      this.keys.clear();
      clearTimeout(st.timer);
      P.clear();
      this.fling = null;
      if (st.mode === 'carry') this.letGo();
      st.mode = '';
      this.hover = false;
    });
  }
  toward(p, before) { if (!p) return; const S = this.stage, k = 1 - S.want.dist / before; if (Math.abs(p.x)>this.camBound()+10||Math.abs(p.z)>this.camBound()+10) return; S.want.x = clamp(S.want.x + (p.x - S.want.x) * k, -this.camBound(),this.camBound()); S.want.z = clamp(S.want.z + (p.z - S.want.z) * k, -this.camBound(),this.camBound()); }
  paint(st, at) { if (at) st.at = at; const now = performance.now(); if (!st.at || now < st.next) return; st.next = now + this.cur().drag * 1000; this.use(st.at.x, st.at.z, st.did); st.did = true; }
  lift(st) { const c = this.w.byId.get(st.id); if (!c || c.dying != null) { st.mode = 'pan'; return; } st.mode = 'carry'; st.over = [st.x, st.y]; this.carry = st.id; this.w.hold(c.id, c.x, c.z); this.buzz(14); this.stage.follow = 0; this.sound.voice(c.p, c.id, 'ask', 1, 0, c.age < GROWN); }
  letGo() { const c = this.w.byId.get(this.carry); this.carry = 0; this.st.mode = ''; if (!c) return; if (this.w.land.height(c.x, c.z) < -1.3 && c.p.swim < 0.3) this.ui.toast(c.name + ' cannot swim well. Try closer to the shore.'); this.w.drop(c.id); this.buzz(8); if (this.w.land.height(c.x, c.z) > 0) this.sights.puff('dig', c.x, c.z, 0.7); else this.splash(c, 1); this.sound.voice(c.p, c.id, 'happy', 1, 0, c.age < GROWN); }
  /** A small tap in the hand on phones that can do it. */
  buzz(ms) { if (this.coarse && this.set.sound > 0) navigator.vibrate?.(ms); }
  click(x, y, touch) { if (this.ui.root.classList.contains('bare')) { this.ui.hide(); return; } const S = this.stage; if (this.tool !== 'hand') { const at = S.pick(x, y); if (at) this.use(at.x, at.z); return; } const id = S.touch(x, y, touch ? 24 : 14); if (id) { if (id === this.sel && performance.now() - (this.clickAt ?? 0) < 380) { S.follow = id; S.want.dist = Math.min(S.want.dist, 8); S.want.tilt = this.autoTilt(); this.ui.refresh(); } this.clickAt = performance.now(); this.select(id); return; } if (this.sights.tap(x, y)) return; this.select(0); }
  nextOne(d) { const a = this.w.creatures.filter((c) => c.dying == null).sort((x, y) => x.id - y.id); if (!a.length) return; const i = a.findIndex((c) => c.id === this.sel); this.goTo(a[(i + d + a.length) % a.length].id); }
  pause() { this.speed(this.rate ? 0 : this.was || 1); }
  speed(r) { if (r === 0 && this.rate>0) this.was = this.rate; if(this.rate!==r){this.islandClock.reset();this.actualRate=r;this.timeSampled=false;this.timeLimited=false;} this.rate = r; this.sound.play('tap'); this.ui.refresh(); }
  photo() { this.snap = (url) => { this.sound.play('shutter'); this.ui.shot(url); }; }

  // ------------------------------------------------------------ what happened
  seenTraits() { for (const c of this.w.creatures) this.trait(c, false); }
  trait(c, tell) { for (const k of ['ear', 'tailShape', 'horn', 'coatMark', 'magic']) { const v = c.p[k]; if (v === 'none' || v === 'plain' || this.book.traits[k + ':' + v]) continue; this.book.traits[k + ':' + v] = { g: c.g, n: c.name }; if (tell && this.mode !== 'goal') this.ui.found(k, v, c); } }
  events() {
    const w = this.w, E = w.events.splice(0); for (const e of E) {
      const c = w.byId.get(e.id), near = c ? this.near(c.x, c.z) : 0, pan = c ? this.pan(c.x, c.z) : 0; const m = say(e, w, this.fav); if (m && !(m.quiet && this.set.feed !== 'all')) this.ui.say(m); if (m) { this.log.push({ t: Math.round(w.t), icon: m.icon, text: m.text, sub: m.sub ?? '' }); if (this.log.length > 160) this.log.shift(); }
      if (e.type === 'birth') { { const n = w.creatures.length; this.earn(n < 20 ? 2 * e.kids.length : n < 45 || this.fav.has(e.id) || this.fav.has(e.dad) ? 1 : 0, c?.x, c?.z); } if (near > 0.1) this.sound.play('birth', { v: 0.1 * near + 0.03 }); if (c) this.ui.pop('heart', c); for (const id of e.kids) { const k = w.byId.get(id); if (k) this.trait(k, true); } const s = this.j?.s; if (s && this.step?.id === 'born' && !s.babyId) { s.babyId = e.kids[0]; const k = w.byId.get(s.babyId); s.baby = k.name; this.star(k.id, true); this.visit(c.x, c.z, 6.5); const run = this.run; setTimeout(() => this.run === run && this.ui.nameIt(k.id, (n) => { this.rename(k.id, n); s.named = true; this.moment(`${k.name} was born`, k.id); }), 2600); } else if (this.fav.has(e.id) || this.fav.has(e.dad)) this.ui.offerName(e.kids[0]); }
      if (e.type === 'death') { if (near > 0.15 || this.fav.has(e.id)) this.sound.play('death'); if (this.fav.has(e.id)) { this.ui.farewell(e.id); } if (this.sel === e.id) this.ui.refresh(); }
      if (e.type === 'first') { this.sound.play('first'); this.earn(5, c?.x, c?.z); if (this.j) this.j.s.first = (this.j.s.first ?? 0) + 1; if (c) { this.ui.pop('spark', c); this.moment(`First ${m.text.split('first here with ')[1]?.replace('.', '') ?? 'change'}: ${c.name}`, c.id); } }
      if (e.type === 'flee' && near > 0.2) this.sound.voice(c.p, c.id, 'fear', near, pan, c.age < GROWN); if (e.type === 'chase' && near > 0.15) { this.sound.voice(c.p, c.id, 'growl', near, pan); this.sound.play('danger'); this.danger = 10; } if (e.type === 'pair' && c && near > 0.1) { this.ui.pop('heart', c); this.sound.voice(c.p, c.id, 'happy', near, pan); } if (e.type === 'arrive' && e.kit === 'hunter') this.sound.play('danger');
    }
    for (const c of w.creatures) { if (c.swim !== c.wet_) { if (c.wet_ != null && c.swim) this.splash(c, 0.8); c.wet_ = c.swim; } else if (c.swim && c.v > 0.3 && Math.random() < 0.05) this.splash(c, 0.25); if (c.gen > 0 && !c.up && c.age >= GROWN) { c.up = true; if (c.age < GROWN + 2) { if (w.creatures.length < 45 || this.fav.has(c.id)) this.earn(1, c.x, c.z); if (this.fav.has(c.id)) this.ui.say({ icon: 'star', text: `${c.name} is all grown up.`, id: c.id }); } } }
  }
  splash(c, k) { const n = this.near(c.x, c.z); if (n < 0.25 || this.rate > 3) return; this.sights.wo.splash(c.x + Math.sin(c.h) * 0.3, c.z + Math.cos(c.h) * 0.3, k * (0.6 + 0.4 * c.p.scale)); this.sound.play('splash', { near: n * (k > 0.5 ? 1 : 0.35) }); }
  near(x, z) { const S = this.stage, d = hyp(x - S.focus.x, z - S.focus.z) + S.dist * 0.7; return clamp(1.25 - d / 34); }
  pan(x, z) { const S = this.stage, s = Math.cos(S.yaw), c = -Math.sin(S.yaw); return ((x - S.focus.x) * s + (z - S.focus.z) * c) / (S.dist * 0.7); }
  /** Keep a small picture of something worth remembering. */
  moment(text, id) { if (this.mode === 'goal') return; this.pend = { text, id, at: performance.now() + 700 }; }
  grab(w = 480) { const c = this.canvas, k = document.createElement('canvas'), a = Math.max(0.8, Math.min(1.6, c.width / c.height)); k.width = w; k.height = Math.round(w / a); const sw = Math.min(c.width, c.height * a), sh = sw / a; k.getContext('2d').drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, 0, 0, k.width, k.height); return k; }

  // ------------------------------------------------------------ time
  tick(now) {
    requestAnimationFrame((t) => this.tick(t)); if (document.hidden || this.lost) return; if (this.coarse && this.last && now - this.last < 10.5) return; if (this.refit) this.fit(); const raw = this.last ? (now - this.last) / 1000 : 1 / 60; this.last = now; const dt = Math.min(raw, 0.1), t0 = performance.now(), S = this.stage, w = this.w; this.pace.beat(raw * 1000);
    const live = this.ui.modal ? 0 : this.mode === 'title' ? 1 : this.rate; let n=0;
    if(w.frontier){n=this.islandClock.advance(raw,live,()=>w.step());this.acc=live?Math.min(STEP,this.islandClock.debt):STEP;if(live){this.actualRate=this.islandClock.actual;this.timeSampled=this.islandClock.sampled;this.timeLimited=this.islandClock.limited;}}
    else{this.acc += dt * live; while(this.acc>=STEP&&n<14&&(n<2||performance.now()-t0<7)){w.step();this.acc-=STEP;n++;}if(this.acc>STEP*2)this.acc=STEP;}
    if (n && this.mode !== 'title') this.events(); else if (n) w.events.length = 0;
    if (this.mode === 'title') this.titleFrame(dt); else this.playFrame(dt, n);
    this.sights.tick(dt, live); const held = this.ui.modal && this.mode !== 'title' && !this.snap && !this.pend; this.skip = held ? (this.skip ?? 0) + 1 : 0; if (this.skip < 20 || this.skip % 4 === 0) S.frame(this.skip < 20 ? dt : dt * 4, clamp(this.acc / STEP), Math.max(live, 0.0001)); if (this.snap) { const f = this.snap; this.snap = null; f(this.grab(960)); } if (this.pend && now > this.pend.at) { const p = this.pend; this.pend = null; this.ui.keepMoment(p, this.grab(400)); } this.ui.port.tick(); this.ui.tick(dt, now); this.air(dt);
  }
  titleFrame(dt) { const S = this.stage, p = innerWidth < innerHeight; S.want.yaw = 0.6 + Math.sin(S.t * 0.05) * 0.12; Object.assign(S.want, { dist: p ? 15 : 12.5, tilt: p ? 0.27 : 0.22 }); S.rise = p ? 0.16 : 0.12; this.w.dp = 0.3; const a = innerWidth / innerHeight, size = Math.min(0.17, (a * 2 * 0.88) / 8.1); S.camera(0); S.cam.updateMatrixWorld(); this.letters.update(dt, S.cam, this.look, { x: 0, y: p ? 0.5 : 0.42, size, dist: 5 }); }
  playFrame(dt, n) {
    const S = this.stage, K = this.keys, w = this.w, st = this.st; if (n) { this.slow = (this.slow ?? 0) + 1; if (this.slow % 6 === 0) { this.stepOn(); this.goalOn(); if (this.slow % 60 === 0) this.wishes(); } }
    const mx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), mz = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0); if (mx || mz) { S.follow = 0; const v = S.dist * 0.95 * dt, s = Math.sin(S.yaw), c = Math.cos(S.yaw); S.want.x = clamp(S.want.x + (mx * c + mz * s) * v, -this.camBound(),this.camBound()); S.want.z = clamp(S.want.z + (-mx * s + mz * c) * v, -this.camBound(),this.camBound()); }
    if (K.has('q')) S.want.yaw -= dt * 1.6; if (K.has('e')) S.want.yaw += dt * 1.6; if (K.has('+') || K.has('=')) { S.want.dist = clamp(S.want.dist * (1 - 1.4 * dt), 3.6, this.zoomLimit()); S.want.tilt = this.autoTilt(); } if (K.has('-')) { S.want.dist = clamp(S.want.dist * (1 + 1.4 * dt), 3.6, this.zoomLimit()); S.want.tilt = this.autoTilt(); }
    if (this.fling) { const f = this.fling; S.want.x = clamp(S.want.x + f[0] * dt, -this.camBound(),this.camBound()); S.want.z = clamp(S.want.z + f[1] * dt, -this.camBound(),this.camBound()); f[0] = damp(f[0], 0, 5, dt); f[1] = damp(f[1], 0, 5, dt); if (hyp(f[0], f[1]) < 0.05 || st.mode) this.fling = null; }
    { const far=hyp(S.want.x,S.want.z),limit=w.o.land?.archipelago?70:54; if(w.land.frontier){S.want.x=clamp(S.want.x,-w.land.bound,w.land.bound);S.want.z=clamp(S.want.z,-w.land.bound,w.land.bound);} else if (far > limit) { const k = lerp(1, limit / far, 1 - Math.exp(-5 * dt)); S.want.x *= k; S.want.z *= k; } } // never lost at sea
    if (st.mode === 'carry' && this.carry) { const p = S.level(st.over[0], st.over[1] + S.h * 0.02, Math.max(0, S.focus.y) + 0.8); if (p) { const c = w.byId.get(this.carry); if (c) w.hold(this.carry, lerp(c.x, p.x, 1 - Math.exp(-14 * dt)), lerp(c.z, p.z, 1 - Math.exp(-14 * dt))); else this.letGo(); } const ex = (st.over[0] / S.w) * 2 - 1, ey = (st.over[1] / S.h) * 2 - 1; if (Math.abs(ex) > 0.82 || Math.abs(ey) > 0.82) { const v = S.dist * 0.6 * dt, s = Math.sin(S.yaw), c = Math.cos(S.yaw), a = Math.abs(ex) > 0.82 ? Math.sign(ex) : 0, b = Math.abs(ey) > 0.82 ? Math.sign(ey) : 0; S.want.x = clamp(S.want.x + (a * c + b * s) * v, -this.camBound(),this.camBound()); S.want.z = clamp(S.want.z + (-a * s + b * c) * v, -this.camBound(),this.camBound()); } }
    if (st.mode === 'paint') this.paint(st);
    if (this.tool !== 'hand' && this.at && (this.hover || st.mode)) { const t = this.cur(), p = S.pick(...this.at); S.brush(p, t.r ?? 1.1, COL[t.id] ?? [1, 1, 1]); } else S.brush(null); if (this.hover && this.tool === 'hand' && this.at && !st.mode && (this.hv = (this.hv ?? 0) + 1) % 4 === 0) { S.hover = S.touch(this.at[0], this.at[1], 8); this.canvas.style.cursor = S.hover ? 'pointer' : 'grab'; } else if (this.tool !== 'hand') { S.hover = 0; this.canvas.style.cursor = 'crosshair'; }
    if (this.sel && !w.byId.get(this.sel)) S.follow = 0; this.saveIn -= dt; if (this.saveIn < 0) { this.saveIn = 45; const f = () => this.save(); window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : f(); }
  }
  goalOn() { if (this.mode !== 'goal') return; const r = check(this.w); if (!r) return; this.ui.progress(r); if (r.win || r.lose) { this.w.goalState.done = true; const old = this.book.stars[this.goal.id] ?? 0; if (r.win) { this.book.stars[this.goal.id] = Math.max(old, r.stars); this.sound.play('win'); } else this.sound.play('death'); this.keep(); this.ui.result(this.goal, r, old); } }
  wishes() { if (this.mode === 'goal') return; for (const q of WISHES) if (!this.book.wishes[q.id] && q.ok(this.w)) { this.book.wishes[q.id] = 1; this.earn(6); this.sound.play('first'); this.ui.say({ icon: 'star', text: 'Wish come true.', sub: q.text + '.', big: true }); this.keep(); } }
  air(dt) { const w = this.w, S = this.stage, L = w.land; this.danger = Math.max(0, (this.danger ?? 0) - dt); if ((this.airT = (this.airT ?? 0) - dt) < 0) { this.airT = 0.3; const f = S.focus; let sea = 0; for (let i = 0; i < 8; i++) if (L.height(f.x + Math.cos(i * 0.785) * 14, f.z + Math.sin(i * 0.785) * 14) < 0) sea += 0.125; this.env = { sea: clamp(sea + clamp((S.dist - 50) / 90)), zone: L.zoneOf(f.x, f.z), wind: w.weather.kind === 'wind' ? w.weather.k : 0, rain: Math.max(w.weather.kind === 'rain' ? w.weather.k : 0,w.clouds.reduce((a,c)=>Math.max(a,clamp(1-hyp(c.x-f.x,c.z-f.z)/Math.max(1,c.r))*.75),0)), high: clamp((S.dist - 20) / 90), close: clamp(1.3 - S.dist / 60), season: w.si, night: w.night, danger: this.danger > 0 }; } this.sound.tick({ ...this.env, dt });
    if (this.mode !== 'title' && Math.random() < dt * 0.55 && this.rate < 4 && this.rate > 0) { const c = w.creatures[Math.floor(Math.random() * w.creatures.length)]; if (c && c.dying == null) { const k = this.near(c.x, c.z); if (k > 0.1) { if (c.act === 'graze' || c.act === 'eat' || c.act === 'reach') this.sound.play('crunch', { near: k }); else this.sound.voice(c.p, c.id, c.act === 'sleep' ? 'sleep' : c.act === 'play' ? 'happy' : c.age < GROWN ? 'ask' : 'call', k * 0.55, this.pan(c.x, c.z), c.age < GROWN); } } } }
}
void KITS;
const canvas = document.getElementById('world'), root = document.getElementById('ui');
try { window.game = new Game(canvas, root); document.body.classList.add('ready'); } catch (e) { console.error(e); document.body.classList.add('nogl'); }
