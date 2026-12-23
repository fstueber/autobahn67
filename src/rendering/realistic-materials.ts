import * as THREE from 'three';
import { seededRandom } from '../core/scenery.ts';

export type SurfaceKind='asphalt'|'grass'|'pavers'|'concrete'|'seat'|'snow';
const palette:Record<SurfaceKind,readonly [number,number,number]>={asphalt:[115,117,119],grass:[112,143,80],pavers:[176,173,165],concrete:[179,181,178],seat:[120,133,145],snow:[234,239,243]};
/** Periodic surface grain and fine structure, generated locally without asset downloads. */
export function surfacePixels(kind:SurfaceKind,size=256):Uint8Array {
 const rng=seededRandom(23+Object.keys(palette).indexOf(kind)*103),data=new Uint8Array(size*size*4),base=palette[kind];
 const tau=Math.PI*2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=(y*size+x)*4;
  const broad=Math.sin(tau*(u*3+v*2))*Math.cos(tau*(v*5-u))*5+Math.sin(tau*(u*8-v*7))*3;
  let value=broad+(rng()-.5)*(kind==='asphalt'?29:kind==='grass'?35:19);
  if(kind==='asphalt'){
   if(rng()<.065)value+=18;
   if(Math.abs(Math.sin(tau*(u*2+v+Math.sin(v*tau)*.045)))<.009)value-=13;
  }else if(kind==='pavers'){
   const row=Math.floor(v*12),a=(u*12+(row%2)*.5)%1,b=(v*12)%1;
   if(a<.055||b<.055)value-=50;else value+=Math.sin(tau*row/12)*7;
  }else if(kind==='seat'){if((x+y)%4===0)value-=20;}
  for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,Math.round(base[c]+value)));
  data[i+3]=255;
 }
 return data;
}
const maps=new Map<SurfaceKind,THREE.DataTexture>();
export function realisticTexture(kind:SurfaceKind):THREE.DataTexture{
 let t=maps.get(kind);if(t)return t;
 t=new THREE.DataTexture(surfacePixels(kind),256,256,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;maps.set(kind,t);return t;
}
let asphaltNormal:THREE.DataTexture|undefined;
/** Height-gradient normal map corresponding to the asphalt grain. */
export function roadNormal():THREE.DataTexture{
 if(asphaltNormal)return asphaltNormal;
 const n=256,base=surfacePixels('asphalt',n),pixels=new Uint8Array(base.length),height=(x:number,y:number)=>base[((y+n)%n*n+(x+n)%n)*4]/255;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,dx=(height(x-1,y)-height(x+1,y))*.7,dy=(height(x,y-1)-height(x,y+1))*.7,l=Math.hypot(dx,dy,1);
  pixels[i]=Math.round(128+127*dx/l);pixels[i+1]=Math.round(128+127*dy/l);pixels[i+2]=Math.round(128+127/l);pixels[i+3]=255;
 }
 asphaltNormal=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);asphaltNormal.wrapS=asphaltNormal.wrapT=THREE.RepeatWrapping;asphaltNormal.generateMipmaps=true;asphaltNormal.minFilter=THREE.LinearMipmapLinearFilter;asphaltNormal.magFilter=THREE.LinearFilter;asphaltNormal.needsUpdate=true;return asphaltNormal;
}
export function paintMaterial(color:number):THREE.MeshStandardMaterial{return new THREE.MeshStandardMaterial({color,roughness:.34,metalness:.27,envMapIntensity:.7});}
export function detailGlass(color=0x516e82):THREE.MeshStandardMaterial{return new THREE.MeshStandardMaterial({color,roughness:.16,metalness:.38,envMapIntensity:.8});}
