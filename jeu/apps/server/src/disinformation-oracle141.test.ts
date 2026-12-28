import {describe,it,expect,vi} from "vitest";
import {createIsolatedServer} from "./isolated-server";
import {domainFixture} from "./domains141.fixture";
import {ControlledClock,schedulerEnv,schedulerEntropy} from "./scheduler-test.fixture";
import type {CommandEnvelope} from "../../../packages/protocol/src/index";
vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});

describe("141G observed disinformation oracle, no production correction",()=>{
 it.each(["ARMY","ROLE"] as const)("distinguishes hidden %s truths from identical permitted observations",async intelType=>{
  const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock:new ControlledClock()});
  try{
   const beforeViews=[],results=[];
   for(const equal of [true,false]){
    const g=domainFixture();g.id=`isolated-browser-oracle141-${intelType}-${equal}`;
    // Two technical worlds differ only in the target's secret (and isolation ID).
    if(intelType==="ARMY")g.players["player-2"]!.private.identity!.armyId=equal?"LAND":"NAVAL";
    else g.players["player-2"]!.private.identity!.roleId=equal?"SOLDIER":"SPY";
    await h.testing!.restore(g);
    const before=(await h.view(g.id,"player-1"))!;beforeViews.push({...before,gameId:"same-observed-context"});
    const e:CommandEnvelope={gameId:g.id,playerId:"player-1",expectedGameVersion:g.version,commandId:"probe-original",command:{type:"DOUBLE_AGENT_DISINFORMATION",payload:{targetPlayerId:"player-2",intelType,value:intelType==="ARMY"?"LAND":"SOLDIER"}}};
    const r=await h.testing!.execute(e);results.push(r);
    const after=(await h.testing!.snapshot(g.id))!;
    const present=(await h.view(g.id,"player-1"))!.own!.preparation.availableActions.includes("DOUBLE_AGENT_DISINFORMATION");
    expect(before.own!.preparation.availableActions).toContain("DOUBLE_AGENT_DISINFORMATION");
    expect(present).toBe(equal);
    if(equal){
     expect(r).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message:"DISINFORMATION_MUST_BE_FALSE",gameVersion:g.version});
     expect(after).toEqual(g);expect(after.processedCommands).not.toContain(e.commandId);
     expect(await h.testing!.execute(e)).toEqual(r);
     expect(await h.testing!.execute({...e,commandId:"probe-new-id"})).toMatchObject({ok:false,message:"DISINFORMATION_MUST_BE_FALSE"});
    }else{
     expect(r).toMatchObject({ok:true,gameVersion:g.version+1});
     expect(after.players["player-1"]!.private.intelRole).toMatchObject({doubleAgentDisinformationCharges:0,doubleAgentDisinformationUsed:true,disinformationConsumed:false});
     expect(after.processedCommands.filter(id=>id===e.commandId)).toHaveLength(1);
     expect(await h.testing!.execute(e)).toMatchObject({ok:true,duplicate:true});
     expect(await h.testing!.execute({...e,commandId:"probe-new-id",expectedGameVersion:after.version})).toMatchObject({ok:false,message:"NO_CHARGES"});
     expect(await h.testing!.snapshot(g.id)).toEqual(after);
    }
    // Simulated snapshot restore into another fictitious ID, not a reconnection mutation.
    const restored={...after,id:g.id+"-restored"};await h.testing!.restore(JSON.parse(JSON.stringify(restored)));
    const view=(await h.view(restored.id,"player-1"))!;
    expect(view.own!.preparation.availableActions.includes("DOUBLE_AGENT_DISINFORMATION")).toBe(equal);
    expect(view.own).not.toHaveProperty("intelRole");
    expect(view.own!.preparation).not.toHaveProperty("disinformationTargetPlayerId");
    const enemy=(await h.view(g.id,"player-2"))!;expect(enemy.players.every(p=>!("private" in p))).toBe(true);
    expect(after.players["player-1"]!.resources).toEqual(g.players["player-1"]!.resources);
   }
   expect(beforeViews[0]).toEqual(beforeViews[1]);
   expect(results.map(r=>r.ok)).toEqual([false,true]);
  }finally{await h.close();}
 });
});
