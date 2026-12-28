import { describe, expect, it } from "vitest";
import { addPlayer, createGame, enterMarket, installCardCatalog, purchaseMarketCard, alignmentForceBonus, projectGameView, type GameState } from "./index";
import type { CardDefinition, CardFamily, Recipe, Requirement } from "../../game-data/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "../../../apps/server/src/index";

// Technical fixture definitions only. No official catalogue/deck is imported.
const active=(tier:"COMPONENT"|"WEAPON"|"HEAVY_WEAPON",family?:CardFamily):Requirement=>({kind:"ACTIVE_CARD",tier,...(family?{family}:{})});
const branch=(...requirements:Requirement[])=>({requirements});
const definition=(id:string,tier:CardDefinition["tier"],families:CardFamily[],pm=1):CardDefinition=>({id,name:`Technical ${id}`,tier,families,cost:0,pm});
function fixture(recipe:Recipe,ingredients:CardDefinition[],families:CardFamily[]=["AIR"]):GameState {
  const result:CardDefinition={id:"RESULT",name:"Technical result",tier:"FORBIDDEN_ARSENAL",families,cost:1,pm:5,recipe};
  let game=installCardCatalog(createGame("isolated-step113-recipes"),[...ingredients,result],{COMPONENT:[],WEAPON:[],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:["RESULT#1","RESULT#2"]});
  for(const id of ["buyer","other"])game=addPlayer(game,{id,displayName:id});
  for(const p of Object.values(game.players))p.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  for(const d of ingredients){
    const iid=`${d.id}#owned`;game.cards.instances[iid]={id:iid,definitionId:d.id};
    game.players.buyer!.stacks.push({id:`stack-${d.id}`,ownerId:"buyer",cardInstanceIds:[iid],activeCardInstanceId:iid,totalPM:d.pm});
  }
  game.players.buyer!.constructedCardCount=ingredients.length;
  const cardsPM=ingredients.reduce((n,d)=>n+d.pm,0);game.players.buyer!.private.score={cardsPM,missionsPM:0,rolePM:0,truthPM:0,totalPM:cardsPM};
  return enterMarket({...game,round:5});
}
const buy=(g:GameState,stacks:string[])=>purchaseMarketCard(g,"buyer","FORBIDDEN_ARSENAL",0,stacks);
const selected=(g:GameState)=>g.players.buyer!.stacks.map(s=>s.id);
function unchangedOnRefusal(game:GameState,stacks:string[],message:string){
  const before=JSON.stringify(game);expect(()=>buy(game,stacks)).toThrow(message);expect(JSON.stringify(game)).toBe(before);
}

describe("Step 113 — LOCKED UNIVERSAL and distinct physical ingredients",()=>{
  it.each(["AIR","NAVAL","LAND"] as const)("UNIVERSAL fills one %s slot without an alignment bonus",family=>{
    const game=fixture({branches:[branch(active("WEAPON",family))]},[definition("U","WEAPON",["UNIVERSAL"])], ["UNIVERSAL"]);
    expect(alignmentForceBonus(game,game.players.buyer!)).toBe(0);
    const built=buy(game,selected(game));expect(built.players.buyer!.stacks).toHaveLength(1);
    expect(alignmentForceBonus(built,built.players.buyer!)).toBe(0);
  });
  it("does not reuse one UNIVERSAL for two slots, by missing a pile or duplicating its selection",()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"),active("WEAPON","NAVAL"))]},[definition("U","WEAPON",["UNIVERSAL"])]);
    unchangedOnRefusal(game,["stack-U"],"INVALID_RECIPE");
    unchangedOnRefusal(game,["stack-U","stack-U"],"DUPLICATE_STACK");
  });
  it("refuses the same physical instance hidden in two distinct selected stacks",()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"),active("WEAPON","NAVAL"))]},[definition("U","WEAPON",["UNIVERSAL"])]);
    game.players.buyer!.stacks.push({...game.players.buyer!.stacks[0]!,id:"alias-stack"});
    unchangedOnRefusal(game,["stack-U","alias-stack"],"DUPLICATE_CARD_INSTANCE");
  });
  it("refuses overlapping consumed history as well as overlapping active tops",()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"),active("WEAPON","NAVAL"))]},[definition("A","WEAPON",["AIR"]),definition("N","WEAPON",["NAVAL"])]);
    game.cards.definitions.C=definition("C","COMPONENT",["AIR"]);game.cards.instances['C#old']={id:'C#old',definitionId:'C'};
    for(const st of game.players.buyer!.stacks){st.cardInstanceIds.unshift('C#old');st.totalPM+=1;}
    unchangedOnRefusal(game,selected(game),"DUPLICATE_CARD_INSTANCE");
  });
  it("keeps ownership and active-top restrictions",()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"))]},[definition("A","WEAPON",["AIR"])]);
    unchangedOnRefusal(game,["foreign-stack"],"STACK_NOT_OWNED");
    game.cards.definitions.C=definition("C","COMPONENT",["AIR"]);game.cards.instances['C#top']={id:'C#top',definitionId:'C'};
    game.players.buyer!.stacks[0]!.cardInstanceIds.push('C#top');game.players.buyer!.stacks[0]!.activeCardInstanceId='C#top';
    unchangedOnRefusal(game,selected(game),"INVALID_RECIPE");
  });
});

