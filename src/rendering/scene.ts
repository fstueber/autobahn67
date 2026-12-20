import { StationEscalators } from './station-escalators.ts';
import { StationBoard } from './station-board.ts';
import { stationPassengersNear, MAX_STATION_PASSENGERS, stationExchangePeopleNear, MAX_RAIL_EXCHANGE_PEOPLE } from '../traffic/station-passengers.ts';
import { TrainModel } from './train-model.ts';
import { citiesNear, cityLamps } from '../core/city.ts';
import { cityTrainsNear, cityStationGarageAt, cityStationAt, cityStationsNear, STATION_CANOPY_HEIGHT, CITY_TRAIN_SERVICES } from '../core/city-station.ts';
import type { CityBusService } from '../core/city-transit.ts';
import { MAX_TRANSIT_TRAFFIC, transitPose } from '../traffic/transit-traffic.ts';
import { MAX_CITY_TRANSIT_TRAFFIC, cityTransitPose } from '../traffic/city-transit.ts';
import { BusModels } from './bus-models.ts';
import { ArticulatedBusModel } from './articulated-bus.ts';
import type { BusService } from '../core/transit.ts';
import { garageExitAt, garageExitLamps } from '../core/garage-exit.ts';
import { OPPOSITE_CENTER } from '../core/driving.ts';
import { roadX } from '../core/guardrails.ts';
import { tunnelAtWorld, tunnelsNear, tunnelWetnessFactor, TUNNEL_CLEARANCE, TUNNEL_LAMP_SPACING } from '../core/tunnel.ts';
import { garageAt, garageLocal, garagePoint, GARAGE_ENTRY } from '../core/garage.ts';
import { PedestrianModels } from './pedestrians.ts';
import { kioskPoint, type WalkPose } from '../core/kiosk.ts';
import { roadOffset } from '../core/driving.ts';
import { junctionAt, stationProgress } from '../core/road-network.ts';
import { rainSheltered, rainSheltersNear } from '../core/rain-shelter.ts';
import { cycleWeatherProfile, mixColor, type SolarState } from '../core/day-night.ts';
import { WetRoadEffects } from './wet-road.ts';
import { DEFAULT_WEATHER, weatherProfile, type WeatherConditions, type WeatherSettings } from '../core/weather.ts';
import { DrivingRain } from './rain.ts';
import type { Beam } from '../core/equipment.ts';
import * as THREE from 'three';
import type { Car } from '../physics/car.ts';
import { PerformancePolicy } from '../core/mobile.ts';
import type { Quality } from '../core/mobile.ts';
import { createSky } from './environment.ts';
import { Highway } from '../world/highway.ts';
import { TrafficModels } from './traffic-models.ts';
import type { Traffic, TrafficVehicle } from '../traffic/traffic.ts';
import { DrivingMirrors } from './mirrors.ts';
import type { MirrorQuality } from '../core/mirrors.ts';

