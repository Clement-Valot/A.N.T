import { describe, expect, it, vi } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import type { ServerMessage } from "../../../packages/protocol/src/index";

function fixture():core.GameState {
  let game=core.createGame("isolated-step106-history");
  for(let i=1;i<=9;i++)game=core.addPlayer(game,{id:`p${i}`,displayName:`Fiction ${i}`});
  game=core.startGame(game,()=>0.42);
  for(const p of Object.values(game.players))p.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  game.players.p1!.private.missions=[{missionId:"M_COLLECTIVE_01",completed:false,rewarded:false}];
  return core.beginRound({...game,phase:"ROUND_START",round:0});
}
const three={p1:"p2",p3:"p4",p5:"p6"};
const six={p1:"p2",p2:"p1",p3:"p9",p4:"p9",p5:"p9",p6:"p9"};
function snapshot(game:core.GameState,attacks:Record<string,string>):core.GameState {
  game={...game,phase:"MILITARY_PROGRAMMING"};
  for(const id of Object.keys(game.players))game=attacks[id]?core.programMilitaryAction(game,id,"ATTACK",attacks[id]):core.programMilitaryAction(game,id,"EXERCISE");
  game=core.revealMilitaryActions(game);
  for(const id of Object.keys(game.players))game=core.passAccusation(game,id);
  return core.snapshotCombats(core.validateCombats(core.resolveIntel(game)),{});
}
function close(game:core.GameState):core.GameState {
  return core.deliverIntel(core.closeRound(core.resolveAccusations(core.resolveDeferredEffects(core.resolveCombatTransfers(game)))));
}
const play=(game:core.GameState,attacks:Record<string,string>)=>close(core.resolveCombats(snapshot(game,attacks)));
const next=(game:core.GameState)=>core.beginRound(core.advanceRoundEnd(game));
const ownMission=(game:core.GameState)=>game.players.p1!.private.missions[0]!;
function lastAccusation(game:core.GameState,attacks:Record<string,string>):core.GameState {
  game={...game,phase:"MILITARY_PROGRAMMING"};
  for(const id of Object.keys(game.players))game=attacks[id]?core.programMilitaryAction(game,id,"ATTACK",attacks[id]):core.programMilitaryAction(game,id,"EXERCISE");
  game=core.revealMilitaryActions(game);
  for(let i=1;i<=8;i++)game=core.passAccusation(game,`p${i}`);
  return game;
}
async function serviceFor(game:core.GameState) {
  const repo=new InMemoryGameRepository();await repo.put(game);
  const hub=new ConnectionHub();const messages:ServerMessage[]=[];
  hub.connect(game.id,{playerId:"p1",send:m=>messages.push(m)});
  const service=new AuthoritativeGameService(repo,hub);
  const envelope={gameId:game.id,playerId:"p9",commandId:"fiction-last-accusation",expectedGameVersion:game.version,command:{type:"PASS_ACCUSATION" as const,payload:{}}};
  return {repo,service,messages,envelope};
}

