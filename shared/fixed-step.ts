/** Fixed simulation ticks shared by online prediction and the 20 Hz server. */
export const SIMULATION_STEP=1/20;
export const MAX_CATCHUP_STEPS=40;
export function catchupSteps(elapsedSeconds:number,accumulatorSeconds:number):{steps:number;accumulator:number}{
  const elapsed=Math.max(0,Math.min(2,Number.isFinite(elapsedSeconds)?elapsedSeconds:0));
  const total=Math.max(0,accumulatorSeconds)+elapsed;
  const steps=Math.min(MAX_CATCHUP_STEPS,Math.floor((total+1e-9)/SIMULATION_STEP));
  return {steps,accumulator:Math.max(0,total-steps*SIMULATION_STEP)};
}
export function shouldHoldPrediction(pendingVehicle:boolean):boolean{
  // Vehicle transitions have their own server-confirmed state. Do not simulate
  // a pedestrian during the interval between an accepted request and its snapshot.
  return pendingVehicle;
}
