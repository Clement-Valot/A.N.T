import { describe, expect, it, vi } from "vitest";
import {
  ARMIES, CANONICAL_MARKET_CATALOGUE as catalogue, CANONICAL_MARKET_SOURCE,
  buildMvp9MarketDeck, MARKET_SLOTS_BY_ROUND, type CardDefinition, type CardTier, type Recipe
} from "./index";
import { addPlayer, createGame, enterMarket, installCardCatalog, purchaseMarketCard, alignmentForceBonus, type GameState } from "../../game-core/src/index";

// References are read independently from the validated documents, never built
// from the production catalogue or its generator. No XLSX/runtime dependency.
const fs=await vi.importActual<{readFileSync(path:URL,encoding:"utf8"):string}>("node:fs");
const sourceText=fs.readFileSync(new URL("../../../docs/market/CATALOGUE-SOURCE-9P.md",import.meta.url),"utf8");
const mappingText=fs.readFileSync(new URL("../../../docs/market/CATALOGUE-MAPPING.md",import.meta.url),"utf8");
const sourceRows=sourceText.split("\n").filter(l=>/^\| \d+ \| `ant_/.test(l)).map(l=>l.split(" | "));
const mappings=mappingText.split("\n").filter(l=>/^\| \d+ \| `ant_/.test(l)).map(l=>l.split(" | "));
const json=(s:string)=>JSON.parse(s.slice(1,-1)) as unknown;
const reference=sourceRows.map(c=>({
  id:c[1]!.slice(1,-1),name:json(c[2]!),tier:c[3]!.split(" → ")[1],cost:Number(c[4]!.split(" → ")[1]),pm:Number(c[5]),families:json(c[6]!.split(" → ")[1]!),quantity9P:Number(c[9]),sourceRow:Number(c[0]!.slice(2))
}));
const byId=(id:string)=>{const found=catalogue.find(c=>c.id===id);if(!found)throw Error("MISSING_CARD "+id);return found;};
const totals={COMPONENT:63,WEAPON:27,HEAVY_WEAPON:18,FORBIDDEN_ARSENAL:9};

