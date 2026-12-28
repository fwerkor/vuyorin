import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import test from 'node:test';
import WebSocket from 'ws';
import {PhysicsRuntime} from '../shared/physics.js';
import {attachMultiplayer} from '../server/world.js';
import type {ServerMessage} from '../shared/protocol.js';
import {EXCAVATOR_ID} from '../shared/excavator.js';

test('shared excavator has one operator and replicates loading to another client',{timeout:20_000},async()=>{
  const physics=await PhysicsRuntime.create(),server=createServer();
  const place=physics.setActorPosition.bind(physics);
  physics.setActorPosition=(id,state)=>{
    if(id!=='local'&&state.x===28&&state.z===-67){state.x=2121;state.y=129.4;state.z=-2974;}
    place(id,state);
  };
  const wss=attachMultiplayer(server,physics,req=>({id:String(req.headers['x-test-subject']),name:'operator'}));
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
    throw new Error('excavator message timed out');
  };
  try{
    server.listen(0,'127.0.0.1');await once(server,'listening');
    const operator=await join('operator'),observer=await join('observer');
    operator.socket.send(JSON.stringify({type:'vehicle',requestId:1,kind:'excavator'}));
    const accepted=await wait(operator,m=>m.type==='vehicleResult');
    assert.ok(accepted.type==='vehicleResult'&&accepted.accepted&&accepted.car===EXCAVATOR_ID);
    observer.socket.send(JSON.stringify({type:'vehicle',requestId:1,kind:'excavator'}));
    const denied=await wait(observer,m=>m.type==='vehicleResult');
    assert.ok(denied.type==='vehicleResult'&&!denied.accepted);
    let seq=0;
    const controls=setInterval(()=>operator.socket.send(JSON.stringify({type:'input',seq:++seq,forward:0,strafe:0,yaw:0,sprint:false,jump:true,interact:true})),50);
    try{await wait(observer,m=>m.type==='snapshot'&&m.excavator.boom<.1);}
    finally{clearInterval(controls);}
    operator.socket.send(JSON.stringify({type:'operate',requestId:1}));
    const loaded=await wait(operator,m=>m.type==='operateResult');
    assert.ok(loaded.type==='operateResult'&&loaded.accepted);
    await wait(observer,m=>m.type==='snapshot'&&m.excavator.loaded&&m.stone.visible);
    operator.socket.terminate();
    const released=await wait(observer,m=>m.type==='snapshot'&&!m.excavator.driver);
    assert.ok(released.type==='snapshot');
  }finally{
    for(const socket of sockets)socket.terminate();
    await new Promise<void>(resolve=>wss.close(()=>resolve()));
    await new Promise<void>(resolve=>server.close(()=>resolve()));physics.free();
  }
});
