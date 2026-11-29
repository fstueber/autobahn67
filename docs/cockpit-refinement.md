# Minimal cockpit

Version 0.4.9+cockpit.1 replaces the three-zone console with a single bottom row in landscape. The exact visual and DOM order is left indicator, Balu steering wheel, right indicator, compact speed/fuel/gear dashboard, More, brake, gas. Only mirrors and weather effects remain in the windscreen. The dashboard is always visible; the previous gauge toggle and analogue dials have been removed.

## Layout

Landscape is the primary layout. Desktop uses the same row with larger controls. Portrait uses two rows: the wheel and indicator buttons above the dashboard, More and pedals. The cockpit respects safe-area insets, and interactive targets are at least 44 CSS pixels. No decorative dashboard surface is drawn over the road.

## More panel

More toggles a scrollable, non-modal panel immediately above the driving row. The simulation remains active and the primary driving controls never move. This permits simultaneous braking and transmission or ignition operation. Only one of Quick (horn, cruise cancel, wipers), Drive (selector, ignition, parking brake), Lights (hazard and beams) and Cruise (mode, set, resume, cancel, adjustment) is expanded at a time. Settings / pause and Service open the existing pause dialog; More closes when the game pauses. Escape remains the pause/resume shortcut.

Detailed RPM, trip, range, fuel consumption, headlight and vehicle condition readings are available under Vehicle information. Cruise and weather status, frame diagnostics and full warnings appear in More. Critical warnings and interlock notices have concise headings in the permanent dashboard. Telemetry continues to update when hidden. Left and right indicator buttons are always available; their illuminated state follows the actual blink phase.

## Implementation

- `index.html` and `src/styles.css`: one responsive driving grid, scrollable disclosure, existing transparent mirror apertures and pause/service menus.
- `src/input/dashboard.ts`: More disclosure, pointer ownership and keyboard activation.
- `src/core/cockpit.ts`: bank state and compact warning labels.
- `src/main.ts`: existing simulation bindings; More is closed and cockpit made inert while paused.
- `tests/browser/drive.spec.ts` and `weather.spec.ts`: updated primary layout and secondary control paths, including live-control and mirror regressions.

Vehicle physics, weather, AI, sound, fuel and service semantics are unchanged. Full integration testing requires the npm dependencies.
