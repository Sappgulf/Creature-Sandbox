# Changelog

### 2026-12-28 — Island rendering — Planned

- **Date:** 2026-12-28
- **Scope:** render
- **Type:** Planned
- **Issues:** Extra geometry off camera and below water. Scattered flower tips and narrow surf are hard to see from above.
- **Root Causes:** Uniform tile spheres, approximate underwater rejection, independent flower colors and a fixed-width foam band.
- **Fixes:** Bound tiles by terrain, skip submerged grass patches, group blooms and vary surf with wind and depth.
- **Verification:** Compare five seed 4243 camera positions, inspect desktop and mobile, test terrain changes and build.

### 2026-12-28 — Island rendering — Implemented

- **Date:** 2026-12-28
- **Scope:** render
- **Type:** Implemented
- **Issues:** Excess terrain submissions, submerged grass and hard-to-read seasonal vegetation and waves.
- **Root Causes:** Loose visibility bounds and a per-cell closure for field updates. Flower colors were independent and the surf ignored wind.
- **Fixes:** Index the smoothed terrain on load or edit. Bound each tile, check patch root coverage and reuse a byte blending function. Group seasonal flower colors, reshape the tips and vary shallow surf with wind and shelter.
- **Verification:** Compared 8fee15e to this renderer on Node 22.23.1 with seed 4243, 32° vertical field of view, aspect 1.6, near 0.25 and far 900. Cameras at (0,8,13), (-9,4,5), (35,10,45), (0,65,65) and (52,6,24) looked at (x,0,z−y). Ground submissions fell from 252 to 164 tiles, grass patches from 259 to 253 on Light and 367 to 350 on Full. Median CPU time across 11 batches of 400 iterations fell from 0.216 to 0.152 ms per five-view sweep on Full and 0.253 to 0.144 ms per unchanged-terrain sync. These exclude GPU time. Both visibility tests failed on the previous renderer and pass here. Inspected desktop and portrait views.

### 2026-12-28 — Herd visits — Planned

- **Date:** 2026-12-28
- **Scope:** ui
- **Type:** Planned
- **Issues:** Finding a hungry animal in a large herd requires checking individual cards.
- **Root Causes:** The paw count only displays a number.
- **Fixes:** Let players find animals by need, age and favorite status, then visit them.
- **Verification:** Check combined needs, paging, filtering, visiting and following.

### 2026-12-28 — Herd visits — Implemented

- **Date:** 2026-12-28
- **Scope:** ui
- **Type:** Implemented
- **Issues:** Hard to find animals that need care.
- **Root Causes:** No herd-wide view of animal status.
- **Fixes:** Open Your herd from the paw count. Rank urgent needs first, offer four filters and visit via the existing selection path. Request six portraits per page and skip detached requests.
- **Verification:** All 18 tests and both Vite builds passed. Chrome exercised pagination, Young, Care, Favorites, visiting and Follow with a hungry favorite in a temporary browser session. Checked 960×700 and 375×667 layouts.

### 2026-12-28 — Living island — Planned

- **Date:** 2026-12-28
- **Scope:** simulation | render
- **Type:** Planned
- **Issues:** Young animals can keep playing after their partner leaves. The animation snaps the feet upward. A full herd incurs pose work even outside the picture.
- **Root Causes:** One-sided partner choice, a foot lift threshold, repeated leg measurements and late visibility checks.
- **Fixes:** Let youngsters respond to each other, blend jumps and landings, add reactions in the water and meadow, and avoid solving unseen skeletons.
- **Verification:** Check 100 bodies in three camera views, compare both journey seeds and nine expeditions, and inspect interactions at desktop and phone sizes.

### 2026-12-28 — Living island — Implemented

