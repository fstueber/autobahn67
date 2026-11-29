# Refuelling (v0.4.2)

## Playing

Take the first Rastplatz exit after 800 m and follow the service road into the paved station forecourt. Choose a free yellow fuel bay and park lengthwise, facing either direction. When all bays are busy, wait in the forecourt with the game running; AI visitors leave after their simulated stops. Stop the car, select P or apply the parking brake, and switch off the engine (P or N, hold the brake, tap STOP). Pause the game when the PUMP message offers refuelling. Select 5, 10, 20 litres or Fill tank and press Start refuelling. The display shows delivered litres and tank capacity. Stop refuelling at any point or wait for completion. Resume drive, start the engine in P/N with the brake held, select D and release the parking brake if engaged. All petrol is free until the economy milestone.

## Implementation

`pumpAccess` uses actual global chassis position and heading, an uprightness check, a 15° heading tolerance in either direction, a rotated footprint check, speed below 0.5 km/h, P or parking brake, engine off and available tank capacity. An occupancy check rejects AI-occupied bays, including during delivery. `Car.refuelAtPump` rechecks the current bay and access before mutating `FuelTank`. `RefuellingSession` is a dependency-free transaction state machine; it meters delivery at 2 L/s, clamps to requested litres and capacity and binds delivery to one stable bay identifier. The controller clamps elapsed frame time to 100 ms, and does not simulate driving while delivering fuel. No catch-up fuel is delivered after interruption. Stopping retains delivered litres; no separate fuel wallet or automatic engine start. Range updates immediately while historical consumption and damage are unchanged.

The pause menu contains the pump controls only when the car is within a detected bay. Ineligible positions show an instruction. Resume and emergency services are disabled during delivery. Escape stops delivery before allowing resume. Loss of focus, visibility, orientation, fullscreen or graphics context stops the pump, and the player must explicitly start a new transaction. Pump noise uses one reusable filtered-noise voice in the existing Web Audio graph and respects volume and mute settings. The audio context suspends at completion or cancellation.

Fuel is session-local. Workshop services, prices and money remain deferred. Pump audio and flow rate are gameplay approximations. The actual Rapier and Three.js integration requires local runtime verification.
