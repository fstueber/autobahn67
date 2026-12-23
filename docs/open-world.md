# Open world – 0.4.48 to 0.4.57

The fixed-step world clock feeds the existing vehicle simulations and the new deterministic travel routes. Coordinates are expressed as world X, longitudinal progress and floor height. `FreeWalkWorld` resolves nearby floor surfaces, station obstacles, walls, excavation boundaries and harbour water; the camera remains on the same travelling coordinate system, without loading screens. Cabin walking uses vehicle-local coordinates.

| Service | Stops | Travel |
| --- | --- | --- |
| S3 / S4 | Five per city | Curb-running street tram, passenger/manual |
| U3 / U4 | Five per city | North–south crossing metro, passenger/manual |
| RE10 / RE11 | Three per regional corridor | End-to-end regional rail, passenger/manual |
| Taxi | Three per city | Hbf, centre, airport/harbour |
| X50 | Two per corridor | Regional coach |
| TW101 | Two regional airports | Automatic flight |
| F1 | Two harbour quays | Automatic ferry |

The earlier city line and station systems remain available. The new route timetable, renderer, passenger controls and platform animations share route IDs and poses; they do not depend on frame rate. The new manually operated routes enforce station authority and a three-second door dwell, and can hand off to automatic operations at stations. Aircraft/ships use simplified geometry and path kinematics, not a fully simulated aviation or maritime transport system.

The pedestrian guide is a nearby-stop compass and distance list, not turn-by-turn routing. It intentionally does not teleport the player.
