import 'dotenv/config';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {attachMultiplayer} from '../../server/world.js';
import {PhysicsRuntime} from '../../shared/physics.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../dist');
const server=createServer(async(req,res)=>{
  if(req.url==='/api/me'){
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({authenticated:true,user:{id:'browser-test',name:'在线测试员'}}));return;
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
attachMultiplayer(server,physics,()=>({id:'browser-test',name:'在线测试员'}));
server.listen(Number(process.env.PORT??3300),'127.0.0.1',()=>console.log('Online browser test server ready'));
