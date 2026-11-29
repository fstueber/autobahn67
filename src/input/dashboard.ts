/** A disclosure panel remains outside the driving row and does not pause input. */
export function setMorePanel(button: HTMLButtonElement, panel: HTMLElement, open: boolean): void {
  const restoreFocus = !open && panel.contains(document.activeElement);
  panel.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  if (open) panel.scrollTop = 0;
  else if (restoreFocus) button.focus({ preventScroll: true });
}

/** Activate an owned pointer on release, including secondary touch gestures
 * while a pedal is held. Keyboard and assistive-technology clicks work too. */
export function bindCockpitControl(button: HTMLButtonElement, activate: () => void, paused: () => boolean, currentEpoch: () => number): void {
  let pointer: number | null = null, epoch = -1;
  button.addEventListener('pointerdown', e => {
    if (paused() || (pointer !== null && epoch === currentEpoch()) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointer = e.pointerId; epoch = currentEpoch();
    try { button.setPointerCapture(pointer); } catch { /* Synthetic pointer or interrupted gesture. */ }
  });
  button.addEventListener('pointerup', e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (paused() || epoch !== currentEpoch()) return;
    const rect = button.getBoundingClientRect();
    if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) activate();
  });
  for (const type of ['pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, e => {
    if (pointer === e.pointerId) pointer = null;
  });
  button.addEventListener('click', e => { if (!paused() && e.detail === 0 && !(e instanceof PointerEvent && e.pointerType)) activate(); });
}
