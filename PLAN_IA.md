# Salou Vice: plan for the living city, destruction and economy

Status: approved; being built.

| Area | State |
|---|---|
| Road network, traffic, lights, roundabouts | Built. Trips are a rough heading, not full routes. No lane changes. Parking is at the kerb, not in marked spaces. |
| Pedestrians, beach, sport, street scenes | Built in simple form: destinations, terraces, queues, vendors, buskers. |
| Police, Mossos, laws, controls | Built. Several fine amounts are not yet checked against official texts. |
| Destruction, vehicle damage, fire and tow services | Built. Parts do not hang off cars; tyres do not burst. |
| Multiplayer | Controls, broken objects, damage and chasing patrols are shared. Traffic and people are local. No server authority. |
| No teleporting, homes, dealers, banks, jobs, bills | Built. Prices are game prices; business entries are not checked one by one. |
| Phone and PC tuning | Not measured on real devices. |

**Target:** the liveliness of a big open-world game, where every person is visibly doing something. It will not equal GTA 6, which runs on current consoles with a very large team; this runs in a web browser, with fewer and simpler people.

## File size and hosting

The game will be hosted on your server, so the file can grow past the earlier sizes.

- **Full version (your server):** all 368 aerial photo tiles, the sharper facade photos, more people and animations, and more sounds.
- **Loaded in stages:** still one HTML file; heavy parts are unpacked only when needed, to keep memory low.
- **Device limit:** a larger file does not make a phone faster. Memory and graphics still cap how much is on screen, and the first download takes longer.
- **Link in this chat:** capped at 16 MB, so it stays a reduced preview.

## Target devices

The game is aimed at modern smartphones and PCs. The S9 stays supported on a reduced setting. The figures below are targets to be tested, not measurements.

| | PC | Modern phone | S9 (reduced) |
|---|---|---|---|
| People on screen | up to 300 | up to 120 | up to 40 |
| Vehicles | up to 120 | up to 50 | up to 20 |
| AI time per frame | 6 ms | 4 ms | 3 ms |
| Damaged cars with bent bodywork | 30 | 12 | 6 |
| Loose debris pieces | 200 | 80 | 30 |
| Goal frame rate | 60 | 45-60 | 30 |

- The setting is chosen automatically and can be changed in the menu.
- PC gets mouse look, keyboard and gamepad controls, plus longer view distance and better shadows and reflections.
- Higher counts need cheaper drawing of distant people and cars; that is part of step 1.

## 1. What the game does today

**Traffic** (`src/sim.js`)
- Cars appear 110-300 m away, drive to no destination and vanish past 380 m.
- At each junction they pick a random exit.
- They brake only for something directly ahead going roughly the same way. Crossing traffic is ignored, so cars drive through each other at junctions.
- No traffic lights, give-way, roundabout rules, crossings, lane changes or parking.
- A car blocked for 9 s is deleted.

**Pedestrians** (`src/sim.js`)
- They walk random streets at a fixed offset from the centre line.
- They have no destination, groups or crossing behaviour, and walk through each other.
- They do not react to gunfire, speeding cars or police.

**Police** (`src/persecucion.js`)
- 12 persistent cars in 8 zones, night controls, face and vehicle memory.
- Police learn your position the instant you commit a crime, even with nobody around.
- Cars only: no officers on foot.
- The search is random within 160 m of where you were last seen.
- Far-away cars follow their route without collisions.

**Multiplayer:** each phone runs its own traffic, pedestrians and police. Two players in the same street see different ones.

**Already built, not yet committed or in your link**
- Controls only from 22:00 to 06:00, random place and timing. Tested: none in 6 minutes of day, controls appeared at night.
- People and cars vary by hour and nearness to clubs (x2 people in the party zone at 01:30, x0.35 elsewhere). Tested.
- Club queues: **not working**. The test got 0 people, because at most doors the queue spot falls inside the building.
- Carles Buïgas paving, lamps and benches from 2025 photos. Built, not yet reviewed by eye.

## 2. Shared foundation (built first)

All three systems need the same things.

