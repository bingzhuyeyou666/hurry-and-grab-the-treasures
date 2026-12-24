/* Original offline sound design for Archipelago Pursuit. No samples, network or game logic. */
export const DEFAULT_VOLUME = .32;
export const CUE_SECONDS = Object.freeze({
  pickup:.21, use:.33, collision:.29, stopped:.19, stalled:.48, restart:.43, swap:.38,
  confirm:.13, warning:.30, tick:.14, final:.27, success:.44, failed:.42
});
const PRIORITY = {pickup:2,use:2,collision:2,stopped:2,stalled:3,restart:3,swap:3,confirm:1,warning:1,tick:1,final:2,success:3,failed:3};
const REFRACTORY = {pickup:.14,use:.18,collision:.20,stopped:.54,stalled:.38,restart:.27,swap:.36,confirm:.16,warning:.8,tick:.59,final:.46,success:.6,failed:.6};
const ENGINES = {
  // Hz at idle, speed span, throttle lift, harmonics, loaded color, airflow band, gain.
  air:   {base:48, span:42, lift:6, partials:[1,.48,.18,.05,.18,.03,.10], color:540, breath:840, tone:.090, wind:.071, chop:4, depth:.08},
  bike:  {base:76, span:102,lift:19,partials:[1,.72,.47,.31,.25,.17,.14,.08],color:1080, breath:1140,tone:.101, wind:.026, chop:17,depth:.29},
  // Original utility-quad timbre: lower pulse and a tighter sweep than
  // the road motorcycle. Values are a synth design, not engine RPM.
  atv:   {base:57, span:57, lift:11,partials:[1,.54,.45,.24,.11,.06,.035],color:615,breath:800,tone:.103,wind:.029,chop:9,depth:.35},
  truck: {base:35, span:40, lift:9, partials:[1,.60,.44,.09,.12,.02], color:345, breath:480, tone:.115, wind:.028, chop:6,depth:.18},
  ski:   {base:66, span:70, lift:13,partials:[1,.38,.16,.26,.05,.12],color:660, breath:1450,tone:.059, wind:.134, chop:10,depth:.16}
};
const clamp=(x,a=0,b=1)=>Number.isFinite(x) ? Math.max(a, Math.min(x,b)) : a;
const has=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
function noiseBuffer(ctx, seconds, seed) {
  const n=Math.max(1,Math.floor(ctx.sampleRate*seconds)), b=ctx.createBuffer(1,n,ctx.sampleRate), w=b.getChannelData(0);
  let x=seed|0;
  const fade=Math.max(1,Math.floor(ctx.sampleRate*.013));
  for(let i=0;i<n;i++){
    x^=x<<13;x^=x>>>17;x^=x<<5;
    const seam=Math.min(1,i/fade,(n-1-i)/fade);
    w[i]=(((x>>>0) / 4294967295)*2-1)*Math.sin(Math.PI/2*seam);
  }
  return b;
}
function smooth(param, value, time, tau=.026) {
  try {
    if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(time);
    else param.cancelScheduledValues(time);
  } catch (_) {param.cancelScheduledValues(time);}
  param.setTargetAtTime(value,time,tau);
}
function filter(ctx, type, freq, q=.7) {
  const f=ctx.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q; return f;
}
function engine(ctx, destination, profile, noise) {
  const gate=ctx.createGain();gate.gain.value=0;gate.connect(destination);
  const tone=ctx.createOscillator();
  tone.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(profile.partials.length+1),Float32Array.from([0,...profile.partials])));
  tone.frequency.value=profile.base;
  const color=filter(ctx,'lowpass',profile.color);
  const motorLevel=ctx.createGain();motorLevel.gain.value=profile.tone*.48;
  const pulse=ctx.createOscillator();pulse.frequency.value=profile.chop;
  const pulseDepth=ctx.createGain();pulseDepth.gain.value=profile.depth*profile.tone*.40;
  pulse.connect(pulseDepth).connect(motorLevel.gain);
  tone.connect(color).connect(motorLevel).connect(gate);
  const airflow=ctx.createBufferSource();airflow.buffer=noise;airflow.loop=true;
  const breath=filter(ctx,'bandpass',profile.breath,.81);
  const wind=ctx.createGain();wind.gain.value=profile.wind*.35;
  const hush=filter(ctx,'lowpass',profile.breath*1.67,.70);
  airflow.connect(breath).connect(hush).connect(wind).connect(gate);
  const start=ctx.currentTime;
  tone.start(start);pulse.start(start);airflow.start(start,noise.duration*.19);
  return {
    route(on,t){ smooth(gate.gain,on?1:0,t,on?.036:.027) },
    mix(speed,power,reverse,t){
      smooth(tone.frequency,profile.base+profile.span*speed+profile.lift*power-(reverse?4:0),t,.055);
      smooth(color.frequency,profile.color*(.74+speed*.41+power*.25),t,.074);
      smooth(pulse.frequency, profile.chop*(.64+speed*.78+power*.19),t,.095);
      smooth(pulseDepth.gain, profile.depth*profile.tone*(.42+power*.45),t,.056);
      smooth(motorLevel.gain, profile.tone*(.52+speed*.48+power*.19),t,.058);
      smooth(wind.gain, profile.wind*(.23+speed*.58+power*.21),t,.075);
      smooth(breath.frequency,profile.breath*(.72+speed*.63+power*.18),t,.087);
      smooth(hush.frequency,profile.breath*(1.32+speed*.48),t,.087);
    },
    dispose(t){for(const node of [tone,pulse,airflow]){try {node.stop(t);}catch(_){}}}
  };
}

