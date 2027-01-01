# Salou Vice: the plan

The design of each system is in `SYSTEMS_DESIGN.md`. **Nothing here starts until you approve it.**

**Goal:** every system works well, fits with the others, and can be changed and tested on its own.

**Rules:** the game stays one HTML file, stays playable after every step, and saved progress is never lost.

## Left out, to keep it simple and reliable

- Offline baked lighting (path tracing), and the data streaming and tile files it needed.
- A full rewrite in WebAssembly. The two map lookups already done stay.

## Order of work

| Step | Work | Done when |
|---|---|---|
| 1 Safety net | browser and save tests, scenario runner, checks on every push | a broken change is caught before publishing |
| 2 Meter | on-screen frame time, draw calls and memory | you have sent numbers from your phone and PC |
| 3 Core | clock, fixed step, seeded random, events, entities, config | today's systems run inside the loop |
| 4 World | map queries, road lanes and pavement graph, separate from drawing | they run in tests without a browser |
| 5 Traffic | routes, lane changes, junctions, parking | roundabout test passes |
| 6 Pedestrians | pavement walking, groups, scenes, witnesses | street tests pass |
| 7 Police | what they know, dispatch, chase, search | theft and chase tests pass |
| 8 Transit, damage, economy | split the large gameplay file | bus, damage and money tests pass |
| 9 Drawing and menus | split the large drawing and main files; cheaper frames where the meter shows cost | your phone and PC numbers improve |
| 10 Multiplayer | versioned messages | two-player test passes |

Steps 1 to 4 are the foundation. Each later step replaces one system, and the old code is removed only when the new one
passes the same tests.

## Risks

| Risk | Answer |
|---|---|
| A rebuild breaks behaviour that works today | one system at a time |
| Frame rate on real devices is unknown | the meter is step 2 |
| The file keeps growing | a size limit checked by the tests |
| Public relay multiplayer cannot stop cheating | accepted unless you later run a server |

## New engine preview (`src/motor/`, published at `/motor/`)

Separate from the game: raw WebGPU, loose asset files, world geometry built in a worker.
Per frame: compute culling and level-of-detail selection, two shadow cascades, HDR scene with 4x MSAA,
screen-space contact occlusion, filmic tone mapping. Far plants are octahedral impostors baked at load.

Rebuild assets: `python3 -I tools/motor/bajar.py <cache> motor/datos`, then
`node tools/motor/hornear.mjs <cache> motor/datos` and `node tools/motor/calle.mjs motor/datos/calle.json`.
Build the page: `npm run motor`.

Not there yet: player, vehicles, traffic, people, police, transit, interiors, collisions, streaming, palms.

## The game on the new renderer (`src/motor/puente.js`, `?motor=nuevo`)

The game is unchanged: it builds its three.js scene and the bridge draws that scene with WebGPU each frame.
Custom game materials are translated one by one (`userData.motor` marks them): facades, block ground, terrain,
people (GPU skinning), car bodies, boats, sea, far-tree impostors. Sky, shadows, contact occlusion and tone
mapping are the bridge's own.

Not translated yet: rain streaks and splashes, wet reflections, bloom and sun rays, lines and particles,
grass shader effects, normal maps on photo ground materials. The classic renderer stays the default.
