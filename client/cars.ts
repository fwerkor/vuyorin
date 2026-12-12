import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {fleet,type Car} from '../shared/drive';
import {streetY} from '../shared/boulevard';
import {wrapAngle} from '../shared/world';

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
  private targets=new Map<number,Car>();
  private slots=new Map<number,number>();
  private anchor={x:Infinity,z:Infinity};
  private layers:T.InstancedMesh[]=[];
  private wheels:T.InstancedMesh[]=[];
  private spin=new Float32Array(this.cars.length);
  constructor(scene:T.Scene){
    const n=this.cars.length;
    const add=(g:T.BufferGeometry,color:string,metal=.25,wheel=false)=>{
      const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({color,metalness:metal,roughness:metal>.45?.23:.56,side:T.DoubleSide}),wheel?4*n:n);
      mesh.receiveShadow=true;mesh.castShadow=true;mesh.frustumCulled=false;scene.add(mesh);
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
    const m=new T.Matrix4().makeRotationY(c.yaw).setPosition(c.x,streetY,c.z);
    for(const mesh of this.layers){mesh.setMatrixAt(slot,m);mesh.instanceMatrix.needsUpdate=true;}
    this.spin[c.id]-=c.speed*dt/.354;
    for(let j=0;j<4;j++){
      const t=new T.Matrix4().makeRotationY(j<2?c.steer:0).multiply(new T.Matrix4().makeRotationX(this.spin[c.id]));
      t.setPosition(j%2?.871:-.871,.355,j<2?-1.36:1.36).premultiply(m);
      for(const mesh of this.wheels){mesh.setMatrixAt(4*slot+j,t);mesh.instanceMatrix.needsUpdate=true;}
    }
  }
  receive(cars:Car[]){
    for(const c of cars){
      this.targets.set(c.id,c);
      const v=this.cars[c.id];
      if(!c.driver||Math.hypot(c.x-v.x,c.z-v.z)>6)Object.assign(v,c);
      v.driver=c.driver;v.speed=c.speed;v.steer=c.steer;
    }
  }
  update(dt:number,x:number,z:number){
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
        body.setColorAt(slot,new T.Color(paint[(c.id*17)%paint.length]));
        this.draw(c,0);
      }
      body.instanceColor!.needsUpdate=true;
      for(const mesh of this.layers)mesh.count=this.slots.size;
      for(const mesh of this.wheels)mesh.count=this.slots.size*4;
    }
    const a=1-Math.exp(-dt*17);
    for(const [id,c] of this.targets){
      const v=this.cars[id];
      v.x+=(c.x-v.x)*a;v.z+=(c.z-v.z)*a;v.yaw+=wrapAngle(c.yaw-v.yaw)*a;
      this.draw(v,dt);
      if(!c.driver)this.targets.delete(id);
    }
  }
}

// Local motor note, unlocked by the vehicle key and silent while walking.
export class EngineSound{
  private graph?:{audio:AudioContext;osc:OscillatorNode;volume:GainNode;filter:BiquadFilterNode};
  unlock(){
    if(!window.AudioContext)return;
    if(!this.graph){
      const audio=new AudioContext(),osc=audio.createOscillator(),filter=audio.createBiquadFilter(),volume=audio.createGain();
      osc.type='sawtooth';filter.type='lowpass';volume.gain.value=0;
      osc.connect(filter);filter.connect(volume);volume.connect(audio.destination);osc.start();
      this.graph={audio,osc,volume,filter};
    }
    void this.graph.audio.resume();
  }
  update(car:Car|undefined,pedal:number){
    if(!this.graph)return;
    const {audio,osc,volume,filter}=this.graph,t=audio.currentTime;
    const speed=Math.abs(car?.speed??0);
    const ratio=1+Math.floor(speed/8);
    osc.frequency.setTargetAtTime(37+speed*10/ratio+Math.abs(pedal)*9,t,.12);
    filter.frequency.setTargetAtTime(126+speed*6+Math.abs(pedal)*84,t,.12);
    volume.gain.setTargetAtTime(car?.driver?(.028+.022*Math.abs(pedal)):0,t,.08);
  }
}