describe("Step 106 — cumulative collective combat evidence",()=>{
  it("starts new games with an exact empty history",()=>{
    expect(core.createGame("fiction-new").combatHistory).toEqual({resolvedCombats:0,complete:true});
  });
  it("counts 3+3 across serialized round changes, preserving only current combats in runtime",()=>{
    let game=play(fixture(),three);const first=game.combat!.combats;
    expect(game.combatHistory).toEqual({resolvedCombats:3,complete:true});
    expect(ownMission(game).completed).toBe(false);
    game=JSON.parse(JSON.stringify(next(game))) as core.GameState;
    expect(game.combatHistory).toEqual({resolvedCombats:3,complete:true});
    game=play(game,three);
    expect(game.combatHistory).toEqual({resolvedCombats:6,complete:true});
    expect(game.combat!.combats).toHaveLength(3);
    expect(game.combat!.combats.every(c=>c.round===2)).toBe(true);
    expect(first.every(c=>c.round===1)).toBe(true);
    expect(ownMission(game)).toMatchObject({completed:true,rewarded:true});
    expect(game.players.p1!.private.score.missionsPM).toBe(3);
    const restored=JSON.parse(JSON.stringify(game)) as core.GameState;
    expect(restored.combatHistory).toEqual(game.combatHistory);
    expect(core.projectGameView(restored,"p1")).toEqual(core.projectGameView(game,"p1"));
  });
  it("awards six in one round but never repeats the reward in later quiet or combat rounds",()=>{
    let game=play(fixture(),six);
    expect(game.combatHistory!.resolvedCombats).toBe(6);
    expect(ownMission(game)).toMatchObject({completed:true,rewarded:true});
    expect(game.players.p1!.private.score.missionsPM).toBe(3);
    game=play(next(game),{});
    expect(game.combatHistory!.resolvedCombats).toBe(6);expect(game.combat!.combats).toEqual([]);
    game=play(next(game),three);
    expect(game.combatHistory!.resolvedCombats).toBe(9);
    expect(game.players.p1!.private.score.missionsPM).toBe(3);
    expect(game.players.p1!.private.score.totalPM).toBe(3);
  });
  it("does not award five global combats even with two personal participations",()=>{
    const game=play(fixture(),{p1:"p2",p2:"p1",p3:"p9",p4:"p9",p5:"p9"});
    expect(game.combatHistory!.resolvedCombats).toBe(5);
    expect(game.players.p1!.private.missionProgress.combatParticipations).toBe(2);
    expect(ownMission(game).completed).toBe(false);expect(game.players.p1!.private.score.missionsPM).toBe(0);
  });
  it("does not award six global combats with only one personal participation",()=>{
    const game=play(fixture(),{p1:"p9",p2:"p9",p3:"p9",p4:"p9",p5:"p9",p6:"p9"});
    expect(game.combatHistory!.resolvedCombats).toBe(6);
    expect(game.players.p1!.private.missionProgress.combatParticipations).toBe(1);
    expect(ownMission(game).completed).toBe(false);
  });
  it("counts draws but excludes cancelled attacks and noncombat actions",()=>{
    let game=fixture();game={...game,phase:"MILITARY_PROGRAMMING"};
    for(const id of Object.keys(game.players))game=id==="p1"||id==="p3"?core.programMilitaryAction(game,id,"ATTACK","p2"):core.programMilitaryAction(game,id,"EXERCISE");
    game=core.revealMilitaryActions(game);
    game.players.p3!.private.military.action!.status="CANCELLED";
    for(const id of Object.keys(game.players))game=core.passAccusation(game,id);
    game=core.resolveCombats(core.snapshotCombats(core.validateCombats(core.resolveIntel(game)),{}));
    expect(game.combatHistory!.resolvedCombats).toBe(1);
    expect(game.combat!.combats).toHaveLength(1);expect(game.combat!.combats[0]!.outcome).toBe("DRAW");
  });
  it("is immutable and counts identical resolution candidates equally rather than twice",()=>{
    const source=snapshot(fixture(),three);const before=JSON.stringify(source);
    const first=core.resolveCombats(source);const second=core.resolveCombats(source);
    expect(first.combatHistory).toEqual({resolvedCombats:3,complete:true});expect(second).toEqual(first);
    expect(JSON.stringify(source)).toBe(before);
    const saved=JSON.stringify(first);
    expect(()=>core.resolveCombats(first)).toThrow("INVALID_PHASE");expect(JSON.stringify(first)).toBe(saved);
  });
  it("persists count and reward once through CAS, replay and a concurrent last command",async()=>{
    const first=play(fixture(),three);const source=lastAccusation(next(first),three);
    const {repo,service,messages,envelope}=await serviceFor(source);
    const commit=vi.spyOn(repo,"compareAndSwap");
    const results=await Promise.all([service.execute(envelope),service.execute({...envelope,commandId:"fiction-race"})]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);
    expect(results.find(r=>!r.ok)).toMatchObject({code:"VERSION_CONFLICT"});
    const saved=(await repo.get(source.id))!;
    expect(saved.phase).toBe("PREPARATION");expect(saved.round).toBe(3);
    expect(saved.combatHistory).toEqual({resolvedCombats:6,complete:true});
    expect(saved.players.p1!.private.score.missionsPM).toBe(3);expect(messages).toHaveLength(1);
    const winner=results.find(r=>r.ok)!;
    const replay=winner.commandId===envelope.commandId?envelope:{...envelope,commandId:"fiction-race"};
    expect(await service.execute(replay)).toMatchObject({ok:true,duplicate:true});
    expect(commit).toHaveBeenCalledTimes(2);expect(await repo.get(source.id)).toBe(saved);expect(messages).toHaveLength(1);
  });
  it("never projects cumulative military history to any player",()=>{
    const game=play(fixture(),six);
    for(const id of Object.keys(game.players)){
      const view=core.projectGameView(game,id);
      expect(view).not.toHaveProperty("combatHistory");
      expect(JSON.stringify(view)).not.toContain("resolvedCombats");
      expect(view.players.every(p=>Object.keys(p).length===4)).toBe(true);
      expect(view.own!.missionDraft.selected).toHaveLength(id==="p1"?1:0);
    }
  });
});

