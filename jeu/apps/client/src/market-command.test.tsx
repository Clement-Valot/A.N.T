import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import {addPlayer,createGame,enterMarket,projectGameView,installCardCatalog,type GameState} from "../../../packages/game-core/src/index";
import {buildMvp9MarketDeck} from "../../../packages/game-data/src/index";
import {prepareOfficialMarketStock} from "../../../packages/game-core/src/official-market-stock";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "../../server/src/index";
import {RealtimeGateway} from "../../server/src/transport";
import {initialClientState,sendCommand} from "./index";
import {AuthoritativeViewSync} from "./view-sync";
import {chooseMarketCard,emptyMarketDraft,toggleMarketStack,visibleMarketCards,type MarketDraft} from "./market-draft";
import {MarketCommandGuard,purchaseMarketCommand,marketCommandError,type MarketCommand} from "./market-command";
import {MarketPreparation} from "./MarketPreparation";
import {MarketResult} from "./MarketResult";
import type {GameView,CommandResult} from "../../../packages/protocol/src/index";

function game(official=true):GameState {
  let g=createGame("isolated-step124");
  if(official){
    const decks=buildMvp9MarketDeck().decks,id="ant_weapon_chasseur_intercepteur#1";
    decks.WEAPON.splice(decks.WEAPON.indexOf(id),1);decks.WEAPON.unshift(id);
    g=prepareOfficialMarketStock(g,decks);
  }else g=installCardCatalog(g,[{id:"old",name:"Historical fixture",tier:"COMPONENT",cost:1,pm:1,families:["AIR"]}],{COMPONENT:["old#1"],WEAPON:[],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[]});
  for(const id of ["a","b"])g=addPlayer(g,{id,displayName:id});
  for(const p of Object.values(g.players))p.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  if(official){
    const iid="ant_component_turboreacteur#1";g.market.rows[0]!.deck.splice(g.market.rows[0]!.deck.indexOf(iid),1);
    g.players.a!.stacks=[{id:"real-owned-stack",ownerId:"a",cardInstanceIds:[iid],activeCardInstanceId:iid,totalPM:1}];
    g.players.a!.private.score.cardsPM=1;g.players.a!.private.score.totalPM=1;
  }
  return enterMarket({...g,round:1});
}
function draft(v:GameView,withStack=false){
  const choice=visibleMarketCards(v).find(x=>x.selection.tier===(withStack?"WEAPON":"COMPONENT"))!;
  let d=chooseMarketCard(emptyMarketDraft(v,"a"),v,"a",choice.selection);
  if(withStack)d=toggleMarketStack(d,v,"a","real-owned-stack");return d;
}
const pass:MarketCommand={type:"PASS_MARKET",payload:{}};

