import {describe,it,expect} from "vitest";
import {addPlayer,createGame,enterMarket,installCardCatalog,projectGameView,type GameState} from "../../../packages/game-core/src/index";
import {CANONICAL_MARKET_CATALOGUE,buildMvp9MarketDeck,type CardDefinition} from "../../../packages/game-data/src/index";
import {prepareOfficialMarketStock} from "../../../packages/game-core/src/official-market-stock";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";

function players(g:GameState){
  for(const id of ["fiction-a","fiction-b"])g=addPlayer(g,{id,displayName:id});
  g.players["fiction-a"]!.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  g.players["fiction-b"]!.private.identity={armyId:"NAVAL",roleId:"SOLDIER"};
  g.players["fiction-a"]!.resources.coins=4;g.players["fiction-a"]!.resources.energy=2;
  // Unusual sentinels verify no accidental spread of other private fields.
  g.players["fiction-b"]!.resources.coins=87654;g.players["fiction-b"]!.resources.energy=76543;
  return g;
}
function official(target="ant_weapon_chasseur_intercepteur"){
  const decks=buildMvp9MarketDeck().decks;
  const d=CANONICAL_MARKET_CATALOGUE.find(x=>x.id===target)!;
  const index=decks[d.tier].findIndex(id=>id.startsWith(`${target}#`));
  expect(index).toBeGreaterThanOrEqual(0);
  decks[d.tier].unshift(decks[d.tier].splice(index,1)[0]!);
  return enterMarket({...players(prepareOfficialMarketStock(createGame("isolated-step121-official"),decks)),round:5});
}
const card=(g:GameState,tier:CardDefinition["tier"])=>projectGameView(g,"fiction-a").market!.rows.find(r=>r.tier===tier)!.slots[0]!;
function historical(){
  const defs:CardDefinition[]=[{id:"technical",name:"Historical technical",tier:"COMPONENT",families:["UNIVERSAL"],cost:1,pm:1}];
  return enterMarket({...players(installCardCatalog(createGame("isolated-step121-historical"),defs,{COMPONENT:["technical#1"],WEAPON:[],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[]})),round:1});
}