// One reusable, quiet rolling layer on the original sound bus; no cue spam,
// no separate AudioContext, downloads, extra per-frame nodes or simulated slip.
function pickupTires(ctx,destination,noise) {
 const source=ctx.createBufferSource();source.buffer=noise;source.loop=true;
 const low=filter(ctx,'highpass',610,.68),texture=filter(ctx,'bandpass',1060,.70);
 const level=ctx.createGain();level.gain.value=0;
 source.connect(low).connect(texture).connect(level).connect(destination);
 source.start(ctx.currentTime,noise.duration*.37);
 let prior=0;
 return {
  mix(v,t){
   const roll=clamp(v);
   if(Math.abs(roll-prior)<.006&&Boolean(prior)===Boolean(roll))return;
   prior=roll;
   smooth(level.gain,roll>0?.108*Math.pow(roll,.84):0,t,roll>0?.061:.040);
   if(roll>0){
    smooth(texture.frequency,1060+roll*1020,t,.083);
    smooth(source.playbackRate,.68+roll*.51,t,.075);
   }
  },
  dispose(t){try{source.stop(t);}catch(_){}try{level.disconnect();}catch(_){}}
 };
}

/** Low-level deterministic graph. Also works with OfflineAudioContext for regression tests. */
export function createDriveGraph(ctx, {analyzer=false, destination=ctx.destination}={}) {
  const output=ctx.createGain();output.gain.value=0;
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-16; limiter.knee.value=14; limiter.ratio.value=4; limiter.attack.value=.008; limiter.release.value=.14;
  limiter.connect(output);
  const meter=analyzer ? ctx.createAnalyser():null;
  if(meter){meter.fftSize=1024;meter.smoothingTimeConstant=.29;output.connect(meter).connect(destination);}
  else output.connect(destination);
  const wave=meter?new Float32Array(meter.fftSize):null;
  const bins=meter?new Float32Array(meter.frequencyBinCount):null;
  const voices=new Map();
  const frost=noiseBuffer(ctx,2.13,0x324d82b9);
  const foamy=noiseBuffer(ctx,2.71,0x1f7a314d);
  let selected=null,road=null;
  for(const type of Object.keys(ENGINES)){
    if(type!=='atv')voices.set(type,engine(ctx,limiter,ENGINES[type],type==='ski'?foamy:frost));
  }
  const cueNoise=noiseBuffer(ctx,.71,0x4b7cf52b);
  const setMaster=(volume,t=ctx.currentTime) => smooth(output.gain,clamp(volume),t,.021);
  function setDrive(pose,t=ctx.currentTime) {
    const type=has(ENGINES,pose?.type)?pose.type:null;
    // Create the quad voice only when a real ATV becomes the selected
    // audio source. Other vehicles retain their exact startup voice graph.
    if(type==='atv'&&!voices.has(type))voices.set(type,engine(ctx,limiter,ENGINES.atv,frost));
    if(type!==selected){
      for(const [k,track] of voices)if(k===type||k===selected)track.route(k===type,t);
      selected=type;
    }
    voices.get(type)?.mix(clamp(pose.speed),clamp(pose.throttle),!!pose.reverse,t);
    const rolling=type==='truck'?clamp(pose.roadRoll):0;
    if(rolling>0&&!road)road=pickupTires(ctx,limiter,frost);
    road?.mix(rolling,t);
  }
  function cue(name, t=ctx.currentTime, level=1) {
    if(!has(CUE_SECONDS,name))return null;
    const end=t+CUE_SECONDS[name];
    const chord=ctx.createGain();
    chord.gain.value=clamp(level);
    chord.connect(limiter);
    let waiting=0;
    let cutOnce=false;
    const done=()=>{waiting--;if(!waiting)try{chord.disconnect();}catch(_){}};
    function envelope(node, start, duration, amp, a=.013) {
      const env=ctx.createGain();env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(amp,start+Math.min(a,duration*.4));
      env.gain.exponentialRampToValueAtTime(.00015,start+duration*.91);
      env.gain.linearRampToValueAtTime(0,start+duration);
      node.connect(env).connect(chord);
      waiting++;node.onended=done;
      node.start(start);node.stop(start+duration+.002);
    }
    function tone(dur, hz1, hz2, amp, offset=0, type='sine', attack=.013){
      const when=t+offset,o=ctx.createOscillator();o.type=type;
      o.frequency.setValueAtTime(hz1,when);o.frequency.exponentialRampToValueAtTime(hz2,when+dur*.88);
      envelope(o,when,dur,amp,attack);
    }
    function puff(dur, center, amp, offset=0){
      const src=ctx.createBufferSource();src.buffer=cueNoise;
      const f=filter(ctx,'bandpass',center,1.20);
      const envelopeIn=ctx.createGain(); // filter the source before the level envelope
      const start=t+offset;
      src.connect(f).connect(envelopeIn);
      envelopeIn.gain.setValueAtTime(0,start);
      envelopeIn.gain.linearRampToValueAtTime(amp,start+Math.min(.014,dur*.3));
      envelopeIn.gain.exponentialRampToValueAtTime(.00015,start+dur*.94);
      envelopeIn.gain.linearRampToValueAtTime(0,start+dur);
      envelopeIn.connect(chord);
      waiting++;src.onended=done;src.start(start,.03);src.stop(start+dur+.002);
    }
    switch(name) {
      case 'pickup': tone(.105,680,760,.105);tone(.13,980,1060,.102,.068);break;
      case 'use': tone(.16,560,340,.105,0,'triangle');tone(.16,445,420,.09,.092);tone(.14,610,570,.07,.171);break;
      case 'collision': puff(.195,203,.16);tone(.25,108,54,.113,0,'sine',.018);break;
      // Remote hull lost power. A short falling tone, not another crash, win or warning.
      case 'stopped': tone(.17,418,189,.079,0,'triangle',.021);break;
      case 'stalled': puff(.145,190,.154);tone(.23,125,48,.139,0,'triangle',.017);tone(.17,85,48,.103,.17,'triangle');tone(.13,61,36,.078,.31);break;
      case 'restart': puff(.18,370,.063);tone(.205,57,117,.11,0,'triangle');tone(.23,110,166,.104,.171,'triangle');tone(.061,422,448,.063,.32);break;
      case 'swap': tone(.199,278,290,.076);tone(.188,420,443,.105,.051,'triangle');tone(.188,646,630,.094,.117);break;
      case 'confirm': tone(.11,482,505,.098);break;
      case 'warning': tone(.15,560,552,.12);tone(.136,560,550,.095,.133);break;
      case 'tick': tone(.126,760,718,.108);break;
      case 'final': tone(.19,840,586,.125,0,'triangle');tone(.15,561,540,.061,.097);break;
      case 'success': tone(.213,440,440,.09);tone(.25,554,554,.115,.079);tone(.25,659,702,.095,.172);break;
      case 'failed': tone(.244,300,233,.086,0,'triangle');tone(.22,216,186,.088,.164);break;
    }
    return {name, end, cut(at=ctx.currentTime){
      if(cutOnce)return;
      cutOnce=true;
      smooth(chord.gain,0,at,.007);
      chord.gain.setValueAtTime(0,at+.048);
    }};
  }
  function analyze(){
    if(!meter)return {peak:0,rms:0,bands:{}};
    meter.getFloatTimeDomainData(wave);meter.getFloatFrequencyData(bins);
    let power=0,peak=0;
    for(const f of wave){power+=f*f;peak=Math.max(peak,Math.abs(f));}
    const ranges=[[0,140],[140,500],[500,1800],[1800,6000]];
    const names=['bottom','body','presence','air'];
    const bands={};
    for(let i=0;i<ranges.length;i++){
      let n=0;
      for(let j=0;j<bins.length;j++){
        const hz=j*ctx.sampleRate/meter.fftSize;
        if(hz>=ranges[i][0]&&hz<ranges[i][1]&&Number.isFinite(bins[j]))n+=10**(bins[j]/10);
      }
      bands[names[i]]=Math.sqrt(n);
    }
    return {peak,rms:Math.sqrt(power/wave.length),bands};
  }
  let recorder=null;
  return {setMaster,setDrive,cue,analyze,recordingStream(){
    if(typeof ctx.createMediaStreamDestination!=='function')return null;
    if(!recorder){recorder=ctx.createMediaStreamDestination();output.connect(recorder);}
    return recorder.stream;
  },dispose(){
    const t=ctx.currentTime;
    road?.dispose(t);
    for(const voice of voices.values())voice.dispose(t);
    try{output.disconnect();}catch(_){}
  }};
}

