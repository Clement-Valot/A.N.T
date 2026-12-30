import {describe,expect,it} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
import {strategistAttacker as attacker,strategistFixture,strategistId,strategistTarget as defender,strategistThird as third} from "./strategist141.fixture";

const own=(g:core.GameState,id:string)=>core.projectGameView(g,id).own!;
/** Everybody passes, except the accusations given, then the round resolves. */
function finish(g:core.GameState,accuse:Record<string,(g:core.GameState)=>core.GameState>={},strategist=(x:core.GameState)=>core.strategistPassIntervention(x,strategistId)){
  g=strategist(g);
  for(const id of Object.keys(g.players))g=accuse[id]?accuse[id]!(g):core.passAccusation(g,id);
  return resolveAutomaticMilitaryPhases(g);
}
const purse=(g:core.GameState,id:string,coins:number):core.GameState=>({...g,players:{...g.players,[id]:{...g.players[id]!,resources:{...g.players[id]!.resources,coins}}}});

describe("personal round results",()=>{
  it("tells each fighter the outcome and the coins, and nobody else",()=>{
    const before=strategistFixture(),coins=(g:core.GameState,id:string)=>g.players[id]!.resources.coins;
    const g=finish(before);expect(g.phase).toBe("PREPARATION");
    const a=own(g,attacker).roundResults![0]!,d=own(g,defender).roundResults![0]!;
    expect(a).toMatchObject({round:before.round,combats:[{side:"ATTACKER",opponentId:defender}]});
    expect(d.combats).toMatchObject([{side:"DEFENDER",opponentId:attacker}]);
    const results=[a.combats![0]!.result,d.combats![0]!.result].sort();
    expect([["LOSS","WIN"],["DRAW","DRAW"]]).toContainEqual(results);
    // One coin of income arrives with the next round, on top of the combat.
    expect(coins(g,attacker)-coins(before,attacker)).toBe(a.combatCoins!+1);
    expect(a.combatCoins!+d.combatCoins!).toBe(0);
    expect(own(g,third).roundResults).toEqual([{round:before.round,combats:[],combatCoins:0,action:expect.objectContaining({type:expect.any(String)})}]);
  });
  it("never explains a result: no force, army, role, tie or author",()=>{
    const text=JSON.stringify(own(finish(strategistFixture()),defender).roundResults);
    expect(text).not.toMatch(/force|breakdown|total|army|role|tie|sabotage|snapshot|AIR|NAVAL|LAND/i);
  });
  it("tells only the attacker about a cancelled attack",()=>{
    const g=finish(strategistFixture(),{},x=>core.strategistIntervene(x,strategistId,attacker));
    expect(own(g,attacker).roundResults).toEqual([expect.objectContaining({combats:[],combatCoins:0,cancelledAttackTargetId:defender})]);
    expect(own(g,defender).roundResults).toEqual([expect.objectContaining({combats:[]})]);
    expect(own(g,defender).roundResults![0]).not.toHaveProperty("cancelledAttackTargetId");
  });
  it("shows an accusation only once resolved, to its author, with the coins really moved",()=>{
    let g=strategistFixture();const truth=g.players[defender]!.private.identity!;
    const wrong=truth.armyId==="AIR"?"LAND":"AIR";
    g=purse(purse(g,third,8),"player-8",3);
    const locked=core.submitAccusation(g,third,defender,"ARMY_AND_ROLE",truth);
    expect(own(locked,third).roundResults).toEqual([]);
    const done=finish(g,{[third]:x=>core.submitAccusation(x,third,defender,"ARMY_AND_ROLE",truth),"player-8":x=>core.submitAccusation(x,"player-8",defender,"ARMY",{armyId:wrong})});
    expect(own(done,third).roundResults![0]!.accusation).toEqual({targetPlayerId:defender,accusationType:"BOTH",...truth,success:true,coins:0});
    expect(own(done,"player-8").roundResults![0]!.accusation).toEqual({targetPlayerId:defender,accusationType:"ARMY",armyId:wrong,success:false,coins:-1});
    for(const id of [defender,attacker])expect(own(done,id).roundResults![0]).not.toHaveProperty("accusation");
  });
  it("keeps earlier rounds, survives a restart and stays silent on older saves",()=>{
    let g=finish(strategistFixture());const first=own(g,attacker).roundResults!;
    for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
    while(g.phase==="MARKET")g=core.passMarket(g,core.projectGameView(g,attacker).market!.activePlayerId!);
    for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,"EXERCISE");
    g=JSON.parse(JSON.stringify(finish(resolveAutomaticMilitaryPhases(g)))) as core.GameState;
    expect(own(g,attacker).roundResults).toEqual([...first,{round:first[0]!.round+1,combats:[],combatCoins:0,action:{type:"EXERCISE",energy:expect.any(Number),coins:expect.any(Number)}}]);
    for(const p of Object.values(g.players))delete p.private.roundReports;
    expect(own(g,attacker).roundResults).toEqual([]);
  });
  it("tells the spy that nothing came back, never by whom or how it was stopped",()=>{
    const prepared=(jam:boolean)=>{
      let g=finish(strategistFixture());for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
      while(g.phase==="MARKET")g=core.passMarket(g,core.projectGameView(g,attacker).market!.activePlayerId!);
      g={...g,players:Object.fromEntries(Object.entries(g.players).map(([id,p])=>[id,{...p,resources:{...p.resources,energy:3}}]))};
      for(const id of Object.keys(g.players))g=id===attacker?core.programMilitaryAction(g,id,"INTEL_FORCE",defender):core.programMilitaryAction(g,id,jam&&id===defender?"JAMMER":"EXERCISE");
      return resolveAutomaticMilitaryPhases(g);
    };
    for(const jam of [true,false]){
      const running=prepared(jam),round=running.round,before=own(running,attacker).roundResults!;
      if(running.phase!=="PREPARATION")expect(before.some(r=>r.round===round)).toBe(false);
      const done=running.phase==="PREPARATION"?running:finish(running),last=own(done,attacker).roundResults!.at(-1)!;
      expect(last.action).toEqual({type:"INTEL_FORCE",targetPlayerId:defender});
      expect(last.intel).toEqual([{attemptId:expect.any(String),targetPlayerId:defender,type:"FORCE",received:!jam}]);
      expect(JSON.stringify(last)).not.toMatch(/JAMMER|BLOCKED|serverValue|resolutionSource/);
      expect(JSON.stringify(own(done,defender).roundResults)).not.toContain("INTEL_FORCE");
    }
  });
  it("sends the mission text to its owner",()=>{
    let g=core.createGame("missions");for(let i=1;i<=9;i++)g=core.addPlayer(g,{id:`player-${i}`,displayName:`J${i}`});
    const m=own(core.dealMissionDrafts(core.startGame(g,()=>0.42),()=>0.42),attacker).missionDraft.offered;
    expect(m.length).toBeGreaterThan(0);for(const x of m)expect(x.description).toBeTruthy();
  });
});
