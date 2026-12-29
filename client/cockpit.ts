import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

import {recenter} from '../shared/handling';
import type {Car} from '../shared/drive';
import {wrapAngle} from '../shared/world';

const driver=-.368;
export class Cockpit{
  private rear=new T.PerspectiveCamera(24,3.6,.1,410);
  private reflection=new T.WebGLRenderTarget(360,100);
  private lastMirror=-Infinity;
  private cabin=new T.Group();
  private wheel=new T.Group();
  private tach=new T.Group();
  private speed=new T.Group();
  private display=document.createElement('canvas');
  private digits=new T.CanvasTexture(this.display);
  private last='';
  private head=0;
  private tilt=0;
  private idle=0;
  private lean=0;
  private eye=new T.Vector3();
  constructor(scene:T.Scene){
    const cabin=this.cabin;
    cabin.visible=false;scene.add(cabin);
    const finish=(color:string,m=.05)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.52});
    const leather=finish('#20252a'),black=finish('#101419'),satin=finish('#879197',.62);
    const seat=finish('#7c4935'),paint=finish('#a64924',.45),headliner=finish('#74716c');
    const glow=new T.MeshBasicMaterial({color:'#ff6538'});
    function box(group:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
      const g=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);
      const obj=new T.Mesh(g,m);obj.position.set(x,y,z);group.add(obj);return obj;
    }
    const bar=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,r=0)=>box(cabin,m,x,y,z,w,h,d,r);
    // Closed passenger cell. Structural panels overlap at corners and
    // behind the trim, including below the console and the rear bench.
    bar(0,.301,.06,1.83,.113,3.54,black);
    bar(0,.548,-1.081,1.824,.55,.21,black);
    bar(0,.59,1.556,1.817,.72,.195,leather);
    bar(0,.69,-1.63,1.762,.19,1.18,black);
    bar(0,.453,.26,.32,.25,2.66,leather,.034);
    bar(0,.845,1.73,1.78,.149,.87,paint,.025);
    for(const side of [-1,1]){
      bar(side*.861,.591,.16,.119,.549,3.02,leather);
      bar(side*.828,.381,.1,.165,.15,2.94,black,.012);
      bar(side*.787,.376,-.52,.084,.125,.95,leather,.016);
      bar(side*.42,.365,-.46,.592,.024,.854,leather,.011);
      bar(side*.42,.388,.307,.56,.118,.696,black,.032);
      bar(side*.83,.893,1.35,.109,.16,.59,headliner,.026);
      for(let j=0;j<11;j++)bar(side*.42,.38,-.82+j*.038,.53,.006,.009,black);
    }
    for(const [px,w] of [[-.47,.135],[-.27,.076]]){
      bar(px,.536,-.82,.039,.277,.043,satin).rotation.x=-.36;
      bar(px,.454,-.755,w,.123,.046,black,.009).rotation.x=-.36;
      for(let k=-2;k<=2;k++)bar(px,.454+k*.019,-.727-k*.006,w*.86,.005,.009,leather);
    }
    // Cowl, dash cap, brushed aluminium trim and a recessed instrument binnacle.
    bar(0,.78,-1.57,1.72,.134,1.18,paint,.06).rotation.x=.108;
    bar(0,.755,-.79,1.81,.32,.67,leather,.062);
    bar(0,.798,-.448,1.68,.032,.021,satin,.006);
    bar(0,.643,-.56,1.69,.21,.28,black,.038);
    bar(driver,.852,-.508,.567,.226,.208,black,.041);
    bar(driver,.963,-.497,.565,.032,.229,leather,.014);
    const ring=(parent:T.Group,x:number,y:number,z:number,r:number,t:number,m:T.Material)=>{
      const o=new T.Mesh(new T.TorusGeometry(r,t,10,64),m);
      o.position.set(x,y,z);parent.add(o);
    };
    function screen(canvas:HTMLCanvasElement,x:number,y:number,z:number,w:number,h:number,map=new T.CanvasTexture(canvas)){
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
      mesh.position.set(x,y,z);cabin.add(mesh);return map;
    }
    for(const side of [-1,1]){
      const x=driver+side*.164,y=.858,z=-.395;
      ring(cabin,x,y,z,.086,.004,satin);
      const dial=document.createElement('canvas');dial.width=dial.height=384;
      const c=dial.getContext('2d')!;
      c.fillStyle='#111820';c.fillRect(0,0,384,384);c.translate(192,192);
      c.textAlign='center';c.textBaseline='middle';
      for(let i=0;i<=40;i++){
        const a=-2.28+4.56*i/40;
        c.save();c.rotate(a);c.fillStyle=side<0&&i>31?'#ff552b':'#efece1';
        c.fillRect(-2,-184,i%5?3:6,i%5?10:23);c.restore();
        if(i%5===0){
          c.font='bold 26px sans-serif';c.fillStyle='#fff6eb';
          c.fillText(String(i/5*(side<0?1:25)),Math.sin(a)*135,-Math.cos(a)*135);
        }
      }
      c.font='18px sans-serif';c.fillText(side<0?'RPM × 1000':'km/h',0,78);
      screen(dial,x,y,z+.001,.168,.168);
      const needle=side<0?this.tach:this.speed;
      needle.position.set(x,y,z+.005);cabin.add(needle);
      box(needle,glow,0,.031,0,.0026,.083,.002);
      ring(needle,0,0,.002,.007,.004,black);
      // Windscreen pillars slope back into the roof, with clear side glazing.
      bar(side*.797,1.205,-.833,.083,.963,.086,leather,.016).rotation.x=.946;
      bar(side*.826,1.17,.57,.078,.69,.135,leather,.017);
      bar(side*.79,1.16,1.36,.13,.83,.21,headliner).rotation.x=-.65;
      bar(side*.872,.657,.113,.11,.514,2.65,leather,.038);
      bar(side*.803,.704,.046,.09,.09,.74,seat,.031);
      bar(side*.807,.841,-.04,.035,.035,.28,satin,.013);
      const sx=side*.38;
      bar(sx,.82,.627,.54,.736,.152,seat,.064).rotation.x=.16;
      bar(sx,1.226,.704,.28,.233,.128,seat,.046);
      bar(sx,.504,.24,.55,.156,.73,seat,.055);
      bar(side*.48,.925,-1.097,.59,.013,.021,black).rotation.y=.055*side;
    }
    bar(0,1.51,.383,1.69,.083,1.65,headliner,.048);
    bar(0,1.474,-.463,1.68,.102,.116,leather,.026);
    for(const side of [-1,1]){
      bar(side*.812,1.425,.38,.083,.137,1.79,headliner,.014);
      bar(side*.859,.892,.04,.055,.037,2.41,black,.015);
      bar(side*.82,.744,-.368,.043,.031,.177,satin,.009);
    }
    // Live rear view, mirrored horizontally like the interior mirror.
    bar(-.059,1.398,-.482,.022,.112,.036,black,.005);
    bar(-.059,1.356,-.462,.286,.091,.031,black,.014);
    const glass=new T.Mesh(new T.PlaneGeometry(.263,.073),
      new T.MeshBasicMaterial({map:this.reflection.texture,toneMapped:false}));
    glass.position.set(-.059,1.356,-.445);
    this.reflection.texture.repeat.x=-1;this.reflection.texture.offset.x=1;
    cabin.add(glass);
    bar(0,.569,.206,.24,.264,1.35,leather,.021);
    bar(0,.72,.055,.085,.21,.09,black,.04);
    bar(0,.858,1.6,1.71,.16,.7,black);
    bar(0,.756,1.206,1.53,.52,.21,seat,.059);
    for(const s of [-1,1])bar(s*.45,1.062,1.214,.31,.18,.13,seat,.036);
    bar(.091,.876,-.428,.33,.14,.063,black,.018);
    for(const x of [-.737,.337,.66]){
      bar(x,.859,-.448,.121,.101,.05,black,.012);
      for(let j=0;j<5;j++)bar(x,.824+j*.018,-.421,.104,.005,.023,satin);
    }
    this.display.width=384;this.display.height=170;
    screen(this.display,.091,.878,-.393,.293,.123,this.digits);
    bar(0,.741,-.409,.306,.046,.043,black,.008);
    for(let i=0;i<9;i++)bar(-.129+i*.032,.742,-.383,.026,.022,.01,i===4?paint:leather,.003);
    this.wheel.position.set(driver,.773,-.258);cabin.add(this.wheel);
    ring(this.wheel,0,0,0,.188,.018,black);
    ring(this.wheel,0,0,0,.167,.003,satin);
    box(this.wheel,leather,0,0,.01,.16,.113,.067,.026);
    box(this.wheel,satin,0,-.104,0,.043,.147,.019,.007);
    for(const sign of [-1,1]){
      box(this.wheel,black,sign*.125,0,0,.115,.054,.024,.009);
      for(let j=0;j<3;j++)box(this.wheel,satin,sign*(.091+j*.02),0,.014,.011,.011,.003);
      box(this.wheel,satin,sign*.009,0,.046,.005,.035,.002).rotation.z=-sign*.49;
    }
    box(this.wheel,seat,0,.188,.001,.021,.038,.04,.006);
  }
  finish(){
    batchStaticMeshes(this.cabin,new Set([this.wheel,this.tach,this.speed]));
  }
  mirror(renderer:T.WebGLRenderer,scene:T.Scene,time:number){
    if(!this.cabin.visible||time-this.lastMirror<125||Math.abs(this.head)>1.7)return;
    this.lastMirror=time;
    this.rear.position.set(0,1.26,0).applyQuaternion(this.cabin.quaternion).add(this.cabin.position);
    this.rear.quaternion.copy(this.cabin.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-.048,Math.PI,0,'YXZ')));
    const prior=renderer.getRenderTarget();
    const shadow=renderer.shadowMap.needsUpdate;
    this.cabin.visible=false;
    renderer.shadowMap.needsUpdate=false;
    try{
      renderer.setRenderTarget(this.reflection);
      renderer.render(scene,this.rear);
    }finally{
      this.cabin.visible=true;
      renderer.setRenderTarget(prior);
      renderer.shadowMap.needsUpdate=shadow;
    }
  }
  look(dx:number,dy:number){
    this.head=T.MathUtils.clamp(this.head-dx*.00265,-2.64,2.64);
    this.tilt=T.MathUtils.clamp(this.tilt-dy*.00265,-1.34,.78);this.idle=0;
  }
  hide(){this.cabin.visible=false;this.idle=this.head=this.tilt=this.lean=0;}
  set(car:Car,dt:number){
    this.cabin.visible=true;
    this.cabin.quaternion.set(...car.q);this.cabin.position.set(car.x,car.y,car.z);
    this.idle+=dt;
    this.head=recenter(this.head,car.speed,this.idle,dt);
    this.tilt=recenter(this.tilt,car.speed,this.idle,dt);
    this.lean+=(T.MathUtils.clamp(car.turn*car.speed*.0035,-.04,.04)-this.lean)*(1-Math.exp(-6*dt));
    this.eye.set(driver+this.lean,1.206,.268).applyQuaternion(this.cabin.quaternion).add(this.cabin.position);
    this.wheel.rotation.set(-.24,0,car.steer*10.3);
    this.tach.rotation.z=2.28-car.rpm/8000*4.56;
    this.speed.rotation.z=2.28-Math.abs(car.speed)*3.6/200*4.56;
    const value=Math.round(Math.abs(car.speed)*3.6);
    const gear=car.speed<-.05?'R':'D'+(car.gear+1);
    const label=value+gear+car.handbrake;
    if(label!==this.last){
      const c=this.display.getContext('2d')!;
      c.fillStyle='#101b23';c.fillRect(0,0,384,170);c.fillStyle='#e5f7fa';
      c.font='bold 99px monospace';c.fillText(String(value).padStart(3,' '),7,110);
      c.font='bold 59px monospace';c.fillStyle='#f9bf78';c.fillText(gear,261,93);
      c.font='25px sans-serif';c.fillStyle=car.handbrake?'#ff593f':'#a4bec9';
      c.fillText(car.handbrake?'PARK BRAKE':'km/h     •     V U Y O R I N',27,151);
      this.last=label;this.digits.needsUpdate=true;
    }
    const orientation=this.cabin.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(this.tilt-.16,this.head,0,'YXZ')));
    return {orientation,x:this.eye.x,y:this.eye.y,z:this.eye.z,yaw:wrapAngle(car.yaw+this.head),pitch:this.tilt-.16};
  }
}
