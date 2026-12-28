import {describe,it,expect,vi} from "vitest";
import type {CommandEnvelope,ServerMessage} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {RealtimeGateway} from "./transport";
import {createLocalTestGame} from "./local-test-game";

function deferred(){let release!:()=>void;const promise=new Promise<void>(resolve=>{release=resolve;});return {promise,release};}
async function fixture(){
  const game=createLocalTestGame("isolated-reconnection-unit",{random:()=>0.42});
  const repo=new InMemoryGameRepository();await repo.put(game);
  const hub=new ConnectionHub(),service=new AuthoritativeGameService(repo,hub),gateway=new RealtimeGateway(service,hub);
  const principal={gameId:game.id,playerId:"player-1"};
  const connect=async(p=principal)=>{
    const messages:ServerMessage[]=[];
    const connection=(await gateway.connect(p,{send:raw=>messages.push(JSON.parse(raw) as ServerMessage)}))!;
    return {connection,messages};
  };
  const envelope=async(commandId="same-id"):Promise<CommandEnvelope>=>{
    const current=(await repo.get(game.id))!;
    const offered=current.players[principal.playerId]!.private.missionDraft.offeredMissionIds;
    return {gameId:game.id,playerId:principal.playerId,commandId,expectedGameVersion:current.version,command:{type:"SELECT_MISSIONS",payload:{missionIds:offered.slice(0,2)}}};
  };
  return {game,repo,hub,service,gateway,principal,connect,envelope};
}

