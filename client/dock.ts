import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {docks,panels,type Panel} from '../shared/dock';
import {PORT_SHAPES} from '../shared/harbor';
import type RAPIER from '@dimforge/rapier3d-compat';

function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d')!);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.69});
const cube=new T.BoxGeometry();
const signs=new Map<string,T.MeshBasicMaterial>();
function lettering(name:string){
  if(!signs.has(name)){
    const map=paint(512,128,c=>{
      c.fillStyle='#11262c';c.fillRect(0,0,512,128);
      c.strokeStyle='#c48a52';c.lineWidth=4;c.strokeRect(7,7,498,114);
      c.textAlign='center';c.font='bold 63px sans-serif';
      c.fillStyle='#ffdf96';c.fillText(name,256,85,455);
    });
    signs.set(name,new T.MeshBasicMaterial({map}));
  }
  return signs.get(name)!;
}

// Bake trim, recessed windows and frames into one draw per removable section.
function section(p:Panel){
  const group=new T.Group(),parts:T.BufferGeometry[]=[];
  group.position.set(p.x,p.y,p.z);
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,sky=false){
    const g=cube.clone().scale(w,h,d).translate(x,y,z);
    const tint=new T.Color(color),rgb=[];
    for(let i=0;i<24;i++){
      const k=sky && g.attributes.position.getY(i)>y?1.85:1;
      rgb.push(tint.r*k,tint.g*k,tint.b*k);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));parts.push(g);
  }
  const trim='#ccae83',dark='#21343e';
  if(p.kind==='sign'){
    box(0,0,0,2.8,.96,.66,dark);
    box(0,.47,.17,2.8,.09,1,trim);
    box(0,-.43,.22,2.8,.08,1.2,'#ed8b40');
    const site=docks.findIndex(d=>d.name===p.name);
    const text=docks[site].x===p.x?p.name:'◆   0'+(site+1)+'   ◆';
    const label=new T.Mesh(new T.PlaneGeometry(2.73,.76),lettering(text));
    label.position.z=.34;group.add(label);
  }else if(p.kind==='roof'){
    box(0,0,0,p.w,.34,p.d,dark);
    box(0,.16,1.64,2.8,.32,.3,trim);
    for(const x of [-1,0,1])box(x,-.21,0,.1,.12,3.5,'#a36443');
  }else{
    const shop=p.kind==='shop';
    if(!shop){
      group.position.z+=1.46;
      box(0,0,-1.66,2.795,2.99,2.97,'#875b4a');
      for(const x of [-1.4,1.4]){
        box(x,0,-1.75,.045,2.3,1.73,'#233643');
        box(x,.61,-1.75,.055,.88,1.64,'#507182');
        box(x,0,-1.75,.085,2.35,.08,trim);
        box(x,-1.2,-1.75,.15,.14,1.92,trim);
      }
      for(let i=-1;i<=1;i++)
        box(i*.78,0,-3.155,.71,2.18,.04,'#374d5c');
      box(0,-1.41,-1.64,2.8,.15,3.2,trim);
    }
    box(0,0,-.1,2.8,3,.22,'#81483a');
    box(0,0,.02,2.38,2.65,.09,dark);
    for(const x of [-1.29,1.29]){
      box(x,0,.1,.21,3,.3,trim);
      box(x,0,.255,.1,2.45,.02,'#a98869');
      for(const y of [-1.32,1.32])box(x,y,.15,.22,.28,.36,'#e4ccaa');
    }
    for(let i=-1;i<=1;i++){
      const x=i*.77;
      box(x,.05,.084,.73,2.34,.04,(p.bay+i+Math.round(p.y))%5===0?'#ffb867':'#304c5a',true);
      box(x,.91,.11,.73,.61,.025,'#7694a0');
      box(x,.56,.13,.77,.07,.06,dark);
      if(shop){
        for(let j=0;j<6;j++)box(x,-.89+j*.21,.124,.68,.027,.025,'#789196');
        box(x+.28,-.19,.17,.035,.45,.075,trim);
      }
    }
    box(0,-1.32,.15,2.42,.27,.27,trim);
    box(0,1.39,.12,2.5,.19,.26,'#d7b996');
    if(!shop){
      box(0,-.79,.46,2.43,.055,.055,dark);
      for(let j=-7;j<=7;j++)box(j*.16,-1.08,.46,.026,.57,.026,dark);
      box(0,-1.4,.3,2.5,.13,.53,'#b99a7c');
    }
  }
  const mesh=new T.Mesh(mergeGeometries(parts),stone);
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return group;
}

