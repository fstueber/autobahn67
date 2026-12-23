# Realism update – 0.4.58–0.4.67

## Rendering

Surface pixels and normal maps are seeded, generated in local memory, mipmapped and shared. Road wetness is fed into PBR roughness and reflection intensity rather than a single colour change. The environment map is an original generated approximation, not a live reflection capture. The main directional light follows the floating world origin; High and Ultra use a bounded camera-following shadow camera. Automatic/Low/Medium leave expensive directional shadows disabled. The original spatial traffic, weather, car physics and transit clock do not depend on rendering resolution.

Façade meshes are grouped by style and storey count, not separate meshes for every window. Building footprints are authoritative from the city simulation. Hotel stair slabs, railings, openings and walkable surfaces share their floor coordinates. Low graphics quality uses fewer ambient sidewalk characters. People, traffic and route models remain pooled/streamed locally.

## Transport and movement

Regional trains use a fixed, sampled curved path through a passing loop and a separate surveyed bypass rail. Authority colours and destination/stop boards follow the same route clock or manual controller; the bypass is visible infrastructure, not an independently routed train. There is no physical shared-track signalling/interlocking, no user-controlled turnout or arbitrary train dispatch. New passenger exchange visuals follow stop dwell and the nearest side door; the player still boards/alights using the explicit door action, not an animated physical body crossing the gangway.

Hotels support two upper floors above the lobby. Locate the blue lift marker (cycles ground, 1, 2) or walk up a stair flight. The stair collision surface is a smooth sloped approximation to rendered steps. Other tower floors remain decorative. Pedestrians avoid solid ground-floor building footprints; the moving road-vehicle footprint also constrains player walking. There is not yet a full crowd navigation mesh, nor universal vehicle-versus-pedestrian physics.

## Further work

Hand-authored high-resolution assets, true reflections, physical rail switches and shared block occupancy, more complete shop/hotel interiors, full flight and marine physics, larger-scale traffic coordination, and broad GPU/mobile benchmarks remain future work. Existing original vehicle dimensions, map, routes, controls and play modes remain intact.
