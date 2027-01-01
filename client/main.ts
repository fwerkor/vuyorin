import {Cockpit} from './cockpit';
import {EngineSound} from './engine';
import {MotorPool} from './cars';
import {closestCar} from '../shared/drive';
import {Guide} from './guide';
import {HotelLift} from './halo-interior';
import {inside,atLanding,advanceCabin,cabinPose,idleCabin} from '../shared/elevator';
import {district,districts} from '../shared/atlas';
import './style.css';
import { GameWorld } from './world';
import { AvatarPreview } from './avatar-preview';
import { createAvatar, animateAvatar } from './avatar';
import {SITES} from '../shared/frontier';
import {recordFieldNote,trailheadDistance} from '../shared/field-notes';
import * as THREE from 'three';
import { SPAWN, wrapAngle, terrainHeight } from '../shared/world';
import { PhysicsRuntime, groundHeight, EYE_HEIGHT } from '../shared/physics';
import { HALO_LEVELS, haloFloorIndex } from '../shared/halo';
import { DEFAULT_APPEARANCE, HEAD_STYLES, BODY_STYLES, PACK_STYLES, safeAppearance, type Appearance } from '../shared/appearance';
import type { ClientInput, ServerMessage, PlayerState } from '../shared/protocol';
import { isMoving, shouldSendInput, welcomeSelf } from '../shared/movement-sync';
import {shouldRenderFrame} from './render-policy';
import {catchupSteps,SIMULATION_STEP,shouldHoldPrediction} from '../shared/fixed-step';
import {PredictionBuffer} from '../shared/prediction';
import {previewParameters} from './preview';
import {BOAT_ID,createBoat,canBoatFloat} from '../shared/watercraft';
import {ExplorerBoat} from './boat';
import {nearbyBoat} from '../shared/interactions';
import {canRest,lodge} from '../shared/shelter';
import {HELICOPTER_ID,createHelicopter,nearbyAircraft} from '../shared/aircraft';
import {HelicopterModel} from './helicopter';
import {MOTORCYCLE_ID,createMotorcycle,nearbyMotorcycle} from '../shared/motorcycle';
import {MotorcycleModel} from './motorcycle';
import {EXCAVATOR_ID,createExcavator,nearbyExcavator} from '../shared/excavator';
import {ExcavatorModel} from './excavator';
import {AIRPLANE_ID,createAirplane,nearbyAirplane} from '../shared/airplane';
import {AirplaneModel} from './airplane';
import {SHIP_ID,createShip,nearbyShip} from '../shared/ship';
import {ShipModel} from './ship';

