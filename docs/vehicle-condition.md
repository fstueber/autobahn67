# Vehicle condition

Version 0.3.4 introduces session-local damage and thermal state. The model is deliberately forgiving and does not depict injuries, broken bodywork or individual mechanical failures.

## Impacts

The Rapier player chassis is sampled immediately before and after the world solver. If traffic contact entry or guardrail contact is reported, the magnitude of the planar velocity change (m/s) estimates impact severity. Ordinary acceleration and service braking are not treated as impacts. Damage per eligible solver step is `clamp((deltaV - 1) * 1.35, 0, 45)` percentage points. Small changes and stationary contact cost nothing. Guardrail scraping can accumulate damage if successive impacts are significant. This approximation does not measure collision energy or attribute simultaneous contacts individually; actual calibration needs runtime driving tests.

Condition starts at 100%. Power scales from full power to 35% as condition falls (zero at disabled state). Tire friction scales from 100% to 75%. Service brakes and steering inputs remain available; the physics response still depends on tire grip. Ordinary recovery does not repair, refuel or cool the vehicle.

## Temperature

The simulated coolant starts warm at 85°C. A first-order thermal model approaches an equilibrium that depends on engine RPM, throttle, condition and road speed. Airflow improves cooling, while a damaged engine heats more easily. With ignition off the engine cools toward 20°C. The simulation advances only during gameplay, not in menus.

| Threshold | Behaviour |
| --- | --- |
| Condition below 75% | SERVICE lamp and optional emergency repairs at rest |
| Coolant at least 110°C | HOT lamp, progressive torque reduction, cruise assistance cancelled |
| Coolant at least 125°C | Latched thermal shutdown, STOP lamp |
| Condition 0% | Engine disabled, STOP lamp |

Thermal shutdown remains latched after cooling so the engine cannot unexpectedly restart. Fuel exhaustion and damage shutdown are separate causes. Adding fuel alone cannot restart a disabled engine.

## Assistance

Stop the car (below 1 km/h) and open the pause menu. Emergency repair is available below 75% condition, during overheating, or after shutdown. A disabled car automatically pauses once stopped. Assistance restores at least 75% condition, cools to at most 85°C and clears the shutdown latch. If the engine was disabled and fuel remains, it becomes running again, but gameplay resumes only after the player explicitly presses Resume. An intentionally stopped healthy engine is not restarted by a preventive repair. Fuel assistance is independent and adds five litres when empty. If both problems occur, the player can request both services in either order. A full workshop repair and pricing are deferred to the service-area/economy releases.

Condition and coolant are displayed in the existing fuel console. The model is session-local; reloading starts a new journey. No new dependencies are needed.

## Verification

Run `npm run test:unit`, `npm run test:physics`, `npm run test:rendering`, `npm run build`, and `npm run test:browser`. The pure model tests cover impacts, degradation, cooling, thermal shutdown, repair and timestep independence. Additional physics and browser regressions cover contact damage, preservation during recovery and condition instruments. Full runtime integration still needs testing with installed dependencies and on physical smartphones.
