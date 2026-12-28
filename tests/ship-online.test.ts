import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import test from 'node:test';
import WebSocket from 'ws';
import {PhysicsRuntime,EYE_HEIGHT,groundHeight} from '../shared/physics.js';
import {attachMultiplayer} from '../server/world.js';
import type {ServerMessage} from '../shared/protocol.js';
import {SHIP_ID} from '../shared/ship.js';

test('shared ship has one captain, replicates propulsion and releases on disconnect',{timeout:20_000},async()=>{
  const physics=await PhysicsRuntime.create(),server=createServer();
  const place=physics.setActorPosition.bind(physics);
  physics.setActorPosition=(id,state)=>{
    if(id!=='local'&&state.x===28&&state.z===-67){state.x=-2068;state.y=groundHeight(-2068,-2389)+EYE_HEIGHT;state.z=-2389;}
    place(id,state);
  };
  const wss=attachMultiplayer(server,physics,req=>({id:String(req.headers['x-test-subject']),name:'captain'}));
  const sockets:WebSocket[]=[];
  const join=async(id:string)=>{
    const socket=new WebSocket('ws://127.0.0.1:'+(server.address() as {port:number}).port+'/ws',{origin:'http://localhost:5173',headers:{'x-test-subject':id}});
    sockets.push(socket);const messages:ServerMessage[]=[];socket.on('message',data=>messages.push(JSON.parse(data.toString())));
    await once(socket,'open');return {socket,messages};
  };
  const wait=async(c:{messages:ServerMessage[]},predicate:(m:ServerMessage)=>boolean)=>{
    for(let i=0;i<250;i++){
      const found=c.messages.find(predicate);if(found)return found;await delay(15);
    }
    throw new Error('ship message timed out');
  };
  try{
    server.listen(0,'127.0.0.1');await once(server,'listening');
    const captain=await join('captain'),observer=await join('observer');
    captain.socket.send(JSON.stringify({type:'vehicle',requestId:1,kind:'ship'}));
    const accepted=await wait(captain,m=>m.type==='vehicleResult');
    assert.ok(accepted.type==='vehicleResult'&&accepted.accepted&&accepted.car===SHIP_ID);
    observer.socket.send(JSON.stringify({type:'vehicle',requestId:1,kind:'ship'}));
    const denied=await wait(observer,m=>m.type==='vehicleResult');
    assert.ok(denied.type==='vehicleResult'&&!denied.accepted);
    let seq=0;
    const controls=setInterval(()=>captain.socket.send(JSON.stringify({type:'input',seq:++seq,forward:1,strafe:0,yaw:0,sprint:false,jump:false})),50);
    try{await wait(observer,m=>m.type==='snapshot'&&m.ship.driver!==''&&m.ship.speed>.3);}
    finally{clearInterval(controls);}
    captain.socket.terminate();
    const released=await wait(observer,m=>m.type==='snapshot'&&!m.ship.driver);
    assert.ok(released.type==='snapshot');
  }finally{
    for(const socket of sockets)socket.terminate();
    await new Promise<void>(resolve=>wss.close(()=>resolve()));
    await new Promise<void>(resolve=>server.close(()=>resolve()));physics.free();
  }
});
