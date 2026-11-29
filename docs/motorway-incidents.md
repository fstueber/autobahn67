# Motorway incidents

Temporary breakdowns make traffic flow less predictable without inserting arbitrary obstacles into the road. Passenger cars and trucks already driving on the motorway may brake, stop in their lane, flash their hazard lights and resume driving after a short interruption.

## Scheduling

- Automatic scheduling begins after 45 seconds of active simulation time, with opportunities once per simulated second.
- The scheduler selects an existing forward-carriageway vehicle 140–320 m ahead, moving at least 12 m/s and not changing lanes or yielding after contact. It runs only while the player is travelling forward or stationary on the main lanes.
- Start times are separated by at least 90 seconds. There is at most one breakdown or heavy-rain skid active across motorway traffic.
- A separate seeded random stream selects the vehicle and stop duration. Identical player input and seed reproduce the same incidents.

## Traffic response

The affected vehicle decelerates at 3.2 m/s² (bounded by its weather-adjusted emergency braking capability); normal following constraints may require stronger braking. Its lane and lateral offset remain unchanged. Once stopped, the dwell timer runs for 25–45 seconds of simulation time. Hazard lamps flash throughout the incident; brake lights remain lit. The car then accelerates with its normal driver profile, with a short lane-change cooldown.

Other drivers use the existing intelligent driver model and emergency braking bounds. They can change lanes only when the existing predicted clearance and courtesy checks allow. Stopped followers approaching a breakdown may also look for a safe alternative lane. With no safe gap, the queue remains until traffic can move again. The front-to-back bumper clearance guard continues to prevent AI overlap. Adaptive cruise control sees the same stationary leader as regular traffic.

## Player information

Within 300 m of a breakdown or its contiguous slow queue, the compact dashboard shows `BREAKDOWN` or `QUEUE` with the approximate distance. More displays the full message, including the blocked lane. Critical fuel, condition and contact messages have priority. The warning clears when the breakdown ends or the incident leaves the streaming window. A residual queue may take longer to disperse.

The simulation freezes when paused. A large relocation reseeds the nearby fleet; incidents are not saved as persistent world objects. No new render passes, assets, collision proxies, controls or dependencies are required. Existing hazard lamps, brake lights, mirrors and traffic collision proxies represent the same affected vehicle.

## Scope

This is a gameplay-calibrated kinematic breakdown, not a mechanical failure solver or towing simulation. There are no emergency service vehicles, permanent roadworks or scripted multi-car collisions. Traffic queues arise from the actual follower model, so their lengths and lifetimes vary with traffic density and lane availability.
