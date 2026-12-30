import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView } from "../../../packages/protocol/src/index";
import { MilitaryPanel } from "./MilitaryPanel";
import { MilitaryCommandGuard, militaryChoices, militaryCommand, militaryErrorMessage, targetedMilitary, type MilitaryChoice } from "./military";
import {CommandRecovery,sendRecoverableCommand} from "./command-recovery";
import { initialClientState, reduceClient, sendCommand } from "./index";
import { addPlayer, createGame, projectGameView, type GameState } from "../../../packages/game-core/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "../../server/src/index";

function fixture(): GameState {
  let game = createGame("isolated-military");
  for (const id of ["player-1", "player-5"]) game = addPlayer(game, { id, displayName: id });
  game.players["player-1"]!.private.identity = { armyId: "AIR", roleId: "SOLDIER" };
  game.players["player-1"]!.resources.energy = 3;
  game.players["player-5"]!.private.identity = { armyId: "LAND", roleId: "DOUBLE_AGENT" };
  game.players["player-5"]!.private.intelRole.coverType = "ARMY";
  game.players["player-5"]!.private.intelRole.coverValue = "NAVAL";
  return { ...game, phase: "MILITARY_PROGRAMMING", round: 1 };
}
const view = () => projectGameView(fixture(), "player-1");
const command = () => militaryCommand(view(), "player-1", "INTEL_ARMY", "player-5")!;

describe.each(Object.keys(militaryChoices) as MilitaryChoice[])("141B %s",action=>{
  it("validates targeting, preserves the shared cost and synchronously guards repeated sends",()=>{
    const v=view();v.players[1]!.isConnected=false;
    const c=militaryCommand(v,"player-1",action,"player-5")!;
    expect(c.payload).toEqual({actionType:action,...(targetedMilitary(action)?{targetPlayerId:"player-5"}:{})});
    if(targetedMilitary(action))for(const target of ["","player-1","unknown"])expect(militaryCommand(v,"player-1",action,target)).toBeNull();
    const guard=new MilitaryCommandGuard();expect(guard.claim(v,"player-1","one",c)).toBe(true);expect(guard.claim(v,"player-1","two",c)).toBe(false);
    const pending=renderToStaticMarkup(<MilitaryPanel view={v} playerId="player-1" canProgram={false} pending error="" onSubmit={()=>{}}/>);
    expect(pending).toContain('aria-busy="true"');expect(pending).toContain('disabled');
  });
  it("accepts real authoritative programming, restores private lock and recovers the unchanged envelope",async()=>{
    const g=fixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const v=projectGameView(g,"player-1"),c=militaryCommand(v,"player-1",action,"player-5")!,recovery=new CommandRecovery(),raw:string[]=[];
    sendRecoverableCommand({send:s=>raw.push(s)}, {...initialClientState,session:{gameId:g.id,playerId:"player-1",sessionToken:""},view:v},"141b-"+action,c,recovery);
    const accepted=await service.execute(JSON.parse(raw[0]!));expect(accepted.ok).toBe(true);
    const saved=(await repo.get(g.id))!;expect(saved.players["player-1"]!.resources.energy).toBe(3);
    expect(saved.players["player-1"]!.resources.committedEnergy).toBe(militaryChoices[action].cost);
    recovery.markUncertain();const restored=(await service.reconnect(g.id,{playerId:"player-1",send:()=>{}}))!;
    expect(restored.own!.military).toMatchObject({locked:true,action:{type:action,status:"PROGRAMMED",energyCost:militaryChoices[action].cost}});
    expect(projectGameView(saved,"player-5").own!.military).toEqual({locked:false,action:null});
    expect(restored.players.every(p=>!("private" in p)&&!("resources" in p))).toBe(true);
    expect(recovery.recover({send:s=>raw.push(s)},restored,"player-1")).toBe(true);expect(raw[1]).toBe(raw[0]);
    const duplicate=await service.execute(JSON.parse(raw[1]!));expect(duplicate).toMatchObject({ok:true,duplicate:true});expect(recovery.settle(duplicate)).toBe(true);expect(await repo.get(g.id)).toEqual(saved);
  });
  it("resynchronizes a refused and a stale command without locking a speculative action",async()=>{
    const g=fixture(),repo=new InMemoryGameRepository();await repo.put(g);const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const c=militaryCommand(view(),"player-1",action,"player-5")!;
    const e={commandId:"refused-"+action,gameId:g.id,playerId:"player-1",expectedGameVersion:g.version,command:c};
    expect(await service.execute({...e,expectedGameVersion:g.version+1})).toMatchObject({ok:false,code:"VERSION_CONFLICT",view:{gameVersion:g.version}});
    await repo.put({...g,phase:"MARKET"});
    expect(await service.execute(e)).toMatchObject({ok:false,message:"INVALID_PHASE",view:{phase:"MARKET"}});
    expect((await repo.get(g.id))!.players["player-1"]!.private.military.locked).toBe(false);
  });
});

