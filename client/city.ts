import * as T from 'three';
import {avenue} from './avenue';
import {hotel} from '../shared/city';
import {makeHaloExchange} from './halo-interior';
export function makeCityChunk(cx:number,cz:number,lod:number){
  const group=new T.Group();
  avenue(group,cx,cz,lod);
  if(cx===0&&cz===-1&&lod<2)group.add(makeHaloExchange(hotel,lod));
  return group;
}
