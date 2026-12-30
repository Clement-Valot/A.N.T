import {hit,tone} from "./synth";

/** The music of the start screen, computed on the device like every other sound. Composed for this game. */
const midi=(note:number)=>440*2**((note-69)/12);
/** A tune as [note, beats]; 0 is a rest. Every bar lasts four beats. */
type Tune=readonly (readonly [number,number])[];
type Bar=readonly [bass:number,...chord:number[]];
const ARCADE_BEAT=60/126,ARCADE_BARS:readonly Bar[]=(()=>{
  const A:Bar=[45,69,72,76],F:Bar=[41,65,69,72],C:Bar=[48,67,72,76],G:Bar=[43,67,71,74],E:Bar=[40,64,68,71],Em:Bar=[40,64,67,71];
  return [A,F,C,G,A,F,C,E,F,G,Em,A,F,G,A,E];
})();
export const ARCADE_TUNE:Tune=[
  [69,.5],[72,.5],[76,1],[74,.5],[72,.5],[76,1], [77,1],[76,.5],[72,.5],[69,2], [67,.5],[72,.5],[76,1],[74,.5],[72,.5],[79,1], [74,1.5],[76,.5],[74,1],[71,1],
  [69,.5],[72,.5],[76,1],[74,.5],[72,.5],[76,1], [77,1],[76,.5],[77,.5],[81,2], [79,1],[76,.5],[72,.5],[76,1],[79,1], [80,1.5],[76,.5],[71,2],
  [81,1],[77,.5],[81,.5],[84,1],[81,1], [83,1],[79,.5],[83,.5],[86,1],[83,1], [79,1],[76,.5],[79,.5],[83,1],[79,1], [81,3],[0,1],
  [72,.5],[77,.5],[81,1],[79,.5],[77,.5],[76,1], [74,1],[79,1],[77,.5],[74,.5],[71,1], [72,1],[76,.5],[72,.5],[69,2], [71,.5],[76,.5],[80,.5],[83,.5],[80,1],[76,1]
];
/** Each bar with its own notes of the tune: a note never crosses a bar line. */
const TUNE_BARS:(readonly [note:number,beat:number,length:number])[][]=ARCADE_BARS.map(()=>[]);
{let beat=0;for(const [note,length] of ARCADE_TUNE){if(note)TUNE_BARS[Math.floor(beat/4)]!.push([note,beat%4,length]);beat+=length;}}
/** One bar of an old console: square waves, quick arpeggios, a triangle bass and noise for drums. */
function arcadeBar(ctx:BaseAudioContext,out:AudioNode,bar:number){
  const at=(beat:number)=>beat*ARCADE_BEAT,[bass,...chord]=ARCADE_BARS[bar]!;
  const chip=(note:number,beat:number,beats:number,gain:number,wave:OscillatorType,cutoff:number)=>{
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain(),from=at(beat),to=at(beat+beats);
    osc.type=wave;osc.frequency.value=midi(note);filter.type="lowpass";filter.frequency.value=cutoff;
    level.gain.setValueAtTime(0,from);level.gain.linearRampToValueAtTime(gain,from+.005);level.gain.linearRampToValueAtTime(gain*.6,Math.max(from+.006,to-.03));level.gain.linearRampToValueAtTime(0,to);
    osc.connect(filter).connect(level).connect(out);osc.start(from);osc.stop(to+.01);
  };
  for(let i=0;i<8;i++)chip(bass+(i%4===3?12:0),i/2,.42,.2,"triangle",1600);
  for(let i=0;i<16;i++)chip(chord[i%3]!,i/4,.2,.028,"square",2600);
  for(const beat of [0,2])tone(ctx,out,150,at(beat),.16,{wave:"triangle",attack:.002,gain:.34,to:45});
  for(const beat of [1,3])hit(ctx,out,at(beat),.12,.12,1900,.5);
  for(let i=0;i<8;i++)hit(ctx,out,at(i/2),.03,i%2?.05:.03,7000,.7,"highpass");
  for(const [note,beat,length] of TUNE_BARS[bar]!){chip(note,beat,length*.92,.085,"square",3200);chip(note,beat+.25,length*.7,.022,"square",2200);}
}

/** Seconds in a bar, number of bars, and the loudness. */
export const MUSIC={bar:ARCADE_BEAT*4,bars:ARCADE_BARS.length,gain:.62,play:arcadeBar};
