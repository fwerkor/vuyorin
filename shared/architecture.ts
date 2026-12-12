import type {Parcel} from './city.js';

const commissions:Record<string,number>={
  'bay-2628':7,'bay-2416':8,'bay-2412':2,'bay-396':7,'bay-2370':5,
  'bay-2421':3,'bay-2320':8,'bay-2829':2,'bay-2326':7,'bay-2722':5,
  'bay-3761':4,'bay-3759':1,'bay-3753':9,'bay-3758':0,'bay-3743':5,
  'bay-3745':4,'bay-3755':3,'bay-3767':7,'bay-3750':9,'bay-3760':6,
  'bay-3754':0,'bay-3764':5,'bay-3749':9,'bay-3763':6
};
export function design(b:Parcel){
  const set=b.h>85?[2,5,7,8]:b.z> -280?[4,9,1,3,4]:b.x>280?[0,5,6,1,0,9]:
    b.x< -615?[1,4,0,9,3]:b.h>42?[3,2,8,7,5]:[0,3,1,6,5,7];
  return commissions[b.id]??set[Math.floor(b.seed*set.length)];
}
export function oriented(r:number[]){
  const p:number[][]=[];
  let area=0;
  for(let i=0;i<r.length;i+=2){
    p.push([r[i],r[i+1]]);
    area+=r[i]*r[(i+3)%r.length]-r[i+1]*r[(i+2)%r.length];
  }
  return area>0?p.reverse():p;
}
