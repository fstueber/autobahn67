/** Independent walking controls. No driving keys or vehicle commands are active on foot. */
export class WalkingInput {
  enabled=false;
  private keys=new Set<string>();
  private buttons=new Map<number,string>();
  private lookPointer:number|undefined;
  private lookX=0; private lookY=0;
  private yawDelta=0;private pitchDelta=0;
  constructor(view:HTMLElement,controls:HTMLElement){
    const codes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
    window.addEventListener('keydown',e=>{if(this.enabled&&codes.includes(e.code)&&!(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)){e.preventDefault();this.keys.add(e.code);}});
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    for(const button of controls.querySelectorAll<HTMLButtonElement>('[data-walk]')){
      button.addEventListener('pointerdown',e=>{if(!this.enabled||e.button!==0)return;e.preventDefault();button.setPointerCapture(e.pointerId);this.buttons.set(e.pointerId,button.dataset.walk!);});
      for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)button.addEventListener(type,e=>this.buttons.delete(e.pointerId));
      button.addEventListener('keydown',e=>{if(this.enabled&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();this.keys.add(button.dataset.walk!);}});
      button.addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')this.keys.delete(button.dataset.walk!);});
      button.addEventListener('blur',()=>this.keys.delete(button.dataset.walk!));
    }
    view.addEventListener('pointerdown',e=>{if(!this.enabled||this.lookPointer!==undefined||e.button!==0)return;this.lookPointer=e.pointerId;this.lookX=e.clientX;this.lookY=e.clientY;view.setPointerCapture(e.pointerId);});
    view.addEventListener('pointermove',e=>{if(!this.enabled||e.pointerId!==this.lookPointer)return;this.yawDelta-=(e.clientX-this.lookX)*.005;this.pitchDelta-=(e.clientY-this.lookY)*.005;this.lookX=e.clientX;this.lookY=e.clientY;});
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)view.addEventListener(type,e=>{if(e.pointerId===this.lookPointer)this.lookPointer=undefined;});
  }
  clear():void{this.keys.clear();this.buttons.clear();this.lookPointer=undefined;this.yawDelta=this.pitchDelta=0;}
  read(dt:number){const has=(...k:string[])=>k.some(key=>this.keys.has(key)||[...this.buttons.values()].includes(key));const value={forward:Number(has('KeyW','ArrowUp','forward'))-Number(has('KeyS','ArrowDown','back')),side:Number(has('KeyD','right'))-Number(has('KeyA','left')),yaw:this.yawDelta+(Number(has('ArrowLeft'))-Number(has('ArrowRight')))*1.8*dt,pitch:this.pitchDelta};this.yawDelta=this.pitchDelta=0;return value;}
}
