import { afterEach, describe, expect, it, vi } from "vitest";
import * as core from "../../../packages/game-core/src/index";
import type { ServerMessage } from "../../../packages/protocol/src/index";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { TimeoutScheduler } from "./timeouts";

function window(leaveOtherPending=false):core.GameState {
  let game=core.createGame("isolated-step107-timeout");
  for(let i=1;i<=9;i++)game=core.addPlayer(game,{id:`p${i}`,displayName:`Fiction ${i}`});
  game=core.startGame(game,()=>0.42);
  for(const p of Object.values(game.players))p.private.identity={armyId:"AIR",roleId:"SOLDIER"};
  game.players.p1!.private.identity!.roleId="STRATEGIST";
  game=core.beginRound({...game,phase:"ROUND_START",round:0});
  game={...game,phase:"MILITARY_PROGRAMMING"};
  for(const id of Object.keys(game.players))game=core.programMilitaryAction(game,id,"EXERCISE");
  game=core.revealMilitaryActions(game);
  for(let i=2;i<=(leaveOtherPending?8:9);i++)game=core.passAccusation(game,`p${i}`);
  return game;
}
const context={phase:"ACCUSATION_WINDOW" as const,round:1};
async function setup(game=window()) {
  const repo=new InMemoryGameRepository();await repo.put(game);
  const hub=new ConnectionHub();const messages:Record<string,ServerMessage[]>={p1:[],p2:[]};
  for(const id of Object.keys(messages))hub.connect(game.id,{playerId:id,send:m=>messages[id]!.push(m)});
  return {repo,service:new AuthoritativeGameService(repo,hub),messages};
}
afterEach(()=>vi.useRealTimers());

describe("Step 107 — independent accusation and Strategist timeout decisions",()=>{
  it.each([false,true])("passes outstanding intervention without charge, accusation already passed = %s",async passed=>{
    let game=window(true);if(passed)game=core.passAccusation(game,"p1");
    const {repo,service}=await setup(game);const commit=vi.spyOn(repo,"compareAndSwap");
    const saved=(await service.applyTimeout(game.id,"p1",context))!;
    expect(saved.phase).toBe("ACCUSATION_WINDOW");
    expect(saved.players.p1!.private.accusation).toEqual({submitted:true});
    expect(saved.players.p1!.private.strategistIntervention).toMatchObject({charges:1,respondedThisRound:true});
    expect(saved.players.p9!.private.accusation.submitted).toBe(false);
    expect(commit).toHaveBeenCalledExactlyOnceWith(saved,game.version);
    expect(saved.version).toBe(game.version+(passed?1:2));
    expect(await service.applyTimeout(game.id,"p1",context)).toBe(saved);expect(commit).toHaveBeenCalledTimes(1);
  });
  it("preserves an actual locked accusation while passing only the intervention",async()=>{
    const game=core.submitAccusation(window(true),"p1","p3","ARMY",{armyId:"AIR"});
    const {service}=await setup(game);
    const saved=(await service.applyTimeout(game.id,"p1",context))!;
    expect(saved.accusations).toEqual(game.accusations);expect(saved.players.p1!.private.accusation).toEqual(game.players.p1!.private.accusation);
    expect(saved.players.p1!.private.strategistIntervention).toMatchObject({charges:1,respondedThisRound:true});
  });
  it("does not replay an intervention already used and still falls back the separate accusation",async()=>{
    let game=window(true);
    game.players.p2!.private.military.action={type:"ATTACK",targetPlayerId:"p3",energyCost:1,status:"REVEALED"};
    game=core.strategistIntervene(game,"p1","p2");
    expect(game.players.p1!.private.strategistIntervention.charges).toBe(0);
    const {service}=await setup(game);
    const saved=(await service.applyTimeout(game.id,"p1",context))!;
    expect(saved.players.p1!.private.strategistIntervention).toEqual(game.players.p1!.private.strategistIntervention);
    expect(saved.players.p2!.private.military).toEqual(game.players.p2!.private.military);
    expect(saved.players.p1!.private.accusation.submitted).toBe(true);
  });
  it("does not require or fabricate a response without an available charge",async()=>{
    const game=window(true);game.players.p1!.private.strategistIntervention.charges=0;
    const {service}=await setup(game);const saved=(await service.applyTimeout(game.id,"p1",context))!;
    expect(saved.players.p1!.private.accusation.submitted).toBe(true);
    expect(saved.players.p1!.private.strategistIntervention).toEqual({charges:0,respondedThisRound:false});
  });
  it("does nothing after both decisions were locked manually",async()=>{
    const game=core.strategistPassIntervention(core.passAccusation(window(true),"p1"),"p1");
    const {repo,service,messages}=await setup(game);const commit=vi.spyOn(repo,"compareAndSwap");
    expect(await service.applyTimeout(game.id,"p1",context)).toBe(game);
    expect(commit).not.toHaveBeenCalled();expect(messages.p1).toEqual([]);
  });
  it("closes the last window atomically and never applies its repeated timeout to preparation",async()=>{
    const game=window();const before=JSON.stringify(game);const {repo,service,messages}=await setup(game);
    const commit=vi.spyOn(repo,"compareAndSwap");
    const saved=(await service.applyTimeout(game.id,"p1",context))!;
    expect(saved).toMatchObject({phase:"PREPARATION",round:2});
    expect(commit).toHaveBeenCalledExactlyOnceWith(saved,game.version);expect(JSON.stringify(game)).toBe(before);
    expect(saved.players.p1!.private.strategistIntervention.charges).toBe(1);
    expect(saved.players.p1!.private.missionProgress.exercisesResolved).toBe(1);
    expect(await service.applyTimeout(game.id,"p1",context)).toBe(saved);
    expect(saved.players.p1!.private.preparation.ready).toBe(false);expect(commit).toHaveBeenCalledTimes(1);
    for(const stream of Object.values(messages)){
      expect(stream).toHaveLength(1);const message=stream[0]!;
      if(message.type==="COMMAND_RESULT")throw new Error("UNEXPECTED_RESULT");
      expect(message.view.phase).toBe("PREPARATION");
      expect(message.view.players.every(p=>Object.keys(p).length===4)).toBe(true);
      expect(message.view).not.toHaveProperty("debrief");expect(message.view).not.toHaveProperty("ranking");
      expect(message.view.own!.intelNotebook).toEqual([]);
    }
  });
  it.each(["manual-first","timeout-first"] as const)("safely resolves a manual response race: %s",async order=>{
    const game=window();const {repo,service,messages}=await setup(game);
    const env={gameId:game.id,playerId:"p1",commandId:"fiction-manual-pass",expectedGameVersion:game.version,command:{type:"STRATEGIST_PASS" as const,payload:{}}};
    if(order==="manual-first"){
      const [manual]=await Promise.all([service.execute(env),service.applyTimeout(game.id,"p1",context)]);
      expect(manual.ok).toBe(true); // timeout retries only the still-pending accusation
    }else{
      const [,manual]=await Promise.all([service.applyTimeout(game.id,"p1",context),service.execute(env)]);
      expect(manual).toMatchObject({ok:false,code:"VERSION_CONFLICT"});
    }
    const saved=(await repo.get(game.id))!;
    expect(saved).toMatchObject({phase:"PREPARATION",round:2});
    expect(saved.players.p1!.private.strategistIntervention.charges).toBe(1);
    expect(saved.players.p1!.private.missionProgress.exercisesResolved).toBe(1);
    const before=JSON.stringify(saved);await service.applyTimeout(game.id,"p1",context);
    expect(JSON.stringify(await repo.get(game.id))).toBe(before);
    for(const stream of Object.values(messages))expect(stream.filter(m=>m.type==="GAME_VIEW"&&m.view.phase==="PREPARATION")).toHaveLength(1);
  });
  it("rolls back both fallbacks and all automatic effects if later resolution fails",async()=>{
    const game=window();delete game.combatHistory;
    game.players.p2!.private.missions=[{missionId:"M_COLLECTIVE_01",completed:false,rewarded:false}];
    game.players.p2!.private.missionProgress.combatParticipations=2;
    const before=JSON.stringify(game);const {repo,service,messages}=await setup(game);const commit=vi.spyOn(repo,"compareAndSwap");
    expect(await service.applyTimeout(game.id,"p1",context)).toBe(game);
    expect(JSON.stringify(await repo.get(game.id))).toBe(before);expect(commit).not.toHaveBeenCalled();
    expect(messages.p1).toEqual([]);expect(game.players.p1!.private.accusation.submitted).toBe(false);
  });
  it("does not accept an obsolete deadline from another accusation round",async()=>{
    const game={...window(true),round:2};const {repo,service}=await setup(game);const commit=vi.spyOn(repo,"compareAndSwap");
    expect(await service.applyTimeout(game.id,"p1",context)).toBe(game);expect(commit).not.toHaveBeenCalled();
  });
});

