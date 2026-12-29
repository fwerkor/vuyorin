import {Euler,Quaternion,Vector3} from 'three';
import type {Car} from './drive.js';
import type {ClientInput,PlayerState} from './protocol.js';
import {LAKE,MIRROR_JETTY} from './frontier-data.js';
import {terrainHeight,wrapAngle} from './world.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';
import {canBoatFloat} from './watercraft.js';

export const SHIP_ID=15000;
export interface Ship extends Car {kind:'ship';roll:number;pitch:number;radar:number}
export function createShip():Ship{
  const x=MIRROR_JETTY.x-26,z=MIRROR_JETTY.tipZ-6;
  return {kind:'ship',id:SHIP_ID,x,y:LAKE.y-.22,z,yaw:0,q:[0,0,0,1],speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:0,shift:0,handbrake:true,wheels:[0,0,0,0],contact:15,vy:0,roll:0,pitch:0,radar:0};
}
export const SHIP_GANGWAY={id:'ship-gangway',name:'镜湖探索舰舫梯',x:MIRROR_JETTY.x-23,z:MIRROR_JETTY.tipZ-5};
export function nearbyShip(player:PlayerState,ship:{x:number;y:number;z:number}):boolean{
  return Math.hypot(player.x-ship.x,player.z-ship.z)<11&&Math.abs(player.y-ship.y-1.7)<3.5;
}
export function shipExit(ship:Ship):{x:number;y:number;z:number}|undefined{
  const p={...SHIP_GANGWAY,y:groundHeight(SHIP_GANGWAY.x,SHIP_GANGWAY.z)+1.7};
  return Math.hypot(ship.x-p.x,ship.z-p.z)<10?p:undefined;
}
export class ShipWorld{
  readonly ship=createShip();
  private velocity=new Vector3();
  private yaw=0;
  private angular=0;
  private roll=0;
  private pitch=0;
  private clock=0;
  constructor(private physics:PhysicsRuntime){}
  toggle(player:PlayerState):{accepted:boolean;message?:string}{
    const s=this.ship;
    if(player.car===SHIP_ID){
      if(s.driver!==player.id)return {accepted:false,message:'镜湖探索舰正在由其他玩家驾驶'};
      if(Math.hypot(s.speed,s.lateral)>.7)return {accepted:false,message:'请先停稳舰艇再下船'};
      const exit=shipExit(s);
      if(!exit)return {accepted:false,message:'请返回镜湖北岸码头后下船'};
      s.driver='';delete player.car;Object.assign(player,exit);this.physics.setActorPosition(player.id,player);return {accepted:true};
    }
    if(player.car!==undefined)return {accepted:false,message:'请先离开当前载具'};
    if(s.driver)return {accepted:false,message:'镜湖探索舰正在由其他玩家驾驶'};
    if(!nearbyShip(player,s))return {accepted:false,message:'请走到码头旁探索舰舷梯'};
    this.physics.removeActor(player.id);s.driver=player.id;player.car=SHIP_ID;
    Object.assign(player,{x:s.x,y:s.y+1.7,z:s.z,yaw:this.yaw});return {accepted:true};
  }
  release(player:PlayerState){
    if(player.car!==SHIP_ID||this.ship.driver!==player.id)return;
    this.ship.driver='';delete player.car;
    Object.assign(player,{...SHIP_GANGWAY,y:groundHeight(SHIP_GANGWAY.x,SHIP_GANGWAY.z)+1.7});
    this.physics.setActorPosition(player.id,player);
  }
  step(input:ClientInput,dt:number,player:PlayerState){
    if(this.ship.driver!==player.id)return;
    this.advance(input,dt);
    Object.assign(player,{x:this.ship.x,y:this.ship.y+1.7,z:this.ship.z,yaw:this.yaw});
  }
  advance(input:ClientInput,dt:number){
    const s=this.ship,step=Math.min(.05,Math.max(0,dt));
    const throttle=input.jump?0:input.forward;
    const forward=new Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
    const along=this.velocity.dot(forward);
    this.velocity.addScaledVector(forward,throttle*(s.speed*throttle<0?.8:.55)*step);
    this.velocity.multiplyScalar(Math.exp(-step*(input.jump?1.1:.12)));
    s.steer+=(-input.strafe*.3-s.steer)*(1-Math.exp(-step*1.4));
    this.angular+=(s.steer*Math.min(.6,Math.abs(along)*.12)*Math.sign(along||1)-this.angular)*(1-Math.exp(-step*1.3));
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const nextX=s.x+this.velocity.x*step,nextZ=s.z+this.velocity.z*step;
    const onJetty=nextX>MIRROR_JETTY.x-5&&nextX<MIRROR_JETTY.x+8&&nextZ<=MIRROR_JETTY.landZ+3&&nextZ>=MIRROR_JETTY.tipZ-8;
    if(canBoatFloat(nextX,nextZ)&&!onJetty){s.x=nextX;s.z=nextZ;}
    else{this.velocity.multiplyScalar(-.08);this.angular*=.3;}
    this.roll+=((-input.strafe*along*.003)-this.roll)*(1-Math.exp(-step*.8));
    this.pitch+=((Math.sin(this.clock*.8)*.012)-this.pitch)*(1-Math.exp(-step*.8));
    this.clock+=step;
    s.y=LAKE.y-.22+Math.sin(this.clock*.7)*.018;
    s.speed=this.velocity.dot(forward);s.lateral=this.velocity.x*Math.cos(this.yaw)-this.velocity.z*Math.sin(this.yaw);
    s.yaw=this.yaw;s.turn=this.angular;s.roll=this.roll;s.pitch=this.pitch;s.radar=this.clock*.4;s.handbrake=input.jump;
    s.q=new Quaternion().setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ')).toArray();
  }
  idle(dt:number){
    if(this.ship.driver)return;
    this.velocity.multiplyScalar(Math.exp(-Math.min(.05,dt)*.9));
    const nextX=this.ship.x+this.velocity.x*dt,nextZ=this.ship.z+this.velocity.z*dt;
    if(canBoatFloat(nextX,nextZ)){this.ship.x=nextX;this.ship.z=nextZ;}
    else this.velocity.set(0,0,0);
    this.ship.speed=this.velocity.length();
  }
}
