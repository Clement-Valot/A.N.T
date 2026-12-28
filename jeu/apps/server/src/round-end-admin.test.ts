import { describe, expect, it, vi } from "vitest";
import { addPlayer, createGame, type GameState } from "../../../packages/game-core/src/index";
import { InMemoryGameRepository } from "./index";
import { previewRoundEnd, resumeRoundEnd, resumeConfirmation } from "./round-end-admin";
import { runRoundEndAdminCli, type AdminCliDependencies } from "./round-end-admin-cli";

function fixture(id="admin-fixture",round=1):GameState {
  let game=createGame(id);
  for(let i=1;i<=9;i++)game=addPlayer(game,{id:`p${i}`,displayName:`Fixture ${i}`});
  return {...game,phase:"ROUND_END",round};
}
const request=(game:GameState)=>({gameId:game.id,expectedVersion:game.version,confirmation:resumeConfirmation(game.id,game.version)});

describe("M4.6 B explicit administration",()=>{
  it("previews without writing, then resumes an ordinary round via one CAS",async()=>{
    const game=fixture();const before=JSON.stringify(game);const repo=new InMemoryGameRepository();await repo.put(game);
    const cas=vi.spyOn(repo,"compareAndSwap");const put=vi.spyOn(repo,"put");
    const preview=await previewRoundEnd(repo,game.id);
    expect(preview).toEqual({ok:true,preview:{gameId:game.id,from:{phase:"ROUND_END",round:1,version:game.version},to:{phase:"PREPARATION",round:2,version:game.version+2}}});
    expect(cas).not.toHaveBeenCalled();expect(put).not.toHaveBeenCalled();expect(JSON.stringify(game)).toBe(before);
    expect(await resumeRoundEnd(repo,request(game))).toEqual(preview);
    const saved=(await repo.get(game.id))!;
    expect(saved.players.p1!.resources.coins).toBe(game.players.p1!.resources.coins+1);
    expect(saved.players.p1!.resources.energy).toBe(game.players.p1!.resources.energy+1);
    expect(cas).toHaveBeenCalledExactlyOnceWith(saved,game.version);
    expect(JSON.stringify(game)).toBe(before);
  });
  it("resumes round nine only to TRUTH_PHASE without new income or final scoring",async()=>{
    const game=fixture("nine-fixture",9);const repo=new InMemoryGameRepository();await repo.put(game);
    expect((await resumeRoundEnd(repo,request(game))).ok).toBe(true);
    const saved=(await repo.get(game.id))!;
    expect(saved.phase).toBe("TRUTH_PHASE");expect(saved.round).toBe(9);
    expect(saved.players).toEqual(game.players);expect(saved.truth).toEqual(game.truth);
  });
  it("rejects outside ROUND_END, unknown games, stale versions and wrong confirmation",async()=>{
    const repo=new InMemoryGameRepository();const game=fixture();await repo.put(game);
    expect(await previewRoundEnd(repo,"missing-fixture")).toEqual({ok:false,code:"GAME_NOT_FOUND"});
    expect(await resumeRoundEnd(repo,{...request(game),confirmation:"oui"})).toEqual({ok:false,code:"CONFIRMATION_REQUIRED"});
    expect(await resumeRoundEnd(repo,{...request(game),expectedVersion:0,confirmation:resumeConfirmation(game.id,0)})).toEqual({ok:false,code:"VERSION_CONFLICT"});
    await repo.put({...game,phase:"PREPARATION"});
    expect(await resumeRoundEnd(repo,request(game))).toEqual({ok:false,code:"NOT_ROUND_END"});
  });
  it("rejects repeated launches without crediting income even if the caller supplies the new version",async()=>{
    const game=fixture();const repo=new InMemoryGameRepository();await repo.put(game);
    const req=request(game);await resumeRoundEnd(repo,req);const saved=(await repo.get(game.id))!;
    expect(await resumeRoundEnd(repo,req)).toEqual({ok:false,code:"VERSION_CONFLICT"});
    expect(await resumeRoundEnd(repo,request(saved))).toEqual({ok:false,code:"NOT_ROUND_END"});
    expect(await repo.get(game.id)).toBe(saved);
  });
  it("allows one winner in a concurrent race, with no second income",async()=>{
    const game=fixture();const repo=new InMemoryGameRepository();await repo.put(game);
    const results=await Promise.all([resumeRoundEnd(repo,request(game)),resumeRoundEnd(repo,request(game))]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);
    expect(results.find(r=>!r.ok)).toEqual({ok:false,code:"VERSION_CONFLICT"});
    expect((await repo.get(game.id))!.players.p1!.resources.coins).toBe(4);
  });
  it("reloads after a preview and rejects intervening activity",async()=>{
    const game=fixture();const repo=new InMemoryGameRepository();await repo.put(game);
    expect((await previewRoundEnd(repo,game.id)).ok).toBe(true);
    const changed={...game,version:game.version+1};await repo.put(changed);
    expect(await resumeRoundEnd(repo,request(game))).toEqual({ok:false,code:"VERSION_CONFLICT"});
    expect(await repo.get(game.id)).toBe(changed);
  });
  it("does not save partial state after an orchestrator error",async()=>{
    const game=fixture();game.market.rows=[{tier:"COMPONENT",locked:false,slots:[],deck:null as unknown as string[]}];
    const before=JSON.stringify(game);const repo=new InMemoryGameRepository();await repo.put(game);
    const cas=vi.spyOn(repo,"compareAndSwap");
    expect(await resumeRoundEnd(repo,request(game))).toEqual({ok:false,code:"INCOMPATIBLE_STATE"});
    expect(cas).not.toHaveBeenCalled();expect(JSON.stringify(await repo.get(game.id))).toBe(before);
  });
  it("refuses pending deliveries, invalid rounds and identity mismatches without any CAS",async()=>{
    const game=fixture();const cas=vi.fn();
    for(const invalid of [
      {...game,round:0},{...game,round:10},{...game,id:"other-fixture"},
      {...game,intel:{...game.intel,pendingDeliveries:[{attemptId:"undelivered",round:1,targetPlayerId:"p5",type:"ARMY" as const,displayedValue:"NAVAL" as const}]}}
    ]){
      const result=await resumeRoundEnd({get:async()=>invalid,compareAndSwap:cas},request(game));
      expect(result).toEqual({ok:false,code:"INCOMPATIBLE_STATE"});
    }
    expect(cas).not.toHaveBeenCalled();
  });
  it("keeps other games byte-for-byte unchanged",async()=>{
    const game=fixture();const other=fixture("unrelated-fixture",8);const repo=new InMemoryGameRepository();await repo.put(game);await repo.put(other);
    const before=JSON.stringify(other);await resumeRoundEnd(repo,request(game));
    expect(await repo.get(other.id)).toBe(other);expect(JSON.stringify(await repo.get(other.id))).toBe(before);
  });
  it("returns a safe storage error and does not retry after failed persistence",async()=>{
    const game=fixture();const cas=vi.fn(async()=>{throw new Error("sensitive driver message");});
    const result=await resumeRoundEnd({get:async()=>game,compareAndSwap:cas},request(game));
    expect(result).toEqual({ok:false,code:"STORAGE_ERROR"});expect(cas).toHaveBeenCalledTimes(1);
  });
});

