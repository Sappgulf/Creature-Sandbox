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
