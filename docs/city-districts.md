## Rail transfers (0.4.42)

TrafficWorld connects all six tracks in the Weststadt and Oststadt stations. Park and shut down the car in the garage, leave it using **Leave car**, and walk to the hall or take the existing B1–B5 lift. Follow the hall ramp to Gleis 6. The paired up/down escalators at the left side of each platform lead to a pedestrian footbridge over the tracks. The escalators move the player while standing on a lane and also permit walking.

The six services share the same 18-second stops and regular timetable. Regional trains are 78 m, InterCity trains 94 m and CityExpress trains 86 m long; all use five coaches. When the sliding doors open, approach an accessible train door until **Board** appears. During the ride, look around from inside the coach using the usual look controls; movement is disabled while seated. At a stop, press **Leave train** when the doors are fully open. To return to the original car, ride back to the original city and use the garage lift to its level. The parked vehicle remains in the same position throughout.

Departure boards display track, train type, destination and countdown. Ambient passengers use the platforms independently of scheduled boarding/alighting figures. Audio includes a station chime and rolling sound, and German announcements when the browser has a local German voice; otherwise the visual timetable and chime remain available. No train driving is implemented.

## Living railway stations (0.4.41)

Weststadt Hbf and Oststadt Hbf now have six parallel tracks. Six distinct 78 m five-coach trains shuttle between them, with smooth acceleration and braking, 18-second stops and staggered arrivals every 20 seconds of simulation time per station. The existing walking HUD lists the next arrivals on all six tracks using the same clock as the trains.

Each station has three island platforms and the original hall-side main platform. The enlarged roof covers all six tracks; yellow edge markings, track signs and lights are generated with the platform geometry. Eight ambient travelers occupy each of the four platform areas (32 per station, 64 per city pair). Their deterministic walking segments avoid the track beds; they ease to a stop shortly before their assigned train arrives and resume walking after it leaves. A separate bounded rendering pool uses platform floor elevations rather than ground level. Distant crowds are culled.

The B1–B5 garage, lift and hall ramp to the main platform remain usable. The islands are populated scenery for now: the player cannot yet reach them, and railway passengers do not board trains or transfer between platforms. Trains use their own parallel shuttle tracks; switching and a wider rail network are future work.

## Major city stations (0.4.40)

Weststadt Hbf and Oststadt Hbf now feel like true **Großstadtbahnhöfe** instead of small shuttle stops. Both stations have been widened and deepened, with a longer concourse, a broader track zone and a more prominent rail structure.

Highlights:

- **Four through tracks** labelled Gleis 1–4
- **Longer trains** with multiple carriages
- More visible simultaneous rail traffic between Weststadt and Oststadt
- Expanded platform slabs and canopies for a larger terminal look
- Preserved walkable route from the station garage to the main platform

The current walkable passenger route still focuses on the main outer platform, while the additional island platforms primarily strengthen the large-station atmosphere and visible train operations.

## City central stations (0.4.38)

Each city pair now includes a large station close to the Autobahn bridge: **Weststadt Hbf** on the western side and **Oststadt Hbf** on the eastern side. Both stations share an elevated east–west rail alignment, so shuttle trains visibly arrive from one side and depart toward the other.

The station complex adds:

- a large hall volume with elevated platforms
- visible train movements between Weststadt and Oststadt
- a five-level underground car park under each station
- a drivable access ramp into the garage
- a pedestrian ramp from the garage into the station hall

The underground station garages are integrated into the road-surface classification, recovery bounds and collision streaming so the player can descend below ground without being reset.

# City districts

Version 0.4.32 extends the straight transverse road from the Autobahn overpass into a connected urban grid on each side; version 0.4.33 adds the first urban bus services. The entire crossing spans approximately 1.45 km. Each city has four longitudinal streets and three transverse avenues, with twelve intersections and six blocks. The layout repeats with the existing interchanges, including negative route IDs. There is no forced turn immediately outside the interchange.

## Driving in the city

Leave the motorway via a normal exit, turn onto the crossroad, and continue straight past the longitudinal country road. The avenue leads into the city. Turn onto any of the side streets and follow the connected grid to return to the avenue. Both city districts are accessible in either direction. The navigation map shows the new streets and the cockpit displays CITY when on a city road. The speed limit is 50 km/h. City traffic lights use synchronized phases, with all-red clearance between conflicting traffic streams. Red-light crossings are recorded by the existing offence journal.

Each district contains 24 towers (25–120 m) with window facades, sidewalks and two overhead pedestrian skybridges. The tower bodies and skybridge supports have matching visual and solid geometry. Skybridge decks are scenery, not drivable roads. The skybridges are not accessible to pedestrians in this iteration. Terrain extends to ±1,000 m in world X in both the physics and renderer; old terrain, recovery boundaries and hill placement no longer obstruct the city streets. Buildings, traffic lights and roads use bounded chunk ownership and shared model resources.

