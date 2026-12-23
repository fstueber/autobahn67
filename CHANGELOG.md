# Changelog

## 0.4.97 – Shared adaptive crowd rendering
- Three quality-dependent instancing tiers, stable visual IDs, bounded batches
  and crowd history, preserved parked-game saves and previous save formats.

## 0.4.96 – Individual and spatial crowd sound
- Original spatial footstep, rolling luggage and indistinct voice textures.
  Optional local German browser voices with profile-specific rate and pitch.

## 0.4.95 – Seasonal wardrobes
- Coats, scarves and umbrellas respond to cold, rain and shelter. Umbrella
  grip/tilt and wheeled luggage handle follow the articulated hands.

## 0.4.94 – Local social life
- Local speaking/listening pairs, idle phone use and bags. Original clothing
  accessories; visual passenger door/aisle transitions.

## 0.4.93 – Occupied vehicle interiors
- Stable bus rider seats, seating transition following real bus geometry,
  articulated and double-deck passenger areas and deterministic rail/air/ferry
  ambient passengers corresponding to existing vehicle seats.

## 0.4.92 – Expressions and head motion
- Deterministic blinking, gaze, subtle mouth movement and conversational gestures.

## 0.4.91 – Articulated gait
- Distance-driven walking, running and sloped/boarding gaits, joint IK,
  eased turn and seated transitions, hand posing.

## 0.4.90 – Character diversity
- Deterministic different height, build, age, complexions, eye/hair colors,
  hairstyles and mixed casual, formal, sports and outerwear profiles.

## 0.4.89 – Detailed heads and materials
- Sculpted facial shapes, eyelids, eyes, ears, brow, hair and original
  procedural PBR detail maps, optional glasses and facial hair.

## 0.4.88 – Smooth anatomical bodies
- Replace the old simple pooled figures with smooth original cross-section
  geometry and a hierarchical segmented human rig.

## 0.4.87 – Seamless journey persistence
- Manual rail service snapshots, route phases, ferry deck and ramp state, bus progress and backwards-readable saves. Passenger view follows the heading of the vehicle.

## 0.4.86 – Seasonal weather
- Fog, snow, winter/autumn appearance, reduced traction, lightning and synthesized thunder.

## 0.4.85 – Drive-on ferry
- Assisted ramps under accelerator control, bounded steerable deck, berth locking, moving water.

## 0.4.84 – Airport operations
- Second gate and runway, staged aircraft speeds and attitude, apron service vehicles.

## 0.4.83 – Living station hall
- Walkable local shop routes, luggage and ticket machine.

## 0.4.82 – Regional station pointwork
- Selectable platform routes, scoped interlocking, switch blades and departure boards; independent express bypass.

## 0.4.81 – Local pedestrian journeys
- Continuous neighbourhood paths, destination pauses and carried bags.

## 0.4.80 – Vehicle presentation
- Rotating alloy wheel faces, body pitch, grille details and digital cockpit instruments.

## 0.4.79 – Demand-aware intersections
- Outer signal-cycle queue planning and progressive lane merges.

## 0.4.78 – Architectural details
- Procedural shopfronts, awnings, balconies, parapets and planted rooftop terraces.

## 0.4.77 – Saved journeys
- Validated versioned local save slot, resume vehicle/walking/scheduled network rides, fuel, condition, distance, map destination, airport pass, receipts and ferry/taxi state. Safe stationary recovery for unsupported transient rides.

## 0.4.76 – Daily city life
- Local commuters follow time-dependent work, home and leisure schedules; crowd density and pace change with the clock.

## 0.4.75 – Travel map and GPS
- Pannable/zoomable regional map, city grid, motorway, nearby traffic snapshot and destination selection with relative bearing and distance.

## 0.4.74 – On-demand destination taxi
- Request a vehicle at a taxi stand, choose a destination, wait for pickup and ride to the selected stop.

## 0.4.73 – Vehicle ferry
- Marked dock lane, animated loading ramp, assisted embarkation, low-speed deck lane driving while docked, vehicle transport and unloading at the opposite dock.

## 0.4.72 – Airport journey
- Walkable check-in, baggage drop, security and gate stages; validate a boarding pass. Retain the existing gate quick start.

## 0.4.71 – Main station arcade
- Eight shops/counters, a food court, signs and virtual purchase receipts.

## 0.4.70 – Regional passing services
- Independent express track and train, scheduled pass at the regional station, occupancy-driven signals/locked pointwork. No arbitrary shared-track dispatch.

## 0.4.69 – Boulevard traffic
- Coordinated outer-intersection phase offsets, right-turn lane approaches and shared signal rules.

## 0.4.68 – Original scenery detail
- Multi-lobed deciduous crowns, more detailed conifers and subtler road-surface grain.

## 0.4.67 – Weather, atmosphere and graphics presets

- Add Ultra alongside Automatic, Low, Medium and High. High/Ultra enable bounded, camera-following directional shadow maps; low reduces crowd detail and automatic resolution remains adaptive. Original procedural cloud motion, wet surface roughness and daylight-dependent environment reflection improve weather and lighting.
- Reuse the spatial traffic audio mixer in pedestrian and passenger modes. Add footsteps, aircraft/ferry ambience and roof/cabin-aware rain effects.

## 0.4.66 – Walkable buildings and levels

- Hotel ground floor plus two furnished upper storeys, physical stair openings, stair flights and lift transfers. Add accessible city parking deck and ramps. Use active vehicle footprints as walking obstacles.

## 0.4.65 – Regional railway and platform operation

- Add surveyed regional passing loops branching into an intermediate station platform, with the same tapered route used by the manual and timetable drivers, distinct bypass rails, switch motors, route-authority signal lights and live platform information. This is a fixed turnout path, not switchable dispatch or shared-track interlocking.

## 0.4.64 – People and passenger exchange

- Add diverse procedurally modelled and articulated pedestrians with gait, hair, skin variation, luggage and bounded pool size. Add local sidewalk walkers between junctions, and boarding/alighting phases approaching real side doors. Aircraft and ferries display a boarding gangway while their doors are open.

## 0.4.63 – Traffic realism

