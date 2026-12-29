import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import type {Airplane} from '../shared/airplane';
export class AirplaneModel{
  readonly group=new T.Group();
  private propeller=new T.Group();
  constructor(scene:T.Scene){
    this.group.name='whisper-fixed-wing-explorer';scene.add(this.group);
    const shell=new T.MeshStandardMaterial({color:'#e2e0ce',roughness:.32,metalness:.32});
    const teal=new T.MeshStandardMaterial({color:'#356b73',roughness:.45,metalness:.35});
    const dark=new T.MeshStandardMaterial({color:'#26373e',roughness:.55,metalness:.55});
    const glass=new T.MeshStandardMaterial({color:'#76a8b4',roughness:.16,metalness:.4,transparent:true,opacity:.72});
    const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,parent=this.group)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
    };
    add(new T.CylinderGeometry(.5,.64,4.5,18),shell,0,1.12,0).rotation.x=Math.PI/2;
    add(new T.SphereGeometry(.52,18,12),shell,0,1.12,-2.35).scale.set(1,1,1.6);
    add(new T.SphereGeometry(.47,18,10,0,Math.PI*2,0,Math.PI*.53),glass,0,1.52,-.75).scale.set(1,.85,1.5);
    add(new T.BoxGeometry(7.8,.12,1.2),shell,0,1.15,-.05);
    for(const side of [-1,1]){
      add(new T.BoxGeometry(1.4,.14,1.35),teal,side*3.18,1.15,-.05);
      add(new T.BoxGeometry(1.45,.10,.65),shell,side*1.0,1.38,2.02);
      add(new T.CylinderGeometry(.055,.055,.7,8),dark,side*.48,.62,-.42).rotation.z=side*.3;
      add(new T.TorusGeometry(.20,.055,8,16),dark,side*.60,.28,-.42).rotation.y=Math.PI/2;
      add(new T.BoxGeometry(.09,.85,.9),teal,side*.24,1.63,1.87).rotation.z=side*.32;
    }
    add(new T.CylinderGeometry(.06,.06,.55,8),dark,0,.63,-1.8);
    add(new T.TorusGeometry(.16,.045,8,14),dark,0,.28,-1.8).rotation.y=Math.PI/2;
    this.propeller.position.set(0,1.12,-3.14);this.group.add(this.propeller);
    add(new T.CylinderGeometry(.15,.17,.22,12),dark,0,0,0,this.propeller).rotation.x=Math.PI/2;
    for(let i=0;i<3;i++){
      const blade=add(new T.BoxGeometry(.12,1.85,.065),dark,0,.92,0,this.propeller);blade.rotation.z=i*Math.PI*2/3;
    }
    add(new T.BoxGeometry(.22,.12,.65),teal,0,1.16,2.14);
    batchStaticMeshes(this.group,new Set([this.propeller]));
  }
  update(a:Airplane){
    this.group.position.set(a.x,a.y,a.z);this.group.quaternion.set(...a.q);
    this.propeller.rotation.z=a.propeller;
  }
}
