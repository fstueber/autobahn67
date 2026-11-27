# Traffic Interaction (0.2.2)

## Lane changing

The longitudinal Intelligent Driver Model from 0.2.1 remains in use. Drivers now evaluate adjacent lanes every 30 fixed ticks (2 Hz). A simplified MOBIL-inspired policy compares predicted IDM acceleration before and after the move, checks predicted front/rear clearance over the manoeuvre, limits the braking imposed on the target lane's follower, and adds a small preference for keeping right. Trucks can use the right and middle lanes; other cars may use all three. The desired speed belongs to the driver, not the destination lane.

A lane change consists of 0.7 seconds of advance indication, a 3.2-second smoothstep lateral movement, and a five-second cooldown. Both lanes are reserved from the moment the decision is made. Sequential reservations prevent two candidate vehicles from making conflicting moves based on the same empty gap. During a change, the more restrictive of the two leaders controls longitudinal acceleration. Front-to-back longitudinal integration applies a conservative bumper-gap guard for AI traffic. The same road-relative position and heading feed the renderer and collision proxies. The 48-vehicle global cap is unchanged; lane populations may redistribute.

Turn indicators blink using the fixed simulation clock, freeze when paused and clear at completion. Front and rear amber lamps use one additional instanced rendering batch, for eleven traffic batches in total. This is a simplified driver model, not a certified road traffic simulator. AI lane changes may be slow or conservative when both lanes are congested. The player remains in continuous manual control; an abrupt player cut-in is not guaranteed to be avoidable.

## Physical contacts

The player remains a dynamic Rapier raycast vehicle. AI vehicles within 120 longitudinal metres receive position-based kinematic bodies, with cuboid colliders matching the approximate visual dimensions. Bodies are created and removed as vehicle IDs enter and leave this radius. Traffic moves first, then the proxy target poses are updated before the player physics step. The player chassis uses CCD, low-restitution contacts and post-contact angular damping. Suspension raycasts exclude kinematic vehicles as well as dynamic bodies. Floating-origin rebases move existing proxy bodies to the new coordinate system before setting their next target, rather than interpreting the rebase as a high velocity.

Contact entry triggers a 1.5-second dashboard notice. The affected AI vehicle loses 20% of its current speed and yields for 1.5 seconds. This is arcade feedback, not a momentum-conserving two-dynamic-body collision. There is no vehicle damage, crash scoring, injury, debris or forced game over. Existing return-to-road recovery clears AI within 20 metres to reduce immediate repeat collisions. Guardrails use solid fixed colliders as of 0.3.1+guardrails.1. Collision volumes approximate visual bodies, so precise shape contacts and extreme impact behaviour require calibration.

Rapier integration uses position-based kinematic targets and contact manifolds as described in the upstream documentation: https://rapier.rs/docs/user_guides/javascript/rigid_bodies/ and https://rapier.rs/javascript3d/classes/World.html . The installed version is pinned to 0.18.2; compilation and runtime testing against that package are required.

## Validation and device acceptance

- `npm run test:unit`: 50 tests passed, including a five-minute reserved-lane clearance simulation, indicator timing, lane decision safety and contact-yield feedback.
- Strict TypeScript checking of pure core, input and traffic modules passed.
- `npm run test:physics`: three new tests for stopped traffic, adjacent/distant vehicles and origin rebasing; not run in authoring environment.
- `npm run test:rendering`: one new indicator color/batch test; not run in authoring environment.
- Full build and browser tests are blocked by npm registry DNS failure.

On a real phone, observe overtaking in each direction, check turn signal direction and timing, follow a truck, brake behind traffic, deliberately make a low-speed contact in the game, verify that the dashboard notice appears and the player cannot simply pass through the model, test a high-speed contact and recovery, and drive beyond the floating-origin boundary. Verify stable frame rate and controls during traffic density changes. Tune contact parameters if the game feels too harsh or cars become trapped. Mirrors and audio are separate upcoming releases.
