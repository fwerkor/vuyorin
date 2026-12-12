import * as T from 'three';
function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d')!);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

export function asphalt(){
  const map=paint(1024,1024,c=>{
    c.fillStyle='#706f69';c.fillRect(0,0,1024,1024);
    for(let i=0;i<160000;i++){
      c.fillStyle=Math.random()<.5?'#14192040':'#ddd6c844';
      c.fillRect(Math.random()*1024,Math.random()*1024,1+Math.random()*3,2);
    }
    for(let i=0;i<1024;i+=512){
      c.fillStyle='#283238';c.fillRect(i,0,3,1024);c.fillRect(0,i,1024,3);
      c.fillStyle='#b0a490';c.fillRect(i+3,0,2,1024);c.fillRect(0,i+3,1024,2);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(10,4);
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.045,roughness:.75});
}

// Corrugated freighter sides and double doors share one atlas per paint colour.
export function freight(color:string){
  function face(end:boolean){
    const width=end?512:1280;
    const map=paint(width,512,c=>{
      c.fillStyle=color;c.fillRect(0,0,width,512);
      for(let x=22;x<width-25;x+=43){
        const g=c.createLinearGradient(x,0,x+34,0);
        g.addColorStop(0,'#111a2280');g.addColorStop(.21,'#1019233a');
        g.addColorStop(.76,'#10192333');g.addColorStop(1,'#ffe9bf44');
        c.fillStyle=g;c.fillRect(x,22,34,468);
      }
      c.fillStyle='#10202a88';c.fillRect(0,0,width,24);c.fillRect(0,483,width,29);
      c.fillRect(0,0,19,512);c.fillRect(width-19,0,19,512);
      c.fillStyle='#ffdda969';c.fillRect(0,4,width,4);c.fillRect(0,486,width,3);
      if(end){
        c.fillStyle='#10212b';c.fillRect(251,10,10,492);
        for(const x of [70,196,316,442]){
          c.fillStyle='#1c272e';c.fillRect(x-10,17,22,474);
          c.fillStyle='#acaa94';c.fillRect(x-8,17,11,474);
          for(const y of [47,308,440]){
            c.fillStyle='#536069';c.fillRect(x-18,y,36,24);
            c.fillStyle='#c2bea7';c.fillRect(x-18,y,36,5);
          }
        }
      }else{
        c.fillStyle='#fff2cc';c.font='bold 105px sans-serif';c.fillText('V / LINE',90,256);
        c.font='bold 25px monospace';c.fillText('VYU   482 031   8',925,80);
        c.fillText('MAX GROSS   30 480 KG',900,393);
        c.fillStyle='#f8a721';c.fillRect(940,135,100,82);
        c.fillStyle='#18292b';c.font='bold 32px sans-serif';c.fillText('2.6m',951,186);
      }
      for(let i=0;i<25000;i++){
        c.fillStyle=i%2?'#10070030':'#ffc9831c';
        c.fillRect(Math.random()*width,Math.random()*512,2,Math.random()*7);
      }
    });
    return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.13,roughness:.65,metalness:.18});
  }
  const end=face(true),side=face(false),top=new T.MeshStandardMaterial({color});
  return [end,end,top,top,side,side];
}