describe("Step 113 — three army assignments and complete alternative branches",()=>{
  it.each([false,true])("accepts three distinct army slots, all ingredients UNIVERSAL = %s",universal=>{
    const ingredients=["AIR","NAVAL","LAND"].map((f,i)=>definition(`W${i}`,"WEAPON",[universal?"UNIVERSAL":f as CardFamily]));
    for(const recipe of [{branches:[branch({kind:"EACH_ARMY_WEAPON"})]},{branches:[branch(active("WEAPON","AIR"),active("WEAPON","NAVAL"),active("WEAPON","LAND"))]}]){
      const game=fixture(recipe,ingredients,["UNIVERSAL"]);const built=buy(game,selected(game));
      expect(built.players.buyer!.stacks[0]!.cardInstanceIds).toHaveLength(4);
      expect(new Set(built.players.buyer!.stacks[0]!.cardInstanceIds).size).toBe(4);
    }
  });
  it("backtracks hybrids/jokers to a valid assignment rather than greedily spending the only AIR",()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"),active("WEAPON","NAVAL"),active("WEAPON","LAND"))]},[
      definition("HYBRID","WEAPON",["AIR","NAVAL"]),definition("A","WEAPON",["AIR"]),definition("U","WEAPON",["UNIVERSAL"])
    ]);
    expect(buy(game,selected(game)).players.buyer!.stacks).toHaveLength(1);
  });
  it("rejects missing army coverage and reusing a single joker in EACH_ARMY_WEAPON",()=>{
    const recipe={branches:[branch({kind:"EACH_ARMY_WEAPON" as const})]};
    const game=fixture(recipe,[definition("A1","WEAPON",["AIR"]),definition("A2","WEAPON",["AIR"]),definition("U","WEAPON",["UNIVERSAL"])]);
    unchangedOnRefusal(game,selected(game),"INVALID_RECIPE");
    unchangedOnRefusal(game,["stack-A1","stack-U","stack-U"],"DUPLICATE_STACK");
  });
  const alternative={branches:[branch(active("HEAVY_WEAPON","AIR"),active("COMPONENT")),branch(active("WEAPON","AIR"),active("WEAPON","AIR"))]};
  it("accepts the first complete alternative branch",()=>{
    const game=fixture(alternative,[definition("H","HEAVY_WEAPON",["AIR"]),definition("C","COMPONENT",["NAVAL"])]);
    expect(buy(game,selected(game)).players.buyer!.stacks).toHaveLength(1);
  });
  it("accepts the second complete alternative branch",()=>{
    const game=fixture(alternative,[definition("A","WEAPON",["AIR"]),definition("U","WEAPON",["UNIVERSAL"])]);
    expect(buy(game,selected(game)).players.buyer!.stacks).toHaveLength(1);
  });
  it("rejects a mixture of two incomplete branches without any partial consumption",()=>{
    const game=fixture(alternative,[definition("H","HEAVY_WEAPON",["AIR"]),definition("A","WEAPON",["AIR"])]);
    unchangedOnRefusal(game,selected(game),"INVALID_RECIPE");
  });
  it("preserves grouped same-family weapon matching, with no fourth army",()=>{
    const game=fixture({branches:[branch({kind:"SAME_FAMILY_WEAPONS",count:3})]},[
      definition("AN","WEAPON",["AIR","NAVAL"]),definition("N","WEAPON",["NAVAL"]),definition("U","WEAPON",["UNIVERSAL"])
    ]);
    expect(buy(game,selected(game)).players.buyer!.stacks).toHaveLength(1);
  });
});

