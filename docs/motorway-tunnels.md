# Motorway tunnels

Version 0.4.24 adds cut-and-cover tunnels to both Autobahn carriageways. The existing road stays at ground level, with a solid roof and dividing wall and a landscaped cover above it. This is a continuous route through the same streamed world, not a separate scene or loading transition.

## Driving through a tunnel

The first entrance is at kilometre 2.880 and the exit is at 3.360. Tunnels repeat every 9.6 km in both directions. Follow the motorway as usual; there are no new driving controls. Both bores retain three lanes and the existing barriers. The speed limit is 100 km/h, and the dashboard advises switching on low beams if the headlights are off. Open More → Navigation map to see the tunnel in the current road network.

## Geometry and lighting

| Property | Value |
| --- | --- |
| Tunnel length | 480 m along the road axis |
| Bores | 2, separated by a concrete wall |
| Lanes per bore | 3 |
| Clear structural height | 5.8 m |
| Roof top | 6.4 m above the roadway |
| Ceiling light spacing | 16 m |
| Speed limit | 100 km/h in both directions |

Rendering and collision detection consume the same closed swept wall and roof mesh, aligned to the global 160 m road-chunk grid. Suspension rays continue to use the flat ground; they exclude the shell. The collider window allocates at most three nearby sections and rebases them with the floating origin. The shell's portals are open and the tunnel avoids service ramps and interchanges. Lamps are instanced and six reusable local point lights illuminate the nearby interior without a new render pass. The landscaped cover is decorative rather than a drivable surface.

## Weather and traffic

The tunnel roof blocks direct rain and new windscreen droplets, while rain remains visible outdoors. The middle of the tunnel uses a dry road material, normal dry grip and no wet-road spray. A 24 m transition near each portal models wet tires tracking water inside; road-grip and spray factors vary continuously. The rendered asphalt uses a simpler dry surface material throughout the covered section. Natural light fades near the portals. Normal AI drivers follow the existing lanes through both bores and anticipate the posted speed limit. New heavy-rain skids cannot start in the tunnel or immediately before entering it. Existing breakdown and collision systems remain active.

## Scope and testing

This version skips 0.4.23 and does not add underground pedestrian exploration. The first tunnels are ground-level cut-and-cover structures; bored mountain tunnels, changing road grades, emergency exits, fans, lane-control signals, tunnel-specific incidents and reverberation are not implemented. Portal lighting is an approximation using shared scene lighting. The regression suite checks negative and positive progress, open portals, lane clearance, chunk seams, rain, speed signs, traffic and wetness. New Rapier and Three.js integration tests require the project's installed dependencies.