describe("Step 114 — official reference fidelity and additive exports",()=>{
  it("contains exactly 87 unique stable definitions and 24 zero-quantity definitions",()=>{
    expect(catalogue).toHaveLength(87);expect(reference).toHaveLength(87);expect(mappings).toHaveLength(87);
    expect(new Set(catalogue.map(c=>c.id)).size).toBe(87);
    expect(catalogue.filter(c=>c.quantity9P===0)).toHaveLength(24);
    expect(catalogue.every(c=>!c.id.includes("#"))).toBe(true);
    expect(CANONICAL_MARKET_SOURCE).toMatchObject({workbook:"A.N.T. (1).xlsx",sheet:"Liste des cartes"});
  });
  it("preserves every documented ID, exact name, category, cost, PM, families, N and source row",()=>{
    for(const expected of reference){
      const actual=byId(expected.id);
      expect(actual).toMatchObject(expected);
      const row=mappings.find(m=>m[1]===`\`${expected.id}\``)!;
      expect(Number(row[0]!.slice(2))).toBe(expected.sourceRow);
      if(row[3]==="recipe omise")expect(actual).not.toHaveProperty("recipe");
      else expect(actual.recipe).toEqual(json(row[3]!));
    }
  });
  it.each([
    {id:"ant_component_turboreacteur",name:"Turboréacteur",tier:"COMPONENT",cost:0,pm:1,families:["AIR"],quantity9P:1,sourceRow:35},
    {id:"ant_component_circuit_imprime",name:"Circuit imprimé",tier:"COMPONENT",cost:1,pm:0,families:["UNIVERSAL"],quantity9P:12,sourceRow:59},
    {id:"ant_weapon_chasseur_intercepteur",name:"Chasseur Intercepteur",tier:"WEAPON",cost:1,pm:2,families:["AIR"],quantity9P:1,sourceRow:66},
    {id:"ant_heavy_bombardier_furtif",name:"Bombardier Furtif",tier:"HEAVY_WEAPON",cost:3,pm:4,families:["AIR"],quantity9P:1,sourceRow:98},
    {id:"ant_forbidden_ogive_nucleaire",name:"Ogive Nucléaire ",tier:"FORBIDDEN_ARSENAL",cost:2,pm:6,families:["UNIVERSAL"],quantity9P:1,sourceRow:124},
    {id:"ant_forbidden_satellite_exterminateur",name:"Satellite Exterminateur ",tier:"FORBIDDEN_ARSENAL",cost:2,pm:6,families:["UNIVERSAL"],quantity9P:0,sourceRow:132}
  ])("retains independent fixed reference values for $id",expected=>{
    expect(byId(expected.id)).toMatchObject(expected);
  });
  it("has 60 structured recipes, 30 definitions with alternatives, and only supported requirement structures",()=>{
    expect(catalogue.filter(c=>c.recipe)).toHaveLength(60);
    expect(catalogue.filter(c=>(c.recipe?.branches.length??0)>1)).toHaveLength(30);
    for(const c of catalogue){
      expect(Number.isInteger(c.cost)&&c.cost>=0).toBe(true);expect(Number.isInteger(c.pm)&&c.pm>=0).toBe(true);
      expect(c.families.length).toBeGreaterThan(0);
      for(const f of c.families)expect(["AIR","NAVAL","LAND","UNIVERSAL"]).toContain(f);
      if(!c.recipe)continue;
      expect(c.recipe.branches.length).toBeGreaterThan(0);
      for(const b of c.recipe.branches){
        expect(Object.keys(b)).toEqual(["requirements"]);expect(b.requirements.length).toBeGreaterThan(0);
        for(const r of b.requirements){
          expect(["ACTIVE_CARD","SAME_FAMILY_WEAPONS","EACH_ARMY_WEAPON"]).toContain(r.kind);
          if(r.kind==="ACTIVE_CARD"){
            expect(Object.keys(r).every(k=>["kind","tier","family"].includes(k))).toBe(true);
            expect(["COMPONENT","WEAPON","HEAVY_WEAPON","FORBIDDEN_ARSENAL"]).toContain(r.tier);
            if(r.family)expect(["AIR","NAVAL","LAND","UNIVERSAL"]).toContain(r.family);
          }else{
            expect(b.requirements).toHaveLength(1); // supported grouped form
            if(r.kind==="SAME_FAMILY_WEAPONS")expect(r.count).toBe(3);
          }
        }
      }
    }
  });
  it("preserves complete alternative recipes and the three distinct army assignment",()=>{
    expect(byId("ant_heavy_bombardier_furtif").recipe).toEqual({branches:[
      {requirements:[{kind:"ACTIVE_CARD",tier:"WEAPON",family:"AIR"}]},
      {requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT"},{kind:"ACTIVE_CARD",tier:"COMPONENT"}]}
    ]});
    expect(byId("ant_forbidden_armageddon").recipe).toEqual({branches:[
      {requirements:[{kind:"ACTIVE_CARD",tier:"HEAVY_WEAPON",family:"AIR"},{kind:"ACTIVE_CARD",tier:"COMPONENT"}]},
      {requirements:[{kind:"ACTIVE_CARD",tier:"WEAPON",family:"AIR"},{kind:"ACTIVE_CARD",tier:"WEAPON",family:"AIR"}]}
    ]});
    expect(byId("ant_forbidden_jugement_dernier").recipe).toEqual({branches:[{requirements:[{kind:"EACH_ARMY_WEAPON"}]}]});
    expect(byId("ant_forbidden_lame_de_dieu").recipe).toEqual({branches:[{requirements:[{kind:"SAME_FAMILY_WEAPONS",count:3}]}]});
  });
  it.each(["ant_forbidden_charge_cobalt","ant_forbidden_arsenal_chimerique"])("does not impose a mutual family on %s ingredients",id=>{
    expect(byId(id).recipe).toEqual({branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"HEAVY_WEAPON"},{kind:"ACTIVE_CARD",tier:"WEAPON"}]}]});
  });
  it("keeps only three armies and does not infer effects from spatial names",()=>{
    expect(ARMIES).toEqual(["AIR","NAVAL","LAND"]);
    for(const c of catalogue){expect(Object.keys(c).sort()).toEqual((c.recipe?["id","name","tier","cost","pm","families","recipe","quantity9P","sourceRow"]:["id","name","tier","cost","pm","families","quantity9P","sourceRow"]).sort());}
    expect(byId("ant_forbidden_canon_orbital").quantity9P).toBe(1);
    expect(byId("ant_forbidden_satellite_exterminateur").quantity9P).toBe(0);
  });
  it("keeps the historical technical definitions separate and unchanged",()=>{
    const old=fs.readFileSync(new URL("../../game-core/src/index.test.ts",import.meta.url),"utf8");
    const regressions=fs.readFileSync(new URL("../../game-core/src/regressions-step87.test.ts",import.meta.url),"utf8");
    expect(old).toContain('{id:"C_A",name:"Fixture Component A",tier:"COMPONENT",families:["AIR"],cost:1,pm:1}');
    expect(old).toContain('{id:"W_A",name:"Fixture Weapon A",tier:"WEAPON",families:["AIR"],cost:2,pm:2');
    expect(old).toContain('COMPONENT:Array.from({length:20}');expect(old).toContain('WEAPON:Array.from({length:20}');
    expect(regressions).toContain('id: "FIX_A", name: "Fixture Air"');
    expect(old+regressions).not.toContain("CANONICAL_MARKET_CATALOGUE");
    expect(catalogue.some(c=>["C_A","W_A","FIX_A","FIX_N","FIX_L","fixture","visible"].includes(c.id))).toBe(false);
  });
});

