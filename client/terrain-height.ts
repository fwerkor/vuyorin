import {CHUNK_SIZE} from '../shared/world';
import type {TerrainRequest,TerrainResult} from './terrain-data';
/** Barycentric height on the exact rendered triangles, including their diagonal. */
export function meshGround(result:TerrainResult,req:TerrainRequest){
  const n=[32,16,8][req.lod],step=CHUNK_SIZE/n;
  return (x:number,z:number)=>{
    const u=(x-req.cx*CHUNK_SIZE+CHUNK_SIZE*.5)/step;
    const v=(z-req.cz*CHUNK_SIZE+CHUNK_SIZE*.5)/step;
    const col=Math.max(0,Math.min(n-1,Math.floor(u))),row=Math.max(0,Math.min(n-1,Math.floor(v)));
    const fx=Math.max(0,Math.min(1,u-col)),fz=Math.max(0,Math.min(1,v-row));
    const a=(row*(n+1)+col)*3,b=((row+1)*(n+1)+col)*3;
    const h=(index:number)=>result.positions[index+1];
    if(fx+fz<=1)return h(a)+(h(a+3)-h(a))*fx+(h(b)-h(a))*fz;
    const c=b+3;
    return h(c)+(h(b)-h(c))*(1-fx)+(h(a+3)-h(c))*(1-fz);
  };
}
