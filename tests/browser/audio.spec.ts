import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

/** Install the analyser in the browser realm. A string containing an arrow
 * function is only evaluated as an expression by Playwright, not invoked. */
async function installAnalyser(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as {
      audio: { context: AudioContext; gate: GainNode };
      rms: () => number;
    };
    const analyser = w.audio.context.createAnalyser();
    w.audio.gate.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    w.rms = () => {
      analyser.getFloatTimeDomainData(samples);
      return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
    };
  });
  expect(await page.evaluate('typeof window.rms')).toBe('function');
}

// Exercise the real Web Audio graph without Three.js, WASM, or a physical speaker.
// Concatenate only the dependency-free modules in dependency order.
test('procedural audio activates, emits signal, mutes, suspends and resumes', async ({ page }) => {
  const paths = ['core/driving.ts', 'core/music.ts', 'core/audio.ts', 'core/wet-road.ts', 'audio/driving-audio.ts'];
  const modules = await Promise.all(paths.map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<button id="activate">Activate</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO});
    const sample = {rpm:3000,speed:100,throttle:.8,offroad:false,gear:3};
    const listener = {x:0,z:0,vx:0,vz:-25,rightX:1,rightZ:0};
    const sources = [{id:'x',x:-3,z:-5,vx:0,vz:-20,speed:20,truck:false,acceleration:0}];
    document.getElementById('activate').onclick=()=>audio.start();
    setInterval(()=>audio.update(sample,listener,sources),40);
    </script>`);
  expect(await page.evaluate('audio.state')).toBe('idle');
  await page.click('#activate');
  await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  expect(await page.evaluate('audio.voiceCount')).toBe(6);
  await installAnalyser(page);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate('audio.setSettings({...DEFAULT_AUDIO,muted:true})');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate('audio.setSettings({...DEFAULT_AUDIO}); audio.collision(120); sample.gear=4');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate('audio.pause()');
  await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
  await page.click('#activate');
  await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  expect(await page.evaluate('audio.voiceCount')).toBe(6);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  expect(errors).toEqual([]);
});

test('sound preferences persist independently of graphics preferences', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#audio-settings summary').click();
  await page.locator('#audio-muted').check();
  await page.locator('#audio-music').selectOption('night-drive');
  await page.locator('#audio-music-volume').press('End');
  await page.locator('#audio-engine').focus();
  await page.locator('#audio-engine').press('Home');
  for (let i = 0; i < 7; i++) await page.locator('#audio-engine').press('ArrowRight');
  await expect(page.locator('#audio-engine-value')).toHaveText('35%');
  await page.reload(); await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#audio-settings summary').click();
  await expect(page.locator('#audio-muted')).toBeChecked();
  await expect(page.locator('#audio-music')).toHaveValue('night-drive');
  await expect(page.locator('#audio-music-volume')).toHaveValue('100');
  await expect(page.locator('#audio-engine')).toHaveValue('35');
  await page.locator('#start').click(); await expect(page.locator('#overlay')).toBeHidden();
});

test('horn and indicator click produce independent procedural effects', async ({ page }) => {
  const paths = ['core/driving.ts', 'core/music.ts', 'core/audio.ts', 'core/wet-road.ts', 'audio/driving-audio.ts'];
  const modules = await Promise.all(paths.map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  // Use a secure localhost origin for AudioWorklet, without loading the game.
  await page.route('**/__audio-effects-test', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html><body></body></html>'
  }));
  await page.goto('/__audio-effects-test');
  await page.setContent('<button id="activate">Activate</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO});
    document.querySelector('#activate').onclick=()=>audio.start();
    </script>`);
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  // Measure every audio render quantum, not main-thread timer samples. A busy
  // renderer can otherwise miss a complete 45 ms relay or 320 ms horn pulse.
  await page.evaluate(async () => {
    const { context } = (window as unknown as { audio: { context: AudioContext } }).audio;
    const source = `class PeakMeter extends AudioWorkletProcessor {
      constructor() {
        super(); this.peak = 0;
        this.port.onmessage = () => this.port.postMessage(this.peak);
      }
      process(inputs) {
        for (const channel of inputs[0] || []) {
          let energy = 0;
          for (const sample of channel) energy += sample * sample;
          if (channel.length) this.peak = Math.max(this.peak, Math.sqrt(energy / channel.length));
        }
        return true;
      }
    }
    registerProcessor('peak-meter', PeakMeter);`;
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    try { await context.audioWorklet.addModule(url); }
    finally { URL.revokeObjectURL(url); }
  });
  const peak = (command: 'horn' | 'relay') => page.evaluate(async command => {
    const { audio } = window as unknown as { audio: {
      context: AudioContext; gate: GainNode; horn(): void; indicatorClick(): void;
    } };
    const ctx = audio.context;
    const meter = new AudioWorkletNode(ctx, 'peak-meter', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    // The worklet outputs silence; the existing audible graph is unchanged.
    audio.gate.connect(meter); meter.connect(ctx.destination);
    try {
      // Allow the graph connection to reach the render thread before playback.
      const ready = ctx.currentTime + .08;
      while (ctx.currentTime < ready) await new Promise<void>(resolve => setTimeout(resolve, 10));
      const end = ctx.currentTime + .55;
      if (command === 'horn') audio.horn(); else audio.indicatorClick();
      while (ctx.currentTime < end) await new Promise<void>(resolve => setTimeout(resolve, 10));
      return await new Promise<number>(resolve => {
        meter.port.onmessage = event => resolve(Number(event.data));
        meter.port.postMessage('read');
      });
    } finally { audio.gate.disconnect(meter); meter.disconnect(); meter.port.close(); }
  }, command);
  expect(await peak('horn')).toBeGreaterThan(.001);
  expect(await peak('relay')).toBeGreaterThan(.0001);
  await page.evaluate('audio.pause()'); await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
});

