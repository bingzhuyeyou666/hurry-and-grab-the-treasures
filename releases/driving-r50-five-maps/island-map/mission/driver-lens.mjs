// Only the lens changes: the original eye, view direction, clip planes,
// reduced-motion and handling profiles remain the responsibility of each camera.
const WIDE=Object.freeze({truck:8,ski:8,bike:6,air:7,atv:5});
export function driverLensFov(kind,standard,choice){
 return choice==='wide'&&Object.hasOwn(WIDE,kind)?standard+WIDE[kind]:standard;
}
