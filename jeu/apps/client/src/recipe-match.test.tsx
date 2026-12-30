import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import type {GameView,MarketCardView,MarketRecipeView,OwnStackView} from "../../../packages/protocol/src/index";
import {CANONICAL_MARKET_CATALOGUE} from "../../../packages/game-data/src/index";
import {addPlayer,createGame,enterMarket,installCardCatalog,projectGameView,purchaseMarketCard} from "../../../packages/game-core/src/index";
import {missingText,payments,pickMarketStack,prepareMarketCard,purchaseBlock} from "./recipe-match";
import {emptyMarketDraft,visibleMarketCards} from "./market-draft";
import {MarketPreparation} from "./MarketPreparation";
import {MarketPanel} from "./MarketPanel";

type Branches=MarketRecipeView["branches"];
const stack=(id:string,tier:MarketCardView["tier"],family:string,definitionId=id):OwnStackView=>({id,activeCard:{instanceId:`${id}#1`,definitionId,name:`Nom ${id}`,tier,families:[family],cost:0,pm:1},consumedCardCount:0,totalPM:1,sabotaged:false});
const card=(branches:Branches|null,cost=1):MarketCardView=>({instanceId:"w#1",definitionId:"w",name:"Char",tier:"WEAPON",families:["LAND"],cost,pm:2,recipe:branches&&{branches,distinctActiveCards:true,universalMatches:["AIR","NAVAL","LAND"]}});
const one=(family?:"AIR"|"NAVAL"|"LAND",tier:"COMPONENT"|"WEAPON"="COMPONENT")=>({kind:"ACTIVE_CARD" as const,tier,...(family?{family}:{})});
const view=(c:MarketCardView,ownStacks:OwnStackView[],coins=4):GameView=>({gameId:"g",gameVersion:1,round:2,phase:"MARKET",players:[{id:"a",displayName:"Ana",constructedCardCount:0,isConnected:true}],
  own:{armyId:"AIR",roleId:"SOLDIER",resources:{coins,energy:2},score:{cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0},missionDraft:{offered:[],selected:[],locked:true,replacementUsed:false},preparation:{ready:true,availableActions:[]},military:{locked:false,action:null}},
  market:{activePlayerId:"a",rows:[{tier:"WEAPON",locked:false,slots:[c]}]},ownStacks});
const prepare=(v:GameView)=>prepareMarketCard(emptyMarketDraft(v,"a"),v,"a",visibleMarketCards(v)[0]!.selection);
const ids=(d:{stacks:{id:string}[]})=>d.stacks.map(s=>s.id);