test('refuelling sound uses the existing graph and respects mute and suspension', async ({ page }) => {
  const modules = await Promise.all(['core/driving.ts', 'core/music.ts', 'core/audio.ts', 'core/wet-road.ts', 'audio/driving-audio.ts'].map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  await page.setContent('<button id="activate">Start pump</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO});
    document.querySelector('#activate').onclick=()=>audio.startPump();
    </script>`);
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await installAnalyser(page);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.0001);
  await page.evaluate('audio.setSettings({...DEFAULT_AUDIO,muted:true})');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate('audio.pause()'); await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
  expect(await page.evaluate('audio.voiceCount')).toBe(6);
});


test('rain sound is audible at rest, clears in dry weather and suspends on pause', async ({ page }) => {
  const modules = await Promise.all(['core/driving.ts', 'core/music.ts', 'core/audio.ts', 'core/wet-road.ts', 'audio/driving-audio.ts'].map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  await page.setContent('<button id="activate">Activate</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO});
    window.raining = true;
    const sample = {rpm:0,speed:0,throttle:0,offroad:false,gear:0};
    const listener = {x:0,z:0,vx:0,vz:0,rightX:1,rightZ:0};
    document.querySelector('#activate').onclick=()=>audio.start();
    setInterval(()=>audio.update(sample,listener,[],window.raining),40);
    </script>`);
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await installAnalyser(page);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate('window.raining=false');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate('window.raining=true');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate('audio.pause()');
  await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
});


test('optional music loops independently of effects and respects pause, mute and service', async ({ page }) => {
  const paths = ['core/driving.ts', 'core/music.ts', 'core/audio.ts', 'core/wet-road.ts', 'audio/driving-audio.ts'];
  const modules = await Promise.all(paths.map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  await page.setContent('<button id="activate">Drive</button><button id="service">Service</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO, engine:0, traffic:0, effects:0});
    document.querySelector('#activate').onclick=()=>audio.start();
    document.querySelector('#service').onclick=()=>audio.startPump();
    </script>`);
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await installAnalyser(page);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  const music = {music:'road-trip', musicVolume:1, master:.55, engine:0, traffic:0, effects:0, muted:false};
  await page.evaluate(settings => (window as any).audio.setSettings(settings), music);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate(settings => (window as any).audio.setSettings(settings), {...music, musicVolume:0});
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate(settings => (window as any).audio.setSettings(settings), {...music, music:'night-drive'});
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate(settings => (window as any).audio.setSettings(settings), {...music, music:'night-drive', muted:true});
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate(settings => (window as any).audio.setSettings(settings), {...music, music:'night-drive'});
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate('audio.pause()'); await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
  await page.click('#service'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate('audio.pause()'); await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.001);
  await page.evaluate(settings => (window as any).audio.setSettings(settings), {...music, music:'off'});
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
});
