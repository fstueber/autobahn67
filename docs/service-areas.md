# Service areas

## Driving through a station

The first exit begins at global motorway progress 800 m. Its parallel service road begins at 1,000 m and ends at 1,320 m. The forecourt begins 16 m into that road and closes 256 m into it. Subsequent stations repeat every 4.8 km in the existing branch network. Slow down to parking speed (approximately 10–20 km/h), turn right onto the apron, manoeuvre beside a pump and stop. The through lane remains open. Drive back along the service road and use the existing merge ramp. No teleport or separate scene is needed.

Each station has three double-sided fuel pumps, six marked 3.6 × 8 m fuel bays, six car spaces and two truck spaces. The canopy, supports, islands, pumps and shop are solid. The kiosk is explorable on foot after safely parking the car. Refuelling is implemented; payments remain planned. AI visitors share fuel bays, parking and workshops (see [Station traffic](station-traffic.md)). Roadside assistance is unchanged.

The trip label shows SERVICE on the branch, STATION on its expanded apron, and PUMP when the car centre meets a bay's approximate footprint clearance. PUMP is an informational label, not proof of a stopped, aligned vehicle or permission to refuel. The refuelling system checks actual heading, speed, ignition, parking state and AI occupancy.

## Both carriageways

Since v0.4.25, the same service layout is available in both motorway directions. The opposite-side service area is oriented for decreasing global progress: at the first junction its service road starts at 1,320 m and ends at 1,000 m, with an exit approach beginning at 1,520 m. Follow the signs on the right in your direction of travel. Both stations have independent occupancy, bay IDs, AI parking and merging, kiosk visits and roof shelter. No additional dependencies are required.

## Geometry and streaming

`core/road-network.ts` defines the expanded right paved edge with 24 m smootherstep tapers. Both road strips and guardrail chords sample it on the existing 4 m grid. The old outside service-road rail is displaced outward instead of blocking access. Recovery bounds use the expanded right boundary, allowing legitimate forecourt manoeuvring beyond the former 45 m offset limit.

`core/service-area.ts` defines deterministic facility boxes, stable bay IDs and sign placement in global coordinates. Boxes share world-space poses and dimensions between `rendering/service-models.ts` and `physics/service-colliders.ts`. The renderer groups boxes into one instanced batch per occupied chunk, using shared resources and two reusable sign materials. Each object's centre assigns it to exactly one half-open chunk. Collision bodies stream for nearby stations on both sides; the combined budget is bounded by `STATION_PAIR_MAX_SOLIDS`. They are fixed, excluded from suspension raycasts and rebased when the physics origin shifts. The existing contact path handles damage, notifications and audio. Decorative surfaces and parking markings are non-solid.

## Verification

Run `npm install`, `npm test`, `npm run build` and `npm run dev`. The dependency-free tests cover widening and continuity, rail alignment, recovery bounds, geometry footprints over 41 stations, bay lookup and chunk ownership. Two additional Rapier tests cover driving into the expanded area and pump collision feedback with origin rebasing. The latter, the full build and rendering tests require dependency access and have not been run in the release environment. Verify on a phone that the forecourt can be entered and exited without collision or recovery, that bays can be reached and that the shop and pump bodies cannot be driven through.
