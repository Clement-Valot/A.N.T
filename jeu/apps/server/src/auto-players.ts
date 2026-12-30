/** Automatic players: they take their seats' turns at a pace people can follow.
 * What they decide is in auto-brain.ts. */
import type {GameId,GameView,PlayerId} from "../../../packages/protocol/src/index";
import type {Saying} from "../../../packages/protocol/src/talk";
import {ARMIES} from "../../../packages/game-data/src/index";
import {autoDecision,pick,type Random,type RobotWord} from "./auto-brain";
import type {AuthoritativeGameService,GameRepository} from "./index";
import type {Clock} from "./timeouts";

/** What a robot says back, in secret. It may lie about its army. */
export function autoReply(view:GameView,say:Saying,random:Random):Saying|null{
 switch(say.kind){
  case "ALLIANCE":case "TRUCE":case "ATTACK":return {kind:random()<.6?"YES":"NO"};
  case "MY_ARMY":return random()<.5?{kind:"DOUBT"}:claim(view,random);
  case "THINK_ARMY":return {kind:random()<.5?"YES":"DOUBT"};
  default:return null;
 }
}
const claim=(view:GameView,random:Random):Saying=>({kind:"MY_ARMY",armyId:random()<.6&&view.own?view.own.armyId:pick(ARMIES,random)});
/** People must see Market turns go by; elsewhere all robots answer at once, early,
 * so that they do not move the game while somebody is confirming a choice. */
const STEP_MS=500,RETRY_MS=5_000;
/** One purchase every three seconds; time for the announcement of the market; and, when nobody had anything to prepare,
 * time to read the results of the round before. */
export const TURN_MS=3_000,OPENING_MS=3_500,RESULTS_MS=10_000;
/** A reload takes a few seconds; after a minute the others should not wait any more. */
export const AWAY_MS=60_000;

export class AutoPlayers {
 private stopping=false;
 private readonly games=new Map<GameId,readonly PlayerId[]>();
 private readonly timers=new Map<GameId,unknown>();
 private readonly jobs=new Map<GameId,Promise<void>>();
 private readonly changed=new Set<GameId>();
 private readonly words=new Map<string,RobotWord>();
 private readonly voices=new Set<unknown>();
 private readonly away=new Map<GameId,Map<PlayerId,number>>();
 private readonly watched=new Set<GameId>();
 private readonly spokenRound=new Map<GameId,number>();
 private readonly turns=new Map<GameId,{round:number;player:PlayerId|null;at:number}>();
 speak:(gameId:GameId,from:PlayerId,to:PlayerId|null,say:Saying)=>Promise<unknown>=async()=>{};
 constructor(private readonly repo:Pick<GameRepository,"get">,private readonly service:AuthoritativeGameService,
  private readonly clock:Clock,private readonly random:Random,private readonly newId:()=>string){}

