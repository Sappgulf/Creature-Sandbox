// Everything the game says about what happened, and why.
import { NAMES, WORDS } from '../sim/story.js';
import { KITS, SEASON } from '../sim/world.js';
export const seasons = (t) => { const n = Math.floor(t / SEASON); return n < 1 ? 'less than a season' : n === 1 ? '1 season' : n + ' seasons'; };
export const list = (a) => (a.length < 2 ? a[0] ?? '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const DIED = { hunger: 'starved. There was not enough food nearby.', cold: 'froze. That coat was too thin for the cold.', heat: 'died in the heat. A thick coat is hard to carry in the dunes.', age: 'died of old age.' };
const WHY = { tree: 'Those who reached the high fruit ate better and had more young.', root: 'Those who could dig up roots ate better and had more young.', reed: 'Those who waded out for reeds ate better and had more young.', fled: 'Those who got away from hunters had the next young.', hunger: 'The others starved first when food ran low.', cold: 'The others froze first.', heat: 'The others could not take the heat.', hunted: 'The others were caught more often.', chance: 'Nothing pushed it. A few parents had many young, and that is chance.' };
/** One line for the feed: { icon, text, sub, id, big } or null when it is not worth saying. */
export function say(e, w, fav) {
  const n = (id) => w.byId.get(id)?.name ?? w.tree.get(id)?.name ?? 'Someone', star = (id) => fav.has(id);
  switch (e.type) {
    case 'arrive': return { icon: e.kit === 'hunter' ? 'fang' : 'arrive', text: e.kit === 'hunter' ? `A pack of ${e.n} hunters came ashore.` : `The ${KITS[e.kit].name.toLowerCase()} came ashore, ${e.n} of them.`, id: e.id, big: true };
    case 'birth': return { icon: 'heart', text: `${n(e.id)} had ${list(e.kids.map(n))}.`, sub: star(e.id) || star(e.dad) ? `${n(e.dad)} is the father.` : '', id: e.kids[0], quiet: !(star(e.id) || star(e.dad)) && w.creatures.length > 24 };
    case 'death': return { icon: 'flower', text: e.cause === 'hunted' ? `${e.name} was caught by ${e.by ? n(e.by) : 'a hunter'}.` : `${e.name} ${DIED[e.cause] ?? 'died.'}`, at: [e.x, e.z], rec: e.id, quiet: !star(e.id) && (e.cause === 'age' || w.creatures.length > 30) };
    case 'first': return { icon: 'spark', text: `${n(e.id)} is the first here with ${NAMES[e.gene][e.value].toLowerCase()}.`, sub: e.fresh ? 'It is a brand new change that neither parent had.' : e.hidden ? 'Both parents carried it without showing it.' : 'One parent passed it on.', id: e.id, big: true };
    case 'trend': return { icon: 'chart', text: e.gene === 'hue' ? 'The herd is slowly changing color.' : `The herd is getting ${WORDS[e.gene][e.up ? 0 : 1]}.`, sub: WHY[e.why.kind], big: true };
    case 'fought': return { icon: 'shield', text: `${n(e.id)} fought off ${n(e.foe)}.`, id: e.id, quiet: !star(e.id) };
    case 'escape': return star(e.id) ? { icon: 'bolt', text: `${n(e.id)} outran ${n(e.foe)}.`, id: e.id } : null;
    case 'pair': return star(e.id) || star(e.dad) ? { icon: 'heart', text: `${n(e.id)} and ${n(e.dad)} are expecting.`, id: e.id } : null;
    case 'flee': return star(e.id) ? { icon: 'bolt', text: `${n(e.id)} is running from ${n(e.foe)}!`, id: e.id } : null;
  } return null;
}
export const MOOD = (c) => (c.dying != null ? 'At rest' : c.why ? c.why[0].toUpperCase() + c.why.slice(1) : { nuzzle: 'Nuzzling', birth: 'Having young', held: 'In your hand', alert: 'Watching for danger', play: 'Playing' }[c.act] ?? 'Taking it easy');

// Same warning levels as the animal card. Keep the most urgent cases at the top.
export function care(c) {
  const needs = [];
  if (c.energy < 0.4) needs.push(c.energy < 0.15 ? 'Starving' : 'Hungry');
  if ((c.thirst??0)>.58)needs.push('Thirsty');
  if (c.hp < 0.4) needs.push('Weak');
  if (c.cold > 0.1) needs.push(c.cold > 0.45 ? 'Freezing' : 'Chilly');
  if (c.hot > 0.1) needs.push(c.hot > 0.45 ? 'Too hot' : 'Warm');
  const urgent = c.energy < 0.15 || c.hp < 0.4 || c.cold > 0.45 || c.hot > 0.45;
  return { rank: urgent ? 2 : needs.length ? 1 : 0, text: needs.join(' · ') };
}

// These describe the expressed genes, including both parents' contributions.
export function temperament(p) {
  const nerve = p.nerve < 0.4 ? 'Shy' : p.nerve >= 0.55 ? 'Bold' : 'Steady';
  const social = p.social < 0.55 ? 'independent' : p.social >= 0.68 ? 'outgoing' : 'easygoing';
  return nerve + ' and ' + social;
}
