import {describe,expect,it} from "vitest";
import {initialClientState,makeEnvelope,reduceClient,toGameScreen} from "./index";
import type {GameView} from "../../../packages/protocol/src/index";
const view:GameView={gameId:"g",gameVersion:7,round:1,phase:"PREPARATION",players:[{id:"p1",displayName:"P1",constructedCardCount:0,isConnected:true}],own:null};
describe("M4.1 thin client",()=>{
 it("adopts authoritative resync view",()=>{let s=reduceClient(initialClientState,{type:"CONNECTING",session:{gameId:"g",playerId:"p1",sessionToken:"t"}});s=reduceClient(s,{type:"SERVER_MESSAGE",message:{type:"RESYNC_REQUIRED",gameId:"g",gameVersion:7,view}});expect(s.view?.gameVersion).toBe(7);});
 it("builds commands against current authoritative version",()=>{const state={...initialClientState,session:{gameId:"g",playerId:"p1",sessionToken:"t"},view};expect(makeEnvelope(state,"c1",{type:"PASS_PREPARATION",payload:{}}).expectedGameVersion).toBe(7);});
 it("does not invent private identity when server projection has none",()=>expect(toGameScreen(view).identity).toBeNull());
});
