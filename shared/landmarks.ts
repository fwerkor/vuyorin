import {SITES,jettyDeckHeight} from './frontier-data.js';
import {shelterAt,shelterFloor,lodge} from './shelter.js';
import {terrainHeight} from './world.js';
import {AIRSTRIP,airstripDistance} from './airstrip.js';
export interface WorldCollider {x:number;y:number;z:number;w:number;h:number;d:number;kind?:'cylinder'}
export function landmarkColliders():WorldCollider[]{
  const out:WorldCollider[]=[];
  for(const s of SITES){
    const base=terrainHeight(s.x,s.z);
    if(s.kind==='village'){
      for(const [dx,dz,w,d,h] of [[-30,4,25,17,10],[12,18,30,18,13],[35,-15,20,17,8],[-7,-26,21,18,9]])
        out.push({x:s.x+dx,y:base+h/2,z:s.z+dz,w,h,d});
    }else if(s.kind==='lodge'){
      // Split exterior walls around an actual south doorway; interior furniture remains solid.
      out.push({x:s.x-13,y:base+4.2,z:s.z,w:.4,h:8.4,d:17});
      out.push({x:s.x+13,y:base+4.2,z:s.z,w:.4,h:8.4,d:17});
      out.push({x:s.x,y:base+4.2,z:s.z-8.5,w:26,h:8.4,d:.4});
      for(const side of [-1,1])out.push({x:s.x+side*7.1,y:base+4.2,z:s.z+8.5,w:11.8,h:8.4,d:.4});
      out.push({x:s.x,y:base+7.0,z:s.z+8.5,w:3.2,h:2.8,d:.4});
      out.push({x:s.x-7,y:base+.6,z:s.z-3.3,w:7.4,h:1.2,d:2.1});
      out.push({x:s.x+6.5,y:base+.55,z:s.z-3.1,w:3.6,h:1.1,d:2.2});
      out.push({x:s.x+6.5,y:base+1.6,z:s.z-4.2,w:3.6,h:2.1,d:.18});
      out.push({x:s.x+5,y:base+.65,z:s.z+3,w:3.6,h:1.3,d:2.4});
      for(const dx of [-12,12])out.push({x:s.x+dx,y:base+2,z:s.z+13,w:.45,h:4,d:.45,kind:'cylinder'});
    }else if(s.kind==='lookout'){
      for(const dx of [-7,7])for(const dz of [-7,7])
        out.push({x:s.x+dx,y:base+2.2,z:s.z+dz+7,w:.65,h:4.4,d:.65});
    }else if(s.kind==='summit'){
      out.push({x:s.x,y:base+4.5,z:s.z,w:13,h:9,d:12});
    }
  }
  return out;
}
/** Walkable timber observation decks and their broad stairways. */
export function authoredGround(x:number,z:number):number|undefined{
  let height:number|undefined;
  for(const s of SITES){
    if(s.kind!=='lookout'&&s.kind!=='village')continue;
    const base=terrainHeight(s.x,s.z);
    if(s.kind==='lookout'){
      if(Math.abs(x-s.x)<9&&z>s.z-2&&z<s.z+16)height=Math.max(height??-Infinity,base+4.4);
      if(Math.abs(x-s.x)<3.5&&z>=s.z+16&&z<s.z+37)
        height=Math.max(height??-Infinity,base+4.4*(1-(z-s.z-16)/21));
    }else if(Math.abs(x-s.x+2)<61&&Math.abs(z-s.z-52)<3.6)
      height=Math.max(height??-Infinity,base+.34);
  }
  if(airstripDistance(x,z)<0)height=Math.max(height??-Infinity,AIRSTRIP.height);
  if(shelterAt(x,z))height=Math.max(height??-Infinity,shelterFloor(terrainHeight(lodge.x,lodge.z)));
  // Mirror Lake northern jetty, matching the generated timber deck.
  const jetty=jettyDeckHeight(x,z);
  if(jetty!==undefined)height=Math.max(height??-Infinity,jetty);
  return height;
}
export function nearestLandmark(x:number,z:number){
  return SITES.map(s=>({site:s,distance:Math.hypot(x-s.x,z-s.z)})).sort((a,b)=>a.distance-b.distance)[0];
}
