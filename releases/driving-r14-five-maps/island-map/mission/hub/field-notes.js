/* Non-interactive reading sheets. They are descriptions, not menus.
   Explanatory copy is present in the DOM before focus. Only one can show.
   A trigger never commits a purchase, launches a run or changes a setting. */
let current=null,pending=null,hoverTimer,leaveTimer;
function cancel(){clearTimeout(hoverTimer);clearTimeout(leaveTimer);pending=null}
export function putAway(){
 cancel();
 if(current){
  current.sheet.hidden=true;
  current.button.setAttribute('aria-expanded','false');
  current=null
 }
}
function arrange({sheet,button}){
 // Candidate panels sit outside the trigger. Prefer the side that leaves
 // the target, launch action and urgent storage warnings untouched.
 const b=button.getBoundingClientRect(),w=sheet.offsetWidth,h=sheet.offsetHeight;
 const anchors=[b, ...[...document.querySelectorAll('#go,#goal,#target,#enemy,#player,#slot,#quiet,#hunt-brief,.prefBtns,.started,#inspect-hunt,#preview-vehicles,.row-actions,#confirmImport,.specimen-button[aria-pressed=true],#resultAction,#nextAction,#save-alert,#deck-notice.warn,#assist-panel,#preview-name,#deck-tabs,#labels,#resultIssue,#credits')].map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)];
 const clamp=(p,n,s)=>Math.max(10,Math.min(p,n-10-s));
 const zone=document.querySelector('#deck-content').getBoundingClientRect();
 const title=document.querySelector('#hunt-brief')?.getBoundingClientRect();
 const choices=[[b.right+8,b.top],[b.right+8,b.bottom-h],[b.left,b.top-h-7],[b.left,b.bottom+7],[b.right+10,b.top-h*.5],[b.left-w-10,b.top-h*.5],[b.right-w,b.bottom+7],[b.right-w,b.top-h-7]];
 choices.push([zone.right+5,b.top-h*.54],[zone.right+5,b.top],[zone.right+5,b.bottom-h]);
 if(title)choices.push([title.left,title.top-h-9],[title.left,title.top-h-52]);
 const rows=choices.map(([a,c],i)=>{
  const x=clamp(a,innerWidth,w),y=clamp(c,innerHeight,h);
  let conflict=i*.02;
  for(const [j,r] of anchors.entries())conflict+=(j===0?150:1)*Math.max(0,Math.min(x+w,r.right+2)-Math.max(x,r.left-2))*Math.max(0,Math.min(y+h,r.bottom+2)-Math.max(y,r.top-2));
  return {x,y,conflict}
 });
 const {x,y}=rows.sort((a,b)=>a.conflict-b.conflict)[0];
 sheet.style.left=Math.round(x)+'px';sheet.style.top=Math.round(y)+'px'
}
function reveal(item,origin){
 cancel();
 if(!item.button.isConnected||!item.button.getClientRects().length)return;
 if(current?.button!==item.button)putAway();
 current={...item,origin};
 item.button.setAttribute('aria-expanded','true');
 item.sheet.hidden=false;
 arrange(item)
}
export function bind(button,sheet){
 const item={button,sheet};
 const enter=e=>{
  if(e.pointerType==='touch')return;
  cancel();
  if(current?.button===button)return;
  pending=button;
  hoverTimer=setTimeout(()=>{if(pending===button)reveal(item,'hover')},265)
 };
 const leave=e=>{
  if(e.pointerType==='touch')return;
  if(pending===button)cancel();
  if(current?.button===button&&current.origin!=='focus'&&current.origin!=='touch'){
   clearTimeout(leaveTimer);
   leaveTimer=setTimeout(()=>{if(current?.button===button)putAway()},190)
  }
 };
 button.addEventListener('pointerenter',enter);
 button.addEventListener('pointerleave',leave);
 sheet.addEventListener('pointerenter',enter);
 sheet.addEventListener('pointerleave',leave);
 button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))reveal(item,'focus')});
 button.addEventListener('blur',()=>{if(current?.button===button)putAway()});
 button.addEventListener('click',event=>{
  if(current?.button===button&&current.origin!=='hover'&&current.origin!=='focus')putAway();
  else reveal(item,event.pointerType==='touch'?'touch':event.detail===0?'keyboard':'press')
 })
}
export function note(id,label,title,description,trigger=null){
 const root=document.createElement('span');root.className='field-note';
 const button=trigger||document.createElement('button');
 button.id=id;button.type='button';button.classList.add('note-trigger');
 if(!trigger)button.textContent=label;else button.setAttribute('aria-label',label);
 const flag=document.createElement('i');flag.setAttribute('aria-hidden','true');flag.textContent='i';flag.className='info-mark';button.append(flag);
 const sheet=document.createElement('span');sheet.className='field-sheet';sheet.setAttribute('role','tooltip');sheet.id='note-'+id;sheet.hidden=true;
 const caption=document.createElement('strong');caption.textContent=title;sheet.append(caption);
 for(const line of [].concat(description)){
  const row=document.createElement('span');row.textContent=line;sheet.append(row)
 }
 button.setAttribute('aria-describedby',sheet.id);
 button.setAttribute('aria-expanded','false');
 root.append(button,sheet);bind(button,sheet);return root
}
addEventListener('keydown',e=>{
 if(e.code!=='Escape')return;
 if(current?.button.isConnected&&current.button.getClientRects().length){
  e.preventDefault();e.stopImmediatePropagation()
 }
 putAway()
},true);
addEventListener('pointerdown',e=>{if(!current?.button.contains(e.target)&&!current?.sheet.contains(e.target))putAway()},true);
addEventListener('focusin',e=>{if(current&&e.target!==current.button)putAway()},true);
addEventListener('scroll',e=>{if(!current?.sheet.contains(e.target))putAway()},true);
addEventListener('resize',putAway);
addEventListener('blur',putAway)

