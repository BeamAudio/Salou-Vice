# Salou Vice: detailed realism plan

## 0. Rules for the whole project
- "Real" means built from a photo or open data of that exact thing. Everything else is labelled an original design.
- Target accuracy: position and footprint about 1 m, height about 0.5 m where LiDAR covers it. Millimetres are not possible.
- Photos are reference only. No third-party picture is copied into the game.
- No crests, car-maker badges or commercial brands on vehicles. Club names and their sign styles identify the venue.
- One HTML file, playable on a phone.

## 1. Where references come from
| Source | Use | State |
|---|---|---|
| IGN aerial photo, ICGC LiDAR, Catastro-derived footprints | ground, roofs, heights | in use |
| Overture / OpenStreetMap data | streets, places, furniture | in use |
| Wikimedia Commons via Wikidata | monuments, churches, towers, plazas | rate-limited, a few at a time |
| Venue and listing websites | clubs, restaurants | patchy |
| Mapillary (your token) | street level, facade textures (CC BY-SA 4.0) | 31,718 pictures; main avenues well covered |
| Panoramax, KartaView | street level | almost nothing near what was checked |
| **Your screenshots from Google Maps / Street View / Bing** | facades, streets, plazas | **the best option; see section 9** |

I will not collect from Google or Bing with a script: their terms forbid automated access. Screenshots you send are fine as reference.

## 2. Police and emergency
| # | Item | Detail | Done when |
|---|---|---|---|
| 2.1 | Station fronts (Salou, Cambrils, Vila-seca) | facade, doors, windows, sign, flags, parking bays. Needs photos; today: door and sign on the mapped building | matches photo from the pavement |
| 2.2 | Officers | dark blue uniform, hi-vis yellow vest, cap, duty belt; 2 at each station, pairs on foot in centres and promenades | visible day and night, react to crimes |
| 2.3 | Patrol cars | done: livery, blue lights. To add: rear and front lettering check, grille strobes, interior cage, town variants from photos | |
| 2.4 | Traffic patrols | 1-2 cars per town driving the real streets, obeying lights, joining a chase | |
| 2.5 | Police motorbikes | existing moto with panniers, screen, blue lights, livery | |
| 2.6 | Mossos d'Esquadra | dark blue and white cars for highway and 2-3 star chases | |
| 2.7 | Chase behaviour | search area, roadblock at 3 stars, lose them by breaking sight line | |
| 2.8 | Health centres (CAP Salou, CAP Cambrils, La Pineda) | facade, entrance canopy, sign, ambulance bay, interior waiting room to wake up in | |
| 2.9 | Ambulances | white and yellow SEM style; arrives when you are knocked down | |
| 2.10 | Multiplayer | other players see police liveries correctly (today a taken patrol car looks plain to others) | tested with two browsers |

## 3. Monuments, churches, towers
Photo already downloaded and viewed (5): Torre Nova (stone bastion and timber walkway), Torre del Mas del Bisbe (square tower with machicolations), Castell dels Arcs (wall remains), Santa Maria de Vilafortuny (white chapel, bell gable, arched porch, brick patio), Cambrils station.

Already hand-built earlier (not re-checked here): Monument a Jaume I, Monument al Pescador, Far de Salou, Torre Vella, Torre del Port, Santa Maria de Cambrils, Castell de Vilafortuny and others (34 landmarks).

| Town | To build, photo listed on Wikimedia but not yet seen |
|---|---|
| Salou | La Puntaire, Font dels Caragols, Ball de Bastons, La Dansa de les Gràcies (all along the old-town promenade) |
| Cambrils | Dones remendadores, En el Pla de les Serenes, Nen pescador, Cardenal Vidal i Barraquer, Gimbernat, Portal del Carrer Major, Torre de la Presó, town walls |
| La Pineda | Marca d'Aigua sculpture group, beach machine-gun bunker |
| Vila-seca edge | Torre d'en Dolça |

Per piece: measure footprint on the aerial photo, height from LiDAR, model stone/bronze shapes, plinth, plaque, night lighting, collision.

## 4. Plazas and promenades
| Town | Order | Named plazas in the data |
|---|---|---|
| Salou | 1 Bonet, 2 Catalunya, 3 Província, then Jaume I, Segregació, Europa, Carrilet, Sardana | 16 |
| Cambrils | 1 Plaça de la Vila, 2 l'Ajuntament, 3 Sant Pere church square, then Catalunya, Constitució | about 20 (some listed twice) |
| La Pineda | Mare Nostrum, Unió Europea, Cançó Catalana, Juli Garreta, Císter, Baló | 6 |
| Vilafortuny | Plaça de la Rosaleda, castle surroundings, chapel patio | 1 |
| Cap Salou | none named; viewpoints and coves instead | 0 |

