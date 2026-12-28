import {describe,it,expect,vi} from "vitest";
import type {GameState} from "../../../packages/game-core/src/index";
import {beginRound,enterMarket} from "../../../packages/game-core/src/index";
import {AuthoritativeGameService,ConnectionHub} from "./index";
import {PostgresGameRepository,type SqlExecutor} from "./persistence";
import {createLocalTestGame} from "./local-test-game";
import {insertLocalGame,loadOrCreateLocalGame} from "./local-game-creation";

const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const candidate=(id:string,official=false)=>createLocalTestGame(id,official?{catalogue:"official",seed:118,random:()=>0.42}:{random:()=>0.42});

/** Isolated SQL double, shared by independent executor/repository objects.
 * Models primary-key insert atomicity; not a live PostgreSQL certification.
 */
function storage(){
  const rows=new Map<string,GameState>();const writes:string[]=[];
  // Separate SQL executors share the same atomic unique-key arbiter. The
  // synchronous check+set below represents one DB statement, not a JS lock.
  const executor=():SqlExecutor=>{
    return {async query<T>(sql:string,params:readonly unknown[]){
      if(sql.startsWith("select state_json, version from ant_game_snapshot")){
        const g=rows.get(params[0] as string);
        return {rows:(g?[{state_json:copy(g),version:g.version}]:[]) as T[],rowCount:g?1:0};
      }
      expect(sql).toMatch(/^insert into ant_game_snapshot/);
      expect(sql).toMatch(/on conflict\(game_id\) do nothing\s*$/);
      expect(sql).not.toMatch(/do update|delete|truncate/i);
      const id=params[0] as string;expect((params[2] as GameState).id).toBe(id);
      if(rows.has(id))return {rows:[] as T[],rowCount:0};
      rows.set(id,copy(params[2] as GameState));writes.push(id);
      return {rows:[] as T[],rowCount:1};
    }};
  };
  return {rows,writes,executor};
}
function simultaneousReads(count:number,read:(id:string)=>Promise<GameState|undefined>){
  let arrived=0,release!:()=>void;const gate=new Promise<void>(r=>{release=r;});
  return async(id:string)=>{const snapshot=await read(id);if(++arrived===count)release();await gate;return snapshot;};
}

