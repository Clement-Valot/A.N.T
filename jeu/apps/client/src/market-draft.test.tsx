import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect,vi} from "vitest";
import type {GameView,MarketRecipeView} from "../../../packages/protocol/src/index";
import {chooseMarketCard,emptyMarketDraft,reconcileMarketDraft,selectedMarketCard,toggleMarketStack,visibleMarketCards,type MarketDraft} from "./market-draft";
import {MarketPreparation} from "./MarketPreparation";
import {MarketPanel} from "./MarketPanel";

function fixture():GameView{return {
  gameId:"isolated-step123",gameVersion:1,round:5,phase:"MARKET",
  players:[{id:"self",displayName:"Fiction",constructedCardCount:2,isConnected:true}],
  own:{armyId:"AIR",roleId:"SOLDIER",resources:{coins:4,energy:2},score:{cardsPM:3,missionsPM:0,rolePM:0,truthPM:0,totalPM:3},missionDraft:{offered:[],selected:[],locked:true,replacementUsed:false},preparation:{ready:true,availableActions:[]},military:{locked:false,action:null}},
  market:{activePlayerId:"self",rows:[{tier:"WEAPON",locked:false,slots:[
    {instanceId:"real-weapon#2",definitionId:"real-weapon",name:"Arme proposée",tier:"WEAPON",cost:2,pm:3,families:["AIR"],recipe:{branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"AIR"}]}],distinctActiveCards:true,universalMatches:["AIR","NAVAL","LAND"]}},
    {instanceId:"other#1",definitionId:"other",name:"Autre carte",tier:"WEAPON",cost:1,pm:2,families:["UNIVERSAL"],recipe:null},null
  ]},{tier:"HEAVY_WEAPON",locked:true,slots:[{instanceId:"locked#1",definitionId:"locked",name:"Secret verrouillé",tier:"HEAVY_WEAPON",families:["LAND"],cost:0,pm:4}]}]},
  ownStacks:[
    {id:"real-stack-a",activeCard:{instanceId:"owned#7",definitionId:"owned",name:"Sommet A",tier:"COMPONENT",families:["AIR"],cost:0,pm:1},consumedCardCount:0,totalPM:1,sabotaged:false},
    {id:"real-stack-b",activeCard:{instanceId:"owned#8",definitionId:"owned",name:"Sommet B",tier:"COMPONENT",families:["UNIVERSAL"],cost:1,pm:1},consumedCardCount:1,totalPM:2,sabotaged:true}
  ]
};}
const choose=(v:GameView,d=emptyMarketDraft(v,"self"),index=0)=>chooseMarketCard(d,v,"self",visibleMarketCards(v)[index]!.selection);
const summary=(v:GameView,d:MarketDraft)=>renderToStaticMarkup(<MarketPreparation view={v} draft={reconcileMarketDraft(d,v,"self")} disabled={false} onToggleStack={()=>{}} onCancel={()=>{}}/>);

