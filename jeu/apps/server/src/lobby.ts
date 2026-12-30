/** Lobby: create, invite, get ready, start. The game engine is only involved at start. */
import type {GameId,PlayerId} from "../../../packages/protocol/src/index";
import type {LobbyErrorCode,LobbyView} from "../../../packages/protocol/src/lobby";
import {hashToken,type StoredSession} from "./persistent-store";

/** Nine seats, or six when the host asks for a smaller table. */
export const LOBBY_SIZE=9;
export type LobbySize=6|9;
const HOST_ABSENCE_MS=60_000,PRESENCE_MS=10_000,LIFETIME_MS=24*3_600_000,MAX_OPEN=500;
const CODE_ALPHABET="ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const NAME=/^[\p{L}\p{N}][\p{L}\p{N} '’_-]*$/u;

export interface LobbyMember {playerId:PlayerId;name:string;tokenHash:string;ready:boolean;auto?:true}
export interface Lobby {code:string;version:number;createdAt:number;hostId:PlayerId;members:LobbyMember[];gameId?:GameId;/** Absent: nine. */size?:LobbySize}
export interface LobbyStore {
 getLobby(code:string):Promise<Lobby|undefined>;
 insertLobby(lobby:Lobby):Promise<boolean>;
 /** Writes only if the stored version is still lobby.version-1. */
 updateLobby(lobby:Lobby):Promise<boolean>;
 deleteLobby(code:string):Promise<void>;
 countLobbies():Promise<number>;
 purgeLobbies(createdBefore:number):Promise<void>;
}
export class LobbyError extends Error {constructor(readonly code:LobbyErrorCode){super(code);}}
export type LobbyRuntime={now():number;token():string;randomBytes(size:number):Uint8Array;
 /** Creates the game, its sessions and the closed lobby in one transaction. */
 start(lobby:Lobby,gameId:GameId,players:{id:PlayerId;displayName:string;auto?:boolean}[],sessions:StoredSession[]):Promise<void>};

export const normalizeCode=(code:string)=>code.toUpperCase().replace(/[\s-]/g,"");
const cleanName=(raw:string)=>{
 const name=raw.normalize("NFC").trim().replace(/\s+/g," ");
 if([...name].length<2||[...name].length>20||!NAME.test(name))throw new LobbyError("INVALID_NAME");
 return name;
};
const sizeOf=(lobby:Lobby)=>lobby.size??LOBBY_SIZE;
const freeSeats=(lobby:Lobby)=>Array.from({length:LOBBY_SIZE},(_,i)=>`player-${i+1}`).filter(id=>!lobby.members.some(m=>m.playerId===id)).slice(0,Math.max(0,sizeOf(lobby)-lobby.members.length));
const seated=(members:LobbyMember[])=>members.sort((a,b)=>a.playerId<b.playerId?-1:1);

export class LobbyService {
 private readonly queues=new Map<string,Promise<unknown>>();
 private readonly seen=new Map<string,number>();
 private readonly startedAt:number;
 constructor(private readonly store:LobbyStore,private readonly runtime:LobbyRuntime){this.startedAt=runtime.now();}