export function asphalt(){
  const map=paint(1024,1024,c=>{
    c.fillStyle='#706f69';c.fillRect(0,0,1024,1024);
    for(let i=0;i<160000;i++){
      c.fillStyle=Math.random()<.5?'#14192040':'#ddd6c844';
      c.fillRect(Math.random()*1024,Math.random()*1024,1+Math.random()*3,2);
    }
    for(let i=0;i<1024;i+=512){
      c.fillStyle='#283238';c.fillRect(i,0,3,1024);c.fillRect(0,i,1024,3);
      c.fillStyle='#b0a490';c.fillRect(i+3,0,2,1024);c.fillRect(0,i+3,1024,2);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(10,4);
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.045,roughness:.75});
}

const smoke=paint(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#fff');g.addColorStop(.48,'#fff9');g.addColorStop(1,'#fff0');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
type Chip={body:RAPIER.RigidBody;size:T.Vector3;color:T.Color;age:number};
export class Dock {
  private sections=panels.map(section);
  private chips:Chip[]=[];
  private debris=new T.InstancedMesh(cube,stone.clone(),240);
  private dust:T.Sprite[]=[];
  private sim?:RAPIER.World;
  private api?:typeof RAPIER;
  private accumulated=0;
  private audio?:AudioContext;
  private shake=0;
  private dummy=new T.Object3D();
  private walls=new Map<number,RAPIER.Collider>();
  constructor(scene:T.Scene){
    this.debris.material.vertexColors=false;
    this.debris.count=0;this.debris.frustumCulled=false;
    this.debris.castShadow=this.debris.receiveShadow=true;
    scene.add(...this.sections,this.debris);
    for(let i=0;i<44;i++){
      const s=new T.Sprite(new T.SpriteMaterial({map:smoke,color:'#e3c8a5',transparent:true,depthWrite:false}));
      s.visible=false;this.dust.push(s);scene.add(s);
    }
    const stripe=new T.MeshStandardMaterial({color:'#f1b341'});
    const lanes=new T.InstancedMesh(cube,stripe,48);
    for(let i=0;i<48;i++)lanes.setMatrixAt(i,new T.Matrix4().makeScale(.13,.012,.83)
      .setPosition(23.4+Math.floor(i/16)*4.6,3.529,20+i%16*1.96));
    lanes.receiveShadow=true;scene.add(lanes);
  }
  async init(){
    if(this.sim)return;
    const R=this.api=(await import('@dimforge/rapier3d-compat')).default;
    const sim=this.sim=new R.World({x:0,y:-14,z:0});
    for(const p of PORT_SHAPES)sim.createCollider(R.ColliderDesc.cuboid(p.w/2,p.h/2,p.d/2).setTranslation(p.x,p.y,p.z));
    this.sync(new Set(),[]);
  }
  unlock(){
    if(!window.AudioContext)return;
    this.audio??=new AudioContext();
    void this.audio.resume();
  }
  private rumble(volume:number){
    const a=this.audio;if(!a)return;
    const buffer=a.createBuffer(1,Math.round(a.sampleRate*.85),a.sampleRate);
    const wave=buffer.getChannelData(0);
    let low=0;
    for(let i=0;i<wave.length;i++){
      const noise=Math.random()*2-1,t=i/a.sampleRate;
      low+=.055*(noise-low);
      wave[i]=volume*(low*2.2*Math.exp(-5*t)+noise*.23*Math.exp(-22*t));
    }
    const src=a.createBufferSource();src.buffer=buffer;src.connect(a.destination);src.start();
  }
  sync(broken:Set<number>,change:number[],distance=0){
    const R=this.api!,sim=this.sim!;
    panels.forEach((p,i)=>{
      this.sections[i].visible=!broken.has(i);
      const old=this.walls.get(i);
      if(old && broken.has(i)){sim.removeCollider(old,true);this.walls.delete(i);}
      if(!old && !broken.has(i))this.walls.set(i,sim.createCollider(R.ColliderDesc.cuboid(p.w/2,p.h/2,p.d/2).setTranslation(p.x,p.y,p.z)));
    });
    if(!change.length||distance>65)return;
    const strength=Math.min(1,12/Math.max(distance,1));
    this.shake=.042*strength;this.rumble(strength);
    for(const id of change){
      const p=panels[id];
      for(let i=0;i<28;i++){
        const r=Math.random,glass=i%3===0;
        const size=new T.Vector3(.13+r()*.48,.09+r()*.32,glass?.045:.12+r()*.18);
        const pos=new T.Vector3(p.x+(r()-.5)*2.5,p.y+(r()-.5)*p.h,p.z+(r()-.5)*p.d);
        const body=sim.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z)
          .setLinvel((pos.x-p.x)*3,r()*4,9*(r()-.4)).setAngvel({x:r()*11,y:r()*7,z:r()*12}));
        sim.createCollider(R.ColliderDesc.cuboid(size.x/2,size.y/2,size.z/2).setRestitution(.21),body);
        if(this.chips.length>=240)sim.removeRigidBody(this.chips.shift()!.body);
        this.chips.push({body,size,color:new T.Color(glass?'#6795a9':['#d9c19a','#754d3d','#353a3c','#b48a67'][i%4]),age:0});
        if(i<8){
          const sprite=this.dust.shift()!;this.dust.push(sprite);
          sprite.position.copy(pos);sprite.visible=true;sprite.userData.age=0;
          sprite.userData.velocity=new T.Vector3((r()-.5)*3,r()*1.8-1,r()*2);
        }
      }
    }
  }
  frame(dt:number,camera:T.Camera){
    if(!this.sim)return;
    if(this.shake>.0001){
      camera.rotation.x+=this.shake*(Math.random()-.5);
      this.shake*=Math.exp(-9*dt);
    }
    for(const s of this.dust)if(s.visible){
      const t=s.userData.age+=dt;
      s.position.addScaledVector(s.userData.velocity,dt);
      s.scale.setScalar(.6+t*2.7);s.material.opacity=.43*Math.exp(-1.7*t);
      if(t>2.3)s.visible=false;
    }
    if(!this.chips.length)return;
    this.accumulated+=dt;
    while(this.accumulated>=1/60){this.sim.step();this.accumulated-=1/60;}
    let count=0;
    this.chips=this.chips.filter(c=>{
      c.age+=dt;
      if(c.age>9){this.sim!.removeRigidBody(c.body);return false;}
      const d=this.dummy;
      d.position.copy(c.body.translation());d.quaternion.copy(c.body.rotation());
      d.scale.copy(c.size).multiplyScalar(Math.min(1,9-c.age));d.updateMatrix();
      this.debris.setMatrixAt(count,d.matrix);this.debris.setColorAt(count++,c.color);
      return true;
    });
    this.debris.count=count;this.debris.instanceMatrix.needsUpdate=true;
    if(this.debris.instanceColor)this.debris.instanceColor.needsUpdate=true;
  }
}

