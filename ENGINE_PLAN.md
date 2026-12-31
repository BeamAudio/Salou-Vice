# Salou Vice: the entire plan

The design of each system (interfaces, data, states, tests) is in `SYSTEMS_DESIGN.md`. **Nothing here starts until you approve it.**

Goal: every system (pedestrians, cars, police, transport, traffic, economy, weather, destruction, multiplayer) works well,
plugs into the others through one set of rules, and can be changed and tested on its own.

Rule for the whole plan: **the game stays playable and published after every step, and saved progress is never lost.**

## 1. Where the code is today

| Measure | Now | Why it hurts |
|---|---|---|
| Source | about 10,000 lines in `src/` and `tools/` | |
| Largest files | `world.js` 766, `juego.js` 591, `main.js` 491, `sim.js` 406 | each does several jobs |
| `juego.js` | imports 18 modules | gameplay, menus, jobs, saving and interiors are one unit |
| `sim.js` | player, traffic, pedestrians, vehicles, boats and collisions | a traffic fix can break walking |
| `main.js` | 72 direct page (DOM) references, owns the game loop | nothing runs without a browser |
| Randomness | `Math.random` and the real clock inside systems | a bug cannot be replayed |
| Tests | none in the repository (`npm test` prints an error) | checks were one-off scripts that are not kept |
| Hidden coupling | `window.SV_*` globals, patched three.js shaders and materials | order of loading matters |
| Source control | until this plan, the source existed only in the build session | now on the `source` branch |

## 2. What gets built

| Area | Summary | Design |
|---|---|---|
| Engine | core, world, simulation, network and drawing in separate layers; fixed 30 Hz step; repeatable randomness | sections 1-3 |
| Simulation | detail levels, demand by hour, traffic, pedestrians, police, transit, damage, economy, weather | section 4 |
| Graphics data | one geometry generator, tile files, loading rules, quality levels | section 5 |
| Multiplayer and saves | message format, save upgrades | sections 6-7 |
| Tests | unit, scenario, replay, browser, device | section 8 |

## 3. Rendering: bake the light, stop computing it every frame

### 3.1 What baking can and cannot do

| Baked offline (path traced) | Still computed while playing |
|---|---|
| sunlight and shadows of buildings and terrain, at set sun positions | shadows of people, cars and other moving things (a small shadow map near the player) |
| sky light and ambient occlusion | reflections that depend on where you look (wet ground, glass, car paint) |
| bounced light between facades and streets | rain, clouds, wind |
| street lamps and shop fronts at night | headlights, police lights |
| light probes that moving things read | changes from destruction (local correction) |

This gives path-traced quality on everything that does not move. It is not real-time path tracing.

### 3.2 What gets baked

| Layer | Content | Texel size |
|---|---|---|
| Facade and roof light maps | sky visibility, bounce colour, sun visibility at 8 sun positions, night lamps | 0.5 m (0.25 m in the high pack) |
| Ground light maps | same | 1 m (0.5 m high) |
| Probe grid | ambient light at 1.5 m and 6 m above streets, for moving things | every 8 m |
| Material textures | asphalt wear, facade weathering, pavement patterns, now computed per pixel | tiling atlases |
| Vegetation | impostors from several angles, with their own shading | per species |

Time of day blends between the two nearest sun positions. Weather changes only the blend and the wet-surface response.

### 3.3 Size (estimates from the real map, to be confirmed by the pilot)

The map has 64,301 buildings, 4.81 km² of walls, 1.71 km² of roofs, and about 160 km² of 256 m tiles that contain buildings.

| Pack | Texels | Download for the whole region | Around one player (600 m) |
|---|---|---|---|
| Standard | about 190 million | about 200 MB | about 15 MB |
| High (PC) | about 750 million | about 750 MB | about 50 MB |

Consequences:
- **The game stops being a single HTML file.** It becomes a small page plus data files fetched as you move.
- GitHub Pages limits a published site to about 1 GB, so the standard pack fits there; the high pack needs other storage.
- A player on mobile data downloads much more than today (20 MB once).

### 3.4 The baker: on your graphics card

- **Blender's Cycles path tracer**, run from the command line. It is free, proven, and uses NVIDIA, AMD, Intel or Apple
  graphics cards, so no path tracer has to be written. This replaces the earlier idea of writing one.
- The game's geometry generator writes each tile out; Cycles bakes it; the result is denoised and compressed.
- One command (`node tools/bake.mjs`). It can be stopped and resumed, and only rebakes tiles that changed.
- **What you need:** Blender, Node, this repository and free disk (about 5 GB; to be confirmed).
- **How it runs:** either you run the command, or you share a folder with this session through Remote Control in the Claude
  desktop app (Settings, Claude Code, Remote Control) and approve each connection, and I run it there.
- **Time:** unknown until the pilot, because it depends on your card.
- Tiny test tiles are baked here on the processor, to test the pipeline without your machine.

### 3.5 Streaming within GitHub's terms, without hurting performance

| GitHub limit | Our use |
|---|---|
| Published site up to 1 GB | page about 5 MB plus standard pack about 200 MB plus geometry (measured in the pilot) |
| 100 GB of traffic a month (soft limit) | about 25-40 MB for a first visit, so roughly 2,500-4,000 new players a month; returning players use the device cache |
| Files up to 100 MB in a repository | tiles are under 1 MB each |
| Recommended repository size 1 GB | data goes in a separate data repository, replaced whole at each bake, so history does not pile up |
| Not for running a business or shop | a free game is fine; selling through the site would not be |