- Vary urban driver speeds and reaction headways, hold cars before occupied downstream junction exits and use a pedestrian-sized clearance for a walking player. Keep regional buses at the final stop until the player alights, and retain boarded city buses.

## 0.4.62 – Passenger interiors and driving view

- Add camera-local 3D cockpit trim, bus dash and handrails, train luggage racks, window tables, metro grab rails, cabin texture and interior lighting details. The existing compact operational dashboard remains available.

## 0.4.61 – Vehicle modelling

- Rounded car shell and paint, tinted reflective glazing, door handles, front plates and grilles, wheel materials; improved bus/train materials; swept original aircraft wings, cylindrical engines and rounded nose, curved ferry hull and railings.

## 0.4.60 – Building architecture

- Add height-related facade storey counts and distinct glass, stone, brick and residential treatments, windows with reflection gradients and night lighting, roof caps, mechanical roof units and balconies. Preserve building footprints and existing walking spaces.

## 0.4.59 – Road detail

- Add procedural aggregate/normal maps, paver and grass textures, storm-drain grates and city-wide streetlamp geometry while preserving road widths, crosswalks, markings and the established signal phases.

## 0.4.58 – Rendering and light

- Add PBR asphalt and paint, wet/dry roughness response, locally generated environment reflections and optional soft directional shadows. The simulation clock and physics remain independent of graphics quality.

## 0.4.57 – Regional open world

- Name the neighbouring city pairs Nordstadt/Hafenstadt and Südstadt/Waldstadt, and provide further procedurally repeated regional districts. Connect neighbouring regions via RE10/RE11, X50 coach and TW101 regional flights.
- Add on-foot start points, a nearby-stop guide, regional timetable tests and a shared passenger/driver configuration.

## 0.4.56 – Harbour and ferry

- Add a walkable western harbour terminal, quays, container storage, cranes and the F1 scheduled passenger ferry, with cabin/deck walking and open-door alighting.

## 0.4.55 – Regional airport

- Add airport terminals, gates, stands, runway markings, tower and hangars. TW101 flies between neighbouring regional airports with ascent, cruise and landing; passengers can walk or sit inside its cabin.

## 0.4.54 – Taxi and municipal traffic

- Add scheduled taxi connections from the main station through the city centre to airport or harbour, plus municipal and emergency-coloured traffic vehicles. Taxis are fixed-route shuttles, not on-demand dispatch.

## 0.4.53 – Crossing metro routes

- Add longitudinal U3/U4 underground lines, five stops each, illuminated tunnel shell, platforms, lifts and an underground transfer to the earlier east-west metro. Support passenger and manual train operation.

## 0.4.52 – Regional railway

- Add RE10/RE11 outer rail corridors, regional/intermediate stations, long scheduled passenger trains and supervised manual driving. Parallel routes use distinct terminal track assignments; physical turnouts are not yet simulated.

## 0.4.51 – Street tram

- Add street-level S3/S4 alongside the existing elevated tramways, with five stops per city, rails, overhead lines, shelters and manual operation. The new tram uses its own scheduled curb-running corridor.

## 0.4.50 – Walkable city interiors

- Replace solid mall and hotel ground-floor volumes with open entrances, lobbies, displays, counters, plazas and signs. Upper floors and commercial transactions are not simulated.

## 0.4.49 – Passenger network

- Permit boarding real scheduled regional buses in addition to the city buses, trains and urban rail services. Add bounded local aisle movement and seating for bus and urban rail passengers.

## 0.4.48 – Free first-person walking

- Add a continuous pedestrian world, selectable on-foot starts, safe exit from stopped secured vehicles, shared local collision geometry, city boundaries and garage/bridge floor checks. Retain the existing station walking and lift system.

## 0.4.47 – Metropolis

- Expand each city to a connected 14 × 13 street grid (around 2.3 km²), with high-rises, parks, shopping and hotel buildings. Preserve the existing station, overpass, parking and core bus network.
- Stream expanded urban geometry, local street traffic, pedestrian crossings and lighting. Add outer bus rings 401/402, each with 24 stops, plus scheduled AI buses and player-driving options. Add extra delivery vehicles, taxi-coloured cars and time-of-day traffic density.
- Extend the walking area to the entire city, including pedestrian transfers to public transport.

## 0.4.46 – Underground metro

- Add U1 and U2: five stops per city, underground tunnels, platforms, lighting, lift transfers, scheduled trains, boarding and manual rail operation.

## 0.4.45 – Elevated city rail

- Add five-stop T1 and T2 Stadtbahn lines on dedicated elevated tracks, accessible stations, scheduled shuttle vehicles and manual operation.

## 0.4.44 – Train operation

- Choose any of the six mainline trains; operate traction and braking, observe calculated signal authority, stop at platforms, exchange passengers and reverse at terminals. Track assignment is chosen before departure; no physical track switching.

## 0.4.43 – Station connections

- Add station shops, luggage, a taxi/bus transfer area, walk-through train gangways and seat controls, and boarding/alighting at AI bus stops. Shops are browse-only.

## 0.4.42 – TrafficWorld · Rail transfers

- Rename the game and npm package to TrafficWorld while preserving existing local-storage preferences.
- Connect all four platforms via an elevated pedestrian bridge and paired animated up/down escalators. Retain the five-level garage and hall lift.
- Run 78 m Regional, 94 m InterCity and 86 m CityExpress trains with illuminated interiors and platform-facing sliding doors.
- Enable door-proximity boarding, seated first-person travel and alighting at either station, without moving the parked car.
- Add scheduled passenger exchanges, live departure boards, original station chimes, rolling train audio and German announcements when an offline German voice is available.
- Extend continuous walking, timetable, boarding and passenger regression tests.

## 0.4.41 – Living railway stations

- Expand the rail corridor to six independent tracks and stagger six 78 m train services at 20-second arrival intervals per station, with 18-second stops.
- Extend the station roof over all tracks, correct platform geometry and remove furniture from train swept envelopes. Add numbered platform signs, safety markings and lighting.
- Render five-coach trains with distinct liveries, doors, windows and running gear using instanced geometry.
- Populate four platform areas at each station with 32 height-aware ambient passengers who stroll and wait according to the same train clock. Keep pedestrian rendering bounded and independent of bus passengers.
- Preserve the walkable main platform and five-level garage access. Island-platform access, train boarding and passenger transfers are not yet implemented.
- Add schedule, passenger movement and clearance regression tests. No new dependencies.

