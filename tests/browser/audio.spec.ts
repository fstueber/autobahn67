import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Exercise the real Web Audio graph without Three.js, WASM, or a physical speaker.
// Concatenate only the three dependency-free modules in dependency order.
test('procedural audio activates, emits signal, mutes, suspends and resumes', async ({ page }) => {
  const paths = ['core/driving.ts', 'core/audio.ts', 'audio/driving-audio.ts'];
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
  await page.evaluate(`() => { window.analyser=audio.context.createAnalyser(); audio.gate.connect(analyser);
    window.rms=()=>{const data=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((a,v)=>a+v*v,0)/data.length);}; }`);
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
  await page.locator('#audio-engine').focus();
  await page.locator('#audio-engine').press('Home');
  for (let i = 0; i < 7; i++) await page.locator('#audio-engine').press('ArrowRight');
  await expect(page.locator('#audio-engine-value')).toHaveText('35%');
  await page.reload(); await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#audio-settings summary').click();
  await expect(page.locator('#audio-muted')).toBeChecked();
  await expect(page.locator('#audio-engine')).toHaveValue('35');
  await page.locator('#start').click(); await expect(page.locator('#overlay')).toBeHidden();
});

test('horn and indicator click produce independent procedural effects', async ({ page }) => {
  const paths = ['core/driving.ts', 'core/audio.ts', 'audio/driving-audio.ts'];
  const modules = await Promise.all(paths.map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  await page.setContent('<button id="activate">Activate</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO});
    document.querySelector('#activate').onclick=()=>audio.start();
    </script>`);
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await page.evaluate(`() => {
    window.analyser=audio.context.createAnalyser(); audio.gate.connect(analyser);
    window.rms=()=>{const d=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((a,v)=>a+v*v,0)/d.length);};
  }`);
  // Sample in the browser rather than using the default polling interval, which could miss a short click.
  const peak = (command: string) => page.evaluate<number,string>(command => new Promise(resolve => {
    const w = window as unknown as { audio: { horn():void; indicatorClick():void }; rms():number };
    if (command === 'horn') w.audio.horn(); else w.audio.indicatorClick();
    let maximum = 0; const start = performance.now();
    const timer = setInterval(() => { maximum = Math.max(maximum,w.rms()); if (performance.now()-start>450) { clearInterval(timer); resolve(maximum); } }, 10);
  }), command);
  expect(await peak('horn')).toBeGreaterThan(.001);
  await page.waitForTimeout(100);
  expect(await peak('relay')).toBeGreaterThan(.0001);
  await page.evaluate('audio.pause()'); await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
});

test('refuelling sound uses the existing graph and respects mute and suspension', async ({ page }) => {
  const modules = await Promise.all(['core/driving.ts', 'core/audio.ts', 'audio/driving-audio.ts'].map(async path => {
    const source = await readFile(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      .replace(/^import .*?;\s*$/gm, '').replace(/^export \{\};?\s*$/gm, '').replace(/\bexport /g, '');
  }));
  await page.setContent('<button id="activate">Start pump</button><script>' + modules.join('\n') + `
    window.audio = new DrivingAudio({...DEFAULT_AUDIO});
    document.querySelector('#activate').onclick=()=>audio.startPump();
    </script>`);
  await page.click('#activate'); await expect.poll(() => page.evaluate('audio.state')).toBe('running');
  await page.evaluate(`() => { window.analyser=audio.context.createAnalyser(); audio.gate.connect(analyser);
    window.rms=()=>{const d=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((a,v)=>a+v*v,0)/d.length);}; }`);
  await expect.poll(() => page.evaluate<number>('rms()')).toBeGreaterThan(.0001);
  await page.evaluate('audio.setSettings({...DEFAULT_AUDIO,muted:true})');
  await expect.poll(() => page.evaluate<number>('rms()')).toBeLessThan(.0001);
  await page.evaluate('audio.pause()'); await expect.poll(() => page.evaluate('audio.state')).toBe('suspended');
  expect(await page.evaluate('audio.voiceCount')).toBe(6);
});
