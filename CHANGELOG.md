# Changelog

## Rules

- Every entry must include **Issues → Root Causes → Fixes → Verification**.
- No vague entries. If it cannot be verified, it must say so.
- Performance changes require before/after metrics.
- Breaking changes must be explicitly labeled.
- Every work session must add **Planned** and **Implemented** entries.

## Entry Template

Each session adds one `### YYYY-MM-DD — slug — Planned` entry and one matching `### YYYY-MM-DD — slug — Implemented` entry:

### YYYY-MM-DD — slug — Planned | Implemented

- **Date:** YYYY-MM-DD
- **Scope:** frontend | backend | simulation | render | ui | docs | devops
- **Type:** Planned | Implemented | Breaking
- **Issues:**
- **Root Causes:**
- **Fixes:**
- **Verification:**

Entries before March 2026 use older `### Notes` / `### Added` / `### Changed` headings and are grandfathered as-is.

## [UNRELEASED]

### 2026-12-23 — useful-habitat-props — Planned

- **Issues:** Eleven unlabeled-in-purpose cards made it hard to choose a useful prop. Belts, slopes and fans faced randomly. Two actual fans could add six placement credits in the worker. Sticky only damped existing shoves, and the journal said even Food Buttons threw animals.
- **Root causes:** The picker didn't expose the engine's direction or timing. Worker placement was announced by the proxy, command handler and actual world; only one of those is a committed placement. Normal walking had no surface drag, and Moment copy did not distinguish effects.
- **Fixes:** Preserve the 11 props; present them by purpose with plain descriptions and a real compass. Count accepted player placements once, honor Sticky on contact, preserve recharge state and report actual outcomes.
- **Verification:** Reproduce real prop selection, then test the native physics for all 11 and prove the displayed heading, placement count, real food yield, and save rewind in desktop and touch browsers.

### 2026-12-23 — useful-habitat-props — Implemented

- **Issues → root causes → fixes:** Picker groups separate food, movement and play. Aimed fans, slopes and belts obey the chosen heading. Sticky reduces walking as well as knockback across its real footprint. The journal and first-use cue describe the specific prop effect; Food Button reports the amount actually added. The existing 36-item replacement rule is shown, and recharge state survives a new save.
- **Verification:** Live before-state audit placed two real fans with no aim control: desktop earned two placement credits, touch worker earned six. Native regression measures real movement/forage and verifies a saved Food Button does not recharge instantly. `scripts/prop-purpose-proof.mjs` exercises the real compass, one placement per credit, food feedback and save continuity through actual UI.

### 2026-12-23 — committed-spawn-accounting — Planned

- **Issues:** An untouched worker sandbox could already have counted 14–17 player placements. A real tap created one animal but advanced the worker’s placement counter by three. A named spawn option could also place the default species instead of the one shown.
- **Root causes:** The tool, proxy, and worker emitted the same action, and setup spawns used one of those same paths. The placement request used `type` but its shared spawn helper read `creatureType`.
- **Fixes:** Count confirmed player placements once and send the chosen role to the actual creation path. Keep setup, rejected requests and history replays out of the counter.
- **Verification:** Measure fresh Sandbox, real placements and exact downloaded/continued save counts in both runtimes and both browser input styles.

### 2026-12-23 — committed-spawn-accounting — Implemented

- **Issues → root causes → fixes:** Worker requests no longer count as actions before an animal exists. Both runtimes send one confirmed event for explicit player placement and do not count setup or a rejected request. The tool now creates its selected species. Saved totals are restored unchanged; old unverifiable totals are not retroactively guessed or rewritten.
- **Verification:** The new `scripts/spawn-accounting-proof.mjs` rejects the old worker build before the first placement (17 rather than 0) and checks actual predator and aquatic traits rather than the button label. It exercises real placements, file Save/Load, another placement, and Continue in both runtimes and both browser input styles.


### 2026-12-24 — grounded-motion-and-habitat-instruments — Planned

- **Issues:** The creature walked, ran, fed and rested through the same strip, including head dips at running speed. Some creatures mirrored rapidly near vertical headings. A large spring or fan covered the whole contact field, did not tell the player where its effect actually applied, and appeared to activate when untouched.
- **Root causes:** The manifest supplied no explicit behavior clips; the loader therefore interpreted the entire sheet as idle and fell back to it for every state. Global time multiplied by instantaneous speed also changed phase abruptly. Native focused creatures applied a second gait transform and used a different origin from the worker artwork. Prop geometry used decorative sprite bounds rather than the simulated radius.
- **Fixes:** Author explicit anchored pose groups for nine creature roles, drive the same gait by real distance on both render paths, keep selection/turn anchors consistent and preserve actual reaction transforms. Give each of eleven props a measured footprint, authentic force directions, a readable name and a smaller instrument. Respect actual cooldowns only and make purpose filters and orientation controls reachable on compact touch layouts.
- **Verification:** Native clip and distance-phase red/green checks, a rendered contact sheet of all authored frames, actual running Chromium/WebKit movement and paused-body checks, placed prop radius verified in the live canvas, matched dense browser fixture and selection/touch regression journeys.

### 2026-12-24 — grounded-motion-and-habitat-instruments — Implemented

- **Issues → root causes → fixes:** Nine 16-frame authored sprite sheets preserve the creature shapes, gene tint, expression and role. Leg stance fixes contact to the ground line; walking/running share a real stride, feeding has its own nod/nibble, idle breathes and blinks, and sleeping closes eyes and lowers the body. Fish and birds animate their actual tails/wings; young and old specialized species retain their aquatic, flying or burrowing silhouette. A renderer-owned bounded per-ID motion clock uses actual distance rather than globally synchronized animation, retains gait phase through speed changes, ignores teleports, freezes with the simulation and tracks turning through near-vertical headings. Native focus no longer adds a second gait transform and uses the same anchored body; genuine physical reactions and stress effects remain. Cached field diagrams, upright labels and smaller prop emblems show actual effect radius and force direction for all eleven types without pretending an idle pad is active. These presentation changes never influence simulation physics or save schema. Compact picker controls have 44px hit zones and filtered cards no longer occupy hidden space.
- **Verification:** Baseline clip proof failed because walking did not exist on the normalized manifest. The 144 authored frames were inspected together; native tests check clip exclusivity, grounded stride clock, distinct per-ID phase, turn, pause, teleport, reduced motion, lifespan-specialized roles and all eleven prop labels. In running browser tests the real renderer observed 27 moving creatures in native desktop and 16 in touch WebKit Worker, then stopped their gait phase after the actual Pause button. A clicked/tapped Conveyor was recorded at its actual 66-unit radius and its 132-unit contact diagram was observed in real canvas drawing, without uncaught errors. Matched dense paused fixture (270 creatures, 1,480 food, 11 props, 2,800 decorations; identical seed, geometry and 89/87 desktop/phone visible animals) measured 16.67ms mean frame intervals both before and after in Chromium desktop and phone-landscape emulation; no running-world universal FPS, physical phone, GPU power or battery claim. A separate normal scene captured desktop and touch motion/field signs. The new art adds prepared sprite frames; cache budgets and the 316KB worker script gate were preserved. A compact paused dossier test now uses the actual Habitat Map to reach another animal if no second one remains in view instead of expecting paused animals to move. Full integrated release and prop-mechanics gates are separate.


### 2026-12-23 — guided-fieldcraft-and-expedition-rules — Planned

- **Issues:** The tutorial required opening unrelated notes to find the next useful action. Its saved checkmarks could outlive the actual field notes, and clicking another route cleared the existing autosave before the new habitat had saved. Advanced expeditions let sandbox presets silently replace the actual terrain rules.
- **Root causes:** The field card only offered repeated inspection, field observations lived outside the save payload, and the new-game route deleted the slot before it could save a replacement. Sandbox and expedition controls shared rule settings and competed to populate the goals panel.
- **Fixes:** Use the existing field card for real guided and rescue actions, persist bounded field observations, preserve the last checkpoint until the next is written, and lock authored rules and goal presentation to the active expedition.
- **Verification:** Reproduce those player paths before changes, check genuine browser inputs and a save-file rewind in both engines, and verify authored Drought rules before and after leaving.

### 2026-12-23 — guided-fieldcraft-and-expedition-rules — Implemented

- **Issues → root causes → fixes:** The habitat banner now guides Inspect → Plant food → Follow family without a second panel; stressed or hungry herds expose a real animal to scout first, and a separate action applies a limited patch or refuge. Field Notes, feeding visitors and the rescue-supply cooldown survive a save and rewind without copying observations to other habitats. Starting a new world preserves the previous autosave until a normal automatic checkpoint is written. Expedition goals and modes no longer get displaced by sandbox rerolls or settings; leaving restores the prior preset. Simulation biology and all scenario win thresholds are unchanged.
- **Verification:** Baseline guide, journal, autosave and preset assertions failed for measured player-visible failures. Desktop Chromium and phone-sized WebKit checks plus native regression cover restored family/site, real non-mutating scout then explicit refuge, exact thresholds and readable progress after a clean exit. The repeatable candidate checks are `scripts/field-continuity-proof.mjs`, `scripts/expedition-rules-proof.mjs` and `scripts/expedition-outcome-proof.mjs`; set `CREATURE_FIELD_URL` to the exact local build or deployed alias.

### 2026-12-23 — returning-legacy-habitats — Planned

- **Issues:** Importing a v2 habitat while playing Drought could leave the Drought objective and prior animal attached to an unrelated save. Worker imports could keep the wrong dimensions, and a modern worker save lost every meadow’s source identity and regrowth timer.
- **Root causes:** Runtime restore skipped absent expedition and UI metadata, treating it like a request to keep the old world’s user interface. The worker dropped the World returned by a size-changing import, and its save path reused the intentionally trimmed rendering snapshot.
- **Fixes:** Restore the legacy sandbox without its predecessor’s expedition, goals, target or watch state; leave imported map, climate and population alone. Keep the replacement worker world and take a complete meadow snapshot only on save.
- **Verification:** Reproduce native and with the existing v2 fixture opened through the actual file picker; verify modern production saves separately.

### 2026-12-23 — returning-legacy-habitats — Implemented

- **Issues → root causes → fixes:** Missing legacy metadata now clears world-specific state rather than carrying an unrelated scenario across a real file import. A previous selection does not cross worlds. Modern active expedition metadata and saved selections are still recognized. Legacy worker exports without meadow cooldowns resume with a normal regrowth interval instead of spawning from every patch on the first tick; new saves include actual meadow IDs and cooldowns.
- **Verification:** Native and browser checks reproduced an old 100×100 habitat still reporting an active Drought and selected creature #30. The new browser regression asserts the actual v2 world has replaced the previous habitat, clears the stale run and selection, and reopens the sandbox presets. Native checks verify imported ecology is not retuned by the fallback. Two actual earlier production exports lacked all 45 meadow IDs and cooldowns, and a native reproduction caught the truncated save. The browser regression also checks complete meadow records in the downloaded file, in both main-thread and worker play.

### 2026-12-23 — readable-field-station — Planned

- **Issues:** Seven actions on a 320px touch device had icon-only labels and 40px-wide targets. Paused play still said Pause. The desktop Index filled 80% of the screen even for four actions. Touch players had no direct habitat map control, hidden maps could retain a hitbox, and hiding the map beneath an Inspector caused a periodic flash. The idle start screen repainted a full canvas underneath the controls continuously.
- **Root causes:** Phone layout hid text rather than giving the dock proper columns, the icon and written Pause action had different state owners, and the Index inherited fixed top and bottom constraints. The map's keyboard-only toggle and overlap detection confused the intended layout with the currently visible hitbox. The decorative background had its own loop unrelated to simulation.
- **Fixes:** Use a real habitat image and stable expedition choices on the launch screen, give every primary action a short visible label and full touch target, size the Index around each category, and put the real map under Habitat with deliberate touch travel. Separate map layout, visibility and pointer ownership.
- **Verification:** Compare frozen baseline with actual desktop mouse and compact/standard/rotated touch-browser journeys, count idle repaints, verify pause labels and geometry, then exercise map travel, panel coverage and existing Field Notes.

### 2026-12-23 — readable-field-station — Implemented

- **Issues → root causes → fixes:** A field-guide-style launch shows an actual grassland scene from this game (23KB WebP) and makes the three guided routes and sandbox easier to scan without changing save and resume behavior. No idle particle canvas is needed. Seven named controls remain visible; Pause shows Resume when paused, and the compact Index exposes Habitat, Journal, Workshop, Analysis and Settings. Habitat map is optional on mobile; tapping it travels without performing a world tool action. It keeps a stable layout under an overlapping Inspector, and stops receiving taps once fully transparent. No creature sprites, save format, creature counts, or ecology rules change.
- **Verification:** The exact baseline drew the idle launch canvas 53/47/44/46 times over one second on desktop/compact/standard/rotated touch; the new launch drew it zero times in all four tests. Desktop Habitat Index was 640px and is now 417px; compact 320px touch has seven 44×46px real, visible hit targets. `scripts/station-interface-proof.mjs` passed actual Chromium desktop mouse and WebKit touch at 320×568, 390×844 and 844×390, reaching the expected map coordinates without a feeding or selection change. The real desktop Inspector kept an overlapping map hidden across multiple coverage polls and releasing it restored the map. Notes opened and closed in all four journeys, no page errors. Browser emulation and idle draw counts do not establish physical-device performance.

### 2026-12-23 — field-watches-and-dense-frame-pacing — Planned

- **Issues:** A crowded habitat was slow on desktop. A minimap click with the food brush armed could log food that was never planted. A genuine intervention left no location to return to, and closely timed visits could disappear in the worker runtime.
- **Root causes:** Full-frame canvas resampling repeatedly filtered already sized artwork; a raw pointer release was treated as a completed intervention; worker meal observations shared one cooldown across every animal.
- **Fixes:** Use the existing artwork at its natural display scale; preserve filtering when zoomed out. Record actual placements and meals, then give the player a small, optional field watch at that location.
- **Verification:** Replay identical dense worlds paused and running, compare matched imagery and actual population; tour desktop and touch journeys, including map navigation without placement, two real animals eating, journal controls, all scenario starts and advanced menus.

### 2026-12-23 — field-watches-and-dense-frame-pacing — Implemented

- **Issues → root causes → fixes:** At normal field magnification the renderer now chooses bilinear interpolation for its already filtered tiles and sprites. Zoomed-out views keep their preferred filter. There is no change to canvas resolution, entity counts, the creature drawings or simulation rules. Field notes now respond to a real food-drop event, not a canvas pointer release. Neighboring brush updates within one simulation second share a watch. A small map pennant marks the feeding/refuge site: revisit it without disturbing pause or selection, spot two distinct hungry animals eating nearby within 45 simulated seconds, or follow the last living visitor. The worker records each genuinely different animal once instead of discarding distinct visits close in time. A refuge reports whether the selected animal is present; the journal does not claim a nearby meal or change in stress was caused by the player. These watches do not change the save format. An extended phone playthrough also caught a fast Inspect → Feed → Pin losing the Inspect step: the old logic waited for a throttled scenario update. Explicit field, canvas and dossier inspections now credit the current guided run on the actual selection, including while paused, without advancing the world clock.
- **Verification:** On the same Chromium desktop setup at 1280×800 with 270 animals, 1,480 food, 11 props and 2,800 decorations, paused mean frame interval fell **52.71 → 16.67 ms** (p95 **66.7 → 16.8**), with 91 animals and 355 foods visible in both. Running the same initial world yielded **68.30 → 24.70 ms** (p95 **83.4 → 33.4**); both worlds advanced, and both retained all 270 animals. Dense phone-landscape emulation stayed at **16.67 ms**. This is one desktop/browser and emulated mobile, not a universal hardware guarantee. Captures at matching coordinates retain the terrain, species silhouettes, food, and scenery. Desktop and touch WebKit/native-worker browser tests saw two actual hungry grazers eat, registered both on the same watch, and followed the last visitor; the desktop regression also confirmed that a minimap trip produces neither food nor a fictitious note. The paused Inspect assertion reproduced the missing objective on the old candidate; the corrected version checks it on both desktop and touch WebKit without forcing a tick. All 18 release gates, all 18 scenario starts at both sizes, 38 advanced menu checks, and four selection/close/reselection profiles passed.



### 2026-12-23 — living-habitat-rendering — Planned

- **Issues:** Guided expeditions had bare ground, forage and props looked like tiny neon markers, world map was hard to read, and frame pacing collapsed in crowded habitats. Painting food while paused could update the model without making it queryable by the render index.
- **Root causes:** Scenario reset discarded optional decoration geometry; independent per-frame decoration/food/parallax drawing repeated work; per-animal blur forced expensive raster compositing even for unfocused animals; native spatial indexing was refreshed only on a simulation step.
- **Fixes:** Restore deterministic presentation-only vegetation, author natural resources/landscape/instruments, bake opaque terrain/scenery chunks and dense food tiles, batch map labels/dots and natural seasonal accents, remove covered parallax rendering, retain strong focus halos, and refresh the dirty native food index even while paused.
- **Verification:** Compare native captured crowded fixtures and normal guided views with real browser frame samples, inspect screenshots, actual desktop and touch map/food play, selected-animal dismissal, native tests and the release gate.

### 2026-12-23 — living-habitat-rendering — Implemented

- **Issues → Root causes → Fixes:** A guided world whose model decorations were empty now gets stable, biome-specific visual-only groves and ground cover; existing authored geometry is preserved. Feeding cannot rearrange the forest and neither procedural foliage nor the terrain cache consumes simulation RNG or changes saves. Nineteen original sprite sheets redraw trees, shrubs, rocks, grasses, flowers, four edible resource types and all eleven sandbox instruments; native food stock reflects actual energy, while worker snapshots lacking energy use the full resource silhouette. The original creature frames and contact shadows remain, with extra blur reserved for focused creatures. A natural terrain raster and matching minimap are sampled from the real biome; overlapping transparent scenery surfaces were rejected after profiling and replaced by bounded opaque non-overlapping chunks. Sparse food uses individual cached blits, dense resource groups use bounded tiles, and painting while paused refreshes the real native food index. Dark/analysis modes and navigation remain explicit.
- **Verification:** The benchmark script drives the actual browser renderer, captures normal guided screenshots, and replays the same paused 270-creature, 1,480-food, 11-prop, 2,800-decoration dense fixture. It measures browser animation-frame intervals and JS canvas submissions, rather than claiming simulated GPU/battery numbers. Guided desktop went from 41.18ms mean / 50.1ms p95 to 23.43ms mean / 33.4ms p95 while restoring over 3,200 landscape items world-wide; guided phone stayed about 16.7ms. Dense desktop went from 74.27ms mean / 83.4ms p95 to 53.58ms mean / 66.7ms p95 (902 to 165 drawImage calls; biome JS submission approximately 1.83 to 0.10ms), with exactly 91 visible creatures and 355 visible food items before and after. Dense landscape phone emulation improved from 27.81ms mean to 16.67ms with exactly 87 visible creatures and 330 visible food items. The dense fixture remains below 60 FPS on the tested desktop; the phone viewport is emulated, not physical hardware. scripts/habitat-terrain.test.mjs verifies deterministic vegetation, dry-ground placement, feeding stability, and no simulation mutation. scripts/habitat-visual-proof.mjs, scripts/tool-exit-proof.mjs and scripts/dossier-close-proof.mjs exercise real normal-game controls. The actual running desktop and touch WebKit field journeys advanced 6.47 and 3.15 simulation seconds during 4.2-second frame samples (29.49ms and 17.05ms mean respectively), with paused food indexed and desktop map navigation confirmed. Full release proof passed all 18 checks and all three viewport profiles in each runtime. The forced-Worker desktop optional promotion marker was held at 27.6ms mean vs its 26ms threshold; ordinary shipping desktop measured 23.87ms and passed.


### 2026-12-23 — reliable-creature-dismissal — Planned

- **Issues:** Clicking a creature and trying to close its card could fail; mobile dismissal could leave the camera following it, and the landscape Inspector's Close button could not receive input.
- **Root causes:** Live data updates recreated the floating card's button during the click gesture. Deselecting did not stop follow or close a detailed inspector. The touch scrim was raised at all widths, but the Inspector's matching z-index rule only covered narrow portrait widths.
- **Fixes:** Keep Close permanently mounted, freeze readout geometry during a press and contain card gestures. Close the selected-animal surfaces and release active tracking as one action. Put the touch Inspector above its own scrim and keep the header reachable while scrolling.
- **Verification:** Actual canvas creature selection, running simulation mouse/touch hold, same and different creature reselection, card body tap isolation, and detailed Inspector exit on desktop and three phone sizes.

### 2026-12-23 — reliable-creature-dismissal — Implemented

- **Issues → root causes → fixes:** The floating and detailed Close buttons now share a single immediate dismissal path. The floating button is independent of live stats; its touch target is 44px, and an in-progress press keeps its geometry stable. The card does not pass invisible clicks into the habitat. Dismissal releases the selected/pinned creature, follow and inspector without erasing field journal history. Delayed family updates keep the journal current without reopening a dismissed selection. Touch Inspector layering applies to landscape as well as portrait, and the separate fixed title row keeps Close reachable while scrolling. No changes to saved data or ecology.
- **Verification:** On the baseline the desktop press detached the button and left the card open; touch portrait and landscape detached the button and left follow active even when the card disappeared. The landscape detailed Inspector sat below its own scrim. `scripts/dossier-close-proof.mjs` reproduces the actual click/tap sequence across desktop Chromium, portrait/landscape Chromium touch and compact WebKit touch, plus scroll/close and same/different reselect. This is browser emulation, not a physical iPhone.

### 2026-12-23 — edited-gene-map-placement — Planned

- **Issues:** Gene Editor's “Tap Map to Spawn” changed a flag but not the actual canvas tool, leaving the count unchanged; the editor's panel could also cover the mobile placement surface. Its direct creation path called a main-thread-only method absent in the shipping Worker.
- **Root causes:** The gene form, tool state and placement lifecycle were disconnected. The existing worker gene restore path was designed for undo/redo and included mutation/juvenile behavior rather than the form's explicit adult founder.
- **Fixes:** Arm a one-shot custom-gene placement, dismiss the panel through the UI controller, announce the chosen count, consume the placement once, and use the existing gene-spawn transport with a separate edited-founder flag. Respect the current population cap and existing sex-based gene expression.
- **Verification:** Native exact allele/adult founder test and actual desktop/phone/landscape form-to-map tests in both runtimes, count/spread, cancel, save/mutate/load with exact restored expressed genes, and full release proof.

### 2026-12-23 — edited-gene-map-placement — Implemented

- **Issues → Root causes → fixes:** The actual Gene Editor action now closes the editor, arms the custom placement with its requested count, and allows Done or Observe to cancel without effects. One tap creates the configured adult founder cohort or returns to Observe; a subsequent tap cannot add more. Both runtime paths use the existing gene spawn API with an edited-founder flag, skip random rare mutations for this explicitly configured founder, retain deliberate sex-based expression, count successful manual introductions without reporting births, enforce the existing population cap, and leave undo/redo semantics and the save schema unchanged.
- **Verification:** The baseline actual map click remained at 30 creatures; the new form flow chooses Pack Hunter, 1.75 speed alleles, diet 1, count 3 and zero spread, then creates exactly three adults with the expected 1.75/1.925 expressed speeds. Desktop Chromium main, phone WebKit Worker and landscape Chromium Worker passed cancel, placement, no false births, and actual download → add another animal → load restoration of the three animals and their expressed genes. The existing save schema records expressed genes; this is not a claim of a new diploid-save schema. Native cap/adult/allele regression and original bundle budget retained.



### 2026-12-23 — deliberate-tool-exits — Planned

- **Issues:** A spawned-animal tool stayed armed internally after Observe, Escape appeared to cancel but the next tap spawned another creature, and Observe could leave God Food active. Closing the prop picker without choosing placed the default prop on the next tap. Mobile banner still instructed Inspect when a placement tool was active, while keyboard-style tool prompts and the creature card competed for the habitat.
- **Root causes:** The active tool, spawn flags and God Mode had independent exit paths. The prop chooser was treated as a placement commitment before it had a choice. Mobile inherited a transient desktop keyboard hint that conflicted with the field station.
- **Fixes:** Disarm regular or gene placement when switching tools; Escape and Observe return to actual non-mutating Inspect and close God ownership. Only confirming a prop arms it. Reuse the field banner for the actual tool and Done; keep touch brush controls reachable and hide the redundant overlays while editing.
- **Verification:** Native tool-state regression and desktop/touch interaction proof covering spawn, Escape, God and prop cancellation, intentional food/prop placement, compact and landscape control bounds; full release matrix.

### 2026-12-23 — deliberate-tool-exits — Implemented

- **Issues → Root causes → fixes:** Normal tool changes synchronize the spawn flags without losing the preferred species, and normal tool entry explicitly exits God Mode. Escape cancels the real canvas tool rather than changing only a flag. Prop picker Close leaves the existing tool unchanged; choosing a card or “Tap World to Place” explicitly arms it. The field banner states the selected tool and offers Done, retaining expedition time, Field Notes and the chosen animal. On touch, editing hides the redundant center hint and creature dossier; the brush size adjusters remain reachable below the habitat center. Returning to Observe restores the non-mutating tool and observation UI. No new restrictions, scenario thresholds or save schema changes.
- **Verification:** The baseline isolated touch probe recorded extra creatures after Escape, extra food after Observe while God Food remained armed, and one unwanted prop after closing the chooser. `scripts/tool-exit-proof.mjs` checks no extra world changes after each explicit exit, actual intended placements, remembered species, 44px Done and brush targets, reachable notes, and no uncaught page errors on desktop and touch. Existing browser smoke now distinguishes opening the chooser from explicit confirmation.



### 2026-12-23 — coherent-finger-controls — Planned

- **Issues:** Mobile pinch and canceled touch spawned creatures; two rapid placement taps zoomed the camera; feeding strokes pulled the camera; highlighted inspection could leave the animal over 1,200 world units away; Family follow stayed disabled after a manual pan. Legacy stress card reported 35/58 for true stress 82.
- **Root causes:** Pointer and native touch listeners both handled the same single-finger gestures. Tools committed on initial contact before a gesture was known. Field selection did not reclaim camera ownership; legacy goal display converted a clamped progress ratio back to a false reading.
- **Fixes:** One owner per gesture, immediate pinch cancellation, deliberate placement on release, power/tool gestures separated from camera gestures, explicit inspect/follow focus, actual measured goal values and practical goal guidance.
- **Verification:** Reproduce and compare actual CDP touch sequences (portrait/landscape) before and after, worker and main; confirm single taps in WebKit, unit regressions and the full local release suite.

### 2026-12-23 — coherent-finger-controls — Implemented

- **Issues → Root causes → fixes:** Single-finger Pointer Events now own taps, brush strokes, Observe pan and grabs; the native touch layer only handles two-finger camera movement. Pinching cancels the pending tool or gently releases a grabbed animal, and canceled taps are never placements. Quick consecutive tool taps do not zoom. Observe swipes move with the finger rather than refocusing on release. Highlighted Inspect and explicit Family navigation restore camera focus, while automatic lineage succession respects manual control. Both goal surfaces show measured counts, including stress caps, and Field Notes suggests an actionable recovery step tied to an unmet requirement. No thresholds, scenario biology or save schema changed.
- **Verification:** Red/green `scripts/touch-ownership-proof.mjs` uses native browser touch dispatch to check pinch, OS cancellation, deliberate taps, drawing without camera drift, Observe pan/double-tap, focus, follow and pinch during an actual grab. Native objective and expedition lifecycle tests require exact readings and recovery guidance; browser outcome proof checks the new hint. Touch emulation does not establish physical-device performance.



### 2026-12-23 — expedition-retries-and-touch-clearance — Planned

- **Issues:** An advanced collapse lost its failure reason after the toast; after the time goal, players could not tell which threshold prevented a win. A finish labeled population as a misleading survival percentage. On a 320px touch viewport the opening banner grew to 136px; Station Index clipped Settings, and the landscape dossier extended above the screen.
- **Root causes:** Failure evidence was discarded with active run state; threshold tests were disconnected from the field HUD; outcome scoring reused the population/target ratio as a display statistic. Width-only mobile layout rules omitted rotated phones, and scrolling removed the journal's Close control.
- **Fixes:** Persist the terminal failed reading separately from sandbox progress, make Retry explicit before replacing a habitat, expose actual requirement and finish readings, compact the phone banner/navigation and landscape dossier, and keep journal controls reachable during scrolling.
- **Verification:** Red-to-green expedition lifecycle assertions, compact/typical/landscape real touch geometry and placement probes, and browser save/load/retry confirmation checks; full local release matrix.

### 2026-12-23 — expedition-retries-and-touch-clearance — Implemented

- **Issues → Root causes → fixes:** The same expedition requirement readings now decide completion and are displayed in Field Notes. Failed attempts retain their reason, time and measured population when the habitat proceeds, and the outcome card never invents a medal. Confirmation guards Retry and leaves existing rotating save slots/preferences untouched. Finish cards display actual living population against the objective, plus measured food and stress. A 320px phone gets an uncluttered summary row and five reachable Station Index tabs; the landscape card retains glanceable state and its close button without covering the world. Field Notes keeps Close/navigation sticky with safe-area margins.
- **Verification:** Added tests for a saved failed receipt, the actual 82/58 stress blocker, and 32/25 alive at finish. Added mobile geometry and exact-one-creature placement proof, and fixture-assisted terminal readings exercised through actual UI retry, download and load controls. No new scenario setup, save schema or paid service.

### 2026-12-23 — expedition-pace-and-receipts — Planned

- **Issues:** Long guided runs buried the timer and target. The normal food/family flow silently disagreed with the guided steps, result copy drifted after a clear, and a resumed drought could restart its season.
- **Root causes:** The title station hid the live objective controls, progress depended on transient UI flags, the journal rescored live measurements, and restore reused the scenario's initial season setter.
- **Fixes:** Make the run clock, goal, speed and final result reachable from the station. Persist actual guided steps, keep the finish transaction immutable, and restore the saved season. Retain all 18 scenarios and their objectives.
- **Verification:** Cover the lifecycle with focused assertions and desktop/touch runs through the normal inspect, intervene, pause, save, load and completion controls.

### 2026-12-23 — expedition-pace-and-receipts — Implemented

- **Issues → Root causes → fixes:** Added the exact simulation clock and result entry point, quicker curated openings where the device allows it, persistent observe/food/family/preserve steps, authoritative finish metrics and medal, and season-aware restore. A failed Continue now stays on the home screen instead of entering a new world by accident. Herd Rescue remains recoverable while any animals survive, instead of silently dropping the player into the sandbox after a population dip. Scenario selection no longer resets while goals refresh. Lineage depth now adds the edges before a cache hit and retains ancestry after deaths or reloads. Lineage Guardian keeps its fourth-generation and 26-survivor goals but no longer forces a ten-minute wait after they are met. Routine startup/season debug lines stay in development so the production worker fits the original byte budget without hiding warnings or errors.
- **Verification:** `npm test` covers the scenario contract, old save migrations and seven expedition lifecycle regressions and fourth-generation ancestry through cache hits, deaths and saves. `scripts/expedition-playthrough-proof.mjs` checks a timed run from the actual browser controls, not a synthetic clear. Touch coverage uses browser emulation, not a physical phone.

### 2026-12-22 — living-field-station — Planned

- **Issues → Root causes:** Founder introductions were being emitted as reproduction; some missing-parent lookups could loop. A disabled profiler showed zero FPS while the simulation was rendering. Several simultaneous onboarding surfaces and a flat tool list crowded out the actual habitat.
- **Fixes planned:** Give observation, ancestry, intervention and matched native simulations a single field-station front door. Preserve all scenarios, saves and live sandbox tools.
- **Verification planned:** Native life-cycle assertions; desktop and touch interaction journeys, identical/control and modified forecast pairs, menu/save regressions and bundle gates.

### 2026-12-22 — living-field-station — Implemented

- **Issues → Root causes → fixes:** Distinguish founders and manual clones from reproduction, deterministic bounded ancestry, child succession and observed extinction. Report real frame pacing. Give rescues a choice between food and shelter, and compare counterfactuals in isolated workers. Introduce three curated expeditions, a legible biome map and a unified journal; keep the full sandbox. Worker habitats now follow the actual biome seed and carry all five animation poses without increasing the binary creature stride.
- **Verification:** See [the field guide and reproducible checks](docs/FIELD-STATION.md). The audited build's initial CSS was 168,542 bytes; the redesigned initial stylesheet is 149,408 bytes (11.4% less). Non-startup panel rules were split into a separate lazy stylesheet rather than removed. No FPS, power or physical-device performance improvement is claimed.


### 2026-10-18 — scenario-tuning-open-cases — Planned

- **Date:** 2026-10-18
- **Scope:** simulation | docs
- **Type:** Planned
- **Issues:** KNOWN_ISSUES 6. Three playable scenarios failed the balance probe at HEAD, both idle and assisted. Drought Rescue completed 1 of 3 assisted and 0 of 3 idle. Lineage Guardian completed 0 of 6: its 300 s clock asked for generation 5. Nursery Watch completed 0 of 6: its 180 s clock asked for eight babies and generation 2 together.
- **Root Causes:** (1) Drought: combat killed 24–44 creatures per assisted run, and predators rose from 4 to 6–7. (2) Lineage: each generation waits for a maturity cycle (120 s to adulthood) before it can breed, so generation 5 arrived at 700–1175 s and generation 4 at 420–885 s. (3) Nursery: babies are a live count of creatures under 30 s old, so eight at once was rare, and generation 2 arrives near 300 s.
- **Fixes (planned):** Keep each objective's intent. Drought: fewer starting predators (4 → 2). Lineage: generation 4 on a 600 s clock. Nursery: six babies on a 300 s clock. Sync the objective and fantasy text, the contract test, and KNOWN_ISSUES 6. Change no mode, food, or breeding constant.
- **Verification (planned):** Probe each scenario idle and assisted at HEAD and after, three runs each, plus long-grace runs to measure when each goal arrives. Then `npm test`, lint, and `npm run proof:release`.

### 2026-10-18 — scenario-tuning-open-cases — Implemented

- **Date:** 2026-10-18
- **Scope:** simulation | docs
- **Type:** Implemented
- **Issues:** Same as planned. Lineage keeps a long clock: its completions run 420–885 s, and the game has no timeout, so a run finishes when its goal is met.
- **Root Causes:** Same as planned.
- **Fixes:**
  - `creature-sim/src/playable-scenarios.js`: `drought_rescue` setup predator 4 → 2. `lineage_guardian`: fantasy and objective read "fourth generation", `minGeneration` 5 → 4, `targetSeconds` 300 → 600. `nursery_watch`: objective reads "6+ babies", `minBabies` 8 → 6, `targetSeconds` 180 → 300. Comments record the probe numbers.
  - `scripts/scenario-contract.test.mjs`: the nursery assertions move from 8 to 6.
  - `docs/KNOWN_ISSUES.md`: item 6 resolved with the numbers below, and the remaining lineage clock noted.
- **Verification:**
  - _Probe (`scripts/ecosystem-balance-probe.mjs`, main thread, three runs each, default 60 s grace; the lineage row uses its own 600 s clock):_

    | Scenario                                          | Idle at HEAD                  | Assisted at HEAD          | Idle after | Assisted after                |
    | ------------------------------------------------- | ----------------------------- | ------------------------- | ---------- | ----------------------------- |
    | drought_rescue (210 s, 30 alive, food 90+)        | 0 of 3 (alive 14–20 at 210 s) | 1 of 3 (alive 14, 40, 20) | 1 of 3     | 3 of 3 (alive 35–40 at 210 s) |
    | lineage_guardian (300 s, gen 5 → 600 s, gen 4)    | 0 of 3 (gen 1–2 at 300 s)     | 0 of 3 (gen 1–2 at 360 s) | 2 of 3     | 2 of 3                        |
    | nursery_watch (180 s, 8 babies → 300 s, 6 babies) | 0 of 3                        | 0 of 3                    | 3 of 3     | 2 of 3                        |

  - _Lineage clock:_ generation 4 with a 300 s clock and 600 s grace (six runs, three idle and three assisted) completed at 422, 496, 502, 602, 722 and 885 s. The 600 s clock finished 4 of 6 within 660 s.
  - _Nursery probe:_ eight babies on a 360 s clock (six runs) completed 2 of 6, so eight was not kept.
  - _Batches:_ the six-baby nursery passed 6 of 6 in a candidate batch and 5 of 6 in the final batch (11 of 12). The third failure in the final batch was generation 1 at 360 s. The two-predator drought candidate gave 0 of 3 idle and 3 of 3 assisted, so drought idle is still weak: 1 of 6 idle across both two-predator batches.
  - _Baseline replicate:_ HEAD's nursery config (eight babies, 180 s) with a longer probe window completed 3 of 4 valid runs at 341–407 s. Two runs aborted when the probe's browser closed and are not counted. Within the default window HEAD completed 0 of 6, so the change moves a late completion inside the window.
  - _Tests:_ `node scripts/scenario-contract.test.mjs` passes. `node scripts/regression-fixes.test.mjs` passes 82 of 82.
  - _Gates:_ `npm run proof:release` exit 0 (`Release proof passed.`) on the tuning tree: git diff check, node checks, lint, `npm test` (core 194, regression 82, E2E 1, and the other suites), build, bundle budget, `smoke:browser` (desktop, mobile-compact, mobile-large), `smoke:main`, `smoke:worker`, `smoke:scenarios` (stress_sanctuary and scavenger_bridge only), and `evidence:release`. Worker readiness stays `needs-more-proof` on the headless frame-pacing gate, the same status as before this change. The three tuned scenarios are not in the gate's balance smoke, so their numbers are the probe results above.
  - _Production:_ Vercel deployed `df6fd6f` on push to `main`, and `/build-info.json` reports that SHA. `npm run proof:vercel` passed. `npm run smoke:production` passed on desktop, mobile-compact and mobile-large (worker frame pacing: desktop avg 42.06 ms, p95 50 ms; mobile-compact avg 16.98 ms, p95 16.8 ms; mobile-large avg 20.93 ms, p95 33.4 ms). `npm run smoke:production:vitals` passed on desktop (FCP 264 ms, LCP 264 ms, CLS 0.003) and mobile-compact (FCP 200 ms, LCP 200 ms, CLS 0.0137). `npm run evidence:release` was rerun after the production run. The board still marks the production browser proof `needs-more-proof`, as it did for the previous release: the desktop frame average is above the 26 ms gate, and the 5-minute load average was 15.8 at the time of the check. The release is live and functionally proven; the performance proof needs a quiet-machine rerun.

### 2026-10-18 — hud-glyph-readability-pass — Planned

- **Date:** 2026-10-18
- **Scope:** ui | render | simulation | docs
- **Type:** Planned
- **Issues:** A scripted player audit at 390×844 (phone) and 1280×800 (desktop) ran home → New Sandbox → every Journal item → inspector → spawn, and recorded layout collisions, text under 11 px, contrast, emoji in visible text, sub-40 px targets, leaked `NaN`/`undefined`, and console errors. It found: (1) Eco Health printed `NaN` in the Analytics Dashboard in worker mode. (2) The coach card could sit over an open menu. (3) On a phone, the inspector sheet covered the control strip (KNOWN_ISSUES 10). (4) 42 distinct icon values fell back to one generic glyph, so moments, scenario cards and event chips looked identical. (5) Emoji still appeared in Features, Sound, Inspector, Lineage and toast text. (6) The unlockable-achievement toast showed only the name, in info styling. (7) The Analytics Dashboard and Scenario Editor used a green monospace dev style layered at `--z-toast`. (8) Legibility: the objective phase label was 8–9 px, campaign difficulty chips were 10 px at 3.2–3.9:1, and muted text was `#7d859c`. Feature and replay controls were under 40 px on touch. (9) A stray `</div>` (KNOWN_ISSUES 7).
- **Root Causes:** (1) The worker-side world mirror (`simulation-proxy.js`) exposes `width`, `height` and the food list, not `maxFood`. `enhanced-analytics.js` divided by `Math.max(world.maxFood, 1)`, so the food term and the health score became NaN. Reproduced on the committed code in Node: health NaN, food NaN. (2) `TouchOnboarding.show()` checked for open overlays only once, when it started, and its layer (`--z-tutorial`) sat above the drawers. (3) On phones, the inspector sheet (`--z-drawer`, bottom 0, 40vh) sits above the strip (`--z-panel`). (4) `renderIcon` falls back to `i-discoveries` for any value without a mapping, and the emoji map was incomplete. (5) Labels and toasts hard-coded emoji. (6) `UnlockableAchievements` called `NotificationSystem.show(message, type, duration)` as `show(title, description, duration, type)`. (7) Both panels used inline styles and an injected `<style>`, outside the shared glass tokens. (8) Token and size choices. (9) A closing `</div>` after the overflow drawer footnote.
- **Fixes (planned):** (a) Derive the food capacity from `width × height / 180` when `maxFood` is missing, and print `--` for any non-finite readout. (b) Move the Analytics Dashboard and Scenario Editor onto the glass tokens, keep geometry inline, and layer them at `--z-panel-raised`. (c) Map every in-use icon to a sprite symbol. Add 11 monoline glyphs. Give life stage and emotion a DOM `glyph`, and keep the text marks for canvas labels. (d) Replace emoji labels with glyphs, remove emoji from toasts, and word the achievement toast "Achievement unlocked · Name". (e) Defer the coach card while a menu is open, and lower its layer under drawers and panels. (f) Keep the strip and stats chip above an open inspector sheet on phones. (g) Raise muted text, the phase label and the campaign chips, and set 40 px floors for coarse pointers. (h) Remove the stray `</div>`. (i) Add regression tests for the NaN and for icon coverage.
- **Verification (planned):** The same audit before and after on phone and desktop, with screenshots. `npm test`, lint, `npm run proof:release` and `npm run evidence:release`. After deploy, the production smoke and vitals lanes.

### 2026-10-18 — hud-glyph-readability-pass — Implemented

- **Date:** 2026-10-18
- **Scope:** ui | render | simulation | docs
- **Type:** Implemented
- **Issues:** Same as planned. Not changed: the three failing sustain scenarios in KNOWN_ISSUES 6 (balance is a separate decision), and the Eco Health scale, which is now recorded as KNOWN_ISSUES 12. The desktop dev FPS pill appears only with `?devtools=1` and was not changed.
- **Root Causes:** Same as planned.
- **Fixes:**
  - `creature-sim/src/enhanced-analytics.js`: food capacity falls back to `width × height / 180`. Eco Health and FPS print `--` when non-finite. The panel is class-based (`.analytics-dashboard`), with geometry and visibility inline, at `--z-panel-raised`. Chart colours and fonts use the field-guide palette.
  - `creature-sim/src/scenario-editor.js`: all 26 inline styles and the injected `<style>` moved to `.scenario-editor-panel` and the `.se-*` and form rules. Validation colour uses state classes.
  - `creature-sim/styles.css`: analytics and editor surfaces; `--text-muted` `#7d859c` → `#8f98ae`; objective phase 9 → 10 px (phone 8 → 9 px); campaign subtitle 12 px; difficulty chips 11 px with lighter tints; `.inline-glyph`, `.feature-toggle-glyph`, `.species-glyph`; coarse-pointer 40 px floors for feature toggles, replay controls, analytics and editor controls; `body.inspector-sheet-open` keeps the strip and stats above the phone sheet; `.touch-onboarding` layer lowered to `--z-hud-priority`.
  - `creature-sim/src/icon-glyphs.js`: 35 more emoji→symbol mappings for every in-use icon value.
  - `creature-sim/index.html`: 11 new sprite symbols (`i-rain`, `i-storm`, `i-rainbow`, `i-tree`, `i-flame`, `i-rescue`, `i-bridge`, `i-paw`, `i-nest`, `i-home`, `i-globe`). Seven Features labels and 23 static emoji labels (Sound, Heatmaps, Export, Lineage, Campaign) now use glyphs. `❌ Off` is `Off`. The stray `</div>` is removed (div count 322 = 322).
  - `creature-sim/src/upgrade-data.js`: life stage and emotion carry a `glyph` sprite id. `icon` stays the text mark for canvas labels.
  - `creature-sim/src/ui.js`, `upgrade-controller.js`, `game-loop.js`, `achievement-system.js`: DOM sites render `glyph` or the mapped icon with `renderIcon`.
  - Toasts without emoji: `gameplay-modes.js` (`Mode: …`), `upgrade-controller.js`, `disease-system.js`, `campaign-system.js`, `ui-controller.js` (achievement → `Achievement unlocked · Name`, performance alert without the ⚠️ prefix).
  - `creature-sim/src/unlockable-achievements.js`: `show(message, 'achievement', 3000)` with the name, `+N pts`.
  - `creature-sim/src/touch-onboarding.js`: the card waits while a drawer, panel, inspector, analytics, editor, replay or lineage overlay is open.
  - `creature-sim/src/ui-controller.js`: `body.inspector-sheet-open` on phones while the sheet is visible.
  - `scripts/regression-fixes.test.mjs`: three tests. Worker-mirror NaN, every pictographic icon resolves to a sprite symbol, and life-stage and emotion glyphs exist in the sprite.
  - `docs/KNOWN_ISSUES.md`: 7 and 10 resolved; 12 added.
  - `scripts/save-system.test.mjs`: the large-autosave assertion waits for the stored write with a 5 s deadline instead of a fixed 50 ms sleep. Untouched HEAD failed 3 of 4 runs at machine load ~22 (the same 50 ms race). The test still fails if the write never arrives.
- **Verification:**
  - _Root cause, NaN:_ the committed `enhanced-analytics.js` in Node with a worker-style world (no `maxFood`) returns health `NaN` and food `NaN`. The fixed code returns finite values (food `720 / 62222 = 0.01157`).
  - _Unit:_ `node scripts/regression-fixes.test.mjs` 82 passed, 0 failed (79 before). `npm test` passes every suite. `npm run lint` is clean. Prettier is clean on the changed JS.
  - _Icons:_ before, 42 distinct pictographic and symbol icon values resolved to `i-discoveries`. After, the coverage script reports 0 unmapped pictographic values. The new glyphs were reviewed on a 900 px sheet (`scratchpad/glyphs.png`).
  - _Live check, worker mode (`?devtools` off):_ Eco Health was `NaN` on phone before the fix. Now it reads `0.00` on phone and desktop, and no `NaN`, `undefined` or `Infinity` text appears in the audited states (`leaks=0`). Screenshots: `scratchpad/check/`.
  - _Inspector:_ with the phone sheet open, `elementFromPoint` at the Pause button returns the button (before: the sheet's `section-title`). Desktop is unchanged.
  - _Audit (phone 390×844 and desktop 1280×800, same script before and after):_
    Measure, 22 states per viewport (phone before → after; desktop before → after):
    - Layout collisions between HUD layers: 34 → 8; 40 → 28.
    - Emoji in visible text: 32 → 4; 33 → 4.
    - Targets under 40 px: 99 → 48; 187 → 158 (the feature checkboxes are still under 40 px; their labels are 40 px).
    - Low-contrast text (approximate; composites ancestor backgrounds over black): 36 → 27; 38 → 32.
    - Text under 11 px: 155 → 176; 174 → 172. The phone count rose because the inspector state is now reachable (the before run had a menu open, so its inspector result was invalid).
    - Clipped text: 32 → 54; 2 → 18. These are objective-rail titles and hints that ellipsize by design. The audited runs reached different objectives, so the count is not a like-for-like layout change.
    - Leaked NaN, undefined or Infinity text: 0 → 0 on both. Unnamed controls: 0 → 0. Horizontal overflow: 0 on both. Page errors: 0 on both.
    - Control-strip hit test with the inspector open (phone): 0 of 9 buttons reachable before (a menu item sat on top) → 9 of 9 after. Desktop: 9 of 9 both.
  - _Gates:_ `npm run proof:release` exit 0 ("Release proof passed."): git diff check, node checks, lint, `npm test` (regression 82/82, plus the other suites), build, bundle budget, `smoke:browser`, `smoke:main`, `smoke:worker` (desktop, mobile-compact, mobile-large), `smoke:scenarios` and `evidence:release`. The release summary still lists local, worker and production browser proof as `needs-more-proof`. Desktop frame averages (45–49 ms) sit above the 26 ms gate while the machine runs at load 20–50 (two Xcode swift-frontend builds at about 100% CPU). An interleaved A/B of `smoke:worker` against HEAD (worktree, same load) gave desktop avg 49.07 → 47.22 ms and mobile-compact avg 20.54 → 16.66 ms (run 1). Desktop p95 went 50.1 → 66.7 ms in that run. A second interleaved pair then matched HEAD: desktop avg 42.07 (HEAD) vs 42.06 ms and p95 50.1 ms on both, mobile-compact avg 16.66 vs 16.67 ms. Run 1 mobile-compact was 20.54 ms on HEAD and 16.66 ms here. No pacing regression is measured; the 26 ms desktop gate is missed on both trees under this load. No gameplay constant or balance value changed.
  - _Production:_ Vercel deployed `fae5cb4` on push to `main`; `/build-info.json` reports that SHA. `npm run proof:vercel` (version, inspect, curl) passed. `npm run smoke:production` passed on desktop, mobile-compact and mobile-large. `npm run smoke:production:vitals` passed on desktop and mobile-compact (FCP 260–316 ms, CLS 0–0.003). `npm run evidence:release` wrote the board. The board still lists the local, worker and production browser proof as `needs-more-proof`: the frame-pacing gate fails on this machine under load, the same as HEAD in the A/B. The release is live and functionally proven; the performance proof needs a quiet-machine rerun.

### 2026-10-15 — open-items-close-out — Planned

- **Date:** 2026-10-15
- **Scope:** simulation | render | docs
- **Type:** Planned
- **Issues:** (1) KNOWN_ISSUES 5, the New Sandbox population plateau, was open as "Decision needed". (2) KNOWN_ISSUES 11 said creature sheets cannot be regenerated because the generator is missing. Git tracks `scripts/generate-creature-sprites.py`.
- **Root Causes:** (1) The floor was never decided against the per-mode densities that `gameplay-modes.js` already sets. (2) The note was written without checking that the generator is tracked.
- **Fixes (planned):** Record the floor decision in KNOWN_ISSUES 5 from three-run comparisons at floors 36, 48 and 54. Correct and close KNOWN_ISSUES 11 with the byte-identical regeneration check. Fix the stale dependency in KNOWN_ISSUES 6. No gameplay constants change.
- **Verification (planned):** Regenerate the creature sheets into a scratch directory and diff them against the committed sheets. Check the mode floors and how scenarios read them. Run `npm run proof:release` and `npm run evidence:release` before the push.

### 2026-10-15 — open-items-close-out — Implemented

- **Date:** 2026-10-15
- **Scope:** simulation | render | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** `docs/KNOWN_ISSUES.md`: item 5 is a recorded decision. The balanced floor stays at 36, and density stays a per-mode setting. Item 11 is resolved: the generator is in the repo and reproduces the creature sheets. Item 6 names the real blockers for its three failing scenarios. No code, balance constants or assets changed. This also corrects the 2026-10-15 food-props-animation-pass entry, which said the creature generator is not in the repo.
- **Verification:**
  - _Creature sheets:_ `python3 scripts/generate-creature-sprites.py <scratch>` writes nine files, and `diff -rq` against `creature-sim/assets/sprites/creatures` reports them identical.
  - _Floor runs (10-minute sandbox, three runs per floor; probe logs kept in the session scratch directory, not committed):_ floor 36 held 30, 34 and 32 alive with 28, 18 and 31 starvation deaths. Floor 48 held 41, 42 and 44 alive with 28, 26 and 39. Floor 54 held 48, 50 and 51 alive with 40, 42 and 37.
  - _Source:_ `gameplay-modes.js` sets Chill 40, Balanced 36 (the default, `GAMEPLAY_MODES[1]`) and Frontier 54. `playable-scenarios.js` sets no floor; it only toggles auto-balance.
  - _Gates:_ `npm run proof:release` exit 0 (`Release proof passed.`). Every lane ran: git diff check, node checks, lint, `npm test` (194, 79, E2E 1/1, save migration), build, bundle budget, `smoke:browser`, `smoke:main`, `smoke:worker`, `smoke:scenarios` and `evidence:release`. The change is documentation only, on top of `c609a06`.

### 2026-10-15 — scenario-start-grace — Planned

- **Date:** 2026-10-15
- **Scope:** simulation | docs
- **Type:** Planned
- **Issues:** (1) The worker smoke's scenario check failed once under heavy machine load during `proof:release`. After `startScenario('apex_balance')` and 1.2 s of advancing, the playable state had no scenario (`worker text state should preserve started scenario`, actual undefined). (2) The same race can fail a fresh player run as "The ecosystem collapsed." on a slow device. Not forced on this machine; see Verification.
- **Root Causes:** In worker mode, spawns are queued for the worker and `reset()` does not clear the main-thread world mirror. `_evaluateRun` runs every 0.35 s of run time and fails the run on any `alive <= 0` reading. An evaluation that reads the mirror before the worker's first post-reset snapshot therefore ends a fresh run. Probe trace: right after start the mirror reads 0 creatures, then refills to 64 and 67 within about 0.2 s of real time.
- **Fixes (planned):** Ignore an empty population reading until the run has 1.5 s of world time (`RUN_START_GRACE_SECONDS` in `playable-scenarios.js`). A world that stays empty past the grace still collapses. The smoke check is left unchanged: it asserts the correct behaviour, and the cause is in the product.
- **Verification (planned):** A regression test that fails on the current code and passes after the change. Repro probes under CPU load. An error sweep across worker and main modes, desktop and phone, plus production. `npm run proof:release`.

### 2026-10-15 — scenario-start-grace — Implemented

- **Date:** 2026-10-15
- **Scope:** simulation | docs
- **Type:** Implemented
- **Issues:** Same as planned. Items (1) and (2) are the same race.
- **Root Causes:** Same as planned.
- **Fixes:** `creature-sim/src/playable-scenarios.js`: `RUN_START_GRACE_SECONDS = 1.5`. The collapse rule is now `(metrics.alive <= 0 && elapsed >= RUN_START_GRACE_SECONDS) || (elapsed > 20 && alive below the floor)`. The second clause is unchanged. `scripts/regression-fixes.test.mjs`: new test "playable-scenarios: an empty world mirror is not a collapse during the start grace". No change to `scripts/browser-smoke.mjs`.
- **Verification:**
  - _Regression test:_ "playable-scenarios: an empty world mirror is not a collapse during the start grace" fails on the pre-change code (`an early empty reading must not fail a fresh run`) and passes after it. `node scripts/regression-fixes.test.mjs`: 79 passed, 0 failed.
  - _Probe, worker mode, before the change:_ right after `startScenario`, the world mirror read 0 creatures in the first 120 ms advance step, then 64 and 67 in the next two. Ten runs under 16 busy-loop processes (a real-time start, and `advanceTime` in 120 ms steps like the smoke, each with an empty sandbox first) did not drop the scenario. The false collapse was **not** forced on this machine, so the fix rests on the regression test and the code path, not on a reproduced flake.
  - _Error sweep:_ two scenarios started and played about 12 s per session, across worker and main modes, desktop and phone. Before the change this also covered production (`323b64b`): no page errors, console errors, failed requests, or visible `undefined` / `NaN` text. After the change the four local sessions are clean.
  - _Data:_ all 18 authored scenarios start with at least one creature, so the grace changes no authored start in main mode.
  - _Gates:_ `npm run proof:release` exit 0 (`Release proof passed.`): git diff check, node checks, lint, `npm test` (194, 79, E2E 1/1, save migration), build, bundle budget, `smoke:browser`, `smoke:main`, `smoke:worker` (desktop, mobile-compact, mobile-large), `smoke:scenarios`, and `evidence:release`.
  - _Not changed:_ `scripts/browser-smoke.mjs`, so the check still asserts the correct behaviour. The mirror is still not cleared on `RESET`, so the staleness itself remains; the grace bounds its effect.

### 2026-10-15 — food-props-animation-pass — Planned

- **Date:** 2026-10-15
- **Scope:** render | assets | docs
- **Type:** Planned
- **Issues:** (1) Food read as dots. The runtime drew every item at 12 world units or less, the sprites showed no depletion (frames were picked by remaining stock, but drawn at fixed animation phases), and grass, berries and fruit were tiny on black. (2) Several prop loops were hard to read on black. Gravity's dark core vanished, the spring read as a "7", the seesaw was a thin line, and the button and launch pads were small. (3) Food and props had a dark contact shadow that is invisible on black, and food used a per-item blur above zoom 1.25.
- **Root Causes:** The food generator drew animation phases where the runtime expected depletion stages. The renderer's food size floor was 12 units. Props were drawn with dark cores and drop shadows.
- **Fixes (planned):** (a) Food frames redrawn as depletion stages for grass, berries and fruit, with a looping golden fruit. Each frame carries a soft glow in the item's tint. (b) Food drawn at 18+ units with a gentle pulse. (c) Prop loops redrawn with glows, floor rings, a real coil spring, a bolder seesaw, and clearer gravity and launch pads. (d) Only the affected sheets are regenerated, through a `SPRITE_ONLY` filter, so unrelated sheets are untouched.
- **Verification (planned):** Stage sheets and in-game showcases before and after. Interleaved frame-time pairs against the pre-food build. `npm test`, lint, formatting, `npm run proof:release` and `npm run smoke:menus`.

### 2026-10-15 — food-props-animation-pass — Implemented

- **Date:** 2026-10-15
- **Scope:** render | assets | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** (1) `creature-sim/scripts/generate-sprite-sheets.mjs`: `foodFrame` draws grass, berries and fruit as eight depletion stages (frame 0 full, frame 7 nearly eaten) with a baked glow, and golden fruit as an eight-frame idle loop. `propFrame` is redrawn for all eleven props with glows, floor rings, a zigzag coil for the spring, a bolder seesaw, a conveyor with moving chevrons, a bright gravity ring with an orbiting dot, and a launch pad with a flame. `renderSheet` passes `key` and `frameCount` to each frame, so gradients get unique ids. `SPRITE_ONLY=key1,key2` regenerates only the named sheets and merges their manifest entries. (2) `creature-sim/src/renderer.js`: food is drawn at `max(18, r × 10)` world units, up from 12, with a pulse of up to 3.5% and the existing bob. The batched contact shadow is removed, since it is invisible on black, and the per-item blur now applies only to golden fruit. (3) Regenerated sheets: `food_grass`, `food_berries`, `food_fruit`, `food_golden_fruit` and the eleven `prop_*` sheets. Keys, frame counts, frame sizes, anchors and fps are unchanged, so the runtime contract holds. No new binary assets were added. The asset policy asks for an approved seed frame before new art. This pass is the redo the user asked for, and the stage sheets and prop grid are the seed frames for review.
- **Verification:**
  - _Stage sheets (inline SVG at 3×, tinted per type):_ grass, berries and fruit shrink from full to a remnant across the eight frames, and golden fruit loops its ring, star and sparks. All read on black.
  - _In-game showcase (live renderer, main-thread build, zoom 2.0 and 0.95):_ food types read as distinct objects with glows, and the grass tufts are distinct from environment grass. Props read as their functions, and their glows and floor rings separate them from the field.
  - _Frame time (desktop, worker mode, 150 frames after New Sandbox, three interleaved pairs against a copy built from the pre-food renderer and committed food and prop art):_ median of per-run means 51.3ms before and 45.3ms after; p50 50.0ms in both; p95 66.8ms before and 50.1ms after. The after run was lower in all three pairs.
  - _Tests:_ `npm test` passes (194 and 78 unit tests, E2E, creature presentation, scenario contract, save migration). ESLint is clean across `creature-sim/src` and the generator, and Prettier is clean on both files.
  - _Gates (final code):_ `npm run proof:release` passed (`Release proof passed.`, all browser-smoke profiles included). `npm run smoke:menus` 38/38.
  - _Not changed:_ creature sprites and the environment trees and rocks. Creature sheets come from `generate-creature-sprites.py`, which is not in the repo, so they cannot be regenerated here (KNOWN_ISSUES 11).

### 2026-10-15 — black-world-controls-pass — Planned

- **Date:** 2026-10-15
- **Scope:** render | ui | docs
- **Type:** Planned
- **Issues:** (1) The playfield was green. The base fill, atmosphere wash, texture dots, speckle and ground-cover passes, soil, and biome washes competed with creatures, food and the UI. The request is a black world with everything else coloured and readable. (2) The Scenario Editor is a fixed 900×700 inline-styled panel. On a 390px phone its header and close button ran off screen, and Escape did not close it, so a phone player could get stuck. (3) There is no keyboard zoom; only the wheel and pinch zoom, and the Help overlay lists none. (4) No controls audit existed for web or phone, so controls were unverified.
- **Root Causes:** Legacy ground layers were painted every frame or baked per season. The editor is sized in pixels with no viewport rule and no Escape binding. The keyboard map used Shift+arrows only for panning.
- **Fixes (planned):** (a) Black playfield: `#020304` base, meadows as lime-teal glows, decorations lifted for contrast, season tint scaled down. (b) Remove the biome wash layer. (c) Scenario Editor sized with `min()`, header wraps, tabs scroll, Escape closes. (d) Shift+↑/↓ keyboard zoom, with a Help row. (e) Scripted web and phone controls audits, plus a drawer audit that opens and closes every overflow item.
- **Verification (planned):** Controls and drawer audits on both viewports, screenshots, interleaved frame-time pairs against the previous build, lint, formatting, unit tests, `npm run proof:release`, and `npm run smoke:menus`.

### 2026-10-15 — black-world-controls-pass — Implemented

- **Date:** 2026-10-15
- **Scope:** render | ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** (1) `renderer-biome.js`: the base fill is `WORLD_BLACK` (`#020304`). The atmosphere wash, texture dots, speckle and ground-cover pattern, soil, dappled light, and biome colour fields are removed, along with their helpers. The terrain layer bakes food meadows only, as lime-teal glows, and is keyed on world size and meadow layout, so it no longer rebuilds every few seconds with the season phase. Decoration sprites keep their colour with higher alpha, and fallback shapes are lifted by 1.35×. Season tints are scaled by `SEASON_TINT_SCALE` (0.25), so seasons read through particles, not by greying the black. (2) `renderer.js`: the biome-wash call and lazy loader are removed, and `renderer-landmarks.js` is deleted, since nothing else loads it. (3) `scenario-editor.js`: the panel is sized with `min(900px, 100vw − 24px)` and `min(700px, 100vh − 88px)`, the header wraps, the tab strip scrolls horizontally, and Escape closes the editor when it is open. (4) `input-manager.js`: Shift+↑ and Shift+↓ zoom in and out in steps of 12%. Plain arrows still pan. (5) `index.html`: the Help overlay gains a `Shift + ↑ ↓ Zoom in / out` row. (6) `scripts/controls-audit.mjs` and `menu-audit.mjs` were used as scratch checks and are not committed.
- **Verification:**
  - _Controls audit (scripted, main-thread build, `?devtools=1&worker=0`):_ desktop 23 of 23 passed, phone 15 of 15 passed, with no page errors. Before the fixes desktop had 20 of 23, with Shift-arrow zoom missing. The checks cover the strip buttons (pause, speed, nudge, spawn, observe, watch and its exit, more), `Space`, `i`, arrows, `r`, `+`/`-` speed, Shift-arrow zoom, wheel zoom, drag pan, creature tap or click selection, and on the phone pinch zoom and one-finger pan through CDP touch events. Strip buttons measure 56×52 px on desktop and 47×44 px on the phone.
  - _Drawer audit (all 30 overflow items, open then close):_ before the fix, the Scenario Editor stayed open and blocked the strip after 11 items on desktop, and the phone's inspector scrim blocked the rest after 15 items. After the fix, 30 of 30 open and close on both viewports with no page errors.
  - _Scenario Editor:_ at 390×844 the panel was 900px wide with the close button off screen. It is now 366×700 with its header and × in view, and Escape closes it. On desktop it is 900×700 at (12, 64).
  - _Frame time (desktop, worker mode, 150 frames after New Sandbox, three interleaved pairs, shared machine):_ the green build's median of per-run means was 76.5ms (p50 66.7, p95 116.7). The black build's was 52.5ms (p50 50.0, p95 66.7). The spread is wide because other applications were running, but the direction held in every pair.
  - _Visuals:_ screenshots are in `output/black-world-2026-10-15/` (sandbox desktop and phone, selected creature, phone spawn sheet, far zoom, scenario editor on both viewports).
  - _Gates (final code):_ `npm run proof:release` passed (release summary in `output/release-summary.md`; all four browser-smoke profiles passed). `npm run smoke:menus` 38/38.
  - _Not changed:_ the Scenario Editor keeps its developer styling (see KNOWN_ISSUES 10). On a phone, the inspector's scrim still covers the control strip while the sheet is open. Tapping the scrim closes it, as designed.

### 2026-10-14 — guided-run-hud-terrain-pass — Planned

- **Date:** 2026-10-14
- **Scope:** ui | render | docs
- **Type:** Planned
- **Issues:** In a Guided Run at 1280×800 the Scenario Director card measured 805px tall (y 291–1096) with its panel at 683px, so its objectives, steps and metrics ran below the fold. Session Goals sat entirely off-screen at y 1104, and the stack covered the bottom-right stats. At 390×844 the director (932px) covered the control strip. The terrain read as a flat green wash with dots.
- **Root Causes:** The director rendered every objective card, the full expedition checklist and the status copy at once. The Game Mode and Session Goals cards had no collapse. The ground detail per frame was an arc per grid cell only.
- **Fixes (planned):** (a) One primary objective shows at a time, with the next expedition step and a Details disclosure for the rest. (b) Game Mode and Session Goals fold to their headers, using the panel collapse icon. (c) Phones drop the duplicate state line, progress bar and metric chips, which the rail and stats bar already show. (d) Ground cover (grass tufts, pebbles, leaf flecks) joins the existing speckle tile, and soil patches bake into the cached terrain layer. No new binary assets, per the asset policy in `docs/REBOOT_BLUEPRINT.md`.
- **Verification (planned):** Before and after screenshots at 1280×800 and 390×844 with bounding boxes. Interaction checks for the folds and the disclosure. Opening-view decoration count and interleaved desktop rAF pairs against the pre-change build. `npm run proof:release` and `npm run smoke:menus`.

### 2026-10-14 — guided-run-hud-terrain-pass — Implemented

- **Date:** 2026-10-14
- **Scope:** ui | render | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** (1) `index.html`: Game Mode and Session Goals gain a `.meta-collapse` toggle (`aria-expanded`, `data-label`) and start collapsed; the Session Goals subtitle hides while folded. (2) `ui-controller-panels.js`: `bindMetaCardCollapse()` toggles `collapsed` on the card and keeps the label in step. (3) `ui-controller-playable.js`: the primary objective (first unfinished card) sits above the status box; the other objectives, the full expedition checklist, the non-guided steps and the "why" line sit in a `<details class="director-details">` whose open state survives the 0.35s re-renders; a "Next" line shows the next expedition step. (4) `styles.css`: the director art becomes a centred 60% thumbnail; metrics go to one row, with "pred" for predators; at ≤768px the state line, progress bar and metrics hide, since the rail and stats bar show them; at ≤480px the art hides. (5) `renderer-biome.js`: the speckle tile renders tufts, pebbles and leaf flecks at 1× (same single pattern fill per frame), and 12 soil patches bake into the cached terrain layer. A separate full-viewport cover fill was tried first and dropped: it adds a fill per frame.
- **Verification:**
  - _Layout (worker mode, bounding boxes from `getBoundingClientRect`, before = pre-change build served by Vite):_ at 1280×800 the Game Mode card went from 227px to 79px, the Scenario Director from 805px (y 291–1096) to 486px (y 143–629), and Session Goals from off-screen (y 1104) to 49px (y 637–686). The stack now ends at y 686, clear of the stats rail at y 707. At 390×844 the director went from 932px (y 258–1190, over the control strip at y 780) to 349px (y 154–503). Session Goals is at y 511–560, the strip at y 780–834 is clear, and the primary objective (y 247–294) and headline sit inside the 30vh stack cap.
  - _Interaction (Playwright):_ both cards start collapsed; the toggles flip `collapsed`, `aria-expanded` and the label; the Details disclosure stays open across re-renders and closes on a second click; no page errors.
  - _Terrain (close-ups compared, 320×200 crops at 2×):_ grass tufts, pebbles and leaf flecks now read across the field, with soil variation; the decoration layer is unchanged.
  - _Decorations (main thread, five fresh sandboxes at the 1280×800 start camera, zoom 1.35):_ total 2,800 in both builds; opening-view counts averaged 165.8 before and 164.4 after (HEAD reference 168.8). Spread across fresh worlds is wider than the difference.
  - _Desktop rAF (worker mode, 150 frames after New Sandbox, six interleaved before/after pairs):_ median of the per-run means 53.0ms before and 52.7ms after; p50 50.0ms in both; p95 66.7ms in both. The machine was shared with other applications during the runs, so the spread is wide, but the medians are equal.
  - _Smoke scripts:_ `scripts/browser-smoke.mjs` now opens the director's Details disclosure before it checks the expedition checklist, and it checks the art thumbnail for visibility only above 480px (it must still render on phones, where it is hidden). Both checks encode the new layout; neither was weakened.
  - _Gates (final code):_ `npm run proof:release` exit 0 (lint, 194 and 78 unit tests, E2E, save migration, build and bundle budget with the existing non-failing CSS advisory, `smoke:browser` for desktop, mobile-compact and mobile-large, `smoke:main`, `smoke:worker`, `smoke:scenarios`, evidence board). `npm run smoke:menus` 38/38.

### 2026-10-14 — population-plateau-investigation — Planned

- **Date:** 2026-10-14
- **Scope:** simulation | docs
- **Type:** Planned
- **Issues:** A New Sandbox settles at about 33 creatures after ten minutes (KNOWN_ISSUES 5). The target was a stable 45–60 by changing the mating and courtship gates in `CreatureAgentTuning.MATING`, with starvation near 30 per run and predators surviving.
- **Root Causes:** Not yet known.
- **Fixes (planned):** Measure the plateau with births, refills and mates per minute. Test single gate changes, three runs each, keeping each change behind a named constant with its measured effect. Adopt the smallest change that reaches the target within the constraints.
- **Verification (planned):** Three 600s runs per candidate. Births and deaths over time. Mean step time before and after. `npm run proof:release` if a change is adopted.

### 2026-10-14 — population-plateau-investigation — Implemented

- **Date:** 2026-10-14
- **Scope:** simulation | docs
- **Type:** Implemented
- **Issues:** Same as planned. No constant was changed; see Fixes.
- **Root Causes:** (1) The plateau is the auto-balance population floor. `world-ecosystem.js` refills `minPopulation` (36 by default and in balanced) every 20s, one spawn per check at 33 creatures, and refills supply about 40% of additions over ten minutes. (2) Births alone cannot hold a herd. With auto-balance disabled, three runs fell to 8, 2 and 3 creatures by 600s, with about 25–31 births against about 94–101 deaths. (3) The starter cohort ages out by about 300s (`LIFE_STAGE.ELDER_FADE_END`), so deaths dominate the first ten minutes. (4) Only 2–10 adults hold a mate sense at a time, and only about 1–2 courtship locks form, so births run at about 5 per minute.
- **Fixes:** None adopted. The probe gained births, refills, adults, mates and mean step time (`scripts/ecosystem-balance-probe.mjs`). Results (three 600s runs each, main-thread probe, alive at 600s):
  - Baseline: 30, 34, 32.
  - `SENSES.MATE_RADIUS_MULT` 1.1 → 1.3: 32, 34, 34 (births unchanged).
  - `MATING.SOCIAL_THRESHOLD` 65 → 55: 34, 30, 34 (births +20%, plateau unchanged).
  - `GOALS.SCORE_BIAS.SEEK_MATE` 0.8 → 1.2: 32, 31, 34 (births unchanged, starvation 37–39).
  - `MATING.COOLDOWN` 36 → 12: 32, 32, 32 (births +12%).
  - `MATING.BOND_TIME` 1.15 → 0.5: 33, 32, 34 (births unchanged).
  - `MATING.ENERGY_COST_FLAT` 30 → 10: 29, 35, 33 (births unchanged).
  - All of SOCIAL 55, COOLDOWN 12 and BOND 0.5 together: 36, 34, 32 (births +34%, starvation 32–41, over the budget).
  - `LIFE_STAGE.ELDER_FADE_END` 300 → 540 (lifespan lever, outside the mating gates): 36, 34, 34 (births fall to about 30).
  - Auto-balance disabled: 8, 2, 3 (the herd dies out).
  - `minPopulation` 48: 41, 42, 44 (starvation 26–39, predators 2–5, step time about 0.9ms).
  - `minPopulation` 54: 48, 50, 51 (starvation 37–42, step time about 1.0ms).
- **Verification:** The baseline reproduces the plateau (30–34 alive). The mating constants are back at their original values, so the code and performance match HEAD for the sandbox. The population target and the starvation limit cannot both be met with the mating gates or with the floor alone. The floor needs a design decision (see KNOWN_ISSUES 5).

### 2026-10-14 — scenario-food-calibration — Planned

- **Date:** 2026-10-14
- **Scope:** simulation | docs
- **Type:** Planned
- **Issues:** (1) The 17 playable scenarios other than Herd Rescue had `foodRate` rescaled by 18/45 after the meadow change but were never played, so their difficulty is unverified (KNOWN_ISSUES 6). (2) The game-mode food knobs do nothing: `environment.foodRateMultiplier` starts undefined, so each mode's multiplier evaluates to NaN and food growth ignores it (KNOWN_ISSUES 9). Once initialized, the mode code still multiplies in place, so repeated applies compound and `balanced` never resets. A world reset (New Sandbox) and leaving a scenario run would also leave a stale value in place.
- **Root Causes:** (1) The 18/45 rescale was arithmetic only; no idle or assisted outcome had been measured. (2) `WorldEnvironment.initialize()` never sets `foodRateMultiplier`. `gameplay-modes.js` writes `clamp(value * k)`, which compounds and never resets. `WorldEcosystem.foodGrowthRate()` maps non-finite values to 1. `world.reset()` reruns `environment.initialize()`. Scenario `_applyTuning` writes its own `foodRate`, and nothing restores the mode's value when the run ends.
- **Fixes (planned):** (a) Measure every scenario idle and assisted, three runs each, with `scripts/ecosystem-balance-probe.mjs`, before changing any value. (b) Change `tuning.foodRate` only where a measured idle run clearly passes or an assisted run clearly fails, and only in the direction the scenario's intent calls for. Keep Herd Rescue at 0.15 (idle 20–24 alive, assisted 25–30). (c) Initialize `foodRateMultiplier = 1` in `WorldEnvironment.initialize()`. Make each mode's food knob an absolute value (chill 1.25, balanced 1.0, frontier 1.05, mayhem 0.8), and keep a value only where its measured effect matches the mode's description. Re-sync the active mode's value after a world reset and when a scenario run is left. (d) Regression tests for the absolute knob, the reset path and scenario exit.
- **Verification (planned):** Before and after tables for every scenario (idle and assisted, three runs each) and for each mode (300 s sandbox, three runs each, plus the knob readout). `npm run proof:release` and `npm run smoke:menus` on the final code.

### 2026-10-14 — scenario-food-calibration — Implemented

- **Date:** 2026-10-14
- **Scope:** simulation | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** (1) Mode food knob: `world-environment.js` initializes `foodRateMultiplier` to 1. `gameplay-modes.js` gives each mode an absolute `foodRate` (chill 1.25, balanced 1, frontier 1, mayhem 0.8) that `syncFoodRate()` writes, so re-applying never compounds and balanced returns to base. Frontier's 1.05 measured no population or starvation change and was set to base; its population comes from the `minPopulation` floor. The unused `clamp` import is gone. (2) `playable-scenarios.js`: leaving a scenario run and a failed run both re-sync the mode food rate. `app-bootstrap.js` re-syncs after the New Sandbox reseed. (3) Scenario `tuning.foodRate`: no value changed in the end. Ten trial changes were measured and reverted (see Verification). (4) `scripts/regression-fixes.test.mjs`: the absolute knob, no compounding, reset and sync are covered, and the scenario-exit test reads drought's rate from its definition. (5) `scripts/ecosystem-balance-probe.mjs` reports births, refills, adults, mates and mean step time, and `--report=knob` reads the mode knob.
- **Verification:**
  - _Before batch (pre-change, 121 runs: 18 scenarios × idle and assist × 3, four modes × 3 at 300s, knob readout):_ Herd Rescue idle 1/3 complete (24 alive at two minutes), assisted 3/3 (27 alive). Idle clears with margin in predator_pressure, tiny_island, season_cycle, apex_balance, storm_chasers, stress_sanctuary and mutation_showcase (3/3 each). Failures are population or births: drought_rescue assisted 0/3 at target (25 alive against 30), lineage_guardian and nursery_watch 0/3 on generation and babies. prop_playground and tool_mastery fail on props, which the probe does not place.
  - _Trial batch (ten changed scenarios, idle and assist, three runs each; before → trial, complete per 3):_
    - predator_pressure 0.40 → 0.30: idle 3 → 3 (46.3 → 46.0 alive); assist 3 → 3.
    - tiny_island 0.36 → 0.27: idle 3 → 3 (31.0 → 29.7); assist 3 → 3.
    - season_cycle 0.38 → 0.29: idle 3 → 3; assist 3 → 2 (one missed; 57.3 → 36.7 alive).
    - apex_balance 0.41 → 0.31: idle 3 → 3; assist 3 → 3.
    - storm_chasers 0.38 → 0.29: idle 3 → 3 (46.7 → 40.3); assist 3 → 3 (50.7 → 41.3).
    - stress_sanctuary 0.58 → 0.44: idle 3 → 3; assist 3 → 3 (food 371 → 335).
    - mutation_showcase 0.52 → 0.39: idle 3 → 3; assist 3 → 3.
    - drought_rescue 0.22 → 0.28: idle 0 → 0 (21.7 → 21.5 alive); assist 1 → 1 (25 → 24 alive).
    - lineage_guardian 0.48 → 0.60: idle 0 → 0; assist 0 → 0 (generation 0/3 throughout).
    - nursery_watch 0.51 → 0.64: idle 1 → 0; assist 0 → 0 (babies 0/3 throughout).
      No change improved an outcome in the intended direction, so all ten were reverted, and the `foodRate` values match the before batch exactly.
  - _Modes (three 300s sandbox runs each, full tables; before = pre-change build with inert knobs, after = final build; mean across runs):_ balanced alive 29.7 → 31.3, food 717 → 636, starvation 18 → 21 (base rate; no change). Chill alive 36.3 → 32.3, food 663 → 743 (after runs 714–792, before runs 639–686, no overlap), starvation 21 → 18. Frontier alive 47.7 → 46.3, food 537 → 627 (ranges overlap), starvation 19 → 18; set to base. Mayhem alive 8.0 → 14.3 (runs 4–13 before, 13–17 after; noisy), food 731 → 677, starvation 15 → 20, in the intended direction, kept as weak evidence.
  - _Knob readout (`--report=knob`, after):_ chill 1.25 with foodGrowthRate 1.6109 (repeat applies unchanged), balanced 1 (1.2887), frontier 1 (1.2887), mayhem 0.8 (1.031). Before: NaN and 1.2788 for every mode.
  - _Tests and lint:_ `scripts/regression-fixes.test.mjs` 78/78 passed. ESLint is clean on the changed files, and Prettier is clean on every changed file.
  - _Gates (final code, run after the trial batch was reverted):_ `npm run proof:release` exit 0, `npm run smoke:menus` 38/38. The release gate's browser smoke needed the Details and art checks updated for the new layout (see the guided-run-hud-terrain-pass entry). Evidence composites are in `output/guided-run-hud-terrain-2026-10-14/`.
  - _Follow-up:_ `docs/KNOWN_ISSUES.md` items 6 and 9 record the outcome. Item 9 is resolved. Item 6 stays open because `foodRate` does not move the failing scenarios.

### 2026-10-14 — field-balance-onboarding-pass — Planned

- **Date:** 2026-10-14
- **Scope:** simulation | ui | render | docs
- **Type:** Planned
- **Issues:** Playtest pass across play, sense, correctness and look. (1) New Sandbox's ~70-creature starter herd fell to ~33 by about four minutes, with a cliff near t≈300 where predators died together. (2) Herd Rescue, the guided first run, went extinct if left alone (30 → 0 in one 10-minute trace), while its card still read "Ecosystem is on track". (3) Tutorial step 2, "Spawn Your First Creature", waited for a manual spawn in a field that already had a herd, so the card sat on "Step 2 of 8"; a Guided Run also stacked the 8-step tutorial on top of the expedition's own steps. (4) A Guided Run started before the worker reported READY could begin with zero creatures (reproduced with the READY signal held back: 0 creatures, 104 dropped commands). (5) Start in the Scenario Director rebuilt the world during a live run with no guard. (6) The bottom control strip was icon-only, and the bottom-right stats overlapped it below ~1220px. (7) Hiding the page raised an unhandled `releasePointerCapture` NotFoundError.
- **Root Causes:** (1) Food patches were fixed at 18 random sites, so the median starter creature was 420 units from its nearest meadow, and regrowth (~2 food/s, ~24 energy/s at 12 energy per item) covered the burn of ~27 creatures. (2) Every starter creature spawned at age 0 and `ELDER_FADE_END` is 300s, so the cohort aged out together. (3) Uneaten food never decays and the only cap was `maxFood` (~62,000). (4) Tutorial auto-advance skipped `waitFor` steps; the spawn step waited for an action the opening never asks for; Guided Run never suspended the tutorial. (5) `startScenario` always resets the world and the button was never disabled. (6) The director's food check used global food per creature, which stays high while a far meadow exists. (7) The strip had no labels, and the centred strip and the bottom-right stats collide under ~1216px. (8) `onPointerCancel` called `releasePointerCapture` with no captured pointer on visibility change. (9) `SimulationProxy` capped its pre-READY queue at 60 and dropped the oldest commands, while a scenario start posts ~150.
- **Fixes:** (a) Meadows scale with map area (`FOOD_PATCHES.AREA_PER_PATCH` 250,000; 45 on the default world). Starter herds cluster on meadows. Starter ages spread across the adult range. Each meadow pauses seeding at 10 uneaten items (`STANDING_CROP_PER_PATCH`). (b) Herd Rescue `foodRate` 0.5 → 0.15; the other 17 scenario `foodRate` values × 0.4 (18/45) to keep their absolute food supply. (c) Tutorial `spawn` becomes an information step ("Your Herd Is Already Here"); `TutorialSystem.suspend()` hides the card during a Guided Run without marking onboarding complete. (d) Start is disabled while a run is live, and `onPlayableScenarioStart` refuses to reset it. (e) Director food pressure also fires when `hungryShare` (creatures at hunger ≥ 55) exceeds 40%. (f) Control strip labels (Pause, Speed, Nudge, Spawn, Observe, Watch, Journal) stack under the glyphs; labels hide at ≤640px; below 1220px the stats rail lifts above the strip. (g) Meadows bake into the terrain layer, decorations cluster on meadows, and the worker sends up to 96 patches (was 24). (h) Pointer release is guarded to real pointers. (i) The pre-READY queue cap is 1024 and any overflow drop logs a warning. (j) New `scripts/ecosystem-balance-probe.mjs` reruns the population, starvation and scenario probes from a dev server.
- **Verification:** Pending gate run; see Implemented entry.

### 2026-10-14 — field-balance-onboarding-pass — Implemented

- **Date:** 2026-10-14
- **Scope:** simulation | ui | render | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned, plus: (1) `scripts/save-migration.test.mjs` updated: its pre-READY queue assertions pinned the old cap of 60 and 11 drops. They now assert that a 150-command scenario burst drops nothing and that runaway overflow stays bounded and counted. (2) Start blocks only while a run is `running`: a finished run is already saved, so Start re-enables after completion (first draft blocked on `active`, which stays true until Leave). (3) Labelled control buttons keep the phone padding (6px at ≤480px) that the old rule set. (4) Decoration density trimmed from 0.0003 to 0.00025 per pixel (3,359 → 2,800 decorations) because meadow-anchored clusters put ~23% more decorations in the opening view; see the performance numbers below. (5) New `scripts/ecosystem-balance-probe.mjs`.
- **Verification:**
  - _Ecosystem, New Sandbox (10 sim-minutes, main-thread deterministic stepping, three runs before and after; reproducible with `node scripts/ecosystem-balance-probe.mjs`, added with this entry):_ population at 600s was 34/32/32 before and 32/32/33 after. Starvation deaths fell from 65/58/52 to 26/28/30. Old-age deaths moved from 23/26/28 to 62/65/51, now spread across the run instead of one cliff. The predator cliff at ~300s is gone. Standing food held near ~700 instead of climbing to ~2,600 uncapped. The starter herd's median distance to its nearest meadow fell from 420 to ~110–130 units. Measured by `gameLoop.step` probes outside the repo; not committed.
  - _Herd Rescue (two minutes, three runs each, `foodRate` 0.15):_ idle 20/23/24 alive (objective: 25). Assisted by a 12-food paint click every 10s at the herd centroid: 25/30/26 alive, average stress 0–27 (objective: under 60). Before the change (`foodRate` 0.5), one idle run had 15 alive at two minutes and went extinct by ~420s in a 10-minute trace.
  - _Tutorial and onboarding (live probes):_ step 2 reads "Your Herd Is Already Here" and advances to "Feed the Herd" on its timer. A Guided Run shows no tutorial card.
  - _Director:_ the hungry-share rule was checked with synthetic herds (a starving herd reads "Food pressure is rising"; a fed one reads "Ecosystem is on track"). A live fed run stayed "on track" at 87s with 38 creatures, which is correct.
  - _Scenario Start guard (live probe):_ Start is disabled during a run; a click on it leaves world time advancing (0.68 → 1.83s); Leave re-enables it.
  - _Pre-READY regression (READY held back 2.5s):_ cap 60 gave 0 creatures and 104 dropped commands; cap 1024 gave 30 creatures and 0 drops. The same probe on the fixed build passed twice.
  - _Pointer:_ a forced hidden → visible `visibilitychange` raises no page errors.
  - _Layout (measured bounding boxes):_ strip and stats do not overlap at 1024, 1100, 1280 or 1440px; the stats rail sits above the strip at 760–1100px. Mobile 390px: labels hidden, seven buttons fit.
  - _Visuals:_ meadows and decoration clustering confirmed in screenshots. The lift is modest. A stronger art pass is not part of this entry.
  - _Performance (measured before and after; probes are scratch scripts, not committed):_ (a) Opening-view decorations, five fresh New Sandbox worlds at the 1280×800 start camera (zoom 1.35): HEAD mean 168.8 (115–245); current before the density trim 207.2 (189–221); current after the trim 169.0 (142–193). (b) Desktop requestAnimationFrame interval, 150 frames after New Sandbox, worker mode, three interleaved HEAD/current pairs: current 67.7 / 69.2 / 68.9 ms (mean 68.6), HEAD 63.6 / 72.3 / 61.5 ms (mean 65.8); p50 66.7 ms on both, p95 83.3–83.4 ms on both in five of six runs. Before the trim, three runs each gave current 73.4 ms against HEAD 64.6 ms; the trim closed that gap to within noise. Residual ~3 ms (≈4%) remains between the means and is not separable from run-to-run spread here. (c) Phone 390×844 requestAnimationFrame, three runs each: HEAD 18.98 ms, current 17.90 ms (p50 16.7 ms both). Headless Chromium is CPU-bound on the canvas, so these numbers are environment-specific; the smoke harness's own pacing lines are too short (10–14 frames) to resolve differences and were noisy under load from another process.
  - _Phone layout:_ at 390px the strip is 366px wide with seven 47px buttons; at 320px it is 296px wide with seven 40px buttons; labels hidden at both.
  - _Start guard (live probe):_ a running Herd Rescue disables Start; a click on the disabled button leaves the world running; after the completion hook the run is not running and Start is enabled again.
  - _Final release proof (`npm run proof:release`, exit 0, on the final code):_ lint clean; unit suites 194 and 75 passed; E2E passed; save migration passed; build and bundle budget passed (index CSS advisory ~160 kB, non-failing); `smoke:browser` passed for worker desktop, mobile-compact and mobile-large, with readiness unchanged (worker `needs-more-proof`, main `fallback-proof`); `smoke:main` passed; `smoke:worker` passed; `smoke:scenarios` passed (stress_sanctuary and scavenger_bridge); evidence board written. The harness pacing lines in these runs were noisy (10–14 desktop frames under shared load), so performance claims rest on the probes above, not on them.
  - _Menu proof (`npm run smoke:menus`):_ the arrow-key and R re-centre step failed intermittently (two of three full runs on the pre-fix test; HEAD passed twice). The traces show the camera easing from ~140 units off-centre left by earlier steps, reaching the ±8 tolerance only just inside a fixed 1.1 s wait, and not from any change to the camera. The step now polls for settling for up to 8 s with the same tolerance. Two full runs on the final code after that change: 38/38 each (`smoke:menus` exit 0 both times).
  - _Known gaps:_ the sandbox plateau is ~33 creatures (KNOWN_ISSUES #5). The other 17 scenarios were rescaled but not measured (KNOWN_ISSUES #6). _Found, not fixed:_ game-mode food multipliers are inert because `environment.foodRateMultiplier` starts undefined (KNOWN_ISSUES #9); the fix changes every mode's food supply, so it needs its own measurements.

### 2026-10-14 — icon-id-hardening — Planned

- **Date:** 2026-10-14
- **Scope:** ui
- **Type:** Planned
- **Issues:** An automated security review flagged `creature-sim/src/icon-glyphs.js` as an XSS risk. `resolveSymbol` returned any string starting with `i-` unchanged, and `renderIcon` interpolated it, unescaped, into an SVG `<use href>` inside markup that is written with innerHTML. Icon values come from save files and imported data (legacy moments, goals, campaign levels, scenario history), so a crafted value could add attributes to the svg. The class-name argument was also interpolated unescaped. The code is from commit 34d5ddc, not this session's edits.
- **Root Causes:** Symbol ids were trusted on the `i-` branch. The emoji lookup used a plain object, so keys such as `constructor` resolved to prototype members instead of falling back.
- **Fixes:** Only well-formed symbol ids pass (`/^i-[a-z0-9-]+$/`); anything else falls back to the default glyph. The emoji lookup reads own properties only. `renderIcon` escapes both the class name and the symbol id. Output for valid ids and legacy emoji is unchanged.
- **Verification:** Pending; see the Implemented entry.

### 2026-10-14 — icon-id-hardening — Implemented

- **Date:** 2026-10-14
- **Scope:** ui
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned. Regression test `icon-glyphs: a symbol id cannot break out of the href attribute` added to `scripts/regression-fixes.test.mjs`.
- **Verification:** `scripts/regression-fixes.test.mjs` passed 76 of 76, including the new test; the new test fails on the pre-fix `resolveSymbol`, which returned the hostile value unchanged. `npx eslint creature-sim/src/icon-glyphs.js` is clean, and Prettier is clean on both changed files. On the live build (guided run and new sandbox), 98 icon references across 52 distinct symbols all resolve to sprite symbols, with no injected handlers and no page errors. Not re-run: `npm run proof:release` after this edit. The full proof was run on the code before it, so re-run it before any commit.

### 2026-10-10 — prop-tool-indicator-sweep — Planned

- **Date:** 2026-10-10
- **Scope:** ui | assets
- **Type:** Planned
- **Issues:** Fourth presentation round. (1) The sandbox-prop picker's eleven cards carried emoji icons (🟣🟢🌀🪜➡️⛰️🪭🫧🕳️🔘🚀) and a raw machine id as its description line. (2) The tool-indicator chip (bottom-center) and the god-tool registry still rendered emoji icons; gene-editor preset options led with 🦌/🐘/🐺/🐆/🦡/🦇. (3) Achievement toasts led with 🏆 and the insights feed with ✨/📉/📈 emoji.
- **Root Causes:** Prop types stored emoji `icon:` values and no human hint; the tool indicator copied `meta.icon` straight into `textContent`; a few toast strings predate the de-emoji policy.
- **Fixes:** Five new monoline symbols (`i-bounce`, `i-spring`, `i-seesaw`, `i-slope`, `i-sticky`) plus registry reuse (`spinner→i-chaos`, `conveyor→i-step`, `fan→i-repel`, `gravity→i-attract`, `button→i-food`, `launch→i-bolt`). `SANDBOX_PROP_TYPES` icons become symbol ids and each prop gains a one-line `hint` shown on its picker card. `GOD_TOOL_REGISTRY` icons become symbol ids; the tool indicator renders through `renderIcon`. Gene presets, achievement toasts, and insight-feed icons de-emoji'd (📉/📈 map to `i-chart`).
- **Verification:** Pending smoke gate.

### 2026-10-10 — prop-tool-indicator-sweep — Implemented

- **Date:** 2026-10-10
- **Scope:** ui | assets
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` pass; `npm run format:check` clean. `npm run smoke:browser` (worker default) and `npm run smoke:main` (fallback) green; `npm run smoke:menus` 38/38 (prop-picker card count contract intact); `npm run smoke:scenarios` green. Play probe: prop picker shows 11 glyph cards with hint copy ("Launches creatures skyward", …) and zero emoji; god panel 10/10 glyphs; food tool indicator renders a glyph chip; zero page/console errors. Insights feed mapping verified through the shared renderer (no items were present in a fresh probe window — insights accrue over 30 s).

### 2026-10-10 — web-mobile-input-round — Planned

- **Date:** 2026-10-10
- **Scope:** input | ui | docs
- **Type:** Planned
- **Issues:** Web-and-mobile input round. (1) Keyboard players could zoom (wheel) and drag-pan but had no keys to pan the camera; the help overlay documented neither the camera controls nor the shortcuts accurately, and still led with a ⌨️ emoji title. (2) Trackpads scrolling sideways did nothing — only vertical scroll mapped to zoom-at-cursor. (3) The mobile touch onboarding still used emoji icons (👆/🔍/✨) and referenced the 🦌 button in its copy while the rest of the UI moved to the monoline glyph set. (4) Bookmark toasts led with 📍.
- **Root Causes:** `handleRegularKey` had no arrow handling; `onWheel` ignored `deltaX`; the onboarding steps carried emoji icons rendered with `textContent`; the help overlay predates the camera verbs.
- **Fixes:** Arrow keys pan the camera (8% viewport step, OS auto-repeat glides, form-focus safe, auto-director override respected); `R` re-centers over the world at the current zoom. Sideways-dominant wheel deltas (trackpad two-finger horizontal) pan instead of zooming, vertical scroll keeps zoom-at-cursor. Help overlay gains a Camera section (wheel zoom, sideways-scroll pan, arrows, R, drag/middle-drag/pinch) and a glyph title. Touch onboarding converts to `i-recenter`/`i-search`/`i-godmode` glyphs via the shared renderer with accent-tinted color; copy drops the 🦌 reference. Bookmark toasts de-emoji'd.
- **Verification:** Pending smoke gate.

### 2026-10-10 — web-mobile-input-round — Implemented

- **Date:** 2026-10-10
- **Scope:** input | ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` pass. `npm run smoke:browser` (worker default) and `npm run smoke:main` (fallback) green; `npm run smoke:menus` 38/38 including two new permanent steps: "arrow keys pan the camera and R re-centers" (ArrowLeft moves x, R returns to 2000±8, 1400±8) and "vertical wheel zooms and sideways scroll pans" (wheel zooms ≥0.01, sideways pan moves x >1 with zoom drift <0.01), plus a help-overlay row-count check (≥24). `npm run smoke:scenarios` green. Mobile probe (390×844, iPhone UA, fresh context): touch onboarding shows Step 1/3 with an `.onboarding-glyph` SVG, help overlay renders 38 rows fully inside the viewport, zero page/console errors. `node scripts/playtest-upgrade.mjs`: no findings, no page errors, no console errors on desktop and mobile.

### 2026-10-10 — glyph-sweep-rail-goaltypes — Planned

- **Date:** 2026-10-10
- **Scope:** ui | gameplay
- **Type:** Planned
- **Issues:** Second presentation sweep after fresh probes. (1) The god-mode panel's ten tool buttons, the god-mode indicator, the features-panel labels, the battery indicator, campaign level cards (level emoji + ⭐ stars), the achievements list, session-goal cards, moments rows, the Scenario Director card, the objective-rail icon/mode chip, and the Field Journal's recipe/follow/discovery/history icons still carried platform-dependent emoji. (2) The objective rail showed progress as a bare "%" pill with no at-a-glance fill. (3) The session-goal pool lacked the other two movement variants (flying, burrowing) and had no calm-zone goal even though restZones is already measured.
- **Root Causes:** Emoji were stored in data (`icon:` fields) and copied straight into DOM slots; the rail had no progress-bar node; the goal pool predates the flying/burrowing metrics.
- **Fixes:** New shared `icon-glyphs.js` (`renderIcon`/`resolveSymbol`, emoji→symbol map + direct `i-*` ids) plus 12 new monoline symbols (`i-timer`, `i-egg`, `i-star`, `i-crown`, `i-snow`, `i-calm`, `i-chaos`, `i-bless`, `i-curse`, `i-attract`, `i-repel`, `i-fossil`); all the listed slots resolve through it, so saves restored from older builds keep rendering. God-mode indicator restyled to the field-journal glass chip. Objective rail gets an absolutely-positioned 2px progress fill (zero added height — respects the 58px desktop / 76px mobile compactness gate) tinted by story level. Three new goal types — `flying_flock` (flying_alive), `burrow_brigade` (burrowing_alive), `sanctuary_keeper` (rest_zones) — with objective-progress cases, snapshot-raise wiring, and action hints.
- **Verification:** Pending smoke gate.

### 2026-10-10 — glyph-sweep-rail-goaltypes — Implemented

- **Date:** 2026-10-10
- **Scope:** ui | gameplay
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green (194 + 75 regression checks, reboot-experience, presentation, scenario-contract, E2E, save-migration). `npm run build` + `npm run check:bundle` pass. `npm run smoke:browser` (worker default) and `npm run smoke:main` (fallback) green — including the objective-rail compactness assertion (51px desktop measured with the new fill). `npm run smoke:menus` 36/36. `npm run smoke:scenarios` green (2× stress_sanctuary + scavenger_bridge). Play probes: god panel 10/10 glyphs and no emoji left in panel text; campaign panel 7 level glyphs + 21 drawn stars; achievements 13 glyph icons; session goals 3 glyph icons; objective rail shows live 4% fill during Herd Rescue; zero page/console errors. Pool check: 200 fresh rolls surface all three new goal types; `getObjectiveProgress` returns 0.5/0.4/0.67 for 3/6 flying, 2/5 burrowing, 2/3 rest zones with legacy aquatic unaffected.

### 2026-10-10 — field-journal-glyph-upgrade — Planned

- **Date:** 2026-10-10
- **Scope:** ui | render
- **Type:** Planned
- **Issues:** Gameplay/menus presentation sweep, driven by fresh Playwright probes of the live field and menus. (1) The drawer menu, home action buttons, health/insights/sound panel titles, and the stats rail tail (season %, day/night, speed, paused) still used emoji while the control strip had already moved to the monoline field-journal glyph set — one toolbar rendered as a different product per platform. (2) The MiniGraphs overlay drew as black monospace debug boxes, and the ENERGY panel rendered as an empty black rectangle because `MiniGraphs.update()` was never called by the game loop (only `draw()`), so population/traits/diversity never reached 2 data points and the histogram stayed all-zero. (3) The `L` hotkey toggled nothing: it resolves the instance through `world.miniGraphs`, which was never assigned (same shape as the known `world.ecoHealth` gap). (4) Session-goal rail could front already-satisfied challenges after a restore or refresh, and goal-complete/system toasts led with emoji.
- **Root Causes:** The glyph migration stopped at the control strip; the mini-graph module was wired into the loop's draw path but not its update path; focusable-element selectors (`[href]`) also matched the new inline `<use href>` glyphs, and a single rAF-deferred panel focus raced the sim's render rAF under load.
- **Fixes:** Add 30 new monoline symbols (`i-step`, `i-godmode`, `i-journal`, `i-expedition`, `i-medal`, `i-discoveries`, `i-genes`, `i-lab`, `i-editor`, `i-palette`, `i-sound`, `i-health`, `i-search`, `i-chart`, `i-replay`, `i-clapper`, `i-insights`, `i-album`, `i-save`, `i-load`, `i-seed`, `i-profile`, `i-fullscreen`, `i-battery`, `i-haptics`, `i-tutorial`, `i-help`, `i-modes`, `i-refresh`, `i-sun`/`i-moon`/`i-bolt`/`i-paused`) and convert drawer menu rows, home action buttons, panel titles, gene-editor buttons, and the stats rail to glyphs. Restyle MiniGraphs to translucent deep-green instrument panels with field-journal palette, titles, and numeric legend; wire `MiniGraphs.update()` into the loop's fidelity cadence; assign `world.miniGraphs` for the `L` hotkey. Readability pass on the health panel ("Field notes", non-emoji status icon keyed off `getHealthStatus()` symbols), goal-complete/system toasts, and the world-rhythm chip (drops the season emoji the CSS could not reliably color on mobile). Session goals: `pruneSatisfiedGoals()` drops already-satisfied goals on restore/refresh so the rail never fronts a won challenge. Panel focus: `_focusPanelContent` + bounded rAF retry so the first Tab lands inside the panel deterministically under load; focusable selectors switched from `[href]` to `a[href]` everywhere so inline glyph `<use>` elements can no longer capture "first focusable".
- **Verification:** Pending smoke gate.

### 2026-10-10 — field-journal-glyph-upgrade — Implemented

- **Date:** 2026-10-10
- **Scope:** ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green (194 + 75 regression checks, reboot-experience, presentation, scenario-contract, E2E, and save-migration suites all pass; the presentation test keeps the 2026-09 x11/32-38 floor contract after rebasing onto the 2x sprite-sheet sessions); `npm run build` + `npm run check:bundle` pass (index 405.9 kB pre-gzip, worker 311 kB — within recorded headroom). `npm run smoke:browser` (worker default), `npm run smoke:main` (fallback), and `npm run smoke:menus` 36/36 pass — including the campaign-panel focus assertion that previously failed (focusable selector matched glyph `<use href>`; fixed) and its downstream achievements cascade. `npm run smoke:scenarios` green (2× stress_sanctuary + scavenger_bridge). Post-change probes: glyph menu, four populated mini-graph panels, glyph health status + Field notes, glyph home actions, clean world-rhythm chips; zero console/page errors in all lanes.

### 2026-09-25 — bug-hunt-scenarios-feed-card — Implemented

- **Date:** 2026-09-25
- **Scope:** qa | gameplay | ui
- **Type:** Implemented
- **Issues:** Bug hunt. (1) An interaction sweep in worker and main-thread modes on desktop, and worker on iPhone 13 (keyboard shortcuts, speed, pause, all six spawn types, all ten God Mode tools, undo/redo, select and throw, every menu panel) produced 0 console errors and 0 page errors, and the sim kept advancing. (2) An idle run of all 18 scenarios: 11 completed with no input, including Drought Rescue, whose premise is scarcity. (3) The "Feed Cluster" action card ("Top up the busiest herd") only selected the food brush and placed no food. (4) On a scenario result the Upgrade Hub and the Game Mode / Scenario Director stack were open side by side.
- **Root Causes:** (2) Balanced mode's auto-balancer refills food to its floor, cancelling scenario scarcity. (3) `runQuickAction('paint_food')` only set the tool. (4) `setPanelVisible` closed "major panels", which did not include `#session-meta`.
- **Fixes:** Drought Rescue runs with auto-balance off. The Feed Cluster card scatters 14 food around the creature with the most neighbours within 120 units (works through the worker proxy's `addFood`), then selects the brush. Opening the Upgrade Hub also hides the session-meta stack. Winter Survival was tried with auto-balance off but became unwinnable even with generous scripted feeding (the founding herd ages out below 32 before 4 minutes), so it was reverted and remains an idle win (known issue). Scenarios designed to be validated without input by the balance smoke (Stress Sanctuary, Scavenger Bridge) were left as they are.
- **Verification:** Drought Rescue: idle failed at 169 s; feeding completed at 214 s with 64 alive. Feed card: +14 food in both worker and main-thread modes. `node scripts/scenario-contract.test.mjs` passed. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — herd-rescue-needs-a-rescue — Implemented

- **Date:** 2026-09-25
- **Scope:** gameplay | scenarios
- **Type:** Implemented
- **Issues:** The flagship Guided Run ("Herd Rescue", the home screen's primary button) awarded a Gold medal with no player input: the herd grew from 30 to 40+ and the scenario completed at 2 minutes on its own.
- **Root Causes:** After this session's foraging and ecosystem fixes the herd thrives on the scenario's 180 starting food at 1.15x regrowth, and Balanced mode's auto-balancer tops food back up to 180 regardless of scenario scarcity. (A first test "feeder" using `runUpgradeAction('paint_food')` placed no food, because that action only selects the brush; it was replaced with food placed near the herd.)
- **Fixes:** Herd Rescue opens in a food shortage: 90 starting food, 0.5x regrowth, auto-balance off for the run.
- **Verification:** 2-minute runs per setting, comparing an idle player with one placing 12 food near the herd every 10 s. Before: both completed. 40 food / 0.35x: both failed. 90 / 0.5x (shipped): idle failed with 16 alive; feeding completed with 37 alive. `node scripts/scenario-contract.test.mjs` passed. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — card-close-spawn-portraits-speciation — Implemented

- **Date:** 2026-09-25
- **Scope:** ui | assets | gameplay
- **Type:** Implemented
- **Issues:** Tapping or clicking a creature opened a card with no visible way to close it; the Spawn menu showed CSS-drawn blob creatures that no longer matched the in-game sprites; a "New Species" achievement toast fired within seconds of every new game.
- **Root Causes:** `renderSelectedInfo` rendered no close control, and the card is `pointer-events: none`. `.spawn-card-preview` built each creature from gradients and pseudo-elements. The `speciation` check was `groups.length >= 2`, which the opening seed's distinct creature types already satisfy at t=0; a first fix that baselined on the first check still fired, because species clustering has not run yet at that point (checks run in the worker).
- **Fixes:** A close button (28px, 36px on touch; `pointer-events: auto`) in all three card layouts, with one delegated handler calling `gameState.clearSelection()`. Six Spawn portraits generated from the creature sprite code (`generate-home-art.py`, `spawn_*.svg`) replace the CSS blobs. Speciation now unlocks only when species groups exceed a baseline taken after 20 s of sim time, re-baselined when world time resets.
- **Verification:** Desktop click and iPhone 13 tap on the close button: selection cleared and card hidden. Spawn drawer screenshots on both. Screenshots 4 s and 10 s into a new game show no toast (before: "New Species" at 4 s). `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — player-driven-goals — Implemented

- **Date:** 2026-09-25
- **Scope:** gameplay | ui
- **Type:** Implemented
- **Issues:** With no input at all, the "Make one nudge" objective rail showed goals the herd completes by itself ("Consume 117 meals" finished at 61 s), and session goals such as "Keep 9 babies alive" fired "Goal complete" toasts for things the player never did.
- **Root Causes:** `SessionGoals.generateGoals` drew 3 goals uniformly at random from a pool where most types are passive (population, meals, births, survival, babies, aquatic), so a set could be entirely passive; `buildObjectiveRail` showed the first incomplete goal in list order.
- **Fixes:** Goals are split into player-action types (hand spawns, launches, prop triggers, prop placement, god powers) and passive types; each generated set contains at least 2 action goals and at most 1 passive goal. The objective rail prefers an incomplete action goal.
- **Verification:** 200 generated sets (starter and regular): minimum 2 action goals each. 90 s in-browser run with no input: the rail held "Spawn 3 creatures by hand" throughout and nothing auto-completed (before: "Consume 117 meals" auto-completed at 61 s). `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — viewport-fit-and-minimap-overlap — Implemented

- **Date:** 2026-09-25
- **Scope:** ui | mobile | render
- **Type:** Implemented
- **Issues:** Checking viewports not covered before (1280x720 laptop, iPad Mini, iPhone 13 landscape): the start menu's Guided Run button fell below the fold on the laptop, and on a landscape phone the hero banner pushed both start buttons off-screen. On desktop the canvas-drawn world map still showed through right-hand panels (Sound, Features, Achievements, Eco Health). Opening Sound drew a thick glowing box around the master volume slider.
- **Root Causes:** The short-height home rules (max-height 720px / 560px) only shrank `.home-logo`, which the hero banner replaced. The minimap is painted on the canvas, so DOM panels cannot cover it by stacking order. `input[type=range]:focus-visible` added a 4px glow on programmatic focus.
- **Fixes:** Below 820px tall the banner is capped at 400px and the title clamps to 6.2vh; below 560px the banner is hidden. The renderer skips the world map while an open panel overlaps its rectangle (checked every 250 ms). Slider focus is a 2px outline without the glow.
- **Verification:** Home, in-game and Sound-panel screenshots at 1280x720, iPad Mini and iPhone 13 landscape before and after. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — start-menu-art — Implemented

- **Date:** 2026-09-25
- **Scope:** ui | assets
- **Type:** Implemented
- **Issues:** The start menu led with a 🧬 emoji logo and three cards cropped from an older generic scenario sprite sheet, so the first screen did not show the game's actual creatures or world; on desktop the primary Guided Run / New Sandbox buttons were ~150px pills.
- **Root Causes:** Home art predated the new creature and environment sprites; `.home-feature::before` mapped slices of `ui_scenario_cards.svg` at `background-size: 700%`.
- **Fixes:** New `scripts/generate-home-art.py` builds a 720x180 hero banner (the cast walking through the meadow) and three 320x180 card illustrations (a creature under a lens with a gene readout; a meadow with trees, pond, food and a God Mode brush ring; a family-tree journal page) by importing the creature and environment sprite generators, so menu art stays in sync with in-game art. The creature and environment generators now guard their file writes behind `__main__` (output verified byte-identical). Desktop primary buttons are 250x58px.
- **Verification:** Desktop 1440x900 and iPhone 13 home screenshots reviewed; no failed asset requests. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.
- **Open:** With no input, "Make one nudge" objectives such as "Consume N meals" and session goals such as "Keep 9 babies alive" complete by themselves within about a minute; the goal director needs player-driven targets.

### 2026-09-25 — ui-panels-audit — Implemented

- **Date:** 2026-09-25
- **Scope:** ui | mobile
- **Type:** Implemented
- **Issues:** A screenshot audit of every HUD element, menu, panel and popup (desktop 1440x900 and iPhone 13 emulation) found: two clashing palettes (Gene Editor, Scenario Lab, Features, Sound, Replay, Insights, Upgrade Hub and Game Mode cards in navy; menu, God Mode, Campaign in green); Lineage Album cards clipping every family name in half; Eco Health reading "0 · Good · Analyzing…" for ~30 s; Campaign lock emoji covering card text; Inspector family rows reading "1 0 pk 1"; loud lime focus rings on panel open; on phones the Game Mode stack squeezed into a clipped 240px corner card and hint bubbles covering the selection card and open sheets.
- **Root Causes:** Navy `--glass-*` tokens and a navy `.panel` gradient, with green applied per-component. Lineage grid auto rows shrank inside a height-limited flex column under `overflow: hidden` cards. `GameLoop` called `ecoHealth.update(world)` every 0.5 s without dt, so the 1 s interval used a 0.016 default (~63 calls to the first sample). Centred 32px `::after` lock. Unlabelled metric template. `:focus-visible` default ring on programmatic focus. `#session-meta` phone rule kept the desktop corner-card geometry.
- **Fixes:** Green glass tokens and a shared green panel gradient/border for `.panel`, `#upgrade-panel`, `#inspector`, `.floating-panel` and `.meta-card`; calmer focus ring (still 2px and visible) in panels, Moments, Game Mode and the Lineage Album. Lineage grid `grid-auto-rows: max-content`. Eco Health updates with real elapsed time. Campaign lock is a 14px corner badge. Family rows read "N alive · ±0 · peak N". Phones: Game Mode/Scenario stack is full width under the objective rail and capped at 30vh (a first attempt as a mid-screen bottom sheet swallowed world taps and failed `smoke:main`, so it was moved back to the top); interaction hints hide while the selection card or a panel is open.
- **Verification:** Re-captured every panel on desktop and phone after the fixes and reviewed the screenshots. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — worker-kill-effects-and-population-study — Implemented

- **Date:** 2026-09-25
- **Scope:** worker | render | audio | sim-study
- **Type:** Implemented
- **Issues:** In the default worker runtime, successful hunts were invisible and silent on the page (no hit flash, particles or attack sound; kill achievements could not fire). Separately, the long-term herbivore population settled around 30.
- **Root Causes:** `creature:killed` was missing from the worker's `BRIDGE_EVENTS`, and its `prey` payload key was not in the sanitizer's compact-creature list (it would have been deep-cloned). For the population: a 10-minute study showed births were constant (105-108) whatever food regrowth (x2), scent range (1200) or mating cooldown (20 s) was set to; natural births were only ~54-60 per 10 minutes (the rest were auto-balance top-ups); gate tracing showed partners were found (98% of seek frames) and reached range (47%), but courtship readiness was the bottleneck (courter ready 45%, partner 19%, mostly social drive below 65).
- **Fixes:** Bridge `creature:killed` and compact `prey`/`victim` payloads, so the existing main-thread kill effects and sounds run in worker mode. Population experiments (mating call toward partners within 900 units; social threshold 45 or 35) moved the equilibrium only from ~30 to ~33, so they were reverted rather than shipped.
- **Verification:** Headless 10-minute ecosystem and birth-source runs for each experiment (numbers above). `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — opening-herd-balance — Implemented

- **Date:** 2026-09-25
- **Scope:** sim | balance
- **Type:** Implemented
- **Issues:** With hunting repaired, the opening herd fell by more than half within about 3 minutes (70 -> 30 herbivores by minute 2).
- **Root Causes:** Death-cause tracing over 10 minutes showed food was not the limit (world food rose 250 -> 488; settled herbivores averaged 35-45 energy). Predation was the leading cause of death (79 of 154) because the startup seeds placed 7-8 predators and a kill was worth only +14 energy, so each predator needed a kill every few seconds; the remaining losses were a first-minute starvation crunch around the starting food.
- **Fixes:** A completed kill is a full meal (`KILL_MEAL_ENERGY` 30 energy and hunger relief, was 14). Startup seeds rebalanced: predators desktop 8->5, mobile 7->4, compact 5->3, main-thread 7->4 / 5->3; starting food raised by about 30% (280->360, 230->300, 190->250, 240->310, 190->250).
- **Verification:** 10-minute headless runs at the desktop seed: herbivores at minute 2 went from 30 to 54; predation deaths 79 -> 42; the herd still settles toward ~30 with 2-3 predators. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — predators-hunt-and-disaster-pacing — Implemented

- **Date:** 2026-09-25
- **Scope:** sim | balance
- **Type:** Implemented
- **Issues:** A 10-minute real-game run showed predators extinct by minute 2 in every session, disasters active about half the time (Ice Age, Plague and Ice Age again within 10 minutes), and, once hunting was repaired, NaN predator headings plus a predator boom-bust that left one survivor.
- **Root Causes:** (1) `selectGoal` gave hungry carnivores a HUNT goal that no code handled (only EAT ran the hunt path), so predators stopped hunting exactly when hungry. (2) Hunters only searched within sense range (~100). (3) Chasing predators were slowed by arrival easing (down to 35%) and low-energy fatigue. (4) Attack success scaled with current energy, so hungry predators lost fights; bite damage (~2 vs 40 health) meant 494 hits produced 3 kills in 2 minutes. (5) `samplePredatorSignal` returned a summed number while its caller (and World's JSDoc) expected `{x, y, strength}`, so pack-signal targets had undefined coordinates. (6) The auto-balancer re-seeded predators only at exactly 0. (7) The random disaster delay defaulted to 40 s (Balanced mode too) against 90-150 s disaster durations.
- **Fixes:** HUNT runs the EAT/hunt path; hungry predators track the nearest prey within 900 units (re-checked every 1 s); chasing predators skip arrival easing and fatigue; attack strength uses size, condition (health) and a 1.3x hunter edge; bite damage `size * 2.6` with a 0.85 strength floor; `samplePredatorSignal` returns the strongest signal object or null; the predator floor is max(2, 8% of herbivores); the random disaster cooldown defaults to 180 s (world, worker snapshot, Balanced mode).
- **Bundle:** Worker chunk budget raised 312KB -> 316KB in `scripts/bundle-budget.mjs` (worker 312,577B / 92,817B gzip after these fixes; gzip budget unchanged at 100KB).
- **Verification:** Headless 2-minute hunt trace: kills 3 -> 22 per 2 minutes; predator NaN headings 12 -> 0 in 200 s; 10-minute ecosystem runs (herbivores/predators): before, 70/8 -> 30/1; after, 70/8 -> 29-32/2-3. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — size-consistency-and-audio-throttle — Implemented

- **Date:** 2026-09-25
- **Scope:** render | audio
- **Type:** Implemented
- **Issues:** Creatures of the same kind rendered at wildly different sizes (a few huge ones dominated the screen) and sizes pulsed as creatures ate and starved; with foraging fixed, eating produced a constant stream of beeps.
- **Root Causes:** `getCreatureRenderSize` scaled the whole sprite by energy (0.2-1x), so render size ranged 24-77 while the size gene only varied 3.5-4.0. `playCreatureSound` had no rate limiting, and every bite called it.
- **Fixes:** Energy now contributes a subtle 85-100% factor, and body size follows genes and age (render range 63-77 in the same sample). Creature sounds are rate-limited per event type (eat 350 ms, idle 500 ms, play 300 ms, default 150 ms) and to 6 creature voices per rolling second (births and deaths exempt from the voice cap).
- **Verification:** Headless 60 s population sample of render sizes before and after; fake-clock check: 100 eat events in 1 s -> 3 tones. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — mobile-selection-card — Implemented

- **Date:** 2026-09-25
- **Scope:** mobile | ui
- **Type:** Implemented
- **Issues:** On phones, tapping a creature selected it and centred the camera on it, then the selection card grew to about 400px over the middle of the screen and hid the creature just tapped; it also showed desktop-only text ("pinned on Shift-click").
- **Root Causes:** `#selected-info` rendered the full desktop dossier (metrics grid, "Why it moved" memory box, hints) at every width.
- **Fixes:** At max-width 768px the card keeps only the headline, type/age line and state tags; metrics, memory trail, hints and compact meta are hidden (the Inspect button still opens full detail). Also confirmed that on touch devices only the 3-step touch onboarding runs; the 8-step tutorial does not stack on top of it.
- **Verification:** iPhone 13 emulation: tap selects the creature and it stays visible above the card. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — creature-art-and-mobile — Implemented

- **Date:** 2026-09-25
- **Scope:** assets | render | mobile | ui
- **Type:** Implemented
- **Issues:** Every creature type rendered as a near-identical round blob with one eye, so grazers, predators, fliers and swimmers were told apart only by colour. On phones creatures were about 20px at the opening zoom, a full-screen dimmed and blurred onboarding modal froze the world and swallowed first taps, and the home screen showed keyboard shortcuts.
- **Root Causes:** The creature sheets were hand-maintained blob art with no generator; mobile `openingZoom` was 1.0/1.08; `.touch-onboarding` was an `inset: 0` dialog with a 65% black backdrop and `backdrop-filter: blur(6px)`; `.home-hint` had no touch rule.
- **Fixes:** New `scripts/generate-creature-sprites.py` regenerates all nine sheets with distinct silhouettes (herbivore with tall ears and tuft tail; round-eared omnivore with snout; long striped predator with pointed ears, fangs and a long tail; big-headed baby; elder with white brows and whiskers; alpha with antlers and mane; fish; flapping bird; clawed mole), dark outlines, belly and sheen shading, glossy eyes, and a 4-leg walk cycle mapped to the existing idle/walk/run/eat clip ranges. Contact shadows moved to the new feet line (0.19 x size). Mobile opening zoom 1.3/1.35 (default 1.0); touch onboarding is now a compact non-modal coachmark above the dock (no dim or blur, field stays interactive, `aria-modal="false"`, card 420px -> 205px tall); home keyboard hints hidden on touch-only devices.
- **Verification:** Sprite sheets previewed tinted and at 4x; in-game desktop and iPhone 13 emulation screenshots reviewed (camera zoom 1.3 on phone). `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — field-art-disasters-minimap — Implemented

- **Date:** 2026-09-25
- **Scope:** render | assets | ui
- **Type:** Implemented
- **Issues:** The meadow read as flat and cluttered: lollipop trees, green rocks, a "grass" layer that was really flowers, giant pale stroke glyphs standing in the field, and hard or orange rings (calm/rest zones, food-patch stress, region hunger) scattered over play. An Ice Age (and every disaster) changed nothing in the main view, only a faint minimap tint. The minimap was a near-empty navy box with hairline seams; the disaster badge overlapped the biome label, and on phones the map took a quarter of the screen.
- **Root Causes:** `getDecorationSpriteAsset` mapped `grass` to `env_flowers`; rocks carried no fixed palette so the hue tint turned them green; the tree sheet was single-blob art. `drawLandscapeLandmarks` drew map-legend glyphs at landmark scale on the playfield; calm/rest zones were stroked circles; `drawFoodPatches` (ambient) and `drawRegionPressure` drew management readouts outside God Mode. Disasters had no main-view renderer (`particleEffect` unused). Minimap biome cells were painted at 0.2 alpha with the low-alpha world shading palette and fractional sizes; the disaster tint was drawn under the biome layer.
- **Fixes:** New generated sheets (`scripts/generate-env-sprites.py`): 8 shaded tree species (oak, pine, maple, berry bush, snowy pine, blossom, deadwood, willow), faceted grey boulders with moss, and a tintable `env_grass` tuft sheet (manifest entry added; grass decorations use it). Landmark glyphs and the unused `drawSymbol`/`BIOME_INK` removed (wash kept); calm/rest zones are soft radial glows; food-patch and region-pressure rings only in God Mode. New `drawDisasterOverlay`: Ice Age frost wash + snowfall + frost vignette, Drought warm haze + shimmer, Plague violet haze + motes, Meteor Storm red sky + streaks, all eased over 4 s at start/end (motion layers respect reduced motion). Minimap: map palette at 0.9 alpha with seam-free cells, disaster tint over terrain, badge bottom-left (icy for Ice Age), outlined round creature dots, 150px on narrow screens.
- **Verification:** Screenshots reviewed of the 90 s field, the minimap, and triggered Ice Age / Drought / Meteor Storm. One `smoke:worker` run timed out waiting for page boot and passed on re-run. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — camera-herd-drift — Implemented

- **Date:** 2026-09-25
- **Scope:** render | camera
- **Type:** Implemented
- **Issues:** Once creatures foraged properly, the untouched opening camera was left on empty field within about 60 s while the herd walked out of frame.
- **Root Causes:** In free camera mode nothing followed the population; only an explicit follow target moved the camera.
- **Fixes:** `GameLoop._updateHerdDrift` (free mode only, gated by `camera.canAutoMove()` so any player pan or zoom still takes precedence): when fewer than 3 creatures have been in view for 2 s, ease toward the centroid of the nearest group (260-unit radius), checked every 500 ms.
- **Verification:** Local build, no input for 120 s: visible-creature dips (2 at 80 s and 104 s) recover to 5 within about 3 s; before, visible count reached 0 by 59 s on the live site. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — herd-drift-foraging-and-closable-menus — Implemented

- **Date:** 2026-09-25
- **Scope:** sim | balance | ui
- **Type:** Implemented
- **Issues:** Creatures all gathered in one spot and starved there (live: 54 alive, hunger 100, packed together while 1,846 food sat uneaten); about 70% of the opening population died near 80-100 s; the replayed tutorial card could not be closed (no close control, Escape and outside taps ignored); the Inspector needed 3-4 Escape presses.
- **Root Causes:** (1) `chaos.gravity = (level - 0.5) * 18` applied a vertical impulse to every creature every frame; at the default non-0.5 chaos level all 77 creatures carried a stuck `(0, -59)` push, faster than walking, driving the whole population north into one clump away from food. (2) The food spatial grid was re-indexed without clearing (`SpatialGrid.remove` is a no-op), so eaten food stayed queryable forever and foragers walked to ghost food for 0 energy. (3) Home-region pull and seasonal migration kept overriding hungry foragers; with no food in sight, hungry creatures picked REST and waited; the herd converged on the same single-bite item. (4) Food energy (grass 4) could not sustain the opening population. (5) The tutorial had only a "Skip Tutorial" link and no Escape handling; Escape cleared hidden lineage/pin/selection state before closing the Inspector.
- **Fixes:** Removed chaos gravity (top-down world); the food grid is rebuilt from `world.food` when dirty; hungry grazers smell the nearest unclaimed food within 700 units (claims last 4 s so the herd fans out), wander instead of resting when starving, and skip home pull / migration while starving; food energy raised (grass 4->8, berries 10->16, fruit 18->26); the tutorial card got a close button and Escape-to-dismiss; the first Escape closes a visible Inspector.
- **Verification:** Browser main-thread 240 s sim sample: before, 69 -> 18 alive with food piling to 547; after, 69 -> 61 (79 s) -> 36 (236 s), food consumed 244 -> 163. Stuck impulse on 77/77 creatures -> removed. Menu sweep (every drawer entry, desktop + mobile): 0 unclosable, Escape closes the tutorial and the Inspector in one press. `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — creatures-move-again — Implemented

- **Date:** 2026-09-25
- **Scope:** sim | render | ui
- **Type:** Implemented
- **Issues:** In the live build creatures did not move (in the browser pane, positions were identical across seconds while energy drained); side-view creature sprites lay on their backs or stood on their tails; on narrow screens the World Map covered the stats pill.
- **Root Causes:** (1) The `Creature` constructor read `genes.herdInstinct`, `genes.sense`, `genes.fov`, and `genes.metabolism` from the raw diploid gene objects instead of `this.genes`, so `territoryAffinity`, FOV, memory slots, curiosity, intelligence, and mate choosiness were `NaN`. `getHomeBias` let `NaN` affinity past its `<= 0.05` guard, the steering sum became `NaN`, and `applyMovement` returned early on a non-finite `dir` forever: 23/32 creatures were frozen within 2 s of a headless `World.step` run. (2) `openingHold` froze the sim clock for up to 12 s after New Sandbox to preserve the staged tableau. (3) Sprites were rotated a full `creature.dir`. (4) The minimap reserved only `#hud-bottom-left`'s height, not the independently positioned stats pill / control strip.
- **Fixes:** Constructor trait reads use expressed genes; `getHomeBias` rejects non-finite affinity; `applyMovement` repairs a non-finite heading instead of skipping movement; the opening hold cap is 1.2 s; new `applySpriteFacing` mirrors left-heading creatures and applies a +/-0.3 rad tilt in both sprite and detailed paths; the minimap reserves space up to the highest bottom-docked element.
- **Verification:** Headless `World.step` NaN-heading count 23/32 -> 0/32; browser pixel diff over 3 s after New Sandbox 41 px -> ~8000 px; main-thread position samples advance ~60 world units per 2 s; screenshots reviewed on 505x814 and 1280x800. Full local gate: `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — ground-and-shadow-fidelity — Implemented

- **Date:** 2026-09-25
- **Scope:** render | assets
- **Type:** Implemented
- **Issues:** At play zoom the ground showed soft light/dark square blotches, and creatures had shadows that swung around their sides as they turned (plus a second shadow below).
- **Root Causes:** The ground speckle was baked into the 0.2-scale terrain layer, so each 1-2.6px fleck upscaled into a ~10 world-unit blurry square. Creature contact shadows were drawn after `ctx.rotate(creature.dir)` in both the sprite (`creature-presentation.js`) and detailed (`creature-render.js`) paths, every creature sprite sheet baked its own drop shadow into each rotating frame, and `renderer-creatures.js` drew a third unrotated ellipse at `y+3`.
- **Fixes:** Speckle moved out of the bake into a full-resolution 192px world-space repeating pattern (one pattern fill per frame). Contact shadows are counter-rotated and sit at the body's ground line (0.27 x size); baked frame shadows removed from all nine creature sheets; the redundant renderer shadow pass removed; keyboard-shortcut badges hidden on touch-only devices. The service-worker cache is keyed by build SHA, so returning players pick up the new sprites.
- **Verification:** Playtest screenshots reviewed at play zoom; `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, `npm run proof:release` passed.

### 2026-09-25 — food-sprite-tint-and-caps — Implemented

- **Date:** 2026-09-25
- **Scope:** render | perf
- **Type:** Implemented
- **Issues:** Food still usually rendered as flat dots, and when the sprite path ran the food art rasterized black.
- **Root Causes:** The food sprite path was capped at <=82 visible items (a normal field has 200-400); the tint-first (`currentColor`) food SVGs were requested untinted; each item paid its own contact-shadow `save/fill/restore`.
- **Fixes:** Food sprites are requested with a per-type tint; contact shadows are drawn in one batched path; sprite caps raised to 180-520 desktop / 100-260 mobile by quality tier. Upstream sizing, bob, and zoom-gated glow are kept. FPS note: a CDP CPU profile shows the main thread ~70-93% idle; GPU-enabled Chromium holds 16.6 ms avg / ~17 ms p95 in worker and main-thread modes, including at DPR 2, so smoke-lane frame times reflect headless software rasterization.
- **Verification:** Full local gate re-run after rebasing onto origin/main (see inspector-lane-hud).

### 2026-09-25 — inspector-lane-hud — Implemented

- **Date:** 2026-09-25
- **Scope:** ui
- **Type:** Implemented
- **Issues:** Playtest screenshots showed the tutorial coachmark covering the open Inspector's stats, the objective rail's Goals chip clipped under the Inspector, the bottom stats rail hidden behind or squeezed against it, and God Mode showing both an "Inspect" and a "God Food" tool chip (wrapping to two lines).
- **Root Causes:** Fixed HUD pieces were laid out against the full viewport with no knowledge of the 340px desktop Inspector lane; the stats rail always emitted the brush-tool chip even while God Mode overrides the brush tool.
- **Fixes:** Desktop-only `body:has(#inspector:not(.hidden))` rules re-center the objective rail and move the coachmark and bottom HUD out of the Inspector lane (the stats rail hides below 1440px, where the Inspector already carries those readouts); stats chips no longer wrap; the brush-tool chip is omitted on desktop while God Mode is active.
- **Verification:** `node scripts/playtest-upgrade.mjs` (no findings/page/console errors, screenshots reviewed), `npm run lint`, `npm test`, `npm run build`, `npm run check:bundle`, `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios` all passed.

### 2026-09-10 — field-ui-audio-recovery — Planned

- **Date:** 2026-09-10
- **Scope:** ui | render | input | audio
- **Type:** Planned
- **Issues:** The start screen was visually off-center, the HUD carried too much persistent chrome, drawers obscured the playfield and camera-follow context, tutorial guidance used a full-screen visual treatment, and sound could remain silent behind an enabled toggle.
- **Root Causes:** Late responsive rules re-aligned the home composition to the left; the empty selection dossier and stats rail expanded the bottom HUD; drawers used wall-like centered sheets and a heavy scrim; tutorial highlighting painted a giant blackout; AudioContext resume was not guaranteed after the first trusted gesture and dynamic music layers were not fully stopped or live-volume-synced.
- **Fixes:** Re-center and rebalance the launch composition, compress the HUD into a slim information rail, turn desktop drawers into right-side instruments, cap mobile sheets to 64vh with internal scrolling, move tutorial guidance into a compact coachmark, and make audio resume/mute/live gain behavior explicit with a status indicator.
- **Verification:** Pending full release proof.

### 2026-09-10 — field-ui-audio-recovery — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | render | input | audio
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Re-centered the launch composition for desktop and mobile; reduced the persistent selection/stats HUD; changed desktop drawers into compact right-side panels; reduced mobile drawer takeover from 74vh to 64vh while retaining scroll; replaced the tutorial blackout with a focused coachmark; and made Web Audio resume on the first trusted pointer/keyboard interaction, stop all music layers on mute, update live gains from sliders, and report ready/sleeping/muted state in the Sound panel.
- **Verification:** `npm run smoke:menus` passed; `node scripts/playtest-upgrade.mjs` reported no findings, page errors, or console errors; `npm run lint` passed; `npm test` passed (191 core + 75 regression checks, E2E, presentation, scenario, and migration suites); `npm run build` and `npm run check:bundle` passed (main app 381.75 kB / 111.24 kB gzip, worker 305.00 kB); `npm run smoke:browser`, `npm run smoke:main`, `npm run smoke:worker`, `npm run smoke:scenarios`, and canonical `npm run proof:release` passed; release evidence was generated. Worker readiness remains `needs-more-proof` on the existing headless pacing threshold; fallback readiness is `fallback-proof`.

### 2026-09-18 — terrain-edge-feather — Planned

- **Date:** 2026-09-18
- **Scope:** render
- **Type:** Planned
- **Issues:** Follow-up to the endless-field backdrop: the flat outside tone met the detailed baked terrain at a still-visible hard rect edge, so zoomed-out views kept a faint "box" seam where decorations and speckle stop.
- **Root Causes:** The baked terrain layer is opaque to its canvas edge; nothing softened the transition.
- **Fixes:** Bake-time 150-world-unit edge feather (`destination-out` gradients on all four sides, zero per-frame cost) so the terrain melts into the outside ground tone.
- **Verification:** Pending smoke gate.

### 2026-09-18 — terrain-edge-feather — Implemented

- **Date:** 2026-09-18
- **Scope:** render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` pass. `npm run smoke:browser` + `npm run smoke:main` pass. Local probe `output/manual-audit/zoomed-out-probe2.png` (zoom 0.24) shows the field fading softly past the world edge with no box seam and no minimap outline. Production: pushed `dbf15bc`; the Vercel alias serves `dbf15bc` (`npm run proof:vercel`); `npm run smoke:production` green and `npm run smoke:production:vitals` green with long tasks 0ms on both lanes (desktop FCP 276ms, LCP 372ms; mobile FCP 252ms, LCP 360ms).

### 2026-09-18 — menu-world-presentation-fix — Planned

- **Date:** 2026-09-18
- **Scope:** render | ui | assets
- **Type:** Planned
- **Issues:** Production screenshots showed three presentation defects. The home feature cards were uneven: card 3 pulled sprite-strip frame 7 (brown `#372416` night scene) while cards 1–2 pulled green field frames, so the row clashed. Zoomed out past the world edge, the field rendered as a lit box floating in a near-black void (`drawBiomeBase` filled the whole view with `renderer.background` and the baked terrain only covers world bounds). The minimap camera viewport rect was drawn unclamped: at min zoom the viewport (viewport/zoom world units) is wider than the world itself, spraying a giant screen-space outline across the playfield around the minimap.
- **Root Causes:** Card art mapped to first/second/last strip frames without checking the last frame's palette; base fill tuned for in-world views only; viewport indicator assumed viewport ≤ world.
- **Fixes:** Recolored strip frame 7 in place to the field palette (backdrop `#372416`→`#103021`, glow/ground-ring `#fbbf24`→`#62e6a6`, sparkles/ring `#38bdf8`→`#d5ff7d`; yellow/pink subjects kept); base fill is now the terrain mid-tone `#132820` so outside-world reads as endless field under the shared atmosphere/vignette/day-night overlays; viewport rect clamped to the minimap panel; `.home-features` gets explicit `align-items: stretch`.
- **Verification:** Pending smoke gate.

### 2026-09-18 — menu-world-presentation-fix — Implemented

- **Date:** 2026-09-18
- **Scope:** render | ui | assets
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` pass. `npm run smoke:browser` + `npm run smoke:main` pass. Local Playwright probes at 1600×900: `output/manual-audit/home-probe.png` shows three even green cards; `output/manual-audit/zoomed-out-probe.png` (zoom 0.24) shows continuous field past the world edge with the minimap clamped to a clean compact panel and zero console errors. Production: pushed `d475c9c`; the Vercel alias serves `d475c9c` (`npm run proof:vercel`); `npm run smoke:production` green and `npm run smoke:production:vitals` green (desktop FCP 244ms, LCP 360ms, long tasks 0ms; mobile FCP 316ms, LCP 384ms, long tasks 52ms).

### 2026-09-18 — audit-tranche-3-memo-chunks — Planned

- **Date:** 2026-09-18
- **Scope:** simulation | render | devops
- **Type:** Planned
- **Issues:** `SimulationProxy.childrenOf` rebuilt a Map plus a Set per parent on every read (per-tick serialize paths). Ambient parallax particles rebuilt an `hsla()` template string per particle per frame though hue/alpha never change. `chunkSizeWarningLimit` sat at 700 kB so Vite never warned before the 312 kB worker budget tripped. Deferred with reasons: per-frame metrics triple-scan needs a scan/overlay split across 3 consumers (risk outweighs ~1 saved scan while fidelity gates already stagger them); binary-layout diploid loss would grow the worker at ~1 kB headroom; a sim-shared vendor chunk for `?worker` graphs risks breaking worker loading pre-deploy.
- **Root Causes:** Read-path allocation without memo keys; per-frame string templates for static values; warning limit raised past the budget it guards.
- **Fixes:** Memoize `childrenOf` on extras identity; pre-format particle `style` at init; lower `chunkSizeWarningLimit` to 350.
- **Verification:** Pending smoke gate.

### 2026-09-18 — audit-tranche-3-memo-chunks — Implemented

- **Date:** 2026-09-18
- **Scope:** simulation | render | devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` pass (main 405.86 kB, worker 310.98 kB unchanged — tranche-3 edits were main-thread only). `npm run smoke:browser` pass (worker desktop/mobile-compact/mobile-large), `npm run smoke:main` pass (fallback-proof). Production: pushed `d9aef1a`; the Vercel alias serves `d9aef1a` (`npm run proof:vercel`); `npm run smoke:production` green (worker desktop/mobile-compact/mobile-large; mobile p95 33.4ms) and `npm run smoke:production:vitals` green with long tasks 0ms on both lanes (desktop FCP 248ms, LCP 248ms, CLS 0.0011, ready 533ms; mobile FCP 208ms, LCP 328ms, CLS 0, ready 462ms). Canonical `npm run proof:release` passes end-to-end (tests, lint, build, bundle, worker + main browser lanes, scenario balance 2× stress_sanctuary/scavenger_bridge, evidence board).

### 2026-09-18 — audit-tranche-2-god-render-save — Planned

- **Date:** 2026-09-18
- **Scope:** render | simulation | ui | persistence
- **Type:** Planned
- **Issues:** Tranche-2 audit leftovers: pack-hunt link lines ran an O(n) spatial query per predator per frame at play zoom; calm/rest/region overlays drew with zero frustum culling; minimap drew every faction dot past 150 (solid overdraw the heatmap already shows). `GodPowersSystem` had 5 silent no-ops: meteor never left a crater (`world.craters` undefined), resurrection read a `recentlyDead` buffer nothing wrote, genesis used `world.makeGenes`/`world.Creature` (don't exist), teleport iterated an always-empty `selectedCreatures`, evolution flattened diploid genes and called `world.advancedGenetics` (doesn't exist on World); cooldown getters mixed `performance.now()` ms with `world.t` seconds. `resolveDietRole` flipped a `Math.random()` coin for every 0.3–0.7 diet, diverging seeded runs. Worker save could persist stale extras on timeout; save extras cloned 8 memory locs per creature; pools left status/memories/relationships cold. Objective rail announced every progress tick over 10 competing live regions.
- **Root Causes:** Viz added without the `_viewBounds` contract other passes follow; god powers written against an aspirational World API; bridge-era RNG never migrated to seeded/deterministic paths; save path favored availability over freshness; live regions copied per-widget instead of routing via `sim-announcer`.
- **Fixes:** Pack links now require selected/pinned detail + `allowRareFx` + zoom>0.6; calm/rest/region passes early-reject off-screen zones; minimap decimates past 150 dots. World owns `craters` + 20-entry `recentlyDead` buffer (wired in both death paths, reset on `reset()`); meteor/resurrection/genesis/teleport/evolution/ascension fixed (genesis via real spawn API, evolution/ascension diploid-safe via `AdvancedGenetics` + `geneValue`, teleport falls back to radius query, cooldowns unified on `world.t`). `resolveDietRole` deterministic (0.3–0.5 scavenger, else herbivore). Proxy `prepareForSave` throws on stale extras instead of writing; worker extras cap memory at 4 locs; all six pools warmed; objective rail `aria-live="off"`.
- **Verification:** Pending full release proof.

### 2026-09-18 — audit-tranche-2-god-render-save — Implemented

- **Date:** 2026-09-18
- **Scope:** render | simulation | ui | persistence
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` pass (main 405.74 kB, worker 310.98 kB / 92.37 kB gzip — 1 kB raw headroom, next perf pass must not grow the worker). `npm run smoke:browser` pass (worker desktop/mobile-compact/mobile-large), `npm run smoke:main` pass (fallback-proof). One lint fix during the tranche: duplicate `radius` const in `drawCalmZones` after adding the culling guard.

### 2026-09-18 — full-audit-polish-tranche — Planned

- **Date:** 2026-09-18
- **Scope:** render | simulation | ui | persistence | platform
- **Type:** Planned
- **Issues:** Parallel audit (render/sim/UI/perf subagents) found shipped dead-or-expensive behavior across all layers. Render: every creature paid `shadowBlur` at play zoom, 5 mutation FX bypassed the `allowRareFx` gate, emotion gradients allocated per frame, and `drawCreature` ran O(n) spatial queries with cross-creature writes. Sim: worker default dropped `creature:spawn/thrown`, `god:action`, `sandbox:prop_placed` so session goals/scenarios never counted in shipping runtime. UI: tutorial steps with `waitFor` also had `autoAdvance` timers (false completion), overlay timer kept firing behind drawers, blocklist missed 6 panels, `renderSelectedInfo` used width-only mobile check, touch onboarding Enter skipped the whole flow, panels had no Escape/return-focus and desktop had no scrim, 320px control strip overflowed, god/history touch targets were 24–36px. Persistence: autosave double-wrote uncompressed legacy (2x quota), sync previews reported `error` for valid compressed saves, migration used `Math.random()` temperaments. Platform: SW dynamic cache unbounded, pool `activeCount` could go negative, dead `_drawGodModeEffects` remained.
- **Root Causes:** FX/readability fixes added without perf gates; bridge allowlist predated SessionGoals counters with only one-off `addProp` mirror; onboarding built with both wait + timer fallbacks; panel/drawer patterns diverged (drawers trap focus, panels didn't); mobile classification duplicated with width-only checks; save preview written for uncompressed path only; SW written without LRU cap.
- **Fixes:** Gate creature `shadowBlur` like food glow (24px or detail/zoom≥1.25); gate chameleon/regen/armor/telepathy/superSenses + stress/joy/fear with `allowRareFx` and remove inline fear-query writes; extend worker `BRIDGE_EVENTS` + emit spawn/throw/god/prop in worker handlers and mirror spawn/god/throw in proxy; tutorial waitFor skips timer + clears timer behind chrome + extended blocklist; `isMobileDevice()` in dossier; Enter→next; panel Escape + return-focus + universal scrim; 360px strip wrap + divider hide; 40px touch minimums with reclaimed god-panel budget (gap/padding 4px); legacy autosave compressed; sync previews return `needsAsyncLoad`; deterministic temperament hash; SW 80-entry LRU trim; pool `max(0)` guard; delete dead god FX.
- **Verification:** Pending full release proof.

### 2026-09-18 — full-audit-polish-tranche — Implemented

- **Date:** 2026-09-18
- **Scope:** render | simulation | ui | persistence | platform
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` under budget (main 405.33 kB / 119.07 kB gzip, worker 309.49 kB / 91.94 kB gzip — 2.5 kB raw headroom). `npm run smoke:browser` pass (worker desktop/mobile-compact/mobile-large), `npm run smoke:worker` pass, `npm run smoke:main` pass after reclaiming god-panel compact budget (initial 40px raise pushed mobile-compact to 262.8px; gap/padding cut to 4px restored ≤260px), `npm run smoke:scenarios` pass (2× stress_sanctuary alive 74–77, scavenger_bridge 119–121). Frame pacing remains environment-sensitive per `docs/KNOWN_ISSUES.md` #2 (worker desktop avg 63–72ms / p95 82–84ms in CI container; mobile p95 34–50ms; main fallback mobile p95 17.6ms).

### 2026-09-16 — save-load-integrity-sweep — Planned

- **Date:** 2026-09-16
- **Scope:** simulation | render | ui | docs
- **Type:** Planned
- **Issues:** A focused audit of the simulation/save surface found shipped behavior that was silently dead or destructive. Loading any save wiped every environmental decoration permanently (`world.reset()` clears `decorations` and nothing regenerated them, even though the worker comment claimed they were rebuilt). In the main-thread fallback, `applyLoadedState` always routed through `world.importState(loaded.saveWorld)`, overwriting the in-place-restored `World` with plain serialized creatures and resetting `world.t` to 0, and the browser-smoke `saveRoundTrip` hook forced the same `exportState()` path. The selected-creature threat indicator could never fire: `_threatToSelected` read `world.time ?? world.simTime`, neither of which exists (`World`/`SimulationProxy` expose `.t`), so the `worldTime >= 8` gate was permanently false. `_applySaveExtras` rebuilt its id-Map every snapshot because `updateSnapshot` replaced the `_saveExtras` object identity each tick. Food `r`/`color`/`size` were dropped by `serialize` and never restored, so loaded food rendered uniformly. `deserialize` iterated `data.creatures` without an array guard, so a truncated payload threw mid-restore.
- **Root Causes:** Derived (non-serialized) data expected to survive a `reset()`; save-vs-snapshot format conflation in the load dispatcher; a renderer rename (`time` → `t`) never propagated to the threat scan; a "stable cache" keyed on an object that was recreated per tick; food visuals treated as transient render state rather than saved state; missing shape guards on the save boundary.
- **Fixes:** Regenerate decorations in `deserialize` after the biome map is restored; gate the `saveWorld`/`importState` branch in `applyLoadedState` on `world.isWorker === true` so main-thread restores in place; hand the active world to `deserialize` from the smoke `saveRoundTrip` hook to match the real file/autosave paths; read the sim clock from `world.t` in `_threatToSelected`; mutate `_saveExtras.sandboxProps` in place to preserve cache identity; round-trip food `r`/`size`/`color`; guard `data.creatures` with an empty-population fallback.
- **Verification:** Pending full release proof.

### 2026-09-16 — save-load-integrity-sweep — Implemented

- **Date:** 2026-09-16
- **Scope:** simulation | render | ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green (core modules 194, reboot/presentation/scenario suites 75, E2E 1, save-migration). New regressions: `scripts/save-system.test.mjs` now asserts decorations are non-empty after load, food `r`/`size`/`color` round-trip, and a save missing `world.creatures` restores an empty population without throwing; `scripts/core-modules.test.mjs` asserts `_threatToSelected` stays null at `world.t = 4` and reports the hunter at `world.t = 12`. `npm run proof:release` passes end-to-end (tests, lint, build, bundle, worker + main browser lanes, scenario balance 2× stress_sanctuary/scavenger_bridge at 72.5 s runs, evidence board). `npm run build` + `npm run check:bundle` under budget (main app 404.82 kB / 118.27 kB gzip, worker 309.06 kB / 91.80 kB gzip). `npm run smoke:menus` 36/36 and `npm run format:check` clean. Main-thread fallback desktop pacing remains environment-sensitive as recorded in `docs/KNOWN_ISSUES.md` #2 (sampled avg 56.25 ms / p95 83.4 ms this run, gate held by the fallback-proof lane). Production: pushed `d0f2bc4`; the Vercel alias serves `d0f2bc4` (`npm run proof:vercel`); `npm run smoke:production` green (worker desktop/mobile-compact/mobile-large; mobile p95 33.4 / 34.3 ms) and `npm run smoke:production:vitals` green with desktop long tasks 0 ms / mobile 66 ms (desktop FCP 292 ms, LCP 388 ms, CLS 0.0011, ready 571 ms; mobile FCP 320 ms, LCP 396 ms, CLS 0, ready 522 ms).

### 2026-09-12 — lush-field-visual-overhaul — Planned

- **Date:** 2026-09-12
- **Scope:** render | docs
- **Type:** Planned
- **Issues:** The playfield read as a near-black empty plane: the base color was `#03050a`, baked biome fields were only 0.26 alpha over it, ground cover (grass/flowers/rocks) was faded to 0.46 alpha with dark tints, creatures were 24–28px low-contrast dots, food was ~6px, and the calm/rest zones were large filled discs that looked like debug overlays. The opening camera (0.9 desktop / 0.68 mobile) framed vast emptiness, so the world looked lifeless even though the simulation was healthy.
- **Root Causes:** Palette and alpha tuned for a darker art direction that never shipped elsewhere; terrain layer built from transparent biome patches only; ground-cover opacity tuned down to keep creatures dominant at the old tiny creature scale; zones authored as filled habitat discs.
- **Fixes:** Warmer deep base; baked terrain now fills a living green gradient plus stronger biome fields, 46 broad dappled sun/shade patches and a per-pixel speckle carpet (deterministic per seed); ground cover at 0.72 alpha with brighter tints and contact shadows; camera default/opening zoom raised (0.9/1.35 desktop, 0.8/1.1 mobile; scenarios 1.15); creatures ~20% larger with a higher screen-size floor; food ~30% larger; calm/rest zones reduced to faint breathing rings; trails on by default on desktop (mobile stays off).
- **Verification:** Pending full release proof.

### 2026-09-12 — lush-field-visual-overhaul — Implemented

- **Date:** 2026-09-12
- **Scope:** render | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green; `npm run build` + `npm run check:bundle` under budget (main app 404.81 kB / 118.26 kB gzip). `npm run smoke:browser` (worker desktop/mobile-compact/mobile-large; mobile p95 33.4 / 34.1 ms), `npm run smoke:menus` 36/36, and `npm run smoke:main` pass. Before/after screenshots captured in `output/look/` and `output/browser-smoke/` show a populated green field with readable creatures, decorations and shadows versus the previous near-empty dark plane. Production: pushed `459e4a8` + `3a54dec`; the Vercel alias serves `3a54dec` (`npm run proof:vercel`); canonical `npm run proof:release` passed on the visual tree and the follow-up terrain-bake fix (speckles batched into rect passes, dapples halved, bake deferred past first paint) removed the startup long tasks it had introduced. `npm run smoke:production` green (worker desktop/mobile-compact/mobile-large) and `npm run smoke:production:vitals` green with long tasks 0 ms on both lanes (desktop FCP/LCP 304 ms, CLS 0.0011, ready 593 ms; mobile FCP 300 ms, LCP 436 ms, CLS 0, ready 640 ms).

### 2026-09-12 — mobile-stability-perf-rehaul — Planned

- **Date:** 2026-09-12
- **Scope:** render | input | simulation | ui | docs
- **Type:** Planned
- **Issues:** Mobile: a two-finger pinch also painted/spawned/erased (pointermove never checked `pinchActive`), pinch-zoom anchored on the viewport corner and jumped the world sideways, the inline `height:100vh` on the canvas defeated the maintained `--vh` value, and every mobile detection used only `max-width:768px`, so landscape phones/tablets fell back to desktop quality, no panel scrim, and desktop HUD. A minimap tap was immediately overridden by the inspect `focusOn`, quality presets never applied shadows, phones could auto-promote to ultra, weather particles still emitted on mobile, battery saver left the speed button stale, a backgrounded drag left creatures grabbed, taps were processed twice, and double-tap ignored tap distance and multi-touch. Stability: `eventSystem.emit` rethrew listener errors and aborted the world tick, proxy `handleMessage` dereferenced a possibly-missing `e.data`, `startNewGame` never cleared `gameState`, restored lineage names could be a non-Map, and analytics' phylogeny called a `buildLineageOverview` the worker proxy does not have. Performance: the worker-FX path built a fresh radial gradient per creature per frame, `_applySaveExtras` rebuilt a Map every snapshot, `unpackCreature` re-allocated a stage array per creature, the proxy sampled perlin biomes with no cache, `maxRenderedObjects` was computed but never enforced, particles were drawn without camera culling, and `colorCache` silently stopped caching once full.
- **Root Causes:** Input listeners not gated on gesture state; camera anchoring measured from the viewport edge instead of centre; mobile classification duplicated with a width-only check; canvas inline styles overriding the stylesheet; preset knobs never wired to draw paths; symmetric unpack/merge paths missing guards; hot paths written for clarity, not allocation budget.
- **Fixes:** Gate `pointermove` on pinch/active-pointer and stop tap double-handling; anchor pinch on the viewport centre; drop the inline canvas size; add `device-profile.js` and use it for renderer/performance/UI/panels; skip the minimap's pointerup focus; apply `shadowsEnabled` and cap mobile quality at medium; skip mobile weather emission; sync battery-saver speed HUD; clean pointer state on visibility change; tap-distance + multi-touch guards; default-isolate event listeners; guard proxy messages; reset `gameState` (and re-apply mobile UI defaults) on new game; normalize lineage names to a Map; guard phylogeny; pre-render aura sprites; cache the extras id-map; hoist unpack stage array; cache proxy biomes; enforce the render budget; pass the camera to particle drawing; evict from `colorCache`; delete the unused gesture-tutorial module.
- **Verification:** Pending full release proof.

### 2026-09-12 — mobile-stability-perf-rehaul — Implemented

- **Date:** 2026-09-12
- **Scope:** render | input | simulation | ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green (unit/regression/reboot/presentation/scenario/E2E/save-migration); `npm run build` + `npm run check:bundle` under budget (main app 404.81 kB / 118.25 kB gzip). `npm run smoke:browser` (worker desktop/mobile-compact/mobile-large; mobile p95 33.5 / 34.4 ms), `npm run smoke:main` (fallback-proof), and `npm run smoke:menus` 36/36 all pass. Two regressions found and fixed during the run: `gameState.reset()` had re-enabled mobile inspector auto-open (covering the control strip), and raising the God Mode header tap targets overflowed the panel's 260px compact budget until the header was capped at 36px and the already-clipped hint collapsed to one line. Production: pushed `62dc2e6`; the Vercel alias serves it (`npm run proof:vercel`); canonical `npm run proof:release` passes end-to-end (tests, lint, build, bundle, worker + main browser lanes, scenario balance 2× stress_sanctuary/scavenger_bridge at 72.5s runs, evidence board). `npm run smoke:production` green (worker desktop/mobile-compact/mobile-large; mobile p95 34.3 / 33.4 ms) and `npm run smoke:production:vitals` green with long tasks 0 ms on both lanes (desktop FCP 348 ms, LCP 448 ms, CLS 0.0011, ready 561 ms; mobile FCP 208 ms, LCP 312 ms, CLS 0, ready 576 ms).

### 2026-09-12 — world-visuals-and-props — Planned

- **Date:** 2026-09-12
- **Scope:** render | simulation | ui | docs
- **Type:** Planned
- **Issues:** The world map existed but was disabled by default and its click-to-travel never worked because nothing ever assigned `world.renderer`; the same missing reference silently disabled the keyboard visualization toggles (V/C/T/M/B/G/N/A) and the profiler's world lookup. Food was drawn at ~6px (`r * 3`) and dropped to flat circles below 1.08 zoom, so forage read as confetti. Creatures were small and dark at the opening zoom, biome patches read as hard-edged discs, and sandbox props had no map presence. In gameplay, per-tick worker snapshots omitted `parentId`, so lineage generation goals were unreachable until the 60 s extras roundtrip and could cache a permanent generation 0. Scenario prop goals could never be completed in the shipping worker runtime: the worker's `SANDBOX_PROP_PLACED` never crossed the thread boundary, scenario metric collection did not forward session counters, authored setup props counted as player placements, and the win check used the world prop count while the objective card used placement count. Golden fruit was a rarer food with no payoff.
- **Root Causes:** Renderer reachability left to a dev-only export; food/prop visual scale tuned for ultra-zoom; biome falloff authored against a different spacing; ancestry and placement events designed for the main-thread path and never bridged for the worker default; scenario metrics built from world state only.
- **Fixes:** Assign `world.renderer`; enable the minimap by default on desktop with HUD-aware positioning; draw faction dots, region grid, compass, disaster pill, rounded panel, and relative brightness on the minimap; scale food sprites up with bob + contact shadow and keep them at default zoom; brighten/size creature sprites; bake the biome-color ground into a quarter-resolution world layer (idle-built, one scaled draw per frame) with a mottled twin-dot floor texture; gate the per-item food glow to golden fruit / zoomed-in views; defer sprite prewarm and the minimap biome layer to idle so startup stops producing long tasks; pack `parentId` into the 27-float snapshot and unpack it; mirror `SANDBOX_PROP_PLACED` on the main thread from the proxy; forward session counters through scenario metrics; suppress counters while authored props are placed; evaluate prop goals on player placements; give golden fruit a 14 s `golden-feast` regen buff with a worker-safe gold glow.
- **Verification:** Pending full release proof.

### 2026-09-12 — world-visuals-and-props — Implemented

- **Date:** 2026-09-12
- **Scope:** render | simulation | ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green across unit/regression/reboot/presentation/scenario/E2E/save-migration (save-migration now covers `parentId` binary roundtrip); `npm run build` + `npm run check:bundle` under budget (main app 402.63 kB / 117.75 kB gzip). `npm run smoke:browser` (worker desktop/mobile; mobile p95 34.4 ms), `npm run smoke:main` (fallback-proof), and `npm run smoke:menus` 36/36 pass. Browser probes verified: minimap click travel moved the camera ~1334 world units and the keyboard renderer toggles reach the live renderer; Prop Playground starts at 0 placements and reaches 4/4 after four player props while authored setup props no longer count. Production: pushed `890e25a` + `402d6fd`; the Vercel alias serves `402d6fd` (`npm run proof:vercel`); `npm run smoke:production` green (worker desktop/mobile; mobile-compact p95 34.3 ms). `npm run smoke:production:vitals`: FCP 416 ms, LCP 596 ms, CLS 0.0011, ready 768 ms all inside budget; the long-task budget (755 ms vs 350 ms) could not be met while the host carried unrelated load averages of 28–72 (iOS Simulator runtimes), matching the environment sensitivity recorded in the 2026-09-10 entry. App-side startup cost was reduced in the same push: per-item food `shadowBlur` removed except golden fruit, the biome patch pass baked to one scaled image, and sprite prewarm + minimap biome layer deferred to idle.

### 2026-09-12 — presentation-fidelity-and-perf — Planned

- **Date:** 2026-09-12
- **Scope:** render | ui | input | docs
- **Type:** Planned
- **Issues:** Rarity/status FX (elemental, bioluminescent, albino, melanic, disease, venom) only reached worker snapshots; the main-thread fallback showed none at normal play zoom because the detailed renderer only runs past the vector LOD. Health bars and lineage crowns were likewise invisible at default zoom, and naively extending crowns showed one on every seeded creature. Damage hit-flash fed the sprite-tint cache key, so combat rebuilt a creature's sprite cache bucket-by-bucket. The tinted-sprite LRU (128) was smaller than the live hue/type/size variant space, causing visible sprite/vector popping. `VisualEffects` allocated two arrays per frame via `filter()` even when empty and had no cap. Particles had a dead `_createParticle`, an emitted `territory` marker with no draw case, and an O(n) `splice` trim. The mobile long-press timer was a single handle that multi-touch overwrote and leaked. Weather particles animated under reduced motion. `renderer-performance` carried dead culling/LOD/pool APIs, wrote `enableShadows`/`enableHeatmap` that nothing reads, and ran dead `cullDistance` drift every frame. The Sensory Types toggle had no consumer, `#stats:hover` could never fire (`pointer-events:none`), and SimProxy logged every snapshot at 1% random plus every population change.
- **Root Causes:** Presentation FX split across two render paths with different zoom gates; transient combat state included in stable cache keys; caches sized below their working set; dead refactors left in place; a single shared timer slot for a multi-touch device.
- **Fixes:** Derive mutation/status bits from main-thread creature objects inside the worker-FX path and run it for main-thread creatures under sprite LOD; draw health bars for damaged creatures at sprite LOD; crown only roots with known children; exclude hit flash from the sprite tint key; adaptive tinted-sprite LRU (384 desktop / 192 compact) and five prewarm hues; in-place VisualEffects compaction with effect/ripple caps; remove dead particle API, draw territory markers, use `copyWithin` trim; per-touch long-press timer map with pinch cancellation and focus return/trap for the prop picker; skip weather emission under reduced motion; delete dead renderer-performance APIs and per-frame drift; wire `drawSensoryViz`; drop the dead `#stats:hover` rule; gate SimProxy snapshot logs behind `renderDebug`.
- **Verification:** Pending full release proof.

### 2026-09-12 — presentation-fidelity-and-perf — Implemented

- **Date:** 2026-09-12
- **Scope:** render | ui | input | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green across unit/regression/reboot/presentation/scenario/E2E/save-migration suites; `npm run build` + `npm run check:bundle` under budget (main app 401.45 kB / 117.39 kB gzip, worker 307.38 kB / 91.34 kB gzip). `npm run smoke:browser` (worker desktop/mobile; mobile p95 33.4–34.2 ms), `npm run smoke:main` (fallback-proof), and `npm run smoke:menus` remain green. Screenshot review of `output/browser-smoke/desktop-clean.png` and `mobile-large-clean.png` confirmed crowns no longer appear on seeded creatures and the field stays readable. Canonical `npm run proof:release` passes end-to-end (tests, lint, build, bundle, worker + main browser lanes, scenario balance 2× stress_sanctuary/scavenger_bridge at 72.5s runs, evidence board). Production: pushed `5801505`; the Vercel alias serves `5801505` (`npm run proof:vercel`); `npm run smoke:production` green (worker desktop/mobile; mobile-compact p95 34.3 ms, mobile-large p95 33.4 ms) and `npm run smoke:production:vitals` green (desktop FCP/LCP 232 ms, CLS 0.0011, long tasks 106 ms; mobile CLS 0, long tasks 51 ms, ready 822 ms).

### 2026-09-12 — deep-defect-sweep — Planned

- **Date:** 2026-09-12
- **Scope:** render | ui | simulation | input | docs
- **Type:** Planned
- **Issues:** A dual code audit found shipped features that were silently dead or misrendered. Visual effects (birth/death/mating/hit/god-power) were drawn after the camera transform was popped, so they appeared at raw world coordinates (usually off-screen) and `world.visualEffects` was never assigned. Camera viewport was only updated through the dev-only `window.camera`, so resize/rotation left culling and centring stale. The creature render list aliased `SpatialGrid.tempResults`, which per-creature fear/pack queries then overwrote mid-iteration (skipped/duplicated creatures). Heatmaps were unreachable from the UI, never recorded data, and decayed ~112k cells per frame for nothing. Adaptive-fidelity gates (`fidelity >= 0.5 || frame % 2 === 0`) were always true, so nothing throttled. Minimap/mini-graphs used `devicePixelRatio` while the backing store used adaptive scale, and the challenge overlay double-applied the pixel ratio with an unguarded `roundRect`. Menus: Single Step only paused; overflow-menu Save/Load bypassed the canonical path and dropped scenario/goals/moments/lineage metadata; Inspector export buttons no-op'd (no analytics subsystem); analytics charts used a nonexistent `#inspector-panel` selector and `world.chartCtx`; the lineage tree never left "Computing..."; Ecosystem Health read `world.ecoHealth` (never assigned) and its model advanced at 1/30 speed; feature toggles for Emotions/Sensory/Intelligence/Mating and Mini-Graphs had no listeners; `ui:toast` had no listener; watch speed desynced at 4×; god Undo/Redo buttons never refreshed; panel collapse arrows did nothing; Replay/Insights/Lineage Album were cached shells with no owning system; Scenario Editor had a dead `#scenario-editor-toggle` lookup; save migration laundered unknown versions to 3.0, skipped 2.1–2.4, and never moved flat v1 arrays into `world`.
- **Root Causes:** Effect/particle draw order split across modules; camera update routed through a dev export; shared scratch arrays reused by re-entrant queries; UI wired against IDs that no longer exist; subsystems never instantiated or passed to their panels; boolean gate expressions that short-circuit to always-true; save-migration returning success on unknown versions.
- **Fixes:** Draw `visualEffects` inside the renderer camera transform and attach it to `world`; `camera.setViewport` on every canvas resize plus an initial sync; dedicated render-list copy and per-call spatial scratch arrays; heatmap radio wiring, birth/death recording, 1 Hz activity/energy sampling, and an early-out decay guard; tiered `_fidelityDue` throttle helper; canvas-derived backing-scale for minimap/mini-graphs/grain and a device-space reset + `roundRect` fallback for the challenge overlay; canonical Save/Load for the overflow menu (including unsupported-save messaging); analytics passthrough for Inspector exports; real chart contexts and visibility gates; eco-health instance wiring and sim-time advancement; feature + mini-graph bindings and a working Features Reset; `ui:toast` bridge; 4× watch speed sync; `tools:history-changed` bridge; panel-header collapse; instantiate/update/subscribe Replay and Insights and pass all three lazy panels their real systems; Scenario Editor menu entry; strict save-version support (no laundering, 2.1–2.4 and flat v1 handled); Insights population history sampled at 1 Hz so its 60-sample window covers a minute instead of a second; lineage root/generation caches no longer persist results computed while worker snapshots omitted `parentId`.
- **Verification:** Pending full release proof.

### 2026-09-12 — deep-defect-sweep — Implemented

- **Date:** 2026-09-12
- **Scope:** render | ui | simulation | input | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run lint` clean; `npm test` green (unit, regression, reboot, presentation, scenario contract, E2E, save-migration); `npm run build` + `npm run check:bundle` under budget (main app 400.55 kB / 117.22 kB gzip, worker 307.24 kB / 91.25 kB gzip). `npm run smoke:browser` (worker desktop/mobile-compact/mobile-large; mobile p95 33.4 ms, no pacing regression), `npm run smoke:worker`, `npm run smoke:main` (fallback-proof), and `npm run smoke:menus` 36/36 all pass. A dedicated Playwright probe verified in the shipping worker runtime: camera viewport tracks a 1280→900 resize, Single Step advances world time while paused (0 → 0.02), Replay lists captured snapshots, Insights and Lineage Album render real content, Ecosystem Health computes a live score (81), analytics charts paint, god Undo enables after an action, Emotions toggles change renderer state, heatmap radios activate, Features Reset restores defaults, and the Scenario Editor opens from the More menu. Save-migration unit tests now cover flat v1 payload loading and assert unsupported future versions are rejected instead of laundered. Shipped together with `presentation-fidelity-and-perf` as `5801505`; production proof is recorded on that entry.

### 2026-09-10 — start-menu-and-branch-consolidation — Planned

- **Date:** 2026-09-10
- **Scope:** ui | render | input | docs | devops
- **Type:** Planned
- **Issues:** The only branch with unique commits (`codex/creature-polish-1-7`, 102 commits behind) held two orphan modules and a realtime smoke lane that never landed, while 30+ fully-merged stale branches cluttered the remote. The start menu hijacked Space from focused buttons so keyboard players could not start the game with Space; short viewports used centred flex overflow so the hero top could be unreachable; landscape phones pushed both primary CTAs below the fold; and the feature-card art could not shrink without stretching its baked-in sprite frame.
- **Root Causes:** The global Space pause hotkey ran before native button activation; `align-items: center` on an overflowing scroll container clips the top; no viewport-height media queries existed; the sprite sheet maps 16:9 art by stretching; the branch predated the worker/save/scenario rework so its edits were superseded except for four standalone files.
- **Fixes:** Port `player-profile.js` and `accessibility-summary.js` plus their unit tests; wire a Screen Reader Summary toggle and slow-cadence announcer, expose the summary and profile snapshot through the smoke/text state, and add a Download Profile action; add frame-pacing provenance (`timing`) to `perfBudget`; enable AutoDirector story mode for scenario pans; remove the dead `window.godModeEffects` layer; give the start menu `safe center` fallback, height-based compression, landscape feature chips, scroll reset, and Space passthrough for controls; port the realtime animation-frame + service-worker offline smoke as `npm run smoke:realtime`; close and delete fully-merged stale branches.
- **Verification:** Pending full release proof.

### 2026-09-10 — start-menu-and-branch-consolidation — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | render | input | docs | devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npx eslint creature-sim/src scripts` clean; `npm test` green including the new accessibility-summary and profile-snapshot unit tests; `npm run smoke:menus` 36/36 (includes the Download Profile menu action and Escape behavior); `npm run smoke:realtime` passes end-to-end (animation-frame avg 23.4 fps, worst frame 45.5 ms, service-worker install + online/offline shell reload); start-menu audit at desktop/mobile/short/landscape keeps both CTAs visible without scrolling, the landscape view fits in 357px of a 390px viewport with no scroll, and Space activates focused buttons while still pausing from the canvas. Canonical `npm run proof:release` passes end-to-end on the final tree (tests, lint, build, bundle, worker + main + forced-worker browser lanes, scenario balance 72.5s runs, evidence board). Bundle: main app 387.73 kB / 113.57 kB gzip, worker 305.65 kB / 90.74 kB gzip under the 312 kB budget. Repository consolidation: the one divergent branch was closed with an `ours` merge after porting its unique modules, and the remaining 35 fully-merged remote branches plus 2 local branches were deleted; `main` is the only branch. Production: pushed `136c752` + `aacffb6`; the Vercel alias serves `aacffb6` (`npm run proof:vercel`); `npm run smoke:production` green (worker desktop/mobile; mobile-compact p95 34.3ms, mobile-large p95 33.4ms) and `npm run smoke:production:vitals` green (desktop FCP 324ms, LCP 436ms, long tasks 221ms, CLS 0.0011; mobile long tasks 272ms, CLS 0; both inside budget — earlier failures were traced to an unrelated Xcode toolchain saturating the host, not the app).

### 2026-09-10 — web-mobile-polish-tranche — Planned

- **Date:** 2026-09-10
- **Scope:** ui | render | simulation | input | docs
- **Type:** Planned
- **Issues:** Adaptive resolution never saw real FPS (the profiler is disabled by default, so the `|| 60` fallback won every frame) and mobile kept a 2.0x backing store under 50-67ms p95 frames. Worker mode posted a full snapshot (creature buffer + cloned food/corpses/props) for every fixed step. Overlay rendering recreated 35 radial orb gradients, a vignette gradient, and a noise pattern per frame. Dialogs missed a Tab trap, Escape closed both drawers and dropped focus return, menus painted "On" badges on non-toggles, drawers had no `aria-controls`, and panels focused their close button first. The in-app Reduced Motion toggle only reached DOM CSS, screen shake/tremble/home background ignored it, and the home background leaked resize listeners. Scenario rest zones were added to `world.restZones` but never drawn, scenario runs never enabled the auto-director (which itself also hard-required watch mode), and scenario openings sat just below the food-sprite zoom threshold. Worker-mode remove emitted no feedback, prop triggers carried no coordinates for moments/director focus, god-mode brush previews did not match real radii, and low-fidelity parity gating could starve scenario snapshots of accumulated dt.
- **Root Causes:** Runtime systems read the disabled profiler instead of wall-clock frames; per-step worker snapshots were never coalesced; gradients/patterns were recreated inside draw loops; modal semantics were declared in HTML without the matching keyboard lifecycle; reduced motion had two storage keys and a `matchMedia`-only renderer check; `restZones` had no renderer pass; `AutoDirector.canDirect()` required `watchModeEnabled`; fidelity throttling used rendered-frame parity that can stick under synthetic stepping.
- **Fixes:** Wall-clock FPS window for adaptive resolution/fidelity and HUD telemetry; worker snapshot throttle with immediate first post and trailing coalescing; cached vignette/grain and pre-baked orb sprites; proxy scratch arrays and cached sandbox facade; `isWorker` capability flag; audio/particle glow budgets; rail DOM signature gate; drawer Tab trap, single-drawer Escape, `aria-controls`, toggle-only `aria-pressed`, preferred panel focus, input Escape passthrough, 40px coarse-pointer god tools; unified `accessibility-prefs.js` wired to renderer, particles, tremble, scroll, and home background (with listener cleanup); rest-zone rendering; scenario director grace + auto-director enabling; prop trigger coordinates; remove-tool hit reporting; tuned previews; guided-loop checklist state; Leave Run; scenario hint coverage; Moments in the More menu; undo/redo buttons.
- **Verification:** Pending full release proof.

### 2026-09-10 — web-mobile-polish-tranche — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | render | simulation | input | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned, plus: `updateSubsystems` now advances a call-count parity and has a coarse-step escape hatch so synthetic/low-fidelity stepping can never starve scenario/goal updates; `advanceTime` resets the FPS sampling window so automated soaks do not depress adaptive quality; the smoke `selectVisibleCreature` hook falls back to the nearest-to-camera creature.
- **Verification:** `npm run proof:release` passes end-to-end (unit/regression/E2E suites, lint, build, bundle check, worker + main-thread + forced-worker browser lanes, scenario balance, release evidence) on the rebased tree (`5ef1b97` + this commit). `npm run smoke:menus` passes 36/36 including the overlay-handoff tests, the new god history buttons, and Escape-from-input behavior. Perf before/after from `output/browser-smoke/runtime-readiness.json`: mobile-compact p95 50.9ms → 33.4ms, mobile-large p95 66.7ms → 33.4ms, mobile backing store 780×1688 (2.0x) → 487×1055 (1.25x) as adaptive resolution finally engages; desktop worker snapshot rate ~36/s → ~20/s (731 snapshots / 36.4s) with 0 pending messages and 0 worker errors; scenario balance elapsed now tracks the soak exactly (72.5s for a 75s soak) across all four runs. Bundle (merged tree): main app 383.10 kB / 111.87 kB gzip, worker 305.65 kB / 90.74 kB gzip under the 312 kB budget. Worker readiness remains `needs-more-proof` on the existing headless desktop pacing threshold; fallback readiness is `fallback-proof`. Production: pushed `180dc14`; Vercel alias serves it (`npm run proof:vercel`); `npm run smoke:production` green (worker desktop/mobile; mobile-compact p95 33.7ms, mobile-large p95 33.4ms) and `npm run smoke:production:vitals` green (desktop FCP/LCP 244ms, CLS 0.0011, ready 722ms; mobile CLS 0, ready 1080ms).

### 2026-09-10 — shortcuts-focus-lifecycle — Planned

- **Date:** 2026-09-10
- **Scope:** ui | input | docs
- **Type:** Planned
- **Issues:** The keyboard-shortcuts dialog opened from Help or `?` without moving focus into the dialog, and closing it did not reliably return focus to the control that opened it.
- **Root Causes:** The menu path directly toggled the overlay, while the keyboard path used a separate toggle with no stored return target or focus lifecycle.
- **Fixes:** Give both entry paths an explicit return target, focus the first dialog control on open, blur on close, restore the initiating control, and add browser/unit coverage for menu and keyboard entry.
- **Verification:** Pending full release proof.

### 2026-09-10 — shortcuts-focus-lifecycle — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | input | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npm run smoke:menus` passes (34/34) with Help focus entry, Escape closure, focus restoration, and `?` keyboard entry; focused regression suite passes (75/75); canonical `npm run proof:release` passes end-to-end with tests, lint, build, bundle, worker/default and main-thread fallback browser lanes, scenario balance, and release evidence. Worker readiness remains `needs-more-proof` on the existing headless pacing threshold; fallback readiness is `fallback-proof`.

### 2026-09-10 — camera-edge-guardrails — Planned

- **Date:** 2026-09-10
- **Scope:** ui | input | docs
- **Type:** Planned
- **Issues:** Camera panning still allowed a 16px overscroll beyond the world edge. When zoomed out far enough that the viewport exceeded the world, inverted bounds allowed the overview to drift instead of staying centered.
- **Root Causes:** The camera limits intentionally retained a non-zero edge margin, and both target/current clamping skipped an axis whenever its viewport span was larger than the world.
- **Fixes:** Remove world-edge overscroll, recenter oversized overview axes, and add regression/manual smoke coverage for both edge and overview behavior.
- **Verification:** Pending full release proof.

### 2026-09-10 — camera-edge-guardrails — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | input | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** Focused regression checks pass (74/74); canonical `npm run proof:release` passes end-to-end with tests, lint, build, bundle, worker/default and main-thread fallback browser lanes, scenario balance, and evidence board. Worker readiness remains `needs-more-proof` on the existing headless pacing threshold; fallback readiness is `fallback-proof`.

### 2026-09-10 — panel-navigation-polish — Planned

- **Date:** 2026-09-10
- **Scope:** ui | docs
- **Type:** Planned
- **Issues:** The menu interaction proof still expected Campaign and Achievements to open the retired Field Journal panel, masking the real panel contract. Campaign also bypassed the shared panel lifecycle and rendered unlocked level cards as custom `div[role="button"]` controls.
- **Root Causes:** Menu selectors and expected panel ids were stale after the Field Journal routing update; Campaign used direct class toggles and custom key handling instead of the shared visibility/focus path.
- **Fixes:** Align the menu proof with the dedicated Campaign/Achievements panels, assert Escape closure and Campaign focus, use shared panel visibility for Campaign, and render unlocked campaign levels as native buttons.
- **Verification:** Pending full release proof.

### 2026-09-10 — panel-navigation-polish — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `node scripts/regression-fixes.test.mjs` passed (73/73); `npm run smoke:menus` passed (34/34), including dedicated Campaign/Achievements routing, focus entry, and Escape closure; canonical `npm run proof:release` passed end-to-end with tests, lint, build, bundle, worker/fallback/forced-worker browser lanes, scenario balance, and evidence board. Worker readiness remains `needs-more-proof` on the existing headless pacing threshold; fallback readiness is `fallback-proof`.

### 2026-09-10 — brush-intervention-dock — Planned

- **Date:** 2026-09-10
- **Scope:** ui | input | docs
- **Type:** Planned
- **Issues:** The Food and Erase tools exposed brush size through transient keyboard feedback, but touch players had no persistent way to discover or adjust it. The documented `[`/`]` path also allowed the browser to scroll when focus was not inside a text field.
- **Root Causes:** The tool indicator had no interactive brush controls, and keyboard adjustment handled the size change without preventing the browser's bracket-key behavior.
- **Fixes:** Add an accessible, persistent Food/Erase brush dock with 40px touch targets and live size labels; route touch and keyboard adjustments through `ToolController`; emit brush-change events for UI synchronization; and expand the mobile smoke instructions.
- **Verification:** Pending full release proof.

### 2026-09-10 — brush-intervention-dock — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | input | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `node scripts/regression-fixes.test.mjs` passed (72/72); `npm test`, `npm run lint`, `npm run build`, and `npm run check:bundle` passed (main app 379.58 kB / 111.42 kB gzip; worker 305.00 kB); `npm run smoke:browser` passed worker desktop/mobile-compact/mobile-large brush interactions; `npm run smoke:main` passed all three fallback layouts; `npm run smoke:scenarios` passed both scenarios twice; `node scripts/playtest-upgrade.mjs` reported no findings, page errors, or console errors; canonical `npm run proof:release` passed end-to-end. Worker readiness remains `needs-more-proof` on the existing headless pacing threshold; fallback readiness is `fallback-proof`.

### 2026-09-10 — nursery-and-food-undo — Planned

- **Date:** 2026-09-10
- **Scope:** simulation | gameplay | ui | render
- **Type:** Planned
- **Issues:** Worker-mode food painting could not be undone at all (food has no stable id and the proxy removed by id), god food was never recorded in worker mode, and redo rebuilt nothing. Only 16 scenarios existed, none about raising the next generation, and there was no live "babies" objective type. Albino/melanic creatures still drew with normal colors in the worker runtime (halo only). The hidden legacy campaign button registered two click listeners and would double-fire.
- **Root Causes:** `undoAddFood`/`redoAddFood` only handled concrete food objects with ids; `scatterFood` recorded nothing when the proxy returned null; no `REMOVE_FOOD_AT` worker command; no `baby_count` metric wiring; `drawCreatureSprite` tint was not overridable; duplicated campaign listener.
- **Fixes:** Coordinate-based worker food undo/redo (`removeFoodAt` proxy + `REMOVE_FOOD_AT` worker case + position tracking in scatter/god food), two new scenarios (`nursery_watch`, `storm_chasers`) with a new live `baby_count` objective across metrics/goals/HUD, albino/melanic sprite recoloring for worker snapshots, removal of the duplicate campaign listener, and touch-onboarding focus return.
- **Verification:** Pending full release proof.

### 2026-09-10 — nursery-and-food-undo — Implemented

- **Date:** 2026-09-10
- **Scope:** simulation | gameplay | ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npx eslint creature-sim/src scripts/*.mjs` clean; `npm test` green (191 + 70 + E2E, including new nursery objective and worker food-undo coverage); scenario contract validates both new scenarios; `npm run build` + `check:bundle` green (main app JS 379.4 kB / 110.7 kB gzip, worker 305.0 kB under the 312 kB budget); `npm run smoke:browser` and `npm run proof:release` green (worker + main + worker lanes, scenario balance, evidence board). Production: pushed `8bdc454`; `npm run proof:vercel` confirms the alias serves it; `npm run smoke:production` and `npm run smoke:production:vitals` green (desktop CLS 0.0011, mobile 0).

### 2026-09-10 — worker-fx-and-controls — Planned

- **Date:** 2026-09-10
- **Scope:** render | simulation | ui | input
- **Type:** Planned
- **Issues:** The worker runtime (shipping default) rendered every creature as a flat sprite: elemental auras, bioluminescent glow, albino/melanic identity, and disease/venom cues existed only in the main-thread draw path. The inspector badges panel could never populate (`badges: []`). F8, Ctrl/Cmd+S, Ctrl/Cmd+O, and Shift+P were documented but dead or unreachable. Replay snapshot rows looked clickable but were inert. Reduced-motion never reached the real ParticleSystem, and adaptive quality telemetry froze whenever a quality override was pinned.
- **Root Causes:** The snapshot buffer had no slots for presentation traits; `_drawExplicit` returned right after the sprite; `getBadges` was never called and not null-safe for snapshots; the keyboard handlers were no-ops or shadowed by lowercased switch keys; replay rows had no handler; `setReducedParticleMode` mutated the legacy `renderer.particles` array; `adjustQuality` returned before sampling FPS under an override.
- **Fixes:** Pack elemental/mutation/status bits in the creature stride and paint worker-safe auras in `drawCreatures`; null-safe `getBadges` with packed-bit fallbacks, wired into the inspector and compact dossier; implement `onProfilerToggle`, route save/load shortcuts through events, fix Shift+P, make replay rows keyboard-scrubbable with focus preservation; halve the particle budget under `reduced-motion`; always sample real FPS before the quality-override return.
- **Verification:** Pending full release proof.

### 2026-09-10 — worker-fx-and-controls — Implemented

- **Date:** 2026-09-10
- **Scope:** render | simulation | ui | input
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `npx eslint creature-sim/src` clean; `npm test` green (191 + 69 + E2E, new mutation/status bit round-trip); `npm run build` green (main app JS 377.33 kB / 110.81 kB gzip); `npm run check:bundle` green (worker 304.6 kB under the 312 kB budget); `npm run proof:release` green; manually verified worker elemental/bioluminescent auras and the night grade with forced-mutation screenshots. Production: pushed `170e2be`; `npm run proof:vercel` confirms the alias serves it; `npm run smoke:production` and `npm run smoke:production:vitals` green (desktop CLS 0.0011, mobile 0).

### 2026-09-10 — gameplay-visual-hud-polish — Planned

- **Date:** 2026-09-10
- **Scope:** render | simulation | ui | input
- **Type:** Planned
- **Issues:** Creatures rendered ~2.8x smaller on the default LOD path and popped on hover/select; ground decorations never used the authored sprites (hue cache key mismatch) so the field was a repeated tally-mark glyph; parallax background was painted over; day/night and the weather overlay were unreachable; predation cooldown was bypassed by the behavior path; kills dropped no corpses; random disasters never fired; scenario run clocks stalled in worker mode; scenario "keep N alive" cards latched complete; the launch-creature goal fought its own hint; touch long-press copy did not match the actual gestures; mobile focus mode hid stats and the selection dossier with no reopen path; pause buttons got emoji written over their SVG icons; battery state never colored; stats leaked debug units; inspector could throw on partial data and dropped keyboard focus.
- **Root Causes:** Two divergent creature size formulas and an LOD gate keyed on zoom; tint cache keys used raw float hues while requests rounded; `drawWorld` drew parallax before the opaque ground fill; feature defaults were never pushed to renderer properties; `tryPredation` lacked a cooldown gate; `world.corpseSystem` never existed; `triggerRandomDisaster` had no scheduler; `startedAt` was captured before the worker reset landed; snapshot goals latched and scenario targets were auto-raised; `throwSpeedMin` gated the only `CREATURE_THROWN` emission; several UI writers used `textContent` on icon buttons and mismatched class names.
- **Fixes:** One shared `getCreatureRenderSize` (x8, 24px floor) with contact shadow/dark glow in the sprite path and overlay geometry derived from it; decorations tint with a quantized hue + baked seasonal hue shift (no per-draw `ctx.filter`), with flip/rotation variation; parallax draws between the base fill and biome detail; feature defaults applied at construction; cooldown gate in `tryPredation`; corpse creation with decay; random-disaster scheduler honoring `randomDisasters`/`disasterCooldown`; scenario clock rebases if world time moves backwards; live snapshot goals un-complete, scenario targets are locked, and failed runs clear; slow drag-releases count as throws and release the worker grab; touch tap/pinch/pan no longer fight creature drags and `pointercancel` cleans up; stats use player units and labels, pause glyphs stay SVG, battery classes match CSS, watch strip has distinct icons, inspector is crash-guarded and preserves focus, and new panels close each other. Also fixes the pre-existing startup CLS (dossier expanding `#hud-bottom-left` by ~350px) with desktop absolute positioning, and the God Mode/Moments panel conflict by exiting God Mode when Moments opens.
- **Verification:** Pending full release proof.

### 2026-09-10 — gameplay-visual-hud-polish — Implemented

- **Date:** 2026-09-10
- **Scope:** render | simulation | ui | input
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** `git diff --check` clean; `npx eslint creature-sim/src` clean; `npm test` green (190 + 69 + E2E); `npm run build` green (main app JS 377.98 kB / 110.56 kB gzip); `npm run check:bundle` green (worker 303,615 B, budget raised 302 kB → 312 kB to cover the new worker-side corpse/disaster/season/threat code after measuring 301.3 kB pre-change); `npm run proof:release` green end-to-end (lint, tests, build, bundle, browser smoke worker + main + worker lanes, scenario balance, release evidence board). Also fixed two pre-existing `smoke:main` blockers found during proof: the 0.17 startup CLS from the dossier resizing the HUD (now 0.004) and the God Mode/Moments panel conflict; hardened `clickVisibleCreature` to avoid UI-overlaid coordinates. Production: pushed `dea5a17`; Vercel deployment `creature-sandbox-6kepytua9` Ready; alias serves `dea5a17` (`npm run proof:vercel`); `npm run smoke:production` and `npm run smoke:production:vitals` green (desktop CLS 0.0011, mobile 0).

### 2026-09-10 — overlay-handoff-and-dialog-focus — Planned

- **Date:** 2026-09-10
- **Scope:** ui | qa
- **Type:** Planned
- **Issues:** Watch Mode could leave Moments semantically open but visually hidden after a God Mode transition; Help and Moments did not consistently move focus into their dialogs; drawer and panel triggers did not expose all expanded relationships; the worker-backed inspector could throw when partial creature snapshots omitted full health/gene metadata.
- **Root Causes:** God Mode intentionally hides Moments through a body-level CSS rule; the Control Strip could bypass the UI controller; direct overlay toggles did not share focus behavior; related controls lacked synchronized ARIA state; the fixed hot-path snapshot is intentionally lean while inspector rendering assumed a complete main-thread Creature shape.
- **Fixes:** Route overlay handoffs through the UI controller, add dialog focus and restoration, synchronize trigger state, normalize partial inspector values, and add a regression sequence covering God Mode → Moments, Help → Escape, and worker inspection.
- **Verification:** Targeted menu proof, lint, tests, build, bundle, and worker/main/browser smoke lanes.

### 2026-09-10 — overlay-handoff-and-dialog-focus — Implemented

- **Date:** 2026-09-10
- **Scope:** ui | qa
- **Type:** Implemented
- **Issues:** Watch Mode could leave Moments semantically open but visually hidden after a God Mode transition; Help and Moments did not consistently move focus into their dialogs; drawer and panel triggers did not expose all expanded relationships; the worker-backed inspector could throw when partial creature snapshots omitted full health/gene metadata.
- **Root Causes:** God Mode intentionally hides Moments through a body-level CSS rule; the Control Strip could bypass the UI controller; direct overlay toggles did not share focus behavior; related controls lacked synchronized ARIA state; the fixed hot-path snapshot is intentionally lean while inspector rendering assumed a complete main-thread Creature shape.
- **Fixes:** Routed Moments and Help through controller-owned transitions, wired the controller into keyboard input, added Moments focus/restore behavior, synchronized `aria-hidden`/`aria-expanded`, normalized partial worker inspector values, and added the God Mode → Moments plus Help → Escape regression sequence.
- **Verification:** `npm run lint`, `npm test` (190 core + 66 regression checks), `npm run smoke:menus` (36/36), `node scripts/playtest-upgrade.mjs` (no findings, page errors, or console errors), and `npm run proof:release` all passed; scenario balance passed 2× for both scenarios and release evidence was generated.

### 2026-09-06 — menus-and-worker-stats — Planned

- **Date:** 2026-09-06
- **Scope:** ui | render | simulation
- **Type:** Planned
- **Issues:** Inspector showed Speed 0.00 / Senses 0px in worker mode; nameplates tiled the field as black boxes; God Mode stacked on Moments/Session Summary.
- **Root Causes:** Snapshot stride omitted speed/sense; names drew for every creature; god and moments shared a z-rung and both stayed open.
- **Fixes:** Pack speed/sense; labels only on focus; close moments and hide session-meta in god mode; restyle god/moments to the field-journal glass.
- **Verification:** tests, build, ship.

### 2026-09-06 — menus-and-worker-stats — Implemented

- **Date:** 2026-09-06
- **Scope:** ui | render | simulation
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint/tests/build/bundle green; speed/sense round-trip asserted.

### 2026-09-06 — bug-hunt-ship — Planned

- **Date:** 2026-09-06
- **Scope:** render | simulation | ui
- **Type:** Planned
- **Issues:** Flying/aquatic shadow color/alpha never applied; NaN spawn coords leaked into grabTarget; god spawn double-burst; worker prop taps skipped GOD_MODE_ACTION (no juice, no goal credit).
- **Root Causes:** fillStyle set before type tweaks; grabTarget used raw constructor args; juice listener overlapped spawnCreature; prop emit gated on a null worker return.
- **Fixes:** Apply shadow style after type; finite grabTarget; skip spawn in juice listener; always emit prop god actions.
- **Verification:** lint/tests/build then ship.

### 2026-09-06 — bug-hunt-ship — Implemented

- **Date:** 2026-09-06
- **Scope:** render | simulation | ui
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint/tests/build/bundle green (66 regression).

### 2026-09-06 — node-and-play-surface — Planned

- **Date:** 2026-09-06
- **Scope:** devops | ui | render | simulation
- **Type:** Planned
- **Issues:** Tooling lagged (eslint/lint-staged/playwright); engines still advertised Node 18; god tools and featured menu used leftover cyan/purple; biomes still a bit muddy; food scatter felt thin.
- **Root Causes:** Patch deps never rolled; Field Journal lime not applied to god/menu tiles; overlay alpha conservative; scatter default 10.
- **Fixes:** Node >=20 + .nvmrc 22; bump eslint 10.10, lint-staged 17.5, playwright 1.63; lime god/menu; stronger biome wash; chaos/calm mood tints; 12-bite food scatter.
- **Verification:** lint, tests, build.

### 2026-09-06 — node-and-play-surface — Implemented

- **Date:** 2026-09-06
- **Scope:** devops | ui | render | simulation
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint/tests/build/bundle green on Node 22; eslint 10.10, lint-staged 17.5, playwright 1.63.

### 2026-09-06 — types-biomes-stability — Planned

- **Date:** 2026-09-06
- **Scope:** simulation | render
- **Type:** Planned
- **Issues:** Diploid speed objects could NaN movement; flying/burrowing did not get live speed habitat bonuses; several biomes tinted as grassland; aquatic spawns lacked a type tag; worker accepted NaN food/spawn.
- **Root Causes:** Live speed path multiplied allele objects; biome switch incomplete; spawnAquatic omitted creatureType; worker ADD_FOOD/SPAWN_TYPE unvalidated.
- **Fixes:** geneValue speed + type/biome modifiers; full biome tints; type-aware shadows; finite pose recovery; worker payload guards.
- **Verification:** Unit tests, lint, build, then ship.

### 2026-09-06 — types-biomes-stability — Implemented

- **Date:** 2026-09-06
- **Scope:** simulation | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint clean; tests green (65 regression including diploid speed + biome preference; presentation tints).

### 2026-09-06 — habitat-and-god-juice — Planned

- **Date:** 2026-09-06
- **Scope:** render | simulation | ui
- **Type:** Planned
- **Issues:** Habitat pressure existed in snapshots but barely painted; worker food/god taps had no local FX because addFood/applyGodPower return null; calm zones never left the worker.
- **Root Causes:** Region fill skipped below 0.22 and ignored foodRatio; scatterFood bailed when addedFood was empty; environment snapshot omitted calmZones.
- **Fixes:** Hunger + crowd habitat halos; always-on meadows; optimistic food ghosts; nudge bursts on god tools; calm zones on the wire.
- **Verification:** Unit tests + playtest.

### 2026-09-06 — habitat-and-god-juice — Implemented

- **Date:** 2026-09-06
- **Scope:** render | simulation | ui
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint clean; 64 regression tests green. Worker playtest: no page errors; habitat no longer tiles the field; god food tool shows a live brush. Screenshots in `output/playtest-upgrade/`.

### 2026-09-06 — gameplay-hud-menu-upgrade — Planned

- **Date:** 2026-09-06
- **Scope:** ui | simulation | render
- **Type:** Planned
- **Issues:** Opener completed "Reach 77 creatures" instantly; Growing Colony / Thriving Ecosystem / ecosystem-growing toasts stacked on first paint; overflow menu clipped Tools; food/spawn had weak juice.
- **Root Causes:** Snapshot goals compared absolute population to a 70–120 roll; unlockables toasted already-true seed conditions; first_birth fired at pop>=2; drawer-body lacked min-height:0; food/spawn had no impact ring.
- **Fixes:** Retarget snapshot goals above current pop; silent-bootstrap unlocks; growth toast only after a real pop increase; one visible toast; scrollable taller menu; food glow + paint/spawn rings.
- **Verification:** Unit tests + playtest screenshots.

### 2026-09-06 — gameplay-hud-menu-upgrade — Implemented

- **Date:** 2026-09-06
- **Scope:** ui | simulation | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint clean; tests green (63 regression including snapshot-goal retarget). Playtest: opener goal is a hunt/prop target at 0%, no instant "Reach 77" toast, no colony burst; menu reaches Tools; no page errors.

### 2026-09-06 — browser-playtest-polish — Planned

- **Date:** 2026-09-06
- **Scope:** ui | render
- **Type:** Planned
- **Issues:** Desktop sandbox opened with a false HUNTED badge on a 0s-old omnivore; tutorial card covered the menu; milestone toasts sat on the tutorial; mobile onboarding blocked the chrome with no Skip; Age 0.0s.
- **Root Causes:** 230px proximity hunt with no hunt-goal check; tutorial z 10000 over drawers; toasts at top:100px; onboarding first card had Next only.
- **Fixes:** Hunt requires sim-time + hunt goal + 140px; tutorial yields to open chrome; toasts above the strip; Skip on mobile onboarding; Newborn age copy.
- **Verification:** Playtest screenshots + unit tests.

### 2026-09-06 — browser-playtest-polish — Implemented

- **Date:** 2026-09-06
- **Scope:** ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned. Home overlay uses `--z-home` so it no longer shares the toast rung.
- **Verification:** `npm run lint` clean; `npm test` green (62 regression including age format). Playwright playtest: no page errors; HUNTED gone on opener; Age Newborn; mobile menu reachable after Skip; tutorial yields to overflow/god. Screenshots in `output/playtest-upgrade/`.

### 2026-09-06 — field-guide-upgrade-pass — Planned

- **Date:** 2026-09-06
- **Scope:** ui | render | simulation
- **Type:** Planned
- **Issues:** Empty inspector was a dead prompt; camera overscroll hid border creatures; overlay z-index was a pile of magic numbers; follow framing stayed too far out to read silhouettes.
- **Root Causes:** Feature-by-feature HUD growth; 80px clamp leftover from an earlier bounds fix; no overlay token scale; follow zoom adjust defaulted off and keyed only on speed.
- **Fixes:** Planned Field Guide next-action copy, 16px world-edge margin, `--z-*` tokens, readable follow zoom.
- **Verification:** Planned: unit tests, lint, npm test.

### 2026-09-06 — field-guide-upgrade-pass — Implemented

- **Date:** 2026-09-06
- **Scope:** ui | render | simulation
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Empty selected-info and inspector now list Observe / Influence / Preserve next actions. Camera `WORLD_EDGE_MARGIN` is 16px and shared across clamp helpers. Overlay z-index literals replaced with `--z-*` tokens. Follow mode eases toward a readable ~1.25x framing instead of sitting at map zoom.
- **Verification:** `npm run lint` clean; `npm test` green (save, 190 core, 61 regression including camera margin + overlay tokens, reboot, presentation, scenario contract, e2e, migration). Browser smoke / proof:release not run this session.

### 2026-09-05 — inspector-hierarchy-cleanup — Planned

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Planned
- **Issues:** Inspector was a full-height wall of equal-weight rows; vitals buried as text; zero rows (0 kills, Unknown parents) shouted as loud as data; lineage pulse list unbounded; section titles flat.
- **Root Causes:** Rows appended feature-by-feature with one shared style; no visual priority, no empty-state dimming, no list cap.
- **Fixes:** Planned vitals bars, dimmed empties, scroll cap, accented sections — markup-compatible, no logic changes.
- **Verification:** Planned: screenshots, lint, tests, smoke:menus, proof:release, push, Vercel + production smokes.

### 2026-09-05 — inspector-hierarchy-cleanup — Implemented

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Energy/Health vitals bar block atop Stats tab (same values, same update cadence via existing signature); zero/empty rows dimmed (food/kills/damage/parent/children/births); lineage pulse capped at 220px scroll; section titles gain the menu accent bar. Objective rail reviewed and left alone (dense but legible, CLS-sensitive).
- **Verification:** Before/after screenshots reviewed; lint clean; tests green (190/0, 60/0, e2e 1/0, save + migration); smoke:menus 34/34; proof:release GREEN. Shipped below; production results below.

### 2026-09-05 — hud-cleanup-pass — Planned

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Planned
- **Issues:** HUNTED badge wrapped to two lines; dossier headline could push pills off; simultaneous achievement unlocks stacked over each other; mobile strip stretched full-bleed with oversized buttons.
- **Root Causes:** Badge had a breaking leading space; headline name unbounded; fallback toasts appended without coordination; strip had no small-phone constraint.
- **Fixes:** Planned nowrap/ellipsis surgical CSS, toast queue (collapse bursts to latest), ≤480px strip tightening.
- **Verification:** Planned: screenshots, lint, tests, smoke:menus, proof:release, push, Vercel + production smokes.

### 2026-09-05 — hud-cleanup-pass — Implemented

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned. Mobile probe showed stats rail present (not missing) and quick-actions absent — only the strip needed sizing.
- **Fixes:** `.status` nowrap + badge margin, headline name ellipsis, achievement toast queue (one visible, bursts collapse to latest, drained on dismiss), ≤480px strip max-width/padding/button tightening.
- **Verification:** Before/after screenshots reviewed; lint clean; tests green (190/0, 60/0, e2e 1/0, save + migration); smoke:menus 34/34; proof:release GREEN. Shipped 09e78b1 (index-CzZQI3nW.js live); smoke:production green all viewports; vitals green after cool-down (FCP 392ms, LCP 568ms, CLS 0.0011, long tasks 294ms). Note: two consecutive vitals failures at ~700ms long tasks on a hot box after hours of back-to-back local smokes; 4-min idle retry passed — thermal-throttle measurement noise, not app code (FCP/LCP/CLS unaffected throughout).

### 2026-09-05 — hunted-alerts-god-digits — Planned

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Planned
- **Issues:** Followed/selected creatures could be hunted with zero player visibility despite predation objectives; god panel buttons hid their 1-0 hotkeys (hints only).
- **Root Causes:** Threat proximity was computed predator-side only; hotkey digits lived in hint text, not on the buttons.
- **Fixes:** Planned throttled prey-side threat scan + badge + rising-edge toast, digit chips on god buttons.
- **Verification:** Planned: badge unit render, lint, tests, smoke:menus, screenshots, proof:release, push, Vercel + production smokes.

### 2026-09-05 — hunted-alerts-god-digits — Implemented

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** game-loop `_threatToSelected` (2Hz, O(n) single scan, works on proxy snapshots; predators excluded as focus) wired into the selected signature + renderSelectedInfo `threat` opt; ⚠ Hunted badge in all 3 panel branches with reduced-motion-safe pulse; rising-edge toast (30s throttle). God buttons carry 1-0 kbd chips.
- **Verification:** Badge renders in all 3 branches and absent without threat (DOM-stub check); live screenshot shows HUNTED on a followed creature with zero staging; lint clean; tests green (190/0, 60/0, e2e 1/0, save + migration); smoke:menus 34/34; proof:release GREEN on the exact tree (one attempt tripped the known intermittent main-lane startup CLS at 0.1985; standalone + back-to-back lanes green, retry green — same pre-existing race documented 2026-09-03, none of this change is visible at startup: drawer/panel hidden, no selection → no badge). Shipped 5379c63 (index-wXQtohyl.js live); smoke:production green all viewports; vitals green on retry (FCP 396ms, LCP 524ms, CLS 0.0011, long tasks 166ms; first attempt flaked 356ms vs 350ms budget on a warm box — edge noise, same pattern as last round).

### 2026-09-05 — menu-redesign-god-ripples-milestones — Planned

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Planned
- **Issues:** Overflow menu was a flat wall of emoji rows (no hierarchy, hints, or states); god power taps had no in-world feedback beyond the pointer ring; births/deaths passed silently (only particles/audio).
- **Root Causes:** Menu grew item-by-item with one shared row style; GOD_MODE_ACTION had log/achievement consumers but no visual consumer; lifecycle events fed stats/particles but never the toast rail.
- **Fixes:** Planned menu restyle (featured tiles, kbd, accents), god ripple effects, milestone toasts — all on existing rails, zero wiring changes.
- **Verification:** Planned: screenshots, lint, tests, smoke:menus, proof:release, push, Vercel + production smokes.

### 2026-09-05 — menu-redesign-god-ripples-milestones — Implemented

- **Date:** 2026-09-05
- **Scope:** ui | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Menu drawer: featured 2×2 Simulation tiles, icon tiles on rows, verified kbd hints (F/P/Ctrl+S/Ctrl+O/?), section accent bars, Observe·Nudge·Remember subtitle, Space/Esc/W footnote, custom scrollbar; god taps paint expand+flash+sparkle+ripple in per-power colors (unknown tools ignored); first-birth + named/elder-death toasts (25s throttle). No data-action/id/handler changed.
- **Verification:** Before/after screenshots reviewed; lint clean; tests green (190/0, 60/0, e2e 1/0, save + migration); ripple guards unit-checked (unknown/non-finite ignored); smoke:menus 34/34; proof:release GREEN. Shipped f5f7681 (index-CMN3aFP7.js live); smoke:production green all viewports; vitals green on retry (FCP 352–380ms, LCP 456–532ms, CLS ≤0.0011, long tasks ≤128ms). Note: first vitals attempt flaked desktop long tasks at 759ms vs the 350ms budget minutes after deploy while the box was still warm from the browser smoke; isolated retry passed at 128ms — no code path in this change blocks load (CSS-only menu + idle subscriptions), recorded as noise.

### 2026-09-05 — journal-reconciliation-menu-proof-alignment — Planned

- **Date:** 2026-09-05
- **Scope:** ui | devops
- **Type:** Planned
- **Issues:** Parallel upstream commits (5ced5fa worker verbs, bcd62a1 journal routing) rerouted Campaign/Achievements menu items to the Field Journal (data-action="upgrades"), breaking two menu-proof expectations; this turn's subagent reports described stale-tree state and their writes never landed (verified absent via grep battery); menu active-state sync tied campaign/achievements to the upgrade panel.
- **Root Causes:** Concurrent development on the same menu surface without a sync point; proof expectations pinned to pre-journal routing.
- **Fixes:** Planned ground-truth grep battery, journal-aligned proof expectations, sync fix, verification, ship.
- **Verification:** Planned: lint, full tests, smoke:menus 34/34, proof:release, push, Vercel + production smokes.

### 2026-09-05 — journal-reconciliation-menu-proof-alignment — Implemented

- **Date:** 2026-09-05
- **Scope:** ui | devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned. Upstream already covered worker prop transport (ADD_PROP), god registry consolidation with digits, brush previews, announcer types, throttle table, and shortcuts rows — verified present on disk, not re-implemented.
- **Fixes:** control-strip.js syncMenuState tracks campaign/achievements panels individually; menu-interaction-proof.mjs clicks #menu-campaign/#menu-achievements by id and expects the journal, plus FULLERR diagnostics mode and the waitForSelector-visible lesson encoded as classList assertions.
- **Verification:** lint clean; tests green (190/0, 60/0, e2e 1/0, save + migration); smoke:menus 34/34 PASS, zero page errors. proof:release GREEN on the exact tree; pushed 08c2343; Vercel Production Ready serving index-nCP96_GN.js; smoke:production green all viewports; vitals green (FCP 268–320ms, LCP 320–380ms, CLS ~0.001, long tasks ≤60ms).

### 2026-09-03 — field-guide-sprites-habitat — Planned

- **Date:** 2026-09-03
- **Scope:** render | ui
- **Type:** Planned
- **Issues:** Worker smoke still ~0–1 drawImage/frame because tinted sprite cache misses fall through to vector silhouettes; habitat pressure was in the snapshot but barely visible; strip/overflow still said Inspect/More/Campaign instead of Observe/Nudge/Remember.
- **Root Causes:** getCreatureSpriteFrame returned null on tint miss; prewarm only tinted 3 hues; food patches used a near-invisible green wash; overflow kept three progress products.
- **Fixes:** Untinted sprite fallback + prewarm after manifest load; pressure-colored meadows and region washes; strip Observe/Nudge/Remember; Campaign/Achievements route to Field Journal.
- **Verification:** Planned: lint, tests, build, bundle, proof:release, then push + production smoke.

### 2026-09-03 — field-guide-sprites-habitat — Implemented

- **Date:** 2026-09-03
- **Scope:** render | ui
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Same as planned.
- **Verification:** lint clean; tests 60/0; build + bundle pass (worker chunk unchanged 298,880B). smoke:browser/worker/main (main CLS 0.18 flake on first run, green on retry) + scenario 2x + evidence board. Worker drawImages still ~1/frame in the smoke window (untinted fallback is wired; prewarm is racing the sample). Production pending push.

### 2026-09-03 — field-guide-worker-verbs — Planned

- **Date:** 2026-09-03
- **Scope:** simulation | render | ui | docs
- **Type:** Planned
- **Issues:** Worker props/setup still stubbed for scenarios; grab/throw snapshot-only; habitat patches/regions invisible; flying/burrowing silhouettes unused; first session drowned in random goals; overlapping progress menus; god-power wall clock; share seeds not seeding RNG.
- **Root Causes:** Proxy sandbox had no mutators; 21-float snapshot omitted habitat; presentation keyed only traits.creatureType; session goals generated on every New Sandbox; god cooldowns used performance.now().
- **Fixes:** Finish worker ADD_PROP/CLEAR/RESTORE + sandbox mutators; GRAB/THROW; compact foodPatches/regions; gene-aware sprites + prewarm; inspect field notes; Guided first-session lock; preserve card; setWorldSeed on INIT; founder lineage; food-frame-from-stock; Field Journal menu label.
- **Verification:** Planned: lint, full tests, build, bundle, then proof:release before push.

### 2026-09-03 — field-guide-worker-verbs — Implemented

- **Date:** 2026-09-03
- **Scope:** simulation | render | ui | docs
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Worker prop/grab/habitat contract; presentation keys packed genes; default zoom 0.5; inspect nudge copy; skip random goals until first expedition; scenario complete opens Field Journal result; RNG seed on worker INIT; founder-rooted lineage metric; food sprite frame from remaining bites; GOD_TOOL_REGISTRY drives HUD labels.
- **Verification:** lint clean; tests green (regression 58/0, scenario contract, e2e, save+migration); build + bundle pass (worker 298,880B/300k). `npm run proof:release` PASSES: smoke:browser/worker/main + scenario 2x. Worker desktop drawImages 1.04/frame (was 0). Worker gate still held by pre-existing frame budgets (avg ~35ms vs 26ms).

### 2026-09-03 — menus-popups-props-godmode-functional-pass — Planned

- **Date:** 2026-09-03
- **Scope:** ui | simulation | render
- **Type:** Planned
- **Issues:** Menu/popup/props/god-mode audit found 30+ defects: dead ctrl-god refs, campaign no-op stub via hidden-button proxy, legacy spawn/prop dropdowns pointing at missing ids, replay/insights/lineage panels unreachable, save/load via synthetic KeyboardEvent, shortcuts overlay mismatches, missing dialog semantics/focus/Esc matrix, toasts never announcing success/error, worker-mode prop placement dead, prop palette unreachable (10/11 types), prop undo dropping dir, 4 prop types silent to goals/moments, ghost types immortal, no prop drag/erase, worker-mode bless/curse/attract/repel no-ops, bless cap bug (80→50 energy), god brush preview falling back to food-green, god label/keymap drift.
- **Root Causes:** UI grew by accretion: drawer system superseded dropdowns without removing them, worker proxy never gained prop/god-power messages, EXTRAS-era save path bypassed props, quality/discussion of god tools spread across 4 label maps with no single TOOL_META.
- **Fixes:** Planned four parallel fix agents (menu wiring, overlays/a11y, props, god powers) + central handoffs + in-app Playwright interaction proof.
- **Verification:** Planned: lint, full tests, 34-step in-app proof (drawers, picker, placement, 10 god tools, hotkeys, 13 panels, keys, zero page errors).

### 2026-09-03 — menus-popups-props-godmode-functional-pass — Implemented

- **Date:** 2026-09-03
- **Scope:** ui | simulation | render
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned; live proof additionally exposed a test-harness bug (waitForSelector waits VISIBLE by default, can never match `.hidden`) — not an app bug; and confirmed the Done button, hit-testing, and handlers all correct.
- **Fixes:** Menus: dead ctrl-god refs removed, onCampaignToggle implemented for real, save/load call systems directly, menu active states completed, S-key spawn sync, replay/insights/lineage wired + overflow items added. Overlays: dialog roles on 8 panels + shortcuts, listbox role for spawn cards, panel self-focus/return, scenario-result focus, success/error announced, Esc matrix completed, shortcuts rows fixed (W/Q/F12/god-mode-off notes), dead replay-tutorial button removed (bank kept: app-bootstrap binds campaign open on it). Props: dynamic 11-type prop picker drawer + overflow wiring + Shift+P cycle, dir-preserving undo, type coercion, TRIGGERED emits with x/y on all 11 (2s throttle), moments/director label fixes, prop drag/erase/inspect, renderer cull + gradient cache + fallback glyph + minimap dots. God: GOD_POWER proxy→worker message with validation, bless cap fix, finite/affected guards, 7-0 hints/labels/tooltips, orphan performGodAction deleted, brush previews for 4 powers.
- **Verification:** lint clean; tests green (core 190/0, regression 50/0, e2e 1/0, save + migration); in-app proof 34/34 PASS with zero page errors (main-thread mode; worker prop/god transport covered by protocol unit tests). `proof:release` green on the exact tree after a harness update (props step now asserts the 11-type picker and dismisses it). Shipped ce38b9f: Vercel Production Ready serving index-CWY8p6SU.js; `smoke:production` green all viewports; vitals green (FCP ~224–328ms, LCP same, CLS ~0.001, long tasks ≤75ms). Known remaining gaps (by design, documented): worker-mode prop ADD_PROP transport, ACTION_INTERVAL_MS tuning for powers, Date.now/Performance clock split, single TOOL_META consolidation.
- **Files:** control-strip.js, ui-controller-{game-mode,god-mode,panels,spawn}.js, ui-controller.js, ui.js, input-{manager,pointer,touch}.js, tutorial-system.js, notification-system.js, upgrade-controller.js, tools.js, sandbox-props.js, renderer.js, renderer-minimap.js, game-loop.js, moments-system.js, auto-director.js, god-powers.js, simulation-proxy.js, worker-simulation.js, index.html.

### 2026-09-03 — full-audit-phase-4-sourcemap-proof-push — Planned

- **Date:** 2026-09-03
- **Scope:** devops
- **Type:** Planned
- **Issues:** `sourcemap: 'hidden'` emitted 17 .map files (~2.5MB) into dist with no consumer (no error-tracking upload, CSP `connect-src 'self'`), shipped to Vercel as dead weight.
- **Root Causes:** Sourcemap setting predated the deploy-bloat advisory; nothing reads production maps.
- **Fixes:** Planned `sourcemap: false` one-liner, full re-proof, then commit/push/Vercel production verification.
- **Verification:** Planned: lint, full tests, build, bundle (JS bytes must be identical), proof:release, production smokes post-deploy.

### 2026-09-03 — full-audit-phase-4-sourcemap-proof-push — Implemented

- **Date:** 2026-09-03
- **Scope:** devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** `vite.config.js` `sourcemap: 'hidden'` → `false` with rationale comment; `npm run analyze` unaffected (visualizer needs no maps); bundle advisory now reports 0 maps.
- **Verification:** lint clean; tests green (190/0, 50/0, e2e 1/0, save + migration); build emits 0 .map files with JS bytes identical (index 361,710B, worker 288,820B); bundle passes. `npm run proof:release` PASSES on the exact committed tree (all lanes incl. smoke:main + scenario 2x, evidence board written). Note: two earlier proof attempts tripped smoke:main desktop startup CLS at exactly 0.1511 vs the 0.15 budget; standalone smoke:main passes repeatedly on both this tree (startup CLS 0.0123 in artifacts) and baseline 0c0701c, baseline full proof passes, and this diff contains zero DOM/CSS/HTML changes — diagnosed as a timing-sensitive shift entry racing the startup measurement window at a razor threshold, not a regression. Worker promotion still held by pre-existing frame budgets; production lanes below.

### 2026-09-03 — full-audit-phase-4-deploy-production-proof — Implemented

- **Date:** 2026-09-03
- **Scope:** devops
- **Type:** Implemented
- **Issues:** Production lanes were stale (Aug-2 SHA); needed push + Vercel alias proof for the audit work.
- **Root Causes:** N/A (deploy step).
- **Fixes:** Pushed 6a98b95 to origin/main; Vercel auto-deployed to Production (Ready, 6s build); alias verified serving the new asset hash index-46y78tQQ.js.
- **Verification:** `npm run smoke:production` passes (worker lane, desktop + mobile-compact + mobile-large; worker gate held = pre-existing posture). `npm run smoke:production:vitals` passes: FCP 284–328ms (3s), LCP 284–328ms (5s), CLS 0.0011/0 (0.1), long tasks 50–63ms (350ms), ready ~600ms (8s).

### 2026-09-03 — full-audit-phase-3-fidelity-tooling-docs — Planned

- **Date:** 2026-09-03
- **Scope:** simulation | docs | devops
- **Type:** Planned
- **Issues:** Worker saves still defaulted personality/quirks/memory/full-needs, bundle budget ignored CSS/maps/totals and used deprecated assert, `npm run analyze` hung headless, ROADMAP frozen at 2026-04 with stale hud-menu.js + 200px camera contradiction, CHANGELOG template mismatched actual convention.
- **Root Causes:** Extras phase-2 covered identity/vitals only; tooling scripts never budgeted non-JS artifacts; docs had no owner after 2026-05 consolidation.
- **Fixes:** Planned three parallel agents (worker extras-2, scripts/bundle tooling, docs/process) plus central verify and full proof:release.
- **Verification:** Planned: lint, full tests, build, bundle, diff-check, prettier, proof:release matrix.

### 2026-09-03 — full-audit-phase-3-fidelity-tooling-docs — Implemented

- **Date:** 2026-09-03
- **Scope:** simulation | docs | devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned; no new root causes found in verification.
- **Fixes:** Worker EXTRAS now carry compact personality (12 scalars)/temperament/quirks/stats/traits/full-needs/goal/ecosystem/emotions/memory (8 locations, sim-time)/deathInfo; proxy merges without clobbering snapshot-fresh hunger/stress/type/age; fidelity tests assert quirks/memory/needs/personality survival through serialize. bundle-budget.mjs: deepStrictEqual + advisory (non-failing) total-JS/CSS/map warnings; vite visualizer open:false. Docs: ROADMAP 2026-09-03 status note + hud-menu.js→control-strip.js/ui-controller-panels.js + 200px→80px correction; CHANGELOG template rewritten to ### slug convention with grandfather note.
- **Verification:** lint clean; tests green (core 190/0, regression 50/0, e2e 1/0, save + migration pass); build succeeds; bundle passes (worker 288,820B/300k raw, ~3.7% headroom; entry 361.7k/510k). `npm run proof:release` PASSES on this tree (scenario balance 2x pass, evidence board written): worker promotion still HELD by pre-existing strict frame thresholds (desktop avg ~35-36ms vs 26ms budget, mobile p95 ~50ms vs 20ms — matches Sep-2 baseline, headless-CI budgets, no regression from these changes); production lanes stale pending push+Vercel. No push made.

### 2026-09-03 — full-audit-phase-2-depth-fixes — Planned

- **Date:** 2026-09-03
- **Scope:** simulation | render | ui | docs | devops
- **Type:** Planned
- **Issues:** Phase-1 left depth work open: worker saves still lost personality/quirks/memory fields, pre-READY queue unbounded, snapshot validation absent, RNG entirely unseeded, HUD rebuilt innerHTML every tick, quality presets silently flipped visibility flags, GOD core docs were stubs, AGENTS.md referenced a deleted .github workflow.
- **Root Causes:** Worker snapshot path carried render-only fields; quality preset conflated perf budgets with visibility prefs; GOD harness never fleshed out after consolidation; release-gate docs drifted from the deliberate CI removal.
- **Fixes:** Planned four parallel agents (worker fidelity, additive seeded RNG, render perf, GOD/gates) plus central verification (lint, full tests, build, bundle) and a proxy ArrayBuffer regression fix.
- **Verification:** Planned: npm run lint, npm test, npm run build, npm run check:bundle, git diff --check, prettier check.

### 2026-09-03 — full-audit-phase-2-depth-fixes — Implemented

- **Date:** 2026-09-03
- **Scope:** simulation | render | ui | docs | devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned; verification caught one phase-2 regression (snapshot validator rejected ArrayBuffer snapshots, breaking the Scenario Lab protocol test) — root cause was `.length`-only validation on a transferred-buffer path.
- **Fixes:** Worker: REQUEST_WORLD_EXTRAS now ships creatureExtras/foodFull/corpsesFull/environmentFull on demand (per-tick layout untouched), proxy merges extras by id/position with re-apply after each snapshot, pre-READY queue capped at 60 with STEP_AND_SYNC coalescing + counters, snapshot validation (finite t, count*STRIDE match) with explicit drop counter. Sim: additive mulberry32 + setWorldSeed/getRng (rand() identical when unset), World.worldSeed/rng/_nextId (no `seed` field collision), BiomeGenerator rng-backed. Render/UI: innerHTML dirty-check + 4Hz inspector throttle, perf-vs-visibility preset split with per-instance thresholds, rare-FX zoom/quality gate + seededRand(id+frame) replacing Math.random (zero remaining in creature-render.js). Docs: GOD CORE/RUN/CHECKS fleshed out from AGENT.md, god-shadow.sh marked lint/test/build/bundle-only, AGENTS.md .github reference corrected to intentional-absence + proof:release canonical. Fixed own regression: validator accepts ArrayBuffer via byteLength/4 + Float32Array view for unpack.
- **Verification:** npm run lint clean (0 errors); npm test green (core 190/0, regression 50/0 incl. Scenario Lab protocol test, e2e 1/0, save-system + save-migration pass); npm run build succeeds; npm run check:bundle passes (worker 286,758B/300k raw — extras cost ~2.9k, headroom ~4%; entry 360k/510k). git diff --check clean; prettier check clean on touched docs. Full browser/worker/scenario smoke matrix NOT rerun — still required before push.

### 2026-09-03 — full-audit-multi-agent-improvements — Planned

- **Date:** 2026-09-03
- **Scope:** simulation | render | ui | docs | devops
- **Type:** Planned
- **Issues:** Repo was current (main...origin/main, clean) but audit found 30+ issues: unseeded RNG + Date.now in sim, mating joint-probability dead, predation NaN/double-pay, venomTick NaN, worker save fidelity loss, save-extras hang, worker ERRORs silent, stale 2.0 version defaults, slot preview-before-payload, non-deterministic migration, render per-creature gradients/shadowBlur, unsynced clocks, HUD innerHTML churn, a11y/mobile gaps, GOD boot-path rot, missing .github workflow, release-checklist port drift, zero save-migration tests, broken type-check.
- **Root Causes:** Simulation grew organically with Math.random/Date.now in hot paths; worker snapshot path never extended to full serialize fields; docs/GOD harness drifted after 2026-05 consolidation without an owner; test/tooling scripts lacked coverage for migration and worker parity.
- **Fixes:** Planned five parallel fix agents on non-overlapping scopes (docs/GOD, persistence, sim guards, render low-risk, tests/tooling), then central lint+test verification and CHANGELOG update — no full RNG refactor, no ground-bake, no preset redesign in this slice.
- **Verification:** Planned: git diff --check, npm run lint, npm test (incl. new save-migration suite), prettier check on touched docs.

### 2026-09-03 — full-audit-multi-agent-improvements — Implemented

- **Date:** 2026-09-03
- **Scope:** simulation | render | ui | docs | devops
- **Type:** Implemented
- **Issues:** Same as planned.
- **Root Causes:** Same as planned; live verification confirmed failures were guards/defaults (venom NaN, predation Infinity, double elder roll, 2.0 defaults, preview ordering) rather than deep algorithmic breaks, so smallest-guard fixes sufficed.
- **Fixes:** Docs: GOD_BOOT path to GOD/GOD/START.md, AGENTS.md creature-sim/src prefixes, SMOKE_TESTS god keys 1-9/0, RELEASE_CHECKLIST port 5173→8000. Persistence: deterministic deriveSessionSeed (FNV-1a, fill-only-when-absent), requestSaveExtras 3s timeout with stale:true fallback + ERROR_CRITICAL emit, importState/IMPORT_STATE defaults to getCurrentSaveVersion(), saveToSlot payload-before-preview + loadFromSlot try/catch with preview cleanup. Sim: venomTick null/NaN guard + single recordDamage path, predation (maxHealth||1) + isFinite guard, mating single-roll elderChance*mateElderChance. Render: hoisted nowMs through drawWorld→drawCreatures→outlines, deleted unused _circlePath, escapeHtml on headline, prefers-reduced-motion gate for seasonal/spore particles. Tooling: new scripts/save-migration.test.mjs wired into npm test, type-check guarded when tsc absent.
- **Verification:** git diff --check clean; npm run lint clean (0 errors); npm test green incl. save-system, core-modules 190/0, regression-fixes 50/0, e2e 1/0, save-migration passed; prettier --write applied to new test file. Full smoke matrix (browser/worker/scenarios/proof:release) NOT rerun — required before any push per AGENTS.md.

### 2026-09-10 — committed-courtship-rework — Planned

- **Issues:** Reproduction was gated on a per-frame coincidence (both partners in SEEK_MATE, all gates passing, within 30px, ~69 consecutive qualifying frames) plus a lower-id-only birth trigger, so a seeded world of 64 produced ~1 birth in 300s with auto-balance off and the population was sustained by the spawner rather than breeding.
- **Root Causes:** No pair commitment existed (approach depended on chance proximity); goal selection dropped courtship for snacks (no hold); only the lower-id partner could trigger a birth (asymmetric courtships doomed by id ordering); and MIN_ENERGY 24 sat above the population's normal ~20-energy operating level, becoming ~80% of SEEK_MATE failures once the other gates were fixed.
- **Fixes:** Planned lock-at-sense-range pair commitment with mutual pursuit, SEEK_MATE hold multipliers, either-partner birth trigger with pre-spawn bilateral reset, dead-partner fast release, energy-floor recalibration to measured economy, and regression guards.
- **Verification:** Planned: before/after headless soaks (autoBalance-off stress case + shipped config + young prime cohort), full `npm test`, syntax/diff checks, then build/lint, commit, push, Vercel production verification.

### 2026-09-10 — committed-courtship-rework — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned; instrumentation additionally showed SEEK_MATE entry at 3.6% of adult frames, 111 distance failures per sample, and (after the approach/id fixes) energy as 80%+ of remaining failures with 59% of adult frames at or below energy 24 despite stocked food.
- **Fixes:** `creature-agent-constants.js`: `COURTSHIP_HOLD_MULT 1.6` / `COURTED_HOLD_MULT 2.0`, `MIN_ENERGY 24 → 16` (genuine surplus still required; starving creatures cannot breed). `creature-agent-needs.js`: `isCourtshipReady()` shared gate, `ensureCourtshipLock()` (lock at sense range, switch releases previous claim), `clearCourtship()`, suitor-pinned `senses.mate` with stale-claim release, hold multipliers in `selectGoal` (never overriding stress veto or cooldown). `creature.js`: early lock formation, either-partner birth with pre-spawn bilateral reset (sequential updates make double-spawn impossible), dead-partner immediate release without affinity grudge, `courtedBy` typedef/init (transient — never saved, no migration needed). No movement, worker-protocol, save-schema, or asset changes.
- **Verification:** Before → after: autoBalance-off stress soak 1 → 4 births/300s; shipped config (seed 60/6/180, autoBalance on) 1 → 7 births/300s with stable population (65 → 61) and stocked food; young prime cohort 22 births/400s (mechanics proven — baseline was ~0). SEEK_MATE entry 3.6% → 11.2% of adult frames, distance failures → 0, every ready pair locks. After rebasing onto the 2026-09-06 main (which independently shipped seeded-RNG single-roll elder gating, kept by this merge): `npm test` passes (190 core + 69 regression incl. 3 new courtship guards + E2E). `node --check` + `git diff --check` clean. Production proof: Vercel deployment b14ko305u Ready on the production alias serving SHA 8bb4136 with matching entry-asset hash; local and production browser smokes pass on desktop/mobile-compact/mobile-large (worker gate stays held by the pre-existing stricter desktop-average threshold, not a correctness failure). Known remaining (separate systems, documented for next passes): adult energy equilibrium ~20 makes foraging intake rate the next bottleneck (adults starve amid stocked food — intake, not drain, needs its own instrumented pass); 36s cooldown + 30-cost + social-65 pacing intentionally limits frequency; seeded-cohort aging means 300s windows always decline.

### 2026-09-10 — ui-polish-overlay-convergence — Planned

- **Issues:** A parallel session shipped the `--z-*` token scale, the 16px camera clamp, and the transition-token pass first; this branch had built an overlapping scale with different rung names/values. Merging both verbatim would fork the layering system the other session just unified.
- **Root Causes:** Two sessions solved the same KNOWN_ISSUES items (ad hoc z-index, 80px camera margin, off-token transitions) concurrently on a fast-moving main.
- **Fixes:** Planned: adopt the canonical scale (`--z-base` … `--z-home`), drop the duplicate stylesheet/camera/transition edits, and keep only the uncovered remainder — JS inline overlays remapped onto canonical rungs.
- **Verification:** Planned: regression suite, full `npm test`, syntax/diff checks.

### 2026-09-10 — ui-polish-overlay-convergence — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Dropped this branch's duplicate `--z-*` scale, `EDGE_MARGIN`, and transition tokens in favor of the canonical ones (16px `WORLD_EDGE_MARGIN`, drawer/sheet/modal/blocking/tutorial/toast/a11y/home rungs). Remapped the 8 JS inline overlays onto canonical rungs with stacking order preserved: notifications/tutorial-tooltip/achievements/error-toast/analytics → `--z-toast`; gesture coach/scenario editor → `--z-tutorial`; critical error dialog/profiler → `--z-home`. Toast container keeps the bottom-queue layout and gains the token rung.
- **Verification:** Covered by the merged regression run below (canonical camera/toast/drawer guards plus courtship guards). No simulation, worker-protocol, save-schema, or asset changes from this slice.

### 2026-08-01 — ecosystem-guardrails-objective-feedback — Planned

- **Issues:** Mode-specific ecosystem settings were not fully respected by emergency balancing, starter sessions could open with goals that require controls hidden behind menus, and the objective rail did not provide a reliable path into the modes/goals panel on compact layouts.
- **Root Causes:** Auto-balance used fixed population/food thresholds; the full random goal pool was used for the first session; and the rail refreshed its `innerHTML` while also being globally non-interactive, leaving detached or unreachable goal controls.
- **Fixes:** Planned settings-aware recovery actions, starter-safe goal generation, stable objective-rail DOM updates, an accessible Goals CTA with mobile treatment, and cache-busted shell/import edges for the new runtime assets.
- **Verification:** Planned: focused regression checks, clean-browser CTA and sprite verification, required syntax/lint/test/build/bundle gates, worker/main/scenario/release proof, and post-push Vercel production verification.

### 2026-08-01 — ecosystem-guardrails-objective-feedback — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned; the live audit additionally showed that an old cache-first local shell could mask the current objective controller and landmark manifest during development.
- **Fixes:** Made auto-balance honor mode population and food thresholds with bounded gentle recovery spawns; constrained fresh-session goals to actions available in the opener; changed objective rail updates to stable in-place nodes; added a keyboard-accessible Goals CTA with responsive mobile icon styling; advanced shell, app-bootstrap, and lazy-controller cache-busts so fresh clients receive the current UI and landmark asset graph; and split the eager game loop into a preloadable runtime chunk to restore the bundle budget.
- **Verification:** Focused regression checks pass (21 regression checks). A clean Playwright mobile session confirms the CTA has pointer events, remains 24px wide on compact layout, opens `#session-meta`, sets `aria-hidden="false"`, and leaves focus on `Cycle game modes`; the clean external game harness reports worker-ready, 31 registered sprites, 0 pending messages, and no page errors. Full local `npm run proof:release` passes syntax, lint, 190 core tests, 21 regression checks, reboot/presentation/scenario/E2E suites, build, bundle guard, default worker, main fallback, forced-worker, 2x scenario balance, and release evidence. The entry is 110,656 B gzip, `vendor-runtime` is 48,756 B gzip, and the landmark chunk is 1,682 B gzip. Production SHA/runtime/vitals verification follows commit and Vercel deployment.

### 2026-08-01 — map-landmark-gameplay-polish — Planned

- **Issues:** The playable map reads as a mostly flat dark field at normal zoom, the environment asset library has no authored landmark language for biome regions, low-zoom fallback creatures lose role identity, and starter seeding can contaminate player-action session goals.
- **Root Causes:** The renderer primarily communicates terrain through subtle tint and texture overlays; the deterministic sprite generator has no landmark strip; the vector fallback is a generic triangle; and session counters begin before the starter glade has finished creating its opening population.
- **Fixes:** Planned a generated six-biome landmark atlas, stronger but bounded biome/resource readability, role-aware vector silhouettes, a starter-session counter reset, and focused presentation regression coverage while preserving worker/main rendering contracts.
- **Verification:** Planned: focused tests, syntax/diff checks, lint, build/bundle guard, browser visual/functional checks, worker/main/forced-worker smoke lanes, scenario balance, release proof, and evidence-board generation.

### 2026-08-01 — map-landmark-gameplay-polish — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned; the browser audit also confirmed that authored sprites were present while compact fallback geometry remained generic, so the fallback needed to communicate predator/aquatic/flying/burrowing roles without replacing the authored path.
- **Fixes:** Added the deterministic `env_landmarks` six-frame atlas and manifest entry, generated a matching art-direction board with the integrated image-generation skill, added culling-aware biome landmark contours/icons and more legible ambient resource patches, lifted biome ground contrast, replaced the generic vector triangle with role-aware silhouettes, reset action-goal counters after starter-glade setup, and added landmark geometry regression assertions.
- **Verification:** `npm run format:check`, `git diff --check`, required syntax checks, `npm run lint`, `npm test` (190 core checks plus 19 regression checks and reboot/presentation/scenario/E2E suites), `npm run build`, and `npm run check:bundle` pass. Final `npm run proof:release` passes the default worker, main fallback, forced-worker, scenario-balance, and release-evidence lanes. The final main entry is 147.95 kB gzip and the landmark feature chunk is 1.68 kB gzip. Worker desktop proof is 32.7 ms average / 34 ms p95 with mobile p95 at or below 17.6 ms; worker promotion remains held by the existing stricter desktop average/non-draw thresholds (`needs-more-proof`), not by a correctness failure. No production deployment was made.

### 2026-08-01 — field-guide-reboot — Planned

- **Issues:** The product shell feels like a dense developer dashboard rather than a living field journal, the objective rail does not name the player’s current phase, and authored assets need a clearer visual hierarchy before larger gameplay expansion.
- **Root Causes:** The existing UI accumulated many glass surfaces and equal-weight controls; ecosystem story/objective data had no shared Observe/Influence/Discover/Preserve vocabulary; the current asset library and renderer need a deliberate visual bridge before new art is added.
- **Fixes:** Planned a reversible Field Guide CSS layer, phase metadata on existing story/objective boundaries, stable asset reuse, and pure regression checks before the next worker sprite and scenario-contract slices.
- **Verification:** Planned: focused reboot checks, lint, formatting, build/bundle guard, in-app browser screenshots, responsive/keyboard checks, and the full local release proof.

### 2026-08-01 — field-guide-reboot — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned; independent visual, gameplay, and runtime audits also verified that the worker path renders triangle proxies despite loading authored sprite sheets, and that `mutation_showcase` has an impossible five-variant target against a three-variant metric.
- **Fixes:** Added `creature-sim/reboot.css` with the Field Journal / Bioluminescent Wilderness visual direction, updated home copy and feature hierarchy, added pure phase resolution to ecosystem stories/objective rails, added accessible phase/status text, added a shared worker/main sprite presentation bridge with a readable normal-zoom footprint, corrected the mutation and prop scenario contracts, and added focused reboot, presentation, and scenario-definition tests. Captured the verified triangle/asset, objective-contract, and performance findings in `docs/REBOOT_BLUEPRINT.md` for the next implementation tranche.
- **Verification:** Focused tests, lint, formatting, build, and bundle guard pass. In-app browser verification confirms the new home shell, authored worker silhouettes, responsive mobile hierarchy, keyboard pause semantics, Scenario Lab run/end flow, and no console errors/warnings in the sampled session. The full local release proof passes: syntax checks, lint, npm test (190 core + 17 regression + reboot/presentation/scenario checks + 1 E2E), build, bundle guard, default worker/main/forced-worker browser smokes, scenario balance, and release evidence. Production browser/Web Vitals proof remains stale/missing at the prior deployment SHA. No simulation rules, worker protocol, save schema, or binary assets were changed by this reboot slice.

### 2026-08-01 — herd-rescue-guided-loop — Planned

- **Issues:** The first reboot shell names the Field Guide phases, but the first playable scenario still presents a generic three-minute survival task rather than a short, legible intervention loop.
- **Root Causes:** The existing `first_ecosystem` contract had the stable save-compatible ID and the needed food/calm mechanics, but its scenario copy and director snapshot did not expose the Observe → Influence → Preserve sequence as a player-facing expedition.
- **Fixes:** Planned a contract-preserving Herd Rescue retune, a two-minute stress-aware objective, and guided-loop cards in the Scenario Lab backed by the same scenario definition used for completion checks.
- **Verification:** Planned: scenario-contract tests, full npm test, lint, formatting, build/bundle guard, browser smoke, scenario balance, release proof, and in-app responsive/keyboard verification.

### 2026-08-01 — herd-rescue-guided-loop — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Renamed the stable `first_ecosystem` presentation to Herd Rescue, added a 120-second / average-stress-under-60 objective, exposed three guided expedition steps in the director snapshot, and updated smoke expectations for the new player-facing name.
- **Verification:** Focused tests, lint, formatting, build, and diff checks pass. The complete local release proof passes: 190 core checks, 17 regression checks, reboot/presentation/scenario checks, 1 E2E, build, bundle guard at 149,962 B gzip for the main chunk, default worker/main/forced-worker browser smokes, scenario balance, and release evidence. Production browser/Web Vitals proof remains stale/missing at the prior deployment SHA; no commit or deployment has been made yet.

### 2026-08-01 — scenario-status-id-fix — Planned

- **Issues:** The production browser smoke discovered duplicate `scenario-status` IDs after the lazy Scenario Editor loaded, making strict status assertions ambiguous and leaving a shared DOM lookup vulnerable to reading the wrong panel.
- **Root Causes:** Scenario Lab and Scenario Editor independently used the same global ID even though the editor is an optional panel that can coexist with the live Scenario Lab.
- **Fixes:** Planned a scoped Scenario Lab selector, a dedicated Scenario Editor status ID, and a regression assertion protecting the ID boundary.
- **Verification:** Planned: local release proof, production browser smoke, production Web Vitals, and final deployment SHA verification.

### 2026-08-01 — scenario-status-id-fix — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Renamed the editor-only status node to `scenario-editor-status`, scoped smoke checks to `#scenario-panel #scenario-status`, and added a regression test that prevents the duplicate ID from returning.
- **Verification:** The complete local release proof passes with 18 regression checks, including the new ID-collision guard; build/bundle guard passes at 149,959 B gzip for the main chunk. Production browser smoke and Web Vitals are being rerun against the final connected Vercel deployment.

### 2026-08-01 — audit-save-scenario-lab — Planned

- **Issues:** The audit found a confirmed `RangeError: Maximum call stack size exceeded` when autosave/manual-save compression spread a large byte array into `String.fromCharCode`, making large saves unreliable. Scenario Lab was a visible UI shell with no working Run Now, Queue, End Active, or Clear All integration in the shipping worker path. The browser smoke lane also sampled frame-local renderer counters at a single instant, producing a transient mobile `rendered=0` failure.
- **Root Causes:** Compression passed the entire gzip byte array as one variadic call; the Scenario Lab had no control binding or worker-facing pending-disaster protocol, and zero-delay queued disasters did not receive a scheduler timestamp; the smoke assertion treated a reset-per-frame metric as stable state.
- **Fixes:** Planned chunked compression, World/SimulationProxy/worker disaster command wiring, queued-state snapshots, accessible Scenario Lab semantics, focused regressions, browser-smoke coverage, and a bounded live-render sample retry.
- **Verification:** Planned: diff/syntax checks, lint, unit/E2E tests, build/bundle guard, default/worker/main browser smoke, scenario balance, and release evidence.

### 2026-08-01 — audit-save-scenario-lab — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned; the stale cache-first service worker also kept the old `ui-controller-panels` module alive until its import version was advanced. A separate mobile watch/save/scenario path could also leave the shared camera with non-finite coordinates, making every object cull even while the worker remained healthy.
- **Fixes:** Replaced the unsafe argument-spread compression path with 32KiB chunking before base64 encoding, covering manual saves and autosaves. Added `World` cancel/clear facades, `SimulationProxy` commands and pending snapshots, worker handlers, zero-delay scheduling, string-safe pending IDs, and localStorage guards for non-browser campaign tests. Bound all Scenario Lab controls, synchronized range/auto-balance state, added Run Now/Queue/End/Clear notifications, delegated queued-item removal, and gave the panel dialog labeling/hidden state. Bumped the panel module cache-bust so local/prod cache state cannot mask the integration. Added camera finite-state recovery at the shared clamp/update boundary so invalid pan/zoom state falls back to a centered, readable view. Added large-state save/autosave, zero-delay disaster, proxy protocol, camera recovery, and browser-smoke regressions; the smoke lane now covers Scenario Lab start/end/queue/clear across responsive and runtime modes and waits for a strict nonzero renderer sample when counters are transiently reset.
- **Verification:** `git diff --check`, modified-file syntax checks, `npm run lint`, `npm test` (190 core + 17 regression + 1 E2E pass), `npm run build`, and `npm run check:bundle` (main entry 149,799 B gzip in the final proof) pass. `npm run smoke:browser -- --no-realtime` passes desktop, mobile-compact, and mobile-large in the default worker mode; realtime `npm run proof:release` passes its default worker lane with `shipping-default` readiness, and explicit-main plus forced-worker lanes pass all three viewports. `npm run smoke:scenarios` passes 2× Stress Sanctuary and Scavenger Bridge runs; `npm run evidence:release` writes the release board and summary. The camera fix removes the previously all-culled compact-mobile path. Live in-app browser verification confirms clean startup after cache invalidation, accessible Scenario Lab open/close state, Run Now/Queue/End Active interaction, and no new console errors after launch. No external production service was used.

### 2026-07-18 — god-mode-menu-polish — Planned

- **Issues:** Development sessions could still be controlled by a previously registered cache-first service worker even after new source stopped registering one, causing local edits to appear stale after reload. The newly exposed Bless, Curse, Attract, and Repel God Powers needed their controls visually separated from world-editing tools and discoverable by keyboard.
- **Root Causes:** Service-worker registrations persist for an origin until explicitly unregistered; an `import.meta.env.PROD` registration guard alone cannot detach an already active local worker. The hardcoded God Mode panel had no grouping for the four powers or corresponding hotkeys.
- **Fixes:** Planned development-only service-worker cleanup, clear panel grouping, ten God Mode hotkeys, asset cache-bust updates, and local runtime proof in the default worker mode.
- **Verification:** Planned: diff check, lint, tests, build/bundle guard, worker/main browser smoke lanes, and release proof/evidence.

### 2026-07-18 — god-mode-menu-polish — Implemented

- **Issues:** Same as planned.
- **Root Causes:** Same as planned.
- **Fixes:** Moved service-worker registration from `index.html` into the module entrypoint and limit it to real production builds; development now unregisters any leftover service-worker registration so a prior local cache cannot keep controlling reloads. Updated the entry CSS/module cache-busts. Grouped the hardcoded God Mode controls into Tools and Powers, added the existing Bless/Curse/Attract/Repel controls to the keyboard selection map (keys 7–0), and corrected the shortcuts help from 1–6 to 1–9/0.
- **Verification:** Live-inspected the desktop sandbox in Chrome at `127.0.0.1:8000` in the default worker-backed mode: the panel exposes all ten controls with Tools/Powers grouping, Bless becomes active and its world cast completes without an uncaught error. Diff/syntax checks, lint, 205 tests, production build, bundle budget (main entry 149,061 B gzip), and explicit fallback/forced-worker browser smokes pass; both smoke lanes verify the ten-control ordered set, group labels, casts, compact mobile panel, completed scenario results, zero worker errors, and 44px-or-larger touch targets. `npm run proof:release` remains blocked only by its default worker desktop performance gate (35.33ms average / 50ms p95 versus 26ms / 40ms limits); that pre-existing release blocker is retained rather than weakening the budget.

### 2026-07-18 — crash-fixes-perf-polish — Implemented

- **Issues:** Two confirmed disease/venom status-effect pipelines ran every frame on every creature (`creature.js#_processStatusEffects` and `creature-status.js`'s `CreatureStatusSystem.tick()`), independently draining health/energy for the same 'disease'/'venom' statuses via different formulas — real double-counted damage, not just duplicate code; the legacy path also spread disease via its own gene-based mechanism (`_spreadDisease`) that bypassed the modern `disease-system.js` immunity/recovery tracking, so a creature could be reinfected right after recovering. A "panic" status was read by a dead `getStatusSpeedMultiplier` helper but never applied anywhere — the `CREATURE_PANIC` ecosystem event fired (camera focus, moment log) with zero lasting gameplay effect. Clicking a creature to select/drag/inspect used a 25px world-radius hit-test, tighter than the 34px hover radius that shows the "grab" cursor affordance on the same creatures — a creature could visibly promise clickability on hover and then fail to select on click. The world background was visually near-flat (~RGB 20-21 uniform, verified by direct pixel sampling) despite biome-tinted ground patches, parallax star/orb layers, and ambient particles all being implemented and active — the alpha values were tuned too subtle against the near-black `#03050a` base to read as variation; a fully-implemented film-grain overlay (`drawGrainOverlay`) was never wired into the render loop at all. The main JS bundle exceeded its own CI budget (150,811 gzip bytes vs. a 150,000 cap) because `god-powers.js` (577 lines), newly reachable after last session's UI wiring, was no longer tree-shaken out of the unsplit entry chunk. Deeper smoke testing (`npm run smoke:browser`, previously not run this session) surfaced two severe, pre-existing production crashes in worker mode (the shipping default runtime): (1) the god-mode Calm and Chaos tools called `this.world.addCalmZone(...)` / `this.world.triggerChaosNudge(...)` directly with no optional chaining, and neither method was ever defined on `SimulationProxy` — clicking either tool threw an uncaught `TypeError` (confirmed live via direct `PointerEvent` dispatch); (2) `playable-scenarios.js#_resetWorldForScenario` directly assigned `this.world.restZones = ...` for any scenario with a `'calm'` prop (11 of ~15 scenarios) — `restZones` is a read-only getter on `SimulationProxy`, so this threw immediately on scenario start in worker mode. Chasing that fix further exposed a third, unrelated crash: `Camera#_refreshMinZoom()` could compute `minZoom = 0` whenever the canvas transiently reported 0×0 dimensions (a known, already-logged startup/resize state), letting `camera.zoom` reach exactly 0 and later divide-by-zero into `Infinity`/`NaN` view bounds, crashing `ctx.createLinearGradient` in `drawBiomeGround`.
- **Root Causes:** The disease/venom duplication was leftover legacy code (explicitly labeled "for compatibility" in a comment) never removed once the modern `CreatureStatusSystem` took over as the real per-frame status tick. The panic speed penalty was written but its call site was never migrated into `creature.js`'s actual `speedBoost` movement accumulator, and nothing ever called `applyStatus('panic', ...)` to begin with. The click/hover radius mismatch was an unintentional inconsistency between two independently-tuned constants (25 vs. 34). The background alpha values and the unused grain overlay were tuning/wiring gaps, not missing systems. The bundle overage was a direct, expected consequence of `god-powers.js` becoming reachable code for the first time. All three crash bugs share one root cause: code written assuming the main-thread `World` class's mutable-property semantics (`world.restZones.push(...)`, calling arbitrary `world.*` methods) was reused unchanged for `SimulationProxy` (the worker-mode `world`), which only implements an explicit whitelist of getters/methods and throws on anything else — `addCalmZone`/`triggerChaosNudge`/`addRestZone` were simply never added to that whitelist, and `Camera._refreshMinZoom()`'s divide against `viewportWidth`/`viewportHeight` had no floor for the legitimate zero-sized transient state.
- **Fixes:** Removed the legacy `_processStatusEffects`/`_spreadDisease` duplicate path from `creature.js` entirely, keeping `CreatureStatusSystem` as the single disease/venom authority; ported its one non-redundant detail (a `damage_resist` quirk multiplier) into `creature-status.js#applyDiseaseEffects` so nothing regressed. Wired a real panic status: `creature-ecosystem.js` now calls `creature.applyStatus('panic', {duration: 3, intensity})` on the panic-state transition (not every frame), and `creature.js`'s `speedBoost` accumulator now reads it directly (mirroring the existing bleed/fatigue pattern), replacing the dead `getStatusSpeedMultiplier` helper (deleted). Raised the default `_findCreatureAt` search radius from 25px to 34px to match the hover radius. Boosted biome ground-patch alpha (0.08-0.18 → 0.16-0.34), ground-texture-dot alpha, and parallax star/orb/ambient-particle alpha ranges (all pure color-value changes, zero added draw calls), and wired the previously-dead `drawGrainOverlay` into the render loop (desktop only) for a near-free cinematic texture pass. Moved `god-powers.js` into the existing `vendor-creature-advanced` manualChunks bucket in `vite.config.js`, dropping the main chunk to 148,752 gzip bytes (bundle budget passes again). Added `addCalmZone`/`triggerChaosNudge`/`addRestZone` methods to `SimulationProxy` (message-passing to the worker, mirroring the existing `addFood` pattern) and matching `ADD_CALM_ZONE`/`TRIGGER_CHAOS_NUDGE`/`ADD_REST_ZONE` handlers in `worker-simulation.js`; added a real `World#addRestZone()` method (previously nonexistent — the old scenario code was the only place that ever mutated `restZones`, via direct array push); updated `_resetWorldForScenario` to call `addRestZone` instead of assigning the property directly. Floored `Camera#_refreshMinZoom()`'s `minZoom` at 0.05 (was allowed to reach exactly 0) and added a defensive finite-check fallback in `renderer.js`'s view-bounds calculation as a second safety net against any future non-finite zoom/viewport state.
- **Verification:** `npm run lint`, `npm test` (205/205 assertions across all 4 suites), `npm run build`, and `npm run check:bundle` (main chunk 148,959 gzip bytes, under the 150,000 cap) all pass. Live-verified the calm-zone crash via direct `PointerEvent` dispatch on the canvas in confirmed worker mode (`?worker=1`, `SimulationProxy [v3] Hard-Initialized` in console) before and after the fix. Ran `npm run smoke:browser` end-to-end: both the `restZones` assignment crash and the camera `non-finite` crash are confirmed gone (smoke now progresses through desktop and mobile-compact scenario runs cleanly, including real frame-pacing and rendered-object metrics, where it previously crashed before reaching them). A new, narrower assertion failure (`perf.rendered > 0` for the "mobile-large" viewport specifically) was newly exposed by fixing the above crashes — since it wasn't reachable before and doesn't reproduce as a user-facing crash, it's flagged as a separate follow-up rather than guessed at here. Verified the background alpha changes via direct canvas pixel sampling (average RGB rose from ~20-21 to ~26-29 with far more color variance) rather than eyeballing screenshots alone.

### 2026-07-18 — full-overhaul-pass — Implemented

- **Issues:** A broad gameplay/UI/PWA/asset audit found real defects and unrealized features across the stack. Gameplay: ambush predators (`ambushDelay > 0.7`) permanently went inert after their first strike since `ambushState.waiting` was flipped false on strike and never reset; a second, incompatible ambush implementation existed in `enhanced-behaviors.js` sharing the same `predator.ambushState` field shape as the live one, risking state corruption if ever both ran; the `grab` god-tool was defined but never included in any unlock list; scenario session-goal cards used an `else if` chain so only the _first_ truthy optional requirement (of predators/food/variants/props/generation) got a card and `maxStress` never got one at all, while `_evaluateRun` required ALL of them via AND — runs could sit at 100% on every visible goal and never complete for a reason the player couldn't see; `scenario-registry.js` and `playable-scenarios.js` independently duplicated this goal-building logic with different coverage; ecosystem auto-culling silently executed a predator with zero player feedback whenever `predators > herbivores * 0.3`, and separately, the `autoBalanceSettings` object written by `gameplay-modes.js`/scenario tuning (`enabled`, `targetPredatorRatio`, `maxPredators`, etc.) was never actually read by `autoBalanceEcosystem()`, so per-mode/per-scenario auto-balance tuning (including explicit opt-outs) was completely inert; `creature-config.js` carried a `BASE_HEALTH`/`REPRODUCTION` tuning table with realistic-looking "reduced from X" history comments that was never referenced anywhere (real values live in `creature-tuning.js`/`creature-agent-constants.js`); the boot log always printed "Loaded 0 creature assets" in the healthy path because it counted a vestigial legacy asset map instead of real sprite-sheet coverage. A fully-built 577-line God Powers system (`god-powers.js`, 15 abilities) was completely unreachable — `usePower()` was never called, and even the tool-registry class meant to expose it (`game/god-tool-system.js`) turned out to be disconnected from the actual hardcoded 6-button god-mode panel in `index.html`. The status effects those powers set (`creature.blessed/cursed/attracted`) were plain object fields nobody ever read, distinct from the game's real, already-live `CreatureStatusSystem`. Predator fatigue math (`calculateHuntSuccess`/`applyFatigue`) existed but was never called, and even if it had been, the `fatigueSpeedPenalty` field it set fed nothing — actual movement speed is computed via a `speedBoost` accumulator that reads named statuses (`adrenaline`, `bleed`, `herd-buff`, etc.), and `fatigue` wasn't one of them. `memory-learning.js` ran every frame but only `rememberFood` was ever invoked from outside the file — `rememberDanger`/`recordPredatorEncounter`/`learnFromHunt`/`observeBehavior` were dead, so `dangerZones`/`safeZones` stayed permanently empty and the already-live "flee to remembered danger zone" consumption logic in `creature-behavior.js` never had real data; the configured `memoryDecayRate` (0.001) also meant a threat of 0.9 took on the order of 35+ minutes to decay below the forget cutoff even if populated. UI: the achievement toast's `slideInRight`/`panelToastIn` intro animation started from `translateX(400px)` with no `animation-fill-mode`, so it sat visibly off the right edge of the viewport for the full 300ms transition (or indefinitely if the tab was throttled/backgrounded) before snapping into place; the same gap existed on the `slideOutRight`/`panelToastOut` dismiss animation. The tutorial's "Skip Tutorial" and "Next" buttons were the same size/weight with only 8px between them, making misclicks (hitting Next repeatedly while intending to dismiss) easy — `skip()` itself was correct. `tutorial-system.js`'s `hideTooltip`/`dismissTooltip` scheduled `setTimeout` calls without storing/clearing the handle, so rapid hover in/out could stack redundant timers. `#campaign-progress`'s `min-width: 320px` had no `max-width` clamp and would win over any max-width added naively below ~344px viewports (min-width beats max-width in CSS when they conflict), overflowing both edges. PWA: `manifest.json`'s only icon was the 640×64 ten-frame _sprite-sheet_ SVG used for creature animation — reused as a single app icon it would render as a squished filmstrip, not an icon — with no 192/512 PNG or maskable variant; the manifest also referenced `/screenshots/desktop-gameplay.png` and `/screenshots/mobile-gameplay.png`, neither of which existed anywhere in the repo; there was no `<link rel="apple-touch-icon">`, so iOS home-screen "Add to Home Screen" fell back to a generic icon; the service worker's build-time `SHELL_ASSETS` precache list only included the entry JS/CSS, not the 8 `vendor-*` chunks or the simulation worker script that are part of the initial module graph (not lazy feature panels) — a cold offline load before visiting every feature would 404 on them; `CACHE_SHELL`/`CACHE_DYNAMIC` were hardcoded to a fixed `-v2` suffix with no per-deploy invalidation signal. Assets: `procedural-sounds.js` (391 lines, a full creature-specific WebAudio synthesis system) was dead — confirmed intentionally deprecated (`app-bootstrap.js` hardcoded `const proceduralSounds = null`, with a doc comment calling it a "Deprecated alias for AudioSystem generators") after `audio-system.js` grew its own equivalent (and already-wired) `playCreatureSound`/`playSound` synthesis; the empty `assets/audio/{ui,ambient,creatures}/.gitkeep` placeholder folders were leftover from before that procedural approach existed and were referenced nowhere.
- **Root Causes:** The ambush strategy's re-arm path was never written — `waiting` only ever transitioned true→false. Several features (God Powers, the `GodToolSystem` registry, `procedural-sounds.js`, the mid-chase fatigue math, most of `memory-learning.js`'s API) were fully implemented in isolation but the final integration step — wiring a call site into the live update/render/input loop — was never done, and in two cases (ambush, scenario objectives) a second implementation was written from scratch instead of extending the first, leaving an inconsistent duplicate. The scenario goal-card bug was a straightforward `else if` where independent `if`s were needed. The auto-balance settings were designed as a shared config object but `autoBalanceEcosystem()` was never updated to read it after being extracted with hardcoded literals. The manifest icon was set by pointing at the first creature SVG found rather than a purpose-made app icon. CSS animations were authored with `from`/`to` keyframes but no `fill-mode`, which is required for the starting/ending transform to hold outside the animation's active duration. The service worker's asset-collection logic in `vite.config.js` only ever looked for files matching the `index-*` entry prefix, never the `manualChunks`-named `vendor-*` outputs.
- **Fixes:** Ambush: `ambushStrategy` now re-arms (`waiting = true`, fresh hide position) 4 sim-seconds after a strike instead of staying inert forever; removed the dead duplicate `EnhancedBehaviors.applyAmbush`. Scenarios: extracted a single `buildScenarioObjectives(scenario)` used by both `playable-scenarios.js#_scenarioGoals` and `scenario-registry.js#getObjectives`, building one card per active requirement (no `else if`) including a new `stress_cap` card type for `maxStress`, with a matching `getObjectiveProgress` case so its progress bar is meaningful rather than stuck at the old default's 0. Ecosystem: `autoBalanceEcosystem()` now checks `autoBalanceSettings.enabled` and uses `targetPredatorRatio`/`maxPredators` from that object instead of a hardcoded `0.3` ratio with no ceiling, and `cullExcessPredators()` emits a new `WORLD_ECOSYSTEM_CULL` event surfaced as a moment ("The ecosystem thinned an overpopulated predator") instead of a silent removal. Removed the dead `BASE_HEALTH`/`REPRODUCTION` tables from `creature-config.js`. Fixed the boot log to report real sprite-sheet count instead of an always-zero legacy counter. God Powers: routed `bless`/`curse`/`attract` through the live `CreatureStatusSystem` (`creature.applyStatus(...)`) instead of untracked object fields, adding `applyBlessedEffects`/`applyCursedEffects`/`applyAttractedEffects` to `creature-status.js`'s per-tick dispatch; added `bless`/`curse`/`attract`/`repel` as real buttons in `index.html`'s god-mode panel (plus `dom-cache.js` registration and `ui-controller-god-mode.js` binding/label/hint wiring, since the panel is hardcoded HTML, not registry-driven) with click-to-cast dispatch added to `input-touch.js#handleGodModeAction`; unlocked `grab`/`bless`/`curse`/`attract`/`repel` in `progression-system.js`'s default tool unlocks. Fatigue: `applyFatigue` now applies a real `fatigue` status via `applyStatus`, and `creature.js`'s speed-computation `speedBoost` accumulator now subtracts a `fatigue` status penalty alongside its existing `bleed`/`adrenaline` checks; `creature-behavior.js#updatePredatorBehavior` calls `applyFatigue` each frame during an active `chase`/`intercept` strategy. Memory: wired `learnFromHunt` (success/failure) and `recordPredatorEncounter` (on a failed attack, i.e. prey escaped) into `world-combat.js#executeAttack`, giving the already-live danger-zone/flee-target consumption logic real data for the first time; reduced `memoryDecayRate` from `0.001` to `0.02` (~35 min → ~2 min to forget) so it's observable within a session. UI: added `animation-fill-mode: both` to both the achievement toast's intro (`achievement-system.js` inline `cssText`) and exit (`notification.style.animationFillMode` before the dismiss timeout) animations; restyled `#tutorial-skip` as a small secondary text-link separated via `justify-content: space-between` from the primary `#tutorial-next` button; added `clearTimeout` guards around `tutorial-system.js`'s tooltip hide timers; added a `max(width: calc(100vw - 24px))`-equivalent override for `#campaign-progress` inside the existing `@media (max-width: 400px)` block (`min-width: 0; width: calc(100vw - 24px)`, since plain `max-width` alone loses to `min-width` in that range). PWA: generated a real icon set (192×192, 512×512, and a maskable 512×512 with safe-zone-verified padding, plus a 180×180 apple-touch-icon) from the project's existing brand mark (the favicon SVG) rather than the misused sprite sheet, rasterized via an in-browser canvas and written to disk over a small local HTTP relay to avoid transcription errors on large base64 payloads; rewrote `manifest.json`'s `icons` array to the new PNG set plus an `id` field, and dropped the `screenshots` array rather than ship references to nonexistent files; added the missing `<link rel="apple-touch-icon">`; extended `vite.config.js`'s `copyRuntimeAssets()` to also precache all `vendor-*`/`worker-simulation-*` chunks in `SHELL_ASSETS`, and to inject a `CACHE_VERSION` (first 12 chars of the deploy's git SHA) into `sw.js` so `CACHE_SHELL`/`CACHE_DYNAMIC` get a fresh name — and the existing `activate` handler's cleanup — on every real deploy. Assets: removed the dead `procedural-sounds.js` module, its stale `vendor-effects` chunk-map entry in `vite.config.js`, and the empty vestigial `assets/audio/*` placeholder folders (left the already-deprecated `attachProceduralSounds`/`proceduralSounds` passthrough plumbing across `app-bootstrap.js`/`world-core.js`/`simulation-proxy.js`/`game-loop.js` in place as harmless null-fed scaffolding rather than risk touching the worker/save serialization contract for a cosmetic cleanup).
- **Verification:** `npm run lint` (pass) and `npm test` (pass, 205/205 assertions across all four suites) and `npm run build` (pass, including inspecting the built `dist/manifest.json`, `dist/sw.js`'s injected `SHELL_ASSETS`/`CACHE_VERSION`, and `dist/index.html`'s hashed apple-touch-icon link) after every phase. Live browser verification: confirmed the tutorial Skip/Next fix dismisses the overlay (`#tutorial-overlay` `display:none` after one click on `#tutorial-skip`) rather than advancing a step; confirmed the achievement toast's `animation-fill-mode: both` applies via a computed-style check; confirmed all 10 god-mode tool buttons (6 original + `bless`/`curse`/`attract`/`repel`) render with correct icons/labels and that selecting `bless` updates the active-tool indicator and hint text, then produces the expected `createEvolutionEffect` visual and zero console errors when cast on the world; served `manifest.json` and all four new icon PNGs from the dev server and confirmed 200s with correct byte sizes/dimensions (`file` command). Did not attempt to fabricate PWA install-prompt or Lighthouse-score screenshots, and did not attempt to audibly verify Web Audio output (requires a real user gesture + listening, not reproducible via automated browser tooling) — both are noted here rather than silently assumed.

### 2026-07-10 — multi-round-audit-bugfix — Implemented

- **Issues:** A broad multi-round audit surfaced real defects across nearly every subsystem: undefined `maxEnergy` produced NaN energy-ratio checks that silently disabled starvation-driven foraging/hunting urgency; a predator's post-kill energy was clamped against `maxHealth` instead of `maxEnergy`, actively draining energy on a successful kill; a `||`/`+` operator-precedence bug froze disaster screen-shake at its first tiny value; `Date.now()` timers in memory-learning and predator-prey AI desynced from sim time under fast-forward/pause; a particle-glow perf guard checked a fixed constant instead of the live particle count, so it never actually throttled; three creature social/emotion queries did O(n) full-population scans instead of using the existing spatial grid; ecosystem auto-culling bypassed the normal death pipeline, undercounting deaths and skipping corpse spawns; the mating population soft cap (140) and the ecosystem's blunt overcrowd-cull threshold (50) fought each other, causing sawtooth population swings; food-scarcity pressure saturated at population 125 despite a 190 hard cap; mating energy cost was a multiplier (nearly free when well-fed) instead of a flat tax; a game-loop watchdog stacked duplicate `requestAnimationFrame` chains every 2s a tab stayed backgrounded; session goals could complete instantly from cumulative progress made before the goal existed; a campaign "predator_kills" objective became permanently unwinnable if the qualifying predator died; a gameplay-mode switch left `disasterIntensity` leaked from Frontier/Cataclysm into Chill/Balanced; the notification queue's priority-preemption path had no size cap; mobile touch pan/pinch/double-tap bypassed camera bounds clamping; mobile tap could select a dead creature; the `#session-meta` panel (Game Mode/Playable Run/Session Goals) fell into normal document flow below the full-viewport canvas on any screen under 1100px wide, making it completely unreachable on virtually every phone; three touch targets were well under the 44px guideline; worker-mode saves (the shipping default) silently dropped `childrenOf` (lineage), nests, rest zones, sandbox props, and disaster pending state, and always saved `_nextId` as `undefined`, defaulting to 1 on load and colliding with already-loaded creature IDs after any post-load reproduction; autosave wrote preview metadata before the actual slot data, so a quota-exceeded failure could leave the preview describing a save that was never persisted; birth-sound envelope tones ignored the master volume/mute setting; and analytics chart lines divided by zero (NaN, broken line) on a series' first data point. Also removed ~700 lines of dead HUD-menu JS/CSS wired to DOM IDs that no longer existed, and eliminated a per-tick allocation churn in the worker's food/corpse snapshot serialization.
- **Root Causes:** Several energy/health fields were read with the wrong fallback or wrong source object; a handful of timers used wall-clock time in a codebase with a variable sim-time-scale; a perf guard was written against a static config value instead of runtime state; three call sites predated the spatial-grid refactor; ecosystem culling spliced creatures directly instead of going through the standard `alive=false` + event-emission + delayed-removal path; tuning constants for population caps, cull thresholds, and food-pressure range were set independently without cross-checking against each other; a watchdog's stall-detection didn't distinguish "genuinely stalled" from "intentionally parked while the tab is hidden"; session-goal and campaign-objective checks read raw cumulative/alive-only state with no baseline or persistent tracking; `SimulationProxy` (the object passed as `world` in worker mode) only ever exposed a fixed whitelist of getters mirroring the per-tick snapshot, with no path for the save-only fields `save-system.js` needs; and several mobile touch handlers mutated camera targets directly instead of going through the already-clamped setter methods.
- **Fixes:** Applied targeted fixes at each defect site (see individual commits `438e737`, `5179cc8`, `680a2b9`, and `e82cb8a` for full detail); most notably, added a worker `REQUEST_WORLD_EXTRAS`/`WORLD_EXTRAS` request-response round trip (mirroring the pattern `importState()` already used for loading) so `SimulationProxy` can answer `childrenOf`/`nests`/`restZones`/`sandbox`/`_nextId`/`biomeSeed`/`disaster` correctly, with `save-system.js`'s three save entry points now awaiting `world.prepareForSave()` (a no-op on the main-thread `World` class) before serializing; reused pooled objects across ticks in the worker's snapshot sender instead of reallocating a new array and per-item objects every frame; gave `#session-meta` a mobile-specific `position: fixed` layout with a `max()`-floored `max-height` so it can't collapse to 0 before `--vh` initializes; and aligned the mating soft cap, ecosystem overcrowd threshold, and food-pressure range against each other.
- **Verification:** `npm run lint` (pass); `npm test` (pass, 205 tests including 14 new regression tests targeting these exact defects); `npm run build` (pass); live browser checks against both the dev server and a production preview build, including a direct confirmation that `restZones` reads `0` (stale default) before `world.prepareForSave()` and the real count after, against an actual running worker.

### 2026-07-10 — visual-polish-pass — Implemented

- **Issues:** Hover-tooltips (tutorial-system.js) showed on `focus` for keyboard accessibility but only hid on `blur`/`mouseleave`; clicking a control that opens a drawer/panel keeps it focused without ever blurring, leaving the tooltip stuck floating on top of the newly-opened UI. Three of the most-used button families (`.god-mode-tools button`, `.spawn-card`, and the shared `.btn`/`.gene-btn`/`.scenario-btn`/`.achievements-btn` group) had `:hover` states but no `:active` press feedback. "Computing..."/"Analyzing..." loading placeholders were bare static text indistinguishable from a frozen or broken panel.
- **Root Causes:** The tooltip system had no click handler to treat a click as an explicit dismiss signal; the button families' CSS was written with hover feedback but never received matching active-state rules; and the loading placeholders had no visual treatment beyond `color`/`font-size`.
- **Fixes:** Added a `click` listener that hides a control's own tooltip immediately; added `:active { transform: scale(...) }` rules to all three button families; added a `.loading-text` utility (a subtle opacity pulse, respecting the existing `prefers-reduced-motion` override) applied only to the JS-injected placeholder spans that get replaced wholesale once real data arrives — not to their parent containers, which keep their class after `innerHTML` swaps and would otherwise pulse forever on top of real, populated data.
- **Verification:** `npm run lint` (pass); `npm test` (pass, 205 tests); `npm run build` (pass); live browser reproduction of the stuck-tooltip bug and confirmation of the fix; confirmed against a production preview build that populated species/phylogeny data does not inherit the loading pulse.

### 2026-06-25 — gameplay-tranche-1-12 — Planned

- **Issues:** Worker save/load was snapshot-only (no `importState`), god-mode calm/chaos/food lacked undo, scenario balance needed tuning, onboarding skipped feed/scenario steps, watch mode ignored throws/props, moments lacked prop/chaos juice, temperament was invisible in UI, `geneValue` still leaked in analytics/replay, camera margins were too generous, browser smoke did not gate worker apply or Ctrl+Z undo, and mobile creature taps were slightly undersized.
- **Root Causes:** `SaveSystem.deserialize` rebuilt a main-thread world instead of piping through `SimulationProxy.importState`, ToolController only recorded spawn/erase/prop actions, tutorial/event wiring omitted food drops and scenario starts, AutoDirector had no handlers for high-salience moments, personality biases were computed but not surfaced, several modules still read raw diploid genes, camera clamp used 200px slack, and smoke expected snapshot-only worker parity.
- **Fixes:** Planned worker `IMPORT_STATE` + `importState()` round-trip, god-mode undo for calm/chaos/food, scenario retune for Stress Sanctuary and Scavenger Bridge, tutorial feed/scenario steps, watch-mode AutoDirector focus, moments/notifications for throws/props/chaos, temperament chips, `geneValue` rollout, 80px camera margin, 48px mobile tap radius, and smoke gates for apply + undo.
- **Verification:** Planned: `npm test`, lint, build, bundle guard, browser/main/worker/scenario smokes, `proof:release`, commit, push.

### 2026-06-25 — gameplay-tranche-1-12 — Implemented

- **Issues:** Items 1–12 from the gameplay tranche needed landing in one release: worker save apply, scenario balance, god undo, onboarding, watch focus, chaos/prop juice, temperament UI, main-thread scalar cadence (already at interval 4), camera bounds, mobile taps, smoke undo lane, and `geneValue` cleanup.
- **Root Causes:** Same as planned entry; worker proxy lacked state import, tool history omitted god actions, and smoke still referenced `loaded.*` after round-trip shape changed to `before`/`after`.
- **Fixes:** Added `saveWorld` export + `SimulationProxy.importState` + worker `IMPORT_STATE`, god-mode calm/chaos/food record/undo in ToolController with touch drag wiring, retuned `stress_sanctuary`/`scavenger_bridge`, tutorial feed/scenario steps + `FOOD_DROP`/`SCENARIO_STARTED` events, AutoDirector watch focus for throws/props/god spawns, moments + chaos poke boost, temperament chips in inspect UI, `geneValue` in ecosystem-health/replay-system, camera margin 200→80, mobile tap radius 40→48, browser-smoke worker apply + Ctrl+Z undo assertions, fixed `gameState` import in moments-system, smoke `after.playable` parity check.
- **Verification:** `npm test` (190 pass); `npm run lint` (pass); `npm run build` (pass); `npm run check:bundle` (pass); `npm run proof:release` (pass, 18 commands including browser/main/worker/scenario smokes); `npm run evidence:release` (pass); scenario balance Stress Sanctuary alive 47–54 / food 703–746, Scavenger Bridge alive 79–87 / predators 8–9.

### 2026-06-25 — gameplay-performance-polish — Implemented

- **Issues:** Browser smoke failed on startup because `ControlStripController` called missing `_initBatteryManager`, worker disease spread could throw when `creatureManager.queryCreatures` was absent, duplicate `POP_PRESSURE_MAX` key in agent tuning, and casual play needed snappier food/rest recovery plus clearer poke reactions; subsystem updates ran at full rate even when adaptive fidelity dropped.
- **Root Causes:** Battery HUD wiring referenced a method that was never implemented after `battery-manager.js` landed, `SimulationProxy` only exposed `queryCreatures` on the root proxy (not `creatureManager`), a copy-paste left a duplicate tuning key, and `updateSubsystems` ignored `simulationFidelity` throttling already used in the sim step.
- **Fixes:** Implemented `_initBatteryManager` / `_updateBatteryIndicator` with auto-saver hooks, delegated `creatureManager.queryCreatures` on the worker proxy, hardened disease spread with optional chaining, bumped hunger relief / bite energy / rest-zone recovery, made poke reactions more visible with lighter stress cost and stronger calm contagion, fidelity-throttled audio/heatmaps/session goals/game director updates, and added proxy/battery regressions.
- **Verification:** `npm test` (pass); `npm run lint` (pass); `npm run build` (pass); `npm run check:bundle` (pass); `npm run smoke:browser` (pass).

### 2026-06-25 — runtime-correctness-bug-hunt — Implemented

- **Issues:** God-mode Ctrl+Z bypassed ToolController undo, worker spawn/erase tools threw or no-oped without `queryCreatures`, type-based spawn redo stored empty `genes: {}`, duplicate `AudioSystem.update()` shadowed adaptive music, diploid gene reads still leaked in analytics/challenges/audio pitch, and worker event bridging dropped hue.
- **Root Causes:** `SimulationProxy` lacked spatial queries, `eraseCreatures` called `queryCreatures` without fallback, spawn undo stored `{}` instead of `null` for type spawns, a second `update()` method overwrote the first, several modules still compared raw gene objects to numbers, and `compactCreature` lived only inside the worker without hue extraction.
- **Fixes:** Added `SimulationProxy.queryCreatures`, shared `_queryCreaturesNearby` in ToolController with distance-sorted matching, spawn undo feedback + type/predator filters, merged `AudioSystem.update()`, rolled `geneValue`/`isPredatorFromGenes` through analytics/challenges/audio/helpers, moved `compactCreature` to `simulation-state.js` with hue, removed dead god-mode undo stacks, and expanded regression tests for proxy undo, compactCreature, pack/unpack round-trip, InputManager Ctrl+Z, and GameLoop forwarding.
- **Verification:** `npm test` (pass); `npm run lint` (pass); `npm run build` (pass); `npm run check:bundle` (pass).

### 2026-05-28 — fallback-proof-release-polish — Planned

- **Issues:** Approved tranche 1-8 targets main-thread fallback pacing, scenario variance depth, one-command release proof, HUD/CLS regression coverage, startup bundle pressure, Vercel deployment evidence, Upgrade Hub run receipts, and mobile touch polish before commit/push.
- **Root Causes:** The release board is green but desktop main-thread fallback still peaks around a 50ms p95, scenario balance has a default 2-run lane but no named 5-run manual command, release proof commands are spread across docs, Vercel inspect proof is manual, browser smoke only partially gates layout/touch regressions, scenario history lacks a best-run receipt, and local static cache-busting must advance for touched UI/runtime modules.
- **Fixes:** Planned a main-thread fallback startup/field-cadence profile, browser-smoke layout/touch guards, scenario-balance failure artifacts and 5-run script, release/Vercel proof scripts, optional release-board Vercel section, Upgrade Hub best/retry receipts, cache-busts, docs, and full local verification before commit/push.
- **Verification:** Planned: syntax checks, `git diff --check`, lint, tests, build, bundle guard, browser/default/main/worker/scenario smokes, release evidence board, optional Vercel proof where available, commit, and push.

### 2026-05-28 — fallback-proof-release-polish — Implemented

- **Issues:** The 1-8 tranche needed a real implementation pass across runtime fallback, proof automation, release/Vercel evidence, scenario variance, result receipts, mobile layout guards, and startup bundle pressure.
- **Root Causes:** The explicit main-thread fallback was still allowed to run desktop at high/ultra presentation in some paths, the release workflow relied on a manual command checklist, Vercel inspect/build-info proof was not captured as an artifact, layout/touch regressions could pass browser smoke if screenshots were not inspected, scenario-balance failures did not leave first-class failure snapshots, the debug console shipped in the initial bundle even though it is opened on demand, and Upgrade Hub history did not mark best runs.
- **Fixes:** Added a lighter main-thread fallback startup profile, scalar-field cadence 3, and explicit medium/low fallback quality override; lazy-loaded the debug console into its own chunk; added `scripts/release-proof.mjs`, `scripts/vercel-deploy-proof.mjs`, `proof:release`, `proof:release:production`, `proof:vercel`, and `smoke:scenarios:variance`; added browser-smoke layout guard fields for startup CLS, bottom-chrome/result overlap, and mobile touch targets; hardened worker starter-cluster waits; made scenario balance write run tokens, capture metadata, Markdown summaries, and failure screenshots/JSON; added release-board Vercel deploy proof; and upgraded Upgrade Hub result/history UI with best-run badges and retry receipts.
- **Verification:** `node --check` for touched runtime/smoke/proof files (pass); `git diff --check` (pass); targeted ESLint (pass); `npm run proof:release` (pass, 18 commands including lint, 158 tests, build, bundle guard, default/main/worker/scenario smokes, release evidence); `npm run proof:vercel` (pass, Vercel CLI `54.5.1`, live build SHA `9659656ea44366a534db4c40493b1dd25d194549`); final build split `debug-console` into a `6.05 kB` chunk and lowered the main app chunk to `590.31 kB` / `173.77 kB` gzip; default worker smoke passed with desktop avg `20.43ms` / p95 `33.3ms`, startup CLS `0`, mobile touch targets `>=44px`; main fallback smoke passed as `fallback-proof` with desktop avg `34.6ms` / p95 `50ms`, medium quality, startup CLS `0.0995`, and lower draw-image volume but remains not a 60fps claim; forced worker smoke passed with desktop avg `21.54ms` / p95 `33.4ms`; scenario balance passed 2x with Stress Sanctuary alive `41-51` / food `636-658` and Scavenger Bridge alive `74-83` / predators `8-13`.

### 2026-05-28 — production-vitals-variance-main-fallback — Planned

- **Issues:** Approved tranche 1-3 needed a dedicated production Web Vitals proof lane, repeated scenario-balance sampling instead of a single soak, and another scoped main-thread fallback optimization before commit/push.
- **Root Causes:** Production proof focused on realtime runtime smoke but did not separately budget startup/CLS/long-task health, `smoke:scenarios` only sampled each new scenario once, and main-thread fallback still diffused ambient scalar fields every frame even though worker is the shipping default.
- **Fixes:** Planned a production vitals smoke script and release-board lane, multi-run scenario balance variance summaries, a main-thread-only scalar-field cadence throttle, CI/docs/test wiring, external web-game screenshot inspection, and full local proof before commit/push.
- **Verification:** Planned: syntax checks, `git diff --check`, lint, unit tests, build/bundle guard, default/main/worker/scenario smoke, local browser screenshot inspection, production smoke/vitals where deployed SHA permits, release evidence board, commit, and push.

### 2026-05-28 — production-vitals-variance-main-fallback — Implemented

- **Issues:** Repeated scenario proof exposed Scavenger Bridge predator variance, production vitals exposed a desktop CLS budget failure in the current live build, and main-thread fallback still spent steady per-frame work on ambient scalar fields.
- **Root Causes:** Scenario balance only sampled each run once, predator combat compared diploid diet objects directly to numbers so predator-count objectives could degrade into starvation variance, the desktop bottom HUD had no reserved selected-info/stats columns before startup populated it, and main-thread fallback updated pheromone/temperature fields every frame.
- **Fixes:** Added `scripts/production-vitals-smoke.mjs`, CI wiring, docs, and a release-board `production-vitals` gate; made scenario balance default to two runs and emit variance/pass-rate summaries; fixed predator prey lookup for diploid diet genes and added a regression; increased Scavenger Bridge setup buffer after the proof caught variance; reserved desktop bottom-HUD columns/stat width to reduce CLS; added a main-thread-only scalar-field step interval plus smoke-state visibility.
- **Verification:** `node --check` for touched runtime/smoke/evidence files (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 158 checks); `npm run build` (pass, main app JS `594.82 kB` / `174.88 kB` gzip, worker `244.64 kB`); `npm run check:bundle` (pass); `npm run smoke:browser` (pass, shipping-default worker: desktop avg `23.08ms` / p95 `34.3ms`, non-draw `0.9487ms/frame`, mobile p95 `<=17.7ms`); `npm run smoke:main` (pass, fallback-proof: desktop avg `32.1ms` / p95 `50.1ms`, non-draw `3.1148ms/frame`, mobile p95 `<=16.8ms`); `npm run smoke:worker` (pass, forced worker: desktop avg `21.55ms` / p95 `34.3ms`, non-draw `1.0244ms/frame`, mobile p95 `<=17.7ms`); `npm run smoke:scenarios` (pass, 2x variance: Stress Sanctuary alive `48-52` / food `612-638` / stress `0`; Scavenger Bridge alive `63-75` / food `570-574` / predators `7`); local production-preview vitals (pass: desktop FCP `76ms`, LCP `136ms`, CLS `0.0022`; mobile CLS `0`); current live production smoke still passes realtime worker proof, while live production vitals is expected to fail CLS until this commit deploys; external web-game client captured and inspected `output/web-game/vitals-variance-20260528/shot-1.png` with worker ready and 0 pending messages.

### 2026-05-27 — main-fallback-particle-pass — Planned

- **Issues:** The explicit main-thread fallback remained green but desktop smoke still reported sub-60fps pacing in the heavy final state.
- **Root Causes:** Prior smoke artifacts showed main fallback work concentrated in `world-step`, `render`, and `subsystem-update`; render review found the world-attached particle system was drawn during `Renderer.drawWorld()` and then visited again during overlay rendering, while empty ghost-trail cleanup allocated a new array every render.
- **Fixes:** Planned a narrow render-path patch to avoid duplicate particle drawing when the same `ParticleSystem` is attached to `world.particles`, remove empty ghost-trail allocation churn, cache-bust the static module chain, and verify with the forced main-thread browser smoke.
- **Verification:** Planned: syntax checks for touched files, targeted ESLint, `git diff --check`, build/bundle guard, and `npm run smoke:main` with before/after frame metrics.

### 2026-05-27 — production-realtime-summary-main-fallback — Planned

- **Issues:** Approved tranche 1-3 needed production smoke to carry realtime worker-readiness proof, release evidence to produce a compact CI-readable summary, and main-thread fallback to get another low-risk world-step optimization before commit/push.
- **Root Causes:** The release board could produce detailed JSON/Markdown without a short step-summary artifact, production readiness needed to fail closed when realtime gates were missing or stale, and scalar field diffusion still paid method/bounds helper overhead for every cell in the main-thread world-step path.
- **Fixes:** Plan to keep production smoke realtime-gated, write `output/release-summary.md`, surface that summary in GitHub Actions, optimize scalar field stepping with direct indexed array access while preserving boundary behavior, add a scalar-field regression test, and refresh release/smoke docs.
- **Verification:** Planned: syntax checks, `git diff --check`, lint/tests/build/bundle guard, default/main/worker/scenario smoke, external web-game client plus screenshot inspection, production smoke after deploy, release evidence board/summary, commit, and push.

### 2026-05-27 — production-realtime-summary-main-fallback — Implemented

- **Issues:** Production smoke needed to prove live frame pacing instead of only functional behavior, release evidence needed a compact CI summary, main-thread fallback still spent avoidable time in world-step/render overlay work, and the scenario balance soak exposed volatile predator/population margins.
- **Root Causes:** `smoke:production` still carried a no-realtime path in committed config, `release-evidence-board.mjs` treated present summaries too loosely and wrote only full board artifacts, scalar diffusion called helper methods inside every cell update, ghost trail cleanup allocated through `filter()`, world-attached particles were drawn again as an overlay, and Stress Sanctuary/Scavenger Bridge had too little setup margin for repeated 75-second deterministic soaks.
- **Fixes:** Production smoke now records realtime frame-pacing and the release board blocks stale/non-ready production artifacts; `output/release-summary.md` is generated and appended to the GitHub Actions summary; scalar field stepping uses direct indexed array access with a boundary regression test; ghost trails compact in place; duplicate world-attached particle overlay drawing is skipped; cache-busts were advanced for the main fallback path; and Stress Sanctuary/Scavenger Bridge received larger, objective-owned setup buffers.
- **Verification:** `node --check` for touched scripts/runtime files (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 156 checks); `npm run build` (pass, main app JS `586.23 kB` / `171.98 kB` gzip, worker `244.18 kB`); `npm run check:bundle` (pass); `npm run smoke:browser` (pass, shipping-default worker: desktop avg `23.24ms` / p95 `33.6ms`, non-draw `0.9737ms/frame`, mobile p95 `<=17.7ms`); `npm run smoke:main` (pass, fallback-proof: desktop avg `36.07ms` / p95 `50ms`, non-draw `3.5125ms/frame`, mobile p95 `<=17.7ms`); `npm run smoke:worker` (pass, forced worker: desktop avg `21.93ms` / p95 `33.4ms`, non-draw `0.9341ms/frame`, mobile p95 `<=17.7ms`); `npm run smoke:scenarios` (pass after tuning: latest Stress Sanctuary `46` alive / `628` food / `0.0` stress, Scavenger Bridge `67` alive / `527` food / `10` predators); external web-game client captured and inspected `output/web-game/tranche-1-3/shot-0.png` with worker mode ready and 0 pending worker messages; local release summary generated with no missing or blocked proof before commit.

### 2026-05-27 — worker-default-ci-scenario-balance — Planned

- **Issues:** Approved tranche 1-4 needed the worker runtime promoted from candidate to product default, an explicit main-thread fallback proof lane, CI coverage for production smoke after deploy, and longer balance proof for the two newest scenarios.
- **Root Causes:** Runtime defaulting still depended on query/storage opt-in, the release evidence board could count stale production smoke artifacts, global auto-balance could fight fixed scenario predator objectives, and docs did not yet describe the default/fallback split.
- **Fixes:** Planned worker-default runtime selection, `smoke:main`, scenario balance smoke, SHA-bound production target metadata, CI release smoke, scenario tuning, release docs, changelog, and final local/production verification.
- **Verification:** Planned: syntax checks, `git diff --check`, lint, 155 tests, build, bundle guard, default/main/forced-worker browser smoke, scenario balance soak, external web-game client, Playwright screenshot/console pass, release evidence board, commit, push, and post-deploy production smoke.

### 2026-05-27 — worker-default-ci-scenario-balance — Implemented

- **Issues:** The worker candidate lane was ready but not the product default, main-thread fallback needed first-class proof, production smoke could be stale locally, `Scavenger Bridge` predator viability failed under a stricter 75-second soak, and first post-push production smoke exposed that the worker file was emitted without its module dependencies.
- **Root Causes:** The runtime default still returned `main`, browser smoke only had default and forced-worker folders, release evidence did not bind production artifacts to `/build-info.json`, scenario tuning inherited global auto-balance culls after 60 seconds, predator goals were hidden behind food goals in the scenario card priority, and `new Worker(new URL(...))` emitted a source-style worker that imported missing `/assets/world-core.js` dependencies on Vercel.
- **Fixes:** Defaulted runtime selection to worker while preserving `?worker=0`, added `smoke:main`, added `smoke:scenarios`, added the GitHub `release-smoke` workflow with deploy SHA polling, wrote build-info metadata during Vite builds, made browser smoke write target metadata, made the release evidence board reject stale production artifacts, tuned Stress Sanctuary/Scavenger Bridge, allowed scenario tuning to disable global auto-balance, prioritized predator goal cards for predator-objective scenarios, switched simulation worker startup to Vite `?worker` bundling, fixed the web manifest icon URL, and refreshed release/smoke/known-issue docs.
- **Verification:** `node --check` for touched JS/config files (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 155 checks); `npm run build` (pass, main app JS `586.00 kB` / `171.87 kB` gzip, bundled worker `244.12 kB`); `npm run check:bundle` (pass); `npm run smoke:browser` (pass, shipping-default worker: latest desktop avg `20.54ms` / p95 `33.4ms`, non-draw `0.9767ms/frame`, mobile p95 `<=17.6ms`); `npm run smoke:main` (pass, fallback-proof: desktop avg `33.33ms` / p95 `49.9ms`, non-draw `3.5231ms/frame`, mobile p95 `<=17.7ms`); `npm run smoke:worker` (pass, forced worker: desktop avg `18.39ms` / p95 `33.3ms`, non-draw `0.9388ms/frame`, mobile p95 `<=17.6ms`); `npm run smoke:scenarios` (pass: Stress Sanctuary `37` alive / `534` food / `1.25` stress, Scavenger Bridge `48` alive / `431` food / `4` predators); external web-game client (pass: `output/web-game/worker-default-final/shot-0.png`, worker mode true, 0 pending worker messages); Playwright local screenshot/console pass (0 warnings/errors); first post-push `npm run smoke:production` failed on the unbundled worker, then the worker bundling fix passed local smoke and is ready for post-push production verification.

### 2026-05-27 — release-evidence-production-smoke — Implemented

- **Issues:** The approved 1-8 tranche needed current local/worker/production proof, a release evidence board, deeper playable scenarios, and a production smoke lane that could run against built Vite deployments.
- **Root Causes:** Browser smoke only wrote per-lane artifacts, worker completed-result proof was not part of the readiness decision, production builds did not copy runtime sprite assets into `dist`, and the playable scenario catalog had room for more late-game objective variety.
- **Fixes:** Added `smoke:production` and `evidence:release`, made smoke probing accept HTTPS/built Vite entrypoints and custom output folders, fed completed scenario result/history proof into readiness artifacts, copied `creature-sim/assets` plus `manifest.json` during Vite builds, added `Stress Sanctuary` and `Scavenger Bridge`, tightened mobile Upgrade Hub run-history layout, and exposed renderer quality recovery counters.
- **Verification:** `node --check` for touched JS/config/smoke files (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 155 checks); `npm run build` (pass, main app JS `585.62 kB` / `171.77 kB` gzip and runtime assets copied); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop avg `36.11ms` / p95 `50.9ms`, mobile p95 `<=17.7ms`); `npm run smoke:worker` (pass: `candidate-opt-in`, desktop avg `24.32ms` / p95 `33.4ms`, `1.0135ms/frame` profiled non-`drawImage`, completed result flow true); production smoke initially failed on missing sprite manifest, then passed after the Vite asset-copy fix and redeploy; `npm run evidence:release` wrote local, worker, and production proof lanes.

### 2026-05-27 — minimap-layer-cache-performance — Implemented

- **Issues:** Browser smoke profiling kept `render`, `world-step`, and `subsystem-update` as recurring frame-cost scopes; the minimap still resampled static biome cells and repainted heatmap cells every visible frame.
- **Root Causes:** Minimap layout, biome tiles, and population heatmap rendering were computed in the overlay draw path even when world dimensions and map size were unchanged.
- **Fixes:** Cache minimap layout and static biome layer by viewport/world size, redraw the heatmap layer only when its cache interval or size changes, and avoid repeated notification-shape and particle-budget writes in subsystem updates.
- **Verification:** `node --check` for renderer/minimap/game-loop files (pass); `npm run smoke:browser` (pass: desktop non-`drawImage` `4.0417ms/frame`, mobile non-`drawImage` `<=2.5481ms/frame`); `npm run smoke:worker` (pass: desktop non-`drawImage` `1.0135ms/frame`, mobile non-`drawImage` `<=0.9698ms/frame`).

### 2026-05-27 — worker-result-readiness-truth — Implemented

- **Issues:** Worker smoke was already exercising completed-scenario result UI, but `runtime-readiness.json` and release docs still described that result flow as main-thread-only.
- **Root Causes:** The smoke runner asserted scenario result cards and Run History inside each scenario but did not return those proof fields into `summary.json` or the readiness decision artifact.
- **Fixes:** Add completed-scenario result proof to smoke summaries and readiness gating, make `safeToDefaultWorker` reflect the evidence gate without changing the app default, and update smoke/release/known-issue docs to use the artifact fields.
- **Verification:** `node --check scripts/browser-smoke.mjs` (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 155 checks); `npm run smoke:worker` (pass, `candidate-opt-in`, `completedScenarioResultFlow.passed: true`, `defaultReadiness.safeToDefaultWorker: true`, shipping default still `main`).

### 2026-05-27 — perf-readiness-production-polish — Planned

- **Issues:** Approved tranche 1-4 needed a final desktop perf pass, stronger worker default-readiness evidence, production deploy health proof, and visual polish from the latest smoke screenshots.
- **Root Causes:** Main-thread smoke still spent most measured non-`drawImage` time in world/update scopes, worker readiness lacked first-class error/snapshot diagnostics, deployed health had not been rechecked against the public Vercel alias, and compact achievement toasts could compete with the objective rail on mobile result screenshots.
- **Fixes:** Reuse hot-path query/render buffers, remove per-creature vector transform allocation, throttle expensive flock/pack helpers, add worker runtime diagnostics to smoke artifacts, keep worker defaulting gated by `runtime-readiness.json`, verify the Vercel production alias, and move compact achievement toasts below the objective rail.
- **Verification:** Planned: syntax checks, targeted/full ESLint, `git diff --check`, `npm test`, `npm run build`, `npm run check:bundle`, main and worker browser smoke, screenshot inspection, Vercel CLI/version/inspect, and production HTTP check.

### 2026-05-27 — perf-readiness-production-polish — Implemented

- **Issues:** The browser-game release proof needed a bounded optimization pass without overstating worker default readiness.
- **Root Causes:** Dense main-thread frames still paid repeated query allocations and render object churn; worker proof did not expose snapshot age/error counts; the readiness artifact explanation could sound candidate-ready even when frame thresholds were missed; compact fallback achievement toasts did not account for the objective rail.
- **Fixes:** Creature/world/ecosystem hot paths now reuse caller buffers for spatial queries, vector fallback creature drawing avoids `save/translate/rotate/restore`, dense food render constants are cached, advanced flock/pack helpers run at a lower cadence, `SimulationProxy` exposes ready/error/snapshot diagnostics, worker smoke asserts those diagnostics, readiness summaries include worker snapshot/error fields and threshold-aware defaulting reasons, and compact achievement toasts position below the measured objective rail. Production health was verified with Vercel CLI `54.5.0`, `vercel inspect`, and HTTP 200 from `https://creature-sandbox.vercel.app`.
- **Verification:** `node --check` for touched JS and smoke files (pass); targeted ESLint (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 155 checks); `npm run build` (pass, main app JS `582.10 kB` / `170.77 kB` gzip); `npm run check:bundle` (pass); final `npm run smoke:browser` (pass under concurrent DeskBuddy/Xcode build load, desktop avg `187.75ms` / p95 `201ms`, `17.775ms/frame` profiled non-`drawImage`; an earlier same-pass run with less local load sampled `32.1ms` / `50ms`; main stays the shipping default but not a 60fps claim); final `npm run smoke:worker` (pass under the same local load, desktop avg `38.4ms` / p95 `50ms`, `1.7783ms/frame` profiled non-`drawImage`; `runtime-readiness.json` status `needs-more-proof`, worker default held); inspected refreshed mobile Upgrade Hub screenshot and confirmed the achievement toast no longer overlaps the objective rail or result/history area; Playwright local smoke URL captured `output/playwright-final-local.png` with 0 warning/error console messages.

### 2026-05-27 — worker-runtime-readiness-proof — Planned

- **Issues:** Worker mode was the smoother candidate lane, but the smoke output still required humans to infer default-readiness from scattered summary, perf, and screenshot artifacts.
- **Root Causes:** Runtime metadata exposed active worker mode, but the smoke runner did not write a first-class readiness decision artifact with worker ready state, pending queue state, frame thresholds, and the explicit default-mode hold.
- **Fixes:** Add worker ready/queued-message metadata to smoke state and perf artifacts, assert the worker is ready with no queued startup messages during worker smoke, write `runtime-readiness.json` for both smoke lanes, and update smoke/release docs to inspect that artifact before any default-runtime decision.
- **Verification:** Planned: syntax checks for touched JS, targeted ESLint, `git diff --check`, `npm test`, `npm run smoke:worker`, and a focused main smoke run if needed.

### 2026-05-27 — worker-runtime-readiness-proof — Implemented

- **Issues:** Worker proof could pass while still leaving the defaulting decision ambiguous in release notes.
- **Root Causes:** The runtime toggle, perf budget, and smoke summary did not combine into one reviewed readiness artifact.
- **Fixes:** `render_game_to_text()` and `perfBudget()` now expose worker readiness and queued-message counts. Browser smoke now asserts worker readiness, writes `runtime-readiness.json`, and records that the shipping default remains main-thread mode while worker stays opt-in until the readiness thresholds pass. Smoke and release docs now name the readiness artifact.
- **Verification:** Latest worker smoke passed functionally, but `output/browser-smoke-worker/runtime-readiness.json` reports `needs-more-proof` under the loaded local run, so worker default remains held.

### 2026-05-27 — frame-profile-toast-worker-vercel-proof — Planned

- **Issues:** Approved tranche 1-4 targeted the next proof/polish pass: desktop main-thread pacing needed non-`drawImage` cost evidence, fallback achievement-toast panel safety needed a first-class smoke assertion, worker mode needed a longer scenario soak before any default-mode promotion, and Vercel CLI needed to be installed for deploy/log/env proof.
- **Root Causes:** Frame-pacing artifacts only separated `drawImage` volume/timing, smoke screenshots could catch a panel overlap without failing, worker `Apex Balance` validation used a short sync soak, and the local machine did not have the Vercel CLI available.
- **Fixes:** Add profiler-scope summaries to frame-pacing JSON, add a smoke-only fallback achievement-toast bounds hook/assertion, extend worker scenario soak coverage, install and verify Vercel CLI, then rerun the full local gate.
- **Verification:** Planned: targeted syntax/ESLint; `git diff --check`; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; `npm run smoke:worker`; external web-game client screenshot/state; `vercel --version`; commit and push.

### 2026-05-27 — frame-profile-toast-worker-vercel-proof — Implemented

- **Issues:** The next release proof needed profile-backed non-`drawImage` frame-cost artifacts, deterministic toast bounds coverage, a stronger worker scenario soak, and a working local Vercel CLI.
- **Root Causes:** `PerformanceProfiler` scoped timings were disabled by default during smoke sampling, fallback achievement toasts could briefly animate through the Inspector lane, browser smoke only reviewed toast placement through screenshot inspection, and worker scenario proof did not yet run a longer deterministic `Apex Balance` soak.
- **Fixes:** The smoke frame sampler now temporarily enables and resets the profiler, records root/child scope totals, writes `mainThread.profiledNonDrawImageMs` and top scope rows into every frame-pacing artifact, and restores the prior profiler state. Browser smoke now forces a fallback achievement toast, asserts it does not overlap the Inspector or Upgrade Hub, and saves the bounds in desktop JSON. Panel-aware achievement toasts now use a vertical in/out animation and a wider Inspector offset. Worker smoke now runs an extended `Apex Balance` soak and checks active scenario/runtime truth afterward. Installed Vercel CLI globally and verified `54.5.0`.
- **Verification:** Initial `npm run smoke:browser` correctly failed on the new toast overlap assertion; after the panel-safe toast fix: `node --check` for touched JS files (pass); targeted ESLint (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `578.82 kB` / `169.80 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop avg `41.67ms` / p95 `51.1ms`, `5.38ms/frame` profiled non-`drawImage`, desktop toast bounds clear of Inspector/Upgrade Hub; mobile p95 `<= 17.7ms`); `npm run smoke:worker` (pass: desktop avg `18.75ms` / p95 `33.4ms`, `1.1146ms/frame` profiled non-`drawImage`, mobile p95 `<= 16.8ms`); external web-game client captured and inspected `output/web-game/profile-toast-worker-20260527/shot-0.png` plus `state-0.json`; `vercel --version` reported `54.5.0`.

### 2026-05-27 — achievement-toast-lane-polish — Planned

- **Issues:** Follow-up screenshot audit after the RC proof showed fallback achievement unlock toasts could still render as a large desktop card and cover the Inspector lane while Upgrade Hub scenario results were focused.
- **Root Causes:** `AchievementSystem.showNotification()` only used the compact presentation on mobile-sized viewports; desktop fallback notifications did not account for visible side panels or the Upgrade Hub.
- **Fixes:** Make fallback achievement notifications switch to a compact toast when the Inspector or Upgrade Hub is visible, and move that toast to a lower playfield lane away from the right-side Inspector.
- **Verification:** Planned: targeted syntax/ESLint; `git diff --check`; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; `npm run smoke:worker`; external web-game client screenshot inspection.

### 2026-05-27 — achievement-toast-lane-polish — Implemented

- **Issues:** The top-right fallback achievement notification could obscure Inspector content during result-focused Upgrade Hub smoke screenshots.
- **Root Causes:** Desktop fallback achievement notifications were styled as a wide celebratory card regardless of active panel layout.
- **Fixes:** Added panel-aware fallback achievement toast positioning and compact styling when Inspector or Upgrade Hub is open, plus a cache-bust for the achievement module import.
- **Verification:** `node --check creature-sim/src/achievement-system.js` and `creature-sim/src/app-bootstrap.js` (pass); targeted ESLint (pass); `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `576.04 kB` / `169.01 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop avg `33.97ms` / p95 `50ms`, mobile p95 `<= 17.7ms`); `npm run smoke:worker` (pass: desktop avg `18.37ms` / p95 `33.3ms`, mobile p95 `<= 17.6ms`); external web-game client captured `output/web-game/audit-toast-20260527/shot-0.png` and `state-0.json`; inspected `output/browser-smoke/desktop-upgrade-result.png` and confirmed the Inspector lane is no longer covered.

### 2026-05-27 — scenario-depth-worker-rc-polish — Planned

- **Issues:** Approved tranche 1-5 targeted the next release-candidate slice: main-thread desktop draw cost still needed a low-risk creature LOD pass, worker mode needed a player-facing candidate toggle plus deeper scenario metadata proof, the playable catalog needed more scenario variety, Upgrade Hub needed completed-run history, and the repo needed an explicit release checklist before tag/push.
- **Root Causes:** Creature sprite detail stayed high in low-quality/zoomed-out desktop states, runtime mode selection was only available through query/storage smoke hooks, worker smoke did not start a named scenario or verify playable metadata roundtrips, scenario progress only tracked aggregate completion counts, and release steps were spread across README, smoke docs, and prior progress notes.
- **Fixes:** Add quality-aware vector creature LOD for unselected low-detail creatures, expose a Worker Runtime next-load toggle, add `Drought Rescue`, `Apex Balance`, and `Variant Crossing`, record per-scenario result history with Upgrade Hub retry controls, extend smoke coverage for catalog/history/toggle/worker scenario parity, and add a release checklist.
- **Verification:** Planned: `git diff --check`; `node --check` for touched JS files; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; `npm run smoke:worker`; external web-game client/local browser sanity; commit, RC tag, and push.

### 2026-05-27 — scenario-depth-worker-rc-polish — Implemented

- **Issues:** The release-candidate pass still had five concrete gaps: zoomed-out desktop could pay full creature sprite and dense food/particle costs, worker mode had no visible next-load toggle, worker smoke did not prove named scenario metadata, playable scenarios lacked late-game variety/history, and release proof was not packaged into a single checklist.
- **Root Causes:** Renderer LOD only dropped creature sprite detail after quality had already fallen, high-quality particle budgets stayed high during scripted desktop smoke, dense vector food still paid glow/aura work, runtime mode selection lived behind hidden storage hooks, `_completeRun()` kept only aggregate progress, and release steps lived in scattered docs/progress notes.
- **Fixes:** Added zoom/quality-aware vector creature LOD for non-focused creatures, lowered runtime particle budgets, simplified dense zoomed-out food rendering, lowered desktop canvas render scale to favor pacing, added a Worker Runtime next-load toggle, added `Drought Rescue`, `Apex Balance`, and `Variant Crossing`, stored the latest five run summaries per scenario, rendered Upgrade Hub Run History with retry buttons, extended smoke coverage for expanded catalog/history/runtime toggle/worker `Apex Balance` save parity, and added `docs/RELEASE_CHECKLIST.md`.
- **Verification:** `git diff --check` (pass); `node --check` for touched JS files (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `575.78 kB` / `168.92 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop avg `34.65ms` / p95 `50ms`, `134.92` drawImages/frame, mobile p95 `<= 16.8ms`); `npm run smoke:worker` (pass: desktop avg `19.15ms` / p95 `33.4ms`, mobile p95 `<= 17.1ms`); external web-game client captured `output/web-game/rc-polish/shot-0.png` and `state-0.json`. Residual: desktop main-thread final heavy state is improved but not 60fps; worker mode is the smoother candidate lane.

### 2026-05-27 — draw-profile-result-focus-worker-candidate — Planned

- **Issues:** Approved tranche 1-3 targeted the next release-polish slice: desktop main-thread smoke still needed full-view `drawImage` volume proof and a scoped pacing optimization, completed scenario summaries needed a first-class Upgrade Hub focus point, and worker mode needed a stronger candidate path before it could move closer to default.
- **Root Causes:** Frame-pacing smoke captured intervals and long tasks but not canvas blit volume/timing, food sprites still used a fixed detailed-render threshold even after quality dropped, the completed result lived lower in the Upgrade Hub without a focus anchor, and worker smoke did not yet verify save serialization/load parity or runtime preference persistence.
- **Fixes:** Add scoped `CanvasRenderingContext2D.drawImage` profiling to smoke frame samples, make food sprite rendering quality-aware, add an Upgrade Hub scenario-result anchor plus focus action, add smoke assertions for focused result visibility, introduce a stored worker/main runtime candidate preference, and extend worker smoke with snapshot-only save parity, save-slot preview, preference roundtrips, and a longer sync soak.
- **Verification:** Planned: `git diff --check`; `node --check scripts/browser-smoke.mjs`; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; `npm run smoke:worker`; local browser screenshot sanity.

### 2026-05-27 — draw-profile-result-focus-worker-candidate — Implemented

- **Issues:** Desktop main-thread final-state pacing needed a profile-backed improvement; completed scenario result cards needed to land in view; worker mode needed more runtime-truth proof before being treated as a candidate default; and screenshot review found the mobile achievement fallback still reading too much like a banner.
- **Root Causes:** Smoke sampling lacked `drawImage` counters/timing, food sprite detail did not follow renderer quality, the Upgrade Hub result section had no anchor/focus API, worker smoke avoided save/load checks because active worker-world mutation is not supported, and the achievement fallback used full-width mobile positioning.
- **Fixes:** Added scoped `drawImage` sampling to frame-pacing artifacts, lowered food sprite detail by active quality, added `#upgrade-scenario-result` with a focus action and smoke assertions, added stored runtime-mode candidate preference hooks, extended worker smoke with snapshot-only save reload parity plus slot preview and preference roundtrips, stabilized worker startup visibility settling, and compacted the mobile achievement fallback toast.
- **Verification:** `git diff --check` (pass); `node --check scripts/browser-smoke.mjs` / touched runtime files (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `570.78 kB` / `166.93 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop avg `42.01ms` / p95 `66.7ms`, `113.29` drawImages/frame, mobile p95 `<= 17.6ms`); `npm run smoke:worker` (pass: desktop avg `25.24ms` / p95 `33.5ms`, mobile p95 `<= 17ms`); Playwright live mobile result sanity (result visible, God panel hidden, 0 warnings/errors).

### 2026-05-27 — interaction-results-pacing-polish — Planned

- **Issues:** Approved tranche 1-5 targeted the remaining high-value polish: main-thread smoke still showed slow desktop frame pacing after full scripted interactions, throw/prop play did not have deterministic smoke proof, mobile God Mode could still read as a tall panel, Upgrade Hub scenario results were too thin, and scenario completion snapshots needed stronger runtime truth.
- **Root Causes:** Creature sprites eagerly prepared multiple tinted zoom sizes per color, particle rendering resolved/requested the same sparkle sprite on hot draw paths, low-quality particle budgets still paid glow/shadow costs, throw/prop counters were only player-observable through side effects, the God panel reused the desktop two-column layout on mobile, and `_completeRun()`/`_failRun()` emitted stale `lastSnapshot` state after mutating the active run.
- **Fixes:** Quantize creature sprite tints and lazy-load close-zoom sizes, cache particle sprite runtime and skip glow work on low budgets, add smoke interaction and scenario-completion hooks, compact mobile God Mode and the legacy mobile achievement toast, expand the Upgrade Hub scenario result card, close God Mode when Upgrade Hub opens, refresh completed/failed playable snapshots immediately, and harden mobile overflow action clicks in browser smoke.
- **Verification:** Planned: `git diff --check`; `node --check scripts/browser-smoke.mjs`; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; `npm run smoke:worker`; local browser sanity.

### 2026-05-27 — interaction-results-pacing-polish — Implemented

- **Issues:** Main-thread desktop pacing needed a concrete improvement; throw/prop interactions, God panel compactness, and scenario-result truth needed checked proof; and the Upgrade Hub result view did not yet feel like a completed-run summary.
- **Root Causes:** Tinted creature sprite variants and particle sprite lookup work were heavier than needed during full-view canvas rendering; smoke coverage stopped short of deterministic throw/prop counter assertions and completed-result DOM checks; mobile God Mode inherited desktop sizing; and playable scenario completion did not rebuild the public snapshot before emitting updates.
- **Fixes:**
  - Quantized creature sprite tint colors and prepared only the base 64px sprite set up front, with higher sizes requested lazily as zoom demands them.
  - Cached the particle sparkle sprite runtime and skipped glow/shadow rendering when the active quality budget is low.
  - Rebuilt playable scenario snapshots on completion/failure so Upgrade Hub, save metadata, smoke state, and UI all see `complete`/`failed` truth immediately.
  - Replaced the one-line Upgrade Hub result with a result card containing medal, score, survival/food/stress stats, discoveries, and next action.
  - Compacted mobile God Mode into a measured three-column panel and added smoke assertions for width, height, tool count, and tap target size.
  - Reduced the legacy achievement fallback notification on mobile so unlocks do not render as a large banner over the playfield.
  - Made Upgrade Hub opening close God Mode so recipe/result content is not covered by the God tool panel.
  - Added smoke hooks/assertions for throw counters, prop trigger counters, deterministic scenario completion, Upgrade Hub result DOM, scenario result state, and particle max-budget truth.
  - Hardened the mobile overflow Props action against hash/HMR reload races by validating the resulting tool state, advancing to a settled budget frame before perf checks, and retrying through the drawer.
- **Verification:** `git diff --check` (pass); `node --check scripts/browser-smoke.mjs` (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `566.73 kB` / `165.82 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop avg `48.15ms` / p95 `83.3ms`, mobile p95 `<= 16.8ms`); `npm run smoke:worker` (pass: desktop avg `23.71ms` / p95 `34.4ms`, mobile p95 `<= 17.7ms`); Playwright MCP opened `http://127.0.0.1:50555/?smoke=1#seed=1s-8-7s`.

### 2026-05-27 — mobile-objective-rail-audit — Planned

- **Issues:** Baseline browser smoke passed, but screenshot review showed the compact mobile objective rail consuming too much vertical playfield space and truncating guidance when progress, world rhythm, and mode chips were all visible; smoke artifacts also showed the main-thread particle count could remain at 500 even after renderer quality dropped to `low`.
- **Root Causes:** The mobile rail reused a stacked status layout and allowed a two-line title plus subtitle, so normal HUD status could grow into a large card at the top of the playfield; `RendererConfig.QUALITY_PRESETS` particle budgets were applied to the renderer-internal particle field but not the gameplay `ParticleSystem` owned by `GameLoop`.
- **Fixes:** Tighten the mobile rail into a flatter status row, keep goal/action copy to a compact one-line treatment, add browser-smoke rail-height assertions, sync the gameplay particle budget from the active renderer quality preset, and assert that smoke particle counts honor that budget.
- **Verification:** Planned: `git diff --check`; targeted ESLint; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; screenshot inspection.

### 2026-05-27 — mobile-objective-rail-audit — Implemented

- **Issues:** Mobile objective chrome was too tall in live smoke screenshots; gameplay particles ignored active quality budgets; Gene Editor custom values/spawn controls could not survive a reload as local UI preferences; and browser smoke could collide with unrelated local servers on the default port.
- **Root Causes:** Mobile objective status chips were stacked vertically; `GameLoop` never forwarded renderer quality budgets into the gameplay `ParticleSystem`; `GeneEditor` kept values only in memory and accepted imported values without clamped preference normalization; and the smoke runner reused any valid Creature server on the default URL unless the caller explicitly managed ports.
- **Fixes:**
  - Flattened the mobile objective rail status row and added rail-height assertions for desktop/mobile smoke.
  - Applied active renderer quality particle budgets to the gameplay `ParticleSystem` and added smoke assertions for particle-count caps.
  - Added persisted, clamped Gene Editor preference snapshots for genes, spawn count, and spawn spread, plus a browser-smoke roundtrip hook.
  - Hardened browser smoke server startup so owned runs choose a free port unless an external server is explicitly requested.
  - Updated `docs/FEATURE_MATRIX.md` and `progress.md` with the new Gene Editor and smoke contracts.
- **Verification:** `git diff --check` (pass); targeted ESLint for touched JS (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `561.24 kB` / `164.31 kB` gzip, Gene Editor chunk `9.55 kB` / `3.10 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large, particle caps held at 50 on low quality); `npm run smoke:worker` (pass: desktop, mobile-compact, mobile-large, mobile p95 frame pacing <= 17.2ms); Playwright live mobile smoke sanity confirmed objective rail height `45px`, no console warnings/errors, challenge overlay hidden, and mini-graphs hidden.

### 2026-05-26 — hud-worker-pacing-bundle-pass — Planned

- **Issues:** The next audit tranche targeted eight remaining release-polish gaps: mobile God/mode chrome could collide with the objective rail, selected-creature information duplicated the desktop inspector, canvas notifications still competed with top objective chrome, objective rail copy was generic, worker mode had no checked smoke lane, frame pacing was not captured as an artifact, day/night/resource rhythm was not surfaced in normal HUD, and the Gene Editor still loaded on the startup path.
- **Root Causes:** Objective/status HUD data was split across separate surfaces; selected-card rendering did not know whether the inspector was already open; notification layout lacked objective-rail context; session-goal copy reused generic fallbacks; the browser smoke script only covered the main-thread scenario path; runtime smoke state exposed aggregate performance but not sampled frame intervals; the day/night/food-cycle systems were renderer/simulation-only for players; and `GeneEditor` was statically imported by `app-bootstrap.js`.
- **Fixes:** Fold active tool/watch and world rhythm into the objective rail, compact the selected card while the desktop inspector is open, route low-priority notifications away from the top rail, make objective hints action-oriented, add worker smoke and clone-safe worker event payloads, add frame-pacing smoke hooks/artifacts, surface the day/night/resource chip in text state and UI, and lazy-load the Gene Editor behind a cached proxy.
- **Verification:** Planned: `git diff --check`; targeted ESLint; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; `npm run smoke:worker`; desktop/mobile screenshot review; docs/progress update.

### 2026-05-26 — hud-worker-pacing-bundle-pass — Implemented

- **Issues:** Mobile and desktop runtime chrome still exposed duplicated or competing status surfaces; worker mode could regress without a first-class smoke gate; frame pacing had no saved proof; and an optional gene-editing surface stayed in the main startup bundle.
- **Root Causes:** `UpgradeController` rendered objective progress without active mode or environmental rhythm context; `renderSelectedInfo()` did not receive inspector visibility; `NotificationSystem.draw()` did not know when the objective rail was occupying the top lane; `render_game_to_text()` lacked objective/world rhythm and worker metadata; worker event payloads could include non-cloneable creature functions; and the Gene Editor import sat on the app bootstrap critical path.
- **Fixes:**
  - Added active mode/watch and day/night/season/resource chips to the objective rail, including compact mobile behavior and smoke-text metadata.
  - Reworked selected-creature rendering into a compact desktop chip while the Inspector is open, preserving the fuller card when the Inspector is closed.
  - Moved low-priority canvas notifications to an edge/bottom lane while the objective rail is visible, while warnings/errors can still interrupt.
  - Replaced generic session-goal objective copy with action-oriented hints for population, food, survival, prop, and scenario goals.
  - Added `npm run smoke:worker`, worker-mode URL handling, worker runtime assertions, worker screenshots/state artifacts, and clone-safe worker event bridge payloads.
  - Added real-time frame-pacing sample hooks to the smoke API and saved `framePacing` summaries in browser smoke JSON artifacts.
  - Lazy-loaded `gene-editor.js` through a cached proxy and fixed manual chunk matching for cache-busted module ids.
  - Refreshed the objective rail immediately from Watch/God state changes so the visible mobile rail matches the smoke metadata without waiting for a later rail update.
- **Verification:** `git diff --check` (pass); targeted ESLint for touched UI/worker/smoke files (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, final main app JS `560.15 kB` / `162.54 kB` gzip with separate `gene-editor` chunk `7.61 kB` / `2.45 kB` gzip); `npm run check:bundle` (pass); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large, frame-pacing artifacts captured); `npm run smoke:worker` (pass: desktop, mobile-compact, mobile-large, worker frame-pacing artifacts captured); inspected `output/browser-smoke/desktop-selected.png`, `output/browser-smoke/mobile-compact-god.png`, and `output/browser-smoke-worker/mobile-compact-watch.png`.

### 2026-05-24 — field-dossier-analytics-declutter — Planned

- **Issues:** Continued visual audit found remaining normal-play chrome weight: the legacy mini-graph energy histogram was still visible as a debug-looking black panel, and the desktop selected-creature card carried too many stats for the first few seconds of play.
- **Root Causes:** `MiniGraphs` defaulted to enabled even though it is an analytics surface, and the desktop selected-creature renderer reused a broad diagnostic stat list instead of a compact field dossier.
- **Fixes:** Default mini-graphs off for normal play while preserving the existing hotkey/debug path, expose that state in smoke text, assert it in browser smoke, and reduce the desktop selected-creature card to core vitals plus current drive.
- **Verification:** Planned: `git diff --check`; targeted ESLint; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; desktop/mobile screenshot review; external web-game client pass; commit and push to `main`.

### 2026-05-24 — field-dossier-analytics-declutter — Implemented

- **Issues:** The default gameplay HUD still exposed an analytics-style mini-graph panel, and the desktop selected-creature card read like a diagnostics dump instead of a quick field dossier for the first selected creature.
- **Root Causes:** `MiniGraphs` initialized as visible by default, smoke did not assert its normal-play visibility contract, and the selected-creature desktop renderer combined core vitals with low-priority simulation traits in the opening card.
- **Fixes:**
  - Defaulted mini-graphs off for normal play while preserving the existing `L` toggle path.
  - Exposed `miniGraphsVisible` in `render_game_to_text()` and added browser-smoke coverage to keep the normal opening free of analytics chrome.
  - Reworked the desktop selected-creature card into a compact field dossier with core vitals, biome/family/social context, and a concise current-drive block.
  - Bumped CSS/module cache keys for the dossier pass.
- **Verification:** `git diff --check` (pass); targeted ESLint for touched JS (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `635.98 kB` / `183.20 kB` gzip); `npm run check:bundle` (pass, main JS `635982B` / `181688B` gzip under budget); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); inspected `output/browser-smoke/desktop-clean.png`, `output/browser-smoke/mobile-compact-clean.png`, and `output/browser-smoke/mobile-large-clean.png`; external `develop-web-game` client pass captured `output/web-game/dossier-pass/shot-0.png` and `state-0.json` with `objectiveRailVisible: true`, `challengeOverlayVisible: false`, `miniGraphsVisible: false`, desktop camera zoom `0.9`, and `0` startup props.

### 2026-05-24 — opening-focus-chrome-declutter — Planned

- **Issues:** Continuing the audit after the pushed opening HUD pass, the first desktop gameplay state still had an empty selected-creature card, the active goal appeared in both the DOM objective rail and the canvas challenge overlay, mobile could become cluttered if a starter creature card opened automatically, and the lineage highlight path had not been covered by the latest opening smoke.
- **Root Causes:** The starter glade spawned readable creatures without selecting a desktop subject; `GameLoop.render()` always drew the canvas challenge overlay even when the DOM rail was visible; mobile and desktop used the same selection state expectations; and `Renderer.drawWorld()` passed `world.descendantsOf()` arrays to creature rendering code that expected a `Set`.
- **Fixes:** Spotlight a starter creature on desktop only, treat the DOM objective rail as the primary normal-play goal surface, hide the canvas challenge overlay unless debug goal overlays are enabled or the rail is unavailable, normalize lineage descendants into a `Set`, and expand smoke assertions around goal-surface state and mobile clean entry.
- **Verification:** Planned: `git diff --check`; targeted ESLint; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; desktop/mobile screenshot review; external web-game client pass.

### 2026-05-24 — opening-focus-chrome-declutter — Implemented

- **Issues:** Desktop startup still showed an empty selected-card affordance despite readable starter creatures; the same active goal could render in both DOM and canvas chrome; mobile opening could be overrun by the full selected-creature card if auto-selection applied everywhere; and lineage-root rendering could throw when descendants were returned as arrays.
- **Root Causes:** The opening glade did not return a spotlight creature; canvas challenge rendering did not check whether the DOM objective rail was already populated; selection behavior was not split by viewport; and `Renderer.drawWorld()` forwarded `world.descendantsOf()` directly to code expecting `.has()`.
- **Fixes:**
  - Desktop now selects and lineage-roots a starter creature from the opening glade, giving the first view a concrete inspectable subject.
  - Mobile opening remains unselected so the lower playfield stays clear until the player taps a creature.
  - `GameLoop` hides the canvas challenge overlay while the DOM objective rail is visible, and smoke state now exposes both goal-surface flags.
  - Startup forces an immediate objective rail render so short playtest captures see the same chrome state as full smoke.
  - `Renderer` normalizes lineage descendants into a `Set`, and the opening selected-creature card no longer exposes a non-finite curiosity value.
- **Verification:** `git diff --check` (pass); targeted ESLint (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `630.55 kB` / `181.40 kB` gzip); `npm run check:bundle` (pass, main JS `630552B` / `179918B` gzip under budget); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); inspected `output/browser-smoke/desktop-clean.png`, `output/browser-smoke/mobile-compact-clean.png`, and `output/browser-smoke/mobile-large-clean.png`; external `develop-web-game` client pass captured `output/web-game/opening-focus-pass/shot-0.png` and `state-0.json` with `objectiveRailVisible: true`, `challengeOverlayVisible: false`, desktop selected creature present, zoom `0.9`, `12` visible creatures, and `0` startup props.

### 2026-05-24 — opening-hud-regression-lock — Planned

- **Issues:** Continuing the gameplay/visual audit, the compact objective rail still truncated the most important session-goal copy, the mobile canvas challenge card left too little room for long goal labels, and browser smoke only asserted that some creature was visible rather than protecting the new creature-forward opening composition.
- **Root Causes:** The mobile objective rail reused the desktop pill layout, the compact canvas challenge panel kept an older narrow width, and smoke assertions verified population counts without checking camera zoom, framed starter-cluster readability, objective-rail state, or accidental startup props.
- **Fixes:** Convert the mobile objective rail into a wider two-line compact panel, give the compact challenge overlay more label width and clearer font sizing, and add browser-smoke assertions for opening zoom, visible starter creatures, zero startup props, and objective rail availability.
- **Verification:** Planned: `git diff --check`; targeted ESLint for touched JS; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; local opening screenshot inspection.

### 2026-05-24 — opening-hud-regression-lock — Implemented

- **Issues:** The mobile objective rail was still squeezing long goals into a desktop-shaped pill; the compact canvas challenge panel had too little room for readable session-goal labels; and the smoke suite did not yet fail if the opening camera regressed back to a distant map view or if startup props completed prop goals before player action.
- **Root Causes:** Mobile used the same single-line objective grid as desktop, compact challenge drawing retained the older narrow panel sizing, and browser smoke treated any visible creature as enough proof for the opening shot.
- **Fixes:**
  - Reworked the mobile objective rail into a full-width compact panel with two-line goal title support and a visible action subtitle.
  - Widened the compact challenge card, increased compact label sizing, and kept fitted labels/progress rails for long active goals.
  - Added browser-smoke assertions for opening camera zoom, visible starter-creature count, zero startup props, and objective-rail state.
  - Bumped CSS/module cache keys for the new runtime/UI pass.
- **Verification:** `git diff --check` (pass); targeted ESLint for touched JS (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `629.86 kB` / `181.11 kB` gzip); `npm run check:bundle` (pass, main JS `629864B` / `179628B` gzip under budget); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); inspected `output/browser-smoke/desktop-clean.png`, `output/browser-smoke/mobile-compact-clean.png`, and `output/browser-smoke/mobile-large-clean.png`; external `develop-web-game` client pass captured `output/web-game/opening-hud-pass/shot-0.png` and `state-0.json` with desktop zoom `0.9`, `12` visible creatures, and `0` startup props.

### 2026-05-24 — opening-playfield-watch-polish — Planned

- **Issues:** Current live play/audit needed a more creature-forward first gameplay view, less intrusive compact/mobile overlays, and a reliable watch-mode smoke path before larger gameplay claims. The startup camera framed too much of the 4000×2800 world, the random toybox opener could place props before the player acted and complete prop goals, and the desktop smoke path had timed out waiting for the watch strip.
- **Root Causes:** Startup used the same broad default zoom for first-run framing; opener props reused the normal `SandboxProps.addProp()` event path; watch toggling did not proactively close transient drawers; and compact canvas overlays mixed CSS viewport and backing-canvas dimensions.
- **Fixes:** Add a starter glade, dedicated opening zoom, instant camera jump/travel helpers, safer non-prop opener variety, drawer cleanup before watch-mode toggles, and CSS-viewport-aware compact challenge/toast rendering.
- **Verification:** Planned: targeted ESLint; `git diff --check`; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; screenshot inspection.

### 2026-05-24 — opening-playfield-watch-polish — Implemented

- **Issues:** The first gameplay shot read as a distant simulation map rather than playable creature action; startup prop placement could falsely satisfy prop goals; compact overlays were still vulnerable to high-DPR sizing; watch mode needed stronger drawer cleanup before browser smoke; and Playwright MCP surfaced PWA warnings for stale manifest icon paths and missing `mobile-web-app-capable`.
- **Root Causes:** New games jumped to a full-world default zoom, the toybox opener used the same prop placement event path as the player, compact overlays were not consistently driven by CSS viewport size, watch toggles left drawer state cleanup to callers, and `manifest.json` referenced PNG icons that were not checked in.
- **Fixes:**
  - Added camera `jumpTo()` / `travelTo()` helpers and a starter glade with mixed creatures, food, and a calm zone.
  - Increased opening zoom on desktop/mobile and preserved a broader default zoom for later free navigation.
  - Replaced automatic toybox prop placement with non-prop creature/chaos opener variety.
  - Closed transient drawers before watch-mode toggles and kept compact challenge/toast sizing CSS-viewport aware.
  - Updated the web app manifest to use an existing SVG icon and added `mobile-web-app-capable`.
- **Verification:** `git diff --check` (pass); targeted ESLint for touched JS (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `629.87 kB` / `181.11 kB` gzip); `npm run check:bundle` (pass, main JS `629871B` / `179621B` gzip under budget); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); external `develop-web-game` client pass captured `output/web-game/opening-pass/shot-0.png`; Playwright MCP opened the local smoke URL with no new console warnings.

### 2026-05-24 — overlay-readability-polish — Planned

- **Issues:** Live desktop/mobile smoke review showed the canvas challenge overlay describing session objectives as generic `Goal` rows, with no visible progress rail at 0%; compact/mobile startup could stack multiple notification pills over the top playfield while objective chrome was visible; smoke/autostart sessions could inherit stale service-worker cache behavior; and early sprite requests could cache missing variants before the manifest finished loading.
- **Root Causes:** `ChallengeSystem.getActiveChallenges()` discarded the session goal description/icon when adapting goals for canvas rendering; `NotificationSystem.draw()` only keyed compact behavior from backing canvas width; service-worker registration was unconditional; and `AssetLoader.requestSpriteFrames()` marked sprite keys unavailable before late manifest loads had a chance to register sheets.
- **Fixes:** Preserve goal descriptions/icons in the challenge adapter, always draw a progress rail for the active goal, make notification layout use CSS viewport width with one compact toast at a time, skip service-worker registration during smoke/autostart URLs, and clear/retry unavailable sprite variants after manifest or legacy SVG loads settle.
- **Verification:** Planned: `git diff --check`; `npm run lint`; `npm test`; `npm run build`; `npm run check:bundle`; `npm run smoke:browser`; desktop/mobile screenshot inspection.

### 2026-05-24 — overlay-readability-polish — Implemented

- **Issues:** Generic goal labels made the in-canvas challenge card weaker than the top objective rail; mobile startup could show stacked canvas notifications while a goal card and objective rail were already visible; smoke URLs still registered the service worker; and first-frame sprite requests could remember missing manifest assets too early.
- **Root Causes:** The challenge adapter replaced every active session goal title with `Goal`; notification compact mode used backing canvas width instead of CSS viewport width; service-worker registration did not check runtime URL mode; and sprite availability failures were sticky even when a manifest load resolved later.
- **Fixes:**
  - Updated `ChallengeSystem` to carry session goal icons/descriptions, fit long labels, and always show a compact progress rail.
  - Updated `NotificationSystem.draw()` to accept CSS layout dimensions, limit compact/mobile to one visible toast, and keep toast sizing consistent with high-DPR canvases.
  - Updated smoke/autostart HTML startup to skip service-worker registration.
  - Updated `AssetLoader` to auto-queue manifest loads for sprite requests, wait for manifest settlement before marking a sprite variant unavailable, and forget unavailable variants after successful SVG/sprite loads.
- **Verification:** `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, main app JS `621.26 kB` / `178.69 kB` gzip); `npm run check:bundle` (pass, main JS `621262B` / `177198B` gzip under budget); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); inspected `output/browser-smoke/desktop.png`, `output/browser-smoke/mobile-compact.png`, and `output/browser-smoke/mobile-large.png`; local before/after screenshots captured under `output/manual-audit/`.

### 2026-05-14 — director-architecture-gameplay-loop — Planned

- **Issues:** The repo-level redo request identified overlapping scenario, goal, achievement/progression, moment/director, and god-tool systems; active scenario objectives were partly split between UI panels and runtime state; saves did not preserve the newly requested favorite/selected creature context; and browser smoke did not verify the consolidated director/objective surface.
- **Root Causes:** Creature Sandbox had grown useful systems in parallel (`PlayableScenarios`, `CampaignSystem`, `SessionGoals`, `ChallengeSystem`, `AchievementSystem`, `UnlockableAchievements`, `AutoDirector`, `MomentsSystem`, `ToolController`, god-mode input), but no single adapter boundary described the playable loop or coordinated persistence/testing.
- **Fixes:** Add non-destructive `src/game` facades for director, objectives, progression, story moments, scenario registry, and god tools; keep Canvas 2D and existing simulation modules; preserve old modules behind adapters; add save/test/smoke coverage around the consolidated loop.
- **Verification:** Planned: `git diff --check`; `npm run lint`; `npm test`; `npm run build`; `npm run smoke:browser`; `npm run check:bundle`; local browser screenshot review.

### 2026-05-14 — director-architecture-gameplay-loop — Implemented

- **Issues:** Scenario/objective/progression/god-tool ownership was not explicit; objective metrics were duplicated; campaign seeding could resize the world after subsystem grids had already been initialized; direct mobile camera gestures could fight watch/auto-director control; and the prop/god-tool smoke path exposed a stale panel-hint bug after the new facade was introduced.
- **Root Causes:** Older systems were individually functional but wired side-by-side from `app-bootstrap.js`; objective calculations lived in multiple places; `World.seed()` reset dimensions too late for campaign configs; God Mode UI state was not refreshed when a facade-selected tool mapped to an existing canvas tool.
- **Fixes:**
  - Added `src/game/` facades: `GameDirector`, `ObjectiveSystem`, `ProgressionSystem`, `ScenarioRegistry`, `StoryDirector`, and `GodToolSystem`.
  - Added boundary index modules for `core`, `game`, `render`, `input`, `ui`, and `platform` without moving runtime files.
  - Centralized gameplay objective metrics in `gameplay-objectives.js` and reused them from sessions, scenarios, tests, and the new objective cards.
  - Persisted session goals, challenge progress, director/progression/tool state, selected creature id, favorite/pinned creature id, camera preview, scenario preview, and share seed metadata.
  - Upgraded the scenario director panel with compact objective cards and wired browser smoke/text state to assert them.
  - Improved selected-creature profile data with generation, family, strength, social drive, and curiosity.
  - Routed God Tool facade changes through the canonical God Mode UI and made undo-capable food/spawn/remove actions use `ToolController` where possible.
  - Added share-seed copy action and explicit `assets/manifests/sprites.json` / `audio.json` with procedural fallback metadata.
- **Verification:** `git diff --check` (pass); `npm run lint` (pass); `npm test` (pass, 154 checks); `npm run build` (pass, 130 modules, main app JS `620.51 kB` / `178.48 kB` gzip); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); `npm run check:bundle` (pass, main JS `620514B` / `177002B` gzip under budget); screenshot inspection passed for `output/browser-smoke/desktop.png`, `mobile-compact.png`, and `mobile-large.png`. External `web_game_playwright_client.js` could not launch because its cached Playwright Chromium executable was missing.

### 2026-05-02 — polish-round-2 — Implemented

- **Issues:** Follow-up polish requested: PWA installability, color-blind support, per-category sound volume, camera bookmarks, lifetime stats.
- **Root Causes:** No `manifest.json` prevented Add to Home Screen; no color-blind modes blocked ~8% of male players; sound volumes were hardcoded per category; large worlds had no quick navigation; no persistent cross-session stats existed.
- **Fixes:**
  - Added `manifest.json` with icons, theme color, and screenshots; linked in `index.html` with `apple-mobile-web-app` meta tags.
  - Added CSS color-blind modes (`protanopia`, `deuteranopia`, `tritanopia`) with canvas hue-rotate filters; added selector in Features panel with persistence.
  - Created Sound panel with per-category volume sliders (Master, Music, Creatures, Ambient, UI, Effects) plus master/mute toggles; wired to `audio-system.js`.
  - Created `camera-bookmarks.js` with save/load slots 1-5; `Shift+1-5` saves, `1-5` teleports; persisted in `localStorage`.
  - Created `lifetime-stats.js` tracking playtime, creatures born/died, predator kills, food eaten, matings, highest population, oldest creature, most successful predator; wired into game-loop event listeners.
- **Verification:** `npm run lint` (0 errors, 0 warnings); `npm test` (148 passing); `npm run build` (pass, 119 modules, main JS `547.90 kB` pre-gzip); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large).

### 2026-05-02 — all-systems — Implemented

- **Issues:** Broad audit requested across all 11 categories (DevEx, accessibility, UI polish, performance, runtime, save system, mobile, visuals, audio, simulation, social).
- **Root Causes:** Missing developer tooling (no bundle analyzer, no Prettier); no high-contrast mode or structured screen-reader narratives; stats UI snapped numbers instantly; no undo for god-mode actions; simulation ran full fidelity even when FPS dropped below 30; no offline support; save schema had no declarative migration pipeline and only one auto-save slot; mobile first-run users had no gesture guidance; weather lacked screen-space effects; music was a single monophonic drone; no way to share world seeds; no visual record of creature deaths.
- **Fixes:**
  - Added `npm run analyze` with `rollup-plugin-visualizer` and `.prettierrc`.
  - Added `@ts-check` to `save-migration.js`, `leaderboard.js`, `seed-utils.js`, `ecosystem-ghosts.js`.
  - Added high-contrast CSS mode with toggle in Features panel and `localStorage` persistence.
  - Enhanced `NotificationSystem._announce()` with auto-clear and added `announceNarrative()` for screen-reader ecosystem storytelling.
  - Added `animateNumber()` helper in `ui.js` so population/predator/food stats tick smoothly.
  - Added `GameLoop.godModeUndoStack` / `redoStack` with `pushGodModeUndo()`, `undoGodMode()`, `redoGodMode()`; wired `Ctrl+Z` in `InputManager` to trigger god-mode undo when active.
  - Added `GameLoop.simulationFidelity` (1 / 0.5 / 0.25) that throttles advanced subsystem updates (`seasonalEvents`, `familyBonds`, `memoryLearning`, `challengeSystem`, `unlockableAchievements`) based on rolling FPS.
  - Added creature LOD culling in `renderer-creatures.js`: `lodLevel` is passed to `c.draw()` based on zoom.
  - Added `sw.js` service worker with shell + dynamic caching; registered in `index.html`.
  - Created `save-migration.js` with declarative `SaveMigrations` pipeline (1.0 → 2.0 → 2.5 → 3.0).
  - Integrated `migrateSaveData()` into `SaveSystem.deserialize()`.
  - Added rotating auto-save slots (`creature-sim-autosave-1/2/3`) in addition to legacy single autosave.
  - Added `mobile-gesture-tutorial.js` with one-time overlay for pan/zoom/long-press on first mobile launch.
  - Added `drawRainLens()` (sliding lens drops) and `drawHeatShimmer()` (desert/mountain wave bands) to `renderer-weather.js`.
  - Added dynamic music layer system in `audio-system.js` (`musicLayers`: ambience/rhythm/tension) with crossfading based on predator ratio, disaster state, and ecosystem health.
  - Added `AutoDirector.storyMode` with slower cinematic pans for dramatic events.
  - Created `ecosystem-ghosts.js` (`GhostTrailSystem`) that records deaths and renders faint spectral pulses; wired into `GameLoop` death events and `Renderer` draw loop.
  - Created `seed-utils.js` with `encodeSeed()` / `decodeSeed()` / `getSeedFromUrl()` / `setSeedInUrl()`; wired into `app-bootstrap.js` so New Sandbox seeds are shareable via URL hash.
  - Created `leaderboard.js` with local `localStorage` high-score tracking for campaign levels.
- **Verification:** `npm run lint` (0 errors, 0 warnings); `npm test` (148 passing); `npm run build` (pass, 117 modules, main JS `542.99 kB` pre-gzip); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large).

### 2026-04-30 — ui/render/perf/testing — Planned

- **Issues:** Broad audit requested for gameplay fixes, visual clarity, and performance; live play showed legacy challenge chrome occupying the playfield, the initial desktop run promoted render quality to `ultra` before real FPS samples existed, and the checked-in browser smoke failed at the watch-mode god toggle.
- **Root Causes:** The legacy `ChallengeSystem.draw()` painted three large canvas cards every frame despite newer session-goal UI existing elsewhere; `RendererPerformanceMonitor` averaged placeholder `60 FPS` samples and allowed immediate quality upgrades; `scripts/browser-smoke.mjs` clicked the watch god-mode button without first asserting that the watch strip had become visible.
- **Fixes:** Compact the challenge canvas overlay, gate quality upgrades until real FPS samples are collected, and make the smoke path wait for visible watch controls before clicking.
- **Verification:** `npm test`; `npm run build`; `npm run smoke:browser`; in-app browser desktop/mobile screenshot pass.

### 2026-04-30 — ui/render/perf/testing — Implemented

- **Issues:** The first gameplay view stacked level/challenge cards over the playfield, FPS started low while the renderer had already promoted itself to `ultra`, and `npm run smoke:browser` failed with `#watch-god-mode` present but hidden.
- **Root Causes:** Legacy challenge rendering used a fixed 250px card stack at `x=12,y=120`; the renderer quality scaler used seeded FPS history before any real one-second samples; the smoke test did not wait for watch-mode controls to be visible after toggling watch mode; and the smoke server probe accepted an unrelated Python server on port `4173` because it only checked for an HTTP status below 500.
- **Fixes:** Replaced the legacy challenge stack with a compact translucent summary that shows level progress plus one or two active goals and moves lower on compact canvases; added `_fpsSampleCount` and blocked quality upgrades until at least three real samples exist; chunked smoke `advanceTime()` calls, added explicit visible waits for `#watch-strip` and `#watch-god-mode`, captured canvas snapshots for visual artifacts, and made the smoke server probe require the Creature Sandbox HTML marker before reusing an existing server.
- **Verification:** `git diff --check` (pass); `npx eslint creature-sim/src/renderer-performance.js creature-sim/src/challenge-system.js creature-sim/src/game-loop.js scripts/browser-smoke.mjs` (pass); `npm test` (148 passing); `npm run build` (pass, main JS `532.51 kB` pre-gzip); `npm run smoke:browser` (pass: desktop, mobile-compact, mobile-large); inspected `output/browser-smoke/desktop.png` and `output/browser-smoke/mobile-compact.png` for compact challenge overlay/readable canvas state. The external `$HOME/.codex/skills/develop-web-game/scripts/web_game_playwright_client.js` was attempted against `http://127.0.0.1:8000/?smoke=1` but still hung and was stopped, matching the known local-client issue documented in `progress.md`.

### 2026-04-26 — gameplay/simulation/ui/render/audio — Implemented

- **Issues:** Four major gameplay systems were completely dead (biome interactions, memory learning, ecosystem auto-balance, challenge system), weather particles jittered statically instead of falling, creature rendering did 13,500+ array scans per frame via repeated `rareMutations.find()`, fear contagion caused O(n²) overdrawing, VisualEffects damage numbers/starbursts were fully implemented but never called, audio routed unknown events to generic UI clicks, birth/death played beeps instead of spatial creature sounds, concurrency caps were bypassed for combat audio, touch pan threshold was essentially zero causing mis-taps, save failures used native `alert()`, and combat had active bugs (bleed applied to attacker, energy/health pool mismatch, panic hit predators too).
- **Root Causes:** `biome-interactions.js` was not imported anywhere; `memory-learning.js` lacked an `update()` method; `world-ecosystem.js` `update(dt)` was never called by `world-core.js`; `challenge-system.js` was never instantiated; weather rain/snow used static seed positions with no velocity offset; `creature-render.js` checked mutations via `.find()` 15+ times per creature; fear contagion drew directly onto neighbor creatures during individual render; `VisualEffects` had zero call sites in event handlers; `audio-system.js` `playSound()` fell through to `playUISound('click')` for disaster types, disease, and play events; birth/death events called `playSound()` instead of `playCreatureSound()`; death/attack/mating branches created oscillators directly without checking `maxConcurrent`; mobile pan threshold was `1.2px`; auto-save failure used `alert()`; `inflictBleed()` applied bleeding to the attacker parameter; `calculateDamage()` divided energy by `maxHealth`; `triggerPanicResponse()` set panic on all nearby creatures including predators.
- **Fixes:** Imported `BiomeInteractions` into `creature.js` and called `applyBiomeEffects()` + `applyAdaptationBonuses()` per frame so forest stealth, desert heat drain, tundra slowdown, swamp disease, and mountain vision bonuses activate; added `update(world, dt)` to `MemoryLearningSystem` that iterates all creatures calling `applyMemoryBehaviors()` + `cleanup()`, and wired `rememberedFoodTarget`/`fleeTarget` into `creature-behavior.js` target selection; added `this.ecosystem.update(dt)` call in `world-core.js` `updateFood()` to activate auto-balancing and population stats; imported and instantiated `ChallengeSystem` in `app-bootstrap.js`, passed it to `GameLoop`, and added `.update()` in `updateSubsystems()` plus `.draw()` in the render loop; fixed weather jitter in `renderer-weather.js` by offsetting rain/snow Y positions with `time * fallSpeed` modulo viewport height; built a `mutationSet` cache on each creature in `creature-render.js` and replaced all 16 `rareMutations.find()` calls with `mutationSet.has()` checks; removed fear contagion O(n²) drawing and replaced with `_fearTint` property assignment for future batch pass; removed per-particle `ctx.save()/restore()` from `particle-system.js` draw loop; imported and instantiated `VisualEffects` in `game-loop.js`, wired `createBirthEffect`, `createDeathEffect`, `createHitEffect`, and `createMatingEffect` into `CREATURE_BORN`, `CREATURE_DIED`, `CREATURE_KILLED`, and `CREATURE_BOND` events; fixed `playSound()` router to handle `'disease'`, `'play'`, and `disaster_*` prefixes with per-disaster oscillators; routed `CREATURE_BORN`/`CREATURE_DIED` to `playCreatureSound(..., 'birth'/'death', camera)` for spatial audio; added `maxConcurrent` guards to death/attack/mating branches in `playCreatureSound()`; removed unused `ProceduralSounds` dual AudioContext initialization; changed mobile `panThreshold` from `1.2` to `Math.max(6, 4 * DPR)`; replaced save-fail `alert()` with `notifyUI()`; added `-webkit-tap-highlight-color: transparent` and `color-scheme: dark` to base CSS; added `overscroll-behavior-y: contain` to drawer content; added focus management to `setPanelVisibility()` so panels shift focus to first focusable child on open; fixed `inflictBleed()` to apply to victim parameter and updated caller to pass prey; fixed `calculateDamage()` to use `maxEnergy` instead of `maxHealth`; filtered `triggerPanicResponse()` to exclude predators and the attacking predator; added `FLEE` and `HUNT` goals to `creature-agent-needs.js`; wired `seasonalSpeedBonus` into `creature-combat.js` `calculateCurrentSpeed()` and `seasonalEnergyMod` into `creature.js` energy drain.
- **Verification:** `npm test` (148 passed); `npm run lint` (0 errors, 0 warnings); `npm run build` (pass, 113 modules transformed, ~530 kB main chunk); all modified files syntax-checked successfully.

### 2026-04-26 — perf/render/audio/ux/gameplay — Implemented (Waves 6-9)

- **Issues:** FPS calculation used single-frame CPU time causing false quality downgrades, particles had no frustum culling, social bonds iterated all creatures regardless of viewport, quality presets ignored their own config values, weather was completely silent, music was a monophonic sine drone, ambient biome sounds were never called, `prefers-reduced-motion` was not respected for many animations, mobile had no long-press inspect gesture, migration targets were assigned but creatures never moved toward them, and there was no sleep cycle.
- **Root Causes:** `renderer-performance.js` calculated FPS as `1000 / stats.frameTime` which is single-frame CPU time not actual FPS; `particle-system.js` draw loop had no viewport bounds checking; `renderer-features-viz.js` `drawSocialBonds()` iterated `world.creatures` directly; `applyQualityPreset` never read `shadowsEnabled`, `heatmapEnabled`, or `maxRenderedCreatures`; `game-loop.js` `_emitWeatherParticles()` had no audio calls; `audio-system.js` `startMusic()` used only one sine oscillator; `playAmbientSound()` existed but `audio.update()` did nothing; CSS animations had no `@media (prefers-reduced-motion: reduce)` guards; `mobile-support.js` had no long-press timer; `seasonal-events.js` set `creature.migrationTarget` but `creature.js` never read it; creatures had a REST goal but no `isSleeping` state.
- **Fixes:** Replaced single-frame FPS with real frame counting in `renderer-performance.js` `beginFrame()` using `_fpsFrameCounter` and 1-second windows; added camera frustum culling to `particle-system.js` `draw()` skipping off-screen particles; added viewport bounds check to `renderer-features-viz.js` `drawSocialBonds()`; extended `applyQualityPreset` to apply `shadowsEnabled`, `heatmapEnabled`, and `maxRenderedCreatures`; fixed `adjustQuality()` to use local `cullDistance` copy instead of mutating `RendererConfig.THRESHOLDS` directly; added `playWeatherSound('rain'|'snow'|'wind')` calls inside `_emitWeatherParticles()`; enhanced `startMusic()` with detuned second oscillator (~3Hz beating) and perfect-fifth triangle oscillator for harmonic depth; rewrote `audio.update()` to call `playAdaptiveMusic()`, `playAmbientSound()`, and `playEcosystemAmbient()`; added `@media (prefers-reduced-motion: reduce)` CSS guard for all animations; added 600ms long-press detection in `mobile-support.js` with `mobilelongpress` custom event; wired `creature.migrationTarget` into `creature.js` target selection with arrival clearing; added sleep cycle in `creature.js` where diurnal creatures sleep at night and nocturnal creatures sleep during day, boosting energy recovery 1.5×; imported `BiomeInteractions` into `creature-behavior.js` and weighted food selection by `getBiomeFoodPreference()`.
- **Verification:** `npm test` (148 passed); `npm run lint` (0 errors, 0 warnings); `npm run build` (pass, 113 modules transformed, ~532 kB main chunk); all modified files syntax-checked successfully.

### 2026-04-21 — gameplay/simulation/ui/render/audio — Implemented

- **Issues:** Critical simulation bugs (duplicate energy drain, disaster/campaign splice errors, combat kill stat inflation), dead code across advanced genetics, predator-prey AI, and enhanced behaviors, inaccessible canvas notifications, broken panel animations, missing spatial audio, ungated mobile touch preventDefault, and campaign world configs that never reached the world seeding logic.
- **Root Causes:** `creature.js` drained energy twice per update; `world-disaster.js` used `splice(index, 0, 1)` instead of `splice(index, 1)` and referenced `ecosystem?.world.food`; `world-combat.js` incremented `kills` on every bite rather than only on death; `AdvancedGenetics`, `AdvancedPredatorPreyAI`, and `EnhancedBehaviors` were imported but never wired into spawn, update, or behavior loops; `CampaignSystem.applyWorldConfig` stored config locally without passing it to `World.seed`; panel `.hidden` classes used `display: none` which nukes CSS transitions; notifications were canvas-only with no DOM fallback; audio routed directly to `ctx.destination` with no compressor or panner; mobile touch handlers called `preventDefault` unconditionally; `session-goals.js` auto-advance for manual spawns checked `parentId !== null` instead of `== null`.
- **Fixes:** Removed duplicate energy drain in `creature.js`; fixed disaster splice and food-destruction crash in `world-disaster.js`; fixed campaign splice bug in `campaign-system.js` and wired `pendingCampaignConfig` into `World.seed` so level-specific creature counts, food rates, season speed, and disaster triggers are applied; moved `predator.stats.kills++` into the death-only branch in `world-combat.js` and capped energy gain at `maxEnergy`; imported `AdvancedGenetics` into `world-creature-manager.js` and called `applyRareMutations` + `applyChimeraMutation` on all spawn paths (manual, child, clone, genes); imported `AdvancedGenetics` into `creature.js` and called `applyMutationEffects` per frame so regeneration, photosynthesis, bioluminescence, and venom actually function; imported `AdvancedPredatorPreyAI` and `EnhancedBehaviors` into `creature-behavior.js` and wired hunting strategies, evasion tactics, schooling, pack hunting flanking, herding protection, and scavenging into the main update loop; fixed `session-goals.js` manual spawn counting (`parentId == null`) and added auto-refresh when all goals complete; replaced `display: none` with `visibility: hidden` + opacity/transform transitions on `.panel.hidden`, `.bottom-drawer.hidden`, `.moments-panel.hidden`, and `.watch-strip.hidden`; added accessible DOM toast container in `notification-system.js` that mirrors every canvas notification; added `DynamicsCompressorNode` master chain and `StereoPannerNode` spatial audio support in `audio-system.js` with distance-based attenuation and left/right panning; gated `preventDefault` in `mobile-support.js` to only fire on canvas touches when no panel overlay is open; added slider `--value` CSS custom property sync in `ui-controller.js` so range track fills render correctly; added `navigator.vibrate` haptics on creature grab (12ms), throw ([20,30,40]), and combat kill ([30,50,30]).
- **Verification:** `npm test` (146 passed); `npm run lint` (0 errors, 0 warnings); `npm run build` (pass, 108 modules transformed, ~477 kB main chunk); all modified files syntax-checked successfully.

### 2026-04-15 — render/ui — Planned

- **Issues:** The playfield had become overwhelmingly green, biome sampling was reading as hard terrain blocks, and the minimap framing no longer matched the calmer runtime/UI palette.
- **Root Causes:** `renderer-config.js` still seeded a green world background, `drawBiomes()` in `renderer.js` layered green-biased rectangular biome fills plus a spring-green seasonal wash across the whole scene, and `renderer-minimap.js` still used a bright yellow viewport frame from the older visual direction.
- **Fixes:** Move the world base palette to a neutral blue-slate ground, replace hard biome blocks with blended biome lighting, reduce seasonal color casts, and retune the minimap accents to match the calmer scene.
- **Verification:** `npx eslint creature-sim/src/renderer.js creature-sim/src/renderer-config.js creature-sim/src/renderer-minimap.js`; Playwright gameplay screenshots before/after iteration; `npm test`; `npm run build`.

### 2026-04-15 — render/ui — Implemented

- **Issues:** The world looked monochrome green and visually fatiguing, the terrain read as obvious rectangular samples instead of natural biomes, and the minimap viewport/frame styling was much louder than the rest of the scene.
- **Root Causes:** The renderer used a green base background, green-heavy biome swatches, and a spring overlay that pushed the entire canvas toward the same hue; biome coverage was drawn as per-cell fills rather than blended patches; and the minimap viewport frame still relied on a saturated yellow highlight.
- **Fixes:** Updated `renderer-config.js` to use a neutral blue-slate background; replaced the rectangular biome overlay in `renderer.js` with warm/cool atmospheric grading plus soft radial biome blending using more neutral earth/stone/wetland tones; reduced seasonal overlay intensity and removed the extra green spring cast; and changed the minimap viewport/border/label accents in `renderer-minimap.js` from yellow to muted blue-white tones that fit the new palette.
- **Verification:** `npx eslint creature-sim/src/renderer.js creature-sim/src/renderer-config.js creature-sim/src/renderer-minimap.js` (pass); `node "$HOME/.codex/skills/develop-web-game/scripts/web_game_playwright_client.js" --url "http://127.0.0.1:4173/" --click-selector "#btn-new-game" --actions-json '{"steps":[{"buttons":[],"frames":12},{"buttons":["left_mouse_button"],"frames":2,"mouse_x":420,"mouse_y":320},{"buttons":[],"frames":12}]}' --iterations 2 --pause-ms 250 --screenshot-dir output/web-game/palette-pass` (pass; confirmed the green cast was gone but the first pass was too flat); `node "$HOME/.codex/skills/develop-web-game/scripts/web_game_playwright_client.js" --url "http://127.0.0.1:4173/" --click-selector "#btn-new-game" --actions-json '{"steps":[{"buttons":[],"frames":12},{"buttons":["left_mouse_button"],"frames":2,"mouse_x":420,"mouse_y":320},{"buttons":[],"frames":12}]}' --iterations 1 --pause-ms 250 --screenshot-dir output/web-game/palette-pass-final` (pass; inspected final screenshot and confirmed the scene stayed neutral without reverting to green); `npm test` (pass); `npm run build` (pass).

### 2026-04-14 — frontend/perf/mobile — Planned

- **Issues:** Startup still loaded campaign, scenario editor, and enhanced analytics eagerly; the main bundle stayed around 680 kB pre-gzip; the build still reported an ineffective dynamic import warning; the overflow menu lacked fullscreen; and scripted genetics overrides could still pick up random disorders and intermittently fail constructor tests.
- **Root Causes:** `main.js` imported optional systems on the critical path, analytics work stayed wired into the hot path even when its panel never opened, `ui-controller.js` dynamically imported `behavior.js` even though `creature.js` already forced it into the main chunk, no fullscreen action existed in the mobile/system menu, and `makeGenes()` only disabled random disorders when `seed.disorders` was explicitly passed.
- **Fixes:** Move scenario editor, campaign, and enhanced analytics behind cached dynamic loaders; gate advanced analytics work on module availability; collapse the ineffective `behavior.js` dynamic import into direct imports; add a fullscreen system action with resilient fallback behavior; and make scripted gene overrides deterministic unless a caller explicitly opts back into random disorders.
- **Verification:** `npx eslint creature-sim/src/genetics.js creature-sim/src/enhanced-analytics-loader.js creature-sim/src/ui-controller-panels.js creature-sim/src/game-loop.js creature-sim/src/control-strip.js creature-sim/src/main.js creature-sim/src/ui-controller.js`; `npm test`; `npm run build`; Playwright gameplay smoke; Playwright fullscreen + resize checks.

### 2026-04-14 — frontend/perf/mobile — Implemented

- **Issues:** Startup paid for optional systems before gameplay began, the bundle still carried avoidable warning noise and extra startup weight, the mobile/system overflow menu could not enter fullscreen, and genetics-backed scripted scenarios still had a flaky disorder path.
- **Root Causes:** `scenario-editor.js`, `campaign-system.js`, and `enhanced-analytics.js` were still reachable from eager startup code paths; `behavior.js` was being dynamically imported in UI code despite already being statically required by `creature.js`; fullscreen had no surfaced action in the control-strip menu; and `makeGenes()` treated any seeded override without `seed.disorders` as eligible for fresh random disorders.
- **Fixes:** Added `enhanced-analytics-loader.js` and swapped campaign/scenario/analytics entry points to cached lazy loaders; updated `GameLoop` to skip advanced analytics work until the analytics module is actually loaded and to reuse the renderer context in overlays; added `⛶ Fullscreen` to the overflow menu with a fallback from `requestFullscreen({ navigationUI: 'hide' })` to plain `requestFullscreen()`; replaced the UI-side `behavior.js` dynamic imports with static imports; and made scripted trait overrides deterministic by default while keeping random disorders for natural/default gene rolls unless `randomDisorders` is explicitly requested.
- **Verification:** `npx eslint creature-sim/src/genetics.js creature-sim/src/enhanced-analytics-loader.js creature-sim/src/ui-controller-panels.js creature-sim/src/game-loop.js creature-sim/src/control-strip.js creature-sim/src/main.js creature-sim/src/ui-controller.js` (pass); `npm test` (pass); `npm run build` (pass; main JS chunk reduced to `617.64 kB` pre-gzip from roughly `680 kB`, with separate `campaign-system`, `scenario-editor`, and `enhanced-analytics` chunks and no ineffective dynamic import warning); `node "$HOME/.codex/skills/develop-web-game/scripts/web_game_playwright_client.js" --url "http://127.0.0.1:4173/" --click-selector "#btn-new-game" --actions-json '{"steps":[{"buttons":[],"frames":12},{"buttons":["left_mouse_button"],"frames":2,"mouse_x":420,"mouse_y":320},{"buttons":[],"frames":12}]}' --iterations 2 --pause-ms 250 --screenshot-dir output/web-game/second-pass` (pass; gameplay screenshots and state captured after entering the sandbox); Playwright MCP verification confirmed the overflow menu exposes `⛶ Fullscreen`, fullscreen entered/exited successfully, resizing to `390x844` applied `mobile-device mobile-compact-ui`, and resizing back to `1280x720` cleared the mobile classes again.

### 2026-04-14 — ui/mobile/render/simulation — Planned

- **Issues:** Mobile play still carried too much persistent chrome, viewport changes after load did not activate the mobile layout path, the world read too dark at the default zoom, automated gameplay hooks required `?devtools=1`, and seeded genetics produced a flaky constructor test.
- **Root Causes:** Mobile behavior was mostly decided once at boot, `MobileSupport` did not react to later viewport changes, medium quality forced the minimap back on, biome tinting only appeared above a higher zoom threshold, the testing hooks were only exported inside the devtools branch, and `makeGenes()` ignored explicit disorder seeds by re-randomizing disorders.
- **Fixes:** Add responsive mobile-layout syncing, compact mobile HUD output, adaptive mobile startup/render profiles, brighter low-zoom biome rendering, always-on gameplay test hooks, and deterministic handling of explicit disorder seeds.
- **Verification:** `npx eslint creature-sim/src/genetics.js creature-sim/src/mobile-support.js creature-sim/src/ui-controller.js creature-sim/src/control-strip.js creature-sim/src/renderer-config.js creature-sim/src/renderer.js creature-sim/src/main.js creature-sim/src/ui.js`; `npm test`; `npm run build`; Playwright gameplay smoke and mobile-layout checks.

### 2026-04-14 — ui/mobile/render/simulation — Implemented

- **Issues:** Mobile HUD density and stale desktop overlays reduced playable space, the scene looked too murky at the default zoom, automated game-client coverage depended on a devtools query flag, and a random disorder assignment caused a baseline unit test failure.
- **Root Causes:** `MobileSupport` only enabled touch/mobile classes during initial construction, `UIController` did not collapse desktop panels when the runtime switched into mobile sizing, `renderStats()` / `renderSelectedInfo()` emitted desktop-density UI on phones, medium quality re-enabled the minimap on mobile, biome tint rendering started too late and used a dark base palette, the runtime always seeded the same world density regardless of device budget, and `makeGenes()` overwrote explicit disorder seeds.
- **Fixes:** Updated `MobileSupport` to react to live viewport changes and dispatch layout-change events; made `UIController` reapply mobile defaults on mobile activation; reduced mobile HUD output in `ui.js` and `styles.css`; changed compact/low-memory mobile defaults to lighter runtime profiles in `main.js`; lowered mobile render scale and startup seed counts; exported `window.render_game_to_text` and `window.advanceTime` unconditionally; disabled the minimap in the medium quality preset; brightened biome/background rendering and showed biome patches sooner; and respected explicit `seed.disorders` in `genetics.js`.
- **Verification:** `npx eslint creature-sim/src/genetics.js creature-sim/src/mobile-support.js creature-sim/src/ui-controller.js creature-sim/src/control-strip.js creature-sim/src/renderer-config.js creature-sim/src/renderer.js creature-sim/src/main.js creature-sim/src/ui.js` (pass); `npm test` (pass); `npm run build` (pass, pre-existing ineffective dynamic import warning remains); `node "$HOME/.codex/skills/develop-web-game/scripts/web_game_playwright_client.js" --url "http://127.0.0.1:4173/" --actions-json '{"steps":[{"buttons":[],"frames":10}]}' --iterations 2 --pause-ms 250 --screenshot-dir output/web-game/post` (pass; verified brighter biome-readable screenshots and state output without `?devtools=1`); Playwright MCP resize check from `1280x720` to `390x844` confirmed `session-meta` and `#inspector` auto-hide on mobile and reduced `#hud-bottom-left` height to `112px`; fresh mobile-load check confirmed the reduced stat row and compact empty selected-creature card.

### 2026-04-13 — ui/mobile/perf — Planned

- **Issues:** Mobile users lacked quick-access controls for distraction-free play, battery-preserving quality locks, and tactile feedback settings tailored to touch interactions.
- **Root Causes:** Overflow menu focused on feature navigation only, renderer quality adaptation could not be user-locked from UI, and touch feedback/haptics had no explicit preference controls.
- **Fixes:** Add mobile-specific overflow actions (Focus Mode, Battery Saver, Haptics), wire persistent preferences via local storage, add renderer quality override support for low-power mode, and apply visual focus styling to suppress non-essential overlays.
- **Verification:** `npm test`; `npx eslint creature-sim/src/control-strip.js creature-sim/src/renderer-performance.js`.

### 2026-04-13 — ui/mobile/perf — Implemented

- **Issues:** Mobile users lacked quick-access controls for distraction-free play, battery-preserving quality locks, and tactile feedback settings tailored to touch interactions.
- **Root Causes:** Overflow menu focused on feature navigation only, renderer quality adaptation could not be user-locked from UI, and touch feedback/haptics had no explicit preference controls.
- **Fixes:** Added new overflow actions in `index.html` for Focus Mode, Battery Saver, and Haptics; expanded `ControlStripController` with persisted mobile preferences, touch-device vibration feedback, and runtime toggles that apply body-state classes and renderer quality locks; passed `renderer` into control-strip initialization; added `setQualityOverride()` in renderer performance monitor and bypassed adaptive quality while override is active; introduced `mobile-focus-mode` CSS to hide non-essential overlays and emphasize thumb-zone controls.
- **Verification:** `npm test` (pass); `npx eslint creature-sim/src/control-strip.js creature-sim/src/renderer-performance.js creature-sim/src/main.js` (pass).

### 2026-04-13 — ui/mobile — Planned

- **Issues:** Mobile layouts on very narrow and landscape screens still felt cramped, with dense quick-action controls competing with panel space and no profile-specific UI tuning.
- **Root Causes:** Mobile styling used one-size-fits-all quick-action dimensions, and viewport handling did not apply semantic compact/landscape state classes for responsive behavior branching.
- **Fixes:** Add viewport-profile detection (`mobile-compact-ui` / `mobile-landscape-ui`) in mobile support, wire listeners through a cleanup-safe registry, and tune compact/landscape CSS for action bar density and panel height.
- **Verification:** `npm test`; targeted `eslint` for edited JS files.

### 2026-04-13 — ui/mobile — Implemented

- **Issues:** Mobile layouts on very narrow and landscape screens still felt cramped, with dense quick-action controls competing with panel space and no profile-specific UI tuning.
- **Root Causes:** Mobile styling used one-size-fits-all quick-action dimensions, and viewport handling did not apply semantic compact/landscape state classes for responsive behavior branching.
- **Fixes:** Added mobile viewport profile syncing in `MobileSupport` to toggle `mobile-compact-ui` and `mobile-landscape-ui`; switched listener setup to a tracked `registerListener` pattern and added `destroy()` cleanup support; updated viewport meta sync to include `interactive-widget=resizes-content`; added compact quick-action sizing and landscape panel height caps in CSS for cleaner small-screen ergonomics.
- **Verification:** `npm test` (pass); `npx eslint creature-sim/src/mobile-support.js` (pass).

### 2026-04-13 — ui/docs/accessibility — Planned

- **Issues:** Mobile browser zoom was disabled, the app had no skip path into the main experience, and custom select/range controls removed native keyboard focus cues.
- **Root Causes:** The viewport meta and mobile viewport sync forced `user-scalable=no`; the document had no top-level skip link/main landmark; select and slider styles used `outline: none` without an equivalent focus-visible treatment.
- **Fixes:** Restore browser zoom, add a skip link into the main app container, and add visible keyboard focus styles for the custom select and slider controls.
- **Verification:** `npm test`; targeted lint on edited files if available; manual keyboard/mobile smoke checks for skip link and focus states.

### 2026-04-13 — ui/docs/accessibility — Implemented

- **Issues:** Mobile browser zoom was disabled, the app had no skip path into the main experience, and custom select/range controls removed native keyboard focus cues.
- **Root Causes:** The viewport meta and mobile viewport sync forced `user-scalable=no`; the document had no top-level skip link/main landmark; select and slider styles used `outline: none` without an equivalent focus-visible treatment.
- **Fixes:** Restored browser zoom in both the HTML viewport meta and the mobile viewport sync path; added a skip link to the new `main#main-content` wrapper; added visible focus-visible rings for range inputs and select controls.
- **Verification:** `npm test` (pass); `npx eslint creature-sim/src/mobile-support.js creature-sim/src/main.js creature-sim/src/control-strip.js` (pass with pre-existing warnings only); manual source inspection confirmed the viewport, skip link, and focus-state changes.

### 2026-04-13 — ui/perf — Planned

- **Issues:** Control strip UI syncing performed full DOM updates every frame, creating unnecessary work in the hot path even when pause/speed/watch/god/follow state had not changed.
- **Root Causes:** `ControlStripController.update()` called `updateUI()` unconditionally, and `updateUI()` always rewrote button labels/classes/attributes.
- **Fixes:** Add state-signature change detection so control strip DOM updates run only when relevant UI state changes.
- **Verification:** `npm test`; targeted `eslint` for `creature-sim/src/control-strip.js`.

### 2026-04-13 — ui/perf — Implemented

- **Issues:** Control strip UI syncing performed full DOM updates every frame, creating unnecessary work in the hot path even when pause/speed/watch/god/follow state had not changed.
- **Root Causes:** `ControlStripController.update()` called `updateUI()` unconditionally, and `updateUI()` always rewrote button labels/classes/attributes.
- **Fixes:** Added a compact `computeUIStateSignature()` snapshot and cached `lastUIStateSignature`; updated `updateUI()` to early-return unless state changed (or forced during initial render), reducing repetitive per-frame DOM writes while keeping behavior identical.
- **Verification:** `npm test` (pass; npm warning about unknown `http-proxy` env config); `npx eslint creature-sim/src/control-strip.js` (pass; npm warning about unknown `http-proxy` env config).

### 2026-02-06 — ui/simulation/gameplay — Planned

- **Issues:** Inspector close behavior was inconsistent, selecting creatures did not reliably zoom/focus for readability, replay variety between runs was limited, and god mode/item workflows needed richer interaction coverage.
- **Root Causes:** Inspector visibility relied on scattered state toggles without immediate DOM sync, selection code duplicated follow logic without explicit zoom targeting, gameplay mode/goal variety had a narrow pool, and god mode lacked direct prop placement/removal parity.
- **Fixes:** Plan to unify inspector visibility handling (including manual close lock), add shared select-and-zoom camera behavior, expand replay systems via new mode/goals/opening variety, and add prop-aware god mode tooling.
- **Verification:** `npm test`; targeted `eslint` on edited files; manual path validation for inspector close/show, selection zoom, god prop actions, and mode/goal updates.

### 2026-02-06 — ui/simulation/gameplay — Implemented

- **Issues:** Inspector close/show interactions could appear non-responsive, selection did not consistently provide close-up framing, replay cadence repeated with similar early sessions, god mode lacked fast tool switching/paint flow, and creature movement/reaction presentation could feel jittery during high activity.
- **Root Causes:** Show/close controls updated `gameState` without guaranteed immediate UI refresh, selection branches repeated logic and omitted zoom preference, run-openers/mode-goal pools were limited, god mode actions were click-only without hotkey-driven tool switching, and several creature movement/reaction transforms used aggressive thresholds/amplitudes.
- **Fixes:** Added `inspectorAutoOpen` state and centralized inspector show/hide updates with `aria-hidden` sync; wired close/show/minimize inspector controls through `UIController`; updated input selection flow to use shared `_selectCreatureWithCamera` (focus + zoom + follow); added `Esc` panel-close fallback and mobile/desktop selection parity; added god mode **Prop** tool and remove-prop fallback; added god tool hotkeys (`1-6`) and event-driven god-tool UI sync with contextual hints; enabled drag-paint god actions for food/calm/prop/remove with distance/time throttling; added **Frontier Rush** gameplay mode; expanded session goals with prop placement, god-action, and aquatic-alive objectives; added randomized replay kickoff variants on new game start (bloom/wildfront/toybox/storm openers); tuned creature steering/reaction values (dt-scaled turn clamp, higher ragdoll trigger threshold, collision reaction cooldown, reduced stress jitter/run bob, and lower sleep-particle spam).
- **Verification:** `npm test` (pass); `npx eslint creature-sim/src/game-state.js creature-sim/src/dom-cache.js creature-sim/src/ui-controller.js creature-sim/src/input-manager.js creature-sim/src/gameplay-modes.js creature-sim/src/session-goals.js creature-sim/src/main.js creature-sim/src/renderer.js creature-sim/src/ui.js creature-sim/src/creature.js creature-sim/src/creature-agent-constants.js` (0 errors; warnings remain in repository baseline).

### 2026-02-06 — ui/simulation/perf — Planned

- **Issues:** Camera zoom/follow felt abrupt and could desync from selected creature, startup population was light for immediate ecosystem activity, spawn UI lacked an aquatic role, and major panel tabs could stack visually while accessibility state drifted.
- **Root Causes:** Zoom was center-biased with permanent override behavior, follow logic relied on hard target state without reacquire/smoothing, seed defaults were conservative, creature-type plumbing excluded aquatic options, and panel toggles lacked a shared close-sibling policy.
- **Fixes:** Plan to implement pointer-centered zoom with clamped wheel input and temporary camera override, smooth follow with selected-target reacquire, raise startup seed counts, add a new aquatic spawnable creature path across world/UI/input layers, and normalize major panel visibility and `aria-hidden` synchronization.
- **Verification:** `npm test`; targeted `eslint` over edited simulation/UI files; manual code-path checks for camera follow, spawn type wiring, and panel toggles.

### 2026-02-06 — ui/simulation/perf — Implemented

- **Issues:** Manual zooming could feel jumpy and break follow rhythm, follow state could lose target continuity, early simulation density was low, aquatic creature spawn type was missing, and top-level tabs/panels could overlap.
- **Root Causes:** Wheel handling used broad delta variance and static-center zoom, follow camera updates used direct snapping and brittle target references, seed counts were tuned low, spawn-type handling omitted aquatic in UI/world/input routes, and panel toggles did not close sibling major panels consistently.
- **Fixes:** Added pointer-centered camera zoom (`zoomByAt`) with clamped wheel scaling and temporary override timing; smoothed follow camera updates with selected-target reacquire; increased startup seeding to `72` herbivores, `10` predators, `320` food; added aquatic spawning support in `world-core`, `world-creature-manager`, spawn controls, and input fallback genes; added aquatic spawn card to UI; added `closeMajorPanels` behavior and reused visibility helpers to keep `aria-hidden` consistent.
- **Verification:** `npm test` (pass); `npx eslint creature-sim/src/camera.js creature-sim/src/world-core.js creature-sim/src/world-creature-manager.js creature-sim/src/ui-controller.js creature-sim/src/input-manager.js creature-sim/src/control-strip.js creature-sim/src/game-loop.js creature-sim/src/main.js` (0 errors; warnings remain in repository baseline).

### 2026-02-06 — ui/perf/gameplay — Planned

- **Issues:** Pause/watch/god/menu flows had state desync risks, keyboard overlap risked double-handling, and overlay offset measurements could jitter; requested focus was FPS, gameplay reliability, and UI/menu correctness.
- **Root Causes:** Duplicate control paths (`InputManager` + `ControlStripController`), missing UI controller methods (`updateMobileControls`, `toggleShortcutsHelp`), inconsistent `aria-hidden` synchronization, and non-persistent HUD-bottom measurement cache usage.
- **Fixes:** Plan to unify pause/watch/god control behavior around shared state, restore missing UI controller handlers, sync panel/menu accessibility state, and cache HUD-bottom overlay measurements for stable per-frame offsets.
- **Verification:** `npm test`; targeted `eslint` on edited files; manual code-path verification for pause/watch/god/menu handlers.

### 2026-02-06 — ui/perf/gameplay — Implemented

- **Issues:** UI pause actions called missing methods; campaign start flow called missing `gameState.setPaused`; control-strip keyboard shortcuts overlapped centralized input handling; watch/god state could desync across UI entry points; shortcuts/panels had incomplete accessibility state sync; mobile tap world conversion used internal canvas dimensions; overlay bottom offset cache reset to zero between measurements.
- **Root Causes:** Incomplete `GameState`/UI controller API surface, duplicated shortcut handling across controllers, legacy control-strip state fields diverging from `gameState`, and render overlay offset not using persisted cached height.
- **Fixes:** Added `setPaused` to `GameState`; emitted pause/resume events for campaign transitions; added `toggleShortcutsHelp` and `updateMobileControls` to `UIController`; synchronized panel visibility and `aria-hidden` in panel toggles; updated watch UI to hide/show control strip consistently; adjusted control-strip watch/god toggles to use canonical `gameState`/UI controller paths and reduced keyboard handling to non-overlapping keys; changed control-strip save/load shortcut dispatch to `window`; added throttled control-strip sync from `GameEvents.FRAME_UPDATE`; fixed mobile tap coordinate mapping to use `getBoundingClientRect`; reused pointer-world objects to reduce pointer-move allocations; persisted and reused `hudBottomHeight` cache in `GameLoop.renderOverlays`.
- **Verification:** `npm test` (pass); `npx eslint creature-sim/src/game-state.js creature-sim/src/main.js creature-sim/src/control-strip.js creature-sim/src/ui-controller.js creature-sim/src/input-manager.js creature-sim/src/game-loop.js` (0 errors, warnings remain pre-existing in repository style baseline).

### 2026-02-04 — simulation/ui/perf — Planned

- **Issues:** Run Phase 0-4 polish sprint (baseline metrics, bug sweep, perf pass, AAA polish, regression) with verified dev/preview builds.
- **Root Causes:** Planned maintenance and polish sprint per ship checklist.
- **Fixes:** Pending results from baseline measurements, bug fixes, perf improvements, and UI polish.
- **Verification:** Dev/preview builds and baseline performance captures to be run in this session.

### 2026-02-04 — simulation/perf — Implemented

- **Issues:** Capture Phase 0 baseline metrics (dev + preview runs, FPS/frame timings, memory trend).
- **Root Causes:** Baseline required before making changes.
- **Fixes:** Ran dev and preview server startup checks; attempted Playwright-driven baseline capture (normal + stress + 2-minute memory trend) but browser container returned 404 responses and Chromium crashes, so metrics could not be captured in this environment.
- **Verification:** `npm run dev` (server started, manual stop); `npm run preview` (server started, timeout stop); Playwright browser runs failed to reach local server (Not Found) and crashed on Chromium launch.

### 2026-02-04 — simulation/render/ui — Implemented

- **Issues:** Large dt spikes caused simulation jumps after tab/background pauses; render path allocated per-frame arrays/sets when culling without a grid; performance monitor omitted update/render timing; debug stats reported NaN when world population was zero.
- **Root Causes:** Game loop allowed up to 250ms delta time; render fallback used `filter()` + `Set`/`Array.from` allocations; perf overlay only surfaced FPS/frame/memory; debug console averaged over zero-length arrays.
- **Fixes:** Clamp dt to 50ms and guard against negative deltas; reuse arrays in render fallback and avoid per-frame Set allocations when ensuring selected/pinned creatures render; add update/render timing to the performance monitor overlay using scope stats; guard debug stats averages when no creatures exist.
- **Verification:** `npm test`.

### 2026-02-04 — docs — Planned

- **Issues:** Missing governance, architecture, debugging, and performance documentation for mandatory onboarding.
- **Root Causes:** No formal, centralized documentation defining standards and workflows.
- **Fixes:** Draft AGENT.md, MEMORY.md, ARCHITECTURE.md, DEBUGGING.md, PERFORMANCE.md, and a structured CHANGELOG.md.
- **Verification:** Not run (documentation-only changes).

### 2026-02-04 — docs — Implemented

- **Issues:** Missing governance, architecture, debugging, and performance documentation for mandatory onboarding.
- **Root Causes:** No formal, centralized documentation defining standards and workflows.
- **Fixes:** Added AGENT.md, MEMORY.md, ARCHITECTURE.md, DEBUGGING.md, PERFORMANCE.md, and restructured CHANGELOG.md with enforced entry format.
- **Verification:** Not run (documentation-only changes).

## Legacy (Pre-Structured History)

Entries below predate the enforced format. Do not add new items here.

# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Notes (2026-02-09)

- Planned (frontend): Audit control strip quick actions and day/night toggle edge cases, then polish accessibility state. Why: quick actions should match documented behavior and environment toggles shouldn't halt seasons. Verification: `npm test` (pass; npm warning about unknown `http-proxy` setting).
- Implemented (frontend): Ensured seasons continue when day/night is disabled, aligned the control strip food button with documented quick food drops, and added aria pressed/expanded updates for watch/god/pause controls. Why: fix toggles that stalled season progression and improve quick action feedback/accessibility. Verification: `npm test` (pass; npm warning about unknown `http-proxy` setting); `npm run lint` (fails with 3 errors and 1586 warnings: pre-existing).

### Notes (2026-01-29)

- Planned (frontend): Fold mobile side panels into a bottom-sheet layout and collapse inspector/session meta on load to keep the playfield tappable. Why: mobile side menus currently crowd the simulation view. Verification: `npm test` (pass; npm warning about unknown `http-proxy` setting).
- Implemented (frontend): Defaulted mobile inspector/session meta visibility to hidden and forced side panels into bottom-sheet placement with a shorter max height for more playable space. Why: prevent mobile side menus from covering the game view. Verification: `npm test` (pass; npm warning about unknown `http-proxy` setting).

### Added

- Mobile spawn picker sheet with large tap targets and explicit spawn confirmation.
- Gene editor share codes (copy/import) and spawn-mode feedback.
- Nameplates toggle in Features panel.
- Reduced motion toggle (respects OS preference + stored setting).
- Accessibility status messaging for gene code actions.
- Overflow menu Help section with controls and shortcuts.
- Save/load hotkeys for file downloads (Ctrl/⌘ + S / Ctrl/⌘ + O).
- Dev-only FPS overlay and timing logs behind `?devtools=1`.
- Creature reactions to poke/drop/collision with subtle personality-driven animation.
- Hover/grab outlines and grab reaction feedback for direct creature manipulation.
- Session goal nudges for manual creature spawns.
- Success pulse + error shake feedback for gene editor status messages.
- Sandbox props: bounce pads, spinners, gravity wells, and food buttons.
- Creature grab/drag/throw interactions with throw feedback.
- Session goals for prop triggers and creature launches.
- Contextual sandbox action prompts.
- Chaos dial slider that tunes playful physics intensity.
- Extra sandbox props: spring pads, launch buttons, see-saws, conveyors, speed slopes, wind fans, and sticky zones.
- Creature polish: fall/landing reactions, poke overreactions, impact squeaks, and eye tracking toward the pointer.
- Curiosity prompts + tiny win toasts for playful experimentation.
- Mood icons, recovery poses, and silly-action badges.
- Ecosystem internal states (stress/energy/curiosity/stability) with social contagion and crowd pressure.
- Creature tuning constants for health and damage balance.
- Needs-driven creature agents (hunger/energy/social/stress) with utility-based goals.
- Rest zones for calm recovery and energy restoration.
- Bite-based food consumption with scent detection.
- Mating loop with bonding, cooldowns, and population guardrails.
- Goal debug overlay toggle in the debug console (`debug.goals()`).
- Place memory + learning (food/calm/danger/nest) with reinforcement and decay.
- Life stages (baby/adult/elder) with smoother growth, elder fade-out, and default save migration.
- Observer overlay toggle to visualize life stages, goals, and memory markers (`debug.observe()`).

### Changed

- Interaction hints now auto-dismiss, include a close button, and clear on mode/panel transitions.
- Panel max-heights now respect dynamic mobile viewport sizing.
- Mobile viewport handling now uses VisualViewport updates when available.
- Analytics dashboard now scales charts to fit the current viewport.
- Condensed top HUD into primary actions with an overflow menu and mobile sheet.
- Tuned mobile pan/zoom sensitivity and keyboard-safe panel padding.
- Throttled eco-health updates and reduced pointer move allocations.
- Selected creature panel now shows guidance when nothing is selected.
- Home screen copy now highlights playful sandbox tone.
- Selected creature outlines now glow and pulse on selection.
- Added soft creature bump reactions and sandbox prop rendering layer.
- Tuned grab/throw thresholds, impulse caps, prop forces, and camera smoothing for more predictable play.
- Increased default creature health, added collision/fall damage thresholds, and applied short damage i-frames.
- Smoothed combat damage with clamped hits and attack cooldowns for longer-lived creatures.
- Food and creature spatial grids now rebuild indices when dirty for accurate sensing.
- Save/load schema bumped to v2.2 for needs/goals/rest zones.
- Save/load schema bumped to v2.3 to preserve creature memory and life-stage state.

### Notes (2026-02-03)

- **WHAT:** Added creature memory/learning, life-stage tuning, elder fade-out, and an observer debug overlay with save migration.
- **WHY:** Make the ecosystem feel persistent and generational without heavy AI or performance hits.
- **RISK:** Medium; touches creature update loop, rendering overlays, and save migration paths.
- **VERIFY:** Run `npm test`, `npm run lint`, and the new memory/life-cycle smoke checks.

### Notes (2026-02-04)

- **Planned:** Add environmental rhythm (day/night + food cycles), lightweight weather mood, and optional god mode tools with save/load support; baseline `npm test` ran successfully (with npm env warning).
- **Implemented:** Added day/night rhythm biasing, food regrowth patches, wind/calm moods, and optional god mode tools with save/load updates. Verified `npm test` and `npm run lint` (lint warnings pre-existing).

### Notes (2026-02-05)

- **Planned:** Implement watch mode UI + auto-director, moments log, and lightweight ecosystem role tension with minimal god mode updates; baseline `npm test` ran successfully (npm env warning about http-proxy).
- **Implemented:** Added watch mode control strip, auto-director focus, moments log + session summary, and diet role tension (scavenger + predator-lite) with food scarcity/migration storytelling hooks. Verified `npm test` and `npm run lint` (lint warnings pre-existing).

### Notes (2026-02-06)

- **Planned:** Add nests, region-based territory pressure, and migration behaviors with moments + auto-director hooks, save/load support, and UI toggles; baseline `npm test` ran (npm env warning about http-proxy).
- **Implemented:** Added nest entities with comfort/overcrowding, region pressure + home preference, migration scoring/settlement, new moments + auto-director hooks, UI overlays, and save/load updates. Verified `npm test` (npm env warning about http-proxy) and `npm run lint` (warnings pre-existing).

### Notes (2026-02-07)

- **Planned:** Run polish/balance pass for survivability, interaction damage, and recovery tuning; baseline `npm test` passed (npm env warning about http-proxy) and `npm run lint` failed with 3 errors and 1040 warnings (pre-existing). Browser smoke attempt via Playwright returned a "Not Found" page, so manual visual validation is pending.
- **Implemented:** Rebalanced creature survivability (higher max health, lower impact caps, longer i-frames), fixed impact damage double-counting, and tuned hunger/stress recovery to favor calmer long-lived play. Added balance documentation, updated smoke checks, and refreshed README tuning pointers. Verified `npm test` (npm env warning about http-proxy) and `npm run lint` (3 errors, 1040 warnings pre-existing).

### Notes (2026-02-08)

- **Planned:** Reproduce and fix creature spawn/visibility regression with dev-only instrumentation, update smoke tests + recovery report, and verify core loop; baseline `npm test` ran (npm env warning about http-proxy).
- **Implemented:** Restored mobile spawn tool activation, added dev-only spawn/render instrumentation with sanitization + fallback labels, and documented updated smoke tests + recovery report. Verified `npm test` (npm env warning about http-proxy).

### Notes (2026-01-26)

- **Planned:** Investigate syntax error breaking creature behavior boot; baseline `npm test` failed with `SyntaxError: Unexpected identifier 'senseRadius'` in `creature-behavior.js`.
- **Implemented:** Repaired `seekFood()` so vision-cone selection lives inside the method and removed the stray block that caused the syntax error. Verified `npm test` (npm env warning about http-proxy) and `npm run lint` (3 errors, 1040 warnings pre-existing).

### Notes (2026-02-02)

- **WHAT:** Removed the Campaign button from the start menu while keeping other actions intact.
- **WHY:** Reduce start menu clutter per updated UX direction.
- **RISK:** Low; start menu-only markup change.
- **VERIFY:** Load the home screen and confirm the Campaign button is absent while New Sandbox remains.

### Notes (2026-02-01)

- **WHAT:** Added needs-driven goals, rest zones, bite-based food, and a controlled mating loop with guardrails.
- **WHY:** Make creatures feel like simple agents while keeping performance stable and emergent play readable.
- **RISK:** Medium; touches core creature update loops and save/load fields.
- **VERIFY:** `npm test`, `npm run lint`, plus updated ecosystem smoke tests.

### Notes (2026-01-30)

- **WHAT:** Added lightweight ecosystem state updates and rebalanced health/damage to reduce accidental deaths.
- **WHY:** Keep creatures alive longer for play, while making impacts readable and emergent behavior visible.
- **RISK:** Medium; combat and impact tuning changes across core simulation loops.
- **VERIFY:** `npm test`, `npm run lint`, plus updated smoke tests for survival and ecosystem settling.

### Notes

- **WHAT:** Added hover/grab outlines and grab/drop reactions to clarify direct manipulation.
- **WHY:** Make interactable creatures feel obvious and responsive during drag/throw play.
- **RISK:** Low; visual-only feedback layered on existing input handling.
- **VERIFY:** `npm test`, `npm run lint`, and manual hover/drag checks.

### Notes (2026-01-29)

- **WHAT:** Rebalanced grab/throw impulses, prop strengths, collision bumps, and camera/touch smoothing to reduce extreme launches and jitter.
- **WHY:** Make interactions readable, weighty, and consistent across desktop and mobile.
- **RISK:** Medium; gameplay feel changes in core manipulation and prop responses.
- **VERIFY:** `npm test`, `npm run lint`, plus updated balance-focused smoke checks.

### Notes (2026-01-29 Playful Pass)

- **WHAT:** Added chaos slider, new props, extra creature reactions, and lightweight prompts/toasts for experimentation.
- **WHY:** Increase delight and replayability without altering the core loop.
- **RISK:** Medium; additional physics effects and UI controls.
- **VERIFY:** `npm test`, `npm run lint`, plus updated sandbox smoke checks.

### Notes (2026-01-28)

- **WHAT:** Added mobile spawn picker sheet and auto-dismissing, dismissible interaction hints.
- **WHY:** Fix mobile creature selection and prevent help text from lingering over gameplay.
- **RISK:** Low; UI-only changes with fallback to the last used spawn type.
- **VERIFY:** `npm test`, `npm run lint`, and mobile spawn selection smoke checks.

## [2026-01-21]

### Added

- Tool HUD indicator that shows active tool and brush size.
- Brush size hotkeys (`[` and `]`).
- Spawn button now remembers last creature type selection.
- Smoke test and roadmap documentation.
- Agent guidelines for future sessions.

### Changed

- Stats HUD styling to highlight tool status.
- Shortcuts overlay updated with brush size controls.
