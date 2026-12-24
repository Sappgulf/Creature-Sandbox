// Rendering-only contact phase, shared by native and worker creature paths.
// Snapshot objects are replaced by the worker; IDs remain stable within a
// habitat, so the renderer owns this small, bounded history.
export class CreatureMotionClock {
  constructor() {
    this.poses = new Map();
    this.lastSweep = 0;
  }

  begin(world, time) {
    if (this.world !== world || time < this.time) {
      this.poses.clear();
      this.lastSweep = time;
    }
    this.world = world;
    this.time = time;
    if (time - this.lastSweep > 3) {
      for (const [id, pose] of this.poses) if (time - pose.time > 3) this.poses.delete(id);
      this.lastSweep = time;
    }
  }

  sample(creature, reducedMotion = false) {
    const time = this.time;
    const state = creature.animation?.state || creature.state || 'idle';
    const gait = state === 'walking' || state === 'running';
    const dir = Number.isFinite(creature.dir) ? creature.dir : 0;
    const side = Math.cos(dir);
    const size = Math.max(1, Number(creature.size) || 5);
    let pose = this.poses.get(creature.id);
    if (!pose) {
      pose = {
        time,
        x: creature.x,
        y: creature.y,
        phase: ((creature.id || 0) * 0.6180339) % 1,
        group: gait ? 'gait' : state,
        facing: side < 0 ? -1 : 1,
        state,
        frameFor: creaturePoseFrame
      };
      this.poses.set(creature.id, pose);
    }
    const dt = time - pose.time;
    const group = gait ? 'gait' : state;
    if (pose.group !== group) {
      pose.phase = gait || state === 'idle' ? ((creature.id || 0) * 0.6180339) % 1 : 0;
      pose.group = group;
    } else if (dt > 0 && dt < 1) {
      if (gait) {
        // One stride represents actual distance, not global wall-clock phase.
        // Ignore teleports; they are not dozens of implausible steps.
        const dx = creature.x - pose.x,
          dy = creature.y - pose.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 90) pose.phase += distance / Math.max(9, (size + 3) * 2.25);
      } else {
        pose.phase += Math.min(dt, 0.4) * (state === 'eating' ? 1.7 : state === 'sleeping' ? 0.65 : 0.5);
      }
      pose.phase %= 1;
    }
    // Near vertical, keep the previous side to prevent rapid mirror flicker.
    if (side > 0.16) pose.facing = 1;
    else if (side < -0.16) pose.facing = -1;
    pose.time = time;
    pose.x = creature.x;
    pose.y = creature.y;
    pose.state = state;
    pose.reducedMotion = reducedMotion;
    return pose;
  }
}

// Asset loader supplies disjoint authored clips, not the full sheet.
export function creaturePoseFrame(sprite, motion = this) {
  if (!motion) return null;
  const clip = sprite.animations?.[motion.state] || sprite.animations?.idle;
  if (!clip) return null;
  const count = Math.max(1, clip.count),
    start = clip.start || 0;
  if (motion.reducedMotion) return start;
  if (clip.pingPong && count > 1) {
    const length = count * 2 - 2;
    const step = Math.min(length - 1, Math.floor(motion.phase * length));
    return start + (step < count ? step : length - step);
  }
  return start + Math.min(count - 1, Math.floor(motion.phase * count));
}
