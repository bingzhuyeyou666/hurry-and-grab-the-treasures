// One reversible original-Three-Islands visual choice, never a save or physics flag.
export function coastalLookEnabled(search=globalThis.location?.search||''){
 return new URLSearchParams(search).get('coastalLook')!=='legacy';
}
