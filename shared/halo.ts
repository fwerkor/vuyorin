/**
 * HALO EXCHANGE — first complete VUYORIN destination.
 *
 * Versioned original architectural plan. All solid geometry is rendered from
 * this file AND registered as static Rapier colliders on the server/client.
 * Positions use world metres; no random generation or client-only shortcuts.
 */
import { CITY_BASE } from './world.js';
import type { Building } from './city.js';

export const HALO_PARCEL='0:-3';
export const HALO_LEVELS=[CITY_BASE+.18,CITY_BASE+7.20,CITY_BASE+59.20] as const;
export const HALO_LIFT={x:38,z:-147,radius:2.15} as const;
export type HaloFinish =
  | 'blacksteel'|'bronze'|'marble'|'timber'|'terrazzo'|'glass'
  | 'frosted'|'cream'|'cyan'|'amber'|'plant'|'fabric'|'screen';
export type HaloKind='box'|'cylinder'|'sphere';
export interface HaloPart {
  id:string;kind:HaloKind;finish:HaloFinish;
  x:number;y:number;z:number;w:number;h:number;d:number;
  yaw:number;solid:boolean;detail:0|1|2;
}
export function isHalo(b:Building):boolean {return b.id===HALO_PARCEL;}
/** Coarse floor level for zone labels and elevator semantics. */
export function haloFloorIndex(feetY:number):number {
  if(feetY>=HALO_LEVELS[2]-1.0)return 2;
  if(feetY>=HALO_LEVELS[1]-1.0)return 1;
  return 0;
}
export function haloLiftNearby(x:number,z:number,feetY:number):boolean {
  return Math.hypot(x-HALO_LIFT.x,z-HALO_LIFT.z)<=HALO_LIFT.radius &&
    feetY>=HALO_LEVELS[0]-1.0 && feetY<=HALO_LEVELS[2]+1;
}
export function haloNextFloor(feetY:number):number {
  return (haloFloorIndex(feetY)+1)%HALO_LEVELS.length;
}
/**
 * Select the highest surface not above the old character foot position.
 * A player on an upper floor stays supported, but falls if they walk through
 * the atrium opening. Do not use a global 2D heightfield for indoor floors.
 */