describe("Step 121 — private balances and visible canonical recipes",()=>{
  it("projects exactly the viewer's coins and energy without additional resource bookkeeping",()=>{
    const g=official();const v=projectGameView(g,"fiction-a");
    expect(v.own!.resources).toEqual({coins:4,energy:2});
    expect(projectGameView(g,"fiction-b").own!.resources).toEqual({coins:87654,energy:76543});
    expect(JSON.stringify(v)).not.toContain("87654");expect(JSON.stringify(v)).not.toContain("76543");
    expect(v.players.every(p=>!("resources" in p)&&!("private" in p))).toBe(true);
  });
  it("does not project balances without a private identity or accept an unknown viewer",async()=>{
    const g=historical();g.players["fiction-a"]!.private.identity=null;
    expect(projectGameView(g,"fiction-a").own).toBeNull();
    expect(JSON.stringify(projectGameView(g,"fiction-a"))).not.toContain('"resources"');
    expect(()=>projectGameView(g,"unknown")).toThrow("PLAYER_NOT_IN_GAME");
    expect(()=>projectGameView(g,undefined as never)).toThrow("PLAYER_NOT_IN_GAME");
    const repo=new InMemoryGameRepository();await repo.put(g);
    const svc=new AuthoritativeGameService(repo,new ConnectionHub());
    expect(await svc.view(g.id,"unknown")).toBeUndefined();
  });
  it("projects a simple canonical visible prerequisite, distinct ingredients and UNIVERSAL matching rules",()=>{
    expect(card(official(),"WEAPON").recipe).toEqual({branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"AIR"}]}],distinctActiveCards:true,universalMatches:["AIR","NAVAL","LAND"]});
  });
  it("preserves complete OR alternatives without combining branches",()=>{
    const g=official("ant_forbidden_armageddon"),recipe=card(g,"FORBIDDEN_ARSENAL").recipe!;
    expect(recipe.branches).toEqual(g.cards.definitions.ant_forbidden_armageddon!.recipe!.branches);
    expect(recipe.branches.length).toBeGreaterThan(1);
    expect(recipe.distinctActiveCards).toBe(true);
  });
  it("preserves UNIVERSAL as a family, not a fourth army",()=>{
    const g=official("ant_forbidden_jugement_dernier"),c=card(g,"FORBIDDEN_ARSENAL");
    expect(c.families).toEqual(["UNIVERSAL"]);expect(c.recipe!.universalMatches).toEqual(["AIR","NAVAL","LAND"]);
  });
  it("projects Jugement Dernier's three distinct AIR/NAVAL/LAND slots exactly",()=>{
    const recipe=card(official("ant_forbidden_jugement_dernier"),"FORBIDDEN_ARSENAL").recipe!;
    expect(recipe.branches).toEqual([{requirements:[{kind:"EACH_ARMY_WEAPON"}]}]);
    expect(recipe.universalMatches).toEqual(["AIR","NAVAL","LAND"]);
    expect(recipe.distinctActiveCards).toBe(true);
  });
  it("does not traverse hidden reserves or project their IDs, definitions or recipes",()=>{
    const g=official(),view=projectGameView(g,"fiction-a"),json=JSON.stringify(view);
    for(const row of g.market.rows)for(const id of row.deck)expect(json).not.toContain(`"${id}"`);
    expect(json).not.toContain('"definitions"');expect(json).not.toContain('"deck"');expect(json).not.toContain('"seed"');
    for(const row of g.market.rows)Object.defineProperty(row,"deck",{get(){throw new Error("RESERVE_ACCESS_FORBIDDEN");}});
    expect(projectGameView(g,"fiction-a")).toEqual(view);
  });
  it("never projects a locked row's slots or recipes, even in an inconsistent snapshot",()=>{
    const g=official();g.market.rows.find(r=>r.tier==="FORBIDDEN_ARSENAL")!.locked=true;
    expect(projectGameView(g,"fiction-a").market!.rows.find(r=>r.tier==="FORBIDDEN_ARSENAL")!.slots).toEqual([]);
  });
  it("keeps personalized costs unchanged without exposing discounts, charges or sabotage sources",()=>{
    const g=historical();g.players["fiction-a"]!.private.identity!.roleId="MECHANIC";
    expect(card(g,"COMPONENT").cost).toBe(0);
    expect(projectGameView(g,"fiction-b").market!.rows[0]!.slots[0]!.cost).toBe(1);
    expect(card(g,"COMPONENT").recipe).toBeNull();
  });
  it("preserves old snapshots and distinguishes an authoritative no-recipe from unavailable data",()=>{
    const g=historical(),before=JSON.stringify(g),view=projectGameView(g,"fiction-a");
    expect(view.market!.rows[0]!.slots[0]!.recipe).toBeNull();expect(JSON.stringify(g)).toBe(before);
    const restored=JSON.parse(before) as GameState;expect(projectGameView(restored,"fiction-a")).toEqual(view);
    // Existing consumers/fixtures may still omit both optional additions.
    delete view.own!.resources;delete view.market!.rows[0]!.slots[0]!.recipe;
    expect(view.own!.armyId).toBe("AIR");expect(view.market!.rows[0]!.slots[0]!.name).toBe("Historical technical");
  });
  it("uses null for missing/nonfinite balances, preserving actual zero",()=>{
    const g=historical();Object.assign(g.players["fiction-a"]!.resources,{coins:undefined,energy:NaN});
    expect(projectGameView(g,"fiction-a").own!.resources).toEqual({coins:null,energy:null});
    Object.assign(g.players["fiction-a"]!.resources,{coins:0,energy:0});
    expect(projectGameView(g,"fiction-a").own!.resources).toEqual({coins:0,energy:0});
  });
  it.each([null,{branches:null},{branches:[{requirements:[{kind:"SECRET_UNKNOWN",privateValue:"SECRET"}]}]}])("omits malformed recipe data without inventing a no-prerequisite recipe: %j",malformed=>{
    const g=JSON.parse(JSON.stringify(historical())) as GameState;
    Object.assign(g.cards.definitions.technical!,{recipe:malformed});
    expect(card(g,"COMPONENT")).not.toHaveProperty("recipe");
  });
  it("detaches projected recipes/resources and excludes unexpected private recipe properties",()=>{
    const g=JSON.parse(JSON.stringify(official())) as GameState;
    Object.assign(g.cards.definitions.ant_weapon_chasseur_intercepteur!.recipe!,{secret:"PRIVATE_RECIPE_DATA"});
    const before=JSON.stringify(g),v=projectGameView(g,"fiction-a");
    expect(JSON.stringify(v)).not.toContain("PRIVATE_RECIPE_DATA");
    v.market!.rows.find(r=>r.tier==="WEAPON")!.slots[0]!.recipe!.branches[0]!.requirements.length=0;
    v.own!.resources!.coins=999;
    expect(JSON.stringify(g)).toBe(before);
  });
  it("resynchronizes individualized resources and visible recipes without mutating saved state",async()=>{
    const g=official(),before=JSON.stringify(g),repo=new InMemoryGameRepository();await repo.put(g);
    const svc=new AuthoritativeGameService(repo,new ConnectionHub()),sent:unknown[]=[];
    const view=await svc.reconnect(g.id,{playerId:"fiction-a",send:m=>sent.push(m)});
    expect(view!.own!.resources).toEqual({coins:4,energy:2});expect(view!.market!.rows[1]!.slots[0]!.recipe).toBeDefined();
    expect(sent[0]).toMatchObject({type:"RESYNC_REQUIRED",view});expect(JSON.stringify(sent)).not.toContain("87654");
    expect(JSON.stringify(await repo.get(g.id))).toBe(before);
  });
});
