import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {armyTieWinner} from "../../../packages/game-core/src/index";
import type {GameView,MarketPurchaseView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {BEATS,tieHint} from "./ArmyCycle";
import {builtText,purchasesOf} from "./Inventory";
import {LastPurchase,takenBetween} from "./MarketTurns";
import {roundStory} from "./round-story";

const card=(instanceId:string)=>({instanceId,name:instanceId,tier:"WEAPON",families:[]});
const view=(purchases:MarketPurchaseView[],slots:string[],more:object={})=>({gameId:"g",round:2,phase:"MARKET",players:["Ana","Bruno","Chloé"].map((displayName,i)=>({id:`p${i+1}`,displayName})),
  market:{purchases,rows:[{tier:"WEAPON",slots:slots.map(card)}]},own:{intelNotebook:[]},...more} as unknown as GameView);
const buy=(playerId:string,round=2):MarketPurchaseView=>({playerId,round,tier:"WEAPON"});

describe("following the game",()=>{
  it("shows the card that left the shelf and who took it, once",()=>{
    const before=view([],["a","b","c"]),after=view([buy("p2")],["a","d","c"]);
    expect(takenBetween(before,after)).toMatchObject({playerId:"p2",index:1,card:{instanceId:"b"}});
    expect(takenBetween(after,after)).toBeNull();expect(takenBetween(null,after)).toBeNull();
    expect(takenBetween({...before,round:1},after)).toBeNull();
    expect(renderToStaticMarkup(<LastPurchase view={after} playerId="p1"/>)).toContain("a pris une arme");
  });
  it("counts purchases by category only",()=>{
    const v=view([buy("p2",1),buy("p3"),buy("p2"),{playerId:"p2",round:2,tier:"COMPONENT"}],[]);
    expect(builtText(purchasesOf(v,"p2"))).toBe("1 composant, 2 armes");expect(builtText(purchasesOf(v,"p1"))).toBe("");
  });
  it("teaches the cycle the engine really applies",()=>{
    for(const [a,b] of Object.entries(BEATS) as ["AIR","LAND"][]){expect(armyTieWinner(a,b)).toBe("A");expect(armyTieWinner(b,a)).toBe("B");}
    expect(tieHint("NAVAL",["AIR"])!.tone).toBe("win");expect(tieHint("AIR",["NAVAL"])!.tone).toBe("loss");expect(tieHint("AIR",["AIR"])!.tone).toBe("draw");
    expect(tieHint("AIR",["AIR","LAND"])).toBeNull();expect(tieHint("AIR",[])).toBeNull();
  });
  it("puts a result beside every action",()=>{
    const story=(r:Partial<OwnRoundResultView>)=>roundStory(view([],[]),{round:2,combats:[],combatCoins:0,...r}).map(l=>`${l.what} | ${l.outcome}`);
    expect(story({action:{type:"EXERCISE",energy:2,coins:0}})).toEqual(["Vous avez fait un exercice | +2 énergies"]);
    expect(story({action:{type:"DEFENSE"}})).toEqual(["Vous vous êtes défendu : +2 Force | Personne ne vous a attaqué"]);
    expect(story({action:{type:"DEFENSE"},combats:[{side:"DEFENDER",opponentId:"p2",result:"WIN"}]})).toEqual(["Vous vous êtes défendu : +2 Force | 1 attaque reçue","Bruno vous a attaqué | Victoire"]);
    expect(story({action:{type:"JAMMER"}})).toHaveLength(1);
    expect(story({action:{type:"INTEL_ARMY",targetPlayerId:"p3"},intel:[{attemptId:"x",targetPlayerId:"p3",type:"ARMY",received:false}]})).toEqual(["Vous avez espionné Chloé | Bloqué : rien appris"]);
    expect(story({action:{type:"ATTACK",targetPlayerId:"p3"},combats:[{side:"ATTACKER",opponentId:"p3",result:"DRAW"}]})).toEqual(["Vous avez attaqué Chloé | Égalité"]);
  });
});
