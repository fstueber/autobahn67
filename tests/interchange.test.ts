import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_HALF, BRIDGE_HEIGHT, BRIDGE_THICKNESS, BRIDGE_RAMP_LENGTH, EAST_ENTRY_START, bridgeHeight, bridgeMesh, bridgeSupports, bridgeAllowsHeight, bridgeFootprint, bridgeMapOffset, deckSamples, eastEntryBand, eastOpening, interchange, interchangeAt, interchanges, onBridge, westBand, westOpening, interchangeSceneryClear, WEST_COUNTRY, COUNTRY_HALF, crossroadEnds, OUTER_WEST, OUTER_EAST, OUTER_BEND_RADIUS, outerCountryBand, westReturnBand, westReturnOpening, WEST_RETURN_LENGTH, westReturnYield, interchangeSignalPhase } from '../src/core/interchange.ts';
import { OPPOSITE_CENTER, LANE_WIDTH, ROAD_HALF, roadOffset } from '../src/core/driving.ts';
import { roadX, guardrailSpans, GUARDRAIL_OFFSETS, ROAD_SAMPLE, GUARDRAIL_MAX_COLLIDERS, guardrailWindow } from '../src/core/guardrails.ts';
import { roadSurface, outsideRecoveryBounds } from '../src/core/road-network.ts';
import { ruralRoute, ruralCenter, ruralDrivingOffset, ruralBands, advanceRuralProgress, ruralWorldX } from '../src/core/rural-road.ts';
import { interchangeSigns, mapPath, mapPoint } from '../src/core/navigation.ts';
import { rainSheltered, rainSheltersNear } from '../src/core/rain-shelter.ts';
import { speedLimitAt } from '../src/core/regulations.ts';
const near=(a:number,b:number,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
const mid=(b:readonly [number,number])=>(b[0]+b[1])/2;

test('interchanges repeat deterministically and connect the existing Landstraße to both carriageways',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),j=interchange(r);
    assert.deepEqual(interchangeAt(j.progress),j);assert.deepEqual(interchanges(j.entry,j.exit),[j]);
    assert.equal(interchangeAt(j.entry-1),undefined);assert.equal(interchangeAt(j.exit+1),undefined);
    assert.equal(j.progress,r.exit+480);assert.equal(j.exit-j.progress,BRIDGE_RAMP_LENGTH);
    near(mid(westBand(j.entry,j)!),OPPOSITE_CENTER-ROAD_HALF);near(mid(westBand(j.exit,j)!),OPPOSITE_CENTER-ROAD_HALF);
    near(mid(eastEntryBand(j.progress+EAST_ENTRY_START,j)!),104);
    near(mid(eastEntryBand(j.exit,j)!),ROAD_HALF);
    near(roadX(j.progress,mid(westBand(j.progress,j)!)),j.west);
    near(roadX(j.progress,104),j.east);
    assert.equal(roadSurface(j.progress,ruralCenter(j.progress,r)),'rural');
  }
});
test('ramp centreline footprints stay on connected pavement and within recovery bounds',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),j=interchange(r);
    for(const [start,end,band] of [[j.entry,j.exit,westBand],[j.progress+EAST_ENTRY_START,j.exit,eastEntryBand]] as const){
      for(let p=start;p<=end;p+=2){
        const o=mid(band(p,j)!),x=roadX(p,o),a=Math.max(start,p-.5),b=Math.min(end,p+.5);
        const yaw=-Math.atan2(roadX(b,mid(band(b,j)!))-roadX(a,mid(band(a,j)!)),b-a);
        for(const lateral of [-.9,.9])for(const longitudinal of [-1.9,1.9]){
          const q=p+lateral*Math.sin(yaw)-longitudinal*Math.cos(yaw),xx=x+lateral*Math.cos(yaw)+longitudinal*Math.sin(yaw),offset=roadOffset(xx,q);
          assert.notEqual(roadSurface(q,offset),'grass',`${id} ${p} ${q} ${offset}`);
          assert.equal(outsideRecoveryBounds(q,offset),false);
        }
      }
    }
  }
});
test('the deck provides clearance for both carriageways with gentle slopes and distinct ground classification',()=>{
  for(let id=-10;id<=10;id++){
    const j=interchange(ruralRoute(id)),p=j.progress;
    assert.equal(bridgeHeight(j,j.west),0);assert.equal(bridgeHeight(j,j.east),0);
    assert.ok(BRIDGE_HEIGHT-BRIDGE_THICKNESS>5);
    const samples=deckSamples(j);
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i],slope=(bridgeHeight(j,b)-bridgeHeight(j,a))/(b-a);
      assert.ok(Math.abs(slope)<.12);
    }
    for(const offset of [0,OPPOSITE_CENTER]){
      near(bridgeHeight(j,roadX(p,offset)),BRIDGE_HEIGHT);
      assert.equal(roadSurface(p,offset,.65),offset===0?'motorway':'opposite');
      assert.equal(roadSurface(p,offset,BRIDGE_HEIGHT+.65),'interchange');
      assert.equal(speedLimitAt(p,offset,BRIDGE_HEIGHT+.65),30);
      assert.equal(onBridge(p,offset,.65),false);
      assert.equal(bridgeAllowsHeight(p,offset,BRIDGE_HEIGHT+.65),true);
      assert.equal(bridgeAllowsHeight(p+20,offset,BRIDGE_HEIGHT+.65),false);
    }
    for(let x=j.west;x<=j.east;x+=1){
      for(const longitudinal of [-2.5,2.5]){
        const q=p+longitudinal,offset=roadOffset(x,q),h=bridgeHeight(j,x);
        assert.notEqual(roadSurface(q,offset,h+.65),'grass');assert.equal(outsideRecoveryBounds(q,offset),false);
      }
    }
  }
});
test('shared deck and parapet meshes have upward top triangles, bounded counts and stable rebasing',()=>{
  for(const id of [-10,-1,0,1,10]){
    const j=interchange(ruralRoute(id));
    for(const part of ['deck','north','south','mark'] as const){
      const a=bridgeMesh(j,j.progress,part),b=bridgeMesh(j,j.progress+2048,part);
      assert.ok(a.vertices.length>0&&a.vertices.length<2500);
      assert.deepEqual(a.indices,b.indices);
      assert.ok(a.indices.every(i=>i<a.vertices.length/3));
      for(let i=0;i<a.vertices.length;i++)near(b.vertices[i],a.vertices[i]+(i%3===2?2048:0),.0002);
      // Top triangles have positive Y winding, suitable for suspension raycasts.
      for(let i=0;i<a.indices.length-12;i+=24){
        const [u,v,w]=[a.indices[i],a.indices[i+1],a.indices[i+2]].map(n=>n*3);
        const ny=(a.vertices[v+2]-a.vertices[u+2])*(a.vertices[w]-a.vertices[u])-(a.vertices[v]-a.vertices[u])*(a.vertices[w+2]-a.vertices[u+2]);
        assert.ok(ny>0);
      }
      if(part==='north'||part==='south'){
        assert.ok(a.vertices[0]>j.west+10);assert.ok(a.vertices[a.vertices.length-3]<j.east-10);
      }
    }
    assert.ok(bridgeSupports(j).length>2&&bridgeSupports(j).length<20);
    for(const support of bridgeSupports(j))for(const p of [j.progress-support.length/2,j.progress+support.length/2]){
      for(const x of [support.x-support.width/2,support.x+support.width/2]){
        const offset=roadOffset(x,p);
        assert.equal(roadSurface(p,offset,.65),'grass',`pier on road ${id}: ${p}, ${offset}`);
      }
    }
  }
});
test('only ramp openings remove outer rails; all ground-level rails remain under the bridge',()=>{
  for(let id=-10;id<=10;id++){
    const j=interchange(ruralRoute(id));
    for(const p of [j.progress-4,j.progress,j.progress+4]){
      const spans=guardrailSpans(p/ROAD_SAMPLE);
      for(const offset of GUARDRAIL_OFFSETS)assert.ok(spans.some(s=>s.left===offset&&s.right===offset));
    }
    assert.equal(westOpening(j.entry),true);assert.equal(westOpening(j.exit),true);assert.equal(eastOpening(j.exit),true);
    const both=guardrailSpans(j.exit/ROAD_SAMPLE);
    assert.ok(!both.some(s=>s.left===GUARDRAIL_OFFSETS[2]));assert.ok(!both.some(s=>s.left===GUARDRAIL_OFFSETS[1]));
    assert.ok(both.some(s=>s.left===GUARDRAIL_OFFSETS[0]));
    for(let p=j.entry-80;p<=j.exit+80;p+=20){const {first,last}=guardrailWindow(p);let n=0;for(let i=first;i<=last;i++)n+=guardrailSpans(i).length;assert.ok(n<=GUARDRAIL_MAX_COLLIDERS);}
  }
});
test('bridge shields motorway traffic from rain without sheltering drivers on the deck',()=>{
  const j=interchange(ruralRoute(0)),roofs=rainSheltersNear(j.progress);
  for(const offset of [0,OPPOSITE_CENTER]){
    const x=roadX(j.progress,offset);
    assert.ok(rainSheltered(roofs,{x,progress:j.progress,y:1.4}));
    assert.equal(rainSheltered(roofs,{x,progress:j.progress,y:BRIDGE_HEIGHT+1.4}),false);
    assert.equal(rainSheltered(roofs,{x,progress:j.progress+BRIDGE_HALF+2,y:1.4}),false);
  }
  const [left,right]=crossroadEnds(j);
  assert.ok(interchangeSceneryClear(j.progress,j.west,8));
  assert.ok(interchangeSceneryClear(j.progress,j.east,8));
  assert.ok(interchangeSceneryClear(j.progress,right-12,8));
  assert.ok(!interchangeSceneryClear(j.progress,right+20,8));
  assert.ok(!interchangeSceneryClear(j.progress,left-20,8));
});
test('direction signs and map paths use deterministic interchange geometry across all chunks',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),j=interchange(r),from=r.exit-250,to=r.merge+250;
    const signs=interchangeSigns(from,to);
    assert.ok(signs.length>=7);
    assert.deepEqual([...interchangeSigns(from,j.progress),...interchangeSigns(j.progress,to)],signs);
    for(const s of signs)assert.equal(roadSurface(s.progress,s.offset),'grass',JSON.stringify(s));
    for(const road of ['west','east-entry','opposite','bridge'] as const)assert.ok(!mapPath(r,road).includes('NaN'));
    const point=(x:number)=>mapPoint(r,j.progress,bridgeMapOffset(j,x)).map(n=>n.toFixed(2)).join(' ');
    assert.equal(mapPath(r,'bridge'),`M${point(j.west)} L${point(j.east)}`);
  }
});

