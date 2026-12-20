# Scheduled AI buses

Both the car and player-driven bus encounter independent scheduled regional buses. All services use the simulation clock and stop when the game is paused.

| Line | Stops (forward direction) | Livery |
| --- | --- | --- |
| 201 | Waldheim → Sonnenfeld → Mühlenbach | Teal |
| 202 | Sonnenfeld → Mühlenbach → Falkenried | Orange |

AI buses leave the existing motorway, follow the Landstraße, stop at each marked village stop, and return to the motorway. Two services overlap in Sonnenfeld and Mühlenbach. Initial dispatch slots are at simulation seconds 0 and 120, with a nominal 600-second headway per line. Dispatch is deferred if the start is visible to the player, obstructed, or the four-bus fleet is full. Arrival targets are 150 seconds after actual dispatch and every 360 seconds thereafter. A bus completes passenger exchange and holds until at least ten seconds after its target arrival before closing its doors. A late bus does not skip stops to catch up.

AI uses the same passenger and door state machine as the player, with unique rider IDs for each run. Buses have 12 m × 2.55 m collision proxies, follow traffic, slow for weather and speed limits, yield near merging traffic and respect village signals. Stop displays show up to two active arrivals, including the player service where applicable. ETAs are estimates based on distance and scheduled holds, not guaranteed predictions. No arrival is advertised for a service that has not been dispatched. The same models are reused for the four AI slots, with animated doors, visible passengers and destination signs.

## Current limitations

AI services are forward-only on the initial four villages; the existing player line still runs in both directions. The fleet is simulated independently of streaming, but the normal AI traffic around it is streamed around the player. Completed buses leave service and retire outside the player's visible area, rather than turning around in a depot. The lane-following model is kinematic, not a fully articulated rigid-body bus driver; clearance through tight junctions and interaction with crossing/merging traffic still require real browser and physics validation. Waiting passengers are allocated per service, not a shared stop-wide demand simulation. No additional libraries are required.
