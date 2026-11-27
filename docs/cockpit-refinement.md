# Cockpit refinement

Version 0.3.5 is a presentation and interaction release. The HTML/CSS/SVG cockpit overlays the existing Three.js world; it does not introduce a 3D vehicle interior or modify Rapier, traffic, fuel, temperature, assistance or equipment rules.

## Layout

Landscape is the primary layout: steering wheel and instrument cluster on the left, foldable control console near the bottom centre, and fuel/condition instruments above the right-hand pedals. Exterior mirrors sit higher to clear the dashboard. Portrait uses a horizontal six-button console and a separate bottom quick-control strip. Landscape keeps the wheel partially cropped to preserve the windscreen.

The Drive, Lights and Cruise banks remain mutually exclusive. The game opens with Drive visible. Tap the selected bank again to fold it; tap any bank to reopen it. All state remains unchanged when switching banks. The bank tabs expose their expanded state and refer to the associated controls via `aria-controls`.

## Quick controls

Left indicator, horn, right indicator and cruise cancel are always reachable independently of the selected bank. These are screen-aligned controls beside the wheel, not buttons rotating with the wheel. They share the original equipment and cruise handlers, including pointer ownership, interruption handling, manual override and state synchronization. A second thumb can operate them without taking ownership of the steering or pedal pointer.

## Instruments

The speedometer and tachometer use bounded needle angles and labelled scales. The speed, gear, current assistance state, fuel, estimated range, average consumption, condition and coolant temperature remain visible when the console is folded. Existing instrument warnings and sounds are retained. Controls are styled as physical buttons with distinct active states and keyboard focus indicators.

## Validation

120 dependency-free unit tests pass. Static Chromium layout checks cover 874×402, 667×375, 568×320, 390×844, 320×568 and 1280×720 with all three banks and the folded state. Hit targets, overlap, text overflow and sample high-speed/warning readings were checked. Browser regression tests also exercise real quick-control state synchronization and cancellation, but require the full dependencies and production build to run. Actual mobile safe-area insets, visual quality in the running 3D world and ergonomics require device testing. No new runtime dependencies are needed.
