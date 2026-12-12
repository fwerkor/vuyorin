// Local metres relative to the hotel lobby. The arcade is open between columns.
export type Finish='ashlar'|'oak'|'gold'|'glass'|'ivory'|'dark'|'teal'|'sand'|'light'|'water'|'hedge'|'velvet'|'slate';
export interface Part {x:number;y:number;z:number;w:number;h:number;d:number;finish:Finish;round:boolean;solid:boolean}
export const resort:Part[]=[];
function add(finish:Finish,x:number,y:number,z:number,w:number,h:number,d:number,solid=true,round=false){
  resort.push({x,y,z,w,h,d,finish,round,solid});
}
export const wingWidth=50;
export const promenade=73;
for(const side of [-1,1]){
  const x=43*side;
  // Continuation of the lobby through to the two public wings.
  add('sand',x,.09,0,wingWidth,.18,36,false);
  add('ashlar',x,7,-31,wingWidth,14,26);
  add('glass',x,3.55,17.94,wingWidth,6.75,.18);
  add('glass',67.9*side,3.55,0,.2,6.76,36);
  add('oak',x,7,0,wingWidth,.38,36);
  add('dark',x,10.68,0,wingWidth,7.14,36);
  add('ashlar',0+side*9,7,-31,18,14,26);
  for(let i=0;i<=10;i++){
    const px=side*(18+i*4.98);
    add('ashlar',px,3.6,18,.48,7,.74);
    add('gold',px,3.35,18.39,.12,6.32,.06,false);
    add('light',px,3.6,17.57,.11,4,.09,false);
    add('oak',px,6.62,0,.31,.43,35,false);
    add('light',px,6.37,4,.09,.065,22,false);
  }
  for(let i=0;i<5;i++){
    const px=side*(22.5+i*9.8);
    for(const z of [-12,10]){
      add('ashlar',px,3.6,z,.75,6.86,.75,true,true);
      add('gold',px,.49,z,.92,.58,.92,true,true);
      add('gold',px,6.63,z,1.12,.42,1.12,false,true);
    }
    // East restaurant, west library. Leave a generous central passage.
    const tz=side>0?3:-5;
    add('gold',px,.56,tz,.4,.8,.4,true,true);
    add('ivory',px,1,tz,2,.12,2,true,true);
    for(const dir of [-1,1]){
      add('velvet',px,.54,tz+dir*1.54,2.35,.68,.89);
      add('teal',px,.97,tz+dir*1.9,2.35,.95,.2);
    }
    add('gold',px,4.94,tz,.035,3.7,.035,false);
    add('light',px,3.06,tz,1.08,.45,1.08,false,true);
    if(side<0){
      add('oak',px,2.45,-17.45,8.76,4.56,.77);
      for(let row=0;row<6;row++){
        add('dark',px,.73+row*.63,-16.97,8.47,.56,.28,false);
        for(let j=0;j<19;j++)add(['teal','velvet','oak','sand'][(i+j+row*3)%4] as Finish,
          px-3.96+j*.44,.69+row*.63,-16.8,.36,.38+.09*Math.sin(j),.24,false);
      }
    }else{
      add('oak',px,1.69,-17.38,8.6,3,.58);
      add('gold',px,2.95,-16.98,8.6,.06,.16,false);
      add('slate',px,.7,-12.8,8.54,1.08,1.35);
      add('ivory',px,1.32,-12.8,8.74,.15,1.53);
    }
  }
  // Reflecting basins and their low garden walls.
  add('slate',side*23,.4,44,13.8,.54,32);
  add('water',side*23,.69,44,13.24,.06,31.42,false);
  for(const z of [31,44,57]){
    add('ivory',side*23,.97,z,2.75,.65,2.75,false,true);
    add('teal',side*23,1.34,z,2.5,.12,2.5,false,true);
  }
  for(const offset of [6.3,36.5]){
    for(const z of [33,46,59]){
      add('ashlar',side*offset,.49,z,2.1,.69,8);
      add('hedge',side*offset,.99,z,1.91,.46,7.76);
      add('gold',side*(offset-1.25),.73,z,.17,1.14,.17);
      add('light',side*(offset-1.25),1.22,z,.21,.32,.21,false);
    }
  }
  for(const off of [9,12]){
    add('ashlar',side*off,3.77,26,.74,7.25,.74);
    add('gold',side*off,3.75,26.4,.25,6.9,.1,false);
  }
  for(const z of [35,48,61]){
    add('oak',side*10,.59,z,1,.17,3.6);
    for(const k of [-1,1])add('dark',side*10,.36,z+k*1.35,.76,.45,.15);
    add('oak',side*10.44,.9,z,.11,.79,3.6);
  }
}
add('dark',0,7.38,23.8,28,.58,12,false);
add('gold',0,7.45,29.85,28,.55,.13,false);
for(let i=-22;i<=22;i++)add(i%5===0?'light':'oak',i*.595,7.04,23.8,.36,.14,11.78,false);

// Brass luggage trolleys with cases, and a concierge station under the canopy.
for(const side of [-1,1]){
  const x=side*5.7;
  add('dark',x,.35,15.3,1.36,.14,.83);
  for(const end of [-1,1]){
    add('gold',x+end*.59,1.19,15.3,.055,1.74,.055,false,true);
    for(const z of [15,15.6])add('dark',x+end*.55,.25,z,.13,.15,.13,false,true);
  }
  add('gold',x,2.04,15.3,1.23,.065,.063,false);
  add('velvet',x-.24,.78,15.3,.56,.75,.5);
  add('teal',x+.28,.71,15.3,.44,.62,.5);
  for(const a of [-.43,-.05,.16,.4])add('gold',x+a,.74,15.56,.033,.61,.02,false);
  add('ashlar',side*7.2,.82,27,1.76,1.34,.98);
  add('oak',side*7.2,1.54,27,1.92,.12,1.1);
  add('gold',side*7.2,1.32,27.5,1.78,.05,.06,false);
  for(const z of [5,12]){
    add('ashlar',side*4.5,3.63,z,.62,6.9,.62,true,true);
    add('gold',side*4.5,.58,z,.76,.78,.76,true,true);
    add('gold',side*4.5,6.73,z,.93,.34,.93,false,true);
  }
}
