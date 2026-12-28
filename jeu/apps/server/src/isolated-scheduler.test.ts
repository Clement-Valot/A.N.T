import { describe, expect, it, vi } from "vitest";
import type { GameState } from "../../../packages/game-core/src/index";
import type { ClientCommand } from "../../../packages/protocol/src/index";
import { createIsolatedServer } from "./isolated-server";
import { createOwnedSchedulerContext, verifySchedulerIsolation } from "./isolated-scheduler";
import { AuthoritativeGameService, ConnectionHub, InMemoryGameRepository } from "./index";
import { ControlledClock, schedulerEntropy, schedulerEnv } from "./scheduler-test.fixture";

vi.mock("pg", () => { throw new Error("POSTGRES_IMPORT_FORBIDDEN"); });
type Harness = Awaited<ReturnType<typeof createIsolatedServer>>;
async function command(h: Harness, id: string, playerId: string, command: ClientCommand) {
  const g = (await h.testing!.snapshot(id))!;
  const result = await h.testing!.execute({ gameId: id, playerId, commandId: `${g.version}-${playerId}-${command.type}`, expectedGameVersion: g.version, command });
  expect(result.ok).toBe(true); await h.testing!.idle(); return result;
}
async function ready(h: Harness, id = "isolated-browser-scheduler-unit") {
  await h.createGame(id, "official");
  for (let i = 1; i <= 9; i++) {
    const view = (await h.view(id, `player-${i}`))!;
    await command(h, id, `player-${i}`, { type: "SELECT_MISSIONS", payload: { missionIds: view.own!.missionDraft.offered.slice(0, 2).map(m => m.id) } });
  }
  return id;
}
const open = (clock: ControlledClock, env: Record<string, string> = schedulerEnv) => createIsolatedServer(env, schedulerEntropy(), { launcher: "memory-test", clock });