## City traffic

Up to 40 additional cars serve the two city grids. The fixed-step simulation uses the existing driver model, weather adjustments, traffic models and physical collision proxies. Cars follow right-hand lanes, queue at signals and behind other cars, yield to the player, and react to contacts. Entry and retirement take place at street edges, with a player clearance check. Vehicles do not yet turn at intersections or drive from the city onto the motorway; they use straight through routes on the three transverse streets and two inner longitudinal streets of each district. The outer streets are player-drivable. Version 0.4.34 replaces the initial city shuttles with ring services described below. The existing regional bus lines remain unchanged.

## Implementation

`src/core/city.ts` owns street geometry, building boxes, speed zones and signals. `src/traffic/city-traffic.ts` supplies city traffic to the common `Traffic` snapshots. `src/world/highway.ts` streams pavement, buildings, markings and signals; `src/physics/service-colliders.ts` and `src/physics/garage-colliders.ts` provide the corresponding obstacle and ground support. `tests/city.test.ts` checks deterministic geometry, road/recovery coverage, signal conflicts, red-light detection and traffic snapshots. Additional physics tests exercise ground support beyond the old city edge and building collisions. Browser rendering and Rapier tests require the installed npm dependencies.

## City bus network (0.4.34)

Lines 301 (Oststadt) and 302 (Weststadt) each follow a clockwise ring of approximately 1.18 km on the existing outer streets. Eight stops per district are placed between junctions, with marked stopping areas, H signs and open shelters. Up to two AI buses per line operate in the nearby interchange; departures are initialized at opposite sides of the loop and insertion is deferred when the player or other traffic blocks the spawn. Curves, stop poses and ETA calculations use one shared route geometry. AI buses slow for turns and weather, stop at signals, and interact with city cars and the player.

Select either city bus line in the start menu to begin at Nordpark in that district. Drive manually around the outer ring; stop at the indicated next stop facing the correct direction, press O or DOORS, wait for the passengers to finish and close the doors. The bus cannot accelerate while doors are held. Continue around the ring; the stop sequence repeats without a terminal teleport. The cockpit shows the active line, destination, next stop, distance, occupancy, schedule and service statistics. Recovery resets the route and passenger load at the initial stop, retaining cumulative service statistics. Skipped city stops remain the active target rather than silently advancing.

Nearby displays show estimated arrivals from actual active city buses, including the player service when on the route; no service is shown if none is active. Eight reusable displays are assigned to the nearest stops; static markings and shelters remain on all stops. Estimates are approximate and not a fixed public timetable. Passenger queues are service-local, not shared across buses; they and the transfer animations are bounded and do not implement general pedestrian pathfinding. City stop shelters are decorative. The new route uses existing at-grade streets, not new drivable skybridges. Full rendering, browser and Rapier verification requires npm dependencies.


## Living City (0.4.35)

Each central avenue has wider four-lane sections between intersections. The additional lanes taper before the existing intersections; AI stays on its previous through lanes and there are no dedicated protected turn movements yet. A separate two-lane elevated connection crosses the inner streets at the northern block midpoint. It joins the outer streets at ground level. Meshes and parapets are shared between the renderer and Rapier. The elevated road is player-driven only.

The southern middle block is reserved for a two-level city parking garage, with an open ground level, an upper deck 3.8 m above ground and separate straight ramps on the two sides. There are marked bays on both levels. The game applies a 10 km/h limit and displays CITY PARK. The existing underground parking and B5 exits are unchanged. City parking is manual; AI parking reservations and occupancy displays have not been added.

Four mid-block pedestrian crossings per district on the inner longitudinal streets have dedicated vehicle and pedestrian phases. Walkers wait for a green pedestrian signal and clear traffic; cars stop at the crossing during the closed phase. The existing offence journal records red-light violations. Pedestrians are visual simulated agents, not physical collision bodies. Nightfall illuminates selected high-rise windows and street lamps; a bounded pool of six lights illuminates the nearby road.

The two adjacent stops on each city ring are now ZOB A and ZOB B, with shared pavement, signage and existing digital arrival displays. This is a curbside bus hub, not an off-street bus station. The 301/302 ring routes, player bus selection and passenger exchange remain unchanged. Articulated and double-decker buses require additional vehicle and collision modelling and are not included.

New unit tests cover road width, slope/mesh winding, parking ramps and speed limits, pedestrian phases and platform placement. Full Three.js rendering, live Rapier driving and browser tests still require installed npm dependencies.


## City services (0.4.36)

