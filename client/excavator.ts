import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import type {Excavator} from '../shared/excavator';
export class ExcavatorModel{
  readonly group=new T.Group();
  readonly stone:T.Group;
  private boom=new T.Group();
  private bucket=new T.Group();
  constructor(scene:T.Scene){
    this.group.name='canyon-shared-excavator';scene.add(this.group);
    const yellow=new T.MeshStandardMaterial({color:'#d3a33e',roughness:.58,metalness:.35});
    const dark=new T.MeshStandardMaterial({color:'#263133',roughness:.7,metalness:.5});
    const metal=new T.MeshStandardMaterial({color:'#a0b4ad',roughness:.35,metalness:.75});
    const glass=new T.MeshStandardMaterial({color:'#507c83',roughness:.2,metalness:.4,transparent:true,opacity:.76});
    const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,parent=this.group)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
    };
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.65,.66,3.3),dark,side*1.0,.45,0);
      for(let i=0;i<9;i++)add(new T.BoxGeometry(.73,.10,.25),metal,side*1.0,.10,-1.4+i*.35);
    }
    add(new T.CylinderGeometry(1.1,1.1,.35,18),dark,0,.95,0);
    add(new T.BoxGeometry(2.7,.46,3.2),yellow,0,1.28,0);
    add(new T.BoxGeometry(1.22,1.65,1.32),yellow,-.67,2.25,.28);
    add(new T.BoxGeometry(1.1,1.05,.07),glass,-.67,2.4,-.42);
    add(new T.BoxGeometry(.07,1.08,1.16),glass,-1.30,2.4,.26);
    add(new T.BoxGeometry(1.45,.17,1.54),dark,-.67,3.13,.28);
    this.boom.position.set(.52,1.73,-.60);this.group.add(this.boom);
    add(new T.BoxGeometry(.38,.46,3.6),yellow,0,.95,-1.65,this.boom).rotation.x=.50;
    add(new T.BoxGeometry(.29,.34,2.7),yellow,0,2.24,-3.27,this.boom).rotation.x=-.47;
    add(new T.CylinderGeometry(.09,.09,2.7,10),metal,.23,.58,-1.45,this.boom).rotation.x=.48;
    this.bucket.position.set(0,1.65,-4.65);this.boom.add(this.bucket);
    add(new T.BoxGeometry(1.05,.68,.85),yellow,0,0,0,this.bucket);
    for(const side of [-1,1])add(new T.BoxGeometry(.10,.70,.96),metal,side*.57,0,-.04,this.bucket);
    for(let i=0;i<4;i++)add(new T.BoxGeometry(.14,.13,.40),metal,-.4+i*.27,-.28,-.55,this.bucket);
    this.stone=new T.Group();this.stone.name='shared-canyon-stone';scene.add(this.stone);
    add(new T.DodecahedronGeometry(.5,0),new T.MeshStandardMaterial({color:'#8c8773',roughness:.95}),0,0,0,this.stone).scale.set(1.2,.8,1);
    batchStaticMeshes(this.group,new Set([this.boom,this.bucket]));
  }
  update(m:Excavator,stone:{x:number;y:number;z:number;visible:boolean}){
    this.group.position.set(m.x,m.y,m.z);this.group.quaternion.set(...m.q);
    this.boom.rotation.x=.35-m.boom*.65;this.bucket.rotation.x=m.bucket*.7+m.boom*.65;
    this.stone.visible=stone.visible;this.stone.position.set(stone.x,stone.y,stone.z);
  }
}
