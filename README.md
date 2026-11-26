# Autobahn 67

A mobile-first browser driving adventure. **Mobile Experience**, focuses on smartphone controls, usability and adaptive rendering before adding traffic, petrol stations, races and police missions.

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
npm test                 # both unit and physics tests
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

Steering and a pedal can be operated simultaneously. In touch mode the wheel self-centres on release. Tilt is optional; touch and keyboard can override it. Open Driving settings on the start or pause screen for steering sensitivity, graphics quality, frame rate and fullscreen. Tilt requires a secure context; a plain HTTP LAN URL may not provide sensor access. The brake overrides the accelerator. The vehicle starts at rest with an automatic gearbox; it has no reverse gear yet. Leaving the road reduces grip and acceleration, and travelling far off road triggers recovery. Guardrails are visual only in this milestone.

## Architecture

- `src/core/driving.ts`: pure road and vehicle calibration functions, simulation units and telemetry.
- `src/physics/car.ts`: Rapier world, raycast vehicle, automatic transmission, fixed simulation step, recovery and periodic origin rebasing.
- `src/core/scenery.ts`: deterministic chunk layout, sign placement and random sequences.
- `src/world/highway.ts`: streamed 160 m chunks, markings, shoulders, guardrails, German-inspired signs, delineators and instanced scenery.
- `src/rendering/environment.ts`: procedural surface textures, sign textures and atmospheric sky dome.
- `src/rendering/scene.ts`: Three.js WebGL 2 renderer, cockpit camera, fog, adaptive resolution.
- `src/core/mobile.ts`: validated mobile preferences, drag/tilt calibration and adaptive resolution policy.
- `src/input/controls.ts`: independent touch pointers, keyboard state and input priority; releases controls on interruptions.
- `src/input/tilt.ts`: opt-in orientation sensor handling and calibration.
- `src/input/fullscreen.ts`: optional fullscreen and landscape orientation lock.
- `src/main.ts`: initialization, game state, fixed-step loop and dashboard bindings.
- `index.html`, `src/styles.css`: responsive, original SVG/HTML cockpit and controls. No downloaded assets are required.

The road is flat in the vertical dimension, with continuous horizontal curves. Scenery is illustrative and generated at runtime. The automatic transmission and forces are simplified arcade calibrations, not an automotive engineering model. Version 0.1.1 introduces a torque and power limited drivetrain, aerodynamic drag, rolling resistance, timed shifts, front-biased braking, progressive steering and wider-radius curves. The steering limit is derived from a bicycle model, not measured tire forces. Version 0.1.2 preserves that physics and input implementation unchanged, adds textured roads, sky and cloud shading, more varied trees, decorative signs and a revised cockpit. The cockpit is an HTML/CSS/SVG overlay, not a 3D interior. The signs refer to a fictional route and do not indicate working exits. The first milestone has no external audio, traffic or mirrors; those belong to subsequent iterations.
