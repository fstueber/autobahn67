# Road network

## Coordinates and topology

The forward motorway and its opposite carriageway retain their existing global longitudinal coordinate `progress` and normal lateral offset. `junction(id)` describes a connected branch on the right side of the forward motorway: exit → service road → entrance. Junction IDs are stable, including negative progress. The model is deliberately a restricted parallel-road topology, not yet a general graph of arbitrary intersections. No elevation changes are introduced.

| Parameter | Value |
| --- | ---: |
| First exit progress | 800 m |
| Junction interval | 4,800 m |
| Exit/entrance ramp length (each) | 200 m |
| Central service road length | 320 m |
| Entire junction length | 720 m |
| Service road width away from tapers | 4.5 m |
| Service centre offset | 30 m |
| Guardrail sample grid | 4 m |
| Physics guardrail budget | 205 colliders maximum |

`serviceSection` uses a quintic smootherstep curve for the lateral ramp geometry. Centre, slope and curvature join continuously at the endpoints. The entry and exit surfaces meet the existing shoulder. They separate from the motorway as they move away from its edge. `roadSurface` identifies motorway, opposite carriageway, service pavement and grass. Actual vehicle forces are unchanged; service pavement uses the same grip as the motorway. Vehicle recovery retains the existing return-to-motorway behaviour. The car is never switched to an artificial lane-following mode.

## Barriers and world streaming

`guardrailSpans` returns endpoint offsets for each 4 m global segment. The renderer and Rapier consume the same spans. The median and opposite outer rail are unchanged. The right outer rail follows the service branch continuously. The motorway-side rail and branch inner rail are added only when the branch is sufficiently separated; the exit and entrance openings contain no old motorway rail. Roadside delineators and vegetation are shifted outside the branch. No new runtime dependencies or separate WebGL rendering contexts are needed.

The existing guardrail streaming window covers approximately 80 m ahead and behind. Its maximum allocation increases from 123 to 205 fixed colliders where five barriers run in parallel. Existing floating-origin shifts and collision handling also apply to the new geometry. The road meshes remain grouped into 160 m chunks.

## Player experience

The first advance sign appears 200 m before the exit, followed by an exit sign near the opening and service and entrance signs on the branch. Slow down, steer right into the exit and follow the road. The trip label changes to SERVICE when on the branch outside the motorway shoulder. Cruise assistance is disabled on the service road; manually check mirrors and merge. AI remains on the motorway and still responds to the player near the merge. The road remains open in both directions for manual manoeuvres; reverse and parking work as before. No AI service-road routing or parking is implemented.

## Validation

- Unit tests cover repeatable junction IDs, connected endpoints, smooth transitions, surfaces, shared barrier spans, origin rebasing, bounds and sign streaming.
- Headless Rapier regression crosses the old guardrail position and checks normal grip on the branch. Run `npm run test:physics` locally to verify it.
- Manual acceptance: drive through the first exit at moderate speed; remain on pavement without a collision warning; stop, reverse, and resume; merge manually; verify the main and branch rails are solid and the opposite carriageway is still separated. Repeat across a floating-origin shift.

This release does not include petrol stations, parking lots, refuelling or repair transactions. These are planned for the following service-area iterations. Geometry and speeds are gameplay calibrations, not road engineering specifications.
