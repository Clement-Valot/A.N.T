import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import type {GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {phaseDestinations} from "./PhaseNavigation";
import {RoundResultsPanel} from "./RoundResultsPanel";
import {actionLabel,intelValueLabel,missionKind,roleLabel} from "./labels";

const view=(roundResults?:OwnRoundResultView[])=>({gameId:"g",gameVersion:1,round:3,phase:"PREPARATION",
  players:["Ana","Bruno","Chloé"].map((displayName,i)=>({id:`p${i+1}`,displayName,isConnected:true,constructedCardCount:0})),
  own:{armyId:"AIR",roleId:"SOLDIER",missionDraft:{offered:[],selected:[],locked:true,replacementUsed:false},preparation:{ready:false,availableActions:[]},...(roundResults?{roundResults}:{})}} as unknown as GameView);
const text=(results?:OwnRoundResultView[])=>renderToStaticMarkup(<RoundResultsPanel view={view(results)}/>).replace(/<[^>]+>/g," ").replace(/\s+/g," ");

describe("round results panel",()=>{
  it("says who fought, who won and what it cost",()=>{
    const t=text([{round:2,combats:[{side:"ATTACKER",opponentId:"p2",result:"WIN"},{side:"DEFENDER",opponentId:"p3",result:"LOSS"},{side:"DEFENDER",opponentId:"p2",result:"DRAW"}],combatCoins:-2}]);
    expect(t).toContain("manche 2");expect(t).toContain("Vous avez attaqué Bruno Victoire");expect(t).toContain("Chloé vous a attaqué Défaite");
    expect(t).toContain("Égalité");expect(t).toContain("Vous avez perdu 2 pièces.");expect(t).toContain("Vous n’avez accusé personne.");
  });
  it("explains an accusation without saying which half was wrong",()=>{
    const t=text([{round:2,combats:[],combatCoins:0,accusation:{targetPlayerId:"p2",accusationType:"BOTH",armyId:"LAND",roleId:"SPY",success:false,coins:-2}}]);
    expect(t).toContain("Vous avez accusé Bruno : armée Terre et rôle Espion Fausse");expect(t).toContain("Au moins une des deux réponses est fausse.");expect(t).toContain("aucun combat");
  });
  it("handles a cancelled attack, an unknown amount and unrecorded rounds",()=>{
    expect(text([{round:1,combats:[],combatCoins:0,cancelledAttackTargetId:"p3"}])).toContain("Vous avez attaqué Chloé Annulé par le Stratège");
    const old=text([{round:1,combats:null,combatCoins:null,accusation:{targetPlayerId:"p2",accusationType:"ARMY",armyId:"AIR",success:true,coins:null}}]);
    expect(old).toContain("n’ont pas été enregistrés");expect(old).toContain("Juste");expect(old).not.toContain("pièce");
  });
  it("puts the last round first, keeps the others, and shows nothing before the first",()=>{
    const r=(round:number)=>({round,combats:[],combatCoins:0});
    const t=text([r(1),r(2),r(3)]);expect(t.indexOf("manche 3")).toBeLessThan(t.indexOf("Manche 2"));expect(t.indexOf("Manche 2")).toBeLessThan(t.indexOf("Manche 1"));
    expect(text([])).toBe("");expect(text()).toBe("");
    const link=(x:GameView)=>phaseDestinations(x,true,false).some(d=>d.id==="round-results-heading");
    expect(link(view([r(1)]))).toBe(true);expect(link(view([]))).toBe(false);
  });
  it("uses French names and keeps unknown codes readable",()=>{
    expect(intelValueLabel("NAVAL")).toBe("Naval");expect(intelValueLabel("SPY")).toBe("Espion");expect(intelValueLabel(0)).toBe("0");expect(actionLabel("PASS")).toBe("Terminer la préparation");expect(roleLabel("toString")).toBe("toString");
    expect(missionKind({id:"m",name:"M",difficulty:"HARD",scope:"COLLECTIVE",pmReward:4,completed:false})).toBe("Collective · Difficile · 4 PM");
  });
});
