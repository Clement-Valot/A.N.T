import { CANONICAL_MARKET_CATALOGUE, buildMvp9MarketDeck, MARKET_SLOTS_BY_ROUND, type CardTier } from "../../game-data/src/index";
import { installCardCatalog, type GameState } from "./index";

// Internal, opt-in utilities only. The existing GameState/MarketRow/CardInstance
// remain the sole stock model. No launcher, orchestrator or public contract hook.
const tiers:readonly CardTier[]=["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"];

/** Internal opt-in initialization order. Seed is an explicit unsigned 32-bit
 * integer. Mulberry32 supplies words; rejection sampling avoids modulo bias in
 * Fisher-Yates. The resulting order is persisted in the existing row.deck,
 * then slots/stacks, so restoration never needs to regenerate or reshuffle it.
 * Not a cryptographic generator; callers must keep authoritative stock private.
 */
export function shuffleOfficialMarketDecks(seed:number):Record<CardTier,string[]> {
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error("INVALID_MARKET_SEED");
  let state=seed>>>0;
  const word=()=>{
    state=(state+0x6d2b79f5)>>>0;
    let t=Math.imul(state^(state>>>15),state|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return (t^(t>>>14))>>>0;
  };
  const decks=buildMvp9MarketDeck().decks;
  for(const tier of tiers){
    const deck=decks[tier];
    for(let i=deck.length-1;i>0;i--){
      const bound=i+1,limit=Math.floor(0x100000000/bound)*bound;
      let value:number;do{value=word();}while(value>=limit);
      const j=value%bound;
      [deck[i],deck[j]]=[deck[j]!,deck[i]!];
    }
  }
  return decks;
}

export function officialMarketCapacity(round:number):Record<CardTier,number> {
  if(!Number.isInteger(round)||round<1||round>9)throw new Error("INVALID_MARKET_ROUND");
  return MARKET_SLOTS_BY_ROUND(round);
}

/** Explicit caller-supplied order, with no implicit regeneration on restoration.
 * Must be a complete per-tier permutation of the 117 canonical instances.
 */
export function prepareOfficialMarketStock(game:GameState,orderedDecks:Record<CardTier,readonly string[]>):GameState {
  if(Object.keys(game.cards.instances).length||game.market.rows.length)throw new Error("MARKET_STOCK_ALREADY_INITIALIZED");
  const expected=buildMvp9MarketDeck();
  for(const tier of tiers){
    const supplied=orderedDecks[tier];
    if(!Array.isArray(supplied)||supplied.length!==expected.decks[tier].length||new Set(supplied).size!==supplied.length||supplied.some(id=>!expected.decks[tier].includes(id)))throw new Error("INVALID_OFFICIAL_MARKET_ORDER");
  }
  const next=installCardCatalog(game,CANONICAL_MARKET_CATALOGUE,{
    COMPONENT:[...orderedDecks.COMPONENT],WEAPON:[...orderedDecks.WEAPON],HEAVY_WEAPON:[...orderedDecks.HEAVY_WEAPON],FORBIDDEN_ARSENAL:[...orderedDecks.FORBIDDEN_ARSENAL]
  });
  inspectOfficialMarketStock(next);
  return next;
}

/** Server-side inventory view only; never reads player identity, private data or
 * stacks. "removed" means absent from Market stock and slots, not ownership.
 * Purchased/consumed cards remain in cards.instances under the existing model.
 * This is neither a GameView projection nor an extra persistent sold ledger.
 */
export function inspectOfficialMarketStock(game:GameState) {
  const expected=buildMvp9MarketDeck();
  const ids=new Map(expected.instances.map(i=>[i.id,i.definitionId]));
  if(Object.keys(game.cards.instances).length!==117||Object.values(game.cards.instances).some(i=>ids.get(i.id)!==i.definitionId)||expected.instances.some(i=>game.cards.instances[i.id]?.id!==i.id))throw new Error("INVALID_OFFICIAL_MARKET_INSTANCES");
  for(const d of CANONICAL_MARKET_CATALOGUE){
    if(JSON.stringify(game.cards.definitions[d.id])!==JSON.stringify(d))throw new Error("INVALID_OFFICIAL_MARKET_DEFINITION");
  }
  if(Object.keys(game.cards.definitions).length!==87||game.market.rows.length!==4||new Set(game.market.rows.map(r=>r.tier)).size!==4)throw new Error("INVALID_OFFICIAL_MARKET_ROWS");
  const capacity=game.round===0?{COMPONENT:0,WEAPON:0,HEAVY_WEAPON:0,FORBIDDEN_ARSENAL:0}:officialMarketCapacity(game.round);
  const located=new Set<string>();
  const categories=tiers.map(tier=>{
    const row=game.market.rows.find(r=>r.tier===tier);
    if(!row||!Array.isArray(row.deck)||!Array.isArray(row.slots))throw new Error("INVALID_OFFICIAL_MARKET_ROWS");
    if(row.locked!==(capacity[tier]===0)||row.slots.length!==capacity[tier]||row.slots.some((s,i)=>s.index!==i))throw new Error("INVALID_OFFICIAL_MARKET_VISIBILITY");
    const visible=row.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[]);
    const available=[...row.deck];
    for(const id of [...available,...visible]){
      if(located.has(id))throw new Error("DUPLICATE_MARKET_INSTANCE");
      if(!expected.decks[tier].includes(id))throw new Error("INVALID_OFFICIAL_MARKET_CATEGORY");
      located.add(id);
    }
    const removed=expected.decks[tier].filter(id=>!available.includes(id)&&!visible.includes(id));
    return {tier,available,visible,removed,emptySlots:row.slots.length-visible.length,
      reserveExhausted:available.length===0,exhausted:available.length===0&&visible.length===0};
  });
  return {round:game.round,categories};
}
