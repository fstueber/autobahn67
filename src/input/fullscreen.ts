/** Fullscreen is optional: browsers (especially iPhone Safari) can decline it. */
export class FullscreenControl {
  private readonly root: HTMLElement;
  private readonly button: HTMLButtonElement;
  private readonly status: HTMLElement;
  constructor(root: HTMLElement, button: HTMLButtonElement, status: HTMLElement) {
    this.root = root; this.button = button; this.status = status;
    button.addEventListener('click', () => { void this.toggle(); });
    document.addEventListener('fullscreenchange', () => this.update());
    this.update();
  }
  private update(): void {
    this.button.disabled = !document.fullscreenEnabled || typeof this.root.requestFullscreen !== 'function';
    this.button.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
    if (this.button.disabled) this.status.textContent = 'Fullscreen is not supported here. The game works in the browser window.';
  }
  private async toggle(): Promise<void> {
    this.button.disabled = true;
    this.status.textContent = '';
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        // Must be called during the button gesture, before any other asynchronous operation.
        await this.root.requestFullscreen();
        const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: 'landscape') => Promise<void> };
        if (document.fullscreenElement === this.root && typeof orientation?.lock === 'function') {
          try { await orientation.lock('landscape'); } catch { this.status.textContent = 'Rotate your device manually for landscape.'; }
        }
      }
    } catch { this.status.textContent = 'Fullscreen was declined. You can continue in the browser window.'; }
    finally { this.update(); }
  }
}
