# Autobahn Unlimited

A mobile-first browser driving adventure. Version 0.2.4, **Sound Experience**, adds synthesized engine, wind, tire, traffic and contact sounds to the existing intelligent motorway traffic, collision simulation and live mirrors.

## Start locally

Requirements: Node.js 22.13 or newer (Node 22 LTS recommended), npm, a WebGL 2 browser.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. To try it on a phone, connect the phone to the same local network and use the displayed network address. The game supports portrait mode but landscape is recommended.

```sh
npm run test:unit        # deterministic, dependency-free simulation and scenery helpers
npm run test:physics     # headless Rapier/WASM integration tests
npm run test:rendering   # headless Three.js traffic model checks
npm test                 # unit, physics and rendering tests
npm run build            # strict TypeScript check and static production bundle
npm run preview          # serve dist locally
npx playwright install chromium
npm run test:browser     # run after the build
```

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Steer | Drag the wheel horizontally or opt into tilt | Left/right or A/D |
| Accelerate | Hold GAS | Up or W |
| Brake | Hold BRAKE | Down, S or Space |
| Pause / resume | Pause / resume button | Escape |
| Recover to road | Return-to-road button | Return-to-road button |

Steering and a pedal can be operated simultaneously. In touch mode the wheel self-centres on release. Tilt is optional; touch and keyboard can override it. Open Driving settings on the start or pause screen for steering sensitivity, graphics quality, independent mirror quality, frame rate and fullscreen. Tilt requires a secure context; a plain HTTP LAN URL may not provide sensor access. Sound settings are available separately from the start and pause menus; master, engine, traffic and road/effects levels plus mute are saved locally. Audio starts only after Start/Resume. The brake overrides the accelerator. The vehicle starts at rest with an automatic gearbox; it has no reverse gear yet. Leaving the road reduces grip and acceleration, and travelling far off road triggers recovery. Guardrails are visual only in this milestone.

## Architecture

- `src/core/driving.ts`: pure road and vehicle calibration functions, simulation units and telemetry.
- `src/physics/car.ts`: Rapier world, raycast vehicle, automatic transmission, fixed simulation step, recovery and periodic origin rebasing.
- `src/core/scenery.ts`: deterministic chunk layout, sign placement and random sequences.
- `src/world/highway.ts`: streamed 160 m chunks, markings, shoulders, guardrails, German-inspired signs, delineators and instanced scenery.
- `src/rendering/environment.ts`: procedural surface textures, sign textures and atmospheric sky dome.
- `src/rendering/scene.ts`: Three.js WebGL 2 renderer, cockpit camera, fog, adaptive resolution.
- `src/core/mirrors.ts`: mirror poses, quality profiles, scheduling and viewport conversion.
- `src/rendering/mirrors.ts`: rear-facing render targets and reflected screen-space compositing.
- `src/core/mobile.ts`: validated mobile preferences, drag/tilt calibration and adaptive resolution policy.
- `src/input/controls.ts`: independent touch pointers, keyboard state and input priority; releases controls on interruptions.
- `src/input/tilt.ts`: opt-in orientation sensor handling and calibration.
- `src/input/fullscreen.ts`: optional fullscreen and landscape orientation lock.
- `src/traffic/driver.ts`: Intelligent Driver Model (IDM)-based acceleration and longitudinal integration.
- `src/traffic/lane-change.ts`: MOBIL-inspired adjacent-lane scoring and smooth lateral movement.
- `src/traffic/traffic.ts`: stateful fixed-step lane populations, player awareness, lane reservations, bounded streaming and road-relative poses.
- `src/physics/traffic-colliders.ts`: nearby kinematic collision proxies and contact-entry tracking.
- `src/rendering/traffic-models.ts`: instanced low-poly sedan, hatchback and truck models.
- `src/core/audio.ts`: validated sound preferences, engine and road mix, distance attenuation, stereo placement and Doppler calculations.
- `src/audio/driving-audio.ts`: lazily activated native Web Audio graph, pooled traffic voices, transient effects and lifecycle.
- `src/main.ts`: initialization, game state, fixed-step loop and dashboard bindings.
- `index.html`, `src/styles.css`: responsive, original SVG/HTML cockpit and controls. No downloaded assets are required.