const canvas=document.getElementById('world') as HTMLCanvasElement;
const world=new GameWorld(canvas);
const pool=new MotorPool(world.scene);
world.qualityChange=low=>pool.setQuality(low);pool.setQuality(world.lowQuality);
const cockpit=new Cockpit(world.scene);
cockpit.finish();
const boatModel=new ExplorerBoat(world.scene);
const helicopterModel=new HelicopterModel(world.scene);
const motorcycleModel=new MotorcycleModel(world.scene);
const excavatorModel=new ExcavatorModel(world.scene);
const airplaneModel=new AirplaneModel(world.scene);
const shipModel=new ShipModel(world.scene);
let shipState=createShip();
let shipYaw=0,shipPitch=0,shipCabin=false;
let airplaneState=createAirplane();
let airplaneYaw=0,airplanePitch=0;
let excavatorState=createExcavator();
let excavatorYaw=0,excavatorPitch=0;
let stoneState={x:0,y:0,z:0,visible:true};
let operateRequestId=0;
let motorcycleState=createMotorcycle();
let bikeYaw=0,bikePitch=0;
let helicopterState=createHelicopter();
let flightYaw=0,flightPitch=0;
if(import.meta.env.DEV)(window as unknown as {__boat:ExplorerBoat}).__boat=boatModel;
let boatState=createBoat();
let boatYaw=0,boatPitch=.28;
const motorSound=new EngineSound();
let driving:number|undefined;
let thirdPerson=false;
let localAvatar:ReturnType<typeof createAvatar>|null=null;
const self=new THREE.Vector3(),cameraTarget=new THREE.Vector3(),cameraOffset=new THREE.Vector3();
const viewOrientation=new THREE.Quaternion(),viewTilt=new THREE.Quaternion(),viewEye=new THREE.Vector3(),viewPosition=new THREE.Vector3(),viewEuler=new THREE.Euler(0,0,0,'YXZ');
const vehicleOrientation=new THREE.Quaternion();
let discoveryTimer:ReturnType<typeof setTimeout>|undefined;
let cameraDistance=4.8;
const cameraRay=new THREE.Raycaster();
const discovered=new Set<string>();
try{for(const id of JSON.parse(localStorage.getItem('vuyorin:discoveries')||'[]'))discovered.add(id);}catch{/* local progress is optional */}
function discover(){
  for(const s of SITES){
    if(discovered.has(s.id)||Math.hypot(x-s.x,z-s.z)>s.radius*1.5)continue;
    discovered.add(s.id);
    const panel=document.getElementById('discovery')!;
    panel.querySelector('b')!.textContent=s.name;panel.querySelector('span')!.textContent=s.subtitle;
    panel.classList.add('visible');
    clearTimeout(discoveryTimer);discoveryTimer=setTimeout(()=>panel.classList.remove('visible'),5600);
    try{localStorage.setItem('vuyorin:discoveries',JSON.stringify([...discovered]));}catch{/* private browsing */}
  }
}
let pendingVehicle=false;
let vehicleRequestId=0;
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
let yaw=0, pitch=.27, x=SPAWN.x, z=SPAWN.z, y=groundHeight(x,z)+1.7, vy=0, grounded=true, jumpHeld=false, interactHeld=false;
const guide=new Guide();
const elevator=new HotelLift(world.scene);
const floorNames=['大堂 G','回廊 02','海景酒廊 18'];
let lastFrame=performance.now(), lastInput=0, lastSent:ClientInput|null=null, stopSeq=0;
let simulationAccumulator=0;
const prediction=new PredictionBuffer();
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
    lastSent=null;stopSeq=0;prediction.clear();
    connection.send(JSON.stringify({type:'appearance',appearance}));
    status.textContent='已连接 · 世界在线';status.classList.add('live');
    sendInput(performance.now(),true);
    showToast('广场靠海一侧有车，靠近按 F 驾驶');
  });
  connection.addEventListener('message',(evt)=>{
    if(socket!==connection)return;
    let msg:ServerMessage;try{msg=JSON.parse(evt.data);}catch{return;}
    if(msg.type==='welcome'){
      boatState=msg.boat;helicopterState=msg.helicopter;motorcycleState=msg.motorcycle;excavatorState=msg.excavator;airplaneState=msg.airplane;shipState=msg.ship;stoneState=msg.stone;
      const self=welcomeSelf(msg);
      if(!self){connection.close();return;}
      selfId=msg.id;
      ({x,y,z}=self);
      vy=0;grounded=true;jumpHeld=false;interactHeld=false;
      physics!.setActorPosition('local',self);
      world.syncPlayers(msg.players.filter(p=>p.car===undefined),selfId);
      physics?.syncRemoteActors(msg.players.filter(p=>p.id!==selfId&&p.car===undefined));
    }
    else if(msg.type==='vehicleResult'){
      if(msg.requestId!==vehicleRequestId)return;
      pendingVehicle=false;
      if(!msg.accepted){showToast(msg.message??'载具操作未完成');return;}
      driving=msg.car;
    }
    else if(msg.type==='operateResult'){
      if(msg.requestId===operateRequestId&&msg.message)showToast(msg.message);
    }
    else if(msg.type==='error'){
      showToast(msg.message);
      if(pendingVehicle){pendingVehicle=false;}
    }
    else if(msg.type==='correction'){
      x=msg.x;y=msg.y;z=msg.z;vy=0;grounded=true;jumpHeld=false;
      physics?.setActorPosition('local',{x,y,z});
      prediction.clear();lastSent=null;showToast('位置已由共享世界校正');
    }
    else if(msg.type==='snapshot') {
      physics!.cabin=msg.cabin;
      pool.receive(msg.cars);
      boatState=msg.boat;helicopterState=msg.helicopter;motorcycleState=msg.motorcycle;excavatorState=msg.excavator;airplaneState=msg.airplane;shipState=msg.ship;stoneState=msg.stone;
      if(driving===BOAT_ID&&boatState.driver===selfId){
        x=boatState.x;y=boatState.y+1.7;z=boatState.z;
      }
      for(const car of msg.cars)physics!.placeCar(car);
      online.textContent=String(msg.online);
      const self=msg.players.find(p=>p.id===selfId);
      if(self&&self.car!==driving){
        driving=self.car;lastSent=null;simulationAccumulator=0;
        ({x,y,z,yaw}=self);vy=0;pitch=.11;grounded=true;
        if(driving===undefined)physics!.setActorPosition('local',self);else physics!.removeActor('local');
      }
      if(self&&driving===undefined){
        prediction.acknowledge(msg.ack);
        // The browser owns ordinary pedestrian prediction. Snapshots are for
        // other players, not a second simulation that rewinds local motion.
      }
      world.syncPlayers(msg.players.filter(p=>p.car===undefined),selfId);
      physics?.syncRemoteActors(msg.players.filter(p=>p.id!==selfId&&p.car===undefined));
    }
  });
  connection.addEventListener('close',event=>{
    if(socket!==connection)return;
    driving=undefined;motorSound.update(undefined,0);socket=null;lastSent=null;selfId='';world.syncPlayers([],selfId);physics?.syncRemoteActors([]);
    online.textContent='0';status.classList.remove('live');
    if(event.code===4009){
      if(guide.visible)guide.toggle();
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
    yaw:wrapAngle(yaw), sprint:held.has('ShiftLeft')||held.has('ShiftRight'),jump:held.has('Space'),interact:held.has('KeyE')};
}
function sendInput(now:number,urgent=false):void {
  if(socket?.readyState!==WebSocket.OPEN)return;
  const m=input();
  if(!shouldSendInput(m,lastSent,now-lastInput,urgent,driving!==undefined))return;
  const packet:ClientInput={...m,seq:++seq};
  if(driving===undefined&&!pendingVehicle)packet.pose={x,y,z,vy,grounded};
  socket.send(JSON.stringify(packet));
  if(!isMoving(packet) && (!lastSent || isMoving(lastSent)))stopSeq=packet.seq;
  lastSent=packet;
  prediction.push(packet);
  lastInput=now;
}
async function start(){
  if(!loggedIn)return;
  if(started)return;
  enter.disabled=true;
  introState.textContent='正在连接共享物理世界...';
  try {
    physics=await Promise.race([
      physicsLoading??=PhysicsRuntime.create(),
      new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('physics_init_timeout')),12000))
    ]);
    localAvatar=createAvatar(appearance);localAvatar.visible=false;world.scene.add(localAvatar);
    physics.setActorPosition('local',{x,y,z});
  } catch(error) {
    physicsLoading=null;
    console.error('Physics init failed',error);
    introState.textContent='物理引擎启动失败，请刷新重试。';
    showToast('物理引擎初始化失败，请刷新');enter.disabled=false;return;
  }
  enter.disabled=false;
  started=true;intro.classList.add('hidden');hint.classList.add('visible');
  world.enterWorld();lastRender=0;
  connect();canvas.requestPointerLock?.();
}
enter.addEventListener('click',start);
const qualityButton=document.getElementById('quality') as HTMLButtonElement;
const qualities=['auto','low','balanced','high'];
let qualityIndex=0;
qualityButton.addEventListener('click',()=>{
  qualityIndex=(qualityIndex+1)%qualities.length;
  world.setQuality(qualities[qualityIndex]);pool.setQuality(world.lowQuality);
  qualityButton.textContent=['AUTO · 画质','LOW · 流畅','MID · 均衡','HIGH · 精细'][qualityIndex];
  showToast(['自动效果分级','保持原生分辨率 · 简化阴影与植被','均衡细节与绘制距离','完整阴影与植被'][qualityIndex]);
});
canvas.addEventListener('click',()=>{if(started&&document.pointerLockElement!==canvas)canvas.requestPointerLock?.();});
let firstMotion=true;
document.addEventListener('pointerlockchange',()=>{firstMotion=true;if(!started)return;if(document.pointerLockElement!==canvas){hint.textContent='点击画面恢复视角 · ESC 释放鼠标 · M 地图';}else hint.textContent='W A S D 移动 · 鼠标环视 · SHIFT 奔跑 · V 视角 · F 驾驶 · 空格跳跃 · M 地图';});
document.addEventListener('mousemove',(e)=>{if(document.pointerLockElement!==canvas)return;
  if(guide.visible)return;
  if(firstMotion){firstMotion=false;if(Math.hypot(e.movementX,e.movementY)>75)return;}
  if(driving===BOAT_ID){boatYaw=wrapAngle(boatYaw-e.movementX*.0024);boatPitch=clamp(boatPitch-e.movementY*.0023,-.8,.6);return;}
  if(driving===SHIP_ID){shipYaw=wrapAngle(shipYaw-e.movementX*.0024);shipPitch=clamp(shipPitch-e.movementY*.0023,-.65,.6);return;}
  if(driving===AIRPLANE_ID){airplaneYaw=wrapAngle(airplaneYaw-e.movementX*.0024);airplanePitch=clamp(airplanePitch-e.movementY*.0023,-.8,.7);return;}
  if(driving===EXCAVATOR_ID){excavatorYaw=wrapAngle(excavatorYaw-e.movementX*.0024);excavatorPitch=clamp(excavatorPitch-e.movementY*.0023,-.65,.6);return;}
  if(driving===MOTORCYCLE_ID){bikeYaw=wrapAngle(bikeYaw-e.movementX*.0024);bikePitch=clamp(bikePitch-e.movementY*.0023,-.65,.6);return;}
  if(driving===HELICOPTER_ID){flightYaw=wrapAngle(flightYaw-e.movementX*.0024);flightPitch=clamp(flightPitch-e.movementY*.0023,-.8,.8);return;}
  if(driving!==undefined){cockpit.look(e.movementX,e.movementY);return;}
  yaw=wrapAngle(yaw-e.movementX*.0024); pitch=clamp(pitch-e.movementY*.0023,-1.45,1.45);
});
document.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(started&&!e.repeat&&e.code==='KeyM'){releaseAllInputs();guide.toggle();return;}
  if(guide.visible){if(!e.repeat)guide.key(e.code);return;}
  if(started&&!e.repeat&&e.code==='KeyE'&&(trailheadDistance(x,z)<7||canRest(x,z))){
    const note=recordFieldNote({x,z},[...discovered]);
    showToast((canRest(x,z)?'已在木床旁休憩，探索日志已记录':'探索日志已记录')+' · '+note.region+'· '+Math.round(x)+' E / '+Math.round(z)+' N');
    return;
  }
  if(started&&!e.repeat&&e.code==='KeyC'&&driving===SHIP_ID){shipCabin=!shipCabin;showToast(shipCabin?'舰桥内部·导航台':'甲板·全舰视角');}
  if(started&&!e.repeat&&e.code==='KeyV'&&(driving===undefined||driving===BOAT_ID||driving===HELICOPTER_ID||driving===MOTORCYCLE_ID||driving===EXCAVATOR_ID||driving===AIRPLANE_ID||driving===SHIP_ID)){
    thirdPerson=!thirdPerson;if(localAvatar)localAvatar.visible=thirdPerson&&driving===undefined;
    showToast(driving===BOAT_ID?(thirdPerson?'船外跟随 · 全艇与浪迹':'驾驶舱 · 舵轮与船头'):(thirdPerson?'第三人称 · 人物与动作':'第一人称 · 沉浸探索'));
  }
  if(started && !e.repeat && socket?.readyState===WebSocket.OPEN){
    if(e.code==='KeyF'){
      motorSound.unlock();
      if(!pendingVehicle){
        pendingVehicle=true;
        const boat=driving===BOAT_ID||Boolean(boatState&&nearbyBoat({x,y,z},boatState));
        const shipDistance=Math.hypot(x-shipState.x,z-shipState.z),boatDistance=Math.hypot(x-boatState.x,z-boatState.z);
        const nearbyShipTarget=nearbyShip({x,y,z} as PlayerState,shipState);
        const boatSelected=driving===BOAT_ID||(!nearbyShipTarget&&Boolean(boatState&&nearbyBoat({x,y,z},boatState)))||(nearbyShipTarget&&boatDistance<shipDistance);
        const kind=driving===SHIP_ID||(nearbyShipTarget&&shipDistance<=boatDistance)?'ship':driving===AIRPLANE_ID||nearbyAirplane({x,y,z} as PlayerState,airplaneState)?'airplane':driving===EXCAVATOR_ID||nearbyExcavator({x,y,z} as PlayerState,excavatorState)?'excavator':driving===MOTORCYCLE_ID||nearbyMotorcycle({x,y,z} as PlayerState,motorcycleState)?'motorcycle':driving===HELICOPTER_ID||nearbyAircraft({x,y,z} as PlayerState,helicopterState)?'helicopter':boatSelected?'boat':'car';
        socket.send(JSON.stringify({type:'vehicle',requestId:++vehicleRequestId,kind,boat}));
      }
      return;
    }
    if(e.code==='KeyQ'&&driving===EXCAVATOR_ID){
      socket.send(JSON.stringify({type:'operate',requestId:++operateRequestId}));return;
    }
    const feet=y-EYE_HEIGHT;
    const floor=inside(x,z)?['Digit1','Digit2','Digit3'].indexOf(e.code):
      e.code==='KeyE'&&atLanding(x,z,feet)?haloFloorIndex(feet):-1;
    if(floor>=0)socket!.send(JSON.stringify({type:'floor',floor}));
  }
  const added=!held.has(e.code);
  held.add(e.code);
  if(added)sendInput(performance.now(),true);
});
document.addEventListener('keyup',e=>{held.delete(e.code);sendInput(performance.now(),true);});
function releaseAllInputs(){held.clear();sendInput(performance.now(),true);}
window.addEventListener('blur',()=>{releaseAllInputs();motorSound.update(undefined,0);});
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
    introState.textContent='使用 FWERKOR 账号登录，进入所有玩家共享的在线世界。';
    signin.hidden=false;
  }
}
void checkAuth();
if(import.meta.env.DEV){
  (window as unknown as {__game:object}).__game={
    state:()=>({started,thirdPerson,driving,x,y,z,heading:heading.textContent,discovered:[...discovered],stats:world.stats(),boat:boatState,helicopter:helicopterState,motorcycle:motorcycleState,excavator:excavatorState,airplane:airplaneState,ship:shipState,stone:stoneState,
      cars:pool.cars.map(c=>({id:c.id,x:c.x,y:c.y,z:c.z,speed:c.speed,driver:c.driver}))}),
    pause:()=>{renderPaused=true;},resume:()=>{renderPaused=false;lastRender=0;lastMenuDraw=0;}
  };
}
let renderPaused=false;
let lastRender=0;
let lastMenuDraw=0;
function frame(t:number){
  const elapsed=Math.max(0,(t-lastFrame)/1000);
  const dt=Math.min(.05,elapsed);
    const demo=!started&&['cockpit','footwell','backseat','grade'].includes(previewParameters.get('showcase')??'');
  const seat=demo?pool.cars.length-2:driving===BOAT_ID||driving===HELICOPTER_ID||driving===MOTORCYCLE_ID||driving===EXCAVATOR_ID||driving===AIRPLANE_ID||driving===SHIP_ID?undefined:driving;
  const drivingBoat=driving===BOAT_ID;
  pool.update(dt,world.camera.position.x,world.camera.position.z,seat);
  if(seat===undefined||drivingBoat)cockpit.hide();
  motorSound.update(driving===undefined||driving===BOAT_ID||driving===HELICOPTER_ID||driving===MOTORCYCLE_ID||driving===EXCAVATOR_ID||driving===AIRPLANE_ID||driving===SHIP_ID||document.hidden?undefined:pool.cars[driving],input().forward);
  if(started){
    const m=input();
    const tickCount=catchupSteps(elapsed,simulationAccumulator);
    simulationAccumulator=tickCount.accumulator;
    lastFrame=t;
    const dt=SIMULATION_STEP;
    // One packet per presentation callback, even when several physics steps
    // catch up. The server advances from the latest controls at 20 Hz.
    if(tickCount.steps>0)sendInput(performance.now(),true);
    world.prepare(t);
    const motion={x,y,z,vy,grounded,jumpHeld,interactHeld};
    physics!.updateScenery([{x,z}]);
    advanceCabin(physics!.cabin,dt);
    hint.classList.toggle('visible',driving===undefined);
    if(driving===SHIP_ID){
      const orientation=viewOrientation.fromArray(shipState.q).multiply(viewTilt.setFromEuler(viewEuler.set(shipPitch-.08,shipYaw,0,'YXZ')));
      const eye=viewEye.set(shipCabin?0:4.5,shipCabin?4.8:6.0,shipCabin?-.05:12).applyQuaternion(vehicleOrientation.fromArray(shipState.q)).add(viewPosition.set(shipState.x,shipState.y,shipState.z));
      world.setView(eye.x,eye.y,eye.z,shipState.yaw+shipYaw,shipPitch);world.camera.quaternion.copy(orientation);
      x=shipState.x;y=shipState.y+1.7;z=shipState.z;
      interactionHint.textContent='镜湖探索舰　'+Math.round(Math.abs(shipState.speed)*3.6)+' km/h　W/S推进　A/D舵　空格系泊　C舰桥/甲板　F码头下船';
      interactionHint.classList.add('visible');cross.classList.remove('visible');
    }else if(driving===AIRPLANE_ID){
      const orientation=viewOrientation.fromArray(airplaneState.q).multiply(viewTilt.setFromEuler(viewEuler.set(airplanePitch-.08,airplaneYaw,0,'YXZ')));
      const eye=viewEye.set(thirdPerson?0:1.5,thirdPerson?2.7:4.8,thirdPerson?1.5:9.5).applyQuaternion(vehicleOrientation.fromArray(airplaneState.q)).add(viewPosition.set(airplaneState.x,airplaneState.y,airplaneState.z));
      world.setView(eye.x,eye.y,eye.z,airplaneState.yaw+airplaneYaw,airplanePitch);world.camera.quaternion.copy(orientation);
      x=airplaneState.x;y=airplaneState.y+1.7;z=airplaneState.z;
      interactionHint.textContent='草鹰固定翼　'+Math.round(Math.abs(airplaneState.speed)*3.6)+' km/h　高度 '+Math.max(0,Math.round(airplaneState.y-groundHeight(airplaneState.x,airplaneState.z)))+' m　W/S滑跑加速/减速　A/D转向　E下降　F停稳后下机';
      interactionHint.classList.add('visible');cross.classList.remove('visible');
    }else if(driving===EXCAVATOR_ID){
      const orientation=viewOrientation.fromArray(excavatorState.q).multiply(viewTilt.setFromEuler(viewEuler.set(excavatorPitch-.12,excavatorYaw,0,'YXZ')));
      const eye=viewEye.set(thirdPerson?-.4:-5.4,thirdPerson?3.5:5.8,thirdPerson?1.7:8.5).applyQuaternion(vehicleOrientation.fromArray(excavatorState.q)).add(viewPosition.set(excavatorState.x,excavatorState.y,excavatorState.z));
      world.setView(eye.x,eye.y,eye.z,excavatorState.yaw+excavatorYaw,excavatorPitch);world.camera.quaternion.copy(orientation);
      x=excavatorState.x;y=excavatorState.y+1.7;z=excavatorState.z;
      interactionHint.textContent='山脉挖掆机　'+Math.round(Math.abs(excavatorState.speed)*3.6)+' km/h　W/S山地驱动　E降臂　Q铲装/卸料　'+(excavatorState.loaded?'已装载石料':'空斗')+'　F停稳后下车';
      interactionHint.classList.add('visible');cross.classList.remove('visible');
    }else if(driving===MOTORCYCLE_ID){
      const orientation=viewOrientation.fromArray(motorcycleState.q).multiply(viewTilt.setFromEuler(viewEuler.set(bikePitch-.12,bikeYaw,0,'YXZ')));
      const eye=viewEye.set(thirdPerson?0:.35,thirdPerson?2.65:1.85,thirdPerson?2.5:4.0).applyQuaternion(vehicleOrientation.fromArray(motorcycleState.q)).add(viewPosition.set(motorcycleState.x,motorcycleState.y,motorcycleState.z));
      world.setView(eye.x,eye.y,eye.z,motorcycleState.yaw+bikeYaw,bikePitch);world.camera.quaternion.copy(orientation);
      x=motorcycleState.x;y=motorcycleState.y+1.7;z=motorcycleState.z;
      interactionHint.textContent='径跡者摩托　'+Math.round(Math.abs(motorcycleState.speed)*3.6)+' km/h　W/S加速/制动　A/D转向　空格制动　F停稳后下车';
      interactionHint.classList.add('visible');cross.classList.remove('visible');
    }else if(driving===HELICOPTER_ID){
      const orientation=viewOrientation.fromArray(helicopterState.q).multiply(viewTilt.setFromEuler(viewEuler.set(flightPitch-.12,flightYaw,0,'YXZ')));
      const eye=viewEye.set(thirdPerson?.6:0,thirdPerson?2.5:6.8,thirdPerson?1.4:11.5).applyQuaternion(vehicleOrientation.fromArray(helicopterState.q)).add(viewPosition.set(helicopterState.x,helicopterState.y,helicopterState.z));
      world.setView(eye.x,eye.y,eye.z,helicopterState.yaw+flightYaw,flightPitch);world.camera.quaternion.copy(orientation);
      x=helicopterState.x;y=helicopterState.y+1.7;z=helicopterState.z;
      interactionHint.textContent='同索直升机　高度 '+Math.round(helicopterState.y-groundHeight(helicopterState.x,helicopterState.z))+' m　空格上升　E下降　W/S前进/后退　A/D旋转　F着陆后下机';
      interactionHint.classList.add('visible');cross.classList.remove('visible');
    }else if(drivingBoat){
      const orientation=viewOrientation.fromArray(boatState.q).multiply(viewTilt.setFromEuler(viewEuler.set(boatPitch-.10,boatYaw,0,'YXZ')));
      const localEye=thirdPerson?new THREE.Vector3(-.32,2.38,-.48):new THREE.Vector3(.75,3.4,4.8);
      const eye=localEye.applyQuaternion(vehicleOrientation.fromArray(boatState.q)).add(viewPosition.set(boatState.x,boatState.y,boatState.z));
      world.setView(eye.x,eye.y,eye.z,boatState.yaw+boatYaw,thirdPerson?-.16:boatPitch);
      if(thirdPerson){cameraTarget.set(boatState.x,boatState.y+.5,boatState.z);world.camera.lookAt(cameraTarget);}
      else world.camera.quaternion.copy(orientation);
      x=boatState.x;y=boatState.y+1.7;z=boatState.z;
      interactionHint.textContent='探湖号　'+Math.round(Math.abs(boatState.speed)*3.6)+' km/h　W/S 推进/减速　A/D 舵　空格系泊　F 靠岸下船';
      interactionHint.classList.add('visible');cross.classList.remove('visible');
    }else if(driving!==undefined){
      const car=pool.cars[driving];
      const eye=cockpit.set(car,dt);
      x=car.x;z=car.z;y=eye.y;yaw=eye.yaw;
      world.setView(eye.x,eye.y,eye.z,eye.yaw,eye.pitch);
      world.camera.quaternion.copy(eye.orientation);
      interactionHint.textContent=(car.speed<-.05?'R  ':'D'+(car.gear+1)+'  ')+Math.round(Math.abs(car.speed)*3.6)+' km/h　 鼠标环视　 W/S 油门与制动　 A/D 转向　 空格手刹　 F 下车';
      interactionHint.classList.add('visible');
      cross.classList.remove('visible');
    }else{
      if(driving===undefined&&!shouldHoldPrediction(pendingVehicle)){
        for(let tick=0;tick<tickCount.steps;tick++)physics!.move('local',motion,m,dt);
      }
      ({x,y,z,vy,grounded,jumpHeld,interactHeld}=motion);
      if(thirdPerson&&driving===undefined){
        self.set(x,y-.26,z);
        cameraOffset.set(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
        cameraRay.set(self,cameraOffset);cameraRay.far=5.4;
        cameraDistance=world.cameraClearance(self,cameraOffset,4.8);
        cameraOffset.multiplyScalar(cameraDistance);
        const desired=self.clone().add(cameraOffset);
        const floor=groundHeight(desired.x,desired.z)+.28;
        desired.y=Math.max(desired.y,floor);
        world.setView(desired.x,desired.y,desired.z,yaw,pitch);
        cameraTarget.set(x,y-.05,z);world.camera.lookAt(cameraTarget);
        if(localAvatar){
          localAvatar.visible=true;localAvatar.position.set(x,y-EYE_HEIGHT,z);localAvatar.rotation.y=yaw;
          animateAvatar(localAvatar,dt,Math.hypot(m.forward,m.strafe)*(m.sprint?9.5:5.4));
        }
      }else{
        if(localAvatar)localAvatar.visible=false;
        world.setView(x,y,z,yaw,pitch);
      }
      const foot=y-EYE_HEIGHT;
      const c=physics!.cabin;
      const inLift=inside(x,z),landing=atLanding(x,z,foot);
      cross.classList.toggle('visible',world.hasInteractionTarget(x,y,z)||inLift||landing);
      if(nearbyShip({x,y,z} as PlayerState,shipState)&&Math.hypot(x-shipState.x,z-shipState.z)<=Math.hypot(x-boatState.x,z-boatState.z)){
        interactionHint.textContent=shipState.driver?'镜湖探索舰正在由其他玩家驾驶':'F　登上镜湖探索舰';interactionHint.classList.add('visible');
      }else if(nearbyAirplane({x,y,z} as PlayerState,airplaneState)){
        interactionHint.textContent=airplaneState.driver?'固定翼正在由其他玩家驾驶':'F　登上草鹰固定翼';interactionHint.classList.add('visible');
      }else if(nearbyExcavator({x,y,z} as PlayerState,excavatorState)){
        interactionHint.textContent=excavatorState.driver?'挖掆机正在由其他玩家操作':'F　进入山脉挖掆机驾驶室';interactionHint.classList.add('visible');
      }else if(nearbyMotorcycle({x,y,z} as PlayerState,motorcycleState)){
        interactionHint.textContent=motorcycleState.driver?'摩托正在由其他玩家驾驶':'F　骑上径跡者摩托';interactionHint.classList.add('visible');
      }else if(nearbyAircraft({x,y,z} as PlayerState,helicopterState)){
        interactionHint.textContent=helicopterState.driver?'直升机正在由其他玩家驾驶':'F　登上同索直升机';interactionHint.classList.add('visible');
      }else if(boatState&&nearbyBoat({x,y,z},boatState)){
        interactionHint.textContent=boatState.driver?'探湖号当前由其他玩家驾驶':'F　登上探湖号小艇';interactionHint.classList.add('visible');
      }else if(closestCar(pool.cars,{x,y,z})){
        interactionHint.textContent='F　上车驾驶';interactionHint.classList.add('visible');
      }else if(canRest(x,z)){
        interactionHint.textContent='E　木床旁休憩并记录旅程';interactionHint.classList.add('visible');
      }else if(trailheadDistance(x,z)<7){
        interactionHint.textContent='E　在探索日志中记录此地';interactionHint.classList.add('visible');
      }else if(landing||inLift){
        const pose=cabinPose(c);
        interactionHint.textContent=c.duration
          ?(pose.door>0?(c.elapsed<1.2?'正在关门':'正在开门'):(c.to>c.from?'上行':'下行'))+' · '+floorNames[c.to]
          :inLift?'选层　1 大堂　2 回廊　3 海景酒廊':haloFloorIndex(foot)===c.from?'请走入轿厢':'E 呼叫电梯';
        interactionHint.classList.add('visible');
      }else if(Math.hypot(x-28,z+140)<45 && foot<6){
        interactionHint.textContent='奥瑞利亚酒店 · 南门进入，电梯在大堂右后方';
        interactionHint.classList.add('visible');
      }else interactionHint.classList.remove('visible');
    }
    heading.textContent=`${['N','NE','E','SE','S','SW','W','NW'][Math.round((((-yaw%(2*Math.PI))+(2*Math.PI))%(2*Math.PI))/(Math.PI/4))%8]} ${String(Math.round(((-yaw%(2*Math.PI))+(2*Math.PI))%(2*Math.PI)*180/Math.PI)).padStart(3,'0')}°`;
    coords.textContent=String(Math.round(x))+' E · '+String(Math.round(z))+' N';

    let localRegion=canRest(x,z)?'听松驿站 · 木屋客房':districts[district(x,z)].name;
    if(!canRest(x,z)&&z< -1900){
      let nearest=SITES[0],distance=Infinity;
      for(const site of SITES){const d=(x-site.x)**2+(z-site.z)**2;if(d<distance){distance=d;nearest=site;}}
      localRegion=nearest.name;
    }
    destination.textContent=localRegion+'　·　'+guide.update(x,z,yaw,t)+'　 M 地图';
    discover();
  } else {
    // Public art-direction cameras never grant gameplay or server authority.
    const showcase=previewParameters.get('showcase');
    const views:Record<string,[number,number,number,number,number]>={
      motor:[31,5.04,-56,-.79,-.1],avenue:[28,5.32,-67,0,.27],cotta:[524,5.4,-733,.68,.24],
      west:[-377.5,5.43,-558.5,.34,.28],station:[262,5.35,-724,1.48,.2],north:[-305,5.4,-1099,-.68,.19],
      port:[-90,25,-29,-.84,.16],junction:[-217,7,-383,.34,.13],coast:[563,16,89,-.66,.16],
      beach:[-459,7,44,2.28,.04],park:[421,6,-274,.12,.05],skyline:[130,178,-309,.99,-.255],ridge:[70,75,-1700,3.1,-.17],
      bay:[-180,60,107,-.82,-.18],lift:[38,5.26,-141,0,0],boat:[-2035,65.5,-2362,.94,-.16]
    };
    const siteViews:Record<string,[number,number,number,number,number]>={
      whisper:[-465,132,-2367,.31,-.14],lodge:[lodge.x+7,terrainHeight(lodge.x,lodge.z)+2.5,lodge.z+5,0,.10],mirror:[-2080,77,-1960,0,-.10],wetland:[-3070,58,-1745,0,-.20],
      canyon:[2150,183,-2880,0,-.18],watch:[2632,281,-4145,-.1,-.15],summit:[470,465,-5560,0,-.16],
      lake:[-1490,230,-1810,.70,-.18],frontier:[-180,380,-2130,.42,-.24],avatar:[0,0,0,0,0]
    };
    const scenicTargets:Record<string,[number,number,number]>=Object.fromEntries(SITES.map(s=>[s.id,[s.x,terrainHeight(s.x,s.z)+5,s.z]]));
    scenicTargets.mirror=[-2080,terrainHeight(-2080,-2130)+5,-2130];
    scenicTargets.lake=[-1840,58,-2560];
    for(const [name,view] of Object.entries(siteViews)){
      const target=scenicTargets[name];
      if(target){view[1]=terrainHeight(view[0],view[2])+14;
        view[3]=Math.atan2(view[0]-target[0],view[2]-target[2]);
        view[4]=Math.atan2(target[1]-view[1],Math.hypot(view[0]-target[0],view[2]-target[2]));}
      views[name]=view;
    }
    if(showcase==='avatar'){
      if(!localAvatar){localAvatar=createAvatar(appearance);world.scene.add(localAvatar);}
      localAvatar.visible=true;localAvatar.position.set(28,groundHeight(28,-48),-48);localAvatar.rotation.y=Math.PI;
      animateAvatar(localAvatar,dt,3.5);
      world.setView(29.8,6.55,-42.8,-2.78,.04);
      world.camera.lookAt(28,6.1,-48);
    }else if(demo){
      const slope=showcase==='grade';
      const yaw=slope?-.56:Math.PI/2;
      const pitch=slope?Math.atan(.17):0;
      const sy=Math.sin(yaw/2),cy=Math.cos(yaw/2),sp=Math.sin(pitch/2),cp=Math.cos(pitch/2);
      cockpit.hide();
      if(showcase==='footwell')cockpit.look(-140,342);
      if(showcase==='backseat')cockpit.look(-915,136);
      const eye=cockpit.set({...pool.cars[seat!],x:slope?16.3:28,y:slope?8.68:3.58,z:slope?-1330:-49,yaw,q:[cy*sp,sy*cp,-sy*sp,cy*cp]},dt);
      world.setView(eye.x,eye.y,eye.z,eye.yaw,eye.pitch);
      world.camera.quaternion.copy(eye.orientation);
    }else if(showcase&&views[showcase])world.setView(...views[showcase]);
    else if(showcase==='halo-inside'){
      world.setView(28+Math.sin(t*.00012)*.45,HALO_LEVELS[0]+1.68,-125.8,
        Math.sin(t*.00012)*.06,-.075);
    }else if(showcase==='halo-sky'){
      world.setView(28,HALO_LEVELS[2]+1.68,-134,3.12,-.13);
    }else if(showcase==='halo'){
      world.setView(28+Math.sin(t*.00008)*1.7,8,-58,
        Math.sin(t*.00007)*.06,.34);
    }else{
      world.setView(SPAWN.x,groundHeight(SPAWN.x,SPAWN.z)+EYE_HEIGHT,SPAWN.z,0,.27);
    }
    interactionHint.classList.remove('visible');
  }
  elevator.update(physics?.cabin??idleCabin(),world.camera.position.x,world.camera.position.z);
  boatModel.update(boatState,t);helicopterModel.update(helicopterState);motorcycleModel.update(motorcycleState);excavatorModel.update(excavatorState,stoneState);airplaneModel.update(airplaneState);shipModel.update(shipState);
  const mode=document.hidden?'hidden':guide.visible?'map':started?'play':'menu';
  const previewPending=mode==='menu'&&lastMenuDraw===0&&world.previewReady;
  if(mode==='menu'&&!lastMenuDraw){
    world.prepare(t);
    if(world.loadFailed){introState.textContent='部分地形加载失败，进入在线世界后会自动重试。';}
    else if(!world.previewReady&&!started)introState.textContent='正在准备附近的在线世界';
  }
  if(!renderPaused&&shouldRenderFrame(mode,lastRender,t,world.slowDevice,previewPending)){
    if(driving!==undefined&&driving!==BOAT_ID&&driving!==HELICOPTER_ID&&driving!==MOTORCYCLE_ID&&driving!==EXCAVATOR_ID&&driving!==AIRPLANE_ID&&driving!==SHIP_ID)cockpit.mirror(world.renderer,world.scene,t);
    world.render(dt);lastRender=t;if(mode==='menu')lastMenuDraw=t;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
