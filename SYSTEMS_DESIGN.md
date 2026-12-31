# Salou Vice: systems design

Status: **design for review. None of it is built yet**, except the two WebAssembly lookups in section 4.
The order of work, sizes and risks are in `ENGINE_PLAN.md`.

## 1. Layers

```
app        wires systems together, chooses quality level, owns the screen
render  audio  ui  input        read state, send commands
net                             moves snapshots and events between players
sim        traffic pedestrians police transit player vehicles damage economy law weather
world      map, road lanes, pavement graph, spatial index, geometry, queries
core       clock, random, events, entities, scheduler, config, save
```

A layer may import only layers below it. `core`, `world` and `sim` have no three.js and no page access, so they run in Node.
Today's code maps across like this:

| Today | Becomes |
|---|---|
| `map.js`, `geo.js` | `world/map`, `world/queries` |
| `red.js` | `world/lanes` |
| `vida.js`, `actors.js` | `sim/pedestrians`, `render/actors` |
| `sim.js` | `sim/player`, `sim/vehicles`, `sim/traffic`, `sim/pedestrians` |
| `trafico.js` | `sim/traffic` |
| `persecucion.js` | `sim/police` |
| `juego.js` | `sim/economy`, `sim/law`, `ui/`, `core/save` |
| `world.js`, `calle.js`, `horneado.js`, `lejos.js` | `world/geometry` and `render/` |
| `tiempo.js`, `sky.js` | `sim/weather`, `render/weather` |
| `net.js`, `red_jugadores.js` | `net/` |

## 2. Core

| Part | Design |
|---|---|
| Clock | `tick` counts 30 Hz steps. `time` is game time, `wall` is shared real time used by weather, timetables and controls. |
| Loop | up to 5 steps per frame to catch up, then slow down. Drawing interpolates between the last two states. |
| Random | one seeded stream per system, `rng('traffic')`, so adding a call in one system does not change another. |
| Events | `emit(type, data)` queues; queued events are delivered in order at the end of each system's step. No recursion. |
| Entities | `id`, `kind`, position, heading, speed, `owner` (local or remote player), plus parts. Ids are never reused. |
| Config | plain data files per system. No numbers buried in code for behaviour. |

### Entity parts

| Part | Fields | Used by |
|---|---|---|
| `body` | x, y, z, heading, speed, radius, length | all |
| `drive` | lane, distance along lane, route, driver type, target speed | cars, motorbikes, scooters, buses, tram |
| `walk` | graph edge, goal, group, pace, mood | pedestrians, officers |
| `health` | hit points, damage stage, fire | people, vehicles, breakables |
| `police` | force, zone, state, incident | patrol cars and officers |
| `wanted` | stars, description, last seen | players |
| `ride` | vehicle id, seat | anyone inside a vehicle |

### System contract

```js
{ name, order,
  init(ctx),            // ctx: clock, rng, world, entities, events, config
  step(ctx, dt),
  snapshot(), restore(data),
  dispose() }
```

Step order: input, player, weather, schedule, transit, traffic, pedestrians, police, damage, services, law, economy, net.

### Events

| Event | Sent by | Listened to by |
|---|---|---|
| `collision {a, b, speed, point}` | vehicles, traffic | damage, pedestrians, audio |
| `shot {by, from, dir}` | player, police | pedestrians, police, damage, audio |
| `offence {who, type, place, seenBy}` | traffic, player, damage | police, law |
| `witnessed {offence, witness, delay, description}` | pedestrians | police |
| `damaged {id, amount, stage}` | damage | police, services, render |
| `fire {place}` `injured {id}` | damage | services, pedestrians |
| `arrested {who, station}` | police | law, player, ui |
| `fined {who, amount, points}` | law | economy, ui |
| `boarded` `alighted {who, vehicle, stop}` | transit, player | economy, ui |
| `paid {who, amount, why}` | economy | ui, save |
| `weather {cloud, rain, wind, wet}` | weather | traffic, pedestrians, render, audio |

## 3. World

| Query | Returns |
|---|---|
| `ground(x, z)`, `surface(x, z)` | height; road, pavement, sand, grass, water |
| `inBuilding(x, z)`, `collide(body)` | building or none; pushed position |
| `nearestLane(x, z, filter)` | lane, distance along it |
| `route(from, to, mode)` | list of lanes or pavement edges; searched over several steps so no frame stalls |
| `neighbours(x, z, radius, kind)` | entity ids from a grid updated once per step |
| `lineOfSight(a, b)` | clear or blocked by buildings |
| `places(kind, near)` | real clubs, shops, stations, stops, parking |

