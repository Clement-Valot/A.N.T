/** The few instruments every sound of the game is made of. */
type Tone={wave?:OscillatorType;attack?:number;gain:number;cutoff?:number;to?:number};
export function tone(ctx:BaseAudioContext,out:AudioNode,freq:number,at:number,length:number,{wave="triangle",attack=.02,gain,cutoff=4000,to}:Tone){
  const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
  osc.type=wave;osc.frequency.setValueAtTime(freq,at);if(to)osc.frequency.exponentialRampToValueAtTime(to,at+length);
  filter.type="lowpass";filter.frequency.value=cutoff;
  level.gain.setValueAtTime(0,at);level.gain.linearRampToValueAtTime(gain,at+attack);level.gain.exponentialRampToValueAtTime(.0004,at+length);
  osc.connect(filter).connect(level).connect(out);osc.start(at);osc.stop(at+length+.02);
}
/** A held chord note: rises, stays, fades. */
export function held(ctx:BaseAudioContext,out:AudioNode,freq:number,at:number,length:number,gain:number,cutoff:number){
  for(const detune of [-5,5]){
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
    osc.type="sawtooth";osc.frequency.value=freq;osc.detune.value=detune;filter.type="lowpass";filter.frequency.value=cutoff;
    level.gain.setValueAtTime(0,at);level.gain.linearRampToValueAtTime(gain,at+length*.35);level.gain.setValueAtTime(gain,at+length*.7);level.gain.linearRampToValueAtTime(0,at+length*1.15);
    osc.connect(filter).connect(level).connect(out);osc.start(at);osc.stop(at+length*1.2);
  }
}
const noises=new WeakMap<BaseAudioContext,AudioBuffer>();
export function noise(ctx:BaseAudioContext,seconds=2){
  const known=noises.get(ctx);if(known)return known;
  const buffer=ctx.createBuffer(1,Math.round(seconds*ctx.sampleRate),ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  noises.set(ctx,buffer);return buffer;
}
export function hit(ctx:BaseAudioContext,out:AudioNode,at:number,length:number,gain:number,frequency:number,q=1,type:BiquadFilterType="bandpass"){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
  source.buffer=noise(ctx);source.loop=true;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
  level.gain.setValueAtTime(gain,at);level.gain.exponentialRampToValueAtTime(.0004,at+length);
  source.connect(filter).connect(level).connect(out);source.start(at,Math.random()*1.5);source.stop(at+length+.02);
}
export const drum=(ctx:BaseAudioContext,out:AudioNode,at:number,gain:number)=>{tone(ctx,out,92,at,.55,{wave:"sine",attack:.004,gain,to:42});hit(ctx,out,at,.05,gain*.3,900);};
export const metal=(ctx:BaseAudioContext,out:AudioNode,at:number,gain:number,pitch=1)=>{for(const [f,g] of [[523,1],[1187,.6],[1963,.35],[2911,.2]] as const)tone(ctx,out,f*pitch,at,.42,{wave:"sine",attack:.002,gain:gain*g,cutoff:9000});hit(ctx,out,at,.04,gain,3200);};
export const snare=(ctx:BaseAudioContext,out:AudioNode,at:number,gain:number)=>{hit(ctx,out,at,.11,gain,2100,.6);tone(ctx,out,190,at,.08,{wave:"triangle",attack:.002,gain:gain*.5});};
export const horn=(ctx:BaseAudioContext,out:AudioNode,freq:number,at:number,length:number,gain:number)=>{tone(ctx,out,freq,at,length,{wave:"sawtooth",attack:.07,gain,cutoff:950});tone(ctx,out,freq/2,at,length,{wave:"triangle",attack:.07,gain:gain*.6,cutoff:700});};
