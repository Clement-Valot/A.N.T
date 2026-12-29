import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import type {GameView,MarketRecipeView,ServerMessage} from "../../../packages/protocol/src/index";
import {MarketPanel} from "./MarketPanel";
import {Resources} from "./GameChrome";
import {MarketPreparation} from "./MarketPreparation";
import {chooseMarketCard,emptyMarketDraft,visibleMarketCards} from "./market-draft";
import {AuthoritativeViewSync} from "./view-sync";

const recipe=(branches:MarketRecipeView["branches"]):MarketRecipeView=>({branches,distinctActiveCards:true,universalMatches:["AIR","NAVAL","LAND"]});
function fixture():GameView{return {
  gameId:"isolated-step122",gameVersion:1,round:1,phase:"MARKET",
  players:[{id:"a",displayName:"Fiction A",isConnected:true,constructedCardCount:0},{id:"b",displayName:"Fiction B",isConnected:true,constructedCardCount:0}],
  own:{armyId:"AIR",roleId:"SOLDIER",score:{cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0},missionDraft:{offered:[],selected:[],locked:true,replacementUsed:false},preparation:{ready:true,availableActions:[]},military:{locked:false,action:null},resources:{coins:4,energy:2}},
  market:{activePlayerId:"a",rows:[{tier:"WEAPON",locked:false,slots:[{instanceId:"fiction#1",definitionId:"fiction",name:"Nom reçu",tier:"WEAPON",families:["AIR"],cost:1,pm:2}]}]}
};}
// Balances sit in the top bar; the whole recipe is shown once a card is chosen.
const render=(g:GameView)=>{
  const first=visibleMarketCards(g)[0],draft=emptyMarketDraft(g,"a"),chosen=first?chooseMarketCard(draft,g,"a",first.selection):draft;
  return renderToStaticMarkup(<><Resources view={g}/><MarketPanel view={g} playerId="a" pending={false} canPass onPass={()=>{}}/>
    <MarketPreparation view={g} draft={chosen} disabled={false} onToggleStack={()=>{}} onCancel={()=>{}}/></>);
};
function withRecipe(r:MarketRecipeView|null|undefined,name="Nom reçu"){
  const g=fixture(),card=g.market!.rows[0]!.slots[0]!;card.name=name;
  if(r!==undefined)card.recipe=r;return g;
}