## 0.4.40 – Major city stations
- expand both city stations into four-track big-city terminals with broader halls, larger platform spans and more substantial rail structures
- lengthen the visible trains and run four independent through-services across the urban rail corridor
- update station signage, walking labels and rail rendering for the expanded Gleis 1–4 layout
- extend station tests to cover longer trains, four-track arrivals and preserved walkability from garage to main platform

## 0.4.39 – Station interiors

- Replace solid station volumes with open halls, glazing, ticket counters, seating, signs and a walkable elevated platform.
- Support leaving a stopped, secured car on every station garage deck, walking with floor-aware obstacle and head-clearance checks, and returning to the same car and level.
- Add B1–B5 lift selection at designated landings, a continuous B1 pedestrian ramp and a hall ramp to platform 1.
- Correct entrance slopes and excavations; separate alternating garage ramp wells from the flat decks, add retaining walls and matching rendered/physical rail geometry.
- Put the two shuttle trains on separate tracks, add station/track markers to navigation and show timetable-derived arrivals in the walking HUD.
- Add station walking, lift, clearance and geometry regressions. No new dependencies.

## 0.4.38 – City central stations
- add large paired city stations in Weststadt and Oststadt, linked by visible trains on an elevated east–west alignment
- add five-level underground station garages with drivable decks, access ramps and a pedestrian ramp into the station hall
- stream station geometry into city rendering, recovery logic, collision meshes and rain shelter detection
- show station garage routing hints and add dedicated geometry tests for the new city station module

## 0.4.37 – City mobility

- Add AI left turns with oncoming-traffic checks, continuous curved paths, indicators and junction reservations.
- Extend the outer right-turn lanes to urban junctions, add direction arrows and cover both lanes with the signal stop lines and red-light detection. AI continues to use the original approach lane.
- Start and end parking visits on the adjacent city streets. Select available upper-deck bays, check player/traffic clearance, and include ground-level parking traffic in city car/bus obstacle detection.
- Add experimental player-selectable 18 m articulated buses for lines 301 and 302 (115 passengers). Separate dynamic rear body, raycast axle, brakes, limited revolute joint, combined collision reporting, reset/rebase support and rear rendering. Physics and browser tests require installed dependencies and have not yet been executed.
- Keep existing bus terminals and bus lines unchanged; independent multi-line terminal platforms remain future work.

## 0.4.36 – City services

- Add a rigid double-decker option for player city lines 301 and 302, with a higher chassis, greater mass, adjusted steering and traction, a lower-deck driver view and capacity for 100 passengers.
- Move terminal platforms A and B into a separate paved bus terminal in each district. Connect the ring route to both platforms with smooth entry/exit curves and add a terminal hall and map connections.
- Introduce signal-controlled right turns for a subset of city cars, including lane reservations, turn signals, curved trajectories and a reduced turn speed.
- Populate the two city parking garages with parked cars on both floors and moving upper-deck visitors. Visitors climb the west ramp, park, wait, reverse out and descend the east ramp. Share poses with rendering and collision snapshots.
- Add geometry and simulation regressions, and browser coverage for the new player bus options. No new dependencies. Articulated buses, dedicated turn lanes and left turns remain open.

## 0.4.35 – Living City

- Widen the central urban avenues to four-lane mid-block sections, tapering to the existing two-lane junctions.
- Add one elevated road and one two-level parking garage per district, with shared mesh geometry, barriers, surface classification and recovery support.
- Add signal-controlled pedestrian crossings on inner streets, waiting/walking pedestrians, and player red-light detection.
- Add street lamps, illuminated windows, and two connected curbside bus terminal platforms per city ring.
- Preserve the existing city and regional bus vehicles; articulated and double-decker chassis remain future work.

## 0.4.34 – City bus network and player services

- Replace straight city shuttles with continuous right-hand ring routes, eight stops per district and up to two AI buses per line.
- Move stops out of junctions; add continuous turn geometry, signal and traffic interaction, stop markings and open shelters.
- Add live estimated arrival boards for nearby city stops and city stop markers on the navigation map.
- Select city line 301 or 302 at startup, drive manually, operate doors and serve the full ring. Recovery returns the city bus to its starting stop.
- Add unit, browser and physics regression cases; no new dependencies.

## 0.4.33 – City bus stops and boarding passengers

- Add city bus lines 301 and 302 on the bridge-nearest urban avenues in both city districts.
- Add visible city bus stops with bus-stop signs and simple shelters, plus waiting, boarding and alighting passengers.
- Integrate city buses into the shared traffic snapshots, collisions and rendering using the existing procedural bus models and pedestrian pool.
- Add deterministic city bus tests for stop placement, passenger exchange and traffic integration. No new dependencies.

## 0.4.32 – Drivable city districts

- Extend each transverse avenue to connected 4-by-3 urban street grids on both sides. Expand physical and rendered terrain, recovery areas and navigation together.
- Add 48 high-rise blocks per interchange, window facades, sidewalks and four overhead pedestrian skybridges; stream solid building and bridge-support collision geometry.
- Replace visual-only animated city cars with up to 40 fixed-step traffic vehicles integrated into existing rendering, collision, contact and weather systems.
- Add city traffic signals, stop lines, 50 km/h zones, red-light detection and shared phase logic. Batch urban models and traffic lights.
- Add city geometry and traffic unit tests, plus headless physics regressions for terrain and building walls. No new dependencies.

## 0.4.31 – Urban bridge corridors

- Extend both sides of the Autobahn overpass into long straight urban avenues instead of ending almost immediately outside the ramp junctions.
- Add dense city scenery around the bridge approaches, including high-rise blocks and secondary urban overpasses on both sides.
- Add animated ambient city traffic on the urban avenues to make the bridge approaches feel like busy city gateways.
- Expand deterministic interchange coverage for the longer straight crossroad footprint and updated scenery clearance bounds.

## 0.4.30 – Party tunnel and interchange refinement

