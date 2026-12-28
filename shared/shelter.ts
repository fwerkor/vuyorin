export const lodge={x:-510,z:-2440,y:113};
export const REST_POINT={x:lodge.x+6.5,z:lodge.z-1.65};
export function shelterAt(x:number,z:number):boolean{
  return Math.abs(x-lodge.x)<12.8&&Math.abs(z-lodge.z)<8.5;
}
export function shelterFloor(height:number):number{return height+.22;}
export function canRest(x:number,z:number):boolean{
  return shelterAt(x,z)&&Math.hypot(x-REST_POINT.x,z-REST_POINT.z)<2.4;
}