- **Date:** 2026-12-28
- **Scope:** simulation | render
- **Type:** Implemented
- **Issues:** Unresponsive play partners, stiff movement, little reaction around swimmers and unnecessary animation work.
- **Root Causes:** Partner availability was unchecked. Play used abrupt foot targets. Visibility was evaluated after posing. Swimming had splash particles but no surface wakes.
- **Fixes:** Open Island youngsters can answer invitations, rest after play and disengage when a partner becomes unavailable. A first trial across modes took 2275 seconds on journey seed 4243 and the assisted hide run timed out, so guided modes retain their established decisions. All modes get play bows and staggered leaps, nursing and nuzzling poses, butterflies that scatter, and water rings in the existing particle batch. Skip posing unseen non-casters unless selected or followed. Cache leg lengths and angles.
- **Verification:** 22 tests passed. All four new tests failed against b207ace. Both builds passed. Chrome checked play and petting at 850×540 and rain at 390×740 with staged local animal and terrain states. Journey and goals output matched b207ace byte for byte. Journeys finished in 1017 and 1020 seconds. The line helper still loses its chosen founder at 23 seconds. Node 22.23.1 median CPU time per 100 poses over 11 batches of 80 frames on a 10×10 grid spaced 7 m apart fell from 0.482 to 0.150 ms at aspect 1.6 and 0.478 to 0.149 ms at aspect 0.46 with 32 bodies in view or casting shadows. The wide view with all 100 active went from 0.469 to 0.430 ms. These timings exclude GPU work and are not device FPS.

### 2026-12-28 — Wildlife and greetings — Planned

- **Date:** 2026-12-28
- **Scope:** simulation | render | ui
- **Type:** Planned
- **Issues:** The meadow and marsh need more wildlife and distinctive plants. Adult personalities are hard to see. The renderer draws scenery beyond the edges of the screen.
- **Root Causes:** Adults have few social actions outside courtship. Small animals use individual meshes. Scenery draws whole batches even in close views.
- **Fixes:** Add two wildlife discoveries, new plants and reactions based on inherited traits. Group wildlife draws by species and cull scenery independently of its shadows.
- **Verification:** Compare seed 4243 on phone and desktop viewports. Check greetings, interruptions, discovery, terrain changes, saves, replay results, camera movement and both builds.

### 2026-12-28 — Wildlife and greetings — Implemented

- **Date:** 2026-12-28
- **Scope:** simulation | render | ui
- **Type:** Implemented
- **Issues:** Little variety on shallow banks and in meadows. Unclear temperament and excess rendering work. The first greeting pass let muzzles overlap.
- **Root Causes:** Scenery batches lacked per-instance camera checks. The social traits were hard to read and shoulder spacing allowed heads to cross.
- **Fixes:** Added red squirrels, painted turtles, lupines and cattails. Wildlife uses a shared batch per species and the new models have lighter variants. Tapping a discovery draws nearby animals’ attention. The Now card describes temperament. Open Island adults greet and leave room for a nod, yielding to immediate needs. Scenery bounds allow for wind and camera movement, and offscreen objects can still cast shadows.
- **Verification:** 29 tests passed, including seven new cases. Both Vite builds passed. Chrome verified both discoveries, the guide, greeting, petting, portrait layout and camera turns. Journey and goals output matched 082e2ae byte for byte. Journeys finished in 1017 and 1020 seconds. The existing line helper still loses its chosen founder at 23 seconds.
- **Rendering measurements:** Compared 082e2ae with this build in local Chrome on Open Island seed 4243. A fixed 25-animal view at (−9, 2), distance 12, yaw 0.53 and tilt 0.64 dropped from 509,960 to 389,960 triangles at 390×740 on Light and from 854,048 to 678,368 at 960×600 on Full. For a moving view, added 15 animals each of meadow, stilt, frost, reed and dune, used distance 22 at normal speed and rotated by 0.007 radians per frame. Across 121 samples after warmup, median triangles fell from 644,956 to 510,842 and draw calls from 248 to 202 on Light. On Full, triangles fell from 1,105,638 to 922,604 and calls from 312 to 258. Median animation frame intervals held at 16.7 ms across the four moving runs. The phone viewport used touch emulation. Physical phone performance remains unmeasured.