export function haloSupportHeight(x:number,z:number,previousFeetY:number):number | null {
  const X=x-28,Z=z+140;
  if(Math.abs(X)>20||Math.abs(Z)>20)return null;
  const nearEnough=(height:number)=>height<=previousFeetY+.28;
  const upper=Math.abs(X)<=16.7&&Math.abs(Z)<=15.7;
  if(upper && nearEnough(HALO_LEVELS[2]))return HALO_LEVELS[2];
  const ring=(Math.abs(X)<=17.3&&Math.abs(Z)<=17.3) &&
    (Math.abs(X)>=7||Math.abs(Z)>=7);
  if(ring&&nearEnough(HALO_LEVELS[1]))return HALO_LEVELS[1];
  return null;
}
export function haloInterior(b:Building):readonly HaloPart[] {
  if(!isHalo(b))return [];
  const parts:HaloPart[]=[];
  const x=b.x,z=b.z,base=CITY_BASE;
  function part(id:string,finish:HaloFinish,dx:number,y:number,dz:number,w:number,h:number,d:number,
    solid=true,detail:0|1|2=0,kind:HaloKind='box',yaw=0):void{
    if(w<=0||h<=0||d<=0)throw new Error('invalid HALO part dimensions '+id);
    parts.push({id,kind,finish,x:x+dx,y:base+y,z:z+dz,w,h,d,solid,detail,yaw});
  }
  const panel=(id:string,dx:number,yy:number,dz:number,w:number,h:number,d:number,yaw=0)=>
    part(id,'glass',dx,yy,dz,w,h,d,true,1,'box',yaw);
  // A double-height winter garden surrounded by a gallery. Keep a true shaft
  // through the east wing on all levels. Local shaft centre is (10,-7).
  function deck(id:string,y:number,w:number,d:number,hole:boolean){
    function slab(key:string,l:number,r:number,n:number,s:number){
      part(id+key,'terrazzo',(l+r)/2,y-.16,(n+s)/2,r-l,.32,s-n,true,1);
    }
    slab('-west',-w,hole?-7:8.3,-d,d);
    if(hole){
      slab('-north',-7,7,-d,-7);
      slab('-south',-7,7,7,d);
      slab('-inner',7,8.3,-d,d);
    }
    slab('-outer',11.7,w,-d,d);
    slab('-rear',8.3,11.7,-d,-8.7);
    slab('',8.3,11.7,-5.3,d);
  }
  part('foundation','terrazzo',0,.06,0,36,.24,36,true,1);
  deck('mezz-deck',7.2,17.4,17.4,true);
  deck('observation-disk',59.2,16.8,15.8,false);
  for(const side of [-1,1]){
    panel('ground-'+side,side*17.9,7.1,-7.9,.2,14,20.2);
    panel('ground-front-'+side,side*17.9,7.1,13.3,.2,14,9.4);
    panel('gallery-'+side,side*17.9,10.56,5.4,.2,6.88,6.4);
    panel('ground-south-'+(side===1?'right':'left'),side*10.9,7.1,17.9,14,14,.2);
    part('portal-'+side,'marble',side*4.1,3.5,18.35,.48,7,1.1,true,1);
    for(let j=-4;j<=4;j++){
      const k=j*4.43;
      if(j!==1)part('pier-'+side+j,'cream',side*17.7,7,k,.52,14,.54,true,1);
      if(side===1&&j===0)continue;
      part('pilaster-'+side+j,'cream',k,7,side*17.7,.54,14,.52,true,1);
    }
    for(const axis of [0,1]){
      const edge=side*7.12;
      part('guard-'+side+axis,'glass',axis?edge:0,7.79,axis?0:edge,axis?.1:14,1.18,axis?14:.1,true);
      part('handrail-'+side+axis,'bronze',axis?edge:0,8.4,axis?0:edge,axis?.14:14.3,.07,axis?14.3:.14,false);
    }
    panel('deck-east-'+side,side*16.7,62.65,0,.18,6.9,31.6);
    panel('deck-north-'+side,0,62.65,side*15.7,33.5,6.9,.18);
    for(let i=-5;i<=5;i++){
      part('sky-fin-x'+side+i,'bronze',i*3.2,62.6,side*15.7,.09,6.8,.28,false,1);
      part('sky-fin-z'+side+i,'bronze',side*16.7,62.6,i*3,.28,6.8,.09,false,1);
    }
  }
  panel('north',0,7.1,-17.9,36,14,.2);
  panel('portal-high',0,9.2,17.9,7.8,9.6,.2);


  deck('ceiling',14.3,18,18,false);
  part('roof','cream',0,66.3,0,34.2,.52,32.2,true,1);
  for(let i=0;i<=14;i++){
    const xx=-15.75+2.25*i;
    part('ceiling-rib-'+i,'timber',xx,13.83,0,.19,.32,33,false,1);
    part('top-rib-'+i,'timber',xx,65.89,0,.16,.31,31,false,1);
  }
  // Elevator landing frames and glass shaft.
  for(const side of [-1,1]){
    part('shaft-wall-'+side,'glass',10+side*1.63,31,-7,.13,62,3.35,true,1);
    part('shaft-post-'+side,'bronze',10+side*1.62,31,-5.4,.17,62,.18,true,1);
    part('shaft-jamb-'+side,'marble',10+side*1.36,31,-5.4,.51,62,.2,true,1);
  }
  part('shaft-rear','glass',10,31,-8.62,3.28,62,.14,true,1);
  for(const [i,level] of HALO_LEVELS.entries()){
    const y=level-base;
    part('lift-header-'+i,'timber',10,y+3.26,-5.4,3.3,1.42,.21,true,1);
    part('call-button-'+i,'bronze',11.34,y+1.2,-5.24,.21,.56,.08,false);
    part('call-led-'+i,'amber',11.34,y+1.28,-5.19,.08,.08,.04,false);
  }
  // Reception along the west wall, with working space behind the desk.
  part('reception-counter','timber',-8.5,.75,6.1,6.8,1.14,1.08,true);
  part('reception-top','marble',-8.5,1.35,6.1,7,.09,1.2,true);
  part('reception-back','timber',-8.5,3,2.9,7.2,5.7,.26,true);
  for(let i=0;i<21;i++)part('flute'+i,'bronze',-11.85+i*.335,2.96,3.06,.045,5.53,.1,false);
  for(const xx of [-10.3,-6.7]){
    part('terminal'+xx,'blacksteel',xx,1.63,6,.82,.47,.1,true);
    part('stem'+xx,'bronze',xx,1.43,6,.08,.19,.1,false);
  }
  part('cafe-counter','timber',-11.7,.78,-7.2,8,1.2,1.15,true);
  part('bar-top','marble',-11.7,1.42,-7.2,8.3,.09,1.35,true);
  part('coffee-wall','timber',-11.7,2.6,-10.3,8.3,5,.29,true);
  for(let i=0;i<3;i++){
    part('shelf'+i,'bronze',-11.7,1.6+i*.73,-10,8,.065,.46,false);
    for(let j=0;j<12;j++)part('jar'+i+'-'+j,j%3?'cream':'fabric',-15.2+j*.62,1.82+i*.73,-9.98,.26,.4,.26,false,0,'cylinder');
  }
  for(let i=0;i<5;i++){
    const xx=-14.7+i*1.5;
    part('stool-leg'+i,'bronze',xx,.53,-5.75,.17,.7,.17,true,0,'cylinder');
    part('stool'+i,'fabric',xx,.94,-5.75,.56,.13,.56,true,0,'cylinder');
    part('cord'+i,'blacksteel',xx,4.91,-7.1,.03,4,.03,false);
    part('orb'+i,'amber',xx,2.94,-7.1,.46,.46,.46,false,0,'sphere');
  }
  function sofa(key:string,xx:number,y:number,zz:number,side:number){
    part(key,'fabric',xx,y+.34,zz,2.66,.54,1,true);
    part(key+'-back','fabric',xx,y+.67,zz-.44*side,2.66,.73,.22,true);
    for(const a of [-1,1])part(key+'-arm'+a,'timber',xx+a*1.28,y+.4,zz,.14,.8,1,true);
    part(key+'-table','marble',xx,y+.41,zz+side*1.32,1.21,.09,.74,true);
    part(key+'-leg','bronze',xx,y+.22,zz+side*1.32,.52,.42,.42,true);
  }
  sofa('west',-12,.18,1,-1);sofa('east',10,.18,9,-1);
  sofa('lounge',9,.18,3,1);sofa('mezz',-10,7.2,8,1);
  for(let i=0;i<8;i++)sofa('sky-sofa-'+i,-12+8*(i%4),59.2,i<4?10:-11,i<4?-1:1);
  for(const [i,xx,zz] of [[0,-13,12],[1,13,12],[2,-4,-9],[3,15,0],[4,-15,-1]]){
    part('pot'+i,'marble',xx,.64,zz,1.35,.93,1.35,true,0,'cylinder');
    for(let j=0;j<9;j++)part('frond'+i+'-'+j,'plant',xx+.47*Math.sin(j*2.4),1.52+j*.09,zz+.47*Math.cos(j*2.4),.53,1.32,.54,false,0,'sphere');
  }
  return parts;
}
