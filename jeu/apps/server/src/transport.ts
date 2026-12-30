import {z} from "zod";
import {ARMIES,SPECIAL_ROLES,SOLDIER_ROLE} from "../../../packages/game-data/src/index";
import type {CommandEnvelope,CommandResult,GameId,PlayerId,ServerMessage} from "../../../packages/protocol/src/index";
import type {TalkMessage} from "../../../packages/protocol/src/talk";
import {isTalk,type TalkRoom} from "./talk";
import {AuthoritativeGameService,ConnectionHub,type Connection} from "./index";

const id=z.string().min(1).max(128);
const army=z.enum(ARMIES);
const role=z.enum([SOLDIER_ROLE,...SPECIAL_ROLES]);
const identityDomain=(p:{intelType:"ARMY"|"ROLE";value:unknown})=>p.intelType==="ARMY"?army.safeParse(p.value).success:role.safeParse(p.value).success;
const intelType=z.enum(["FORCE","ROLE","ARMY"]);
const tier=z.enum(["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"]);
const empty=z.object({}).strict();
const command=z.discriminatedUnion("type",[
 z.object({type:z.literal("SELECT_MISSIONS"),payload:z.object({missionIds:z.array(id).length(2)})}),
 z.object({type:z.literal("INTEL_OFFICER_REPLACE_MISSION"),payload:z.object({currentMissionId:id,replacementMissionId:id})}),
 z.object({type:z.literal("STRATEGIST_PLAN_MARKET"),payload:z.object({cardInstanceId:id})}),
 z.object({type:z.literal("SABOTEUR_MARKET_CARD"),payload:z.object({cardInstanceId:id})}),
 z.object({type:z.literal("SABOTEUR_MARKET_PLAYER"),payload:z.object({targetPlayerId:id})}),
 z.object({type:z.literal("SPY_COUNTER_INTEL"),payload:z.object({targetPlayerId:id})}),
 z.object({type:z.literal("DOUBLE_AGENT_COVER"),payload:z.union([
   z.object({intelType:z.enum(["ARMY","ROLE"])}).strict(),
   z.object({intelType:z.enum(["ARMY","ROLE"]),value:z.union([army,role])}).strict().refine(identityDomain,{message:"INVALID_IDENTITY_DOMAIN"})
 ])}),
 z.object({type:z.literal("DOUBLE_AGENT_DISINFORMATION"),payload:z.union([
   z.object({targetPlayerId:id,intelType:z.enum(["ARMY","ROLE"])}).strict(),
   z.object({targetPlayerId:id,intelType:z.enum(["ARMY","ROLE"]),value:z.union([army,role])}).strict().refine(identityDomain,{message:"INVALID_IDENTITY_DOMAIN"})
 ])}),
 z.object({type:z.literal("SPY_CLANDESTINE_INTEL"),payload:z.object({targetPlayerId:id,intelType})}),
 z.object({type:z.literal("GENERAL_ORDER"),payload:z.object({order:z.enum(["ATTACK","DEFENSE","INTEL","EXERCISE"])})}),
 z.object({type:z.literal("DIPLOMAT_PROTECT"),payload:z.object({targetPlayerId:id})}),
 z.object({type:z.literal("SABOTEUR_MILITARY"),payload:z.object({targetPlayerId:id})}),
 z.object({type:z.literal("REPAIR_SABOTAGE"),payload:z.object({stackId:id})}),
 z.object({type:z.literal("PASS_PREPARATION"),payload:empty}),
 z.object({type:z.literal("PURCHASE_MARKET"),payload:z.object({tier,slotIndex:z.number().int().nonnegative(),prerequisiteStackIds:z.array(id),mechanicBypassRequirementIndex:z.number().int().nonnegative().optional()})}),
 z.object({type:z.literal("PASS_MARKET"),payload:empty}),
 z.object({type:z.literal("PROGRAM_MILITARY"),payload:z.object({actionType:z.string().min(1),targetPlayerId:id.optional()})}),
 z.object({type:z.literal("SOLDIER_BOOSTED_ATTACK"),payload:z.object({targetPlayerId:id})}),
 z.object({type:z.literal("SUBMIT_ACCUSATION"),payload:z.object({targetPlayerId:id,accusationType:z.enum(["ARMY","ROLE","BOTH"]),armyId:army.optional(),roleId:role.optional()})}),
 z.object({type:z.literal("PASS_ACCUSATION"),payload:empty}),
 z.object({type:z.literal("STRATEGIST_INTERVENE"),payload:z.object({attackerId:id})}),
 z.object({type:z.literal("STRATEGIST_PASS"),payload:empty}),
 z.object({type:z.literal("SUBMIT_TRUTH"),payload:z.object({guesses:z.array(z.object({targetPlayerId:id,armyId:army,roleId:role}))})})
]);
export const commandEnvelopeSchema=z.object({
 commandId:id,gameId:id,playerId:id,expectedGameVersion:z.number().int().nonnegative(),command
}).strict();

export type SessionPrincipal={gameId:GameId;playerId:PlayerId};
/** Auth/session layer supplies this principal. Never trust playerId/gameId from the WebSocket body. */
export interface SessionAuthenticator {authenticate(request:unknown):Promise<SessionPrincipal|undefined>}