### 2026-12-28 — Wider shores and mixed families — Planned

- **Date:** 2026-12-28
- **Scope:** simulation | render | ui
- **Type:** Planned
- **Issues:** Limited room to explore, restricted pairing, repetitive weather and few ways to furnish the island.
- **Root Causes:** Fixed coastline, a common genetic cutoff, full weather and grass geometry at every density and limited tools.
- **Fixes:** Extend new shores, preserve older maps, allow crosses on Open Island and add weather, food and decor.
- **Verification:** Compare seeded maps, saves, family behavior, both builds and 100-animal camera sweeps on two viewports.

### 2026-12-28 — Wider shores and mixed families — Implemented

- **Date:** 2026-12-28
- **Scope:** simulation | render | ui
- **Type:** Implemented
- **Issues:** Close family poses overlapped, the ocean showed a square edge at full zoom and the larger toolbar overflowed phone screens.
- **Root Causes:** Adult spacing, shallow water shading across the offshore plateau and a single row of controls.
- **Fixes:** Added wider Open Island terrain, adjustable overview zoom, depth-based coastal shading, gusts, rain sheen and mist. Added Aster and Briar, mixed grazing families with saved ancestry, grooming and parent following. Added three food choices, eight movable decorations, compact menus, intensity-based particles and simpler distant grass.
- **Verification:** 37 tests passed and both builds succeeded. Chrome exercised family selection, mixed birth, grooming, food placement, moving and removing decor, storm and portrait views. Playbacks matched 754c431 including the existing automated line loss at 23 seconds. Seed 4243 grew from 6,474 to 9,221 above-water height samples. Comparing the same original 100-animal seed 4243 rotating view at distance 22 over 120 frames in Chrome, mean triangle counts fell from 375,735 to 353,051 at 390×740 Light and 918,535 to 886,048 at 960×600 Full. The distant grass batch added one draw per frame. Median frame intervals remained 16.7 ms. Phone size was emulated.

### 2026-12-28 — Pet homes and gardens — Planned

- **Date:** 2026-12-28
- **Scope:** simulation | render | ui
- **Type:** Planned
- **Issues:** Players wanted to furnish homes and manage outdoor pet spaces.
- **Root Causes:** Decorative objects had no creature interactions. A stationary camera rebuilt visible terrain and grass every frame.
- **Fixes:** Group items by use, add shelter, feeding, play and enclosure mechanics, and reuse unchanged visibility lists.
- **Verification:** Exercise placement and interactions, save compatibility, both builds, deterministic replays, camera updates and desktop and phone layouts.

### 2026-12-28 — Pet homes and gardens — Implemented

- **Date:** 2026-12-28
- **Scope:** simulation | render | ui
- **Type:** Implemented
- **Issues:** Pens needed working entrances and cottage interiors needed to stay visible.
- **Root Causes:** Movement ignored rails and grass grew through furnishings.
- **Fixes:** Added Items with Home and Garden collections, snapping rails, toggleable gates, a cutaway cottage, pet beds, rugs, refillable fruit bowls and ball play. Creatures seek nearby food and rest through one visible gateway. Kept v3 saves. Trimmed rendered grass and reused visibility buffers until terrain, quality or camera changes.
- **Verification:** 44 tests passed, both builds succeeded and journey and goal logs matched 2358c7a, including the existing 23-second line loss. Chrome exercised placement, gate conversion, moving a lantern, zooming inside and switching collections at 1050×680 and emulated 390×740. Seed 4243 at a fixed camera over 4,500 calls per setting reduced terrain buffer updates from 4,500 to 1. Median CPU time per Island.view call fell from 0.033 ms on Light and 0.050 ms on Full to below 0.001 ms each, with unchanged grass counts. This measures visibility work only.

### 2026-12-28 — Input and pet fixes — Planned

- **Issues:** Interrupted gestures, repeating shortcuts and stale ball play.
- **Root Causes:** Lost focus left pointer state active. Play timers disappeared on reload.
- **Fixes:** Clear interrupted gestures, limit toggles and check play range and saved cooldowns.
- **Verification:** Exercise browser inputs, replay journeys and goals, run tests and both builds.

