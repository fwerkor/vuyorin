import {Euler,Quaternion} from 'three';
import type {Car} from './drive.js';
import type {ClientInput,PlayerState} from './protocol.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';
import {clampWorld,wrapAngle} from './world.js';

export const MOTORCYCLE_ID=12000;
export interface Motorcycle extends Car {kind:'motorcycle';lean:number;wheelSpin:number}
export function createMotorcycle():Motorcycle{
  const x=-490,z=-2400,y=groundHeight(x,z)+.08;
  return {kind:'motorcycle',id:MOTORCYCLE_ID,x,y,z,yaw:0,q:[0,0,0,1],speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:0,shift:0,handbrake:true,wheels:[.36,.36,.36,.36],contact:15,vy:0,lean:0,wheelSpin:0};
}
export function nearbyMotorcycle(player:PlayerState,bike:{x:number;y:number;z:number}):boolean{
  return Math.hypot(player.x-bike.x,player.z-bike.z)<4.5&&Math.abs(player.y-bike.y-1.7)<1.8;
}
export class MotorcycleWorld{
  readonly bike=createMotorcycle();
  private yaw=0;
  private lean=0;
  private vertical=0;
  private angular=0;
  constructor(private physics:PhysicsRuntime){}
  toggle(player:PlayerState):{accepted:boolean;message?:string}{
    const b=this.bike;
    if(player.car===MOTORCYCLE_ID){
      if(b.driver!==player.id)return {accepted:false,message:'摩托正在由其他玩家驾驶'};
      if(Math.hypot(b.speed,b.lateral)>.65)return {accepted:false,message:'请先捏住制动，停稳后下车'};
      for(const side of [-1,1]){
        const x=b.x+Math.cos(b.yaw)*side*1.35,z=b.z-Math.sin(b.yaw)*side*1.35;
        const y=groundHeight(x,z)+1.7;
        if(!this.physics.canOccupy(x,y,z))continue;
        b.driver='';delete player.car;Object.assign(player,{x,z,y});this.physics.setActorPosition(player.id,player);return {accepted:true};
      }
      return {accepted:false,message:'下车侧空间不足'};
    }
    if(player.car!==undefined)return {accepted:false,message:'请先离开当前载具'};
    if(b.driver)return {accepted:false,message:'摩托正在由其他玩家驾驶'};
    if(!nearbyMotorcycle(player,b))return {accepted:false,message:'请走到摩托旁再按 F'};
    this.physics.removeActor(player.id);b.driver=player.id;player.car=MOTORCYCLE_ID;
    Object.assign(player,{x:b.x,y:b.y+1.7,z:b.z,yaw:this.yaw});return {accepted:true};
  }
  release(player:PlayerState){
    if(player.car!==MOTORCYCLE_ID||this.bike.driver!==player.id)return;
    this.bike.driver='';delete player.car;
    Object.assign(player,{x:this.bike.x,y:groundHeight(this.bike.x,this.bike.z)+1.7,z:this.bike.z});
    this.physics.setActorPosition(player.id,player);
  }
  step(input:ClientInput,dt:number,player:PlayerState){
    if(this.bike.driver!==player.id)return;
    this.advance(input,dt);
    Object.assign(player,{x:this.bike.x,y:this.bike.y+1.7,z:this.bike.z,yaw:this.yaw});
  }
  advance(input:ClientInput,dt:number){
    const b=this.bike,step=Math.min(.05,Math.max(0,dt));
    const brake=input.jump;
    const throttle=brake?0:input.forward;
    const reverse=b.speed*throttle<0;
    b.speed+=throttle*(reverse?7.2:3.8)*step;
    b.speed*=Math.exp(-step*(brake?4.8:.22+.018*Math.abs(b.speed)));
    b.speed=Math.max(-5,Math.min(20,b.speed));
    if(Math.abs(b.speed)<.015)b.speed=0;
    const steer=-input.strafe*.58/(1+Math.abs(b.speed)*.09);
    b.steer+=(steer-b.steer)*(1-Math.exp(-step*4));
    this.angular+=(b.steer*Math.max(0,Math.min(1.4,Math.abs(b.speed)*.22))*Math.sign(b.speed)-this.angular)*(1-Math.exp(-step*3.2));
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const nextX=clampWorld(b.x-Math.sin(this.yaw)*b.speed*step),nextZ=clampWorld(b.z-Math.cos(this.yaw)*b.speed*step);
    const front=groundHeight(nextX-Math.sin(this.yaw)*.9,nextZ-Math.cos(this.yaw)*.9);
    const back=groundHeight(nextX+Math.sin(this.yaw)*.9,nextZ+Math.cos(this.yaw)*.9);
    const slope=(back-front)/1.8;
    if(Math.abs(slope)<.82){
      b.x=nextX;b.z=nextZ;
      const ground=groundHeight(b.x,b.z)+.08;
      this.vertical+=(ground-b.y)*Math.min(18,6/step)*step-this.vertical*step*6;
      b.y+=this.vertical*step;b.vy=this.vertical;
    }else{b.speed*=-.16;this.angular*=.2;b.vy=0;}
    this.lean+=(Math.max(-.36,Math.min(.36,-this.angular*b.speed*.035))-this.lean)*(1-Math.exp(-step*5));
    const pitch=Math.atan(slope)*.55;
    b.q=new Quaternion().setFromEuler(new Euler(pitch,this.yaw,this.lean,'YXZ')).toArray();
    b.yaw=this.yaw;b.turn=this.angular;b.steer=b.steer;b.lean=this.lean;
    b.wheelSpin+=b.speed*step/.36;b.contact=15;b.handbrake=brake;b.lateral=0;
  }
}
