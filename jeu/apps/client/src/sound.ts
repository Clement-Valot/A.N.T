import {useEffect,useState} from "react";
import type {ArrivalKind} from "./Arrival";
import {MUSIC,trackOf,type TrackId} from "./music";
import {drum,hit,horn,metal,noise,snare,tone} from "./synth";

/** Everything heard in the game is computed here: no audio file, no outside request, no licence to follow. */
export type SoundPrefs={sounds:boolean;music:boolean;/** Absent: the first piece. */track?:TrackId};
export type Cue=ArrivalKind|"WIN"|"LOSS"|"DRAW";
type Store=Pick<Storage,"getItem"|"setItem">;
const KEY="ant-son";
export function readPrefs(store:Store|undefined):SoundPrefs{
  try{const saved=JSON.parse(store?.getItem(KEY)??"{}") as Partial<SoundPrefs>|null;return {sounds:saved?.sounds!==false,music:saved?.music!==false,...(saved?.track?{track:trackOf(saved.track)}:{})};}
  catch{return {sounds:true,music:true};}
}
export const silent=(prefs:SoundPrefs)=>!prefs.sounds&&!prefs.music;

/** Short signals, one for each arrival and for the end of a round. */
export function cue(ctx:BaseAudioContext,out:AudioNode,kind:Cue,at:number){
  switch(kind){
    case "MARKET":[0,.12,.26].forEach((d,i)=>{drum(ctx,out,at+d,.5-i*.08);hit(ctx,out,at+d,.12,.22,500);});metal(ctx,out,at+.42,.1,1.3);return;
    case "BUILD":[0,.24,.48].forEach((d,i)=>metal(ctx,out,at+d,.2,1+i*.06));return;
    case "MILITARY":for(let i=0;i<14;i++)snare(ctx,out,at+i*.065,.08+i*.012);snare(ctx,out,at+.95,.34);drum(ctx,out,at+.95,.6);return;
    case "ACCUSATION":tone(ctx,out,73.4,at,1.5,{wave:"sawtooth",attack:.02,gain:.3,cutoff:420});tone(ctx,out,77.8,at+.02,1.5,{wave:"sawtooth",attack:.02,gain:.24,cutoff:420});tone(ctx,out,880,at,.9,{wave:"sine",attack:.3,gain:.05});return;
    case "PREPARATION":case "STRATEGIST":[0,.2].forEach((d,i)=>drum(ctx,out,at+d,.4+i*.1));horn(ctx,out,220,at+.2,.7,.14);return;
    case "TRUTH":drum(ctx,out,at,.6);drum(ctx,out,at+.6,.6);tone(ctx,out,73.4,at,1.8,{wave:"sawtooth",attack:.3,gain:.24,cutoff:420});return;
    case "POWER":tone(ctx,out,147,at,.9,{wave:"sawtooth",attack:.4,gain:.18,cutoff:1400,to:587});metal(ctx,out,at+.75,.1,2);return;
    case "WIN":[293.7,349.2,440,587.3].forEach((f,i)=>horn(ctx,out,f,at+i*.17,i===3?1.3:.32,.26));drum(ctx,out,at+.51,.55);return;
    case "LOSS":[293.7,261.6,220,146.8].forEach((f,i)=>horn(ctx,out,f,at+i*.26,i===3?1.4:.4,.22));drum(ctx,out,at+.78,.45);return;
    case "DRAW":horn(ctx,out,220,at,.7,.2);horn(ctx,out,220,at+.4,.9,.2);
  }
}

