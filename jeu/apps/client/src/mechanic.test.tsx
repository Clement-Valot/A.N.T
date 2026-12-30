import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import {createGame,addPlayer,installCardCatalog,enterMarket,projectGameView} from "../../../packages/game-core/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "../../server/src/index";
import {MechanicStatus,MechanicChoice} from "./MechanicMarket";
import {mechanicPositions} from "./mechanic";
import {emptyMarketDraft,chooseMarketCard,reconcileMarketDraft,toggleMarketStack,visibleMarketCards} from "./market-draft";
import {purchaseMarketCommand,MarketCommandGuard,marketCommandError} from "./market-command";
import {CommandRecovery} from "./command-recovery";

function fixture(){
  let g=createGame("isolated-mechanic131");
  g=installCardCatalog(g,[{id:"c",name:"Technical component",tier:"COMPONENT",cost:1,pm:1,families:["AIR"]},{id:"h",name:"Technical heavy",tier:"HEAVY_WEAPON",cost:3,pm:4,families:["AIR"],recipe:{branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT"},{kind:"ACTIVE_CARD",tier:"COMPONENT"}]}]}}],{COMPONENT:["c#1","c#2","c#3"],WEAPON:[],HEAVY_WEAPON:["h#1"],FORBIDDEN_ARSENAL:[]});
  for(const id of ["self","other"])g=addPlayer(g,{id,displayName:id});
  g.players.self!.private.identity={armyId:"AIR",roleId:"MECHANIC"};g.players.other!.private.identity={armyId:"NAVAL",roleId:"SOLDIER"};
  g.players.self!.resources.coins=4;
  g.market.rows[0]!.deck.shift();
  g.players.self!.stacks=[{id:"ingredient",ownerId:"self",cardInstanceIds:["c#1"],activeCardInstanceId:"c#1",totalPM:1}];
  g.players.self!.private.score.cardsPM=1;g.players.self!.private.score.totalPM=1;g.players.self!.constructedCardCount=1;
  return enterMarket({...g,phase:"PREPARATION",round:3,priorityOrder:["self","other"]});
}
function draft(view:ReturnType<typeof projectGameView>,bypass=true){
  const choice=visibleMarketCards(view).find(x=>x.card.tier==="HEAVY_WEAPON")!;
  let d=chooseMarketCard(emptyMarketDraft(view,"self"),view,"self",choice.selection);
  d=toggleMarketStack(d,view,"self","ingredient");return bypass?{...d,mechanicBypassRequirementIndex:0}:d;
}
describe("Step 131 — private mechanic projection and React choices",()=>{
  it("projects initial counters only to their Mechanic owner",()=>{
    const g=fixture(),v=projectGameView(g,"self"),other=projectGameView(g,"other");
    expect(v.own!.mechanic).toEqual({bypassCharges:1,componentDiscountsRemaining:2});
    expect(other.own).not.toHaveProperty("mechanic");expect(JSON.stringify(other.players)).not.toContain("mechanic");
    expect(renderToStaticMarkup(<MechanicStatus view={other}/>)).toBe("");
  });
  it.each([0,null,undefined,-1,NaN])("blocks a missing/unknown/exhausted charge (%s), never guessing it",count=>{
    const g=fixture();g.players.self!.private.role.mechanicBypassCharges=count as number;
    const v=projectGameView(g,"self"),d=draft(v);
    expect(v.own!.mechanic!.bypassCharges).toBe(count===0?0:null);
    expect(purchaseMarketCommand(v,"self",d)).toBeNull();
    const html=renderToStaticMarkup(<MechanicStatus view={v}/>);
    expect(html).toContain(count===0?"déjà utilisé votre bricolage":"Bricolage inconnu");
  });
  it("supports old projections with the power absent while preserving normal purchases",()=>{
    const v=projectGameView(fixture(),"self");delete v.own!.mechanic;
    expect(purchaseMarketCommand(v,"self",draft(v))).toBeNull();
    expect(purchaseMarketCommand(v,"self",draft(v,false))!.payload).not.toHaveProperty("mechanicBypassRequirementIndex");
    expect(renderToStaticMarkup(<MechanicStatus view={v}/>)).toContain("Pouvoir du Mécanicien indisponible");
  });
  it("sends the exact zero-based requirement index, not a branch, cost or invented effect",()=>{
    const v=projectGameView(fixture(),"self"),command=purchaseMarketCommand(v,"self",draft(v));
    expect(command).toEqual({type:"PURCHASE_MARKET",payload:{tier:"HEAVY_WEAPON",slotIndex:0,prerequisiteStackIds:["ingredient"],mechanicBypassRequirementIndex:0}});
    expect(JSON.stringify(command)).not.toMatch(/branchIndex|cost|energyCost/);
  });
  it.each(["COMPONENT","FORBIDDEN_ARSENAL"] as const)("never offers bypass for %s",tier=>{
    const card=visibleMarketCards(projectGameView(fixture(),"self")).find(x=>x.card.tier==="HEAVY_WEAPON")!.card;
    expect(mechanicPositions({...card,tier})).toEqual([]);
  });
  it("cannot remove a complete single/grouped requirement, but preserves alternative positions",()=>{
    const card=visibleMarketCards(projectGameView(fixture(),"self")).find(x=>x.card.tier==="HEAVY_WEAPON")!.card;
    expect(mechanicPositions({...card,recipe:{branches:[{requirements:[{kind:"SAME_FAMILY_WEAPONS",count:3}]}],distinctActiveCards:true,universalMatches:["AIR","NAVAL","LAND"]}})).toEqual([]);
    expect(mechanicPositions(card)).toEqual([0,1]);
    const v=projectGameView(fixture(),"self");
    const html=renderToStaticMarkup(<MechanicChoice view={v} card={card} index={0} disabled={false} onChange={()=>{}}/>);
    expect(html).not.toContain("Position");expect(html).toContain("Vous vous passez du composant");expect(html).toContain("votre pouvoir sera dépensé");
    // One press, on the requirement I cannot meet; nothing when the power would not help.
    const offer=(view:typeof v)=>renderToStaticMarkup(<MechanicChoice view={view} card={card} index={undefined} disabled={false} onChange={()=>{}}/>);
    expect(offer(v)).toContain("Me passer du composant");expect(offer({...v,ownStacks:[]})).toBe("");
    expect(offer({...v,ownStacks:[v.ownStacks![0]!,{...v.ownStacks![0]!,id:"second"}]})).toBe("");
  });
  it.each(["role","turn","phase","index"])("blocks an ineligible command (%s)",reason=>{
    const v=projectGameView(fixture(),"self"),d=draft(v);
    if(reason==="role")v.own!.roleId="SOLDIER";
    if(reason==="turn")v.market!.activePlayerId="other";
    if(reason==="phase")v.phase="PREPARATION";
    if(reason==="index")d.mechanicBypassRequirementIndex=9;
    expect(purchaseMarketCommand(v,"self",d)).toBeNull();
  });
  it("resets a stale mode on charge update, card or round change and blocks double confirmations",()=>{
    const v=projectGameView(fixture(),"self"),d=draft(v),guard=new MarketCommandGuard(),cmd=purchaseMarketCommand(v,"self",d)!;
    expect(guard.claim(v,"self","once",cmd,d)).toBe(true);expect(guard.claim(v,"self","twice",cmd,d)).toBe(false);
    const next=structuredClone(v);next.own!.mechanic!.bypassCharges=0;
    expect(reconcileMarketDraft(d,next,"self").mechanicBypassRequirementIndex).toBeUndefined();
    expect(reconcileMarketDraft(d,{...v,round:4},"self").card).toBeNull();
    const component=visibleMarketCards(v).find(x=>x.card.tier==="COMPONENT")!;
    expect(chooseMarketCard(d,v,"self",component.selection).mechanicBypassRequirementIndex).toBeUndefined();
  });
});
describe("Step 131 — authoritative mechanic purchase, recovery and restoration",()=>{
  it.each(["exhausted","role","index","ingredients","tier"])("refuses an invalid authoritative request without state or charge mutation (%s)",async reason=>{
    const g=fixture();
    if(reason==="exhausted")g.players.self!.private.role.mechanicBypassCharges=0;
    if(reason==="role")g.players.self!.private.identity!.roleId="SOLDIER";
    const repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const result=await service.execute({gameId:g.id,playerId:"self",commandId:"refused",expectedGameVersion:g.version,command:{type:"PURCHASE_MARKET",payload:{tier:reason==="tier"?"COMPONENT":"HEAVY_WEAPON",slotIndex:0,prerequisiteStackIds:reason==="ingredients"||reason==="tier"?[]:["ingredient"],mechanicBypassRequirementIndex:reason==="index"?8:0}}});
    expect(result).toMatchObject({ok:false,code:"DOMAIN_REJECTED",message:{exhausted:"NO_CHARGES",role:"ROLE_NOT_ALLOWED",index:"INVALID_RECIPE_WITH_BYPASS",ingredients:"INVALID_RECIPE_WITH_BYPASS",tier:"MECHANIC_BYPASS_TIER_NOT_ALLOWED"}[reason]});
    expect(await repo.get(g.id)).toEqual(g);expect((await repo.get(g.id))!.processedCommands).not.toContain("refused");
  });
  it.each([false,true])("validates normal vs bypass without changing resources on refusal (bypass=%s)",async bypass=>{
    const g=fixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const v=projectGameView(g,"self"),command=purchaseMarketCommand(v,"self",draft(v,bypass))!;
    const envelope={gameId:g.id,playerId:"self",commandId:"original-mechanic",expectedGameVersion:g.version,command};
    const recovery=new CommandRecovery();recovery.bindSession("self");recovery.capture(envelope);
    const result=await service.execute(envelope);
    expect(result.ok).toBe(bypass);
    if(!bypass){expect(await repo.get(g.id)).toEqual(g);expect(result).toMatchObject({ok:false,message:"INVALID_RECIPE"});return;}
    expect(result.view!.own!.mechanic!.bypassCharges).toBe(0);
    expect(result.view!.own!.resources).toEqual({coins:1,energy:g.players.self!.resources.energy});
    expect(result.view!.ownStacks![0]).toMatchObject({activeCard:{instanceId:"h#1"},consumedCardCount:1,totalPM:5});
    const saved=JSON.parse(JSON.stringify(await repo.get(g.id)));
    const restored=new InMemoryGameRepository();await restored.put(saved);const restoredService=new AuthoritativeGameService(restored,new ConnectionHub());
    recovery.markUncertain();const sent:string[]=[];
    expect(recovery.recover({send:raw=>sent.push(raw)},(await restoredService.view(g.id,"self"))!,"self")).toBe(true);
    expect(sent).toEqual([JSON.stringify(envelope)]);
    const duplicate=await restoredService.execute(JSON.parse(sent[0]!));expect(duplicate).toMatchObject({ok:true,duplicate:true});
    expect(recovery.settle(duplicate)).toBe(true);expect(await restored.get(g.id)).toEqual(saved);
    const frames:unknown[]=[];await restoredService.reconnect(g.id,{playerId:"self",send:frame=>frames.push(frame)});
    expect(frames[0]).toMatchObject({view:{own:{mechanic:{bypassCharges:0}}}});
  });
  it("preserves the automatic paid component discount without consuming the bypass",async()=>{
    const g=fixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const result=await service.execute({gameId:g.id,playerId:"self",commandId:"normal-component",expectedGameVersion:g.version,command:{type:"PURCHASE_MARKET",payload:{tier:"COMPONENT",slotIndex:0,prerequisiteStackIds:[]}}});
    expect(result.ok).toBe(true);expect(result.view!.own!.resources!.coins).toBe(4);
    expect(result.view!.own!.mechanic).toEqual({bypassCharges:1,componentDiscountsRemaining:1});
    expect(marketCommandError("INVALID_RECIPE_WITH_BYPASS")).toContain("même avec votre pouvoir");
  });
});
