import {wrapAngle} from './world.js';
import type {Car} from './drive.js';
import type {ClientInput} from './protocol.js';

export function blendHeading(from:number,to:number,alpha:number){
  return wrapAngle(from+wrapAngle(to-from)*alpha);
}
export function recenter(angle:number,speed:number,idleSeconds:number,dt:number){
  if(idleSeconds<1.35||Math.abs(speed)<.6)return angle;
  const gain=Math.min(2.45,.85+.13*Math.abs(speed));
  return angle*Math.exp(-dt*gain);
}
const clamp=(v:number,max:number)=>Math.max(-max,Math.min(max,v));
function approach(a:number,b:number,d:number){return a+clamp(b-a,d);}

// Local axes: +speed forward, +lateral left. Axle forces are in newtons.
export function transmission(c:Car,m:ClientInput,h:number){
  const v=c.speed,s=Math.abs(v);
  const steer=-m.strafe*.578/(1+.0039*s*s);
  c.steer=approach(c.steer,steer,h*(m.strafe?1.44:2.26));
  const brake=m.forward*v<-.08;
  const throttle=brake||m.jump?0:Math.abs(m.forward);
  const ratios=[3.63,2.29,1.57,1.19,.96,.78];
  const rpm=(g:number)=>s*ratios[g]*104;
  if(c.shift>0)c.shift=Math.max(0,c.shift-h);
  else if(v<-.08)c.gear=0;
  else if(c.gear<5&&rpm(c.gear)>5500){c.gear++;c.shift=.23;}
  else if(c.gear>0&&rpm(c.gear)<2080){c.gear--;c.shift=.15;}
  const target=Math.max(820+throttle*680,rpm(c.gear));
  c.rpm+=(Math.min(6700,target)-c.rpm)*(1-Math.exp(-h*12));
  const torque=1-.22*((c.rpm-3700)/3250)**2;
  const acceleration=(m.forward<0?3.45:6.4*ratios[c.gear]/ratios[0])*torque;
  c.handbrake=m.jump;
  const drive=throttle&&c.shift<=.05&&(m.forward>0?v<48:v> -10)?acceleration*m.forward:0;
  return {drive,brake,coast:!throttle};
}
