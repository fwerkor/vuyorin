export function nearbyBoat(player:{x:number;y:number;z:number},boat:{x:number;y:number;z:number}):boolean{
  const feetAboveDeck=player.y-1.7-boat.y;
  return Math.hypot(player.x-boat.x,player.z-boat.z)<7.5&&feetAboveDeck>.35&&feetAboveDeck<2.5;
}
