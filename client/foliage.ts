import * as T from 'three';
import {hash2} from '../shared/world';

// Crossed sprays give each cluster a porous silhouette and a broken shadow.
const sheet=document.createElement('canvas');
sheet.width=sheet.height=256;
const ctx=sheet.getContext('2d')!;
for(let i=0;i<680;i++){
  const a=i*2.39996,r=113*Math.sqrt(hash2(i,12));
  const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
  const value=Math.round(110+(256-y)*.34+hash2(i,29)*58);
  ctx.fillStyle='rgb('+value+','+value+','+value+')';
  ctx.beginPath();ctx.ellipse(x,y,4+hash2(i,16)*5,12,a+hash2(i,22)*3,0,Math.PI*2);ctx.fill();
}
const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;
export const leaves=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.43});
const pos:number[]=[],uv:number[]=[];
for(let i=0;i<14;i++){
  const a=i*2.4,r=i<4?0:.61;
  const o=new T.Vector3(Math.sin(a)*r,hash2(i,18)-.42,Math.cos(a)*r);
  const rot=new T.Euler(hash2(i,1)*1.3-.65,a+.44,hash2(i,45)*2);
  for(const j of [0,1,2,2,1,3]){
    const u=j%2,v=j>>1;
    pos.push(...new T.Vector3((u-.5)*1.66,(v-.5)*1.54,0).applyEuler(rot).add(o).toArray());
    uv.push(u,v);
  }
}
export const crown=new T.BufferGeometry();
crown.setAttribute('position',new T.Float32BufferAttribute(pos,3));crown.setAttribute('uv',new T.Float32BufferAttribute(uv,2));crown.computeVertexNormals();
