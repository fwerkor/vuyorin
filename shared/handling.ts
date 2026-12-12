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
export function integrateCar(c:Car,m:ClientInput,h:number){
  const v=c.speed,s=Math.abs(v),dir=Math.sign(v);
  const steer=-m.strafe*.578/(1+.0039*s*s);
  c.steer=approach(c.steer,steer,h*(m.strafe?1.44:2.26));
  const brake=m.forward*v<0;
  const throttle=brake||m.jump?0:Math.abs(m.forward);
  const ratios=[3.63,2.29,1.57,1.19,.96,.78];
  const rpm=(g:number)=>s*ratios[g]*104;
  if(c.shift>0)c.shift=Math.max(0,c.shift-h);
  else if(v<0)c.gear=0;
  else if(c.gear<5&&rpm(c.gear)>5500){c.gear++;c.shift=.23;}
  else if(c.gear>0&&rpm(c.gear)<2080){c.gear--;c.shift=.15;}
  const target=Math.max(820+throttle*680,rpm(c.gear));
  c.rpm+=(Math.min(6700,target)-c.rpm)*(1-Math.exp(-h*12));
  const torque=1-.22*((c.rpm-3700)/3250)**2;
  const acceleration=(m.forward<0?3.45:6.4*ratios[c.gear]/ratios[0])*torque;
  const drag=.16+.00047*s*s+(throttle?0:.28+.022*s);
  const decel=m.jump?5.35:brake?9.4:0;
  c.speed=approach(v,0,h*(drag+decel));
  if(throttle&&c.shift<=.05)c.speed+=h*acceleration*m.forward;
  c.speed=Math.max(-10,Math.min(48,c.speed));

  const lf=1.18,lr=1.54,mass=1510;
  // Limited rear grip lets a locked rear axle slide under lateral load.
  const frontSlip=c.steer*dir-Math.atan2(c.lateral+lf*c.turn,Math.max(s,3));
  const rearSlip=-Math.atan2(c.lateral-lr*c.turn,Math.max(s,3));
  const front=8140*Math.tanh(10.4*frontSlip);
  const rear=(m.jump?1130:6590)*Math.tanh(14*rearSlip);
  const linear=c.lateral+h*((front+rear)/mass-c.turn*v);
  const spin=c.turn+h*(lf*front-lr*rear)/2450;
  const weight=Math.min(1,Math.max(0,(s-2)/4));
  const slow=v*Math.tan(c.steer)/(lf+lr);
  c.turn=clamp(slow+(spin-slow)*weight,1.92);
  c.lateral=clamp(lr*slow+(linear-lr*slow)*weight,Math.min(s*.84,11));
  c.speed=approach(c.speed,0,h*.04*Math.abs(c.lateral*c.turn));
  if(Math.abs(c.speed)<.035&&!throttle)c.speed=c.turn=c.lateral=0;
  c.handbrake=m.jump;
}