| Piece | Content | Source in the map |
|---|---|---|
| Lane graph | Lanes, direction, speed limit, turn links at each junction | 37,360 road segments, 8,432 one-way |
| Junction rules | Signal, roundabout, priority road, or give way to the right | 177 traffic-light points; roundabouts from their shape |
| Crossings | Where people cross and cars stop | 2,495 crossing points |
| Pavement graph | Walkable lines and where they join | Streets, plazas, paths |
| Places | Homes, hotels, bars, clubs, beaches, shops, stops, parking | Data already in the game |
| Neighbour grid | "Who is near me" without checking everyone | New |

**Three levels of detail**
- Near (under 80 m): full behaviour, decisions 10 times a second.
- Middle (80-250 m): follows lane or path, obeys lights, simple spacing, 2 times a second.
- Far: only a count per zone, except police, which always exist.

**Memory on your S9:** extra detail is loaded near you and released behind you.

**Budget:** AI time per frame as in the device table. If it goes over, the middle and far levels shrink first.

## 3. Traffic

**Driving model**
- Smooth car-following (the Intelligent Driver Model): each driver has a desired speed, time gap, acceleration and comfortable braking.
- Curves and crossings lower the desired speed.

**Driver types**

| Type | Behaviour |
|---|---|
| Local | At the limit, knows the shortcuts |
| Tourist | Slower, brakes late for turns, stops to look for the hotel |
| Hurried | Short gap, accelerates on amber |
| Taxi | Circuits between ranks, hotels and clubs |
| Delivery | Double parks with hazards |
| Drunk (rare, 01:00-06:00) | Weaves, late braking; what night controls are looking for |

**Electric scooters** (traffic with their own rules)
- Ride on streets and bike lanes, hug the right edge, about 25 km/h at most.
- Riders: commuters, tourists on rentals, delivery riders, night-time party-goers.
- Most obey lights and crossings; some ride on pavements or the promenade, carry a second person, or ride drunk at night.
- Pedestrians move aside or complain; cars overtake them leaving room.
- They park upright at the pavement edge, and riders get off and walk in crowded places.

**Junctions**
- Lights run fixed cycles with amber and all-red.
- Roundabouts: give way to whoever is inside.
- Each car reserves its path through the junction before entering, so two cars never overlap.
- A car does not enter if the exit is full. A deadlock over 15 s is broken by the longest waiter.

**Trips:** each car has an origin and destination (hotel to beach, motorway to Salou, club to home), and parks in a real space on arrival.

**Reactions:** stop at crossings, horn when blocked, overtake a stopped car if the other lane is clear, pull aside for sirens, flee or stop on gunfire, crash and put hazards on.

