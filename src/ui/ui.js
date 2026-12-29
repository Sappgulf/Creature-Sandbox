// Everything you read and press. The world itself stays in charge; this only shows and asks.
import { h, icon, fill, svg, secs } from './dom.js';
import { care, temperament, MOOD, seasons, list } from './words.js';
import { Portraits } from './portrait.js';
import { TOOLS, byTool } from '../game/tools.js';
import { STEPS } from '../game/journey.js';
import { SIGHTS } from '../game/sights.js';
import { store } from '../game/store.js';
import { GOALS, WISHES } from '../sim/goals.js';
import { habitatAdvice } from '../sim/weather.js';
import {FIELD_NOTES,predictCross,lifeMilestones} from '../sim/frontier-life.js';
import { RHYTHMS } from '../sim/rhythm.js';
import { readyToCourt } from '../sim/breeding.js';
import { careProjects, stationRows } from '../sim/care.js';
import { showAtlas } from './atlas.js';
import { Q, D, DK, LABEL, NAMES, HUES, hueName, express, founder } from '../sim/genes.js';
import { GROWN, lineage, KITS, SEASON, YEAR, SEASONS } from '../sim/world.js';
import { Rng } from '../core/rng.js';
import { clamp, css, hyp } from '../core/math.js';

const btn = (cls, ic, label, f, o = {}) => h('button.' + cls, { type: 'button', 'aria-label': o.aria ?? label, title: o.title ?? null, disabled: !!o.off, on: { click: f } }, ic && icon(ic, o.size ?? 20, o.solid), o.bare ? null : h('span', null, label));
const ageLabel=(w,age,end=w.t)=>{if(!w.frontier)return seasons(age);const n=Math.max(0,Math.floor((w.calendarAt(end).years-w.calendarAt(end-age).years)*4+1e-8));return n<1?'less than a season':n===1?'1 season':n+' seasons';};
const dateLabel=(w,t,sep=', ')=>{const q=w.calendarAt(t);return SEASONS[q.si]+sep+'year '+Math.max(1,q.year+1);};
const SHOWN = ['ear', 'tailShape', 'horn', 'coatMark', 'magic'];

export class UI {
  constructor(g, root) {
    this.g = g; this.root = root; this.port = new Portraits(g.stage); this.modal = null; this.pops = []; this.tags = new Map(); this.t = 0;
    this.el = { hud: h('div.hud'), title: h('div.title'), labels: h('div.labels'), modal: h('div.modal', { on: { pointerdown: (e) => { if (e.target === this.el.modal && this.closable) this.close(); } } }), toast: h('div.toast', { role: 'status' }), hearts: h('div.fly') }; root.append(this.el.labels, this.el.hud, this.el.title, this.el.modal, this.el.toast, this.el.hearts); this.build();
  }
  fit(w, hh) { const short = hh < 480, C = this.root.classList; this.short = short; this.small = short || w < 700; this.beside = this.small || w < 1400; C.toggle('small', this.small && !short); C.toggle('short', short); C.toggle('tablet', w < 1100 && !this.small); C.toggle('tall', hh > w); this.aside(); }
  /** Tell the camera how much of the screen the animal card covers. */
  aside() {
    const S = this.g.stage, E = this.el.card, s = S.shift; s[0] = s[1] = 0;
    if (this.g.mode === 'title') return;
    if (this.cid && this.beside) {
      if (this.small && !this.short) { const top = 104, low = S.h - E.offsetHeight - 6; s[1] = Math.round(S.h / 2 - (top + Math.max(top + 60, low)) / 2); }
      else s[0] = Math.round((E.offsetWidth + 14) / 2);
    } else if (!this.cid && this.g.tool !== 'hand' && S.h && this.el.bottom) {
      // Centre the editing camera in the actual uncovered island, not
      // beneath the item strip or the tool help.
      const low = this.el.bottom.getBoundingClientRect().top, top = this.short ? 54 : this.small ? 100 : 76;
      if (low > 0) s[1] = Math.round(Math.max(0, S.h / 2 - (top + Math.max(top + 44, low - 12)) / 2));
    }
  }

  build() {
    const g = this.g, E = this.el; E.dial = this.dial(); E.chips = h('div.chips'); E.task = h('div.task'); E.feed = h('div.feed', { role: 'log', 'aria-live': 'polite' }); E.tray = h('div.tray', { role: 'toolbar', 'aria-label': 'Tools' }); E.sub = h('div.sub'); E.card = h('div.card', { role: 'region', 'aria-label': 'Animal' }); E.speed = h('div.speed', { role: 'group', 'aria-label': 'Time' });
    E.n = h('b', null, '0'); E.hn = h('b', null, '0'); E.gn = h('b', null, '0'); E.hc = h('b', null, '0'); E.heart = h('div.chip.hearts', { title: 'Hearts. Births, new traits and finished tasks earn them. Tools cost them.' }, icon('heart', 18, true), E.hc); E.hunt = h('div.chip', { title: 'Hunters' }, icon('fang', 17), E.hn);
    E.chips.append(E.heart, h('button.chip', { type: 'button', title: 'Your herd', 'aria-haspopup': 'dialog', on: { click: () => this.herd() } }, icon('paw', 17, false), E.n), E.hunt, h('div.chip', { title: 'Generation' }, icon('branch', 17), E.gn));
    for (const [r, ic, t] of [[0, 'pause', 'Pause'], [1, 'play', 'Normal speed'], [3, 'fast', 'Fast'], [8, 'faster', 'Very fast']]) E.speed.append(h('button', { type: 'button', data: { r }, 'aria-label': t, title: t, on: { click: () => g.speed(r) } }, icon(ic, 19, true),r>0&&h('span.time-mult',{'aria-hidden':'true'},r+'×')));
    E.hud.append(h('div.tl', null, h('div.row', null, E.dial, E.chips), E.task), h('div.tr', null, E.speed, h('div.row', null, btn('round', 'camera', 'Take a picture', () => g.photo(), { bare: 1, title: 'Take a picture' }), btn('round', 'menu', 'Menu', () => this.menu(), { bare: 1, title: 'Menu' }))), E.feed, E.bottom = h('div.bottom', null, E.sub, E.tray), E.card); new ResizeObserver(() => { this.root.style.setProperty('--bh', E.bottom.offsetHeight + 'px'); this.aside(); }).observe(E.bottom); this.root.addEventListener('click', (e) => { if (e.detail > 0 && !this.modal) e.target.closest('.hud button')?.blur(); });
  }
  show(m) { const E = this.el,frontier=!!this.g.w.frontier;this.root.classList.toggle('frontier-ui',frontier);E.dial.disabled=!frontier;this.close(true); E.hud.hidden = m !== 'play'; E.title.hidden = m !== 'title'; E.labels.replaceChildren(); this.tags.clear(); for (const p of this.pops) p.e.remove(); this.pops = []; if (m === 'title') this.titleScreen(); else { E.feed.replaceChildren(); this.card(0); this.g.tool = 'hand'; this.g.sub = null; this.g.stage.overlay(0); this.hinted = null; this.tray(); this.task(); this.count(true); this.refresh(); } }
  hide() { this.root.classList.toggle('bare'); if (this.root.classList.contains('bare')) this.toast(this.g.coarse ? 'Tap the island to bring the buttons back.' : 'Press H, or click the island, to bring the buttons back.'); }
  key(k) { if (k === 'escape') { if (this.modal) { if (this.closable) this.close(); return true; } if (this.g.mode === 'title') return false; if (this.g.tool !== 'hand') this.g.pick('hand'); else if (this.g.sel) this.g.select(0); else this.menu(); return true; } return false; }

