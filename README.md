# Creature Sandbox

Raise a family of creatures across a living island and see what they become.

Play it at [austinmadeit.com/demos/creature-sandbox](https://austinmadeit.com/demos/creature-sandbox/).

- **The journey** starts with five animals and one small ask at a time, and opens a new tool with nearly every step.
- **Nine expeditions** are small worlds with one question each: get a herd through a drought, bring out a hidden gene, start a family across the water.
- **An open island** has every tool from the start and no goal.

## What is going on underneath

Every animal has two copies of 18 number genes and 5 trait genes, and passes one of each to its young. The genes build the body you see: leg length, neck, coat, ears, horns, pattern and color. The same numbers decide how fast it runs, how high it reaches, how warm it stays and how well it hides. Nothing picks winners. Animals eat, get cold, get caught and grow old, and the next generation comes from the ones that are left.

- `src/sim` is the world: land, weather, plants, animals, genes, expeditions and saves. It draws nothing, and the same seed always gives the same life.
- `src/art` grows the pictures: animals are sculpted from their genes and turned into meshes in a worker, and the plants, rocks and landmarks are built in code too.
- `src/render` draws it with Three.js: fur, grass, light, water, weather and small wildlife.
- `src/game` and `src/ui` are the journey, the tools and everything on screen. `src/audio` makes every sound and all the music as it plays.

There are no image, model or sound files. The one picture in the repository is the icon.

## Run it

```bash
npm install
npm run dev
npm test
npm run build
```

`tools/journey.mjs`, `tools/goals.mjs` and `tools/balance.mjs` play the game with no pictures and print how it went, which is how the pacing is set. `npm run build:twin` makes the picture-free copy of the simulation used by the twin habitats experiment on the project page.

## Find an animal

Tap the paw count to open **Your herd**. Urgent needs come first. Choose **Care** for animals that are hungry, weak, hot or cold. **Young** shows growing animals and **Favorites** shows those you starred. Pick a portrait to visit that animal, then choose **Follow** to keep it in view.

## Watch the herd

On an open island, young animals can answer each other’s play bows. They take breaks and stop when a partner needs care or gets picked up. Follow a youngster to see it spring and land. Moving animals can scatter butterflies, and swimmers leave widening rings on the water.

Well-fed adults on an open island can stop to greet each other. Shy ones prefer family. Tap an animal and open **Now** to see its temperament and who it is greeting. Pet either animal to interrupt the greeting.

## Find the small wildlife

Look for red squirrels among the meadow lupines and painted turtles by the marsh cattails. With **Hand** selected, tap one to add it to **Field guide → Sights**. Nearby animals may prick up their ears and look over. Expeditions leave discoveries off.

## Build a larger island

Start a new **Open island** to explore **Frontier**, the default 256 × 256 m map. Its five outer regions, from Glasspeak Ridge to Cedarreach Woods, have their own geography, food and landmarks. Visit them through the **Island Atlas**, or pan there directly. Frontier supports up to 180 animals and 240 placeable items. Choose Archipelago or Main island for the original 128 × 128 m maps. Continue keeps the map and herd you already have. Pinch, scroll or press minus to pull back for a wider view.

- Choose **Aster** and **Briar** at the start or bring them in with **Invite**. Keep well-fed adult grazers from different families close together for a chance at mixed young. Look under **Family** to see their ancestry. Nearby parents can groom their young, and youngsters can follow Dad if Mom is away.
- **Mossback** is a short-legged woodland forager that seeks roots and morels; **Cliffhorn** is a tall, woolly grazer with spiral horns and the reach to eat high fruit. Their individual inherited traits determine their abilities.
- **Plant** offers weather-sensitive morels, pumpkins that appeal to young grazers, ripe fruit for an immediate snack and reeds for shallow water.
- **Items** lets you place up to 240 things on Frontier, or 96 on the original maps. Choose **Move**, tap the base, then tap the destination. **Remove** only affects items you placed.
  - **Home** includes a warm cottage, a bed for quicker naps, a woven rug, a fruit bowl, a three-portion trail trough and a ball. Zoom in over the cottage to lift the roof. Tap a bowl or trough again with its matching tool to refill it for grazers. Well-fed pets can chase the ball.
  - Use the two **Fence** directions to build a pen. Rails snap to a three-metre grid. Choose **Gate** and tap a rail's midpoint to open or close it. Leave an opening near food and beds so pets can reach them through a single gate.
  - **Garden** includes all eight original outdoor items, from cherry trees and lanterns to water lilies.
  - **Frontier care** adds a named camp post, a refillable water pan and walking-speed trail stones. Nearby barrels and local rain can supply the pan. Open **Menu → Camps and trails** for live food, water, shelter and gate access, then visit a camp directly. Animals remember nearby water and choose safe walking routes rather than drinking from inaccessible deep water.
  - Use **Land → Causeway** on shallow water to raise a dry stepping route. Place several connected sections across a channel; it refuses deep sea. These are actual terrain edits, so creature navigation and the saved land agree.
- On Frontier, **Plant** adds sunpetals and aquatic lotus pods, with warm, damp meadow and shallow-water habitats. Youngsters may learn a real food source by following a parent's successful forage.
- Visit **Atlas → Routes** to watch adult family trails, remembered feeding areas and seasonal destinations. Movement reflects individual inherited coat, movement and feeding traits as well as real terrain and open gates. A planned trail is not a completed migration.
- In an animal's **Family** tab, compare inherited traits with a potential partner. The preview enumerates the parents' allele pairs before mutation; an individual offspring is never guaranteed. Rare Moonveil markings require two recessive copies. **Life** records actual birth, play, grooming, learned food, courtship, growth and parenting milestones.
- **Field journal** records five regional encounters under the appropriate season, weather and food conditions, plus successful family migration and drinking from a water pan. Watch the actual landmarks to collect them. Find Alpine pika in Glasspeak and river otters in the delta with the Hand tool.

Frontier's new seasonal routing, settlement care and rare coat pool intentionally do not change the guided journey, expeditions or the old 128 m layouts.

## Make time yours

On Frontier, tap the season dial (or **Menu → Island rhythm**) to see the real calendar, next season, young, expected babies, herd and recent births/losses. Choose **Balanced** (2:00 seasons / 0:48 days), **Quick seasons** (1:30 / 0:36) or **Long seasons** (3:00 / 1:00) at normal simulation speed. Changing this only affects future day/season progression; the current phase and historical dates remain where they were. Use **1×, 3× or 8×** to accelerate all life, and pause whenever you like. The calendar reports measured speed when a busy device cannot keep up.

Frontier adults live longer and have fewer litters, with genuine gestation and recovery between them. Parents and their children/siblings/grandparents do not pair; crowded herds slow courtship, and a sparse family can seek an unrelated mate farther away if the ground is reachable. Food, comfort, rest and health matter. Open **Your herd → Expecting** to find pregnant animals and see their due time and recovery on the animal card. Some hunters remain more active at night, while bigger eyes preserve more night vision.

## Find freshwater and watch the ecology

Frontier has natural seeps across its regions, including the old warm spring. They provide real, weather-influenced freshwater without a player water pan. Thirsty creatures can walk to an accessible seep or plan a dry route around a creek; flooding it or closing a fence can make it unavailable. Rain and wet forage also help meet water needs. **Island Atlas → Ecology** shows live regional counts, thirsty animals, ripe plants and freshwater sources, with blue water markers and direct visits. The old 128 m islands and guided rules are unchanged; existing Frontier saves retain their original animals, land and past calendar history.
