# Compact mobile cockpit

Version 0.4.3+cockpit.4 revises the HTML/CSS/SVG driving overlay. Its design is inspired by contemporary production-car interiors: black instrument housing, restrained metallic trim, a three-spoke steering wheel and physical-style switches. No external assets or 3D interior are required. The driving-view logo and portrait rotation banner have been removed. The steering wheel hub carries a compact Balu wordmark.

## Layout

Landscape is preferred. The wheel is aligned with the instrument cluster; left/right indicators, horn and cruise cancellation sit in two columns beside it. The trip/route display is inside the cluster, and fuel and condition instruments sit above the pedals. The centre console starts folded. Only pause and road recovery remain in the upper-right corner; the interior mirror stays centred. The slim roof, pillars and dashboard preserve windscreen space.

Portrait keeps the wheel below the instruments, quick controls in a bottom row and the folded console on the passenger side. Opening a console temporarily places its six controls above the cluster. All buttons retain at least 44 × 44 CSS pixel touch targets. The wheel is partially cropped in landscape, but its visible portion remains a touch target. Safe-area insets are used when positioning the main controls.

## Operation

Tap Drive, Lights or Cruise to open the corresponding panel; tap it again to fold it. The selected transmission, lighting and assistance states do not change when opening or closing panels. The steering-column shortcuts stay available. The tabs expose their expanded state and point to the relevant panel via `aria-controls`.

The speedometer, RPM, gear, cruise target, equipment lamps, route, distance, fuel level, range, consumption, condition and coolant temperature remain visible. Driving physics, traffic, damage, service transactions, sounds and keyboard shortcuts are unchanged.

## Validation

The static HTML/CSS checks exercise eight viewport sizes and four console states, checking actual pointer hit targets, minimum dimensions, mirror aperture bounds, component overlap and long instrument readings. The 152 existing dependency-free unit tests pass. Full WebGL/Rapier runtime and device ergonomics require local testing.

## Mirror visibility

The mirror render targets are composited into the main WebGL canvas behind the cockpit overlay. The mirror housings must remain transparent, with the rim drawn using an inset shadow. Only the glass placeholder is opaque before the first mirror render. Pixel-level browser checks verify both states across compact portrait and landscape layouts.
