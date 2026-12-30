import {drum,held,hit,horn,snare,tone} from "./synth";

/** The pieces of music, computed on the device like every other sound. All composed for this game. */
export const TRACKS=[
  {id:"VEILLE",name:"Veille d’armes",note:"Lente et grave"},
  {id:"MARCHE",name:"En marche",note:"Plus claire, au pas"},
  {id:"ARCADE",name:"Arcade",note:"Rétro, vieux jeu vidéo"}
] as const;
export type TrackId=typeof TRACKS[number]["id"];
export const trackOf=(id:unknown):TrackId=>TRACKS.find(t=>t.id===id)?.id??"VEILLE";

const BEAT=60/66,BAR=BEAT*4;
/** Eight slow bars in D minor: low strings, distant drums, a horn call in the second half. */
function veille(ctx:BaseAudioContext,out:AudioNode,start:number){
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

const midi=(note:number)=>440*2**((note-69)/12);
/** A tune as [note, beats]; 0 is a rest. Every bar lasts four beats. */
type Tune=readonly (readonly [number,number])[];
type Bar=readonly [bass:number,...chord:number[]];
const MARCH_BEAT=60/104,MARCH_BARS:readonly Bar[]=(()=>{
  const D:Bar=[38,62,66,69],F:Bar=[42,62,66,69],G:Bar=[43,62,67,71],B:Bar=[47,62,66,71],A:Bar=[45,61,64,69];
  return [D,D,G,D,B,G,A,A,D,F,G,B,G,A,D,A];
})();
export const MARCH_TUNE:Tune=[
  [69,1],[74,1],[78,1],[76,.5],[74,.5], [76,1.5],[78,.5],[74,2], [71,1],[74,1],[79,1],[78,.5],[76,.5], [78,3],[0,1],
  [78,1],[76,.5],[74,.5],[71,2], [79,1],[78,.5],[76,.5],[74,2], [76,1],[78,.5],[79,.5],[76,1],[73,1], [69,3],[0,1],
  [69,1],[74,1],[78,1],[81,1], [81,1.5],[79,.5],[78,2], [79,1],[83,1],[81,.5],[79,.5],[76,1], [78,1.5],[76,.5],[74,2],
  [71,1],[74,1],[79,1],[78,.5],[76,.5], [76,1],[78,.5],[76,.5],[73,1],[69,1], [74,3],[0,1], [0,2],[69,.5],[71,.5],[73,1]
];
/** Sixteen bars in D major, at a walking pace: plucked bass, wooden chords, a whistled tune. */
function marche(ctx:BaseAudioContext,out:AudioNode,start:number){
  const at=(beat:number)=>start+beat*MARCH_BEAT;
  MARCH_BARS.forEach(([bass,...chord],bar)=>{
    const b=bar*4,pluck=(beat:number,note:number)=>tone(ctx,out,midi(note),at(b+beat),.5,{wave:"triangle",attack:.006,gain:.3,cutoff:900});
    pluck(0,bass);pluck(2,bass+(bar%2?7:12));if(bar%4===3)pluck(3.5,bass+5);
    for(const beat of [1,1.5,3])for(const note of chord)tone(ctx,out,midi(note),at(b+beat),.28,{wave:"sine",attack:.004,gain:.07});
    drum(ctx,out,at(b),.2);drum(ctx,out,at(b+2),.13);
    for(const beat of [1,3])snare(ctx,out,at(b+beat),.05);for(const beat of [1.5,3.5,3.75])snare(ctx,out,at(b+beat),.02);
    if(bar>=8)for(const note of chord)held(ctx,out,midi(note-12),at(b),MARCH_BEAT*4,.012,900);
  });
  let beat=0;
  for(const [note,length] of MARCH_TUNE){
    if(note){const seconds=length*MARCH_BEAT;tone(ctx,out,midi(note),at(beat),seconds*1.25+.12,{wave:"sine",attack:.045,gain:.17});tone(ctx,out,midi(note+12),at(beat),seconds*.8,{wave:"sine",attack:.05,gain:.018});tone(ctx,out,midi(note),at(beat),seconds*1.1,{wave:"triangle",attack:.03,gain:.05,cutoff:1800});}
    beat+=length;
  }
}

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
/** An old console: square waves, quick arpeggios, a triangle bass and noise for drums. */
function arcade(ctx:BaseAudioContext,out:AudioNode,start:number){
  const at=(beat:number)=>start+beat*ARCADE_BEAT;
  const chip=(note:number,beat:number,beats:number,gain:number,wave:OscillatorType,cutoff:number)=>{
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain(),from=at(beat),to=at(beat+beats);
    osc.type=wave;osc.frequency.value=midi(note);filter.type="lowpass";filter.frequency.value=cutoff;
    level.gain.setValueAtTime(0,from);level.gain.linearRampToValueAtTime(gain,from+.005);level.gain.linearRampToValueAtTime(gain*.6,Math.max(from+.006,to-.03));level.gain.linearRampToValueAtTime(0,to);
    osc.connect(filter).connect(level).connect(out);osc.start(from);osc.stop(to+.01);
  };
  ARCADE_BARS.forEach(([bass,...chord],bar)=>{
    const b=bar*4;
    for(let i=0;i<8;i++)chip(bass+(i%4===3?12:0),b+i/2,.42,.2,"triangle",1600);
    for(let i=0;i<16;i++)chip(chord[i%3]!,b+i/4,.2,.028,"square",2600);
    for(const beat of [0,2])tone(ctx,out,150,at(b+beat),.16,{wave:"triangle",attack:.002,gain:.34,to:45});
    for(const beat of [1,3])hit(ctx,out,at(b+beat),.12,.12,1900,.5);
    for(let i=0;i<8;i++)hit(ctx,out,at(b+i/2),.03,i%2?.05:.03,7000,.7,"highpass");
  });
  let beat=0;
  for(const [note,length] of ARCADE_TUNE){if(note){chip(note,beat,length*.92,.085,"square",3200);chip(note,beat+.25,length*.7,.022,"square",2200);}beat+=length;}
}

/** Length in seconds, and gain that brings the three pieces to the same loudness. */
export const MUSIC:Record<TrackId,{seconds:number;gain:number;play:(ctx:BaseAudioContext,out:AudioNode,start:number)=>void}>={
  VEILLE:{seconds:BAR*8,gain:1,play:veille},
  MARCHE:{seconds:MARCH_BEAT*64,gain:.86,play:marche},
  ARCADE:{seconds:ARCADE_BEAT*64,gain:.62,play:arcade}
};