- Remove both Autobahn boards next to the B5 party tunnel entrances.
- Preserve the tunnel's normal clearance on diagonal branches and union their geometry at exact edge intersections. Use horizontal collision triangles around terrain excavations instead of cuboids with internal vertical faces; extend the excavation through the portal transition.
- Continue the transverse road straight beyond both country-road junctions. Broad outer bends connect successive crossings without dead ends; update navigation, scenery clearance and recovery bounds.
- Add coordinated traffic lights at both motorway ramp junctions, with directional stop lines and AI yielding for forward cars and buses.
- Add the opposite-side exit corresponding to the distant forward entrance, with a 300 m auxiliary lane, a gradual connection to the western road, yield signs and matching guardrail openings.

## 0.4.29 – Scheduled AI bus traffic

- Add independently simulated AI lines 201 and 202, scheduled departures, passenger exchange and terminal retirement.
- Use existing road paths, weather-aware car-following, traffic signals, merge checks and bus-sized collision proxies.
- Reuse the procedural bus with animated doors, passengers and destination signs; show the next two active services on stop displays in both vehicle modes.
- Add deterministic timetable and fleet regression tests. No new dependencies.

## 0.4.28 – Regional bus and line 201

- Add a startup vehicle selector, shared bus chassis profile and bus-specific cockpit controls, camera and exterior mirror positions.
- Add two-direction village stops, marked stopping positions, passenger destinations, boarding and alighting, animated doors and a departure interlock.
- Add real player-service arrival displays, approximate schedule, session statistics, navigation symbols and synthesized bus sound cues.
- Keep the original car available and add simulation, browser and physics regression tests. No new dependencies.

## 0.4.27 – Continuous country roads and neon garage exits

- Continue the eastern Landstraße between successive interchanges; prevent hills and trees from intersecting the full road footprint.
- Connect both village garages on B5 to a common illuminated underground exit, a 300 m ascent, and a separate 300 m motorway acceleration lane.
- Share tunnel floor, retaining walls, roof, excavation, road classification, rain protection and guardrail geometry between rendering and physics.
- Add B5 signs, navigation indications and regression coverage. No new dependencies.

## 0.4.26 – Realistic diamond interchanges

- Replace the old ramps with four single-lane connectors, each with a 300 m acceleration/deceleration section including a 60 m taper.
- Separate the ramp junctions from the continuous two-way Landstraße crossing; connect the western country road to successive interchanges.
- Update road surfaces, recovery boundaries, outer barriers, shoulder geometry, signs, markings and navigation.
- Route existing rural AI through the eastern junction using distance-based motion through the turns. Add geometry and physics regression coverage; no new dependencies.

## 0.4.25 – Service areas on both carriageways

- Mirror the service road, forecourt, ramps, signage and facility geometry onto the opposite motorway carriageway.
- Support independent AI station populations, reverse-direction merges, fuel and workshop occupancy, and pedestrian kiosk visits on both sides.
- Preserve direction-aware recovery, guardrails, rain shelter and the shared bounded rendering and collision population.
- Add opposite-carriageway geometry, AI and physics regression tests. No new dependencies.

## 0.4.24 – Motorway tunnels

- Add repeatable 480 m cut-and-cover motorway tunnels with separate three-lane bores, signed portals, concrete walls and roofs, and illuminated ceiling fixtures.
- Stream the same shell geometry in rendering and Rapier, keep the motorway floor and traffic alignment continuous, and preserve the existing rural and service-area junctions.
- Apply 100 km/h limits in both directions; advise low beams and indicate tunnel sections on the optional navigation map.
- Block rain under the roof, transition road grip and spray at the portals, and suppress new heavy-rain skid events inside tunnels.
- Add geometry, traffic, weather, rendering and physics regression coverage. Version 0.4.23 (underground pedestrian exploration) is deliberately skipped.

## 0.4.22 – Underground garage visitors

- Replace same-floor shuffling with complete AI parking visits, including reversing out of bays, ascending and descending the existing ramps and replacement arrivals from the village approach.
- Keep the 20-car population cap and serialize trips across the shared ramps; reserve incoming bays, release departed bays and select an alternate space if the player parks in the vacated one.
- Yield to the player and surface traffic, coordinate village crossing traffic with the garage access, and use matching ramp pitch in rendering and collision proxies.
- Add regression tests for all five floors, swept vehicle clearance, arrivals, departures, parking reservations and contact handling.

## 0.4.21 – Underground parking

- Add connected five-level car parks to main villages and scenic settlements, with physical entrance excavations, stacked concrete decks and alternating two-way ramps.
- Add colour-coded floor and ramp signs, fluorescent lighting, numbered parking bays and parking information in More.
- Simulate 20 garage vehicles, including a moving visitor per level that reverses out, yields and parks again.
- Allow manual parking and session-local parking spot markers. Keep underground weather, traffic poses, collision proxies and recovery separate from the ground above.
- Include the v0.4.20 strip-only TypeScript compatibility fix, plus geometry, simulation and physics regression tests.

## 0.4.20 – Autobahn interchanges and bridges

- Connect the existing Landstraße to the opposite carriageway via a raised two-lane bridge, with a direct return ramp to the original carriageway and signed exit/entry ramps on the opposite side.
- Share deck, parapet, pier and ramp geometry across the renderer, collision detection, road classification and navigation. Keep the motorway barriers and ground beneath the bridge intact.
- Preserve the existing rural loop, villages, scenic branch and service areas. Add grade-aware suspension, rain shelter and recovery handling.
- Stream the road and traffic horizon in both driving directions, preserve nearby traffic during direction changes and support opposite-carriageway adaptive cruise.
- Add geometry, traffic streaming, navigation and physics regression tests. The new bridge/ramp connectors are player-driven; AI still uses its existing routes.

## 0.4.19 – Destinations and scenic routes

- Add a two-way scenic branch with a named hamlet, reconnecting to each Landstraße.
- Generate directional signs and hamlet collision geometry from the shared road network.
- Add an optional schematic destination map in More, with live position and destination highlighting.
- Keep the branch limits separate from the existing village camera and traffic-light checkpoints.

## 0.4.18 – Traffic regulations

