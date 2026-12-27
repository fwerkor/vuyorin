import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CITY_BASE,hash2,terrainHeight} from '../shared/world';
import {WHEEL} from '../shared/boulevard';

const ivory='#f6e8cc',blue='#214c62',red='#c95a43';
const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(1,1,1,8);
const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.63});
class Assembly{
  parts:T.BufferGeometry[]=[];
  add(g:T.BufferGeometry,c:string,x:number,y:number,z:number){
    const a=new Float32Array(g.attributes.position.count*3),color=new T.Color(c);
    for(let i=0;i<a.length;i+=3)color.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));this.parts.push(g.translate(x,y,z));
  }
  box(c:string,x:number,y:number,z:number,w:number,h:number,d:number){
    this.add(cube.clone().scale(w,h,d),c,x,y,z);
  }
  tube(c:string,r:number,x:number,y:number,z:number,X:number,Y:number,Z:number){
    const a=new T.Vector3(X-x,Y-y,Z-z);
    const g=pole.clone().scale(r,a.length(),r);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),a.normalize()));
    this.add(g,c,(x+X)/2,(y+Y)/2,(z+Z)/2);
  }
  mesh(){
    const m=new T.Mesh(mergeGeometries(this.parts),mat);
    m.receiveShadow=m.castShadow=true;return m;
  }
}
export class Seafront{
  readonly group=new T.Group();
  private wheel:T.Mesh;
  private cars:T.Mesh[]=[];
  private root=new T.Group();
  constructor(scene:T.Object3D){
    this.group.name='azure-coast-seafront';scene.add(this.group);
    const rim=new Assembly(),supports=new Assembly();
    this.root.position.set(WHEEL.x,CITY_BASE+36,WHEEL.z);this.group.add(this.root);
    for(const a of [-1,1]){
      for(const r of [29,31])rim.add(new T.TorusGeometry(r,.18,6,80),ivory,0,0,a*1.7);
      for(const b of [-1,1])supports.tube(ivory,.72,0,0,a*3,b*11,-36,a*6);
      supports.tube(red,1.76,0,0,0,0,0,a*4);
    }
    for(let j=0;j<40;j++){
      const t=j*Math.PI/20,u=t+Math.PI/20,x=31*Math.cos(t),y=31*Math.sin(t);
      rim.tube(ivory,.1,x,y,-1.7,x,y,1.7);
      for(const a of [-1,1]){
        rim.tube(blue,.042,0,0,a*2.5,x,y,a*1.7);
        rim.tube(ivory,.115,x,y,a*1.7,29*Math.cos(u),29*Math.sin(u),a*1.7);
      }
    }
    for(let j=0;j<20;j++){
      const car=new Assembly();
      car.box(blue,0,-.6,0,2.36,1.9,3.45);
      for(const y of [-1.53,.39])car.box(j%2?ivory:red,0,y,0,2.54,.21,3.63);
      for(const x of [-1.17,0,1.17])car.box(ivory,x,-.63,0,.08,1.86,3.5);
      const m=car.mesh();this.root.add(m);this.cars.push(m);
    }
    this.wheel=rim.mesh();this.root.add(this.wheel,supports.mesh());
    // Sails sit beyond the shallow shelf. Cluster moorings along the curved shore.
    for(const center of [-620,-400,210,522,750]){
      const boats=new Assembly();
      for(let i=0;i<10;i++){
        const x=center+hash2(i,center)*152,z=145+i*11,r=.6+hash2(center,i)*.84;
        boats.add(new T.CylinderGeometry(1,.67,1,12).scale(6*r,1.6*r,1.8*r),ivory,x,.32,z);
        boats.box(blue,x,.94*r,z,9*r,.32,2.75*r);
        boats.tube(blue,.067,x,1,z,x,15*r,z);
        for(const a of [-1,1]){
          const g=new T.PlaneGeometry(1,1);
          const p=g.attributes.position;
          p.setXYZ(0,0,14*r,0);p.setXYZ(1,.13*a,14*r,0);
          p.setXYZ(2,.18*a,2*r,0);p.setXYZ(3,5*a*r,2*r,0);
          g.computeVertexNormals();boats.add(g,a===1&&i%3===0?red:ivory,x,0,z);
        }
      }
      this.group.add(boats.mesh());
      const beach=new Assembly();
      for(let j=0;j<17;j++){
        const x=center+j*8,z=40+hash2(x,5)*10,y=terrainHeight(x,z);
        if(y<1.4)continue;
        beach.tube(ivory,.04,x,y,z,x,y+2.42,z);
        beach.add(new T.ConeGeometry(1.72,.76,12),j%2?red:ivory,x,y+2.28,z);
        for(const a of [-1,1])beach.box(ivory,x+a*.7,y+.18,z+.58,.73,.16,1.92);
      }
      this.group.add(beach.mesh());
    }
  }
  update(t:number){
    this.wheel.rotation.z=t*.047;
    this.cars.forEach((m,i)=>{
      const a=i*Math.PI/10+this.wheel.rotation.z;
      m.position.set(31*Math.cos(a),31*Math.sin(a),0);
    });
  }
}
