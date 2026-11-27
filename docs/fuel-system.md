# Fuel system (v0.3.0)

## Gameplay

The player starts a new journey with 12 L in a 50 L petrol tank. This is a deliberate partial-tank gameplay calibration, not a specification of a real vehicle. The dashboard shows the actual remaining litres, a proportional gauge, estimated remaining range and recent average consumption in L/100 km. At 5 L or less the display warns of low fuel. At zero, engine torque and engine audio cease; steering, braking, traffic and rolling sounds remain available. The driver can coast and brake to a stop. Once the speed is below 1 km/h the game pauses and offers a free 5 L emergency refill, then requires explicit resume. The refill cannot be requested while moving or with fuel already in the tank. This is a temporary child-friendly fallback; normal service-station refuelling and payment are planned for v0.4.0. Road recovery does not refill the tank. Reloading starts a new journey; fuel is not persisted yet, just as vehicle position and trip distance are not persisted.

## Simulation

`FuelTank` is pure TypeScript, owned by `Car`, not the UI. Each 60 Hz tick requests fuel before the Rapier physics step. The actual drive force is multiplied by the available fraction on the last partially fuelled tick. Fuel is deducted only during active simulation; menu time, background tabs and paused frames do not consume fuel. The brake continues to override the accelerator. No artificial stop or teleport occurs when the tank becomes empty. The existing drivetrain is otherwise unchanged.

The nominal consumption model uses:

- Warm idle: 0.7 L/h.
- Requested wheel power: total driven-wheel force times planar speed, capped at 125 kW.
- Petrol energy: 8.9 kWh/L; approximate tank-to-wheel efficiency: 27%.
- Additional engine loss proportional to RPM above idle and throttle demand.
- Closed-throttle overrun fuel cut above 1,500 RPM and 5 m/s (approximate in-gear condition).

The model estimates requested drivetrain power, not measured tire-contact power; it does not simulate a torque converter, detailed thermodynamics, warm-up, grade or a full engine fuel map. Vehicle mass remains unchanged with fuel level. These values are provisional gameplay calibrations.

## Range estimate

The range estimate uses a distance-weighted history of fuel consumed and actual planar displacement, initialized with 5 km at 8 L/100 km. Previous observations decay exponentially over a 10 km characteristic distance. Fuel consumed while stationary is included. The average is bounded below by 3 L/100 km to prevent implausibly large range estimates during long coasting. Range in kilometres equals remaining litres divided by the estimated average consumption times 100. Teleportation, recovery and floating-origin rebasing add no artificial distance. The displayed range is rounded down and the visible fuel volume is rounded to one decimal; the underlying tank retains full numerical precision.

## Validation

Run `npm run test:unit`, `npm run test:physics`, `npm run test:rendering`, `npm run build` and `npm run test:browser`. Unit coverage includes idle consumption, power/load, overrun, speed calibration, reserve warning, final-tick fuel exhaustion, range and refill limits; Rapier tests cover empty-tank movement and assistance, fuel conservation on recovery, and power loss at speed. Browser tests cover cockpit layout and pause/recovery fuel behaviour. Real-device and full dependency-based tests remain outstanding in the authoring environment because npm registry DNS resolution fails.