 async create(rawName:string){
  const name=cleanName(rawName),now=this.runtime.now();
  await this.store.purgeLobbies(now-LIFETIME_MS);
  if(await this.store.countLobbies()>=MAX_OPEN)throw new LobbyError("TOO_MANY_LOBBIES");
  const token=this.runtime.token(),member={playerId:"player-1",name,tokenHash:await hashToken(token),ready:true};
  for(let attempt=0;attempt<5;attempt++){
   const lobby:Lobby={code:this.newCode(),version:1,createdAt:now,hostId:member.playerId,members:[member]};
   if(!await this.store.insertLobby(lobby))continue;
   this.touch(lobby,member.playerId);
   return {token,lobby:this.view(lobby,member.playerId)};
  }
  throw new LobbyError("TOO_MANY_LOBBIES");
 }
 join(code:string,rawName:string){
  const name=cleanName(rawName);
  return this.serial(code,async()=>{
   let lobby=await this.open(code);
   if(lobby.members.length>=sizeOf(lobby)){
    // A person always comes before an automatic player.
    const robot=lobby.members.filter(m=>m.auto).at(-1);
    if(!robot)throw new LobbyError("LOBBY_FULL");
    lobby={...lobby,members:lobby.members.filter(m=>m!==robot)};
   }
   if(lobby.members.some(m=>m.name.toLocaleLowerCase("fr")===name.toLocaleLowerCase("fr")))throw new LobbyError("NAME_TAKEN");
   const playerId=freeSeats(lobby)[0]!;
   const token=this.runtime.token();
   const member={playerId,name,tokenHash:await hashToken(token),ready:false};
   const members=seated([...lobby.members,member]);
   const next=await this.save({...lobby,members});this.touch(next,playerId);
   return {token,lobby:this.view(next,playerId)};
  });
 }
 async state(code:string,token:string){
  const {lobby,me}=await this.member(code,token);this.touch(lobby,me.playerId);
  return this.view(lobby,me.playerId);
 }
 setReady(code:string,token:string,ready:boolean){
  return this.change(code,token,(lobby,me)=>({...lobby,members:lobby.members.map(m=>m===me?{...m,ready}:m)}));
 }
 remove(code:string,token:string,targetId:PlayerId){
  return this.change(code,token,(lobby,me)=>{
   if(this.hostOf(lobby)!==me.playerId)throw new LobbyError("HOST_ONLY");
   if(targetId===me.playerId||!lobby.members.some(m=>m.playerId===targetId))throw new LobbyError("PLAYER_NOT_FOUND");
   return this.without(lobby,targetId);
  });
 }
 /** Gives every free seat to an automatic player, who is always ready. */
 async fill(code:string,token:string){
  // Nobody ever receives these tokens: the seats cannot be opened from a browser.
  const hashes=await Promise.all(Array.from({length:LOBBY_SIZE},()=>hashToken(this.runtime.token())));
  return this.change(code,token,(lobby,me)=>{
   if(this.hostOf(lobby)!==me.playerId)throw new LobbyError("HOST_ONLY");
   const names=Array.from({length:LOBBY_SIZE*2},(_,i)=>`Robot ${i+1}`).filter(n=>!lobby.members.some(m=>m.name.toLocaleLowerCase("fr")===n.toLocaleLowerCase("fr")));
   const robots=freeSeats(lobby).map((playerId,i):LobbyMember=>({playerId,name:names[i]!,tokenHash:hashes[i]!,ready:true,auto:true}));
   return {...lobby,members:seated([...lobby.members,...robots])};
  });
 }
 /** Six or nine players. Robots leave first; people are never sent away. */
 resize(code:string,token:string,size:LobbySize){
  return this.change(code,token,(lobby,me)=>{
   if(this.hostOf(lobby)!==me.playerId)throw new LobbyError("HOST_ONLY");
   const people=lobby.members.filter(m=>!m.auto),robots=lobby.members.filter(m=>m.auto);
   if(people.length>size)throw new LobbyError("LOBBY_FULL");
   return {...lobby,size,members:seated([...people,...robots.slice(0,size-people.length)])};
  });
 }
 leave(code:string,token:string){
  return this.serial(code,async()=>{
   const {lobby,me}=await this.member(code,token);
   if(lobby.gameId)throw new LobbyError("ALREADY_STARTED");
   if(!lobby.members.some(m=>!m.auto&&m!==me))await this.store.deleteLobby(lobby.code);
   else await this.save(this.without(lobby,me.playerId));
   this.seen.delete(this.key(lobby,me.playerId));
  });
 }
 start(code:string,token:string){
  return this.serial(code,async()=>{
   const {lobby,me}=await this.member(code,token);this.touch(lobby,me.playerId);
   if(lobby.gameId)return this.view(lobby,me.playerId); // a repeated click is harmless
   if(this.hostOf(lobby)!==me.playerId)throw new LobbyError("HOST_ONLY");
   if(lobby.members.length!==sizeOf(lobby))throw new LobbyError("NOT_ENOUGH_PLAYERS");
   if(lobby.members.some(m=>!m.ready&&m!==me))throw new LobbyError("NOT_READY");
   const gameId=`partie-${lobby.code}-${lobby.createdAt}`;
   const next:Lobby={...lobby,version:lobby.version+1,gameId};
   await this.runtime.start(next,gameId,lobby.members.map(m=>({id:m.playerId,displayName:m.name,auto:m.auto===true})),lobby.members.map(m=>({playerId:m.playerId,tokenHash:m.tokenHash})));
   return this.view(next,me.playerId);
  });
 }

