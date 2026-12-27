/** Frame scheduling stays separate from GPU timings: UI and simulation must never wait for the next draw. */
export function shouldRenderFrame(mode:'menu'|'play'|'map'|'hidden',lastRender:number,now:number,slowGpu:boolean,previewDrawn=false):boolean{
  if(mode==='map'||mode==='hidden')return false;
  if(mode==='menu'&&previewDrawn)return false;
  const interval=mode==='menu'?0:(slowGpu?80:0);
  return now-lastRender>=interval;
}
export function coastalArchitectureVisible(x:number,z:number,frontier:boolean):boolean{
  // The authored coast ends north of the mountain pass. Distant city facades
  // are not drawn across the entire continent just because they share a scene.
  return !frontier&&z> -2100&&Math.abs(x)<2700;
}