describe("Step 114 — pure deterministic MVP physical composition",()=>{
  it("creates 117 unique physical instances with exactly 63/27/18/9 category IDs",()=>{
    const result=buildMvp9MarketDeck();expect(result.instances).toHaveLength(117);
    expect(new Set(result.instances.map(c=>c.id)).size).toBe(117);
    expect(Object.fromEntries(Object.entries(result.decks).map(([k,v])=>[k,v.length]))).toEqual(totals);
    expect(new Set(Object.values(result.decks).flat())).toEqual(new Set(result.instances.map(c=>c.id)));
    for(const instance of result.instances){expect(Object.keys(instance)).toEqual(["id","definitionId"]);expect(instance.id.split("#")[0]).toBe(instance.definitionId);}
  });
  it("uses N quantities independently for every definition and excludes all 24 zero rows",()=>{
    const {instances,decks}=buildMvp9MarketDeck();
    for(const expected of reference){
      const physical=instances.filter(c=>c.definitionId===expected.id);
      expect(physical).toHaveLength(expected.quantity9P);
      expect(physical.map(c=>c.id)).toEqual(Array.from({length:expected.quantity9P},(_,i)=>`${expected.id}#${i+1}`));
      for(const p of physical)expect(decks[expected.tier as CardTier]).toContain(p.id);
    }
    expect(instances.filter(c=>c.definitionId==="ant_component_circuit_imprime")).toHaveLength(12); // F=18 must not be used
  });
  it("returns fresh deterministic data without mutating definitions or any game state",()=>{
    const before=JSON.stringify(catalogue);const game=createGame("isolated-no-registration");const state=JSON.stringify(game);
    const first=buildMvp9MarketDeck(),second=buildMvp9MarketDeck();expect(second).toEqual(first);
    first.instances.pop();first.decks.COMPONENT.reverse();first.decks.WEAPON.length=0;
    expect(buildMvp9MarketDeck()).toEqual(second);expect(JSON.stringify(catalogue)).toBe(before);
    expect(Object.isFrozen(catalogue)).toBe(true);expect(Object.isFrozen(byId("ant_forbidden_armageddon").recipe!.branches)).toBe(true);
    expect(JSON.stringify(game)).toBe(state);expect(game.market.rows).toEqual([]);expect(game.cards.definitions).toEqual({});
    expect(MARKET_SLOTS_BY_ROUND(9)).toEqual({COMPONENT:7,WEAPON:6,HEAVY_WEAPON:3,FORBIDDEN_ARSENAL:1});
  });
});