export function createDriveAudio({onStatus, contextFactory}={}) {
  const AudioCtor=globalThis.AudioContext||globalThis.webkitAudioContext;
  const supported=typeof contextFactory==='function'||typeof AudioCtor==='function';
  let ctx=null,graph=null,enabled=false,active=false,unlocked=false,closed=false,volume=DEFAULT_VOLUME, pending=null;
  let pose={type:null,speed:0,throttle:0,reverse:false,roadRoll:0},previous=null,lastDrive=-Infinity;
  let cues=0,lastCue=null,lastWarning=null, current=[];
  const history=Object.create(null);
  const snap=()=>{
    const signal=graph?.analyze()||{peak:0,rms:0,bands:{}};
    return {supported,unlocked,state:closed?'closed':ctx?.state??'idle',enabled,volume,active,type:pose.type,
      power:pose.throttle,roadRoll:active&&enabled&&volume>0&&unlocked&&ctx?.state==='running'?pose.roadRoll:0,voices:current.filter(x=>x.end>(ctx?.currentTime||0)).length,
      loops: Number(!!(active&&enabled&&volume>0&&unlocked&&ctx?.state==='running'&&pose.type)),
      cues,lastCue,lastWarning,...signal};
  };
  function tell(){try{ if(typeof onStatus==='function')onStatus(snap()); }catch(_){}}
  function authorized(){
    return active&&enabled&&unlocked&&!closed&&ctx?.state==='running';
  }
  function resetGate(){
    if(!graph)return;
    graph.setMaster(authorized()?volume:0);
    const desired=authorized()&&volume>0?pose:null;
    graph.setDrive(desired);
    previous=desired;
    lastDrive=ctx.currentTime;
  }
  function update(input={}){
    const v={type:has(ENGINES,input?.type)?input.type:null,
      speed:clamp(input?.speed),throttle:clamp(input?.throttle),reverse:!!input?.reverse,roadRoll:input?.type==='truck'?clamp(input?.roadRoll):0};
    pose=v;
    if(!authorized()||volume<=0)return;
    const t=ctx.currentTime;
    const changeType=previous?.type!==v.type || previous?.reverse!==v.reverse || Boolean(previous?.roadRoll)!==Boolean(v.roadRoll);
    if(!changeType&&(t-lastDrive<.033 || (Math.abs(previous.speed-v.speed)<.009&&Math.abs(previous.throttle-v.throttle)<.009&&Math.abs(previous.roadRoll-v.roadRoll)<.009)))return;
    graph.setDrive(v,t);previous=v;lastDrive=t;
  }
  function clearCues(){
    if(!ctx)return;
    const t=ctx.currentTime;
    for(const group of current)group.cut(t);
    current=[];
  }
  function setSetting({enabled:next,volume:gain}={}){
    const wasEnabled=enabled;
    const wasVolume=volume;
    if(typeof next==='boolean')enabled=next;
    if(Number.isFinite(gain))volume=clamp(gain);
    if(wasEnabled===enabled&&wasVolume===volume)return;
    if(!enabled||volume===0)clearCues();
    resetGate();tell();
  }
  function setActive(on){
    const next=!!on;
    if(next===active)return;
    active=next;
    if(!active)clearCues();
    resetGate();tell();
  }
  async function enableFromGesture(event){
    // Accept a real user activation only. Do not unlock from load, hover, focus or synthetic events.
    if(!supported||!enabled||closed||event?.isTrusted!==true||
       typeof Event==='function'&&!(event instanceof Event)||
       !['click','pointerdown','pointerup','touchend','keydown'].includes(event.type))return false;
    if(ctx?.state==='running'){unlocked=true;return true;}
    if(pending)return pending;
    try {
      if(!ctx){
        ctx=contextFactory?contextFactory():new AudioCtor();
        graph=createDriveGraph(ctx,{analyzer:true});
        ctx.addEventListener?.('statechange',()=>{
          if(ctx?.state==='running'){unlocked=true;resetGate();}
          else clearCues();
          tell();
        });
      }
      pending=(async()=>{
        try{
          await (ctx.state==='running'?Promise.resolve():ctx.resume());
          if(closed)return false;
          unlocked=ctx.state==='running';resetGate();tell();return unlocked;
        } catch(_){return false;}
        finally {pending=null;}
      })();
      return await pending;
    } catch(_){
      try{if(ctx?.state!=='closed') await ctx?.close();}catch(_ignored){}
      ctx=null;graph=null;unlocked=false;return false;
    }
  }
  function play(name, {severity=1}={}){
    if(!authorized()||volume<=0||!has(CUE_SECONDS,name))return false;
    const t=ctx.currentTime;
    current=current.filter(g=>g.end>t);
    if(t-(history[name]??-Infinity)<REFRACTORY[name])return false;
    if(name==='collision'&&current.some(g=>g.name==='stalled'))return false;
    // If the real impact follows immediately, play that clear feedback in
    // preference to layering the remote power-loss tone with it.
    if(name==='stopped'&&current.some(g=>g.name==='collision'||g.name==='stalled'))return false;
    if(name==='collision'||name==='stalled'){
      for(const g of current)if(g.name==='stopped')g.cut(t);
      current=current.filter(g=>g.name!=='stopped');
    }
    if(name==='stalled'){
      for(const g of current)if(g.name==='collision')g.cut(t);
      current=current.filter(g=>g.name!=='collision');
    }
    if(current.length>=3){
      const replace=current.findIndex(g=>PRIORITY[g.name]<PRIORITY[name]);
      if(replace<0)return false;
      const [old]=current.splice(replace,1);old.cut(t);
    }
    if(name==='tick'&&t-(history.warning??-Infinity)<.64)return false;
    const event=graph.cue(name,t+.006,clamp(severity,.3,1));
    if(!event)return false;
    current.push(event);history[name]=t;cues++;lastCue=name;
    return true;
  }
  function countdown(left){
    if(left===null){lastWarning=null;return false;}
    if(!Number.isFinite(left)||left<=0)return false;
    const second=Math.ceil(left);
    if(second>5||lastWarning!==null&&second>=lastWarning||!authorized())return false;
    if(!play(second===1?'final':'tick'))return false;
    lastWarning=second;
    return true;
  }
  async function close(){
    if(closed)return;
    closed=true;clearCues();graph?.dispose();
    if(ctx&&ctx.state!=='closed')try{await ctx.close();}catch(_){}
    tell();
  }
  return {enableFromGesture,setSetting,setActive,update,play,countdown,snapshot:snap,getStatus:snap,close,
    recordingStream:()=> graph&&!closed?graph.recordingStream():null};
}

