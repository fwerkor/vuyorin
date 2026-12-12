import {district,park} from './atlas.js';
import { CITY_BUILDINGS } from './city-layout.v1.js';
import { CHUNK_SIZE, CITY_BASE, hash2, isCity, terrainBiome, terrainHeight } from './world.js';

export const CITY_GRID = 56;
export interface Building {
  id: string; x: number; z: number; w: number; d: number; h: number;
  style: number; floors: number; seed: number;
}
export interface ScenicTree { x: number; y: number; z: number; scale: number; kind: number }
export interface ScenicRock { x: number; y: number; z: number; scale: number; spin: number }
export interface Obstacle { x: number; z: number; w: number; d: number; minY: number; maxY: number }

function lots(){
  const towers:Record<string,number>={'0:-5':48,'2:-4':40,'-1:-2':29,'1:-2':18,'2:-3':28,'-2:-3':19,'0:-3':22};
  const out:Building[]=CITY_BUILDINGS.map(b=>towers[b.id]?{...b,floors:towers[b.id],h:towers[b.id]*3.45}:b);
  for(let i=-16;i<16;i++)for(let j=-15;j<0;j++){
    const x=(i+.5)*56,z=(j+.5)*56;
    if(i>=-6&&i<6&&j>=-10&&j<-1)continue;
    if(park(x,z))continue;
    const area=district(x,z);
    const add=(dx:number,dz:number,w:number,d:number,floors:number,style:number)=>{
      out.push({x:x+dx,z:z+dz,w,d,h:floors*3.45,style,floors,
        id:'coast:'+i+':'+j+':'+dx+':'+dz,seed:hash2(x+dx,z+dz)});
    };
    const r=hash2(i,j),n=hash2(x,z);
    if(area===0 && Math.abs(x-28)<3){
      for(const side of [-1,1])add(side*15,0,10,37,side===1?6:4,1);
    }else if(area===2||area===6||area===0){
      for(const dx of [-10,10])for(const dz of [-10,10]){
        const v=hash2(x+dx,z+dz);
        if(area===6&&v<.24)continue;
        add(dx,dz,area===6?13:18,area===6?12:17,area===6?2:3+Math.floor(v*4),v>.55?1:3);
      }
    }else if(area===5){
      add(0,0,22+n*15,22+r*14,12+Math.floor(r*r*48),0);
    }else if(area===4){
      add(0,-7,35,23,5+Math.floor(n*13),3);
    }else{
      add(-9,0,17,30,4+Math.floor(n*9),2);
      add(10,4,14,23,3+Math.floor(r*6),3);
    }
  }
  return out;
}
export const BUILDINGS:readonly Building[]=lots();

export const PORT_OBSTACLES: readonly Obstacle[] = [
  {x: -14, z:17,w:18,d:14,minY:3.4,maxY:12},
  {x: 92,z:4,w:6,d:6,minY:3.4,maxY:29},
  ...Array.from({length:8},(_,i)=>({
    x: -5+i*9.2, z:23+(i%3)*8.6, w:7.3,d:3,
    minY:3.4,maxY: i%3===0 ? 8.55 : 6.1
  }))
];

export function buildingsForChunk(cx: number, cz: number): Building[] {
  const x = cx * CHUNK_SIZE, z = cz * CHUNK_SIZE;
  const half = CHUNK_SIZE / 2;
  return BUILDINGS.filter(b => b.x>=x-half && b.x<x+half && b.z>=z-half && b.z<z+half);
}
export function nearbyObstacles(x: number, z: number, distance = 18): Obstacle[] {
  const result = PORT_OBSTACLES.filter(b => Math.abs(b.x - x) < b.w / 2 + distance && Math.abs(b.z - z) < b.d / 2 + distance);
  for (const b of BUILDINGS) {
    if (Math.abs(b.x - x) < b.w / 2 + distance && Math.abs(b.z - z) < b.d / 2 + distance) {
      result.push({x:b.x,z:b.z,w:b.w,d:b.d,minY:CITY_BASE-.05,maxY:CITY_BASE+b.h});
    }
  }
  return result;
}
const sceneryCache = new Map<string, { trees: ScenicTree[]; rocks: ScenicRock[] }>();
export function sceneryForChunk(cx: number, cz: number): { trees: ScenicTree[]; rocks: ScenicRock[] } {
  const key = cx + ':' + cz;
  const cached = sceneryCache.get(key);
  if (cached) return cached;
  const trees: ScenicTree[] = [], rocks: ScenicRock[] = [];
  const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
  for (let i = 0; i < 36; i++) {
    const x = x0 + (hash2(cx * 97 + i * 23, cz * 23 + i * 17) - .5) * CHUNK_SIZE;
    const z = z0 + (hash2(cx * 31 + i * 47, cz * 67 + i * 11) - .5) * CHUNK_SIZE;
    const biome = terrainBiome(x, z);
    const r = hash2(cx * 87 + i * 11, cz * 91 - i * 3);
    const y = terrainHeight(x, z);
    if (biome === 'forest' && r > .13 && !isCity(x,z))
      trees.push({x,y,z,scale:.6+hash2(x*.3,z*.3)*1.35,kind:r>.45?0:1});
    if ((biome==='alpine'||biome==='forest'||biome==='beach') && r < .25)
      rocks.push({x,y,z,scale:.65+hash2(x*.7,z*.7)*2.2,spin:hash2(x,z)*6.283});
  }
  const result = {trees,rocks};
  sceneryCache.set(key, result);
  // Keep generation bounded during long-distance exploration.
  if (sceneryCache.size > 256) sceneryCache.delete(sceneryCache.keys().next().value!);
  return result;
}