describe("Step 124 — one authoritative Market action at a time",()=>{
  it.each([false,true])("builds the standard command with real identifiers and no price/PM/bypass (construction=%s)",construction=>{
    const v=projectGameView(game(),"a"),d=draft(v,construction),c=purchaseMarketCommand(v,"a",d)!;
    expect(c).toEqual({type:"PURCHASE_MARKET",payload:{tier:construction?"WEAPON":"COMPONENT",slotIndex:0,prerequisiteStackIds:construction?["real-owned-stack"]:[]}});
    expect(JSON.stringify(c)).not.toMatch(/cost|pm|mechanicBypass|instanceId/);
  });
  it("blocks immediate double confirmations and pass during a purchase",()=>{
    const v=projectGameView(game(),"a"),d=draft(v),c=purchaseMarketCommand(v,"a",d)!,guard=new MarketCommandGuard();
    expect(guard.claim(v,"a","first",c,d)).toBe(true);
    expect(guard.claim(v,"a","second",c,d)).toBe(false);expect(guard.claim(v,"a","pass",pass)).toBe(false);
    expect(guard.settle("unrelated",true)).toBeNull();expect(guard.isPending()).toBe(true);
  });
  it("keeps the Mechanic on the standard path without a bypass option",()=>{
    const g=game();g.players.a!.private.identity!.roleId="MECHANIC";
    const v=projectGameView(g,"a"),c=purchaseMarketCommand(v,"a",draft(v))!;
    expect(c.type).toBe("PURCHASE_MARKET");expect(c.payload).not.toHaveProperty("mechanicBypassRequirementIndex");
  });
  it("blocks purchase during a pass and blocks the completed turn",()=>{
    const v=projectGameView(game(),"a"),d=draft(v),c=purchaseMarketCommand(v,"a",d)!,guard=new MarketCommandGuard();
    expect(guard.claim(v,"a","pass",pass)).toBe(true);expect(guard.claim(v,"a","buy",c,d)).toBe(false);
    guard.settle("pass",true);expect(guard.canAct(v,"a")).toBe(false);
    expect(guard.canAct({...v,round:2},"a")).toBe(true);
  });
  it.each(["turn","phase","unknown-player","private","recipe","card","stack"])("rejects a stale/incomplete purchase: %s",kind=>{
    const v=projectGameView(game(),"a"),d=draft(v,true);
    if(kind==="turn")v.market!.activePlayerId="b";
    if(kind==="phase")v.phase="PREPARATION";
    if(kind==="private")v.own=null;
    if(kind==="recipe")delete v.market!.rows[1]!.slots[0]!.recipe;
    if(kind==="card")v.market!.rows[1]!.slots[0]=null;
    if(kind==="stack")v.ownStacks=[];
    expect(purchaseMarketCommand(v,kind==="unknown-player"?"unknown":"a",d)).toBeNull();
  });
  it("does not infer failure or unlock after an intervening broadcast or same-turn resync",()=>{
    const v=projectGameView(game(),"a"),d=draft(v),guard=new MarketCommandGuard(),c=purchaseMarketCommand(v,"a",d)!;
    guard.bindSession("a/local");guard.claim(v,"a","buy",c,d);
    guard.observe({...v,gameVersion:v.gameVersion+1},"a");expect(guard.isPending()).toBe(true);
    guard.markUncertain();guard.bindSession("a/local");guard.observe(v,"a");
    expect(guard.isUncertain()).toBe(true);expect(guard.canAct(v,"a")).toBe(false);
    expect(guard.settle("buy",false)).not.toBeNull();expect(guard.canAct(v,"a")).toBe(true);
  });
  it("allows a later turn after uncertainty but a late ACK cannot unlock its pending command",()=>{
    const v=projectGameView(game(),"a"),d=draft(v),c=purchaseMarketCommand(v,"a",d)!,guard=new MarketCommandGuard();
    guard.claim(v,"a","old",c,d);guard.markUncertain();
    const next={...v,round:2};guard.observe(next,"a");expect(guard.canAct(next,"a")).toBe(true);
    guard.claim(next,"a","new",pass);
    expect(guard.settle("old",true)).toMatchObject({active:false});expect(guard.isPending()).toBe(true);
    expect(guard.canAct(next,"a")).toBe(false);guard.settle("new",true);expect(guard.canAct(next,"a")).toBe(false);
  });
  it("clears session state for another player/endpoint without leaking an old receipt",()=>{
    const v=projectGameView(game(),"a"),d=draft(v),guard=new MarketCommandGuard();
    guard.bindSession("a/local");guard.claim(v,"a","old",purchaseMarketCommand(v,"a",d)!,d);guard.markUncertain();
    guard.bindSession("b/other");expect(guard.isPending()).toBe(false);expect(guard.settle("old",true)).toBeNull();
  });
  it.each(["INSUFFICIENT_COINS","INVALID_RECIPE","STACK_NOT_OWNED","EMPTY_MARKET_SLOT","VERSION_CONFLICT"])("reports %s and unlocks only after an explicit rejection",code=>{
    const v=projectGameView(game(),"a"),d=draft(v),guard=new MarketCommandGuard();
    guard.claim(v,"a","buy",purchaseMarketCommand(v,"a",d)!,d);expect(marketCommandError(code)).not.toContain("undefined");
    expect(guard.settle("buy",false)!.receipt).toBeNull();expect(guard.canAct(v,"a")).toBe(true);
  });
});

// Finds the native button in the returned React tree. No DOM/browser claim.
function confirmButton(node:React.ReactNode):React.ReactElement<{onClick:()=>void;children:React.ReactNode;disabled:boolean}>|undefined {
  for(const child of React.Children.toArray(node)){
    if(!React.isValidElement<{children?:React.ReactNode;onClick?:()=>void;disabled?:boolean}>(child))continue;
    if(child.type==="button"&&child.props.children==="Confirmer l’achat et la construction")return child as React.ReactElement<{onClick:()=>void;children:React.ReactNode;disabled:boolean}>;
    const found=confirmButton(child.props.children);if(found)return found;
  }
}

