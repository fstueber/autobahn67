# Intelligent Traffic (0.2.1)

## Design

Traffic is a pure TypeScript simulation advanced at 60 Hz, immediately after each player physics step. The renderer reads snapshots; it does not advance or populate traffic. All vehicles use the global longitudinal road coordinate (metres) and a lane-relative lateral offset. Signed player progress velocity is `-body.linvel().z`. This road-coordinate approximation is not a full tire or world-space vehicle model.

The six lane populations retain stable identities while active. An 80 m simulation buffer beyond the existing 160 m behind / 780 m ahead render window allows vehicles to enter and leave away from the player. Each lane holds up to eight vehicles; total active and rendered populations are capped at 48. New vehicles appear at padded edges only when there is enough space; a large player-coordinate discontinuity rebuilds the population around the new location with 45 m initial clearance. Reproducibility depends on the seed and fixed-step player trajectory, not on rendering or sampling order. A vehicle that leaves the active window is not saved indefinitely.

## Driver profiles

All parameters are gameplay calibrations in SI units. Passenger target speeds vary around lane-specific nominal speeds (85, 115 and 145 km/h); trucks are limited to the right lanes and have their own target range. Initial speeds are 84–96% of target speed.

| Parameter | Passenger cars | Trucks |
| --- | --- | --- |
| Desired speed | 85–115% of lane nominal speed | 78–90 km/h |
| Acceleration | 1.1–2.1 m/s² | 0.55–1.0 m/s² |
| Comfortable braking | 1.8–2.6 m/s² | 1.4–2.0 m/s² |
| Desired time headway | 1.35–2.0 s | 1.9–2.5 s |
| Standstill gap | 2 m | 3 m |
| Emergency braking | 7 m/s² | 5 m/s² |

## Car-following

The implementation follows the Intelligent Driver Model with exponent 4. For follower velocity `v`, target speed `v0`, acceleration `a`, comfortable braking `b`, headway `T`, minimum gap `s0`, bumper gap `s` and closing speed `dv = v - vLeader`:

```text
s* = s0 + max(0, v*T + v*dv/(2*sqrt(a*b)))
acceleration = a * (1 - (v/v0)^4 - (s*/max(0.1,s))^2)
```

On a free road, the interaction term is zero. Acceleration is clamped to each profile's emergency braking and acceleration limits. Integrating a braking vehicle uses only the interval until it stops, rather than allowing negative longitudinal speeds.

Each lane is sorted front-to-back in its own travel direction. The nearest leader is selected from the previous step's state; car length is subtracted from centre separation. A second pass within the same loop caps follower displacement against the leader's updated position to preserve minimum AI bumper gaps. This numerical guard can require braking greater than the nominal emergency limit; it is not a collision model.

Player awareness uses lateral distance from the lane centre, with an approximate combined vehicle width and small margin. The player can affect two adjacent lanes while crossing a lane marking, and oncoming traffic reacts only if the player occupies its carriageway. The player's signed speed is projected into the follower's direction. If the player is ahead, the AI may follow or brake, including stopping and restarting. A player entering too close for the bounded braking force can still cause an overlap: there are no player/traffic colliders, automatic braking for the player or forced displacement.

Brake lights brighten when actual AI deceleration exceeds 0.6 m/s². The existing red-light instanced batch receives a per-instance color; there are still ten traffic batches and no extra runtime dependency.

## Acceptance checks

1. Run `npm install`, `npm test`, `npm run build` and `npm run dev`.
2. Enable the FPS indicator and verify that the traffic count stays within 48. Watch several vehicles accelerate at differing rates.
3. Drive behind slower traffic. Observe following, rather than constant-speed catch-up. Observe brake lights when a follower slows.
4. In the game, stop in a lane with plenty of clearance from traffic approaching behind. Verify it brakes and forms a queue, then moves again when the lane clears. Sudden cut-ins may still overlap; they are not collision tests.
5. Pause and resume; drive several kilometres and observe streaming, without visible pops near the player or changes to car identity at the floating origin.
6. Compare frame rate on actual iOS and Android devices against 0.2.0. No physical device benchmark was run in the authoring environment.

## Validation

Unit coverage includes free-road acceleration, closing speeds, emergency braking, stop integration, seeded drivers, player response, lane straddling, opposing traffic, a five-minute congestion scenario and a ten-minute streaming scenario with a large teleport. All 45 dependency-free tests pass. The existing renderer test plus a new brake-light color test and browser tests require npm dependencies and remain unverified here. No lock file is included because the registry could not be reached.

## Next release

0.2.2 will introduce lane changes and overtaking (MOBIL-inspired decisions), smooth lateral transitions, and physical player/traffic collision detection and response. This release intentionally does not implement those features.
