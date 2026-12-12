import {createTerrainData,type TerrainRequest} from './terrain-data';
import {sceneryForChunk} from '../shared/city';
export function generateChunk(req:TerrainRequest){
  return {...createTerrainData(req),...sceneryForChunk(req.cx,req.cz)};
}
export type LoadedChunk=ReturnType<typeof generateChunk>;
