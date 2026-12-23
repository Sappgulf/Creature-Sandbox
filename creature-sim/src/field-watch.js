// A field observation is local to the current habitat, not a saved objective.
// Seeing an animal eat nearby does not prove that it ate our planted food.
export const WATCH_SECONDS = 45;
export const MEAL_RADIUS = 110;
export const REFUGE_RADIUS = 100;

export function createWatch({ kind, x, y, time, subject = null, startStress = null, token = 0 }) {
  return { kind, x, y, time, subject, startStress, token, feeders: new Set(), last: null, spotlightUntil: 0 };
}

export function noteHungryVisit(site, animal, t) {
  if (
    !site ||
    site.kind !== 'food' ||
    !animal ||
    animal.id == null ||
    !Number.isFinite(t) ||
    t < site.time ||
    t > site.time + WATCH_SECONDS ||
    site.feeders.size >= 64 ||
    site.feeders.has(animal.id) ||
    !(Math.hypot(animal.x - site.x, animal.y - site.y) <= MEAL_RADIUS)
  )
    return false;
  site.feeders.add(animal.id);
  site.last = animal.id;
  return true;
}

export function watchSummary(site, t, focal = null) {
  const expired = t > site.time + WATCH_SECONDS,
    remaining = Math.max(0, Math.ceil(site.time + WATCH_SECONDS - t));
  if (site.kind === 'refuge') {
    const inRefuge = focal && Math.hypot(focal.x - site.x, focal.y - site.y) <= REFUGE_RADIUS;
    return {
      remaining,
      goalMet: false,
      detail: expired
        ? 'Watch ended. The temporary refuge has expired.'
        : focal
          ? '#' + site.subject + ' is ' + (inRefuge ? 'inside' : 'outside') + ' the refuge.'
          : 'The focal animal is no longer observed.'
    };
  }
  const n = site.feeders.size,
    goalMet = n >= 2;
  const detail = goalMet
    ? 'Two different animals spotted eating nearby.'
    : expired
      ? 'Watch ended with ' + n + ' of 2 visitors spotted.'
      : 'Spot two different hungry animals eating nearby · ' + n + ' of 2';
  return { remaining, goalMet, detail };
}

// A tiny survey pennant attached to the real location, not a fixed HUD panel.
// Dark rail, light fill and different badge shapes keep it legible without color.
export function drawFieldSite(ctx, site, { zoom, bounds, worldTime, nowMs }) {
  if (
    !site ||
    !bounds ||
    !(zoom > 0) ||
    site.x < bounds.x1 ||
    site.x > bounds.x2 ||
    site.y < bounds.y1 ||
    site.y > bounds.y2
  )
    return false;
  const active = worldTime <= site.time + WATCH_SECONDS,
    spotlight = site.spotlightUntil > nowMs;
  if (!active && !spotlight) return false;
  const food = site.kind === 'food';
  ctx.save();
  ctx.translate(site.x, site.y);
  if (spotlight) {
    ctx.lineWidth = 1.5 / zoom;
    ctx.strokeStyle = food ? '#f2dab0' : '#c6ece4';
    ctx.setLineDash([4 / zoom, 6 / zoom]);
    ctx.beginPath();
    ctx.arc(0, 0, food ? MEAL_RADIUS : REFUGE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.scale(1 / zoom, 1 / zoom);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -21);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#19312d';
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#f6edd1';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(16, -22);
  if (food) ctx.lineTo(12, -17);
  ctx.lineTo(16, -12);
  ctx.lineTo(0, -12);
  ctx.closePath();
  ctx.fillStyle = food ? '#e7bb72' : '#9cd5c7';
  ctx.fill();
  ctx.strokeStyle = '#19312d';
  ctx.lineWidth = 1.75;
  ctx.stroke();
  ctx.beginPath();
  if (food) {
    ctx.arc(6, -17, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#243a32';
    ctx.fill();
  } else {
    ctx.moveTo(3, -16);
    ctx.lineTo(7, -19);
    ctx.lineTo(11, -16);
    ctx.stroke();
  }
  ctx.restore();
  return true;
}
