import {initialDeckState,driveDeck,deckWorldPose,rampStep,type DeckState} from './core/ferry-deck.ts';
import {JourneyMap} from './input/journey-map.ts';
import {findDestination,airportFacilityNear,advanceAirport,airportPassReady,airportStages,taxiDestinations,requestTaxi,boardRequestedTaxi,ferryForCar,ferryLoadingPoint,ferryCarPose,parseSave,SAVE_KEY,type GameSave,type AirportPass} from './core/journey.ts';
import {TravelDriver,airportFacilities,travelRoutesNear,type TravelRoute,travelRoutes,travelPose,travelBoarding,createTravelRide,travelRideView,travelExit,networkLift,closestTravelStops,airportLocation,portLocation,regionalStop,regionName,travelRegion,type TravelRide,type TravelStop} from './core/travel-network.ts';
import {newCabin} from './core/cabin.ts';
import {anyBusPose,busAlighting,openBusNear,walkInsideBus} from './core/bus-ride.ts';
import {walkInsideUrban} from './core/urban-ride.ts';
import { FreeWalkWorld } from './core/free-walk.ts';
import { urbanRailLine, urbanRailPose } from './core/urban-rail.ts';
import { urbanLiftNear, useUrbanLift, urbanBoarding, urbanRidePose, urbanExitPose, type UrbanRide } from './core/urban-ride.ts';
import { city, cityAt,cityBoxes } from './core/city.ts';
import {hotelLift} from './core/city-interior.ts';
import { RailOperator, mainRailLine } from './core/rail-operator.ts';
import { busBoarding, busRidePose, busExit } from './core/bus-ride.ts';
import { stationShopNear } from './core/station-hub.ts';
import { nearbyTrainDoor, rideTrain, trainRidePose, walkInsideTrain, toggleTrainSeat, trainRideStation, trainExitPose, type TrainRide } from './core/train-ride.ts';
import { stationWalkWorld, stationExitPoint, moveStationWalk, nearStationLift, useStationLift, stationWalkLabel, stationWalkSegment, type StationWalkWorld, type StationWalkPose, type StationWalkObstacle } from './core/station-walking.ts';
import { cityFlyoverAt, cityParkingAt } from './core/city.ts';
import { cityStation, cityStationAt, cityStationGarageAt, stationTrainArrivals } from './core/city-station.ts';
import { CityBusService, atCityBusStop } from './core/city-transit.ts';
import { cityRoad } from './core/city.ts';
import { BusService, atBusStop, type BusPose } from './core/transit.ts';
import { garageExitAt } from './core/garage-exit.ts';
import { tunnelAt, tunnelBore, tunnelWetnessFactor } from './core/tunnel.ts';
import { garageAt, GARAGE_COLOR_NAMES, type GarageBay } from './core/garage.ts';
import { playerGarageBay } from './traffic/garage-traffic.ts';
import { destinationNames } from './core/navigation.ts';
import { onBridge } from './core/interchange.ts';
import { NavigationPanel } from './input/navigation.ts';
import { detectOffences, OffenceLog, speedLimitAt, type DrivingSample } from './core/regulations.ts';
import { ruralTrafficWarning } from './traffic/rural-warning.ts';
import { ruralAt, onScenicRoad, ruralSignalPhase, ruralSignalStops, ruralCenter, villageSideStreet, villageSideSignalPhase } from './core/rural-road.ts';
import { WalkingInput } from './input/walking.ts';
import { distance as walkDistance, canExitCar, exitPoint, moveWalk, walkObstacles, walkSegment, type Obstacle } from './core/walking.ts';
import { insideKiosk, nearbyProduct, type WalkPoint, type WalkPose } from './core/kiosk.ts';
import { stationAt } from './core/road-network.ts';
import { serviceArea } from './core/service-area.ts';
import { VEHICLE_LENGTH, VEHICLE_WIDTH } from './traffic/traffic.ts';
import { DYNAMIC_WEATHER_KEY, parseDynamicWeather, selectPrecipitation, advanceWeather, weatherDescription } from './core/dynamic-weather.ts';
import { CLOCK_KEY, parseClock, advanceClock, clockText, parseClockTime, solarState } from './core/day-night.ts';
import { WindscreenState, WIPER_LABELS } from './core/wipers.ts';
import { WindscreenRenderer } from './rendering/windscreen.ts';
import { parseWeather, weatherProfile, WEATHER_KEY } from './core/weather.ts';
import { WorkshopSession } from './core/workshop.ts';
import type { WorkshopStatus } from './core/workshop.ts';
import { RefuellingSession } from './core/refuelling.ts';
import type { FuelAmount, PumpStatus } from './core/refuelling.ts';
import { fuelBayAt, repairBayAt } from './core/service-area.ts';
import { roadSurface, isForecourt } from './core/road-network.ts';
import { compactWarning, toggleCockpitBank } from './core/cockpit.ts';
import type { CockpitBank } from './core/cockpit.ts';
import { bindCockpitControl, setMorePanel } from './input/dashboard.ts';
import { CruiseControl } from './core/cruise.ts';
import type { CruiseAction } from './core/cruise.ts';
import { cruiseLeader } from './traffic/cruise-leader.ts';
import { VehicleEquipment } from './core/equipment.ts';
import type { EquipmentAction } from './core/equipment.ts';
import { roadOffset, roadSlope, STEP, OPPOSITE_CENTER } from './core/driving.ts';
import { parseSettings } from './core/mobile.ts';
import type { Quality, Sensitivity } from './core/mobile.ts';
import type { MirrorQuality } from './core/mirrors.ts';
import { Car, initializePhysics } from './physics/car.ts';
import { DrivingScene } from './rendering/scene.ts';
import { Traffic, trafficPose } from './traffic/traffic.ts';
import { DrivingAudio } from './audio/driving-audio.ts';
import { parseAudioSettings } from './core/audio.ts';
import { parseMusicTrack } from './core/music.ts';
import type { AudioSettings } from './core/audio.ts';
import { DrivingInput } from './input/controls.ts';
import { FullscreenControl } from './input/fullscreen.ts';
import { screenAngle } from './input/tilt.ts';
import type { OperationResult, Selector } from './core/operation.ts';
import type { Telemetry } from './core/driving.ts';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}
const overlay = element('overlay'), start = element<HTMLButtonElement>('start');
const title = element('menu-title'), menuText = element('menu-text');
const assistance = element<HTMLButtonElement>('assistance'), repair = element<HTMLButtonElement>('repair');
const conditionHealth = element('condition-health'), conditionTemperature = element('condition-temperature'), conditionLamp = element('condition-lamp');
const fuelGauge = element('fuel-gauge'), fuelFill = element('fuel-fill'), fuelStatus = element('fuel-status');
const fuelLitres = element('fuel-litres'), fuelRange = element('fuel-range'), fuelAverage = element('fuel-average');
const fuelConsole = fuelGauge.parentElement!;
const speed = element('speed'), rpm = element('rpm'), gear = element('gear'), distance = element('distance');
const ignition = element<HTMLButtonElement>('ignition'), parkingBrake = element<HTMLButtonElement>('parking-brake');
const selectors = [...document.querySelectorAll<HTMLButtonElement>('[data-selector]')];
let operationNotice = '', operationNoticeUntil = 0;
const warning = element('warning'), fps = element('performance'), tiltNotice = element('tilt-notice');
const wheelArt = document.getElementById('wheel-art')!;
const input = new DrivingInput(element('wheel'), element('gas'), element('brake'));
const cockpit = document.querySelector<HTMLElement>('.cockpit')!;
const more = element<HTMLButtonElement>('more'), morePanel = element('more-panel');
const miniWarning = element('mini-warning');
function setMore(open: boolean): void { setMorePanel(more, morePanel, open); }
function showWarning(message: string): void {
  warning.hidden = miniWarning.hidden = !message;
  text(warning, message);
  text(miniWarning, compactWarning(message));
  if (miniWarning.title !== message) { miniWarning.title = message; miniWarning.setAttribute('aria-label', message); }
}
const settingsKey = 'autobahn-unlimited.mobile.v1';
let stored: string | null = null;
try { stored = localStorage.getItem(settingsKey); } catch { /* Private/storage-blocked browsers still work. */ }
const settings = parseSettings(stored);
let storedWeather: string | null = null;
try { storedWeather = localStorage.getItem(WEATHER_KEY); } catch { /* Storage optional. */ }
let weather = parseWeather(storedWeather);
let storedDynamic: string | null = null;
try { storedDynamic = localStorage.getItem(DYNAMIC_WEATHER_KEY); } catch { /* Storage optional. */ }
const conditions = parseDynamicWeather(storedDynamic);
if (weather.precipitation !== 'auto') selectPrecipitation(conditions, weather.precipitation);
function saveWeather(): void {
  try { localStorage.setItem(WEATHER_KEY, JSON.stringify(weather)); localStorage.setItem(DYNAMIC_WEATHER_KEY, JSON.stringify(conditions)); } catch { /* Session weather still works. */ }
}
let storedClock: string | null = null;
try { storedClock = localStorage.getItem(CLOCK_KEY); } catch { /* Storage optional. */ }
const clock = parseClock(storedClock);
function saveClock(): void { try { localStorage.setItem(CLOCK_KEY, JSON.stringify(clock)); } catch { /* Session clock still works. */ } }
const audioKey = 'autobahn-unlimited.audio.v1';
let storedAudio: string | null = null;
try { storedAudio = localStorage.getItem(audioKey); } catch { /* Storage is optional. */ }
const audioSettings = parseAudioSettings(storedAudio);
const audio = new DrivingAudio(audioSettings);
function saveAudio(): void { try { localStorage.setItem(audioKey, JSON.stringify(audioSettings)); } catch { /* Session settings still work. */ } }
function saveSettings(): void { try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch { /* Session settings still work. */ } }
function text(el: HTMLElement, value: string): void { if (el.textContent !== value) el.textContent = value; }
function updateHUD(t: Telemetry, collision = false): void {
  text(speed, String(Math.round(t.speed))); text(rpm, (t.rpm / 1000).toFixed(1));
  text(gear, t.operation.selector === 'D' ? `D${t.gear}` : t.operation.selector);
  for (const button of selectors) button.setAttribute('aria-pressed', String(button.dataset.selector === t.operation.selector));
  text(ignition, t.operation.running ? 'STOP' : 'START');
  ignition.setAttribute('aria-label', t.operation.running ? 'Stop engine' : 'Start engine');
  ignition.setAttribute('aria-pressed', String(t.operation.running));
  parkingBrake.setAttribute('aria-pressed', String(t.operation.parkingBrake)); text(distance, (t.distance / 1000).toFixed(1));
  const fuel = t.fuel;
  text(fuelLitres, fuel.litres.toFixed(1)); text(fuelRange, String(Math.floor(fuel.rangeKm))); text(fuelAverage, fuel.average.toFixed(1));
  text(fuelStatus, fuel.empty ? 'EMPTY' : fuel.low ? 'LOW FUEL' : 'FUEL');
  fuelConsole.classList.toggle('low-fuel', fuel.low); fuelConsole.classList.toggle('empty-fuel', fuel.empty);
  fuelFill.style.width = `${fuel.fraction * 100}%`;
  fuelGauge.setAttribute('aria-valuemax',String(fuel.capacity));
  fuelGauge.setAttribute('aria-valuenow', String(fuel.litres));
  fuelGauge.setAttribute('aria-valuetext', `${fuel.litres.toFixed(1)} of ${fuel.capacity} litres${fuel.low ? ', low fuel' : ''}`);
  const condition = t.condition;
  text(conditionHealth, `${Math.round(condition.health)}%`);
  text(conditionTemperature, `${Math.round(condition.temperature)}°C`);
  const conditionStatus = condition.disabled ? 'STOP' : condition.hot ? 'HOT' : condition.damaged ? 'SERVICE' : 'OK';
  text(conditionLamp, conditionStatus);
  conditionLamp.setAttribute('aria-label', `Vehicle condition: ${conditionStatus}`);
  conditionLamp.classList.toggle('caution', condition.hot || condition.damaged);
  conditionLamp.classList.toggle('critical', condition.disabled);
  const notice = performance.now() < operationNoticeUntil ? operationNotice : '';
  const message = collision ? 'CONTACT · Ease off and continue carefully' : fuel.empty ? 'OUT OF FUEL · Brake to a stop for assistance' : condition.disabled ? 'ENGINE STOPPED · Brake to a stop for assistance' : condition.hot ? 'ENGINE HOT · Ease off the accelerator' : notice || (t.offroad ? 'OFF ROAD · Slow down or return to the road' : '');
  showWarning(message);
}
function updateWheel(t: Telemetry): void { wheelArt.style.transform = `rotate(${t.steer * 115}deg)`; }

