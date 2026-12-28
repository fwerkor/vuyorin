export const AIRSTRIP={name:'听松草地跑道',x:-345,z:-2500,startZ:-2400,endZ:-2600,width:24,height:120};
export function airstripDistance(x:number,z:number):number{
  return Math.max(Math.abs(x-AIRSTRIP.x)-AIRSTRIP.width/2,z-AIRSTRIP.startZ,AIRSTRIP.endZ-z);
}
