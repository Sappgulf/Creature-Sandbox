import { eventSystem, GameEvents } from './event-system.js';
import { livingFamily, intervention, fieldSnapshot, traitLabel } from './field-biology.js';
import { createWatch, noteHungryVisit, watchSummary, WATCH_SECONDS } from './field-watch.js';
import { formatExpeditionTime } from './playable-scenarios.js';
import { pickRescueSubject } from './field-triage.js';
import { restoreFieldJournal, serializeFieldJournal } from './field-journal-save.js';

export function installFieldStation({
  world,
  gameState,
  camera,
  saveSystem,
  playableScenarios,
  moments,
  controlStrip,
  upgradeController,
  SimulationWorker
}) {
  const el = id => document.getElementById(id),
    dialog = el('field-notes'),
    subject = el('field-subject');
  const note = (id, v) => {
    const n = el(id);
    if (n.textContent !== v) n.textContent = v;
  };
  const all = () => world.creatures || [],
    live = id => (id == null ? null : all().find(c => c.id === id && c.alive !== false));
  const screen = c => ({
    x: (c.x - camera.x) * camera.zoom + innerWidth / 2,
    y: (c.y - camera.y) * camera.zoom + innerHeight / 2
  });
  const parents = new Map();
  const ancestry = { get: id => parents.get(id) ?? world.lineageTracker?.parents?.get(id) };
  let root = null,
    focal = null,
    candidate = null,
    lastT = -1,
    action = null,
    noteLog = [],
    panel = 'observe',
    lastFamilyCount = null;
  let nextSupplyAt = -1,
    currentRun = null,
    timer = null,
    request = 0,
    watchToken = 0,
    pendingJournal = null,
    actionLabel = '',
    suggested = null,
    scouted = null;
  const jobs = new Set(),
    genes = new Map();
  function record(s) {
    noteLog.unshift(s);
    noteLog.length = Math.min(16, noteLog.length);
  }
  function reset() {
    pendingJournal = null;
    suggested = null;
    scouted = null;
    nextSupplyAt = -1;
    parents.clear();
    genes.clear();
    root = null;
    focal = null;
    candidate = null;
    if (action && world.isWorker) world.worker.postMessage({ type: 'FIELD_WATCH', data: {} });
    action = null;
    noteLog = [];
    lastFamilyCount = null;
    gameState.fieldSite = null;
    watchToken++;
    cancel(false);
    el('field-table').replaceChildren();
    note('field-result', 'Your live world is not changed.');
  }
  function cancel(announce = true) {
    request++;
    for (const job of jobs) job();
    jobs.clear();
    el('field-cancel').hidden = true;
    el('field-compare').disabled = false;
    if (announce) note('field-result', 'Comparison cancelled. Your live world was not changed.');
  }
  function sendWatch(ack = null) {
    if (!world.isWorker) return;
    const site = action ? { kind: action.kind, x: action.x, y: action.y, time: action.time, token: action.token } : {};
    world.worker.postMessage({ type: 'FIELD_WATCH', data: { ...site, ...(ack == null ? {} : { ack }) } });
  }
  function startWatch(fields) {
    action = createWatch({ ...fields, time: world.t, token: ++watchToken });
    gameState.fieldSite = action;
    sendWatch();
  }
  function restore(data, habitat = world) {
    const time = Number(habitat.t ?? world.t);
    reset();
    currentRun = playableScenarios?.activeRun || null;
    lastT = time;
    const saved = restoreFieldJournal(data, {
      time,
      width: habitat.width ?? world.width,
      height: habitat.height ?? world.height,
      token: watchToken
    });
    if (saved) {
      ({ root, focal, candidate, nextSupplyAt, action } = saved);
      noteLog = saved.notes;
      gameState.fieldSite = action;
    }
    // Worker import is asynchronous. Wait for the reply queued behind it,
    // otherwise an old, in-flight clock could make us erase the new journal.
    if (world.isWorker) {
      pendingJournal = watchToken;
      sendWatch(pendingJournal);
    } else update();
  }
  if (world.isWorker)
    world.worker.addEventListener('message', ({ data }) => {
      if (pendingJournal == null || data?.type !== 'FIELD_WATCH_READY' || data.data?.ack !== pendingJournal) return;
      pendingJournal = null;
      lastT = world.t;
      update();
    });
  eventSystem.on(GameEvents.SCENARIO_STARTED, () => {
    reset();
    currentRun = playableScenarios?.activeRun || null;
    lastT = world.t;
  });
  const onMeal = data => {
    if (!action || !data?.hungry || (world.isWorker && data.token !== action.token)) return;
    if (!noteHungryVisit(action, data.creature, data.worldTime ?? world.t)) return;
    if (action.feeders.size <= 2)
      record(
        'Feeding watch: #' +
          data.creature.id +
          ' seen eating nearby' +
          (action.feeders.size === 2 ? '. Two different visitors observed.' : '.')
      );
  };
  eventSystem.on(world.isWorker ? 'field:meal' : GameEvents.CREATURE_EAT, onMeal);
  eventSystem.on(GameEvents.CREATURE_BORN, data => {
    const c = data?.creature;
    if (!c || data.parentId == null) return;
    parents.set(c.id, data.parentId);
    if (root != null && livingFamily([c], root, ancestry).length)
      record('New offspring: #' + c.id + ' was born to #' + data.parentId + '.');
  });
  function select(c) {
    if (!c) return;
    gameState.selectCreature(c.id);
    candidate = c.id;
  }
  function focusSubject(c) {
    if (!c) return;
    select(c);
    // A fast or paused inspection is still a completed player action.
    playableScenarios.recordGuidedStep('observe');
    camera.followMode = 'smooth-follow';
    camera.followTarget = c.id;
    camera.clearUserOverride();
    camera.focusOn(c.x, c.y);
  }
  function follow(c, explicit = true) {
    if (!c) return;
    if (explicit) focusSubject(c);
    else select(c);
    focal = c.id;
    camera.followMode = 'smooth-follow';
    camera.followTarget = c.id;
  }
  function baseSubject() {
    let c = live(gameState.selectedId) || live(candidate);
    if (c) return c;
    let best = Infinity;
    for (const animal of all()) {
      if (animal.alive === false) continue;
      const dist = Math.hypot(animal.x - camera.x, animal.y - camera.y);
      if (dist < best) {
        best = dist;
        c = animal;
      }
    }
    candidate = c?.id ?? null;
    return c;
  }
  function activate(kind, targetId = null) {
    const c = targetId == null ? live(gameState.selectedId) || baseSubject() : live(targetId);
    if (!c) return;
    if (world.t < nextSupplyAt) return;
    select(c);
    if (!intervention(world, c, kind)) return;
    scouted = null;
    if (kind === 'food') playableScenarios.recordGuidedStep('influence');
    nextSupplyAt = world.t + 30;
    startWatch({ kind, x: c.x, y: c.y, startStress: c.needs?.stress ?? 0, subject: c.id });
    record(kind === 'food' ? 'Planted 16 food near #' + c.id + '.' : 'Created a 45-second refuge near #' + c.id + '.');
    update();
  }
  function tab(name) {
    panel = name;
    for (const b of dialog.querySelectorAll('[data-field-tab]'))
      b.setAttribute('aria-pressed', String(b.dataset.fieldTab === name));
    for (const p of dialog.querySelectorAll('[data-field-page]')) p.hidden = p.dataset.fieldPage !== name;
    update();
  }
  function open() {
    if (!dialog.open) {
      dialog.showModal();
      tab(playableScenarios.getSnapshot()?.failure ? 'observe' : panel);
    }
  }
  el('field-notes-open').onclick = open;
  el('field-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (el('field-compare').disabled) cancel();
  });
  for (const b of dialog.querySelectorAll('[data-field-tab]')) b.onclick = () => tab(b.dataset.fieldTab);
  for (const b of dialog.querySelectorAll('[data-field-link]'))
    b.onclick = () => {
      dialog.close();
      el(b.dataset.fieldLink)?.click();
    };
  const activeTool = () => controlStrip?.tools?.mode || 'inspect';
  const toolPrompt = () => {
    const title = value => String(value || '').replace(/[_-]/g, ' ');
    switch (activeTool()) {
      case 'food':
        return 'Food brush · tap or drag to feed.';
      case 'spawn':
        if (gameState.geneEditorSpawnMode)
          return 'Custom genes · tap to place ' + (el('gene-spawn-count')?.value || '1') + '.';
        return 'Spawn ' + title(gameState.selectedCreatureType || 'herbivore') + ' · tap the habitat.';
      case 'prop': {
        const type = gameState.selectedPropType || 'prop';
        const heading = controlStrip?.tools?.getPropHeading?.(type);
        return 'Place ' + title(type) + (heading ? ' · aimed ' + heading.name + '.' : ' · tap or drag.');
      }
      case 'erase':
        return 'Remove · tap or drag over a creature or prop.';
      default:
        return '';
    }
  };
  subject.onclick = () => {
    if (activeTool() !== 'inspect') controlStrip?.activateInspectTool?.();
    else if (actionLabel === 'feed' || actionLabel === 'refuge') {
      activate(actionLabel === 'feed' ? 'food' : 'refuge', scouted?.id);
    } else if (actionLabel === 'scout' && suggested) {
      const animal = live(suggested.id);
      if (animal) {
        scouted = suggested;
        focusSubject(animal);
      }
    } else if (actionLabel === 'follow') pinFamily();
    else focusSubject(baseSubject());
    update();
  };
  el('field-feed').onclick = () => activate('food');
  el('field-refuge').onclick = () => activate('refuge');
  el('field-pace').onclick = () => {
    controlStrip?.setSpeed(gameState.fastForward === 4 ? 1 : 4);
    update();
  };
  el('field-finish').onclick = () => {
    dialog.close();
    upgradeController?.setPanelVisible(true, { focusResult: true });
  };
  function pinFamily() {
    const c = baseSubject();
    if (!c) return;
    root = c.id;
    follow(c);
    playableScenarios.recordGuidedStep('discover');
    lastFamilyCount = null;
    record('Following #' + c.id + ' and its descendants.');
    update();
  }
  el('field-pin').onclick = pinFamily;
  el('field-child').onclick = () => {
    const kids = livingFamily(all(), root, ancestry).filter(c => c.id !== root);
    if (kids.length) {
      const i = kids.findIndex(c => c.id === focal);
      follow(kids[(i + 1) % kids.length]);
      update();
    }
  };
  el('field-unpin').onclick = () => {
    root = null;
    focal = null;
    lastFamilyCount = null;
    camera.followMode = 'free';
    camera.followTarget = null;
    gameState.pinnedId = null;
    update();
  };
  // Observe committed, world-space placements, not pointerup. A pan, pinch,
  // minimap tap or cancelled tool gesture can also end on the canvas.
  eventSystem.on(GameEvents.FOOD_DROP, data => {
    if (!(data?.count > 0) || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
    if (
      action?.kind === 'food' &&
      world.t >= action.time &&
      world.t - action.time < 1 &&
      Math.hypot(data.x - action.x, data.y - action.y) < 40
    )
      return;
    startWatch({ kind: 'food', x: data.x, y: data.y, subject: gameState.selectedId });
  });
  el('field-revisit').onclick = () => {
    if (!action || gameState.fieldSite !== action) return;
    dialog.close();
    camera.followMode = 'free';
    camera.followTarget = null;
    camera.setUserOverride(true);
    if (document.body.classList.contains('reduced-motion')) camera.jumpTo(action.x, action.y);
    else camera.focusOn(action.x, action.y);
    action.spotlightUntil = performance.now() + 4500;
    update();
  };
  el('field-last-visitor').onclick = () => {
    const visitor = live(action?.last);
    if (!visitor) {
      update();
      return;
    }
    dialog.close();
    focusSubject(visitor);
    update();
  };
  function observation() {
    if (!action) return 'No intervention yet.';
    const expired = world.t - action.time > WATCH_SECONDS,
      c = live(action.subject);
    if (action.kind === 'refuge')
      return (
        'Refuge ' +
        (expired ? 'ended.' : 'active.') +
        ' #' +
        action.subject +
        ': stress at placement ' +
        Math.round(action.startStress) +
        (c ? ', now ' + Math.round(c.needs?.stress ?? 0) + '.' : '; no longer observed.') +
        ' Other conditions also affect stress.'
      );
    return (
      (expired ? 'Observation ended. ' : 'Food patch: ') +
      (action.feeders.size
        ? action.feeders.size +
          ' hungry animal' +
          (action.feeders.size === 1 ? '' : 's') +
          ' seen eating nearby. Last: #' +
          action.last +
          '.'
        : 'No hungry animal seen eating nearby yet.')
    );
  }
  function update() {
    if (pendingJournal != null || document.hidden || document.body.classList.contains('home-active')) return;
    const run = playableScenarios?.activeRun || null;
    if (world.t + 0.75 < lastT || (run !== currentRun && run) || (action && action !== gameState.fieldSite)) reset();
    currentRun = run;
    lastT = world.t;
    const herd = all();
    if (root != null || dialog.open) {
      for (const c of herd)
        if (c?.id != null) {
          parents.set(c.id, c.parentId ?? parents.get(c.id) ?? null);
          if (!genes.has(c.id))
            genes.set(c.id, {
              speed: Number(c.genes?.speed?.value ?? c.genes?.speed),
              sense: Number(c.genes?.sense?.value ?? c.genes?.sense)
            });
        }
    }
    const c = baseSubject(),
      selected = live(gameState.selectedId),
      activeFamily = root == null ? [] : livingFamily(herd, root, ancestry);
    if (root != null && activeFamily.length && !live(focal)) {
      // A family remains in the field journal after dismissal, but a
      // later worker update or descendant birth must not reopen the card.
      if (gameState.selectedId === focal || camera.followTarget === focal) follow(activeFamily[0], false);
      else focal = activeFamily[0].id;
      record('The family continues through #' + focal + '.');
    }
    if (root != null && lastFamilyCount > 0 && !activeFamily.length) {
      record('No living descendants remain in the followed family.');
      camera.followMode = 'free';
      camera.followTarget = null;
    }
    lastFamilyCount = root == null ? null : activeFamily.length;
    const latest = playableScenarios.getSnapshot();
    const snapshot = latest.active ? latest : latest.failure || latest;
    const scenario = snapshot.scenario;
    const guide = !!document.body.classList.contains('expedition-entry');
    document.body.classList.toggle('field-run-visible', !!scenario);
    const alive = herd.reduce((n, animal) => n + (animal && animal.alive !== false ? 1 : 0), 0);
    const complete = snapshot.state === 'complete' && !!scenario;
    const failed = snapshot.state === 'failed' && !!scenario;
    const ended = complete || failed;
    const clock = formatExpeditionTime(snapshot.elapsed);
    const goalTime = formatExpeditionTime(snapshot.targetSeconds);
    const waitingOnGoals = !ended && !!scenario && snapshot.elapsed >= snapshot.targetSeconds;
    const blockers = (snapshot.requirements || []).filter(r => !r.met);
    const runClock = complete
      ? 'Complete · ' + clock
      : failed
        ? 'Ended · ' + clock
        : waitingOnGoals
          ? 'Goals still open · ' + clock
          : clock + ' / ' + goalTime;
    note(
      'field-kicker',
      scenario ? scenario.name.toUpperCase() + ' · ' + runClock : 'LIVING HABITAT / ' + alive + ' animals'
    );
    const editing = activeTool() !== 'inspect' && !gameState.godModeActive;
    const steps = snapshot.guidedSteps || [];
    const guided = scenario?.guidedLoop && !ended;
    const supplyReady = world.t >= nextSupplyAt;
    const guidedDone = !guided || ['observe', 'influence', 'discover'].every(step => steps.includes(step));
    const useTriage = scenario && !ended && !editing && guidedDone && supplyReady;
    suggested = useTriage ? pickRescueSubject(snapshot.metrics, scenario, herd) : null;
    if (!useTriage || !live(scouted?.id) || selected?.id !== scouted?.id) scouted = null;
    actionLabel = editing
      ? 'done'
      : guided && steps.includes('observe') && !steps.includes('influence') && supplyReady
        ? 'feed'
        : guided && steps.includes('influence') && !steps.includes('discover')
          ? 'follow'
          : scouted
            ? scouted.kind === 'food'
              ? 'feed'
              : 'refuge'
            : suggested
              ? 'scout'
              : 'inspect';
    document.body.classList.toggle('field-tool-armed', editing && !gameState.watchModeEnabled);
    note(
      'field-prompt',
      editing
        ? toolPrompt()
        : complete
          ? `${snapshot.result?.medal || 'Expedition'} finish. Open notes for the result.`
          : failed
            ? `${snapshot.metrics.alive} alive at collapse. Open notes for reason and retry.`
            : waitingOnGoals && blockers[0]
              ? `${blockers[0].label}: ${blockers[0].value}. Open notes for goals.`
              : actionLabel === 'feed'
                ? 'Plant a patch near the animal you inspected.'
                : actionLabel === 'refuge'
                  ? 'Place a temporary refuge beside this animal.'
                  : actionLabel === 'scout'
                    ? suggested.kind === 'refuge'
                      ? 'Stress is rising. Scout a stressed animal.'
                      : 'Grazers need food here, not across the map.'
                    : actionLabel === 'follow'
                      ? 'Follow a family to spot its offspring.'
                      : !selected
                        ? 'Inspect a creature to meet the herd.'
                        : action
                          ? observation()
                          : root != null
                            ? 'Following family #' + root + '. Open notes to compare futures.'
                            : '#' + selected.id + ' · ' + traitLabel(selected) + '. Open notes to help or follow.'
    );
    subject.hidden =
      dialog.open ||
      gameState.watchModeEnabled ||
      (!editing && (!(guide || scenario) || !c || failed || (actionLabel === 'inspect' && !!selected)));
    const name =
      actionLabel === 'done'
        ? 'Done'
        : actionLabel === 'feed'
          ? 'Plant food'
          : actionLabel === 'refuge'
            ? 'Place refuge'
            : actionLabel === 'scout'
              ? 'Scout #' + suggested?.id
              : actionLabel === 'follow'
                ? 'Follow family'
                : 'Inspect #' + c?.id;
    subject.setAttribute(
      'aria-label',
      editing
        ? 'Finish using tool and return to Inspect'
        : actionLabel === 'inspect'
          ? 'Inspect highlighted animal'
          : name
    );
    if (!subject.hidden) note('field-subject', name);
    const marker = el('field-target-mark');
    marker.hidden = subject.hidden || actionLabel !== 'inspect';
    if (!marker.hidden) {
      const pt = screen(c);
      marker.hidden = pt.x < 12 || pt.x > innerWidth - 12 || pt.y < 58 || pt.y > innerHeight - 70;
      marker.style.left = pt.x + 'px';
      marker.style.top = pt.y + 'px';
    }
    if (!dialog.open) return;
    if (panel === 'family') {
      note(
        'field-family-info',
        root == null
          ? c
            ? 'Selected #' + c.id + ' · ' + traitLabel(c) + '. Follow to keep this animal and its descendants in view.'
            : 'No living animal is selected.'
          : 'Family #' +
              root +
              ' · ' +
              activeFamily.length +
              ' living. ' +
              (live(focal)
                ? 'Watching #' + focal + ' · ' + traitLabel(live(focal)) + '.'
                : 'No living descendant in this habitat.')
      );
      const rows = activeFamily.slice(0, 16).map(a => {
        const g = genes.get(a.id) || {},
          parent = genes.get(a.parentId);
        const v = n => (Number.isFinite(n) ? n.toFixed(1) : 'unknown');
        const arc = a.id === root ? 'Focal animal #' + a.id : 'Parent #' + a.parentId + ' → offspring #' + a.id;
        return (
          arc +
          ' · ' +
          traitLabel(a) +
          ' · Speed gene ' +
          (parent ? v(parent.speed) + ' → ' : '') +
          v(g.speed) +
          ' · Sensing gene ' +
          (parent ? v(parent.sense) + ' → ' : '') +
          v(g.sense)
        );
      });
      if (activeFamily.length > 16)
        rows.push(
          'Another ' + (activeFamily.length - 16) + ' living relatives. Open the family album for the full tree.'
        );
      const tree = el('field-tree'),
        key = rows.join('|');
      if (tree.dataset.signature !== key) {
        tree.dataset.signature = key;
        tree.replaceChildren(
          ...rows.map(s => {
            const li = document.createElement('li');
            li.textContent = s;
            return li;
          })
        );
      }
      el('field-child').disabled = !activeFamily.some(a => a.id !== root);
      el('field-unpin').disabled = root == null;
      el('field-pin').disabled = !c || root === c.id;
    }
    if (panel === 'observe') {
      el('field-expedition').hidden = !scenario;
      if (scenario) {
        el('field-pace').hidden = ended || !controlStrip || !!controlStrip.mobilePrefs?.batterySaver;
        el('field-finish').hidden = !ended;
        note('field-finish', failed ? 'See outcome & retry' : 'See result');
        note('field-pace', gameState.fastForward === 4 ? 'Return to 1×' : 'Watch at 4×');
        note('field-goals', scenario.objective);
        note(
          'field-progress',
          complete
            ? `Recorded at ${clock} · ${snapshot.metrics.alive} animals alive · ${snapshot.result?.medal || 'Finished'}`
            : failed
              ? `Ended at ${clock}. ${snapshot.reason}`
              : `${runClock} simulated · ${alive} alive · ${gameState.paused ? 'Paused' : gameState.fastForward + '× pace'}`
        );
        const guidance =
          blockers.find(r => r.label === 'Stress') || blockers.find(r => r.label !== 'Time') || blockers[0];
        el('field-guidance').hidden = ended || !guidance?.hint;
        note('field-guidance', guidance?.hint || '');
        const goalList = el('field-goal-list'),
          readings = snapshot.requirements || [];
        const key = JSON.stringify(readings);
        if (goalList.dataset.signature !== key) {
          goalList.dataset.signature = key;
          goalList.replaceChildren(
            ...readings.map(r => {
              const li = document.createElement('li');
              li.dataset.met = String(r.met);
              li.textContent = `${r.met ? 'Met' : 'Open'} · ${r.label}: ${r.value}`;
              return li;
            })
          );
        }
      }
      const wait = Math.max(0, Math.ceil(nextSupplyAt - world.t));
      el('field-feed').disabled = el('field-refuge').disabled = wait > 0 || !c;
      note(
        'field-kit',
        wait
          ? 'Rescue kit replenishes in ' + wait + ' simulated seconds.'
          : 'One rescue supply: feed hungry animals or give a stressed herd shelter. Refills in 30 simulated seconds.'
      );
      note('field-observation', observation());
      const site = el('field-site');
      site.hidden = !action;
      if (action) {
        const summary = watchSummary(action, world.t, live(action.subject));
        site.dataset.kind = action.kind;
        note('field-site-title', action.kind === 'food' ? 'Feeding visitors' : 'Refuge watch');
        note('field-site-clock', summary.remaining ? summary.remaining + ' sim s' : 'Ended');
        note('field-trail', summary.detail);
        const visitor = live(action.last);
        el('field-last-visitor').hidden = !visitor;
        if (visitor) note('field-last-visitor', 'See visitor #' + visitor.id);
      }
      const items = [...noteLog, ...(moments?.moments || []).slice(0, 5).map(m => m.text)].slice(0, 6);
      const list = el('field-events'),
        key = items.join('|');
      if (list.dataset.signature !== key) {
        list.dataset.signature = key;
        list.replaceChildren(
          ...(items.length ? items : ['No field events yet.']).map(s => {
            const li = document.createElement('li');
            li.textContent = s;
            return li;
          })
        );
      }
    }
  }
  function exchange(worker, payload, expected, disposable) {
    return new Promise((resolve, reject) => {
      let done = false;
      function finish(err, data) {
        if (done) return;
        done = true;
        clearTimeout(guard);
        jobs.delete(abort);
        worker.removeEventListener('message', read);
        worker.removeEventListener('error', fail);
        if (disposable) worker.terminate();
        if (err) reject(err);
        else resolve(data);
      }
      function abort() {
        finish(new Error('Cancelled'));
      }
      function fail() {
        finish(new Error('The simulation worker was interrupted.'));
      }
      function read(e) {
        if (e.data?.type === expected) finish(null, e.data.data);
        else if (e.data?.type === 'ERROR') finish(new Error(e.data.data?.message || 'Worker error'));
      }
      const guard = setTimeout(() => finish(new Error('This habitat took too long to forecast.')), 90000);
      jobs.add(abort);
      worker.addEventListener('message', read);
      worker.addEventListener('error', fail);
      worker.postMessage(payload);
    });
  }
  el('field-cancel').onclick = () => cancel();
  el('field-compare').onclick = async () => {
    const token = ++request,
      treatment = el('field-treatment').value,
      duration = Number(el('field-duration').value) === 180 ? 180 : 45,
      c = baseSubject(),
      target = c ? { x: c.x, y: c.y } : { x: world.width / 2, y: world.height / 2 };
    el('field-compare').disabled = true;
    el('field-cancel').hidden = false;
    el('field-table').replaceChildren();
    note('field-result', 'Capturing the habitat…');
    try {
      const snapshot = world.isWorker
        ? await exchange(world.worker, { type: 'FIELD_CAPTURE' }, 'FIELD_CAPTURED', false)
        : fieldSnapshot(world, saveSystem);
      if (token !== request) return;
      const seed = String(snapshot.state.biomeSeed) + ':' + Number(snapshot.state.t).toFixed(4);
      const branch = type =>
        exchange(
          new SimulationWorker(),
          { type: 'FIELD_FUTURE', data: { snapshot, seed, treatment: type, target, duration } },
          'FIELD_RESULT',
          true
        );
      // Sequential workers deliberately bound peak RAM and CPU on phones.
      note('field-result', 'Observing the unchanged habitat…');
      const control = await branch('none');
      if (token !== request) return;
      note('field-result', 'Observing the second habitat…');
      const changed = await branch(treatment);
      if (token !== request) return;
      const table = document.createElement('table'),
        head = table.createTHead().insertRow();
      for (const s of [
        'After ' + duration + ' s',
        'Control',
        treatment === 'none'
          ? 'Repeat'
          : treatment === 'food'
            ? 'Food patch'
            : treatment === 'winter'
              ? 'Winter'
              : 'Refuge'
      ]) {
        const th = document.createElement('th');
        th.textContent = s;
        head.append(th);
      }
      for (const [key, name] of Object.entries({
        foodAdded: 'Food planted at start',
        refugesAdded: 'Refuges placed at start',
        population: 'Living animals',
        offspring: 'New offspring',
        losses: 'Deaths',
        food: 'Food remaining',
        stress: 'Mean stress',
        meanSpeed: 'Mean speed gene',
        meanSense: 'Mean sensing gene',
        startingSeason: 'Season at start'
      })) {
        const row = table.insertRow();
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = name;
        row.append(th);
        row.insertCell().textContent = control[key];
        row.insertCell().textContent = changed[key];
      }
      el('field-table').replaceChildren(table);
      note(
        'field-result',
        'Both started with ' + control.initial + ' animals. One matched pair, not a guarantee about every habitat.'
      );
    } catch (e) {
      if (token === request) note('field-result', 'Comparison unavailable: ' + e.message);
    } finally {
      if (token === request) {
        el('field-compare').disabled = false;
        el('field-cancel').hidden = true;
      }
    }
  };
  // No simulation ticks, work in background tabs or raw pointermove listeners.
  const shelves = [...document.querySelectorAll('#station-shelves>.menu-section')];
  const nav = [...document.querySelectorAll('[data-station-section]')],
    menu = el('station-shelves');
  function chooseShelf(i) {
    nav.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  }
  nav.forEach(
    (b, i) =>
      (b.onclick = () => {
        const n = shelves[i];
        if (!n) return;
        menu.scrollLeft = n.offsetLeft - shelves[0].offsetLeft;
        chooseShelf(i);
      })
  );
  const seen = new IntersectionObserver(
    items => {
      for (const e of items) if (e.intersectionRatio > 0.65) chooseShelf(shelves.indexOf(e.target));
    },
    { root: menu, threshold: [0.65] }
  );
  shelves.forEach(n => seen.observe(n));
  function schedule() {
    clearInterval(timer);
    timer = null;
    if (!document.hidden) timer = setInterval(update, 500);
  }
  schedule();
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pagehide', () => {
    clearInterval(timer);
    cancel(false);
  });
  window.addEventListener('pageshow', schedule);
  el('field-notes-open').addEventListener('click', update);
  return {
    reset,
    restore,
    serialize: () => serializeFieldJournal({ root, focal, candidate, nextSupplyAt, action, notes: noteLog })
  };
}
