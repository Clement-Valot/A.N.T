import type {GameId,GamePhase,PlayerId} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService} from "./index";
import {MVP_DEADLINE_DURATIONS} from "./deadline-policy";

export interface Clock {now():number;setTimeout(fn:()=>void,ms:number):unknown;clearTimeout(handle:unknown):void}
export const systemClock:Clock={now:()=>Date.now(),setTimeout:(fn,ms)=>globalThis.setTimeout(fn,ms),clearTimeout:h=>globalThis.clearTimeout(h as ReturnType<typeof setTimeout>)};
export type TimeoutPolicy=Partial<Record<GamePhase,number>>;
/** Historical alias. The relative scheduler remains unwired; Lot B must use persisted windows. */
export const PROTOTYPE_TIMEOUTS:TimeoutPolicy=MVP_DEADLINE_DURATIONS;

type Key=`${string}:${string}`;
export class TimeoutScheduler {
 private handles=new Map<Key,unknown>();
 constructor(private readonly service:AuthoritativeGameService,private readonly clock:Clock=systemClock,private readonly policy:TimeoutPolicy=PROTOTYPE_TIMEOUTS){}
 arm(gameId:GameId,playerId:PlayerId,phase:GamePhase){
   this.cancel(gameId,playerId);const ms=this.policy[phase];if(ms===undefined)return;
   // Capture the accusation round without mutation; fallback occurs only when
   // the existing deadline fires, and cannot affect a subsequent window.
   const window=phase==="ACCUSATION_WINDOW"?this.service.view(gameId,playerId).then(view=>view?.phase===phase?{phase,round:view.round}:undefined).catch(()=>undefined):undefined;
   const key=this.key(gameId,playerId);this.handles.set(key,this.clock.setTimeout(()=>{
     this.handles.delete(key);
     if(window)void window.then(expected=>{if(expected)void this.service.applyTimeout(gameId,playerId,expected);});
     else void this.service.applyTimeout(gameId,playerId);
   },ms));
 }
 cancel(gameId:GameId,playerId:PlayerId){const key=this.key(gameId,playerId),h=this.handles.get(key);if(h!==undefined){this.clock.clearTimeout(h);this.handles.delete(key);}}
 cancelGame(gameId:GameId){for(const key of [...this.handles.keys()])if(key.startsWith(`${gameId}:`)){const h=this.handles.get(key);if(h!==undefined)this.clock.clearTimeout(h);this.handles.delete(key);}}
 private key(g:GameId,p:PlayerId):Key{return `${g}:${p}`;}
}
