import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import type {Boat} from '../shared/watercraft';

function hullGeometry(){
  const rings:[number,number,number,number][]=[
    [-.66,.22,-3.25,2.55],[-.18,1.04,-3.6,2.7],[.34,1.17,-3.2,2.65],[.77,1.14,-3.05,2.55]
  ];
  const p:number[]=[],idx:number[]=[];
  for(const [y,w,front,back] of rings)for(const [x,z] of [[0,front],[w*.74,front+.58],[w,back-.35],[w*.85,back],[-w*.85,back],[-w,back-.35],[-w*.74,front+.58]])p.push(x,y,z);
  for(let r=1;r<rings.length;r++)for(let i=0;i<7;i++){
    const a=r*7+i,b=r*7+(i+1)%7;idx.push(a-7,a,b,b,b-7,a-7);
  }
  for(let i=1;i<6;i++)idx.push(0,i+1,i);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function tube(a:T.Vector3,b:T.Vector3,r:number,mat:T.Material){
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,a.distanceTo(b),8),mat);
  mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return mesh;
}
export class ExplorerBoat{
  readonly group=new T.Group();
  private motor=new T.Group();
  private rudder=new T.Group();
  private wake:T.Points;
  private wakePositions=new Float32Array(96*3);
  private wakePhases=new Float32Array(96);
  private wakeClock=0;
  private lastWakeUpdate=0;
  constructor(scene:T.Scene){
    this.group.name='mirror-lake-explorer-boat';scene.add(this.group);
    const hull=new T.MeshStandardMaterial({color:'#e2ded0',roughness:.33,metalness:.14,side:T.DoubleSide});
    const teal=new T.MeshStandardMaterial({color:'#21535a',roughness:.42,metalness:.2});
    const dark=new T.MeshStandardMaterial({color:'#202e32',roughness:.6,metalness:.25});
    const wood=new T.MeshStandardMaterial({color:'#99704b',roughness:.69});
    const metal=new T.MeshStandardMaterial({color:'#a3b7b5',roughness:.27,metalness:.7});
    const rubber=new T.MeshStandardMaterial({color:'#172526',roughness:.92});
    const glass=new T.MeshStandardMaterial({color:'#83bcc4',roughness:.11,metalness:.3,transparent:true,opacity:.36,side:T.DoubleSide});
    const body=new T.Mesh(hullGeometry(),hull);body.castShadow=body.receiveShadow=true;this.group.add(body);
    const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,parent=this.group)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
    };
    add(new T.BoxGeometry(1.94,.12,4.7),wood,0,.20,-.05);
    add(new T.BoxGeometry(1.95,.10,4.5),teal,0,.38,-.1);
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.14,.34,4.75),hull,side*1.02,.78,-.05);
      add(new T.BoxGeometry(.20,.12,4.75),teal,side*1.04,.98,-.05);
      for(const z of [-1.8,-.2,1.65]){
        add(new T.TorusGeometry(.16,.06,8,14),rubber,side*1.13,.63,z).rotation.y=Math.PI/2;
        add(new T.BoxGeometry(.075,.17,.20),metal,side*.88,1.04,z);
      }
    }
    add(new T.BoxGeometry(2.16,.6,.17),hull,0,.68,2.54);
    for(const z of [-.8,1.45]){
      add(new T.BoxGeometry(1.38,.14,.64),wood,0,.70,z);
      add(new T.BoxGeometry(1.38,.53,.13),teal,0,.98,z+.25);
    }
    add(new T.BoxGeometry(.58,.56,.61),dark,-.32,1.08,-1.7);
    add(new T.BoxGeometry(.63,.075,.68),metal,-.32,1.39,-1.7);
    const dashCanvas=document.createElement('canvas');dashCanvas.width=256;dashCanvas.height=96;
    const ctx=dashCanvas.getContext('2d')!;ctx.fillStyle='#0d242a';ctx.fillRect(0,0,256,96);
    ctx.strokeStyle='#d5d4b4';ctx.lineWidth=3;for(const x of [55,146]){ctx.beginPath();ctx.arc(x,43,26,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle='#c3e9e0';ctx.font='15px monospace';ctx.fillText('EXPLORER',16,83);
    const texture=new T.CanvasTexture(dashCanvas);texture.colorSpace=T.SRGBColorSpace;
    add(new T.PlaneGeometry(.52,.20),new T.MeshBasicMaterial({map:texture}),-.32,1.20,-1.37);
    for(const side of [-1,1]){
      this.group.add(tube(new T.Vector3(side*.79,1,-2.2),new T.Vector3(side*.53,1.96,-1.65),.035,metal));
      this.group.add(tube(new T.Vector3(side*.79,1,-.85),new T.Vector3(side*.53,1.96,-1.65),.035,metal));
    }
    add(new T.PlaneGeometry(1.18,.81),glass,0,1.57,-1.73).rotation.x=-.17;
    add(new T.BoxGeometry(1.4,.075,1.66),teal,0,2.02,-1.44);
    this.rudder.position.set(-.38,1.11,-1.27);this.group.add(this.rudder);
    add(new T.TorusGeometry(.17,.017,8,24),dark,0,0,0,this.rudder).rotation.x=-.5;
    this.motor.position.set(0,.7,2.82);this.group.add(this.motor);
    add(new T.BoxGeometry(.61,.64,.47),dark,0,.24,0,this.motor);
    add(new T.BoxGeometry(.64,.15,.50),teal,0,.54,0,this.motor);
    add(new T.BoxGeometry(.12,.84,.12),metal,0,-.31,.06,this.motor);
    add(new T.BoxGeometry(.54,.065,.09),metal,0,-.66,.10,this.motor).rotation.z=.23;
    for(const side of [-1,1]){
      this.group.add(tube(new T.Vector3(side*.85,1.07,-2.3),new T.Vector3(side*.85,1.07,2.05),.022,metal));
      for(const z of [-2.3,2.05])this.group.add(tube(new T.Vector3(side*.85,.9,z),new T.Vector3(side*.85,1.07,z),.023,metal));
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.wakePositions,3));
    for(let i=0;i<this.wakePhases.length;i++)this.wakePhases[i]=Math.random();
    this.wake=new T.Points(geo,new T.PointsMaterial({color:'#d7eff0',size:.15,transparent:true,opacity:.42,depthWrite:false}));
    this.wake.frustumCulled=false;scene.add(this.wake);
    batchStaticMeshes(this.group,new Set([this.motor,this.rudder]));
  }
  update(boat:Boat,time:number){
    this.group.visible=true;this.group.position.set(boat.x,boat.y,boat.z);this.group.quaternion.set(...boat.q);
    this.motor.rotation.y=-boat.steer*.8;this.rudder.rotation.z=-boat.steer*4.8;
    this.wake.visible=boat.driver!==''&&Math.abs(boat.speed)>.6;
    if(!this.wake.visible)return;
    if(time-this.lastWakeUpdate<33)return;
    this.lastWakeUpdate=time;
    for(let i=0;i<this.wakePhases.length;i++){
      const t=(time*.0003+this.wakePhases[i])%1,side=i%2?-1:1,spread=.8+t*2.6;
      this.wakePositions[i*3]=boat.x+Math.sin(boat.yaw)*(2.8+t*10)+Math.cos(boat.yaw)*side*spread;
      this.wakePositions[i*3+1]=boat.y+.07+Math.sin(t*18+i)*.025;
      this.wakePositions[i*3+2]=boat.z+Math.cos(boat.yaw)*(2.8+t*10)-Math.sin(boat.yaw)*side*spread;
    }
    this.wake.geometry.attributes.position.needsUpdate=true;
  }
}
