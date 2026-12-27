import {SITES} from './frontier-data.js';
import {district,districts} from './atlas.js';
export interface FieldNote {x:number;z:number;region:string;at:number;discoveries:string[]}
const key='vuyorin:field-notes';
export function readFieldNotes():FieldNote[]{
  try{
    const parsed=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(parsed)?parsed.filter(n=>n&&Number.isFinite(n.x)&&Number.isFinite(n.z)&&typeof n.region==='string').slice(-30):[];
  }catch{return [];}
}
export const fieldNotes=readFieldNotes();
export function trailheadDistance(x:number,z:number){
  const lodge=SITES.find(s=>s.kind==='lodge')!;
  return Math.hypot(x-(lodge.x+18),z-(lodge.z+8));
}
export function nearestFieldNote(x:number,z:number):FieldNote|undefined{
  return [...fieldNotes].sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0];
}
export function recordFieldNote(position:{x:number;z:number},discoveries:string[]):FieldNote{
  const near=SITES.map(s=>({s,d:Math.hypot(position.x-s.x,position.z-s.z)})).sort((a,b)=>a.d-b.d)[0];
  const region=position.z< -1900&&near.d<near.s.radius*2?near.s.name:districts[district(position.x,position.z)].name;
  const note={...position,region,at:Date.now(),discoveries};
  fieldNotes.push(note);if(fieldNotes.length>30)fieldNotes.shift();
  try{localStorage.setItem(key,JSON.stringify(fieldNotes));}catch{/* Local journals are optional. */}
  return note;
}
