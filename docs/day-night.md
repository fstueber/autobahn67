# Day/night cycle

Version 0.4.7 extends the existing weather settings with an optional simulated clock. No system clock, location, network or external assets are required.

## Driving settings

- **Daylight** and **Darkness** retain the fixed conditions of 0.4.6.
- **Automatic cycle** enables a repeating 24-hour simulated day. Set Simulated time (00:00–23:59) and Clock speed in the pause/settings dialog.
- 30×, 60× (default) and 120× correspond to 48, 24 and 12 minutes of active simulation per day. A heavily loaded browser may take longer in real time because the clock follows fixed physics steps, not wall time.
- Clear and Rain remain independently selectable; rain affects traction and braking exactly as before.
- The central console displays the time, daylight phase and road conditions. No new windscreen UI is introduced.
- Headlights remain manually controlled. Use the Lights bank or keyboard shortcuts L/K.

The clock advances while the simulation runs, even when stationary. It freezes during pause, refuelling, workshop repairs and backgrounding. Manual setting changes apply immediately, even while paused. Recovery does not reset the time. Settings and the current clock are persisted on settings changes and pause/page hide when storage is available. Fixed lighting remains the default for existing installations.

## Solar and rendering model

The fictional route uses a repeating equinox-like solar path with geometric sunrise at 06:00 and sunset at 18:00. The moon follows the opposite direction; no seasonal, geographic or lunar-phase calculation is implied. Smooth curves of solar elevation determine daylight, direct sun intensity and twilight glow. The forward and mirror cameras share the sky and directional lighting; automatic updates respect the existing mirror refresh budget. Explicit settings changes invalidate mirrors immediately.

Ambient and directional light, sun/moon position, fog, road markings, sign colors and the brightness of rainfall, glass droplets, traffic spray and light streaks blend through the transition. Traffic lamp visibility switches at a low-light threshold; no changes to traffic behaviour or cruise control are introduced. The lighting model is procedural and does not introduce extra render passes or shadow maps.

## Testing

`tests/day-night.test.ts` covers storage validation, manual versus automatic progression, wraparound, clock input, the solar path and the unchanged wet/dry handling multipliers. `tests/browser/weather.spec.ts` covers automatic mode, time advancement, pause, persistence and switching back to fixed darkness. Run `npm test` and `npm run test:browser` after installing dependencies.
