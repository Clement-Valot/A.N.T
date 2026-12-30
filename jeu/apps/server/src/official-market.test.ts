import {describe,it,expect,vi} from "vitest";
import {createLocalTestGame,restoreOrCreateLocalTestGame} from "./local-test-game";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {beginRound,enterMarket,passMarket,projectGameView,selectMissionDraft,alignmentForceBonus,type GameState} from "../../../packages/game-core/src/index";
import {prepareOfficialMarketStock,shuffleOfficialMarketDecks,inspectOfficialMarketStock} from "../../../packages/game-core/src/official-market-stock";
import {CANONICAL_MARKET_CATALOGUE,MISSIONS_V1} from "../../../packages/game-data/src/index";
const {readFileSync}=await vi.importActual<{readFileSync(path:URL,encoding:"utf8"):string}>("node:fs");

const official=(seed=117)=>createLocalTestGame("isolated-step117-official",{catalogue:"official",seed,random:()=>0.42});
const restore=(g:GameState)=>JSON.parse(JSON.stringify(g)) as GameState;
function preparation(g:GameState):GameState {
  for(const id of Object.keys(g.players)){
    const offered=g.players[id]!.private.missionDraft.offeredMissionIds;
    const personal=offered.filter(m=>MISSIONS_V1.find(d=>d.id===m)!.scope!=="COLLECTIVE");
    const selected=personal.length>=2?personal.slice(0,2):[personal[0]!,offered.find(m=>m!==personal[0])!];
    g=selectMissionDraft(g,id,selected);
  }
  return beginRound(g);
}
function atRound(g:GameState,n:number){return beginRound({...g,phase:"ROUND_START",round:n-1});}
async function purchase(g:GameState,tier:"COMPONENT"|"WEAPON",slotIndex:number,stacks:string[]=[]) {
  const repo=new InMemoryGameRepository();await repo.put(g);
  const service=new AuthoritativeGameService(repo,new ConnectionHub());
  const result=await service.execute({gameId:g.id,playerId:g.priorityOrder[g.market.activePlayerIndex]!,commandId:`fiction-buy-${g.version}`,expectedGameVersion:g.version,command:{type:"PURCHASE_MARKET",payload:{tier,slotIndex,prerequisiteStackIds:stacks}}});
  expect(result.ok).toBe(true);
  return {game:(await repo.get(g.id))!,result};
}

