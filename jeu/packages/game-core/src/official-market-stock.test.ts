import { describe, expect, it } from "vitest";
import { buildMvp9MarketDeck, CANONICAL_MARKET_CATALOGUE } from "../../game-data/src/index";
import { prepareOfficialMarketStock, inspectOfficialMarketStock, officialMarketCapacity, shuffleOfficialMarketDecks } from "./official-market-stock";
import { createGame, addPlayer, startGame, beginRound, enterMarket, purchaseMarketCard, passMarket, projectGameView, advanceRoundEnd, type GameState } from "./index";

function prepared(seed?:number):GameState {
  const ordered=seed===undefined?buildMvp9MarketDeck().decks:shuffleOfficialMarketDecks(seed);
  let game=prepareOfficialMarketStock(createGame("isolated-step115-stock"),ordered);
  for(let i=1;i<=9;i++)game=addPlayer(game,{id:`p${i}`,displayName:`Fiction ${i}`});
  game=startGame(game,()=>0.42);
  return game;
}
function round(game:GameState,n:number){return beginRound({...game,phase:"ROUND_START",round:n-1});}
const counts=(game:GameState)=>Object.fromEntries(inspectOfficialMarketStock(game).categories.map(c=>[c.tier,c.visible.length]));

describe("Step 115 — opt-in official inventory on existing Market state",()=>{
  it("initializes 117 unique instances in four reserves without revealing or distributing any",()=>{
    const before=JSON.stringify(CANONICAL_MARKET_CATALOGUE);const input=createGame("isolated-initialization");const source=JSON.stringify(input);
    const game=prepareOfficialMarketStock(input,buildMvp9MarketDeck().decks);const view=inspectOfficialMarketStock(game);
    expect(Object.keys(game.cards.instances)).toHaveLength(117);expect(Object.keys(game.cards.definitions)).toHaveLength(87);
    expect(view.categories.map(c=>c.available.length)).toEqual([63,27,18,9]);
    expect(view.categories.every(c=>c.visible.length===0&&c.removed.length===0)).toBe(true);
    expect(new Set(view.categories.flatMap(c=>c.available)).size).toBe(117);
    expect(JSON.stringify(input)).toBe(source);expect(JSON.stringify(CANONICAL_MARKET_CATALOGUE)).toBe(before);
    const zero=new Set(CANONICAL_MARKET_CATALOGUE.filter(c=>c.quantity9P===0).map(c=>c.id));
    expect(Object.values(game.cards.instances).some(i=>zero.has(i.definitionId))).toBe(false);
    expect(()=>prepareOfficialMarketStock(game,buildMvp9MarketDeck().decks)).toThrow("MARKET_STOCK_ALREADY_INITIALIZED");
  });
  it("accepts an explicit permutation without inventing a shuffle or mutating its input",()=>{
    const order=buildMvp9MarketDeck().decks;order.COMPONENT.reverse();const before=JSON.stringify(order);
    const game=prepareOfficialMarketStock(createGame("isolated-permutation"),order);
    expect(game.market.rows[0]!.deck).toEqual(order.COMPONENT);expect(JSON.stringify(order)).toBe(before);
    order.COMPONENT.pop();expect(game.market.rows[0]!.deck).toHaveLength(63);
  });
  it("rejects missing, duplicate, zero-quantity or wrong-tier physical IDs",()=>{
    for(const corrupt of [
      (d:ReturnType<typeof buildMvp9MarketDeck>["decks"])=>{d.COMPONENT.pop();},
      (d:ReturnType<typeof buildMvp9MarketDeck>["decks"])=>{d.COMPONENT[0]=d.COMPONENT[1]!;},
      (d:ReturnType<typeof buildMvp9MarketDeck>["decks"])=>{d.COMPONENT[0]="ant_component_train_d_atterrissage#1";},
      (d:ReturnType<typeof buildMvp9MarketDeck>["decks"])=>{d.COMPONENT[0]=d.WEAPON[0]!;}
    ]){const order=buildMvp9MarketDeck().decks;corrupt(order);expect(()=>prepareOfficialMarketStock(createGame("isolated-bad-order"),order)).toThrow("INVALID_OFFICIAL_MARKET_ORDER");}
  });
  it.each([1,2,3,4,5,9])("uses existing visibility rules in round %s without premature unlocks",n=>{
    const game=round(prepared(),n);expect(counts(game)).toEqual({COMPONENT:7,WEAPON:6,HEAVY_WEAPON:n>=3?3:0,FORBIDDEN_ARSENAL:n>=5?1:0});
    expect(officialMarketCapacity(n)).toEqual(counts(game));
    const buyer=game.priorityOrder[0]!;
    if(n<3)expect(()=>purchaseMarketCard({...game,phase:"MARKET"},buyer,"HEAVY_WEAPON",0,[])).toThrow("MARKET_ROW_LOCKED");
    if(n<5)expect(()=>purchaseMarketCard({...game,phase:"MARKET"},buyer,"FORBIDDEN_ARSENAL",0,[])).toThrow("MARKET_ROW_LOCKED");
  });
  it("preserves unsold slots at 2→3 and 4→5 under the step 116 LOCKED rule",()=>{
    let game=round(prepared(),2);const visible=inspectOfficialMarketStock(game).categories[0]!.visible;
    game=round(game,3);expect(inspectOfficialMarketStock(game).categories[0]!.visible).toEqual(visible);
    expect(counts(game).HEAVY_WEAPON).toBe(3);
    game=round(game,4);const heavy=inspectOfficialMarketStock(game).categories[2]!.visible;
    game=round(game,5);expect(inspectOfficialMarketStock(game).categories[2]!.visible).toEqual(heavy);expect(counts(game).FORBIDDEN_ARSENAL).toBe(1);
  });
  it("delegates buying/construction/refill to the core and does not return removed instances",()=>{
    let game=enterMarket(round(prepared(),1));const before=JSON.stringify(game);
    const row=game.market.rows[0]!,id=row.slots[0]!.cardInstanceId!,replacement=row.deck[0]!;
    const built=purchaseMarketCard(game,game.priorityOrder[0]!,"COMPONENT",0,[]);
    expect(JSON.stringify(game)).toBe(before);
    const inventory=inspectOfficialMarketStock(built).categories[0]!;
    expect(inventory.removed).toEqual([id]);expect(inventory.visible).toContain(replacement);
    expect(inventory.available).not.toContain(id);expect(inventory.visible).not.toContain(id);
    expect(built.players[game.priorityOrder[0]!]!.stacks[0]!.activeCardInstanceId).toBe(id);
    expect(()=>purchaseMarketCard(built,game.priorityOrder[0]!,"COMPONENT",0,[])).toThrow("NOT_MARKET_TURN");
    game=round(built,2);expect(inspectOfficialMarketStock(game).categories[0]!.removed).toContain(id);
  });
  it("exhausts all 63 components across nine fictitious market cycles without duplicates or recycling",()=>{
    let game=prepared(116);const removed=new Set<string>();
    for(let n=1;n<=9;n++){
      game=enterMarket(round(game,n));
      for(let i=0;i<9;i++){
        const buyer=game.priorityOrder[game.market.activePlayerIndex]!;
        const row=game.market.rows[0]!;const index=row.slots.findIndex(s=>s.cardInstanceId);
        if(index<0)game=passMarket(game,buyer);
        else{
          const id=row.slots[index]!.cardInstanceId!;expect(removed.has(id)).toBe(false);removed.add(id);
          // Supply test purchasing power; this isolates stock from economics.
          game={...game,players:{...game.players,[buyer]:{...game.players[buyer]!,resources:{...game.players[buyer]!.resources,coins:8}}}};
          game=purchaseMarketCard(game,buyer,"COMPONENT",index,[]);
        }
        const inventory=inspectOfficialMarketStock(game);
        expect(inventory.categories[0]!.removed.length).toBe(removed.size);
      }
      game=JSON.parse(JSON.stringify(game)) as GameState;
    }
    expect(removed.size).toBe(63);const components=inspectOfficialMarketStock(game).categories[0]!;
    expect(components).toMatchObject({available:[],visible:[],emptySlots:7,reserveExhausted:true,exhausted:true});
    expect(new Set(Object.values(game.players).flatMap(p=>p.stacks.flatMap(s=>s.cardInstanceIds))).size).toBe(63);
    const before=JSON.stringify(game);const ended=advanceRoundEnd({...game,phase:"ROUND_END"});
    expect(ended).toMatchObject({phase:"TRUTH_PHASE",round:9});expect(ended.market).toEqual(game.market);
    expect(JSON.stringify(game)).toBe(before);expect(()=>officialMarketCapacity(10)).toThrow("INVALID_MARKET_ROUND");
  });
  it("round-trips IDs and reserve/visible/removed partitions without reading any player's secrets",()=>{
    const game=enterMarket(round(prepared(),5));const snapshot=JSON.parse(JSON.stringify(game)) as GameState;
    expect(inspectOfficialMarketStock(snapshot)).toEqual(inspectOfficialMarketStock(game));
    Object.defineProperty(snapshot,"players",{get(){throw new Error("NO_PLAYER_ACCESS_ALLOWED");}});
    expect(inspectOfficialMarketStock(snapshot)).toEqual(inspectOfficialMarketStock(game));
    for(const p of Object.values(game.players)){
      const view=projectGameView(game,p.id);expect(JSON.stringify(view)).not.toContain('"available":');expect(view.market!.rows.every(r=>!('deck' in r))).toBe(true);
    }
  });
  it("rejects restored duplicates, premature visibility and changed canonical characteristics",()=>{
    const original=round(prepared(),1);
    const duplicate=JSON.parse(JSON.stringify(original)) as GameState;duplicate.market.rows[0]!.deck.push(duplicate.market.rows[0]!.slots[0]!.cardInstanceId!);
    expect(()=>inspectOfficialMarketStock(duplicate)).toThrow("DUPLICATE_MARKET_INSTANCE");
    const premature=JSON.parse(JSON.stringify(original)) as GameState;premature.market.rows[2]!.locked=false;
    expect(()=>inspectOfficialMarketStock(premature)).toThrow("INVALID_OFFICIAL_MARKET_VISIBILITY");
    const changed=JSON.parse(JSON.stringify(original)) as GameState;changed.cards.definitions[CANONICAL_MARKET_CATALOGUE[0]!.id]!.pm=99;
    expect(()=>inspectOfficialMarketStock(changed)).toThrow("INVALID_OFFICIAL_MARKET_DEFINITION");
  });
});