  // ------------------------------------------------------------ title
  titleScreen() {
    const g = this.g, s = store.get('journey'), o = store.get('open'), n = s && STEPS[Math.min(s.j?.i ?? 0, STEPS.length - 1)], E = this.el.title; const old = g.hasOld() && !o;
    fill(E, h('div.start', null,
      h('p.line', null, 'Raise a family of creatures and see what they become.'),
      btn('big', 'play', s ? 'Continue your island' : 'Play', () => g.journey(false), { solid: 1 }), s && h('p.small', null, (s.j?.i ?? 0) >= STEPS.length ? 'Your journey is complete. The island goes on.' : `Next: ${n.title}`),
      h('div.row.mid', null, btn('soft', 'flag', 'Expeditions', () => this.goals()), btn('soft', 'dice', 'Open island', () => (o ? this.openPick() : this.islandMaker())), btn('soft', 'book', 'Field guide', () => this.guide())),
      h('div.row.mid.tiny', null, old && btn('link', 'home', 'Bring your old herd', () => g.bringOld()), s && btn('link', 'plus', 'Start over', () => this.ask('Start a new island?', 'Your current island and everyone on it will be gone. Your field guide stays.', 'Start over', () => g.journey(true))), btn('link', 'gear', 'Settings', () => this.settings()))));
  }
  openPick() { this.open_('Open island', 'An island with every tool, no tasks and no costs.', [h('div.row.mid', null, btn('big', 'play', 'Continue', () => { this.close(); this.g.island(); }, { solid: 1 }), btn('soft', 'plus', 'New open island', () => this.islandMaker()))]); }
  islandMaker() {
    let layout='frontier'; const layoutInfo=h('p.small.mid'); const layouts = h('div.tabs', { role: 'group', 'aria-label': 'Island layout' });
    const chooseLayout = k => { layout=k;layoutInfo.textContent=({frontier:'256 × 256 m · a continental island with five new regions and outer isles.',archipelago:'128 × 128 m · the original outer islands and landmarks.',classic:'128 × 128 m · the original main island.'})[k]; const buttons = Array.from(layouts.children); buttons.forEach(b => { const on = b.dataset.layout === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); };
    for (const [k,name] of [['frontier','Frontier'],['archipelago','Archipelago'],['classic','Main island']]) layouts.append(h('button', { type: 'button', data: { layout: k }, on: { click: () => chooseLayout(k) } }, name));
    chooseLayout(layout);
    const on = new Set(['meadow', 'stilt', 'frost', 'reed', 'mossback', 'cliffhorn', 'hunter']), seed = h('input.name', { value: String(1000 + Math.floor(Math.random() * 9000)), maxLength: 9, inputMode: 'numeric', 'aria-label': 'Island number' }), grid = h('div.kits'); for (const [id, k] of Object.entries(KITS)) { const b = h('button.kit', { type: 'button', on: { click: () => { on.has(id) ? on.delete(id) : on.add(id); b.classList.toggle('on', on.has(id)); b.setAttribute('aria-pressed', String(on.has(id))); } } }, this.port.get('kit' + id, kitBody(id), 74), h('b', null, k.name), h('i.tick', null, icon('check', 14)), h('small', null, byTool.arrive.subs.find((q) => q.kit === id).tip)); b.classList.toggle('on', on.has(id)); b.setAttribute('aria-pressed', String(on.has(id))); grid.append(b); }
    this.open_('Open island', 'Pick your families. Bring different grazers together to raise mixed young.', [layouts,layoutInfo,grid, h('div.row.mid', null, h('label.inline', null, 'Island number ', seed), btn('round', 'dice', 'Another number', () => { seed.value = String(1000 + Math.floor(Math.random() * 9000)); }, { bare: 1 })), h('p.small.mid', null, 'The same number always makes the same island, so you can share it.'), h('div.row.mid', null, btn('big', 'play', 'Start', () => { if (!on.size) { this.toast('Pick at least one family.'); return; } let n = 0; for (const c of seed.value.trim()) n = (n * 10 + (c >= '0' && c <= '9' ? +c : c.charCodeAt(0))) % 1e9; this.close(); this.g.island({ seed: n || 4243, kits: [...on], layout }); }, { solid: 1 }))], 'wide');
  }

  // ------------------------------------------------------------ top left
  dial() {
    const C = ['#f3a9bf', '#8cc46a', '#e9964a', '#9cc4e6'], s = svg('svg', { viewBox: '-32 -32 64 64', class: 'dial', role: 'img' }), arc = (a, b, R) => { const p = (t) => [Math.sin(t) * R, -Math.cos(t) * R].map((v) => v.toFixed(2)).join(' '); return `M${p(a)} A${R} ${R} 0 0 1 ${p(b)}`; }; C.forEach((c, i) => s.append(svg('path', { d: arc(i * 1.5708 + 0.06, (i + 1) * 1.5708 - 0.06, 27), stroke: c, 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round' }))); this.sky = svg('circle', { r: 19, fill: '#bfe3f5' }); this.orb = svg('circle', { r: 6.5, fill: '#ffd25e' }); this.bite = svg('circle', { r: 5.6, fill: '#33436b' }); this.hand = svg('circle', { r: 4.2, fill: '#fff', stroke: '#4a382e', 'stroke-width': 2.4 }); this.wx = svg('g', {}); s.append(this.sky, this.orb, this.bite, this.wx, this.hand); this.season = h('span'); this.weatherName = h('small', {hidden:true}); return h('button.dialbox',{type:'button','aria-label':'Island calendar','aria-haspopup':'dialog',on:{click:()=>{if(this.g.w.frontier)this.rhythm();}}},s,h('span.when',null,this.season,this.weatherName));
  }
  drawDial() {
    const w = this.g.w, a = w.yp * Math.PI * 2, d = w.dp, n = w.night; this.hand.setAttribute('cx', Math.sin(a) * 27); this.hand.setAttribute('cy', -Math.cos(a) * 27); const t = n > 0.5 ? (d - 0.68) / 0.3 : d / 0.7, x = -11 + 22 * clamp(t), y = 5 - 12 * Math.sin(clamp(t) * Math.PI); for (const [k, v] of [['cx', x], ['cy', y]]) this.orb.setAttribute(k, v); this.bite.setAttribute('cx', x + 3); this.bite.setAttribute('cy', y - 1.6); this.bite.style.opacity = n > 0.5 ? 1 : 0; this.orb.setAttribute('fill', n > 0.5 ? '#fff3cf' : '#ffd25e'); const m = (p, q) => Math.round(p + (q - p) * n); this.sky.setAttribute('fill', `rgb(${m(191, 51)},${m(227, 67)},${m(245, 107)})`); const focus=this.g.stage.focus,local=w.clouds.some(c=>(c.x-focus.x)**2+(c.z-focus.z)**2<c.r*c.r); const k=local?'rain':w.weather.k>0.3?w.weather.kind:''; if (this.wk !== k) { this.wk = k; this.wx.replaceChildren(); if (k === 'rain' || k === 'snow') for (let i = 0; i < 5; i++) this.wx.append(k === 'rain' ? svg('path', { d: `M${-10 + i * 5} 6l-2 5`, stroke: '#4f8fc7', 'stroke-width': 2, 'stroke-linecap': 'round' }) : svg('circle', { cx: -10 + i * 5, cy: 7 + (i % 2) * 4, r: 1.6, fill: '#fff' })); if (k === 'wind') this.wx.append(svg('path', { d: 'M-12 6c5-4 8 3 13 0s7-2 9 0', stroke: '#fff', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' })); } const s = SEASONS[w.si]; const weather = local && w.weather.kind!=='rain' ? 'Shower' : (({rain:'Rain',snow:'Snow',wind:'Wind',heat:'Heat',clear:'Clear'})[w.weather.kind] ?? 'Clear'); this.season.title = `Year ${w.year + 1} · ${weather}`; this.weatherName.hidden=!w.weatherLife || !k || k==='clear'; if(this.weatherName.textContent!==weather)this.weatherName.textContent=weather; if(this.season.textContent!==s)this.season.textContent=s;if(w.frontier){const q=w.calendarAt(),g=this.g;this.el.dial.setAttribute('aria-label','Island calendar, '+s+', year '+(q.year+1));this.el.dial.title=s+' · '+secs(q.seasonLeft)+' until next season at 1×';this.el.speed.classList.toggle('limited',!!g.timeLimited&&g.rate>0);this.el.speed.title=g.timeLimited&&g.rate>0?g.rate+'× selected · '+g.actualRate.toFixed(1)+'× measured':'Time controls · 1×, 3×, 8×';} }
  count(now) { const E = this.el, g = this.g, w = g.w, S = (e, v) => { v = String(v); if (e.textContent !== v) { e.textContent = v; } }; let n = 0, hn = 0; for (const c of w.creatures) if (c.dying == null) { n++; if (c.p.hunter) hn++; } if (E.n.textContent !== String(n) || !E.n.parentElement.hasAttribute('aria-label')) E.n.parentElement.setAttribute('aria-label', 'Your herd, ' + n + (n === 1 ? ' animal' : ' animals')); S(E.n, n); S(E.hn, hn); E.hunt.hidden = !hn; S(E.gn, w.count.gen); E.heart.hidden = g.mode !== 'journey'; S(E.hc, g.hearts); if (now) this.drawDial(); }
  heartsFrom(n, at) { const E = this.el, to = E.heart.getBoundingClientRect(), m = Math.min(n, 7), from = at && at[2] < 1 && at[0] > 0 && at[0] < innerWidth && at[1] > 0 && at[1] < innerHeight ? at : [innerWidth / 2, innerHeight * 0.4]; for (let i = 0; i < m; i++) { const e = h('i.hrt', { style: { left: from[0] + 'px', top: from[1] + 'px' } }, icon('heart', 20, true)); E.hearts.append(e); const a = i * 2.4, r = 16 + i * 5; e.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r - 24}px)) scale(1.1)`, opacity: 1, offset: 0.32 }, { transform: `translate(${to.left + 18 - from[0]}px, ${to.top + 12 - from[1]}px) scale(.7)`, opacity: 1 }], { duration: 850 + i * 70, easing: 'cubic-bezier(.4,0,.5,1)', delay: i * 45, fill: 'backwards' }).onfinish = () => { e.remove(); this.g.sound.play('heart'); this.count(); E.heart.classList.remove('bump'); void E.heart.offsetWidth; E.heart.classList.add('bump'); }; } }

  // ------------------------------------------------------------ the task
  task(fresh) {
    const g = this.g, E = this.el.task, s = g.mode === 'journey' ? g.step : g.mode === 'goal' ? g.goal : null;
    E.replaceChildren(); E.classList.remove('won', 'new'); this.mission = null;
    if (!s) { E.hidden = true; return; }
    const title = s.title ?? s.name, ask = typeof s.ask === 'function' ? s.ask(g.j.s) : s.ask;
    this.mission = { title, ask, icon: s.icon, gift: s.gift, hints: s.hints, map: s.map, text: s.tip ?? '', k: 0 };
    this.hintN = 0; this.bar = h('i'); this.sub = h('span.mission-pct', null, '0%');
    const label = this.missionLabel = h('span.mission-name', null, title);
    const button = this.missionButton = h('button.mission-chip', { type: 'button', 'aria-haspopup': 'dialog',
      'aria-label': 'Mission: ' + title + ', 0 percent', on: { click: () => this.missionDetails() } },
      h('span.mission-icon', null, icon(s.icon, 18)), h('span.mission-main', null, label, h('span.mission-track', null, this.bar)), this.sub);
    E.append(button);
    E.hidden = !!g.set.hideMission;
    if (fresh) { void E.offsetWidth; E.classList.add('new'); }
  }
  progress(r) {
    if (!this.mission) return;
    const k = r.k == null ? this.mission.k : clamp(r.k), percent = Math.round(k * 100);
    this.mission.k = k;
    if (r.text) this.mission.text = r.text;
    this.bar.style.width = percent + '%';
    if (this.sub.textContent !== percent + '%') this.sub.textContent = percent + '%';
    const aria = 'Mission: ' + this.mission.title + ', ' + percent + ' percent';
    if (this.missionButton.getAttribute('aria-label') !== aria) this.missionButton.setAttribute('aria-label', aria);
  }
  done(s) {
    this.progress({ k: 1, text: 'Done!' });
    this.el.task.classList.add('won'); this.sub.textContent = 'Done';
    void s;
  }
  missionDetails() {
    const m = this.mission, g = this.g;
    if (!m) return;
    const percent = Math.round(m.k * 100), hint = h('p.mission-hint', { 'aria-live': 'polite', hidden: true });
    const visible = btn('soft', 'eye', g.set.hideMission ? 'Show mission on HUD' : 'Hide mission from HUD', () => {
      g.set.hideMission = !g.set.hideMission;
      this.el.task.hidden = !!g.set.hideMission;
      visible.querySelector('span').textContent = g.set.hideMission ? 'Show mission on HUD' : 'Hide mission from HUD';
      visible.setAttribute('aria-label', visible.querySelector('span').textContent); g.keep();
    });
    this.open_(m.title, m.ask, [
      h('div.mission-detail', null, h('div.row', null, h('b', null, m.text || 'In progress'), h('strong', null, percent + '%')),
        h('div.meter', { role: 'progressbar', 'aria-label': 'Mission progress', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent }, h('i', { style: { width: percent + '%' } })),
        m.gift != null && h('p.small', null, 'Reward: ', m.gift + ' hearts')),
      m.hints?.length && h('div', null, btn('soft', 'info', 'Hint', () => { hint.hidden = false; hint.textContent = m.hints[this.hintN++ % m.hints.length]; }), hint),
      m.map && btn('soft', 'flag', 'Island Atlas', () => showAtlas(this)),
      h('div.row.mid.mission-actions', null, visible, btn('big', 'play', 'Back to island', () => this.close(), { solid: 1 }))
    ], 'mission-sheet');
  }
  hintFor(G) { this.toast(G.hints[this.hintN++ % G.hints.length], 7000); }
  hint(tool) { this.hinted = tool; this.tray(); }
  opened(ids) { if (ids[0] === 'all') return; const n = ids.map((x) => { const [a, b] = x.split(':'); return b ? byTool[a].subs.find((q) => q.id === b) : byTool[a]; }).filter(Boolean); if (n.length) this.say({ icon: n[0].icon, text: `New: ${list(n.map((q) => q.name.toLowerCase()))}.`, sub: n[0].tip, big: true, long: true }); }
  finale() { this.open_('The island is yours', 'You took one small family and filled an island with life.', [h('p.mid', null, 'Every tool is open now, and there is no next task. There are wishes in the field guide, expeditions to try, and a herd that will keep changing for as long as you let it.'), h('div.row.mid', null, btn('big', 'heart', 'Stay a while', () => this.close(), { solid: 1 }), btn('soft', 'book', 'Field guide', () => this.guide('wishes')))]); }

  // ------------------------------------------------------------ tools
  tray() {
    const g = this.g, E = this.el, T = byTool[g.tool]; this.root.classList.toggle('tooling',g.tool!=='hand'); E.tray.replaceChildren(); TOOLS.forEach((t) => { if (!g.allowed(t.id)) return; const left = g.mode === 'goal' && !t.subs && t.id !== 'hand' ? g.left(t.id) : null, b = h('button.tool', { type: 'button', 'aria-label': t.name, 'aria-pressed': String(g.tool === t.id), title: t.name, on: { click: () => { if (this.hinted === t.id) this.hinted = null; g.pick(g.tool === t.id && t.id !== 'hand' ? 'hand' : t.id); } } }, icon(t.icon, 25), h('span', null, t.name), left != null && h('em', null, left)); b.classList.toggle('on', g.tool === t.id); b.classList.toggle('hint', this.hinted === t.id); E.tray.append(b); });
    E.sub.replaceChildren(); if (g.tool === 'hand') { E.sub.hidden = true; this.aside(); return; } E.sub.hidden = false; const cur = g.cur();
    if (T.id === 'items') {
      this.itemPage = cur.page ?? this.itemPage ?? 'Home';
      E.sub.append(h('div.item-pages', { role: 'group', 'aria-label': 'Item collections' },
        ['Home', 'Garden'].map(page => h('button', {
          type: 'button', 'aria-pressed': String(this.itemPage === page),
          on: { click: () => g.pick('items', page === 'Home' ? 'cottage' : 'blossom') }
        }, page))));
    }
    const subs = T.subs?.filter(q => (!q.page || q.page === this.itemPage) && g.allowed(T.id, q.id) && (g.w.frontier||!['waterpan','camp','trail','lotus','sunpetal','causeway'].includes(q.action??q.id)) && (g.mode === 'open' || !['aster', 'briar','mossback','cliffhorn'].includes(q.kit))); if (subs && subs.length > 1) E.sub.append(h('div.opts.' + T.id, { role: 'group', 'aria-label': T.name + ' choices' }, subs.map((q) => { const key = q.action ?? q.kit ?? q.id, left = g.mode === 'goal' ? g.left(q.id) : null, b = h('button.opt', { type: 'button', title: q.tip, 'aria-pressed': String(q === cur), on: { click: () => g.pick(T.id, key) } }, q.kit ? this.port.get('kit' + q.kit, kitBody(q.kit), 46) : icon(q.icon, 20), h('span', null, q.name.replace(' family', '')), left != null && !q.kit && h('em', null, left)); b.classList.toggle('on', q === cur); return b; })));
    const selected = E.sub.querySelector('.opt.on');

    const cost = g.cost(cur), instruction = g.moving ? 'Tap the new spot. Choose another tool to cancel.' : cur.tip;
    E.sub.append(h('div.tip', null, h('span.tip-copy', null, instruction),
      h('button.tip-help', { type: 'button', 'aria-label': 'How to use ' + cur.name, on: { click: () => this.open_(cur.name, instruction, [btn('big', 'play', 'Back to island', () => this.close(), { solid: 1 })]) }},
        icon('info', 17), h('span', null, g.moving ? 'Tap new spot' : cur.name + ' help')),
      cost > 0 && h('span.cost', null, icon('heart', 13, true), cost),
      btn('mini', 'close', 'Put it away', () => g.pick('hand'), { bare: 1, size: 16 })));
    if(selected) requestAnimationFrame(()=>{
      if(!selected.isConnected)return;
      const strip=selected.parentElement,a=selected.getBoundingClientRect(),b=strip.getBoundingClientRect();
      if(a.right>b.right) strip.scrollLeft+=a.right-b.right+5; else if(a.left<b.left) strip.scrollLeft-=b.left-a.left+5;
    });
    this.aside();
  }

  // ------------------------------------------------------------ what happened
  say(m) {
    const E = this.el.feed, id = m.id && this.g.w.byId.get(m.id), at = m.at, e = h('button.note' + (m.big ? '.hot' : ''), { type: 'button', on: { click: () => { if (m.id && this.g.w.byId.get(m.id)) this.g.goTo(m.id); else if (m.rec) this.card(m.rec); else if (at) this.g.visit(at[0], at[1]); this.gone(e); } } }, id ? this.port.get(id.id, id.p, 40, id.age < GROWN * 0.7) : h('i.ico', null, icon(m.icon, 21)), h('span', null, h('b', null, m.text), m.sub && h('small', null, m.sub))); E.prepend(e); while (E.children.length > (this.small ? 2 : 4)) E.lastChild.remove(); setTimeout(() => this.gone(e), m.long ? 12000 : m.big ? 9500 : 6000); }
  gone(e) { if (!e.isConnected || e.dataset.out) return; e.dataset.out = 1; setTimeout(() => e.remove(), 320); }
  toast(t, ms = 3200) { const E = this.el.toast; E.textContent = t; E.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => E.classList.remove('on'), ms); }
  pop(ic, c) { if (!c) return; const e = h('i.pop.' + ic, null, icon(ic, 26, true)); this.el.labels.append(e); this.pops.push({ e, id: c.id, x: c.x, z: c.z, t: 0 }); }
  found(k, v, c) { this.say({ icon: 'book', id: c.id, text: `New in your field guide: ${NAMES[k][v].toLowerCase()}.`, sub: c.name + ' is the first you have seen.', big: true }); }
  sight(s, first) { this.say({ icon: 'eye', text: s.name, sub: s.text, big: true, long: first }); }
  offerName(id) { const c = this.g.w.byId.get(id); if (c) this.say({ icon: 'pencil', id, text: `Give ${c.name} a name of your own?`, sub: 'Tap here, then tap the name on the card.', big: true }); }
  /** Pictures worth keeping go in the album. */
  keepMoment(p, canvas) { const a = store.get('album', []), c = p.id && this.g.w.byId.get(p.id); a.unshift({ at: Date.now(), text: p.text, sub: `${SEASONS[this.g.w.si]}, year ${this.g.w.year + 1}${c ? ', generation ' + c.gen : ''}`, img: canvas.toDataURL('image/jpeg', 0.72) }); while (a.length > 24) a.pop(); while (a.length && !store.set('album', a)) a.pop(); }
  shot(canvas) { const f = this.root.appendChild(h('div.flash')); setTimeout(() => f.remove(), 400); const url = canvas.toDataURL('image/jpeg', 0.9); let file = null; if (this.g.coarse && navigator.canShare) try { const b = atob(url.slice(url.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); file = new File([u], 'creature-sandbox.jpg', { type: 'image/jpeg' }); if (!navigator.canShare({ files: [file] })) file = null; } catch { file = null; } this.open_('Picture', null, [h('img.shot', { src: url, alt: 'The island just now' }), h('div.row.mid', null, file ? btn('big', 'photo', 'Save or share', () => navigator.share({ files: [file] }).catch(() => {})) : h('a.big', { href: url, download: 'creature-sandbox.jpg' }, icon('photo', 20), h('span', null, 'Save it')), btn('soft', 'book', 'Put it in the album', () => { const g = document.createElement('canvas'); g.width = 480; g.height = (480 * canvas.height) / canvas.width; g.getContext('2d').drawImage(canvas, 0, 0, g.width, g.height); this.keepMoment({ text: 'A picture you took' }, g); this.close(); this.toast('It is in your album.'); }))]); }

  // ------------------------------------------------------------ one animal
  card(id) { this.cid = id; this.tab = id ? this.tab ?? 'now' : this.tab; const E = this.el.card; E.classList.toggle('on', !!id); E.inert = !id; this.root.classList.toggle('carded', !!id); if (!id) this.live = null; else this.drawCard(); this.aside(); }
  rec() { const w = this.g.w, c = w.byId.get(this.cid), r = w.tree.get(this.cid); return { c: c && c.dying == null ? c : null, r }; }
  drawCard() {
    const g = this.g, E = this.el.card, { c, r } = this.rec(); if (!r) { this.card(0); return; } const p = c?.p ?? express(r.g), young = c && c.age < GROWN, name = h('button.nm', { type: 'button', title: 'Rename', on: { click: () => this.renameIn(name) } }, h('b', null, r.name), icon('pencil', 15)), kit = kitName(p); this.live = {};
    fill(E, h('div.top', null, this.port.get(this.cid, p, 84, young && c.age < GROWN * 0.6), h('div.who', null, name, h('p',null,icon(r.sex?'male':'female',15),this.live.identity=h('span',null,`${r.sex?'Male':'Female'}, ${c?(young?'young':c.age>c.life*.86?'elder':'grown'):'passed on'}, generation ${r.gen}`)), h('p.small', null, kit)), h('div.col', null, btn('mini', 'close', 'Close', () => g.select(0) ?? this.card(0), { bare: 1, size: 18 }), this.starB = btn('mini' + (g.fav.has(this.cid) ? '.lit' : ''), 'star', 'Favorite', () => { g.star(this.cid); this.drawCard(); if (g.fav.has(this.cid)) this.toast(`${r.name} is a favorite. You will hear about their life.`); }, { bare: 1, size: 20, solid: g.fav.has(this.cid), title: 'Favorite' }))),
      h('div.tabs', { role: 'tablist' }, [['now', 'Now'], ['genes', 'Genes'], ['family', 'Family'], ['life', 'Life']].map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': this.tab === k, class: this.tab === k ? 'on' : '', on: { click: () => { this.tab = k; this.drawCard(); this.g.sound.play('tap'); } } }, t))), this.body = h('div.body')); ({ now: () => this.tabNow(c, r, p), genes: () => this.tabGenes(c, r, p), family: () => this.tabFamily(c, r), life: () => this.tabLife(c, r) })[this.tab]();
  }
  renameIn(b) { const id = this.cid, r = this.g.w.tree.get(id); if (!r) return; const i = h('input.name', { value: r?.name ?? '', maxLength: 18, 'aria-label': 'Name' }), end = (ok) => { if (!i.isConnected) return; if (ok) this.g.rename(id, i.value); this.drawCard(); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); e.stopPropagation(); }); i.addEventListener('blur', () => end(true)); b.replaceWith(i); i.focus(); i.select(); }
  tabNow(c, r, p) {
    const g = this.g, B = this.body; if (!c) { fill(B, this.eulogy(r)); return; } const L = this.live; const bar = (k, ic, t) => (L[k] = { e: h('i'), n: h('small') }, h('div.stat', null, icon(ic, 17), h('span', null, t), h('div.meter', null, L[k].e), L[k].n)); L.mood=h('p.mood');L.weather=h('p.small');L.breeding=h('p.small.breed-status');L.pregTag=h('span.tagx.preg-tag',{hidden:!c.preg},icon('heart',15),'Expecting young'); fill(B, L.mood, g.w.weatherLife && L.weather, h('div.stats', null, bar('food', 'bush', 'Fed'), bar('hp', 'heart', 'Health'), bar('warm', 'temp', 'Comfort'), bar('age', 'hourglass', 'Life')),
      h('div.row.acts', null, btn('soft.pet', 'heart', 'Pet', () => g.pet(c.id), { solid: 1 }), (L.follow = btn('soft', 'eye', 'Follow', () => { g.stage.follow = g.stage.follow === c.id ? 0 : c.id; if (g.stage.follow) { g.stage.want.dist = Math.min(g.stage.want.dist, 9); g.stage.want.tilt = g.autoTilt(); } this.refresh(); }))), h('div.good', null, h('span.tagx', null, icon('paw', 15), temperament(p)), lineage(r) && h('span.tagx.cross', null, icon('heart', 15), lineage(r)),L.pregTag,this.goodAt(c,p)), g.w.frontier&&L.breeding,g.w.weatherLife && h('p.small',null,habitatAdvice(p))); this.liveCard(c); }
  goodAt(c, p) { const a = this.g.w.creatures.filter((q) => q.dying == null), S = [['reach', 'ruler', (v) => `Reaches ${v.toFixed(1)} meters high`], ['dig', 'root', () => 'Digs for roots'], ['speed', 'bolt', () => 'Fast on its feet'], ['swim', 'wave', () => 'Swims well'], ['warmth', 'coat', () => 'Warm in the snow'], ['guard', 'shield', () => 'Can fight back'], ['sight', 'eye', () => 'Sees far']].map(([k, ic, f]) => { const m = a.reduce((s, q) => s + q.p[k], 0) / a.length, sd = Math.sqrt(a.reduce((s, q) => s + (q.p[k] - m) ** 2, 0) / a.length) || 0.01; return { k, ic, t: f(p[k]), z: (p[k] - m) / sd, v: p[k] }; }); const ok = { dig: p.dig > 0.42, swim: p.swim > 0.5, warmth: p.warmth > 0.4, guard: p.guard > 0.42, speed: p.speed > 1.6, sight: p.eyes > 0.6, reach: p.reach > 1.5 }, up = S.filter((s) => ok[s.k]).sort((x, y) => y.z - x.z).slice(0, 3); if (p.magic !== 'none') up.unshift({ ic: 'spark', t: NAMES.magic[p.magic] + ', a rare gift' });  if (p.hunter) up.unshift({ ic: 'fang', t: 'Hunts for food' }); return up.map((s) => h('span.tagx', null, icon(s.ic, 15), s.t)); }
  liveCard(c) { const L=this.live,g=this.g;if(!L)return;const id=`${c.sex?'Male':'Female'}, ${c.age<GROWN?'young':c.age>c.life*.86?'elder':'grown'}, generation ${c.gen}`;if(L.identity&&L.identity.textContent!==id)L.identity.textContent=id;if(!L.food)return;if(L.pregTag)L.pregTag.hidden=!c.preg; L.mood.textContent = c.why === 'seeking dry shelter' ? 'Seeking dry shelter' : MOOD(c); if(g.w.weatherLife && L.weather){const wet=c.wetK>0.66?'Soaked':c.wetK>0.22?'Damp':'Dry coat'; const text=wet+(c.weatherCover?' · sheltered':'')+(g.w.frontier?' · '+((c.thirst??0)>.6?'Thirsty':(c.thirst??0)>.35?'Needs a drink':'Hydrated'):''); if(L.weather.textContent!==text)L.weather.textContent=text;} const S = (k, v, t, bad) => { L[k].e.style.width = Math.round(clamp(v) * 100) + '%'; L[k].e.className = bad ? 'bad' : ''; if (L[k].n.textContent !== t) L[k].n.textContent = t; }; S('food', c.energy, c.energy < 0.15 ? 'Starving' : c.energy < 0.4 ? 'Hungry' : c.energy > 0.8 ? 'Full' : 'Fine', c.energy < 0.25); S('hp', c.hp, c.hp < 0.4 ? 'Weak' : c.hp < 0.9 ? 'Recovering' : 'Good', c.hp < 0.5); const cold = c.cold ?? 0, hot = c.hot ?? 0; S('warm', 1 - Math.max(cold, hot), cold > 0.1 ? (cold > 0.45 ? 'Freezing' : 'Chilly') : hot > 0.1 ? (hot > 0.45 ? 'Too hot' : 'Warm') : 'Just right', Math.max(cold, hot) > 0.4); S('age', c.age / c.life, c.age < GROWN ? `Grown in ${secs(GROWN - c.age)}` : ageLabel(g.w,c.age)); if(g.w.frontier&&L.breeding){const t=c.preg?'Expecting '+c.preg.kids.length+' · due in '+secs(c.preg.t):c.age<GROWN?'Not yet an adult':c.age>=c.life*.86?'Past breeding age':c.cool>0?'Resting before courtship · '+secs(c.cool):readyToCourt(g.w,c)?'Ready to court in good surroundings':'Needs rest, food or comfort before courtship';if(L.breeding.textContent!==t)L.breeding.textContent=t;} L.follow.classList.toggle('lit', g.stage.follow === c.id); }
  eulogy(r) { const w = this.g.w, kids = r.kids.map((i) => w.byId.get(i)).filter((c) => c && c.dying == null), all = [...w.kinOf(r.id).keys()].filter((i) => w.byId.has(i)).length; return [h('p.mood', null, r.cause === 'hunted' ? `Caught by ${r.by || 'a hunter'}.` : { age: 'Died of old age.', hunger: 'Died of hunger.', cold: 'Died of cold.', heat: 'Died in the heat.' }[r.cause] ?? 'Passed on.'), h('p', null, `Lived ${ageLabel(w,(r.died??w.t)-r.born,r.died??w.t)} and had ${r.kids.length || 'no'} young.`), all ? h('p', null, `${all} of their family still live here.`) : null, kids.length ? h('div.row', null, kids.slice(0, 5).map((c) => this.face(c.id, 54))) : null]; }
  tabGenes(c, r, p) {
    const g = r.g, w = this.g.w, a = w.creatures.filter((q) => q.dying == null), mean = (i) => a.reduce((s, q) => s + (q.g.q[i * 2] + q.g.q[i * 2 + 1]) / 2, 0) / (a.length || 1), Sh = SHOWN.map((k) => { const i = DK.indexOf(k) * 2, x = D[k][Math.min(g.d[i], g.d[i + 1])], y = g.d[i] !== g.d[i + 1] ? D[k][Math.max(g.d[i], g.d[i + 1])] : null; return h('div.shape', null, h('span', null, LABEL[k]), h('b', null, NAMES[k][x]), y && h('em', { title: 'This gene is hidden. Young show it only if the other parent passes it on too.' }, icon('eye', 13), 'hides ' + NAMES[k][y].toLowerCase())); });
    const row = (k) => { const i = Q.indexOf(k), x = g.q[i * 2], y = g.q[i * 2 + 1], tr = h('div.track' + (k === 'hue' ? '.hue' : ''), null, h('i.avg', { style: { left: mean(i) * 100 + '%' }, title: 'The herd' }), h('i.gene', { style: { left: x * 100 + '%' }, title: 'From the mother' }), h('i.gene.d', { style: { left: y * 100 + '%' }, title: 'From the father' }), h('i.now', { style: { left: ((x + y) / 2) * 100 + '%' } })); return h('div.gline', null, h('span', null, LABEL[k]), tr, h('small', null, k === 'hue' ? hueName(p.hue) : Math.round(p[k] * 100))); };
    fill(this.body, w.frontier&&h('div.row.mid',null,btn('soft','heart','Compare inheritance',()=>this.crossPreview(r.id))), h('div.shapes', null, Sh), h('div.key.small', null, h('span', null, h('i.gene'), 'from mother'), h('span', null, h('i.gene.d'), 'from father'), h('span', null, h('i.avg'), 'herd')), ['size', 'legs', 'neck', 'girth', 'snout', 'ears', 'coat', 'eyes', 'webs', 'hue', 'shade', 'horns', 'nerve', 'social', 'diet'].map(row)); }
  face(id, size = 52) { const w = this.g.w, r = w.tree.get(id); if (!r) return h('div.node.none', null, h('span.q', { style: { width: size + 'px', height: size + 'px' } }, '?')); const c = w.byId.get(id), alive = c && c.dying == null; return h('button.node' + (alive ? '' : '.past') + (id === this.cid ? '.me' : ''), { type: 'button', title: r.name, on: { click: () => { if (alive) { this.g.goTo(id); } else { this.g.stage.follow = 0; this.card(id); } } } }, this.port.get(id, c?.p ?? express(r.g), size, alive && c.age < GROWN * 0.6), h('small', null, r.name)); }
  tabFamily(c, r) { const w = this.g.w, M = r.mom && w.tree.get(r.mom), F = r.dad && w.tree.get(r.dad), line = (t, ids) => ids.length ? [h('h4', null, t), h('div.kin', null, ids.map((i) => this.face(i)))] : null, kin = w.kinOf(r.id), live = [...kin.keys()].filter((i) => w.byId.get(i)?.dying == null && w.byId.has(i)).length; const gp = [M?.mom, M?.dad, F?.mom, F?.dad]; fill(this.body, lineage(r) && h('p.ancestry', null, icon('paw', 16), lineage(r)), M || F ? [gp.some(Boolean) && [h('div.kin.four', null, gp.map((i) => (i ? this.face(i, 42) : this.face(-1, 42)))), h('div.wire.two')], h('div.kin.two', null, this.face(r.mom, 58), this.face(r.dad, 58)), h('div.wire')] : h('p.small', null, `${r.name} is one of the first here. No parents on record.`), h('div.kin', null, this.face(r.id, 66)), line(r.kids.length === 1 ? 'Young' : `Young, ${r.kids.length}`, r.kids.slice(-12)), kin.size > r.kids.length ? h('p.small', null, `${kin.size} descendants so far, ${live} living.`) : null,
      w.frontier&&line('Siblings',[...w.tree.values()].filter(q=>q.id!==r.id&&(r.mom&&q.mom===r.mom||r.dad&&q.dad===r.dad)).slice(-8).map(q=>q.id)),
      w.frontier&&h('div.row.mid',null,btn('soft','heart','Compare inheritance',()=>this.crossPreview(r.id)))); }
  tabLife(c, r) { const w = this.g.w, T=t=>dateLabel(w,t); fill(this.body, w.frontier&&h('div.milestones',null,lifeMilestones(w,r.id).map(q=>h('span.tagx',null,icon(q.key==='grown'?'check':q.key==='parent'?'heart':'paw',14),q.text))), h('ol.log', null, h('li', null, h('small', null, T(r.born)), r.gen ? 'Born' : 'Came to the island'), r.log.map(([t, x]) => h('li', null, h('small', null, T(t)), x)), r.died != null && h('li', null, h('small', null, T(r.died)), { age: 'Died of old age', hunger: 'Died of hunger', cold: 'Died of cold', heat: 'Died in the heat', hunted: 'Caught by ' + (r.by || 'a hunter') }[r.cause])), c && h('p.small', null, this.diet(c))); }
  crossPreview(id){
    const w=this.g.w,a=w.tree.get(id);if(!a)return;
    const hunter=express(a.g).hunter,others=w.creatures.filter(c=>c.id!==id&&c.dying==null&&c.age>=GROWN&&c.sex!==a.sex&&c.p.hunter===hunter)
      .sort((a,b)=>a.name.localeCompare(b.name));
    const sel=h('select.cross-select',{'aria-label':'Choose comparison partner'},others.map(c=>h('option',{value:String(c.id)},c.name+' · '+(w.tree.get(c.id)?.kit??'family'))));
    const info=h('div.cross-results');
    const show=()=>{
      const b=w.tree.get(Number(sel.value));if(!b){fill(info,h('p.small',null,'No other eligible adult is currently available.'));return;}
      const r=predictCross(a.g,b.g);
      fill(info,h('div.cross-pair',null,h('div',null,this.port.get(a.id,express(a.g),54),h('b',null,a.name)),icon('heart',20),h('div',null,this.port.get(b.id,express(b.g),54),h('b',null,b.name))),
        h('p.small',null,'These are the probabilities before mutation for this pair’s existing alleles, not a prediction of fertility, a guaranteed baby or an order to mate.'),
        h('h4',null,'Visible inherited traits'),
        SHOWN.map(k=>h('div.cross-row',null,h('b',null,LABEL[k]),h('div.cross-odds',null,r.shapes[k].map(q=>h('span',null,NAMES[k][q.value],h('strong',null,Math.round(q.prob*100)+'%')))))),
        h('h4',null,'Possible body traits'),
        ['legs','neck','snout','coat','webs'].map(k=>{const q=r.numbers[k],lo=Math.round(q.min*100),hi=Math.round(q.max*100),mid=Math.round(q.mean*100);return h('div.cross-row',null,h('b',null,LABEL[k]),h('div.cross-range',null,h('div.cross-track',null,h('i',{style:{left:lo+'%',width:Math.max(1,hi-lo)+'%'}}),h('em',{style:{left:mid+'%'}})),h('small',null,lo+'–'+hi+' · average '+mid)));}));
    };
    sel.addEventListener('change',show);show();
    this.open_('Inheritance preview','Compare two animals to see exactly which traits they can pass on.',[h('label.small',null,'Comparison partner',sel),info],'wide inheritance-sheet');
  }
  rhythm(){
    const g=this.g,w=g.w,body=h('div.rhythm-sheet'),buttons=h('div.rhythm-options'),detail=h('div.rhythm-overview');
    const draw=()=>{
      const q=w.calendarAt(),a=w.creatures.filter(c=>c.dying==null),young=a.filter(c=>c.age<GROWN).length,preg=a.reduce((n,c)=>n+(c.preg?.kids.length??0),0),thirst=a.filter(c=>(c.thirst??0)>.6).length;
      const nowYear=q.year,nowSeason=q.si;let born=0,died=0;
      for(const r of w.tree.values()){if(r.gen){const t=w.calendarAt(r.born);if(t.year===nowYear&&t.si===nowSeason)born++;}if(r.died!=null){const t=w.calendarAt(r.died);if(t.year===nowYear&&t.si===nowSeason)died++;}}
      const next=SEASONS[(q.si+1)%4],actual=g.rate>0?(g.actualRate??g.rate):0;
      fill(detail,h('div.rhythm-season',null,h('div',null,h('span.small',null,'Year '+(q.year+1)+' · Day '+(Math.floor(q.days)+1)),h('strong',null,SEASONS[q.si]),h('small',null,next+' in '+secs(q.seasonLeft)+' at 1×')),h('div.rhythm-season-ring',null,icon('hourglass',26))),h('div.meter',null,h('i',{style:{width:(q.seasonProgress*100)+'%'}})),
        h('p.small',null,'One day '+secs(q.dayLength)+' · one season '+secs(q.seasonLength)+' at normal speed. The calendar pauses in this panel.'),
        h('div.rhythm-stats',null,...[['Living',a.length],['Young',young],['Expected',preg],['Born this season',born],['Lost this season',died],['Thirsty',thirst]].map(([k,v])=>h('div',null,h('strong',null,String(v)),h('small',null,k)))),
        h('p.small',null,g.rate?(g.timeSampled?'Last measured '+actual.toFixed(1)+'× of '+g.rate+'× selected'+(g.timeLimited?' · device limiting speed.':'.'):'Selected '+g.rate+'× · measuring as you play.'):'Simulation paused.'));
      fill(buttons,['quick','balanced','long'].map(k=>{const r=RHYTHMS[k];return h('button.rhythm-option',{type:'button',class:q.pace===k?'on':'','aria-pressed':String(q.pace===k),on:{click:()=>{if(w.setCalendarPace(k)){g.save();draw();this.count(true);}else this.toast('Keep the current rhythm for now.');}}},h('b',null,r.name),h('small',null,secs(r.season)+' season · '+secs(r.day)+' day'));}));
    };draw();
    fill(body,detail,h('h4',null,'Calendar rhythm'),buttons,h('p.small',null,'Changes only the length of future days and seasons. Existing life, pregnancy, land and history are untouched. Use 1×, 3× or 8× to change the speed of all life.'),h('div.row.mid',null,btn('big','play','Back to island',()=>this.close(),{solid:1}),btn('soft','flag','Island Atlas',()=>showAtlas(this))));
    this.open_('Island rhythm','A little more time to watch families grow and weather turn.',[body],'wide rhythm-modal');
  }
  campSheet(){
    const g=this.g,w=g.w,rows=h('div.camp-list'),pages=h('div.row.mid');let page=0;
    const meter=(label,v,max)=>h('div.camp-meter',null,h('span',null,label,h('b',null,v.toFixed(1)+' / '+max)),h('div.meter',null,h('i',{style:{width:(max?Math.min(100,v/max*100):0)+'%'}})));
    const draw=()=>{
      const camps=w.campRows();page=Math.max(0,Math.min(page,Math.ceil(camps.length/3)-1));
      fill(rows,camps.length?camps.slice(page*3,page*3+3).map(c=>{
        const name=h('input.name.camp-name',{value:c.name,maxLength:28,'aria-label':'Name '+c.name});
        name.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){if(w.renameCamp(c.id,name.value)){g.save();draw();}}});
        return h('div.camp-card',null,h('div.camp-title',null,h('i.ico',null,icon('flag',22)),h('div',null,h('b',null,c.name),h('small',null,c.flooded?'Flooded · move post to dry land':c.animals+' nearby · '+c.thirsty+' thirsty')),btn('soft',null,'Visit',()=>{this.close();g.pick('hand');g.visit(c.x,c.z,11);},{aria:'Visit '+c.name})),
          h('div.camp-supply',null,meter('Food',c.food,c.foodMax),meter('Water',c.water,c.waterMax)),
          h('p.small',null,c.shelter+' shelter stations · '+c.gates+' open gates · '+c.reachable+'/'+c.stations+' supply stations connected'),
          h('div.camp-rename',null,name,btn('soft',null,'Name',()=>{if(w.renameCamp(c.id,name.value)){g.save();draw();}else this.toast('Choose a camp name.');},{aria:'Rename '+c.name})));
      }):h('div.camp-empty',null,icon('flag',36),h('p',null,'No camps yet. Place a camp post on dry ground, then add food, water and shelter nearby.')));
      fill(pages,btn('soft',null,'Previous',()=>{page--;draw();},{off:page===0}),h('span.small',null,camps.length?(page+1)+' / '+Math.ceil(camps.length/3):'0 camps'),btn('soft',null,'Next',()=>{page++;draw();},{off:(page+1)*3>=camps.length}));
    };draw();
    this.open_('Camps and trails','Camps summarize stations within 12 metres. Water and closed fences affect access.',[rows,pages,h('div.row.mid',null,btn('big','flag','Place camp post',()=>{this.close();g.pick('items','camp');},{solid:1}),btn('soft','wave','Water pan',()=>{this.close();g.pick('items','waterpan');}),btn('soft','raise','Trail stone',()=>{this.close();g.pick('items','trail');})),h('p.small.mid',null,'Trail stones improve dry-ground walking speed. Use Land → Causeway to build real crossings across shallow channels.')],'wide camp-sheet');
  }
  fieldJournal(){
    const g=this.g,w=g.w,notes=w.frontier.journal,count=FIELD_NOTES.filter(f=>notes[f.id]).length;
    const T=t=>dateLabel(w,t,' · ');
    this.open_('Field journal',count+' / '+FIELD_NOTES.length+' natural observations. Explore the Frontier whenever you like.',[h('div.journal-list',null,FIELD_NOTES.map(f=>{
      const n=notes[f.id];return h('div.journal-row',null,h('span.atlas-marker',{class:n?'found':''},n?'✓':'?'),h('div.journal-copy',null,h('b',null,f.title),h('p.small',null,n?f.text:f.hint),n&&h('small',null,T(n.t))),n&&btn('soft',null,'Visit',()=>{this.close();g.pick('hand');g.visit(n.x,n.z,13);},{aria:'Visit observation '+f.title}));
    }))],'wide journal-sheet');
  }
  diet(c) { const N = { grass: 'grass', pumpkin: 'pumpkins', bush: 'berries', tree: 'high fruit', root: 'roots', reed: 'reeds', pear: 'prickly pears', snowberry: 'snowberries', waterleaf: 'waterleaf', morel:'morels',lotus:'lotus pods',sunpetal:'sunpetals', fall: 'fallen fruit', meat: 'meat', milk: 'milk' }, a = Object.entries(c.fed).filter(([, v]) => v > 0.12).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => N[k]); return a.length ? `Mostly eats ${list(a)}.` : ''; }
  nameIt(id, done) { const c = this.g.w.byId.get(id); if (!c) return; const r = new Rng(id * 77 + Math.floor(Math.random() * 1e6)), i = h('input.name.wide', { value: c.name, maxLength: 18, 'aria-label': 'Name' }), ok = () => { this.closable = true; this.close(); done(i.value); this.g.select(id); }; i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') ok(); }); this.open_('A new life', `${this.g.w.tree.get(c.mom)?.name ?? 'The mother'} has young. What will you call this one?`, [h('div.mid', null, this.port.get(id, c.p, 150, true)), h('div.row.mid', null, i, btn('round', 'dice', 'Another name', () => { i.value = r.pick(['Pip', 'Moss', 'Tuli', 'Biscuit', 'Fern', 'Oska', 'Juno', 'Clover', 'Nib', 'Waffle', 'Sorrel', 'Bean', 'Rue', 'Pepper', 'Lark', 'Odo', 'Mochi', 'Willow', 'Fig', 'Dot']); }, { bare: 1 })), h('div.row.mid', null, btn('big', 'heart', 'That is the one', ok, { solid: 1 }))], 'firm'); this.closable = false; if (!this.small && !this.g.coarse) { i.focus(); i.select(); } }
  farewell(id) { const r = this.g.w.tree.get(id); if (!r) return; this.say({ icon: 'flower', rec: id, text: `Goodbye, ${r.name}.`, sub: `Lived ${ageLabel(this.g.w,this.g.w.t-r.born)} and had ${r.kids.length || 'no'} young. Flowers will grow there.`, big: true, long: true }); }

  // ------------------------------------------------------------ panels
  open_(title, lead, body, cls = '') { const E = this.el.modal; this.closable = true; this.modal = title; this.back = document.activeElement; fill(E, h('div.panel', { class: cls, role: 'dialog', 'aria-modal': true, 'aria-label': title }, h('header', null, h('h2', null, title), btn('round', 'close', 'Close', () => this.closable && this.close(), { bare: 1 })), lead && h('p.lead', null, lead), h('div.in', null, body))); E.classList.add('on'); this.el.hud.inert = this.el.title.inert = this.el.labels.inert = true; this.g.sound.play('open'); if (!this.small) E.querySelector('.panel button.big, .panel header button')?.focus?.({ preventScroll: true }); }
  close(quiet) { if (!this.modal) return; this.modal = null; this.el.hud.inert = this.el.title.inert = this.el.labels.inert = false; this.el.modal.classList.remove('on'); this.el.modal.replaceChildren(); if (!quiet) this.g.sound.play('close'); this.back?.focus?.({ preventScroll: true }); if (this.after) { const f = this.after; this.after = null; f(); } }
  /** The graphics chip let go of the picture, which phones do to apps left in the background. */
  lost() { if (!this.g.lost) return; this.open_('The picture went away', 'Your device took it back to save memory. Your island is saved.', [h('div.row.mid', null, btn('big', 'play', 'Bring it back', () => location.reload(), { solid: 1 }))], 'firm'); this.closable = false; }
  ask(t, lead, yes, f) { this.open_(t, lead, [h('div.row.mid', null, btn('big', 'check', yes, () => { this.close(); f(); }), btn('soft', 'back', 'Not now', () => this.close()))]); }
  herd() {
    const g = this.g, rows = g.w.creatures.filter(c => c.dying == null)
      .map(c => ({ c, ...care(c) })).sort((a, b) => b.rank - a.rank || a.c.id - b.c.id);
    const tabs = h('div.tabs'), list = h('div.items'), pages = h('div.row.mid');
    const filters = [
      ['All', () => true, 'No animals live here yet.'],
      ['Care', r => r.rank, 'Everyone is doing well.'],
      ['Young', r => r.c.age < GROWN, 'No young on the island yet.'],
      ['Favorites', r => g.fav.has(r.c.id), 'Star an animal on its card to find it here.']
    ];if(g.w.frontier)filters.push(['Expecting',r=>!!r.c.preg,'No young are due right now.']);
    const choosing = g.mode === 'goal' && g.goal.pick && !g.w.goalState.who;
    const show = (index, page = 0) => {
      const [, match, empty] = filters[index], animals = rows.filter(match), start = page * 6;
      Array.from(tabs.children).forEach((b, i) => {
        b.classList.toggle('on', i === index);
        b.setAttribute('aria-pressed', String(i === index));
      });
      fill(list, animals.length ? animals.slice(start, start + 6).map(({ c, rank, text }) => {
        const young = c.age < GROWN;
        return h('button.item', { type: 'button', on: { click: () => { this.close(); g.goTo(c.id); } } },
          this.port.get(c.id, c.p, 44, c.age < GROWN * 0.6),
          h('span', null, h('b', null, c.name, g.fav.has(c.id) && icon('star', 15, true)),
            h('small', null, young ? 'Young · ' : '', text || MOOD(c))),
          rank === 2 && h('strong', null, 'Urgent'));
      }) : h('p.lead', null, empty));
      pages.hidden = animals.length <= 6;
      prev.disabled = !page;
      next.disabled = start + 6 >= animals.length;
      count.textContent = `${page + 1} / ${Math.ceil(animals.length / 6)}`;
      prev.onclick = () => show(index, page - 1);
      next.onclick = () => show(index, page + 1);
    };
    const count = h('span', { 'aria-live': 'polite' }), prev = h('button.soft', { type: 'button' }, 'Previous'), next = h('button.soft', { type: 'button' }, 'Next');
    pages.append(prev, count, next);
    filters.forEach(([label], i) => tabs.append(btn('filter', null, label, () => show(i))));
    show(0);
    this.open_('Your herd', choosing ? 'Choose an animal to start your family line.' : 'Visit an animal. Urgent needs come first.', [tabs, list, pages], 'herd');
  }
  menu() { const g = this.g, it = (ic, t, s, f) => h('button.item', { type: 'button', on: { click: f } }, h('i.ico', null, icon(ic, 22)), h('span', null, h('b', null, t), h('small', null, s))); this.open_(g.mode === 'goal' ? g.goal.name : 'Menu', null, [h('div.items', null, this.mission && it('flag', 'Current mission', this.mission.title + ' · ' + Math.round(this.mission.k * 100) + '%', () => this.missionDetails()), it('book', 'Field guide', 'Traits, sights, wishes and your album', () => this.guide()), g.mode !== 'goal' && it('flag', 'Island Atlas', 'Visit landmarks, navigate and save views', () => showAtlas(this)), g.mode === 'open' && it('house', 'Island care', 'Projects, food, water, beds and gates', () => this.islandCare()), g.mode==='open'&&g.w.frontier&&it('hourglass','Island rhythm','Seasons, speed, births and the herd',()=>this.rhythm()),g.mode==='open'&&g.w.frontier&&it('flag','Camps and trails','Name camps and check actual supplies',()=>this.campSheet()),g.mode==='open'&&g.w.frontier&&it('book','Field journal','Seasonal observations and family migrations',()=>this.fieldJournal()), it('chart', 'How the herd is changing', 'Numbers over time, and why', () => this.trends()), it('flag', 'Expeditions', 'Nine small puzzles about how life works', () => this.goals()), g.mode === 'goal' ? it('back', 'Start this one again', 'Same place, same animals', () => { this.close(); g.expedition(g.goal.id); }) : it('temp', g.lens === 1 ? 'Hide warm and cold' : 'Show warm and cold', 'See which places suit which coats', () => { g.lens = g.lens === 1 ? 0 : 1; g.stage.overlay(g.lens); this.close(); }), it('gear', 'Settings', 'Sound, picture and names', () => this.settings()), it('home', 'Back to the title', 'Your island is saved', () => { this.close(); g.title(); }))]); }
  islandCare() {
    const g = this.g, projects = careProjects(g.w), group = h('div.care-list'), pages = h('div.row.mid');
    let filter = 'all', page = 0;
    const choices = [['all', 'All'], ['bowl', 'Food'], ...(g.w.frontier?[['water','Water']]:[]), ['home', 'Home'], ['gate', 'Pens']];
    const tabs = h('div.tabs', { role: 'group', 'aria-label': 'Filter care stations' });
    const visit = p => { this.close(); g.pick('hand'); g.visit(p.x, p.z, 9); };
    const draw = () => {
      const rows = stationRows(g.w).filter(p => filter === 'all' || filter === p.key || filter==='bowl'&&p.key==='trough' ||
        filter==='water'&&['waterpan','barrel'].includes(p.key)||filter === 'home' && ['bed', 'cottage', 'ball', 'sunstone', 'shade', 'barrel'].includes(p.key) || filter === 'gate' && p.key === 'fence');
      page = Math.max(0, Math.min(page, Math.ceil(rows.length / 5) - 1));
      Array.from(tabs.children).forEach((b, i) => { b.classList.toggle('on', choices[i][0] === filter); b.setAttribute('aria-pressed', String(choices[i][0] === filter)); });
      fill(group, rows.length ? rows.slice(page * 5, page * 5 + 5).map(p => h('div.care-row', null,
        h('span.care-station-icon', null, icon(({ cottage: 'house', sunstone: 'warm', shade: 'cool', barrel: 'rain', trough:'bowl',waterpan:'wave' })[p.key] ?? p.key, 22)),
        h('span.care-station-label', null, h('b', null, p.title), h('small', null, p.status)),
        ['bowl','trough','waterpan'].includes(p.key) && p.status !== 'Flooded' && p.status !== 'Full' && btn('soft', null, 'Refill', () => {
          const r = g.w.use('item', p.x, p.z, { action: p.key }); if (!r.ok) { this.toast(r.why); return; }
          g.save(); g.sound.play('tap'); draw();
        }, { aria: 'Refill '+p.title.toLowerCase()+' '+p.id }),
        btn('soft', null, 'Visit', () => visit(p), { aria: 'Visit ' + p.title.toLowerCase() + ' ' + p.id }))) :
        h('p.mid', null, 'No stations here yet. Place one using Items.'));
      fill(pages, btn('soft', null, 'Previous', () => { page--; draw(); }, { off: page === 0 }),
        h('span.small', null, rows.length ? (page + 1) + ' / ' + Math.ceil(rows.length / 5) : '0 stations'),
        btn('soft', null, 'Next', () => { page++; draw(); }, { off: (page + 1) * 5 >= rows.length }));
    };
    tabs.append(...choices.map(([key, label]) => h('button', { type: 'button', on: { click: () => { filter = key; page = 0; draw(); } } }, label)));
    draw();
    const projectPanel = h('div.care-projects', null, projects.map(p => h('div.care-project', null,
        h('div.care-project-top', null, icon(p.key === 'climate' ? 'warm' : p.key, 22), h('b', null, p.title), h('strong', null, p.count === p.goal ? 'Done' : p.count + '/' + p.goal)),
        h('p.small', null, p.text),
        h('div.meter', { role: 'progressbar', 'aria-label': p.title, 'aria-valuemin': 0, 'aria-valuemax': p.goal, 'aria-valuenow': p.count }, h('i', { style: { width: p.count / p.goal * 100 + '%' } })))));
    const stationPanel = h('div.care-stations', { hidden: true }, tabs, group, pages);
    const panes = h('div.tabs.care-panes', { role: 'group', 'aria-label': 'Island care pages' });
    const switchPane = showStations => {
      projectPanel.hidden = showStations;
      stationPanel.hidden = !showStations;
      Array.from(panes.children).forEach((b, i) => { const active = i === +showStations; b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active)); });
    };
    panes.append(h('button', { type: 'button', on: { click: () => switchPane(false) } }, 'Projects'),
      h('button', { type: 'button', on: { click: () => switchPane(true) } }, 'Stations'));
    switchPane(false);
    this.open_('Island care', 'Help the herd eat, rest and play. Projects record what animals actually do.', [
      panes, projectPanel, stationPanel, g.w.frontier&&h('div.row.mid',null,btn('soft','flag','Camps and trails',()=>this.campSheet())),
      h('div.row.mid', null, btn('big', 'house', 'Place care items', () => { this.close(); g.pick('items', 'bowl'); }, { solid: 1 }))
    ], 'wide care-sheet');
  }

  goals() { const g = this.g; this.open_('Expeditions', 'Each one is a small world with one question and a few tools.', [h('div.goals', null, GOALS.map((G) => { const s = g.book.stars[G.id] ?? 0; return h('button.goal', { type: 'button', on: { click: () => { this.close(); g.expedition(G.id); } } }, h('i.ico', null, icon(G.icon, 26)), h('b', null, G.name), h('p', null, G.ask), h('span.stars', { 'aria-label': `${s} of 3 stars` }, [1, 2, 3].map((n) => icon('star', 17, n <= s)))); }))], 'wide'); }
  brief(G) { this.open_(G.name, G.ask, [h('div.toolsin', null, Object.entries(G.tools).map(([k, n]) => { const t = TOOLS.flatMap((x) => x.subs ?? [x]).find((x) => x.id === k); return h('span.tagx', null, icon(k === 'arrive' ? 'arrive' : t.icon, 17), k === 'arrive' ? 'Invite' : t.name, h('b', null, n)); })), h('div.row.mid', null, btn('big', 'play', 'Begin', () => this.close(), { solid: 1 })), h('p.small.mid', null, 'Out of ideas? The hint button is on the task.')]); this.after = () => { if (G.id === 'line') this.toast('Tap the founder you want to follow.', 6000); }; }
  result(G, r, old) { const g = this.g, i = GOALS.indexOf(G), next = GOALS[i + 1]; if (r.win) this.open_(G.name + ', done', G.learn, [h('div.stars.huge', null, [1, 2, 3].map((n) => icon('star', 54, n <= r.stars))), r.stars > old && old > 0 ? h('p.mid', null, 'Better than last time.') : null, h('div.row.mid', null, next ? btn('big', 'play', 'Next: ' + next.name, () => { this.close(); g.expedition(next.id); }, { solid: 1 }) : btn('big', 'home', 'Back to the title', () => { this.close(); g.title(); }), btn('soft', 'back', 'Again', () => { this.close(); g.expedition(G.id); }), btn('soft', 'eye', 'Keep watching', () => this.close()))]); else this.open_('It did not work out', r.lose, [h('p.mid', null, G.hints[0]), h('div.row.mid', null, btn('big', 'back', 'Try again', () => { this.close(); g.expedition(G.id); }), btn('soft', 'home', 'Title', () => { this.close(); g.title(); }))]); }
  guide(tab = 'traits') {
    const g = this.g, B = g.book, tabs = [['traits', 'Traits'], ['sights', 'Sights'], ['habitat','Habitat'], ['wishes', 'Wishes'], ['album', 'Album']], body = h('div.gbody'); const draw = (t) => { bar.querySelectorAll('button').forEach((b, i) => { const on = tabs[i][0] === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      if (t === 'traits') { let n = 0, all = 0; const part = SHOWN.map((k) => { const vs = D[k].filter((v) => v !== 'none' && v !== 'plain'); return [h('h4', null, LABEL[k]), h('div.tiles', null, vs.map((v) => { all++; const f = B.traits[k + ':' + v]; if (f) n++; return h('div.tile' + (f ? '' : '.off'), null, f ? this.port.get('t' + k + v, express(f.g), 78) : h('span.q', null, '?'), h('b', null, f ? NAMES[k][v] : 'Not seen yet'), f && h('small', null, 'First seen: ' + f.n)); }))]; }); fill(body, h('p.lead', null, `${n} of ${all} found. Hidden genes show when both parents pass them on.`), part); }
      if (t === 'sights') { const n = SIGHTS.filter((s) => B.sights[s.id]).length; fill(body, h('p.lead', null, `${n} of ${SIGHTS.length} found on your islands.`), h('div.list', null, SIGHTS.map((s) => { const f = B.sights[s.id]; return h('div.item' + (f ? '' : '.off'), null, h('i.ico', null, icon(f ? (s.kind === 'little' ? 'paw' : s.kind === 'mark' ? 'flag' : 'spark') : 'eye', 21)), h('span', null, h('b', null, f ? s.name : s.where), h('small', null, f ? s.text : { mark: 'Something stands there.', little: 'Something small lives there.', moment: 'You have to be there at the right time.' }[s.kind]))); }))); }
      if (t === 'habitat') fill(body,h('p.lead',null,'Open Island · weather changes the land and the animals. Your choices make a difference.'),
        h('div.list',null,[
          ['rain','Rain and shelter','Rain restores soil and food, but wet coats lose warmth. Cottages, canopies and dens keep animals dry.'],
          ['warm','Heat and drought','Dry soil grows less food. Prickly pears do well in heat; use shade, rain barrels and the rain tool to help.'],
          ['cool','Snow and thaw','Snow builds up in cold places, covers grass and melts into soil. Snowberries and roots are winter food.'],
          ['wave','Water and swimmers','Reed-like swimmers can seek waterleaf across channels. Poor swimmers prefer a safer path or dry food.'],
          ['paw','Inherited habitat skills','The animal card describes a creature’s own genes. Tall grazers reach fruit; long snouts dig; thick fur keeps heat; webbed feet swim.'],
          ['flag','Outer islands','Frontier is 256 metres across. Visit its named outer regions and island landmarks through the Atlas. Archipelago and Main island remain available.']
        ].map(([ic,title,detail])=>h('div.item',null,h('i.ico',null,icon(ic,22)),h('span',null,h('b',null,title),h('small',null,detail))))));
      if (t === 'wishes') { const n = WISHES.filter((s) => B.wishes[s.id]).length; fill(body, h('p.lead', null, `${n} of ${WISHES.length} came true. They can happen on any island of your own.`), h('div.list', null, WISHES.map((s) => { const f = B.wishes[s.id]; return h('div.item' + (f ? '.got' : ''), null, h('i.ico', null, icon(f ? 'check' : 'star', 21)), h('span', null, h('b', null, s.text))); }))); }
      if (t === 'album') { const a = store.get('album', []); fill(body, a.length ? h('div.album', null, a.map((m) => h('figure', null, h('img', { src: m.img, alt: m.text, loading: 'lazy' }), h('figcaption', null, h('b', null, m.text), h('small', null, m.sub))))) : h('p.lead', null, 'Empty so far. Births, new traits and sights add a picture by themselves, and the camera button adds yours.')); } };
    const bar = h('div.tabs', { role: 'tablist' }, tabs.map(([k, t]) => h('button', { type: 'button', role: 'tab', on: { click: () => draw(k) } }, t))); this.open_('Field guide', null, [bar, body], 'wide'); draw(tab); }
  trends() {
    const g = this.g, w = g.w, H = w.story.hist, body = h('div.gbody'), keys = ['size', 'legs', 'neck', 'coat', 'snout', 'ears', 'webs', 'shade', 'horns', 'girth', 'eyes']; let pick = this.gk ?? 'legs'; const W = 640, Ht = 190, X = (i, n) => (i / Math.max(1, n - 1)) * W, path = (f, n) => H.map((r, i) => `${i ? 'L' : 'M'}${X(i, n).toFixed(1)} ${f(r).toFixed(1)}`).join('');
    const draw = () => { if (H.length < 3) { fill(body, h('p.lead', null, 'Let some time pass first. This page fills in after a minute.')); return; } const n = H.length, top = Math.max(20, ...H.map((r) => r.n + r.h)) * 1.1, y = (v) => Ht - (v / top) * (Ht - 14), a = H[0], z = H[n - 1], lo = Math.min(...H.map((r) => r[pick])), hi = Math.max(...H.map((r) => r[pick])), mid = (lo + hi) / 2, sp = Math.max(0.16, (hi - lo) * 1.3), gy = (v) => 110 - ((v - mid) / sp + 0.5) * 100, d = z[pick] - a[pick], last = g.log.filter((e) => e.icon === 'chart').slice(-3).reverse();
      const bands = []; for (let i = 0; i < n - 1; i++) { const s = w.calendarAt(H[i].t).si; const b = bands[bands.length - 1]; if (b && b.s === s) b.to = i + 1; else bands.push({ s, from: i, to: i + 1 }); } const band = (hh) => bands.map((b) => svg('rect', { x: X(b.from, n), y: 0, width: X(b.to, n) - X(b.from, n) + 0.5, height: hh, fill: ['#f3a9bf', '#8cc46a', '#e9964a', '#9cc4e6'][b.s], opacity: 0.16 }));
      fill(body, h('h4', null, `${z.n} grazers${z.h ? ` and ${z.h} hunters` : ''}`), svg('svg', { viewBox: `0 0 ${W} ${Ht}`, class: 'plot', role: 'img', 'aria-label': 'Numbers over time' }, band(Ht), svg('path', { d: path((r) => y(r.n), n) + `L${W} ${Ht}L0 ${Ht}Z`, fill: '#7fb35c', opacity: 0.35 }), svg('path', { d: path((r) => y(r.n), n), fill: 'none', stroke: '#5c9440', 'stroke-width': 3 }), svg('path', { d: path((r) => y(r.h), n), fill: 'none', stroke: '#c25b43', 'stroke-width': 3 })), h('p.small', null, 'Green is grazers, red is hunters. The bands are seasons.'),
        h('div.row.wrap', null, keys.map((k) => h('button.pill' + (k === pick ? '.on' : ''), { type: 'button', on: { click: () => { pick = this.gk = k; draw(); } } }, LABEL[k]))), h('h4', null, `${LABEL[pick]}: ${Math.abs(d) < 0.015 ? 'about the same as at the start' : `${d > 0 ? 'up' : 'down'} ${Math.round(Math.abs(d) * 100)} points since the start`}`), svg('svg', { viewBox: `0 0 ${W} 120`, class: 'plot', role: 'img', 'aria-label': LABEL[pick] + ' over time' }, band(120), svg('path', { d: `M0 ${gy(a[pick])}H${W}`, stroke: '#4a382e', opacity: 0.25, 'stroke-dasharray': '5 6', 'stroke-width': 2 }), svg('path', { d: path((r) => gy(r[pick]), n), fill: 'none', stroke: '#ef7d57', 'stroke-width': 3.5, 'stroke-linejoin': 'round' })),
        last.length ? [h('h4', null, 'What pushed it'), last.map((e) => h('p.why', null, h('b', null, e.text), ' ', e.sub))] : null, w.kinds.length > 1 ? [h('h4', null, `${w.kinds.length} kinds that no longer pair`), h('div.kin', null, w.kinds.slice(0, 6).map((k) => h('div.node', null, this.face(k[0], 60), h('small', null, k.length + ' living'))))] : null); }; this.open_('How the herd is changing', null, [body], 'wide'); draw(); }
  settings() { const g = this.g, S = g.set, range = (k, t) => h('label.set', null, h('span', null, t), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: S[k], on: { input: (e) => { S[k] = +e.target.value; g.sound.wake(); g.sound.set(S.sound, S.music); }, change: () => { g.sound.play('tap'); g.keep(); } } })), pick = (k, t, o, f) => { const r = h('div.seg', { role: 'group', 'aria-label': t }, o.map(([v, n]) => h('button', { type: 'button', class: S[k] === v ? 'on' : '', 'aria-pressed': S[k] === v, on: { click: () => { S[k] = v; r.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', o[i][0] === v); b.setAttribute('aria-pressed', o[i][0] === v); }); f?.(); g.keep(); } } }, n))); return h('div.set', null, h('span', null, t), r); };
    this.open_('Settings', null, [range('sound', 'Sounds'), range('music', 'Music'), pick('quality', 'Picture', [['auto', 'Auto'], ['low', 'Light'], ['medium', 'Medium'], ['high', 'Full']], () => g.pace.pick()), pick('names', 'Names', [['fav', 'Favorites'], ['all', 'Everyone'], ['none', 'None']]), pick('feed', 'News', [[undefined, 'Highlights'], ['all', 'Everything']]), pick('calm', 'Camera', [[false, 'Normal'], [true, 'Gentle']]), h('p.small', null, g.coarse ? 'Drag to move, pinch to zoom, twist to turn. Slide two fingers up or down to tilt. Hold an animal to pick it up. While a tool is out, two fingers move the island.' : 'Drag to move, scroll to zoom, drag with the right button to turn. Hold an animal to pick it up. Space pauses, 1 to 3 set the speed, N and B go through the herd, F follows, P takes a picture, H hides the buttons.')]); }

  // ------------------------------------------------------------ every frame
  refresh() { const g = this.g; this.el.speed.querySelectorAll('button').forEach((b) => { const on = +b.dataset.r === g.rate; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); if (this.cid) { const { c } = this.rec(); if (c) this.liveCard(c); } }
  tick(dt, now) {
    const g = this.g, S = g.stage, w = g.w; if (g.mode === 'title') return; this.t += dt; if (this.t > 0.25) { this.t = 0; this.count(true); if (this.cid) this.aside(); if (this.cid) { const { c, r } = this.rec(); if (!r) this.card(0); else if (c) this.liveCard(c); else if (this.live?.food) this.drawCard(); } }
    // names and marks over the world
    const want = new Map(); const put = (k, text, x, y, z, cls, id) => want.set(k, { text, x, y, z, cls, id }); const tag = (id, cls) => { const b = S.herd.all.get(id), c = w.byId.get(id); if (b && c && c.dying == null) { const H = b.rig.head; put(id, c.name, H[0], H[1] + 0.55 * b.sc, H[2], cls); } }; if (S.dist < 60 && !this.modal) { if (g.set.names === 'all' && S.dist < 26) for (const c of w.creatures) { const b = S.herd.all.get(c.id); if (b?.seen) tag(c.id, ''); } else if (g.set.names !== 'none') for (const id of g.fav) tag(id, 'fav'); if (S.hover && S.hover !== g.sel) tag(S.hover, 'hov'); if (g.sel) tag(g.sel, 'sel'); }
    const st = g.step; if (st && !this.modal) { if (st.look && !g.between) { const c = st.look(w, g.j.s); if (c && c.id !== g.sel) { const b = S.herd.all.get(c.id); if (b) { want.delete(c.id); put('aim', c.name, b.x, b.rig.head[1] + 0.8 * b.sc, b.z, 'aim', c.id); } } } if (st.id === 'meet' && !g.between) { let near = null, bd = 1e9; for (const c of w.creatures) { const d = hyp(c.x - S.focus.x, c.z - S.focus.z); if (d < bd) { bd = d; near = c; } } const b = near && S.herd.all.get(near.id); if (b) put('aim', 'Tap me', b.x, b.rig.head[1] + 0.8 * b.sc, b.z, 'aim', near.id); } if (st.map) for (const p of g.sights.pins) if (!w.seen?.[p.k]) put('pin' + p.k, '', p.x, p.y + 3, p.z, 'pin'); }
    for (const [k, e] of this.tags) if (!want.has(k)) { e.remove(); this.tags.delete(k); } for (const [k, q] of want) { let e = this.tags.get(k); if (!e) { e = h('button.tag', { type: 'button', tabIndex: -1, on: { click: () => { const id = e.aim; if (id) g.goTo(id); else if (e.pin) g.visit(e.pin[0], e.pin[1], 14); } } }); this.el.labels.append(e); this.tags.set(k, e); } e.aim = q.id ?? (typeof k === 'number' ? k : 0); e.pin = q.cls === 'pin' ? [q.x, q.z] : null; const cls = 'tag ' + q.cls; if (e.className !== cls) { e.className = cls; } if (e.dataset.t !== q.text) { e.dataset.t = q.text; q.cls === 'pin' ? fill(e, icon('spark', 24, true)) : (e.textContent = q.text); } let [x, y, d] = S.screen(q.x, q.y, q.z); if (q.cls === 'pin' || q.cls === 'aim') { const m = 46, off = d > 1 || x < m || x > S.w - m || y < 90 || y > S.h - 130; if (off) { let dx = x - S.w / 2, dy = y - S.h / 2; if (d > 1) { dx = -dx; dy = -dy; } const s = Math.min((S.w / 2 - m) / Math.max(1, Math.abs(dx)), (S.h / 2 - 135) / Math.max(1, Math.abs(dy))); x = S.w / 2 + dx * Math.min(1, s); y = S.h / 2 + dy * Math.min(1, s); } e.classList.toggle('edge', off); e.style.visibility = ''; } else {
        // The open card already names this animal. Keep the top controls clear.
        const underControls = this.small && k === this.cid && y < 126;
        e.style.visibility = d > 1 || underControls ? 'hidden' : '';
      }
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
    for (let i = this.pops.length - 1; i >= 0; i--) { const p = this.pops[i]; p.t += dt; const b = S.herd.all.get(p.id), x = b?.x ?? p.x, z = b?.z ?? p.z, y = (b ? b.rig.head[1] : 1) + 0.5 + p.t * 0.8, s = S.screen(x, y, z); if (p.t > 1.5) { p.e.remove(); this.pops.splice(i, 1); continue; } p.e.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px) translate(-50%, -50%) scale(${Math.min(1, p.t * 6) * (1 + 0.2 * Math.sin(p.t * 5))})`; p.e.style.opacity = s[2] > 1 ? 0 : clamp((1.5 - p.t) * 2.4); } void now;
  }
}
const bodies = {}; export function kitBody(id) { return (bodies[id] ??= express(founder(new Rng(5), KITS[id].base, {}, 0))); }
function kitName(p) { const c = p.magic === 'pearl' ? 'Pearl' : p.magic === 'ember' ? 'Ember dark' : hueName(p.hue); return `${c[0].toUpperCase() + c.slice(1)}, ${NAMES.coatMark[p.coatMark].toLowerCase()}, ${NAMES.ear[p.ear].toLowerCase()}`; }
void HUES; void css; void SEASON;
