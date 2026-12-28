import {Euler,Quaternion,Vector3} from 'three';
import type {Car} from './drive.js';
import type {ClientInput,PlayerState} from './protocol.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';
import {clampWorld,wrapAngle} from './world.js';

export const EXCAVATOR_ID=13000;
export const LOAD_SITE={x:2118,z:-2978};
export const DUMP_SITE={x:2118,z:-2990};
export interface Excavator extends Car {kind:'excavator';boom:number;bucket:number;loaded:boolean;trackPhase:number}
export function createExcavator():Excavator{
  const x=2118,z=-2974,y=groundHeight(x,z)+.08;
  return {kind:'excavator',id:EXCAVATOR_ID,x,y,z,yaw:0,q:[0,0,0,1],speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:0,shift:0,handbrake:true,wheels:[.3,.3,.3,.3],contact:15,vy:0,boom:.35,bucket:0,loaded:false,trackPhase:0};
}
export function nearbyExcavator(player:PlayerState,machine:{x:number;y:number;z:number}):boolean{
  return Math.hypot(player.x-machine.x,player.z-machine.z)<6.5&&Math.abs(player.y-machine.y-1.7)<2.8;
}
export function bucketPosition(machine:Pick<Excavator,'x'|'y'|'z'|'yaw'|'boom'|'bucket'>):Vector3{
  return new Vector3(0,.35+machine.boom*2.5,-3.5-machine.boom*.5).applyAxisAngle(new Vector3(0,1,0),machine.yaw).add(new Vector3(machine.x,machine.y,machine.z));
}
export class ExcavatorWorld{
  readonly machine=createExcavator();
  readonly stone={x:LOAD_SITE.x,y:groundHeight(LOAD_SITE.x,LOAD_SITE.z)+.35,z:LOAD_SITE.z,visible:true};
  private yaw=0;
  private angular=0;
  constructor(private physics:PhysicsRuntime){}
  toggle(player:PlayerState):{accepted:boolean;message?:string}{
    const m=this.machine;
    if(player.car===EXCAVATOR_ID){
      if(m.driver!==player.id)return {accepted:false,message:'挖掘机正在由其他玩家操作'};
      if(Math.abs(m.speed)>.45)return {accepted:false,message:'请停稳履带后下车'};
      const x=m.x+Math.cos(m.yaw)*3.1,z=m.z-Math.sin(m.yaw)*3.1,y=groundHeight(x,z)+1.7;
      if(!this.physics.canOccupy(x,y,z))return {accepted:false,message:'驾驶室侧空间不足'};
      m.driver='';delete player.car;Object.assign(player,{x,y,z});this.physics.setActorPosition(player.id,player);return {accepted:true};
    }
    if(player.car!==undefined)return {accepted:false,message:'请先离开当前载具'};
    if(m.driver)return {accepted:false,message:'挖掘机正在由其他玩家操作'};
    if(!nearbyExcavator(player,m))return {accepted:false,message:'请走到施工区挖掘机驾驶室旁'};
    this.physics.removeActor(player.id);m.driver=player.id;player.car=EXCAVATOR_ID;
    Object.assign(player,{x:m.x,y:m.y+1.7,z:m.z,yaw:this.yaw});return {accepted:true};
  }
  release(player:PlayerState){
    if(player.car!==EXCAVATOR_ID||this.machine.driver!==player.id)return;
    this.machine.driver='';delete player.car;
    Object.assign(player,{x:this.machine.x,y:groundHeight(this.machine.x,this.machine.z)+1.7,z:this.machine.z});
    this.physics.setActorPosition(player.id,player);
  }
  operate(player:PlayerState):{accepted:boolean;message?:string}{
    const m=this.machine;
    if(m.driver!==player.id||player.car!==EXCAVATOR_ID)return {accepted:false,message:'请先进入挖掘机驾驶室'};
    if(Math.abs(m.speed)>.4)return {accepted:false,message:'装卸石料前请停稳机械'};
    const bucket=bucketPosition(m);
    if(m.loaded){
      if(Math.hypot(bucket.x-DUMP_SITE.x,bucket.z-DUMP_SITE.z)>16)return {accepted:false,message:'请将石料运到砂石堆放区后卸料'};
      m.loaded=false;this.stone.visible=false;return {accepted:true};
    }
    if(!this.stone.visible)return {accepted:false,message:'本批石料已装运完成'};
    if(m.boom>.1)return {accepted:false,message:'请先按 E 降下机械臂，再按 Q 铲装'};
    if(Math.hypot(bucket.x-LOAD_SITE.x,bucket.z-LOAD_SITE.z)>15)return {accepted:false,message:'请将铲斗移到石料堆附近后铲装'};
    m.loaded=true;return {accepted:true};
  }
  step(input:ClientInput,dt:number,player:PlayerState){
    if(this.machine.driver!==player.id)return;
    this.advance(input,dt);
    Object.assign(player,{x:this.machine.x,y:this.machine.y+1.7,z:this.machine.z,yaw:this.yaw});
  }
  advance(input:ClientInput,dt:number){
    const m=this.machine,step=Math.min(.05,Math.max(0,dt));
    m.boom=Math.max(0,Math.min(1,m.boom+(input.interact?-.30:.24)*step));
    m.bucket=Math.max(0,Math.min(1,m.bucket+input.strafe*.7*step));
    const throttle=input.jump?0:input.forward;
    m.speed+=throttle*(m.speed*throttle<0?2.4:1.35)*step;
    m.speed*=Math.exp(-step*(input.jump?4.5:.5));m.speed=Math.max(-2.8,Math.min(4.5,m.speed));
    if(Math.abs(m.speed)<.01)m.speed=0;
    const steer=-input.strafe*.35;
    m.steer+=(steer-m.steer)*(1-Math.exp(-step*3));
    this.angular+=(m.steer*Math.min(1,Math.abs(m.speed)*.4)*Math.sign(m.speed)-this.angular)*(1-Math.exp(-step*2.5));
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const nx=clampWorld(m.x-Math.sin(this.yaw)*m.speed*step),nz=clampWorld(m.z-Math.cos(this.yaw)*m.speed*step);
    const slope=(groundHeight(nx+Math.sin(this.yaw),nz+Math.cos(this.yaw))-groundHeight(nx-Math.sin(this.yaw),nz-Math.cos(this.yaw)))/2;
    if(Math.abs(slope)<.48){m.x=nx;m.z=nz;}else{m.speed*=-.12;this.angular*=.2;}
    m.y=groundHeight(m.x,m.z)+.08;m.yaw=this.yaw;m.turn=this.angular;m.trackPhase+=m.speed*step;
    m.q=new Quaternion().setFromEuler(new Euler(Math.atan(slope)*.6,this.yaw,0,'YXZ')).toArray();
    m.handbrake=input.jump;
    if(m.loaded){const bucket=bucketPosition(m);Object.assign(this.stone,{x:bucket.x,y:bucket.y,z:bucket.z});}
  }
}