describe("135.C B1 — isolated scheduler activation fails closed", () => {
  it.each([
    { ...schedulerEnv, ANT_ISOLATED: undefined },
    { ...schedulerEnv, ANT_ISOLATED_STORAGE: undefined },
    { ...schedulerEnv, ANT_ISOLATED_STORAGE: "postgres" },
  ])("refuses missing or unsafe isolation settings", async env => {
    await expect(createIsolatedServer(env, schedulerEntropy(), { launcher: "memory-test", clock: new ControlledClock() })).rejects.toThrow();
  });
  it("is disabled by default and does not create deadline metadata", async () => {
    const h = await createIsolatedServer({ ANT_ISOLATED: "1" }, schedulerEntropy());
    try { await h.createGame("isolated-browser-default"); expect(h.schedulerDiagnostics()).toBeUndefined(); expect(h.testing).toBeUndefined(); }
    finally { await h.close(); }
  });
  it("refuses an actual non-memory repository, regardless of env or class name", async () => {
    await expect(verifySchedulerIsolation(schedulerEnv, { constructor: { name: "InMemoryGameRepository" } }, { launcher: "memory-test", clock: new ControlledClock() })).rejects.toThrow("SCHEDULER_MEMORY_REPOSITORY_REQUIRED");
  });
  it("refuses an unauthorized launcher, arbitrary network port or memory harness listening", async () => {
    await expect(createIsolatedServer(schedulerEnv, schedulerEntropy())).rejects.toThrow("SCHEDULER_LAUNCHER_FORBIDDEN");
    await expect(createIsolatedServer(schedulerEnv, schedulerEntropy(), { launcher: "dedicated" })).rejects.toThrow("SCHEDULER_LAUNCHER_FORBIDDEN");
    await expect(createIsolatedServer({ ...schedulerEnv, ANT_ISOLATED_SERVER_PORT: "3103" }, schedulerEntropy(), { launcher: "network-test" })).rejects.toThrow("SCHEDULER_PORT_3102_REQUIRED");
    const h = await open(new ControlledClock()); try { await expect(h.listen(0)).rejects.toThrow("SCHEDULER_NETWORK_PORT_FORBIDDEN"); } finally { await h.close(); }
  });
  it("refuses any already-loaded PostgreSQL driver dependency", async () => {
    const modules = await vi.importActual<{ createRequire(url: string): { cache: Record<string, unknown> } }>("node:module");
    const cache = modules.createRequire(import.meta.url).cache, sentinel = "/technical-test/node_modules/pg/index.js";
    cache[sentinel] = {}; // Cache sentinel only: no PostgreSQL module imported or connection initialized.
    try { await expect(verifySchedulerIsolation(schedulerEnv, new InMemoryGameRepository(), { launcher: "memory-test", clock: new ControlledClock() })).rejects.toThrow("SCHEDULER_POSTGRES_DEPENDENCY_FORBIDDEN"); }
    finally { delete cache[sentinel]; }
  });
  it("rejects unsupported dependency injection and checks again before network activation",async()=>{
    await expect(createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"memory-test",clock:new ControlledClock(),postgresClient:{}} as never)).rejects.toThrow("SCHEDULER_UNSUPPORTED_DEPENDENCY");
    const h=await createIsolatedServer(schedulerEnv,schedulerEntropy(),{launcher:"network-test",clock:new ControlledClock()});
    const modules=await vi.importActual<{createRequire(url:string):{cache:Record<string,unknown>}}>("node:module");
    const cache=modules.createRequire(import.meta.url).cache,key="/technical-test/node_modules/pg-pool/index.js";cache[key]={};
    try{await expect(h.listen()).rejects.toThrow("SCHEDULER_POSTGRES_DEPENDENCY_FORBIDDEN");expect(h.schedulerDiagnostics()!.active).toBe(false);}
    finally{delete cache[key];await h.close();}
  });
  it("binds the scheduler to its actual private service repository",async()=>{
    const context=await createOwnedSchedulerContext(schedulerEnv,{launcher:"memory-test",clock:new ControlledClock()});
    expect(()=>context.attach!(new AuthoritativeGameService(new InMemoryGameRepository(),new ConnectionHub()))).toThrow("SCHEDULER_SERVICE_REPOSITORY_MISMATCH");
    const scheduler=context.attach!(new AuthoritativeGameService(context.repository,new ConnectionHub()));
    await scheduler.stop();context.repository.dispose();
  });
  it("keeps the historical launcher without any scheduler opt-in or wiring",async()=>{
    const fs=await vi.importActual<{readFileSync(path:string,encoding:string):string}>("node:fs");
    const source=fs.readFileSync("scripts/dev-server.ts","utf8");
    expect(source).not.toMatch(/isolated-scheduler|ANT_ISOLATED_SCHEDULER|new\s+TimeoutScheduler|expireDeadline/);
  });
  it("permits only one owner in the process, and releases it at shutdown", async () => {
    const h = await open(new ControlledClock());
    try { await expect(open(new ControlledClock())).rejects.toThrow("ISOLATED_SCHEDULER_ALREADY_OWNED"); }
    finally { await h.close(); }
    const next = await open(new ControlledClock()); await next.close();
  });
  it("rejects a non-isolated or already-owned game context", async () => {
    const h = await open(new ControlledClock());
    try {
      await expect(h.createGame("protected-main")).rejects.toThrow("ISOLATED_GAME_ID_REQUIRED");
      const id = await ready(h); const g = (await h.testing!.snapshot(id))!;
      await expect(h.testing!.restore(g)).rejects.toThrow("GAME_CREATION_CONFLICT");
      await expect(h.testing!.restore({ ...g, id: "protected-test" })).rejects.toThrow("ISOLATED_GAME_ID_REQUIRED");
    } finally { await h.close(); }
  });
});

