// Preserve the real pre-cleanup loss presentation, not a route-history
// guess about which vehicle was mounted. Contains only presentation scalars;
// no Rapier handle, existing input, or mutable recovery state survives here.
export function captureReefTruck(truck){
 return truck?Object.freeze({spin:truck.spin,steer:truck.steer,v:truck.v,pitch:truck.pitch}):null;
}
export function captureReefLoss(r){
 if(!['air','apron','land','dock','sea'].includes(r.stage))return null;
 const body=r.location,truck=r.reefTruck,ski=r.reefSki;
 return Object.freeze({stage:r.stage,timeInStage:r.timeInStage,s:r.s,d:r.d,
  location:Object.freeze({x:body.x,y:body.y,z:body.z,yaw:body.yaw,pitch:body.pitch,ratio:body.ratio}),
  truck:captureReefTruck(truck),
  ski:ski?Object.freeze({roll:ski.roll,pitch:ski.pitch,yaw:ski.yaw,steer:ski.steer}):null});
}