**Lane graph**, built once from the 37,360 road segments: lanes with direction, width, speed limit and allowed vehicles;
connectors through each junction with their conflicts; a control per junction (lights, give way, roundabout, right-hand
priority); crossings; parking spaces.

**Pavement graph**: walking lines beside streets, plazas, promenade and paths, joined at crossings.

## 4. Simulation

### 4.1 Detail levels

| Level | Distance | Traffic | Pedestrians | Police |
|---|---|---|---|---|
| Full | under 80 m | steering, following, decisions 10/s | avoidance, groups, reactions | full |
| Lane | 80 to 250 m | follows lane, obeys junctions, 2/s | follows path | full |
| Count | beyond | flow per road, no entities | people per zone, no entities | cars move along routes |

An entity moving from count to lane level is created out of the player's sight. Police cars always exist.

### 4.2 Demand

One function drives everything: `demand(zone, hour, weekday, season, weather)` gives vehicles per road and people per zone.
Hotels, beaches, clubs, schools and offices are sources and destinations. Rain empties beaches and terraces and slows
drivers. Bus and tram load comes from the same figures.

### 4.3 Traffic

- **Trips:** origin, destination, route, and parking in a real space at the end.
- **Following:** Intelligent Driver Model, with driver types (local, tourist, hurried, taxi, delivery, drunk, scooter).
- **Lane change:** when the next turn needs it or the lane is slower, only if the gap behind is safe.
- **Junctions:** a car reserves its connector before entering; it never enters if the exit is full. Roundabouts give way
  to those inside. A deadlock over 15 s is broken by the longest waiter.
- **Reactions:** sirens (pull aside), wrecks (queue or pass), gunfire (flee or stop), pedestrians on crossings (stop).

States: `driving → approaching → waiting → crossing → driving → parking → parked`, plus `stopped`, `evading`, `crashed`.

### 4.4 Pedestrians

- **Who:** individuals and groups (family, friends, couple, tour, party, team) with a shared goal.
- **Day:** hotel or home, beach, lunch, shops, promenade, dinner, bars, club, home.
- **Movement:** pavement graph, crossings with the green man, personal space, groups keep together.
- **Scenes:** beach, terrace, club queue, football, basketball, street performer. One scene object directs its people, so a
  far scene costs almost nothing.
- **Witnesses:** someone who sees an offence may phone, after a delay, with a description that can be incomplete.

States: `idle → going → doing → waiting`, plus `reacting` (flee, hide, watch, phone) and `down`.

### 4.5 Police

- **Forces:** local police per town (Salou, Cambrils, Vila-seca) with their limits, and Mossos across the map.
- **Knowledge:** police know only what an officer sees or a witness reports. A `knowledge` record per wanted player holds
  face, clothes, vehicle, plate, last place and time, fading over time.
- **Dispatcher:** incidents with type, place and priority; the car with the shortest drive time takes it.
- **States:** `patrol → respond → pursue → search → arrest → return`, plus `control` (night checkpoints) and `foot`.
- **Pursuit:** first car follows and reports, second cuts off, roadblock at 3 stars, officers leave the car when you do.
- **Search:** spreads along streets you could have reached since you were last seen.
- **Limits:** police speed capped below a sports car's; no unit appears within sight of a player.

### 4.6 Transit

Timetables are functions of the shared clock, so every player sees the same bus at the same stop without sending it.
A bus or tram near a player becomes a traffic entity with a fixed route and stops; far ones are only a schedule.
Taxis take a destination, drive it in real time and charge by distance.

### 4.7 Player, vehicles, damage, services

- **Input** produces commands (`move`, `look`, `enter`, `shoot`), from touch, keys or gamepad. The simulation sees only commands.
- **Controllers:** walk, road vehicle, boat, aircraft, passenger.
- **Damage:** point and speed of impact pick the part; stages scratched, dented, wrecked, smoking, burning.
- **Services:** ambulance, fire engine and tow truck are traffic entities with an incident.

### 4.8 Economy and law

Pure functions over the save: prices, wages, bills, rents, loans, fines, licence points, court. Every amount is in a data
file with its source noted where it claims to follow real law.

### 4.9 Weather

A function of the shared clock: cloud, rain, wind, wetness. The simulation reads it for demand and grip; the renderer for
sky, drops and wet surfaces.

### 4.10 WebAssembly

Done: `inBuilding` and `insideRoad` (`wasm/geo.c`). Later candidates, only where the meter shows a cost: route search,
neighbour grid, lane following for many vehicles. The JavaScript version stays as the reference the WASM is tested against.

## 5. Rendering

One HTML file, lit while playing. Nothing is baked offline and nothing is streamed (except the aerial images while
flying, as today).