 private change(code:string,token:string,edit:(lobby:Lobby,me:LobbyMember)=>Lobby){
  return this.serial(code,async()=>{
   const {lobby,me}=await this.member(code,token);this.touch(lobby,me.playerId);
   if(lobby.gameId)throw new LobbyError("ALREADY_STARTED");
   return this.view(await this.save(edit(lobby,me)),me.playerId);
  });
 }
 private without(lobby:Lobby,playerId:PlayerId):Lobby{
  const members=lobby.members.filter(m=>m.playerId!==playerId);
  return {...lobby,members,hostId:lobby.hostId===playerId?members.find(m=>!m.auto)!.playerId:lobby.hostId};
 }
 private async save(lobby:Lobby){
  const next={...lobby,version:lobby.version+1};
  if(!await this.store.updateLobby(next))throw new LobbyError("CONFLICT");
  return next;
 }
 private async open(code:string){
  const lobby=await this.store.getLobby(normalizeCode(code));
  if(!lobby)throw new LobbyError("LOBBY_NOT_FOUND");
  if(lobby.gameId)throw new LobbyError("ALREADY_STARTED");
  return lobby;
 }
 private async member(code:string,token:string){
  const lobby=await this.store.getLobby(normalizeCode(code));
  if(!lobby)throw new LobbyError("LOBBY_NOT_FOUND");
  const hash=await hashToken(token),me=lobby.members.find(m=>m.tokenHash===hash);
  if(!me)throw new LobbyError("NOT_A_MEMBER");
  return {lobby,me};
 }
 /** One change at a time per lobby; the single-server lock covers the rest. */
 private serial<T>(code:string,job:()=>Promise<T>):Promise<T>{
  const key=normalizeCode(code),run=(this.queues.get(key)??Promise.resolve()).then(job),tail=run.catch(()=>{});
  this.queues.set(key,tail);
  void tail.then(()=>{if(this.queues.get(key)===tail)this.queues.delete(key);});
  return run;
 }
 private newCode(){
  let code="";
  while(code.length<6)for(const byte of this.runtime.randomBytes(8))
   if(code.length<6&&byte<CODE_ALPHABET.length*8)code+=CODE_ALPHABET[byte%CODE_ALPHABET.length];
  return code;
 }
 private key(lobby:Lobby,playerId:PlayerId){return `${lobby.code}:${lobby.members.find(m=>m.playerId===playerId)?.tokenHash}`;}
 private touch(lobby:Lobby,playerId:PlayerId){
  const now=this.runtime.now();this.seen.set(this.key(lobby,playerId),now);
  if(this.seen.size>MAX_OPEN*LOBBY_SIZE)for(const [key,at] of this.seen)if(now-at>HOST_ABSENCE_MS)this.seen.delete(key);
 }
 private absence(lobby:Lobby,playerId:PlayerId){return this.runtime.now()-(this.seen.get(this.key(lobby,playerId))??this.startedAt);}
 /** An absent host never blocks the others: the first present player replaces them. */
 private hostOf(lobby:Lobby):PlayerId{
  if(this.absence(lobby,lobby.hostId)<HOST_ABSENCE_MS)return lobby.hostId;
  return lobby.members.find(m=>!m.auto&&this.absence(lobby,m.playerId)<PRESENCE_MS)?.playerId??lobby.hostId;
 }
 private view(lobby:Lobby,playerId:PlayerId):LobbyView{
  const hostId=this.hostOf(lobby);
  return {code:lobby.code,size:sizeOf(lobby),you:playerId,hostId,gameId:lobby.gameId??null,
   members:lobby.members.map(m=>({playerId:m.playerId,name:m.name,ready:m.ready||m.playerId===hostId,present:m.auto===true||this.absence(lobby,m.playerId)<PRESENCE_MS,...(m.auto?{auto:true as const}:{})}))};
 }
}
