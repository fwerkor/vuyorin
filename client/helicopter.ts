import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import type {Helicopter} from '../shared/aircraft';
export class HelicopterModel{
  readonly group=new T.Group();
  private rotor=new T.Group();
  private tailRotor=new T.Group();
  constructor(scene:T.Scene){
    this.group.name='whisper-explorer-helicopter';scene.add(this.group);
    const shell=new T.MeshStandardMaterial({color:'#d4dfd5',roughness:.32,metalness:.38});
    const teal=new T.MeshStandardMaterial({color:'#2d6566',roughness:.42,metalness:.3});
    const dark=new T.MeshStandardMaterial({color:'#202e35',roughness:.5,metalness:.5});
    const glass=new T.MeshStandardMaterial({color:'#6b9faa',roughness:.15,metalness:.35,transparent:true,opacity:.64});
    const rubber=new T.MeshStandardMaterial({color:'#252c2c',roughness:.9});
    const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,parent=this.group)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
    };
    add(new T.SphereGeometry(1,20,14),shell,0,1.5,-.35).scale.set(1.05,.84,1.75);
    add(new T.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI*.58),glass,0,1.69,-1.28).scale.set(.92,.77,1.05);
    add(new T.BoxGeometry(.16,.7,4.8),shell,0,1.83,2.08).rotation.x=.14;
    add(new T.BoxGeometry(.36,.65,1.15),teal,0,2.17,4.26);
    add(new T.BoxGeometry(1.8,.10,.6),teal,0,2.01,3.58);
    add(new T.BoxGeometry(.11,1.3,.68),teal,0,2.72,4.24);
    add(new T.CylinderGeometry(.12,.16,.68,12),dark,0,2.65,-.12);
    this.rotor.position.set(0,3.02,-.12);this.group.add(this.rotor);
    add(new T.CylinderGeometry(.24,.24,.18,12),dark,0,0,0,this.rotor);
    for(let i=0;i<4;i++){
      const blade=add(new T.BoxGeometry(.14,.035,5.5),dark,0,.05,-2.75,this.rotor);blade.rotation.y=i*Math.PI/2;
      const tip=add(new T.BoxGeometry(.16,.04,.4),shell,0,.05,-5.3,this.rotor);tip.rotation.y=i*Math.PI/2;
    }
    this.tailRotor.position.set(.29,2.47,4.23);this.group.add(this.tailRotor);
    for(let i=0;i<3;i++){
      const blade=add(new T.BoxGeometry(.04,.75,.12),dark,0,.37,0,this.tailRotor);blade.rotation.x=i*Math.PI*2/3;
    }
    for(const side of [-1,1]){
      add(new T.CylinderGeometry(.065,.065,3.4,8),dark,side*.84,.22,.2).rotation.x=Math.PI/2;
      add(new T.CylinderGeometry(.045,.045,.95,8),dark,side*.68,.66,-.75).rotation.z=side*.48;
      add(new T.CylinderGeometry(.045,.045,.95,8),dark,side*.68,.66,1.05).rotation.z=side*.48;
      add(new T.BoxGeometry(.09,.7,.9),teal,side*1.02,1.22,-.10);
    }
    add(new T.BoxGeometry(.48,.36,.35),dark,0,1.15,-1.3);
    add(new T.BoxGeometry(.5,.07,.7),rubber,0,.95,-.35);
    batchStaticMeshes(this.group,new Set([this.rotor,this.tailRotor]));
  }
  update(a:Helicopter){
    this.group.position.set(a.x,a.y,a.z);this.group.quaternion.set(...a.q);
    this.rotor.rotation.y=a.rotor;this.tailRotor.rotation.x=a.rotor*2.2;
  }
}
