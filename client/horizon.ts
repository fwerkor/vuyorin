import * as T from 'three';
import {BUILDINGS} from '../shared/city';
import {terrainHeight,CITY_BASE,WORLD_LIMIT} from '../shared/world';

// A small resident mesh keeps unloaded terrain from turning into open ocean.
// The detailed tile sits above it. Insets keep the skyline inside the real walls.
export function horizon(scene:T.Scene){
  const terrain=new T.PlaneGeometry(WORLD_LIMIT*2,WORLD_LIMIT*2,246,246).rotateX(-Math.PI/2);
  const pos=terrain.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),h=terrainHeight(x,z);
    pos.setY(i,h-(h===CITY_BASE?.55:6));
    const color=new T.Color(h>160?'#9ea6a7':h>68?'#56645c':h===CITY_BASE?'#858680':'#526c4d');
    colors.push(color.r,color.g,color.b);
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
  scene.add(new T.Mesh(terrain,new T.MeshLambertMaterial({vertexColors:true})));
}