Select **Double-decker · 301 Oststadt** or **Double-decker · 302 Weststadt** to drive a 12 m rigid double-decker (4.28 m nominal chassis envelope, 14.2 t, nominal top speed 80 km/h). The higher physical collider and shifted suspension geometry share the original raycast vehicle controller. The driver remains on the lower deck; the passenger-service capacity is 100. Standard buses remain selectable. The taller vehicle must avoid low-clearance decks. This is a new chassis calibration and has not yet been validated in a running Rapier world.

Both ring lines now use a separate two-platform bus terminal in the southwest block of their city grid. Smooth lateral entry/exit curves connect the terminal lane to the outside ring. The terminal has a hall, a boarding platform, shelters, live estimated departure displays and map connections. The service has the same eight stops and retains boarding, alighting and door interlocks. The terminal is a compact through facility, not yet a multi-line interchange with independent bays and overtaking.

Selected city cars plan a right turn into an inner street, wait for a green signal and an available exit, signal and follow a radius 6.15 m arc before entering the destination lane. Left turns and dedicated turn lanes are not implemented. Existing extra avenue lanes remain player-driven.

Each city parking garage has up to six stationary AI cars distributed over both levels and one upper-deck visitor. Visitors appear just inside the entry ramp, follow a height-aware path, park for 12 seconds, reverse out, descend the exit ramp and retire away from the player. They use the common kinematic vehicle collision snapshots, yield to nearby players and traffic, and do not yet drive from the street into the garage or select arbitrary bays. Player parking transactions and guidance are not implemented.

The new dependency-free geometry and traffic tests cover the chassis calibration, terminal routing, parking visits and right turns. Full Three.js rendering, browser and Rapier physics validation require the installed npm dependencies. Articulated buses remain a separate future physics feature.


## City mobility (0.4.37)

City traffic can now turn left or right. Right and left turns follow quarter-circle paths with different radii and use the indicator matching the turn. Left turns check approaching opposing cars; a vehicle entering a turn reserves the crossing until the maneuver finishes. These are conservative traffic rules rather than a complete traffic-signal and lane-routing engine. The central avenue's outer lanes reach the signal stop line, with right-turn arrows and separate lane markings; red-light detection includes the outer lane. AI vehicles still use the original inner approach lane.

City parking visitors now spawn on the adjacent city street, turn onto the entry ramp, select an available upper-deck bay, reverse out after a stay and turn onto the exit street. A clearance check considers the player and surrounding traffic. The parking system generates its own visitors rather than transferring vehicles from the regular city fleet. It has one active visitor per garage and chooses from upper-deck bays between the two ramps. The ground-level city fleet and bus routes consider these vehicles as obstacles.

Two experimental articulated player bus options (301/302) appear in the vehicle menu. The 18 m vehicle has a 12 m front section and a separate 5.6 m trailing section with a 0.4 m articulation gap, a bounded vertical revolute joint, a free trailing axle with suspension and brakes, and a 115-passenger service capacity. The rear model follows the physical body's actual transform and the shroud is visual only. Reset and floating-origin shifts move both bodies; collision entry detection considers both chassis. The articulated prototype uses the existing ring routes and has not been validated in Rapier or in a browser. Tight turns, slopes, reversing, door/curb alignment and trailer clearance need practical validation before treating it as stable. No new dependencies are introduced.

The ZOB remains the existing two in-line platforms per district. Independent platforms serving additional lines are not part of this release.

## Station interiors (0.4.39)

The eastern station moves to a free block on the east side of its city grid, avoiding the existing bus terminal; the rail corridor is kept clear of towers. Enter the station garage from the southern transverse city street, at the signed Hbf P ramp. All five levels have central flat decks, alternating ramp wells, markings, walls and lighting. The actual terrain openings and driveable surface slopes use the same geometry in the renderer and Rapier.

Stop a car on a flat deck, select P or apply the parking brake, switch off the engine and choose Leave car from More (or use F). Walk with WASD or the walking pad and look around by dragging. Each basement has a marked lift landing; approach it to select Hall or B1–B5. The lift changes the selected floor directly, without an animated cabin. The B1 pedestrian ramp also connects to the hall continuously. The long internal ramp climbs to the elevated platform; the upper landing joins the platform on the hall side of the tracks. Walking uses the same surface height and obstacle bounds as the station geometry, and prevents stepping into the tracks or falling between decks. Returning to the car requires the original floor and a clear path to its door.

The hollow station hall contains glazing, ticket desks, waiting benches and direction signs. The two shuttle trains run on separate tracks with eased starts and stops. A timetable-derived arrival indicator appears in the walking HUD; it is not a full rail signalling or boarding simulation. Platform 1 is accessible; the opposite track can be observed but does not yet have an independently walkable platform.

The station module is covered by deterministic unit tests. The rendering and actual Rapier driving/vehicle clearance still require an installed dependency set and practical verification. Station-specific AI parking, animated lifts and train boarding are not implemented.
