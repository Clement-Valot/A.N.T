/** Ready-made messages between the players of one game. Kept in memory only: they
 * are lost if the server restarts, and the game itself never depends on them. */
import {z} from "zod";
import {ARMIES} from "../../../packages/game-data/src/index";
import type {GameId,PlayerId} from "../../../packages/protocol/src/index";
import type {Saying,TalkMessage,TalkRequest,TalkView} from "../../../packages/protocol/src/talk";
import type {ConnectionHub,GameRepository} from "./index";

const id=z.string().min(1).max(128),army=z.enum(ARMIES);
const say=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("MY_ARMY"),armyId:army}).strict(),
 z.object({kind:z.literal("ALLIANCE")}).strict(),z.object({kind:z.literal("TRUCE")}).strict(),z.object({kind:z.literal("DOUBT")}).strict(),
 z.object({kind:z.literal("YES")}).strict(),z.object({kind:z.literal("NO")}).strict(),
 z.object({kind:z.literal("ATTACK"),about:id}).strict(),
 z.object({kind:z.literal("THINK_ARMY"),about:id,armyId:army}).strict(),
]);
const request=z.object({type:z.literal("TALK"),to:id.nullable(),say}).strict();
export const isTalk=(value:unknown)=>typeof value==="object"&&value!==null&&(value as {type?:unknown}).type==="TALK";

export const TALK_LIMIT={count:6,withinMs:20_000};
const KEPT=200,GAMES=200;
export type TalkListener=(gameId:GameId,from:PlayerId,to:PlayerId|null,say:Saying)=>void;
export class TalkRoom {
 private readonly games=new Map<GameId,Map<PlayerId,{next:number;list:TalkView[]}>>();
 private readonly recent=new Map<string,number[]>();
 heard:TalkListener=()=>{};
 constructor(private readonly repo:Pick<GameRepository,"get">,private readonly hub:ConnectionHub,private readonly now:()=>number){}
 /** What this player may read, and nothing about the rest. */
 list(gameId:GameId,playerId:PlayerId):TalkView[]{return [...this.games.get(gameId)?.get(playerId)?.list??[]];}
 sync(gameId:GameId,playerId:PlayerId){this.deliver(gameId,playerId,{type:"TALK",gameId,full:true,messages:this.list(gameId,playerId)});}
 private deliver(gameId:GameId,playerId:PlayerId,message:TalkMessage){try{this.hub.talk(gameId,playerId,message);}catch{/* The close path owns a broken connection. */}}
 async receive(gameId:GameId,from:PlayerId,value:unknown):Promise<boolean>{
  const refuse=(reason:"TOO_FAST"|"INVALID")=>{this.deliver(gameId,from,{type:"TALK_REFUSED",gameId,reason});return false;};
  const parsed=request.safeParse(value),game=await this.repo.get(gameId);
  if(!parsed.success||!game||!game.players[from]||game.phase==="GAME_ENDED")return refuse("INVALID");
  const {to,say}=parsed.data as TalkRequest,about="about" in say?say.about:null;
  if(to!==null&&(to===from||!game.players[to])||about!==null&&(about===from||about===to||!game.players[about]))return refuse("INVALID");
  const key=JSON.stringify([gameId,from]),now=this.now(),recent=(this.recent.get(key)??[]).filter(t=>now-t<TALK_LIMIT.withinMs);
  if(recent.length>=TALK_LIMIT.count)return refuse("TOO_FAST");
  this.recent.set(key,[...recent,now]);
  let logs=this.games.get(gameId);
  if(!logs){
   logs=new Map();this.games.set(gameId,logs);
   if(this.games.size>GAMES){const oldest=this.games.keys().next().value!;this.games.delete(oldest);for(const k of this.recent.keys())if(JSON.parse(k)[0]===oldest)this.recent.delete(k);}
  }
  for(const reader of to===null?Object.keys(game.players):[from,to]){
   const log=logs.get(reader)??{next:1,list:[]};logs.set(reader,log);
   const entry:TalkView={id:log.next++,round:game.round,from,to,say};
   log.list=[...log.list,entry].slice(-KEPT);
   this.deliver(gameId,reader,{type:"TALK",gameId,messages:[entry]});
  }
  this.heard(gameId,from,to,say);
  return true;
 }
}
