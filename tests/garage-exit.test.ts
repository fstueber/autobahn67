import { mapPath, extensionSigns } from "../src/core/navigation.ts";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garageExitAt, garageExitHoles, garageExitLayout, garageExitLamps, garageExitMesh, garageExitOpening, garageExitPath, garageExitRampBand, EXIT_CLEARANCE } from '../src/core/garage-exit.ts';
import { villageGarage, garageBoxes, garageFloor, garagePoint } from '../src/core/garage.ts';
import { ruralRoute, ruralCenter, ruralBands, scenicBand } from '../src/core/rural-road.ts';
import { eastThroughBand, interchange, countryRoad } from '../src/core/interchange.ts';
import { roadOffset, ROAD_HALF, LANE_WIDTH } from '../src/core/driving.ts';
import { roadSurface, outsideRecoveryBounds } from '../src/core/road-network.ts';
import { guardrailSpans, GUARDRAIL_OFFSETS, roadX } from '../src/core/guardrails.ts';
import { groundRectangles, groundSurfaceMesh } from '../src/core/terrain-holes.ts';
import { clearSceneryX, sceneryObstructsRoad } from '../src/core/terrain-clearance.ts';
import { rainSheltersNear, rainSheltered } from '../src/core/rain-shelter.ts';
const mid=(b:readonly [number,number])=>(b[0]+b[1])/2;

test('eastern Landstraße remains connected to the next bridge in both directions',()=>{
  for(let id=-20;id<=20;id++){
    const r=ruralRoute(id),start=r.merge-480-150,end=interchange(ruralRoute(id+1)).progress;
    assert.equal(mid(eastThroughBand(start)!),ruralCenter(start,r));
    for(let p=start;p<=end;p+=5){const b=eastThroughBand(p)!;assert.ok(b);for(const d of [-2,2]){
      const o=mid(b)+d;assert.notEqual(roadSurface(p,o),'grass');assert.equal(outsideRecoveryBounds(p,o),false);
    }}
    assert.ok(countryRoad(end,mid(eastThroughBand(end)!)));assert.equal(eastThroughBand(end+1),undefined);
  }
});
test('full hill and tree footprints clear roads, not just their centres',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),p=r.merge+300,b=eastThroughBand(p)!;
    for(const [q,o] of [[p,mid(b)],[r.village,ruralCenter(r.village,r)],[r.village-290,mid(scenicBand(r.village-290,r)!)],[r.exit+600,0]]){
      const x=roadX(q,o);assert.ok(sceneryObstructsRoad(q,x+50,70,80));
      const clear=clearSceneryX(q,x+50,70,80,1);if(clear!==undefined)assert.equal(sceneryObstructsRoad(q,clear,70,80),false);
    }
  }
});
test('only B5 has a full-width open end wall and both village tunnels lead to the same ramp',()=>{
  for(let id=-20;id<=20;id++)for(const scenic of [false,true]){
    const r=ruralRoute(id),g=villageGarage(r,scenic),boxes=garageBoxes(g).filter(b=>b.kind==='wall');
    for(let level=1;level<=5;level++){
      const p=garagePoint(g,80.15,0,garageFloor(level)+1);
      const blocked=boxes.some(b=>Math.abs(p.x-b.x)<=b.width/2&&Math.abs(p.progress-b.progress)<=b.length/2&&Math.abs(p.y-b.y)<=b.height/2);
      assert.equal(blocked,level!==5);
    }
    const path=garageExitPath(r,scenic),layout=garageExitLayout(r);
    assert.equal(path[0].y,-19);assert.equal(path.at(-1)!.progress,layout.end);assert.equal(path.at(-1)!.y,0);
    for(let i=1;i<path.length-1;i+=3){
      const a=path[i-1],p=path[i],b=path[i+1],dx=b.x-a.x,dp=b.progress-a.progress,length=Math.hypot(dx,dp);
      assert.ok(Math.abs((b.y-a.y)/length)<.13);
      const o=roadOffset(p.x,p.progress);assert.notEqual(roadSurface(p.progress,o,p.y+.65),'grass',`${id}/${scenic}/${i} ${JSON.stringify(p)}`);
      assert.equal(outsideRecoveryBounds(p.progress,o),false);
      if(p.progress<layout.portal){
        for(const lateral of [-.9,.9])for(const forward of [-1.85,1.85]){
          const x=p.x+(dx*forward+dp*lateral)/length,q=p.progress+(dp*forward-dx*lateral)/length;
          assert.notEqual(roadSurface(q,roadOffset(x,q),p.y+.65),'grass',`${id}/${scenic}/${i} footprint ${q} ${x}`);
        }
      }
    }
  }
});
test('floor triangles face upward and chunk ownership and rebasing are stable',()=>{
  const r=ruralRoute(0),start=3200,end=4800;
  for(const part of ['floor','walls','roof','marks'] as const){
    const m=garageExitMesh(start,end,start,part),n=garageExitMesh(start,end,start+2048,part);
    assert.ok(m.indices.length>0);assert.deepEqual(m.indices,n.indices);
    for(let i=0;i<m.vertices.length;i++)assert.ok(Math.abs(n.vertices[i]-m.vertices[i]-(i%3===2?2048:0))<.001);
    let count=0;for(let p=start;p<end;p+=160)count+=garageExitMesh(p,p+160,p,part).indices.length;assert.equal(count,m.indices.length);
    if(part==='floor')for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=[0,1,2].map(n=>m.indices[i+n]*3),v=m.vertices;assert.ok((v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2])>0);}
  }
});
test('excavation leaves the approach open but preserves the ground above the covered tunnel',()=>{
  for(const id of [-10,0,10]){
    const r=ruralRoute(id),l=garageExitLayout(r),holes=garageExitHoles(l.join,l.portal);
    assert.ok(holes.length>0);const slabs=groundRectangles(l.join,l.portal,-500,500,holes);
    for(const p of garageExitPath(r,false).filter(p=>p.progress>l.join+5&&p.progress<l.portal-5)){
      const exit=garageExitAt(p.progress,p.x,p.y+.65)!;assert.ok(exit);
      const solid=slabs.some(h=>p.x>h.left&&p.x<h.right&&p.progress>=h.from&&p.progress<h.to);
      assert.equal(solid,exit.covered,`ground at ${p.progress}`);
      if(exit.covered)assert.ok(rainSheltered(rainSheltersNear(p.progress),{x:p.x,progress:p.progress,y:p.y+1.4}));
    }
    const lights=garageExitLamps(l.join,l.portal);assert.ok(new Set(lights.map(v=>v.color)).size>=4);assert.ok(lights.every(v=>v.y<0));
    assert.ok(EXIT_CLEARANCE>3);
  }
});
test('a 300 m acceleration lane joins motorway with matching guardrail openings',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),l=garageExitLayout(r);assert.equal(l.end-l.parallel,300);
    for(let p=l.parallel+8;p<l.end-60;p+=4){const b=garageExitRampBand(p,r)!;assert.ok(Math.abs(mid(b)-(ROAD_HALF+LANE_WIDTH/2))<1e-6);assert.ok(garageExitOpening(p));assert.ok(!guardrailSpans(Math.floor(p/4)).some(s=>s.left===GUARDRAIL_OFFSETS[1]));}
    assert.equal(garageExitOpening(l.portal),false);
  }
});

