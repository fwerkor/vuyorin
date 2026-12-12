import * as T from 'three';
import {crown,leaves} from './foliage';
import {surface} from './metropolis';
import {hotel} from '../shared/city';
import {CITY_BASE,hash2} from '../shared/world';
import {resort} from '../shared/resort';

function stone(id:string){
  const m=surface(id).clone();
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 repeatSize=(abs(normal.y)>.8?span.xz:(abs(normal.x)>.8?span.zy:span.xy))/3.;
      vMapUv*=repeatSize;
      vNormalMapUv*=repeatSize;
    `);
  };
  return m;
}
function nameplate(group:T.Group,y:number,z:number,width:number){
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=192;
  const ctx=canvas.getContext('2d')!;
  ctx.font='146px Georgia, serif';ctx.textAlign='center';ctx.fillStyle='#ffe4a2';
  ctx.fillText('A U R E L I A',768,147);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mesh=new T.Mesh(new T.PlaneGeometry(width,width/8),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  mesh.position.set(0,y,z);group.add(mesh);
}
export function makeResort(clock:{value:number}){
  const g=new T.Group();g.position.set(hotel.x,CITY_BASE,hotel.z);
  const standard=(color:string,metalness=0,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const palette={
    ashlar:stone('sandstone_blocks_05'),oak:stone('brown_planks_03'),sand:stone('concrete_tiles_02'),
    hedge:stone('grass_path_2'),gold:standard('#cf9350',.72,.26),dark:standard('#263039',.43,.36),
    glass:new T.MeshStandardMaterial({color:'#85b8c8',transparent:true,opacity:.28,depthWrite:false,metalness:.55,roughness:.12}),
    ivory:standard('#e9dfc6'),teal:standard('#205253'),velvet:standard('#9f4833'),slate:standard('#48575a'),
    water:standard('#238b99',.62,.09),light:new T.MeshBasicMaterial({color:'#ffe6ab'}),
    pane:standard('#477288',.68,.16),shade:standard('#213647',.52,.19),linen:standard('#a39883',.26,.33)
  };
  type Key=keyof typeof palette;
  const batches=new Map<T.Material,T.Matrix4[]>(),rounds=new Map<T.Material,T.Matrix4[]>();
  function put(k:Key,x:number,y:number,z:number,w:number,h:number,d:number,round=false){
    const m=palette[k],map=round?rounds:batches;
    if(!map.has(m))map.set(m,[]);
    map.get(m)!.push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  const shrubs=new T.InstancedMesh(crown,leaves,12*16);
  let n=0;
  for(const p of resort)if(p.finish==='hedge'){
    for(let j=0;j<16;j++){
      const x=p.x+(j%2-.5)*.86,z=p.z+Math.floor(j/2)-3.5;
      const r=hash2(x,z);
      shrubs.setMatrixAt(n,new T.Matrix4().makeRotationY(r*5).scale(new T.Vector3(.68,.39+r*.28,.7)).setPosition(x,1.13,z));
      shrubs.setColorAt(n++,new T.Color(r>.5?'#6b8737':'#447037'));
    }
  }
  shrubs.count=n;shrubs.castShadow=shrubs.receiveShadow=true;g.add(shrubs);
  for(const p of resort)put(p.finish,p.x,p.y,p.z,p.w,p.h,p.d,p.round);
  // A continuous seaside boardwalk and apron at the south crossing.
  put('oak',-28,.045,143,2070,.11,9);
  put('sand',0,.055,117,32,.12,43);
  for(const z of [138.6,147.4])put('ivory',-28,.08,z,2070,.06,.29);
  // Ballistic arcs of fountain spray, rendered as a single point batch.
  const droplets:number[]=[];
  for(const x of [-23,23])for(const z of [31,44,57]){
    for(let j=0;j<12;j++)for(let k=0;k<46;k++){
      const angle=j*Math.PI/6;
      droplets.push(x,angle,z,k/46+hash2(j,k)*.017);
    }
  }
  const spray=new T.BufferGeometry();
  const sprayData=new T.InterleavedBuffer(new Float32Array(droplets),4);
  spray.setAttribute('position',new T.InterleavedBufferAttribute(sprayData,3,0));
  spray.setAttribute('phase',new T.InterleavedBufferAttribute(sprayData,1,3));
  const jets=new T.Points(spray,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock},
    vertexShader:`
      uniform float clock;
      attribute float phase;
      void main(){
        float t=fract(phase+clock*.81);
        vec3 p=vec3(position.x,1.43+6.8*t-7.5*t*t,position.z);
        p.xz+=vec2(cos(position.y),sin(position.y))*(.45+1.97*t);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(61./max(1.,-view.z),1.,8.);
      }`,
    fragmentShader:`void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.83,.95,1.,.58*(1.-smoothstep(.24,.5,d)));
    }`
  }));
  jets.frustumCulled=false;g.add(jets);
  put('sand',0,.08,17,154,.16,128);
  for(const s of [-1,1]){
    for(const dx of [3.6,4,14,31,32])put('slate',s*dx,.166,50,.14,.01,62);
    put('hedge',s*55,.17,48,28,.02,46);
    for(let j=0;j<7;j++)put('ashlar',s*55,.185,30+j*6,28,.015,1.75);
    // Paired guest towers with a recessed penthouse at each end of the skyline.
    const x=s*43,count=s<0?16:20;
    for(const face of [-1,1]){
      const z=face===1?18.1:-44.1;
      put('pane',x,10.58,z,49.7,6.24,.16);
      for(let j=-10;j<=10;j++)put(j%2?'gold':'ivory',x+j*2.46,10.58,z+face*.18,.21,6.6,.48);
      put('ashlar',x,14,z,50.5,.73,1.6);
    }
    for(let i=0;i<count;i++){
      const bays=i<count-3?10:i<count-1?8:6,w=bays*4.32,y=14.25+i*3.65;
      put('ashlar',x,y+1.8,-11,w,3.65,34);
      put('ivory',x,y+3.57,-11,w+1,.3,36.6);
      for(const face of [-1,1]){
        const z=-11+face*17;
        for(let j=0;j<bays;j++){
          const u=x+(j-(bays-1)/2)*4.32,r=hash2(u,i+91);
          put(r<.18?'linen':r<.61?'pane':'shade',u,y+1.86,z+.12*face,4.12,3.2,.21);
          put('dark',u+.33,y+1.81,z+.26*face,.09,3.28,.1);
          put(j%3?'ashlar':'ivory',u-2.07,y+1.8,z+.57*face,.26,3.6,1.42);
        }
        put('teal',x,y+.6,z+face*1.19,w,.82,.1);
        put('gold',x,y+1.04,z+face*1.19,w,.09,.14);
        for(let j=-3;j<=3;j++)put('pane',x+face*(w/2+.03),y+1.81,-11+j*4.3,.17,2.96,3.62);
      }
    }
    const top=14.25+3.65*count;
    put('dark',x,top+1.54,-11,20,3.08,24);
    for(let j=0;j<4;j++)put('gold',x,top+.48+j*.82,-11,20.6,.12,24.6);
    // Keep the lift shaft clear through the full height of the central block.
    put('ashlar',17.84*s,36.6,0,.42,44.8,28);
    put('shade',0,36.6,s*13.9,36,44.8,.3);
    for(let i=0;i<=12;i++)put('slate',0,14.36+i*3.7,s*14.2,36,.39,.48);
    for(let i=-8;i<=8;i++){
      put(i%4?'gold':'ashlar',i*2.21,36.65,s*14.5,i%4?.14:.51,45.2,1.23);
    }
    put('ivory',0,59,s*15,36,.8,2.1);
    put('gold',0,66.54,s*15.9,36,.32,.6);
  }
  put('slate',0,66.84,0,36,.56,32);
  put('dark',0,8.43,29.63,28,1.66,.65);
  put('gold',0,9.29,29.64,28.1,.105,.77);
  nameplate(g,8.45,30,16);
  put('dark',0,56.58,15.27,28,3.5,.36);
  nameplate(g,56.54,15.52,29);
  for(const radius of [5.4,5.65,6.1]){
    const ring=new T.Mesh(new T.RingGeometry(radius,radius+.11,96),palette.gold);
    ring.rotation.x=-Math.PI/2;ring.position.set(0,.18,73);g.add(ring);
  }
  for(const map of [batches,rounds]){
    const geo=map===rounds?new T.CylinderGeometry(.5,.5,1,20):new T.BoxGeometry();
    for(const [m,matrices] of map){
      const mesh=new T.InstancedMesh(geo,m,matrices.length);
      matrices.forEach((v,i)=>mesh.setMatrixAt(i,v));
      mesh.castShadow=!m.transparent;mesh.receiveShadow=true;g.add(mesh);
    }
  }
  return g;
}
