# Living service areas (0.4.11)

## Driving

Take the first service exit at 800 m and follow the service road to the forecourt (starting at 1,016 m). AI passenger cars occupy four to six of the six marked fuel bays when the area loads. Some cars wait for their turn. Choose an unoccupied bay; if all pumps are busy, wait safely with the simulation running. The compact dashboard shows the free-bay count when no higher-priority warning is active; the More panel also displays station availability. An occupied bay cannot start or continue refuelling.

AI drivers initially stay 30–75 simulated seconds; newly admitted visitors stay 25–60 seconds. A completed departure grants the player a 12-second assignment grace period before a waiting AI visitor can reserve a bay. The player can enter a bay before an approaching AI visitor, which yields to the player's footprint. Resume the game to advance station traffic; pausing and refuelling do not advance AI time.

## Parking and workshops

Six perpendicular car parking spaces and two 3.8 × 19 m truck spaces are situated upstream of the pump aisles. The forecourt starts 16 m into the parallel service road rather than 64 m. Two car spaces, one truck space and one workshop bay are assigned to rotating AI visitors; the other spaces are not assigned to AI. At load time the player's footprint takes priority over initial visitors. Car stops last 35–75 seconds, truck stops 70–110 seconds and workshop stops 50–90 seconds, plus any waiting for a clear manoeuvre. Cars reverse out of their parking or workshop destination before driving forward; trucks use a forward-only departure. Drivers wait for obstructions and slow down in wet weather. The More panel shows free spaces and workshop bays. An occupied workshop cannot start or continue repair. As with fuel, resume the game to let the other visitors finish their stops.

`traffic/station-visits.ts` samples deterministic curves in global road coordinates by arc length. The same pose is supplied to the traffic renderer and physics proxies. A bounded forecourt scheduler alternates fuel manoeuvres and facility visitors, rotates arrival assignments and limits simultaneous exit traffic. Physical occupation is checked separately from AI reservations; the player can enter a reserved bay before the arriving visitor. A driver who blocks the through lane may delay other manoeuvres until the lane is clear.

## Architecture

`traffic/station-traffic.ts` is a fixed-step station-local state machine with incoming, waiting, approach, fuel, leave, exit and merge phases. It streams one nearby station at a time. Arrivals are generated locally on the exit ramp outside the visible traffic window; they are not selected from the existing motorway fleet. The two forecourt bypass aisles share the station geometry. One car manoeuvres between the waiting area and fuel bays at a time, with at most two cars on the exit route. AI stays at parking speed near the pumps, slows in wet weather, yields to obstructions and joins the motorway only after checking forward and rear clearance. Motorway followers treat a merging visitor as a leader. Vehicles retain their identity when joining the motorway. The extra budget is twelve station vehicles, separate from the 48 motorway vehicles; the instanced renderer supports both. Audio, mirrors, collision proxies and visual wet-road effects use the combined scene fleet.

The existing fuel interlocks are preserved. `Car.setPumpOccupancy` injects live occupancy into the existing access checks, including `Car.refuelAtPump` and `RefuellingSession`. The same live occupancy callback also guards `Car.workshopAccess` and `Car.repairAtWorkshop`. A reservation prevents two AI cars from selecting the same bay but does not prevent a player who reached the bay first from refuelling safely.

The station state is session-local and is regenerated when streamed out and revisited. Parking represents rest or shop stops; there are no animated pedestrians, AI purchases, trucks at pumps, multi-car queue lanes or economy in this release. Collision response uses the existing kinematic AI policy, not independent full rigid-body simulation for each visitor.

## Verification

Run `npm run test:unit`, `npm run test:physics`, `npm run test:rendering` and `npm run test:browser`. For manual acceptance, drive into a busy station, observe cars leaving and arriving, park in a free bay, refuel, resume and merge. Check parked cars and trucks, reverse-out manoeuvres and that an occupied workshop denies service. Check that an occupied pump cannot deliver fuel, cars stop for the player, mirror views show them, and the cockpit remains minimal. The full integrated checks require the project's npm dependencies.
