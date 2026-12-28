import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import {CommandRecoveryPanel} from "./CommandRecoveryPanel";
import {initialClientState} from "./index";
import {MarketCommandGuard} from "./market-command";
import {createGame,addPlayer,projectGameView} from "../../../packages/game-core/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "../../server/src/index";
import type {CommandEnvelope,CommandResult,GameView} from "../../../packages/protocol/src/index";

function fixture(){let g=createGame("isolated-recovery126");for(const id of ["a","b"])g=addPlayer(g,{id,displayName:id});for(const p of Object.values(g.players))p.private.identity={armyId:"AIR",roleId:"SOLDIER"};return {...g,phase:"MARKET" as const,round:1};}
const envelope=(view:GameView):CommandEnvelope=>({commandId:"original-id",gameId:view.gameId,playerId:"a",expectedGameVersion:view.gameVersion,command:{type:"PASS_MARKET",payload:{}}});
describe("Step 126 — explicit recovery of the immutable original request",()=>{
  it("142G-R1 keeps current waiting controls after an older command ACK, then clears them only on the matching ACK",()=>{
    const v=projectGameView(fixture(),"a"),r=new CommandRecovery(),first=envelope(v),wire:string[]=[];
    r.capture(first);expect(r.settle({ok:true,commandId:first.commandId,gameVersion:v.gameVersion,view:v})).toBe(true);
    const current={...first,commandId:"current-id"};r.capture(current);r.sendOriginal({send:raw=>wire.push(raw)});r.markUncertain();
    r.context({...v,gameVersion:v.gameVersion+1},"a");expect(wire).toHaveLength(1);
    expect(r.recover({send:raw=>wire.push(raw)},v,"a")).toBe(true);
    expect(r.settle({ok:true,duplicate:true,commandId:first.commandId,gameVersion:v.gameVersion,view:v})).toBe(false);
    expect(r.hasPending()).toBe(true);expect(renderToStaticMarkup(<CommandRecoveryPanel pending={r.hasPending()} uncertain={r.isUncertain()} action={r.action()} canRecover={false} onRecover={()=>{}}/>)).toContain("Réponse du serveur attendue");
    expect(wire).toHaveLength(2);expect(wire[1]).toBe(wire[0]);expect(()=>r.capture(first)).toThrow("RECOVERY_ALREADY_PENDING");
    expect(r.settle({ok:true,duplicate:true,commandId:current.commandId,gameVersion:v.gameVersion,view:v})).toBe(true);
    expect(renderToStaticMarkup(<CommandRecoveryPanel pending={r.hasPending()} uncertain={r.isUncertain()} action={r.action()} canRecover={false} onRecover={()=>{}}/>)).toBe("");
  });
  it("142G-R1 normal and recovered ACKs leave identical settled recovery state",()=>{
    const v=projectGameView(fixture(),"a"),states=[];
    for(const lost of [false,true]){const r=new CommandRecovery(),e=envelope(v),wire:string[]=[];r.capture(e);r.sendOriginal({send:raw=>wire.push(raw)});
      if(lost){r.markUncertain();r.context(v,"a");expect(wire).toHaveLength(1);r.recover({send:raw=>wire.push(raw)},v,"a");expect(wire[1]).toBe(wire[0]);}
      expect(r.settle({ok:true,commandId:e.commandId,duplicate:lost,gameVersion:v.gameVersion,view:v})).toBe(true);states.push([r.hasPending(),r.isUncertain(),r.action()]);
    }expect(states[0]).toEqual(states[1]);
  });
  it("142G-R1 an unverifiable matching ACK cannot announce completion",()=>{
    const v=projectGameView(fixture(),"a"),r=new CommandRecovery();r.capture(envelope(v));
    expect(r.settle({ok:false,commandId:"original-id",code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"})).toBe(false);expect(r.hasPending()).toBe(true);expect(r.isUncertain()).toBe(true);
  });
  it("sends exactly the same ID, version and payload after a lost request and view evolution",()=>{
    const view=projectGameView(fixture(),"a"),recovery=new CommandRecovery(),sent:string[]=[];
    recovery.bindSession("a/local");const command=envelope(view);recovery.capture(command);
    command.command={type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}};command.expectedGameVersion++;
    recovery.sendOriginal({send:r=>sent.push(r)});recovery.markUncertain();recovery.bindSession("a/local");
    expect(recovery.recover({send:r=>sent.push(r)},{...view,gameVersion:view.gameVersion+4},"a")).toBe(true);
    expect(sent[1]).toBe(sent[0]);expect(JSON.parse(sent[1]!).command.type).toBe("PASS_MARKET");
    expect(JSON.parse(sent[1]!).expectedGameVersion).toBe(view.gameVersion);
    expect(recovery.recover({send:r=>sent.push(r)},view,"a")).toBe(false);expect(sent).toHaveLength(2);
  });
  it("keeps the original when send throws and does not infer success from a new view",()=>{
    const view=projectGameView(fixture(),"a"),r=new CommandRecovery();r.capture(envelope(view));
    expect(()=>r.sendOriginal({send:()=>{throw new Error("ISOLATED_DROP");}})).toThrow();expect(r.isUncertain()).toBe(true);
    r.context({...view,phase:"MILITARY_PROGRAMMING"},"a");expect(r.hasPending()).toBe(true);
    expect(r.canRecover({...view,phase:"MILITARY_PROGRAMMING"},"a")).toBe(true);
  });
  it("does not send for another player/game, without private view, or in a new session",()=>{
    const v=projectGameView(fixture(),"a"),r=new CommandRecovery();r.bindSession("a/local");r.capture(envelope(v));r.markUncertain();
    expect(r.canRecover(v,"b")).toBe(false);expect(r.canRecover({...v,gameId:"other"},"a")).toBe(false);expect(r.canRecover({...v,own:null},"a")).toBe(false);
    r.bindSession("b/local");expect(r.hasPending()).toBe(false);
  });
  it("rejects overwriting a pending envelope and ignores unrelated or unverifiable ACKs",()=>{
    const v=projectGameView(fixture(),"a"),r=new CommandRecovery();r.capture(envelope(v));
    expect(()=>r.capture(envelope(v))).toThrow("RECOVERY_ALREADY_PENDING");
    expect(r.settle({ok:false,commandId:"different",code:"DOMAIN_REJECTED",message:"INVALID_PHASE",view:v,gameVersion:v.gameVersion})).toBe(false);
    expect(r.settle({ok:false,commandId:"original-id",code:"GAME_NOT_FOUND",message:"GAME_NOT_FOUND"})).toBe(false);
    expect(r.isUncertain()).toBe(true);expect(r.hasPending()).toBe(true);
  });
  it.each(["received","not-received","refused","state-changed"])("recovers %s via the real service without an automatic retry",async scenario=>{
    const g=fixture();if(scenario==="refused")g.market.activePlayerIndex=1;
    const repo=new InMemoryGameRepository();await repo.put(g);const svc=new AuthoritativeGameService(repo,new ConnectionHub());
    const v=projectGameView(g,"a"),recovery=new CommandRecovery(),wire:string[]=[];
    recovery.bindSession("a/local");
    sendRecoverableCommand({send:raw=>wire.push(raw)},{...initialClientState,session:{gameId:g.id,playerId:"a",sessionToken:""},view:v},"original-id",{type:"PASS_MARKET",payload:{}},recovery);
    const original=JSON.parse(wire[0]!) as CommandEnvelope;
    if(scenario==="received"||scenario==="refused")await svc.execute(original); // discard ACK
    recovery.markUncertain();await svc.reconnect(g.id,{playerId:"a",send:()=>{}});
    if(scenario==="state-changed")await svc.setConnected(g.id,"b",false);
    const fresh=(await svc.view(g.id,"a"))!;recovery.context(fresh,"a");expect(wire).toHaveLength(1);
    expect(recovery.recover({send:raw=>wire.push(raw)},fresh,"a")).toBe(true);expect(wire[1]).toBe(wire[0]);
    const result=await svc.execute(JSON.parse(wire[1]!) as CommandEnvelope);
    expect(recovery.settle(result)).toBe(true);expect(recovery.hasPending()).toBe(false);
    const saved=(await repo.get(g.id))!;
    if(scenario==="received"||scenario==="not-received")expect(saved.market.activePlayerIndex).toBe(1);
    if(scenario==="received")expect(result).toMatchObject({ok:true,duplicate:true});
    if(scenario==="refused")expect(result).toMatchObject({ok:false,message:"NOT_MARKET_TURN"});
    if(scenario==="state-changed")expect(result).toMatchObject({ok:false,code:"VERSION_CONFLICT"});
    expect(wire).toHaveLength(2);
  });
  it("shows uncertainty and a single explicit recovery action, disabled until synchronized",()=>{
    const html=renderToStaticMarkup(<CommandRecoveryPanel pending uncertain action="PURCHASE_MARKET" canRecover={false} onRecover={()=>{}}/>);
    expect(html).toContain("Résultat incertain");expect(html).toContain("Achat / construction");expect(html).toContain("même identifiant et la même version");expect(html).toContain("disabled");
    expect(renderToStaticMarkup(<CommandRecoveryPanel pending={false} uncertain={false} action={null} canRecover={false} onRecover={()=>{}}/>)).toBe("");
  });
  it("unlocks the same active turn only after recovery returns a reliable stale-version refusal",async()=>{
    const g=fixture(),repo=new InMemoryGameRepository();await repo.put(g);const svc=new AuthoritativeGameService(repo,new ConnectionHub());
    const v=projectGameView(g,"a"),original=envelope(v),recovery=new CommandRecovery(),guard=new MarketCommandGuard();
    expect(guard.claim(v,"a",original.commandId,{type:"PASS_MARKET",payload:{}})).toBe(true);
    recovery.capture(original);recovery.sendOriginal({send:()=>{}}); // lost before reaching the server
    guard.markUncertain();recovery.markUncertain();
    await svc.setConnected(g.id,"b",false);const fresh=(await svc.view(g.id,"a"))!;
    guard.observe(fresh,"a");expect(guard.canAct(fresh,"a")).toBe(false);
    let raw="";expect(recovery.recover({send:value=>{raw=value;}},fresh,"a")).toBe(true);
    const result=await svc.execute(JSON.parse(raw) as CommandEnvelope);expect(result).toMatchObject({ok:false,code:"VERSION_CONFLICT"});
    expect(recovery.settle(result)).toBe(true);expect(guard.settle(result.commandId,result.ok)).not.toBeNull();
    expect(recovery.hasPending()).toBe(false);expect(guard.canAct(result.view!,"a")).toBe(true);
    expect((await repo.get(g.id))!.market.activePlayerIndex).toBe(0);
  });
});
