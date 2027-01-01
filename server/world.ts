import {Garage} from '../shared/drive.js';
import {advanceCabin,requestCabin} from '../shared/elevator.js';
import WebSocket, { WebSocketServer } from 'ws';
import type { Server as HTTPServer, IncomingMessage } from 'node:http';
import { randomUUID } from 'node:crypto';
import { SPAWN, wrapAngle } from '../shared/world.js';
import {plausiblePlayerPose} from '../shared/player-report.js';
import { PhysicsRuntime, EYE_HEIGHT, groundHeight } from '../shared/physics.js';
import { DEFAULT_APPEARANCE, validAppearance } from '../shared/appearance.js';
import type { ClientInput, ClientMessage, PlayerState, ServerMessage } from '../shared/protocol.js';
import { userFromRequest, type User } from './auth.js';

import { DRIVER_TIMEOUT_MS } from '../shared/movement-sync.js';
import {BoatWorld,BOAT_ID} from '../shared/watercraft.js';
import {HelicopterWorld,HELICOPTER_ID} from '../shared/aircraft.js';
import {MotorcycleWorld,MOTORCYCLE_ID} from '../shared/motorcycle.js';
import {ExcavatorWorld,EXCAVATOR_ID} from '../shared/excavator.js';
import {AirplaneWorld,AIRPLANE_ID} from '../shared/airplane.js';
import {ShipWorld,SHIP_ID} from '../shared/ship.js';