- Share road speed limits between signage, dashboard guidance and camera enforcement.
- Add motorway 120 km/h sections, rural speed signs and fixed cameras.
- Detect directional camera and red-light crossings and record a bounded session offence log.
- Motorway AI anticipates posted speed limits; no fines or automatic braking for the player.

## 0.4.17 – Living villages

- Add paved village side streets, four-way junctions and coordinated main/side-road signals; unsignalized side traffic yields.
- Add two parked cars, one crossing visitor and four animated sidewalk pedestrians per active village.
- Add pavement and parking markings, bakery facade, church tower and bus shelter, with shared solid building geometry.
- Add junction and side-road dashboard advisories and regression tests.

## 0.4.16 – Rural traffic

- Add oncoming rural cars and slow agricultural tractors, with separate bounded local traffic.
- Respect the right-hand lane, red signals, the player and same-direction leaders; widen roundabout approaches for tractor clearance.
- Add dashed/solid rural centre markings and compact tractor/oncoming/no-overtaking advisories.
- Keep local vehicles off motorway ramps; preserve motorway transfers and include the previous guardrail test fix.

## 0.4.15 – Landstraße

- Add optional physical motorway exits and rural return ramps, two-lane country roads, forest, fields and village scenery.
- Add driveable roundabouts and timed village pedestrian-crossing signals, with compact dashboard guidance.
- Transfer eligible motorway AI cars to rural routes and back; preserve IDs and use existing rendering and collision proxies.
- Add shared rural pavement, building obstacles and recovery rules; preserve service area routes and the minimal cockpit.
- Add rural network and traffic regression tests.

## 0.4.14 – Background music

- Add optional Road Trip and Night Drive instrumental loops in Sound settings.
- Persist track and independent volume; older settings default to Off.
- Reuse the existing Web Audio master, mute and lifecycle gate. Pause music on foot, during service and whenever driving is paused.
- Render original music lazily into one bounded loop buffer, without external assets or dependencies.
- Add audio preference, waveform and browser playback regressions.

## 0.4.13+cockpit.1 – Extended steering touch target

- Extend the steering target above the wheel without changing its visual size, layout or steering sensitivity.
- Keep More controls, pedal multitouch, pointer release and walking mode independent.
- Add hit-testing and real pointer regressions.

## 0.4.13 – Kiosk and pedestrians

- Animate parking visitors walking to the kiosk, browsing and returning to their own car before departure.
- Add a first-person walking mode with keyboard and multitouch controls, separate from driving input.
- Replace the solid shop with an accessible roofed interior, shelves, product displays and a counter.
- Keep parked cars secured; AI traffic remains active and yields to walkers.
- Add look-to-inspect product names and indicative virtual euro prices. Purchases are not yet enabled.
- Preserve rain shelter, minimal driving cockpit and existing service transactions.

## 0.4.12+rain.1 – Rain shelter fix

- Clip camera-relative rain streaks against the shared petrol-station canopy and workshop roof geometry.
- Stop new windscreen droplets and direct rain audio under shelter; resume on exit. Existing drops fade or can be wiped away.
- Preserve rain outside, global road wetness, traffic spray and wet-tire audio.
- Add roof geometry, streak clipping, windscreen and rendering regressions.

## 0.4.12 – Motorway incidents

- Schedule seeded temporary breakdowns of existing motorway vehicles; no new scene objects or traffic allocation.
- Brake to a stop, flash hazard lights, block a lane and resume after a 25–45 second stop.
- Followers use existing IDM emergency braking and safe lane-change logic, including moving out of stopped queues when gaps allow.
- Warn of breakdowns and nearby queue tails in the minimal cockpit; preserve higher-priority vehicle warnings.
- Keep incidents exclusive with heavy-rain skids. ACC and colliders use the existing vehicle snapshot.
- Add deterministic incident, queue-spacing, recovery, ACC and cockpit warning tests.

## 0.4.11 – Living service areas

- Add two rotating car parking visitors, one truck parking visitor and one repair workshop visitor per streamed service area.
- Extend and reorganize the forecourt to separate parking from pump traffic; retain six car spaces and two truck spaces.
- Use curved paths, bounded speeds and reverse-out manoeuvres; stop for other vehicles, then merge using the existing gap policy.
- Share physical workshop occupancy with the player service interlocks and show parking/workshop availability in More.
- Increase the station fleet budget to 12 vehicles, for a combined scene maximum of 60.
- Add deterministic route-footprint, turnover and occupancy tests.

## 0.4.10 – Living petrol stations

- Add bounded, deterministic petrol-station visitors, shared fuel bays, a waiting position and slow forecourt manoeuvres.
- Leave a vacancy window for the player before assigning a new AI visitor.
- Yield to nearby vehicles and merge onto the motorway when traffic clearance permits.
- Reuse instanced traffic rendering, mirror views and kinematic collision proxies.
- Display available bays and prevent refuelling at occupied pumps. Preserve the minimal cockpit.

## 0.4.9+cockpit.1 – Minimal cockpit

- Replace the three-zone console with a single bottom row: left indicator, wheel, right indicator, speed/fuel, More, brake and gas.
- Remove the windscreen settings button, analogue dials and dashboard visibility toggle.
- Move secondary controls and detailed readings into a non-modal More panel; keep pause, settings and service routing.
- Preserve compact warning headings, blinking indicators, independent driving pointers and transparent mirrors.
- Update unit and browser regressions for the new cockpit.

## 0.4.9 – Heavy Rain & Traffic Skids

- Add a separate fixed Heavy rain preset; Rain now represents moderate rainfall.
- Add rare, seeded, bounded passenger-car skids in heavy rain, including automatic heavy episodes.
- Skidding cars drift, yaw, decelerate, flash hazards and recover within their lane; shared rendering and collider pose.
- Preserve wet-weather AI, ACC and existing controls. Add deterministic unit and browser regressions.

## 0.4.8 – Dynamic Weather

- Add optional automatic clear/light/heavy rain episodes, deterministic transitions and persisted episode state.
- Separate rainfall intensity from surface wetness; grip, braking, spray, reflections and tire noise recover as asphalt dries.
- Adjust traffic speed, headway and lane-change decisions in adverse weather; adapt ACC effective speed and following distance without changing the set target.
- Preserve manual presets, day/night cycle, wipers and unified cockpit.
- Add unit, rendering and browser regressions.

