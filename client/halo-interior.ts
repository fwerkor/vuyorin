/**
 * HALO EXCHANGE presentation. Shapes come from shared/halo.ts; the server
 * instantiates the exact same solids as Rapier colliders. Only non-physical
 * layers (signage, light halos, material detail) are authored in this file.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Building } from '../shared/city';
import {cabinPose,idleCabin,type Cabin} from '../shared/elevator';
import { HALO_LEVELS, haloInterior, HALO_LIFT, type HaloPart, type HaloFinish } from '../shared/halo';
import { CITY_BASE } from '../shared/world';

const box=new THREE.BoxGeometry(1,1,1);
const cylinder=new THREE.CylinderGeometry(1,1,1,24);
const sphere=new THREE.IcosahedronGeometry(1,2);
const rounded=new RoundedBoxGeometry(1,1,1,3,.09);
const loader=new THREE.TextureLoader();
const mats=new Map<HaloFinish,THREE.Material>();
const textureFiles:Partial<Record<HaloFinish,string>>={
  blacksteel:'graphite', bronze:'brass', marble:'marble', timber:'walnut',
  terrazzo:'terrazzo',fabric:'fabric'
};
function texture(name:string):THREE.Texture{
  const map=loader.load('/assets/halo/'+name+'.png');
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}
function mat(name:HaloFinish):THREE.Material {
  const existing=mats.get(name);
  if(existing)return existing;
  let result:THREE.Material;
  if(name==='glass'||name==='frosted'){
    result=new THREE.MeshPhysicalMaterial({
      color:name==='glass'?'#92ccdf':'#b9e9e7',
      roughness:name==='glass'?.095:.40,metalness:.20,
      transparent:true,opacity:name==='glass'?.16:.49,
      depthWrite:false,side:THREE.DoubleSide,clearcoat:.9,clearcoatRoughness:.08
    });
  }else if(name==='cyan'||name==='amber'){
    const cyan=name==='cyan';
    result=new THREE.MeshStandardMaterial({
      color:cyan?'#67eaff':'#ffe4ac',
      emissive:cyan?'#13d4ff':'#ffb36c',
      emissiveIntensity:cyan?1.45:1.55,
      roughness:.22,metalness:.12
    });
  }else if(name==='plant'){
    result=new THREE.MeshStandardMaterial({color:'#557d3e',roughness:.95,flatShading:true});
  }else if(name==='screen'){
    result=new THREE.MeshStandardMaterial({
      color:'#153c48',emissive:'#0c8ba3',emissiveIntensity:1.5,
      roughness:.25,metalness:.5
    });
  }else if(name==='cream'){
    result=new THREE.MeshStandardMaterial({color:'#e3d7c5',roughness:.77});
  }else{
    const roughness:Partial<Record<HaloFinish,number>>={
      blacksteel:.42,bronze:.28,marble:.37,timber:.7,terrazzo:.49,fabric:.91
    };
    const metalness:Partial<Record<HaloFinish,number>>={
      blacksteel:.4,bronze:.34,marble:.05,timber:.02,terrazzo:.11,fabric:0
    };
    result=new THREE.MeshStandardMaterial({
      map:texture(textureFiles[name]!),
      roughness:roughness[name]??.6,metalness:metalness[name]??0
    });
  }
  mats.set(name,result);
  return result;
}
/**
 * Preserve real-size texturing on extensive walls and floors. The Three.js
 * standard box UVs otherwise stretch one texture across a 36-m-long slab.
 */
