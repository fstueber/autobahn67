/** Shared chassis calibration. Car defaults deliberately preserve the original physics. */
export type VehicleKind = 'car' | 'bus';
export interface VehicleProfile {
  kind: VehicleKind; doubleDecker?: boolean; articulated?: boolean; mass: number; halfWidth: number; halfHeight: number; halfLength: number;
  wheelbase: number; wheelRadius: number; trackHalf: number; wheelY: number; spawnY: number;
  maxSpeed: number; maxSteer: number; forceScale: number; brakeScale: number; eye: readonly [number,number,number];
}
export const CAR_PROFILE: Readonly<VehicleProfile> = {
  kind:'car', mass:1350, halfWidth:.88, halfHeight:.30, halfLength:1.85, wheelbase:2.64,
  wheelRadius:.33, trackHalf:.76, wheelY:-.12, spawnY:.75, maxSpeed:190/3.6, maxSteer:.48,
  forceScale:1, brakeScale:1, eye:[-.34,.72,-.13],
};
export const BUS_PROFILE: Readonly<VehicleProfile> = {
  kind:'bus', mass:11500, halfWidth:1.275, halfHeight:1.35, halfLength:6, wheelbase:6,
  wheelRadius:.48, trackHalf:1.05, wheelY:-1.05, spawnY:1.83, maxSpeed:100/3.6, maxSteer:.62,
  forceScale:4.7, brakeScale:6/7.5, eye:[-.72,.65,-5.15],
};
/** A 4.28 m rigid double-decker. Raise the mass centre and collider while
 * retaining the existing suspension contact height and lower-deck driver eye. */
export const DOUBLE_DECKER_PROFILE: Readonly<VehicleProfile> = {
  ...BUS_PROFILE,doubleDecker:true,mass:14200,halfHeight:1.9,spawnY:2.38,wheelY:-1.60,
  maxSpeed:80/3.6,maxSteer:.56,forceScale:5.2,brakeScale:.75,eye:[-.72,.10,-5.15],
};
/** Front section of an 18 m articulated bus. Rear mass is a separate body. */
export const ARTICULATED_REAR = {halfLength:2.8,halfWidth:1.275,halfHeight:1.35,mass:6000,anchorZ:-3,frontAnchorZ:6.2,axleZ:.65,limit:.9} as const;
export const ARTICULATED_PROFILE: Readonly<VehicleProfile> = {
  ...BUS_PROFILE,articulated:true,maxSpeed:65/3.6,maxSteer:.62,forceScale:6.8,brakeScale:.95,
};
export function vehicleProfile(kind: VehicleKind,doubleDecker=false,articulated=false): Readonly<VehicleProfile> { return kind==='bus'?(articulated?ARTICULATED_PROFILE:doubleDecker?DOUBLE_DECKER_PROFILE:BUS_PROFILE):CAR_PROFILE; }
export function articulatedRearPosition(x:number,z:number,yaw:number):{x:number;z:number} {
  const distance=ARTICULATED_REAR.frontAnchorZ-ARTICULATED_REAR.anchorZ;
  return {x:x+Math.sin(yaw)*distance,z:z+Math.cos(yaw)*distance};
}
