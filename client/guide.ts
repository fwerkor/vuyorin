import network from '../shared/roads.json';
import {BUILDINGS} from '../shared/city';
import {WEST,EAST,NORTH,ridgeX,districts} from '../shared/atlas';
import {terrainHeight,wrapAngle} from '../shared/world';

export class Guide {
  private sheet=document.createElement('canvas');
  private base=document.createElement('canvas');
  private selected=1;
  private lastDraw=-1;
  constructor(){
    this.sheet.id='chart';this.sheet.hidden=true;
    this.sheet.width=this.base.width=1280;
    this.sheet.height=this.base.height=820;
    document.body.append(this.sheet);
  }
  get visible(){return !this.sheet.hidden;}
  toggle(){
    if(!this.sheet.dataset.ready)this.paint();
    this.sheet.hidden=!this.sheet.hidden;
    this.lastDraw=-1;
  }
  private paint(){
    const c=this.base.getContext('2d')!;
    c.fillStyle='#11232b';c.fillRect(0,0,1280,820);
    c.save();c.translate(640,679);c.scale(.45,.45);
    c.fillStyle='#295665';c.fillRect(-1450,-1500,2900,1800);
    c.fillStyle='#476657';c.fillRect(-1450,-1500,2900,1550);
    c.fillStyle='#455251';c.fillRect(WEST,NORTH,EAST-WEST,-NORTH);
    function polygon(paths:number[][],color:string){
      c.beginPath();c.fillStyle=color;
      for(const ring of paths){
        c.moveTo(ring[0],ring[1]);
        for(let i=2;i<ring.length;i+=2)c.lineTo(ring[i],ring[i+1]);
        c.closePath();
      }
      c.fill('evenodd');
    }
    for(const p of network.lanes)polygon(p,'#182f38');
    for(const b of BUILDINGS)polygon(b.rings,b.h>65?'#dbc08a':'#95a39b');
    c.fillStyle='#dbb87a';c.fillRect(-40,-184,136,73);
    c.strokeStyle='#f5ca78';c.lineWidth=5;c.beginPath();
    for(let z=NORTH;z>-1430;z--)c.lineTo(ridgeX(z),z);
    c.stroke();c.restore();
    c.fillStyle='#101d26';c.fillRect(0,0,1280,66);c.fillRect(0,780,1280,40);
    c.fillStyle='#f1d59f';c.font='bold 23px system-ui';
    c.fillText('V U Y O R I N    /    海岸城区',32,42);
    c.font='19px system-ui';c.fillText('↑  N      100 m  ━━━━',1025,40);
    c.fillStyle='#ebf2f4';c.fillText('数字键 1 – 9  选择地标          M  返回街道',35,807);
    this.sheet.dataset.ready='1';
  }
  choose(code:string){
    if(/^Digit[1-9]$/.test(code)){this.selected=Number(code.slice(-1))-1;this.toggle();}
  }
  update(x:number,z:number,yaw:number,t:number){
    if(this.visible && (this.lastDraw<0||t-this.lastDraw>80)){
      this.lastDraw=t;
      const c=this.sheet.getContext('2d')!;c.drawImage(this.base,0,0);
      districts.forEach((d,i)=>{
        const a=i===8?642:640+d.x*.45,b=i===8?87:i===0?708:i===1?623:679+d.z*.45;
        c.fillStyle=i===this.selected?'#ffce73':'#0a202deb';
        c.beginPath();c.roundRect(a-69,b-17,138,34,6);c.fill();
        c.fillStyle=i===this.selected?'#192630':'#fff';c.font='bold 18px system-ui';c.textAlign='center';
        c.fillText((i+1)+'   '+d.name,a,b+6);
      });
      c.save();c.translate(Math.max(14,Math.min(1266,640+x*.45)),Math.max(73,Math.min(759,679+z*.45)));
      c.rotate(-yaw);c.beginPath();c.moveTo(0,-17);c.lineTo(-10,11);c.lineTo(0,6);c.lineTo(10,11);c.closePath();
      c.strokeStyle='#0d2735';c.lineWidth=5;c.stroke();c.fillStyle='#72fff0';c.fill();c.restore();
    }
    const p=districts[this.selected],r=Math.hypot(x-p.x,z-p.z);
    const a=wrapAngle(Math.atan2(p.x-x,z-p.z)+yaw);
    const name=this.selected===1?'奥瑞利亚酒店':p.name;
    return (r<12?'已到达':Math.abs(a)<.27?'↑':Math.abs(a)>2.78?'↓':a>0?'→':'←')+' '+name+'  '+Math.round(r)+' m';
  }
}
