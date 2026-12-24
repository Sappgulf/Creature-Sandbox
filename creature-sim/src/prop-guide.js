import { SANDBOX_PROP_TYPES } from './sandbox-props.js';

export const PROP_GROUPS = [
  ['all', 'All'],
  ['feed', 'Feed'],
  ['guide', 'Guide'],
  ['play', 'Play']
];

export const PROP_HEADINGS = [
  { name: 'east', glyph: '→', radians: 0 },
  { name: 'south', glyph: '↓', radians: Math.PI / 2 },
  { name: 'west', glyph: '←', radians: Math.PI },
  { name: 'north', glyph: '↑', radians: -Math.PI / 2 }
];

const GUIDE = {
  button: { group: 'feed', tip: 'Drops up to 12 pieces of forage when an animal steps close.' },
  conveyor: { group: 'guide', tip: 'Carries nearby animals steadily in its arrow direction.', effect: 'carried', toward: 'along its belt' },
  slope: { group: 'guide', tip: 'Gives animals a short shove along its arrow.', effect: 'pushed', toward: 'along its arrow' },
  fan: { group: 'guide', tip: 'Pushes animals along its arrow while they are nearby.', effect: 'blew', toward: 'along its arrow' },
  sticky: { group: 'guide', tip: 'Slows walking and softens shoves inside its circle.', effect: 'slowed' },
  gravity: { group: 'guide', tip: 'Draws nearby animals towards the middle.', effect: 'pulled', toward: 'inward' },
  bounce: { group: 'play', tip: 'Bounces an animal outward from the middle.', effect: 'bounced' },
  spring: { group: 'play', tip: 'Gives a stronger outward boost than a Bounce Pad.', effect: 'boosted' },
  spinner: { group: 'play', tip: 'Swings an animal sideways around its middle.', effect: 'spun' },
  seesaw: { group: 'play', tip: 'Tips an animal off the left or right side.', effect: 'tipped' },
  launch: { group: 'play', tip: 'Throws an animal outward, biased towards the north.', effect: 'launched' }
};

export const getPropGuide = type => GUIDE[type] || GUIDE.bounce;

export function describePropImpact(data) {
  const name = SANDBOX_PROP_TYPES[data?.type]?.label || 'Prop';
  const creature = Number.isInteger(data?.creatureId) ? 'creature #' + data.creatureId : 'an animal';
  if (data?.type === 'button') {
    return Number.isInteger(data.foodAdded) && data.foodAdded > 0
      ? name + ' dropped ' + data.foodAdded + ' pieces of forage when pressed by ' + creature + '.'
      : name + ' activated beside ' + creature + '.';
  }
  const effect = GUIDE[data?.type];
  return name + ' ' + (effect?.effect || 'affected') + ' ' + creature + (effect?.toward ? ' ' + effect.toward : '') + '.';
}
