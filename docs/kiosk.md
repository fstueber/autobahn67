# Kiosk and pedestrians

The service-area shop is an explorable building with an open entrance, a roof, shelves, a counter and seven procedural product displays. Indicative virtual euro prices are shown when looking toward a nearby product. No purchases or inventory are implemented yet.

## Leave your car

Park on the forecourt, stop completely, engage P or the parking brake and switch the engine off. Open More and select Leave car, or press F. A clear exit point beside the car is required. The vehicle stays parked at its exact position, with fuel, condition and transmission unchanged. The driving cockpit and mirrors are hidden while walking.

Use WASD to move, Up/Down arrows to walk forward/backward, Left/Right arrows to turn, or drag the view with mouse or touch to look around. Mobile users can hold the four directional buttons while dragging the view with a second finger. Walk through the kiosk entrance and look at shelves to display product names and prices. Return to the car door and select Enter car or press F. The distance hint shows how far the car is from you. Escape or Pause freezes on-foot movement, traffic and weather; Resume walking continues it.

## AI shoppers

The two rotating passenger-car parking visitors can leave their cars and navigate to the kiosk using bounded, obstacle-aware paths. They spend a short time in the shop and return along a route to their own vehicle. Cars remain parked until the shopping trip and parking dwell have both completed. Station drivers yield to pedestrians; walkers avoid walls, shelves and vehicle footprints. Pedestrians are non-physical visual actors, not damage targets. Truck, pump and repair visitors retain their existing behaviour.

## Implementation

The building and walking collision share oriented facility geometry, with a pedestrian-only entrance protected by bollards. Roof geometry is also included in rain shelter checks. A bounded A* grid generates shopper routes; moving visitors can reroute if a car obstructs their path. The player is limited to the station forecourt. Traffic remains live during walking; the player's parked chassis is held fixed rather than simulated with driving controls. The walking camera uses the same scene and floating origin as driving. A small pool of procedural animated people and one nearby kiosk light use no external assets.

The first version uses simple geometric models, fixed shopping destinations, illustrative prices and no inventory, purchase or checkout system. Footstep and outdoor on-foot audio are not implemented. Walking is session-only and cannot extend onto the motorway.
