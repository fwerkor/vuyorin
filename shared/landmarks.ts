/**
 * VUYORIN waterfront signature district.
 *
 * Each parcel has a deliberately authored identity. The solid architectural
 * masses are the source of truth for both Rapier colliders and Three.js meshes.
 * Neon decals, rooftop aerials and suspended trim are visual-only ornaments.
 */
import { CITY_BASE, CHUNK_SIZE } from './world.js';
import type { Building } from './city.js';
import { isHalo } from './halo.js';

export type LandmarkForm =
  | 'helix' | 'arcology' | 'suspended' | 'portal' | 'garden'
  | 'observatory' | 'spire' | 'crescent' | 'transit'
  | 'cantilever' | 'datavault' | 'foundry';
export interface LandmarkSpec {
  id: string;
  form: LandmarkForm;
  name: string;
}
export const LANDMARKS: readonly LandmarkSpec[] = [
  {id:'0:-5',form:'helix',name:'THE REGENT'},
  {id:'2:-4',form:'arcology',name:'MARINA PAIR'},
  {id:'2:-5',form:'cantilever',name:'BELLAGIO TERRACE'},
  {id:'1:-4',form:'portal',name:'ORCHARD HOUSE'},
  {id:'-3:-4',form:'foundry',name:'THE KILNS'},
  {id:'-2:-5',form:'datavault',name:'ARCHIVE COURT'},
  {id:'-1:-2',form:'spire',name:'SOLIS TOWER'},
  {id:'-2:-4',form:'garden',name:'CASA VERDE'},
  {id:'-2:-3',form:'suspended',name:'ARCADE HALL'},
  {id:'0:-3',form:'observatory',name:'HALO EXCHANGE'},
  {id:'1:-3',form:'transit',name:'CENTRAL STATION'},
  {id:'1:-2',form:'crescent',name:'CRESCENT HOTEL'},
  {id:'2:-3',form:'spire',name:'VISTA POINT'},
  {id:'2:-2',form:'suspended',name:'MERCATO'},
  {id:'-3:-5',form:'foundry',name:'HARBOUR MILLS'},
  {id:'-3:-2',form:'transit',name:'QUAY PLAZA'},
  {id:'-1:-3',form:'garden',name:'GARDEN STEPS'},
  {id:'-2:-2',form:'observatory',name:'VESPER HALL'},
];
const byId = new Map(LANDMARKS.map(x=>[x.id,x]));
export function landmarkFor(b: Building): LandmarkSpec | undefined {return byId.get(b.id);}
export type SolidKind = 'box'|'round'|'hex';
export interface ArchitecturalSolid {
  kind:SolidKind;
  x:number;y:number;z:number;
  w:number;h:number;d:number;
  rotation:number;
  finish:'glass'|'metal'|'stone'|'copper';
}
export function landmarkSolids(b:Building):ArchitecturalSolid[] {
  const spec=landmarkFor(b);
  if(!spec || isHalo(b))return [];
  const out:ArchitecturalSolid[]=[];
  const w=b.w,d=b.d,h=b.h,x=b.x,z=b.z,base=CITY_BASE;
  function box(xf:number,zf:number,wf:number,df:number,y0:number,height:number,
    finish:ArchitecturalSolid['finish'],rotation=0){
    if(height<.15)return;
    out.push({kind:'box',x:x+xf*w,z:z+zf*d,w:w*wf,d:d*df,
      y:base+y0+height/2,h:height,finish,rotation});
  }
  function round(xf:number,zf:number,radius:number,y0:number,height:number,
    finish:ArchitecturalSolid['finish'],kind:'round'|'hex'='round'){
    if(height<.15)return;
    out.push({kind,x:x+xf*w,z:z+zf*d,w:radius*2,d:radius*2,
      y:base+y0+height/2,h:height,rotation:0,finish});
  }
  // Podiums are deliberately broad and closed on the ground floor. There are
  // no visually open entrances that the collision system would contradict.
  const podium=Math.min(7,h*.31);
  box(0,0,.93,.93,0,podium,'stone');
  const remain=h-podium;
  const tier=(y:number,dy:number,w:number,d:number,finish:ArchitecturalSolid['finish']='glass')=>
    box(0,0,w,d,podium+remain*y,remain*dy,finish);
  switch(spec.form){
    case 'helix': // Cascading limestone setbacks
    case 'spire':
      for(let j=0;j<5;j++)tier(j*.19,.19,.81-j*.118,.78-j*.11,j===4?'copper':'glass');
      tier(.95,.05,.12,.12,'metal');break;
    case 'arcology':
    case 'portal':
      for(const side of [-1,1])box(side*.227,0,.363,.76,podium,remain*(side>0?1:.78),side>0?'glass':'metal');
      break;
    case 'suspended':
    case 'transit':
      tier(0,.39,.86,.79,'stone');
      box(-.12,0,.59,.61,podium+remain*.39,remain*.61,'glass');break;
    case 'garden':
    case 'cantilever':
      for(let j=0;j<5;j++)box(0,-.045*j,.84-.06*j,.81-.11*j,podium+remain*j/5,remain/5,'stone');
      break;
    case 'observatory':
    case 'crescent':
      round(0,0,Math.min(w,d)*.4,podium,remain*.87,'glass');
      round(0,0,Math.min(w,d)*.34,podium+remain*.87,remain*.13,'copper');break;
    case 'datavault':
      tier(0,.73,.74,.74,'metal');tier(.73,.27,.49,.49,'stone');break;
    case 'foundry':
      tier(0,.58,.82,.8,'stone');
      for(const side of [-1,1])round(side*.255,0,Math.min(w,d)*.145,podium+remain*.58,remain*.42,'copper');
      break;
  }
  return out;
}