### 2026-12-28 — Input and pet fixes — Implemented

- **Issues:** Brushes could keep painting, shortcut toggles repeated and pets chased relocated toys.
- **Root Causes:** Stale brush hits, keyboard repeat and missing distance and save checks.
- **Fixes:** Stop interrupted gestures, clear missed brush hits, prevent repeating toggles, confirm gate state and preserve play cooldowns and range limits.
- **Verification:** Both new pet tests failed before the fixes and passed afterward. All 46 tests and both builds passed. Chrome checked held Space, interrupted painting, item placement and portrait menus. Journey and goal logs matched 5acf1ef including the existing line loss.

### 2026-12-28 — Creature motion and coat lighting

- Paws now move continuously from a walk into a gallop; the old switch could move one paw 1.14 world units for a normalized speed change of just 0.0002. Idle ear movement now reaches the ear bones.
- Pets follow the ball with their gaze during play and lift their muzzle when eating from a bowl. Night pupils open wider, closed eyelids block eye glow, and sunlight catches the coat edge more clearly.
- Share pose damping weights and simplify the four leg transforms without skipping visible animals or dropping animation frames. On Node 22, three paired runs of `node tools/pose-bench.mjs` (seed 4243, 100 creatures) reduced median CPU time per herd pose from 0.418 to 0.379 ms. This benchmark excludes rendering and is not an FPS reading.
- Four regression tests failed on the previous release and passed with the new poses, including 32 stride points and 12 family/growth feeding cases. The full 50-test suite and both builds passed. Desktop and emulated touch Chrome entered an island from the title, selected a herd member, and rendered prepared bowl/ball interactions without console errors.

### 2026-12-28 — Island care and a clearer playfield

- **Mission:** a compact 44 px objective/progress chip replaces the large persistent card. Open the complete objective, hints and reward on demand, or hide it entirely; Menu → Current mission restores it and the preference survives reloading. The chip measures 206×44 on desktop/landscape and 180×44 in portrait.
- **Controls:** narrow-phone tool collections become a swipeable single row, instructions open with a dedicated help button, and short-landscape collection/choices/help share one row. The camera centres the working ground above the tray. Enlarged small touch targets, including animal card actions, tabs and controls.
- **Gameplay:** Open Island's Island care menu adds three optional projects for feeding, naps and ball play by different animals; only actual outcomes count. Browse, filter, locate and refill stations, with current bowl portions and gate status. Progress is saved as a bounded optional v3 field. A hungry animal can now navigate connected pens through multiple open gates; closing a gate removes the route.
- **Art:** visibly swung-open gate leaves and improved fence hardware, ceramic bowl rim and detailing with light-distance variants.
- **Performance:** dirty skeleton texture rows are uploaded individually in sparse scenes; crowded scenes retain one full transfer. Actual WebGL measurements on the same single-animal scene and 60 frames: 13,516,800 → 76,800 bytes at 60 transfers in both builds (99.43% less pose upload data; no claim about total FPS). Title lettering, portraits and pending updates share the same upload path.
- **Verification:** tests cover genuine care outcomes and distinct residents, old and new saves, multi-gate navigation, pending texture rows and crowd fallback. The previous deterministic Journey and Expeditions replays match byte-for-byte (the existing first-founder automated loss remains). Desktop and touch browser checks tested mission progress/hiding, menu recovery, island care, real placement and refill, visiting, and creature cards.

### 2026-12-28 — Explore the island and build refuges

