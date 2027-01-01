import {Quaternion,Vector3} from 'three';
import type {Car} from './drive.js';
import {fleet} from './drive.js';
import {onRidge} from './atlas.js';
import {resort} from './resort.js';
import {idleCabin,inside,cabinPose} from './elevator.js';
import {fixtures,streetY,wheelFeet} from './boulevard.js';
type RapierModule = typeof import('@dimforge/rapier3d-compat').default;
let RAPIER: RapierModule;
import type { ClientInput } from './protocol.js';
import { BUILDINGS, sceneryForChunk } from './city.js';
import { haloInterior, haloSupportHeight, HALO_LIFT, isHalo } from './halo.js';
import {landmarkColliders,authoredGround} from './landmarks.js';
import { CHUNK_SIZE, CITY_BASE, SEA_LEVEL, clampWorld, isCity, terrainHeight, wrapAngle } from './world.js';

export const EYE_HEIGHT=1.7;
export const PLAYER_RADIUS=.34;
const CAPSULE_MIDDLE=1.0;
const CAPSULE_HALF_HEIGHT=.59;

export interface MotionState {
  x:number; y:number; z:number; vy:number; grounded:boolean;
  jumpHeld:boolean; interactHeld?:boolean;
}
type Collider=import('@dimforge/rapier3d-compat').Collider;
interface Actor { collider:Collider; }
const physicsGravity=17.5;
export function groundHeight(x:number,z:number):number {
  const terrain=onRidge(x,z)?terrainHeight(x,z)+.18:isCity(x,z) ? CITY_BASE+.18 : terrainHeight(x,z)+.12;
  const authored=authoredGround(x,z);
  return Math.max(terrain,authored??-Infinity,SEA_LEVEL-1.35);
}

