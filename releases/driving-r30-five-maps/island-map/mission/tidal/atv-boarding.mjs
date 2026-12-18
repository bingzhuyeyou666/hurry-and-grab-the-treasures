import {ease} from './routes.mjs'
// View-only runway contact correction from the actual skinned starting step.
// No lift at either endpoint, and zero well before the left tread/mid-straddle.
export function atvApronLift(u){
 const hump=(start,peak,end)=>ease((u-start)/(peak-start))*(1-ease((u-peak)/(end-peak)));
 return .0064*hump(0,.056,.11)+.0012*hump(.108,.17,.216)
}
