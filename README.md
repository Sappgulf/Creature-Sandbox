# Creature Sandbox

Raise a family of creatures on a small island and see what they become.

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

Start a new **Open island** to get the wider coastline. Continue keeps your existing map. Pinch, scroll or press minus to pull back for a wider view.

- Choose **Aster** and **Briar** at the start or bring them in with **Invite**. Keep well-fed adult grazers from different families close together for a chance at mixed young. Look under **Family** to see their ancestry. Nearby parents can groom their young, and youngsters can follow Dad if Mom is away.
- **Plant** offers pumpkins that appeal to young grazers, ripe fruit for an immediate snack and reeds for shallow water.
- **Items** lets you place up to 96 things on an Open Island. Choose **Move**, tap the base, then tap the destination. **Remove** only affects items you placed.
  - **Home** includes a warm cottage, a bed for quicker naps, a woven rug, a fruit bowl and a ball. Zoom in over the cottage to lift the roof. Tap an existing bowl with **Fruit bowl** to refill it for grazers. Well-fed pets can chase the ball.
  - Use the two **Fence** directions to build a pen. Rails snap to a three-metre grid. Choose **Gate** and tap a rail's midpoint to open or close it. Leave an opening near food and beds so pets can reach them through a single gate.
  - **Garden** includes all eight original outdoor items, from cherry trees and lanterns to water lilies.