test('new navigation paths are finite and extension signs remain off the road',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id);
    for(const road of ['east-through','garage-exit'] as const)assert.ok(!mapPath(r,road).includes('NaN'));
    for(const s of extensionSigns(r.exit,r.merge))assert.equal(roadSurface(s.progress,s.offset),'grass',JSON.stringify(s));
  }
});


test('both B5 exit paths retain clearance from every physical wall through the branch union',()=>{
  // Check actual wall triangles rather than surface classification alone.
  for(let id=-20;id<=20;id++){
    const r=ruralRoute(id),m=garageExitMesh(r.exit,r.merge,r.exit,'walls'),segments:number[][]=[];
    for(let i=0;i<m.vertices.length;i+=12){
      const v=m.vertices,k=v[i+4]===v[i+1]?3:6;
      segments.push([v[i],r.exit-v[i+2],v[i+k],r.exit-v[i+k+2],v[i+1]]);
    }
    for(const scenic of [false,true])for(const p of garageExitPath(r,scenic)){
      for(const [x,z,u,w,y] of segments){
        if(Math.abs(y-p.y)>1||p.progress<Math.min(z,w)-3||p.progress>Math.max(z,w)+3)continue;
        const dx=u-x,dz=w-z,len=dx*dx+dz*dz;
        if(len<1e-8)continue;
        const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.progress-z)*dz)/len));
        const distance=Math.hypot(p.x-x-t*dx,p.progress-z-t*dz);
        assert.ok(distance>=3,`wall clearance ${distance} on route ${id}/${scenic} at ${p.progress}`);
      }
    }
  }
});

test('excavated terrain has only horizontal ground faces and a clear portal transition',()=>{
  for(const id of [-10,0,10]){
    const r=ruralRoute(id),l=garageExitLayout(r),from=l.portal-180,to=l.portal+180,holes=garageExitHoles(from,to);
    const m=groundSurfaceMesh(from,to,-500,500,holes,l.portal),rebased=groundSurfaceMesh(from,to,-500,500,holes,l.portal+2048);
    assert.ok(m.indices.length>0);assert.deepEqual(m.indices,rebased.indices);
    for(let i=0;i<m.vertices.length;i+=3){assert.equal(m.vertices[i+1],0);assert.ok(Math.abs(rebased.vertices[i+2]-m.vertices[i+2]-2048)<.001);}
    for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=[0,1,2].map(n=>m.indices[i+n]*3),v=m.vertices;assert.ok((v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2])>0);}
    const path=garageExitPath(r,false),rectangles=groundRectangles(from,to,-500,500,holes);
    for(const p of path.filter(p=>p.progress>=l.portal-4&&p.progress<l.portal+4)){
      assert.ok(!rectangles.some(h=>p.x>h.left&&p.x<h.right&&p.progress>=h.from&&p.progress<h.to));
      assert.ok(garageExitAt(p.progress,p.x,p.y+.65));
    }
  }
});
