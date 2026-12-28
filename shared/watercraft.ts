import {Euler,Quaternion,Vector3} from 'three';
import type {Car} from './drive.js';
import type {ClientInput,PlayerState} from './protocol.js';
import {LAKE} from './frontier-data.js';
import {terrainHeight,wrapAngle} from './world.js';
import {groundHeight,type PhysicsRuntime} from './physics.js';

export const BOAT_ID=10000;
export const BOAT_SPAWN={x:-2052,z:-2380,yaw:0};
export interface Boat extends Car {kind:'boat';draft:number}
export function createBoat():Boat{
  return {kind:'boat',id:BOAT_ID,x:BOAT_SPAWN.x,z:BOAT_SPAWN.z,y:LAKE.y-.10,yaw:BOAT_SPAWN.yaw,
    q:[0,0,0,1],speed:0,steer:0,driver:'',turn:0,lateral:0,gear:0,rpm:0,shift:0,
    handbrake:true,wheels:[0,0,0,0],contact:15,vy:0,draft:.55};
}
export function waterLevel(x:number,z:number):number|undefined{
  return ((x-LAKE.x)/LAKE.rx)**2+((z-LAKE.z)/LAKE.rz)**2<1.04?LAKE.y:undefined;
}
export function canBoatFloat(x:number,z:number):boolean{
  return waterLevel(x,z)!-terrainHeight(x,z)>1.15;
}
export function boatExit(boat:Boat):{x:number;y:number;z:number}|undefined{
  const candidates=[{x:-2045,z:-2332},{x:-2045,z:-2380},{x:-2118,z:-2150}];
  for(const p of candidates)if(Math.hypot(boat.x-p.x,boat.z-p.z)<14)return {...p,y:groundHeight(p.x,p.z)+1.7};
  for(const side of [-1,1])for(const offset of [0,1,-1]){
    const x=boat.x+Math.cos(boat.yaw)*side*3+Math.sin(boat.yaw)*offset;
    const z=boat.z-Math.sin(boat.yaw)*side*3+Math.cos(boat.yaw)*offset;
    const ground=terrainHeight(x,z);
    if(ground>LAKE.y-.3&&ground<LAKE.y+1.3)return {x,z,y:groundHeight(x,z)+1.7};
  }
  return undefined;
}
export class BoatWorld{
  readonly boat=createBoat();
  private velocity=new Vector3();
  private yaw=BOAT_SPAWN.yaw;
  private angular=0;
  private roll=0;
  private pitch=0;
  private clock=0;
  constructor(private physics:PhysicsRuntime){}
  toggle(player:PlayerState):{accepted:boolean;message?:string}{
    if(player.car===BOAT_ID){
      if(this.boat.driver!==player.id)return {accepted:false,message:'船正在由其他玩家驾驶'};
      const exit=boatExit(this.boat);if(!exit)return {accepted:false,message:'请靠近码头或浅滩后下船'};
      this.boat.driver='';delete player.car;Object.assign(player,exit);
      this.physics.setActorPosition(player.id,player);return {accepted:true};
    }
    if(player.car!==undefined)return {accepted:false,message:'请先离开当前载具'};
    if(this.boat.driver)return {accepted:false,message:'探湖号正在由其他玩家驾驶'};
    if(Math.hypot(player.x-this.boat.x,player.z-this.boat.z)>7.5||Math.abs(player.y-this.boat.y-1.7)>2.5)
      return {accepted:false,message:'请从湖畔码头靠近小艇'};
    this.physics.removeActor(player.id);this.boat.driver=player.id;player.car=BOAT_ID;
    Object.assign(player,{x:this.boat.x,y:this.boat.y+1.7,z:this.boat.z,yaw:this.yaw});return {accepted:true};
  }
  release(player:PlayerState){
    if(player.car!==BOAT_ID||this.boat.driver!==player.id)return;
    const exit=boatExit(this.boat)??{x:-2045,z:-2332,y:groundHeight(-2045,-2332)+1.7};
    this.boat.driver='';delete player.car;Object.assign(player,exit);
    this.physics.setActorPosition(player.id,player);
  }
  step(input:ClientInput,dt:number,player:PlayerState){
    if(!this.boat.driver||this.boat.driver!==player.id)return;
    const step=Math.min(.05,Math.max(0,dt));
    const steer=-input.strafe*.62/(1+Math.abs(this.boat.speed)*.055);
    this.boat.steer+=(steer-this.boat.steer)*(1-Math.exp(-step*3.2));
    const throttle=input.jump?0:input.forward;
    const acceleration=throttle*(this.boat.speed*throttle<0?2.5:1.75);
    const forward=new Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
    const along=this.velocity.dot(forward);
    this.velocity.addScaledVector(forward,acceleration*step);
    this.velocity.multiplyScalar(Math.exp(-step*(.22+.025*this.velocity.length())));
    this.velocity.addScaledVector(forward,-along*.015*step);
    if(input.jump)this.velocity.multiplyScalar(Math.exp(-step*3.2));
    this.angular+=(this.boat.steer*Math.max(.12,Math.min(1.4,Math.abs(along)*.21))*Math.sign(along||1)-this.angular)*(1-Math.exp(-step*3));
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const nextX=this.boat.x+this.velocity.x*step,nextZ=this.boat.z+this.velocity.z*step;
    const onJetty=Math.abs(nextX+2045)<4.9&&nextZ<=-2318&&nextZ>=-2388;
    if(canBoatFloat(nextX,nextZ)&&!onJetty){this.boat.x=nextX;this.boat.z=nextZ;}
    else{this.velocity.multiplyScalar(-.12);this.angular*=.3;}
    let left=0,right=0,bow=0,stern=0;
    for(const [x,z] of [[-1.2,-2.3],[1.2,-2.3],[-1.2,2.3],[1.2,2.3]]){
      const dx=Math.cos(this.yaw)*x+Math.sin(this.yaw)*z,dz=-Math.sin(this.yaw)*x+Math.cos(this.yaw)*z;
      const immersion=Math.min(1,Math.max(0,LAKE.y-terrainHeight(this.boat.x+dx,this.boat.z+dz))/1.5);
      if(x<0)left+=immersion;else right+=immersion;if(z<0)bow+=immersion;else stern+=immersion;
    }
    this.roll+=((right-left)*.025-this.roll)*(1-Math.exp(-step*2.2));
    this.pitch+=((stern-bow)*.018-this.pitch)*(1-Math.exp(-step*2.2));
    this.clock+=step;
    const bob=Math.sin(this.clock*1.2)*.025;
    this.boat.y=LAKE.y-.1+bob;
    this.boat.vy=bob;this.boat.speed=this.velocity.dot(forward);
    this.boat.lateral=this.velocity.x*Math.cos(this.yaw)-this.velocity.z*Math.sin(this.yaw);
    this.boat.turn=this.angular;this.boat.yaw=this.yaw;this.boat.handbrake=input.jump;
    this.boat.q=new Quaternion().setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ')).toArray();
    Object.assign(player,{x:this.boat.x,y:this.boat.y+1.7,z:this.boat.z,yaw:this.yaw});
  }
  idle(dt:number){
    if(this.boat.driver)return;
    const step=Math.min(.05,Math.max(0,dt));
    this.velocity.multiplyScalar(Math.exp(-step*1.8));
    this.angular*=Math.exp(-step*2.4);
    this.yaw=wrapAngle(this.yaw+this.angular*step);
    const nextX=this.boat.x+this.velocity.x*step,nextZ=this.boat.z+this.velocity.z*step;
    if(canBoatFloat(nextX,nextZ)){this.boat.x=nextX;this.boat.z=nextZ;}
    else this.velocity.set(0,0,0);
    if(this.velocity.length()<.035){this.velocity.set(0,0,0);this.angular=0;}
    this.boat.speed=this.velocity.length();this.boat.yaw=this.yaw;
    this.boat.q=new Quaternion().setFromEuler(new Euler(this.pitch,this.yaw,this.roll,'YXZ')).toArray();
    this.clock+=step;this.boat.y=LAKE.y-.1+Math.sin(this.clock*1.2)*.025;
  }
}
