# Living petrol stations (0.4.10)

## Driving

Take the first service exit at 800 m and follow the service road to the forecourt (starting at 1,064 m). AI passenger cars occupy four to six of the six marked fuel bays when the area loads. Some cars wait for their turn. Choose an unoccupied bay; if all pumps are busy, wait safely with the simulation running. The compact dashboard shows the free-bay count when no higher-priority warning is active; the More panel also displays station availability. An occupied bay cannot start or continue refuelling.

AI drivers initially stay 30–75 simulated seconds; newly admitted visitors stay 25–60 seconds. A completed departure grants the player a 12-second assignment grace period before a waiting AI visitor can reserve a bay. The player can enter a bay before an approaching AI visitor, which yields to the player's footprint. Resume the game to advance station traffic; pausing and refuelling do not advance AI time.

## Architecture

`traffic/station-traffic.ts` is a fixed-step station-local state machine with incoming, waiting, approach, fuel, leave, exit and merge phases. It streams one nearby station at a time. Arrivals are generated locally on the exit ramp outside the visible traffic window; they are not selected from the existing motorway fleet. The two forecourt bypass aisles share the station geometry. One car manoeuvres between the waiting area and fuel bays at a time, with at most two cars on the exit route. AI stays at parking speed near the pumps, slows in wet weather, yields to obstructions and joins the motorway only after checking forward and rear clearance. Motorway followers treat a merging visitor as a leader. Vehicles retain their identity when joining the motorway. The extra budget is eight station vehicles, separate from the 48 motorway vehicles; the instanced renderer supports both. Audio, mirrors, collision proxies and visual wet-road effects use the combined scene fleet.

The existing fuel interlocks are preserved. `Car.setPumpOccupancy` injects live occupancy into the existing access checks, including `Car.refuelAtPump` and `RefuellingSession`. A reservation prevents two AI cars from selecting the same bay but does not prevent a player who reached the bay first from refuelling safely.

The station state is session-local and is regenerated when streamed out and revisited. This is a simplified traffic simulation; there are no AI fuel purchases, shop visits, trucks at pumps, multi-car queue lanes or economy in this release. Collision response uses the existing kinematic AI policy, not independent full rigid-body simulation for each visitor.

## Verification

Run `npm run test:unit`, `npm run test:physics`, `npm run test:rendering` and `npm run test:browser`. For manual acceptance, drive into a busy station, observe cars leaving and arriving, park in a free bay, refuel, resume and merge. Check that an occupied pump cannot deliver fuel, cars stop for the player, mirror views show them, and the cockpit remains minimal. The full integrated checks require the project's npm dependencies.
