/** Authored macro geography. All geometry, collision and navigation read this text data. */
import {terrainHeight} from './world.js';
export type RoutePoint=readonly [x:number,z:number,y:number];
export interface FrontierRoute { id:string; name:string; width:number; points:readonly RoutePoint[] }
export interface FrontierSite {
  id:string; name:string; subtitle:string; x:number; z:number; y:number; radius:number;
  kind:'lodge'|'village'|'lookout'|'canyon'|'summit'|'wetland';
}
export const LAKE={x:-1840,z:-2560,rx:610,rz:465,y:58};
export const MIRROR_JETTY={name:'镜湖北岸码头',x:-2045,z:-2374,landZ:-2320,tipZ:-2384,width:5.6,y:58.5,rampLength:24};
export function jettyDeckHeight(x:number,z:number):number|undefined{
  const atTip=Math.abs(x-MIRROR_JETTY.x)<6.5&&Math.abs(z-MIRROR_JETTY.tipZ)<2.1;
  if(atTip||x<MIRROR_JETTY.x-5&&x>MIRROR_JETTY.x-24&&Math.abs(z-(MIRROR_JETTY.tipZ-5))<1.7)return MIRROR_JETTY.y;
  if(Math.abs(x-MIRROR_JETTY.x)>MIRROR_JETTY.width/2+.05)return;
  if(z>MIRROR_JETTY.landZ+MIRROR_JETTY.rampLength)return;
  if(z>=MIRROR_JETTY.landZ-2){
    const shoreZ=MIRROR_JETTY.landZ+MIRROR_JETTY.rampLength;
    const shore=terrainHeight(x,shoreZ)+.12;
    const t=Math.max(0,Math.min(1,(shoreZ-z)/(MIRROR_JETTY.rampLength+2)));
    return shore+(MIRROR_JETTY.y-shore)*t;
  }
  if(z>=MIRROR_JETTY.tipZ-2)return MIRROR_JETTY.y;
  if(Math.abs(z-MIRROR_JETTY.tipZ)<2.1&&Math.abs(x-MIRROR_JETTY.x)<6.5)return MIRROR_JETTY.y;
}
export const SITES:readonly FrontierSite[]=[
  {id:'whisper',name:'听松林间驿站',subtitle:'针叶林 · 山野补给',x:-510,z:-2440,y:113,radius:100,kind:'lodge'},
  {id:'mirror',name:'镜湖聚落',subtitle:'高山湖 · 湖畔栈道',x:-2080,z:-2130,y:66,radius:150,kind:'village'},
  {id:'wetland',name:'菖蒲湿地',subtitle:'浅水沼泽 · 观鸟木径',x:-3060,z:-1860,y:37,radius:130,kind:'wetland'},
  {id:'canyon',name:'赤层峡谷',subtitle:'侵蚀台地 · 河谷观景台',x:2180,z:-3020,y:129,radius:130,kind:'canyon'},
  {id:'watch',name:'风语瞭望台',subtitle:'花岗岩山脊 · 日出观景点',x:2660,z:-4210,y:262,radius:110,kind:'lookout'},
  {id:'summit',name:'苍穹山脊',subtitle:'亚高山草甸 · 雪线终点',x:480,z:-5630,y:438,radius:150,kind:'summit'}
];
const main:RoutePoint[]=[
  [141.8465807308,-1820,91.8],[156.2531826256,-1830,93.5],[185,-1850,96.9],
  [235,-1890,103.7],[247.7473084179,-1900,105.4],[275,-1970,117],[235,-2090,127],[82,-2180,126],[-170,-2320,115],[-510,-2440,113],
  [-960,-2470,99],[-1430,-2300,76],[-1780,-2140,66],[-2080,-2130,66]
];
export const ROUTES:readonly FrontierRoute[]=[
  {id:'spine',name:'苍穹景观公路',width:9,points:[...main,
    [-1050,-2670,74],[-1020,-3070,114],[-960,-3430,154],[-380,-3850,193],
    [40,-4310,249],[370,-4770,312],[710,-5200,381],[480,-5630,438]]},
  {id:'lake',name:'镜湖环线',width:6,points:[[-2080,-2130,66],[-2440,-2190,56],[-2760,-2050,43],[-3060,-1860,37]]},
  {id:'canyon',name:'赤层峡谷公路',width:8,points:[[-170,-2320,115],[350,-2420,111],[880,-2540,120],
    [1410,-2700,113],[1830,-2850,122],[2180,-3020,129],[2460,-3510,176],[2660,-4210,262]]}
];
export function nearestRoute(x:number,z:number){
  let best={distance:Infinity,y:0,width:0,route:'',x:0,z:0,angle:0};
  for(const route of ROUTES)for(let i=0;i<route.points.length-1;i++){
    const a=route.points[i],b=route.points[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    const px=a[0]+dx*t,pz=a[1]+dz*t,d=Math.hypot(x-px,z-pz);
    if(d<best.distance)best={distance:d,y:a[2]+(b[2]-a[2])*t,width:route.width,route:route.id,x:px,z:pz,angle:Math.atan2(dx,dz)};
  }
  return best;
}
export function roadHeight(x:number,z:number):number|undefined{
  const r=nearestRoute(x,z);
  return r.distance<r.width*.5?r.y+.19:undefined;
}
