import {BUILDINGS} from './city.js';
import {hash2,CITY_BASE,CHUNK_SIZE} from './world.js';
import {park} from './atlas.js';

export type Fixture={kind:'palm'|'tree'|'auto'|'light',x:number,z:number,w:number,h:number,d:number,r:number};
const tiles=new Map<string,Fixture[]>();
export const fixtures:Fixture[]=[];
function add(kind:Fixture['kind'],x:number,z:number){
  const r=hash2(x,z),auto=kind==='auto';
  const f={kind,x,z,r,w:auto?1.86:.38,d:auto?4.45:.38,h:auto?1.5:kind==='light'?6:5+3*r};
  if(BUILDINGS.some(b=>Math.abs(x-b.x)<(b.w+f.w)/2+.25&&Math.abs(z-b.z)<(b.d+f.d)/2+.25))return;
  fixtures.push(f);
  const key=Math.round(x/CHUNK_SIZE)+','+Math.round(z/CHUNK_SIZE);
  if(!tiles.has(key))tiles.set(key,[]);
  tiles.get(key)!.push(f);
}
export function fixturesAt(cx:number,cz:number){return tiles.get(cx+','+cz)??[];}
export const streetY=CITY_BASE+.18;
for(let i=-16;i<16;i++)for(let j=-15;j<0;j++){
  const x=i*56,z=j*56,r=hash2(i+4,j-6);
  if(park(x+28,z+28)){
    for(let k=0;k<14;k++)add('tree',x+11+34*hash2(i+k,j),z+11+34*hash2(j+k,i+2));
  }
  if(j===-1){
    for(const k of [13,28,43])add('palm',x+k,-7.8);
    if(i!==0)add('light',x+8,-8.5);
  }
  if(i!==-16 && !(i===0 && j===-1)){
    if(r>.22)add('auto',x+5.16,z+17);
    if(r<.68)add('auto',x-5.16,z+32);
    for(const k of [15,28,41])add(j>=-3?'palm':'tree',x+7.65,z+k);
    if(j< -10||i< -6||i>=6)add('light',x+8,z+8);
  }
}
for(const side of [-1,1])for(const z of [-16,-29,-42]){
  add('palm',28+side*6,z);
  add('light',28+side*5.9,z-4);
}
for(const side of [-1,1])for(const z of [-68,-80,-92,-100])add('palm',28+side*11,z);
for(let i=-72;i<=72;i++){
  const x=i*12;
  if(Math.abs(x)>120)add('palm',x,16+hash2(x,32)*11);
}

export const WHEEL={x:614,z:29};
export const wheelFeet=[-1,1].flatMap(a=>[-1,1].map(b=>({x:WHEEL.x+11*a,z:WHEEL.z+6*b})));
