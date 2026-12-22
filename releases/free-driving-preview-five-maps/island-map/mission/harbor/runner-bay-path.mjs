// Rivals-only continuation on the existing PD concrete apron. Analytic arc
// shares the exact first tangent of the original drive, including steering
// orientation; it curves clear of the real eastern crane and cargo.
export const RUNNER_BAY_LENGTH=5.2;
const K=.164;
export function runnerBayPath(startHeading,distance){
 const h=startHeading+K*distance;
 return {dx:(Math.cos(startHeading)-Math.cos(h))/K,dz:(Math.sin(h)-Math.sin(startHeading))/K,h};
}