- **Island Atlas:** a live contour/biome chart from the actual seeded terrain with herd, hunter, care-station and landmark markers. Select a point or navigate by keyboard; visit landmarks and save four camera views per island. The map reacts to sculpted terrain. Map and detail lists fit portrait and compact landscape without adding a persistent overlay.
- **Exploration and saves:** landmark visits earn credit only after a continuous visible encounter (not behind a modal or off-screen). Distinct discoveries and saved views persist in the existing v3 save; existing journey counts are preserved as a floor instead of granting duplicate progress on reload. The Look around mission links directly to the Atlas.
- **Habitats:** add a sun-patterned warming stone and a mint shade canopy with full and light-distance artwork and close-up roof cutaway. They provide real, localized, non-stacking temperature relief; stressed animals seek them, and moved or removed refuges invalidate their routes. The climate lens displays the effect, floors keep their visible grass trimmed without changing forage, and Island care records actual relief for its fourth optional project.
- **Performance:** precompute the fixed biome weights in Float64 and use exact centre-post height lookup for cell temperature/grass capacity. Three alternating Node 22 runs of `node tools/land-bench.mjs [baseline-src-directory]` on 327,680 pairs of lookups gave median 16.227 → 3.345 ms (79.4% less CPU time for these two functions), checksum identical. Full 100-animal simulation checksums matched; total simulation timings were variable, so no universal frame-rate claim.
- **Verification:** native regression coverage for save/identity migration, actual climate use, visibility dwell, route invalidation, terrain edits and identical land formula outputs. Existing deterministic Journey and Expedition replays matched the prior release. Desktop and native-touch browser playtests used the Atlas, real tool placement, refuge movement and care progress, with no physical-phone benchmark claimed.

### 2026-12-28 — Living weather, outer islands and habitat food — Implemented

- **Scope:** Open Island simulation, new map layout, food and items, visual weather, responsive controls.
- **Weather and ecology:** Global rain wets soil; heat and wind dry it, and real snow accumulates, changes forage, and melts into soil. Wet coats chill according to inherited swimming and coat traits; local player showers also wet exposed animals. Reachable cottages, canopies and dens are sought in bad weather. Player-placed rain barrels collect rain and spend stored water on nearby dry ground, with a visible level gauge and station status. The ground renderer uses the saved moisture and snow fields instead of making snowfall purely a visual event.
- **Gameplay and art:** The explicit Archipelago layout adds three distinct outer biomes, discoverable cairn, basalt and reef landmarks, and twelve native plants. Prickly pear, snowberry and waterleaf have individual models, climate recovery and nutritional niches. Water-adapted animals seek aquatic food; poorer swimmers avoid deep routes. The Habitat field guide and animal status explain these mechanics. The previous Main island seed layout, guided missions and expeditions are preserved. Mobile discovery notices no longer cover placement targets, and the selected food remains in view when the options strip changes width.
- **Verification:** Eight new native regression tests cover weather, save/load, rain barrels, three food types, family decisions, map expansion and search cache. Across seeds 1, 63, 4243 and 9999, Archipelago adds 6.7%, 7.3%, 8.5% and 8.9% usable land posts, respectively; classic terrain, biome, wetness, grass, warp, plants and landmarks match the previous source exactly. The v3 save stores optional Open Island weather arrays and barrel water without resetting existing saves. Journey and expedition replay output is byte-identical, including the existing automated founder-line loss.
- **Performance:** `node tools/forage-bench.mjs` alternates full scans with bounded cached tile queries, running 15,000 real foraging decisions in each trial. Five-run median 50.89 → 37.05 ms (27.2% faster), candidate visits 2,760,000 → 246,750 (91.1% fewer), identical decision checksum 574035168 and RNG 4280447145. This isolates the AI search on the same weather-enabled world; it is not an end-to-end frame rate claim. Desktop and native-touch emulated 320×568, 390×740 and 844×242 browser flows place all three foods and a rain barrel, use Rain to fill it, visit an outer landmark, and reload the saved state. Physical-phone performance remains unmeasured.

### 2026-12-28 — Living water, player showers and creature wet-weather animation — Implemented