describe("a clear purchase",()=>{
  it("says what is missing in plain words, for the closest way to pay",()=>{
    expect(missingText(card([{requirements:[one("LAND")]}]),[])).toBe("Il vous manque un composant Terre.");
    expect(missingText(card([{requirements:[one("AIR")]},{requirements:[one("NAVAL")]}]),[stack("t","COMPONENT","LAND")])).toBe("Il vous manque un composant Air, ou un composant Naval.");
    expect(missingText(card([{requirements:[one("AIR","WEAPON"),one()]}]),[stack("c","COMPONENT","LAND")])).toBe("Il vous manque une arme Air.");
    expect(missingText(card([{requirements:[{kind:"EACH_ARMY_WEAPON"}]}]),[stack("w","WEAPON","AIR")])).toBe("Il vous manque une arme Naval et une arme Terre.");
    expect(missingText(card([{requirements:[{kind:"SAME_FAMILY_WEAPONS",count:3}]}]),[])).toBe("Il vous manque 3 armes de même famille.");
    expect(missingText(card([{requirements:[{kind:"SAME_FAMILY_WEAPONS",count:3}]}]),[stack("w","WEAPON","AIR")])).toBe("Il vous manque 2 armes Air.");
    expect(missingText(card([{requirements:[one("LAND")]}]),[stack("u","COMPONENT","UNIVERSAL")])).toBe("");
  });
  it("never blocks on a recipe it cannot read",()=>{
    const unknown=card(null);delete unknown.recipe;expect(payments(unknown,[])).toBeUndefined();expect(missingText(unknown,[])).toBe("");
    const v=view(unknown,[]);expect(purchaseBlock(v,prepare(v))).toBeUndefined();
  });
  it("uses the only possible construction by itself, twins included, and otherwise asks",()=>{
    const land=[{requirements:[one("LAND")]}];
    expect(ids(prepare(view(card(land),[stack("a","COMPONENT","AIR"),stack("t","COMPONENT","LAND")])))).toEqual(["t"]);
    expect(ids(prepare(view(card(land),[stack("t1","COMPONENT","LAND","same"),stack("t2","COMPONENT","LAND","same")])))).toHaveLength(1);
    const v=view(card(land),[stack("t1","COMPONENT","LAND"),stack("t2","COMPONENT","LAND")]),d=prepare(v);
    expect(ids(d)).toEqual([]);expect(purchaseBlock(v,d)).toBe("choose");
    const first=pickMarketStack(d,v,"a","t1");expect(purchaseBlock(v,first)).toBeUndefined();
    expect(ids(pickMarketStack(first,v,"a","t2"))).toEqual(["t2"]);
  });
  it("closes the button and explains why",()=>{
    const land=[{requirements:[one("LAND")]}],html=(v:GameView)=>renderToStaticMarkup(<MarketPreparation view={v} draft={prepare(v)} disabled={false} onToggleStack={()=>{}} onCancel={()=>{}} onConfirm={()=>{}} canConfirm/>);
    const missing=view(card(land),[stack("a","COMPONENT","AIR")]);expect(purchaseBlock(missing,prepare(missing))).toBe("missing");
    expect(html(missing)).toContain("Il vous manque un composant Terre.");expect(html(missing)).not.toContain("Nom a");
    const poor=view(card(land,3),[stack("t","COMPONENT","LAND")],2);expect(purchaseBlock(poor,prepare(poor))).toBe("coins");expect(html(poor)).toContain("Vous n’avez pas assez de pièces.");
    expect(renderToStaticMarkup(<MarketPanel view={missing} playerId="a" canPass pending={false} onPass={()=>{}}/>)).toContain("Construction manquante");
  });
  it("agrees with the engine on every official card",()=>{
    const cards=[...CANONICAL_MARKET_CATALOGUE],sample=cards.filter(c=>c.tier==="COMPONENT"||c.tier==="WEAPON").filter((_,i)=>i%6===0).slice(0,7);
    let accepted=0,refused=0;
    for(const target of cards.filter(c=>c.recipe)){
      let g=createGame("match");g=installCardCatalog(g,cards,{COMPONENT:[],WEAPON:[],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[],[target.tier]:[`${target.id}#99`]} as never);
      g=addPlayer(g,{id:"a",displayName:"a"});const p=g.players.a!;p.private.identity={armyId:"AIR",roleId:"SOLDIER"};p.resources.coins=8;
      p.stacks=sample.map(c=>{const iid=`${c.id}#1`;g.cards.instances[iid]={id:iid,definitionId:c.id};return {id:`s:${c.id}`,ownerId:"a",cardInstanceIds:[iid],activeCardInstanceId:iid,totalPM:c.pm};});
      g=enterMarket({...g,round:9});const v=projectGameView(g,"a"),shown=visibleMarketCards(v).find(x=>x.card.definitionId===target.id)!;
      const ways=new Set(payments(shown.card,v.ownStacks)!.map(w=>w.join("\n"))),all=v.ownStacks!.map(s=>s.id).sort();
      for(let mask=0;mask<1<<all.length;mask++){
        const chosen=all.filter((_,i)=>mask&1<<i);if(chosen.length>3)continue;
        let ok=true;try{purchaseMarketCard(g,"a",shown.selection.tier,shown.selection.slotIndex,chosen);}catch(e){expect((e as Error).message).toBe("INVALID_RECIPE");ok=false;}
        expect(ways.has(chosen.join("\n")),`${target.id}: ${chosen}`).toBe(ok);if(ok)accepted++;else refused++;
      }
    }
    expect(accepted).toBeGreaterThan(20);expect(refused).toBeGreaterThan(accepted);
  });
});