describe("Step 124 — React confirmation → serialized transport → authoritative service → projection (isolated)",()=>{
  it.each(["component","construction","historical"] as const)("executes %s and renders only the server outcome",async kind=>{
    const g=game(kind!=="historical"),repo=new InMemoryGameRepository();await repo.put(g);
    const hub=new ConnectionHub(),service=new AuthoritativeGameService(repo,hub),gateway=new RealtimeGateway(service,hub);
    const connection=await gateway.connect({gameId:g.id,playerId:"a"},{send:()=>{}});
    let v=projectGameView(g,"a");const d=draft(v,kind==="construction"),guard=new MarketCommandGuard();
    const sync=new AuthoritativeViewSync(),epoch=sync.begin("a","isolated");sync.receive(epoch,{type:"GAME_VIEW",gameId:g.id,gameVersion:g.version,view:v});
    const queue:Promise<CommandResult>[]=[],sent:string[]=[];
    const socket={send:(raw:string)=>{sent.push(raw);queue.push(gateway.receive({gameId:g.id,playerId:"a"},raw,connection));},close:()=>{}};
    const onConfirm=()=>{
      const command=purchaseMarketCommand(v,"a",d);if(!command||!guard.claim(v,"a","fiction-buy",command,d))return;
      sendCommand(socket,{...initialClientState,session:{gameId:g.id,playerId:"a",sessionToken:""},view:v},"fiction-buy",command);
    };
    const tree=MarketPreparation({view:v,draft:d,disabled:false,onToggleStack:()=>{},onCancel:()=>{},onConfirm,canConfirm:true});
    const button=confirmButton(tree)!;expect(button.props.disabled).toBe(false);
    const before=JSON.stringify(v),coins=v.own!.resources!.coins!;
    button.props.onClick();button.props.onClick();expect(sent).toHaveLength(1);expect(JSON.stringify(v)).toBe(before);
    const envelope=JSON.parse(sent[0]!);expect(envelope.expectedGameVersion).toBe(g.version);expect(envelope.command.payload).not.toHaveProperty("mechanicBypassRequirementIndex");
    const result=await queue[0]!;expect(result.ok).toBe(true);
    const received=sync.receive(epoch,{type:"COMMAND_RESULT",result});expect(received.status).toBe("accepted");v=received.view!;
    const settled=guard.settle(result.commandId,result.ok)!;expect(guard.isPending()).toBe(false);
    const chosen=d.card!,saved=(await repo.get(g.id))!,acquired=saved.players.a!.stacks.find(s=>s.activeCardInstanceId===chosen.instanceId)!;
    const authoritativeCost=g.cards.definitions[g.cards.instances[chosen.instanceId]!.definitionId]!.cost;
    expect(v.own!.resources!.coins).toBe(coins-authoritativeCost);
    const html=renderToStaticMarkup(<MarketResult view={v} playerId="a" message="Achat accepté par le serveur." receipt={settled.receipt}/>);
    expect(html).toContain("Carte obtenue");expect(html).toContain(acquired.totalPM+" PM");
    if(kind==="construction"){expect(html).toContain("Piles consommées");expect(html).toContain("real-owned-stack");expect(acquired.cardInstanceIds).toHaveLength(2);}
    expect(await service.execute(envelope)).toMatchObject({ok:true,duplicate:true});expect((await repo.get(g.id))!.version).toBe(saved.version);
    expect(sync.receive(epoch,{type:"GAME_VIEW",gameId:g.id,gameVersion:g.version,view:projectGameView(g,"a")}).status).toBe("stale");
  });
  it.each(["coins","recipe"])("renders an authoritative %s rejection without any debit",async reason=>{
    const g=game();if(reason==="coins")g.players.a!.resources.coins=0;
    const repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const v=projectGameView(g,"a"),d=draft(v,true);if(reason==="recipe")d.stacks=[];
    const command=purchaseMarketCommand(v,"a",d)!;
    const result=await service.execute({gameId:g.id,playerId:"a",commandId:"fiction-reject",expectedGameVersion:g.version,command});
    expect(result.ok).toBe(false);if(result.ok)throw new Error("Expected rejection");
    expect(result.message).toBe(reason==="coins"?"INSUFFICIENT_COINS":"INVALID_RECIPE");
    expect(await repo.get(g.id)).toBe(g);expect(result.view!.own!.resources).toEqual(v.own!.resources);
    expect(renderToStaticMarkup(<MarketResult view={result.view!} playerId="a" message={marketCommandError(result.message)} receipt={null}/>)).not.toContain("Carte obtenue");
  });
});
