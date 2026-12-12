import {Dock} from './dock';
import {panels,fracture,clearToRestore,COOLDOWN,RESTORE} from '../shared/dock';
import './style.css';
import { GameWorld } from './world';
import { AvatarPreview } from './avatar-preview';
import { SPAWN, wrapAngle } from '../shared/world';
import { PhysicsRuntime, groundHeight, EYE_HEIGHT, type LiftTravel } from '../shared/physics';
import { HALO_LEVELS, haloLiftNearby, haloNextFloor } from '../shared/halo';
import { DEFAULT_APPEARANCE, HEAD_STYLES, BODY_STYLES, PACK_STYLES, safeAppearance, type Appearance } from '../shared/appearance';
import type { ClientInput, ServerMessage } from '../shared/protocol';
import { isMoving, reconcileSelf, shouldSendInput } from '../shared/movement-sync';

const canvas=document.getElementById('world') as HTMLCanvasElement;
const world=new GameWorld(canvas);
const dock=new Dock(world.scene);
let solo=false,broken=new Set<number>(),nextPulse=0,restoreAt=0,roundStart=0;
const soloButton=document.getElementById('solo') as HTMLButtonElement;
const previewParameters=new URLSearchParams(location.search);
if(previewParameters.has('showcase') && previewParameters.get('clean')==='1')
  document.body.classList.add('showcase-clean');
