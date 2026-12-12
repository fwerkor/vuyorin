export const WEST=-1088,EAST=1088,NORTH=-1300,SOUTH=0;
export const districts=[
  {name:'棕榈广场',x:28,z:-67},
  {name:'奥瑞利亚酒店',x:28,z:-117},
  {name:'西湾高地',x:-668,z:-369},
  {name:'中央花园',x:-688,z:-668},
  {name:'镜海湾',x:614,z:18},
  {name:'车站商圈',x:262,z:-724},
  {name:'北街',x:-305,z:-1099},
  {name:'逐日海滩',x:-448,z:56},
  {name:'云岭公路',x:ridgeX(-1791),z:-1791}
];
export function district(x:number,z:number){
  if(z<NORTH)return 8;
  if(z>0)return x>310?4:7;
  if(z< -1030)return 6;
  if(z< -490&&x< -540)return 3;
  if(z< -198)return x<0?2:5;
  return z< -100&&Math.abs(x-28)<85?1:0;
}
export function ridgeX(z:number){
  const t=Math.max(0,NORTH-z);
  return 98*Math.sin(t/84)*(1-Math.exp(-t/120))+t*.29;
}
export function ridgeY(z:number){return 3.4+Math.max(0,NORTH-z)*.17;}
export function onRidge(x:number,z:number){
  return z<=NORTH && z>=-1820 && Math.abs(x-ridgeX(z))<13;
}
