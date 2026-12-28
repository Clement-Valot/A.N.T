/** Timers for persisted games. Deadlines live in the snapshot: a restart re-arms
 * them from their original dates (LOCKED 135.C, time offline counts). */
import type {GameId} from "../../../packages/protocol/src/index";
import type {AuthoritativeGameService,GameRepository} from "./index";
import {checkedDeadlineState,decisionPending} from "./deadlines";
import type {Clock} from "./timeouts";

const FIRST_RETRY_MS=1_000,MAX_RETRY_MS=30_000,MAX_TIMEOUT_MS=2_147_483_647;
/** The saved game itself is unusable: retrying cannot help. */
class BlockedGame extends Error {}
export type SchedulerReport=(event:{gameId:GameId;code:string;retryInMs?:number})=>void;

export class PersistentScheduler {
 private active=false;
 private stopping=false;
 private readonly games=new Set<GameId>();
 private readonly blocked=new Set<GameId>();
 private readonly timers=new Map<GameId,{key:string;handle:unknown}>();
 private readonly jobs=new Map<GameId,Promise<void>>();
 private readonly failures=new Map<GameId,number>();
 constructor(private readonly repo:Pick<GameRepository,"get">,private readonly service:AuthoritativeGameService,
  private readonly clock:Clock,private readonly report:SchedulerReport=()=>{}){}

 diagnostics(){return {active:this.active&&!this.stopping,games:this.games.size,timers:this.timers.size,blocked:[...this.blocked]};}
 start(){this.active=true;for(const id of this.games)this.reconcile(id);}
 track(gameId:GameId){this.games.add(gameId);this.reconcile(gameId);}
 /** Call after every accepted commit; it never changes an open window. */
 reconcile(gameId:GameId){if(this.games.has(gameId)&&!this.blocked.has(gameId))this.enqueue(gameId,()=>this.arm(gameId));}

 private cancel(gameId:GameId){const t=this.timers.get(gameId);if(t)this.clock.clearTimeout(t.handle);this.timers.delete(gameId);}
 private schedule(gameId:GameId,key:string,ms:number,action:()=>Promise<void>){
  this.cancel(gameId);
  const timer={key,handle:undefined as unknown};
  timer.handle=this.clock.setTimeout(()=>{
   if(this.timers.get(gameId)!==timer)return;
   this.timers.delete(gameId);this.enqueue(gameId,action);
  },Math.min(ms,MAX_TIMEOUT_MS));
  this.timers.set(gameId,timer);
 }
 private enqueue(gameId:GameId,action:()=>Promise<void>){
  if(!this.active||this.stopping)return;
  const job=(this.jobs.get(gameId)??Promise.resolve())
   .then(async()=>{if(this.stopping)return;await action();this.failures.delete(gameId);})
   .catch(error=>{if(!this.stopping)this.failed(gameId,error);});
  this.jobs.set(gameId,job);
  void job.then(()=>{if(this.jobs.get(gameId)===job)this.jobs.delete(gameId);});
 }
 private failed(gameId:GameId,error:unknown){
  if(error instanceof BlockedGame){
   this.cancel(gameId);this.blocked.add(gameId);this.report({gameId,code:error.message});return;
  }
  // Storage trouble: keep the same deadline and try again. Never log the raw error.
  const count=this.failures.get(gameId)??0;this.failures.set(gameId,count+1);
  const retryInMs=Math.min(FIRST_RETRY_MS*2**Math.min(count,10),MAX_RETRY_MS);
  this.report({gameId,code:"STORAGE_UNAVAILABLE",retryInMs});
  this.schedule(gameId,"retry",retryInMs,()=>this.arm(gameId));
 }
 private async currentWindow(gameId:GameId){
  const game=await this.repo.get(gameId);
  if(!game)return undefined;
  let window;
  try{window=checkedDeadlineState(game)?.window;}
  catch(error){throw new BlockedGame(error instanceof Error?error.message:"INVALID_DEADLINE_STATE");}
  if(game.phase==="GAME_ENDED")this.games.delete(gameId);
  return window?.decisions.some(d=>decisionPending(game,d))?window:undefined;
 }
 private async arm(gameId:GameId){
  const window=await this.currentWindow(gameId);
  if(this.stopping)return;
  if(!window){this.cancel(gameId);return;}
  if(this.timers.get(gameId)?.key===window.id)return;
  this.schedule(gameId,window.id,Math.max(0,window.expiresAt-this.clock.now()),()=>this.expire(gameId,window.id));
 }
 private async expire(gameId:GameId,windowId:string){
  const window=await this.currentWindow(gameId);
  if(window?.id===windowId&&this.clock.now()>=window.expiresAt){
   for(const decision of window.decisions){
    if(this.stopping)return;
    const {status,code}=await this.service.expireDeadline(gameId,windowId,decision.id);
    if(status==="ERROR")throw new BlockedGame(code??"EXPIRATION_REFUSED");
    if(status==="CONFLICT")throw new Error("EXPIRATION_CONFLICT");
    if(status==="STALE"||status==="INELIGIBLE"||status==="NOT_FOUND")break;
   }
  }
  await this.arm(gameId);
 }
 async idle(){while(this.jobs.size)await Promise.all(this.jobs.values());}
 async stop(){
  this.stopping=true;
  for(const id of [...this.timers.keys()])this.cancel(id);
  await this.idle();
 }
}
