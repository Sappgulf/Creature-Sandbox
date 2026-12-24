// All physical effect circles are measured from the running simulation's radius.
// Cached ink marks explain what a prop does without requiring a larger sprite
// or a moving filter. See SandboxProps methods for these actual force directions.
export const PROP_VISUALS = Object.freeze({
  bounce: { label: 'Bounce', field: 'out' },
  spring: { label: 'Boost', field: 'out' },
  spinner: { label: 'Spin', field: 'spin' },
  seesaw: { label: 'Seesaw', field: 'seesaw' },
  conveyor: { label: 'Belt', field: 'direction' },
  slope: { label: 'Slope', field: 'direction' },
  fan: { label: 'Fan', field: 'direction' },
  sticky: { label: 'Drag', field: 'drag' },
  gravity: { label: 'Pull', field: 'in' },
  button: { label: 'Food', field: 'food' },
  launch: { label: 'Launch', field: 'launch' }
});

const cache = new Map();
const P = 192,
  R = 94;
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function arrow(ctx, x0, y0, x1, y1) {
  const a = Math.atan2(y1 - y0, x1 - x0),
    h = 11;
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.5) * h, y1 - Math.sin(a - 0.5) * h);
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a + 0.5) * h, y1 - Math.sin(a + 0.5) * h);
}
function buildStamp(type) {
  const style = PROP_VISUALS[type] || { label: 'Prop', field: 'unknown' };
  const image = canvas(P, P),
    c = image.getContext('2d');
  c.translate(P / 2, P / 2);
  // A tuneable map-paper contrast, with no blur or gradient allocations.
  c.fillStyle = 'rgba(18,35,25,.19)';
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(231,239,198,.72)';
  c.lineWidth = 2.8;
  c.setLineDash([4, 5]);
  c.stroke();
  c.setLineDash([]);
  const outer = 'rgba(15,31,23,.86)',
    ink = 'rgba(237,240,195,.9)';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  switch (style.field) {
    case 'out':
    case 'in':
    case 'launch':
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          x = Math.cos(a),
          y = Math.sin(a);
        if (style.field === 'in') arrow(c, x * 80, y * 80, x * 51, y * 51);
        else if (style.field === 'launch') arrow(c, x * 52, y * 52, x * 80, y * 80 - 8);
        else arrow(c, x * 50, y * 50, x * 80, y * 80);
      }
      break;
    case 'direction':
      // Continuous and impulse-based props both move along the authored dir.
      for (const y of [-53, 53]) arrow(c, -43, y, 43, y);
      break;
    case 'spin':
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          b = a + Math.PI / 7;
        arrow(c, Math.cos(a) * 68, Math.sin(a) * 68, Math.cos(b) * 68, Math.sin(b) * 68);
      }
      break;
    case 'seesaw':
      arrow(c, -36, -42, -69, -69);
      arrow(c, 36, -42, 69, -69);
      break;
    case 'drag':
      for (const y of [-52, 52])
        for (const x of [-27, 0, 27]) {
          c.moveTo(x - 7, y - 9);
          c.lineTo(x + 7, y + 9);
        }
      break;
    case 'food':
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3,
          x = Math.cos(a) * 68,
          y = Math.sin(a) * 68;
        c.moveTo(x + 5, y);
        c.arc(x, y, 5, 0, Math.PI * 2);
      }
      break;
  }
  c.strokeStyle = outer;
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke();
  const badge = canvas(128, 26),
    b = badge.getContext('2d');
  const cooling = canvas(128, 26);
  for (const [target, label] of [
    [b, style.label],
    [cooling.getContext('2d'), style.label + ' · Wait']
  ]) {
    target.font = '600 17px system-ui,sans-serif';
    const w = Math.min(128, target.measureText(label).width + 15);
    target.fillStyle = '#132d24';
    target.strokeStyle = '#afbe9f';
    target.lineWidth = 1.2;
    target.beginPath();
    target.roundRect((128 - w) / 2, 1, w, 24, 5);
    target.fill();
    target.stroke();
    target.fillStyle = '#e7ecd6';
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    target.fillText(label, 64, 13);
  }
  return { image, badge, cooling, style };
}

export function drawPropField(ctx, prop) {
  const kind = PROP_VISUALS[prop.type] ? prop.type : 'unknown';
  if (!cache.has(kind)) cache.set(kind, buildStamp(kind));
  const { image, style } = cache.get(kind);
  const radius = Number(prop.radius) || 40;
  if (style.field === 'direction') {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(prop.dir || 0);
    ctx.drawImage(image, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  } else ctx.drawImage(image, prop.x - radius, prop.y - radius, radius * 2, radius * 2);
}

// Ink signs sit above loose resources, but below the actual animals. A
// Food Button cannot bury its own cooldown sign under the forage it drops.
export function drawPropBadge(ctx, prop, zoom) {
  const kind = PROP_VISUALS[prop.type] ? prop.type : 'unknown';
  const stamp = cache.get(kind);
  if (!stamp || zoom < 0.72) return;
  const { badge, cooling } = stamp;
  const radius = Number(prop.radius) || 40;
  const w = (128 / zoom) * 0.78,
    h = (26 / zoom) * 0.78;
  const activeCooldown = Number.isFinite(prop.cooldown) && prop.cooldown > 0;
  ctx.drawImage(activeCooldown ? cooling : badge, prop.x - w / 2, prop.y + radius * 0.7 - h / 2, w, h);
}
