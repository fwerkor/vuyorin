// One coordinate system for road cuts, parcel generation, scenery and navigation.
export const WEST=-896,EAST=896,NORTH=-840,SOUTH=0;
export const districts=[
  {name:'潮汐大道',en:'TIDELINE',x:28,z:-12},
  {name:'天环金融城',en:'HALO',x:28,z:-111},
  {name:'赤陶旧城',en:'COTTA',x:-504,z:-168},
  {name:'翡翠公园',en:'VERDE',x:448,z:-280},
  {name:'镜海湾',en:'MIRAGE',x:614,z:18},
  {name:'北辰塔群',en:'ZENITH',x:112,z:-616},
  {name:'白石山麓',en:'ALBA',x:-616,z:-672},
  {name:'逐日海滩',en:'SOL',x:-448,z:78},
  {name:'云岭公路',en:'RIDGE',x:ridgeX(-1200),z:-1200}
];
export function district(x:number,z:number){
  if(z<NORTH)return 8;
  if(z>25 && Math.abs(x)>120)return 7;
  if(x< -336)return z< -448?6:2;
  if(x>336)return z< -168?3:4;
  if(z< -560)return 5;
  return z< -56?1:0;
}
export function park(x:number,z:number){
  return (x>336&&x<560&&z< -168&&z> -448)||
    (x< -560&&z< -448&&Math.abs(x+z)%224===0);
}
export function ridgeX(z:number){
  const t=Math.max(0,-z-840);
  return 135*Math.sin(t/130)*(1-Math.exp(-t/120))+t*.29;
}
export function ridgeY(z:number){
  const t=Math.max(0,-z-840);
  return 3.4+Math.min(t,940)*.145;
}
export function onRidge(x:number,z:number){
  return z<=NORTH && z>=-1820 && Math.abs(x-ridgeX(z))<13;
}
