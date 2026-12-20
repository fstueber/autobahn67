# Regional bus – line 201

Choose **Regional bus · Line 201** in the vehicle selector before starting. The default Balu car is unchanged. The bus shares the physics world, steering, transmission, weather, traffic and audio systems with the car. It has a 12 m × 2.55 m chassis, a 6 m wheelbase, a 100 km/h governor and a 150 L fuel tank starting at 90 L. Its higher camera and exterior mirror positions match the vehicle profile.

## Drive the line

| Stop | Forward direction, world progress |
| --- | ---: |
| Waldheim Zentrum | 3,716 m |
| Sonnenfeld Zentrum | 8,516 m |
| Mühlenbach Zentrum | 13,316 m |

Use the existing motorway exits and rural routes. Follow the village signs, the yellow 15 m stopping outline and the H symbol on the navigation map. More shows the next stop and approximate distance along the world axis. At the terminal the route reverses: manually turn around on the connected road network and approach the opposite-direction stop. There is no teleport or automatic steering.

## Stop and exchange passengers

Stop in the marked lane, with the centre of the bus near the centre of the outline and aligned in the travel direction. Press **O** or **DOORS**. The doors animate, and the parking interlock applies braking and suppresses accelerator input until they are fully closed. Passengers leave first, then waiting passengers board, one at a time. The doors cannot be closed during exchange. When the dashboard/More panel reports readiness, press O or DOORS again.

The capacity is 75. Each rider has a target stop. The session tracks boarding count, completed terminal arrivals, missed stops and punctual arrivals (within 60 simulation seconds of schedule). Passing the scheduled stop by more than 90 m without serving it records a missed stop. The first schedule target is 150 active seconds from departure, with 360 seconds between subsequent stops. Pausing freezes the schedule and exchange.

## Displays and sound

The digital signs show a clock, the real player service's destination and an estimated arrival in minutes, or `Jetzt` when stopped. Estimates are based on longitudinal distance and nominal travel speed, not a full routing forecast. Stops without an active scheduled player service say `Kein aktiver Bus`. The bus has sliding doors, a procedural cabin, seated passenger representations, destination boards and a lower engine pitch and synthesized door cue. Bus information is accessible in More without enlarging the normal car cockpit.

## Scope and limitations

The player bus was introduced in 0.4.28; [scheduled AI buses](scheduled-buses.md) were added in 0.4.29. Stops are marked in-lane (not dedicated pull-out bays). Passenger movement is a bounded scripted curb-to-door animation, not full pedestrian navigation or rigid-body collision inside the bus. The visible passenger models represent seated passengers, not all 75 possible riders. There is no depot, fare system, spoken announcements, kneeling or separate bus maintenance facility. Existing car-sized pump, workshop and parking-bay transactions are intentionally disabled for the bus; emergency roadside assistance remains available. The garage and interchanges were designed for cars and actual bus clearance through the entire network has not yet been verified. A full production build and live Rapier/Three.js testing are required before considering the feature production-verified.