**Demand by hour** (multiplies the graphics setting's limit)

| 00 | 01-05 | 05-07 | 07-10 | 10-18 | 18-22 | 22-24 |
|---|---|---|---|---|---|---|
| 0.5 | 0.22 | 0.45 | 1.2 | 1.0 | 1.2 | 0.75 |

Around clubs, at least 1.1 from 23:00 to 04:00, with taxis at closing time.

## 4. Pedestrians

**Types** (by activity and age, with appearance mixed freely): family, group of friends, couple, older walker, runner, beach-goer, party-goer, worker, street performer.

**Daily routine:** hotel or home, beach, lunch, shops, promenade, dinner, bars, club, home. Each person has a current goal and the route to it.

**Movement**
- Walk the pavement graph and cross at crossings, waiting for the green man.
- Keep personal space and pass each other.
- Groups of 2-5 keep together at the slowest member's pace.
- Sit on benches and terraces, wait at bus stops.

**Party zone**
- Queues at club doors, moved to the pavement side of the real door, with a bouncer letting people in one by one.
- Smokers outside, groups moving between bars.
- From 03:00, some walk unsteadily; at closing time everyone spills out and looks for taxis.

**Groups that behave as groups**
- Each group has a kind (family, friends, couple, tour, stag or hen party, team) and a shared plan.
- Members walk side by side and close up in narrow places, wait for stragglers, stop to look at a shop or take a photo.
- They stand in circles talking, split up and meet again, and react together.

**Beach life** (08:00-20:00, busiest at midday in the same hour table)
- Towels, parasols and loungers laid out by group, filling from the water line back.
- Sunbathing, swimming and splashing near the shore, walking the water's edge.
- Beach volleyball, paddle ball, children building sandcastles.
- Lifeguard towers with a lifeguard, ice-cream and drink sellers, beach bar terraces.
- People pack up in the evening; at night only walkers and small groups remain.

**Sport**
- **Courts:** the map already marks sports courts with goals or hoops. Football and basketball games run on them.
- **Football:** teams of 3 to 7, a real ball that rolls and bounces, passing, shooting, goals, throw-ins, and a goalkeeper on the larger courts.
- **Basketball:** 1 against 1 up to 3 against 3, dribbling, passing, shots that can miss, rebounds.
- **Street:** kids kick a ball or play around a single hoop in quiet squares and dead ends, never on main roads. They stop for cars.
- **You can join:** walk up and ask, then pass and shoot with two buttons. A ball that leaves the court can be kicked back.
- Onlookers sit and watch; games start after school and at weekends and end after dark unless lit.

**Small moments** that make it feel alive: eating at terraces with waiters serving, dog walkers, people on phones, buskers with a small crowd, shop staff putting out displays, street cleaners, delivery unloading, taking selfies at monuments, arguments, greetings between locals.

**How it stays affordable:** an activity (a match, a beach group, a terrace) is one "scene" that directs its people. Far scenes freeze; middle ones only play simple loops.

**Reactions**

| Event | Response |
|---|---|
| Car coming at them | Jump back, shout |
| Gunfire | Run away, hide, some freeze |
| Fight or crime | Some watch or film, one phones 112 after 10-40 s |
| Someone hurt | Gather round until the ambulance |
| Police running | Step aside |

## 5. Police

### Forces and who does what

| Force | Where | Handles in the game |
|---|---|---|
| Policia Local de Salou | Salou and Cap Salou | Town traffic, parking, night controls, by-laws, beach and promenade, first response |
| Policia Local de Cambrils | Cambrils, including Vilafortuny | The same, in its town |
| Policia Local de Vila-seca | La Pineda and Vila-seca | The same, in its town |
| Mossos d'Esquadra | Whole map | Crimes, serious pursuits, interurban roads and motorways, road controls, investigation, public order |

- Each local force has its own station, cars, radio and beats, and stops at its town limit. In a pursuit it hands over to the next town or the Mossos.
- The Mossos have their own cars on top of the 12 local ones, with their station for Salou and Vila-seca on Carrer Salvador Espriu.
- A 112 call goes to the right force by place and seriousness; for serious incidents both attend.
- A traffic fine comes from whoever stops you. An arrest for a crime ends at the Mossos station.
- Liveries tell the forces apart, without official crests.

### Laws used
The game follows Spanish law, Catalan police powers and each town's by-laws. Each rule is confirmed in the official text (BOE, DGT, town hall) before it is built.

| Rule | Value | State of checking |
|---|---|---|
| Alcohol limit, general | 0.25 mg/l of breath | Found in secondary sources |
| Alcohol limit, new and professional drivers | 0.15 mg/l | Found in secondary sources |
| Fine over 0.25 up to 0.50 mg/l | 500 € and 4 points | Sources report the DGT table |
| Fine over 0.50 mg/l | 1,000 € and 6 points | Same |
| Criminal drink-driving | Court case, not a fine | Threshold to be read in the Penal Code |
| Drinking in the street, Salou | 100 €, by the 2018 civic by-law | Found; current text to be read |
| Electric scooters | Insurance and registration from 2026 | Secondary sources; fines to be confirmed |
| Speed limits, phone, seatbelt, helmet, red lights | Fines and points | To be read |
| Cambrils and Vila-seca by-laws | Their own amounts | To be read |

**Consequences in the game:** a points licence saved with your game, fines with an early-payment discount, towed or immobilised vehicles, suspension, court for crimes, and a record that closes some jobs. Driving without a licence or insurance has its own penalty.

**Central dispatcher**
- Every incident has a type, place, time, priority and description.
- It sends the car with the shortest drive time, not the shortest straight line.
- Radio delay of a few seconds. A second incident waits or pulls a car from the next zone.

**Police only know what someone saw**
- An officer seeing it: immediate.
- A witness phoning: delayed, with a description that may be incomplete (clothes, vehicle, direction).
- Nobody there: nothing happens.

**Units**
- Patrol cars with a planned beat in their zone: main streets more often, schools by day, party zone by night.
- Foot patrols on Carles Buïgas and Passeig Jaume I at night.
- Night controls (built): Karting, Plaza Europa or a motorway exit, adding breath tests and queues of cars.

**Pursuit, step by step**
1. Respond with lights to the reported place.
2. Visual contact: follow and radio your position and direction.
3. A second car drives to cut you off on your likely route.
4. At 3 stars, a roadblock ahead.
5. If you stop or are on foot, officers get out and chase.
6. Arrest needs an officer next to you for 3 s; then police station and fine.

**Electric scooters and police:** officers can stop riders for riding on pavements, carrying a passenger or riding drunk, including you. Night controls check scooters too. A scooter can slip into alleys and parks where patrol cars cannot, so foot officers or a second car cover the exits.

**Search:** spreads along the streets you could have reached given your last direction and the time passed. Officers check side streets and, if they identified you, your home.

**Memory:** face, clothes, vehicle and plate, fading over time. Changing clothes or vehicle helps.

| Stars | Cause | Response |
|---|---|---|
| 1 | Speeding, skipped control | 1 car, stops and fines you |
| 2 | Hitting someone, stealing a car | 2-3 cars, pursuit and cut-off |
| 3 | Shooting, stealing a patrol car | 5 cars, roadblock, foot officers |

## 6. Destruction

**Today:** nothing breaks. Cars bounce off buildings and street objects, and only the player has health.

### Street and environment

| Object | When hit |
|---|---|
| Lamp post, sign, traffic light | Bends or falls; a fallen traffic light turns its junction into give-way |
| Bin, bollard, bench, planter, terrace chair | Knocked away, tumbles, settles |
| Fence, hedge, kiosk, shop display | Breaks into a few pieces |
| Small tree, palm | Snaps at speed; large trunks stop the car |
| Hydrant or fountain | Water jet |
| Shop window, door glass | Cracks, then shatters; alarm sounds |
| Walls and buildings | Scrapes, bullet marks and soot; they do not collapse |

- Street objects are drawn in groups, so a broken one is hidden in its group and replaced by a falling copy.
- Loose pieces are limited by device; the oldest disappear first.
- Broken things stay broken when you come back, and are repaired after 10 minutes once nobody is looking.

### Vehicles

| Stage | What you see | Effect |
|---|---|---|
| Scratched | Paint marks | None |
| Dented | Bodywork pushed in where it was hit, broken lights | Slightly slower |
| Wrecked | Bumper, doors or bonnet hanging or off, cracked glass | Pulls to one side, lower top speed |
| Smoking | Engine smoke | Weak engine |
| Burning | Flames, then explosion after a few seconds | Burnt shell, hurts anyone close |

- Electric scooters break in their own way: bent handlebar, lost wheel, snapped stem, smoking battery that can catch fire. The rider falls and may be hurt, and a fallen scooter stays on the ground as an obstacle.
- Damage depends on impact speed and point of impact. Gunfire also counts and can burst tyres.
- Applies to your car, traffic, parked cars and police. Motorbikes and scooters throw the rider.
- Only the damaged cars nearest to you get their own bodywork; the rest look scratched. The number depends on the device.
- Your garage cars keep their damage in your saved game until you pay at a repair shop.

### How the AI reacts
- **Traffic:** brakes, goes round the wreck, or queues behind it.
- **Pedestrians:** run from fire, gather at crashes, phone 112.
- **Police:** damage is a crime only if seen or reported; a damaged patrol car performs worse.
- **Services:** ambulance for injured people, fire engine for fires, tow truck to clear wrecks.

## 7. Free-roam world and economy

### No teleporting
Today you can jump across the map from the start menu, the big map and "go home". All of that goes.
- The game resumes exactly where you left it; the starting place is chosen only once.
- The map only sets a GPS route. You get there on foot, by your own vehicle, or by taxi, bus or tram, riding the whole way and paying the fare.
- Arrest and injury move you in a police car or ambulance, with time passing and a bill (recommended; see decisions).
- If you get stuck, you are moved a few metres, never further.

### Real places
The map data holds real businesses with their positions. Each one is checked before it is used, because some entries are old or wrong.

| Kind | In the data | Use |
|---|---|---|
| Estate agencies | 255 | Rent, buy and sell homes; agency work |
| Car dealers, new and used | 35 | Buy, sell and part-exchange |
| Motorcycle dealers | 5 | Motorbikes and scooters |
| Boat dealers | 3 | Boats and jet skis |
| Repair and body shops | 80+ | Repairs after damage |
| Banks / petrol stations | 27 / 18 | Accounts and loans / fuel |

You walk in during opening hours and deal at a desk. Business names are real; their offers, prices and staff in the game are invented, and no real listing or resident is shown. Vehicles stay unbranded.

### Costs
Prices are based on published local figures, gathered with their sources before this step, and scaled to game time.
- **Home:** rent with a deposit, or buy with a down payment, taxes, fees and a mortgage. Then community fees, property tax and utilities.
- **Vehicle:** purchase, insurance, fuel or charging, inspection, parking, repairs, fines.
- **Living:** food, drink, clothes, club entry, transport.
- **If you cannot pay:** reminders, then surcharges, cut-off, repossession or eviction. There is always a way back through work.

### Opportunities
- **Start:** little money and a rented room.
- **Jobs** with shifts and pay: delivery, waiter, taxi, bar, lifeguard, mechanic, club staff, estate agent. Better ones need experience or a licence.
- **Licences:** driving, taxi, boat, pilot, paid and studied for.
- **Growth:** buy a home and rent it out, run a delivery or rental fleet, take over a bar. Seasons change demand: summer pays more and rents rise.
- **Risk:** illegal shortcuts pay quickly and bring the police, fines and a record that closes some jobs.

The bills only run while you play. Money, homes, vehicles, jobs and position are part of your saved game.

## 8. Multiplayer

**If your server can run a program** (Node.js), it can do more than store the file: it runs police, controls, destruction and main traffic for everyone, so all players see the same city. Phones keep nearby pedestrians to themselves. This is then the recommended option, and needs the server's specifications to size it.

**If it only serves files**, the recommendation is:
- **Police shared:** the wanted player's phone runs the chase and sends the responding cars' positions, so others see it.
- **Controls shared:** place and time derived from the date and game hour, so everyone finds the same control.
- **Destruction shared:** broken objects and vehicle damage near players are sent as short events.
- **Traffic and pedestrians local:** sharing them would cost too much mobile data.

The room's message limits need measuring before this is final.

## 9. Order of work and how each step is checked

| Step | Content | Passes when |
|---|---|---|
| 1 | Lane graph, junctions, crossings, neighbour grid | Every road segment has lanes and links; debug view matches the map |
| 2 | Traffic driving and junctions | 10 simulated minutes: no overlapping cars, no jam over 60 s |
| 3 | Lights, roundabouts, trips, parking | No normal driver runs a red light; scooters stay right and break rules only when their type says so |
| 4 | Pedestrian routes, crossings, groups | Nobody walks into buildings or the road outside crossings |
| 5 | Party zone, routines, reactions | Queues visible at every club at 01:00 |
| 5b | Groups, beach life, terraces | Beach full at 13:00, empty at night; groups stay together |
| 5c | Football and basketball, playable | A match runs 5 minutes without the ball getting lost; you can score |
| 6 | Town forces and Mossos, laws, dispatcher, witnesses, search | A crime with no witness brings no police; the right force attends in each town |
| 7 | Foot officers, cut-offs, roadblocks, arrest | Scripted chases end in escape or arrest, never a stuck car |
| 8 | Breakable street objects and glass | Hitting each object type breaks it and it stays broken on return |
| 9 | Vehicle damage, fire, repair shop | Damage matches the side that was hit; saved for garage cars |
| 10 | Fire engine, ambulance, tow truck | A wreck is attended and cleared |
| 11 | Multiplayer police, controls and destruction | Two browsers see the same control, chase and broken post |
| 12 | Remove teleporting, saved position, working taxi and public transport | No jump is possible from menus or map |
| 13 | Agencies, homes, dealerships, banks at checked real places | Every door is on the right street; buying and selling work |
| 14 | Costs, jobs, licences, businesses | A simulated month balances: a basic job covers basic life |
| 15 | Phone tuning | AI within budget |

Each step ends with screenshots and an updated link.

**Limit on checking:** I can only test in a desktop browser on this server. Frame rate and feel on a real S9 need you to try it.

## 10. Decisions for you

1. Police only react to what is seen or reported (recommended), or keep knowing instantly?
2. Shared police and controls in multiplayer (recommended), or everything local?
3. Order as above (traffic first), or destruction or police first?
4. Buildings only take surface damage (recommended), or should some small structures be able to fall completely?
5. Arrest and hospital transfers as the only trips you do not make yourself (recommended)?
6. Homes and businesses: each player has their own market (recommended), or one shared market where a sold home is gone for everyone, which needs your server?
