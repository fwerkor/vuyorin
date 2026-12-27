import * as THREE from 'three';
import { BODY_STYLES, HEAD_STYLES, PACK_STYLES, type Appearance } from '../shared/appearance';

const textureCache=new Map<string,THREE.CanvasTexture>();
function clothMap(base:string,trim:string,pattern:number):THREE.CanvasTexture {
  const key=base+trim+pattern,cached=textureCache.get(key);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle=base;ctx.fillRect(0,0,256,256);
  for(let i=0;i<256;i+=3){ctx.fillStyle=i%2?'#ffffff10':'#10182013';ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1);}
  const shade=ctx.createLinearGradient(0,0,256,256);shade.addColorStop(0,'#ffffff1d');shade.addColorStop(1,'#00000045');ctx.fillStyle=shade;ctx.fillRect(0,0,256,256);
  ctx.strokeStyle=trim;ctx.lineWidth=3;ctx.globalAlpha=.68;
  ctx.beginPath();ctx.moveTo(128,0);ctx.lineTo(128,256);ctx.stroke();
  ctx.setLineDash([3,5]);ctx.lineWidth=1.3;ctx.strokeStyle='#eee0c0';ctx.strokeRect(15,15,226,226);ctx.setLineDash([]);
  if(pattern===1)for(let i=-256;i<512;i+=70){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+140,256);ctx.stroke();}
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;textureCache.set(key,tex);return tex;
}
function faceMap(head:Appearance['head']):THREE.CanvasTexture {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext('2d')!,skin=head==='sentinel'?'#b98769':head==='wanderer'?'#e0b298':'#d9a77f';
  const g=ctx.createLinearGradient(0,0,256,256);g.addColorStop(0,'#f5d4b3');g.addColorStop(.55,skin);g.addColorStop(1,'#8e5c49');ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  for(const x of [78,178]){
    ctx.fillStyle='#f1e2ce';ctx.beginPath();ctx.ellipse(x,108,22,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#5d665c';ctx.beginPath();ctx.ellipse(x,108,8,9,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#152024';ctx.beginPath();ctx.arc(x,108,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x-2,105,1.8,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#5c3f30';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x-24,83);ctx.quadraticCurveTo(x,72,x+24,85);ctx.stroke();
  }
  ctx.strokeStyle='#a06b56';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(128,117);ctx.lineTo(120,146);ctx.lineTo(135,149);ctx.stroke();
  ctx.strokeStyle='#784c47';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(105,177);ctx.quadraticCurveTo(128,187,151,176);ctx.stroke();
  ctx.fillStyle='#8b503e22';ctx.beginPath();ctx.ellipse(66,153,20,10,0,0,Math.PI*2);ctx.ellipse(190,153,20,10,0,0,Math.PI*2);ctx.fill();
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
const solid=(color:string,metalness=.04,roughness=.68)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
function part(parent:THREE.Object3D,geometry:THREE.BufferGeometry,material:THREE.Material,xyz:[number,number,number],scale?:[number,number,number]){
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...xyz);if(scale)mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function limb(parent:THREE.Object3D,y:number,material:THREE.Material,r=.095,length=.35){
  const pivot=new THREE.Group();pivot.position.y=y;parent.add(pivot);
  part(pivot,new THREE.CapsuleGeometry(r,length,5,10),material,[0,-length*.5,0]);return pivot;
}
/** An articulated 1.9 m traveller, entirely built from geometry and canvas cloth. */
export function createAvatar(look:Appearance):THREE.Group {
  const group=new THREE.Group(),helmet=HEAD_STYLES[look.head],suit=BODY_STYLES[look.body],bag=PACK_STYLES[look.backpack];
  const cloth=new THREE.MeshStandardMaterial({map:clothMap(suit.color,suit.trim,look.body==='frontier'?0:look.body==='neon'?1:2),roughness:.86});
  const canvasBag=new THREE.MeshStandardMaterial({map:clothMap(bag.color,bag.trim,2),roughness:.88});
  const trim=solid(suit.trim,.14,.58),dark=solid('#252d32',.08,.74),skin=solid(look.head==='sentinel'?'#b88a70':'#d7aa87',0,.62);
  const hair=solid(look.head==='wanderer'?'#42302c':'#352b26',0,.88),sole=solid('#161c20',.06,.9),metal=solid('#9d9d8c',.6,.38);
  // Tapered torso, shaped hips and a separate collar replace the capsule body.
  const torso=part(group,new THREE.CylinderGeometry(.28,.22,.56,12,3),cloth,[0,1.19,0],[1.12,1,.65]);
  part(group,new THREE.SphereGeometry(.245,14,10),cloth,[0,.87,0],[1.13,.68,.76]);
  part(group,new THREE.CylinderGeometry(.23,.245,.065,14),dark,[0,.865,0],[1.08,1,.78]);
  part(group,new THREE.BoxGeometry(.07,.055,.035),metal,[0,.87,-.19]);
  part(group,new THREE.TorusGeometry(.105,.035,7,16),cloth,[0,1.49,0]).rotation.x=Math.PI/2;
  part(group,new THREE.CylinderGeometry(.072,.085,.13,10),skin,[0,1.52,0]);
  for(const side of [-1,1]){
    const leg=new THREE.Group();leg.name=side<0?'legL':'legR';leg.position.set(side*.14,.84,0);group.add(leg);
    const thigh=limb(leg,0,cloth,.112,.34);part(thigh,new THREE.SphereGeometry(.115,10,7),cloth,[0,-.38,0],[1,.85,1]);
    const shin=new THREE.Group();shin.name=side<0?'shinL':'shinR';shin.position.y=-.39;thigh.add(shin);
    part(shin,new THREE.CapsuleGeometry(.085,.32,5,10),cloth,[0,-.22,0]);
    part(shin,new THREE.BoxGeometry(.16,.17,.085),dark,[0,-.06,-.09]);
    part(shin,new THREE.BoxGeometry(.195,.13,.32),dark,[0,-.46,-.068]);
    part(shin,new THREE.BoxGeometry(.202,.036,.335),sole,[0,-.536,-.068]);
    for(let k=0;k<3;k++)part(shin,new THREE.BoxGeometry(.12,.009,.014),trim,[0,-.413-k*.025,-.186]);
    const shoulder=new THREE.Group();shoulder.name=side<0?'armL':'armR';shoulder.position.set(side*.305,1.405,0);shoulder.rotation.z=side*.10;group.add(shoulder);
    part(shoulder,new THREE.SphereGeometry(.125,12,8),cloth,[0,-.055,0],[1,.9,.83]);
    const upper=limb(shoulder,-.06,cloth,.082,.25);
    const elbow=new THREE.Group();elbow.position.y=-.32;upper.add(elbow);
    part(elbow,new THREE.SphereGeometry(.087,10,7),dark,[0,0,0],[1,.7,1]);
    const fore=limb(elbow,0,cloth,.072,.235);
    part(fore,new THREE.SphereGeometry(.071,10,7),skin,[0,-.34,-.006],[.82,1.35,.65]);
    for(let i=0;i<4;i++)part(fore,new THREE.CapsuleGeometry(.011,.058,3,5),skin,[(i-1.5)*.025,-.405,-.008]);
    part(fore,new THREE.CylinderGeometry(.077,.077,.075,10),trim,[0,-.25,0]);
    // Chest pockets, zipper, reinforced seams and shoulder patches.
    part(group,new THREE.BoxGeometry(.13,.14,.035),cloth,[side*.15,1.19,-.177]);
    part(group,new THREE.BoxGeometry(.135,.021,.042),trim,[side*.15,1.25,-.195]);
    part(group,new THREE.BoxGeometry(.035,.16,.018),trim,[side*.31,1.19,-.075]);
  }
  part(group,new THREE.BoxGeometry(.015,.48,.02),trim,[0,1.2,-.179]);
  // A small anatomical head, separate jaw, ears, nose and a UV-painted face.
  part(group,new THREE.SphereGeometry(.175,24,18),skin,[0,1.735,0],[.86,1.13,.86]);
  part(group,new THREE.SphereGeometry(.145,18,12),skin,[0,1.644,-.008],[.87,.82,.87]);
  const face=part(group,new THREE.SphereGeometry(.177,24,16,Math.PI*1.06,Math.PI*.88,Math.PI*.22,Math.PI*.58),new THREE.MeshStandardMaterial({map:faceMap(look.head),roughness:.57}),[0,1.73,0],[.89,1.1,.89]);face.castShadow=false;
  part(group,new THREE.ConeGeometry(.025,.072,8),skin,[0,1.717,-.169]).rotation.x=-Math.PI/2;
  for(const side of [-1,1])part(group,new THREE.SphereGeometry(.034,10,8),skin,[side*.157,1.728,0],[.56,1,.62]);
  if(look.head==='wanderer'){
    part(group,new THREE.SphereGeometry(.202,20,14,0,Math.PI*2,0,Math.PI*.72),cloth,[0,1.77,.025],[1,1.1,1]);
    part(group,new THREE.TorusGeometry(.16,.044,8,24,Math.PI*1.7),trim,[0,1.63,-.04]).rotation.z=-Math.PI*.35;
  }else{
    part(group,new THREE.SphereGeometry(.178,20,12,0,Math.PI*2,0,Math.PI*.49),hair,[0,1.786,.013],[.91,1,.93]);
    if(look.head==='explorer'){
      part(group,new THREE.BoxGeometry(.34,.038,.055),dark,[0,1.81,-.139]);
      for(const side of [-1,1])part(group,new THREE.BoxGeometry(.116,.066,.028),new THREE.MeshStandardMaterial({color:'#6a9ca6',roughness:.14,metalness:.55}),[side*.072,1.81,-.167]);
    }else{
      part(group,new THREE.SphereGeometry(.19,20,12,0,Math.PI*2,0,Math.PI*.54),trim,[0,1.79,.018],[1,1,1]);
      part(group,new THREE.BoxGeometry(.38,.035,.19),trim,[0,1.81,-.06]);
    }
  }
  const packDepth=look.backpack==='expedition'?.28:.21,packHeight=look.backpack==='expedition'?.56:.44;
  part(group,new THREE.BoxGeometry(.38,packHeight,packDepth),canvasBag,[0,1.16,.23]);
  part(group,new THREE.BoxGeometry(.33,.16,packDepth+.025),canvasBag,[0,1.04,.24]);
  part(group,new THREE.BoxGeometry(.38,.065,packDepth+.035),trim,[0,1.36,.24]);
  for(const side of [-1,1]){
    part(group,new THREE.BoxGeometry(.048,.48,.04),dark,[side*.19,1.2,-.106]).rotation.z=side*.14;
    part(group,new THREE.BoxGeometry(.046,.07,.02),metal,[side*.2,1.1,-.134]);
    part(group,new THREE.CylinderGeometry(.047,.047,.29,9),canvasBag,[side*.245,1.11,.235]);
  }
  if(look.backpack==='reactor')part(group,new THREE.BoxGeometry(.20,.10,.024),solid('#8cddd0',.3,.3),[0,1.16,.36]);
  const visual=new THREE.Group();visual.name='visual';
  for(const child of [...group.children])visual.add(child);
  group.add(visual);
  group.userData.locomotion={phase:0};
  return group;
}
export function animateAvatar(mesh:THREE.Group,dt:number,speed:number){
  const state=mesh.userData.locomotion as {phase:number};
  state.phase+=dt*(2.2+Math.min(12,speed*1.2));
  const moving=Math.min(1,speed/2),swing=Math.sin(state.phase)*.68*moving,bob=Math.abs(Math.sin(state.phase))*moving*.035+Math.sin(state.phase*.42)*.005;
  const l=mesh.getObjectByName('legL'),r=mesh.getObjectByName('legR'),al=mesh.getObjectByName('armL'),ar=mesh.getObjectByName('armR');
  if(l&&r){l.rotation.x=swing;r.rotation.x=-swing;}
  for(const [name,angle] of [['shinL',swing],['shinR',-swing]] as const){const joint=mesh.getObjectByName(name);if(joint)joint.rotation.x=Math.max(0,-angle)*.62;}
  if(al&&ar){al.rotation.x=-swing*.65+Math.sin(state.phase*.42)*.014;ar.rotation.x=swing*.65-Math.sin(state.phase*.42)*.014;}
  const visual=mesh.getObjectByName('visual');if(visual)visual.position.y=bob;
}
export function disposeAvatar(mesh:THREE.Group):void {
  const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  mesh.traverse(object=>{
    if(object instanceof THREE.Mesh){geometries.add(object.geometry);for(const m of Array.isArray(object.material)?object.material:[object.material])materials.add(m);}
    if(object instanceof THREE.Sprite){object.material.map?.dispose();object.material.dispose();}
  });
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