## 0.4.7 – Day/Night Cycle

- Add optional automatic simulation time, editable start time and 30×/60×/120× clock rates.
- Interpolate sunlight, sky, fog, markings and wet-weather presentation through sunrise and sunset.
- Keep fixed daylight/darkness, independent rain, manual headlights and existing cockpit layout.
- Freeze the clock with the simulation and persist settings and time on pause.
- Add deterministic clock/solar tests and a browser integration regression.

## 0.4.6 – Wet Road Experience

- Mix procedural cabin rain and speed-dependent wet-tire hiss through the existing effects bus.
- Add bounded traffic spray and soft headlamp/rear-lamp streaks on wet asphalt, including mirrors.
- Scale visual budgets with graphics quality and preserve pause, recovery and floating-origin behavior.
- Add unit and rendering regressions for wet effects.

## 0.4.5 – Windscreen Wipers

- Add accumulating, sliding windscreen droplets and two animated wiper arms.
- Cycle Off, Intermittent, Low and High through the existing Quick panel or V.
- Clear only swept sectors, finish the stroke when switched off, and freeze during pause.
- Keep the forward glass effect separate from WebGL and mirror apertures.
- Add deterministic wiper tests and a browser interaction regression.

## 0.4.4 – Weather & Lighting

- Independently select daylight/darkness and clear/rain in Driving settings; persist locally.
- Weather-aware sky, lighting, fog, road materials and traffic lamps; refresh cached mirrors when conditions change.
- Add a bounded animated rain volume in the forward view and wet-road grip/braking modifiers.
- Preserve the unified cockpit and normal dry-road physics defaults.

## 0.4.3+cockpit.10 – Fresh browser build and audio regression

- Always build the current sources before starting a dedicated Playwright preview server; never reuse an existing server.
- Add a served-HTML smoke test for the unified cockpit.
- Measure horn and relay output on the audio render thread to avoid missing short effects on busy mobile runners.
- Explicitly hide the recovery button when driving resumes.

## 0.4.3+cockpit.9 – Unified cockpit

- Replace scattered absolute layouts with three bottom zones; use compact digital instruments on mobile and larger analogue/digital instruments on desktop.
- Move all instrument readings, warnings and vehicle controls into the centre console. Fold the Quick shortcuts with other banks.
- Leave only mirrors and one settings/pause button in the windscreen. Route Service and recovery through the existing paused dialog.
- Update browser regressions and cockpit documentation. Preserve all existing simulation systems.

## 0.4.3+cockpit.8 – Browser CI and bottom console fix

- Split long selector, ignition and quick-control browser scenarios into focused tests using low graphics quality and disabled mirrors for these control-only scenarios. Preserve live mirror regression coverage and the existing 45-second test deadline.
- Dock the landscape utility row below the centre console with shared geometry variables on the game root. Keep all controls accessible and the fuel display clear.
- Align the package version with this hotfix.

## 0.4.3+cockpit.7 – Bottom console layout

- Moved the remaining top controls into the lower dashboard zone in landscape mode.
- Moved dashboard toggle, return-to-road and pause into the lower dashboard zone.
- Reduced windscreen obstruction at the top of the view for mobile landscape play.

## 0.4.3+cockpit.6 – Speed Dashboard Toggle

- Add a dedicated, always-reachable instrument-cluster disclosure button. Hide or restore the speed dashboard without changing vehicle controls, telemetry, warnings or fuel information.
- Cover pointer and keyboard activation, pause/resume and compact-screen hit targets in browser regressions.

## 0.4.3+cockpit.5 – Browser CI Fix

- Initialize Web Audio analysis using an invoked browser callback; reject sampling errors instead of hanging.
- Allow fuel readings to wrap on compact displays with wider font metrics; retain layout regression coverage.

## 0.4.3+cockpit.4 – Mirror Visibility Fix

- Restore transparent mirror housings with inset rims so the shared WebGL canvas remains visible through ready mirror apertures.
- Add a browser regression that checks actual composited pixels independently of the 3D runtime.

## 0.4.3+cockpit.3 – Balu Steering Wheel

- Add a compact Balu wordmark to the steering wheel hub without changing the cockpit layout or steering behaviour.

## 0.4.3+cockpit.1 – Compact Mobile Cockpit

- Remove the driving-view logo and the portrait rotation banner; integrate trip/route information into the instrument cluster.
- Use a slimmer dashboard, aligned steering wheel and instruments, compact mirrors, physical-style buttons and a folded-by-default centre console.
- Place the four quick controls beside the wheel in landscape and in a bottom row in portrait. Preserve 44px button targets, pedals and all vehicle systems.
- Update static layout and selector interaction regressions, including eight viewport sizes, four bank states and long instrument readings.

## 0.4.3 – Repair Workshops

- Add two open-front repair bays, workshop signage and shared solid collision geometry; relocate truck parking.
- Validate actual chassis position, alignment, standstill, parking and ignition.
- Add inspection and incremental full repair/cooling, retaining completed work on interruption. Preserve fuel and ignition state.
- Integrate pause-menu repair controls and procedural workshop sound with service interlocks and lifecycle cancellation.
- Add nine unit tests, a Rapier regression and a browser layout regression.

## 0.4.2 – Refuelling

- Validate physical bay position, heading, chassis orientation, standstill, parking and engine-off state.
- Add a petrol-pump panel to the pause menu with 5, 10, 20 L and full-tank options, progress and manual stop.
- Deliver up to 2 L/s into the existing tank; preserve delivered fuel and consumption history, never restart the engine.
- Stop delivery on backgrounding, focus loss, orientation/fullscreen changes and graphics interruption. Add reusable procedural pump audio.
- Add eight dependency-free unit tests and a Rapier integration regression.

## 0.4.1 – Service Areas

- Widen each service road into a continuous paved forecourt with shared guardrail geometry and branch-aware recovery bounds.
- Generate a petrol station canopy, three double-sided pumps, six marked fuel bays, six car spaces, two truck spaces and a shop/bistro.
- Use shared facility dimensions for instanced rendering and fixed Rapier colliders; reuse existing collision damage and sound feedback.
- Add STATION and PUMP trip labels and stable bay identities for future refuelling.
- 135 unit tests pass; add two unexecuted Rapier integration regressions. Full dependency-based build and physical device tests remain unverified.