The high PC pack (about 750 MB) would take most of one site's allowance and use traffic fast, so it is **not** included
at first. If wanted later, it goes on other storage or as an optional download.

Performance rules: decode in a worker, limited uploads per frame, simple lighting until a tile arrives, device cache.
**Acceptance:** no frame longer than 50 ms caused by loading while driving at full speed. If streaming cannot meet that on
your phone, we keep a smaller built-in version.

Source for the limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

### 3.6 Making each frame cheaper

| Today | After |
|---|---|
| shadow map over the whole near area | shadow map for moving things only, small |
| light map ray traced on the graphics card as you move | loaded from the baked files |
| screen-space ambient occlusion | baked; off by default |
| noise, wear and weathering computed per pixel | baked into textures |
| areas built on the main thread (stutter) | built in a background worker |
| textures uploaded uncompressed | compressed GPU textures (KTX2), about a quarter of the memory |
| one draw call per material per tile | merged and instanced, with distance levels and occlusion culling |

Budgets to hold: 16.7 ms per frame on a PC and 33 ms on a mid-range phone, under 400 draw calls, under 700,000 triangles
on phones, under 600 MB of graphics memory. Measuring these needs your devices, so phase R0 adds an on-screen meter.

## 4. WebAssembly

Profiled in this build (no graphics card, so treat the graphics side as indicative only):

- The simulation costs under 0.1 ms per step. Rewriting it in WASM would not be noticeable.
- Time goes mostly into the browser and graphics side (shader compiling, texture uploads), which WASM does not change.
- **Done already:** the "inside a building?" and "on a road?" lookups are in WASM (`wasm/geo.c`), with identical answers
  in 300,000 test points: 1.8 and 2.6 times faster. JavaScript remains as a fallback.

| Candidate | Worth it? |
|---|---|
| area geometry building, in a worker | yes: the worker removes stutter, WASM shortens it |
| decompressing meshes and textures | yes: use the existing meshoptimizer and Basis WASM decoders |
| route finding and neighbour searches with many agents | later, if the traffic scenarios show a cost |
| the whole game, including drawing | no: three.js and the browser's graphics calls stay in JavaScript, so it would be a very large rewrite for little gain |

## 5. Order of work

Every phase ends with tests passing, the game published and old saves loading. E = engine, S = simulation, R = rendering.

| Phase | Work | Done when | Needs |
|---|---|---|---|
| E0 Safety net | source on GitHub (done with this plan), browser and save tests, scenario runner, checks on every push | a broken change is caught before publishing | |
| R0 Measure | on-screen meter: frame time, draw calls, memory | you have sent numbers from your phone and PC | your devices |
| E1 Core | clock, loop, seeded random, events, entities, config | today's systems run inside the loop | E0 |
| E2 World | map queries, lane and pavement graphs, geometry generator | run in Node | E1 |
| R1 Streaming | tile files, worker decoding, cache, compressed textures | first load under 5 MB plus nearby tiles | E2 |
| R2 Pilot bake | Carrer de Barcelona and seafront, baked on your card | before and after pictures, real size and time. **You decide whether to continue** | R1, your GPU |
| S1 Demand and detail levels | one demand function, three levels | counts match the hour table | E2 |
| S2 Traffic | trips, lane changes, junction reservations, parking | roundabout scenario passes | S1 |
| S3 Pedestrians | graph walking, groups, scenes, witnesses | street scenarios pass | S1 |
| S4 Police | knowledge, dispatcher, states, search | theft and chase scenarios pass | S2, S3 |
| R3 Region bake | all towns, probes | every tile baked and checked | R2 |
| R4 Remove real-time work | retire live bake and per-pixel wear | frame budgets met | R3, R0 |
| S5 Transit, damage, services, economy | split `juego.js` | bus, damage and money scenarios pass | E2 |
| E3 Renderer and UI | split `world.js` and `main.js` | renderers only read state | S2 to S5 |
| S6 Multiplayer | versioned messages; optional server | two-client scenario passes | S4 |

**First block:** E0, R0, E1, E2, R1, R2. It ends at the pilot, before the region is baked.

I give no calendar estimate: it depends on the pilot's results and on how quickly device numbers and bakes come back.

## 6. Risks

| Risk | Answer |
|---|---|
| Baked light does not line up with the game | one shared geometry generator, checked by a test |
| Downloads are too big for phones | standard pack, device cache, simple lighting until tiles arrive |
| GitHub traffic limit reached | cache; move data to other storage if the game gets popular |
| A rebuild breaks behaviour that works today | one system at a time, old code removed only after the new one passes |
| Frame rate is unknown | R0 comes early |

## 7. Choices already made

- **Stay on three.js and esbuild.** Another engine would mean rebuilding the map, which is the valuable part.
- **JSDoc type checking**, not a rewrite in TypeScript.
- **Public relay multiplayer** cannot stop cheating; that needs your own server.
- **New features** wait for their system's phase, so they are built once.
- **Source** is public in `BeamAudio/Salou-Vice`; streaming is accepted on the conditions in 3.5; baking runs on your card.

## 8. Before the pilot

1. Which graphics card and operating system does your PC have?
2. Approval to start the first block.
