/** Presentation-only cockpit state; never changes the driving simulation. */
export type CockpitBank = 'quick' | 'drive' | 'equipment' | 'cruise';

/** Select another bank, or fold the currently selected bank into the dashboard. */
export function toggleCockpitBank(current: CockpitBank | null, requested: CockpitBank): CockpitBank | null {
  return current === requested ? null : requested;
}

/** Keep safety and operation notices visible in the narrow driving dashboard.
 * The full message remains in the More panel and the accessible label. */
export function compactWarning(message: string): string {
  const labels: Record<string, string> = {
    'Release the accelerator first': 'RELEASE GAS',
    'Hold the brake pedal first': 'HOLD BRAKE',
    'Stop the car first': 'STOP CAR',
    'Select P or N first': 'SELECT P/N',
  };
  const incident = /^(QUEUE|BREAKDOWN|ONCOMING|TRACTOR) · (\d+) m(?: to obstruction| ·)/.exec(message);
  if (incident) return `${incident[1]} ${incident[2]}m`;
  return labels[message] ?? message.split(' · ')[0];
}
