import {SITES,MIRROR_JETTY} from './frontier-data.js';
import {terrainHeight} from './world.js';
export interface WorldCollider {x:number;y:number;z:number;w:number;h:number;d:number;kind?:'cylinder'}
export function landmarkColliders():WorldCollider[]{
  const out:WorldCollider[]=[];
  for(const s of SITES){
    const base=terrainHeight(s.x,s.z);
    if(s.kind==='village'){
      for(const [dx,dz,w,d,h] of [[-30,4,25,17,10],[12,18,30,18,13],[35,-15,20,17,8],[-7,-26,21,18,9]])
        out.push({x:s.x+dx,y:base+h/2,z:s.z+dz,w,h,d});
    }else if(s.kind==='lodge'){
      out.push({x:s.x,y:base+4.2,z:s.z,w:26,h:8.4,d:17});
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
  // Mirror Lake northern jetty, matching the generated timber deck.
  if(Math.abs(x-MIRROR_JETTY.x)<MIRROR_JETTY.width/2+.05&&z<=MIRROR_JETTY.landZ&&z>=MIRROR_JETTY.tipZ-2)height=Math.max(height??-Infinity,58.5);
  if(Math.abs(x-MIRROR_JETTY.x)<6.5&&Math.abs(z-MIRROR_JETTY.tipZ)<2.1)height=Math.max(height??-Infinity,58.5);
  return height;
}
export function nearestLandmark(x:number,z:number){
  return SITES.map(s=>({site:s,distance:Math.hypot(x-s.x,z-s.z)})).sort((a,b)=>a.distance-b.distance)[0];
}
