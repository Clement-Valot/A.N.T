import {describe,it,expect,vi} from "vitest";
import {isolatedConfig,isolatedGameId} from "./isolated-config";
import {createIsolatedServer} from "./isolated-server";
import {InMemoryGameRepository} from "./index";
import {createGame} from "../../../packages/game-core/src/index";

vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const env={ANT_ISOLATED:"1"};
function entropy(){let count=0;return {token:()=>`ephemeral-technical-session-${++count}`,seed:()=>127};}
const nextMessage=(ws:WebSocket)=>new Promise<unknown>((resolve,reject)=>{
  const timeout=setTimeout(()=>{cleanup();reject(new Error("ISOLATED_MESSAGE_TIMEOUT"));},5000);
  const onMessage=(event:MessageEvent)=>{cleanup();resolve(JSON.parse(String(event.data)));};
  const onError=()=>{cleanup();reject(new Error("ISOLATED_WS_ERROR"));};
  const cleanup=()=>{clearTimeout(timeout);ws.removeEventListener("message",onMessage);ws.removeEventListener("error",onError);};
  ws.addEventListener("message",onMessage);ws.addEventListener("error",onError);
});

describe("Step 127 — isolated memory server configuration and real technical WebSocket",()=>{
  it("defaults to loopback 3102/5174, memory, historical, with no automatic game",()=>{
    expect(isolatedConfig(env)).toEqual({host:"127.0.0.1",serverPort:3102,clientPort:5174,storage:"memory",catalogue:"historical",createGame:false});
  });
  it.each([
    {},{ANT_ISOLATED:"0"},{...env,ANT_ISOLATED_STORAGE:"postgres"},{...env,ANT_ISOLATED_HOST:"0.0.0.0"},
    {...env,ANT_ISOLATED_SERVER_PORT:"3000"},{...env,ANT_ISOLATED_SERVER_PORT:"3001"},{...env,ANT_ISOLATED_SERVER_PORT:"5432"},
    {...env,ANT_ISOLATED_CLIENT_PORT:"5173"},{...env,ANT_ISOLATED_SERVER_PORT:"0"},{...env,ANT_ISOLATED_CLIENT_PORT:"3102"},
    {...env,ANT_GAME_ID:"protected"},{...env,ANT_PORT:"3001"},{...env,ANT_ISOLATED_CATALOGUE:"invalid"}
  ])("fails closed for unsafe configuration %j",unsafe=>{
    expect(()=>isolatedConfig(unsafe)).toThrow();
  });
  it("requires a dedicated ID and never reads PostgreSQL environment settings",()=>{
    expect(()=>isolatedGameId("protected-main")).toThrow("ISOLATED_GAME_ID_REQUIRED");
    expect(isolatedGameId("isolated-browser-technical127")).toBe("isolated-browser-technical127");
    const values=new Proxy({...env} as Record<string,string>,{get(target,key){if(String(key).startsWith("PG")||key==="DATABASE_URL")throw new Error("PG_ENV_READ_FORBIDDEN");return target[String(key)];}});
    expect(isolatedConfig(values).storage).toBe("memory");
  });
  it("uses disjoint ephemeral repositories and sessions, retaining a game only within its own harness",async()=>{
    const first=await createIsolatedServer(env,entropy()),second=await createIsolatedServer(env,entropy());
    try{
      expect(await first.view("isolated-browser-missing","player-1")).toBeUndefined();
      const credentials=await first.createGame("isolated-browser-technical127","official");
      expect(credentials.credentials).toHaveLength(9);
      expect(new Set(credentials.credentials.map(c=>c.token)).size).toBe(9);
      const view=await first.view(credentials.gameId,"player-1");expect(view?.phase).toBe("MISSION_DRAFT");expect(view?.market?.rows).toHaveLength(4);
      expect(await first.view(credentials.gameId,"player-1")).toEqual(view);
      expect(await second.view(credentials.gameId,"player-1")).toBeUndefined();
      await expect(first.createGame(credentials.gameId)).rejects.toThrow("GAME_CREATION_CONFLICT");
      await expect(first.createGame("other-game")).rejects.toThrow("ISOLATED_GAME_ID_REQUIRED");
    }finally{await first.close();await second.close();}
    expect(await first.view("isolated-browser-technical127","player-1")).toBeUndefined();
    await expect(first.createGame("isolated-browser-after-close")).rejects.toThrow("ISOLATED_SERVER_CLOSED");
  });
  it("allows only one same-ID creation in its own process",async()=>{
    const h=await createIsolatedServer(env,entropy());
    try{
      const results=await Promise.allSettled([h.createGame("isolated-browser-race"),h.createGame("isolated-browser-race","official")]);
      expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
      expect(results.filter(r=>r.status==="rejected")).toHaveLength(1);
    }finally{await h.close();}
  });
  it("serves loopback health and the existing authenticated protocol through a real network WebSocket",async()=>{
    const h=await createIsolatedServer(env,entropy());let ws:WebSocket|undefined;let address="";
    try{
      const credentials=await h.createGame("isolated-browser-ws-technical");address=await h.listen(0);
      expect(new URL(address).hostname).toBe("127.0.0.1");
      expect(await (await fetch(`${address}/health`)).json()).toEqual({ok:true,service:"ant-server"});
      expect(h.app.log.level).toBeUndefined(); // Fastify's disabled logger stub
      ws=new WebSocket(`${address.replace("http:","ws:")}/ws?token=${encodeURIComponent(credentials.credentials[0]!.token)}`);
      expect(await nextMessage(ws)).toMatchObject({type:"RESYNC_REQUIRED",gameId:credentials.gameId,view:{phase:"MISSION_DRAFT"}});
      const ack=nextMessage(ws);ws.send(JSON.stringify({invalid:"technical-protocol-probe"}));
      expect(await ack).toMatchObject({type:"COMMAND_RESULT",result:{ok:false,code:"INVALID_COMMAND"}});
    }finally{ws?.close();await h.close();}
    await expect(fetch(`${address}/health`)).rejects.toThrow();
  });
  it("rejects an unknown ephemeral session on its own network listener",async()=>{
    const h=await createIsolatedServer(env,entropy());let ws:WebSocket|undefined;
    try{
      const address=await h.listen(0);ws=new WebSocket(`${address.replace("http:","ws:")}/ws`);
      const code=await new Promise<number>((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error("ISOLATED_CLOSE_TIMEOUT")),5000);
        ws!.addEventListener("close",event=>{clearTimeout(timer);resolve(event.code);});
        ws!.addEventListener("error",()=>{});
      });
      expect(code).toBe(1008);
    }finally{ws?.close();await h.close();}
  });
  it("does not replace an occupied port and closes only its own resources",async()=>{
    const sentinel=new InMemoryGameRepository();await sentinel.put(createGame("unrelated-memory-sentinel"));
    const first=await createIsolatedServer(env,entropy());let second:Awaited<ReturnType<typeof createIsolatedServer>>|undefined;
    try{
      const address=await first.listen(0);second=await createIsolatedServer({...env,ANT_ISOLATED_SERVER_PORT:new URL(address).port},entropy());
      await expect(second.listen()).rejects.toMatchObject({code:"EADDRINUSE"});
      await second.close();expect((await fetch(`${address}/health`)).ok).toBe(true);
      expect(await sentinel.get("unrelated-memory-sentinel")).toBeDefined();
    }finally{await second?.close();await first.close();}
    expect(await sentinel.get("unrelated-memory-sentinel")).toBeDefined();
  });
});