describe("Step 129 — unique active connection, gateway and in-flight ownership",()=>{
  it("registers the first connection and restores only its own authoritative view",async()=>{
    const f=await fixture(),a=await f.connect();
    expect(f.gateway.isActive(f.principal,a.connection)).toBe(true);
    expect(a.messages[0]).toMatchObject({type:"RESYNC_REQUIRED",view:{gameId:f.game.id,own:{armyId:f.game.players["player-1"]!.private.identity!.armyId}}});
  });
  it("reconnects after a normal close without recreating a historical game",async()=>{
    const f=await fixture(),a=await f.connect();
    await f.gateway.disconnect(f.principal,a.connection);
    expect((await f.repo.get(f.game.id))!.players["player-1"]!.isConnected).toBe(false);
    const b=await f.connect();
    expect(f.gateway.isActive(f.principal,b.connection)).toBe(true);
    expect((await f.repo.get(f.game.id))!.players["player-1"]!.isConnected).toBe(true);
    expect((await f.repo.get(f.game.id))!.cards).toEqual(f.game.cards);
  });
  it("replaces A with B and conditionally ignores A's late close without any write",async()=>{
    const f=await fixture(),a=await f.connect(),b=await f.connect();
    const saved=await f.repo.get(f.game.id),writes=vi.spyOn(f.repo,"compareAndSwap");
    await f.gateway.disconnect(f.principal,a.connection);
    expect(writes).not.toHaveBeenCalled();expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(f.gateway.isActive(f.principal,a.connection)).toBe(false);
    expect(f.gateway.isActive(f.principal,b.connection)).toBe(true);
  });
  it("rejects old commands before dispatch with no state or commandId mutation; B may use the refused ID",async()=>{
    const f=await fixture(),a=await f.connect(),b=await f.connect();const raw=JSON.stringify(await f.envelope());
    const saved=await f.repo.get(f.game.id),execute=vi.spyOn(f.service,"execute");
    expect(await f.gateway.receive(f.principal,raw,a.connection)).toEqual({ok:false,commandId:"same-id",code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"});
    expect(execute).not.toHaveBeenCalled();expect(await f.repo.get(f.game.id)).toBe(saved);
    expect(await f.gateway.receive(f.principal,raw,b.connection)).toMatchObject({ok:true});
    expect((await f.repo.get(f.game.id))!.processedCommands.filter(id=>id==="same-id")).toHaveLength(1);
  });
  it("refuses missing connection identity and cross-player impersonation",async()=>{
    const f=await fixture(),other=await f.connect({...f.principal,playerId:"player-2"}),raw=JSON.stringify(await f.envelope());
    expect(await f.gateway.receive(f.principal,raw)).toMatchObject({ok:false,code:"UNAUTHORIZED"});
    expect(await f.gateway.receive(f.principal,raw,other.connection)).toMatchObject({ok:false,code:"UNAUTHORIZED"});
    expect(await f.gateway.receive({...f.principal,playerId:"player-2"},raw,other.connection)).toMatchObject({ok:false,message:"SESSION_COMMAND_MISMATCH"});
  });
  it("broadcasts only to B and projects other players' views independently",async()=>{
    const f=await fixture(),a=await f.connect(),b=await f.connect(),other=await f.connect({...f.principal,playerId:"player-2"});
    const count=a.messages.length;
    const result=await f.gateway.receive(f.principal,JSON.stringify(await f.envelope()),b.connection);
    expect(result.ok).toBe(true);expect(a.messages).toHaveLength(count);
    const bv=b.messages.at(-1)!,ov=other.messages.at(-1)!;
    expect(bv.type).toBe("GAME_VIEW");expect(ov.type).toBe("GAME_VIEW");
    if(bv.type==="GAME_VIEW"&&ov.type==="GAME_VIEW"){
      expect(bv.view.own!.missionDraft.locked).toBe(true);
      expect(ov.view.own!.missionDraft.locked).toBe(false);
      expect(Object.keys(ov.view.players[0]!)).toEqual(["id","displayName","constructedCardCount","isConnected"]);
    }
  });
  it.each([[0,1],[1,0]])("keeps C active through late A/B closes in order %j",async(first,second)=>{
    const f=await fixture(),old=[await f.connect(),await f.connect()],c=await f.connect();
    await f.gateway.disconnect(f.principal,old[first]!.connection);await f.gateway.disconnect(f.principal,old[second]!.connection);
    expect(f.gateway.isActive(f.principal,c.connection)).toBe(true);
    expect((await f.repo.get(f.game.id))!.players["player-1"]!.isConnected).toBe(true);
  });
  it("allows simultaneous connects but retains exactly one reference",async()=>{
    const f=await fixture(),connections=await Promise.all([f.connect(),f.connect()]);
    expect(connections.filter(c=>f.gateway.isActive(f.principal,c.connection))).toHaveLength(1);
  });
  it("finishes a previously engaged command, suppresses its private late ACK and recovers the original ID on B",async()=>{
    const f=await fixture(),a=await f.connect(),raw=JSON.stringify(await f.envelope());
    const entered=deferred(),release=deferred(),original=f.repo.get.bind(f.repo);
    vi.spyOn(f.repo,"get").mockImplementationOnce(async id=>{entered.release();await release.promise;return original(id);});
    const pending=f.gateway.receive(f.principal,raw,a.connection);await entered.promise;
    const b=await f.connect(),aCount=a.messages.length;
    release.release();const result=await pending;expect(result.ok).toBe(true);
    f.gateway.sendResult(f.principal,a.connection,result);
    expect(a.messages.slice(aCount)).toEqual([{type:"COMMAND_RESULT",result:{ok:false,commandId:"same-id",code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"}}]);
    const committed=await f.repo.get(f.game.id);
    expect(await f.gateway.receive(f.principal,raw,b.connection)).toMatchObject({ok:true,duplicate:true});
    expect(await f.repo.get(f.game.id)).toBe(committed);
    const c=await f.connect();expect(c.messages[0]).toMatchObject({type:"RESYNC_REQUIRED",view:{own:{missionDraft:{locked:true}}}});
  });
  it("reconciles a disconnect presence write already in flight before B finishes connecting",async()=>{
    const f=await fixture(),a=await f.connect(),entered=deferred(),release=deferred();
    const original=f.repo.compareAndSwap.bind(f.repo);
    vi.spyOn(f.repo,"compareAndSwap").mockImplementationOnce(async(game,version)=>{entered.release();await release.promise;return original(game,version);});
    const closing=f.gateway.disconnect(f.principal,a.connection);await entered.promise;
    const connecting=f.connect();release.release();await closing;const b=await connecting;
    expect(f.gateway.isActive(f.principal,b.connection)).toBe(true);
    expect((await f.repo.get(f.game.id))!.players["player-1"]!.isConnected).toBe(true);
  });
  it("retries presence after another authoritative writer wins compare-and-swap",async()=>{
    const f=await fixture(),a=await f.connect();await f.gateway.disconnect(f.principal,a.connection);
    const cas=f.repo.compareAndSwap.bind(f.repo);
    const spy=vi.spyOn(f.repo,"compareAndSwap").mockImplementationOnce(async()=>false);
    spy.mockImplementationOnce(cas);
    const b=await f.connect();expect(f.gateway.isActive(f.principal,b.connection)).toBe(true);
    expect((await f.repo.get(f.game.id))!.players["player-1"]!.isConnected).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("removes a failed replacement binding without restoring the revoked socket",async()=>{
    const f=await fixture(),a=await f.connect();await f.gateway.disconnect(f.principal,a.connection);
    vi.spyOn(f.repo,"compareAndSwap").mockResolvedValue(false);
    await expect(f.connect()).rejects.toThrow("CONNECTION_PRESENCE_CONFLICT");
    expect(f.hub.hasConnection(f.game.id,f.principal.playerId)).toBe(false);
    expect(f.gateway.isActive(f.principal,a.connection)).toBe(false);
  });
  it("retains accepted IDs and decisions after JSON snapshot restoration and a new gateway",async()=>{
    const f=await fixture(),a=await f.connect(),raw=JSON.stringify(await f.envelope());
    expect(await f.gateway.receive(f.principal,raw,a.connection)).toMatchObject({ok:true});
    const saved=JSON.parse(JSON.stringify(await f.repo.get(f.game.id)));
    const repo=new InMemoryGameRepository();await repo.put(saved);
    const hub=new ConnectionHub(),gateway=new RealtimeGateway(new AuthoritativeGameService(repo,hub),hub);
    const frames:ServerMessage[]=[];
    const connection=await gateway.connect(f.principal,{send:raw=>frames.push(JSON.parse(raw) as ServerMessage)});
    expect(frames[0]).toMatchObject({type:"RESYNC_REQUIRED",view:{own:{missionDraft:{locked:true}}}});
    expect(await gateway.receive(f.principal,raw,connection)).toMatchObject({ok:true,duplicate:true});
    expect(await repo.get(f.game.id)).toEqual(saved);
  });
  it("removes the binding if initial resynchronization cannot be sent",async()=>{
    const f=await fixture();
    await expect(f.gateway.connect(f.principal,{send:()=>{throw new Error("TEST_SOCKET_SEND_FAILED");}})).rejects.toThrow("TEST_SOCKET_SEND_FAILED");
    expect(f.hub.hasConnection(f.game.id,f.principal.playerId)).toBe(false);
    expect((await f.repo.get(f.game.id))!.players["player-1"]!.isConnected).toBe(false);
  });
});
