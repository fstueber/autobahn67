# Sound Experience (v0.2.4)

All audio is generated at runtime with the native Web Audio API. No asset downloads, audio libraries, backend or microphone access are required. The existing physics, traffic, camera and input systems are unchanged; the audio system consumes their state and contact notifications.

## Audio graph

- Player engine: triangle oscillator plus filtered sawtooth harmonic. A four-cylinder four-stroke approximation produces a fundamental of RPM / 30 Hz. Accelerator load raises gain and cutoff frequency; changes are smoothed to prevent zipper noise. Gear changes trigger short filtered noise transients.
- Road effects: shared two-second deterministic white-noise buffer with independent loop offsets. Wind uses a band-pass filter, tire noise uses a low-pass filter. Wind gain increases with speed and the tire mix changes on grass. Contact entries play a short filtered noise burst with a 350 ms cooldown.
- Traffic: six persistent oscillator voices with low-pass filtering and stereo panning (mono fallback where StereoPanner is unavailable). At most six nearest vehicles within 100 m are selected; gain fades with distance, and radial relative velocities determine a bounded Doppler pitch factor. The listener uses the chassis heading and local coordinates, so floating-origin rebasing does not alter relative positions.
- Separate engine, traffic and effects gain buses feed a master bus, a pause gate and a compressor. The compressor controls transient peaks but cannot enforce a physical sound-pressure limit; device volume remains under the user's control.

Audio parameters are scheduled at up to 30 Hz. Audio processing uses browser-native nodes and a single context; voice count does not grow with traffic population. This is synthesized, approximate vehicle audio, not recorded or automotive-grade acoustics. Sound does not affect simulation outcomes.

## Preferences

Open **Sound settings** in the start or pause menu. Master (55%), engine (70%), traffic (55%) and road/effects (55%) are independent; mute is initially off. These are provisional mix levels. Preferences are validated and saved in `autobahn-unlimited.audio.v1` in localStorage. Storage failure leaves session settings available. The game remains playable with sound disabled or unavailable.

## Lifecycle

The AudioContext is created only on Start/Resume when not muted, in the synchronous user gesture handler. Pause, visibility loss, focus loss, orientation changes and graphics interruptions silence the gate, clear transient state and suspend the context. Explicit Resume reuses the graph. Recovery/reset clear old impact and gear-change state. Browsers can independently interrupt audio; if audio does not return, pause and explicitly resume. Stereo panning is not a full 3D acoustics or occlusion simulation.

## Device acceptance checks

1. Start on iOS Safari and Android Chrome. No sound should play until Start. Verify audible idle, acceleration and automatic gear changes.
2. Verify wind and tire sound increases with speed and changes off road. Test passing cars and oncoming trucks using headphones at a comfortable volume.
3. Test contact sound and recovery without repeated loud transients.
4. Pause, switch apps, rotate and resume. Confirm audio stops during interruption and restarts only on explicit Resume.
5. Set each slider, mute, reload and confirm settings persist. Verify mute can be enabled before starting.
6. Check performance and battery/thermal behaviour with mirrors and dense traffic enabled. No physical-device results have been collected yet.

## Verification

`npm run test:unit` covers settings, engine and surface mixing, Doppler direction, attenuation, stereo placement, voice selection and invalid data. `tests/browser/audio.spec.ts` includes a standalone Web Audio signal and lifecycle regression and an integrated game settings persistence test. The standalone graph was manually exercised in headless Chromium using transpiled source, and the signal was nonzero during driving and zero after mute. Six static viewport checks passed for the sound settings. Full application build and integrated browser checks are pending npm dependency installation.