## 0.4.0 – Road Network

- Add deterministic service-road junctions with physically driveable exit and entrance ramps and a parallel service road.
- Share branch and guardrail definitions across rendering and physics; stream continuous outer rails and separated inner rails.
- Add German-inspired Rastplatz, Ausfahrt and Einfahrt signage, paved-surface classification and a SERVICE trip label.
- Clear roadside scenery from the branch, cancel motorway assistance off the forward motorway and retain the selector hotfix.
- Add seven road-network unit tests and a headless Rapier regression for driving across the former guardrail position.

## 0.3.5+selector.1 – Selector usability hotfix

- Select P/R/D directly at rest and N while coasting, with the accelerator released. No simultaneous brake gesture required.
- Prevent shifting with the accelerator held, including when the service brake overrides throttle. Keep the ignition and parking-brake release interlocks.
- Add P/R/N keyboard shortcuts, improve the driving instructions, and include selector regressions and the fuel-exhaustion test timing fix.

## 0.3.5 – Cockpit Refinement

- Move the control banks lower into the landscape dashboard; tapping the selected bank folds it away.
- Add permanent left/right indicator, horn and cruise-cancel shortcuts sharing existing vehicle actions.
- Refine instrument scales, gear/assistance display, fuel and temperature/condition readouts, control surfaces and mirror placement.
- Preserve all simulation and input physics; no new runtime dependencies.
- 120 unit tests pass; 24 static Chromium layout combinations pass, including a second pass with sample warning readings. Full dependency-based runtime tests remain unverified.

## 0.3.4 – Vehicle Condition

- Add condition, impact damage derived from solver velocity changes, reduced drive torque and grip.
- Add coolant thermal model, hot warning, progressive power reduction and latched shutdown.
- Add condition and temperature instruments, independent stopped emergency repairs and combined fuel/repair assistance.
- Preserve damage and temperature during ordinary road recovery; cancel cruise assistance during overheating.
- Add 11 condition tests and one cruise regression; 117 unit tests pass. Static Chromium console checks pass at six viewport sizes. Dependency-based integration and full build remain unverified.

## 0.3.3 – Cruise Control

- Add conventional cruise control, adaptive traffic-aware cruise and throttle-only speed limiter with adjustable targets of 30–190 km/h.
- Add SET, RES, OFF, +/− and mode selection to a third cockpit bank with keyboard shortcuts and persistent-on-screen assistance status.
- Preserve manual steering and pedal priority; cancel assistance on pause, collision, recovery or incompatible vehicle state. ACC holds at standstill until explicit resumption or manual takeover.
- Integrate assistance through ordinary drivetrain, fuel and audio inputs; no new runtime dependencies or rendering passes.
- All 105 unit tests pass, including ten cruise tests. Static Chromium layout checks pass for three banks at six viewports. Full dependency-based build and runtime integration remain unverified.

## 0.3.2 – Vehicle Equipment

- Add directional indicators and synchronized hazard lights with dashboard lamps, relay clicks and approximate automatic cancellation after lateral movement and steering recentering.
- Add low/high beam spotlights attached to the vehicle pose and a short procedural two-tone horn pulse.
- Add Drive/Lights cockpit banks, multitouch-safe button handling and keyboard shortcuts.
- Nearby AI drivers avoid initiating lane changes into the player’s indicated adjacent lane; indicators do not override physical safety checks.
- Retain the guardrail hotfix and all existing drivetrain, fuel and traffic collision behaviour.
- Add seven unit tests and browser regressions. All 95 unit tests pass; both banks pass static layout checks at six viewports, and standalone Web Audio checks pass. Full dependency-based integration remains unverified.

## 0.3.1+guardrails.1 – Solid guardrails

- Add fixed solid colliders along the median and both outside guardrails, aligned with the shared 4 m road samples.
- Stream at most 123 barrier segments around the player; overlap segment ends to close gaps and rebase without fictitious movement.
- Exclude barriers from suspension raycasts and reuse existing collision feedback without sending guardrail IDs to traffic AI.
- Add geometry, streaming, high-speed contact and rebasing regression tests.

## 0.3.1 – Vehicle Operation

- Add ignition state, P/R/N/D selection, interlocks and independent parking brake, retaining quick-start D with engine running.
- Implement signed reverse traction, 25 km/h reverse speed limit, neutral/park free revs and engine-off fuel/torque suppression. Preserve selector, ignition and parking brake on recovery.
- Add six cockpit touch controls with secondary-pointer support, keyboard shortcuts, gear display, and interlock feedback.
- Add a procedural starter motor cue; prevent automatic gear-shift sound when selecting non-drive modes.
- Add eight unit tests, three Rapier integration tests and two browser tests. All 83 unit tests pass; static layout checks pass at six viewports. Dependency-based runtime tests remain unverified.

## 0.3.0 – Fuel Management

- Add a 50 L tank, 12 L starting fuel, load/RPM/power-dependent consumption, closed-throttle overrun fuel cut and a distance-weighted range estimate.
- Replace the decorative console with functional fuel level, low-fuel indication, range and average consumption instruments in landscape and portrait.
- Disable engine torque and engine sound at zero fuel while retaining steering, braking and rolling sounds; offer a free 5 L emergency refill after stopping, with explicit resume.
- Preserve fuel and consumption history across road recovery and origin rebasing; only consume during active fixed simulation steps.
- Integrate both mirror compatibility fixes and remove remaining TypeScript constructor parameter properties for native Node type stripping.
- Add eight fuel unit tests, an audio unit test, three Rapier tests and two browser tests. All 75 unit tests pass, and static fuel layout checks pass at six viewports. Full build and dependency-based runtime tests remain blocked by npm DNS access.

## 0.2.4 – Sound Experience

