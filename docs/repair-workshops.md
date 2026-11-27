# Repair workshops (0.4.3)

Each existing service area has a two-bay, open-front garage signed WERKSTATT. Drive past the fuel canopy and shop at parking speed, turn into the workshop approach and enter a blue marked bay. The first workshop's bay centres are at global progress 1,217 m. Reverse out of the same entrance after service; the rear and side walls are solid. Two truck parking spaces have moved to the front of the forecourt to make room.

## Service workflow

1. Park lengthwise in either 4 × 8 m bay, facing forward or backward.
2. Stop (actual chassis speed below 0.5 km/h), select P or engage the parking brake and switch off the engine. Ignition still requires P/N and the service brake.
3. Open Pause. The workshop inspection displays condition, coolant, engine power and tire grip. Select Start repair if work is required.
4. Full service repairs condition at 12.5 percentage points/s and cools at 10°C/s, in parallel. Condition reaches 100%; coolant above 85°C is cooled to 85°C, never warmed. Thermal shutdown clears when full repair and cooling are complete.
5. Resume, explicitly start the engine, release any parking brake, select reverse or drive as appropriate and leave the workshop.

Service is free in this milestone. An undamaged car at or below 85°C does not need service. Repairs never add petrol, reset consumption or trip distance, or start the engine. Emergency roadside repairs still restore at least 75% condition and cool the engine; ordinary recovery preserves damage.

## Implementation

`core/service-area.ts` generates two stable repair bay IDs and five solid workshop boxes per station (roof, three longitudinal walls, rear wall). Markings and fascia are decorative. Existing instanced rendering and streamed collision geometry share these definitions. `core/workshop.ts` checks alignment, rotated chassis footprint, parking and ignition and binds a `WorkshopSession` to one bay. `Car.repairAtWorkshop` rechecks the actual pose on every increment and applies work to `VehicleCondition`. Only active foreground service time counts, with frame steps capped at 0.1 seconds. The progress display represents work performed relative to the initial duration estimate. Cancellation retains actual completed work; a new session starts from current condition. Resume and other services are disabled during active delivery/repair; backgrounding, blur, orientation/fullscreen changes, graphics interruption and Escape stop active work. A reusable procedural tool noise uses the existing effects bus and pause/mute lifecycle.

## Validation

152 unit tests pass, including nine workshop tests and clear entrance geometry checks at 41 stations. Static Chromium layout checks pass at six viewport sizes for both the workshop and existing pump panel. Native strip-only syntax validation passes for 59 source/test files; strict checking of dependency-free modules passes. A Rapier regression and a browser layout regression are included. Full dependency-based build and integrated tests require npm dependencies that are unavailable in the authoring environment. Verify drive-in/reverse-out, contacts, inspection and interrupted repair on a real device.
