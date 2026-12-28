import {Euler,Quaternion,Vector3} from 'three';
import type {Car} from './drive.js';
import type {ClientInput,PlayerState} from './protocol.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';
import {clampWorld,wrapAngle} from './world.js';

export const HELICOPTER_ID=11000;
export interface Helicopter extends Car {kind:'helicopter';rotor:number;collective:number;landed:boolean}
export function createHelicopter():Helicopter{
  const x=-462,z=-2440,y=groundHeight(x,z)+.1;
  return {kind:'helicopter',id:HELICOPTER_ID,x,y,z,yaw:0,q:[0,0,0,1],speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:0,shift:0,handbrake:true,wheels:[0,0,0,0],contact:15,vy:0,rotor:0,collective:0,landed:true};
}
export function nearbyAircraft(player:PlayerState,aircraft:{x:number;y:number;z:number}):boolean{
  return Math.hypot(player.x-aircraft.x,player.z-aircraft.z)<7&&Math.abs(player.y-aircraft.y-1.7)<2.7;
}
export class HelicopterWorld{
  readonly aircraft=createHelicopter();
  private velocity=new Vector3();
  private yaw=0;
  private angular=0;
  private clock=0;
  constructor(private physics:PhysicsRuntime){}
  toggle(player:PlayerState):{accepted:boolean;message?:string}{
    const a=this.aircraft;
    if(player.car===HELICOPTER_ID){
      if(a.driver!==player.id)return {accepted:false,message:'直升机正在由其他玩家驾驶'};
      if(!a.landed||Math.abs(a.vy)>.45)return {accepted:false,message:'请先降落并停稳，再离开驾驶舱'};
      const side=new Vector3(2.8,0,0).applyQuaternion(new Quaternion(...a.q));
      const exit={x:a.x+side.x,z:a.z+side.z,y:groundHeight(a.x+side.x,a.z+side.z)+1.7};
      if(!this.physics.canOccupy(exit.x,exit.y,exit.z))return {accepted:false,message:'舱门侧空间不足，请移到开阔停机坪'};
      a.driver='';delete player.car;Object.assign(player,exit);this.physics.setActorPosition(player.id,player);return {accepted:true};
    }
    if(player.car!==undefined)return {accepted:false,message:'请先离开当前载具'};
    if(a.driver)return {accepted:false,message:'直升机正在由其他玩家驾驶'};
    if(!nearbyAircraft(player,a))return {accepted:false,message:'请走到停机坪舱门旁'};
    this.physics.removeActor(player.id);a.driver=player.id;player.car=HELICOPTER_ID;
    Object.assign(player,{x:a.x,y:a.y+1.7,z:a.z,yaw:this.yaw});return {accepted:true};
  }
  release(player:PlayerState){
    if(player.car!==HELICOPTER_ID||this.aircraft.driver!==player.id)return;
    this.aircraft.driver='';delete player.car;
    const a=this.aircraft;
    Object.assign(player,{x:a.x,y:groundHeight(a.x,a.z)+1.7,z:a.z});
    this.physics.setActorPosition(player.id,player);
  }
  step(input:ClientInput,dt:number,player:PlayerState){
    if(this.aircraft.driver!==player.id)return;
    this.advance(input,dt);
    Object.assign(player,{x:this.aircraft.x,y:this.aircraft.y+1.7,z:this.aircraft.z,yaw:this.yaw});
  }
  advance(input:ClientInput,dt:number){
    const a=this.aircraft,step=Math.min(.05,Math.max(0,dt));
    const floor=groundHeight(a.x,a.z)+.10;
    const lift=(input.jump?1:0)-(input.interact?1:0);
    a.collective+=(lift-a.collective)*(1-Math.exp(-step*2.6));
    const grounded=a.y<=floor+.06&&a.vy<=.12;
    const desiredY=grounded&&lift===0?floor:a.y+a.collective*4.8*step;
    const maxY=Math.max(floor+85,groundHeight(a.x,a.z)+85);
    const targetY=Math.min(maxY,Math.max(floor,desiredY));
    a.vy=Math.max(-5.5,Math.min(5,(targetY-a.y)/Math.max(step,.001)));
    a.y+=(targetY-a.y)*(1-Math.exp(-step*3.2));
    if(a.y<=floor+.001&&lift<=0&&a.vy<=0){a.y=floor;a.vy=0;}
    const flying=a.y>floor+.3;
    const throttle=a.landed?0:input.forward;
    const forward=new Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
    const right=new Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
    if(flying){
      this.velocity.addScaledVector(forward,throttle*4.6*step);
      this.velocity.addScaledVector(right,input.strafe*2.1*step);
      this.velocity.multiplyScalar(Math.exp(-step*.6));
    }else this.velocity.multiplyScalar(Math.exp(-step*5));
    const steer=-input.strafe*.7;
    a.steer+=(steer-a.steer)*(1-Math.exp(-step*3));
    this.angular+=(a.steer-this.angular)*(1-Math.exp(-step*2));
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const nextX=clampWorld(a.x+this.velocity.x*step),nextZ=clampWorld(a.z+this.velocity.z*step);
    const nextFloor=groundHeight(nextX,nextZ)+.10;
    const clearance=nextFloor+2.1;
    const descendingLanding=a.vy<=0&&a.y<=nextFloor+2.5&&a.y>=nextFloor;
    if(a.y>=clearance||descendingLanding){a.x=nextX;a.z=nextZ;}
    else{this.velocity.multiplyScalar(-.08);a.y=Math.max(a.y,clearance);}
    const contactFloor=groundHeight(a.x,a.z)+.10;
    if(a.y<=floor+.02&&a.vy<=0){a.y=floor;a.vy=0;a.collective=0;}
    a.landed=a.y<=contactFloor+.38&&Math.abs(a.vy)<.45&&this.velocity.length()<.5;
    a.speed=this.velocity.dot(forward);a.lateral=this.velocity.dot(right);
    const pitch=flying?Math.max(-.14,Math.min(.14,-throttle*.045)):0;
    const roll=flying?-input.strafe*.08:0;
    a.q=new Quaternion().setFromEuler(new Euler(pitch,this.yaw,roll,'YXZ')).toArray();
    a.turn=this.angular;a.yaw=this.yaw;a.vy=Number.isFinite(a.vy)?a.vy:0;
    this.clock+=step;a.rotor=this.clock*(a.driver?28:1.2);a.handbrake=!flying;
  }
}