function geometry(part:HaloPart):THREE.BufferGeometry{
  const upholstered=part.kind==='box'&&part.finish==='fabric';
  const base=upholstered?rounded:part.kind==='box'?box:part.kind==='cylinder'?cylinder:sphere;
  if(part.finish!=='timber' && part.finish!=='terrazzo'
     && part.finish!=='marble' && part.finish!=='blacksteel')return base;
  if(Math.max(part.w,part.d,part.h)<4)return base;
  const geo=base.clone();
  const uv=geo.getAttribute('uv');
  if(part.kind==='box'){
    const faces=[[part.d,part.h],[part.d,part.h],[part.w,part.d],
      [part.w,part.d],[part.w,part.h],[part.w,part.h]];
    for(let face=0;face<6;face++)for(let v=0;v<4;v++){
      const i=face*4+v;
      uv.setXY(i,uv.getX(i)*faces[face][0]/5,uv.getY(i)*faces[face][1]/5);
    }
  }else{
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,uv.getX(i)*part.w/5,uv.getY(i)*part.h/5);
  }
  uv.needsUpdate=true;
  return geo;
}
function addMesh(group:THREE.Group,part:HaloPart,lod:number):void{
  if(lod>part.detail)return;
  // 'sky-ring' and 'aurora-orbit' are intentionally open circular ribbons,
  // never solid disks hiding the decorated rooms.
  if(part.id.startsWith('sky-ring-')||part.id.startsWith('aurora-orbit-')){
    const radius=part.w/2,geo=new THREE.TorusGeometry(radius,.08,8,48);
    const mesh=new THREE.Mesh(geo,mat(part.finish));
    mesh.position.set(part.x,part.y,part.z);
    mesh.rotation.x=Math.PI/2;
    mesh.userData.ownedGeometry=true;
    group.add(mesh);return;
  }
  const geo=geometry(part);
  const mesh=new THREE.Mesh(geo,mat(part.finish));
  mesh.name=part.id;
  mesh.position.set(part.x,part.y,part.z);
  mesh.rotation.y=part.yaw;
  mesh.scale.set(part.kind==='box'?part.w:part.w/2,part.h,
    part.kind==='box'?part.d:part.d/2);
  mesh.castShadow=lod===0&&part.solid&&
    !['glass','frosted','cyan','amber','screen','fabric'].includes(part.finish);
  mesh.receiveShadow=part.finish!=='cyan'&&part.finish!=='amber';
  if(geo!==box&&geo!==rounded&&geo!==cylinder&&geo!==sphere)mesh.userData.ownedGeometry=true;
  group.add(mesh);
}
/** Localized static signs, texture-owned by their chunks. */
function sign(group:THREE.Group,lines:string[],x:number,y:number,z:number,w:number,
  color:'#63ebf4'|'#ffce85'='#63ebf4',yaw=0):void{
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=256;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.clearRect(0,0,1024,256);
  ctx.fillStyle='rgba(5,18,26,.91)';ctx.fillRect(0,0,1024,256);
  ctx.strokeStyle=color;ctx.lineWidth=6;ctx.strokeRect(9,9,1006,238);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowColor=color;ctx.shadowBlur=16;
  ctx.fillStyle=color;ctx.font='700 73px Arial, sans-serif';
  ctx.fillText(lines[0],512,lines.length>1?96:131,970);
  if(lines.length>1){
    ctx.shadowBlur=0;
    ctx.fillStyle='#dae6e5';ctx.font='500 43px Arial,sans-serif';
    ctx.fillText(lines[1],512,184,940);
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,
    depthWrite:false,toneMapped:false});
  const geo=new THREE.PlaneGeometry(w,w*.25);
  const mesh=new THREE.Mesh(geo,mat);
  mesh.position.set(x,y,z);
  mesh.rotation.y=yaw;
  mesh.userData.ownedGeometry=true;mesh.userData.ownedMaterial=true;
  group.add(mesh);
}
function decorativeElements(group:THREE.Group,b:Building,lod:number):void{
  if(lod>=2)return;
  const {x,z}=b;
  if(lod!==0)return;
  for(const [xx,yy,zz,power] of [[-7,5,7,42],[0,7,0,112],[10,4,-3,38],[-11,4,-7,50],[0,63,0,110]]){
    const light=new THREE.PointLight('#ffdeaa',power,19,2);
    light.position.set(x+xx,CITY_BASE+yy,z+zz);group.add(light);
  }
  // Cascading brass and opal pendant in the open atrium.
  for(let i=0;i<39;i++){
    const a=i*2.4,r=1+2.75*Math.sqrt(i/39),h=9.3-i*.14;
    for(const wire of [true,false]){
      const mesh=new THREE.Mesh(wire?cylinder:sphere,mat(wire?'bronze':'amber'));
      mesh.position.set(x+Math.cos(a)*r,CITY_BASE+13.77-h*(wire?.5:1),z+Math.sin(a)*r);
      if(wire)mesh.scale.set(.012,h,.012);else mesh.scale.set(.21,.5,.21);
      group.add(mesh);
    }
  }
  sign(group,['A U R E L I A','HOTEL   /   SEAFRONT'],x,CITY_BASE+5.89,z+18.15,8.8,'#ffce85');
  sign(group,['A U R E L I A'],x-8.5,CITY_BASE+3.58,z+3.2,5.9,'#ffce85');
  sign(group,['CAFFÈ   LIDO'],x-11.7,CITY_BASE+4.23,z-10.08,5.45,'#ffce85');
  sign(group,['LOUNGE    18'],x,CITY_BASE+62.55,z-14.9,5.7,'#ffce85');
  sign(group,['LIFTS    →'],x+6,CITY_BASE+5.88,z+7.36,3.1,'#ffce85');
  for(const a of [-1,1]){
    const rod=new THREE.Mesh(cylinder,mat('bronze'));rod.position.set(x+6+a,CITY_BASE+6.53,z+7.36);
    rod.scale.set(.012,.6,.012);group.add(rod);
  }
}
export function makeHaloExchange(b:Building,lod:number){
  const group=new THREE.Group();
  if(lod===2){
    const podium=new THREE.Mesh(box,mat('cream'));
    podium.scale.set(36,14,36);podium.position.set(b.x,CITY_BASE+7,b.z);group.add(podium);
  }else for(const part of haloInterior(b))addMesh(group,part,lod);
  decorativeElements(group,b,lod);
  return group;
}

