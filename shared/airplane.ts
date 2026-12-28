import {Euler,Quaternion,Vector3} from 'three';
import type {Car} from './drive.js';
import type {ClientInput,PlayerState} from './protocol.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';
import {clampWorld,wrapAngle} from './world.js';
import {AIRSTRIP} from './airstrip.js';

export const AIRPLANE_ID=14000;
export interface Airplane extends Car {kind:'airplane';propeller:number;flaps:number;landed:boolean}
export function createAirplane():Airplane{
  const x=AIRSTRIP.x,z=AIRSTRIP.startZ+6,y=groundHeight(x,z)+.10;
  return {kind:'airplane',id:AIRPLANE_ID,x,y,z,yaw:0,q:[0,0,0,1],speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:0,shift:0,handbrake:true,wheels:[.24,.24,.24,.24],contact:15,vy:0,propeller:0,flaps:0,landed:true};
}
export function nearbyAirplane(player:PlayerState,plane:{x:number;y:number;z:number}):boolean{
  return Math.hypot(player.x-plane.x,player.z-plane.z)<7.5&&Math.abs(player.y-plane.y-1.7)<3.5;
}
export class AirplaneWorld{
  readonly plane=createAirplane();
  private yaw=0;
  private angular=0;
  private vertical=0;
  private clock=0;
  constructor(private physics:PhysicsRuntime){}
  toggle(player:PlayerState):{accepted:boolean;message?:string}{
    const a=this.plane;
    if(player.car===AIRPLANE_ID){
      if(a.driver!==player.id)return {accepted:false,message:'固定翼飞机正在由其他玩家驾驶'};
      if(!a.landed||Math.abs(a.speed)>.5||Math.abs(a.vy)>.5)return {accepted:false,message:'请先降落并刹车停稳，再离开驾驶舱'};
      const side=new Vector3(2.9,0,0).applyQuaternion(new Quaternion(...a.q));
      const exit={x:a.x+side.x,z:a.z+side.z,y:groundHeight(a.x+side.x,a.z+side.z)+1.7};
      if(!this.physics.canOccupy(exit.x,exit.y,exit.z))return {accepted:false,message:'舱门侧空间不足，请停到开阔跑道'};
      a.driver='';delete player.car;Object.assign(player,exit);this.physics.setActorPosition(player.id,player);return {accepted:true};
    }
    if(player.car!==undefined)return {accepted:false,message:'请先离开当前载具'};
    if(a.driver)return {accepted:false,message:'固定翼飞机正在由其他玩家驾驶'};
    if(!nearbyAirplane(player,a))return {accepted:false,message:'请走到草地跑道驾驶舱旁'};
    this.physics.removeActor(player.id);a.driver=player.id;player.car=AIRPLANE_ID;
    Object.assign(player,{x:a.x,y:a.y+1.7,z:a.z,yaw:this.yaw});return {accepted:true};
  }
  release(player:PlayerState){
    if(player.car!==AIRPLANE_ID||this.plane.driver!==player.id)return;
    this.plane.driver='';delete player.car;
    const a=this.plane;Object.assign(player,{x:a.x,y:groundHeight(a.x,a.z)+1.7,z:a.z});
    this.physics.setActorPosition(player.id,player);
  }
  step(input:ClientInput,dt:number,player:PlayerState){
    if(this.plane.driver!==player.id)return;
    this.advance(input,dt);
    Object.assign(player,{x:this.plane.x,y:this.plane.y+1.7,z:this.plane.z,yaw:this.yaw});
  }
  advance(input:ClientInput,dt:number){
    const a=this.plane,step=Math.min(.05,Math.max(0,dt));
    const onGroundStrip=Math.abs(a.x-AIRSTRIP.x)<AIRSTRIP.width/2&&a.z<=AIRSTRIP.startZ&&a.z>=AIRSTRIP.endZ;
    const floor=onGroundStrip?AIRSTRIP.height+.22:groundHeight(a.x,a.z)+.10;
    const nearGround=a.y<=floor+.5;
    const brake=input.jump&&nearGround;
    const throttle=brake?0:input.forward;
    a.speed+=throttle*(a.speed*throttle<0?4.8:3.1)*step;
    a.speed*=Math.exp(-step*(brake?3.2:a.landed?.035:.018));
    a.speed=Math.max(-3,Math.min(48,a.speed));
    if(Math.abs(a.speed)<.012)a.speed=0;
    const targetSteer=-input.strafe*(a.landed?.48:.55);
    a.steer+=(targetSteer-a.steer)*(1-Math.exp(-step*2.8));
    const turn=a.steer*Math.max(0,Math.min(1,Math.abs(a.speed)/9))*Math.sign(a.speed);
    this.angular+=(turn-this.angular)*(1-Math.exp(-step*2.2));
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const lift=Math.max(0,Math.min(1,(a.speed-12)/10));
    const flying=lift>0&&!nearGround;
    a.flaps+=(lift-a.flaps)*(1-Math.exp(-step*3));
    const desiredVertical=flying?Math.max(-4.8,Math.min(5.2,lift*2.2-(input.interact?4.8:0))):Math.max(0,(lift-.18)*3.5);
    this.vertical+=(desiredVertical-this.vertical)*(1-Math.exp(-step*1.7));
    a.vy=this.vertical;
    const nextX=clampWorld(a.x-Math.sin(this.yaw)*a.speed*step),nextZ=clampWorld(a.z-Math.cos(this.yaw)*a.speed*step);
    const nextFloor=groundHeight(nextX,nextZ)+.10;
    const onRunway=Math.abs(nextX-AIRSTRIP.x)<AIRSTRIP.width/2&&nextZ<=AIRSTRIP.startZ&&nextZ>=AIRSTRIP.endZ;
    const floorY=onRunway?AIRSTRIP.height+.22:nextFloor;
    const nextY=a.y+this.vertical*step;
    const canLand=nextY<=floorY+.03&&this.vertical<=0&&a.speed<15;
    const clearingGround=a.vy>0&&a.y>=floorY-.1;
    if(nextY>=floorY||canLand||clearingGround){a.x=nextX;a.z=nextZ;}
    else{a.speed*=.72;a.vy=0;this.vertical=0;a.y=nextFloor;}
    const airborne=a.y>nextFloor+.35;
    if(canLand){a.y=nextFloor;this.vertical=0;a.vy=0;}
    else{a.y=Math.max(nextFloor,nextY);}
    a.landed=a.y<=floor+.22&&Math.abs(a.vy)<.5;
    if(a.y<=floor+.001&&a.vy<=0&&desiredVertical<=0){a.y=floor;a.vy=0;this.vertical=0;}
    const pitch=flying?Math.max(-.12,Math.min(.18,this.vertical*.018)):Math.max(-.07,Math.min(.07,lift*.065));
    const roll=flying?Math.max(-.36,Math.min(.36,-a.steer*Math.min(1,Math.abs(a.speed)/18))):0;
    a.q=new Quaternion().setFromEuler(new Euler(pitch,this.yaw,roll,'YXZ')).toArray();
    a.yaw=this.yaw;a.turn=this.angular;a.lateral=0;a.handbrake=brake;
    this.clock+=step;a.propeller=this.clock*(a.driver?48:1.5);
  }
}