describe("Step 106 — explicit legacy history uncertainty",()=>{
  it("does not treat absent historical evidence as a known zero",()=>{
    const source=fixture();delete source.combatHistory;
    let game=play(source,three);
    expect(game.combatHistory).toEqual({resolvedCombats:3,complete:false});
    expect(ownMission(game).completed).toBe(false); // personal condition not reached
    const restored=JSON.parse(JSON.stringify(next(game))) as core.GameState;
    expect(restored.combatHistory).toEqual({resolvedCombats:3,complete:false});
    game=play(restored,three);
    // Six newly proved combats suffice even if earlier evidence is unavailable.
    expect(game.combatHistory).toEqual({resolvedCombats:6,complete:false});
    expect(ownMission(game).completed).toBe(true);
  });
  it("refuses an undecidable mission without mutating the resolution state",()=>{
    const source=fixture();delete source.combatHistory;
    const resolved=core.resolveCombats(snapshot(source,{p1:"p2",p2:"p1"}));
    expect(resolved.combatHistory).toEqual({resolvedCombats:2,complete:false});
    const before=JSON.stringify(resolved);
    expect(()=>close(resolved)).toThrow("COMBAT_HISTORY_UNKNOWN");
    expect(JSON.stringify(resolved)).toBe(before);
  });
  it("rolls back the entire authoritative command when legacy mission evaluation is undecidable",async()=>{
    const initial=fixture();delete initial.combatHistory;
    const source=lastAccusation(initial,{p1:"p2",p2:"p1"});const before=JSON.stringify(source);
    const {repo,service,messages,envelope}=await serviceFor(source);const commit=vi.spyOn(repo,"compareAndSwap");
    expect(await service.execute(envelope)).toMatchObject({ok:false,message:"COMBAT_HISTORY_UNKNOWN"});
    expect(commit).not.toHaveBeenCalled();expect(JSON.stringify(await repo.get(source.id))).toBe(before);expect(messages).toEqual([]);
  });
  it("allows unrelated missions on legacy states and never rewrites a previous reward",()=>{
    const source=fixture();delete source.combatHistory;source.players.p1!.private.missions[0]!.completed=true;source.players.p1!.private.missions[0]!.rewarded=true;
    source.players.p1!.private.score.missionsPM=3;source.players.p1!.private.score.totalPM=3;
    const game=play(source,{p1:"p2",p2:"p1"});
    expect(game.combatHistory).toEqual({resolvedCombats:2,complete:false});
    expect(game.players.p1!.private.score.missionsPM).toBe(3);
    const unrelated=fixture();delete unrelated.combatHistory;unrelated.players.p1!.private.missions=[];
    expect(play(unrelated,{p1:"p2",p2:"p1"}).combatHistory).toEqual({resolvedCombats:2,complete:false});
  });
});