export class HotelLift{
  private root=new THREE.Group();
  private car=new THREE.Group();
  private doors:THREE.Mesh[]=[];
  private canvas=document.createElement('canvas');
  private map:THREE.CanvasTexture;
  private text='';
  constructor(scene:THREE.Scene){
    this.root.position.set(HALO_LIFT.x,0,HALO_LIFT.z);scene.add(this.root);this.root.add(this.car);
    const panel=(parent:THREE.Group,key:HaloFinish,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const m=new THREE.Mesh(box,mat(key));m.position.set(x,y,z);m.scale.set(w,h,d);
      m.receiveShadow=true;parent.add(m);return m;
    };
    this.canvas.width=512;this.canvas.height=128;
    this.map=new THREE.CanvasTexture(this.canvas);this.map.colorSpace=THREE.SRGBColorSpace;
    const screen=new THREE.MeshBasicMaterial({map:this.map});
    const display=(parent:THREE.Group,y:number,z:number,reverse=false)=>{
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.44,.36),screen);
      mesh.position.set(0,y,z);if(reverse)mesh.rotation.y=Math.PI;parent.add(mesh);
    };
    for(const level of HALO_LEVELS){
      for(const a of [-1,1])this.doors.push(panel(this.root,'bronze',a*.56,level+1.27,1.57,1.116,2.54,.07));
      display(this.root,level+2.92,1.73);
    }
    panel(this.car,'terrazzo',0,-.084,0,3.1,.17,3.1);
    panel(this.car,'timber',0,2.7,0,3.1,.18,3.1);
    panel(this.car,'amber',0,2.595,0,2.4,.04,1.87);
    panel(this.car,'timber',0,1.3,-1.47,3.07,2.6,.12);
    panel(this.car,'bronze',0,.98,-1.34,2.83,.065,.075);
    display(this.car,1.91,-1.39);
    display(this.car,2.35,1.29,true);
    for(const a of [-1,1]){
      panel(this.car,'timber',a*1.5,1.29,0,.11,2.58,3.06);
      panel(this.car,'bronze',a*1.36,.98,0,.075,.065,2.9);
      panel(this.car,'amber',a*1.425,1.33,-1.31,.03,2.47,.035);
      panel(this.car,'blacksteel',a*1.31,1.3,1.42,.46,2.6,.15);
      this.doors.push(panel(this.car,'bronze',a*.56,1.28,1.43,1.11,2.56,.09));
    }
    for(let i=0;i<3;i++)panel(this.car,'amber',1.31,1.12+i*.16,1.33,.075,.075,.03);
    const lamp=new THREE.PointLight('#ffe1ac',5.2,4,2);lamp.position.y=2.39;this.car.add(lamp);
    this.update(idleCabin(),38,-147);
  }
  update(c:Cabin,x:number,z:number){
    this.root.visible=Math.hypot(x-38,z+147)<100;
    if(!this.root.visible)return;
    const p=cabinPose(c);
    this.car.position.y=p.y;
    this.doors.forEach((m,i)=>{
      const k=Math.floor(i/2);
      m.position.x=(i%2?1:-1)*(.56+(k===3||k===p.level?p.door*1.11:0));
    });
    const floor=p.y<7?'G':p.y<10.61?'02':String(Math.round(2+(p.y-10.6)/3.25)).padStart(2,'0');
    const label=(c.duration?(c.to>c.from?'▲  ':'▼  '):'')+floor+'    /    '+['LOBBY','GALLERY','SKY BAR'][c.to];
    if(label===this.text)return;
    this.text=label;
    const ctx=this.canvas.getContext('2d')!;
    ctx.fillStyle='#171b1f';ctx.fillRect(0,0,512,128);ctx.fillStyle='#ffe4a4';
    ctx.font='bold 49px sans-serif';ctx.textAlign='center';ctx.fillText(label,256,82,490);
    this.map.needsUpdate=true;
  }
}