describe("Step 113 — independent links to the constructed card, merge and atomicity",()=>{
  // Compiled form for a hybrid AIR/NAVAL target: each ingredient independently
  // matches one of the target families, never necessarily the other ingredient.
  const linkedHybrid={branches:(["AIR","NAVAL"] as const).flatMap(f=>(["AIR","NAVAL"] as const).map(g=>branch(active("HEAVY_WEAPON",f),active("WEAPON",g))))};
  it("accepts AIR and NAVAL ingredients linked independently to a hybrid target",()=>{
    const game=fixture(linkedHybrid,[definition("H","HEAVY_WEAPON",["AIR"]),definition("W","WEAPON",["NAVAL"])],["AIR","NAVAL"]);
    expect(buy(game,selected(game)).players.buyer!.stacks).toHaveLength(1);
  });
  it("refuses one ingredient incompatible with the target families",()=>{
    const game=fixture(linkedHybrid,[definition("H","HEAVY_WEAPON",["AIR"]),definition("W","WEAPON",["LAND"])],["AIR","NAVAL"]);
    unchangedOnRefusal(game,selected(game),"INVALID_RECIPE");
  });
  it("uses the consolidated R08 shape for a UNIVERSAL target without forcing mutual linkage",()=>{
    const game=fixture({branches:[branch(active("HEAVY_WEAPON"),active("WEAPON"))]},[
      definition("H","HEAVY_WEAPON",["AIR"]),definition("W","WEAPON",["NAVAL"])
    ],["UNIVERSAL"]);
    expect(buy(game,selected(game)).players.buyer!.stacks).toHaveLength(1);
  });
  it("merges all card histories exactly once, keeps PM/alignment, debits once, refills and protects private details",()=>{
    const game=fixture(linkedHybrid,[definition("H","HEAVY_WEAPON",["AIR"],4),definition("W","WEAPON",["NAVAL"],2)],["AIR","NAVAL"]);
    game.cards.definitions.OLD=definition("OLD","COMPONENT",["AIR"],1);game.cards.instances['OLD#1']={id:'OLD#1',definitionId:'OLD'};
    game.players.buyer!.stacks[0]!.cardInstanceIds.unshift('OLD#1');game.players.buyer!.stacks[0]!.totalPM=5;
    game.players.buyer!.private.score.cardsPM=7;game.players.buyer!.private.score.totalPM=7;
    const before=JSON.stringify(game);const built=buy(game,selected(game));const p=built.players.buyer!;
    expect(JSON.stringify(game)).toBe(before);expect(p.stacks).toHaveLength(1);
    expect(p.stacks[0]).toMatchObject({cardInstanceIds:['OLD#1','H#owned','W#owned','RESULT#1'],activeCardInstanceId:'RESULT#1',totalPM:12});
    expect(p.private.score).toMatchObject({cardsPM:12,totalPM:12});
    expect(p.resources.coins).toBe(game.players.buyer!.resources.coins-1);expect(p.constructedCardCount).toBe(game.players.buyer!.constructedCardCount+1);
    expect(alignmentForceBonus(built,p)).toBe(3); // consumed OLD + H, and new hybrid
    expect(built.market.rows.find(r=>r.tier==='FORBIDDEN_ARSENAL')!.slots[0]!.cardInstanceId).toBe('RESULT#2');
    const own=projectGameView(built,'buyer'),other=projectGameView(built,'other');
    expect(own.ownStacks).toHaveLength(1);expect(other.ownStacks).toEqual([]);
    expect(other.players.find(x=>x.id==='buyer')).toMatchObject({constructedCardCount:3});
    expect(JSON.stringify(other)).not.toContain('OLD#1');expect(other.players.find(x=>x.id==='buyer')).not.toHaveProperty('score');
    unchangedOnRefusal(built,['stack-H','stack-W'],'NOT_MARKET_TURN');
  });
  it("cannot consume an old stack again on a subsequent buyer turn",()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"))]},[definition("A","WEAPON",["AIR"])]);
    const built=buy(game,selected(game));
    const next={...built,market:{...built.market,activePlayerIndex:0}};
    unchangedOnRefusal(next,['stack-A'],'STACK_NOT_OWNED');
  });
  it("keeps authoritative replay and concurrent construction to one committed consumption",async()=>{
    const game=fixture({branches:[branch(active("WEAPON","AIR"))]},[definition("U","WEAPON",["UNIVERSAL"])]);
    const repo=new InMemoryGameRepository();await repo.put(game);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const env={gameId:game.id,playerId:'buyer',commandId:'fiction-build-a',expectedGameVersion:game.version,command:{type:'PURCHASE_MARKET' as const,payload:{tier:'FORBIDDEN_ARSENAL' as const,slotIndex:0,prerequisiteStackIds:['stack-U']}}};
    const results=await Promise.all([service.execute(env),service.execute({...env,commandId:'fiction-build-b'})]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);expect(results.find(r=>!r.ok)).toMatchObject({code:'VERSION_CONFLICT'});
    const saved=(await repo.get(game.id))!;expect(saved.players.buyer!.stacks[0]!.cardInstanceIds).toEqual(['U#owned','RESULT#1']);
    expect(saved.players.buyer!.private.score.cardsPM).toBe(6);expect(saved.players.buyer!.resources.coins).toBe(2);
    const winner=results.find(r=>r.ok)!;expect(await service.execute({...env,commandId:winner.commandId})).toMatchObject({ok:true,duplicate:true});
    expect(await repo.get(game.id)).toBe(saved);
  });
});
