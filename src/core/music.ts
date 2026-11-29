/** Original procedural instrumental arrangements, rendered once per selected track.
 * No recordings, network requests or frame-driven scheduling are involved. */
export type MusicTrack = 'off' | 'road-trip' | 'night-drive';
export const MUSIC_SAMPLE_RATE = 22050;
export function parseMusicTrack(value: unknown): MusicTrack {
  return value === 'road-trip' || value === 'night-drive' ? value : 'off';
}

const arrangements = {
  'road-trip': {
    bpm: 112, chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]],
    melody: [[72, 76, 79, 76], [72, 69, 76, 74], [69, 72, 77, 72], [71, 74, 79, 74]],
    percussion: .038, pluck: .065,
  },
  'night-drive': {
    bpm: 88, chords: [[45, 52, 55, 60], [41, 48, 52, 57], [48, 55, 59, 64], [43, 50, 53, 59]],
    melody: [[69, 72, 76, 71], [69, 72, 77, 76], [67, 71, 76, 74], [67, 71, 74, 72]],
    percussion: .017, pluck: .045,
  },
} as const;

/** Eight bars, with click-free envelopes and a bounded mono buffer (< 2 MB).
 * Notes are in MIDI pitch notation; all arrangements are original to the game. */
export function renderMusic(track: Exclude<MusicTrack, 'off'>): Float32Array {
  const arrangement = arrangements[track], rate = MUSIC_SAMPLE_RATE;
  const beat = Math.round(rate * 60 / arrangement.bpm);
  const data = new Float32Array(32 * beat), tau = Math.PI * 2;
  const note = (start: number, duration: number, midi: number, gain: number, voice: 'pad' | 'bass' | 'pluck') => {
    const length = Math.min(duration, data.length - start);
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    const attack = Math.min(length / 4, rate * (voice === 'pad' ? .16 : .012));
    const release = Math.min(length / 3, rate * (voice === 'pad' ? .3 : .06));
    for (let i = 0; i < length; i++) {
      const t = i / rate, phase = tau * frequency * t;
      const envelope = Math.min(1, i / attack, (length - 1 - i) / release);
      const wave = voice === 'pad' ? .75 * Math.sin(phase) + .25 * Math.sin(phase * 1.002)
        : voice === 'bass' ? .8 * Math.sin(phase) + .2 * Math.sin(phase * 2)
        : (.72 * Math.sin(phase) + .2 * Math.sin(phase * 2) + .08 * Math.sin(phase * 3)) * Math.exp(-t * 5);
      data[start + i] += gain * envelope * wave;
    }
  };
  let seed = 0x438591ab;
  for (let bar = 0; bar < 8; bar++) {
    const chord = arrangement.chords[bar % 4], melody = arrangement.melody[bar % 4], start = bar * 4 * beat;
    for (const pitch of chord) note(start, 4 * beat, pitch, .027, 'pad');
    for (let step = 0; step < 4; step++) {
      const at = start + step * beat;
      note(at, Math.floor(beat * .83), chord[step === 2 ? 1 : 0] - 12, .071, 'bass');
      note(at + Math.floor(beat * (step % 2 ? .5 : .18)), Math.floor(beat * .48), melody[(step + (bar >= 4 ? 1 : 0)) % 4], arrangement.pluck, 'pluck');
      // Soft kick and brushed off-beat percussion; seeded for repeatable audio.
      const length = Math.floor(rate * .12);
      for (let i = 0; i < length; i++) {
        const t = i / rate, env = Math.min(1, i / (rate * .004)) * (1 - i / length) ** 2;
        const kick = Math.sin(tau * (49 * t + 5 * (1 - Math.exp(-t * 24))));
        data[at + i] += arrangement.percussion * env * kick * (step % 2 ? .65 : 1);
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[at + Math.floor(beat / 2) + i] += arrangement.percussion * .32 * env * (seed / 2147483648 - 1);
      }
    }
  }
  // The arrangement is deliberately quiet relative to the engine and horn.
  // Explicit zero endpoints avoid discontinuities at the loop boundary.
  data[0] = data[data.length - 1] = 0;
  return data;
}
