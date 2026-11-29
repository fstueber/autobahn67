# Dynamic Weather

Version 0.4.8 adds optional automatic weather alongside the existing fixed Clear and Rain presets. Open More → Settings / pause, then select Weather → Automatic weather in Driving settings. Time of day remains independent, including the automatic day/night clock.

## Simulation

Rainfall intensity and road wetness are independent fractions between zero and one. Automatic mode starts from the existing surface and rainfall, holds its initial target for 75 active simulation seconds, then selects episodes lasting 60–180 seconds. Clear and heavy rain transition through light rain (target 0.45). Light rain can transition to clear or heavy rain using a seeded random stream. Intensity moves toward its target at 1/18 per second. Wetness increases proportionally to rainfall (35 seconds from dry to saturated at full intensity), and declines at 1/100 per second when rain intensity is negligible. These are deliberately accelerated gameplay parameters, not a meteorological model. Clock speed does not accelerate weather.

Only active fixed simulation steps advance weather. Pause, service operations and backgrounding freeze it. The mode, intensity, wetness, target, episode timer and random state persist on pause or settings changes under `autobahn-unlimited.weather.v1` and `autobahn-unlimited.dynamic-weather.v1`. Fixed Clear and Rain apply immediately; switching to Automatic retains the surface. The default remains fixed Clear. Return to road does not reset weather.

## Effects

Rain intensity controls cloud cover, fog, light, falling rain, windscreen droplet accumulation and cabin rain audio. Wetness controls road color/specularity, grip, service braking, traffic spray, reflections and wet tire hiss. Grip ranges from 1 to 0.68 and service braking from 1 to 0.72; stationary holding force remains unchanged. The existing rendering budgets remain in place; mirrors retain their previous render cadence.

## Traffic and assistance

Adverse-condition severity is the maximum of intensity and wetness. Traffic uses immutable base driver profiles adjusted at runtime: up to 25% lower desired speed, 65% longer time headway, 2 m extra minimum gap and reduced acceleration/braking parameters. Lane changes require larger predicted gaps and a higher benefit threshold. Existing collision/bumper guards remain active.

ACC increases its time headway from 1.8 to 3 seconds and its minimum gap from 4 to 6 m. The effective free-road target is capped between 190 and 142.5 km/h depending on severity, without modifying the selected target. The closing-speed envelope is also more conservative. Manual gas/brake overrides, conventional cruise and limiter behavior are preserved. This is gameplay assistance, not a real-world safety model.

## Tests

`tests/dynamic-weather.test.ts` covers deterministic transitions, persistence, drying, manual presets, lighting, traction, audio, droplets, traffic and ACC. Rendering and browser tests check partial wetness and automatic-mode integration. Run `npm test` and `npm run test:browser` after installing dependencies.

## Heavy rain (0.4.9)

Fixed Heavy rain is now available, and sufficiently intense automatic rain can trigger the same traffic skids. See [Heavy Rain & Traffic Skids](heavy-rain.md).