interface Actor { lastInputAt:number; socket: WebSocket; user: User; state: PlayerState; input: ClientInput; lastSeq: number; vy: number; grounded: boolean; jumpHeld: boolean; interactHeld:boolean; clientDriven:boolean; lastPoseAt:number; }
const actors = new Map<string, Actor>();
const DEFAULT_INPUT: ClientInput = { type: 'input', seq: 0, forward: 0, strafe: 0, yaw: 0, sprint: false, jump: false, interact:false };
const TICK_MS = 50;
const MAX_VISIBLE_DISTANCE_SQ = 280 * 280;
export function validInput(v: unknown): v is ClientInput {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  return m.type === 'input' && Number.isSafeInteger(m.seq) && Number(m.seq) >= 0 &&
    typeof m.forward === 'number' && Number.isFinite(m.forward) && Math.abs(m.forward) <= 1 &&
    typeof m.strafe === 'number' && Number.isFinite(m.strafe) && Math.abs(m.strafe) <= 1 &&
    typeof m.yaw === 'number' && Number.isFinite(m.yaw) && Math.abs(m.yaw) <= Math.PI * 4 &&
    typeof m.sprint === 'boolean' && typeof m.jump === 'boolean' &&
    (m.interact === undefined || typeof m.interact === 'boolean');
}
const send = (ws: WebSocket, msg: ServerMessage) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
};
function integrate(a: Actor, dt: number, physics: PhysicsRuntime) {
  if(a.clientDriven)return;
  const m = a.input;
  const motion = { x:a.state.x, y:a.state.y, z:a.state.z, vy:a.vy, grounded:a.grounded, jumpHeld:a.jumpHeld, interactHeld:a.interactHeld };
  physics.move(a.state.id,motion,m,dt);
  Object.assign(a.state,{x:motion.x,y:motion.y,z:motion.z});
  a.state.yaw=wrapAngle(m.yaw);
  a.vy=motion.vy;a.grounded=motion.grounded;a.jumpHeld=motion.jumpHeld;
  a.interactHeld=!!motion.interactHeld;
}
export function attachMultiplayer(server: HTTPServer, physics: PhysicsRuntime,
  authenticate: (req:IncomingMessage)=>User|null=userFromRequest): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false });
  const garage=new Garage(physics);
  const boats=new BoatWorld(physics);
  const helicopters=new HelicopterWorld(physics);
  const motorcycles=new MotorcycleWorld(physics);
  const excavators=new ExcavatorWorld(physics);
  const airplanes=new AirplaneWorld(physics);
  const ships=new ShipWorld(physics);
  const activeByUser=new Map<string,string>();
  server.on('upgrade', (req: IncomingMessage, socket, head) => {
    const user = authenticate(req);
    const origin = req.headers.origin;
    const expected = process.env.PUBLIC_BASE_URL || 'http://localhost:3000';
    const allowed = new Set([new URL(expected).origin, 'http://localhost:5173', ...(process.env.NODE_ENV==='test'?['http://localhost:5174']:[])]);
    if (!user || !origin || !allowed.has(origin) || req.url !== '/ws') {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); socket.destroy(); return;
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, user));
  });
  wss.on('connection', (socket: WebSocket, user: User) => {
    // Replacement is synchronous: only one world actor may exist per OIDC subject.
    const previousId=activeByUser.get(user.id);
    if(previousId){
      const previous=actors.get(previousId);
      if(previous){
        if(previous.state.car===BOAT_ID)boats.release(previous.state);else if(previous.state.car===HELICOPTER_ID)helicopters.release(previous.state);else if(previous.state.car===MOTORCYCLE_ID)motorcycles.release(previous.state);else if(previous.state.car===EXCAVATOR_ID)excavators.release(previous.state);else if(previous.state.car===AIRPLANE_ID)airplanes.release(previous.state);else if(previous.state.car===SHIP_ID)ships.release(previous.state);else garage.release(previous.state);
        actors.delete(previousId);
        physics.removeActor(previousId);
        previous.socket.close(4009,'Account entered in another tab');
      }
    }
    const id = randomUUID();
    let spawnX=SPAWN.x,spawnZ=SPAWN.z,spawnY=groundHeight(spawnX,spawnZ)+EYE_HEIGHT;
    for(let i=0;i<400;i++){
      const angle=i*2.399963229728653;
      const radius=Math.sqrt(i)*1.12;
      const cx=SPAWN.x+Math.cos(angle)*radius,cz=SPAWN.z+Math.sin(angle)*radius;
      const cy=groundHeight(cx,cz)+EYE_HEIGHT;
      if(physics.canOccupy(cx,cy,cz)){spawnX=cx;spawnZ=cz;spawnY=cy;break;}
    }
    const actor: Actor = { lastInputAt:Date.now(),lastPoseAt:Date.now(),clientDriven:false,socket, user, state: { id, name: user.name, x: spawnX, y: spawnY, z: spawnZ, yaw: 0, appearance:{...DEFAULT_APPEARANCE} }, input: { ...DEFAULT_INPUT }, lastSeq: 0, vy: 0, grounded: true, jumpHeld: false, interactHeld:false };
    actors.set(id, actor);
    activeByUser.set(user.id,id);
    physics.setActorPosition(id,actor.state);
    send(socket, { type: 'welcome', id, tickRate: 1000 / TICK_MS, players: [...actors.values()].map(p => p.state), boat:boats.boat, helicopter:helicopters.aircraft, motorcycle:motorcycles.bike, excavator:excavators.machine, airplane:airplanes.plane, ship:ships.ship, stone:excavators.stone });
    socket.on('message', data => {
      let msg: ClientMessage;
      try { msg = JSON.parse(data.toString()) as ClientMessage; } catch { socket.close(1003, 'invalid message'); return; }
      if(actors.get(id)!==actor)return;
      if(msg?.type==='vehicle' && Number.isSafeInteger(msg.requestId) && msg.requestId>0){
        const action=actor.state.car===SHIP_ID||msg.kind==='ship'?ships.toggle(actor.state):
          actor.state.car===AIRPLANE_ID||msg.kind==='airplane'?airplanes.toggle(actor.state):
          actor.state.car===EXCAVATOR_ID||msg.kind==='excavator'?excavators.toggle(actor.state):
          actor.state.car===MOTORCYCLE_ID||msg.kind==='motorcycle'?motorcycles.toggle(actor.state):
          actor.state.car===HELICOPTER_ID||msg.kind==='helicopter'?helicopters.toggle(actor.state):
          actor.state.car===BOAT_ID||msg.kind==='boat'||msg.boat?boats.toggle(actor.state):{accepted:garage.toggle(actor.state)};
        const accepted=action.accepted;
        send(socket,{type:'vehicleResult',requestId:msg.requestId,accepted,car:actor.state.car,
          message:accepted?undefined:action.message??(actor.state.car===undefined?'请靠近空车，确保车门前没有遮挡':'请停稳并留出下车空间')});
        if(accepted){
          actor.lastInputAt=Date.now();actor.vy=0;actor.grounded=true;actor.jumpHeld=false;actor.clientDriven=false;
          actor.input={...DEFAULT_INPUT,yaw:actor.state.yaw};
        }
      }else if(msg?.type==='operate'&&Number.isSafeInteger(msg.requestId)&&msg.requestId>0){
        const result=excavators.operate(actor.state);
        send(socket,{type:'operateResult',requestId:msg.requestId,...result});
      }else if(msg?.type==='floor' && Number.isInteger(msg.floor)){
        if(actor.state.car!==undefined||physics.cabin.duration)return;
        const feet=(a:Actor)=>({x:a.state.x,z:a.state.z,y:a.state.y-EYE_HEIGHT});
        requestCabin(physics.cabin,feet(actor),msg.floor,[...actors.values()].map(feet));
      }else if (validInput(msg)) {
        if (msg.seq <= actor.lastSeq) return;
        if(msg.pose&&actor.state.car===undefined){
          const elapsed=(Date.now()-actor.lastPoseAt)/1000;
          if(!plausiblePlayerPose(actor.state,msg.pose,elapsed,physics.cabin,(x,y,z)=>physics.canOccupy(x,y,z,id))){
            send(socket,{type:'correction',...actor.state,reason:'position_rejected'});return;
          }
          actor.state.x=msg.pose.x;actor.state.y=msg.pose.y;actor.state.z=msg.pose.z;
          actor.vy=msg.pose.vy;actor.grounded=msg.pose.grounded;
          actor.lastPoseAt=Date.now();actor.clientDriven=true;
          physics.setActorPosition(id,actor.state);
        }
        actor.lastSeq = msg.seq;
        actor.input = msg;actor.lastInputAt=Date.now();
      } else if (msg?.type === 'appearance' && validAppearance(msg.appearance)) {
        actor.state.appearance={...msg.appearance};
      } else if (msg?.type === 'ping' && typeof msg.sent === 'number' && Number.isFinite(msg.sent)) {
        send(socket, { type: 'pong', sent: msg.sent });
      } else socket.close(1003, 'invalid payload');
    });
    const cleanup=()=>{
      // A replaced socket must not remove the new actor or account binding.
      if(actors.get(id)===actor){if(actor.state.car===BOAT_ID)boats.release(actor.state);else if(actor.state.car===HELICOPTER_ID)helicopters.release(actor.state);else if(actor.state.car===MOTORCYCLE_ID)motorcycles.release(actor.state);else if(actor.state.car===EXCAVATOR_ID)excavators.release(actor.state);else if(actor.state.car===AIRPLANE_ID)airplanes.release(actor.state);else if(actor.state.car===SHIP_ID)ships.release(actor.state);else garage.release(actor.state);actors.delete(id);physics.removeActor(id);}
      if(activeByUser.get(user.id)===id)activeByUser.delete(user.id);
    };
    socket.on('close', cleanup);
    socket.on('error', cleanup);
  });
  let tick = 0;
  const timer = setInterval(() => {
    tick++;
    advanceCabin(physics.cabin,TICK_MS/1000);
    physics.updateScenery([...actors.values()].map(a=>a.state));
    const drivers=[];
    for (const actor of actors.values()){
      if(actor.state.car===undefined)integrate(actor,TICK_MS/1000,physics);
      else if(actor.state.car!==BOAT_ID&&actor.state.car!==HELICOPTER_ID&&actor.state.car!==MOTORCYCLE_ID&&actor.state.car!==EXCAVATOR_ID&&actor.state.car!==AIRPLANE_ID&&actor.state.car!==SHIP_ID){
        const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
        drivers.push({player:actor.state,input:stale?{...DEFAULT_INPUT,jump:true}:actor.input});
      }
    }
    garage.advance(drivers,TICK_MS/1000);
    for(const actor of actors.values())if(actor.state.car===BOAT_ID){
      const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
      boats.step(stale?{...DEFAULT_INPUT,jump:true}:actor.input,TICK_MS/1000,actor.state);
    }
    boats.idle(TICK_MS/1000);
    for(const actor of actors.values())if(actor.state.car===SHIP_ID){
      const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
      ships.step(stale?{...DEFAULT_INPUT,jump:true}:actor.input,TICK_MS/1000,actor.state);
    }
    ships.idle(TICK_MS/1000);
    for(const actor of actors.values())if(actor.state.car===HELICOPTER_ID){
      const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
      helicopters.step(stale?{...DEFAULT_INPUT,interact:true}:actor.input,TICK_MS/1000,actor.state);
    }
    for(const actor of actors.values())if(actor.state.car===MOTORCYCLE_ID){
      const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
      motorcycles.step(stale?{...DEFAULT_INPUT,jump:true}:actor.input,TICK_MS/1000,actor.state);
    }
    for(const actor of actors.values())if(actor.state.car===EXCAVATOR_ID){
      const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
      excavators.step(stale?{...DEFAULT_INPUT,jump:true}:actor.input,TICK_MS/1000,actor.state);
    }
    for(const actor of actors.values())if(actor.state.car===AIRPLANE_ID){
      const stale=Date.now()-actor.lastInputAt>DRIVER_TIMEOUT_MS;
      airplanes.step(stale?{...DEFAULT_INPUT,jump:true,interact:true}:actor.input,TICK_MS/1000,actor.state);
    }
    physics.world.step();
    if (tick % 2 === 0) for (const actor of actors.values()) {
      const a = actor.state;
      const players = [...actors.values()].filter(b => (b.state.x - a.x) ** 2 + (b.state.z - a.z) ** 2 < MAX_VISIBLE_DISTANCE_SQ).map(b => b.state);
      send(actor.socket, { type: 'snapshot', cars:[...garage.changed], boat:boats.boat, helicopter:helicopters.aircraft, motorcycle:motorcycles.bike, excavator:excavators.machine, airplane:airplanes.plane, ship:ships.ship, stone:excavators.stone, cabin:physics.cabin, players, ack: actor.lastSeq, time: Date.now(), online: actors.size });
    }
  }, TICK_MS);
  wss.on('close', () => clearInterval(timer));
  return wss;
}
