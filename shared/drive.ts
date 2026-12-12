import {integrateCar} from './handling.js';
import {parking,streetY} from './boulevard.js';
import {wrapAngle,isCity} from './world.js';
import type {ClientInput,PlayerState} from './protocol.js';
import type {PhysicsRuntime} from './physics.js';

export interface Car {id:number;x:number;z:number;yaw:number;speed:number;steer:number;driver:string;turn:number;lateral:number;gear:number;rpm:number;shift:number;handbrake:boolean}
export function fleet():Car[]{
  return parking.map(({x,z,yaw},id)=>({id,x,z,yaw,speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:820,shift:0,handbrake:false}));
}
export function closestCar(cars:Car[],p:{x:number;y:number;z:number}){
  if(Math.abs(p.y-streetY-1.7)>.85)return;
  let best:Car|undefined,d=3.25;
  for(const c of cars){
    const r=Math.hypot(c.x-p.x,c.z-p.z);
    if(!c.driver&&r<d){best=c;d=r;}
  }
  return best;
}
export function drive(c:Car,m:ClientInput,dt:number,physics:PhysicsRuntime){
  const n=Math.max(1,Math.ceil(dt*Math.max(100,Math.hypot(c.speed,c.lateral)/.17)));
  const h=dt/n;
  for(let k=0;k<n;k++){
    integrateCar(c,m,h);
    const yaw=wrapAngle(c.yaw+c.turn*h);
    const x=c.x-h*(Math.sin(yaw)*c.speed+Math.cos(yaw)*c.lateral);
    const z=c.z-h*(Math.cos(yaw)*c.speed-Math.sin(yaw)*c.lateral);
    if(!isCity(x-2.5,z-2.5)||!isCity(x+2.5,z+2.5)||physics.carBlocked(c.id,x,z,yaw)){
      c.speed=c.turn=c.lateral=0;break;
    }
    Object.assign(c,{x,z,yaw});
  }
  physics.placeCar(c);
}
export class Garage{
  cars=fleet();
  changed=new Set<Car>();
  constructor(private physics:PhysicsRuntime){}
  release(p:PlayerState){
    if(p.car===undefined)return;
    const c=this.cars[p.car];
    c.driver='';c.speed=c.steer=c.turn=c.lateral=c.shift=c.gear=0;c.rpm=820;c.handbrake=false;delete p.car;
  }
  toggle(p:PlayerState){
    if(p.car===undefined){
      const c=closestCar(this.cars,p);
      if(!c||!this.physics.clearDoor(c,p))return false;
      this.physics.removeActor(p.id);
      c.driver=p.id;p.car=c.id;this.changed.add(c);
      Object.assign(p,{x:c.x,z:c.z,y:streetY+1.7,yaw:c.yaw});return true;
    }
    const c=this.cars[p.car];
    if(Math.abs(c.speed)>.55)return false;
    for(const side of [-1,1])for(const offset of [0,1,-1]){
      const x=c.x+Math.cos(c.yaw)*side*1.72+Math.sin(c.yaw)*offset;
      const z=c.z-Math.sin(c.yaw)*side*1.72+Math.cos(c.yaw)*offset;
      if(!this.physics.canOccupy(x,streetY+1.7,z)||!this.physics.clearDoor(c,{x,z}))continue;
      this.release(p);Object.assign(p,{x,z,y:streetY+1.7});
      this.physics.setActorPosition(p.id,p);return true;
    }
    return false;
  }
  step(p:PlayerState,m:ClientInput,dt:number){
    const c=this.cars[p.car!];
    drive(c,m,dt,this.physics);
    Object.assign(p,{x:c.x,z:c.z,yaw:c.yaw});
  }
}
