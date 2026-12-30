import {useEffect,useState} from "react";
import type {ArrivalKind} from "./Arrival";

/** Everything heard in the game is computed here: no audio file, no outside request, no licence to follow. */
export type SoundPrefs={sounds:boolean;music:boolean};
export type Cue=ArrivalKind|"WIN"|"LOSS"|"DRAW";
type Store=Pick<Storage,"getItem"|"setItem">;
const KEY="ant-son";
export function readPrefs(store:Store|undefined):SoundPrefs{
  try{const saved=JSON.parse(store?.getItem(KEY)??"{}") as Partial<SoundPrefs>|null;return {sounds:saved?.sounds!==false,music:saved?.music!==false};}
  catch{return {sounds:true,music:true};}
}
export const silent=(prefs:SoundPrefs)=>!prefs.sounds&&!prefs.music;

type Tone={wave?:OscillatorType;attack?:number;gain:number;cutoff?:number;to?:number};
function tone(ctx:BaseAudioContext,out:AudioNode,freq:number,at:number,length:number,{wave="triangle",attack=.02,gain,cutoff=4000,to}:Tone){
  const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
  osc.type=wave;osc.frequency.setValueAtTime(freq,at);if(to)osc.frequency.exponentialRampToValueAtTime(to,at+length);
  filter.type="lowpass";filter.frequency.value=cutoff;
  level.gain.setValueAtTime(0,at);level.gain.linearRampToValueAtTime(gain,at+attack);level.gain.exponentialRampToValueAtTime(.0004,at+length);
  osc.connect(filter).connect(level).connect(out);osc.start(at);osc.stop(at+length+.02);
}
/** A held chord note: rises, stays, fades. */
function held(ctx:BaseAudioContext,out:AudioNode,freq:number,at:number,length:number,gain:number,cutoff:number){
  for(const detune of [-5,5]){
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
    osc.type="sawtooth";osc.frequency.value=freq;osc.detune.value=detune;filter.type="lowpass";filter.frequency.value=cutoff;
    level.gain.setValueAtTime(0,at);level.gain.linearRampToValueAtTime(gain,at+length*.35);level.gain.setValueAtTime(gain,at+length*.7);level.gain.linearRampToValueAtTime(0,at+length*1.15);
    osc.connect(filter).connect(level).connect(out);osc.start(at);osc.stop(at+length*1.2);
  }
}
const noises=new WeakMap<BaseAudioContext,AudioBuffer>();
function noise(ctx:BaseAudioContext,seconds=2){
  const known=noises.get(ctx);if(known)return known;
  const buffer=ctx.createBuffer(1,Math.round(seconds*ctx.sampleRate),ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  noises.set(ctx,buffer);return buffer;
}
function hit(ctx:BaseAudioContext,out:AudioNode,at:number,length:number,gain:number,frequency:number,q=1,type:BiquadFilterType="bandpass"){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
  source.buffer=noise(ctx);source.loop=true;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
  level.gain.setValueAtTime(gain,at);level.gain.exponentialRampToValueAtTime(.0004,at+length);
  source.connect(filter).connect(level).connect(out);source.start(at,Math.random()*1.5);source.stop(at+length+.02);
}
const drum=(ctx:BaseAudioContext,out:AudioNode,at:number,gain:number)=>{tone(ctx,out,92,at,.55,{wave:"sine",attack:.004,gain,to:42});hit(ctx,out,at,.05,gain*.3,900);};
const metal=(ctx:BaseAudioContext,out:AudioNode,at:number,gain:number,pitch=1)=>{for(const [f,g] of [[523,1],[1187,.6],[1963,.35],[2911,.2]] as const)tone(ctx,out,f*pitch,at,.42,{wave:"sine",attack:.002,gain:gain*g,cutoff:9000});hit(ctx,out,at,.04,gain,3200);};
const snare=(ctx:BaseAudioContext,out:AudioNode,at:number,gain:number)=>{hit(ctx,out,at,.11,gain,2100,.6);tone(ctx,out,190,at,.08,{wave:"triangle",attack:.002,gain:gain*.5});};
const horn=(ctx:BaseAudioContext,out:AudioNode,freq:number,at:number,length:number,gain:number)=>{tone(ctx,out,freq,at,length,{wave:"sawtooth",attack:.07,gain,cutoff:950});tone(ctx,out,freq/2,at,length,{wave:"triangle",attack:.07,gain:gain*.6,cutoff:700});};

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

const BEAT=60/66,BAR=BEAT*4;
export const LOOP={music:BAR*8,ambience:16} as const;
/** Eight slow bars in D minor: low strings, distant drums, a horn call in the second half. */
function music(ctx:BaseAudioContext,out:AudioNode,start:number){
  const D=73.42,hz=(semitones:number)=>D*2**(semitones/12);
  const bars=[[0,7,15],[0,7,15],[-4,3,12],[-5,2,10],[0,7,15],[3,10,19],[-4,3,12],[-5,2,11]];
  bars.forEach((chord,bar)=>{
    const at=start+bar*BAR;
    chord.forEach((n,i)=>held(ctx,out,i?hz(n)*2:hz(n),at,BAR,i?.05:.08,i?1100:420));
    drum(ctx,out,at,.34);drum(ctx,out,at+BEAT*2.5,.16);drum(ctx,out,at+BEAT*3,.2);
    if(bar%4===3)for(let i=0;i<6;i++)snare(ctx,out,at+BEAT*3+i*BEAT/6,.018+i*.005);
  });
  const call:[number,number,number][]=[[16,24,1],[17,27,1],[18,31,2],[20,34,1.5],[21.5,31,.5],[22,27,2],[24,27,1],[25,24,1],[26,20,2],[28,21,2],[30,19,2]];
  for(const [beat,n,length] of call)horn(ctx,out,hz(n),start+beat*BEAT,length*BEAT*1.1,.075);
}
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
/** Rendered twice in a row, and only the second pass is kept: the end then flows into the beginning. */
export async function renderLoop(kind:keyof typeof LOOP,rate=32000):Promise<AudioBuffer>{
  const frames=Math.round(LOOP[kind]*rate),length=frames/rate,ctx=new OfflineAudioContext(1,frames*2,rate);
  if(kind==="music"){music(ctx,ctx.destination,0);music(ctx,ctx.destination,length);}
  else{wind(ctx,ctx.destination,0,length);insects(ctx,ctx.destination,0);insects(ctx,ctx.destination,length);}
  const both=await ctx.startRendering(),loop=new AudioBuffer({length:frames,numberOfChannels:1,sampleRate:rate});
  loop.copyToChannel(both.getChannelData(0).slice(frames),0);return loop;
}

const VOLUME={music:.34,ambience:.5,cues:.5} as const;
/** The player of one page. Browsers only allow sound after a tap: nothing starts before. */
class Player{
  private ctx:AudioContext|null=null;private cues:GainNode|null=null;
  private loops:Partial<Record<keyof typeof LOOP,GainNode|"LOADING">>={};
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
  private level(){this.loop("music",this.prefs.music?VOLUME.music:0);this.loop("ambience",this.prefs.sounds?VOLUME.ambience:0);}
  private loop(kind:keyof typeof LOOP,volume:number){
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
