export type RenderMode='menu'|'play'|'map'|'hidden';
/** Menu preparation is CPU/worker work; only its completed preview needs a GPU draw. */
export function shouldRenderFrame(mode:RenderMode,lastRender:number,now:number,slowGpu:boolean,previewPending=false):boolean{
  if(mode==='map'||mode==='hidden')return false;
  if(mode==='menu')return previewPending;
  void slowGpu;
  // Slow devices must not be held to an artificial 12.5 FPS. Let the browser
  // present frames as quickly as its real rendering budget permits.
  return true;
}
export function coastalArchitectureVisible(x:number,z:number,frontier:boolean):boolean{
  return !frontier&&z> -2100&&Math.abs(x)<2700;
}