// Test-only installation into a fictitious state, never the dev launcher/repo.
function construction(targetId:string,ingredientIds:string[]):GameState {
  const target=byId(targetId);const decks:Record<CardTier,string[]>={COMPONENT:[],WEAPON:[],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[]};
  decks[target.tier]=[`${targetId}#isolated`];
  let game=installCardCatalog(createGame("isolated-official-recipe-test"),catalogue,decks);
  for(const id of ["buyer","other"]){game=addPlayer(game,{id,displayName:id});game.players[id]!.private.identity={armyId:"AIR",roleId:"SOLDIER"};}
  ingredientIds.forEach((id,i)=>{
    const definition=byId(id),physical=`${id}#owned${i}`;
    game.cards.instances[physical]={id:physical,definitionId:id};
    game.players.buyer!.stacks.push({id:`owned-${i}`,ownerId:"buyer",cardInstanceIds:[physical],activeCardInstanceId:physical,totalPM:definition.pm});
  });
  return enterMarket({...game,round:5});
}
const purchase=(game:GameState,target:string,stacks=game.players.buyer!.stacks.map(s=>s.id))=>purchaseMarketCard(game,"buyer",byId(target).tier,0,stacks);
describe("Step 114 — canonical recipes with the real core (isolated only)",()=>{
  it.each(["ant_weapon_chasseur_intercepteur","ant_weapon_fregate_lance_missiles","ant_weapon_char_de_combat"])("a canonical UNIVERSAL component satisfies %s",target=>{
    const game=construction(target,["ant_component_circuit_imprime"]);const built=purchase(game,target);
    expect(built.players.buyer!.stacks[0]!.activeCardInstanceId).toBe(`${target}#isolated`);
  });
  it("three distinct universal weapons construct Jugement Dernier, never reusing one for two slots",()=>{
    const target="ant_forbidden_jugement_dernier";
    const game=construction(target,["ant_weapon_drone_autonome","ant_weapon_missile_guide","ant_weapon_systeme_de_guerre_electronique"]);
    expect(()=>purchase(game,target,["owned-0","owned-0","owned-1"])).toThrow("DUPLICATE_STACK");
    const built=purchase(game,target);expect(built.players.buyer!.stacks[0]!.totalPM).toBe(16);
    expect(alignmentForceBonus(built,built.players.buyer!)).toBe(0);
  });
  it("constructs Charge Cobalt from independently compatible AIR and NAVAL ingredients",()=>{
    const target="ant_forbidden_charge_cobalt";
    const game=construction(target,["ant_heavy_bombardier_furtif","ant_weapon_fregate_lance_missiles"]);
    expect(purchase(game,target).players.buyer!.stacks[0]!.totalPM).toBe(14);
  });
  it.each([
    ["ant_heavy_bombardier_furtif","ant_component_circuit_imprime"],
    ["ant_weapon_chasseur_intercepteur","ant_weapon_drone_autonome"]
  ])("satisfies one complete canonical Armageddon branch with %s and %s",(a,b)=>{
    const target="ant_forbidden_armageddon",game=construction(target,[a,b]);
    expect(purchase(game,target).players.buyer!.stacks[0]!.activeCardInstanceId).toBe(`${target}#isolated`);
  });
  it("does not combine fragments of canonical alternatives",()=>{
    const target="ant_forbidden_armageddon",game=construction(target,["ant_heavy_bombardier_furtif","ant_weapon_chasseur_intercepteur"]);
    const before=JSON.stringify(game);expect(()=>purchase(game,target)).toThrow("INVALID_RECIPE");expect(JSON.stringify(game)).toBe(before);
  });
});