describe("Step 122 — personal balances and structured recipe presentation",()=>{
  it("renders the authoritative personal coin and energy balances",()=>{
    const html=render(fixture());expect(html).toContain("<strong>4</strong><span class=\"gauge-label\">Pièces");expect(html).toContain("<strong>2</strong><span class=\"gauge-label\">Énergie");
    expect(html).not.toContain("<strong>?</strong>");
  });
  it("preserves zero balances as known numbers",()=>{
    const g=fixture();g.own!.resources={coins:0,energy:0};const html=render(g);
    expect(html.match(/<strong>0<\/strong>/g)).toHaveLength(3);expect(html).not.toContain("<strong>?</strong>");
  });
  it.each(["coins","energy"] as const)("keeps only an unknown %s balance unavailable",field=>{
    const g=fixture();g.own!.resources![field]=null;const html=render(g);
    expect(html.match(/<strong>\?<\/strong>/g)).toHaveLength(1);
    expect(html).toContain(field==="coins"?"<strong>2</strong>":"<strong>4</strong>");
  });
  it.each(["own-absent","own-null","resources-absent"])("supports %s without inventing zeros",state=>{
    const g=fixture();if(state==="own-absent")Reflect.deleteProperty(g,"own");else if(state==="own-null")g.own=null;else delete g.own!.resources;
    const html=render(g);expect(html.match(/<strong>\?<\/strong>/g)).toHaveLength(state==="resources-absent"?2:3);expect(html).not.toContain("<strong>0</strong><span class=\"gauge-label\">Pièces");
  });
  it("ignores opponent resources, reserves, seeds and private recipe annotations",()=>{
    const g=withRecipe(recipe([{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"AIR"}]}]));
    Object.assign(g.players[1]!,{resources:{coins:87231,energy:87232}});
    Object.assign(g.market!.rows[0]!,{deck:["HIDDEN_RESERVE"]});
    Object.assign(g.market!.rows[0]!.slots[0]!.recipe!,{secret:"HIDDEN_RECIPE_DATA"});Object.assign(g,{seed:"HIDDEN_SEED"});
    const html=render(g);for(const text of ["87231","87232","HIDDEN_RESERVE","HIDDEN_RECIPE_DATA","HIDDEN_SEED"])expect(html).not.toContain(text);
  });
  it("distinguishes no prerequisite from an unavailable recipe",()=>{
    const none=render(withRecipe(null)),unknown=render(withRecipe(undefined));
    expect(none).toContain("Aucun prérequis.");expect(none).not.toContain("Données de recette indisponibles.");
    expect(unknown).toContain("Données de recette indisponibles.");expect(unknown).not.toContain("Aucun prérequis.");
  });
  it("renders a simple recipe in a closed native disclosure without feasibility calculations",()=>{
    const html=render(withRecipe(recipe([{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"NAVAL"}]}])));
    expect(html).toContain('<details class="market-recipe">');expect(html).toContain("1 possibilité");
    expect(html).toContain("1 composant actif — famille NAVAL");expect(html).not.toContain("<details open");expect(html).not.toContain("Constructible");
  });
  it("separates complete alternatives with OU, preserving all ingredients",()=>{
    const html=render(withRecipe(recipe([
      {requirements:[{kind:"ACTIVE_CARD",tier:"HEAVY_WEAPON"},{kind:"ACTIVE_CARD",tier:"COMPONENT"}]},
      {requirements:[{kind:"SAME_FAMILY_WEAPONS",count:2}]}
    ])));
    expect(html).toContain("2 alternatives");expect(html.match(/>OU</g)).toHaveLength(1);
    for(const text of ["1 arme lourde active","1 composant actif","2 armes actives de même famille"])expect(html).toContain(text);
  });
  it("uses the projected UNIVERSAL matching metadata and family requirement",()=>{
    const r=recipe([{requirements:[{kind:"ACTIVE_CARD",tier:"WEAPON",family:"UNIVERSAL"}]}]);r.universalMatches=["AIR","LAND"];
    const html=render(withRecipe(r));expect(html).toContain("famille UNIVERSAL");
    expect(html).toContain("UNIVERSAL peut remplacer AIR, LAND, sans réutiliser une carte.");expect(html).not.toContain("NAVAL");
  });
  it("renders EACH_ARMY_WEAPON as three distinct army assignments without a name lookup",()=>{
    const r=recipe([{requirements:[{kind:"EACH_ARMY_WEAPON"}]}]);
    for(const name of ["Jugement Dernier","Nom quelconque"]){
      const html=render(withRecipe(r,name));expect(html).toContain("3 armes actives distinctes : une pour AIR, une pour NAVAL et une pour LAND.");
      expect(html).toContain("Une même carte ne peut pas être utilisée deux fois.");
    }
    expect(render(withRecipe(undefined,"Jugement Dernier"))).not.toContain("3 armes actives");
  });
  it("renders an explicit three-slot recipe without merging its ingredients",()=>{
    const html=render(withRecipe(recipe([{requirements:[
      {kind:"ACTIVE_CARD",tier:"WEAPON",family:"AIR"},{kind:"ACTIVE_CARD",tier:"WEAPON",family:"NAVAL"},{kind:"ACTIVE_CARD",tier:"WEAPON",family:"LAND"}
    ]}])));
    expect(html.match(/<li>/g)).toHaveLength(3);expect(html).toContain("carte active distincte");
  });
  it("keeps locked categories and empty slots distinct from unavailable recipes",()=>{
    const g=fixture();g.market!.rows[0]!.locked=true;const locked=render(g);
    expect(locked).toContain("Verrouillée");expect(locked).not.toContain("Nom reçu");
    g.market!.rows[0]!.locked=false;g.market!.rows[0]!.slots=[null];const empty=render(g);
    expect(empty).toContain("Emplacement 1 — vide");expect(empty).not.toContain("Données de recette indisponibles.");
  });
  it("handles partial resource/recipe payloads with explicit unavailable text",()=>{
    const g=fixture();Object.assign(g.own!.resources!,{energy:undefined});
    Object.assign(g.market!.rows[0]!.slots[0]!,{recipe:{branches:[{}]}});
    const html=render(g);expect(html).toContain("<strong>4</strong>");expect(html).toContain("<strong>?</strong>");expect(html).toContain("Ingrédients indisponibles.");
  });
  it("renders a new authoritative view after resync and ignores an older network view",()=>{
    const sync=new AuthoritativeViewSync(),epoch=sync.begin("a","isolated");
    const message=(g:GameView):ServerMessage=>({type:"RESYNC_REQUIRED",gameId:g.gameId,gameVersion:g.gameVersion,view:g});
    const old=fixture();expect(render(sync.receive(epoch,message(old)).view!)).toContain("Données de recette indisponibles.");
    const next=withRecipe(null);next.gameVersion=2;next.own!.resources={coins:0,energy:5};
    const received=sync.receive(epoch,message(next));const html=render(received.view!);
    expect(html).toContain("<strong>0</strong>");expect(html).toContain("<strong>5</strong>");expect(html).toContain("Aucun prérequis.");
    expect(sync.receive(epoch,message(old)).status).toBe("stale");
    expect(render(next)).toBe(html); // no component-local balance/recipe cache
  });
});