const intro=document.getElementById('intro')!;
const introState=document.getElementById('introState')!;
const signin=document.getElementById('signin') as HTMLAnchorElement;
const enter=document.getElementById('enter') as HTMLButtonElement;
const status=document.getElementById('status')!;
const online=document.getElementById('onlineCount')!;
const heading=document.getElementById('heading')!;
const coords=document.getElementById('coords')!;
const hint=document.getElementById('hint')!;
const toast=document.getElementById('toast')!;
const cross=document.getElementById('center-cross')!;
const interactionHint=document.getElementById('interactionHint')!;
const destination=document.getElementById('destination')!;
const wardrobe=document.getElementById('wardrobe')!;
let avatarPreview:AvatarPreview|null=null;
let physics:PhysicsRuntime | null=null;
let physicsLoading:Promise<PhysicsRuntime>|null=null;
let loggedIn=false, started=false, selfId='', socket:WebSocket|null=null, seq=0;
let accountId='',appearance:Appearance={...DEFAULT_APPEARANCE};
let yaw=0, pitch=-.035, x=SPAWN.x, z=SPAWN.z, y=groundHeight(x,z)+1.7, vy=0, grounded=true, jumpHeld=false, interactHeld=false;
let lift:LiftTravel|null=null;
let lastFrame=performance.now(), lastInput=0, lastSent:ClientInput|null=null, stopSeq=0;
const held=new Set<string>();
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
function showToast(text:string){toast.textContent=text;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),3000);}
function renderWardrobe(){
  if(!avatarPreview){
    try{avatarPreview=new AvatarPreview(document.getElementById('wardrobeCanvas') as HTMLCanvasElement);
      wardrobe.querySelector('.wardrobe-preview')!.classList.add('has-webgl');}
    catch(error){console.warn('Wardrobe preview uses static fallback',error);}
  }
  avatarPreview?.setAppearance(appearance);
  const preview=wardrobe.querySelector('.preview-character') as HTMLElement;
  for(const [name,color] of Object.entries({head:HEAD_STYLES[appearance.head].color,body:BODY_STYLES[appearance.body].color,pack:PACK_STYLES[appearance.backpack].color,
    'head-trim':HEAD_STYLES[appearance.head].trim,'body-trim':BODY_STYLES[appearance.body].trim,'pack-trim':PACK_STYLES[appearance.backpack].trim})){
    preview.style.setProperty('--'+name,color);
  }
  const groups=[
    {part:'head',element:'headOptions',styles:HEAD_STYLES},
    {part:'body',element:'bodyOptions',styles:BODY_STYLES},
    {part:'backpack',element:'backpackOptions',styles:PACK_STYLES}
  ] as const;
  for(const group of groups){
    const container=document.getElementById(group.element)!;
    container.replaceChildren();
    for(const [key,style] of Object.entries(group.styles)){
      const option=document.createElement('button');
      option.type='button';option.className='wardrobe-option';
      option.setAttribute('aria-pressed',String(appearance[group.part]===key));
      option.setAttribute('aria-label',`${group.part}: ${style.name}`);
      const swatch=document.createElement('span');swatch.className='wardrobe-swatch';
      swatch.style.setProperty('--swatch',style.color);swatch.style.setProperty('--trim',style.trim);
      option.append(swatch,document.createTextNode(style.name));
      option.onclick=()=>{
        appearance=safeAppearance({...appearance,[group.part]:key});
        try{localStorage.setItem('vuyorin:appearance:'+accountId,JSON.stringify(appearance));}catch{/* Private browsing */}
        renderWardrobe();
      };
      container.append(option);
    }
  }
}
function connect(){
  if(socket && socket.readyState<=WebSocket.OPEN)return;
  const protocol=location.protocol==='https:'?'wss:':'ws:';
  const connection=socket=new WebSocket(`${protocol}//${location.host}/ws`);
  status.textContent='正在连接共享世界';
  connection.addEventListener('open',()=>{
    if(socket!==connection)return;
    lastSent=null;stopSeq=0;
    connection.send(JSON.stringify({type:'appearance',appearance}));
    status.textContent='已连接 · 世界在线';status.classList.add('live');
    sendInput(performance.now(),true);
    showToast('欢迎来到雾曜纪');
  });
  connection.addEventListener('message',(evt)=>{
    if(socket!==connection)return;
    let msg:ServerMessage;try{msg=JSON.parse(evt.data);}catch{return;}
    if(msg.type==='dock'){
      applyDock(msg.broken,msg.change);
    }else if(msg.type==='welcome'){
      selfId=msg.id;world.syncPlayers(msg.players,selfId);
      physics?.syncRemoteActors(msg.players.filter(p=>p.id!==selfId));
    }
    else if(msg.type==='snapshot') {
      online.textContent=String(msg.online);
      const self=msg.players.find(p=>p.id===selfId);
      if(self){
        const m=input();
        if(!lift){
          const next=reconcileSelf({x,y,z},self,isMoving(m),msg.ack>=stopSeq,grounded);
          ({x,y,z}=next);
        }
      }
      world.syncPlayers(msg.players,selfId);
      physics?.syncRemoteActors(msg.players.filter(p=>p.id!==selfId));
    }
  });
  connection.addEventListener('close',event=>{
    if(socket!==connection)return;
    socket=null;lastSent=null;selfId='';lift=null;world.syncPlayers([],selfId);physics?.syncRemoteActors([]);
    online.textContent='0';status.classList.remove('live');
    if(event.code===4009){
      started=false;held.clear();intro.classList.remove('hidden');hint.classList.remove('visible');
      introState.textContent='该账号已在另一窗口进入游戏。重新进入将接管另一窗口的角色。';
      enter.textContent='重新进入世界';
      if(document.pointerLockElement===canvas)document.exitPointerLock?.();
      status.textContent='账号在其他窗口进入';
      return;
    }
    status.textContent='连接中断 · 正在重连';
    if(started && loggedIn)setTimeout(connect,2200);
  });
  connection.addEventListener('error',()=>{if(socket===connection)status.textContent='服务器连接异常';});
}
function input():ClientInput {
  return {type:'input',seq,
    forward:Number(held.has('KeyW')||held.has('ArrowUp'))-Number(held.has('KeyS')||held.has('ArrowDown')),
    strafe:Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft')),
    yaw, sprint:held.has('ShiftLeft')||held.has('ShiftRight'),jump:held.has('Space'),interact:held.has('KeyE')};
}
function sendInput(now:number,urgent=false):void {
  if(socket?.readyState!==WebSocket.OPEN)return;
  const m=input();
  if(!shouldSendInput(m,lastSent,now-lastInput,urgent))return;
  const packet:ClientInput={...m,seq:++seq};
  socket.send(JSON.stringify(packet));
  if(!isMoving(packet) && (!lastSent || isMoving(lastSent)))stopSeq=packet.seq;
  lastSent=packet;
  lastInput=now;
}
function applyDock(ids:number[],change:number[]){
  const p=panels[change[0]];
  if(!broken.size && ids.length)roundStart=performance.now();
  if(ids.length===panels.length && change.length && roundStart)
    showToast('港湾清空 · '+((performance.now()-roundStart)/1000).toFixed(1)+' 秒');
  broken=new Set(ids);
  physics!.syncDock(broken);
  dock.sync(broken,change,p?Math.hypot(x-p.x,z-p.z):0);
}
function pulse(){
  const now=performance.now();
  if(!started||lift||now<nextPulse)return;
  dock.unlock();
  nextPulse=now+COOLDOWN;
  if(solo){
    const next=new Set(broken);
    const ids=fracture(physics!.dockTarget({x,y,z},yaw,pitch),next);
    if(ids.length){applyDock([...next],ids);restoreAt=now+RESTORE;}
  }else if(socket?.readyState===WebSocket.OPEN){
    socket.send(JSON.stringify({type:'pulse',yaw,pitch}));
  }
}
async function start(local=false){
  if(!local&&!loggedIn)return;
  if(started||enter.disabled)return;
  solo=local;
  dock.unlock();
  soloButton.disabled=enter.disabled=true;
  introState.textContent='正在启动共享物理世界...';
  try {
    physics=await (physicsLoading??=PhysicsRuntime.create());
    await dock.init();
  } catch(error) {
    physicsLoading=null;
    console.error('Physics init failed',error);
    introState.textContent='物理引擎启动失败，请重试。';
    showToast('物理引擎初始化失败，请刷新');soloButton.disabled=enter.disabled=false;return;
  }
  soloButton.disabled=enter.disabled=false;
  started=true;intro.classList.add('hidden');hint.classList.add('visible');
  if(solo){
    status.textContent='单人试玩';online.textContent='—';
    applyDock([],[]);
    showToast('瞄准一层橱窗 · 左键或 F 拆除');
  }else connect();
  canvas.requestPointerLock?.()?.catch(()=>{});

}
enter.addEventListener('click',()=>start());
soloButton.addEventListener('click',()=>start(true));
canvas.addEventListener('mousedown',e=>{if(e.button===0 && document.pointerLockElement===canvas)pulse();});
canvas.addEventListener('click',()=>{if(started&&document.pointerLockElement!==canvas)canvas.requestPointerLock?.();});
let firstMotion=true;
document.addEventListener('pointerlockchange',()=>{
  firstMotion=true;
  if(!started)return;if(document.pointerLockElement!==canvas){hint.textContent='点击画面恢复视角 · ESC 释放鼠标 · E 使用电梯';}else hint.textContent='W A S D 移动 · 鼠标环视 · SHIFT 奔跑 · 空格跳跃 · E 使用电梯';});
