# Background music

Open More → Settings / pause → Sound settings and select Background music: Off, Road Trip (112 BPM), or Night Drive (88 BPM). Adjust Music volume independently (default 35%) and resume driving. The master volume and Mute all sound also apply to music. The selected track and volume are saved in the existing audio preferences. Music is off by default, including when upgrading older settings.

The original procedural instrumental arrangements consist of eight bars of synthesized pad, bass, melody and percussion. Each loops continuously. Only the selected track is synthesized, at 22,050 Hz into a mono buffer of less than 2 MB. No audio files, external services, streaming connections or new dependencies are required.

Music shares the existing Web Audio context and master/gate, with its own gain bus. Playback begins after the Start/Resume gesture. Pausing, backgrounding the page, leaving the car or service operations stop music; returning to driving resumes the selected loop at its stored position. Changing track starts a new arrangement. Only preferences are persisted, not playback position. Music is optional and allocation failure does not stop the existing engine/effects audio.

Tests cover validation, deterministic bounded samples, the loop seam, settings persistence, audio playback, independent volume, mute, suspension and service isolation.
