import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CITY_BASE,hash2} from '../shared/world';
import type {Building} from '../shared/city';
import {landmarkFor,landmarkSolids} from '../shared/landmarks';
import {isHalo} from '../shared/halo';
import {makeHaloExchange} from './halo-interior';
import {district} from '../shared/atlas';

export function texture(draw:(c:CanvasRenderingContext2D)=>void,size=1024){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  draw(canvas.getContext('2d')!);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
export function paving(road:boolean){
  const map=texture(c=>{
    c.fillStyle=road?'#45474a':'#bcb5a6';c.fillRect(0,0,1024,1024);
    for(let i=0;i<125000;i++){
      c.fillStyle=i%2?'#10101828':'#fffadb22';
      c.fillRect(hash2(i,22)*1024,hash2(55,i)*1024,3,2);
    }
    if(!road)for(let i=0;i<1024;i+=128){
      c.fillStyle='#46403884';c.fillRect(i,0,2,1024);c.fillRect(0,i,1024,2);
      c.fillStyle='#ffffff5a';c.fillRect(i+2,0,1,1024);c.fillRect(0,i+2,1024,1);
    }
  });
  const m=new T.MeshStandardMaterial({map,roughness:road?.63:.84});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=(instanceMatrix*vec4(position,1.)).xz/8.;');
  };
  return m;
}
export const walls=['#3f6473','#ad6952','#d4c9b1','#edddba','#b7c5c7','#415161'].map((color,k)=>{
  const map=texture(c=>{
    c.fillStyle=color;c.fillRect(0,0,1024,1024);
    if(k===1)for(let i=0;i<128;i++){
      c.fillStyle='#f4dfc830';c.fillRect(0,i*8,1024,1);
      for(let j=0;j<48;j++)c.fillRect(j*24+(i%2)*12,i*8,1,8);
    }
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const r=hash2(i+16*k,j+22);
      c.save();c.translate(i*256,j*256);
      const a=k===0||k===5?6:k===4?19:46,top=k===0?9:29,w=256-a*2,h=228-top;
      c.fillStyle='#32251f77';c.fillRect(a-5,top-4,w+11,h+15);
      const g=c.createLinearGradient(0,top,0,228);
      g.addColorStop(0,r>.88?'#ffdb96':r>.4?'#7291a0':'#4b6b7a');
      g.addColorStop(.6,r>.88?'#ba8961':'#344e61');g.addColorStop(1,'#1a2a36');
      c.fillStyle=g;c.fillRect(a,top,w,h);
      for(let p=0;p<5;p++){
        c.fillStyle='#15293860';c.fillRect(a+p*w/5,120+r*49+p*6,w/5,43);
      }
      if(r<.35){
        c.fillStyle='#d5ceb5a6';
        for(let l=0;l<6+20*r;l++)c.fillRect(a,top+l*6,w,4);
      }
      c.fillStyle='#18232e';c.fillRect(a,top,w,8);c.fillRect(125,top,6,h);c.fillRect(a,top+48,w,5);
      c.fillStyle='#ecdec0';c.fillRect(a-7,226,w+14,6);
      c.fillStyle='#110f102e';c.fillRect(0,0,256,13);
      c.restore();
    }
  });
  return new T.MeshStandardMaterial({map,roughness:.52,vertexColors:true});
});
const shops=['VIA   MARE','S O L A','CAFFÈ  LIDO','AURELIA','PIAZZA','O R S O','SAIL CLUB','PORTICO'];
const shop=new T.MeshStandardMaterial({map:texture(c=>{
  for(let i=0;i<8;i++){
    c.save();c.translate(0,i*128);
    c.fillStyle=['#183c3c','#763e32','#253948','#a27249'][i%4];c.fillRect(0,0,1024,128);
    c.fillStyle='#ffe8b1';c.fillRect(0,6,1024,3);c.fillRect(0,119,1024,3);
    c.font='bold 78px Georgia,serif';c.textAlign='center';c.fillText(shops[i],512,92,960);c.restore();
  }
}),roughness:.7});
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.66});
const cube=new T.BoxGeometry();
const cylinder=new T.CylinderGeometry(.5,.5,1,32);
function colored(g:T.BufferGeometry,color:string){
  const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3)c.toArray(a,i);
  g.setAttribute('color',new T.BufferAttribute(a,3));return g;
}
export function architecture(group:T.Group,buildings:Building[],lod:number){
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  function add(mat:T.Material,g:T.BufferGeometry){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat)!.push(g);
  }
  function trim(x:number,y:number,z:number,w:number,h:number,d:number,color:string,round=false){
    add(finish,colored((round?cylinder:cube).clone().scale(w,h,d).translate(x,y,z),color));
  }
  function face(x:number,y:number,z:number,w:number,h:number,d:number,k:number,round=false){
    const g=(round?cylinder:cube).clone(),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const span=round?w*Math.PI:i<8?d:w;
      uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(span/3.2))*.25,uv.getY(i)*Math.max(1,Math.round(h/3.45))*.25);
    }
    add(walls[k],colored(g.scale(w,h,d).translate(x,y,z),hash2(x,z)>.5?'#ffffff':'#d7e1e3'));
    trim(x,y+h/2+.1,z,w+.38,.29,d+.38,k===0?'#334e5a':'#ead8b9',round);
  }
  function retail(b:Building,w:number,d:number,name?:string){
    const {x,z}=b;
    for(let side=0;side<4;side++){
      const angle=side*Math.PI/2,nx=Math.sin(angle),nz=Math.cos(angle);
      const len=side%2?d:w,r=(side%2?w:d)/2;
      const count=Math.max(1,Math.round(len/6)),width=len/count;
      for(let j=0;j<count;j++){
        const off=(j+.5)*width-len/2,px=x+off*nz+nx*r,pz=z-off*nx+nz*r;
        const key=name?3:Math.floor(hash2(px,pz)*8);
        function strip(y:number,out:number,a:number,h:number,depth:number,color:string,shift=0){
          trim(px+nx*out+nz*shift,CITY_BASE+y,pz+nz*out-nx*shift,side%2?depth:a,h,side%2?a:depth,color);
        }
        strip(1.59,.035,width-.32,2.92,.09,key%2?'#315261':'#263e4b');
        strip(2.18,.089,width-.38,.54,.02,'#597687');
        for(const side of [-1,1]){
          strip(1.48,.1,.07,2.7,.08,'#b49a73',side*width*.21);
          strip(1.32,.16,.043,.46,.05,'#f4d8a6',side*.16);
        }
        strip(1.52,.1,.1,2.94,.12,'#ae8b5f');
        strip(1.55,.05,.35,3.1,.32,'#ead6b3',width/2);
        strip(.38,.13,width-.3,.39,.25,'#534d47');
        strip(2.53,.14,width-.3,.09,.08,'#b69670');
        strip(3.58,.38,width,.15,.95,'#e3c99f');
        const sign=new T.PlaneGeometry(width-.32,.7),uv=sign.attributes.uv;
        for(let i=0;i<4;i++)uv.setY(i,(7-key+uv.getY(i)*.98+.01)/8);
        add(shop,sign.rotateY(angle).translate(px+nx*.22,CITY_BASE+3.16,pz+nz*.22));
        if(key%2===0){
          strip(2.79,.73,width-.5,.13,1.42,key===2?'#a44732':'#245758');
          strip(2.67,1.4,width-.5,.22,.07,key===2?'#943e30':'#224848');
        }
      }
    }
  }
  for(const b of buildings){
    const {x,z,w,h,d}=b,area=district(x,z),spec=landmarkFor(b);
    if(isHalo(b)){
      group.add(makeHaloExchange(b,lod));
      // Guestroom wings leave the lift core open through the full height.
      face(x-3.6,CITY_BASE+36.4,z,21.8,44.2,26,0);
      face(x+10.95,CITY_BASE+36.4,z+4.2,7.3,44.2,17.6,0);
      face(x+10.95,CITY_BASE+36.4,z-11.15,7.3,44.2,3.7,0);
      for(const side of [-1,1])for(let i=-6;i<=6;i++)
        trim(x+i*2.31,CITY_BASE+36.4,z+side*13.08,.21,44.9,.52,'#dbc097');
      for(let i=0;i<14;i++)trim(x,CITY_BASE+14.4+i*3.43,z+13.45,29.6,.22,1.42,'#e7d8bf');
      trim(x,CITY_BASE+59,z+15.8,34,.22,.44,'#b19362');
      for(let i=0;i<4;i++)trim(x,CITY_BASE+66.68+i*.52,z,34-i*1.3,.3,32-i*1.3,'#ddc39a');
      trim(x,CITY_BASE+69.8,z,22,3.6,16,'#304458');
      trim(x,CITY_BASE+71.7,z,23,.31,17,'#dcb67a');
      continue;
    }
    if(spec){
      for(const [index,s] of landmarkSolids(b).entries()){
        const rounded=s.kind!=='box',k=index===0?2:s.finish==='glass'?0:s.finish==='metal'?5:3;
        face(s.x,s.y,s.z,s.w,s.h,s.d,k,rounded);
        if(!index&&!lod)retail(b,s.w,s.d,spec.name);
        if(lod===2||!index)continue;
        const col=s.finish==='metal'?'#a98251':'#d7c9ac';
        if(rounded){
          for(let i=0;i<20;i++){
            const a=i*Math.PI/10;
            trim(s.x+s.w/2*Math.sin(a),s.y,s.z+s.d/2*Math.cos(a),.28,s.h,.28,col);
          }
        }else for(const sign of [-1,1]){
          for(let j=0;j<=8;j++){
            trim(s.x+s.w*(j/8-.5),s.y,s.z+sign*s.d/2,.28,s.h,.45,col);
            trim(s.x+sign*s.w/2,s.y,s.z+s.d*(j/8-.5),.45,s.h,.28,col);
          }
        }
      }
      continue;
    }
    face(x,CITY_BASE+h/2,z,w,h,d,area===4?4:b.style);
    if(area===2||area===6){
      const roof=new T.ConeGeometry(.72,1,4).rotateY(Math.PI/4).scale(w+.9,3,d+.9);
      add(finish,colored(roof.translate(x,CITY_BASE+h+1.58,z),b.seed>.5?'#af5134':'#974128'));
      trim(x+w*.28,CITY_BASE+h+1.6,z,1.12,3.3,.85,'#cbb896');
    }
    if(lod===2)continue;
    if(area!==6&&area!==2){
      for(let j=0;j<3;j++){
        trim(x+(j-1)*w*.2,CITY_BASE+h+.71,z-d*.2,w*.14,1.2,2.6,'#787d7a');
        trim(x+(j-1)*w*.2,CITY_BASE+h+1.34,z-d*.2,w*.11,.1,2.14,'#495157');
      }
    }
    if(area===4||area===0||area===2){
      for(let j=1;j<b.floors;j++){
        const yy=CITY_BASE+j*3.45;
        trim(x,yy,z,w+1.4,.24,d+1.4,'#f0dfc4');
        if(!lod)for(const sign of [-1,1]){
          trim(x,yy+.82,z+sign*(d/2+.65),w,.07,.08,'#384749');
          trim(x+sign*(w/2+.65),yy+.82,z,.08,.07,d,'#384749');
        }
      }
    }
    if(area===5){
      trim(x,CITY_BASE+h+2,z,w*.68,4,d*.74,'#536b72');
      if(b.seed>.53)trim(x,CITY_BASE+h+10,z,.46,19,.46,'#b7b1a7');
    }
    if(!lod && area!==6)retail(b,w,d);
  }
  for(const [mat,gs] of batches){
    const mesh=new T.Mesh(mergeGeometries(gs),mat);
    mesh.receiveShadow=true;mesh.castShadow=lod===0&&mat!==shop;mesh.userData.ownedGeometry=true;group.add(mesh);
  }
}
