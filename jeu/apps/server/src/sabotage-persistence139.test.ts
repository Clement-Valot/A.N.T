import {describe,it,expect,vi} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {sabotageFixture,finishPreparation,toBuyer} from "../../../packages/game-core/src/sabotage133.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";
import type {CommandEnvelope} from "../../../packages/protocol/src/index";
import {createIsolatedServer} from "./isolated-server";
import {ControlledClock,schedulerEntropy,schedulerEnv} from "./scheduler-test.fixture";
import {reconcileDeadlines,defaultDeadlineRuntime} from "./deadlines";

vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
const clone=<T>(g:T):T=>JSON.parse(JSON.stringify(g));
function completeSabotageRound(game:core.GameState){
  while(game.phase==="MARKET")game=core.passMarket(game,core.currentMarketPlayer(game)!);
  for(const id of Object.keys(game.players))game=core.programMilitaryAction(game,id,"EXERCISE");
  game=resolveAutomaticMilitaryPhases(game);
  for(const id of Object.keys(game.players))game=core.passAccusation(game,id);
  if(game.phase==="ACCUSATION_WINDOW")game=core.strategistPassIntervention(game,Object.values(game.players).find(p=>p.private.identity!.roleId==="STRATEGIST")!.id);
  return resolveAutomaticMilitaryPhases(game);
}
function fixture(){const f=sabotageFixture();return {...f,game:core.saboteurMarketCard(f.game,f.saboteur,f.cardId)};}
const history=(g:core.GameState,id:string)=>core.projectGameView(g,id).own!.marketPowers!.history;
function envelope(g:core.GameState,id:string,slotIndex=0,commandId="s139-purchase"):CommandEnvelope{
  return {gameId:g.id,playerId:id,expectedGameVersion:g.version,commandId,command:{type:"PURCHASE_MARKET",payload:{tier:"COMPONENT",slotIndex,prerequisiteStackIds:[]}}};
}
async function memory(g:core.GameState,repo=new InMemoryGameRepository()){
  await repo.put(g);return {repo,service:new AuthoritativeGameService(repo,new ConnectionHub())};
}
describe("139.C physical card sabotage persistence",()=>{
  it.each([0,5])("isolated scheduler expires at 20s with %i coins, never early or twice",async(coins)=>{
    const f=fixture(),clock=new ControlledClock();let g=toBuyer(finishPreparation(f.game),f.buyer);
    g.players[f.buyer]!.resources.coins=coins;g.id="isolated-browser-sabotage139-clock";
    const before:core.GameState={...g,phase:"ROUND_START",deadlines:{schemaVersion:1,generation:0,window:null}};
    g=reconcileDeadlines(before,g,{...defaultDeadlineRuntime,now:()=>clock.now(),windowId:()=>"s139-clock",random:()=>0});
    const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock});
    try{
      await h.testing!.restore(g);await clock.advance(19999,()=>h.testing!.idle());
      expect((await h.testing!.snapshot(g.id))!.market.cardSabotages[f.cardId]).toBeDefined();
      expect((await h.testing!.snapshot(g.id))!.players[f.buyer]!.resources.coins).toBe(coins);
      await clock.advance(1,()=>h.testing!.idle());const after=(await h.testing!.snapshot(g.id))!;
      expect(after.players[f.buyer]!.resources.coins).toBe(coins===0?0:2);
      if(coins===0){expect(after.market.cardSabotages[f.cardId]).toBeDefined();expect(history(after,f.saboteur).entries[0]!.result).toBeNull();}
      else{expect(after.market.cardSabotages[f.cardId]).toBeUndefined();expect(history(after,f.saboteur).entries[0]!.result).toMatchObject({status:"APPLIED"});}
      await clock.advance(0,()=>h.testing!.idle());expect(await h.testing!.snapshot(g.id)).toEqual(after);
      expect(h.schedulerDiagnostics()!.errors).toEqual([]);
    }finally{await h.close();}expect(clock.tasks.size).toBe(0);
  });
  it("survives three complete unsold rounds, then resolves once in round four without refund",async()=>{
    const f=fixture();let g=f.game;const activation=history(g,f.saboteur).entries[0]!;
    for(let round=1;round<=3;round++){
      g=completeSabotageRound(finishPreparation(g));expect(g).toMatchObject({phase:"PREPARATION",round:round+1});
      expect(g.market.cardSabotages[f.cardId]).toEqual({sourcePlayerId:f.saboteur});
      expect(g.market.rows[0]!.slots[0]!.cardInstanceId).toBe(f.cardId);
      expect(history(g,f.saboteur).entries).toEqual([activation]);
    }
    g=toBuyer(finishPreparation(clone(g)),f.buyer);const {repo,service}=await memory(g),command=envelope(g,f.buyer);
    const projected=core.projectGameView(g,f.buyer).market!.rows[0]!.slots[0]!;
    expect(projected).toHaveProperty("cost",3);
    expect((await service.execute(command)).ok).toBe(true);const after=(await repo.get(g.id))!;
    expect(after.players[f.buyer]!.resources.coins).toBe(g.players[f.buyer]!.resources.coins-3);
    expect(after.market.cardSabotages[f.cardId]).toBeUndefined();
    expect(history(after,f.saboteur).entries).toEqual([{...activation,result:{id:activation.id+":result",round:4,status:"APPLIED",reason:"PURCHASE"}}]);
    expect(after.players[f.saboteur]!.private.role.saboteurTokens).toBe(2);
    expect(await service.execute(command)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toEqual(after);
  });
  it("same definition, other physical instance and replacement never inherit the marker",()=>{
    const f=fixture();const g=toBuyer(finishPreparation(f.game),f.buyer);
    expect(g.cards.instances[f.cardId]!.definitionId).toBe(g.cards.instances[f.otherCardId]!.definitionId);
    const other=core.purchaseMarketCard(g,f.buyer,"COMPONENT",1,[]);
    expect(other.market.cardSabotages).toEqual(g.market.cardSabotages);
    expect(core.marketPurchaseCost(other,f.buyer,other.market.rows[0]!.slots[1]!.cardInstanceId!)).toBe(2);
    expect(history(other,f.saboteur).entries[0]!.result).toBeNull();
  });
  it.each(["insufficient","invalid"])("refusal %s leaves marker, charge, history and entire snapshot intact",async(reason)=>{
    const f=fixture(),g=toBuyer(finishPreparation(f.game),f.buyer);
    if(reason==="insufficient")g.players[f.buyer]!.resources.coins=2;
    const before=clone(g),{repo,service}=await memory(g);
    expect((await service.execute(envelope(g,f.buyer,reason==="invalid"?99:0))).ok).toBe(false);
    expect(await repo.get(g.id)).toEqual(before);
  });
  it("CAS loser cannot persist speculative debit, consumed marker or result",async()=>{
    const f=fixture(),g=toBuyer(finishPreparation(f.game),f.buyer);
    class Reject extends InMemoryGameRepository{override async compareAndSwap(){return false;}}
    const {repo,service}=await memory(g,new Reject());const before=clone(g);
    expect(await service.execute(envelope(g,f.buyer))).toMatchObject({ok:false,code:"VERSION_CONFLICT"});
    expect(await repo.get(g.id)).toEqual(before);
  });
  it("concurrent distinct commands commit one debit and one history result",async()=>{
    const f=fixture(),g=toBuyer(finishPreparation(f.game),f.buyer),{repo,service}=await memory(g);
    const results=await Promise.all([service.execute(envelope(g,f.buyer)),service.execute(envelope(g,f.buyer,0,"s139-race"))]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);expect(results.filter(r=>!r.ok)).toHaveLength(1);
    const after=(await repo.get(g.id))!;expect(after.players[f.buyer]!.resources.coins).toBe(g.players[f.buyer]!.resources.coins-3);
    expect(history(after,f.saboteur).entries.filter(e=>e.result)).toHaveLength(1);
  });
  it("automatic purchase uses the same surcharged price and consumes exactly once",()=>{
    const f=fixture(),g=toBuyer(finishPreparation(f.game),f.buyer),after=core.timeoutMarket(g,f.buyer,()=>0);
    expect(after.players[f.buyer]!.resources.coins).toBe(g.players[f.buyer]!.resources.coins-3);
    expect(after.market.cardSabotages[f.cardId]).toBeUndefined();
    expect(history(after,f.saboteur).entries[0]!.result).toMatchObject({status:"APPLIED",reason:"PURCHASE"});
  });
  it("automatic PASS with no affordable component never consumes the marker",()=>{
    const f=fixture(),g=toBuyer(finishPreparation(f.game),f.buyer);g.players[f.buyer]!.resources.coins=0;
    const after=core.timeoutMarket(g,f.buyer,()=>0);
    expect(after.market.cardSabotages).toEqual(g.market.cardSabotages);
    expect(after.players[f.buyer]!.resources.coins).toBe(0);expect(history(after,f.saboteur)).toEqual(history(g,f.saboteur));
  });
  it.each(["modern","partial","unavailable","absent-marker"])("restores %s snapshot and reconnects without inventing private facts",async(mode)=>{
    const f=fixture();let g=completeSabotageRound(finishPreparation(f.game));g=clone(g);
    if(mode==="partial")g.players[f.saboteur]!.private.marketPowerHistory!.complete=false;
    if(mode==="unavailable"||mode==="absent-marker")delete g.players[f.saboteur]!.private.marketPowerHistory;
    if(mode==="absent-marker")g.market.cardSabotages={};
    const {repo,service}=await memory(g),before=clone(g);
    for(const id of Object.keys(g.players)){
      const view=await service.reconnect(g.id,{playerId:id,send:()=>{}});
      expect(view).toEqual(core.projectGameView(g,id));expect(view!.market).not.toHaveProperty("cardSabotages");
      if(id!==f.saboteur)expect(JSON.stringify(view!.own?.marketPowers??{})).not.toContain(f.cardId);
    }
    expect(history(g,f.saboteur).availability).toBe(mode==="partial"?"PARTIAL":mode==="modern"?"AVAILABLE":"UNAVAILABLE");
    expect(await repo.get(g.id)).toEqual(before);
    if(mode==="absent-marker")expect(core.marketPurchaseCost(g,f.buyer,f.cardId)).toBe(2);
    else expect(g.market.cardSabotages[f.cardId]).toEqual({sourcePlayerId:f.saboteur});
  });
});
