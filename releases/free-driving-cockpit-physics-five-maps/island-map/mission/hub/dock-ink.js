/* Dockhouse: custom linework. No remote fonts, icon packs or pre-rendered scene imagery. */
const strokes={
 plane:'M12 2l1 1 1 6 8 5v2l-8-2v4l2 2v2l-4-1-4 1v-2l2-2v-4l-8 2v-2l8-5 1-6z',
 moto:'M8 16a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 0 1 6.4 0Zm14 0a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 0 1 6.4 0M3 10l4 1 5 5 3.6-6.5L19 16m-3-6-1.5-4H11m-6 10 5-7h5',
 truck:'M7.8 17.5a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 0 1 4.4 0Zm13 0a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 0 1 4.4 0ZM8 17.5h8M3 17.5H1.6V10H9V5.7h6l3 4.3 4.2 1.6v5.9H21M9 10h9m-6-4v4',
 atv:'M5 9h3l1-3h6l1 3h3l1.5 5H3.5L5 9Zm2 5v4H2l1.5-4m13 0v4H22l-1.5-4M10 16h4M9 10h6',
 boat:'M1.5 12h13L21 9l1 1-3 6H5l-3.5-4ZM6 12l1-3h5l3-3h-3m-10 14h8m2 0h6',
 spin:'M7 14c-3-.6-5-1.7-5-3 0-2.2 4.5-4 10-4s10 1.8 10 4-4.5 4-10 4h-2m2-3-3 3 3 3',
 cube:'m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.2 2.2m11.2 11.2 2.2 2.2M4.2 19.8l2.2-2.2M17.6 6.4l2.2-2.2',
 sound:'M2 9h4l6-5v16l-6-5H2zM16 8q4 4 0 8m3-11q6 7 0 14',
 mute:'M2 9h4l6-5v16l-6-5H2zM16 9l6 6m0-6-6 6',
 keys:'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8',
 settings:'M2 6h3m4 0h13M2 12h13m4 0h3M2 18h3m4 0h13M5 4h4v4H5zM15 10h4v4h-4zM5 16h4v4H5z',
 pause:'M7 4h3v16H7zM15 4h3v16h-3z',
 coin:'M12 2l9 5v10l-9 5-9-5V7ZM8 14l3-5h5l-3 5H8Z',
 enter:'M21 5v10H4m5-5-5 5 5 5',
 arrow:'M3 12h17m-7-7 7 7-7 7',
 check:'M4 13l5 5L20 6',
 av:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2q0-5 8-5t8 5v2Z',
 tide_compass:'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM10 4V1h4v3M8 17l2-6 6-2-2 6-6 2ZM12 6v1m0 12v1m-6-7h1m10 0h1',
 star_chart:'M21 11a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6.4 0a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 1 1 5.2 0ZM3 16C-2 12 17-1 21 6S5 20 3 16ZM6 3q10 0 11 16M7 22h10',
 obsidian_core:'M6 9l6-8 6 8-3 9H9zM12 1 9 9l3 9 3-9-3-8ZM6 9h12M3 14l4 6h10l4-6M9 22h6',
 coral_casket:'M3 12Q3 4 12 4t9 8v6Q13 23 3 18Zm0 .5q9 3 18 0M7 13q0-7 5-9 5 2 5 9M12 4v9m-2 1v3h4v-3',
 bridge_plaque:'M2 5h20v14H2zm2 10h16M7 8v9m10-9v9M4 12l3-4q5 7 10 0l3 4',
 fog_beacon:'M9 5a3 3 0 0 1 6 0M8 5h8l3 3H5Zm-1 3v10m10-10v10M5 18h14v3H5ZM10 16v-3l2-3 2 3v3Z',
 repair:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
 scan:'M22 12a10 10 0 1 1-10-10M17 12a5 5 0 1 1-5-5m0 5L21 3',
 phantom:'M2 7v12h13M6 3h13v12H6zM9 9h13m-3-3 3 3-3 3',
 none:'M1 8V3h5m12 0h5v5M1 16v5h5m12 0h5v-5M9 12h6M12 9v6'
};
export const rideIcon=['plane','moto','truck',null,null,'boat','atv'];
export function glyph(name){
 const root=document.createElement('i');root.className='mark';root.setAttribute('aria-hidden','true');
 root.style.setProperty('--ink','var(--glyph-'+(strokes[name]?name:'cube')+')');return root
}
export function stamp(){
 for(const [k,v] of Object.entries(strokes)){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85"><path d="'+v+'"/></svg>';
  document.documentElement.style.setProperty('--glyph-'+k,'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")')
 }
 for(const el of document.querySelectorAll('[data-mark]'))el.prepend(glyph(el.dataset.mark))
}

