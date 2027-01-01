import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import test from 'node:test';
import WebSocket from 'ws';
import {PhysicsRuntime,EYE_HEIGHT,groundHeight} from '../shared/physics.js';
import {attachMultiplayer} from '../server/world.js';
import type {ServerMessage} from '../shared/protocol.js';

const wait=async(messages:ServerMessage[],predicate:(m:ServerMessage)=>boolean)=>{
  for(let i=0;i<100;i++){
    const found=messages.find(predicate);if(found)return found;
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  throw new Error('timed out waiting for reported position');
};

test('reported client physics is replicated to a second player and teleport is corrected without integrating ordinary walking',async()=>{
  const physics=await PhysicsRuntime.create(),server=createServer();
  const wss=attachMultiplayer(server,physics,req=>({id:String(req.headers['x-id']),name:'test'}));
  const sockets:WebSocket[]=[];
  try{
    server.listen(0,'127.0.0.1');await once(server,'listening');
    const address=server.address();assert.ok(address&&typeof address==='object');
    const connect=async(id:string)=>{
      const socket=new WebSocket(`ws://127.0.0.1:${address.port}/ws`,{origin:'http://localhost:5173',headers:{'x-id':id}});
      sockets.push(socket);const messages:ServerMessage[]=[];socket.on('message',data=>messages.push(JSON.parse(data.toString())));
      await once(socket,'open');await wait(messages,m=>m.type==='welcome');return {socket,messages};
    };
    const first=await connect('reporter'),second=await connect('observer');
    const welcome=first.messages.find(m=>m.type==='welcome');
    assert.ok(welcome&&welcome.type==='welcome');
    const self=welcome.players[0];
    const next={x:self.x,y:self.y,z:self.z-.27};
    assert.equal(groundHeight(next.x,next.z)+EYE_HEIGHT,next.y);
    first.socket.send(JSON.stringify({type:'input',seq:1,forward:1,strafe:0,yaw:0,sprint:false,jump:false,pose:{...next,vy:0,grounded:true}}));
    const snapshot=await wait(second.messages,m=>m.type==='snapshot'&&m.players.some(p=>p.id===self.id&&p.z===next.z));
    assert.equal(snapshot.type,'snapshot');
    assert.equal(snapshot.players.find(p=>p.id===self.id)?.z,next.z);
    first.socket.send(JSON.stringify({type:'input',seq:2,forward:1,strafe:0,yaw:0,sprint:false,jump:false,pose:{...next,z:next.z-100,vy:0,grounded:true}}));
    const correction=await wait(first.messages,m=>m.type==='correction');
    assert.equal(correction.type,'correction');
    assert.equal(correction.z,next.z);
  }finally{
    for(const socket of sockets)socket.terminate();
    await new Promise<void>(resolve=>wss.close(()=>resolve()));
    await new Promise<void>(resolve=>server.close(()=>resolve()));
    physics.free();
  }
});
