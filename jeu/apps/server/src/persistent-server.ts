/** One server with both durable games and running deadlines.
 * Storage and the single-server lock are injected; no database driver here. */
import {PLAYED_DEADLINE_DURATIONS} from "./deadline-policy";
import type {GameState} from "../../../packages/game-core/src/index";
import type {GameId,PlayerId} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService,ConnectionHub,type GameRepository} from "./index";
import {buildServer} from "./http";
import {createLocalTestGame} from "./local-test-game";
import {LobbyService} from "./lobby";
import {registerLobby} from "./lobby-http";
import {PersistentScheduler,type SchedulerReport} from "./persistent-scheduler";
import {hashToken,type GameStore} from "./persistent-store";
import {systemClock,type Clock} from "./timeouts";
import {AutoPlayers} from "./auto-players";
import {RealtimeGateway} from "./transport";
import {TalkRoom} from "./talk";

/** Held for the whole life of the server: one database, one running server. */
export interface ServerLock {
 acquire():Promise<boolean>;
 release():Promise<void>;
 onLost(listener:()=>void):void;
}
export type PersistentServerOptions={
 store:GameStore;lock:ServerLock;
 entropy:{token():string;seed():number;random?:()=>number};
 clock?:Clock;catalogue?:"historical"|"official";
 report?:SchedulerReport;onLockLost?:()=>void;
};
export type PlayerLink={playerId:PlayerId;token:string};

/** Refuses new storage work once closed, and lets started work finish. */
class ServerRepository implements GameRepository {
 private closed=false;
 private readonly pending=new Set<Promise<unknown>>();
 committed:(gameId:GameId)=>void=()=>{};
 constructor(private readonly store:GameStore){}
 private run<T>(work:()=>Promise<T>):Promise<T>{
  if(this.closed)return Promise.reject(new Error("SERVER_CLOSED"));
  const job=work();this.pending.add(job);
  const done=()=>{this.pending.delete(job);};job.then(done,done);
  return job;
 }
 get(gameId:GameId){return this.run(()=>this.store.get(gameId));}
 put():Promise<void>{return Promise.reject(new Error("UNVERSIONED_WRITE_FORBIDDEN"));}
 async compareAndSwap(game:GameState,expectedVersion:number){
  // If the reply is lost the write may still have landed: re-read either way.
  try{return await this.run(()=>this.store.compareAndSwap(game,expectedVersion));}
  finally{this.committed(game.id);}
 }
 async close(){this.closed=true;await Promise.allSettled(this.pending);}
}

export async function startPersistentServer(options:PersistentServerOptions){
 const {store,lock,entropy}=options,clock=options.clock??systemClock;
 if(!await lock.acquire())throw new Error("SERVER_ALREADY_RUNNING");
 const repository=new ServerRepository(store),hub=new ConnectionHub();
 const runtime={now:()=>clock.now(),durations:PLAYED_DEADLINE_DURATIONS,...(entropy.random?{random:entropy.random}:{})};
 const service=new AuthoritativeGameService(repository,hub,runtime);
 const scheduler=new PersistentScheduler(repository,service,clock,options.report);
 const robots=new AutoPlayers(repository,service,clock,entropy.random??Math.random,()=>globalThis.crypto.randomUUID());
 const talk=new TalkRoom(repository,hub,()=>clock.now());
 talk.heard=(id,from,to,say)=>robots.hear(id,from,to,say);robots.speak=(id,from,to,say)=>talk.receive(id,from,{type:"TALK",to,say});
 repository.committed=id=>{scheduler.reconcile(id);robots.wake(id);};
 const auth={async authenticate(request:unknown){
  const token=new URL((request as {url?:string}).url??"/","http://127.0.0.1").searchParams.get("token");
  return token?store.findSession(await hashToken(token)):undefined;
 }};
 // Request logging stays off: the session token travels in the URL.
 const app=await buildServer(new RealtimeGateway(service,hub,talk),auth,{logger:false});

 const newGame=(gameId:GameId,players?:readonly {id:PlayerId;displayName:string;auto?:boolean}[])=>{
  const catalogue=options.catalogue??"official";
  return createLocalTestGame(gameId,{catalogue,...(catalogue==="official"?{seed:entropy.seed()}:{}),
   ...(entropy.random?{random:entropy.random}:{}),...(players?{players}:{}),accusations:false,armyBonus:true,rebalanced:true,deadlineTracking:true,deadlineRuntime:runtime});
 };
 // The mission deadline starts here, once the host has launched the game.
 registerLobby(app,new LobbyService(store,{now:runtime.now,token:()=>entropy.token(),
  randomBytes:size=>globalThis.crypto.getRandomValues(new Uint8Array(size)),
  async start(lobby,gameId,players,sessions){const game=newGame(gameId,players);await store.createFromLobby(game,sessions,lobby);scheduler.track(gameId);robots.track(gameId,game.autoPlayerIds??[]);},
 }),runtime.now);

 let closing:Promise<void>|undefined;
 const close=()=>closing??=(async()=>{
  try{
   await robots.stop();await scheduler.stop();
   for(const socket of app.websocketServer?.clients??[])socket.terminate();
   await app.close();
   await repository.close();
  }finally{await lock.release();}
 })();
 lock.onLost(()=>{if(!closing){void close().catch(()=>{});options.onLockLost?.();}});

 let resumed:GameId[];
 try{
  resumed=await store.listActive();
  for(const gameId of resumed){
   // Nobody is connected to a server that has just started, except its own players.
   const game=await repository.get(gameId),auto=game?.autoPlayerIds??[];
   for(const player of Object.values(game?.players??{}))
    if(player.isConnected&&!auto.includes(player.id))await service.setConnected(gameId,player.id,false);
   scheduler.track(gameId);robots.track(gameId,auto);
  }
  scheduler.start();
 }catch(error){await close();throw error;}

 const newLinks=async(playerIds:readonly PlayerId[])=>{
  const links=playerIds.map(playerId=>({playerId,token:entropy.token()}));
  if(links.some(l=>l.token.length<24)||new Set(links.map(l=>l.token)).size!==links.length)throw new Error("INVALID_SESSION_TOKENS");
  const sessions=await Promise.all(links.map(async l=>({playerId:l.playerId,tokenHash:await hashToken(l.token)})));
  return {links,sessions};
 };
 return {
  app,service,resumed,
  /** Without a lobby: nine default players, mission deadline running at once. */
  async createGame(gameId:GameId):Promise<PlayerLink[]>{
   if(closing)throw new Error("SERVER_CLOSED");
   const game=newGame(gameId);
   const {links,sessions}=await newLinks(Object.keys(game.players));
   await store.create(game,sessions);
   scheduler.track(gameId);robots.track(gameId,game.autoPlayerIds??[]);
   return links;
  },
  /** Revokes the previous links of this game for future connections. */
  async renewLinks(gameId:GameId):Promise<PlayerLink[]>{
   const game=await repository.get(gameId);if(!game)throw new Error("GAME_NOT_FOUND");
   const {links,sessions}=await newLinks(Object.keys(game.players));
   await store.replaceSessions(gameId,sessions);
   return links;
  },
  listen(port:number){return app.listen({host:"127.0.0.1",port});},
  diagnostics(){return scheduler.diagnostics();},
  async idle(){await robots.idle();await scheduler.idle();},
  close,
 };
}
