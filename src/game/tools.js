// Your hands on the island. cost = hearts in the journey; free on an open island.
import { KITS } from '../sim/world.js';
import { HOME, GARDEN } from '../sim/items.js';
const items = {
  cottage: ['Cottage', 'house', 'Warm shelter for naps. Zoom in to see inside.'],
  bed: ['Pet bed', 'bed', 'Pets recover faster when they sleep here.'],
  rug: ['Rug', 'rug', 'A woven mat for a porch or picnic.'],
  bowl: ['Fruit bowl', 'bowl', 'Feeds grazers. Tap the bowl again to refill.'],
  trough: ['Trail trough', 'bowl', 'Holds three bowls of fruit for remote herds. Tap to refill.'],
  waterpan:['Water pan','wave','Drinking water for thirsty animals. Refill by tapping it again; a nearby rain barrel also supplies it.'],
  camp:['Camp post','flag','Create a named camp in Island care; tracks nearby stations, shelters and animals.'],
  trail:['Trail stone','raise','A stone path that helps animals walk faster; needs dry ground.'],
  ball: ['Ball', 'ball', 'Well-fed pets chase and nudge the ball.'],
  sunstone: ['Warming stone', 'warm', 'Gives nearby animals gentle warmth. Place on cold land.'],
  barrel: ['Rain barrel', 'rain', 'Collects real rain and slowly waters dry soil nearby.'],
  shade: ['Shade canopy', 'cool', 'A cool refuge from heat. Animals seek it when too hot.'],
  fence: ['Fence ↔', 'fence', 'Tap to snap a rail across the island grid.'],
  fenceZ: ['Fence ↕', 'fenceZ', 'Tap to snap a rail along the other axis.'],
  gate: ['Gate', 'gate', 'Tap a fence to open it. Tap again to close.'],
  blossom: ['Cherry tree', 'tree'], lantern: ['Lantern', 'star'], lupine: ['Lupines', 'flower'],
  shroom: ['Mushrooms', 'bush'], willow: ['Willow', 'tree'], rock: ['Boulder', 'raise'],
  lily: ['Water lilies', 'wave'], pine: ['Spruce', 'tree'], move: ['Move', 'hand'], remove: ['Remove', 'close']
};

export const TOOLS = [
  { id: 'hand', name: 'Hand', icon: 'hand', tip: 'Tap an animal to meet it. Hold and drag to carry it.' },
  { id: 'food', name: 'Plant', icon: 'bush', subs: [
    { id: 'bush', name: 'Berry bush', icon: 'bush', cost: 2, tip: 'Berries feed everyone.' },
    { id: 'tree', name: 'Fruit tree', icon: 'tree', cost: 3, tip: 'High fruit. Only the tall can reach it.' },
    { id: 'pumpkin', name: 'Pumpkins', icon: 'bush', tip: 'Filling ground crops. Young grazers love them.' },
    { id: 'fall', name: 'Fruit', icon: 'heart', tip: 'Drop ripe fruit for an immediate snack.' },
    { id: 'reed', name: 'Reeds', icon: 'wave', tip: 'Plant in shallow water for swimmers and waders.' },
    { id: 'root', name: 'Roots', icon: 'root', cost: 2, tip: 'Long snouts dig them up, even under snow.' },
    { id: 'pear', name: 'Prickly pear', icon: 'bush', tip: 'Heat-tolerant fruit favored by warm-climate grazers.' },
    { id: 'snowberry', name: 'Snowberry', icon: 'bush', tip: 'Berries that recover in colder, moist soil.' },
    { id: 'morel', name: 'Morels', icon: 'bush', tip: 'Forest mushrooms that thrive in damp soil. Long-snouted grazers seek them.' },
    {id:'lotus',name:'Lotus pods',icon:'wave',tip:'Rich aquatic seeds. Strong swimmers seek them in the delta.'},
    {id:'sunpetal',name:'Sunpetals',icon:'flower',tip:'Sweet meadow flower seeds. Young grazers favor them in warm, moist spring soil.'},
    { id: 'waterleaf', name: 'Waterleaf', icon: 'wave', tip: 'Floating leaves and fruit for strong swimmers. Plant in water.' }] },
  { id: 'items', name: 'Items', icon: 'house', subs: [...HOME, ...GARDEN, 'move', 'remove'].map(action => ({
    id: 'item', action, name: items[action][0], icon: items[action][1],
    page: HOME.includes(action) ? 'Home' : GARDEN.includes(action) ? 'Garden' : null,
    tip: items[action][2] ?? (action === 'move' ? 'Tap an item, then its new spot.' : action === 'remove' ? 'Tap the base of an item to remove it.' :
      action === 'lily' ? 'Tap shallow water to float a lily patch.' : 'Tap dry ground to place an item.')
  })) },
  { id: 'rain', name: 'Rain', icon: 'rain', cost: 3, r: 9, tip: 'Brings grass back and fills the bushes.' },
  { id: 'climate', name: 'Climate', icon: 'temp', view: 1, subs: [
    { id: 'warm', name: 'Warm it', icon: 'warm', cost: 2, r: 10, drag: 0.22, tip: 'Thin coats do well in warm places.' },
    { id: 'cool', name: 'Cool it', icon: 'cool', cost: 2, r: 10, drag: 0.22, tip: 'Cold places favor thick coats.' }] },
  { id: 'land', name: 'Land', icon: 'raise', subs: [
    { id: 'raise', name: 'Raise land', icon: 'raise', cost: 2, r: 4.2, drag: 0.16, tip: 'Make a bridge or a hill.' },
    { id: 'dig', name: 'Dig water', icon: 'dig', cost: 2, r: 4.2, drag: 0.16, tip: 'A channel keeps two groups apart.' },{id:'causeway',name:'Causeway',icon:'raise',r:2.7,tip:'Raise a real dry crossing in shallow water. Tap neighboring water to join two banks.'}] },
  { id: 'den', name: 'Shelter', icon: 'den', cost: 6, tip: 'Hunters cannot see inside, and sleepers stay warm.' },
  { id: 'spark', name: 'Spark', icon: 'spark', cost: 5, tip: 'Tap an animal. Its next young will change more than usual.' },
  { id: 'call', name: 'Call', icon: 'call', cost: 0, r: 26, tip: 'Everyone nearby comes to this spot.' },
  { id: 'arrive', name: 'Invite', icon: 'arrive', cost: 12, tip: 'Bring a new family ashore.', subs: Object.entries(KITS).map(([id, k]) => ({ id: 'arrive', kit: id, name: k.name, icon: id === 'hunter' ? 'fang' : 'paw', cost: 12, face: k.base, tip: { meadow: 'Sturdy grazers. They carry a hidden star coat.', stilt: 'Tall and slim. Some carry a glow.', frost: 'Woolly and low. At home in snow.', dune: 'Small, quick and big-eared. They like it hot.', reed: 'Web-footed swimmers from the marsh.', aster: 'Rose-colored grazers with tall ears and curled tails.', briar: 'Forest grazers with antlers and fan tails.', mossback: 'Low woodland foragers with long snouts. They seek roots and morels.', cliffhorn: 'Tall, woolly ridge grazers with spiral horns. They reach high fruit.', hunter: 'Meat eaters. The herd will change because of them.' }[id] })) },
];
export const byTool = Object.fromEntries(TOOLS.map((t) => [t.id, t]));