- Add a procedural Web Audio engine with RPM-linked firing frequency, throttle-dependent timbre, audible gear changes, speed-dependent wind and surface-dependent tire noise.
- Mix up to six nearest traffic voices with listener-relative stereo panning, distance attenuation and approximate Doppler pitch. Trucks have a distinct lower pitch.
- Play short, rate-limited collision sounds on contact entry.
- Add independent master, engine, traffic and road/effects volume controls and mute, persisted separately from driving settings.
- Lazily activate one audio context on Start/Resume; mute and suspend on pause or browser interruption. Audio failure never blocks starting the game.
- Add eight dependency-free tests and browser regression tests. All 66 unit tests, standalone Chromium audio signal/lifecycle checks and static settings checks at six viewports pass. Full build and integrated browser tests remain unverified due to missing npm dependencies.

## 0.2.3 – Mirrors

- Add a live interior rear-view mirror and two exterior mirrors with three rear-facing cameras, horizontally reflected render targets and a shared compositing pass.
- Use existing streamed road and traffic geometry in one WebGL context; cap normal mirror updates at one extra scene render per frame.
- Add independently persisted Automatic, Off, Low, Balanced and High mirror quality; Automatic selects Low or Balanced based on main adaptive resolution.
- Refresh mirrors on resize, quality changes, reset and recovery; keep paused views frozen and dispose disabled render targets.
- Refine compact mobile cockpit placement so mirror apertures remain clear of primary controls.
- Add eight unit tests, a Three.js mock-renderer integration test and browser layout/settings tests. All 58 unit tests and static Chromium layout checks at six viewport sizes pass; full build and dependency-based tests remain unverified due to npm DNS failure.

## 0.2.2 – Traffic Interaction

- Add MOBIL-inspired overtaking decisions, keep-right preference and conservative front/rear gap checks.
- Reserve both lanes during signalling and smooth lane changes; preserve AI bumper clearance and the global traffic budget.
- Render flashing front and rear indicators in one extra instanced batch.
- Add nearby kinematic Rapier collision proxies, chassis CCD, contact-entry notifications and forgiving contact response.
- Clear the immediate recovery area and handle floating-origin rebasing for traffic colliders.
- Add five unit tests, three Rapier integration tests and one rendering test. All 50 unit tests pass; full build and dependency-based tests remain blocked by npm DNS resolution in the authoring environment.

## 0.2.1 – Intelligent Traffic

- Replace constant-speed slot streams with stateful, bounded lane populations.
- Add individual seeded driver profiles and IDM-based acceleration, deceleration and bumper-to-bumper following.
- Include the player as a lane-local obstacle, including lane straddling and oncoming traffic.
- Add an AI-only minimum-gap guard and brighter brake lights, with no new draw calls.
- Keep fixed 60 Hz simulation and at most 48 active vehicles, with an 80 m streaming buffer.
- Extend dependency-free unit tests to 45; add a headless brake-light rendering test. Full build and runtime integration remain unverified because npm DNS resolution fails.
- Defer lane changes and physical player collisions to 0.2.2.

## 0.2.0 – Living Autobahn

- Add moving traffic on both three-lane carriageways with deterministic streaming and stable vehicle identities.
- Add procedural sedan, hatchback and truck models, including lights, wheels, windows and ground shadows.
- Use shared instanced geometry and materials with a fixed 48-vehicle capacity and ten traffic batches.
- Integrate traffic time into the fixed-step game loop; traffic pauses and resumes with the game.
- Show sampled traffic count in the optional performance HUD.
- Add eight passing traffic unit tests, a headless renderer test and a running-game browser smoke test. The latter two require npm dependencies and remain unverified here.
- Preserve player physics and controls. Traffic is visual-only: no car-following AI, lane changes, or player collisions yet.

## 0.1.3 – Mobile Experience

- Opt-in tilt steering with secure-context and permission handling, screen-relative calibration, stale-data fallback and touch override.
- Three steering sensitivity settings and a small drag dead zone; robust pointer release and brake priority.
- Scrollable driving settings with local persistence, optional fullscreen and landscape lock.
- Automatic and three fixed resolution modes, optional FPS display, hysteresis and pause-aware sampling.
- Explicit pause on backgrounding, focus loss and rotation; canvas container resize handling and throttled numeric HUD updates.
- Ten new pure unit tests and expanded browser coverage. No new runtime dependencies; vehicle physics and scenery are unchanged.

Validation: 28 unit tests, dependency-free typecheck, 65 static layout checks and 10 synthetic Chromium input checks passed. Full dependency installation, production build, actual Rapier/WebGL runtime, browser integration tests and real phone validation remain pending.

## 0.1.2 – Visual Experience

- Procedural mipmapped asphalt and grass textures, globally aligned UVs and revised lane markings.
- Atmospheric sky dome with soft clouds, daylight and distance fog.
- German-inspired blue motorway signs and white/black roadside delineators on a global 50 m grid.
- Mixed instanced conifers and deciduous trees, hills and inexpensive ground shadows.
- Revised cockpit with windscreen reflections, visible bonnet, dashboard trim, readable instrument cluster and larger touch targets.
- Correct redraw of the paused scene after viewport resizing.
- Four new deterministic scenery tests and an independent static cockpit layout test.
- No changes to vehicle physics, calibration or input logic; no new runtime dependencies.

Validation: 18 pure tests and pure-module typecheck passed; static Chromium layout passed at four viewport sizes. npm registry DNS failure still blocks the production build, Rapier and full browser tests. The 3D visual result and physical-device performance are not verified.

## 0.1.1 – Driving calibration

- Progressive, speed-sensitive steering constrained by nominal lateral acceleration.
- Gentler motorway curves suitable for the steering calibration.
- Torque-based acceleration, power ceiling, speed governor, explicit drag and rolling resistance.
- Automatic gear shift dwell and brief torque interruption.
- Timestep-scaled braking with front/rear bias and brake priority.
- Paved shoulder handling, rollover recovery and displacement-based odometer.
- Immediate scene refresh on recovery and more accurate frame timing for resolution scaling.
- Fourteen pure unit tests, seven new Rapier integration tests, and a device validation checklist.
- Explicit TypeScript check command and Node type dependency.

Validation: pure tests and pure-module typecheck passed. Dependency installation, full build, physics tests, browser tests and physical-device calibration remain pending.

## 0.1.0 – First Drive

Initial first-person motorway driving prototype with Three.js, Rapier, touch and keyboard input, dashboard and GitHub Pages deployment.