The road is flat in the vertical dimension, with continuous horizontal curves. Scenery is illustrative and generated at runtime. The automatic transmission and forces are simplified arcade calibrations, not an automotive engineering model. Version 0.1.1 introduces a torque and power limited drivetrain, aerodynamic drag, rolling resistance, timed shifts, front-biased braking, progressive steering and wider-radius curves. The steering limit is derived from a bicycle model, not measured tire forces. Version 0.1.2 preserves that physics and input implementation unchanged, adds textured roads, sky and cloud shading, more varied trees, decorative signs and a revised cockpit. The cockpit is an HTML/CSS/SVG overlay, not a 3D interior. The signs refer to a fictional route and do not indicate working exits. Version 0.2.2 extends IDM car-following with lane changes, turn signals, right-lane preference and conservative source/destination lane reservations. Nearby AI cars have kinematic Rapier collision proxies; the player is a dynamic body with CCD. Contacts trigger non-violent arcade feedback, not a full two-body crash simulation. Guardrails remain decorative and collision behaviour requires device calibration. Version 0.2.3 adds three live camera-based mirrors, with independently selectable quality and conservative adaptive scheduling. Version 0.2.4 synthesizes all sounds locally with Web Audio, without recordings or additional runtime dependencies. The traffic count appears with the optional FPS display.

## Deploy on GitHub Pages

1. Create a repository named `autobahn-unlimited` (or another name) and push these files to `main`.
2. Open **Settings → Pages** and choose **GitHub Actions** as the source.
3. The `GitHub Pages` workflow builds and publishes `dist`. It can also be triggered manually.
4. Open the Pages URL printed in the deployment job.

Vite uses `base: './'`, so the build supports a repository subpath as well as a custom domain. There is no server or external asset CDN. No deployment has been performed by this source package.

## Validation status

The authoring environment could not resolve the npm registry and the required npm packages are not cached. All 66 dependency-free unit tests pass on Node.js 22.16.0, including eight new audio tests. Strict TypeScript checks of dependency-free core, input, audio and traffic modules pass. A standalone Chromium check of the transpiled audio graph verified activation on click, nonzero audio signal, mute, transient scheduling, suspend/resume and a fixed six-voice pool. Static Chromium sound settings checks passed at six viewport sizes. The complete production build was attempted but is blocked by missing npm packages; Rapier and Three.js integration tests and running-game Playwright tests remain unverified. Actual sound quality, physical speakers, iOS Safari and Android audio interruption behaviour remain to be tested. No package lock is included; run `npm install`, commit the resulting `package-lock.json`, and switch CI and deployment to `npm ci` for reproducible installs.

See `docs/mobile-experience.md` for settings, performance policy and physical-device acceptance checks. See also `docs/visual-experience.md` and `docs/driving-calibration.md`. Actual tilt direction, fullscreen permissions, driving feel and performance on iOS Safari and Android Chrome still need testing before treating the prototype as validated.

## Next milestone

Version 0.3.0 begins the additional driving experience milestone, including fuel consumption and vehicle functions. See `docs/sound-experience.md` for the audio design and device checks. See `docs/mirrors.md` for the mirror design, settings and physical-device acceptance checks. See `docs/traffic-interaction.md` for the current traffic architecture and acceptance checks, `docs/intelligent-traffic.md` for the earlier IDM implementation, and `docs/living-autobahn.md` for the historical v0.2.0 milestone. Asset and project licensing remain to be decided; no project license is assumed. Three.js and Rapier retain their respective upstream licenses.
