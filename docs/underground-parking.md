# Underground parking

Version 0.4.21 adds a drivable Tiefgarage to each main village and each smaller scenic-road settlement. The first entrances are at global road progress 3,640 m (Waldheim, from the west side street) and 3,377 m (Birkenhof, on the outside of the scenic road). Entrances repeat with the 4.8 km rural network. Look for blue P / Tiefgarage signs and the P symbols on the schematic navigation map.

## Driving and parking

Follow the entrance ramp, slow to the posted 10 km/h gameplay limit and steer manually. There are five basement floors, each with a distinct wall stripe, column band, numbered parking spaces and directional boards.

| Floor | Colour | Road height | Bays |
| --- | --- | ---: | ---: |
| B1 | Blue | -3.8 m | 18 |
| B2 | Green | -7.6 m | 18 |
| B3 | Yellow | -11.4 m | 18 |
| B4 | Orange | -15.2 m | 18 |
| B5 | Purple | -19.0 m | 18 |

The 30 m entrance ramp is open to the sky. Alternating two-way ramps along the sides of each 50 x 34 m parking deck connect the levels. Use the coloured ramp signs to descend or ascend. Follow B1 / Ausfahrt to the surface. The clear height between stacked deck slabs is 3.52 m; the ground slab above B1 leaves 3.3 m. Parking bays are 3.2 x 6 m.

Drive or reverse into a free marked bay, stop fully, then select P or engage the parking brake. The dashboard identifies the current floor and shows PARKED B1 (or the respective level) when the chassis is aligned and fully within a free bay. Open More → Underground parking to see the floor, colour and available spaces. Use Mark parking spot to remember the settlement, floor, bay number and kilometre position. Clear marker removes the session marker. Parking does not change the fuel tank or vehicle condition. No fee is charged yet. The marker is not a saved game or teleport.

## AI vehicles and lighting

Version 0.4.22 extends garage traffic to complete visits. Each active garage has up to four cars per level: three stationary cars and one visitor. One visitor at a time travels along the shared two-way ramps to prevent AI head-on conflicts. The visitor backs out of its bay with a continuous five-metre turn, then drives forward along the aisles and up the ramps to the village approach. After a six-second vacancy interval, a replacement car enters from the approach and drives down to the selected level, parks, and remains stationary. Successive trips cycle through B1 to B5. Cars travel at up to 9 km/h, with acceleration, stopping and pitch on the slopes.

Incoming spaces are reserved before arrival, while a departing space becomes available after the car has cleared it. A normal floor has 14 unreserved spaces, increasing to 15 while its visitor is absent. If the player uses a vacated space, the replacement can choose another designated space. Initial traffic does not spawn into the player's occupied area. Visitors wait for a clear swept path at the appropriate elevation, pause after player contact, and coordinate with the existing main-village crossing traffic at the shared access. A visitor is created or retired at the local village approach, not transferred into the longer-distance rural or motorway AI population. The approach is kept clear for active visitors; a blocked route can delay subsequent visits. All activity remains bounded to the active garage and freezes when paused.

The five floors have fluorescent-style luminaires, concrete walls, pillars, coloured stripes, white bay markings, floor numbers and locally generated signs. A bounded set of point lights follows the active underground area. Daylight is reduced below ground. Indoor decks remain dry and sheltered from rain, while the open entrance ramp retains outdoor weather conditions. Mirrors, sound, steering, braking, reverse and vehicle damage continue to use existing systems.

## Implementation

`src/core/garage.ts` owns shared garage footprints, stacked floor boxes, ramp meshes, terrain openings, parking bays and height classification. `src/physics/garage-colliders.ts` streams solid geometry near the active settlement and partitions the ground collider around the entrance and exit openings. The same geometry drives the visible terrain cut and underground rendering. Underground traffic poses carry their ground elevation so vehicles and collisions on different decks remain separate. Surface traffic, ACC, speed-camera checks and wet-road effects do not treat garage cars as motorway traffic.

The road scene streams the garage with its owning chunk. AI populations are bounded to one relevant car park (20 vehicles). Vehicle movement and parking timers freeze when paused. Underground pedestrian exploration, full network routing for garage visitors, ticket barriers, parking charges, persistent markers and walking out of the parked car are future work. Manual recovery returns the player to the motorway; normal garage driving does not require recovery or teleportation.

## Verification

The dependency-free unit tests check both garage variants across 41 generated routes, exact floor heights, ramp surfaces and turning clearance, parking bay geometry, complete AI visits on each level, swept route clearance, access reservations, AI movement and yielding, shared traffic elevation, parking validation and rain shelter. Rapier integration tests additionally cover suspension on each of the five floors, the open entrance ramp, roof separation and floating-origin rebasing. Run `npm test` and `npm run test:browser` with dependencies installed to verify full integration.

## Direct Autobahn exit from B5

Version 0.4.27 opens the central end wall on B5 in both garage variants. Follow the blue **Autobahn** signs down to the deepest deck and drive along the central aisle. Each garage has its own single-lane, 24 m radius initial curve; the two corridors join underground. Their common route rises from -19 m to ground level over 300 m (maximum grade approximately 12%). The covered part features cyan, violet, pink, blue and turquoise illuminated bars with slowly varying local lighting. Rain and wet-road grip are suppressed inside the roofed portion. The tunnel opens into a protected cutting before the surface ramp. The surface connector joins a 300 m auxiliary acceleration lane (including the taper) on the original forward Autobahn carriageway. No teleportation or loading screen is involved.

For the first route: the underground junction is at km 3.960, the surface portal at km 4.260, the parallel lane begins at km 4.410 and merges by km 4.710. B5 exits are shown with a dashed violet line in More → Navigation map. The original five-level entrance and AI visitor routes are unchanged. The new tunnel is intended for player use; AI visitors still exit via the village. Geometry, excavation, roof shelter and merging are unit-tested; actual suspension and renderer integration require locally installed Three.js and Rapier.


## Party tunnel refinement (0.4.30)

The two boards beside each B5 tunnel mouth have been removed. The diagonal corridors preserve the nominal 6.4 m horizontal width measured perpendicular to their alignment; their overlapping sections are split at the exact edge intersections before generating the shared floor, walls and roof. The terrain excavation now extends into the first metres of the surface portal. At excavations, the ground collider is a horizontal triangle mesh instead of adjacent solid cuboids with vertical seam faces. The tunnel's actual retaining walls and roof remain solid, and the original coloured illumination is unchanged.
