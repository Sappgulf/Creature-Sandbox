# Working on Creature Sandbox

- Plain ES modules, Three.js and Vite. No framework, no TypeScript, no asset files: shapes, textures, sounds and music are made in code.
- `src/sim` must stay free of the DOM, of Three.js and of `Math.random`. Use `w.rng`. The tests and the twin habitats experiment depend on the same seed giving the same life.
- Run `npm test` after any change in `src/sim`, and `node tools/journey.mjs` and `node tools/goals.mjs` after a change to food, births, genes or tools. The journey should take about 10 to 20 minutes at normal speed.
- Aim for 60 frames a second with 100 animals on a laptop. `src/game/pace.js` picks picture settings for the device and steps down when frames run late. New things on the ground should be instanced and have a light version (`flora(1)`).
- Saves carry `v: 3` and live in local storage under `csb3:`. Saves from the first game are read once by `readOld` and never changed.
- Write what players read in short plain sentences.
- The copy on austinmadeit.com is made with `tools/to-site.sh /path/to/site`.
