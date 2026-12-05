# Autobahn interchanges and bridges

Version 0.4.20 extends every existing Landstraße exit into a grade-separated motorway junction. Both motorway carriageways are connected without a loading screen or teleport.

## First interchange

| Connection | Global progress |
| --- | ---: |
| Original forward exit | 1,800 m |
| Opposite-carriageway entrance (towards decreasing progress) | 1,920 m |
| Overpass and Landstraße junction | 2,280 m |
| Direct forward entrance and opposite-carriageway exit | 2,640 m |
| Existing distant forward entrance via the rural loop | 5,200 m |

The pattern repeats every 4,800 m, including negative world coordinates.

From the starting motorway direction, take the signed Landstraße exit at 1.8 km. Follow the ramp to the junction, turn left onto the bridge following **Autobahn / Gegenrichtung**, cross the motorway, turn left at the other end and follow the entrance ramp. The vehicle then joins the opposite carriageway in its correct direction, with traffic moving towards decreasing global progress.

Coming from the opposite direction, take the signed exit at 2.64 km, turn left onto the bridge and cross back over the motorway. At the Landstraße junction turn left and follow the short forward entrance, or continue through the named villages and scenic route to the original distant entrance. The two directions have distinct lanes and separate physical ramp openings. Stop and yield at merging points and junctions; the player controls all steering and speed.

## Geometry and collision

The bridge has a ten-metre-wide paved deck, a maximum road height of six metres, and a 0.55 m slab providing 5.45 m of central vertical clearance. Smooth approaches lead from ground level to the central span. Concrete supports sit outside both motorway carriageways. Shared sampled meshes create the visible deck and its Rapier triangle-mesh collision surface. Parapets and supports are separate solid colliders, excluded from wheel raycasts. The existing flat ground and motorway barriers remain below the bridge. Only the affected outer barriers are interrupted at entrance/exit ramps.

Bridge colliders are streamed within 100 m of the bridge's longitudinal position, and are translated with the existing floating origin. The car's actual elevation is used for surface classification, recovery, enforcement and traffic interactions. Rain is sheltered below the central span, but not on top of it. Ground-level wet-road grip remains unchanged. The road and traffic viewing windows are reversed when the car turns to face the opposite carriageway, without replacing nearby AI vehicles. Cruise control and adaptive cruise recognize the opposite direction. Recovery on the opposite motorway preserves that carriageway.

## Navigation

Open **More → Navigation map** to see both carriageways, the crossing, direct ramps and the existing rural network. Directional signs show the way to the villages and motorway connections. The overpass has a 30 km/h gameplay advisory limit; ramps have 60 km/h limits until joining their motorway or rural road. The minimal cockpit is unchanged.

## Current limitations

AI traffic continues to use the original motorway, rural and service-area routes. The new bridge and direct ramps are initially player-driven; there is no AI bridge routing, signalized interchange or automatic turn-by-turn navigation. Existing service stations, motorway speed camera zones and scheduled breakdown incidents remain primarily associated with the original forward carriageway. The mesh and collision integration must be exercised with the installed Three.js and Rapier packages on the target device.
