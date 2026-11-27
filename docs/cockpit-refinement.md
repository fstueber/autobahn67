# Unified cockpit

Version 0.4.3+cockpit.9 replaces the accumulated absolute-position cockpit layouts with a single bottom-aligned grid. The car retains its Balu steering wheel, metallic pedals and dark instrument housing. The windscreen contains only the three live mirrors and a settings gear button; decorative pillars, roof, bonnet and other floating controls are removed.

## Layout

Landscape uses three non-overlapping columns: steering wheel, centre console and brake/gas pedals. The wheel and pedals have independent pointer ownership. The centre console contains the speedometer, rev counter, gear, cruise status, indicator and headlight lamps, trip distance, fuel gauge, range, average consumption, vehicle condition, coolant temperature and warning messages. Optional FPS diagnostics and tilt notifications are also inside it. Mobile uses digital readings; desktop additionally displays analogue dials and larger touch targets. In portrait the same centre console spans the width above the steering and pedal zones. The console is bottom-aligned, accounts for safe-area insets and uses normal grid flow rather than individually positioned controls.

## Controls

All banks are folded initially. Tap Quick, Drive, Lights or Cruise to open one bank; tapping again closes it. Switching banks does not change vehicle state. Quick provides the two indicators, horn and cruise cancellation. These shortcuts are intentionally folded with the other banks instead of taking a permanent extra row on small phones. The gauge button remains accessible in every bank state and hides/restores the speed cluster only. Fuel, condition and warnings remain visible. Hidden telemetry continues updating; visibility is session-local.

The Service button opens the pause/service dialog, with the existing contextual fuel-pump or workshop interface and roadside assistance. Return to road is available inside that dialog rather than on the windscreen; it preserves existing fuel and condition recovery semantics. The settings gear pauses and expands Driving settings. Escape and Resume drive retain their previous meaning. All keyboard driving shortcuts and parking/ignition interlocks are unchanged.

## Implementation and validation

- `index.html`: semantic regions, stable telemetry and action IDs, four control banks, one windscreen settings button.
- `src/styles.css`: shared responsive grid, transparent mirror apertures, compact digital mobile and larger desktop instruments. Menu and service styles are retained.
- `src/main.ts`: bank switching and paused service/settings routing.
- `src/core/cockpit.ts`: shared bank-state logic; `src/input/dashboard.ts` retains native dashboard toggle activation.
- `tests/browser/drive.spec.ts`: screen bounds, hit targets, non-overlap, warning placement, service/settings and recovery routes, bank state and visibility. Dedicated live mirror coverage is retained.

The change does not modify Three.js rendering, Rapier physics, traffic, audio, fuel, repairs or other simulation models. Full runtime integration still requires npm dependencies and local gameplay testing.
