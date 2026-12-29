import network from '../shared/roads.json';
import {BUILDINGS} from '../shared/city';
import {WEST,EAST,NORTH,districts} from '../shared/atlas';
import {ROUTES,SITES,LAKE,MIRROR_JETTY,AIRSTRIP} from '../shared/frontier';
import {SHIP_GANGWAY} from '../shared/ship';
import {wrapAngle} from '../shared/world';

export class Guide {
  private sheet=document.createElement('canvas');
  private base=document.createElement('canvas');
  private selected=0;
  private lastDraw=-1;
  private readonly destinations=[...districts,...SITES,MIRROR_JETTY,AIRSTRIP,SHIP_GANGWAY];
  constructor(private onSelect?:(index:number)=>void){
    this.sheet.id='chart';this.sheet.hidden=true;this.sheet.setAttribute('aria-label','世界地图，点击地标导航，M 关闭');
    this.sheet.width=this.base.width=1280;this.sheet.height=this.base.height=820;
    document.body.append(this.sheet);
    this.sheet.addEventListener('click',e=>{
      const r=this.sheet.getBoundingClientRect(),x=(e.clientX-r.left)*1280/r.width,y=(e.clientY-r.top)*820/r.height;
      let nearest=-1,d=55;
      this.destinations.forEach((p,i)=>{const point=this.position(p.x,p.z),dist=Math.hypot(x-point[0],y-point[1]);if(dist<d){d=dist;nearest=i;}});
      if(nearest>=0)this.choose(nearest);
    });
  }
  get visible(){return !this.sheet.hidden;}
  toggle(){if(!this.sheet.dataset.ready)this.paint();this.sheet.hidden=!this.sheet.hidden;this.lastDraw=-1;}
  choose(index:number){this.selected=Math.max(0,Math.min(this.destinations.length-1,index));this.toggle();this.onSelect?.(this.selected);}
  private position(x:number,z:number):[number,number]{return [648+x*.086,700+z*.084];}
  private paint(){
    const c=this.base.getContext('2d')!;c.fillStyle='#0d242d';c.fillRect(0,0,1280,820);
    c.save();c.translate(640,335);c.scale(.086,.084);c.translate(0,4200);
    c.fillStyle='#1e5261';c.fillRect(-7000,-6800,14000,14000);
    c.fillStyle='#496a50';c.beginPath();c.moveTo(-6144,3100);c.lineTo(6144,3100);c.lineTo(6144,-1900);
    c.bezierCurveTo(3200,-2200,1100,-1750,-1100,-2050);c.bezierCurveTo(-3400,-1850,-4800,-2200,-6144,-1700);c.closePath();c.fill();
    // Mountain contours are intentionally schematic, not an invented minimap tile image.
    c.strokeStyle='#84907735';c.lineWidth=32;
    for(let r=600;r<4600;r+=400){c.beginPath();c.ellipse(250,-2100,r,r*.63,-.2,Math.PI*.1,Math.PI*1.8);c.stroke();}
    c.fillStyle='#456e73';c.beginPath();c.ellipse(-3060,-1860,740,560,0,0,Math.PI*2);c.fill();
    c.fillStyle='#377e92';c.beginPath();c.ellipse(LAKE.x,LAKE.z,LAKE.rx,LAKE.rz,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#82b2b788';c.lineWidth=26;for(let i=0;i<4;i++){c.beginPath();c.ellipse(LAKE.x,LAKE.z,LAKE.rx+90+i*60,LAKE.rz+70+i*40,0,0,Math.PI*2);c.stroke();}
    c.fillStyle='#996446';c.beginPath();c.ellipse(1820,-3150,630,1090,-.25,0,Math.PI*2);c.fill();
    c.strokeStyle='#c98c5980';c.lineWidth=42;for(let i=0;i<7;i++){c.beginPath();c.ellipse(1820,-3150,180+i*66,420+i*100,-.25,0,Math.PI*2);c.stroke();}
    c.fillStyle='#4e5656';c.fillRect(WEST,NORTH,EAST-WEST,-NORTH);
    const polygon=(paths:number[][],color:string)=>{c.beginPath();c.fillStyle=color;for(const ring of paths){c.moveTo(ring[0],ring[1]);for(let i=2;i<ring.length;i+=2)c.lineTo(ring[i],ring[i+1]);c.closePath();}c.fill('evenodd');};
    for(const p of network.lanes)polygon(p,'#1a333c');
    for(const b of BUILDINGS)polygon(b.rings,b.h>65?'#d5bd8e':'#92a196');
    c.strokeStyle='#ddbf7c';c.lineWidth=22;c.lineJoin='round';c.lineCap='round';
    for(const r of ROUTES){c.beginPath();r.points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.stroke();}
    c.strokeStyle='#243539';c.lineWidth=7;for(const r of ROUTES){c.beginPath();r.points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.stroke();}
    c.restore();
    c.fillStyle='#e0e7dc';c.font='21px system-ui';c.textAlign='center';
    c.fillText('苍穹雪线',680,105);c.fillText('镜湖盆地',443,360);c.fillText('赤层台地',838,333);
    c.fillStyle='#e7d4a5';c.font='18px system-ui';c.fillText('雾曜海岸城',644,660);
    c.fillStyle='#101d26';c.fillRect(0,0,1280,66);c.fillRect(0,780,1280,40);
    c.textAlign='left';c.fillStyle='#f1d59f';c.font='bold 23px system-ui';c.fillText('V U Y O R I N    /    连续开放世界',32,42);
    c.font='19px system-ui';c.fillText('↑  N      5 km',1090,40);c.fillRect(1210,33,17,3);
    c.fillStyle='#ebf2f4';c.font='18px system-ui';c.fillText('点击地标导航    /    M 返回探索    /    V 切换视角',35,807);
    c.font='13px monospace';c.fillStyle='#92a9ad';c.fillText('12.3 × 12.3 km    ·    地形与道路均由代码生成',820,807);
    this.sheet.dataset.ready='1';
  }
  key(code:string){if(/^Digit[1-9]$/.test(code))this.choose(Number(code.slice(-1))-1);}
  update(x:number,z:number,yaw:number,t:number){
    if(this.visible&&(this.lastDraw<0||t-this.lastDraw>80)){
      this.lastDraw=t;const c=this.sheet.getContext('2d')!;c.drawImage(this.base,0,0);
      this.destinations.forEach((d,i)=>{
        let [a,b]=this.position(d.x,d.z);
        // The compact city has its own inset so nine labels do not obscure each other.
        if(i<9){a=230+(i%3)*210;b=612+Math.floor(i/3)*38;}
        if(i===8){a=765;b=569;}
        c.fillStyle=i===this.selected?'#ffce73':'#0a202df0';c.beginPath();c.roundRect(a-64,b-15,128,31,4);c.fill();
        c.fillStyle=i===this.selected?'#192630':'#fff';c.font='bold 15px system-ui';c.textAlign='center';c.fillText(i<9?`${i+1}  ${d.name}`:d.name,a,b+5);
      });
      const [a,b]=this.position(x,z);c.save();c.translate(Math.max(10,Math.min(1270,a)),Math.max(70,Math.min(770,b)));c.rotate(-yaw);
      c.beginPath();c.moveTo(0,-15);c.lineTo(-9,10);c.lineTo(0,5);c.lineTo(9,10);c.closePath();c.strokeStyle='#0d2735';c.lineWidth=5;c.stroke();c.fillStyle='#72fff0';c.fill();c.restore();
    }
    const p=this.destinations[this.selected],r=Math.hypot(x-p.x,z-p.z),a=wrapAngle(Math.atan2(p.x-x,z-p.z)+yaw);
    return (r<20?'已到达':Math.abs(a)<.27?'↑':Math.abs(a)>2.78?'↓':a>0?'→':'←')+' '+p.name+'  '+(r>1000?(r/1000).toFixed(1)+' km':Math.round(r)+' m');
  }
}
