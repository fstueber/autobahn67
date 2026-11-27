# Mirrors (v0.2.3)

The three cockpit mirrors display the actual streamed motorway and traffic using the same Three.js scene as the driver's view. This is a rear-facing camera approximation rather than physically traced reflection or a model of convex automotive glass. The bodywork/cabin is not a 3D model and does not appear in the mirrors. Blind spots remain possible; the game is not a driving training simulator.

## Rendering architecture

- `core/mirrors.ts` defines camera positions, quality profiles, frame scheduling, horizontal UV reflection and viewport conversion.
- `rendering/mirrors.ts` owns one perspective camera and render target per mirror, and a shared orthographic compositing pass. The rear camera looks backward; exterior cameras are offset laterally and point slightly outward. Only chassis yaw is inherited to avoid unnecessary roll/pitch motion.
- `rendering/scene.ts` updates the world and instanced traffic once per frame, refreshes due mirror textures, renders the main view, then composites the cached textures into screen-space rectangles. The same WebGL context is used throughout. No GPU readback, extra canvases, model duplication or physics updates are needed.
- `index.html` and `styles.css` provide transparent mirror apertures and frames. CSS coordinates are converted to bottom-left logical viewport pixels; Three.js applies its renderer pixel ratio. The geometry reverses horizontal UVs once (no vertical flip). The mirror pass restores the renderer viewport, render target, clear setting and world fog before the main view.
- Short mirror fog (65–150 m) masks the finite 160 m rear traffic window; the camera far plane still includes the procedural sky dome. World origin rebasing is inherited from the main scene's current positions. A vehicle reset/recovery forces an immediate refresh.

## Quality and mobile performance

| Setting | Rear texture width | Exterior texture width (each) | Rear Hz cap | Exterior Hz cap (each) |
| --- | ---: | ---: | ---: | ---: |
| Off | 0 | 0 | 0 | 0 |
| Low | 128 | 96 | 10 | 6 |
| Balanced | 224 | 144 | 15 | 10 |
| High | 320 | 192 | 24 | 15 |
| Automatic | Low below 85% main render scale, otherwise Balanced | | | |

Texture height follows the actual aperture aspect ratio. Texture dimensions are physical texels independent of device pixel ratio. Frequencies are upper bounds, not guaranteed frame rates. The round-robin scheduler permits at most one extra world render per normal frame, distributes updates fairly and does not run during paused/backgrounded gameplay. Initial rendering, layout/quality changes and reset/recovery can refresh all three views in one frame. Each visible mirror requires one small compositing draw per forward frame. Turning mirrors off hides the frames and disposes their render targets; the setting is independent of manual main graphics quality and is persisted in the existing local settings record. Automatic is conservative and never selects High. No additional runtime dependencies are used.

## Validation checklist

1. Start and confirm all three live views appear in the cockpit. Observe traffic passing on both sides. Objects should move naturally in the corresponding mirror; compare left/right with the forward scene and check that the image is not vertically inverted.
2. Drive through a curve and across a world-origin shift; mirrors should continue following the car with no stale road or missing frames. Recover to the road; the mirror views should refresh immediately.
3. Pause; the mirrors should freeze with the main world. Toggle Off, Low, Balanced and High from Driving settings; the frames should hide in Off, reappear in other modes, and the setting should survive reload. Test switching browser orientation and returning from the background.
4. Check a physical iPhone and Android device. Ensure exterior and interior mirror placement does not obscure important controls and notifications. Enable FPS display and compare Off, Automatic and High on the same journey. Record sustained FPS and thermal behaviour. Reduce mirror quality independently if needed.

Validation performed in the authoring environment: 58 dependency-free unit tests, strict checking of core/input/traffic TypeScript, and standalone static Chromium layout/control checks at 874×402, 667×375, 568×320, 390×844, 320×568 and 1280×720. The new Three.js mock-renderer test and running-game Playwright mirror test were added but could not be executed because npm DNS resolution is unavailable. No live mirror screenshot or measured mobile performance is claimed.