document.addEventListener('mousemove',(e)=>{if(document.pointerLockElement!==canvas)return;
  // Some browsers send the cursor warp from the menu button to the canvas centre.
  if(firstMotion){
    firstMotion=false;
    if(Math.hypot(e.movementX,e.movementY)>75)return;
  }
  yaw=wrapAngle(yaw-e.movementX*.0024); pitch=clamp(pitch-e.movementY*.0023,-1.45,1.45);
});
document.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.code==='KeyF'&&!e.repeat)pulse();
  const added=!held.has(e.code);
  held.add(e.code);
  if(added)sendInput(performance.now(),true);
});
document.addEventListener('keyup',e=>{held.delete(e.code);sendInput(performance.now(),true);});
function releaseAllInputs(){held.clear();sendInput(performance.now(),true);}
window.addEventListener('blur',releaseAllInputs);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAllInputs();});
async function checkAuth(){
  try {
    const response=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});
    if(!response.ok)throw new Error('not authenticated');
    const data=await response.json() as {user:{id:string;name:string}};
    accountId=data.user.id;
    try{appearance=safeAppearance(JSON.parse(localStorage.getItem('vuyorin:appearance:'+accountId)||'null'));}catch{appearance={...DEFAULT_APPEARANCE};}
    wardrobe.hidden=false;renderWardrobe();
    introState.textContent=`欢迎回来，${data.user.name}。世界正在等待你。`;
    loggedIn=true;enter.hidden=false;
  }catch {
    introState.textContent='使用 FWERKOR 账号登录后，即可进入共享世界。';
    signin.hidden=false;
  }
}
if(previewParameters.has('offline')){
  introState.textContent='WASD 移动 · 鼠标环视 · 左键或 F 拆除';
  status.textContent='本地试玩';
}else void checkAuth();
function frame(t:number){
  const dt=Math.min(.05,(t-lastFrame)/1000);lastFrame=t;
  if(started){
    const m=input();
    const motion={x,y,z,vy,grounded,jumpHeld,interactHeld,lift};
    physics!.updateScenery([{x,z}]);
    physics!.move('local',motion,m,dt);
    ({x,y,z,vy,grounded,jumpHeld,interactHeld,lift}=motion);
    world.setView(x,y,z,yaw,pitch);
    const foot=y-EYE_HEIGHT;
    const inLift=haloLiftNearby(x,z,foot);
    const atDock=Math.hypot(x-27,z-32)<50;
    if(solo && broken.size && t>=restoreAt && clearToRestore([{x,z}]))applyDock([],[]);
    const target=atDock?physics!.dockTarget({x,y,z},yaw,pitch):-1;
    cross.classList.toggle('visible',atDock||world.hasInteractionTarget(x,y,z)||inLift);
    cross.classList.toggle('ready',target>=0 && t>=nextPulse);
    dock.frame(dt,world.camera);
    if(lift){
      const pct=Math.round(100*lift.elapsed/lift.duration);
      interactionHint.textContent='HALO 空中电梯运行中 · '+pct+'%';
      interactionHint.classList.add('visible');
    }else if(inLift){
      const next=haloNextFloor(foot);
      interactionHint.textContent='E · HALO EXCHANGE 空中电梯 → '+['一层大厅','二层回廊','云端观景厅'][next];
      interactionHint.classList.add('visible');
    }else if(target>=0){
      interactionHint.textContent='左键 / F　拆除　·　'+panels[target].name;
      interactionHint.classList.add('visible');
    }else if(Math.hypot(x-28,z+140)<45){
      interactionHint.textContent='HALO EXCHANGE · 正门位于南侧（面向港口）';
      interactionHint.classList.add('visible');
    }else interactionHint.classList.remove('visible');
    heading.textContent=`${['N','NE','E','SE','S','SW','W','NW'][Math.round((((-yaw%(2*Math.PI))+(2*Math.PI))%(2*Math.PI))/(Math.PI/4))%8]} ${String(Math.round(((-yaw%(2*Math.PI))+(2*Math.PI))%(2*Math.PI)*180/Math.PI)).padStart(3,'0')}°`;
    coords.textContent=String(Math.round(x))+' E · '+String(Math.round(z))+' N';
    const distance=Math.round(Math.hypot(x-28,z+140));
    let guide='';
    if(atDock && broken.size && broken.size<panels.length){
      let nearest=Infinity;
      panels.forEach((p,i)=>{
        if(broken.has(i))return;
        const dist=Math.hypot(p.x-x,p.z-z);
        if(dist>=nearest)return;
        nearest=dist;
        const turn=wrapAngle(Math.atan2(p.x-x,z-p.z)+yaw);
        guide='　'+(Math.abs(turn)<.3?'↑':turn>0?'→':'←')+' '+p.name+' '+Math.ceil(dist)+' m';
      });
    }
    destination.textContent=atDock
      ?'港湾拆除　'+broken.size+' / '+panels.length+(broken.size===panels.length?'　完成': guide||'　·　F 拆除支撑')
      :distance>25
      ?'首座开放建筑 · HALO EXCHANGE · '+distance+' m'
      :'HALO EXCHANGE · 可进入大厅 / 云端观景厅';
    sendInput(t);
  } else {
    // Public art-direction cameras never grant gameplay or server authority.
    const showcase=previewParameters.get('showcase');
    if(showcase==='dock'||!showcase){
      world.setView(21.5+Math.sin(t*.00012)*1.3,6.15,46,.20,.18);
    }else if(showcase==='halo-inside'){
      world.setView(28+Math.sin(t*.00012)*.45,HALO_LEVELS[0]+1.68,-125.8,
        Math.sin(t*.00012)*.06,-.075);
    }else if(showcase==='halo-sky'){
      world.setView(28,HALO_LEVELS[2]+1.68,-143,.32,-.06);
    }else if(showcase==='halo'){
      world.setView(28+Math.sin(t*.00008)*1.7,9.4,-107.0,
        Math.sin(t*.00007)*.06,-.12);
    }else{
      const orbit=t*.00010;
      const x0=Math.sin(orbit)*2.8,z0=-23+Math.cos(orbit)*3.5;
      const y0=groundHeight(x0,z0)+6.7;
      world.setView(x0,y0,z0,Math.sin(orbit*.8)*.10,-.12);
    }
    interactionHint.classList.remove('visible');
  }
  world.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
