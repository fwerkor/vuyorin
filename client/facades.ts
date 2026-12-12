import * as T from 'three';
import {hash2} from '../shared/world';

// Each section is drawn in its own coordinates. Only whole window bays tile.
export const designs=[
  // stone, joinery, clear bay width, floor height, ledge
  ['#a14b34','#392c2b',3.1,3.45,'#d7bfa2'], // brick lofts
  ['#ddd0ba','#60716e',3.8,3.25,'#fcf4df'], // shuttered stucco
  ['#344c5d','#182e39',2.2,3.92,'#698798'], // curtain wall
  ['#aba194','#3e3c35',4.2,3.6,'#cec1ac'], // civic arcade
  ['#eee7d8','#443a34',4.9,3.22,'#fff5db'], // seaside flats
  ['#4e5049','#212a2d',3.36,3.5,'#aa8460'], // copper studios
  ['#6d3931','#272829',4.5,4.6,'#b97655'], // factory
  ['#b2a584','#443523',2.7,4.1,'#dfcdaa'], // fluted stone
  ['#244745','#172f36',3.1,3.65,'#377e78'], // green glass
  ['#ebd8bb','#274f59',3.5,3.5,'#b06c4e'] // bay terraces
] as const;
export const shops=[
  ['LIDO  •  BAKERY','#854733'],['CINÉMA  RIALTO','#70201e'],['PALM  RECORDS','#33594f'],
  ['ORBIT   OPTICAL','#2e4358'],['MAISON   27','#443737'],['VIA   COFFEE','#285248'],
  ['CENTRAL   BANK','#364351'],['FLOWER   MARKET','#615136'],['HARBOR  BOOKS','#30413d'],
  ['BELLINI','#882f22'],['WEST   GARAGE','#31383a'],['NORTH  LINE','#38455c']
];
export function drawSection(kind:number,street=false){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=street?512:1024;
  const c=canvas.getContext('2d')!;
  const [wall,frame,,,trim]=designs[kind%designs.length];
  function rect(color:string,x:number,y:number,w:number,h:number){
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function pane(x:number,y:number,w:number,h:number,id:number){
    rect('#141e22',x-4,y-4,w+8,h+8);
    const sky=c.createLinearGradient(x,y,x+w*.24,y+h);
    const lit=hash2(id,kind)>.89;
    sky.addColorStop(0,lit?'#ffe6b7':kind===8?'#779d9c':'#7892a5');
    sky.addColorStop(.59,lit?'#c19369':'#354955');sky.addColorStop(1,lit?'#6f4930':'#172731');
    c.fillStyle=sky;c.fillRect(x,y,w,h);
    rect('#10172075',x,y,w,h*.11);
    rect('#f1e9c53b',x+2,y,3,h);
    if(hash2(id,29)>.54){
      for(let i=0;i<Math.floor(18*hash2(id,4));i++)rect('#d8cfbbaa',x,y+5*i,w,3.8);
    }else if(kind===1||kind===4||kind===9){
      for(let j=0;j<6;j++)rect(j%2?'#cebfa898':'#ede3caab',x+4*j,y,4,h);
    }
  }
  if(street){
    const [name,color]=shops[kind];
    rect(color,0,0,1024,512);
    rect('#0c1c22',0,90,1024,422);
    for(let i=0;i<8;i++){
      const x=i*128;
      pane(x+6,104,116,360,i+44);
      rect('#16191fb0',x+6,168,116,296);
      rect('#f9c475',x+32,153,64,4);
      if(i!==3&&i!==4){
        for(let j=0;j<3;j++){
          for(let k=0;k<9;k++)rect(['#806548','#ae8966','#655044','#374142'][Math.floor(hash2(k+i,j)*4)],x+11+k*12,294+j*61,10,18+hash2(k,i+j)*19);
          rect('#c3ae82',x+6,332+j*61,116,5);
        }
      }else rect('#c9b28a',i===3?x+114:x+9,305,5,55);
      rect('#a19c89',x,96,3,380);
    }
    rect('#0c1518',0,472,1024,40);rect('#bc9b6e',0,86,1024,4);
    c.fillStyle='#fff1d7';c.font='bold 54px Georgia, serif';c.textAlign='center';c.fillText(name,512,63);
    for(const x of [18,977])rect(color,x,0,29,482);
  }else for(let i=0;i<16;i++){
    c.save();c.translate(i%4*256,Math.floor(i/4)*256);
    rect(wall,0,0,256,256);
    if(kind===0||kind===6){
      for(let j=0;j<24;j++)for(let k=0;k<9;k++){
        rect(hash2(i+j,k)>.5?'#29160633':'#ffd9aa29',k*32-(j%2)*16,j*10.67,30,9);
      }
      const wide=kind===6,x=wide?16:45,w=wide?224:166;
      rect('#49291f',x-7,36,w+14,182);pane(x,48,w,156,i);
      for(let u=1;u<(wide?5:3);u++)rect(frame,x+w*u/(wide?5:3),44,5,165);
      for(const v of [90,151])rect(frame,x,v,w,5);
      rect(trim,x-11,27,w+22,12);rect(trim,x-8,211,w+16,10);
    }else if(kind===2||kind===8){
      pane(5,6,246,kind===8?189:212,i);
      rect(frame,126,0,6,256);rect(trim,0,0,4,256);rect('#15252f',0,225,256,8);
      if(kind===8)for(let j=0;j<4;j++)rect(trim,0,202+j*13,256,4);
    }else if(kind===3||kind===7){
      for(let j=0;j<4;j++)rect('#36281955',0,j*64,256,2);
      rect('#42352c',36,17,184,207);pane(48,32,160,180,i);
      for(const x of [94,159])rect(frame,x,32,7,180);
      rect(trim,15,222,226,11);
      if(kind===7)for(const x of [6,15,24,232,241,250])rect(trim,x,0,4,256);
      else rect(trim,0,10,256,9);
    }else if(kind===1||kind===9){
      pane(72,43,112,155,i);rect(frame,126,42,5,158);rect(frame,72,89,112,5);
      for(const x of [21,194]){
        rect(frame,x,38,41,165);
        for(let j=0;j<20;j++)rect('#fff8c933',x+3,44+j*7.8,35,3);
      }
      rect(trim,61,205,134,12);rect('#26171144',61,217,134,6);
    }else{
      rect('#1a252d',8,12,239,218);pane(22,28,210,177,i);
      rect(frame,146,27,6,182);
      if(kind===4){
        for(let j=0;j<20;j++)rect(frame,10+j*12,155,3,79);
        rect(frame,3,151,250,6);
      }else for(let j=0;j<7;j++)rect(trim,16+j*13,15,6,218);
      rect(trim,0,231,256,16);
    }
    rect('#191b2340',0,0,256,9);
    c.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  return new T.MeshStandardMaterial({map:texture,vertexColors:true,side:T.DoubleSide,
    roughness:!street&&(kind===2||kind===8)?.29:.73,metalness:!street&&(kind===2||kind===8)?.32:.04});
}
