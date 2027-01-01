import {EYE_HEIGHT,groundHeight} from './physics.js';
import {inside,cabinPose,atLanding,type Cabin} from './elevator.js';
import {WORLD_LIMIT} from './world.js';

export interface ReportedPose {x:number;y:number;z:number;vy:number;grounded:boolean}

/** Validate a browser's already-simulated pose without re-simulating its input.
 * Small latency-dependent position differences are expected; implausible travel
 * or unsupported geometry is rejected. The server remains the collision owner
 * for entering vehicles, spawning and exceptional corrections. */
export function plausiblePlayerPose(
  previous:Pick<ReportedPose,'x'|'y'|'z'>, pose:ReportedPose,
  elapsedSeconds:number, cabin:Cabin, canOccupy:(x:number,y:number,z:number)=>boolean,
):boolean {
  if(![pose.x,pose.y,pose.z,pose.vy].every(Number.isFinite))return false;
  if(Math.abs(pose.x)>WORLD_LIMIT||Math.abs(pose.z)>WORLD_LIMIT||pose.y< -200||pose.y>3000)return false;
  const elapsed=Math.min(Math.max(elapsedSeconds,0),.5);
  const horizontal=Math.hypot(pose.x-previous.x,pose.z-previous.z);
  // The generous bound covers one stalled browser callback, not a teleport.
  if(horizontal>9.5*elapsed+1.2)return false;
  const feet=pose.y-EYE_HEIGHT;
  if(inside(pose.x,pose.z)){
    const floor=inside(previous.x,previous.z)?cabinPose(cabin).y:atLanding(pose.x,feet,pose.z);
    if(typeof floor!=='number'||Math.abs(feet-floor)>1.5)return false;
  }else{
    const floor=groundHeight(pose.x,pose.z);
    // Authored streets and terrain collision meshes have different support
    // offsets. Rapier's capsule query below is the actual occupancy check.
    if(pose.grounded&&Math.abs(feet-floor)>3)return false;
    if(!pose.grounded&&(feet<floor-1.2||Math.abs(pose.vy)>24))return false;
  }
  return canOccupy(pose.x,pose.y,pose.z);
}
