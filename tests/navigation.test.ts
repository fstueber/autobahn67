import test from 'node:test';
import assert from 'node:assert/strict';
import { ruralRoute, ruralCenter, ruralBands, ruralBoxes, scenicRoute, scenicBand, scenicCenter, scenicSeparated, onScenicRoad, ruralWorldX, SCENIC_HALF } from '../src/core/rural-road.ts';
import { roadSurface, outsideRecoveryBounds } from '../src/core/road-network.ts';
import { roadOffset } from '../src/core/driving.ts';
import { destinationNames, destinationSigns, destinationRoad, destinationProgress, navigationRoute, mapPath, mapPoint } from '../src/core/navigation.ts';
import { speedLimitAt, detectOffences } from '../src/core/regulations.ts';

test('alternate route is continuous, joins the main road at both ends and keeps two lanes paved',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),b=scenicRoute(r);
    assert.equal(scenicBand(b.start-1,r),undefined);assert.equal(scenicBand(b.end+1,r),undefined);
    assert.equal(scenicCenter(b.start,r),ruralCenter(b.start,r));assert.equal(scenicCenter(b.end,r),ruralCenter(b.end,r));
    for(let p=b.start;p<=b.end;p+=2){
      const c=scenicCenter(p,r),band=scenicBand(p,r)!;
      assert.ok(Math.abs(band[1]-band[0]-2*SCENIC_HALF)<1e-9);
      for(const d of [-1,1]){
        // Check a typical passenger-car footprint aligned with the road tangent.
        const center=c+d*1.65, x=ruralWorldX(p,center);
        const yaw=-Math.atan(ruralWorldX(p+.5,scenicCenter(p+.5,r)+d*1.65)-ruralWorldX(p-.5,scenicCenter(p-.5,r)+d*1.65));
        for(const a of [-.95,.95])for(const z of [-2.3,2.3]){
          const q=p+a*Math.sin(yaw)-z*Math.cos(yaw),xx=x+a*Math.cos(yaw)+z*Math.sin(yaw),o=roadOffset(xx,q);
          assert.equal(roadSurface(q,o),'rural',`route ${id} p ${p} direction ${d}`);
          assert.equal(outsideRecoveryBounds(q,o),false);
        }
      }
      if(scenicSeparated(p,r)){
        assert.ok(band[0]>ruralBands(p,r)[1][1]);
        assert.equal(roadSurface(p,(band[0]+ruralBands(p,r)[1][1])/2),'grass',`separated verge at ${p}`);
      }
    }
  }
});
test('hamlet buildings are outside both roads and share deterministic collision boxes',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),houses=ruralBoxes(r).filter(b=>b.id.includes(':hamlet:')&&b.solid);
    assert.equal(houses.length,6);assert.equal(new Set(houses.map(b=>b.id)).size,6);
    for(const b of houses)for(const a of [-b.width/2,b.width/2])for(const z of [-b.length/2,b.length/2]){
      const p=b.progress+a*Math.sin(b.yaw)-z*Math.cos(b.yaw),x=b.x+a*Math.cos(b.yaw)+z*Math.sin(b.yaw);
      assert.equal(roadSurface(p,roadOffset(x,p)),'grass');
    }
  }
});
test('branch limits differ from main road and main cameras do not enforce the alternate road',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),b=scenicRoute(r);
    assert.equal(speedLimitAt(b.village,scenicCenter(b.village,r)),50);
    assert.equal(speedLimitAt(b.village-130,scenicCenter(b.village-130,r)),60);
    for(const d of [1,-1] as const){
      const p=r.village-d*145;
      const sample=(q:number,time:number)=>({progress:q,offset:scenicCenter(q,r)+d*1.65,speed:100,time});
      assert.equal(detectOffences(sample(p-d,30),sample(p+d,30.04)).length,0);
    }
    const p=r.village-8;
    assert.equal(detectOffences({progress:p-1,offset:scenicCenter(p-1,r),speed:70,time:30},{progress:p+1,offset:scenicCenter(p+1,r),speed:70,time:30.04}).length,0);
  }
});
test('named direction signs stream once, face both directions and remain outside travel lanes',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),n=destinationNames(r),from=r.exit-220,to=r.merge+220;
    const signs=destinationSigns(from,to);
    assert.equal(signs.length,10);assert.deepEqual([...destinationSigns(from,r.village),...destinationSigns(r.village,to)],signs);
    assert.ok(signs.some(s=>s.lines[0].includes(n.village)&&s.lines[0].includes(n.hamlet)));
    assert.ok(signs.some(s=>s.direction===-1&&s.lines[0]===n.hamlet));
    for(const s of signs)assert.equal(roadSurface(s.progress,s.offset),'grass',JSON.stringify(s));
  }
});
test('navigation displays current or next route, distinct destinations, and connected schematic paths',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),b=scenicRoute(r),n=destinationNames(r);
    assert.notEqual(n.village,n.hamlet);assert.equal(navigationRoute(r.exit-100).id,id);assert.equal(navigationRoute(r.village).id,id);
    assert.equal(navigationRoute(r.merge+1).id,id+1);
    assert.equal(destinationProgress(r,'hamlet'),b.village);assert.equal(destinationProgress(r,'motorway'),r.merge);
    assert.equal(destinationRoad(b.village,scenicCenter(b.village,r),r),'scenic');assert.equal(destinationRoad(r.village,ruralCenter(r.village,r),r),'main');assert.equal(destinationRoad(r.village,0,r),'motorway');
    assert.ok(onScenicRoad(b.village,scenicCenter(b.village,r),r));
    const fmt=(p:number)=>mapPoint(r,p,ruralCenter(p,r)).map(x=>x.toFixed(2)).join(' ');
    assert.ok(mapPath(r,'scenic').startsWith('M'+fmt(b.start)));assert.ok(mapPath(r,'scenic').endsWith('L'+fmt(b.end)));
    for(const road of ['main','scenic','motorway'] as const)assert.ok(!mapPath(r,road).includes('NaN'));
  }
});
