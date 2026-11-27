# Solid guardrails

The original guardrails were rendered strips and posts only. The guardrail hotfix for 0.3.1 adds a fixed Rapier collision envelope for all three continuous barriers, including the central reservation. The AI traffic remains constrained to the lane network; the dynamic player chassis collides with the barriers normally.

## Shared geometry

`core/guardrails.ts` defines the road sample interval (4 m), the three lateral offsets and the common lateral projection. The renderer and physics use the same sample endpoints. Each solid cuboid is 0.16 m wide and 0.85 m tall; the height includes the posts and the lower gap beneath the beam. The cuboids overlap by 0.12 m at each end to avoid gaps on curves and at 160 m render chunk boundaries. The collision shape is intentionally simpler than the visual beam.

## Physics lifecycle

`GuardrailColliders` retains at most 123 fixed colliders (41 segments per barrier). It updates the active window when the player crosses a sample boundary, removes distant colliders, and translates retained colliders with the floating origin. Physics streaming is independent of rendering quality or frame rate. The chassis already uses continuous collision detection. Suspension raycasts exclude guardrails so a wheel does not ride on top of them. The barriers have zero restitution and modest friction, permitting glancing contact without a scripted bounce. Contact entry triggers the existing collision sound and dashboard message; persistent contact maintains the message without treating the rail as an AI car.

## Validation

Five dependency-free tests verify offsets, geometry, overlaps at seams, bounded streaming and rebasing. Two additional Rapier regression tests exercise high-speed contacts on all three barriers, reverse travel, recovery and origin changes. These integration tests must run with the pinned Rapier dependency installed; they were not executed in the authoring environment because the npm registry was unreachable.

Run `npm run test:unit`, `npm run test:physics` and `npm run build`. On a phone or desktop, drive into both sides at different angles, scrape along a guardrail, reverse into it and repeat after driving several kilometres. The collision should stop the car from crossing the rail without teleporting during ordinary contact. Extreme rollover recovery retains its pre-existing behaviour.
