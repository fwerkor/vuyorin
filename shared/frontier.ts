import {noise2,smoothstep,coastHeight} from './world.js';
import {AIRSTRIP,airstripDistance} from './airstrip.js';
export {AIRSTRIP,airstripDistance} from './airstrip.js';
import {LAKE,ROUTES,SITES,nearestRoute,type FrontierSite} from './frontier-data.js';
export {LAKE,ROUTES,SITES,MIRROR_JETTY,jettyDeckHeight,nearestRoute,roadHeight} from './frontier-data.js';
export {nearestLandmark} from './landmarks.js';
export type Biome='meadow'|'forest'|'lake'|'wetland'|'canyon'|'alpine'|'snow'|'road';
function fbm(x:number,z:number){return noise2(x,z)*.56+noise2(x*2.03,z*2.03)*.28+noise2(x*4.13,z*4.13)*.11+noise2(x*8.2,z*8.2)*.05;}
export function frontierHeight(x:number,z:number):number{
  // A northern mountain watershed, an eastern rain-shadow plateau and western wetlands.
  const warpX=x+(noise2(x/1700+7,z/1700)-.5)*460;
  const warpZ=z+(noise2(x/1700,z/1700+17)-.5)*460;
  const north=smoothstep(-1900,-5800,z);
  const east=smoothstep(850,2800,x)*(1-smoothstep(-4400,-5200,z));
  const basin=Math.exp(-(((x+2300)/1700)**2+((z+2350)/1300)**2));
  let h=76+fbm(warpX/710,warpZ/710)*89;
  h+=north*(95+fbm(warpX/490,warpZ/490)*185);
  const ridge=1-Math.abs(noise2(warpX/400+27,warpZ/520-13)*2-1);
  h+=north*Math.pow(ridge,2.7)*205+east*(32+fbm(warpX/270,warpZ/300)*92);
  h-=basin*48;
  h+=Math.sin(x*.0037+z*.0018)*Math.sin(z*.0041)*19;
  // An actual basin, not a water plane laid over solid terrain.
  const lake=Math.sqrt(((x-LAKE.x)/LAKE.rx)**2+((z-LAKE.z)/LAKE.rz)**2);
  if(lake<1.45){
    const bed=LAKE.y-13*(1-Math.min(1,lake));
    h+=(bed-h)*(1-smoothstep(.84,1.45,lake));
  }
  const wet=Math.sqrt(((x+3060)/650)**2+((z+1860)/540)**2);
  if(wet<1.4)h+=(34+fbm(x/85,z/85)*7-h)*(1-smoothstep(.52,1.4,wet));
  // Multi-scale erosion adds channels and broken shoulders, not uniform smooth cones.
  const slope=Math.hypot(noise2((x+8)/710,z/710)-noise2((x-8)/710,z/710),noise2(x/710,(z+8)/710)-noise2(x/710,(z-8)/710))*6;
  h+=(noise2(x/24,z/24)-.5)*Math.min(7,slope*2.1);
  const gully=Math.abs(noise2(x/155+5,z/155-8)-.5);
  h-=Math.exp(-gully*gully*750)*4.5*smoothstep(120,300,h);
  // Cut a winding, traversable canyon through the eastern mesas.
  if(x>850&&z<-2250&&z>-4200){
    const river=1820+Math.sin((z+2900)/350)*360;
    const d=Math.abs(x-river);
    const cut=(1-smoothstep(45,270,d))*48*east;
    h-=cut;
  }
  const runway=airstripDistance(x,z);
  if(runway<90)h+=(AIRSTRIP.height-h)*(1-smoothstep(0,90,runway));
  // A waterfront shelf continues south of the village; no building backs into a sheer hill.
  const village=Math.hypot(x+2080,z+2110);
  if(village<250)h+=(66-h)*(1-smoothstep(125,250,village));
  for(const s of SITES){
    const d=Math.hypot(x-s.x,z-s.z),r=s.radius;
    if(d<r*1.8&&nearestRoute(x,z).distance>20)h+=(s.y-h)*(1-smoothstep(r*.8,r*1.8,d));
  }
  const road=nearestRoute(x,z);
  if(road.distance<100&&lake>.94){
    const blend=1-smoothstep(road.width*.5+1,100,road.distance);
    h+=(road.y-.15-h)*blend;
  }
  // Continue the old mountain road into the new arterial rather than a cliff seam.
  if(z>-1900&&z< -1810){
    const t=smoothstep(-1900,-1810,z);
    h=coastHeight(x,z)*(1-t)+h*t;
    const oldX=98*Math.sin((-1300-z)/84)*(1-Math.exp((-1300-z)/120))+(-1300-z)*.29;
    const oldRoad=nearestRoute(x,z);
    if(Math.abs(x-oldX)<75)h+=(oldRoad.y-.15-h)*(1-smoothstep(10,75,Math.abs(x-oldX)))*t;
  }
  if(road.distance<100)h+=(road.y-.15-h)*(1-smoothstep(road.width*.5+1,100,road.distance));
  return h;
}
export function frontierBiome(x:number,z:number,h=frontierHeight(x,z)):Biome{
  if(nearestRoute(x,z).distance<nearestRoute(x,z).width*.5)return 'road';
  const lake=Math.sqrt(((x-LAKE.x)/LAKE.rx)**2+((z-LAKE.z)/LAKE.rz)**2);
  if(lake<1.04)return 'lake';
  if(Math.hypot((x+3060)/1.2,z+1860)<550)return 'wetland';
  if(x>850&&z<-2250&&z>-4300)return 'canyon';
  if(h>355)return 'snow';
  if(h>230)return 'alpine';
  const wet=1-smoothstep(40,180,h);
  return noise2(x/330,z/330)+wet*.23>.42?'forest':'meadow';
}
export function siteAt(x:number,z:number):FrontierSite|undefined{
  return SITES.find(s=>Math.hypot(x-s.x,z-s.z)<s.radius*1.35);
}