describe("Step 107 — actual scheduler deadline with a fake clock",()=>{
  it("invokes no fallback before expiration, then passes both outstanding decisions",async()=>{
    vi.useFakeTimers();const game=window();const {repo,service}=await setup(game);const timeout=vi.spyOn(service,"applyTimeout");
    const scheduler=new TimeoutScheduler(service,undefined,{ACCUSATION_WINDOW:1000});
    scheduler.arm(game.id,"p1","ACCUSATION_WINDOW");
    await vi.advanceTimersByTimeAsync(999);
    expect(timeout).not.toHaveBeenCalled();expect(await repo.get(game.id)).toBe(game);
    await vi.advanceTimersByTimeAsync(1);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(game.id,"p1",context);
    expect((await repo.get(game.id))!.phase).toBe("PREPARATION");
    await vi.advanceTimersByTimeAsync(1000);expect(timeout).toHaveBeenCalledTimes(1);
  });
  it("cancels an armed deadline without passing a decision",async()=>{
    vi.useFakeTimers();const game=window();const {repo,service}=await setup(game);
    const scheduler=new TimeoutScheduler(service,undefined,{ACCUSATION_WINDOW:1000});
    scheduler.arm(game.id,"p1","ACCUSATION_WINDOW");scheduler.cancel(game.id,"p1");
    await vi.advanceTimersByTimeAsync(1000);expect(await repo.get(game.id)).toBe(game);
  });
  it("does not act on the next round when a previously armed deadline eventually expires",async()=>{
    vi.useFakeTimers();const game=window();const {repo,service}=await setup(game);
    const scheduler=new TimeoutScheduler(service,undefined,{ACCUSATION_WINDOW:1000});
    scheduler.arm(game.id,"p1","ACCUSATION_WINDOW");
    await vi.advanceTimersByTimeAsync(10); // capture the old window
    const later={...window(),round:2,version:game.version+30};await repo.put(later);
    await vi.advanceTimersByTimeAsync(990);expect(await repo.get(game.id)).toBe(later);
  });
});
