import network from './roads.json' with {type:'json'};
import {hash2,CITY_BASE,CHUNK_SIZE} from './world.js';


export type Fixture={yaw:number;kind:'palm'|'tree'|'auto'|'light',x:number,z:number,w:number,h:number,d:number,r:number};
const tiles=new Map<string,Fixture[]>();
export const fixtures:Fixture[]=[];
function add(kind:Fixture['kind'],x:number,z:number,yaw=0){
  const r=hash2(x,z),auto=kind==='auto';
  const f={kind,x,z,r,yaw,w:auto?1.86:.38,d:auto?4.45:.38,h:auto?1.5:kind==='light'?6:5+3*r};
  fixtures.push(f);
  const key=Math.round(x/CHUNK_SIZE)+','+Math.round(z/CHUNK_SIZE);
  if(!tiles.has(key))tiles.set(key,[]);
  tiles.get(key)!.push(f);
}
export function fixturesAt(cx:number,cz:number){return tiles.get(cx+','+cz)??[];}
export const streetY=CITY_BASE+.18;

for(const [kind,x,z,yaw] of network.fixtures as [Fixture['kind'],number,number,number][]){
  if(z< -1274&&Math.abs(x)<7)continue;
  const approach=kind==='palm'&&Math.abs(x-28)===14&&z>=-100&&z<=-62;
  add(kind,approach?28+Math.sign(x-28)*32:x,z,yaw);
}
for(let i=-75;i<=75;i++)if(Math.abs(i)>10)add('palm',i*13,14+hash2(i,8)*10);
export const WHEEL={x:614,z:29};
export const wheelFeet=[-1,1].flatMap(a=>[-1,1].map(b=>({x:WHEEL.x+11*a,z:WHEEL.z+6*b})));

// Northbound test car, clear of the through lane at the foot of the pass.
add('auto',3,-1287,-.04);
// Valet pickup bay at the south end of the plaza.
add('auto',36,-61,-2.35);
add('auto',20,-61,2.35);
export const parking=fixtures.filter(f=>f.kind==='auto');