describe("Step 123 — local preparation only with real projected identifiers",()=>{
  it("selects the exact visible instance/tier/slot without mutating the view",()=>{
    const v=fixture(),before=JSON.stringify(v),d=choose(v);
    expect(d.card).toEqual({instanceId:"real-weapon#2",tier:"WEAPON",slotIndex:0});
    expect(selectedMarketCard(v,d)!.name).toBe("Arme proposée");expect(JSON.stringify(v)).toBe(before);
  });
  it("changes cards and clears ingredient proposals, while repeated selection preserves them",()=>{
    const v=fixture(),d=toggleMarketStack(choose(v),v,"self","real-stack-a");
    expect(choose(v,d)).toBe(d);
    const changed=choose(v,d,1);expect(changed.card!.instanceId).toBe("other#1");expect(changed.stacks).toEqual([]);
  });
  it("cancels the local preparation",()=>{
    const v=fixture(),d=emptyMarketDraft(v,"self");expect(d.card).toBeNull();expect(d.stacks).toEqual([]);
    expect(summary(v,d)).toContain("Choisissez une carte visible");
  });
  it("rejects locked rows, empty slots and fabricated slot/instance correspondences",()=>{
    const v=fixture(),d=emptyMarketDraft(v,"self");
    for(const selection of [
      {instanceId:"locked#1",tier:"HEAVY_WEAPON" as const,slotIndex:0},
      {instanceId:"invented#1",tier:"WEAPON" as const,slotIndex:2},
      {instanceId:"real-weapon#2",tier:"WEAPON" as const,slotIndex:1}
    ])expect(chooseMarketCard(d,v,"self",selection)).toBe(d);
    const html=renderToStaticMarkup(<MarketPanel view={v} playerId="self" canPass pending={false} onPass={()=>{}}/>);
    expect(html.match(/Préparer cette carte/g)).toHaveLength(2);expect(html).not.toContain("Secret verrouillé");expect(html).toContain("Emplacement 3 — vide");
  });
  it("selects/deselects personal piles by real stack ID without duplicates",()=>{
    const v=fixture(),d=choose(v),a=toggleMarketStack(d,v,"self","real-stack-a");
    expect(a.stacks.map(s=>s.id)).toEqual(["real-stack-a"]);
    const b=toggleMarketStack(a,v,"self","real-stack-b");expect(new Set(b.stacks.map(s=>s.id)).size).toBe(2);
    expect(toggleMarketStack(b,v,"self","real-stack-a").stacks.map(s=>s.id)).toEqual(["real-stack-b"]);
    expect(toggleMarketStack(d,v,"self","foreign-stack")).toBe(d);
  });
  it("shows current projected price, PM, recipe and selected stacks without a definitive result",()=>{
    const v=fixture(),d=toggleMarketStack(choose(v),v,"self","real-stack-a"),html=summary(v,d);
    for(const text of ["Arme proposée","2 pièces","3 PM","famille AIR","Sommet A","real-stack-a","Construction non validée","Aucun achat envoyé","Confirmation indisponible"])expect(html).toContain(text);
    expect(html).toContain("checked");expect(html).toContain("disabled");expect(html).not.toContain("Construction valide");
    expect(v.own!.resources).toEqual({coins:4,energy:2});
  });
  it.each(["alternatives","UNIVERSAL","Jugement Dernier"])("summarizes %s exclusively from projected recipes",kind=>{
    const v=fixture(),card=v.market!.rows[0]!.slots[0]!;
    const r:MarketRecipeView={branches:kind==="Jugement Dernier"?[{requirements:[{kind:"EACH_ARMY_WEAPON"}]}]:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"UNIVERSAL"}]},{requirements:[{kind:"SAME_FAMILY_WEAPONS",count:2}]}],distinctActiveCards:true,universalMatches:["AIR","NAVAL","LAND"]};
    card.recipe=r;card.families=["UNIVERSAL"];card.name=kind;
    const html=summary(v,choose(v));expect(html).toContain(kind);
    expect(html).toContain(kind==="Jugement Dernier"?"3 armes actives distinctes":">OU<");expect(html).toContain("UNIVERSAL peut remplacer");
  });
  it("allows a draft with unknown resources without pretending the purchase is affordable",()=>{
    const v=fixture();delete v.own!.resources;
    expect(summary(v,choose(v))).toContain("Construction non validée");
    const html=renderToStaticMarkup(<MarketPanel view={v} playerId="self" canPass pending={false} onPass={()=>{}}/>);
    expect(html).toContain("Solde indisponible");expect(html).not.toContain("Achat possible");
  });
  it("invalidates a disappeared, moved or locked card before displaying its draft",()=>{
    for(const mutation of [
      (v:GameView)=>{v.market!.rows[0]!.slots[0]=null;},
      (v:GameView)=>{v.market!.rows[0]!.slots.reverse();},
      (v:GameView)=>{v.market!.rows[0]!.locked=true;}
    ]){
      const v=fixture(),d=choose(v);mutation(v);v.gameVersion++;
      const next=reconcileMarketDraft(d,v,"self");expect(next.card).toBeNull();expect(next.stacks).toEqual([]);expect(next.notice).toContain("n’est plus visible");
    }
  });
  it("removes a missing or changed pile and reports the invalidation",()=>{
    const v=fixture(),d=toggleMarketStack(toggleMarketStack(choose(v),v,"self","real-stack-a"),v,"self","real-stack-b");
    v.ownStacks!.shift();const next=reconcileMarketDraft(d,v,"self");expect(next.stacks.map(s=>s.id)).toEqual(["real-stack-b"]);expect(next.notice).toContain("disparu ou a changé");
    v.ownStacks![0]!.activeCard.instanceId="new-top#1";
    expect(reconcileMarketDraft(next,v,"self").stacks).toEqual([]);
  });
  it("keeps surviving identifiers but uses refreshed authoritative price and stack data",()=>{
    const v=fixture(),d=choose(v);v.gameVersion++;v.market!.rows[0]!.slots[0]!.cost=3;
    expect(reconcileMarketDraft(d,v,"self")).toBe(d);expect(summary(v,d)).toContain("3 pièces");
  });
  it.each(["round","game","player","phase"])("clears preparation on a %s context change",change=>{
    const v=fixture(),d=choose(v);if(change==="round")v.round++;if(change==="game")v.gameId="other-fiction";if(change==="phase")v.phase="PREPARATION";
    const next=reconcileMarketDraft(d,v,change==="player"?"other":"self");expect(next.card).toBeNull();expect(next.notice).toContain("contexte");
  });
  it("supports legacy views with unavailable recipes and piles",()=>{
    const v=fixture();delete v.ownStacks;delete v.market!.rows[0]!.slots[0]!.recipe;
    const html=summary(v,choose(v));expect(html).toContain("Piles personnelles indisponibles");expect(html).toContain("Données de recette indisponibles");
    v.ownStacks=[];expect(summary(v,choose(v))).toContain("Aucune pile personnelle");
  });
  it("does not offer a Mechanic bypass without authoritative charges",()=>{
    const v=fixture();v.own!.roleId="MECHANIC";const html=summary(v,choose(v));
      expect(html).toContain("charge épuisée ou inconnue");expect(html).toContain("Contournement Mécanicien");
  });
  it("does not send any command or debit any resource while preparing/cancelling",()=>{
    const v=fixture(),before=JSON.stringify(v),onPass=vi.fn();let d=choose(v);d=toggleMarketStack(d,v,"self","real-stack-a");
    summary(v,d);d=emptyMarketDraft(v,"self");
    renderToStaticMarkup(<MarketPanel view={v} playerId="self" canPass pending={false} onPass={onPass}/>);
    expect(onPass).not.toHaveBeenCalled();expect(JSON.stringify(v)).toBe(before);expect(d.card).toBeNull();
    // Draft APIs have no socket, submit callback or command envelope output.
    expect(d).not.toHaveProperty("command");expect(d).not.toHaveProperty("mechanicBypassRequirementIndex");
  });
});
