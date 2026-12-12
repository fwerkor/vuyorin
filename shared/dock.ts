export interface Panel {
  x:number; y:number; z:number; w:number; h:number; d:number;
  kind:'shop'|'window'|'sign'|'roof'; bay:number; name:string;
}
export const panels:Panel[]=[];
export const docks=[
  {x:18,z:34,name:'TIDELINE',levels:3},
  {x:29,z:27,name:'ORBIT',levels:2},
  {x:8,z:28,name:'MISTRAL',levels:4},
  {x:50,z:37,name:'NOVA',levels:3}
];
for(const {x,z,name,levels} of docks){
  for(let i=-1;i<=1;i++){
    const bay=panels.length;
    const base={bay,x:x+i*2.8,w:2.8,z,name};
    panels.push({...base,y:5.02,h:3,d:.42,kind:'shop'});
    panels.push({...base,y:7,h:.96,d:.68,kind:'sign'});
    for(let j=1;j<levels;j++)
      panels.push({...base,y:6+3*j,h:3,d:3.4,z:z-1.46,kind:'window'});
    panels.push({...base,y:7.68+3*(levels-1),h:.36,d:3.6,z:z-1.35,kind:'roof'});
  }
}
export function fracture(index:number,broken:Set<number>){
  const hit=panels[index];
  if(!hit||broken.has(index))return [];
  // Each vertical bay carries the floors above it. Fascia is non-load-bearing.
  const ids:number[]=[];
  panels.forEach((p,i)=>{
    if(p.bay===hit.bay && !broken.has(i) && (i===index || (hit.kind!=='sign' && p.y>hit.y))){
      ids.push(i);broken.add(i);
    }
  });
  return ids;
}
export const COOLDOWN=360;
export const RESTORE=15000;
export function clearToRestore(players:Iterable<{x:number;z:number}>){
  for(const a of players)if(docks.some(d=>Math.abs(a.x-d.x)<5 && Math.abs(a.z-d.z)<1.3))return false;
  return true;
}
