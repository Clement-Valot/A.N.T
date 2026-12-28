import { describe, expect, it } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import { finishPreparation, sabotageFixture, toBuyer } from "../../../packages/game-core/src/sabotage133.fixture";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { resolveAutomaticMilitaryPhases } from "./automatic-phases";
import type { ClientCommand, ServerMessage } from "../../../packages/protocol/src/index";
import {createIsolatedServer} from "./isolated-server";
import {ControlledClock,schedulerEntropy,schedulerEnv} from "./scheduler-test.fixture";

const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const powers=(g:core.GameState,id:string)=>core.projectGameView(g,id).own!.marketPowers!;
const entries=(g:core.GameState,id:string)=>powers(g,id).history.entries;
function fixture(){const f=sabotageFixture();return {...f,game:{...f.game,id:"isolated-browser-market-powers136a"}};}
function nextRound(game:core.GameState){
  while(game.phase==="MARKET")game=core.passMarket(game,core.currentMarketPlayer(game)!);
  for(const id of Object.keys(game.players))game=core.programMilitaryAction(game,id,"EXERCISE");
  game=resolveAutomaticMilitaryPhases(game);
  for(const id of Object.keys(game.players))game=core.passAccusation(game,id);
  const strategist=Object.values(game.players).find(p=>p.private.identity!.roleId==="STRATEGIST");
  if(game.phase==="ACCUSATION_WINDOW"&&strategist)game=core.strategistPassIntervention(game,strategist.id);
  return resolveAutomaticMilitaryPhases(game);
}
async function memory(game:core.GameState){
  const repo=new InMemoryGameRepository();await repo.put(game);
  const hub=new ConnectionHub(),service=new AuthoritativeGameService(repo,hub);
  const send=async(id:string,commandId:string,command:ClientCommand)=>{
    const g=(await repo.get(game.id))!;
    return service.execute({gameId:g.id,playerId:id,expectedGameVersion:g.version,commandId,command});
  };
  return {repo,service,send};
}

