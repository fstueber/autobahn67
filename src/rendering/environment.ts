import * as THREE from 'three';
import { seededRandom, type SignKind } from '../core/scenery.ts';

/** All textures are original and generated locally, with no downloads or external fonts. */
function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Seamless, mipmapped surface grain. UVs are expressed in global road metres. */
export function surfaceTexture(kind: 'asphalt' | 'grass'): THREE.CanvasTexture {
  const random = seededRandom(kind === 'asphalt' ? 62 : 177);
  const texture = canvasTexture(128, 128, ctx => {
    const data = ctx.createImageData(128, 128);
    const base = kind === 'asphalt' ? [125, 128, 132] : [125, 157, 87];
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const coarse = Math.sin(x * Math.PI / 32) * Math.cos(y * Math.PI / 32) * (kind === 'grass' ? 8 : 2);
      const noise = (random() - 0.5) * (kind === 'asphalt' ? 36 : 27) + coarse;
      for (let c = 0; c < 3; c++) data.data[i + c] = base[c] + noise;
      data.data[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Blue German-inspired motorway signs for a fictional route, not navigational information. */
export function signTexture(kind: SignKind): THREE.CanvasTexture {
  return canvasTexture(512, 256, ctx => {
    ctx.fillStyle = '#07549a'; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.strokeRect(8, 8, 496, 240);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    if (['rural-exit','rural-now','rural-return','village','village-end','roundabout','signal-ahead'].includes(kind)) {
      const yellow = kind === 'village' || kind === 'village-end' || kind === 'roundabout' || kind === 'signal-ahead';
      if (yellow) { ctx.fillStyle='#f4cc46'; ctx.fillRect(0,0,512,256); ctx.strokeStyle='#252b30';ctx.strokeRect(8,8,496,240);ctx.fillStyle='#242a2e'; }
      const labels: Partial<Record<SignKind, readonly [string,string]>> = {
        'rural-exit':['Landstraße','200 m ↗'], 'rural-now':['Landstraße','Ausfahrt ↗'], 'rural-return':['Autobahn','Einfahrt ↑'],
        village:['Waldheim','50 km/h'], 'village-end':['Ortsende','100 km/h'], roundabout:['Kreisverkehr','30 km/h'], 'signal-ahead':['Ampel','50 m']
      };
      const [top,bottom]=labels[kind]!;ctx.textAlign='center';ctx.font='bold 54px sans-serif';ctx.fillText(top,256,80);ctx.font='bold 42px sans-serif';ctx.fillText(bottom,256,175);
    } else if (kind === 'direction') {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(28, 24, 72, 42);
      ctx.font = 'bold 32px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('9', 64, 46);
      ctx.textAlign = 'left'; ctx.font = 'bold 46px sans-serif';
      ctx.fillText('Berlin', 30, 115); ctx.fillText('Leipzig', 30, 184);
      ctx.beginPath(); ctx.moveTo(425, 40); ctx.lineTo(470, 92); ctx.lineTo(440, 92); ctx.lineTo(440, 211);
      ctx.lineTo(410, 211); ctx.lineTo(410, 92); ctx.lineTo(380, 92); ctx.closePath(); ctx.fill();
    } else if (kind !== 'motorway') {
      ctx.textAlign = 'left'; ctx.font = 'bold 50px sans-serif';
      ctx.fillText(kind === 'merge' ? 'Autobahn' : 'Rastplatz', 28, 83);
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText(kind === 'exit' ? '200 m' : kind === 'exit-now' ? 'Ausfahrt' : kind === 'service' ? 'Tankstelle' : 'Einfahrt', 28, 168);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 15; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (kind === 'exit' || kind === 'exit-now') { ctx.moveTo(405, 207); ctx.lineTo(468, 135); ctx.moveTo(415, 135); ctx.lineTo(468, 135); ctx.lineTo(468, 188); }
      else { ctx.moveTo(442, 207); ctx.lineTo(442, 126); ctx.moveTo(410, 157); ctx.lineTo(442, 126); ctx.lineTo(474, 157); }
      ctx.stroke();
    } else {
      // Stylized motorway pictogram, drawn from basic shapes.
      ctx.beginPath(); ctx.moveTo(185, 35); ctx.lineTo(220, 35); ctx.lineTo(195, 218); ctx.lineTo(126, 218); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(292, 35); ctx.lineTo(327, 35); ctx.lineTo(386, 218); ctx.lineTo(317, 218); ctx.closePath(); ctx.fill();
      ctx.fillRect(143, 88, 226, 16); ctx.fillRect(160, 74, 192, 8);
      ctx.fillRect(248, 35, 16, 35); ctx.fillRect(248, 120, 16, 30); ctx.fillRect(248, 174, 16, 44);
    }
  });
}


/** Small locally generated village signs. */
export function villageLabel(kind:'bakery'|'bus'|'yield'|'no-entry'):THREE.CanvasTexture {
  return canvasTexture(256,kind==='bakery'?64:256,ctx=>{
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.textAlign='center';ctx.textBaseline='middle';
    if(kind==='bakery'){
      ctx.fillStyle='#ecd5a3';ctx.fillRect(0,0,256,64);ctx.fillStyle='#69452f';ctx.font='bold 42px sans-serif';ctx.fillText('BÄCKEREI',128,33);
    } else if(kind==='bus'){
      ctx.fillStyle='#f5d744';ctx.beginPath();ctx.arc(128,128,118,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#417247';ctx.lineWidth=15;ctx.stroke();ctx.fillStyle='#417247';ctx.font='bold 156px sans-serif';ctx.fillText('H',128,137);
    } else if(kind==='no-entry'){
      ctx.beginPath();ctx.arc(128,128,121,0,Math.PI*2);ctx.fillStyle='#f8f7ef';ctx.fill();
      ctx.beginPath();ctx.arc(128,128,113,0,Math.PI*2);ctx.fillStyle='#c52930';ctx.fill();
      ctx.fillStyle='#fff';ctx.fillRect(43,108,170,40);
    } else {
      ctx.beginPath();ctx.moveTo(14,22);ctx.lineTo(242,22);ctx.lineTo(128,235);ctx.closePath();ctx.fillStyle='#f8f7ef';ctx.fill();ctx.strokeStyle='#ba292c';ctx.lineWidth=19;ctx.lineJoin='round';ctx.stroke();
    }
  });
}

/** Low-cost sky dome: one draw call, analytic atmospheric gradient and soft clouds.
 * The dome follows the camera and never affects road or vehicle coordinates.
 */
export function createSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { clock:{value:0}, night: { value: 0 }, twilight: { value: 0 }, sunGlow: { value: 1 }, sunDirection: { value: new THREE.Vector3(-.45,.65,.5) }, moonDirection: { value: new THREE.Vector3(.38,.52,-.76) }, rain: { value: 0 }, horizon: { value: new THREE.Color(0xc2d7df) } },
    vertexShader: `varying vec3 vDirection;
      void main(){ vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vDirection;
      uniform float clock;
      uniform float night;
      uniform float rain;
      uniform float twilight;
      uniform float sunGlow;
      uniform vec3 sunDirection;
      uniform vec3 moonDirection;
      uniform vec3 horizon;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 d=normalize(vDirection); float h=max(d.y,0.0);
        vec3 sky=mix(vec3(0.61,0.76,0.83),vec3(0.17,0.43,0.70),pow(h,0.65));
        vec2 p=d.xz/max(0.16,h)*2.0+vec2(clock*.002,clock*.0007);
        float n=noise(p)*0.54+noise(p*2.1)*0.26+noise(p*4.3)*0.13+noise(p*9.1)*0.07;
        float cloud=smoothstep(0.58,0.79,n)*smoothstep(0.06,0.22,h);
        vec3 cloudTint=mix(vec3(.62,.68,.72),vec3(.98,.97,.94),smoothstep(.48,.78,n));
        sky=mix(sky,cloudTint,cloud*.86);
        float sun=max(dot(d,normalize(sunDirection)),0.0);
        sky+=(vec3(0.35,0.25,0.13)*pow(sun,24.0)+vec3(0.7,0.56,0.32)*smoothstep(0.9992,0.9998,sun))*sunGlow;
        vec3 overcast=mix(vec3(0.30,0.36,0.42),vec3(0.18,0.23,0.30),h);
        overcast+=vec3(n*0.10);
        vec3 dark=mix(vec3(0.026,0.041,0.073),vec3(0.006,0.012,0.030),h);
        vec2 stars=floor(d.xz/max(0.08,h)*420.0);
        float star=step(0.9985,hash(stars))*smoothstep(0.10,0.40,h);
        dark+=vec3(star*0.48)*(1.0-rain);
        vec3 moonDir=normalize(moonDirection);
        float moon=smoothstep(0.99984,0.99994,dot(d,moonDir));
        dark+=vec3(0.58,0.66,0.82)*moon*(1.0-rain);
        sky=mix(sky,overcast,rain);
        dark=mix(dark,vec3(0.025,0.035,0.052)+vec3(n*0.012),rain);
        sky=mix(sky,dark,night);
        sky=mix(sky,horizon,(1.0-smoothstep(0.0,0.18,h))*max(max(night,rain),twilight*0.6));
        sky+=vec3(0.48,0.17,0.055)*twilight*(1.0-rain*0.8)*pow(sun,5.0)*(1.0-smoothstep(0.0,0.65,h));
        gl_FragColor=vec4(sky,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 12), material);
  sky.frustumCulled = false; sky.renderOrder = -100;
  return sky;
}

/** Original circular speed-limit signs; null cancels a motorway restriction. */
export function regulationTexture(limit: number | null): THREE.CanvasTexture {
  return canvasTexture(256,256,ctx=>{
    ctx.clearRect(0,0,256,256);
    ctx.beginPath();ctx.arc(128,128,122,0,Math.PI*2);ctx.fillStyle='#f7f7f2';ctx.fill();
    ctx.beginPath();ctx.arc(128,128,109,0,Math.PI*2);ctx.lineWidth=limit===null?5:22;ctx.strokeStyle=limit===null?'#303030':'#c82630';ctx.stroke();
    if(limit===null){ctx.save();ctx.beginPath();ctx.arc(128,128,103,0,Math.PI*2);ctx.clip();ctx.strokeStyle='#303030';ctx.lineWidth=9;for(let i=-100;i<=100;i+=20){ctx.beginPath();ctx.moveTo(i+80,256);ctx.lineTo(i+256,0);ctx.stroke();}ctx.restore();}
    else {ctx.fillStyle='#15191d';ctx.font=`bold ${limit>=100?88:112}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(limit),128,134);}
  });
}

/** Direction boards for the finite fictional destination catalog. */
export function destinationTexture(lines:readonly [string,string],blue:boolean):THREE.CanvasTexture {
  return canvasTexture(512,256,ctx=>{
    ctx.fillStyle=blue?'#07549a':'#f4cc46';ctx.fillRect(0,0,512,256);
    ctx.strokeStyle=blue?'#fff':'#252b30';ctx.lineWidth=7;ctx.strokeRect(8,8,496,240);
    ctx.fillStyle=ctx.strokeStyle;ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<2;i++){ctx.font=`bold ${i===0?49:42}px sans-serif`;ctx.fillText(lines[i],256,76+i*100,470);}
  });
}
