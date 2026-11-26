# Driving calibration (0.1.1)

## Model and coordinates

The simulation advances at 60 Hz. +X is right, +Y is up and -Z is forward. Rapier raycast wheels use +X axles and downward suspension rays. Positive engine force produces forward traction; negative rotation about +Y turns the front wheels to the right. These conventions are covered by headless integration tests, which must run before this calibration is accepted.

| Parameter | Initial calibration |
| --- | ---: |
| Chassis mass | 1350 kg |
| Wheelbase | 2.64 m |
| Wheel radius | 0.33 m |
| Peak engine torque | 260 N·m |
| Wheel-power ceiling | 125 kW |
| Maximum speed governor | 190 km/h |
| Gear shift minimum interval | 0.45 s |
| Shift torque interruption | 0.15 s |
| Full-pedal brake target | 7.5 m/s² |
| Front/rear brake bias | 60/40 |
| Maximum low-speed steering angle | 0.48 rad |
| High-speed steering lateral acceleration design limit | 4.8 m/s² |
| Asphalt rolling resistance coefficient | 0.012 |
| Off-road rolling resistance coefficient | 0.065 |
| Aerodynamic resistance factor | 0.40 N/(m/s)² |

The steering-angle limit is `min(0.48, atan(wheelbase * 4.8 / v²))`, with a progressive input curve. It limits the nominal bicycle-model acceleration; it is not a guarantee of actual tire grip. The road curvature is now low enough to fit inside this limit at maximum speed. No lane snapping or lane following is applied. The player must steer through the curves.

The engine applies force to two rear wheels based on torque, gearing, transmission efficiency and the wheel-power ceiling. A soft governor reduces power near 190 km/h and a hard velocity cap acts as a safeguard. Drag opposes planar velocity, including when the driver releases the accelerator. Rapier accepts brake impulse limits rather than forces, so these are converted using the fixed timestep. The braking target and all physical coefficients are provisional, not measurements.

The right shoulder is drivable; grass reduces grip and drive force and adds rolling resistance. Guardrails still have no physical colliders. Recovery resets speed, orientation and steering without counting a teleport as distance. Floating-origin rebasing preserves the global road coordinate.

## Verification

| Command | Purpose | Authoring environment result |
| --- | --- | --- |
| `npm run test:unit` | Pure calibration tests | 14 passed |
| `npm run test:physics` | Real Rapier/WASM, no graphics | Blocked: npm dependencies unavailable |
| `npm run check` | Complete TypeScript verification | Blocked: npm dependencies unavailable |
| `npm run build` | Production build | Blocked: npm dependencies unavailable |
| `npm run test:browser` | Playwright desktop/mobile Chromium | Not run; requires production build |

The pure driving and input source modules also passed strict TypeScript checking. The complete project must be validated with installed dependencies. Run `npm install`, then `npm test`, `npm run build`, `npx playwright install chromium`, and `npm run test:browser`. Do not interpret a passing pure model test as evidence of real vehicle behaviour.

## Acceptance checklist on physical devices

- Start from rest on the right lane. The car accelerates forward and the speedometer and gear display respond.
- At low speed, steer left and right; the view and movement must match the input direction.
- At motorway speed, make a smooth lane change without sudden yaw or rolling over. Drive through a bend without lane assistance.
- Release the steering wheel; it returns to the centre smoothly without oscillation.
- Release the accelerator; speed decays progressively. Brake from motorway speed and confirm the car stops without reversing. Press both pedals; braking must win.
- Drive across the right shoulder, then onto grass; verify the expected change in grip and acceleration.
- Hold steering and accelerator with separate thumbs. Cancel a touch, rotate the device, leave the browser and resume; no pedal should remain stuck.
- Use the road recovery button. Confirm that distance does not jump and steering is reset.
- Drive past multiple streamed road chunks and the 2048 m origin boundary; check for visible jumps, road seams or physics instability.
- Test iOS Safari and Android Chrome in landscape. Check comfortable control reach, legibility, sustained frame rate and heat over several minutes.

Record observed acceleration, braking distance, top speed and feedback before changing the parameters again. The physical-device checklist has not been completed in the authoring environment.

## API references

- Rapier 0.18.2 vehicle controller declarations: https://app.unpkg.com/@dimforge/rapier3d@0.18.2/files/control/ray_cast_vehicle_controller.d.ts
- Rapier JavaScript vehicle controller guide: https://rapier.rs/docs/user_guides/javascript/vehicle_controller/