describe("136.A — private authoritative Market powers",()=>{
  it("records Strategist activation once, with private charge, lock, target and stable identity",()=>{
    const f=fixture(),before=clone(f.game);
    const g=core.strategistPlanMarket(f.game,f.strategist,f.cardId),view=powers(g,f.strategist);
    expect(f.game).toEqual(before);expect(g.version).toBe(before.version+1);
    expect(view.strategist).toEqual({chargesRemaining:2,usedThisRound:true,plannedCardInstanceId:f.cardId,programmingStatus:"PROGRAMMED"});
    expect(view.history.availability).toBe("AVAILABLE");expect(view.history.entries).toHaveLength(1);
    expect(view.programming[0]).toMatchObject({kind:"STRATEGIST_PLAN_MARKET",round:1,status:"PROGRAMMED",target:{kind:"CARD",cardInstanceId:f.cardId,name:"Technical sabotage control"},result:null});
    expect(entries(clone(g),f.strategist)[0]!.id).toBe(view.history.entries[0]!.id);
    expect(()=>core.strategistPlanMarket(g,f.strategist,f.otherCardId)).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");
    expect(entries(g,f.strategist)).toHaveLength(1);
  });
  it("records the real reduction and retains the target after the runtime selection is consumed",()=>{
    const f=fixture();let g=core.strategistPlanMarket(f.game,f.strategist,f.cardId);
    g=toBuyer(finishPreparation(g),f.strategist);const before=g,activation=entries(g,f.strategist)[0]!;
    g=core.purchaseMarketCard(g,f.strategist,"COMPONENT",0,[]);
    expect(g.version).toBe(before.version+2);expect(g.players[f.strategist]!.resources.coins).toBe(before.players[f.strategist]!.resources.coins-1);
    expect(g.players[f.strategist]!.private.marketRole.plannedCardInstanceId).toBeUndefined();
    const record=entries(g,f.strategist)[0]!;
    expect(record.id).toBe(activation.id);expect(record.target).toEqual(activation.target);
    expect(record.result).toEqual({id:`${activation.id}:result`,round:1,status:"APPLIED",reason:"PURCHASE",coinsSaved:1});
    expect(powers(g,f.strategist).strategist!.programmingStatus).toBe("APPLIED");
    g=nextRound(g);expect(g.round).toBe(2);expect(entries(g,f.strategist)[0]).toEqual(record);
    expect(powers(g,f.strategist).strategist).toMatchObject({chargesRemaining:2,usedThisRound:false,programmingStatus:"NOT_USED"});
  });
  it("observes the zero-price floor without refunding a consumed Strategist charge",()=>{
    const f=fixture();f.game.cards.definitions.S133!.cost=0;
    let g=toBuyer(finishPreparation(core.strategistPlanMarket(f.game,f.strategist,f.cardId)),f.strategist);
    const coins=g.players[f.strategist]!.resources.coins;g=core.purchaseMarketCard(g,f.strategist,"COMPONENT",0,[]);
    expect(g.players[f.strategist]!.resources.coins).toBe(coins);
    expect(entries(g,f.strategist)[0]!.result).toMatchObject({status:"NO_EFFECT",reason:"PRICE_FLOOR",coinsSaved:0});
    expect(powers(g,f.strategist).strategist!.chargesRemaining).toBe(2);
  });
  it.each(["other-buyer","other-card","pass"] as const)("records a known Strategist failure: %s",reason=>{
    const f=fixture();let g=finishPreparation(core.strategistPlanMarket(f.game,f.strategist,f.cardId));
    if(reason==="other-buyer"){
      const first=core.currentMarketPlayer(g)!;expect(first).not.toBe(f.strategist);g=core.purchaseMarketCard(g,first,"COMPONENT",0,[]);
    }else{
      g=toBuyer(g,f.strategist);g=reason==="pass"?core.passMarket(g,f.strategist):core.purchaseMarketCard(g,f.strategist,"COMPONENT",1,[]);
    }
    expect(entries(g,f.strategist)[0]!.result).toMatchObject({status:"NO_EFFECT",reason:reason==="other-buyer"?"CARD_BOUGHT_BY_OTHER":reason==="other-card"?"OTHER_CARD_BOUGHT":"MARKET_PASSED"});
    expect(powers(g,f.strategist).strategist!.chargesRemaining).toBe(2);
  });
  it.each(["card","player"] as const)("records %s sabotage programming, one token/use and the resolved marker",kind=>{
    const f=fixture();let g=kind==="card"?core.saboteurMarketCard(f.game,f.saboteur,f.cardId):core.saboteurMarketPlayer(f.game,f.saboteur,f.buyer);
    const activation=entries(g,f.saboteur)[0]!;
    expect(powers(g,f.saboteur).saboteur).toMatchObject({tokensRemaining:2,marketUses:1,marketUsedThisRound:true,anySabotageUsedThisRound:true,programmingStatus:"PROGRAMMED"});
    g=toBuyer(finishPreparation(g),f.buyer);expect(core.marketPurchaseCost(g,f.buyer,f.cardId)).toBe(3);
    const before=g;g=core.purchaseMarketCard(g,f.buyer,"COMPONENT",0,[]);
    expect(g.players[f.buyer]!.resources.coins).toBe(before.players[f.buyer]!.resources.coins-3);
    const record=entries(g,f.saboteur)[0]!;expect(record.id).toBe(activation.id);expect(record.result).toEqual({id:`${activation.id}:result`,round:1,status:"APPLIED",reason:"PURCHASE"});
    expect(record.result).not.toHaveProperty("coinsSaved");expect(record.result).not.toHaveProperty("buyerId");
    if(kind==="card")expect(g.market.cardSabotages).not.toHaveProperty(f.cardId);
    else expect(g.market.playerSabotages[0]!.consumed).toBe(true);
    expect(powers(g,f.saboteur).saboteur).toMatchObject({tokensRemaining:2,marketUses:1,programmingStatus:"APPLIED"});
  });
  it("keeps an unbought card sabotage unresolved across rounds, then observes its later purchase",()=>{
    const f=fixture();let g=finishPreparation(core.saboteurMarketCard(f.game,f.saboteur,f.cardId));
    const original=entries(g,f.saboteur)[0]!;g=nextRound(g);
    expect(g.round).toBe(2);expect(entries(g,f.saboteur)[0]).toEqual(original);
    expect(g.market.cardSabotages[f.cardId]).toEqual({sourcePlayerId:f.saboteur});
    expect(powers(g,f.saboteur).programming[0]!.status).toBe("PROGRAMMED");
    g=toBuyer(finishPreparation(g),f.buyer);g=core.purchaseMarketCard(g,f.buyer,"COMPONENT",0,[]);
    expect(entries(g,f.saboteur)[0]).toMatchObject({id:original.id,round:1,result:{round:2,status:"APPLIED"}});
    expect(entries(g,f.saboteur)).toHaveLength(1);expect(g.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
  });
  it("observes a target's pass without consuming its marker or inventing a refund",()=>{
    const f=fixture();let g=toBuyer(finishPreparation(core.saboteurMarketPlayer(f.game,f.saboteur,f.buyer)),f.buyer);
    g=core.passMarket(g,f.buyer);const record=entries(g,f.saboteur)[0]!;
    expect(record.result).toMatchObject({status:"NO_EFFECT",reason:"TARGET_PASSED"});
    expect(g.market.playerSabotages[0]!.consumed).toBe(false);
    g=nextRound(g);expect(g.market.playerSabotages).toEqual([]);expect(entries(g,f.saboteur)[0]).toEqual(record);
    expect(g.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
  });
  it("never discloses an opponent's private discount through the Saboteur outcome",()=>{
    const f=fixture();f.game.cards.definitions.S133!.cost=0;
    let g=core.saboteurMarketCard(f.game,f.saboteur,f.cardId);g=core.strategistPlanMarket(g,f.strategist,f.cardId);
    g=toBuyer(finishPreparation(g),f.strategist);const coins=g.players[f.strategist]!.resources.coins;
    g=core.purchaseMarketCard(g,f.strategist,"COMPONENT",0,[]);
    expect(g.players[f.strategist]!.resources.coins).toBe(coins);
    expect(entries(g,f.strategist)[0]!.result).toMatchObject({coinsSaved:1,status:"APPLIED"});
    expect(entries(g,f.saboteur)[0]!.result).toEqual({id:`${entries(g,f.saboteur)[0]!.id}:result`,round:1,status:"APPLIED",reason:"PURCHASE"});
    expect(JSON.stringify(powers(g,f.saboteur))).not.toContain("STRATEGIST_PLAN_MARKET");
  });
  it("preserves all state/history on a refused activation or unaffordable purchase",()=>{
    const f=fixture();let g=core.saboteurMarketCard(f.game,f.saboteur,f.cardId),before=clone(g);
    expect(()=>core.saboteurMarketPlayer(g,f.saboteur,f.buyer)).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");expect(g).toEqual(before);
    g=core.passPreparation(g,f.saboteur);before=clone(g);
    expect(()=>core.saboteurMarketCard(g,f.saboteur,f.otherCardId)).toThrow("PREPARATION_ALREADY_COMPLETED");expect(g).toEqual(before);
    // Use another isolated copy for the purchase refusal.
    const prepared=toBuyer(finishPreparation(core.saboteurMarketCard(f.game,f.saboteur,f.cardId)),f.buyer);
    prepared.players[f.buyer]!.resources.coins=2;const serialized=JSON.stringify(prepared);
    expect(()=>core.purchaseMarketCard(prepared,f.buyer,"COMPONENT",0,[])).toThrow("INSUFFICIENT_COINS");expect(JSON.stringify(prepared)).toBe(serialized);
  });
  it("legacy markers resolve economically without fabricated historical events",()=>{
    const f=fixture();let g=core.saboteurMarketCard(f.game,f.saboteur,f.cardId);
    for(const p of Object.values(g.players))delete p.private.marketPowerHistory;
    g=toBuyer(finishPreparation(clone(g)),f.buyer);g=core.purchaseMarketCard(g,f.buyer,"COMPONENT",0,[]);
    expect(g.players[f.saboteur]!.private).not.toHaveProperty("marketPowerHistory");
    expect(powers(g,f.saboteur).history).toEqual({availability:"UNAVAILABLE",entries:[]});
    expect(powers(g,f.saboteur).saboteur!.programmingStatus).toBe("UNAVAILABLE");
  });
  it("a new activation on a historical snapshot starts a partial journal, not an invented past",()=>{
    const f=fixture();delete f.game.players[f.strategist]!.private.marketPowerHistory;
    f.game.players[f.strategist]!.private.marketRole.strategistCharges=2;
    const before=clone(f.game),g=core.strategistPlanMarket(f.game,f.strategist,f.cardId);
    expect(f.game).toEqual(before);expect(powers(g,f.strategist).history.availability).toBe("PARTIAL");
    expect(entries(g,f.strategist)).toHaveLength(1);expect(powers(g,f.strategist).strategist!.chargesRemaining).toBe(1);
  });
  it("cross-role projections contain only the viewer's powers and no internal journal metadata",()=>{
    const f=fixture();let g=core.strategistPlanMarket(f.game,f.strategist,f.cardId);g=core.saboteurMarketPlayer(g,f.saboteur,f.buyer);
    for(const id of Object.keys(g.players)){
      const view=core.projectGameView(g,id);expect(view.players.every(p=>!("private" in p))).toBe(true);
      expect(view).not.toHaveProperty("marketPowerHistory");if(view.own?.marketPowers)expect(view.own.marketPowers).not.toHaveProperty("schemaVersion");
      if(id===f.strategist){expect(view.own!.marketPowers).not.toHaveProperty("saboteur");expect(entries(g,id).every(e=>e.kind==="STRATEGIST_PLAN_MARKET")).toBe(true);}
      else if(id===f.saboteur){expect(view.own!.marketPowers).not.toHaveProperty("strategist");expect(entries(g,id).every(e=>e.kind==="SABOTEUR_MARKET_PLAYER")).toBe(true);}
      else expect(view.own).not.toHaveProperty("marketPowers");
    }
    const view=powers(g,f.strategist);view.history.entries[0]!.target={kind:"PLAYER",targetPlayerId:"projection-mutation"};
    expect(entries(g,f.strategist)[0]!.target).toMatchObject({kind:"CARD",cardInstanceId:f.cardId});
  });
  it("whitelists journal fields and never projects hidden metadata or an opponent's price",()=>{
    const f=fixture();let g=toBuyer(finishPreparation(core.saboteurMarketCard(f.game,f.saboteur,f.cardId)),f.buyer);
    g=core.purchaseMarketCard(g,f.buyer,"COMPONENT",0,[]);
    const record=g.players[f.saboteur]!.private.marketPowerHistory!.entries[0]!;
    Object.assign(record,{internalTrace:"PRIVATE_INTERNAL"});Object.assign(record.target,{secretRole:"PRIVATE_INTERNAL"});
    Object.assign(record.result!,{buyerBalance:99,coinsSaved:1,internalTrace:"PRIVATE_INTERNAL"});
    const view=powers(g,f.saboteur);
    expect(JSON.stringify(view)).not.toContain("PRIVATE_INTERNAL");
    expect(view.history.entries[0]!.result).not.toHaveProperty("buyerBalance");
    expect(view.history.entries[0]!.result).not.toHaveProperty("coinsSaved");
  });
  it.each(["STRATEGIST","CARD","PLAYER"] as const)("reconnects and restores %s while original command IDs prevent all duplicate effects",async kind=>{
    const f=fixture();const h=await memory(f.game);
    const owner=kind==="STRATEGIST"?f.strategist:f.saboteur,buyer=kind==="STRATEGIST"?f.strategist:f.buyer;
    const command:ClientCommand=kind==="STRATEGIST"?{type:"STRATEGIST_PLAN_MARKET",payload:{cardInstanceId:f.cardId}}:kind==="CARD"?{type:"SABOTEUR_MARKET_CARD",payload:{cardInstanceId:f.cardId}}:{type:"SABOTEUR_MARKET_PLAYER",payload:{targetPlayerId:buyer}};
    const activation={gameId:f.game.id,playerId:owner,expectedGameVersion:f.game.version,commandId:"original-plan",command};
    expect((await h.service.execute(activation)).ok).toBe(true);
    expect(await h.service.execute(activation)).toMatchObject({ok:true,duplicate:true});
    let g=(await h.repo.get(f.game.id))!;expect(entries(g,owner)).toHaveLength(1);
    // All subsequent state transitions use the real authoritative service and memory CAS.
    for(const id of Object.keys(g.players))expect((await h.send(id,`ready-${id}`,{type:"PASS_PREPARATION",payload:{}})).ok).toBe(true);
    while(core.currentMarketPlayer((await h.repo.get(g.id))!)!==buyer){const current=core.currentMarketPlayer((await h.repo.get(g.id))!)!;expect((await h.send(current,`pass-${current}`,{type:"PASS_MARKET",payload:{}})).ok).toBe(true);}
    g=(await h.repo.get(g.id))!;
    const purchase={gameId:g.id,playerId:buyer,expectedGameVersion:g.version,commandId:"original-buy",command:{type:"PURCHASE_MARKET" as const,payload:{tier:"COMPONENT" as const,slotIndex:0,prerequisiteStackIds:[]}}};
    expect((await h.service.execute(purchase)).ok).toBe(true);const saved=clone((await h.repo.get(g.id))!);
    const restored=await memory(saved),frames:ServerMessage[]=[];
    await restored.service.reconnect(g.id,{playerId:owner,send:m=>frames.push(m)});
    expect(frames[0]).toMatchObject({type:"RESYNC_REQUIRED",view:{own:{marketPowers:powers(saved,owner)}}});
    expect(await restored.service.execute(purchase)).toMatchObject({ok:true,duplicate:true});
    expect(await restored.service.execute(activation)).toMatchObject({ok:true,duplicate:true});
    expect(await restored.repo.get(g.id)).toEqual(saved);
    expect(entries(saved,owner)).toHaveLength(1);expect(entries(saved,owner)[0]!.result).not.toBeNull();
  });
  it("two concurrent activations commit only one charge, event and programming",async()=>{
    const f=fixture(),h=await memory(f.game);
    const base={gameId:f.game.id,playerId:f.saboteur,expectedGameVersion:f.game.version};
    const results=await Promise.all([
      h.service.execute({...base,commandId:"card",command:{type:"SABOTEUR_MARKET_CARD",payload:{cardInstanceId:f.cardId}}}),
      h.service.execute({...base,commandId:"player",command:{type:"SABOTEUR_MARKET_PLAYER",payload:{targetPlayerId:f.buyer}}}),
    ]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);const saved=(await h.repo.get(f.game.id))!;
    expect(entries(saved,f.saboteur)).toHaveLength(1);expect(saved.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
    expect(saved.players[f.saboteur]!.private.marketRole.saboteurMarketUses).toBe(1);
  });
  it("the dedicated ephemeral memory harness restores the owner's result without showing it to an opponent",async()=>{
    const clock=new ControlledClock(),h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock});
    let saved:core.GameState,owner:string,opponent:string;
    try{
      const session=await h.createGame("isolated-browser-powers136a-harness","official");let sequence=0;
      const send=async(playerId:string,command:ClientCommand)=>{
        const g=(await h.testing!.snapshot(session.gameId))!;
        const result=await h.testing!.execute({gameId:g.id,playerId,expectedGameVersion:g.version,commandId:`powers136a-${++sequence}`,command});
        expect(result.ok).toBe(true);await h.testing!.idle();
      };
      for(let i=1;i<=9;i++){
        const id=`player-${i}`,view=(await h.view(session.gameId,id))!;
        await send(id,{type:"SELECT_MISSIONS",payload:{missionIds:view.own!.missionDraft.offered.slice(0,2).map(m=>m.id)}});
      }
      let g=(await h.testing!.snapshot(session.gameId))!;
      owner=Object.values(g.players).find(p=>p.private.identity!.roleId==="SABOTEUR")!.id;
      opponent=g.priorityOrder[0]!;const target=g.market.rows[0]!.slots[0]!.cardInstanceId!;
      await send(owner,{type:"SABOTEUR_MARKET_CARD",payload:{cardInstanceId:target}});
      for(const id of Object.keys(g.players))await send(id,{type:"PASS_PREPARATION",payload:{}});
      await send(opponent,{type:"PURCHASE_MARKET",payload:{tier:"COMPONENT",slotIndex:0,prerequisiteStackIds:[]}});
      g=(await h.testing!.snapshot(session.gameId))!;saved=g;
      expect(g.market.cardSabotages).not.toHaveProperty(target);
      expect((await h.view(g.id,owner))!.own!.marketPowers!.history.entries[0]!.result).toMatchObject({status:"APPLIED",reason:"PURCHASE"});
    }finally{await h.close();}
    const restored=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock:new ControlledClock()});
    try{
      await restored.testing!.restore(saved!);await restored.testing!.idle();
      expect((await restored.view(saved!.id,owner!))!.own!.marketPowers).toEqual(powers(saved!,owner!));
      expect((await restored.view(saved!.id,opponent!))!.own).not.toHaveProperty("marketPowers");
      expect(await restored.testing!.snapshot(saved!.id)).toEqual(saved!);
    }finally{await restored.close();}
  });
});
