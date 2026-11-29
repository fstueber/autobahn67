# Vehicle equipment

Version 0.3.2 introduces session-local equipment independently of the powertrain. New journeys begin with lights and indicators off. Ordinary recovery retains their selections and resets the cancellation baseline. Equipment remains available with the engine off; battery drain is not yet simulated.

## Controls

The indicator buttons are permanently beside the steering wheel. More opens Drive, Lights, Quick and Cruise; Lights contains hazards and both headlight modes, and Quick contains the horn and wipers. Touch targets are at least 44 px. Keyboard actions work independently of the visible bank. Secondary pointers activate on release inside their owned button, independently of driving pointers. Interrupted or obsolete gestures are ignored.

| Action | Keyboard | Behaviour |
| --- | --- | --- |
| Left indicator | Q | Toggle left; replace right/hazards |
| Right indicator | E | Toggle right; replace left/hazards |
| Hazard | X | Toggle both sides in sync |
| Low beam | L | Toggle low beam (or switch from high to low) |
| High beam | K | Toggle high beam; switching off returns to low |
| Horn | H | Short 320 ms two-tone pulse; rate-limited to one per 350 ms |

## Indicator timing and cancellation

The equipment model advances at the 60 Hz fixed timestep. The one-second blink period has two half-cycles. Pause freezes the phase; the audio engine cancels transient sounds on pause. Hazard lights do not cancel automatically. Directional signals cancel after the driver steers in the indicated direction, moves at least two metres laterally relative to the road and recentres steering while moving forwards. This is a simplified lane-change detection heuristic, not a mechanical turn-signal stalk model. The driver can always cancel manually. Recovery resets the manoeuvre baseline without disabling the equipment.

## Traffic awareness

For traffic travelling in the normal carriageway, directional signals predict the adjacent lane using the player's road offset. During lane selection, an AI driver within 60 m longitudinal distance avoids initiating a manoeuvre into that predicted lane. Hazards and reverse travel do not predict a target lane. Existing IDM braking and physical clearance checks still use actual vehicle positions; the signal does not grant priority or force a gap. Existing committed manoeuvres are not cancelled.

## Lighting and audio

Two shadow-free Three.js spotlights follow the vehicle pose. Low beams target 28 m ahead and slightly down, with a 65 m cutoff. High beams target 75 m ahead with a 120 m cutoff. No additional render pass or external asset is required; actual brightness and GPU cost require device calibration. Daylight remains the only environment in this release, and the beam effect may be subtle. The player has no external 3D body, so turn indicators are shown as dashboard lamps rather than physical external meshes. The future night-time environment can reuse the existing headlights.

The relay uses a short filtered-noise burst; the horn uses two reusable triangle oscillators at 410/490 Hz, with an envelope and the existing effects volume bus. Both respect mute, pause and the Web Audio activation lifecycle. No per-press source allocation occurs. Horn sound does not affect AI behaviour.

## Verification

`npm run test:unit` covers state transitions, blink timing, cancellation, recovery, independent beam selection and predicted lane intent. Browser tests cover both control banks and their integration with keyboard, cockpit state and recovery. The authoring environment ran 95 unit tests, strict dependency-free TypeScript checks, static Chromium layout checks at six viewports for both banks, and actual standalone Chromium audio checks. Full WebGL and Rapier integration is pending because the npm registry was unreachable.
