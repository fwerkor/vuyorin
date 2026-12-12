import {generateChunk} from './chunk';
import type { TerrainRequest } from './terrain-data';
interface ErrorResponse { key:string; error:string }
self.onmessage=(event:MessageEvent<TerrainRequest>)=>{
  const task=event.data;
  try{
    const output=generateChunk(task);
    (self as unknown as {postMessage: (value:unknown, transfer?:Transferable[])=>void}).postMessage(output,
      [output.positions.buffer,output.colors.buffer,output.indices.buffer]);
  } catch(e){
    const problem:ErrorResponse={key:task.key,error:String(e)};
    (self as unknown as {postMessage: (value:unknown, transfer?:Transferable[])=>void}).postMessage(problem);
  }
};
