import * as THREE from 'three';
import { GARAGE_COLORS, GARAGE_COLOR_NAMES, GARAGE_ENTRY, GARAGE_END, GARAGE_DECK_HALF, GARAGE_LEVELS, garageBoxes, garageFloor, garagePoint, garageRampMesh, garageRamps, type Garage } from '../core/garage.ts';

const cube=new THREE.BoxGeometry(1,1,1);
const concrete=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x282b30});
const luminous=new THREE.MeshBasicMaterial({color:0xe6f8ff,toneMapped:false});
const markings=new THREE.MeshBasicMaterial({color:0xffffff});
const rampMaterial=new THREE.MeshLambertMaterial({color:0x858b90,emissive:0x282b30});
const wallMaterial=new THREE.MeshLambertMaterial({color:0xc2c5c7,emissive:0x282b30});
const signGeometry=new THREE.PlaneGeometry(4,1.3);
const signMaterials=new Map<string,THREE.MeshBasicMaterial>();
const bayRowGeometry=new THREE.PlaneGeometry(29.7,.8);
const bayRowMaterials=new Map<string,THREE.MeshBasicMaterial>();
const dummy=new THREE.Object3D();
function signMaterial(text:string,color:number):THREE.MeshBasicMaterial {
  const key=`${text}:${color}`;const cached=signMaterials.get(key);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=166;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle=`#${color.toString(16).padStart(6,'0')}`;ctx.fillRect(0,0,512,166);
  ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.strokeRect(6,6,500,154);ctx.fillStyle='#fff';ctx.font='bold 54px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,83,488);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});signMaterials.set(key,material);return material;
}
/** One numbered texture per row instead of a separate draw call for every bay. */
function bayRowMaterial(level:number,row:number,reversed:boolean):THREE.MeshBasicMaterial {
  const key=`${level}:${row}:${reversed}`;const cached=bayRowMaterials.get(key);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=1152;canvas.height=64;
  const ctx=canvas.getContext('2d')!;ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const color=`#${GARAGE_COLORS[level-1].toString(16).padStart(6,'0')}`;
  for(let i=0;i<9;i++){
    const n=(row===1?10:1)+(reversed?8-i:i),x=128*i+64;
    ctx.fillStyle=color;ctx.fillRect(x-35,3,70,58);ctx.fillStyle='#fff';ctx.fillText(String(n),x,32);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false});bayRowMaterials.set(key,material);return material;
}
function sign(group:THREE.Group,g:Garage,origin:number,u:number,v:number,y:number,text:string,color:number,yaw:number,scale=1):void {
  const p=garagePoint(g,u,v,y);const m=new THREE.Mesh(signGeometry,signMaterial(text,color));m.position.set(p.x,p.y,origin-p.progress);m.rotation.y=yaw;m.scale.setScalar(scale);group.add(m);
}
/** Every underground deck uses the same dimensions as the physics geometry. */
export function addGarageModels(group:THREE.Group,g:Garage,origin:number):void {
  const boxes=garageBoxes(g);
  // Render the underside of the roof; the physical ground slab supplies its collider.
  boxes.push({...garagePoint(g,(GARAGE_ENTRY+GARAGE_END)/2,0,-.27),width:GARAGE_END-GARAGE_ENTRY,length:51,height:.46,kind:'roof',color:0x9ca1a5});
  for(const [material,list] of [[concrete,boxes.filter(b=>b.kind!=='light'&&b.kind!=='mark'&&b.kind!=='stripe')],[luminous,boxes.filter(b=>b.kind==='light')],[markings,boxes.filter(b=>b.kind==='mark'||b.kind==='stripe')]] as const){
    const mesh=new THREE.InstancedMesh(cube,material,list.length);
    list.forEach((b,i)=>{dummy.position.set(b.x,b.y,origin-b.progress);dummy.scale.set(b.width,b.height,b.length);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new THREE.Color(b.kind==='light'?0xffffff:b.color));});group.add(mesh);
  }
  for(const ramp of garageRamps())for(const part of ['surface','rail','mark'] as const){
    if(part==='rail'&&ramp.level===0)continue;
    const data=garageRampMesh(g,ramp,origin,part),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
    const m=new THREE.Mesh(geometry,part==='surface'?rampMaterial:part==='mark'?markings:wallMaterial);m.userData.ownsGeometry=true;group.add(m);
  }
  // Double-sided entrance board on a pole outside the ramp mouth.
  const pole=new THREE.Mesh(cube,wallMaterial);const pp=garagePoint(g,-2,GARAGE_DECK_HALF/3,1.25);pole.position.set(pp.x,pp.y,origin-pp.progress);pole.scale.set(.12,2.5,.12);group.add(pole);
  sign(group,g,origin,-2,GARAGE_DECK_HALF/3,2.6,'P  TIEFGARAGE',0x14568f,-g.side*Math.PI/2,1.25);
  sign(group,g,origin,-2,-GARAGE_DECK_HALF/3,1.8,'P ↓  10 km/h',0x14568f,0,.85);
  for(const side of [-1,1]){
    const p=garagePoint(g,-g.approach+6,side*6,1.15);
    const post=new THREE.Mesh(cube,wallMaterial);post.position.set(p.x,p.y,origin-p.progress);post.scale.set(.12,2.3,.12);group.add(post);
    sign(group,g,origin,-g.approach+6,side*6,2.35,`P  ${g.side*side>0?'←':'→'}`,0x14568f,side===-1?0:Math.PI,.7);
  }
  for(let l=1;l<=GARAGE_LEVELS;l++){
    const y=garageFloor(l),color=GARAGE_COLORS[l-1];
    if(l===5){sign(group,g,origin,GARAGE_END-.08,5.6,y+2.3,'AUTOBAHN  →',0x14568f,-g.side*Math.PI/2,1.05);sign(group,g,origin,GARAGE_END-.08,-5.6,y+2.3,'AUTOBAHN  ←',0x14568f,-g.side*Math.PI/2,1.05);}
    else sign(group,g,origin,GARAGE_END-.04,0,y+2.25,`B${l}  ${GARAGE_COLOR_NAMES[l-1]}`,color,-g.side*Math.PI/2);
    sign(group,g,origin,GARAGE_ENTRY+.04,l===1?7:0,y+2.25,l===1?'B1  /  AUSFAHRT':`B${l}  /  PARKEN`,color,g.side*Math.PI/2);
    for(const row of [-1,1]){
      const p=garagePoint(g,55.2,row*9.85,y+.03),reverse=g.side*row===1;
      const m=new THREE.Mesh(bayRowGeometry,bayRowMaterial(l,row,reverse));
      m.position.set(p.x,p.y,origin-p.progress);m.rotation.set(-Math.PI/2,0,row===1?Math.PI:0);group.add(m);
    }
    // Put direction boards on the walls next to the open landing, not across the path.
    for(const ramp of garageRamps().filter(r=>r.level>0)) {
      const a=ramp.sections[0],b=ramp.sections.at(-1)!;
      if(a.y!==y&&b.y!==y)continue;
      const u=a.y===y?a.u+4:b.u-4, v=Math.sign(ramp.v0+ramp.v1)*25.45;
      const target=l===ramp.level?l+1:l-1;
      sign(group,g,origin,u,v,y+2.25,`B${target} ${target>l?'↓':'↑'}`,GARAGE_COLORS[target-1],v>0?0:Math.PI,.8);
    }
  }
}
