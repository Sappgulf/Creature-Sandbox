# Living Field Station

Start **Rescue the herd** for the short introductory expedition, **Outlast the drought** for resource pressure, or **Follow a family** for the long generational objective. **New Sandbox** retains free play, all eighteen existing scenarios, settings, tools, and imports. Continue still opens the existing save. The field station does not replace or migrate the save format.

## What the controls actually do

- Inspect the marked animal, then open **Field notes → Observe**. Food grows a sixteen-piece grass patch in the real habitat. Shelter creates a 45-simulation-second calm zone. Choosing either consumes this field kit's one supply until 30 simulation seconds pass. Existing free-form sandbox brushes are unchanged.
- Food observations count distinct hungry animals observed eating near the patch during a 45-second window. This is not proof they ate one of the sixteen specific pieces. The worker observes only that neighborhood and sends at most eight new sightings per simulated second, up to 64 individuals. Refuge measures the selected animal's before/after stress without attributing every change to the zone.
- **Family** follows the selected animal's descendants. A living child's row shows its observed parent and its own speed/sensing gene alongside a parent value when known. If the watched animal dies, the camera transfers to a living relative in that branch. The journal records the branch as lost only when no living descendant remains. Pinned observations are per habitat/session; the original family album and save data remain available.
- **Compare** copies the current simulation into two isolated native simulation workers, sequentially to limit peak memory. Both receive the same snapshot and RNG seed. Run an unchanged twin, food, shelter or winter against a control for 45 seconds or a 3-minute trait study. The table shows what was placed, starting season, offspring, deaths, food, mean stress, mean speed/sensing genes and population. Forecasts never change the live habitat or its saves; Cancel/close terminates them. A single matched pair illustrates one possible outcome, not a statistical guarantee.
- **Field notes** links observation, discoveries, family history and comparison. **Index** collects the remaining tools into five horizontal shelves. The simulation stays visible in ordinary play. High-contrast, analytics and minimal views retain the quieter dark field; default/cozy ground is cached from the simulation's own biome and elevation. Day/night and season overlays remain independent.

## Reproduce the checks

1. Run `npm ci`, `npm test`, `npm run lint`, `npm run build`, `npm run check:bundle`.
2. Start `npm run preview -- --host 127.0.0.1 --port 14915`; use `CREATURE_FIELD_URL=http://127.0.0.1:14915/ npm run smoke:field`. The test drives desktop Chromium and touch WebKit. Isolated main-thread fixtures exercise actual native offspring generation, transfer/loss of the tracked family, and a hungry grazer eating at an intervention site. Three starter buttons and all eighteen native scenario setups run in both browser profiles (not eighteen complete scenario victories).
3. Run `npm run smoke:menus` and `npm run proof:release` for the existing flows, fallback runtimes, saves, and scenario contracts/balance.
4. The browser script also accepts the production URL. Touch WebKit is not a physical iPhone; no battery-life claim is implied.
