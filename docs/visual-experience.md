# Visual Experience — 0.1.2

## Direction

A fictional German motorway in daylight, viewed from a left-hand-drive car. The aim is a semi-realistic, lightweight driving experience. All graphical assets in this release are original procedural geometry, generated textures, or HTML/CSS/SVG. No external asset requests are required.

## Rendering

- One sky dome, centred at the camera, with analytic gradient, cloud noise and sun glow. Existing fog obscures distant geometry. Sky changes are visual only.
- 128 × 128 mipmapped, repeat-wrapped grass and asphalt textures with metre-based UV coordinates. Chunk seams share road samples and texture coordinates. Lane markings have global 18 m cycles with 6 m dashes and a depth offset to reduce distant flicker.
- Road chunks remain bounded to eight 160 m segments. Shared materials and geometry are retained; only chunk-owned strip geometries and instance buffers are disposed during streaming.
- Two types of decorative blue signs alternate every 800 m; they do not promise functional exits or represent an actual route. White/black delineators repeat every 50 m. Signs and scenery remain deterministic across origin rebasing.
- Instanced mixed conifers, deciduous trees, and simple flattened ground shadow discs. No expensive dynamic shadow maps. Existing adaptive pixel ratio remains enabled.

## Cockpit

The cockpit is an original screen-space overlay, not a GLB interior. It adds a bonnet silhouette, layered dashboard, trim, vents, glass glint and adjusted instrument placement. The steering wheel is deliberately partly cropped in landscape to preserve the road view and leave the speed and gear display readable. Both pedals remain independently accessible while steering. The cockpit uses no external webfonts.

## Verification

Run `npm install`, `npm test`, `npm run build`, and `npm run test:browser` after installing Chromium via Playwright. Registry DNS failure prevented the complete build in the authoring environment.

The four new pure tests cover deterministic scenery and global spacing. The static cockpit layout test verifies five interactive controls at four viewport sizes; equivalent checks passed using system Chromium and Python Playwright without loading Three.js or Rapier. This is not a substitute for a running-game test.

Manual acceptance on a physical phone:

- Start driving; confirm the sky shader compiles, the horizon blends with fog, and all scenery appears correctly.
- Confirm lane markings and asphalt remain stable across road chunk boundaries, particularly at high speed.
- Drive several kilometres; signs must face approaching traffic, and terrain must remain continuous through origin rebasing. Monitor GPU memory and draw counts.
- Ensure the speed and gear readouts remain visible with the wheel rotated and the accelerator held.
- Rotate the phone while paused and during driving; confirm the scene redraws correctly.
- Compare frame rates and battery/thermal behaviour on iOS Safari and Android Chrome. Aim for 60 FPS and accept 30 FPS on lower-end devices; actual performance is not yet measured.

## Deferred

Full 3D cockpit, working mirrors, traffic, petrol stations, audio, dynamic weather, collision-enabled roadside objects and actual device profiling are outside this iteration. No project license has yet been selected.
