import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {soldierFixture,soldierId} from "../../server/src/soldier141.fixture";
import {ArsenalPanel,DossierPanel,ProfileButton,Resources,RoundTrack} from "./GameChrome";
import {WorldMap} from "./WorldMap";
import {boardArmy,place,readBoard} from "./world";
import {armiesAt,settle,spotFor} from "./map-geometry";
import {ProfileDialog} from "./ProfileDialog";
import {arrivalBetween} from "./Arrival";
import {CardArt} from "./art";
import {recipeSummary} from "./MarketRecipe";
import {DecisionClock} from "./StageDecisionPanel";

const view=()=>core.projectGameView(soldierFixture(),soldierId);
describe("écran de jeu permanent",()=>{
  it("montre la manche, l’étape et mes seules ressources",()=>{
    const v=view();v.own!.resources={coins:4,energy:null};
    const track=renderToStaticMarkup(<RoundTrack view={v}/>);
    expect(track).toContain(`Manche ${v.round} sur 9`);expect(track.match(/aria-current="step"/g)).toHaveLength(1);
    const html=renderToStaticMarkup(<Resources view={v}/>);expect(html).toContain("<strong>4</strong>");expect(html).toContain("<strong>?</strong>");
  });
  const profile=(v:ReturnType<typeof view>,id:string)=>renderToStaticMarkup(<ProfileDialog view={v} playerId={soldierId} id={id} board={{}} onMove={()=>{}} onClose={()=>{}}/>);
  it("mon profil montre mon identité et mon arsenal, celui des autres seulement ce qui est public",()=>{
    const v=view(),other=v.players.find(p=>p.id!==soldierId)!;other.constructedCardCount=3;v.ownStacks=[];
    expect(profile(v,soldierId)).toContain("Soldat");expect(profile(v,soldierId)).toContain("Vide pour l’instant");
    const html=profile(v,other.id);expect(html.match(/Inconnue/g)).toHaveLength(3);expect(html).toContain("Puissance inconnue");
    expect(html).not.toContain("Soldat");expect(html).not.toMatch(/Composant|Arme lourde|Arsenal/);
  });
  it("un renseignement reçu est toujours présenté comme incertain",()=>{
    const v=view(),id=v.players.find(p=>p.id!==soldierId)!.id;
    v.own!.intelNotebook=[{attemptId:"a",round:1,targetPlayerId:id,type:"FORCE",displayedValue:7},{attemptId:"b",round:1,targetPlayerId:id,type:"ARMY",displayedValue:"NAVAL"}];
    expect(profile(v,id)).toContain("Puissance 7 à la manche 1, d’après votre espion");expect(profile(v,id)).toContain("Ils peuvent être faux");
  });
  it("une force espionnée ouvre les caisses déjà construites, les suivantes restent inconnues",()=>{
    const v=view(),target=v.players.find(p=>p.id!==soldierId)!;target.constructedCardCount=3;
    v.own!.intelNotebook=[{attemptId:"a",round:3,targetPlayerId:target.id,type:"FORCE",displayedValue:5,constructedTiers:["COMPONENT","HEAVY_WEAPON"]}];
    const html=profile(v,target.id);for(const label of ["Composant","Arme lourde","Inconnue"])expect(html.split(`<span>${label}</span>`)).toHaveLength(2);
    expect(profile(v,v.players.find(p=>p.id!==soldierId&&p.id!==target.id)!.id)).not.toContain("Arme lourde");
  });
  it("annonce une étape ou une construction, jamais un rechargement",()=>{
    const a=view(),b=structuredClone(a);a.phase="PREPARATION";b.phase="MARKET";
    expect(arrivalBetween(null,b)).toBeNull();expect(arrivalBetween(b,b)).toBeNull();expect(arrivalBetween(a,b)).toEqual({kind:"MARKET"});
    a.phase="MARKET";a.ownStacks=[];const card={instanceId:"c1",definitionId:"d",name:"Char de Combat",tier:"WEAPON" as const,families:["LAND"],cost:1,pm:2};
    b.ownStacks=[{id:"s",activeCard:card,consumedCardCount:0,totalPM:2,sabotaged:false}];expect(arrivalBetween(a,b)).toEqual({kind:"BUILD",card});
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
  const map=(v:ReturnType<typeof view>,board:React.ComponentProps<typeof WorldMap>["board"]={})=>renderToStaticMarkup(<WorldMap view={v} playerId={soldierId} board={board} onMove={()=>{}} onOpen={()=>{}}/>);
  const pawn=(html:string,id:string)=>html.split("<button").find(part=>part.includes(`data-player="${id}"`))!;
  it("la carte me place dans mon armée et laisse les autres sans armée tant que je n’ai rien décidé",()=>{
    const v=view(),html=map(v);expect(pawn(html,soldierId)).toContain(`data-armies="${v.own!.armyId}"`);
    expect(html.match(/data-player=/g)).toHaveLength(9);expect(html.match(/data-armies="NONE"/g)).toHaveLength(8);
    const id=v.players.find(p=>p.id!==soldierId)!.id;expect(pawn(map(v,{[id]:spotFor(["NAVAL"],[])}),id)).toContain('data-armies="NAVAL"');
    expect(pawn(map(v,{[id]:spotFor(["NAVAL","AIR"],[])}),id)).toContain("Air ou Mer");
  });
  it("mon profil réunit mon insigne, mes pièces et mon énergie dans un seul bouton",()=>{
    const v=view();v.own!.resources={coins:4,energy:2};const html=renderToStaticMarkup(<ProfileButton view={v} onOpen={()=>{}}/>);
    expect(html.match(/<button/g)).toHaveLength(1);for(const text of ["Mon profil","<strong>4</strong>","<strong>2</strong>","Pièces","Énergie"])expect(html).toContain(text);
  });
  it("un joueur posé près d’une frontière reste entre deux armées",()=>{
    expect(armiesAt(.5,.2)).toEqual(["AIR"]);expect(armiesAt(.1,.75)).toEqual(["NAVAL"]);expect(armiesAt(.9,.8)).toEqual(["LAND"]);expect(armiesAt(.1,.45)).toEqual(["AIR","NAVAL"]);
    const others=[];for(let i=0;i<8;i++){const p=settle(.6,.75,["NAVAL","LAND"],others);expect(p.armies).toEqual(["NAVAL","LAND"]);others.push(p);}
  });
  it("le classement privé revient après un rechargement et ignore ce qui est invalide",()=>{
    const v=view(),id=v.players.find(p=>p.id!==soldierId)!.id,store=(value:string)=>({getItem:()=>value,setItem:()=>{}}),spot=spotFor(["AIR","LAND"],[]);
    expect(readBoard(store(JSON.stringify({[id]:spot,[soldierId]:spot,inconnu:spot})),v,soldierId)).toEqual({[id]:spot});
    // Saved by the earlier map, which only kept one army.
    expect(readBoard(store(JSON.stringify({[id]:"AIR"})),v,soldierId)[id]!.armies).toEqual(["AIR"]);
    for(const bad of ["{cassé",JSON.stringify({[id]:"ESPACE"}),JSON.stringify({[id]:{armies:["AIR","NAVAL","LAND"],x:.5,y:.5}}),JSON.stringify({[id]:{armies:["AIR"],x:9,y:.5}})])expect(readBoard(store(bad),v,soldierId)).toEqual({});
    const board=place({},id,spot);expect(boardArmy(board,id)).toBe("");expect(boardArmy(place({},id,spotFor(["LAND"],[])),id)).toBe("LAND");expect(place(board,id,null)).toEqual({});
  });
});