test('a transverse overpass is connected by navigable 90-degree turns at both mouths',()=>{
  const R=8;
  for(let id=-10;id<=10;id++){
    const j=interchange(ruralRoute(id)),p=j.progress;
    // Quarter-circle turns in both directions. Each tuple has the world X,
    // progress and heading tangent of the chassis, not just its centreline.
    for(let i=0;i<=24;i++){
      const t=i*Math.PI/48,c=Math.cos(t),s=Math.sin(t);
      const poses=[
        {x:j.east-R*(1-c),p:p+2.25-R+R*s,dx:-s,dp:c},
        {x:j.west-2.25+R-R*s,p:p+2.25-R*(1-c),dx:-c,dp:-s},
        {x:j.west-2.25+R*(1-c),p:p-2.25+R-R*s,dx:s,dp:-c},
        {x:j.east-R+R*s,p:p-2.25+R*(1-c),dx:c,dp:s},
      ];
      for(const v of poses)for(const lateral of [-.88,.88])for(const forward of [-1.85,1.85]){
        const x=v.x+v.dx*forward+v.dp*lateral,q=v.p+v.dp*forward-v.dx*lateral;
        const h=bridgeFootprint(q,x,j)?bridgeHeight(j,x):0;
        assert.notEqual(roadSurface(q,roadOffset(x,q),h+.65),'grass',`${id} turn ${i} at ${x}, ${q}`);
      }
    }
  }
});

