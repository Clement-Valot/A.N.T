import {describe,expect,it} from "vitest";
import {addPlayer,createGame,dealMissionDrafts,projectGameView,startGame,type GameState} from "../../../packages/game-core/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";

const zero=()=>0;
function lobby9(){let g=createGame("g");for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});return g;}
function secret(){return dealMissionDrafts(startGame(lobby9(),zero),zero);}

describe("M3.6 secret projection",()=>{
 it("never exposes another player's identity, score, missions, notebook or stacks",()=>{
  const g=secret(),v=projectGameView(g,"p1") as unknown as Record<string,unknown>;
  const raw=JSON.stringify(v);
  const other=g.players.p2!;
  expect(raw).not.toContain(`"armyId":"${other.private.identity!.armyId}","roleId":"${other.private.identity!.roleId}"`);
  expect((v.players as any[])[1]).toEqual(expect.objectContaining({id:"p2",displayName:"P2",constructedCardCount:0,isConnected:true}));
  expect(Object.keys((v.players as any[])[1])).toEqual(["id","displayName","constructedCardCount","isConnected"]);
 });
 it("projects different own secrets to different viewers",()=>{
  const g=secret(),a=projectGameView(g,"p1"),b=projectGameView(g,"p2");
  expect(a.own?.armyId).toBe(g.players.p1!.private.identity!.armyId);
  expect(b.own?.armyId).toBe(g.players.p2!.private.identity!.armyId);
 });
});

describe("M3.6 authoritative command safety",()=>{
 it("rejects stale commands",async()=>{
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub();let g=secret();await repo.put(g);
  const svc=new AuthoritativeGameService(repo,hub);
  const r=await svc.execute({commandId:"stale",gameId:"g",playerId:"p1",expectedGameVersion:g.version-1,command:{type:"SELECT_MISSIONS",payload:{missionIds:g.players.p1!.private.missionDraft.offeredMissionIds.slice(0,2)}}});
  expect(r.ok).toBe(false);if(!r.ok)expect(r.code).toBe("VERSION_CONFLICT");
 });
 it("makes an accepted command idempotent on retry",async()=>{
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub();let g=secret();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub);
  const env={commandId:"once",gameId:"g",playerId:"p1",expectedGameVersion:g.version,command:{type:"SELECT_MISSIONS" as const,payload:{missionIds:g.players.p1!.private.missionDraft.offeredMissionIds.slice(0,2)}}};
  const a=await svc.execute(env),b=await svc.execute(env);expect(a.ok).toBe(true);expect(b.ok).toBe(true);if(b.ok)expect(b.duplicate).toBe(true);
 });
 it("allows only one CAS winner from concurrent same-version commands",async()=>{
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub();let g=secret();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub);
  const ids=g.players.p1!.private.missionDraft.offeredMissionIds.slice(0,2);
  const [a,b]=await Promise.all(["a","b"].map(commandId=>svc.execute({commandId,gameId:"g",playerId:"p1",expectedGameVersion:g.version,command:{type:"SELECT_MISSIONS",payload:{missionIds:ids}}})));
  expect([a,b].filter(x=>x?.ok)).toHaveLength(1);
 });
 it("reconnects with current authoritative version",async()=>{
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub();const g=secret();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub);const sent:any[]=[];
  const v=await svc.reconnect("g",{playerId:"p1",send:m=>sent.push(m)});
  expect(v?.gameVersion).toBe(g.version);expect(sent.at(-1)?.type).toBe("RESYNC_REQUIRED");
 });
});
