import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {soldierFixture,soldierId} from "../../server/src/soldier141.fixture";
import {ArsenalPanel,DossierPanel,PlayersPanel,Resources,RoundTrack} from "./GameChrome";
import {AnthillMap,OverviewPanel} from "./AnthillMap";
import {CardArt} from "./art";
import {recipeSummary} from "./MarketRecipe";
import {DecisionClock} from "./StageDecisionPanel";

const view=()=>core.projectGameView(soldierFixture(),soldierId);
describe("écran de jeu permanent",()=>{
  it("montre la manche, l’étape et mes seules ressources",()=>{
    const v=view();v.own!.resources={coins:4,energy:null};
    const track=renderToStaticMarkup(<RoundTrack view={v}/>);
    expect(track).toContain(`<strong>${v.round}</strong> sur 9`);expect(track.match(/aria-current="step"/g)).toHaveLength(1);
    const html=renderToStaticMarkup(<Resources view={v}/>);expect(html).toContain("<strong>4</strong>");expect(html).toContain("<strong>?</strong>");
  });
  it("garde identité et arsenal hors du panneau des joueurs",()=>{
    const v=view(),players=renderToStaticMarkup(<PlayersPanel view={v} playerId={soldierId}/>);
    expect(renderToStaticMarkup(<DossierPanel view={v}/>)).toContain("Soldat");
    expect(players).toContain("(vous)");expect(players).not.toContain("Soldat");expect(players).not.toContain(v.own!.armyId);
    v.ownStacks=[];expect(renderToStaticMarkup(<ArsenalPanel view={v}/>)).toContain("Vide pour l’instant");
  });
  it("dessine selon le nom de la carte, puis selon sa famille",()=>{
    const draw=(name:string)=>renderToStaticMarkup(<CardArt name={name} tier="WEAPON" families={["LAND"]}/>);
    expect(draw("Missile Tactique")).not.toBe(draw("Char de Combat"));expect(draw("Char de Combat")).toBe(draw("Carte inconnue"));
  });
  it("résume une recette en une ligne sans rien inventer",()=>{
    expect(recipeSummary(null)).toBe("Sans prérequis");expect(recipeSummary(undefined)).toContain("indisponibles");
    expect(recipeSummary({branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"AIR"}]},{requirements:[{kind:"SAME_FAMILY_WEAPONS",count:2}]}],distinctActiveCards:true,universalMatches:[]})).toBe("Demande : Composant Air ou 2 armes de même famille");
  });
  it("n’affiche un compte à rebours que si le serveur a donné une date pour cette étape",()=>{
    const v=view();delete v.decisionDeadline;expect(renderToStaticMarkup(<DecisionClock view={v}/>)).toBe("");
    for(const phase of ["PREPARATION","MARKET","MILITARY_PROGRAMMING","ACCUSATION_WINDOW","TRUTH_PHASE"] as const){v.phase=phase;v.decisionDeadline={phase,round:v.round,expiresAt:new Date(Date.now()+15_000).toISOString()};
    expect(renderToStaticMarkup(<DecisionClock view={v}/>)).toMatch(/0:1[45]/);}
  });
  it("la carte ne montre que mes propres notes, toujours marquées comme incertaines",()=>{
    const v=view(),other=v.players.find(p=>p.id!==soldierId)!;v.own!.intelNotebook=[];
    const draw=()=>renderToStaticMarkup(<OverviewPanel view={v} playerId={soldierId}/>);
    const blank=draw();for(const p of v.players)expect(blank).toContain(p.displayName);
    expect(blank).not.toContain("chamber-known");
    v.own!.intelNotebook=[{targetPlayerId:other.id,type:"ARMY",displayedValue:"NAVAL",round:1}] as never;
    const known=draw();expect(known.match(/chamber-known/g)).toHaveLength(1);expect(known).toMatch(/Nava[^<]* \?/);
  });
  it("la carte sert à choisir une cible, jamais soi-même",()=>{
    const v=view(),html=renderToStaticMarkup(<AnthillMap view={v} playerId={soldierId} picking={{target:"",onPick:()=>{},disabled:false,active:true}}/>);
    expect(html.match(/type="radio"/g)).toHaveLength(v.players.length-1);expect(html).not.toContain(`value="${soldierId}"`);
  });
});
