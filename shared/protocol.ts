import type {Car} from './drive.js';
import type {Cabin} from './elevator.js';
import type { Appearance } from './appearance.js';
import type { Boat } from './watercraft.js';
import type { Helicopter } from './aircraft.js';
import type { Motorcycle } from './motorcycle.js';
import type { Excavator } from './excavator.js';
import type { Airplane } from './airplane.js';
import type { Ship } from './ship.js';
export interface PlayerState {
  car?:number;
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  appearance: Appearance;
}
export interface ClientInput {
  type: 'input';
  seq: number;
  forward: number;
  strafe: number;
  yaw: number;
  sprint: boolean;
  jump: boolean;
  interact?: boolean;
  /** Position after the browser's full Rapier collision simulation. */
  pose?: {x:number;y:number;z:number;vy:number;grounded:boolean};
}
export type ClientMessage = {type:"vehicle";requestId:number;kind?:'car'|'boat'|'helicopter'|'motorcycle'|'excavator'|'airplane'|'ship';boat?:boolean} | {type:"floor";floor:number} | {type:'operate';requestId:number} | ClientInput | { type: 'ping'; sent: number } | { type:'appearance'; appearance:Appearance };
export type ServerMessage =
  | { type: 'welcome'; id: string; tickRate: number; players: PlayerState[]; boat:Boat; helicopter:Helicopter; motorcycle:Motorcycle; excavator:Excavator; airplane:Airplane; ship:Ship; stone:{x:number;y:number;z:number;visible:boolean} }
  | { type: 'snapshot'; cars:Car[]; boat:Boat; helicopter:Helicopter; motorcycle:Motorcycle; excavator:Excavator; airplane:Airplane; ship:Ship; stone:{x:number;y:number;z:number;visible:boolean}; cabin:Cabin; players: PlayerState[]; ack: number; time: number; online: number }
  | { type: 'vehicleResult'; requestId:number; accepted:boolean; car?:number; message?:string }
  | { type: 'operateResult'; requestId:number; accepted:boolean; message?:string }
  | { type: 'presence'; online: number }
  | { type: 'pong'; sent: number }
  | { type: 'correction'; x:number;y:number;z:number;reason:string }
  | { type: 'error'; message: string };
