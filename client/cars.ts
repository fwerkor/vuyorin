import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {fleet,type Car} from '../shared/drive';

import {blendHeading} from '../shared/handling';

const paint=['#b12d22','#cab89d','#197477','#303e4a','#e3e4e0','#304a68','#e28818'];
function shell(rows:number[][]){
  const points:number[]=[],idx:number[]=[];
  for(const [y,w,start,end] of rows){
    const j=points.length/3;
    for(const [x,z] of [[-w+.18,start],[w-.18,start],[w,start+.24],[w,end-.24],[w-.18,end],[-w+.18,end],[-w,end-.24],[-w,start+.24]])points.push(x,y,z);
    if(j)for(let i=0;i<8;i++){
      const a=j+i,b=j+(i+1)%8;idx.push(a-8,a,b,b,b-8,a-8);
    }
  }
  const last=points.length/3-8;
  for(let i=1;i<7;i++)idx.push(last,last+i+1,last+i);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(idx);
  const out=g.toNonIndexed();out.computeVertexNormals();return out;
}
export class MotorPool{
  cars=fleet();
  private hidden?:number;
  private targets=new Map<number,Car>();
  private elapsed=0;
  private slots=new Map<number,number>();
  private low=false;
  setQuality(low:boolean){
    if(this.low===low)return;this.low=low;
    for(let i=0;i<this.layers.length;i++)this.layers[i].visible=!low||i===0||i===1||i===4;
    for(const mesh of this.wheels)mesh.visible=!low;
    this.anchor={x:Infinity,z:Infinity};
  }
  private anchor={x:Infinity,z:Infinity};
  private layers:T.InstancedMesh[]=[];
  private wheels:T.InstancedMesh[]=[];
  private spin=new Float32Array(Math.max(...this.cars.map(c=>c.id))+1);
  private matrix=new T.Matrix4();
  private wheelMatrix=new T.Matrix4();
  private wheelLocal=new T.Matrix4();
  private wheelSpin=new T.Matrix4();
  private bodyMatrix=new T.Matrix4();
  private wheelPositions=Array.from({length:4},()=>new T.Vector3());
  private quaternion=new T.Quaternion();
  private targetQuaternion=new T.Quaternion();
  private axisY=new T.Vector3(0,1,0);
  private paintColors=paint.map(color=>new T.Color(color));
  constructor(scene:T.Scene){
    const n=this.cars.length;
    const add=(g:T.BufferGeometry,color:string,metal=.25,wheel=false)=>{
      const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({color,metalness:metal,roughness:metal>.45?.23:.56,side:T.DoubleSide}),wheel?4*n:n);
      mesh.receiveShadow=true;mesh.castShadow=true;mesh.frustumCulled=true;scene.add(mesh);
      (wheel?this.wheels:this.layers).push(mesh);return mesh;
    };
    const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const g=new T.BoxGeometry(w,h,d).translate(x,y,z).toNonIndexed();g.deleteAttribute('uv');return g;
    };
    const body=[shell([[.27,.81,-2.1,2.12],[.43,.924,-2.23,2.22],[.79,.935,-2.15,2.17],[.94,.86,-1.35,1.69]]),
      shell([[1.42,.706,-.53,1.03],[1.48,.65,-.44,.94]])];
    const trim=[box(0,.56,-2.22,1.31,.24,.044),box(0,.285,0,1.76,.11,4.14)];
    const tail=[],lamps=[box(0,.575,2.229,.49,.155,.04)];
    for(const s of [-1,1]){
      body.push(box(.79*s,1.17,.16,.053,.53,.09),box(.963*s,1,-.86,.19,.115,.22));
      for(const u of [-.49,.59])trim.push(box(.932*s,.605,u,.017,.47,.012));
      trim.push(box(.876*s,.922,.17,.044,.031,2.96));
      for(const x of [-1.36,1.36]){
        for(let k=0;k<12;k++){
          const a=(k+.5)*Math.PI/12;
          trim.push(box(0,0,0,.072,.046,.11).rotateX(a-Math.PI/2).translate(.935*s,.35+.374*Math.sin(a),x+.374*Math.cos(a)));
        }
      }
      trim.push(box(.918*s,.39,0,.04,.11,2.19));
      tail.push(box(.532*s,.73,2.204,.52,.113,.056));
      lamps.push(box(.536*s,.724,-2.193,.51,.11,.05));
      for(const z of [-.14,.89])lamps.push(box(.914*s,.818,z,.032,.037,.19));
    }
    add(mergeGeometries(body),'white',.57);

    add(shell([[.91,.849,-1.38,1.69],[1.425,.706,-.54,1.04]]),'#1c3545',.68);
    add(mergeGeometries(trim),'#171d24');
    add(mergeGeometries(tail),'#fa2716');
    add(mergeGeometries(lamps),'#fff4d7');
    add(new T.CylinderGeometry(.354,.354,.2,16).rotateZ(Math.PI/2),'#18191c',.03,true);
    const hub=new T.CylinderGeometry(.082,.082,.235,12).rotateZ(Math.PI/2).toNonIndexed();hub.deleteAttribute('uv');
    add(mergeGeometries([hub,...[0,1,2,3,4].map(i=>box(0,0,0,.222,.032,.45).rotateX(i*Math.PI/5))]),'#abb2b9',.65,true);
    this.update(0,28,-67);
  }
  private draw(c:Car,dt:number){
    const slot=this.slots.get(c.id);
    if(slot===undefined)return;
    const m=this.bodyMatrix.makeRotationFromQuaternion(this.quaternion.fromArray(c.q)).setPosition(c.x,c.y,c.z);
    if(c.id===this.hidden)m.makeTranslation(0,-800,0);
    for(const mesh of this.layers){mesh.setMatrixAt(slot,m);mesh.instanceMatrix.needsUpdate=true;}
    this.spin[c.id]-=c.speed*dt/.354;
    for(let j=0;j<4;j++){
      // Preserve the chassis transform while calculating the wheel spin.
      // A single mutable matrix here would replace the body's translation.
      const local=this.wheelLocal.makeRotationY(j<2?c.steer:0)
        .multiply(this.wheelSpin.makeRotationX(this.spin[c.id]));
      local.setPosition(this.wheelPositions[j].set(j%2?.965:-.965,c.wheels[j],j<2?-1.36:1.36));
      const world=this.wheelMatrix.copy(local).premultiply(m);
      for(const mesh of this.wheels){mesh.setMatrixAt(4*slot+j,world);mesh.instanceMatrix.needsUpdate=true;}
    }
  }
  receive(cars:Car[]){
    this.elapsed=0;
    for(const c of cars){
      this.targets.set(c.id,c);
      const v=this.cars[c.id];
      if(!c.driver||Math.hypot(c.x-v.x,c.z-v.z)>6)Object.assign(v,c);
      const {x,y,z,yaw,q,wheels,...state}=c;
      Object.assign(v,state);
    }
  }
  update(dt:number,x:number,z:number,hidden?:number){
    if(this.hidden!==hidden){
      const previous=this.hidden;this.hidden=hidden;
      if(previous!==undefined)this.draw(this.cars[previous],0);
      if(hidden!==undefined)this.draw(this.cars[hidden],0);
    }
    let refresh=Math.hypot(x-this.anchor.x,z-this.anchor.z)>18;
    if(!refresh)for(const c of this.targets.values()){
      const d=Math.hypot(x-c.x,z-c.z);
      if(this.slots.has(c.id)?d>310:d<245){refresh=true;break;}
    }
    if(refresh){
      this.anchor={x,z};this.slots.clear();
      const body=this.layers[0];
      for(const c of this.cars){
        if(Math.hypot(x-c.x,z-c.z)>275)continue;
        const slot=this.slots.size;
        this.slots.set(c.id,slot);
        body.setColorAt(slot,this.paintColors[c.id%paint.length]);
        this.draw(c,0);
      }
      body.instanceColor!.needsUpdate=true;
      for(const mesh of this.layers){mesh.count=this.slots.size;mesh.computeBoundingSphere();}
      for(const mesh of this.wheels)mesh.computeBoundingSphere();
      for(const mesh of this.wheels)mesh.count=this.slots.size*4;
    }
    // Travel smoothly between authoritative 10 Hz samples. Limit any
    // extrapolation during packet gaps so a frozen tab cannot coast away.
    const a=1-Math.exp(-dt*23);
    const lead=Math.min(.1,this.elapsed);
    this.elapsed+=dt;
    for(const [id,c] of this.targets){
      const v=this.cars[id];
      const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw);
      v.x+=(c.x-lead*(sin*c.speed+cos*c.lateral)-v.x)*a;
      v.z+=(c.z-lead*(cos*c.speed-sin*c.lateral)-v.z)*a;
      v.y+=(c.y+c.vy*lead-v.y)*a;
      const target=this.targetQuaternion.fromArray(c.q).premultiply(this.quaternion.setFromAxisAngle(this.axisY,lead*c.turn));
      v.q=new T.Quaternion(...v.q).slerp(target,a).toArray();
      for(let j=0;j<4;j++)v.wheels[j]+=(c.wheels[j]-v.wheels[j])*a;
      v.yaw=blendHeading(v.yaw,c.yaw+lead*c.turn,a);
      this.draw(v,dt);
      if(!c.driver)this.targets.delete(id);
    }
  }
}
