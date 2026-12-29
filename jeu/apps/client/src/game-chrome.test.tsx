import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {soldierFixture,soldierId} from "../../server/src/soldier141.fixture";
import {ArsenalPanel,DossierPanel,PlayersPanel,Resources,RoundTrack} from "./GameChrome";
import {WorldMap} from "./WorldMap";
import {place,readBoard} from "./world";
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
  const map=(v:ReturnType<typeof view>,board={},picking:React.ComponentProps<typeof WorldMap>["picking"]=null)=>renderToStaticMarkup(<WorldMap view={v} playerId={soldierId} board={board} onMove={()=>{}} picking={picking}/>);
  const zone=(html:string,name:string)=>html.split("data-zone=").find(part=>part.startsWith(`"${name}"`))!;
  it("la carte me place dans mon armée et laisse les autres sans armée tant que je n’ai rien décidé",()=>{
    const v=view(),html=map(v);expect(zone(html,v.own!.armyId)).toContain("Vous");
    expect(html.match(/data-player=/g)).toHaveLength(8);expect(zone(html,"NONE").match(/data-player=/g)).toHaveLength(8);
    const id=v.players.find(p=>p.id!==soldierId)!.id;expect(zone(map(v,{[id]:"NAVAL"}),"NAVAL")).toContain(`data-player="${id}"`);
  });
  it("la carte ne permet jamais de se viser soi-même",()=>{
    expect(map(view(),{},{target:"",onPick:()=>{}})).not.toContain(`data-player="${soldierId}"`);
  });
  it("le classement privé revient après un rechargement et ignore ce qui est invalide",()=>{
    const v=view(),id=v.players.find(p=>p.id!==soldierId)!.id,store=(value:string)=>({getItem:()=>value,setItem:()=>{}});
    expect(readBoard(store(JSON.stringify({[id]:"AIR",[soldierId]:"AIR",inconnu:"LAND"})),v,soldierId)).toEqual({[id]:"AIR"});
    expect(readBoard(store("{cassé"),v,soldierId)).toEqual({});expect(readBoard(store(JSON.stringify({[id]:"ESPACE"})),v,soldierId)).toEqual({});
    expect(place(place({},id,"LAND"),id,null)).toEqual({});
  });
});