describe("Step 117 — internal local creation and immutable snapshot selection",()=>{
  it("keeps the historical default, including an explicit historical request",()=>{
    for(const g of [createLocalTestGame("isolated-default",{random:()=>0.42}),createLocalTestGame("isolated-historical",{catalogue:"historical",random:()=>0.42})]){
      expect(g.phase).toBe("MISSION_DRAFT");expect(Object.keys(g.players)).toHaveLength(9);
      expect(g.cards).toEqual({definitions:{},instances:{}});expect(g.market.rows).toEqual([]);
    }
    expect(restoreOrCreateLocalTestGame("isolated-default",undefined).created).toBe(true);
  });
  it("creates official stock only on explicit request with a reproducible server seed",()=>{
    const a=official(),b=official();expect(a).toEqual(b);
    expect(a.market).not.toEqual(official(118).market);
    expect(Object.keys(a.cards.instances)).toHaveLength(117);
    expect(inspectOfficialMarketStock(a).categories.map(c=>c.available.length)).toEqual([63,27,18,9]);
    expect(new Set(Object.keys(a.cards.instances)).size).toBe(117);
    const entropy=vi.fn(()=>117);
    const fresh=restoreOrCreateLocalTestGame("isolated-entropy",undefined,"official",entropy);
    expect(entropy).toHaveBeenCalledTimes(1);
    expect(fresh.created).toBe(true);expect(Object.keys(fresh.game.cards.instances)).toHaveLength(117);
    expect(fresh.game).not.toHaveProperty("seed");
  });
  it("fails closed on invalid new-game configuration",()=>{
    expect(()=>restoreOrCreateLocalTestGame("isolated-bad",undefined,"offical")).toThrow("INVALID_MARKET_CATALOGUE");
    expect(()=>createLocalTestGame("isolated-bad",{seed:117})).toThrow("MARKET_SEED_REQUIRES_OFFICIAL_CATALOGUE");
    expect(()=>createLocalTestGame("isolated-bad",{catalogue:"official"})).toThrow("OFFICIAL_MARKET_SEED_REQUIRED");
  });
  it.each(["historical","official"] as const)("never applies creation flags to an existing %s snapshot",mode=>{
    const g=mode==="official"?official():createLocalTestGame("isolated-old",{random:()=>0.42});
    const stored=restore(g),before=JSON.stringify(stored);
    for(const flag of [undefined,"historical","official","invalid"]){
      const loaded=restoreOrCreateLocalTestGame(stored.id,stored,flag,()=>{throw new Error("RESTORE_MUST_NOT_DRAW_A_SEED");});
      expect(loaded).toEqual({game:stored,created:false});expect(loaded.game).toBe(stored);
      expect(JSON.stringify(stored)).toBe(before);
    }
    expect(()=>prepareOfficialMarketStock(stored,shuffleOfficialMarketDecks(999))).toThrow(mode==="official"?"MARKET_STOCK_ALREADY_INITIALIZED":"CATALOG_INSTALL_TOO_LATE");
    expect(()=>restoreOrCreateLocalTestGame("different-fiction",stored,"official")).toThrow("GAME_ID_MISMATCH");
  });
  it("has no player catalogue command and confines the option to the local creation branch",async()=>{
    const g=official(),repo=new InMemoryGameRepository();await repo.put(g);
    const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const r=await service.execute({gameId:g.id,playerId:"player-1",commandId:"fiction-illegal-mode",expectedGameVersion:g.version,command:{type:"SET_MARKET_CATALOGUE"} as never});
    expect(r.ok).toBe(false);expect(await repo.get(g.id)).toBe(g);
    const launcher=readFileSync(new URL("../../../scripts/dev-server.ts",import.meta.url),"utf8");
    expect(launcher).toContain("loadOrCreateLocalGame(gameId,id=>repository.get(id),database,process.env.ANT_MARKET_CATALOGUE,()=>randomBytes(4).readUInt32LE(0))");
    expect(launcher).not.toContain("repository.put(");
    expect(launcher).toContain("if(created)");
  });
  it.each([1,2,3,4,5,9])("projects only the authorized visible cards in round %s",n=>{
    const g=n===1?preparation(official()):atRound(official(),n);
    const sizes=[7,6,n>=3?3:0,n>=5?1:0];
    expect(g.market.rows.map(r=>r.slots.length)).toEqual(sizes);
    for(const p of Object.values(g.players)){
      const v=projectGameView(g,p.id),json=JSON.stringify(v);
      expect(v.market!.rows.map(r=>r.slots.length)).toEqual(sizes);
      expect(v.own!.armyId).toBe(p.private.identity!.armyId);
      expect(v.players.every(other=>!("identity" in other)&&!("private" in other))).toBe(true);
      expect(v.ownStacks).toEqual([]);expect(json).not.toContain('"seed"');expect(json).not.toContain('"deck"');
      for(const row of g.market.rows)for(const id of row.deck)expect(json).not.toContain(`"${id}"`);
      for(const row of v.market!.rows)for(const card of row.slots){
        if(!card)continue;
        const d=g.cards.definitions[g.cards.instances[card.instanceId]!.definitionId]!;
        expect(card).toMatchObject({definitionId:d.id,name:d.name,pm:d.pm,families:d.families});
        expect(card.cost).toBe(d.cost-(p.private.identity!.roleId==="MECHANIC"&&d.tier==="COMPONENT"&&d.cost>0?1:0));
      }
    }
  });
  it("buys real official ingredients and constructs an official weapon through the authoritative service",async()=>{
    // Locate a controlled seed with an AIR component and the canonical AIR
    // weapon visible. No fabricated card, price, recipe or stock insertion.
    let g:GameState|undefined;
    for(let seed=0;seed<100;seed++){
      const candidate=enterMarket(preparation(official(seed)));
      const air=candidate.market.rows[0]!.slots.find(s=>candidate.cards.definitions[candidate.cards.instances[s.cardInstanceId!]!.definitionId]!.families.includes("AIR"));
      const weapon=candidate.market.rows[1]!.slots.find(s=>candidate.cards.instances[s.cardInstanceId!]!.definitionId==="ant_weapon_chasseur_intercepteur");
      if(air&&weapon){g=candidate;break;}
    }
    expect(g).toBeDefined();let game=g!;const buyer=game.priorityOrder[0]!;
    // Fix only a fictional player's identity to isolate alignment and pricing.
    game.players[buyer]!.private.identity={armyId:"AIR",roleId:"SOLDIER"};
    const source=JSON.stringify(CANONICAL_MARKET_CATALOGUE);
    const row=game.market.rows[0]!,index=row.slots.findIndex(s=>game.cards.definitions[game.cards.instances[s.cardInstanceId!]!.definitionId]!.families.includes("AIR"));
    const iid=row.slots[index]!.cardInstanceId!,definition=game.cards.definitions[game.cards.instances[iid]!.definitionId]!;
    const coins=game.players[buyer]!.resources.coins,next=row.deck[0]!;
    game=(await purchase(game,"COMPONENT",index)).game;
    expect(game.players[buyer]!.resources.coins).toBe(coins-definition.cost);
    expect(game.players[buyer]!.private.score.cardsPM).toBe(definition.pm);
    expect(game.market.rows[0]!.slots[index]!.cardInstanceId).toBe(next);
    const unsold=restore(game).market.rows;
    while(game.phase==="MARKET")game=passMarket(game,game.priorityOrder[game.market.activePlayerIndex]!);
    game=enterMarket(atRound(restore(game),2));
    expect(game.market.rows).toEqual(unsold);
    // The Market order turns: the first buyer is last in round 2.
    while(game.priorityOrder[game.market.activePlayerIndex]!==buyer)game=passMarket(game,game.priorityOrder[game.market.activePlayerIndex]!);
    const weaponIndex=game.market.rows[1]!.slots.findIndex(s=>game.cards.instances[s.cardInstanceId!]!.definitionId==="ant_weapon_chasseur_intercepteur");
    const weaponId=game.market.rows[1]!.slots[weaponIndex]!.cardInstanceId!;
    const beforeCoins=game.players[buyer]!.resources.coins;
    const bought=await purchase(game,"WEAPON",weaponIndex,[game.players[buyer]!.stacks[0]!.id]);game=bought.game;
    const player=game.players[buyer]!;
    expect(player.resources.coins).toBe(beforeCoins-1);expect(player.stacks).toHaveLength(1);
    expect(player.stacks[0]!.cardInstanceIds).toEqual([iid,weaponId]);
    expect(player.stacks[0]!.totalPM).toBe(3);expect(player.private.score.cardsPM).toBe(3);
    expect(alignmentForceBonus(game,player)).toBe(2);
    expect(bought.result.ok&&bought.result.view?.ownStacks?.[0]?.activeCard.name).toBe("Chasseur Intercepteur");
    const snapshot=restore(game);expect(inspectOfficialMarketStock(snapshot)).toEqual(inspectOfficialMarketStock(game));
    game=atRound(snapshot,3);
    expect(game.players[buyer]!.stacks).toEqual(player.stacks);
    expect(inspectOfficialMarketStock(game).categories.flatMap(c=>c.removed)).toEqual(expect.arrayContaining([iid,weaponId]));
    expect(JSON.stringify(CANONICAL_MARKET_CATALOGUE)).toBe(source);
    for(const id of Object.keys(game.players).filter(id=>id!==buyer))expect(projectGameView(game,id).ownStacks).toEqual([]);
  });
});