interface DeliverySocket {
 send(data:string,callback?:(error?:Error)=>void):void;
 readonly readyState?:number;
 terminate?():void;
}
const failedSockets=new WeakSet<object>();
/** Terminate this exact transport once. Existing close handlers own presence.
 * No raw error/frame logging; a ws write callback is not a client receipt. */
export function failWebSocket(socket:Pick<DeliverySocket,"readyState"|"terminate">){
 if(failedSockets.has(socket)||socket.readyState===2||socket.readyState===3)return;
 failedSockets.add(socket);
 try{socket.terminate?.();}catch{console.error("WEBSOCKET_TERMINATION_FAILED");}
}
export class JsonSocketConnection implements Connection {
 constructor(public readonly playerId:PlayerId,private readonly socket:DeliverySocket){}
 send(message:ServerMessage){this.write(message);}
 talk(message:TalkMessage){this.write(message);}
 private write(message:ServerMessage|TalkMessage){
  if(this.socket.readyState===undefined||this.socket.readyState===1){
   const raw=JSON.stringify(message);
   this.socket.send(raw,error=>{if(error)failWebSocket(this.socket);});
  }
 }
}
export function safeJson(value:string):unknown {try{return JSON.parse(value)}catch{return undefined}}

export class RealtimeGateway {
 // Serialize only presence writes for the same player, never game commands.
 // A disconnect write already in flight finishes before the replacement's
 // presence is reconciled. Read desired presence when the queued job runs.
 private presence=new Map<string,Promise<void>>();
 constructor(private readonly service:AuthoritativeGameService,private readonly hub:ConnectionHub,private readonly talk?:TalkRoom){}
 private async syncPresence(principal:SessionPrincipal){
   const key=JSON.stringify([principal.gameId,principal.playerId]);
   const previous=this.presence.get(key)??Promise.resolve();
   const next=previous.catch(()=>{}).then(async()=>{
     for(let attempt=0;attempt<3;attempt++){
       const saved=await this.service.setConnected(principal.gameId,principal.playerId,this.hub.hasConnection(principal.gameId,principal.playerId));
       if(!saved||!saved.players[principal.playerId]||saved.players[principal.playerId]!.isConnected===this.hub.hasConnection(principal.gameId,principal.playerId))return;
     }
     throw new Error("CONNECTION_PRESENCE_CONFLICT");
   });
   this.presence.set(key,next);
   try{await next;}finally{if(this.presence.get(key)===next)this.presence.delete(key);}
 }
 isActive(principal:SessionPrincipal,connection:JsonSocketConnection|undefined){
   return !!connection&&connection.playerId===principal.playerId&&this.hub.isActive(principal.gameId,connection);
 }
 async connect(principal:SessionPrincipal,socket:DeliverySocket):Promise<JsonSocketConnection|undefined>{
   const connection=new JsonSocketConnection(principal.playerId,socket);
   try{
     const view=await this.service.reconnect(principal.gameId,connection);
     if(!view)return undefined;
     await this.syncPresence(principal);
     if(this.isActive(principal,connection))this.talk?.sync(principal.gameId,principal.playerId);
     return connection;
   }catch(error){
     if(this.hub.disconnect(principal.gameId,connection))await this.syncPresence(principal).catch(()=>{});
     throw error;
   }
 }
 async disconnect(principal:SessionPrincipal,connection:JsonSocketConnection){
   if(connection.playerId===principal.playerId&&this.hub.disconnect(principal.gameId,connection))await this.syncPresence(principal);
 }
 sendResult(principal:SessionPrincipal,connection:JsonSocketConnection,result:CommandResult){
   // An engaged command may commit after replacement; never send its private
   // result to the superseded socket. Recovery uses the original ID on the new one.
   connection.send({type:"COMMAND_RESULT",result:this.isActive(principal,connection)?result:{ok:false,commandId:result.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"}});
 }
 /** True when the frame was a message to other players, already handled: no command result follows. */
 async receiveTalk(principal:SessionPrincipal,raw:string,connection?:JsonSocketConnection):Promise<boolean>{
   if(!this.talk)return false;
   const value=safeJson(raw);if(!isTalk(value))return false;
   if(this.isActive(principal,connection))await this.talk.receive(principal.gameId,principal.playerId,value);
   return true;
 }
 async receive(principal:SessionPrincipal,raw:string,connection?:JsonSocketConnection):Promise<CommandResult>{
   const parsed=commandEnvelopeSchema.safeParse(safeJson(raw));
   if(!parsed.success)return {ok:false,commandId:"INVALID",code:"INVALID_COMMAND",message:"INVALID_COMMAND"};
   const envelope=parsed.data as CommandEnvelope;
   if(envelope.gameId!==principal.gameId||envelope.playerId!==principal.playerId)
     return {ok:false,commandId:envelope.commandId,code:"UNAUTHORIZED",message:"SESSION_COMMAND_MISMATCH"};
   if(!this.isActive(principal,connection))return {ok:false,commandId:envelope.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"};
   // Engagement boundary: no await between ownership check and dispatch.
   return this.service.execute(envelope);
 }
}
