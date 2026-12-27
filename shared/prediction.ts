import type {ClientInput} from './protocol.js';
/** Network sequence is the prediction clock; render FPS never adds extra movement. */
export class PredictionBuffer {
  private packets:ClientInput[]=[];
  push(packet:ClientInput){this.packets.push(packet);}
  acknowledge(seq:number){
    const firstPending=this.packets.findIndex(p=>p.seq>seq);
    this.packets=firstPending<0?[]:this.packets.slice(firstPending);
  }
  get pending(){return this.packets;}
  clear(){this.packets=[];}
}
export function pendingAfter(packets:readonly ClientInput[],ack:number):ClientInput[]{
  return packets.filter(p=>p.seq>ack);
}