Per plaza: paving pattern and colour, level changes and steps, kerbs, benches (type), planters, fountain with water, lamps (type), bins, bollards, railings, kiosks, terraces, trees by species.

Promenades: Passeig de Jaume I and Passeig Miramar (palms, mosaic, illuminated fountain), Cambrils port front (boats, nets, restaurant terraces), Passeig de Pau Casals in La Pineda.

## 5. Streets
| Wave | Streets |
|---|---|
| A | Carles Buïgas, Passeig de Jaume I, Carrer de Barcelona, Via Roma, Plaça Bonet surroundings |
| B | Cambrils: port front, Passeig Marítim, Rambla de Jaume I, Carrer Major and old town |
| C | La Pineda: Passeig de Pau Casals, Raval de la Mar, Amadeus Vives |
| D | Salou: Pere Molas, Joan Fuster, Pau Casals, 30 d'Octubre, Miramar |
| E | Vilafortuny: Av. de la Diputació, Av. de Vilafortuny. Cap Salou: Av. del Cap de Salou, Carretera del Far, cove roads |
| F | All other named streets: better automatic facades by area (old town, apartment blocks, villas, industrial) |

The data has about 920 named street-and-town entries, so only waves A to E can be hand-checked.

Per street, both sides, building by building: number of floors, facade colour and material, window and balcony type, awnings, shutters, shop type and sign, doorway, then pavement width, parking, crossings, signs, lamps, terraces, trees.

Done when: street-level screenshots every 25 m look like the reference from the same spot.

## 6. Nightlife and food
- Clubs from photos: Tropical, Flash Back, Kiss, Enjoy, Masia Catalana, Nikita, Lotus.
- Still my designs: La Cage (interior photo and logo found, no front), Medusa, Koko, 555, Pk2, Offidown, El Cielo.
- Restaurants: the 30 to 40 best-known fronts and terraces (from your list or screenshots); the rest keep their current fronts.

## 7. Life in the streets
Crowds by hour and season; terraces with seated people; queues at clubs; fishing boats leaving Cambrils; bins lorry and street cleaning in the morning; beach furniture and lifeguard towers by day.

## 8. Technical work
- **Size:** the artifact is at its 16 MiB limit. New detail pushes out aerial ground photos. For your own website I can build a larger single file with all 368 tiles; it will load slower on phones.
- **Speed:** detail appears only near you, simpler shapes far away, shared textures. Each wave gets a frame-rate check.
- **Still open:** terrain relief, lighting and reflections, sound test, two-player online test, first test on a real phone.

## 9. What I need from you (the thing that changes the result most)
Screenshots from Street View, or your own photos or walking video.
1. Stand on the opposite pavement, facing the building straight on.
2. For a street: one shot every 20-30 m, looking at each side.
3. For a plaza: one from each corner, plus close-ups of paving, bench, lamp, fountain.
4. Put the street name or the Maps pin in the file name.

Most useful first batch: the seven remaining clubs, the three police stations, Plaça Bonet, and Carles Buïgas.

## 10. Order of work
1. Police and emergency (2.2-2.9): needs no new photos.
2. Monuments, as photos arrive.
3. Wave A streets and Salou plazas, with your screenshots.
4. Cambrils (wave B and its plazas).
5. La Pineda, Vilafortuny, Cap Salou.
6. Finish: terrain, lighting, phone test.

After each step: build, day and night screenshots for you to compare, updated artifact.

## 11. Photo facades (started)
1. Pull Mapillary pictures with their labels (building, sky, trees, people).
2. Adjust each picture's position until it matches the LiDAR buildings (4-6 m corrections in the first two tests).
3. Square up each front, cut out trees and people using the labels, fill gaps from other pictures or repeated bays.
4. Place on the building, screenshot, compare.
First done: the long block by the park on Carles Buïgas (one clean bay, repeated).
Coverage of streets within 14 m of a picture: Cambrils 19%, Salou 16%, Cap Salou 8%, Vilafortuny 7%, La Pineda 1%.
Correlator (tools/fotos/correlar.py), full run: 15,521 pictures in 24 min; 349 walls had 45% or more real pixels;
326 packed, reviewed by eye, **104 approved** and in the game. Typical disagreement between two pictures of one wall: about 2 m.
So fronts are real but positions of windows are not exact. Better needs new, sharp, front-facing pictures.
Gaussian splatting: not for the map (needs a GPU to train, very large files). Possible later as a test of one spot from a dedicated video.