/** Presentation only: camera follows the rigid body, without feeding back into the physics. */
export class DrivingScene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(57, 1, 0.08, 850);
  private readonly highway: Highway;
  private readonly trafficModels: TrafficModels;
  private readonly people: PedestrianModels;
  private readonly stationPeople: PedestrianModels;
  private readonly buses: BusModels;
  private readonly articulatedBus:ArticulatedBusModel;
  private readonly aiBuses:BusModels[];
  private readonly cityAiBuses:BusModels[];
  private readonly aiBusRotation=new THREE.Quaternion();
  private readonly aiBusAxis=new THREE.Vector3(0,1,0);
  busService?: BusService|CityBusService;
  busMinute=720;
  private readonly garageLights = Array.from({length:4},()=>new THREE.PointLight(0xe4f6ff,95,16,2));
  private readonly tunnelLights = Array.from({length:6},()=>new THREE.PointLight(0xffeed3,180,26,2));
  private readonly cityLights=Array.from({length:6},()=>new THREE.PointLight(0xffdfad,0,35,2));
  private readonly trains=CITY_TRAIN_SERVICES.map(service=>new TrainModel(service.track));
  private readonly stationBoards=[new StationBoard(),new StationBoard()];
  private readonly stationEscalators=new StationEscalators();
  private readonly shopLight = new THREE.PointLight(0xffe8bf, 90, 20, 1.6);
  walking: WalkPose | undefined;
  trafficCount = 0;
  private readonly mirrors: DrivingMirrors;
  private readonly sky = createSky();
  private readonly hemisphere = new THREE.HemisphereLight(0xe4f2ff, 0x98836a, 1.6);
  private readonly sun = new THREE.DirectionalLight(0xffeed2, 2.2);
  private readonly rain: DrivingRain;
  private readonly wetRoad: WetRoadEffects;
  private weather = weatherProfile(DEFAULT_WEATHER);
  private darkness = 0;
  private sheltered = false;
  get rainSheltered(): boolean { return this.sheltered; }
  private readonly headlamps = [-1, 1].map(() => new THREE.SpotLight(0xfff1d4, 0, 65, .27, .65, 2));
  private beam: Beam = 'off';
  private readonly lampOffset = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly eye = new THREE.Vector3();
  private readonly position = new THREE.Vector3();
  private readonly yaw = new THREE.Euler(0, 0, 0, 'YXZ');
  readonly performance = new PerformancePolicy();
  private readonly host: HTMLElement;
  private readonly traffic: Traffic;
  constructor(host: HTMLElement, traffic: Traffic) {
    this.host = host; this.traffic = traffic;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.domElement.setAttribute('aria-label', 'First-person view of the Autobahn');
    host.append(this.renderer.domElement);
    this.scene.background = new THREE.Color(0xc2d7df);
    this.scene.fog = new THREE.Fog(0xc2d7df, 220, 780);
    this.sun.position.set(-35, 80, 35); this.scene.add(this.hemisphere, this.sun);
    this.scene.add(this.sky);
    for (const lamp of this.headlamps) { lamp.visible = false; this.scene.add(lamp, lamp.target); }
    this.highway = new Highway(this.scene);
    this.trafficModels = new TrafficModels(this.scene);
    this.buses=new BusModels(this.scene);
    this.articulatedBus=new ArticulatedBusModel(this.scene);
    this.aiBuses=Array.from({length:MAX_TRANSIT_TRAFFIC},()=>new BusModels(this.scene,false));
    this.cityAiBuses=Array.from({length:MAX_CITY_TRANSIT_TRAFFIC},()=>new BusModels(this.scene,false));
    this.people = new PedestrianModels(this.scene); this.shopLight.visible=false; this.scene.add(this.shopLight);
    for(const light of this.cityLights){light.visible=false;this.scene.add(light);}
    for(const light of this.garageLights){light.visible=false;this.scene.add(light);}
    for(const train of this.trains)this.scene.add(train.body);
    this.stationPeople=new PedestrianModels(this.scene,MAX_STATION_PASSENGERS+MAX_RAIL_EXCHANGE_PEOPLE);
    for(const board of this.stationBoards)this.scene.add(board.body);
    this.scene.add(this.stationEscalators.body);
    for(const light of this.tunnelLights){light.visible=false;this.scene.add(light);}
    this.mirrors = new DrivingMirrors(host, this.renderer);
    this.rain = new DrivingRain(this.scene);
    this.wetRoad = new WetRoadEffects(this.scene);
    this.setWeather(DEFAULT_WEATHER);
    this.resize();
  }
  resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * this.performance.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.2 ? 69 : 55;
    this.camera.updateProjectionMatrix();
    this.mirrors.layout(this.performance.scale);
  }
  render(car: Car, refreshMirrors = false, dt = 0): void {
    const p = car.body.translation(), q = car.body.rotation();
    this.position.set(p.x, p.y, p.z);
    this.rotation.set(q.x, q.y, q.z, q.w);
    // Keep the camera's roll/pitch subtle to reduce motion sickness on a phone.
    this.yaw.setFromQuaternion(this.rotation, 'YXZ');
    this.yaw.x = THREE.MathUtils.clamp(this.yaw.x * 0.28, -0.045, 0.045) - 0.025;
    this.yaw.z = THREE.MathUtils.clamp(this.yaw.z * 0.25, -0.045, 0.045);
    this.camera.quaternion.setFromEuler(this.yaw);
    this.eye.set(...car.profile.eye).applyQuaternion(this.rotation);
    this.camera.position.copy(this.position).add(this.eye);
    if(this.walking){this.camera.position.set(this.walking.x,(this.walking.y??0)+1.68,car.worldOrigin-this.walking.progress);this.camera.rotation.set(this.walking.pitch,this.walking.yaw,0,'YXZ');}
    this.sky.position.copy(this.camera.position);
    const eyeProgress = car.worldOrigin - this.camera.position.z;
    const roofs = rainSheltersNear(eyeProgress);
    const garage=garageAt(car.progress,p.x,p.y);
    const local=garage&&garageLocal(garage.garage,p.x,car.progress);
    const exit=garageExitAt(car.progress,p.x,p.y);
    const railGarage=cityStationGarageAt(eyeProgress,this.camera.position.x,this.camera.position.y-.9);
    const railHall=cityStationAt(eyeProgress,this.camera.position.x);
    const indoors=!!railGarage&&this.camera.position.y<0||!!garage&&!!local&&local.u>=GARAGE_ENTRY&&p.y<0||!!exit?.covered;
    const bore=tunnelAtWorld(eyeProgress,this.camera.position.x,this.camera.position.y);
    const shade=bore?1-tunnelWetnessFactor(eyeProgress,roadOffset(this.camera.position.x,eyeProgress),this.camera.position.y):0;
    this.sun.intensity=indoors?0:this.weather.sunlight*(1-shade);
    this.hemisphere.intensity=indoors?.55:this.weather.hemisphere*(1-shade)+.55*shade;
    const fog=this.scene.fog as THREE.Fog;
    fog.near=this.weather.fogNear*(1-shade)+180*shade;
    fog.far=this.weather.fogFar*(1-shade)+780*shade;
    const tunnel=tunnelsNear(eyeProgress-48,eyeProgress+48)[0];
    const nearest=tunnel?Math.round((eyeProgress-tunnel.start-TUNNEL_LAMP_SPACING/2)/TUNNEL_LAMP_SPACING):0;
    for(const [i,light] of this.tunnelLights.entries()){
      const p=tunnel?tunnel.start+(nearest+Math.floor(i/2)-1+.5)*TUNNEL_LAMP_SPACING:0;
      light.visible=!!tunnel&&!indoors&&p>=tunnel.start&&p<tunnel.end;
      if(light.visible)light.position.set(roadX(p,i%2===0?0:OPPOSITE_CENTER),TUNNEL_CLEARANCE-.25,car.worldOrigin-p);
    }
    const exitLamps=exit?.covered?garageExitLamps(eyeProgress-30,eyeProgress+30).sort((a,b)=>Math.hypot(a.x-p.x,a.progress-eyeProgress)-Math.hypot(b.x-p.x,b.progress-eyeProgress)).slice(0,4):[];
    for(const [i,light] of this.garageLights.entries()){
      light.visible=indoors||!!railHall;
      light.color.setHex(0xe4f6ff);light.intensity=95;
      if(exit?.covered){
        const lamp=exitLamps[i];light.visible=!!lamp;
        if(lamp){light.position.set(lamp.x,lamp.y,car.worldOrigin-lamp.progress);light.color.setHex(lamp.color);light.intensity=125+25*Math.sin(this.traffic.time*.75+i*.8);}
      }else if(railGarage&&this.camera.position.y<0){
        light.position.set(this.camera.position.x+(i%2?5:-5),railGarage.floor+3.3,car.worldOrigin-eyeProgress+(i<2?5:-5));light.intensity=140;
      }else if(railHall&&!indoors){
        light.position.set(this.camera.position.x+(i%2?7:-7),this.camera.position.y>12?15.7:11.2,car.worldOrigin-eyeProgress+(i<2?5:-5));light.intensity=160;
      }else if(garage&&local&&indoors){
        const u=Math.max(32,Math.min(78,Math.round(local.u/8)*8+(i<2?-4:4)));
        const v=garage.ramp?local.v+(i%2===0?-2:2):i%2===0?-6.5:6.5;
        const lamp=garagePoint(garage.garage,u,v,garage.floor+3.1);
        light.position.set(lamp.x,lamp.y,car.worldOrigin-lamp.progress);
      }
    }
    this.sheltered = indoors||!!railHall&&this.camera.position.y<STATION_CANOPY_HEIGHT||rainSheltered(roofs, { x: this.camera.position.x, y: this.camera.position.y, progress: eyeProgress });
    if (this.beam !== 'off') {
      for (let i = 0; i < this.headlamps.length; i++) {
        const lamp = this.headlamps[i];
        lamp.position.copy(this.position).add(this.lampOffset.set(i === 0 ? -.65 : .65, .15, -car.profile.halfLength).applyQuaternion(this.rotation));
        lamp.target.position.copy(this.position).add(this.lampOffset.set(i === 0 ? -.65 : .65, this.beam === 'high' ? -.3 : -.9, this.beam === 'high' ? -75 : -28).applyQuaternion(this.rotation));
      }
    }
    const streetLights=this.darkness>.05?citiesNear(eyeProgress-80,eyeProgress+80).flatMap(cityLamps).sort((a,b)=>Math.hypot(a.x-p.x,a.progress-eyeProgress)-Math.hypot(b.x-p.x,b.progress-eyeProgress)).slice(0,6):[];
    this.cityLights.forEach((light,i)=>{const lamp=streetLights[i];light.visible=!!lamp&&Math.hypot(lamp.x-p.x,lamp.progress-eyeProgress)<95;if(lamp&&light.visible){light.position.set(lamp.x,7.4,car.worldOrigin-lamp.progress);light.intensity=240*this.darkness;}});
    const trains=cityTrainsNear(eyeProgress-120,eyeProgress+120,this.traffic.time);
    this.trains.forEach((model,i)=>model.update(trains[i],car.worldOrigin));
    this.stationPeople.update([...stationPassengersNear(eyeProgress,this.traffic.time),...stationExchangePeopleNear(eyeProgress,this.traffic.time)].filter(person=>Math.abs(person.x-this.camera.position.x)<360),car.worldOrigin);
    const nearbyStations=cityStationsNear(eyeProgress-120,eyeProgress+120);
    this.stationBoards.forEach((board,i)=>board.update(nearbyStations[i],this.traffic.time,car.worldOrigin));
    this.stationEscalators.update(nearbyStations,this.traffic.time,car.worldOrigin);
    this.highway.update(car.progress, car.worldOrigin, this.traffic.time,this.traffic.viewDirection);
    const vehicles = this.traffic.sampleScene(car.progress);
    this.trafficCount = vehicles.length;
    const parked:TrafficVehicle = {id:'player-parked',kind:'sedan',direction:1,lane:0,progress:car.progress,offset:roadOffset(p.x,car.progress),poseYaw:this.yaw.y,groundY:cityStationGarageAt(car.progress,p.x,p.y)?.floor??garage?.floor??0,speed:0,color:0x567e9b,profile:{desiredSpeed:1,acceleration:1,comfortableBraking:2,headway:2,minimumGap:2,emergencyBraking:6},acceleration:0,braking:false};
    this.trafficModels.update(this.walking?[parked,...vehicles]:vehicles, car.worldOrigin);
    const busPose={x:p.x,y:p.y,progress:car.progress,yaw:this.yaw.y,speed:car.telemetry.speed/3.6};
    this.buses.setDoubleDecker(!!car.profile.doubleDecker);
    this.buses.update(this.busService,busPose,car.worldOrigin,this.busMinute,this.rotation,s=>this.traffic.transit.arrivals(s),s=>this.traffic.cityTransit.arrivals(s));
    this.articulatedBus.update(car,this.busService?.line,this.busService?.riders.length??0);
    const visibleBusIds=new Set(vehicles.filter(v=>v.kind==='bus').map(v=>v.id));
    const runs=this.traffic.transit.runs.filter(r=>visibleBusIds.has(r.vehicle.id));
    this.aiBuses.forEach((model,i)=>{const run=runs[i];if(!run){model.body.visible=false;return;}
      const pose=transitPose(run.vehicle);this.aiBusRotation.setFromAxisAngle(this.aiBusAxis,pose.yaw);
      model.updateBody(run.service,pose,car.worldOrigin,this.aiBusRotation,run.finished);
    });
    const cityRuns=this.traffic.cityTransit.runs.filter(r=>visibleBusIds.has(r.vehicle.id));
    this.cityAiBuses.forEach((model,i)=>{const run=cityRuns[i];if(!run){model.body.visible=false;return;}
      const pose=cityTransitPose(run);this.aiBusRotation.setFromAxisAngle(this.aiBusAxis,pose.yaw);
      model.updateBody(run.service,pose,car.worldOrigin,this.aiBusRotation,false);
    });
    this.people.update([...(this.busService?.people(busPose)??[]),...this.traffic.transit.runs.flatMap(r=>r.finished?[]:r.service.people(transitPose(r.vehicle))).filter(person=>Math.abs(person.progress-car.progress)<700),...this.traffic.cityTransit.runs.flatMap(r=>r.service.people(cityTransitPose(r))).filter(person=>Math.abs(person.progress-car.progress)<700),...this.traffic.stations.pedestrians,...this.traffic.oppositeStations.pedestrians,...this.traffic.village.pedestrians,...this.traffic.city.pedestrians].sort((a,b)=>Math.hypot(a.x-p.x,a.progress-car.progress)-Math.hypot(b.x-p.x,b.progress-car.progress)),car.worldOrigin);
    const junction=junctionAt(eyeProgress), shopId=junction===undefined?undefined:junction.id+(roadOffset(this.camera.position.x,eyeProgress)<OPPOSITE_CENTER/2?.5:0);
    this.shopLight.visible=shopId!==undefined && Math.abs(eyeProgress-stationProgress(shopId,160))<45;
    if(shopId!==undefined&&this.shopLight.visible){const shop=kioskPoint(shopId,0,0);this.shopLight.position.set(shop.x,3.8,car.worldOrigin-shop.progress);}
    this.wetRoad.update(vehicles, car.progress, car.worldOrigin, dt, this.performance.scale, this.weather.night, !indoors && this.weather.wetness > 0, this.darkness, this.weather.wetness);
    if (refreshMirrors) this.mirrors.invalidate();
    this.rain.mesh.visible = false; // Camera-relative rain is only in the forward view.
    if(!this.walking) this.mirrors.update(this.scene, this.position, this.yaw.y, this.performance.scale, performance.now() / 1000,car.profile.kind==='bus');
    this.rain.mesh.visible = this.weather.rain && !indoors && !railHall;
    if (this.weather.rain && !indoors && !railHall) this.rain.update(this.camera, dt, this.performance.scale, this.weather.night, this.walking?0:car.telemetry.speed, this.darkness, this.weather.intensity, car.worldOrigin, roofs);
    this.renderer.render(this.scene, this.camera);
    if(!this.walking) this.mirrors.composite();
  }
  setWeather(settings: Readonly<WeatherSettings>, solar?: SolarState, refreshMirrors = true, conditions?: Readonly<WeatherConditions>): void {
    const profile = this.weather = solar ? cycleWeatherProfile(settings, solar, conditions) : weatherProfile(settings, conditions);
    const light = solar?.daylight ?? Number(!profile.night);
    this.darkness = 1-light;
    (this.scene.background as THREE.Color).setHex(profile.fogColor);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.setHex(profile.fogColor); fog.near = profile.fogNear; fog.far = profile.fogFar;
    this.hemisphere.intensity = profile.hemisphere;
    this.hemisphere.color.setHex(mixColor(0x9bb5ff, 0xe4f2ff, light));
    this.hemisphere.groundColor.setHex(mixColor(0x586070, 0x98836a, light));
    this.sun.intensity = profile.sunlight;
    this.sun.color.setHex(mixColor(0xffa067, 0xffeed2, 1-(solar?.twilight ?? 0)));
    if (solar) this.sun.position.set(...solar.sun).multiplyScalar(80);
    else this.sun.position.set(-35, 80, 35);
    const uniforms = this.sky.material.uniforms;
    uniforms.night.value = this.darkness;
    uniforms.twilight.value = solar?.twilight ?? 0;
    uniforms.sunGlow.value = solar ? Math.max(solar.direct, solar.twilight * .7) : 1;
    uniforms.sunDirection.value.set(...(solar?.sun ?? [-.45,.65,.5]));
    uniforms.moonDirection.value.set(...(solar?.moon ?? [.38,.52,-.76]));
    this.sky.material.uniforms.rain.value = profile.intensity;
    this.sky.material.uniforms.horizon.value.setHex(profile.fogColor);
    this.highway.setWeather(profile, light);
    this.trafficModels.setReducedVisibility(profile.night || profile.intensity > .18);
    if (refreshMirrors) this.mirrors.invalidate();
  }
  /** Shadow-free lights illuminate actual scene geometry; no extra render pass. */
  setHeadlights(beam: Beam): void {
    if (beam === this.beam) return;
    this.beam = beam;
    for (const lamp of this.headlamps) {
      lamp.intensity = beam === 'off' ? 0 : beam === 'high' ? 3500 : 1700;
      lamp.visible = beam !== 'off'; lamp.distance = beam === 'high' ? 120 : 65;
      lamp.angle = beam === 'high' ? .22 : .30;
    }
  }
  setMirrorQuality(value: MirrorQuality): void {
    this.mirrors.setQuality(value); this.mirrors.layout(this.performance.scale);
  }
  setQuality(value: Quality): void {
    this.performance.setQuality(value); this.resize();
  }
  /** Slowly adjust GPU resolution, never physics frequency. */
  adapt(dt: number): void {
    const previous = this.performance.scale;
    this.performance.sample(dt);
    if (previous !== this.performance.scale) this.resize();
  }
}
