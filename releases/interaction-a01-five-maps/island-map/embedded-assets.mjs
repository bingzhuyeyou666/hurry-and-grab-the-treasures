// Offline assets remain byte-identical — no network, decode transform or quality change.
export function embeddedBytes(value){
 if(typeof __RELAY_REFERENCE_STARTUP__!=='undefined'&&__RELAY_REFERENCE_STARTUP__){
  return Uint8Array.from(atob(value),c=>c.charCodeAt(0)).buffer
 }
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(value).buffer
 const binary=atob(value),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes.buffer
}
