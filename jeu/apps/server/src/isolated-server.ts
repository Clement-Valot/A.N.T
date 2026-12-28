import {AuthoritativeGameService,ConnectionHub} from "./index";
import {RealtimeGateway,type SessionPrincipal,type SessionAuthenticator} from "./transport";
import {buildServer} from "./http";
import {createLocalTestGame} from "./local-test-game";
import {isolatedConfig,isolatedGameId} from "./isolated-config";
import {createOwnedSchedulerContext,verifySchedulerIsolation,type IsolatedSchedulerOptions} from "./isolated-scheduler";
import {checkedDeadlineState} from "./deadlines";
import type {GameState} from "../../../packages/game-core/src/index";
import type {CommandEnvelope} from "../../../packages/protocol/src/index";

/** Owns every resource; no pg, persistence adapter, env access or shared state. */
export async function createIsolatedServer(env:Readonly<Record<string,string|undefined>>,entropy:{token:()=>string;seed:()=>number;random?:()=>number},options?:IsolatedSchedulerOptions){
  const config=Object.freeze(isolatedConfig(env));
  const context=await createOwnedSchedulerContext(env,options),repository=context.repository,hub=new ConnectionHub();
  const runtime={...(context.clock?{now:()=>context.clock!.now()}:{}),...(entropy.random?{random:entropy.random}:{})};
  const service=new AuthoritativeGameService(repository,hub,runtime),sessions=new Map<string,SessionPrincipal>();
  const scheduler=context.attach?.(service);
  let closed=false;
  let listening=false,starting=false;
  let closing:Promise<void>|undefined;
  const creating=new Set<string>();
  const auth:SessionAuthenticator={async authenticate(request){
    if(closed)return undefined;
    const url=new URL((request as {url?:string}).url??"/","http://127.0.0.1");
    const token=url.searchParams.get("token");return token?sessions.get(token):undefined;
  }};
  let app:Awaited<ReturnType<typeof buildServer>>;
  try{app=await buildServer(new RealtimeGateway(service,hub),auth,{logger:false});
    if(scheduler&&options?.launcher==="memory-test"){
      if(!await verifySchedulerIsolation(env,repository,options))throw new Error("SCHEDULER_ACTIVATION_REFUSED");
      await scheduler.start();
    }
  }catch(error){await scheduler?.stop();throw error;}
  const credentialsFor=(game:GameState)=>{
    const credentials=Object.keys(game.players).map(playerId=>({playerId,token:entropy.token()}));
    if(credentials.some(c=>c.token.length<24||sessions.has(c.token))||new Set(credentials.map(c=>c.token)).size!==credentials.length)throw new Error("INVALID_EPHEMERAL_SESSIONS");
    return credentials;
  };
  const store=async(game:GameState)=>{
    const credentials=credentialsFor(game);scheduler?.claim(game.id);
    try{await repository.put(game);}
    catch(error){scheduler?.release(game.id);throw error;}
    if(closed){repository.dispose();throw new Error("ISOLATED_SERVER_CLOSED");}
    for(const c of credentials)sessions.set(c.token,{gameId:game.id,playerId:c.playerId});
    scheduler?.reconcile(game.id);
    return {gameId:game.id,credentials};
  };
  return {
    config,app,
    async createGame(id:string,catalogue:"historical"|"official"=config.catalogue){
      if(closed)throw new Error("ISOLATED_SERVER_CLOSED");isolatedGameId(id);
      if(creating.has(id))throw new Error("GAME_CREATION_CONFLICT");creating.add(id);
      try{
      if(await repository.get(id))throw new Error("GAME_CREATION_CONFLICT");
      if(closed)throw new Error("ISOLATED_SERVER_CLOSED");
      const game=createLocalTestGame(id,{catalogue,...(catalogue==="official"?{seed:entropy.seed()}:{}),...(entropy.random?{random:entropy.random}:{}),...(scheduler?{deadlineTracking:true,deadlineRuntime:runtime}:{})});
      return await store(game);
      }finally{creating.delete(id);}
    },
    async view(id:string,playerId:string){isolatedGameId(id);return closed?undefined:service.view(id,playerId);},
    async listen(port=config.serverPort){
      if(closed)throw new Error("ISOLATED_SERVER_CLOSED");
      if(scheduler&&(options?.launcher==="memory-test"||port!==3102))throw new Error("SCHEDULER_NETWORK_PORT_FORBIDDEN");
      if(scheduler&&(listening||starting))throw new Error("ISOLATED_SCHEDULER_ALREADY_LISTENING");
      if(port!==0&&port!==config.serverPort)throw new Error("NON_ISOLATED_PORT");
      starting=true;
      try{
        if(scheduler&&!await verifySchedulerIsolation(env,repository,options))throw new Error("SCHEDULER_ACTIVATION_REFUSED");
        const address=await app.listen({host:config.host,port});
        if(scheduler)await scheduler.start();
        listening=true;
        return address;
      }catch(error){await scheduler?.stop();throw error;}finally{starting=false;}
    },
    schedulerDiagnostics(){return scheduler?.diagnostics();},
    // No HTTP/admin route. Available only to the attested Vitest harness.
    testing:options?.launcher!=="dedicated"&&scheduler?{
      execute:(envelope:CommandEnvelope)=>service.execute(envelope),
      async snapshot(id:string){isolatedGameId(id);const g=await repository.get(id);return g?JSON.parse(JSON.stringify(g)) as GameState:undefined;},
      async restore(snapshot:GameState){
        if(closed)throw new Error("ISOLATED_SERVER_CLOSED");
        const game=JSON.parse(JSON.stringify(snapshot)) as GameState;isolatedGameId(game.id);
        checkedDeadlineState(game);
        if(creating.has(game.id)||await repository.get(game.id))throw new Error("GAME_CREATION_CONFLICT");
        return store(game);
      },
      async idle(){await scheduler.idle();},
    }:undefined,
    close(){
      if(closing)return closing;closed=true;
      repository.committed=undefined;
      closing=(async()=>{
        try{await scheduler?.stop();for(const socket of app.websocketServer?.clients??[])socket.terminate();await app.close();}
        finally{sessions.clear();repository.dispose();}
      })();
      return closing;
    }
  };
}
