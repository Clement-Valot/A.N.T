// Real PostgreSQL and real processes. Opt-in, on a throwaway server only:
//   ANT_TEST_PGPORT=55432 ANT_TEST_PGPASSWORD=... pnpm vitest run tests/persistent
// It creates its own database and drops it at the end.
import {spawn} from "node:child_process";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {afterAll,afterEach,beforeAll,describe,expect,it} from "vitest";
import {startPersistentServer} from "../../apps/server/src/persistent-server.ts";
import {PostgresGameStore} from "../../apps/server/src/persistent-store.ts";
import {ControlledClock} from "../../apps/server/src/scheduler-test.fixture.ts";
import {databaseConfig,ensureDatabase,openDatabase} from "../../scripts/persistent-database.ts";

const requireServer=createRequire(new URL("../../apps/server/package.json",import.meta.url));
const pg=requireServer("pg"),root=fileURLToPath(new URL("../..",import.meta.url));
const port=process.env.ANT_TEST_PGPORT,name=`ant_essai_${process.pid}`,jeuPort="3199";
const env={PGHOST:"127.0.0.1",PGPORT:port,PGUSER:process.env.ANT_TEST_PGUSER??"postgres",PGPASSWORD:process.env.ANT_TEST_PGPASSWORD,PGDATABASE:name};
const children=[];

function launch(extra={}){
  const child=spawn(process.execPath,["--import","tsx","scripts/persistent-server.ts"],{cwd:root,env:{...process.env,...env,ANT_JEU_PORT:jeuPort,...extra}});
  let output="";children.push(child);
  const exited=new Promise(done=>child.once("exit",code=>done(code)));
  const ready=new Promise((done,fail)=>{
    const read=chunk=>{output+=chunk;if(output.includes("prêt sur le port"))done(output);};
    child.stdout.on("data",read);child.stderr.on("data",read);
    void exited.then(code=>fail(new Error(`exit ${code}: ${output}`)));
  });
  ready.catch(()=>{});
  return {child,ready,exited,output:()=>output};
}
const connect=token=>new Promise((done,fail)=>{
  const socket=new WebSocket(`ws://127.0.0.1:${jeuPort}/ws?token=${token}`),messages=[];
  socket.onmessage=e=>{messages.push(JSON.parse(e.data));done({socket,messages});};
  socket.onclose=e=>fail(new Error(`closed ${e.code}`));
});
const until=async check=>{for(let i=0;i<200;i++){const v=await check();if(v)return v;await new Promise(r=>setTimeout(r,25));}throw new Error("TIMEOUT");};

