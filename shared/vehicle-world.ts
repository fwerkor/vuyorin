import type {Collider,RigidBody,World} from '@dimforge/rapier3d-compat';
import {Quaternion,Vector3} from 'three';
import {CHUNK_SIZE,WORLD_LIMIT,terrainHeight,isCity,smoothstep} from './world.js';
import {ridgeX,NORTH} from './atlas.js';
import {transmission} from './handling.js';
import type {PhysicsRuntime} from './physics.js';
import type {Car,Driver} from './drive.js';
import type {ClientInput} from './protocol.js';

const mass=1510,g=9.81,radius=.355,stiffness=34200,damper=4060;
const mount=.69,rest=mount-radius+mass*g/(4*stiffness);
const parked:ClientInput={type:'input',forward:0,strafe:0,yaw:0,jump:true,sprint:false,seq:0};
type Rig={car:Car;body:RigidBody;input:ClientInput};
function vec(p:{x:number;y:number;z:number}){return new Vector3(p.x,p.y,p.z);}
function quat(b:RigidBody){const q=b.rotation();return new Quaternion(q.x,q.y,q.z,q.w);}
function surface(x:number,z:number){
  const ridge=z<NORTH&&z>=-1800?1-smoothstep(6,10,Math.abs(x-ridgeX(z))):0;
  return terrainHeight(x,z)+.18*(isCity(x,z)?1:ridge);
}