- **Scope:** water, local weather, creature animation, environment rendering, save safety and performance.
- **Water:** added distinct lake and coastal wave trains, depth-dependent absorption, subtler underwater caustics, moving sky reflections and broken foam. Quiet inland lakes no longer have a broad white ocean-surf border. Global rainfall adds surface ripples across the visible water; moving ducks and swimming animals leave wakes. Distant surface detail fades out and offshore fragments skip near-shore biome, ice and shadow work.
- **Rain tool:** a coherent billowing cloud, localized shadow, visible falling rain and surface strikes use the actual 9 m shower radius and remaining simulation time. Drops terminate on terrain, water and roofs; wet ground and the existing ambient rain sound agree with the local shower. The small weather dial describes a nearby shower. Paused showers stay stationary instead of producing particles indefinitely, and expiry immediately removes the rain field. Repeated taps near the same existing Open Island shower refresh it rather than stack work; active showers persist in v3 Open Island saves.
- **Creature and environmental polish:** wet fur mats down instead of blowing like dry fur; soaked animals groom under shelter and recover faster, with a brief shake animation. Land-to-water leg and tail poses blend in continuously, without changing movement physics. Decorative scatter is hidden under real furnishing footprints and returns when the furnishing is moved/removed; no flowers pierce cottage boards.
- **Performance:** `node tools/rain-bench.mjs <baseline-src-directory>` ran seven alternating trials of 360 real Wonders updates with six active showers. Median CPU update time 11.07 → 6.99 ms (36.9% lower), with approximately 389 dynamic CPU particles replaced by 768 GPU-driven sample points, one layout rebuild during the steady interval. Transient effects upload only live prefixes; unchanged local shadow/data buffers do not re-upload. Apple M1 ANGLE/Metal GPU timer, fixed 960×600, six water-only draws per sample and nine samples per pose: lake 0.605 → 0.690 ms, coastline 0.625 → 0.640 ms, offshore 0.718 → 0.725 ms. The extra visual detail has a measured <0.09 ms water-pass cost; this is not whole-game FPS.
- **Verification:** seven new native rain/water/creature/decor tests (79 total), both production builds, byte-identical guided journey and expedition output. Actual Rain-tool flows at 1120×720 desktop, 320×568, 390×740 and 844×242 native-touch emulation confirmed stationary paused showers, live rain, expiry and no browser errors. In a prepared flat habitat using actual cottage and Rain placement, a Dune founder autonomously sought shelter and groomed; wetness fell from 0.593 to 0.365. Before/after screenshots inspected, including corrected cottage floor. Physical mobile timing remains unmeasured and the prior automated founder-line expedition loss is unchanged.

### 2026-12-28 — Frontier expansion, regional life and large-world scaling — Implemented

