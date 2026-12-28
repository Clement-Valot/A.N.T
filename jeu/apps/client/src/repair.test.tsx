import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {repairFixture as fixture} from "../../server/src/repair141.fixture";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "../../server/src/index";
import {RepairPanel} from "./RepairPanel";
import {repairCommand,repairError} from "./repair";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {initialClientState} from "./index";
import type {RoleId,GameView} from "../../../packages/protocol/src/index";

const render=(v:GameView,pending=false,message="")=>renderToStaticMarkup(<RepairPanel view={v} connected pending={pending} message={message} onSubmit={()=>{}}/>);
describe("141D repair UI and existing authoritative contract",()=>{
  it("lists only own sabotaged stacks, requires selection and shows no fabricated balance",()=>{
    const f=fixture(),v=core.projectGameView(f.game,f.buyer);
    expect(render(v)).toContain(f.stackId);expect(render(v)).toContain('id="repair-stack"');expect(render(v)).not.toContain("Confirmer la réparation");
    expect(repairCommand(v,"")).toBeNull();expect(repairCommand(v,"other")).toBeNull();expect(repairCommand(v,f.stackId)).toEqual({type:"REPAIR_SABOTAGE",payload:{stackId:f.stackId}});
    expect(render({...v,own:{...v.own!,resources:{coins:0,energy:0}}})).toContain("Pièces disponibles : 0");
    expect(render({...v,own:{...v.own!,resources:{coins:null,energy:null}}})).toContain("Indisponibles");
    expect(render({...v,ownStacks:[]})).toContain("Aucune pile sabotée");expect(render({...v,own:null})).toContain("Données des piles indisponibles");
    expect(render({...v,phase:"MARKET"})).toBe("");
  });
  it("pending and ready disable controls and refreshed repaired view removes the target",()=>{
    const f=fixture(),v=core.projectGameView(f.game,f.buyer);
    expect(render(v,true)).toContain('aria-busy="true"');expect(render(v,true)).toContain('disabled');
    const ready={...v,own:{...v.own!,preparation:{...v.own!.preparation,ready:true}}};expect(repairCommand(ready,f.stackId)).toBeNull();expect(render(ready)).toContain("réparations verrouillées");
    const after=core.projectGameView(core.repairSabotagedStack(f.game,f.buyer,f.stackId),f.buyer);
    expect(render(after,false,"Réparation acceptée par le serveur.")).toContain("Réparation acceptée");expect(render(after)).not.toContain('id="repair-stack"');
    for(const code of ["INSUFFICIENT_COINS","STACK_NOT_SABOTAGED","INVALID_PHASE","PREPARATION_ALREADY_COMPLETED","VERSION_CONFLICT"])expect(render(v,false,repairError(code))).not.toContain(code);
  });
  it.each(["SOLDIER","DIPLOMAT","SPY","DOUBLE_AGENT","MECHANIC","STRATEGIST","GENERAL","SABOTEUR","INTEL_OFFICER"] as RoleId[])("repairs for role %s at exactly one coin, without changing cards, PM or Saboteur charges",role=>{
    const f=fixture(),g=f.game;g.players[f.buyer]!.private.identity!.roleId=role;
    const before=JSON.stringify(g),stack=g.players[f.buyer]!.stacks[0]!,after=core.repairSabotagedStack(g,f.buyer,f.stackId);
    expect(JSON.stringify(g)).toBe(before);expect(after.players[f.buyer]!.resources.coins).toBe(g.players[f.buyer]!.resources.coins-1);
    expect(after.players[f.buyer]!.stacks[0]).toEqual({...stack,sabotage:undefined});expect(after.players[f.buyer]!.private.score).toEqual(g.players[f.buyer]!.private.score);
    expect(after.players[f.saboteur]!.private.role).toEqual(g.players[f.saboteur]!.private.role);
    expect(core.projectGameView(g,f.saboteur).ownStacks).not.toContainEqual(expect.objectContaining({id:f.stackId}));
  });
  it.each(["poor","phase","ready","unknown","foreign","clean","stale"])("refuses %s without partial mutation",async kind=>{
    const f=fixture();let g=f.game,id=f.buyer,stack=f.stackId;
    if(kind==="poor")g.players[id]!.resources.coins=0;
    if(kind==="phase")g={...g,phase:"MARKET"};
    if(kind==="ready")g=core.passPreparation(g,id);
    if(kind==="unknown")stack="unknown";
    if(kind==="foreign")id=f.saboteur;
    if(kind==="clean")g=core.repairSabotagedStack(g,id,stack);
    const repo=new InMemoryGameRepository();await repo.put(g);const before=JSON.stringify(g),s=new AuthoritativeGameService(repo,new ConnectionHub());
    const result=await s.execute({gameId:g.id,playerId:id,commandId:"repair-refusal",expectedGameVersion:g.version+(kind==="stale"?1:0),command:{type:"REPAIR_SABOTAGE",payload:{stackId:stack}}});
    expect(result.ok).toBe(false);expect(JSON.stringify(await repo.get(g.id))).toBe(before);
  });
  it("retains an uncertain envelope, deduplicates after restore, and refuses a new repair of the clean stack",async()=>{
    const f=fixture(),g=f.game,repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const v=core.projectGameView(g,f.buyer),recovery=new CommandRecovery(),sent:string[]=[];
    sendRecoverableCommand({send:s=>sent.push(s)},{...initialClientState,session:{gameId:g.id,playerId:f.buyer,sessionToken:""},view:v},"repair-original",repairCommand(v,f.stackId)!,recovery);
    expect(()=>sendRecoverableCommand({send:s=>sent.push(s)},{...initialClientState,session:{gameId:g.id,playerId:f.buyer,sessionToken:""},view:v},"repair-double",repairCommand(v,f.stackId)!,recovery)).toThrow("RECOVERY_ALREADY_PENDING");
    expect((await service.execute(JSON.parse(sent[0]!))).ok).toBe(true);const saved=JSON.parse(JSON.stringify(await repo.get(g.id)));
    recovery.markUncertain();const restoredRepo=new InMemoryGameRepository();await restoredRepo.put(saved);const restored=new AuthoritativeGameService(restoredRepo,new ConnectionHub());
    const fresh=(await restored.reconnect(g.id,{playerId:f.buyer,send:()=>{}}))!;
    expect(fresh.ownStacks![0]!.sabotaged).toBe(false);expect(recovery.recover({send:s=>sent.push(s)},fresh,f.buyer)).toBe(true);expect(sent[1]).toBe(sent[0]);
    const duplicate=await restored.execute(JSON.parse(sent[1]!));expect(duplicate).toMatchObject({ok:true,duplicate:true});expect(recovery.settle(duplicate)).toBe(true);
    expect(await restoredRepo.get(g.id)).toEqual(saved);
    expect(await restored.execute({...JSON.parse(sent[0]!),commandId:"new-repair",expectedGameVersion:saved.version})).toMatchObject({ok:false,message:"STACK_NOT_SABOTAGED"});
  });
  it("abandons a repair candidate when CAS rejects it, without consuming resources or sabotage",async()=>{
    const f=fixture(),g=f.game;class Reject extends InMemoryGameRepository{override async compareAndSwap(){return false;}}
    const repo=new Reject();await repo.put(g);const before=JSON.stringify(g),s=new AuthoritativeGameService(repo,new ConnectionHub());
    expect(await s.execute({gameId:g.id,playerId:f.buyer,commandId:"repair-cas-loser",expectedGameVersion:g.version,command:{type:"REPAIR_SABOTAGE",payload:{stackId:f.stackId}}})).toMatchObject({ok:false,code:"VERSION_CONFLICT"});
    expect(JSON.stringify(await repo.get(g.id))).toBe(before);
  });
  it("commits only one of a repair and a simultaneous preparation pass",async()=>{
    const f=fixture(),g=f.game,repo=new InMemoryGameRepository();await repo.put(g);const s=new AuthoritativeGameService(repo,new ConnectionHub());
    const common={gameId:g.id,playerId:f.buyer,expectedGameVersion:g.version};
    const results=await Promise.all([s.execute({...common,commandId:"repair-race",command:{type:"REPAIR_SABOTAGE",payload:{stackId:f.stackId}}}),s.execute({...common,commandId:"pass-race",command:{type:"PASS_PREPARATION",payload:{}}})]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);const after=(await repo.get(g.id))!,repaired=results[0]!.ok;
    expect(after.players[f.buyer]!.resources.coins).toBe(g.players[f.buyer]!.resources.coins-(repaired?1:0));
    expect(!!after.players[f.buyer]!.stacks[0]!.sabotage).toBe(!repaired);expect(after.players[f.buyer]!.private.preparation.ready).toBe(!repaired);
  });
});