// The character query world can advance when a user joins or tests an exit.
// Isolate the chassis solver so only the fixed multiplayer clock can advance it.
export class VehicleWorld{
  private world:World;
  private cars=new Map<number,Rig>();
  private parked:Collider[]=[];
  private transient=new Map<Collider,Collider>();
  private ground=new Map<string,Collider>();
  private roads=new Set<number>();
  constructor(private ph:PhysicsRuntime){
    const R=ph.rapier;
    this.world=new R.World({x:0,y:-g,z:0});
    ph.vehicleCleanup=()=>this.world.free();
    const ids=new Map(ph.carColliders.map((col,i)=>[col.handle,i]));
    const extras=new Set(ph.transientColliders().map(c=>c.handle));
    ph.world.forEachCollider(c=>{
      if(extras.has(c.handle))return;
      const fixed=this.copy(c);
      const id=ids.get(c.handle);if(id!==undefined)this.parked[id]=fixed;
    });
    for(const s of [-1,1])for(const axis of [0,1]){
      const w=WORLD_LIMIT;
      this.world.createCollider(R.ColliderDesc.cuboid(axis?w:1,500,axis?1:w)
        .setTranslation(axis?0:s*w,0,axis?s*w:0));
    }
  }
  private copy(c:Collider){
    const p=c.translation();
    return this.world.createCollider(new this.ph.rapier.ColliderDesc(c.shape)
      .setTranslation(p.x,p.y,p.z).setRotation(c.rotation()).setFriction(.55));
  }
  private neighborhood(){
    const nearby=new Set(this.ph.transientColliders());
    for(const [c,clone] of this.transient)if(!nearby.has(c)){
      this.world.removeCollider(clone,false);this.transient.delete(c);
    }
    for(const c of nearby){
      const clone=this.transient.get(c);
      if(clone)clone.setTranslation(c.translation());
      else this.transient.set(c,this.copy(c));
    }
    const needed=new Set<string>(),R=this.ph.rapier;
    for(const {car} of this.cars.values()){
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const cx=Math.round(car.x/CHUNK_SIZE)+i,cz=Math.round(car.z/CHUNK_SIZE)+j;
        const key=cx+','+cz;needed.add(key);
        if(this.ground.has(key))continue;
        // Same three-metre lattice and diagonal as the finest visual mesh.
        const positions:number[]=[],indices:number[]=[];
        for(let row=0;row<=32;row++)for(let col=0;col<=32;col++){
          const x=cx*CHUNK_SIZE-48+col*3,z=cz*CHUNK_SIZE-48+row*3;
          positions.push(x,surface(x,z),z);
          const a=row*33+col;
          if(row<32&&col<32)indices.push(a,a+33,a+1,a+33,a+34,a+1);
        }
        const mesh=R.ColliderDesc.trimesh(new Float32Array(positions),new Uint32Array(indices),
          R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.55);
        const tile=this.world.createCollider(mesh);this.ground.set(key,tile);this.roads.add(tile.handle);
      }
    }
    for(const [key,tile] of this.ground)if(!needed.has(key)){
      this.roads.delete(tile.handle);this.world.removeCollider(tile,false);this.ground.delete(key);
    }
  }
  start(car:Car){
    if(this.cars.has(car.id))return;
    const R=this.ph.rapier;
    this.parked[car.id].setEnabled(false);
    const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(car.x,car.y,car.z).setRotation(new Quaternion(...car.q))
      .setAngularDamping(.27).setCcdEnabled(true).setCanSleep(true));
    this.world.createCollider(R.ColliderDesc.roundCuboid(.835,.232,2.11,.069)
      .setTranslation(0,.566,0).setMass(1340).setFriction(.42).setRestitution(.07),body);
    this.world.createCollider(R.ColliderDesc.roundCuboid(.668,.235,1.085,.073)
      .setTranslation(0,1.124,.155).setMass(170).setFriction(.42),body);
    this.cars.set(car.id,{car,body,input:parked});
    this.neighborhood();
    // Update the spatial index before the first suspension query.
    this.world.timestep=0;this.world.step();
  }
  park(car:Car){
    const rig=this.cars.get(car.id);if(!rig)return;
    rig.input=parked;
    if(Math.hypot(car.speed,car.vy,car.lateral)>.55||!car.contact)return;
    this.world.removeRigidBody(rig.body);this.cars.delete(car.id);
    const col=this.parked[car.id],q=new Quaternion(...car.q);
    col.setTranslation(new Vector3(0,.75,0).applyQuaternion(q).add(vec(car)));
    col.setRotation(q);col.setEnabled(true);
    car.speed=car.vy=car.lateral=car.turn=car.steer=car.shift=car.gear=0;
    car.handbrake=true;car.rpm=820;
  }
  private forces({body,car:c,input}:Rig,h:number){
    if(body.isSleeping()){
      if(input.jump)return;
      body.wakeUp();
    }
    const q=quat(body),up=new Vector3(0,1,0).applyQuaternion(q);
    const v=vec(body.linvel()),forward=new Vector3(0,0,-1).applyQuaternion(q);
    c.speed=v.dot(forward);
    const {drive,brake,coast}=transmission(c,input,h);
    // Static parking friction holds a settled car on a traversable grade.
    // Retain the dynamic body so another vehicle can wake it on impact.
    if(input.jump&&c.contact===15&&up.y>.935&&v.length()<.065&&vec(body.angvel()).length()<.052){
      body.sleep();return;
    }
    body.applyImpulse(v.multiplyScalar(-.43*v.length()*h),true);
    const origin=vec(body.translation());
    const impulses:{f:Vector3;p:Vector3}[]=[];
    c.contact=0;
    for(let i=0;i<4;i++){
      const front=i<2;
      const anchor=new Vector3(i%2?.851:-.851,mount,front?-1.36:1.36).applyQuaternion(q).add(origin);
      const ray=new this.ph.rapier.Ray(anchor,up.clone().negate());
      const hit=this.world.castRayAndGetNormal(ray,rest+radius+.045,true,undefined,undefined,undefined,body,
        col=>this.roads.has(col.handle));
      c.wheels[i]=mount-rest;
      if(!hit)continue;
      const normal=vec(hit.normal);
      if(normal.dot(up)<.25)continue;
      const point=anchor.addScaledVector(up,-hit.timeOfImpact);
      const speed=vec(body.velocityAtPoint(point));
      const length=Math.max(.135,hit.timeOfImpact-radius);
      const compression=rest-length;
      const load=Math.max(0,Math.min(24500,stiffness*compression-damper*speed.dot(normal)
        +Math.max(.177-length,0)*130000));
      c.wheels[i]=mount-Math.min(length,rest);
      if(load===0)continue;
      c.contact|=1<<i;
      const f=forward.clone().applyAxisAngle(up,front?c.steer:0).projectOnPlane(normal).normalize();
      const left=normal.clone().cross(f);
      const along=speed.dot(f),side=speed.dot(left),locked=input.jump&&!front;
      const slip=Math.atan2(side,Math.max(2.6,Math.abs(along)));
      const lateral=-load*(locked?.18:1.05)*Math.tanh(9.6*slip);
      const resistance=locked?1.02:brake?.97:coast?.047:.015;
      const rolling=Math.min(load*resistance,Math.abs(along)*mass/(4*h))*Math.sign(along);
      const thrust=drive*mass*.25-rolling;
      const tire=f.multiplyScalar(thrust).addScaledVector(left,lateral);
      if(locked&&Math.abs(along)<.14&&Math.abs(side)<.14)
        tire.addScaledVector(new Vector3(0,1,0).projectOnPlane(normal),mass*g*.5);
      tire.clampLength(0,load*1.08);
      impulses.push({p:point,f:tire.addScaledVector(normal,load).multiplyScalar(h)});
    }
    for(const {f,p} of impulses)body.applyImpulseAtPoint(f,p,true);
  }
  step(drivers:Driver[],dt:number){
    if(!this.cars.size)return;
    this.neighborhood();
    for(const {player,input} of drivers)this.cars.get(player.car!)!.input=input;
    const steps=Math.ceil(dt*120),h=dt/steps;
    this.world.timestep=h;
    for(let k=0;k<steps;k++){
      for(const rig of this.cars.values())this.forces(rig,h);
      this.world.step();
    }
    for(const {body,car:c} of this.cars.values()){
      const p=body.translation(),q=quat(body),v=vec(body.linvel());
      const dir=new Vector3(0,0,-1).applyQuaternion(q);
      c.x=p.x;c.y=p.y;c.z=p.z;c.q=q.toArray();c.yaw=Math.atan2(-dir.x,-dir.z);
      c.turn=body.angvel().y;c.vy=v.y;c.speed=v.dot(dir);
      c.lateral=v.dot(new Vector3(-1,0,0).applyQuaternion(q));
      if(Math.abs(c.speed)<.005)c.speed=0;
      this.ph.placeCar(c);
      if(!c.driver)this.park(c);
    }
  }
}
