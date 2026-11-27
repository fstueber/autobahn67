/** Presentation-only cockpit state; never changes the driving simulation. */
export type CockpitBank = 'quick' | 'drive' | 'equipment' | 'cruise';

/** Select another bank, or fold the currently selected bank into the dashboard. */
export function toggleCockpitBank(current: CockpitBank | null, requested: CockpitBank): CockpitBank | null {
  return current === requested ? null : requested;
}

/** Map a bounded instrument reading onto its 252-degree sweep. Invalid input
 * returns the needle to zero rather than emitting an invalid CSS transform. */
export function dialAngle(value: number, maximum: number): number {
  const fraction = Number.isFinite(value) && Number.isFinite(maximum) && maximum > 0
    ? Math.min(1, Math.max(0, value / maximum)) : 0;
  return -126 + fraction * 252;
}
