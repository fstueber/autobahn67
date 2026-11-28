import { GLASS_WIDTH, GLASS_HEIGHT, WIPER_ARMS, bladeAngle, WindscreenState } from '../core/wipers.ts';

/** Forward-glass-only effect; never enters Three.js or the mirror cameras. */
export class WindscreenRenderer {
  private readonly context: CanvasRenderingContext2D | null;
  private readonly canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.context = canvas.getContext('2d'); }
  render(state: WindscreenState, rain: boolean, night: boolean, darkness = Number(night)): void {
    const ctx = this.context;
    if (!ctx) return;
    const visible = rain || state.drops.length > 0 || state.mode !== 'off' || !state.parked;
    this.canvas.hidden = !visible;
    if (!visible) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scale = Math.min(1, 1280/rect.width, 720/rect.height);
    const width = Math.max(1,Math.round(rect.width*scale)), height = Math.max(1,Math.round(rect.height*scale));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    ctx.setTransform(width/GLASS_WIDTH,0,0,height/GLASS_HEIGHT,0,0);
    ctx.clearRect(0,0,GLASS_WIDTH,GLASS_HEIGHT);
    const blend = (a: number, b: number) => Math.round(a + (b-a)*darkness);
    const fill = `rgba(${blend(75,167)},${blend(102,193)},${blend(119,211)},${(79-33*darkness)/255})`;
    const stroke = `rgba(${blend(232,201)},${blend(244,229)},${blend(249,252)},${(179-39*darkness)/255})`;
    for (const d of state.drops) {
      ctx.beginPath(); ctx.ellipse(d.x,d.y,d.size*.65,d.size*1.3,-.22,0,Math.PI*2);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = stroke; ctx.lineWidth = .9; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(d.x-d.size*.25,d.y-d.size*.6); ctx.lineTo(d.x-d.size*.45,d.y+d.size*.1); ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (const arm of WIPER_ARMS) {
      const a = bladeAngle(arm,state.position), dx = Math.cos(a), dy = Math.sin(a);
      ctx.strokeStyle = '#10161de6'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(arm.x,arm.y); ctx.lineTo(arm.x+dx*arm.radius,arm.y+dy*arm.radius); ctx.stroke();
      ctx.strokeStyle = '#343c43'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(arm.x+dx*35,arm.y+dy*35); ctx.lineTo(arm.x+dx*arm.radius,arm.y+dy*arm.radius); ctx.stroke();
    }
    // Mirror apertures are transparent DOM overlays over the main WebGL canvas.
    // Erase this separate glass layer there, so even a blade cannot obscure a mirror.
    for (const mirror of document.querySelectorAll('.mirror')) {
      const r = mirror.getBoundingClientRect();
      if (r.width && r.height) ctx.clearRect((r.left-rect.left)*GLASS_WIDTH/rect.width-2,(r.top-rect.top)*GLASS_HEIGHT/rect.height-2,r.width*GLASS_WIDTH/rect.width+4,r.height*GLASS_HEIGHT/rect.height+4);
    }
  }
}
