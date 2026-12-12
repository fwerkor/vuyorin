import {BUILDINGS} from '../shared/city';
import {WEST,EAST,NORTH,ridgeX,districts,park} from '../shared/atlas';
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
    c.save();c.translate(640,590);c.scale(.598,.598);
    for(let z=-880;z<320;z+=8)for(let x=-1072;x<1072;x+=8){
      const y=terrainHeight(x,z);
      c.fillStyle=y<=0?'#164756':y<=3.4?'#c4ac80':y<32?'#355747':'#466a56';c.fillRect(x,z,8.1,8.1);
    }
    c.fillStyle='#35454b';c.fillRect(WEST,NORTH,EAST-WEST,-NORTH);
    for(let x=WEST;x<EAST;x+=56)for(let z=NORTH;z<0;z+=56){
      c.fillStyle=park(x+28,z+28)?'#487b5d':'#5b6464';c.fillRect(x+6,z+6,44,44);
    }
    for(const b of BUILDINGS){
      c.fillStyle=b.h>65?'#dbc08a':'#89908b';
      c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
    }
    c.strokeStyle='#f5ca78';c.lineWidth=4;c.beginPath();
    for(let z=-840;z>-900;z--)c.lineTo(ridgeX(z),z);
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
        const a=i===8?642:640+d.x*.598,b=i===8?87:590+d.z*.598;
        c.fillStyle=i===this.selected?'#ffce73':'#0a202deb';
        c.beginPath();c.roundRect(a-69,b-17,138,34,6);c.fill();
        c.fillStyle=i===this.selected?'#192630':'#fff';c.font='bold 18px system-ui';c.textAlign='center';
        c.fillText((i+1)+'   '+d.name,a,b+6);
      });
      c.save();c.translate(Math.max(14,Math.min(1266,640+x*.598)),Math.max(73,Math.min(759,590+z*.598)));
      c.rotate(-yaw);c.beginPath();c.moveTo(0,-17);c.lineTo(-10,11);c.lineTo(0,6);c.lineTo(10,11);c.closePath();
      c.strokeStyle='#0d2735';c.lineWidth=5;c.stroke();c.fillStyle='#72fff0';c.fill();c.restore();
    }
    const p=districts[this.selected],r=Math.hypot(x-p.x,z-p.z);
    const a=wrapAngle(Math.atan2(p.x-x,z-p.z)+yaw);
    const name=this.selected===1?'奥瑞利亚酒店':p.name;
    return (r<12?'已到达':Math.abs(a)<.27?'↑':Math.abs(a)>2.78?'↓':a>0?'→':'←')+' '+name+'  '+Math.round(r)+' m';
  }
}
