# Autobahn interchanges and bridges

Version 0.4.26 rebuilds the grade-separated connections introduced in 0.4.20 as diamond interchanges. A continuous two-way Landstraße crosses the motorway and connects two separate ramp junctions. Four one-way ramps allow access to and from both carriageways. The existing rural bypass remains connected on the eastern side; the western country road continues to successive interchanges. Since 0.4.31, both sides of the overpass also continue straight into urban gateway corridors with dense buildings, extra city bridges and ambient traffic.

## First interchange

Global progress increases in the original motorway driving direction and decreases on the opposite carriageway.

| Connection | Global progress |
| --- | ---: |
| Forward exit taper begins / opposite entrance merges | 1,800 m |
| Forward exit bends away / opposite entrance becomes parallel | 2,100 m |
| Crossroad and bridge | 2,280 m |
| Forward entrance becomes parallel / opposite exit bends away | 2,460 m |
| Forward entrance merges / opposite exit taper begins | 2,760 m |
| Distant forward entrance via the rural bypass | 5,200 m |

The pattern repeats every 4,800 m, including negative world coordinates.

To change direction from the original carriageway, leave at 1.8 km, follow the single-lane exit, yield at the eastern junction, turn left across the bridge, and turn left again at the western junction to join the opposite carriageway. To continue in the original direction, use the direct entrance on the other side of the eastern junction. To visit the villages, follow the crossroad away from the bridge and turn onto the rural route. From the opposite carriageway, the procedure is mirrored. The western country road connects successive interchanges and remains drivable in both directions. The player controls all steering and speed.

## Geometry and markings

Each auxiliary section is 300 m long, including a 60 m taper and 240 m at full width. The single-lane ramps are 3.75 m wide outside the taper, with local widening at their junctions for turning clearance. Curved connectors extend a further 180 m in global progress. Separate lane edge markings, dashed auxiliary-lane boundaries, direction arrows, yield lines, yield signs and no-entry signs distinguish the ramps from the main carriageways and country road.

The bridge has a ten-metre-wide paved deck, a maximum road height of six metres, and a 0.55 m slab providing 5.45 m of central vertical clearance. Smooth approaches lead from ground level to the central span. Concrete supports sit outside both motorway carriageways. Shared sampled meshes create the visible deck and its Rapier triangle-mesh collision surface. Parapets and supports are separate solid colliders, excluded from wheel raycasts. The existing flat ground and motorway barriers remain below the bridge. Only the affected outer barriers are interrupted at entrance/exit ramps. The continuous western country road is eight metres wide.

Bridge colliders are streamed within the existing local collision window and are translated with the floating origin. The car's actual elevation is used for surface classification, recovery, enforcement and traffic interactions. Rain is sheltered below the central span, but not on top of it. Ground-level wet-road grip remains unchanged. Direction-aware world streaming, cruise assistance and recovery remain supported.

## Navigation and traffic

Open **More → Navigation map** to see both carriageways, the crossing, direct ramps and rural roads. Directional signs show the way to villages and motorway connections. Gameplay guidance is 30 km/h near the bridge junctions, 60 km/h on ramps and 100 km/h on open country roads. These dimensions and speeds are gameplay design choices, not a road-engineering specification.

Existing forward rural AI uses the new eastern exit, turns onto the crossroad and then onto the rural route; its movement around the turns is measured in world-space distance. The distant rural return also uses the new auxiliary-lane profile. The bridge, western road and other direct ramps are currently player-driven. Full AI junction routing and intersection conflict coordination are not implemented. Service-area ramp layouts are unchanged. The new Rapier regression tests must be exercised with the installed dependencies.

## Continuous eastern Landstraße (0.4.27)

Before the original distant motorway entrance, the main rural road now branches into a two-way continuation. It connects to the transverse Landstraße at the next interchange; the original motorway entry remains available. Both the western and eastern country roads are therefore continuous. Procedural hills and trees are checked against the full footprint of motorway, rural, scenic, interchange, garage and service-road geometry, and are relocated or omitted if obstructing a road.


## Straight transverse road and paired exits (0.4.30)

The road across the Autobahn continues straight beyond the eastern and western longitudinal roads, rather than ending at their junctions. Broad 45 m outer bends link alternating pairs of adjacent crossings on each side, forming continuous connections. The road surface, recovery bounds, terrain clearance, and schematic map use the same bands. Both motorway ramp junctions have coordinated traffic lights and right-hand stop lines, with a clearance phase between conflicting approaches. Forward rural cars and scheduled buses wait for green on the motorway exit. The other ramp and outer-road routes remain player-driven. The longitudinal country roads yield at the transverse crossing.

The distant forward entrance at km 5.2 now has a matching exit from the reverse carriageway. Its 300 m auxiliary section leads into a gradually curving connector to the western country road (650 m total). Drivers yield before joining the western road. The central median remains solid; the outer guardrail openings reflect the ramp geometry on both carriageways. The B5 tunnel remains a dedicated one-way garage exit, not a public motorway access road.


## Urban bridge corridors (0.4.31)

The transverse bridge road no longer feels like a short rural stub outside the interchange. Both the western and eastern sides now continue much farther as straight urban avenues. This gives the overpass a clearer destination and lets the player drive directly toward a larger city skyline instead of immediately facing a tight bend.

The visible city is decorative rather than a fully simulated street grid. It adds dense mid-rise and high-rise building clusters, secondary overpasses spanning the avenue, and animated ambient traffic on both city approaches. The existing drivable interchange, signals, recovery bounds and navigation map still use the shared road geometry; the added city traffic is a visual ambience layer and does not yet participate in collision or route planning.


## Drivable city districts (0.4.32)

The urban approaches are now connected to full street grids on both sides. See [City districts](city-districts.md) for the shared geometry, traffic lights, traffic simulation and current limits. This supersedes the visual-only city corridors described above.
