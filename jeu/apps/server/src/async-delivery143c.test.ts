import {afterEach, describe, expect, it, vi} from "vitest";
import type {CommandEnvelope, ServerMessage} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService, ConnectionHub, InMemoryGameRepository} from "./index";
import {RealtimeGateway, failWebSocket} from "./transport";
import {createLocalTestGame} from "./local-test-game";
import {createOwnedSchedulerContext} from "./isolated-scheduler";
import {ControlledClock, schedulerEnv} from "./scheduler-test.fixture";
import {buildServer} from "./http";

// Capture route/plugin callbacks without constructing Fastify or a WebSocket server.
const httpDouble = vi.hoisted(() => ({
  options: undefined as undefined | {errorHandler:(error:Error,socket:object)=>void},
  route: undefined as undefined | ((socket:object,request:object)=>Promise<void>),
  error: vi.fn()
}));
vi.mock("fastify", () => ({default: () => ({
  log: {error: httpDouble.error},
  register: async (_plugin:unknown, options:typeof httpDouble.options) => {httpDouble.options=options;},
  get: (path:string, options:unknown, handler:typeof httpDouble.route) => {if(path==="/ws")httpDouble.route=handler;}
})}));
vi.mock("@fastify/websocket", () => ({default: {}}));

// ws.send returns void. Its callback reports local write completion, not a client ACK.
class SocketDouble {
  readyState = 1;
  frames: ServerMessage[] = [];
  callbacks: Array<((error?: Error) => void) | undefined> = [];
  terminations = 0;
  cleanup: Promise<void> = Promise.resolve();
  onClose = (): Promise<void> => Promise.resolve();
  listeners = new Map<string, Array<(...args:unknown[])=>unknown>>();
  on(event:string, listener:(...args:unknown[])=>unknown) {this.listeners.set(event,[...(this.listeners.get(event)??[]),listener]);return this;}
  async emit(event:string,...args:unknown[]) {await Promise.all((this.listeners.get(event)??[]).map(fn=>fn(...args)));}
  send(raw: string, callback?: (error?: Error) => void): void {
    this.frames.push(JSON.parse(raw) as ServerMessage); this.callbacks.push(callback);
  }
  terminate() {this.terminations++; this.readyState = 3; this.cleanup = Promise.all([this.onClose(),this.emit("close")]).then(()=>{});}
  close() {this.readyState=3;this.cleanup=Promise.all([this.onClose(),this.emit("close")]).then(()=>{});}
  async complete(error?: Error) {
    const callback = this.callbacks.pop();
    await Promise.resolve(); // Explicit asynchronous write completion, no clock or network.
    callback?.(error);
    await this.cleanup;
  }
}
afterEach(() => vi.restoreAllMocks());

async function setup() {
  const game = createLocalTestGame("isolated-browser-async-delivery", {random: () => 0});
  const repo = new InMemoryGameRepository(); await repo.put(game);
  const hub = new ConnectionHub(), service = new AuthoritativeGameService(repo, hub), gateway = new RealtimeGateway(service, hub);
  const peers = [];
  for (let i = 1; i <= 3; i++) {
    const socket = new SocketDouble(), principal = {gameId: game.id, playerId: `player-${i}`};
    const connection = (await gateway.connect(principal, socket))!;
    socket.onClose = () => gateway.disconnect(principal, connection);
    peers.push({socket, principal, connection});
  }
  const current = (await repo.get(game.id))!;
  const envelope: CommandEnvelope = {gameId: game.id, playerId: "player-2", commandId: "async-original", expectedGameVersion: current.version,
    command: {type: "SELECT_MISSIONS", payload: {missionIds: current.players["player-2"]!.private.missionDraft.offeredMissionIds.slice(0, 2)}}};
  return {game, repo, hub, service, gateway, peers, envelope};
}

