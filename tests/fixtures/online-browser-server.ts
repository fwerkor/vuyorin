import 'dotenv/config';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
process.env.BROWSER_ORIGIN??='http://localhost:5183';
import {fileURLToPath} from 'node:url';
import {attachMultiplayer} from '../../server/world.js';
import {PhysicsRuntime,groundHeight,EYE_HEIGHT} from '../../shared/physics.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../dist');
const server=createServer(async(req,res)=>{
  if(req.url==='/api/me'){
    const match=req.headers.cookie?.match(/(?:^|; )test_player=([^;]+)/);
    const id=match?decodeURIComponent(match[1]):'browser-test';
    if(!match)res.setHeader('Set-Cookie','test_player='+encodeURIComponent('player-'+Math.random().toString(36).slice(2))+'; Path=/; HttpOnly');
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({authenticated:true,user:{id,name:'在线测试员'}}));return;
  }
  const pathname=new URL(req.url??'/', 'http://localhost').pathname;
  const file=path.join(root,pathname==='/'?'index.html':pathname.replace(/^\//,''));
  if(!file.startsWith(root)){res.writeHead(403);res.end();return;}
  try{
    if(!(await stat(file)).isFile())throw new Error();
    const ext=path.extname(file);
    res.writeHead(200,{'Content-Type':ext==='.js'?'text/javascript':ext==='.css'?'text/css':ext==='.wasm'?'application/wasm':'text/html'});
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
const physics=await PhysicsRuntime.create();
const placePlayer=physics.setActorPosition.bind(physics);
physics.setActorPosition=(id,state)=>{
  if(id!=='local'&&state.x===28&&state.z===-67){state.x=-2068;state.y=groundHeight(-2068,-2389)+EYE_HEIGHT;state.z=-2389;}
  placePlayer(id,state);
};
attachMultiplayer(server,physics,req=>{
  const id=req.headers.cookie?.match(/(?:^|; )test_player=([^;]+)/)?.[1];
  return id?{id:decodeURIComponent(id),name:'在线测试员'}:null;
});
server.listen(Number(process.env.PORT??3300),'127.0.0.1',()=>console.log('Online browser test server ready'));