describe.skipIf(!port)("persistent server on real PostgreSQL",()=>{
  let admin,db;
  beforeAll(async()=>{
    admin=new pg.Client({...databaseConfig(env),database:"postgres"});await admin.connect();
    expect(await ensureDatabase(databaseConfig(env))).toBe(true);expect(await ensureDatabase(databaseConfig(env))).toBe(false);
    db=new pg.Pool(databaseConfig(env));db.on("error",()=>{});
  });
  afterEach(async()=>{for(const c of children.splice(0))if(c.exitCode===null&&c.signalCode===null){c.kill("SIGKILL");await new Promise(r=>c.once("exit",r));}});
  afterAll(async()=>{await db?.end();await admin?.query(`drop database if exists ${name} with (force)`);await admin?.end();});
  const saved=async id=>(await db.query("select version,state_json from ant_game_snapshot where game_id=$1",[id])).rows[0];

  it("plays nine rounds with restarts, exactly like an uninterrupted server",async()=>{
    const play=async(id,restarts)=>{
      const clock=new ControlledClock();let n=0,server,database;
      const open=async()=>{
        database=openDatabase(databaseConfig(env));const store=new PostgresGameStore(database.sql);await store.prepare();
        server=await startPersistentServer({store,lock:database.lock,clock,entropy:{token:()=>`${id}-technical-token-number-${++n}`,seed:()=>133,random:()=>0}});
        await server.idle();
      };
      await open();await server.createGame(id);await server.idle();
      for(let i=0;i<400&&(await saved(id)).state_json.phase!=="GAME_ENDED";i++){
        await clock.advance(15_000,()=>server.idle());
        if(restarts&&i%25===24){await server.close();await database.close();await open();}
      }
      await server.close();await database.close();
      const {state_json:g}=await saved(id);
      expect(g).toMatchObject({phase:"GAME_ENDED",round:9});
      return {truth:g.truth,players:Object.fromEntries(Object.entries(g.players).map(([k,p])=>[k,{resources:p.resources,identity:p.private.identity,score:p.private.score,stacks:p.stacks.length}]))};
    };
    expect(await play("coupures",true)).toEqual(await play("continue",false));
  },120_000);

  it("survives a brutal kill: same tokens, same game, overdue step resolved",async()=>{
    const first=launch({ANT_NOUVELLE_PARTIE:"1"}),text=await first.ready;
    const id=text.match(/Partie (partie-\S+)/)[1],tokens=[...text.matchAll(/player-\d : (\w{48})/g)].map(m=>m[1]);
    expect(tokens).toHaveLength(9);
    const one=await connect(tokens[0]),view=one.messages[0].view;
    one.socket.send(JSON.stringify({commandId:"choix-1",gameId:id,playerId:"player-1",expectedGameVersion:(await saved(id)).version,command:{type:"SELECT_MISSIONS",payload:{missionIds:view.own.missionDraft.offered.slice(0,2).map(m=>m.id)}}}));
    const result=await until(()=>one.messages.find(m=>m.type==="COMMAND_RESULT"));expect(result.result.ok).toBe(true);
    one.socket.onclose=null;first.child.kill("SIGKILL");await first.exited;

    const kept=(await saved(id)).state_json;
    expect(kept.processedCommands).toEqual(["choix-1"]);
    // Pretend the stop lasted longer than the mission deadline.
    const w=kept.deadlines.window;w.startedAt-=w.durationMs;w.expiresAt-=w.durationMs;
    await db.query("update ant_game_snapshot set state_json=$2 where game_id=$1",[id,kept]);

    const second=launch(),again=await second.ready;
    expect(again).toContain(`Partie reprise : ${id}`);expect(again).not.toMatch(/\w{48}/);
    const moved=await until(async()=>{const g=(await saved(id)).state_json;return g.phase==="PREPARATION"&&g;});
    expect(moved.players["player-1"].private.missions).toEqual(kept.players["player-1"].private.missions);
    const back=await connect(tokens[0]);expect(back.messages[0].view.phase).toBe("PREPARATION");back.socket.onclose=null;
    await expect(connect("0".repeat(48))).rejects.toThrow("closed 1008");

    const third=launch({ANT_JEU_PORT:"3198"});
    expect(await third.exited).toBe(1);expect(third.output()).toContain("utilise déjà cette base");
    second.child.kill("SIGTERM");expect(await second.exited).toBe(0);
  },60_000);

  it("starts a lobby game in one transaction and keeps the lobby after a kill",async()=>{
    const post=async(path,body={},token)=>{const r=await fetch(`http://127.0.0.1:${jeuPort}${path}`,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});return r.json();};
    const first=launch();await first.ready;
    const host=await post("/lobby",{name:"Ana"}),code=host.lobby.code,tokens=[host.token];
    for(let i=2;i<=9;i++)tokens.push((await post(`/lobby/${code}/join`,{name:`Ami ${i}`})).token);
    for(const t of tokens.slice(1))await post(`/lobby/${code}/ready`,{ready:true},t);
    first.child.kill("SIGKILL");await first.exited;
    const second=launch();await second.ready;
    const results=await Promise.all([1,2].map(()=>post(`/lobby/${code}/start`,{},host.token)));
    const id=results[0].gameId;expect(id).toBeTruthy();expect(results[1].gameId).toBe(id);
    const nine=await connect(tokens[8]);nine.socket.onclose=null;
    expect(nine.messages[0].view.players.map(p=>p.displayName)).toContain("Ami 9");expect(nine.messages[0].view.phase).toBe("MISSION_DRAFT");
    expect((await db.query("select count(*)::int n from ant_session where game_id=$1",[id])).rows[0].n).toBe(9);
    // A second transaction for the same lobby version must change nothing.
    const store=new PostgresGameStore({query:async(q,p)=>{const r=await db.query(q,p);return {rows:r.rows,rowCount:r.rowCount};}});
    const closed=await store.getLobby(code),game=(await saved(id)).state_json;
    await expect(store.createFromLobby({...game,id:"double"},[{tokenHash:"x",playerId:"player-1"}],closed)).rejects.toThrow("GAME_CREATION_CONFLICT");
    expect(await saved("double")).toBeUndefined();
  },60_000);

  it("stops cleanly when PostgreSQL drops its connections",async()=>{
    const server=launch();await server.ready;
    await admin.query("select pg_terminate_backend(pid) from pg_stat_activity where datname=$1",[name]);
    expect(await server.exited).toBe(1);expect(server.output()).toContain("Connexion à PostgreSQL perdue");
  },30_000);

  it("refuses the databases of the previous servers",()=>{
    for(const change of [{PGPORT:"5543"},{PGDATABASE:"ant_db"},{PGDATABASE:"ant_143b_dev"}])expect(()=>databaseConfig({...env,...change})).toThrow("PROTECTED_DATABASE");
  });
});