describe("143.C.3 asynchronous ws write errors", () => {
  it("A1/A2/A3: observes a deferred write failure after commit without harming B/C or replay", async () => {
    const f = await setup(), [a, b, c] = f.peers;
    for (const p of f.peers) expect(p.socket.frames[0]?.type).toBe("RESYNC_REQUIRED");
    const result = await f.gateway.receive(b!.principal, JSON.stringify(f.envelope), b!.connection);
    expect(result.ok).toBe(true);
    f.gateway.sendResult(b!.principal, b!.connection, result);
    expect(c!.socket.frames.at(-1)?.type).toBe("GAME_VIEW");
    expect(b!.socket.frames.at(-1)).toEqual({type: "COMMAND_RESULT", result});
    expect(a!.socket.terminations).toBe(0);
    await a!.socket.complete(new Error("PRIVATE_WRITE_DETAIL"));
    expect(a!.socket.terminations).toBe(1);
    expect(f.gateway.isActive(a!.principal, a!.connection)).toBe(false);
    const saved = (await f.repo.get(f.game.id))!;
    expect(saved.processedCommands.filter(id => id === f.envelope.commandId)).toHaveLength(1);
    expect(await f.gateway.receive(b!.principal, JSON.stringify(f.envelope), b!.connection)).toMatchObject({ok: true, duplicate: true});
    expect(await f.repo.get(f.game.id)).toBe(saved);
  });

  it("A5/A6: a late write failure and repeated signals preserve the replacement and accepted IDs", async () => {
    const f=await setup(),a=f.peers[0]!;
    const g=(await f.repo.get(f.game.id))!;
    const original:CommandEnvelope={...f.envelope,playerId:a.principal.playerId,commandId:"accepted-A",
      command:{type:"SELECT_MISSIONS",payload:{missionIds:g.players[a.principal.playerId]!.private.missionDraft.offeredMissionIds.slice(0,2)}}};
    expect(await f.gateway.receive(a.principal,JSON.stringify(original),a.connection)).toMatchObject({ok:true});
    const replacementSocket=new SocketDouble(),replacement=(await f.gateway.connect(a.principal,replacementSocket))!;
    const saved=await f.repo.get(f.game.id);
    const disconnect=vi.spyOn(f.gateway,"disconnect");
    const callback=a.socket.callbacks.at(-1)!;
    await a.socket.complete(new Error("OLD_PRIVATE_ERROR"));
    callback(new Error("DUPLICATE_CALLBACK"));failWebSocket(a.socket);
    expect(a.socket.terminations).toBe(1);expect(disconnect).toHaveBeenCalledTimes(1);
    expect(f.gateway.isActive(a.principal,replacement)).toBe(true);
    expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(await f.gateway.receive(a.principal,JSON.stringify(original),a.connection)).toMatchObject({ok:false,message:"CONNECTION_REPLACED"});
    expect(await f.gateway.receive(a.principal,JSON.stringify(original),replacement)).toMatchObject({ok:true,duplicate:true});
    expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(replacementSocket.terminations).toBe(0);
  });

  it("A6/A7: callback success and normal close are not failures; late errors do not close twice", async () => {
    const f=await setup(),a=f.peers[0]!;
    await a.socket.complete();expect(a.socket.terminations).toBe(0);
    a.connection.send(a.socket.frames[0]!);
    const callback=a.socket.callbacks.at(-1)!;
    a.socket.close();await a.socket.cleanup;
    callback(new Error("AFTER_NORMAL_CLOSE"));
    expect(a.socket.terminations).toBe(0);
    expect(f.gateway.isActive(a.principal,a.connection)).toBe(false);
  });

  it("A6/A7: plugin connection errors and callback errors share safe exact-socket cleanup", async () => {
    const f=await setup(),a=f.peers[0]!;
    await buildServer(f.gateway,{async authenticate(){return a.principal;}});
    const logs=[vi.spyOn(console,"error"),vi.spyOn(console,"warn"),vi.spyOn(console,"log")];
    httpDouble.error.mockClear();
    const callback=a.socket.callbacks.at(-1)!;
    httpDouble.options!.errorHandler(new Error("PRIVATE_EVENT_PAYLOAD"),a.socket);
    callback(new Error("PRIVATE_WRITE_PAYLOAD"));
    httpDouble.options!.errorHandler(new Error("SECOND_PRIVATE_EVENT"),a.socket);
    await a.socket.cleanup;
    expect(a.socket.terminations).toBe(1);
    expect(f.gateway.isActive(a.principal,a.connection)).toBe(false);
    for(const log of logs)expect(log).not.toHaveBeenCalled();
    expect(httpDouble.error).not.toHaveBeenCalled();
    expect(a.socket.frames.every(m=>!JSON.stringify(m).includes("PRIVATE_EVENT_PAYLOAD"))).toBe(true);
  });

  it("A5/A6: the actual HTTP close handler removes only its bound connection", async () => {
    const f=await setup(),a=f.peers[0]!;
    await buildServer(f.gateway,{async authenticate(){return a.principal;}});
    const socket=new SocketDouble();
    await httpDouble.route!(socket,{});
    // Await the route's ready promise through its real message handler.
    await socket.emit("message","{");
    const replacement=(await f.gateway.connect(a.principal,new SocketDouble()))!;
    const saved=await f.repo.get(f.game.id);
    const disconnect=vi.spyOn(f.gateway,"disconnect");
    await socket.complete(new Error("LATE_ACK_ERROR"));
    failWebSocket(socket);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(f.gateway.isActive(a.principal,replacement)).toBe(true);
    expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(socket.listeners.has("error")).toBe(false); // Plugin owns this listener; none added by route.
  });

  it("A6: a failed initial asynchronous write is cleaned after initialization without double disconnect",async()=>{
    const f=await setup(),principal=f.peers[0]!.principal;
    await buildServer(f.gateway,{async authenticate(){return principal;}});
    class InitialFailure extends SocketDouble {
      override send(raw:string,callback?:(error?:Error)=>void){
        super.send(raw,callback);
        void Promise.resolve().then(()=>callback?.(new Error("PRIVATE_INITIAL_FAILURE")));
      }
    }
    const socket=new InitialFailure(),disconnect=vi.spyOn(f.gateway,"disconnect");
    await httpDouble.route!(socket,{});
    await socket.emit("message","{"); // Ready/close-during-connect barrier, no actual request.
    expect(socket.terminations).toBe(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(f.hub.hasConnection(principal.gameId,principal.playerId)).toBe(false);
    expect((await f.repo.get(principal.gameId))!.players[principal.playerId]!.isConnected).toBe(false);
  });

  it("A7/A8: an HTTP close cleanup failure remains visible through a fixed non-private diagnostic",async()=>{
    const f=await setup(),principal=f.peers[0]!.principal;
    await buildServer(f.gateway,{async authenticate(){return principal;}});
    const socket=new SocketDouble();await httpDouble.route!(socket,{});await socket.emit("message","{");
    vi.spyOn(f.gateway,"disconnect").mockRejectedValueOnce(new Error("PRIVATE_STORAGE_CLEANUP"));
    let observed!:()=>void;const reported=new Promise<void>(resolve=>{observed=resolve;});
    httpDouble.error.mockClear();httpDouble.error.mockImplementationOnce(()=>observed());
    await socket.complete(new Error("PRIVATE_CALLBACK"));await reported;
    expect(httpDouble.error.mock.calls).toEqual([["CONNECTION_CLEANUP_FAILED"]]);
  });

  it("A4/A10: nine rounds finish with deferred write failures and a controlled clock",async()=>{
    const clock=new ControlledClock();
    const context=await createOwnedSchedulerContext(schedulerEnv,{launcher:"memory-test",clock});
    const hub=new ConnectionHub(),service=new AuthoritativeGameService(context.repository,hub,{now:()=>clock.now(),random:()=>0});
    const gateway=new RealtimeGateway(service,hub),scheduler=context.attach!(service);
    const game=createLocalTestGame("isolated-browser-async-timers",{random:()=>0,deadlineTracking:true,deadlineRuntime:{now:()=>clock.now()}});
    const socket=new SocketDouble(),principal={gameId:game.id,playerId:"player-1"};
    const healthy:ServerMessage[]=[];
    try{
      await context.repository.put(game);
      const connection=(await gateway.connect(principal,socket))!;
      socket.onClose=()=>gateway.disconnect(principal,connection);
      await service.reconnect(game.id,{playerId:"player-2",send:m=>healthy.push(m)});
      scheduler.claim(game.id);await scheduler.start();
      let steps=0;
      while((await context.repository.get(game.id))!.phase!=="GAME_ENDED"&&steps++<150){
        const current=(await context.repository.get(game.id))!;
        await clock.advance(current.deadlines!.window!.expiresAt-clock.now(),()=>scheduler.idle());
        if(steps===1){
          const committed=(await context.repository.get(game.id))!;
          expect(committed.phase).toBe("PREPARATION");
          await socket.complete(new Error("PRIVATE_DELAYED_FAILURE"));
          await scheduler.idle();
          expect((await context.repository.get(game.id))!.players["player-1"]!.private.missionDraft.locked).toBe(true);
        }
        expect(scheduler.diagnostics().errors).toEqual([]);
        expect(scheduler.diagnostics().timers).toBeLessThanOrEqual(1);
      }
      expect(socket.terminations).toBe(1);
      const final=await context.repository.get(game.id);
      expect(final).toMatchObject({phase:"GAME_ENDED",round:9});
      expect(healthy.at(-1)).toMatchObject({view:{phase:"GAME_ENDED"}});
      expect(scheduler.diagnostics()).toMatchObject({timers:0,errors:[]});
      await clock.advance(90000,()=>scheduler.idle());
      expect(await context.repository.get(game.id)).toBe(final);
    }finally{await scheduler.stop();context.repository.dispose();}
  });
});
