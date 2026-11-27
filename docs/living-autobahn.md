# Living Autobahn (0.2.0)

Historical release documentation. See [Intelligent Traffic](intelligent-traffic.md) for the current implementation.

The first traffic release introduces a living motorway without changing the player vehicle controller. All traffic is generated in TypeScript, with no external assets or services.

## Simulation

`Traffic` owns a fixed-step tick counter. Each of the six lanes is an independent deterministic stream of stable vehicle slots, each with a bounded spacing variation and seeded model/paint selection. Slot positions advance by `direction * speed * time`. Rendering samples the window around the player's global road coordinate; there is no ever-growing list of vehicles or simulation of distant traffic.

| Lane (in own direction) | Nominal speed | Nominal centre-to-centre spacing |
| --- | ---: | ---: |
| Right | 85 km/h | 160 m |
| Middle | 115 km/h | 185 m |
| Left | 145 km/h | 240 m |

Trucks are only generated in the right lanes. The 12 m slot jitter leaves at least 136 m centre-to-centre separation within a lane. Speed is constant within a lane in this release, avoiding catch-up without implementing car-following logic. The nominal speed refers to the longitudinal road coordinate; true world speed differs slightly on curves. The initial spawn area is clear of other traffic.

The sample window extends 160 m behind and 780 m ahead. The current parameters guarantee fewer than 48 vehicles in the window; 48 is the renderer allocation limit. Stable IDs and global progress keep traffic consistent across origin rebasing, pause/resume and road chunk streaming. The player recovery action does not reset the traffic clock. Vehicle poses use the same lane offsets as the road renderer, with the opposite carriageway reversed in direction.

## Rendering

`TrafficModels` converts road-relative poses into Three.js instance matrices. The original low-poly sedan, hatchback and truck are defined by reusable geometric parts: painted bodies, cabins, glazing, trim, tires, rims, lights, plates and shadows. Each type of part shares a single instanced batch, yielding at most ten traffic draw calls in the main render pass. No new meshes or materials are constructed per frame. Instance counts are reset to remove old vehicles; the buffers are allocated once. Frustum culling is disabled for these moving batches because their static bounds would otherwise become stale. Existing distance fog helps hide vehicles entering the far end of the sampled window.

## Scope and limitations

- Traffic does not change lanes, follow slower vehicles, or react to the player.
- Traffic has no Rapier colliders. The player can overlap or pass through traffic, even after using the recovery button. This is a visual traffic milestone, not a completed collision system.
- Trucks have a rigid visual tractor/trailer model; trailer articulation and moving wheels are not simulated.
- No traffic sound, mirrors, police or missions are included.
- The existing player vehicle and input code is unchanged. The HUD vehicle count indicates sampled vehicles, not the number actually visible through the windscreen.

## Acceptance checks

1. Run `npm install`, `npm test`, `npm run build`, then `npm run dev`.
2. On the start screen, open Driving settings and enable the frame rate display. Check the traffic count is positive and at most 48.
3. Start driving; watch passenger cars and trucks in all three lanes and oncoming traffic across the median. Check that vehicles face their direction of travel and remain aligned on curves.
4. Accelerate and pass right-lane traffic by changing lanes manually. Collision response is not expected in this release.
5. Pause while observing a nearby vehicle. Confirm its position stays fixed until resuming. Repeat with backgrounding the browser.
6. Drive several kilometres and verify there are no abrupt traffic jumps at origin rebasing boundaries.
7. Test iOS Safari and Android Chrome in landscape; compare FPS against v0.1.3 at the same graphics settings. The ten-batch budget is a design property, not a measured frame rate.

Automated coverage: deterministic population, lane placement, initial clearance, fixed-step motion, stable identity, pause semantics, bounded counts, spacing, origin rebasing and invalid coordinates. A separate Three.js test checks instanced rendering resources without WebGL; the Playwright smoke test checks traffic population and the performance HUD during a running game. The authoring environment cannot install npm dependencies, so the latter checks and visual acceptance remain pending.

## Next versions

- 0.2.1: individual desired speeds, acceleration, braking and car-following (IDM-inspired).
- 0.2.2: lane selection, overtaking and collision detection/response.
- 0.2.3: working mirrors.
- 0.2.4: engine and traffic audio.
