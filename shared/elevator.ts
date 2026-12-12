import {HALO_LEVELS,HALO_LIFT,haloFloorIndex} from './halo.js';
export interface Cabin {from:number;to:number;elapsed:number;duration:number}
export const idleCabin=():Cabin=>({from:0,to:0,elapsed:0,duration:0});
const doorTime=1.18;
export function cabinPose(c:Cabin){
  const t=Math.max(0,Math.min(1,(c.elapsed-doorTime)/(c.duration-2*doorTime)));
  const y=HALO_LEVELS[c.from]+(HALO_LEVELS[c.to]-HALO_LEVELS[c.from])*t*t*(3-2*t);
  const door=c.duration?Math.max(0,1-Math.min(c.elapsed,c.duration-c.elapsed)/doorTime):1;
  return {y,door,level:t<.5?c.from:c.to};
}
export function advanceCabin(c:Cabin,dt:number){
  if(!c.duration)return;
  c.elapsed=Math.min(c.duration,c.elapsed+dt);
  if(c.elapsed>=c.duration){
    c.from=c.to;c.elapsed=c.duration=0;
  }
}
type Person={x:number;y:number;z:number};
export function inside(x:number,z:number){
  return Math.abs(x-HALO_LIFT.x)<1.56 && Math.abs(z-HALO_LIFT.z)<1.55;
}
export function atLanding(x:number,z:number,feet:number){
  return Math.abs(x-HALO_LIFT.x)<1.8 && z-HALO_LIFT.z>=1.55 && z-HALO_LIFT.z<4.2 &&
    Math.abs(feet-HALO_LEVELS[haloFloorIndex(feet)])<.22;
}
// Server validates a call from the landing or a destination from aboard.
export function requestCabin(c:Cabin,p:Person,floor:number,people:Person[]){
  if(c.duration||!Number.isInteger(floor)||floor<0||floor>2||floor===c.from)return false;
  if(inside(p.x,p.z)){
    if(Math.abs(p.y-HALO_LEVELS[c.from])>.2)return false;
  }else if(!atLanding(p.x,p.z,p.y)||haloFloorIndex(p.y)!==floor)return false;
  if(people.some(a=>Math.abs(a.x-HALO_LIFT.x)<1.16 &&
      Math.abs(a.z-HALO_LIFT.z-1.55)<.43 && Math.abs(a.y-HALO_LEVELS[c.from])<2))return false;
  c.to=floor;c.elapsed=0;
  c.duration=2*doorTime+Math.max(3,Math.abs(HALO_LEVELS[floor]-HALO_LEVELS[c.from])/5.6);
  return true;
}
