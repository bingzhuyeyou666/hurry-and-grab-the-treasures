// Fitted against the original individual asset meshes and production cabinet.
// Only these physically staged actions are offered. Points are not universal.
const profiles={
 // Ringed Star Chart: existing original sampled profile, kept as-is.
 star_chart:{"stanceZ":-0.043,"stanceX":0.02,"lean":-0.7,"yaw":-0.13,"approach":0.127,"wrist":1.56,"handYaw":-0.27,"gripY":0.238,"gripZ":0.01,"gaps":[0.08710130805314514,0.08026504719393818],"moveX":0.351,"moveZ":-0.04},
 // Compass: lean to cradle the lower structural ring, clear the cover completely.
 tide_compass:{"gripY":0.088,"gripZ":0.085,"wrist":0.92,"handYaw":0.05,"lean":-0.84,"stanceX":0.025,"stanceZ":-0.0465,"yaw":-0.12,"approach":0.146,"gaps":[0.04772032931356692,0.04858501976948334],"lift":0.105,"moveX":0.342,"moveZ":-0.028},
 // Upright plaque: use the side frames, keep the two real feet level.
 bridge_plaque:{"gripY":0.19,"gripZ":0.011,"wrist":0.92,"handYaw":0.05,"lean":-0.7,"stanceX":0.025,"stanceZ":-0.0465,"yaw":-0.12,"approach":0.146,"gaps":[0.012376016723506154,0.012376016723479509],"lift":0.081,"moveX":0.374,"moveZ":-0.037},
 // Lantern: asymmetric offsets on the protective metal cap, never the display glass.
 fog_beacon:{"gripY":[0.267,0.265],"gripZ":[0.018,-0.008],"wrist":1.66,"handYaw":-0.24,"lean":-0.7,"stanceX":0.025,"stanceZ":-0.0465,"yaw":-0.12,"approach":0.146,"gaps":[0.0035179456109946878,0.008496009456181529],"lift":0.117,"moveX":0.303,"moveZ":-0.068},
 // Keep the original specimen on the original cargo support; only the
 // independently validated open receiving table allows this front-clamp action.
 obsidian_core:{supportedTray:true},
 coral_casket:{supportedTray:true},
};
export function collectorDeskFit(id){return Object.hasOwn(profiles,id)?profiles[id]:null;}
export const collectorDeskAvailable=id=>collectorDeskFit(id)!==null;

