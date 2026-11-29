import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_TOLERANCE, detectOffences, MAX_OFFENCES, motorwayLimit, OffenceLog, regulationSigns, speedCameras, speedLimitAt, type DrivingSample } from '../src/core/regulations.ts';
import { ruralCenter, ruralRoute } from '../src/core/rural-road.ts';
const r=ruralRoute(0);
const sample=(progress:number,offset:number,speed=80,time=30):DrivingSample=>({progress,offset,speed,time});
const rural=(progress:number,dir:number)=>ruralCenter(progress,r)+dir*2;

test('posted limits distinguish motorway, rural and side-street surfaces',()=>{
  assert.equal(motorwayLimit(r.exit+649),null);assert.equal(motorwayLimit(r.exit+650),120);assert.equal(motorwayLimit(r.exit+1050),null);
  assert.equal(speedLimitAt(r.exit+850,0),120);
  assert.equal(speedLimitAt(r.village,rural(r.village,1)),50);
  assert.equal(speedLimitAt(r.village,ruralCenter(r.village,r)+12),30);
  assert.equal(speedLimitAt(r.roundabout!,ruralCenter(r.roundabout!,r)+12),30);
  assert.equal(speedLimitAt(r.exit+900,rural(r.exit+900,1)),100);
});
test('signs and cameras stream once and agree with limits across negative and positive routes',()=>{
  for(let id=-10;id<=10;id++){
    const route=ruralRoute(id),from=route.exit,to=route.merge;
    const cameras=speedCameras(from,to);assert.equal(cameras.length,3);
    for(const c of cameras){const o=c.road==='motorway'?0:ruralCenter(c.progress,route)+c.direction*2;assert.equal(speedLimitAt(c.progress,o),c.limit);assert.equal(speedCameras(c.progress,c.progress+1).length,1);assert.equal(speedCameras(c.progress-1,c.progress).length,0);}
    const signs=regulationSigns(from,to);assert.ok(signs.length>=14);assert.deepEqual(regulationSigns(from,route.village).concat(regulationSigns(route.village,to)),signs);
  }
});
test('cameras record directed crossings once, only on the correct road and above tolerance',()=>{
  const p=r.exit+850;
  assert.equal(detectOffences(sample(p-1,0,126),sample(p+1,0,126,30.04))[0]?.kind,'speeding');
  assert.equal(detectOffences(sample(p-1,0,120+CAMERA_TOLERANCE),sample(p+1,0,125,30.04)).length,0);
  assert.equal(detectOffences(sample(p+1,0,150),sample(p+2,0,150,30.04)).length,0);
  assert.equal(detectOffences(sample(p+1,0,150),sample(p-1,0,150,30.04)).length,0);
  assert.equal(detectOffences(sample(p-1,rural(p-1,1),150),sample(p+1,rural(p+1,1),150,30.04)).length,0);
  const q=r.village+145;
  assert.equal(detectOffences(sample(q+1,rural(q+1,-1)),sample(q-1,rural(q-1,-1),80,30.04))[0]?.limit,50);
  assert.equal(detectOffences(sample(q+1,rural(q+1,1)),sample(q-1,rural(q-1,1),80,30.04)).length,0);
});
test('red-light detection respects direction, lane and phase',()=>{
  for(const d of [1,-1]){const p=r.village-d*8;const a=sample(p-d,rural(p-d,d),40,30),b=sample(p+d,rural(p+d,d),40,30.04);
    assert.equal(detectOffences(a,b)[0]?.kind,'red-light');assert.equal(detectOffences({...a,time:10},{...b,time:10.04}).length,0);
    assert.equal(detectOffences({...a,offset:0},{...b,offset:0}).length,0);
  }
  for(const d of [1,-1]){const p=r.village-d*1.8,c=ruralCenter(p,r),a=sample(p,c-d*9,30,10),b=sample(p,c-d*7,30,10.04);
    assert.equal(detectOffences(a,b)[0]?.kind,'red-light');assert.equal(detectOffences({...a,time:32},{...b,time:32.04}).length,0);
  }
});
test('rejects discontinuous or invalid samples and bounds the offence journal',()=>{
  const p=r.exit+850;
  assert.equal(detectOffences(sample(p-500,0),sample(p+1,0,150,30.04)).length,0);
  assert.equal(detectOffences(sample(p-1,0),sample(p+1,0,150,40)).length,0);
  const log=new OffenceLog();for(let i=0;i<45;i++)log.record([{kind:'speeding',checkpoint:String(i),progress:p,time:i*20,speed:140,limit:120}]);
  assert.equal(log.total,45);assert.equal(log.recent.length,MAX_OFFENCES);log.record([{...log.recent[0],time:log.recent[0].time+1}]);assert.equal(log.total,45);
});

test('red/amber is still red, amber alone is not a recorded red-light offence',()=>{
  const p=r.village-8,a=sample(p-1,rural(p-1,1),40,44.5),b=sample(p+1,rural(p+1,1),40,44.54);
  assert.equal(detectOffences(a,b)[0]?.kind,'red-light');
  assert.equal(detectOffences({...a,time:24},{...b,time:24.04}).length,0);
  assert.equal(detectOffences(a,{...a,time:a.time+.04}).length,0);
});
