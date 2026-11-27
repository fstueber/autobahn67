/** Connect the dashboard disclosure button to the instrument cluster.
 * The button is outside the cluster so it remains reachable when folded.
 * Only presentation changes; telemetry continues to update while hidden.
 */
export function bindDashboardToggle(button: HTMLButtonElement, cluster: HTMLElement): void {
  const update = () => {
    button.setAttribute('aria-expanded', String(!cluster.hidden));
    button.title = cluster.hidden ? 'Show speed dashboard' : 'Hide speed dashboard';
  };
  update();
  // Native button activation supports mouse, touch and keyboard without
  // registering both pointer and click handlers (which could toggle twice).
  button.addEventListener('click', () => {
    cluster.hidden = !cluster.hidden;
    update();
  });
}
