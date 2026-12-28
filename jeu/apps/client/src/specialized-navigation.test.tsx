import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import type {GameView,RoleId} from "../../../packages/protocol/src/index";
import {PhaseNavigation,phaseDestinations,focusNavigationTarget} from "./PhaseNavigation";
import {specializedDestinations} from "./specialized-panels";
import {MilitarySabotagePanel} from "./MilitarySabotagePanel";
import {MissionReplacementPanel} from "./MissionReplacementPanel";
import {SpyClandestinePanel} from "./SpyClandestinePanel";
import {SpyCounterIntelPanel} from "./SpyCounterIntelPanel";
import {DiplomatPanel} from "./DiplomatPanel";
import {CoverPanel} from "./CoverPanel";
import {DisinformationPanel} from "./DisinformationPanel";
import {GeneralOrderPanel} from "./GeneralOrderPanel";
import {MarketPowersPanel} from "./MarketPowersPanel";
import {AccusationPanel} from "./AccusationPanel";

function fixture(role:RoleId):GameView{
 return {gameId:"private-game",gameVersion:1,round:1,phase:"PREPARATION",players:[],own:{armyId:"AIR",roleId:role,
 score:{cardsPM:0,missionsPM:0,rolePM:0,truthPM:0,totalPM:0},missionDraft:{offered:[],selected:[],locked:false,replacementUsed:false},
 preparation:{ready:false,availableActions:[]},military:{locked:false,action:null}}};
}
const props=(view:GameView)=>({view,playerId:"private-player",connected:true,pending:false,message:"",onSubmit:()=>{throw Error("Navigation must not submit");}});
const cases=[
 {id:"military-sabotage-heading",role:"SABOTEUR",Panel:MilitarySabotagePanel},
 {id:"mission-replacement-heading",role:"INTEL_OFFICER",Panel:MissionReplacementPanel},
 {id:"spy-clandestine-heading",role:"SPY",Panel:SpyClandestinePanel},
 {id:"spy-counter-intel-heading",role:"SPY",Panel:SpyCounterIntelPanel},
 {id:"diplomat-heading",role:"DIPLOMAT",Panel:DiplomatPanel},
 {id:"cover-heading",role:"DOUBLE_AGENT",Panel:CoverPanel},
 {id:"disinformation-heading",role:"DOUBLE_AGENT",Panel:DisinformationPanel},
 {id:"general-order-heading",role:"GENERAL",Panel:GeneralOrderPanel},
 {id:"market-powers-heading",role:"STRATEGIST",Panel:MarketPowersPanel},
] as const;
describe("144F specialized navigation — not executed",()=>{
 it.each(cases)("matches rendered and absent panel: $id",({id,role,Panel})=>{
  const v=fixture(role);
  if(id==="cover-heading")v.own!.preparation.doubleAgentCover={policy:"SERVER_GENERATED",type:null,value:null,consumed:false,chargesRemaining:2};
  if(id==="disinformation-heading")v.own!.preparation.doubleAgentDisinformation={policy:"SERVER_GENERATED",used:false,chargesRemaining:1,programming:null};
  if(id==="general-order-heading")v.own!.commandPoints=0;
  const rendered=renderToStaticMarkup(<Panel {...props(v)}/>);
  expect(rendered).toContain(`id="${id}" tabindex="-1"`);
  expect(specializedDestinations(v).filter(x=>x.id===id)).toHaveLength(1);
  expect(renderToStaticMarkup(<PhaseNavigation view={v} connected pending={false}/>)).toContain(`href="#${id}"`);
  const absent=fixture("SOLDIER");
  expect(renderToStaticMarkup(<Panel {...props(absent)}/>)).toBe("");
  expect(specializedDestinations(absent).some(x=>x.id===id)).toBe(false);
 });
 it("follows phase changes without hiding persistent consultation panels",()=>{
  const v=fixture("SABOTEUR");v.phase="MARKET";
  expect(specializedDestinations(v).map(x=>x.id)).toEqual(["market-powers-heading"]);
  const spy=fixture("SPY");spy.phase="MARKET";expect(specializedDestinations(spy)).toEqual([]);
  const order=fixture("SOLDIER");order.generalOrder=null;
  expect(specializedDestinations(order).map(x=>x.id)).toEqual(["general-order-heading"]);
 });
 it("does not infer Agent Double panels or General controls from role alone",()=>{
  expect(specializedDestinations(fixture("DOUBLE_AGENT"))).toEqual([]);
  expect(specializedDestinations(fixture("GENERAL"))).toEqual([]);
  const v=fixture("SPY");v.own=null;expect(specializedDestinations(v)).toEqual([]);
 });
 it("keeps independent Strategist intervention and market consultation without duplicate anchors",()=>{
  const v=fixture("STRATEGIST");v.phase="ACCUSATION_WINDOW";v.own!.accusation={submitted:true};
  const items=phaseDestinations(v,true,false);
  expect(items.filter(x=>x.id==="strategist-heading")).toHaveLength(1);
  expect(items.find(x=>x.id==="strategist-heading")?.state).toBe("État indisponible");
  expect(items.find(x=>x.id==="market-powers-heading")?.state).toBe("Consultation");
  expect(renderToStaticMarkup(<AccusationPanel {...props(v)} error="" canSend={()=>false}/>)).toContain('id="strategist-heading"');
 });
 it("uses native links and focus targets, without exposing private values or submitting",()=>{
  const v=fixture("SPY");v.players=[{id:"secret-target",displayName:"secret-name",constructedCardCount:0,isConnected:true}];
  const html=renderToStaticMarkup(<PhaseNavigation view={v} connected pending/>);
  for(const value of ["private-game","private-player","secret-target","secret-name"])expect(html).not.toContain(value);
  expect(html).not.toContain("<button");
  for(const item of specializedDestinations(v)){
   expect(html).toContain(`href="#${item.id}"`);
   let focused=false;focusNavigationTarget(item.id,id=>id===item.id?{focus:()=>{focused=true;}}:null);
   expect(focused).toBe(true);
  }
 });
});
