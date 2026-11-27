# Cruise control

Version 0.3.3 adds three session-local longitudinal driving assistance modes. They are game mechanics, not a real-world driver assistance or emergency braking system. The driver always steers and can brake at any time.

## Controls

Open the Cruise bank alongside Drive and Lights. The mode button cycles CC (conventional), ACC (adaptive) and LIM (limiter). SET captures current speed, RES resumes the saved target, OFF cancels assistance, and +/− adjust the target in 5 km/h increments. Changing modes clears the target. The dashboard shows the target in km/h, whether assistance is active, and GAP, HOLD or GAS when applicable. The SET button's pressed state indicates active assistance.

Keyboard: C cycles mode, T sets, Y resumes, U cancels, +/− adjust the target (also numeric keypad). Keyboard shortcuts work regardless of the selected control bank.

## Modes

- CC regulates throttle and service brakes to approach the target. It requires at least 30 km/h when activated and does not react to other traffic.
- ACC also considers the nearest forward-moving vehicle in the current lateral corridor (including a vehicle crossing into it). It targets a nominal 1.8 s time gap plus 4 m, limited by closing-speed and maximum-braking approximations. At standstill behind a stopped leader, it holds the brakes until RES or explicit manual takeover. It never steers or changes lanes.
- LIM caps driver-requested throttle near the target; it neither accelerates by itself nor applies brakes. It may be configured at rest (SET captures 30 km/h minimum). There is no hard velocity clamp, so impacts or other forces can exceed the limit.

The targets range from 30–190 km/h. SET and RES require D, running engine, fuel, no parking brake, no manual brake and a forward road-aligned chassis. Manual gas temporarily overrides CC/ACC; when ACC is holding, gas instead cancels assistance. Manual brake cancels CC/ACC; LIM remains armed but braking always takes priority. Pause, return to road, recovery, collision, engine shutdown, gear/parking operations, off-road or incompatible heading cancel assistance. Resuming the game does not reactivate it. Targets are retained on cancellation but not across reloads.

## Implementation

`src/core/cruise.ts` is a pure state machine and controller. The fixed-step game loop passes it normalized manual controls, vehicle telemetry and an optional leading vehicle. The returned throttle and brake inputs use the ordinary Rapier vehicle, automatic gearbox, fuel and audio paths. Throttle is estimated from bounded proportional acceleration and the existing drivetrain force and resistance models; braking is bounded to 60% service-brake input. The controller requests no more than 1.4 m/s² acceleration and 4.5 m/s² deceleration, subject to real simulated traction and power availability. These are requests, not measured acceleration guarantees.

`src/traffic/cruise-leader.ts` searches the existing bounded traffic population for same-direction vehicles within 180 m, using bumper clearance and continuous lateral offsets. It does not allocate physics objects or add rendering passes. It is not a general obstacle sensor: guardrails, oncoming cars, sudden cut-ins, stopped objects outside the corridor and other hazards require manual braking. Collision response remains the responsibility of Rapier.

## Verification

`npm run test:unit` covers activation, target limits, manual overrides, standstill hold, eligibility, leader selection and a simplified longitudinal closed-loop simulation. `tests/browser/drive.spec.ts` includes all three cockpit control banks and a limiter lifecycle regression. The dependency-based production build and integration tests need a local npm install; verify speed settling, braking distances and ACC stop/resume on real devices before relying on the tuning.
