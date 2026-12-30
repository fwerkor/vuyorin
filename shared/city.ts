import data from './parcels.json' with {type:'json'};
import { CHUNK_SIZE, CITY_BASE, hash2, isCity, terrainBiome, terrainHeight, smoothstep } from './world.js';
import {frontierBiome,nearestRoute,SITES} from './frontier.js';


export interface Building {
  id: string; x: number; z: number; w: number; d: number; h: number;
  style: number; floors: number; seed: number;
}
export interface ScenicTree { x: number; y: number; z: number; scale: number; kind: number }
export interface ScenicRock { x: number; y: number; z: number; scale: number; spin: number }

export interface Parcel extends Building { region:number; rings:number[][] }
export const hotel:Parcel={id:'0:-3',x:28,z:-140,w:136,d:88,h:91,style:0,floors:18,seed:0,region:-2,rings:[]};
export const BUILDINGS:Parcel[]=[hotel];
for(const [i,record] of data.entries()){
  const [region,h,rings]=record as [number,number,number[][]];
  let left=Infinity,right=-Infinity,north=Infinity,south=-Infinity;
  for(const ring of rings)for(let j=0;j<ring.length;j+=2){
    left=Math.min(left,ring[j]);right=Math.max(right,ring[j]);
    north=Math.min(north,ring[j+1]);south=Math.max(south,ring[j+1]);
  }
  BUILDINGS.push({id:'bay-'+i,region,h,rings,x:(right+left)/2,z:(north+south)/2,
    w:right-left,d:south-north,style:i%4,floors:Math.max(1,Math.round(h/3.4)),seed:hash2(left,north)});
}
export function buildingsForChunk(cx:number,cz:number){
  return BUILDINGS.filter(b=>Math.round(b.x/CHUNK_SIZE)===cx&&Math.round(b.z/CHUNK_SIZE)===cz);
}
const sceneryCache = new Map<string, { trees: ScenicTree[]; rocks: ScenicRock[] }>();
export function sceneryForChunk(cx: number, cz: number): { trees: ScenicTree[]; rocks: ScenicRock[] } {
  const key = cx + ':' + cz;
  const cached = sceneryCache.get(key);
  if (cached) return cached;
  const trees: ScenicTree[] = [], rocks: ScenicRock[] = [];
  const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
  const count=z0< -1900?104:36;
  for (let i = 0; i < count; i++) {
    const x = x0 + (hash2(cx * 97 + i * 23, cz * 23 + i * 17) - .5) * CHUNK_SIZE;
    const z = z0 + (hash2(cx * 31 + i * 47, cz * 67 + i * 11) - .5) * CHUNK_SIZE;
    const biome = z0< -1900?frontierBiome(x,z):terrainBiome(x,z);
    const r = hash2(cx * 87 + i * 11, cz * 91 - i * 3);
    const y = terrainHeight(x, z);
    const road=nearestRoute(x,z);
    const landmark=SITES.find(s=>Math.hypot(x-s.x,z-s.z)<s.radius*(s.kind==='village'?.68:.52));
    const clear=road.distance<road.width*.5+4 || !!landmark || (Math.abs(x-28)<85&&z> -190&&z<40);
    if ((biome === 'forest' || biome==='meadow'||biome==='wetland') && r > (biome==='forest'?.10:.62) && !isCity(x,z)&&!clear){
      const scale=(biome==='wetland'?.35:.48)+hash2(x*.3,z*.3)*(biome==='meadow'?.65:1.2);
      trees.push({x,y,z,scale,kind:biome==='wetland'||r>.52?1:0});
    }
    if ((biome==='alpine'||biome==='forest'||biome==='beach'||biome==='canyon'||biome==='snow') && r < .31&&!clear)
      rocks.push({x,y,z,scale:.65+hash2(x*.7,z*.7)*(biome==='canyon'?1.35:2.5),spin:hash2(x,z)*6.283});
  }
  const result = {trees,rocks};
  sceneryCache.set(key, result);
  // Keep generation bounded during long-distance exploration.
  if (sceneryCache.size > 256) sceneryCache.delete(sceneryCache.keys().next().value!);
  return result;
}