test('all four ramps have a full-width 300 m auxiliary section before separating, on the correct side',()=>{
  const r=ruralRoute(0),j=interchange(r);
  for(const d of [60,100,200,300]){
    const eastExit=ruralBands(r.exit+d,r),eastEntry=eastEntryBand(j.exit-d,j)!;
    near((eastExit[0][0]+eastExit[1][1])/2,ROAD_HALF+LANE_WIDTH/2);
    near(eastExit[1][1]-eastExit[0][0],LANE_WIDTH);
    near(mid(eastEntry),ROAD_HALF+LANE_WIDTH/2);near(eastEntry[1]-eastEntry[0],LANE_WIDTH);
    for(const p of [j.entry+d,j.exit-d]){
      const b=westBand(p,j)!;near(mid(b),OPPOSITE_CENTER-ROAD_HALF-LANE_WIDTH/2);near(b[1]-b[0],LANE_WIDTH);
    }
  }
  for(const p of [j.entry+400,j.exit-400])assert.ok(mid(westBand(p,j)!)<OPPOSITE_CENTER-ROAD_HALF-20);
  assert.ok(mid(eastEntryBand(j.exit-400,j)!)>ROAD_HALF+20);
});

test('through Landstraße continues from the bridge to both rural networks without crossing motorway at grade',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),j=interchange(r),[left,right]=crossroadEnds(j);
    assert.ok(right-left>900);
    for(let x=left+.5;x<right-.5;x+=1)for(const dz of [-2.5,2.5]){
      const p=j.progress+dz,offset=roadOffset(x,p),h=bridgeHeight(j,x);
      assert.notEqual(roadSurface(p,offset,h+.65),'grass');assert.equal(outsideRecoveryBounds(p,offset),false);
    }
    for(let p=j.progress;p<=j.progress+4800;p+=20){assert.equal(roadSurface(p,WEST_COUNTRY),'interchange');assert.equal(outsideRecoveryBounds(p,WEST_COUNTRY),false);}
    for(let p=j.progress+8;p<=j.progress+220;p+=2)assert.equal(roadSurface(p,ruralCenter(p,r)),'rural');
  }
});