// Corrugated freighter sides and double doors share one atlas per paint colour.
export function freight(color:string){
  function face(end:boolean){
    const width=end?512:1280;
    const map=paint(width,512,c=>{
      c.fillStyle=color;c.fillRect(0,0,width,512);
      for(let x=22;x<width-25;x+=43){
        const g=c.createLinearGradient(x,0,x+34,0);
        g.addColorStop(0,'#111a2280');g.addColorStop(.21,'#1019233a');
        g.addColorStop(.76,'#10192333');g.addColorStop(1,'#ffe9bf44');
        c.fillStyle=g;c.fillRect(x,22,34,468);
      }
      c.fillStyle='#10202a88';c.fillRect(0,0,width,24);c.fillRect(0,483,width,29);
      c.fillRect(0,0,19,512);c.fillRect(width-19,0,19,512);
      c.fillStyle='#ffdda969';c.fillRect(0,4,width,4);c.fillRect(0,486,width,3);
      if(end){
        c.fillStyle='#10212b';c.fillRect(251,10,10,492);
        for(const x of [70,196,316,442]){
          c.fillStyle='#1c272e';c.fillRect(x-10,17,22,474);
          c.fillStyle='#acaa94';c.fillRect(x-8,17,11,474);
          for(const y of [47,308,440]){
            c.fillStyle='#536069';c.fillRect(x-18,y,36,24);
            c.fillStyle='#c2bea7';c.fillRect(x-18,y,36,5);
          }
        }
      }else{
        c.fillStyle='#fff2cc';c.font='bold 105px sans-serif';c.fillText('V / LINE',90,256);
        c.font='bold 25px monospace';c.fillText('VYU   482 031   8',925,80);
        c.fillText('MAX GROSS   30 480 KG',900,393);
        c.fillStyle='#f8a721';c.fillRect(940,135,100,82);
        c.fillStyle='#18292b';c.font='bold 32px sans-serif';c.fillText('2.6m',951,186);
      }
      for(let i=0;i<25000;i++){
        c.fillStyle=i%2?'#10070030':'#ffc9831c';
        c.fillRect(Math.random()*width,Math.random()*512,2,Math.random()*7);
      }
    });
    return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.13,roughness:.65,metalness:.18});
  }
  const end=face(true),side=face(false),top=new T.MeshStandardMaterial({color});
  return [end,end,top,top,side,side];
}