async function boot(): Promise<void> {
  await initializePhysics();
  let car = new Car();
  const traffic = new Traffic(), scene = new DrivingScene(element('view'), traffic);
  let bus:BusService|CityBusService|undefined;
  const busDoors=element<HTMLButtonElement>('bus-doors');
  const busPose=():BusPose=>{const p=car.body.translation(),q=car.body.rotation(),v=car.body.linvel();return {x:p.x,y:p.y,progress:car.progress,yaw:Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),speed:Math.hypot(v.x,v.z)};};
  const updateBus=()=>{if(!bus)return;const p=busPose(),s=bus.next;
    text(element('bus-summary'),`${bus.line} · ${s.village} · ${bus.riders.length}/${bus.capacity}${bus.held?' · DOORS':''}`);
    text(element('bus-line'),`Line ${bus.line}`);text(element('bus-destination'),bus.target);text(element('bus-next'),`${s.name} · ${Math.round(Math.hypot(p.progress-s.progress,p.x-s.x))} m`);
    text(element('bus-passengers'),`${bus.riders.length}/${bus.capacity} · ${bus.waiting} waiting`);
    text(element('bus-schedule'),`${Math.round(bus.elapsed-bus.scheduled)>0?'+':''}${Math.round(bus.elapsed-bus.scheduled)} s vs next arrival`);
    text(element('bus-stats'),`${bus.transported} boarded · ${bus.onTime} on time · ${bus.missed} missed · ${bus.completed} trips`);
    text(element('bus-status'),bus.busy?'Passenger exchange':bus.doors?'Ready · close doors':bus.held?'Closing':(bus instanceof CityBusService?atCityBusStop(p,bus.next):atBusStop(p,bus.next))?'Open doors':'Closed');
    busDoors.setAttribute('aria-pressed',String(bus.held));busDoors.disabled=bus.busy;
    scene.busMinute=clock.automatic?clock.minute:weather.daylight==='night'?0:720+traffic.time/60;
  };
  car.setPumpOccupancy(bay => traffic.stations.occupied(bay)||traffic.oppositeStations.occupied(bay));
  car.setWeather(weather, conditions);
  let solar = clock.automatic ? solarState(clock.minute) : undefined;
  scene.setWeather(weather, solar, true, conditions);
  const glass = new WindscreenState();
  const walkUI=element('walk-ui'), walkPaused=element('walk-paused');
  const walkingInput=new WalkingInput(element('view'),walkUI);
  const mirrorGroup=document.querySelector<HTMLElement>('.mirrors')!;
  const freeWorld=new FreeWalkWorld();
  let freeWalking=false;
  let lastWalkAudio:{x:number;p:number}|undefined;
  let walking:WalkPose|undefined, walkStation:number|undefined, carDoor:WalkPoint|undefined;
  let fixedWalkObstacles:Obstacle[]=[];
  let railWalk:StationWalkWorld|undefined;
  let trainRide:TrainRide|undefined;
  let railOperator:RailOperator|undefined;
  let busRide:string|undefined;let busCabin=newCabin();
  let urbanRide:UrbanRide|undefined;
  let networkRide:TravelRide|undefined;let networkDriver:TravelDriver|undefined;
  let taxiRequest:TravelRoute|undefined,carFerry:TravelRoute|undefined,ferryFrom=0,ferryAlong=4;let deckState:DeckState=initialDeckState();
  let ferryTransfer:{start:number;from:StationWalkPose;to:StationWalkPose;unload:boolean;fraction:number}|undefined;
  let airportPass:AirportPass|undefined,journeyDestination:string|undefined,receipt='',tripCount=0;
  let vehicleChoice='car';let lastThunderCycle=-1;
  const saveButton=element<HTMLButtonElement>('drive-save'),continueButton=element<HTMLButtonElement>('continue-game');
  const journeyPanel=element('journey-actions'),journeyStatus=element('journey-status'),journeyChoice=element<HTMLSelectElement>('journey-choice'),journeyAction=element<HTMLButtonElement>('journey-action');
  const cancelTaxi=element<HTMLButtonElement>('cancel-taxi');
  cancelTaxi.addEventListener('click',()=>{taxiRequest=undefined;scene.requestedTaxi=undefined;updateJourneyActions();});
  const ferryAction=element<HTMLButtonElement>('car-ferry');
  let actionKey='',actionHandler:(()=>void)|undefined;
  const setJourneyAction=(key:string,label:string,status:string,items:string[],handler?:()=>void)=>{
    journeyPanel.hidden=false;text(journeyStatus,status);journeyAction.hidden=!handler;journeyAction.disabled=!handler;text(journeyAction,label);
    journeyChoice.hidden=!items.length;
    if(actionKey!==key){journeyChoice.replaceChildren(...items.map((item,i)=>new Option(item,String(i))));actionKey=key;}
    actionHandler=handler;
  };
  journeyAction.addEventListener('click',()=>{if(!paused&&walking)actionHandler?.();});
  const updateJourneyActions=()=>{
    journeyPanel.hidden=true;cancelTaxi.hidden=true;actionHandler=undefined;
    if(!walking||networkRide||trainRide||busRide||urbanRide||railOperator||networkDriver||!freeWalking)return;
    const pos=walking as StationWalkPose,region=travelRegion(pos.progress),airport=airportFacilityNear(pos);
    if(airport){
      const stage=airportStages.indexOf(airport.stage),allowed=stage===0||airportPass?.region===region&&airportPass.stage===stage;
      const next=airportPass?.region===region&&airportPassReady(airportPass,region);
      setJourneyAction('airport:'+airport.stage,airport.stage==='gate'?'Validate boarding pass':airport.name,
        next?'Boarding pass ready · wait for your plane':allowed?airport.name+' · '+(stage===0?'Start your journey':'Complete this step'):'Next: '+airportStages[airportPass?.region===region?airportPass.stage:0],[],
        allowed?()=>{airportPass=advanceAirport(airportPass,region,airport.stage)??airportPass;receipt=airportPassReady(airportPass,region)?'Airport boarding pass validated':'Airport · '+airport.name+' completed';updateJourneyActions();}:undefined);
      return;
    }
    const shop=railWalk&&stationShopNear(railWalk.station,pos);
    if(shop){setJourneyAction('shop:'+shop.name,'Purchase',receipt||shop.name+' · Select item',Array.from(shop.items),()=>{const item=shop.items[Number(journeyChoice.value)];if(item){receipt=shop.name+' · '+item+' · Receipt';updateJourneyActions();}});return;}
    if(taxiRequest){
      cancelTaxi.hidden=false;
      const t=travelPose(taxiRequest,traffic.time),a=taxiRequest.stops[0].access,d=Math.hypot(pos.x-a.x,pos.progress-a.progress);
      setJourneyAction('taxi:'+taxiRequest.id,'Board requested taxi',
        t.stop===0?`Taxi waiting at pickup · ${Math.round(d)} m`:`Taxi arriving in ${Math.ceil(t.seconds)} s · pickup ${Math.round(d)} m`,[],
        t.stop===0&&d<=3.2?()=>{const r=taxiRequest;if(!r||!boardRequestedTaxi(r,pos,traffic.time))return;networkRide=createTravelRide(r);scene.travelRide=r;walking=travelRideView(networkRide,traffic.time,{...pos,yaw:travelPose(r,traffic.time).yaw});scene.walking=walking;updateWalkUI();updateJourneyActions();}:undefined);
      return;
    }
    const options=taxiDestinations(pos);
    if(options.length)setJourneyAction('taxi-stand:'+options.map(o=>o.name).join('|'),'Request taxi','Choose your destination',options.map(o=>o.name),()=>{taxiRequest=requestTaxi(pos,Number(journeyChoice.value),traffic.time);scene.requestedTaxi=taxiRequest;updateJourneyActions();});
  };
  const journeyLocation=()=>walking?{...walking,y:walking.y??0}:busPose();
  const map=new JourneyMap(element<HTMLDialogElement>('journey-map'),element<HTMLCanvasElement>('map-canvas'),element<HTMLSelectElement>('map-destination'),element('map-summary'),id=>{journeyDestination=id;updateGps();});
  const updateGps=()=>{
    const p=journeyLocation(),target=journeyDestination&&findDestination(journeyDestination);
    for(const id of ['drive-gps','walk-gps']){const el=element(id);el.hidden=!target;if(target){const dx=target.x-p.x,dp=target.progress-p.progress,angle=Math.atan2(-dx,dp)-p.yaw,b=Math.atan2(Math.sin(angle),Math.cos(angle));text(el,`${target.name} · ${Math.round(Math.hypot(dx,dp))} m · ${Math.abs(b)<.5?'ahead':Math.abs(b)>2.6?'behind':b>0?'left':'right'}`);}}
  };
  const openMap=()=>{if(!started||graphicsLost)return;if(!paused)pause();const p=journeyLocation();map.open(p,traffic.allVehicles().map(v=>{const a=trafficPose(v,0);return {x:a.x,progress:v.progress,y:a.y,speed:v.speed};}),journeyDestination);};
  element('walk-map').addEventListener('click',openMap);element('drive-map').addEventListener('click',openMap);
  const updateFerry=()=>{
    const p=busPose(),q=carFerry&&travelPose(carFerry,traffic.time),ready=!bus&&p.speed<.5&&ferryForCar(p,traffic.time);
    ferryAction.hidden=!carFerry&&!ready;ferryAction.disabled=!!ferryTransfer||!!carFerry&&!(q?.stop!==undefined&&q.stop!==ferryFrom&&q.doors>.95&&q.seconds>6);
    text(ferryAction,carFerry?(ferryTransfer?'Ramp · select D and accelerate':ferryAction.disabled?'Car ferry · crossing / waiting':'Unload car'):'Load car on ferry');
  };
  ferryAction.addEventListener('click',()=>{
    if(paused||walking||bus||ferryTransfer)return;
    const p=busPose(),from={...p,y:p.y-car.profile.spawnY,pitch:0};
    if(carFerry){const q=travelPose(carFerry,traffic.time);if(q.stop===undefined||q.stop===ferryFrom||q.doors<.95||q.seconds<6)return;const bay=ferryLoadingPoint(carFerry,q.stop);ferryTransfer={start:traffic.time,from,to:{...bay,yaw:-Math.PI/2,pitch:0},unload:true,fraction:0};car.selectGear('P',0);}
    else{const f=p.speed<.5&&ferryForCar(p,traffic.time);if(!f)return;cancelCruise();carFerry=f.route;ferryFrom=f.stop;ferryAlong=4;deckState=initialDeckState();car.selectGear('P',0);ferryTransfer={start:traffic.time,from,to:deckWorldPose(travelPose(carFerry,traffic.time),deckState),unload:false,fraction:0};}
    input.clear();updateFerry();scene.render(car,true);
  });
  const readSaved=()=>{try{return parseSave(localStorage.getItem(SAVE_KEY));}catch{return undefined;}};
  continueButton.hidden=!readSaved();
  const saveGame=()=>{
    const p=busPose(),t=car.telemetry;
    const state:GameSave={schema:1,version:'0.4.97',mode:walking?(networkRide?'network':railOperator||networkDriver?'rail':trainRide||busRide||urbanRide?'bus':'walk'):'car',
      car:{x:p.x,progress:p.progress,y:p.y,yaw:p.yaw,kind:car.profile.kind,fuel:t.fuel.litres,health:t.condition.health,temperature:t.condition.temperature,distance:t.distance,doubleDecker:!!car.profile.doubleDecker,articulated:!!car.profile.articulated,engineRunning:t.operation.running,parkingBrake:t.operation.parkingBrake},
      walk:walking?{...walking,y:walking.y??0}:undefined,parkedDoor:carDoor?{...carDoor,y:(carDoor as WalkPose).y??0}:undefined,destination:journeyDestination,airport:airportPass,receipt:receipt||undefined,
      time:traffic.time,routeId:networkRide?.route.id,cab:networkRide?{along:networkRide.cabin.along,side:networkRide.cabin.across,seated:networkRide.cabin.seated}:undefined,tripCount,vehicleChoice,
      ferry:carFerry?{id:carFerry.id,from:ferryFrom,along:ferryAlong,phase:carFerry.phase,deck:deckState,transfer:ferryTransfer}:undefined,
      routePhase:networkRide?.route.phase,networkDriver:networkDriver?.snapshot(),railOperator:railOperator?.snapshot(),
      busProgress:bus?.saveProgress(),
      taxi:taxiRequest?.request?{pickup:taxiRequest.stops[0].access,target:taxiRequest.stops[1].name,requested:taxiRequest.request.requested,depart:taxiRequest.request.depart}:undefined,
      train:trainRide,urban:urbanRide?{id:urbanRide.line.id,cabin:urbanRide.cabin}:undefined};
    const output=element(walking?'walk-save-status':'drive-save-status');
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(state));saveClock();saveWeather();saveSettings();saveAudio();text(output,'Game saved in this browser.');continueButton.hidden=false;}catch{text(output,'Could not save: browser storage is unavailable.');}
  };
  saveButton.addEventListener('click',saveGame);element('walk-save').addEventListener('click',saveGame);

  const leaveDriver=element<HTMLButtonElement>('leave-driver');
  const networkAction=element<HTMLButtonElement>('network-action'),networkLiftButton=element<HTMLButtonElement>('network-lift'),travelGuide=element('travel-guide'),travelSelect=element<HTMLSelectElement>('travel-stop');
  let guideCell='',guideStops:ReturnType<typeof closestTravelStops>=[];
  const urbanLift=element<HTMLButtonElement>('urban-lift'),urbanAction=element<HTMLButtonElement>('urban-action');
  const busRideAction=element<HTMLButtonElement>('bus-ride-action'),seatAction=element<HTMLButtonElement>('train-seat');
  const allBusRuns=()=>[...traffic.cityTransit.runs,...traffic.transit.runs];
  const ridingBus=()=>allBusRuns().find(r=>r.vehicle.id===busRide);
  let lastStationCue='';
  const trainAction=element<HTMLButtonElement>('train-action');
  const stationCar=():StationWalkObstacle=>{const p=car.body.translation();return {...parkedCar(),bottom:p.y-.8,top:p.y+.8};};
  const parkedCar=():Obstacle=>{const p=car.body.translation(),q=car.body.rotation();return {x:p.x,progress:car.progress,yaw:Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x)),width:car.profile.halfWidth*2,length:car.profile.halfLength*2};};
  const movingWalkObstacles=(p:StationWalkPose):StationWalkObstacle[]=>traffic.allVehicles().filter(v=>Math.abs(v.progress-p.progress)<18).flatMap(v=>{const a=trafficPose(v,0);if(Math.abs(a.x-p.x)>18||Math.abs(a.y-p.y)>2)return [];return [{x:a.x,progress:v.progress,yaw:a.yaw,width:VEHICLE_WIDTH[v.kind],length:VEHICLE_LENGTH[v.kind],bottom:a.y,top:a.y+(v.kind==='truck'||v.kind==='bus'?3.8:1.55)}];});
  const walkingObstacles=(fixed:readonly Obstacle[]):Obstacle[]=>[...fixed,parkedCar(),...[...traffic.stations.vehicles,...traffic.oppositeStations.vehicles].map(v=>{const p=trafficPose(v,0);return {x:p.x,progress:v.progress,yaw:p.yaw,width:VEHICLE_WIDTH[v.kind],length:VEHICLE_LENGTH[v.kind]};})];
  const nearCar=()=>!networkRide&&!trainRide&&!busRide&&!urbanRide&&!!walking&&!!carDoor&&walkDistance(walking,carDoor)<=1.8&&(freeWalking?freeWorld.segment(walking as StationWalkPose,carDoor as StationWalkPose,[stationCar()]):railWalk?stationWalkSegment(railWalk,walking as StationWalkPose,carDoor as StationWalkPose,[stationCar()]):walkStation!==undefined&&walkSegment(walkStation,walking,carDoor,walkingObstacles(fixedWalkObstacles)));
  const updateWalkUI=()=>{if(!walking)return;
    urbanLift.hidden=urbanAction.hidden=networkAction.hidden=networkLiftButton.hidden=travelGuide.hidden=leaveDriver.hidden=true;
    element<HTMLButtonElement>('enter-car').hidden=!carDoor;
    const railControls=element('rail-controls');railControls.hidden=!railOperator&&!networkDriver;const platform=element<HTMLButtonElement>('rail-platform');platform.hidden=!networkDriver?.route.bypass;platform.disabled=!networkDriver?.canSelectPlatform;platform.textContent='Gleis '+(networkDriver?.platform??1)+' · Change';
    element('rail-speed').textContent=networkDriver?Math.round(networkDriver.speed*3.6)+' km/h':railOperator?Math.round(railOperator.speed*3.6)+' km/h':'';
    if(networkDriver){
      const op=networkDriver;
      element('station-lift').hidden=trainAction.hidden=seatAction.hidden=busRideAction.hidden=true;element<HTMLButtonElement>('enter-car').hidden=true;
      text(element('walk-location'),op.route.name+' · '+op.route.stops[op.next].name);const label=element('walk-product');label.hidden=false;text(label,`Signal ${op.signal} · Limit ${Math.round(op.route.speed*3.6)} km/h · ${Math.round(op.remaining)} m`);
      text(element('walk-hint'),op.notice+(op.route.bypass?' · Platform '+op.platform+' · '+(op.interlocking.locked(op.route.id)?'Route locked':'Points available'):'')+(op.scheduled?' · '+Math.round(op.elapsed-op.scheduled)+' s vs arrival':''));const doors=element<HTMLButtonElement>('rail-doors');doors.textContent=op.doorTarget?'Close doors':'Open doors';doors.disabled=!op.atStop;
      leaveDriver.hidden=!op.exit(walking as StationWalkPose);return;
    }
    if(railOperator){
      const op=railOperator;
      element('station-lift').hidden=trainAction.hidden=seatAction.hidden=busRideAction.hidden=true;
      element<HTMLButtonElement>('enter-car').hidden=true;
      text(element('walk-location'),`${op.line.kind.toUpperCase()} · ${op.next.name}`);
      const label=element('walk-product');label.hidden=false;text(label,`Signal ${op.signal} · Limit ${op.line.limit} km/h · ${Math.round(op.remaining)} m · Stops ${op.stopsServed}`);
      text(element('walk-hint'),op.notice+` · ${op.scheduled?Math.round(op.elapsed-op.scheduled)+' s vs arrival':'Ready for departure'}`);
      const doors=element<HTMLButtonElement>('rail-doors');doors.textContent=op.doorTarget?'Close doors':'Open doors';doors.disabled=!op.atStop;
      return;
    }
    if(!carDoor&&!freeWalking)return;
    const liftPanel=element('station-lift');liftPanel.hidden=!!networkRide||!!trainRide||!!busRide||!!urbanRide||!railWalk||!nearStationLift(railWalk,walking as StationWalkPose);
    trainAction.hidden=true;seatAction.hidden=true;busRideAction.hidden=true;
    if(networkRide){
      const r=networkRide.route,t=travelPose(r,traffic.time);text(element('walk-location'),r.name+' · '+(t.stop===undefined?(t.flightPhase??'En route'):r.stops[t.stop].name));
      const info=element('walk-product');info.hidden=false;text(info,`Next: ${r.stops[t.next].name} · ${Math.ceil(t.seconds)} s · ${Math.round(t.speed*3.6)} km/h`);
      text(element('walk-hint'),r.kind==='taxi'?'Taxi passenger · leave at the chosen stop':'Walk inside the vehicle or sit down · alight only at an open door');
      seatAction.hidden=r.kind==='taxi';text(seatAction,networkRide.cabin.seated?'Stand up':'Sit down');
      networkAction.hidden=false;networkAction.disabled=!travelExit(networkRide,traffic.time,walking as StationWalkPose);text(networkAction,'Leave '+r.kind);
      return;
    }
    if(urbanRide&&railWalk){
      const t=urbanRailPose(urbanRide.line,traffic.time),line=urbanRide.line;
      text(element('walk-location'),`${line.kind==='tram'?'Straßenbahn':'U-Bahn'} · ${t.stoppedAt===undefined?'Unterwegs':line.stops[t.stoppedAt].name}`);
      const label=element('walk-product');label.hidden=false;text(label,t.stoppedAt!==undefined?`Abfahrt in ${Math.ceil(t.departure)} s`:'Fahrt zur nächsten Station');
      text(element('walk-hint'),'Walk through the carriage or sit down · Leave at open doors');seatAction.hidden=false;text(seatAction,urbanRide.cabin?.seated?'Stand up':'Sit down');
      urbanAction.hidden=false;urbanAction.disabled=!urbanExitPose(railWalk,urbanRide,traffic.time,walking as StationWalkPose);text(urbanAction,'Leave '+line.kind);
      element<HTMLButtonElement>('enter-car').disabled=true;return;
    }
    const run=ridingBus();
    if(run){
      text(element('walk-location'),`Bus ${run.service.line} · ${run.service.target}`);
      const label=element('walk-product');label.hidden=false;text(label,`Next: ${run.service.next.name}`);
      text(element('walk-hint'),'Walk down the aisle or sit down · Leave at open doors');seatAction.hidden=false;text(seatAction,busCabin.seated?'Stand up':'Sit down');
      busRideAction.hidden=false;busRideAction.disabled=!busAlighting(run,walking as StationWalkPose);text(busRideAction,'Leave bus');
      element<HTMLButtonElement>('enter-car').disabled=true;return;
    }
    if(trainRide){
      const train=rideTrain(trainRide,traffic.time),station=trainRideStation(trainRide,traffic.time);
      const destination=train.direction===1?'Oststadt Hbf':'Weststadt Hbf';
      const exit=station&&trainExitPose(stationWalkWorld(station),trainRide,traffic.time);
      text(element('walk-location'),`${train.type} · Gleis ${train.track} · ${station?.name??'→ '+destination}`);
      const arrivals=element('walk-product');arrivals.hidden=false;text(arrivals,station?(train.doors>.95?'Doors open · You can alight':'Doors closing/opening'):`Travelling to ${destination}`);
      text(element('walk-hint'),trainRide.seated===false?'Walk through the train gangways · Car remains parked':'Look around or stand up · Car remains parked');
      seatAction.hidden=false;text(seatAction,trainRide.seated===false?'Sit down':'Stand up');
      trainAction.hidden=false;trainAction.disabled=!exit;text(trainAction,exit?'Leave train':'Wait for next stop');
      element<HTMLButtonElement>('enter-car').disabled=true;return;
    }
    if(freeWalking){
      const p=walking as StationWalkPose,district=cityAt(p.progress,p.x),hotel=district&&hotelLift(cityBoxes(district),p),lift=networkLift(p),board=travelBoarding(p,traffic.time);
      if(hotel){networkLiftButton.hidden=false;text(networkLiftButton,hotel.level===0?'Hotel lift · Ground floor':`Hotel lift · Floor ${hotel.level}`);}
      else if(lift){networkLiftButton.hidden=false;text(networkLiftButton,lift.destination.y<-.3?'Lift to connecting metro':'Lift to street');}
      if(board){networkAction.hidden=false;networkAction.disabled=board.route.kind==='airplane'&&airportPass?.region===travelRegion(p.progress)&&!airportPassReady(airportPass,travelRegion(p.progress));text(networkAction,networkAction.disabled?'Complete airport procedure':'Board '+board.route.name);}
      if(Math.abs(p.y)<.3){
        travelGuide.hidden=false;const key=`${Math.floor(p.x/45)}:${Math.floor(p.progress/45)}`;
        if(guideCell!==key){const previous=travelSelect.selectedOptions[0]?.dataset.key;guideCell=key;guideStops=closestTravelStops(p,8);
          travelSelect.replaceChildren(...guideStops.map((v,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=v.stop.name+' · '+v.route.name;o.dataset.key=v.route.id+v.stop.name;return o;}));
          const saved=Array.from(travelSelect.options).find(o=>o.dataset.key===previous);if(saved)travelSelect.value=saved.value;
        }
        const target=guideStops[Number(travelSelect.value)||0];
        if(target){const dx=target.stop.access.x-p.x,dp=target.stop.access.progress-p.progress,angle=Math.atan2(-dx,dp)-p.yaw,b=Math.atan2(Math.sin(angle),Math.cos(angle));
          const instruction=Math.abs(b)<.38?'straight ahead':Math.abs(b)>2.6?'behind you':b>0?'to your left':'to your right';
          const pose=travelPose(target.route,traffic.time);text(element('travel-direction'),`${Math.round(Math.hypot(dx,dp))} m · ${instruction}${pose.stop===target.route.stops.indexOf(target.stop)?' · Vehicle at stop':''}`);
        }
      }
    }
    if(railWalk){
      const pose=walking as StationWalkPose,station=railWalk.station;
      text(element('walk-location'),`${station.name} · ${Math.abs(pose.y)<.2&&(pose.x<station.left||pose.x>station.right||pose.progress>station.hallTo+12||pose.progress<station.accessFrom)?'City streets':stationWalkLabel(pose,station)}`);
      const arrivals=element('walk-product');arrivals.hidden=pose.y<-.3;
      const schedule=stationTrainArrivals(station,traffic.time);
      if(!arrivals.hidden)text(arrivals,schedule.map(a=>`Gleis ${a.track} · ${a.type} · ${a.destination} · ${a.seconds===0?'Ab '+a.departure+' s':'An '+a.seconds+' s'}`).join(' | '));
      const lift=urbanLiftNear(railWalk,pose);
      if(lift){urbanLift.hidden=false;text(urbanLift,lift.up?`Lift to ${lift.line.kind} platform`:'Lift to street');text(element('walk-location'),lift.line.stops[lift.index].name);}
      const urban=urbanBoarding(railWalk,pose,traffic.time);
      if(urban){urbanAction.hidden=false;urbanAction.disabled=false;text(urbanAction,`Board ${urban.line.kind}`);}
      const shop=stationShopNear(station,pose);if(shop){arrivals.hidden=false;text(arrivals,`${shop.name} · ${shop.items.join(' | ')}`);}
      const waitingBus=openBusNear(pose,allBusRuns());
      if(waitingBus){busRideAction.hidden=false;busRideAction.disabled=false;text(busRideAction,`Board bus ${waitingBus.service.line}`);}
      const door=nearbyTrainDoor(railWalk,pose,traffic.time);
      if(door){trainAction.hidden=false;trainAction.disabled=false;text(trainAction,`Board ${door.train.type} · Gleis ${door.train.track}`);}
      const carLevel=Math.max(0,Math.min(5,Math.round(-((carDoor as StationWalkPose|undefined)?.y??0)/3.8)));
      const hint=pose.y<-.3?'Follow the lift signs to the hall · or walk up the ramps':pose.y>8.3?'Transfer bridge · Follow the escalator to your track':pose.y>6?'Walk to the escalators · Board an open train door':'Follow the ramp to Gleis 6 · Lift to B1–B5';
      text(element('walk-hint'),`${hint} · Car ${carLevel?'B'+carLevel:'street'}, ${carDoor?Math.ceil(walkDistance(pose,carDoor))+' m (horizontal)':'not parked nearby'}`);
      element<HTMLButtonElement>('enter-car').disabled=!nearCar();return;
    }
    if(freeWalking){const locationId=stationAt(walking.progress,roadOffset(walking.x,walking.progress));const product=locationId!==undefined&&insideKiosk(locationId,walking)?nearbyProduct(locationId,walking):undefined;const waitingBus=openBusNear(walking as StationWalkPose,allBusRuns());if(waitingBus){busRideAction.hidden=false;busRideAction.disabled=false;text(busRideAction,'Board bus '+waitingBus.service.line);}text(element('walk-location'),locationId!==undefined&&insideKiosk(locationId,walking)?'Kiosk · Shop & Bistro':'Open world · On foot');element('walk-product').hidden=!product;if(product)text(element('walk-product'),`${product.name} · €${product.price.toFixed(2)}`);text(element('walk-hint'),carDoor?`Parked car ${Math.ceil(walkDistance(walking,carDoor))} m · WASD to walk`:'WASD to walk · drag to look around');element<HTMLButtonElement>('enter-car').disabled=!nearCar();return;}
    if(walkStation===undefined||!carDoor)return;
    const inside=insideKiosk(walkStation,walking), d=walkDistance(walking,carDoor), product=inside?nearbyProduct(walkStation,walking):undefined;
    text(element('walk-location'),inside?'Kiosk · Shop & Bistro':'Service area · On foot');
    const label=element('walk-product');label.hidden=!product;if(product)text(label,`${product.name} · €${product.price.toFixed(2)} · Browse only`);
    text(element('walk-hint'),inside?'Look toward products to see names and prices.':`Car ${Math.ceil(d)} m away · Drag the view to look around`);
    element<HTMLButtonElement>('enter-car').disabled=!nearCar();
  };
  const glassRenderer = new WindscreenRenderer(element<HTMLCanvasElement>('windscreen-effects'));
  const localRain = () => scene.rainSheltered||weather.climate==='snow'?0:weather.climate==='storm'?1:conditions.intensity;
  const drawGlass = () => { if(walking){element('windscreen-effects').hidden=true;return;} glassRenderer.render(glass, localRain() > 0, solar ? solar.daylight < .35 : weather.daylight === 'night', solar ? 1-solar.daylight : Number(weather.daylight === 'night')); };
  const wiperButton = element<HTMLButtonElement>('wipers');
  const showWipers = () => {
    text(wiperButton, `WIP ${WIPER_LABELS[glass.mode]}`);
    wiperButton.dataset.mode = glass.mode;
    wiperButton.setAttribute('aria-label', `Wipers: ${glass.mode}`);
  };
  showWipers();
  const equipment = new VehicleEquipment(), cruise = new CruiseControl();
  const pump = new RefuellingSession(), workshop = new WorkshopSession();
  const cruiseStatus = element('cruise-status'), cruiseMode = element('cruise-mode');
  const cruiseButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-cruise]')];
  // Reject assistance if the chassis points away from the local road heading.
  const aligned = () => {
    const surface=roadSurface(car.progress, roadOffset(car.body.translation().x, car.progress),car.body.translation().y);
    if(surface!=='motorway'&&surface!=='opposite')return false;
    const direction=surface==='opposite'?-1:1;
    const q = car.body.rotation(), slope = roadSlope(car.progress);
    const forwardX = -2 * (q.x * q.z + q.w * q.y), forwardZ = -(1 - 2 * (q.x * q.x + q.y * q.y));
    return direction*(forwardX * slope - forwardZ) / Math.hypot(1, slope) > .8 && -direction*car.body.linvel().z >= -.5;
  };
  let displayedCruise = '';
  const updateCruise = () => {
    const s = cruise.state, mode = s.mode === 'adaptive' ? 'ACC' : s.mode === 'limiter' ? 'LIM' : 'CC';
    const key = `${mode}/${s.target}/${s.active}/${s.holding}/${s.following}/${s.override}`;
    if (key === displayedCruise) return;
    displayedCruise = key;
    text(cruiseMode, mode);
    text(cruiseStatus, `${mode} ${s.target ?? '—'}${s.holding ? ' HOLD' : s.override ? ' GAS' : s.following ? ' GAP' : ''}`);
    cruiseStatus.classList.toggle('active', s.active);
    cruiseStatus.setAttribute('aria-label', `${s.mode}: ${s.active ? 'active' : 'standby'}, ${s.target === null ? 'no target' : s.target + ' kilometres per hour'}${s.holding ? ', holding' : ''}`);
    element('cruise-set').setAttribute('aria-pressed', String(s.active));
  };
  const cancelCruise = () => { cruise.cancel(); updateCruise(); };
  const equipmentButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-equipment]')];
  const leftLamp = element('signal-left-lamp'), rightLamp = element('signal-right-lamp'), beamLamp = element('beam-lamp');
  const equipmentStatus = element('equipment-status');
  const offset = () => roadOffset(car.body.translation().x, car.progress);
  const routeLabel = element('route-label');
  const offences = new OffenceLog(), offenceEntries = element('offence-entries');
  const roadLimit = element('road-limit');
  const navigation = new NavigationPanel(element<HTMLDetailsElement>('navigation-panel'),morePanel);
  const drivingSample = (): DrivingSample => ({progress:car.progress,offset:offset(),speed:car.telemetry.speed,time:traffic.time,height:car.body.translation().y});
  let displayedOffences = 0;
  const updateOffences = () => {
    if(displayedOffences===offences.total)return;
    displayedOffences=offences.total;text(element('offence-count'),String(offences.total));
    offenceEntries.replaceChildren(...offences.recent.map(event=>{
      const row=document.createElement('div');
      row.textContent=`${event.kind==='speeding'?`Speed camera: ${Math.round(event.speed)} / ${event.limit} km/h`:'Red-light violation'} · km ${(event.progress/1000).toFixed(2)}`;
      return row;
    }));
  };
  const garagePanel=element<HTMLDetailsElement>('garage-panel'), markParking=element<HTMLButtonElement>('mark-parking');
  let parkingMarker:GarageBay|undefined;
  const currentBay=()=>{
    if(bus)return undefined;
    const p=car.body.translation(),q=car.body.rotation(),op=car.telemetry.operation;
    const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
    const v=car.body.linvel();
    return playerGarageBay({x:p.x,progress:car.progress,y:p.y},yaw,Math.hypot(v.x,v.y,v.z),op.selector==='P'||op.parkingBrake,traffic.garage);
  };
  const parkingDescription=(bay:GarageBay)=>{
    const at=garageAt(bay.progress,bay.x,bay.y+.65),r=ruralAt(bay.progress);
    const name=at&&r?destinationNames(r)[at.garage.scenic?'hamlet':'village']:'Village';
    return `${name} · B${bay.level} ${GARAGE_COLOR_NAMES[bay.level-1]} · Bay ${bay.number} · km ${(bay.progress/1000).toFixed(2)}`;
  };
  markParking.addEventListener('click',()=>{const bay=currentBay();if(bay){parkingMarker=bay;text(element('parking-marker'),parkingDescription(bay));}});
  element('clear-parking-marker').addEventListener('click',()=>{parkingMarker=undefined;text(element('parking-marker'),'No marked parking spot.');});
  const updateRoute = () => {
    const progress = car.progress, lateral = offset(), height=car.body.translation().y;
    const surface=roadSurface(progress,lateral,height);
    const garage=garageAt(progress,car.body.translation().x,height);
    const stationGarage=cityStationGarageAt(progress,car.body.translation().x,height);
    const station=cityStationAt(progress,car.body.translation().x,6);
    const garageExit=garageExitAt(progress,car.body.translation().x,height);
    const bore=tunnelBore(progress,lateral,height),tunnel=bore?tunnelAt(progress):undefined;
    const parked=garage?currentBay():undefined;
    garagePanel.hidden=!garage&&!stationGarage&&!parkingMarker;
    markParking.disabled=!parked;
    if(garage){
      const level=garage.level, label=level===0?'Entrance ramp':`B${level} · ${GARAGE_COLOR_NAMES[level-1]}`;
      text(element('garage-status'),`${label}${garage.ramp?' · Ramp':` · ${traffic.garage.freeBays(garage.garage,level)}/18 available`}${parked?` · Parked in bay ${parked.number}`:''}`);
      if(warning.hidden)showWarning(car.telemetry.speed>15?'LIMIT 10 · Underground parking':parked?`PARKED B${level} · Bay ${parked.number}`:`${level?`GARAGE B${level}`:'GARAGE ENTRY'} · ${label}`);
    }else if(stationGarage){
      const label=stationGarage.ramp?(stationGarage.foot?'Station ramp':'Access ramp'):`B${stationGarage.level}`;
      text(element('garage-status'),`${stationGarage.station.name} · ${label}`);
      if(warning.hidden)showWarning(`${stationGarage.station.name.toUpperCase()} · ${stationGarage.ramp?'ACCESS':'GARAGE'} B${stationGarage.level}`);
    }else text(element('garage-status'),'Not in an underground car park.');
    const limit = speedLimitAt(progress,lateral,height);
    text(roadLimit,limit===null?'Speed limit: —':`Speed limit: ${limit} km/h`);
    updateOffences();
    navigation.update(progress,lateral,height);
    const bay = isForecourt(progress, lateral) && fuelBayAt(progress, car.body.translation().x);
    const availability = (lateral<OPPOSITE_CENTER?traffic.oppositeStations:traffic.stations).availability(progress);
    const stationStatus = element('station-status');
    stationStatus.hidden = !availability || surface !== 'service';
    if (availability) text(stationStatus, `Fuel bays: ${availability.free}/${availability.total} free${availability.waiting ? ' · car waiting' : ''} · Car parking ${availability.parkingFree}/6 · Trucks ${availability.truckFree}/2 · Workshop ${availability.repairFree}/2`);
    const repairBay = isForecourt(progress, lateral) && repairBayAt(progress, car.body.translation().x);
    text(routeLabel, garageExit&&!garageExit.surface?'B5 EXIT':tunnel ? 'TUNNEL' : garage ? (garage.level?`B${garage.level}`:'GARAGE') : stationGarage ? `HBF B${stationGarage.level}` : repairBay ? 'REPAIR' : bay ? 'PUMP' : isForecourt(progress, lateral) ? 'STATION' : station ? 'HBF' : surface === 'service' ? 'SERVICE' : surface==='rural' ? 'LANDSTR.' : surface==='interchange' ? (cityParkingAt(progress,car.body.translation().x,height)?'CITY PARK':cityFlyoverAt(progress,car.body.translation().x,height)?'CITY BRIDGE':cityRoad(progress,car.body.translation().x)?'CITY':'JUNCTION') : surface==='opposite' ? 'AUTOBAHN' : 'TRIP');
    if (repairBay && (warning.hidden || car.telemetry.condition.disabled && !car.telemetry.fuel.empty && car.collisionTime <= 0)) {
      const status = car.workshopAccess.status;
      const hint = status === 'occupied' ? 'WORKSHOP BUSY · Choose another bay or wait' : status === 'ready' ? 'REPAIR · Pause for service' : status === 'park' ? 'REPAIR · Select P or apply parking brake' : status === 'engine' ? 'REPAIR · Switch off engine' : status === 'align' ? 'REPAIR · Align car with bay' : status === 'moving' ? 'REPAIR · Stop car' : '';
      if (hint) showWarning(hint);
    }
    if (bay && (warning.hidden || car.telemetry.fuel.empty && !car.telemetry.condition.disabled && car.collisionTime <= 0)) {
      const status = car.pumpAccess.status;
      const hint = status === 'occupied' ? 'PUMP BUSY · Choose another bay or wait' : status === 'ready' ? 'PUMP · Pause to refuel' : status === 'park' ? 'PUMP · Select P or apply parking brake' : status === 'engine' ? 'PUMP · Switch off engine' : status === 'align' ? 'PUMP · Align car with bay' : status === 'moving' ? 'PUMP · Stop car' : '';
      if (hint) showWarning(hint);
    }
    if (availability && !bay && !repairBay && warning.hidden && surface==='service') showWarning(availability.free ? `PUMPS ${availability.free}/${availability.total} · Free fuel bays` : 'PUMPS BUSY · Wait for a free bay');
    const rural = surface==='rural' ? ruralAt(progress) : undefined;
    if(rural && !onScenicRoad(progress,lateral,rural) && warning.hidden){
      const light=rural.signal;
      const direction=car.body.linvel().z>1? -1:1;
      const distance=light===undefined?Infinity:direction*(light-progress)-8;
      const advisory=ruralTrafficWarning(progress,lateral,direction,rural,traffic.rural.vehicles);
      const sideRoad=villageSideStreet(progress,rural)&&Math.abs(lateral-ruralCenter(progress,rural))>6;
      if(sideRoad){
        if(light!==undefined&&ruralSignalStops(villageSideSignalPhase(traffic.time,rural.id)))showWarning('RED LIGHT · Side street');
        else if(light===undefined)showWarning('YIELD · Give way to main road traffic');
        else if(car.telemetry.speed>35)showWarning('LIMIT 30 · Side street');
      }
      else if(traffic.village.blockedRoute===rural.id&&Math.abs(progress-rural.village)<90)showWarning('CROSS TRAFFIC · Junction occupied');
      else if(distance>=-3&&distance<90&&ruralSignalStops(ruralSignalPhase(traffic.time,rural.id)))showWarning(`RED LIGHT · ${Math.max(0,Math.ceil(distance))} m · Stop at the line`);
      else if(advisory?.startsWith('ONCOMING'))showWarning(advisory);
      else if(limit!==null&&car.telemetry.speed>limit+5)showWarning(`LIMIT ${limit} · Slow down on Landstraße`);
      else if(rural.roundabout!==undefined&&Math.abs(progress-rural.roundabout)<65)showWarning('ROUNDABOUT · Keep right · 30 km/h');
      else if(advisory)showWarning(advisory);
    }
    const incident = surface === 'motorway' ? traffic.incidentAhead(progress) : undefined;
    if (incident && warning.hidden) {
      const lane = ['right', 'middle', 'left'][incident.lane];
      showWarning(`${incident.queued ? 'QUEUE' : 'BREAKDOWN'} · ${Math.ceil(incident.distance)} m to obstruction · ${lane} lane blocked · Slow down`);
    }
    const latest=offences.recent[0];
    if(latest&&traffic.time-latest.time<4&&(warning.hidden||warning.textContent?.startsWith('LIMIT ')))showWarning(latest.kind==='speeding'?`SPEED CAMERA · ${Math.round(latest.speed)} km/h in ${latest.limit} zone`:'RED LIGHT VIOLATION · Recorded');
    if(warning.hidden&&limit!==null&&car.telemetry.speed>limit+5)showWarning(`LIMIT ${limit} · Slow down`);
    if(warning.hidden&&tunnel&&equipment.state.beam==='off')showWarning('TUNNEL · Switch on low beams');
  };
  let displayedEquipment = '';
  const updateEquipment = () => {
    const state = equipment.state;
    const key = `${state.signal}/${state.beam}/${state.leftOn}/${state.rightOn}`;
    if (key === displayedEquipment) return;
    displayedEquipment = key;
    for (const button of equipmentButtons) button.setAttribute('aria-pressed', String(button.dataset.equipment === state.signal || button.dataset.equipment === state.beam));
    leftLamp.classList.toggle('lit', state.leftOn); rightLamp.classList.toggle('lit', state.rightOn);
    element('quick-left').classList.toggle('lit', state.leftOn); element('quick-right').classList.toggle('lit', state.rightOn);
    beamLamp.classList.toggle('lit', state.beam === 'low'); beamLamp.classList.toggle('high', state.beam === 'high');
    const label = `Indicators: ${state.signal}; headlights: ${state.beam}`;
    if (equipmentStatus.getAttribute('aria-label') !== label) equipmentStatus.setAttribute('aria-label', label);
    scene.setHeadlights(state.beam);
  };
  let paused = true, started = false, graphicsLost = false, last: number | undefined, accumulator = 0, hudTime = 0;
  let operationEpoch = 0; // invalidate pending selector gestures across interruptions
  const sensitivity = element<HTMLSelectElement>('sensitivity'), quality = element<HTMLSelectElement>('quality');
  const mirrorQuality = element<HTMLSelectElement>('mirror-quality');
  const showFps = element<HTMLInputElement>('show-fps');
  const mute = element<HTMLInputElement>('audio-muted');
  const audioStatus = element('audio-status');
  const updateAudioStatus = () => text(audioStatus, audioSettings.muted ? 'Sound muted.' : audio.state === 'unavailable' ? 'Sound unavailable in this browser. You can still drive.' : 'Sound starts when you start or resume driving.');
  mute.checked = audioSettings.muted;
  mute.addEventListener('change', () => { audioSettings.muted = mute.checked; audio.setSettings(audioSettings); saveAudio(); updateAudioStatus(); });
  const music = element<HTMLSelectElement>('audio-music');
  music.value = audioSettings.music;
  music.addEventListener('change', () => { audioSettings.music = parseMusicTrack(music.value); audio.setSettings(audioSettings); saveAudio(); });
  for (const name of ['master', 'engine', 'traffic', 'effects', 'musicVolume'] as const satisfies readonly (keyof AudioSettings)[]) {
    const id = name === 'musicVolume' ? 'music-volume' : name;
    const slider = element<HTMLInputElement>(`audio-${id}`), output = element(`audio-${id}-value`);
    slider.value = String(Math.round(audioSettings[name] * 100)); text(output, `${slider.value}%`);
    slider.addEventListener('input', () => { audioSettings[name] = Number(slider.value) / 100; text(output, `${slider.value}%`); audio.setSettings(audioSettings); saveAudio(); });
  }
  updateAudioStatus();
  const touch = element<HTMLButtonElement>('touch-mode'), tilt = element<HTMLButtonElement>('tilt-mode');
  const calibrate = element<HTMLButtonElement>('calibrate'), tiltStatus = element('tilt-status');
  const wheel = element('wheel');
  let tiltPending = false, tiltMessage = '';
  const updateTiltUI = () => {
    const active = input.tilt.active, ready = input.tilt.ready;
    touch.setAttribute('aria-pressed', String(!active)); tilt.setAttribute('aria-pressed', String(active));
    tilt.disabled = tiltPending; calibrate.disabled = !ready;
    wheel.setAttribute('aria-label', active ? 'Steering wheel. Tilt phone or drag on or above the wheel to steer.' : 'Steering wheel. Drag on or above the wheel to steer.');
    tiltNotice.hidden = paused || !active || ready;
    text(tiltStatus, tiltPending ? 'Requesting motion access…' : tiltMessage || (active ? ready ? 'Tilt ready. Hold the phone comfortably and centre before driving.' : 'Waiting for motion data. Hold the phone upright; touch steering remains available.' : 'Touch steering works on all supported devices.'));
  };
  touch.addEventListener('click', () => { input.tilt.disable(); tiltMessage = ''; input.clear(); updateTiltUI(); });
  tilt.addEventListener('click', async () => {
    if (tiltPending || input.tilt.active) return;
    tiltPending = true; tiltMessage = ''; updateTiltUI();
    const result = await input.tilt.enable();
    tiltPending = false; tiltMessage = result ?? ''; updateTiltUI();
  });
  calibrate.addEventListener('click', () => { if (input.tilt.calibrate()) tiltMessage = 'Tilt centred.'; updateTiltUI(); });
  new FullscreenControl(element('game'), element<HTMLButtonElement>('fullscreen'), element('fullscreen-status'));
  const updatePerformance = () => {
    fps.hidden = !settings.showFps;
    const measured = scene.performance.fps;
    text(fps, `${measured === null ? '—' : Math.round(measured)} FPS · ${Math.round(scene.performance.scale * 100)}% scale · ${scene.trafficCount} vehicles`);
  };
  sensitivity.value = settings.sensitivity; input.sensitivity = settings.sensitivity;
  quality.value = settings.quality; scene.setQuality(settings.quality);
  mirrorQuality.value = settings.mirrorQuality; scene.setMirrorQuality(settings.mirrorQuality);
  showFps.checked = settings.showFps;
  const daylight = element<HTMLSelectElement>('daylight'), precipitation = element<HTMLSelectElement>('precipitation');
  const climate=element<HTMLSelectElement>('climate'),season=element<HTMLSelectElement>('season');
  const weatherStatus = element('weather-status');
  const clockTime = element<HTMLInputElement>('clock-time'), clockRate = element<HTMLSelectElement>('clock-rate');
  const updateWeatherStatus = () => {
    const phase = solar?.phase ?? (weather.daylight === 'night' ? 'Darkness' : 'Daylight');
    const prefix = clock.automatic ? `${clockText(clock.minute)} · ${phase}` : phase;
    text(weatherStatus, `${prefix} · ${weather.climate==='snow'?'Snow · low grip':weather.climate==='fog'?'Fog · limited visibility':weather.climate==='storm'?'Thunderstorm · wet road':weather.precipitation === 'auto' || weather.precipitation === 'heavy' ? weatherDescription(conditions) : weather.precipitation === 'rain' ? 'Rain · wet road' : 'Clear · dry road'}`);
    weatherStatus.dataset.rainIntensity = conditions.intensity.toFixed(4);
    weatherStatus.dataset.roadWetness = conditions.wetness.toFixed(4);
    weatherStatus.hidden = !clock.automatic && weather.daylight === 'day' && weather.precipitation === 'clear'&&!weather.climate&&!weather.season;
  };
  const showWeather = () => {
    daylight.value = clock.automatic ? 'cycle' : weather.daylight; precipitation.value = weather.precipitation;climate.value=weather.climate??'normal';season.value=weather.season??'summer';
    element('clock-time-setting').hidden = element('clock-rate-setting').hidden = !clock.automatic;
    clockTime.value = clockText(clock.minute); clockRate.value = String(clock.rate);
    updateWeatherStatus();
    text(element('weather-help'), weather.precipitation === 'auto' ? 'Automatic weather changes during active driving. Rain intensity and road grip change gradually; wet roads stay slippery after rain ends.' : weather.precipitation === 'heavy' ? 'Heavy rain: poor visibility, reduced grip and occasional traffic skids. Increase following distance and use wipers.' : weather.precipitation === 'rain' ? 'Wet roads: reduced grip and longer braking distance. Use headlights, More → Quick → wipers, and slow down.' : clock.automatic ? 'Time advances only while driving. Use headlights at dusk and after dark.' : weather.daylight === 'night' ? 'Switch on low or high beams in More → Lights for better visibility.' : 'Clear conditions with normal grip.');
  };
  let clockVisualElapsed = 0;
  const refreshClock = (refreshMirrors = false) => {
    scene.busMinute=clock.automatic?clock.minute:weather.daylight==='night'?0:720+traffic.time/60;
    solar = clock.automatic ? solarState(clock.minute) : undefined;
    scene.setWeather(weather, solar, refreshMirrors, conditions);
    updateWeatherStatus(); clockVisualElapsed = 0;
  };
  const changeWeather = () => {
    clock.automatic = daylight.value === 'cycle';
    const selectedTime = parseClockTime(clockTime.value);
    if (selectedTime !== undefined && clockTime.value !== clockText(clock.minute)) clock.minute = selectedTime;
    clock.rate = clockRate.value === '30' ? 30 : clockRate.value === '120' ? 120 : 60;
    const previousMode = weather.precipitation;
    weather = parseWeather(JSON.stringify({ daylight: clock.automatic ? weather.daylight : daylight.value, precipitation: precipitation.value,climate:climate.value,season:season.value }));
    if (previousMode !== weather.precipitation) selectPrecipitation(conditions, weather.precipitation);
    car.setWeather(weather, conditions); refreshClock(true); showWeather();
    saveWeather();
    saveClock();
    if (weather.precipitation === 'clear') glass.clearDrops();
    if (!graphicsLost) { scene.render(car, true); drawGlass(); }
  };
  showWeather();
  daylight.addEventListener('change', changeWeather); precipitation.addEventListener('change', changeWeather);climate.addEventListener('change',changeWeather);season.addEventListener('change',changeWeather);
  clockTime.addEventListener('change', changeWeather); clockRate.addEventListener('change', changeWeather);
  sensitivity.addEventListener('change', () => { settings.sensitivity = sensitivity.value as Sensitivity; input.sensitivity = settings.sensitivity; saveSettings(); });
  quality.addEventListener('change', () => { settings.quality = quality.value as Quality; scene.setQuality(settings.quality); if (!graphicsLost) scene.render(car); updatePerformance(); saveSettings(); });
  mirrorQuality.addEventListener('change', () => { settings.mirrorQuality = mirrorQuality.value as MirrorQuality; scene.setMirrorQuality(settings.mirrorQuality); if (!graphicsLost) scene.render(car); saveSettings(); });
  showFps.addEventListener('change', () => { settings.showFps = showFps.checked; updatePerformance(); saveSettings(); });
  // Only offer emergency fuel after the car has come to rest. Do not stop a moving
  // vehicle automatically: the driver can still steer, coast and brake with an empty tank.
  const stopped = () => car.telemetry.speed < 1;
  // An empty car already aligned at a pump may still select Park before
  // opening the pause menu. Elsewhere, preserve automatic roadside assistance.
  const stranded = () => stopped() && ((car.telemetry.condition.disabled && !['park', 'moving'].includes(car.workshopAccess.status)) ||
    (car.telemetry.fuel.empty && !['park', 'moving'].includes(car.pumpAccess.status)));
  const pumpPanel = element('pump-panel'), pumpControls = element('pump-controls');
  const pumpAmount = element<HTMLSelectElement>('pump-amount'), pumpStart = element<HTMLButtonElement>('pump-start'), pumpStop = element<HTMLButtonElement>('pump-stop');
  const pumpProgress = element<HTMLProgressElement>('pump-progress');
  const pumpMessages: Record<PumpStatus, string> = {
    away: 'Drive into a marked yellow fuel bay.', occupied: 'This pump is occupied. Resume and wait or choose another bay.', align: 'Align your car lengthwise within the marked bay.',
    moving: 'Bring the car to a complete stop.', park: 'Resume, open More → Drive, select P or engage the parking brake, then pause again.',
    engine: 'Resume and switch off the engine in P or N with the brake held.', full: 'Your tank is full.', ready: 'Choose an amount or fill your tank.'
  };
  const pumping = () => pump.state.phase === 'pumping';
  const updatePump = () => {
    const access = car.pumpAccess, state = pump.state;
    pumpPanel.hidden = !paused || graphicsLost || !access.bay;
    pumpControls.hidden = access.status !== 'ready' && state.phase === 'idle';
    const message = state.phase === 'pumping' ? 'Delivering petrol…' : state.phase === 'complete' ? 'Refuelling complete. Start the engine when ready.' : state.phase === 'stopped' ? 'Delivery stopped. The delivered fuel is yours.' : pumpMessages[access.status];
    text(element('pump-message'), message);
    text(element('pump-delivered'), state.delivered.toFixed(2)); text(element('pump-tank'), car.telemetry.fuel.litres.toFixed(1));
    pumpProgress.value = state.requested > 0 ? Math.min(1, state.delivered / state.requested) : 0;
    pumpAmount.disabled = servicing() || access.status !== 'ready';
    pumpStart.disabled = servicing() || access.status !== 'ready'; pumpStop.disabled = !pumping();
  };
  const stopPump = () => { if (pumping()) { pump.stop(); audio.pause(); } };

  const workshopPanel = element('workshop-panel');
  const workshopStart = element<HTMLButtonElement>('workshop-start'), workshopStop = element<HTMLButtonElement>('workshop-stop');
  const workshopProgress = element<HTMLProgressElement>('workshop-progress');
  const workshopMessages: Record<WorkshopStatus, string> = {
    away: 'Drive into a marked blue workshop bay.', occupied: 'This workshop bay is occupied. Resume and choose another bay or wait.', align: 'Align the car lengthwise within the bay.', moving: 'Bring the car to a complete stop.',
    park: 'Resume, open More → Drive, select P or engage the parking brake, then pause again.', engine: 'Resume and switch off the engine in P or N with the brake held.',
    serviced: 'No repair or cooling required.', ready: 'Inspection complete. Start a full service.'
  };
  const repairing = () => workshop.state.phase === 'repairing';
  const servicing = () => pumping() || repairing();
  const stopWorkshop = () => { if (repairing()) { workshop.stop(); audio.pause(); } };
  const stopService = () => { stopPump(); stopWorkshop(); };
  const updateWorkshop = () => {
    const access = car.workshopAccess, state = workshop.state, c = car.telemetry.condition;
    workshopPanel.hidden = !paused || graphicsLost || !access.bay;
    text(element('workshop-message'), state.phase === 'repairing' ? 'Repairing and cooling the engine…' : state.phase === 'complete' ? 'Service complete. Start the engine when ready.' : state.phase === 'stopped' ? 'Repair stopped. Completed work is retained.' : workshopMessages[access.status]);
    text(element('workshop-health'), `${c.health.toFixed(1)}%`);
    text(element('workshop-temperature'), `${c.temperature.toFixed(1)}°C`);
    text(element('workshop-power'), `${Math.round(c.powerFactor * 100)}%`);
    text(element('workshop-grip'), `${Math.round(c.gripFactor * 100)}%`);
    text(element('workshop-inspection'), `${c.disabled ? 'Engine disabled. ' : ''}${c.health < 100 ? 'Damage detected. ' : 'Body condition OK. '}${c.temperature > 85 ? 'Cooling required.' : 'Coolant normal.'}`);
    workshopProgress.value = state.duration > 0 ? Math.min(1, state.elapsed / state.duration) : 0;
    workshopStart.disabled = servicing() || access.status !== 'ready'; workshopStop.disabled = !repairing();
  };
  const updateAssistance = () => {
    const available = paused && stopped() && !graphicsLost;
    assistance.hidden = !(available && car.telemetry.fuel.empty && car.pumpAccess.status !== 'ready');
    repair.hidden = !(available && car.telemetry.condition.repairAvailable && car.workshopAccess.status !== 'ready');
    assistance.disabled = repair.disabled = servicing();
    start.disabled = graphicsLost || stranded() || servicing();
    updatePump(); updateWorkshop();
  };
  const pause = (reason = 'Your car is waiting. Resume whenever you are ready.') => {
    saveButton.hidden=!started;continueButton.hidden=started||!readSaved();
    if (!started) return;
    if(walking){paused=true;walkingInput.enabled=false;walkingInput.clear();walkUI.inert=true;walkPaused.hidden=false;audio.pause();last=undefined;accumulator=0;saveClock();saveWeather();return;}
    if (paused) { stopService(); updateAssistance(); return; }
    pump.reset(); workshop.reset();
    setMore(false); cockpit.inert = true;
    paused = true; if (clock.automatic || weather.precipitation === 'auto') { if (!graphicsLost) refreshClock(); showWeather(); saveClock(); saveWeather(); } cancelCruise(); operationEpoch++; audio.pause(); updateAudioStatus(); input.enabled = false; input.clear(); input.tilt.invalidate(); accumulator = 0; last = undefined;
    scene.performance.reset(); updateHUD(car.telemetry, car.collisionTime > 0); updatePerformance(); updateTiltUI();
    title.textContent = 'Pit stop.'; menuText.textContent = reason;
    start.textContent = 'Resume drive'; element('reset').hidden = false; overlay.hidden = false; overlay.scrollTop = 0;
    if (car.workshopAccess.bay) { title.textContent = 'Repair workshop.'; menuText.textContent = 'Park inside a blue repair bay and switch off the engine for a full service.'; }
    else if (car.pumpAccess.bay) { title.textContent = 'Petrol station.'; menuText.textContent = 'Refuel at a marked pump bay, then continue your journey.'; }
    else if (stranded()) { title.textContent = 'Roadside assistance.'; menuText.textContent = 'Your car is stopped. Request fuel or an emergency repair as needed, then resume.'; }
    updateAssistance();
    if (!document.hidden && document.hasFocus()) (car.workshopAccess.status === 'ready' ? workshopStart : car.pumpAccess.status === 'ready' ? pumpStart : assistance.hidden ? (repair.hidden ? start : repair) : assistance).focus({ preventScroll: true });
  };
  const restoreGame=()=>{
    if(started||graphicsLost||document.hidden)return;
    const v=readSaved();if(!v)return;
    car.dispose();const c=v.car;car=new Car(c.fuel,c.kind,c,c.doubleDecker,c.articulated);car.relocate(c.x,c.progress,c.y,c.yaw);car.restoreCondition(c.health,c.temperature,c.distance);
    // A reloaded vehicle is stationary. Never resume in a powered gear.
    car.selectGear('P',0);
    // Older saves did not record ignition. A saved door means the player got
    // out with the ignition off, as required by the normal exit interlock.
    if(!(c.engineRunning??!v.parkedDoor)&&car.telemetry.operation.running)car.toggleIgnition(1);
    if(c.parkingBrake===true)car.toggleParkingBrake(1);
    car.setPumpOccupancy(bay=>traffic.stations.occupied(bay)||traffic.oppositeStations.occupied(bay));car.setWeather(weather,conditions);
    traffic.restoreTime(v.time);journeyDestination=v.destination;airportPass=v.airport;receipt=v.receipt??'';tripCount=v.tripCount;vehicleChoice=v.vehicleChoice??'car';
    if(c.kind==='bus'){
      const choice=vehicleChoice;
      bus=choice==='bus'?new BusService(v.busProgress?.region):new CityBusService(v.busProgress?.region??travelRegion(c.progress),choice.endsWith('302')||choice.endsWith('402')?-1:1,choice.startsWith('suburban-')?choice.slice(-3):undefined,'city-player',0,c.articulated?115:c.doubleDecker?100:75,choice.startsWith('suburban-'));
      if(v.busProgress)bus.resumeProgress(v.busProgress);
      scene.busService=bus;cockpit.classList.add('bus-mode');busDoors.hidden=false;element('bus-summary').hidden=false;element('bus-info').hidden=false;updateBus();
    }
    if(v.taxi){const choices=taxiDestinations(v.taxi.pickup),index=choices.findIndex(o=>o.name===v.taxi!.target);
      taxiRequest=requestTaxi(v.taxi.pickup,index,v.taxi.requested);if(taxiRequest?.request)taxiRequest.request.depart=v.taxi.depart;scene.requestedTaxi=taxiRequest;}
    if(v.ferry){carFerry=travelRoutesNear(c.progress).find(r=>r.id===v.ferry!.id&&r.kind==='ferry');ferryFrom=v.ferry.from;ferryAlong=v.ferry.along??4;
      if(carFerry){if(v.ferry.phase!==undefined)carFerry.phase=v.ferry.phase;deckState={...(v.ferry.deck??{...initialDeckState(),along:ferryAlong}),speed:0};ferryTransfer=v.ferry.transfer;}}
    if(v.mode!=='car'&&v.walk){
      freeWalking=true;walking=v.walk;carDoor=v.parkedDoor;
      if(v.mode==='network'){const r=taxiRequest?.id===v.routeId?taxiRequest:travelRoutesNear(v.walk.progress).find(r=>r.id===v.routeId);
        if(r){if(v.routePhase!==undefined)r.phase=v.routePhase;networkRide=createTravelRide(r);if(v.cab)networkRide.cabin={along:v.cab.along,across:v.cab.side,seated:v.cab.seated};scene.travelRide=r;walking=travelRideView(networkRide,traffic.time,v.walk);}
      }
      if(v.mode==='rail'&&v.networkDriver){const r=travelRoutesNear(v.walk.progress).find(r=>r.id===v.networkDriver!.id);
        if(r){const d=new TravelDriver(r);if(d.restore(v.networkDriver)){networkDriver=d;scene.travelDriver=d;walking=d.camera(v.walk);walkUI.classList.add('rail-driving');}}}
      if(v.mode==='rail'&&v.railOperator){const saved=v.railOperator;const region=travelRegion(v.walk.progress);const lines=[];
        for(const id of [region-1,region,region+1]){for(let track=1;track<=6;track++)lines.push(mainRailLine(id,track));
          for(const side of [-1,1] as const)for(const kind of ['tram','metro'] as const)lines.push(urbanRailLine(city(id,side),kind));}
        const line=lines.find(l=>l.id===saved.id);if(line){const d=new RailOperator(line);if(d.restore(saved)){railOperator=d;scene.railOperator=d;walking=d.camera(v.walk);walkUI.classList.add('rail-driving');}}}
      if(v.train){trainRide=v.train;walking=trainRidePose(trainRide,traffic.time,v.walk);railWalk=stationWalkWorld(cityStation(city(trainRide.cityId,trainRide.platformSide===1?1:-1)));}
      if(v.urban){for(const id of [travelRegion(v.walk.progress)-1,travelRegion(v.walk.progress),travelRegion(v.walk.progress)+1])for(const side of [-1,1] as const)for(const kind of ['tram','metro'] as const){const line=urbanRailLine(city(id,side),kind);if(line.id===v.urban.id){urbanRide={line,cabin:v.urban.cabin};walking=walkInsideUrban(urbanRide,traffic.time,v.walk,0,0,0);}}}
      if(!networkRide&&!trainRide&&!urbanRide&&!networkDriver&&!railOperator){
        const hit=freeWorld.at(v.walk,[],.35);if(hit)walking=hit;else{const nearest=closestTravelStops(v.walk,1)[0]?.stop.access;const safe=nearest&&freeWorld.at({...v.walk,...nearest},[],.4);const station=cityStation(city(travelRegion(v.walk.progress),v.walk.x<0?-1:1));walking=safe??{x:station.right-5,progress:station.hallTo+9,y:0,yaw:0,pitch:0};}
      }
      railWalk=railWalk??freeWorld.station(walking);scene.walking=walking;cockpit.hidden=true;cockpit.inert=true;mirrorGroup.hidden=true;walkUI.hidden=false;walkUI.inert=false;walkingInput.enabled=true;input.enabled=false;
    }else{cockpit.inert=false;input.clear();input.enabled=true;}
    started=true;paused=false;overlay.hidden=true;element('vehicle-choice').hidden=true;continueButton.hidden=true;
    audio.start(!walking);last=undefined;accumulator=0;updateGps();updateFerry();if(walking){updateWalkUI();updateJourneyActions();}else updateHUD(car.telemetry);scene.render(car,true);
  };
  continueButton.addEventListener('click',restoreGame);
  const resume = () => {
    if(walking){if(graphicsLost||document.hidden)return;if(freeWalking||railWalk||railOperator)audio.start(false);paused=false;walkPaused.hidden=true;walkUI.inert=false;walkingInput.clear();walkingInput.enabled=true;last=undefined;accumulator=0;return;}
    if (graphicsLost || document.hidden || stranded() || servicing()) return;
    pump.reset(); workshop.reset(); pumpPanel.hidden = workshopPanel.hidden = true;
    if(!started){
      const choice=element<HTMLSelectElement>('vehicle-kind').value;vehicleChoice=choice;
      if(choice.startsWith('walk-')){
        const id=choice==='walk-north'?1:choice==='walk-south'?-1:0,s=cityStation(city(id,choice.endsWith('west')?-1:1));
        let startPose:StationWalkPose={x:s.right-5,progress:s.hallTo+9,y:0,yaw:Math.PI,pitch:0};
        const special=choice==='walk-airport'?travelRoutes(0).find(r=>r.kind==='airplane')?.stops[0]:choice==='walk-harbour'?travelRoutes(0).find(r=>r.kind==='ferry')?.stops[0]:choice==='walk-regional'?regionalStop(0):undefined;
        if(special)startPose={...startPose,...special.access,yaw:0};
        if(choice==='walk-airport-terminal'){const a=airportFacilities(0)[0];startPose={...startPose,x:a.x,progress:a.progress-3,yaw:0};}
        freeWalking=true;walking=freeWorld.at(startPose)??startPose;railWalk=freeWorld.station(walking);scene.walking=walking;
        started=true;paused=false;overlay.hidden=true;cockpit.hidden=true;cockpit.inert=true;mirrorGroup.hidden=true;walkUI.hidden=false;walkUI.inert=false;walkingInput.enabled=true;input.enabled=false;
        audio.start(false);last=undefined;accumulator=0;updateWalkUI();scene.render(car,true);return;
      }
      if(choice.startsWith('drive-')){
        const route=travelRoutes(0).find(r=>r.kind===choice.slice(6)&&r.id.endsWith(':1'));
        if(!route)return;
        networkDriver=new TravelDriver(route);scene.travelDriver=networkDriver;walking=networkDriver.camera({yaw:networkDriver.pose.yaw,pitch:0});scene.walking=walking;
        freeWalking=true;started=true;paused=false;overlay.hidden=true;cockpit.hidden=true;cockpit.inert=true;mirrorGroup.hidden=true;walkUI.hidden=false;walkUI.inert=false;walkingInput.enabled=true;input.enabled=false;walkUI.classList.add('rail-driving');
        audio.start(false);last=undefined;accumulator=0;updateWalkUI();scene.render(car,true);return;
      }
      if(choice.startsWith('rail-')||choice.startsWith('tram-')||choice.startsWith('metro-')){
        const line=choice.startsWith('rail-')?mainRailLine(0,Number(choice.slice(5))):urbanRailLine(city(0,choice.endsWith('east')?1:-1),choice.startsWith('tram-')?'tram':'metro');
        railOperator=new RailOperator(line);scene.railOperator=railOperator;
        car.dispose();car=new Car(90,'car',{x:line.stops[0].x,progress:line.progress,yaw:0});
        walking=railOperator.camera();scene.walking=walking;
        started=true;paused=false;overlay.hidden=true;cockpit.hidden=true;cockpit.inert=true;mirrorGroup.hidden=true;
        walkUI.hidden=false;walkUI.inert=false;walkingInput.enabled=true;input.enabled=false;walkUI.classList.add('rail-driving');
        audio.start(false);last=undefined;accumulator=0;updateWalkUI();scene.render(car,true);return;
      }
      if(choice==='car-harbour'){
        const r=travelRoutes(0).find(r=>r.kind==='ferry')!,bay=ferryLoadingPoint(r,0);car.dispose();car=new Car(90,'car',{...bay,yaw:Math.PI/2});
        car.setPumpOccupancy(b=>traffic.stations.occupied(b)||traffic.oppositeStations.occupied(b));car.setWeather(weather,conditions);
      }else if(choice!=='car'){
        car.dispose();bus=choice==='bus'?new BusService():new CityBusService(0,choice.endsWith('301')||choice.endsWith('401')?1:-1,choice.startsWith('suburban-')?choice.slice(-3):undefined,'city-player',0,choice.startsWith('articulated-')?115:choice.startsWith('double-')?100:75,choice.startsWith('suburban-'));
        car=new Car(90,'bus',bus instanceof CityBusService?bus.next:undefined,choice.startsWith('double-'),choice.startsWith('articulated-'));scene.busService=bus;
        car.setPumpOccupancy(bay=>traffic.stations.occupied(bay)||traffic.oppositeStations.occupied(bay));car.setWeather(weather,conditions);
        cockpit.classList.add('bus-mode');busDoors.hidden=false;element('bus-summary').hidden=false;element('bus-info').hidden=false;
        updateHUD(car.telemetry);updateBus();scene.render(car,true);
      }
      element('vehicle-choice').hidden=true;continueButton.hidden=true;
    }
    started = true; paused = false; cockpit.inert = false; audio.start(); input.clear(); input.tilt.calibrate(); tiltMessage = ''; input.enabled = true; element('reset').hidden = true; overlay.hidden = true;
    start.blur(); last = undefined; accumulator = 0; hudTime = 0; scene.performance.reset(); updateTiltUI(); updatePerformance();
  };
  cockpit.inert = true;
  start.disabled = false; start.textContent = 'Start driving  ›';
  start.addEventListener('click', resume);
  pumpStart.addEventListener('click', () => {
    if (!paused || graphicsLost || document.hidden || servicing()) return;
    const amount: FuelAmount = pumpAmount.value === 'full' ? 'full' : Number(pumpAmount.value) as FuelAmount;
    if (!pump.start(car.pumpAccess, car.telemetry.fuel, amount)) return;
    last = undefined; audio.startPump(); updateAssistance(); pumpStop.focus({ preventScroll: true });
  });
  pumpStop.addEventListener('click', () => { stopPump(); updateAssistance(); pumpStart.focus({ preventScroll: true }); });
  workshopStart.addEventListener('click', () => {
    if (!paused || graphicsLost || document.hidden || servicing()) return;
    if (!workshop.start(car.workshopAccess, car.telemetry.condition)) return;
    last = undefined; audio.startWorkshop(); updateAssistance(); workshopStop.focus({ preventScroll: true });
  });
  workshopStop.addEventListener('click', () => { stopWorkshop(); updateAssistance(); (workshopStart.disabled ? start : workshopStart).focus({ preventScroll: true }); });
  assistance.addEventListener('click', () => {
    if (!paused || graphicsLost || servicing() || !car.requestRoadsideAssistance()) return;
    audio.resetTransient(); updateHUD(car.telemetry); updateAssistance();
    title.textContent = stranded() ? 'Roadside assistance.' : 'Ready to drive.'; menuText.textContent = 'Five litres of petrol added.';
    (repair.hidden ? start : repair).focus({ preventScroll: true });
  });
  repair.addEventListener('click', () => {
    if (!paused || graphicsLost || servicing() || !car.requestEmergencyRepair()) return;
    cancelCruise(); audio.resetTransient(); updateHUD(car.telemetry); updateAssistance();
    title.textContent = stranded() ? 'Roadside assistance.' : 'Ready to drive.';
    menuText.textContent = 'Emergency repairs completed and engine cooled. Fuel is unchanged.';
    (assistance.hidden ? start : assistance).focus({ preventScroll: true });
  });
  const operate = (action: Selector | 'ignition' | 'parking') => {
    if (paused || graphicsLost) return;
    const brake = input.read().brake, wasRunning = car.telemetry.operation.running;
    const result: OperationResult = action === 'ignition' ? car.toggleIgnition(brake) :
      action === 'parking' ? car.toggleParkingBrake(brake) : car.selectGear(action, Number(input.acceleratorPressed));
    const messages: Record<OperationResult, string> = {
      ok: '', accelerator: 'Release the accelerator first', brake: 'Hold the brake pedal first', moving: 'Stop the car first',
      'park-neutral': 'Select P or N first', empty: 'No petrol · Request assistance', damaged: 'Engine disabled · Request emergency repair'
    };
    operationNotice = messages[result]; operationNoticeUntil = performance.now() + 3000;
    if (result === 'ok') cancelCruise();
    if (result === 'ok' && !wasRunning && car.telemetry.operation.running) audio.ignitionStart();
    updateHUD(car.telemetry, car.collisionTime > 0);
  };
  // Native click is not reliable for a secondary touch while another thumb holds
  // the brake. Activate on an owned pointer release; keep keyboard/AT click support.
  const bindControl = (button: HTMLButtonElement, activate: () => void) =>
    bindCockpitControl(button, activate, () => paused || graphicsLost, () => operationEpoch);
  const exitButton=element<HTMLButtonElement>('exit-car');
  const canLeave=()=>{const op=car.telemetry.operation,v=car.body.linvel(),q=car.body.rotation();return !carFerry&&Math.hypot(v.x,v.y,v.z)<.5/3.6&&1-2*(q.x*q.x+q.z*q.z)>.85&&(op.selector==='P'||op.parkingBrake)&&!op.running&&!bus?.held;};
  const updateExitButton=()=>{exitButton.hidden=false;exitButton.disabled=!canLeave();exitButton.title=canLeave()?'Leave vehicle':'Stop, select P or parking brake, and switch off engine';};
  const leaveCar=()=>{if(paused||graphicsLost||walking||!canLeave())return;
    const p=parkedCar(),y=car.body.translation().y,stationGarage=cityStationGarageAt(p.progress,p.x,y),villageGarage=garageAt(p.progress,p.x,y);
    const floor=stationGarage?.floor??villageGarage?.floor??Math.max(0,y-car.profile.spawnY);
    const door=freeWorld.exit(stationCar(),floor);
    if(!door){operationNotice='No space to leave vehicle · Reposition';operationNoticeUntil=performance.now()+3000;updateHUD(car.telemetry);return;}
    freeWalking=true;carDoor=door;walking=door;railWalk=freeWorld.station(door);walkStation=undefined;element<HTMLButtonElement>('enter-car').hidden=false;
    scene.walking=walking;
    cancelCruise();operationEpoch++;input.enabled=false;input.clear();input.tilt.invalidate();audio.pause();if(railWalk){audio.start(false);lastStationCue='';}setMore(false);cockpit.hidden=true;cockpit.inert=true;mirrorGroup.hidden=true;
    walkUI.hidden=false;walkUI.inert=false;walkingInput.clear();walkingInput.enabled=true;updateWalkUI();scene.render(car,true);drawGlass();
  };
  const enterCar=()=>{if(paused||!nearCar())return;
    audio.rollingTrain(false);audio.pause();walking=undefined;freeWalking=false;walkStation=undefined;railWalk=undefined;trainRide=undefined;urbanRide=undefined;networkRide=undefined;scene.travelRide=undefined;busRide=undefined;carDoor=undefined;scene.walking=undefined;walkingInput.enabled=false;walkingInput.clear();walkUI.hidden=true;cockpit.hidden=false;cockpit.inert=false;mirrorGroup.hidden=false;input.clear();input.enabled=true;audio.start();last=undefined;accumulator=0;scene.resize();scene.render(car,true);drawGlass();updateHUD(car.telemetry);updateRoute();updateExitButton();
  };
  urbanLift.addEventListener('click',()=>{if(!railWalk||!walking||networkRide||trainRide||busRide||urbanRide||paused)return;const next=useUrbanLift(railWalk,walking as StationWalkPose);if(next){walking=next;scene.walking=walking;updateWalkUI();}});
  urbanAction.addEventListener('click',()=>{
    if(!railWalk||!walking||trainRide||busRide||paused)return;
    if(urbanRide){const exit=urbanExitPose(railWalk,urbanRide,traffic.time,walking as StationWalkPose);if(!exit)return;walking=exit;urbanRide=undefined;}
    else {const board=urbanBoarding(railWalk,walking as StationWalkPose,traffic.time);if(!board)return;urbanRide=board;walking=urbanRidePose(board,traffic.time,{yaw:0,pitch:0});}
    scene.walking=walking;updateWalkUI();
  });
  element('rail-platform').addEventListener('click',()=>{if(!paused&&networkDriver)networkDriver.selectPlatform(networkDriver.platform===1?2:1);updateWalkUI();});
  element('rail-doors').addEventListener('click',()=>{if(paused)return;if(networkDriver)networkDriver.toggleDoors();else if(railOperator)railOperator.toggleDoors();updateWalkUI();});
  leaveDriver.addEventListener('click',()=>{if(!walking||paused||!networkDriver)return;const exit=networkDriver.exit(walking as StationWalkPose),hit=exit&&freeWorld.at(exit);if(!hit)return;networkDriver.handoff(traffic.time);networkDriver=undefined;scene.travelDriver=undefined;walking=hit;railWalk=freeWorld.station(hit);walkUI.classList.remove('rail-driving');scene.walking=walking;updateWalkUI();});
  networkLiftButton.addEventListener('click',()=>{if(!walking||paused||networkRide||trainRide||busRide||urbanRide)return;const district=cityAt(walking.progress,walking.x),lift=(district&&hotelLift(cityBoxes(district),walking as StationWalkPose))??networkLift(walking as StationWalkPose);if(!lift)return;const p=freeWorld.at({...walking,...lift.destination},[],.08);if(p){walking=p;railWalk=freeWorld.station(p);scene.walking=p;updateWalkUI();}});
  networkAction.addEventListener('click',()=>{if(!walking||paused||trainRide||busRide||urbanRide)return;
    if(networkRide){const exit=travelExit(networkRide,traffic.time,walking as StationWalkPose),hit=exit&&freeWorld.at(exit);if(!hit)return;walking=hit;if(networkRide.route.request){taxiRequest=undefined;scene.requestedTaxi=undefined;}tripCount++;networkRide=undefined;scene.travelRide=undefined;railWalk=freeWorld.station(hit);}
    else{const b=travelBoarding(walking as StationWalkPose,traffic.time);if(!b)return;if(b.route.kind==='airplane'&&airportPass?.region===travelRegion(walking.progress)&&!airportPassReady(airportPass,travelRegion(walking.progress)))return;if(b.route.kind==='airplane')airportPass=undefined;networkRide=createTravelRide(b.route);scene.travelRide=b.route;walking=travelRideView(networkRide,traffic.time,{...walking,y:0,yaw:travelPose(b.route,traffic.time).yaw});}
    freeWalking=true;scene.walking=walking;updateWalkUI();
  });
  seatAction.addEventListener('click',()=>{if(!walking||paused)return;
    if(trainRide){toggleTrainSeat(trainRide);walking=trainRidePose(trainRide,traffic.time,walking);}
    else if(networkRide)networkRide.cabin.seated=!networkRide.cabin.seated;
    else if(urbanRide){urbanRide.cabin??=newCabin();urbanRide.cabin.seated=!urbanRide.cabin.seated;}
    else if(busRide)busCabin.seated=!busCabin.seated;
    scene.walking=walking;updateWalkUI();
  });
  busRideAction.addEventListener('click',()=>{
    if(!walking||paused||trainRide||urbanRide)return;
    const run=ridingBus();
    if(run){const exit=busAlighting(run,walking as StationWalkPose),hit=exit&&freeWorld.at(exit);if(!hit)return;walking=hit;busRide=undefined;railWalk=freeWorld.station(hit);}
    else {const board=openBusNear(walking as StationWalkPose,allBusRuns());if(!board)return;busRide=board.vehicle.id;busCabin=newCabin();walking=walkInsideBus(board,busCabin,{...walking,y:0,yaw:anyBusPose(board).yaw},0,0,0);}
    scene.walking=walking;updateWalkUI();
  });
  trainAction.addEventListener('click',()=>{
    if(!railWalk||!walking||paused||graphicsLost||networkRide||busRide||urbanRide)return;
    if(trainRide){
      const station=trainRideStation(trainRide,traffic.time);
      if(!station)return;
      const world=stationWalkWorld(station),exit=trainExitPose(world,trainRide,traffic.time);
      if(!exit)return;
      trainRide=undefined;railWalk=world;walking=exit;
    }else{
      const door=nearbyTrainDoor(railWalk,walking as StationWalkPose,traffic.time);
      if(!door)return;
      trainRide=door.ride;walking=trainRidePose(trainRide,traffic.time,{yaw:trainRide.platformSide===1?0:Math.PI,pitch:0});
    }
    walkingInput.clear();scene.walking=walking;updateWalkUI();scene.render(car,true);
  });
  element('station-lift-go').addEventListener('click',()=>{if(!railWalk||!walking||paused||networkRide||trainRide||busRide||urbanRide)return;const next=useStationLift(railWalk,walking as StationWalkPose,Number(element<HTMLSelectElement>('station-lift-level').value),[stationCar()]);if(next){walking=next;scene.walking=next;updateWalkUI();}});
  exitButton.addEventListener('click',leaveCar);element('enter-car').addEventListener('click',enterCar);
  element('walk-pause').addEventListener('click',()=>pause());element('walk-resume').addEventListener('click',resume);
  const operateDoors=()=>{if(!bus||paused||graphicsLost)return;const wasOpen=bus.doors;const message=bus.toggle(busPose());if(wasOpen!==bus.doors)audio.busDoors();car.doorsHeld=bus.held;cancelCruise();operationNotice=message;operationNoticeUntil=performance.now()+2500;updateBus();};
  bindControl(busDoors,operateDoors);
  bindControl(more, () => { operationEpoch++; updateExitButton();setMore(morePanel.hidden); });
  for (const button of selectors) bindControl(button, () => operate(button.dataset.selector as Selector));
  bindControl(ignition, () => operate('ignition'));
  bindControl(parkingBrake, () => operate('parking'));
  const tabs = ['quick', 'drive', 'equipment', 'cruise'] as const;
  const panels = ['#quick-bank', '#drive-bank', '#equipment-bank', '#cruise-bank'];
  let selectedBank: CockpitBank | null = null;
  const switchBank = (bank: number) => {
    // Tapping the selected bank folds the controls into the dashboard. The
    // compact console displays only one bank at a time.
    selectedBank = toggleCockpitBank(selectedBank, tabs[bank]);
    operationEpoch++;
    document.querySelector<HTMLElement>('.vehicle-controls')!.dataset.bank = selectedBank ?? 'closed';
    tabs.forEach((name, i) => {
      document.querySelector<HTMLElement>(panels[i])!.hidden = name !== selectedBank;
      const tab = element(`${name}-panel-tab`);
      tab.setAttribute('aria-pressed', String(name === selectedBank));
      tab.setAttribute('aria-expanded', String(name === selectedBank));
    });
  };
  tabs.forEach((name, i) => bindControl(element<HTMLButtonElement>(`${name}-panel-tab`), () => { if (!paused) switchBank(i); }));
  const cycleWipers = () => { if (!paused && !graphicsLost) { glass.cycle(); showWipers(); drawGlass(); } };
  bindControl(wiperButton, cycleWipers);
  const operateCruise = (action: CruiseAction) => {
    if (paused || graphicsLost) return;
    operationNotice = cruise.command(action, car.telemetry, input.read().brake, aligned() && car.collisionTime <= 0);
    operationNoticeUntil = performance.now() + 3000;
    updateCruise(); updateHUD(car.telemetry, car.collisionTime > 0);
  };
  for (const button of cruiseButtons) bindControl(button, () => operateCruise(button.dataset.cruise as CruiseAction));
  const operateEquipment = (action: EquipmentAction | 'horn') => {
    if (paused || graphicsLost) return;
    if (action === 'horn') { audio.horn(); return; }
    equipment.toggle(action, offset()*traffic.viewDirection);
    if (equipment.state.signal !== 'off' && (action === 'left' || action === 'right' || action === 'hazard')) audio.indicatorClick();
    updateEquipment();
  };
  for (const button of equipmentButtons) bindControl(button, () => operateEquipment(button.dataset.equipment as EquipmentAction));
  bindControl(element<HTMLButtonElement>('quick-horn'), () => operateEquipment('horn'));
  window.addEventListener('keydown', e => {
    if (walking) { if(!paused&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.code==='KeyF'){e.preventDefault();enterCar();} return; }
    if (e.repeat || e.defaultPrevented || paused || graphicsLost || e.ctrlKey || e.metaKey || e.altKey ||
      e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    if(e.code==='KeyO'&&bus){e.preventDefault();operateDoors();return;}
    if (e.code === 'KeyF') { e.preventDefault();leaveCar();return; }
    if (e.code === 'KeyV') { e.preventDefault(); cycleWipers(); return; }
    const actions: Record<string, Selector | 'ignition' | 'parking'> = {
      Digit1: 'P', Digit2: 'R', Digit3: 'N', Digit4: 'D', KeyP: 'P', KeyR: 'R', KeyN: 'N', KeyI: 'ignition', KeyB: 'parking'
    };
    const action = actions[e.code]; if (action) { e.preventDefault(); operate(action); }
    const equipmentActions: Record<string, EquipmentAction | 'horn'> = { KeyQ:'left', KeyE:'right', KeyX:'hazard', KeyL:'low', KeyK:'high', KeyH:'horn' };
    const command = equipmentActions[e.code]; if (command) { e.preventDefault(); operateEquipment(command); }
    const cruiseActions: Record<string, CruiseAction> = { KeyC:'mode', KeyT:'set', KeyY:'resume', KeyU:'cancel', Equal:'plus', Minus:'minus', NumpadAdd:'plus', NumpadSubtract:'minus' };
    const cruiseAction = cruiseActions[e.code]; if (cruiseAction) { e.preventDefault(); operateCruise(cruiseAction); }
  });
  bindControl(element<HTMLButtonElement>('pause'), () => {
    pause();
    element<HTMLDetailsElement>('settings').open = true;
  });
  bindControl(element<HTMLButtonElement>('service-panel-tab'), () => {
    element<HTMLDetailsElement>('settings').open = false;
    pause('Service and roadside assistance. Park in a marked bay to refuel or repair.');
  });
  element('reset').addEventListener('click', () => { if (graphicsLost) return; stopService(); pump.reset(); workshop.reset(); input.clear(); cancelCruise(); audio.resetTransient(); car.reset(); if(bus){bus.resetAfterRecovery();car.doorsHeld=false;} updateRoute(); equipment.rebase(offset()*traffic.viewDirection); updateEquipment(); traffic.clearNear(car.progress); accumulator = 0; updateHUD(car.telemetry, car.collisionTime > 0); updateWheel(car.telemetry); scene.render(car, true); drawGlass(); if (paused) updateAssistance(); });
  window.addEventListener('keydown', e => { if (e.code === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLSelectElement) && started && !graphicsLost) { e.preventDefault(); if (paused && servicing()) { stopService(); updateAssistance(); } else if (paused) resume(); else pause(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); input.clear(); input.tilt.invalidate(); } });
  window.addEventListener('pagehide', () => { pause(); input.clear(); input.tilt.invalidate(); });
  window.addEventListener('blur', () => pause());
  let lastAngle = screenAngle(), landscape = innerWidth >= innerHeight;
  const rotate = () => {
    const angle = screenAngle(), nextLandscape = innerWidth >= innerHeight;
    if (angle === lastAngle && nextLandscape === landscape) return;
    lastAngle = angle; landscape = nextLandscape;
    input.clear(); input.tilt.invalidate(); pause('Screen orientation changed. Get comfortable and resume driving.');
  };
  screen.orientation?.addEventListener?.('change', rotate);
  window.addEventListener('orientationchange', rotate);
  window.addEventListener('resize', rotate);
  document.addEventListener('fullscreenchange', () => { input.clear(); pause('Display mode changed. Resume when ready.'); });
  scene.renderer.domElement.addEventListener('webglcontextlost', (e: Event) => {
    e.preventDefault(); graphicsLost = true; pause(); audio.pause(); paused = true; input.enabled = false; input.clear();
    walkPaused.hidden=true;walkUI.hidden=true;overlay.hidden = false; assistance.hidden = true; repair.hidden = true; pumpPanel.hidden = workshopPanel.hidden = true; title.textContent = 'Graphics interrupted'; menuText.textContent = 'Reload the page to restart the graphics engine.'; start.textContent = 'Reload required'; start.disabled = true;
  });
  scene.renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
  updateEquipment(); updateCruise(); scene.render(car); drawGlass(); updateHUD(car.telemetry, car.collisionTime > 0); updateWheel(car.telemetry); updatePerformance(); updateTiltUI();
  // Observe the actual canvas container, including mobile browser toolbar and fullscreen changes.
  const resize = () => { if (!graphicsLost) { scene.resize(); if (paused) { scene.render(car); drawGlass(); } } };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(element('view'));
  else window.addEventListener('resize', resize);
  // No paused frames or background time feed the fixed-step accumulator or adaptive policy.
  let throttle = 0;
  scene.renderer.setAnimationLoop((now: number) => {
    if (graphicsLost || document.hidden) return;
    const frameDt = last === undefined ? 0 : Math.max(0, (now - last) / 1000); last = now;
    if (!paused) {
      accumulator += Math.min(frameDt, 0.1);
      let recovered = false;
      while (accumulator >= STEP) {
        const progress = car.progress, recovery = car.recoveryCount;
        const beforeDrive = drivingSample();
        if (weather.precipitation === 'auto') { advanceWeather(conditions, STEP); car.setWeather(weather, conditions); }
        const weatherRisk = Math.max(conditions.intensity, conditions.wetness,weather.climate==='snow'||weather.climate==='storm'?1:weather.climate==='fog'?.65:weather.season==='winter'?.32:0);
        traffic.city.minute=clock.automatic?clock.minute:weather.daylight==='night'?0:480;
        // A vehicle on the elevated deck is not a leader on the motorway below.
        const pose=car.body.translation();
        const underground=!!garageAt(progress,pose.x,pose.y)||!!cityStationGarageAt(progress,pose.x,pose.y)||!!(pose.y<0&&garageExitAt(progress,pose.x,pose.y));
        const elevated=pose.y>2.5&&(onBridge(progress,offset(),pose.y)||cityFlyoverAt(progress,pose.x,pose.y)||cityParkingAt(progress,pose.x,pose.y));
        // Keep the existing viewing direction during the transverse crossing to
        // avoid constantly rebuilding chunks when nearly perpendicular to the road.
        const q=car.body.rotation(), heading=1-2*(q.x*q.x+q.y*q.y);
        const viewDirection=heading>.6?1:heading<-.6?-1:traffic.viewDirection;
        if(viewDirection!==traffic.viewDirection)equipment.rebase(offset()*viewDirection);
        const observer=walking&&(freeWalking||railWalk||railOperator)?walking:undefined,observedProgress=observer?.progress??progress;
        traffic.transit.passengerId=busRide;traffic.cityTransit.passengerId=busRide;
        traffic.step({ progress:observedProgress, offset:observer?roadOffset(observer.x,observedProgress):elevated||underground?1000:offset(), speed: walking||elevated||underground?0:-car.body.linvel().z, garagePlayer:observer?{x:observer.x,progress:observedProgress,y:(observer.y??0)+.7}:{x:pose.x,progress,y:pose.y}, signal: equipment.state.signal,halfLength:bus?(car.profile.articulated?12:car.profile.halfLength):undefined,halfWidth:bus?car.profile.halfWidth:undefined,walker:walking,viewDirection }, weatherRisk, conditions);
        if(walking && (walkStation!==undefined||freeWalking||railWalk||railOperator)){
          const control=walkingInput.read(STEP);walking={...walking,yaw:walking.yaw+control.yaw,pitch:Math.max(-1.1,Math.min(1.1,walking.pitch+control.pitch))};
          if(networkDriver){
            const before=networkDriver.pose.yaw;networkDriver.step(STEP,Math.max(0,control.forward),Math.max(0,-control.forward));const current=networkDriver.pose.yaw;
            walking=networkDriver.camera({yaw:Math.abs(current-before)>1?current:walking.yaw,pitch:walking.pitch});scene.walking=walking;
            if(clock.automatic)advanceClock(clock,STEP);if(clock.automatic||weather.precipitation==='auto')clockVisualElapsed+=STEP;accumulator-=STEP;continue;
          }
          if(railOperator){
            const direction=railOperator.direction;
            railOperator.step(STEP,Math.max(0,control.forward),Math.max(0,-control.forward));
            walking=railOperator.camera({yaw:railOperator.direction!==direction?railOperator.pose.yaw:walking.yaw,pitch:walking.pitch});scene.walking=walking;
            if(clock.automatic)advanceClock(clock,STEP);if(clock.automatic||weather.precipitation==='auto')clockVisualElapsed+=STEP;accumulator-=STEP;continue;
          }
          const run=ridingBus();walking=networkRide?travelRideView(networkRide,traffic.time,walking as StationWalkPose,control.forward,control.side,STEP):urbanRide?walkInsideUrban(urbanRide,traffic.time,walking as StationWalkPose,control.forward,control.side,STEP):run?walkInsideBus(run,busCabin,walking as StationWalkPose,control.forward,control.side,STEP):trainRide?walkInsideTrain(trainRide,traffic.time,walking as StationWalkPose,control.forward,control.side,STEP):freeWalking?freeWorld.move(walking as StationWalkPose,control.forward,control.side,STEP,[...(carDoor?[stationCar()]:[]),...movingWalkObstacles(walking as StationWalkPose)]):railWalk?moveStationWalk(railWalk,walking as StationWalkPose,control.forward,control.side,STEP,[stationCar()]):moveWalk(walkStation!,walking,control.forward,control.side,STEP,walkingObstacles(fixedWalkObstacles));if(freeWalking&&!networkRide&&!trainRide&&!busRide&&!urbanRide)railWalk=freeWorld.station(walking);scene.walking=walking;
          if(clock.automatic)advanceClock(clock,STEP);if(clock.automatic||weather.precipitation==='auto')clockVisualElapsed+=STEP;accumulator-=STEP;continue;
        }
        if(carFerry){
          if(ferryTransfer){
            carFerry.phase-=STEP; // Hold the berth and extended ramp until transfer is clear.
            const a=ferryTransfer.from,b=ferryTransfer.to,dist=Math.hypot(b.x-a.x,b.progress-a.progress,b.y-a.y);
            const control=input.read(),op=car.telemetry.operation,old=ferryTransfer.fraction;
            const f=ferryTransfer.fraction=rampStep(old,dist,{...control,gear:op.selector,running:op.running,parkingBrake:op.parkingBrake},STEP);
            const yaw=Math.atan2(a.x-b.x,b.progress-a.progress);
            car.relocate(a.x+(b.x-a.x)*f,a.progress+(b.progress-a.progress)*f,a.y+(b.y-a.y)*f+car.profile.spawnY,f<.95?yaw:b.yaw,false);
            car.telemetry.speed=(f-old)*dist/STEP*3.6;
            if(f>=1){const unload=ferryTransfer.unload;ferryTransfer=undefined;car.selectGear('P',0);
              if(unload){car.relocate(b.x,b.progress,b.y+car.profile.spawnY,b.yaw);carFerry=undefined;tripCount++;}
            }
          }else{
            const pose=travelPose(carFerry,traffic.time),control=input.read(),op=car.telemetry.operation;
            deckState=driveDeck(deckState,{...control,gear:op.selector,running:op.running,parkingBrake:op.parkingBrake},pose.stop!==undefined&&pose.doors>.95,STEP);
            ferryAlong=deckState.along;const a=deckWorldPose(pose,deckState);car.relocate(a.x,a.progress,a.y+car.profile.spawnY,a.yaw,false);
            car.telemetry.speed=Math.abs(deckState.speed)*3.6;
          }
          if(clock.automatic)advanceClock(clock,STEP);if(clock.automatic||weather.precipitation==='auto')clockVisualElapsed+=STEP;accumulator-=STEP;continue;
        }
        const vehicles = traffic.allVehicles();
        const surface = roadSurface(progress, offset(),car.body.translation().y);
        if (surface !== 'motorway' && surface !== 'opposite' && cruise.state.active) cancelCruise();
        const lead = cruise.state.active && cruise.state.mode === 'adaptive' ? cruiseLeader(progress, offset(), vehicles,surface==='opposite'?-1:1) : undefined;
        const controls = cruise.apply(input.read(), car.telemetry, aligned() && car.collisionTime <= 0, lead, weatherRisk*tunnelWetnessFactor(progress,offset(),pose.y));
        throttle = controls.brake > 0 || bus?.held ? 0 : controls.throttle;
        const beforeSpeed = car.telemetry.speed;
        if(bus){car.doorsHeld=bus.held;bus.step(STEP,busPose());car.doorsHeld=bus.held;}
        car.step(controls, vehicles);
        if(bus&&car.recoveryCount!==recovery){bus.resetAfterRecovery();car.doorsHeld=false;}
        if(car.recoveryCount===recovery)offences.record(detectOffences(beforeDrive,drivingSample(),traffic.city.signals));
        if (clock.automatic) advanceClock(clock, STEP);
        if (clock.automatic || weather.precipitation === 'auto') clockVisualElapsed += STEP;
        if (car.collisionTime > 0 || car.recoveryCount !== recovery || !car.telemetry.operation.running || car.telemetry.condition.hot) cancelCruise();
        if (car.contactIds.length || car.guardrailContact || car.facilityContact) audio.collision(beforeSpeed);
        for (const id of car.contactIds) traffic.reportContact(id);
        if (car.recoveryCount !== recovery) { traffic.clearNear(car.progress); equipment.rebase(offset()*traffic.viewDirection); audio.resetTransient(); recovered = true; }
        else if (equipment.step(STEP, offset()*traffic.viewDirection, car.telemetry.steer, car.telemetry.operation.selector === 'D' && -traffic.viewDirection*car.body.linvel().z > 2)) audio.indicatorClick();
        accumulator -= STEP;
        if (stranded()) { pause(); break; }
      }
      if ((clock.automatic || weather.precipitation === 'auto') && (clockVisualElapsed >= .1 || paused)) refreshClock();
      scene.busMinute=clock.automatic?clock.minute:weather.daylight==='night'?0:720+traffic.time/60;
      updateEquipment(); updateCruise(); scene.ridingInterior=!!(networkRide||trainRide||busRide||urbanRide||railOperator||networkDriver);scene.adapt(frameDt); updateWheel(car.telemetry); scene.render(car, recovered, frameDt);
      const rainIntensity = localRain();
      if(!paused&&weather.climate==='storm'&&traffic.time%29>2.2&&traffic.time%29<2.8&&Math.floor(traffic.time/29)!==lastThunderCycle){
        lastThunderCycle=Math.floor(traffic.time/29);audio.thunder();
      }
      if (!walking && audio.needsUpdate) {
        const p = car.body.translation(), v = car.body.linvel(), q = car.body.rotation();
        // Rotate the chassis-local +X axis into world space for stereo placement.
        const rightX = 1 - 2 * (q.y * q.y + q.z * q.z), rightZ = 2 * (q.x * q.z - q.w * q.y);
        const length = Math.hypot(rightX, rightZ) || 1;
        const sources = traffic.sampleScene(car.progress).filter(v=>Math.abs((v.groundY??0)+.65-p.y)<2.5).map(vehicle => {
          const pose = trafficPose(vehicle, car.worldOrigin);
          return { id: vehicle.id, x: pose.x, z: pose.z, vx: -Math.sin(pose.yaw) * vehicle.speed, vz: -Math.cos(pose.yaw) * vehicle.speed,
            speed: vehicle.speed, truck: vehicle.kind === 'truck' || vehicle.kind === 'tractor' || vehicle.kind === 'bus', acceleration: vehicle.acceleration };
        });
        audio.update({ ...car.telemetry, throttle: car.telemetry.operation.running ? throttle : 0 }, { x: p.x, z: p.z, vx: v.x, vz: v.z, rightX: rightX / length, rightZ: rightZ / length }, sources, rainIntensity > 0, rainIntensity, p.y<0&&(garageAt(car.progress,p.x,p.y)||garageExitAt(car.progress,p.x,p.y)?.covered)?0:conditions.wetness*tunnelWetnessFactor(car.progress,offset(),p.y),!!bus);
        lastWalkAudio=undefined;
      } else if(walking&&audio.needsUpdate){
        const p=walking,run=ridingBus(),network=networkRide&&travelPose(networkRide.route,traffic.time);
        const kind=networkRide?.route.kind,mode=kind==='airplane'?'air':kind==='ferry'?'water':kind==='taxi'||kind==='coach'||run?'road':railOperator||trainRide||urbanRide||networkDriver||network?'rail':'walk';
        const speed=network?.speed??networkDriver?.speed??railOperator?.speed??run?.vehicle.speed??(trainRide?rideTrain(trainRide,traffic.time).stoppedAt===undefined?9:0:urbanRide?urbanRailPose(urbanRide.line,traffic.time).stoppedAt===undefined?9:0:0);
        const sources=traffic.sampleScene(p.progress).filter(v=>Math.abs((v.groundY??0)-(p.y??0))<3&&Math.abs(v.progress-p.progress)<110).map(v=>{const a=trafficPose(v,0);return {id:v.id,x:a.x,z:-v.progress,vx:-Math.sin(a.yaw)*v.speed,vz:-Math.cos(a.yaw)*v.speed,speed:v.speed,truck:v.kind==='truck'||v.kind==='bus',acceleration:v.acceleration};});
        const moving=!!lastWalkAudio&&Math.hypot(p.x-lastWalkAudio.x,p.progress-lastWalkAudio.p)>.014;
        audio.ambient({x:p.x,z:-p.progress,vx:0,vz:0,rightX:Math.cos(p.yaw),rightZ:-Math.sin(p.yaw)},sources,scene.rainSheltered?0:rainIntensity,mode,speed,moving);audio.crowd({x:p.x,progress:p.progress,y:p.y??0,yaw:p.yaw},scene.nearbyPeople,traffic.time);lastWalkAudio={x:p.x,p:p.progress};
      }
      if (!paused && !walking) { glass.step(frameDt, rainIntensity > 0, car.telemetry.speed, rainIntensity); drawGlass(); }
    }
    if (paused && pumping()) {
      if (!document.hasFocus()) stopPump();
      else {
        const access = car.pumpAccess;
        pump.step(frameDt, access, litres => car.refuelAtPump(litres, access.bay!.id));
        if (!pumping()) audio.pause();
      }
      updateHUD(car.telemetry); updateAssistance();
    }
    if (paused && repairing()) {
      if (!document.hasFocus() || document.hidden) stopWorkshop();
      else {
        const access = car.workshopAccess;
        workshop.step(frameDt, access, dt => car.repairAtWorkshop(dt, access.bay!.id));
        if (!repairing()) audio.pause();
      }
      updateHUD(car.telemetry); updateAssistance();
    }
    hudTime += Math.min(frameDt, .1);
    if (hudTime >= .1) {
      hudTime = 0; if (!paused) { updateGps();updateFerry();if(walking){
        updateWalkUI();updateJourneyActions();

        if(railWalk){
          const station=trainRide?trainRideStation(trainRide,traffic.time):railWalk.station;
          const cue=station&&((walking as StationWalkPose).y>6)?stationTrainArrivals(station,traffic.time).find(a=>a.seconds===0&&a.doors>.95):undefined;
          const key=cue&&station?`${station.side}:${cue.track}`:'';
          if(key&&key!==lastStationCue&&cue)audio.announceStation(cue.track,cue.type,cue.destination);

          lastStationCue=key;
        }
      }else {updateHUD(car.telemetry, car.collisionTime > 0); updateRoute();updateExitButton();updateBus();} } updatePerformance(); updateTiltUI();
    }
  });
}
boot().catch((error: unknown) => {
  console.error(error); title.textContent = 'Unable to start';
  menuText.textContent = 'The graphics or physics engine could not start. Try a current browser with WebGL 2 support.';
  start.textContent = 'Reload game'; start.disabled = false; start.addEventListener('click', () => location.reload());
});
