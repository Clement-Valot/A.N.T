import {describe,expect,it} from "vitest";
import {addPlayer,createGame} from "../../../packages/game-core/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
const seeded=()=>{let g=createGame("g");g=addPlayer(g,{id:"p1",displayName:"P1"});return g;};
describe("M3.1 authoritative service",()=>{
 it("rejects stale expectedGameVersion and returns a private resync view",async()=>{const repo=new InMemoryGameRepository(),hub=new ConnectionHub(),g=seeded();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub);const r=await svc.execute({commandId:"c1",gameId:"g",playerId:"p1",expectedGameVersion:0,command:{type:"PASS_PREPARATION",payload:{}}});expect(r.ok).toBe(false);if(!r.ok)expect(r.code).toBe("VERSION_CONFLICT");});
 it("reconnects from authoritative state through a per-player projection",async()=>{const repo=new InMemoryGameRepository(),hub=new ConnectionHub(),g=seeded();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub);const sent:any[]=[];const v=await svc.reconnect("g",{playerId:"p1",send:m=>sent.push(m)});expect(v?.gameId).toBe("g");expect(sent[0].type).toBe("RESYNC_REQUIRED");});
});

it("accepts only one of two writes racing from the same version",async()=>{
 const repo=new InMemoryGameRepository(),hub=new ConnectionHub();let g=seeded();
 // place player in a phase where a deterministic player command can mutate
 g={...g,phase:"PREPARATION",version:10};await repo.put(g);
 const svc=new AuthoritativeGameService(repo,hub);
 const mk=(id:string)=>svc.execute({commandId:id,gameId:"g",playerId:"p1",expectedGameVersion:10,command:{type:"PASS_PREPARATION",payload:{}}});
 const [a,b]=await Promise.all([mk("race-a"),mk("race-b")]);
 expect([a.ok,b.ok].filter(Boolean)).toHaveLength(1);
});

it("marks disconnect/reconnect in authoritative state",async()=>{
 const repo=new InMemoryGameRepository(),hub=new ConnectionHub(),g=seeded();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub);
 await svc.setConnected("g","p1",false);expect((await repo.get("g"))!.players.p1!.isConnected).toBe(false);
 await svc.setConnected("g","p1",true);expect((await repo.get("g"))!.players.p1!.isConnected).toBe(true);
});