 /** Also without any robot: a person who leaves is replaced until they come back. */
 track(gameId:GameId,players:readonly PlayerId[]){this.games.set(gameId,players);this.wake(gameId);}
 /** Robots, then absent people, as long as somebody is still there to play with. */
 private async seats(gameId:GameId):Promise<{robots:readonly PlayerId[];away:PlayerId[]}|undefined>{
  const game=await this.repo.get(gameId);if(!game||game.phase==="GAME_ENDED"){this.forget(gameId);return undefined;}
  const robots=this.games.get(gameId)??[],people=Object.values(game.players).filter(p=>!robots.includes(p.id)),since=this.away.get(gameId)??new Map<PlayerId,number>();
  this.away.set(gameId,since);
  for(const p of people)if(p.isConnected)since.delete(p.id);else if(!since.has(p.id))since.set(p.id,this.clock.now());
  if(!people.some(p=>p.isConnected))return {robots,away:[]};
  const away:PlayerId[]=[];let next=Infinity;
  for(const [id,at] of since){const left=at+AWAY_MS-this.clock.now();if(left<=0)away.push(id);else next=Math.min(next,left);}
  if(next<Infinity&&!this.watched.has(gameId)){this.watched.add(gameId);this.later(next,async()=>{this.watched.delete(gameId);this.wake(gameId);});}
  return {robots,away};
 }
 private word(gameId:GameId,playerId:PlayerId){const key=JSON.stringify([gameId,playerId]);let w=this.words.get(key);if(!w)this.words.set(key,w={spare:new Set()});return w;}
 private later(ms:number,work:()=>Promise<unknown>){
  if(this.stopping)return;
  const handle=this.clock.setTimeout(()=>{this.voices.delete(handle);if(!this.stopping)void work().catch(()=>{});},ms);this.voices.add(handle);
 }
 /** Answers what a person tells one robot in secret. Robots never answer each other. */
 hear(gameId:GameId,from:PlayerId,to:PlayerId|null,say:Saying){
  const robots=this.games.get(gameId);if(!robots||to===null||!robots.includes(to)||robots.includes(from))return;
  this.later(2_000+Math.floor(this.random()*3_000),async()=>{
   const view=await this.service.view(gameId,to);if(!view||view.phase==="GAME_ENDED")return;
   const answer=autoReply(view,say,this.random);if(!answer)return;
   if(answer.kind==="YES"){const w=this.word(gameId,to);if(say.kind==="ATTACK")w.hunt=say.about;else if(say.kind!=="THINK_ARMY")w.spare.add(from);}
   await this.speak(gameId,to,from,answer);
  });
 }
 /** Once a round, one robot starts a conversation with one person. */
 private chat(gameId:GameId,view:GameView){
  if(view.phase!=="PREPARATION"||this.spokenRound.get(gameId)===view.round)return;
  this.spokenRound.set(gameId,view.round);
  const robots=this.games.get(gameId)??[],people=view.players.filter(p=>!robots.includes(p.id)&&p.isConnected).map(p=>p.id);if(!people.length||!robots.length)return;
  const from=pick(robots,this.random),to=pick(people,this.random);
  this.later(9_000+Math.floor(this.random()*8_000),async()=>{
   const mine=await this.service.view(gameId,from);if(!mine||mine.phase==="GAME_ENDED")return;
   const say=pick<Saying>([{kind:"ALLIANCE"},{kind:"TRUCE"},claim(mine,this.random)],this.random);
   if(say.kind==="TRUCE")this.word(gameId,from).spare.add(to);
   await this.speak(gameId,from,to,say);
  });
 }
 /** Call after every commit. */
 wake(gameId:GameId){
  if(!this.games.has(gameId)||this.stopping)return;
  if(this.jobs.has(gameId))this.changed.add(gameId);
  else if(!this.timers.has(gameId))this.schedule(gameId,STEP_MS);
 }
 private schedule(gameId:GameId,ms:number){
  this.timers.set(gameId,this.clock.setTimeout(()=>{
   this.timers.delete(gameId);this.changed.delete(gameId);
   const job=this.play(gameId).catch(()=>RETRY_MS).then(next=>{
    this.jobs.delete(gameId);
    // Someone else may have committed while this pass was running.
    const wait=next??(this.changed.has(gameId)?STEP_MS:undefined);
    if(wait!==undefined&&!this.stopping&&this.games.has(gameId))this.schedule(gameId,wait);
   });
   this.jobs.set(gameId,job);
  },ms));
 }
 /** How long the robot whose turn it is should still wait, so that people can follow. */
 private async patience(gameId:GameId,seats:readonly PlayerId[]):Promise<number>{
  const game=await this.repo.get(gameId);if(!game||(game.phase!=="MARKET"&&game.phase!=="PREPARATION"))return 0;
  const player=game.phase==="MARKET"?game.priorityOrder[game.market.activePlayerIndex]??null:null,known=this.turns.get(gameId),now=this.clock.now();
  if(known?.round!==game.round||known.player!==player)
   this.turns.set(gameId,{round:game.round,player,at:now+(player===null?0:known?.round!==game.round?game.round>1?RESULTS_MS:OPENING_MS:known.player===null?OPENING_MS:TURN_MS)});
  return player!==null&&seats.includes(player)?Math.max(0,this.turns.get(gameId)!.at-now):0;
 }
 /** Returns the delay before looking again, or undefined to wait for a commit. */
 private async play(gameId:GameId):Promise<number|undefined>{
  let moved=false;
  const seats=await this.seats(gameId);if(!seats)return;
  const wait=await this.patience(gameId,[...seats.robots,...seats.away]);if(wait)return wait;
  for(const playerId of [...seats.robots,...seats.away]){
   const substitute=!seats.robots.includes(playerId);
   for(let attempt=0,refused=false;attempt<5;attempt++){
    if(this.stopping)return;
    const view=await this.service.view(gameId,playerId);
    if(!view||view.phase==="GAME_ENDED"){this.forget(gameId);return;}
    this.chat(gameId,view);
    const command=autoDecision(view,playerId,this.random,refused,this.word(gameId,playerId),substitute);
    if(!command)break;
    const result=await this.service.execute({gameId,playerId,commandId:this.newId(),expectedGameVersion:view.gameVersion,command});
    if(!result.ok){if(result.code==="DOMAIN_REJECTED"){if(refused)break;refused=true;}continue;}
    moved=true;
    if(view.phase==="MARKET"||result.view.phase!==view.phase)return STEP_MS;
   }
  }
  return moved?STEP_MS:undefined;
 }
 private forget(gameId:GameId){for(const key of this.words.keys())if(JSON.parse(key)[0]===gameId)this.words.delete(key);this.games.delete(gameId);this.away.delete(gameId);this.spokenRound.delete(gameId);this.turns.delete(gameId);}
 async idle(){while(this.jobs.size)await Promise.all(this.jobs.values());}
 async stop(){
  this.stopping=true;
  for(const handle of this.timers.values())this.clock.clearTimeout(handle);
  for(const handle of this.voices)this.clock.clearTimeout(handle);
  this.voices.clear();this.timers.clear();await this.idle();
 }
}
