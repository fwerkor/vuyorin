import * as T from 'three';
import {batchStaticMeshes} from './static-batches';
import type {Motorcycle} from '../shared/motorcycle';
export class MotorcycleModel{
  readonly group=new T.Group();
  private wheels:T.Mesh[]=[];
  private steering=new T.Group();
  constructor(scene:T.Scene){
    this.group.name='whisper-trail-motorcycle';scene.add(this.group);
    const paint=new T.MeshStandardMaterial({color:'#b36435',metalness:.35,roughness:.36});
    const dark=new T.MeshStandardMaterial({color:'#202a2c',metalness:.25,roughness:.68});
    const metal=new T.MeshStandardMaterial({color:'#a3b6b5',metalness:.78,roughness:.28});
    const rubber=new T.MeshStandardMaterial({color:'#172123',roughness:.93});
    const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,parent=this.group)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
    };
    const rod=(a:T.Vector3,b:T.Vector3,r:number,mat:T.Material,parent=this.group)=>{
      const mesh=add(new T.CylinderGeometry(r,r,a.distanceTo(b),8),mat,0,0,0,parent);
      mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return mesh;
    };
    for(const z of [-.96,.96]){
      const wheel=add(new T.TorusGeometry(.34,.065,10,28),rubber,0,.35,z);wheel.rotation.y=Math.PI/2;this.wheels.push(wheel);
      add(new T.CylinderGeometry(.24,.24,.10,16),metal,0,.35,z).rotation.z=Math.PI/2;
      add(new T.CylinderGeometry(.065,.065,.16,10),dark,0,.35,z).rotation.z=Math.PI/2;
    }
    for(const side of [-1,1]){
      rod(new T.Vector3(side*.13,.45,.96),new T.Vector3(side*.18,1.08,.55),.033,metal);
      rod(new T.Vector3(side*.14,.42,-.96),new T.Vector3(side*.20,.72,-.25),.045,dark);
      rod(new T.Vector3(side*.2,.72,-.25),new T.Vector3(side*.18,1.02,.43),.045,metal);
      rod(new T.Vector3(side*.14,.42,.96),new T.Vector3(side*.22,.54,-.15),.035,dark);
    }
    add(new T.SphereGeometry(.33,16,10),paint,0,.88,.05).scale.set(.8,.62,1.6);
    add(new T.BoxGeometry(.36,.14,.7),dark,0,.89,.66);
    add(new T.BoxGeometry(.22,.36,.48),dark,0,.63,-.02);
    add(new T.BoxGeometry(.14,.1,.4),metal,0,.81,-.36);
    this.steering.position.set(0,1.10,.58);this.group.add(this.steering);
    rod(new T.Vector3(-.37,0,0),new T.Vector3(.37,0,0),.025,dark,this.steering);
    for(const side of [-1,1])add(new T.CylinderGeometry(.042,.042,.18,8),rubber,side*.38,0,0,this.steering).rotation.z=Math.PI/2;
    add(new T.BoxGeometry(.18,.14,.07),dark,0,.08,.08,this.steering);
    add(new T.SphereGeometry(.105,12,8),new T.MeshStandardMaterial({color:'#f1e6bb',emissive:'#ffe1a2',emissiveIntensity:.5}),0,.95,1.02).scale.set(1.2,1,.6);
    add(new T.SphereGeometry(.15,12,8),dark,0,1.32,.25);
    add(new T.BoxGeometry(.36,.58,.24),paint,0,1.1,.17).rotation.x=-.22;
    add(new T.BoxGeometry(.36,.11,.3),dark,0,.75,.42);
    batchStaticMeshes(this.group,new Set([this.steering,...this.wheels]));
  }
  update(bike:Motorcycle){
    this.group.position.set(bike.x,bike.y,bike.z);this.group.quaternion.set(...bike.q);
    this.steering.rotation.y=bike.steer*.75;
    for(const wheel of this.wheels)wheel.rotation.x=bike.wheelSpin;
  }
}