describe("Step 116 — seeded official Market lifecycle, never activated",()=>{
  it("reproduces all four permutations for the same seed and varies each with another seed",()=>{
    const a=shuffleOfficialMarketDecks(116),b=shuffleOfficialMarketDecks(116),c=shuffleOfficialMarketDecks(117);
    expect(a).toEqual(b);
    for(const tier of ["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"] as const){
      expect(a[tier]).not.toEqual(c[tier]);
      expect(a[tier]).not.toEqual(buildMvp9MarketDeck().decks[tier]);
    }
    a.COMPONENT.pop();expect(shuffleOfficialMarketDecks(116)).toEqual(b);
  });
  it("accepts zero and uint32 maximum, rejects absent, fractional and out-of-range seeds",()=>{
    for(const seed of [0,0xffffffff])expect(shuffleOfficialMarketDecks(seed)).toEqual(shuffleOfficialMarketDecks(seed));
    for(const seed of [NaN,Infinity,-1,1.5,0x100000000,undefined as unknown as number]){
      expect(()=>shuffleOfficialMarketDecks(seed)).toThrow("INVALID_MARKET_SEED");
    }
  });
  it("preserves 117 unique physical IDs and each category without touching definitions or using Math.random",()=>{
    const original=JSON.stringify(CANONICAL_MARKET_CATALOGUE),random=Math.random;
    let decks:ReturnType<typeof shuffleOfficialMarketDecks>;
    Math.random=()=>{throw new Error("IMPLICIT_RANDOM_FORBIDDEN");};
    try{decks=shuffleOfficialMarketDecks(20261027);}finally{Math.random=random;}
    const reference=buildMvp9MarketDeck().decks;
    expect(Object.values(decks).map(d=>d.length)).toEqual([63,27,18,9]);
    expect(new Set(Object.values(decks).flat()).size).toBe(117);
    for(const tier of Object.keys(reference) as (keyof typeof reference)[]){
      expect([...decks[tier]].sort()).toEqual([...reference[tier]].sort());
    }
    const zeroIds=CANONICAL_MARKET_CATALOGUE.filter(d=>d.quantity9P===0).map(d=>d.id);
    expect(Object.values(decks).flat().some(id=>zeroIds.includes(id.split("#")[0]!))).toBe(false);
    expect(JSON.stringify(CANONICAL_MARKET_CATALOGUE)).toBe(original);
  });
  it("does not draw, discard or reshuffle a full row on Market entry or round changes",()=>{
    let game=round(prepared(116),1);
    const first=JSON.stringify(game.market.rows);
    game=enterMarket(game);expect(JSON.stringify(game.market.rows)).toBe(first);
    game=round(game,2);expect(JSON.stringify(game.market.rows)).toBe(first);
    const components=game.market.rows[0]!,weapons=game.market.rows[1]!;
    game=round(game,3);
    expect(game.market.rows[0]).toEqual(components);expect(game.market.rows[1]).toEqual(weapons);
    expect(counts(game).HEAVY_WEAPON).toBe(3);expect(counts(game).FORBIDDEN_ARSENAL).toBe(0);
    const heavy=game.market.rows[2]!;
    game=round(game,5);expect(game.market.rows[2]).toEqual(heavy);expect(counts(game).FORBIDDEN_ARSENAL).toBe(1);
    expect(inspectOfficialMarketStock(game).categories.every(c=>c.removed.length===0)).toBe(true);
  });
  it("restores the exact next draw after purchase and round change without replaying the seed",()=>{
    const initial=enterMarket(round(prepared(116),1)),row=initial.market.rows[0]!;
    const purchased=row.slots[0]!.cardInstanceId!,next=row.deck[0]!;
    const bought=purchaseMarketCard(initial,initial.priorityOrder[0]!,"COMPONENT",0,[]);
    expect(bought.market.rows[0]!.slots[0]!.cardInstanceId).toBe(next);
    expect(bought.market.rows[0]!.slots.slice(1)).toEqual(row.slots.slice(1));
    expect(bought.market.rows[0]!.deck).toEqual(row.deck.slice(1));
    expect(bought.market.rows.slice(1)).toEqual(initial.market.rows.slice(1));
    const restored=JSON.parse(JSON.stringify(bought)) as GameState;
    const uninterrupted=enterMarket(round(bought,2)),resumed=enterMarket(round(restored,2));
    expect(resumed).toEqual(uninterrupted);
    const buyer=resumed.priorityOrder[0]!;
    const continued=purchaseMarketCard(resumed,buyer,"COMPONENT",1,[]);
    expect(continued).toEqual(purchaseMarketCard(uninterrupted,buyer,"COMPONENT",1,[]));
    const inventory=inspectOfficialMarketStock(continued).categories[0]!;
    expect(inventory.removed).toContain(purchased);
    expect(inventory.available).not.toContain(purchased);expect(inventory.visible).not.toContain(purchased);
    expect(inventory.removed).toHaveLength(2);
  });
});