test('forward AI turns onto the crossroad with bounded world speed and a paved swept footprint',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id),j=interchange(r),start=j.progress-10,end=j.progress+7;
    let p=start,total=0;
    for(let i=0;p<end&&i<1600;i++){
      const next=Math.min(end,advanceRuralProgress(p,.1,r));
      const x=ruralWorldX(p,ruralDrivingOffset(p,r)),nx=ruralWorldX(next,ruralDrivingOffset(next,r));
      const distance=Math.hypot(nx-x,next-p);assert.ok(distance<.22);assert.ok(next>p);total+=distance;
      const dx=ruralWorldX(p+.005,ruralDrivingOffset(p+.005,r))-ruralWorldX(p-.005,ruralDrivingOffset(p-.005,r));
      const norm=Math.hypot(dx,.01),ux=dx/norm,up=.01/norm;
      for(const side of [-.9,.9])for(const forward of [-2.25,2.25]){
        const q=p+up*forward-ux*side,xx=x+ux*forward+up*side;
        assert.notEqual(roadSurface(q,roadOffset(xx,q)),'grass');
      }
      p=next;
    }
    assert.equal(p,end);assert.ok(total>80&&total<120);
  }
});


test('the transverse road continues straight beyond both junctions and links to the next crossing through broad bends',()=>{
  for(let id=-20;id<=20;id++){
    const j=interchange(ruralRoute(id));
    for(const side of [-1,1] as const){
      const offset=side===1?OUTER_EAST:OUTER_WEST;
      const dir=((id%2)+2)%2===(side===1?1:0)?1:-1;
      for(let o=side===1?200:-190;side===1?o<=offset:o>=offset;o+=side){
        for(const z of [-2.4,2.4]){
          const p=j.progress+z,x=roadX(j.progress,o);
          assert.notEqual(roadSurface(p,roadOffset(x,p)),'grass');
          assert.equal(outsideRecoveryBounds(p,roadOffset(x,p)),false);
        }
      }
      for(let i=0;i<=30;i++){
        const angle=i*Math.PI/60,R=OUTER_BEND_RADIUS,p=j.progress+dir*R*(1-Math.cos(angle)),o=offset+side*R*Math.sin(angle);
        assert.notEqual(roadSurface(p,o),'grass',`${id}/${side}/${i}`);
        assert.ok(interchangeSceneryClear(p,roadX(p,o),2));
        assert.equal(outsideRecoveryBounds(p,o),false);
      }
      for(let d=OUTER_BEND_RADIUS;d<=4800-OUTER_BEND_RADIUS;d+=40){const p=j.progress+dir*d,b=outerCountryBand(p,side)!;assert.ok(b);assert.notEqual(roadSurface(p,mid(b)),'grass');assert.equal(outsideRecoveryBounds(p,mid(b)),false);}
    }
    for(const road of ['outer-west','outer-east','west-return'] as const){const path=mapPath(ruralRoute(id),road);assert.ok(path.startsWith('M'));assert.ok(!path.includes('NaN'));}
  }
});

test('distant forward entrance has a matching reverse exit with continuous pavement and correct rail openings',()=>{
  for(let id=-10;id<=10;id++){
    const r=ruralRoute(id);
    for(let d=0;d<=WEST_RETURN_LENGTH;d+=2){
      const p=r.merge-d,b=westReturnBand(p,r)!;assert.ok(b);const o=mid(b);
      assert.notEqual(roadSurface(p,o),'grass');assert.equal(outsideRecoveryBounds(p,o),false);
      if(d>=60&&d<=300){near(o,OPPOSITE_CENTER-ROAD_HALF-LANE_WIDTH/2);near(b[1]-b[0],LANE_WIDTH,1e-4);assert.ok(westReturnOpening(p));}
      if(westReturnOpening(p)){const spans=guardrailSpans(Math.floor(p/ROAD_SAMPLE));assert.ok(!spans.some(s=>s.left===GUARDRAIL_OFFSETS[2]));assert.ok(spans.some(s=>s.left===GUARDRAIL_OFFSETS[0]));}
    }
    near(mid(westReturnBand(r.merge-WEST_RETURN_LENGTH,r)!),WEST_COUNTRY-2);
    const p=westReturnYield(r);assert.ok(westReturnBand(p,r)![0]>WEST_COUNTRY+COUNTRY_HALF);
  }
});

test('the two interchange signal phases never permit conflicting green lights',()=>{
  for(let id=-10;id<=10;id++)for(let t=-46;t<92;t+=.25){
    const through=interchangeSignalPhase(t,id,false),ramp=interchangeSignalPhase(t,id,true);
    if(through==='green'||through==='amber')assert.equal(ramp,'red');
    if(ramp==='green'||ramp==='amber')assert.equal(through,'red');
  }
});
