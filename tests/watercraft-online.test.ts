import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import test from 'node:test';
import WebSocket from 'ws';
import {PhysicsRuntime} from '../shared/physics.js';
import {attachMultiplayer} from '../server/world.js';
import type {ServerMessage} from '../shared/protocol.js';
import {BOAT_ID} from '../shared/watercraft.js';

test('server owns the shared boat: boarding, exclusive driver, throttle and disconnect',{timeout:20_000},async()=>{
  const physics=await PhysicsRuntime.create(),server=createServer();
  const place=physics.setActorPosition.bind(physics);
  physics.setActorPosition=(id,state)=>{
    if(id!=='local'&&state.x===28&&state.z===-67){state.x=-2046;state.y=60.2;state.z=-2379;}
    place(id,state);
  };
  const wss=attachMultiplayer(server,physics,req=>({id:String(req.headers['x-test-subject']),name:'sailor'}));
  const sockets:WebSocket[]=[];
  const join=async(id:string)=>{
    const socket=new WebSocket('ws://127.0.0.1:'+(server.address() as {port:number}).port+'/ws',{origin:'http://localhost:5173',headers:{'x-test-subject':id}});
    sockets.push(socket);const messages:ServerMessage[]=[];socket.on('message',data=>messages.push(JSON.parse(data.toString())));
    await once(socket,'open');return {socket,messages};
  };
  const wait=async(c:{messages:ServerMessage[]},predicate:(m:ServerMessage)=>boolean)=>{
    for(let i=0;i<150;i++){
      const found=c.messages.find(predicate);if(found)return found;await delay(20);
    }
    throw new Error('boat message timed out');
  };
  try{
    server.listen(0,'127.0.0.1');await once(server,'listening');
    const driver=await join('driver'),observer=await join('observer');
    driver.socket.send(JSON.stringify({type:'vehicle',requestId:1,boat:true}));
    const accepted=await wait(driver,m=>m.type==='vehicleResult');
    assert.ok(accepted.type==='vehicleResult'&&accepted.accepted&&accepted.car===BOAT_ID);
    const shared=await wait(observer,m=>m.type==='snapshot'&&m.boat.driver!==''&&m.players.some(p=>p.car===BOAT_ID));
    assert.ok(shared.type==='snapshot');
    observer.socket.send(JSON.stringify({type:'vehicle',requestId:1,boat:true}));
    const denied=await wait(observer,m=>m.type==='vehicleResult');
    assert.ok(denied.type==='vehicleResult'&&!denied.accepted);
    let seq=0;
    const controls=setInterval(()=>driver.socket.send(JSON.stringify({type:'input',seq:++seq,forward:1,strafe:0,yaw:0,sprint:false,jump:false})),50);
    try{await wait(observer,m=>m.type==='snapshot'&&m.boat.speed>1.5&&Math.abs(m.boat.z+2380)>1);}
    finally{clearInterval(controls);}
    driver.socket.terminate();
    const released=await wait(observer,m=>m.type==='snapshot'&&!m.boat.driver);
    assert.ok(released.type==='snapshot');
  }finally{
    for(const socket of sockets)socket.terminate();
    await new Promise<void>(resolve=>wss.close(()=>resolve()));
    await new Promise<void>(resolve=>server.close(()=>resolve()));
    physics.free();
  }
});