describe("M4.5 military commands", () => {
  it("builds the existing targeted intel contract and targetless exercise without supplying a cost", () => {
    expect(command()).toEqual({ type: "PROGRAM_MILITARY", payload: { actionType: "INTEL_ARMY", targetPlayerId: "player-5" } });
    expect(militaryCommand(view(), "player-1", "EXERCISE", "player-5")).toEqual({ type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } });
    expect(militaryChoices.INTEL_ARMY.cost).toBe(3);
    expect(militaryChoices.EXERCISE.cost).toBe(0);
  });
  it("refuses absent, self or unknown targets, wrong phases and locked players", () => {
    for (const target of ["", "player-1", "unknown"]) expect(militaryCommand(view(), "player-1", "INTEL_ARMY", target)).toBeNull();
    const v = view();
    expect(militaryCommand({ ...v, phase: "MARKET" }, "player-1", "EXERCISE", "")).toBeNull();
    expect(militaryCommand({ ...v, own: null }, "player-1", "EXERCISE", "")).toBeNull();
    expect(militaryCommand(v, "", "EXERCISE", "")).toBeNull();
    expect(militaryCommand(v, "unknown", "EXERCISE", "")).toBeNull();
    v.own!.military.locked = true;
    expect(militaryCommand(v, "player-1", "EXERCISE", "")).toBeNull();
  });
  it("locks immediately against repeated sends, ignores unrelated replies and permits retry only after rejection", () => {
    const guard = new MilitaryCommandGuard();
    const sent: string[] = [];
    const v = view();
    const state = { ...initialClientState, session: { gameId: v.gameId, playerId: "player-1", sessionToken: "" }, view: { ...v, gameVersion: 119 } };
    for (const id of ["one", "two"]) if (guard.claim(v, "player-1", id, command())) {
      sendCommand({ send: data => sent.push(data), close: () => {} }, state, id, command());
    }
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!).expectedGameVersion).toBe(119);
    expect(guard.settle("other", false)).toBe(false);
    expect(guard.canProgram(v, "player-1")).toBe(false);
    guard.settle("one", false);
    expect(guard.claim(v, "player-1", "retry", command())).toBe(true);
    guard.settle("retry", true);
    expect(guard.canProgram(v, "player-1")).toBe(false);
    expect(guard.canProgram({ ...v, round: 2 }, "player-1")).toBe(true);
    guard.reset();
    expect(guard.canProgram(v, "player-1")).toBe(true);
  });
  it("rejects unsupported commands and exercise carrying a target", () => {
    const guard = new MilitaryCommandGuard();
    expect(guard.claim(view(), "player-1", "x", { type: "PROGRAM_MILITARY", payload: { actionType: "UNKNOWN", targetPlayerId: "player-5" } })).toBe(false);
    expect(guard.claim(view(), "player-1", "x", { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE", targetPlayerId: "player-5" } })).toBe(false);
  });
});

describe("M4.5 military presentation", () => {
  const render = (v: GameView, pending = false, error = "") => renderToStaticMarkup(
    <MilitaryPanel view={v} playerId="player-1" canProgram={!pending} pending={pending} error={error} onSubmit={() => {}} />
  );
  it("shows only during programming, offers all seven actions and excludes self from targets", () => {
    const html = render(view());
    expect(html).toContain("Programmation militaire");
    expect(html).toContain("INTEL_ARMY");
    expect(html).toContain("EXERCISE");
    for(const action of Object.keys(militaryChoices))expect(html).toContain(`value="${action}"`);
    // Nothing is chosen in advance, and targets are listed apart.
    expect(html).toContain("Choisissez une action.");expect(html).not.toContain("checked");expect(html).not.toContain("player-");
    // The reminder of the cycle names the three armies, whatever mine is.
    expect(html.replace(/<div class="cycle">.*?<\/div>/s,"")).not.toContain("NAVAL");
    expect(html).not.toContain("DOUBLE_AGENT");
    expect(html).toContain("Valider mon action");
    expect(html).not.toContain("Confirmer et verrouiller");
    expect(render({ ...view(), phase: "MARKET" })).toBe("");
  });
  it("disables controls while pending and displays the authoritative locked summary", () => {
    expect(render(view(), true)).toContain("<fieldset disabled");
    const v = view();
    v.own!.military = { locked: true, action: { type: "INTEL_ARMY", targetPlayerId: "player-5", energyCost: 3, status: "PROGRAMMED" } };
    const html = render(v);
    for (const text of ["Action verrouillée", "Espionner : Armée", "player-5", "3 énergies"]) expect(html).toContain(text);
    for (const code of ["INTEL_ARMY", "PROGRAMMED"]) expect(html).not.toContain(code);
    expect(html).not.toContain("<select");
  });
  it.each(["INSUFFICIENT_ENERGY", "ACTION_ALREADY_LOCKED", "INVALID_TARGET", "VERSION_CONFLICT"])("presents a readable refusal for %s", reason => {
    const message = militaryErrorMessage(reason);
    expect(message).not.toBe(reason);
    expect(render(view(), false, message)).toContain('role="alert"');
  });
});

describe("M4.5 authoritative integration in memory", () => {
  it.each(["INSUFFICIENT_ENERGY", "ACTION_ALREADY_LOCKED", "INVALID_TARGET", "VERSION_CONFLICT", "accepted"])("resynchronizes after %s without exposing the target's private cover", async scenario => {
    const game = fixture();
    if (scenario === "INSUFFICIENT_ENERGY") game.players["player-1"]!.resources.energy = 2;
    if (scenario === "ACTION_ALREADY_LOCKED") game.players["player-1"]!.private.military.locked = true;
    const repo = new InMemoryGameRepository();
    await repo.put(game);
    const service = new AuthoritativeGameService(repo, new ConnectionHub());
    const result = await service.execute({ commandId: "isolated", gameId: game.id, playerId: "player-1",
      expectedGameVersion: scenario === "VERSION_CONFLICT" ? game.version - 1 : game.version,
      command: { type: "PROGRAM_MILITARY", payload: { actionType: "INTEL_ARMY", targetPlayerId: scenario === "INVALID_TARGET" ? "player-1" : "player-5" } }
    });
    expect(result.ok).toBe(scenario === "accepted");
    if (!result.ok) expect(result.message).toBe(scenario);
    const state = reduceClient(initialClientState, { type: "SERVER_MESSAGE", message: { type: "COMMAND_RESULT", result } });
    expect(state.view).toEqual(result.view);
    expect(state.view?.gameVersion).toBe((await repo.get(game.id))!.version);
    expect(JSON.stringify(state.view)).not.toContain("NAVAL");
    expect(JSON.stringify(state.view)).not.toContain("DOUBLE_AGENT");
    if (result.ok) {
      expect(state.view?.own?.military.locked).toBe(true);
      expect(state.view?.own?.military.action?.targetPlayerId).toBe("player-5");
    }
  });
  it("accepts EXERCISE with no target and no energy", async () => {
    const game = fixture();
    game.players["player-1"]!.resources.energy = 0;
    const repo = new InMemoryGameRepository(); await repo.put(game);
    const result = await new AuthoritativeGameService(repo, new ConnectionHub()).execute({
      gameId: game.id, playerId: "player-1", commandId: "exercise", expectedGameVersion: game.version,
      command: { type: "PROGRAM_MILITARY", payload: { actionType: "EXERCISE" } }
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.view.own?.military.action).toMatchObject({ type: "EXERCISE", energyCost: 0 });
  });
});
