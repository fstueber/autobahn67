# Mobile experience (0.1.3)

The game remains a landscape-first browser application with a working portrait layout. All controls and settings work without fullscreen or sensor permission. No new runtime dependency is introduced.

## Driving settings

Open **Driving settings** on the start or pause screen. Touch mode is always the initial mode for a fresh page load. The invisible steering target extends above the visible wheel by 96–200 CSS pixels (responsive to viewport height), with 12 pixels of extra reach on each side above the wheel. The More panel takes precedence where it covers this target. The wheel drag is relative to the point where the finger lands, not the absolute screen position. A 3 CSS pixel dead zone prevents initial jitter; gentle, normal and quick sensitivity change the travel needed for full steering. The existing simulation performs steering smoothing and speed-dependent steering limits. The wheel and pedals have independent pointer ownership; brake overrides gas. Touch steering takes precedence over keyboard and tilt; keyboard steering takes precedence over tilt when pressed. Pointer cancellation, lost capture, page hiding, blur and rotation release held controls. A pause requires an explicit resume.

Tilt is opt-in per page session. On iOS the permission request is called from the Tilt button gesture. A denied or unavailable permission, an insecure context, missing sensor values, flat device orientation or stale data must never disable the wheel. The roll calculation projects the gravity direction into the current screen axes, including both landscape orientations. The first valid sample sets neutral; Centre tilt can recalibrate it, and resuming driving centres again at the current comfortable pose. After a 750 ms sensor gap or orientation change, the next valid sample establishes a new neutral. A 3 degree dead zone and 40/30/20 degree range provide gentle/normal/quick sensitivity. Real device sign, calibration and sensor cadence still need verification; synthetic tests do not establish that iOS or Android supplies the expected sensor stream.

GitHub Pages uses HTTPS. A phone accessing a development PC by an ordinary HTTP LAN address may not be able to use tilt, even though touch works. Fullscreen is requested from an explicit settings button; a landscape lock is attempted only after fullscreen succeeds and only when supported. If either is unavailable or declined, the game continues in the normal browser window. iPhone Safari may not support arbitrary-element fullscreen or orientation lock. Rotate manually as needed. The game does not force fullscreen or install a PWA in this release.

## Rendering and performance

The renderer's pixel ratio is `min(devicePixelRatio, 1.5) × scale`. Fixed modes use low 65%, balanced 85%, or high 100% of the capped ratio. Auto begins at 100%, samples approximately two seconds of active frame intervals, decreases scale by 10 percentage points below 45 FPS, and increases by 5 points only after two consecutive windows at 55 FPS or higher. The automatic range is 60–100%. A 30 Hz device may reach the lower bound; the FPS counter is a measured presentation rate, not a guarantee or a display refresh-rate detector. The algorithm changes resolution only, not scenery density, physics frequency or simulation parameters. No actual mobile performance benchmark is claimed.

The fixed 60 Hz simulation retains its previous 100 ms catch-up cap. Pausing, resuming and long interruptions discard performance samples without replaying background simulation time. The HUD updates numeric instruments at approximately 10 Hz and the steering wheel every rendered frame. ResizeObserver tracks the canvas container when browser chrome or orientation changes; a resize redraws the paused scene as well. A graphics context loss stops the game; restoration reloads it. No gameplay progress is currently saved.

Sensitivity, quality and FPS visibility are stored in localStorage (versioned key); invalid data and storage failures fall back to defaults or session-only settings. Tilt permission and calibration are not persisted.

## Validation checklist

- Run `npm install`, `npm test`, `npm run build`, then `npm run test:browser` after installing Chromium with `npx playwright install chromium`.
- Test physical iPhone Safari and Android Chrome, both landscape directions and portrait; check steering direction, thumb reach and readable instruments.
- Grant, deny and revoke sensor access; hold the device flat, recalibrate in a comfortable pose and check touch override. Test a plain HTTP development URL and HTTPS deployment.
- Hold gas and steering together, add brake, release in different orders, rotate while holding, background the browser and switch back. No stale pedal or steering should remain.
- Test fullscreen support/denial, manual rotation and browser toolbar resizing. Confirm settings can scroll in compact landscape.
- Compare the four graphics modes over at least five minutes on each device; inspect FPS, temperature, battery use and visual quality. Check for 30 Hz or thermally limited devices. Adjust targets only after real measurements.
- Verify prior vehicle physics tests and visual shader rendering. Traffic, mirrors and sound remain outside this release.

Authoring checks: 28 pure unit tests pass, and dependency-free TypeScript checks pass. A standalone Chromium harness with the actual HTML/CSS and transpiled input modules passed 65 layout checks and 10 synthetic input checks (simulated pointer and motion events; motion permission was mocked). The npm registry is not reachable in the authoring environment; the actual Three.js/Rapier bundle, Playwright game tests, fullscreen permission flow, real sensors and performance on physical phones remain unverified.
