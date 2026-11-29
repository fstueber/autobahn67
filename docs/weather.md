# Weather & Lighting

Version 0.4.4 provides independently selectable time of day and precipitation. Open More → Settings / pause, then choose Time of day and Weather in Driving settings. Changes apply immediately, including while paused, and are stored under `autobahn-unlimited.weather.v1`. Invalid or absent values fall back independently to daylight and clear weather. Return to road does not reset the weather.

| Time of day | Precipitation | Conditions |
| --- | --- | --- |
| Daylight | Clear | Original daylight and dry grip |
| Darkness | Clear | Dark sky, moon/stars, reduced ambient illumination |
| Daylight | Rain | Overcast sky, shorter visibility, wet asphalt |
| Darkness | Rain | Dark overcast sky, rain and reduced visibility |

## Rendering

The existing sky shader receives night, rain and horizon uniforms. The same scene lighting, fog, road materials and brighter traffic tail lamps are used for the forward camera and mirror views. Mirrors are invalidated when conditions change; mirror fog still limits the finite rear traffic view. Wet roads have darker, specular materials (not full reflection rendering). Player low/high headlights remain independently controlled in Lights or via L/K, illuminating road geometry rather than a screen overlay. Headlights are not automatically switched on.

The forward rain volume uses one reusable buffer with up to 480 streaks, scaled to rendering quality; it moves with the camera and advances only while the simulation is running. It is excluded from the mirror render passes. No downloads, additional render targets, external weather service or assets are required.

## Driving model

Dry roads retain the previous grip and braking coefficients. Rain multiplies wheel friction slip by 0.68 and the service brake impulse limit by 0.72. Condition-dependent grip still applies multiplicatively; parking brake and Park holding force retain their previous brake impulse. These are game-tuned coefficients, not a validated real-world tire model. Darkness alone does not affect grip. Traffic AI and cruise control algorithms are unchanged; they do not adapt their headway to wet conditions.

## Scope

Manual conditions only; no automatic day/night cycle, weather transitions, spray, rain audio or real-time weather synchronization. The weather indication appears in the More panel only when conditions differ from the default. No new windscreen controls are introduced.

## Windscreen wipers (0.4.5)

In More → Quick, tap WIP or press V to cycle Off, Intermittent, Low and High. Intermittent completes a 1.35-second cycle followed by a 1.6-second parked delay; Low repeats the 1.35-second cycle and High repeats a 0.75-second cycle. Switching Off completes the current cycle and parks the arms. The setting is session-only and starts Off on reload.

Rain accumulates up to 220 glass droplets at a speed-dependent rate. The two blades remove droplets only inside their traversed sectors. The effect advances on active simulation frames only, with capped elapsed time. Selecting clear weather removes accumulated rain. Wipers remain manually controllable in dry weather.

A pointer-transparent 2D canvas is composited between the forward scene and cockpit; its backing buffer is bounded to 1280 × 720 pixels. Mirror housings are explicitly masked out. Glass droplets do not alter grip or the underlying weather visibility profile, and do not simulate optical refraction. No external assets or dependencies are needed.


## Wet road experience (0.4.6)

Rain adds two reusable filtered-noise channels to the existing Web Audio effects bus: cabin rainfall at rest and a speed-dependent wet-tire hiss on paved roads. Master, mute and Road & effects settings apply to both. Pause clears the channels before suspending audio; service operations do not restart rain audio while the game is paused.

The wet-road renderer uses a single point buffer for traffic spray (up to 384 particles) and an instanced plane batch for soft light streaks (up to 48). Only nearby traffic within 110 m along the road is selected, capped at 12 vehicles at full quality; trucks produce more spray than cars, and stationary vehicles produce none. Both batches are rendered in world space before the mirror pass. They are disabled on dry roads and use the current floating origin. Time advances only on active render frames.

Headlamp and rear-lamp streaks are procedural approximations, not ray-traced or screen-space reflections. Braking intensifies rear streaks; player headlights continue to illuminate the Phong asphalt directly, with a tighter wet specular highlight. No new render target, texture download or dependency is required. Existing weather physics and traffic AI are unchanged.


## Automatic time of day (0.4.7)

The fixed Daylight and Darkness settings are retained. Automatic cycle adds a simulated clock with continuous lighting transitions; see [Day/night cycle](day-night.md). Precipitation remains independent.

## Dynamic weather (0.4.8)

Automatic weather introduces variable precipitation, gradual drying and weather-aware traffic. See [Dynamic Weather](dynamic-weather.md). Fixed presets remain available.

## Heavy rain (0.4.9)

The fixed Rain preset is now moderate; Heavy rain uses the full rain and wetness envelope and can trigger temporary traffic skids. See [Heavy Rain & Traffic Skids](heavy-rain.md) for current parameters.

## Roof shelter

Petrol-station canopies and workshop roofs block falling rain using their actual rotated facility-box footprints in global coordinates. Rain outside the roof remains visible. Direct rain audio and new windscreen droplets stop when the camera is beneath a roof; existing drops run off or can be wiped away. Roof shelter does not change global weather, road wetness, tire grip or traffic spray.
