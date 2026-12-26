// Display-only projection for the original free White Reef water seat.
// Keep the existing course-unit conventions: the shared HUD rounds game
// world distance, and converts game ground units/s with its existing 3.6
// display factor. Nothing here controls the boat, route or capture rules.
export function reefWaterHud({phase,player,rival,hasPursuit,hasWaterSeat,groundSpeed}){
 if(phase!=='sea'||!hasWaterSeat)return {};
 const speed=Number.isFinite(groundSpeed)&&groundSpeed>=0?{physicalGroundSpeed:groundSpeed}:{};
 if(!hasPursuit||![player?.x,player?.z,rival?.x,rival?.s].every(Number.isFinite))return speed;
 const objectiveDistance=Math.hypot(rival.x-player.x,-rival.s-player.z);
 return {...speed,objectiveDistance};
}
