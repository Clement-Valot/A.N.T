import {useEffect,useState} from "react";
import type {ArrivalKind} from "./Arrival";
import {MUSIC} from "./music";
import {drum,hit,horn,metal,snare,tone} from "./synth";

/** Everything heard in the game is computed here: no audio file, no outside request, no licence to follow. */
/** music: the start screen. sounds: the short signals of a game. */
export type SoundPrefs={sounds:boolean;music:boolean};
export type Cue=ArrivalKind|"WIN"|"LOSS"|"DRAW";
type Store=Pick<Storage,"getItem"|"setItem">;
const KEY="ant-son";
export function readPrefs(store:Store|undefined):SoundPrefs{
  try{const saved=JSON.parse(store?.getItem(KEY)??"{}") as Partial<SoundPrefs>|null;return {sounds:saved?.sounds!==false,music:saved?.music!==false};}
  catch{return {sounds:true,music:true};}
}
/** Music before a game only; during a game, only the sounds of the animations. */
export const audible=(prefs:SoundPrefs,playing:boolean)=>playing?prefs.sounds:prefs.music;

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

/** Bar by bar, which is much faster than the whole piece at once. What rings after a bar is added to the next one, and the last flows into the first. */
export async function renderMusic(rate=32000):Promise<AudioBuffer>{
  const bar=Math.round(MUSIC.bar*rate),frames=bar*MUSIC.bars,mix=new Float32Array(frames);
  await Promise.all(Array.from({length:MUSIC.bars},async(_,n)=>{
    const ctx=new OfflineAudioContext(1,Math.round(bar*1.5),rate),out=ctx.createGain();
    out.gain.value=MUSIC.gain;out.connect(ctx.destination);MUSIC.play(ctx,out,n);
    (await ctx.startRendering()).getChannelData(0).forEach((v,i)=>{const at=(n*bar+i)%frames;mix[at]=mix[at]!+v;});
  }));
  const loop=new AudioBuffer({length:frames,numberOfChannels:1,sampleRate:rate});loop.copyToChannel(mix,0);return loop;
}

const VOLUME={music:.34,cues:.5} as const;
/** The player of one page. Browsers only allow sound after a tap: nothing starts before. */
class Player{
  private ctx:AudioContext|null=null;private cues:GainNode|null=null;
  private music:GainNode|"LOADING"|null=null;private piece:Promise<AudioBuffer>|null=null;
  private prefs:SoundPrefs={sounds:true,music:true};private playing=false;
  wake(){
    if(!audible(this.prefs,this.playing))return;
    if(!this.ctx){try{this.ctx=new AudioContext();}catch{return;}this.cues=this.ctx.createGain();this.cues.gain.value=VOLUME.cues;this.cues.connect(this.ctx.destination);}
    if(this.ctx.state!=="running"&&!document.hidden)void this.ctx.resume().catch(()=>{});
    this.level();
  }
  set(prefs:SoundPrefs,playing:boolean){
    this.prefs=prefs;this.playing=playing;if(prefs.music&&!playing)this.prepare();if(!this.ctx)return;
    this.level();if(audible(prefs,playing))this.wake();else void this.ctx.suspend().catch(()=>{});
  }
  hide(hidden:boolean){if(!this.ctx)return;if(hidden)void this.ctx.suspend().catch(()=>{});else this.wake();}
  play(kind:Cue){if(this.ctx?.state==="running"&&this.cues&&this.prefs.sounds&&this.playing)cue(this.ctx,this.cues,kind,this.ctx.currentTime+.03);}
  /** Ready before the first tap, so that the music starts with it. */
  private prepare(){this.piece??=renderMusic();this.piece.catch(()=>{this.piece=null;});return this.piece;}
  private level(){
    const ctx=this.ctx!,volume=this.prefs.music&&!this.playing?VOLUME.music:0;
    if(this.music==="LOADING")return;
    if(this.music){this.music.gain.setTargetAtTime(volume,ctx.currentTime,.3);return;}
    if(!volume)return;
    this.music="LOADING";
    this.prepare().then(buffer=>{
      const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;gain.gain.value=0;
      source.connect(gain).connect(ctx.destination);source.start();this.music=gain;this.level();
    }).catch(()=>{this.music=null;});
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
