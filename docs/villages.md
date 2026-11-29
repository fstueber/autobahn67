# Living villages

Version 0.4.17 extends the rural route with a four-way village junction. The main Landstraße stays continuous. Two short paved side streets extend 30 metres to either side, so the player can turn off, explore the junction and return. Use the same steering and vehicle controls as on the motorway. The streets terminate locally; they do not yet connect to separate destinations.

## Junctions

Villages with traffic lights alternate the existing main-road phase and a side-road phase. The side road is green from second 28 to 39 of the existing 46-second cycle, followed by amber and red. Clearance intervals separate conflicting movements. At unsignalized villages, side traffic yields to approaching main-road traffic. One side-road car approaches, waits for a clear junction, crosses and leaves the local scene. Main-road AI waits if the junction is still occupied. The player remains responsible for braking and steering. Dashboard warnings cover red side-road lights, yield junctions and occupied intersections.

## Street life

The active village has two parked passenger cars in marked bays, four animated pedestrians on pavements, a bakery facade, a church tower, houses with windows and doors and a bus shelter. Pavements are visual surfaces, not raised physical curbs. Building and shelter obstacles use the shared rural geometry and existing fixed colliders. Vehicles share the traffic renderer and collision proxies. Pedestrians remain on the sidewalk, are non-damage targets and do not yet cross the road. There is no bus service, village walking mode, accessible building interior or continuous side-road journey yet.

All traffic and pedestrian animation uses simulation time, including pause. The active village population is bounded to three extra vehicles and four people; it streams out when the player leaves. Side-road vehicles appear and retire at the local street ends. Existing rural traffic, tractors, weather, music and motorway routes remain unchanged.

## Validation

`npm run test:unit` includes geometry checks across 21 routes, conflicting signal phases, yielding, crossing movement, pedestrian pavement bounds and main-road junction blocking. `npm run test:physics` and `npm run test:rendering` require the installed game dependencies.