- **World:** new Open Island starts on a true 256 × 256 m height/ecology grid with four times the surface area of the existing 128 m maps. Domain-warped peninsulas, river channels, glacial tarn, sandstone highlands, meadow slopes and woodland hills make five outer regions alongside the original climate bands and outer isles. Seeded landmarks, wildlife, vegetation and region food share their physical terrain position; the Atlas has 14 discoveries and full-map navigation. Four representative seeds contain 3.63–3.82× the dry terrain posts of their prior Archipelago maps; seed 4243 contains 34,822 versus 9,198 dry posts, 631 food plants and 689 trees before placement.
- **Life and care:** 44 initial animals across seven selected families, including new woodland Mossback and tall Cliffhorn founders, with inherited foraging/reach traits. Morels have edible mesh portions, weather-dependent regrowth and stronger long-snout preference. The three-portion trail trough is a real AI feeding station, with visual food depletion, move/refill, saved inventory and Care/Atlas tracking. Frontier supports 240 placed items and up to 180 creatures; pregnancy capacity is reserved before a birth or invitation, and the renderer has 192 pose rows to represent every animal. The 128 m layouts retain their original terrain and existing population limits.
- **Performance:** dynamic ground textures and terrain/grass tile ranges preserve metre-scale detail throughout the expanded map. Static scatter uses local position buckets and ordered bitmask enumeration, with unchanged visible objects and draw order. `node tools/frontier-bench.mjs` compares 10,000 identical region queries on 7,325 decorations; seven-run median 434.73 → 93.03 ms (4.67× faster), exact 4,212,749 selected entries. Warm/cool tools avoid rebuilding Frontier height meshes. A separate 260-tick live CPU simulation measured median 0.65 ms per tick for 100 initial animals and 0.85 ms for 180, before the additional reservation safety check; these are simulation/query measurements, not whole-game FPS.
- **Compatibility and verification:** seven new native regression tests (86 total) exercise multi-seed dimension/regions, remote build and terrain interactions, 256→128 renderer reset, save/restoration, food/trait and trough decisions, scatter equivalence and capacity reservations. Both builds pass. Four previous Archipelago seeds produce byte-identical v3 world packs after 250 simulation ticks versus af4cc48; full guided journey and expedition helper logs match the previous release byte-for-byte, including the pre-existing automated founder-line loss. The new-world format is an explicit opt-in in the saved world options; older saves keep their exact map. Frontier also persists the current camera, bookmarks and local shower coordinates.
- **Browser play and render timing:** actual Atlas visits discovered all five new landmarks plus Blackstone towers on desktop. Desktop and native-touch emulation at 390×740, 844×242 and 320×568 placed Morels, a trail trough, four Mossback founders and a Rain shower more than 80 m from the origin using normal map and world input. All four panned, saved a view, returned and reloaded the outer location and item; no browser errors. Matched high-quality Apple M1 ANGLE/Metal browser GPU timer (960×600, 100 creatures, four full Stage frames per sample, seven samples): same Archipelago central view 7.360 → 6.721 ms and coast 6.178 → 6.073 ms, with nearly identical triangles and draw calls. Frontier central 7.198 ms with 60 visible creatures versus 35 before, outer woodland 7.205 ms and island overview 11.929 ms. In a 180-creature Frontier fixture all 180 models loaded and were visible at island overview; central 14.873 ms, woodland 11.005 ms, overview 11.530 ms. These are measured GPU render intervals, not guaranteed live FPS; hardware-phone timing remains unmeasured.

### 2026-12-28 — Frontier living ecosystems, settlements, ancestry and field discoveries — Implemented

