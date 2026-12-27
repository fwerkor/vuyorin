import {parking} from './boulevard.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';
import {VehicleWorld} from './vehicle-world.js';
import type {ClientInput,PlayerState} from './protocol.js';

export type Four=[number,number,number,number];
export interface Car {
  id:number;x:number;y:number;z:number;yaw:number;q:Four;
  speed:number;steer:number;driver:string;turn:number;lateral:number;gear:number;
  rpm:number;shift:number;handbrake:boolean;wheels:Four;contact:number;vy:number;
}
export function fleet():Car[]{
  const locations=[...parking.map(({x,z,yaw})=>({x,z,yaw}))];
  // Every major outpost has an actual drivable vehicle, not a decorative prop.
  for(const [x,z,yaw] of [[-490,-2415,0],[-2042,-2092,1.5],[2120,-2980,0],[2620,-4170,.1],[447,-5585,0]])
    locations.push({x,z,yaw});
  return locations.map(({x,z,yaw},id)=>({id,x,y:groundHeight(x,z),z,yaw,q:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],
    speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:820,shift:0,handbrake:false,
    wheels:[.355,.355,.355,.355],contact:15,vy:0}));
}
export function closestCar(cars:Car[],p:{x:number;y:number;z:number}){
  let best:Car|undefined,d=3.25;
  for(const c of cars){
    const r=Math.hypot(c.x-p.x,c.z-p.z);
    if(!c.driver&&Math.hypot(c.speed,c.lateral,c.vy)<.55&&r<d&&Math.abs(p.y-c.y-1.7)<1.22){best=c;d=r;}
  }
  return best;
}
export interface Driver {player:PlayerState;input:ClientInput}
export class Garage{
  cars=fleet();
  changed=new Set<Car>();
  private sim:VehicleWorld;
  constructor(private physics:PhysicsRuntime){
    this.sim=new VehicleWorld(physics);
  }
  release(p:PlayerState){
    if(p.car===undefined)return;
    const c=this.cars[p.car];
    c.driver='';delete p.car;
    this.sim.park(c);
  }
  toggle(p:PlayerState){
    if(p.car===undefined){
      const c=closestCar(this.cars,p);
      if(!c||!this.physics.clearDoor(c,p))return false;
      this.physics.removeActor(p.id);
      c.driver=p.id;p.car=c.id;this.changed.add(c);
      this.sim.start(c);
      Object.assign(p,{x:c.x,z:c.z,y:c.y+1.7,yaw:c.yaw});return true;
    }
    const c=this.cars[p.car];
    if(Math.hypot(c.speed,c.lateral,c.vy)>.55||!c.contact)return false;
    for(const side of [-1,1])for(const offset of [0,1,-1]){
      const x=c.x+Math.cos(c.yaw)*side*1.72+Math.sin(c.yaw)*offset;
      const z=c.z-Math.sin(c.yaw)*side*1.72+Math.cos(c.yaw)*offset;
      const y=groundHeight(x,z)+1.7;
      if(Math.abs(y-c.y-1.7)>1.2||!this.physics.canOccupy(x,y,z)||!this.physics.clearDoor(c,{x,z}))continue;
      this.release(p);Object.assign(p,{x,z,y});
      this.physics.setActorPosition(p.id,p);return true;
    }
    return false;
  }
  step(p:PlayerState,input:ClientInput,dt:number){this.advance([{player:p,input}],dt);}
  advance(drivers:Driver[],dt:number){
    this.sim.step(drivers,dt);
    for(const {player:p} of drivers){
      const c=this.cars[p.car!];
      Object.assign(p,{x:c.x,y:c.y+1.7,z:c.z,yaw:c.yaw});
    }
  }
}
