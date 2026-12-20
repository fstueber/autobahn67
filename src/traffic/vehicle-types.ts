/** Shared dimensions for rendering, traffic spacing and collision proxies. */
export type VehicleKind = 'sedan' | 'hatchback' | 'truck' | 'tractor' | 'bus';
export const VEHICLE_LENGTH: Readonly<Record<VehicleKind, number>> = { sedan: 4.65, hatchback: 4, truck: 15, tractor: 4.8, bus: 12 };
export const VEHICLE_WIDTH: Readonly<Record<VehicleKind, number>> = { sedan: 1.9, hatchback: 1.9, truck: 2.6, tractor: 2.5, bus: 2.55 };
