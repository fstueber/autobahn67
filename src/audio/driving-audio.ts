import {humanSoundSources,humanSoundSamples,humanVoiceLine,type CrowdListener,type HumanSoundKind} from '../core/human-audio.ts';
import type {Pedestrian} from '../traffic/pedestrians.ts';
import { MUSIC_SAMPLE_RATE, renderMusic } from '../core/music.ts';
import type { MusicTrack } from '../core/music.ts';
import { wetAudioMix } from '../core/wet-road.ts';
import { engineMix, MAX_AUDIO_VOICES, selectTrafficSounds } from '../core/audio.ts';
import type { AudioSettings, EngineSample, Listener, SoundVehicle } from '../core/audio.ts';

interface Voice { id: string | null; oscillator: OscillatorNode; filter: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode | null }
interface Noise { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode }
const smooth = (param: AudioParam, value: number, now: number, time = .055) => {
  param.cancelScheduledValues(now); param.setTargetAtTime(value, now, time);
};
/** One lazily activated Web Audio graph. All long-running sources are reused, and
 * traffic voices are capped regardless of world size. The simulation never depends on audio. */
export class DrivingAudio {
  private context: AudioContext | null = null;
  private master!: GainNode;
  private gate!: GainNode;
  private engineBus!: GainNode;
  private trafficBus!: GainNode;
  private effectsBus!: GainNode;
  private musicBus!: GainNode;
  private musicBuffer: AudioBuffer | null = null;
  private musicTrack: MusicTrack = 'off';
  private musicSource: AudioBufferSourceNode | null = null;
  private musicEnvelope: GainNode | null = null;
  private musicOffset = 0;
  private musicStarted = 0;
  private drivingMusic = false;
  private engine!: OscillatorNode;
  private harmonic!: OscillatorNode;
  private engineFilter!: BiquadFilterNode;
  private engineGain!: GainNode;
  private wind!: Noise;
  private road!: Noise;
  private rail!: Noise;
  private steps!:Noise;
  private lastFootstep=-Infinity;
  private stationSpeech?:SpeechSynthesisUtterance;
  private personSpeech?:SpeechSynthesisUtterance;
  private crowdBuffers=new Map<HumanSoundKind,AudioBuffer>();
  private crowdEvents=new Map<string,number>();
  private crowdActive=new Set<AudioBufferSourceNode>();
  private lastPersonSpeech=-Infinity;
  private lastCrowdUpdate=-Infinity;
  private rain!: Noise;
  private wetTire!: Noise;
  private impact!: Noise;
  private shift!: Noise;
  private starter!: Noise;
  private relay!: Noise;
  private pump!: Noise;
  private workshop!: Noise;
  private hornGain!: GainNode;
  private lastHorn = -Infinity;
  private voices: Voice[] = [];
  private active = false;
  private unavailable = false;
  private lastGear: number | null = null;
  private lastImpact = -Infinity;
  private lastUpdate = -Infinity;
  private settings: AudioSettings;
  constructor(settings: AudioSettings) { this.settings = { ...settings }; }
  get state(): string { return this.unavailable ? 'unavailable' : this.context?.state ?? 'idle'; }
  get voiceCount(): number { return this.voices.length; }
  get needsUpdate(): boolean {
    return this.active && !this.settings.muted && this.context?.state === 'running' && this.context.currentTime - this.lastUpdate >= 1 / 30;
  }
  /** A teleport or recovery is not a gear change or a new collision. */
  resetTransient(): void {
    this.lastGear = null; this.lastImpact = -Infinity; this.lastUpdate = -Infinity; this.lastHorn = -Infinity;
    const ctx = this.context; if (!ctx || this.unavailable) return;
    for (const gain of [this.impact.gain, this.shift.gain, this.starter.gain, this.relay.gain, this.pump.gain, this.workshop.gain, this.hornGain, ...this.voices.map(v => v.gain)]) {
      gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setValueAtTime(0, ctx.currentTime);
    }
    for (const voice of this.voices) voice.id = null;
  }
  private bus(ctx: AudioContext, destination: AudioNode, initial = 0): GainNode {
    const node = ctx.createGain(); node.gain.value = initial; node.connect(destination); return node;
  }
  private noise(ctx: AudioContext, buffer: AudioBuffer, destination: AudioNode, type: BiquadFilterType, cutoff: number, offset: number): Noise {
    const source = ctx.createBufferSource(); source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = cutoff; filter.Q.value = .5;
    const gain = this.bus(ctx, destination); source.connect(filter).connect(gain); source.start(0, offset); return { source, filter, gain };
  }
  private init(): AudioContext {
    const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Constructor) throw new Error('Web Audio is not available');
    const ctx = new Constructor(); this.context = ctx;
    // Limiter is a final safety net for transient mixing; user gains stay below unity.
    const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -18; limiter.knee.value = 12; limiter.ratio.value = 8; limiter.attack.value = .003; limiter.release.value = .15; limiter.connect(ctx.destination);
    this.gate = this.bus(ctx, limiter); this.master = this.bus(ctx, this.gate);
    this.engineBus = this.bus(ctx, this.master); this.trafficBus = this.bus(ctx, this.master); this.effectsBus = this.bus(ctx, this.master); this.musicBus = this.bus(ctx, this.master);
    this.engineGain = this.bus(ctx, this.engineBus); this.engineFilter = ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.Q.value = .7; this.engineFilter.connect(this.engineGain);
    this.engine = ctx.createOscillator(); this.engine.type = 'triangle'; this.engine.frequency.value = 850 / 30; this.engine.connect(this.engineFilter); this.engine.start();
    this.harmonic = ctx.createOscillator(); this.harmonic.type = 'sawtooth'; this.harmonic.frequency.value = 850 / 15; this.harmonic.connect(this.bus(ctx, this.engineFilter, .24)); this.harmonic.start();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
    let seed = 0x12345678;
    for (let i = 0; i < data.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; data[i] = seed / 2147483648 - 1; }
    this.wind = this.noise(ctx, buffer, this.effectsBus, 'bandpass', 1000, 0);
    this.road = this.noise(ctx, buffer, this.effectsBus, 'lowpass', 950, .41);
    this.rail = this.noise(ctx, buffer, this.effectsBus, 'lowpass', 390, .69);
    this.steps=this.noise(ctx,buffer,this.effectsBus,'bandpass',380,.24);
    this.rain = this.noise(ctx, buffer, this.effectsBus, 'highpass', 2200, .93);
    this.wetTire = this.noise(ctx, buffer, this.effectsBus, 'bandpass', 1400, 1.37);
    this.impact = this.noise(ctx, buffer, this.effectsBus, 'lowpass', 650, .83);
    this.shift = this.noise(ctx, buffer, this.engineBus, 'bandpass', 340, 1.22);
    this.starter = this.noise(ctx, buffer, this.engineBus, 'bandpass', 190, 1.61);
    this.relay = this.noise(ctx, buffer, this.effectsBus, 'bandpass', 1800, .15);
    this.pump = this.noise(ctx, buffer, this.effectsBus, 'bandpass', 420, .62);
    this.workshop = this.noise(ctx, buffer, this.effectsBus, 'bandpass', 1500, .34);
    this.hornGain = this.bus(ctx, this.effectsBus);
    for (const frequency of [410, 490]) {
      const tone = ctx.createOscillator(); tone.type = 'triangle'; tone.frequency.value = frequency;
      tone.connect(this.bus(ctx, this.hornGain, .5)); tone.start();
    }
    for (let i = 0; i < MAX_AUDIO_VOICES; i++) {
      const oscillator = ctx.createOscillator(); oscillator.type = 'triangle'; oscillator.frequency.value = 50;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = .5;
      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      const gain = this.bus(ctx, pan ?? this.trafficBus);
      if (pan) pan.connect(this.trafficBus);
      oscillator.connect(filter).connect(gain); oscillator.start(); this.voices.push({ id: null, oscillator, filter, gain, pan });
    }
    this.setSettings(this.settings); return ctx;
  }
  /** Retain the playback position during stops; only one loop is active. */
  private stopMusic(): void {
    const source = this.musicSource, envelope = this.musicEnvelope, ctx = this.context;
    if (!source || !envelope || !ctx) return;
    this.musicSource = null; this.musicEnvelope = null;
    const now = ctx.currentTime;
    this.musicOffset = (this.musicOffset + Math.max(0, now - this.musicStarted)) % source.buffer!.duration;
    envelope.gain.cancelScheduledValues(now); envelope.gain.setTargetAtTime(0, now, .005);
    source.onended = () => { source.disconnect(); envelope.disconnect(); };
    source.stop(now + .025);
  }
  private syncMusic(): void {
    const ctx = this.context;
    if (!ctx || this.unavailable) return;
    const track = this.settings.music;
    if (track !== this.musicTrack) {
      this.stopMusic(); this.musicBuffer = null; this.musicOffset = 0; this.musicTrack = track;
    }
    smooth(this.musicBus.gain, this.settings.musicVolume, ctx.currentTime, .025);
    if (!this.active || !this.drivingMusic || this.settings.muted || track === 'off' || this.settings.musicVolume === 0) {
      this.stopMusic(); return;
    }
    if (this.musicSource) return;
    // Music is optional: allocation failure must not disable driving audio.
    try {
      if (!this.musicBuffer) {
        const samples = renderMusic(track);
        const buffer = ctx.createBuffer(1, samples.length, MUSIC_SAMPLE_RATE);
        buffer.getChannelData(0).set(samples); this.musicBuffer = buffer;
      }
      const source = ctx.createBufferSource(), envelope = this.bus(ctx, this.musicBus);
      source.buffer = this.musicBuffer; source.loop = true; source.connect(envelope);
      const now = ctx.currentTime;
      source.start(now, this.musicOffset); smooth(envelope.gain, 1, now, .025);
      this.musicSource = source; this.musicEnvelope = envelope; this.musicStarted = now;
    } catch { /* Optional soundtrack unavailable; effects remain functional. */ }
  }
  setSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    if(this.settings.muted||this.settings.master===0||this.settings.effects===0){this.stopStationSpeech();this.stopCrowd();}
    const ctx = this.context; if (!ctx || this.unavailable) return;
    const now = ctx.currentTime;
    smooth(this.master.gain, settings.muted ? 0 : settings.master, now);
    smooth(this.engineBus.gain, settings.engine, now); smooth(this.trafficBus.gain, settings.traffic, now); smooth(this.effectsBus.gain, settings.effects, now);
    this.syncMusic();
  }
  /** Invoke synchronously inside Start/Resume or unmute gesture, before awaiting anything. */
  start(withMusic = true): void {
    this.active = true; this.drivingMusic = withMusic;
    if (this.unavailable || this.settings.muted) return;
    try {
      const ctx = this.context ?? this.init();
      smooth(this.gate.gain, 1, ctx.currentTime, .025);
      this.syncMusic();
      void ctx.resume().catch(() => { /* Browser may require another explicit gesture. */ });
    } catch {
      this.unavailable = true;
      if (this.context) void this.context.close().catch(() => {});
    }
  }
  /** Immediately mute before suspending, including when a resume promise is pending. */
  pause(): void {
    this.stopStationSpeech();this.stopCrowd();
    this.active = false; this.drivingMusic = false;this.lastFootstep=-Infinity; this.stopMusic(); this.lastHorn = -Infinity; this.lastGear = null; this.lastUpdate = -Infinity; this.lastImpact = -Infinity;
    const ctx = this.context; if (!ctx || this.unavailable) return;
    const now = ctx.currentTime;
    for (const gain of [this.gate, this.engineGain, this.wind.gain, this.road.gain, this.rail.gain,this.steps.gain, this.rain.gain, this.wetTire.gain, this.impact.gain, this.shift.gain, this.starter.gain, this.relay.gain, this.pump.gain, this.workshop.gain, this.hornGain, ...this.voices.map(v => v.gain)]) {
      gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(0, now);
    }
    for (const voice of this.voices) voice.id = null;
    void ctx.suspend().catch(() => {});
  }
  /** Called only from a pump start gesture while driving is paused. */
  startPump(): void {
    this.start(false);
    const ctx = this.context;
    if (!ctx || this.unavailable) return;
    smooth(this.pump.gain.gain, .19, ctx.currentTime, .04);
  }
  /** Reusable workshop-tool sound, gated by the service lifecycle. */
  startWorkshop(): void {
    this.start(false);
    const ctx = this.context;
    if (!ctx || this.unavailable) return;
    smooth(this.workshop.gain.gain, .14, ctx.currentTime, .04);
  }
  private burst(node: Noise, gain: number, duration: number, now: number): void {
    node.gain.gain.cancelScheduledValues(now); node.gain.gain.setValueAtTime(gain, now); node.gain.gain.exponentialRampToValueAtTime(.0001, now + duration); node.gain.gain.setValueAtTime(0, now + duration + .01);
  }
  /** Called on new contact events, not persistent overlap. Rate-limited to avoid repeated noise. */
  collision(speedKmh: number): void {
    const ctx = this.context;
    if (!this.active || this.settings.muted || !ctx || ctx.state !== 'running' || ctx.currentTime - this.lastImpact < .35) return;
    this.lastImpact = ctx.currentTime; this.burst(this.impact, .10 + .22 * Math.min(1, Math.max(0, speedKmh / 120)), .22, ctx.currentTime);
  }
  /** Locally synthesised, distant low-frequency thunder. */
  thunder():void{
    const ctx=this.context;if(!this.active||this.settings.muted||ctx?.state!=='running')return;
    const duration=3.1,buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate),samples=buffer.getChannelData(0);
    let noise=0;for(let i=0;i<samples.length;i++){noise=.993*noise+.007*(Math.random()*2-1);samples[i]=noise*4*Math.sin(Math.PI*i/samples.length);}
    const source=ctx.createBufferSource(),gain=this.bus(ctx,this.effectsBus,.18);source.buffer=buffer;source.connect(gain);source.onended=()=>{source.disconnect();gain.disconnect();};source.start();
  }
  /** Short synthesized starter motor cue, only for a successful ignition transition. */
  ignitionStart(): void {
    const ctx = this.context;
    if (this.active && !this.settings.muted && ctx?.state === 'running') this.burst(this.starter, .14, .36, ctx.currentTime);
  }
  /** Short relay cue synchronized to the simulation's half-cycle. */
  indicatorClick(): void {
    const ctx = this.context;
    if (this.active && !this.settings.muted && ctx?.state === 'running') this.burst(this.relay, .09, .045, ctx.currentTime);
  }
  /** A bounded two-tone horn pulse; no new sources are allocated per press. */
  horn(): void {
    const ctx = this.context;
    if (!this.active || this.settings.muted || ctx?.state !== 'running' || ctx.currentTime - this.lastHorn < .35) return;
    const now = ctx.currentTime, gain = this.hornGain.gain; this.lastHorn = now;
    gain.cancelScheduledValues(now); gain.setValueAtTime(0, now); gain.linearRampToValueAtTime(.16, now + .025);
    gain.setValueAtTime(.16, now + .23); gain.linearRampToValueAtTime(0, now + .32);
  }
  private stopStationSpeech():void {
    if(this.stationSpeech&&typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
    this.stationSpeech=undefined;
  }
  /** No external TTS service: speak only if a local German voice exists.
   * The station board and chime work even without speech synthesis. */
  announceStation(track:number,type:string,destination:string):void {
    this.stationChime();
    if(!this.active||this.settings.muted||this.settings.master===0||this.settings.effects===0||typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')return;
    const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('de'));
    if(!voice)return;
    this.stopPersonSpeech();this.stopStationSpeech();
    const message=new SpeechSynthesisUtterance(`Gleis ${track}. ${type==='Regional'?'Regionalzug':type} nach ${destination}. Bitte einsteigen.`);
    message.voice=voice;message.lang=voice.lang;message.rate=.95;message.volume=this.settings.master*this.settings.effects;
    message.onend=message.onerror=()=>{if(this.stationSpeech===message)this.stationSpeech=undefined;};
    this.stationSpeech=message;speechSynthesis.speak(message);
  }
  rollingTrain(moving:boolean):void {
    const ctx=this.context;
    if(this.active&&!this.settings.muted&&ctx?.state==='running')smooth(this.rail.gain.gain,moving?.24:0,ctx.currentTime,.12);
  }
  /** Original two-note station chime, routed through the existing effects volume. */
  stationChime():void {
    const ctx=this.context;
    if(!this.active||this.settings.muted||ctx?.state!=='running')return;
    for(const [i,frequency] of [523.25,659.25].entries()){
      const tone=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+i*.24;
      tone.type='sine';tone.frequency.value=frequency;
      gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.12,start+.025);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.32);
      tone.connect(gain).connect(this.effectsBus);tone.start(start);tone.stop(start+.33);
      tone.onended=()=>{tone.disconnect();gain.disconnect();};
    }
  }
  busDoors():void {
    const ctx=this.context;if(this.active&&!this.settings.muted&&ctx?.state==='running')this.burst(this.shift,.13,.65,ctx.currentTime);
  }
  private stopPersonSpeech(){
    if(this.personSpeech&&typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
    this.personSpeech=undefined;
  }
  private stopCrowd(){
    this.stopPersonSpeech();
    for(const source of this.crowdActive)try{source.stop();}catch{/* Already ended. */}
    this.crowdActive.clear();this.crowdEvents.clear();this.lastPersonSpeech=-Infinity;this.lastCrowdUpdate=-Infinity;
  }
  /** Short spatial footfalls, suitcase wheels and indistinct local murmurs.
   * On supported browsers, nearby conversations also use installed local
   * language voices. No network voice service is contacted. */
  crowd(listener:CrowdListener,people:readonly Pedestrian[],time:number):void{
    const ctx=this.context;
    if(!this.active||this.settings.muted||ctx?.state!=='running'||ctx.currentTime-this.lastCrowdUpdate<.09)return;
    const now=ctx.currentTime;this.lastCrowdUpdate=now;
    const sounds=humanSoundSources(listener,people,time);
    for(const cue of sounds){
      const key=cue.id+':'+cue.kind;
      if(this.crowdEvents.get(key)===cue.event||this.crowdActive.size>=8)continue;
      this.crowdEvents.set(key,cue.event);
      let buffer=this.crowdBuffers.get(cue.kind);
      if(!buffer){const samples=humanSoundSamples(cue.kind,ctx.sampleRate);buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);buffer.getChannelData(0).set(samples);this.crowdBuffers.set(cue.kind,buffer);}
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=this.bus(ctx,this.effectsBus,cue.gain),pan=typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():undefined;
      filter.type='lowpass';filter.frequency.value=Math.max(500,3400/(1+cue.distance*.17));
      source.buffer=buffer;source.playbackRate.value=cue.pitch;source.connect(filter);
      if(pan){pan.pan.value=cue.pan;filter.connect(pan).connect(gain);}else filter.connect(gain);
      this.crowdActive.add(source);source.onended=()=>{this.crowdActive.delete(source);source.disconnect();filter.disconnect();pan?.disconnect();gain.disconnect();};source.start();
    }
    if(this.crowdEvents.size>128){const keep=new Set(sounds.map(c=>c.id+':'+c.kind));for(const key of this.crowdEvents.keys())if(!keep.has(key))this.crowdEvents.delete(key);}
    if(now-this.lastPersonSpeech<7||this.stationSpeech||this.personSpeech||typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')return;
    const person=sounds.find(s=>s.kind==='murmur'&&s.distance<3.6)?.person;
    if(!person||speechSynthesis.speaking||speechSynthesis.pending)return;
    const voices=speechSynthesis.getVoices().filter(v=>v.localService&&v.lang.toLowerCase().startsWith('de')).sort((a,b)=>a.voiceURI.localeCompare(b.voiceURI));
    if(!voices.length)return;
    const line=humanVoiceLine(person.id,time),voice=voices[Math.min(voices.length-1,Math.floor(line.voice*voices.length))];
    const message=new SpeechSynthesisUtterance(line.text);message.voice=voice;message.lang=voice.lang;message.rate=line.rate;message.pitch=line.pitch;
    const dist=Math.hypot(person.x-listener.x,person.progress-listener.progress);
    message.volume=Math.min(.35,this.settings.master*this.settings.effects*.42/(1+dist*.28));
    if(message.volume<=.001)return;
    this.lastPersonSpeech=now;this.personSpeech=message;message.onend=message.onerror=()=>{if(this.personSpeech===message)this.personSpeech=undefined;};
    speechSynthesis.speak(message);
  }
  /** Use the same spatial traffic mixer while walking or riding, with mode-specific ambience. */
  ambient(listener:Listener,sources:readonly SoundVehicle[],rain:number,mode:'walk'|'rail'|'road'|'air'|'water',speed:number,moving:boolean):void{
    const ctx=this.context;if(!ctx||ctx.state!=='running'||!this.active||this.settings.muted)return;
    this.update({rpm:0,gear:0,throttle:0,speed:0,offroad:false},listener,sources,rain>0,rain,rain);
    const now=ctx.currentTime,s=Math.max(0,Math.min(1,speed/32));
    smooth(this.rail.gain.gain,mode==='rail'?.08+.16*s:0,now,.14);
    smooth(this.wind.gain.gain,mode==='air'?.13+.15*s:mode==='water'?.11:mode==='road'?.06*s:0,now,.16);
    smooth(this.road.gain.gain,mode==='road'?.10*s:mode==='water'?.07:0,now,.16);
    if(mode==='walk'&&moving&&now-this.lastFootstep>.39){this.lastFootstep=now;this.burst(this.steps,.12,.16,now);}
  }
  update(sample: EngineSample, listener: Listener, sources: readonly SoundVehicle[], raining = false, intensity = Number(raining), wetness = Number(raining), bus=false): void {
    const ctx = this.context;
    if (!this.active || this.settings.muted || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // Audio parameter scheduling at up to 30 Hz; DSP itself runs on the audio thread.
    if (now - this.lastUpdate < 1 / 30) return;
    this.lastUpdate = now;
    const mix = engineMix(sample);
    const wet = wetAudioMix(raining, sample.speed, sample.offroad, intensity, wetness);
    smooth(this.rain.gain.gain, wet.rain, now);
    smooth(this.wetTire.gain.gain, wet.tire, now); smooth(this.wetTire.filter.frequency, wet.tireCutoff, now);
    smooth(this.engine.frequency, mix.frequency*(bus ? .58 : 1), now); smooth(this.harmonic.frequency, mix.frequency * 2*(bus ? .58 : 1), now);
    smooth(this.engineGain.gain, mix.engine, now); smooth(this.engineFilter.frequency, mix.cutoff, now);
    smooth(this.wind.gain.gain, mix.wind, now); smooth(this.road.gain.gain, mix.road, now); smooth(this.road.filter.frequency, mix.roadCutoff, now);
    if (sample.rpm > 0 && this.lastGear !== null && this.lastGear > 0 && sample.gear > 0 && this.lastGear !== sample.gear) this.burst(this.shift, .10, .12, now);
    this.lastGear = sample.gear;
    const sounds = selectTrafficSounds(listener, sources), ids = new Set(sounds.map(s => s.id));
    for (const voice of this.voices) if (voice.id !== null && !ids.has(voice.id)) { voice.id = null; smooth(voice.gain.gain, 0, now); }
    for (const sound of sounds) {
      const voice = this.voices.find(v => v.id === sound.id) ?? this.voices.find(v => v.id === null);
      if (!voice) continue;
      if (voice.id !== sound.id) { voice.gain.gain.cancelScheduledValues(now); voice.gain.gain.setValueAtTime(0, now); voice.id = sound.id; }
      smooth(voice.oscillator.frequency, sound.frequency, now); smooth(voice.filter.frequency, sound.cutoff, now);
      smooth(voice.gain.gain, sound.gain, now); if (voice.pan) smooth(voice.pan.pan, sound.pan, now);
    }
  }
}