- `world/geometry` builds meshes from map data, apart from the drawing code, so it can be tested in Node.
- Renderers only read simulation state.
- Geometry building moves to a background worker to remove stutter, if the meter shows it.

| Quality | Phone | Phone high | PC ultra |
|---|---|---|---|
| Moving-object shadows | simple | one shadow map | larger shadow map |
| Computed sky light and building shadows (today's `horneado.js`) | off | on if the meter allows | on |
| Wet reflections and screen effects | off | basic | full |
| Full detail distance | short | medium | long |

## 6. Multiplayer

| Data | How it is shared |
|---|---|
| Weather, timetables, night controls | computed from the clock, nothing sent |
| Players | position and state, 10 times a second |
| Police chasing a player | sent by that player's device |
| Damage and broken objects | events, with a time limit |
| Traffic and pedestrians | local to each device |

Every message carries `v` (version) and `tick`. Unknown fields are ignored; a newer major version is refused with a
notice to reload. With the public relay, players must be trusted: nothing stops cheating. An optional server running
`sim` in Node can later decide outcomes; the layering is what makes that possible.

## 7. Saved progress

Today: `localStorage` key `sv_juego`, `{v:1, d, e, g, l, f, p, u, a, c, q, t}` (money, energy, garage, look, police file,
points, debt, record, economy, position, time), plus a backup copy.

- The key stays. Each new version has a function `v(n) → v(n+1)`; old fields never change meaning.
- A sample save of every version is kept in the tests; all must load with nothing lost.
- A save that cannot be read is set aside, not overwritten.
- Export and import of the save as a file, so progress can move between web addresses.

## 8. Testing

| Level | Checks |
|---|---|
| Unit (Node) | following distance, junction conflicts, fines, prices, save upgrades, messages |
| Scenario (Node, seeded) | the table below |
| Invariants | no NaN, nothing inside buildings or under ground, counts within budget |
| Replay | seed and commands from a real session reproduce a bug |
| Browser | loads with no errors, six fixed screenshots, triangle and draw-call budgets |
| Device | your phone and PC: frame time and memory from the on-screen meter |

| Scenario | Passes when |
|---|---|
| Plaza Europa roundabout, 30 min, three densities | no overlap, no car stopped over 60 s without cause |
| Carrer de Barcelona at 13:00 and 01:00 | nobody crosses walls; groups stay within 6 m; more people at night near clubs |
| Theft seen and not seen | unseen brings no police; seen brings the right town's force |
| Ten chases from fixed starts | each ends in arrest or escape; no police car stuck over 10 s |
| Every bus line, one run | completes the route, within 60 s of timetable |
| Lamp post, window and car crash | break, are attended, and are cleared |
| Two clients, 5 minutes | both see the same control, chase and broken post |

## 9. Rules for changes

- Each system folder has a short README: what it owns, listens to and emits.
- A change ships only when unit, scenario and browser tests pass.
- Old code is removed only after its replacement passes the same scenarios.

## 10. What exists in code today

This section overrides the design above where they differ.

| Area | As built |
|---|---|
| Physics | Rapier. `src/fisica/`: car (`coche.js`), motorbike, boat, plane (`otros.js`), ragdoll (`muneco.js`), walking (`paso.js`), glue (`motor.js`) |
| Who is physical | the player's vehicle; AI cars, motorbikes, scooters and police cars within 45 m (8 bodies at most); knocked-down people (8 at most) |
| Walking | rule-based for the player and the 28 nearest people; the rest, sitting and swimming use animation clips |
| Ground | the drawn height (pavements, bridge decks from `data/puentes.json`), not a collider |
| Traffic and routes | `src/carril.js` (lane following, routes to destinations), `src/world/rutas.js` |
| Police | interception by velocity, split search, PIT at three stars (`src/tacticas.js`); status line (`src/pesquisa.js`) |
| Saves and money | `src/partida.js`; format version 1 unchanged |
| Multiplayer | messages carry `pv`; newer versions are ignored with a reload notice (`src/protocolo.js`) |
| Page size | one HTML file, budget 28 MB |

| Pavements | `src/world/aceras.js`: a path per street side, joined round corners, with crossings where people wait for traffic |
| Drawing code | `src/world.js` with `src/mundo/` (materials, streets, chunk loading, shared helpers) |
| Gameplay data | `src/juego_datos.js` (shop, menus, drinks) |
| Chase tests | `tests/unit/persecucion.test.mjs` runs the real police module on the real map |

Not done from the design: splitting the gameplay logic in `juego.js` (it shares state across its functions), moving the
other systems into folders, and an authoritative server. Distant traffic has no physics on purpose (frame rate).
