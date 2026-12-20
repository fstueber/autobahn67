# TrafficWorld

A mobile-first browser driving and transport adventure. Version 0.4.42 adds [rail transfers](docs/city-districts.md#rail-transfers-0442): all four platform areas are walkable via paired escalators and a footbridge, trains have working doors and interiors, and players can ride between Weststadt and Oststadt. The game is now called TrafficWorld; existing local settings retain their original storage keys. Version 0.4.41 adds [living railway stations](docs/city-districts.md#living-railway-stations-0441): six staggered train services, six tracks, four populated platform areas and distinct five-coach trains. Version 0.4.40 adds [major city stations](docs/city-districts.md#major-city-stations-0440): four-track urban terminals, longer through-trains, broader concourses and a more convincing big-city rail presence. Version 0.4.39 adds [walkable station interiors](docs/city-districts.md#station-interiors-0439), a floor-aware pedestrian mode, lift access from all five basement levels, and corrected vehicle ramps. Version 0.4.38 adds [city central stations](docs/city-districts.md#city-central-stations-0438): paired Weststadt/Oststadt rail hubs, visible shuttle trains, elevated platforms and five-level station garages beneath the halls. Version 0.4.37 adds [city mobility](docs/city-districts.md#city-mobility-0437): left-turning traffic, marked turn lanes, street-connected parking visits and experimental articulated buses. Version 0.4.36 adds [city services](docs/city-districts.md#city-services-0436): player-selectable double-deckers, off-street bus terminals, AI right turns and upper-deck parking visits. Version 0.4.35 adds [urban infrastructure](docs/city-districts.md#living-city-0435): wider avenues, elevated roads, pedestrian crossings, night lighting, two bus terminal platforms and two-level parking garages. Version 0.4.34 adds [urban ring bus services](docs/city-districts.md#city-bus-network-0434), sixteen stops per interchange, live estimated departure displays and selectable city bus lines 301 and 302. Version 0.4.32 adds [drivable city districts](docs/city-districts.md) on both sides of each Autobahn overpass, with connected street grids, high-rise buildings, city signals, and simulated city traffic. Version 0.4.31 turns both sides of the Autobahn overpass into busy urban approach corridors, with longer straight city avenues, high-rises, extra city bridges and animated ambient traffic. Version 0.4.30 refines the [interchanges and straight crossroad continuations](docs/interchanges.md) and fixes the [B5 party tunnel geometry](docs/underground-parking.md#party-tunnel-refinement-0430). Version 0.4.29 adds [scheduled AI bus traffic](docs/scheduled-buses.md), two overlapping lines, automatic passenger exchanges and shared live departure displays in both car and bus mode. Version 0.4.28 adds the selectable [regional bus and line 201](docs/regional-bus.md), with two-direction village stops, real-time LED displays, passenger exchange and a door interlock. Version 0.4.27 adds [neon-lit B5 exits](docs/underground-parking.md#direct-autobahn-exit-from-b5) with a shared uphill tunnel and a 300 m acceleration lane, continuous eastern country roads and full-footprint scenery clearance. Version 0.4.26 rebuilds [Autobahn interchanges](docs/interchanges.md) with four single-lane ramps, 300 m auxiliary lanes and a through Landstraße on both sides of the motorway. Version 0.4.25 adds [service areas on both carriageways](docs/service-areas.md), with independent AI visitors, fuel bays, workshops, parking, kiosks and walking. Version 0.4.24 adds [motorway tunnels](docs/motorway-tunnels.md), with two three-lane bores, illuminated interiors, dry road physics and signed speed limits. Version 0.4.22 adds [garage arrivals and departures across all five underground levels](docs/underground-parking.md#ai-vehicles-and-lighting), with ramp-following cars, parking reservations and yielding at the village access. Version 0.4.21 adds [five-level underground car parks](docs/underground-parking.md) in every main village and scenic settlement, with fluorescent lighting, colour-coded levels, AI parking and player parking markers. Version 0.4.20 adds [grade-separated interchanges and drivable Autobahn overpasses](docs/interchanges.md), with entrance and exit ramps for both carriageways. Version 0.4.19 adds [named destinations, scenic alternate roads and an optional navigation map](docs/destinations.md). Version 0.4.18 adds [traffic regulations](docs/traffic-regulations.md), speed signs, cameras and a driving offence log. Version 0.4.17 adds [living villages](docs/villages.md), with side streets, crossing traffic, pavements, pedestrians, parking bays and village landmarks. Version 0.4.16 adds [oncoming rural traffic and tractors](docs/landstrasse.md#two-way-traffic-and-overtaking), with passing advisories and solid centre lines. Version 0.4.15 adds [Landstraße](docs/landstrasse.md): signed motorway exits, rural roads, villages, forests, roundabouts and traffic lights with a connected return ramp. Version 0.4.14 adds optional [background music](docs/background-music.md) with two original procedural soundtracks and a separate music volume. Version 0.4.13 introduces [Kiosk and pedestrians](docs/kiosk.md): walk around service areas, visit the shop and inspect products. [Motorway Incidents](docs/motorway-incidents.md) include temporary breakdowns, lane obstructions and traffic queues. Living service areas include AI parking, truck stops and workshop visitors. It features a minimal single-row cockpit and retains **Heavy Rain & Traffic Skids**, which adds occasional AI skids in heavy rainfall, alongside automatic weather, gradual road drying and weather-aware adaptive cruise. Select Clear, Rain, Heavy rain or Automatic weather independently of the day/night cycle. The minimal cockpit, windscreen wipers, wet-road effects, petrol pumps, repair workshops, traffic, mirrors and sound remain available. The first service exit is at 800 m, repeating every 4.8 km. See [Heavy Rain & Traffic Skids](docs/heavy-rain.md), [Dynamic Weather](docs/dynamic-weather.md), [Day/Night Cycle](docs/day-night.md) and [Weather & Lighting](docs/weather.md).

## Start locally

Requirements: Node.js 22.13 or newer (Node 22 LTS recommended), npm, a WebGL 2 browser.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. If the release archive includes the prebuilt `dist/` directory, you can also serve it directly from any static HTTP server (for example `python -m http.server 8080 --directory dist`) and open `http://localhost:8080`. Do not open the HTML via a `file:` URL. To try it on a phone, connect the phone to the same local network and use the displayed network address. The game supports portrait mode but landscape is recommended.

```sh
npm run test:unit        # deterministic, dependency-free simulation and scenery helpers
npm run test:physics     # headless Rapier/WASM integration tests
npm run test:rendering   # headless Three.js traffic model checks
npm test                 # unit, physics and rendering tests
npm run build            # strict TypeScript check and static production bundle
npm run preview          # serve dist locally
npx playwright install chromium
npm run test:browser     # builds fresh dist and starts its own preview server
```

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Steer | Drag horizontally on or above the wheel, or opt into tilt | Left/right or A/D |
| Accelerate | Hold GAS | Up or W |
| Brake | Hold BRAKE | Down, S or Space |
| Select P/R/N/D | Release GAS and tap the selector in More → Drive (stop for P/R/D) | Release W/Up and press 1/2/3/4 (or P/R/N) |
| Start / stop engine | Stop in P/N, hold BRAKE and tap START/STOP in More → Drive | Hold S and press I |
| Parking brake | More → Drive: tap Ⓟ at rest; hold BRAKE to release | B |
| Indicators | Left/right buttons beside the steering wheel | Q / E |
| Hazard lights | More → Lights → triangle | X |
| Low / high beam | More → Lights → LOW / HIGH | L / K |
| Horn | More → Quick → horn | H |
| Wipers | More → Quick → WIP (cycle Off / INT / LOW / HIGH) | V |
| Assistance mode | More → Cruise → CC / ACC / LIM | C |
| Set / resume / cancel | More → Cruise → SET / RES / OFF; More → Quick → cancel | T / Y / U |
| Adjust target speed | More → Cruise → + / − | + / − |
| Additional controls | More button | Focus More and press Enter or Space |
| Pause / resume | More → Settings / pause; Resume drive | Escape |
| Recover to road | More → Service → Return to road | Escape → Return to road |

Steering and a pedal can be operated simultaneously. In touch mode the wheel self-centres on release. Tilt is optional; touch and keyboard can override it. Open Driving settings on the start or pause screen for steering sensitivity, graphics quality, independent mirror quality, frame rate and fullscreen. Tilt requires a secure context; a plain HTTP LAN URL may not provide sensor access. Sound settings are available separately from the start and pause menus; master, engine, traffic and road/effects levels plus mute are saved locally. Audio starts only after Start/Resume. The brake overrides the accelerator. A new journey starts with 12 L of petrol in a 50 L tank. The cockpit shows speed and fuel level; More → Vehicle information shows estimated range, average consumption and detailed readings. If the tank runs dry, brake to a stop and request roadside assistance for 5 L; ordinary road recovery does not refill the tank. Fuel state is session-local. The vehicle starts at rest with its engine running and D selected. Reverse is limited to 25 km/h. Select P or N and hold the brake to switch the engine off or on. P and the independent parking brake hold the car and prevent propulsion. Ordinary recovery preserves the ignition, selector and parking brake. Leaving the road reduces grip and acceleration, and travelling far off road triggers recovery. The median and both outer guardrails have fixed, solid Rapier collision barriers.

The cockpit has one bottom row in landscape: left indicator, steering wheel, right indicator, speed/fuel/gear, More, brake, gas. Only mirrors remain on the windscreen. More opens a non-modal control panel without pausing the simulation or shifting the pedals. Quick, Drive, Lights and Cruise share the panel; Settings / pause and Service open the existing paused menu. The compact speed and fuel dashboard is always visible; detailed readings and status are available under More. See [Cockpit refinement](docs/cockpit-refinement.md). Lights and indicators are session-local and survive ordinary recovery. High beam returns to low beam when toggled off. The horn is a short pulse per press.

Cruise assistance never steers. CC and ACC require a minimum activation speed of 30 km/h; LIM can be set at rest. Braking cancels CC/ACC, and pausing or recovery cancels all assistance. ACC can hold a stopped vehicle until RES or manual takeover. See [Cruise control](docs/cruise-control.md) for details.

The fuel console also displays vehicle condition (0–100%), coolant temperature and an OK/SERVICE/HOT/STOP lamp. Significant traffic or guardrail contacts reduce condition, engine power and tire grip. Overheating cancels cruise assistance and can shut down the engine. Stop and pause to request emergency repairs when condition is below 75% or the engine is hot/disabled. Repairs restore at least 75% condition and cool the engine without adding fuel. Ordinary recovery preserves condition; the journey state resets on page reload. See [Vehicle condition](docs/vehicle-condition.md).

See [Vehicle equipment](docs/vehicle-equipment.md), [Fuel system](docs/fuel-system.md) and [Vehicle operation](docs/vehicle-operation.md) for gameplay and calibration details.

## Motorway exits

Follow the blue Rastplatz signs, move right, slow down (40–60 km/h is recommended for the ramps), and steer along the paved branch. No button or teleport is required. The first junction begins at 800 m of global road progress, followed by a 200 m exit ramp, a 320 m service road, and a 200 m entrance ramp. The trip label changes to SERVICE when the vehicle leaves the motorway's paved envelope for the branch. Cruise assistance cancels outside the forward motorway. The player retains control and must merge manually. All existing transmission controls work on the branch.

At the first junction, the forecourt starts at global progress 1,016 m. Follow the service road, slow to parking speed, then steer right into the paved forecourt. The trip label shows STATION on the apron and PUMP when the car is centred in a marked fuel bay. Stop in a yellow fuel bay, select P (or engage the parking brake), switch off the engine and open Pause. Choose 5, 10, 20 litres or Fill tank, then Start refuelling. Stop at any time; delivered litres remain in the tank. Resume drive, hold BRAKE and start the engine in P or N, select D and release the parking brake if applied. Buildings, canopy supports and pump islands have solid collision geometry. Refuelling and workshop service are free; paid transactions are not yet available. AI visitors occupy fuel bays, wait for vacancies, yield to the player and rejoin the motorway when a gap is available. The cockpit shows free fuel bays; More also shows free car parking, truck parking and workshop bays. Resume driving to let occupied bays clear. AI cars reverse out of parking and workshop bays; trucks leave forward. See [Station traffic](docs/station-traffic.md). See [Road network](docs/road-network.md), [Service areas](docs/service-areas.md) and [Refuelling](docs/refuelling.md).

Follow the WERKSTATT sign beyond the shop, park inside a blue marked repair bay, select P or apply the parking brake, switch off the engine and pause. Start repair to restore condition to 100% and cool the engine to at most 85°C. Completed work survives cancellation. Repairs leave fuel and ignition unchanged. See [Repair workshops](docs/repair-workshops.md).

## Architecture

- `src/core/cockpit.ts`: foldable control bank state and bounded instrument needle angles.
- `src/core/driving.ts`: pure road and vehicle calibration functions, simulation units and telemetry.
- `src/core/condition.ts`: impact damage, coolant temperature, power/grip derating and emergency repairs.
- `src/core/cruise.ts`: longitudinal assistance state and throttle/brake control.
- `src/traffic/cruise-leader.ts`: traffic-aware forward bumper-gap selection.
- `src/core/equipment.ts`: simulation-timed indicators, hazards, automatic cancellation and beam selection.
- `src/core/operation.ts`: ignition, selector interlocks, reverse torque and parking brake state.
- `src/core/workshop.ts`: workshop eligibility, progress and interruptible repair sessions.
- `src/core/refuelling.ts`: pump bay alignment, parking interlocks and metered, interruptible delivery.
- `src/core/fuel.ts`: pure fixed-step fuel consumption, tank state, reserve and range estimation.
- `src/physics/car.ts`: Rapier world, raycast vehicle, automatic transmission, fixed simulation step, recovery and periodic origin rebasing.
- `src/core/road-network.ts`: deterministic branch geometry, junction identifiers, paved-surface classification and exit/entry signs.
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
- `src/core/guardrails.ts`: shared road sampling and solid barrier geometry.
- `src/physics/guardrail-colliders.ts`: streamed fixed guardrail colliders and contact-entry tracking.
- `src/physics/traffic-colliders.ts`: nearby kinematic collision proxies and contact-entry tracking.
- `src/rendering/traffic-models.ts`: instanced low-poly sedan, hatchback and truck models.
- `src/core/audio.ts`: validated sound preferences, engine and road mix, distance attenuation, stereo placement and Doppler calculations.
- `src/audio/driving-audio.ts`: lazily activated native Web Audio graph, pooled traffic voices, transient effects and lifecycle.
- `src/main.ts`: initialization, game state, fixed-step loop and dashboard bindings.
- `index.html`, `src/styles.css`: responsive, original SVG/HTML cockpit and controls. No downloaded assets are required.

The road is flat in the vertical dimension, with continuous horizontal curves. Scenery is illustrative and generated at runtime. The automatic transmission and forces are simplified arcade calibrations, not an automotive engineering model. Version 0.1.1 introduces a torque and power limited drivetrain, aerodynamic drag, rolling resistance, timed shifts, front-biased braking, progressive steering and wider-radius curves. The steering limit is derived from a bicycle model, not measured tire forces. Version 0.1.2 preserves that physics and input implementation unchanged, adds textured roads, sky and cloud shading, more varied trees, decorative signs and a revised cockpit. The cockpit is an HTML/CSS/SVG overlay, not a 3D interior. The route is fictional. The Rastplatz and Einfahrt signs identify driveable service-road branches; the existing destination signs remain illustrative. Version 0.2.2 extends IDM car-following with lane changes, turn signals, right-lane preference and conservative source/destination lane reservations. Nearby AI cars have kinematic Rapier collision proxies; the player is a dynamic body with CCD. Contacts trigger non-violent arcade feedback, not a full two-body crash simulation. Guardrails have solid colliders as of 0.3.1+guardrails.1; collision behaviour requires device calibration. Version 0.2.3 adds three live camera-based mirrors, with independently selectable quality and conservative adaptive scheduling. Version 0.2.4 synthesizes all sounds locally with Web Audio, without recordings or additional runtime dependencies. The traffic count appears with the optional FPS display.

## Deploy on GitHub Pages

1. Create a repository named `trafficworld` (or another name) and push these files to `main`.
2. Open **Settings → Pages** and choose **GitHub Actions** as the source.
3. The `GitHub Pages` workflow builds and publishes `dist`. It can also be triggered manually.
4. Open the Pages URL printed in the deployment job.

Vite uses `base: './'`, so the build supports a repository subpath as well as a custom domain. There is no server or external asset CDN. No deployment has been performed by this source package.

## Validation status

npm dependencies are unavailable in the authoring environment. All 165 dependency-free unit tests pass on Node.js 22.16.0. Earlier releases passed static Chromium cockpit checks. The new wet-road audio and core modules pass strict type checking. The production build, Rapier integration, Three.js rendering and integrated running-game browser tests remain unverified. Physical smartphone testing is still required. No package lock is included; run `npm install`, commit the generated `package-lock.json`, and switch CI and deployment to `npm ci` for reproducible installs.