- **Living ecosystems:** Adult grazing families retain genuine visited habitat memory, a compact trail of actual movement, and climate/food/trait-dependent seasonal destinations. They travel via bounded dry routes that account for terrain slope, water and placed rails; closing a gate or changing terrain invalidates an unsafe segment. A route is recorded as an arrival only when multiple adult family members reach their new habitat. Atlas displays real family positions, visited trail, and a visually separate planned route. In unassisted 420 s runs with the default starter families, seeds 4243 and 63 generated 6 and 7 route starts respectively and 3 and 2 actual arrivals, with first completed migration journal entries at 35.3 and 99.5 s; final living populations 83 and 105.
- **Settlements and paths:** Place and name camp markers; live camp dashboards show food, finite water, shelter, thirsty animals and reachable stations rather than claiming a closed pen is accessible. Water pans support actual drinking, consume stored water, refill manually or from nearby barrels/rain, and expose a physical fill level. Thirst is a soft care need; natural safe drinking banks remain available and the old layouts have no new care penalty. Trail stones boost actual ground walking by 12% nearby; Causeway sculpts shallow water into a dry connecting route, rejects deep sea, and persists the edited terrain instead of faking collision. Real native tests cover consecutive raised segments, closed gate access and supply conservation. A creek-separated camp test found the original dashboard counted a physically inaccessible station and animal selection ignored a farther safe water pan; both now use dry path checks (including all gate links), and the actual causeway restores both connected supplies.
- **Family life and genetics:** Family comparison computes four possible parental allele pairings for each discrete gene and a quantitative inheritance range before mutation, with honest probabilities. New Moonveil recessive markings have a distinct silver-blue coat and crescent pattern. Actual compatible parents can express them in offspring; older founder and mutation pools remain unchanged. Young can learn a suitable plant from a parent's successful forage; actual play, grooming, learned food, courtship and parenting milestones are saved in genealogy and shown in Life. Family portraits and siblings are navigable.
- **Regional life and visuals:** Sunpetals and lotus pods offer distinct mesh, weather niches, edible parts and inherited foraging preferences; Alpine pika and river otters are discoverable modeled wildlife positioned in actual mountain and delta habitats. Field journal tests visible weather/soil/food requirements at five landmarks and records actual completed migration and water drinking. An incidental camera flyby does not satisfy a regional note. Camp post, stone trail and finite water-pan models receive physical readable silhouettes and care feedback. Menus, dashboard, atlas routes and inheritance use on-demand panels rather than adding a permanent HUD; touch hit-testing exposed and fixed camp-selection snapping and cramped route actions.
- **Compatibility:** Twenty new native checks (106 total), both production builds and byte-identical guided helper output. All eight classic/Archipelago seed/layout replays (seeds 1, 63, 4243 and 9999; 250 ticks) retained exact prior packed state. Two actual prior Frontier v3 saves retained terrain, region marks, food, props, genes, weather/bookmarks/camera and load/reload behavior. Frontier extensions are optional versioned fields; the pre-existing assisted founder-line expedition loss remains unchanged.
- **Matched performance:** `node tools/living-bench.mjs` alternates the same Frontier seed, camera positions, plant models and render quality with and without conservative visibility rejection. Seven-trial median of 240 passes: 91.37 → 77.66 ms (15.0% less CPU time), exactly 173,580 view/shadow instances in both paths. In five paired 240-tick trials with 24 active local showers, spatial food queries reduce median complete-world update time 45.18 → 31.76 ms (29.7%); each full-scan/indexed packed save is byte identical. These isolate optimizations, not whole-browser FPS. In three matched-seed live 300-tick trials following a 60-tick warmup, the median simulation tick at 100 initial creatures was 0.517 → 0.544 ms (both complete with 133 living); at 180 initial creatures 0.865 → 0.920 ms (177 versus 180 living), 95th percentile 1.553 → 1.495 ms. The new simulations have two active migration routes and genuinely more work, so their modest median cost is reported rather than claimed as a universal speedup. Timing is host-specific and not physical phone performance.
- **Actual browser play:** desktop at 1120×720 and native touchscreen emulation at 390×740, 844×242 and 320×568 all used normal Atlas navigation, world clicks/taps, tools and menus to place a remote camp, water pan, trail trough, trail stone, sunpetals and Causeway, invite Mossback, rename Cedar Haven, open routes, compare inheritance, view milestones and return through Continue. Desktop and 390 also placed lotus pods. A thirst-only preparation on genuinely invited creatures let the live AI demonstrate drinking: water decreased from 1.0 to 0.839 on desktop and 390, 0.846 on short landscape and 320, with one or two simultaneous drinkers; the journal note, seven family routes, camp name, supply, and physical Causeway crest 0.43 m persisted exactly after reload. Desktop additionally observed Glasspeak through the actual camera and journal loop after a prepared snowy weather condition; no direct journal credit or teleport of creatures was used. All four final paths had zero browser errors. The viewport tests are Chrome emulation, not physical iPhone measurements.
- **Maximum-herd rendering:** a real Chrome/M1 ANGLE Metal GPU timer fixture drew all 180 animal models at island overview at the same full-quality 960×600 settings. Overview submissions changed from 2,160,224 triangles / 485 draws to 2,176,540 / 489 (+0.76% triangles with added regional artwork); central and woodland draw counts stayed 333 and 150. GPU elapsed medians were host/order-variable: baseline-first central/woods/overview 9.15/7.53/11.76 ms versus candidate 14.09/15.72/20.40 ms, reversed candidate-first 16.16/15.16/21.22 ms versus baseline 16.83/13.84/21.51 ms. The baseline alone varied considerably between runs, including a woodland scene with zero visible animals. The comparison verifies capacity and nearly identical structural load, but does not establish a repeatable GPU improvement or regression. CPU query/simulation measurements above are the narrower verified evidence.