describe("135.C B1 — persisted timers, controlled clock, no sockets", () => {
  it("plays all nine rounds with nine absent players after normal mission draft, ending without timers", async () => {
    const clock = new ControlledClock(), h = await open(clock);
    try {
      const id = await ready(h), g = (await h.testing!.snapshot(id))!;
      expect(g.phase).toBe("PREPARATION"); expect(clock.tasks.size).toBe(1);
      await clock.advance(29999, () => h.testing!.idle()); expect((await h.view(id, "player-1"))!.phase).toBe("PREPARATION");
      await clock.advance(1, () => h.testing!.idle()); expect((await h.view(id, "player-1"))!.phase).toBe("MARKET");
      await clock.advance(20_000, () => h.testing!.idle());
      expect((await h.testing!.snapshot(id))!.market.activePlayerIndex).toBe(1);
      // No manual commands from PREPARATION to the final result.
      await clock.advance(4_000_000, () => h.testing!.idle());
      const final = (await h.testing!.snapshot(id))!;
      expect(final).toMatchObject({ phase: "GAME_ENDED", round: 9, deadlines: { window: null } });
      expect(Object.values(final.truth.submissions)).toHaveLength(9);
      expect(Object.values(final.truth.submissions).every(s => s.timedOut && s.guesses.length === 0)).toBe(true);
      expect(h.schedulerDiagnostics()).toMatchObject({ timers: 0, errors: [] }); expect(clock.tasks.size).toBe(0);
    } finally { await h.close(); }
  });
  it.each(["card", "player"])("applies %s sabotage to the automatic purchase and does not consume a second token", async kind => {
    const clock = new ControlledClock(), h = await open(clock);
    try {
      const id = await ready(h), initial = (await h.testing!.snapshot(id))!;
      const source = Object.values(initial.players).find(p => p.private.identity!.roleId === "SABOTEUR")!;
      const buyer = initial.priorityOrder[0]!, cardId = initial.market.rows[0]!.slots[0]!.cardInstanceId!;
      const base = (await h.view(id, buyer))!.market!.rows[0]!.slots[0]!.cost;
      await command(h, id, source.id, kind==="card"?{ type: "SABOTEUR_MARKET_CARD", payload: { cardInstanceId: cardId } }:{type:"SABOTEUR_MARKET_PLAYER",payload:{targetPlayerId:buyer}});
      await clock.advance(30000, () => h.testing!.idle()); const market = (await h.testing!.snapshot(id))!;
      const cost = (await h.view(id, buyer))!.market!.rows[0]!.slots[0]!.cost;
      expect(cost).toBe(base+1);
      const coins = market.players[buyer]!.resources.coins;
      await clock.advance(20000, () => h.testing!.idle()); const after = (await h.testing!.snapshot(id))!;
      expect(after.players[buyer]!.resources.coins).toBe(coins - cost);
      expect(after.players[buyer]!.stacks[0]!.activeCardInstanceId).toBe(cardId);
      expect(after.market.cardSabotages).not.toHaveProperty(cardId);
      if(kind==="player")expect(after.market.playerSabotages[0]).toMatchObject({consumed:true});
      expect(after.players[source.id]!.private.role.saboteurTokens).toBe(2);
    } finally { await h.close(); }
  });
  it("arms only the winning mission-draft CAS, not its concurrent losing candidate",async()=>{
    const clock=new ControlledClock(),h=await open(clock),id="isolated-browser-winning-cas";
    try{
      await h.createGame(id,"official");
      for(let i=1;i<=8;i++){
        const view=(await h.view(id,`player-${i}`))!;
        await command(h,id,`player-${i}`,{type:"SELECT_MISSIONS",payload:{missionIds:view.own!.missionDraft.offered.slice(0,2).map(m=>m.id)}});
      }
      const g=(await h.testing!.snapshot(id))!,missionIds=g.players["player-9"]!.private.missionDraft.offeredMissionIds.slice(0,2);
      const callbacksBefore=clock.callbacks.length;
      const results=await Promise.all(["a","b"].map(commandId=>h.testing!.execute({gameId:id,playerId:"player-9",commandId,expectedGameVersion:g.version,command:{type:"SELECT_MISSIONS",payload:{missionIds}}})));
      await h.testing!.idle();expect(results.filter(r=>r.ok)).toHaveLength(1);
      expect(clock.callbacks).toHaveLength(callbacksBefore+1);expect(h.schedulerDiagnostics()!.timers).toBe(1);
    }finally{await h.close();}
  });
  it("cancels obsolete callbacks, preserves the date during a decision and stops cleanly", async () => {
    const clock = new ControlledClock(), h = await open(clock);
    try {
      const id = await ready(h), before = (await h.testing!.snapshot(id))!, oldCallback = clock.callbacks.at(-1)!;
      await command(h, id, "player-1", { type: "PASS_PREPARATION", payload: {} });
      expect((await h.testing!.snapshot(id))!.deadlines).toEqual(before.deadlines);
      for (let i = 2; i <= 9; i++) await command(h, id, `player-${i}`, { type: "PASS_PREPARATION", payload: {} });
      const market = (await h.testing!.snapshot(id))!; oldCallback(); await h.testing!.idle();
      expect(await h.testing!.snapshot(id)).toEqual(market);
      await h.close(); expect(clock.tasks.size).toBe(0);
      clock.callbacks.forEach(fn => fn()); await clock.advance(100000, async () => {});
      expect(h.schedulerDiagnostics()).toMatchObject({ active: false, timers: 0, pendingJobs: 0 });
    } finally { await h.close(); }
  });
  it("an early wake keeps the original date and duplicate callback delivery causes only one transition",async()=>{
    const clock=new ControlledClock(),h=await open(clock);
    try{
      const id=await ready(h),before=(await h.testing!.snapshot(id))!;
      const first=[...clock.tasks][0]!;clock.tasks.delete(first[0]);first[1].fn();await h.testing!.idle();
      expect(await h.testing!.snapshot(id)).toEqual(before);
      expect([...clock.tasks.values()][0]!.at).toBe(before.deadlines!.window!.expiresAt);
      const due=[...clock.tasks][0]!;clock.time=due[1].at;clock.tasks.delete(due[0]);
      due[1].fn();due[1].fn();await h.testing!.idle();
      const market=(await h.testing!.snapshot(id))!;expect(market.phase).toBe("MARKET");
      expect(market.market.activePlayerIndex).toBe(0);expect(Object.values(market.players).every(p=>p.stacks.length===0)).toBe(true);
      expect(h.schedulerDiagnostics()).toMatchObject({timers:1,errors:[]});
    }finally{await h.close();}
  });
  it.each([false, true])("restores a modern snapshot with its original date, expired = %s", async expired => {
    let snapshot: GameState;
    const oldClock = new ControlledClock(), old = await open(oldClock);
    try { const id = await ready(old); snapshot = (await old.testing!.snapshot(id))!; } finally { await old.close(); }
    const clock = new ControlledClock(); clock.time = snapshot!.deadlines!.window!.expiresAt + (expired ? 50000 : -1000);
    const h = await open(clock);
    try {
      await h.testing!.restore(snapshot!); await h.testing!.idle();
      expect((await h.testing!.snapshot(snapshot!.id))!.deadlines).toEqual(snapshot!.deadlines);
      await clock.advance(expired ? 0 : 999, () => h.testing!.idle());
      if (!expired) { expect((await h.view(snapshot!.id, "player-1"))!.phase).toBe("PREPARATION"); await clock.advance(1, () => h.testing!.idle()); }
      const next = (await h.testing!.snapshot(snapshot!.id))!;
      expect(next.phase).toBe("MARKET"); expect(next.market.activePlayerIndex).toBe(0);
      expect(next.deadlines!.window!.startedAt).toBe(clock.time);
      expect(next.deadlines!.window!.expiresAt).toBe(clock.time + 20000);
    } finally { await h.close(); }
  });
  it("never arms historical or terminal snapshots", async () => {
    const { createLocalTestGame } = await import("./local-test-game");
    const historical = createLocalTestGame("isolated-browser-old-no-deadline", { random: () => 0 });
    const clock = new ControlledClock(), h = await open(clock);
    try {
      await h.testing!.restore(historical);
      const ended = { ...historical, id: "isolated-browser-terminal", phase: "GAME_ENDED" as const, deadlines: { schemaVersion: 1 as const, generation: 1, window: null } };
      await h.testing!.restore(ended); await h.testing!.idle();
      expect(clock.tasks.size).toBe(0); await clock.advance(1_000_000, () => h.testing!.idle());
      expect(await h.testing!.snapshot(historical.id)).toEqual(historical);
      expect(await h.testing!.snapshot(ended.id)).toEqual(ended);
    } finally { await h.close(); }
  });
  it("reports a resolution failure once, blocks that game and never loops or persists partial scoring",async()=>{
    const clock=new ControlledClock(),h=await open(clock);let snapshot:GameState;
    try{
      const id=await ready(h);
      while((await h.view(id,"player-1"))!.phase!=="TRUTH_PHASE"){
        const next=[...clock.tasks.values()].sort((a,b)=>a.at-b.at)[0]!;
        await clock.advance(next.at-clock.time,()=>h.testing!.idle());
      }
      snapshot=(await h.testing!.snapshot(id))!;
    }finally{await h.close();}
    snapshot!.players["player-9"]!.private.identity!.roleId="DIPLOMAT";
    delete snapshot!.players["player-9"]!.private.role.diplomatAttackedByAlly;
    const restoredClock=new ControlledClock();restoredClock.time=snapshot!.deadlines!.window!.expiresAt;
    const restored=await open(restoredClock),error=vi.spyOn(console,"error").mockImplementation(()=>{});
    try{
      await restored.testing!.restore(snapshot!);await restored.testing!.idle();
      await restoredClock.advance(0,()=>restored.testing!.idle());
      const g=(await restored.testing!.snapshot(snapshot!.id))!;
      expect(g.phase).toBe("TRUTH_PHASE");expect(Object.keys(g.truth.submissions)).toHaveLength(8);
      expect(g.truth.submissions).not.toHaveProperty("player-9");
      expect(restored.schedulerDiagnostics()!.errors).toEqual([{gameId:g.id,code:"EXPIRATION_ERROR"}]);
      await restoredClock.advance(1_000_000,()=>restored.testing!.idle());
      expect(restoredClock.tasks.size).toBe(0);expect(error).toHaveBeenCalledTimes(1);
      expect(await restored.testing!.snapshot(g.id)).toEqual(g);
    }finally{error.mockRestore();await restored.close();}
  });
  it("shutdown waits for an already engaged CAS and releases ownership only afterwards",async()=>{
    const clock=new ControlledClock(),initial=await open(clock);let snapshot:GameState;
    try{const id=await ready(initial);snapshot=(await initial.testing!.snapshot(id))!;}finally{await initial.close();}
    const context=await createOwnedSchedulerContext(schedulerEnv,{launcher:"memory-test",clock});
    const service=new AuthoritativeGameService(context.repository,new ConnectionHub(),{now:()=>clock.now()});
    const scheduler=context.attach!(service);
    await context.repository.put(snapshot!);scheduler.claim(snapshot!.id);await scheduler.start();
    let entered!:()=>void,release!:()=>void;
    const arrived=new Promise<void>(resolve=>{entered=resolve;}),gate=new Promise<void>(resolve=>{release=resolve;});
    const real=context.repository.compareAndSwap.bind(context.repository);
    vi.spyOn(context.repository,"compareAndSwap").mockImplementation(async(g,v)=>{entered();await gate;return real(g,v);});
    const advancing=clock.advance(snapshot!.deadlines!.window!.expiresAt-clock.time,()=>scheduler.idle());
    await arrived;let stopped=false;const stopping=scheduler.stop().then(()=>{stopped=true;});
    try{
      await Promise.resolve();expect(stopped).toBe(false);
      await expect(open(new ControlledClock())).rejects.toThrow("ISOLATED_SCHEDULER_ALREADY_OWNED");
    }finally{release();await advancing;await stopping;context.repository.dispose();}
    expect(clock.tasks.size).toBe(0);expect(scheduler.diagnostics()).toMatchObject({active:false,pendingJobs:0,timers:0});
  });
});
