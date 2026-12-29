import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import type {Ship} from '../shared/ship';
export class ShipModel{
  readonly group=new T.Group();
  private radar=new T.Group();
  constructor(scene:T.Scene){
    this.group.name='mirror-lake-explorer-ship';scene.add(this.group);
    const hull=new T.MeshStandardMaterial({color:'#d5ded4',roughness:.38,metalness:.28});
    const teal=new T.MeshStandardMaterial({color:'#2f6970',roughness:.45,metalness:.32});
    const dark=new T.MeshStandardMaterial({color:'#24363d',roughness:.52,metalness:.4});
    const wood=new T.MeshStandardMaterial({color:'#9d8458',roughness:.74});
    const glass=new T.MeshStandardMaterial({color:'#75aab4',roughness:.13,metalness:.4,transparent:true,opacity:.55});
    const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,parent=this.group)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
    };
    add(new T.BoxGeometry(4.6,.75,11.5),hull,0,.2,0);
    add(new T.ConeGeometry(2.3,4.0,4),hull,0,.2,-7.2).rotation.set(Math.PI/2,Math.PI/4,0);
    add(new T.BoxGeometry(4.2,.16,11.2),wood,0,.68,0);
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.16,.65,11.3),teal,side*2.25,1.0,0);
      for(const z of [-5,-2,1,4])add(new T.CylinderGeometry(.05,.05,.8,8),dark,side*2.14,1.24,z);
    }
    add(new T.BoxGeometry(3.45,2.15,4.0),teal,0,1.7,1.4);
    add(new T.BoxGeometry(3.25,1.0,.06),glass,0,2.0,-.66);
    for(const side of [-1,1])add(new T.BoxGeometry(.06,1.0,3.7),glass,side*1.76,2.0,1.4);
    add(new T.BoxGeometry(3.8,.18,4.4),dark,0,2.85,1.4);
    add(new T.BoxGeometry(2.6,1.35,2.4),hull,0,3.45,1.8);
    add(new T.BoxGeometry(2.4,.64,.07),glass,0,3.65,.56);
    add(new T.BoxGeometry(2.9,.13,2.8),teal,0,4.18,1.8);
    add(new T.BoxGeometry(.8,.35,1.1),dark,0,1.24,-3.3);
    add(new T.BoxGeometry(1.5,.62,.55),dark,0,3.1,.15);
    add(new T.BoxGeometry(1.2,.08,.48),new T.MeshStandardMaterial({color:'#88c6c3',emissive:'#346b68',emissiveIntensity:.8}),0,3.45,.1);
    add(new T.BoxGeometry(2.2,.18,2.8),wood,0,1.14,4.7);
    add(new T.BoxGeometry(1.7,.45,.6),teal,0,1.55,5.35);
    for(const side of [-1,1])add(new T.BoxGeometry(.18,1.2,.18),dark,side*1.65,2.0,-3.7);
    this.radar.position.set(0,4.8,1.8);this.group.add(this.radar);
    add(new T.CylinderGeometry(.07,.07,1.1,8),dark,0,-.45,0,this.radar);
    add(new T.BoxGeometry(1.65,.08,.22),teal,0,.05,0,this.radar);
    add(new T.CylinderGeometry(.22,.3,.55,12),dark,0,-.05,-1.0,this.radar);
    batchStaticMeshes(this.group,new Set([this.radar]));
  }
  update(ship:Ship){
    this.group.position.set(ship.x,ship.y,ship.z);this.group.quaternion.set(...ship.q);
    this.radar.rotation.y=ship.radar;
  }
}