/** Seconds before each loop starts again. */
export const AMBIENCE_SECONDS=16;
function insects(ctx:BaseAudioContext,out:AudioNode,start:number){
  for(const [at,pitch,n] of [[1.4,4100,9],[5.2,4600,6],[8.1,4100,12],[12.6,4900,7]] as const)
    for(let i=0;i<n;i++)tone(ctx,out,pitch,start+at+i*.075,.05,{wave:"sine",attack:.012,gain:.012,cutoff:8000});
}
/** Wind in the leaves: one endless source. */
function wind(ctx:BaseAudioContext,out:AudioNode,start:number,length:number){
  const air=ctx.createBufferSource(),band=ctx.createBiquadFilter(),level=ctx.createGain(),sway=ctx.createOscillator(),depth=ctx.createGain();
  air.buffer=noise(ctx,length);air.loop=true;band.type="bandpass";band.frequency.value=420;band.Q.value=.7;level.gain.value=.16;
  sway.frequency.value=2/length;depth.gain.value=.08;sway.connect(depth).connect(level.gain);
  air.connect(band).connect(level).connect(out);air.start(start);sway.start(start);
}
type LoopId="ambience"|TrackId;
/** Rendered twice in a row, and only the second pass is kept: the end then flows into the beginning. */
export async function renderLoop(kind:LoopId,rate=32000):Promise<AudioBuffer>{
  const frames=Math.round((kind==="ambience"?AMBIENCE_SECONDS:MUSIC[kind].seconds)*rate),length=frames/rate,ctx=new OfflineAudioContext(1,frames*2,rate);
  if(kind==="ambience"){wind(ctx,ctx.destination,0,length);insects(ctx,ctx.destination,0);insects(ctx,ctx.destination,length);}
  else{const out=ctx.createGain();out.gain.value=MUSIC[kind].gain;out.connect(ctx.destination);MUSIC[kind].play(ctx,out,0);MUSIC[kind].play(ctx,out,length);}
  const both=await ctx.startRendering(),loop=new AudioBuffer({length:frames,numberOfChannels:1,sampleRate:rate});
  loop.copyToChannel(both.getChannelData(0).slice(frames),0);return loop;
}

const VOLUME={music:.34,ambience:.5,cues:.5} as const;
/** The player of one page. Browsers only allow sound after a tap: nothing starts before. */
class Player{
  private ctx:AudioContext|null=null;private cues:GainNode|null=null;
  private loops:Partial<Record<LoopId,GainNode|"LOADING">>={};
  private prefs:SoundPrefs={sounds:true,music:true};private playing=false;
  wake(){
    if(!this.playing||silent(this.prefs))return;
    if(!this.ctx){try{this.ctx=new AudioContext();}catch{return;}this.cues=this.ctx.createGain();this.cues.gain.value=VOLUME.cues;this.cues.connect(this.ctx.destination);}
    if(this.ctx.state!=="running"&&!document.hidden)void this.ctx.resume().catch(()=>{});
    this.level();
  }
  set(prefs:SoundPrefs,playing:boolean){
    this.prefs=prefs;this.playing=playing;
    if(this.ctx&&(!playing||silent(prefs)))void this.ctx.suspend().catch(()=>{});else if(this.ctx)this.wake();
  }
  hide(hidden:boolean){if(!this.ctx)return;if(hidden)void this.ctx.suspend().catch(()=>{});else this.wake();}
  play(kind:Cue){if(this.ctx?.state==="running"&&this.cues&&this.prefs.sounds&&this.playing)cue(this.ctx,this.cues,kind,this.ctx.currentTime+.03);}
  private level(){const chosen=trackOf(this.prefs.track);for(const id of Object.keys(MUSIC) as TrackId[])this.loop(id,this.prefs.music&&id===chosen?VOLUME.music:0);this.loop("ambience",this.prefs.sounds?VOLUME.ambience:0);}
  private loop(kind:LoopId,volume:number){
    const ctx=this.ctx!,known=this.loops[kind];
    if(known==="LOADING")return;
    if(known){known.gain.setTargetAtTime(volume,ctx.currentTime,.3);return;}
    if(!volume)return;
    this.loops[kind]="LOADING";
    renderLoop(kind).then(buffer=>{
      const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;gain.gain.value=0;
      source.connect(gain).connect(ctx.destination);source.start();this.loops[kind]=gain;this.level();
    }).catch(()=>{delete this.loops[kind];});
  }
}
const player=new Player();
export const playCue=(kind:Cue)=>player.play(kind);
/** playing: a game is on screen. The choice is kept on this device. */
export function useSound(playing:boolean){
  const [prefs,setPrefs]=useState<SoundPrefs>(()=>readPrefs(globalThis.localStorage));
  useEffect(()=>{player.set(prefs,playing);},[prefs,playing]);
  useEffect(()=>{
    const wake=()=>player.wake(),hide=()=>player.hide(document.hidden);
    for(const type of ["pointerup","click","keydown"])addEventListener(type,wake,true);
    document.addEventListener("visibilitychange",hide);
    return()=>{for(const type of ["pointerup","click","keydown"])removeEventListener(type,wake,true);document.removeEventListener("visibilitychange",hide);};
  },[]);
  const change=(next:SoundPrefs)=>{setPrefs(next);try{localStorage.setItem(KEY,JSON.stringify(next));}catch{/* Only this visit remembers it. */}};
  return [prefs,change] as const;
}