describe("Step 118 — atomic insert-only local game creation",()=>{
  it("creates once and refuses a second explicit insertion without overwriting any field",async()=>{
    const store=storage(),db=store.executor(),first=candidate("fiction-unique",true);
    await insertLocalGame(db,first);const before=copy(store.rows.get(first.id));
    await expect(insertLocalGame(db,candidate(first.id))).rejects.toThrow("GAME_CREATION_CONFLICT");
    expect(store.rows.get(first.id)).toEqual(before);expect(store.writes).toEqual([first.id]);
  });
  it.each([false,true])("arbitrates simultaneous creators without catalogue conversion (first official=%s)",async firstOfficial=>{
    const store=storage(),dbA=store.executor(),dbB=store.executor();
    const repoA=new PostgresGameRepository(dbA),repoB=new PostgresGameRepository(dbB);
    const read=simultaneousReads(2,id=>repoA.get(id));
    const attempts=await Promise.allSettled([
      loadOrCreateLocalGame("fiction-race",read,dbA,firstOfficial?"official":"historical",()=>118),
      loadOrCreateLocalGame("fiction-race",read,dbB,firstOfficial?"historical":"official",()=>119)
    ]);
    expect(attempts.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    const failed=attempts.find(r=>r.status==="rejected") as PromiseRejectedResult;
    expect(failed.reason.message).toBe("GAME_CREATION_CONFLICT");
    const winner=attempts.find(r=>r.status==="fulfilled") as PromiseFulfilledResult<{game:GameState;created:boolean}>;
    expect(winner.value.created).toBe(true);expect(await repoB.get("fiction-race")).toEqual(winner.value.game);
    expect(store.writes).toEqual(["fiction-race"]);
  });
  it("permits simultaneous creation of distinct identifiers",async()=>{
    const store=storage(),a=store.executor(),b=store.executor(),repo=new PostgresGameRepository(a);
    const read=simultaneousReads(2,id=>repo.get(id));
    const results=await Promise.all([
      loadOrCreateLocalGame("fiction-a",read,a),
      loadOrCreateLocalGame("fiction-b",read,b,"official",()=>118)
    ]);
    expect(results.every(r=>r.created)).toBe(true);expect(store.rows.size).toBe(2);
    expect(Object.keys(store.rows.get("fiction-a")!.cards.instances)).toHaveLength(0);
    expect(Object.keys(store.rows.get("fiction-b")!.cards.instances)).toHaveLength(117);
  });
  it.each([false,true])("restores an existing snapshot without writes, reseeding or conversion (official=%s)",async official=>{
    const store=storage(),db=store.executor(),repo=new PostgresGameRepository(db);
    const g=enterMarket(beginRound({...candidate("fiction-restore",official),phase:"ROUND_START",round:2}));await insertLocalGame(db,g);
    const before=copy(g),seed=vi.fn(()=>{throw new Error("NO_RESEED");});
    const loaded=await loadOrCreateLocalGame(g.id,id=>repo.get(id),db,official?"historical":"official",seed);
    expect(loaded).toEqual({game:before,created:false});expect(seed).not.toHaveBeenCalled();
    expect(loaded.game.market.rows).toEqual(before.market.rows);
    expect(store.rows.get(g.id)).toEqual(before);expect(store.writes).toHaveLength(1);
  });
  it("retains the historical default for a new game",async()=>{
    const store=storage(),db=store.executor(),repo=new PostgresGameRepository(db),seed=vi.fn(()=>118);
    const result=await loadOrCreateLocalGame("fiction-default",id=>repo.get(id),db,undefined,seed);
    expect(result.created).toBe(true);expect(result.game.cards).toEqual({definitions:{},instances:{}});
    expect(result.game.phase).toBe("MISSION_DRAFT");expect(seed).not.toHaveBeenCalled();
  });
  it("rejects every later creation attempt with the same conflict and no version/order changes",async()=>{
    const store=storage(),db=store.executor(),g=candidate("fiction-conflict",true);
    await insertLocalGame(db,g);
    for(let i=0;i<3;i++)await expect(insertLocalGame(store.executor(),candidate(g.id,i%2===0))).rejects.toThrow(/^GAME_CREATION_CONFLICT$/);
    expect(store.rows.get(g.id)).toEqual(g);expect(store.writes).toHaveLength(1);
  });
  it("propagates insertion failures without returning an unpersisted candidate or retrying",async()=>{
    const query=vi.fn(async()=>{throw new Error("ISOLATED_STORAGE_FAILURE");});
    await expect(loadOrCreateLocalGame("fiction-failed",async()=>undefined,{query})).rejects.toThrow("ISOLATED_STORAGE_FAILURE");
    expect(query).toHaveBeenCalledTimes(1);
  });
  it("refuses mismatched identifiers and invalid creation configuration before writing",async()=>{
    const query=vi.fn(async()=>({rows:[],rowCount:1}));
    await expect(loadOrCreateLocalGame("fiction-requested",async()=>candidate("fiction-other"),{query})).rejects.toThrow("GAME_ID_MISMATCH");
    await expect(loadOrCreateLocalGame("fiction-requested",async()=>undefined,{query},"invalid")).rejects.toThrow("INVALID_MARKET_CATALOGUE");
    expect(query).not.toHaveBeenCalled();
  });
  it("reconnects by projection only without reinitializing or writing any snapshot",async()=>{
    const store=storage(),db=store.executor(),repo=new PostgresGameRepository(db),g=candidate("fiction-reconnect",true);
    await insertLocalGame(db,g);const send=vi.fn();
    const service=new AuthoritativeGameService(repo,new ConnectionHub());
    const view=await service.reconnect(g.id,{playerId:"player-1",send});
    expect(view?.gameId).toBe(g.id);expect(send).toHaveBeenCalledTimes(1);
    expect(store.rows.get(g.id)).toEqual(g);expect(store.writes).toHaveLength(1);
  });
  it("isolates other saved games from creation conflicts and successful creation",async()=>{
    const store=storage(),db=store.executor();
    const a=candidate("fiction-protected-a"),b=candidate("fiction-protected-b",true);
    await insertLocalGame(db,a);await insertLocalGame(db,b);
    await expect(insertLocalGame(db,candidate(a.id,true))).rejects.toThrow("GAME_CREATION_CONFLICT");
    await loadOrCreateLocalGame("fiction-unrelated",async()=>undefined,db,"official",()=>119);
    expect(store.rows.get(a.id)).toEqual(a);expect(store.rows.get(b.id)).toEqual(b);
    expect(store.writes).toEqual([a.id,b.id,"fiction-unrelated"]);
  });
});
