import {describe,expect,it} from "vitest";
import {addPlayer,createGame} from "../../../packages/game-core/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {RealtimeGateway} from "./transport";
describe("M3.6 gateway identity boundary",()=>{
 it("rejects a command body impersonating another player",async()=>{
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub();let g=createGame("g");g=addPlayer(g,{id:"p1",displayName:"P1"});g=addPlayer(g,{id:"p2",displayName:"P2"});await repo.put(g);
  const gw=new RealtimeGateway(new AuthoritativeGameService(repo,hub),hub);
  const result=await gw.receive({gameId:"g",playerId:"p1"},JSON.stringify({commandId:"x",gameId:"g",playerId:"p2",expectedGameVersion:g.version,command:{type:"PASS_PREPARATION",payload:{}}}));
  expect(result.ok).toBe(false);if(!result.ok)expect(result.code).toBe("UNAUTHORIZED");
 });
 it("rejects malformed JSON before domain dispatch",async()=>{
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub(),gw=new RealtimeGateway(new AuthoritativeGameService(repo,hub),hub);
  const result=await gw.receive({gameId:"g",playerId:"p1"},"{");
  expect(result.ok).toBe(false);if(!result.ok)expect(result.code).toBe("INVALID_COMMAND");
 });
});
