# Heavy Rain & Traffic Skids

In Driving settings, select Weather → Heavy rain. Fixed Rain now uses rainfall intensity 0.45 and surface wetness 0.75; Heavy rain uses 1.0 for both. Automatic weather can also trigger skids during intense rain. Previous saved Rain settings now select moderate rain.

A separate seeded random stream checks for incidents once per active simulation second. Chance reaches 20% per eligible check at full intensity and wetness; it is zero at intensity ≤ 0.73 or wetness ≤ 0.65. Only same-direction passenger cars 30–150 m ahead, travelling at least 18 m/s and not changing lanes or yielding after contact, are eligible. One skid may be active at a time. A 24-second cooldown follows a 3.4-second event.

The vehicle drifts up to 0.72 m from the lane centre, yaws by up to 0.13 rad and decelerates. Hazard lights flash, and the driver recovers to the lane centre. The existing longitudinal spacing guard remains authoritative; the shared traffic pose drives the renderer and nearby Rapier colliders. The player can collide with the skidding car normally. Incidents do not deliberately cause pileups or spin cars across the median. Existing skids complete even if weather changes; no new incidents start in dry or moderate rain.

This is a deterministic gameplay approximation of temporary loss of control, not a physical aquaplaning solver. No additional assets, draw calls or dependencies are required.