/** Physically simulated, shared between the authoritative server and client prediction. */
export class PhysicsRuntime {
  readonly world:import('@dimforge/rapier3d-compat').World;
  private controller:import('@dimforge/rapier3d-compat').KinematicCharacterController;
  private actors=new Map<string,Actor>();
  private remoteActorIds=new Set<string>();
  private scenery=new Map<string,Collider[]>();
  private lastScenerySignature='';
  private autos:Collider[]=[];
  carBlocked(id:number,x:number,z:number,yaw:number){
    return !!this.world.intersectionWithShape({x,y:streetY+.77,z},
      {x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},new RAPIER.Cuboid(.925,.73,2.22),
      undefined,undefined,this.autos[id]);
  }
  get rapier(){return RAPIER;}
  get carColliders(){return this.autos;}
  vehicleCleanup?:()=>void;
  transientColliders(){
    return [...this.scenery.values()].flat().concat([...this.actors.values()].map(a=>a.collider));
  }
  placeCar(c:Car){
    const col=this.autos[c.id],q=new Quaternion(...c.q);
    const centre=new Vector3(0,.75,0).applyQuaternion(q).add(new Vector3(c.x,c.y,c.z));
    col.setTranslation(centre);
    col.setRotation(q);
  }
  clearDoor(c:Car,p:{x:number;z:number;id?:string}){
    const ray=new RAPIER.Ray({x:c.x,y:c.y+1,z:c.z},{x:p.x-c.x,y:groundHeight(p.x,p.z)-c.y,z:p.z-c.z});
    const own=p.id?this.actors.get(p.id)?.collider:undefined;
    return !this.world.castRay(ray,1,true,undefined,undefined,this.autos[c.id],undefined,col=>col.handle!==own?.handle);
  }
  cabin=idleCabin();
  private constructor(){
    this.world=new RAPIER.World({x:0,y:-physicsGravity,z:0});
    this.controller=this.world.createCharacterController(.015);
    this.controller.setSlideEnabled(true);
    this.controller.setMaxSlopeClimbAngle(.85);
    this.controller.enableAutostep(.32,.12,false);
    this.controller.enableSnapToGround(.3);
    const vertices:number[]=[],indices:number[]=[];
    for(const b of BUILDINGS){
      if(isHalo(b)){
        for(const part of haloInterior(b)){
          if(!part.solid)continue;
          const shape=part.kind==='cylinder'
            ?RAPIER.ColliderDesc.cylinder(part.h/2,part.w/2)
            :part.kind==='sphere'
              ?RAPIER.ColliderDesc.ball(part.w/2)
              :RAPIER.ColliderDesc.cuboid(part.w/2,part.h/2,part.d/2);
          shape.setTranslation(part.x,part.y,part.z);
          if(part.yaw)shape.setRotation({
            x:0,y:Math.sin(part.yaw/2),z:0,w:Math.cos(part.yaw/2)
          });
          this.world.createCollider(shape);
        }
      }else for(const ring of b.rings){
        const start=vertices.length/3,n=ring.length/2;
        for(let i=0;i<n;i++){
          const x=ring[i*2],z=ring[i*2+1],a=start+i*2,c=start+((i+1)%n)*2;
          vertices.push(x,CITY_BASE-.3,z,x,CITY_BASE+b.h,z);
          indices.push(a,c,a+1,c,c+1,a+1);
        }
      }
    }
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices)));
    for(const p of resort)if(p.solid){
      const shape=p.round?RAPIER.ColliderDesc.cylinder(p.h/2,p.w/2):RAPIER.ColliderDesc.cuboid(p.w/2,p.h/2,p.d/2);
      this.world.createCollider(shape.setTranslation(28+p.x,CITY_BASE+p.y,-140+p.z));
    }
    for(const p of wheelFeet)this.addBox(p.x,CITY_BASE+1.8,p.z,2.2,3.6,1.85);
    for(const p of landmarkColliders()){
      const shape=p.kind==='cylinder'?RAPIER.ColliderDesc.cylinder(p.h/2,p.w/2):RAPIER.ColliderDesc.cuboid(p.w/2,p.h/2,p.d/2);
      this.world.createCollider(shape.setTranslation(p.x,p.y,p.z));
    }
    const drivable=new Set(fleet().map(c=>c.x.toFixed(3)+','+c.z.toFixed(3)));
    const garageCars=fleet();
    for(const f of fixtures){
      if(drivable.has(f.x.toFixed(3)+','+f.z.toFixed(3)))continue;
      const shape=RAPIER.ColliderDesc.cuboid(f.w/2,f.h/2,f.d/2).setTranslation(f.x,streetY+f.h/2,f.z);
      shape.setRotation({x:0,y:Math.sin(f.yaw/2),z:0,w:Math.cos(f.yaw/2)});
      const col=this.world.createCollider(shape);
      if(f.kind==="auto")this.autos.push(col);
    }
    for(const c of garageCars){
      const col=this.world.createCollider(RAPIER.ColliderDesc.cuboid(.93,1.5/2,4.45/2).setTranslation(c.x,c.y+.75,c.z));
      col.setRotation({x:c.q[0],y:c.q[1],z:c.q[2],w:c.q[3]});this.autos.push(col);
    }
    this.world.step();
  }
  static async create():Promise<PhysicsRuntime>{
    if(!RAPIER){
      RAPIER=(await import('@dimforge/rapier3d-compat')).default;
      await RAPIER.init();
    }
    return new PhysicsRuntime();
  }
  private addBox(x:number,y:number,z:number,w:number,h:number,d:number):Collider {
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z));
  }
  /** Keep spatial vegetation colliders bounded to active clients' nearby world tiles. */
  updateScenery(positions:ReadonlyArray<{x:number;z:number}>):void {
    const needed=new Set<string>();
    for(const p of positions){
      const cx=Math.round(p.x/CHUNK_SIZE),cz=Math.round(p.z/CHUNK_SIZE);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
        needed.add((cx+dx)+','+(cz+dz));
    }
    const signature=[...needed].sort().join('|');
    if(signature===this.lastScenerySignature)return;
    this.lastScenerySignature=signature;
    for(const [id,colliders] of this.scenery){
      if(needed.has(id))continue;
      for(const collider of colliders)this.world.removeCollider(collider,false);
      this.scenery.delete(id);
    }
    for(const id of needed){
      if(this.scenery.has(id))continue;
      const [cx,cz]=id.split(',').map(Number);
      const objects=sceneryForChunk(cx,cz);
      const colliders:Collider[]=[];
      for(const t of objects.trees){
        const size=.29*t.scale;
        colliders.push(this.world.createCollider(
          RAPIER.ColliderDesc.cylinder(2.0*t.scale,size)
            .setTranslation(t.x,t.y+2*t.scale,t.z)));
      }
      for(const r of objects.rocks){
        colliders.push(this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(r.scale*.83,r.scale*.55,r.scale*.78)
            .setTranslation(r.x,r.y+r.scale*.46,r.z)));
      }
      this.scenery.set(id,colliders);
    }
    this.world.step();
  }
  private ensureActor(id:string,state:MotionState):Actor {
    const existing=this.actors.get(id);
    if(existing)return existing;
    // Parentless capsule colliders use world-space translations directly.
    // This is supported by Rapier's kinematic controller and avoids stale
    // rigid-body query transforms during high-frequency client prediction.
    const collider=this.world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT,PLAYER_RADIUS)
      .setTranslation(state.x,state.y-EYE_HEIGHT+CAPSULE_MIDDLE,state.z));
    const actor={collider};
    this.actors.set(id,actor);
    return actor;
  }
  /** Keep a live remote avatar's solid capsule in the same Rapier query world. */
  setActorPosition(id:string,s:Pick<MotionState,'x'|'y'|'z'>):void {
    const collider=this.ensureActor(id,{...s,vy:0,grounded:true,jumpHeld:false}).collider;
    collider.setTranslation({x:s.x,y:s.y-EYE_HEIGHT+CAPSULE_MIDDLE,z:s.z});
  }
  /** The browser predicts against *other* players, never its own local capsule. */
  syncRemoteActors(players:ReadonlyArray<{id:string;x:number;y:number;z:number}>):void {
    const seen=new Set<string>();
    for(const p of players){
      const id='remote:'+p.id;
      seen.add(id);
      this.setActorPosition(id,p);
    }
    for(const id of this.remoteActorIds)if(!seen.has(id))this.removeActor(id);
    this.remoteActorIds=seen;
    // Rapier's spatial query pipeline must incorporate the moved colliders.
    this.world.step();
  }
  /** Use the same capsule and collider queries for safe, non-overlapping spawns. */
  canOccupy(x:number,y:number,z:number,ignoreActorId?:string):boolean {
    this.world.step();
    let blocked=false;
    const ignored=ignoreActorId?this.actors.get(ignoreActorId)?.collider:undefined;
    this.world.intersectionsWithShape(
      {x,y:y-EYE_HEIGHT+CAPSULE_MIDDLE,z},{x:0,y:0,z:0,w:1},
      new RAPIER.Capsule(CAPSULE_HALF_HEIGHT,PLAYER_RADIUS+.045),
      collider => {if(collider.handle===ignored?.handle)return true;blocked=true;return false;}
    );
    return !blocked;
  }
  removeActor(id:string):void {
    const actor=this.actors.get(id);
    if(!actor)return;
    this.world.removeCollider(actor.collider,false);
    this.actors.delete(id);
    this.remoteActorIds.delete(id);
  }
  /** Continuous horizontal sweeps, shared authored indoor levels, and lift travel. */
  move(id:string,s:MotionState,m:ClientInput,dt:number):void {
    const actor=this.ensureActor(id,s);
    const step=Math.min(Math.max(dt,0),.05);
    const aboard=inside(s.x,s.z);
    const pose=cabinPose(this.cabin);
    if(aboard && this.cabin.duration){
      s.y=pose.y+EYE_HEIGHT;s.vy=0;s.grounded=true;
      actor.collider.setTranslation({x:s.x,y:pose.y+CAPSULE_MIDDLE,z:s.z});
      return;
    }
    const yaw=wrapAngle(m.yaw),mag=Math.max(1,Math.hypot(m.forward,m.strafe));
    const speed=m.sprint?9.5:5.4;
    const dx=(-Math.sin(yaw)*m.forward+Math.cos(yaw)*m.strafe)*speed*step/mag;
    const dz=(-Math.cos(yaw)*m.forward-Math.sin(yaw)*m.strafe)*speed*step/mag;
    const foot=s.y-EYE_HEIGHT;
    actor.collider.setTranslation({x:s.x,y:foot+CAPSULE_MIDDLE,z:s.z});
    // A zero input must not cause Rapier's penetration recovery to drift
    // the character after keyup. Preserve upstream idle-movement fix.
    if(m.forward!==0 || m.strafe!==0){
      this.controller.computeColliderMovement(actor.collider,{x:dx,y:0,z:dz});
      const sweep=this.controller.computedMovement();
      const tx=clampWorld(s.x+sweep.x),tz=clampWorld(s.z+sweep.z);
      const prev=groundHeight(s.x,s.z),next=groundHeight(tx,tz);
      const grade=next-prev,horizontal=Math.hypot(sweep.x,sweep.z);
      const crossed=aboard!==inside(tx,tz);
      const open=!this.cabin.duration && Math.abs(foot-pose.y)<.24 &&
        Math.abs(tx-HALO_LIFT.x)<.81 && Math.max(tz,s.z)>HALO_LIFT.z+1.49;
      if((!crossed || open) && (!s.grounded || grade<=.17+horizontal*.95)){
        s.x=tx;s.z=tz;
      }
    }
    if(m.jump&&!s.jumpHeld&&s.grounded&&!inside(s.x,s.z)){s.vy=6.4;s.grounded=false;}
    s.jumpHeld=m.jump;
    const previousFeet=s.y-EYE_HEIGHT;
    const authored=haloSupportHeight(s.x,s.z,previousFeet);
    const floor=inside(s.x,s.z)?pose.y:Math.max(groundHeight(s.x,s.z),authored??-Infinity);
    // Timber decks are step-free and use the exact same surface as the client.
    if(s.grounded&&floor>previousFeet&&floor-previousFeet<4.5){
      s.y=floor+EYE_HEIGHT;s.vy=0;
    }
    if(s.grounded&&previousFeet>floor+.32)s.grounded=false;
    s.vy-=physicsGravity*step;
    s.y+=s.vy*step;
    if(s.y<=floor+EYE_HEIGHT){
      s.y=floor+EYE_HEIGHT;s.vy=0;s.grounded=true;
    }
    actor.collider.setTranslation({x:s.x,y:s.y-EYE_HEIGHT+CAPSULE_MIDDLE,z:s.z});
  }
  collidersCount():number {
    return this.world.colliders.len();
  }
  free():void {
    this.vehicleCleanup?.();
    this.world.free();
  }
}
