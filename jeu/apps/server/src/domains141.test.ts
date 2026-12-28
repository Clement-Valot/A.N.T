import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {ARMIES,SPECIAL_ROLES,SOLDIER_ROLE} from "../../../packages/game-data/src/index";
import type {ArmyId,RoleId} from "../../../packages/protocol/src/index";
import {commandEnvelopeSchema} from "./transport";
import {domainFixture,invalidDomainValues} from "./domains141.fixture";

const powers=["cover","disinformation"] as const;
function invoke(g:core.GameState,power:typeof powers[number],type:unknown,value:unknown){
 return power==="cover"?core.doubleAgentPrepareCover(g,"player-1",type as "ARMY"|"ROLE",value as ArmyId|RoleId):core.doubleAgentPrepareDisinformation(g,"player-1","player-2",type as "ARMY"|"ROLE",value as ArmyId|RoleId);
}
describe.each(powers)("141F %s runtime values",power=>{
 for(const type of ["ARMY","ROLE"] as const){
  it.each([...invalidDomainValues,...(type==="ARMY"?["SPY"]:["NAVAL"])])(`rejects invalid ${type} value %j without mutation`,value=>{
   const g=domainFixture(),before=JSON.stringify(g);expect(()=>invoke(g,power,type,value)).toThrow();expect(JSON.stringify(g)).toBe(before);
  });
  it(`accepts an authorized false ${type} with one charge and unchanged resources`,()=>{
   const g=domainFixture(),after=invoke(g,power,type,type==="ARMY"?"NAVAL":"SPY"),p=after.players["player-1"]!;
   expect(p.resources).toEqual(g.players["player-1"]!.resources);
   expect(power==="cover"?p.private.intelRole.doubleAgentCoverCharges:p.private.intelRole.doubleAgentDisinformationCharges).toBe(power==="cover"?1:0);
  });
  it(`keeps the existing false-answer rule for a valid true ${type}`,()=>{
   const g=domainFixture(),truth=g.players[power==="cover"?"player-1":"player-2"]!.private.identity!,before=JSON.stringify(g);
   expect(()=>invoke(g,power,type,type==="ARMY"?truth.armyId:truth.roleId)).toThrow(power==="cover"?"COVER_MUST_BE_FALSE":"DISINFORMATION_MUST_BE_FALSE");expect(JSON.stringify(g)).toBe(before);
  });
 }
 it.each(["FORCE","",null,123])("rejects invalid information type %j",type=>{const g=domainFixture(),before=JSON.stringify(g);expect(()=>invoke(g,power,type,"SPY")).toThrow();expect(JSON.stringify(g)).toBe(before);});
 it.each(["ARMY","ROLE"] as const)("transport rejects the cross-domain %s payload",intelType=>{
  const e={gameId:"fiction",playerId:"player-1",commandId:"invalid-domain",expectedGameVersion:0,command:{type:power==="cover"?"DOUBLE_AGENT_COVER":"DOUBLE_AGENT_DISINFORMATION",payload:{intelType,value:intelType==="ARMY"?"SPY":"NAVAL",...(power==="disinformation"?{targetPlayerId:"player-2"}:{})}}};
  expect(commandEnvelopeSchema.safeParse(e).success).toBe(false);
 });
 it("preserves every canonical false army and role, and exposes only public domain-error text",()=>{
  for(const type of ["ARMY","ROLE"] as const){
   const g=domainFixture(),truth=g.players[power==="cover"?"player-1":"player-2"]!.private.identity!;
   for(const value of type==="ARMY"?ARMIES:[SOLDIER_ROLE,...SPECIAL_ROLES]){
    if(value===(type==="ARMY"?truth.armyId:truth.roleId))continue;
    expect(()=>invoke(g,power,type,value)).not.toThrow();
   }
   try{invoke(g,power,type,type==="ARMY"?"SPY":"NAVAL");throw new Error("EXPECTED_REJECTION");}
   catch(e){expect((e as Error).message).toBe(power==="cover"?"INVALID_COVER_VALUE":"INVALID_DISINFORMATION_VALUE");}
  }
 });
});
describe("141F related identity-value entry points",()=>{
 it.each(["ARMY","ROLE"] as const)("core accusation rejects invalid %s before locking",type=>{
  const g={...domainFixture(),phase:"ACCUSATION_WINDOW" as const},before=JSON.stringify(g);
  expect(()=>core.submitAccusation(g,"player-1","player-2",type,type==="ARMY"?{armyId:"UNIVERSAL" as ArmyId}:{roleId:"NAVAL" as RoleId})).toThrow();expect(JSON.stringify(g)).toBe(before);
 });
 it("Truth already rejects all invalid army/role domains",()=>{
  for(const value of [...invalidDomainValues,"SPY"]){const g={...domainFixture(),phase:"TRUTH_PHASE" as const};const guesses=Object.keys(g.players).slice(1).map(targetPlayerId=>({targetPlayerId,armyId:value as ArmyId,roleId:"SOLDIER" as RoleId}));expect(()=>core.submitTruth(g,"player-1",guesses)).toThrow("INVALID_ARMY");}
  for(const value of [...invalidDomainValues,"NAVAL"]){const g={...domainFixture(),phase:"TRUTH_PHASE" as const};const guesses=Object.keys(g.players).slice(1).map(targetPlayerId=>({targetPlayerId,armyId:"LAND" as ArmyId,roleId:value as RoleId}));expect(()=>core.submitTruth(g,"player-1",guesses)).toThrow("INVALID_ROLE");}
 });
 it("uses exactly the three armies and nine roles",()=>{expect(ARMIES).toEqual(["AIR","NAVAL","LAND"]);expect([SOLDIER_ROLE,...SPECIAL_ROLES]).toHaveLength(9);});
 it("keeps valid elementary and combined accusation payloads compatible",()=>{
  for(const type of ["ARMY","ROLE","ARMY_AND_ROLE"] as const){
   const g={...domainFixture(),phase:"ACCUSATION_WINDOW" as const};
   const after=core.submitAccusation(g,"player-1","player-2",type,{...(type!=="ROLE"?{armyId:"NAVAL" as const}:{}),...(type!=="ARMY"?{roleId:"SPY" as const}:{})});
   expect(after.accusations[0]!.status).toBe("LOCKED");
  }
 });
});
