import type {Car} from '../shared/drive';

// A four-stroke inline four fires twice per revolution. Pressure pulses,
// exhaust resonance, intake turbulence and rolling noise share one envelope.
function build(audio:AudioContext){
  const master=audio.createGain(),limiter=audio.createDynamicsCompressor();
  master.gain.value=0;master.connect(limiter);limiter.connect(audio.destination);
  function channel(type:BiquadFilterType,hz:number,q:number){
    const filter=audio.createBiquadFilter(),level=audio.createGain();
    filter.type=type;filter.frequency.value=hz;filter.Q.value=q;
    level.gain.value=0;filter.connect(level);level.connect(master);return {filter,level};
  }
  const exhaust=channel('lowpass',430,.82),block=channel('bandpass',132,1.35);
  const intake=channel('bandpass',610,.85),tyres=channel('lowpass',490,.61),scrub=channel('bandpass',1350,2.3);
  function voice(weights:number[],out:AudioNode){
    const osc=audio.createOscillator(),imag=Float32Array.from([0,...weights]);
    osc.setPeriodicWave(audio.createPeriodicWave(new Float32Array(imag.length),imag));
    osc.connect(out);osc.start();return osc;
  }
  const combustion=voice([1,.61,.21,.26,.11,.14,.07,.06,.055,.04],exhaust.filter);
  const crank=voice([.35,.18,.63,1,.15,.24,.1,.36],block.filter);
  const jitter=audio.createOscillator(),depth=audio.createGain();
  jitter.frequency.value=7.2;depth.gain.value=1.25;
  jitter.connect(depth);depth.connect(combustion.detune);depth.connect(crank.detune);jitter.start();
  const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const noise=audio.createBufferSource();noise.buffer=buffer;noise.loop=true;
  for(const part of [intake,tyres,scrub])noise.connect(part.filter);
  noise.start();
  return (car:Car|undefined,pedal:number)=>{
    const set=(param:AudioParam,value:number,tc=.065)=>param.setTargetAtTime(value,audio.currentTime,tc);
    set(master.gain,car?.driver? .48:0);
    if(!car)return;
    const s=Math.abs(car.speed),load=car.shift||car.handbrake||car.speed*pedal<0?0:Math.abs(pedal);
    const rev=car.rpm/60;
    set(combustion.frequency,rev*2,.045);set(crank.frequency,rev*.5,.045);
    set(depth.gain,rev<20?11:3);
    set(exhaust.level.gain,.17+.23*load+.07*rev/110);
    set(exhaust.filter.frequency,186+rev*3.3+load*408);
    set(block.level.gain,.185+.085*load);
    set(intake.level.gain,.025+.23*load);set(intake.filter.frequency,325+rev*5);
    set(tyres.level.gain,Math.min(.45,s*.012));set(tyres.filter.frequency,220+14*s);
    set(scrub.level.gain,Math.min(.38,Math.max(0,Math.abs(car.lateral)-1)*.08+(car.handbrake?Math.min(s*.02,.21):0)));
  };
}
export class EngineSound{
  private audio?:AudioContext;
  private mix?:ReturnType<typeof build>;
  unlock(){
    if(!window.AudioContext)return;
    if(!this.audio){
      this.audio=new AudioContext();this.mix=build(this.audio);
    }
    void this.audio.resume();
  }
  update(car:Car|undefined,pedal:number){this.mix?.(car,pedal);}
}
