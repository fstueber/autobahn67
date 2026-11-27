# Vehicle operation

Version 0.3.1 introduces the automatic selector, ignition and parking brake. All state is session-local. A new journey starts with the engine running and D selected, as in earlier versions. Start/Resume still controls the game simulation, not the ignition.

## Controls and interlocks

| Action | Requirement | Effect |
| --- | --- | --- |
| P (park) | Accelerator released, planar speed below 1 km/h | Suppress drive torque and apply holding brakes |
| R (reverse) | Accelerator released, planar speed below 1 km/h | Negative drive force, governed to 25 km/h |
| N (neutral) | Accelerator released, including while moving | Disconnect drive torque |
| D (drive) | Accelerator released, planar speed below 1 km/h | Forward automatic six-speed transmission |
| Start/stop engine | P or N, stopped, service brake held; fuel required to start | Toggle ignition; engine-off RPM and fuel flow are zero |
| Parking brake | Stopped; service brake additionally required to release | Suppress propulsion and hold all service brakes |

Selecting the existing gear is a no-op. Interlocks use actual planar velocity and current input, not rounded dashboard speed. The service brake overrides throttle independently of gear and ignition. Park and parking brake are simplified wheel-brake holding modes, not a simulated mechanical parking pawl or rear-only handbrake. Neither can be engaged at motorway speed.

Touch: release GAS and tap the selector directly. Hold BRAKE with one thumb for ignition or parking-brake release. The six controls own pointer gestures separately from the pedals; secondary touch releases do not depend on synthesized click events. Keyboard: S or Down for brake; digits 1–4 map to P/R/N/D (P/R/N letters also work); I for ignition; B for parking brake. Rejected operations retain state and show a short notification. In landscape and portrait each button has a 44 × 44 CSS pixel touch target.

## Physics and fuel

`VehicleOperation` owns the selector, ignition and parking brake and is independent of the DOM and Rapier. `Car` projects planar velocity onto the chassis-local forward axis to determine reverse motion. R uses reduced first-gear torque with a 25 km/h governor, and actual reverse velocity is capped at that value. D retains the existing automatic shifting and torque model. The raycast wheels apply signed force, and the same steering model operates in reverse. There is no reverse camera; existing mirrors continue to work. P and N allow free engine revving (850–4500 RPM), without wheel torque. Neutral and ignition-off coasting do not apply the in-gear engine-braking term. Fuel burn is zero when off; unloaded revs consume fuel, with no overrun cut in P/N. Exhaustion turns ignition off. Existing stopped roadside assistance adds 5 L and restores engine operation; ordinary recovery preserves the current fuel, ignition, selector and parking brake.

## Audio

A successful manual start plays a short filtered procedural noise burst on the existing engine bus; no sample files or new AudioContext are needed. The engine mix is silent at zero RPM; road and traffic sounds continue while coasting. Manual changes into P/N/R do not trigger the automatic shift sound. The starter is cleared on pause/recovery. Ignition is instantaneous; there is no starter delay or battery simulation yet.

## Acceptance and validation

- Run `npm test`, `npm run build`, and `npm run test:browser`.
- On a phone, start driving, brake to a stop, release the pedals and select R. Reverse and steer, then stop and select D. Verify rejected changes when moving.
- Park, engage the parking brake, stop the engine, confirm RPM and fuel consumption stop, restart and release the parking brake with the pedal held.
- Verify pausing and recovering do not unexpectedly change the vehicle state, and that the starter and existing audio respect mute.
- Verify two simultaneous touches on real iOS Safari and Android Chrome, reverse motion/steering, and interaction with traffic collisions.

Verified in authoring environment: 83 pure unit tests, strict dependency-free TypeScript, and static Chromium layout at six viewports. Full dependency-based build and tests are blocked by npm DNS access. Reverse physics, integrated UI interactions and physical-device behaviour remain unverified.
