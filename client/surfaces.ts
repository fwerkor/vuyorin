import * as T from 'three';
import {hash2} from '../shared/world';

const palette:Record<string,string>={
  pavement_02:'#8e8981',concrete_tiles_02:'#b3ada2',sandstone_blocks_05:'#ceb697',
  brown_planks_03:'#77472a',grass_path_2:'#527338',walnut:'#75472e',terrazzo:'#bbb4a9',
  brass:'#c99655',marble:'#e3dfd6',graphite:'#343a41',fabric:'#245050'
};
const patterns=new Map<string,T.CanvasTexture>();
export function pattern(id:string){
  const cached=patterns.get(id);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle=palette[id]??'#99938b';ctx.fillRect(0,0,512,512);
  const wood=id==='walnut'||id==='brown_planks_03';
  const tile=id==='pavement_02'||id==='concrete_tiles_02'||id==='sandstone_blocks_05';
  if(tile||wood){
    const w=wood?512:id==='sandstone_blocks_05'?128:64,h=wood?32:64;
    for(let y=0;y<512;y+=h)for(let x=-w;x<512;x+=w){
      const left=x+(id==='concrete_tiles_02'?0:(y/h%2)*w*.5);
      ctx.fillStyle='rgba(30,21,13,'+hash2(left,y)*.11+')';ctx.fillRect(left,y,w,h);
      ctx.strokeStyle='#261f1745';ctx.lineWidth=1.35;ctx.strokeRect(left,y,w,h);
      ctx.fillStyle='#fff4df40';ctx.fillRect(left+1,y+1,w-2,1);
    }
  }
  if(wood||id==='marble'||id==='brass'||id==='fabric'){
    for(let i=0;i<(id==='marble'?34:530);i++){
      const y=hash2(i,31)*512,a=wood?3:id==='marble'?91:.23;
      ctx.strokeStyle=i%3?'#170f0c26':'#fff5d91c';ctx.lineWidth=.3+hash2(i,24);
      ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(145,y+a,346,y-a*1.4,512,y);ctx.stroke();
      if(id==='fabric'){ctx.fillStyle='#10221635';ctx.fillRect(i,0,1,512);}
    }
  }
  for(let i=0;i<6200;i++){
    const x=hash2(i,4)*512,y=hash2(i,5)*512,r=.4+hash2(i,8)*(id==='terrazzo'?2.6:id==='grass_path_2'?3:1);
    ctx.fillStyle=i%2?'#150e0823':'#fff6cf27';
    ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y-r);ctx.lineTo(x+r*.4,y+r);ctx.fill();
  }
  const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;
  patterns.set(id,t);return t;
}

// Grain is anchored in metres, with a derivative cutoff to avoid distant shimmer.
function asphalt(){
  const mat=new T.MeshStandardMaterial({color:'#494d50',roughness:.88,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 roadXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 pRoad=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        pRoad=instanceMatrix*pRoad;
      #endif
      roadXZ=(modelMatrix*pRoad).xz;`);
    s.fragmentShader=`
      varying vec2 roadXZ;
      float seedRoad(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
      }
      float roughRoad(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(seedRoad(i),seedRoad(i+vec2(1,0)),u.x),
          mix(seedRoad(i+vec2(0,1)),seedRoad(i+1.),u.x),u.y)-.5;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 rp=roadXZ;
      float footprint=length(fwidth(rp));
      float gravel=roughRoad(rp*91.)*(1.-smoothstep(.003,.025,footprint));
      float grain=roughRoad(rp*23.)*(1.-smoothstep(.015,.11,footprint));
      float wear=roughRoad(rp*.31)+.4*roughRoad(rp*1.13);
      diffuseColor.rgb*=1.+gravel*.94+grain*.53+wear*.22+roughRoad(rp*.053)*.19;
    `);
  };
  return mat;
}
const materials=new Map<string,T.MeshStandardMaterial>();
export function surface(id:string){
  let mat=materials.get(id);
  if(!mat){
    mat=id==='asphalt_02'?asphalt():new T.MeshStandardMaterial({map:pattern(id),roughness:.82,side:T.DoubleSide});
    materials.set(id,mat);
  }
  return mat;
}
