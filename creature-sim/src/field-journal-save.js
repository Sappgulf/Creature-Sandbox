import { createWatch } from './field-watch.js';

const creatureId = value => (Number.isSafeInteger(value) && value >= 0 ? value : null);

export function serializeFieldJournal({ root, focal, candidate, nextSupplyAt, action, notes }) {
  return {
    version: 1,
    root,
    focal,
    candidate,
    nextSupplyAt,
    notes: notes.slice(0, 16),
    site: action
      ? {
          kind: action.kind,
          x: action.x,
          y: action.y,
          time: action.time,
          subject: action.subject,
          startStress: action.startStress,
          feeders: Array.from(action.feeders),
          last: action.last
        }
      : null
  };
}

export function restoreFieldJournal(data, { time, width, height, token }) {
  if (data?.version !== 1 || !Number.isFinite(time)) return null;
  const site = data.site;
  const validSite =
    (site?.kind === 'food' || site?.kind === 'refuge') &&
    Number.isFinite(site.x) &&
    site.x >= 0 &&
    site.x <= width &&
    Number.isFinite(site.y) &&
    site.y >= 0 &&
    site.y <= height &&
    Number.isFinite(site.time) &&
    site.time >= 0 &&
    site.time <= time + 0.25;
  const action = validSite
    ? createWatch({
        kind: site.kind,
        x: site.x,
        y: site.y,
        time: Math.min(site.time, time),
        token,
        subject: creatureId(site.subject),
        startStress: Number.isFinite(site.startStress) ? Math.max(0, Math.min(100, site.startStress)) : null
      })
    : null;
  if (action?.kind === 'food' && Array.isArray(site.feeders)) {
    for (const id of site.feeders.slice(0, 64)) if (creatureId(id) !== null) action.feeders.add(id);
    action.last = action.feeders.has(site.last) ? site.last : null;
  }
  const root = creatureId(data.root);
  return {
    root,
    focal: root == null ? null : (creatureId(data.focal) ?? root),
    candidate: creatureId(data.candidate),
    nextSupplyAt: Number.isFinite(data.nextSupplyAt) ? Math.min(data.nextSupplyAt, time + 30) : -1,
    notes: Array.isArray(data.notes)
      ? data.notes
          .slice(0, 16)
          .filter(note => typeof note === 'string')
          .map(note => note.slice(0, 240))
      : [],
    action
  };
}