function cliHarness({state=fixture(),confirm=true,failCommit=false,failReadonly=false,versionMismatch=false}={}){
  let saved=state;
  const statements:string[]=[];const output:unknown[]=[];
  const query=vi.fn(async(sql:string,params?:unknown[])=>{
    statements.push(sql);
    if(sql.includes("current_database()"))return {rows:[{read_only:failReadonly?"off":"on",database:"fixture_db"}],rowCount:1};
    if(sql.includes("current_setting"))return {rows:[{read_only:failReadonly?"off":"on"}],rowCount:1};
    if(sql.startsWith("SELECT state_json"))return {rows:[{state_json:saved,version:saved.version+(versionMismatch?1:0)}],rowCount:1};
    if(sql.startsWith("UPDATE")){
      if(params?.[0]!==saved.id||params[3]!==saved.version)return {rows:[],rowCount:0};
      saved=params[2] as GameState;return {rows:[],rowCount:1};
    }
    if(sql==="COMMIT"&&failCommit)throw new Error("sensitive connection details");
    return {rows:[],rowCount:0};
  });
  const end=vi.fn(async()=>{});
  const connect=vi.fn(async(_config:Parameters<AdminCliDependencies["connect"]>[0])=>({query,end}));
  const confirmation=vi.fn(async(phrase:string)=>confirm?phrase:"incorrect");
  return {state,statements,output,query,end,connect,confirmation,io:{connect,confirm:confirmation,output:(value:unknown)=>{output.push(value);}}};
}
const cliEnv={PGUSER:"fixture-user",PGPASSWORD:"fixture-password-not-a-real-secret"};
const baseArgs=["--game","admin-fixture","--database","fixture_db"];
describe("M4.6 B local CLI without a real database",()=>{
  it("defaults to a verified read-only preview with rollback and no UPDATE",async()=>{
    const h=cliHarness();expect(await runRoundEndAdminCli(baseArgs,cliEnv,h.io)).toBe(0);
    expect(h.statements).toContain("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    expect(h.statements).toContain("ROLLBACK");expect(h.statements.some(s=>s.startsWith("UPDATE"))).toBe(false);
    expect(h.confirmation).not.toHaveBeenCalled();expect(h.end).toHaveBeenCalledOnce();
    expect(h.connect.mock.calls[0]![0].options).toContain("default_transaction_read_only=on");
  });
  it("executes only after exact confirmation and reloads inside the writable transaction",async()=>{
    const h=cliHarness();const args=[...baseArgs,"--execute","--expected-version",String(h.state.version)];
    expect(await runRoundEndAdminCli(args,cliEnv,h.io)).toBe(0);
    expect(h.confirmation).toHaveBeenCalledExactlyOnceWith(resumeConfirmation(h.state.id,h.state.version));
    expect(h.statements.filter(s=>s.startsWith("SELECT state_json"))).toHaveLength(2);
    expect(h.statements.filter(s=>s.startsWith("UPDATE"))).toHaveLength(1);
    expect(h.statements.indexOf("BEGIN READ WRITE")).toBeGreaterThan(h.statements.indexOf("ROLLBACK"));
    expect(h.statements).toContain("COMMIT");
    expect(JSON.stringify(h.output)).not.toContain(cliEnv.PGPASSWORD);
    expect(JSON.stringify(h.output)).not.toContain("players");
  });
  it("never opens a writable transaction after an incorrect confirmation",async()=>{
    const h=cliHarness({confirm:false});
    expect(await runRoundEndAdminCli([...baseArgs,"--execute","--expected-version",String(h.state.version)],cliEnv,h.io)).toBe(1);
    expect(h.statements).not.toContain("BEGIN READ WRITE");expect(h.statements.some(s=>s.startsWith("UPDATE"))).toBe(false);
  });
  it("requires explicit arguments and version before any connection",async()=>{
    const h=cliHarness();
    for(const args of [[],[...baseArgs,"--execute"],[...baseArgs,"--preview","--execute"],[...baseArgs,"--expected-version","NaN"]])expect(await runRoundEndAdminCli(args,cliEnv,h.io)).toBe(1);
    expect(h.connect).not.toHaveBeenCalled();
  });
  it("stops before reading a snapshot when read-only mode is not confirmed",async()=>{
    const h=cliHarness({failReadonly:true});
    expect(await runRoundEndAdminCli(baseArgs,cliEnv,h.io)).toBe(1);
    expect(h.statements.some(s=>s.startsWith("SELECT state_json"))).toBe(false);expect(h.end).toHaveBeenCalledOnce();
  });
  it("refuses a mismatch between the stored version column and JSON state",async()=>{
    const h=cliHarness({versionMismatch:true});
    expect(await runRoundEndAdminCli(baseArgs,cliEnv,h.io)).toBe(1);
    expect(h.statements.some(s=>s.startsWith("UPDATE"))).toBe(false);
    expect(h.output).toContainEqual(expect.objectContaining({ok:false,code:"STORAGE_ERROR"}));
  });
  it("does not retry a commit failure and reports uncertainty without raw errors",async()=>{
    const h=cliHarness({failCommit:true});
    expect(await runRoundEndAdminCli([...baseArgs,"--execute","--expected-version",String(h.state.version)],cliEnv,h.io)).toBe(1);
    expect(h.output).toContainEqual({ok:false,code:"COMMIT_OUTCOME_UNKNOWN_RECHECK_BEFORE_RETRY"});
    expect(h.statements.filter(s=>s.startsWith("UPDATE"))).toHaveLength(1);expect(h.end).toHaveBeenCalledOnce();
    expect(JSON.stringify(h.output)).not.toContain("sensitive connection details");
  });
});
